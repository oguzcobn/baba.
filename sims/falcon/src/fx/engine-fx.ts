import { AdditiveBlending, CylinderGeometry, DoubleSide, Group, Mesh, ShaderMaterial, Vector3, type Camera } from 'three';
import type { Aircraft } from '../physics/aircraft';

/**
 * Afterburner / exhaust plume: two nested additive shells (hot core with shock diamonds and an outer
 * flame envelope) built from one unit cylinder that the vertex shader shapes. Length, radius,
 * brightness and diamond spacing all follow the engine state (AB zone, rpm, nozzle, ambient density).
 * The engine of course stays a physics object: these are visuals only.
 */
const VERT = /* glsl */`
uniform float uLen, uR0, uR1, uTime, uSwirl;
varying float vT; varying vec3 vN; varying vec3 vV; varying float vAng;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  float t = position.y + 0.5;             // 0 at nozzle exit … 1 at tip
  vec2 ring = normalize(position.xz + 1e-6);
  float wob = 1.0 + 0.06 * sin(t * 23.0 - uTime * 37.0 + ring.x * 3.0) * t;
  float r = mix(uR0, uR1, smoothstep(0.0, 1.0, t)) * (1.0 + 0.25 * sin(3.14159 * t) ) * wob;
  vec3 p = vec3(ring.x * r, ring.y * r, t * uLen);
  vT = t; vAng = atan(ring.y, ring.x);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * vec3(ring.x, ring.y, 0.0));
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */`
uniform float uTime, uAB, uRpm, uLen, uCore, uDiamond, uNight, uOpacity;
uniform vec3 uColA, uColB;
varying float vT; varying vec3 vN; varying vec3 vV; varying float vAng;
#include <common>
#include <logdepthbuf_pars_fragment>
float h(float n){ return fract(sin(n) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)); }
void main() {
  #include <logdepthbuf_fragment>
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float thick = pow(facing, 1.6);               // looking through the middle of the plume = more glow
  float t = vT;
  float flick = 0.75 + 0.25 * n1(t * 14.0 - uTime * 42.0 + vAng * 2.0) + 0.15 * n1(t * 31.0 - uTime * 80.0);
  // shock diamonds: periodic bright cells along the core, fading downstream
  float dist = t * uLen;
  float cell = 0.5 + 0.5 * cos(dist / uDiamond * 6.28318);
  float diamonds = pow(cell, 8.0) * exp(-t * 3.2) * uCore;
  float fadeIn = smoothstep(0.0, 0.05, t), fadeOut = 1.0 - smoothstep(0.45, 1.0, t);
  vec3 col = mix(uColA, uColB, smoothstep(0.0, 0.8, t));
  float I = (thick * flick * fadeIn * fadeOut) * (1.0 + diamonds * 4.0);
  vec3 c = col * I + vec3(1.0, 0.92, 0.8) * diamonds * thick * 6.0;
  gl_FragColor = vec4(c * uOpacity, 1.0);
}`;

export class EngineFx {
  readonly group = new Group();
  private core: Mesh<CylinderGeometry, ShaderMaterial>;
  private outer: Mesh<CylinderGeometry, ShaderMaterial>;
  private t = 0;
  readonly exitLocal: Vector3;
  /** 0..1 how strong the heat haze should be this frame (read by the post pass). */
  haze = 0;

  constructor(parent: Group, exit: Vector3) {
    this.exitLocal = exit.clone();
    const geo = new CylinderGeometry(1, 1, 1, 28, 40, true);
    const mk = (a: string, b: string) => new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        uLen: { value: 4 }, uR0: { value: 0.36 }, uR1: { value: 0.1 }, uTime: { value: 0 }, uSwirl: { value: 0 },
        uAB: { value: 0 }, uRpm: { value: 0 }, uCore: { value: 1 }, uDiamond: { value: 0.9 }, uNight: { value: 0 }, uOpacity: { value: 0 },
        uColA: { value: new Vector3().fromArray(hex(a)) }, uColB: { value: new Vector3().fromArray(hex(b)) },
      },
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false, toneMapped: true,
    });
    this.core = new Mesh(geo, mk('#cfe0ff', '#ffb35a'));
    this.outer = new Mesh(geo, mk('#ff9a3a', '#ff4d1a'));
    for (const m of [this.core, this.outer]) { m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); }
    this.core.renderOrder = 6;
    this.group.position.copy(exit);
    this.group.name = 'engineFx';
    parent.add(this.group);
  }

  update(dt: number, ac: Aircraft, night: number, cam: Camera): void {
    this.t += dt;
    const e = ac.engine;
    const ab = e.ab;
    const rho = ac.atm.density / 1.225;
    const running = e.state === 'running' || e.state === 'starting' ? 1 : 0;
    const mil = Math.max(0, (e.rpm - 0.75) / 0.25) * running;
    // flame length grows with AB zone and with lower ambient pressure (under-expanded plume)
    const len = 1.5 + ab * (5.2 + 2.5 * (1 - rho)) + mil * 0.6;
    const exitR = 0.34 + 0.12 * e.nozzle;
    const vis = Math.max(ab, mil * (0.05 + 0.25 * night));
    const set = (m: ShaderMaterial, L: number, r0: number, r1: number, op: number, core: number) => {
      const u = m.uniforms;
      u.uTime.value = this.t; u.uLen.value = L; u.uR0.value = r0; u.uR1.value = r1; u.uOpacity.value = op;
      u.uCore.value = core; u.uDiamond.value = 0.55 + 0.5 * ab + 0.4 * (1 - rho); u.uAB.value = ab; u.uRpm.value = e.rpm; u.uNight.value = night;
    };
    set(this.core.material, len * 0.75, exitR * 0.78, 0.05, vis * (2.2 + 3.5 * ab), ab);
    set(this.outer.material, len, exitR, 0.16, vis * (0.9 + 1.2 * ab) * (0.6 + 0.4 * night), 0);
    // cylinder geometry axis is Y; rotate so the plume points aft (+Z in model space)
    this.core.rotation.x = this.outer.rotation.x = 0;
    this.group.visible = vis > 0.003;
    this.haze = running * Math.min(1, 0.25 + 0.5 * (e.rpm - 0.65) / 0.35 + ab * 0.6);
    void cam;
  }
}

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  // to linear
  const f = (v: number) => Math.pow(v / 255, 2.2);
  return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)];
}
