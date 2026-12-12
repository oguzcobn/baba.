/* BABA. 2.0 — Aşama 01: uygulama kabuğu rotaları ve erişim katmanları.
   Her rota için: sayfa hatası yok, yerel 4xx/5xx yok, #view boş değil, yatay taşma yok.
   Dış ağ engellidir; uygulamanın çevrimdışı/API'siz davranışı da ölçülür. */
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { KNOWN, ownerSession, isolateNetwork, collect, unexpected, record } = require('./_helpers.cjs');

/* Davet kodunu js/games.js içindeki herkese açık algoritmayla üretir (SEC-02'nin kanıtı). */
function inviteFromSource(name) {
  const src = fs.readFileSync(path.resolve(__dirname, '../../js/games.js'), 'utf8');
  const cyrb = new Function('return ' + src.match(/const cyrb = (\(str, seed = 0\) => \{.*?\});/)[1])();
  return 'B-' + cyrb('baba-davet:' + name.trim().toLocaleLowerCase('tr-TR')).slice(0, 6).toUpperCase();
}

const SHELL_ROUTES = ['', 'today', 'cbn', 'cbn/notes', 'cbn/tasks', 'cbn/calendar', 'cbn/money', 'cbn/settings', 'kesfet', 'hayat', 'sosyal', 'ismerkez', 'oyunlar', 'ts', 'is', 'dost', 'msn', 'skor', 'seyahat', 'gezilerim', 'foto', 'gundem', 'lab', 'play', 'akis', 'backup', 'erisim', 'futbol'];
const PAGES = ['zen/', 'roman/kitaplik.html'];

for (const r of SHELL_ROUTES) {
  test(`rota #${r || '(ana)'} sahip olarak açılır`, async ({ page }, info) => {
    await ownerSession(page); await isolateNetwork(page);
    const c = collect(page);
    const t0 = Date.now();
    await page.goto('/#' + r, { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const ms = Date.now() - t0;
    const state = await page.evaluate(() => ({
      textLen: (document.querySelector('#view')?.innerText || '').trim().length,
      nodes: document.querySelector('#view')?.querySelectorAll('*').length || 0,
      locked: document.body.classList.contains('locked'),
      overflowX: document.documentElement.scrollWidth - innerWidth,
      hash: location.hash,
    }));
    record('routes', { project: info.project.name, route: r, ms, ...state, ...c });
    expect(state.locked, 'sahip oturumu kilit ekranına düşmemeli').toBe(false);
    expect(state.nodes, '#view içerik üretmeli').toBeGreaterThan(0);
    expect(unexpected('routePageErrors', r, c.pageErrors), 'beklenmeyen sayfa hatası').toEqual([]);
    expect(unexpected('routeBadResponses', r, [...c.badResponses, ...c.failedRequests]), 'beklenmeyen yerel istek hatası').toEqual([]);
    if (!(KNOWN.routeOverflow || []).includes(r)) expect(state.overflowX, 'yatay taşma').toBeLessThanOrEqual(2);
  });
}

for (const p of PAGES) {
  test(`sayfa ${p} açılır`, async ({ page }, info) => {
    await ownerSession(page); await isolateNetwork(page);
    const c = collect(page);
    const res = await page.goto('/' + p, { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    record('routes', { project: info.project.name, route: p, status: res.status(), ...c });
    expect(res.status()).toBe(200);
    expect(unexpected('routePageErrors', p, c.pageErrors)).toEqual([]);
    expect(unexpected('routeBadResponses', p, [...c.badResponses, ...c.failedRequests])).toEqual([]);
  });
}

test.describe('erişim katmanları (mevcut davranışın kaydı)', () => {
  test('ziyaretçi PIN’siz girer; sahibe özel rotalar açılmaz', async ({ page }) => {
    await isolateNetwork(page);
    await page.goto('/#');
    await page.locator('[data-a=guest]').click();
    await expect(page.locator('body')).not.toHaveClass(/locked/);
    for (const r of ['', 'today', 'cbn', 'kesfet', 'dost', 'msn', 'seyahat', 'foto']) {
      await page.goto('/#' + r); await page.waitForTimeout(400);
      await expect(page.locator('body'), `#${r} kilitli olmamalı`).not.toHaveClass(/locked/);
      expect(await page.locator('.bb-pin-ov').count(), `#${r} PIN istememeli`).toBe(0);
    }
    for (const r of ['is', 'erisim', 'ts', 'ismerkez']) {
      await page.goto('/#' + r); await page.waitForTimeout(400);
      const html = await page.locator('#view').innerHTML();
      expect(html.includes('isRoot') || html.includes('tsRoot') || html.includes('acc-list'), `ziyaretçi #${r} görmemeli`).toBe(false);
    }
    expect(await page.evaluate(() => App.isOwner())).toBe(false);
  });
  test('gizli #admin adresi PIN ekranını açar; adres temizlenir', async ({ page }) => {
    await isolateNetwork(page);
    await page.goto('/#admin'); await page.waitForTimeout(500);
    await expect(page.locator('.bb-pin-ov')).toHaveCount(1);
    expect(page.url()).not.toContain('#admin');
  });
  test('davetli yalnız sahip rotalarını (is, erisim, ts) göremez', async ({ page }) => {
    await isolateNetwork(page);
    // Davet kodu istemci kodundan türetilir; burada uygulamanın kendi fonksiyonu yerine geçerli bir
    // bağlantı üretmek için davet ekranını sahip olarak kullanmıyoruz: kod, kaynakta herkese açık
    // algoritmayla hesaplanabiliyor (KNOWN-ISSUES SEC-02). Test bunu kayıt altına alır.
    const code = inviteFromSource('Test Davetli');
    await page.goto(`/?davet=${encodeURIComponent(code)}&ad=${encodeURIComponent('Test Davetli')}#today`);
    await page.waitForTimeout(600);
    const forged = await page.evaluate(() => !document.body.classList.contains('locked'));
    record('access', { forgedInviteAccepted: forged });
    for (const r of ['is', 'erisim', 'ts']) {
      await page.goto(`/?davet=${encodeURIComponent(code)}&ad=${encodeURIComponent('Test Davetli')}#${r}`); await page.waitForTimeout(400);
      const html = await page.locator('#view').innerHTML();
      expect(html.includes('isRoot') || html.includes('tsRoot') || html.includes('acc-list'), `davetli #${r} görmemeli`).toBe(false);
    }
  });
});

test('Trabzonspor arşivi dış ağ olmadan da gezilir', async ({ page }) => {
  await ownerSession(page);
  await isolateNetwork(page);
  await page.goto('/#ts');
  const book = page.locator('#tsRoot .ts-book');
  await expect(book.locator('h1')).toHaveText('TRABZONSPOR.');
  await expect.poll(() => book.locator('.tb-cover img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await expect(book.locator('details')).toHaveCount(7);
  await book.locator('details summary').nth(1).click();
  await expect(book.locator('details').nth(1)).toHaveAttribute('open', '');
  await book.locator('.tb-controls button').last().click();
  await expect(book.locator('.tb-game')).toContainText('Lyon');
  await book.locator('.tb-controls button').first().click();
  await expect(book.locator('.tb-game')).toContainText('Liverpool');
  await expect(book.locator('.tb-now')).toContainText('34 puan');
});
