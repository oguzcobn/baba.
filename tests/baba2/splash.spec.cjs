/* Açılış ekranı (index.html #bbSplash), Bugün kayan bandı ve bölüm iskeleti. */
'use strict';
const { test, expect } = require('@playwright/test');
const { isolateNetwork, collect, unexpected } = require('./_helpers.cjs');

test('açılış ekranı: görünür, tıklamayı engellemez, animasyon sonrası kaybolur', async ({ page }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.goto('/?splash=1#today');
  const sp = page.locator('#bbSplash');
  await expect(sp).toBeVisible();
  await expect(sp).toHaveCSS('pointer-events', 'none');
  await expect(sp.locator('.bs-hi')).toHaveText(/Günaydın|İyi günler|İyi akşamlar|Good (morning|afternoon|evening)/);
  const t0 = Date.now();
  await expect(sp).toHaveCount(0, { timeout: 6000 });
  expect(Date.now() - t0, 'en çok ~3,6 sn + çıkış').toBeLessThan(5500);
  await expect(page.locator('.bb-today')).toBeVisible();
  expect(unexpected('routePageErrors', 'today', err.pageErrors)).toEqual([]);
});

test('açılış ekranı varken üst menü tıklanabilir', async ({ page, isMobile }) => {
  test.skip(isMobile, 'masaüstü üst menüsü');
  await isolateNetwork(page);
  await page.goto('/?splash=1#today');
  await expect(page.locator('#bbSplash')).toBeVisible();
  await page.locator('header.nav a[href="#oyunlar"]').click({ force: false });
  await expect(page).toHaveURL(/#oyunlar$/);
});

test('aynı oturumda ikinci açılışta ve otomasyonda açılış ekranı yok', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/#today');
  await expect(page.locator('#bbSplash')).toHaveCount(0);
  await page.goto('/?splash=1#today'); await expect(page.locator('#bbSplash')).toBeVisible();
  await page.goto('/#today'); await page.waitForSelector('.bb-today');
  expect(await page.evaluate(() => sessionStorage.getItem('baba_splash'))).toBe('1');
  await expect(page.locator('#bbSplash')).toHaveCount(0);
});

test('hareketi azalt açıkken açılış kısa', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' }); const page = await ctx.newPage();
  await isolateNetwork(page);
  await page.goto('/?splash=1#today');
  const t0 = Date.now();
  await expect(page.locator('#bbSplash')).toHaveCount(0, { timeout: 4000 });
  expect(Date.now() - t0).toBeLessThan(3000);
  await ctx.close();
});

for (const width of [1280, 2480]) {
  test(`Bugün kayan bandı ${width} px genişlikte ekranın iki kenarına uzanır, yatay kaydırma yok`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width, height: 1000 } }); const page = await ctx.newPage();
    await isolateNetwork(page);
    await page.goto('/#today'); await page.waitForSelector('.td-ribbon');
    const r = await page.evaluate(() => { const b = document.querySelector('.td-ribbon').getBoundingClientRect(); return { l: b.left, r: b.right, sw: document.scrollingElement.scrollWidth, iw: innerWidth }; });
    expect(r.l).toBeLessThanOrEqual(0);
    expect(r.r).toBeGreaterThanOrEqual(r.iw);
    expect(r.sw, 'yatay kaydırma çubuğu çıkmamalı').toBeLessThanOrEqual(r.iw);
    await ctx.close();
  });
}

test('bölüm yüklenirken yazı değil iskelet görünür; ekran okuyucu metni gizli', async ({ page }) => {
  await isolateNetwork(page);
  let release; const gate = new Promise(r => { release = r; });
  await page.route('**/js/dost*.js*', async r => { await gate; await r.continue(); });
  await page.goto('/#kesfet'); await page.waitForSelector('#view > *');
  await page.evaluate(() => { location.hash = '#dost'; });
  const sk = page.locator('#view .bb-skel');
  await expect(sk).toBeVisible();
  await expect(sk.locator('.bb-sr')).toHaveText(/Yükleniyor|Loading/);
  const box = await sk.locator('.bb-sr').boundingBox();
  expect(box.width).toBeLessThanOrEqual(1);
  release();
  await expect(sk).toHaveCount(0, { timeout: 15000 });
});
