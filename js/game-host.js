"use strict";
/* BABA Game SDK — kabuk tarafı (BABA 2.0 · Aşama 08). Sözleşme: games/_lib/baba-sdk.js
   Gömülü oyun iframe'ine bağlanır:
   - Sayfa arka plana geçince oyunu duraklatır ve kaydettirir; geri gelince "Devam" düğmesi gösterir.
   - Rotadan çıkarken (iframe kaldırılmadan önce) oyunu eşzamanlı kaydettirir.
   - Oyun "exit" isterse oyun kütüphanesine döner.
   SDK'sı olmayan oyunlarda hiçbir şey değişmez. */
const BABAGameHost = (() => {
  const T = (a, b) => (typeof I18N !== 'undefined' && I18N.lang === 'en') ? b : a;

  function attach(frame, opts = {}) {
    const wrap = frame.parentElement;
    let ready = false, paused = false, info = null;
    const sdk = () => { try { const w = frame.contentWindow; return w && w.BABASDK ? w.BABASDK : null; } catch (_) { return null; } };
    // Aynı kökende doğrudan çağrı (eşzamanlı; iframe kaldırılırken kayıt kaybolmaz), yoksa postMessage
    const send = type => {
      const s = sdk();
      if (s && typeof s._cmd === 'function') { try { return s._cmd(type); } catch (_) { return false; } }
      try { frame.contentWindow.postMessage({ baba: 1, type }, location.origin); } catch (_) {}
      return null;
    };

    const overlay = document.createElement('div');
    overlay.className = 'bb-game-paused'; overlay.hidden = true;
    overlay.innerHTML = '<div><strong>' + T('Duraklatıldı', 'Paused') + '</strong><button type="button" class="bb-btn">▶ ' + T('Devam et', 'Resume') + '</button></div>';
    if (wrap) { if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative'; wrap.appendChild(overlay); }
    const btnResume = overlay.querySelector('button');
    btnResume.onclick = () => { send('resume'); };
    const pauseBtn = opts.pauseButton || null;
    if (pauseBtn) { pauseBtn.hidden = true; pauseBtn.onclick = () => { paused ? send('resume') : send('pause'); }; }

    const show = () => {
      overlay.hidden = !paused;
      if (pauseBtn) { pauseBtn.textContent = paused ? '▶ ' + T('Devam', 'Resume') : '⏸ ' + T('Duraklat', 'Pause'); pauseBtn.setAttribute('aria-pressed', String(paused)); }
      if (paused) btnResume.focus({ preventScroll: true });
    };
    const onMsg = e => {
      const d = e && e.data;
      if (e.source !== frame.contentWindow || e.origin !== location.origin || !d || d.baba !== 1) return;
      if (d.type === 'ready') { ready = true; info = { id: String(d.id || ''), version: +d.version || 0 }; if (pauseBtn) pauseBtn.hidden = false; show(); }
      else if (d.type === 'state') { paused = !!d.paused; show(); }
      else if (d.type === 'exit') { if (typeof opts.onExit === 'function') opts.onExit(); else location.hash = '#oyunlar'; }
    };
    const onVis = () => { if (!ready) return; if (document.hidden) { send('pause'); send('save'); } };
    const onHide = () => { if (ready) send('save'); };
    // "ready" iletisi köprü bağlanmadan gelmiş olabilir: SDK'yı doğrudan da yokla (aynı köken)
    const markReady = () => { const s = sdk(); if (ready || !s) return; ready = true; info = { id: String(s.id || ''), version: +s.version || 0 }; paused = !!(s.isPaused && s.isPaused()); if (pauseBtn) pauseBtn.hidden = false; show(); };
    markReady(); frame.addEventListener('load', markReady);
    window.addEventListener('message', onMsg);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);

    return {
      get ready() { return ready; }, get paused() { return paused; }, get info() { return info; },
      pause: () => send('pause'), resume: () => send('resume'), save: () => send('save'),
      detach() {
        if (ready) send('save');
        window.removeEventListener('message', onMsg);
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('pagehide', onHide);
        frame.removeEventListener('load', markReady);
        overlay.remove();
      }
    };
  }
  return { attach };
})();
