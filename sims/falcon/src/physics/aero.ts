/**
 * Generic fighter aerodynamic coefficient build-up (entertainment calibration).
 * Stability axes for lift/drag, body FRD for side force and moments.
 */
const DEG = Math.PI / 180;

export interface AeroInput {
  alpha: number; // rad
  beta: number; // rad
  mach: number;
  V: number; // true airspeed m/s
  p: number; q: number; r: number; // body rates rad/s
  alphaDot: number;
  elevator: number; // rad, +TE down (nose down)
  aileron: number; // rad, + rolls right
  rudder: number; // rad, + yaws nose right
  flap: number; // rad, trailing-edge flaperon symmetric down
  lef: number; // rad, leading-edge flap down
  airbrake: number; // rad opening
  gear: number; // 0 up .. 1 down
  heightAGL: number; // m, for ground effect
  storesDrag: number; // added ΔCD0 from external stores
  damage: number; // 0 intact .. 1 destroyed (reduces lift, adds drag)
}

export interface AeroCoeffs {
  CL: number; CD: number; CY: number;
  Cl: number; Cm: number; Cn: number;
  stallFactor: number; // 0 attached .. 1 fully separated (for buffet / FX)
  buffet: number; // 0..1 buffet intensity
}

export const AERO = {
  span: 9.96,
  chord: 3.45,
  aspectRatio: (9.96 * 9.96) / 27.87,
  CLalpha: 4.2,
  CLmaxAttached: 1.7,
  vortexLift: 0.8,
  CD0: 0.0175,
  oswald: 0.75,
  alphaStallStart: 30 * DEG,
  alphaStallFull: 42 * DEG,
};

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Subsonic Prandtl–Glauert / supersonic Ackeret blended lift-slope factor. */
export function compressibilityFactor(M: number): number {
  if (M < 0.85) return 1 / Math.sqrt(1 - Math.min(M, 0.85) ** 2);
  if (M < 1.15) {
    // transonic plateau, blend from 1.9 at M .85 to ~1.55 at 1.15
    const t = (M - 0.85) / 0.3;
    return 1 / Math.sqrt(1 - 0.85 * 0.85) * (1 - t) + 1.55 * t;
  }
  return Math.max(0.55, 4 / (AERO.CLalpha * Math.sqrt(M * M - 1)) * 1.6);
}

/** Wave / transonic drag rise ΔCD0 (Mach). */
export function waveDrag(M: number): number {
  if (M < 0.82) return 0;
  if (M < 1.05) { const t = (M - 0.82) / 0.23; return 0.028 * t * t * (3 - 2 * t); }
  return 0.028 - 0.009 * Math.min(1, (M - 1.05) / 0.95);
}

