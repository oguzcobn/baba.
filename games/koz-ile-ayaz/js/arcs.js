// Living electricity: short jagged arcs that crawl on a blade, leap to the ground and grip whoever is struck.
import * as THREE from 'three';
const V = THREE.Vector3, R = Math.random, S = 14;
export class Arcs {
  constructor(scene, mobile) {
    const N = this.N = (mobile ? 34 : 76) * S; this.max = mobile ? 34 : 76; this.l = []; this.A = new Float32Array(N * 3); this.B = new Float32Array(N * 3); this.W = new Float32Array(N * 2); const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); for (const [n, a, s] of [['sa', this.A, 3], ['sb', this.B, 3], ['sw', this.W, 2]]) { const b = new THREE.InstancedBufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); } g.instanceCount = 0; this.col = { value: new V(.25, .72, 1) };
    const m = this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { col: this.col }, vertexShader: `attribute vec3 sa,sb; attribute vec2 sw; varying float x,b; void main(){ vec3 p=mix(sa,sb,position.y+.5),d=sb-sa,e=cameraPosition-p; vec3 s=normalize(cross(d,e)+1e-6); float w=sw.x*9.+.0022*length(e); x=position.x*2.; b=sw.y; p+=normalize(d+1e-6)*position.y*sw.x*1.2+s*position.x*w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `varying float x,b; uniform vec3 col; void main(){ float r=abs(x),c=exp(-r*r*150.),h=exp(-r*r*9.)*(1.-r); gl_FragColor=vec4((mix(col,vec3(1.),.72)*c*13.+col*h*1.7)*b,1.); }` })); m.frustumCulled = false; m.renderOrder = 11; scene.add(m);
  }
  // a and b may be points or functions, so an arc can hold on to something that moves
  add(a, b, o = {}) { if (this.l.length >= this.max) this.l.shift(); const T = o.T ?? .09; this.l.push({ a, b, T, t: T, w: o.w ?? .0014, k: o.k ?? 1, amp: o.amp ?? .16, bow: o.bow || null, n: 0, o: [] }); }
  jag(c) { const f = new Float32Array((S + 1) * 2), go = (i, j, s) => { if (j - i < 2) return; const m = i + j >> 1; for (let e = 0; e < 2; e++) f[m * 2 + e] = (f[i * 2 + e] + f[j * 2 + e]) / 2 + (R() - .5) * s; go(i, m, s * .56); go(m, j, s * .56); }; go(0, S, c.amp); c.o = f; }
  update(dt) {
    const P = p => typeof p === 'function' ? p() : p, d = new V(), u = new V(), w = new V(), p = new V(), q = new V(); let n = 0; this.l = this.l.filter(c => (c.t -= dt) > 0);
    for (const c of this.l) { if ((c.n -= dt) <= 0) { c.n = .028 + R() * .02; this.jag(c); c.f = .55 + .6 * R(); } const a = P(c.a), b = P(c.b), L = d.copy(b).sub(a).length(); if (!(L > 1e-3)) continue; u.set(-d.z, 0, d.x); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize(); w.crossVectors(d, u).normalize(); const h = Math.min(1, c.t / c.T * 2.5) * c.k * c.f;
      for (let i = 0; i <= S; i++) { const k = i / S, bw = c.bow ? Math.sin(k * Math.PI) : 0; q.copy(a).lerp(b, k).addScaledVector(u, c.o[i * 2] * L).addScaledVector(w, c.o[i * 2 + 1] * L); if (bw) q.addScaledVector(c.bow, bw); if (i && n < this.N) { this.A.set([p.x, p.y, p.z], n * 3); this.B.set([q.x, q.y, q.z], n * 3); this.W.set([c.w * (1.15 - .5 * k), h], n * 2); n++; } p.copy(q); } }
    this.g.instanceCount = n; if (n) for (const k of ['sa', 'sb', 'sw']) this.g.attributes[k].needsUpdate = true; this.m.visible = n > 0;
  }
}
