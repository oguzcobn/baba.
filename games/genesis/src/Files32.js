// GENESIS · Aşama 32 eki — Dosyadan öğrenme (yalnız yerel; dosya içeriği hiçbir sunucuya gönderilmez)
// Kullanıcının seçtiği düz metin dosyaları (.txt .md .csv .json) tarayıcıda okunur. İçerik veri olarak ele alınır,
// komut olarak yürütülmez. Tanım cümleleri "kaynak" kökenli bilgi olur (kaynak türü: "Dosya: ad").
// Dosyadan çıkan konular otomatik araştırmaya (Vikipedi/Crossref) gönderilmez.

export const FILE_LIMITS = { files: 20, bytes: 200_000, claimsPerFile: 12, claimsTotal: 40 };
export const FILE_EXT = /\.(txt|md|markdown|csv|json)$/i;
const STOP = new Set('ve veya ile bir bu şu o da de ki mi için gibi daha çok en ama fakat ancak olarak olan olan ise her hem değil var yok kadar sonra önce göre ise bunu şunu onun bunun the and of to in is a for that on with as are'.split(' '));
const COPULA = /(dır|dir|dur|dür|tır|tir|tur|tür)$/;

/** Düz metin: markdown işaretleri, bağlantılar ve kod blokları ayıklanır; JSON ise yalnız metin değerleri alınır. */
export function plainText(raw, name = '') {
  let t = String(raw);
  if (/\.json$/i.test(name)) {
    try { const out = []; const walk = (v) => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk(JSON.parse(t)); t = out.join('. '); } catch { /* bozuk JSON düz metin sayılır */ }
  }
  return t.replace(/```[\s\S]*?```/g, ' ').replace(/<[^>]{0,200}>/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ').replace(/[#*_>`|]+/g, ' ').replace(/[ \t]+/g, ' ');
}
export function sentences(t) {
  return t.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length >= 8 && s.length <= 260);
}
/** "X ... -dır/-dir." biçimli tanım cümleleri → {subject, value}. Özne: ilk virgüle ya da ilk 1-3 sözcüğe kadar. */
export function definitions(list) {
  const out = [];
  for (const s of list) {
    const clean = s.replace(/[.!?]+$/, ''), words = clean.split(/\s+/);
    if (words.length < 3 || !COPULA.test(words.at(-1).toLocaleLowerCase('tr'))) continue;
    let subj = clean.includes(',') && clean.indexOf(',') < 40 ? clean.slice(0, clean.indexOf(',')) : words.slice(0, words.length > 4 ? 2 : 1).join(' ');
    subj = subj.replace(/['’](n?[ıiuü]n|[ıiuü]|[ae])$/i, '').trim();
    if (subj.length < 2 || subj.length > 40 || /^\d+$/.test(subj)) continue;
    out.push({ subject: subj.toLocaleLowerCase('tr'), value: clean.slice(0, 280) });
  }
  return out;
}
export function topics(t, n = 6) {
  const c = new Map();
  for (const w of t.toLocaleLowerCase('tr').match(/[a-zçğıöşü]{4,}/g) || []) if (!STOP.has(w)) c.set(w, (c.get(w) || 0) + 1);
  return [...c].filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).slice(0, n).map(([w]) => w);
}
/** Seçilen dosyaları özetler. files: [{name, size, text}] (metin okunmuş). */
export function learnFromFiles(files) {
  const report = { accepted: [], skipped: [], claims: [], topics: [] };
  for (const f of files.slice(0, FILE_LIMITS.files)) {
    if (!FILE_EXT.test(f.name)) { report.skipped.push(`${f.name}: desteklenmeyen tür`); continue; }
    if (f.size > FILE_LIMITS.bytes) { report.skipped.push(`${f.name}: 200 KB'tan büyük`); continue; }
    const text = plainText(f.text, f.name), defs = definitions(sentences(text)).slice(0, FILE_LIMITS.claimsPerFile);
    const src = ('Dosya: ' + f.name).slice(0, 40);
    for (const d of defs) if (report.claims.length < FILE_LIMITS.claimsTotal) report.claims.push({ ...d, source: src });
    report.topics.push(...topics(text).map((w) => ({ word: w, source: src })));
    report.accepted.push(f.name);
  }
  if (files.length > FILE_LIMITS.files) report.skipped.push(`${files.length - FILE_LIMITS.files} dosya: en çok ${FILE_LIMITS.files} dosya`);
  return report;
}
/** FactStore'a yazar; kimin öğrendiği seçilebilir. Döner: eklenen sayısı. */
export function applyFileClaims(facts, who, report) {
  let n = 0;
  for (const c of report.claims) if (facts.add({ who, subject: c.subject, predicate: 'tanım', value: c.value, origin: 'kaynak', source: { type: c.source } })) n++;
  return n;
}
/** Dosyadan gelen bilgileri siler (kullanıcı isteğiyle). */
export function forgetFiles(facts) {
  const before = facts.claims.length; facts.claims = facts.claims.filter((c) => !String(c.source?.type).startsWith('Dosya: ')); facts.save(); return before - facts.claims.length;
}
