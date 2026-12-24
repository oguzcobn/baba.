// 3D açık oyun: oyuncu topla bekleyip durmaz, top temas olmadan rakibe geçmez.
const { test, expect } = require('@playwright/test'); const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
test('açık oyunda topla bekleme ve temassız el değiştirme yok', async ({ page }) => {
  test.setTimeout(170000); await page.setViewportSize({ width: 320, height: 200 }); await page.goto(BASE + 'manifest.webmanifest'); await page.setContent('<div id="m" style="width:300px;height:180px;position:relative"></div>');
  await page.evaluate(() => { let c = 1000, sd = 11; const Q = []; performance.now = () => c; window.requestAnimationFrame = f => Q.push(f); window.cancelAnimationFrame = () => {}; window.step = () => { c += 1000 / 60; Q.splice(0).forEach(f => f(c)); }; Math.random = () => { sd = sd * 16807 % 2147483647; return sd / 2147483647; }; });
  await page.addScriptTag({ url: BASE + 'js/match3d.js' }); await page.addScriptTag({ url: BASE + 'js/match2d.js' });
  const r = await page.evaluate(async () => {
    await Match3D.preload(); let V; const oc = Match3D.create; Match3D.create = (...a) => V = oc(...a);
    const F = [['KL', 50, 94], ['BK', 12, 74], ['ST', 37, 80], ['ST', 63, 80], ['BK', 88, 74], ['OS', 28, 54], ['OS', 50, 60], ['OS', 72, 54], ['KN', 14, 24], ['FV', 50, 14], ['KN', 86, 24]];
    const tm = (n, k) => ({ name: n, short: n, c1: k ? '#fff' : '#711', c2: '#157', kit: 'duz', xi: F.map((f, i) => ({ name: n + i, pos: f[0], r: 76 })), slots: F.map(f => ({ x: f[1], y: f[2] })) });
    const api = Match2D.show({ live: true, shot: { draw: false }, mount: document.getElementById('m'), gh: 0, ga: 0, lh: 1, la: 1, ev: [], home: tm('H', 0), away: tm('A', 1) }); if (api.set3D) api.set3D(true);
    for (let i = 0; i < 200 && !V; i++) { step(); await new Promise(f => setTimeout(f, 20)); } if (!V) return { hata: '3D açılmadı' };
    const pu = V.push; let own = -1, still = 0, maxStill = 0, prev = null, n = 0, kicks = 0, flow = 0; const far = []; const em = V.emit; V.emit = (k, d) => { em(k, d); if (k === 'kick') kicks++; };
    V.push = (dt, s) => { const h = s.holder, P = s.state === 'PLAYING'; if (!P) own = -1; if (s.beat === 'flow') flow++; if (h >= 0 && P) { const p = s.pl[h]; if (prev && prev.h === h) { const v = Math.hypot(p.x - prev.x, p.y - prev.y) * 60; still = v < 1 ? still + 1 : 0; maxStill = Math.max(maxStill, still); } else still = 0; if (own >= 0 && (h / 11 | 0) !== (own / 11 | 0)) far.push(+Math.hypot(p.x - s.ball.x, p.y - s.ball.y).toFixed(1)); prev = { h, x: p.x, y: p.y }; own = h; } pu(dt, s); };
    for (; n < 14400; n++) { step(); if (n % 60 === 0) await new Promise(f => setTimeout(f, 0)); }
    return { maxStill: maxStill / 60, far, kicks, flow };
  });
  expect(r.hata).toBeUndefined(); expect(r.flow).toBeGreaterThan(4000); expect(r.kicks).toBeGreaterThan(20); expect(r.maxStill).toBeLessThan(1.2); expect(r.far.length).toBeGreaterThan(2); expect(r.far.filter(d => d > 1.7)).toEqual([]);
});
