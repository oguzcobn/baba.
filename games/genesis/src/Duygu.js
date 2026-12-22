// GENESIS · Duygu — üzülme senaryoları ve zamanla öğrenilen başa çıkma (simüle edilmiş duygu durumu; gerçek his değil).
// Bir aksilik olduğunda üzüntü değeri yükselir. Karakter bir başa çıkma yolu seçer: yeniden dene, yardım iste, mola ver.
// Yol işe yararsa (40 sn içinde aynı işte başarı) o olay türü için o yolun başarı sayısı artar ve dayanıklılık yükselir;
// bir dahaki sefere aynı olay daha az üzer ve işe yarayan yol daha sık seçilir. Bu sayaç tabanlı bir öğrenmedir.

export const DUYGU_KEY = 'genesis.duygu';
export const KINDS = {
  'kapalı yol': 'Gitmek istediği yere ulaşamadı',
  'nesne başkasında': 'İstediği nesneyi başkası tutuyordu',
  'elden kaydı': 'Taşıdığı nesne elinden kaydı',
  'ortak görev': 'Ortak görev başarısız oldu',
  'tahmin tutmadı': 'Deneyde tahmini tutmadı',
};
export const STRATEGIES = ['yeniden dene', 'yardım iste', 'mola ver'];
export const STRAT_TR = { 'yeniden dene': 'yeniden denemek', 'yardım iste': 'yardım istemek', 'mola ver': 'kısa bir mola vermek' };
const WEIGHT = { 'kapalı yol': 0.55, 'nesne başkasında': 0.45, 'elden kaydı': 0.4, 'ortak görev': 0.6, 'tahmin tutmadı': 0.35 };
const HALF_LIFE = 40, WINDOW = 40;
const blankStats = () => Object.fromEntries(Object.keys(KINDS).map((k) => [k, { seen: 0, ...Object.fromEntries(STRATEGIES.map((s) => [s, { tried: 0, worked: 0 }])) }]));

