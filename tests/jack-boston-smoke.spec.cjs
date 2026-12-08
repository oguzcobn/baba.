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
    const { checkSave } = await import('./src/systems/savefmt.js?v=74');
    game.save({ chapter: 2, mission: 1 });
    return checkSave(JSON.parse(localStorage.getItem('jack_boston_save_v1')));
  });
  expect(errs).toEqual([]);
});

test('NPC yürüme beklemesi takılırsa zaman aşımıyla çözülür', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const { MissionRunner } = await import('./src/missions/runner.js?v=74');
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
    const { MissionRunner } = await import('./src/missions/runner.js?v=74');
    const R = new MissionRunner(game, { num: 0, missions: [] }); R.active = true;
    let done = false; R.waitUntil(() => false).then(() => done = true);
    for (let i = 0; i < 60 * 120; i++) R.update(1 / 60);
    await null; return !done && R.waiters.length === 1;
  });
  expect(pending).toBe(true);
});

// ---------------- Faz 02: görev ilerlemesi ve kalıcı kayıt
async function startNewGame(page) {
  page.on('dialog', d => d.accept());
  await page.click('#btnStory');
  await page.waitForFunction(() => game.mission?.state === 'running', null, { timeout: 45_000 });
}

test('görevden çık → serbest dolaşım → kayıt → yeniden aç → Devam Et → göreve dön', async ({ page }) => {
  const errors = await open(page);
  await startNewGame(page);
  const left = await page.evaluate(() => {
    const idx = game.mission.idx, ch = game.mission.chapter.num;
    const ok = game.leaveMission();
    return { ok, idx, ch, mission: game.mission, pending: game.suspendedMission && { chapter: game.suspendedMission.chapter, idx: game.suspendedMission.idx } };
  });
  expect(left.ok).toBe(true);
  expect(left.mission).toBe(null);
  expect(left.pending).toEqual({ chapter: left.ch, idx: left.idx });
  // serbest dolaşımda kazanılan para kalıcı olmalı
  const saved = await page.evaluate(async () => {
    game.money += 777; game.save();
    const { checkSave } = await import('./src/systems/savefmt.js?v=74');
    const d = JSON.parse(localStorage.getItem('jack_boston_save_v1'));
    return { d, errs: checkSave(d) };
  });
  expect(saved.errs).toEqual([]);
  expect(saved.d.story.suspendedMission?.start?.world).toBeTruthy();
  expect(saved.d.story.missionIndex).toBe(left.idx);
  const money = saved.d.player.money;

  await page.reload(); await expect(page.locator('#menu')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#btnContinue')).toContainText('serbest dolaşım');
  await page.click('#btnContinue');
  await page.waitForFunction(() => !!game.suspendedMission, null, { timeout: 30_000 });
  const restored = await page.evaluate(() => ({ money: game.money, mission: game.mission, pending: { chapter: game.suspendedMission.chapter, idx: game.suspendedMission.idx } }));
  expect(restored.mission).toBeFalsy();
  expect(restored.money).toBe(money);
  expect(restored.pending).toEqual({ chapter: left.ch, idx: left.idx });

  const resumed = await page.evaluate(() => { const ok = game.resumeSuspendedMission(); return { ok, idx: game.mission?.idx, ch: game.mission?.chapter.num, pending: game.suspendedMission }; });
  expect(resumed.ok).toBe(true);
  expect([resumed.ch, resumed.idx]).toEqual([left.ch, left.idx]);
  expect(resumed.pending).toBe(null);
  await page.waitForFunction(() => game.mission?.state === 'running', null, { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('iptal edilen görevin beklemeleri sonradan tetiklenmez (sızıntı yok)', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const { MissionRunner } = await import('./src/missions/runner.js?v=74');
    const R = new MissionRunner(game, { num: 0, missions: [] }); R.active = true;
    let resolved = false, rejected = false;
    R.waitUntil(() => true).then(() => resolved = true, () => rejected = true);
    R.cancel(); R.update(1 / 60);
    let late = 'none'; await R.waitUntil(() => true).then(() => late = 'resolved', () => late = 'rejected');
    await null; return { resolved, rejected, late, waiters: R.waiters.length };
  });
  expect(r).toEqual({ resolved: false, rejected: true, late: 'rejected', waiters: 0 });
});

test('kayıt yuvaları birbirini etkilemez', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const other = JSON.stringify({ version: 2, savedAt: 5, story: { act: 4, missionIndex: 2, queued: false, choices: {}, extra: {} }, player: { money: 1, owned: {}, ammo: {} }, memories: [] });
    localStorage.setItem('jack_boston_save_v1_s2', other);
    game.save({ chapter: 1, mission: 0 });
    return localStorage.getItem('jack_boston_save_v1_s2') === other;
  });
  expect(r).toBe(true);
  await page.evaluate(() => localStorage.setItem('jack_slot', '2'));
  await page.reload(); await expect(page.locator('#menu')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#btnContinue')).toBeVisible();
  await expect(page.locator('.slot.on')).toContainText('2');
});

