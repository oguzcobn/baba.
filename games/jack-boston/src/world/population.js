// Trafik ve yaya nüfusu + yapay zeka (şerit takibi, kaldırım yürüyüşü, kaçma, kavga)
import { Vehicle, CAR_COLORS } from '../entities/vehicle.js?v=78';
import { Ped } from '../entities/ped.js?v=78';
import { axes } from '../physics/collide.js?v=78';
import * as THREE from 'three';

export const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const LANE = 3.5;

const CHATTER = [
  'Güzel akşam, değil mi?', 'Kafedeki elmalı turta efsane.', 'Sahil yolu gün batımında harika.', 'Lise maçı bu cuma, gelecek misin?',
  'Marcus yine bir arabayı mı söktü?', 'Fenerin oraya hiç gittin mi? Manzara bambaşka.', 'Sanayide gece yarış oluyormuş, duydun mu?', 'Kütüphane yeni kitaplar getirmiş.',
  'Bu kasabada her şey yavaş… ben böyle seviyorum.', 'Tommy\'nin babası yine yeni araba almış.', 'Yağmur yağacak gibi.', 'Simena Books\'un kurabiyeleri de var biliyor musun?',
  'Selam, nasılsın?', 'Dikkatli sür evlat!', 'Boston mu? Çok uzak orası…', 'Otobüs deposundaki şoförler hep kahve içer.',
];
const ANGRY = ['Ne yapıyorsun be?!', 'Sana gösteririm!', 'Polis! Polis!', 'Hey! Dur!', 'Kafayı mı yedin?!'];
const FLEE = ['İmdat!', 'Kaçın!', 'Aman tanrım!', 'Deli bu!'];
export { CHATTER };

