// Zamanlayıcı, ses ve 3D efektler
import * as THREE from 'three';
import { EL } from './cards.js';
export const clock = { t: 0, dt: 0, speed: 1 };
const tweens = new Set();
export const ease = { out: x => 1 - (1 - x) ** 3, in: x => x * x * x, io: x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2, back: x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2, lin: x => x };
export function tween(d, fn, e = 'out') { return new Promise(r => tweens.add({ a: 0, d: Math.max(.001, d), fn, e: ease[e], r })); }
export const wait = d => tween(d, () => {});
export function tick(dt) { clock.dt = dt; clock.t += dt; for (const w of [...tweens]) { w.a += dt * clock.speed; const k = Math.min(1, w.a / w.d); w.fn(w.e(k), k); if (k >= 1) { tweens.delete(w); w.r(); } } }

// ───── ses (dosyasız, WebAudio)
let ac, master, mus, on = true, nz;
export const sfx = {
  set on(v) { on = v; if (master) master.gain.value = v ? .55 : 0; }, get on() { return on; },
  init() { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); master.gain.value = on ? .55 : 0; const cp = ac.createDynamicsCompressor(); master.connect(cp).connect(ac.destination); mus = ac.createGain(); mus.gain.value = .16; mus.connect(master);
    nz = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; music(); },
  tone(f, d = .2, type = 'sine', v = .3, to, at = 0, out) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(out || master); o.start(t); o.stop(t + d + .05); },
  noise(d = .3, f = 1200, v = .3, to, q = .8, type = 'bandpass', at = 0) { if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nz; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + d); },
  play(n, a) { if (!ac || !on) return; const T = this.tone.bind(this), N = this.noise.bind(this);
    switch (n) {
      case 'pick': N(.09, 2600, .12, 4200); break; case 'whoosh': N(.32, 500, .28, 2600, 1.2); break;
      case 'place': N(.1, 900, .3, 300); T(150, .16, 'sine', .4, 70); break;
      case 'slam': T(110, .5, 'sine', .8, 34); N(.35, 700, .5, 120, .5, 'lowpass'); break;
      case 'flip': N(.14, 1500, .2, 3800, 1.5); break; case 'hit': N(.14, 1900, .4, 400); T(230, .16, 'square', .1, 80); break;
      case 'block': T(1500, .35, 'triangle', .2, 1400); T(2240, .3, 'sine', .12); break;
      case 'buff': [0, 4, 7, 12].forEach((s, i) => T(520 * 2 ** (s / 12), .28, 'triangle', .13, 0, i * .05)); break;
      case 'kill': N(.6, 3400, .5, 300, .6); [1900, 2500, 3300].forEach((f, i) => T(f, .3, 'triangle', .08, f * .6, i * .04)); T(90, .5, 'sine', .5, 35); break;
      case 'draw': N(.12, 3000, .1, 5200); break; case 'turn': T(392, .5, 'triangle', .16); T(588, .7, 'triangle', .14, 0, .1); break;
      case 'loc': [0, 7, 12, 16].forEach((s, i) => T(196 * 2 ** (s / 12), 1.1, 'triangle', .13, 0, i * .07)); N(.8, 300, .2, 2400); break;
      case 'win': [0, 4, 7, 12, 16, 19].forEach((s, i) => T(262 * 2 ** (s / 12), .9, 'triangle', .2, 0, i * .11)); break;
      case 'lose': [0, -3, -7, -12].forEach((s, i) => T(262 * 2 ** (s / 12), .9, 'triangle', .18, 0, i * .18)); break;
      case 'stake': T(130, .8, 'sawtooth', .16, 260); T(196, .8, 'sawtooth', .12, 392); N(.5, 400, .3, 3000); break;
      case 'no': T(180, .14, 'square', .08, 130); break;
      case 'el': ({ su: () => N(.8, 700, .4, 2400, .7), doga: () => { N(.5, 4200, .13, 2500); T(660, .4, 'sine', .14, 990); }, ruzgar: () => N(.9, 500, .4, 3400, 2.5), buz: () => [2100, 2700, 3500, 4400].forEach((f, i) => T(f, .5, 'sine', .08, 0, i * .05)), demir: () => { T(320, .6, 'square', .1, 300); T(807, .7, 'triangle', .14); N(.3, 300, .5, 90, .5, 'lowpass'); }, zaman: () => [0, .12, .24, .36].forEach(a => T(1300, .05, 'square', .1, 900, a)), buhar: () => N(.9, 3200, .32, 900, .5), ses: () => [0, 3, 7, 10, 12].forEach((s, i) => T(440 * 2 ** (s / 12), .4, 'sawtooth', .06, 0, i * .07)), golge: () => { T(220, .9, 'sine', .3, 55); N(.8, 900, .2, 150); }, simsek: () => { N(.25, 5200, .6, 500, .5); T(75, .7, 'sawtooth', .22, 34); }, ates: () => { N(1, 300, .5, 1300, .6); T(80, .7, 'sine', .4, 42); }, kozmik: () => { [0, 7, 14, 21].forEach((s, i) => T(330 * 2 ** (s / 12), 1.2, 'sine', .11, 0, i * .08)); T(55, 1.1, 'sine', .4, 110); } })[a]?.(); break;
    } }
};
function music() { // sakin, sürekli değişen telli çalgı + ped
  const sc = [0, 2, 3, 5, 7, 8, 10], ch = [0, 5, 3, 4]; let n = 0;
  const step = () => { if (!ac) return; if (on && ac.state === 'running' && !document.hidden) { const c = ch[(n >> 3) % 4], f = k => 146.8 * 2 ** ((sc[((k % 7) + 7) % 7] + 12 * Math.floor(k / 7)) / 12);
      if (n % 8 === 0) [0, 2, 4].forEach(k => { sfx.tone(f(c + k) / 2, 4.6, 'triangle', .35, 0, 0, mus); }); if (n % 2 === 0 || Math.random() < .35) sfx.tone(f(c + [0, 2, 4, 7, 9][Math.random() * 5 | 0] + 7), 1.6, 'triangle', .4, 0, 0, mus); n++; } setTimeout(step, 520); }; step();
}

