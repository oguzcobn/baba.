// GENESIS-13 · Olay hafızası, tahmin ve hedef seçimi — saf JavaScript çekirdeği.
// DOM, three.js veya ağ erişimi yoktur; tarayıcıda ve Node testlerinde aynen çalışır.
// Hiçbir veri uzağa gönderilmez. Ham sohbet metni ve görüntü karesi saklanmaz.

export const S13_VERSION = 1;
export const CAP = 2000;                       // robot başına en fazla olay
export const ACTORS = ['GEN-01', 'GEN-02'];
export const ACTIONS = ['explore_together', 'reunite', 'share', 'recharge', 'wait'];
export const ACTION_TR = { explore_together: 'Birlikte keşfet', reunite: 'Yeniden buluş', share: 'Yeni etiket paylaş', recharge: 'GEN-01 şarj', wait: 'Bekle' };
export const ACTOR_OF = { explore_together: 'GEN-01', reunite: 'GEN-02', share: 'GEN-02', recharge: 'GEN-01', wait: 'GEN-01' };
export const OUTCOMES = ['completed', 'failed', 'interrupted', 'unknown'];
export const OUTCOME_TR = { completed: 'tamamlandı', failed: 'başarısız', interrupted: 'yarıda kesildi', unknown: 'bilinmiyor' };
export const SHARE_RADIUS = 2.4;
export const distBand = (d) => (d == null || !Number.isFinite(d) ? 'bilinmiyor' : d <= SHARE_RADIUS ? 'yakın' : d <= 6 ? 'orta' : 'uzak');
export const energyBand = (e) => (e == null || !Number.isFinite(e) ? 'bilinmiyor' : e < 35 ? 'düşük' : e < 70 ? 'orta' : 'yüksek');

/* ---------------- Tekrarlanabilir RNG ---------------- */
export class RNG {
  constructor(s) { this.s = (s | 0) || 1; }
  next() { let a = this.s = (this.s + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
}

/* ---------------- Olay doğrulama ve temizleme ---------------- */
const num = (v, lo = -1e9, hi = 1e9) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);
const str = (v, n = 120) => (typeof v === 'string' ? v.slice(0, n) : null);
function cleanStart(s) {
  if (!s || typeof s !== 'object') return null;
  const vision = s.vision && typeof s.vision === 'object'
    ? { robot: ACTORS.includes(s.vision.robot) ? s.vision.robot : null, objects: num(s.vision.objects, 0, 99), ageMs: num(s.vision.ageMs, 0, 1e9), stale: !!s.vision.stale }
    : null;
  return {
    d: num(s.d, 0, 100), distBand: distBand(num(s.d, 0, 100)), energy: num(s.energy, 0, 100), energyBand: energyBand(num(s.energy, 0, 100)),
    newArea: num(s.newArea, 0, 1), unshared: num(s.unshared, 0, 120), mode: str(s.mode, 20), charging: !!s.charging, vision,
  };
}
function cleanPred(p) {
  if (!p || typeof p !== 'object') return null;
  return { p: num(p.p, 0, 1), n: num(p.n, 0, 1e6), raw: num(p.raw, 0, 1e6), level: str(p.level, 30), lo: num(p.lo, 0, 1), hi: num(p.hi, 0, 1), score: num(p.score, -100, 100) };
}
/** Bir olay kaydını doğrular ve yalnız izinli alanlarla yeniden kurar. Geçersizse null döner. */
export function cleanEvent(e) {
  if (!e || typeof e !== 'object') return null;
  if (typeof e.id !== 'string' || !e.id || e.id.length > 80) return null;
  if (!ACTORS.includes(e.actor) || !ACTIONS.includes(e.action) || !OUTCOMES.includes(e.outcome)) return null;
  if (!Number.isFinite(e.wallTime) || !Number.isFinite(e.simTime) || !Number.isFinite(e.duration) || e.duration < 0) return null;
  if (!(e.success === null || typeof e.success === 'boolean')) return null;
  // Sonuç ve başarı tutarlı olmalı: yalnız tamamlanan/başarısız olaylar başarı taşır.
  if (e.outcome === 'failed' && e.success !== false) return null;
  if (e.outcome === 'completed' && e.success === false) return null;
  if ((e.outcome === 'interrupted' || e.outcome === 'unknown') && e.success !== null) return null;
  if (e.action === 'wait' && e.success !== null) return null;
  const start = cleanStart(e.start); if (!start) return null;
  return {
    id: e.id, actor: e.actor, action: e.action, origin: e.origin === 'otonom' || e.origin === 'kullanıcı' || e.origin === 'otomatik' || e.origin === 'simülasyon' ? e.origin : 'kullanıcı',
    simTime: e.simTime, wallTime: e.wallTime, start, predicted: cleanPred(e.predicted), outcome: e.outcome, success: e.success,
    actual: e.actual && typeof e.actual === 'object' ? { newCells: num(e.actual.newCells, 0, 1e4), shared: num(e.actual.shared, 0, 120), together: num(e.actual.together, 0, 1), dEnd: num(e.actual.dEnd, 0, 100), energyEnd: num(e.actual.energyEnd, 0, 100) } : null,
    duration: e.duration, reason: str(e.reason, 200) || '', seq: Number.isSafeInteger(e.seq) ? e.seq : 0,
  };
}

/* ---------------- IndexedDB yardımcıları (sürümlü şema) ---------------- */
export const DB_NAME = 'genesis13';
export const DB_VERSION = 1;
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error || new Error('IndexedDB hatası')); });
function openDb(idb, name) {
  return new Promise((ok, no) => {
    let r;
    try { r = idb.open(name, DB_VERSION); } catch (e) { no(e); return; }
    r.onupgradeneeded = (ev) => {
      const db = r.result, old = ev.oldVersion || 0;
      if (old < 1) { const s = db.createObjectStore('events', { keyPath: 'id' }); s.createIndex('actor', 'actor'); s.createIndex('seq', 'seq'); }
      // Gelecek sürümler: if (old < 2) { ... }
    };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error || new Error('IndexedDB açılamadı'));
    r.onblocked = () => no(new Error('IndexedDB engellendi'));
  });
}

