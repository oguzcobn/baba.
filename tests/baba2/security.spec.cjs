/* BABA. 2.0 — Aşama 02: güvenlik ve veri izolasyonu testleri. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { test, expect } = require('@playwright/test');
const { ownerSession, isolateNetwork, collect, record } = require('./_helpers.cjs');

const GAMES_SRC = fs.readFileSync(path.resolve(__dirname, '../../js/games.js'), 'utf8');
const cyrb = new Function('return ' + GAMES_SRC.match(/const cyrb = (\(str, seed = 0\) => \{.*?\});/)[1])();
const inviteCode = name => 'B-' + cyrb('baba-davet:' + name.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ')).slice(0, 6).toUpperCase();
const inviteUrl = (name, route = 'today') => `/?davet=${encodeURIComponent(inviteCode(name))}&ad=${encodeURIComponent(name)}#${route}`;

const GUEST_ROUTES = ['', 'today', 'cbn', 'cbn/notes', 'kesfet', 'hayat', 'sosyal', 'oyunlar', 'dost', 'msn', 'skor', 'futbol', 'seyahat', 'foto', 'gundem', 'lab', 'akis', 'backup'];

test('davet bağlantısındaki ad HTML/JS olarak çalıştırılmaz (XSS)', async ({ page }) => {
  await isolateNetwork(page);
  const payload = '<img src=x onerror="window.__xss=1">';   // ≤ 40 karakter (uygulama sınırı)
  const c = collect(page);
  for (const r of GUEST_ROUTES) {
    await page.goto(inviteUrl(payload, r)); await page.waitForTimeout(500);
    const hit = await page.evaluate(() => ({ flag: window.__xss === 1, injected: !!document.querySelector('img[src="x"]') }));
    expect(hit, `#${r} rotasında enjeksiyon`).toEqual({ flag: false, injected: false });
  }
  // Kilitli ekranda ön doldurulan ad/kod alanları da kaçışlı olmalı
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(`/?davet=${encodeURIComponent('"><img src=x onerror=window.__xss=1>')}&ad=${encodeURIComponent(payload)}#`);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__xss === 1 || !!document.querySelector('img[src="x"]'))).toBe(false);
  record('security', { test: 'xss-invite-name', pageErrors: c.pageErrors });
});

test('davetli, sahibin CBN verisini ve sahibe özel rotaları göremez (aynı cihaz)', async ({ browser }) => {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await isolateNetwork(page);
  // 1) Sahip olarak bir not yaz
  await page.addInitScript(() => { if (!sessionStorage.getItem('baba2_guest_phase')) sessionStorage.setItem('baba_ok', '1'); });
  await page.goto('/#cbn');
  await page.waitForFunction(() => typeof CBN !== 'undefined' && CBN.S && Array.isArray(CBN.S.notes));
  await page.evaluate(async () => { await CBN.idb.put('notes', { ...(CBN.S.notes[0] || {}), id: 'owner-secret', title: 'SAHIP-GIZLI-NOT', body: '<p>gizli</p>' }); });
  // 2) Aynı tarayıcıda sahip oturumunu kapat, davetli olarak gir
  await page.evaluate(() => { App.lock(); sessionStorage.setItem('baba2_guest_phase', '1'); sessionStorage.removeItem('baba_ok'); localStorage.removeItem('baba_ok'); });
  await page.goto(inviteUrl('Test Misafir', 'cbn/notes')); await page.waitForTimeout(800);
  await page.waitForFunction(() => typeof CBN !== 'undefined' && CBN.S && Array.isArray(CBN.S.notes));
  const guest = await page.evaluate(() => ({ db: CBN.dbName(), owner: App.isOwner(), seesSecret: document.body.innerText.includes('SAHIP-GIZLI-NOT') || CBN.S.notes.some(n => n.id === 'owner-secret') }));
  const blocked = {};
  for (const r of ['is', 'erisim', 'ts', 'ismerkez']) {
    await page.goto(inviteUrl('Test Misafir', r)); await page.waitForTimeout(400);
    blocked[r] = await page.evaluate(() => !document.querySelector('#isRoot, #tsRoot, .acc-list') && !(document.querySelector('#groupRoot') && location.hash === '#ismerkez' && document.querySelector('#groupRoot').children.length));
  }
  record('security', { test: 'guest-isolation', ...guest, blocked });
  expect(guest.owner).toBe(false);
  expect(guest.db).not.toBe('cbn');
  expect(guest.seesSecret).toBe(false);
  expect(blocked).toEqual({ is: true, erisim: true, ts: true, ismerkez: true });
  await ctx.close();
});

test('sahibe özel oyun (amsterdam-coffeeshop) oturumsuz ziyaretçi ve davetliden gizli', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/#oyunlar'); await page.waitForSelector('.lb-card');
  expect(await page.locator('.lb-card[data-id="amsterdam-coffeeshop"]').count(), 'ziyaretçi kütüphanesinde görünmemeli').toBe(0);
  await page.goto('/#amsterdam-coffeeshop'); await page.waitForTimeout(600);
  expect(await page.locator('#view iframe[src*="amsterdam-coffeeshop"]').count(), 'ziyaretçi doğrudan açamamalı').toBe(0);
  await page.goto(inviteUrl('Test Misafir', 'oyunlar')); await page.waitForSelector('.lb-card');
  expect(await page.locator('.lb-card[data-id="amsterdam-coffeeshop"]').count(), 'davetli kütüphanesinde görünmemeli').toBe(0);
  await page.goto(inviteUrl('Test Misafir', 'amsterdam-coffeeshop')); await page.waitForTimeout(600);
  expect(await page.locator('#view iframe[src*="amsterdam-coffeeshop"]').count(), 'davetli doğrudan açamamalı').toBe(0);
});

test('sahip, sahibe özel oyunu görmeye ve açmaya devam eder', async ({ page }) => {
  await ownerSession(page); await isolateNetwork(page);
  await page.goto('/#oyunlar'); await page.waitForSelector('.lb-card');
  await expect(page.locator('.lb-card[data-id="amsterdam-coffeeshop"]')).toHaveCount(1);
  await page.goto('/#amsterdam-coffeeshop');
  await expect(page.locator('#view iframe[src*="amsterdam-coffeeshop"]')).toHaveCount(1);
});

test.describe('PIN doğrulayıcı', () => {
  test('kaynak kodda hızlı (cyrb53) PIN özeti yok; PBKDF2 doğrulayıcı kullanılıyor', async () => {
    const auth = fs.readFileSync(path.resolve(__dirname, '../../js/auth.js'), 'utf8');
    expect(GAMES_SRC).not.toMatch(/DEFAULT_HASH\s*=\s*'[0-9a-z]+'/);
    expect(GAMES_SRC).not.toMatch(/cyrb\('lale-ela:'/);
    expect(auth).toMatch(/PBKDF2/);
    const v = JSON.parse(auth.match(/const DEFAULT_VERIFIER = (\{[^}]*\})/)[1]);
    expect(v.iter).toBeGreaterThanOrEqual(200000);
    // Saldırgan maliyeti: tek bir tahminin süresi × 10^6 aday
    const t0 = process.hrtime.bigint();
    crypto.pbkdf2Sync('123456', Buffer.from(v.salt, 'hex'), v.iter, 32, 'sha256');
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    record('security', { test: 'pin-cost', iter: v.iter, msPerGuess: Math.round(ms), fullSpaceCpuHours: Math.round(ms * 1e6 / 3.6e6 * 10) / 10 });
  });

  test('yanlış PIN denemeleri kısıtlanır; doğru PIN (cihaza özel) oturumu açar', async ({ page }) => {
    await isolateNetwork(page);
    // Test cihazına bilinen bir PIN tanımla (Şifreyi değiştir özelliğinin yazdığı biçim)
    const salt = crypto.randomBytes(16).toString('hex'), iter = 1000;
    const hash = crypto.pbkdf2Sync('246810', Buffer.from(salt, 'hex'), iter, 32, 'sha256').toString('hex');
    await page.addInitScript(v => { if (!localStorage.getItem('baba_pin_v2')) localStorage.setItem('baba_pin_v2', v); }, JSON.stringify({ v: 2, salt, iter, hash }));
    await page.goto('/#');
    const r = await page.evaluate(async () => {
      const out = [];
      for (let i = 0; i < 5; i++) out.push(await BABAAuth.verifyPin('000000'));
      const locked = BABAAuth.throttle();
      const whileLocked = await BABAAuth.verifyPin('246810');
      return { out, locked, whileLocked };
    });
    expect(r.out.every(x => x.ok === false)).toBe(true);
    expect(r.locked.waitMs).toBeGreaterThan(0);
    expect(r.whileLocked.ok).toBe(false);
    expect(r.whileLocked.reason).toBe('throttled');
    await page.evaluate(() => localStorage.removeItem('baba_pin_throttle'));
    const good = await page.evaluate(() => BABAAuth.verifyPin('246810'));
    expect(good.ok).toBe(true);
  });

  test('eski (cyrb53) cihaz PIN özeti doğru girişte PBKDF2’ye taşınır ve eski özet silinir', async ({ page }) => {
    await isolateNetwork(page);
    const legacy = cyrb('lale-ela:' + '135790');
    await page.addInitScript(h => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('baba_pin6_hash', JSON.stringify(h)); sessionStorage.setItem('seeded', '1'); } }, legacy);
    await page.goto('/#');
    const r = await page.evaluate(async () => {
      const bad = await BABAAuth.verifyPin('111111');
      const ok = await BABAAuth.verifyPin('135790');
      return { bad: bad.ok, ok: ok.ok, legacyLeft: localStorage.getItem('baba_pin6_hash'), v2: JSON.parse(localStorage.getItem('baba_pin_v2') || 'null') };
    });
    expect(r.bad).toBe(false);
    expect(r.ok).toBe(true);
    expect(r.legacyLeft).toBeNull();
    expect(r.v2 && r.v2.v).toBe(2);
    expect(await page.evaluate(() => BABAAuth.verifyPin('135790').then(x => x.ok))).toBe(true);
  });
});

test('sahip erişim sayfası: cihaz PIN’i değişince doğrulayıcı dışa aktarılabilir ve PIN’i içermez', async ({ page }) => {
  await ownerSession(page); await isolateNetwork(page);
  await page.goto('/#erisim');
  await expect(page.locator('[data-a=vexp]')).toBeVisible();
  await expect(page.locator('[data-a=pin2]')).toBeVisible();
  const r = await page.evaluate(async () => {
    const before = BABAAuth.deviceVerifier();
    await BABAAuth.setDevicePin('112233');
    const v = BABAAuth.deviceVerifier();
    return { before, v, json: JSON.stringify(v), ok: (await BABAAuth.verifyPin('112233')).ok, old: (await BABAAuth.verifyPin('000000')).ok };
  });
  expect(r.before).toBeNull();
  expect(r.v.v).toBe(2); expect(r.v.iter).toBeGreaterThanOrEqual(200000);
  expect(r.json).not.toContain('112233');
  expect(r.ok).toBe(true); expect(r.old).toBe(false);
});

test('admin girişi: #admin → PIN → sahibe özel bölümler açılır; admin çıkışı misafire döner', async ({ page }) => {
  await isolateNetwork(page);
  const salt = crypto.randomBytes(16).toString('hex'), iter = 1000;
  const hash = crypto.pbkdf2Sync('975310', Buffer.from(salt, 'hex'), iter, 32, 'sha256').toString('hex');
  await page.addInitScript(v => { if (!localStorage.getItem('baba_pin_v2')) localStorage.setItem('baba_pin_v2', v); }, JSON.stringify({ v: 2, salt, iter, hash }));
  await page.goto('/#admin');
  await expect(page.locator('.bb-pin-ov')).toHaveCount(1);
  for (const d of '975310') await page.keyboard.press(d);
  await expect.poll(() => page.evaluate(() => App.isOwner()), { timeout: 15_000 }).toBe(true);
  await page.goto('/#erisim'); await expect(page.locator('.acc-list, [data-a=vexp]').first()).toBeVisible();
  await page.evaluate(() => App.lock()); await page.waitForTimeout(400);
  expect(await page.evaluate(() => App.isOwner())).toBe(false);
  await page.goto('/#erisim'); await page.waitForTimeout(400);
  expect(await page.locator('[data-a=vexp]').count()).toBe(0);
});