test('bozuk ana kayıt yedekten kurtarılır, bozuk veri silinmez', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { game.save({ chapter: 2, mission: 3 }); game.save({ chapter: 2, mission: 3 }); localStorage.setItem('jack_boston_save_v1', '{bozuk'); });
  await page.reload(); await expect(page.locator('#menu')).toBeVisible({ timeout: 60_000 });
  const r = await page.evaluate(() => ({ corrupt: localStorage.getItem('jack_boston_save_v1_corrupt'), cont: document.querySelector('#btnContinue').style.display }));
  expect(r.corrupt).toBe('{bozuk');
  expect(r.cont).toBe('block');
});

// ---------------- Faz 03: render hattı bütçeleri (renderer.info ile ölçülür; GPU'dan bağımsız)
async function startFreeHigh(page) {
  await page.click('#btnFree');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { game.setQualityPref('high'); game.setTime(15); });
}

test('araç ekle/sil döngüsü GPU geometrisi sızdırmaz', async ({ page }) => {
  await open(page); await startFreeHigh(page);
  const r = await page.evaluate(async () => {
    const R = game.renderer, frame = () => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
    game.pop.trafficTarget = 0; game.pop.pedTarget = 0; await frame();
    const g0 = R.info.memory.geometries;
    for (let round = 0; round < 3; round++) {
      const vs = []; for (let i = 0; i < 20; i++) vs.push(game.addVehicle({ kind: ['sedan', 'van', 'sports', 'bus'][i % 4], x: game.player.x + 6 + (i % 5) * 5, z: game.player.z + 8 + Math.floor(i / 5) * 7, a: 0 }));
      await frame(); for (const v of vs) game.removeVehicle(v); await frame();
    }
    return { g0, g1: R.info.memory.geometries };
  });
  console.log('geometri (60 araç ekle/sil):', r);
  expect(r.g1 - r.g0).toBeLessThanOrEqual(8); // eski kod: ~+110
});

test('Oakridge yüksek kalitede kare başına çizim çağrısı bütçe içinde', async ({ page }) => {
  await open(page); await startFreeHigh(page);
  const r = await page.evaluate(async () => {
    const R = game.renderer, pts = Object.values(game.world.L).filter(v => v && Number.isFinite(v.x) && Number.isFinite(v.z)).slice(0, 10);
    let calls = 0, n = 0;
    for (const q of pts) {
      game.player.x = q.x; game.player.z = q.z; game.camT.set(q.x, 0, q.z);
      await new Promise(res => setTimeout(res, 300));
      R.info.autoReset = false; R.info.reset();
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      calls += R.info.render.calls / 2; n++; R.info.autoReset = true;
    }
    return { avgCalls: Math.round(calls / n), quality: game.quality };
  });
  console.log('Oakridge çizim çağrısı/kare:', r);
  expect(r.quality).toBe('high');
  expect(r.avgCalls).toBeLessThan(300); // Faz 03 öncesi ölçüm: ~238 (aynı noktalar), tekerlek birleştirme sonrası daha düşük
});

