// RASTGELE OLAYLAR (GTA V "Random Events" tarzı): serbest dolaşımda ara ara yakınında bir şey olur.
// Mavi "!" ile işaretlenir; karışmak isteğe bağlıdır. Kapkaç, kaza/ilk yardım, yolda kalan sürücü, sokak kavgası, araba hırsızı.
import { Ped } from '../entities/ped.js?v=75';

const CIV = () => ({ skin: ['#f1c9a5', '#e0b898', '#c68e64', '#8a5a3a', '#ecc8a6'][(Math.random() * 5) | 0], hair: ['#1a1a1a', '#3a2a1a', '#6a3a22', '#b8864a', '#cfcfcf'][(Math.random() * 5) | 0], shirt: ['#5a7a4a', '#7a4a6b', '#3d6a8a', '#b86a3a', '#d9d4c7'][(Math.random() * 5) | 0], pants: '#2f3a4a', shirtKind: 'shirt' });
const THIEF = () => ({ skin: '#e0b898', hair: '#1a1a1a', shirt: '#1f1f22', pants: '#1a1a1e', shirtKind: 'hoodie' });
const LINES = {
  oakridge: { help: ['İmdat! Çantamı çaldı!', 'Hey! Durdurun şunu!'], thanks: ['Çok teşekkürler evlat!', 'Tanrı seni korusun!'], ride: 'Arabam bozuldu, beni şehre bırakır mısın?' },
  boston: { help: ['Hey! My bag! Somebody stop him!', 'Thief! Stop!'], thanks: ['Thanks, man! You\'re a lifesaver.', 'Wicked awesome, thank you!'], ride: 'Car broke down. Can you drop me off? I\'ll pay!' },
  trabzon: { help: ['Ula durdurun şunu! Çantamı aldi!', 'Hırsız var, yakalayun!'], thanks: ['Allah razı olsun uşağum!', 'Sağ olasun evladum, gel bir çay içelum!'], ride: 'Arabam yolda kaldi uşağum, beni bırakur musun?' },
};
const pick = (a) => a[(Math.random() * a.length) | 0];

