import { Quaternion, Vector3 } from 'three';
import { atmosphere, casFromTas, G0, type AtmosphereSample } from './atmosphere';
import { computeAero, AERO, type AeroCoeffs, type AeroInput } from './aero';
import { FALCON, type AircraftConfig } from './config';
import { Engine } from './engine';
import { FlyByWire, type FbwInput, type FbwOutput, type FbwPlant } from './fbw';
import { SURFACE_PROPS, type GroundProvider, type GroundSample } from './ground';
import { WindField, type WindSample } from './weather';

const DEG = Math.PI / 180;

export interface PilotControls {
  stickX: number; stickY: number; pedals: number;
  throttle: number; // 0..1 (0.8 = MIL)
  brakes: number; // 0..1
  airbrake: boolean;
  gearDown: boolean;
  canopyOpen: boolean;
  parkingBrake: boolean;
}

export interface GearLegState {
  compression: number; // m
  compressionVel: number;
  force: number; // N
  contact: boolean;
  wheelSpin: number; // rad
  wheelOmega: number; // rad/s
  steer: number; // rad
  damage: number; // 0..1
  surface: string;
}

export interface Store { id: string; station: number; mass: number; drag: number; kind: string; released: boolean; }

export interface FlightEvent { type: 'touchdown' | 'hardLanding' | 'gearCollapse' | 'crash' | 'scrape' | 'stall' | 'overG' | 'storeRelease' | 'liftoff'; value?: number; data?: unknown; }

/** Control surfaces as actually deflected (after actuators). */
export interface Surfaces { elevator: number; elevL: number; elevR: number; aileron: number; rudder: number; flap: number; flapL: number; flapR: number; lef: number; airbrake: number; }

export class Aircraft {
  readonly cfg: AircraftConfig;
  readonly engine: Engine;
  readonly fbw = new FlyByWire();
  readonly wind = new WindField();
  ground: GroundProvider;

  // ---- rigid-body state ----
  pos = new Vector3();
  vel = new Vector3();
  quat = new Quaternion();
  /** body rates FRD (rad/s) */
  p = 0; q = 0; r = 0;
  time = 0;

  // previous state for render interpolation
  prevPos = new Vector3();
  prevQuat = new Quaternion();

  fuel: number;
  stores: Store[] = [];
  mass = 0;

  controls: PilotControls = { stickX: 0, stickY: 0, pedals: 0, throttle: 0, brakes: 0, airbrake: false, gearDown: true, canopyOpen: false, parkingBrake: false };
  surfaces: Surfaces = { elevator: 0, elevL: 0, elevR: 0, aileron: 0, rudder: 0, flap: 0, flapL: 0, flapR: 0, lef: 0, airbrake: 0 };
  gearPos = 1; // 0 up .. 1 down & locked
  canopy = 0; // 0 closed .. 1 open
  gear: GearLegState[];

  // ---- derived air data (updated every step) ----
  atm: AtmosphereSample = atmosphere(0);
  airVelBody = new Vector3(); // FRD
  tas = 0; ias = 0; mach = 0; qbar = 0;
  alpha = 0; beta = 0; alphaDot = 0;
  nz = 1; ny = 0; nx = 0;
  agl = 0; groundHeight = 0;
  onGround = false;
  weightOnWheels = false;
  coeffs: AeroCoeffs = { CL: 0, CD: 0, CY: 0, Cl: 0, Cm: 0, Cn: 0, stallFactor: 0, buffet: 0 };
  maxG = 1; minG = 1;
  damage = { airframe: 0, engine: 0, crashed: false, crashReason: '' };
  events: FlightEvent[] = [];
  touchdownRate = 0;
  scrape = 0; // 0..1 intensity of structure sliding on ground this step

