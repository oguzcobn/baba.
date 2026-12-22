// GENESIS · Seviye paneli ve ilk açılış rehberi (sade dil, büyük dokunma alanları)
import { skills, level, humanLike, CONSCIOUSNESS_NOTE } from './Seviye.js';
import { Antrenman, STEPS } from './Antrenman.js';

const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x !== '') e.textContent = x; return e; };
const TIPS = {
  dil: ['Bir nesneye ad öğret', 'Öğret sekmesinde bir şeyi seç ve adını yaz, ya da sohbette sor:', 'Bu nedir?'],
  hafiza: ['Etrafı gezdir', 'Gördüğü nesnelerin yerini hatırlar:', 'Birlikte keşfet'],
  merak: ['Sohbet etsinler', 'Kendi aralarında konuşup soru sorarlar:', 'Nasılsın?'],
  yol: ['Bir yere gönder', 'Rota çizip engellerin etrafından gider:', 'Banka git'],
  el: ['Bir şey taşıt', 'Uzanıp alır ve taşır:', 'Topu al'],
  takim: ['Ortak görev ver', 'İşi ikisi bölüşür:', 'Birlikte topu banka getirin'],
  deney: ['Deney yaptır', 'Önce tahmin eder, sonra ölçer:', 'Topa yaklaş'],
};

export function seviyePanel(a) {
  const box = el('div', 'seviye'); let who = 0;
  const seg = el('div', 'seg'); const btns = ['GEN-01', 'Ulaş'].map((n, i) => { const b = el('button', '', n); b.type = 'button'; b.onclick = () => { who = i; paint(); }; seg.append(b); return b; });
  const head = el('div', 'lvl-head'), big = el('div', 'lvl-n'), nm = el('div', 'lvl-name'), bar = el('div', 'bar'), fill = el('i'), next = el('p', 'muted');
  bar.append(fill); const hw = el('div'); hw.append(nm, bar, next); head.append(big, hw);
  const list = el('div', 'skills'), tip = el('div', 'tip');
  const hum = el('section', 'human'); const hTitle = el('h3', '', 'İnsan bilinci'), hState = el('div', 'hstate'), hNote = el('p', 'muted', CONSCIOUSNESS_NOTE), hBar = el('div', 'bar'), hFill = el('i'), hCount = el('p', 'muted'), hList = el('ul');
  hState.innerHTML = '<b>0</b><span>bilinç yok · ölçülemez</span>'; hBar.append(hFill); hum.append(hTitle, hState, hNote, el('h4', '', 'İnsan benzeri davranışlar'), hBar, hCount, hList);
  const ask = (text) => { const i = document.getElementById('say10'), f = document.getElementById('form10'); if (!i || !f) return; i.value = text; f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true })); };
  // Antrenman: puanlar elle artırılmaz; karakterler gerçekten iş yaparak yükseltir
  const tr = el('section', 'train'), tBtn = el('button', 'primary', 'Antrenmanı başlat'), tStop = el('button', '', 'Durdur'), tTxt = el('p', 'muted', `${STEPS.length} adım (≈4 dk): ad öğrenme, yol bulma, alma, itme, ortak görev, rampa deneyi. Sıfırları gerçek işlerle doldurur.`), tBar = el('div', 'bar'), tFill = el('i');
  tBar.append(tFill); tStop.disabled = true;
  const T = new Antrenman(a, ask, (t) => { const P = t.progress(); tBtn.disabled = P.running; tStop.disabled = !P.running; tFill.style.width = Math.round((P.i / P.n) * 100) + '%'; if (P.last) tTxt.textContent = (P.running ? `Adım ${Math.min(P.i + 1, P.n)}/${P.n}: ` : '') + P.last; paint(); });
  tBtn.onclick = () => T.start(); tStop.onclick = () => T.stop();
  const tRow = el('div', 'wrow'); tRow.append(tBtn, tStop); tr.append(el('h3', '', 'Antrenman'), tTxt, tBar, tRow); a.antrenman = T;
  // Duygular: üzülme senaryoları ve öğrenilen başa çıkma
  const du = el('section', 'duygu'), dState = el('div', 'st'), dBar = el('div', 'bar'), dFill = el('i'), dLast = el('p', 'muted'), dList = el('ul'), dRow = el('div', 'wrow');
  dBar.append(dFill);
  const scen = [['Kapalı kapı', () => { a.garden?.toggleDoor?.(false); a.pair?.switch?.(0); ask('Laboratuvara git'); }],
    ['Top başkasında', () => { a.pair?.switch?.(1); ask('Topu al'); let n = 0; const iv = setInterval(() => { if (a.hands32?.held[1] || ++n > 90) { clearInterval(iv); if (a.hands32?.held[1]) { a.pair?.switch?.(0); ask('Topu al'); } } }, 1000); }],
    ['Rampa deneyi', () => { a.pair?.switch?.(who); ask('Rampa deneyi yap'); }]];
  scen.forEach(([t, f]) => { const b = el('button', '', t); b.type = 'button'; b.onclick = f; dRow.append(b); });
  du.append(el('h3', '', 'Duygular'), dState, dBar, dLast, dList, el('p', 'muted', 'Üzücü senaryo dene:'), dRow,
    el('p', 'muted', 'Bu, simüle edilmiş bir duygu durumudur; gerçek bir his değildir. Aksilikte “üzüntü” değeri yükselir ve zamanla söner. Karakter bir başa çıkma yolu seçer (yeniden denemek, yardım istemek, mola vermek). İşe yarayan yol aynı olayda daha sık seçilir ve olay zamanla daha az üzer.'));
  box.append(seg, head, tr, list, tip, du, hum);
  function paint() {
    btns.forEach((b, i) => { b.classList.toggle('on', i === who); b.setAttribute('aria-pressed', String(i === who)); });
    const src = a.seviyeSrc?.(who); if (!src) return;
    const sk = skills(src), L = level(sk);
    big.textContent = L.n; nm.textContent = `Seviye ${L.n} · ${L.name}`; fill.style.width = L.pct + '%';
    next.textContent = L.toNext ? `Sonraki seviyeye ${L.toNext} puan kaldı (toplam ${L.total}/${L.max}).` : `En yüksek seviye (toplam ${L.total}/${L.max}).`;
    list.replaceChildren(...sk.map((k) => { const r = el('div', 'skill'), t = el('div', 'st'); t.append(el('span', '', k.name), el('b', '', String(k.score))); const b = el('div', 'bar'), f = el('i'); f.style.width = k.score + '%'; b.append(f); r.append(t, b, el('small', '', k.why)); return r; }));
    const low = sk.slice().sort((x, y) => x.score - y.score)[0], T = TIPS[low.key];
    const go = el('button', 'primary', `“${T[2]}” de`); go.type = 'button'; go.onclick = () => { if (a.pair) a.pair.which = who; ask(T[2]); };
    tip.replaceChildren(el('b', '', `Geliştirmek için: ${T[0]}`), el('span', '', ` — ${T[1]}`), go);
    if (a.duygu) { const D = a.duygu, pct = Math.round(D.sad[who] * 100); dState.innerHTML = ''; dState.append(el('span', '', 'Şu anki durum: ' + D.mood(who)), el('b', '', 'Üzüntü ' + pct + '/100')); dFill.style.width = pct + '%';
      const L = D.last[who]; dLast.textContent = L ? `Son üzüldüğü olay: ${L.kind} · seçtiği yol: ${L.strategy}` : 'Henüz üzüldüğü bir olay olmadı.';
      const ls = D.lessons(who); dList.replaceChildren(...(ls.length ? ls.map((x) => el('li', '', x.text + ` Dayanıklılık %${Math.round(x.resilience * 100)}.`)) : [el('li', 'muted', 'Öğrenilmiş bir başa çıkma yok.')])); }
    const H = humanLike(src); hFill.style.width = Math.round((H.seen / H.of) * 100) + '%';
    hCount.textContent = `${H.of} davranıştan ${H.seen} tanesi görüldü. Bu oran bilinç değildir.`;
    hList.replaceChildren(...H.items.map((x) => { const li = el('li', x.ok ? 'ok' : x.never ? 'never' : ''); li.append(el('span', '', x.ok ? '✓' : x.never ? '✕' : '○'), el('span', '', x.t + (x.never ? ' (bu yazılımda yok)' : ''))); return li; }));
  }
  paint(); setInterval(() => { if (!box.closest('[hidden]')) paint(); }, 2000);
  return box;
}