// ---------------- Faz 04: PBR malzemeler
test('masaüstünde dünya yüzeyleri PBR (Lambert kalmadı)', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => { const t = {}; game.world.group.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) t[m.type] = (t[m.type] || 0) + 1; }); return { pbr: game.pbr, t }; });
  console.log('malzeme türleri:', r);
  expect(r.pbr).toBe(true);
  expect(r.t.MeshLambertMaterial || 0).toBeLessThanOrEqual(5); // birkaç özel nesne (fener, saha) bilinçli olarak kalabilir
});

test('telefonda Orta kalite seçiliyse hafif (Lambert) malzeme korunur', async ({ browser }) => {
  const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('jack_quality', 'medium'));
  await page.goto(BASE + '?dev'); await expect(page.locator('#menu')).toBeVisible({ timeout: 60_000 });
  const r = await page.evaluate(() => { let lam = 0, std = 0; game.world.group.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { if (m.type === 'MeshLambertMaterial') lam++; if (m.type === 'MeshStandardMaterial') std++; } }); return { pbr: game.pbr, lam, std }; });
  expect(r.pbr).toBe(false);
  expect(r.lam).toBeGreaterThan(r.std);
  await ctx.close();
});

// ---------------- Faz 06: oynanış dengesi
test('Vince deposu: düşmanlar dalga hâlinde gelir, can paketi iyileştirir', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { document.querySelector('#menu').style.display = 'none'; game.paused = false; game.ui.skipAll = true; game.startChapter(4, 2); });
  await page.waitForFunction(() => game.mission?.chapter?.num === 4 && game.mission.idx === 2 && game.mission.state === 'running', null, { timeout: 30_000 });
  // depoya ışınlan, araçtan in
  await page.evaluate(() => { if (game.playerCar) game.exitVehicle(); const d = game.world.L.vinceDepot; game.player.x = d.x; game.player.z = d.z + 24; game.camT.set(d.x, 0, d.z + 24); });
  await page.waitForFunction(() => game.mission.spawned.filter(p => p.role === 'gang').length > 0, null, { timeout: 45_000 }); // telefon konuşması + Vince repliği ~22 sn
  const w1 = await page.evaluate(() => game.mission.spawned.filter(p => p.role === 'gang' && !p.dead).length);
  expect(w1).toBe(4); // eskiden 10'u aynı anda
  // can paketi
  const healed = await page.evaluate(async () => { const R = game.mission, k = R.pickups[0]; game.player.hp = 30; game.player.x = k.x; game.player.z = k.z; await new Promise(r => setTimeout(r, 400)); return { hp: game.player.hp, left: R.pickups.length }; });
  expect(healed.hp).toBeGreaterThanOrEqual(79);
  expect(healed.left).toBe(1);
  // dalgaları temizle → toplam 10 düşman, sonra kovalamaca aşaması
  for (let wave = 0; wave < 3; wave++) {
    await page.evaluate(() => { game.player.invuln = true; for (const p of game.mission.spawned) if (p.role === 'gang' && !p.dead) { p.hp = 0; p.dead = true; } });
    await page.waitForTimeout(600);
  }
  const r = await page.evaluate(() => ({ total: game.mission.spawned.filter(p => p.role === 'gang').length, alive: game.mission.spawned.filter(p => p.role === 'gang' && !p.dead).length, obj: game.ui.obj.textContent }));
  expect(r.total).toBe(10); expect(r.alive).toBe(0);
});

