/* BABA. 2.0 — Aşama 01: kullanıcı verisi ve oyun kaydı koruma testleri.
   DEĞİŞMEZ KURAL: Mevcut kullanıcı verileri, oyun kayıtları, kariyer ilerlemesi ve CBN IndexedDB silinmez.
   Bu testler sonraki tüm aşamalarda (modüler yükleme, SW, tasarım sistemi…) bekçi olarak çalışır. */
const { test, expect } = require('@playwright/test');
const { ownerSession, isolateNetwork, collect, record } = require('./_helpers.cjs');

const SENTINELS = {
  // gerçek anahtar adları (tools/baba2/inventory.cjs çıktısından) + test anahtarı
  baba2_sentinel: JSON.stringify({ v: 1, note: 'BABA 2.0 veri koruma bekçisi' }),
  bb_best_2048: '4096',
};

async function cbnReady(page) {
  await page.waitForFunction(() => typeof CBN !== 'undefined' && CBN.S && Array.isArray(CBN.S.notes) && CBN.S.settings, null, { timeout: 20_000 });
}
const dumpLocal = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
const cbnNote = page => page.evaluate(async () => { const all = await CBN.idb.all('notes'); return { count: all.length, sentinel: all.find(n => n.id === 'baba2-sentinel') || null, db: CBN.dbName() }; });

test('localStorage + CBN IndexedDB: gezinme, oyun aç/kapat, yeniden yükleme ve kilitleme sonrası korunur', async ({ page }, info) => {
  test.slow();
  await ownerSession(page); await isolateNetwork(page);
  const c = collect(page);
  await page.goto('/#cbn'); await cbnReady(page);

  await page.evaluate(async (S) => {
    for (const [k, v] of Object.entries(S)) localStorage.setItem(k, v);
    const base = CBN.S.notes[0] || {};
    await CBN.idb.put('notes', { ...base, id: 'baba2-sentinel', title: 'BABA2 sentinel', body: '<p>korunmalı</p>', updated: 1, created: 1 });
  }, SENTINELS);
  const beforeLocal = await dumpLocal(page);
  const beforeCbn = await cbnNote(page);
  expect(beforeCbn.sentinel).not.toBeNull();

  // Uygulamanın tamamında dolaş
  for (const r of ['today', 'cbn/notes', 'cbn/tasks', 'oyunlar', 'futbol', 'kesfet', 'hayat', 'sosyal', 'msn', 'dost', 'is', 'ts', 'seyahat', 'foto', 'lab', 'backup', '2048', 'oyunlar', 'sudoku', 'oyunlar', 'mines', '']) {
    await page.goto('/#' + r); await page.waitForTimeout(350);
  }
  await page.reload(); await page.goto('/#cbn'); await cbnReady(page);
  // Kilitle (sahip oturumu kapanır) — veri silinmemeli
  await page.evaluate(() => App.lock());
  await page.waitForTimeout(300);
  const lockedLocal = await dumpLocal(page);
  await page.reload(); await page.goto('/#cbn'); await cbnReady(page);

  const afterLocal = await dumpLocal(page);
  const afterCbn = await cbnNote(page);
  // cbn_owner_pending_v1 / cbn_pending_v1:* geçici yazım günlüğüdür: IndexedDB yazımı bitince bilerek silinir
  const transient = k => k === 'baba_ok' || k === 'cbn_owner_pending_v1' || k.startsWith('cbn_pending_v1:');
  const deleted = Object.keys(beforeLocal).filter(k => !(k in afterLocal) && !transient(k));
  const changedSentinels = Object.keys(SENTINELS).filter(k => afterLocal[k] !== SENTINELS[k]);
  record('data-preservation', { project: info.project.name, keysBefore: Object.keys(beforeLocal).length, keysAfter: Object.keys(afterLocal).length, deleted, changedSentinels, lockedKeys: Object.keys(lockedLocal).length, cbnBefore: beforeCbn.count, cbnAfter: afterCbn.count, cbnDb: afterCbn.db, pageErrors: c.pageErrors });

  expect(deleted, 'hiçbir localStorage anahtarı silinmemeli').toEqual([]);
  expect(changedSentinels, 'bekçi değerleri değişmemeli').toEqual([]);
  expect(afterCbn.sentinel, 'CBN bekçi notu korunmalı').toEqual(beforeCbn.sentinel);
  expect(afterCbn.count, 'CBN not sayısı azalmamalı').toBeGreaterThanOrEqual(beforeCbn.count);
});

