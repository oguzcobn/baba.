// GENESIS · Aşama 40 — Taşınabilir dosya şema 2'nin ek bölümleri: bilgi, bağlam, mekân, duygu, ilerleme (DOM'suz)
// Yalnız tanımlı alanlar alınır; aynı dosyayı iki kez içe aktarmak hiçbir sayıyı büyütmez.
import { validClaim, FACTS_KEY } from './Facts28.js';
import { validSeen, validTaught, CONTEXT_KEY } from './Context26.js';
import { validEntry, SPACE_KEY } from './Space29.js';
import { Duygu, DUYGU_KEY, KINDS, STRATEGIES } from './Duygu.js';
import { Progress, PROGRESS_KEY } from './Seviye.js';

export const EXTRA_KEYS = [FACTS_KEY, CONTEXT_KEY, SPACE_KEY, DUYGU_KEY, PROGRESS_KEY];
const SECTIONS = ['facts', 'seen', 'taught', 'space', 'duygu', 'progress'], LISTS = { facts: 1200, seen: 400, taught: 500, space: 400 };
const CAP = { facts: 300, seen: 80, taught: 120 };
const VALID = { facts: validClaim, seen: validSeen, taught: validTaught, space: validEntry };
const read = (st, k) => { try { return JSON.parse(st.getItem(k) || 'null'); } catch { return null; } };
const shim = (o) => ({ getItem: () => JSON.stringify(o), setItem() {} });
const cleanD = (stats) => new Duygu(shim({ stats })).stats, cleanP = (c) => new Progress(shim(c)).c;

export function readExtra(st) {
  const f = read(st, FACTS_KEY)?.claims, c = read(st, CONTEXT_KEY), s = read(st, SPACE_KEY)?.entries, pick = (l, v) => (Array.isArray(l) ? l.filter((x) => { try { return v(x); } catch { return false; } }) : []);
  return { facts: pick(f, validClaim), seen: pick(c?.seen, validSeen), taught: pick(c?.taught, validTaught), space: pick(s, validEntry), duygu: cleanD(read(st, DUYGU_KEY)?.stats), progress: cleanP(read(st, PROGRESS_KEY)) };
}
export function parseExtra(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || Object.keys(o).some((k) => !SECTIONS.includes(k)) || SECTIONS.some((k) => !Array.isArray(o[k]))) return { ok: false, error: 'Ek bölüm tanımsız ya da eksik alan içeriyor.' };
  for (const k in LISTS) if (o[k].length > LISTS[k]) return { ok: false, error: 'Kayıt sayısı çok yüksek.' };
  let invalid = 0; const out = {};
  for (const k in VALID) out[k] = o[k].filter((x) => { let y = false; try { y = !!VALID[k](x); } catch { y = false; } if (!y) invalid++; return y; });
  out.duygu = cleanD(o.duygu); out.progress = cleanP(o.progress); return { ok: true, extra: out, invalid };
}
const L = (s) => String(s).toLocaleLowerCase('tr');
const ID = {
  facts: (c) => [c.who, L(c.subject), L(c.predicate), L(c.value), c.origin, c.source?.type].join('|'),
  seen: (r) => [r.who, L(r.name), r.time].join('|'), taught: (r) => [r.who, L(r.name), r.teacher, r.time].join('|'), space: (e) => e.observer + '|' + e.id,
};
export function mergeExtra(st, inc) {
  const cur = readExtra(st), added = {}, out = {};
  for (const k in ID) {
    const m = new Map(cur[k].map((x) => [ID[k](x), x])); added[k] = 0;
    for (const x of inc[k]) { const id = ID[k](x), old = m.get(id); if (!old) { m.set(id, x); added[k]++; } else if (x.time > old.time) { m.set(id, x); added[k] += k === 'space' ? 1 : 0; } }
    const all = [...m.values()].sort((a, b) => a.time - b.time);
    out[k] = CAP[k] ? [0, 1].flatMap((w) => all.filter((x) => x.who === w).slice(-CAP[k])) : all;
  }
  // Sayaçlar toplanmaz: iki kaydın büyüğü alınır
  let up = 0; const max = (a, b) => { if (b > a) up++; return Math.max(a, b); };
  out.duygu = cur.duygu.map((s, w) => Object.fromEntries(Object.keys(KINDS).map((k) => { const a = s[k], b = inc.duygu[w][k]; return [k, { seen: max(a.seen, b.seen), ...Object.fromEntries(STRATEGIES.map((q) => [q, { tried: max(a[q].tried, b[q].tried), worked: max(a[q].worked, b[q].worked) }])) }]; })));
  out.progress = cur.progress.map((c, w) => Object.fromEntries(Object.keys(c).map((k) => [k, max(c[k], inc.progress[w][k])])));
  const writes = { [FACTS_KEY]: JSON.stringify({ v: 1, claims: out.facts }), [CONTEXT_KEY]: JSON.stringify({ v: 1, seen: out.seen, taught: out.taught }), [SPACE_KEY]: JSON.stringify({ v: 1, entries: out.space }), [DUYGU_KEY]: JSON.stringify({ v: 1, stats: out.duygu }), [PROGRESS_KEY]: JSON.stringify(out.progress) };
  return { writes, added, counters: up, changed: up > 0 || Object.values(added).some(Boolean) };
}
/** Açık sayfadaki nesneleri depodan tazeler (yoksa sayfa kapanırken eski hâli geri yazılırdı). */
export function reloadExtra(a, st) {
  const x = readExtra(st);
  if (a.facts28) a.facts28.claims = x.facts; if (a.context26) { a.context26.seen = x.seen; a.context26.taught = x.taught; }
  if (a.space29) { a.space29.m[0].clear(); a.space29.m[1].clear(); for (const e of x.space) a.space29.m[e.observer].set(e.id, e); }
  if (a.duygu) a.duygu.stats = x.duygu; if (a.progress) a.progress.c = x.progress;
}
