"use strict";
/* =====================================================================
   BABA. — modül yükleyici (BABA 2.0 · Aşama 03)
   Kabuk (core, auth, games ve birkaç küçük genel modül) index.html'de yüklenir; geri kalan modüller
   paketler hâlinde, gerektiği anda yüklenir:
   - Oturumsuz ziyaretçi: yalnız kabuk (+ #oyunlar ve oyun rotalarında "library").
   - Oturum açık kullanıcı: önce açılan sayfanın paketleri, sonra boşta kalan zamanda geri kalan her şey
     (modüller arası çalışma zamanı çağrıları böylece eskisi gibi çalışır).
   Dosya sırası, eski index.html sırasıyla aynıdır; ?v= sürümleri korunur.
   ===================================================================== */
const BABALoad = (() => {
  const B = {
    library: { js: ['js/game-cover-editor.js?v=101', 'js/oyunlar.js?v=56'], css: ['css/oyunlar.css?v=10'] },
    // Oturum açık sayfaların ortak stilleri (ana sayfa kartları, özellik sayfaları) de burada
    social: { js: ['js/daily.js?v=51', 'js/groups.js?v=52'], css: ['css/features.css?v=50', 'css/social-media.css?v=47', 'css/four-identities.css?v=48', 'css/all-category-motion.css?v=47', 'css/daily.css?v=52', 'css/groups.css?v=52'] },
    football: {
      js: ['js/draft-data.js?v=47', 'js/draft-nat.js?v=55', 'js/traits.js?v=62', 'js/club-id.js?v=60', 'js/career-ui.js?v=1', 'js/career-birthdates.js?v=3', 'js/career-2026-expansion.js?v=1', 'doksan/core/configuration.js?v=13', 'doksan/core/random-engine.js?v=1', 'doksan/simulation/league-engine.js?v=2', 'doksan/simulation/player-engine.js?v=1', 'doksan/simulation/match-engine.js?v=3', 'doksan/simulation/finance-engine.js?v=1', 'doksan/simulation/universe-engine.js?v=2', 'doksan/core/migration-manager.js?v=1', 'doksan/core/save-manager.js?v=1', 'doksan/presentation/logo.js?v=1', 'doksan/presentation/save-panel.js?v=1', 'doksan/presentation/club-card.js?v=1', 'doksan/presentation/player-attributes.js?v=1', 'doksan/presentation/finance-panel.js?v=1', 'js/career.js?v=93', 'js/football-hub.js?v=63', 'js/match3d.js?v=11', 'js/match2d.js?v=88', 'js/draft-physics.js?v=54', 'js/draft.js?v=70', 'js/scores.js?v=50'],
      css: ['css/draft-career.css?v=64', 'css/draft-manager.css?v=50', 'css/match2d.css?v=68', 'css/match3d.css?v=2', 'css/club-id.css?v=62', 'css/career.css?v=70', 'css/football-hub.css?v=63', 'css/draft-analytics.css?v=53', 'css/football-premium.css?v=8', 'css/career-plus.css?v=9', 'css/doksan-match.css?v=5', 'css/doksan-saves.css?v=3'],
    },
    dost: { js: ['js/dost-en.js?v=47', 'js/dost.js?v=47'], css: ['css/dost.css?v=48'] },
    is: { js: ['js/is.js?v=48'] },
    travel: { js: ['js/flights.js?v=48', 'js/travel.js?v=48'] },
    foto: { js: ['js/foto.js?v=47'] },
    cbn: { js: ['js/cbn/core.js?v=51', 'js/cbn/tasks.js?v=48', 'js/cbn/focus.js?v=1', 'js/cbn/notes.js?v=48', 'js/cbn/calendar.js?v=47', 'js/cbn/kit.js?v=47', 'js/cbn/life.js?v=47', 'js/cbn/money.js?v=47', 'js/cbn/work.js?v=47', 'js/cbn/sync.js?v=48', 'js/cbn/profile.js?v=52', 'js/cbn/home.js?v=50', 'js/cbn/settings.js?v=50'], css: ['css/cbn.css?v=58'] },
    ts: { js: ['js/ts.js?v=49'], css: ['css/ts.css?v=51'] },
    msn: { js: ['js/msn.js?v=48'], css: ['css/msn.css?v=60'] },
    kesfet: { js: ['js/gundem.js?v=47', 'js/lab.js?v=50', 'js/lab-runtime.js?v=3', 'js/play.js?v=47', 'js/akis.js?v=47'], css: ['css/lab-runtime.css?v=4'] },
    life: { js: ['js/life-game.js?v=55'], css: ['css/life-game.css?v=55'] },
    // BABA Game SDK köprüsü (Aşama 08): yalnız iframe oyunu açılınca, oyunla paralel yüklenir
    gamehost: { js: ['js/game-host.js?v=1'] },
  };
  // Tümünü yüklerken izlenen sıra (eski index.html sırası)
  const ALL = ['football', 'dost', 'is', 'travel', 'foto', 'cbn', 'ts', 'msn', 'kesfet', 'social', 'life', 'library', 'gamehost'];
  const ROUTES = {
    futbol: ['football'], draft: ['football'], career: ['football'], skor: ['football'],
    dost: ['dost'], is: ['is', 'travel'], seyahat: ['travel'], gezilerim: ['travel'], foto: ['foto'],
    ts: ['ts'], msn: ['msn'], gundem: ['kesfet'], lab: ['kesfet'], play: ['kesfet'], akis: ['kesfet'],
    'hayat-oyunu': ['football', 'travel', 'kesfet', 'life'], oyunlar: ['library'],
  };
  const done = new Set(), pending = new Map();

  function css(href) {
    return new Promise(res => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.setAttribute('href', href);   // index.html'e göre göreli (eski <link> ile aynı)
      l.onload = l.onerror = () => res(); document.head.appendChild(l);
    });
  }
  function js(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.setAttribute('src', src); s.async = false;
      s.onload = () => res(); s.onerror = () => rej(new Error('Yüklenemedi: ' + src)); document.body.appendChild(s);
    });
  }
  function loadBundle(name) {
    if (done.has(name)) return Promise.resolve();
    if (pending.has(name)) return pending.get(name);
    const b = B[name]; if (!b) return Promise.resolve();
    // Önce paketin CSS'i (biçimsiz arayüz görünmesin), sonra betikler sırayla
    const p = Promise.all((b.css || []).map(css))
      .then(() => (b.js || []).reduce((chain, f) => chain.then(() => js(f)), Promise.resolve()))
      .then(() => { done.add(name); pending.delete(name); }, e => { pending.delete(name); throw e; });
    pending.set(name, p); return p;
  }
  // Paketleri verilen sırayla yükler (aynı paket iki kez yüklenmez)
  function need(names) {
    names = [].concat(names || []).filter(n => !done.has(n));
    return names.reduce((chain, n) => chain.then(() => loadBundle(n)), Promise.resolve());
  }
  // Bir rota için eksik paketler. ctx: { user, owner, gameRoute }
  function forRoute(route, ctx) {
    const r = String(route || '').split('/')[0];
    const want = [];
    // Oyun rotalarında (iframe/satır içi oyun) yalnız kütüphane + rotanın kendi paketi: oyun açılırken ek yük yok
    if (ctx && ctx.gameRoute) want.push('library');
    else if (ctx && ctx.user) want.push('social', 'cbn');
    if (['kesfet', 'hayat', 'sosyal', 'ismerkez', 'today', 'backup'].includes(r)) want.push('social');
    if (r === 'cbn') want.push('cbn');
    (ROUTES[r] || []).forEach(n => want.push(n));
    return [...new Set(want)].filter(n => !done.has(n));
  }
  const playing = () => document.body.classList.contains('baba-play-route');
  const idle = fn => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 600));
  // Açılışta: eski satır içi başlangıç betiğinin Is.start / CBN.start çağrıları + boşta tam yükleme
  function boot() {
    const user = typeof App !== 'undefined' && App.user && App.user();
    const owner = typeof App !== 'undefined' && App.isOwner && App.isOwner();
    const start = () => {
      if (owner) need(['travel', 'is']).then(() => { try { Is.start(); } catch (e) {} }).catch(() => {});
      if (user) need(['cbn']).then(() => { try { CBN.start(); } catch (e) {} }).catch(() => {});
    };
    // Doğrudan bir oyunla açıldıysa CBN/İş başlangıcı oyundan çıkılana kadar bekler
    if (playing()) { const later = () => { if (playing()) return; removeEventListener('hashchange', later); setTimeout(start, 0); }; addEventListener('hashchange', later); }
    else start();
    if (user) { if (document.readyState === 'complete') warm(); else addEventListener('load', warm, { once: true }); }
  }
  // Oturum açıldıktan sonra (ör. PIN girişi) kalan paketleri boşta bir kez yükle
  let warmed = false, waiting = false, beforeWarm = null;   // beforeWarm: ilk çizim için yüklenen paketler (tanılama)
  function warm() {
    if (warmed) return;
    if (playing()) { if (!waiting) { waiting = true; addEventListener('hashchange', function again() { if (playing()) return; removeEventListener('hashchange', again); waiting = false; warm(); }); } return; }
    warmed = true; if (!beforeWarm) beforeWarm = [...done]; idle(() => { if (playing()) { warmed = false; warm(); return; } need(ALL).catch(() => {}); });
  }
  const loaded = () => [...done];
  const stats = () => ({ beforeWarm: beforeWarm && [...beforeWarm] });
  return { need, forRoute, boot, warm, loaded, stats, BUNDLES: B, ALL };
})();