/** İlk açılışta bir kez gösterilen kısa rehber. */
export function welcome(a, openTab) {
  let seen = false; try { seen = localStorage.getItem('genesis.welcome') === '1'; } catch { /* özel mod */ }
  if (seen) return;
  const d = el('div', 'welcome'), card = el('div', 'wcard');
  card.append(el('h2', '', 'GENESIS’e hoş geldin'),
    el('p', '', 'Bu bahçede iki karakter yaşıyor: analitik robot GEN-01 (35) ve meraklı Ulaş (18). Seninle ve birbirleriyle konuşuyor, öğreniyor ve iş yapıyorlar.'));
  const ul = el('ul'); [['Aşağıya yaz', 'Örneğin “Topu al” ya da “Banka git”.'], ['Sekmeleri kullan', 'Seviye sekmesi ne kadar geliştiklerini gösterir.'], ['İstediğin an “Dur”', 'Her şey durur, sonra “Devam” yazarsın.']].forEach(([b, t]) => { const li = el('li'); li.append(el('b', '', b + ': '), el('span', '', t)); ul.append(li); });
  const row = el('div', 'wrow'), lv = el('button', 'primary', 'Seviyeye bak'), ok = el('button', '', 'Başla');
  const close = () => { d.remove(); try { localStorage.setItem('genesis.welcome', '1'); } catch { /* yok */ } };
  lv.onclick = () => { close(); openTab('Seviye'); }; ok.onclick = close;
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', 'Hoş geldin');
  d.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === ok ? lv : ok).focus(); } });
  row.append(lv, ok); card.append(ul, row); d.append(card); document.body.append(d); ok.focus();
}
