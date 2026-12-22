// One baked level (819 m square): 16-bit height plus a ground mask (0..120 trampled way, 255 ice). Clamped at the edges, so the fjord runs on.
import * as THREE from 'three';
export const N = 1024, CELL = 0.8, SIZE = N * CELL;
let H = null, B = null;
export const tex = { height: null, slope: null };
const at = i => Math.max(-511, Math.min(510, i)) & (N - 1);
export async function loadField(url) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  const d = g.getImageData(0, 0, N, N).data; H = new Float32Array(N * N); B = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { H[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 65535 * 110 - 8; B[i] = d[i * 4 + 2]; }
  const t = tex.height = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true;
  const s = new Uint16Array(N * N * 4), hf = THREE.DataUtils.toHalfFloat, M = N - 1;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, l = H[y * N + ((x - 1) & M)], r = H[y * N + ((x + 1) & M)], u = H[((y - 1) & M) * N + x], v = H[((y + 1) & M) * N + x]; const e = x === 511 || x === 512 || y === 511 || y === 512;
    s[i * 4] = hf(e ? 0 : (r - l) / (2 * CELL)); s[i * 4 + 1] = hf(e ? 0 : (v - u) / (2 * CELL)); s[i * 4 + 2] = hf(H[i]); s[i * 4 + 3] = hf(B[i] / 255); }
  const q = tex.slope = new THREE.DataTexture(s, N, N, THREE.RGBAFormat, THREE.HalfFloatType); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = 8; q.needsUpdate = true;
}
function bs(u, v) { // cubic B-spline, in cells; matches the vertex shader exactly
  const iu = Math.floor(u), iv = Math.floor(v), f = u - iu, g = v - iv;
  const a0 = (1 - f) ** 3 / 6, a1 = (4 - 6 * f * f + 3 * f * f * f) / 6, a3 = f * f * f / 6, a2 = 1 - a0 - a1 - a3, b0 = (1 - g) ** 3 / 6, b1 = (4 - 6 * g * g + 3 * g * g * g) / 6, b3 = g * g * g / 6, b2 = 1 - b0 - b1 - b3;
  const x0 = at(iu - 1), x1 = at(iu), x2 = at(iu + 1), x3 = at(iu + 2), row = k => { const o = at(k) * N; return a0 * H[o + x0] + a1 * H[o + x1] + a2 * H[o + x2] + a3 * H[o + x3]; };
  return b0 * row(iv - 1) + b1 * row(iv) + b2 * row(iv + 1) + b3 * row(iv + 2);
}
const fall = (x, z) => { const e = Math.max(Math.abs(x) - 406, Math.abs(z) - 406, 0) / 210; return 1 / (1 + e * e); };
export const height = (x, z) => { const h = bs(x / CELL, z / CELL); return h > 0 ? h * fall(x, z) : h; };
export const slope = (x, z, e = 0.25) => [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)];
export const ground = (x, z) => B[at(Math.round(z / CELL)) * N + at(Math.round(x / CELL))] / 255;
const n = v => v.toFixed(8);
export const fieldGLSL = /* glsl */`
uniform highp sampler2D uH; uniform highp sampler2D uS;
float bsp(vec2 p){ vec2 i=floor(p),f=p-i; vec2 a0=(1.-f)*(1.-f)*(1.-f)/6.,a1=(4.-6.*f*f+3.*f*f*f)/6.,a3=f*f*f/6.,a2=1.-a0-a1-a3;
  ivec2 b=ivec2(i); float r=0.; vec4 wx=vec4(a0.x,a1.x,a2.x,a3.x),wy=vec4(a0.y,a1.y,a2.y,a3.y);
  for(int y=0;y<4;y++) for(int x=0;x<4;x++) r+=wx[x]*wy[y]*texelFetch(uH,clamp(b+ivec2(x-1,y-1),ivec2(-511),ivec2(510))&${N - 1},0).r; return r; }
float fall_(vec2 p){ vec2 a=abs(p)-406.; float e=max(max(a.x,a.y),0.)/210.; return 1./(1.+e*e); }
float duneH(vec2 p){ float h=bsp(p*${n(1 / CELL)}); return h>0.?h*fall_(p):h; }
// x,y: slope   z: height   w: ground mask
vec4 duneS(vec2 p){ vec4 q=texture2D(uS,(clamp(p,-408.6,408.)*${n(1 / CELL)}+.5)*${n(1 / N)}); float f=fall_(p); return vec4(q.xy*f,q.z>0.?q.z*f:q.z,q.w); }
float duneHfast(vec2 p){ return textureLod(uS,(clamp(p,-408.6,408.)*${n(1 / CELL)}+.5)*${n(1 / N)},0.).z*fall_(p); }
`;
