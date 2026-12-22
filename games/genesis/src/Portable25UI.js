// GENESIS · Aşama 25 arayüzü: Ayarlar → Taşınabilir hafıza, Keşif → Deneyim günlüğü
import { onay } from './Onay.js';
import { Memory24 } from './Memory24.js';
import { originOfJournal, ORIGIN_TR } from './Facts28.js';
import { reloadExtra } from './Tasima40.js';
import { buildExport, exportScopeText, parseImport, planMerge, summaryText, applyMerge, restoreBackup, filterEntries, NAMES, MAX_BYTES, STORE_SCHEMA_KEY } from './Portable25.js';

function el(tag, text, cls = '') { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
const day = (s, end) => { if (!s) return null; const d = new Date(s + 'T00:00:00'); if (end) d.setHours(23, 59, 59, 999); return d.getTime(); };

export function mountPortable(a) {
  const store = globalThis.localStorage;
  /* ---------- Ayarlar: dışa aktar / önizle / birleştir ---------- */
  const box = el('div', '', 'portable25');
  const scope = el('p', '', 'hint25'), status = el('p', '', 'hint25');
  const exp = el('button', 'Dışa aktar (JSON)'), pickBtn = el('button', 'Dosya seç ve önizle'), merge = el('button', 'Birleştir'), undo = el('button', 'Son yedeği geri yükle');
  const file = el('input'); file.type = 'file'; file.accept = 'application/json,.json'; file.hidden = true;
  const preview = el('div', '', 'preview25'); preview.setAttribute('aria-live', 'polite');
  merge.disabled = true; let plan = null;
  const row = el('div', '', 'row25'); row.append(exp, pickBtn, merge, undo);
  box.append(scope, row, file, preview, status,
    el('p', 'Dosya yalnızca bu cihazda işlenir. Sadece tanımlı alanlar kabul edilir: karakter, tür, tarih, uzunluk ve kaynak adresi (yalnız tr.wikipedia.org ve doi.org) doğrulanır. Birleştirmeden önce mevcut kayıtlar yedeklenir; bir yazma hatasında hepsi geri alınır.', 'hint25'));
  const info = () => { try { return JSON.parse(store.getItem(STORE_SCHEMA_KEY) || 'null'); } catch { return null; } };
  const refreshScope = () => { try { scope.textContent = exportScopeText(buildExport(store)); } catch { scope.textContent = 'Tarayıcı kaydına erişilemiyor; dışa aktarma yalnız bu oturumdaki verilerle sınırlı olabilir.'; } const i = info(); status.textContent = i ? `Kayıt şeması: uygulama aşaması ${i.version}, taşınabilir dosya şeması ${i.schemaPortable}.` : 'Kayıt şeması yazılamadı (geçici mod).'; };
  exp.onclick = () => {
    const data = buildExport(store), link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    link.download = 'GENESIS-hafiza-' + new Date().toISOString().slice(0, 10) + '.json'; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    preview.textContent = exportScopeText(data);
  };
  pickBtn.onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files?.[0]; file.value = ''; plan = null; merge.disabled = true; if (!f) return;
    if (f.size > MAX_BYTES) { preview.textContent = 'Dosya 1 MB sınırını aşıyor; hiçbir kayıt değiştirilmedi.'; return; }
    const parsed = parseImport(await f.text());
    if (!parsed.ok) { preview.textContent = 'Dosya reddedildi: ' + parsed.error + ' Mevcut kayıtlar değişmedi.'; return; }
    plan = planMerge(store, parsed);
    const d = parsed.data;
    preview.textContent = `Önizleme (${f.name}, ${new Date(parsed.exportedAt).toLocaleString('tr-TR')}): dosyada ${d.journal.length} anı, ${d.visual[0].length + d.visual[1].length} görsel örnek, ${d.experiments.length} deney. Birleştirilirse → ${summaryText(plan.counts)}.`;
    merge.disabled = !plan.changed; if (!plan.changed) preview.textContent += ' Eklenecek yeni bilgi yok.';
  };
  merge.onclick = () => {
    if (!plan) return;
    const r = applyMerge(store, plan);
    if (!r.ok) { preview.textContent = r.error; plan = null; merge.disabled = true; return; }
    reloadLive(a, plan.result); preview.textContent = 'Birleştirildi · ' + summaryText(plan.counts) + '.'; plan = null; merge.disabled = true; refreshScope(); paintLog();
  };
  undo.onclick = async()=>{
    if (!(await onay('Kayıtlar son yedekteki hâline dönsün mü?'))) return;
    const r = restoreBackup(store);
    preview.textContent = r.ok ? `Yedek geri yüklendi (${r.reason}, ${new Date(r.createdAt).toLocaleString('tr-TR')}). Sayfa yenileniyor.` : r.error;
    if (r.ok) { reloadExtra(a, store); setTimeout(() => location.reload(), 900); }
  };
  refreshScope();

  /* ---------- Keşif: deneyim günlüğü (arama, tarih, karakter, tür) ---------- */
  const log = el('div', '', 'log25');
  const q = el('input'); q.type = 'search'; q.placeholder = 'Günlükte ara'; q.setAttribute('aria-label', 'Günlükte ara');
  const from = el('input'), to = el('input'); from.type = to.type = 'date'; from.setAttribute('aria-label', 'Başlangıç tarihi'); to.setAttribute('aria-label', 'Bitiş tarihi');
  const who = el('select'), type = el('select'); who.setAttribute('aria-label', 'Karakter'); type.setAttribute('aria-label', 'Kayıt türü');
  [['all', 'Herkes'], ['0', NAMES[0]], ['1', NAMES[1]]].forEach(([v, t]) => { const o = el('option', t); o.value = v; who.append(o); });
  [['all', 'Anı ve deney'], ['anı', 'Yalnız anılar'], ['deney', 'Yalnız deneyler']].forEach(([v, t]) => { const o = el('option', t); o.value = v; type.append(o); });
  const count = el('p', '', 'hint25'), list = el('ol', '', 'list25');
  const filters = el('div', '', 'row25'); filters.append(q, who, type, from, to);
  log.append(filters, count, list);
  function paintLog() {
    const journal = a.memory24?.rows || [], exps = a.experiments25?.rows || [];
    const rows = filterEntries(journal, exps, { q: q.value, from: day(from.value), to: day(to.value, true), who: who.value === 'all' ? 'all' : Number(who.value), type: type.value });
    count.textContent = `${rows.length} kayıt · deneyler: ${exps.filter((r) => r.success).length} başarılı, ${exps.filter((r) => !r.success).length} başarısız/iptal${a.experiments25?.temp ? ' · geçici' : ''}`;
    list.replaceChildren(...rows.slice(0, 60).map((r) => {
      const li = el('li', '', r.success === true ? 'ok25' : r.success === false ? 'bad25' : '');
      const org = r.type === 'anı' ? (journal.find((j) => j.time === r.time && j.title === r.title) ? ' · ' + originOfJournal(journal.find((j) => j.time === r.time && j.title === r.title)).label : '') : ' · gözlem · fizik ölçümü';
      li.append(el('b', `${NAMES[r.who]} · ${r.type}${org} · `), document.createTextNode(`${new Date(r.time).toLocaleString('tr-TR')} — ${r.title}. ${r.text.slice(0, 140)}`));
      if (r.url) { const link = el('a', ' Kaynak ↗'); link.href = r.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; li.append(link); }
      return li;
    }));
    if (!rows.length) list.append(el('li', 'Bu filtrelere uyan kayıt yok.'));
  }
  for (const c of [q, from, to, who, type]) c.oninput = c.onchange = paintLog;
  const prev = a.experiments25 && a.experiments25.changed; if (a.experiments25) a.experiments25.changed = () => { prev?.(); paintLog(); refreshScope(); };
  box.addEventListener('focusin', refreshScope); box.addEventListener('pointerenter', refreshScope);
  a.paintLog25 = paintLog; a.refreshScope25 = refreshScope;
  return { settings: box, log, paintLog };
}