// ───── parçacıklar
const SP = ['dot', 'drop', 'leaf', 'streak', 'flake', 'spark', 'puff', 'note', 'moon', 'flame', 'star', 'feather', 'shard', 'gearlet', 'ring', 'rock'];
function atlas() { const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S * 4; const x = cv.getContext('2d');
  SP.forEach((n, i) => { x.save(); x.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = 'round'; const g = (r, a = 1) => { const q = x.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.35, `rgba(255,255,255,${a * .55})`); q.addColorStop(1, 'rgba(255,255,255,0)'); return q; }; const P = f => { x.beginPath(); f(); x.fill(); };
    if (n === 'dot') { x.fillStyle = g(56); P(() => x.arc(0, 0, 56, 0, 7)); }
    if (n === 'drop') P(() => { x.moveTo(0, -46); x.bezierCurveTo(12, -14, 28, 2, 28, 20); x.arc(0, 20, 28, 0, Math.PI); x.bezierCurveTo(-28, 2, -12, -14, 0, -46); });
    if (n === 'leaf') { P(() => { x.moveTo(0, -50); x.quadraticCurveTo(36, -10, 0, 50); x.quadraticCurveTo(-36, -10, 0, -50); }); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -34); x.lineTo(0, 44); x.stroke(); }
    if (n === 'streak') { const q = x.createLinearGradient(0, -58, 0, 58); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.6, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; P(() => x.ellipse(0, 0, 7, 58, 0, 0, 7)); }
    if (n === 'flake') { x.lineWidth = 6; for (let k = 0; k < 6; k++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -48); x.moveTo(0, -28); x.lineTo(12, -40); x.moveTo(0, -28); x.lineTo(-12, -40); x.stroke(); } }
    if (n === 'spark') P(() => { for (let k = 0; k < 8; k++) { const r = k % 2 ? 7 : 56, a = k * Math.PI / 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } });
    if (n === 'puff') { for (const [a, b, r] of [[-16, 8, 34], [18, 10, 32], [0, -14, 36]]) { x.save(); x.translate(a, b); x.fillStyle = g(r, .7); P(() => x.arc(0, 0, r, 0, 7)); x.restore(); } }
    if (n === 'note') { P(() => x.ellipse(-12, 32, 17, 12, -.4, 0, 7)); x.fillRect(0, -44, 6, 76); P(() => { x.moveTo(2, -44); x.quadraticCurveTo(34, -24, 26, 6); x.quadraticCurveTo(20, -14, 2, -16); }); }
    if (n === 'moon') P(() => { x.arc(0, 0, 44, .6, 5.6); x.arc(16, 0, 34, 5.3, .95, true); });
    if (n === 'flame') { x.fillStyle = g(56); P(() => { x.moveTo(0, -58); x.bezierCurveTo(40, -10, 40, 44, 0, 48); x.bezierCurveTo(-40, 44, -30, 0, 0, -58); }); }
    if (n === 'star') { x.fillStyle = g(58); P(() => x.arc(0, 0, 20, 0, 7)); x.fillStyle = '#fff'; P(() => { for (let k = 0; k < 8; k++) { const r = k % 2 ? 5 : 58, a = k * Math.PI / 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }); }
    if (n === 'feather') { P(() => x.ellipse(0, -6, 11, 48, 0, 0, 7)); x.fillRect(-2, 30, 4, 28); }
    if (n === 'shard') P(() => { x.moveTo(0, -54); x.lineTo(18, -6); x.lineTo(6, 54); x.lineTo(-16, 8); });
    if (n === 'gearlet') { P(() => { for (let k = 0; k < 32; k++) { const r = (k >> 1) % 2 ? 36 : 50, a = k * Math.PI / 16; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }); x.globalCompositeOperation = 'destination-out'; P(() => x.arc(0, 0, 16, 0, 7)); }
    if (n === 'ring') { x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 48, 0, 7); x.stroke(); }
    if (n === 'rock') P(() => { [[-30, -30], [10, -42], [40, -8], [26, 34], [-18, 38], [-42, 6]].forEach(p => x.lineTo(...p)); });
    x.restore(); });
  const t = new THREE.CanvasTexture(cv); t.flipY = false; return t; }