export class Events {
  constructor(game) { this.g = game; game.events = this; this.t = 40; this.cur = null; this.done = 0; }
  busy() { const g = this.g; return !!(g.mission && g.mission.active) || g.cutscene || g.interiorMode || !!g.side?.active || !!g.tz?.war || !!g.tz?.job || g.police.stars > 0 || g.worldName === 'away' || g.worldName === 'camp'; }
  L() { return LINES[this.g.worldName] || LINES.oakridge; }
  mult() { return this.g.story.tlConverted ? 35 : 1; }
  spawnPed(o) { const g = this.g; const p = new Ped(g, { ...o, persistent: true }); g.peds.push(p); (this.cur.peds ||= []).push(p); return p; }
  sidewalkSpot(minD = 35, maxD = 80) { const g = this.g, pp = g.playerPos(); const segs = g.world.sidewalkSegs; for (let k = 0; k < 120; k++) { const s = segs[(Math.random() * segs.length) | 0]; if (!s || s.cross) continue; const t = Math.random(); const x = s.ax + (s.bx - s.ax) * t, z = s.az + (s.bz - s.az) * t; const d = Math.hypot(x - pp.x, z - pp.z); if (d > minD && d < maxD && !g.blockedAt(x, z, 0.6)) return { x, z }; } return null; }
  update(dt) {
    const g = this.g;
    if (this.cur) { if (this.busy() && !this.cur.allowBusy) { this.end(); return; } this.cur.update(dt); const pp = g.playerPos(); if (this.cur && Math.hypot(pp.x - this.cur.x, pp.z - this.cur.z) > 170) this.end(); return; }
    if (this.busy() || !g.world.sidewalkSegs?.length) return;
    this.t -= dt; if (this.t > 0) return; this.t = 55 + Math.random() * 70;
    const types = ['snatch', 'crash', 'ride', 'fight']; if (g.playerCar) types.push('carthief'); this.start(pick(types));
  }
  start(type) {
    const g = this.g; const s = this.sidewalkSpot(); if (!s) return;
    this.cur = { type, x: s.x, z: s.z, peds: [], cars: [], update: () => { } }; const E = this.cur; E.mk = g.addMarker(s.x, s.z, 0x4a9aff);
    const reward = (cash, rep, msg) => { const m = Math.round(cash * this.mult()); g.money += m; g.story.peaceRep = (g.story.peaceRep ?? 50) + rep; this.done++; g.story.eventsDone = (g.story.eventsDone || 0) + 1; g.audio.pickup(); g.ui.toast(`${msg} <b style="color:#7bd389">+${g.cur}${m.toLocaleString('tr-TR')}</b>`, 'good'); this.end(); if (g.suspendedMission) g.save({}); };
    if (type === 'snatch') {
      const v = this.spawnPed({ x: s.x, z: s.z, look: CIV(), female: Math.random() < 0.6 }); v.noTalk = true; const th = this.spawnPed({ x: s.x + 1.2, z: s.z + 0.8, look: THIEF() }); th.noTalk = true; th.hp = 35;
      v.ai = (dt) => { v.move(0, 0, 0, dt); v.faceTo(Math.atan2(th.x - v.x, th.z - v.z), dt); }; let ran = false, bag = false;
      E.update = (dt) => {
        const d = Math.hypot(g.player.x - th.x, g.player.z - th.z);
        if (!ran && Math.hypot(g.playerPos().x - s.x, g.playerPos().z - s.z) < 45) { ran = true; v.say(pick(this.L().help), 3); g.ui.toast('🔵 <b>Kapkaç!</b> Hırsızı yakala ve çantayı geri al.'); th.blip = '#ff4040'; }
        if (ran && !bag && !th.dead && !th.down) { const ax = th.x - g.player.x, az = th.z - g.player.z, l = Math.hypot(ax, az) || 1; th.move(ax / l, az / l, d < 12 ? 5.6 : 4.2, dt); E.mk.x = th.x; E.mk.z = th.z; E.mk.mesh.position.x = th.x; E.mk.mesh.position.z = th.z; }
        if (ran && !bag && (th.dead || th.down)) { bag = true; th.blip = null; g.ui.toast('👜 Çanta yerde — sahibine götür!'); E.mk.x = v.x; E.mk.z = v.z; E.mk.mesh.position.set(v.x, E.mk.mesh.position.y, v.z); }
        if (bag && Math.hypot(g.player.x - v.x, g.player.z - v.z) < 3) { v.say(pick(this.L().thanks), 3); reward(150, 3, '👜 Çanta sahibine döndü.'); }
        if (ran && !bag && d > 120) { g.ui.toast('Hırsız kaçtı…'); this.end(); }
      };
    } else if (type === 'crash') {
      const a = Math.random() * 6.28; const c1 = g.addVehicle({ kind: 'sedan', x: s.x + Math.cos(a) * 3, z: s.z + Math.sin(a) * 3, a, parked: true }); const c2 = g.addVehicle({ kind: 'hatch', x: s.x - Math.cos(a) * 3, z: s.z - Math.sin(a) * 3, a: a + 2, parked: true }); c1.hp = 25; c2.hp = 40; E.cars.push(c1, c2);
      const hurt = this.spawnPed({ x: s.x + 1, z: s.z + 2, look: CIV() }); hurt.noTalk = true; hurt.down = true; hurt.root.rotation.x = -Math.PI / 2; hurt.root.position.y = 0.2; hurt.ai = (dt) => { };
      let t = 0; E.update = (dt) => { const d = Math.hypot(g.player.x - hurt.x, g.player.z - hurt.z);
        if (d < 25 && !E.told) { E.told = 1; g.ui.toast('🔵 <b>Kaza!</b> Yaralıya ilk yardım yap: yanında dur ve <b>[E]</b> basılı tut.'); }
        if (d < 2.6 && !g.playerCar) { g.ui.setPrompt(`[E] İlk yardım ${Math.round(t / 4 * 100)}%`); if (g.input.down('e')) { t += dt; g.player.pose = 'abdest'; } else g.player.pose = null; if (t >= 4) { g.player.pose = null; hurt.down = false; hurt.root.rotation.x = 0; hurt.root.position.y = 0; hurt.say(pick(this.L().thanks), 3); reward(200, 4, '🩹 Hayat kurtardın.'); } } };
    } else if (type === 'ride') {
      const car = g.addVehicle({ kind: pick(['sedan', 'hatch', 'classic']), x: s.x + 2.6, z: s.z, a: 0, parked: true }); car.hp = 12; car.broken = false; E.cars.push(car);
      const p = this.spawnPed({ x: s.x, z: s.z, look: CIV(), female: Math.random() < 0.5 }); p.noTalk = true; p.ai = (dt) => { p.move(0, 0, 0, dt); p.faceTo(Math.atan2(g.player.x - p.x, g.player.z - p.z), dt); }; let phase = 0, dest = null, dmk = null;
      E.update = (dt) => {
        const pp = g.playerPos(), d = Math.hypot(pp.x - p.x, pp.z - p.z);
        if (phase === 0 && d < 30) { phase = 1; p.say(this.L().ride, 4); g.ui.toast('🔵 <b>Yolda kalan sürücü</b> — bir araçla yanına yanaş ve dur.'); }
        if (phase === 1 && g.playerCar && d < 9 && g.playerCar.speed < 2 && !g.playerCar.isPolice && !g.playerCar.K.bike) { phase = 2; p.vehicle = g.playerCar; g.playerCar.passengers.push(p); g.audio.door(); const pts = Object.values(g.world.L).filter(q => q && q.name && Math.hypot(q.x - pp.x, q.z - pp.z) > 150); dest = pick(pts.length ? pts : Object.values(g.world.L).filter(q => q && q.name)); g.removeMarker(E.mk); E.mk = null; dmk = g.addMarker(dest.x, dest.z, 0x4a9aff); E.dmk = dmk; g.ui.toast(`🚗 Yolcuyu <b>${dest.name}</b>'e bırak.`); }
        if (phase === 2) { if (!g.playerCar || !g.playerCar.passengers.includes(p)) { g.ui.toast('Yolcu indi…'); this.end(); return; } E.x = pp.x; E.z = pp.z; if (Math.hypot(pp.x - dest.x, pp.z - dest.z) < 12 && g.playerCar.speed < 2) { const v = g.playerCar; v.passengers = v.passengers.filter(q => q !== p); p.vehicle = null; p.x = v.x + 2.5; p.z = v.z; p.say(pick(this.L().thanks), 3); reward(180 + Math.random() * 120, 2, '🚗 Yolcu yerine ulaştı.'); } }
      };
    } else if (type === 'fight') {
      const vic = this.spawnPed({ x: s.x, z: s.z, look: CIV() }); vic.noTalk = true; vic.state = 'cower'; vic.ai = (dt) => { vic.move(0, 0, 0, dt); };
      const bullies = [0, 1].map(k => { const b = this.spawnPed({ x: s.x + 1.5 + k, z: s.z + 1, look: THIEF(), role: 'gang' }); b.hp = 45; b.dmgMul = 0.5; b.nonLethal = true; b.target = vic; b.ai = (dt) => { if (E.engaged) { b.ai = null; b.target = g.player; return; } g.pop.updateFighter(b, dt, vic); }; return b; });
      vic.hp = 9999;
      E.update = () => { const d = Math.hypot(g.player.x - s.x, g.player.z - s.z); if (d < 30 && !E.told) { E.told = 1; g.ui.toast('🔵 <b>Sokak kavgası!</b> İki serseri birini dövüyor — müdahale et.'); for (const b of bullies) b.blip = '#ff4040'; }
        if (d < 10) E.engaged = true; if (bullies.every(b => b.dead || b.down)) { vic.say(pick(this.L().thanks), 3); reward(160, 4, '🥊 Kurbanı kurtardın.'); } };
    } else if (type === 'carthief') {
      const owner = this.spawnPed({ x: s.x, z: s.z, look: CIV() }); owner.noTalk = true; owner.ai = (dt) => owner.move(0, 0, 0, dt);
      const car = g.pop.spawnTraffic(s.x, s.z, 0, 30, { kind: pick(['coupe', 'sedan', 'muscle']) }); if (!car) { this.end(); return; } E.cars.push(car); car.persistent = true; if (car.driver) car.driver.blip = '#ff4040'; if (car.ai) car.ai.panic = 999;
      E.update = (dt) => { E.mk.x = car.x; E.mk.z = car.z; E.mk.mesh.position.x = car.x; E.mk.mesh.position.z = car.z; const d = Math.hypot(g.playerPos().x - car.x, g.playerPos().z - car.z);
        if (!E.told && d < 60) { E.told = 1; owner.say(pick(this.L().help), 3); g.ui.toast('🔵 <b>Araba hırsızı!</b> Çalınan aracı durdur (çarparak hasar ver).'); }
        if (car.hp < 35 || car.broken || (car.driver && car.driver.vehicle !== car) || !car.driver) { if (car.driver && car.driver.vehicle === car) { const th = g.pop.ejectDriver(car, true); } car.ai = null; reward(260, 3, '🚓 Hırsız durduruldu, araç sahibine döndü.'); }
        if (d > 150) { g.ui.toast('Hırsız kaçtı…'); this.end(); } };
    }
  }
  end() {
    const g = this.g, E = this.cur; if (!E) return; this.cur = null; if (E.mk) g.removeMarker(E.mk); if (E.dmk) g.removeMarker(E.dmk); g.player.pose = null;
    setTimeout(() => { for (const p of E.peds) if (g.peds.includes(p) && !p.vehicle) { p.persistent = false; p.ai = null; p.role = p.role === 'gang' ? 'gang' : 'civ'; if (p.role === 'gang') { g.removePed(p); } else { p.state = 'walk'; g.pop.reattach(p); } } for (const c of E.cars) { c.persistent = false; c.blip = null; } }, 4000);
  }
}
