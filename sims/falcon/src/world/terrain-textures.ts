import { CanvasTexture, DataTexture, NoColorSpace, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, type Texture } from 'three';

/** Periodic value noise (tileable over `period` cells). */
function pnoise(x: number, y: number, period: number, seed: number): number {
  const h = (i: number, j: number) => {
    i = ((i % period) + period) % period; j = ((j % period) + period) % period;
    let n = (i * 374761393 + j * 668265263 + seed * 1442695041) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function pfbm(x: number, y: number, period: number, oct: number, seed: number): number {
  let s = 0, a = 0.5, n = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * pnoise(x * f, y * f, period * f, seed + i); n += a; a *= 0.5; f *= 2; }
  return s / n;
}

type RGB = [number, number, number];
function tex(size: number, fn: (u: number, v: number) => RGB): Texture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b] = fn(x / size, y / size);
    const i = (y * size + x) * 4;
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
  }
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cl = (v: number) => Math.max(0, Math.min(1, v));

export interface TerrainTextures { grass: Texture; rock: Texture; snow: Texture; sand: Texture; forest: Texture; urban: Texture; macro: Texture }

export function makeTerrainTextures(size = 256): TerrainTextures {
  const P = 8;
  const grass = tex(size, (u, v) => {
    const n = pfbm(u * P, v * P, P, 5, 1), d = pfbm(u * P * 4, v * P * 4, P * 4, 3, 2);
    return mix(mix([78, 94, 48], [112, 120, 64], n), [60, 70, 40], d * 0.5);
  });
  const rock = tex(size, (u, v) => {
    const n = pfbm(u * P, v * P * 0.6, P, 6, 3), s = pfbm(u * P * 6, v * P * 2, P * 6, 2, 4);
    const strata = 0.5 + 0.5 * Math.sin((v * 40 + n * 6) * Math.PI);
    return mix(mix([92, 88, 82], [140, 133, 122], n), [70, 66, 62], strata * 0.25 + s * 0.2);
  });
  const snow = tex(size, (u, v) => { const n = pfbm(u * P, v * P, P, 4, 5); return mix([226, 232, 240], [250, 252, 255], n); });
  const sand = tex(size, (u, v) => { const n = pfbm(u * P * 2, v * P * 2, P * 2, 4, 6); const r = 0.5 + 0.5 * Math.sin((u * 30 + n * 3) * Math.PI); return mix([186, 170, 132], [214, 200, 160], n * 0.7 + r * 0.15); });
  const forest = tex(size, (u, v) => {
    // canopy seen from above: clustered crowns with dark gaps
    const n = pfbm(u * P * 3, v * P * 3, P * 3, 4, 7), c = pfbm(u * P * 10, v * P * 10, P * 10, 2, 8);
    const crown = cl((n - 0.35) * 2.5) * (0.7 + 0.3 * c);
    return mix([22, 30, 18], mix([44, 64, 32], [70, 88, 44], c), crown);
  });
  const urban = tex(size, (u, v) => {
    // city blocks: roads grid, roofs with varied tones
    const g = 8;
    const bu = (u * g) % 1, bv = (v * g) % 1;
    const road = bu < 0.08 || bv < 0.08;
    if (road) return [64, 64, 66];
    const lot = pnoise(Math.floor(u * g * 3), Math.floor(v * g * 3), g * 3, 9);
    const roof = mix([120, 116, 110], [168, 150, 128], lot);
    const sub = (u * g * 3) % 1 < 0.1 || (v * g * 3) % 1 < 0.1;
    return sub ? mix(roof, [80, 90, 60], 0.6) : roof;
  });
  const macro = tex(size, (u, v) => {
    const n = pfbm(u * 4, v * 4, 4, 5, 10), m = pfbm(u * 9, v * 9, 9, 3, 11);
    const g = Math.round(110 + (n - 0.5) * 140);
    const b = Math.round(128 + (m - 0.5) * 120);
    return [g, b, 128];
  });
  macro.colorSpace = NoColorSpace;
  return { grass, rock, snow, sand, forest, urban, macro };
}

export function noiseCanvasTexture(size = 128): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) { const v = Math.random() * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; return t;
}