export function computeAero(i: AeroInput, out: AeroCoeffs): AeroCoeffs {
  const a = i.alpha;
  const aa = Math.abs(a);
  const sgn = a >= 0 ? 1 : -1;
  const M = i.mach;
  const V = Math.max(i.V, 1);
  const comp = Math.min(1.9, compressibilityFactor(M));
  const ctrlEff = M < 0.9 ? 1 : M < 1.2 ? 1 - 0.35 * (M - 0.9) / 0.3 : 0.65 - 0.1 * Math.min(1, (M - 1.2) / 0.8);

  // ---- Lift ----
  const CLa = AERO.CLalpha * Math.min(comp, 1.6);
  const x = (CLa * aa) / AERO.CLmaxAttached;
  const CLatt = (AERO.CLmaxAttached * x) / Math.pow(1 + x * x * x * x, 0.25);
  const sa = Math.sin(aa), ca = Math.cos(aa);
  const vortex = M < 1 ? AERO.vortexLift * sa * sa * ca : AERO.vortexLift * 0.4 * sa * sa * ca;
  const stall = smoothstep(AERO.alphaStallStart, AERO.alphaStallFull, aa);
  const CLflat = 1.05 * Math.sin(2 * aa);
  let CL = sgn * ((1 - stall) * (CLatt + vortex) + stall * CLflat);
  // flaps / LEF (LEF delays stall a little, mainly modelled via drag & small lift)
  const flapCL = 0.55 * Math.sin(i.flap) * (1 - stall * 0.5);
  CL += flapCL + 0.08 * Math.sin(i.lef);
  // pitch-rate / alpha-dot lift contributions (tail)
  const qhat = (i.q * AERO.chord) / (2 * V);
  CL += 2.2 * qhat + 0.7 * (i.alphaDot * AERO.chord) / (2 * V);
  // ground effect: higher lift, lower induced drag close to the ground
  const hb = Math.max(i.heightAGL, 0.1) / AERO.span;
  const geLift = 1 + 0.12 * Math.exp(-hb * 4);
  const geInd = (16 * hb) ** 2 / (1 + (16 * hb) ** 2);
  CL *= geLift * (1 - 0.6 * i.damage);

  // ---- Drag ----
  const K = 1 / (Math.PI * AERO.oswald * AERO.aspectRatio) * (M > 1 ? 1 + 0.9 * (M - 1) : 1);
  const CLind = (1 - stall) * (CLatt + vortex);
  let CD = AERO.CD0 + waveDrag(M) + K * CLind * CLind * geInd + stall * 1.35 * sa * sa;
  CD += 0.3 * sa * sa * sa; // body drag at high alpha
  CD += 0.026 * i.gear + 0.07 * Math.sin(i.flap) + 0.012 * Math.sin(i.lef);
  CD += 0.085 * Math.sin(Math.max(0, i.airbrake));
  CD += i.storesDrag + 0.12 * i.damage;

  // ---- Side force ----
  const beta = i.beta;
  const CY = -1.0 * beta - 0.15 * i.rudder * ctrlEff + 0.2 * (i.r * AERO.span) / (2 * V);

  // ---- Moments ----
  const phat = (i.p * AERO.span) / (2 * V);
  const rhat = (i.r * AERO.span) / (2 * V);
  const CLabs = Math.abs(CL);
  // Pitch: near-neutral subsonic, stable supersonic (aerodynamic centre moves aft)
  const Cma = M < 0.9 ? -0.08 : M < 1.2 ? -0.08 - 0.5 * (M - 0.9) / 0.3 : -0.58;
  let Cm = 0.004 + Cma * a + -0.5 * i.elevator * ctrlEff - 4.8 * qhat - 1.6 * (i.alphaDot * AERO.chord) / (2 * V);
  Cm += -0.18 * stall * sgn; // pitch break: nose drops when the wing is fully stalled
  Cm += -0.02 * Math.sin(i.flap) + 0.015 * Math.sin(Math.max(0, i.airbrake));
  Cm += (geLift - 1) * -0.25; // ground-effect nose-down tendency

  // Roll
  const aileronEff = ctrlEff * Math.max(0.25, Math.cos(aa) ** 2) * (1 - 0.5 * stall);
  const Clb = -0.09 - 0.25 * Math.min(aa, 0.6);
  let Cl = Clb * beta + 0.105 * i.aileron * aileronEff + 0.012 * i.rudder * ctrlEff - 0.38 * phat + (0.06 + 0.25 * CLabs) * rhat;
  // Yaw: directional stability decays at high alpha
  const Cnb = 0.12 * (1 - Math.min(1.4, aa / (32 * DEG))) * (M > 1.4 ? 0.7 : 1);
  let Cn = Cnb * beta + 0.075 * i.rudder * ctrlEff * Math.max(0.3, ca) - 0.006 * i.aileron * aileronEff - (0.04 + 0.12 * CLabs) * phat - 0.42 * rhat;

  // Stall asymmetry: wing-drop tendency proportional to sideslip & stall
  Cl += -0.04 * stall * Math.sign(beta || 1e-9) * Math.min(1, Math.abs(beta) * 20);
  Cn += 0.03 * stall * Math.sign(beta || 1e-9) * Math.min(1, Math.abs(beta) * 20);

  out.CL = CL; out.CD = CD; out.CY = CY; out.Cl = Cl; out.Cm = Cm; out.Cn = Cn;
  out.stallFactor = stall;
  out.buffet = Math.min(1, smoothstep(18 * DEG, 32 * DEG, aa) * 0.7 + stall * 0.6 + (M > 0.92 && M < 1.08 ? 0.15 : 0));
  return out;
}
