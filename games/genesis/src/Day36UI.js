// GENESIS · Aşama 36 — Günlük yaşam: uygulama bağlantısı ve Dünya paneli
import { DayLife, WEATHER_EFFECTS } from './Day36.js';
const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x !== '') e.textContent = x; return e; };

export function mountDay(a) {
  const D = new DayLife(), L = { on: false, lastUser: 0, D };
  a.day36 = D; a.life36 = L;
  const st = () => ({ paused: !!a.paused, hidden: typeof document !== 'undefined' && document.hidden });
  a.record36 = (kind, note) => D.record(kind, note, st());
  const say = (w, cmd) => { if (!a.say10) return; a.pair?.switch?.(w); a.say10(cmd); };
  const userBusy = () => Date.now() - L.lastUser < 30000;
  function act(p) {
    a.event22?.('calm', `Saat ${D.clock()} · ${p.name}.`, 0);
    if (userBusy()) { a.event22?.('calm', 'Senin verdiğin işe öncelik veriyorum; programı bu sefer atlıyorum.', 0); return; }
    if (p.key === 'keşif') { if (D.hour() < 12) say(1, 'Birlikte keşfet'); else say(0, 'Seyir terasına git'); }
    else if (p.key === 'deney') say(0, D.day % 2 ? 'Rampa deneyi yap' : 'Birlikte topu banka getirin');
    else if (p.key === 'dinlenme') { a.event22?.('calm', p.rain ? 'Yağmur var; dışarı çıkmak yerine dinleniyoruz.' : 'Dinlenme zamanı.', 1); say(0, 'Şarj istasyonuna git'); setTimeout(() => L.on && !a.paused && say(1, 'Banka git'), 3000); }
    else if (p.key === 'özet') { const s = D.summarize(); a.event22?.('happy', s.text, 0); setTimeout(() => a.event22?.('happy', s.counts.üzüntü ? 'Zor anlar da oldu ama birlikte atlattık.' : 'Güzel bir gündü!', 1), 1500);
      for (const w of [0, 1]) a.memory24?.note(w, 'Dünya', `Gün ${s.day} özeti`, s.text); }
  }
  L.tick = (dt) => {
    if (!L.on) return;
    for (const e of D.tick(dt, st())) { if (e.phase) act(e.phase); if (e.summary) a.event22?.('calm', e.summary.text, 0); }
    const lg = a.lighting; if (lg) { lg.autoCycle = false; lg.setTimeOfDay(D.hour()); const k = D.light(); if (lg.sunLight) lg.sunLight.intensity *= k; if (lg.hemiLight) lg.hemiLight.intensity *= 0.55 + 0.45 * k; }
  };
  // Dünya paneli
  const box = el('section', 'section-card day36'), row = el('div', 'row27'), tog = el('button', 'primary', 'Günlük yaşamı başlat'), now = el('p', 'd36now', 'Kapalı. Başlatınca saat 07:00\'de ilerlemeye başlar.'), list = el('ul', 'd36list');
  tog.type = 'button'; tog.onclick = () => { L.on = !L.on; paint(); a.event22?.('calm', L.on ? `Günlük yaşam başladı: Gün ${D.day}, saat ${D.clock()}, hava ${D.weather.name}.` : 'Günlük yaşam durdu; saat olduğu yerde kaldı.', 0); };
  row.append(tog);
  box.append(el('h3', 'section-title', 'Günlük yaşam'), el('p', 'hint25', 'Bir gün 6 dakikalık simülasyon süresidir: sabah keşif, öğlen ortak deney, akşam dinlenme ve gün özeti. Duraklatınca ve sekme gizliyken saat durur; o sırada olay yazılmaz. Senin komutların programdan önce gelir.'), row, now, el('p', 'hint25', WEATHER_EFFECTS), list);
  function paint() {
    tog.textContent = L.on ? 'Günlük yaşamı durdur' : 'Günlük yaşamı başlat';
    if (L.on || D.sec) now.textContent = `Gün ${D.day} · ${D.clock()} · ${D.phase().name} · hava ${D.weather.name}` + (L.on ? '' : ' (durdu)');
    list.replaceChildren(...D.summaries.slice(-4).reverse().map((s) => el('li', '', s.text)));
  }
  setInterval(() => { if (!box.closest('[hidden]')) paint(); }, 1000);
  return box;
}
