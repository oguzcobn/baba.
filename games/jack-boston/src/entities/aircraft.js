// Polis helikopteri (4+ yıldız): prosedürel model, dönen ana/kuyruk rotoru, seyir ışıkları, gece arama ışığı, uzamsal rotor sesi.
// Davranış: haritanın kenarından uyarıyla gelir; oyuncuyu GÖRÜYORSA takip eder (ışık konisinde), görmüyorsa son bilinen konum çevresinde
// arama turu atar. Tam konum bilgisi yok; hızlı araç onu atlatabilir (azami 16 m/s).
import * as THREE from 'three';

let M = null;
const mats = () => M || (M = {
  body: new THREE.MeshPhongMaterial({ color: 0x1d2a44, specular: 0x8899aa, shininess: 60 }),
  white: new THREE.MeshPhongMaterial({ color: 0xe8ecef, specular: 0x999999, shininess: 50 }),
  glass: new THREE.MeshPhongMaterial({ color: 0x0f1a24, specular: 0xffffff, shininess: 140, transparent: true, opacity: 0.85 }),
  dark: new THREE.MeshPhongMaterial({ color: 0x1a1a1a, shininess: 10 }),
  blade: new THREE.MeshPhongMaterial({ color: 0x222222, transparent: true, opacity: 0.85 }),
  red: new THREE.MeshBasicMaterial({ color: 0xff2020 }), green: new THREE.MeshBasicMaterial({ color: 0x20ff40 }), strobe: new THREE.MeshBasicMaterial({ color: 0xffffff }),
});

function buildHeli() {
  const m = mats(), G = new THREE.Group(), add = (g, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; G.add(o); return o; };
  const cab = new THREE.SphereGeometry(1, 16, 12); cab.scale(1.15, 1.05, 2.1); add(cab, m.body, 0, 0, 0);
  const bubble = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.2); bubble.scale(1.0, 0.95, 1.4); add(bubble, m.glass, 0, 0.05, 0.75, -0.35);
  add(new THREE.BoxGeometry(2.36, 0.25, 3.2), m.white, 0, -0.35, 0);                      // polis şeridi
  const boom = new THREE.CylinderGeometry(0.16, 0.38, 4.6, 10); boom.rotateX(Math.PI / 2); add(boom, m.body, 0, 0.25, -3.9);
  add(new THREE.BoxGeometry(0.1, 1.1, 0.7), m.body, 0, 0.75, -6.0);                         // dikey kuyruk
  add(new THREE.BoxGeometry(1.4, 0.08, 0.5), m.body, 0, 0.3, -5.6);                         // yatay stabilizer
  for (const sx of [-1, 1]) { const sk = new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6); sk.rotateX(Math.PI / 2); add(sk, m.dark, sx * 0.95, -1.35, 0.1); add(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 5), m.dark, sx * 0.85, -1.05, 0.8, 0, 0, sx * 0.3); add(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 5), m.dark, sx * 0.85, -1.05, -0.7, 0, 0, sx * 0.3); }
  add(new THREE.CylinderGeometry(0.18, 0.25, 0.5, 8), m.dark, 0, 1.15, 0);                   // rotor göbeği
  const main = new THREE.Group(); main.position.set(0, 1.45, 0); G.add(main);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 5.4), m.blade); b.position.z = 2.7; const arm = new THREE.Group(); arm.rotation.y = i * Math.PI / 2; arm.add(b); main.add(arm); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.5, 28), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.18, depthWrite: false })); disc.rotation.x = -Math.PI / 2; main.add(disc); // hareket bulanıklığı diski
  const tail = new THREE.Group(); tail.position.set(0.12, 0.85, -6.05); G.add(tail);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.3, 0.12), m.blade); b.rotation.x = i * Math.PI / 2; tail.add(b); }
  const nav = { r: add(new THREE.SphereGeometry(0.09, 6, 4), m.red, -1.1, -0.2, 0.3), g: add(new THREE.SphereGeometry(0.09, 6, 4), m.green, 1.1, -0.2, 0.3), s: add(new THREE.SphereGeometry(0.11, 6, 4), m.strobe, 0, 1.0, -6.4) };
  const lampHead = add(new THREE.CylinderGeometry(0.18, 0.22, 0.3, 10), m.dark, 0, -1.0, 1.3);
  return { G, main, tail, nav, lampHead };
}