// ---------------- Faz 07: sabit adımlı araç fiziği ve gerçekçi sürüş
async function physicsLab(page) {
  await page.evaluate(() => {
    game.paused = true; game.pop.trafficTarget = 0; game.pop.pedTarget = 0;
    for (const v of [...game.vehicles]) game.removeVehicle(v); game.peds.length = 0;
    game.env.surfaceAt = () => 'road'; game.env.heightAt = () => 0; game.world.heightAt = () => 0; game.env.wet = false;
    game.world.statics = { query: (x, z, r, out = []) => { out.length = 0; return out; } };
    window.__car = (kind = 'sedan') => { const v = game.addVehicle({ kind, x: 0, z: 0, a: 0 }); v.driver = { isPlayer: true }; v.fuel = 99; game.vehicles = [v]; game._pacc = 0; return v; };
  });
}
test('araç fiziği kare hızından bağımsız (30/60/144 FPS aynı sonuç)', async ({ page }) => {
  await open(page); await physicsLab(page);
  const r = await page.evaluate(() => [30, 60, 144].map(f => {
    const v = __car(), dt = 1 / f, n = Math.round(6 / dt), turn = Math.round(2 / dt);
    for (let i = 0; i < n; i++) { v.in = { throttle: 1, brake: 0, steer: i >= turn ? 1 : 0, hand: false }; game.advancePhysics(dt); }
    const out = [v.x, v.z, v.a]; game.removeVehicle(v); return out;
  }));
  for (const k of [0, 1, 2]) { expect(Math.abs(r[0][k] - r[1][k])).toBeLessThan(0.02); expect(Math.abs(r[2][k] - r[1][k])).toBeLessThan(0.02); }
});
test('gerçekçi sürüş: yanal ivme ≤2 g, fren 100→0 ≥25 m; arcade eski davranışı korur', async ({ page }) => {
  await open(page); await physicsLab(page);
  const m = await page.evaluate(() => {
    const lat = () => { const v = __car(); v.vz = 25; let mx = 0; for (let i = 0; i < 180; i++) { v.in = { throttle: 0.6, brake: 0, steer: 1, hand: false }; const h0 = Math.atan2(v.vx, v.vz); game.advancePhysics(1 / 60); let dh = Math.atan2(v.vx, v.vz) - h0; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); if (i > 60) mx = Math.max(mx, Math.abs(dh * 60 * Math.hypot(v.vx, v.vz))); } game.removeVehicle(v); return mx / 9.81; };
    const brake = () => { const v = __car(); v.vz = 100 / 3.6; const z0 = v.z; for (let i = 0; i < 1200 && Math.hypot(v.vx, v.vz) > 0.3; i++) { v.in = { throttle: 0, brake: 1, steer: 0, hand: false }; game.advancePhysics(1 / 60); } const d = v.z - z0; game.removeVehicle(v); return d; };
    game.handling = 'realistic'; const real = { lat: lat(), brake: brake() };
    game.handling = 'arcade'; const arc = { lat: lat(), brake: brake() };
    return { real, arc };
  });
  console.log('sürüş ölçümleri:', JSON.stringify(m));
  expect(m.real.lat).toBeLessThanOrEqual(2.0); expect(m.real.lat).toBeGreaterThan(1.5);
  expect(m.real.brake).toBeGreaterThanOrEqual(25);
  expect(m.arc.lat).toBeGreaterThan(3); expect(m.arc.brake).toBeLessThan(20);
});

