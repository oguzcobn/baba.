import * as THREE from 'three';
import { patch, fieldU, shU } from './mats.js';
import { height, slope, ground, fieldGLSL } from './field.js';
import { skyU, skyGLSL } from './sky.js';
import { shadeGLSL } from './mats.js';
const h2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j, s) * (1 - u) + h2(i + 1, j, s) * u) * (1 - v) + (h2(i, j + 1, s) * (1 - u) + h2(i + 1, j + 1, s) * u) * v; };
export class World {
  constructor(scene, tx, mobile) {
    this.group = new THREE.Group(); scene.add(this.group); this.cell = null; this.ok = null; this.mountains(scene, tx);
    // weathered rocks
    const strat = { fField: false, uniforms: { uGrain: { value: tx.grain } }, fPars: 'uniform sampler2D uGrain; ',
      fColor: `vec3 gn=normalize(cross(dFdx(vWP),dFdy(vWP))); vec3 w3=abs(gn); w3/=w3.x+w3.y+w3.z; vec4 t3=texture2D(uGrain,vWP.yz*1.1)*w3.x+texture2D(uGrain,vWP.xz*1.1)*w3.y+texture2D(uGrain,vWP.xy*1.1)*w3.z; vec4 t4=texture2D(uGrain,vWP.yz*.21)*w3.x+texture2D(uGrain,vWP.xz*.21)*w3.y+texture2D(uGrain,vWP.xy*.21)*w3.z;
        float st=sin(vWP.y*34.+t4.x*7.); diffuseColor.rgb=mix(vec3(.050,.051,.054),vec3(.22,.215,.21),clamp(t4.z*.8+st*.09+t3.z*.25-.1,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.115,.05),smoothstep(.55,.72,t4.x)*.45); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.83,.88),smoothstep(.45,.74,gn.y+(t3.z-.5)*.5+(t4.z-.5)*.4));`,
      fNormal: `normal=normalize(normal+(viewMatrix*vec4((t3.xyz-.5)*.9+(t4.xyz-.5)*.6,0.)).xyz);`, key: 'rock' };
    this.kinds = [];
    for (let v = 0; v < 3; v++) { const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, a = new THREE.Vector3();
      const cuts = Array.from({ length: 11 }, (_, i) => [new THREE.Vector3(h2(i, v, 1) - .5, (h2(i, v, 2) - .5) * .9, h2(i, v, 3) - .5).normalize(), .52 + .34 * h2(i, v, 4)]);
      for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); let r = 1; for (const [n, d] of cuts) { const c = a.dot(n); if (c > .01) r = Math.min(r, d / c); }
        r += .10 * (vn(a.x * 3 + 5, a.y * 3 + a.z * 2, v) - .5) + .05 * (vn(a.x * 8 + a.z * 5, a.y * 8 + 3, v) - .5) + .012 * Math.sin(a.y * 24); a.multiplyScalar(r); a.y *= .72; p.setXYZ(i, a.x, a.y, a.z); }
      smooth(g); this.kinds.push({ mesh: this.inst(g, patch(new THREE.MeshStandardMaterial({ roughness: .95 }), strat), 90), list: [] }); }
    // dry desert shrubs
    const twig = patch(new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true }), { key: 'twig', vPars: 'uniform float uTime; uniform float uWind;', uniforms: { uWind: this.w = { value: .4 } },
      vBegin: `vec3 transformed=position; float sw=position.y*position.y*uWind; transformed.x+=sw*(.10+.09*sin(uTime*5.+position.z*7.+instanceMatrix[3].x*2.)); transformed.z+=sw*.05*sin(uTime*6.3+position.x*9.);` });
    for (let v = 0; v < 2; v++) this.kinds.push({ mesh: this.inst(shrub(v), twig, mobile ? 24 : 50), list: [] });
  }
  inst(g, m, n) { const i = new THREE.InstancedMesh(g, m, n); i.castShadow = i.receiveShadow = true; i.count = 0; i.frustumCulled = false; this.group.add(i); return i; }
  mountains(scene, tx) {
    const na = 720, nr = 26, p = [], ix = [];
    const ridge = (x, y, s) => { let v = 0, a = 1, f = 1, w = 1; for (let o = 0; o < 6; o++) { let n = 1 - Math.abs(2 * vn(x * f, y * f, s + o) - 1); n *= n * w; w = Math.min(1, n * 1.6); v += n * a; a *= .5; f *= 2.07; } return v / 1.7; };
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * Math.PI * 2, t = j / nr, r = 3300 + 2900 * t, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const mass = THREE.MathUtils.smoothstep(vn(Math.cos(a) * 2.1 + 9, Math.sin(a) * 2.1 + 4, 7) * .7 + vn(Math.cos(a) * 5 + 9, Math.sin(a) * 5, 8) * .3, .40, .72), env = Math.sin(Math.min(1, t * 1.25) * Math.PI / 2);
      let h = ridge(x / 900 + 40, z / 900 + 40, 11); h = h * .75 + .25 * Math.round(h * 7) / 7; p.push(x, -60 + mass * env * (220 + 760 * h) + 60 * env, z); }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const k = j * (na + 1) + i; ix.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(5) < 0) { g.setIndex(ix.map((_, i) => ix[i - i % 3 + 2 - i % 3])); g.computeVertexNormals(); }
    this.mt = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.FrontSide }), { key: 'mount', uniforms: { uGrain: { value: tx.grain } }, vPars: 'varying vec3 vL;', vBegin: 'vec3 transformed=position; vL=position;',
      fPars: 'varying vec3 vL; uniform sampler2D uGrain; ', fColor: `vec4 q_=texture2D(uGrain,vL.xz*.00037),q2=texture2D(uGrain,vec2(vL.x+vL.z,vL.y*3.)*.0016),q3=texture2D(uGrain,vec2(vL.x-vL.z,vL.y*1.4)*.006); float s_=q_.z*.35+q2.z*.30+q3.z*.16+.07*sin(vL.y*.05+q_.x*14.); diffuseColor.rgb=mix(vec3(.05,.053,.06),vec3(.17,.17,.175),clamp(s_*1.5-.12,0.,1.)); vec3 mg=normalize(cross(dFdx(vWP),dFdy(vWP))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.83,.88),smoothstep(.40,.72,mg.y+(q2.z-.5)*.7+(q3.z-.5)*.5+smoothstep(80.,500.,vL.y)*.18));` , fNormal: `normal=normalize(normal+(viewMatrix*vec4((q2.x-.5)*.9+(q3.x-.5)*.8,(q3.y-.5)*.5,(q2.y-.5)*.9+(q3.y-.5)*.8,0.)).xyz);` })); this.mt.frustumCulled = false; this.mt.renderOrder = 20; scene.add(this.mt);
  }
  update(x, z, wind) {
    this.w.value = wind; this.mt.position.set(x, 0, z); const C = 9, cx = Math.floor(x / C), cz = Math.floor(z / C), key = Math.floor(cx / 2) + ',' + Math.floor(cz / 2); if (key === this.cell) return; this.cell = key;
    this.kinds.forEach(k => k.list.length = 0); const R = 17;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = cx + i, b = cz + j, cl = vn(a * .16, b * .16, 3), r = h2(a, b, 5); if (r > .10 + .8 * Math.max(0, cl - .45)) continue;
      const px = (a + h2(a, b, 6)) * C, pz = (b + h2(a, b, 7)) * C, s = slope(px, pz, 1), g = Math.hypot(s[0], s[1]); if (g > .5) continue; const hh = height(px, pz); if (hh < .8 || ground(px, pz) > .1 || this.ok && !this.ok(px, pz)) continue;
      const n = 1 + Math.floor(h2(a, b, 8) * 4.5); for (let k = 0; k < n; k++) { const q = h2(a, b, 20 + k), veg = h2(a, b, 40 + k) < .55, ox = px + (h2(a, b, 50 + k) - .5) * 5, oz = pz + (h2(a, b, 60 + k) - .5) * 5;
        const sc = veg ? .35 + .55 * q : .10 + 1.0 * q * q * q * q; this.kinds[veg ? 3 + (q * 7 & 1) : (q * 17 | 0) % 3].list.push([ox, oz, sc, h2(a, b, 70 + k) * 6.28, veg]); } }
    const d = new THREE.Object3D(); for (const k of this.kinds) { k.list.sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z)); const n = Math.min(k.list.length, k.mesh.instanceMatrix.count);
      for (let i = 0; i < n; i++) { const [px, pz, s, r, v] = k.list[i]; d.position.set(px, height(px, pz) + (v ? -.02 : s * .16), pz); d.rotation.set(v ? 0 : Math.sin(r) * .25, r, v ? 0 : Math.cos(r) * .25); d.scale.set(s, s * (v ? .9 : 1), s * (v ? 1 : .8 + .4 * Math.abs(Math.sin(r * 3)))); d.updateMatrix(); k.mesh.setMatrixAt(i, d.matrix); } k.mesh.count = n; k.mesh.instanceMatrix.needsUpdate = true; }
  }
}
function smooth(g) { const p = g.attributes.position, m = new Map(), n = new Float32Array(p.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); const key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const q = key(i + k); if (!m.has(q)) m.set(q, new THREE.Vector3()); m.get(q).add(b); } }
  for (let i = 0; i < p.count; i++) { a.copy(m.get(key(i))).normalize(); n.set([a.x, a.y, a.z], i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }
function shrub(v) { const P = [], N = [], C = [], I = []; let s = 1; const R = () => h2(s++, v, 91), a = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Vector3();
  const seg = (p, d, l, r, lv) => { let pt = p.clone(), dir = d.clone(); const n = lv ? 2 : 3, base = P.length / 3; for (let i = 0; i <= n; i++) { u.set(dir.z, 0.01, -dir.x).normalize(); w.crossVectors(dir, u); const rr = r * (1 - .6 * i / n);
      for (let k = 0; k < 3; k++) { const t = k * 2.094; q.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); a.copy(pt).addScaledVector(q, rr); P.push(a.x, a.y, a.z); N.push(q.x, q.y, q.z); const f = .75 + .5 * h2(base, lv); C.push(.105 * f + .03 * lv, .062 * f + .022 * lv, .040 * f + .014 * lv); }
      if (i < n) { for (let k = 0; k < 3; k++) { const m = base + i * 3 + k, o = base + i * 3 + (k + 1) % 3; I.push(m, o, m + 3, o, o + 3, m + 3); } pt.addScaledVector(dir, l / n); dir.x += (R() - .5) * .5; dir.y += (R() - .35) * .35; dir.z += (R() - .5) * .5; dir.normalize();
        if (lv < 2) for (let b = 0; b < 2; b++) { const e = dir.clone(); e.x += (R() - .5) * 1.5; e.y += (R() - .3) * .8; e.z += (R() - .5) * 1.5; seg(pt.clone(), e.normalize(), l * (.45 + .25 * R()), rr * .62, lv + 1); } } } };
  for (let i = 0; i < 7; i++) { const t = R() * 6.28, o = .35 + .9 * R(); seg(new THREE.Vector3(Math.cos(t) * .04, 0, Math.sin(t) * .04), new THREE.Vector3(Math.cos(t) * o, .8, Math.sin(t) * o).normalize(), .55 + .4 * R(), .013, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; }
// wind-blown sand: streaks that thicken where dune crests shed sand, and kicked-up grains at each step
export class Dust {
  constructor(scene, key, mobile) {
    const n = mobile ? 2500 : 7000, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const s = new Float32Array(n * 4).map(() => Math.random()); g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.u = { ...skyU, ...fieldU, ...shU, uWind: { value: .4 }, uDrift: { value: 0 }, uC: { value: new THREE.Vector3() }, uLit: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() } };
    const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    this.m = new THREE.ShaderMaterial({ ...blend, uniforms: this.u,
      vertexShader: fieldGLSL + /* glsl */`attribute vec4 s; uniform float uWind,uDrift; uniform vec3 uC; varying vec2 q; varying float al; varying vec3 wp;
        void main(){ float far=step(.45,s.w); float B=mix(26.,170.,far); vec2 p=vec2(s.x*B+uDrift*mix(3.2,5.,s.w),s.y*B+sin(uDrift*.7+s.x*40.)*.8); p=uC.xz+mod(p-uC.xz,B)-B*.5; vec4 D=duneS(p);
          float crest=.35; float hh=fract(s.z*7.3); float y=duneHfast(p)+mix(.03+.30*hh*hh,.05+1.5*hh*hh*crest,max(far,crest)); wp=vec3(p.x,y,p.y);
          float d=distance(wp,cameraPosition); float w=max(0.,uWind-.25); al=w*mix(.16,.0,far)+crest*w*.42*(1.-hh*.6); al*=smoothstep(.6,2.6,d)*(1.-smoothstep(B*.36,B*.5,length(p-uC.xz)));
          vec3 dir=normalize(vec3(1.,D.x*.6,.08)); vec3 v=normalize(cameraPosition-wp); vec3 up=normalize(cross(dir,v)); float L=mix(.22+.5*s.z,1.6+2.6*s.z,max(far,crest*.7)),W=mix(.012+.03*s.z,.16+.34*s.z,max(far,crest*.7)); q=position.xy; if(al<.004){ gl_Position=vec4(2.,2.,2.,1.); return; }
          gl_Position=projectionMatrix*viewMatrix*vec4(wp+dir*position.x*L+up*position.y*W,1.); }`,
      fragmentShader: skyGLSL + shadeGLSL + /* glsl */`varying vec2 q; varying float al; varying vec3 wp; uniform vec3 uLit,uAmb,uSunDir; void main(){ float a=smoothstep(.5,.0,abs(q.x))*smoothstep(.5,.05,abs(q.y)); vec3 v=normalize(wp-cameraPosition); float f=.35+1.5*pow(max(0.,dot(v,uSunDir)),6.);
          vec3 c=vec3(.80,.84,.90)*(uLit*f*duneShade(wp.xz)*.34+uAmb); gl_FragColor=vec4(aerial(c,wp,cameraPosition),a*al); }` });
    const mesh = new THREE.Mesh(g, this.m); mesh.frustumCulled = false; mesh.renderOrder = 30; scene.add(mesh);
    const K = this.K = 420; this.p = new Float32Array(K * 3); this.v = new Float32Array(K * 3); this.a = new Float32Array(K * 2); this.i = 0; const kg = this.kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); kg.setAttribute('a', new THREE.BufferAttribute(this.a, 2));
    this.km = new THREE.ShaderMaterial({ ...blend, uniforms: { ...this.u, uPx: { value: 1000 } }, vertexShader: 'attribute vec2 a; uniform float uPx; varying float al; varying vec3 wp; void main(){ wp=position; vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; al=a.x>0.?min(1.,a.x*3.)*(a.y>.02?.10:.85):0.; gl_PointSize=al>0.?max(1.,a.y*(a.y>.02?1.6-a.x:1.)*uPx/-m.z):0.; }',
      fragmentShader: skyGLSL + shadeGLSL + 'varying float al; varying vec3 wp; uniform vec3 uLit,uAmb; void main(){ float r=length(gl_PointCoord-.5)*2.; if(al<=0.||r>1.) discard; vec3 c=vec3(.80,.84,.90)*(uLit*.24*duneShade(wp.xz)+uAmb); gl_FragColor=vec4(c,al*(1.-r*r)); }' });
    const pts = new THREE.Points(kg, this.km); pts.frustumCulled = false; pts.renderOrder = 31; scene.add(pts);
  }
  kick(x, y, z, vx, vz, n, k) { for (let j = 0; j < n; j++) { const i = this.i; this.i = (i + 1) % this.K; const a = Math.random() * 6.28, s = Math.random(), puff = Math.random() < .3; this.p.set([x + Math.cos(a) * .05, y + .012, z + Math.sin(a) * .07], i * 3); this.v.set([vx * (.3 + s) * k + Math.cos(a) * .3 * s, (.25 + 1.0 * s * s) * k * (puff ? .45 : 1), vz * (.3 + s) * k + Math.sin(a) * .3 * s], i * 3); this.a.set([1, puff ? .10 + .12 * Math.random() : .003 + .006 * Math.random()], i * 2); } }
  update(dt, wind) { for (let i = 0; i < this.K; i++) if (this.a[i * 2] > 0) { const puff = this.a[i * 2 + 1] > .02, k = i * 3; this.a[i * 2] -= dt * (puff ? 1.1 : 1.7); const dr = puff ? 3 : .6; this.v[k] += (wind * 4 - this.v[k]) * dt * dr; this.v[k + 1] -= (puff ? .5 : 9.8) * dt; this.v[k + 2] -= this.v[k + 2] * dt * dr; for (let c = 0; c < 3; c++) this.p[k + c] += this.v[k + c] * dt; const g = height(this.p[k], this.p[k + 2]) + .004; if (this.p[k + 1] < g) { this.p[k + 1] = g; this.v[k] *= .5; this.v[k + 2] *= .5; this.v[k + 1] = 0; } }
    this.kg.attributes.position.needsUpdate = this.kg.attributes.a.needsUpdate = true; }
}
