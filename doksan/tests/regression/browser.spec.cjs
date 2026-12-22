// Gerçek tarayıcı: IndexedDB, çoklu kariyer, yedek, dışa/içe aktarma, kurtarma, çift yükselme (telefon ekranı).
const { test, expect } = require('@playwright/test');
const { fixture, KEY } = require('../harness.cjs');
const fs = require('node:fs');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/', SHOT = process.env.DOKSAN_SHOTS;
test.use({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
let errors;
test.beforeEach(async ({ page }) => { errors = []; page.on('pageerror', e => errors.push(e.message)); await page.addInitScript(() => sessionStorage.setItem('baba_ok', '1')); });
test.afterEach(() => expect(errors).toEqual([]));
const seed = async (page, raw) => { await page.goto(BASE); await page.evaluate(([k, v]) => { localStorage.setItem(k, v); }, [KEY, raw]); await page.goto(BASE + '#career'); await page.reload(); };
const st = (page, f) => page.evaluate(`(${f})(Career.state())`);
const shot = (page, n) => SHOT && page.screenshot({ path: `${SHOT}/${n}.jpg`, type: 'jpeg', quality: 70, fullPage: false });
const noOverflow = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
const idb = (page, store) => page.evaluate(store => new Promise((res, rej) => { const r = indexedDB.open('doksan'); r.onerror = () => rej(r.error); r.onsuccess = () => { const q = r.result.transaction(store).objectStore(store).getAll(); q.onsuccess = () => { r.result.close(); res(q.result.map(x => ({ sid: x.sid, kind: x.kind, json: x.json }))); }; }; }), store);

test('kritik hata: şampiyon 1461 yeni sezona geçer, uygulama defalarca açılır, 1. Lig’de kalır', async ({ page }) => {
  await seed(page, fixture('v1-sampiyon-sezon-sonu'));
  await expect(page.locator('.cr-league-move')).toContainText('TFF 1. Lig'); await expect(page.locator('.dk-outcome, .cr-card.big').first()).toBeVisible();
  await page.locator('[data-a=newseason]').click(); expect(await st(page, s => s.myLeague)).toBe('TUR_1L');
  for (let i = 0; i < 3; i++) { await page.reload(); await expect(page.locator('.cr-head .eyebrow')).toContainText('TFF 1. Lig'); await page.goto(BASE + '#futbol'); await page.goto(BASE + '#career'); await expect(page.locator('.cr-head .eyebrow')).toContainText('TFF 1. Lig'); }
  await expect.poll(async () => (await idb(page, 'backups')).map(b => b.kind).sort().join()).toBe('pre-migration,season');
  expect((await idb(page, 'backups')).find(b => b.kind === 'pre-migration').json).toBe(fixture('v1-sampiyon-sezon-sonu'));
  await noOverflow(page);
});
test('çift yükselmiş eski kayıt: soru çıkar, düzeltme kalıcıdır', async ({ page }) => {
  await seed(page, fixture('v1-cift-yukselme')); await expect(page.locator('[data-a=fixyes]')).toBeVisible(); expect(await st(page, s => s.myLeague)).toBe('TUR_SL');
  await page.locator('[data-a=fixyes]').scrollIntoViewIfNeeded(); await shot(page, 'cift-yukselme'); await page.locator('[data-a=fixyes]').click(); await expect(page.locator('.cr-head .eyebrow')).toContainText('TFF 1. Lig');
  await page.reload(); await expect(page.locator('.cr-head .eyebrow')).toContainText('TFF 1. Lig'); await expect(page.locator('[data-a=fixyes]')).toHaveCount(0);
});
test('play-off sezon sonunda ekranda; lig sekmesi bölgeleri ve geçen sezon', async ({ page }) => {
  await seed(page, fixture('v1-sezon-ortasi'));
  await page.evaluate(() => { Career._seed(5); const s = Career.state(); Career._sim(s.fix.length - 1 - s.week); let k = 0; s.teams.filter(t => !t.me).forEach(t => { k++; s.table[t.id].pts = k < 3 ? 900 - k : 400 - k; }); s.table[s.teams.find(t => t.me).id].pts = 600; Career._sim(1); });
  await page.goto(BASE + '#futbol'); await page.goto(BASE + '#career');
  const d = page.locator('.dk-outcome details[open]').first(); await expect(d).toContainText('Play-off'); await d.scrollIntoViewIfNeeded(); await shot(page, 'playoff'); await noOverflow(page);
  await page.locator('[data-a=newseason]').click(); await page.locator('[data-tab=league]').first().click(); await expect(page.locator('.cr-table tr.po').first()).toBeAttached(); await shot(page, 'lig'); await expect(page.locator('.cr-body')).toContainText('Geçen sezonun sonuçları'); await noOverflow(page);
});
test('kayıtlar: elle kayıt, dışa/içe aktarma, ikinci kariyer, geçiş, silme ve geri alma', async ({ page }) => {
  await seed(page, fixture('v1-sezon-ortasi')); const openPanel = async () => { await page.locator('[data-tab=club]').first().click(); await page.locator('[data-a=saves]').click(); await expect(page.locator('.dk-savebox .dk-list').first()).toBeVisible(); };
  await openPanel(); await page.locator('[data-k=manual]').click(); await expect(page.locator('.dk-note')).toContainText('yedeklendi'); await shot(page, 'kayitlar');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-k=export]').click()]); const file = await dl.path(); expect(JSON.parse(fs.readFileSync(file, 'utf8')).format).toBe('doksan-kariyer');
  await page.locator('.dk-savebox input[type=file]').setInputFiles({ name: 'bozuk.json', mimeType: 'application/json', buffer: Buffer.from('{"x":') }); await expect(page.locator('.dk-note.bad')).toBeVisible();
  await page.locator('[data-k=fresh]').click(); await expect(page.locator('.cr-start')).toBeVisible(); await expect(page.locator('[data-slot-open]')).toHaveCount(1); await shot(page, 'baslangic');
  await page.locator('.cr-clubsel').selectOption('ts'); await page.locator('[data-s=club]').click(); await expect(page.locator('.cr-head h1')).toHaveText('Trabzonspor');
  await openPanel(); await expect(page.locator('[data-open]')).toHaveCount(1); await page.locator('[data-open]').click(); await expect(page.locator('.cr-head h1')).toHaveText('1461 Trabzon FK'); expect(await st(page, s => s.week)).toBe(12);
  await page.reload(); await expect(page.locator('.cr-head h1')).toHaveText('1461 Trabzon FK');
  await openPanel(); await page.locator('.dk-savebox input[type=file]').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: fs.readFileSync(file) }); await expect(page.locator('.dk-savebox')).toHaveCount(0);
  await expect.poll(async () => (await idb(page, 'saves')).length).toBe(3);
  await page.locator('[data-tab=club]').first().click(); await page.locator('[data-a=reset]').click(); await page.locator('.crm [data-yes]').click(); await expect(page.locator('.cr-start')).toBeVisible();
  expect((await idb(page, 'saves')).length).toBe(2); await page.reload(); await expect(page.locator('.cr-start')).toBeVisible();
  await page.locator('.dk-saves-strip [data-a=saves]').click(); await page.locator('.dk-list li', { hasText: 'Silinen kariyer' }).locator('[data-back]').click(); await page.locator('.crm [data-yes]').click(); await expect(page.locator('.cr-head h1')).toHaveText('1461 Trabzon FK');
});
test('bozuk kayıt: ikinci kopyadan kurtarılır', async ({ page }) => {
  await seed(page, fixture('v1-sezon-ortasi')); await expect(page.locator('.cr-head h1')).toBeVisible(); await expect.poll(async () => (await idb(page, 'saves')).length).toBe(1);
  await page.evaluate(k => localStorage.setItem(k, localStorage.getItem(k).slice(0, 5000)), KEY); await page.reload();
  await expect(page.locator('.dk-recover')).toBeVisible(); await expect(page.locator('[data-rec=use]')).toBeVisible(); await shot(page, 'kurtarma'); await page.locator('[data-rec=use]').click();
  await expect(page.locator('.cr-head h1')).toHaveText('1461 Trabzon FK'); expect(await st(page, s => s.week)).toBe(12); await page.reload(); await expect(page.locator('.cr-head h1')).toHaveText('1461 Trabzon FK');
});
test('depolama dolunca ilerleme ikinci kopyada kalır ve sonraki açılışta geri gelir', async ({ page }) => {
  await seed(page, fixture('v1-sezon-ortasi')); await expect(page.locator('.cr-head h1')).toBeVisible();
  await page.evaluate(k => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (a, v) { if (a === k) throw new DOMException('dolu', 'QuotaExceededError'); return o.call(this, a, v); }; Career._sim(2); }, KEY);
  await expect.poll(async () => JSON.parse((await idb(page, 'saves'))[0].json).week).toBe(14); await page.reload(); await expect.poll(() => st(page, s => s.week)).toBe(14);
});
test('rakip kulüp penceresi, dünya haberleri ve canlı maçta rakip oyun anlayışı', async ({ page }) => {
  await seed(page, fixture('v1-sampiyon-sezon-sonu')); await page.locator('[data-a=newseason]').click();
  await page.locator('[data-tab=league]').first().click(); await expect(page.locator('.dk-world li').first()).toBeVisible(); await page.locator('.dk-world').scrollIntoViewIfNeeded(); await page.waitForTimeout(900); await shot(page, 'v2-dunya'); await noOverflow(page);
  await page.locator('.cr-table.league .dk-clubbtn').first().click(); await expect(page.locator('.dk-club-grid')).toContainText('Teknik direktör'); await expect(page.locator('.dk-club-sq tbody tr').nth(17)).toBeAttached(); await page.waitForTimeout(600); await shot(page, 'v2-kulup'); await noOverflow(page); await page.locator('[data-crm-x]').click();
  await page.locator('[data-tab=transfer]').first().click(); await expect(page.locator('[data-target], [data-buy]').first()).toBeAttached(); await page.waitForTimeout(700); await shot(page, 'v2-transfer');
  await page.locator('[data-tab=center]').first().click(); await page.locator('[data-sp="0"]').click(); await expect(page.locator('.cr-opp')).toContainText('Kulübü incele'); await page.locator('.cr-opp').scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await shot(page, 'v2-rakip');
  await page.locator('[data-a=quick]').click(); expect(await st(page, s => s.week)).toBe(1);
});
test('çevrimdışı: ikinci açılıştan sonra ağ kapalıyken kariyer açılır ve oynanır', async ({ browser }) => {
  const c = await browser.newContext({ serviceWorkers: 'allow' }), p = await c.newPage(); await c.addInitScript(() => sessionStorage.setItem('baba_ok', '1'));
  await p.goto(BASE); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500); await p.goto(BASE + '#career'); await p.reload(); await p.locator('[data-s=club]').click(); await expect(p.locator('.cr-head h1')).toBeVisible(); await p.waitForTimeout(2500);
  await c.setOffline(true); await p.reload(); await expect(p.locator('.cr-head h1')).toBeVisible({ timeout: 20000 }); await p.evaluate(() => Career._sim(1)); expect(await p.evaluate(() => Career.state().week)).toBe(1); await c.close();
});
test('oyuncu kartı: özellikler, kişilik ve veri notu telefonda okunur', async ({ page }) => {
  await seed(page, fixture('v1-sezon-ortasi')); await page.evaluate(() => { Career._sim(3); }); await page.locator('[data-tab=squad]').first().click(); await page.locator('[data-card]').first().click();
  await expect(page.locator('.dk-pfacts')).toContainText('Kişilik'); await page.locator('.dk-attr summary').click(); expect(await page.locator('.dk-attr li').count()).toBeGreaterThanOrEqual(32); await expect(page.locator('.dk-src')).toBeAttached();
  await page.waitForTimeout(500); await page.locator('.dk-pfacts').scrollIntoViewIfNeeded(); await shot(page, 'v3-oyuncu1'); await page.locator('.dk-attr ul').first().scrollIntoViewIfNeeded(); await shot(page, 'v3-oyuncu2'); await noOverflow(page);
});
test('canlı maç: saha açıkken oynanır, ekrandaki skor rapor ve kayıtla aynı', async ({ page }) => {
  test.setTimeout(240000); await seed(page, fixture('v1-sezon-ortasi')); await expect(page.locator('.cr-head h1')).toBeVisible();
  await page.evaluate(() => { const s = Career.state(); s.pending = null; Career._saves().save(s); try { Match3D.pref.set(false); } catch (e) {} }); await page.reload();
  await page.locator('[data-a=live]').click(); const kick = page.locator('.cr-pre [data-kick]'); if (await kick.count()) await kick.click(); await page.locator('.cr-vsi').click({ timeout: 4000 }).catch(() => {});
  await expect(page.locator('.cr-live')).toBeVisible(); await expect(page.locator('.cr-score em')).not.toHaveText("0'", { timeout: 30000 }); await page.waitForTimeout(12000); await shot(page, 'v4-canli');
  for (let i = 0; i < 40 && !(await page.locator('.cr-rep').count()); i++) { if (await page.locator('[data-l=skip]').count()) await page.locator('[data-l=skip]').click({ timeout: 2000 }).catch(() => {}); if (await page.locator('.crm-ht [data-go], .crm-ht .crm-btn').count()) await page.locator('.crm-ht .crm-btn').last().click().catch(() => {}); await page.waitForTimeout(1500); }
  await expect(page.locator('.cr-rep').first()).toBeVisible({ timeout: 60000 }); await page.waitForTimeout(800);
  const L = await page.evaluate(() => { const l = Career.state().matchLog; return { h: l.res.gh, a: l.res.ga, n: l.ev.length, w: Career.state().week }; }); expect(L.n).toBe(L.h + L.a); expect(L.w).toBe(13);
  expect((await page.locator('.cr-score b').innerText()).replace(/\s/g, '')).toBe(`${L.h}–${L.a}`); expect((await page.locator('.cr-rep-head b').innerText()).replace(/\s/g, '')).toBe(`${L.h}–${L.a}`);
  await page.locator('.cr-rep-stats').scrollIntoViewIfNeeded(); await shot(page, 'v4-rapor'); await page.locator('.cr-rep-pl').nth(2).scrollIntoViewIfNeeded(); await shot(page, 'v4-oyuncular');
});