/* ---------------- Olay deposu ---------------- */
export class EventStore {
  constructor({ indexedDB = globalThis.indexedDB, dbName = DB_NAME, cap = CAP } = {}) {
    this.idb = indexedDB; this.dbName = dbName; this.cap = cap;
    this.events = []; this.ids = new Set(); this.seq = 0; this.mode = 'memory'; this.pending = new Set(); this.error = null;
  }
  async open() {
    if (!this.idb) { this.mode = 'memory'; this.error = 'IndexedDB yok'; return this.mode; }
    try {
      this.db = await openDb(this.idb, this.dbName);
      const all = await req(this.db.transaction(['events'], 'readonly').objectStore('events').getAll());
      const ok = all.map(cleanEvent).filter(Boolean).sort((a, b) => a.seq - b.seq);
      for (const e of ok) if (!this.ids.has(e.id)) { this.events.push(e); this.ids.add(e.id); this.seq = Math.max(this.seq, e.seq); }
      for (const a of ACTORS) this._prune(a);
      this.mode = 'indexeddb';
    } catch (e) { this.db = null; this.mode = 'memory'; this.error = e.message || String(e); }
    return this.mode;
  }
  _write(fn) {
    if (!this.db) return;
    let p;
    try { const st = this.db.transaction(['events'], 'readwrite').objectStore('events'); p = req(fn(st)); }
    catch (e) { p = Promise.reject(e); }
    p = p.catch((e) => { this.error = e?.message || String(e); }).finally(() => this.pending.delete(p));
    this.pending.add(p);
  }
  _prune(actor) {
    const mine = this.events.filter((e) => e.actor === actor);
    if (mine.length <= this.cap) return [];
    const drop = new Set(mine.slice(0, mine.length - this.cap).map((e) => e.id));
    this.events = this.events.filter((e) => !drop.has(e.id));
    for (const id of drop) { this.ids.delete(id); this._write((st) => st.delete(id)); }
    return [...drop];
  }
  /** Olay ekler. Yinelenen kimlik ya da geçersiz kayıt reddedilir (false). */
  add(raw) {
    const e = cleanEvent({ ...raw, seq: 0 }); if (!e || this.ids.has(e.id)) return false;
    e.seq = ++this.seq; this.events.push(e); this.ids.add(e.id);
    this._write((st) => st.put(e)); this._prune(e.actor);
    return true;
  }
  async flush() { while (this.pending.size) await Promise.all([...this.pending]); }
  list(actor = null) { return actor ? this.events.filter((e) => e.actor === actor) : this.events.slice(); }
  count(actor) { return this.list(actor).length; }
  exportData() { return { v: S13_VERSION, app: 'GENESIS-13-EVENTS', exportedAt: new Date().toISOString(), events: this.events.map((e) => ({ ...e })) }; }
  /** Doğrulanmış içe aktarma. Geçersiz satırlar atlanır ve sayılır. */
  importData(obj) {
    if (!obj || obj.app !== 'GENESIS-13-EVENTS' || obj.v !== S13_VERSION || !Array.isArray(obj.events)) throw new Error('Bu dosya bir GENESIS-13 olay hafızası değil');
    if (obj.events.length > 4 * this.cap) throw new Error('Dosya çok büyük');
    let added = 0, skipped = 0;
    const rows = obj.events.slice().sort((a, b) => (a?.seq || 0) - (b?.seq || 0));
    for (const r of rows) { if (this.add(r)) added++; else skipped++; }
    return { added, skipped };
  }
  /** Yalnız Aşama 13 deposunu siler; diğer anahtarlara dokunmaz. */
  async reset() {
    this.events = []; this.ids.clear(); this.seq = 0;
    if (this.db) { this._write((st) => st.clear()); await this.flush(); }
  }
}

