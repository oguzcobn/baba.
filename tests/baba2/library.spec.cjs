/* BABA. 2.0 — Aşama 10 (KI-11): Oyunlar sayfası — video yalnız Wi-Fi/izinle, vitrin ve kapaklar tembel. */
'use strict';
const { test, expect } = require('@playwright/test');
const { isolateNetwork, collect, unexpected } = require('./_helpers.cjs');

/* Ağ türünü taklit eder (Android Chrome navigator.connection.type verir; iOS vermez). */
const fakeConn = (page, conn) => page.addInitScript(c => {
  Object.defineProperty(navigator, 'connection', { configurable: true, get: () => (c ? Object.assign(new EventTarget(), c) : undefined) });
}, conn);

async function openLib(page) {
  const reqs = [];
  page.on('request', r => reqs.push(r.url()));
  await isolateNetwork(page);
  await page.goto('/#oyunlar');
  await page.waitForSelector('.lb-card');
  await page.waitForLoadState('load');
  await page.waitForTimeout(3500);   // video boşta başlatılır (requestIdleCallback ≤ 2,5 sn)
  return reqs;
}
const mp4 = reqs => reqs.filter(u => /\/media\/oyunlar-hero-\d+\.mp4/.test(u));

test.describe('hero videosu', () => {
  test('telefon, bağlantı türü bilinmiyor (iOS gibi): video inmez; ▶ izin verir, hatırlanır', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'yalnız mobil profil');
    await fakeConn(page, null);
    const reqs = await openLib(page);
    expect(mp4(reqs), 'izinsiz video inmemeli').toEqual([]);
    await expect(page.locator('.lb-vid')).not.toHaveAttribute('src', /mp4/);
    await expect(page.locator('.lb-poster')).toBeVisible();
    await expect(page.locator('.lb-vidctl')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.lb-vidctl').click();
    await expect(page.locator('.lb-vid')).toHaveAttribute('src', /media\/oyunlar-hero-1080\.mp4/);
    expect(await page.evaluate(() => localStorage.getItem('baba_lib_video_ok'))).toBe('true');
    // İzin hatırlanır: yeniden açılışta kendiliğinden başlar
    await page.evaluate(() => { location.hash = '#'; }); await page.waitForTimeout(300);
    await page.evaluate(() => { location.hash = '#oyunlar'; });
    await expect(page.locator('.lb-vid')).toHaveAttribute('src', /mp4/, { timeout: 8000 });
  });

  test('telefon, hücresel bağlantı: video inmez', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'yalnız mobil profil');
    await fakeConn(page, { type: 'cellular', effectiveType: '4g', saveData: false });
    expect(mp4(await openLib(page))).toEqual([]);
  });

  test('telefon, Wi-Fi: video sayfa yüklendikten sonra kendiliğinden başlar', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'yalnız mobil profil');
    await fakeConn(page, { type: 'wifi', effectiveType: '4g', saveData: false });
    const reqs = await openLib(page);
    expect(mp4(reqs).length).toBeGreaterThanOrEqual(1);
  });

  test('veri tasarrufu açıkken hiçbir cihazda video inmez', async ({ page }) => {
    await fakeConn(page, { type: 'wifi', effectiveType: '4g', saveData: true });
    expect(mp4(await openLib(page))).toEqual([]);
  });

  test('masaüstü (bağlantı türü yok): video yüklemeden sonra başlar', async ({ page, isMobile }) => {
    test.skip(isMobile, 'yalnız masaüstü');
    const reqs = await openLib(page);
    expect(mp4(reqs).length).toBeGreaterThanOrEqual(1);
  });
});

test('vitrin: yalnız etkin ve sıradaki slayt görseli iner; ilerledikçe sonraki yüklenir', async ({ page }) => {
  const err = collect(page);
  await openLib(page);
  const state = () => page.evaluate(() => [...document.querySelectorAll('.lb-slide img')].map(i => !!i.getAttribute('src')));
  // Vitrin 6,5 sn'de bir kendiliğinden ilerler: yüklü görsel sayısı en fazla "gezilen slaytlar + 1" olmalı
  // Etkin slayt ve yüklü görseller aynı anda okunur (arada vitrin kendiliğinden ilerleyebilir)
  const { k, s0 } = await page.evaluate(() => ({ k: Number(document.querySelector('.lb-slide.on').dataset.k), s0: [...document.querySelectorAll('.lb-slide img')].map(i => !!i.getAttribute('src')) }));
  expect(s0.length).toBeGreaterThan(3);
  expect(s0.filter(Boolean).length, 'yalnız gezilen ve sıradaki slayt görselleri').toBeLessThanOrEqual(k + 2);
  expect(s0.slice(k + 2).some(Boolean), 'ileriki slaytlar inmemeli').toBe(false);
  await page.evaluate(() => document.querySelector('[data-f=next]').click());
  const s1 = await state();
  expect(s1[(k + 1) % s1.length] && s1[(k + 2) % s1.length], 'sonraki iki slayt yüklenmeli').toBe(true);
  expect(unexpected('pageErrors', 'library', err.pageErrors)).toEqual([]);
});

test('kapaklar tembel: ilk açılışta 52 kapağın tamamı inmez; mobilde 640 px sürüm seçilir', async ({ page, isMobile }) => {
  await fakeConn(page, null);
  const reqs = await openLib(page);
  const covers = reqs.filter(u => /\/img\/library\/(?!hero-)[^/]+-(640|1280|1920)\.webp|-shot\.jpg/.test(u));
  const cards = await page.locator('.lb-card').count();
  expect(cards).toBeGreaterThanOrEqual(50);
  expect(covers.length, 'tüm kapaklar birden inmemeli').toBeLessThan(cards);
  if (isMobile) expect(covers.filter(u => /-1920\.webp/.test(u)), 'mobilde 1920 kapak inmemeli').toEqual([]);
  expect(await page.locator('.lb-card img[loading=lazy]').count()).toBe(cards);
});