test('2048 kaydı: kapat/yeniden aç ve sayfa yenileme sonrası aynı kalır', async ({ page }, info) => {
  await ownerSession(page); await isolateNetwork(page);
  await page.goto('/#2048'); await page.waitForSelector('.g2-t');
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await page.keyboard.press(k); await page.waitForTimeout(160); }
  const read = () => page.evaluate(() => localStorage.getItem('bb_2048_state'));
  const tiles = () => page.$$eval('.g2-t:not([data-gone])', els => els.map(e => e.textContent + '@' + e.style.getPropertyValue('--r') + e.style.getPropertyValue('--c')).sort());
  const s1 = await read(); const t1 = await tiles();
  expect(s1, 'oyun durumu kaydedilmeli').toBeTruthy();
  await page.goto('/#oyunlar'); await page.waitForTimeout(300);
  await page.goto('/#2048'); await page.waitForSelector('.g2-t'); await page.waitForTimeout(300);
  const s2 = await read(); const t2 = await tiles();
  await page.reload(); await page.waitForSelector('.g2-t'); await page.waitForTimeout(300);
  const s3 = await read(); const t3 = await tiles();
  record('saves', { project: info.project.name, game: '2048', sameAfterReopen: s1 === s2, sameAfterReload: s1 === s3, tilesSame: JSON.stringify(t1) === JSON.stringify(t2) && JSON.stringify(t1) === JSON.stringify(t3) });
  expect(s2).toBe(s1); expect(s3).toBe(s1);
  expect(t2).toEqual(t1); expect(t3).toEqual(t1);
});

test.describe('service worker', () => {
  test.use({ serviceWorkers: 'allow' });
  test('SW sürüm güncellemesi önbelleği yeniler, kullanıcı verisine dokunmaz', async ({ page, request }, info) => {
    test.skip(info.project.name !== 'desktop', 'SW güncellemesi tek projede yeterli');
    test.setTimeout(420_000);
    const t0 = Date.now();
    await request.get('/__baba2/sw-bump?n=0');
    await ownerSession(page); await isolateNetwork(page);
    await page.goto('/#cbn'); await cbnReady(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    const cache0 = await page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('baba-v')));
    await page.evaluate(async () => { localStorage.setItem('baba2_sw_sentinel', 'x1'); await CBN.idb.put('notes', { ...(CBN.S.notes[0] || {}), id: 'baba2-sw-sentinel', title: 'SW sentinel' }); });
    const before = await dumpLocal(page);

    await request.get('/__baba2/sw-bump?n=1');
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    // Yeni SW kurulup etkinleşene kadar bekle: yeni önbellek var, eski (baba-vN) silinmiş
    await expect.poll(() => page.evaluate(async () => { const k = await caches.keys(); return k.some(x => x.endsWith('-bump1')) && !k.some(x => /^baba-v\d+$/.test(x)); }), { timeout: 360_000, intervals: [1000] }).toBe(true);
    const updateMs = Date.now() - t0;
    const cache1 = await page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('baba-v')));
    const cached = await page.evaluate(async () => { const c = await caches.open((await caches.keys()).find(k => k.endsWith('-bump1'))); return (await c.keys()).length; });
    // Uygulama controllerchange sonrası kendi yenilemesini yapabilir; gezinmeyi bir kez tekrarla.
    await page.goto('/#cbn').catch(() => {}); await page.waitForTimeout(1500);
    await page.goto('/#cbn', { waitUntil: 'load' }); await cbnReady(page);
    const after = await dumpLocal(page);
    const note = await page.evaluate(async () => !!(await CBN.idb.get('notes', 'baba2-sw-sentinel')));
    await request.get('/__baba2/sw-bump?n=0');
    record('sw', { updateMs, cache0, cache1, cachedEntriesAfterUpdate: cached, deletedKeys: Object.keys(before).filter(k => !(k in after)), cbnNoteKept: note });
    expect(Object.keys(before).filter(k => !(k in after) && k !== 'baba_ok')).toEqual([]);
    expect(note).toBe(true);
    expect(cache1.length).toBe(1);
  });
});