/* ---------------- Tahminci: düzleştirilmiş sayımlar + geri çekilme ---------------- */
const DEFAULT_DUR = { explore_together: 30, reunite: 10, share: 1, recharge: 30, wait: 4 };
const LEVEL_TR = ['tam bağlam', 'mesafe bandı', 'yalnız eylem', 'ön bilgi'];
export class Predictor {
  constructor({ decay = 0.985, minN = 4 } = {}) { this.decay = decay; this.minN = minN; this.reset(); }
  reset() { this.w = new Map(); this.raw = new Map(); this.history = []; }
  static keys(action, ctx) { return [`${action}|${ctx.distBand}|${ctx.energyBand}`, `${action}|${ctx.distBand}`, `${action}`]; }
  /** Öğrenilebilir olay mı? Yalnız tamamlanan/başarısız ve başarı ölçütü olan eylemler. */
  static learnable(e) { return e && e.action !== 'wait' && (e.outcome === 'completed' || e.outcome === 'failed') && typeof e.success === 'boolean'; }
  observe(e) {
    if (!Predictor.learnable(e)) return false;
    // Bağlam başına üstel unutma: yakın geçmiş ağır basar (sapmaya uyum); etkin örnek sayısı ≤ 1/(1-decay)
    for (const k of Predictor.keys(e.action, e.start)) {
      const v = this.w.get(k) || { s: 0, n: 0, dur: 0 }; v.s = v.s * this.decay + (e.success ? 1 : 0); v.n = v.n * this.decay + 1; v.dur = (v.dur || 0) * this.decay + Math.min(300, e.duration || 0); this.w.set(k, v);
      this.raw.set(k, (this.raw.get(k) || 0) + 1);
    }
    if (e.predicted && Number.isFinite(e.predicted.p)) this.history.push({ p: e.predicted.p, y: e.success ? 1 : 0, action: e.action, id: e.id });
    if (this.history.length > 400) this.history.shift();
    return true;
  }
  fit(events) { this.reset(); for (const e of events) this.observe(e); return this; }
  predict(action, ctx) {
    const ks = Predictor.keys(action, ctx);
    let lvl = -1;
    for (let i = 0; i < ks.length; i++) { const v = this.w.get(ks[i]); if (v && v.n >= this.minN) { lvl = i; break; } }
    if (lvl < 0) { for (let i = ks.length - 1; i >= 0; i--) { const v = this.w.get(ks[i]); if (v && v.n > 0) { lvl = i; break; } } }
    if (lvl < 0) return { p: 0.5, n: 0, raw: 0, level: LEVEL_TR[3], lo: 0.05, hi: 0.95, key: null };
    const v = this.w.get(ks[lvl]), p = (v.s + 1) / (v.n + 2), sd = Math.sqrt(p * (1 - p) / (v.n + 3));
    return { p, n: v.n, raw: this.raw.get(ks[lvl]) || 0, level: LEVEL_TR[lvl], lo: Math.max(0, p - 1.96 * sd), hi: Math.min(1, p + 1.96 * sd), key: ks[lvl] };
  }
  /** Gözlenen ortalama süre (sn), aynı geri çekilme kuralıyla; veri yoksa varsayılan. */
  duration(action, ctx) {
    for (const k of Predictor.keys(action, ctx)) { const v = this.w.get(k); if (v && v.n >= this.minN) return v.dur / v.n; }
    return DEFAULT_DUR[action];
  }
  /** Tahmin hatası (Brier) ve sapma göstergesi, son çözülen tahminlerden. */
  errorStats(window = 30) {
    const h = this.history.slice(-window); if (!h.length) return { n: 0, brier: null, mae: null, bias: null, drift: false };
    const brier = h.reduce((s, x) => s + (x.p - x.y) ** 2, 0) / h.length, mae = h.reduce((s, x) => s + Math.abs(x.p - x.y), 0) / h.length;
    const last = this.history.slice(-15), bias = last.reduce((s, x) => s + (x.y - x.p), 0) / last.length;
    return { n: h.length, brier, mae, bias, drift: last.length >= 10 && Math.abs(bias) > 0.3 };
  }
}

