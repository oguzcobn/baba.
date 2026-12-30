// 3D kart: kalın metal çerçeve, arkada bg, önde ayrı katmanda karakter (ch), üstte rakamlar ve ad
import * as THREE from 'three';
import { BY, EL } from './cards.js';
import { META } from './meta.js';
import { tween, clock } from './fx.js';
export const T = { value: 0 }; // ortak zaman
export const F1 = 'Alegreya, Georgia, serif', F2 = '"Alegreya Sans", system-ui, sans-serif';
export const up = s => s.toLocaleUpperCase('tr');

// ───── dokular
const cache = new Map();
export const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Görsel açılamadı: ' + src)); const u = globalThis.UD_IMG?.[src]; if (u || !globalThis.UD_AL) { i.src = u || src; return; } // korumalı çerçevede görsel dokuya yazılabilsin diye blob olarak alınır
  UD_AL(src).then(b => { const l = URL.createObjectURL(b), f = i.onload; i.onload = () => { f(); URL.revokeObjectURL(l); }; i.src = l; }).catch(() => { i.src = src; }); });
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function ctex(c, o = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; return Object.assign(t, o); }
const blank = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return t; })();
// Telefon belleği için görseller küçültülerek yüklenir
export function load(src, maxH = 9999) { if (!cache.has(src)) { const e = { t: blank, p: null }; e.p = image(src).then(i => { const k = Math.min(1, maxH / i.height), c = canvas(Math.round(i.width * k), Math.round(i.height * k)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); e.t = ctex(c); return e.t; }).catch(err => { console.warn(err.message); return blank; }); cache.set(src, e); } return cache.get(src); }
export const loadCard = id => { const a = BY[id].art; return Promise.all([load(`img/bg/${a}.webp`, 420).p, load(`img/ch/${a}.webp`, 560).p]); };

// ───── geometri
export function rr(s, x, y, w, h, r) { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
export function merge(list) { const P = [], N = [], U = []; for (let g of list) { g = g.index ? g.toNonIndexed() : g; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return o; }
export function frameGeo(w, h, win, d, r, bev = .014, rivet = .02) { // win: [x, y, w, h]
  const s = rr(new THREE.Shape(), -w / 2 + bev, -h / 2 + bev, w - bev * 2, h - bev * 2, r); s.holes.push(rr(new THREE.Path(), win[0] - bev * .3, win[1] - bev * .3, win[2] + bev * .6, win[3] + bev * .6, .025));
  const g = new THREE.ExtrudeGeometry(s, { depth: d - bev * 2, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -d / 2 + bev); const L = [g];
  for (const a of [-1, 1]) for (const b of [-1, 1]) { // köşe plakaları ve perçinler
    const c = new THREE.Shape(), x = a * (w / 2 + .006), y = b * (h / 2 + .006), k = Math.min(w, h) * .2; const pts = [[x, y], [x - a * k, y], [x - a * k * .72, y - b * k * .3], [x - a * k * .3, y - b * k * .72], [x, y - b * k]]; if (a * b < 0) pts.reverse(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p));
    const q = new THREE.ExtrudeGeometry(c, { depth: d + .012, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }); q.translate(0, 0, -d / 2 - .006); L.push(q);
    if (rivet) { const v = new THREE.SphereGeometry(rivet, 8, 5); v.scale(1, 1, .6); v.translate(a * (w / 2 - rivet * 1.7), b * (h / 2 - rivet * 1.7), d / 2 + .012); L.push(v); } }
  return merge(L); }
export const CW = .8, CH = 1, WIN = [-.335, -.29, .67, .725], D = .08;
const G = { frame: frameGeo(CW, CH, WIN, D, .045), win: new THREE.PlaneGeometry(WIN[2], WIN[3]).translate(WIN[0] + WIN[2] / 2, WIN[1] + WIN[3] / 2, 0), ch: new THREE.PlaneGeometry(1, 1, 6, 6), back: new THREE.PlaneGeometry(.71, .905), ov: new THREE.PlaneGeometry(.96, 1.16), sh: new THREE.PlaneGeometry(1.35, 1.5), plate: new THREE.BoxGeometry(.7, .92, .02) };
{ const s = rr(new THREE.Shape(), WIN[0] - .004, WIN[1] - .004, WIN[2] + .008, WIN[3] + .008, .025); s.holes.push(rr(new THREE.Path(), WIN[0] + .012, WIN[1] + .012, WIN[2] - .024, WIN[3] - .024, .018)); G.strip = new THREE.ShapeGeometry(s, 4); }

// ───── çerçeve malzemeleri: demir, bakır, gümüş, bronz, altın, prizma
const scratch = (() => { let t; return () => { if (t) return t; const c = canvas(128, 128), x = c.getContext('2d'); x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 420; i++) { const v = 130 + Math.random() * 125 | 0; x.strokeStyle = `rgba(${v},${v},${v},.35)`; x.beginPath(); const a = Math.random() * 128, b = Math.random() * 128; x.moveTo(a, b); x.lineTo(a + 6 + Math.random() * 26, b + (Math.random() - .5) * 5); x.stroke(); } t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); return t; }; })();
const M = {};
export function metal(k) { if (M[k]) return M[k]; const S = { 1: ['#50555e', .5], 2: ['#94502b', .44], 3: ['#aeb7c4', .32], 4: ['#77491f', .4], 5: ['#c18a28', .3], 6: ['#4a4264', .2], pirinc: ['#8f6730', .4], koyu: ['#262a33', .5], celik: ['#3b414d', .42] }[k]; const o = { color: S[0], roughness: S[1], metalness: .82, roughnessMap: scratch(), bumpMap: scratch(), bumpScale: 1.6 };
  return M[k] = k === 6 ? new THREE.MeshPhysicalMaterial({ ...o, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [260, 520] }) : new THREE.MeshStandardMaterial(o); }

