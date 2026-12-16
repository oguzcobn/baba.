import { DoubleSide, Group, Mesh, ShaderMaterial, Vector3 } from 'three';
import { gridSurface, latheZ } from '../aircraft/geometry';
import { WING } from '../aircraft/shape';
import type { Aircraft } from '../physics/aircraft';

/**
 * Condensation effects driven by the aerodynamic state:
 *  - wing/LERX vapor sheets when local pressure drops (high lift: g and AoA) in humid, low-level air
 *  - a transonic vapor cone around Mach 0.92–1.04 near the ground
 * Both are thin shells over the airframe with an animated noise opacity.
 */
const VERT = /* glsl */`
varying vec3 vP; varying vec3 vN; varying vec3 vV;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const FRAG = /* glsl */`
uniform float uI, uTime, uMode; uniform vec3 uLight;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
#include <common>
#include <logdepthbuf_pars_fragment>
float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  #include <logdepthbuf_fragment>
  vec3 q = vP * vec3(2.2, 2.2, 1.3) + vec3(0.0, 0.0, uTime * 9.0);
  float n = vn(q) * 0.6 + vn(q * 2.7 + 3.1) * 0.3 + vn(q * 6.1) * 0.1;
  float a;
  if (uMode < 0.5) {
    // wing sheet: strongest near the leading edge / LERX, streaming aft
    float chord = smoothstep(2.6, -1.5, vP.z);
    a = smoothstep(0.35, 0.8, n * (0.6 + 0.6 * chord)) * chord;
  } else {
    // cone: brightest at its rim, ragged trailing edge
    float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    a = smoothstep(0.3, 0.75, n) * (0.35 + 0.65 * rim);
  }
  a *= uI;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uLight, clamp(a, 0.0, 0.85));
}`;

export class VaporFx {
  readonly group = new Group();
  private wing: Mesh<ReturnType<typeof gridSurface>, ShaderMaterial>[] = [];
  private cone: Mesh<ReturnType<typeof latheZ>, ShaderMaterial>;
  private t = 0;
  wingI = 0; coneI = 0;

  constructor(parent: Group) {
    const mat = (mode: number) => new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uI: { value: 0 }, uTime: { value: 0 }, uMode: { value: mode }, uLight: { value: new Vector3(1, 1, 1) } }, transparent: true, depthWrite: false, side: DoubleSide });
    const m = mat(0);
    for (const s of [-1, 1]) {
      // sheet hovering over the upper wing and LERX, rising slightly towards the trailing edge
      const geo = gridSurface(10, 8, (i, j, out) => {
        const u = i / 9, v = j / 7;
        const span = 0.35 + v * 3.4;
        const le = span < WING.root.span ? -4.2 + span * 2.2 : WING.root.le + (WING.kink.le - WING.root.le) * Math.min(1, (span - WING.root.span) / (WING.kink.span - WING.root.span));
        const te = 2.4;
        const z = le + (te - le) * u;
        out.set(s * span, 0.1 + 0.25 * u + 0.08 * Math.sin(Math.PI * v), z);
      }, { flip: s > 0 });
      const mesh = new Mesh(geo, m);
      mesh.renderOrder = 4; mesh.frustumCulled = false;
      this.wing.push(mesh); this.group.add(mesh);
    }
    this.cone = new Mesh(latheZ([[-3.6, 0.95], [-2.6, 1.6], [-1.2, 2.3], [0.2, 2.7], [1.2, 2.8]], 36), mat(1));
    this.cone.renderOrder = 4; this.cone.frustumCulled = false;
    this.group.add(this.cone);
    this.group.name = 'vapor';
    parent.add(this.group);
  }

  update(dt: number, ac: Aircraft, sunLight: Vector3): void {
    this.t += dt;
    // humidity proxy: denser, warmer air near the surface (and over the sea) condenses more readily
    const humid = Math.max(0, 1 - ac.pos.y / 4500);
    const lift = Math.max(0, ac.nz - 3.5) / 3.5 + Math.max(0, ac.alpha * 57.3 - 14) / 10;
    const target = Math.min(1, lift) * humid * Math.min(1, ac.tas / 120);
    this.wingI += (target - this.wingI) * Math.min(1, dt * 8);
    const m = ac.mach;
    const cone = Math.max(0, 1 - Math.abs(m - 0.98) / 0.07) * humid;
    this.coneI += (cone - this.coneI) * Math.min(1, dt * 5);
    for (const w of this.wing) {
      w.material.uniforms.uI.value = this.wingI * 0.9;
      w.material.uniforms.uTime.value = this.t;
      w.material.uniforms.uLight.value.copy(sunLight);
      w.visible = this.wingI > 0.01;
    }
    const cu = this.cone.material.uniforms;
    cu.uI.value = this.coneI * 0.8; cu.uTime.value = this.t; cu.uLight.value.copy(sunLight);
    this.cone.visible = this.coneI > 0.01;
  }
}
