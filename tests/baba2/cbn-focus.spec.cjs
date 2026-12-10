/* CBN · Öncelik (js/cbn/focus.js): anında sıralama, Claude köprüsü (pano + claude.ai), cevabı yapıştırma, öneri uygulama.
   Uygulama Claude'a kendisi istek göndermez; görevler yalnız "Uygula" ile değişir. */
'use strict';
const { test, expect } = require('@playwright/test');
const { isolateNetwork, collect, unexpected } = require('./_helpers.cjs');

const ready = page => page.waitForFunction(() => typeof CBN !== 'undefined' && CBN.S && CBN.S.settings && CBN.focus && CBN.tasks, null, { timeout: 20_000 });

async function seed(page, extraToday = 0) {
  await page.evaluate(async n => {
    const d = new Date(), f = x => [x.getFullYear(), String(x.getMonth() + 1).padStart(2, '0'), String(x.getDate()).padStart(2, '0')].join('-');
    const td = f(d), y = new Date(d); y.setDate(d.getDate() - 2); const old = f(y);
    const t0 = Date.now(), mk = (id, o) => Object.assign(CBN.tasks.blank(), { id, createdAt: t0, updatedAt: t0 }, o);
    const list = [
      mk('f-late', { title: 'Vize mektubunu gönder', due: old, status: 'planned', priority: 1 }),
      mk('f-urgent', { title: 'Bütçe raporu', due: td, status: 'planned', priority: 3 }),
      mk('f-low', { title: 'Masa düzenle', due: td, status: 'planned', priority: 0 }),
      mk('f-wait', { title: 'Otel teyidi', due: td, status: 'waiting', priority: 1 }),
      mk('f-call', { title: 'Tedarikçiyi ara', due: td, status: 'planned', priority: 1 }),
      mk('f-done', { title: 'Bitmiş iş', due: td, status: 'completed', completedAt: t0 })
    ];
    for (let i = 0; i < n; i++) list.push(mk('f-x' + i, { title: 'Ek iş ' + i, due: td, status: 'planned', priority: 0 }));
    for (const t of list) await CBN.put('tasks', t);
  }, extraToday);
}
const snapshot = page => page.evaluate(() => JSON.stringify(CBN.S.tasks.map(t => [t.id, t.due, t.status, t.priority, t.title]).sort()));

test('anında sıralama: gecikmiş ve acil iş önde, tamamlanan yok; görev kayıtları değişmez', async ({ page }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.goto('/#cbn/tasks'); await ready(page); await seed(page);
  const before = await snapshot(page);
  await page.goto('/#cbn/tasks/focus'); await ready(page);
  await expect(page.locator('.fx-src')).toContainText(/Anında sıralama|Instant ranking/);
  const ids = await page.locator('.fx-it').evaluateAll(a => a.map(x => x.dataset.id));
  expect(ids.slice(0, 2).sort()).toEqual(['f-late', 'f-urgent']);
  expect(ids).not.toContain('f-done');
  expect(ids.indexOf('f-wait'), 'bekleyen iş sonda').toBe(ids.length - 1);
  await expect(page.locator('.fx-it[data-id="f-late"] .tk-chip.late')).toBeVisible();
  await expect(page.locator('.fx-it.now')).toHaveCount(3);
  await expect(page.locator('.fx-tips li').first()).toBeVisible();
  expect(await snapshot(page), 'görüntülemek görevleri değiştirmemeli').toBe(before);
  expect(unexpected('routePageErrors', 'cbn/tasks/focus', err.pageErrors)).toEqual([]);
});

test('yoğun gün: "yarına taşı" önerisi yalnız Uygula ile görevleri değiştirir', async ({ page }) => {
  await isolateNetwork(page);
  await page.goto('/#cbn/tasks'); await ready(page); await seed(page, 6);
  await page.goto('/#cbn/tasks/focus'); await ready(page);
  const btn = page.locator('.fx-tips [data-tip]').first();
  await expect(btn).toBeVisible();
  const before = await page.evaluate(() => CBN.S.tasks.filter(t => t.due === CBN.today() && CBN.tasks.isOpen(t)).length);
  await btn.click();
  await expect.poll(() => page.evaluate(() => CBN.S.tasks.filter(t => t.due === CBN.today() && CBN.tasks.isOpen(t)).length)).toBeLessThan(before);
  expect(await page.evaluate(() => CBN.S.tasks.find(t => t.id === 'f-urgent').due), 'acil iş taşınmamalı').toBe(await page.evaluate(() => CBN.today()));
});

