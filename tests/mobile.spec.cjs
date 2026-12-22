const { test, expect, devices } = require('@playwright/test');
const BASE=process.env.BABA_TEST_URL||'http://127.0.0.1:4173/';
for(const [name,device] of [['iPhone 13',devices['iPhone 13']],['Pixel 7',devices['Pixel 7']],['iPad Mini',devices['iPad Mini']],['Desktop Chrome',{viewport:{width:1440,height:900}}]]){
 test.describe(name,()=>{
  const {defaultBrowserType, browserName, ...emulation}=device;
  test.use({...emulation});
  test.beforeEach(async({page})=>{
   await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1'));
  });
  test('loads navigation, opens four pages, and has no horizontal overflow',async({page})=>{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(BASE,{waitUntil:'domcontentloaded'});
   for(const id of ['gundem','lab','play','akis']){
    await page.goto(BASE+'#'+id,{waitUntil:'domcontentloaded'});
    await expect(page.locator('.bb-feature.bb-'+id)).toBeVisible({timeout:15000});
    await expect(page.locator('.bb-feature.bb-'+id+' .display')).toBeVisible();
    const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));
    expect(dimensions.scroll,'overflow on '+id+': '+JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.width+3);
   }
   expect(errors,'JavaScript page errors').toEqual([]);
  });
  test('quick navigation and page share control work',async({page})=>{
   await page.goto(BASE+'#play');
   await expect(page.locator('.bb-play')).toBeVisible();
   await page.keyboard.press('Control+k');
   await expect(page.locator('.bb-quick-dialog')).toBeVisible();
   await page.locator('.bb-quick-dialog input').fill('LAB');
   await expect(page.locator('.bb-quick-results a[href="#lab"]')).toBeVisible();
   await page.keyboard.press('Enter');
   await expect(page.locator('.bb-lab')).toBeVisible();
   await expect(page.locator('#babaSharedActions .baba-shared-trigger')).toBeVisible();
  });
  test('PLAY saves and filters a local item',async({page})=>{
   await page.goto(BASE+'#play');
   await expect(page.locator('#playForm')).toBeVisible();
   await page.locator('#playForm [name=title]').fill('Mobil test içeriği');
   await page.locator('#playForm button[type=submit]').click();
   await expect(page.locator('.bb-feed-post').filter({hasText:'Mobil test içeriği'})).toBeVisible();
  });
  test('AKIŞ saves a local post',async({page})=>{
   await page.goto(BASE+'#akis');
   await expect(page.locator('#akisForm')).toBeVisible();
   await page.locator('#akisForm [name=text]').fill('Mobil test paylaşımı');
   await page.locator('#akisForm button[type=submit]').click();
   await expect(page.locator('.bb-feed-post').filter({hasText:'Mobil test paylaşımı'})).toBeVisible();
  });
 });
}

test.describe('BABA. new daily experience',()=>{
 test.use({viewport:{width:390,height:844}});
 test.beforeEach(async({page})=>await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
 test('TODAY and mobile nav appear without overflow',async({page})=>{
  await page.goto(BASE+'#today');
  await expect(page.locator('.bb-today h1')).toBeVisible();
  await expect(page.locator('#bbMobileNav')).toBeVisible();
  await expect(page.locator('#bbMobileNav a[href="#oyunlar"]')).toBeVisible();
  await expect(page.locator('#bbMobileNav [data-bb-search]')).toBeVisible();
  await expect(page.locator('.bb-today a[href="#backup"]').first()).toBeVisible();   // Aşama 06: Yedek alt menüden Bugün kısayoluna ve hızlı aramaya taşındı
  const d=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);
  expect(d[0]).toBeLessThanOrEqual(d[1]+3);
 });
 test('BACKUP export and safe import UI',async({page})=>{
  await page.goto(BASE+'#backup');
  await expect(page.locator('#bbExport')).toBeVisible();
  await expect(page.locator('#bbImport')).toBeAttached();
 });
 test('shared actions menu replaces repeated buttons',async({page})=>{
  await page.goto(BASE+'#lab');
  await expect(page.locator('.bb-lab')).toBeVisible();
  await page.locator('.baba-shared-trigger').click();
  await expect(page.locator('.baba-shared-menu button')).toHaveCount(2);
  await expect(page.locator('.bb-lab .baba-actions')).toHaveCount(0);
 });
});

test.describe('Consolidated category navigation',()=>{
 test.use({viewport:{width:390,height:844}});
 test.beforeEach(async({page})=>page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
 for(const [route,links] of [['kesfet',['gundem','akis','play']],['hayat',['seyahat','foto']],['sosyal',['msn','dost']]]){
  test(route+' shows preserved legacy destinations',async({page})=>{
   await page.goto(BASE+'#'+route);
   await expect(page.locator('.bb-group-page')).toBeVisible();
   for(const id of links)await expect(page.locator('.bb-group-card[href="#'+id+'"]')).toBeVisible();
   const d=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);
   expect(d[0]).toBeLessThanOrEqual(d[1]+3);
  });
 }
 test('home displays grouped categories instead of duplicated tiles',async({page})=>{
  await page.goto(BASE);
  await expect(page.locator('.hub-card[href="#kesfet"]')).toBeVisible();
  await expect(page.locator('.hub-card[href="#hayat"]')).toBeVisible();
  await expect(page.locator('.hub-card[href="#sosyal"]')).toBeVisible();
  await expect(page.locator('.hub-card[href="#gundem"]')).toHaveCount(0);
  await expect(page.locator('.hub-card[href="#lab"]')).toHaveCount(0);
 });
 test('legacy routes remain available and data modules load',async({page})=>{
  for(const [route,selector] of [['gundem','.bb-gundem'],['akis','.bb-akis'],['play','.bb-play'],['lab','.bb-lab']]){
   await page.goto(BASE+'#'+route);
   await expect(page.locator(selector)).toBeVisible();
  }
 });
});

