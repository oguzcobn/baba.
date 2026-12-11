/* BEN. — kişisel sayfa (ben/index.html): oda sahnesi, nesne çekmeceleri, dil, mobil gezinme, uygulama bağlantıları. */
'use strict';
const { test, expect } = require('@playwright/test');
const { isolateNetwork, collect, ownerSession } = require('./_helpers.cjs');

// Sayfa şimdilik yalnız sahibe açık: testler sahip oturumuyla çalışır (ziyaretçi davranışı ayrı testte)
test.beforeEach(async ({ page }, info) => { if (!/ziyaretçi/.test(info.title)) await ownerSession(page); });

const KEYS = ['foto', 'oyun', 'is', 'hayal', 'seyahat', 'ts', 'aile', 'egitim', 'dijital', 'uzay', 'iletisim'];

test('tek ekran oda: kaydırma yok; deneyim, dünyam, projeler ve şehirler kartlarda dolu', async ({ page }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.goto('/ben/?3d=0');
  await expect(page.locator('h1.name')).toContainText('Oğuzhan');
  await expect(page.locator('.obj')).toHaveCount(KEYS.length);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2)).toBe(true);
  const open = async sel => { await page.locator(sel).click(); await expect(page.locator('#drawer')).toHaveClass(/open/); };
  const shut = async () => { await page.keyboard.press('Escape'); await expect(page.locator('#drawer')).not.toHaveClass(/open/); };
  await open('#objnav button[data-k="is"]');
  await expect(page.locator('#drawer .tl li')).toHaveCount(7);
  await expect(page.locator('#drawer .tl')).toContainText('Damen Shipyards Antalya'); await shut();
  await open('#whoBtn'); await expect(page.locator('#drawer .world > div')).toHaveCount(8); await shut();
  await open('#objnav button[data-k="dijital"]'); await expect(page.locator('#drawer .proj a')).toHaveCount(5); await shut();
  await open('#objnav button[data-k="seyahat"]'); await expect(page.locator('#drawer .cities span')).toHaveCount(8); await shut();
  expect(err.pageErrors).toEqual([]);
});

test('her nesne kendi çekmecesini açar (nesne düğmeleri); Esc kapatır', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/ben/?3d=0');   // çekmece davranışı; 3B tıklama ayrı testte (yazılımsal WebGL test makinesini yavaşlatıyor)
  for (const k of KEYS) {
    await page.locator(`#objnav button[data-k="${k}"]`).click();
    await expect(page.locator('#drawer')).toHaveClass(/open/);
    await expect(page.locator('#dH')).not.toBeEmpty();
    await page.keyboard.press('Escape');
    await expect(page.locator('#drawer')).not.toHaveClass(/open/);
  }
});

test('2B yedek (?3d=0): çizimdeki nesneler klavyeyle açılır, odak geri döner', async ({ page, isMobile }) => {
  test.skip(isMobile, 'klavye testi masaüstünde');
  await isolateNetwork(page);
  await page.goto('/ben/?3d=0');
  await expect(page.locator('#room2d')).toBeVisible();
  await expect(page.locator('#r3d canvas')).toHaveCount(0);
  await page.locator('.obj[data-k="ts"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#dH')).toHaveText('Trabzonspor');
  await page.locator('#dX').click();
  expect(await page.evaluate(() => document.activeElement.dataset.k)).toBe('ts');
  await page.locator('.obj[data-k="hayal"]').click();
  await expect(page.locator('#drawer')).toHaveClass(/open/);
});

