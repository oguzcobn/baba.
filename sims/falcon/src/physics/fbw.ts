/**
 * Synthetic fly-by-wire for entertainment simulation (NOT a real flight-control law).
 *
 * Structure (generic textbook design): outer loops turn pilot commands into body-rate commands
 * (pitch: load-factor command blended with pitch-rate command at low dynamic pressure, AoA and g
 * limiters; roll: roll-rate command; yaw: coordinated-turn rate + sideslip suppression); inner
 * loops use nonlinear dynamic inversion of the simulator's own aerodynamic model to find the
 * surface deflection that produces the desired angular acceleration.
 */
import { computeAero, type AeroCoeffs, type AeroInput } from './aero';

const DEG = Math.PI / 180;
const G = 9.80665;

export interface FbwInput {
  stickX: number; // -1..1, + roll right
  stickY: number; // -1..1, + pull (nose up)
  pedals: number; // -1..1, + nose right
  alpha: number; beta: number;
  p: number; q: number; r: number;
  nz: number; // body normal load factor (g, + up)
  qbar: number; // Pa
  V: number; // TAS
  theta: number; phi: number; // pitch / bank (rad)
  gamma: number; // flight-path angle (rad)
  onGround: boolean;
  gearDown: boolean;
  mach: number;
}

export interface FbwPlant {
  aero: AeroInput; // current aero input (surfaces as presently deflected)
  S: number; b: number; c: number;
  Ixx: number; Iyy: number; Izz: number;
}

export interface FbwOutput {
  elevator: number; aileron: number; rudder: number; flap: number; lef: number;
  gLimit: number; aoaLimit: number; nCmd: number; qCmd: number; pCmd: number;
}

export class FlyByWire {
  enabled = true;
  gMax = 9;
  gMin = -3;
  aoaLimit = 25 * DEG;
  rollRateMax = 240 * DEG;
  /** Flight-path hold when the stick is released (synthetic gameplay assist). */
  pathHold = true;
  private nInt = 0;
  private gammaRef: number | null = null;
  private tmpIn: AeroInput = { alpha: 0, beta: 0, mach: 0, V: 0, p: 0, q: 0, r: 0, alphaDot: 0, elevator: 0, aileron: 0, rudder: 0, flap: 0, lef: 0, airbrake: 0, gear: 0, heightAGL: 100, storesDrag: 0, damage: 0 };
  private c0: AeroCoeffs = { CL: 0, CD: 0, CY: 0, Cl: 0, Cm: 0, Cn: 0, stallFactor: 0, buffet: 0 };
  private c1: AeroCoeffs = { CL: 0, CD: 0, CY: 0, Cl: 0, Cm: 0, Cn: 0, stallFactor: 0, buffet: 0 };

  reset(): void { this.nInt = 0; this.gammaRef = null; }

