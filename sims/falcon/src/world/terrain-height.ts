/**
 * Deterministic world: height and surface type as pure functions of (x, z). Used by the flight
 * model (ground contact), the terrain mesher (worker) and object placement, so what you see is
 * exactly what you collide with.
 *
 * World frame: X east, Z south, metres. Main airbase at the origin, runway 36/18.
 */
import { Noise2 } from './noise';
import type { GroundProvider, GroundSample, SurfaceType } from '../physics/ground';

export const AIRPORT = {
  elevation: 40,
  runway: { x: 0, z0: -1500, z1: 1500, width: 45 },
  taxiway: { x: 200, width: 23, z0: -1460, z1: 1460 },
  connectors: [-1460, -700, 0, 700, 1460],
  apron: { x0: 228, x1: 560, z0: -320, z1: 420 },
  flatRadius: 2300,
  blendRadius: 3600,
};

/** Secondary mountain airstrip (for mountain / emergency missions). */
export const STRIP = { x: 21000, z: -26000, elevation: 0, length: 1600, width: 30, heading: 0.6 };

export const CITY = { x: -9500, z: 3500, radius: 3200 };
export const CARRIER = { x: -26000, z: 14000, heading: 1.2 };
export const WORLD_HALF = 65536; // terrain quadtree half-extent (m)

const N = new Noise2(20261216);
const N2 = new Noise2(7);

const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Continental shape: > 0 land, < 0 sea. */
function shore(x: number, z: number): number {
  const c = N.fbm(x / 34000, z / 34000, 4) * 1.4;
  const bias = 0.18 + x * 0.000022 - z * 0.000016;
  const airportBump = 0.55 * Math.exp(-((x * x + z * z) / (9000 * 9000)));
  const cityBump = 0.35 * Math.exp(-(((x - CITY.x) ** 2 + (z - CITY.z) ** 2) / (4000 * 4000)));
  return c + bias + airportBump + cityBump;
}

function rawHeight(x: number, z: number): number {
  // domain warp for natural, non-repeating forms
  const wx = x + N2.fbm(x / 12000, z / 12000, 3) * 1800;
  const wz = z + N2.fbm(x / 12000 + 5.2, z / 12000 - 3.1, 3) * 1800;
  const s = shore(wx, wz);
  if (s < 0) {
    // sea floor plus scattered volcanic islands
    let h = s * 900 - 8;
    const isl = N.fbm(x / 5200 + 40, z / 5200 - 13, 4);
    if (isl > 0.24) h += (isl - 0.24) * 5200 * sstep(-0.9, -0.1, s);
    return h;
  }
  const lowland = s * 220 + N.fbm(x / 3000, z / 3000, 5) * 45 + 6;
  const hills = Math.max(0, N.fbm(x / 7000 + 3, z / 7000, 5)) * 520 * sstep(0.05, 0.5, s);
  const mMask = sstep(0.42, 1.05, s + N2.fbm(x / 26000, z / 26000, 2) * 0.35);
  const ridge = N.ridged(wx / 11000, wz / 11000, 6);
  const mountains = Math.pow(ridge, 1.6) * 3300 * mMask;
  // coastal approach: soften the land near the shoreline into beaches
  const coast = sstep(0, 0.06, s);
  return (lowland + hills + mountains) * coast + 1.5 * (1 - coast);
}

function inRunwayRect(x: number, z: number, margin = 0): boolean {
  const r = AIRPORT.runway;
  return Math.abs(x - r.x) <= r.width / 2 + margin && z >= r.z0 - margin && z <= r.z1 + margin;
}

/** Paved surface category at (x,z) or null. */
export function pavement(x: number, z: number): 'runway' | 'taxiway' | null {
  if (inRunwayRect(x, z)) return 'runway';
  const t = AIRPORT.taxiway;
  if (Math.abs(x - t.x) <= t.width / 2 && z >= t.z0 && z <= t.z1) return 'taxiway';
  for (const cz of AIRPORT.connectors) if (Math.abs(z - cz) <= t.width / 2 && x >= AIRPORT.runway.width / 2 - 1 && x <= t.x) return 'taxiway';
  const a = AIRPORT.apron;
  if (x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1) return 'taxiway';
  // mountain strip
  const dx = x - STRIP.x, dz = z - STRIP.z;
  const ca = Math.cos(STRIP.heading), sa = Math.sin(STRIP.heading);
  const along = dx * sa - dz * ca;
  const across = dx * ca + dz * sa;
  if (Math.abs(along) <= STRIP.length / 2 && Math.abs(across) <= STRIP.width / 2) return 'runway';
  return null;
}

