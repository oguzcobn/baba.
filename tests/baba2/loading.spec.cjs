/* BABA. 2.0 — Aşama 03: modüler yükleme (js/loader.js) testleri. */
const { test, expect } = require('@playwright/test');
const { ownerSession, isolateNetwork, collect, record } = require('./_helpers.cjs');

const localRequests = page => { const list = []; page.on('request', r => { if (r.url().startsWith('http://127.0.0.1')) list.push(new URL(r.url()).pathname); }); return list; };

test('oturumsuz giriş ekranı yalnız kabuğu yükler (≤ 15 yerel istek)', async ({ page }, info) => {
  await isolateNetwork(page);
  const reqs = localRequests(page), c = collect(page);
  await page.goto('/'); await page.waitForLoadState('load'); await page.waitForTimeout(1500);
  const loaded = await page.evaluate(() => BABALoad.loaded());
  record('loading', { project: info.project.name, case: 'lock', requests: reqs.length, list: reqs, loaded });
  await expect(page.locator('body')).toHaveClass(/locked/);
  expect(loaded).toEqual([]);
  expect(reqs.filter(p => /\/js\/cbn\/|\/js\/career|\/js\/msn|\/js\/draft/.test(p))).toEqual([]);
  expect(reqs.length).toBeLessThanOrEqual(15);
  expect(c.pageErrors).toEqual([]);
});

test('oturumsuz #oyunlar yalnız kütüphane paketini yükler', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/#oyunlar'); await page.waitForSelector('.lb-card');
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => BABALoad.loaded())).toEqual(['library']);
});

test('sahip: oyun rotası yalnız kendi paketini yükler; oyundan çıkınca kalan her şey boşta yüklenir', async ({ page }, info) => {
  await ownerSession(page); await isolateNetwork(page);
  const c = collect(page);
  await page.goto('/#career');
  await expect(page.locator('#career-section').first()).toBeVisible({ timeout: 20_000 });
  // Oyun rotasındayken arka planda başka paket yüklenmez (oyunun ana iş parçacığı korunur)
  await page.waitForTimeout(5000);
  const during = await page.evaluate(() => BABALoad.loaded());
  expect(during.filter(n => !['library', 'football'].includes(n))).toEqual([]);
  // Oyundan çıkınca kalan her şey boşta yüklenir
  await page.goto('/#today');
  await expect.poll(() => page.evaluate(() => BABALoad.ALL.every(n => BABALoad.loaded().includes(n))), { timeout: 30_000 }).toBe(true);
  // Eski index.html'deki tüm küreseller yeniden mevcut (modüller arası çağrılar için)
  const globals = await page.evaluate(() => ['Career', 'Draft', 'Scores', 'Msn', 'LifeGame', 'Dost', 'Is', 'Travel', 'Flights', 'Foto', 'TS', 'Lab', 'BABALocalAI', 'Gundem', 'Akis', 'Play', 'FootballHub', 'Match2D', 'CBN', 'BABADaily', 'BABAGroups', 'BABALibrary', 'BABACovers', 'BABAEnhance', 'BABAQuick'].filter(n => typeof window[n] === 'undefined' && !(() => { try { return eval('typeof ' + n) !== 'undefined'; } catch (e) { return false; } })()));
  record('loading', { project: info.project.name, case: 'owner-all', missingGlobals: globals, pageErrors: c.pageErrors });
  expect(globals).toEqual([]);
  expect(c.pageErrors).toEqual([]);
});

test('paket yüklenemezse sayfa boş kalmaz, kullanıcıya hata gösterilir', async ({ page }) => {
  await ownerSession(page); await isolateNetwork(page);
  await page.route(/\/js\/dost\.js/, r => r.abort());
  await page.goto('/#dost');
  await expect(page.locator('#view [role=alert]')).toBeVisible({ timeout: 15_000 });
});

test.describe('service worker ön yüklemesi', () => {
  test.use({ serviceWorkers: 'allow' });
  test('ilk ziyarette oyun/medya önceden indirilmez; açılan oyun önbelleğe girer', async ({ page, request }, info) => {
    test.skip(info.project.name !== 'desktop', 'tek projede yeterli');
    test.setTimeout(180_000);
    await request.get('/__baba2/sw-bump?n=0');
    await isolateNetwork(page);
    await page.goto('/'); await page.evaluate(() => navigator.serviceWorker.ready);
    // etkinleşme sonrası ısınmanın bitmesini bekle (önbellek boyutu sabitlenene kadar)
    let last = -1, now = 0;
    for (let i = 0; i < 60 && last !== now; i++) { last = now; await page.waitForTimeout(1500); now = await page.evaluate(async () => (await (await caches.open((await caches.keys()).find(k => k.startsWith('baba-v')))).keys()).length); }
    const entries = await page.evaluate(async () => (await (await caches.open((await caches.keys()).find(k => k.startsWith('baba-v')))).keys()).map(r => new URL(r.url).pathname));
    const heavy = entries.filter(p => /\/(games|media|roman)\/|\.(glb|hdr|mp4)$/.test(p));
    await page.goto('/games/akvaryum/index.html').catch(() => {});
    await page.goto('/#'); await page.waitForTimeout(500);
    const after = await page.evaluate(async () => (await (await caches.open((await caches.keys()).find(k => k.startsWith('baba-v')))).keys()).map(r => new URL(r.url).pathname));
    record('loading', { case: 'sw-warm', entries: entries.length, heavy });
    expect(heavy).toEqual([]);
    expect(entries.length).toBeLessThanOrEqual(100);
    expect(after.some(p => p.startsWith('/games/akvaryum/'))).toBe(true);
  });
});