class Pool {
  constructor(scene, tex, n, add) { this.n = n; this.p = []; const g = this.g = new THREE.BufferGeometry(); this.a = { position: new Float32Array(n * 3), col: new Float32Array(n * 4), dat: new Float32Array(n * 3) };
    g.setAttribute('position', new THREE.BufferAttribute(this.a.position, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.a.col, 4)); g.setAttribute('dat', new THREE.BufferAttribute(this.a.dat, 3)); for (const k in g.attributes) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { t: { value: tex }, h: { value: 800 } }, transparent: true, depthWrite: false, depthTest: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec4 col;attribute vec3 dat;varying vec4 c;varying vec3 d;uniform float h;void main(){c=col;d=dat;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=dat.x*h*projectionMatrix[1][1]*.5/-p.z;}',
      fragmentShader: 'varying vec4 c;varying vec3 d;uniform sampler2D t;void main(){vec2 p=gl_PointCoord-.5;float s=sin(d.y),k=cos(d.y);p=mat2(k,s,-s,k)*p+.5;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)discard;vec2 o=vec2(mod(d.z,4.),floor(d.z/4.));float a=texture2D(t,(o+p)/4.).a;gl_FragColor=vec4(c.rgb,c.a*a);if(gl_FragColor.a<.004)discard;\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = add ? 902 : 901; scene.add(this.m); }
  add(o) { if (this.p.length < this.n) this.p.push(o); }
  step(dt) { const A = this.a; let j = 0; for (let i = 0; i < this.p.length; i++) { const q = this.p[i]; q.a += dt; if (q.a >= q.l) continue; if (q.a < 0) { this.p[j++] = q; continue; }
      const dr = Math.exp(-q.dr * dt); q.vx *= dr; q.vy = q.vy * dr + q.g * dt; q.vz *= dr; if (q.sw) { const c = Math.cos(q.sw * dt), s = Math.sin(q.sw * dt), dx = q.x - q.ox, dy = q.y - q.oy; q.x = q.ox + dx * c - dy * s; q.y = q.oy + dx * s + dy * c; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.w * dt; this.p[j++] = q; }
    this.p.length = j; let k = 0; for (const q of this.p) { if (q.a < 0) continue; const f = q.a / q.l, al = Math.min(1, f * 8) * (1 - f) ** .8 * q.al; A.position.set([q.x, q.y, q.z], k * 3); A.col.set([q.c.r * q.b, q.c.g * q.b, q.c.b * q.b, al], k * 4); A.dat.set([q.s * (1 + q.gr * f), q.r, q.k], k * 3); k++; }
    this.g.setDrawRange(0, k); for (const n in this.g.attributes) { const t = this.g.attributes[n]; t.clearUpdateRanges(); t.addUpdateRange(0, k * t.itemSize); t.needsUpdate = true; } }
}
const R = (a = 1, b = -a) => b + Math.random() * (a - b);
const LOOK = { su: [['drop', 1], ['dot', 0]], doga: [['leaf', 1], ['dot', 0]], ruzgar: [['streak', 0], ['feather', 1]], buz: [['flake', 0], ['shard', 1]], demir: [['rock', 1], ['spark', 0]], zaman: [['gearlet', 1], ['ring', 0]], buhar: [['puff', 1], ['dot', 0]], ses: [['note', 1], ['ring', 0]], golge: [['puff', 1], ['moon', 0]], simsek: [['spark', 0], ['streak', 0]], ates: [['flame', 0], ['spark', 0]], kozmik: [['star', 0], ['spark', 0]] };
const ROCKC = new THREE.Color('#6d5a48'), DARK = new THREE.Color('#2a1548');
export class VFX {
  constructor(scene, cam) { this.scene = scene; this.cam = cam; const t = atlas(); this.glow = new Pool(scene, t, 2600, true); this.solid = new Pool(scene, t, 900, false); this.live = []; this.shake = 0; this.tmp = new THREE.Object3D();
    const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .35, metalness: .3, ...o });
    const gs = new THREE.Shape(); for (let k = 0; k < 48; k++) { const r = (k >> 1) % 2 ? .78 : 1, a = k * Math.PI / 24; gs[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const ho = new THREE.Path(); ho.absarc(0, 0, .42, 0, 7, true); gs.holes.push(ho);
    this.gearGeo = new THREE.ExtrudeGeometry(gs, { depth: .18, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }); this.gearGeo.center();
    const cr = new THREE.ConeGeometry(.32, 1.6, 6); cr.translate(0, .8, 0);
    this.kinds = { ice: [new THREE.OctahedronGeometry(1, 0), mat('#bfe8ff', { emissive: '#2a7fb8', emissiveIntensity: .7, roughness: .08 })], rock: [new THREE.DodecahedronGeometry(1, 0), mat('#7a6350', { roughness: .95, metalness: 0, flatShading: true })], gear: [this.gearGeo, mat('#e0a84e', { metalness: 1, roughness: .28 })], gem: [new THREE.OctahedronGeometry(1, 0), mat('#d9b8ff', { emissive: '#7a3cff', emissiveIntensity: .9, roughness: .05 })] };
    this.deb = {}; for (const k in this.kinds) { const m = new THREE.InstancedMesh(...this.kinds[k], 90); m.count = 0; m.frustumCulled = false; scene.add(m); this.deb[k] = { m, a: [] }; }
    this.coneGeo = cr; this.ringMat = (c, k = 1) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c).multiplyScalar(k) }, f: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: 2, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float f;void main(){float r=length(u),e=mix(.1,.95,f);float a=smoothstep(e-min(.35*(1.-f*.6),e*.45),e,r)*smoothstep(e+.04,e,r);gl_FragColor=vec4(c,a*(1.-f)*(1.-f)*1.5*smoothstep(0.,.22,f));\n#include <colorspace_fragment>\n}' });
    this.pl = new THREE.PlaneGeometry(2, 2); }
  em(k, p, o = {}) { const L = SP.indexOf(k); (o.solid ? this.solid : this.glow).add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, g: 0, dr: 1.5, a: 0, l: .9, s: .16, gr: 0, r: R(3), w: R(3), al: 1, b: o.solid ? 1 : 1.6, sw: 0, ox: p.x, oy: p.y, ...o, k: L, c: o.c || WHITE }); }
  ring(p, c, s = 1.6, d = .55, k = 1.8) { const m = new THREE.Mesh(this.pl, this.ringMat(c, k)); m.position.copy(p); m.renderOrder = 900; this.scene.add(m); tween(d, (e, f) => { m.scale.setScalar(s * (.4 + .6 * e)); m.material.uniforms.f.value = f; }).then(() => { this.scene.remove(m); m.material.dispose(); }); }
  debris(k, p, n, sp = 3, sz = .07) { const D = this.deb[k]; for (let i = 0; i < n && D.a.length < 90; i++) D.a.push({ p: new THREE.Vector3(p.x + R(.3), p.y + R(.3), p.z), v: new THREE.Vector3(R(sp), R(sp) + sp * .3, R(sp * 1.2, sp * .3)), r: new THREE.Euler(R(3), R(3), R(3)), w: R(9), s: sz * R(1.5, .5), a: 0, l: R(1.3, .8), k }); }
  burst(el, p, pow = 1) { const E = EL[el], a = new THREE.Color(E.c), b = new THREE.Color(E.c2), L = LOOK[el], n = Math.round(26 * pow);
    for (let i = 0; i < n; i++) { const an = R(Math.PI), sp = R(3.4, 1) * Math.sqrt(pow), [k, solid] = L[i % L.length], sm = k === 'puff' || k === 'streak';
      let c = solid ? (el === 'demir' ? ROCKC : el === 'golge' ? DARK : i % 3 ? a : b) : i % 3 ? a : b;
      this.em(k, { x: p.x + Math.cos(an) * .3, y: p.y + Math.sin(an) * .35, z: p.z + .1 }, { vx: Math.cos(an) * sp * (sm ? .6 : 1), vy: Math.sin(an) * sp * (sm ? .6 : 1) + (el === 'ates' ? 1.4 : .3), vz: R(2.4, .2), g: el === 'ates' || el === 'buhar' ? 1.5 : ['doga', 'ruzgar', 'kozmik', 'golge', 'ses'].includes(el) ? 0 : -4.5, dr: 2, l: R(1.25, .5), s: (k === 'puff' ? .5 : k === 'streak' ? .45 : k === 'flame' ? .34 : .17) * R(1.4, .7), gr: k === 'puff' ? 1.4 : -.3, solid, c, r: k === 'streak' ? an - 1.57 : R(3), w: k === 'streak' ? 0 : R(5), sw: ['doga', 'ruzgar', 'kozmik', 'golge'].includes(el) ? 3.2 : 0, ox: p.x, oy: p.y, al: k === 'puff' ? .55 : 1, b: 1.5 }); }
    this.ring(p, E.c, 1.1 + pow * .7);
    if (el === 'buz') { this.debris('ice', p, 8 * pow | 0); if (pow > 1.2) this.spikes(p, '#bfe8ff', '#2a7fb8'); }
    if (el === 'demir') this.debris('rock', p, 12 * pow | 0, 3.4, .09);
    if (el === 'zaman' || el === 'buhar') this.debris('gear', p, 6 * pow | 0, 2.6, .1);
    if (el === 'kozmik') { this.debris('gem', p, 8 * pow | 0, 2.8, .07); this.ring(p, '#7ff', 1.8 * pow, .8); }
    if (el === 'zaman') this.gears(p, pow); if (el === 'ses') { this.ring(p, E.c, 1.6 * pow, .75); setTimeout(() => this.ring(p, E.c2, 2 * pow, .8), 110); }
    if (el === 'simsek') for (let i = 0; i < 1 + pow; i++) this.bolt({ x: p.x + R(1.2), y: p.y + 4, z: 1.2 }, p);
    if (el === 'su' && pow > 1) for (let i = 0; i < 30; i++) { const an = i / 30 * 6.28; this.em('drop', { x: p.x + Math.cos(an) * .5, y: p.y - .4 + Math.sin(an) * .2, z: p.z + .2 }, { vx: Math.cos(an) * 1.2, vy: R(4.4, 3), vz: 1, g: -8, s: .16, solid: 1, c: i % 2 ? a : b, l: 1 }); } }
  spikes(p, c, e) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: .6, roughness: .08, transparent: true, opacity: .92 }); for (let i = 0; i < 11; i++) { const s = new THREE.Mesh(this.coneGeo, m), a = i / 11 * 6.283 + R(.2); s.position.set(Math.cos(a) * .42, Math.sin(a) * .5, 0); s.rotation.set(R(.3) + .5, 0, a - 1.57); const k = R(.5, .28); s.userData.k = k; g.add(s); } g.position.copy(p); this.scene.add(g); tween(1.1, (_, f) => { const u = f < .25 ? ease.back(f / .25) : 1; g.children.forEach(s => s.scale.set(s.userData.k, s.userData.k * u * 1.3, s.userData.k)); m.opacity = .92 * (1 - Math.max(0, f - .6) / .4); }).then(() => { this.scene.remove(g); m.dispose(); }); }
  gears(p, pow) { const g = new THREE.Group(), m = this.kinds.gear[1].clone(); m.transparent = true; for (const [x, y, s, w] of [[-.55, .4, .42, 1], [.55, -.35, .5, -1], [.5, .62, .28, -1.6]]) { const o = new THREE.Mesh(this.gearGeo, m); o.position.set(x, y, 0); o.scale.setScalar(s); o.userData.w = w; g.add(o); } g.position.set(p.x, p.y, p.z - .12); this.scene.add(g); tween(1.2, (_, f) => { g.scale.setScalar((f < .3 ? ease.back(f / .3) : 1) * (.8 + pow * .25)); g.children.forEach(o => o.rotation.z += o.userData.w * clock.dt * 5); m.opacity = 1 - Math.max(0, f - .65) / .35; }).then(() => { this.scene.remove(g); m.dispose(); }); }
  bolt(a, b, col = '#bfe0ff', w = .05) { const N = 13, pos = new Float32Array((N * 2) * 3), idx = []; for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, side: 2 })); m.frustumCulled = false; m.renderOrder = 905; this.scene.add(m); let last = -1; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    tween(.38, (_, f) => { const s = f * 7 | 0; if (s !== last) { last = s; for (let i = 0; i < N; i++) { const t = i / (N - 1), j = i && i < N - 1 ? R(.22) : 0, ww = w * (1 - t * .3); const x = a.x + dx * t - dy / L * j, y = a.y + dy * t + dx / L * j, z = a.z + (b.z - a.z) * t + .15; pos.set([x - dy / L * ww, y + dx / L * ww, z, x + dy / L * ww, y - dx / L * ww, z], i * 6); } g.attributes.position.needsUpdate = true; } m.material.opacity = (1 - f) * (s % 2 ? .6 : 1); }).then(() => { this.scene.remove(m); g.dispose(); m.material.dispose(); }); }
  async shoot(el, a, b, d = .3) { const E = EL[el], c1 = new THREE.Color(E.c), c2 = new THREE.Color(E.c2), [k, solid] = LOOK[el][0]; if (el === 'simsek') { this.bolt({ x: a.x, y: a.y, z: .4 }, { x: b.x, y: b.y, z: .3 }); return wait(.12); } const side = R(.7);
    await tween(d, (_, t) => { const e = t * t * (3 - 2 * t), dx = b.x - a.x, dy = b.y - a.y, h = Math.sin(t * Math.PI), p = { x: a.x + dx * e - dy * side * h * .35, y: a.y + dy * e + dx * side * h * .35, z: .35 + h * 1.1 }; for (let i = 0; i < 3; i++) this.em(i ? 'dot' : k, { x: p.x + R(.06), y: p.y + R(.06), z: p.z }, { l: .42, s: i ? .3 : .26, vx: R(.4), vy: R(.4), c: i % 2 ? c1 : c2, solid: !i && solid, gr: -.7, b: 2 }); }, 'lin'); }
  step(dt) { this.glow.step(dt); this.solid.step(dt); this.shake *= Math.exp(-6 * dt); for (const k in this.deb) { const D = this.deb[k]; let j = 0; for (const o of D.a) { o.a += dt; if (o.a > o.l) continue; o.v.z -= 7 * dt; o.p.addScaledVector(o.v, dt); if (o.p.z < .05) { o.p.z = .05; o.v.z *= -.4; o.v.x *= .7; o.v.y *= .7; } o.r.x += o.w * dt; o.r.y += o.w * dt * .7; const T = this.tmp; T.position.copy(o.p); T.rotation.copy(o.r); const s = o.s * Math.min(1, (o.l - o.a) * 4); T.scale.set(s, k === 'ice' || k === 'gem' ? s * 1.9 : s, s); T.updateMatrix(); D.m.setMatrixAt(j, T.matrix); D.a[j++] = o; } D.a.length = j; D.m.count = j; D.m.visible = j > 0; D.m.instanceMatrix.needsUpdate = true; } }
}
const WHITE = new THREE.Color('#fff');
