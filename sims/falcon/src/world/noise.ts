/** Seeded 2-D gradient noise (Perlin-style, quintic fade). Deterministic across threads. */
export class Noise2 {
  private perm = new Uint8Array(512);
  private gx = new Float32Array(256);
  private gy = new Float32Array(256);
  constructor(seed = 1337) {
    let s = seed >>> 0;
    const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) { p[i] = i; const a = rnd() * Math.PI * 2; this.gx[i] = Math.cos(a); this.gy[i] = Math.sin(a); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }
  /** ≈[-0.7, 0.7] */
  n(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const P = this.perm;
    const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1];
    const ga = this.gx[a] * xf + this.gy[a] * yf;
    const gb = this.gx[b] * (xf - 1) + this.gy[b] * yf;
    const gc = this.gx[c] * xf + this.gy[c] * (yf - 1);
    const gd = this.gx[d] * (xf - 1) + this.gy[d] * (yf - 1);
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const ab = ga + (gb - ga) * u;
    const cd = gc + (gd - gc) * u;
    return ab + (cd - ab) * v;
  }
  fbm(x: number, y: number, oct: number, lac = 2.03, gain = 0.5): number {
    let s = 0, a = 1, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += a * this.n(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= gain; f *= lac; }
    return s / n;
  }
  /** Ridged multifractal (sharp crests) → [0, 1] */
  ridged(x: number, y: number, oct: number): number {
    let s = 0, a = 0.5, f = 1, w = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      let v = 1 - Math.abs(this.n(x * f + i * 31.7, y * f + i * 11.3) * 1.45);
      v *= v;
      v *= w;
      w = Math.min(1, Math.max(0, v * 1.6));
      s += v * a; n += a;
      a *= 0.5; f *= 2.07;
    }
    return s / n;
  }
}
