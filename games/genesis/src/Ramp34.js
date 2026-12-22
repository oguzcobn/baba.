// GENESIS · Aşama 34 — Deneylerden öğrenme: rampa ve top
// Her denemede önce iki modelin tahmini kaydedilir, sonra fizik ölçümü gelir ve hata yazılır.
// Temel model: o ana kadarki eğitim ölçümlerinin ortalaması (veri yokken 1,0 m varsayım).
// Öğrenen model: bırakma yüksekliğine göre doğrusal en küçük kareler (d = a·h + b).
// Değerlendirme: aynı tohumla seçilmiş, eğitimde hiç kullanılmayan doğrulama yükseklikleri; iki model aynı ölçümlerle karşılaştırılır.

export const RAMP_KEY = 'genesis.ramp.34';
export const IMPROVE_MIN = 0.15;   // öğrenen, temelden en az %15 düşük MAE vermeli
export const WIN_MIN = 0.7;        // ve doğrulama noktalarının en az %70'inde daha az hata yapmalı (şans eseri iyileşmeyi saymamak için)
export const HIT_TOL = 0.15;       // deney günlüğünde "isabet" sayılan mutlak hata (m)

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Rampa üzerindeki bırakma oranları (0 alt uç, 1 üst uç), 0,15–0,95 arası, iki ondalık. */
export function plan(seed, n) { const r = rng(seed), out = []; while (out.length < n) { const s = Math.round((0.15 + 0.8 * r()) * 100) / 100; if (!out.some((x) => Math.abs(x - s) < 0.04)) out.push(s); } return out; }

export class Baseline { constructor() { this.n = 0; this.sum = 0; } fit(h, d) { this.n++; this.sum += d; } predict() { return this.n ? this.sum / this.n : 1.0; } }
export class Linear {
  constructor() { this.x = []; this.y = []; this.a = 0; this.b = 0; this.ok = false; }
  fit(h, d) {
    this.x.push(h); this.y.push(d); const n = this.x.length; if (n < 2) return;
    const mx = this.x.reduce((s, v) => s + v, 0) / n, my = this.y.reduce((s, v) => s + v, 0) / n;
    let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (this.x[i] - mx) ** 2; sxy += (this.x[i] - mx) * (this.y[i] - my); }
    if (sxx < 1e-9) return; this.a = sxy / sxx; this.b = my - this.a * mx; this.ok = true;
  }
  predict(h, base) { return this.ok ? this.a * h + this.b : base; }
}
const f2 = (x) => x.toFixed(2).replace('.', ',');

/** Deney yöneticisi: sırayla eğitim ve doğrulama adımı verir; her ölçümden önce tahmin ister. */
export class RampLab {
  constructor({ height = 0.34, train = 8, valid = 6, trainSeed = 34, validSeed = 3400 } = {}) {
    this.height = height; this.trainS = plan(trainSeed, train); this.validS = plan(validSeed, valid).filter((s) => !this.trainS.includes(s));
    this.base = new Baseline(); this.lin = new Linear(); this.rows = []; this.pending = null; this.i = 0; this.validMeasured = [];
  }
  h(s) { return Math.round(s * this.height * 1000) / 1000; }
  /** Sıradaki adım: önce tahminler yazılır, sonra ölçüm beklenir. null: deney bitti. */
  next() {
    if (this.pending) return this.pending;
    const nT = this.trainS.length, nV = this.validS.length; if (this.i >= nT + nV) return null;
    const train = this.i < nT, s = train ? this.trainS[this.i] : this.validS[this.i - nT], h = this.h(s);
    const pb = this.base.predict(), pl = this.lin.predict(h, pb);
    this.pending = { phase: train ? 'eğitim' : 'doğrulama', s, h, predBase: pb, predLearn: pl, at: this.i };
    return this.pending;
  }
  /** Ölçüm geldi. Tahmin yoksa kabul edilmez (önce tahmin kuralı). */
  report(measured) {
    const p = this.pending; if (!p) throw new Error('Önce tahmin gerekir');
    if (!Number.isFinite(measured)) { this.pending = null; this.i++; this.rows.push({ ...p, measured: null, errBase: null, errLearn: null }); return this.rows.at(-1); }
    const row = { ...p, measured, errBase: measured - p.predBase, errLearn: measured - p.predLearn };
    this.rows.push(row); this.pending = null; this.i++;
    if (p.phase === 'eğitim') { this.base.fit(p.h, measured); this.lin.fit(p.h, measured); }
    return row;
  }
  done() { return this.i >= this.trainS.length + this.validS.length; }
  /** Doğrulama MAE: iki model de son hâlleriyle aynı doğrulama ölçümleri üzerinde. */
  summary() {
    const tr = this.rows.filter((r) => r.phase === 'eğitim' && r.measured != null), va = this.rows.filter((r) => r.phase === 'doğrulama' && r.measured != null);
    if (!va.length) return { train: tr.length, valid: 0, text: `Eğitim denemesi: ${tr.length}. Doğrulama henüz yapılmadı; karşılaştırma için en az bir doğrulama ölçümü gerekir.` };
    const pb = this.base.predict();
    const maeB = va.reduce((s, r) => s + Math.abs(r.measured - pb), 0) / va.length;
    const maeL = va.reduce((s, r) => s + Math.abs(r.measured - this.lin.predict(r.h, pb)), 0) / va.length;
    const wins = va.filter((r) => Math.abs(r.measured - this.lin.predict(r.h, pb)) < Math.abs(r.measured - pb)).length;
    const gain = maeB > 1e-9 ? (maeB - maeL) / maeB : 0, improved = gain >= IMPROVE_MIN && wins / va.length >= WIN_MIN;
    const model = this.lin.ok ? `öğrenilen ilişki: mesafe ≈ ${f2(this.lin.a)}·h ${this.lin.b < 0 ? '−' : '+'} ${f2(Math.abs(this.lin.b))} m` : 'öğrenen model henüz kurulamadı';
    const text = `${tr.length} eğitim + ${va.length} doğrulama denemesi. Doğrulama MAE: temel ${f2(maeB)} m · öğrenen ${f2(maeL)} m. ` +
      (improved ? `Öğrenen model %${Math.round(gain * 100)} daha az hata yaptı ve ${va.length} noktanın ${wins} tanesinde daha iyiydi (${model}).` : `İyileşme yok: öğrenen model temelden açıkça iyi değil (MAE farkı %${Math.round(gain * 100)}, ${va.length} noktanın ${wins} tanesinde daha iyi; ölçüt %15 ve %70). ${model[0].toLocaleUpperCase('tr') + model.slice(1)}.`);
    return { train: tr.length, valid: va.length, maeB, maeL, gain, wins, improved, text };
  }
  save(storage) { try { storage?.setItem(RAMP_KEY, JSON.stringify(this.rows.slice(-200))); } catch { /* kota */ } }
}
export function rowText(r) {
  if (r.measured == null) return `${r.phase} · h ${f2(r.h)} m · ölçüm alınamadı`;
  return `${r.phase} · h ${f2(r.h)} m · tahmin temel ${f2(r.predBase)} / öğrenen ${f2(r.predLearn)} · ölçüm ${f2(r.measured)} m · hata ${f2(Math.abs(r.errLearn))} m`;
}
