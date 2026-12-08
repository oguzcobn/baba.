// TRABZON SİSTEMLERİ: Bölgecilik (kurgusal çeteler, ekip), Camiler & namaz, Papara Park maçı, hastane, ezan, Trabzon yan işleri.
// Not: Çeteler tamamen kurgusaldır. Mahallelerin sakinleri sıcak, misafirperver insanlar olarak gösterilir; çete küçük bir azınlıktır.
import * as THREE from 'three';
import { tzTalk, tzLine } from '../world/trabzon_dialog.js?v=78';
import { Ped } from '../entities/ped.js?v=78';

export const GANGS = {
  yali: { name: 'Yalı Kurtları', color: '#3a7ac8', look: () => ({ skin: '#e0b898', hair: '#1a1a1a', shirt: ['#1e3a5a', '#2a2a2e', '#34506e'][(Math.random() * 3) | 0], pants: '#1a1a1e', shirtKind: 'jacket', beard: Math.random() < .5 }) },
  tepe: { name: 'Tepe Uşakları', color: '#c8a030', look: () => ({ skin: '#e6c0a0', hair: '#3a2a1a', shirt: ['#5a4a1e', '#3a3a2a', '#6a5a2a'][(Math.random() * 3) | 0], pants: '#2a2a2a', shirtKind: 'hoodie', beard: Math.random() < .4 }) },
};
const JACK_COLOR = '#7bd389';
const CREW_LOOK = () => ({ skin: '#e0b898', hair: '#2a1a10', shirt: ['#6e1a2e', '#4aa3d9'][(Math.random() * 2) | 0], pants: '#2a3a4a', shirtKind: 'stripes' });
// Kasım–Aralık Trabzon namaz vakitleri (yaklaşık; araştırma notları)
const VAKIT = [[6.0, 'Sabah'], [12.33, 'Öğle'], [14.83, 'İkindi'], [16.92, 'Akşam'], [18.42, 'Yatsı']];
const TEAMS = ['Anadolu Yıldızları', 'Marmara Kartalları', 'Ege Gücü', 'Başkent Spor', 'Toros Kaplanları', 'Boğaziçi FK'];
const TS_PLAYERS = ['Kerem Uzun', 'Hamsi Yusuf', 'Emre Boztepe', 'Batuhan Kalkan', 'Onur Değirmen', 'Serkan Faroz', 'Cemil Yayla', 'Mert Kemençe'];
const INNER = ['(içinden) Sessizlik… Boston\'da hiç bu kadar sessiz olmamıştım.', '(içinden) Yüzümü yıkayan su soğuktu. Ama içim ısındı.', '(içinden) Ne istediğimi bilmeden dua ettim. Belki de sadece teşekkür ettim.', '(içinden) Yanımdaki yaşlı adam bana gülümsedi. Dilimi bilmiyordu ama anladı.', '(içinden) Annem burada olsa ne derdi acaba?'];

