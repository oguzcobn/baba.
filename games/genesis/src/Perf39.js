// GENESIS · Aşama 39 — Performans ölçümü ve kalite yöneticisi (DOM'suz; Node'da sınanır)
// Ölçümler gerçek kare zamanlarından gelir. Sekme gizliyken geçen süre ölçüme girmez.

/** Kalite düzeyleri. shadowEvery: gölge haritası kaç karede bir yenilenir. */
export const LEVELS = {
  low: { name: 'Düşük', dpr: 1.0, bloom: false, shadow: 1024, shadowEvery: 3, far: true },
  medium: { name: 'Orta', dpr: 1.35, bloom: true, shadow: 1024, shadowEvery: 2, far: false },
  high: { name: 'Yüksek', dpr: 2.0, bloom: true, shadow: 2048, shadowEvery: 1, far: false },
};
export const ORDER = ['low', 'medium', 'high'];
export const DOWN_FPS = 34, UP_FPS = 55, DOWN_AFTER = 2, UP_AFTER = 8;
export const LONG_MS = 50, GAP_MS = 1000;   // 50 ms üstü "takılma"; 1 sn üstü boşluk sekme geçişidir, sayılmaz

export function quantile(list, q) { if (!list.length) return 0; const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]; }

/** Kare süreleri: ms cinsinden ham aralıklar. */
export class FrameStats {
  constructor() { this.ms = []; this.long = 0; this.skipped = 0; }
  push(ms) { if (!(ms > 0)) return; if (ms > GAP_MS) { this.skipped++; return; } this.ms.push(ms); if (ms > LONG_MS) this.long++; }
  /** Birikeni özetler ve sıfırlar. */
  take() { const m = this.ms, sum = m.reduce((a, b) => a + b, 0), r = { frames: m.length, sec: sum / 1000, fps: sum ? (m.length * 1000) / sum : 0, p50: quantile(m, 0.5), p95: quantile(m, 0.95), long: this.long }; this.ms = []; this.long = 0; return r; }
}

/**
 * Otomatik kalite: art arda 2 kötü saniyede bir düzey iner, 8 iyi saniyede bir düzey çıkar.
 * Çıkış sonrası hemen geri düşülürse o düzey bir daha denenmez (titreşim yok).
 */
export class QualityGovernor {
  constructor(start = 'high') { this.level = start; this.bad = 0; this.good = 0; this.ceiling = ORDER.length - 1; this.sinceUp = Infinity; }
  sample(fps) {
    if (!(fps > 0)) return null; const i = ORDER.indexOf(this.level); this.sinceUp++;
    this.bad = fps < DOWN_FPS ? this.bad + 1 : 0; this.good = fps > UP_FPS ? this.good + 1 : 0;
    if (this.bad >= DOWN_AFTER && i > 0) { if (this.sinceUp <= 10) this.ceiling = i - 1; this.bad = this.good = 0; this.level = ORDER[i - 1]; return this.level; }
    if (this.good >= UP_AFTER && i < this.ceiling) { this.bad = this.good = 0; this.sinceUp = 0; this.level = ORDER[i + 1]; return this.level; }
    return null;
  }
}

/** Oturum kaydı: en çok `max` örnek; toplam süre ve eğilim. Kişisel veri içermez, kendiliğinden bir yere gönderilmez. */
export class SessionLog {
  constructor(max = 360) { this.max = max; this.rows = []; this.sec = 0; this.frames = 0; this.long = 0; }
  add(r) { this.rows.push(r); if (this.rows.length > this.max) this.rows.shift(); this.sec += r.sec; this.frames += r.frames; this.long += r.long; }
  summary() {
    const R = this.rows; if (!R.length) return null;
    const heaps = R.map((r) => r.heap).filter(Number.isFinite), calls = R.map((r) => r.calls).filter(Number.isFinite), tris = R.map((r) => r.tris).filter(Number.isFinite), last = R.at(-1);
    // Bellek eğilimi: ilk ve son çeyreğin ortancası (tek bir çöp toplama anı sonucu bozmasın)
    const k = Math.max(1, Math.floor(heaps.length / 4)), h0 = quantile(heaps.slice(0, k), 0.5), h1 = quantile(heaps.slice(-k), 0.5);
    return { sec: this.sec, fps: this.sec ? this.frames / this.sec : 0, p50: quantile(R.map((r) => r.p50), 0.5), p95: quantile(R.map((r) => r.p95), 0.95), longPct: this.frames ? (100 * this.long) / this.frames : 0,
      heapStart: heaps.length ? h0 : null, heapEnd: heaps.length ? h1 : null, calls: calls.length ? Math.max(...calls) : null, tris: tris.length ? Math.max(...tris) : null, requests: last.requests, kb: last.kb, level: last.level };
  }
}
const n1 = (x) => x.toFixed(1).replace('.', ',');
export function summaryText(s, device = '') {
  if (!s) return 'Henüz ölçüm yok; birkaç saniye bekle.';
  const t = [`${Math.floor(s.sec / 60)} dk ${Math.round(s.sec % 60)} sn ölçüldü`, `ortalama ${n1(s.fps)} kare/sn`, `kare süresi ortanca ${n1(s.p50)} ms, %95 sınırı ${n1(s.p95)} ms`, `takılma (50 ms üstü) %${n1(s.longPct)}`];
  t.push(s.heapEnd == null ? 'bellek: bu tarayıcı bildirmiyor' : `bellek ${n1(s.heapStart)} → ${n1(s.heapEnd)} MB`);
  if (s.calls != null) t.push(`çizim çağrısı en çok ${s.calls}, üçgen en çok ${Math.round(s.tris / 1000)} bin`);
  t.push(`ağ isteği ${s.requests} (${Math.round(s.kb)} KB)`, `kalite ${LEVELS[s.level]?.name || '2B harita'}`);
  return t.join(' · ') + '.' + (device ? ` Cihaz: ${device}` : '');
}

/** WCAG karşıtlık oranı; renkler [r,g,b] 0–255. */
export function contrast(a, b) {
  const L = (c) => { const [r, g, bl] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Baloncuğu üst ve alt sınır arasına yerleştirir; sığmazsa üstte kalır ve en çok yükseklik bildirir. */
export function fitBubble(y, height, top, limit) { const room = Math.max(0, limit - top); return { y: Math.max(top, Math.min(y, limit - Math.min(height, room))), maxH: room }; }