export class Population {
  constructor(game) {
    this.game = game; this.world = game.world; this.trafficTarget = 14; this.pedTarget = 34; this.enabled = true;
    // kaldırım komşulukları
    const segs = this.world.sidewalkSegs; this.ends = [];
    segs.forEach((s, i) => { this.ends.push({ x: s.ax, z: s.az, seg: i, end: 0 }, { x: s.bx, z: s.bz, seg: i, end: 1 }); });
    for (const e of this.ends) e.adj = this.ends.filter(o => o !== e && o.seg !== e.seg && Math.hypot(o.x - e.x, o.z - e.z) < 2.6);
  }
  // ---------- TRAFİK
  laneOf(fromId, toId) {
    const A = this.world.nodes[fromId], B = this.world.nodes[toId]; const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1; const d = { x: dx / L, z: dz / L }, rt = { x: -d.z, z: d.x };
    return { A, B, d, rt, L };
  }
  buildPath(car) {
    const ai = car.ai; const ln = this.laneOf(ai.from, ai.to); const pts = [];
    const endA = this.world.nodes[ai.from].links.length > 1 ? 10 : 2, endB = this.world.nodes[ai.to].links.length > 1 ? 10 : 3;
    pts.push({ x: ln.A.x + ln.d.x * endA + ln.rt.x * LANE, z: ln.A.z + ln.d.z * endA + ln.rt.z * LANE });
    pts.push({ x: ln.B.x - ln.d.x * endB + ln.rt.x * LANE, z: ln.B.z - ln.d.z * endB + ln.rt.z * LANE });
    // sonraki kenar
    const links = this.world.nodes[ai.to].links.filter(n => n !== ai.from); const next = links.length ? links[(Math.random() * links.length) | 0] : ai.from;
    const ln2 = this.laneOf(ai.to, next); const s2 = { x: ln2.A.x + ln2.d.x * 10 + ln2.rt.x * LANE, z: ln2.A.z + ln2.d.z * 10 + ln2.rt.z * LANE };
    const p0 = pts[1]; let cx = ln.B.x + ln.rt.x * LANE + ln2.rt.x * LANE, cz = ln.B.z + ln.rt.z * LANE + ln2.rt.z * LANE;
    if (next === ai.from) { cx = ln.B.x + ln.d.x * 4; cz = ln.B.z + ln.d.z * 4; }
    for (let t = 0.25; t <= 1.001; t += 0.25) { const u = 1 - t; pts.push({ x: u * u * p0.x + 2 * u * t * cx + t * t * s2.x, z: u * u * p0.z + 2 * u * t * cz + t * t * s2.z }); }
    ai.path = pts; ai.wp = 1; ai.next = next;
  }
  spawnTraffic(px, pz, minD = 75, maxD = 170, opts = {}) {
    const W = this.world; for (let tries = 0; tries < 12; tries++) {
      const a = W.nodes[(Math.random() * W.nodes.length) | 0]; const b = W.nodes[a.links[(Math.random() * a.links.length) | 0]];
      const ln = this.laneOf(a.id, b.id); const t = 12 + Math.random() * (ln.L - 24); if (ln.L < 30) continue;
      const x = a.x + ln.d.x * t + ln.rt.x * LANE, z = a.z + ln.d.z * t + ln.rt.z * LANE; const d = Math.hypot(x - px, z - pz);
      if (d < minD || d > maxD) continue;
      if (this.game.vehicles.some(v => Math.hypot(v.x - x, v.z - z) < 9)) continue;
      const kind = opts.kind || pickKind(this.game.worldName);
      const car = this.game.addVehicle({ kind, x, z, a: Math.atan2(ln.d.x, ln.d.z), color: kind === 'taxi' ? '#e8b730' : kind === 'bus' ? '#e9ecef' : kind === 'van' && this.game.worldName === 'trabzon' ? '#f2efe6' : opts.color });
      car.ai = { type: 'traffic', from: a.id, to: b.id, cruise: 10 + Math.random() * 4, stuck: 0, honkT: 0 };
      const fs = Math.sin(car.a), fc = Math.cos(car.a); car.vx = fs * 8; car.vz = fc * 8;
      this.buildPath(car); car.ai.wp = 1;
      const drv = new Ped(this.game, { x, z }); drv.vehicle = car; car.driver = drv; this.game.peds.push(drv);
      return car;
    }
    return null;
  }
  driveTo(car, tx, tz, desired, dt, avoid = true) {
    const dx = tx - car.x, dz = tz - car.z; const want = Math.atan2(dx, dz); const diff = angDiff(want, car.a);
    const vF = car.fwdSpeed; let st = Math.max(-1, Math.min(1, -diff * 2.2));
    if (vF < -0.5) st = -st;
    let target = desired * (1 - Math.min(0.65, Math.abs(diff) * 0.9));
    let blocked = 0;
    blocked = this.obstacleAhead(car, Math.max(10, vF * vF / 16 + vF * 0.6 + 8), !avoid); // sıkışma modunda bile insanlara çarpma
    if (blocked) target = Math.min(target, Math.max(0, (blocked - 5) * 0.8));
    car.in.steer = st; car.in.hand = false;
    // durma mesafesi: v²/(2·a) ≈ v²/16 (+3 m pay) — engel bundan yakınsa tam fren
    if (blocked && blocked < vF * vF / 16 + 3) { car.in.throttle = 0; car.in.brake = 1; }
    else if (vF < target - 0.5) { car.in.throttle = 1; car.in.brake = 0; } else if (vF > target + 1.5) { car.in.throttle = 0; car.in.brake = Math.min(1, (vF - target) / 4); } else { car.in.throttle = target < 0.5 ? 0 : 0.3; car.in.brake = target < 0.5 ? 0.6 : 0; }
    return { blocked, diff };
  }
  obstacleAhead(car, range, pedsOnly = false) {
    const { fx, fz, rx, rz } = axes(car.a); let best = 0;
    const check = (x, z, w) => { const dx = x - car.x, dz = z - car.z; const f = dx * fx + dz * fz, l = dx * rx + dz * rz; if (f > car.hz && f < range && Math.abs(l) < 1.6 + w) { const d = f - car.hz; if (!best || d < best) best = d; } };
    if (!pedsOnly) for (const v of this.game.vehicles) if (v !== car && Math.abs(v.x - car.x) < range + 4 && Math.abs(v.z - car.z) < range + 4) check(v.x, v.z, v.hx);
    // yayalar + oyuncu (oyuncu peds listesinde değil — önceden hiç görülmüyordu, arabalar ezip geçiyordu)
    const pl = this.game.player;
    for (const p of pl && !this.game.playerCar ? [...this.game.peds, pl] : this.game.peds) if (!p.vehicle && !p.dead && Math.abs(p.x - car.x) < range && Math.abs(p.z - car.z) < range) check(p.x, p.z, p === pl ? 0.7 : 0.5);
    return best;
  }
  // Trafik ışıkları: ≥3 bağlantılı kavşaklarda iki fazlı (x / z ekseni) döngü; 14 sn yeşil, 3 sn sarı; kavşaklar faz kaymalı
  signalAt(nodeId, axis) {
    const n = this.world.nodes[nodeId]; if (!n || n.links.length < 3 || this.world.noSignals) return 'g';
    const P = 34, t = ((performance.now() / 1000 + nodeId * 7) % P + P) % P; // gerçek zaman (görevlerde saat dursa da döngü sürer)
    const xGreen = t < 17; const tt = t % 17; const mine = (axis === 'x') === xGreen;
    return mine ? (tt > 14 ? 'y' : 'g') : 'r';
  }
  buildSignals() {
    const g = this.game, W = this.world; this.sigW = W; 
    const heads = []; for (const n of W.nodes) { if (n.links.length < 3) continue; for (const l of n.links) { const m = W.nodes[l]; const dx = n.x - m.x, dz = n.z - m.z, d = Math.hypot(dx, dz) || 1; const ux = dx / d, uz = dz / d; // gelen yön
      heads.push({ node: n.id, axis: Math.abs(ux) > Math.abs(uz) ? 'x' : 'z', x: n.x - ux * 9 + uz * 7.8, z: n.z - uz * 9 - ux * 7.8 }); } }
    this.heads = heads; if (!heads.length) return;
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.11, 3.4, 6), new THREE.MeshLambertMaterial({ color: 0x2b2d30 }), heads.length);
    const lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshBasicMaterial({ color: 0xffffff }), heads.length);
    const M = new THREE.Matrix4(); heads.forEach((h, i) => { M.makeTranslation(h.x, 1.7, h.z); pole.setMatrixAt(i, M); M.makeTranslation(h.x, 3.5, h.z); lamp.setMatrixAt(i, M); lamp.setColorAt(i, new THREE.Color(0x22ff55)); });
    pole.frustumCulled = lamp.frustumCulled = false; this.sigPole = pole; this.sigMesh = lamp; (W.group || g.scene).add(pole, lamp); this.sigT = 0; // dünya grubuna: harita değişince birlikte silinir
  }
  updateSignals(dt) {
    if (this.sigW !== this.world) this.buildSignals(); if (!this.sigMesh) return; this.sigT -= dt; if (this.sigT > 0) return; this.sigT = 0.4;
    const C = { g: new THREE.Color(0x22ff55), y: new THREE.Color(0xffc21a), r: new THREE.Color(0xff2a1a) };
    this.heads.forEach((h, i) => this.sigMesh.setColorAt(i, C[this.signalAt(h.node, h.axis)])); this.sigMesh.instanceColor.needsUpdate = true;
  }
  updateTrafficCar(car, dt) {
    const ai = car.ai; const drv = car.driver;
    if (!drv || drv.dead || drv.vehicle !== car) { car.ai = null; return; }
    if (car.broken) { this.ejectDriver(car, true); return; }
    if (ai.panic > 0) ai.panic -= dt;
    let wp = ai.path[ai.wp];
    while (wp && Math.hypot(wp.x - car.x, wp.z - car.z) < 5.5 && !(ai.waitRed && ai.wp === 1)) { ai.wp++; wp = ai.path[ai.wp]; } // kırmızıda dur çizgisini geçme
    if (!wp) { ai.from = ai.to; ai.to = ai.next; this.buildPath(car); wp = ai.path[ai.wp]; }
    // geride kalan yol noktası varsa yeniden planla (çarpışma sonrası)
    let desired = ai.panic > 0 ? ai.cruise * 1.8 : ai.cruise;
    if (ai.wp <= 1 && !(ai.panic > 0)) { // kırmızıda/sarıda dur çizgisinde bekle (sarıda durabiliyorsa)
      const sp = ai.path[1], dStop = Math.hypot(sp.x - car.x, sp.z - car.z), ln = this.laneOf(ai.from, ai.to), sig = this.signalAt(ai.to, Math.abs(ln.d.x) > Math.abs(ln.d.z) ? 'x' : 'z');
      if ((sig === 'r' || (sig === 'y' && dStop > car.fwdSpeed * car.fwdSpeed / 12 + 2)) && dStop < 28) { desired = dStop < 3.5 ? 0 : Math.max(0, (dStop - 3.5) * 0.7); ai.waitRed = true; ai.stuck = 0; } else ai.waitRed = false;
    }
    const res = this.driveTo(car, wp.x, wp.z, desired, dt, !(ai.ignoreT > 0));
    if (ai.ignoreT > 0) ai.ignoreT -= dt;
    if (car.speed < 0.6) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt);
    if (ai.stuck > 3 && res.blocked && ai.honkT <= 0) { ai.honkT = 4; if (Math.hypot(car.x - this.game.player.x, car.z - this.game.player.z) < 40) { this.game.audio.horn(); drv.say(['Hadi be!', 'Çekil yoldan!', 'Yol ver!'][(Math.random() * 3) | 0], 2); } }
    ai.honkT -= dt;
    if (ai.stuck > 7) { ai.ignoreT = 2.5; ai.stuckN = (ai.stuckN || 0) + 1; ai.stuck = 0; }
    // kronik sıkışma: oyuncu uzaktaysa / görmüyorsa aracı kaldır (GTA'daki gibi trafik kendini temizler)
    if ((ai.stuckN || 0) >= 2 && Math.hypot(car.x - this.game.player.x, car.z - this.game.player.z) > 30 && !car.persistent) { car._despawn = true; }
    // çok uzaklaştıysa yolu yeniden kur
    if (Math.hypot(wp.x - car.x, wp.z - car.z) > 40) this.rehome(car);
  }
  rehome(car) {
    // en yakın kenarı bul
    const W = this.world; let best = null, bd = 1e9;
    for (const n of W.nodes) for (const m of n.links) { const ln = this.laneOf(n.id, m); const t = Math.max(0, Math.min(ln.L, (car.x - n.x) * ln.d.x + (car.z - n.z) * ln.d.z)); const px = n.x + ln.d.x * t + ln.rt.x * LANE, pz = n.z + ln.d.z * t + ln.rt.z * LANE; const d = Math.hypot(px - car.x, pz - car.z) + Math.abs(angDiff(Math.atan2(ln.d.x, ln.d.z), car.a)) * 6; if (d < bd) { bd = d; best = [n.id, m]; } }
    if (best) { car.ai.from = best[0]; car.ai.to = best[1]; this.buildPath(car); car.ai.wp = 1; }
  }
  ejectDriver(car, flee = true) {
    const d = car.driver; if (!d) return; d.vehicle = null; car.driver = null; car.ai = null;
    const { rx, rz } = axes(car.a); d.x = car.x + rx * (car.hx + 0.6); d.z = car.z + rz * (car.hx + 0.6); d.state = flee ? 'flee' : 'walk'; d.stateT = 0; d.fleeFrom = { x: this.game.player.x, z: this.game.player.z };
    return d;
  }
  // ---------- YAYALAR
  spawnPed(px, pz, minD = 30, maxD = 110) {
    const segs = this.world.sidewalkSegs;
    for (let tries = 0; tries < 10; tries++) {
      const si = (Math.random() * segs.length) | 0, s = segs[si]; if (s.cross) continue; const t = Math.random();
      const x = s.ax + (s.bx - s.ax) * t, z = s.az + (s.bz - s.az) * t; const d = Math.hypot(x - px, z - pz);
      if (d < minD || d > maxD) continue;
      const p = new Ped(this.game, { x, z, female: Math.random() < 0.45 });
      p.walk = { seg: si, dir: Math.random() < 0.5 ? 1 : 0, off: (Math.random() - .5) * 2.4 };
      p.walkSpeed = 1.2 + Math.random() * 0.6; this.game.peds.push(p); return p;
    }
  }
  chatLine() { const W = this.game.worldName; return (W === 'trabzon' || W === 'yayla' ? ['Hamsi bu sene bol mu?', 'Maç kaçta ya?', 'Yağmur hiç dinmiyor be.', 'Çay içelim mi?'] : ['Maçı izledin mi?', 'Sonra kahve?', 'Ne yoğun gün ama.', 'Hava da bir garip.'])[(Math.random() * 4) | 0]; }
  // tanınma: hikâyede ilerledikçe mahalle Jack'i tanır (Trabzon'da huzur itibarı, Oakridge'de ilk bölümler)
  greetLine() { const g = this.game, W = g.worldName, ch = g.mission?.chapter?.num || g.story.chapter || 1;
    if ((W === 'trabzon' || W === 'yayla') && ch >= 7 && Math.random() < 0.5) return ['Selamün aleyküm Jack abi!', 'Hoş geldin Amerikalı!', 'Jack! Çaya gel bir gün.', (g.story.peaceRep || 0) > 3 ? 'Mahalleye huzur getirdin, sağ ol.' : 'Kolay gelsin Jack.'][(Math.random() * 4) | 0];
    if (W === 'oakridge' && ch <= 2 && Math.random() < 0.35) return ['Selam Jack!', 'Jack! Sedan çalıştı mı sonunda?', 'Marcus\'a selam söyle!'][(Math.random() * 3) | 0];
    return null; }
  goHomeTime() { const h = this.game.time; return h >= 22.5 || h < 4.5; }
  updateCivilian(p, dt) {
    const g = this.game, pl = g.player;
    if (p.state === 'walk' || p.state === 'idle') {
      if (p.callT > 0) { p.callT -= dt; p.gest = 'call'; p.move(0, 0, 0, dt); if (p.callT <= 0) p.gest = null; return; } // polisi arayan tanık yerinde durur
      // ceset görenler: panikler ya da şaşkın bakar (kişi başına bir kez)
      if (!p.sawBody && ((p._bt = (p._bt || Math.random()) - dt) < 0)) { p._bt = 1.2;
        const b = g.peds.find(q => q.dead && Math.hypot(q.x - p.x, q.z - p.z) < 9);
        if (b) { p.sawBody = true; p.gest = null; p.pause = 0; if (Math.random() < 0.55) { p.state = 'flee'; p.stateT = 0; p.fleeFrom = { x: b.x, z: b.z }; p.say(FLEE[(Math.random() * FLEE.length) | 0], 2); } else { p.state = 'cower'; p.stateT = 0; p.say('Aman tanrım… biri ölmüş!', 2.2); } return; } }
      if (p.home) { const h = p.home; h.t += dt; const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz);
        const c = Math.cos(-h.a), sn = Math.sin(-h.a), lx = dx * c - dz * sn, lz = dx * sn + dz * c; const edge = Math.max(Math.abs(lx) - h.hx, Math.abs(lz) - h.hz); // binanın kenarına uzaklık
        if (edge < 1.3 || h.t > 40) { h.k = (h.k || 0) + dt; p.move(0, 0, 0, dt); p.gest = 'look'; if (h.k > 1.4) { g.removePed(p); } return; } // kapıda bakınır, sonra içeri girer
        p.gest = null; p.move(dx, dz, p.walkSpeed * 0.95, dt); return; }
      if (!p.walk) { p.state = 'idle'; p.move(0, 0, 0, dt); return; }
      const s = this.world.sidewalkSegs[p.walk.seg]; const tx = p.walk.dir ? s.bx : s.ax, tz = p.walk.dir ? s.bz : s.az;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      // yanal ofset
      const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, nx = -(s.bz - s.az) / L, nz = (s.bx - s.ax) / L;
      const ox = tx + nx * p.walk.off * (p.walk.dir ? 1 : -1), oz = tz + nz * p.walk.off * (p.walk.dir ? 1 : -1);
      if (d < 1.8) {
        if (this.goHomeTime() && !p.home && p.role === 'civ' && !p.homeTried) { p.homeTried = true; // gece: bir kısmı en yakın binaya (evine) yürür
          if (Math.random() < 0.4) { const b = this.world.statics.query(p.x, p.z, 28, []).filter(o => o.tag === 'bld' && o.type === 'obb').sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - Math.hypot(v.x - p.x, v.z - p.z))[0]; if (b) { p.home = { x: b.x, z: b.z, hx: b.hx, hz: b.hz, a: b.a || 0, t: 0 }; p.say(['Eve gidiyorum, geç oldu.', 'Yeter, yatma vakti.', 'Hadi eve…'][(Math.random() * 3) | 0], 2); return; } } }
        const e = this.ends[p.walk.seg * 2 + p.walk.dir]; let opts = e.adj; const nonCross = opts.filter(o => !this.world.sidewalkSegs[o.seg].cross);
        if (nonCross.length && Math.random() < 0.75) opts = nonCross;
        if (!opts.length) { p.walk.dir ^= 1; return; }
        const n = opts[(Math.random() * opts.length) | 0]; p.walk.seg = n.seg; p.walk.dir = n.end === 0 ? 1 : 0;
        return;
      }
      // gündelik davranış: ara sıra durup telefona bakar / yanındakiyle sohbet eder; yağmurda hızlanır; Jack'i tanıyanlar selam verir
      let sp = p.walkSpeed * (g.rain > 0.3 ? 1.45 : 1);
      if (p.state === 'walk' && !p.pause && Math.random() < dt * 0.025) { const buddy = g.peds.find(q => q !== p && q.role === 'civ' && q.state === 'walk' && !q.pause && Math.hypot(q.x - p.x, q.z - p.z) < 3);
        p.pause = 3 + Math.random() * 6; p.pauseKind = buddy && g.rain < 0.3 ? 'chat' : (g.rain > 0.3 ? 'phone' : ['phone', 'phone', 'smoke', 'watch', 'look'][(Math.random() * 5) | 0]); if (p.pauseKind === 'chat') { buddy.pause = p.pause; buddy.pauseKind = 'chat'; p.faceTo(Math.atan2(buddy.x - p.x, buddy.z - p.z), 1); buddy.faceTo(Math.atan2(p.x - buddy.x, p.z - buddy.z), 1); if (Math.random() < 0.5) p.say(this.chatLine(), 2.5); } }
      if (p.pause > 0) { p.pause -= dt; p.move(0, 0, 0, dt); p.gest = p.pauseKind === 'chat' ? null : p.pauseKind; if (p.pause <= 0) p.gest = null; return; }
      if (!p.greeted && Math.random() < dt * 0.5 && !g.playerCar && Math.hypot(pl.x - p.x, pl.z - p.z) < 4 && g.police.stars === 0) { p.greeted = true; const L = this.greetLine(); if (L) { p.say(L, 2.4); p.faceTo(Math.atan2(pl.x - p.x, pl.z - p.z), 1); } }
      // karşıdan karşıya geçerken araç yaklaşıyorsa bekle
      if (s.cross) for (const v of g.vehicles) if (v.speed > 4 && Math.hypot(v.x - p.x, v.z - p.z) < 14) { sp = 0; break; }
      if (p.state === 'idle') sp = 0;
      p.move(ox - p.x, oz - p.z, sp, dt);
      return;
    }
    if (p.gest && p.state !== 'walk' && p.state !== 'idle') { p.gest = null; p.callT = 0; }
    if (p.state === 'flee') {
      // herkes kendi yönüne kaçar: tehlikeden uzağa ama kişiye özel açıyla (sürü gibi değil), farklı hızlarda
      const f = p.fleeFrom || pl; let dx = p.x - f.x, dz = p.z - f.z; const d = Math.hypot(dx, dz) || 1;
      if (p.fleeJit === undefined || p.stateT < 0.05) { p.fleeJit = (Math.random() - 0.5) * 2.2; p.fleeSp = 4.6 + Math.random() * 2.2; }
      const c = Math.cos(p.fleeJit), sn = Math.sin(p.fleeJit), ux = d > 0.01 ? dx / d : Math.cos(p.fleeJit), uz = d > 0.01 ? dz / d : Math.sin(p.fleeJit); let mx = ux * c - uz * sn, mz = ux * sn + uz * c;
      // çok uzaklaşınca ya da 6 sn sonra yavaşlar, sonra kaldırıma döner
      const calm = d > 22 || p.stateT > 6; p.move(mx, mz, calm ? 2.2 : p.fleeSp, dt);
      if ((p.stateT > 4 + Math.random() * 2 && d > 20) || p.stateT > 10) { p.state = 'walk'; p.stateT = 0; p.fleeJit = undefined; this.reattach(p); }
      return;
    }
    if (p.state === 'fight') return this.updateFighter(p, dt, p.target || pl);
    if (p.state === 'talk') { p.move(0, 0, 0, dt); p.faceTo(Math.atan2(pl.x - p.x, pl.z - p.z), dt); if (p.stateT > 4) { p.state = 'walk'; p.stateT = 0; } return; }
    if (p.state === 'cower') { p.move(0, 0, 0, dt); if (p.stateT > 3) { p.state = 'flee'; p.stateT = 0; } return; }
  }
  reattach(p) {
    let best = -1, bd = 1e9; const segs = this.world.sidewalkSegs;
    segs.forEach((s, i) => { if (s.cross) return; const d = Math.min(Math.hypot(s.ax - p.x, s.az - p.z), Math.hypot(s.bx - p.x, s.bz - p.z)); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) p.walk = { seg: best, dir: Math.random() < .5 ? 1 : 0, off: (Math.random() - .5) * 2.4 };
  }
  // Ortak dövüşçü YZ'si (çete, sinirli sivil, Tommy, yaya polis)
  updateFighter(p, dt, target, o = {}) {
    const g = this.game; if (!target || target.dead) { p.state = p.role === 'civ' ? 'walk' : 'idle'; p.move(0, 0, 0, dt); return; }
    const tx = target.vehicle ? target.vehicle.x : target.x, tz = target.vehicle ? target.vehicle.z : target.z;
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    const reach = target.vehicle ? target.vehicle.hx + 1.4 : 1.35;
    const runSp = o.speed || (p.role === 'gang' ? 6.6 : p.role === 'police' ? 6.4 : 5.8);
    if (p.attackT >= 0) { p.faceTo(Math.atan2(dx, dz), dt, 8); return; }
    if (d > reach) {
      // jetonu olmayan yakına gelmesin, etrafında dolaşsın
      if (target.isPlayer && !g.tokens.has(p) && g.tokens.size >= 2 && d < 4) {
        const ang = Math.atan2(p.x - tx, p.z - tz) + dt * 0.8; p.move(tx + Math.sin(ang) * 3.2 - p.x, tz + Math.cos(ang) * 3.2 - p.z, 2.5, dt, false); p.faceTo(Math.atan2(dx, dz), dt); return;
      }
      p.move(dx, dz, d < 4 ? Math.min(runSp, 3.5) : runSp, dt);
      return;
    }
    p.move(0, 0, 0, dt); p.faceTo(Math.atan2(dx, dz), dt);
    p.cool = (p.cool || 0) - dt;
    if (p.cool <= 0) {
      if (target.isPlayer && !target.vehicle) { if (g.tokens.size >= 2 && !g.tokens.has(p)) return; g.tokens.add(p); p.tokenT = 1.2; }
      if (p.startAttack()) { p.cool = 0.7 + Math.random() * 0.9; g.audio.whoosh(); }
    }
  }
}
Population.prototype.updateShooter = function (p, dt, target) {
  const g = this.game; if (!target || target.dead) { p.move(0, 0, 0, dt); return; }
  const tx = target.vehicle ? target.vehicle.x : target.x, tz = target.vehicle ? target.vehicle.z : target.z; const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  p.strafe = p.strafe ?? (Math.random() < .5 ? 1 : -1); p.aiming = d < 22;
  if (d > 16) p.move(dx, dz, 5.2, dt);
  else if (d < 7) p.move(-dx, -dz, 3.5, dt, false);
  else { if (Math.random() < dt * 0.4) p.strafe *= -1; p.move(-dz * p.strafe, dx * p.strafe, 2.2, dt, false); }
  p.faceTo(Math.atan2(dx, dz), dt, 10);
  p.shootT = (p.shootT ?? 1 + Math.random()) - dt;
  if (d < 22 && p.shootT <= 0 && g.world.statics.raycast(p.x, p.z, dx / (d || 1), dz / (d || 1), d) >= d - 1) { p.shootT = 0.9 + Math.random() * 1.1; g.combat.fire(p, dx, dz, 0.06); }
};
const MIX = {
  oakridge: [['motor', 5], ['scooter', 2], ['sedan', 26], ['hatch', 16], ['pickup', 16], ['wagon', 10], ['muscle', 7], ['coupe', 6], ['suv', 8], ['truck', 5], ['taxi', 4], ['sports', 2], ['compact', 6], ['jeep', 5], ['minivan', 6], ['convertible', 3], ['hotrod', 1]],
  boston: [['motor', 5], ['scooter', 6], ['sedan', 22], ['hatch', 16], ['taxi', 12], ['suv', 12], ['wagon', 6], ['coupe', 7], ['sports', 4], ['bus', 5], ['truck', 6], ['van', 5], ['muscle', 3], ['compact', 8], ['minivan', 7], ['convertible', 4], ['limo', 2], ['firetruck', 1]],
  trabzon: [['bavaria_330', 2], ['volta_3', 1], ['stellar_g', 0.6], ['raptor_x', 0.5], ['quadra_rs3', 0.5], ['stellar_c63', 1], ['bavaria_m5c', 1], ['quadra_rs', 1], ['volta_v', 1], ['falcon_gt', 0.5], ['motor', 7], ['scooter', 9], ['hatch', 18], ['sedan', 16], ['classic', 14], ['taxi', 12], ['van', 12], ['bus', 5], ['pickup', 8], ['truck', 6], ['suv', 6], ['wagon', 3], ['compact', 10], ['minivan', 6], ['jeep', 4], ['firetruck', 1]],
  yayla: [['motor', 8], ['pickup', 30], ['suv', 25], ['classic', 20], ['van', 15], ['hatch', 10], ['jeep', 22]],
};
export function pickKind(w) { const m = MIX[w] || MIX.oakridge; let t = Math.random() * m.reduce((a, b) => a + b[1], 0); for (const [k, n] of m) { if ((t -= n) <= 0) return k; } return 'sedan'; }
export { ANGRY, FLEE, CAR_COLORS };