export class TrabzonSys {
  constructor(game) {
    this.g = game; game.turf = this; game.tz = this;
    this.owner = { faroz: 'yali', erdogdu: 'tepe' }; this.gangPeds = []; this.crew = []; this.crewIdle = []; this.war = null; this.lastPray = -999; this.lastVakit = null; this.match = null; this.matches = { w: 0, d: 0, l: 0, seen: 0 }; this.lastMatchDay = -1; this.job = null; this.lvl = { hamsi: 0, ekmek: 0, findik: 0, cay: 0 }; this.lastIncomeDay = null; this.hostileZone = null;
  }
  load(d) { if (!d) return; Object.assign(this.owner, d.owner || {}); Object.assign(this.matches, d.matches || {}); Object.assign(this.lvl, d.lvl || {}); }
  dump() { return { owner: this.owner, matches: this.matches, lvl: this.lvl }; }
  get active() { const g = this.g; return g.worldName === 'trabzon' || g.worldName === 'yayla'; }
  storyBusy() { return !!(this.g.mission && this.g.mission.active); }
  gangsOn() { return (this.g.story.chapter || 0) >= 7; }
  register() {
    const g = this.g, S = g.staticInteracts;
    S.push({ world: 'trabzon', r: 3.5, cond: () => g.player.hp < 100, pos: () => g.world.L.hospital, label: () => '[E] Muayene ol (₺150 — canı doldur)', fn: () => g.side?.heal(150) });
    for (const w of ['trabzon', 'yayla']) S.push({ world: w, r: 5, cond: () => !g.playerCar && !this.match && !g.cutscene && !!this.nearMosque(5), pos: () => this.nearMosque(5)?.door, label: () => g.police.stars > 0 ? '🕌 Aranırken camiye giremezsin' : (performance.now() / 1000 - this.lastPray < 60 ? '🕌 Biraz önce namaz kıldın' : '[E] 🕌 Abdest al ve namaz kıl'), fn: () => this.pray(this.nearMosque(5)) });
    S.push({ world: 'trabzon', r: 5, cond: () => !g.playerCar && !this.match && !this.storyBusy(), pos: () => g.world.L.gise, label: () => this.lastMatchDay === this.dayKey() ? '⚽ Bugünkü maç oynandı — yarın yine gel' : (g.time < 11 || g.time > 21 ? '⚽ Gişe kapalı (11:00–21:00)' : '[E] ⚽ Maç bileti al (₺300) — Papara Park'), fn: () => this.buyTicket() });
    S.push({ world: 'trabzon', r: 5, cond: () => !g.playerCar && !this.job && !this.storyBusy(), pos: () => g.world.L.balikPazari, label: () => `[E] 🐟 Hamsi teslimatı — Seviye ${this.lvl.hamsi + 1}`, fn: () => this.startDelivery('hamsi') });
    S.push({ world: 'trabzon', r: 5, cond: () => !g.playerCar && !this.job && !this.storyBusy(), pos: () => g.world.L.firin, label: () => `[E] 🍞 Vakfıkebir ekmeği dağıt — Seviye ${this.lvl.ekmek + 1}`, fn: () => this.startDelivery('ekmek') });
    S.push({ world: 'yayla', r: 5, cond: () => !this.job && !this.storyBusy(), pos: () => g.world.L.serender, label: () => `[E] 🌰 Fındık hasadı — Seviye ${this.lvl.findik + 1}`, fn: () => this.startHarvest('findik') });
    S.push({ world: 'yayla', r: 5, cond: () => !this.job && !this.storyBusy(), pos: () => g.world.L.cayBahce, label: () => `[E] 🍃 Çay toplama — Seviye ${this.lvl.cay + 1}`, fn: () => this.startHarvest('cay') });
    for (const zid of ['faroz', 'erdogdu']) S.push({ world: 'trabzon', r: 6, cond: () => this.gangsOn() && !this.war && !this.storyBusy() && this.owner[zid] !== 'jack', pos: () => this.zoneCenter(zid), label: () => `[E] ⚔ ${GANGS[this.owner[zid]].name}'na meydan oku — bölgeyi al`, fn: () => this.startWar(zid) });
  }
  sleep(ms) { return new Promise(res => (this.timers ||= []).push({ t: (this.clock || 0) + ms / 1000, res })); }
  dayKey() { return (this.g.ui.day || 0) + ':' + Math.floor((this.g._days || 0)); }
  zone(x, z) { for (const Z of this.g.world.zones || []) if (x >= Z.x0 && x < Z.x1 && z >= Z.z0 && z < Z.z1) return Z; return null; }
  zoneCenter(id) { const Z = this.g.world.zones?.find(q => q.id === id); if (!Z) return null; return id === 'faroz' ? { x: -80, z: -140 } : { x: -200, z: 40 }; }
  nearMosque(r) { const p = this.g.player; for (const m of this.g.world.mosques || []) if (Math.hypot(m.door.x - p.x, m.door.z - p.z) < r) return m; return null; }
  onWorld() {
    const g = this.g; this.gangPeds = []; this.crewIdle = []; this.war = null; this.endJob(); this.lastVakit = null;
    if (this.active) { g.world.talk = (q, game) => tzTalk(q, game); g.world.L.firin = g.world.L.firin || (g.world.L.uzunSokak ? { x: -112, z: -50, name: 'Vakfıkebir Fırını' } : null); if (g.worldName === 'yayla') g.world.L.cayBahce = { x: -150, z: 150, name: 'Çay Bahçesi' }; }
    this.crew = this.crew.filter(c => g.peds.includes(c));
  }
  // ================================================================= ANA DÖNGÜ
  update(dt) {
    this.clock = (this.clock || 0) + dt; if (this.timers?.length) { const due = this.timers.filter(t => t.t <= this.clock); this.timers = this.timers.filter(t => t.t > this.clock); due.forEach(t => t.res()); }
    const g = this.g; if (!this.active) return; const p = g.player, pp = g.playerPos();
    // ezan
    const vk = VAKIT.find(([h]) => g.time >= h && g.time < h + 0.25); const key = vk ? vk[1] + Math.floor(g.time) : null;
    if (vk && key !== this.lastVakit) { this.lastVakit = key; if (this.lastVakit !== null && !g.cutscene) { g.audio.ezan(); g.ui.toast(`🕌 ${vk[1]} ezanı okunuyor — yakındaki camide namaz kılabilirsin.`); } }
    // cami avlusu: güvenli bölge
    const m = this.nearMosque(26); if (m && !g.playerCar && p.weapon !== 'fists') { p.setWeaponMesh('fists'); g.ui.toast('🕌 Cami avlusunda silah taşınmaz — silah kılıfta.'); }
    if (m && p.weapon !== 'fists') p.aiming = false;
    // bölge bilgisi
    const Z = this.zone(pp.x, pp.z); if (Z?.id !== this._lastZone) { this._lastZone = Z?.id; if (Z) { const o = this.owner[Z.id]; g.ui.toast(`📍 ${Z.name}` + (o && this.gangsOn() ? (o === 'jack' ? ' — <b style="color:' + JACK_COLOR + '">Senin bölgen</b>' : ` — <b style="color:${GANGS[o].color}">${GANGS[o].name}</b> bölgesi`) : '')); } }
    if (g.worldName === 'trabzon' && this.gangsOn() && !this.storyBusy()) this.manageGangs(dt, Z);
    this.updateCrew(dt);
    if (this.war) this.updateWar(dt);
    if (this.job) this.job.update(dt);
    // günlük gelir
    const dk = this.g.ui.day; if (this.lastIncomeDay === null) this.lastIncomeDay = dk; else if (dk !== this.lastIncomeDay) { this.lastIncomeDay = dk; const n = Object.values(this.owner).filter(o => o === 'jack').length; if (n) { g.money += n * 250; g.ui.toast(`💰 Bölgelerinden günlük gelir: ₺${n * 250}`, 'good'); } }
    if (I_hit(g, 'g')) this.crewKey();
  }
  // ================================================================= ÇETELER
  manageGangs(dt, Z) {
    const g = this.g; this.gangPeds = this.gangPeds.filter(q => g.peds.includes(q));
    for (const q of this.gangPeds) if (!q.dead && Math.hypot(q.x - g.player.x, q.z - g.player.z) > 140) { q.dispose(); g.peds.splice(g.peds.indexOf(q), 1); }
    this.gangPeds = this.gangPeds.filter(q => g.peds.includes(q));
    if (Z?.gang && this.owner[Z.id] !== 'jack' && !this.war) {
      const alive = this.gangPeds.filter(q => !q.dead && q.zone === Z.id); this._sp = (this._sp || 0) - dt;
      if (alive.length < 4 && this._sp <= 0) { this._sp = 4; const s = this.randPoint(Z, 25, 60); if (s) this.spawnGang(this.owner[Z.id], s.x, s.z, Z.id, false); }
    }
    if (Z && this.owner[Z.id] === 'jack') { this.crewIdle = this.crewIdle.filter(q => g.peds.includes(q) && !q.dead); if (this.crewIdle.length < 2 && Math.random() < dt * 0.3) { const s = this.randPoint(Z, 15, 45); if (s) { const c = this.spawnPed({ x: s.x, z: s.z, role: 'crew', look: CREW_LOOK(), hp: 90, weapon: Math.random() < .3 ? 'bat' : 'fists' }); c.noTalk = true; c.ai = (dt) => { c.move(0, 0, 0, dt); }; c.say('Abi, ekip lazım mı? [G]', 3); this.crewIdle.push(c); } } }
  }
  randPoint(Z, dmin, dmax) { const g = this.g; for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, d = dmin + Math.random() * (dmax - dmin); const x = g.player.x + Math.cos(a) * d, z = g.player.z + Math.sin(a) * d; if (x < Z.x0 || x > Z.x1 || z < Z.z0 || z > Z.z1) continue; if (g.world.statics.query(x, z, 1.2, []).length) continue; return { x, z }; } return null; }
  spawnPed(o) { const g = this.g; const p = new Ped(g, { ...o, persistent: true }); g.peds.push(p); return p; }
  spawnGang(gid, x, z, zid, hostile) {
    const g = this.g; const G = GANGS[gid]; const armed = this.g.story.chapter >= 8 && Math.random() < 0.3;
    const q = this.spawnPed({ x, z, role: 'gang', look: G.look(), hp: 70, weapon: armed ? 'pistol' : Math.random() < .35 ? 'bat' : 'fists' }); q.zone = zid; q.gang = gid; q.blip = G.color; q.dmgMul = 0.7; q.hp0 = q.hp; q.noTalk = false; q.lines = null;
    if (!hostile) { q.ai = (dt) => { q.move(0, 0, 0, dt); const d = Math.hypot(g.player.x - q.x, g.player.z - q.z); if (d < 9) q.faceTo(Math.atan2(g.player.x - q.x, g.player.z - q.z), dt); if (d < 6 && !q.bubble && Math.random() < dt * 0.4) q.say(tzLine('cete'), 3); if (q.hp < q.hp0 || (g.player.aiming && d < 18)) this.provoke(zid); }; }
    else q.target = g.player;
    this.gangPeds.push(q); return q;
  }
  provoke(zid) { const g = this.g; for (const q of this.gangPeds) if (q.zone === zid && !q.dead && q.ai) { q.ai = null; q.target = g.player; q.state = 'fight'; } if (this.hostileZone !== zid) { this.hostileZone = zid; g.ui.toast('⚠ Çete sana saldırıyor!', 'bad'); } }
  // ---------- bölge savaşı (3 dalga)
  startWar(zid) {
    const g = this.g; const gid = this.owner[zid]; this.war = { zid, gid, wave: 0, foes: [], t: 0, runner: g.mission?.active ? g.mission : null }; for (const q of this.gangPeds) if (q.zone === zid && !q.dead) { q.ai = null; q.target = g.player; }
    g.ui.banner('BÖLGE SAVAŞI', GANGS[gid].color, `${GANGS[gid].name} — 3 dalgayı püskürt`); g.audio.horn();
    for (const c of this.crew) c.say('Arkandayuk abi!', 2.5);
  }
  updateWar(dt) {
    const g = this.g, W = this.war; W.foes = W.foes.filter(q => !q.dead && g.peds.includes(q)); const Z = g.world.zones.find(q => q.id === W.zid);
    const pp = g.playerPos(); if (!Z || pp.x < Z.x0 - 30 || pp.x > Z.x1 + 30 || pp.z < Z.z0 - 30 || pp.z > Z.z1 + 30 || g.player.dead) { g.ui.toast('Bölge savaşı kaybedildi — geri çekildin.', 'bad'); this.war = null; g.ui.setObjective(''); return; }
    if (!W.foes.length) {
      if (W.wave >= 3) { this.owner[W.zid] = 'jack'; this.war = null; g.story.streetRep = (g.story.streetRep || 0) + 6; g.story.peaceRep = (g.story.peaceRep || 0) - 2; g.ui.banner('BÖLGE SENİN', JACK_COLOR, Z.name + ' artık ' + GANGS[W.gid].name + '\'nın değil'); g.ui.setObjective(''); g.money += 1500; g.save?.({}); this.onTurfWon?.(W.zid); return; }
      W.t -= dt; if (W.t > 0) return; W.wave++; W.t = 3;
      for (let k = 0; k < 3 + W.wave; k++) {
        const s = this.randPoint(Z, 22, 45) || { x: g.player.x + 25, z: g.player.z };
        const foe = this.spawnGang(W.gid, s.x, s.z, W.zid, true);
        W.foes.push(foe);
        if (W.runner) W.runner.spawned.push(foe);
      }
      g.ui.toast(`Dalga ${W.wave}/3 geliyor!`, 'bad');
    }
    g.ui.setObjective(`⚔ Bölge savaşı — Dalga ${W.wave}/3 · Kalan: ${W.foes.length}`);
  }
  // ---------- ekip (en fazla 3)
  crewKey() {
    const g = this.g; const pp = g.player; const c = this.crewIdle.find(q => !q.dead && Math.hypot(q.x - pp.x, q.z - pp.z) < 4);
    if (c && this.crew.length < 3) { this.crewIdle = this.crewIdle.filter(q => q !== c); this.crew.push(c); c.blip = JACK_COLOR; c.say(['Tamam abi, gidelum!', 'Senunleyum uşağum!', 'Hadi bakalum!'][(Math.random() * 3) | 0], 2.5); c.ai = (dt) => this.crewAI(c, dt); g.ui.toast(`👥 Ekibe katıldı (${this.crew.length}/3)`, 'good'); return; }
    if (this.crew.length) { for (const q of this.crew) { q.ai = (dt) => q.move(0, 0, 0, dt); q.blip = null; q.say('Görüşürük abi.', 2); } this.crew = []; g.ui.toast('👥 Ekip dağıldı'); }
  }
  crewAI(c, dt) {
    const g = this.g, P = this.g.pop; let foe = null, fd = 18; for (const q of this.gangPeds) { if (q.dead || q.ai) continue; const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < fd) { fd = d; foe = q; } }
    if (foe) { c.target = foe; P.updateFighter(c, dt, foe); return; }
    const tx = g.playerPos().x, tz = g.playerPos().z, d = Math.hypot(tx - c.x, tz - c.z);
    if (d > 90) { c.x = tx + 3; c.z = tz + 3; }
    if (d > 3) c.move(tx - c.x, tz - c.z, d > 9 ? 6.4 : 3.8, dt); else c.move(0, 0, 0, dt);
  }
  updateCrew() { this.crew = this.crew.filter(c => !c.dead && this.g.peds.includes(c)); }
  drawMap(ctx, O) {
    if (!this.active || !this.gangsOn()) return; for (const Z of this.g.world.zones || []) { const o = this.owner[Z.id]; if (!o) continue; ctx.fillStyle = (o === 'jack' ? JACK_COLOR : GANGS[o].color) + '55'; ctx.fillRect(Z.x0 + O.ox, Z.z0 + O.oz, Z.x1 - Z.x0, Z.z1 - Z.z0); }
  }
  // ================================================================= NAMAZ
  async pray(m) {
    const g = this.g, p = g.player; if (!m || g.police.stars > 0 || performance.now() / 1000 - this.lastPray < 60) return;
    this.lastPray = performance.now() / 1000; g.cutscene = true; g.camOverride = { x: m.door.x, z: m.door.z, dist: 34 };
    const friday = g.ui.day === 5 && g.time > 11.5 && g.time < 14;
    // abdest
    const walk = async (x, z) => { for (let t = 0; t < 6 && Math.hypot(p.x - x, p.z - z) > 0.6; t += 1 / 30) { p.x += (x - p.x) * 0.12; p.z += (z - p.z) * 0.12; p.a = Math.atan2(x - p.x, z - p.z); await this.sleep(33); } };
    await walk(m.court.x, m.court.z); p.pose = 'abdest'; g.ui.toast('💧 Abdest alınıyor…'); await this.sleep(2600); p.pose = null;
    await walk(m.door.x, m.door.z + 2); g.ui.fade(0.8);
    await this.sleep(400);
    // içeride: cemaat sırası (cami önünde gösterim, kıble yönü kuzeyden güneye bakar)
    const row = []; const n = friday ? 10 : 3 + ((Math.random() * 4) | 0);
    for (let k = 0; k < n; k++) { const q = this.spawnPed({ x: m.door.x - n * 0.6 + k * 1.2 + (k >= n / 2 ? 1.4 : 0), z: m.door.z + 2, role: 'story', look: { skin: ['#e0b898', '#d8aa88', '#ecc8a6'][k % 3], hair: k % 3 ? '#3a2a1a' : '#bfbfbf', shirt: ['#5a5a6a', '#4a5a4a', '#e8e2d0', '#3a4258'][k % 4], pants: '#2a2a2e', shirtKind: 'shirt', beard: k % 2 === 0 } }); q.noTalk = true; q.a = Math.PI; q.ai = (dt) => q.move(0, 0, 0, dt, false); row.push(q); }
    p.x = m.door.x + 0.7; p.z = m.door.z + 2; p.a = Math.PI; const all = [p, ...row]; const pose = (s) => { for (const q of all) { q.pose = s; q.a = Math.PI; } };
    if (friday) g.ui.subtitle('İmam', 'Cuma hutbesi: "Komşusu açken tok yatan bizden değildir."', 4);
    for (const [s, t] of [['tekbir', 1.2], ['kiyam', 3.2], ['ruku', 2], ['kiyam', 1], ['secde', 2], ['oturus', 1.2], ['secde', 2], ['kiyam', 2.2], ['ruku', 1.6], ['secde', 1.8], ['oturus', 1], ['secde', 1.8], ['oturus', 2.8], ['dua', 3]]) { if (g.ui.skipAll) break; pose(s); await this.sleep(t * 1000); }
    pose(null); await g.ui.subtitle('Jack', INNER[(Math.random() * INNER.length) | 0], 3.6);
    if (row[0]) row[0].say(friday ? 'Cumanuz mübarek olsun uşağum.' : 'Allah kabul etsun evladum.', 3);
    await this.sleep(1500);
    for (const q of row) { q.dispose(); g.peds.splice(g.peds.indexOf(q), 1); }
    p.hp = 100; g.story.peaceRep = (g.story.peaceRep || 0) + 1; g.story.prayed = (g.story.prayed || 0) + 1; g.camOverride = null; g.cutscene = false; this.onPrayed?.(m, friday);
  }
  // ================================================================= MAÇ
  buyTicket() {
    const g = this.g; if (this.lastMatchDay === this.dayKey() || g.time < 11 || g.time > 21) return; if (g.money < 300) { g.ui.toast('Yeterli paran yok (₺300)', 'bad'); return; }
    g.money -= 300; this.lastMatchDay = this.dayKey(); this.watchMatch({});
  }
  async watchMatch({ opp, script }) {
    const g = this.g, L = g.world.L, C = L.paparaC; this.match = true; opp = opp || TEAMS[(Math.random() * TEAMS.length) | 0];
    await g.ui.fade(1.4, `⚽ Papara Park<br><small>Trabzonspor – ${opp}</small>`);
    if (g.playerCar) g.exitVehicle(); const back = { x: g.player.x, z: g.player.z }; g.player.x = C.x; g.player.z = C.z + 48; g.cutscene = true; g.camOverride = { x: C.x, z: C.z, dist: 95 };
    const mk = (x, z, shirt, gk) => { const q = this.spawnPed({ x, z, role: 'story', look: { skin: ['#e0b898', '#8a5a3a', '#ecc8a6'][(Math.random() * 3) | 0], hair: '#1a1a1a', shirt, pants: '#f2f2f2', shirtKind: gk ? 'shirt' : 'stripes' } }); q.noTalk = true; return q; };
    const home = [], away = []; for (let k = 0; k < 11; k++) { home.push(mk(C.x - 30 + (k ? (k % 4) * 8 : 0), C.z - 15 + (k ? Math.floor(k / 4) * 12 : 15), k ? '#6e1a2e' : '#e8b730', !k)); away.push(mk(C.x + 30 - (k ? (k % 4) * 8 : 0), C.z - 15 + (k ? Math.floor(k / 4) * 12 : 15), k ? '#f4f4f0' : '#2f8a4a', !k)); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffffff })); ball.position.set(C.x, 0.5, C.z); g.scene.add(ball);
    const bt = { x: C.x, z: C.z, vx: 0, vz: 0 };
    const ai = (q, i, team) => (dt) => { const hx = team === home ? -1 : 1; const gx = C.x + hx * 36; const isGK = i === 0; let tx, tz; if (isGK) { tx = gx; tz = Math.max(C.z - 7, Math.min(C.z + 7, bt.z)); } else { const near = team.slice(1).reduce((a, b) => Math.hypot(b.x - bt.x, b.z - bt.z) < Math.hypot(a.x - bt.x, a.z - bt.z) ? b : a); if (q === near) { tx = bt.x; tz = bt.z; } else { tx = C.x + hx * ((i % 4) * 8 - 6) + (bt.x - C.x) * 0.4; tz = C.z - 15 + Math.floor(i / 4) * 12 + (bt.z - C.z) * 0.3; } } const d = Math.hypot(tx - q.x, tz - q.z); q.move(tx - q.x, tz - q.z, d > 1 ? 5.5 : 0, dt); if (Math.hypot(q.x - bt.x, q.z - bt.z) < 1.1) { const ex = -hx, aim = C.x + ex * 40; const dx = aim - bt.x, dz = (C.z + (Math.random() - .5) * 18) - bt.z, l = Math.hypot(dx, dz); bt.vx = dx / l * (8 + Math.random() * 6); bt.vz = dz / l * (8 + Math.random() * 6); } };
    home.forEach((q, i) => q.ai = ai(q, i, home)); away.forEach((q, i) => q.ai = ai(q, i, away));
    let hs = 0, as = 0; const r = Math.random(); const target = script || (r < 0.5 ? [2, 1] : r < 0.78 ? [1, 1] : [0, 1]); const events = [];
    const goals = [...Array(target[0]).fill('h'), ...Array(target[1]).fill('a')].sort(() => Math.random() - .5); goals.forEach((s, k) => events.push({ t: 6 + k * (34 / Math.max(1, goals.length)) + Math.random() * 3, s }));
    let t = 0, ei = 0; const T = 46; g.audio.crowd(3, 0.2);
    while (true) { await this.sleep(33); { const dt = 1 / 30; t += dt; bt.x += bt.vx * dt; bt.z += bt.vz * dt; bt.vx *= 0.985; bt.vz *= 0.985; if (Math.abs(bt.z - C.z) > 23) bt.vz *= -1; if (Math.abs(bt.x - C.x) > 38) { bt.vx *= -0.6; bt.x = C.x + Math.sign(bt.x - C.x) * 37.5; }
      ball.position.set(bt.x, 0.5, bt.z); g.camOverride = { x: C.x + (bt.x - C.x) * 0.5, z: C.z + (bt.z - C.z) * 0.4, dist: 80 };
      if (ei < events.length && t > events[ei].t) { const e = events[ei++]; const h = e.s === 'h'; if (h) hs++; else as++; bt.x = C.x; bt.z = C.z; bt.vx = bt.vz = 0;
        const who = h ? TS_PLAYERS[(Math.random() * TS_PLAYERS.length) | 0] : opp; const min = Math.min(90, Math.round(t / T * 90));
        if (h) { g.audio.crowd(2.8, 0.45); g.ui.banner('GOOOL!', '#9fd4f5', `${min}' ${who} — Trabzonspor ${hs}–${as}`); g.fx.sparks(C.x, 4, C.z, 40, 0, 0, [0.43, 0.1, 0.18]); } else { g.audio.crowd(1.2, 0.12); g.ui.toast(`${min}' ${opp} golü… Tribün sustu. ${hs}–${as}`, 'bad'); } }
      g.ui.setObjective(`⚽ Trabzonspor <b>${hs} – ${as}</b> ${opp} · ${Math.min(90, Math.round(t / T * 90))}'`);
      if (t > T || g.ui.skipAll) break; } }
    if (g.ui.skipAll) { hs = target[0]; as = target[1]; }
    g.scene.remove(ball); for (const q of [...home, ...away]) { q.dispose(); g.peds.splice(g.peds.indexOf(q), 1); }
    g.camOverride = null; g.cutscene = false; g.ui.setObjective(''); this.match = null; const res = hs > as ? 'w' : hs === as ? 'd' : 'l'; this.matches[res]++; this.matches.seen++;
    g.player.x = L.papara.x + 6; g.player.z = L.papara.z + 6; g.camT.set(g.player.x, 0, g.player.z);
    await g.ui.fade(1.2, `MAÇ SONU: Trabzonspor ${hs} – ${as} ${opp}<br><small>${res === 'w' ? 'Şehir bordo-mavi! Konvoy başlıyor 🎺' : res === 'd' ? 'Bir puan da puandır, dedi yanındaki dayı.' : '"Seneye bizum sene" diyor herkes.'}</small>`);
    g.story.peaceRep = (g.story.peaceRep || 0) + 1; if (res === 'w') this.convoy();
    return { hs, as, res };
  }
  convoy() { const g = this.g; let k = 0; const iv = setInterval(() => { if (++k > 12 || g.worldName !== 'trabzon') { clearInterval(iv); return; } g.audio.horn(); for (const q of g.peds) if (q.role === 'civ' && !q.dead && Math.random() < 0.2) { q.say(['Bordo-mavi uçun canumu veririm!', 'Şampiyon Trabzon!', 'Ha bu sene bizum!'][(Math.random() * 3) | 0], 2.5); } }, 1500); g.ui.toast('🎺 Konvoy: Sahil yolunda korna sesleri, bayraklar…', 'good'); }
  // ================================================================= YAN İŞLER
  endJob(msg) { const g = this.g; if (!this.job) return; this.job.cleanup?.(); this.job = null; g.ui.setObjective(''); if (msg) g.ui.toast(msg); }
  startDelivery(kind) {
    const g = this.g; const lv = this.lvl[kind]; const n = 3 + Math.min(4, lv); const nodes = g.world.nodes.filter(q => q.z > -230 && q.z < 120 && q.x > -280 && q.x < 330);
    const stops = []; for (let k = 0; k < n; k++) { const q = nodes[(Math.random() * nodes.length) | 0]; stops.push({ x: q.x + 10.5, z: q.z + 10.5 }); }
    let i = 0, mk = g.addMarker(stops[0].x, stops[0].z, 0x9fd4f5); let time = 50 + n * 22; const pay = kind === 'hamsi' ? 220 : 160;
    const icon = kind === 'hamsi' ? '🐟' : '🍞'; g.ui.toast(`${icon} ${n} durak. Araçla ya da yaya, süre dolmadan teslim et!`, 'good');
    this.job = { cleanup: () => g.removeMarker(mk), update: (dt) => { time -= dt; const s = stops[i]; const pp = g.playerPos(); g.ui.setObjective(`${icon} ${kind === 'hamsi' ? 'Hamsi' : 'Ekmek'} teslimatı ${i}/${n} · ⏱ ${Math.ceil(time)} sn`); if (time <= 0) { this.endJob('⏱ Süre doldu — teslimat başarısız.'); return; }
      if (Math.hypot(pp.x - s.x, pp.z - s.z) < 7 && (!g.playerCar || g.playerCar.speed < 4)) { i++; g.audio.pickup(); g.ui.toast(kind === 'hamsi' ? ['"Ha bu hamsi taze mi uşağum? Taze taze!"', '"Hamsikoli yapacağuk, sağolasun!"', '"Ula Amerikalı hamsici mi oldi?"'][(Math.random() * 3) | 0] : ['"Vakfıkebir ekmeği gelmiş, sofra tamam!"', '"Kuymak da yaparuk şimdi!"'][(Math.random() * 2) | 0]); g.removeMarker(mk);
        if (i >= n) { const p2 = pay * n + lv * 150; g.money += p2; this.lvl[kind]++; this.endJob(); g.ui.banner('TESLİMAT TAMAM', '#7bd389', `+₺${p2} · Seviye ${this.lvl[kind]}`); g.save?.({}); return; } mk = g.addMarker(stops[i].x, stops[i].z, 0x9fd4f5); } } };
  }
  startHarvest(kind) {
    const g = this.g; const lv = this.lvl[kind]; const n = 8 + lv * 2; const C = kind === 'findik' ? g.world.L.serender : g.world.L.cayBahce; const items = [];
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, d = 8 + Math.random() * 32; const x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d; const m = new THREE.Mesh(kind === 'findik' ? new THREE.IcosahedronGeometry(1.1, 0) : new THREE.CylinderGeometry(0.9, 1.1, 1.1, 7), new THREE.MeshLambertMaterial({ color: kind === 'findik' ? 0x4f7a32 : 0x2f6a2a })); m.position.set(x, g.world.heightAt(x, z) + 0.7, z); g.scene.add(m); items.push({ x, z, m }); }
    let time = 40 + n * 5, got = 0; const icon = kind === 'findik' ? '🌰' : '🍃';
    g.ui.toast(kind === 'findik' ? '🌰 Fındık ocaklarını dolaş, yere düşenleri topla (yaya)!' : '🍃 Çay sıralarını dolaş, filizleri topla (yaya)!', 'good');
    this.job = { cleanup: () => { for (const it of items) g.scene.remove(it.m); }, update: (dt) => { time -= dt; g.ui.setObjective(`${icon} ${kind === 'findik' ? 'Fındık hasadı' : 'Çay toplama'} ${got}/${n} · ⏱ ${Math.ceil(time)} sn`); if (time <= 0) { this.endJob('⏱ Akşam oldu, hasat yarım kaldı.'); return; }
      if (g.playerCar) return; for (const it of [...items]) if (Math.hypot(it.x - g.player.x, it.z - g.player.z) < 2.2) { g.scene.remove(it.m); items.splice(items.indexOf(it), 1); got++; g.audio.pickup(); }
      if (!items.length) { const pay = (kind === 'findik' ? 90 : 70) * n; g.money += pay; this.lvl[kind]++; this.endJob(); g.ui.banner(kind === 'findik' ? 'HASAT TAMAM' : 'ÇAY TOPLANDI', '#7bd389', `+₺${pay} · "Eline sağlık uşağum!"`); g.save?.({}); } } };
  }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function I_hit(g, k) { return g.input.hit(k); }
