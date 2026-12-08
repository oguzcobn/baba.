// Polis & aranma sistemi (GTA: Chinatown Wars tarzı): 1-5 yıldız, devriye, takip, barikat, polis arabası saf dışı bırakarak yıldız düşürme
import { Ped } from './ped.js?v=78';
import { Helicopter } from './aircraft.js?v=78';
import { Tank } from './military.js?v=78';
import { axes } from '../physics/collide.js?v=78';
import { angDiff } from '../world/population.js?v=78';

// GTA tarzı aranma: her suç ISI (heat) puanı ekler; yıldız ısı eşiğiyle artar, her vuruşta değil.
// witness: yıldız yokken suçu bir polis ya da sivil tanık görmeli (tanık birkaç saniye sonra polisi arar; susturulursa/kaçırılırsa ihbar yok).
// cool: aynı suç türü bu süre içinde tekrarlanırsa tek olay sayılır (yumruk serisi = 1 saldırı). min: verilecek en az yıldız.
const CRIME = {
  assault:  { heat: 10, witness: true,  radius: 35, cool: 2.5, min: 1 },
  carjack:  { heat: 15, witness: true,  radius: 40, cool: 2,   min: 1 },
  shooting: { heat: 20, witness: true,  radius: 70, cool: 3,   min: 1 },
  runover:  { heat: 25, witness: true,  radius: 45, cool: 1.5, min: 1 },
  murder:   { heat: 40, witness: true,  radius: 50, cool: 0.5, min: 1, scripted: 2 }, // görev senaryosu (opts'suz) eskisi gibi 2★
  hitCop:   { heat: 15, witness: false, cool: 2.5, min: 1 },
  ramCop:   { heat: 15, witness: false, cool: 2,   min: 1 },
  killCop:  { heat: 70, witness: false, cool: 0.5, min: 2 },
};
export const HEAT_STARS = [0, 10, 60, 140, 260, 420]; // 1★ … 5★ eşikleri
export const starsForHeat = (h) => { let s = 0; for (let i = 1; i < HEAT_STARS.length; i++) if (h >= HEAT_STARS[i]) s = i; return s; };

