// GENESIS · Aşama 25 — Taşınabilir hafıza ve deneyim günlüğü (DOM içermeyen çekirdek; Node testlerinde de çalışır)
// Dışa aktarılan kapsam: anı defteri, öğretilen görsel örnekler ve gerçek top deneyleri. Başka hiçbir şey.

import { readExtra, parseExtra, mergeExtra, EXTRA_KEYS } from './Tasima40.js';

export const SCHEMA = 2;                                    // 2 (Aşama 40): bilgi, bağlam, mekân, duygu, ilerleme eklendi; 1 de okunur
export const APP = 'GENESIS-HAFIZA';
export const MAX_BYTES = 1_000_000;
export const NAMES = ['GEN-01', 'Ulaş'];
export const STORE_SCHEMA_KEY = 'genesis.schema';          // {version:25, ...} — hangi uygulama aşamasının yazdığını belirtir
export const BACKUP_KEY = 'genesis.backup.25';              // taşıma/birleştirme öncesi ham yedek
export const EXPERIMENT_KEY = 'genesis.experiments.25';
export const JOURNAL_KEY = 'genesis.journal.24';
export const LABELS_KEY = 'genesis.09.labels';              // GEN-01 görsel örnekleri
export const PAIR_KEY = 'genesis.pair11';                   // Ulaş görsel örnekleri {good,bad,memory,auto}
/** Kodda kullanılan tüm localStorage anahtarları (Aşama 24 kaynağından çıkarıldı) — STATUS.md'de belgelenir. */
export const ALL_KEYS = ['genesis.09.labels', 'genesis.agent.v4', 'genesis.angle18', 'genesis.coach20', 'genesis.follow12', 'genesis.journal.24', 'genesis.map8', 'genesis.memory19', 'genesis.motor.live.v1', 'genesis.motor.v1', 'genesis.net23', 'genesis.pair11', 'genesis.replay17', 'genesis.social23', 'genesis.stage05.state', 'genesis.stage06.state', 'genesis.stage13.open', 'genesis.stage13.settings', 'genesis.talk.10', 'genesis.world16', EXPERIMENT_KEY, STORE_SCHEMA_KEY, BACKUP_KEY];
export const CAPS = { journal: 80, visual: 60, experiments: 200 };