/* ---------------- Uygulanabilirlik, öncelikler ve sıralama ---------------- */
/**
 * s: { paused, manual, ballActive, stopped, energy (yalnız GEN-01), charging, d, unshared, autoShare,
 *      newArea (0..1), distToCharger, sinceShare (sn), rechargeArmed (bool) }
 * GEN-02 pil sensörü yoktur ve istenmez.
 */
export function gate(s) {
  if (s.stopped) return { blocked: 'Durdur komutu verildi' };
  if (s.paused) return { blocked: 'Simülasyon duraklatıldı' };
  if (s.manual) return { blocked: 'Elle komut önceliği' };
  if (s.ballActive) return { blocked: 'Top atışı sürüyor' };
  if (Number.isFinite(s.energy) && s.energy < 20 && !s.charging) return { forced: 'recharge', why: 'Düşük enerji önceliği (%' + Math.round(s.energy) + ')' };
  return {};
}
export function feasible(s) {
  const f = {};
  const e = Number.isFinite(s.energy) ? s.energy : 100;
  f.explore_together = e >= 30 ? null : 'enerji %30 altında';
  f.reunite = s.d > SHARE_RADIUS ? null : 'zaten yakınız';
  f.share = !s.autoShare ? 'otomatik paylaşım kapalı' : s.d > SHARE_RADIUS ? 'mesafe 2,4 m üstünde' : !(s.unshared > 0) ? 'paylaşılmamış örnek yok' : (s.sinceShare ?? 1e9) < 15 ? 'paylaşım bekleme süresi' : null;
  f.recharge = s.charging ? 'zaten şarj oluyor' : !s.rechargeArmed ? 'şarj döngüsü kilidi (enerji %60 altına inmeli)' : e >= 60 ? 'enerji yeterli' : null;
  f.wait = null;
  return f;
}
const VALUE = {
  explore_together: (s) => 1 + 0.8 * (s.newArea ?? 0.5),
  reunite: (s) => 0.55,
  share: (s) => 0.25 * Math.min(4, s.unshared || 0),
  recharge: (s) => (s.energy < 35 ? 1.3 : 0.5 * (60 - s.energy) / 25),
  wait: () => 0.05,
};
const COST = {
  explore_together: (s) => 0.2 + (s.energy < 45 ? 0.35 : 0),
  reunite: (s) => 0.025 * Math.min(12, s.d || 0),
  share: () => 0.02,
  recharge: (s) => 0.02 * (s.distToCharger || 0),
  wait: () => 0,
};
/** Öğrenilmiş sıralama: güven aralığı (iyimserlik bonusu), öngörülen başarı, maliyet, yeni alan, paylaşılmamış örnek. */
export function rank(pred, s, opts = {}) {
  const ctx = { distBand: distBand(s.d), energyBand: energyBand(s.energy) }, f = feasible(s), out = [];
  // Tek adımlı ileri bakış (öğrenilmiş modelle): buluşmanın değeri, yakınken birlikte keşfin
  // öngörülen başarısının şimdiki duruma göre ne kadar arttığıdır.
  const eHere = pred.predict('explore_together', ctx).p, eNear = pred.predict('explore_together', { ...ctx, distBand: 'yakın' }).p;
  for (const a of ACTIONS) {
    if (f[a]) { out.push({ action: a, feasible: false, why: f[a] }); continue; }
    const P = a === 'wait' ? { p: 1, n: 0, raw: 0, level: 'sabit', lo: 1, hi: 1 } : pred.predict(a, ctx);
    const value = a === 'reunite' ? 0.1 + Math.max(0, eNear - eHere) * VALUE.explore_together(s) : VALUE[a](s), cost = COST[a](s), bonus = a === 'wait' ? 0 : (opts.optimism ?? 0.15) * (P.hi - P.lo);
    // Zaman oranı: beklenen kazanç, gözlenen ortalama süreye bölünür (uzun ve başarısız eylemler cezalanır).
    const dur = a === 'wait' ? 4 : pred.duration ? pred.duration(a, ctx) : DEFAULT_DUR[a];
    out.push({ action: a, feasible: true, ...P, value, cost, bonus, dur, score: (P.p * value - cost + bonus) / Math.max(3, dur) * 10 });
  }
  return out.sort((x, y) => (y.feasible - x.feasible) || ((y.score ?? -1e9) - (x.score ?? -1e9)));
}
export function chooseLearned(pred, s, opts) {
  const g = gate(s); if (g.blocked) return { action: null, blocked: g.blocked, ranking: [] };
  if (g.forced) { const r = rank(pred, s, opts); return { action: g.forced, forced: g.why, ranking: r }; }
  const r = rank(pred, s, opts); return { action: r[0].action, ranking: r };
}
/** Sabit taban çizgisi (öğrenme yok): öncelik kuralları. */
export function chooseFixed(s) {
  const g = gate(s); if (g.blocked) return { action: null, blocked: g.blocked };
  if (g.forced) return { action: g.forced };
  const f = feasible(s);
  for (const a of ['recharge', 'reunite', 'share', 'explore_together']) {
    if (f[a]) continue;
    if (a === 'recharge' && s.energy >= 35) continue;
    return { action: a };
  }
  return { action: 'wait' };
}

