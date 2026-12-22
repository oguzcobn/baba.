// GENESIS · Kamera ajanı KAM-03 — hız gözcüsünün karar kısmı (DOM'suz, kural tabanlı)
// Her saniye ölçülen kare hızını izler. 3B yavaş kalırsa önlemleri TEK TEK dener: önce ölçer, uygular, yeniden ölçer;
// en az %5 kazandırmayan önlemi geri alır. Uzun süre akıcı kalırsa son önlemi kaldırıp görüntüyü geri getirir.

export const SLOW = 34, GOOD = 50, SMOOTH = 57, MIN_GAIN = 0.05, WINDOW = 5, WARMUP = 6, RELEASE_AFTER = 30, REST = 300;
export const TWEAKS = [
  { key: 'dpr', name: 'çözünürlüğü biraz düşürmek' },
  { key: 'visor', name: 'robot gözünü daha seyrek güncellemek' },
  { key: 'shadow', name: 'gölgeleri daha seyrek yenilemek' },
];
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), r0 = (x) => (x < 10 ? x.toFixed(1).replace('.', ',') : Math.round(x));

export class SpeedAgent {
  /** set(key, on): önlemi gerçekten uygular ya da geri alır. */
  constructor(set = () => {}) { this.set = set; this.t = 0; this.last = []; this.kept = []; this.locked = new Set(); this.tried = new Set(); this.trial = null; this.release = null; this.state = null; this.cand = null; this.smooth = 0; this.restUntil = 0; this.log = []; this.fps = 0; this.checks = 0; }
  busy() { return !!(this.trial || this.release || this.kept.length); }
  _say(text) { this.log.push({ t: this.t, text }); this.log = this.log.slice(-20); return text; }
  _mean() { return avg(this.last.slice(-WINDOW)); }
  /** Saniyede bir çağrılır. ctx: {auto, level, flat}. Dönen: söylenecek cümle ya da null. */
  sample(fps, { auto = true, level = 'low', flat = false } = {}) {
    if (!(fps > 0)) return null;
    this.t++; this.checks++; this.fps = fps; this.last.push(fps); if (this.last.length > 60) this.last.shift();
    if (this.t <= WARMUP) return null;                                  // açılıştaki yükleme takılması sayılmaz
    if ((!auto || flat) && this.busy()) this.reset();
    if (this.trial) return this._trial();
    if (this.release) return this._release();
    const m = this._mean(), st = m >= GOOD ? 'akıcı' : m >= SLOW ? 'idare eder' : 'yavaş';
    let say = null;
    if (st !== this.state) { this.cand = this.cand?.st === st ? { st, n: this.cand.n + 1 } : { st, n: 1 }; if (this.cand.n >= 3) { const first = this.state === null; this.state = st; this.cand = null; if (!first || st === 'yavaş') say = this._say(st === 'akıcı' ? `Akıcı: ${r0(m)} kare/sn.` : st === 'idare eder' ? `Hız ${r0(m)} kare/sn; idare eder, izliyorum.` : `Yavaşladı: ${r0(m)} kare/sn.` + (flat ? '' : auto ? ' Önlem deniyorum.' : ' Kaliteyi sen seçtin, dokunmuyorum. Ayarlar’dan Otomatik ya da Düşük seçebilirsin.')); } } else this.cand = null;
    if (!auto || flat) return say;
    if (m < SLOW && level === 'low' && this.last.length >= WINDOW && this.t >= this.restUntil) {
      const T = TWEAKS.find((x) => !this.tried.has(x.key));
      if (T) { this.tried.add(T.key); this.trial = { T, before: m, n: 0, got: [] }; this.set(T.key, true); this.smooth = 0; return say; }
      this.restUntil = this.t + REST; this.tried = new Set(this.kept);
      return this._say(`Deneyebileceğim önlemler bitti; hız ${r0(m)} kare/sn. Beş dakika sonra yeniden bakacağım.`);
    }
    this.smooth = fps > SMOOTH ? this.smooth + 1 : 0;
    const key = [...this.kept].reverse().find((k) => !this.locked.has(k));
    if (this.smooth >= RELEASE_AFTER && key) { this.smooth = 0; this.set(key, false); this.release = { key, n: 0, got: [] }; }
    return say;
  }
  _trial() {
    const X = this.trial; if (++X.n === 1) return null; X.got.push(this.fps); if (X.got.length < WINDOW) return null;   // ilk saniye geçiş, sayılmaz
    this.trial = null; const after = avg(X.got), gain = (after - X.before) / X.before; this.last = X.got.slice();
    if (gain >= MIN_GAIN) { this.kept.push(X.T.key); return this._say(`${X.T.name[0].toLocaleUpperCase('tr') + X.T.name.slice(1)} işe yaradı: ${r0(X.before)} → ${r0(after)} kare/sn.`); }
    this.set(X.T.key, false); return this._say(`${X.T.name[0].toLocaleUpperCase('tr') + X.T.name.slice(1)} işe yaramadı (${r0(X.before)} → ${r0(after)}); geri aldım.`);
  }
  _release() {
    const X = this.release, T = TWEAKS.find((t) => t.key === X.key); if (++X.n === 1) return null; X.got.push(this.fps); if (X.got.length < WINDOW) return null;
    this.release = null; const m = avg(X.got); this.last = X.got.slice();
    if (m < GOOD) { this.set(X.key, true); this.locked.add(X.key); return this._say(`${T.name[0].toLocaleUpperCase('tr') + T.name.slice(1)} hâlâ gerekli; açık bırakıyorum.`); }
    this.kept = this.kept.filter((k) => k !== X.key); this.tried.delete(X.key); return this._say(`Hız rahat (${r0(m)} kare/sn); görüntü kalitesini geri verdim.`);
  }
  reset() { for (const T of TWEAKS) this.set(T.key, false); this.kept = []; this.trial = this.release = null; this.tried.clear(); this.locked.clear(); this.smooth = 0; }
  report({ flat = false, levelName = '' } = {}) {
    if (this.t <= WARMUP) return 'KAM-03: Ölçüme yeni başladım, birkaç saniye bekle.';
    const k = this.kept.map((x) => TWEAKS.find((t) => t.key === x).name), l = this.log.at(-1);
    return `KAM-03: Son ${Math.min(WINDOW, this.last.length)} saniyede ${r0(this._mean())} kare/sn${flat ? ' (2B harita; bu tarayıcıda 3B kapalı)' : `, kalite ${levelName}`}. ${this.checks} kez ölçtüm.` + (k.length ? ` Açık önlemler: ${k.join(', ')}.` : '') + (l ? ` Son notum: ${l.text}` : '');
  }
}

/** Kameranın duracağı açı: şimdiki açıya en yakın, engelsiz ve karakteri gören nokta. free(x,z): nokta boş ve görüş açık mı. */
export function pickAngle(angle, cx, cz, radius, free) {
  for (let i = 0; i <= 12; i++) for (const s of i ? [1, -1] : [1]) { const g = angle + s * i * (Math.PI / 12); if (free(cx + Math.sin(g) * radius, cz + Math.cos(g) * radius)) return g; }
  return null;
}
