import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, Vector3 } from 'three';

/**
 * Camera-facing ribbon trail stored in absolute world coordinates (so it survives floating-origin
 * rebases). Points are emitted at a fixed sim-time interval, drift with the wind, widen and fade.
 */
export class Trail {
  readonly mesh: Mesh;
  private n: number;
  private px: Float64Array; private py: Float64Array; private pz: Float64Array;
  private age: Float32Array; private str: Float32Array;
  private head = 0; private count = 0;
  private pos: Float32Array; private col: Float32Array;
  private geo = new BufferGeometry();
  private acc = 0;
  private side = new Vector3(); private tan = new Vector3(); private toCam = new Vector3(); private p = new Vector3();

  constructor(n: number, readonly life: number, readonly w0: number, readonly spread: number, readonly interval: number, color = new Color(1, 1, 1), readonly fadeIn = 0.2) {
    this.n = n;
    this.px = new Float64Array(n); this.py = new Float64Array(n); this.pz = new Float64Array(n);
    this.age = new Float32Array(n).fill(1e9); this.str = new Float32Array(n);
    this.pos = new Float32Array(n * 2 * 3); this.col = new Float32Array(n * 2 * 4);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 4));
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    const m = new MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide });
    this.mesh = new Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  /** Advance ages, drift with the wind and maybe emit a new point at `at` (world) with strength s. */
  step(dt: number, at: Vector3, s: number, wind: Vector3): void {
    for (let i = 0; i < this.n; i++) {
      if (this.age[i] > this.life) continue;
      this.age[i] += dt;
      this.px[i] += wind.x * dt; this.py[i] += wind.y * dt + 0.15 * dt; this.pz[i] += wind.z * dt;
    }
    this.acc += dt;
    if (this.acc >= this.interval) {
      this.acc = 0;
      // when nothing is emitted, still advance so the ribbon breaks cleanly
      this.head = (this.head + 1) % this.n;
      this.px[this.head] = at.x; this.py[this.head] = at.y; this.pz[this.head] = at.z;
      this.age[this.head] = 0; this.str[this.head] = s;
      this.count = Math.min(this.n, this.count + 1);
    } else {
      // keep the newest point glued to the emitter for a smooth ribbon end
      this.px[this.head] = at.x; this.py[this.head] = at.y; this.pz[this.head] = at.z; this.str[this.head] = s;
    }
  }

  /** Rebuild the ribbon in render space, facing the camera (render-space position). */
  update(origin: Vector3, camRender: Vector3, alphaScale = 1): void {
    const n = this.n;
    let any = false;
    for (let k = 0; k < n; k++) {
      // k = 0 newest
      const i = (this.head - k + n) % n;
      const j = (this.head - Math.min(k + 1, n - 1) + n) % n;
      const jp = (this.head - Math.max(k - 1, 0) + n) % n;
      const a = this.age[i];
      const o = k * 6, c = k * 8;
      this.p.set(this.px[i] - origin.x, this.py[i] - origin.y, this.pz[i] - origin.z);
      this.tan.set(this.px[jp] - this.px[j], this.py[jp] - this.py[j], this.pz[jp] - this.pz[j]);
      if (this.tan.lengthSq() < 1e-6) this.tan.set(0, 0, 1);
      this.toCam.copy(camRender).sub(this.p);
      this.side.crossVectors(this.tan, this.toCam).normalize();
      const w = (this.w0 + this.spread * a) * 0.5;
      this.pos[o] = this.p.x + this.side.x * w; this.pos[o + 1] = this.p.y + this.side.y * w; this.pos[o + 2] = this.p.z + this.side.z * w;
      this.pos[o + 3] = this.p.x - this.side.x * w; this.pos[o + 4] = this.p.y - this.side.y * w; this.pos[o + 5] = this.p.z - this.side.z * w;
      let al = 0;
      if (a < this.life && k < this.count) {
        const f = a / this.life;
        al = this.str[i] * Math.min(1, a / this.fadeIn + (k === 0 ? 0 : 0)) * (1 - f) * (1 - f) * alphaScale;
        // break the ribbon where the neighbouring point had no strength
        if (k + 1 < n && this.str[j] <= 0.001) al = 0;
      }
      if (al > 0.002) any = true;
      for (let q = 0; q < 2; q++) { this.col[c + q * 4] = 1; this.col[c + q * 4 + 1] = 1; this.col[c + q * 4 + 2] = 1; this.col[c + q * 4 + 3] = al; }
    }
    this.mesh.visible = any;
    (this.geo.getAttribute('position') as BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('color') as BufferAttribute).needsUpdate = true;
  }

  clear(): void { this.age.fill(1e9); this.count = 0; }
}
