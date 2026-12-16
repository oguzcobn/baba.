import { MathUtils, type MeshStandardMaterial } from 'three';
import type { Aircraft } from '../physics/aircraft';
import type { AircraftParts } from './model';

const sstep = (a: number, b: number, x: number) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * Drives every animated part from the simulation state each rendered frame (continuous, no
 * discrete pops). Purely visual: it never feeds back into the physics.
 */
export class AircraftAnimator {
  private t = 0;
  private headYaw = 0; private headPitch = 0;
  private lookTimer = 0; private lookTarget = 0;
  lightsOn = true;
  formationLights = 0;

  constructor(public parts: AircraftParts) {}

  update(dt: number, ac: Aircraft, opts: { lookYaw?: number; strobeOn?: boolean } = {}): void {
    this.t += dt;
    const p = this.parts, s = ac.surfaces, buff = ac.coeffs.buffet;
    const flutter = (k: number) => buff * 0.01 * Math.sin(this.t * (37 + k * 5.3));
    p.flaperonL.rotation.x = s.flapL + flutter(1);
    p.flaperonR.rotation.x = s.flapR + flutter(2);
    p.lefL.rotation.x = -s.lef;
    p.lefR.rotation.x = -s.lef;
    p.stabL.rotation.x = s.elevL + flutter(3);
    p.stabR.rotation.x = s.elevR + flutter(4);
    p.rudder.rotation.x = s.rudder;
    const ab = s.airbrake;
    p.airbrakes[0].rotation.x = -ab; p.airbrakes[1].rotation.x = ab;
    p.airbrakes[2].rotation.x = -ab; p.airbrakes[3].rotation.x = ab;

    // nozzle petals: exit radius 0.36 (closed) … 0.56 (open)
    const rExit = 0.36 + 0.2 * ac.engine.nozzle;
    const tilt = Math.asin(MathUtils.clamp((0.55 - rExit) / 1.1, -0.5, 0.5));
    for (const pt of p.nozzlePetals) pt.children[0].rotation.x = tilt;
    const hot = p.materials.hot;
    hot.emissiveIntensity = Math.max(0, (ac.engine.rpm - 0.65) * 1.2) + ac.engine.ab * 7;

    // canopy (hinged aft, lifts ~32°)
    p.canopy.rotation.x = ac.canopy * 32 * MathUtils.DEG2RAD;

    // landing gear: doors lead, legs follow, wheels spin/steer, oleos compress
    const g = ac.gearPos;
    const doors = sstep(0, 0.22, g);
    const legs = sstep(0.18, 0.88, g);
    for (let i = 0; i < p.gear.length; i++) {
      const leg = p.gear[i];
      const st = ac.gear[i];
      if (leg.name === 'nose') {
        leg.pivot.rotation.x = -(1 - legs) * 1.62;
        leg.oleo.position.y = -0.55 + st.compression;
        if (leg.steer) leg.steer.rotation.y = -st.steer * legs;
        leg.doors.forEach((d, k) => (d.rotation.z = (k === 0 ? -1 : 1) * doors * 1.45 * (1 - 0.0)));
      } else {
        const side = leg.name === 'left' ? -1 : 1;
        leg.pivot.rotation.x = (1 - legs) * 1.55;
        leg.pivot.rotation.z = -side * (1 - legs) * 0.25;
        leg.oleo.position.y = -0.65 + st.compression;
        leg.oleo.rotation.y = side * (1 - legs) * 1.4;
        leg.doors[0].rotation.z = side * doors * 1.5;
      }
      leg.wheel.rotation.x = -st.wheelSpin;
      leg.pivot.visible = g > 0.01 || true;
    }

    // cockpit controls follow the pilot's inputs (side-stick moves only a few degrees)
    const c = ac.controls;
    p.stick.rotation.set(-c.stickY * 0.12, 0, -c.stickX * 0.12);
    p.throttle.rotation.x = -(c.throttle - 0.4) * 0.6;
    p.pilot.armR.rotation.set(-0.15 - c.stickY * 0.05, 0, 0.18 - c.stickX * 0.06);
    p.pilot.armL.rotation.set(-0.15 - (c.throttle - 0.5) * 0.25, 0, -0.18);

    // pilot head: scans the sky, looks into turns, sags under g
    this.lookTimer -= dt;
    if (this.lookTimer <= 0) { this.lookTimer = 2 + Math.random() * 4; this.lookTarget = (Math.random() - 0.5) * 1.6; }
    const intoTurn = MathUtils.clamp(ac.roll * 0.8, -1.1, 1.1) * (Math.abs(ac.nz) > 2 ? 1 : 0.3);
    const targetYaw = opts.lookYaw ?? (Math.abs(intoTurn) > 0.3 ? -intoTurn : this.lookTarget);
    this.headYaw += (targetYaw - this.headYaw) * Math.min(1, dt * 2.5);
    const gSag = MathUtils.clamp((ac.nz - 1) * 0.025, -0.1, 0.18);
    this.headPitch += (gSag - this.headPitch) * Math.min(1, dt * 6);
    p.pilot.head.rotation.set(-this.headPitch, this.headYaw, 0);

    // lights
    const strobe = (opts.strobeOn ?? this.lightsOn) && (this.t % 1.2) < 0.06;
    (p.lights.strobe.material as MeshStandardMaterial).emissiveIntensity = strobe ? 40 : 0;
    p.lights.strobe.visible = strobe;
    for (const m of [p.lights.navL, p.lights.navR, p.lights.tail]) { (m.material as MeshStandardMaterial).emissiveIntensity = this.lightsOn ? 6 : 0; }
    for (const m of p.lights.formation) (m.material as MeshStandardMaterial).emissiveIntensity = this.formationLights * 3;
  }
}