  update(dt: number, i: FbwInput, plant: FbwPlant, limits: { elevator: number; aileron: number; rudder: number; flap: number; lef: number }, out: FbwOutput): FbwOutput {
    const gearMode = i.gearDown;
    const aoaLim = gearMode ? 15.5 * DEG : this.aoaLimit;
    out.aoaLimit = aoaLim;
    out.gLimit = this.gMax;

    // ---------- Flaps (scheduled, both modes) ----------
    out.flap = gearMode ? limits.flap * Math.min(1, Math.max(0, (130 - i.V) / 30 + 0.6)) : 0;
    out.lef = i.onGround ? 0 : Math.max(0, Math.min(limits.lef, 1.38 * i.alpha - (i.mach > 0.9 ? 6 * DEG : 0) + 1.45 * DEG));

    if (!this.enabled) {
      out.elevator = -i.stickY * limits.elevator;
      out.aileron = i.stickX * limits.aileron;
      out.rudder = i.pedals * limits.rudder;
      out.nCmd = 1; out.qCmd = 0; out.pCmd = 0;
      return out;
    }

    const V = Math.max(i.V, 40);
    const gV = G / V;
    const cth = Math.cos(i.theta), cph = Math.cos(i.phi);

    // ---------- Pitch outer loop ----------
    const sy = i.stickY;
    let nNeutral = i.onGround ? 1 : cth / Math.max(0.5, cph);
    nNeutral = Math.min(2, Math.max(0, nNeutral));
    if (this.pathHold && !i.onGround && Math.abs(sy) < 0.04 && Math.abs(i.phi) < 70 * DEG) {
      if (this.gammaRef === null) this.gammaRef = i.gamma;
      nNeutral += Math.max(-0.8, Math.min(0.8, (this.gammaRef - i.gamma) * (V / G) * 0.5));
    } else this.gammaRef = null;
    let nCmd = sy >= 0 ? nNeutral + sy * (this.gMax - nNeutral) : nNeutral + -sy * (this.gMin - nNeutral);
    nCmd = Math.max(this.gMin, Math.min(this.gMax, nCmd));
    out.nCmd = nCmd;

    // g-command → pitch-rate command (+ integral for steady-state accuracy)
    const nErr = nCmd - i.nz;
    const blend = Math.min(1, Math.max(0, (i.qbar - 3500) / 6000)); // 0 rate mode … 1 g mode
    if (!i.onGround && blend > 0.2) this.nInt = Math.max(-0.25, Math.min(0.25, this.nInt + nErr * gV * dt * 1.2));
    else this.nInt *= Math.max(0, 1 - dt * 2);
    const qFromN = gV * (nCmd - cth * cph) + gV * nErr * 0.8 + this.nInt;
    const qRate = sy * 20 * DEG + (sy === 0 && !i.onGround ? gV * (nNeutral - cth * cph) : 0);
    let qCmd = blend * qFromN + (1 - blend) * qRate;
    // AoA limiter (alpha converges to the limit at ~2.5 /s) and g limiter
    const alphaDotEst = i.q - gV * (i.nz - cth * cph);
    const alphaPred = i.alpha + 0.3 * Math.max(0, alphaDotEst);
    const qAtAlphaLim = 3 * (aoaLim - 1 * DEG - alphaPred) + gV * (i.nz - cth * cph);
    if (qCmd > qAtAlphaLim) qCmd = qAtAlphaLim;
    const qAtNegAlpha = 2.5 * (-10 * DEG - i.alpha) + gV * (i.nz - cth * cph);
    if (qCmd < qAtNegAlpha) qCmd = qAtNegAlpha;
    const qAtGLim = gV * (this.gMax - cth * cph) + 1.5 * gV * (this.gMax - i.nz);
    if (qCmd > qAtGLim) qCmd = qAtGLim;
    out.qCmd = qCmd;

    // ---------- Roll outer loop ----------
    const rollAuth = Math.min(1, i.qbar / 9000) * (1 - Math.min(0.75, Math.max(0, (i.alpha - 15 * DEG) / (20 * DEG))));
    const pMax = this.rollRateMax * Math.max(0.2, rollAuth) * (gearMode ? 0.55 : 1);
    const pCmd = shape(i.stickX) * pMax;
    out.pCmd = pCmd;

    // ---------- Yaw outer loop ----------
    const turnR = i.V > 30 ? (G * Math.sin(i.phi) * cth) / V : 0;
    const rCmd = i.onGround ? 0 : turnR + i.pedals * 12 * DEG + i.p * Math.sin(i.alpha); // stability-axis roll

    // ---------- Inner loops: dynamic inversion of the aero model ----------
    const qS = Math.max(i.qbar, 300) * plant.S;
    const tin = this.tmpIn;
    Object.assign(tin, plant.aero);
    tin.elevator = 0; tin.aileron = 0; tin.rudder = 0;
    const base = computeAero(tin, this.c0);
    const step = 0.05;
    tin.elevator = step; const cmE = (computeAero(tin, this.c1).Cm - base.Cm) / step; tin.elevator = 0;
    tin.aileron = step; const clA = (computeAero(tin, this.c1).Cl - base.Cl) / step; tin.aileron = 0;
    tin.rudder = step; const cnR = (computeAero(tin, this.c1).Cn - base.Cn) / step; tin.rudder = 0;

    // pitch
    const qdotDes = 4.5 * (qCmd - i.q);
    const cmNeed = (plant.Iyy * qdotDes) / (qS * plant.c);
    let de = Math.abs(cmE) > 1e-4 ? (cmNeed - base.Cm) / cmE : 0;
    if (i.onGround && i.V < 55) de = -sy * limits.elevator + 0.3 * i.q; // direct link for rotation
    out.elevator = clamp(de, limits.elevator);

    // roll
    const pdotDes = 6 * (pCmd - i.p);
    const clNeed = (plant.Ixx * pdotDes) / (qS * plant.b);
    let da = Math.abs(clA) > 1e-4 ? (clNeed - base.Cl) / clA : 0;
    if (i.onGround && i.V < 40) da = i.stickX * limits.aileron * 0.5;
    out.aileron = clamp(da, limits.aileron);

    // yaw (sideslip suppression via rate + beta feedback)
    const rdotDes = 3 * (rCmd - i.r) + (i.onGround ? 0 : 6 * i.beta);
    const cnNeed = (plant.Izz * rdotDes) / (qS * plant.b);
    let dr = Math.abs(cnR) > 1e-4 ? (cnNeed - base.Cn) / cnR : 0;
    if (i.onGround) dr = i.pedals * limits.rudder;
    out.rudder = clamp(dr, limits.rudder);
    return out;
  }
}

function clamp(v: number, lim: number): number { return v > lim ? lim : v < -lim ? -lim : v; }
function shape(x: number): number { return 0.3 * x + 0.7 * x * x * x; }
