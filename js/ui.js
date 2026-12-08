"use strict";
/* =====================================================================
   BABA Design System — ortak bileşenler (BABA 2.0 · Aşama 05)
   BABAUI.confirm / prompt / alert: tarayıcının engelleyici diyaloglarının yerine geçen,
   Promise döndüren, erişilebilir uygulama içi diyaloglar (yerleşik <dialog>, aria-modal, odak tuzağı,
   Esc = vazgeç, odak açan öğeye geri döner). <dialog> desteklemeyen tarayıcıda yerleşik diyaloğa düşer.
   Kullanım:  if (!(await BABAUI.confirm('Silinsin mi?', { danger: true }))) return;
              const ad = await BABAUI.prompt('Grubun adı', 'Eski ad');   // vazgeçilirse null
   ===================================================================== */
const BABAUI = (() => {
  const tt = (tr, en) => (typeof T === 'function' ? T(tr, en) : tr);
  const supported = () => typeof HTMLDialogElement === 'function' && 'showModal' in HTMLDialogElement.prototype;
  let seq = 0;

  function open({ message, title, input, value, ok, cancel, danger, readonly }) {
    if (!supported()) {   // eski tarayıcı: yerleşik diyalog
      if (input) return Promise.resolve(window.prompt(message, value || ''));
      if (cancel === false) { window.alert(message); return Promise.resolve(true); }
      return Promise.resolve(window.confirm(message));
    }
    return new Promise(resolve => {
      const id = 'bbdlg' + (++seq), back = document.activeElement;
      const d = document.createElement('dialog');
      d.className = 'bb-dlg' + (danger ? ' danger' : '');
      d.setAttribute('aria-labelledby', id + 't');
      d.innerHTML = `<form method="dialog" class="bb-dlg-f">
        ${title ? `<h2 class="bb-dlg-h" id="${id}t"></h2><p class="bb-dlg-m"></p>` : `<p class="bb-dlg-m bb-dlg-h" id="${id}t"></p>`}
        ${input ? `<input class="bb-dlg-i" type="text" autocomplete="off" aria-labelledby="${id}t"${readonly ? ' readonly' : ''}>` : ''}
        <div class="bb-dlg-b">${cancel === false ? '' : `<button type="button" value="no" class="bb-dlg-no"></button>`}<button value="ok" class="bb-dlg-ok"></button></div></form>`;
      if (title) { d.querySelector('h2').textContent = title; d.querySelector('.bb-dlg-m').textContent = message; }
      else d.querySelector('.bb-dlg-m').textContent = message;
      d.querySelector('.bb-dlg-ok').textContent = ok || (input ? tt('Tamam', 'OK') : cancel === false ? tt('Tamam', 'OK') : tt('Evet', 'Yes'));
      const no = d.querySelector('.bb-dlg-no'); if (no) no.textContent = cancel || tt('Vazgeç', 'Cancel');
      const inp = d.querySelector('.bb-dlg-i'); if (inp) inp.value = value == null ? '' : String(value);
      let result = null, done = false;
      const finish = v => { if (done) return; done = true; result = v; if (d.open) d.close(); };
      if (no) no.onclick = () => finish(input ? null : false);
      d.querySelector('form').onsubmit = e => { e.preventDefault(); finish(input ? inp.value : true); };
      d.addEventListener('cancel', e => { e.preventDefault(); finish(input ? null : cancel === false ? true : false); });
      d.addEventListener('close', () => { if (!done) { done = true; result = input ? null : cancel === false; } d.remove(); try { back && back.focus && back.focus(); } catch (e) {} resolve(result); });
      document.body.appendChild(d);
      d.showModal();
      if (inp) { inp.focus(); inp.select(); } else (no && !danger ? d.querySelector('.bb-dlg-ok') : (no || d.querySelector('.bb-dlg-ok'))).focus();
    });
  }
  const confirm = (message, o = {}) => open({ message, ...o });
  const prompt = (message, value = '', o = {}) => open({ message, value, input: true, ...o });
  const alert = (message, o = {}) => open({ message, cancel: false, ...o }).then(() => undefined);
  return { confirm, prompt, alert };
})();
