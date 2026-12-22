const { test, expect } = require('@playwright/test');
const BASE = process.env.BABA_TEST_URL || 'http://127.0.0.1:4173/';
// Güncel arcade kataloğu: gunblood ve wild-ones-world. Flash yönlendirmeli 6 oyun kaldırıldı;
// rotaları kütüphaneye (#oyunlar) yönlenir ve kütüphanede görünmez.
const ids = ['gunblood','wild-ones-world'];
const removed = ['age-of-war','warfare-1917','the-waitress','fancy-pants-3','territory-war','electric-man-2','wild-ones','ates-ve-su'];

test('current imported arcade games appear in the BABA game library; removed ones do not', async ({page}) => {
  await page.addInitScript(() => sessionStorage.setItem('baba_ok','1'));
  await page.goto(BASE + '#oyunlar');
  expect(await page.locator('.lb-card').count()).toBeGreaterThanOrEqual(24);
  for (const id of ids) {
    const card=page.locator('.lb-card[data-id="'+id+'"]');
    await expect(card).toHaveCount(1);
    await expect(card.locator('img')).toHaveAttribute('src','img/library/'+id+'-hd-1600.webp');
    await expect(card).toHaveAttribute('href','#'+id);
    const cover=await card.locator('img').evaluate(async image=>{ image.loading='eager'; await image.decode().catch(()=>{}); return image.naturalWidth; });
    expect(cover,'Broken cover: '+id).toBeGreaterThan(0);
  }
  for (const id of removed) await expect(page.locator('.lb-card[data-id="'+id+'"]')).toHaveCount(0);
});

for (const id of removed) {
  test('removed arcade route returns to the library: '+id, async ({page})=>{
    await page.addInitScript(() => sessionStorage.setItem('baba_ok','1'));
    await page.goto(BASE+'#'+id);
    await expect(page).toHaveURL(/#oyunlar$/);
    await expect(page.locator('#view iframe')).toHaveCount(0);
  });
}

for (const id of ['gunblood','wild-ones-world']) {
  test('new arcade route loads and game is executable: '+id, async ({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1'));
    await page.goto(BASE+'#'+id);
    const frame=page.locator('iframe');
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute('src',new RegExp('games/arcade/'+id+'\\.html'));
    const inner=frame.contentFrame();
    await expect(inner.locator('canvas')).toBeVisible();
    await expect(inner.locator('body')).toBeVisible();
    const start=inner.locator('#btn-start');
    if(await start.count() && await start.isVisible()) await start.click();
    await page.waitForTimeout(250);
    expect(errors).toEqual([]);
  });
}