test.describe('Mobile Messenger composer',()=>{
 test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 test('expanded dock does not hide message input behind bottom navigation',async({page})=>{
  await page.goto(BASE+'#sosyal');
  // BABA 2.0 Aşama 03: Messenger stilleri artık kendi paketiyle (js/loader.js) yükleniyor
  await page.evaluate(()=>BABALoad.need(['msn']));
  await page.addStyleTag({content:'.ms-dock.open{display:flex!important}.ms-dock.open .ms-panel{display:flex!important}.ms-dock.open .ms-mini{display:flex!important}.ms-dock.open .ms-app.compact{display:flex!important}.ms-dock.open .ms-app.compact .ms-chat{display:flex!important}'});
  await page.evaluate(()=>{
   const dock=document.createElement('div');dock.className='ms-dock open';
   dock.innerHTML='<div class="ms-panel"><div class="ms-ph">Messenger</div><div class="ms-mini"><div class="ms-app compact chatting"><div class="ms-chat"><div class="ms-ch">Chat</div><div class="ms-msgs">Messages</div><form class="ms-comp"><textarea class="ms-in" placeholder="Message"></textarea><button class="ms-send">Send</button></form></div></div></div></div>';
   document.body.appendChild(dock);
  });
  const input=page.locator('.ms-dock.open .ms-in');
  await expect(input).toBeVisible();
  const bounds=await input.boundingBox();
  expect(bounds.y+bounds.height).toBeLessThanOrEqual(844);
  await expect(page.locator('#bbMobileNav')).toBeHidden();
 });
});

