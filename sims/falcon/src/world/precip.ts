import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, LineBasicMaterial, LineSegments, ShaderMaterial, Vector3 } from 'three';

const BOX = 70;

/**
 * Rain: streaks in a box that travels with the camera. The streak direction is the rain's velocity
 * relative to the observer, so at speed the drops sweep past almost horizontally.
 */
export class Rain {
  readonly mesh: LineSegments<BufferGeometry, ShaderMaterial>;
  intensity = 0;
  private t = 0;
  constructor(count = 7000) {
    const seed = new Float32Array(count * 2 * 3), end = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = Math.random() * BOX, y = Math.random() * BOX, z = Math.random() * BOX;
      seed.set([x, y, z, x, y, z], i * 6);
      end[i * 2] = 0; end[i * 2 + 1] = 1;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(seed, 3));
    g.setAttribute('aEnd', new BufferAttribute(end, 1));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uCam: { value: new Vector3() }, uRel: { value: new Vector3(0, -9, 0) }, uTime: { value: 0 }, uI: { value: 0 }, uCol: { value: new Color(0.7, 0.75, 0.8) } },
      vertexShader: /* glsl */`
        attribute float aEnd; uniform vec3 uCam, uRel; uniform float uTime; varying float vA;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main() {
          vec3 p = mod(position + uRel * uTime - uCam, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
          float len = clamp(length(uRel) * 0.022, 0.4, 6.0);
          p -= normalize(uRel) * len * aEnd;
          vA = (1.0 - aEnd * 0.8) * (1.0 - smoothstep(${(BOX * 0.3).toFixed(1)}, ${(BOX * 0.5).toFixed(1)}, length(p)));
          vec4 mv = viewMatrix * vec4(p + uCam, 1.0);
          gl_Position = projectionMatrix * mv;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uI; uniform vec3 uCol; varying float vA;
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main() {
          #include <logdepthbuf_fragment>
          gl_FragColor = vec4(uCol, vA * uI * 0.4);
        }`,
    });
    this.mesh = new LineSegments(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }
  update(dt: number, camRender: Vector3, observerVel: Vector3, wind: Vector3, light: Color): void {
    this.t += dt;
    const u = this.mesh.material.uniforms;
    u.uCam.value.copy(camRender);
    u.uRel.value.set(wind.x - observerVel.x, -9 - observerVel.y, wind.z - observerVel.z);
    u.uTime.value = this.t % 1000;
    u.uI.value = this.intensity;
    u.uCol.value.copy(light);
    this.mesh.visible = this.intensity > 0.01;
  }
}

/**
 * Lightning for storms: a jagged emissive bolt somewhere in the distance plus a sky/ambient flash.
 * `onStrike` reports the distance so audio can schedule thunder (speed of sound).
 */
export class Lightning {
  readonly bolt: LineSegments<BufferGeometry, LineBasicMaterial>;
  enabled = false;
  flash = 0;
  private timer = 5;
  private life = 0;
  onStrike: ((distance: number) => void) | null = null;
  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(64 * 2 * 3), 3));
    this.bolt = new LineSegments(g, new LineBasicMaterial({ color: new Color(6, 6.5, 9), transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }));
    this.bolt.frustumCulled = false;
    this.bolt.visible = false;
  }
  update(dt: number, camRender: Vector3, cloudBase: number): void {
    if (!this.enabled) { this.flash = 0; this.bolt.visible = false; return; }
    this.timer -= dt;
    this.life -= dt;
    if (this.timer <= 0) {
      this.timer = 3 + Math.random() * 12;
      this.life = 0.35;
      const d = 2500 + Math.random() * 14000, a = Math.random() * Math.PI * 2;
      this.build(camRender.x + Math.cos(a) * d, camRender.z + Math.sin(a) * d, cloudBase);
      this.onStrike?.(d);
    }
    // multi-stroke flicker
    const on = this.life > 0 && (Math.sin(this.life * 70) > -0.3);
    this.bolt.visible = on;
    const target = this.life > 0 ? (on ? 1 : 0.3) : 0;
    this.flash += (target - this.flash) * Math.min(1, dt * 30);
  }
  private build(x: number, z: number, top: number): void {
    const pos = this.bolt.geometry.getAttribute('position') as BufferAttribute;
    let px = x, py = top, pz = z;
    const n = 64;
    const dy = top / n;
    for (let i = 0; i < n; i++) {
      const nx = px + (Math.random() - 0.5) * 60, ny = py - dy * (0.6 + Math.random() * 0.8), nz = pz + (Math.random() - 0.5) * 60;
      pos.setXYZ(i * 2, px, py, pz); pos.setXYZ(i * 2 + 1, nx, Math.max(0, ny), nz);
      px = nx; py = ny; pz = nz;
    }
    pos.needsUpdate = true;
  }
}
