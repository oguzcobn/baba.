/* BABA. 2.0 — Aşama 07: CBN → Bugün bağlantısı ve çevrimdışı eşitleme kuyruğu. Şema değişmez, kayıt silinmez. */
'use strict';
const { test, expect } = require('@playwright/test');
const { ownerSession, isolateNetwork, collect, unexpected } = require('./_helpers.cjs');

const ready = page => page.waitForFunction(() => typeof CBN !== 'undefined' && CBN.S && CBN.S.settings && CBN.sync, null, { timeout: 20_000 });

test('Bugün: CBN notları, alışkanlıklar ve gelen kutusu görünür; IndexedDB şeması ve kayıtlar korunur', async ({ page }) => {
  const err = collect(page); await ownerSession(page); await isolateNetwork(page);
  await page.goto('/#cbn'); await ready(page);
  const before = await page.evaluate(async () => {
    const t = Date.now(), d = new Date(), day = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    await CBN.idb.put('notes', { id: 'b2-n1', title: 'Bugün test notu', content: '<p>x</p>', text: 'x', folderId: null, createdAt: t, updatedAt: t + 5 });
    await CBN.idb.put('items', { id: 'b2-h1', kind: 'habit', name: 'Test alışkanlığı', freq: 'daily', log: { [day]: true }, createdAt: t, updatedAt: t });
    await CBN.idb.put('tasks', { id: 'b2-t1', title: 'Test gelen kutusu', desc: '', priority: 1, status: 'inbox', start: '', due: '', createdAt: t, updatedAt: t });
    const db = await new Promise(r => { const q = indexedDB.open(CBN.dbName()); q.onsuccess = () => r(q.result); });
    const info = { version: db.version, stores: [...db.objectStoreNames].sort(), notes: (await CBN.idb.all('notes')).length }; db.close(); return info;
  });
  await page.reload(); await page.goto('/#today'); await ready(page);
  await expect(page.locator('.bb-today-cbn')).toBeVisible();
  await expect(page.locator('.bb-today-cbn')).toContainText('Bugün test notu');
  await expect(page.locator('.bb-today-cbn')).toContainText('Test alışkanlığı');
  await expect(page.locator('.bb-today-cbn')).toContainText('1/1');
  await expect(page.locator('.bb-today-shortcuts a[href="#cbn/tasks"]', { hasText: 'Gelen kutusu' })).toBeVisible();
  const after = await page.evaluate(async () => {
    const db = await new Promise(r => { const q = indexedDB.open(CBN.dbName()); q.onsuccess = () => r(q.result); });
    const info = { version: db.version, stores: [...db.objectStoreNames].sort(), notes: (await CBN.idb.all('notes')).length }; db.close(); return info;
  });
  expect(after.version, 'şema sürümü değişmemeli').toBe(before.version);
  expect(after.stores, 'depo listesi değişmemeli').toEqual(before.stores);
  expect(after.notes, 'not sayısı azalmamalı').toBeGreaterThanOrEqual(before.notes);
  expect(unexpected('routePageErrors', 'today', err.pageErrors)).toEqual([]);
});

test('Bugün: boş CBN verisinde bölümler boş durum gösterir, hata yok', async ({ page }) => {
  const err = collect(page); await isolateNetwork(page);
  await page.goto('/#today'); await page.waitForSelector('.bb-today-cbn');
  await expect(page.locator('.bb-today-cbn .hbt-empty').first()).toBeVisible();
  expect(err.pageErrors).toEqual([]);
});

test('eşitleme kuyruğu (çevrimdışı): düzenleme kuyruğa girer, yenilemede korunur, ağ yokken hata vermez', async ({ page }) => {
  const err = collect(page); await ownerSession(page); await isolateNetwork(page);
  await page.goto('/#cbn'); await ready(page); await page.waitForTimeout(1500);   // ilk kurulum ve attach() bitsin
  const p0 = await page.evaluate(() => CBN.sync.pending);
  await page.evaluate(async () => { const t = Date.now(); await CBN.put('notes', { id: 'b2-q1', title: 'kuyruk', content: '', text: '', folderId: null, createdAt: t, updatedAt: t }); await CBN.put('tasks', { id: 'b2-q2', title: 'kuyruk', desc: '', priority: 1, status: 'inbox', start: '', due: '', createdAt: t, updatedAt: t }); });
  const p1 = await page.evaluate(() => CBN.sync.pending);
  expect(p1, 'iki yeni kayıt kuyruğa girmeli').toBeGreaterThanOrEqual(p0 + 2);
  await expect.poll(() => page.evaluate(async () => { const o = await CBN.idb.get('meta', 'outbox'); return !!(o && o.value && o.value['notes|b2-q1'] && o.value['tasks|b2-q2']); }), { timeout: 8000 }).toBe(true);
  await page.reload(); await page.goto('/#cbn'); await ready(page);
  await page.waitForFunction(n => CBN.sync.pending >= n, p1, { timeout: 8000 }).catch(() => {});
  const p2 = await page.evaluate(() => CBN.sync.pending);
  expect(p2, 'kuyruk yenilemeden sonra korunmalı').toBeGreaterThanOrEqual(p1);
  expect(await page.evaluate(() => CBN.S.notes.some(n => n.id === 'b2-q1'))).toBe(true);
  expect(unexpected('routePageErrors', 'cbn', err.pageErrors)).toEqual([]);
});