export class Helicopter {
  constructor(game, x, z, mil = false) {
    this.game = game; const b = buildHeli(); if (mil) { const om = new THREE.MeshPhongMaterial({ color: 0x3f4630, shininess: 15 }); b.G.traverse(o => { if (o.material === mats().body || o.material === mats().white) o.material = om; }); } Object.assign(this, b); this.x = x; this.z = z; this.y = 26; this.a = 0; this.vx = 0; this.vz = 0; this.t = 0;
    this.G.scale.setScalar(1.15); game.scene.add(this.G);
    // arama ışığı: SpotLight (gece) + görünür ışık konisi
    this.spot = new THREE.SpotLight(0xf4f8ff, 0, 90, 0.2, 0.5, 1.2); this.spot.castShadow = false; this.spotT = new THREE.Object3D(); game.scene.add(this.spot, this.spotT); this.spot.target = this.spotT;
    const cone = new THREE.ConeGeometry(4.5, 1, 20, 1, true); cone.translate(0, -0.5, 0);
    this.cone = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); game.scene.add(this.cone);
    this.aim = { x, z }; this.sees = false; this.audioInit();
  }
  audioInit() {
    const A = this.game.audio, c = A.ctx; if (!c) return;
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const am = c.createGain(); am.gain.value = 0.55; const lfo = c.createOscillator(); lfo.frequency.value = 17; const lg = c.createGain(); lg.gain.value = 0.45; lfo.connect(lg).connect(am.gain); // rotor "vop-vop"
    const thump = c.createOscillator(); thump.type = 'sine'; thump.frequency.value = 34; const tg = c.createGain(); tg.gain.value = 0.25; thump.connect(tg).connect(am);
    const out = c.createGain(); out.gain.value = 0; const pan = c.createStereoPanner ? c.createStereoPanner() : null;
    src.connect(lp).connect(am).connect(out); if (pan) { out.connect(pan).connect(A.master); } else out.connect(A.master);
    src.start(); lfo.start(); thump.start(); this.snd = { src, lfo, thump, out, pan };
  }
  update(dt, night) {
    const g = this.game, P = g.police, pp = g.playerPos(); this.t += dt;
    // görüş: ışık konisi içinde (yatay 13 m) ve aranma aktifse oyuncuyu görür → polise konum bildirir
    const dP = Math.hypot(pp.x - this.aim.x, pp.z - this.aim.z); this.sees = dP < 13;

    // hedef: görüyorsa oyuncu, görmüyorsa son bilinen konum çevresinde daire (arama turu)
    const ls = P.lastSeen || pp; const orbit = this.sees ? 0 : 22;
    const tx = (this.sees ? pp.x : ls.x) + Math.cos(this.t * 0.35) * orbit, tz = (this.sees ? pp.z : ls.z) + Math.sin(this.t * 0.35) * orbit;
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz) || 1, vmax = 16;
    const want = Math.min(vmax, d * 0.6); this.vx += ((dx / d) * want - this.vx) * Math.min(1, dt * 1.2); this.vz += ((dz / d) * want - this.vz) * Math.min(1, dt * 1.2);
    this.x += this.vx * dt; this.z += this.vz * dt; this.y += ((P.stars >= 4 ? 24 : 60) - this.y) * dt * 0.4;
    const sp = Math.hypot(this.vx, this.vz); if (sp > 0.5) { let da = Math.atan2(this.vx, this.vz) - this.a; da = Math.atan2(Math.sin(da), Math.cos(da)); this.a += da * Math.min(1, dt * 1.5); }
    this.G.position.set(this.x, this.y + Math.sin(this.t * 1.3) * 0.25, this.z); this.G.rotation.set(Math.min(0.25, sp * 0.015), this.a, -Math.max(-0.3, Math.min(0.3, (this.vx * Math.cos(this.a) - this.vz * Math.sin(this.a)) * 0.02)));
    this.main.rotation.y += dt * 38; this.tail.rotation.x += dt * 70;
    const blink = (this.t * 1.2) % 1 < 0.08; this.nav.s.visible = g.a11y?.lowFlash ? false : blink; this.nav.r.visible = this.nav.g.visible = true;
    // ışık hedefi: oyuncuya doğru yumuşak süpürme (gecikmeli — anında kilitlenmez)
    const sx = this.sees ? pp.x : this.x + Math.sin(this.t * 0.9) * 10, sz = this.sees ? pp.z : this.z + Math.cos(this.t * 0.7) * 10;
    const near = Math.hypot(pp.x - this.x, pp.z - this.z) < 26; const fx = near ? pp.x : sx, fz = near ? pp.z : sz;
    this.aim.x += (fx - this.aim.x) * Math.min(1, dt * 1.1); this.aim.z += (fz - this.aim.z) * Math.min(1, dt * 1.1);
    this.spot.position.set(this.x, this.y - 1.2, this.z); this.spotT.position.set(this.aim.x, 0, this.aim.z); this.spot.intensity = night ? 900 : 0;
    const h = this.y - 1.2, cx = this.aim.x - this.x, cz = this.aim.z - this.z, L = Math.hypot(cx, h, cz);
    this.cone.visible = night; this.cone.position.set(this.x, h, this.z); this.cone.scale.set(1, L, 1); this.cone.lookAt(this.aim.x, 0, this.aim.z); this.cone.rotateX(-Math.PI / 2);
    // ses: uzaklık zayıflaması + stereo konum
    if (this.snd) { const cam = g.camT, dd = Math.hypot(this.x - cam.x, this.z - cam.z); this.snd.out.gain.setTargetAtTime(0.22 * Math.max(0, 1 - dd / 160) ** 1.5, g.audio.ctx.currentTime, 0.2); if (this.snd.pan) this.snd.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (this.x - cam.x) / 40)), g.audio.ctx.currentTime, 0.2); }
  }
  dispose() {
    const s = this.game.scene; s.remove(this.G, this.spot, this.spotT, this.cone);
    if (this.snd) { try { this.snd.src.stop(); this.snd.lfo.stop(); this.snd.thump.stop(); this.snd.out.disconnect(); } catch { } }
  }
}
