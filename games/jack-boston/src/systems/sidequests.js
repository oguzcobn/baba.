// YAN GÖREVLER: Taksicilik, Paramedik (J ile araçtan başlar), Sokak Yarışları (başlangıç noktaları), Koleksiyon eşyaları
// Seviyeler 1-10, kayıtlı ilerleme, haritada ikonlar. Hikâye görevi sürerken kapalı.
import * as THREE from 'three';
import { axes } from '../physics/collide.js?v=22';

const COLLECT = { oakridge: { n: 'Deniz Kabuğu', icon: '🐚', color: 0xffc9d6 }, boston: { n: 'Grafiti', icon: '🎨', color: 0x6af0ff }, trabzon: { n: 'Fındık Kesesi', icon: '🌰', color: 0xc8a060 } };
const RACES = {
  oakridge: [{ id: 'oak_sanayi', name: 'Sanayi Gece Yarışı', loc: 'meetup', len: 8, base: 800, desc: 'Klasik kontrol noktası yarışı' }, { id: 'oak_meydan', name: 'Kasaba Turu', loc: 'square', len: 10, base: 900, desc: 'Dar sokaklar, keskin virajlar' }, { id: 'oak_fener', name: 'Sahil Feneri Sprinti', loc: 'lighthouse', len: 13, base: 1300, desc: 'Uzun sprint, yüksek hız' }, { id: 'oak_tepe', name: 'Tepe Kralı', loc: 'hilltop', len: 11, base: 1600, desc: 'Rakipler daha güçlü', hard: 1 }],
  boston: [{ id: 'bos_stadium', name: 'Stadyum Turu', loc: 'stadium', len: 9, base: 1200, desc: 'Geniş caddeler' }, { id: 'bos_liman', name: 'Liman Gece Koşusu', loc: 'harborDrop', len: 12, base: 1800, desc: 'Konteynerler arasında' }, { id: 'bos_kampus', name: 'Kampüs Sprinti', loc: 'arrival', len: 14, base: 2200, desc: 'Uzun ve zorlu', hard: 1 }],
  trabzon: [{ id: 'tz_sahil', name: 'Sahil Yolu Sprinti', loc: 'liman', len: 12, base: 1500, desc: 'Karadeniz sahil yolu boyunca' }, { id: 'tz_akyazi', name: 'Akyazı Turu', loc: 'papara', len: 10, base: 1400, desc: 'Stadyum çevresi' }, { id: 'tz_boztepe', name: 'Boztepe Tırmanışı', loc: 'boztepe', len: 9, base: 2400, desc: 'Bayır! Virajlı tırmanış', hard: 1 }],
};

