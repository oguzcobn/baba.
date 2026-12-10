"use strict";
/* CBN · Öncelik — günlük işleri sıralar ve öneri verir.
   1) Anında sıralama: tamamen cihazda, ücretsiz (gecikme, son tarih, saat, öncelik, durum, anahtar kelime).
   2) Claude'a sor: işler + talimat panoya kopyalanır ve Claude yeni sohbette açılır (kullanıcının kendi hesabı;
      uygulama Claude'a hiçbir şey göndermez, API kullanılmaz). Claude'un JSON cevabı yapıştırılınca sıralama
      ve öneriler burada gösterilir. Görevler yalnız kullanıcı bir öneriye "Uygula" deyince değişir.
   Plan yalnız ayarlarda saklanır (S.settings.focusPlan); görev kayıtlarının yapısı değişmez. */
(() => {
  const { S, L, esc, put, today, addDays, pd, nowHM, fmtDay, modal, toast, empty, low } = CBN;
  const T = () => CBN.tasks;
  const KW_URGENT = /\b(acil|urgent|asap|hemen|son g[üu]n|deadline|bug[üu]n|today)\b/i;
  const KW_IMPORTANT = /\b(onay|approval|m[üu]şteri|client|customer|y[öo]netici|manager|rapor|report|sunum|presentation|toplant[ıi]|meeting|vize|visa|[öo]deme|payment|fatura|invoice|s[öo]zle[şs]me|contract|b[üu]t[çc]e|budget)\b/i;
  const KW_QUICK = /\b(ara|call|mail|e-?posta|email|g[öo]nder|send|onayla|approve|yan[ıi]tla|reply|hat[ıi]rlat|remind|kontrol et|check|imzala|sign)\b/i;
  const MAX_NOW = 3, HEAVY_DAY = 7;

  /* ---------- anında sıralama ---------- */
  function score(t, td) {
    const why = []; let s = 0;
    const tm = (t.dueTime || '').slice(0, 5);
    if (t.due && t.due < td) {
      const days = Math.round((pd(td) - pd(t.due)) / 864e5);
      s += 40 + Math.min(20, days * 2); why.push(L(`${days} gün gecikmiş`, `${days}d overdue`));
    } else if (t.due === td) {
      s += 30; why.push(tm ? L(`Bugün ${tm}`, `Today ${tm}`) : L('Bugün', 'Today'));
      if (tm) { const now = nowHM(); const mins = (+tm.slice(0, 2) * 60 + +tm.slice(3)) - (+now.slice(0, 2) * 60 + +now.slice(3)); if (mins < 0) { s += 12; why.push(L('saati geçti', 'time passed')); } else if (mins <= 120) { s += 10; why.push(L('2 saat içinde', 'within 2h')); } }
    } else if (t.due === addDays(td, 1)) { s += 15; why.push(L('Yarın', 'Tomorrow')); }
    else if (t.due && t.due <= addDays(td, 3)) { s += 8; why.push(fmtDay(t.due)); }
    const p = T().pri(t); s += [0, 6, 18, 30][p]; if (p >= 2) why.push(T().priName(p));
    if (t.status === 'progress') { s += 8; why.push(L('başlanmış', 'started')); }
    if (t.status === 'waiting') { s -= 15; why.push(L('bekliyor', 'waiting')); }
    const text = t.title + ' ' + (t.desc || '');
    if (KW_URGENT.test(text) && !(t.due && t.due <= td)) { s += 10; why.push(L('acil ifadesi', 'urgent wording')); }
    if (KW_IMPORTANT.test(text)) { s += 8; why.push(L('önemli konu', 'key topic')); }
    const quick = KW_QUICK.test(t.title) && !(t.subtasks || []).length; if (quick) { s += 4; why.push(L('hızlı iş', 'quick win')); }
    const age = (Date.now() - (t.createdAt || Date.now())) / 864e5;
    if (t.status === 'inbox' && age > 7) { s += 5; why.push(L(`${Math.floor(age)} gündür bekliyor`, `${Math.floor(age)}d in inbox`)); }
    const sub = t.subtasks || [], sd = sub.filter(x => x.done).length; if (sub.length && sd && sd < sub.length) { s += 4; why.push(`${sd}/${sub.length}`); }
    return { t, s, why, quick };
  }
  function candidates(td) {
    // Bugünün işleri: gecikmiş + bugün + devam eden + 3 güne kadar yaklaşan + tarihsiz gelen kutusu
    return S.tasks.filter(T().isOpen).filter(t => !t.due || t.due <= addDays(td, 3) || t.status === 'progress');
  }
  function localPlan() {
    const td = today(), list = candidates(td).map(t => score(t, td)).sort((a, b) => b.s - a.s || T().byDue(a.t, b.t));
    const todays = list.filter(x => x.t.due && x.t.due <= td);
    const tips = [];
    const late = list.filter(x => x.t.due && x.t.due < td);
    if (late.length) tips.push({ text: L(`${late.length} gecikmiş iş var; güne önce bunlarla başla ya da gerçekçi yeni bir tarih ver.`, `${late.length} overdue; start with them or give them a realistic new date.`) });
    if (todays.length > HEAVY_DAY) {
      const low3 = todays.slice().sort((a, b) => a.s - b.s).slice(0, todays.length - HEAVY_DAY).filter(x => T().pri(x.t) < 3);
      if (low3.length) tips.push({ text: L(`Bugün için ${todays.length} iş var; en düşük öncelikli ${low3.length} işi yarına taşımak günü rahatlatır.`, `${todays.length} tasks today; moving the ${low3.length} lowest to tomorrow eases the day.`), act: { kind: 'defer', ids: low3.map(x => x.t.id), to: addDays(td, 1) } });
    }
    const quick = list.filter(x => x.quick).slice(0, 4);
    if (quick.length >= 2) tips.push({ text: L(`${quick.length} hızlı iş (arama, e-posta, onay) var; bunları 20–30 dakikalık tek blokta arka arkaya bitir.`, `${quick.length} quick wins (calls, emails, approvals); batch them in one 20–30 min block.`) });
    const timed = list.filter(x => x.t.due === td && x.t.dueTime).sort((a, b) => a.t.dueTime.localeCompare(b.t.dueTime));
    if (timed.length) tips.push({ text: L(`Saatli işler: ${timed.map(x => x.t.dueTime.slice(0, 5) + ' ' + x.t.title).slice(0, 3).join(' · ')}. Odak işlerini bunların arasına yerleştir.`, `Timed: ${timed.map(x => x.t.dueTime.slice(0, 5) + ' ' + x.t.title).slice(0, 3).join(' · ')}. Fit focus work between them.`) });
    const waiting = list.filter(x => x.t.status === 'waiting');
    if (waiting.length) tips.push({ text: L(`${waiting.length} iş başkasını bekliyor; bugün bir hatırlatma mesajı göndermek yeterli olabilir.`, `${waiting.length} waiting on others; a short reminder today may be enough.`) });
    if (!list.length) tips.push({ text: L('Bugün için açık iş yok. Yarını planlamak için birkaç iş ekleyebilirsin.', 'Nothing open for today. Add a few tasks to plan tomorrow.') });
    return { source: 'local', date: td, at: Date.now(), order: list.map(x => x.t.id), now: list.slice(0, MAX_NOW).map(x => x.t.id), why: Object.fromEntries(list.map(x => [x.t.id, x.why])), notes: {}, tips };
  }

  /* ---------- Claude köprüsü ---------- */
  function codes(td) {
    const list = candidates(td).sort(T().byDue), map = {};
    list.forEach((t, i) => { map['T' + (i + 1)] = t.id; });
    return { list, map };
  }
  function promptText() {
    const td = today(), { list } = codes(td);
    const lines = list.map((t, i) => {
      const f = [`T${i + 1}`, t.title.replace(/\s+/g, ' ').slice(0, 160)];
      f.push(L('öncelik: ', 'priority: ') + T().priName(T().pri(t)));
      if (t.due) f.push(L('tarih: ', 'due: ') + t.due + (t.dueTime ? ' ' + t.dueTime.slice(0, 5) : ''));
      if (t.status !== 'inbox') f.push(L('durum: ', 'status: ') + T().stName(t.status));
      if (t.project) f.push(L('proje: ', 'project: ') + t.project);
      const sub = t.subtasks || []; if (sub.length) f.push(L('alt görev: ', 'subtasks: ') + `${sub.filter(x => x.done).length}/${sub.length}`);
      if (t.desc) f.push(L('not: ', 'note: ') + String(t.desc).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160));
      return '- ' + f.join(' | ');
    });
    const tr = `Bugün ${td} (saat ${nowHM()}). Aşağıda günlük iş listem var. Bunları değerlendirip önceliklendir ve bana öneriler ver.
Kurallar: Gecikmiş ve bugün son tarihli işleri, saatli işleri, başkasını engelleyen işleri dikkate al. Gerçekçi ol: bir günde yapılabilecek kadarını "şimdi" listesine koy, gerisini ertelemeyi ya da devretmeyi öner. Kısa ve net yaz.

İşlerim:
${lines.join('\n')}

Önce Türkçe kısa bir değerlendirme yaz. Sonra cevabının EN SONUNA, CBN uygulamama yapıştıracağım şu biçimde tek bir JSON bloğu ekle (yalnız yukarıdaki T kodlarını kullan):
\`\`\`json
{"order":["T3","T1"],"now":["T3"],"defer":[{"id":"T5","to":"YYYY-MM-DD","reason":"..."}],"delegate":[{"id":"T7","reason":"..."}],"notes":{"T3":"neden önce bu"},"tips":["kısa öneri"]}
\`\`\``;
    const en = `Today is ${td} (${nowHM()}). Below is my daily task list. Evaluate and prioritise it and give me suggestions.
Rules: consider overdue and due-today items, timed items and anything blocking others. Be realistic: put only what fits in one day under "now", suggest deferring or delegating the rest. Keep it short.

My tasks:
${lines.join('\n')}

First write a short assessment. Then, at the VERY END of your answer, add one JSON block in this format that I will paste into my CBN app (use only the T codes above):
\`\`\`json
{"order":["T3","T1"],"now":["T3"],"defer":[{"id":"T5","to":"YYYY-MM-DD","reason":"..."}],"delegate":[{"id":"T7","reason":"..."}],"notes":{"T3":"why first"},"tips":["short tip"]}
\`\`\``;
    return L(tr, en);
  }
  async function askClaude() {
    const td = today(), { list, map } = codes(td);
    if (!list.length) { toast(L('Önceliklendirilecek açık iş yok', 'No open tasks to prioritise')); return; }
    const text = promptText();
    S.settings.focusCodes = { date: td, map }; CBN.saveSettings();
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch (e) {}
    // Uzun metinde adres sınırını aşmamak için q yalnız makul uzunlukta eklenir; metin her durumda panoda
    const url = 'https://claude.ai/new' + (text.length < 6000 ? '?q=' + encodeURIComponent(text) : '');
    window.open(url, '_blank', 'noopener');
    modal({ title: L('Claude\'a gönderildi', 'Sent to Claude'), html: `<p>${copied ? L('İşlerin ve talimat <b>panoya kopyalandı</b>, Claude yeni sekmede açıldı.', 'Your tasks and instructions were <b>copied</b> and Claude opened in a new tab.') : L('Panoya kopyalanamadı; aşağıdaki metni seçip kopyala.', 'Could not copy; select and copy the text below.')}</p>
      <ol class="fx-steps"><li>${L('Claude\'da metin hazır değilse <b>yapıştır</b> ve gönder.', 'If the text is not prefilled, <b>paste</b> and send.')}</li><li>${L('Cevabın tamamını kopyala (sonundaki JSON bloğu yeterli).', 'Copy the whole answer (the JSON block at the end is enough).')}</li><li>${L('Buraya dönüp <b>Claude\'un cevabını yapıştır</b>.', 'Come back and use <b>Paste Claude\'s answer</b>.')}</li></ol>
      ${copied ? '' : `<textarea class="fx-ta" readonly rows="8">${esc(text)}</textarea>`}
      <p class="fx-mute">${L('Uygulama Claude\'a kendisi bir şey göndermez; işlerin yalnız sen gönderince kendi Claude hesabına gider. Ücret yok.', 'The app sends nothing to Claude itself; your tasks only go to your own Claude account when you send them. No cost.')}</p>`, onOpen: box => { const ta = box.querySelector('.fx-ta'); if (ta) ta.select(); } });
  }
  function parseClaude(raw, map) {
    const s = String(raw || '');
    const blocks = [...s.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map(m => m[1]);
    let obj = null;
    for (const c of blocks.reverse().concat([s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)])) { try { const o = JSON.parse(c); if (o && typeof o === 'object') { obj = o; break; } } catch (e) {} }
    if (!obj) throw new Error(L('Cevapta JSON bloğu bulunamadı', 'No JSON block found in the answer'));
    const id = c => map[String(c || '').trim().toUpperCase()] || null;
    const ids = a => (Array.isArray(a) ? a : []).map(id).filter(Boolean).filter((v, i, x) => x.indexOf(v) === i);
    const order = ids(obj.order); if (!order.length) throw new Error(L('JSON\'da "order" listesi boş ya da T kodları eşleşmedi', '"order" is empty or codes do not match'));
    const now = ids(obj.now).slice(0, 6);
    const clip = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
    const notes = {}; if (obj.notes && typeof obj.notes === 'object') for (const [k, v] of Object.entries(obj.notes)) { const i = id(k); if (i) notes[i] = clip(v, 240); }
    const td = today(), tips = [];
    (Array.isArray(obj.defer) ? obj.defer : []).slice(0, 10).forEach(d => { const i = id(d && d.id), to = /^\d{4}-\d{2}-\d{2}$/.test(d && d.to) && d.to > td ? d.to : addDays(td, 1); const t = i && S.tasks.find(x => x.id === i); if (t) tips.push({ text: L(`Ertele: “${clip(t.title, 80)}” → ${fmtDay(to)}`, `Defer: “${clip(t.title, 80)}” → ${fmtDay(to)}`) + (d.reason ? ' — ' + clip(d.reason, 160) : ''), act: { kind: 'defer', ids: [i], to } }); });
    (Array.isArray(obj.delegate) ? obj.delegate : []).slice(0, 10).forEach(d => { const i = id(d && d.id); const t = i && S.tasks.find(x => x.id === i); if (t) tips.push({ text: L(`Devret: “${clip(t.title, 80)}”`, `Delegate: “${clip(t.title, 80)}”`) + (d.reason ? ' — ' + clip(d.reason, 160) : ''), act: { kind: 'wait', ids: [i] } }); });
    (Array.isArray(obj.tips) ? obj.tips : []).slice(0, 8).forEach(x => { const v = clip(x, 240); if (v) tips.push({ text: v }); });
    return { source: 'claude', date: td, at: Date.now(), order, now: now.length ? now : order.slice(0, MAX_NOW), why: {}, notes, tips };
  }
  function pasteClaude(done) {
    const fc = S.settings.focusCodes;
    if (!fc || fc.date !== today()) { toast(L('Önce bugün "Claude\'a sor" ile listeyi gönder', 'First send today\'s list with "Ask Claude"')); return; }
    modal({ title: L('Claude\'un cevabını yapıştır', 'Paste Claude\'s answer'), html: `<label class="fx-l">${L('Cevabın tamamı ya da yalnız JSON bloğu', 'The whole answer or just the JSON block')}<textarea class="fx-ta" rows="9" maxlength="40000" placeholder='{"order":["T3","T1"], …}'></textarea></label><p class="fx-err" role="alert" hidden></p><div class="cbn-actions"><button type="button" class="cbn-btn" data-a="apply">${L('Sıralamayı göster', 'Show ranking')}</button></div>`,
      onOpen: (box, close) => {
        const ta = box.querySelector('textarea'), er = box.querySelector('.fx-err'); ta.focus();
        box.querySelector('[data-a=apply]').onclick = () => {
          try { const plan = parseClaude(ta.value, fc.map); S.settings.focusPlan = plan; CBN.saveSettings(); if (close) close(); else box.closest('.cbn-ov')?.remove(); toast(L('Claude\'un sıralaması eklendi', 'Claude\'s ranking added')); done(); }
          catch (e) { er.hidden = false; er.textContent = e.message; }
        };
      } });
  }

  /* ---------- öneri uygulama (yalnız kullanıcı isteyince) ---------- */
  async function applyAct(a) {
    const ts = (a.ids || []).map(i => S.tasks.find(x => x.id === i)).filter(t => t && T().isOpen(t));
    for (const t of ts) {
      if (a.kind === 'defer') { t.due = a.to; if (t.status === 'inbox') t.status = 'planned'; }
      if (a.kind === 'wait') t.status = 'waiting';
      t.updatedAt = Date.now(); await put('tasks', t);
    }
    toast(L(`${ts.length} iş güncellendi`, `${ts.length} task(s) updated`));
  }

  /* ---------- görünüm ---------- */
  function view(bd) {
    const td = today();
    let plan = S.settings.focusPlan;
    if (!plan || plan.date !== td) plan = null;
    const local = localPlan();
    const p = plan || local;
    const byId = id => S.tasks.find(x => x.id === id);
    const alive = id => { const t = byId(id); return t && T().isOpen(t) ? t : null; };
    const order = p.order.filter(alive);
    const rest = local.order.filter(id => !order.includes(id));   // Claude'un görmediği yeni işler sona
    const all = order.concat(rest), nowSet = new Set(p.now.filter(alive));
    const item = (id, i) => { const t = byId(id), why = (p.why && p.why[id]) || local.why[id] || [], note = p.notes && p.notes[id];
      return `<li class="fx-it${nowSet.has(id) ? ' now' : ''}" data-id="${esc(id)}"><span class="fx-n">${i + 1}</span><div class="fx-b"><button type="button" class="fx-t">${esc(t.title)}</button>${note ? `<p class="fx-note">✦ ${esc(note)}</p>` : ''}<div class="fx-why">${why.map(w => `<span class="tk-chip${/gecikmiş|overdue|geçti|passed/.test(w) ? ' late' : ''}">${esc(w)}</span>`).join('')}</div></div><button type="button" class="fx-done" aria-label="${L('Tamamlandı', 'Done')}" title="${L('Tamamlandı', 'Done')}">✓</button></li>`; };
    const stamp = new Date(p.at); const hm = String(stamp.getHours()).padStart(2, '0') + ':' + String(stamp.getMinutes()).padStart(2, '0');
    bd.innerHTML = `<section class="fx">
      <div class="fx-top cbn-card"><div><h2>${L('Bugünün önceliği', 'Today\'s priorities')}</h2><p class="fx-src">${p.source === 'claude' ? L(`Claude'un sıralaması · ${hm}`, `Claude's ranking · ${hm}`) : L('Anında sıralama · cihazda, ücretsiz', 'Instant ranking · on device, free')}</p></div>
        <div class="cbn-actions"><button type="button" class="cbn-btn" data-a="ask">✦ ${L('Claude\'a sor', 'Ask Claude')}</button><button type="button" class="cbn-btn ghost" data-a="paste">${L('Claude\'un cevabını yapıştır', 'Paste Claude\'s answer')}</button>${plan ? `<button type="button" class="cbn-btn ghost" data-a="local">${L('Anında sıralamaya dön', 'Back to instant ranking')}</button>` : ''}</div></div>
      ${all.length ? `<div class="fx-cols"><div><h3 class="fx-h">${L('Şimdi', 'Now')}</h3><ol class="fx-list">${all.filter(id => nowSet.has(id)).map(item).join('')}</ol>
        <h3 class="fx-h">${L('Sonra', 'Next')}</h3><ol class="fx-list" start="${nowSet.size + 1}">${all.filter(id => !nowSet.has(id)).map((id, i) => item(id, i + nowSet.size)).join('')}</ol></div>
        <aside class="fx-tips cbn-card"><h3 class="fx-h">${L('Öneriler', 'Suggestions')}</h3><ul>${p.tips.map((x, i) => `<li>${esc(x.text)}${x.act ? ` <button type="button" class="cbn-btn sm ghost" data-tip="${i}">${x.act.kind === 'defer' ? L('Uygula', 'Apply') : L('Bekliyor yap', 'Mark waiting')}</button>` : ''}</li>`).join('') || `<li>${L('Öneri yok.', 'No suggestions.')}</li>`}</ul></aside></div>`
        : empty('🎯', L('Önceliklendirilecek iş yok', 'Nothing to prioritise'), L('Görevler sekmesinden bugüne iş ekle.', 'Add tasks for today from the Tasks tab.'))}
    </section>`;
    bd.querySelector('[data-a=ask]').onclick = askClaude;
    bd.querySelector('[data-a=paste]').onclick = () => pasteClaude(() => view(bd));
    const lb = bd.querySelector('[data-a=local]'); if (lb) lb.onclick = () => { S.settings.focusPlan = null; CBN.saveSettings(); view(bd); };
    bd.querySelectorAll('.fx-it').forEach(li => { const t = byId(li.dataset.id); if (!t) return;
      li.querySelector('.fx-t').onclick = () => T().form(t);
      li.querySelector('.fx-done').onclick = async () => { await T().setDone(t, true); };
    });
    bd.querySelectorAll('[data-tip]').forEach(b => { b.onclick = async () => { const tip = p.tips[+b.dataset.tip]; b.disabled = true; await applyAct(tip.act); CBN.refresh(); }; });
  }

  CBN.focus = { view, localPlan, parseClaude, promptText, score };
})();
