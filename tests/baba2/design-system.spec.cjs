/* BABA. 2.0 — Aşama 05: BABA Design System (token'lar + BABAUI diyalogları). */
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { ownerSession, isolateNetwork, collect } = require('./_helpers.cjs');

const GAMES_SRC = fs.readFileSync(path.resolve(__dirname, '../../js/games.js'), 'utf8');
const cyrb = new Function('return ' + GAMES_SRC.match(/const cyrb = (\(str, seed = 0\) => \{.*?\});/)[1])();
const invite = name => 'B-' + cyrb('baba-davet:' + name.trim().toLocaleLowerCase('tr-TR')).slice(0, 6).toUpperCase();

test('token’lar tanımlı; eski adlar token’lara bağlı; tembel yüklenen CSS token’ları çözer', async ({ page }) => {
  await ownerSession(page); await isolateNetwork(page);
  await page.goto('/#msn'); await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    const probe = document.createElement('div'); probe.style.color = 'var(--bb-c-white)'; probe.style.background = 'var(--acc)'; document.body.appendChild(probe);
    const ps = getComputedStyle(probe); const out = { white: ps.color, acc: ps.backgroundColor }; probe.remove();
    return { fg: v('--bb-fg'), accent: v('--bb-accent'), ink: v('--ink'), mute: v('--mute'), radius: v('--r'), bodyColor: getComputedStyle(document.body).color, ...out };
  });
  expect(r.fg).not.toBe('');
  expect(r.accent).not.toBe('');
  expect(r.white).toBe('rgb(255, 255, 255)');
  expect(r.acc).toBe('rgb(255, 77, 0)');
  expect(r.bodyColor).toBe('rgb(17, 17, 17)');
  expect(r.radius).not.toBe('');
});

test.describe('BABAUI diyalogları', () => {
  test.beforeEach(async ({ page }) => {
    await isolateNetwork(page);
    page.on('dialog', d => { throw new Error('Yerleşik tarayıcı diyaloğu açıldı: ' + d.message()); });
    await page.goto('/#oyunlar'); await page.waitForSelector('.lb-card');
  });

  test('confirm: Evet → true, Vazgeç → false, Esc → false; erişilebilir ve odak geri döner', async ({ page }) => {
    await page.evaluate(() => { const b = document.createElement('button'); b.id = 'opener'; b.textContent = 'aç'; document.body.appendChild(b); b.focus(); window.__p = BABAUI.confirm('Silinsin mi?'); });
    const dlg = page.locator('dialog.bb-dlg');
    await expect(dlg).toBeVisible();
    expect(await dlg.evaluate(d => ({ modal: d.matches(':modal'), label: document.getElementById(d.getAttribute('aria-labelledby'))?.textContent }))).toEqual({ modal: true, label: 'Silinsin mi?' });
    await page.getByRole('button', { name: /Evet|Yes/ }).click();
    expect(await page.evaluate(() => window.__p)).toBe(true);
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('opener');
    await page.evaluate(() => { window.__p = BABAUI.confirm('Emin misin?'); });
    await page.getByRole('button', { name: /Vazgeç|Cancel/ }).click();
    expect(await page.evaluate(() => window.__p)).toBe(false);
    await page.evaluate(() => { window.__p = BABAUI.confirm('Emin misin?', { danger: true }); });
    expect(await page.evaluate(() => document.activeElement.textContent)).toMatch(/Vazgeç|Cancel/);   // tehlikelide güvenli varsayılan
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => window.__p)).toBe(false);
    await expect(page.locator('dialog.bb-dlg')).toHaveCount(0);
  });

  test('prompt: yazılan değer döner, Enter onaylar, Esc null döner; alert çözülür', async ({ page }) => {
    await page.evaluate(() => { window.__p = BABAUI.prompt('Grubun adı', 'Eski'); });
    await expect(page.locator('dialog.bb-dlg input')).toBeFocused();
    await page.keyboard.press('Control+A'); await page.keyboard.type('Yeni ad'); await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.__p)).toBe('Yeni ad');
    await page.evaluate(() => { window.__p = BABAUI.prompt('Not'); });
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => window.__p)).toBeNull();
    await page.evaluate(() => { window.__p = BABAUI.alert('Bilgi').then(() => 'ok'); });
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.__p)).toBe('ok');
  });
});

test('gerçek akış: davetli kimliğini kaldırma uygulama içi diyalogla soruluyor', async ({ page }) => {
  await isolateNetwork(page);
  page.on('dialog', d => { throw new Error('Yerleşik tarayıcı diyaloğu açıldı: ' + d.message()); });
  await page.goto(`/?davet=${encodeURIComponent(invite('Test Misafir'))}&ad=${encodeURIComponent('Test Misafir')}#today`);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => App.user().name)).toBe('Test Misafir');
  await page.evaluate(() => { App.lock(); });
  await page.getByRole('button', { name: /Vazgeç|Cancel/ }).click();
  expect(await page.evaluate(() => App.user().name)).toBe('Test Misafir');
  await page.evaluate(() => { App.lock(); });
  await page.getByRole('button', { name: /Evet|Yes/ }).click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => !!localStorage.getItem('baba_guest'))).toBe(false);
});

test('kabuk ve modüller gezilirken hiçbir yerleşik diyalog açılmıyor, sayfa hatası yok', async ({ page }) => {
  await ownerSession(page); await isolateNetwork(page);
  const c = collect(page); let native = 0; page.on('dialog', d => { native++; d.dismiss(); });
  for (const r of ['', 'today', 'cbn', 'msn', 'seyahat', 'is', 'lab', 'hayat-oyunu', 'oyunlar']) { await page.goto('/#' + r); await page.waitForTimeout(400); }
  expect(native).toBe(0);
  expect(c.pageErrors).toEqual([]);
});
