/* BABA. 2.0 — Aşama 01: oyun yaşam döngüsü.
   Katalogdaki her oyun için: aç → (çerçeve/canvas yüklensin) → kapat (#oyunlar'a dön) → yeniden aç.
   Kapatınca sızan iframe ya da çalmaya devam eden medya kalmamalı. */
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { KNOWN, ownerSession, isolateNetwork, collect, unexpected, record } = require('./_helpers.cjs');

/* Katalog: js/games.js içindeki GAMES dizisi (tek doğruluk kaynağı). */
function catalogIds() {
  const src = fs.readFileSync(path.resolve(__dirname, '../../js/games.js'), 'utf8');
  const a = src.indexOf('const GAMES = ['), b = src.indexOf('\n  ];', a);
  return [...src.slice(a, b).matchAll(/\{\s*id:\s*'([a-z0-9-]+)'/g)].map(m => m[1]);
}
const IDS = catalogIds().filter(id => !(KNOWN.skipGames || []).includes(id));

async function openGame(page, id) {
  const t0 = Date.now();
  const slow = (KNOWN.slowGames || []).includes(id);
  await page.goto('/#' + id, { waitUntil: 'load' });
  await page.waitForFunction(() => (document.querySelector('#view')?.querySelectorAll('*').length || 0) > 0, null, { timeout: slow ? 120_000 : 15_000 });
  const frame = page.locator('#view iframe').first();
  let frameUrl = null, frameStatus = null, frameReady = false, hasCanvas = false;
  if (await frame.count()) {
    frameUrl = await frame.getAttribute('src');
    const handle = await frame.elementHandle();
    const f = await handle.contentFrame();
    if (f) {
      try { await f.waitForLoadState('load', { timeout: slow ? 240_000 : 30_000 }); frameReady = true; } catch (_) {}
      try { hasCanvas = await f.evaluate(() => !!document.querySelector('canvas')); } catch (_) {}
    }
  } else {
    hasCanvas = await page.evaluate(() => !!document.querySelector('#view canvas'));
    frameReady = true;
  }
  await page.waitForTimeout(1500);   // oyunun ilk karelerini ve gecikmeli hatalarını yakala
  return { ms: Date.now() - t0, frameUrl, frameReady, hasCanvas };
}

test('katalog: kütüphane kartları GAMES dizisiyle eşleşir', async ({ page }, info) => {
  await ownerSession(page); await isolateNetwork(page);
  await page.goto('/#oyunlar'); await page.waitForSelector('.lb-card');
  const shown = await page.$$eval('.lb-card[data-id]', els => els.map(e => e.dataset.id));
  record('catalog', { project: info.project.name, static: IDS.length, shown: shown.length, missingInLibrary: IDS.filter(i => !shown.includes(i)), extraInLibrary: shown.filter(i => !IDS.includes(i)) });
  expect(shown.filter(i => !catalogIds().includes(i)), 'kütüphanede GAMES dışı kart').toEqual([]);
});

for (const id of IDS) {
  test(`oyun ${id}: aç, kapat, yeniden aç`, async ({ page }, info) => {
    if ((KNOWN.slowGames || []).includes(id)) test.setTimeout(600_000); else test.slow();
    await ownerSession(page); await isolateNetwork(page);
    const c = collect(page);
    const first = await openGame(page, id);
    const redirected = !page.url().endsWith('#' + id);

    await page.goto('/#oyunlar', { waitUntil: 'load' });
    await page.waitForTimeout(400);
    const afterClose = await page.evaluate(() => ({
      iframes: document.querySelectorAll('#view iframe').length,
      playRoute: document.body.classList.contains('baba-play-route'),
      playingMedia: [...document.querySelectorAll('audio,video')].filter(m => !m.paused && !m.classList.contains('lb-vid')).length,
    }));

    const second = await openGame(page, id);
    const row = { project: info.project.name, id, redirected, open: first, reopen: second, afterClose, ...c };
    record('games', row);

    expect(unexpected('gamePageErrors', id, c.pageErrors), 'beklenmeyen sayfa hatası').toEqual([]);
    expect(unexpected('gameBadResponses', id, [...c.badResponses, ...c.failedRequests]), 'beklenmeyen yerel istek hatası').toEqual([]);
    expect(afterClose.iframes, 'kapatınca oyun çerçevesi kalmamalı').toBe(0);
    expect(afterClose.playRoute, 'kapatınca oyun düzeni kalkmalı').toBe(false);
    expect(afterClose.playingMedia, 'kapatınca medya susmalı').toBe(0);
    if (!redirected) { expect(first.frameReady).toBe(true); expect(second.frameReady).toBe(true); }
  });
}
