/* BABA. 2.0 — Aşama 08: BABA Game SDK (games/_lib/baba-sdk.js ↔ js/game-host.js).
   Sözleşme: pause / resume / save / exit. SDK'ya geçen oyunlar: SDK_GAMES. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { isolateNetwork, collect, unexpected } = require('./_helpers.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const SDK_GAMES = ['kafa-topu', 'yilan-arenasi', 'runaway-cheese', 'akvaryum', 'dune', 'touchline'];

test('statik: SDK, oyunların tüm betiklerinden önce yükleniyor', async () => {
  for (const id of SDK_GAMES) {
    const html = fs.readFileSync(path.join(ROOT, 'games', id, 'index.html'), 'utf8');
    const first = html.indexOf('<script');
    expect(html.slice(first, first + 60), id).toContain('../_lib/baba-sdk.js');
  }
});

async function openWithSdk(page, id) {
  await page.goto('/#' + id);
  const pauseBtn = page.locator('#view [data-a=pause]');
  await expect(pauseBtn, id + ': SDK hazır olunca Duraklat düğmesi görünür').toBeVisible({ timeout: 30_000 });
  const frame = page.frameLocator('#view iframe').first();
  const f = (await (await page.locator('#view iframe').first().elementHandle()).contentFrame());
  return { pauseBtn, frame, f };
}

for (const id of SDK_GAMES) {
  test(`${id}: duraklat → zaman ve kareler durur; devam → sıçramasız sürer; çıkarken kaydedilir`, async ({ page }) => {
    const err = collect(page); await isolateNetwork(page);
    const { pauseBtn, f } = await openWithSdk(page, id);
    await f.evaluate(() => { window.__frames = 0; const tick = () => { window.__frames++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
      BABASDK.on('save', () => { parent.__babaSaved = (parent.__babaSaved || 0) + 1; }); });
    await page.waitForTimeout(300);

    await pauseBtn.click();
    await expect(page.locator('#view .bb-game-paused')).toBeVisible();
    const a = await f.evaluate(() => ({ p: BABASDK.isPaused(), t: performance.now(), w: Date.now(), n: window.__frames }));
    await page.waitForTimeout(700);
    const b = await f.evaluate(() => ({ t: performance.now(), n: window.__frames }));
    expect(a.p).toBe(true);
    expect(b.t - a.t, 'duraklatmada performance.now ilerlememeli').toBeLessThan(1);
    expect(b.n - a.n, 'duraklatmada kare çizilmemeli').toBeLessThanOrEqual(1);

    await page.locator('#view .bb-game-paused button').click();
    await expect(page.locator('#view .bb-game-paused')).toBeHidden();
    await page.waitForTimeout(300);
    const c = await f.evaluate(() => ({ p: BABASDK.isPaused(), t: performance.now(), w: Date.now(), n: window.__frames }));
    expect(c.p).toBe(false);
    expect(c.n, 'devamda kareler sürer').toBeGreaterThan(b.n);
    // Duraklatma ≥ 700 ms sürdü: oyun saati (performance.now) duvar saatinden en az bu kadar geride kalmalı
    expect((c.w - a.w) - (c.t - a.t), 'devamda zaman sıçraması olmamalı (duraklatma süresi düşülür)').toBeGreaterThanOrEqual(650);

    await page.evaluate(() => { location.hash = '#oyunlar'; });
    await page.waitForSelector('.lb-card');
    expect(await page.evaluate(() => window.__babaSaved || 0), 'rotadan çıkarken save çağrılır').toBeGreaterThanOrEqual(1);
    expect(unexpected('gamePageErrors', id, err.pageErrors)).toEqual([]);
  });
}

test('sayfa arka plana geçince oyun duraklar ve kaydedilir', async ({ page }) => {
  await isolateNetwork(page);
  const { f } = await openWithSdk(page, 'kafa-topu');
  await f.evaluate(() => BABASDK.on('save', () => { parent.__babaSaved = (parent.__babaSaved || 0) + 1; }));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#view .bb-game-paused')).toBeVisible();
  expect(await f.evaluate(() => BABASDK.isPaused())).toBe(true);
  expect(await page.evaluate(() => window.__babaSaved || 0)).toBeGreaterThanOrEqual(1);
});

test('oyun exit isterse kütüphaneye dönülür', async ({ page }) => {
  await isolateNetwork(page);
  const { f } = await openWithSdk(page, 'yilan-arenasi');
  await f.evaluate(() => BABASDK.exit());
  await expect(page).toHaveURL(/#oyunlar$/);
});

test('kayıt anahtarları korunur: kafa-topu kaydı SDK kaydıyla yazılır, eski veri silinmez', async ({ page }) => {
  await isolateNetwork(page);
  await page.addInitScript(() => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); localStorage.setItem('bb_best_kafa_topu', '7'); } });
  const { f } = await openWithSdk(page, 'kafa-topu');
  const before = await page.evaluate(() => Object.keys(localStorage).sort());
  await f.evaluate(() => BABASDK._cmd('save'));
  const after = await page.evaluate(() => Object.keys(localStorage).sort());
  for (const k of before) expect(after, 'anahtar kaybolmamalı: ' + k).toContain(k);
});

test('SDK\'sı olmayan oyunda Duraklat düğmesi görünmez', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/#yasam');
  await page.waitForSelector('#view iframe');
  await page.waitForTimeout(2500);
  await expect(page.locator('#view [data-a=pause]')).toBeHidden();
  await expect(page.locator('#view .bb-game-paused')).toBeHidden();
});

test('tek başına açılan oyunda SDK sessizdir', async ({ page }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.goto('/games/kafa-topu/index.html');
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ e: BABASDK.embedded, v: BABASDK.version, p: BABASDK.isPaused() }));
  expect(r).toEqual({ e: false, v: 1, p: false });
  expect(err.pageErrors).toEqual([]);
});