test.describe('Draft career history',()=>{
 test.use({viewport:{width:390,height:844}});
 test.beforeEach(async({page})=>page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
 test('draft opens with an empty career panel',async({page})=>{
  await page.goto(BASE+'#draft');
  await expect(page.locator('.dr-career')).toBeVisible();
  await expect(page.locator('.dr-career-kpis')).toBeVisible();
 });
 test('draft archive survives reload without resetting existing squad',async({page})=>{
  await page.goto(BASE+'#draft');
  await page.evaluate(()=>localStorage.setItem('draft_history_v1',JSON.stringify([{id:'test',date:'2026-11-12T00:00:00.000Z',pts:82,rank:2,w:25,d:7,l:2,gf:70,ga:20,title:false}])));
  await page.reload();
  await expect(page.locator('.dr-career')).toContainText('82');
 });
});

test.describe('Draft manager mode',()=>{
 test.use({viewport:{width:390,height:844}});
 test.beforeEach(async({page})=>page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
 test('manager assets load on mobile',async({page})=>{
  await page.goto(BASE+'#draft');
  expect(await page.evaluate(()=>typeof Draft!=='undefined'&&typeof Draft.open==='function')).toBeTruthy();
  expect(await page.evaluate(()=>[...document.styleSheets].some(s=>s.href?.includes('draft-manager.css')))).toBeTruthy();
  await expect(page.locator('#draftRoot')).toBeVisible();
 });
});

test.describe('HAYAT life simulation',()=>{
 test.use({viewport:{width:390,height:844}});
 test.beforeEach(async({page})=>page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
 test('creates character, chooses actions, saves and restores',async({page})=>{
  await page.goto(BASE+'#hayat-oyunu');
  await expect(page.locator('.life-intro')).toBeVisible();
  await page.locator('#lifeName').fill('Test Oyuncu');
  await page.locator('#lifeStart').click();
  await expect(page.locator('.life-meters')).toBeVisible();
  await page.locator('[data-action="do:study"]').click();
  await page.locator('[data-action="month"]').click();
  await page.reload();
  await expect(page.locator('.life-time')).toContainText('18');
  if(await page.locator('.life-ov [data-ev]').count())await page.locator('.life-ov [data-ev]').first().click();
  await page.locator('[data-action="tab:money"]').click();
  await expect(page.locator('.life-budget')).toBeVisible();
  await page.locator('[data-action="tab:people"]').click();
  await expect(page.locator('.life-people')).toBeVisible();
 });
 test('old games still accessible',async({page})=>{
  await page.goto(BASE+'#oyunlar');
  await expect(page.locator('a[href="#draft"]:visible').first()).toBeVisible();
  await expect(page.locator('a[href="#hayat-oyunu"]:visible').first()).toBeVisible();
 });
});

test.describe('Draft career and 2D match enhancements',()=>{
 test.use({viewport:{width:390,height:844}});
 test.beforeEach(async({page})=>page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
 test('career achievements render on draft screen',async({page})=>{
  await page.goto(BASE+'#draft');
  await expect(page.locator('.dr-achievements')).toBeVisible();
  await expect(page.locator('.dr-achievement')).toHaveCount(6);
 });
 test('2D engine has responsive match analytics assets',async({page})=>{
  await page.goto(BASE+'#draft');
  expect(await page.evaluate(()=>typeof Match2D?.show==='function')).toBeTruthy();
  expect(await page.evaluate(()=>[...document.styleSheets].some(x=>x.href?.includes('draft-analytics.css')))).toBeTruthy();
 });
});

test.describe('Draft event-driven physics',()=>{
 test('simulates 22 players and coherent goal events',async({page})=>{
  await page.goto(BASE+'#draft');
  const result=await page.evaluate(()=>{
   const xi=['KL','ST','ST','BK','BK','OS','OS','OS','KN','KN','FV'].map((pos,i)=>({name:pos+i,pos,r:76}));
   const a=DraftPhysics.simulate({xi},{xi:xi.map(p=>({...p,name:'Away '+p.name}))});
   return {score:a.gh+a.ga,events:a.ev.length,shots:a.stats.shots,passes:a.stats.passes,poss:a.stats.possession};
  });
  expect(result.events).toBe(result.score);
  expect(result.shots[0]+result.shots[1]).toBeGreaterThan(0);
  expect(result.passes[0]+result.passes[1]).toBeGreaterThan(0);
  expect(result.poss[0]+result.poss[1]).toBe(100);
 });
});

test.describe('Draft Turkish nationality and chemistry',()=>{
 test('Turkish players show TR on cards and are included in same-nation links',async({page})=>{
  await page.goto(BASE+'#draft');
  const result=await page.evaluate(()=>({efecan:DRAFT_NAT['Efecan Karaca'],berkan:DRAFT_NAT['Berkan Kutlu'],levent:DRAFT_NAT['Levent Mercan'],foreign:DRAFT_NAT['Victor Osimhen']}));
  expect(result).toEqual({efecan:'TR',berkan:'TR',levent:'TR',foreign:'NG'});
 });
});

test.describe('2D replay fixes',()=>{
 test('2D engine loads and stadium viewport supports outer stands',async({page})=>{
  await page.goto(BASE+'#draft');
  expect(await page.evaluate(()=>typeof Match2D?.show==='function')).toBeTruthy();
  expect(await page.evaluate(()=>[...document.scripts].some(s=>s.src.includes('/js/match2d.js')))).toBeTruthy();
 });
});

test.describe('Manager career is a separate mode',()=>{
 test.use({viewport:{width:390,height:844}});
 test('career starts on its own route with its own save and leaves the draft untouched',async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1'));
  await page.goto(BASE+'#draft');
  await expect(page.locator('#draft-section .mode-switch a[href="#career"]')).toBeVisible();
  const draftBefore=await page.evaluate(()=>localStorage.getItem('draft_state'));
  await page.goto(BASE+'#career');
  await expect(page.locator('#career-section.cr-start')).toBeVisible();
  await page.locator('[data-s="new"]').click();
  await expect(page.locator('.cr-head')).toBeVisible();
  await expect(page.locator('.cr-tabs button')).toHaveCount(5);
  await page.locator('[data-sp="0"]').click();
  await page.locator('[data-a="quick"]').click();
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('baba_career_save')));
  expect(save.week).toBe(1);
  expect(save.squad.length).toBeGreaterThan(15);
  expect(await page.evaluate(()=>localStorage.getItem('draft_state'))).toBe(draftBefore);
  // hızlı maçtan sonra maç sonu raporu açılır; kapatınca Kulüp Merkezi'ne dönülür
  await expect(page.locator('.crm-report .cr-rep')).toBeVisible();
  await page.locator('.crm-report .crm-x').click();
  await page.locator('[data-tab="league"]').click();
  await expect(page.locator('.cr-table.league tr.me')).toBeVisible();
 });
});

test.describe('Manager career matchday, transfers and kits',()=>{
 test.use({viewport:{width:390,height:844}});
 const start=async page=>{
  const dialogs=[];page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
  await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1'));
  await page.goto(BASE+'#career');
  await page.locator('.cr-clubsel').selectOption('ts');
  await expect(page.locator('.cr-kitprev svg.cid-jersey')).toHaveCount(2);
  await page.locator('[data-s="club"]').click();
  await page.locator('[data-sp="0"]').click();
  return dialogs;
 };
 test('real kits, unique shirt numbers, league columns and in-game modals',async({page})=>{
  const dialogs=await start(page);
  await expect(page.locator('.cr-head-kits svg.cid-jersey')).toHaveCount(2);
  const squad=await page.evaluate(()=>Career.state().squad.map(p=>({n:p.num,pos:p.pos,name:p.name,age:p.age})));
  expect(new Set(squad.map(p=>p.n)).size).toBe(squad.length);
  expect(squad.find(p=>p.name==='André Onana').n).toBe(1);
  expect(squad.find(p=>p.name==='Fabinho').age).toBeGreaterThan(30);
  await page.locator('.cr-tabs [data-tab="squad"]').click();
  await expect(page.locator('.cr-slot svg.cid-jersey')).toHaveCount(11);
  await page.evaluate(()=>window.scrollTo(0,1200));
  await page.locator('.cr-tabs [data-tab="league"]').click();
  expect(await page.evaluate(()=>scrollY)).toBeLessThan(500);
  await expect(page.locator('.cr-table.league thead')).toContainText('AG');
  await expect(page.locator('.cr-table.league thead')).toContainText('YG');
  await expect(page.locator('.cr-kings .cr-king')).toHaveCount(2);
  await page.locator('.cr-tabs [data-tab="transfer"]').click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  await page.evaluate(()=>{Career.state().budget=.05;});
  await page.locator('[data-buy]').first().click();
  await expect(page.locator('.crm-ov .crm')).toContainText(/Bütçe Yetersiz|Insufficient Budget/);
  await page.locator('.crm-ov [data-yes]').click();
  await page.locator('[data-sell]').last().click();
  await expect(page.locator('.crm-ov .crm [data-yes]')).toBeVisible();
  await page.locator('.crm-ov [data-no]').click();
  expect(dialogs).toEqual([]);
 });
 test('mentality carries into the match; shouts, nine-man bench, half-time talk and report',async({page})=>{
  await start(page);
  await page.evaluate(()=>{const S=Career.state();S.tv=false;S.ment='hucum';S.week=0;});
  await page.locator('[data-a="live"]').click();
  // maç önü: kadro grafiği ve soyunma odası konuşması, sonra sahaya çıkılır
  await expect(page.locator('.cr-pre [data-pre]')).toHaveCount(3);
  await page.locator('.cr-pre [data-kick]').click();
  await page.locator('.cr-vsi').click({timeout:1500}).catch(()=>{});
  await expect(page.locator('.cr-dyn [data-m="hucum"]')).toHaveClass(/on/);
  await expect(page.locator('.cr-shouts [data-sh]')).toHaveCount(4);
  // rastgele erken bir sakatlık pencereyi kendiliğinden açmış olabilir
  if(!(await page.locator('.crm-subs .crm').isVisible())){await page.locator('[data-l="pause"]').click();await page.locator('[data-l="sub"]').click();}
  const sub=page.locator('.crm-subs .crm');
  await expect(sub.locator('.crm-x')).toBeVisible();
  expect(await sub.locator('[data-i]').count()).toBeLessThanOrEqual(9);
  const box=await sub.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(844);
  expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(390);
  await sub.locator('.crm-x').click();
  // rastgele bir sakatlık zorunlu değişiklik penceresi açarsa kapat (otomatik değişiklik yapılır)
  await page.addLocatorHandler(page.locator('.crm-subs .crm-x'),async x=>{await x.click();});
  await page.locator('[data-l="spd"]').click();await page.locator('[data-l="spd"]').click();
  const ht=page.locator('.crm-ht .crm');
  await expect(ht).toBeVisible({timeout:20000});
  await expect(ht.locator('[data-talk]')).toHaveCount(4);
  await ht.locator('[data-talk="atesle"]').click();
  await ht.locator('[data-go]').click();
  await expect(ht).toBeHidden();
  await page.locator('[data-sh="baski"]').click();
  await expect(page.locator('.cr-feed')).toContainText(/Kenar komutu|Touchline shout/);
  await page.locator('[data-l="skip"]').click();
  const rep=page.locator('.cr-rep-wrap .cr-rep');
  await expect(rep).toBeVisible();
  await expect(rep).toContainText(/xG/);
  await expect(rep.locator('.cr-rep-mvp')).toBeVisible();
  expect(await rep.locator('.cr-rep-pl').count()).toBeGreaterThanOrEqual(22);
  const log=await page.evaluate(()=>Career.state().matchLog);
  const ft=log.lines.find(l=>l.cls==='ft').txt, names=await page.evaluate(()=>{const S=Career.state(),n=id=>S.teams.find(t=>t.id===id).name;return [n(S.matchLog.res.h),n(S.matchLog.res.a)];});
  expect(ft.indexOf(names[0])).toBeLessThan(ft.indexOf(names[1]));
  expect(ft).toContain(log.res.gh+'–'+log.res.ga);
 });
 test('2D pitch kicks off the second half after the half-time talk and the match reaches full time',async({page})=>{
  test.setTimeout(150000);
  await start(page);
  await page.locator('[data-a="live"]').click();
  // maç önü: kadro grafiği ve soyunma odası konuşması, sonra sahaya çıkılır
  await expect(page.locator('.cr-pre [data-pre]')).toHaveCount(3);
  await page.locator('.cr-pre [data-kick]').click();
  await page.locator('.cr-vsi').click({timeout:1500}).catch(()=>{});
  await expect(page.locator('.cr-pitch2d canvas').filter({visible:true}).first()).toBeVisible();
  await page.addLocatorHandler(page.locator('.crm-subs .crm-x'),async x=>{await x.click();});
  await page.locator('[data-l="spd"]').click();await page.locator('[data-l="spd"]').click();
  await expect(page.locator('.crm-ht .crm')).toBeVisible({timeout:60000});
  await page.locator('.crm-ht [data-go]').click();
  await expect(page.locator('.cr-rep-wrap .cr-rep')).toBeVisible({timeout:80000});
  await expect(page.locator('.cr-pitch2d')).toBeHidden();
 });
});


test.describe('HAYAT. animated city scene',()=>{
  test.use({viewport:{width:390,height:844},reducedMotion:'reduce'});
  test.beforeEach(async({page})=>await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
  test('keeps saved life data and fits the city scene on mobile',async({page})=>{
    await page.addInitScript(()=>{
      localStorage.setItem('baba_life_game_v1',JSON.stringify({
        version:2,name:'Sahne Testi',avatar:'🧑',age:18,month:9,year:2026,cash:60200,
        savings:0,credit:650,stats:{health:88,happiness:100,energy:79,stress:28,knowledge:15,social:45,logic:15,creativity:15,fitness:40},
        traits:{ext:50,agr:50,con:50,neu:50,ope:50},likes:[],edu:0,studying:null,exp:0,
        job:null,career:[],company:null,loans:[],props:[],invest:{fund:0,gold:0,crypto:0},
        prices:{fund:100,gold:100,crypto:100},insurance:false,home:{district:'eski',own:null,rent:7500,shared:true},
        location:'eski',transport:'toplu',car:0,economy:{phase:'buyume',months:0,rate:42},people:[],
        pending:null,market:[],marketAt:-99,choices:0,log:[],prefs:{food:'Mantı',music:'Pop',film:'Komedi',team:'Trabzonspor'},
        world:{joined:false,hide:false,applied:[]},monthsPlayed:0,ended:false
      }));
    });
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(BASE+'#hayat-oyunu');
    const scene=page.locator('.life-scene');
    await expect(scene).toBeVisible();
    await expect(page.locator('.life-scene-art')).toBeVisible();
    await expect(page.locator('.life-top')).toContainText('Sahne Testi');
    const result=await page.evaluate(()=>({
      sceneWidth:document.querySelector('.life-scene').getBoundingClientRect().width,
      screenWidth:document.documentElement.clientWidth,
      game:JSON.parse(localStorage.getItem('baba_life_game_v1')),
      motionPreference:matchMedia('(prefers-reduced-motion: reduce)').matches,
      animation:getComputedStyle(document.querySelector('.life-scene-car')).animationName
    }));
    expect(result.sceneWidth).toBeLessThanOrEqual(result.screenWidth);
    expect(result.game.cash).toBe(60200);
    expect(result.game.version).toBe(2);
    expect(result.motionPreference).toBe(true);
    expect(result.animation).toBe('none');
    await page.locator('.life-scene-caption').click();
    await expect(page.locator('.life-map')).toBeVisible();
  });
});

test.describe('HAYAT. premium mobile navigation',()=>{
  test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  test.beforeEach(async({page})=>{await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1'));});
  test('shows all seven readable navigation tiles and preserves pinch zoom accessibility',async({page})=>{
    await page.goto(BASE+'#hayat-oyunu');
    if(await page.locator('#lifeStart').isVisible()){
      await page.locator('#lifeName').fill('Mobil Test');
      await page.locator('#lifeStart').click();
    }
    const tabs=page.locator('.life-tabs .life-nav-item');
    await expect(tabs).toHaveCount(7);
    await expect(tabs.first()).toHaveAttribute('aria-current','page');
    const metrics=await page.evaluate(()=>({
      tiles:[...document.querySelectorAll('.life-nav-item')].map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,touch:getComputedStyle(el).touchAction})),
      viewport:document.querySelector('meta[name="viewport"]').content,
      bodyWidth:document.documentElement.scrollWidth,
      screenWidth:document.documentElement.clientWidth
    }));
    expect(metrics.tiles.every(x=>x.height>=44&&x.width>=44&&x.touch==='manipulation')).toBeTruthy();
    expect(metrics.viewport).not.toContain('user-scalable=no');
    expect(metrics.bodyWidth).toBeLessThanOrEqual(metrics.screenWidth+1);
    await tabs.nth(2).click();
    await expect(tabs.nth(2)).toHaveAttribute('aria-current','page');
    await expect(page.locator('.life-top')).toBeVisible();
  });
});

test.describe('HAYAT. name-aware avatars',()=>{
  test.use({viewport:{width:390,height:844}});
  test.beforeEach(async({page})=>{await page.addInitScript(()=>{sessionStorage.setItem('baba_ok','1');localStorage.removeItem('baba_life_game_v1');});});
  for(const [name,expected] of [['Zeynep','👩'],['Ayşe','👩'],['Elif','👩'],['Mert','👨']]){
    test(name+' gets a consistent default portrait',async({page})=>{
      await page.goto(BASE+'#hayat-oyunu');
      await page.locator('#lifeName').fill(name);
      await page.locator('#lifeStart').click();
      await expect(page.locator('.life-av')).toContainText(expected);
      const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('baba_life_game_v1')));
      expect(save.avatar).toBe(expected);
      expect(save.version).toBe(2);
    });
  }
  test('manual choice overrides the name-based default',async({page})=>{
    await page.goto(BASE+'#hayat-oyunu');
    await page.locator('#lifeName').fill('Zeynep');
    await page.locator('input[name="lifeAvatar"][value="👨"]').check();
    await page.locator('#lifeStart').click();
    await expect(page.locator('.life-av')).toContainText('👨');
  });
});