// ---------------- Adım 1: GTA tarzı aranma (ısı, tanık, görüş hattı)
async function policeLab(page) {
  await page.evaluate(() => {
    game.paused = true; game.pop.trafficTarget = 0; game.pop.pedTarget = 0;
    for (const v of [...game.vehicles]) game.removeVehicle(v); for (const p of [...game.peds]) game.removePed?.(p); game.peds.length = 0;
    game.police.clear(); game.police.enabled = true; game.player.x = 0; game.player.z = 0;
    window.__tick = (sec) => { for (let i = 0; i < Math.round(sec * 30); i++) game.police.clock += 1 / 30, game.police.update(1 / 30); };
    window.__civ = (x, z, role = 'civ') => { const P = game.player.constructor; const q = new P(game, { x, z }); q.role = role; game.peds.push(q); return q; };
  });
}
test('polise 5 yumruk (3 sn) 1 yıldız verir; polis öldürmek 2 yıldız', async ({ page }) => {
  await open(page); await policeLab(page);
  const r = await page.evaluate(() => {
    const P = game.police; for (let i = 0; i < 5; i++) { P.crime('hitCop', 0, 0, {}); P.clock += 0.6; }
    const punches = P.stars; P.clear(); P._last = {};
    P.crime('killCop', 0, 0, {}); const kill = P.stars; return { punches, kill };
  });
  expect(r.punches).toBe(1); // eski sistem: 5
  expect(r.kill).toBe(2);
});
test('tanık yoksa suç yıldız vermez; tanık arar → yıldız; tanık susturulursa ihbar yok', async ({ page }) => {
  await open(page); await policeLab(page);
  const r = await page.evaluate(() => {
    const P = game.police;
    P.crime('murder', 0, 0, {}); const alone = P.stars;
    P._last = {}; const w = __civ(8, 0); P.crime('assault', 0, 0, {}); const pendingNow = P.stars; __tick(8); const afterCall = P.stars;
    P.clear(); P._last = {}; const w2 = __civ(-8, 0); P.crime('assault', 0, 0, {}); w2.dead = true; w.dead = true; __tick(8); const silenced = P.stars;
    return { alone, pendingNow, afterCall, silenced };
  });
  expect(r).toEqual({ alone: 0, pendingNow: 0, afterCall: 1, silenced: 0 });
});
test('görev senaryosu çağrısı (opts yok) eskisi gibi anında işler', async ({ page }) => {
  await open(page); await policeLab(page);
  expect(await page.evaluate(() => { game.police.crime('murder', 0, 0); return game.police.stars; })).toBe(2);
});
test('polis duvarın arkasını görmez (görüş hattı)', async ({ page }) => {
  await open(page); await policeLab(page);
  const r = await page.evaluate(() => {
    const P = game.police; const cop = __civ(10, 0, 'police');
    const open = P.copSees(0, 0, 40);
    const real = game.world.statics; game.world.statics = { raycast: () => 3, query: (x, z, r, o = []) => (o.length = 0, o) };
    const blocked = P.copSees(0, 0, 40); game.world.statics = real; return { open, blocked };
  });
  expect(r).toEqual({ open: true, blocked: false });
});

// ---------------- Adım 2: zıplama
test('zıplama: tepe ~0,8–1,0 m, yere iner; araba kaputunun üstünden geçer; 2 m duvardan geçmez', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    game.paused = true; game.pop.trafficTarget = 0; game.pop.pedTarget = 0; for (const v of [...game.vehicles]) game.removeVehicle(v); game.peds.length = 0;
    game.env.heightAt = () => 0; game.world.heightAt = () => 0;
    const p = game.player; p.x = 0; p.z = 0; p.vx = p.vz = 0; p.air = null;
    const step = (n, fn) => { for (let i = 0; i < n; i++) { fn?.(); p.update(1 / 60, game.env); game.advancePhysics(1 / 60); } };
    // dikey zıplama
    p.jump(); let peak = 0, t = 0; while (p.air && t < 120) { step(1); peak = Math.max(peak, p.y); t++; }
    const stand = { peak, air: t / 60, landed: !p.air };
    // koşarak arabanın üstünden
    const car = game.addVehicle({ kind: 'sedan', x: 0, z: 6, a: Math.PI / 2 }); game.vehicles = [car];
    p.x = 0; p.z = 0; p.a = 0; step(40, () => p.move(0, 1, 7.6, 1 / 60)); p.jump(); step(60, () => p.move(0, 1, 7.6, 1 / 60));
    const overCar = p.z; game.removeVehicle(car);
    // aynı koşu, zıplamadan → arabada durur
    const car2 = game.addVehicle({ kind: 'sedan', x: 0, z: 6, a: Math.PI / 2 }); game.vehicles = [car2];
    p.x = 0; p.z = 0; p.air = null; step(100, () => p.move(0, 1, 7.6, 1 / 60)); const blocked = p.z; game.removeVehicle(car2);
    // bina duvarı (etiketsiz statik) zıplayınca da geçilmez
    const real = game.world.statics; const wall = { type: 'obb', x: 0, z: 6, hx: 4, hz: 0.3, a: 0, tag: 'bld' };
    game.world.statics = { query: (x, z, rr, o = []) => { o.length = 0; o.push(wall); return o; }, raycast: () => 99 };
    p.x = 0; p.z = 0; p.air = null; step(40, () => p.move(0, 1, 7.6, 1 / 60)); p.jump(); step(60, () => p.move(0, 1, 7.6, 1 / 60)); const wallZ = p.z; game.world.statics = real;
    return { stand, overCar, blocked, wallZ };
  });
  console.log('zıplama:', JSON.stringify(r));
  expect(r.stand.landed).toBe(true);
  expect(r.stand.peak).toBeGreaterThan(0.7); expect(r.stand.peak).toBeLessThan(1.1);
  expect(r.overCar).toBeGreaterThan(8);   // arabanın öbür tarafına geçti
  expect(r.blocked).toBeLessThan(5.5);    // zıplamadan araba engeller
  expect(r.wallZ).toBeLessThan(6);        // duvar aşılmaz
});

