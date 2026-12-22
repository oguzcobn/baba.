/* DOKSAN — kayıt penceresi: kariyerler, yedekler, elle kayıt, dışa/içe aktarma. Kariyerle yalnız ctx üzerinden konuşur. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {};
  function download(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function open(c) {
    const { T, esc, UI, sm } = c, KIND = { season: T('Sezon sonu', 'Season end'), manual: T('Elle', 'Manual'), deleted: T('Silinen kariyer', 'Deleted career'), restore: T('Geri yükleme öncesi', 'Before restore'), 'pre-migration': T('Dönüşüm öncesi', 'Before conversion'), corrupt: T('Okunamayan kayıt', 'Unreadable save') };
    const when = t => t ? new Date(t).toLocaleString(T('tr-TR', 'en-GB'), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const line = i => i && i.season ? `${esc(c.label(i.league))} · ${T('Sezon', 'Season')} ${i.season} · ${T('Hafta', 'Week')} ${Math.min(i.week + 1, i.weeks)}` : '';
    const m = UI.modal(`<h3>${T('Kayıtlar', 'Saves')}</h3><p>${T('Yükleniyor…', 'Loading…')}</p>`, { cls: 'dk-savebox', label: T('Kayıtlar', 'Saves') });
    let note = '', busy = false;
    const say = (t, bad) => { note = `<p class="dk-note ${bad ? 'bad' : ''}" role="status">${esc(t)}</p>`; };
    async function draw() {
      const s = c.state(); let slots = [], backs = [], idb = true;
      try { if (s) await sm.flush(); } catch (e) {}
      try { slots = await sm.slots(); backs = await sm.backups(); } catch (e) { idb = false; }
      m.set(`<h3>${T('Kayıtlar', 'Saves')}</h3>${note}
        ${idb ? '' : `<p class="dk-note bad">${T('Bu tarayıcı ikinci kopya tutmuyor (gizli sekme olabilir). Kariyer kayıtlı, ama yedek için dışa aktar.', 'This browser cannot keep a second copy (maybe a private tab). Your career is saved, but export it as a backup.')}</p>`}
        <div class="crm-row dk-tools">${s ? `<button class="crm-btn" data-k="manual" ${idb ? '' : 'disabled'}>${T('Şimdi kaydet', 'Save now')}</button><button class="crm-btn ghost" data-k="export">${T('Dışa aktar', 'Export')}</button>` : ''}<button class="crm-btn ghost" data-k="import">${T('İçe aktar', 'Import')}</button>${s ? `<button class="crm-btn ghost" data-k="fresh" ${idb ? '' : 'disabled'}>${T('Yeni kariyer', 'New career')}</button>` : ''}</div>
        <input type="file" accept=".json,application/json,text/plain" hidden aria-label="${T('Kariyer dosyası', 'Career file')}">
        <h4>${T('Kariyerler', 'Careers')}</h4><ul class="dk-list">${slots.map(x => `<li><div><b>${esc(x.name)}</b><small>${line(x)}<br>${when(x.at)}</small></div>${s && s.sid === x.sid ? `<span class="chip">${T('Açık', 'Open')}</span>` : `<button class="crm-btn ghost" data-open="${esc(x.sid)}" ${x.ok ? '' : 'disabled'}>${T('Aç', 'Open')}</button>`}</li>`).join('') || `<li class="muted">${T('Kayıtlı kariyer yok', 'No saved careers')}</li>`}</ul>
        <h4>${T('Yedekler', 'Backups')}</h4><ul class="dk-list">${backs.map(b => `<li><div><b>${esc(b.info.name || KIND[b.kind] || b.kind)}</b><small>${b.info.season ? esc(KIND[b.kind] || b.kind) + ' · ' + line(b.info) : esc(b.note || '')}<br>${when(b.at)}</small></div>${b.kind === 'corrupt' ? '' : `<button class="crm-btn ghost" data-back="${esc(b.id)}" ${b.ok ? '' : 'disabled'}>${T('Geri yükle', 'Restore')}</button>`}</li>`).join('') || `<li class="muted">${T('Henüz yedek yok; her sezon sonunda otomatik alınır', 'No backups yet; one is made every season end')}</li>`}</ul>`);
      const q = x => m.body.querySelector(x), on = (el, fn) => { if (el) el.onclick = async () => { if (busy) return; busy = true; try { await fn(el); } catch (e) { say(T('İşlem tamamlanamadı: ', 'Could not finish: ') + (e && e.message || e), true); await draw(); } busy = false; }; };
      on(q('[data-k=manual]'), async () => { await sm.backup(s, 'manual', T('Elle kayıt', 'Manual save')); say(T('Kaydedildi ve yedeklendi.', 'Saved and backed up.')); await draw(); });
      on(q('[data-k=export]'), async () => { const me = s.teams.find(t => t.me); download(`doksan-${String(me.name).toLocaleLowerCase('tr-TR').replace(/[^a-z0-9çğıöşü]+/g, '-')}-s${s.season}-h${s.week + 1}.json`, sm.exportText(s)); say(T('Dosya indirildi.', 'File downloaded.')); await draw(); });
      on(q('[data-k=fresh]'), async () => { await c.fresh(); m.close(); });
      on(q('[data-k=import]'), async () => { q('input').click(); });
      q('input').onchange = async e => { const f = e.target.files[0]; if (!f) return; const r = sm.importText(await f.text()); if (r.error) { say(r.error, true); return draw(); } try { if (await c.use(r.state)) { m.close(); c.toast(T('Kariyer içe aktarıldı', 'Career imported')); } else { say(T('Bu kayıt açılamadı.', 'This save could not be opened.'), true); draw(); } } catch (err) { say(String(err && err.message || err), true); draw(); } };
      m.body.querySelectorAll('[data-open]').forEach(b => on(b, async () => { if (await c.openSlot(b.dataset.open)) m.close(); else await draw(); }));
      m.body.querySelectorAll('[data-back]').forEach(b => on(b, async () => { const st = await sm.backupState(b.dataset.back); if (!st) { say(T('Bu yedek okunamadı.', 'This backup could not be read.'), true); return draw(); }
        if (!await UI.confirm(T('Yedeğe dönülsün mü?', 'Restore this backup?'), T('Şu anki durum da önce yedeklenir.', 'The current state is backed up first.'), T('Geri yükle', 'Restore'))) return; if (await c.use(st)) m.close(); else m.close(); }));
    }
    draw();
  }
  D.savePanel = { open, download };
})(typeof globalThis !== 'undefined' ? globalThis : this);