/* ---------------- Bölüm kaydı: geçişler, tek atıf, bilinmeyen kurtarma ---------------- */
let _ctr = 0;
export class EpisodeLog {
  constructor(store, predictor, { now = () => Date.now() } = {}) { this.store = store; this.pred = predictor; this.now = now; this.open = null; this.last = null; }
  /** Eylem başlangıcı: tahmin BAŞLAMADAN önce kaydedilir; başlamak ödül getirmez. */
  begin({ action, actor = ACTOR_OF[action], simTime, start, origin = 'kullanıcı', score = null }) {
    if (this.open) this.end(this.open.id, 'interrupted', 'Yerini yeni eylem aldı', simTime);
    const st = cleanStart(start);
    const p = action === 'wait' ? null : this.pred.predict(action, st);
    this.open = { id: `${actor === 'GEN-01' ? 'g1' : 'g2'}-${this.now().toString(36)}-${(++_ctr).toString(36)}`, action, actor, origin, simTime, wallTime: this.now(), start: st, predicted: p ? { ...p, score } : null };
    return this.open;
  }
  /** Sonuç yalnız bir kez atfedilir; ikinci çağrı yok sayılır. */
  end(id, outcome, reason, simTime, actual = null) {
    const o = this.open; if (!o || o.id !== id) return null;
    if (!OUTCOMES.includes(outcome)) outcome = 'unknown';
    const success = o.action === 'wait' ? null : outcome === 'completed' ? true : outcome === 'failed' ? false : null;
    const ev = { ...o, outcome, success, reason: reason || '', duration: Math.max(0, (simTime ?? o.simTime) - o.simTime), actual };
    this.open = null;
    if (!this.store.add(ev)) return null;
    const saved = this.store.events[this.store.events.length - 1];
    this.pred.observe(saved); this.last = saved;
    return saved;
  }
  /** Sayfa kapanırken açık kalan bölüm: bir sonraki açılışta "bilinmiyor" olarak yazılır. */
  pending() { return this.open ? { ...this.open } : null; }
  recoverUnknown(saved) {
    if (!saved || typeof saved.id !== 'string' || this.store.ids.has(saved.id)) return null;
    const ev = { ...saved, outcome: 'unknown', success: null, duration: 0, reason: 'Sayfa kapandı veya yenilendi; sonuç gözlenmedi', actual: null };
    return this.store.add(ev) ? this.store.events[this.store.events.length - 1] : null;
  }
}