export class SideQuests {
  constructor(game) {
    this.g = game; this.levels = { taxi: 0, para: 0, race: 0 }; this.collected = {}; this.active = null; this.items = []; this.done = {};
    game.side = this;
  }
  load(d) { if (!d) return; Object.assign(this.levels, d.levels || {}); this.collected = d.collected || {}; this.done = d.done || {}; }
  dump() { return { levels: this.levels, collected: this.collected, done: this.done }; }
  storyBusy() { return !!(this.g.mission && this.g.mission.active); }
  register() {
    const g = this.g;
    g.staticInteracts.push({ world: 'oakridge', r: 3, cond: () => g.player.hp < 100, pos: () => g.world.L.hospital, label: () => '[E] Muayene ol ($40 — canı doldur)', fn: () => this.heal(40) });
    g.staticInteracts.push({ world: 'boston', r: 3, cond: () => g.player.hp < 100, pos: () => g.world.L.hospital, label: () => '[E] Muayene ol ($60 — canı doldur)', fn: () => this.heal(60) });
    for (const [w, list] of Object.entries(RACES)) for (const R of list) g.staticInteracts.push({ world: w, r: 8, cond: () => !this.active && !this.storyBusy() && !!g.playerCar && (g.story.chapter || 1) >= 3 && !g.playerCar.isPolice, pos: () => g.world.L[R.loc], label: () => `[E] 🏁 ${R.name} — 1.lik ödülü ${g.cur}${this.racePrize(R).toLocaleString('tr-TR')}`, fn: () => this.startRace(R) });
  }
  heal(cost) { const g = this.g; if (g.money < cost) { g.ui.toast('Yeterli paran yok', 'bad'); return; } g.money -= cost; g.player.hp = 100; g.audio.pickup(); g.ui.toast('🏥 Muayene edildin — can doldu.', 'good'); }
  // ---------- dünya yüklenince: koleksiyon + taksi/ambulans araçları
  onWorld() {
    const g = this.g; for (const it of this.items) g.scene.remove(it.mesh); this.items = []; this.cancel();
    const w = g.worldName, C = COLLECT[w]; const L = g.world.L;
    for (const [k, kind] of [['ambulanceSpot', 'ambulance'], ['taxiSpot', 'taxi']]) if (L[k]) { const v = g.addVehicle({ x: L[k].x, z: L[k].z, a: L[k].a || 0, kind, color: kind === 'taxi' ? '#e8b730' : '#f4f4f0', parked: true }); v.persistent = true; }
    if (!C) return;
    const r = (() => { let s = 99 + w.length; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const segs = g.world.sidewalkSegs.filter(s => !s.cross); const got = new Set(this.collected[w] || []);
    for (let i = 0; i < 20; i++) {
      let x, z;
      if (w === 'oakridge' && i < 10) { x = -300 + r() * 600; z = 262 + r() * 28; }
      else { const s = segs[(r() * segs.length) | 0]; const t = r(); x = s.ax + (s.bx - s.ax) * t + (r() < .5 ? 2.2 : -2.2) * (s.az === s.bz ? 0 : 1); z = s.az + (s.bz - s.az) * t + (r() < .5 ? 2.2 : -2.2) * (s.az === s.bz ? 1 : 0); }
      if (got.has(i)) continue;
      const geo = w === 'boston' ? new THREE.PlaneGeometry(1.6, 1.1) : new THREE.ConeGeometry(0.35, 0.5, 6);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: C.color, transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
      m.position.set(x, g.world.heightAt(x, z) + 0.6, z); g.scene.add(m); this.items.push({ i, x, z, mesh: m });
    }
  }
  // ---------- ana güncelleme
  update(dt) {
    const g = this.g, I = g.input, w = g.worldName;
    for (const it of this.items) { it.mesh.rotation.y += dt * 2; it.mesh.position.y = g.world.heightAt(it.x, it.z) + 0.6 + Math.sin(performance.now() / 300 + it.i) * 0.15; }
    const pp = g.playerPos();
    for (const it of [...this.items]) if (Math.hypot(it.x - pp.x, it.z - pp.z) < 2.4) {
      g.scene.remove(it.mesh); this.items = this.items.filter(q => q !== it); (this.collected[w] ||= []).push(it.i); g.audio.pickup();
      const n = this.collected[w].length, C = COLLECT[w]; g.ui.toast(`${C.icon} ${C.n} ${n}/20`, 'good');
      if (n === 20 && !this.done['col_' + w]) { this.done['col_' + w] = 1; g.money += 5000; (g.story.memories ||= []).push(`${C.icon} 20 ${C.n} — tam koleksiyon`); g.ui.banner('KOLEKSİYON TAMAM', '#7bd389', '+$5.000'); }
      g.save({});
    }
    const car = g.playerCar;
    if (!this.active && car && !this.storyBusy() && (car.kind === 'taxi' || car.kind === 'ambulance')) {
      if (!g.ui._lp) g.ui.setPrompt(car.kind === 'taxi' ? '[J] Taksi işi başlat' : '[J] Paramedik görevi başlat');
      if (I.hit('j')) car.kind === 'taxi' ? this.startTaxi(car) : this.startPara(car);
    } else if (this.active && I.hit('j') && this.active.type !== 'race') this.cancel('İş bırakıldı');
    if (this.active) { if (this.storyBusy()) this.cancel(); else this.active.update(dt); }
  }
  hud(text) { this.g.ui.setObjective(text); }
  cancel(reason) { const a = this.active; if (!a) return; this.active = null; a.cleanup?.(); this.hud(''); this.g.ui.meter(null); if (reason) this.g.ui.toast(reason, 'warn'); }
  marker(x, z, c) { return this.g.addMarker(x, z, c); }
  randomSidewalk(minD, maxD) {
    const g = this.g, pp = g.playerPos(); const segs = g.world.sidewalkSegs.filter(s => !s.cross);
    for (let k = 0; k < 40; k++) { const s = segs[(Math.random() * segs.length) | 0]; const t = Math.random(); const x = s.ax + (s.bx - s.ax) * t, z = s.az + (s.bz - s.az) * t; const d = Math.hypot(x - pp.x, z - pp.z); if (d > minD && d < maxD) return { x, z }; }
    return { x: pp.x + 60, z: pp.z };
  }
  door(car) { const { rx, rz } = axes(car.a); return { x: car.x - rx * (car.hx + 0.85), z: car.z - rz * (car.hx + 0.85) }; }
  // ================= TAKSİ
  startTaxi(car) {
    const g = this.g, P = g.player.constructor; const lvl = this.levels.taxi; let fares = 0, pas = null, mk = null, t = 0, t0 = 0, phase = 'find', dest = null, hp0 = 0;
    const next = () => {
      const p = this.randomSidewalk(60, 220); pas = new P(g, { x: p.x, z: p.z, female: Math.random() < .5 }); pas.persistent = true; pas.noTalk = true; pas.state = 'idle'; pas.blip = '#ffd36a'; pas.ai = (dt) => pas.move(0, 0, 0, dt); g.peds.push(pas);
      mk = this.marker(p.x, p.z, 0xffd36a); phase = 'find'; t = 60 + lvl * 2; t0 = t;
    };
    this.active = {
      type: 'taxi', update: (dt) => {
        if (g.playerCar !== car) { this.cancel('Taksiden indin — iş bitti'); return; }
        t -= dt; g.ui.meter(Math.max(0, t / t0), `${phase === 'find' ? 'YOLCUYA' : 'VARIŞA'} ${Math.ceil(Math.max(0, t))} sn · ${fares} yolcu`);
        if (t <= 0) { this.cancel(`Süre doldu. Toplam ${fares} yolcu taşıdın.`); return; }
        if (phase === 'find') {
          this.hud(`🚕 Yolcuyu al (Taksi Sv.${lvl + 1}) — yanına yanaş ve dur`);
          if (Math.hypot(car.x - pas.x, car.z - pas.z) < 15 && car.speed < 3) { phase = 'board'; g.removeMarker(mk); }
        } else if (phase === 'board') {
          this.hud('Dur — yolcu biniyor…'); const d = this.door(car); pas.ai = (dt2) => { if (car.speed > 4) { pas.move(0, 0, 0, dt2); return; } pas.move(d.x - pas.x, d.z - pas.z, 3, dt2); };
          if (Math.hypot(d.x - pas.x, d.z - pas.z) < 1.4 && car.speed < 2.5) {
            pas.ai = null; pas.vehicle = car; car.passengers.push(pas); g.audio.door(); pas.blip = null;
            const nodes = g.world.nodes.filter(n => { const dd = Math.hypot(n.x - car.x, n.z - car.z); return dd > 150 && dd < 420; }); const n = nodes[(Math.random() * nodes.length) | 0] || g.world.nodes[0];
            dest = { x: n.x + 3.5, z: n.z + 3.5 }; mk = this.marker(dest.x, dest.z, 0xffd36a); t = 25 + Math.hypot(dest.x - car.x, dest.z - car.z) * (0.2 - lvl * 0.007); t0 = t; hp0 = car.hp; phase = 'ride';
            pas.say(['Acelem var!', 'Lütfen hızlı ama dikkatli.', 'Şehrin öbür ucuna, hadi!'][(Math.random() * 3) | 0], 2.5);
          }
        } else if (phase === 'ride') {
          this.hud(`🚕 Yolcuyu hedefe bırak — hasarsız sür, bahşiş artsın`);
          if (Math.hypot(car.x - dest.x, car.z - dest.z) < 9 && car.speed < 4) {
            g.removeMarker(mk); car.passengers = car.passengers.filter(q => q !== pas); pas.vehicle = null; const d = this.door(car); pas.x = d.x; pas.z = d.z; const pp = pas; setTimeout(() => g.removePed(pp), 4000); pas.ai = (dt2) => pp.move(1, 0, 1.4, dt2);
            const pay = Math.max(20, Math.round(40 + t * 2 + lvl * 8 - Math.max(0, hp0 - car.hp) * 1.5)); g.money += pay; fares++; g.audio.pickup(); g.ui.toast(`🚕 +$${pay}`, 'good');
            if (fares % 5 === 0 && this.levels.taxi < 9) { this.levels.taxi++; g.ui.banner(`TAKSİ SEVİYE ${this.levels.taxi + 1}`, '#ffd36a', 'Daha uzun süre, daha yüksek ücret'); }
            next();
          }
        }
      }, cleanup: () => { if (mk) g.removeMarker(mk); if (pas) { if (pas.vehicle) { car.passengers = car.passengers.filter(q => q !== pas); pas.vehicle = null; } g.removePed(pas); } g.save({}); },
    };
    g.ui.toast('🚕 Taksi işi başladı. Bırakmak için tekrar <b>J</b>.'); next();
  }
  // ================= PARAMEDİK
  startPara(car) {
    const g = this.g, P = g.player.constructor, L = g.world.L; if (!L.hospital) { g.ui.toast('Bu haritada hastane yok'); return; }
    const lvl = this.levels.para; let saved = 0, pat = null, mk = null, phase = 'find', t = 0, t0 = 0, life = 100, lastHp = car.hp;
    car.siren = true;
    const next = () => { const p = this.randomSidewalk(60, 200); pat = new P(g, { x: p.x, z: p.z }); pat.persistent = true; pat.noTalk = true; pat.hp = 1; pat.knock(0, 0.1, 0.5); pat.getUpT = 9999; pat.blip = '#ff6a6a'; g.peds.push(pat); mk = this.marker(p.x, p.z, 0xff6a6a); phase = 'find'; t = 55 - lvl * 2; t0 = t; life = 100; };
    this.active = {
      type: 'para', update: (dt) => {
        if (g.playerCar !== car) { this.cancel('Ambulanstan indin — görev bitti'); return; }
        t -= dt; if (car.hp < lastHp) { life -= (lastHp - car.hp) * 2.2; lastHp = car.hp; }
        g.ui.meter(Math.max(0, Math.min(t / t0, life / 100)), `HASTA ${Math.max(0, Math.round(life))}% · ${Math.ceil(Math.max(0, t))} sn · kurtarılan ${saved}`);
        if (t <= 0 || life <= 0) { this.cancel(`Hasta kaybedildi. Bugün ${saved} kişi kurtardın.`); return; }
        if (phase === 'find') { this.hud(`🚑 Yaralıya ulaş (Paramedik Sv.${lvl + 1})`); if (Math.hypot(car.x - pat.x, car.z - pat.z) < 9 && car.speed < 3) { g.removeMarker(mk); phase = 'load'; t += 2; } }
        else if (phase === 'load') { this.hud('Sedyeyle yükleniyor…'); pat.loadT = (pat.loadT || 0) + dt; if (pat.loadT > 1.5) { pat.vehicle = car; car.passengers.push(pat); pat.blip = null; mk = this.marker(L.hospital.x, L.hospital.z, 0xff6a6a); t = 20 + Math.hypot(L.hospital.x - car.x, L.hospital.z - car.z) * (0.17 - lvl * 0.005); t0 = t; lastHp = car.hp; phase = 'drive'; g.audio.door(); } }
        else if (phase === 'drive') {
          this.hud('🚑 Hastaneye yetiştir — sert çarpışmalar hastaya zarar verir!');
          if (Math.hypot(car.x - L.hospital.x, car.z - L.hospital.z) < 10 && car.speed < 4) {
            g.removeMarker(mk); car.passengers = car.passengers.filter(q => q !== pat); g.removePed(pat); pat = null; saved++;
            const pay = Math.round(60 + lvl * 15 + life * 0.6); g.money += pay; g.audio.pickup(); g.ui.toast(`🚑 Hasta kurtarıldı! +$${pay}`, 'good'); g.story.peaceRep += 1;
            if (saved % 4 === 0 && this.levels.para < 9) { this.levels.para++; g.ui.banner(`PARAMEDİK SEVİYE ${this.levels.para + 1}`, '#ff8a8a'); }
            car.repair(); lastHp = car.hp; next();
          }
        }
      }, cleanup: () => { car.siren = false; if (mk) g.removeMarker(mk); if (pat) { car.passengers = car.passengers.filter(q => q !== pat); g.removePed(pat); } g.save({}); },
    };
    g.ui.toast('🚑 Paramedik görevi başladı. Bırakmak için <b>J</b>.'); next();
  }
  // ================= SOKAK YARIŞI
  raceMult() { return this.g.story.tlConverted ? 35 : 1; }
  racePrize(R) { return Math.round(R.base * (1 + this.levels.race * 0.2) * this.raceMult()); }
  raceList() { return (RACES[this.g.worldName] || []).map(R => ({ ...R, prize: this.racePrize(R), won: !!this.done['race_' + R.id] })); }
  startRace(R) {
    const g = this.g, car = g.playerCar; if (!car) return; const W = g.world; const lvl = this.levels.race + (R.hard || 0);
    let seed = [...R.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    // başlangıca yakın düğümden rastgele yürüyüşle kontrol noktaları
    let cur = W.nodes.reduce((b, n) => Math.hypot(n.x - car.x, n.z - car.z) < Math.hypot(b.x - car.x, b.z - car.z) ? n : b, W.nodes[0]); let prev = null; const cps = [];
    for (let k = 0; k < (R.len || 8); k++) { const opts = cur.links.filter(i => i !== prev?.id && !cps.some(c => c.x === W.nodes[i].x && c.z === W.nodes[i].z)); const pick = opts.length ? opts : cur.links.filter(i => i !== prev?.id); const nx = W.nodes[pick[(rnd() * pick.length) | 0] ?? prev.id]; prev = cur; cur = nx; cps.push({ x: cur.x, z: cur.z }); }
    const kinds = lvl >= 4 ? ['sports', 'muscle', 'sports'] : lvl >= 2 ? ['coupe', 'muscle', 'sports'] : ['coupe', 'hatch', 'muscle']; const ais = [];
    const { fx, fz, rx, rz } = axes(car.a);
    for (let k = 0; k < 3; k++) {
      const v = g.addVehicle({ kind: kinds[k], color: ['#8e2f2f', '#2f5a4a', '#c9a646'][k], x: car.x + rx * (k - 1) * 3.2 * (k === 1 ? 0 : 1) - fx * (6 + k * 5) + (k === 1 ? rx * 3.2 : 0), z: car.z + rz * (k - 1) * 3.2 * (k === 1 ? 0 : 1) - fz * (6 + k * 5) + (k === 1 ? rz * 3.2 : 0), a: car.a });
      const d = new (g.player.constructor)(g, { x: v.x, z: v.z }); d.vehicle = v; v.driver = d; g.peds.push(d); v.persistent = true;
      const ai = { cp: 0, skill: 0.82 + lvl * 0.02 + k * 0.03, fn: (dt) => { if (count > 0) { v.in.brake = 1; v.in.throttle = 0; return; } const c = cps[ai.cp]; if (!c) { v.in.throttle = 0; v.in.brake = 1; return; } if (Math.hypot(c.x - v.x, c.z - v.z) < 12) { ai.cp++; return; } const behind = ai.cp < pcp; g.pop.driveTo(v, c.x, c.z, 30 * ai.skill * (behind ? 1.12 : 0.97), dt, false); } };
      v.ai = { type: 'race', fn: ai.fn }; ais.push({ v, ai });
    }
    let pcp = 0, count = 3.5, mk = this.marker(cps[0].x, cps[0].z, 0x7bd389), t = 0; g.lockCar = true;
    this.active = {
      type: 'race', update: (dt) => {
        if (g.playerCar !== car) { this.cancel('Yarış iptal — araçtan indin'); return; }
        if (count > 0) { const c0 = Math.ceil(count); count -= dt; car.in.throttle = 0; car.in.brake = 1; if (Math.ceil(count) !== c0) { g.ui.banner(count > 0 ? String(Math.ceil(count)) : 'BAŞLA!', '#e7c77a'); g.audio.tone({ f0: count > 0 ? 600 : 1200, f1: count > 0 ? 600 : 1200, dur: 0.2, type: 'square', gain: 0.15 }); } return; }
        t += dt; const c = cps[pcp];
        if (Math.hypot(c.x - car.x, c.z - car.z) < 12) { pcp++; g.audio.tone({ f0: 900, f1: 1300, dur: 0.1, type: 'triangle', gain: 0.15 }); g.removeMarker(mk); if (pcp < cps.length) mk = this.marker(cps[pcp].x, cps[pcp].z, pcp === cps.length - 1 ? 0xff5050 : 0x7bd389); }
        const place = 1 + ais.filter(a => a.ai.cp > pcp || (a.ai.cp === pcp && cps[pcp] && Math.hypot(cps[pcp].x - a.v.x, cps[pcp].z - a.v.z) < Math.hypot(cps[pcp].x - car.x, cps[pcp].z - car.z))).length;
        this.hud(`🏁 ${R.name} — Kontrol ${Math.min(pcp + 1, cps.length)}/${cps.length} · Sıra: ${place}/4 · ${t.toFixed(1)} sn`);
        if (pcp >= cps.length) {
          const prize = Math.round(this.racePrize(R) * [1, 0.45, 0.15, 0][place - 1]); g.money += prize; if (place === 1) { this.done['race_' + R.id] = 1; g.story.streetRep = (g.story.streetRep ?? 10) + 2; }
          if (place === 1 && this.levels.race < 9) this.levels.race++;
          g.ui.banner(place === 1 ? 'KAZANDIN!' : `${place}. OLDUN`, place === 1 ? '#7bd389' : '#e7c77a', prize ? `+${g.cur}${prize.toLocaleString('tr-TR')}` : 'Bir dahaki sefere');
          if (place === 1 && R.id === 'oak_sanayi' && !this.done.oakRace) { this.done.oakRace = 1; (g.story.memories ||= []).push('🏁 Oakridge sanayi gece yarışı kupası'); }
          this.cancel();
        }
      }, cleanup: () => { g.lockCar = false; g.removeMarker(mk); for (const a of ais) setTimeout(() => g.removeVehicle(a.v), 3000); g.save({}); },
    };
    g.ui.toast('🏁 Hazır ol!');
  }
}
