/* BABA. 2.0 — Oyunlar sayfası (Disney+ düzeni): vitrin, şerit ve kapak görselleri tembel iner. */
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
  await page.waitForTimeout(1500);
  return reqs;
}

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
  const covers = reqs.filter(u => /\/img\/library\/(?!hero-)[^/]+-(640|1280|1920|hd-\d+)\.webp|-shot\.jpg/.test(u));
  const cards = await page.locator('.lb-card').count();
  expect(cards).toBeGreaterThanOrEqual(50);
  expect(covers.length, 'tüm kapaklar birden inmemeli').toBeLessThan(cards);
  if (isMobile) expect(covers.filter(u => /-(1920|hd-2560)\.webp/.test(u)), 'mobilde 1920/2560 kapak inmemeli').toEqual([]);
  expect(await page.locator('.lb-card img[loading=lazy]').count()).toBe(cards);
});