/* ---------------- Soyut 2B ikili simülatör (başsız test ve kontrollü deney) ---------------- */
// Canlı 3B sahne değildir. Bahçe ölçülerine yakın soyut bir modeldir; kontrollü karşılaştırmalar ve
// tekrarlanabilir testler içindir. Sonuçlar "simülasyon" olarak etiketlenir.
const CHARGER = { x: -7.2, z: 5.4 };
export class PairSim {
  constructor(seed, opts = {}) {
    const r = this.rng = new RNG(seed * 7919 + 13);
    this.seed = seed; this.t = 0; this.depletions = 0; this.sharedTotal = 0; this.cellsTogether = 0;
    this.obstacles = Array.from({ length: 2 + r.int(opts.maxObstacles ?? 13) }, () => ({ x: r.range(-11, 11), z: r.range(-11, 11), r: r.range(0.6, 2.2) }));
    this.g1 = this._free(); this.g2 = this._free(); this.energy = r.range(22, 100);
    this.unshared = r.int(4); this.visited = new Set(); this.rechargeArmed = true; this.lastShare = -1e9;
    this.slip = r.range(0, 0.35); // gizli zemin kaygınlığı: tohuma özgü, politikaya verilmez
  }
  _free() { for (let k = 0; k < 200; k++) { const p = { x: this.rng.range(-12, 12), z: this.rng.range(-12, 12) }; if (!this.obstacles.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < o.r + 0.4)) return p; } return { x: 0, z: 0 }; }
  get d() { return Math.hypot(this.g1.x - this.g2.x, this.g1.z - this.g2.z); }
  _blockers(a, b) { // segmenti kesen engeller
    let n = 0; const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1e-9;
    for (const o of this.obstacles) { const t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / (L * L))); if (Math.hypot(a.x + t * dx - o.x, a.z + t * dz - o.z) < o.r + 0.3) n++; }
    return n;
  }
  // SensorSuite ile aynı: enerji %2'nin altına inmez; tükenme yalnız eşiğe ilk inişte sayılır.
  _drain(sec, speed) { const before = this.energy; this.energy = Math.max(2, this.energy - (0.24 + speed * 0.42) * sec); if (before > 2 && this.energy <= 2) { this.depletions++; return true; } return false; }
  _cell(p) { return Math.floor(p.x + 14) + 28 * Math.floor(p.z + 14); }
  state(extra = {}) {
    let unseen = 0, tot = 0;
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) { const x = this.g1.x + dx, z = this.g1.z + dz; if (Math.abs(x) > 13 || Math.abs(z) > 13) continue; tot++; if (!this.visited.has(this._cell({ x, z }))) unseen++; }
    return { paused: false, manual: false, ballActive: false, stopped: false, energy: this.energy, charging: false, d: this.d, unshared: this.unshared, autoShare: extra.autoShare ?? true, newArea: tot ? unseen / tot : 0, distToCharger: Math.hypot(this.g1.x - CHARGER.x, this.g1.z - CHARGER.z), sinceShare: this.t - this.lastShare, rechargeArmed: this.rechargeArmed, ...extra };
  }
  /** Makro eylemi yürütür; gerçek sonucu geometri ve enerjiden üretir (sonuç sabit kodlanmamıştır). */
  run(action) {
    const r = this.rng, s0 = { d: this.d, energy: this.energy };
    let outcome = 'completed', reason = '', dur = 0, actual = {};
    if (action === 'explore_together') {
      dur = 30; let newCells = 0, together = 0, p = { ...this.g1 }, q = { ...this.g2 }, heading = r.range(0, 6.283);
      for (let k = 0; k < 30; k++) {
        let moved = false;
        for (let tries = 0; tries < 6 && !moved; tries++) {
          const nx = p.x + 1.4 * Math.sin(heading), nz = p.z + 1.4 * Math.cos(heading);
          if (Math.abs(nx) < 12.8 && Math.abs(nz) < 12.8 && !this.obstacles.some((o) => Math.hypot(nx - o.x, nz - o.z) < o.r)) { p = { x: nx, z: nz }; moved = true; } else heading += r.range(1, 2.5);
        }
        if (r.next() < 0.25) heading += r.range(-1, 1);
        const c = this._cell(p); if (!this.visited.has(c)) { this.visited.add(c); newCells++; }
        // GEN-02 takip: 1,45 m/sn, engel arkasında kalırsa kaygınlık ve engel sayısıyla yavaşlar
        const gap = Math.hypot(p.x - q.x, p.z - q.z), blk = this._blockers(q, p), sp = Math.max(0.3, 1.45 - this.slip - 0.45 * blk);
        if (gap > 1.4) { const m = Math.min(gap - 1.4, sp); q = { x: q.x + (p.x - q.x) / gap * m, z: q.z + (p.z - q.z) / gap * m }; }
        if (Math.hypot(p.x - q.x, p.z - q.z) <= SHARE_RADIUS) together++;
        if (this._drain(1, 1.4)) { outcome = 'failed'; reason = 'Enerji tükendi'; dur = k + 1; break; }
      }
      this.g1 = p; this.g2 = q; if (r.next() < 0.45) this.unshared = Math.min(8, this.unshared + 1);
      actual = { newCells, together: together / Math.max(1, dur) };
      if (outcome === 'completed') {
        const ok = newCells >= 3 && actual.together >= 0.5;
        outcome = ok ? 'completed' : 'failed'; reason = ok ? `${newCells} yeni hücre, birlikte %${Math.round(actual.together * 100)}` : newCells < 3 ? 'Yeni alan bulunamadı' : 'GEN-02 geride kaldı';
        if (ok) this.cellsTogether += newCells;
      }
    } else if (action === 'reunite') {
      const blk = this._blockers(this.g2, this.g1), sp = Math.max(0.25, 1.3 - this.slip - 0.3 * blk), need = Math.max(0, this.d - 1.6) / sp;
      const stuck = r.next() < Math.min(0.85, 0.18 * blk + this.slip);
      if (stuck || need > 25) { dur = 25; const m = stuck ? r.range(0, 0.5) : 25 * sp / this.d; this.g2 = { x: this.g2.x + (this.g1.x - this.g2.x) * m, z: this.g2.z + (this.g1.z - this.g2.z) * m }; outcome = 'failed'; reason = stuck ? 'Engelde takıldı' : 'Süre doldu'; }
      else { dur = need; const m = (this.d - 1.6) / this.d; this.g2 = { x: this.g2.x + (this.g1.x - this.g2.x) * m, z: this.g2.z + (this.g1.z - this.g2.z) * m }; reason = 'Buluştuk'; }
      this._drain(dur, 0);
    } else if (action === 'share') {
      dur = 0.5; this.lastShare = this.t;
      if (this.d > SHARE_RADIUS) { outcome = 'failed'; reason = 'Mesafe 2,4 m üstünde'; }
      else if (this.unshared <= 0) { outcome = 'failed'; reason = 'Aktarılacak yeni örnek yok'; }
      else { actual = { shared: this.unshared }; this.sharedTotal += this.unshared; reason = this.unshared + ' örnek aktarıldı'; this.unshared = 0; }
    } else if (action === 'recharge') {
      const L = Math.hypot(this.g1.x - CHARGER.x, this.g1.z - CHARGER.z), blk = this._blockers(this.g1, CHARGER), travel = L / 1.6 + 4 * blk;
      dur = travel; this._drain(travel, 1.6);
      if (r.next() < Math.min(0.6, 0.12 * blk + this.slip * 0.5)) { dur = Math.min(travel, 20); outcome = 'failed'; reason = 'İstasyon yolunda engelde takıldı'; this.g1 = { x: this.g1.x + (CHARGER.x - this.g1.x) * 0.4, z: this.g1.z + (CHARGER.z - this.g1.z) * 0.4 }; }
      else { this.g1 = { x: CHARGER.x + 0.8, z: CHARGER.z }; const ch = Math.max(0, 94 - this.energy) / 9.5; dur += ch; this.energy = Math.max(this.energy, 94); this.rechargeArmed = false; reason = 'Şarj %94'; }
    } else { dur = 4; this._drain(4, 0); reason = 'Bekleme süresi doldu'; }
    if (this.energy < 60) this.rechargeArmed = true;
    this.t += dur;
    return { action, outcome, success: action === 'wait' ? null : outcome === 'completed' ? true : outcome === 'failed' ? false : null, duration: dur, reason, actual, start: s0 };
  }
  utility() { return this.cellsTogether + 2 * this.sharedTotal - 15 * this.depletions; }
}