const KINDS = ['Dünya', 'Öğretim', 'Vikipedi', 'Crossref'];
const COLORS = ['Turuncu', 'Mavi', 'Mor'];
const SHAPES = ['yuvarlak', 'köşeli', 'belirsiz'];
const RESULTS = ['isabet', 'sapma', 'iptal'];
const MIN_TIME = Date.UTC(2024, 0, 1);
const norm = (t) => String(t).trim().toLocaleLowerCase('tr');
export const safeURL = (u) => typeof u === 'string' && /^https:\/\/(tr\.wikipedia\.org|doi\.org)\/[^\s<>"']*$/.test(u) && u.length <= 300;
const isStr = (v, max, min = 0) => typeof v === 'string' && v.length >= min && v.length <= max;
const exactKeys = (o, keys, optional = []) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every((k) => keys.includes(k) || optional.includes(k)) && keys.every((k) => k in o);
const validTime = (t, now) => Number.isFinite(t) && t >= MIN_TIME && t <= now + 86_400_000;
const round3 = (v) => Math.round(v * 1000) / 1000;

/* ---------------- Kayıt doğrulayıcıları (yalnız tanımlı alanlar) ---------------- */
export function validJournal(r, now = Date.now()) {
  return exactKeys(r, ['who', 'kind', 'title', 'summary', 'topic', 'url', 'next', 'time']) &&
    (r.who === 0 || r.who === 1) && KINDS.includes(r.kind) && isStr(r.title, 120, 1) && isStr(r.summary, 550) && isStr(r.topic, 120) &&
    (r.url === '' || safeURL(r.url)) && Array.isArray(r.next) && r.next.length <= 5 && r.next.every((t) => isStr(t, 55, 1)) && validTime(r.time, now);
}
export function validSample(s) {
  return exactKeys(s, ['color', 'shape', 'ratio', 'fill', 'name']) && COLORS.includes(s.color) && SHAPES.includes(s.shape) &&
    Number.isFinite(s.ratio) && s.ratio >= 0 && s.ratio <= 1.0001 && Number.isFinite(s.fill) && s.fill >= 0 && s.fill <= 1.0001 && isStr(s.name, 30, 1) && s.name.trim().length > 0;
}
export function validExperiment(r, now = Date.now()) {
  return exactKeys(r, ['id', 'who', 'time', 'goal', 'action', 'result', 'success', 'detail']) &&
    isStr(r.id, 60, 4) && /^[a-z0-9-]+$/.test(r.id) && (r.who === 0 || r.who === 1) && validTime(r.time, now) &&
    Number.isFinite(r.goal) && r.goal >= 0 && r.goal <= 20 && isStr(r.action, 80, 1) && RESULTS.includes(r.result) &&
    typeof r.success === 'boolean' && r.success === (r.result === 'isabet') && isStr(r.detail, 160);
}
export const journalId = (r) => `${r.who}|${r.kind}|${norm(r.title)}|${r.time}`;
export const sampleId = (s) => `${norm(s.name)}|${s.color}|${s.shape}|${round3(s.ratio)}|${round3(s.fill)}`;

/* ---------------- Depolama yardımcıları ---------------- */
function readJSON(storage, key, fallback) { try { const raw = storage.getItem(key); return raw == null ? fallback : JSON.parse(raw); } catch { return fallback; } }
function readState(storage) {
  const now = Date.now();
  const journal = readJSON(storage, JOURNAL_KEY, []);
  const labels = readJSON(storage, LABELS_KEY, []);
  const pair = readJSON(storage, PAIR_KEY, null);
  const exps = readJSON(storage, EXPERIMENT_KEY, []);
  // Eski satırlardaki fazladan alanlar korunur (Memory24 ile uyum); dışa aktarımda yalnız tanımlı alanlar seçilir.
  const pickJ = (r) => ({ who: r.who, kind: r.kind, title: r.title, summary: r.summary, topic: r.topic, url: r.url, next: r.next, time: r.time });
  const pickS = (s) => ({ color: s.color, shape: s.shape, ratio: s.ratio, fill: s.fill, name: s.name });
  return {
    journal: Array.isArray(journal) ? journal.filter((r) => r && validJournal(pickJ(r), now)).map(pickJ) : [],
    visual: [Array.isArray(labels) ? labels.filter((s) => s && validSample(pickS(s))).map(pickS) : [], Array.isArray(pair?.memory) ? pair.memory.filter((s) => s && validSample(pickS(s))).map(pickS) : []],
    experiments: Array.isArray(exps) ? exps.filter((r) => validExperiment(r, now)) : [],
    pairRaw: pair && typeof pair === 'object' ? pair : null,
  };
}

/** İlk açılışta bir kez: mevcut ham kayıtları yedekler ve şema sürümünü yazar. Hiçbir eski kayıt silinmez. */
export function migrate(storage, now = Date.now()) {
  const info = readJSON(storage, STORE_SCHEMA_KEY, null);
  if (info && info.version >= 25) return { migrated: false, info };
  const backup = { createdAt: new Date(now).toISOString(), reason: 'Aşama 25 ilk açılış', keys: {} };
  for (const k of [JOURNAL_KEY, LABELS_KEY, PAIR_KEY]) { try { const v = storage.getItem(k); if (v != null) backup.keys[k] = v; } catch { /* yok */ } }
  try {
    if (storage.getItem(BACKUP_KEY) == null) storage.setItem(BACKUP_KEY, JSON.stringify(backup));
    const next = { version: 25, schemaPortable: SCHEMA, migratedAt: new Date(now).toISOString(), from: 24 };
    storage.setItem(STORE_SCHEMA_KEY, JSON.stringify(next));
    return { migrated: true, info: next };
  } catch (e) { return { migrated: false, error: 'Yedek yazılamadı: ' + (e?.message || e) }; }
}

/* ---------------- Dışa aktarma ---------------- */
export function buildExport(storage, now = Date.now()) {
  const s = readState(storage), x = readExtra(storage);
  const scope = {
    included: ['Anı defteri (GEN-01 ve Ulaş)', 'Öğretilen görsel örnekler (GEN-01 ve Ulaş)', 'Deney günlüğü (gerçek top deneyleri)', 'Bilgi ve kaynaklar', 'Nerede gördüğü ve kimin öğrettiği', 'Nesnelerin yeri', 'Duygu dersleri', 'Seviye sayaçları'],
    excluded: ['Sohbet geçmişi', 'Motor ve top beyni ağırlıkları', 'Harita ve takip istatistikleri', 'Aşama 13 olay hafızası', 'Ayarlar'],
    counts: {
      journal: NAMES.map((_, i) => s.journal.filter((r) => r.who === i).length),
      visual: s.visual.map((v) => v.length),
      experiments: NAMES.map((_, i) => s.experiments.filter((r) => r.who === i).length),
    },
  };
  return { app: APP, schema: SCHEMA, exportedAt: new Date(now).toISOString(), characters: NAMES.slice(), scope, data: { journal: s.journal, visual: s.visual, experiments: s.experiments, extra: x } };
}
export const exportScopeText = (exp) => {
  const c = exp.scope.counts;
  const x = exp.data.extra;
  return `Dışa aktarılan: anı defteri (GEN-01 ${c.journal[0]}, Ulaş ${c.journal[1]}), görsel örnekler (GEN-01 ${c.visual[0]}, Ulaş ${c.visual[1]}), deneyler (GEN-01 ${c.experiments[0]}, Ulaş ${c.experiments[1]}), ${x.facts.length} bilgi, ${x.seen.length + x.taught.length} görme/öğretim kaydı, ${x.space.length} nesne yeri, duygu dersleri ve seviye sayaçları. Dışarıda kalan: ${exp.scope.excluded.join(', ').toLocaleLowerCase('tr')}.`;
};

/* ---------------- İçe aktarma: ayrıştırma ve doğrulama ---------------- */
export function parseImport(text, now = Date.now()) {
  if (typeof text !== 'string') return { ok: false, error: 'Dosya metin değil.' };
  if (text.length > MAX_BYTES) return { ok: false, error: 'Dosya 1 MB sınırını aşıyor.' };
  let o; try { o = JSON.parse(text); } catch { return { ok: false, error: 'Geçerli JSON değil.' }; }
  if (!exactKeys(o, ['app', 'schema', 'exportedAt', 'characters', 'data'], ['scope'])) return { ok: false, error: 'Tanımsız ya da eksik üst düzey alan var.' };
  if (o.app !== APP) return { ok: false, error: 'Bu bir GENESIS hafıza dosyası değil.' };
  if (o.schema !== 1 && o.schema !== SCHEMA) return { ok: false, error: `Şema sürümü ${o.schema} desteklenmiyor (beklenen ${SCHEMA}).` };
  if (!isStr(o.exportedAt, 40) || !validTime(Date.parse(o.exportedAt), now)) return { ok: false, error: 'Dışa aktarma tarihi geçersiz.' };
  if (!Array.isArray(o.characters) || o.characters.length !== 2 || o.characters[0] !== NAMES[0] || o.characters[1] !== NAMES[1]) return { ok: false, error: 'Karakter listesi tanınmadı.' };
  const d = o.data;
  if (!exactKeys(d, ['journal', 'visual', 'experiments'].concat(o.schema === 2 ? ['extra'] : []))) return { ok: false, error: 'Veri bölümü tanımsız alan içeriyor.' };
  if (!Array.isArray(d.journal) || !Array.isArray(d.visual) || d.visual.length !== 2 || !d.visual.every(Array.isArray) || !Array.isArray(d.experiments)) return { ok: false, error: 'Veri tipleri geçersiz.' };
  if (d.journal.length > 1000 || d.visual.some((v) => v.length > 1000) || d.experiments.length > 2000) return { ok: false, error: 'Kayıt sayısı çok yüksek.' };
  const X = o.schema === 2 ? parseExtra(d.extra) : null; if (X && !X.ok) return X;
  const invalid = { journal: 0, visual: 0, experiments: 0 }; if (X?.invalid) invalid.extra = X.invalid;
  const journal = d.journal.filter((r) => validJournal(r, now) || (invalid.journal++, false));
  const visual = d.visual.map((v) => v.filter((s) => validSample(s) || (invalid.visual++, false)));
  const experiments = d.experiments.filter((r) => validExperiment(r, now) || (invalid.experiments++, false));
  return { ok: true, data: { journal, visual, experiments, ...(X && { extra: X.extra }) }, invalid, exportedAt: o.exportedAt };
}

/* ---------------- Birleştirme planı (önizleme) ---------------- */
export function planMerge(storage, parsed) {
  const cur = readState(storage), inc = parsed.data;
  const counts = { journal: { added: 0, same: 0, updated: 0, keptOlder: 0, dropped: 0 }, visual: { added: 0, same: 0, dropped: 0 }, experiments: { added: 0, same: 0, dropped: 0 }, invalid: parsed.invalid };
  // Anı defteri: aynı kişi+tür+başlık tek kayıt (Memory24 kuralı); daha yeni olan kalır.
  const byTitle = new Map(cur.journal.map((r) => [`${r.who}|${r.kind}|${norm(r.title)}`, r]));
  for (const r of inc.journal) {
    const k = `${r.who}|${r.kind}|${norm(r.title)}`, old = byTitle.get(k);
    if (!old) { byTitle.set(k, r); counts.journal.added++; }
    else if (journalId(old) === journalId(r) && old.summary === r.summary) counts.journal.same++;
    else if (r.time > old.time) { byTitle.set(k, r); counts.journal.updated++; }
    else counts.journal.keptOlder++;
  }
  let journal = [];
  for (const who of [0, 1]) {
    const rows = [...byTitle.values()].filter((r) => r.who === who).sort((a, b) => b.time - a.time);
    const keep = rows.slice(0, CAPS.journal); counts.journal.dropped += rows.length - keep.length; journal = journal.concat(keep);
  }
  journal.sort((a, b) => b.time - a.time);
  // Görsel örnekler: kişi başına, kimlikle tekilleştirme; en son 60 tutulur.
  const visual = [0, 1].map((who) => {
    const seen = new Set(cur.visual[who].map(sampleId)), out = cur.visual[who].slice();
    for (const s of inc.visual[who]) { const id = sampleId(s); if (seen.has(id)) { counts.visual.same++; continue; } seen.add(id); out.push(s); counts.visual.added++; }
    const keep = out.slice(-CAPS.visual); counts.visual.dropped += out.length - keep.length; return keep;
  });
  // Deneyler: kimlikle tekilleştirme.
  const ids = new Set(cur.experiments.map((r) => r.id)); let experiments = cur.experiments.slice();
  for (const r of inc.experiments) { if (ids.has(r.id)) { counts.experiments.same++; continue; } ids.add(r.id); experiments.push(r); counts.experiments.added++; }
  experiments.sort((a, b) => a.time - b.time);
  const keepE = experiments.slice(-CAPS.experiments); counts.experiments.dropped = experiments.length - keepE.length; experiments = keepE;
  const pair = { ...(cur.pairRaw || { good: 0, bad: 0, auto: false }), memory: visual[1] };
  const writes = { [JOURNAL_KEY]: JSON.stringify(journal), [LABELS_KEY]: JSON.stringify(visual[0]), [PAIR_KEY]: JSON.stringify(pair), [EXPERIMENT_KEY]: JSON.stringify(experiments) };
  const E = inc.extra ? mergeExtra(storage, inc.extra) : null; if (E) { Object.assign(writes, E.writes); counts.extra = { ...E.added, counters: E.counters }; }
  const changed = !!E?.changed || counts.journal.added + counts.journal.updated + counts.visual.added + counts.experiments.added > 0;
  return { counts, writes, changed, result: { journal, visual, experiments } };
}
export function summaryText(c) {
  const parts = [
    `Anı: ${c.journal.added} yeni, ${c.journal.updated} güncellendi, ${c.journal.same} zaten vardı${c.journal.keptOlder ? ', ' + c.journal.keptOlder + ' eski sürüm alınmadı' : ''}${c.journal.dropped ? ', ' + c.journal.dropped + ' sınır (80) nedeniyle dışarıda' : ''}`,
    `Görsel örnek: ${c.visual.added} yeni, ${c.visual.same} zaten vardı${c.visual.dropped ? ', ' + c.visual.dropped + ' sınır (60) nedeniyle dışarıda' : ''}`,
    `Deney: ${c.experiments.added} yeni, ${c.experiments.same} zaten vardı${c.experiments.dropped ? ', ' + c.experiments.dropped + ' sınır nedeniyle dışarıda' : ''}`,
  ];
  if (c.extra) parts.push(`Bilgi: ${c.extra.facts} yeni, görme/öğretim: ${c.extra.seen + c.extra.taught} yeni, nesne yeri: ${c.extra.space} yeni, sayaç: ${c.extra.counters} yükseldi`);
  const inv = c.invalid.journal + c.invalid.visual + c.invalid.experiments + (c.invalid.extra || 0);
  if (inv) parts.push(`${inv} geçersiz kayıt atlandı`);
  return parts.join(' · ');
}

/** Atomik uygulama: önce yedek alınır; herhangi bir yazma hatasında tüm anahtarlar eski hâline döner. */
export function applyMerge(storage, plan, now = Date.now()) {
  const keys = Object.keys(plan.writes), before = {};
  for (const k of keys) { try { before[k] = storage.getItem(k); } catch { before[k] = null; } }
  try { storage.setItem(BACKUP_KEY, JSON.stringify({ createdAt: new Date(now).toISOString(), reason: 'İçe aktarma öncesi', scope: keys, keys: Object.fromEntries(Object.entries(before).filter(([, v]) => v != null)) })); }
  catch { return { ok: false, error: 'Yedek alınamadı; hiçbir şey değiştirilmedi.' }; }
  const done = [];
  try { for (const k of keys) { storage.setItem(k, plan.writes[k]); done.push(k); } }
  catch (e) {
    for (const k of done) { try { if (before[k] == null) storage.removeItem(k); else storage.setItem(k, before[k]); } catch { /* en iyi çaba */ } }
    return { ok: false, error: 'Yazma hatası; değişiklikler geri alındı (' + (e?.message || e) + ').' };
  }
  return { ok: true };
}
export function restoreBackup(storage) {
  const b = readJSON(storage, BACKUP_KEY, null); if (!b || !b.keys) return { ok: false, error: 'Yedek yok.' };
  // Eski yedekler yeni bölümleri kapsamaz; kapsamadığı anahtara dokunulmaz
  const known = [JOURNAL_KEY, LABELS_KEY, PAIR_KEY, EXPERIMENT_KEY, ...EXTRA_KEYS], keys = Array.isArray(b.scope) ? known.filter((k) => b.scope.includes(k)) : known.slice(0, 4), before = {};
  for (const k of keys) before[k] = storage.getItem(k);
  try { for (const k of keys) { if (k in b.keys) storage.setItem(k, b.keys[k]); else storage.removeItem(k); } }
  catch (e) { for (const k of keys) { try { if (before[k] == null) storage.removeItem(k); else storage.setItem(k, before[k]); } catch { /* yok */ } } return { ok: false, error: 'Geri yükleme başarısız; değişiklik yapılmadı.' }; }
  return { ok: true, createdAt: b.createdAt, reason: b.reason };
}

/* ---------------- Deney günlüğü (yalnız gerçekten yapılmış deneyler) ---------------- */
let ctr = 0;
export class ExperimentLog {
  constructor(storage) {
    this.storage = storage; this.temp = false;
    this.rows = readJSON(storage, EXPERIMENT_KEY, []); if (!Array.isArray(this.rows)) this.rows = [];
    this.rows = this.rows.filter((r) => validExperiment(r));
  }
  reload() { const r = readJSON(this.storage, EXPERIMENT_KEY, []); this.rows = Array.isArray(r) ? r.filter((x) => validExperiment(x)) : []; }
  record({ who = 0, goal, action, result, detail = '', time = Date.now() }) {
    const row = { id: `x${time.toString(36)}-${(++ctr).toString(36)}`, who, time, goal: Math.round(goal * 100) / 100, action: String(action).slice(0, 80), result, success: result === 'isabet', detail: String(detail).slice(0, 160) };
    if (!validExperiment(row)) return null;
    this.rows.push(row); this.rows = this.rows.slice(-CAPS.experiments);
    try { this.storage.setItem(EXPERIMENT_KEY, JSON.stringify(this.rows)); this.temp = false; } catch { this.temp = true; }
    this.changed?.();
    return row;
  }
}

/* ---------------- Günlük filtresi: arama, tarih, karakter, tür ---------------- */
export function filterEntries(journal, experiments, { q = '', from = null, to = null, who = 'all', type = 'all' } = {}) {
  const items = [
    ...(type === 'deney' ? [] : journal.map((r) => ({ type: 'anı', who: r.who, time: r.time, title: r.title, text: `${r.kind} · ${r.summary}`, url: r.url, success: null }))),
    ...(type === 'anı' ? [] : experiments.map((r) => ({ type: 'deney', who: r.who, time: r.time, title: `Hedef ${String(r.goal).replace('.', ',')} m · ${r.action}`, text: `Sonuç: ${r.result}${r.detail ? ' · ' + r.detail : ''}`, url: '', success: r.success }))),
  ];
  const nq = norm(q), f = from == null ? -Infinity : from, t = to == null ? Infinity : to;
  return items.filter((x) => (who === 'all' || x.who === who) && x.time >= f && x.time <= t && (!nq || norm(x.title + ' ' + x.text).includes(nq))).sort((a, b) => b.time - a.time);
}