test.describe('Draft blank screen and saved-state recovery',()=>{
 test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 test.beforeEach(async({page})=>{ await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')); });
 test('renders a playable draft with no empty content or sideways scrolling',async({page})=>{
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(BASE+'#draft',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#draftRoot .dr-hero')).toBeVisible({timeout:15000});
  await expect(page.locator('#draftRoot .club-grid .ct').first()).toBeVisible();
  await expect(page.locator('#draftRoot [data-a=spin]')).toBeEnabled();
  const dims=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  expect(dims.scroll).toBeLessThanOrEqual(dims.width+3);
  expect(errors).toEqual([]);
 });
 test('restores malformed old save without leaving a blank page',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('draft_state',JSON.stringify({
   v:3,picks:{bad:{name:'Ghost',pos:'FV',r:70,club:'not-a-club'}},
   bench:[null],bag:[-1,999,0],drawn:['missing'],club:'invalid',
   tac:{tempo:'dengeli'},phase:'tactics',jokers:2
  })));
  await page.goto(BASE+'#draft',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#draftRoot .dr-hero')).toBeVisible({timeout:15000});
  await expect(page.locator('#draftRoot [data-a=spin]')).toBeEnabled();
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('draft_state')));
  expect(state.phase).toBe('draft');
  expect(state.bench).toHaveLength(2);
  expect(Object.keys(state.picks)).toHaveLength(0);
 });
});