// ---------------- Adım 3: yaylı süspansiyon
test('süspansiyon: frende gövde öne yatar, salınıp oturur; çarpışmada sarsılır; NaN üretmez', async ({ page }) => {
  await open(page); await physicsLab(page);
  const r = await page.evaluate(() => {
    const v = __car(); v.vz = 60 / 3.6; const trace = [];
    for (let i = 0; i < 60 * 3; i++) { v.in = { throttle: 0, brake: i < 60 ? 1 : 0, steer: 0, hand: false }; game.advancePhysics(1 / 60); trace.push(v.pitch); }
    const dive = Math.max(...trace.slice(0, 60)), afterRelease = trace.slice(60, 120), overshoot = Math.min(...afterRelease), settled = Math.abs(trace[trace.length - 1]);
    v.vz = 0; v.vx = 0; v.impact(v.x + 1, v.z, -1, 0, 8, game.env); let maxRoll = 0; for (let i = 0; i < 30; i++) { v.in = { throttle: 0, brake: 0, steer: 0, hand: false }; game.advancePhysics(1 / 60); maxRoll = Math.max(maxRoll, Math.abs(v.roll)); }
    const nanSafe = v.impact(v.x, v.z, NaN, 0, NaN, game.env) === 0 && Number.isFinite(v.pitch + v.roll + v.heave);
    game.removeVehicle(v); return { dive, overshoot, settled, maxRoll, nanSafe };
  });
  console.log('süspansiyon:', JSON.stringify(r));
  expect(r.dive).toBeGreaterThan(0.03);   // fren: burun dalar (+x dönüşü = ön aşağı)
  expect(r.overshoot).toBeLessThan(0);    // bırakınca geri salınım (yay)
  expect(r.settled).toBeLessThan(0.01);   // 2 sn içinde oturur
  expect(r.maxRoll).toBeGreaterThan(0.03);
  expect(r.nanSafe).toBe(true);
});