export class Police {
  constructor(game) { this.game = game; this.stars = 0; this.heat = 0; this.units = []; this.foot = []; this.lostT = 0; this.takedowns = 0; this.barricadeT = 0; this.flash = 0; this.spawnT = 0; this.enabled = true; this.bustT = 0; }
  // Görüş hattı: aradaki bina/duvar (statik engel) görüşü keser
  los(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d < 1.5) return true;
    const st = this.game.world?.statics; if (!st?.raycast) return true;
    return st.raycast(ax, az, dx / d, dz / d, d) >= d - 1.2;
  }
  copSees(x, z, r) {
    for (const p of this.game.peds) if (p.role === 'police' && !p.dead && !p.down && Math.hypot(p.x - x, p.z - z) < r && this.los(p.x, p.z, x, z)) return true;
    for (const v of this.game.vehicles) if (v.isPolice && v.driver && !v.broken && Math.hypot(v.x - x, v.z - z) < r && this.los(v.x, v.z, x, z)) return true;
    return false;
  }
  findWitness(x, z, r, victim) {
    let best = null, bd = r;
    for (const p of this.game.peds) {
      if (p.dead || p.down || p.vehicle || !(p.role === 'civ' || p === victim)) continue;
      const d = Math.hypot(p.x - x, p.z - z); if (d < bd && this.los(p.x, p.z, x, z)) { best = p; bd = d; }
    }
    return best;
  }
  copNear(x, z, r) {
    for (const p of this.game.peds) if (p.role === 'police' && !p.dead && Math.hypot(p.x - x, p.z - z) < r) return true;
    for (const v of this.game.vehicles) if (v.isPolice && v.driver && !v.broken && Math.hypot(v.x - x, v.z - z) < r) return true;
    return false;
  }
  // opts verilirse (oyun içi suçlar) tanık/tekrar kuralları uygulanır; opts'suz çağrı (görev senaryosu) eskisi gibi doğrudan işler.
  crime(type, x, z, opts = null) {
    if (!this.enabled) return; const c = CRIME[type]; if (!c) return;
    if (opts) {
      this._last ||= {}; const t = this.clock || 0;
      if (this._last[type] !== undefined && t - this._last[type] < c.cool) return; this._last[type] = t;
      if (this.stars === 0 && c.witness && !this.copSees(x, z, c.radius)) {
        const w = this.findWitness(x, z, 28, opts.victim);
        if (!w) return; // kimse görmedi → yıldız yok
        if ((this.pending ||= []).some(r => r.w === w)) { const r = this.pending.find(r => r.w === w); r.heat += c.heat; return; }
        const wt = 4 + Math.random() * 3; this.pending.push({ w, type, x, z, heat: c.heat, t: wt }); if (w.state === 'walk' || w.state === 'idle') { w.callT = wt + 0.4; w.gest = 'call'; w.faceTo?.(Math.atan2(x - w.x, z - w.z), 1); }
        w.say?.(['Polis! Polis!', 'Hemen polisi arıyorum!', 'Alo, 911?'][(Math.random() * 3) | 0], 2.5);
        this.game.ui.toast('📱 Bir tanık polisi arıyor — onu durdur ya da uzaklaş!', 'warn'); return;
      }
    }
    this.report(type, x, z, 0, opts ? 0 : (c.scripted || 0));
  }
  report(type, x, z, extraHeat = 0, minStars = 0) {
    const c = CRIME[type]; const prev = this.stars;
    this.heat += c.heat + extraHeat;
    this.stars = Math.min(5, Math.max(this.stars, c.min || 1, minStars, starsForHeat(this.heat))); this.heat = Math.max(this.heat, HEAT_STARS[this.stars]);
    this.lostT = 0; this.search = null; this.lastSeen = { x, z };
    if (this.stars > prev) { this.flash = 2; this.game.ui.toast(this.stars === 1 ? '★ Polis seni arıyor!' : `★ Aranma seviyesi: ${this.stars}`, 'warn'); this.takedowns = 0; }
  }
  clear(msg) { this.pending = []; this.heliLeave = true; this.search = null; this.lastSeen = null; this.stars = 0; this.heat = 0; this.takedowns = 0; if (msg) this.game.ui.toast(msg, 'good'); for (const u of this.units) if (u.ai) u.ai.mode = 'leave'; for (const f of this.foot) { f.state = 'leave'; } }
  get need() { return this.stars <= 2 ? 1 : 2; }
  takedown(car) {
    if (car._takenDown) return; car._takenDown = true; if (this.stars <= 0) return;
    this.takedowns++;
    if (this.takedowns >= this.need) {
      this.takedowns = 0; this.stars--; this.heat = HEAT_STARS[this.stars]; this.flash = 1.5; this.game.ui.banner('TAKEDOWN!', '#4a7aff', this.stars ? 'Aranma bir yıldız düştü' : 'Aranma bitti'); this.game.fx?.sparks?.(car.x, 1, car.z, 25); this.game.story && (this.game.story.takedowns = (this.game.story.takedowns || 0) + 1);
      this.game.ui.toast(this.stars > 0 ? 'Polis saf dışı! Aranma azaldı ★' + '★'.repeat(this.stars - 1) : 'Polis saf dışı! Aranma bitti', 'good');
      if (this.stars === 0) this.clear();
    } else this.game.ui.toast(`Polis saf dışı! (${this.takedowns}/${this.need})`, 'good');
  }
  spawnUnit(barricade = false) {
    const g = this.game, pl = g.playerPos(); const pop = g.pop; const W = g.world;
    // oyuncudan 80-140m uzakta bir düğüm
    let cands = W.nodes.filter(n => { const d = Math.hypot(n.x - pl.x, n.z - pl.z); return d > 80 && d < 150; });
    if (barricade) {
      const v = g.playerCar ? { x: g.playerCar.vx, z: g.playerCar.vz } : { x: 0, z: 0 }; const sp = Math.hypot(v.x, v.z);
      if (sp < 5) return; cands = W.nodes.filter(n => { const dx = n.x - pl.x, dz = n.z - pl.z, d = Math.hypot(dx, dz); return d > 60 && d < 140 && (dx * v.x + dz * v.z) / (d * sp) > 0.85; });
    }
    if (!cands.length) return; const n = cands[(Math.random() * cands.length) | 0];
    if (g.vehicles.some(v => Math.hypot(v.x - n.x, v.z - n.z) < 10)) return;
    if (barricade) {
      const dir = g.playerCar ? Math.atan2(g.playerCar.vx, g.playerCar.vz) : 0;
      for (const s of [-1, 1]) { const off = s * 3.2; const c = g.addVehicle({ kind: this.stars >= 5 ? 'armytruck' : 'police', x: n.x + Math.cos(dir) * off, z: n.z - Math.sin(dir) * off, a: dir + Math.PI / 2, color: this.stars >= 5 ? '#4a5236' : '#f2f2f2' }); c.siren = true; c.barricade = true; c.ai = { type: 'barricade', t: 0 }; this.units.push(c); }
      for (let k = 0; k < 2; k++) this.spawnFootCop(n.x + (Math.random() - .5) * 6, n.z + (Math.random() - .5) * 6);
      g.ui.toast(this.stars >= 5 ? '🪖 Askerî kontrol noktası ileride!' : 'Barikat ileride!', 'warn'); return;
    }
    const link = n.links[(Math.random() * n.links.length) | 0]; const ln = pop.laneOf(n.id, link);
    const mil = this.stars >= 5 && this.units.filter(u => u.kind === 'armytruck' || u.kind === 'apc').length < 2;
    const car = g.addVehicle({ kind: mil ? (this.units.some(u => u.kind === 'armytruck') ? 'apc' : 'armytruck') : 'police', x: n.x + ln.d.x * 12 + ln.rt.x * 3.5, z: n.z + ln.d.z * 12 + ln.rt.z * 3.5, a: Math.atan2(ln.d.x, ln.d.z), color: mil ? '#4a5236' : '#f2f2f2' });
    const drv = new Ped(g, { x: car.x, z: car.z, role: 'police', weapon: mil || this.stars >= 4 ? 'rifle' : this.stars >= 3 && Math.random() < 0.4 ? 'shotgun' : 'pistol' }); drv.vehicle = car; car.driver = drv; g.peds.push(drv);
    car.siren = true; car.ai = { type: 'police', mode: 'chase', repath: 0, route: null, stuck: 0, rev: 0 };
    this.units.push(car);
  }
  spawnFootCop(x, z) {
    const g = this.game, mil = this.stars >= 5; const p = new Ped(g, { x, z, role: 'police', weapon: mil ? 'rifle' : this.stars >= 2 ? 'pistol' : 'fists', hp: mil ? 140 : 100, look: mil ? { skin: ['#f1c9a5', '#c68e64', '#8d5a3b'][(Math.random() * 3) | 0], hair: '#2a2a2a', shirt: '#4f5a3a', pants: '#3f4730', shirtKind: 'plain' } : undefined }); if (mil) p.soldier = true; p.state = 'chase'; g.peds.push(p); this.foot.push(p); return p;
  }
  routeTo(car, tx, tz) {
    const W = this.game.world; const near = (x, z) => { let b = 0, bd = 1e9; W.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = i; } }); return b; };
    const s = near(car.x, car.z), t = near(tx, tz); const prev = new Map([[s, -1]]); const q = [s];
    while (q.length) { const c = q.shift(); if (c === t) break; for (const nb of W.nodes[c].links) if (!prev.has(nb)) { prev.set(nb, c); q.push(nb); } }
    const path = []; let c = t; while (c !== undefined && c !== -1) { path.unshift(W.nodes[c]); c = prev.get(c); }
    return path;
  }
  updateUnit(car, dt) {
    const g = this.game, ai = car.ai, pop = g.pop; const realPl = g.playerPos(); const sid = (car._sid ??= Math.random() * 100); const pl = this.search && isFinite(this.search.x) ? { x: this.search.x + Math.sin(sid * 7 + performance.now() / 3000) * this.search.r * 0.6, z: this.search.z + Math.cos(sid * 5 + performance.now() / 3000) * this.search.r * 0.6 } : realPl;
    if (car.broken || !car.driver || car.driver.vehicle !== car || car.hp < 18) {
      if (!car._takenDown && this.stars > 0 && Math.hypot(car.x - realPl.x, car.z - realPl.z) < 120) this.takedown(car);
      car.siren = false; car.ai = null; if (car.driver && car.driver.vehicle === car && !car.broken) { const d = pop.ejectDriver(car, false); if (d) { d.state = 'chase'; this.foot.push(d); } }
      return;
    }
    if (ai.type === 'barricade') { car.in.throttle = 0; car.in.brake = 1; car.in.steer = 0; return; }
    if (ai.mode === 'leave' || this.stars === 0) { car.siren = false; ai.mode = 'leave'; car.in.throttle = 0.4; car.in.brake = 0; car.in.steer = 0; return; }
    const d = Math.hypot(pl.x - car.x, pl.z - car.z);
    // yaya oyuncuya yakınsa in ve tutukla
    if (!g.playerCar && d < 14 && car.speed < 4) { const cop = pop.ejectDriver(car, false); if (cop) { cop.state = 'chase'; this.foot.push(cop); } car.ai = { type: 'parked' }; return; }
    let tx = pl.x, tz = pl.z;
    if (g.playerCar) { tx += g.playerCar.vx * 0.6; tz += g.playerCar.vz * 0.6; }
    if (d > 45) {
      ai.repath -= dt; if (ai.repath <= 0 || !ai.route) { ai.route = this.routeTo(car, pl.x, pl.z); ai.ri = 0; ai.repath = 2.5; }
      while (ai.route[ai.ri] && Math.hypot(ai.route[ai.ri].x - car.x, ai.route[ai.ri].z - car.z) < 12) ai.ri++;
      const n = ai.route[ai.ri]; if (n) { tx = n.x; tz = n.z; }
    }
    if (ai.rev > 0) { ai.rev -= dt; car.in.throttle = 0; car.in.brake = 1; car.in.steer = -Math.sign(angDiff(Math.atan2(tx - car.x, tz - car.z), car.a)); return; }
    const want = this.stars >= 3 ? 34 : 26;
    pop.driveTo(car, tx, tz, d < 15 ? Math.max(8, want * 0.6) : want, dt, false);
    if (car.speed < 1.2 && car.in.throttle > 0) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt * 2);
    if (ai.stuck > 1.6) { ai.rev = 1.1; ai.stuck = 0; }
  }
  updateFootCop(p, dt) {
    const g = this.game; if (p.dead || p.down || p.vehicle) return;
    if (p.state === 'leave' || this.stars === 0) { p.state = 'walk'; g.pop.reattach(p); p.role = 'police'; return; }
    const pl = g.player; const tx = g.playerPos().x, tz = g.playerPos().z; const d = Math.hypot(tx - p.x, tz - p.z);
    const pw = g.WEAPONS[p.weapon]; if (this.stars >= 2 && pw && !pw.melee && d < (pw.range ? Math.min(30, pw.range * 0.4) : 18) && d > 3.5) {
      p.move(0, 0, 0, dt); p.faceTo(Math.atan2(tx - p.x, tz - p.z), dt); p.aiming = true;
      p.shootT = (p.shootT ?? 0.8) - dt; if (p.shootT <= 0) { p.burst = (p.burst || 0) + 1; p.shootT = pw.auto && p.burst % 4 ? pw.rate * 1.6 : 0.7 + Math.random() * 0.8; g.combat.fire(p, tx - p.x, tz - p.z, 0.16); }
      return;
    }
    p.aiming = false;
    if (!g.playerCar && d < 1.6 && !pl.down && this.stars <= 2) { p.move(0, 0, 0, dt); this.bustT += dt; p.say('Kıpırdama! Tutuklusun!', 1); if (this.bustT > 1.4) { this.bustT = 0; g.busted(); } return; }
    g.pop.updateFighter(p, dt, pl, { speed: 6.3 });
  }
  // 4+ yıldız: helikopter — haritanın kenarından uyarıyla gelir; yıldız düşünce/kaçınca uzaklaşıp kaybolur (tek birim, sınırlı)
  updateHeli(dt) {
    const g = this.game;
    if (this.enabled && this.stars >= 4 && !this.heli && !g.interiorMode) {
      const pp = g.playerPos(), a = Math.random() * Math.PI * 2; this.heli = new Helicopter(g, pp.x + Math.cos(a) * 140, pp.z + Math.sin(a) * 140, this.stars >= 5); this.heliLeave = false;
      g.ui.toast('🚁 Polis helikopteri havada! Işığından uzak dur.', 'warn'); g.ui.radio?.('Merkez, hava birimi bölgeye intikal ediyor.');
    }
    if (!this.heli) return;
    if (this.stars < 4 || !this.enabled) this.heliLeave = true;
    if (this.heliLeave) { const H = this.heli; H.vx += Math.sin(H.a) * dt * 6; H.vz += Math.cos(H.a) * dt * 6; H.y += dt * 6; this.stars >= 4 && this.enabled ? (this.heliLeave = false) : 0;
      if (Math.hypot(H.x - g.camT.x, H.z - g.camT.z) > 200 || H.y > 90) { H.dispose(); this.heli = null; return; } }
    this.heli.update(dt, g.env.night);
  }
  // 5 yıldız: kurgusal askerî tepki — sinematik duyuru, tek tank (oyuncudan 90-150 m uzak bir yol düğümünde), askerî kamyonlar
  updateMilitary(dt) {
    const g = this.game, pl = g.playerPos();
    if (this.enabled && this.stars >= 5 && !this.tank && !g.interiorMode) {
      const n = g.world.nodes.filter(n => { const d = Math.hypot(n.x - pl.x, n.z - pl.z); return d > 90 && d < 150 && !g.blockedAt(n.x, n.z, 2.5); }).sort(() => Math.random() - .5)[0];
      if (n) { this.tank = new Tank(g, n.x, n.z); g.ui.banner('OLAĞANÜSTÜ HAL', '#c9a646', 'Ordu birlikleri bölgede — saklan ya da kaç'); g.ui.toast('🪖 Tank yaklaşıyor! Kırmızı halka = ateş uyarısı, hemen çık.', 'bad'); }
    }
    if (!this.tank) return;
    if (this.stars < 5 || !this.enabled) { this.tankOff = (this.tankOff || 0) + dt; this.tank.ring.material.opacity = 0; if (this.tankOff > 8 || Math.hypot(this.tank.x - g.camT.x, this.tank.z - g.camT.z) > 70 || !this.enabled) { this.tank.dispose(); this.tank = null; this.tankOff = 0; } return; }
    this.tankOff = 0;
    this.tank.update(dt);
  }
  // teslim ol: yaya ve 1-3 yıldızda — kısa tutuklama (cezalı ama kayıpsız)
  surrender() { if (this.stars > 0 && !this.game.playerCar && this.stars <= 3) { this.game.ui.toast('🙌 Teslim oldun.', ''); this.game.busted(); return true; } return false; }
  update(dt) {
    const g = this.game; this.flash = Math.max(0, this.flash - dt); this.clock = (this.clock || 0) + dt;
    if (this.pending?.length) {
      const pl = g.playerPos(), aiming = g.player.aiming && !g.playerCar;
      this.pending = this.pending.filter(r => {
        const w = r.w;
        if (w.dead || w.down || !g.peds.includes(w)) { g.ui.toast('🤐 Tanık polisi arayamadı.', ''); return false; }
        if (aiming && Math.hypot(w.x - pl.x, w.z - pl.z) < 9) { w.say?.('Tamam tamam! Aramıyorum!', 2); w.state = 'flee'; w.callT = 0; w.gest = null; g.ui.toast('😨 Tanık korkup kaçtı — ihbar yok.', 'good'); return false; }
        r.t -= dt; if (r.t > 0) return true;
        if (this.enabled) { this.report(r.type, r.x, r.z, r.heat - CRIME[r.type].heat); g.ui.toast('📞 Tanık polisi aradı!', 'warn'); }
        return false;
      });
    }
    this.units = this.units.filter(u => g.vehicles.includes(u)); this.foot = this.foot.filter(f => g.peds.includes(f) && !f.dead);
    for (const u of this.units) if (u.ai && (u.ai.type === 'police' || u.ai.type === 'barricade')) this.updateUnit(u, dt);
    for (const f of this.foot) if (f.state === 'chase' || f.state === 'leave' || f.state === 'fight') this.updateFootCop(f, dt);
    this.updateHeli(dt); this.updateMilitary(dt);
    if (this._musLvl !== (this.enabled ? this.stars : 0)) { this._musLvl = this.enabled ? this.stars : 0; this.game.audio.pursuit?.(this._musLvl); }
    if (!this.enabled) return;
    if (this.stars > 0) {
      const pl = g.playerPos();
      const want = [0, 1, 2, 3, 4, 5][this.stars]; const active = this.units.filter(u => u.ai && u.ai.type === 'police').length;
      this.spawnT -= dt; if (active < want && this.spawnT <= 0) { this.spawnUnit(); this.spawnT = 3; }
      if (this.stars >= 1 && this.foot.length < Math.min(4, this.stars + 1) && Math.random() < dt * 0.3 && !g.playerCar) { const a = Math.random() * 6.28; this.spawnFootCop(pl.x + Math.cos(a) * 45, pl.z + Math.sin(a) * 45); }
      if (this.stars >= 3) { this.barricadeT -= dt; if (this.barricadeT <= 0) { this.barricadeT = this.stars >= 5 ? 16 : 22; this.spawnUnit(true); } }
      // GTA IV tarzı arama: polis seni görüyorsa son görülen yer güncellenir; görmüyorsa haritada ARAMA ALANI çıkar.
      // Alanın dışında kalıp gözden uzak durursan aranma tamamen düşer. Alanın içinde kalırsan polis seni bulur.
      const seen = this.copSees(pl.x, pl.z, 48 + this.stars * 4) || this.heli?.sees; // binaların arkası görülmez; helikopter ışığı görür
      if (seen) { this.search = null; this.lastSeen = { x: pl.x, z: pl.z }; this.lostT = 0; this.seenCar = g.playerCar || null; this.seenColor = g.playerCar?.color; this.disguised = false; }
      else {
        if (!this.search) { const ls = this.lastSeen || pl; this.search = { x: ls.x, z: ls.z, r: 45 + this.stars * 18 }; g.ui.toast('👁 Polis seni gözden kaybetti — <b>arama alanının</b> dışına çık!', 'warn'); }
        // kılık değiştirme: son görüldüğün araçtan başka araca bindin / yaya kaldın / boyası değişti → arama daha hızlı düşer
        const disg = (g.playerCar || null) !== (this.seenCar || null) || (g.playerCar && this.seenColor !== undefined && g.playerCar.color !== this.seenColor);
        if (disg && !this.disguised) g.ui.toast('🕶 Kılık değiştirdin — polis seni tanıyamıyor, arama hızla düşüyor.', 'good'); this.disguised = !!disg; const f = disg ? 2 : 1;
        if (disg) this.search.r = Math.max(30, this.search.r - dt * 2);
        const out = Math.hypot(pl.x - this.search.x, pl.z - this.search.z) > this.search.r;
        if (out) { this.lostT += dt * f; if (this.lostT > 6 + this.stars * 1.5) { this.lostT = 0; this.search = null; this.clear('★ Polisi atlattın!'); g.story && (g.story.escapes = (g.story.escapes || 0) + 1); } }
        else { this.lostT = Math.max(0, this.lostT - dt); this.search.r = Math.max(30, this.search.r - dt * 0.5); }
      }
      g.audio.setSiren(this.units.some(u => u.siren && Math.hypot(u.x - pl.x, u.z - pl.z) < 90) ? 1 : 0);
    } else g.audio.setSiren(0);
    // uzak polisleri temizle
    for (const u of this.units) if ((u.ai?.mode === 'leave' || !u.ai) && Math.hypot(u.x - g.player.x, u.z - g.player.z) > 160) g.removeVehicle(u);
  }
}
