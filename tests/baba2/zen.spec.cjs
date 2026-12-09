/* BABA. 2.0 — Aşama 09: ZEN. 2.0 — sahneler launcher + Game SDK üzerinden; harici sahne izole; açılış süreleri ölçülür. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { isolateNetwork, collect, record } = require('./_helpers.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
function scenes() {
  const src = fs.readFileSync(path.join(ROOT, 'zen/index.html'), 'utf8');
  const a = src.indexOf('const ZEN = ['), b = src.indexOf('\n];', a);
  return [...src.slice(a, b).matchAll(/title:\s*'([^']+)'[^\n]*?url:\s*'([^']+)'/g)].map((m, i) => ({ i, title: m[1], url: m[2], ext: /^https?:/.test(m[2]) }));
}
const ALL = scenes();
const LOCAL = ALL.filter(s => !s.ext), EXT = ALL.filter(s => s.ext);

test('statik: tüm yerel ZEN sahneleri SDK\'yı ilk betik olarak yükler', async () => {
  expect(LOCAL.length).toBeGreaterThanOrEqual(10);
  for (const s of LOCAL) {
    const html = fs.readFileSync(path.join(ROOT, 'zen', s.url), 'utf8');
    const first = html.indexOf('<script');
    expect(html.slice(first, first + 60), s.title).toContain('../_lib/baba-sdk.js');
  }
});

async function openZen(page) {
  await page.goto('/zen/');
  await page.waitForFunction(() => typeof openStage === 'function' && typeof ZEN !== 'undefined');
}

for (const s of LOCAL) {
  test(`sahne "${s.title}": açılır, SDK hazır, süre ölçülür; arka planda duraklar; kapanınca iframe kalmaz`, async ({ page }, info) => {
    test.setTimeout(180_000);
    const err = collect(page); await isolateNetwork(page);
    await openZen(page);
    await page.evaluate(i => openStage(ZEN[i]), s.i);
    await expect(page.locator('#stage iframe')).toHaveCount(1);
    await page.waitForFunction(() => { const t = window.ZENTiming.at(-1); return t && t.loadMs != null && t.readyMs != null; }, null, { timeout: 150_000 });
    const t = await page.evaluate(() => window.ZENTiming.at(-1));
    record('zen-timing', { project: info.project.name, title: s.title, loadMs: t.loadMs, readyMs: t.readyMs });
    await expect(page.locator('#stage-loader')).toBeHidden();

    // Sekme arka plana: SDK sahneyi duraklatır, "Devam et" katmanı çıkar
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#stage .bb-game-paused')).toBeVisible();
    const f = await (await page.locator('#stage iframe').elementHandle()).contentFrame();
    expect(await f.evaluate(() => BABASDK.isPaused())).toBe(true);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });
    await page.locator('#stage .bb-game-paused button').click();
    expect(await f.evaluate(() => BABASDK.isPaused())).toBe(false);

    await page.locator('#closeStage').click();
    await expect(page.locator('#stage iframe')).toHaveCount(0);
    await expect(page.locator('#stage .bb-game-paused')).toHaveCount(0);
    expect(err.pageErrors, 'ZEN kabuğunda sayfa hatası olmamalı').toEqual([]);
  });
}

test('harici sahne izole: sandbox (üst pencere yönlendirme / açılır pencere yok), referrer gönderilmez, SDK köprüsü bağlanmaz', async ({ page }) => {
  expect(EXT.length).toBeGreaterThanOrEqual(1);
  await isolateNetwork(page);
  await openZen(page);
  for (const s of EXT) {
    await page.evaluate(i => openStage(ZEN[i]), s.i);
    const fr = page.locator('#stage iframe');
    await expect(fr).toHaveCount(1);
    const sb = (await fr.getAttribute('sandbox')) || '';
    expect(sb, s.title).toContain('allow-scripts');
    expect(sb).not.toContain('allow-top-navigation');
    expect(sb).not.toContain('allow-popups');
    expect(await fr.getAttribute('referrerpolicy')).toBe('no-referrer');
    await expect(page.locator('#stage .bb-game-paused')).toHaveCount(0);
    await page.locator('#closeStage').click();
  }
});

test('sahne yüklenemezse "Yeniden dene" çıkar ve ikinci denemede açılır', async ({ page }) => {
  test.setTimeout(90_000);
  await isolateNetwork(page);
  const s = LOCAL.find(x => /kiri/.test(x.url)) || LOCAL[0];
  const file = s.url.replace('../', '/');
  let block = true;
  await page.route('**' + file.split('?')[0] + '*', r => block ? new Promise(() => {}) : r.continue());   // yanıt hiç gelmez
  await openZen(page);
  await page.evaluate(i => openStage(ZEN[i]), s.i);
  await expect(page.locator('#stage-retry')).toBeVisible({ timeout: 12_000 });
  block = false;
  await page.locator('#stage-retry').click();
  await page.waitForFunction(() => { const t = window.ZENTiming.at(-1); return t && t.loadMs != null; }, null, { timeout: 60_000 });
  await expect(page.locator('#stage-loader')).toBeHidden();
});