let stripElevation = NaN;
export function height(x: number, z: number): number {
  let h = rawHeight(x, z);
  // main airbase: flatten a large pad and blend smoothly into the countryside
  const d = Math.hypot(x * 0.8, z * 0.55);
  const wA = 1 - sstep(AIRPORT.flatRadius * 0.55, AIRPORT.blendRadius * 0.55, d);
  if (wA > 0) h = h + (AIRPORT.elevation - h) * wA;
  // mountain strip: flatten along its axis
  if (Number.isNaN(stripElevation)) stripElevation = Math.max(200, rawHeight(STRIP.x, STRIP.z));
  const dx = x - STRIP.x, dz = z - STRIP.z;
  const ca = Math.cos(STRIP.heading), sa = Math.sin(STRIP.heading);
  const along = Math.abs(dx * sa - dz * ca);
  const across = Math.abs(dx * ca + dz * sa);
  const wS = (1 - sstep(STRIP.length / 2 + 100, STRIP.length / 2 + 700, along)) * (1 - sstep(STRIP.width + 60, STRIP.width + 600, across));
  if (wS > 0) h = h + (stripElevation - h) * wS;
  // city: gentle flattening for building plots
  const dc = Math.hypot(x - CITY.x, z - CITY.z);
  if (dc < CITY.radius * 1.3) { const wc = (1 - sstep(CITY.radius * 0.6, CITY.radius * 1.3, dc)) * 0.75; const ref = Math.max(8, rawHeight(CITY.x, CITY.z)); h = h + (Math.max(ref, Math.min(h, ref + 60)) - h) * wc; }
  return h;
}
export function stripElev(): number { if (Number.isNaN(stripElevation)) height(STRIP.x, STRIP.z); return stripElevation; }

export function surfaceAt(x: number, z: number, h: number, slope: number): SurfaceType {
  const p = pavement(x, z);
  if (p) return p;
  if (h < 0.3) return 'water';
  if (h < 5 + N.n(x / 300, z / 300) * 4) return 'sand';
  if (Math.hypot(x - CITY.x, z - CITY.z) < CITY.radius * (0.75 + 0.25 * N.n(x / 900, z / 900))) return 'urban';
  const snowLine = 2250 + N.fbm(x / 2500, z / 2500, 3) * 300 - slope * 300;
  if (h > snowLine) return 'snow';
  if (slope > 0.62) return 'rock';
  if (h > 1700 + N.n(x / 1500, z / 1500) * 200) return slope > 0.4 ? 'rock' : 'grass';
  if (forestDensity(x, z, h, slope) > 0.5) return 'forest';
  return 'grass';
}

export function forestDensity(x: number, z: number, h: number, slope: number): number {
  if (h < 8 || h > 1850 || slope > 0.75) return 0;
  const d = Math.hypot(x, z * 0.75);
  if (d < 2800) return 0; // keep the airbase clear
  const f = N2.fbm(x / 2600 + 11, z / 2600 - 7, 4) + 0.12 - Math.max(0, (h - 1300) / 1500);
  return sstep(0.02, 0.22, f);
}

/** Ground provider for the flight model. */
export class WorldGround implements GroundProvider {
  sample(x: number, z: number, out: GroundSample): GroundSample {
    const e = 1.5;
    const h = height(x, z);
    const hx = height(x + e, z), hz = height(x, z + e);
    let nx = -(hx - h) / e, ny = 1, nz = -(hz - h) / e;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    // water surface is at 0 m (sea level)
    if (h < 0) { out.height = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.surface = 'water'; return out; }
    out.height = h; out.nx = nx; out.ny = ny; out.nz = nz;
    out.surface = surfaceAt(x, z, h, 1 - ny);
    return out;
  }
}