test.describe('Premium football UI integration',()=>{
 test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 test.beforeEach(async({page})=>await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
 test('Draft retains playable controls and uses a dark field-inspired theme',async({page})=>{
  await page.goto(BASE+'#draft');
  await expect(page.locator('#draftRoot .dr-hero')).toBeVisible({timeout:15000});
  await expect(page.locator('#draftRoot [data-a=spin]')).toBeEnabled();
  const theme=await page.locator('#draft-section').evaluate(el=>getComputedStyle(el).backgroundColor);
  expect(theme).not.toBe('rgb(255, 255, 255)');
  const link=page.locator('link[href^="css/football-premium.css"]');
  await expect(link).toHaveCount(1);
 });
 test('Career start or saved dashboard remains visible with themed cards',async({page})=>{
  await page.goto(BASE+'#career');
  await expect(page.locator('#careerRoot .cr')).toBeVisible({timeout:15000});
  await expect(page.locator('#careerRoot .cr .display, #careerRoot .dk-cover h1, #careerRoot .cr-head').first()).toBeVisible();
  const theme=await page.locator('#careerRoot').evaluate(el=>getComputedStyle(el).backgroundImage);
  expect(theme).toContain('gradient');
 });
});

test.describe('Football visual accessibility regression',()=>{
 test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 test.beforeEach(async({page})=>page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
 test('Draft clubs show readable, wrapping labels on dark cards',async({page})=>{
  await page.goto(BASE+'#draft');
  const label=page.locator('#draft-section .club-grid .ct small').first();
  await expect(label).toBeVisible({timeout:15000});
  const colors=await label.evaluate(el=>({color:getComputedStyle(el).color,whiteSpace:getComputedStyle(el).whiteSpace,opacity:getComputedStyle(el).opacity}));
  expect(colors.color).toBe('rgb(241, 251, 243)');
  expect(colors.whiteSpace).toBe('normal');
  expect(colors.opacity).toBe('1');
  const geom=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  expect(geom.scroll).toBeLessThanOrEqual(geom.width+3);
 });
 test('Career club centre renders the new team spotlight when a save exists',async({page})=>{
  await page.goto(BASE+'#career');
  if(await page.locator('#careerRoot .cr-start').count()){
    await page.locator('#careerRoot .cr-clubsel').selectOption({index:0});
    await page.locator('#careerRoot [data-s=club]').click();
  }
  await expect(page.locator('#careerRoot .cr-team-spotlight')).toBeVisible({timeout:15000});
  await expect(page.locator('#careerRoot .cr-featured-player')).toHaveCount(3);
  await expect(page.locator('#careerRoot .cr-spotlight-actions [data-spotlight-tab=squad]')).toBeVisible();
  await page.locator('#careerRoot .cr-spotlight-actions [data-spotlight-tab=squad]').click();
  await expect(page.locator('#careerRoot .cr-squad')).toBeVisible({timeout:15000});
 });
});


test.describe('Career live match full screen layout',()=>{
 test.use({viewport:{width:1440,height:900}});
 test('uses the available viewport for the 2D pitch and retains accessible controls',async({page})=>{
  await page.addInitScript(()=>{
    sessionStorage.setItem('baba_ok','1');
    localStorage.removeItem('baba_career_save');
  });
  await page.goto(BASE+'#career');
  await expect(page.locator('#careerRoot .cr-start')).toBeVisible({timeout:15000});
  await page.locator('#careerRoot [data-s=new]').click();
  await page.locator('#careerRoot [data-sp="0"]').click();
  await page.locator('#careerRoot [data-a=live]').click();
  await expect(page.locator('.cr-live-ov')).toBeVisible();
  await page.locator('.cr-pre [data-kick]').click();
  await page.locator('.cr-vsi').click({timeout:1500}).catch(()=>{});
  if(await page.locator('.cr-pitch2d[hidden]').count())await page.locator('.cr-live [data-l=tv]').click();
  await expect(page.locator('.cr-pitch2d canvas').filter({visible:true}).first()).toBeVisible({timeout:15000});
  const geometry=await page.evaluate(()=>{
    const overlay=document.querySelector('.cr-live-ov').getBoundingClientRect();
    const pitch=document.querySelector('.cr-pitch2d').getBoundingClientRect();
    const controls=document.querySelector('.cr-dyn').getBoundingClientRect();
    const top=document.querySelector('.cr-top').getBoundingClientRect();
    return {viewport:innerWidth,viewportHeight:innerHeight,overlay:overlay.width,pitch:pitch.width,controls:controls.width,pitchHeight:pitch.height,scoreHeight:top.height};
  });
  expect(geometry.overlay).toBeGreaterThan(geometry.viewport*.9);
  expect(geometry.pitch).toBeGreaterThan(geometry.viewport*.55);
  expect(geometry.pitchHeight).toBeGreaterThan(350);
  expect(geometry.scoreHeight,'score header should stay compact').toBeLessThan(125);
  expect(geometry.pitchHeight,'pitch should occupy the majority of the screen').toBeGreaterThan(geometry.viewportHeight*.72);
  expect(geometry.controls).toBeGreaterThan(230);
  await expect(page.locator('.cr-live [data-l=skip]')).toBeVisible();
 });
});

test.describe('Draft versus Career identity separation and position legibility',()=>{
 test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
   sessionStorage.setItem('baba_ok','1');
   localStorage.removeItem('draft_state');
   localStorage.removeItem('baba_career_save');
  });
 });
 test('Draft position badges have dark text on muted jade or amber background',async({page})=>{
  await page.goto(BASE+'#draft');
  await expect(page.locator('#draftRoot [data-a=spin]')).toBeEnabled({timeout:15000});
  await page.locator('#draftRoot [data-a=spin]').click();
  const position=page.locator('#draftRoot .pl:not(.no) .pos.need').first();
  await expect(position).toBeVisible({timeout:15000});
  const style=await position.evaluate(el=>({color:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor}));
  expect(style.color).toBe('rgb(75, 49, 12)');
  expect(style.background).toBe('rgb(246, 218, 160)');
  await expect(page.locator('#draftRoot .cid-wrap')).toHaveCount(0);
 });
 test('Club identity editor stays available when creating a Career club',async({page})=>{
  await page.goto(BASE+'#career');
  await expect(page.locator('#careerRoot .cr-start')).toBeVisible({timeout:15000});
  await expect(page.locator('#careerRoot .cr-idwrap summary')).toBeVisible();
  await page.locator('#careerRoot .cr-idwrap summary').click();
  await expect(page.locator('#careerRoot .cr-idhost .cid-preview')).toBeVisible({timeout:10000});
 });
});


