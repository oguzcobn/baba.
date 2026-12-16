import type { Aircraft } from '../physics/aircraft';

const G = 9.80665;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const wrapPi = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** Inverse of the FBW stick shaping 0.3x + 0.7x³ (Newton iterations). */
function unshape(f: number): number {
  f = clamp(f, -1, 1);
  let x = f;
  for (let i = 0; i < 6; i++) x -= (0.3 * x + 0.7 * x * x * x - f) / (0.3 + 2.1 * x * x);
  return clamp(x, -1, 1);
}

export interface ApTarget {
  heading?: number;   // rad, clockwise from north
  altitude?: number;  // m MSL
  speed?: number;     // m/s true
  /** steer towards this world point instead of a heading (x, y = altitude, z) */
  point?: { x: number; y: number; z: number };
  maxBank?: number;   // rad
  maxG?: number;
}

/**
 * Simple 3-axis autopilot that flies the aircraft *through its controls*: it writes stick, pedal and
 * throttle values which then go through the same FBW and 6-DOF physics as player inputs. Used for AI
 * aircraft (formation lead, combat drones) and the cinematic mode.
 */
export class Autopilot {
  target: ApTarget = {};
  private thrI = 0;

  update(dt: number, ac: Aircraft): void {
    const t = this.target;
    const c = ac.controls;
    const V = Math.max(60, ac.tas);
    // heading / point steering
    let hdgCmd = t.heading ?? ac.heading;
    let altCmd = t.altitude ?? ac.pos.y;
    if (t.point) {
      const dx = t.point.x - ac.pos.x, dz = t.point.z - ac.pos.z;
      hdgCmd = Math.atan2(dx, -dz);
      altCmd = t.point.y;
    }
    const maxBank = t.maxBank ?? 1.05;
    const hErr = wrapPi(hdgCmd - ac.heading);
    const bankCmd = clamp(hErr * 2.2, -maxBank, maxBank);
    const pDes = clamp(2.2 * (bankCmd - ac.roll), -2.5, 2.5);
    const rollAuth = Math.max(0.2, Math.min(1, ac.qbar / 9000));
    c.stickX = unshape(pDes / (ac.fbw.rollRateMax * rollAuth));
    // altitude → flight-path angle → load factor
    const gamma = Math.asin(clamp(ac.vel.y / Math.max(1, ac.vel.length()), -1, 1));
    const gammaCmd = clamp((altCmd - ac.pos.y) * 0.004 - ac.vel.y * 0.0, -0.4, 0.4);
    const cph = Math.cos(ac.roll);
    const nNeutral = Math.cos(ac.pitch) / Math.max(0.5, cph);
    const nDes = clamp(nNeutral + (gammaCmd - gamma) * (V / G) * 1.6, -1, t.maxG ?? 6);
    const gMax = ac.fbw.gMax, gMin = ac.fbw.gMin;
    c.stickY = nDes >= nNeutral ? clamp((nDes - nNeutral) / (gMax - nNeutral), 0, 1) : -clamp((nNeutral - nDes) / (nNeutral - gMin), 0, 1);
    c.pedals = 0;
    // speed → throttle (PI), AB allowed for big deficits
    if (t.speed !== undefined) {
      const e = t.speed - ac.tas;
      this.thrI = clamp(this.thrI + e * dt * 0.01, -0.3, 0.3);
      c.throttle = clamp(0.62 + e * 0.02 + this.thrI, 0.05, e > 40 ? 1 : 0.8);
    }
  }
}