// ---------------- Adım 4: yaşayan NPC dünyası
test('tanık telefonla arar (jest + yerinde durur), ceset gören sivil tepki verir, jest kolu gerçekten kaldırır', async ({ page }) => {
  await open(page); await policeLab(page);
  const r = await page.evaluate(() => {
    const P = game.police; const w = __civ(8, 0); w.walk = null; P.crime('assault', 0, 0, {});
    const calling = w.gest === 'call' && w.callT > 3; const x0 = w.x;
    for (let i = 0; i < 20; i++) { game.pop.updateCivilian(w, 1 / 30); w.update(1 / 30, game.env); }
    const armUp = w.arms[0].rotation.x < -2, still = Math.abs(w.x - x0) < 0.05;
    __tick(8); for (let i = 0; i < 300; i++) game.pop.updateCivilian(w, 1 / 30); const ended = !w.gest && !(w.callT > 0);
    // ceset tepkisi
    const body = __civ(30, 0); body.dead = true; const c = __civ(33, 0); c.walk = null; c.state = 'walk';
    for (let i = 0; i < 120 && !c.sawBody; i++) game.pop.updateCivilian(c, 1 / 30);
    return { calling, armUp, still, ended, saw: !!c.sawBody, reacted: c.state === 'flee' || c.state === 'cower' };
  });
  console.log('npc:', JSON.stringify(r));
  expect(r).toEqual({ calling: true, armUp: true, still: true, ended: true, saw: true, reacted: true });
});
test('gündelik jestler (telefon/sigara/saat/bakınma) kol-kafa duruşunu değiştirir ve bitince sıfırlanır', async ({ page }) => {
  await open(page); await policeLab(page);
  const r = await page.evaluate(() => {
    const p = __civ(5, 5); const out = {};
    for (const k of ['phone', 'smoke', 'watch', 'look']) { p.gest = k; for (let i = 0; i < 40; i++) p.update(1 / 30, game.env); out[k] = [p.arms[0].rotation.x, p.arms[1].rotation.x, p.head.rotation.x, p.head.rotation.y].map(n => +n.toFixed(2)); }
    p.gest = null; for (let i = 0; i < 5; i++) p.update(1 / 30, game.env); out.reset = [p.head.rotation.x, p.head.rotation.y];
    return out;
  });
  console.log('jest:', JSON.stringify(r));
  expect(r.phone[2]).toBeGreaterThan(0.3); expect(r.watch[1]).toBeLessThan(-1); expect(Math.abs(r.look[3])).toBeGreaterThan(0.05);
  expect(r.reset).toEqual([0, 0]);
});

// ---------------- Adım 5: çevre zenginliği
test('çevre: her şehirde sokak eşyası/kuş/çöp var, kuşlar yaklaşınca uçar, NaN yok, dünya değişince temizlenir', async ({ page }) => {
  await open(page); 
  const r = await page.evaluate(async () => {
    const out = {};
    for (const w of ['oakridge', 'boston', 'trabzon']) {
      game.loadWorld(w); game.paused = false; await new Promise(res => setTimeout(res, 200));
      const A = game.amb; game.pop.trafficTarget = 0; game.pop.pedTarget = 0;
      const seg = game.world.sidewalkSegs.find(s => !s.cross); game.player.x = seg.ax; game.player.z = seg.az; game.camT.set(seg.ax, 0, seg.az);
      for (let i = 0; i < 90; i++) A.update(1 / 30); // kuşlar konar
      const grounded = A.birds.filter(b => b.st === 'ground').length;
      const b0 = A.birds.find(b => b.st === 'ground'); if (b0) { game.player.x = b0.x + 2; game.player.z = b0.z; for (let i = 0; i < 10; i++) A.update(1 / 30); }
      const flying = A.birds.filter(b => b.st === 'fly').length;
      for (let i = 0; i < 300; i++) A.update(1 / 30);
      const finite = A.birds.every(b => Number.isFinite(b.x + b.y + b.z)) && A.debris.every(d => Number.isFinite(d.x + d.y + d.z));
      out[w] = { props: A.propCount, steam: A.steamSpots.length, grounded, flying, finite, inGroup: game.world.group.children.includes(A.group) };
    }
    return out;
  });
  console.log('çevre:', JSON.stringify(r));
  for (const w of ['oakridge', 'boston', 'trabzon']) { expect(r[w].props).toBeGreaterThan(15); expect(r[w].grounded).toBeGreaterThan(0); expect(r[w].flying).toBeGreaterThan(0); expect(r[w].finite).toBe(true); expect(r[w].inGroup).toBe(true); }
  expect(r.boston.steam).toBeGreaterThan(0); expect(r.oakridge.steam).toBe(0);
});

