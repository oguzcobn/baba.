/* BEN. — kişisel sayfa (ben/index.html): oda sahnesi, nesne çekmeceleri, dil, mobil gezinme, uygulama bağlantıları. */
'use strict';
const { test, expect } = require('@playwright/test');
const { isolateNetwork, collect } = require('./_helpers.cjs');

const KEYS = ['foto', 'oyun', 'is', 'hayal', 'seyahat', 'ts', 'aile', 'egitim', 'dijital', 'iletisim'];

test('sayfa hatasız açılır; deneyim, dünyam, projeler ve şehirler dolu', async ({ page }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.goto('/ben/');
  await expect(page.locator('h1.name')).toContainText('Oğuzhan');
  await expect(page.locator('.obj')).toHaveCount(KEYS.length);
  await expect(page.locator('#tl li')).toHaveCount(7);
  await expect(page.locator('#tl')).toContainText('Damen Shipyards Antalya');
  await expect(page.locator('#world > div')).toHaveCount(8);
  await expect(page.locator('#proj a')).toHaveCount(5);
  await expect(page.locator('.cities span')).toHaveCount(8);
  expect(err.pageErrors).toEqual([]);
});

test('her nesne kendi çekmecesini açar; Esc kapatır ve odak nesneye döner', async ({ page, isMobile }) => {
  await isolateNetwork(page);
  await page.goto('/ben/');
  for (const k of KEYS) {
    if (isMobile) await page.locator(`#objnav button[data-k="${k}"]`).click();
    else await page.locator(`.obj[data-k="${k}"]`).click();
    await expect(page.locator('#drawer')).toHaveClass(/open/);
    await expect(page.locator('#dH')).not.toBeEmpty();
    await page.keyboard.press('Escape');
    await expect(page.locator('#drawer')).not.toHaveClass(/open/);
  }
  if (!isMobile) {
    await page.locator('.obj[data-k="ts"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#dH')).toHaveText('Trabzonspor');
    await page.locator('#dX').click();
    expect(await page.evaluate(() => document.activeElement.dataset.k)).toBe('ts');
  }
});

test('dil düğmesi metinleri İngilizceye çevirir ve BABA. dil ayarını paylaşır', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/ben/');
  await page.locator('.lang button[data-l="en"]').click();
  await expect(page.locator('.says')).toContainText('I design and build.');
  await expect(page.locator('#tl')).toContainText('Travel & Event Specialist');
  expect(await page.evaluate(() => localStorage.getItem('baba_lang'))).toBe('en');
  await page.reload();
  await expect(page.locator('[data-t="roomH"]')).toHaveText('Welcome to my room.');
  await page.locator('.lang button[data-l="tr"]').click();
});

test('mobilde sahne raflara yakınlaşır ve nesne düğmeleri görünür', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'yalnız mobil');
  await isolateNetwork(page);
  await page.goto('/ben/');
  expect(await page.locator('.stage svg').getAttribute('viewBox')).toBe('430 80 770 560');
  await expect(page.locator('#objnav button')).toHaveCount(KEYS.length);
  const b = await page.locator('#objnav button').first().boundingBox();
  expect(b.height).toBeGreaterThanOrEqual(40);
});

test('gizlilik: eşin ve çocukların adı, iş e-postası sayfada yok; bağlantılar doğru', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/ben/');
  const html = await page.content();
  for (const s of ['Nicole', 'Lale', 'Ela ', '@damen.com']) expect(html, s).not.toContain(s);
  await expect(page.locator('a[href*="linkedin.com/in/o%C4%9Fuzhan-%C3%A7oban-b4b923259"]').first()).toBeAttached();
  await expect(page.locator('a[href="https://www.pexels.com/@oguzcobn/"]').first()).toBeAttached();
});

test('uygulamadan ulaşılır: üst menü ve ana sayfa kartı', async ({ page, isMobile }) => {
  await isolateNetwork(page);
  await page.goto('/');
  await expect(page.locator('header.nav a[href="ben/"]')).toBeAttached();
  await expect(page.locator('a[href="ben/"]', { hasText: /BEN\.|ME\./ }).first()).toBeAttached();
});
