// GENESIS · Aşama 28 — Bilgi doğrulama: köken alanları ve çelişkiler (kural tabanlı; silme yok)
// Köken (origin): kaynak | gözlem | öğretim | tahmin | aktarım
//  - kaynak: Vikipedi özeti ya da Dünya rehberi (ikincil bilgi). Crossref yalnız yayın BAŞLIĞIDIR: kanıt sayılmaz.
//  - gözlem: karakterin kendi vizörü ya da fizik ölçümü.
//  - öğretim: Oğuzhan'ın söylediği / öğrettiği.
//  - tahmin: modelin ölçümden ÖNCE verdiği değer.
//  - aktarım: diğer karakterden duyulan; ilk köken `first` alanında saklanır.

export const FACTS_KEY = 'genesis.facts.28';
export const ORIGINS = ['kaynak', 'gözlem', 'öğretim', 'tahmin', 'aktarım'];
export const ORIGIN_TR = { kaynak: 'kaynak', gözlem: 'kendi gözlemim', öğretim: 'Oğuzhan’ın öğretimi', tahmin: 'model tahmini', aktarım: 'aktarım' };
export const NAMES = ['GEN-01', 'Ulaş'];
const CAP = 300;
const NUM_TOL = { mesafe: 0.34 };                         // sayısal çelişki eşiği (m) — top deneyinin isabet toleransı
const norm = (s) => String(s ?? '').trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
const okStr = (s, n) => typeof s === 'string' && s.trim().length > 0 && s.length <= n;
const fmtDate = (t) => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function validClaim(c) {
  return c && (c.who === 0 || c.who === 1) && okStr(c.subject, 60) && okStr(c.predicate, 30) && okStr(c.value, 300) &&
    ORIGINS.includes(c.origin) && c.source && typeof c.source === 'object' && okStr(c.source.type, 40) &&
    (c.source.url === undefined || (typeof c.source.url === 'string' && /^https:\/\/(tr\.wikipedia\.org|doi\.org)\//.test(c.source.url))) &&
    (c.source.first === undefined || okStr(c.source.first, 40)) && ['güçlü', 'orta', 'zayıf', 'yok'].includes(c.evidence) &&
    Number.isFinite(c.time) && (c.num === undefined || Number.isFinite(c.num));
}
/** Kanıt düzeyi kökene göre: ölçüm doğrudan; öğretim/kaynak orta; tahmin ve aktarım zayıf; Crossref başlığı kanıt değil. */
export function evidenceOf(origin, sourceType) {
  if (sourceType === 'Crossref') return 'yok';
  return { gözlem: 'güçlü', öğretim: 'orta', kaynak: 'orta', tahmin: 'zayıf', aktarım: 'zayıf' }[origin] || 'zayıf';
}
/** Anı defteri satırının kökeni (Memory24 satır biçimi değişmeden). */
export function originOfJournal(r) {
  if (r.kind === 'Öğretim') return { origin: 'öğretim', label: 'Oğuzhan’ın öğretimi' };
  if (r.kind === 'Vikipedi') return { origin: 'kaynak', label: 'kaynak · Vikipedi' };
  if (r.kind === 'Crossref') return { origin: 'kaynak', label: 'yalnız yayın başlığı · kanıt değil' };
  const m = /^(GEN-01|Ulaş) anlattı:/.exec(r.summary || '');
  return m ? { origin: 'aktarım', label: `aktarım · ${m[1]}` } : { origin: 'kaynak', label: 'kaynak · Dünya rehberi' };
}
export const crossrefSummary = (title) => `Crossref’te bu başlıkta bir yayın kaydı var: “${String(title).slice(0, 200)}”. Yalnız başlık; içeriği doğrulanmadı, bilimsel kanıt sayılmaz.`;

export class FactStore {
  constructor(storage, now = () => Date.now()) {
    this.storage = storage; this.now = now; this.temp = false;
    let d = null; try { d = JSON.parse(storage?.getItem(FACTS_KEY) || 'null'); } catch { d = null; }
    this.claims = Array.isArray(d?.claims) ? d.claims.filter(validClaim).slice(-CAP * 2) : [];
    this.lastWrite = 0;
  }
  save() { try { this.storage.setItem(FACTS_KEY, JSON.stringify({ v: 1, claims: this.claims })); this.temp = false; } catch { this.temp = true; } }
  /** İddia ekler. Aynı kişi+konu+özellik+değer+köken+kaynak zaten varsa yalnız zamanı tazelenir (kopya yok). */
  add({ who, subject, predicate, value, origin, source, num }) {
    const c = { who, subject: norm(subject).slice(0, 60), predicate: norm(predicate).slice(0, 30), value: String(value).trim().slice(0, 300), origin, source: { ...source }, time: this.now() };
    if (Number.isFinite(num)) c.num = num;
    c.evidence = evidenceOf(origin, source?.type);
    if (!validClaim(c)) return null;
    const same = this.claims.find((x) => x.who === c.who && x.subject === c.subject && x.predicate === c.predicate && norm(x.value) === norm(c.value) && x.origin === c.origin && x.source.type === c.source.type);
    if (same) { same.time = c.time; if (c.time - this.lastWrite > 60_000) { this.lastWrite = c.time; this.save(); } return same; }
    this.claims.push(c);
    const mine = this.claims.filter((x) => x.who === who);
    if (mine.length > CAP) { const drop = new Set(mine.slice(0, mine.length - CAP)); this.claims = this.claims.filter((x) => !drop.has(x)); }
    this.lastWrite = c.time; this.save(); return c;
  }
  about(who, subject, predicate = null) {
    const s = norm(subject), p = predicate && norm(predicate);
    return this.claims.filter((c) => c.who === who && c.subject === s && (!p || c.predicate === p));
  }
  /** Aynı konu+özellik için farklı değerler. Kanıtsız (Crossref) iddialar çelişki üretmez ama listede kalır. */
  differ(a, b) {
    if (Number.isFinite(a.num) && Number.isFinite(b.num)) return Math.abs(a.num - b.num) > (NUM_TOL[a.predicate] ?? 0.01);
    return norm(a.value) !== norm(b.value);
  }
  conflicts(who) {
    const groups = new Map();
    for (const c of this.claims) if (c.who === who && c.evidence !== 'yok') { const k = c.subject + '|' + c.predicate; (groups.get(k) || groups.set(k, []).get(k)).push(c); }
    const out = [];
    for (const [k, list] of groups) {
      const distinct = []; for (const c of list) if (!distinct.some((d) => !this.differ(d, c))) distinct.push(c);
      if (distinct.length > 1) { const [subject, predicate] = k.split('|'); out.push({ subject, predicate, claims: list.slice().sort((x, y) => y.time - x.time) }); }
    }
    return out;
  }
  describe(c) {
    const src = c.origin === 'aktarım' ? `${c.source.type} aktardı, ilk köken: ${c.source.first || 'bilinmiyor'}` : c.source.type;
    return `“${c.value}” (${ORIGIN_TR[c.origin]}, ${src}, ${fmtDate(c.time)}${c.evidence === 'yok' ? ', kanıt değil' : ''})`;
  }
  /** Konu hakkında yanıt: çelişki varsa iki tarafı da gösterir ve kesin hüküm vermez. */
  answer(who, subject, predicate = null) {
    const list = this.about(who, subject, predicate);
    if (!list.length) return null;
    const byPred = new Map(); for (const c of list) (byPred.get(c.predicate) || byPred.set(c.predicate, []).get(c.predicate)).push(c);
    const parts = [];
    for (const [p, cs] of byPred) {
      const real = cs.filter((c) => c.evidence !== 'yok'), titles = cs.filter((c) => c.evidence === 'yok');
      const distinct = []; for (const c of real.sort((a, b) => b.time - a.time)) if (!distinct.some((d) => !this.differ(d, c))) distinct.push(c);
      if (distinct.length > 1) parts.push(`${p}: kayıtlar çelişiyor — ${distinct.slice(0, 3).map((c) => this.describe(c)).join(' ile ')}. Hiçbirini silmedim; kesin hüküm veremem, yeniden ölçmek ya da sana sormak gerekiyor.`);
      else if (distinct.length === 1) parts.push(`${p}: ${this.describe(distinct[0])}.`);
      if (titles.length && !distinct.length) parts.push(`${p}: yalnız ${titles.length} yayın başlığı buldum; içeriğini okumadım, bunu bilgi ya da bilimsel kanıt sayamam.`);
    }
    return `${NAMES[who]} olarak “${norm(subject)}” hakkında: ` + parts.join(' ');
  }
}