// ───── gölgelendiriciler
const TILT = 'vec2 tiltOf(){vec3 c=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;return clamp(c.xy/max(abs(c.z),.4),-.7,.7);}';
export const bgMat = () => new THREE.ShaderMaterial({ uniforms: { t: { value: blank }, r: { value: new THREE.Vector4(0, 0, 1, 1) }, e: { value: new THREE.Color('#fff') }, holo: { value: 0 }, fz: { value: 0 }, fl: { value: 0 }, T },
  vertexShader: `varying vec2 p;varying vec2 tl;varying vec2 w;uniform vec4 r;${TILT}void main(){tl=tiltOf();w=uv;p=(position.xy-r.xy)/r.zw;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 p;varying vec2 tl;varying vec2 w;uniform sampler2D t;uniform vec3 e;uniform float holo,fz,fl,T;void main(){vec3 c=texture2D(t,clamp(p-tl*.045,vec2(.028,.022),vec2(.972,.935))).rgb;
   vec2 d=min(w,1.-w);float v=smoothstep(0.,.1,min(d.x*.92,d.y));c*=mix(.12,1.,v);
   if(holo>0.){float b=w.x*1.3+w.y*1.7+tl.x*3.+tl.y*2.5+T*.07;vec3 h=.5+.5*cos(6.283*(b+vec3(0.,.33,.67)));float s=smoothstep(.55,1.,sin((w.x-w.y)*9.+tl.x*9.+T*.6)*.5+.5);c+=h*(.04+.15*s)*holo;}
   c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.55,.85,1.25)+vec3(.04,.1,.18),fz*.7);c+=e*fl;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
export const chMat = (o = {}) => new THREE.ShaderMaterial({ uniforms: { t: { value: blank }, cut: { value: 1 }, br: { value: 1 }, fz: { value: 0 }, fl: { value: 0 }, al: { value: 1 }, sd: { value: Math.random() * 9 }, e: { value: new THREE.Color('#fff') }, T }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o,
  vertexShader: `varying vec2 u;varying vec2 c;uniform float T,sd,br,fz;${TILT}void main(){u=uv;vec3 p=position;float h=uv.y,b=sin(T*1.7+sd)*br*(1.-fz);p.y+=h*h*.013*b;p.x+=h*h*.008*sin(T*1.1+sd*2.)*br*(1.-fz);p.x*=1.+.008*b*sin(h*3.1);vec2 q=uv-.5;p.z+=.06*(1.-dot(q,q)*2.6);p.xy+=tiltOf()*.02;vec4 k=vec4(p,1.);c=(CM*k).xy;gl_Position=projectionMatrix*modelViewMatrix*k;}`.replace('uniform float T', 'uniform mat4 CM;uniform float T'),
  fragmentShader: `varying vec2 u;varying vec2 c;uniform sampler2D t;uniform float cut,fz,fl,al;uniform vec3 e;void main(){vec4 q=texture2D(t,u);float a=smoothstep(0.,.03,u.x)*smoothstep(0.,.03,1.-u.x)*smoothstep(0.,.035,1.-u.y);
   float m=smoothstep(.47,.435,abs(c.x))*smoothstep(-.292,-.272,c.y)*smoothstep(.6,.565,c.y);a*=mix(1.,m,cut);vec3 k=mix(q.rgb,(dot(q.rgb,vec3(.33))*vec3(.6,.95,1.35)+vec3(.05,.13,.22)*q.a),fz*.75);k+=e*fl*q.a;gl_FragColor=vec4(k,q.a)*a*al;if(gl_FragColor.a<.003)discard;\n#include <colorspace_fragment>\n}` });
let shT, backT, iceT;
export function setBack(t) { const c = canvas(400, 518); c.getContext('2d').drawImage(t.image, t.image.width * .125, t.image.height * .115, t.image.width * .75, t.image.height * .77, 0, 0, 400, 518); backT = new THREE.MeshBasicMaterial({ map: ctex(c, { premultiplyAlpha: false }) }); }
function shadowMat() { if (shT) return shT; const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 8, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return shT = new THREE.MeshBasicMaterial({ map: ctex(c, { premultiplyAlpha: false }), transparent: true, depthWrite: false }); }
export function iceMat() { if (iceT) return iceT; const c = canvas(256, 320), x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 256, 320); g.addColorStop(0, 'rgba(225,246,255,.55)'); g.addColorStop(.5, 'rgba(140,205,255,.16)'); g.addColorStop(1, 'rgba(215,242,255,.55)'); x.fillStyle = g; x.fillRect(0, 0, 256, 320); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineCap = 'round';
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; const br = (a, b, an, l, w) => { if (l < 8) return; const X = a + Math.cos(an) * l, Y = b + Math.sin(an) * l; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(X, Y); x.stroke(); br(X, Y, an + (R() - .5) * .9, l * .74, w * .8); if (R() < .75) br(X, Y, an + (R() < .5 ? 1 : -1) * (.6 + R() * .5), l * .55, w * .6); };
  [[0, 0, .8], [256, 0, 2.3], [0, 320, -.8], [256, 320, -2.3], [128, 0, 1.6], [0, 170, 0], [256, 150, 3.1]].forEach(p => br(p[0], p[1], p[2], 44, 4)); return iceT = new THREE.MeshBasicMaterial({ map: ctex(c, { premultiplyAlpha: false }), transparent: true, depthWrite: false }); }

// ───── kart yüzündeki yazılar
const OW = 336, OH = 406, K = 350; // .96x1.16 birim
export const X = (cx, cy) => [(cx + .48) * K, (.58 - cy) * K];
export function outlined(x, s, px, py, size, col, font = F1, w = .2) { x.font = `800 ${size}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'miter'; x.miterLimit = 2; x.shadowColor = 'rgba(0,0,0,.95)'; x.shadowBlur = size * .22; x.lineWidth = size * w * .42; x.strokeStyle = 'rgba(4,5,9,.95)'; x.strokeText(s, px, py + size * .335); x.shadowBlur = 0; x.shadowColor = 'transparent'; x.fillStyle = col; x.fillText(s, px, py + size * .335); }
// köşeleri kesik levha
export function chamfer(x, a, b, w, h, k) { x.beginPath(); [[a + k, b], [a + w - k, b], [a + w, b + k], [a + w, b + h - k], [a + w - k, b + h], [a + k, b + h], [a, b + h - k], [a, b + k]].forEach(p => x.lineTo(...p)); x.closePath(); }
export function fit(x, s, w, size, font, min = 6) { do { x.font = `800 ${size}px ${font}`; if (x.measureText(s).width <= w) break; size -= .5; } while (size > min); return size; }
function face(c, x, v) { const d = BY[v.id], E = EL[d.el]; x.clearRect(0, 0, OW, OH);
  if (v.min) { // masada: yalnız büyük güç rozeti
    if (v.pw == null) return; const [a, b] = X(0, -.355), w = .27 * K, h = .155 * K, up_ = v.pw > d.pw, dn = v.pw < d.pw, g = x.createLinearGradient(0, b - h, 0, b + h); g.addColorStop(0, up_ ? '#1f7a3c' : dn ? '#6a1119' : v.own ? '#6e1a1c' : '#173a75'); g.addColorStop(1, up_ ? '#06281a' : dn ? '#1f0306' : v.own ? '#1c0508' : '#050d20'); x.beginPath(); [[-1, 0], [-.72, -1], [.72, -1], [1, 0], [.72, 1], [-.72, 1]].forEach(p => x.lineTo(a + p[0] * w, b + p[1] * h)); x.closePath(); x.fillStyle = g; x.fill(); x.lineWidth = 5; x.strokeStyle = '#c79a52'; x.stroke(); const s = String(v.pw).replace('-', '−'); outlined(x, s, a, b - 1, s.length > 3 ? 72 : 88, up_ ? '#8dff9f' : dn ? '#ff8f7c' : '#fff6e2', F1, .14); return; }
  // ad levhası
  const [px, py] = X(0, -.385), pw = .69 * K, ph = .135 * K; const g = x.createLinearGradient(0, py - ph / 2, 0, py + ph / 2); g.addColorStop(0, '#07080c'); g.addColorStop(1, '#191c25'); x.fillStyle = g; chamfer(x, px - pw / 2, py - ph / 2, pw, ph, 10); x.fill(); x.strokeStyle = '#7d6236'; x.lineWidth = 2; x.stroke(); x.fillStyle = E.c; x.fillRect(px - pw * .3, py + ph / 2 - 3, pw * .6, 3);
  outlined(x, d.name, px, py, fit(x, d.name, pw - 14, 39, F1, 20), '#e9dfc9', F1, .12);
  if (!d.token) { const [a, b] = X(-.285, .405), r = .137 * K; const q = x.createRadialGradient(a - r * .3, b - r * .4, r * .1, a, b, r); q.addColorStop(0, '#3c6fb0'); q.addColorStop(.55, '#143262'); q.addColorStop(1, '#050d20'); x.fillStyle = q; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(a + Math.sin(i * Math.PI / 3) * r, b - Math.cos(i * Math.PI / 3) * r); x.closePath(); x.fill(); x.strokeStyle = '#b08a4c'; x.lineWidth = 4; x.stroke(); const cs = v.cost ?? d.cost; outlined(x, String(cs), a, b, 64, cs > d.cost ? '#ff8d7a' : cs < d.cost ? '#8dffa0' : '#dcecff'); }
  if (v.pw != null) { const [a, b] = v.dar ? X(-.285, .135) : X(.265, .405), r = .15 * K, w = r * 1.12; const q = x.createLinearGradient(0, b - r, 0, b + r); const [c0, c1, c2] = v.pw > d.pw ? ['#1f7a3c', '#06281a', '#8dff9f'] : v.pw < d.pw ? ['#5a1018', '#1c0306', '#ff8271'] : ['#7d1f1f', '#22060a', '#f6ece0']; q.addColorStop(0, c0); q.addColorStop(1, c1); x.fillStyle = q; x.beginPath(); x.moveTo(a - w, b - r * .82); x.lineTo(a, b - r * 1.02); x.lineTo(a + w, b - r * .82); x.lineTo(a + w * .96, b + r * .3); x.lineTo(a, b + r * 1.12); x.lineTo(a - w * .96, b + r * .3); x.closePath(); x.fill(); x.strokeStyle = '#b08a4c'; x.lineWidth = 4; x.stroke(); const s = String(v.pw).replace('-', '−'); outlined(x, s, a, b - 1, s.length > 2 ? 55 : 64, c2); } }

// ───── kart
let uid = 0;
export class CardView {
  constructor(parent, c) { // c yoksa yalnız kart arkası
    this.parent = parent; this.k = ++uid; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); parent.add(this.root); this.p = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }; this.sw = 1; this.seed = Math.random() * 9; this.pop = 0; this.fz = 0; this.fl = 0; this.shk = 0; this.shadow = new THREE.Mesh(G.sh, shadowMat()); this.shadow.position.set(.03, -.05, -.09); this.root.add(this.shadow); this.meshes = [];
    this.frame = new THREE.Mesh(G.frame, metal('koyu')); this.body.add(this.frame); const pl = new THREE.Mesh(G.plate, metal('koyu')); pl.position.z = -.022; this.body.add(pl); const b = new THREE.Mesh(G.back, backT); b.rotation.y = Math.PI; b.position.z = -.0425; this.body.add(b); this.backMesh = b; this.plate = pl; if (c) this.set(c); this.order(10); this.apply(); }
  set(c) { this.u = c.u; this.id = c.id; this.own = c.own; const d = BY[c.id], m = META[d.art] || [1.022, .5, .1], E = EL[d.el]; this.d = d; this.pw = d.pw; const star = d.token ? 1 : d.cost; this.frame.material = metal(star);
    // kadraj: üst %8, alt %3, yan %3,5 kırpılır → eski kart ikonlarının kalıntıları pencerenin dışında kalır
    const H = WIN[3] / .885, W = H * m[0], hw = WIN[2] / 2, pad = .035 * W; let x0 = -m[1] * W; x0 = Math.min(x0, -hw - pad); x0 = Math.max(x0, hw + pad - W); if (W < WIN[2] + 2 * pad) x0 = -W / 2; const y0 = WIN[1] - .032 * H;
    this.bg = new THREE.Mesh(G.win, bgMat()); this.bg.position.z = -.008; this.bg.material.uniforms.r.value.set(x0, y0, W, H); this.bg.material.uniforms.holo.value = star === 6 ? 1 : 0; this.bg.material.uniforms.e.value.set(E.c); this.body.add(this.bg);
    const top = m[2] > .5 ? .05 : m[2], yt = y0 + H * (1 - top), k = top < .03 ? 1 : Math.min(1.24, Math.max(1, (.565 - WIN[1]) / (yt - WIN[1]))); this.chHome = { x: x0 + W / 2 + (m[1] - .5) * W * (1 - k), y: WIN[1] + (y0 + H / 2 - WIN[1]) * k, w: W * k, h: H * k, cx: x0 + m[1] * W };
    this.ch = new THREE.Mesh(G.ch, chMat()); this.ch.material.uniforms.CM = { value: new THREE.Matrix4() }; this.ch.material.uniforms.e.value.set(E.c); this.body.add(this.ch);
    if (star >= 4) { this.strip = new THREE.Mesh(G.strip, new THREE.MeshBasicMaterial({ color: new THREE.Color(star === 5 ? '#d8a24a' : E.c).multiplyScalar(star === 4 ? 1.15 : .95) })); this.strip.position.z = .012; this.body.add(this.strip); }
    this.cv = canvas(OW, OH); this.tx = ctex(this.cv); this.ov = new THREE.Mesh(G.ov, new THREE.MeshBasicMaterial({ map: this.tx, transparent: true, depthWrite: false, premultipliedAlpha: true })); this.ov.position.z = .1; this.body.add(this.ov);
    const B = load(`img/bg/${d.art}.webp`, 420), C = load(`img/ch/${d.art}.webp`, 560); this.ready = Promise.all([B.p, C.p]).then(([b, c]) => { if (this.dead) return; this.bg.material.uniforms.t.value = b; this.ch.material.uniforms.t.value = c; }); this.draw(); }
  draw() { face(this.cv, this.cv.getContext('2d'), this); this.tx.needsUpdate = true; }
  power(v) { if (v === this.pw) return; this.pw = v; this.draw(); const m = this.ov; tween(.3, (_, k) => { const s = 1 + Math.sin(k * Math.PI) * .22; m.scale.setScalar(s); }); }
  compact(on) { if (!!this.dar === on) return; this.dar = on; this.draw(); } // elde sıkışınca güç, bedelin altına iner
  mini(on) { if (!!this.min === on) return; this.min = on; this.draw(); }
  setCost(v) { if (v === this.cost) return; this.cost = v; this.draw(); }
  order(n) { this.n = n; this.shadow.renderOrder = n - 1; if (this.bg) this.bg.renderOrder = n; if (this.ch) { this.ch.renderOrder = n + 1; this.ov.renderOrder = n + 3; } if (this.ice) this.ice.renderOrder = n + 2; }
  freeze(on) { if (on && !this.ice) { this.ice = new THREE.Mesh(G.win, iceMat()); this.ice.position.z = .092; this.body.add(this.ice); this.order(this.n); } tween(.5, e => { this.fz = on ? e : 1 - e; }); }
  apply() { const p = this.p, r = this.root, t = T.value + this.seed, s = this.sw; r.position.set(p.x + (this.shk ? (Math.random() - .5) * this.shk : 0), p.y, p.z); r.scale.setScalar(p.s); r.rotation.set(p.rx, 0, p.rz); this.body.rotation.set(Math.sin(t * .9) * .035 * s + (this.tx_ || 0), p.ry + Math.sin(t * .7 + 1) * .06 * s + (this.ty_ || 0), 0); this.shadow.material = shadowMat(); this.shadow.position.set(.03 + p.z * .05, -.05 - p.z * .08, -.09 - Math.max(0, p.z - .1) * .5 / p.s);
    if (this.ch) { const h = this.chHome, k = 1 + this.pop * .55; this.ch.scale.set(h.w * k, h.h * k, 1); this.ch.position.set(h.x + (h.x - h.cx) * (k - 1), WIN[1] + (h.y - WIN[1]) * k + this.pop * .05, .045 + this.pop * .7); this.ch.updateMatrix(); const u = this.ch.material.uniforms; u.CM.value.copy(this.ch.matrix); u.cut.value = 1 - Math.min(1, this.pop * 6); u.fz.value = this.bg.material.uniforms.fz.value = this.fz; u.fl.value = this.fl; this.bg.material.uniforms.fl.value = this.fl * .6; }
    // görünmeyen yüzü çizdirme
    const f = Math.cos(this.body.rotation.y) > 0; this.backMesh.visible = !f; if (this.ch) { this.bg.visible = this.ch.visible = this.ov.visible = f; this.plate.visible = !f; if (this.strip) this.strip.visible = f; if (this.ice) { this.ice.visible = f && this.fz > .02; } } }
  to(q, d = .35, e = 'out') { const a = { ...this.p }, id = this.tw = (this.tw || 0) + 1; return tween(d, v => { if (this.tw !== id || this.dead) return; for (const k in q) this.p[k] = a[k] + (q[k] - a[k]) * v; }, e); }
  flash(v = 1, d = .4) { tween(d, (_, k) => { this.fl = v * (1 - k); }); }
  popOut(a = 1, d = .7) { return tween(d, (_, k) => { this.pop = a * (k < .3 ? 1 - (1 - k / .3) ** 3 : (1 - (k - .3) / .7) ** 2); }).then(() => { this.pop = 0; }); }
  shakeIt(a = .07, d = .3) { tween(d, (_, k) => { this.shk = a * (1 - k); }).then(() => { this.shk = 0; }); }
  pos(z = .3) { return new THREE.Vector3(this.p.x, this.p.y, this.p.z + z); }
  remove() { if (this.dead) return; this.dead = true; this.parent.remove(this.root); if (this.ch) { this.ch.material.dispose(); this.bg.material.dispose(); this.ov.material.dispose(); this.tx.dispose(); this.strip?.material.dispose(); } }
}
// ───── kırılma: kart yüzü üçgen parçalara ayrılıp savrulur
export function shatter(scene, v, d = 1.05) { const nx = 4, ny = 5, P = [], C = [], R = [], pts = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pts.push([-CW / 2 + CW * (i / nx + (i && i < nx ? (Math.random() - .5) * .16 : 0)), -CH / 2 + CH * (j / ny + (j && j < ny ? (Math.random() - .5) * .13 : 0))]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = pts[j * (nx + 1) + i], b = pts[j * (nx + 1) + i + 1], c = pts[(j + 1) * (nx + 1) + i], e = pts[(j + 1) * (nx + 1) + i + 1]; for (const t of Math.random() < .5 ? [[a, b, c], [b, e, c]] : [[a, b, e], [a, e, c]]) { const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3, r = [Math.random(), Math.random(), Math.random()]; for (const p of t) { P.push(p[0], p[1], 0); C.push(cx, cy, 0); R.push(...r); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('ce', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('rn', new THREE.Float32BufferAttribute(R, 3)); const bu = v.bg.material.uniforms, h = v.chHome;
  const m = shardMat(bu, v, h);
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.position.copy(v.root.position); o.rotation.copy(v.root.rotation); o.scale.copy(v.root.scale); o.position.z += .1; o.renderOrder = 890; scene.add(o); tween(d, (_, k) => { m.uniforms.f.value = k; }).then(() => { scene.remove(o); g.dispose(); m.dispose(); }); }
export const shardMat = (bu, v, h) => new THREE.ShaderMaterial({ side: 2, transparent: true, depthWrite: false, uniforms: { t: bu.t, c: v.ch.material.uniforms.t, r: bu.r, q: { value: new THREE.Vector4(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h) }, f: { value: 0 }, m: { value: v.frame.material.color }, fz: { value: v.fz } },
    vertexShader: 'attribute vec3 ce;attribute vec3 rn;uniform float f;varying vec2 p;varying float l;mat3 rot(vec3 a,float t){a=normalize(a);float s=sin(t),c=cos(t),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y-a.z*s,o*a.z*a.x+a.y*s,o*a.x*a.y+a.z*s,o*a.y*a.y+c,o*a.y*a.z-a.x*s,o*a.z*a.x-a.y*s,o*a.y*a.z+a.x*s,o*a.z*a.z+c);}void main(){p=position.xy;vec3 v=vec3(ce.xy*(2.2+rn.x*2.)+(rn.yz-.5)*1.1,.7+rn.x*2.4);mat3 R=rot(rn-.5,f*(4.+rn.y*9.));vec3 q=R*(position-ce)*(1.-f*f*.6)+ce+v*f*(1.6-f*.6);q.y-=2.6*f*f;l=.75+.6*abs((R*vec3(0.,0.,1.)).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}',
    fragmentShader: 'varying vec2 p;varying float l;uniform sampler2D t,c;uniform vec4 r,q;uniform float f,fz;uniform vec3 m;void main(){vec3 k=m*.8;if(abs(p.x)<.335&&p.y>-.29&&p.y<.435){k=texture2D(t,(p-r.xy)/r.zw).rgb;vec4 h=texture2D(c,(p-q.xy)/q.zw);k=h.rgb+k*(1.-h.a);k=mix(k,k*vec3(.6,.9,1.3)+.1,fz);}gl_FragColor=vec4(k*l,1.-smoothstep(.6,1.,f));\n#include <colorspace_fragment>\n}' });

// ───── büyütülmüş orijinal kart (2:3)
export class BigCard {
  constructor(id) { this.g = new THREE.Group(); this.id = id; const d = BY[id], w = 2 / 3, s = rr(new THREE.Shape(), -w / 2 + .008, -.492, w - .016, .984, .02), e = new THREE.ExtrudeGeometry(s, { depth: .022, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 4 }); e.translate(0, 0, -.011); this.geo = e; this.g.add(new THREE.Mesh(e, metal(d.cost || 1))); const pg = new THREE.PlaneGeometry(w - .004, .996); this.pg = pg;
    this.m = new THREE.ShaderMaterial({ uniforms: { t: { value: blank }, holo: { value: d.cost >= 5 ? 1 : .35 }, T }, vertexShader: `varying vec2 u;varying vec2 tl;${TILT}void main(){u=uv;tl=tiltOf();gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: 'varying vec2 u;varying vec2 tl;uniform sampler2D t;uniform float holo,T;void main(){vec3 c=texture2D(t,u).rgb;float b=u.x*1.1+u.y*1.5+tl.x*2.6+tl.y*2.;vec3 h=.5+.5*cos(6.283*(b+vec3(0.,.33,.67)));float s=pow(max(0.,1.-abs(u.x+u.y*.5-.75-tl.x*1.6-tl.y)*2.2),3.);c+=(h*.5+.5)*s*.12+h*.05*holo*(.4+s);vec2 k=max(abs(u-.5)*vec2(.6667,1.)-vec2(.3333-.032,.5-.032),0.);c=mix(c,vec3(.035,.02,.012),smoothstep(.029,.034,length(k)));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' });
    const f = new THREE.Mesh(pg, this.m); f.position.z = .0195; this.g.add(f); const b = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: load('img/back.webp').t })); b.rotation.y = Math.PI; b.position.z = -.0195; this.g.add(b); const a = d.art; load(`img/full/${a}s.webp`).p.then(t => { if (this.m.uniforms.t.value === blank) this.m.uniforms.t.value = t; }); this.ready = image(`img/full/${a}.webp`).then(i => { const c = canvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); this.full = ctex(c, { premultiplyAlpha: false }); this.m.uniforms.t.value = this.full; }).catch(() => {}); }
  dispose() { this.full?.dispose(); this.m.dispose(); this.geo.dispose(); this.pg.dispose(); }
}
