// GENESIS · Aşama 34 — Rampa deneyi: uygulama bağlantısı (fizik ölçümü) ve Keşif paneli
import { RampLab, rowText, HIT_TOL } from './Ramp34.js';
const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x !== '') e.textContent = x; return e; };
const f2 = (x) => x.toFixed(2).replace('.', ',');

/** Rampa geometrisi bahçedeki ramp_hero ile aynı (konum, uzunluk, yükseklik, dönüş). */
export function rampGeometry(THREE, { pos = { x: -4.5, z: -1.65 }, length = 1.45, height = 0.34, rotY = 0.08 } = {}) {
  const th = Math.atan2(height, length), L = Math.hypot(length, height), half = L * 0.48;
  const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -th));
  const c = new THREE.Vector3(pos.x, height * 0.42, pos.z), at = (u, up) => new THREE.Vector3(u, up, 0).applyQuaternion(rot).add(c);
  const down = new THREE.Vector3(1, 0, 0).applyQuaternion(rot); down.y = 0; down.normalize();
  return { height, release: (s) => at(-half * (2 * s - 1), 0.06 + 0.145 + 0.02), foot: at(half, 0.06), down };
}

export function mountRamp(a, THREE) {
  const G = rampGeometry(THREE), P = a.physics, ballId = () => a.garden.experimentBallId;
  const R = { lab: null, st: null, t: 0, still: 0, pause: 0, running: false };
  const say = (t) => a.event22?.('curious', t, R.who || 0);
  a.ramp34 = R;
  R.start = () => {
    if (R.running) return 'Rampa deneyi zaten sürüyor.';
    if (a.hands32?.holder(ballId()) != null) return 'Deney topu şu an elde. Önce “Bırak” de.';
    if (a.paused) return 'Simülasyon duraklatılmış. Önce “Devam” yaz.';
    a.motorLearning?.stopTest?.(false); if (a.env.activeTrial) a.env.abortApproach(); a.env.trainingActive = false;
    R.who = a.pair?.which || 0; R.lab = new RampLab({ height: G.height }); R.running = true; R.pause = 0.3; R.st = null;
    return `Rampa deneyi başlıyor: ${R.lab.trainS.length} eğitim, ${R.lab.validS.length} doğrulama denemesi. Her atıştan önce tahminimi söyleyeceğim.`;
  };
  R.stop = (why = 'kullanıcı durdurdu') => { if (!R.running) return 'Süren bir rampa deneyi yok.'; R.running = false; R.st = null; R.paint?.(); return `Rampa deneyi durdu (${why}). ${R.lab.summary().text}`; };
  R.tick = (dt) => {
    if (!R.running) return; a.env.trainingActive = false;
    if (R.pause > 0) { R.pause -= dt; return; }
    if (!R.st) {
      R.st = R.lab.next();
      if (!R.st) { R.running = false; const S = R.lab.summary(); R.lab.save(globalThis.localStorage); say('Rampa deneyi bitti. ' + S.text); R.paint?.(); return; }
      const p = G.release(R.st.s);
      P.resetDynamicBody(ballId(), { x: p.x, y: p.y, z: p.z }); R.t = 0; R.still = 0;
      say(`${R.st.phase === 'eğitim' ? 'Eğitim' : 'Doğrulama'} ${R.st.at + 1}: topu ${f2(R.st.h)} m yükseklikten bırakıyorum. Tahmin: temel ${f2(R.st.predBase)} m, öğrenen ${f2(R.st.predLearn)} m.`);
      R.paint?.(); return;
    }
    R.t += dt; const s = P.getBodyState(ballId()); if (!s) return;
    const sp = Math.hypot(s.vel.x, s.vel.y, s.vel.z); R.still = sp < 0.04 && R.t > 1 ? R.still + dt : 0;
    if (R.still > 0.4 || R.t > 10 || a.hands32?.holder(ballId()) != null) {
      const ok = R.t <= 10 && a.hands32?.holder(ballId()) == null;
      const d = ok ? (s.pos.x - G.foot.x) * G.down.x + (s.pos.z - G.foot.z) * G.down.z : NaN;
      const row = R.lab.report(d), err = row.measured == null ? null : Math.abs(row.errLearn);
      a.experiments25?.record({ who: R.who || 0, goal: row.measured ?? 0, action: `Rampa h ${f2(row.h)} m · ${row.phase}`, result: err == null ? 'iptal' : err <= HIT_TOL ? 'isabet' : 'sapma', detail: rowText(row).slice(0, 160) });
      say(row.measured == null ? 'Bu atışın ölçümü alınamadı; sayılmayacak.' : `Ölçüm ${f2(row.measured)} m. Öğrenen modelin hatası ${f2(err)} m, temelin ${f2(Math.abs(row.errBase))} m.`);
      if (err != null) { if (err > 0.3) a.upset?.(R.who || 0, 'tahmin tutmadı', rowText(row)); else if (err <= HIT_TOL) a.duygu?.success(R.who || 0, 'tahmin tutmadı'); }
      if (row.measured != null) a.record36?.('deney');
      R.st = null; R.pause = 0.6; R.paint?.();
    }
  };
  // Keşif paneli
  const box = el('section', 'section-card ramp34'), info = el('p', 'hint25', 'Top rampanın farklı yüksekliklerinden bırakılır. Her atıştan önce iki model tahmin eder: “temel” (ortalama mesafe) ve “öğrenen” (yüksekliğe göre doğru çizgi). Sonra fizik ölçülür. Sonunda modeller, eğitimde hiç kullanılmamış yüksekliklerde karşılaştırılır.');
  const row = el('div', 'row27'), go = el('button', '', 'Deneyi başlat'), stop = el('button', '', 'Durdur'), out = el('p', 'r34sum'), list = el('ol', 'r34list');
  go.onclick = () => { out.textContent = R.start(); }; stop.onclick = () => { out.textContent = R.stop(); };
  row.append(go, stop); box.append(el('h3', 'section-title', 'Rampa deneyi'), info, row, out, list);
  R.paint = () => {
    go.disabled = R.running; stop.disabled = !R.running; if (!R.lab) return;
    const n = R.lab.trainS.length + R.lab.validS.length;
    out.textContent = (R.running ? `Sürüyor: ${R.lab.rows.length}/${n} deneme. ` : '') + R.lab.summary().text;
    list.replaceChildren(...R.lab.rows.slice(-8).map((r) => el('li', r.phase === 'doğrulama' ? 'v' : '', rowText(r))));
  };
  R.paint(); return box;
}
