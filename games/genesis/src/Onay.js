// GENESIS · Aşama 40 — Sayfa içi onay ve ad sorma. Tarayıcının confirm/prompt pencereleri gömülü sayfalarda açılmaz.
function ask(text, input, def) {
  return new Promise((done) => {
    const d = document.createElement('dialog'), f = document.createElement('form'), p = document.createElement('p'), row = document.createElement('div'), ok = document.createElement('button'), no = document.createElement('button'), i = input ? document.createElement('input') : null;
    d.className = 'onay'; f.method = 'dialog'; p.textContent = text; row.className = 'wrow'; no.type = 'button'; no.textContent = 'Vazgeç'; ok.textContent = input ? 'Kaydet' : 'Evet'; ok.className = 'primary';
    f.append(p); if (i) { i.value = def; i.maxLength = 30; i.setAttribute('aria-label', text); f.append(i); } row.append(no, ok); f.append(row); d.append(f); document.body.append(d);
    let r = input ? null : false; f.onsubmit = () => { r = input ? i.value : true; }; no.onclick = () => d.close(); d.onclose = () => { d.remove(); done(r); };
    d.addEventListener('keydown', (e) => e.stopPropagation()); d.showModal(); (i || no).focus(); i?.select();
  });
}
export const onay = (text) => ask(text, false);
export const sor = (text, def = '') => ask(text, true, def);
