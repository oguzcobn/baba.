/** International Standard Atmosphere (US 1976) up to 32 km, plus a temperature offset for weather. */
export const G0 = 9.80665;
export const R_AIR = 287.05287;
export const GAMMA = 1.4;
export const RHO0 = 1.225;
export const P0 = 101325;
export const T0 = 288.15;

export interface AtmosphereSample {
  temperature: number; // K
  pressure: number; // Pa
  density: number; // kg/m^3
  speedOfSound: number; // m/s
  sigma: number; // density ratio rho/rho0
}

/** @param h geometric altitude above mean sea level, metres. @param dT ISA deviation, K. */
export function atmosphere(h: number, dT = 0, out?: AtmosphereSample): AtmosphereSample {
  const alt = Math.max(-500, Math.min(h, 32000));
  let T: number;
  let p: number;
  if (alt <= 11000) {
    T = T0 - 0.0065 * alt;
    p = P0 * Math.pow(T / T0, G0 / (0.0065 * R_AIR));
  } else if (alt <= 20000) {
    T = 216.65;
    const p11 = 22632.06;
    p = p11 * Math.exp((-G0 * (alt - 11000)) / (R_AIR * T));
  } else {
    T = 216.65 + 0.001 * (alt - 20000);
    const p20 = 5474.889;
    p = p20 * Math.pow(T / 216.65, -G0 / (0.001 * R_AIR));
  }
  const Tw = T + dT;
  const rho = p / (R_AIR * Tw);
  const o = out ?? { temperature: 0, pressure: 0, density: 0, speedOfSound: 0, sigma: 0 };
  o.temperature = Tw;
  o.pressure = p;
  o.density = rho;
  o.speedOfSound = Math.sqrt(GAMMA * R_AIR * Tw);
  o.sigma = rho / RHO0;
  return o;
}

/** Calibrated airspeed approximation (subsonic, compressible) from true airspeed. */
export function casFromTas(tas: number, atm: AtmosphereSample): number {
  const M = tas / atm.speedOfSound;
  const qc = atm.pressure * (Math.pow(1 + 0.2 * M * M, 3.5) - 1);
  return Math.sqrt(5 * (Math.pow(qc / P0 + 1, 2 / 7) - 1)) * 340.294;
}
