// GENESIS · Aşama 39 — Ölçüm bağlantısı, performans paneli ve erişilebilirlik ayarları
import { FrameStats, QualityGovernor, SessionLog, LEVELS, summaryText } from './Perf39.js';
const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x !== '') e.textContent = x; return e; };
const KEY = 'genesis.access39';

function deviceText(a) {
  const n = navigator, br = /Firefox\/[\d.]+|Edg\/[\d.]+|Chrome\/[\d.]+|Version\/[\d.]+(?=.*Safari)/.exec(n.userAgent)?.[0] || 'bilinmeyen tarayıcı';
  let gpu = '2B harita (WebGL yok)';
  if (!a.renderer.flat) try { const gl = a.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'WebGL 2'; } catch { gpu = 'WebGL 2'; }
  return `${br}, ${innerWidth}×${innerHeight} @${devicePixelRatio}, ${n.hardwareConcurrency || '?'} çekirdek, ${gpu}`;
}

export function mountPerf(a) {
  const P = { win: new FrameStats(), min: new FrameStats(), gov: new QualityGovernor(innerWidth <= 720 ? 'medium' : 'high'), log: new SessionLog(), frame: 0, net: { n: 0, bytes: 0 }, mods: { dpr: false, visor: false, shadow: false } };
  a.perf39 = P;
  // Ağ: yüklenen kaynak sayısı ve aktarılan bayt (tarayıcının bildirdiği kadar)
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { P.net.n++; P.net.bytes += e.transferSize || 0; } }).observe({ type: 'resource', buffered: true }); } catch { /* desteklenmiyor */ }
  const info = a.renderer.flat ? null : a.renderer.info; if (info) info.autoReset = false;
  const every = () => (P.mods.shadow ? 12 : LEVELS[P.level].shadowEvery);
  P.apply = (level) => {
    const L = LEVELS[level]; P.level = level; P.gov.level = level; if (a.renderer.flat) return;
    a.currentDpr = Math.min(devicePixelRatio || 1, L.dpr) * (P.mods.dpr ? 0.75 : 1); a.visorEvery = P.mods.visor ? 450 : 160; a.useBloom = L.bloom; a.lighting.setShadowQuality(L.shadow);
    a.renderer.setPixelRatio(a.currentDpr); a.composer.setPixelRatio(a.currentDpr);
    a.renderer.shadowMap.autoUpdate = every() === 1; a.renderer.shadowMap.needsUpdate = true;
    smallShadows(level === 'high');
    if (a.sahil37) a.sahil37.mobile = L.far || innerWidth <= 720;
  };
  // Yarıçapı 6 cm'den küçük parçaların gölgesi yalnız yüksek kalitede çizilir
  let small = null;
  function smallShadows(on) {
    if (!small) { small = []; a.scene.updateMatrixWorld(true); a.scene.traverse((o) => { if (!o.isMesh || !o.castShadow || o.isInstancedMesh) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < 0.06) small.push(o); }); }
    for (const o of small) o.castShadow = on;
  }
  /** Her karenin başında, ham kare aralığıyla (ms). */
  P.tick = (ms) => {
    P.frame++;
    if (info) { P.calls = info.render.calls; P.tris = info.render.triangles; info.reset(); const k = every(); if (k > 1 && P.frame % k === 0) a.renderer.shadowMap.needsUpdate = true; }
    P.win.push(ms); P.min.push(ms);
    if ((P.acc = (P.acc || 0) + Math.min(ms, 1000)) < 1000) return; P.acc = 0;
    const w = P.win.take(); if (w.frames) { a.fps = w.fps; if (a.qualityPreset === 'auto' && !a.renderer.flat && !a.kamera?.agent.busy()) { const to = P.gov.sample(w.fps); if (to) { P.apply(to); a.kamera?.level(LEVELS[to].name); } } a.kamera?.sample(w.fps); }
    if ((P.sec = (P.sec || 0) + 1) % 10 === 0) { const r = P.min.take(); if (r.frames) P.log.add({ ...r, heap: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : NaN, calls: info ? P.calls : NaN, tris: info ? P.tris : NaN, requests: P.net.n, kb: P.net.bytes / 1024, level: a.renderer.flat ? 'flat' : P.level }); }
  };
  P.apply(P.gov.level);

  // Azaltılmış hareket: işletim sistemi tercihi ya da kullanıcı seçimi
  let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* yok */ }
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null, wind = a.lighting?.windStrength ?? 0.65;
  const calm = (on) => { P.calm = on; document.body.classList.toggle('calm39', on); if (a.lighting) a.lighting.windStrength = on ? 0 : wind; };
  calm(typeof saved?.calm === 'boolean' ? saved.calm : !!mq?.matches);
  mq?.addEventListener?.('change', (e) => { if (typeof saved?.calm !== 'boolean') { calm(e.matches); cb.checked = P.calm; } });

  const box = el('div', 'perf39'), lab = el('label', 'row27'), cb = el('input'), now = el('p', 'hint25'), sum = el('p', 'hint25'), copy = el('button', '', 'Ölçümü kopyala');
  cb.type = 'checkbox'; cb.checked = P.calm; cb.onchange = () => { saved = { calm: cb.checked }; calm(cb.checked); try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* kota */ } };
  lab.append(cb, el('span', '', 'Hareketi azalt (rüzgâr salınımı ve arayüz animasyonları)'));
  copy.type = 'button'; copy.onclick = async () => { try { await navigator.clipboard.writeText(summaryText(P.log.summary(), deviceText(a))); copy.textContent = 'Kopyalandı'; } catch { copy.textContent = 'Kopyalanamadı; metni elle seçebilirsin'; } setTimeout(() => { copy.textContent = 'Ölçümü kopyala'; }, 2500); };
  box.append(lab, now, sum, copy, el('p', 'hint25', 'Ölçüm yalnız bu sekmede tutulur, bir yere gönderilmez. 10 dakikalık sonuç için sayfayı açık bırak. Klavye: “/” sohbete yazar, Esc paneli kapatır, sekmelerde ← → gezer, Boşluk duraklatır, 1–5 kamera.'));
  setInterval(() => {
    if (box.closest('[hidden]') || !box.closest('details')?.open) return;
    now.textContent = `Şu an: ${Math.round(a.fps || 0)} kare/sn · kalite ${a.renderer.flat ? '2B harita' : LEVELS[P.level].name + (a.qualityPreset === 'auto' ? ' (otomatik)' : '')}`;
    sum.textContent = summaryText(P.log.summary(), deviceText(a));
  }, 1000);
  return box;
}

/** Klavye ve ekran okuyucu düzeni; Studio21 arayüzü kurulduktan sonra çağrılır. */
export function mountAccess({ nav, drawer, bubble, dialog, input, close, title }) {
  drawer.setAttribute('role', 'region'); drawer.setAttribute('aria-labelledby', title.id = title.id || 'title21');
  nav.setAttribute('aria-label', 'Bölümler'); close.setAttribute('aria-label', 'Paneli kapat');
  bubble.setAttribute('role', 'status'); bubble.setAttribute('aria-live', 'polite');
  dialog.setAttribute('role', 'log'); dialog.setAttribute('aria-live', 'off'); dialog.setAttribute('aria-label', 'Konuşma geçmişi'); dialog.tabIndex = 0;
  input.setAttribute('aria-label', 'Karaktere yaz');
  nav.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return; e.preventDefault(); e.stopPropagation();
    const b = [...nav.querySelectorAll('button')], i = b.indexOf(document.activeElement); b[(i + step + b.length) % b.length].focus();
  });
  window.addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.closest?.('input,textarea,select')) { e.preventDefault(); input.focus(); } });
}