/** Bir oturumu (süre sınırlı) verilen politikayla yürütür. Olaylar isteğe bağlı olarak öğrenmeye beslenir. */
export function runSession(seed, policy, { pred = null, horizon = 900, autoShare = true, log = null } = {}) {
  const sim = new PairSim(seed); let decisions = 0;
  while (sim.t < horizon && decisions < 400) {
    const s = sim.state({ autoShare }), ch = policy(s, sim);
    const action = ch.action || 'wait', P = action === 'wait' || !pred ? null : pred.predict(action, { distBand: distBand(s.d), energyBand: energyBand(s.energy) });
    const res = sim.run(action); decisions++;
    const ev = { id: `sim-${seed}-${decisions}`, actor: ACTOR_OF[action], action, origin: 'simülasyon', simTime: sim.t, wallTime: 0, start: s, predicted: P, outcome: res.outcome, success: res.success, duration: res.duration, reason: res.reason, actual: res.actual };
    if (pred) pred.observe(cleanEvent(ev));
    if (log) log.push(ev);
  }
  return { seed, utility: sim.utility(), cells: sim.cellsTogether, shared: sim.sharedTotal, depletions: sim.depletions, decisions };
}

/**
 * Kontrollü eşli karşılaştırma: aynı tohum = aynı başlangıç koşulu ve aynı rastgelelik akışı.
 * Tek değişen müdahale: A dalında `first` eylemi, B dalında `alt` eylemi önce uygulanır; ardından aynı eylem (`then`) ölçülür.
 */
export function controlledComparison(seeds, { first = 'reunite', alt = 'wait', then = 'explore_together', condition = (s) => s.d > SHARE_RADIUS } = {}) {
  const rows = [];
  for (const seed of seeds) {
    const A = new PairSim(seed), B = new PairSim(seed);
    if (!condition(A.state())) continue;
    A.run(first); B.run(alt);
    const ra = A.run(then), rb = B.run(then);
    rows.push({ seed, a: ra.success ? 1 : 0, b: rb.success ? 1 : 0 });
  }
  const n = rows.length, ma = n ? rows.reduce((s, r) => s + r.a, 0) / n : 0, mb = n ? rows.reduce((s, r) => s + r.b, 0) / n : 0;
  const diffs = rows.map((r) => r.a - r.b), md = n ? diffs.reduce((s, x) => s + x, 0) / n : 0;
  const sd = n > 1 ? Math.sqrt(diffs.reduce((s, x) => s + (x - md) ** 2, 0) / (n - 1)) : 0, half = n > 1 ? 1.96 * sd / Math.sqrt(n) : null;
  return { n, first, alt, then, pA: ma, pB: mb, diff: md, ci: half === null ? null : [md - half, md + half] };
}