export class Duygu {
  constructor(storage) {
    this.storage = storage; this.t = 0; this.sad = [0, 0]; this.last = [null, null]; this.pending = [null, null]; this.log = [];
    this.stats = [blankStats(), blankStats()];
    try { const d = JSON.parse(storage?.getItem(DUYGU_KEY) || 'null');
      if (Array.isArray(d?.stats)) d.stats.slice(0, 2).forEach((st, w) => { for (const k of Object.keys(KINDS)) { const o = st?.[k]; if (!o) continue;
        this.stats[w][k].seen = Math.max(0, o.seen | 0); for (const s of STRATEGIES) { const x = o[s]; if (x) { this.stats[w][k][s].tried = Math.max(0, x.tried | 0); this.stats[w][k][s].worked = Math.min(Math.max(0, x.worked | 0), this.stats[w][k][s].tried); } } } }); } catch { /* bozuk kayıt */ }
  }
  save() { try { this.storage?.setItem(DUYGU_KEY, JSON.stringify({ v: 1, stats: this.stats })); } catch { /* kota */ } }
  /** Dayanıklılık 0–1: işe yarayan başa çıkma deneyimi arttıkça yükselir. */
  resilience(w, kind) { const st = this.stats[w][kind]; const worked = STRATEGIES.reduce((n, s) => n + st[s].worked, 0); return Math.min(0.8, worked * 0.2); }
  /** Başarı oranı (Laplace düzeltmeli); en yükseği seçilir, eşitlikte sıra: yeniden dene, yardım iste, mola ver.
   * Hiç denenmemiş bir yol varsa önce o denenir (keşif). */
  choose(w, kind) {
    const st = this.stats[w][kind], untried = STRATEGIES.find((s) => !st[s].tried);
    if (untried) return untried;
    return STRATEGIES.map((s) => [s, (st[s].worked + 1) / (st[s].tried + 2)]).sort((a, b) => b[1] - a[1])[0][0];
  }
  /** Bir aksilik: üzüntü artar, başa çıkma yolu seçilir. */
  upset(w, kind, detail = '') {
    if (!KINDS[kind]) return null;
    if (this.pending[w]) this._close(w, false);
    const st = this.stats[w][kind]; st.seen++;
    const r = this.resilience(w, kind), add = WEIGHT[kind] * (1 - r);
    this.sad[w] = Math.min(1, this.sad[w] + add);
    const strategy = this.choose(w, kind); st[strategy].tried++;
    this.pending[w] = { kind, strategy, until: this.t + WINDOW };
    this.last[w] = { kind, detail, strategy, t: this.t, add };
    this.log.push({ w, t: +this.t.toFixed(1), kind, strategy, add: +add.toFixed(2) }); this.log = this.log.slice(-40);
    this.save();
    return { kind, strategy, add, resilience: r, sad: this.sad[w], seen: st.seen };
  }
  /** İşin başarıyla tamamlandığı an: bekleyen yol işe yaradı. */
  success(w, kind = null) {
    const p = this.pending[w]; if (!p || (kind && kind !== p.kind)) return null;
    return this._close(w, true);
  }
  _close(w, ok) {
    const p = this.pending[w]; if (!p) return null; this.pending[w] = null;
    if (ok) { this.stats[w][p.kind][p.strategy].worked++; this.sad[w] = Math.max(0, this.sad[w] - 0.3); }
    this.save(); return { ...p, ok };
  }
  /** Zaman: üzüntü yarı ömürle söner; mola veriliyorsa iki kat hızlı söner; süresi dolan yol başarısız sayılır. */
  tick(dt) {
    this.t += dt; const out = [];
    for (const w of [0, 1]) {
      const fast = this.pending[w]?.strategy === 'mola ver' ? 2 : 1;
      this.sad[w] *= Math.pow(0.5, (dt * fast) / HALF_LIFE); if (this.sad[w] < 0.005) this.sad[w] = 0;
      if (this.pending[w] && this.t > this.pending[w].until) out.push({ w, ...this._close(w, false) });
    }
    return out;
  }
  mood(w) { const s = this.sad[w]; return s > 0.5 ? 'çok üzgün' : s > 0.25 ? 'üzgün' : s > 0.05 ? 'biraz üzgün' : 'iyi'; }
  /** Öğrenilenlerin özeti (Seviye paneli için). */
  lessons(w) {
    return Object.keys(KINDS).filter((k) => this.stats[w][k].seen).map((k) => {
      const st = this.stats[w][k], best = STRATEGIES.filter((s) => st[s].tried).map((s) => [s, st[s].worked, st[s].tried]).sort((a, b) => b[1] / b[2] - a[1] / a[2] || b[2] - a[2])[0];
      return { kind: k, seen: st.seen, resilience: this.resilience(w, k), best, text: `${KINDS[k]} (${st.seen} kez). ` + (best && best[1] ? `En işe yarayan: ${STRAT_TR[best[0]]} (${best[2]} denemede ${best[1]} kez).` : 'Henüz işe yarayan bir yol bulamadı.') };
    });
  }
}

/** Kişiliğe göre üzüntü ve başa çıkma cümleleri. */
export function sadLine(w, kind, strategy, seen, partner) {
  const first = seen <= 1;
  const g = {
    'kapalı yol': ['Hedefe ulaşamadım. Bu planım işe yaramadı; biraz moralim bozuldu.', 'Ya, oraya gidemedim… Biraz üzüldüm.'],
    'nesne başkasında': ['İstediğim nesne başkasının elinde. Beklediğim sonuç bu değildi.', 'Ben de onu almak istiyordum… Biraz kırıldım.'],
    'elden kaydı': ['Nesne elimden kaydı. Bu kötü bir sonuç oldu.', 'Eyvah, elimden kaçtı! Canım sıkıldı.'],
    'ortak görev': ['Ortak görevi bitiremedik. Bu beni üzdü.', 'Birlikte başaramadık… Çok istemiştim.'],
    'tahmin tutmadı': ['Tahminim ölçümden çok saptı. Modelime güvenim azaldı.', 'Tahminim tutmadı… Biraz bozuldum.'],
  }[kind][w];
  const plan = { 'yeniden dene': w ? 'Bir daha deneyeceğim.' : 'Bir kez daha deneyeceğim.', 'yardım iste': `${partner}, bana yardım eder misin?`, 'mola ver': w ? 'Biraz mola verip toparlanayım.' : 'Kısa bir mola verip durumu değerlendireceğim.' }[strategy];
  const learned = first ? '' : (w ? ' Bunu daha önce de yaşadım, eskisi kadar üzmüyor.' : ' Bu durumu daha önce yaşadım; etkisi azaldı.');
  return g + learned + ' ' + plan;
}
export const COMFORT = ['Üzülme, bu ölçümle bir sonraki denemede daha iyi tahmin ederiz.', 'Hiç dert etme be! Ben buradayım, birlikte hallederiz.'];
