import {
  CanvasTexture, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3,
} from 'three';

export interface CloudLayer {
  /** cluster count on one 32 km tile (0 = none) */
  clusters: number;
  base: number;      // m MSL, cloud base
  depth: number;     // vertical extent of a cluster, m
  spread: number;    // horizontal radius of a cluster, m
  puff: [number, number]; // puff radius range, m
  flat: number;      // 0 cumulus … 1 stratus (flattened puffs)
  dark: number;      // 0 white fair-weather … 1 storm grey base
}

const TILE = 32000;
const MAX = 3600;

const VERT = /* glsl */`
attribute vec4 aPuff;   // xyz offset in tile (m), w = radius
attribute vec2 aShade;  // x = height fraction within cluster, y = random
uniform vec3 uCamR;     // render-space camera
uniform vec2 uCamW;     // world xz of camera
uniform vec2 uOrigin;   // world xz of render origin
uniform float uTile, uFlat;
varying vec2 vUv; varying float vH; varying float vR; varying float vDist; varying vec3 vDir; varying float vNear;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec2 rel = mod(aPuff.xz - uCamW + 0.5 * uTile, uTile) - 0.5 * uTile;
  vec3 c = vec3(uCamW.x + rel.x - uOrigin.x, aPuff.y, uCamW.y + rel.y - uOrigin.y);
  vec4 mv = viewMatrix * vec4(c, 1.0);
  float r = aPuff.w;
  vec2 corner = position.xy;
  // slight rotation per puff hides the sprite texture repetition
  float a = aShade.y * 6.2831;
  corner = mat2(cos(a), -sin(a), sin(a), cos(a)) * corner;
  mv.xy += corner * r * vec2(1.0, 1.0 - 0.45 * uFlat);
  vUv = uv; vH = aShade.x; vR = aShade.y;
  vDist = length(c - uCamR);
  vNear = smoothstep(r * 0.35, r * 1.4, vDist);
  vDir = normalize(c - uCamR);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */`