/** Başarılı birleştirmeden sonra canlı nesneleri yeni kayıtlarla eşitler (sayfa yenilemeden). */
function reloadLive(a, result) {
  if (a.memory24) { const fresh = new Memory24(); a.memory24.rows = fresh.rows; a.memory24.changed?.(); }
  const [g1, g2] = a.pair?.eyes || [];
  if (g1) { g1.memory.length = 0; g1.memory.push(...result.visual[0]); }
  if (g2) { g2.memory.length = 0; g2.memory.push(...result.visual[1]); }
  a.visor?.paint?.(); a.pair?.render?.();
  a.experiments25?.reload(); reloadExtra(a, localStorage);
}

/** Aşama 28: Keşif → Bilgi ve kaynaklar (köken alanları ve çelişkiler; silme yok) */
export function factsPanel(a) {
  const box = el('div', '', 'facts28'), who = el('select'), info = el('p', '', 'hint25'), list = el('ol', '', 'list25');
  who.setAttribute('aria-label', 'Karakter'); [['0', NAMES[0]], ['1', NAMES[1]]].forEach(([v, t]) => { const o = el('option', t); o.value = v; who.append(o); });
  const row = el('div', '', 'row25'); row.append(who);
  box.append(row, info, list, el('p', 'Köken türleri: kaynak (Vikipedi, Dünya rehberi), kendi gözlemi (vizör, fizik ölçümü), Oğuzhan’ın öğretimi, model tahmini, aktarım (ilk kökeniyle). Crossref yalnız yayın başlığıdır; bilimsel kanıt sayılmaz. Çelişen kayıtlar silinmez, yan yana gösterilir.', 'hint25'));
  function paint() {
    const F = a.facts28; if (!F) return; const w = Number(who.value), mine = F.claims.filter((c) => c.who === w), cf = F.conflicts(w);
    info.textContent = `${mine.length} iddia · ${cf.length} çelişki${F.temp ? ' · geçici' : ''}`;
    const groups = new Map(); for (const c of mine) (groups.get(c.subject + ' · ' + c.predicate) || groups.set(c.subject + ' · ' + c.predicate, []).get(c.subject + ' · ' + c.predicate)).push(c);
    const items = [...groups.entries()].sort((x, y) => Math.max(...y[1].map((c) => c.time)) - Math.max(...x[1].map((c) => c.time))).slice(0, 40);
    list.replaceChildren(...items.map(([k, cs]) => {
      const conflict = cf.some((c) => c.subject + ' · ' + c.predicate === k), li = el('li', '', conflict ? 'bad25' : '');
      li.append(el('b', k + (conflict ? ' · ÇELİŞKİ' : '') + ': '), document.createTextNode(cs.slice().sort((x, y) => y.time - x.time).slice(0, 4).map((c) => F.describe(c)).join(' · ')));
      return li;
    }));
    if (!items.length) list.append(el('li', 'Henüz köken alanlı bilgi yok.'));
  }
  who.onchange = paint; box.addEventListener('pointerenter', paint); setInterval(() => { if (box.isConnected && box.offsetParent) paint(); }, 4000);
  paint(); return box;
}