test('3B oda: WebGL varsa sahne yüklenir; nesneye tıklamak yakınlaştırıp kartı açar', async ({ page }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.goto('/ben/');
  await page.locator('.stage').waitFor();   // tek ekran: kaydırma yok
  const has3d = await page.waitForFunction(() => window.__room3d || (document.getElementById('r3d').hidden && window.BEN3D) || null, null, { timeout: 30_000 }).then(() => page.evaluate(() => !!window.__room3d));
  test.skip(!has3d, 'bu tarayıcıda WebGL yok: 2B yedek kullanılıyor (ayrı testte sınanıyor)');
  await expect(page.locator('.stage')).toHaveClass(/is3d/);
  await expect(page.locator('#room2d')).toBeHidden();
  expect((await page.evaluate(() => window.__room3d.keys)).sort()).toEqual([...KEYS].sort());
  await page.waitForTimeout(2000);   // giriş kamera hareketi biter
  for (const [k, title] of [['is', /İşim|My work/], ['ts', /Trabzonspor/], ['uzay', /Uzay|Space/]]) {
    // Fare odayı hafifçe döndürür: fareyi götür, kamera otursun, konumu yeniden ölç ve tıkla
    let pt = await page.evaluate(key => window.__room3d.project(key), k);
    await page.mouse.move(pt.x, pt.y); await page.waitForTimeout(1500);
    pt = await page.evaluate(key => window.__room3d.project(key), k);
    await page.mouse.move(pt.x, pt.y); await page.waitForTimeout(1500);
    pt = await page.evaluate(key => window.__room3d.project(key), k);
    await page.mouse.click(pt.x, pt.y);
    // 3B'de sağ panel açılmaz: kamera nesneye yaklaşır, kart oda içinde açılır
    await expect(page.locator('#r3d .rcard.on h3')).toHaveText(title);
    await expect(page.locator('#drawer')).not.toHaveClass(/open/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#r3d .rcard')).not.toHaveClass(/on/);
    await page.waitForTimeout(1200);
  }
  expect(err.pageErrors).toEqual([]);
});

test('dil düğmesi metinleri İngilizceye çevirir ve BABA. dil ayarını paylaşır', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/ben/');
  await page.locator('.lang button[data-l="en"]').click();
  await expect(page.locator('.says')).toContainText('I design and build.');
  await expect(page.locator('#objnav')).toContainText('My work');
  expect(await page.evaluate(() => localStorage.getItem('baba_lang'))).toBe('en');
  await page.reload();
  await expect(page.locator('[data-t="roomH"]')).toHaveText('Welcome to my room.');
  await page.locator('.lang button[data-l="tr"]').click();
});

test('mobilde (2B yedek) sahne raflara yakınlaşır ve nesne düğmeleri görünür', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'yalnız mobil');
  await isolateNetwork(page);
  await page.goto('/ben/?3d=0');
  expect(await page.locator('#room2d').getAttribute('viewBox')).toBe('430 80 770 560');
  await expect(page.locator('#objnav button')).toHaveCount(KEYS.length);
  const b = await page.locator('#objnav button').first().boundingBox();
  expect(b.height).toBeGreaterThanOrEqual(40);
});

test('gizlilik: eşin ve çocukların adı, iş e-postası sayfada yok; bağlantılar doğru', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/ben/?3d=0');
  const all = async () => page.content();
  for (const s of ['Nicole', 'Lale', 'Ela ', '@damen.com']) expect(await all(), s).not.toContain(s);
  await page.locator('#objnav button[data-k="iletisim"]').click();
  await expect(page.locator('#drawer a[href*="linkedin.com/in/o%C4%9Fuzhan-%C3%A7oban-b4b923259"]')).toBeAttached();
  await expect(page.locator('#drawer a[href="https://www.pexels.com/@oguzcobn/"]')).toBeAttached();
  await page.keyboard.press('Escape'); await page.locator('#whoBtn').click();
  for (const s of ['Nicole', 'Lale', 'Ela ', '@damen.com']) expect(await all(), s).not.toContain(s);
});

test('sahip: üst menü bağlantısı ve ana sayfa kartı görünür', async ({ page, isMobile }) => {
  await isolateNetwork(page);
  await page.goto('/'); await page.waitForSelector('.hub');
  await expect(page.locator('header.nav a[href="ben/"]')).toBeAttached();
  await expect(page.locator('.hub a[href="ben/"]')).toHaveCount(1);
});

test('ziyaretçi: BEN. bağlantısı ve kartı yok, sayfa adresi ana sayfaya döner', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/'); await page.waitForSelector('.hub');
  await expect(page.locator('header.nav a[href="ben/"]')).toBeHidden();
  await expect(page.locator('.hub a[href="ben/"]')).toHaveCount(0);
  await page.goto('/ben/');
  await expect(page).toHaveURL(/\/baba\.?\/?$|127\.0\.0\.1:\d+\/(#.*)?$/);
  await expect(page.locator('h1.name')).toHaveCount(0);
});
