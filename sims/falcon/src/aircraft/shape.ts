/**
 * Shape definition of the F-16-inspired airframe (metres, three.js local frame: nose −Z, up +Y,
 * right +X, origin at the centre of gravity, 9.4 m aft of the nose tip). Proportions follow
 * public three-view drawings of the class; this is an artistic interpretation, not a CAD copy.
 */
import { Vector3 } from 'three';
import { keyed } from './geometry';

export const Z_NOSE = -9.4;
export const Z_TAIL = 4.45; // fuselage end / nozzle attach

const k = keyed;
// fuselage section keys (z, value)
export const F = {
  cy: k([[-9.4, 0.0], [-8.4, 0.03], [-7.0, 0.07], [-5.0, 0.1], [0, 0.1], [4.45, 0.1]]),
  w: k([[-9.4, 0.004], [-9.0, 0.17], [-8.4, 0.31], [-7.4, 0.44], [-6.4, 0.51], [-5.0, 0.56], [-3.0, 0.6], [-1.0, 0.68], [1.0, 0.72], [2.4, 0.72], [3.4, 0.67], [4.45, 0.57]]),
  top: k([[-9.4, 0.004], [-9.0, 0.16], [-8.4, 0.3], [-7.4, 0.44], [-6.4, 0.53], [-5.0, 0.6], [-3.6, 0.72], [-2.6, 0.88], [-1.4, 0.98], [0.0, 0.98], [1.2, 0.9], [2.4, 0.76], [3.4, 0.64], [4.45, 0.56]]),
  bot: k([[-9.4, 0.004], [-9.0, 0.16], [-8.4, 0.3], [-7.4, 0.43], [-6.4, 0.5], [-5.0, 0.55], [-3.6, 0.58], [-2.4, 0.72], [-1.2, 0.98], [0.0, 1.05], [1.2, 1.0], [2.4, 0.88], [3.4, 0.72], [4.45, 0.56]]),
  nt: k([[-9.4, 2.0], [-7.0, 2.1], [-5.0, 2.3], [-2.0, 2.7], [2.0, 2.6], [4.45, 2.1]]),
  nb: k([[-9.4, 2.0], [-7.0, 2.2], [-5.0, 2.5], [-2.4, 2.9], [0.0, 3.2], [2.4, 2.8], [4.45, 2.1]]),
  // LERX / wing–body blend: extra half-width at the chine
  strake: k([[-5.7, 0.0], [-4.7, 0.07], [-3.6, 0.19], [-2.6, 0.33], [-1.7, 0.45], [-0.6, 0.42], [1.6, 0.34], [2.6, 0.18], [3.4, 0.03], [3.8, 0.0]]),
  chineY: k([[-6, -0.02], [0, -0.06], [4, -0.04]]),
  chineThick: k([[-6, 0.07], [-2, 0.11], [2, 0.14], [4, 0.12]]),
};

/** Cockpit opening (tub) along z with soft edges. */
export const COCKPIT = { z0: -6.25, z1: -3.15, sill: 0.5, floor: -0.42, halfW: 0.4 };
export function cockpitBlend(z: number): number {
  const a = smooth((z - COCKPIT.z0) / 0.25);
  const b = smooth((COCKPIT.z1 - z) / 0.3);
  return Math.min(a, b);
}
function smooth(t: number): number { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); }

const spow = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);

/** Angular warp: dense sampling near the sides (chine), sparse at top/bottom. */
export function ringAngle(s: number): number {
  const a = 0.55;
  const w = s + (a / (4 * Math.PI)) * Math.sin(4 * Math.PI * s);
  return Math.PI / 2 - 2 * Math.PI * w;
}

