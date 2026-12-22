// Dune heightfield: one tileable map sampled twice (dunes + larger, rotated draa) so nothing visibly repeats.
import * as THREE from 'three';
export const N = 1024, CELL = 0.8, SIZE = N * CELL;
const A1 = 0.85, S2 = 4.3, A2 = 1.45, C2 = Math.cos(0.21), I2 = Math.sin(0.21);
let H = null;
export const tex = { height: null, slope: null };

export async function loadField(url) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  const d = g.getImageData(0, 0, N, N).data;
  H = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) H[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 65535 * 20;
  const t = tex.height = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  const s = new Uint16Array(N * N * 4), hf = THREE.DataUtils.toHalfFloat, M = N - 1;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, l = H[y * N + ((x - 1) & M)], r = H[y * N + ((x + 1) & M)], u = H[((y - 1) & M) * N + x], v = H[((y + 1) & M) * N + x];
    const crest = Math.max(0, Math.min(1, (4 * H[i] - l - r - u - v) * 1.6));
    s[i * 4] = hf((r - l) / (2 * CELL)); s[i * 4 + 1] = hf((v - u) / (2 * CELL)); s[i * 4 + 2] = hf(H[i]); s[i * 4 + 3] = hf(crest);
  }
  const q = tex.slope = new THREE.DataTexture(s, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  q.wrapS = q.wrapT = THREE.RepeatWrapping; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter;
  q.generateMipmaps = true; q.anisotropy = 8; q.needsUpdate = true;
}
function bs(u, v) { // cubic B-spline, in cells; matches the vertex shader exactly
  const iu = Math.floor(u), iv = Math.floor(v), f = u - iu, g = v - iv, M = N - 1;
  const a0 = (1 - f) ** 3 / 6, a1 = (4 - 6 * f * f + 3 * f * f * f) / 6, a3 = f * f * f / 6, a2 = 1 - a0 - a1 - a3;
  const b0 = (1 - g) ** 3 / 6, b1 = (4 - 6 * g * g + 3 * g * g * g) / 6, b3 = g * g * g / 6, b2 = 1 - b0 - b1 - b3;
  const x0 = (iu - 1) & M, x1 = iu & M, x2 = (iu + 1) & M, x3 = (iu + 2) & M;
  const row = k => { const o = (k & M) * N; return a0 * H[o + x0] + a1 * H[o + x1] + a2 * H[o + x2] + a3 * H[o + x3]; };
  return b0 * row(iv - 1) + b1 * row(iv) + b2 * row(iv + 1) + b3 * row(iv + 2);
}
export function height(x, z) {
  const k = 1 / (CELL * S2);
  return A1 * bs(x / CELL, z / CELL) + A2 * bs((C2 * x - I2 * z) * k + 300, (I2 * x + C2 * z) * k + 170);
}
export function slope(x, z, e = 0.25) {
  return [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)];
}
const n = v => v.toFixed(8);
export const fieldGLSL = /* glsl */`
uniform highp sampler2D uH; uniform highp sampler2D uS;
vec2 fuv2(vec2 p){ return vec2(${n(C2)}*p.x-${n(I2)}*p.y, ${n(I2)}*p.x+${n(C2)}*p.y)*${n(1 / (CELL * S2))}+vec2(300.,170.); }
float bsp(vec2 p){ vec2 i=floor(p),f=p-i; vec2 a0=(1.-f)*(1.-f)*(1.-f)/6.,a1=(4.-6.*f*f+3.*f*f*f)/6.,a3=f*f*f/6.,a2=1.-a0-a1-a3;
  ivec2 b=ivec2(i); float r=0.; vec4 wx=vec4(a0.x,a1.x,a2.x,a3.x),wy=vec4(a0.y,a1.y,a2.y,a3.y);
  for(int y=0;y<4;y++) for(int x=0;x<4;x++) r+=wx[x]*wy[y]*texelFetch(uH,(b+ivec2(x-1,y-1))&${N - 1},0).r; return r; }
float duneH(vec2 p){ return ${n(A1)}*bsp(p*${n(1 / CELL)})+${n(A2)}*bsp(fuv2(p)); }
// x,y: slope   z: height   w: crest mask
vec4 duneS(vec2 p){ vec4 a=texture2D(uS,(p*${n(1 / CELL)}+.5)*${n(1 / N)}), b=texture2D(uS,(fuv2(p)+.5)*${n(1 / N)});
  vec2 g=b.xy*${n(A2 / S2)}; g=vec2(${n(C2)}*g.x+${n(I2)}*g.y,-${n(I2)}*g.x+${n(C2)}*g.y);
  return vec4(a.xy*${n(A1)}+g, a.z*${n(A1)}+b.z*${n(A2)}, a.w); }
float duneHfast(vec2 p){ return textureLod(uS,(p*${n(1 / CELL)}+.5)*${n(1 / N)},0.).z*${n(A1)}+textureLod(uS,(fuv2(p)+.5)*${n(1 / N)},0.).z*${n(A2)}; }
`;
