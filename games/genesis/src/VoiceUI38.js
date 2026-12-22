// GENESIS · Aşama 38 — Ses ayarları paneli ve bas-konuş düğmesi
import { Voice, MIC_NOTE, MODEL_NOTE } from './Voice38.js';
const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x !== '') e.textContent = x; return e; };
const check = (label, on, cb) => { const l = el('label', 'row27'), i = el('input'); i.type = 'checkbox'; i.checked = on; i.onchange = () => cb(i.checked); l.append(i, el('span', '', label)); return [l, i]; };

export function mountVoice(a) {
  const V = new Voice({ storage: globalThis.localStorage }); a.voice38 = V;
  const box = el('div', 'voice38'), st = el('p', 'hint25');
  const [ttsRow] = check('Konuşmaları seslendir (GEN-01 alçak, Ulaş canlı ses)', V.s.tts, (v) => { V.set('tts', v); paint(); if (v) V.speak(0, 'Seslendirme açık.'); });
  const vol = el('input'); vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.1; vol.value = V.s.volume; vol.setAttribute('aria-label', 'Ses düzeyi'); vol.oninput = () => V.set('volume', +vol.value);
  const test = el('button', '', 'Sesi dene'); test.type = 'button'; test.onclick = () => { if (!V.s.tts) { st.textContent = 'Önce seslendirmeyi aç.'; return; } V.speak(0, 'Merhaba, ben GEN-01.'); setTimeout(() => V.speak(1, 'Ben de Ulaş! Selam!'), 300); };
  const [micRow] = check('Mikrofonu kullan (bas-konuş)', V.s.mic, (v) => { V.set('mic', v); paint(); });
  box.append(ttsRow, el('label', 'row27', 'Ses düzeyi'), vol, test, micRow, el('p', 'hint25', MIC_NOTE), el('p', 'hint25', MODEL_NOTE), st);
  // Bas-konuş düğmesi sohbet çubuğunda; yalnız mikrofon açıkken görünür
  const mic = el('button', 'mic38', '🎤'); mic.type = 'button'; mic.setAttribute('aria-label', 'Bas-konuş'); mic.hidden = !V.s.mic;
  document.getElementById('form10')?.prepend(mic);
  mic.onclick = () => V.listen((t) => { a.say10?.(t); }, (s) => { mic.classList.toggle('on', s === 'dinliyor'); if (s === 'izin yok' || s === 'desteklenmiyor') st.textContent = s === 'izin yok' ? 'Mikrofon izni verilmedi ya da bu sayfada mikrofon kullanılamıyor. Yazarak devam edebilirsin.' : 'Bu tarayıcı ses tanımayı desteklemiyor. Yazarak devam edebilirsin.'; });
  function paint() {
    mic.hidden = !V.s.mic;
    st.textContent = (V.canSpeak() ? (V.s.tts ? 'Seslendirme açık' + (V.voiceTr() ? ' (Türkçe ses bulundu).' : ' (Türkçe ses bulunamadı; varsayılan ses kullanılır).') : 'Seslendirme kapalı.') : 'Bu tarayıcı seslendirmeyi desteklemiyor.') +
      (V.s.mic ? (V.canListen() ? ' Mikrofon: bas-konuş hazır.' : ' Mikrofon: bu tarayıcı ses tanımayı desteklemiyor.') : ' Mikrofon kapalı.');
  }
  paint(); try { globalThis.speechSynthesis?.addEventListener?.('voiceschanged', paint); } catch { /* yok */ }
  return box;
}