// ---------------- Faz 08: hasarlı motor sesi
test('hasarlı motor: sağlam araçta ses değişmez; hp<30 teklemeli/dalgalı, NaN üretmez', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const a = game.audio; a.init(); if (!a.ctx) return { skip: true };
    const base = { on: true, speed: 15, maxV: 30, throttle: 1, kind: 'i4', surface: 'road', dt: 1 / 30 }; let healthyMod = 0, brokenMod = 0, miss = 0, bad = 0;
    for (let i = 0; i < 300; i++) { a.engineUpdate({ ...base, hp: 100 }); if (a._dm) healthyMod++; }
    for (let i = 0; i < 300; i++) { a.engineUpdate({ ...base, hp: 20 }); if (a._dm) { brokenMod++; if (a._dm.gain < 0.2) miss++; if (!Number.isFinite(a._dm.gain + a._dm.dop)) bad++; } }
    a.engineUpdate({ ...base, hp: NaN }); const nanOk = a._dm === null; a.engineUpdate({ ...base, hp: 45 }); const mid = a._dm && a._dm.gain > 0.8;
    return { healthyMod, brokenMod, miss, bad, nanOk, mid: !!mid };
  });
  console.log('motor hasarı:', JSON.stringify(r)); if (r.skip) return;
  expect(r.healthyMod).toBe(0); expect(r.brokenMod).toBe(300); expect(r.miss).toBeGreaterThan(5); expect(r.bad).toBe(0); expect(r.nanOk).toBe(true); expect(r.mid).toBe(true);
});

// ---------------- Faz 09: aranma — kılık değiştirme
test('aranma: son görüldüğün araçtan farklı araca binmek/yaya kalmak aramayı 2× hızlı düşürür', async ({ page }) => {
  await open(page); await policeLab(page);
  const r = await page.evaluate(() => {
    const P = game.police, run = (seenCar) => { P.clear(); P.stars = 2; P.heat = 60; P.search = { x: 0, z: 0, r: 30 }; P.lastSeen = { x: 0, z: 0 }; P.seenCar = seenCar; P.disguised = false; P.lostT = 0; game.player.x = 300; game.player.z = 0; game.playerCar = null;
      P.copSees = () => false; if (P.heli) P.heli.sees = false; for (let i = 0; i < 150; i++) { P.clock += 1 / 30; P.update(1 / 30); } return { lost: P.lostT, stars: P.stars }; };
    const same = run(null); const swapped = run({ color: '#f00' });
    return { same, swapped };
  });
  console.log('kılık:', JSON.stringify(r));
  expect(r.same.lost).toBeGreaterThan(3); expect(r.same.lost).toBeLessThan(6);          // 5 sn → ~5
  expect(r.swapped.stars === 0 || r.swapped.lost > r.same.lost * 1.7).toBe(true);  // 5 sn → ~10 (ya da zaten düştü)
});

// ---------------- Faz 10: NPC programı — gece eve dönüş
test('NPC programı: gece yayalar en yakın binaya yürüyüp kapıda bakınıp içeri girer; gündüz girmez', async ({ page }) => {
  await open(page); await policeLab(page);
  const r = await page.evaluate(() => {
    const W = game.world, pop = game.pop; game.pop.pedTarget = 0; game.pop.trafficTarget = 0;
    const seg = W.sidewalkSegs.findIndex((s, i) => !s.cross && W.statics.query(s.bx, s.bz, 28, []).some(o => o.tag === 'bld' && o.type === 'obb'));
    const s = W.sidewalkSegs[seg]; const run = (hour, n) => { game.time = hour; let gone = 0, homing = 0;
      for (let k = 0; k < n; k++) { const c = __civ(s.bx - 0.5, s.bz); c.walk = { seg, dir: 1, off: 0 }; c.state = 'walk'; c.homeTried = false; c.home = null; c.pause = 0;
        let seen = false; for (let i = 0; i < 30 * 45 && game.peds.includes(c); i++) { pop.updateCivilian(c, 1 / 30); c.update(1 / 30, game.env); if (c.home) seen = true; }
        if (seen) homing++; if (!game.peds.includes(c)) gone++; else game.removePed(c); }
      return { gone, homing }; };
    return { night: run(23.5, 30), day: run(14, 30) };
  });
  console.log('eve dönüş:', JSON.stringify(r));
  expect(r.night.homing).toBeGreaterThan(4); expect(r.night.gone).toBe(r.night.homing); expect(r.day.homing).toBe(0);
});
