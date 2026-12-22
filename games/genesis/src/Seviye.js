// GENESIS · Seviye — karakterlerin ne kadar geliştiğini gerçek kayıtlardan hesaplar (tahmin ya da süs değil).
// Her beceri 0–100 arası: yapılan işin sayısından doymalı eğriyle (100·(1−e^(−x/k))). Seviye toplam puandan gelir.
// "İnsan bilinci" ölçülemez; bu karakterlerde bilinç yoktur. Panel bunu açıkça söyler ve yalnız gözlenebilir
// insan benzeri davranışları sayar.

export const PROGRESS_KEY = 'genesis.progress';
const blank = () => ({ arrive: 0, pick: 0, push: 0, joint: 0, jointHelp: 0, charge: 0, files: 0 });

/** Kalıcı sayaçlar (karakter başına). Yalnız bu tarayıcıda saklanır. */
export class Progress {
  constructor(storage) {
    this.storage = storage; this.c = [blank(), blank()];
    try { const d = JSON.parse(storage?.getItem(PROGRESS_KEY) || 'null'); if (Array.isArray(d)) d.slice(0, 2).forEach((o, i) => { for (const k of Object.keys(this.c[i])) if (Number.isFinite(o?.[k]) && o[k] >= 0) this.c[i][k] = Math.floor(o[k]); }); } catch { /* bozuk kayıt: sıfırdan */ }
  }
  add(who, key, n = 1) { if (!this.c[who] || !(key in this.c[who])) return; this.c[who][key] += n; try { this.storage?.setItem(PROGRESS_KEY, JSON.stringify(this.c)); } catch { /* kota */ } }
  get(who) { return { ...this.c[who] }; }
}

const sat = (x, k) => Math.round(100 * (1 - Math.exp(-Math.max(0, x) / k)));
export const LEVELS = ['Yeni uyandı', 'Etrafı tanıyor', 'Meraklı', 'Gözlemci', 'Öğrenen', 'Becerikli', 'Planlayan', 'Takım oyuncusu', 'Deneyimli', 'Usta'];

/**
 * src: { words, facts, conflicts, journal, research, asked, places, experiments, hits, counters, chargedOnce }
 * Hepsi bu karakterin gerçek kayıt sayıları.
 */
export function skills(src) {
  const c = src.counters || blank();
  const rate = src.experiments ? src.hits / src.experiments : 0;
  return [
    { key: 'dil', name: 'Sözcük ve bilgi', score: sat(src.words * 3 + src.facts, 30), why: `${src.words} nesne adı, ${src.facts} bilgi` },
    { key: 'hafiza', name: 'Hafıza', score: sat(src.journal + src.places * 2, 25), why: `${src.journal} anı, ${src.places} nesnenin yeri` },
    { key: 'merak', name: 'Merak ve araştırma', score: sat(src.asked + src.research * 2, 20), why: `${src.asked} konu sordu, ${src.research} kaynak okudu` },
    { key: 'yol', name: 'Yol bulma', score: sat(c.arrive, 8), why: `${c.arrive} kez hedefe vardı` },
    { key: 'el', name: 'El becerisi', score: sat(c.pick * 2 + c.push, 10), why: `${c.pick} nesne aldı, ${c.push} kez itti` },
    { key: 'takim', name: 'İş birliği', score: sat(c.joint * 3 + c.jointHelp, 8), why: `${c.joint} ortak görev bitti, ${c.jointHelp} kez rol devraldı` },
    { key: 'deney', name: 'Deney ve ölçme', score: sat(src.experiments * (0.5 + rate), 25), why: src.experiments ? `${src.experiments} deneme, %${Math.round(rate * 100)} isabet` : 'henüz deney yok' },
  ];
}
export function level(list) {
  const total = list.reduce((s, k) => s + k.score, 0), max = list.length * 100;
  const idx = Math.min(LEVELS.length - 1, Math.floor((total / max) * LEVELS.length));
  const lo = (idx / LEVELS.length) * max, hi = ((idx + 1) / LEVELS.length) * max;
  return { n: idx + 1, name: LEVELS[idx], total, max, toNext: idx === LEVELS.length - 1 ? 0 : Math.ceil(hi - total), pct: Math.round(((total - lo) / (hi - lo)) * 100) };
}

/** Gözlenebilir insan benzeri davranışlar. Son üçü bu yazılımda yapı gereği yoktur. */
export function humanLike(src) {
  const c = src.counters || blank();
  const items = [
    ['Bir nesneye ad vermeyi öğrendi', src.words > 0],
    ['Gördüğü bir şeyin yerini hatırladı', src.places > 0],
    ['Kimse sormadan merak edip soru sordu', src.asked > 0],
    ['Bilgisinin kaynağını söyledi', src.research > 0 || src.facts > 0],
    ['İki bilginin çeliştiğini fark etti', src.conflicts > 0],
    ['Önce tahmin edip sonra ölçtü', src.experiments > 0],
    ['Engellerin etrafından yol buldu', c.arrive > 0],
    ['Bir nesneyi eline alıp taşıdı', c.pick > 0],
    ['Başkasıyla iş bölüştü', c.joint > 0],
    ['Başaramayınca işi devretti ya da devraldı', c.jointHelp > 0],
    ['İhtiyacı için planını değiştirdi (şarj)', c.charge > 0 || src.chargedOnce],
  ].map(([t, ok]) => ({ t, ok, never: false }));
  const never = ['Bir şey hissetmek ve bunu yaşamak', 'Kendi amacını kendisi koymak', 'Sözcüklerin anlamını gerçekten kavramak'].map((t) => ({ t, ok: false, never: true }));
  const seen = items.filter((x) => x.ok).length;
  return { items: [...items, ...never], seen, of: items.length + never.length };
}

export const CONSCIOUSNESS_NOTE = 'İnsan bilinci: yok. Bilinç bilimsel olarak ölçülemiyor; bu iki karakter kurallar, sayaçlar ve küçük öğrenme modelleriyle çalışan bir simülasyon. Aşağıdaki liste bilinç değil, yalnızca dışarıdan görülebilen insan benzeri davranışları sayar.';
