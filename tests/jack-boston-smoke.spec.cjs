// Jack Boston — tarayıcı smoke testleri: açılış, yeni oyun izolasyonu, kayıt hatası bildirimi,
// geliştirici araçlarının üretimde gizliliği, görev beklemesi zaman aşımı.
// Çalıştır: python3 -m http.server 4173 --bind 127.0.0.1 &  npx playwright test tests/jack-boston-smoke.spec.cjs
const { test, expect } = require('@playwright/test');
const BASE = (process.env.BABA_TEST_URL || 'http://127.0.0.1:4173/') + 'games/jack-boston/index.html';
const SAVE_KEY = 'jack_boston_save_v1';

test.setTimeout(90_000);
test.use({ viewport: { width: 1280, height: 720 }, launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

const oldSave = { version: 2, savedAt: 1, world: 'boston',
  story: { act: 3, missionIndex: 4, queued: false, choices: { vinceFate: 'kill', tommyRevenge: 'yes', oakridgeNightRace: 'won' }, extra: { doneMissions: ['x'] } },
  player: { money: 9999, peaceRep: 3, streetRep: 99, hasSimenaPhoto: true, owned: { fists: true, pistol: true, shotgun: true }, ammo: { pistol9mm: 200 } },
  memories: ['eski anı'] };

async function open(page, query = '?dev', setup = null) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  if (setup) await page.addInitScript(setup);
  await page.goto(BASE + query);
  await expect(page.locator('#menu')).toBeVisible({ timeout: 60_000 });
  return errors;
}

test('oyun hatasız açılır ve ana menü görünür', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('#btnStory')).toBeVisible();
  expect(await page.evaluate(() => !!window.game?.renderer)).toBe(true);
  expect(errors).toEqual([]);
});

test('üretimde (?dev yok) geliştirici araçları ve global game yok', async ({ page }) => {
  const errors = await open(page, '');
  expect(await page.evaluate(() => window.game?.renderer)).toBeUndefined(); // #game div'i window.game adıyla görünür; oyun nesnesi olmamalı
  await expect(page.locator('#btnFree')).toBeHidden();
  await expect(page.locator('#menu button', { hasText: 'BÖLÜM 3 — BOSTON' })).toBeHidden();
  await expect(page.locator('#menu button', { hasText: 'SERBEST MOD — TRABZON' })).toBeHidden();
  expect(errors).toEqual([]);
});

test('yeni oyun önceki kayıttan seçim/itibar/silah/para taşımaz', async ({ page }) => {
  const errors = await open(page);
  page.on('dialog', d => d.accept()); // "yeni oyun mevcut kaydı siler" onayı
  await page.evaluate(([k, s]) => { localStorage.setItem(k, JSON.stringify(s)); }, [SAVE_KEY, oldSave]);
  await page.reload(); await expect(page.locator('#menu')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#btnContinue')).toBeVisible();
  const before = await page.evaluate(() => ({ money: game.money, owned: { ...game.owned }, ammo: { ...game.ammo } }));
  await page.click('#btnStory');
  await page.waitForFunction(() => game.mission && game.story.chapter === 1, null, { timeout: 30_000 });
  const s = await page.evaluate(() => ({ choices: game.story.choices, peace: game.story.peaceRep, street: game.story.streetRep, photo: game.story.hasSimenaPhoto, mem: game.story.memories, money: game.money, owned: { ...game.owned }, ammo: { ...game.ammo } }));
  expect(s.choices).toEqual({ oakridgeNightRace: null, tommyRevenge: null, vinceFate: null });
  expect([s.peace, s.street, s.photo]).toEqual([50, 10, false]);
  expect(s.mem).toEqual([]);
  expect(s.money).toBe(before.money); expect(s.owned).toEqual(before.owned); expect(s.ammo).toEqual(before.ammo);
  // yeni oyunun ilk kaydı da temiz olmalı
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  expect(saved.story.act).toBe(1); expect(saved.story.choices.vinceFate).toBe(null); expect(saved.player.peaceRep).toBe(50);
  expect(errors).toEqual([]);
});

test('kayıt yazılamazsa oyuncu uyarılır ve durum işaretlenir (sessiz hata yok)', async ({ page }) => {
  const errors = await open(page);
  const r = await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); };
    let ok; try { ok = game.save({ chapter: 1, mission: 0 }); } finally { Storage.prototype.setItem = orig; }
    return { ok, last: game.lastSave, toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ') };
  });
  expect(r.ok).toBe(false);
  expect(r.last.ok).toBe(false);
  expect(r.toast).toContain('kaydedilemedi');
  const ok2 = await page.evaluate(() => game.save({ chapter: 1, mission: 0 }));
  expect(ok2).toBe(true);
  expect(errors).toEqual([]);
});

test('game.save çıktısı şemaya uygun (checkSave temiz)', async ({ page }) => {
  await open(page);
  const errs = await page.evaluate(async () => {
    const { checkSave } = await import('./src/systems/savefmt.js?v=65');
    game.save({ chapter: 2, mission: 1 });
    return checkSave(JSON.parse(localStorage.getItem('jack_boston_save_v1')));
  });
  expect(errs).toEqual([]);
});

test('NPC yürüme beklemesi takılırsa zaman aşımıyla çözülür', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const { MissionRunner } = await import('./src/missions/runner.js?v=65');
    const R = new MissionRunner(game, { num: 0, missions: [] }); R.active = true;
    const p = { x: 0, z: 0, dead: false, move() { } }; // hiç hareket edemeyen NPC
    let result = 'bekliyor'; R.walkTo(p, 10, 0, 2).then(v => result = v);
    for (let i = 0; i < 60 * 30 && result === 'bekliyor'; i++) { R.update(1 / 60); await null; }
    return { result, x: p.x, z: p.z };
  });
  expect(r.result).toBe('timeout');
  expect([r.x, r.z]).toEqual([10, 0]);
});

test('oyuncu beklemeleri (zaman aşımı verilmemiş) kendiliğinden çözülmez', async ({ page }) => {
  await open(page);
  const pending = await page.evaluate(async () => {
    const { MissionRunner } = await import('./src/missions/runner.js?v=65');
    const R = new MissionRunner(game, { num: 0, missions: [] }); R.active = true;
    let done = false; R.waitUntil(() => false).then(() => done = true);
    for (let i = 0; i < 60 * 120; i++) R.update(1 / 60);
    await null; return !done && R.waiters.length === 1;
  });
  expect(pending).toBe(true);
});
