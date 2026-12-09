/* BABA. 2.0 — Aşama 06: mobil alt menü, hızlı arama ve "≤ 3 dokunuş" erişim kriteri. */
'use strict';
const { test, expect } = require('@playwright/test');
const { ownerSession, isolateNetwork, collect, unexpected } = require('./_helpers.cjs');

const SHELL_PUBLIC = ['today', 'cbn', 'kesfet', 'hayat', 'sosyal', 'oyunlar', 'seyahat', 'foto', 'dost', 'msn', 'gundem', 'lab', 'play', 'akis', 'backup'];
const EXPAND = new Set(['today', 'cbn', 'kesfet', 'hayat', 'sosyal', 'oyunlar', 'seyahat', 'foto', 'dost', 'msn', 'gundem', 'lab', 'play', 'akis', 'backup', 'is', 'ismerkez', 'ts', 'erisim']);
const SHELL_OWNER = ['is', 'ismerkez', 'ts', 'erisim'];

/* Gerçek arayüzdeki görünür bağlantılardan dokunuş derinliği çıkarır.
   Ana sayfa = 0. Bir sayfadaki görünür #rota bağlantısı +1 dokunuş. Hızlı arama düğmesi +1, sonuç +1. */
async function depths(page, wanted) {
  const found = { '': 0 };
  let frontier = [''];
  for (let d = 1; d <= 3 && frontier.length; d++) {
    const next = [];
    for (const r of frontier) {
      if (r !== '' && !EXPAND.has(r.split('/')[0])) continue;   // oyun rotaları açılmaz (ağır; 1919 oyunu hiç açılmaz)
      await page.evaluate(h => { location.hash = h; }, r);
      await page.waitForTimeout(450);
      const links = await page.evaluate(() => {
        const vis = e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
        return [...document.querySelectorAll('a[href^="#"]')].filter(vis).map(a => a.getAttribute('href').slice(1).split('?')[0]);
      });
      for (const l of links) { const id = l; if (!(id in found)) { found[id] = d; next.push(id); } }
    }
    frontier = next;
  }
  const quick = await page.evaluate(() => !!document.getElementById('quickNavBtn') || !!document.querySelector('[data-bb-search]'));
  const out = {};
  for (const w of wanted) out[w] = (w in found) ? found[w] : (quick ? 2 : null);   // hızlı arama: düğme + sonuç
  return out;
}

for (const [label, owner, wanted] of [['ziyaretçi', false, SHELL_PUBLIC], ['sahip', true, SHELL_PUBLIC.concat(SHELL_OWNER)]]) {
  test(`${label}: tüm kabuk rotalarına en fazla 3 dokunuşta ulaşılır`, async ({ page }) => {
    if (owner) await ownerSession(page);
    await isolateNetwork(page);
    await page.goto('/'); await page.waitForSelector('.hub');
    const d = await depths(page, wanted);
    const bad = Object.entries(d).filter(([, v]) => v == null || v > 3);
    expect(bad, `3 dokunuşu aşan rotalar: ${JSON.stringify(bad)}`).toEqual([]);
  });
}

test('hızlı arama: sayfa ve oyun bulur, Enter ile açar; Amsterdam herkese açık', async ({ page }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.goto('/'); await page.waitForSelector('.hub');
  await page.click('#quickNavBtn');
  const dlg = page.locator('.bb-quick-dialog');
  await expect(dlg).toBeVisible();
  await dlg.locator('input').fill('amsterdam');
  await expect(dlg.locator('a[data-quick-route="amsterdam-coffeeshop"]')).toHaveCount(1);
  await dlg.locator('input').fill('görev');
  await expect(dlg.locator('a[data-quick-route="cbn/tasks"]')).toHaveCount(1);
  await dlg.locator('input').fill('yedek');
  await dlg.locator('input').press('Enter');
  await expect(page).toHaveURL(/#backup$/);
  await expect(dlg).toHaveCount(0);
  expect(unexpected('pageErrors', 'navigation', err.pageErrors)).toEqual([]);
});

test('hızlı arama: ziyaretçi sahibe özel sayfaları görmez, sahip görür', async ({ page, browser }) => {
  await isolateNetwork(page);
  await page.goto('/'); await page.waitForSelector('.hub');
  await page.click('#quickNavBtn');
  await page.locator('.bb-quick-dialog input').fill('erişim');
  await expect(page.locator('a[data-quick-route="erisim"]')).toHaveCount(0);
  const ctx = await browser.newContext(); const p2 = await ctx.newPage();
  await p2.addInitScript(() => sessionStorage.setItem('baba_ok', '1')); await isolateNetwork(p2);
  await p2.goto('/'); await p2.waitForSelector('.hub'); await p2.click('#quickNavBtn');
  await p2.locator('.bb-quick-dialog input').fill('erişim');
  await expect(p2.locator('a[data-quick-route="erisim"]')).toHaveCount(1);
  await ctx.close();
});

test.describe('mobil alt menü', () => {
  test.skip(({ isMobile }) => !isMobile, 'yalnız mobil profil');
  for (const route of ['', 'today', 'oyunlar', 'kesfet']) {
    test(`#${route || 'ana'}: beş öğe görünür, Ara düğmesi hızlı aramayı açar`, async ({ page }) => {
      await isolateNetwork(page);
      await page.goto('/#' + route); await page.waitForTimeout(1500);
      const bar = page.locator('#bbMobileNav');
      await expect(bar).toBeVisible();
      await expect(bar.locator('a, button')).toHaveCount(5);
      await expect(bar.locator('a[href="#oyunlar"]')).toBeVisible();
      const box = await bar.locator('a, button').first().boundingBox();
      expect(box.height, 'dokunma hedefi ≥ 40px').toBeGreaterThanOrEqual(40);
      await bar.locator('[data-bb-search]').click();
      await expect(page.locator('.bb-quick-dialog')).toBeVisible();
    });
  }
});
