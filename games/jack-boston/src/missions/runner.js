// Görev yürütücü: async görev adımları, bekleme koşulları, başarısızlık & kontrol noktasından tekrar
import { Ped } from '../entities/ped.js?v=71';
import { axes } from '../physics/collide.js?v=71';

export class Fail extends Error {}
export class Cancel extends Error {}

export class MissionRunner {
  constructor(game, chapter) {
    this.game = game; this.chapter = chapter; this.waiters = []; this.failIfs = []; this.spawned = []; this.active = false; this.S = {}; this.idx = 0; this.state = 'idle'; this.abort = new AbortController(); // idle|setup|running|failed|complete|cancelled
  }
  // Bekleme koşulu. opts.timeout (sn) verilirse süre dolunca opts.onTimeout() çağrılır ve bekleme 'timeout' ile çözülür
  // (görev sonsuza dek takılı kalmaz). Oyuncunun kendi yapacağı adımlar (bir yere git, [E]) için zaman aşımı konmaz.
  waitUntil(pred, opts = null) {
    if (this.cancelled) return Promise.reject(this.abort.signal.reason);
    if (this.failing) return Promise.reject(new Fail(this.failReason));
    const pr = new Promise((res, rej) => this.waiters.push({ pred, res, rej, t: 0, timeout: opts?.timeout ?? Infinity, onTimeout: opts?.onTimeout }));
    pr.catch(() => { }); // arka planda bırakılan beklemeler iptalde "yakalanmamış hata" üretmesin; await edenler yine reddi alır
    return pr;
  }
  // Can paketi: oyuncu üstünden geçince can verir (zor çatışmalar için). Görev bitince/iptalde temizlenir.
  medkit(x, z, amount = 50) {
    const mk = this.game.addMarker(x, z, 0x3ddc84); const kit = { mk, x, z, amount, taken: false };
    (this.pickups ||= []).push(kit); return kit;
  }
  // Dalga hâlinde düşman: groups = [[spot,...], ...]; bir dalgada en fazla `left` kişi kalınca sıradaki gelir. Tümü ölünce çözülür.
  async waves(groups, spawnOne, left = 1) {
    const all = [];
    for (let i = 0; i < groups.length; i++) {
      const wave = groups[i].map(spawnOne); all.push(...wave);
      if (i < groups.length - 1) await this.waitUntil(() => wave.filter(f => !f.dead).length <= left);
    }
    await this.waitUntil(() => all.every(f => f.dead));
    return all;
  }
  wait(sec) { let t = 0; return this.waitUntil(() => (t += this.dt || 0) >= sec); }
  failIf(pred, reason) { const f = { pred, reason }; this.failIfs.push(f); return f; }
  update(dt) {
    this.dt = dt; if (!this.active) return;
    for (const f of this.failIfs) if (f.pred()) { this.fail(f.reason); return; }
    this.companions(dt);
    if (this.pickups?.length) { const p = this.game.player, G = this.game;
      for (const k of this.pickups) if (!k.taken && !p.dead && Math.hypot(p.x - k.x, p.z - k.z) < 2.2) {
        k.taken = true; p.hp = Math.min(100, p.hp + k.amount); G.removeMarker(k.mk); G.audio.pickup?.(); G.ui.toast('➕ Can +' + k.amount, 'good'); }
      this.pickups = this.pickups.filter(k => !k.taken); }
    const ws = this.waiters; this.waiters = [];
    for (const w of ws) {
      let ok = false; try { ok = w.pred(); } catch (e) { console.error(e); }
      if (ok) { w.res(); continue; }
      w.t += dt || 0;
      if (w.t >= w.timeout) { console.warn('görev beklemesi zaman aşımına uğradı', this.missionId); try { w.onTimeout?.(); } catch (e) { console.error(e); } w.res('timeout'); continue; }
      this.waiters.push(w);
    }
  }
  fail(reason) {
    if (!this.active || this.failing) return; this.failing = true; this.failReason = reason;
    const ws = this.waiters; this.waiters = []; for (const w of ws) w.rej(new Fail(reason));
  }
  // Takılma kurtarma: aktif görevi temiz biçimde kontrol noktasından (kurulumdan) yeniden başlat
  restart() { if (!this.active || this.failing) return false; this.restartReq = true; this.fail('Görev yeniden başlatıldı'); return true; }
  // Güvenli iptal: bekleyenleri reddet, oluşturulanları temizle, döngüden çık
  cancel() {
    if (this.cancelled) return;
    this.cancelled = true;
    this.state = 'cancelled';
    this.active = false;
    const reason = new Cancel('cancel');
    this.abort.abort(reason);
    const ws = this.waiters;
    this.waiters = [];
    for (const w of ws) w.rej(reason);
    this.cleanup([]);
  }
  // Yol arkadaşları: görevde seni takip eden dost karakterler (p.companion) sen bir araca binince yürüyüp binsin, inince insin
  companions(dt) {
    const G = this.game, car = G.playerCar;
    const seats = (v) => v.K.bike ? 0 : v.kind === 'bus' ? 20 : ['sports', 'hotrod', 'convertible', 'compact'].includes(v.kind) ? 1 : v.kind === 'limo' || v.kind === 'van' || v.kind === 'minivan' ? 6 : 3;
    for (const p of this.spawned) {
      if (p.dead || p.passengers !== undefined || p.role === 'gang' || p.role === 'police') continue;
      if (!(p.ai?.follow || p.companion) && !p._boarding && !p._ab) continue; // yalnız şu an seni TAKİP eden dostlar
      if (car && !p.vehicle && !p._boarding && car.speed < 2.5 && car.passengers.length < seats(car) && Math.hypot(p.x - car.x, p.z - car.z) < 30) {
        p._boarding = car; p._prevAi = p.ai; this.boardCar(p, car).then(() => { p._boarding = null; p._ab = true; }, () => { p._boarding = null; });
      } else if (p._boarding && (p._boarding !== car)) { p._boarding = null; p.ai = p._prevAi; }        // binmeden araba gittiyse/değiştiyse takibe dön
      else if (p._ab && p.vehicle && p.vehicle !== car && !p.vehicle.driver?.isPlayer) { const v = p.vehicle; this.unboard(p, v); p._ab = false; p.ai = p._prevAi; } // sen inince o da iner
    }
  }
  // ------- yardımcılar
  spawn(o) { const p = new Ped(this.game, { ...o, persistent: true }); this.game.peds.push(p); this.spawned.push(p); return p; }
  despawn(p) { if (!p) return; if (this.game.peds.includes(p)) this.game.removePed(p); this.spawned = this.spawned.filter(q => q !== p); }
  car(o) { const v = this.game.addVehicle(o); v.persistent = true; this.spawned.push(v); return v; }
  marker(x, z, color) { return this.game.addMarker(x, z, color); }
  inCar(car) { return this.game.playerCar === car; }
  near(x, z, r) { const p = this.game.playerPos(); return Math.hypot(p.x - x, p.z - z) < r; }
  interactAt(getPos, label, r = 2.6) {
    let done = false; const G = this.game;
    // hedef yazısı boşsa oyuncu ne yapacağını bilmiyordur: işaret + hedef otomatik
    let mk = null; const ot = G.ui.obj.textContent.trim(); if (!ot || (!G.playerCar && /^Arabadan in/.test(ot))) { /* eski 'Arabadan in' yazısı kalmışsa da yenile */ const q = getPos(); mk = this.marker(q.x, q.z); G.ui.setObjective(label.replace(/^\[E\]\s*/, '') + ' — işarete git, <b>[E]</b>'); }
    return this.waitUntil(() => { const q = getPos(); if (!done) G.interact = { x: q.x, z: q.z, r, label, fn: () => { done = true; } }; return done; }).then(v => { if (mk) { G.removeMarker(mk); G.ui.setObjective(''); } return v; });
  }
  walkTo(p, x, z, speed = 1.6, r = 0.8) {
    p.ai = (dt) => { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < r) { p.move(0, 0, 0, dt); return; } p.move(dx, dz, speed, dt); };
    // NPC bir engelde takılırsa: beklenen yürüme süresinin 3 katı + 8 sn sonra hedefe yerleştir
    const timeout = Math.hypot(x - p.x, z - p.z) / Math.max(0.5, speed) * 3 + 8;
    return this.waitUntil(() => p.dead || Math.hypot(x - p.x, z - p.z) < r + 0.2, { timeout, onTimeout: () => { if (!p.dead) { p.x = x; p.z = z; } } });
  }
  // Yolcu kapısı (sağ taraf, yerel -x)
  doorPos(car, side = -1) { const { rx, rz } = axes(car.a); return { x: car.x + rx * side * (car.hx + 0.85), z: car.z + rz * side * (car.hx + 0.85) }; }
  // Karakter arabanın GERÇEK konumuna yürür; kapıya varınca biner (ışınlanma yok). Araba uzaklaşırsa bekler.
  boardCar(p, car, speed = 3) {
    let stuck = 0;
    p.ai = (dt) => {
      const d = this.doorPos(car), dx = d.x - p.x, dz = d.z - p.z, dist = Math.hypot(dx, dz);
      if (dist > 35 || car.speed > 4) { p.move(0, 0, 0, dt); p.faceTo(Math.atan2(car.x - p.x, car.z - p.z), dt); return; }
      p.move(dx, dz, dist > 8 ? speed * 1.7 : speed, dt);
      if (p.speed > 0 && Math.hypot(p.vx, p.vz) * dt < 0.01) stuck += dt;
    };
    return this.waitUntil(() => {
      const d = this.doorPos(car); const atDoor = Math.hypot(d.x - p.x, d.z - p.z) < 1.3;
      const touching = Math.hypot(car.x - p.x, car.z - p.z) < car.hz + 1.2; if (touching) stuck += this.dt || 0;
      if (car.speed < 2.5 && Math.hypot(car.x - p.x, car.z - p.z) < 14) p._boardWait = (p._boardWait || 0) + (this.dt || 0); // araba bekliyor ama NPC ulaşamıyor
      return car.speed < 2.5 && (atDoor || (touching && stuck > 1.6) || p._boardWait > 20);
    }).then(() => { p._boardWait = 0; this.board(p, car); });
  }
  // Yolcu alma: işaret kişinin üstünde; araba kişinin yanına (≈11 m) getirilip durunca kişiler kendileri yürüyüp biner
  async pickUp(car, peds, text, board = true) {
    const G = this.game; const mk = this.marker(peds[0].x, peds[0].z, 0xffd36a); G.ui.setObjective(text);
    await this.waitUntil(() => { mk.mesh.position.x = mk.x = peds[0].x; mk.mesh.position.z = mk.z = peds[0].z; if (G.playerCar !== car) G.ui.setObjective(G.playerCar ? 'Doğru araca dön' : 'Arabaya bin <b>[F]</b>'); else G.ui.setObjective(text); return G.playerCar === car && peds.some(p => Math.hypot(car.x - p.x, car.z - p.z) < 16) && car.speed < 3; });
    G.removeMarker(mk); if (!board) { G.ui.setObjective(''); return; } G.ui.setObjective('Dur — arabaya biniyorlar…');
    await Promise.all(peds.map(p => this.boardCar(p, car)));
    G.ui.setObjective('');
  }
  board(p, car) { p.ai = null; p.vehicle = car; if (!car.passengers.includes(p)) car.passengers.push(p); this.game.audio.door(); }
  unboard(p, car, side = -1) { const { rx, rz } = axes(car.a); p.vehicle = null; car.passengers = car.passengers.filter(q => q !== p); p.x = car.x + rx * side * (car.hx + 0.8) + Math.sin(car.a) * (Math.random() - .5); p.z = car.z + rz * side * (car.hx + 0.8) + Math.cos(car.a) * (Math.random() - .5); p.a = car.a; this.game.audio.door(); }
  cleanup(keep = []) {
    const G = this.game;
    for (const e of this.spawned) {
      if (keep.includes(e)) continue;
      if (e.passengers !== undefined) {
        if (e === G.playerCar) G.exitVehicle();
        if (G.vehicles.includes(e)) G.removeVehicle(e);
      } else if (G.peds.includes(e)) {
        if (e.vehicle) {
          e.vehicle.passengers = e.vehicle.passengers.filter(p => p !== e);
          if (e.vehicle.driver === e) e.vehicle.driver = null;
        }
        G.removePed(e);
      }
    }
    this.spawned = this.spawned.filter(e => keep.includes(e));
    if (this.onCleanup) { try { this.onCleanup(); } catch (e) { } this.onCleanup = null; }
    this.pickups = []; this.game.clearMarkers(); this.failIfs = []; this.waiters = []; this.game.interact = null; this.game.ui.setObjective(''); this.game.camOverride = null;
  }
  async run(startIdx = 0) {
    if (this.cancelled) return;
    const G = this.game; this.active = true; this.idx = startIdx;
    const ms = this.chapter.missions;
    while (this.idx < ms.length) {
      this.start = null;
      const m = ms[this.idx]; this.failing = false; this.missionId = m.id;
      if (this.cancelled) return;
      try {
        G.save?.({ chapter: this.chapter.num, mission: this.idx });
        this.state = 'setup'; if (m.setup) await m.setup(this, G);
        if (this.cancelled) return;
        this.start = { world: G.worldName, ...G.playerPos() };
        G.ui.missionInfo?.(`Bölüm ${this.chapter.num} · Görev ${this.idx + 1}/${ms.length}`, m.title || '');
        this.state = 'running'; await m.run(this, G, this.S); if (this.cancelled) return; G.ui.missionInfo?.(null);
        this.failIfs = []; this.waiters = []; this.idx++;
        // tamamlanan görevler kalıcı kayda: ödüllerin tekrar verilmesini engellemek için hemen kaydet
        const done = (G.story.doneMissions ||= []); if (m.id && !done.includes(m.id)) done.push(m.id);
        if (this.idx < ms.length) G.save?.({ chapter: this.chapter.num, mission: this.idx });
      } catch (e) {
        if (e instanceof Cancel || this.cancelled) return;
        this.retry = true;
        if (this.restartReq) { this.restartReq = false; this.state = 'failed'; this.active = false; this.cleanup([]); this.S = {}; G.police.clear(); this.active = true; await G.ui.fade(1); continue; }
        this.state = 'failed';
        if (!(e instanceof Fail)) { console.error(e); this.failReason = 'Beklenmeyen hata: ' + e.message; }
        this.active = false; G.ui.banner('GÖREV BAŞARISIZ', '#e2574c', this.failReason);
        await new Promise(r => setTimeout(r, 1600));
        if (this.cancelled) return;
        await G.ui.failScreen(this.failReason, this);
        if (this.cancelled) return;
        this.cleanup([]); this.S = {}; G.police.clear(); this.active = true;
        await G.ui.fade(1);
      }
    }
    this.active = false; this.state = 'complete';
    // bölüm sonu ödülü/geçişi bir kez: tekrar oynatmada (ör. kayıt geri yükleme) çift ödül yok
    const cd = (G.story.chaptersDone ||= []); const first = !cd.includes(this.chapter.num); if (first) cd.push(this.chapter.num);
    const m0 = G.money; if (this.chapter.onComplete) await this.chapter.onComplete(this, G, { first }); if (!first && G.money > m0) G.money = m0; // tekrar oynatmada para ödülü verilmez
  }
}
