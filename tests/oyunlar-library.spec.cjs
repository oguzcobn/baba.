const { test, expect } = require('@playwright/test');
const BASE = process.env.BABA_TEST_URL || 'http://127.0.0.1:4173/';
// Katalog js/games.js içindeki GAMES dizisinden okunur (sabit liste eskiyordu: 54 → 52).
const IDS=(()=>{const s=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../js/games.js'),'utf8');const a=s.indexOf('const GAMES = ['),b=s.indexOf('\n  ];',a);return [...s.slice(a,b).matchAll(/\{\s*id:\s*'([a-z0-9-]+)'/g)].map(m=>m[1]);})();
for (const vp of [{width:1440,height:900},{width:390,height:844}]) test.describe(`Oyun kütüphanesi ${vp.width}`, () => {
  test.use({viewport:vp});
  test('vitrin, şeritler, kapaklar, filtre, arama ve en çok oynanan', async ({page}) => {
    const errs=[]; page.on('pageerror',e=>errs.push(e.message));
    await page.addInitScript(() => sessionStorage.setItem('baba_ok','1'));
    await page.goto(BASE+'#oyunlar');
    await expect(page.locator('.lb-hero')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/lib-mode/);
    // Disney+ düzeni: vitrin, kategori karoları ve içeriğe göre şeritler
    await expect(page.locator('.lb-slide.on .lb-btn.pri')).toBeVisible();
    expect(await page.locator('.lb-brand-tile').count()).toBeGreaterThanOrEqual(6);
    for (const id of ['frontline','ay1','kokturk']) await expect(page.locator(`#lbRow-new .lb-tile[data-id="${id}"]`)).toHaveCount(1);
    await expect(page.locator('.lb-card')).toHaveCount(IDS.length);
    for (const id of IDS) await expect(page.locator(`[data-game-cover="${id}"] img`)).toHaveAttribute('src',id==='career' ? 'img/library/doksan.webp' : new RegExp(`^img/library/${id}-(shot\\.jpg|1280\\.(svg|webp))$`));
    const broken = await page.evaluate(async()=>{const imgs=[...document.querySelectorAll('.lb-card img')];await Promise.all(imgs.map(i=>{i.loading='eager';return i.decode().catch(()=>{});}));return imgs.filter(i=>!i.naturalWidth).map(i=>i.src);});
    expect(broken).toEqual([]);
    await expect(page.locator('.lb-card[data-cat="web"]:not(.lb-hide)')).toHaveCount(0);
    await expect(page.locator('.lb-slide a[href="#age-of-war"]')).toHaveCount(0);
    await page.locator('.lb-filters button[data-cat="puz"]').click();
    await expect(page.locator('.lb-card:not(.lb-hide)')).toHaveCount(3);
    await expect(page.locator('.lb-count b')).toHaveText('3');
    await page.locator('.lb-filters button[data-cat="all"]').click();
    await page.locator('.lb-search input').fill('tersane');
    await expect(page.locator('.lb-card:not(.lb-hide)')).toHaveCount(1);
    await page.locator('.lb-search input').fill('');
    // Vitrin kendi zamanlayıcısıyla da ilerlediği için "Sonraki" tıklaması aynı görevde ölçülür.
    const step = await page.evaluate(()=>{const k=()=>Number(document.querySelector('.lb-slide.on').dataset.k),n=document.querySelectorAll('.lb-slide').length,b=k();document.querySelector('[data-f=next]').click();return {b,a:k(),n};});
    expect(step.a).toBe((step.b+1)%step.n);
    const ov = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    expect(ov).toBeLessThanOrEqual(1);
    await page.goto(BASE+'#sudoku');
    await expect.poll(()=>page.evaluate(()=>localStorage.getItem('baba_last_game')||'')).toContain('sudoku');
    await page.goto(BASE+'#oyunlar');
    await expect(page.locator('.lb-continue-row .lb-tile[data-id="sudoku"]')).toHaveCount(1);
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('baba_game_plays')||'{}').sudoku||0)).toBe(1);
    // En çok oynanan oyun vitrinin ilk slaydıdır
    await expect(page.locator('.lb-slide[data-k="0"]')).toHaveAttribute('data-id','sudoku');
    await expect(page.locator('.lb-slide[data-k="0"] .lb-btn.pri')).toHaveAttribute('href','#sudoku');
    await page.goto(BASE+'#today');
    await expect(page.locator('body')).not.toHaveClass(/lib-mode/);
    expect(errs).toEqual([]);
  });
});


test('Removed imports are absent from the public catalogue', async ({page}) => {
  await page.goto(BASE+'#oyunlar');
  for (const id of ["offroad","velocity-rush","threejs-fish-tank","empires-of-the-ages","nordschleife-racer","ai-town"]) await expect(page.locator('.lb-card[data-id="'+id+'"]')).toHaveCount(0);
});
