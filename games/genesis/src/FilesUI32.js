// GENESIS · Aşama 32 eki — "Dosyadan öğren" paneli (Öğret sekmesi)
import { learnFromFiles, applyFileClaims, forgetFiles, FILE_LIMITS } from './Files32.js';
const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
export function filesPanel(a) {
  const box = el('div', 'files32');
  box.append(el('p', 'hint25', `Seçtiğin düz metin dosyaları (.txt, .md, .csv, .json; en çok ${FILE_LIMITS.files} dosya, her biri 200 KB) yalnız bu tarayıcıda okunur ve hiçbir yere gönderilmez. Tanım cümleleri (“… -dır/-dir.”) “kaynak: Dosya” olarak öğrenilir. Bu konular araştırmaya kendiliğinden gönderilmez.`));
  const who = el('select'); [['0', 'GEN-01 öğrensin'], ['1', 'Ulaş öğrensin'], ['2', 'İkisi de öğrensin']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; who.append(o); });
  const pick = el('button', '', 'Dosya seç'), folder = el('button', '', 'Klasör seç'), learn = el('button', '', 'Öğret'), forget = el('button', '', 'Dosyadan öğrenilenleri sil');
  const f1 = el('input'); f1.type = 'file'; f1.multiple = true; f1.accept = '.txt,.md,.markdown,.csv,.json,text/plain'; f1.hidden = true;
  const f2 = el('input'); f2.type = 'file'; f2.multiple = true; f2.webkitdirectory = true; f2.hidden = true;
  const out = el('p', 'hint25', 'Henüz dosya seçilmedi.'); learn.disabled = true;
  let report = null;
  const read = async (list) => {
    const files = [];
    for (const f of [...list].slice(0, FILE_LIMITS.files + 50)) files.push({ name: f.name, size: f.size, text: f.size <= FILE_LIMITS.bytes && /\.(txt|md|markdown|csv|json)$/i.test(f.name) ? await f.text() : '' });
    report = learnFromFiles(files);
    out.textContent = `Okunan: ${report.accepted.length} dosya · bulunan tanım: ${report.claims.length}` + (report.claims[0] ? ` · örnek: “${report.claims[0].value.slice(0, 90)}”` : '') + (report.skipped.length ? ` · atlanan: ${report.skipped.slice(0, 3).join('; ')}` : '');
    learn.disabled = !report.claims.length;
  };
  pick.onclick = () => f1.click(); folder.onclick = () => f2.click();
  f1.onchange = () => read(f1.files); f2.onchange = () => read(f2.files);
  learn.onclick = () => {
    if (!report || !a.facts28) return; const ws = who.value === '2' ? [0, 1] : [+who.value]; let n = 0;
    for (const w of ws) n += applyFileClaims(a.facts28, w, report);
    const ex = report.claims[0];
    out.textContent = `${n} bilgi kaydedildi (köken: kaynak, kaynak türü: Dosya). Sohbette “${ex.subject} hakkında ne biliyorsun?” diye sorabilirsin.`;
    for (const w of ws) a.event22?.('curious', `Dosyalardan ${report.claims.length} tanım öğrendim. Örneğin ${ex.subject}: “${ex.value.slice(0, 120)}”`, w);
    learn.disabled = true; report = null; f1.value = ''; f2.value = '';
  };
  forget.onclick = () => { if (!a.facts28) return; const n = forgetFiles(a.facts28); out.textContent = n ? `Dosyadan gelen ${n} bilgi silindi.` : 'Dosyadan gelen bilgi yok.'; };
  const row = el('div', 'row27'); row.append(who, pick, folder, learn, forget);
  box.append(row, f1, f2, out); return box;
}