  private aeroIn: AeroInput = { alpha: 0, beta: 0, mach: 0, V: 0, p: 0, q: 0, r: 0, alphaDot: 0, elevator: 0, aileron: 0, rudder: 0, flap: 0, lef: 0, airbrake: 0, gear: 1, heightAGL: 100, storesDrag: 0, damage: 0 };
  private fbwIn: FbwInput = { stickX: 0, stickY: 0, pedals: 0, alpha: 0, beta: 0, p: 0, q: 0, r: 0, nz: 1, qbar: 0, V: 0, theta: 0, phi: 0, gamma: 0, onGround: false, gearDown: true, mach: 0 };
  private fbwOut: FbwOutput = { elevator: 0, aileron: 0, rudder: 0, flap: 0, lef: 0, gLimit: 9, aoaLimit: 25 * DEG, nCmd: 1, qCmd: 0, pCmd: 0 };
  private plant: FbwPlant = { aero: undefined as unknown as AeroInput, S: FALCON.wingArea, b: AERO.span, c: AERO.chord, Ixx: 1, Iyy: 1, Izz: 1 };
  private gs: GroundSample = { height: 0, nx: 0, ny: 1, nz: 0, surface: 'runway' };
  private windS: WindSample = { x: 0, y: 0, z: 0 };
  private prevAlpha = 0;
  private wasOnGround = false;
  private stallLatched = false;
  private tmpA = new Vector3();
  private tmpB = new Vector3();
  private tmpC = new Vector3();
  private qInv = new Quaternion();
  private forceW = new Vector3();
  private momentB = new Vector3();
  private contactTotal = new Vector3();

  constructor(ground: GroundProvider, cfg: AircraftConfig = FALCON) {
    this.cfg = cfg;
    this.ground = ground;
    this.engine = new Engine(cfg);
    this.fuel = cfg.internalFuel;
    this.gear = cfg.gear.map(() => ({ compression: 0, compressionVel: 0, force: 0, contact: false, wheelSpin: 0, wheelOmega: 0, steer: 0, damage: 0, surface: 'runway' }));
    this.updateMass();
  }

  // ---------------------------------------------------------------- frames
  /** FRD body vector → world. */
  bodyToWorld(x: number, y: number, z: number, out: Vector3): Vector3 {
    return out.set(y, -z, -x).applyQuaternion(this.quat);
  }
  /** world vector → FRD body. */
  worldToBody(v: Vector3, out: Vector3): Vector3 {
    this.qInv.copy(this.quat).invert();
    const l = this.tmpC.copy(v).applyQuaternion(this.qInv);
    return out.set(-l.z, l.x, -l.y);
  }

  get heading(): number { const f = this.tmpA.set(0, 0, -1).applyQuaternion(this.quat); let h = Math.atan2(f.x, -f.z); if (h < 0) h += Math.PI * 2; return h; }
  get pitch(): number { const f = this.tmpA.set(0, 0, -1).applyQuaternion(this.quat); return Math.asin(Math.max(-1, Math.min(1, f.y))); }
  get roll(): number { const r = this.tmpA.set(1, 0, 0).applyQuaternion(this.quat); const u = this.tmpB.set(0, 1, 0).applyQuaternion(this.quat); return Math.atan2(-r.y, u.y); }
  get verticalSpeed(): number { return this.vel.y; }
  get groundSpeed(): number { return Math.hypot(this.vel.x, this.vel.z); }
  get altitude(): number { return this.pos.y; }

  updateMass(): void {
    const storeMass = this.stores.reduce((s, st) => s + (st.released ? 0 : st.mass), 0);
    this.mass = this.cfg.emptyMass + this.fuel + storeMass;
  }

  /** Place the aircraft at rest on the ground at (x,z) facing heading (rad, clockwise from north). */
  placeOnGround(x: number, z: number, heading: number): void {
    this.ground.sample(x, z, this.gs);
    this.quat.setFromAxisAngle(new Vector3(0, 1, 0), -heading);
    // static CG height: main-gear compression under ~85 % weight
    const leg = this.cfg.gear[1];
    const comp = (this.mass * G0 * 0.43) / leg.springK;
    this.pos.set(x, this.gs.height + leg.pos[2] + leg.wheelRadius - comp, z);
    // pitch to sit on the nose gear too
    this.vel.set(0, 0, 0);
    this.p = this.q = this.r = 0;
    this.gearPos = 1; this.controls.gearDown = true;
    this.prevPos.copy(this.pos); this.prevQuat.copy(this.quat);
    this.fbw.reset();
    this.wasOnGround = true;
  }

