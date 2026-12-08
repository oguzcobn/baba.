// İnsan karakter: prosedürel dokulu low-poly gövde, yürüme/koşma/vuruş/düşme animasyonları
import * as THREE from 'three';
import * as T from '../engine/textures.js?v=76';
import { buildWeapon } from './weapons3d.js?v=76';

const SKINS = ['#f1c9a5', '#e0ac85', '#c68e64', '#8d5a3b', '#f6d7bf', '#b97c55'];
const HAIRS = ['#2b1d14', '#4a3020', '#7a5a35', '#c9a36a', '#1a1a1a', '#8a3b1f', '#5a5a5a'];
const SHIRTS = ['#c94f4f', '#4f7fc9', '#e8e2d0', '#4f9a6a', '#d9a03a', '#7a5ac9', '#2f2f35', '#c97a9a', '#5a8a9a', '#a85f3a'];
const PANTS = ['#2f3e5a', '#3a3a3a', '#5a4a3a', '#6a6f75', '#23324d'];
export const LOOKS = { SKINS, HAIRS, SHIRTS, PANTS };

const geoCache = {};
function G(k, f) { return geoCache[k] || (geoCache[k] = f()); }

const XRAY = new Map();
export function xrayMat(color) { if (!XRAY.has(color)) XRAY.set(color, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthTest: true, depthWrite: false, depthFunc: THREE.GreaterDepth, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 })); return XRAY.get(color); }
export class Ped {
  constructor(game, o = {}) {
    this.game = game; this.x = o.x || 0; this.z = o.z || 0; this.a = o.a || 0; this.y = 0;
    this.vx = 0; this.vz = 0; this.radius = 0.42;
    this.hp = o.hp ?? 100; this.maxHp = this.hp; this.role = o.role || 'civ'; // civ, police, gang, story, player
    this.name = o.name || null; this.female = !!o.female; this.isPlayer = !!o.isPlayer;
    this.state = 'walk'; this.stateT = 0; this.anim = 0; this.speed = 0;
    this.weapon = o.weapon || 'fists'; this.attackT = -1; this.attackPhase = null; this.hitDone = false;
    this.vehicle = null; this.dead = false; this.down = false; this.downT = 0; this.fly = null;
    this.persistent = !!o.persistent; this.invuln = !!o.invuln; this.nonLethal = !!o.nonLethal;
    this.bubble = null; this.bubbleT = 0; this.target = null; this.fear = 0; this.aggro = o.aggro || 0;
    this.look = o.look || {
      skin: SKINS[(Math.random() * SKINS.length) | 0], hair: HAIRS[(Math.random() * HAIRS.length) | 0],
      shirt: SHIRTS[(Math.random() * SHIRTS.length) | 0], pants: PANTS[(Math.random() * PANTS.length) | 0],
      shirtKind: ['shirt', 'stripes', 'hoodie', 'jacket'][(Math.random() * 4) | 0], beard: !this.female && Math.random() < 0.2,
    };
    if (this.role === 'police' && !o.look) this.look = { ...this.look, shirt: '#2b3a5c', pants: '#1f2a40', shirtKind: 'police', police: true, beard: false };
    this.scale = (o.scale || (this.female ? 0.94 : 1)) * 1.18;
    this.build(); game.scene.add(this.mesh);
  }
  build() {
    const L = this.look; const g = new THREE.Group(); this.mesh = g; const s = this.scale;
    const skin = new THREE.MeshLambertMaterial({ color: L.skin });
    const shirt = new THREE.MeshLambertMaterial({ map: T.clothTex(L.shirt, L.shirtKind) });
    const pants = new THREE.MeshLambertMaterial({ map: T.clothTex(L.pants, 'jeans') });
    const shoes = new THREE.MeshLambertMaterial({ color: 0x1e1a18 });
    const hairM = new THREE.MeshLambertMaterial({ map: T.hairTopTex(L.hair) });
    const face = new THREE.MeshLambertMaterial({ map: T.faceTex(L.skin, L.hair, { female: this.female, beard: L.beard, police: L.police, angry: this.role === 'gang' }) });
    for (const m of [skin, shirt, pants, face, hairM]) { m.emissive = new THREE.Color(m.color).multiplyScalar(0.0); m.emissiveMap = m.map || null; m.emissive.setRGB(0.16, 0.16, 0.16); }
    if (!skin.map) skin.emissive.copy(new THREE.Color(L.skin)).multiplyScalar(0.16);
    this.mats = { skin, shirt, pants };
    const root = new THREE.Group(); root.scale.setScalar(s); g.add(root); this.root = root;
    const hips = new THREE.Group(); hips.position.y = 0.92; root.add(hips); this.hips = hips;
    // ANATOMİK MODEL: uzuvlar döndürme yüzeyi (lathe) ile — profil yarıçap eğrisi r(y) kas hatlarını verir; diz ve dirsek eklemli
    const lathe = (key, prof, seg = 10) => G(key, () => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg));
    const fem = this.female, bulk = this.bulk = 0.92 + Math.random() * 0.24;
    // pelvis / şort bölgesi
    const pelvis = new THREE.Mesh(lathe('pelvis' + fem, fem ? [[0.001, -0.14], [0.15, -0.13], [0.2, -0.04], [0.19, 0.06], [0.16, 0.12], [0.001, 0.12]] : [[0.001, -0.12], [0.14, -0.11], [0.175, -0.03], [0.17, 0.06], [0.155, 0.12], [0.001, 0.12]], 12), pants); pelvis.scale.set(bulk, 1, 0.72); pelvis.castShadow = true; hips.add(pelvis);
    // bacaklar: uyluk → diz → baldır → ayakkabı
    const thighG = lathe('thigh', [[0.001, 0.02], [0.085, 0.0], [0.098, -0.08], [0.09, -0.25], [0.072, -0.42], [0.06, -0.46], [0.001, -0.47]]);
    const shinG = lathe('shin', [[0.001, 0.01], [0.062, 0.0], [0.07, -0.1], [0.06, -0.24], [0.045, -0.4], [0.04, -0.43], [0.001, -0.44]]);
    const shoeG = G('shoe2', () => { const b = new THREE.SphereGeometry(0.1, 10, 6); b.scale(0.62, 0.45, 1.35); b.translate(0, -0.45, 0.06); return b; });
    this.knees = [];
    this.legs = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * 0.1 * (fem ? 1.08 : 1), -0.02, 0); const th = new THREE.Mesh(thighG, pants); th.castShadow = true; th.scale.set(bulk, 1, bulk); p.add(th);
      const kn = new THREE.Group(); kn.position.y = -0.45; p.add(kn); const sh = new THREE.Mesh(shinG, pants); sh.castShadow = true; kn.add(sh, new THREE.Mesh(shoeG, shoes)); this.knees.push(kn); hips.add(p); return p; });
    // gövde: bel → göğüs → omuz (eliptik kesit)
    const torsoG = lathe('torso' + fem, fem ? [[0.001, 0.0], [0.15, 0.0], [0.145, 0.12], [0.135, 0.22], [0.175, 0.38], [0.17, 0.48], [0.19, 0.55], [0.12, 0.62], [0.06, 0.64], [0.001, 0.65]]
                                             : [[0.001, 0.0], [0.16, 0.0], [0.165, 0.14], [0.18, 0.3], [0.205, 0.44], [0.215, 0.53], [0.17, 0.6], [0.07, 0.65], [0.001, 0.66]], 14);
    const torso = new THREE.Group(); hips.add(torso); this.torso = torso;
    const tm = new THREE.Mesh(torsoG, shirt); tm.scale.set(1.12 * bulk, 1, 0.66 * bulk); tm.castShadow = true; torso.add(tm);
    if (fem) { const skirt = new THREE.Mesh(lathe('skirt2', [[0.001, 0.02], [0.18, 0.02], [0.22, -0.12], [0.27, -0.34], [0.001, -0.34]], 14), pants); skirt.scale.set(1, 1, 0.8); torso.add(skirt); }
    // boyun
    const neck = new THREE.Mesh(lathe('neck', [[0.001, 0.6], [0.055, 0.6], [0.052, 0.72], [0.001, 0.72]], 8), skin); torso.add(neck);
    // kollar: omuz → üst kol → dirsek → ön kol → el
    const uArmG = lathe('uarm', [[0.001, 0.04], [0.06, 0.03], [0.068, -0.05], [0.058, -0.2], [0.048, -0.3], [0.001, -0.31]]);
    const fArmG = lathe('farm', [[0.001, 0.01], [0.048, 0.0], [0.052, -0.08], [0.04, -0.24], [0.034, -0.27], [0.001, -0.28]]);
    const handG = G('hand2', () => { const b = new THREE.SphereGeometry(0.05, 8, 6); b.scale(0.8, 1.25, 0.6); b.translate(0, -0.31, 0); return b; });
    this.elbows = [];
    this.arms = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * (fem ? 0.22 : 0.255) * (0.55 + bulk * 0.45), 0.55, 0); const ua = new THREE.Mesh(uArmG, shirt); ua.castShadow = true; ua.scale.set(bulk, 1, bulk); p.add(ua);
      const el = new THREE.Group(); el.position.y = -0.3; p.add(el); const fa = new THREE.Mesh(fArmG, L.shirtKind === 'tshirt' || L.shirtKind === 'stripes' ? skin : shirt); fa.castShadow = true; el.add(fa, new THREE.Mesh(handG, skin)); this.elbows.push(el); torso.add(p); return p; });
    // kafa: elipsoid kafatası + yüz dokusu yaması + saç kubbesi + kulaklar
    const head = new THREE.Group(); head.position.y = 0.68; torso.add(head); this.head = head;
    const skull = new THREE.Mesh(G('skull', () => { const b = new THREE.SphereGeometry(0.118, 16, 12); b.scale(0.94, 1.12, 1.04); b.translate(0, 0.17, 0); return b; }), skin); skull.castShadow = true; head.add(skull);
    const faceP = new THREE.Mesh(G('facep', () => { const b = new THREE.SphereGeometry(0.1195, 14, 10, Math.PI / 2 - 0.95, 1.9, 0.62, 1.5); b.scale(0.94, 1.12, 1.04); b.translate(0, 0.17, 0.002); return b; }), face); head.add(faceP);
    const jaw = new THREE.Mesh(G('jaw', () => { const b = new THREE.SphereGeometry(0.09, 10, 8); b.scale(1, 0.7, 1); b.translate(0, 0.08, 0.02); return b; }), skin); head.add(jaw);
    for (const sx of [-1, 1]) { const ear = new THREE.Mesh(G('ear', () => { const b = new THREE.SphereGeometry(0.03, 6, 5); b.scale(0.45, 1, 0.8); return b; }), skin); ear.position.set(sx * 0.112, 0.17, -0.005); head.add(ear); }
    const hairCap = new THREE.Mesh(G('hcap2' + fem, () => { const b = new THREE.SphereGeometry(0.127, 16, 10, 0, Math.PI * 2, 0, fem ? 1.75 : 1.32); b.scale(0.96, 1.12, 1.08); b.rotateX(-0.28); b.translate(0, 0.18, -0.008); return b; }), hairM); head.add(hairCap);
    if (fem) { const back = new THREE.Mesh(G('hback2', () => { const b = new THREE.CapsuleGeometry(0.1, 0.22, 4, 10); b.scale(1.05, 1, 0.55); b.translate(0, 0.05, -0.07); return b; }), hairM); head.add(back); }
    if (L.police) { const cap = new THREE.Mesh(G('pcap2', () => new THREE.CylinderGeometry(0.13, 0.125, 0.08, 14)), new THREE.MeshLambertMaterial({ color: 0x1b2a4a })); cap.position.y = 0.32; head.add(cap); const brim = new THREE.Mesh(G('brim2', () => new THREE.BoxGeometry(0.2, 0.02, 0.1)), new THREE.MeshLambertMaterial({ color: 0x111111 })); brim.position.set(0, 0.29, 0.13); head.add(brim); }
    // silah tutucu (sağ el)
    this.hand = new THREE.Group(); this.hand.position.set(0, -0.32, 0.04); this.elbows[0].add(this.hand);
    this.setWeaponMesh(this.weapon);
    // yumuşak gölge
    const sh = new THREE.Mesh(G('pshadow', () => { const p = new THREE.PlaneGeometry(1.1, 1.1); p.rotateX(-Math.PI / 2); return p; }), Ped.shadowMat || (Ped.shadowMat = new THREE.MeshBasicMaterial({ map: T.softDotTex(), color: 0, transparent: true, opacity: 0.35, depthWrite: false })));
    sh.position.y = 0.05; sh.renderOrder = 1; g.add(sh); this.shadow = sh;
    // seçim halkası (görev karakterleri)
    this.sync();
  }
  setWeaponMesh(w) {
    this.weapon = w; this.hand.clear(); this.weaponMesh = null; this.reloadT = 0;
    if (w === 'fists') return;
    const g = buildWeapon(w); this.hand.add(g); this.weaponMesh = g;
    // kabza avuçta: model hafif aşağı/ileri; uzun silahlar dipçik omza gelecek şekilde geri
    g.position.set(0, -0.04, g.userData.long ? -0.08 : 0.0); g.userData.base = g.position.clone();
  }
  get alive() { return !this.dead; }
  get canAct() { return !this.dead && !this.down && !this.fly && !this.vehicle; }

  move(dx, dz, speed, dt, face = true) {
    const L = Math.hypot(dx, dz);
    // ivmeli hareket: ani başla/dur yerine kısa hızlanma-yavaşlama; keskin dönüşte yavaşla (ayak kayması ve "buz pateni" etkisi azalır)
    let tvx = 0, tvz = 0;
    if (L > 0.01) { let sp = speed; if (face) { const ta = Math.atan2(dx, dz); let d = ta - this.a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 1.2 && speed > 2) sp *= 0.55; this.faceTo(ta, dt); } tvx = dx / L * sp; tvz = dz / L * sp; }
    if (!isFinite(this.vx)) this.vx = 0; if (!isFinite(this.vz)) this.vz = 0;
    const cur = Math.hypot(this.vx, this.vz), k = Math.min(1, dt * (this.air ? 1.2 : Math.hypot(tvx, tvz) > cur ? 9 : 14)); // havada kısıtlı kontrol
    this.vx += (tvx - this.vx) * k; this.vz += (tvz - this.vz) * k; if (L <= 0.01 && Math.hypot(this.vx, this.vz) < 0.05) { this.vx = this.vz = 0; }
    this.speed = Math.hypot(this.vx, this.vz);
  }
  // Zıplama: yerdeyken; koşarken daha yüksek/uzun (yürürken ≈0,8 m, koşarken ≈1,0 m tepe; ~0,6–0,7 sn havada).
  jump() {
    if (this.air || this.down || this.fly || this.vehicle || this.dead || this.attackT >= 0 || this.cover) return false;
    const sp = Math.hypot(this.vx, this.vz); this.air = { h: 0, vy: sp > 6 ? 6.0 : 5.4 }; this.landT = 0; this.game.audio?.jump?.(); return true;
  }
  faceTo(target, dt, rate = 12) { let d = target - this.a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; this.a += d * Math.min(1, dt * rate); }
  startAttack() { if (this.attackT >= 0 || !this.canAct) return false; this.attackT = 0; this.hitDone = false; this.combo = ((this.combo || 0) + 1) % 2; return true; }
  // Saldırı fazları: startup 0.12 -> active 0.1 -> recovery 0.3
  attackTiming() { return this.weapon === 'bat' ? [0.2, 0.12, 0.38] : [0.12, 0.1, 0.28]; }
  updateAnim(dt) {
    const sp = this.speed; this.anim += dt * (sp > 4 ? 11 : 7.5) * Math.min(1.4, sp / 2.5 + 0.2);
    const sw = sp > 0.2 ? Math.sin(this.anim) * Math.min(0.9, 0.3 + sp * 0.11) : 0;
    this.legs[0].rotation.x = sw; this.legs[1].rotation.x = -sw;
    this.arms[0].rotation.x = -sw * 0.8; this.arms[1].rotation.x = sw * 0.8; this.arms[0].rotation.z = 0; this.arms[1].rotation.z = 0;
    this.torso.rotation.x = sp > 4 ? 0.18 : 0; this.torso.rotation.y = 0; this.hips.position.y = 0.92 + (sp > 0.2 ? Math.abs(Math.cos(this.anim)) * 0.05 : 0);
    // diz: bacak öne savrulurken bükülür (adım fazı), koşuda daha çok; dirsek: hafif bükük, koşuda 90°'ye yakın
    if (this.knees) { const kb = sp > 0.2 ? (sp > 4 ? 1.25 : 0.75) : 0; this.knees[0].rotation.x = Math.max(0, Math.cos(this.anim)) * kb + 0.04; this.knees[1].rotation.x = Math.max(0, -Math.cos(this.anim)) * kb + 0.04;
      const eb = sp > 4 ? -1.35 : sp > 0.2 ? -0.35 : -0.12; this.elbows[0].rotation.x = eb; this.elbows[1].rotation.x = eb; }
    if (this.state === 'talk') { this.arms[1].rotation.x = -0.4 + Math.sin(performance.now() / 300) * 0.25; }
    this.root.position.y = this.state === 'sit' ? -0.5 : 0;
    if (this.state === 'sit') { this.legs[0].rotation.x = this.legs[1].rotation.x = -1.45; this.arms[0].rotation.x = this.arms[1].rotation.x = -0.5; if (this.knees) this.knees[0].rotation.x = this.knees[1].rotation.x = 1.45; }
    if (this.state === 'cheer') { this.arms[0].rotation.x = -2.6 + Math.sin(performance.now() / 150) * 0.3; this.arms[1].rotation.x = -2.6 + Math.cos(performance.now() / 150) * 0.3; }
    if (this.state === 'phone') { this.arms[0].rotation.x = -2.2; this.arms[0].rotation.z = 0.5; }
    // gündelik jestler (yaya YZ'si p.gest atar): telefon, arama, sigara, saat, çevreye bakma
    if (this.gest && !this.dead && !this.down && !this.vehicle && this.elbows) {
      const t = performance.now() / 1000, G2 = this.gest; this._gestOn = true;
      if (G2 === 'call') { this.arms[0].rotation.set(-2.35, 0, 0.38); this.elbows[0].rotation.x = -1.6; if (this.head) { this.head.rotation.z = -0.14; this.head.rotation.x = 0.05; } }
      else if (G2 === 'phone') { this.arms[0].rotation.set(-1.1, 0, 0.1); this.elbows[0].rotation.x = -1.0; this.arms[1].rotation.set(-0.9, 0, -0.1); this.elbows[1].rotation.x = -1.0; if (this.head) this.head.rotation.x = 0.45; }
      else if (G2 === 'smoke') { const k = Math.max(0, Math.sin(t * 0.9)); this.arms[1].rotation.set(-0.5 - k * 1.7, 0, -0.1); this.elbows[1].rotation.x = -0.9 - k * 0.7; if (this.head) this.head.rotation.x = -k * 0.15; }
      else if (G2 === 'watch') { this.arms[1].rotation.set(-1.25, 0, -0.2); this.elbows[1].rotation.x = -1.2; if (this.head) this.head.rotation.x = 0.3; }
      else if (G2 === 'look') { if (this.head) this.head.rotation.y = Math.sin(t * 0.8 + (this.bulk || 1) * 5) * 0.9; }
    } else if (this._gestOn) { this._gestOn = false; if (this.head) this.head.rotation.set(0, 0, 0); }
    if (this.pose) { const P = this.pose; const A = this.arms, Lg = this.legs; if (this.knees) { const kneel = P === 'secde' || P === 'oturus' || P === 'dua'; this.knees[0].rotation.x = this.knees[1].rotation.x = kneel ? 2.7 : 0.04; this.elbows[0].rotation.x = this.elbows[1].rotation.x = P === 'kiyam' || P === 'dua' ? -1.2 : P === 'abdest' ? -1.4 : 0; }
      if (P === 'kiyam') { A[0].rotation.x = A[1].rotation.x = -0.9; A[0].rotation.z = -0.55; A[1].rotation.z = 0.55; }
      else if (P === 'tekbir') { A[0].rotation.x = A[1].rotation.x = -2.5; A[0].rotation.z = 0.25; A[1].rotation.z = -0.25; }
      else if (P === 'ruku') { this.torso.rotation.x = 1.35; A[0].rotation.x = A[1].rotation.x = -0.25; }
      else if (P === 'secde') { this.hips.position.y = 0.38; Lg[0].rotation.x = Lg[1].rotation.x = -1.6; this.torso.rotation.x = 1.75; A[0].rotation.x = A[1].rotation.x = -2.6; }
      else if (P === 'oturus') { this.hips.position.y = 0.34; Lg[0].rotation.x = Lg[1].rotation.x = -1.55; A[0].rotation.x = A[1].rotation.x = -0.6; }
      else if (P === 'dua') { this.hips.position.y = 0.34; Lg[0].rotation.x = Lg[1].rotation.x = -1.55; A[0].rotation.x = A[1].rotation.x = -1.2; A[0].rotation.z = -0.3; A[1].rotation.z = 0.3; }
      else if (P === 'abdest') { this.torso.rotation.x = 0.6; A[0].rotation.x = A[1].rotation.x = -1.3 + Math.sin(performance.now() / 200) * 0.25; }
      else if (P === 'horon') { const t = performance.now() / 140; A[0].rotation.x = A[1].rotation.x = 0; A[0].rotation.z = -1.25; A[1].rotation.z = 1.25; Lg[0].rotation.x = Math.sin(t) * 0.5; Lg[1].rotation.x = -Math.sin(t) * 0.5; this.hips.position.y = 0.92 + Math.abs(Math.sin(t)) * 0.12; this.torso.rotation.y = Math.sin(t / 2) * 0.12; }
    }
    if (this.state === 'hug') { this.arms[0].rotation.x = -1.3; this.arms[1].rotation.x = -1.3; this.arms[0].rotation.z = 0.4; this.arms[1].rotation.z = -0.4; }
    if (!this.aiming && this.arms) { this.arms[0].rotation.z = 0; this.arms[1].rotation.z = 0; }
    if (this.aiming) { const wm = this.weaponMesh, long = wm?.userData.long, kick = this.kickT || 0;
      // nişan: silah kolu öne düz (dirsek açık); uzun silahta destek eli el kundağına, tabancada iki elli kavrama
      this.arms[0].rotation.set(-Math.PI / 2 + kick * 0.35, 0, long ? 0.12 : 0.18); if (this.elbows) this.elbows[0].rotation.x = long ? -0.25 : -0.05;
      if (this.reloadT > 0) { this.arms[1].rotation.set(-1.1, 0, -0.35); if (this.elbows) this.elbows[1].rotation.x = -1.3; }
      else if (wm && this.weapon !== 'knife' && this.weapon !== 'bat') { this.arms[1].rotation.set(long ? -1.45 + kick * 0.3 : -1.5 + kick * 0.35, 0, long ? -0.55 : -0.42); if (this.elbows) this.elbows[1].rotation.x = long ? -0.55 : -0.25; }
      if (this.torso) this.torso.rotation.y = long ? 0.3 : 0.08; }
    // geri tepme: silah namlusu kalkar ve geri gelir, sonra yaylanarak oturur; pompa/sürgü hareketi
    if (this.weaponMesh) { const wm = this.weaponMesh, k = this.kickT || 0, b = wm.userData.base; if (b) { wm.position.z = b.z - k * 0.07; wm.rotation.x = -k * 0.45; }
      if (this.cycleT > 0) { this.cycleT += dt; const ph = Math.min(1, this.cycleT / 0.45), off = Math.sin(ph * Math.PI) * 0.09; wm.traverse(o => { if (o.userData.pump) o.position.z = 0.38 - off; if (o.userData.bolt) o.position.z = 0.02 - off * 0.8; }); if (ph >= 1) this.cycleT = 0; } }
    if (this.kickT > 0) this.kickT = Math.max(0, this.kickT - dt * 7);
    // konuşma jestleri: balon varken ve dururken — el hareketi, başla onaylama
    if (this.bubbleT > 0 && !this.aiming && !this.pose && this.state !== 'sit' && Math.hypot(this.vx || 0, this.vz || 0) < 0.6 && this.elbows) {
      const tt = (this._gt = (this._gt || Math.random() * 9) + dt); this.arms[1].rotation.x = -0.55 + Math.sin(tt * 4.3) * 0.3; this.arms[1].rotation.z = -0.25 + Math.sin(tt * 2.7) * 0.12; this.elbows[1].rotation.x = -1.1 + Math.sin(tt * 3.1) * 0.25;
      if (Math.sin(tt * 1.3) > 0.4) { this.arms[0].rotation.x = -0.35 + Math.sin(tt * 3.7 + 1) * 0.2; this.elbows[0].rotation.x = -0.9; } if (this.head) this.head.rotation.x = Math.sin(tt * 5.5) * 0.08; }
    if (this.reloadT > 0 && this.weaponMesh) { this.weaponMesh.rotation.z = Math.sin(Math.min(1, this.reloadT) * Math.PI) * 0.6; } else if (this.weaponMesh) this.weaponMesh.rotation.z = 0;
    if (this.attackT >= 0) {
      const [s, a, r] = this.attackTiming(); const t = this.attackT; const arm = this.arms[this.combo ? 1 : 0];
      if (this.weapon === 'bat') {
        const k = t < s ? t / s : t < s + a ? 1 : 1 - (t - s - a) / r;
        this.arms[0].rotation.x = -1.2 - (t < s ? -0.6 * k : 0.4); this.arms[1].rotation.x = this.arms[0].rotation.x; this.torso.rotation.y = t < s ? 0.8 * k : 0.8 - 1.8 * Math.min(1, (t - s) / (a + 0.05));
      } else {
        const k = t < s ? -0.3 * (t / s) : t < s + a ? 1 : Math.max(0, 1 - (t - s - a) / r);
        arm.rotation.x = -Math.PI / 2 * Math.max(0, k) + (k < 0 ? 0.5 : 0); this.torso.rotation.y = (this.combo ? -1 : 1) * 0.35 * Math.max(0, k);
      }
    }
  }
  update(dt, env) {
    // NaN koruması: konum bozulursa son sağlam konuma dön ve hareket durumunu sıfırla (iç içe yığılma hatası)
    if (isFinite(this.x) && isFinite(this.z) && isFinite(this.y)) { this._gx = this.x; this._gz = this.z; }
    else { this.x = this._gx ?? this.game.player.x + 20; this.z = this._gz ?? this.game.player.z; this.y = 0; this.vx = this.vz = 0; this.fly = null; if (!this.dead) { this.down = false; this.root.rotation.set(0, 0, 0); this.root.position.y = 0; } }
    this.stateT += dt; if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) this.bubble = null; }
    if (this.vehicle && (this.vehicle._removed || !isFinite(this.vehicle.x) || (this.isPlayer && this.game.playerCar !== this.vehicle && !this.vehicle.passengers?.includes(this)))) { this.vehicle = null; }
    if (this.vehicle) { const V = this.vehicle; this.x = V.x; this.z = V.z;
      if (V.K.bike && V.driver === this) { // motor sürücüsü görünür: oturur, gidonu tutar, virajda motorla birlikte yatar
        this.mesh.visible = true; this.shadow.visible = false; const sa = Math.sin(V.a), ca = Math.cos(V.a), back = V.K.scooter ? 0.22 : 0.32;
        this.mesh.position.set(V.x - sa * back, (V.y || 0) + (V.K.scooter ? -0.18 : -0.12), V.z - ca * back); this.mesh.rotation.order = 'YXZ'; this.mesh.rotation.set(0, V.a, V.body.rotation.z * 1.05); this.a = V.a;
        this.root.rotation.set(0, 0, 0); this.hips.position.y = this.hipsY ?? (this.hipsY = this.hips.position.y); this.torso.rotation.set(V.K.scooter ? 0.08 : 0.42, 0, 0);
        this.legs[0].rotation.set(-1.35, 0, 0.12); this.legs[1].rotation.set(-1.35, 0, -0.12); this.arms[0].rotation.set(-1.0, 0, -0.25); this.arms[1].rotation.set(-1.0, 0, 0.25); if (this.knees) { this.knees[0].rotation.x = this.knees[1].rotation.x = 1.3; this.elbows[0].rotation.x = this.elbows[1].rotation.x = -0.35; }
        if (this.weaponMesh) this.weaponMesh.visible = false; return; }
      if (this._lastVeh !== V) { this._lastVeh = V; this.boardA = { t: 0, sx: this._fx ?? this.x, sz: this._fz ?? this.z }; }
      if (this.boardA && this.boardA.t < 0.42) { // biniş: kapıya adım + eğilip içeri girme (0.42 sn)
        const A = this.boardA; A.t += dt; const u = Math.min(1, A.t / 0.42), rxv = Math.cos(V.a), rzv = -Math.sin(V.a), side = V.driver === this ? -1 : 1, hw = (V.hx || 1) + 0.35;
        const dx = V.x + rxv * side * hw, dz = V.z + rzv * side * hw, k = Math.min(1, u / 0.6), k2 = Math.max(0, (u - 0.6) / 0.4);
        const px = A.sx + (dx - A.sx) * k + (V.x - dx) * k2 * 0.55, pz = A.sz + (dz - A.sz) * k + (V.z - dz) * k2 * 0.55;
        this.mesh.visible = true; this.mesh.position.set(px, (V.y || 0) - k2 * 0.55, pz); this.mesh.rotation.y = Math.atan2(V.x - px, V.z - pz) * (k2 > 0 ? 1 : 0) + (k2 > 0 ? 0 : Math.atan2(dx - A.sx, dz - A.sz)); this.torso.rotation.x = k2 * 0.7; this.shadow.visible = false; return; }
      this.mesh.visible = false; return; }
    if (this._lastVeh && !this._lastVeh.K.bike) { const V = this._lastVeh; this.exitA = { t: 0, sx: V.x, sz: V.z }; } this._lastVeh = null; this.boardA = null;
    this._fx = this.x; this._fz = this.z;
    this.mesh.visible = true;
    if (this.fly) { // savrulma
      const f = this.fly; if (!isFinite(f.vx) || !isFinite(f.vz) || !isFinite(f.vy)) { f.vx = f.vz = 0; f.vy = 0; }
      f.vy -= 22 * dt; this.x += f.vx * dt; this.z += f.vz * dt; this.y += f.vy * dt; f.spin += dt;
      this.root.rotation.x = Math.min(Math.PI / 2, this.root.rotation.x + f.rx * dt); this.root.rotation.z += f.rz * dt * 0.5;
      const gy = env.heightAt(this.x, this.z);
      if (this.y <= gy) { this.y = gy; if (Math.abs(f.vy) > 4) { f.vy = -f.vy * 0.25; f.vx *= 0.5; f.vz *= 0.5; env.fx.dust(this.x, this.z, 3); } else { this.fly = null; this.root.rotation.x = -Math.PI / 2; this.root.rotation.z = 0; this.root.position.y = 0.18; this.down = true; this.downT = 0; } }
      this.sync(); return;
    }
    if (this.dead || this.down) {
      this.downT += dt; this.speed = 0;
      this.root.rotation.x += (-Math.PI / 2 - this.root.rotation.x) * Math.min(1, dt * 10); this.root.position.y = 0.18;
      this.legs.forEach(l => l.rotation.x = 0.1); this.arms[0].rotation.x = -2.8; this.arms[1].rotation.x = 0.4;
      if (this.down && !this.dead && this.downT > (this.getUpT || 3.2)) this.getUp();
      this.sync(); return;
    }
    if (this.attackT >= 0) {
      const [s, a, r] = this.attackTiming(); this.attackT += dt;
      if (this.attackT >= s && !this.hitDone) { this.hitDone = true; env.meleeHit(this); }
      if (this.attackT > s + a + r) this.attackT = -1;
      this.vx *= 0.8; this.vz *= 0.8;
    }
    if (this.stagger > 0) { this.stagger -= dt; }
    // bayırda yokuş yukarı yavaşla, aşağı biraz hızlan
    if (!isFinite(this.vx) || !isFinite(this.vz)) { this.vx = this.vz = 0; }
    let sf = 1; const sp2 = Math.hypot(this.vx, this.vz);
    if (sp2 > 0.1) { const ux = this.vx / sp2, uz = this.vz / sp2; const sl = env.heightAt(this.x + ux, this.z + uz) - env.heightAt(this.x, this.z); sf = Math.max(0.45, Math.min(1.15, 1 - sl * 1.4)); }
    if (this.air) sf = 1; // havada yokuş yavaşlatması yok
    this.x += this.vx * dt * sf; this.z += this.vz * dt * sf;
    if (this.air) { const A = this.air; A.vy -= 18 * dt; A.h += A.vy * dt; if (A.h <= 0 && A.vy < 0) { this.air = null; this.landT = 0.16; env.fx?.dust?.(this.x, this.z, 2); } }
    this.y = env.heightAt(this.x, this.z) + (this.air ? this.air.h : 0);
    this.updateAnim(dt);
    if (this.air) { // havada: bacaklar toplanır, kollar dengede
      this.legs[0].rotation.x = -0.95; this.legs[1].rotation.x = 0.35; this.arms[0].rotation.x = -0.6; this.arms[1].rotation.x = -0.6; this.arms[0].rotation.z = -0.35; this.arms[1].rotation.z = 0.35; this.torso.rotation.x = 0.12;
    } else if (this.landT > 0) { this.landT -= dt; this.hips.position.y = 0.92 - 0.12 * (this.landT / 0.16); } // iniş: dizler bükülür
    this.sync();
  }
  getUp() { this.down = false; this.root.rotation.set(0, 0, 0); this.root.position.y = 0; this.state = this.aggro > 0 ? 'fight' : 'flee'; this.stateT = 0; }
  knock(vx, vz, vy = 4) {
    if (!isFinite(vx)) vx = 0; if (!isFinite(vz)) vz = 0; if (!isFinite(vy)) vy = 3; // NaN kaynağı: sıfır uzunluklu yön vektörleri
    this.fly = { vx, vz, vy, rx: 6 + Math.random() * 4, rz: (Math.random() - .5) * 6, spin: 0 }; this.attackT = -1; this.y += 0.05;
  }
  die() { if (this.dead) return; this.dead = true; this.hp = 0; this.down = true; this.state = 'dead'; this.attackT = -1; this.bubble = null; }
  say(text, t = 3) { this.bubble = text; this.bubbleT = t; }
  sync() {
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.a;
    if (this.exitA) { const A = this.exitA; A.t0 ??= performance.now(); const u = Math.min(1, (performance.now() - A.t0) / 320); // iniş: araçtan doğrularak kapı yanına çıkış
      this.mesh.position.set(A.sx + (this.x - A.sx) * (0.45 + 0.55 * u), this.y - (1 - u) * 0.5, A.sz + (this.z - A.sz) * (0.45 + 0.55 * u)); if (this.torso) this.torso.rotation.x = (1 - u) * 0.6; if (u >= 1) this.exitA = null; }
    this.shadow.visible = !this.fly && !this.down;
  }
  // X-RAY SİLUET: yalnızca bir binanın/çatının ARKASINDA kalan kısımlar çizilir (depthFunc = GreaterDepth)
  setXray(color) {
    if (this._xrayColor === color) return; this._xrayColor = color;
    if (this._xray) { for (const m of this._xray) m.parent?.remove(m); this._xray = null; }
    if (!color) return; const mat = xrayMat(color); this._xray = [];
    const list = []; this.root.traverse(o => { if (o.isMesh && !o.userData.xray) list.push(o); });
    for (const o of list) { const x = new THREE.Mesh(o.geometry, mat); x.userData.xray = true; x.renderOrder = 50; x.frustumCulled = false; o.add(x); this._xray.push(x); }
  }
  dispose() { this.game.scene.remove(this.mesh); }
}