test('Claude\'a sor: metin panoya kopyalanır, claude.ai yeni sekmede açılır; uygulama ağ isteği yapmaz', async ({ page, context }) => {
  await isolateNetwork(page);
  const outbound = []; page.on('request', r => { if (/anthropic|claude\.ai/.test(r.url())) outbound.push(r.url()); });
  await page.addInitScript(() => { window.__opened = []; window.open = (u, t, f) => { window.__opened.push(u); return null; }; });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#cbn/tasks'); await ready(page); await seed(page);
  await page.goto('/#cbn/tasks/focus'); await ready(page);
  await page.locator('[data-a=ask]').click();
  await expect(page.locator('.cbn-modal')).toContainText(/panoya kopyalandı|copied/);
  const opened = await page.evaluate(() => window.__opened);
  expect(opened.length).toBe(1);
  expect(opened[0]).toMatch(/^https:\/\/claude\.ai\/new(\?q=)?/);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('T1');
  expect(clip).toContain('"order"');
  expect(clip).toContain('Bütçe raporu');
  expect(clip).not.toContain('Bitmiş iş');
  expect(outbound, 'uygulama Claude\'a kendisi istek göndermemeli').toEqual([]);
});

test('Claude\'un cevabı yapıştırılınca sıralama, notlar ve öneriler gelir; zararlı içerik çalışmaz; ertele Uygula ile işlenir', async ({ page, context }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.addInitScript(() => { window.open = () => null; });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#cbn/tasks'); await ready(page); await seed(page);
  await page.goto('/#cbn/tasks/focus'); await ready(page);
  await page.locator('[data-a=ask]').click(); await page.locator('.cbn-modal .cbn-x').click();
  const map = await page.evaluate(() => CBN.S.settings.focusCodes.map);
  const code = id => Object.keys(map).find(k => map[k] === id);
  const answer = `Değerlendirme: önce bütçe raporu.\n\n\`\`\`json\n${JSON.stringify({
    order: [code('f-urgent'), code('f-call'), code('f-late'), code('f-low'), 'T99'],
    now: [code('f-urgent'), code('f-call')],
    defer: [{ id: code('f-low'), to: '2099-01-02', reason: 'acil değil' }],
    delegate: [{ id: code('f-wait'), reason: 'otel ekibi' }],
    notes: { [code('f-urgent')]: 'Yöneticiye bugün gidecek <img src=x onerror="window.__xss=1">' },
    tips: ['Telefonları tek blokta yap']
  })}\n\`\`\``;
  await page.locator('[data-a=paste]').click();
  await page.locator('.cbn-modal textarea').fill(answer);
  await page.locator('.cbn-modal [data-a=apply]').click();
  await expect(page.locator('.fx-src')).toContainText(/Claude/);
  const ids = await page.locator('.fx-it').evaluateAll(a => a.map(x => x.dataset.id));
  expect(ids.slice(0, 4)).toEqual(['f-urgent', 'f-call', 'f-late', 'f-low']);
  expect(ids, 'Claude\'un görmediği işler sona eklenir').toContain('f-wait');
  await expect(page.locator('.fx-it.now')).toHaveCount(2);
  await expect(page.locator('.fx-it[data-id="f-urgent"] .fx-note')).toContainText('Yöneticiye bugün gidecek');
  expect(await page.evaluate(() => window.__xss || 0), 'notlardaki HTML çalışmamalı').toBe(0);
  await expect(page.locator('.fx-it img')).toHaveCount(0);
  await expect(page.locator('.fx-tips')).toContainText('Telefonları tek blokta yap');
  expect(await page.evaluate(() => CBN.S.tasks.find(t => t.id === 'f-low').due)).toBe(await page.evaluate(() => CBN.today()));
  await page.locator('.fx-tips li', { hasText: 'Masa düzenle' }).locator('[data-tip]').click();
  await expect.poll(() => page.evaluate(() => CBN.S.tasks.find(t => t.id === 'f-low').due)).toBe('2099-01-02');
  // Kalıcı: yeniden yüklemede Claude sıralaması durur; "Anında sıralamaya dön" geri alır
  await page.reload(); await ready(page);
  await expect(page.locator('.fx-src')).toContainText(/Claude/);
  await page.locator('[data-a=local]').click();
  await expect(page.locator('.fx-src')).toContainText(/Anında|Instant/);
  expect(unexpected('routePageErrors', 'cbn/tasks/focus', err.pageErrors)).toEqual([]);
});

test('geçersiz yapıştırma hata gösterir, sıralamayı değiştirmez', async ({ page, context }) => {
  await isolateNetwork(page);
  await page.addInitScript(() => { window.open = () => null; });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#cbn/tasks'); await ready(page); await seed(page);
  await page.goto('/#cbn/tasks/focus'); await ready(page);
  await page.locator('[data-a=ask]').click(); await page.locator('.cbn-modal .cbn-x').click();
  await page.locator('[data-a=paste]').click();
  await page.locator('.cbn-modal textarea').fill('Sadece düz yazı, JSON yok');
  await page.locator('.cbn-modal [data-a=apply]').click();
  await expect(page.locator('.cbn-modal .fx-err')).toBeVisible();
  expect(await page.evaluate(() => CBN.S.settings.focusPlan || null)).toBeNull();
});