  /** Place in flight at altitude with speed (m/s TAS) on heading. */
  placeInAir(x: number, y: number, z: number, heading: number, speed: number, pitch = 0): void {
    // trim angle of attack for 1 g at this speed/altitude (bisection on the aero model)
    // never spawn inside terrain (mission spawn heights themselves are checked by tests/spawn.test.ts)
    this.ground.sample(x, z, this.gs);
    y = Math.max(y, Math.max(0, this.gs.height) + 3);
    const atm = atmosphere(y);
    const qS = 0.5 * atm.density * speed * speed * this.cfg.wingArea;
    const need = (this.mass * G0 * Math.cos(pitch)) / Math.max(qS, 1);
    const ai = { ...this.aeroIn, V: speed, mach: speed / atm.speedOfSound, heightAGL: 1000, gear: 0 };
    let lo = -0.1, hi = 0.45;
    for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; ai.alpha = mid; if (computeAero(ai, this.coeffs).CL < need) lo = mid; else hi = mid; }
    const aTrim = (lo + hi) / 2;
    this.quat.setFromAxisAngle(new Vector3(0, 1, 0), -heading);
    this.quat.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch + aTrim));
    this.pos.set(x, y, z);
    // velocity along the flight path (pitch), body sees alpha = aTrim
    this.vel.set(0, 0, -speed).applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -heading).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch)));
    this.p = this.q = this.r = 0;
    this.prevAlpha = aTrim;
    this.nz = Math.cos(pitch);
    this.gearPos = 0; this.controls.gearDown = false;
    this.engine.rpm = 0.92; this.engine.nozzle = 0.3;
    this.prevPos.copy(this.pos); this.prevQuat.copy(this.quat);
    this.fbw.reset();
    this.wasOnGround = false;
  }

  // ---------------------------------------------------------------- step
  step(dt: number): void {
    this.prevPos.copy(this.pos);
    this.prevQuat.copy(this.quat);
    this.time += dt;
    this.events.length = 0;
    if (this.damage.crashed) { this.vel.multiplyScalar(Math.max(0, 1 - dt * 2)); this.p *= 0.9; this.q *= 0.9; this.r *= 0.9; this.pos.addScaledVector(this.vel, dt); return; }
    const c = this.controls;
    const cfg = this.cfg;

    // ---- systems: gear, canopy, airbrake actuators ----
    const wantGear = c.gearDown || this.weightOnWheels;
    const gearTarget = wantGear ? 1 : 0;
    this.gearPos += Math.sign(gearTarget - this.gearPos) * Math.min(Math.abs(gearTarget - this.gearPos), dt / cfg.gearRetractTime);
    const canopyTarget = c.canopyOpen && this.tas < 30 ? 1 : 0;
    this.canopy += Math.sign(canopyTarget - this.canopy) * Math.min(Math.abs(canopyTarget - this.canopy), dt / cfg.canopyTime);

    // ---- air data ----
    this.ground.sample(this.pos.x, this.pos.z, this.gs);
    this.groundHeight = this.gs.height;
    this.agl = this.pos.y - this.gs.height;
    this.atm = atmosphere(this.pos.y, this.wind.tempOffset, this.atm);
    this.wind.sample(this.pos.x, this.pos.y, this.pos.z, this.agl, this.time, this.windS);
    const airW = this.tmpA.set(this.vel.x - this.windS.x, this.vel.y - this.windS.y, this.vel.z - this.windS.z);
    this.worldToBody(airW, this.airVelBody);
    const u = this.airVelBody.x, v = this.airVelBody.y, w = this.airVelBody.z;
    const V = Math.sqrt(u * u + v * v + w * w);
    this.tas = V;
    this.mach = V / this.atm.speedOfSound;
    this.qbar = 0.5 * this.atm.density * V * V;
    this.ias = casFromTas(V, this.atm);
    const alpha = V > 3 ? Math.atan2(w, u) : 0;
    this.beta = V > 3 ? Math.asin(Math.max(-1, Math.min(1, v / V))) : 0;
    this.alphaDot = (alpha - this.prevAlpha) / dt;
    this.alphaDot = Math.max(-3, Math.min(3, this.alphaDot));
    this.prevAlpha = alpha;
    this.alpha = alpha;

    // ---- flight control system ----
    const fi = this.fbwIn;
    fi.stickX = c.stickX; fi.stickY = c.stickY; fi.pedals = c.pedals;
    fi.alpha = alpha; fi.beta = this.beta; fi.p = this.p; fi.q = this.q; fi.r = this.r;
    fi.nz = this.nz; fi.qbar = this.qbar; fi.V = V; fi.mach = this.mach;
    fi.theta = this.pitch; fi.phi = this.roll; fi.gamma = Math.asin(Math.max(-1, Math.min(1, this.vel.y / Math.max(1, this.vel.length()))));
    fi.onGround = this.weightOnWheels; fi.gearDown = this.gearPos > 0.5;
    // aero input with surfaces as currently deflected (used by the FBW inversion and the aero step)
    const ai = this.aeroIn;
    ai.alpha = alpha; ai.beta = this.beta; ai.mach = this.mach; ai.V = V;
    ai.p = this.p; ai.q = this.q; ai.r = this.r; ai.alphaDot = this.alphaDot;
    ai.airbrake = this.surfaces.airbrake; ai.gear = this.gearPos; ai.heightAGL = this.agl - 2.3;
    ai.flap = this.surfaces.flap; ai.lef = this.surfaces.lef;
    ai.elevator = this.surfaces.elevator; ai.aileron = this.surfaces.aileron; ai.rudder = this.surfaces.rudder;
    ai.storesDrag = this.stores.reduce((d, st) => d + (st.released ? 0 : st.drag), 0) + this.canopy * 0.05;
    ai.damage = this.damage.airframe * 0.7;
    const km = this.mass / (cfg.emptyMass + cfg.internalFuel * 0.5);
    const plant = this.plant;
    plant.aero = ai; plant.Ixx = cfg.inertia.Ixx * km; plant.Iyy = cfg.inertia.Iyy * km; plant.Izz = cfg.inertia.Izz * km;
    const lim = cfg.surfaceLimits;
    this.fbw.update(dt, fi, plant, lim, this.fbwOut);
    const s = this.surfaces, rates = cfg.surfaceRates;
    s.elevator = actuate(s.elevator, this.fbwOut.elevator, rates.elevator * dt);
    s.aileron = actuate(s.aileron, this.fbwOut.aileron, rates.aileron * dt);
    s.rudder = actuate(s.rudder, this.fbwOut.rudder, rates.rudder * dt);
    s.flap = actuate(s.flap, this.fbwOut.flap, rates.flap * dt);
    s.lef = actuate(s.lef, this.fbwOut.lef, rates.lef * dt);
    const abMax = this.gearPos > 0.5 ? 43 * DEG : lim.airbrake;
    s.airbrake = actuate(s.airbrake, c.airbrake ? abMax : 0, rates.airbrake * dt);
    // differential stabilators assist roll, flaperons combine flap + aileron
    // (TE-down positive; roll right = left TE down, right TE up)
    s.elevL = clampA(s.elevator + s.aileron * 0.35, lim.elevator);
    s.elevR = clampA(s.elevator - s.aileron * 0.35, lim.elevator);
    s.flapL = clampA(s.flap + s.aileron, lim.flap + lim.aileron * 0.5);
    s.flapR = clampA(s.flap - s.aileron, lim.flap + lim.aileron * 0.5);

    // ---- engine ----
    this.engine.update(dt, c.throttle, this.atm, this.mach, this.fuel > 0.5);
    this.fuel = Math.max(0, this.fuel - this.engine.fuelFlow * dt);
    this.updateMass();
    const m = this.mass;

    // ---- aerodynamics ----
    ai.elevator = s.elevator; ai.aileron = s.aileron; ai.rudder = s.rudder; ai.flap = s.flap; ai.lef = s.lef;
    ai.airbrake = s.airbrake;
    const co = computeAero(ai, this.coeffs);
    const S = cfg.wingArea;
    const qS = this.qbar * S;
    // forces in FRD body
    let Fx = 0, Fy = 0, Fz = 0;
    if (V > 0.5) {
      const ux = u / V, uy = v / V, uz = w / V;
      const sa = Math.sin(alpha), ca = Math.cos(alpha);
      Fx += qS * (-co.CD * ux + co.CL * sa);
      Fy += qS * (-co.CD * uy + co.CY);
      Fz += qS * (-co.CD * uz - co.CL * ca);
    }
    Fx += this.engine.thrust;
    let Mx = qS * AERO.span * co.Cl;
    let My = qS * AERO.chord * co.Cm;
    let Mz = qS * AERO.span * co.Cn;
    // ---- buffet (structural vibration excites a little pitch/roll noise, deterministic) ----
    if (co.buffet > 0.05 && V > 40) {
      const bt = this.time;
      const amp = co.buffet * this.qbar * S * 0.0016;
      My += amp * AERO.chord * Math.sin(bt * 47.3) * Math.sin(bt * 13.1);
      Mx += amp * AERO.span * 0.4 * Math.sin(bt * 39.7 + 1.3);
    }

    // world force accumulator (start with aero + thrust)
    const fw = this.bodyToWorld(Fx, Fy, Fz, this.forceW);
    const aeroThrustBodyZ = Fz;
    const mb = this.momentB.set(Mx, My, Mz);

    // ---- landing gear & structure contacts ----
    const groundF = this.contacts(dt, fw, mb, m);

    // load factor from specific force (aero + thrust + ground), body axes
    const gearBody = this.worldToBody(groundF, this.tmpB);
    this.nz = -(aeroThrustBodyZ + gearBody.z) / (m * G0);
    this.ny = (Fy + gearBody.y) / (m * G0);
    this.nx = (Fx + gearBody.x) / (m * G0);
    this.maxG = Math.max(this.maxG, this.nz);
    this.minG = Math.min(this.minG, this.nz);
    if (this.nz > 11) { this.damage.airframe = Math.min(1, this.damage.airframe + dt * 0.5); this.events.push({ type: 'overG', value: this.nz }); }

    // gravity
    fw.y -= m * G0;

    // ---- integrate translation (semi-implicit Euler) ----
    this.vel.addScaledVector(fw, dt / m);
    this.pos.addScaledVector(this.vel, dt);

    // ---- integrate rotation ----
    const k = m / (cfg.emptyMass + cfg.internalFuel * 0.5);
    const Ixx = cfg.inertia.Ixx * k, Iyy = cfg.inertia.Iyy * k, Izz = cfg.inertia.Izz * k, Ixz = cfg.inertia.Ixz * k;
    const p = this.p, q = this.q, r = this.r;
    const L1 = mb.x - (Izz - Iyy) * q * r + Ixz * p * q;
    const N1 = mb.z - (Iyy - Ixx) * p * q - Ixz * q * r;
    const Gam = Ixx * Izz - Ixz * Ixz;
    const pd = (Izz * L1 + Ixz * N1) / Gam;
    const rd = (Ixz * L1 + Ixx * N1) / Gam;
    const qd = (mb.y - (Ixx - Izz) * p * r - Ixz * (p * p - r * r)) / Iyy;
    this.p += pd * dt; this.q += qd * dt; this.r += rd * dt;
    // quaternion kinematics with three-local angular velocity (q, -r, -p)
    const wx = this.q, wy = -this.r, wz = -this.p;
    const Q = this.quat;
    const hx = 0.5 * dt;
    const qx = Q.x, qy = Q.y, qz = Q.z, qw = Q.w;
    Q.set(
      qx + hx * (qw * wx + qy * wz - qz * wy),
      qy + hx * (qw * wy + qz * wx - qx * wz),
      qz + hx * (qw * wz + qx * wy - qy * wx),
      qw + hx * (-qx * wx - qy * wy - qz * wz),
    ).normalize();

    // ---- stall event ----
    if (co.stallFactor > 0.5 && !this.stallLatched && !this.weightOnWheels) { this.stallLatched = true; this.events.push({ type: 'stall' }); }
    if (co.stallFactor < 0.2) this.stallLatched = false;
  }

  /** Landing gear struts, tyres and structural hard points. Adds to world force & body moment. */
  private contacts(dt: number, fw: Vector3, mb: Vector3, m: number): Vector3 {
    const cfg = this.cfg;
    const total = this.contactTotal.set(0, 0, 0);
    const totalOut = new Vector3();
    const up = new Vector3();
    const r = new Vector3();
    const rel = new Vector3();
    const omegaW = this.bodyToWorld(this.p, this.q, this.r, new Vector3());
    let anyWheel = false;
    const gearLocked = this.gearPos > 0.98;
    const surfaceProps = SURFACE_PROPS;
    this.scrape = 0;

    for (let i = 0; i < cfg.gear.length; i++) {
      const leg = cfg.gear[i];
      const st = this.gear[i];
      // wheel bottom (fully extended) in world
      this.bodyToWorld(leg.pos[0], leg.pos[1], leg.pos[2] + leg.wheelRadius, r);
      const wx = this.pos.x + r.x, wy = this.pos.y + r.y, wz = this.pos.z + r.z;
      this.ground.sample(wx, wz, this.gs);
      st.surface = this.gs.surface;
      const pen = this.gs.height - wy; // >0 when penetrating
      st.contact = false;
      st.force = 0;
      // steering
      const steerMax = this.tas < 15 ? 32 * DEG : this.tas < 40 ? 12 * DEG : 4 * DEG;
      st.steer = leg.steerable ? this.controls.pedals * steerMax : 0;
      // wheel spin-down when airborne
      if (!gearLocked || st.damage >= 1 || pen <= 0) {
        st.wheelOmega *= Math.max(0, 1 - dt * (this.controls.brakes > 0.1 || !this.controls.gearDown ? 3 : 0.15));
        st.wheelSpin += st.wheelOmega * dt;
        st.compression += (0 - st.compression) * Math.min(1, dt * 8);
        st.compressionVel = 0;
        continue;
      }
      if (this.gs.surface === 'water') { this.crash('Ditched in water'); return totalOut; }
      if (pen > leg.stroke + 2.5) { this.crash('Terrain collision'); return totalOut; }
      anyWheel = true;
      up.set(this.gs.nx, this.gs.ny, this.gs.nz);
      // contact point velocity
      rel.crossVectors(omegaW, r).add(this.vel);
      const compVel = -rel.dot(up);
      let comp = pen * up.y;
      const prevComp = st.compression;
      if (comp > leg.stroke) {
        // bottoming out: very stiff
        const over = comp - leg.stroke;
        comp = leg.stroke;
        if (compVel > 4.5 && st.damage < 1) { st.damage = 1; this.events.push({ type: 'gearCollapse', value: compVel, data: leg.name }); }
        st.force = 3e6 * over;
      }
      // touchdown detection
      if (prevComp <= 0.001 && !this.wasOnGround) {
        this.touchdownRate = Math.max(this.touchdownRate, compVel);
      }
      st.compression = comp;
      st.compressionVel = compVel;
      const damper = compVel > 0 ? leg.damperC : leg.damperRebound;
      let Fn = leg.springK * comp + damper * compVel + st.force;
      if (Fn < 0) Fn = 0;
      if (compVel > 3.2 && st.damage < 0.5) { st.damage = 0.5; this.events.push({ type: 'hardLanding', value: compVel, data: leg.name }); }
      if (compVel > 5.2 && st.damage < 1) { st.damage = 1; this.events.push({ type: 'gearCollapse', value: compVel, data: leg.name }); }
      st.force = Fn;
      st.contact = true;
      // tyre frame: wheel heading = body forward rotated by steer, projected on ground plane
      const fwd = this.bodyToWorld(Math.cos(st.steer), Math.sin(st.steer), 0, new Vector3());
      fwd.addScaledVector(up, -fwd.dot(up)).normalize();
      const side = new Vector3().crossVectors(up, fwd).normalize(); // points left in world? sign irrelevant (we use projection)
      const vLong = rel.dot(fwd);
      const vLat = rel.dot(side);
      const props = surfaceProps[this.gs.surface];
      const mu = props.mu * (1 - 0.3 * st.damage);
      // lateral tyre force: saturating cornering
      const latF = -Fn * mu * 1.1 * Math.tanh(vLat / 0.6);
      // longitudinal: rolling resistance + brakes (anti-skid limited)
      const brake = leg.brakes ? Math.max(this.controls.brakes, this.controls.parkingBrake ? 1 : 0) : 0;
      const longMu = props.roll + brake * mu * 0.75 + (st.damage >= 1 ? 0.6 : 0);
      const longF = -Fn * longMu * Math.tanh(vLong / (brake > 0.5 ? 0.25 : 1.5));
      // bumps on rough surfaces
      const bump = props.bump * Fn * Math.sin(wx * 1.7 + wz * 2.3) * Math.min(1, Math.abs(vLong) / 10);
      const f = new Vector3().copy(up).multiplyScalar(Fn + bump).addScaledVector(fwd, longF).addScaledVector(side, latF);
      // collapsed leg drags on structure
      if (st.damage >= 1) f.multiplyScalar(0.25);
      total.add(f);
      // moment about CG: r × f (world) → body
      const mw = new Vector3().crossVectors(r, f);
      const mbody = this.worldToBody(mw, new Vector3());
      mb.add(mbody);
      // wheel rotation
      st.wheelOmega = vLong / leg.wheelRadius;
      st.wheelSpin += st.wheelOmega * dt;
    }

    // structural hard points (belly, wingtips, nozzle …)
    for (const hp of cfg.hardPoints) {
      this.bodyToWorld(hp[0], hp[1], hp[2], r);
      const px = this.pos.x + r.x, py = this.pos.y + r.y, pz = this.pos.z + r.z;
      this.ground.sample(px, pz, this.gs);
      const pen = this.gs.height - py;
      if (pen <= 0) continue;
      // metres-deep penetration (e.g. flying into a slope) is an impact, never a spring force
      if (pen > 2.5) { this.crash(this.gs.surface === 'water' ? 'Impact with water' : 'Terrain collision'); return totalOut; }
      up.set(this.gs.nx, this.gs.ny, this.gs.nz);
      rel.crossVectors(omegaW, r).add(this.vel);
      const vn = -rel.dot(up);
      const speed = rel.length();
      if (this.gs.surface === 'water' && speed > 12) { this.crash('Impact with water'); return totalOut; }
      if (vn > 6 || (speed > 95 && vn > 2.5) || this.tas > 170) { this.crash(vn > 6 ? 'Ground impact' : 'High-speed ground contact'); return totalOut; }
      const Fn = Math.max(0, 2.5e6 * pen + 1.5e5 * vn);
      const tang = rel.clone().addScaledVector(up, -rel.dot(up));
      const ts = tang.length();
      const f = up.clone().multiplyScalar(Fn);
      if (ts > 1e-3) f.addScaledVector(tang, (-0.55 * Fn * Math.tanh(ts / 0.5)) / ts);
      total.add(f);
      mb.add(this.worldToBody(new Vector3().crossVectors(r, f), new Vector3()));
      this.scrape = Math.max(this.scrape, Math.min(1, ts / 40));
      this.damage.airframe = Math.min(1, this.damage.airframe + dt * Math.min(1, ts / 30) * 0.4);
      if (ts > 2) this.events.push({ type: 'scrape', value: ts });
    }

    const onGround = anyWheel || this.scrape > 0;
    this.weightOnWheels = anyWheel;
    if (onGround && !this.wasOnGround) {
      this.events.push({ type: 'touchdown', value: this.touchdownRate });
    }
    if (!onGround && this.wasOnGround) { this.events.push({ type: 'liftoff' }); this.touchdownRate = 0; }
    this.onGround = onGround;
    this.wasOnGround = onGround;
    // ground also stops the aircraft from sinking under terrain if everything else failed
    if (this.pos.y < this.groundHeight + 0.4) { this.pos.y = this.groundHeight + 0.4; if (this.vel.y < 0) this.vel.y = 0; }
    fw.add(total);
    void m;
    totalOut.copy(total);
    return totalOut;
  }

  crash(reason: string): void {
    if (this.damage.crashed) return;
    this.damage.crashed = true;
    this.damage.crashReason = reason;
    this.damage.airframe = 1;
    this.engine.setOff();
    this.events.push({ type: 'crash', data: reason });
  }

  releaseStore(id: string): Store | undefined {
    const st = this.stores.find((s) => s.id === id && !s.released);
    if (!st) return undefined;
    st.released = true;
    this.updateMass();
    this.events.push({ type: 'storeRelease', data: st });
    return st;
  }
}

function actuate(cur: number, cmd: number, maxStep: number): number {
  const d = cmd - cur;
  return cur + (d > maxStep ? maxStep : d < -maxStep ? -maxStep : d);
}
function clampA(v: number, l: number): number { return v > l ? l : v < -l ? -l : v; }
