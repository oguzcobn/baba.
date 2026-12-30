"use strict";
/* =====================================================================
   BABA SAYFASI — şifreyle açılan yetişkin zekâ oyunları
   2048 · Sudoku · Mayın Tarlası · Blok Yığ
   Not: Şifre çocukların yanlışlıkla girmesini önlemek içindir; gerçek bir güvenlik değildir.
   ===================================================================== */
const App = (() => {
  const PIN_LEN = BABAAuth.PIN_LEN;   // PIN doğrulama js/auth.js'te (PBKDF2); buradaki cyrb yalnız davet kodları için
  const cyrb = (str, seed = 0) => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  let unlocked = false; try { unlocked = localStorage.getItem('baba_ok') === '1' || sessionStorage.getItem('baba_ok') === '1'; } catch (e) {}
  // misafir: sahibinin verdiği davet koduyla bu cihazda açılır
  const norm = n => String(n || '').trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
  const inviteCode = name => 'B-' + cyrb('baba-davet:' + norm(name)).slice(0, 6).toUpperCase();
  let guest = ls.get('baba_guest', null);
  if (guest && inviteCode(guest.name) !== guest.code) guest = null;
  /* davet bağlantısı (?davet=KOD&ad=AD ya da eski #davet=…): geçerliyse doğrudan davetli olarak açılır.
     Ana ekrana eklenen uygulama Safari'den ayrı hafıza kullandığı için davet adreste ve manifestte taşınır. */
  const fromUrl = () => { try { const s = new URLSearchParams(location.search), h = location.hash.match(/davet=([^&]+)&ad=([^&]+)/), c = s.get('davet') || (h && decodeURIComponent(h[1])), n = s.get('ad') || (h && decodeURIComponent(h[2])); return c && n ? { c: String(c).trim().toUpperCase(), n: String(n).trim().slice(0, 40) } : null; } catch (e) { return null; } };
  { const u = fromUrl(); if (u && !unlocked && inviteCode(u.n) === u.c && (!guest || guest.code !== u.c)) { guest = { name: u.n, code: u.c, at: Date.now() }; ls.set('baba_guest', guest); } }
  let manBase = null, manUrl = null;
  async function setManifest(start) {
    const link = document.querySelector('link[rel=manifest]'); if (!link) return;
    if (manUrl) { URL.revokeObjectURL(manUrl); manUrl = null; }
    if (!start) { link.setAttribute('href', 'manifest.webmanifest'); return; }
    try {
      if (!manBase) manBase = await (await fetch('manifest.webmanifest', { cache: 'no-cache' })).json();
      const dir = location.origin + location.pathname.replace(/[^/]*$/, ''), m = JSON.parse(JSON.stringify(manBase));
      m.start_url = start; m.scope = dir; (m.icons || []).forEach(i => { i.src = new URL(i.src, dir).href; });
      manUrl = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' })); link.setAttribute('href', manUrl);
    } catch (e) {}
  }
  let manFor = '';
  function guestUrl() {
    if (guest && !unlocked) {
      const q = '?davet=' + encodeURIComponent(guest.code) + '&ad=' + encodeURIComponent(guest.name);
      if (location.search !== q) history.replaceState(null, '', location.pathname + q + location.hash);
      if (manFor !== q) { manFor = q; setManifest(location.origin + location.pathname + q); }
    } else if (manFor) { manFor = ''; setManifest(null); }
  }
  /* Erişim modeli: ilk girişte herkese animasyonlu BABA. giriş ekranı gösterilir.
     - Admin (6 haneli PIN): tam erişim + kendi "cbn" veritabanı (kayıtlar kalıcı).
     - Davetli (davet kodu): kişisel misafir erişimi + kendi "cbn-g-<kod>" veritabanı.
     - Misafir ("Misafir olarak devam et"): oturum süresince açık alanlar + "cbn-misafir". */
  let guestEntered = false; try { guestEntered = sessionStorage.getItem('baba_entered') === '1'; } catch (e) {}
  const isOwner = () => unlocked, isGuest = () => !unlocked, canIn = () => unlocked || !!guest || guestEntered;
  const PUBLIC_USER = { name: 'Misafir', key: 'misafir' };
  const OWNER_ONLY = ['is', 'erisim', 'ts'];
  const OWNER_GAMES = BABAAuth.OWNER_GAMES;   // yalnız sahibin görüp oynayabildiği oyunlar (js/auth.js)
  const visibleGames = () => isOwner() ? GAMES : GAMES.filter(g => !OWNER_GAMES.includes(g.id));
  // Public links grant access to the games catalogue and listed games only.
  // Never set the owner PIN session or create an invitation for anonymous players.
  const publicGameRoute = r => r === 'oyunlar' || (GAMES.some(g => g.id === r) && !OWNER_GAMES.includes(r));
  function publicGameChrome(active) {
    document.body.classList.toggle('public-games', active);
    const logo = document.querySelector('header.nav .logo');
    if (logo) logo.setAttribute('href', active ? '#oyunlar' : '#');
    if (active) {
      document.getElementById('bbMobileNav')?.remove();
      document.body.classList.remove('guest', 'hb-mode');
    }
  }
  const publicStyle = document.createElement('style');
  publicStyle.textContent = 'body.public-games header.nav .nav-links a:not([data-r="oyunlar"]),body.public-games #quickNavBtn,body.public-games #lockBtn,body.public-games #bbMobileNav,body.public-games a[href="#skor"],body.public-games .owner-only{display:none!important}';
  document.head.appendChild(publicStyle);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const root = () => document.getElementById('view');
  let cleanup = [];
  const onLeave = f => cleanup.push(f);
  function leave() { cleanup.forEach(f => { try { f(); } catch (e) {} }); cleanup = []; }
  const click = () => Snd.click();
  const blip = (f, d, v) => Snd.note(f, d || .08, 'triangle', v || .05);

  /* Full screen belongs to each football game, not the global app header.
     iOS browsers without an element Fullscreen API use an in-page fallback. */
  function footballFullscreen(page) {
    if (!page) return;
    const button = page.querySelector('[data-football-fullscreen]');
    if (!button) return;
    const nativeActive = () => document.fullscreenElement === page || document.webkitFullscreenElement === page;
    const fallbackActive = () => page.classList.contains('football-fullscreen-fallback');
    const active = () => nativeActive() || fallbackActive();
    const sync = () => {
      const on = active();
      const svg = d => '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:6px"><path d="' + d + '"/></svg>';
      button.innerHTML = on ? svg('M6 6l12 12M18 6L6 18') + T('Tam ekrandan çık', 'Exit full screen') : svg('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5') + T('Tam ekran', 'Full screen');
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', on ? T('Tam ekrandan çık', 'Exit full screen') : T('Tam ekran', 'Full screen'));
      button.title = button.getAttribute('aria-label');
    };
    const fallback = on => {
      page.classList.toggle('football-fullscreen-fallback', on);
      document.body.classList.toggle('football-fullscreen-open', on);
      sync();
    };
    const exit = () => {
      if (fallbackActive()) fallback(false);
      if (nativeActive()) {
        const quit = document.exitFullscreen || document.webkitExitFullscreen;
        if (quit) Promise.resolve(quit.call(document)).catch(() => {});
      }
    };
    button.addEventListener('click', async () => {
      click();
      if (active()) { exit(); sync(); return; }
      const request = page.requestFullscreen || page.webkitRequestFullscreen;
      if (request) {
        try {
          await Promise.resolve(request.call(page));
          if (nativeActive()) { sync(); return; }
        } catch (_) { /* Fall back on iOS / unsupported embedded browsers. */ }
      }
      fallback(true);
    });
    const onKeydown = e => { if (e.key === 'Escape' && fallbackActive()) exit(); };
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    onLeave(() => {
      document.removeEventListener('keydown', onKeydown);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      exit();
      document.body.classList.remove('football-fullscreen-open');
    });
    sync();
  }

  /* ---------------- PIN kilidi ---------------- */
  function pinPad(title, onOk, opts = {}) {
    const ov = document.createElement('div'); ov.className = 'bb-pin-ov';
    ov.innerHTML = `<div class="bb-pin"><div class="bb-lock">🔒</div><h3>${title}</h3><div class="bb-dots">${'<i></i>'.repeat(PIN_LEN)}</div><p class="bb-msg">${opts.msg || T('6 haneli şifreyi gir', 'Enter your 6-digit PIN')}</p>
      <div class="bb-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '✖', 0, '⌫'].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div></div>`;
    document.body.appendChild(ov);
    let v = ''; const dots = ov.querySelectorAll('.bb-dots i'), msg = ov.querySelector('.bb-msg');
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < v.length));
    const close = () => ov.remove();
    ov.querySelectorAll('.bb-keys button').forEach(b => b.onclick = () => {
      const k = b.dataset.k; click();
      if (k === '✖') { close(); if (opts.onCancel) opts.onCancel(); return; }
      if (k === '⌫') { v = v.slice(0, -1); paint(); return; }
      if (v.length >= PIN_LEN) return; v += k; paint();
      if (v.length === PIN_LEN) setTimeout(async () => {
        const pinBox = ov.querySelector('.bb-pin'); pinBox.classList.add('busy'); msg.textContent = T('Kontrol ediliyor…', 'Checking…');
        const r = await onOk(v); pinBox.classList.remove('busy');
        if (r === true) { close(); }
        else { pinBox.classList.add('bad'); msg.textContent = r || T('Şifre yanlış, tekrar dene', 'Wrong PIN, please try again'); setTimeout(() => pinBox.classList.remove('bad'), 450); v = ''; paint(); }
      }, 120);
    });
    const kd = e => { if (/^[0-9]$/.test(e.key)) ov.querySelector(`[data-k="${e.key}"]`).click(); else if (e.key === 'Backspace') ov.querySelector('[data-k="⌫"]').click(); else if (e.key === 'Escape') ov.querySelector('[data-k="✖"]').click(); };
    addEventListener('keydown', kd); const obs = new MutationObserver(() => { if (!ov.isConnected) { removeEventListener('keydown', kd); obs.disconnect(); } }); obs.observe(document.body, { childList: true });
  }
  let locking = false;
  async function completeAdminLogin() {
    if (typeof CBN !== 'undefined' && CBN.beforeSwitch) await CBN.beforeSwitch();
    unlocked = true; guestEntered = false;
    try { localStorage.setItem('baba_ok', '1'); sessionStorage.setItem('baba_ok', '1'); sessionStorage.removeItem('baba_entered'); } catch (e) {}
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
    try {
      if (typeof BABALoad !== 'undefined') await BABALoad.need(['cbn']);
      if (typeof CBN !== 'undefined' && CBN.ready) await CBN.ready();
    } catch (e) {}
    if (typeof BABALoad !== 'undefined') BABALoad.need(['travel', 'is']).then(() => { try { if (typeof Is !== 'undefined') Is.start(); } catch (e) {} }).catch(() => {});
  }
  function askOpen() {
    pinPad('BABA.', async pin => {
      const res = await BABAAuth.verifyPin(pin);
      if (!res.ok) {
        const wait = res.waitMs > 0 ? Math.ceil(res.waitMs / 1000) : 0;
        if (wait) return T(`Çok fazla deneme. ${wait} sn sonra tekrar dene`, `Too many attempts. Try again in ${wait}s`);
        return T('Şifre yanlış, tekrar dene', 'Wrong PIN, please try again');
      }
      await completeAdminLogin();
      render();
      toast(T('Admin girişi açıldı · kayıtların yüklendi', 'Admin signed in · your records are loaded'));
      return true;
    });
  }
  function changePin() {
    pinPad(T('Yeni şifre', 'New PIN'), p1 => {
      setTimeout(() => pinPad(T('Yeni şifreyi tekrar gir', 'Enter the new PIN again'), async p2 => { if (p1 !== p2) return T('İki şifre aynı değil', 'The two PINs don’t match'); if (!(await BABAAuth.setDevicePin(p1))) return T('Şifre kaydedilemedi', 'Could not save the PIN'); toast(T('🔐 Şifre değiştirildi', '🔐 PIN changed')); return true; }), 50);
      return true;
    }, { msg: T('Bu cihazda kullanılacak yeni 6 haneli şifre', 'New 6-digit PIN for this device') });
  }
  async function lock() {
    if (locking) return;
    locking = true;
    try {
      if (typeof CBN !== 'undefined' && CBN.beforeSwitch) await CBN.beforeSwitch();
      unlocked = false; guestEntered = false;
      try { localStorage.removeItem('baba_ok'); sessionStorage.removeItem('baba_ok'); sessionStorage.removeItem('baba_entered'); } catch (e) {}
      if (location.hash) location.hash = ''; else render();
      toast(T('Admin kilitlendi · kayıtların güvende', 'Admin locked · your records are safe'));
    } finally { locking = false; }
  }
  async function guestOut() {
    if (typeof CBN !== 'undefined' && CBN.beforeSwitch) await CBN.beforeSwitch();
    guest = null; guestEntered = false;
    try { localStorage.removeItem('baba_guest'); sessionStorage.removeItem('baba_entered'); } catch (e) {}
    history.replaceState(null, '', location.pathname); manFor = 'x'; guestUrl(); render();
  }
  function syncLockBtn() {
    const b = document.getElementById('lockBtn'); if (!b) return;
    if (isOwner()) { b.dataset.tr = 'Kilitle'; b.dataset.en = 'Lock'; }
    else if (guest) { b.dataset.tr = 'Çıkış'; b.dataset.en = 'Sign out'; }
    else { b.dataset.tr = 'Giriş'; b.dataset.en = 'Sign in'; }
    b.textContent = I18N.lang === 'en' ? b.dataset.en : b.dataset.tr;
  }
  function toast(t) { const d = document.createElement('div'); d.className = 'bb-toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); }

  /* ---------------- menü ---------------- */
  const GAMES = [
    { id: 'runa', name: ['RUNA’NIN İZİNDE. — Viking Macerası', 'TRAIL OF RUNA. — Viking Adventure'], tags: [['Aksiyon', 'Action'], ['Hikâye', 'Story'], ['3D', '3D']], best: () => T('9 bölüm · yoldaş kurt', '9 chapters · companion wolf') },
    { id: 'trabzon-bisiklet', name: ['VİRA • Bisikletle Trabzon', 'VİRA • Trabzon by Bike'], tags: [['3D Bisiklet', '3D Cycling'], ['Keşif', 'Explore'], ['Trabzon', 'Trabzon']], best: () => T('79 durak · Kuryelik, balıkçılık ve sürüş', '79 stops · Deliveries, fishing and driving') },
    { id: 'solaris', name: ['SOLARIS. — Güneş Sistemi','SOLARIS. — Solar System'], tags: [['Simülasyon','Simulation'], ['Uzay','Space'], ['3D','3D']], best: () => T('Gezegen keşfi · Uzay uçuşu','Planet exploration · Spaceflight') },
    { id: 'piksel-kupa-27', name: ['Piksel Kupa 27','Pixel Cup 27'], tags: [['Futbol','Football'], ['Arcade','Arcade'], ['İki kişilik','Two-player']], best: () => T('Tek maç · Turnuva','Single match · Cup') },
    { id: 'gokyuzunun-son-carklari', name: ['Gökyüzünün Son Çarkları', 'The Last Gears of the Sky'], tags: [['Aksiyon','Action'], ['İnşa','Building'], ['3D','3D']], best: () => T('Savaş makinesi · 3D','War machine · 3D') },
    { id: 'gezi', name: ['GEZİ. — Zen Şehir Yürüyüşleri', 'GEZİ. — Zen City Walks'], tags: [['Keşif','Explore'], ['Şehirler','Cities'], ['Zen','Zen']], best: () => T('13 şehir · 73 sahne','13 cities · 73 scenes') },
    { id: 'mahalle', name: ['Mahalle — Klasik Sanal Dünya', 'Mahalle — Classic Social World'], tags: [['Sosyal','Social'], ['Trabzon','Trabzon'], ['Keşif','Explore']], best: () => T('Trabzon Sokağı · 4 Bölge','Trabzon Street · 4 districts') },
    { id: 'ninja-rift', name: ['Multiverse Clash','Multiverse Clash'], tags: [['Aksiyon','Action'], ['Platform','Platform'], ['Arcade','Arcade']], best: () => T('7 karakter · 10 bölüm','7 heroes · 10 stages') },
    { id: 'trabzon-drive-3d', name: ['Trabzon Drive 3D — Sürüş & Drift', 'Trabzon Drive 3D — Driving & Drift'], tags: [['Simülasyon','Simulation'], ['Drift','Drift'], ['Trabzon','Trabzon']], best: () => { try { const b = +(localStorage.getItem('trabzon_drive_best_drift_v1') || 0); return b > 0 ? T('Drift ' + b.toLocaleString(I18N.locale), 'Drift ' + b.toLocaleString(I18N.locale)) : T('10 araç · Trabzon', '10 cars · Trabzon'); } catch (_) { return T('10 araç · Trabzon', '10 cars · Trabzon'); } } },
    { id: 'demir-cephe', name: ['DEMİR CEPHE — 3D Taktik Strateji', 'DEMİR CEPHE — 3D Tactical Strategy'], tags: [['Strateji','Strategy'], ['Gerçek zamanlı','Real-time'], ['3D','3D']], best: () => T('Yeni','New') },
    { id: 'akyazi', name: ['Akyazı — Trabzonspor Başkanı','Akyazı — Club President'], tags: [['Simülasyon','Simulation'],['Futbol','Football'],['3D','3D']], best: () => '34 hafta' },
    { id: 'apex-gp', name: ['APEX GP — 3D Yarış Simülasyonu', 'APEX GP — 3D Racing Simulator'], tags: [['Simülasyon','Simulation'], ['Yarış','Racing'], ['3D','3D']], best: () => T('5 pist','5 tracks') },
    { id: 'impact', name: ['IMPACT. — Araç Kaza Simülatörü', 'IMPACT. — Vehicle Crash Simulator'], tags: [['Simülasyon','Simulation'], ['Araç fiziği','Vehicle physics'], ['3D','3D']], best: () => T('Çarpışma laboratuvarı','Crash test lab') },
    { id: 'yorunge', name: ['YÖRÜNGE 2.5D — Uzay Simülatörü', 'YÖRÜNGE 2.5D — Space Simulator'], tags: [['Simülasyon','Simulation'], ['Uzay','Space'], ['2.5D','2.5D']], best: () => T('Yeni','New') },
    {id:'iki-milyarin-golgesi',name:['İki Milyarın Gölgesi','İki Milyarın Gölgesi'],tags:[['Yaşam simülasyonu','Life simulation'],['Bilimkurgu','Science fiction']],best:()=>T('24 bölüm','24 chapters')},
    {id:'sisli-yokus',name:['Sisli Yokuş','Sisli Yokuş'],tags:[['Görsel roman','Visual novel'],['Trabzon','Trabzon']],best:()=>T('35 bölüm','35 chapters')},
    {id:'solstice-swell',name:['Solstice Swell — 3D Sörf','Solstice Swell — 3D Ocean Surfing'],tags:[['Simülasyon','Simulation'],['Sörf','Surfing'],['Huzur','Relaxing']],best:()=>T('4 kıyı · 3D','4 coastlines · 3D')},
    {id:'kar',name:['KAR. — Alpin Kayak','KAR. — Alpine Skiing'],tags:[['Simülasyon','Simulation'],['Kayak','Skiing']],best:()=>T('3 kar koşulu · 3D','3 snow conditions · 3D')},
    { id:'modern-age-2026',name:['Modern Age: 2026','Modern Age: 2026'],tags:[['Strateji','Strategy'],['Gerçek zamanlı','Real-time']],best:()=>T('6 ülke','6 nations') },
    { id:'ambermere',name:['Ambermere — Gün Batımında Balıkçılık','Ambermere — Sunset Fishing'],tags:[['Simülasyon','Simulation'],['Balıkçılık','Fishing']],best:()=>T('30 tür','30 species') },
    { id:'element',name:['ELEMENT. — Fizik Laboratuvarı','ELEMENT. — Physics Lab'],tags:[['Simülasyon','Simulation'],['Sandbox','Sandbox'],['Fizik','Physics']],best:()=>T('37 madde','37 materials') },
    { id: 'subterra', name: ['SUBTERRA. — Dev Solucan Saldırısı', 'SUBTERRA. — Giant Worm Attack'], tags: [['Aksiyon','Action'],['2.5D','2.5D'],['Fare ile','Mouse']], best: () => { const b = +(localStorage.getItem('baba_subterra_score') || 0); return b ? T('Rekor ' + b + ' puan', 'Best ' + b + ' pts') : T('6 bölüm + sonsuz', '6 levels + endless'); } },
    { id:'hayat-oyunu',name:['HAYAT. — Gerçek Yaşam','LIFE. — Life Simulator'],tags:[['Simülasyon','Simulation'],['Kariyer','Career'],['İlişkiler','Relationships']],best:()=>T('Kendi hikâyeni yaz','Write your story') },
    { id: 'futbol', name: ['Futbol — Tarafını Seç', 'Football — Pick Your Side'], tags: [['Draft', 'Draft'], ['Kariyer', 'Career'], ['2D maç', '2D match']], best: () => T('2 mod', '2 modes') },
    { id: 'career', name: ['DOKSAN. — Menajerlik Kariyeri', 'DOKSAN. — Manager Career'], tags: [['Kariyer', 'Career'], ['Transfer', 'Transfers'], ['Canlı maç', 'Live match']], best: () => { try { const s = JSON.parse(localStorage.getItem('baba_career_save')); return s ? T(`Sezon ${s.season} · H${Math.min(s.week + 1, 34)}`, `Season ${s.season} · W${Math.min(s.week + 1, 34)}`) : T('Yeni', 'New'); } catch (e) { return ''; } } },
    { id: 'draft', name: 'Süper Lig Draft', tags: [['Futbol', 'Football'], ['18 kulüp', '18 clubs'], ['İstatistik', 'Stats']], best: () => ls.get('draft_best', 0) + T(' p', ' pts') },
    { id: 'vadi', name: 'Empires of the Valley', tags: [['Strateji', 'Strategy'], ['Şehir kurma', 'City-building']], best: () => T('3 Bölümlük Sefer', 'Three-Chapter Campaign') },
    { id: 'runaway-cheese', name: ['Peynir Kaçışı 3D', 'Cheese Escape 3D'], tags: [['3D Arcade', '3D Arcade'], ['Fizik', 'Physics'], ['Kovalamaca', 'Chase']], best: () => { try { const v = Number(localStorage.getItem('baba_cheese_best') || 0); return v > 0 ? v + ' m' : T('Yeni', 'New'); } catch (e) { return T('Yeni', 'New'); } } },
    { id: 'sis-hatti', name: ['SİS HATTI. — 02:17', 'FOG LINE. — 02:17'], tags: [['Pixel Art', 'Pixel Art'], ['Hikâye', 'Story'], ['Gizem', 'Mystery']], best: () => { try { const data=JSON.parse(localStorage.getItem('baba_sis_hatti_v1') || '{}'); return data.ending ? T('Hikâye bitti', 'Story completed') : T('4 farklı son', '4 endings'); } catch (_) { return T('4 farklı son', '4 endings'); } } },
    { id: 'pirate', name: ['PIRATE. — Korsan Deniz Savaşı', 'PIRATE. — Caribbean Naval Battle'], tags: [['Korsan', 'Pirate'], ['Deniz savaşı', 'Naval combat'], ['3D', '3D']], best: () => T('Yeni', 'New') },
    { id: 'jack-boston', name: ['JACK. — Boston\'a Giden Yol', 'JACK. — The Road to Boston'], tags: [['Hikâye', 'Story'], ['Açık dünya', 'Open world'], ['2.5D', '2.5D']], best: () => { try { const d = JSON.parse(localStorage.getItem('jack_boston_save_v1') || 'null'); return d && d.story ? T(`Bölüm ${d.story.act}`, `Chapter ${d.story.act}`) : T('Yeni', 'New'); } catch (_) { return T('Yeni', 'New'); } } },
    { id: 'frontline', name: ['FRONTLINE. — Taktik 3D Savaş', 'FRONTLINE. — Tactical 3D Warfare'], tags: [['FPS', 'FPS'], ['3D', '3D'], ['Fetih · TDM', 'Conquest · TDM']], best: () => T('4 harita · 4 mod', '4 maps · 4 modes') },
    { id: 'ay1', name: ['AY-1 — Ay Görevi Simülatörü', 'AY-1 — Moon Mission Simulator'], tags: [['Uzay', 'Space'], ['3D', '3D'], ['Apollo 11', 'Apollo 11']], best: () => T('25 bölüm · 12 kamera', '25 chapters · 12 cameras') },
    { id: 'kadim-yarik', name: ['Kadim Yarık: Çoklu Evren', 'Ancient Rift: Multiverse'], tags: [['Aksiyon-platform', 'Action platformer'], ['Boss savaşı', 'Boss fights'], ['23 kahraman', '23 heroes']], best: () => { try { const n = (JSON.parse(localStorage.getItem('kadim_yarik_save_v1') || '{}').clearedStages || []).length; return n ? T(`Bölüm ${n}/4`, `Chapter ${n}/4`) : T('Yeni', 'New'); } catch (_) { return T('Yeni', 'New'); } } },
    { id: 'uc-diyar', name: ['Üç Diyar', 'Three Realms'], tags: [['Kart savaşı', 'Card battle'], ['3D', '3D'], ['72 kart', '72 cards']], best: () => { try { const k = JSON.parse(localStorage.getItem('uc_diyar_v1') || 'null'); return k && k.mac ? T(`${k.yildiz} yıldız`, `${k.yildiz} stars`) : T('Yeni', 'New'); } catch (_) { return T('Yeni', 'New'); } } },
    { id: 'koz-ile-ayaz', name: ['Köz ile Ayaz', 'Ember and Frost'], tags: [['Kılıç düellosu', 'Sword duel'], ['3D', '3D'], ['Hikâye', 'Story']], best: () => { try { const r = JSON.parse(localStorage.getItem('koz.yol') || 'null'), d = JSON.parse(localStorage.getItem('koz.done') || '[]'); return r ? T(`Kapı ${r.st + 1}/6`, `Gate ${r.st + 1}/6`) : d.length ? T('Yol bitti', 'Road completed') : T('Yeni', 'New'); } catch (_) { return T('Yeni', 'New'); } } },
    { id: 'colde-yolcu', name: ['Çölde Yalnız Yolcu', 'Lone Traveller in the Desert'], tags: [['Hikâye', 'Story'], ['3D', '3D'], ['Asa dövüşü', 'Staff combat']], best: () => { try { const d = JSON.parse(localStorage.getItem('col_yolcu_story_v1') || 'null'); return !d ? T('Yeni', 'New') : d.done ? T('Hikâye bitti', 'Story completed') : T(`Bölüm ${d.ch + 1}/7`, `Chapter ${d.ch + 1}/7`); } catch (_) { return T('Yeni', 'New'); } } },
    { id: 'kokturk', name: ['KÖK TÜRK — Göktürk Kağanlığı', 'KÖK TÜRK — The Göktürk Khaganate'], tags: [['Tarih RPG', 'History RPG'], ['3D', '3D'], ['MS 545–630', 'AD 545–630']], best: () => T('Bozkır seferi · kuşatma', 'Steppe campaign · siege') },
    { id: 'touchline', name: ['TOUCHLINE. — İzometrik 3D Futbol', 'TOUCHLINE. — Isometric 3D Football'], tags: [['Futbol', 'Football'], ['3D', '3D'], ['5v5 – 11v11', '5v5 – 11v11']], best: () => { try { const d = JSON.parse(localStorage.getItem('touchline_progression_v1') || 'null'); const s = d && d.stats; return s && s.matchesPlayed ? T(`${s.matchesPlayed} maç · ${s.wins} galibiyet`, `${s.matchesPlayed} matches · ${s.wins} wins`) : T('10 mod · 6 stadyum', '10 modes · 6 stadiums'); } catch (_) { return T('10 mod · 6 stadyum', '10 modes · 6 stadiums'); } } },
    { id: 'falcon', name: ['FALCON — Uçuş Simülatörü', 'FALCON — Flight Simulator'], tags: [['3D', '3D'], ['Uçuş sim', 'Flight sim'], ['WebGL', 'WebGL']], best: () => { try { const p = JSON.parse(localStorage.getItem('falcon.progress.v1') || 'null'); return p && p.log && p.log.length ? T(`${p.log.length} uçuş`, `${p.log.length} flights`) : T('13 görev · uçuş okulu', '13 missions · flight school'); } catch (_) { return T('13 görev · uçuş okulu', '13 missions · flight school'); } } },
    { id: 'kafa-travma', name: ['Kafa Travması Simülatörü', 'Head Injury Simulator'], tags: [['Bilim', 'Science'], ['Biyomekanik', 'Biomechanics'], ['İSG', 'Safety']], best: () => T('Eğitim amaçlı biyomekanik model','Educational biomechanics model') },
    { id: 'human', name: ['HUMAN. — Dijital İnsan', 'HUMAN. — Digital Human'], tags: [['3D', '3D'], ['WebGL', 'WebGL'], ['Stüdyo', 'Studio']], best: () => T('Gerçekçi 3D yüz stüdyosu','Photoreal 3D face studio') },
    { id: 'living-island', name: ['ERGÜN’ÜN ÇİFTLİĞİ — Living Island', 'ERGÜN’S FARM — Living Island'], tags: [['2.5D', '2.5D'], ['Çiftlik', 'Farming'], ['Huzur', 'Cozy']], best: () => T('Yaşayan ada','Living island') },
    { id: 'koy', name: ['KÖY. — İskoç Yayla Bahçesi', 'VILLAGE. — Scottish Highland Garden'], tags: [['3D Yaşam', '3D Life'], ['Huzur', 'Relaxing'], ['Glencoe', 'Glencoe']], best: () => T('Glenmore · 3D', 'Glenmore · 3D') },
    { id: 'surus', name: ['PARK. — Konyaaltı', 'PARK. — Konyaaltı'], tags: [['Park', 'Parking'], ['Simülasyon', 'Simulation']], best: () => T('6 bölüm · C32 AMG', '6 levels · C32 AMG') },
    { id: 'pelagos', name: ['PELAGOS. — Suya Giriş Fizik Laboratuvarı', 'PELAGOS. — Water Entry Physics Lab'], tags: [['Fizik', 'Physics'], ['Akışkan', 'Fluid'], ['WebGL2', 'WebGL2']], best: () => T('6 araç · balina, yunus, köpekbalığı', '6 boats · whale, dolphins, shark') },
    { id: 'serpentia', name: ['SERPENTIA. — 3D Yılan & Doğa', 'SERPENTIA. — 3D Snake & Nature'], tags: [['Simülasyon', 'Simulation'], ['Doğa', 'Nature'], ['3D', '3D']], best: () => T('10 tür · 4 doğa', '10 species · 4 habitats') },
    { id: 'yasam', name: ['YAŞAM. — İskeletli Canlılar Vadisi', 'LIFE. — Valley of Rigged Creatures'], tags: [['Simülasyon', 'Simulation'], ['UniRig', 'UniRig'], ['3D', '3D']], best: () => T('UniRig · canlı ekosistem', 'UniRig · living ecosystem') },
    { id: 'akvaryum', name: ['AKVARYUM. — Suluboya Balık Biyomekaniği', 'AQUARIUM. — Watercolour Fish Biomechanics'], tags: [['Simülasyon', 'Simulation'], ['Biyomekanik', 'Biomechanics'], ['Huzur', 'Relaxing']], best: () => { try { const d = JSON.parse(localStorage.getItem('baba-akvaryum-v2') || 'null'); return d && d.fish ? T(`${d.fish.length} balık`, `${d.fish.length} fish`) : T('14 tür', '14 species'); } catch (_) { return T('14 tür', '14 species'); } } },
    { id: 'dune', name: ['DUNE. — Çöl Off-Road Sürüşü', 'DUNE. — Desert Off-Road Driving'], tags: [['Sürüş', 'Driving'], ['Açık dünya', 'Open world'], ['2.5D', '2.5D']], best: () => T('Garaj · 4×4 fizik', 'Garage · 4×4 physics') },
    { id: 'mudafi', name: ['MÜDAFİ. — Ağır Ceza Dosyası', 'MÜDAFİ. — Criminal Defense Case'], tags: [['Hukuk','Law'],['Hikâye','Story'],['3D','3D']], best: () => T('Liman Gecesi · 5 son', 'Harbour Night · 5 endings') },
    { id: 'mete-cubugu', name: ['Mete\'nin Çubuğu', 'Mete\'nin Çubuğu'], tags: [['Zanaat','Craft'],['Tarih','History'],['3D','3D']], best: () => T('7 kılıç · Bedesten mezadı', '7 swords · Bedesten auction') },
    { id: 'kartal', name: ['ALTIN KARTAL. — Uçuş & Avlanma Simülasyonu', 'GOLDEN EAGLE. — Flight & Hunting Sim'], tags: [['Simülasyon','Simulation'],['Doğa','Nature'],['3D','3D']], best: () => T('6-DoF uçuş · av · yuva', '6-DoF flight · hunt · nest') },
    { id: 'astra-orbit', name: ['ASTRA ORBIT. — Uzay Sektör Savaşı', 'ASTRA ORBIT. — Space Sector War'], tags: [['Uzay','Space'],['2.5D','2.5D'],['Aksiyon','Action']], best: () => { const b = +(localStorage.getItem('astra_orbit_25d_best') || 0); return b ? T('Rekor ' + b, 'Best ' + b) : T('4 sektör · 8 düşman', '4 sectors · 8 enemies'); } },
    { id: 'operasyon-hatti', name: ['OPERASYON HATTI. — Taktik 3D FPS', 'OPERATION LINE. — Tactical 3D FPS'], tags: [['FPS', 'FPS'], ['Taktik', 'Tactical'], ['3D', '3D']], best: () => T('4 bölge · 3 silah', '4 zones · 3 weapons') },
    { id: 'simitci', name: ['SİMİTÇİ. — Uzun Sokak Tycoon', 'SIMIT. — Uzun Sokak Tycoon'], tags: [['Tycoon', 'Tycoon'], ['2.5D izometrik', '2.5D isometric'], ['Trabzon', 'Trabzon']], best: () => T('9 görev · kortej', '9 missions · fan march') },
    { id: 'yelken', name: ['YELKEN. — Optimist Yelken Simülasyonu', 'SAIL. — Optimist Sailing Simulator'], tags: [['3D Yelken', '3D Sailing'], ['Fizik', 'Physics'], ['Trabzon', 'Trabzon']], best: () => T('Yarış modu · 5 karakter', 'Race mode · 5 characters') },
    { id: 'geko-bahcesi', name: ['GEKO BAHÇESİ. — 3D Canlı Teraryum', 'GECKO GARDEN. — Living 3D Terrarium'], tags: [['Simülasyon', 'Simulation'], ['15 tür', '15 species'], ['Huzur', 'Relaxing']], best: () => T('15 tür · 4 biyom', '15 species · 4 biomes') },
    { id: 'lanternlight', name: ['LANTERNLIGHT. — Gece Hayatta Kalma', 'LANTERNLIGHT. — Night Survival'], tags: [['Hayatta kalma', 'Survival'], ['Kariyer · Üs', 'Career · Base'], ['3D PBR', '3D PBR']], best: () => { try { const d = JSON.parse(localStorage.getItem('ll_career') || 'null'); return d ? T(`Gece ${d.night}`, `Night ${d.night}`) : T('Yeni', 'New'); } catch (_) { return T('Yeni', 'New'); } } },
    { id: 'yayla-savunmasi', name: ['Trabzon Yayla Savunması', 'Trabzon Highland Defense'], tags: [['Kule Savunma', 'Tower Defense'], ['3D PBR', '3D PBR'], ['Karadeniz', 'Black Sea']], best: () => T('10 dalga · 3D', '10 waves · 3D') },
    { id: 'amsterdam-coffeeshop', name: ['AMSTERDAM. — Coffeeshop İmparatorluğu', 'AMSTERDAM. — Coffeeshop Empire'], tags: [['Market simülasyonu', 'Store sim'], ['3D birinci şahıs', '3D first person'], ['39 karakter', '39 characters']], best: () => T('Jordaan · 3D · +18', 'Jordaan · 3D · 18+') },
    { id: 'pitch', name: ['PITCH.', 'PITCH.'], tags: [['Futbol','Football'], ['1v1 – 11v11','1v1 – 11v11'], ['Yerel','Local']], best: () => T('8 saha','8 arenas') },
    { id: 'kafa-topu', name: ['Kafa Topu: Süper Lig', 'Sports Heads: Süper Lig'], tags: [['Futbol', 'Football'], ['Süper Lig', 'Süper Lig'], ['1v1 / 2P', '1v1 / 2P']], best: () => { const b = ls.get('bb_best_kafa_topu', 0); return b ? b + T(' Kupa', ' Cups') : T('Yeni', 'New'); } },
    { id: 'gunblood', name: ["Gunblood: Düello","Gunblood: Duel"], tags: [["Düello","Duel"],["Western","Western"],["Refleks","Reflexes"]], best: () => T('Yeni oyun', 'New game') },
    { id: 'wild-ones-world', name: ["Wild Ones: World Edition","Wild Ones: World Edition"], tags: [["Topçu","Artillery"],["15 karakter","15 characters"],["Dünya","World"]], best: () => T('Yeni oyun', 'New game') },
    { id: 'yilan-arenasi', name: ['Yılan Arenası (Slither.io)', 'Snake Arena (Slither.io)'], tags: [['Arcade', 'Arcade'], ['Arena', 'Arena'], ['Neon', 'Neon']], best: () => { const b = ls.get('bb_best_yilan_arenasi', 0); return b ? b.toLocaleString(I18N.locale) : '—'; } },
    { id: 'hungry-shark', name: ['Aç Köpekbalığı', 'Hungry Shark'], tags: [['Arcade', 'Arcade'], ['Okyanus', 'Ocean'], ['Hayatta Kalma', 'Survival']], best: () => { const b = ls.get('bb_best_hungry_shark', 0); return b ? b.toLocaleString(I18N.locale) : '—'; } },
    { id: 'rota-conference', name: ['ROTA. — Denizcilik Konferansı', 'ROTA. — Maritime Conference'], tags: [['Simülasyon', 'Simulation'], ['Etkinlik Yönetimi', 'Event Management'], ['Operasyon', 'Operations']], best: () => { const r = ls.get('rota_conference_records_v2', null); return r?.bestScore ? r.bestScore + T(' puan', ' points') : T('Yeni görev', 'New mission'); } },
    { id: 'dsan-shipyard', name: ['Damen Tersane Tycoon', 'Damen Shipyard Tycoon'], tags: [['3D Yönetim', '3D Management'], ['Gemi İnşası', 'Shipbuilding'], ['Tersane', 'Shipyard']], best: () => T('Antalya · 3D', 'Antalya · 3D') },
    { id: '2048', name: '2048', tags: [['Bulmaca', 'Puzzle'], ['Kaydır', 'Swipe']], best: () => ls.get('bb_best_2048', 0) },
    { id: 'sudoku', name: 'Sudoku', tags: [['Mantık', 'Logic'], ['3 seviye', '3 levels']], best: () => { const b = ls.get('bb_best_sudoku', null); return b ? fmtT(b) : '—'; } },
    { id: 'mines', name: ['Mayın Tarlası', 'Minesweeper'], tags: [['Klasik', 'Classic'], ['Dikkat', 'Focus']], best: () => { const b = ls.get('bb_best_mines', null); return b ? fmtT(b) : '—'; } },
    { id: 'blocks', name: ['Blok Yığ', 'Block Stack'], tags: ['Arcade', ['Hız', 'Speed']], best: () => ls.get('bb_best_blocks', 0) }
  ];
  const P = x => Array.isArray(x) ? T(x[0], x[1]) : x;
  const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function shell(title, inner, tag) {
    root().innerHTML = `<section class="game-page"><div class="gp-head"><a class="back" href="#oyunlar">← ${T('Oyunlar', 'Games')}</a><p class="eyebrow">${tag || T('Zekâ oyunu', 'Brain game')}</p><h1 class="display sm">${title}</h1></div><div class="bb-body">${inner}</div></section>`;
    window.scrollTo(0, 0);
    return root().querySelector('.bb-body');
  }
  const HUB_3D = {
    today: `<div class="h3d-rig h3d-today"><span class="h3d-ring r1"></span><span class="h3d-ring r2"></span><span class="h3d-sun"></span><span class="h3d-dot d1"></span><span class="h3d-dot d2"></span></div>`,
    cbn: `<div class="h3d-rig h3d-cube h3d-cbn"><span class="f f1"></span><span class="f f2"></span><span class="f f3"></span><span class="f f4"></span><span class="f f5"></span><span class="f f6"></span></div>`,
    kesfet: `<div class="h3d-rig h3d-stack"><span class="p p1"><i></i><b></b></span><span class="p p2"><i></i><b></b></span><span class="p p3"><i></i><b></b></span></div>`,
    ben: `<div class="h3d-rig h3d-room"><span class="w w-floor"></span><span class="w w-left"></span><span class="w w-back"></span><span class="w w-frame"></span><span class="w w-lamp"></span></div>`,
    zen: `<div class="h3d-rig h3d-zen"><span class="zr z1"></span><span class="zr z2"></span><span class="zr z3"></span><span class="zcore"></span></div>`,
    roman: `<div class="h3d-rig h3d-book"><span class="b-front"><i></i></span><span class="b-back"></span><span class="b-spine"></span><span class="b-pages"></span><span class="b-top"></span><span class="b-bot"></span></div>`,
    hayat: `<div class="h3d-rig h3d-globe"><span class="g-core"></span><span class="g-m m1"></span><span class="g-m m2"></span><span class="g-m m3"></span><span class="g-m m4"></span><span class="g-eq"></span></div>`,
    sosyal: `<div class="h3d-rig h3d-chat"><span class="cb cb1"><i></i><i></i><i></i></span><span class="cb cb2"><i></i><i></i></span></div>`,
    ismerkez: `<div class="h3d-rig h3d-work"><span class="sl s1"></span><span class="sl s2"></span><span class="sl s3"></span><span class="sl-ring"></span></div>`,
    oyunlar: `<div class="h3d-rig h3d-cube h3d-die"><span class="f f1"><i></i></span><span class="f f2"><i></i><i></i></span><span class="f f3"><i></i><i></i><i></i></span><span class="f f4"><i></i><i></i><i></i><i></i></span><span class="f f5"><i></i><i></i><i></i><i></i><i></i></span><span class="f f6"><i></i><i></i><i></i><i></i><i></i><i></i></span></div>`,
    ts: `<div class="h3d-rig h3d-crest"><span class="cr-ring"></span><span class="cr-face cr-f"></span><span class="cr-face cr-b"></span></div>`
  };
  function bindHub3D(hubEl) {
    if (!hubEl) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const finePointer = !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!finePointer) return;
    const cards = [...hubEl.querySelectorAll('.hub-card')];
    const handlers = [];
    cards.forEach(card => {
      let raf = 0, tx = 0, ty = 0, mx = 50, my = 50;
      const apply = () => {
        raf = 0;
        card.style.setProperty('--rx', tx.toFixed(2) + 'deg');
        card.style.setProperty('--ry', ty.toFixed(2) + 'deg');
        card.style.setProperty('--mx', mx.toFixed(1) + '%');
        card.style.setProperty('--my', my.toFixed(1) + '%');
        card.style.setProperty('--px', (ty * 1.15).toFixed(1) + 'px');
        card.style.setProperty('--py', (-tx * 1.15).toFixed(1) + 'px');
      };
      const onMove = e => {
        const r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
        const maxTilt = r.width > 640 ? 5.5 : 9.5;
        tx = -ny * maxTilt;
        ty = nx * maxTilt;
        mx = ((e.clientX - r.left) / r.width) * 100;
        my = ((e.clientY - r.top) / r.height) * 100;
        card.classList.add('is-tilting');
        if (!raf) raf = requestAnimationFrame(apply);
      };
      const onLeaveCard = () => {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        card.classList.remove('is-tilting');
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
        card.style.removeProperty('--px');
        card.style.removeProperty('--py');
      };
      card.addEventListener('pointermove', onMove, { passive: true });
      card.addEventListener('pointerleave', onLeaveCard);
      card.addEventListener('pointercancel', onLeaveCard);
      handlers.push(() => {
        if (raf) cancelAnimationFrame(raf);
        card.removeEventListener('pointermove', onMove);
        card.removeEventListener('pointerleave', onLeaveCard);
        card.removeEventListener('pointercancel', onLeaveCard);
      });
    });
    onLeave(() => handlers.forEach(fn => fn()));
  }
  function hub() {
    const d = new Date(), pn = (typeof CBN !== 'undefined' && CBN.S && CBN.S.settings && CBN.S.settings.profile && CBN.S.settings.profile.name) || '', name = pn || (isOwner() ? 'Oğuzhan' : (guest && guest.name));
    const CATS = [
      {id:'today',t:'BUGÜN.<i>'+T('Günlük özet','Daily overview')+'</i>',d:T('CBN görevleri, takvim ve bildirimler','CBN tasks, calendar and notifications'),cls:'c-cbn'},
      {id:'cbn',t:'CBN.<i>'+T('Kişisel asistan','Personal assistant')+'</i>',d:T('Notlar, görevler, AI araçları ve kişisel planlama','Notes, tasks, AI tools and planning'),cls:'c-cbn'},
      {id:'kesfet',t:'KEŞFET.<i>GÜNDEM · AKIŞ · PLAY</i>',d:T('Haberler, kişisel akış ve medya','News, personal feed and media'),cls:'c-gundem'},
      ...(isOwner()?[{id:'ben',href:'ben/',t:T('BEN.','ME.')+'<i>Oğuzhan Çoban</i>',d:T('Odama gir: işim, fotoğraf, oyunlar ve hayallerim','Step into my room: work, photography, games and dreams'),cls:'c-ben'}]:[]),   // şimdilik yalnız sahip (10.12.2026)
      {id:'zen',href:'zen/',t:'ZEN.<i>'+T('Sakin sahneler','Calm scenes')+'</i>',d:T('Işık, su ve sessizlik; sakin sahneler ve oyunlar','Light, water and silence; calm scenes and games'),cls:'c-zen'},
      {id:'roman',href:'roman/kitaplik.html',t:T('ROMAN.','NOVELS.'),d:T('Sinematik roman kitaplığı','Cinematic novel library'),cls:'c-roman'},
      {id:'hayat',t:'HAYAT.<i>'+T('Seyahat · Fotoğraf','Travel · Photography')+'</i>',d:T('Yolculuklar, fotoğraflar ve anılar','Journeys, photos and memories'),cls:'c-hayat'},
      {id:'sosyal',t:'SOSYAL.<i>Messenger · Dost</i>',d:T('Mesajlaşma ve iyi hissetme','Chat and wellbeing'),cls:'c-msn'},
      ...(isOwner()?[{id:'ismerkez',href:'#is',t:T('İŞ.','WORK.')+'<i>CBN Work</i>',d:T('DSAn ve CBN iş araçları','DSAn and CBN work tools'),cls:'c-is'}]:[]),
      {id:'oyunlar',t:T('OYUN.','GAMES.'),d:T('Mini oyunlar ve futbol','Mini games and football'),cls:'c-oyun'},
      ...(isOwner()?[{id:'ts',t:'TRABZONSPOR.',d:T('Maçlar, kadro ve haberler','Matches, squad and news'),cls:'c-ts'}]:[])
    ];
    root().innerHTML = `
      <section class="hero hub-hero"><p class="eyebrow">${esc(name || '')} · ${d.toLocaleDateString(I18N.locale, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 class="display xl">BABA<em>.</em></h1>
        <p class="lead">${T('İş, dinlenme, oyun ve yolculuk — hepsi tek yerde, sadece davetlilere açık.', 'Work, rest, play and travel — all in one place, open by invitation only.')}</p></section>
      <section class="hub">${CATS.map((c, i) => `<a class="hub-card ${c.cls}" data-cat="${c.id}" style="--i:${i}" href="${c.href || ('#' + c.id)}"><span class="hub-sheen" aria-hidden="true"></span><span class="hub-glare" aria-hidden="true"></span><div class="hub-3d" aria-hidden="true">${HUB_3D[c.id] || ''}</div><span class="hub-n">${String(i + 1).padStart(2, '0')}</span><h2>${c.t}</h2><p>${c.d}</p><span class="arrow">↗</span></a>`).join('')}</section>
      <footer class="foot"><div class="foot-word">BABA<span>.</span></div><div class="foot-row">${isOwner() ? `<button class="link" data-a="pin">${T('Şifreyi değiştir', 'Change PIN')}</button><a class="link" href="#erisim">${T('Davetler &amp; erişim', 'Invitations &amp; access')}</a><button class="link" data-a="lock">${T('Kilitle', 'Lock')}</button>` : `<button class="link" data-a="gout">${T('Bu cihazdan çık', 'Sign out on this device')}</button>`}<span class="muted">${T('Yalnızca davetliler için', 'Invitation only')} · ${T('sürüm', 'version')} 64</span></div></footer>`;
    const q = s => root().querySelector(s);
    if (q('[data-a=pin]')) q('[data-a=pin]').onclick = () => { click(); changePin(); };
    if (q('[data-a=lock]')) q('[data-a=lock]').onclick = () => { click(); lock(); };
    if (q('[data-a=gout]')) q('[data-a=gout]').onclick = async () => { if (await BABAUI.confirm(T('Davetli erişimi bu cihazdan kaldırılsın mı?', 'Remove guest access from this device?'))) guestOut(); };
    bindHub3D(q('.hub'));
    window.scrollTo(0, 0);
  }
  /* ---------------- davetler (yalnızca sahibi) ---------------- */
  function access() {
    const list = ls.get('baba_invites', []);
    const link = (n, c) => location.origin + location.pathname + '?davet=' + encodeURIComponent(c) + '&ad=' + encodeURIComponent(n);
    root().innerHTML = `<section class="game-page"><div class="gp-head"><a class="back" href="#">← ${T('Ana sayfa', 'Home')}</a><p class="eyebrow">${T('Yalnızca sahibi görür', 'Visible to the owner only')}</p><h1 class="display sm">${T('Davetler &amp; erişim', 'Invitations &amp; access')}</h1></div>
      <div class="acc">
        <form class="acc-form"><input name="n" placeholder="${T('Davet edeceğin kişinin adı (ör. Nicole)', 'Name of the person you are inviting (e.g. Nicole)')}" required maxlength="40"><button class="pill">${T('Davet kodu oluştur', 'Create invitation code')}</button></form>
        <div class="acc-list">${list.length ? list.slice().reverse().map(x => `<div class="acc-item"><div><b>${esc(x.name)}</b><code>${x.code}</code><small class="muted">${new Date(x.at).toLocaleDateString(I18N.locale)}</small></div><div class="acc-acts"><button class="pill ghost sm" data-share="${esc(x.name)}">${T('Paylaş', 'Share')}</button><button class="pill ghost sm" data-del="${esc(x.code)}">${T('Listeden sil', 'Remove from list')}</button></div></div>`).join('') : `<p class="muted">${T('Henüz davet yok.', 'No invitations yet.')}</p>`}</div>
        <div class="acc-note">${T(`<h3>Nasıl çalışır?</h3><p><b>Ana ekrana eklemek için:</b> davetli, gönderdiğin bağlantıyı açıp giriş yaptıktan sonra “Ana Ekrana Ekle”yi kullanmalı. Uygulama simgesi daveti hatırlar ve PIN sormadan yalnızca davetlilere açık bölümlerle açılır.</p><p>Uygulamaya yalnızca senin şifrenle ya da senin verdiğin davet koduyla girilir. Katılmak isteyen biri giriş ekranından sana istek mesajı gönderir; uygun görürsen buradan ona özel bir kod oluşturup paylaşırsın. Davetliler İş ve Trabzonspor sayfalarını göremez; kayıtları yalnızca kendi cihazlarında tutulur.</p><p class="muted sm">Not: Site GitHub Pages'te durduğu için bu bir “kapı kilidi”dir, banka kasası değil.</p>`, `<h3>How does it work?</h3><p><b>Adding to the Home Screen:</b> your guest should open the link you sent, sign in, and then use “Add to Home Screen”. The app icon remembers the invitation and opens straight into the guest sections, without asking for a PIN.</p><p>The app can only be opened with your PIN or with an invitation code you give out. Someone who wants to join can send you a request from the sign-in screen; if you are happy with it, create a personal code here and share it. Guests cannot see the Work or Trabzonspor pages, and their records are kept only on their own devices.</p><p class="muted sm">Note: because the site is hosted on GitHub Pages, this is a door latch, not a bank vault.</p>`)}</div>
        <div class="acc-note acc-pin"><h3>${T('PIN güvenliği', 'PIN security')}</h3><p>${T('Eski varsayılan PIN’in hızlı özeti depo geçmişinde herkese açık. Gerçek koruma için: önce bu cihazda <b>Şifreyi değiştir</b> ile yeni bir PIN belirle, sonra aşağıdaki doğrulayıcıyı kopyalayıp <code>js/auth.js</code> içindeki <code>DEFAULT_VERIFIER</code> yerine koy. Doğrulayıcı PIN’in kendisini içermez.', 'The fast hash of the old default PIN is public in the repository history. To really protect it: set a new PIN on this device with <b>Change PIN</b>, then copy the verifier below into <code>DEFAULT_VERIFIER</code> in <code>js/auth.js</code>. The verifier does not contain the PIN itself.')}</p>
          <button class="pill sm" type="button" data-a="vexp">${T('Bu cihazın doğrulayıcısını kopyala', 'Copy this device’s verifier')}</button> <button class="pill sm" type="button" data-a="pin2">${T('Şifreyi değiştir', 'Change PIN')}</button></div>
      </div></section>`;
    root().querySelector('[data-a=pin2]').onclick = () => { click(); changePin(); };
    root().querySelector('[data-a=vexp]').onclick = async () => { click(); const v = BABAAuth.deviceVerifier(); if (!v) return toast(T('Önce bu cihazda şifreyi değiştir', 'Change the PIN on this device first')); try { await navigator.clipboard.writeText(JSON.stringify(v)); toast(T('📋 Doğrulayıcı kopyalandı', '📋 Verifier copied')); } catch (e) { BABAUI.prompt('DEFAULT_VERIFIER', JSON.stringify(v), { readonly: true, cancel: false }); } };
    const f = root().querySelector('.acc-form');
    const share = n => { const c = inviteCode(n), u = link(n, c), t = T(`Merhaba ${n}, BABA. uygulamama davetlisin 🙂\nGiriş kodun: ${c}\n${u}`, `Hi ${n}, you’re invited to my BABA. app 🙂\nYour sign-in code: ${c}\n${u}`); if (navigator.share) navigator.share({ title: T('BABA. daveti', 'BABA. invitation'), text: t }).catch(() => {}); else { navigator.clipboard && navigator.clipboard.writeText(t); toast(T('📋 Davet metni kopyalandı', '📋 Invitation copied')); } };
    f.onsubmit = e => { e.preventDefault(); const n = f.n.value.trim(); if (!n) return; const c = inviteCode(n); const l = ls.get('baba_invites', []).filter(x => x.code !== c); l.push({ name: n, code: c, at: Date.now() }); ls.set('baba_invites', l); access(); share(n); };
    root().querySelectorAll('[data-share]').forEach(b => b.onclick = () => share(b.dataset.share));
    root().querySelectorAll('[data-del]').forEach(b => b.onclick = () => { ls.set('baba_invites', ls.get('baba_invites', []).filter(x => x.code !== b.dataset.del)); access(); });
    window.scrollTo(0, 0);
  }
  // Cover artwork for the six featured games. Others retain their original SVG artwork.
  // Oyun kütüphanesi kapakları (img/library/*-1280.webp; 640 px sürümü srcset ile)
  const GAME_COVERS = Object.freeze({
    'runa': 'img/library/runa-hd-1600.webp',
    'trabzon-bisiklet': 'img/library/trabzon-bisiklet2-hd-2560.webp',
    'solaris': 'img/library/solaris-hd-1600.webp',
    'piksel-kupa-27': 'img/library/piksel-kupa-27-hd-1600.webp',
    'gokyuzunun-son-carklari': 'img/library/gokyuzunun-son-carklari-hd-1600.webp',
    'ninja-rift': 'img/library/ninja-rift-hd-1600.webp',
    'gezi': 'img/library/gezi-hd-1600.webp',
    'mahalle': 'img/library/mahalle-hd-1600.webp',
    'trabzon-drive-3d': 'img/library/trabzon-drive-3d-hd-1600.webp',
    'demir-cephe': 'img/library/demir-cephe-hd-1600.webp',
    'akyazi': 'img/library/akyazi-hd-1600.webp',
    'apex-gp': 'img/library/apex-gp-hd-1600.webp',
    'yorunge': 'img/library/yorunge-hd-1600.webp',
    'iki-milyarin-golgesi':'img/library/iki-milyarin-golgesi-hd-1600.webp',
    'sisli-yokus':'img/library/sisli-yokus-hd-1600.webp',
    'solstice-swell':'img/library/solstice-swell-hd-1600.webp',
    'kar':'img/library/kar-hd-1600.webp',
    'modern-age-2026': 'img/library/modern-age-2026-hd-1600.webp',
    'ambermere': 'img/library/ambermere-hd-1600.webp',
    'element': 'img/library/element-1280.svg',
    'hayat-oyunu': 'img/library/hayat-oyunu-1280.webp',
    'futbol': 'img/library/futbol-1280.webp',
    'career': 'img/library/career-hd-1600.webp',
    'draft': 'img/library/draft-1280.webp',
    'vadi': 'img/library/vadi-1280.webp',
    'pitch': 'img/library/pitch-hd-1600.webp',
    'kafa-topu': 'img/library/kafa-topu-1280.webp',
    'touchline': 'img/library/touchline-hd-1600.webp',
    'frontline': 'img/library/frontline-hd-1600.webp',
    'ay1': 'img/library/ay1-hd-1600.webp',
    'kadim-yarik': 'img/library/kadim-yarik-hd-1600.webp',
    'uc-diyar': 'img/library/uc-diyar-hd-1600.webp',
    'koz-ile-ayaz': 'img/library/koz-ile-ayaz-hd-1600.webp',
    'colde-yolcu': 'img/library/colde-yolcu-hd-1600.webp',
    'kokturk': 'img/library/kokturk-hd-1600.webp',
    'falcon': 'img/library/falcon-hd-1600.webp',
    'kafa-travma': 'img/library/kafa-travma-1280.svg',
    'human': 'img/library/human-hd-1600.webp',
    'living-island': 'img/library/living-island-hd-1600.webp',
    'koy': 'img/library/koy-1280.webp',
    'simitci': 'img/library/simitci-hd-1600.webp',
    'operasyon-hatti': 'img/library/operasyon-hatti-hd-1600.webp',
    'astra-orbit': 'img/library/astra-orbit-hd-1600.webp',
    'kartal': 'img/library/kartal-hd-1600.webp',
    'mete-cubugu': 'img/library/mete-cubugu-hd-1600.webp',
    'mudafi': 'img/library/mudafi-hd-1600.webp',
    'pelagos': 'img/library/pelagos-hd-1600.webp',
    'serpentia': 'img/library/serpentia-hd-1600.webp',
    'yasam': 'img/library/yasam-hd-1600.webp',
    'akvaryum': 'img/library/akvaryum-1280.webp',
    'dune': 'img/library/dune-hd-1600.webp',
    'yelken': 'img/library/yelken-hd-1600.webp',
    'yayla-savunmasi': 'img/library/yayla-savunmasi-1280.webp',
    'amsterdam-coffeeshop': 'img/library/amsterdam-coffeeshop-1280.webp',
    'yilan-arenasi': 'img/library/yilan-arenasi-1280.webp',
    'hungry-shark': 'img/library/hungry-shark-1280.webp',
    'dsan-shipyard': 'img/library/dsan-shipyard-1280.webp',
    '2048': 'img/library/2048-1280.webp',
    'sudoku': 'img/library/sudoku-1280.webp',
    'mines': 'img/library/mines-1280.webp',
    'blocks': 'img/library/blocks-1280.webp'
  });
  function menu() {
    // Oyun kütüphanesi (js/oyunlar.js): hero video, vitrin, filtrelenebilir kütüphane, kategoriler
    onLeave(BABALibrary.render({ root: root(), games: visibleGames(), isExternal: id => Object.hasOwn(EXTERNAL_GAME_URLS, id), T, esc, P, isOwner, covers: GAME_COVERS }));
    if (typeof BABACovers !== 'undefined') onLeave(BABACovers.mount({
      container: root(), games: visibleGames().map(g => ({ id: g.id, name: P(g.name) })),
      defaults: GAME_COVERS, isOwner: () => isOwner()
    }));
    window.scrollTo(0, 0);
  }
  const ART = {
    'hayat-oyunu': `<svg viewBox="0 0 200 130"><defs><linearGradient id="hgS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb36b"/><stop offset=".65" stop-color="#ff7a59"/><stop offset="1" stop-color="#c8486b"/></linearGradient><linearGradient id="hgW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a8fc7"/><stop offset="1" stop-color="#123d63"/></linearGradient></defs><rect width="200" height="130" fill="url(#hgS)"/><circle cx="148" cy="70" r="24" fill="#ffe9b0"/><g fill="#5b2a4e" opacity=".55"><rect x="8" y="50" width="16" height="50" rx="2"/><rect x="40" y="38" width="18" height="62" rx="2"/><rect x="92" y="46" width="16" height="54" rx="2"/><rect x="170" y="44" width="20" height="56" rx="2"/></g><g fill="#3a1b3d"><rect x="20" y="62" width="20" height="40" rx="2"/><rect x="60" y="48" width="22" height="54" rx="2"/><rect x="112" y="58" width="18" height="44" rx="2"/><rect x="150" y="66" width="22" height="36" rx="2"/></g><g fill="#ffd27a"><rect x="25" y="68" width="3" height="4"/><rect x="33" y="78" width="3" height="4"/><rect x="65" y="56" width="3" height="4"/><rect x="74" y="66" width="3" height="4"/><rect x="66" y="80" width="3" height="4"/><rect x="117" y="64" width="3" height="4"/><rect x="124" y="76" width="3" height="4"/><rect x="156" y="72" width="3" height="4"/><rect x="164" y="84" width="3" height="4"/></g><rect y="100" width="200" height="30" fill="url(#hgW)"/><path d="M118 108h16l-3 4h-10z" fill="#fff"/><path d="M126 108V97l6 10z" fill="#7b1e3b"/><text x="14" y="30" font-size="14">❤️</text><text x="84" y="26" font-size="13">💼</text><text x="176" y="28" font-size="13">🎓</text><text x="44" y="122" font-size="11">🏠</text></svg>`,
    vadi: `<svg viewBox="0 0 200 130"><rect width="200" height="130" fill="#bfe3f2"/><path d="M100 30 190 75 100 120 10 75Z" fill="#7cc04f"/><path d="M10 75 100 120v10L10 85Z" fill="#8a5a36"/><path d="M190 75 100 120v10l90-45Z" fill="#6f4628"/><path d="M40 60 70 75 55 82.500 25 67.500Z" fill="#4aa3df"/><path d="M118 62 140 73 118 84 96 73Z" fill="#8b5a2b" fill-opacity=".55"/><g><path d="M92 62v-14l12-7 12 7v14l-12 6Z" fill="#f3e3c3"/><path d="M90 48l14-9 14 9-14 7Z" fill="#b5523a"/><rect x="101" y="57" width="6" height="9" fill="#7a4a2a"/></g><g fill="#2f7d46"><path d="M150 78l7-16 7 16Z"/><path d="M160 86l7-16 7 16Z"/><path d="M140 88l7-16 7 16Z"/><path d="M62 96l7-16 7 16Z"/><path d="M76 102l7-16 7 16Z"/></g><g fill="#9aa3ad"><path d="M120 98l8-6 8 6-8 4Z"/><path d="M130 104l7-5 7 5-7 4Z"/></g></svg>`,
    futbol: `<svg viewBox="0 0 200 130"><rect width="100" height="130" fill="#e9542f"/><rect x="100" width="100" height="130" fill="#0b1c2e"/><g fill="#fff" opacity=".25">${Array.from({ length: 24 }, (_, i) => `<circle cx="${(i * 37) % 100}" cy="${(i * 23) % 130}" r="1.3"/>`).join('')}</g><text x="100" y="62" text-anchor="middle" font-size="26" font-weight="900" font-family="system-ui" fill="#fff" opacity=".92" letter-spacing="-1">TARAFINI</text><text x="100" y="88" text-anchor="middle" font-size="26" font-weight="900" font-family="system-ui" fill="#fff" opacity=".92" letter-spacing="-1">SEÇ.</text><rect x="22" y="104" width="56" height="14" fill="#d8f424"/><text x="50" y="114" text-anchor="middle" font-size="7.5" font-weight="900" font-family="system-ui" fill="#111">DRAFT</text><rect x="122" y="104" width="56" height="14" fill="#d8f424"/><text x="150" y="114" text-anchor="middle" font-size="7.5" font-weight="900" font-family="system-ui" fill="#111">KARİYER</text></svg>`,
    career: `<svg viewBox="0 0 200 130"><defs><linearGradient id="crG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e2a47"/><stop offset="1" stop-color="#1f8a4c"/></linearGradient></defs><rect width="200" height="130" fill="url(#crG)"/><g fill="#fff" opacity=".12">${Array.from({ length: 6 }, (_, i) => `<rect x="${12 + i * 30}" y="${96 - i * 12}" width="20" height="${14 + i * 12}" rx="3"/>`).join('')}</g><path d="M14 104 L44 92 L74 96 L104 78 L134 70 L164 48 L188 36" fill="none" stroke="#ffd54a" stroke-width="3.5" stroke-linecap="round"/><circle cx="188" cy="36" r="5" fill="#ffd54a"/><g transform="translate(22 18)"><rect width="64" height="44" rx="8" fill="#fff"/><text x="32" y="19" text-anchor="middle" font-size="11" font-weight="800" font-family="system-ui" fill="#0e2a47">2026/27</text><text x="32" y="35" text-anchor="middle" font-size="13" font-weight="900" font-family="system-ui" fill="#ff4d00">1.</text></g><text x="150" y="112" font-size="30">🏆</text></svg>`,
    draft: `<svg viewBox="0 0 200 130"><rect width="200" height="130" fill="#1f8a4c"/><g stroke="#fff" stroke-opacity=".5" fill="none" stroke-width="1.5"><rect x="8" y="8" width="184" height="114"/><line x1="100" y1="8" x2="100" y2="122"/><circle cx="100" cy="65" r="18"/><rect x="8" y="40" width="22" height="50"/><rect x="170" y="40" width="22" height="50"/></g><g fill="#fff">${[[40, 30], [40, 100], [60, 65], [85, 40], [85, 90], [125, 65], [150, 35], [150, 95], [175, 65]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`).join('')}</g><circle cx="20" cy="65" r="6" fill="#ffd54a"/></svg>`,
    '2048': `<div class="mini2048">${[2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4, 2, 8, 16, 2].map(v => `<i class="v${v}">${v}</i>`).join('')}</div>`,
    sudoku: `<div class="minisd">${'531974862'.split('').map((d, i) => `<i>${i % 2 ? '' : d}</i>`).join('')}</div>`,
    mines: `<div class="minimn">${[1, 1, 2, '🚩', 1, 0, 1, 2, 3, '🚩', 0, 1, '💣', 2, 1, 0].map(v => `<i class="${v === 0 ? 'o' : ''}">${v || ''}</i>`).join('')}</div>`,
    blocks: `<div class="minibk">${[0, 0, 0, 'T', 0, 0, 0, 'T', 'T', 0, 'L', 0, 0, 'T', 'I', 'L', 'L', 'L', 'O', 'O', 'I', 'S', 'S', 'O', 'O', 'I', 'S', 'S', 'Z', 'Z'].map(v => `<i class="${v || ''}"></i>`).join('')}</div>`
  };

  /* ==================== EMPIRES OF THE VALLEY ==================== */
  // Oyun kendi deposunda (oguzcobn/empires-of-the-valley) durur ve aynı adres kökünden yayınlanır;
  // burada çerçeve içinde açılır, böylece oyunun her güncellemesi buraya kendiliğinden yansır.
  const VADI_URL = 'https://oguzcobn.github.io/empires-of-the-valley/';
  function vadi() {
    const b = shell('Empires of<br>the Valley', `<div class="vd-bar"><p class="bb-tip">${T('Vadide küçük bir köyden medeniyete. Kayıtlar bu cihazda tutulur.', 'From a small village in the valley to a civilisation. Saves are kept on this device.')}</p><div class="vd-acts"><button class="bb-btn" data-a="full">⛶ ${T('Tam ekran', 'Full screen')}</button><a class="bb-btn" href="${VADI_URL}" target="_blank" rel="noopener">${T('Yeni sekmede aç', 'Open in a new tab')} ↗</a></div></div>
      <div class="vd-frame"><iframe src="${VADI_URL}" title="Empires of the Valley" allow="fullscreen; autoplay" allowfullscreen loading="eager"></iframe></div>
      <p class="bb-tip">${T('Kısayollar: Boşluk duraklat · 1/2/3 hız · B inşa · R yol · G ordu hareketi · Esc iptal. Telefonda “Tam ekran”a dokunup cihazı yan çevir.', 'Shortcuts: Space pause · 1/2/3 speed · B build · R road · G move troops · Esc cancel. On your phone, tap “Full screen” and turn your device sideways.')}</p>`, T('Strateji · şehir kurma', 'Strategy · city-building'));
    b.closest('.game-page').classList.add('vadi-page');
    const fr = b.querySelector('.vd-frame'), fb = b.querySelector('[data-a=full]');
    const req = fr.requestFullscreen || fr.webkitRequestFullscreen;
    fb.onclick = async () => {
      click();
      if (req) {
        try {
          await req.call(fr);
          return;
        } catch {
          // Browsers without iframe fullscreen can open the same game directly.
        }
      }
      location.href = VADI_URL;
    };
  }

  /* ==================== YENİ ARCADE & HARİCİ OYUNLAR ==================== */
  function openEmbeddedGame(cfg) {
    const b = shell(cfg.title, `<div class="vd-bar"><p class="bb-tip">${cfg.lead}</p><div class="vd-acts"><button class="bb-btn" data-a="pause" hidden aria-pressed="false">⏸ ${T('Duraklat', 'Pause')}</button><button class="bb-btn" data-a="full">⛶ ${T('Tam ekran', 'Full screen')}</button><a class="bb-btn" href="${cfg.url}" target="_blank" rel="noopener">${T('Yeni sekmede aç', 'Open in a new tab')} ↗</a></div></div>
      <div class="dsan-frame"><iframe src="${cfg.url}" title="${esc(cfg.title)}" allow="fullscreen; autoplay; gamepad" allowfullscreen loading="eager"></iframe></div>
      <p class="bb-tip">${cfg.tip}</p>`, cfg.tag);
    b.closest('.game-page').classList.add('dsan-page');
    const frame = b.querySelector('.dsan-frame'), button = b.querySelector('[data-a=full]');
    button.onclick = async () => {
      click();
      const req = frame.requestFullscreen || frame.webkitRequestFullscreen;
      if (req) { try { await req.call(frame); return; } catch (_) {} }
      window.open(cfg.url, '_blank', 'noopener');
    };
    if (cfg.msgType) {
      const onMsg = e => {
        const d = e && e.data;
        if (!d || d.type !== cfg.msgType) return;
        const sc = Math.round(+d.score || 0);
        if (sc > 0 && typeof Scores !== 'undefined') Scores.report(cfg.scoreId, sc, {});
      };
      window.addEventListener('message', onMsg);
      onLeave(() => window.removeEventListener('message', onMsg));
    }
    // BABA Game SDK (Aşama 08): duraklat / kaydet / çıkış; SDK'sı olmayan oyunda etkisiz
    // Oyun rotası kütüphane paketini beklemeden çizilebilir; köprü paket gelince bağlanır.
    let host = null, gone = false;
    const iframe = frame.querySelector('iframe'), pauseButton = b.querySelector('[data-a=pause]');   // düğme sonra oyun çubuğuna taşınır
    const hook = () => { if (gone || host || typeof BABAGameHost === 'undefined' || !iframe.isConnected) return; host = BABAGameHost.attach(iframe, { pauseButton, onExit: () => { location.hash = '#oyunlar'; } }); };
    if (typeof BABAGameHost !== 'undefined') hook(); else if (typeof BABALoad !== 'undefined') BABALoad.need('gamehost').then(hook, () => {});
    onLeave(() => { gone = true; if (host) host.detach(); });
  }
  function kafaTopu() {
    openEmbeddedGame({
      title: T('Kafa Topu: Süper Lig', 'Sports Heads: Süper Lig'),
      url: 'games/kafa-topu/index.html?v=3',
      tag: T('Futbol · Süper Lig · 1v1 / 2P', 'Football · Süper Lig · 1v1 / 2P'),
      lead: T('Süper Lig takımını seç, havadaki güçlendirmeleri kap ve kupayı kaldır.', 'Pick your Süper Lig club, grab floating power-ups and lift the trophy.'),
      tip: T('1. Oyuncu: A/D/W + Boşluk · 2. Oyuncu: Oklar + Enter. Mobilde ekran düğmelerini kullan.', 'P1: A/D/W + Space · P2: Arrows + Enter. Use on-screen buttons on mobile.'),
      msgType: 'baba-kafa-topu-score', scoreId: 'kafa-topu'
    });
  }
  function yilanArenasi() {
    openEmbeddedGame({
      title: T('Yılan Arenası (Slither.io)', 'Snake Arena (Slither.io)'),
      url: 'games/yilan-arenasi/index.html?v=3',
      tag: T('Arcade · Neon Yılan Arenası', 'Arcade · Neon Snake Arena'),
      lead: T('Enerji kürelerini topla, hızlanarak rakiplerinin önünü kes ve liderlik tablosuna çık.', 'Collect glowing orbs, boost to cut off rivals and climb the leaderboard.'),
      tip: T('Fare veya dokunmatikle yön ver · Sol Tık / Boşluk / BOOST ile hızlan.', 'Steer with mouse or touch · Hold Click / Space / BOOST to speed up.'),
      msgType: 'baba-yilan-arenasi-score', scoreId: 'yilan-arenasi'
    });
  }
  const EXTERNAL_GAME_URLS = {};
  const ARCADE_IMPORTED = [{"id":"gunblood","name":["Gunblood: Düello","Gunblood: Duel"],"tip":["Düello","Duel"]},{"id":"wild-ones-world","name":["Wild Ones: World Edition","Wild Ones: World Edition"],"tip":["Topçu","Artillery"]}];
  function importedArcadeGame(id) {
    const cfg = ARCADE_IMPORTED.find(g => g.id === id);
    if (!cfg) return;
    const externalUrl = EXTERNAL_GAME_URLS[id];
    if (externalUrl) {
      openEmbeddedGame({
        title: T(...cfg.name),
        url: externalUrl,
        tag: T('BABA. ARCADE · Harici Bağlantı', 'BABA. ARCADE · External'),
        lead: T('Flash Games üzerinden oyna. Çerçeve açılmazsa “Yeni sekmede aç ↗” bağlantısını kullan.', 'Play via Flash Games. If the embed is blocked, use “Open in a new tab ↗”.'),
        tip: T("Oyun bağlantısı harici bir siteye açılır.", "The game is hosted on an external site.")
      });
      return;
    }
    openEmbeddedGame({
      title: T(...cfg.name),
      url: 'games/arcade/' + id + '.html?v=2',
      tag: T('BABA. ARCADE · Bağımsız oyun', 'BABA. ARCADE · Standalone game'),
      lead: T('ZIP paketinden eklenen oynanabilir oyun. Oynanış için ekrandaki kontrolleri kullan.', 'Playable game imported from the provided archive. Follow the in-game controls.'),
      tip: T('Oyun açılmazsa “Yeni sekmede aç” bağlantısını kullan; mobilde yatay ekran daha rahat olabilir.', 'If the game does not start, use the Open in new tab link; landscape may work best on mobile.')
    });
  }

  /* ==================== AÇ KÖPEKBALIĞI (HUNGRY SHARK) ==================== */
  const HUNGRY_SHARK_URL = 'games/hungry-shark/index.html?v=1';
  function hungryShark() {
    const b = shell(T('Aç Köpekbalığı', 'Hungry Shark'), `<div class="vd-bar"><p class="bb-tip">${T('Sürekli azalan açlığını bastırmak için okyanusu avla, yüzeye fırlayıp martıları kap, Altın Hücumu’nu doldur ve yeni köpekbalıkları aç.', 'Hunt the ocean to keep hunger at bay, breach the waves for seagulls, charge Gold Rush and unlock bigger sharks.')}</p><div class="vd-acts"><button class="bb-btn" data-a="full">⛶ ${T('Tam ekran', 'Full screen')}</button><a class="bb-btn" href="${HUNGRY_SHARK_URL}" target="_blank" rel="noopener">${T('Yeni sekmede aç', 'Open in a new tab')} ↗</a></div></div>
      <div class="dsan-frame"><iframe src="${HUNGRY_SHARK_URL}" title="${T('Aç Köpekbalığı', 'Hungry Shark')}" allow="fullscreen; autoplay" allowfullscreen loading="eager"></iframe></div>
      <p class="bb-tip">${T('Fare veya WASD/Oklarla yüz, Sol Tık/Boşluk ile hızlan. Mobilde sol ekrandaki joystick ve sağdaki BOOST butonunu kullan.', 'Steer with Mouse or WASD/Arrows, hold Left-Click/Space to boost. On mobile use the left joystick and right BOOST button.')}</p>`, T('Arcade · Okyanus Hayatta Kalma', 'Arcade · Ocean Survival'));
    b.closest('.game-page').classList.add('dsan-page');
    const frame = b.querySelector('.dsan-frame'), button = b.querySelector('[data-a=full]');
    button.onclick = async () => {
      click();
      const req = frame.requestFullscreen || frame.webkitRequestFullscreen;
      if (req) { try { await req.call(frame); return; } catch (_) {} }
      window.open(HUNGRY_SHARK_URL, '_blank', 'noopener');
    };
    const onMsg = e => {
      const d = e && e.data;
      if (!d || d.type !== 'baba-hungry-shark-score') return;
      const sc = Math.round(+d.score || 0);
      if (sc > 0) {
        const prev = ls.get('bb_best_hungry_shark', 0);
        if (sc > prev) ls.set('bb_best_hungry_shark', sc);
        if (typeof Scores !== 'undefined') Scores.report('hungry-shark', sc, { gold: d.gold, eaten: d.eaten, depth: d.depth, maxCombo: d.maxCombo });
      }
    };
    window.addEventListener('message', onMsg);
    onLeave(() => window.removeEventListener('message', onMsg));
  }

  /* ==================== DAMEN SHIPYARD TYCOON ==================== */
  const DSAN_SHIPYARD_URL = 'games/dsan-shipyard/index.html';
  function dsanShipyard() {
    const b = shell(T('Damen Tersane Tycoon', 'Damen Shipyard Tycoon'), `<div class="vd-bar"><p class="bb-tip">${T('Antalya Serbest Bölge’de tersaneni yönet, gemiler inşa et ve üretim hattını büyüt.', 'Manage your shipyard in Antalya Free Zone, build vessels and grow your production line.')}</p><div class="vd-acts"><button class="bb-btn" data-a="full">⛶ ${T('Tam ekran', 'Full screen')}</button><a class="bb-btn" href="${DSAN_SHIPYARD_URL}" target="_blank" rel="noopener">${T('Yeni sekmede aç', 'Open in a new tab')} ↗</a></div></div>
      <div class="dsan-frame"><iframe src="${DSAN_SHIPYARD_URL}" title="Damen Shipyard Tycoon" allow="fullscreen; autoplay" allowfullscreen loading="eager"></iframe></div>
      <p class="bb-tip">${T('Üretim, sözleşmeler, showroom, çalışanlar ve yükseltmeler sekmelerini kullan. Telefonda tam ekran için cihazı yatay çevirebilirsin.', 'Use the production, contracts, showroom, workers and upgrades tabs. Turn your phone sideways for a wider full-screen view.')}</p>`, T('3D tersane yönetimi · Antalya', '3D shipyard management · Antalya'));
    b.closest('.game-page').classList.add('dsan-page');
    const frame = b.querySelector('.dsan-frame'), button = b.querySelector('[data-a=full]');
    button.onclick = async () => {
      click();
      const req = frame.requestFullscreen || frame.webkitRequestFullscreen;
      if (req) { try { await req.call(frame); return; } catch (_) {} }
      window.open(DSAN_SHIPYARD_URL, '_blank', 'noopener');
    };
  }

  /* ==================== ROTA. CONFERENCE ==================== */
  const ROTA_CONFERENCE_URL = 'games/rota-conference/index.html';
  function rotaConference() {
    const b = shell(T('ROTA. — Denizcilik Konferansı', 'ROTA. — Maritime Conference'), `<div class="vd-bar"><p class="bb-tip">${T('45 katılımcılı, üç günlük konferans için teklif ver, ekibini kur, tedarikçileri seç ve dört operasyon krizini çöz.', 'Bid on a three-day conference for 45 guests, hire your team, select vendors and handle four operational crises.')}</p><div class="vd-acts"><button class="bb-btn" data-a="full">⛶ ${T('Tam ekran', 'Full screen')}</button><a class="bb-btn" href="${ROTA_CONFERENCE_URL}" target="_blank" rel="noopener">${T('Yeni sekmede aç', 'Open in new tab')} ↗</a></div></div>
      <div class="dsan-frame rota-game-frame"><iframe src="${ROTA_CONFERENCE_URL}" title="ROTA. — Denizcilik Konferansı" allow="fullscreen" allowfullscreen loading="eager"></iframe></div>
      <p class="bb-tip">${T('Kararların kârı, dakikliği ve müşteri memnuniyetini değiştirir. Oyun otomatik kaydedilir.', 'Your choices affect profit, punctuality and satisfaction. Progress is automatically saved.')}</p>`, T('Etkinlik işletme simülasyonu · Antalya', 'Event management simulation · Antalya'));
    b.closest('.game-page').classList.add('dsan-page','rota-game-page');
    const frame = b.querySelector('.rota-game-frame'), button = b.querySelector('[data-a=full]');
    button.onclick = async () => {
      click();
      const req = frame.requestFullscreen || frame.webkitRequestFullscreen;
      if (req) { try { await req.call(frame); return; } catch (_) {} }
      window.open(ROTA_CONFERENCE_URL, '_blank', 'noopener');
    };
  }

  /* ==================== PEYNİR KAÇIŞI 3D ==================== */
  function runawayCheese() {
    openEmbeddedGame({
      title: T('Peynir Kaçışı 3D', 'Cheese Escape 3D'),
      url: 'games/runaway-cheese/index.html?v=2',
      tag: T('BABA. ARCADE · 3D Fizik Kovalamacası', 'BABA. ARCADE · 3D Physics Chase'),
      lead: T('Peyniri yokuş aşağı yuvarla, engellerin üzerinden sıçra ve peşindeki koşuculara yakalanma!', 'Roll a cheese wheel downhill, bounce past obstacles and escape the crowd of runners!'),
      tip: T('Bilgisayarda ← → veya A/D; telefonda dokunarak ya da kaydırarak yönlendir. Tam ekran önerilir.', 'Use ← → or A/D on desktop; touch buttons or swipe on mobile. Full screen recommended.')
    });
    const page = root().querySelector('.game-page');
    if (page) page.classList.add('cheese-page');
  }

  /* ==================== KÖY. / GLENMORE SCOTTISH HIGHLAND GARDEN ==================== */
  function kafaTravma() {
    openEmbeddedGame({title:'Kafa Travması Simülatörü',url:'games/kafa-travma/index.html?v=3',tag:'BABA. · Bilim',lead:T('Çekiç, düşen alet, düşme ve yumruk darbelerinin kafatası ve beyindeki etkisini ağır çekim kesitte gösteren eğitim amaçlı biyomekanik model.','Educational biomechanics model showing skull and brain response to impacts in slow-motion cross-section.'),tip:T('Senaryo, darbe bölgesi ve korumayı seç; Oynat ile ağır çekimde izle. Baret ve kask karşılaştırması sağ panelde.','Pick scenario, site and protection; press Play for slow motion.')});
  }
  function humanEngine() {
    openEmbeddedGame({title:'HUMAN. — Dijital İnsan',url:'games/human/index.html?v=4',tag:'BABA. · 3D',lead:T('Gerçek zamanlı, fotogerçekçi dijital insan motoru. Yeni: 🎯 Fırlat Oyunu — taş, top, yumurta, pasta at; kafa fizikle sarsılır, yüz kaslarıyla tepki verir.','Real-time photoreal digital human engine: skin, lighting, DSLR camera and facial expressions.'),tip:T('Sürükleyerek döndür, tekerlek/iki parmakla yakınlaş. Işık ve kamera ayarlarını paneldeki düğmelerle değiştir. WebGL 2 gerekir.','Drag to rotate, wheel/pinch to zoom. Change light and camera from the panel. Requires WebGL 2.')});
  }
  function livingIsland() {
    openEmbeddedGame({title:'Ergün’ün Çiftliği — Living Island',url:'games/living-island/index.html?v=9',tag:'BABA. · 2.5D',lead:T('Tropikal adada çiftçilik, ticaret ve yaşayan köy.','Farming, trade and village life on a tropical island.'),tip:T('Tarlaya dokun, görevleri sıraya al. Huzur ve fotoğraf modlarını dene.','Tap crops to queue tasks. Try zen and photo modes.')});
  }
  function koy() {
    openEmbeddedGame({
      title: T('KÖY. — İskoç Yayla Bahçesi', 'VILLAGE. — Scottish Highland Garden'),
      url: 'games/koy/index.html?v=9',
      tag: T('BABA. KÖY. · Glenmore, İskoçya · 3D', 'BABA. VILLAGE. · Glenmore, Scotland · 3D'),
      lead: T('Glencoe eteklerinde taş dağ evi, bahçe, gölet, aile ve hayvanlar: rüzgârda dalgalanan çayır, şömine, gün ve gece döngüsü.', 'A stone cottage, garden, pond, family and animals below Glencoe: a meadow waving in the wind, a fireplace and a day–night cycle.'),
      tip: T('Sürükleyerek döndür, WASD ile gez, F ile kapıyı aç, H ile huzur modu. Oyun 60 FPS’i korumak için çimen yoğunluğunu kendiliğinden ayarlar.', 'Drag to orbit, WASD to walk, F opens the door, H for zen mode. The game adjusts grass density by itself to hold 60 fps.')
    });
    const page = root().querySelector('.game-page');
    if (page) page.classList.add('koy-page');
  }

  /* ==================== PELAGOS. / SERPENTIA. / DUNE. ==================== */
  function pelagosGame() {
    openEmbeddedGame({
      title: T('PELAGOS. — Suya Giriş Fizik Laboratuvarı', 'PELAGOS. — Water Entry Physics Lab'),
      url: 'games/pelagos/index.html?v=3',
      tag: T('BABA. PELAGOS. · Akışkan fiziği · WebGL2', 'BABA. PELAGOS. · Fluid physics · WebGL2'),
      lead: T('Çelik küre, granit, meşe kütüğü, buz ve şamandırayı denize bırak: taç sıçraması, hava kavitesi, Worthington jeti ve dalga girişimini ağır çekimde izle.', 'Drop a steel sphere, granite, an oak log, ice or a buoy into the sea: watch the crown splash, air cavity, Worthington jet and wave interference in slow motion.'),
      tip: T('Araç & Yaşam sekmesinden kano, kayık, tekne, sürat botu, yat ya da yelkenliye bin (W/S gaz, A/D dümen); balina atlayışını, köpekbalığı avını ve yunusları izle. F ile cisim bırak, fareyle sürükleyerek kamerayı döndür, tekerlekle yaklaş. Space duraklatır, nokta (.) kare kare ilerletir, H paneli gizler. 0.1× ve 0.02× ağır çekimi dene.', 'F to drop, drag to orbit, wheel to zoom. Space pauses, period (.) steps a frame, H hides the panel. Try 0.1× and 0.02× slow motion.')
    });
  }

  function serpentiaGame() {
    openEmbeddedGame({
      title: T('SERPENTIA. — 3D Yılan & Doğa', 'SERPENTIA. — 3D Snake & Nature'),
      url: 'games/serpentia/index.html?v=2',
      tag: T('BABA. SERPENTIA. · Doğa simülasyonu · 3D', 'BABA. SERPENTIA. · Nature sim · 3D'),
      lead: T('Kral kobradan anakondaya 10 yılan türü: gerçekçi sürünme biçimleri, avlanma, güneşlenme ve savunma; çayır, çöl, orman ve teraryumda.', 'Ten snake species from king cobra to anaconda: realistic locomotion, hunting, basking and defence across meadow, desert, jungle and terrarium.'),
      tip: T('WASD/oklarla sürün, Shift hızlandırır, E ile saldır ve ye. Otonom AI modunda yılan kendi yaşar. Belgesel ve Makro kameralarını dene, P duraklatır.', 'Slither with WASD/arrows, Shift to speed up, E to strike and eat. In Autonomous AI mode the snake lives on its own. Try Documentary and Macro cameras, P pauses.')
    });
  }

  function yasamGame() {
    openEmbeddedGame({
      title: T('YAŞAM. — İskeletli Canlılar Vadisi', 'LIFE. — Valley of Rigged Creatures'),
      url: 'games/yasam/index.html?v=1',
      tag: T('BABA. YAŞAM. · UniRig iskeletleri · 3D ekosistem', 'BABA. LIFE. · UniRig skeletons · 3D ecosystem'),
      lead: T('UniRig yapay zekâsıyla otomatik iskelet ve skinning verilmiş canlılar bir vadide yaşıyor: acıkıyor, susuyor, göle iniyor, ağaçlardan yaprak yiyor, gece uyuyor. Animasyonlar iskeletin kendisinden üretilir.', 'Creatures auto-rigged by the UniRig AI live in a valley: they get hungry and thirsty, walk to the pond, browse trees and sleep at night. Animation is generated from each skeleton itself.'),
      tip: T('Sürükle: döndür · tekerlek/iki parmak: yakınlaş · Shift+sürükle: kaydır. Canlıya dokun: ihtiyaçlarını ve iskelet zincirlerini gör. 🦴 iskeleti gösterir. “＋ Kendi modelin” ile UniRig çıktısı GLB ekle.', 'Drag to orbit · wheel/pinch to zoom · Shift+drag to pan. Tap a creature for its needs and skeleton chains. 🦴 shows bones. “＋ Kendi modelin” adds your own UniRig GLB.')
    });
  }

  function akvaryumGame() {
    openEmbeddedGame({
      title: T('AKVARYUM. — Suluboya Balık Biyomekaniği', 'AQUARIUM. — Watercolour Fish Biomechanics'),
      url: 'games/akvaryum/index.html?v=4',
      tag: T('BABA. AKVARYUM. · Biyomekanik · 3D perspektif tank', 'BABA. AQUARIUM. · Biomechanics · 3D perspective tank'),
      lead: T('14 gerçek tatlı su balığı, gerçek yüzme fiziğiyle: gövdede yürüyen dalga, Lighthill itmesi, Reynolds sayısına bağlı sürüklenme, hızlan–süzül döngüsü, göğüs yüzgeciyle kürek ve Couzin sürü modeli. Besle, büyüt; lepistes canlı doğurur, koridoras T pozisyonu alır, beta köpük yuva kurar.', '14 real freshwater fish with real swimming physics: travelling body wave, Lighthill thrust, Reynolds-dependent drag, burst-and-coast, pectoral rowing and the Couzin schooling model. Feed them, raise them; guppies give birth, corydoras take the T-position, bettas build bubble nests.'),
      tip: T('Suya dokun: yem yüzeye düşer, pullar bir süre yüzüp batar. Balığa dokun: kuyruk vuruş frekansı, Strouhal ve Reynolds sayısı canlı görünür; “Bilim katmanı” sürü bölgelerini çizer. Işık düğmesi gece moduna geçer. Üreme süreleri oyunda hızlandırılmıştır.', 'Tap the water to drop food. Tap a fish to see live tail-beat frequency, Strouhal and Reynolds numbers; the science layer draws the schooling zones. The light button toggles night. Breeding times are accelerated.')
    });
  }

  function duneGame() {
    openEmbeddedGame({
      title: T('DUNE. — Çöl Off-Road Sürüşü', 'DUNE. — Desert Off-Road Driving'),
      url: 'games/dune/index.html?v=3',
      tag: T('BABA. DUNE. · Açık dünya sürüş · 2.5D', 'BABA. DUNE. · Open-world driving · 2.5D'),
      lead: T('Kum tepelerinde 4×4: lastik basıncı, diferansiyel kilidi, vinç, garaj yükseltmeleri ve günbatımı çölünde serbest sürüş.', '4×4 across the dunes: tyre pressure, diff lock, winch, garage upgrades and free roam in a sunset desert.'),
      tip: T('W/S gaz-fren, A/D direksiyon, Space el freni. L diferansiyel kilidi, R vinç, C kamera, P fotoğraf modu. Yumuşak kumda lastik basıncını düşür.', 'W/S throttle-brake, A/D steer, Space handbrake. L diff lock, R winch, C camera, P photo mode. Lower tyre pressure in soft sand.')
    });
  }

  /* ==================== MÜDAFİ. / AĞIR CEZA DOSYASI ==================== */
  function mudafi() {
    openEmbeddedGame({
      title: T('MÜDAFİ. — Ağır Ceza Dosyası', 'MÜDAFİ. — Criminal Defense Case'),
      url: 'games/mudafi/index.html?v=1',
      tag: T('BABA. MÜDAFİ. · Hukuk simülasyonu · 3D', 'BABA. MÜDAFİ. · Legal sim · 3D'),
      lead: T('Av. Kaan olarak "Liman Gecesi" dosyasında Kerem Demir\'in müdafiliğini üstlen: cezaevinde müvekkilinle görüş, UYAP ve bilirkişi raporlarından delil topla, olay yerini incele ve 14. Ağır Ceza duruşmasında çapraz sorguyla gerçek faili ortaya çıkar.', 'As Attorney Kaan, defend Kerem Demir in the "Harbour Night" case: meet your client in prison, gather evidence from case files and expert reports, inspect the scene and expose the real culprit through cross-examination in court.'),
      tip: T('Savunmayı Üstlen ile başla. Alttaki menüden Cezaevi, UYAP, Bilirkişi, TCK/CMK, Olay Yeri ve Dosya ekranlarına geç; hazır olunca Duruşma\'ya çık. 5 farklı son var.', 'Start with Take the Defense. Use the bottom menu for Prison, Case Files, Expert, Law, Scene and Dossier; go to Court when ready. There are 5 endings.')
    });
  }

  /* ==================== METE'NİN ÇUBUĞU. / OSMANLI KILIÇ SANATI ==================== */
  function meteCubugu() {
    openEmbeddedGame({
      title: T('Mete\'nin Çubuğu', 'Mete\'nin Çubuğu'),
      url: 'games/mete-cubugu/index.html?v=1',
      tag: T('BABA. Mete\'nin Çubuğu · Zanaat · 3D', 'BABA. Mete\'nin Çubuğu · Craft · 3D'),
      lead: T('16. yüzyıl İstanbul ocağında usta kılıççı ol: siparişi seç, Şam çeliğini tavla, örste döv, su ver, bile ve Bedesten mezadında sat.', 'Be a master swordsmith in a 16th-century Istanbul forge: take the commission, heat Damascus steel, hammer it on the anvil, quench, grind and sell at the Bedesten auction.'),
      tip: T('Ocağı Yak ile atölyeye gir, Usta Defteri\'nden form ve çelik seç. 360° Müze Vitrini\'nde kılıçları fareyle döndürüp incele.', 'Enter the workshop with Light the Forge and pick form and steel from the Master\'s Ledger. Rotate swords with the mouse in the 360° Museum Showcase.')
    });
  }

  /* ==================== ALTIN KARTAL. / UÇUŞ & AVLANMA ==================== */
  function kartal() {
    openEmbeddedGame({
      title: T('ALTIN KARTAL. — Uçuş & Avlanma Simülasyonu', 'GOLDEN EAGLE. — Flight & Hunting Sim'),
      url: 'games/kartal/index.html?v=1',
      tag: T('BABA. ALTIN KARTAL. · Doğa simülasyonu · 3D', 'BABA. GOLDEN EAGLE. · Nature sim · 3D'),
      lead: T('Altın kartal olarak dağların, ormanın ve nehrin üstünde süzül: termal ve yamaç rüzgârlarıyla yüksel, tavşan ve alabalık avla, yuvana dön ve yeni nesiller yetiştir.', 'Soar as a golden eagle over mountains, forest and river: ride thermals and ridge lift, hunt hares and trout, return to the nest and raise new generations.'),
      tip: T('W/S dalış-tırmanış, A/D yatış, Shift dalış, Space kanat çırpma, B fren. İşaretli ava W ile dalıp alçaktan geçince pençeler kavrar. O otomatik kartal hayatı, E kartal görüşü, C kamera.', 'W/S dive-climb, A/D bank, Shift dive, Space flap, B brake. Dive on a marked prey with W and pass low — talons grab automatically. O autonomous eagle life, E eagle vision, C camera.')
    });
  }

  /* ==================== ASTRA ORBIT. / UZAY SEKTÖR SAVAŞI ==================== */
  function astraOrbit() {
    openEmbeddedGame({
      title: T('ASTRA ORBIT. — Uzay Sektör Savaşı', 'ASTRA ORBIT. — Space Sector War'),
      url: 'games/astra-orbit/index.html?v=1',
      tag: T('BABA. ASTRA ORBIT. · Uzay aksiyon · 2.5D', 'BABA. ASTRA ORBIT. · Space action · 2.5D'),
      lead: T('Üç gemiden birini seç, 4 sektörde ışınlanma kapılarından geç, 8 düşman gemisini avla; diroit, P.E.T. ve hangar yükseltmeleriyle filonu büyüt. İlerleme otomatik kaydedilir.', 'Pick one of three ships, jump through gates across 4 sectors and hunt 8 enemy ship types; grow your fleet with drones, a P.E.T. and hangar upgrades. Progress saves automatically.'),
      tip: T('Fareyle uç; sol tık hedefe kilitlen ve oto-lazer, sağ tık güdümlü füze. 1–4 cephane, Q gemi yeteneği, M mayın, E EMP, J ışınlan, U hangar.', 'Fly with the mouse; left click locks on with auto-laser, right click fires a homing missile. 1–4 ammo, Q ship skill, M mine, E EMP, J jump, U hangar.')
    });
  }

  /* ==================== OPERASYON HATTI. / TAKTİK 3D FPS ==================== */
  function operasyonHatti() {
    openEmbeddedGame({
      title: T('OPERASYON HATTI. — Taktik 3D FPS', 'OPERATION LINE. — Tactical 3D FPS'),
      url: 'games/operasyon-hatti/index.html?v=1',
      tag: T('BABA. OPERASYON HATTI. · Taktik FPS · 3D', 'BABA. OPERATION LINE. · Tactical FPS · 3D'),
      lead: T('Üç kişilik timinle dağ geçidi, çöl şehri, sınır kasabası ve gece üssünde operasyon: balistik, rüzgâr, geri tepme ve tim emirleriyle hedefleri temizle.', 'Lead a three-man team through a mountain pass, desert city, border town and night base: ballistics, wind, recoil and squad orders.'),
      tip: T('WASD ile yürü, fareyle nişan al. Sol tık ateş, sağ tık/F nişangâh, R şarjör, G el bombası, Shift koş/nefes tut, C çömel, V tim emri.', 'WASD to move, mouse to aim. Left click fire, right click/F aim, R reload, G grenade, Shift sprint/hold breath, C crouch, V squad order.')
    });
  }

  /* ==================== SİMİTÇİ. / TRABZON UZUN SOKAK TYCOON ==================== */
  function simitci() {
    openEmbeddedGame({
      title: T('SİMİTÇİ. — Uzun Sokak Tycoon', 'SIMIT. — Uzun Sokak Tycoon'),
      url: 'games/simitci/index.html?v=1',
      tag: T('BABA. SİMİTÇİ. · Trabzon Ortahisar · 2.5D', 'BABA. SIMIT. · Trabzon Ortahisar · 2.5D'),
      lead: T('Trabzon Uzun Sokak’ta taş fırından sıcak kel simit, semaverden demli çay ve tereyağlı kaşarlı sat; masa aç, çırak ve komi tut, maç günü taraftar korteji geçerken kazancını katla.', 'Sell hot simit, brewed tea and buttery kaşarlı on Trabzon’s Uzun Sokak; open tables, hire an apprentice and a busboy, and cash in when the matchday fan march passes.'),
      tip: T('WASD/ok tuşları ya da sürükleyerek yürü. Tezgaha yaklaşınca ürün alırsın, masaya gidince servis edersin. Parlak karelerin üstünde durunca para yatırıp yeni masa ve tezgah açarsın. Yağmurda kazanç +%25.', 'Walk with WASD/arrows or drag. Stand by a counter to pick up, go to a table to serve. Stand on glowing pads to pay in and open tables and counters. Rain pays +25%.')
    });
  }

  /* ==================== YELKEN. / OPTIMIST SAILING SIMULATOR ==================== */
  function yelken() {
    openEmbeddedGame({
      title: T('YELKEN. — Optimist Yelken Simülasyonu', 'SAIL. — Optimist Sailing Simulator'),
      url: 'games/yelken/index.html?v=4',
      tag: T('BABA. YELKEN. · Trabzon Körfezi · 3D', 'BABA. SAIL. · Trabzon Bay · 3D'),
      lead: T('Trabzon kıyısında Optimist’ten 11,5 m maxi yata beş tekne: gerçek rüzgâr ve zahiri rüzgâr, yelken kaldırma/sürükleme, dalga üstünde yüzerlik, yatış ve iz dalgası.', 'Five boats from an Optimist to an 11.5 m maxi off the Trabzon coast: true and apparent wind, sail lift and drag, buoyancy on the waves, heel and wake.'),
      tip: T('A/D ya da ← → dümen, W/S yelkeni çevirir. “Oto” ideal yelken açısını tutar. Pusuladaki yeşil çizgi doğru bumba açısını gösterir.', 'A/D or ← → steer, W/S trims the sail. “Oto” holds the ideal sail angle. The green line on the compass shows the right boom angle.')
    });
  }

  function gekoBahcesi() {
    openEmbeddedGame({
      title: T('Geko Bahçesi', 'Gecko Garden'),
      url: 'games/geko-bahcesi/index.html?v=1',
      tag: T('BABA. SİMÜLASYON · 3D Teraryum', 'BABA. SIMULATION · 3D Terrarium'),
      lead: T('15 gerçek geko türü, 4 biyom: besle, sisle, büyüt, yumurtadan çıkışını izle.', '15 real gecko species in 4 biomes: feed, mist, raise and watch eggs hatch.'),
      tip: T('Sürükle: kamerayı döndür · Kaydır: yakınlaş · Gekoya çift tık: makro takip.', 'Drag to orbit · scroll to zoom · double-click a gecko for macro follow.')
    });
  }

  function lanternlight() {
    openEmbeddedGame({
      title: 'Lanternlight',
      url: 'games/lanternlight/index.html?v=1',
      tag: T('BABA. HAYATTA KALMA · 3D', 'BABA. SURVIVAL · 3D'),
      lead: T('El feneri ve kıt mermiyle geceyi atlat: fenerleri yak, hurda topla, silah al, üssünü kur ve geliştir.', 'Survive the night with a torch and scarce ammo: light lanterns, earn scrap, buy weapons, build your base.'),
      tip: T('WASD yürü, fare ile nişan al, tık ateş, R şarjör, 1–4 silah, Boşluk fişek.', 'WASD move, mouse aim, click fire, R reload, 1–4 weapons, Space flare.')
    });
  }

  /* ==================== TRABZON YAYLA SAVUNMASI / 3D TOWER DEFENSE ==================== */
  function yaylaSavunmasi() {
    openEmbeddedGame({
      title: T('Trabzon Yayla Savunması', 'Trabzon Highland Defense'),
      url: 'games/yayla-savunmasi/index.html?v=1',
      tag: T('BABA. STRATEJİ · 3D Kule Savunma', 'BABA. STRATEGY · 3D Tower Defense'),
      lead: T('Yaylayı 10 dalga boyunca savun: taş platformlara Serender Okçu, Kaçkar Topçu, Fırtına Kulesi kur; Kemençe, Meşale ve Zigana Buzulu güçlerini doğru anda kullan.', 'Defend the highland for 10 waves: build towers on the stone pads and time your Kemençe, Torch and Glacier powers.'),
      tip: T('Platforma dokun → kule seç. Sürükleyerek döndür, iki parmakla yakınlaş. “PBR Kalibrasyon” panelinde ışığı gerçek yayla fotoğraflarına göre ölçüp ayarlayabilirsin.', 'Tap a pad → pick a tower. Drag to orbit, pinch to zoom. The “PBR Calibration” panel measures the lighting against real highland photos.')
    });
  }

  /* ==================== AMSTERDAM. / COFFEESHOP EMPIRE (3D) ==================== */
  function amsterdamCoffeeshop() {
    openEmbeddedGame({
      title: T('AMSTERDAM. — Coffeeshop İmparatorluğu', 'AMSTERDAM. — Coffeeshop Empire'),
      url: 'games/amsterdam-coffeeshop/index.html?v=12',
      tag: T('BABA. ÖZEL · Yalnız sahibine açık · Market simülasyonu', 'BABA. PRIVATE · Owner only · Store simulator'),
      lead: T('Market simülasyonu: tabletten toptan sipariş ver, kutuları vitrine diz, fiyatları belirle, tabelayı çevirip dükkânı aç; kasada ürün okut, kimlik kontrol et, para üstü ver. Seviye atla, lisans ve personel aç.', 'Store simulator: order stock on the tablet, shelve the boxes, set prices, flip the sign to open; scan items at the till, check IDs, give change. Level up to unlock licenses and staff.'),
      tip: T('WASD yürü, fareyle bak (ekrana tıkla), Tık/E etkileşim, Tab tablet, G kutuyu bırak, Esc menü. Telefonda sağ alttaki Etkileşim düğmesini kullan.', 'WASD to walk, mouse to look (click the screen), Click/E to interact, Tab for the tablet, G to drop a box, Esc for the menu. On phones use the Interact button.')
    });
  }

  /* ==================== JACK. / BOSTON'A GİDEN YOL ==================== */
  function jackBoston() {
    openEmbeddedGame({ title: T('JACK. — Boston\'a Giden Yol', 'JACK. — The Road to Boston'), url: 'games/jack-boston/index.html?v=59&t=' + Date.now(), tag: T('BABA. STORIES · 2.5D Açık Dünya', 'BABA. STORIES · 2.5D Open World'), lead: T('Paslı bir sedan, ilk aşk, ihanet ve Simena. Oakridge, Boston ve Trabzon\'da GTA: Chinatown Wars tarzı hikâyeli açık dünya — 10 bölüm.', 'A rusty sedan, first love, betrayal and Simena. A 10-chapter story-driven open world (Oakridge, Boston, Trabzon) in the style of GTA: Chinatown Wars.'), tip: T('Oyuna tıkla. WASD yürü/sür, F araca bin, E konuş, Sol tık vur, Boşluk el freni, P fotoğraf, Esc menü. İlerleme otomatik kaydedilir.', 'Click the game. WASD move/drive, F enter car, E talk, Left click attack, Space handbrake, P photo, Esc menu. Progress auto-saves.') });
  }

  /* ==================== SİS HATTI. / STORY PIXEL ART ==================== */
  function sisHatti() {
    openEmbeddedGame({
      title: T('SİS HATTI. — 02:17', 'FOG LINE. — 02:17'),
      url: 'games/sis-hatti/index.html',
      tag: T('BABA. STORIES · Pixel Art Hikâye', 'BABA. STORIES · Pixel Art Narrative'),
      lead: T('Lodos Limanı’nda kayıp bir yolcunun izini sür. Keşfet, insanlarla konuş, radyo bulmacasını çöz ve dört olası sondan hangisine ulaşacağına karar ver.', 'Explore a haunted harbor, talk to locals, solve a radio puzzle, and decide which of the multiple endings will be yours.'),
      tip: T('WASD veya ok tuşlarıyla gez, E ile etkileş, J ile günlüğü aç. Telefonda yön tuşları, dokunarak hareket ve etkileşim tuşu var. Oyun otomatik kaydedilir.', 'Move with WASD or arrows, E to interact, J for journal. Mobile controls and tap-to-move supported. Auto-save enabled.')
    });
    const page = root().querySelector('.game-page');if(page)page.classList.add('sis-page');
  }

  /* ==================== 2048 ==================== */
  function g2048() {
    const b = shell('2048', `<div class="g2-head"><div class="g2-sc"><small>${T('SKOR', 'SCORE')}</small><b class="sc">0</b></div><div class="g2-sc"><small>${T('EN İYİ', 'BEST')}</small><b class="bs">${ls.get('bb_best_2048', 0)}</b></div><button class="bb-btn" data-a="undo">↶ ${T('Geri', 'Undo')}</button><button class="bb-btn" data-a="new">${T('Yeni', 'New')}</button></div>
      <div class="g2-board"><div class="g2-cells">${'<i></i>'.repeat(16)}</div><div class="g2-tiles"></div><div class="g2-over" hidden></div></div><p class="bb-tip">${T('Parmağınla kaydır ya da ok tuşlarını kullan', 'Swipe with your finger or use the arrow keys')}</p>`);
    const tilesEl = b.querySelector('.g2-tiles'), scEl = b.querySelector('.sc'), bsEl = b.querySelector('.bs'), over = b.querySelector('.g2-over');
    let grid, score, id, hist = [], won = false;
    const save = () => ls.set('bb_2048_state', { grid: grid.map(r => r.map(t => t && t.v)), score, won });
    function fresh() { grid = Array.from({ length: 4 }, () => Array(4).fill(null)); score = 0; won = false; hist = []; add(); add(); over.hidden = true; render(true); }
    function add() { const e = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!grid[r][c]) e.push([r, c]); if (!e.length) return; const [r, c] = e[Math.floor(Math.random() * e.length)]; grid[r][c] = { v: Math.random() < .9 ? 2 : 4, id: ++id, isNew: true }; }
    id = 0;
    const st = ls.get('bb_2048_state', null);
    if (st && st.grid) { grid = st.grid.map(r => r.map(v => v ? { v, id: ++id } : null)); score = st.score || 0; won = !!st.won; render(true); } else fresh();
    function render(instant) {
      const live = new Set();
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const t = grid[r][c]; if (!t) continue; live.add(String(t.id));
        let e = tilesEl.querySelector(`[data-id="${t.id}"]`);
        if (!e) { e = document.createElement('div'); e.dataset.id = t.id; tilesEl.appendChild(e); if (t.isNew) e.classList.add('new'); }
        e.className = `g2-t v${Math.min(t.v, 4096)}${t.isNew ? ' new' : ''}${t.merged ? ' merged' : ''}`;
        e.textContent = t.v; e.style.setProperty('--r', r); e.style.setProperty('--c', c);
        if (instant) e.style.transition = 'none'; else e.style.transition = '';
        t.isNew = false; t.merged = false;
      }
      tilesEl.querySelectorAll('.g2-t').forEach(e => { if (!live.has(e.dataset.id)) { if (e.dataset.gone) return; e.dataset.gone = 1; setTimeout(() => e.remove(), 120); } });
      scEl.textContent = score; const best = Math.max(score, ls.get('bb_best_2048', 0)); ls.set('bb_best_2048', best); bsEl.textContent = best;
      save();
    }
    function move(dir) {
      if (!over.hidden) return;
      const prev = { g: grid.map(r => r.map(t => t && { v: t.v, id: t.id })), s: score };
      let moved = false, gain = 0;
      const get = (i, j) => dir === 'l' ? [i, j] : dir === 'r' ? [i, 3 - j] : dir === 'u' ? [j, i] : [3 - j, i];
      const next = Array.from({ length: 4 }, () => Array(4).fill(null));
      for (let i = 0; i < 4; i++) {
        const line = []; for (let j = 0; j < 4; j++) { const [r, c] = get(i, j); if (grid[r][c]) line.push(grid[r][c]); }
        const out = [];
        for (let k = 0; k < line.length; k++) {
          if (k + 1 < line.length && line[k].v === line[k + 1].v) {
            const m = { v: line[k].v * 2, id: line[k].id, merged: true }; gain += m.v; out.push(m);
            // birleşen ikinci taş birinciye doğru kayıp kaybolsun
            const ghost = tilesEl.querySelector(`[data-id="${line[k + 1].id}"]`); if (ghost) { const [r, c] = get(i, out.length - 1); ghost.style.setProperty('--r', r); ghost.style.setProperty('--c', c); ghost.dataset.gone = 1; setTimeout(() => ghost.remove(), 130); }
            k++;
          } else out.push(line[k]);
        }
        for (let j = 0; j < 4; j++) { const [r, c] = get(i, j); next[r][c] = out[j] || null; if ((grid[r][c] && grid[r][c].id) !== (next[r][c] && next[r][c].id) || (next[r][c] && next[r][c].merged)) moved = true; }
      }
      if (!moved) return;
      hist.push(prev); if (hist.length > 20) hist.shift();
      grid = next; score += gain; if (gain) blip(300 + Math.log2(gain) * 60, .1); add(); render(false);
      if (!won && grid.some(r => r.some(t => t && t.v >= 2048))) { won = true; showOver(T('🎉 2048! Harikasın!', '🎉 2048! Brilliant!'), true); if (true) confetti(); }
      else if (!canMove()) showOver(T('Hamle kalmadı', 'No moves left'));
    }
    function canMove() { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const t = grid[r][c]; if (!t) return true; if (c < 3 && grid[r][c + 1] && grid[r][c + 1].v === t.v) return true; if (r < 3 && grid[r + 1][c] && grid[r + 1][c].v === t.v) return true; } return false; }
    function showOver(t, canGo) { if (!canGo) typeof Scores !== 'undefined' && Scores.report('2048', score); over.hidden = false; over.innerHTML = `<b>${t}</b><span>${T('Skor', 'Score')}: ${score}</span><div>${canGo ? `<button class="bb-btn" data-a="go">${T('Devam et', 'Keep going')}</button>` : ''}<button class="bb-btn" data-a="again">${T('Yeni oyun', 'New game')}</button></div>`; over.querySelector('[data-a=again]').onclick = () => { ls.set('bb_2048_state', null); tilesEl.innerHTML = ''; fresh(); }; const g = over.querySelector('[data-a=go]'); if (g) g.onclick = () => { over.hidden = true; }; }
    b.querySelector('[data-a=new]').onclick = () => { click(); if (score > 0) typeof Scores !== 'undefined' && Scores.report('2048', score); ls.set('bb_2048_state', null); tilesEl.innerHTML = ''; fresh(); };
    b.querySelector('[data-a=undo]').onclick = () => { const h = hist.pop(); if (!h) return; click(); grid = h.g; score = h.s; over.hidden = true; tilesEl.innerHTML = ''; render(true); };
    const kd = e => { const d = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', a: 'l', d: 'r', w: 'u', s: 'd' }[e.key]; if (d) { e.preventDefault(); move(d); } };
    addEventListener('keydown', kd); onLeave(() => removeEventListener('keydown', kd));
    const board = b.querySelector('.g2-board'); let sx = 0, sy = 0, act = false;
    board.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; act = true; });
    board.addEventListener('pointerup', e => { if (!act) return; act = false; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')); });
    window.__g2048 = { move, get grid() { return grid; } };
  }

  /* ==================== SUDOKU ==================== */
  function sudokuGen(holes) {
    const g = Array(81).fill(0);
    const ok = (g, i, v) => { const r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3; for (let k = 0; k < 9; k++) { if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false; const rr = br + Math.floor(k / 3), cc = bc + k % 3; if (g[rr * 9 + cc] === v) return false; } return true; };
    const fill = (g) => { const i = g.indexOf(0); if (i < 0) return true; for (const v of shuffle9()) { if (ok(g, i, v)) { g[i] = v; if (fill(g)) return true; g[i] = 0; } } return false; };
    const shuffle9 = () => { const a = [1, 2, 3, 4, 5, 6, 7, 8, 9]; for (let i = 8; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const count = (g, lim) => { const i = g.indexOf(0); if (i < 0) return 1; let n = 0; for (let v = 1; v <= 9 && n < lim; v++) if (ok(g, i, v)) { g[i] = v; n += count(g, lim - n); g[i] = 0; } return n; };
    fill(g); const sol = g.slice(), puz = g.slice();
    const order = Array.from({ length: 81 }, (_, i) => i).sort(() => Math.random() - .5);
    let removed = 0;
    for (const i of order) { if (removed >= holes) break; const keep = puz[i]; puz[i] = 0; if (count(puz.slice(), 2) !== 1) puz[i] = keep; else removed++; }
    return { puz, sol };
  }
  const LVL = () => ({ kolay: T('Kolay', 'Easy'), orta: T('Orta', 'Medium'), zor: T('Zor', 'Hard') });
  function sudoku() {
    const lv = ls.get('bb_sudoku_level', 'orta');
    const b = shell('Sudoku', `<div class="sd-head"><div class="seg">${['kolay', 'orta', 'zor'].map(l => `<button data-l="${l}" class="${l === lv ? 'on' : ''}">${LVL()[l]}</button>`).join('')}</div><span class="sd-time">0:00</span><span class="sd-err">❌ 0</span></div>
      <div class="sd-grid"></div><div class="sd-tools"><button class="bb-btn" data-a="note">✏️ ${T('Not: Kapalı', 'Notes: Off')}</button><button class="bb-btn" data-a="erase">⌫ ${T('Sil', 'Erase')}</button><button class="bb-btn" data-a="hint">💡 ${T('İpucu', 'Hint')}</button></div>
      <div class="sd-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}</div>`);
    const gridEl = b.querySelector('.sd-grid'), tEl = b.querySelector('.sd-time'), eEl = b.querySelector('.sd-err');
    let P, S, cur, notes, sel = -1, noteMode = false, errs = 0, t0, timer, done = false;
    function start(level) {
      ls.set('bb_sudoku_level', level);
      b.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.dataset.l === level));
      gridEl.innerHTML = `<p class="bb-tip">${T('Bulmaca hazırlanıyor…', 'Preparing the puzzle…')}</p>`;
      setTimeout(() => {
        const { puz, sol } = sudokuGen({ kolay: 38, orta: 47, zor: 54 }[level]); P = puz; S = sol; cur = puz.slice(); notes = Array.from({ length: 81 }, () => new Set());
        sel = -1; errs = 0; eEl.textContent = '❌ 0'; done = false; t0 = Date.now(); clearInterval(timer); timer = setInterval(() => { if (!done) tEl.textContent = fmtT((Date.now() - t0) / 1000); }, 500);
        draw();
      }, 30);
    }
    onLeave(() => clearInterval(timer));
    function draw() {
      gridEl.innerHTML = '';
      const sv = sel >= 0 ? cur[sel] : 0;
      for (let i = 0; i < 81; i++) {
        const r = Math.floor(i / 9), c = i % 9, d = document.createElement('button');
        d.className = 'sd-c' + (P[i] ? ' given' : '') + (i === sel ? ' sel' : '') + (sel >= 0 && (Math.floor(sel / 9) === r || sel % 9 === c || (Math.floor(Math.floor(sel / 9) / 3) === Math.floor(r / 3) && Math.floor(sel % 9 / 3) === Math.floor(c / 3))) ? ' rel' : '') + (sv && cur[i] === sv ? ' same' : '') + (cur[i] && !P[i] && cur[i] !== S[i] ? ' bad' : '') + (c % 3 === 2 && c < 8 ? ' br' : '') + (r % 3 === 2 && r < 8 ? ' bb' : '');
        if (cur[i]) d.textContent = cur[i];
        else if (notes[i].size) d.innerHTML = `<span class="nt">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<i>${notes[i].has(n) ? n : ''}</i>`).join('')}</span>`;
        d.onclick = () => { sel = i; draw(); };
        gridEl.appendChild(d);
      }
      b.querySelectorAll('.sd-pad button').forEach(x => { const n = +x.dataset.n; x.classList.toggle('full', cur.filter(v => v === n).length >= 9); });
    }
    function put(n) {
      if (done || sel < 0 || P[sel]) return;
      if (noteMode) { notes[sel].has(n) ? notes[sel].delete(n) : notes[sel].add(n); draw(); return; }
      cur[sel] = n; notes[sel].clear();
      if (n !== S[sel]) { errs++; eEl.textContent = '❌ ' + errs; blip(160, .15); }
      else { blip(660, .07); const r = Math.floor(sel / 9), c = sel % 9; for (let k = 0; k < 9; k++) { notes[r * 9 + k].delete(n); notes[k * 9 + c].delete(n); notes[(r - r % 3 + Math.floor(k / 3)) * 9 + (c - c % 3 + k % 3)].delete(n); } }
      draw();
      if (cur.every((v, i) => v === S[i])) { done = true; clearInterval(timer); const t = (Date.now() - t0) / 1000; const best = ls.get('bb_best_sudoku', null); if (!best || t < best) ls.set('bb_best_sudoku', Math.round(t)); { const lvl = ls.get('bb_sudoku_level', 'orta'); if (lvl !== 'kolay' && typeof Scores !== 'undefined') Scores.report('sudoku', Math.round(t), { level: lvl, errs }); } if (true) confetti(); if (true) Snd.win(); toast(T(`🧩 Bitti! ${fmtT(t)} · ${errs} hata`, `🧩 Solved! ${fmtT(t)} · ${errs} mistakes`)); }
    }
    b.querySelectorAll('.sd-pad button').forEach(x => x.onclick = () => put(+x.dataset.n));
    b.querySelectorAll('.seg button').forEach(x => x.onclick = () => { click(); start(x.dataset.l); });
    b.querySelector('[data-a=note]').onclick = e => { noteMode = !noteMode; e.target.textContent = '✏️ ' + (noteMode ? T('Not: Açık', 'Notes: On') : T('Not: Kapalı', 'Notes: Off')); e.target.classList.toggle('on', noteMode); };
    b.querySelector('[data-a=erase]').onclick = () => { if (sel >= 0 && !P[sel]) { cur[sel] = 0; notes[sel].clear(); draw(); } };
    b.querySelector('[data-a=hint]').onclick = () => { if (done) return; let i = sel >= 0 && !P[sel] && cur[sel] !== S[sel] ? sel : cur.findIndex((v, k) => v !== S[k]); if (i < 0) return; sel = i; const nm = noteMode; noteMode = false; put(S[i]); noteMode = nm; };
    const kd = e => { if (/^[1-9]$/.test(e.key)) put(+e.key); else if (e.key === 'Backspace' || e.key === 'Delete') b.querySelector('[data-a=erase]').click(); else if (sel >= 0 && e.key.startsWith('Arrow')) { e.preventDefault(); const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key]; sel = (sel + d + 81) % 81; draw(); } };
    addEventListener('keydown', kd); onLeave(() => removeEventListener('keydown', kd));
    start(lv);
    window.__sudoku = { solve: () => { for (let i = 0; i < 81; i++) if (!P[i] && cur[i] !== S[i]) { sel = i; put(S[i]); } } };
  }

  /* ==================== MAYIN TARLASI ==================== */
  function mines() {
    const lv = ls.get('bb_mines_level', 'orta');
    const LV = { kolay: [9, 9, 10], orta: [9, 14, 22], zor: [12, 18, 45] };
    const b = shell(T('Mayın<br>Tarlası', 'Mine-<br>sweeper'), `<div class="sd-head"><div class="seg">${Object.keys(LV).map(l => `<button data-l="${l}" class="${l === lv ? 'on' : ''}">${LVL()[l]}</button>`).join('')}</div><span class="mn-left">💣 0</span><span class="mn-time">0:00</span></div>
      <div class="mn-wrap"><div class="mn-grid"></div></div><div class="sd-tools"><button class="bb-btn mn-mode" data-a="mode">⛏️ ${T('Kazma modu', 'Dig mode')}</button><button class="bb-btn" data-a="new">🙂 ${T('Yeni', 'New')}</button></div><p class="bb-tip">${T('Uzun bas: bayrak · Açık sayıya dokun: çevresini aç', 'Long-press: flag · Tap an open number: clear around it')}</p>`);
    const gridEl = b.querySelector('.mn-grid'), leftEl = b.querySelector('.mn-left'), tEl = b.querySelector('.mn-time'), modeB = b.querySelector('[data-a=mode]');
    let W, H, M, cells, first, over, flagMode = false, t0, timer, level = lv;
    onLeave(() => clearInterval(timer));
    function start(l) {
      level = l; ls.set('bb_mines_level', l); b.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.dataset.l === l));
      [W, H, M] = LV[l]; cells = Array.from({ length: W * H }, () => ({ m: false, n: 0, o: false, f: false })); first = true; over = false;
      clearInterval(timer); tEl.textContent = '0:00'; gridEl.style.gridTemplateColumns = `repeat(${W},1fr)`; gridEl.style.setProperty('--w', W);
      gridEl.innerHTML = cells.map((_, i) => `<button class="mn-c" data-i="${i}"></button>`).join(''); bind(); count();
    }
    const nb = i => { const x = i % W, y = Math.floor(i / W), r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H) r.push(ny * W + nx); } return r; };
    function plant(safe) { const ban = new Set([safe, ...nb(safe)]); let k = 0; while (k < M) { const i = Math.floor(Math.random() * W * H); if (ban.has(i) || cells[i].m) continue; cells[i].m = true; k++; } cells.forEach((c, i) => c.n = nb(i).filter(j => cells[j].m).length); t0 = Date.now(); timer = setInterval(() => { if (!over) tEl.textContent = fmtT((Date.now() - t0) / 1000); }, 500); }
    function openC(i) {
      const c = cells[i]; if (c.o || c.f) return;
      if (first) { first = false; plant(i); }
      c.o = true;
      if (c.m) return lose(i);
      if (!c.n) { const st = [i]; while (st.length) { const k = st.pop(); for (const j of nb(k)) { const d = cells[j]; if (!d.o && !d.f && !d.m) { d.o = true; if (!d.n) st.push(j); } } } }
    }
    function act(i, flag) {
      if (over) return; const c = cells[i];
      if (flag) { if (!c.o) { c.f = !c.f; blip(c.f ? 880 : 440, .06); } }
      else if (c.o && c.n) { const f = nb(i).filter(j => cells[j].f).length; if (f === c.n) nb(i).forEach(j => openC(j)); }
      else openC(i);
      paint(); count(); check();
    }
    function paint() { gridEl.querySelectorAll('.mn-c').forEach((e, i) => { const c = cells[i]; e.className = 'mn-c' + (c.o ? ' o n' + c.n : '') + (c.f && !c.o ? ' f' : '') + (over && c.m ? ' m' : '') + (c.boom ? ' boom' : ''); e.textContent = c.o ? (c.m ? '💥' : c.n || '') : c.f ? '🚩' : (over && c.m ? '💣' : ''); }); }
    function count() { leftEl.textContent = '💣 ' + (M - cells.filter(c => c.f).length); }
    function lose(i) { over = true; cells[i].boom = true; clearInterval(timer); paint(); blip(120, .4, .08); toast(T('💥 Mayına bastın! Tekrar dene', '💥 You hit a mine! Have another go')); }
    function check() { if (over) return; if (cells.every(c => c.m || c.o)) { over = true; clearInterval(timer); const t = (Date.now() - t0) / 1000; if (level !== 'kolay') { const bst = ls.get('bb_best_mines', null); if (!bst || t < bst) ls.set('bb_best_mines', Math.round(t)); typeof Scores !== 'undefined' && Scores.report('mines', Math.round(t), { level }); } cells.forEach(c => { if (c.m) c.f = true; }); paint(); if (true) confetti(); toast(T(`😎 Tarla temizlendi! ${fmtT(t)}`, `😎 Field cleared! ${fmtT(t)}`)); } }
    function bind() {
      gridEl.querySelectorAll('.mn-c').forEach(e => {
        const i = +e.dataset.i; let lt = null, longP = false;
        e.addEventListener('pointerdown', () => { longP = false; lt = setTimeout(() => { longP = true; act(i, true); if (navigator.vibrate) navigator.vibrate(25); }, 420); });
        const cancel = () => clearTimeout(lt);
        e.addEventListener('pointerup', () => { cancel(); if (!longP) act(i, flagMode); });
        e.addEventListener('pointerleave', cancel); e.addEventListener('contextmenu', ev => { ev.preventDefault(); cancel(); if (!longP) act(i, true); longP = true; });
      });
    }
    modeB.onclick = () => { flagMode = !flagMode; modeB.textContent = flagMode ? T('🚩 Bayrak modu', '🚩 Flag mode') : T('⛏️ Kazma modu', '⛏️ Dig mode'); modeB.classList.toggle('on', flagMode); };
    b.querySelector('[data-a=new]').onclick = () => { click(); start(level); };
    b.querySelectorAll('.seg button').forEach(x => x.onclick = () => { click(); start(x.dataset.l); });
    start(lv);
    window.__mines = { win: () => { if (first) act(0, false); cells.forEach((c, i) => { if (!c.m && !c.o) { c.o = true; } }); paint(); check(); }, get over() { return over; } };
  }

  /* ==================== BLOK YIĞ (Tetris tarzı) ==================== */
  function blocks() {
    const b = shell(T('Blok Yığ', 'Block Stack'), `<div class="bk-wrap"><canvas class="bk-cv" width="200" height="400"></canvas><div class="bk-side"><div class="g2-sc"><small>${T('SKOR', 'SCORE')}</small><b class="sc">0</b></div><div class="g2-sc"><small>${T('SATIR', 'LINES')}</small><b class="ln">0</b></div><div class="g2-sc"><small>${T('SEVİYE', 'LEVEL')}</small><b class="lvv">1</b></div><div class="g2-sc"><small>${T('SIRADAKİ', 'NEXT')}</small><canvas class="bk-nx" width="80" height="80"></canvas></div><div class="g2-sc"><small>${T('EN İYİ', 'BEST')}</small><b class="bs">${ls.get('bb_best_blocks', 0)}</b></div><button class="bb-btn" data-a="pause">⏸</button></div></div>
      <div class="bk-ctrl"><button data-k="l">◀</button><button data-k="rot">⟳</button><button data-k="r">▶</button><button data-k="d">▼</button><button data-k="drop">⤓</button></div><div class="bk-over" hidden></div>`);
    const cv = b.querySelector('.bk-cv'), g = cv.getContext('2d'), nx = b.querySelector('.bk-nx').getContext('2d');
    const COLS = 10, ROWS = 20;
    const SH = { I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]] };
    const COL = { I: '#4fd1ff', O: '#ffd23f', T: '#b06bff', S: '#43d17a', Z: '#ff5d6c', J: '#4f7bff', L: '#ff9a3c' };
    let board, piece, nextK, score, lines, level, dropT, run = true, paused = false, overF = false, bag = [], clearing = null;
    const sz = () => { const W = cv.clientWidth || 200; return W / COLS; };
    function newBag() { bag = Object.keys(SH).sort(() => Math.random() - .5); }
    function take() { if (!bag.length) newBag(); return bag.pop(); }
    function spawn() { const k = nextK || take(); nextK = take(); piece = { k, cells: SH[k].map(c => c.slice()), x: 3, y: k === 'I' ? -1 : 0 }; if (collide(piece.cells, piece.x, piece.y)) gameOver(); drawNext(); }
    function collide(cells, x, y) { return cells.some(([cx, cy]) => { const X = cx + x, Y = cy + y; return X < 0 || X >= COLS || Y >= ROWS || (Y >= 0 && board[Y][X]); }); }
    function rotate() { if (piece.k === 'O') return; const size = piece.k === 'I' ? 4 : 3; const rc = piece.cells.map(([x, y]) => [size - 1 - y, x]); for (const kx of [0, -1, 1, -2, 2]) if (!collide(rc, piece.x + kx, piece.y)) { piece.cells = rc; piece.x += kx; blip(520, .04, .03); return; } }
    function lock() {
      piece.cells.forEach(([cx, cy]) => { const Y = cy + piece.y; if (Y >= 0) board[Y][cx + piece.x] = piece.k; });
      const full = []; board.forEach((r, y) => { if (r.every(v => v)) full.push(y); });
      if (full.length) { clearing = { rows: full, t: 0 }; blip(700 + full.length * 100, .2, .06); }
      else spawn();
    }
    function finishClear() {
      const n = clearing.rows.length; board = board.filter((_, y) => !clearing.rows.includes(y)); while (board.length < ROWS) board.unshift(Array(COLS).fill(null));
      lines += n; score += [0, 100, 300, 500, 800][n] * level; level = 1 + Math.floor(lines / 10); clearing = null; hud(); spawn();
    }
    function hud() { b.querySelector('.sc').textContent = score; b.querySelector('.ln').textContent = lines; b.querySelector('.lvv').textContent = level; const best = Math.max(score, ls.get('bb_best_blocks', 0)); ls.set('bb_best_blocks', best); b.querySelector('.bs').textContent = best; }
    function stepDown(soft) { if (!piece || clearing) return; if (!collide(piece.cells, piece.x, piece.y + 1)) { piece.y++; if (soft) score += 1; } else lock(); }
    function hardDrop() { if (!piece || clearing) return; let d = 0; while (!collide(piece.cells, piece.x, piece.y + 1)) { piece.y++; d++; } score += d * 2; lock(); hud(); }
    function moveX(dx) { if (piece && !clearing && !collide(piece.cells, piece.x + dx, piece.y)) piece.x += dx; }
    function gameOver() { overF = true; run = false; if (score > 0) typeof Scores !== 'undefined' && Scores.report('blocks', score, { lines }); const o = b.querySelector('.bk-over'); o.hidden = false; o.innerHTML = `<b>${T('Oyun bitti', 'Game over')}</b><span>${T('Skor', 'Score')}: ${score}</span><button class="bb-btn">${T('Yeniden başla', 'Play again')}</button>`; o.querySelector('button').onclick = () => { o.hidden = true; start(); }; hud(); }
    function cell(x, y, k, s, alpha) { g.globalAlpha = alpha || 1; const c = COL[k]; g.fillStyle = c; g.beginPath(); g.roundRect(x * s + 1, y * s + 1, s - 2, s - 2, s * .18); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x * s + 3, y * s + 3, s - 6, s * .22); g.globalAlpha = 1; }
    function draw() {
      const s = sz(), W = COLS * s, H = ROWS * s, dpr = Math.min(devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.strokeStyle = 'rgba(255,255,255,.05)'; for (let x = 1; x < COLS; x++) { g.beginPath(); g.moveTo(x * s, 0); g.lineTo(x * s, H); g.stroke(); }
      board.forEach((r, y) => r.forEach((k, x) => { if (k) cell(x, y, k, s, clearing && clearing.rows.includes(y) ? (Math.sin(clearing.t * 30) > 0 ? 1 : .3) : 1); }));
      if (piece && !clearing) {
        let gy = piece.y; while (!collide(piece.cells, piece.x, gy + 1)) gy++;
        piece.cells.forEach(([cx, cy]) => { if (cy + gy >= 0) cell(cx + piece.x, cy + gy, piece.k, s, .22); });
        piece.cells.forEach(([cx, cy]) => { if (cy + piece.y >= 0) cell(cx + piece.x, cy + piece.y, piece.k, s); });
      }
    }
    function drawNext() { nx.clearRect(0, 0, 80, 80); const c = SH[nextK], s = 18; const minx = Math.min(...c.map(p => p[0])), maxx = Math.max(...c.map(p => p[0])), miny = Math.min(...c.map(p => p[1])), maxy = Math.max(...c.map(p => p[1])); const ox = (80 - (maxx - minx + 1) * s) / 2 - minx * s, oy = (80 - (maxy - miny + 1) * s) / 2 - miny * s; nx.fillStyle = COL[nextK]; c.forEach(([x, y]) => { nx.beginPath(); nx.roundRect(ox + x * s + 1, oy + y * s + 1, s - 2, s - 2, 3); nx.fill(); }); }
    let last = performance.now();
    function loop(t) {
      if (!run) return; const dt = Math.min(.1, (t - last) / 1000); last = t;
      if (!paused) {
        if (clearing) { clearing.t += dt; if (clearing.t > .35) finishClear(); }
        else { dropT += dt; const iv = Math.max(.08, .8 - (level - 1) * .07); if (dropT > iv) { dropT = 0; stepDown(false); } }
      }
      draw(); requestAnimationFrame(loop);
    }
    function start() { board = Array.from({ length: ROWS }, () => Array(COLS).fill(null)); score = 0; lines = 0; level = 1; dropT = 0; nextK = null; newBag(); overF = false; paused = false; clearing = null; spawn(); hud(); if (!run) { run = true; last = performance.now(); requestAnimationFrame(loop); } }
    onLeave(() => { run = false; });
    const act = k => { if (overF || paused) return; if (k === 'l') moveX(-1); else if (k === 'r') moveX(1); else if (k === 'rot') rotate(); else if (k === 'd') { stepDown(true); hud(); } else if (k === 'drop') hardDrop(); };
    b.querySelectorAll('.bk-ctrl button').forEach(btn => {
      let rt = null; const k = btn.dataset.k;
      btn.addEventListener('pointerdown', e => { e.preventDefault(); act(k); if (k === 'l' || k === 'r' || k === 'd') rt = setInterval(() => act(k), 90); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, () => clearInterval(rt)));
    });
    b.querySelector('[data-a=pause]').onclick = e => { paused = !paused; e.target.textContent = paused ? '▶' : '⏸'; };
    const kd = e => { const m = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'rot', ArrowDown: 'd', ' ': 'drop', x: 'rot', z: 'rot' }[e.key]; if (m) { e.preventDefault(); act(m); } if (e.key === 'p') b.querySelector('[data-a=pause]').click(); };
    addEventListener('keydown', kd); onLeave(() => removeEventListener('keydown', kd));
    // kaydırma: sağ/sol taşı, aşağı bırak, dokun döndür
    let sx = 0, sy = 0, moved = 0;
    cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; moved = 0; });
    cv.addEventListener('pointermove', e => { if (!e.buttons && e.pointerType === 'mouse') return; const s = sz(), dx = e.clientX - sx; if (Math.abs(dx) > s) { act(dx > 0 ? 'r' : 'l'); sx = e.clientX; moved = 1; } });
    cv.addEventListener('pointerup', e => { const dy = e.clientY - sy; if (dy > 60) act('drop'); else if (!moved && Math.abs(dy) < 10) act('rot'); });
    run = false; start();
    window.__blocks = { get score() { return score; }, get lines() { return lines; }, drop: hardDrop, get over() { return overF; } };
  }

  /* ---------------- yönlendirme ---------------- */
  function lockScreen() {
    document.body.classList.add('locked');
    document.body.classList.remove('work-mode', 'dark-mode', 'cbn-mode', 'cbn-dark', 'guest', 'baba-play-route', 'baba-play-embedded');
    document.getElementById('bbMobileNav')?.remove();
    syncLockBtn();
    const m = fromUrl(), pc = m ? m.c : '', pn = m ? m.n : '';
    const hasInvite = !!(pc || pn);
    const worlds = [
      { id: 'cbn', n: '01', cls: 'c-cbn', wide: true, title: 'CBN.', sub: T('Notlar, görevler ve kişisel planlama', 'Notes, tasks and personal planning') },
      { id: 'oyunlar', n: '02', cls: 'c-oyun', title: T('OYUN.', 'GAMES.'), sub: T('50+ 3D ve 2.5D oyun', '50+ 3D & 2.5D games') },
      { id: 'zen', n: '03', cls: 'c-zen', title: 'ZEN.', sub: T('Işık, su ve sakin sahneler', 'Light, water and calm scenes') },
      { id: 'hayat', n: '04', cls: 'c-hayat', title: T('HAYAT.', 'LIFE.'), sub: T('Seyahat, harita ve fotoğraf', 'Travel, maps and photography') },
      { id: 'roman', n: '05', cls: 'c-roman', href: 'roman/kitaplik.html', title: T('ROMAN.', 'NOVELS.'), sub: T('Sinematik roman kitaplığı', 'Cinematic novel library') }
    ];
    const tileHtml = (w, i) => w.href
      ? `<a class="bb-gw ${w.cls}${w.wide ? ' wide' : ''}" href="${w.href}" style="--i:${i}">
      <span class="hub-sheen" aria-hidden="true"></span>
      <span class="bb-gw-3d" aria-hidden="true">${HUB_3D[w.id] || ''}</span>
      <span class="bb-gw-n">${w.n}</span>
      <strong>${w.title}</strong>
      <small>${w.sub}</small>
    </a>`
      : `<button type="button" class="bb-gw ${w.cls}${w.wide ? ' wide' : ''}" data-world="${esc(w.title)}" style="--i:${i}">
      <span class="hub-sheen" aria-hidden="true"></span>
      <span class="bb-gw-3d" aria-hidden="true">${HUB_3D[w.id] || ''}</span>
      <span class="bb-gw-n">${w.n}</span>
      <strong>${w.title}</strong>
      <small>${w.sub}</small>
    </button>`;

    root().innerHTML = `<section class="bb-gate" aria-label="${T('Giriş ekranı', 'Sign in screen')}">
      <div class="bb-gate-bg" aria-hidden="true"><i class="bg-orb o1"></i><i class="bg-orb o2"></i><i class="bg-orb o3"></i></div>
      <div class="bb-gate-stage">
        <p class="bb-gate-eyebrow">Oğuzhan Çoban <span aria-hidden="true">·</span> ${T('Kişisel dünya', 'Personal world')}</p>
        <h1 class="bb-gate-title">BABA<span class="bb-gate-dot">.</span></h1>
        <p class="bb-gate-lead">${T('Notlar, sakin sahneler, yolculuklar, romanlar ve elliden fazla oyun — hepsi tek çatı altında.', 'Notes, calm scenes, journeys, novels and over fifty games — all under one roof.')}</p>
        <div class="bb-gate-worlds">${worlds.map(tileHtml).join('')}</div>
      </div>
      <div class="bb-gate-panel-wrap">
        <div class="bb-gate-card">
          <div class="bb-gate-head">
            <h2>${T('Giriş yap', 'Sign in')}</h2>
            <p class="bb-gate-sub" data-gate-prompt>${T('Kaldığın yerden devam etmek için giriş yap.', 'Sign in to continue where you left off.')}</p>
          </div>
          <div class="bb-gate-tabs" role="tablist" aria-label="${T('Giriş yöntemi', 'Sign in method')}">
            <button type="button" role="tab" data-tab="admin" aria-selected="${!hasInvite}" class="${!hasInvite ? 'on' : ''}">${T('Admin', 'Admin')}</button>
            <button type="button" role="tab" data-tab="invite" aria-selected="${hasInvite}" class="${hasInvite ? 'on' : ''}">${T('Davet kodu', 'Invite code')}</button>
          </div>

          <div class="bb-gate-pane" data-pane="admin" ${hasInvite ? 'hidden' : ''}>
            <p class="bb-gate-label">${T('6 haneli yönetici şifresi', '6-digit admin PIN')}</p>
            <div class="bb-gate-dots" aria-label="${T('Şifre haneleri', 'PIN digits')}">${'<i></i>'.repeat(PIN_LEN)}</div>
            <p class="bb-gate-msg" data-pin-msg role="status" aria-live="polite">${T('Klavyeden yazabilir ya da aşağıdan dokunabilirsin', 'Type on your keyboard or tap below')}</p>
            <div class="bb-gate-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⌫'].map(k => `<button type="button" data-k="${k}" aria-label="${k === 'C' ? T('Temizle', 'Clear') : k === '⌫' ? T('Sil', 'Backspace') : k}">${k}</button>`).join('')}</div>
          </div>

          <div class="bb-gate-pane" data-pane="invite" ${hasInvite ? '' : 'hidden'}>
            <form class="bb-gate-form" data-f="inv">
              <label><span>${T('Adın', 'Your name')}</span><input name="n" placeholder="${T('Örn. Ali', 'e.g. Alex')}" value="${esc(pn)}" required maxlength="40" autocomplete="name"></label>
              <label><span>${T('Davet kodu', 'Invitation code')}</span><input name="c" placeholder="${T('Örn. B-1A2B3C', 'e.g. B-1A2B3C')}" value="${esc(pc)}" required maxlength="12" autocomplete="off"></label>
              <p class="bb-gate-msg err" data-inv-msg role="status" aria-live="polite"></p>
              <button type="submit" class="bb-gate-cta">${T('Davet ile gir', 'Sign in with invite')}</button>
            </form>
            <button type="button" class="bb-gate-link" data-a="toggle-req" aria-expanded="false">${T('Davet kodun yok mu? Katılma isteği gönder', 'No invite code? Request access')}</button>
            <form class="bb-gate-form bb-gate-req" data-f="req" hidden>
              <label><span>${T('Adın', 'Your name')}</span><input name="n" placeholder="${T('Adın', 'Your name')}" required maxlength="40"></label>
              <label><span>${T('Kısa bir not (isteğe bağlı)', 'Short note (optional)')}</span><textarea name="m" rows="2" placeholder="${T('Kısaca kendini tanıt…', 'Say hello…')}" maxlength="300"></textarea></label>
              <button type="submit" class="bb-gate-cta ghost">${T('İsteği gönder', 'Send request')}</button>
            </form>
          </div>

          <div class="bb-gate-foot">
            <button type="button" class="bb-gate-guest" data-a="guest">${T('Misafir olarak devam et', 'Continue as guest')} <span aria-hidden="true">→</span></button>
            <p class="bb-gate-note">${T('Admin kayıtların ve CBN notların her girişte kaldığı yerden açılır.', 'Your admin records and CBN notes resume automatically on every sign-in.')}</p>
          </div>
        </div>
      </div>
    </section>`;

    const q = s => root().querySelector(s);
    const gate = q('.bb-gate');
    const card = q('.bb-gate-card');
    const promptEl = q('[data-gate-prompt]');
    let tab = hasInvite ? 'invite' : 'admin';

    function leaveToApp(fn) {
      gate.classList.add('is-leaving');
      setTimeout(fn, 210);
    }

    // Sekme geçişi
    root().querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
      click();
      tab = b.dataset.tab;
      root().querySelectorAll('[data-tab]').forEach(x => { const on = x.dataset.tab === tab; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
      root().querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== tab; });
      if (tab === 'invite') { const inp = q('[data-f=inv] input[name=n]'); if (inp) setTimeout(() => inp.focus(), 40); }
    });

    // İçerik kartlarına tıklayınca giriş kartını yönlendir (ölü tıklama yok)
    root().querySelectorAll('button.bb-gw').forEach(tile => {
      tile.onclick = () => {
        click();
        promptEl.textContent = T(`${tile.dataset.world} alanına girmek için giriş yap.`, `Sign in to enter ${tile.dataset.world}`);
        card.classList.remove('is-nudged'); void card.offsetWidth; card.classList.add('is-nudged');
        if (window.matchMedia('(max-width: 960px)').matches) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    });

    // Masaüstünde sahneye yumuşak 3D paralaks
    if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const worldsBox = q('.bb-gate-worlds');
      const onMove = e => {
        const r = worldsBox.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / (r.width || 1) - .5) * 2));
        const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / (r.height || 1) - .5) * 2));
        worldsBox.style.setProperty('--gx', (nx * 6).toFixed(2) + 'px');
        worldsBox.style.setProperty('--gy', (ny * 6).toFixed(2) + 'px');
      };
      const onLeaveStage = () => { worldsBox.style.setProperty('--gx', '0px'); worldsBox.style.setProperty('--gy', '0px'); };
      gate.addEventListener('pointermove', onMove, { passive: true });
      gate.addEventListener('pointerleave', onLeaveStage);
      onLeave(() => { gate.removeEventListener('pointermove', onMove); gate.removeEventListener('pointerleave', onLeaveStage); });
    }

    // Admin 6 haneli PIN tuş takımı + klavye desteği
    let v = '', checking = false;
    const dots = [...root().querySelectorAll('.bb-gate-dots i')];
    const dotsBox = q('.bb-gate-dots');
    const pinMsg = q('[data-pin-msg]');
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < v.length));
    const pressKey = k => {
      if (checking) return;
      click();
      if (k === 'C') { v = ''; paint(); pinMsg.classList.remove('err'); pinMsg.textContent = T('Klavyeden yazabilir ya da aşağıdan dokunabilirsin', 'Type on your keyboard or tap below'); return; }
      if (k === '⌫') { v = v.slice(0, -1); paint(); return; }
      if (v.length >= PIN_LEN) return;
      v += k; paint();
      if (v.length === PIN_LEN) {
        checking = true;
        card.classList.add('is-busy');
        pinMsg.classList.remove('err');
        pinMsg.textContent = T('Kontrol ediliyor…', 'Checking…');
        setTimeout(async () => {
          const res = await BABAAuth.verifyPin(v);
          if (res.ok) {
            dotsBox.classList.add('ok');
            pinMsg.textContent = T('Hoş geldin, kayıtların yükleniyor…', 'Welcome back, loading your records…');
            await completeAdminLogin();
            leaveToApp(() => {
              if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
              render();
              toast(T('Admin girişi açıldı · kayıtların yüklendi', 'Admin signed in · your records are loaded'));
            });
            return;
          }
          checking = false;
          card.classList.remove('is-busy');
          dotsBox.classList.remove('bad'); void dotsBox.offsetWidth; dotsBox.classList.add('bad');
          const wait = res.waitMs > 0 ? Math.ceil(res.waitMs / 1000) : 0;
          pinMsg.classList.add('err');
          pinMsg.textContent = wait
            ? T(`Çok fazla deneme. ${wait} sn sonra tekrar dene`, `Too many attempts. Try again in ${wait}s`)
            : T('Şifre yanlış, tekrar dene', 'Wrong PIN, please try again');
          v = ''; paint();
          setTimeout(() => dotsBox.classList.remove('bad'), 460);
        }, 120);
      }
    };
    root().querySelectorAll('.bb-gate-keys button').forEach(b => { b.onclick = () => pressKey(b.dataset.k); });
    const onKeyDown = e => {
      if (tab !== 'admin' || checking) return;
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pressKey(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); pressKey('⌫'); }
      else if (e.key === 'Escape') { e.preventDefault(); pressKey('C'); }
    };
    addEventListener('keydown', onKeyDown);
    onLeave(() => removeEventListener('keydown', onKeyDown));

    // Davet kodu formu
    q('[data-f=inv]').onsubmit = e => {
      e.preventDefault();
      const f = e.target, n = f.n.value.trim(), c = f.c.value.trim().toUpperCase();
      if (inviteCode(n) !== c) {
        q('[data-inv-msg]').textContent = T('Kod bu isimle eşleşmiyor. Adını davetteki gibi yaz.', 'That code doesn’t match this name. Type your name exactly as it appears in the invitation.');
        return;
      }
      guest = { name: n, code: c, at: Date.now() };
      ls.set('baba_guest', guest);
      leaveToApp(() => {
        if (location.hash) location.hash = '';
        guestUrl();
        render();
      });
    };

    // Katılma isteği aç/kapat
    const reqBtn = q('[data-a=toggle-req]'), reqForm = q('[data-f=req]');
    reqBtn.onclick = () => {
      click();
      const open = reqForm.hidden;
      reqForm.hidden = !open;
      reqBtn.setAttribute('aria-expanded', String(open));
      if (open) { const inp = reqForm.querySelector('input[name=n]'); if (inp) setTimeout(() => inp.focus(), 40); }
    };
    reqForm.onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      const t = T(`Merhaba Oğuzhan, BABA. uygulamasına katılmak istiyorum.\nAdım: ${f.n.value.trim()}${f.m.value.trim() ? '\nNot: ' + f.m.value.trim() : ''}`, `Hi Oğuzhan, I’d like to join the BABA. app.\nMy name: ${f.n.value.trim()}${f.m.value.trim() ? '\nNote: ' + f.m.value.trim() : ''}`);
      if (navigator.share) navigator.share({ title: T('BABA. katılma isteği', 'BABA. join request'), text: t }).catch(() => {});
      else {
        const a = document.createElement('a'); a.href = 'https://wa.me/?text=' + encodeURIComponent(t); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.click();
      }
    };

    // Misafir girişi
    q('[data-a=guest]').onclick = () => {
      click();
      guestEntered = true;
      try { sessionStorage.setItem('baba_entered', '1'); } catch (e) {}
      leaveToApp(() => {
        if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
        render();
      });
    };
  }
  // A dedicated viewport for every catalog game, without the site's navigation.
  // Keep the existing iframe DOM and input handlers: wheel, pointer lock and saves
  // belong to the individual game, not to the outer shell.
  function gameViewport(route) {
    const game = GAMES.find(g => g.id === route);
    if (!game) return;
    const view = root();
    const page = view.querySelector('.game-page');
    const iframe = page && page.querySelector('.vd-frame iframe, .dsan-frame iframe');
    const frame = iframe && iframe.parentElement;
    const bar = document.createElement('div');
    bar.className = 'baba-play-bar';
    bar.innerHTML = '<a class="baba-play-back" href="#oyunlar">' + T('← Oyunlar', '← Games') + '</a><strong class="baba-play-title"></strong><div class="baba-play-actions"></div>';
    bar.querySelector('.baba-play-title').textContent = P(game.name);
    const actions = bar.querySelector('.baba-play-actions');
    if (frame) {
      document.body.classList.add('baba-play-embedded');
      page.classList.add('baba-play-page');
      frame.classList.add('baba-play-frame');
      const tips = Array.from(page.querySelectorAll('.bb-tip')).map(el => el.textContent.trim()).filter(Boolean);
      if (tips.length) {
        const details = document.createElement('details');
        details.className = 'baba-play-help';
        const summary = document.createElement('summary');
        summary.textContent = T('Yardım', 'Help');
        const content = document.createElement('div');
        content.textContent = tips.join(' • ');
        details.append(summary, content);
        actions.append(details);
      }
      const sdkPause = page.querySelector('[data-a=pause]');   // BABA Game SDK düğmesi (Aşama 08): oyun çubuğuna taşınır
      if (sdkPause) { sdkPause.classList.remove('bb-btn'); actions.append(sdkPause); }
      const direct = document.createElement('a');
      direct.href = iframe.src;
      direct.target = '_blank';
      direct.rel = 'noopener';
      direct.textContent = '↗';
      direct.title = T('Yeni sekmede aç', 'Open in a new tab');
      direct.setAttribute('aria-label', direct.title);
      actions.append(direct);
    }
    const request = view.requestFullscreen || view.webkitRequestFullscreen;
    const isFull = () => (document.fullscreenElement || document.webkitFullscreenElement) === view;
    const exit = () => {
      const fn = document.exitFullscreen || document.webkitExitFullscreen;
      if (isFull() && fn) Promise.resolve(fn.call(document)).catch(() => {});
    };
    let sync = () => {};
    if (request) {
      const btn = document.createElement('button');
      btn.type = 'button';
      sync = () => {
        btn.textContent = isFull() ? '⤢' : '⛶';
        btn.title = isFull() ? T('Tam ekrandan çık', 'Exit fullscreen') : T('Tam ekran', 'Fullscreen');
        btn.setAttribute('aria-label', btn.title);
        btn.setAttribute('aria-pressed', String(isFull()));
      };
      btn.onclick = async () => {
        if (isFull()) return exit();
        try { await request.call(view); } catch (_) { toast(T('Oyun zaten tam sayfa açık.', 'The game is already open in a full page.')); }
      };
      actions.append(btn);
      sync();
      document.addEventListener('fullscreenchange', sync);
      document.addEventListener('webkitfullscreenchange', sync);
    }
    view.prepend(bar);
    onLeave(() => {
      exit();
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      bar.remove();
      document.body.classList.remove('baba-play-route', 'baba-play-embedded');
    });
    window.scrollTo(0, 0);
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }

  let wantAdmin = false;
  function render() {
    leave(); if (typeof Draft !== 'undefined') Draft.stop();
    if (typeof CBN !== 'undefined') CBN.leave();
    document.querySelectorAll('.bb-pin-ov').forEach(e => e.remove());
    let r = location.hash.slice(1);
    if (r === 'admin') { history.replaceState(null, '', location.pathname + location.search); r = ''; wantAdmin = !isOwner(); }
    const publicGames = !canIn() && publicGameRoute(r);
    publicGameChrome(publicGames);
    if (!canIn() && !publicGames) {
      lockScreen();
      if (wantAdmin) { wantAdmin = false; setTimeout(askOpen, 0); }
      return;
    }
    document.body.classList.remove('locked'); if (r.startsWith('davet=')) { r = ''; history.replaceState(null, '', location.pathname + location.search); }
    guestUrl();
    document.body.classList.toggle('baba-play-route', GAMES.some(g => g.id === r));
    const isCbn = r === 'cbn' || r.startsWith('cbn/');
    if (!isOwner() && !BABAAuth.canOpen(r, isGuest() ? 'guest' : 'public')) r = '';
    // BABA 2.0 Aşama 03: rotanın modül paketleri yüklenmemişse önce yükle, sonra aynı rotayı yeniden çiz
    const needB = BABALoad.forRoute(r, { user: canIn(), gameRoute: r === 'oyunlar' || GAMES.some(g => g.id === r) });
    if (needB.length) {
      const h = location.hash;
      // Bölüm paketi inerken yazı yerine içerik iskeleti (ekran okuyucuya "Yükleniyor" söylenir)
      if (!root().querySelector('.bb-loading')) root().innerHTML = '<div class="bb-loading bb-skel" role="status" aria-live="polite"><span class="bb-sr">' + T('Yükleniyor…', 'Loading…') + '</span><i></i><i></i><i></i><b></b><b></b><b></b></div>';
      BABALoad.need(needB).then(() => { if (location.hash === h) render(); }, () => { root().innerHTML = '<div class="bb-loading" role="alert">' + T('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.', 'This section could not load. Check your connection and refresh.') + '</div>'; });
      return;
    }
    if (canIn()) BABALoad.warm();
    if (wantAdmin) { wantAdmin = false; setTimeout(askOpen, 0); }   // gizli admin girişi (paketler yüklendikten sonra)
    if (isCbn && !canIn()) r = '';
    const cbnOn = isCbn && r !== '' && typeof CBN !== 'undefined';
    document.body.classList.toggle('cbn-mode', cbnOn); if (!cbnOn) document.body.classList.remove('cbn-dark');
    document.body.classList.toggle('guest', isGuest());
    syncLockBtn();
    if (typeof BABAQuick !== 'undefined' && BABAQuick.bar) BABAQuick.bar();
    document.body.classList.toggle('work-mode', r === 'is');
    document.body.classList.toggle('msn-mode', r === 'msn');
    document.body.classList.toggle('dark-mode', ['seyahat', 'gezilerim', 'foto'].includes(r));
    document.querySelectorAll('.nav a[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === r || (a.dataset.r === 'cbn' && cbnOn) || (a.dataset.r === 'dost' && r.startsWith('dost/')) || (a.dataset.r === 'oyunlar' && GAMES.some(g => g.id === r))));
    if (['kesfet','hayat','sosyal','ismerkez'].includes(r) && typeof BABAGroups !== 'undefined' && (r!=='ismerkez'||isOwner())) { root().innerHTML='<div id="groupRoot"></div>'; BABAGroups.open(root().querySelector('#groupRoot'),r); }
    else if (r === 'today' && typeof BABADaily !== 'undefined') { root().innerHTML='<div id="dailyRoot"></div>'; BABADaily.openToday(root().querySelector('#dailyRoot')); }
    else if (r === 'backup' && typeof BABADaily !== 'undefined') { root().innerHTML='<div id="backupRoot"></div>'; BABADaily.openBackup(root().querySelector('#backupRoot')); }
    else if (r === 'ts' && typeof TS !== 'undefined') { root().innerHTML = '<div id="tsRoot"></div>'; window.scrollTo(0, 0); TS.open(root().querySelector('#tsRoot')); }
    else if (cbnOn) { root().innerHTML = '<div id="cbnRoot"></div>'; window.scrollTo(0, 0); CBN.open(root().querySelector('#cbnRoot'), r); }
    else if (r === 'gundem' && typeof Gundem !== 'undefined') { root().innerHTML = '<div id="gundemRoot"></div>'; window.scrollTo(0,0); Gundem.open(root().querySelector('#gundemRoot')); }
    else if (r === 'lab' && typeof Lab !== 'undefined') { root().innerHTML = '<div id="labRoot"></div>'; window.scrollTo(0,0); Lab.open(root().querySelector('#labRoot')); }
    else if (r === 'play' && typeof Play !== 'undefined') { root().innerHTML = '<div id="playRoot"></div>'; window.scrollTo(0,0); Play.open(root().querySelector('#playRoot')); }
    else if (r === 'akis' && typeof Akis !== 'undefined') { root().innerHTML = '<div id="akisRoot"></div>'; window.scrollTo(0,0); Akis.open(root().querySelector('#akisRoot')); }
    else if (r === 'hayat-oyunu' && typeof LifeGame !== 'undefined') { root().innerHTML='<section class="game-page"><div class="gp-head"><a class="back" href="#oyunlar">← '+T('Oyunlar','Games')+'</a></div><div id="lifeGameRoot"></div></section>';window.scrollTo(0,0);LifeGame.open(root().querySelector('#lifeGameRoot')); }
    else if (r === 'draft') { root().innerHTML = '<section class="game-page" id="draft-section"><div class="gp-head"><a class="back" href="#futbol">← ' + T('Futbol', 'Football') + '</a><nav class="mode-switch" aria-label="' + T('Futbol modları', 'Football modes') + '"><a class="on" href="#draft" aria-current="page">⚽ ' + T('Draft Modu', 'Draft Mode') + '</a><a href="#career">🎮 ' + T('Menajerlik Kariyeri', 'Manager Career') + '</a></nav><button type="button" class="football-fs-btn" data-football-fullscreen aria-pressed="false">' + T('Tam ekran', 'Full screen') + '</button></div><div id="draftRoot"></div></section>'; window.scrollTo(0, 0); Draft.open(root().querySelector('#draftRoot')); footballFullscreen(root().querySelector('#draft-section')); }
    else if (r === 'futbol' && typeof FootballHub !== 'undefined') { root().innerHTML = '<div id="footballRoot"></div>'; window.scrollTo(0, 0); FootballHub.open(root().querySelector('#footballRoot')); }
    else if (r === 'career' && typeof Career !== 'undefined') { root().innerHTML = '<section class="game-page" id="career-section"><div class="gp-head"><a class="back" href="#futbol">← ' + T('Futbol', 'Football') + '</a><nav class="mode-switch" aria-label="' + T('Futbol modları', 'Football modes') + '"><a href="#draft">⚽ ' + T('Draft Modu', 'Draft Mode') + '</a><a class="on" href="#career" aria-current="page">🎮 ' + T('Menajerlik Kariyeri', 'Manager Career') + '</a></nav><button type="button" class="football-fs-btn" data-football-fullscreen aria-pressed="false">' + T('Tam ekran', 'Full screen') + '</button></div><div id="careerRoot"></div></section>'; window.scrollTo(0, 0); Career.open(root().querySelector('#careerRoot')); footballFullscreen(root().querySelector('#career-section')); }
    else if (r === 'is' && typeof Is !== 'undefined') { root().innerHTML = '<div id="isRoot"></div>'; window.scrollTo(0, 0); Is.open(root().querySelector('#isRoot')); }
    else if ((r === 'dost' || r.startsWith('dost/')) && typeof Dost !== 'undefined') { root().innerHTML = '<div id="dostRoot"></div>'; window.scrollTo(0, 0); Dost.open(root().querySelector('#dostRoot'), r); }
    else if (r === 'msn' && typeof Msn !== 'undefined') { root().innerHTML = '<div id="msnRoot"></div>'; window.scrollTo(0, 0); Msn.mount(root().querySelector('#msnRoot')); }
    else if (r === 'skor' && typeof Scores !== 'undefined') { root().innerHTML = '<div id="scRoot"></div>'; window.scrollTo(0, 0); Scores.mount(root().querySelector('#scRoot')); }
    else if (r === 'vadi') vadi();
    else if (r === 'gokyuzunun-son-carklari') openEmbeddedGame({
      title: T('Gökyüzünün Son Çarkları', 'The Last Gears of the Sky'),
      url: 'games/gokyuzunun-son-carklari/index.html',
      tag: T('BABA. · 3D aksiyon · İnşa', 'BABA. · 3D action · Building'),
      lead: T('Kendi savaş makineni inşa et ve gökyüzünü savun.', 'Build your own war machine and defend the skies.'),
      tip: T('Mobilde yatay ekran önerilir. Kontroller için oyun içi rehberi aç.', 'Landscape is recommended on mobile. Open the in-game guide for controls.')
    });
    else if (r === 'impact') openEmbeddedGame({
      title: T('IMPACT. — Araç Kaza Simülatörü', 'IMPACT. — Vehicle Crash Simulator'),
      url: 'games/impact/index.html',
      tag: T('BABA. · 3D simülasyon · Araç fiziği', 'BABA. · 3D simulation · Vehicle physics'),
      lead: T('Çarpışma senaryolarını kur, araç hasarını ve fizik verilerini gerçek zamanlı incele.', 'Set up collision scenarios and inspect vehicle damage and physics telemetry in real time.'),
      tip: T('Mobilde yatay ekran önerilir. Menüden senaryoyu, aracı ve kamera görünümünü seç; çarpışmayı başlatıp analizi incele.', 'Landscape is recommended on mobile. Choose the scenario, vehicle and camera, then start the crash and review the analysis.')
    });
    else if (r === 'runa') openEmbeddedGame({
      title: T('RUNA’NIN İZİNDE. — Viking Macerası', 'TRAIL OF RUNA. — Viking Adventure'), url: 'games/runa/index.html',
      tag: T('BABA. · 3D aksiyon · Hikâye', 'BABA. · 3D action · Story'),
      lead: T('Kızı kaçırılan Torgrim, kurdu Boz ile karlı ormandan fiyorda uzanan izi sürüyor. Dövüş, izle, kızını kurtar.', 'Torgrim follows the trail of his kidnapped daughter from snowy forest to fjord with his wolf Boz. Fight, track and bring her home.'),
      tip: T('WASD yürü, Shift koş/kaçın, J ya da tık vur, Boşluk savun, K/L/U özel vuruşlar, G Boz’a komut. Mobilde yatay ekran önerilir.', 'WASD move, Shift run/dodge, J or click strike, Space block, K/L/U special strikes, G command Boz. Landscape recommended on mobile.')
    });
    else if (r === 'trabzon-bisiklet') openEmbeddedGame({
      title: T('VİRA • Bisikletle Trabzon', 'VİRA • Trabzon by Bike'), url: 'games/trabzon-bisiklet/index.html?v=56',
      tag: T('BABA. · 3D bisiklet gezisi', 'BABA. · 3D bike ride'),
      lead: T('Meydan Büfesi’nden paket al, Faroz’da ilk avına çık. Bisikletten inince T veya Telefon üzerinden Çantam ve Mahalle menülerini aç.', 'Pick up a delivery in Meydan or fish in Faroz. Dismount and open your phone with T to find your bag and neighborhood.'),
      tip: T('W/↑ pedal, S/↓ fren, A/D ya da ← → yön. Mobilde ekrandaki düğmeleri kullan. Haritadan bir durağa geçebilirsin. Ağır gelirse görüntüyü “hafif” yap.', 'W/↑ pedal, S/↓ brake, A/D or ← → steer. Use the on-screen buttons on mobile. Jump to any stop from the map. If it runs slowly, set graphics to “hafif”.')
    });
    else if (r === 'solaris') openEmbeddedGame({
      title: T('SOLARIS. — Güneş Sistemi','SOLARIS. — Solar System'), url: 'games/solaris/index.html',
      tag: T('BABA. · 3D uzay simülasyonu','BABA. · 3D space simulation'),
      lead: T('Güneş sistemini keşfet, gezegen ve uydulara yaklaş, uzay aracınla yolculuğa çık.','Explore the solar system, approach planets and moons, and travel aboard your spacecraft.'),
      tip: T('Gezegenleri menüden seç. Sürükleyerek kamerayı döndür, tekerlek veya iki parmakla yakınlaş.','Select planets from the menu. Drag to rotate the camera; scroll or pinch to zoom.')
    });
    else if (r === 'piksel-kupa-27') openEmbeddedGame({
      title: 'Piksel Kupa 27', url: 'games/piksel-kupa-27/index.html',
      tag: T('BABA. · Arcade futbol','BABA. · Arcade football'),
      lead: T('Yıldızını seç; yapay zekâya veya bir arkadaşına karşı oyna, turnuvada kupayı kazan.','Pick a star, play against AI or a friend and win the cup.'),
      tip: T('A/D: hareket, W: zıpla, F/Boşluk: şut, G/E: özel güç. Mobilde ekrandaki kontrolleri kullan.','A/D: move, W: jump, F/Space: shoot, G/E: special. Use on-screen controls on mobile.')
    });
    else if (r === 'pitch') openEmbeddedGame({
      title: 'PITCH.', url: 'games/pitch/index.html',
      tag: T('Futbol · 1v1 – 11v11','Football · 1v1 – 11v11'),
      lead: T('Bilgisayara karşı oyna veya klavyeyi bir arkadaşınla paylaş.', 'Play the computer or share a keyboard with a friend.'),
      tip: T('Hareket için WASD veya oklar, şut için Boşluk veya X. İki kişilik maçta ikinci oyuncu okları ve Enter tuşunu kullanır.', 'Move with WASD or arrows and kick with Space or X. In local matches player two uses arrows and Enter.')
    });
    else if (r === 'kafa-topu') kafaTopu();
    else if (r === 'istiklal1919' || r === 'ates-ve-su' || r === 'wild-ones' || r === 'age-of-war' || r === 'warfare-1917' || r === 'the-waitress' || r === 'fancy-pants-3' || r === 'territory-war' || r === 'electric-man-2' || r === 'gta-vice-city' || r === 'tekken-3') { location.replace('#oyunlar'); return; }
    else if (r === 'yilan-arenasi') yilanArenasi();
    else if (ARCADE_IMPORTED.some(g => g.id === r)) importedArcadeGame(r);
    else if (r === 'hungry-shark') hungryShark();
    else if (r === 'dsan-shipyard') dsanShipyard();
    else if (r === 'rota-conference') rotaConference();
    else if (r === 'runaway-cheese') runawayCheese();
    else if (r === 'sis-hatti') sisHatti();
    else if (r === 'ninja-rift') openEmbeddedGame({
      title: 'Multiverse Clash',
      url: 'games/ninja-rift/index.html',
      tag: T('2D aksiyon · Platform','2D action · Platform'),
      lead: T('Yedi kahramandan birini seç ve on boyutta kayıp parşömenleri topla.', 'Collect lost scrolls across ten dimensions with one of seven heroes.'),
      tip: T('Oklarla hareket et. A ve D ile saldır. 500 puanda F ile özel gücü kullan.', 'Move with the arrows. Attack with A and D. Use F at 500 points.')
    });
    else if (r === 'frontline') openEmbeddedGame({
      title: T('FRONTLINE. — Taktik 3D Savaş', 'FRONTLINE. — Tactical 3D Warfare'),
      url: 'games/frontline/index.html',
      tag: T('Taktik FPS · 3D · 4 harita', 'Tactical FPS · 3D · 4 maps'),
      lead: T('Sahara Storm, Metropol ve Iron Valley’de Fetih, Hücum, Ölüm Maçı ve Zırhlı modlarında timinle cepheyi tut: gerçek fizik, yıkım, araçlar ve manga emirleri.', 'Hold the front with your squad across Sahara Storm, Metropol and Iron Valley in Conquest, Assault, Deathmatch and Armored modes: real physics, destruction, vehicles and squad orders.'),
      tip: T('WASD hareket, sol/sağ tık ateş ve nişan, 1-4 silah, R şarjör, E araca bin/in, T/Y manga emirleri, Tab skor, Esc menü. Atış Poligonu’nda silahları dene.', 'WASD move, left/right click fire and aim, 1-4 weapons, R reload, E enter/exit vehicle, T/Y squad orders, Tab score, Esc menu. Try weapons on the Firing Range.')
    });
    else if (r === 'ay1') openEmbeddedGame({
      title: T('AY-1 — Ay Görevi Simülatörü', 'AY-1 — Moon Mission Simulator'),
      url: 'games/ay1/index.html',
      tag: T('Uzay simülasyonu · 3D · Apollo 11', 'Space simulation · 3D · Apollo 11'),
      lead: T('Roketini tasarla ya da hazır araçla fırla: Dünya yörüngesi, Ay’a transfer ve yumuşak iniş, Mars ve derin uzay; NASA modelleriyle Apollo 11’in 25 bölümlük yolculuğu.', 'Design your rocket or launch a ready one: Earth orbit, lunar transfer and soft landing, Mars and deep space; Apollo 11’s 25-chapter journey with NASA models.'),
      tip: T('Menüden görev seç. Ay yüzeyinde WASD/oklarla yürü. P fotoğraf, F tam ekran, H arayüzü gizle; zaman hızını 0.25×–8× arası ayarla. Ağır NASA modelleri ilk açılışta biraz sürebilir.', 'Pick a mission from the menu. Walk the lunar surface with WASD/arrows. P photo, F fullscreen, H hide HUD; set time from 0.25× to 8×. Heavy NASA models can take a moment the first time.')
    });
    else if (r === 'kadim-yarik') openEmbeddedGame({
      title: T('Kadim Yarık: Çoklu Evren', 'Ancient Rift: Multiverse'),
      url: 'games/kadim-yarik/index.html?v=710',
      tag: T('23 kahraman · 8 evren · 6 mod', '23 heroes · 8 realms · 6 modes'),
      lead: T('Sekiz evreni keşfetmek için Yarıklar Tapınağı’nı seç. Dört bölümlük macera için Hikâye’yi seç.', 'Choose the Rift Sanctuary to explore eight realms, or Story to begin the four-chapter story.'),
      tip: T('A/D yürü, Boşluk zıpla, J kombo, K menzilli, L parry, Shift atıl, E fenerden fırla, Q/F/R özel yetenekler. Telefonda yatay tut; solda analog, sağda düğmeler var.', 'A/D move, Space jump, J combo, K ranged, L parry, Shift dash, E lantern launch, Q/F/R skills. On phones play in landscape with the analog stick on the left and buttons on the right.')
    });
    else if (r === 'uc-diyar') openEmbeddedGame({
      title: T('Üç Diyar', 'Three Realms'),
      url: 'games/uc-diyar/index.html?v=2',
      tag: T('3D kart savaşı · 72 kart · 6 tur', '3D card battle · 72 cards · 6 turns'),
      lead: T('On iki kartlık desteni kur, kartlarını üç diyara dağıt ve altı turda ikisini al. Kazandıkça yıldız ve yeni kart gelir, bahsi katlamak istersen Meydan Oku.', 'Build a twelve-card deck, spread your cards over three realms and hold two of them after six turns. Wins bring stars and new cards. The game is in Turkish.'),
      tip: T('Kartı tutup bir diyara sürükle, sonra Turu Bitir’e dokun. Karta dokununca büyür ve yeteneği yazar. Telefonda dik tut.', 'Drag a card onto a realm, then tap Turu Bitir (end turn). Tap a card to enlarge it and read its ability. Best in portrait on phones.')
    });
    else if (r === 'koz-ile-ayaz') openEmbeddedGame({
      title: T('Köz ile Ayaz', 'Ember and Frost'),
      url: 'games/koz-ile-ayaz/index.html?v=2',
      tag: T('3D kılıç düellosu · 6 kapı', '3D sword duels · 6 gates'),
      lead: T('Ocak söndü, pınar sustu. Köz ya da Ayaz ol, altı muhafızın kapısını çal ve o gece ne olduğunu öğren. Her kapıdan sonra bir yetenek seçersin. Tek dövüş, talim ve izleme de var.', 'The hearth is out and the spring is silent. As Ember or Frost, face six guardians and learn what happened that night. Pick a gift after every gate. Single duels, practice and a watch mode are included. The game is in Turkish.'),
      tip: T('WASD yürü, J seri vur, K ağır, L dürt, U dön, I sıçra, F güç, Boşluk savun, Shift kaçın. Vuruş gelirken savunursan savuşturursun; ardından K ile karşı vur. İlk kez oynuyorsan Talim iyi başlangıç.', 'WASD move, J combo, K heavy, L thrust, U spin, I leap, F power, Space block, Shift dodge. Block just as a strike lands to parry, then press K to counter. New here? Start with Talim (practice).')
    });
    else if (r === 'colde-yolcu') openEmbeddedGame({
      title: T('Çölde Yalnız Yolcu', 'Lone Traveller in the Desert'),
      url: 'games/colde-yolcu/index.html?v=1',
      tag: T('Hikâyeli 3D yolculuk · 7 bölüm', 'Story-driven 3D journey · 7 chapters'),
      lead: T('Yolcu, içinde ne olduğunu bilmediği mühürlü bir emaneti kara çadırlara götürüyor. Yolda bir kurt, bir kartal, bir kervan ve yol kesenler var. Hikâyeyi bitir ya da çölde serbest dolaş.', 'A traveller carries a sealed pouch to the black tents without knowing what is inside. A wolf, an eagle, a caravan and robbers wait along the way. Finish the story or roam freely. The game is in Turkish.'),
      tip: T('WASD yürü, J/K/L/U vur, Boşluk savun, Shift kaçın, B deveye bin. Enter konuşmayı geçer. Telefonda sol kol ve sağdaki düğmeler. “Kendi yürüsün” ile izleyebilirsin.', 'WASD walk, J/K/L/U strike, Space block, Shift dodge, B ride the camel. Enter skips dialogue. On phones use the left stick and the buttons on the right.')
    });
    else if (r === 'kokturk') openEmbeddedGame({
      title: T('KÖK TÜRK — Göktürk Kağanlığı', 'KÖK TÜRK — The Göktürk Khaganate'),
      url: 'games/kokturk/index.html?v=5',
      tag: T('Tarihî aksiyon RPG · 3D · MS 545–630', 'Historical action RPG · 3D · AD 545–630'),
      lead: T('Birinci Göktürk Kağanlığı’nda bozkırdan İpek Yolu’na sefere çık: atlı okçuluk, Sasani, Bizans, Çin ve Avarlarla diplomasi, kuşatmalar, ana hikâye görevleri ve tarih ansiklopedisi.', 'Ride across the steppe and the Silk Road in the First Göktürk Khaganate: mounted archery, diplomacy with the Sasanians, Byzantium, China and the Avars, sieges, story quests and a history encyclopedia.'),
      tip: T('Sol tık hareket / yerleşimi incele, WASD kaydır, Q/E döndür, tekerlek yakınlaştır. C karakter, I envanter, P birlik, M pazar, J görevler, K kağanlık. Sağ üstten Kronoloji & Hikâye ve Tarih Ansiklopedisi; sol üstteki KÖK TÜRK başlığından sahne menüsü.', 'Left click move / inspect, WASD pan, Q/E rotate, wheel zoom. C character, I inventory, P party, M market, J quests, K khaganate. Chronology & Story and the History Encyclopedia at top right; scene menu from the KÖK TÜRK header at top left.')
    });
    else if (r === 'touchline') openEmbeddedGame({
      title: T('TOUCHLINE. — İzometrik 3D Futbol', 'TOUCHLINE. — Isometric 3D Football'),
      url: 'games/touchline/index.html',
      tag: T('Futbol · 5v5 – 11v11 · 3D', 'Football · 5v5 – 11v11 · 3D'),
      lead: T('Magnus etkili top fiziği, taktik yapay zekâ ve altı stadyumla izometrik 3D futbol: hızlı maç, sokak futbolu, penaltı, serbest vuruş, turnuva, lig ve kariyer.', 'Isometric 3D football with Magnus-effect ball physics, tactical AI and six stadiums: quick match, street football, penalties, free kicks, cup, league and career.'),
      tip: T('Oklar hareket, S pas, D şut, W ara pas, A orta, C plase, E/Shift depar, Q oyuncu değiştir. Savunmada S/D müdahale, A kayarak. Mobilde sanal kol ve düğmeler; gamepad desteklenir.', 'Arrows move, S pass, D shoot, W through ball, A cross, C finesse, E/Shift sprint, Q switch. On defence S/D tackle, A slide. Virtual stick and buttons on mobile; gamepads work.')
    });
    else if (r === 'falcon') openEmbeddedGame({
      title: T('FALCON — Uçuş Simülatörü', 'FALCON — Flight Simulator'),
      url: 'games/falcon/index.html',
      tag: T('3D uçuş simülatörü · WebGL', '3D flight simulator · WebGL'),
      lead: T('F-16’dan esinlenen, 6 serbestlik dereceli fizikle uçan kurgusal bir jet: kalkış, iniş, kol uçuşu, akrobasi, fırtına, gece ve eğlence amaçlı drone muharebesi.', 'A fictional F-16-inspired jet flown with 6-DOF physics: takeoff, landing, formation, aerobatics, storms, night flying and entertainment-only drone combat.'),
      tip: T('W/S burun, A/D yatış, Q/E dümen, Shift/Ctrl gaz, G iniş takımı, C kamera, Esc menü, / tuşlar. Gamepad ve joystick desteklenir.', 'W/S pitch, A/D roll, Q/E rudder, Shift/Ctrl throttle, G gear, C camera, Esc menu, / keys. Gamepads and joysticks work.')
    });
    else if (r === 'gezi') openEmbeddedGame({
      title: T('GEZİ. — Zen Şehir Yürüyüşleri', 'GEZİ. — Zen City Walks'),
      url: 'games/gezi/index.html',
      tag: T('Keşif · 13 şehir · 73 sahne', 'Explore · 13 cities · 73 scenes'),
      lead: T('Trabzon’dan Antalya’ya, İstanbul’dan Zürih, Amsterdam ve New York’a; el çizimi sokaklarda sakin yürüyüşler.', 'Calm walks through hand-drawn streets from Trabzon and Antalya to Istanbul, Zurich, Amsterdam and New York.'),
      tip: T('Yürümek için ekrana dokun ya da tıkla. Alttan şehir ve sahne seç; H ile arayüzü gizle.', 'Tap or click to walk. Pick a city and scene below; press H to hide the interface.')
    });
    else if (r === 'mahalle') openEmbeddedGame({
      title: T('Mahalle — Klasik Sanal Dünya', 'Mahalle — Classic Social World'),
      url: 'games/mahalle/index.html',
      tag: T('Sanal dünya · Trabzon · Keşif', 'Social world · Trabzon · Explore'),
      lead: T('Trabzon Sokağı’nda dolaş, mahalle sakinleriyle tanış, görevleri tamamla ve klasik mahalle mekânlarını keşfet.', 'Explore Trabzon Street, meet neighbors, complete quests and visit classic neighborhood hangouts.'),
      tip: T('WASD veya oklarla hareket et. Mobilde ekrandaki kontrolleri kullan. Haritadan kafe ve dükkânlara geç.', 'Move with WASD or arrow keys. Use the on-screen controls on mobile. Visit the cafe and shops from the map.')
    });
    else if (r === 'trabzon-drive-3d') openEmbeddedGame({
      title: T('Trabzon Drive 3D — Sürüş & Drift', 'Trabzon Drive 3D — Driving & Drift'),
      url: 'games/trabzon-drive-3d/index.html?v=3',
      tag: T('3D Sürüş · Drift · Trabzon', '3D Driving · Drift · Trabzon'),
      lead: T('D-010 sahil yolu, Boztepe, Papara Park ve Ganita drift arenasında 10 araçla sürüş ve drift simülasyonu.', '3D driving and drift simulation across Trabzon’s coastal highway, Boztepe, Papara Park and Ganita with 10 vehicles.'),
      tip: T('WASD veya ok tuşları: sürüş · Boşluk: el freni / drift · Shift: NOS · C: kamera · P: fotoğraf modu · H: garaj ve kariyer · T: Ganita Drift.', 'WASD or arrow keys: drive · Space: handbrake / drift · Shift: NOS · C: camera · P: photo mode · H: garage & career · T: Ganita Drift.')
    });
    else if (r === 'demir-cephe') openEmbeddedGame({
      title: T('DEMİR CEPHE — 3D Taktik Strateji', 'DEMİR CEPHE — 3D Tactical Strategy'),
      url: 'games/demir-cephe/index.html',
      tag: T('Strateji · RTS', 'Strategy · RTS'),
      lead: T('Birliklerini yönet ve oyun haritasındaki stratejik noktaları kontrol et.', 'Command your units and control strategic objectives on the game map.'),
      tip: T('Fare veya dokunmatik kontrolleri kullan; oyun içi rehberi incele.', 'Use mouse or touch controls and consult the in-game guide.')
    });
    else if (r === 'akyazi') openEmbeddedGame({ title:'Akyazı — Trabzonspor Başkanı', url:'games/akyazi/index.html', tag:'Futbol · 3D', lead:'Kulübü yönet, maçı locadan izle.', tip:'Kararlarını maçtan önce ver.' });
    else if (r === 'apex-gp') openEmbeddedGame({
      title: T('APEX GP — 3D Yarış Simülasyonu', 'APEX GP — 3D Racing Simulator'),
      url: 'games/apex-gp/index.html',
      tag: T('Simülasyon · Motor sporları', 'Simulation · Motorsport'),
      lead: T('Beş pistte yarış, aracını özelleştir ve şampiyonaya katıl.', 'Race on five tracks, customize your car and compete in the championship.'),
      tip: T('Klavye veya ekrandaki dokunmatik kontrolleri kullan.', 'Use the keyboard or on-screen touch controls.')
    });
    else if (r === 'yorunge') openEmbeddedGame({
      title: T('YÖRÜNGE 2.5D — Uzay Simülatörü', 'YÖRÜNGE 2.5D — Space Simulator'),
      url: 'games/yorunge/index.html',
      tag: T('Simülasyon · Uzay', 'Simulation · Space'),
      lead: T("Roketini tasarla, Dünya yörüngesine çık, Ay'a ve Mars'a iniş yap.", "Design your rocket, reach Earth orbit and land on the Moon and Mars."),
      tip: T('Uçuş için ekrandaki kontrolleri ve oyun içi rehberi kullan.', 'Use the on-screen controls and in-game flight guide.')
    });
    else if (r === 'pirate') openEmbeddedGame({
      title: T('PIRATE. — Korsan Deniz Savaşı', 'PIRATE. — Caribbean Naval Battle'),
      url: 'games/pirate/index.html',
      tag: T('Arcade · Deniz savaşı', 'Arcade · Naval combat'),
      lead: T('Karayip takımadalarında kaleleri fethet ve gemini geliştir.', 'Capture forts across the Caribbean archipelago and upgrade your ship.'),
      tip: T('Gemiyi yönlendirmek için ekrandaki kontrolleri kullan.', 'Use the on-screen controls to steer your ship.')
    });
    else if (r === 'jack-boston') jackBoston();
    else if (r === 'kafa-travma') kafaTravma();
    else if (r === 'human') humanEngine();
    else if (r === 'living-island') livingIsland();
    else if (r === 'koy') koy();
    else if (r === 'yelken') yelken();
    else if (r === 'surus') openEmbeddedGame({
      title: T('PARK. — Konyaaltı', 'PARK. — Konyaaltı'),
      url: 'games/surus/park.html?v=1',
      tag: T('Park simülatörü', 'Parking simulator'),
      lead: T('C32 AMG ile düz, geri, açılı, paralel park ve garaj.', 'Forward, reverse, angled, parallel and garage parking in a C32 AMG.'),
      tip: T('WASD veya ok tuşlarını kullan. Telefonda ekrandaki pedallara dokun.', 'Use WASD or the arrow keys. On phones, use the on-screen controls.')
    });
    else if (r === 'simitci') simitci();
    else if (r === 'operasyon-hatti') operasyonHatti();
    else if (r === 'astra-orbit') astraOrbit();
    else if (r === 'kartal') kartal();
    else if (r === 'mete-cubugu') meteCubugu();
    else if (r === 'mudafi') mudafi();
    else if (r === 'pelagos') pelagosGame();
    else if (r === 'modern-age-2026') openEmbeddedGame({title:'Modern Age: 2026',url:'games/modern-age-2026/index.html',tag:T('BABA. · Strateji','BABA. · Strategy'),lead:T('Altı ülkeden birini seç, üssünü geliştir ve rakibinle ticaret yap veya savaş.','Lead one of six nations, build your base and trade or fight with your rival.'),tip:T('B ile işçileri seç, kaynaklara sağ tıkla. H ile karargâha dön.','Press B to select workers, right-click a resource and press H to return to headquarters.')});
    else if (r === 'iki-milyarin-golgesi') openEmbeddedGame({
      title:'İki Milyarın Gölgesi',url:'games/iki-milyarin-golgesi/index.html',tag:T('Yaşam simülasyonu','Life simulation'),
      lead:T('2030 yılında küresel nüfus verilerindeki tuhaf bir örüntüyü araştır.','Investigate a strange pattern in global population data in 2030.'),
      tip:T('Diyalogları oku ve kararını ver. İlerlemen bu tarayıcıda kaydedilir.','Read the dialogue and make your choice. Progress is saved in this browser.'),
    });
    else if (r === 'sisli-yokus') openEmbeddedGame({
      title:'Sisli Yokuş',url:'games/sisli-yokus/index.html',tag:T('Görsel roman','Visual novel'),
      lead:T('Erdoğdu’da 16 yaşındaki Kerem’in hikâyesine başla.','Begin the story of 16-year-old Kerem in Erdoğdu.'),
      tip:T('Seçimini yaparak ilerle. Hikâyene aynı tarayıcıdan devam edebilirsin.','Choose how the story unfolds. Resume in the same browser.'),
    });
    else if (r === 'solstice-swell') openEmbeddedGame({title:T('Solstice Swell — 3D Sörf','Solstice Swell — 3D Ocean Surfing'),url:'games/solstice-swell/index.html?v=1',tag:T('BABA. · Sörf simülasyonu','BABA. · Surf simulator'),lead:T('Dört farklı kıyıda dalgaları keşfet, ışık parçalarını topla ve Zen modunda rahatla.','Surf four coastlines, collect Tide Motes and unwind in Zen mode.'),tip:T('WASD veya ok tuşlarıyla yönlen; boşlukla sıçra. Mobilde sürükle ve Catch Air düğmesini kullan.','Use WASD or arrows to carve and trim; Space to launch. On touch, drag and use Catch Air.')});
    else if (r === 'kar') openEmbeddedGame({title:T('KAR. — Alpin Kayak','KAR. — Alpine Skiing'),url:'games/kar/index.html?v=2',tag:'BABA. · Sim',lead:T('Alp yamaçlarında fizik tabanlı kayak ve serbest iniş.','Physics-based skiing and free runs on alpine slopes.'),tip:T('A/D dön, W eğil, S fren, boşluk zıpla; C kamera, F fizik.','A/D steer, W tuck, S brake, Space jump; C camera, F physics.')});
    else if (r === 'ambermere') openEmbeddedGame({title:T('Ambermere — Gün Batımında Balıkçılık','Ambermere — Sunset Fishing'),url:'games/ambermere/index.html',tag:'BABA. · Sim',lead:T('Gün batımında 30 balık türünü keşfet.','Discover 30 fish species at sunset.'),tip:T('Boşlukla oltayı at. Yakaladığın balığı sürükleyerek döndür.','Press Space to cast. Drag your catch to rotate it.')});
    else if (r === 'element') openEmbeddedGame({title:T('ELEMENT. — Fizik Laboratuvarı','ELEMENT. — Physics Lab'),url:'games/element/index.html?v=1',tag:'BABA. · Sandbox',lead:T('Madde, enerji ve doğayı kendi dünyanda keşfet.','Explore matter, energy and nature in your own world.'),tip:T('Fare veya dokunmatik ile çiz. Space: duraklat.','Draw with mouse or touch. Space: pause.')});
    else if (r === 'subterra') openEmbeddedGame({title:T('SUBTERRA. — Dev Solucan Saldırısı','SUBTERRA. — Giant Worm Attack'),url:'games/subterra/index.html?v=4',tag:T('BABA. SUBTERRA. · 2.5D aksiyon','BABA. SUBTERRA. · 2.5D action'),lead:T('Yerin altından fırla, kasabaları ve şehri yerle bir et: insanlar, inekler, arabalar, tanklar ve helikopterler menüde.','Burst from underground and wreck towns and cities: people, cows, cars, tanks and helicopters are on the menu.'),tip:T('Fareyi gezdir: solucan imlece doğru kazar. Sol tık basılı hızlanır; hızla yukarı çıkınca havaya fırlarsın, havadaki her av kombo verir. Binaları alttan hızla çarparak yık. Derinde can dolar. Dokunmatikte parmağını sürükle, HIZ düğmesine bas.','Move the mouse: the worm digs toward the cursor. Hold left click to speed up; rush upward to leap into the air, every catch in the air builds a combo. Smash buildings from below. Health regenerates deep underground. On touch, drag and press HIZ.')});
    else if (r === 'serpentia') serpentiaGame();
    else if (r === 'yasam') yasamGame();
    else if (r === 'akvaryum') akvaryumGame();
    else if (r === 'dune') duneGame();
    else if (r === 'geko-bahcesi') gekoBahcesi();
    else if (r === 'lanternlight') lanternlight();
    else if (r === 'yayla-savunmasi') yaylaSavunmasi();
    else if (r === 'amsterdam-coffeeshop') amsterdamCoffeeshop();
    else if (r === '2048') g2048();
    else if (r === 'sudoku') sudoku();
    else if (r === 'mines') mines();
    else if (r === 'blocks') blocks();
    else if (r === 'oyunlar') menu();
    else if (r === 'erisim') access();
    else if ((r === 'seyahat' || r === 'gezilerim') && typeof Travel !== 'undefined') { root().innerHTML = '<div id="tvRoot"></div>'; window.scrollTo(0, 0); Travel.open(root().querySelector('#tvRoot'), r); onLeave(() => Travel.leave()); }
    else if (r === 'foto' && typeof Foto !== 'undefined') { root().innerHTML = '<div id="ftRoot"></div>'; window.scrollTo(0, 0); Foto.open(root().querySelector('#ftRoot')); onLeave(() => Foto.leave()); }
    else hub();
    if (GAMES.some(g => g.id === r)) gameViewport(r);
    if (GAMES.some(g => g.id === r) && typeof BABALibrary !== 'undefined') BABALibrary.track(r);
    if(!publicGames && typeof BABAEnhance!=='undefined') BABAEnhance.enhance();
    if(typeof BABAQuick!=='undefined') BABAQuick.bar();
    if(typeof BABADaily!=='undefined') BABADaily.refresh();
    if(!publicGames && typeof BABAGroups!=='undefined') BABAGroups.refresh();
    // Animate each route once on entry; don't interrupt inputs or long-running widgets.
    const appRoot=root();
    appRoot.classList.remove('bb-route-enter');
    if(!document.body.classList.contains('baba-play-route') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      void appRoot.offsetWidth;
      appRoot.classList.add('bb-route-enter');
      appRoot.addEventListener('animationend',e=>{if(e.target===appRoot)appRoot.classList.remove('bb-route-enter')},{once:true});
    }
  }
  addEventListener('hashchange', render);
  return { games: () => visibleGames().map(g => ({ id: g.id, name: String(g.name[I18N.lang === 'en' ? 1 : 0] || g.name[0]).split(' — ')[0] })), render, leave, askOpen, lock: async () => { if (isOwner()) await lock(); else if (guest) { if (await BABAUI.confirm(T('Davetli erişimi bu cihazdan kaldırılsın mı?', 'Remove guest access from this device?'))) await guestOut(); } else if (guestEntered) { await guestOut(); } else askOpen(); }, isOwner, user: () => isOwner() ? { name: 'Oğuzhan', key: '' } : guest ? { name: guest.name, key: 'g-' + String(guest.code).toLowerCase().replace(/[^a-z0-9-]/g, '') } : guestEntered ? { ...PUBLIC_USER, name: T('Misafir', 'Guest') } : null, get unlocked() { return unlocked; } };
})();
