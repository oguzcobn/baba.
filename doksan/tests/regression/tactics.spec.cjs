// Aşama 05 arayüzü: özel diziliş, hazır taktik, bireysel görev (telefon ekranı).
const { test, expect } = require('@playwright/test'); const { fixture, KEY } = require('../harness.cjs');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/', SHOT = process.env.DOKSAN_SHOTS;
test.use({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const st = (page, f) => page.evaluate(`(${f})(Career.state())`), shot = async (page, n) => { if (SHOT) await page.screenshot({ path: `${SHOT}/${n}.jpg`, type: 'jpeg', quality: 80 }); };
const drag = async (page, i, x, y) => { const s = page.locator(`[data-slot="${i}"]`), P = page.locator('.cr-pitch.editing'); await P.evaluate(e => e.scrollIntoView({ block: 'center' })); const a = await s.boundingBox(), p = await P.boundingBox(), q = await s.evaluate(e => [parseFloat(e.style.left), parseFloat(e.style.top)]); const cx = a.x + a.width / 2, cy = a.y + a.height / 2; await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 5, cy + 5); await page.mouse.move(cx + (x - q[0]) / 100 * p.width, cy + (y - q[1]) / 100 * p.height, { steps: 5 }); await page.mouse.up(); };
test('özel diziliş, hazır taktik ve görev kaydedilir, maça taşınır, eski diziliş geri gelir', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message)); await page.addInitScript(() => sessionStorage.setItem('baba_ok', '1'));
  await page.goto(BASE); await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, fixture('v1-sezon-ortasi')]); await page.goto(BASE + '#career'); await page.reload(); await page.locator('[data-tab=squad]').first().click();
  await expect(page.locator('[data-f]')).toHaveCount(10); const f0 = await st(page, s => s.formation); await page.locator('[data-f="4-3-3"]').click();
  await page.locator('[data-preset=gegen]').click(); expect(await st(page, s => [s.style, s.ti.press, s.ti.line, s.ti.width, s.ti.tempo].join())).toBe('arapas,yuksek,yuksek,dar,hizli'); await expect(page.locator('[data-preset=gegen]')).toHaveAttribute('aria-pressed', 'true'); await shot(page, 'taktik-ust');
  await page.locator('[data-ti="mark:adam"]').click(); expect(await st(page, s => s.ti.mark)).toBe('adam');
  // görev ve rol
  await page.locator('[data-slot="4"]').click(); await page.locator('[data-duty=huc]').click(); await page.locator('[data-role="4"]').selectOption('hucum'); await expect(page.locator('.cr-job')).toContainText('öne çıkar'); expect(await st(page, s => s.duty[4] + s.roles[4])).toBe('huchucum'); await page.locator('.cr-duty').scrollIntoViewIfNeeded(); await shot(page, 'gorev'); await page.locator('[data-slot="4"]').click();
  // özel diziliş
  await page.locator('.cr-seg [data-a=cshape]').click(); await drag(page, 5, 40, 72); expect(await st(page, s => JSON.stringify(s.cf.s[5].slice(0, 1)))).toBe('["OS"]'); // stoperle çakışır: geri döner
  await drag(page, 5, 50, 78); expect(await st(page, s => s.cf.s[5][0])).toBe('ST'); await expect(page.locator('.cr-seg [data-a=cshape]')).toContainText('5-2-3'); await shot(page, 'ozel-dizilis');
  await page.locator('[data-slot="6"]').focus(); const y0 = await st(page, s => s.cf.s[6][2]); await page.keyboard.press('ArrowUp'); expect(await st(page, s => s.cf.s[6][2])).toBe(y0 - 3);
  await page.locator('[data-a=cdone]').click(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  const w = await st(page, s => s.week); await page.evaluate(() => { Career._sim(1); }); expect(await st(page, s => s.week)).toBe(w + 1);
  await page.reload(); await page.locator('[data-tab=squad]').first().click(); expect(await st(page, s => s.cf.on && s.cf.s[5][0])).toBe('ST'); expect(await st(page, s => s.formation)).toBe('4-3-3');
  await page.locator('[data-f="4-3-3"]').click(); expect(await st(page, s => s.cf.on)).toBe(false); expect(errors).toEqual([]);
});
test('maç içinde diziliş ve görev değişir, yalnız o maçta geçerlidir', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message)); await page.addInitScript(() => sessionStorage.setItem('baba_ok', '1'));
  await page.goto(BASE); await page.evaluate(([k, v]) => { localStorage.setItem(k, v); localStorage.setItem('baba_match3d', '0'); }, [KEY, fixture('v1-sezon-ortasi')]); await page.goto(BASE + '#career'); await page.reload();
  const f0 = await st(page, s => s.formation), w = await st(page, s => s.week); await page.locator('[data-a=play],[data-a=live]').first().click(); await page.locator('.cr-pre-go button').last().click(); await page.waitForTimeout(3500); await page.locator('[data-l=shape]').click();
  await expect(page.locator('.crm-shape')).toBeVisible(); await page.locator('.crm-shape [data-lf]', { hasText: '3-5-2' }).click(); await expect(page.locator('.crm-shape h3')).toContainText('3-5-2'); expect(await page.locator('.cr-ljobs>div').count()).toBe(11);
  await page.locator('.crm-shape [data-ld="4:huc"]').click(); await expect(page.locator('.crm-shape [data-ld="4:huc"]')).toHaveAttribute('aria-pressed', 'true'); await shot(page, 'mac-dizilis'); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.locator('.crm-shape [data-crm-x]').last().click(); await expect(page.locator('.cr-shapebtn')).toContainText('3-5-2'); await page.waitForTimeout(1500); await shot(page, 'mac-352');
  await page.locator('[data-l=end],[data-l=skip]').first().click(); await expect.poll(() => st(page, s => s.week), { timeout: 40000 }).toBe(w + 1); expect(await st(page, s => s.formation)).toBe(f0); expect(errors).toEqual([]);
});
