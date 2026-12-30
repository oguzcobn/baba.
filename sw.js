const CACHE='baba-v380';
const FILES=['games/uc-diyar/index.html','img/library/uc-diyar-hd-1600.webp','games/kadim-yarik/index.html','img/library/kadim-yarik-hd-1600.webp','games/koz-ile-ayaz/index.html','img/library/koz-ile-ayaz-hd-1600.webp','games/colde-yolcu/index.html','img/library/colde-yolcu-hd-1600.webp','games/runa/index.html','img/library/runa-hd-1600.webp','games/xiphias/index.html','img/zen/xiphias.jpg','games/trabzon-bisiklet/index.html','img/library/trabzon-bisiklet2-hd-2560.webp','games/atomik-evren/index.html','img/zen/atomik-evren.jpg','games/solaris/index.html','img/library/solaris-hd-1600.webp','games/piksel-kupa-27/index.html','img/library/piksel-kupa-27-hd-1600.webp','img/library/doksan-transfer.webp','img/library/doksan.webp','img/library/doksan-night.webp','img/library/gokyuzunun-son-carklari-hd-1600.webp','games/gokyuzunun-son-carklari/index.html','img/library/gezi-hd-1600.webp','games/mahalle/index.html','img/library/mahalle-hd-1600.webp','img/library/pitch-hd-1600.webp','games/_lib/baba-sdk.js','games/pitch/index.html','games/pitch/style.css','games/pitch/src/main.js','games/pitch/stadium.webp','games/pitch/src/menu.js','games/pitch/barlow.ttf','games/pitch/src/preferences.js','games/pitch/src/ai.js','games/pitch/src/shootout.js','games/pitch/src/stadiums.js','games/pitch/src/match.js','games/pitch/src/physics.js','games/pitch/src/render.js','img/library/ambermere-hd-1600.webp','img/library/apex-gp-hd-1600.webp','img/library/demir-cephe-hd-1600.webp','img/library/geko-bahcesi-hd-1600.webp','img/library/human-hd-1600.webp','img/library/kar-hd-1600.webp','img/library/lanternlight-hd-1600.webp','img/library/living-island-hd-1600.webp','img/library/runaway-cheese-hd-1600.webp','img/library/sis-hatti-hd-1600.webp','img/library/solstice-swell-hd-1600.webp','img/library/subterra-hd-1600.webp','img/library/surus-hd-1600.webp','img/library/yorunge-hd-1600.webp','img/zen/zen-yolculuk.jpg','img/zen/redwood-atom.jpg','games/redwood-atom/index.html','games/redwood-atom/vendor/three.min.js','img/zen/skin-zoom.jpg','games/skin-zoom/index.html','img/zen/genesis.jpg','games/genesis/index.html','img/zen/ember.jpg','img/zen/railway.jpg','img/zen/demolition.jpg','img/zen/ocean.jpg','img/zen/gemini-neon.jpg','img/zen/solace-orb.jpg','img/zen/kiri.jpg','img/zen/pixel-landscapes.jpg','img/zen/ecosystem.jpg','img/zen/karesansui.jpg','games/zen-yolculuk/index.html','games/ember/index.html','games/railway/index.html','games/demir-cephe/index.html','img/library/demir-cephe-1280.svg','games/apex-gp/index.html','img/library/apex-gp-1280.svg','games/yorunge/index.html','img/library/yorunge-1280.svg','img/library/human-1280.svg','games/iki-milyarin-golgesi/index.html',"games/solstice-swell/index.html","img/library/solstice-swell-1280.svg","games/kar/index.html","img/library/kar-1280.svg","games/geko-bahcesi/index.html","games/modern-age-2026/people-three.js","games/modern-age-2026/people-state.js","games/modern-age-2026/vendor/GLTFLoader.js","games/modern-age-2026/vendor/SkeletonUtils.js","games/modern-age-2026/vendor/BufferGeometryUtils.js","games/modern-age-2026/assets/people/crew-a-lod.glb","games/modern-age-2026/assets/people/crew-a.glb","games/modern-age-2026/assets/people/crew-b-lod.glb","games/modern-age-2026/assets/people/crew-b.glb","games/modern-age-2026/assets/people/infantry-lod.glb","games/modern-age-2026/assets/people/infantry.glb",'img/library/modern-age-2026-640.webp','img/library/modern-age-2026-1280.webp','games/modern-age-2026/index.html','games/modern-age-2026/renderer-three.js','games/modern-age-2026/landmark.js','games/modern-age-2026/vendor/three.module.min.js','games/modern-age-2026/assets/trabzon-kosku.glb',"games/lanternlight/index.html","games/lanternlight/game.js","games/ambermere/index.html","games/ambermere/style.css","games/ambermere/fish.js","games/ambermere/simulation.js","games/ambermere/scene.js","games/ambermere/game.js","games/ambermere/depth.js","img/library/ambermere-1280.svg",'games/yasam/index.html','games/yasam/rig.js','games/yasam/sim.js','games/yasam/vendor/three.min.js','games/yasam/vendor/GLTFLoader.js','games/yasam/vendor/SkeletonUtils.js','img/library/yasam-640.webp','img/library/yasam-1280.webp','games/akvaryum/index.html','games/akvaryum/physics.js','games/akvaryum/species.js','img/library/akvaryum-640.webp','img/library/akvaryum-1280.webp','games/surus/park.html','games/surus/park.js','games/surus/GLTFLoader.js','games/surus/c32.glb','zen/index.html','ben/index.html','ben/room3d.js','games/gemini-neon/index.html','games/solace-orb/index.html','games/kiri/index.html','games/pixel-landscapes/index.html','games/karesansui/index.html','games/karesansui/vendor/lucide.min.js','games/element/index.html','img/library/element-1280.svg','games/subterra/index.html','img/library/subterra-1280.webp','img/library/subterra-640.webp','games/pelagos/index.html','img/library/pelagos-1280.webp','img/library/pelagos-640.webp','games/serpentia/index.html','img/library/serpentia-1280.webp','img/library/serpentia-640.webp','games/dune/index.html','img/library/dune-1280.webp','img/library/dune-640.webp','games/pelagos/tailwind.css','games/serpentia/tailwind.css','games/serpentia/vendor/three.min.js','games/dune/vendor/three.min.js','games/operasyon-hatti/index.html','games/operasyon-hatti/tailwind.css','games/operasyon-hatti/vendor/three.min.js','games/operasyon-hatti/vendor/GLTFLoader.js','img/library/operasyon-hatti-1280.webp','img/library/operasyon-hatti-640.webp','games/living-island/index.html','img/library/living-island-1280.svg','games/amsterdam-coffeeshop/index.html','games/amsterdam-coffeeshop/vendor/three.min.js','games/amsterdam-coffeeshop/src/characters/cast-engine.js','games/amsterdam-coffeeshop/src/characters/model-cast.js','games/amsterdam-coffeeshop/src/gameplay/market-mode.js','games/amsterdam-coffeeshop/src/gameplay/lounge.js','games/amsterdam-coffeeshop/models/ashtray.glb','games/amsterdam-coffeeshop/models/bong.glb','games/amsterdam-coffeeshop/vendor/GLTFLoader.js','games/amsterdam-coffeeshop/vendor/SkeletonUtils.js','games/amsterdam-coffeeshop/models/otter.glb','games/amsterdam-coffeeshop/models/nug.glb','img/library/amsterdam-coffeeshop-640.webp','img/library/amsterdam-coffeeshop-1280.webp','./','index.html','manifest.webmanifest','css/tokens.css','css/app.css','js/core.js','js/ui.js','js/auth.js','js/loader.js','js/draft-data.js','js/draft-nat.js','js/draft.js','js/draft-physics.js','js/match3d.js','js/vendor/ImprovedNoise.js','js/match2d.js','js/traits.js','js/club-id.js','css/club-id.css','js/career-ui.js','css/career-plus.css','js/career-birthdates.js','js/career-2026-expansion.js','js/career.js','doksan/core/configuration.js','doksan/core/random-engine.js','doksan/simulation/league-engine.js','doksan/simulation/player-engine.js','doksan/simulation/match-engine.js','doksan/simulation/finance-engine.js','doksan/simulation/universe-engine.js','doksan/core/migration-manager.js','doksan/core/save-manager.js','doksan/presentation/logo.js','doksan/presentation/save-panel.js','doksan/presentation/club-card.js','doksan/presentation/player-attributes.js','doksan/presentation/finance-panel.js','css/doksan-saves.css','css/career.css','js/football-hub.js','css/football-hub.css','css/match2d.css','css/match3d.css','css/doksan-match.css','js/scores.js','js/dost-en.js','js/dost.js','js/is.js','js/flights.js','js/travel.js','js/foto.js','js/globe.js','js/vendor/three.module.min.js','js/vendor/OrbitControls.js','js/vendor/topojson-client.min.js','data/countries-50m.json','css/v2.css','css/engagement.css','css/quick-nav.css','css/daily.css','css/groups.css','css/draft-career.css','css/draft-manager.css','css/draft-analytics.css','css/football-premium.css','css/life-game.css','css/cbn.css','css/ts.css','css/dost.css','css/msn.css','js/msn.js','js/ts.js','js/cbn/core.js','js/cbn/tasks.js','js/cbn/focus.js','js/cbn/notes.js','js/cbn/calendar.js','js/cbn/kit.js','js/cbn/life.js','js/cbn/money.js','js/cbn/work.js','js/cbn/sync.js','js/cbn/profile.js','js/cbn/home.js','js/cbn/settings.js','js/gundem.js','js/lab.js','js/lab-runtime.js','css/lab-runtime.css','js/play.js','js/akis.js','js/engagement.js','js/quick-nav.js','js/daily.js','js/groups.js','js/life-game.js','js/game-cover-editor.js','js/games.js','games/dsan-shipyard/index.html','games/dsan-shipyard/tailwind.css','games/dsan-shipyard/dsan.css','games/dsan-shipyard/vendor/three.min.js','games/dsan-shipyard/js/dsan-core.js','games/dsan-shipyard/js/dsan-vessels.js','games/dsan-shipyard/js/dsan-hr.js','games/dsan-shipyard/js/dsan-world.js','games/dsan-shipyard/js/dsan-crew.js','games/dsan-shipyard/js/dsan-seatrial.js','games/dsan-shipyard/js/dsan-customers.js','games/dsan-shipyard/img/cx-airport.webp','games/dsan-shipyard/img/cx-hotel.webp','games/dsan-shipyard/img/cx-meeting.webp','games/dsan-shipyard/img/cx-seatrial.webp','games/dsan-shipyard/img/hr-engineer.webp','games/dsan-shipyard/img/hr-onboarding.webp','games/dsan-shipyard/img/hr-safety.webp','games/dsan-shipyard/img/hr-welder.webp','games/koy/index.html','games/koy/tailwind.css','games/koy/vendor/three.min.js','games/koy/vendor/GLTFLoader.js','games/koy/assets/glencoe_oil_painting.jpg','games/koy/assets/karakter_model.glb','img/library/koy-640.webp','img/library/koy-1280.webp','img/library/koy-1920.webp','games/yelken/index.html','games/yelken/tailwind.css','games/yelken/vendor/three.min.js','img/library/yelken-640.webp','img/library/yelken-1280.webp','games/simitci/index.html','games/simitci/tailwind.css','img/library/simitci-640.webp','img/library/simitci-1280.webp','img/icon-180.png','img/icon-192.png','img/icon-512.png','img/covers/hayat.jpg','img/covers/futbol.jpg','img/covers/menajerlik.jpg','img/covers/draft.jpg','img/covers/vadi.jpg','img/covers/dsan-shipyard.svg','css/oyunlar.css','js/oyunlar.js','img/library/hero-960.webp','img/library/hero-1920.webp','img/library/hero-2560.webp','img/library/hayat-oyunu-1920.webp','img/library/futbol-1920.webp','img/library/career-1920.webp','img/library/draft-1920.webp','img/library/vadi-1920.webp','img/library/dsan-shipyard-1920.webp','img/library/2048-1920.webp','img/library/sudoku-1920.webp','img/library/mines-1920.webp','img/library/blocks-1920.webp','img/library/hayat-oyunu-640.webp','img/library/hayat-oyunu-1280.webp','img/library/futbol-640.webp','img/library/futbol-1280.webp','img/library/career-640.webp','img/library/career-1280.webp','img/library/draft-640.webp','img/library/draft-1280.webp','img/library/vadi-640.webp','img/library/vadi-1280.webp','img/library/dsan-shipyard-640.webp','img/library/dsan-shipyard-1280.webp','img/library/2048-640.webp','img/library/2048-1280.webp','img/library/sudoku-640.webp','img/library/sudoku-1280.webp','img/library/mines-640.webp','img/library/mines-1280.webp','img/library/blocks-640.webp','img/library/blocks-1280.webp'];
// BABA 2.0 Aşama 03: Kurulumda yalnız kabuk (CORE); etkinleşince yalnız uygulama modülleri (WARM_RE: js/, css/, ikonlar).
// Oyunlar, medya, modeller ve romanlar ilk açıldıklarında fetch işleyicisi tarafından önbelleğe alınır.
// Sürüm güncellemesinde eski önbellekteki her şey yeni önbelleğe kopyalanır; açılmış oyunlar çevrimdışı kalır.
// Versioned caches are kept separate from user data (IndexedDB/localStorage).
const CORE=['./','index.html','zen/','zen/index.html','manifest.webmanifest','css/tokens.css','css/app.css','css/v2.css','css/engagement.css','css/quick-nav.css','js/core.js','js/ui.js','js/auth.js','js/loader.js','js/engagement.js','js/quick-nav.js','js/games.js','img/icon-192.png'];
// Keep the large career simulation out of the first bulk download; it is cached normally when its route loads.
const WARM_RE=/^(?:js\/(?!(?:vendor\/|career\.js$|match2d\.js$|match3d\.js$))|css\/|img\/icon)/;
const ASSETS=FILES.filter(f=>WARM_RE.test(f)&&!CORE.includes(f));
const sameOrigin=url=>url.origin===self.location.origin;
async function carryOver(c,keys){
  // Önceki sürümlerde önbelleğe girmiş her şeyi (açılmış oyunlar dahil) ağa çıkmadan taşı.
  for(const k of keys){if(!k.startsWith('baba-v')||k===CACHE)continue;const old=await caches.open(k);for(const req of await old.keys()){try{if(!(await c.match(req))){const r=await old.match(req);if(r)await c.put(req,r)}}catch(_){}}}
}
async function warmAssets(){
  const c=await caches.open(CACHE);
  // Limit parallel downloads to avoid saturating mobile connections.
  for(let i=0;i<ASSETS.length;i+=4){
    await Promise.all(ASSETS.slice(i,i+4).map(async path=>{
      try{const request=new Request(path,{cache:'reload'});if(await c.match(request))return;const old=await caches.match(path,{ignoreSearch:true});if(old){await c.put(request,old.clone());return}const response=await fetch(request);if(response.ok)await c.put(request,response)}catch(_){}
    }));
  }
}
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(async c=>{
    await Promise.all(CORE.map(async f=>{try{await c.add(f)}catch(_){}}));
    await self.skipWaiting();
  }));
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    const keys=await caches.keys();
    await self.clients.claim();
    // Eski çevrimdışı içerikleri taşı. Yeni modüller ilk kullanımlarında fetch işleyicisiyle önbelleğe alınır.
    await carryOver(await caches.open(CACHE),keys);
    await Promise.all(keys.filter(k=>k.startsWith('baba-v')&&k!==CACHE).map(k=>caches.delete(k)));
  })());
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  // Never intercept third-party APIs, analytics, streaming or cross-origin resources.
  if(!sameOrigin(url))return;
  // Video/range istekleri doğrudan ağa gider (206 yanıtları önbelleğe alınamaz).
  if(req.headers.has('range')||/\.(mp4|webm)$/i.test(url.pathname))return;
  const navigation=req.mode==='navigate';
  // Hızlı açılış: sürümlü js/css (?v=) ve ana sayfa önce önbellekten gelir, yenisi arkada iner.
  const kok=new URL('./',self.location.href).pathname,shell=navigation&&(url.pathname===kok||url.pathname===kok+'index.html');
  if(shell||/^\?v=\d+$/.test(url.search)&&/\.(js|css)$/.test(url.pathname)&&/^(?:js|css)\//.test(url.pathname.slice(kok.length))){
    e.respondWith((async()=>{
      const cache=await caches.open(CACHE),stored=await cache.match(shell?'index.html':req);
      const net=fetch(shell?new Request('index.html',{cache:'no-cache'}):req).then(async res=>{if(res.ok&&res.type==='basic')await cache.put(shell?'index.html':req,res.clone());return res});
      if(!stored)return net.catch(async()=>await cache.match(req,{ignoreSearch:true})||Response.error());
      e.waitUntil(net.catch(()=>{}));
      if(!shell)return stored;
      // yeni sürüm çabuk gelirse onu, gelmezse eldekini göster
      return Promise.race([net.then(x=>x.ok?x:stored).catch(()=>stored),new Promise(o=>setTimeout(()=>o(stored),700))]);
    })());
    return;
  }
  // VİRA: sürümlü betik değişmez; önce saklanan aynı sürüm verilir. Böylece saklanan eski sayfa yeni dosyalarla karışmaz.
  if(/\/games\/trabzon-bisiklet\/[^?]+\.(js|css)$/.test(url.pathname)&&/^\?v=\d+$/.test(url.search)){
    e.respondWith((async()=>{const cache=await caches.open(CACHE),stored=req.cache==='reload'?null:await cache.match(req);if(stored)return stored;const res=await fetch(req);if(res.ok&&res.type==='basic')e.waitUntil(cache.put(req,res.clone()).catch(()=>{}));return res})().catch(()=>Response.error()));
    return;
  }
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      // For game HTML, keep navigation responsive on weak mobile connections.
      // Prefer the latest online game, but use its cached copy if the network stalls.
      const gameNavigation=navigation&&/\/games\/[^/]+\/(?:index\.html)?$/.test(url.pathname);
      let response;
      if(gameNavigation){
        const canonical=new URL(url.href);
        if(canonical.pathname.endsWith('/'))canonical.pathname+='index.html';
        const stored=await cache.match(req,{ignoreSearch:true})||await cache.match(canonical.href,{ignoreSearch:true})||await caches.match(canonical.href,{ignoreSearch:true});
        if(stored){
          const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),/trabzon-bisiklet/.test(url.pathname)?8000:2200);
          try{response=await fetch(req,{signal:controller.signal,cache:'no-cache'});if(!response.ok)return stored;}
          catch(_){return stored;}finally{clearTimeout(timeout);}
        }else response=await fetch(req,{cache:'no-cache'});
      }else response=await fetch(req,navigation?{cache:'no-cache'}:undefined); // sayfalar her açılışta sunucuya sorulur (304 ise inmez); yayın hemen görünür
      if(response.ok && response.type==='basic'){
        // Only cache successful same-origin responses.
        e.waitUntil(cache.put(req,response.clone()).catch(()=>{}));
      }
      return response;
    }catch(_){
      const stored=await cache.match(req,{ignoreSearch:true});
      if(stored)return stored;
      if(navigation){
        if(/\/games\//.test(url.pathname))return new Response('Oyun yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
        const shell=await cache.match('index.html');
        if(shell)return shell;
        return new Response('Offline',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
      // Never serve index.html as a JS/CSS/image response.
      return Response.error();
    }
  })());
});

