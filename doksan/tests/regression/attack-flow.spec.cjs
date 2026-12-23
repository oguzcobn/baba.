// Atak akışı: ileri bölgeye taşınan top geriye dönmez; her pozisyon şutla biter ve skor doğru sayılır.
const { test, expect } = require('@playwright/test'); const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
test('kaleye yaklaşan atak geri pas vermez, skor pozisyonlarla aynı', async ({ page }) => {
  test.setTimeout(120000); await page.goto(BASE + 'manifest.webmanifest'); await page.setContent('<div id="m" style="width:380px;height:300px"></div>');
  await page.evaluate(() => { window.__BABA_MATCH_TEST__ = true; const noop = () => ({ addColorStop() {}, width: 9, data: new Uint8ClampedArray(4) }); HTMLCanvasElement.prototype.getContext = function () { return new Proxy({ canvas: this }, { get: (o, k) => k in o ? o[k] : noop, set: (o, k, v) => { o[k] = v; return true; } }); }; /* çizim yok: yalnız simülasyon */ let c = 1000, sd = 7; const Q = []; performance.now = () => c; window.requestAnimationFrame = f => Q.push(f); window.cancelAnimationFrame = () => {}; window.step = () => { c += 1000 / 60; Q.splice(0).forEach(f => f(c)); }; Math.random = () => { sd = sd * 16807 % 2147483647; return sd / 2147483647; }; });
  await page.addScriptTag({ url: BASE + 'js/match2d.js' });
  const r = await page.evaluate(async () => {
    const F = [['KL', 50, 94], ['BK', 12, 74], ['ST', 37, 80], ['ST', 63, 80], ['BK', 88, 74], ['OS', 28, 54], ['OS', 50, 60], ['OS', 72, 54], ['KN', 14, 24], ['FV', 50, 14], ['KN', 86, 24]];
    const tm = (n, k) => ({ name: n, short: n, c1: k ? '#fff' : '#711', c2: '#157', xi: F.map((f, i) => ({ name: n + i, pos: f[0], r: 76 })), slots: F.map(f => ({ x: f[1], y: f[2] })) });
    const api = Match2D.show({ live: true, no3d: true, mount: document.getElementById('m'), gh: 0, ga: 0, lh: 1, la: 1, ev: [], home: tm('H', 0), away: tm('A', 1) }), out = ['goal', 'save', 'miss', 'block', 'post'], hows = ['cutin', 'oneone', 'long', 'cross', 'header', 'through', null]; let done = 0, g = [0, 0];
    for (let i = 0; i < 40; i++) { const s = i % 2, o = out[i % 5], t = s ? 'A' : 'H'; if (o === 'goal') g[s]++; let ok = false; api.push({ side: s ? 'a' : 'h', min: 2 + i, sc: t + [9, 8, 6][i % 3], as: t + '7', out: o, how: hows[i % 7] }, () => { ok = true; }); for (let k = 0; k < 160 && !ok; k++) { for (let j = 0; j < 25; j++) step(); await new Promise(f => setTimeout(f, 0)); } if (ok) done++; }
    const D = (api.diagnostics && (typeof api.diagnostics === 'function' ? api.diagnostics() : api.diagnostics)) || window.__BABA_MATCH_DIAGNOSTICS__ || {}; return { done, g: g.join(' – '), sc: document.querySelector('.m2d-sc').textContent, n: (D.passes || []).length, back: (D.passes || []).filter(p => !p.loose && /* sahipsiz topu kapmak pas değildir */ p.state === 'PLAYING' && p.fromX > 72 && p.toX < p.fromX - 8 && !(p.fromX > 88 && p.toX > 76)).map(p => `${Math.round(p.fromX)}→${Math.round(p.toX)} ${p.receiver}`) };
  });
  expect(r.done).toBe(40); expect(r.sc).toBe(r.g); expect(r.n).toBeGreaterThan(40); expect(r.back).toEqual([]);
});