uniform sampler2D tPuff;
uniform vec3 uSunDir, uSunCol, uAmbTop, uAmbBot, uFogCol;
uniform float uFogDen, uDark, uOpacity;
varying vec2 vUv; varying float vH; varying float vR; varying float vDist; varying vec3 vDir; varying float vNear;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec4 t = texture2D(tPuff, vUv);
  float dens = t.a;
  if (dens < 0.01) discard;
  // sprite "normal" from the texture's baked shading channel: rim vs. core
  float sunUp = clamp(uSunDir.y * 1.5 + 0.2, 0.0, 1.0);
  float lit = mix(0.35, 1.0, vH) * (0.55 + 0.45 * t.r);
  lit *= mix(1.0, 0.45, uDark * (1.0 - vH));
  float fwd = pow(max(dot(vDir, uSunDir), 0.0), 8.0) * (1.0 - dens) * 2.0;   // silver lining
  vec3 amb = mix(uAmbBot, uAmbTop, vH);
  vec3 col = amb * (0.55 + 0.35 * t.r) + uSunCol * (lit * sunUp + fwd) * 0.9;
  float fog = 1.0 - exp(-vDist * uFogDen);
  col = mix(col, uFogCol, clamp(fog, 0.0, 1.0));
  float a = dens * uOpacity * vNear * (1.0 - smoothstep(0.82, 1.0, fog));
  gl_FragColor = vec4(col, a);
}`;

function hsh(x: number, y: number): number { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hsh(ix, iy), b = hsh(ix + 1, iy), c = hsh(ix, iy + 1), d = hsh(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function puffTexture(): CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  const rnd = (i: number) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  // a few overlapping soft blobs, alpha = density, red = top-lit shading
  const blobs = Array.from({ length: 9 }, (_, i) => ({ x: 0.5 + (rnd(i) - 0.5) * 0.45, y: 0.5 + (rnd(i + 9) - 0.5) * 0.4, r: 0.18 + rnd(i + 19) * 0.16 }));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S, v = (y + 0.5) / S;
    let d = 0, top = 0;
    for (const b of blobs) {
      const dd = Math.hypot(u - b.x, v - b.y) / b.r;
      const f = Math.max(0, 1 - dd * dd);
      d += f * f;
      top += f * f * Math.max(0, (b.y - v) / b.r + 0.5);
    }
    const edge = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2);
    // value-noise breakup of the edge (no periodic pattern)
    const n = 0.7 + 0.3 * vnoise(u * 9, v * 9) * 0.6 + 0.3 * vnoise(u * 23 + 7, v * 23) * 0.4;
    const a = Math.min(1, d * 0.9) * Math.min(1, edge * 2.2) * n;
    const i = (y * S + x) * 4;
    img.data[i] = Math.min(255, 255 * Math.min(1, top / (d + 1e-3) * 0.9 + 0.1));
    img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = 255 * a;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

export class Clouds {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private geo: InstancedBufferGeometry;
  private puff: Float32Array; private shade: Float32Array;
  private order: Uint16Array = new Uint16Array(0);
  private srcPuff = new Float32Array(MAX * 4); private srcShade = new Float32Array(MAX * 2);
  private n = 0;
  private sortT = 0;
  /** cluster centres for the "inside a cloud" test */
  private centres: { x: number; z: number; y0: number; y1: number; r: number }[] = [];
  /** 0..1, how deep the camera currently is inside a cloud */
  inside = 0;
  layer: CloudLayer | null = null;

  constructor(readonly maxPuffs = 2000) {
    const plane = new PlaneGeometry(2, 2);
    this.geo = new InstancedBufferGeometry();
    this.geo.index = plane.index;
    this.geo.setAttribute('position', plane.getAttribute('position'));
    this.geo.setAttribute('uv', plane.getAttribute('uv'));
    this.puff = new Float32Array(MAX * 4); this.shade = new Float32Array(MAX * 2);
    this.geo.setAttribute('aPuff', new InstancedBufferAttribute(this.puff, 4));
    this.geo.setAttribute('aShade', new InstancedBufferAttribute(this.shade, 2));
    this.geo.instanceCount = 0;
    const mat = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      uniforms: {
        tPuff: { value: puffTexture() }, uCamR: { value: new Vector3() }, uCamW: { value: { x: 0, y: 0 } }, uOrigin: { value: { x: 0, y: 0 } },
        uTile: { value: TILE }, uFlat: { value: 0 }, uSunDir: { value: new Vector3(0, 1, 0) }, uSunCol: { value: new Color(1, 1, 1) },
        uAmbTop: { value: new Color(0.8, 0.85, 0.95) }, uAmbBot: { value: new Color(0.45, 0.5, 0.58) }, uFogCol: { value: new Color(0.7, 0.75, 0.8) },
        uFogDen: { value: 1 / 60000 }, uDark: { value: 0 }, uOpacity: { value: 1 },
      },
    });
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.name = 'clouds';
  }

  /** Regenerate the cluster field for a layer description (deterministic for a seed). */
  setLayer(l: CloudLayer | null, seed = 7): void {
    this.layer = l;
    this.centres = [];
    let n = 0;
    if (l && l.clusters > 0) {
      let s = seed * 9301 + 49297;
      const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      const perCluster = Math.max(6, Math.floor(this.maxPuffs / l.clusters));
      for (let c = 0; c < l.clusters && n < this.maxPuffs; c++) {
        const cx = rnd() * TILE, cz = rnd() * TILE;
        const sizeK = 0.6 + rnd() * 0.8;
        const top = l.base + l.depth * sizeK;
        this.centres.push({ x: cx, z: cz, y0: l.base, y1: top, r: l.spread * sizeK });
        const k = Math.min(perCluster, this.maxPuffs - n);
        for (let i = 0; i < k; i++) {
          // dome-shaped distribution: wide flat base, rounded towers
          const h = Math.pow(rnd(), 1.3);
          const rr = Math.sqrt(rnd()) * l.spread * sizeK * (1 - 0.55 * h * (1 - l.flat));
          const a = rnd() * Math.PI * 2;
          const pr = (l.puff[0] + rnd() * (l.puff[1] - l.puff[0])) * (1 - 0.3 * h);
          this.srcPuff.set([cx + Math.cos(a) * rr, l.base + pr * 0.45 + h * l.depth * sizeK * (1 - 0.8 * l.flat), cz + Math.sin(a) * rr, pr], n * 4);
          this.srcShade.set([h, rnd()], n * 2);
          n++;
        }
      }
    }
    this.n = n;
    this.order = new Uint16Array(n).map((_, i) => i);
    this.geo.instanceCount = n;
    this.mesh.material.uniforms.uFlat.value = l?.flat ?? 0;
    this.mesh.material.uniforms.uDark.value = l?.dark ?? 0;
    this.writeSorted();
  }

  private writeSorted(): void {
    for (let i = 0; i < this.n; i++) {
      const s = this.order[i];
      this.puff[i * 4] = this.srcPuff[s * 4]; this.puff[i * 4 + 1] = this.srcPuff[s * 4 + 1]; this.puff[i * 4 + 2] = this.srcPuff[s * 4 + 2]; this.puff[i * 4 + 3] = this.srcPuff[s * 4 + 3];
      this.shade[i * 2] = this.srcShade[s * 2]; this.shade[i * 2 + 1] = this.srcShade[s * 2 + 1];
    }
    (this.geo.getAttribute('aPuff') as InstancedBufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('aShade') as InstancedBufferAttribute).needsUpdate = true;
  }

  update(dt: number, camRender: Vector3, camWorld: Vector3, originX: number, originZ: number, sky: { sunDir: Vector3; sunCol: Color; zenith: Color; horizon: Color; daylight: number; fogDensity: number }): void {
    const u = this.mesh.material.uniforms;
    u.uCamR.value.copy(camRender);
    u.uCamW.value = { x: camWorld.x, y: camWorld.z };
    u.uOrigin.value = { x: originX, y: originZ };
    u.uSunDir.value.copy(sky.sunDir);
    const day = sky.daylight;
    u.uSunCol.value.copy(sky.sunCol).multiplyScalar(day * 1.4);
    u.uAmbTop.value.copy(sky.zenith).lerp(new Color(1, 1, 1), 0.45).multiplyScalar(0.15 + 0.9 * day);
    u.uAmbBot.value.copy(sky.horizon).multiplyScalar(0.25 + 0.5 * day);
    u.uFogCol.value.copy(sky.horizon);
    u.uFogDen.value = sky.fogDensity * 0.6;
    this.mesh.visible = this.n > 0;
    if (!this.n) { this.inside = 0; return; }
    // back-to-front sort (wrapped distances), twice a second
    this.sortT -= dt;
    if (this.sortT <= 0) {
      this.sortT = 0.5;
      const d = new Float32Array(this.n);
      for (let i = 0; i < this.n; i++) {
        const rx = wrap(this.srcPuff[i * 4] - camWorld.x), rz = wrap(this.srcPuff[i * 4 + 2] - camWorld.z), ry = this.srcPuff[i * 4 + 1] - camWorld.y;
        d[i] = rx * rx + ry * ry + rz * rz;
      }
      this.order.sort((a, b) => d[b] - d[a]);
      this.writeSorted();
    }
    // inside-cloud test against cluster ellipsoids
    let ins = 0;
    for (const c of this.centres) {
      const rx = wrap(c.x - camWorld.x), rz = wrap(c.z - camWorld.z);
      const hy = (camWorld.y - (c.y0 + c.y1) / 2) / ((c.y1 - c.y0) / 2 + 60);
      const q = (rx * rx + rz * rz) / (c.r * c.r) + hy * hy;
      if (q < 1) ins = Math.max(ins, Math.min(1, (1 - q) * 3));
    }
    this.inside += (ins - this.inside) * Math.min(1, dt * 3);
  }
}

function wrap(v: number): number { return ((v % TILE) + TILE * 1.5) % TILE - TILE / 2; }