/** Fuselage surface point for station z and ring parameter s∈[0,1). */
export function fuselagePoint(z: number, s: number, out: Vector3, tub = true): Vector3 {
  const phi = ringAngle(s);
  const c = Math.cos(phi), sn = Math.sin(phi);
  const w = F.w(z), top = F.top(z), bot = F.bot(z), cy = F.cy(z);
  const n = sn >= 0 ? F.nt(z) : F.nb(z);
  let x = w * spow(c, 2 / n);
  let y = (sn >= 0 ? top : bot) * spow(sn, 2 / n);
  // chine / LERX: a thin, sharp-edged extension around the side (φ≈0 or π)
  const st = F.strake(z);
  if (st > 0) {
    const side = c >= 0 ? 1 : -1;
    const dphi = c >= 0 ? phi : (phi > 0 ? Math.PI - phi : -Math.PI - phi);
    const bw = 0.2;
    const bump = Math.exp(-(dphi / bw) * (dphi / bw));
    const sharp = Math.exp(-Math.abs(dphi / (bw * 0.45)));
    x += side * st * (0.65 * bump + 0.35 * sharp);
    // flatten towards the chine line so the strake is thin like a blended LERX
    const cyLocal = F.chineY(z);
    y = y + (cyLocal - y) * (0.85 * bump);
  }
  y += cy;
  // cockpit tub: the top arc between the sills dips into a seat well
  if (tub) {
    const b = cockpitBlend(z);
    if (b > 0 && y > COCKPIT.sill) {
      // parameter across the opening from the right sill (0) to the left sill (1)
      const rel = (top + cy - COCKPIT.sill) || 1;
      const h = Math.min(1, (y - COCKPIT.sill) / rel);
      const side = x >= 0 ? 1 : -1;
      const acr = 0.5 - side * 0.5 * (1 - h); // 0 right sill … 0.5 centre … 1 left sill
      const tx = COCKPIT.halfW * (1 - 2 * acr);
      const depth = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, acr))), 0.25);
      const ty = COCKPIT.sill - (COCKPIT.sill - COCKPIT.floor) * depth;
      x += (tx - x) * b;
      y += (ty - y) * b;
    }
  }
  return out.set(x, y, z);
}

/** Canopy bubble: height above sill and half-width along z. */
export const CANOPY = {
  z0: -6.45, z1: -2.55,
  h: k([[-6.45, 0.0], [-6.1, 0.2], [-5.5, 0.43], [-4.8, 0.55], [-4.0, 0.56], [-3.3, 0.5], [-2.9, 0.43], [-2.55, 0.38]]),
  w: k([[-6.45, 0.3], [-6.0, 0.4], [-5.0, 0.44], [-4.0, 0.44], [-3.2, 0.42], [-2.55, 0.36]]),
  base: k([[-6.45, 0.46], [-5.0, 0.49], [-3.5, 0.5], [-2.55, 0.6]]),
};

/** Wing planform (right side). */
export const WING = {
  root: { span: 0.75, le: -2.0, te: 2.45, thickness: 0.042, offset: -0.06 },
  kink: { span: 3.3, le: -0.06, te: 2.38, thickness: 0.04, offset: -0.02 },
  tip: { span: 4.72, le: 1.32, te: 2.3, thickness: 0.038, offset: 0.0 },
  lefChord: 0.16,
  flaperon: { span0: 0.95, span1: 3.3, chord0: 0.76 },
};

export const STAB = {
  pivot: new Vector3(0.62, -0.06, 4.05),
  root: { span: 0, le: -1.05, te: 1.25, thickness: 0.035 },
  tip: { span: 2.12, le: 0.68, te: 1.38, thickness: 0.03 },
  anhedral: -10 * Math.PI / 180,
};

export const FIN = {
  baseY: 0.55,
  root: { span: 0.2, le: 1.05, te: 4.62, thickness: 0.045 },
  tip: { span: 2.75, le: 3.98, te: 4.92, thickness: 0.035 },
  rudderChord0: 0.72, rudderSpan: [0.75, 2.5] as [number, number],
};

/** Store stations (three local). 1/9 wing-tip rails … 5 centreline. */
export const STATIONS: { id: number; pos: Vector3; kind: 'tip' | 'wing' | 'center' }[] = [
  { id: 1, pos: new Vector3(-4.9, -0.07, 1.6), kind: 'tip' },
  { id: 2, pos: new Vector3(-3.9, -0.4, 1.75), kind: 'wing' },
  { id: 3, pos: new Vector3(-2.9, -0.44, 1.3), kind: 'wing' },
  { id: 4, pos: new Vector3(-1.9, -0.46, 0.95), kind: 'wing' },
  { id: 5, pos: new Vector3(0, -1.22, 0.3), kind: 'center' },
  { id: 6, pos: new Vector3(1.9, -0.46, 0.95), kind: 'wing' },
  { id: 7, pos: new Vector3(2.9, -0.44, 1.3), kind: 'wing' },
  { id: 8, pos: new Vector3(3.9, -0.4, 1.75), kind: 'wing' },
  { id: 9, pos: new Vector3(4.9, -0.07, 1.6), kind: 'tip' },
];
