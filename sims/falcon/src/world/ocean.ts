import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three';
import { FogUniforms } from './atmosphere-fx';

/**
 * Camera-following ocean: polar grid (dense near the viewer), Gerstner-style wave displacement
 * close up, analytic wave normals + procedural micro-normals, Fresnel sky reflection and a sun
 * glitter path. Surface height is sea level (0 m) for physics.
 */
export class Ocean {
  readonly mesh: Mesh;
  readonly uniforms = {
    uTime: { value: 0 },
    uOSunDir: { value: new Vector3(0, 1, 0) },
    uSunColor: { value: new Color(1, 1, 1) },
    uHorizon: { value: new Color('#a9bcd0') },
    uZenith: { value: new Color('#4a78b0') },
    uDeep: { value: new Color('#06263a') },
    uShallow: { value: new Color('#0f5a6a') },
    uSeaState: { value: 0.35 },
    uDaylight: { value: 1 },
    uCamPos: { value: new Vector3() },
  };

  constructor() {
    const rings = 120, segs = 160;
    const pos: number[] = [];
    const idx: number[] = [];
    pos.push(0, 0, 0);
    for (let r = 1; r <= rings; r++) {
      const rad = 6 * Math.pow(1.085, r) - 5;
      for (let s = 0; s < segs; s++) { const a = (s / segs) * Math.PI * 2; pos.push(Math.cos(a) * rad, 0, Math.sin(a) * rad); }
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
    for (let r = 1; r < rings; r++) for (let s = 0; s < segs; s++) {
      const a = 1 + (r - 1) * segs + s, b = 1 + (r - 1) * segs + ((s + 1) % segs), c = 1 + r * segs + s, d = 1 + r * segs + ((s + 1) % segs);
      idx.push(a, b, c, b, d, c);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    const mat = new ShaderMaterial({
      uniforms: UniformsUtils.merge([UniformsLib.fog, this.uniforms]),
      vertexShader: VERT, fragmentShader: FRAG, fog: true,
    });
    // keep shared uniform objects (merge clones them)
    Object.assign(mat.uniforms, this.uniforms, FogUniforms);
    this.mesh = new Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'ocean';
    this.mesh.renderOrder = -1;
    this.mesh.receiveShadow = false;
  }

  /** camPos in render space; origin offset so waves stay continuous under re-basing. */
  update(dt: number, camRender: Vector3, originX: number, originZ: number): void {
    this.uniforms.uTime.value += dt;
    const snap = 40;
    // the mesh lives in the floating-origin world group: centre it under the camera in world space
    this.mesh.position.set(Math.round((camRender.x + originX) / snap) * snap, 0, Math.round((camRender.z + originZ) / snap) * snap);
    this.uniforms.uCamPos.value.set(originX, 0, originZ);
  }
}

const WAVES = `
const int NW = 6;
vec3 wave(vec2 p, float t, float amp, out vec3 nrm) {
  vec2 dirs[6]; dirs[0]=vec2(0.8,0.6); dirs[1]=vec2(-0.5,0.86); dirs[2]=vec2(0.2,-0.98); dirs[3]=vec2(-0.93,-0.36); dirs[4]=vec2(0.6,-0.8); dirs[5]=vec2(0.99,0.1);
  float lens[6]; lens[0]=120.0; lens[1]=71.0; lens[2]=43.0; lens[3]=27.0; lens[4]=15.0; lens[5]=9.0;
  vec3 d = vec3(0.0); vec3 n = vec3(0.0, 1.0, 0.0);
  for (int i = 0; i < NW; i++) {
    float k = 6.2831 / lens[i];
    float c = sqrt(9.81 / k);
    float a = amp * lens[i] * 0.012 / (1.0 + float(i) * 0.25);
    float f = k * (dot(dirs[i], p) - c * t);
    float q = 0.6;
    d.x += q * a * dirs[i].x * cos(f); d.z += q * a * dirs[i].y * cos(f); d.y += a * sin(f);
    n.x -= dirs[i].x * k * a * cos(f); n.z -= dirs[i].y * k * a * cos(f); n.y -= q * k * a * sin(f);
  }
  nrm = normalize(n);
  return d;
}`;

const VERT = `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
uniform float uTime; uniform float uSeaState; uniform vec3 uCamPos;
varying vec3 vW; varying float vFade;
${WAVES}
void main() {
  vec3 transformed = position;
  vec4 wpos = modelMatrix * vec4(position, 1.0);
  float distC = length(position.xz);
  vFade = 1.0 - smoothstep(800.0, 4000.0, distC);
  vec3 n;
  vec3 d = wave(wpos.xz + uCamPos.xz, uTime, uSeaState, n) * vFade;
  transformed += d;
  wpos.xyz += d;
  vW = wpos.xyz;
  vec4 mvPosition = viewMatrix * wpos;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #ifdef USE_FOG
    vFogWorld = wpos.xyz;
  #endif
}`;

const FRAG = `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uTime; uniform float uSeaState; uniform float uDaylight;
uniform vec3 uOSunDir; uniform vec3 uSunColor; uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uCamPos;
varying vec3 vW; varying float vFade;
${WAVES}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
vec2 micro(vec2 p, float t) {
  float e = 0.15;
  float h0 = vn(p) + 0.5 * vn(p * 2.3 + t * 0.3);
  float hx = vn(p + vec2(e, 0.0)) + 0.5 * vn((p + vec2(e, 0.0)) * 2.3 + t * 0.3);
  float hz = vn(p + vec2(0.0, e)) + 0.5 * vn((p + vec2(0.0, e)) * 2.3 + t * 0.3);
  return vec2(h0 - hx, h0 - hz) / e;
}
void main() {
  #include <logdepthbuf_fragment>
  vec2 p = vW.xz + uCamPos.xz;
  vec3 n;
  wave(p, uTime, uSeaState, n);
  float dist = length(vW - cameraPosition);
  float detail = 1.0 - smoothstep(300.0, 6000.0, dist);
  vec2 m = micro(p * 0.35 + uTime * vec2(0.4, 0.25), uTime) * 0.08 + micro(p * 1.7 - uTime * vec2(0.3, 0.5), uTime) * 0.05;
  n = normalize(n + vec3(m.x, 0.0, m.y) * detail * (0.4 + uSeaState));
  n = normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.55 + 0.45 * detail));
  vec3 V = normalize(cameraPosition - vW);
  vec3 R = reflect(-V, n);
  R.y = abs(R.y);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.45));
  float sunAmt = pow(max(dot(R, uOSunDir), 0.0), mix(180.0, 900.0, detail));
  vec3 glint = uSunColor * sunAmt * mix(2.0, 9.0, detail) * step(0.0, uOSunDir.y);
  vec3 body = mix(uDeep, uShallow, 0.25 + 0.25 * n.y) * (0.12 + 0.88 * uDaylight);
  float sss = pow(max(dot(V, -uOSunDir), 0.0), 3.0) * max(n.x + n.z, 0.0) * 0.3;
  vec3 col = mix(body + uShallow * sss * uDaylight, sky, fres) + glint;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