/* Messenger: uygulama kapalıyken gelen bildirim (Web Push) */
const isApple=/Safari/.test(navigator.userAgent)&&!/Chrome|Chromium|Android|CriOS|Edg/.test(navigator.userAgent);
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={title:'BABA.',body:e.data?e.data.text():''}}
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const open=cs.some(c=>c.visibilityState==='visible'&&c.focused);
    if(open&&d.msn&&!isApple){cs.forEach(c=>c.postMessage({msnPush:d}));return}   // uygulama önündeyse içerideki bildirim yeter
    return self.registration.showNotification(d.title||'BABA.',{body:d.body||'',tag:d.tag||'baba',renotify:true,icon:'img/icon-192.png',badge:'img/icon-192.png',data:{url:d.url||'./#msn',msn:d.msn?1:0,k:d.k||''}});
  }))});
self.addEventListener('notificationclick',e=>{const nd=e.notification.data||{};if(nd.msn){e.notification.close();const base=(nd.url||'./').split('#')[0],u=base+(nd.k?'?ac='+encodeURIComponent(nd.k):'')+'#msn';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('focus' in c){c.postMessage({msnOpen:nd.k||''});return c.focus()}}return clients.openWindow(u)}));return}
  e.notification.close();const u=(e.notification.data&&e.notification.data.url)||'./#is';e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('focus' in c){c.navigate&&c.navigate(u);return c.focus()}}return clients.openWindow(u)}))});