test.describe('Draft finished-season data showcase',()=>{
 test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 test('shows real scorer, assist and squad stats without invented fixture scores',async({page})=>{
  await page.addInitScript(()=>{
   sessionStorage.setItem('baba_ok','1');
   const own={name:'BENIM OYUNCUM',team:'Senin Takımın',tid:'me',c1:'#4a923d',pos:'OS',r:83,g:9,a:14,cs:0,apps:34,score:26};
   const scorer={name:'SEZON GOL KRALI',team:'Trabzonspor',tid:'ts',c1:'#902547',pos:'FV',r:88,g:29,a:5,cs:0,apps:34,score:37};
   const goalie={name:'SEZON KALECISI',team:'Trabzonspor',tid:'ts',c1:'#902547',pos:'KL',r:80,g:0,a:0,cs:17,apps:34,score:16};
   const last={out:'Rakip',rank:2,pts:78,w:25,d:3,l:6,gf:79,ga:36,best:false,prevBest:81,
    table:[{name:'Senin Takımın',me:true,p:78,w:25,d:3,l:6,gf:79,ga:36,form:'GGBGM'}],
    scorers:[scorer,own],assists:[own,scorer],gk:[goalie],poy:[scorer,own],mine:[own]};
   localStorage.setItem('draft_state',JSON.stringify({v:3,bag:[],drawn:[],picks:{},bench:[null,null],
     tac:{tempo:'dengeli',pres:'orta',hat:'dengeli',yon:'dengeli'},phase:'stats',tab:'awards',mode:'normal',jokers:2,club:null,coach:null,last}));
  });
  await page.goto(BASE+'#draft');
  await expect(page.locator('#draftRoot .ss-showcase')).toBeVisible({timeout:15000});
  await expect(page.locator('#draftRoot .ss-player h3')).toContainText('SEZON GOL KRALI');
  await expect(page.locator('#draftRoot .ss-big')).toContainText('29');
  await expect(page.locator('#draftRoot .db-match-card')).toHaveCount(0);
  await page.locator('#draftRoot [data-season-view=assists]').click();
  await expect(page.locator('#draftRoot .ss-player h3')).toContainText('BENIM OYUNCUM');
  await expect(page.locator('#draftRoot .ss-big')).toContainText('14');
  await page.locator('#draftRoot [data-season-view=mine]').first().click();
  await expect(page.locator('#draftRoot .ss-player h3')).toContainText('BENIM OYUNCUM');
  await expect(page.locator('#draftRoot .ss-team')).toContainText('78');
  await page.locator('#draftRoot [data-season-view=table]').click();
  await expect(page.locator('#draftRoot .ss-standing')).toContainText('78');
  const w=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  expect(w.scroll).toBeLessThanOrEqual(w.client+4);
 });
});


