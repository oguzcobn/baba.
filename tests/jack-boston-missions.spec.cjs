// Jack Boston — tüm görevler kayıttan (bölüm, görev) başlatılabiliyor ve 5 sn boyunca hatasız çalışıyor mu?
// "Devam Et" ile görev ortasından açılışın gerçek yolu (startChapter(ch, idx)) kullanılır. ~4 dk sürer.
const { test, expect } = require('@playwright/test');
const BASE = (process.env.BABA_TEST_URL || 'http://127.0.0.1:4173/') + 'games/jack-boston/index.html?dev';
test.setTimeout(12 * 60_000);
test.use({ viewport: { width: 960, height: 540 }, launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

test('her görev kayıttan başlar ve çökmeden çalışır', async ({ page }) => {
  const errors = []; let cur = '';
  page.on('pageerror', e => errors.push(`${cur}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && /step hatası|Beklenmeyen hata|TypeError|ReferenceError/.test(m.text())) errors.push(`${cur}: ${m.text().slice(0, 200)}`); });
  page.on('dialog', d => d.accept());
  await page.goto(BASE); await expect(page.locator('#menu')).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => { document.querySelector('#menu').style.display = 'none'; game.paused = false; game.ui.skipAll = true; game.setQualityPref('low'); });
  const results = [];
  for (let ch = 1; ch <= 10; ch++) for (let idx = 0; idx < 20; idx++) {
    cur = `${ch}.${idx}`;
    const r = await page.evaluate(async ([ch, idx]) => {
      game.mission?.cancel?.(); game.mission = null; game.suspendedMission = null; document.querySelector('#failbox')?.classList.remove('show'); game.paused = false;
      game.money = Math.max(game.money, 3000); game.owned.pistol = true; game.ammo.pistol9mm = 99; game.player.invuln = true;
      game.startChapter(ch, idx);
      let R = null; for (let t = 0; t < 120; t++) { await new Promise(r => setTimeout(r, 100)); const m = game.mission; if (m && m.chapter?.num === ch && !m.cancelled) { R = m; break; } }
      if (!R) return { none: true };
      if (idx >= R.chapter.missions.length) { R.cancel(); return { end: true }; }
      await new Promise(r => setTimeout(r, 5000));
      return { state: R.state, fail: R.failReason || '' };
    }, [ch, idx]);
    if (r.end) break;
    results.push({ id: cur, ...r });
  }
  console.log(results.map(r => `${r.id}:${r.state}${r.fail ? '(' + r.fail + ')' : ''}`).join(' '));
  expect(results.length).toBeGreaterThanOrEqual(45);
  expect(results.filter(r => r.none || /Beklenmeyen/.test(r.fail))).toEqual([]);
  expect(errors).toEqual([]);
});
