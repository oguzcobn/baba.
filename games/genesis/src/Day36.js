// GENESIS · Aşama 36 — Günlük yaşam (simülasyon saati)
// Saat yalnız simülasyon adımlarıyla ilerler: duraklatınca ve sekme gizliyken durur; gizliyken olay yazılmaz.
// Gün 07:00–22:00 arası ve varsayılan olarak 6 dakikalık simülasyon süresine sığar; gece atlanır.
// Hava yalnız gerçekten uygulanan iki etkiye sahiptir: ışık şiddeti ve yağmurda dışarı keşfin dinlenmeye dönmesi.

export const DAY_SECONDS = 360, START_H = 7, END_H = 22;
export const PHASES = [
  { from: 7, to: 11, key: 'keşif', name: 'Sabah keşfi' },
  { from: 11, to: 14, key: 'deney', name: 'Ortak deney' },
  { from: 14, to: 17, key: 'keşif', name: 'Öğleden sonra keşfi' },
  { from: 17, to: 20, key: 'dinlenme', name: 'Dinlenme' },
  { from: 20, to: 22, key: 'özet', name: 'Gün özeti' },
];
export const WEATHER = {
  açık: { name: 'açık', light: 1.0, outdoor: true },
  bulutlu: { name: 'bulutlu', light: 0.7, outdoor: true },
  yağmurlu: { name: 'yağmurlu', light: 0.45, outdoor: false },
};
export const WEATHER_EFFECTS = 'Havanın iki etkisi var: ışık (bulutluda %70, yağmurluda %45) ve yağmurda dışarı keşif yerine dinlenme. Fizik, enerji ve topun hareketi havadan etkilenmez.';
const EVENTS = { varış: 'kez hedefe varıldı', deney: 'deney atışı yapıldı', aktarım: 'bilgi aktarıldı', üzüntü: 'üzücü olay yaşandı', taşıma: 'nesne taşındı', ortak: 'ortak görev bitti' };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function weatherFor(day, seed = 36) { const r = rng(seed * 1000 + day)(); return r < 0.5 ? WEATHER.açık : r < 0.8 ? WEATHER.bulutlu : WEATHER.yağmurlu; }

export class DayLife {
  constructor({ daySeconds = DAY_SECONDS, seed = 36 } = {}) {
    this.dayS = daySeconds; this.seed = seed; this.day = 1; this.sec = 0; this.counts = {}; this.notes = []; this.hiddenDrops = 0; this.lastPhase = null; this.summaries = [];
    this.weather = weatherFor(1, seed);
  }
  hour() { return START_H + (this.sec / this.dayS) * (END_H - START_H); }
  clock() { const h = this.hour(), hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; }
  phase() {
    const h = this.hour(), p = PHASES.find((x) => h >= x.from && h < x.to) || PHASES.at(-1);
    if (p.key === 'keşif' && !this.weather.outdoor) return { ...p, key: 'dinlenme', name: p.name + ' (yağmur: içeride dinlenme)', rain: true };
    return p;
  }
  /** Simülasyon adımı. paused ya da hidden ise saat ilerlemez. Dönen olaylar: {phase} {summary} */
  tick(dt, { paused = false, hidden = false } = {}) {
    const out = []; if (paused || hidden) return out;
    this.sec += Math.min(dt, 0.25);
    if (this.sec >= this.dayS) { if (!this.summarized) out.push({ summary: this.summarize() }); this.summarized = false; this.day++; this.sec = 0; this.counts = {}; this.notes = []; this.weather = weatherFor(this.day, this.seed); this.lastPhase = null; }
    const p = this.phase(); if (p.name !== this.lastPhase) { this.lastPhase = p.name; out.push({ phase: p }); }
    return out;
  }
  /** Olay kaydı: sekme gizliyse ya da duraklatılmışsa yazılmaz. */
  record(kind, note = '', { paused = false, hidden = false } = {}) {
    if (paused || hidden) { this.hiddenDrops++; return false; }
    if (!EVENTS[kind]) return false; this.counts[kind] = (this.counts[kind] || 0) + 1; if (note) { this.notes.push(note); this.notes = this.notes.slice(-6); } return true;
  }
  summarize() {
    const parts = Object.keys(EVENTS).filter((k) => this.counts[k]).map((k) => `${this.counts[k]} ${EVENTS[k]}`);
    const text = `Gün ${this.day} özeti (hava ${this.weather.name}): ` + (parts.length ? parts.join(', ') + '.' : 'Bugün kayda değer bir olay olmadı.');
    const s = { day: this.day, weather: this.weather.name, counts: { ...this.counts }, text }; this.summarized = true; this.summaries.push(s); this.summaries = this.summaries.slice(-14); return s;
  }
  /** Işık çarpanı: gün saati ve hava (yalnız görsel). */
  light() { return this.weather.light; }
}