test.describe('Football game-only fullscreen',()=>{
  test.use({viewport:{width:390,height:844}});
  test.beforeEach(async({page})=>page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
  for(const [route,id] of [['draft','draft-section'],['career','career-section']]){
    test(route+' can enter and exit fullscreen without a global app control',async({page})=>{
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(BASE+'#'+route);
      await expect(page.locator('#fsBtn')).toHaveCount(0);
      const section=page.locator('#'+id),toggle=section.locator('[data-football-fullscreen]');
      await expect(toggle).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-pressed','false');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed','true');
      const state=await page.evaluate(id=>{
        const element=document.getElementById(id);
        return {native:document.fullscreenElement===element||document.webkitFullscreenElement===element,
          fallback:element.classList.contains('football-fullscreen-fallback'),
          width:element.getBoundingClientRect().width,screen:document.documentElement.clientWidth};
      },id);
      expect(state.native||state.fallback).toBeTruthy();
      expect(state.width).toBeGreaterThanOrEqual(state.screen-2);
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed','false');
      await expect(page.locator('body')).not.toHaveClass(/football-fullscreen-open/);
      expect(errors).toEqual([]);
    });
  }
});


test.describe('Footballer birthdate accuracy',()=>{
  test.use({viewport:{width:390,height:844}});
  test.beforeEach(async({page})=>page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
  test('club career uses real player ages and migrates saved seasons without reset',async({page})=>{
    await page.goto(BASE+'#career');
    await expect(page.locator('[data-s=club]')).toBeVisible();
    await page.locator('.cr-clubsel').selectOption({label:'Galatasaray'});
    await page.locator('[data-s=club]').click();
    const initial=await page.evaluate(()=>{
      const s=Career.state(),p=s.squad.find(x=>x.name==='Victor Osimhen');
      return {age:p.age,dob:p.dob,season:s.year,saved:!!localStorage.getItem('baba_career_save')};
    });
    expect(initial).toEqual({age:27,dob:'1998-12-29',season:2026,saved:true});
    await page.evaluate(()=>{
      const s=JSON.parse(localStorage.getItem('baba_career_save'));
      s.squad.find(x=>x.name==='Victor Osimhen').age=19;
      s.year=2028;
      localStorage.setItem('baba_career_save',JSON.stringify(s));
    });
    await page.reload();
    const migrated=await page.evaluate(()=>{
      const s=Career.state(),p=s.squad.find(x=>x.name==='Victor Osimhen');
      return {age:p.age,dob:p.dob,season:s.year,stored:JSON.parse(localStorage.getItem('baba_career_save')).squad.find(x=>x.name==='Victor Osimhen').age};
    });
    expect(migrated).toEqual({age:29,dob:'1998-12-29',season:2028,stored:29});
  });
});


test.describe('Manager Career professional operations room',()=>{
  test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  test.beforeEach(async({page})=>await page.addInitScript(()=>sessionStorage.setItem('baba_ok','1')));
  test('opens manager career and keeps all five menu sections accessible',async({page})=>{
    await page.goto(BASE+'#career');
    await expect(page.locator('#career-section.cr-start')).toBeVisible({timeout:15000});
    await page.locator('#career-section [data-s="new"]').click();
    await expect(page.locator('#career-section .cr-head')).toBeVisible({timeout:15000});
    const tiles=page.locator('.cr-tabs .cr-nav-tile');
    await expect(tiles).toHaveCount(5);
    await expect(page.locator('.cr-command')).toBeVisible();
    await expect(page.locator('.cr-command-metrics>div')).toHaveCount(4);
    const dims=await page.evaluate(()=>({screen:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,tiles:[...document.querySelectorAll('.cr-nav-tile')].map(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height}))}));
    expect(dims.scroll).toBeLessThanOrEqual(dims.screen+3);
    expect(dims.tiles.every(x=>x.w>=44&&x.h>=44)).toBeTruthy();
    await tiles.nth(1).click();
    await expect(tiles.nth(1)).toHaveAttribute('aria-selected','true');
    await tiles.first().click();
    await expect(page.locator('.cr-command')).toBeVisible();
    await expect(page.locator('.cr-advice').first()).toBeVisible();
    await page.locator('.cr-advice').first().click();
    await expect(page.locator('.cr-tabs .cr-nav-tile.on')).not.toHaveAttribute('data-tab','center');
  });
});

test.describe('Manager Career five European leagues',()=>{
  test.use({viewport:{width:390,height:844}});
  test.beforeEach(async({page})=>await page.addInitScript(()=>{sessionStorage.setItem('baba_ok','1');localStorage.removeItem('baba_career_save');}));
  test('selects England and builds a 38-week career without altering save version',async({page})=>{
    await page.goto(BASE+'#career');
    await expect(page.locator('.cr-league-pick')).toHaveCount(6);
    await page.locator('[data-league="en"]').click();
    await expect(page.locator('[data-league="en"]')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.cr-clubsel option')).toHaveCount(20);
    await page.locator('[data-s="club"]').click();
    const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('baba_career_save')));
    expect(save.league).toBe('en');
    expect(save.teams).toHaveLength(20);
    expect(save.fix).toHaveLength(38);
    expect(save.v).toBe(1);
    await expect(page.locator('.cr-head')).toContainText('Premier League');
  });
});
