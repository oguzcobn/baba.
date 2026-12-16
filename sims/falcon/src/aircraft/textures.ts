import { CanvasTexture, LinearSRGBColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

/** Small deterministic value-noise used by all procedural textures. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function vnoise(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number, oct = 4, seed = 0): number {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, seed + i * 17); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/**
 * A skin under construction: colour (albedo), height (for the normal map) and roughness/metal
 * canvases share the same UV layout. Panel lines and rivets are drawn into the height layer.
 */
export class Skin {
  color: HTMLCanvasElement; height: HTMLCanvasElement; rough: HTMLCanvasElement;
  c: CanvasRenderingContext2D; h: CanvasRenderingContext2D; r: CanvasRenderingContext2D;
  constructor(public w: number, public hgt: number) {
    this.color = makeCanvas(w, hgt); this.height = makeCanvas(w, hgt); this.rough = makeCanvas(w, hgt);
    this.c = this.color.getContext('2d', { willReadFrequently: true })!;
    this.h = this.height.getContext('2d', { willReadFrequently: true })!;
    this.r = this.rough.getContext('2d', { willReadFrequently: true })!;
    this.h.fillStyle = 'rgb(128,128,128)'; this.h.fillRect(0, 0, w, hgt);
    // roughness: G channel, metalness: B channel (glTF convention)
    this.r.fillStyle = 'rgb(0,150,0)'; this.r.fillRect(0, 0, w, hgt);
  }
  /** Engraved panel line (u,v in 0..1). */
  line(u0: number, v0: number, u1: number, v1: number, width = 1.6, depth = 70): void {
    const h = this.h;
    h.strokeStyle = `rgb(${128 - depth},${128 - depth},${128 - depth})`;
    h.lineWidth = width;
    h.beginPath(); h.moveTo(u0 * this.w, v0 * this.hgt); h.lineTo(u1 * this.w, v1 * this.hgt); h.stroke();
    const c = this.c;
    c.strokeStyle = 'rgba(20,24,28,0.35)'; c.lineWidth = width * 0.9;
    c.beginPath(); c.moveTo(u0 * this.w, v0 * this.hgt); c.lineTo(u1 * this.w, v1 * this.hgt); c.stroke();
  }
  rect(u: number, v: number, du: number, dv: number, rivets = true, depth = 60): void {
    this.line(u, v, u + du, v, 1.4, depth); this.line(u + du, v, u + du, v + dv, 1.4, depth);
    this.line(u + du, v + dv, u, v + dv, 1.4, depth); this.line(u, v + dv, u, v, 1.4, depth);
    if (rivets) {
      const step = 0.006;
      for (let t = 0; t <= du; t += step) { this.rivet(u + t, v - 0.004); this.rivet(u + t, v + dv + 0.004); }
      for (let t = 0; t <= dv; t += step * (this.w / this.hgt)) { this.rivet(u - 0.003, v + t); this.rivet(u + du + 0.003, v + t); }
    }
  }
  rivetRow(u0: number, v0: number, u1: number, v1: number, spacingPx = 9): void {
    const len = Math.hypot((u1 - u0) * this.w, (v1 - v0) * this.hgt);
    const n = Math.max(1, Math.floor(len / spacingPx));
    for (let i = 0; i <= n; i++) this.rivet(u0 + ((u1 - u0) * i) / n, v0 + ((v1 - v0) * i) / n);
  }
  rivet(u: number, v: number): void {
    const x = u * this.w, y = v * this.hgt;
    const g = this.h.createRadialGradient(x, y, 0, x, y, 1.6);
    g.addColorStop(0, 'rgb(150,150,150)'); g.addColorStop(1, 'rgba(128,128,128,0)');
    this.h.fillStyle = g; this.h.fillRect(x - 2, y - 2, 4, 4);
  }
  /** Weathering: soft dirt streaks along +u (airflow), panel-to-panel tone variation, roughness noise. */
  weather(seed: number, amount = 1): void {
    const { w, hgt } = this;
    const img = this.c.getImageData(0, 0, w, hgt);
    const rim = this.r.getImageData(0, 0, w, hgt);
    const d = img.data, rd = rim.data;
    for (let y = 0; y < hgt; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n1 = fbm(x / 90, y / 60, 4, seed);
        const streak = fbm(x / 400, y / 7, 3, seed + 5); // stretched along u (flow)
        const tone = 1 + ((n1 - 0.5) * 0.08 + (streak - 0.5) * 0.1) * amount;
        d[i] = Math.min(255, d[i] * tone); d[i + 1] = Math.min(255, d[i + 1] * tone); d[i + 2] = Math.min(255, d[i + 2] * tone);
        rd[i + 1] = Math.max(0, Math.min(255, rd[i + 1] + (n1 - 0.5) * 50 * amount + (streak - 0.5) * 40 * amount));
      }
    }
    this.c.putImageData(img, 0, 0);
    this.r.putImageData(rim, 0, 0);
  }
  /** Converts the height canvas to a tangent-space normal map. */
  normalMap(strength = 2.2): HTMLCanvasElement {
    const { w, hgt } = this;
    const src = this.h.getImageData(0, 0, w, hgt).data;
    const out = makeCanvas(w, hgt);
    const octx = out.getContext('2d')!;
    const img = octx.createImageData(w, hgt);
    const d = img.data;
    const H = (x: number, y: number) => src[(((y + hgt) % hgt) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < hgt; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
        const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
        const l = Math.hypot(dx, dy, 1);
        const i = (y * w + x) * 4;
        d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  }
  textures(anisotropy = 8): { map: Texture; normalMap: Texture; roughnessMap: Texture } {
    const map = new CanvasTexture(this.color); map.colorSpace = SRGBColorSpace;
    const normalMap = new CanvasTexture(this.normalMap()); normalMap.colorSpace = LinearSRGBColorSpace;
    const roughnessMap = new CanvasTexture(this.rough); roughnessMap.colorSpace = LinearSRGBColorSpace;
    for (const t of [map, normalMap, roughnessMap]) { t.anisotropy = anisotropy; t.wrapS = RepeatWrapping; }
    return { map, normalMap, roughnessMap };
  }
}
