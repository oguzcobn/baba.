// GENESIS · Aşama 31 — Hedefler ve kararlar (kural tabanlı öncelik; öğrenme değil)
// Öncelik: duraklatma > kullanıcı "Dur" > enerji (şarj) > güvenli hareket > kullanıcı görevi > deney > keşif > sosyal.
// Kullanıcı görevi şarj için askıya alınır ve şarjdan sonra kaldığı yerden sürer; iptal edilen görev asla yeniden başlamaz.

export const LOW = 18, FULL = 94, SAFE_COOLDOWN = 30;
export const GOAL_TR = { pause: 'duraklatma', charge: 'şarj', safety: 'güvenli hareket', user: 'kullanıcı görevi', experiment: 'deney', explore: 'keşif', social: 'sosyal', idle: 'bekleme' };
const ORDER = ['pause', 'charge', 'safety', 'user', 'experiment', 'explore', 'social', 'idle'];

export class GoalManager {
  constructor({ now = () => Date.now() } = {}) {
    this.now = now; this.seq = 0;
    this.current = null;      // {id, kind:'user'|..., label, params, source}
    this.suspended = [];      // askıdaki görevler (şarjdan sonra devam)
    this.cancelled = new Set();
    this.blocked = new Map(); // hedef etiketi → engellenme zamanı (sn, sim)
    this.goal = 'idle'; this.reason = 'Henüz bir hedef seçmedim.'; this.log = []; this.sim = 0;
  }
  _note(goal, reason) {
    if (goal === this.goal && reason === this.reason) return null;
    this.goal = goal; this.reason = reason;
    const e = { t: this.now(), sim: +this.sim.toFixed(1), goal, reason }; this.log.push(e); this.log = this.log.slice(-40); return e;
  }
  /** Kullanıcı komutu: yeni görev; önceki kullanıcı görevi ve askıdakiler iptal edilir. */
  request(label, params = {}) {
    for (const t of [this.current, ...this.suspended]) if (t) this.cancelled.add(t.id);
    this.suspended = [];
    const t = { id: ++this.seq, kind: 'user', label, params, source: 'kullanıcı' };
    this.current = t; return t;
  }
  /** "Dur" ya da "iptal": mevcut ve askıdaki tüm görevler iptal; hiçbiri yeniden başlamaz. */
  cancelAll(reason = 'kullanıcı durdurdu') {
    const n = [this.current, ...this.suspended].filter(Boolean);
    n.forEach((t) => this.cancelled.add(t.id)); this.current = null; this.suspended = [];
    this._note('idle', 'Görevler iptal edildi (' + reason + '); yeniden başlatmayacağım.'); return n.length;
  }
  /** Görev bitti (vardı) ya da başarısız oldu. */
  finish(id, ok, why = '') {
    if (this.current?.id !== id) return;
    const t = this.current; this.current = null;
    if (!ok && why) { this.blocked.set(t.label, this.sim); this._note('safety', `${t.label} görevini bıraktım: ${why} Aynı hedefi ${SAFE_COOLDOWN} sn kendiliğimden denemeyeceğim.`); }
  }
  isBlocked(label) { const t = this.blocked.get(label); return t != null && this.sim - t < SAFE_COOLDOWN; }
  /**
   * Bir adım karar. s = {dt, paused, energy, atCharger, trialActive, wants:{experiment, explore, social}}
   * Dönen eylem listesi: {do:'suspend', task} | {do:'charge'} | {do:'endCharge'} | {do:'resume', task}
   */
  step(s) {
    const acts = [];
    if (s.paused) { this._note('pause', 'Simülasyon duraklatıldı; zaman ve kararlar donuk.'); return acts; }
    this.sim += s.dt || 0;
    const charging = this.goal === 'charge';
    if (!charging && s.energy < LOW && !s.trialActive) {
      if (this.current) { this.suspended.push(this.current); acts.push({ do: 'suspend', task: this.current }); this.current = null; }
      acts.push({ do: 'charge' });
      const back = this.suspended.at(-1);
      this._note('charge', `Enerjim %${Math.floor(s.energy)}; %${LOW} altında olduğu için önce şarj istasyonuna gidiyorum` + (back ? `, sonra “${back.label}” görevine döneceğim.` : '.'));
      return acts;
    }
    if (charging) {
      if (this.current) {                                     // şarj sürerken yeni kullanıcı komutu
        if (s.energy < LOW) { const t = this.current; this.suspended.push(t); this.current = null; acts.push({ do: 'suspend', task: t }, { do: 'charge' });
          this._note('charge', `Enerjim %${Math.floor(s.energy)}; şarj bitmeden “${t.label}” görevine çıkamam. Şarjdan sonra gideceğim.`); return acts; }
        acts.push({ do: 'endCharge' }); this._note('user', `Enerjim %${Math.floor(s.energy)}; yeterli. Şarjı yarıda bırakıp “${this.current.label}” görevini yapıyorum.`); return acts;
      }
      if (s.energy < FULL) return acts;                       // şarj sürüyor
      const t = this.suspended.pop();
      if (t && !this.cancelled.has(t.id)) {
        this.current = t; acts.push({ do: 'resume', task: t });
        this._note('user', `Şarj bitti (%${Math.round(s.energy)}). Yarım kalan “${t.label}” görevine dönüyorum.`);
        return acts;
      }
    }
    if (this.current) { this._note('user', `Kullanıcının verdiği “${this.current.label}” görevini yapıyorum.`); return acts; }
    const w = s.wants || {};
    const pick = ['experiment', 'explore', 'social'].find((k) => w[k]);
    if (pick === 'experiment') this._note('experiment', 'Görev yok; enerji yeterli. Rampa ve top deneyine devam ediyorum.');
    else if (pick === 'explore') this._note('explore', 'Görev yok; enerji yeterli. Görmediğim alanları keşfediyorum.');
    else if (pick === 'social') this._note('social', 'Görev yok; Ulaş’la birlikte olmayı seçtim.');
    else if (this.goal !== 'safety' || !this.blocked.size) this._note('idle', 'Bekliyorum; verilmiş bir görev yok ve enerjim yeterli.');
    return acts;
  }
  /** Sohbet için: "ne yapıyorsun / neden" */
  explain() { return `Hedefim: ${GOAL_TR[this.goal]}. ${this.reason}` + (this.suspended.length ? ` Askıda: ${this.suspended.map((t) => '“' + t.label + '”').join(', ')}.` : ''); }
  history(n = 3) { return this.log.slice(-n).map((e) => `${e.sim} sn: ${GOAL_TR[e.goal]} — ${e.reason}`); }
}
export { ORDER };
