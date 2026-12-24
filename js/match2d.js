/* =====================================================================
   BABA. Draft — 2D maç özeti motoru (FM2006 tarzı, kuşbakışı)
   Sadece önemli pozisyonlar: goller + büyük fırsatlar. Tüm maçı izleme yok.
   Match2D.show(opts, onDone)
     opts: { home:{name,short,c1,c2,kit,logo,style,xi:[{name,pos,r,traits?}], slots:[{x,y}]}, away:{…}, gh, ga,
             ev:[{t:'h'|'a',sc,as,min,how?,style?}], cards:[{t,name,min,red,dogso}], lh, la }
   Motor: bölgesel karar ağacı (getZone/decidePlayerAction), baskı algılama (isUnderPressure),
          top sürme hız cezası, destek koşuları, ip gibi savunma çizgisi + tek kişilik pres ve kademe,
          ver-kaç, ters top, bindirme + cutback/orta, ara pas, pivot istasyonu, içe kat edip plase,
          durum makinesi PLAYING / CORNER / FREEKICK / PENALTY / CARD_SHOWN, kart ve efektler
   ===================================================================== */
const Match2D = (() => {
  'use strict';
  const T = (tr, en) => (typeof I18N !== 'undefined' && I18N.lang === 'en') ? en : tr;
  const W = 105, H = 68, GY0 = 30.34, GY1 = 37.66;
  const STAND = 11; // metres of stadium surrounding the pitch
  // IFAB Laws 12–14: a penalty requires contact inside the defending penalty area.
  // Coordinates are normalized to the attacking team's frame; boundary lines count.
  const maxShotDistance = pos => pos === 'ST' || pos === 'BK' ? 18 : pos === 'OS' ? 28 : 29;
  const foulRestart = spot => spot && spot.x >= W - 16.5 && spot.x <= W &&
    spot.y >= (H - 40.32) / 2 && spot.y <= (H + 40.32) / 2 ? 'PENALTY' : 'FREEKICK';
  // Oyun rastgeleliği efekt / çizim rastgeleliğinden ayrıdır: aynı tohum, ekran hızı ne olursa olsun aynı maçı verir
  let RND = () => Math.random();
  const tohumlu = n => () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rndF = n => Math.floor(Math.random() * n), pickF = a => a[rndF(a.length)];
  const rnd = n => Math.floor(RND() * n), pick = a => a[rnd(a.length)], lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const poisson = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= RND(); } while (p > L); return k - 1; };
  const SCW = { FV: 3, KN: 2.2, OS: 1.2, ST: .3, BK: .35, KL: 0 }, ASW = { FV: 1.5, KN: 3.5, OS: 3, ST: .3, BK: 1.4, KL: 0 };
  const wpick = (arr, f) => { const w = arr.map(f), t = w.reduce((a, b) => a + b, 0); let r = RND() * t; for (let i = 0; i < arr.length; i++) { r -= w[i]; if (r <= 0) return arr[i]; } return arr[0]; };
  const surname = n => { const p = String(n).split(' '); return p.length > 1 && p[p.length - 1].length > 2 ? p.slice(1).join(' ') : n; };

  // renk çakışmasını önle
  function hex2rgb(h) { h = String(h || '#888').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  const cdist = (a, b) => { const x = hex2rgb(a), y = hex2rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  const lum = c => { const [r, g, b] = hex2rgb(c); return (r * 299 + g * 587 + b * 114) / 1000; };

  /* =====================================================================
     KLİPLER — goller, büyük fırsatlar, kırmızı kartlar
     Her klibin bir "plan"ı vardır: hangi hücum seti (overlap, through, target, cutin, counter,
     corner, fk, pen, red) ile hangi oyuncunun hangi sonuca (goal/save/miss/post/block) ulaşacağı.
     ===================================================================== */
  const HOWSET = { pen: 'pen', fk: 'fk', corner: 'corner', header: 'cross', cross: 'cross', through: 'through', long: 'target', rebound: 'overlap', cutin: 'cutin', target: 'target', counter: 'counter', cutback: 'overlap', one: 'through' };
  function makeClips(o) {
    const clips = o.ev.map(e => ({ side: e.t, min: e.min, sc: e.sc, as: e.as, trail: e.trail, out: 'goal', how: e.how, style: e.style })), ch = [];
    (o.cards || []).filter(c => c.red).forEach(c => clips.push({ side: c.t === 'h' ? 'a' : 'h', min: c.min, kind: 'red', fouler: c.name, dogso: c.dogso !== false, out: pick(['save', 'miss', 'block']) }));
    ['h', 'a'].forEach(side => {
      const team = o[side === 'h' ? 'home' : 'away'], n = Math.min(3, poisson((side === 'h' ? o.lh : o.la) * 1.15 + .35));
      for (let i = 0; i < n; i++) {
        const sc = wpick(team.xi, p => SCW[p.pos] || .2), as = RND() < .8 ? wpick(team.xi.filter(p => p !== sc), p => ASW[p.pos] || .2) : null;
        ch.push({ side, min: 2 + rnd(88), sc: sc.name, as: as && as.name, out: pick(['save', 'save', 'miss', 'miss', 'post', 'block', 'offside']) });
      }
    });
    ch.sort(() => RND() - .5).slice(0, Math.max(2, 10 - clips.length)).forEach(c => clips.push(c));
    clips.sort((a, b) => a.min - b.min);
    for (let i = 1; i < clips.length; i++) if (clips[i].min <= clips[i - 1].min) clips[i].min = Math.min(90, clips[i - 1].min + 1);
    return clips;
  }
  // Hücum planları (maç içi taktik): kısa pas, kanat ortası, ara pas, uzun top, kontra, dengeli
  const STYLES = () => ({ dengeli: T('Dengeli', 'Balanced'), kisa: T('Kısa pasla çık', 'Play out short'), kanat: T('Kanatlardan orta', 'Cross from wide'), arapas: T('Ara pas & derin koşu', 'Through balls'), uzun: T('Uzun top & pivot', 'Long ball to target'), kontra: T('Kontra atak', 'Counter-attack') });
  const BUILD = { kisa: [4, 6], dengeli: [2, 3], kanat: [2, 3], arapas: [2, 3], uzun: [0, 1], kontra: [0, 1] };

  /* --------- dizilişler --------- */
  // slot (x: 0-100 genişlik, y: 0 hücum – 100 kale) → sağa hücum eden takım için saha koordinatı
  const shape = s => ({ x: 3 + (100 - s.y) / 100 * 52, y: 4 + s.x / 100 * 60 });
  const zoneOf = x => x < 35 ? 1 : x < 70 ? 2 : 3; // getZone(): 1 savunma, 2 orta saha, 3 hücum (hücum yönü sağa)
  const RUN = 8.2, JOG = 6.4, DRIB = .78; // m/s; top sürerken hız %22 düşer (DRIB)
  // Türkçe ek uyumu: Salah'ın, Onuachu'nun, Fabinho'nun, Muçi'de, Şimşir'den
  const trs = (name, k) => { const s = String(name || ''), low = s.toLocaleLowerCase('tr-TR'), yV = /[^aeıioöuü]y$/.test(low), vs = low.match(/[aeıioöuü]/g), v = yV ? 'i' : vs ? vs[vs.length - 1] : 'e', last = low.slice(-1), endV = yV || /[aeıioöuü]/.test(last), hard = /[fstkçşhpćčš]/.test(last);
    const v4 = 'aı'.includes(v) ? 'ı' : 'ei'.includes(v) ? 'i' : 'ou'.includes(v) ? 'u' : 'ü', v2 = 'aıou'.includes(v) ? 'a' : 'e';
    return s + '’' + (k === 'gen' ? (endV ? 'n' : '') + v4 + 'n' : (hard ? 't' : 'd') + v2 + (k === 'abl' ? 'n' : '')); };
  const has = (p, t) => p && p.traits && p.traits.includes(t);
  // özellik yoksa oyuncunun adından türetilir: forma numarası değişse de aynı oyuncu aynı kalır
  const kimlik = (p, k) => { const t = String(p && p.name || 'x') + '|' + k; let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return ((h ^ h >>> 15) >>> 0) / 4294967296; };
  const getAttrs = p => { if (p && p.attrs) return p.attrs; if (typeof Traits !== 'undefined' && Traits.attrs) return Traits.attrs(p && p.name, p && p.pos, p && p.r); const b = p && p.r || 70, q = (k, d) => clamp(Math.round(b + (kimlik(p, k) - .5) * 2 * d), 35, 97), a = { pace: q('hiz', 9), dribbling: q('top', 8), passing: q('pas', 8), shooting: q('sut', 8), defending: q('sav', 8), physical: q('guc', 9) }; if (p && typeof p === 'object') p.attrs = a; return a; };
  /* TEK HIZ PROFİLİ — runSp, accOf, cruise, steer ve 3D koşu aynı kaynağı kullanır.
     v: azami koşu hızı (m/s), a: ilk adım ivmesi, geç: ivmenin hızla azalma biçimi, fren ve yan: m/s², toparla: sprint gücünün dönüşü */
  const TIP = { patlayici: { a: 9.0, v: .985, gec: 1.25 }, dengeli: { a: 7.7, v: 1, gec: 1.6 }, uzun: { a: 6.5, v: 1.035, gec: 2.3 } };
  const accOf = p => { if (p.acc) return p.acc; const at = getAttrs(p), guc = at.physical || p.r || 70, cev = ((at.dribbling || 70) + (at.pace || 70)) / 2, z = kimlik(p, 'tip') + ((at.pace || 70) - 74) * .012 + (p.pos === 'KN' ? .15 : p.pos === 'ST' ? -.18 : 0), tip = z > .62 ? 'patlayici' : z < .3 ? 'uzun' : 'dengeli', t = TIP[tip]; return p.acc = { tip, a: t.a * (1 + (cev - 75) * .004), v: t.v, gec: t.gec, fren: 5.6 + (guc - 70) * .02 + (cev - 70) * .02, yan: 6.6 + (cev - 70) * .035 + (kimlik(p, 'denge') - .5) * .8, toparla: .035 + (guc - 60) * .0006 }; };
  const runSp = p => { const a = getAttrs(p); return accOf(p).v * (1 - .1 * (1 - (p.nef == null ? 1 : p.nef))) * (1 - Math.max(0, 55 - (p.stam == null ? 100 : p.stam)) * .0016) * RUN * clamp(.84 + (a.pace - 60) * .009, .78, 1.24) * (has(p, 'SPEED_DRIBBLER') ? 1.08 : 1); };
  const dribSp = p => { const a = getAttrs(p); const ret = clamp(.74 + (a.dribbling - 60) * .004, .72, .93); return runSp(p) * ret; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // eski olay adlarını (pass/shot/head/throw/gkthrow/tackle + pk) anlamına çevirir; kayıtlı eski olaylar da bununla okunur
  const eylemOf = (type, d) => { const pk = d && d.pk; return type === 'head' ? 'kafa' : type === 'throw' ? 'tac' : type === 'gkthrow' ? 'elle' : type === 'tackle' ? 'mudahale' : pk === 'degaj' ? 'degaj' : pk === 'clear' ? 'uzaklastirma' : pk === 'cross' ? 'orta' : pk === 'lob' ? 'uzunpas' : pk === 'through' ? 'arapas' : pk === 'geri' ? 'geriçıkarma' : pk === 'topuk' ? 'topuk' : type === 'shot' ? (d && d.kmh ? 'sut' : 'uzunpas') : 'pas'; };
  // Top fiziği sabitleri: yerçekimi (m/s²), çim sürtünmesi (1/s), sekme katsayısı
  const GRAV = 9.81, MU = 1.15, REST = .5;
  // Kaleci forması adayları: iki takımın saha oyuncusu renklerinden ve çimden en uzak olan seçilir
  const GK_KITS = ['#f6d32d', '#35d07f', '#ff8a1f', '#e84fb0', '#21c7d9', '#8f5bd6', '#1d1d1d', '#f1f1f1'];
  const NUM_PREF = { KL: [1, 12, 23, 25, 99], BK: [2, 3, 22, 13, 77], ST: [4, 5, 6, 15, 24], OS: [8, 6, 10, 14, 16, 20, 18], KN: [7, 11, 17, 21, 19], FV: [9, 10, 19, 18, 99] };

  function show(o, onDone) {
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const LIVE = !!o.live, EMBED = !!o.mount; RND = o.seed != null ? tohumlu(+o.seed) : () => Math.random();
    const clips = LIVE ? [] : makeClips(o);
    const matchStats = { h: { shots: 0, on: 0, xg: 0 }, a: { shots: 0, on: 0, xg: 0 } };
    const shotQuality = c => { const base = c.out === 'goal' ? .27 : c.out === 'save' ? .19 : c.out === 'post' ? .13 : c.out === 'block' ? .09 : .07; return Math.min(.65, base + (c.as ? .035 : 0)); };
    clips.forEach(c => { if (c.out === 'offside') return; const st = matchStats[c.side]; st.shots++; if (c.out === 'goal' || c.out === 'save') st.on++; st.xg += shotQuality(c); });
    if (o.physics) { ['h', 'a'].forEach((side, i) => { matchStats[side] = { shots: o.physics.shots[i], on: o.physics.on[i], xg: o.physics.xg[i] }; }); }
    const pct = o.physics ? o.physics.possession[0] : clamp(Math.round(50 + ((o.lh || 1) - (o.la || 1)) * 7), 30, 70);
    let hc = o.home.c1 || '#c00', ac = o.away.c1 || '#036';
    if (cdist(hc, ac) < 120) ac = (o.away.c2 && cdist(hc, o.away.c2) > 120) ? o.away.c2 : (lum(hc) > 140 ? '#1d1d1d' : '#f4f4f4');
    const styleOf = side => (side === 'h' ? o.home.style : o.away.style) || 'dengeli';
    const gkKit = ex => GK_KITS.filter(c => c !== ex).map(c => ({ c, s: Math.min(cdist(c, hc), cdist(c, ac), cdist(c, '#2f8f3a') * 1.25, ...[o.home.c2, o.away.c2].filter(Boolean).map(k => cdist(c, k) * 1.2)) })).sort((a, b) => b.s - a.s)[0].c;
    const gkCol = { h: gkKit(null) }; gkCol.a = gkKit(gkCol.h);
    const colOf = p => p.pos === 'KL' ? gkCol[p.side] : p.side === 'h' ? hc : ac;
    // hava ve ışık: bazı maçlar yağmurlu, bazıları gece maçı (parametre verilmezse rastgele)
    let wet = o.weather ? o.weather === 'rain' : RND() < .2;
    let night = o.night != null ? !!o.night : RND() < .5;
    const ov = document.createElement('div'); ov.className = 'm2d-ov' + (EMBED ? ' m2d-embed' : '');
    ov.innerHTML = `<div class="m2d" role="dialog" aria-modal="true" aria-label="${T('Maç özeti', 'Match highlights')}">
      <header class="m2d-top"><span class="m2d-tm">${o.home.logo || `<i style="background:${hc}"></i>`}${esc(o.home.short || o.home.name)}</span><b class="m2d-sc">0 – 0</b><span class="m2d-tm r">${esc(o.away.short || o.away.name)}${o.away.logo || `<i style="background:${ac}"></i>`}</span><em class="m2d-min">0'</em></header>
      <div class="m2d-pitch"><canvas width="1050" height="680"></canvas><div class="m2d-flash" hidden></div><span class="m2d-state" hidden></span></div>
      <div class="m2d-analytics" aria-label="${T('Maç istatistikleri', 'Match statistics')}"><div class="m2d-analytics-row"><strong>${pct}%</strong><span>${T('Tahmini topa sahip olma', 'Estimated possession')}</span><strong>${100 - pct}%</strong></div><div class="m2d-possession"><i style="width:${pct}%"></i></div><div class="m2d-analytics-row"><strong>${matchStats.h.shots}</strong><span>${T('Şut', 'Shots')}</span><strong>${matchStats.a.shots}</strong></div><div class="m2d-analytics-row"><strong>${matchStats.h.on}</strong><span>${T('İsabetli şut', 'Shots on target')}</span><strong>${matchStats.a.on}</strong></div><div class="m2d-analytics-row"><strong>${matchStats.h.xg.toFixed(2)}</strong><span>${T('Pozisyon xG (tahmini)', 'Highlight xG (estimate)')}</span><strong>${matchStats.a.xg.toFixed(2)}</strong></div></div>
      <div class="m2d-com" aria-live="polite"><span class="m2d-cm">0'</span><p>${T('Maç başlıyor…', 'Kick-off…')}</p></div>
      <div class="m2d-bar"><span class="m2d-cnt">0/${clips.length}</span><button data-k="spd">⏩ 2x</button><button data-k="next">⏭ ${T('Sonraki pozisyon', 'Next highlight')}</button><button data-k="end" class="pr">${T('Özeti bitir', 'Skip to full time')}</button></div></div>`;
    if (EMBED) o.mount.appendChild(ov); else { (document.fullscreenElement || document.webkitFullscreenElement || document.querySelector('#draft-section.football-fullscreen-fallback, #career-section.football-fullscreen-fallback') || document.body).appendChild(ov); document.body.classList.add('m2d-open'); }
    const cv = ov.querySelector('canvas'), screenCtx = cv.getContext('2d'), q = s => ov.querySelector(s);
    if (LIVE && o.commentator) {
      const pitch=q('.m2d-pitch');
      pitch.classList.add('dk-broadcast');
      pitch.appendChild(o.commentator.bar);
    }
    let ctx = screenCtx;
    const vert = EMBED ? o.mount.clientWidth < 520 && o.mount.clientHeight > o.mount.clientWidth * .9 : innerWidth < 640 && innerHeight > innerWidth;
    if (vert) ov.querySelector('.m2d').classList.add('vert');
    const SC = vert ? 9 : 10, proj = (x, y) => vert ? [(H - y + STAND) * SC, (x + STAND) * SC] : [(x + STAND) * SC, (y + STAND) * SC];
    cv.width = (vert ? H : W) * SC + STAND * 2 * SC;
    cv.height = (vert ? W : H) * SC + STAND * 2 * SC;
    // Cache the expensive crowd layer at 10 Hz; ball, pitch and players redraw every display refresh.
    const stadiumBuffer = document.createElement('canvas');
    stadiumBuffer.width=cv.width;stadiumBuffer.height=cv.height;
    const stadiumCtx=stadiumBuffer.getContext('2d');
    let stadiumFrameAt=-Infinity,stadiumPaints=0;
    const targetFPS=60;
    const bigHomeMatch=!!(o.important||o.bigMatch||o.derby);
    const homeName=String(o.home.name||'');
    const chants=/trabzonspor/i.test(homeName)
      ? ['Bu dünyada her şey yalan,','Senin sevgin gerçek olan','Sonsuza dek hep sürecek,','Oğlum da seni sevecek!']
      : [homeName+'!','Haydi '+homeName+'!','Tribünler seninle!'];
    const flareSeats=bigHomeMatch?Array.from({length:13},(_,i)=>({
      x:i%2?9+i*6.4:13+i*6.4,y:i%2?-6.3:H+6.1,phase:i*.81
    })):[];
    let speed = vert && !LIVE ? 1.5 : 1, score = [0, 0], ci = -1, raf = 0, closed = false;
    /* --------- 3D yayın görüntüsü (match3d.js): mantık burada kalır, görüntü DELAY sn geriden gelir ---------
       Skor / anlatım yazıları da aynı süre geciktirilir ki gol, top ağlara gitmeden yazılmasın. */
    let v3 = null, v3wait = false, simClock = 0; const clk = () => simClock * 1000; const deferred = [];
    const later = f => { if (v3 && !closed) deferred.push({ t: simClock + v3.DELAY, f }); else f(); };
    const flushDeferred = all => { while (deferred.length && (all || deferred[0].t <= simClock)) deferred.shift().f(); };
    const pid = p => p ? P.h.concat(P.a).indexOf(p) : -1;
    const e3 = (k, d) => { if (o.gozlem && obs && obs.kayit) obs.olay.push(Object.assign({ k, ts: simClock }, d)); return v3 ? v3.emit(k, d) : null; };
/* EYLEM SÖZLEŞMESİ — her top teması tek olaydır ve simülasyon, 3D ve istatistik aynı kaydı okur:
       { id, k, t (temas anı, simülasyon sn), p (oyuncu), type (hareket ailesi, eski ad), eylem (anlam), pk / how (alt tür, temas yüzeyi),
         uzuv, bx,by,z (temas noktası), tx,ty (hedef), dir, v (çıkış hızı m/s), spin }
       eylem: pas | arapas | uzunpas | orta | sut | kafa | degaj | uzaklastirma | tac | elle | mudahale. Yalnız 'sut' ve kaleye giden 'kafa' şut sayılır. */
    let sonVurus = null;
    const kick3 = (p, type, dest, x) => { if (!v3 && !(o.gozlem && obs && obs.kayit) || !p) return; const dx = dest.x - ball.x, dy = dest.y - ball.y, d = { p: pid(p), type, bx: ball.x, by: ball.y, z: ball.z, tx: dest.x, ty: dest.y, dir: Math.atan2(dx, dy), left: type !== 'throw' && leftFoot(p), ...x }; if (d.lf != null) d.left = d.lf;
      d.eylem = d.eylem || eylemOf(type, d); d.uzuv = type === 'throw' || type === 'gkthrow' ? 'el' : type === 'head' ? 'bas' : d.left ? 'solAyak' : 'sagAyak'; d.v = Math.hypot(ball.vx, ball.vy); sonVurus = e3('kick', d) || d; sonVurus.bekle = 1; };
    const com = (min, txt, cls) => later(() => com0(min, txt, cls));
    const com0 = (min, txt, cls) => { q('.m2d-cm').textContent = min + "'"; const p = q('.m2d-com p'); p.textContent = txt; p.className = cls || ''; if (LIVE && o.commentator) o.commentator.say(min,txt,cls); };

    /* --------- oyuncu nesneleri (Player) ---------
       { name, pos, num, side, base, x, y, tx, ty, traits:[...], off:false, run:{x,y,sp}|null } */
    // gerçek forma numarası verilmişse o kullanılır; yoksa mevkiye uygun ve takım içinde benzersiz numara atanır
    const usedNums = { h: new Set(), a: new Set() };
    function freeNum(side, pos, want) { const used = usedNums[side]; let n = Number.isInteger(want) && want > 0 && want < 100 && !used.has(want) ? want : (NUM_PREF[pos] || []).find(x => !used.has(x)); if (!n) { n = 26; while (used.has(n)) n++; } used.add(n); return n; }
    const mk = (team, side) => team.xi.map((p, i) => { const s = team.slots[i] || { x: 50, y: 50 }, b = shape(s), traits = p.traits || (typeof Traits !== 'undefined' ? Traits.of(p.name, p.pos, p.r || 75) : []), attrs = p.attrs || (typeof Traits !== 'undefined' && Traits.attrs ? Traits.attrs(p.name, p.pos, p.r || 75) : null); return { name: p.name, pos: p.pos, r: p.r || 75, num: freeNum(side, p.pos, p.num), stam: clamp(p.cond == null ? 100 : p.cond, 15, 100), card: null, side, base: b, x: b.x, y: b.y, tx: b.x, ty: b.y, traits, attrs, stunUntil: 0, off: false, run: null }; });
    const P = { h: mk(o.home, 'h'), a: mk(o.away, 'a') };
    const ball = { x: W / 2, y: H / 2, z: 0, vx: 0, vy: 0, vz: 0, trail: [] };
    /* --------- bağımsız top fiziği: vx, vy, vz + çim sürtünmesi + sekme ---------
       Her vuruş (pas, orta, şut, taç) topa bir ilk hız verir. Uçuş süresince konum bu ilk hızdan
       analitik olarak hesaplanır (yerden pas sürtünmeyle yavaşlar, havadan top parabol çizer, falsolu
       vuruş sabit yanal ivmeyle kavis alır). Uçuş bitince top serbest fizikle yuvarlanır ve seker. */
    let flight = null;
    const net = { L: null, R: null }, up = vert ? { x: -1, y: 0 } : { x: 0, y: -1 };
    function stopBall() { ball.fz = 0; flight = null; ball.vx = ball.vy = ball.vz = 0; ball.spn = 0; }
    /* vuruş: topun yolu vuran ayağa, ayağın topa değen yüzüne ve gövdenin o anki koşu yönüne bağlıdır.
       Sağ ayak içi topu sola, sol ayak içi sağa büker; ayak dışı tersine; üstten sert vuruş az falso alır ve hafif yalpalar. */
    const leftFoot = p => p.lf != null ? p.lf : (p.lf = (p.pos === 'KN' || p.pos === 'BK') ? p.base.y < 30 : [...String(p.name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 9 < 2);
    function strike(p, dest, kind, ctrl) {
      const dx = dest.x - ball.x, dy = dest.y - ball.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, rx = -uy, ry = ux, mx = (ball.x + dest.x) / 2, my = (ball.y + dest.y) / 2; let f = p && leftFoot(p) ? -1 : 1, side, dev, how = 'iç';
      if (kind === 'head' || kind === 'throw') return { ctrl, spin: 0, wob: 0, x: {} };
      if (ctrl) { const k = (ctrl.x - mx) * rx + (ctrl.y - my) * ry; side = k > 0 ? -1 : 1; dev = Math.abs(k) / 2; f = -side; }
      else {
        const sp = p ? Math.hypot(p.mx || 0, p.my || 0) : 0, hx = sp > .8 ? p.mx / sp : ux, hy = sp > .8 ? p.my / sp : uy, ang = Math.atan2(hx * uy - hy * ux, hx * ux + hy * uy); // + : hedef koşu yönünün sağında
        if (ang * f > .85) { if (L < 15 && kind === 'pass') how = 'dış'; else f = -f; }
        side = how === 'dış' ? f : -f; const base = { pass: .022, through: .045, lob: .06, cross: .11, shot: .055, power: .02, long: .05, pen: .02 }[kind] || .03;
        dev = Math.min(4.2, L * (base + .022 * Math.min(1.3, Math.abs(ang))) * (.7 + RND() * .6)); if (kind === 'power') how = 'üst';
        const ex = mx - rx * side * dev, ey = my - ry * side * dev; if (ey < .5 || ey > H - .5 || ex < .3 || ex > W - .3) dev = Math.min(dev, .15);
        ctrl = { x: mx - rx * side * dev * 2, y: my - ry * side * dev * 2 };
      }
      if (diagnostics) (diagnostics.strikes = diagnostics.strikes || []).push({ kind, how, left: f < 0, side, dev, L });
      return { ctrl, spin: side * Math.min(1, dev / L * 7), wob: how === 'üst' && L > 17 ? .16 + RND() * .2 : 0, x: { left: f < 0, how, spin: side * Math.min(1, dev / L * 7), dir: Math.atan2(ctrl.x - ball.x, ctrl.y - ball.y) } };
    }
    /* uçuş: hava/çim direnciyle yavaşlayan, falsoyla bükülen yol; yükseklik gerçek yerçekimiyle, yere değince seker */
    function launch(dest, T, f) {
      f = f || {}; T = Math.max(.12, T); ball.fz = 0; const x0 = ball.x, y0 = ball.y, z0 = f.z0 != null ? f.z0 : ball.z, zEnd = f.zEnd || 0, air = !!(f.air || z0 > .05 || zEnd > .05), L = Math.hypot(dest.x - x0, dest.y - y0), c = f.ctrl || { x: (x0 + dest.x) / 2, y: (y0 + dest.y) / 2 };
      const hops = [], hop = (d, a, b) => { const t0 = hops.length ? hops[hops.length - 1].t1 : 0; hops.push({ t0, t1: t0 + d, a, vz: (b - a + .5 * GRAV * d * d) / d }); };
      if (!air) { if (L > 11) { const h = Math.min(.40, T * .32); hop(h, z0, 0); hop(h * .56, 0, 0); hop(h * .3, 0, 0); } } // sert yerden pas önce sekerek kayar, sonra yuvarlanır
      else if (f.drop && T > .8) { hop(T * .77, z0, 0); hop(T * .23, 0, zEnd * .5); }
      else if (f.skid && T > .45) { hop(T * .7, z0, 0); hop(T * .3, 0, zEnd); }
      else hop(T, z0, zEnd);
      const mu = air ? .34 : wet ? .22 : .32; flight = { x0, y0, z0, t: 0, T, c, d: { x: dest.x, y: dest.y }, mu, n: 1 - Math.exp(-mu * T), air, hops, wob: f.wob || 0, L }; ball.spn = f.spin || 0;
      const k = 2 * mu / flight.n; ball.vx = (c.x - x0) * k; ball.vy = (c.y - y0) * k; ball.vz = hops.length ? hops[0].vz : 0; if (sonVurus && sonVurus.bekle) { sonVurus.bekle = 0; sonVurus.v = Math.hypot(ball.vx, ball.vy, ball.vz); }
      if (diagnostics) diagnostics.kicks.push({ vx: ball.vx, vy: ball.vy, vz: ball.vz, air });
    }
    /* ================= SERBEST TOP FİZİĞİ (şut, degaj, sekme) — SI birimleri =================
       a = −g ẑ − k(v)·|v|·v + (½ρA/m)·Cl·|v|²·(ω̂×v̂); hıza bağlı sürükleme, Magnus, spin sönümü, sekme, kayma→yuvarlanma.
       Pas ve ortaların analitik uçuşu (launch) ayrı yoldur; bir top aynı anda yalnız bir modeldedir (ball.fz). Temastan sonra hedefe düzeltme yapılmaz. */
    const RB = .11, KA = .5 * 1.2 * .038 / .43, CDv = v => lerp(.47, .22, clamp((v - 9) / 9, 0, 1)), YB = 2.44, DR = .06;
    function fizikAdim(b, dt) {
      const v = Math.hypot(b.vx, b.vy, b.vz);
      if (b.z > 0 || b.vz > 0) {
        const kd = KA * CDv(v) * v; let ax = -kd * b.vx, ay = -kd * b.vy, az = -kd * b.vz - GRAV; const w = Math.hypot(b.wx, b.wy, b.wz);
        if (w > .5 && v > 1) { const cl = Math.min(.3, w * RB / v * .9), m = KA * cl * v / w; ax += m * (b.wy * b.vz - b.wz * b.vy); ay += m * (b.wz * b.vx - b.wx * b.vz); az += m * (b.wx * b.vy - b.wy * b.vx); }
        b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt; const s = Math.exp(-.3 * dt); b.wx *= s; b.wy *= s; b.wz *= s; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.z <= 0) { const u = -b.vz, e = wet ? .46 : .58; b.z = 0; b.vz = u < 1 ? 0 : u * e; surt(b, (wet ? .32 : .55) * (1 + e) * u); b.sek = (b.sek || 0) + 1; }
      } else { surt(b, (wet ? .22 : .42) * GRAV * dt); /* yuvarlanma: a + b·v + hava direnci; 1 m rampadan (3,2 m/sn) kuruda ≈ 7,5 m, ıslakta ≈ 9,5 m gider (UEFA/FIFA top yuvarlanma aralığı) */ const k = Math.exp(-((wet ? .13 : .165) + KA * CDv(v) * v) * dt), g = Math.max(0, 1 - (wet ? .25 : .34) * dt / Math.max(.05, v)); b.vx *= k * g; b.vy *= k * g; b.wz *= Math.exp(-2 * dt); if (v < .2) b.vx = b.vy = 0; b.x += b.vx * dt; b.y += b.vy * dt; }
    }
    // temas noktasındaki kayma sürtünmeyle azalır; yuvarlanma koşulu v = ωr sağlanınca durur (içi boş küre)
    function surt(b, J) { const sx = b.vx - b.wy * RB, sy = b.vy + b.wx * RB, l = Math.hypot(sx, sy); if (l < 1e-4) return; const q = Math.min(J, l * .4) / l; b.vx -= sx * q; b.vy -= sy * q; b.wy += sx * q * 1.5 / RB; b.wx -= sy * q * 1.5 / RB; }
    let yolC = null; const kopya = b => ({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx || 0, wy: b.wy || 0, wz: b.wz || 0 });
    function tahmin(t) { // topun gözlenen hızından gelecek yolu (temas olmadıkça)
      if (!yolC || yolC.fz !== ball.fz || simClock - yolC.t > .6) { const b = kopya(ball), A = [[b.x, b.y, b.z]]; for (let i = 0; i < 96; i++) { fizikAdim(b, .02); fizikAdim(b, .02); A.push([b.x, b.y, b.z]); } yolC = { fz: ball.fz, t: simClock, A }; }
      const q = clamp((simClock - yolC.t + t) / .04, 0, 95.99), i = q | 0, u = q - i, a = yolC.A[i], c = yolC.A[i + 1]; return { x: lerp(a[0], c[0], u), y: lerp(a[1], c[1], u), z: lerp(a[2], c[2], u) };
    }
    let fzN = 0; const serbestBirak = (vx, vy, vz, wx, wy, wz) => { flight = null; ball.vx = vx; ball.vy = vy; ball.vz = vz; ball.wx = wx || 0; ball.wy = wy || 0; ball.wz = wz || 0; ball.spn = 0; ball.fz = ++fzN; ball.sek = 0; };
    /* vuruş: oyuncu hedefe göre açı seçer (fizik altında çözülür), sonra teknik hatası eklenir. Dönen değer çıkış hızı vektörüdür. */
    function fizikVur(hedef, hiz, yan, ust, hataY, hataD) {
      const dx = hedef.x - ball.x, dy = hedef.y - ball.y, L = Math.hypot(dx, dy) || 1; let yaw = Math.atan2(dy, dx), el = clamp(Math.asin(clamp(GRAV * L / (hiz * hiz), -1, 1)) / 2 + (hedef.z - ball.z) / L, -.2, 1.1); const kur = (yw, e) => { const c = Math.cos(e), ux = Math.cos(yw), uy = Math.sin(yw); return { x: ball.x, y: ball.y, z: Math.max(ball.z, .001), vx: ux * c * hiz, vy: uy * c * hiz, vz: Math.sin(e) * hiz, wx: -uy * ust, wy: ux * ust, wz: yan }; };
      const yw0 = yaw; for (let k = 0; k < 7; k++) { const b = kur(yaw, el), cx = Math.cos(yw0), cy = Math.sin(yw0); let i = 0; while (i++ < 260 && (b.x - ball.x) * cx + (b.y - ball.y) * cy < L) fizikAdim(b, .0125); const yn = -(b.x - hedef.x) * cy + (b.y - hedef.y) * cx; yaw -= clamp(yn / L, -.3, .3); el = clamp(el - clamp((b.z - hedef.z) / L, -.3, .3) * .9, -.12, 1.15); }
      const g = () => Math.sqrt(-2 * Math.log(1 - RND() * .999)) * Math.cos(6.2832 * RND()); const b = kur(yaw + g() * hataY, Math.max(-.02, el + g() * hataD)); return b;
    }
    // yan: + falso topu sola büker (saha ekseninde ωz), ust: + üst falso
    /* süpürülmüş çarpışma: iki adım arasındaki doğru parçası direk, üst direk ve oyunculara karşı sınanır; hızlı top içlerinden geçemez */
    function parca(ax, ay, bx, by, cx, cy, R) { const dx = bx - ax, dy = by - ay, fx = ax - cx, fy = ay - cy, a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - R * R; if (a < 1e-12) return -1; const D = b * b - 4 * a * c; if (D < 0) return -1; const t = (-b - Math.sqrt(D)) / (2 * a); return t >= 0 && t <= 1 ? t : -1; }
    function carpis(x0, y0, z0) {
      const X = ball.x > W / 2 ? W + DR : -DR; let en = null; const dene = (t, nx, ny, nz, e, k, p) => { if (t >= 0 && (!en || t < en.t)) en = { t, nx, ny, nz, e, k, p }; };
      if (Math.abs(ball.x - X) < 1.5 || Math.abs(x0 - X) < 1.5) {
        for (const Y of [GY0 - DR, GY1 + DR]) { const t = parca(x0, y0, ball.x, ball.y, X, Y, DR + RB); if (t >= 0 && lerp(z0, ball.z, t) + RB < YB + DR) { const px = lerp(x0, ball.x, t) - X, py = lerp(y0, ball.y, t) - Y, l = Math.hypot(px, py) || 1; dene(t, px / l, py / l, 0, .62, 'direk'); } }
        { const Z = YB + DR - RB, t = parca(x0, z0, ball.x, ball.z, X, Z, DR + RB), yy = lerp(y0, ball.y, Math.max(0, t)); if (t >= 0 && yy > GY0 - DR && yy < GY1 + DR) { const px = lerp(x0, ball.x, t) - X, pz = lerp(z0, ball.z, t) - Z, l = Math.hypot(px, pz) || 1; dene(t, px / l, 0, pz / l, .62, 'ustdirek'); } }
      }
      const hv = Math.hypot(ball.vx, ball.vy, ball.vz); if (hv > 6 && FL && !holder) for (const p of P.h.concat(P.a)) { if (p.off || p.leaving || p.pos === 'KL' || (p === FL.kicker && FL.kt < .6) || (FL.blok && FL.blok.p === p && FL.t - FL.blok.t < .5)) continue; const t = parca(x0, y0, ball.x, ball.y, p.x, p.y, .24 + RB); if (t < 0) continue; const z = lerp(z0, ball.z, t); if (z > 1.8) continue; const px = lerp(x0, ball.x, t) - p.x, py = lerp(y0, ball.y, t) - p.y, l = Math.hypot(px, py) || 1; dene(t, px / l, py / l, 0, .28, 'blok', p); }
      if (!en) return null; const q = en.t; ball.x = lerp(x0, ball.x, q) + en.nx * .004; ball.y = lerp(y0, ball.y, q) + en.ny * .004; ball.z = Math.max(0, lerp(z0, ball.z, q) + en.nz * .004); const vn = ball.vx * en.nx + ball.vy * en.ny + ball.vz * en.nz; if (vn < 0) { const j = -(1 + en.e) * vn; ball.vx += j * en.nx; ball.vy += j * en.ny; ball.vz += j * en.nz; }
      if (en.k === 'blok') { const c = (RND() - .5) * .9, x = ball.vx; ball.vx = (x * Math.cos(c) - ball.vy * Math.sin(c)) * .55; ball.vy = (x * Math.sin(c) + ball.vy * Math.cos(c)) * .55; ball.vz = Math.abs(ball.vz) * .4 + RND() * 2.2; } ball.wx *= .4; ball.wy *= .4; ball.wz *= .4; ball.fz = ++fzN; ball.sek = 0;
      if (en.k === 'blok') { FL.blok = { p: en.p, t: FL.t }; FL.last = en.p.side; if (FL.sut) FL.sut.blok = en.p; e3('blok', { p: pid(en.p), bx: ball.x, by: ball.y, z: ball.z }); com(curMin, T(`${tn(en.p)} araya girdi, top sekti`, `${tn(en.p)} blocks it`)); }
      else { e3('direk', { bx: ball.x, by: ball.y, z: ball.z, ust: en.k === 'ustdirek' }); shake(240); if (FL && FL.sut) FL.sut.direk = 1; com(curMin, T('Direkten döndü!', 'Off the woodwork!'), 'miss'); }
      return en;
    }
    // topun tamamı çizgiyi direkler arasında ve üst direğin altında geçerse gol; her atakta tek kez
    function golMu(x0, y0, z0) { for (const [X, yon] of [[W + RB, 1], [-RB, -1]]) if ((x0 - X) * yon <= 0 && (ball.x - X) * yon > 0) { const t = (X - x0) / (ball.x - x0 || 1e-9), y = lerp(y0, ball.y, t), z = lerp(z0, ball.z, t); if (y > GY0 && y < GY1 && z < YB) return dir.h * yon > 0 ? 'h' : 'a'; } return null; }
    // kalenin içi: arka, yan ve üst ağ topu tutar, enerji söner, ağ dalgalanır
    function fileIci() { const sg = ball.x > W / 2 ? 1 : -1, d = (ball.x - (sg > 0 ? W : 0)) * sg, arka = 1.9 - clamp(ball.z, 0, 2.4) * .35; if (d > arka) { if (Math.abs(ball.vx) > 1) netHit(sg > 0 ? 'R' : 'L'); ball.x = (sg > 0 ? W : 0) + sg * arka; ball.vx *= -.05; ball.vy *= .25; ball.vz *= .4; } if (ball.y < GY0 + RB || ball.y > GY1 - RB) { ball.y = clamp(ball.y, GY0 + RB, GY1 - RB); ball.vy *= -.08; ball.vx *= .4; } if (ball.z > 2.3) { ball.z = 2.3; ball.vz = -Math.abs(ball.vz) * .1; } if (d < RB) { ball.x = (sg > 0 ? W : 0) + sg * RB; ball.vx = Math.abs(ball.vx) * .1 * sg; } }
    function netHit(k) { if (!net[k] || clk() - net[k].s > 600) e3('net', { s: k === 'R' ? 1 : -1, y: ball.y, z: ball.z, v: Math.min(1.6, .5 + Math.hypot(ball.vx, ball.vy) / 22) }), net[k] = { y: ball.y, s: clk(), t: performance.now(), v: Math.min(1.6, .5 + Math.hypot(ball.vx, ball.vy) / 22) }; }
    function stepBall(dt) {
      if (ball.trail.length) { ball.trail.push({ x: ball.x, y: ball.y }); if (ball.trail.length > 34) ball.trail.shift(); if (!flight && Math.hypot(ball.vx, ball.vy) < 5) ball.trail = []; }
      if (flight) {
        const f = flight, over = Math.max(0, f.t + dt - f.T), t = f.t = Math.min(f.T, f.t + dt), u = (1 - Math.exp(-f.mu * t)) / f.n, v = 1 - u, px = ball.x, py = ball.y, w = f.wob ? f.wob * Math.sin(u * 10.5) * Math.sin(Math.PI * u) : 0;
        ball.x = v * v * f.x0 + 2 * v * u * f.c.x + u * u * f.d.x - (f.d.y - f.y0) / (f.L || 1) * w; ball.y = v * v * f.y0 + 2 * v * u * f.c.y + u * u * f.d.y + (f.d.x - f.x0) / (f.L || 1) * w;
        if (dt > 1e-5 && t < f.T) { ball.vx = (ball.x - px) / dt; ball.vy = (ball.y - py) / dt; }
        const h = f.hops.find(q => t <= q.t1 + 1e-6); if (h) { const q = t - h.t0; ball.z = Math.max(0, h.a + h.vz * q - .5 * GRAV * q * q); ball.vz = h.vz - GRAV * q; } else { ball.z = 0; ball.vz = 0; }
        if (t >= f.T) { flight = null; const e = 2 * f.mu * Math.exp(-f.mu * f.T) / f.n; ball.vx = (f.d.x - f.c.x) * e; ball.vy = (f.d.y - f.c.y) * e; ball.wy = ball.vx / RB; ball.wx = -ball.vy / RB; ball.wz = 0; ball.x += ball.vx * over; ball.y += ball.vy * over; }
        return;
      }
      if (ball.fz && !holder) {
        const n = Math.max(1, Math.ceil(Math.hypot(ball.vx, ball.vy, ball.vz) * dt / .3)); for (let i = 0; i < n; i++) { const x0 = ball.x, y0 = ball.y, z0 = ball.z, ic = ball.golde; fizikAdim(ball, dt / n); if (ic) { fileIci(); continue; }
          if (carpis(x0, y0, z0)) continue; if (FL && FL.sut && kaleciTemas(x0, y0, z0)) break; const g = golMu(x0, y0, z0); if (g) { ball.golde = 1; if (FL && !FL.gol && !FL.disari) FL.gol = g; } }
        if (!ball.golde) { if (Math.abs(ball.x - W / 2) > W / 2 + 2.6) { ball.x = clamp(ball.x, -2.6, W + 2.6); ball.vx *= -.25; ball.fz = ++fzN; } if (Math.abs(ball.y - H / 2) > H / 2 + 2.5) { ball.y = clamp(ball.y, -2.5, H + 2.5); ball.vy *= -.25; ball.fz = ++fzN; } }
        return;
      }
      if (holder && !(beat && (beat.k === 'carry' || beat.k === 'flow'))) { // top ayakta: oyuncunun bir adım önünde, yumuşak takip
        const d = dir[holder.side] || 1, k = Math.min(1, dt * 15), hz = beat && beat.overhead ? 1.9 : 0;
        if (v3 && !hz) { // top yalnız dokunuşla hareket eder: yürürken kısa dokunuşlar, dururken top ayağın dibinde bekler
          const p = holder, sp = Math.hypot(p.mx || 0, p.my || 0), tx = sp > .7 ? p.mx / sp : d, ty = sp > .7 ? p.my / sp : 0; let fx = tx, fy = ty, yak = 9;
          for (const e of live(p.side === 'h' ? 'a' : 'h')) { const ex = p.x - e.x, ey = p.y - e.y, l = Math.hypot(ex, ey) || .1; yak = Math.min(yak, l); if (l < 2) { const g = (2 - l) * 1.1; fx += ex / l * g; fy += ey / l * g; } }
          const l = Math.hypot(fx, fy) || 1; fx /= l; fy /= l; const bx = ball.x - p.x, by = ball.y - p.y, r = Math.hypot(bx, by) || .01, ahead = bx * tx + by * ty;
          if (ball.z > 0 || ball.vz) { ball.vz -= GRAV * dt; ball.z += ball.vz * dt; if (ball.z <= 0) { ball.z = 0; ball.vz = ball.vz < -1.6 ? -ball.vz * .3 : 0; } }
          const f = Math.exp(-(sp < .7 && r < .8 ? 5 : 2.2) * dt); ball.vx *= f; ball.vy *= f; if (Math.hypot(ball.vx, ball.vy) < .12) ball.vx = ball.vy = 0; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.tc = (ball.tc || 0) - dt;
          if (r > .66) { const g = Math.min(3.2, (r - .6) * 7) * dt; p.x += bx / r * g; p.y += by / r * g; } // top uzaktaysa oyuncu topa gider, top oyuncuya gelmez
          const gerek = sp > .7 ? ahead < .4 : yak < 1.6 && bx * fx + by * fy < 0; // yürüyüş dokunuşu / bedeni araya koymak için ayak altıyla çekme
          if (gerek && ball.tc <= 0 && !(beat && beat.d - bt < .28 && beat.d > .4) /* vuruştan hemen önce topa dokunmaz */ && r < .74 && ball.z < .4) { const uz = sp > .7 ? .62 + sp * .1 : .5, ax = p.x + fx * uz - ball.x, ay = p.y + fy * uz - ball.y, al = Math.hypot(ax, ay) || 1, vv = sp > .7 ? sp * 1.2 + .5 + Math.min(1.2, al) : 2.2; ball.vx = ax / al * vv; ball.vy = ay / al * vv; ball.tc = .3; e3('touch', { p: pid(p), bx: ball.x, by: ball.y, z: ball.z }); }
          return;
        }
        ball.x += (holder.x + (hz ? 0 : d * .9) - ball.x) * k; ball.y += (holder.y - ball.y) * k; ball.z += (hz - ball.z) * Math.min(1, dt * 9); ball.vx = ball.vy = ball.vz = 0;
        return;
      }
      if (ball.z > 0 || ball.vz > 0) { // havada: yerçekimi, yere değince seker
        ball.vz -= GRAV * dt; ball.z += ball.vz * dt; { const k = Math.exp(-.2 * dt); ball.vx *= k; ball.vy *= k; }
        if (ball.z <= 0) { ball.z = 0; if (ball.vz < -1.4) { ball.vz = -ball.vz * REST; ball.vx *= .8; ball.vy *= .8; } else ball.vz = 0; }
      } else if (beat && beat.k === 'flow' && (v3 || o.serbest)) { // top sürerken de gerçek çim: dokunuşta kısa kayma, sonra yuvarlanma
        ball.wx = ball.wx || 0; ball.wy = ball.wy || 0; ball.wz = ball.wz || 0; ball.vz = 0; fizikAdim(ball, dt); ball.x -= ball.vx * dt; ball.y -= ball.vy * dt;
      } else { // yerde: çim sürtünmesi (top sürerken kısa dokunuşlar daha çabuk durur; ıslak zeminde top kayar)
        const k = Math.exp(-(beat && (beat.k === 'carry' || (beat.k === 'flow' && holder)) ? 2.2 : wet ? MU * .72 : MU) * dt); ball.vx *= k; ball.vy *= k;
        if (Math.hypot(ball.vx, ball.vy) < .2) ball.vx = ball.vy = 0;
      }
      if (ball.spn) { const a = ball.spn * .5 * dt, c = Math.cos(a), n = Math.sin(a), x = ball.vx; ball.vx = x * c - ball.vy * n; ball.vy = x * n + ball.vy * c; ball.spn *= Math.exp(-(ball.z > 0 ? .6 : 2.2) * dt); } // kalan falso
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      // file: kale ağzından giren top ağa takılır, ağ dalgalanır
      if (ball.y > GY0 - .1 && ball.y < GY1 + .1 && ball.z < 2.6) {
        if (ball.x > W + 1.85) { if (Math.abs(ball.vx) > 1) netHit('R'); ball.x = W + 1.85; ball.vx *= -.06; ball.vy *= .25; }
        if (ball.x < -1.85) { if (Math.abs(ball.vx) > 1) netHit('L'); ball.x = -1.85; ball.vx *= -.06; ball.vy *= .25; }
      }
      // reklam panoları
      if (ball.x < -2.5 || ball.x > W + 2.5) { ball.x = clamp(ball.x, -2.5, W + 2.5); ball.vx *= -.2; ball.vy *= .5; }
      if (ball.y < -2.4 || ball.y > H + 2.4) { ball.y = clamp(ball.y, -2.4, H + 2.4); ball.vy *= -.2; ball.vx *= .5; }
    }
    const pressing = { h: null, a: null }, pressHigh = { h: o.home.press === 'high', a: o.away.press === 'high' }, tac = { h: Object.assign({}, o.home.tac), a: Object.assign({}, o.away.tac) };
    let dir = { h: 1, a: -1 }, att = 'h', holder = null, beats = [], beat = null, bt = 0, flash = '', plan = null, seg = 0, state = 'PLAYING', carryDist = 0;
    const fx = { bubbles: [], cards: [], shakeUntil: 0, aim: null, offside: null };
    const flashes = [], smoke = [], grass = [];
    let pendingRestart = null, lastGoalBy = null, halfCut = false, atHalf = false, paused = false, cutIdle = false;
    function photoFlash(k, n) { for (let i = 0; i < n; i++) flashes.push({ x: k === 'R' ? W + 2.9 + Math.random() * 1.3 : -2.9 - Math.random() * 1.3, y: 34 + (Math.random() - .5) * 34, t: performance.now() + Math.random() * 500 }); }
    function grassBurst(at, n) { for (let i = 0; i < (n || 12); i++) grass.push({ x: at.x, y: at.y, vx: (Math.random() - .5) * 7, vy: (Math.random() - .5) * 7, life: .5 + Math.random() * .5 }); }
    // kondisyon: maç dakikası ilerledikçe düşer (kariyer modu gerçek kondisyonu setCond ile gönderir)
    function applyMinute(m) { minuteShow(m); P.h.concat(P.a).forEach(p => { const dm = Math.max(0, m - (p.lastMin == null ? 0 : p.lastMin)); p.lastMin = m; if (p.sync) return; p.stam = clamp(p.stam - dm * (.24 + kimlik(p, 'kond') * .072 + ({ KN: .05, BK: .05, OS: .06, FV: .02, KL: -.18 }[p.pos] || 0)), 8, 100); }); }
    // Playwright testleri için isteğe bağlı tanılama (normal oyuncularda kapalı)
    const diagnostics = window.__BABA_MATCH_TEST__ === true ? { frames: [], goals: [], passes: [], shots: [], runs: [], states: [], fouls: [], kicks: [], restarts: [], offsides: [], ballMaxZ: 0, stadium: { margin: STAND, width: cv.width, height: cv.height }, done: false } : null;
    if (diagnostics) { window.__BABA_MATCH_DIAGNOSTICS__=diagnostics;diagnostics.targetFPS=targetFPS;diagnostics.renderFrames=0;diagnostics.stadiumDraws=0;diagnostics.importantHome=bigHomeMatch;diagnostics.chants=bigHomeMatch?chants.slice():[]; }
    let lastSample = 0;

    const toField = (side, pt) => dir[side] > 0 ? { x: pt.x, y: pt.y } : { x: W - pt.x, y: H - pt.y }; // kendi-hücum çerçevesi ↔ saha (kendinin tersi)
    const AF = p => toField(att, p); // saha → hücum çerçevesi (ve tersi)
    const def = () => att === 'h' ? 'a' : 'h';
    const live = side => P[side].filter(p => !p.off && !p.leaving);
    const vis = side => P[side].filter(p => !p.off); // çizim: kenara yürüyen oyuncu da görünür
    // kırmızı kart gören oyuncu en yakın taç çizgisine yavaşça yürür, çizgiyi geçince sahadan silinir
    function startLeaving(p) { if (!p || p.off || p.leaving) return; p.leaving = true; p.run = null; if (holder === p) holder = null; const up = p.y < H / 2; p.exit = { x: clamp(p.x + (W / 2 - p.x) * .25, 6, W - 6), y: up ? -1.4 : H + 1.4 }; }
    function leavingUpdate(dt) { P.h.concat(P.a).forEach(p => { if (!p.leaving || p.off) return; const dx = p.exit.x - p.x, dy = p.exit.y - p.y, d = Math.hypot(dx, dy), m = Math.min(d, 2.3 * dt); if (d > .05) { p.x += dx / d * m; p.y += dy / d * m; p.tx = p.x; p.ty = p.y; } else p.off = true; }); }
    const find = (side, name) => live(side).find(p => p.name === name) || null;
    const nearest = (side, pt, ex) => live(side).filter(p => p.pos !== 'KL' && !(ex || []).includes(p)).sort((a, b) => dist(a, pt) - dist(b, pt));
    const tn = p => surname(p.name);
    const bubble = (txt, at, col) => fx.bubbles.push({ txt, x: at.x, y: at.y, t: performance.now(), col: col || '#111' });
    const shake = ms => { fx.shakeUntil = performance.now() + (ms || 380); };
    const setState = s => { state = s; if (diagnostics) diagnostics.states.push(s); later(() => stateLabel(s)); };
    const stateLabel = s => { const el = q('.m2d-state'); el.hidden = s === 'PLAYING'; el.textContent = { CORNER: T('KORNER', 'CORNER'), FREEKICK: T('SERBEST VURUŞ', 'FREE KICK'), PENALTY: T('PENALTI', 'PENALTY'), CARD_SHOWN: T('KART', 'CARD'), KICKOFF: T('SANTRA', 'KICK-OFF'), THROWIN: T('TAÇ', 'THROW-IN'), GOALKICK: T('KALE VURUŞU', 'GOAL KICK'), OFFSIDE: T('OFSAYT', 'OFFSIDE'), HALFTIME: T('DEVRE ARASI', 'HALF-TIME'), FULLTIME: T('MAÇ SONU', 'FULL-TIME') }[s] || ''; };

    /* --------- baskı algılama: önündeki 45° koni içinde 5 m'den yakın rakip ya da 2,5 m içinde herhangi bir rakip --------- */
    function isUnderPressure(p) {
      const a = AF(p);
      return live(def()).some(d => { const b = AF(d), dx = b.x - a.x, dy = Math.abs(b.y - a.y), dd = Math.hypot(dx, dy); return dd < 2.5 || (dx > 0 && dy <= dx && dd < 5); });
    }
    // pas kanalı açık mı? rakip, pas çizgisine 1,6 m'den yakınsa kanal kapalıdır
    function laneOpen(a, b) {
      return !live(def()).some(d => { const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy || 1, t = clamp(((d.x - a.x) * vx + (d.y - a.y) * vy) / L, 0, 1); return Math.hypot(a.x + vx * t - d.x, a.y + vy * t - d.y) < 1.6 && t > .1 && t < .95; });
    }

    /* --------- plan kurulumu --------- */
    function setFor(c, shooter) {
      if (c.kind === 'red') return 'red';
      if (c.kind === 'idle') return 'idle';
      if (c.how && HOWSET[c.how]) return HOWSET[c.how];
      const st = styleOf(c.side), pos = shooter ? shooter.pos : 'FV';
      const W8 = { overlap: 2, through: 2, target: 1.1, cutin: 1, cross: 1, counter: .5, corner: .55, fk: .35, pen: .2 };
      const mul = { kisa: { through: 1.4, overlap: 1.2 }, kanat: { overlap: 2.3, cross: 2.5, cutin: 1.3 }, arapas: { through: 2.6, counter: 1.3 }, uzun: { target: 2.6, cross: 1.6 }, kontra: { counter: 4, through: 1.3 } }[st] || {};
      const ok = { FV: ['through', 'cross', 'overlap', 'counter', 'pen', 'corner'], KN: ['cutin', 'through', 'overlap', 'counter', 'pen'], OS: ['target', 'overlap', 'through', 'fk', 'pen'], ST: ['corner', 'fk'], BK: ['corner', 'overlap', 'fk'], KL: ['pen'] }[pos] || ['through'];
      const list = ok.filter(s => s !== 'fk' || has(shooter, 'FREEKICK_MASTER') || pos === 'OS');
      return wpick(list, s => (W8[s] || .5) * (mul[s] || 1) * (s === 'cross' && has(shooter, 'AERIAL_THREAT') ? 2.4 : 1) * (s === 'cutin' && has(shooter, 'FINESSE_SHOT') ? 3 : 1) * (s === 'through' && has(shooter, 'SPEED_DRIBBLER') ? 1.6 : 1) * (s === 'target' && live(c.side).some(p => p.pos === 'FV' && has(p, 'AERIAL_THREAT')) ? 1.8 : 1));
    }
    let needReset = true;
    function setupClip(c) {
      const second = c.min > 45;
      if (LIVE && !needReset && (dir.h === -1) === second) return continueClip(c);
      const firstHalfSwap = (dir.h === -1) !== second, kicker = lastGoalBy ? (lastGoalBy === 'h' ? 'a' : 'h') : second ? 'a' : 'h', cut = halfCut || seg === 0 || (firstHalfSwap && seg > 0);
      needReset = false; pendingRestart = null; lastGoalBy = null; halfCut = false; applyMinute(c.min); fx.offside = null;
      P.h.concat(P.a).forEach(p => { p.wall = false; p.goal = null; p.dive = null; });
      att = c.side; seg++; setState('PLAYING');
      dir = { h: second ? -1 : 1, a: second ? 1 : -1 };
      P.h.concat(P.a).forEach(p => { p.run = null; });
      let shooter = c.sc ? find(att, c.sc) : null;
      if (!shooter) shooter = wpick(live(att).filter(p => p.pos !== 'KL'), p => SCW[p.pos] || .2);
      const assister = c.as ? find(att, c.as) : null;
      plan = { c, set: setFor(c, shooter), shooter, assister, out: c.out, stage: 'build', dec: 0, style: styleOf(att) };
      if (c.kind === 'red') { plan.fouler = find(def(), c.fouler) || nearest(def(), AF({ x: 85, y: 34 }))[0]; plan.shooter = wpick(live(att).filter(p => p.pos === 'FV' || p.pos === 'KN'), p => has(p, 'SPEED_DRIBBLER') ? 3 : 1) || shooter; }
      const br = BUILD[plan.set === 'counter' ? 'kontra' : plan.style] || BUILD.dengeli; plan.maxBuild = br[0] + rnd(br[1] - br[0] + 1);
      if (LIVE) { // canlı maçta her sıfırlama gerçek bir santradır: maç başı, gol sonrası, ikinci yarı
        kickoff(c, kicker, cut); carryDist = 0; beat = null; bt = 0; flash = ''; q('.m2d-flash').hidden = true; q('.m2d-min').textContent = c.min + "'"; return;
      }
      // başlangıç: kısa pasla çıkışta kaleci/stoper, kontra ve kırmızı kart pozisyonunda geriden top kazanımı
      const startPool = plan.set === 'counter' ? live(att).filter(p => p.pos === 'ST' || p.pos === 'OS') : plan.style === 'kisa' ? live(att).filter(p => p.pos === 'KL' || p.pos === 'ST') : live(att).filter(p => p.pos === 'ST' || p.pos === 'BK' || p.pos === 'OS');
      const starter = pick(startPool.length ? startPool : live(att));
      const sa = { x: starter.base.x, y: starter.base.y }; // base zaten takımın kendi hücum çerçevesinde
      const startAt = { x: clamp(starter.pos === 'KL' ? 8 : plan.set === 'counter' ? 26 + rnd(10) : sa.x + 6, 6, 50), y: clamp(sa.y, 8, 60) };
      // herkes formasyonunda, top ilk oyuncuda
      ['h', 'a'].forEach(s => P[s].forEach(p => { if (p.off || p.leaving) return; const f = toField(s, shapeFor(p, s, startAt.x, startAt.y)); p.x = p.tx = f.x; p.y = p.ty = f.y; }));
      const f0 = toField(att, startAt); Object.assign(starter, { x: f0.x, y: f0.y, tx: f0.x, ty: f0.y });
      holder = starter; stopBall(); ball.x = f0.x + dir[att] * .9; ball.y = f0.y; ball.z = 0; ball.trail = []; carryDist = 0;
      beats = [{ k: 'hold', d: .26, txt: c.min + "' " + (plan.set === 'counter' ? T(`${tn(holder)} topu kaptı — kontra atak!`, `${tn(holder)} wins it back — counter-attack!`) : plan.style === 'kisa' ? T(`${tn(holder)} kısa pasla oyunu kuruyor`, `${tn(holder)} plays out from the back`) : T(`${tn(holder)} topla buluştu`, `${tn(holder)} picks up the ball`)) }];
      if (plan.set === 'counter') bubble(T('KONTRA!', 'COUNTER!'), f0, '#ff4d00');
      if (LIVE && c.kickoff) { beats[0].txt = c.min + "' " + T('Santra', 'Kick-off'); }
      beat = null; bt = 0; flash = ''; q('.m2d-flash').hidden = true;
      q('.m2d-min').textContent = c.min + "'"; q('.m2d-cnt').textContent = (ci + 1) + '/' + clips.length;
    }

    // canlı mod: önceki pozisyonun bittiği yerden devam — top kimdeyse ya da en yakındaki oyuncu alır
    function continueClip(c) {
      att = c.side; setState('PLAYING'); ball.trail = [];
      P.h.concat(P.a).forEach(p => { if (!p.leaving) p.run = null; });
      let shooter = c.sc ? find(att, c.sc) : null;
      if (!shooter) shooter = wpick(live(att).filter(p => p.pos !== 'KL'), p => SCW[p.pos] || .2);
      plan = { c, set: setFor(c, shooter), shooter, assister: c.as ? find(att, c.as) : null, out: c.out, stage: 'build', dec: 0, style: styleOf(att) };
      if (c.kind === 'red') { plan.fouler = find(def(), c.fouler) || nearest(def(), ball)[0]; plan.shooter = wpick(live(att).filter(p => p.pos === 'FV' || p.pos === 'KN'), p => has(p, 'SPEED_DRIBBLER') ? 3 : 1) || shooter; }
      const br = BUILD[plan.set === 'counter' ? 'kontra' : plan.style] || BUILD.dengeli; plan.maxBuild = br[0] + rnd(br[1] - br[0] + 1);
      applyMinute(c.min); P.h.concat(P.a).forEach(p => { p.wall = false; p.goal = null; p.dive = null; });
      // top oyun dışındaysa ya da hakem oyunu durdurduysa: taç / kale vuruşu / serbest vuruş sahada kullanılır
      const out = ball.x < 0 || ball.x > W || ball.y < 0 || ball.y > H;
      if (!pendingRestart && out) pendingRestart = (ball.x < 0 || ball.x > W) ? { kind: 'GOALKICK', side: (ball.x < 0) === (dir.h > 0) ? 'h' : 'a' } : { kind: 'THROWIN', side: att, spot: { x: clamp(ball.x, 1, W - 1), y: ball.y < 0 ? 0 : H } };
      if (pendingRestart && pendingRestart.kind === 'CORNER') { const r = pendingRestart; pendingRestart = null; beat = null; bt = 0; att = r.side; stopBall(); ball.x = clamp(ball.x, 0, W); ball.y = r.y; ball.golde = 0; return serbestDuran('CORNER', null); }
      if (pendingRestart) { const r = pendingRestart; pendingRestart = null; ball.golde = 0; carryDist = 0; beat = null; bt = 0; flash = ''; q('.m2d-flash').hidden = true; q('.m2d-min').textContent = c.min + "'"; return restart(c, r); }
      const foe = v3 && holder && holder.side !== att && !holder.leaving && !holder.off && holder.pos !== 'KL' ? holder : null; if (!(holder && holder.side === att && !holder.leaving)) holder = null;
      beats = [];
      if ((v3 || o.serbest) && c.kind === 'idle') { if (foe) holder = foe; if (holder) att = holder.side; FL = null; beats.push({ k: 'flow', d: 1e9 }); }
      else if (!holder && v3) {
        const won = p => c.min + "' " + T(`${tn(p)} topu kazandı`, `${tn(p)} wins the ball`), near = live(att).filter(p => p.pos !== 'KL' || dist(p, ball) < 8).sort((a, b) => dist(a, ball) - dist(b, ball)), nh = near[0];
        if (foe && dist(nh, ball) > 5) { // en yakın rakip uzakta: topu taşıyan hatalı pas verir, rakip araya girip alır
          holder = foe; const fw = dir[foe.side], to = near.slice(0, 5).sort((a, b) => (dist(a, ball) - (a.x - ball.x) * fw * .5) - (dist(b, ball) - (b.x - ball.x) * fw * .5))[0]; beats.push(Object.assign(passTo(to, AF(to), { noCut: true, loose: true, txt: won(to) }))); }
        else { holder = foe; beats.push({ k: 'win', by: nh, d: .1, txt: won(nh) }); }
      } else if (!holder) { const nh = live(att).filter(p => p.pos !== 'KL' || dist(p, ball) < 8).sort((a, b) => dist(a, ball) - dist(b, ball))[0]; beats.push(passTo(nh, AF(nh), { loose: true, txt: c.min + "' " + T(`${tn(nh)} topu kazandı`, `${tn(nh)} wins the ball`) })); }
      else beats.push({ k: 'hold', d: .18, txt: c.min + "' " + T(`${tn(holder)} topla`, `${tn(holder)} on the ball`) });
      if (plan.set === 'counter') bubble(T('KONTRA!', 'COUNTER!'), ball, '#ff4d00');
      carryDist = 0; beat = null; bt = 0; flash = ''; q('.m2d-flash').hidden = true; q('.m2d-min').textContent = c.min + "'";
    }
    /* --------- takım şekilleri: hücumda yayılma, savunmada ip gibi hareket eden çizgi --------- */
    // hücum eden takımın gözünden ofsayt çizgisi: sondan ikinci rakip, top ve orta sahadan en ileri olanı
    let onT = -1, onX = 80;
    function onsideX(side) { if (onT !== simClock) { onT = simClock; const xs = live(side === 'h' ? 'a' : 'h').map(q => toField(side, q).x).sort((a, b) => b - a); onX = Math.max(52.5, toField(side, ball).x, xs[1] == null ? 80 : xs[1]); } return onX; }
    // skor ve dakika: geride olan son bölümde öne çıkar, önde olan geriye yaslanır; yorgun takımın hatları açılır
    function niyet(side) { const f = side === 'h' ? score[0] - score[1] : score[1] - score[0], g = clamp((curMin - 65) / 20, 0, 1); return f < 0 ? 6 * g * Math.min(2, -f) / 1.5 : f > 0 ? -4 * g : 0; }
    const yorgun = side => { const P0 = live(side); return P0.length ? clamp((70 - P0.reduce((a, p) => a + p.stam, 0) / P0.length) / 40, 0, 1) : 0; };
    function shapeFor(p, side, bx, by) {
      const s = p.base;
      if (side === att) {
        const st = styleOf(side); let push = clamp((bx - (v3 ? 24 : 30)) * (v3 ? .64 : .6), 0, v3 ? 37 : 34) * (p.pos === 'KL' ? .3 : 1) + (v3 || o.serbest ? niyet(side) * (p.pos === 'KL' ? .2 : 1) : 0), x = s.x, y = s.y;
        if (st === 'kanat' && p.pos === 'BK') { push += 9; y = s.y < 34 ? Math.min(s.y, 5) : Math.max(s.y, 63); } // bekler çizgiye bindirir (overlap)
        if (st === 'kanat' && p.pos === 'KN') y = s.y < 34 ? Math.min(s.y, 9) : Math.max(s.y, 59);
        if (st === 'uzun' && p.pos === 'KN') push += 5; // kenarlar ikinci topa yakın durur
        x = clamp(x + push, 2, 100);
        if (st === 'kisa' && (p.pos === 'OS' || p.pos === 'KN' || p.pos === 'BK')) { if (Math.abs(by - y) < 30) y += (by - y) * .3; if (Math.abs(bx - x) < 30) x += (bx - x) * .22; } // kısa pas: top çevresinde üçgen kuracak yakın destek
        // takım talimatı: genişlik (dar/geniş) hücumda kanat oyuncularını içeri/dışarı taşır
        const tw = (tac[side] || {}).width; if (p.pos !== 'KL' && tw) y = 34 + (y - 34) * (tw === 'genis' ? 1.18 : tw === 'dar' ? .82 : 1);
        if (v3 && (p.pos === 'FV' || p.pos === 'KN')) x = Math.min(x, onsideX(side) - (p.pos === 'FV' ? .7 : 2.5)); // savunma çizgisinde bekler
        if (v3 && p.pos === 'OS') y += (by - y) * .2; // orta saha topun olduğu tarafa kayar
        return { x: clamp(x, 2, 100), y: clamp(y, 3, 65) };
      }
      const tc = tac[side] || {}, lsh = (tc.line === 'yuksek' ? 7 : tc.line === 'derin' ? -6 : 0) + (v3 || o.serbest ? niyet(side) : 0), acil = v3 || o.serbest ? 1 + yorgun(side) * .18 : 1, wsq = tc.width === 'dar' ? .4 : tc.width === 'genis' ? .12 : .25;
      const own = W - bx, oy = H - by, line = clamp(own - 18 + lsh, 5, 46); // savunma çizgisi: topun 18 m gerisi
      const off = { KL: 0, ST: 0, BK: 1, OS: p.base.x < 26 ? 9 : 16, KN: v3 ? (own < 66 ? 14 : 20) : 24, FV: v3 ? (own < 66 ? 29 : 33) : 33 }[p.pos] || 14, pull = { ST: .28, BK: .28, OS: .38, KN: .22, FV: .2 }[p.pos] || .25;
      if (p.pos === 'KL') return { x: s.x, y: s.y };
      return { x: clamp(line + off * acil, 4, 74), y: clamp(lerp(lerp(s.y, 34, wsq), oy, pull), 3, 65) };
    }
    // Pres ve kademe: yalnızca en yakın 1 savunmacı baskı yapar, ikinci adam kademede durur
    function defenseUpdate() {
      const d = def(), outfield = live(d).filter(p => p.pos !== 'KL'), ord = outfield.slice().sort((a, b) => dist(a, ball) - dist(b, ball));
      const goalSide = dir[att], high = !!pressHigh[d] || !!(FL && FL.kayip != null && FL.t - FL.kayip < 3.2 && AF(ball).x < 45); // top kaybından sonra kısa süreli karşı pres
      // baskıcı değişimi histerezisli: yeni aday belirgin biçimde yakın değilse mevcut baskıcı devam eder (üşüşme ve titreme olmaz)
      let presser = ord[0]; const cur = pressing[d];
      if (cur && cur !== presser && !cur.off && !cur.leaving && presser && dist(cur, ball) < dist(presser, ball) + 3.5) presser = cur;
      pressing[d] = presser || null;
      const rest = ord.filter(p => p !== presser), cover = rest[0];
      if (state === 'PLAYING') {
        if (presser) { const go = beat && beat.by === presser && (beat.k === 'lose' || beat.k === 'win'); presser.tx = ball.x + (go ? 0 : goalSide * (v3 ? 1.5 : 2.3)); presser.ty = ball.y; presser.sp = go ? 8.2 : 7.4; }
        if (cover) {
          if (high && dist(cover, ball) < 16) { cover.tx = ball.x + goalSide * 3.6; cover.ty = ball.y + (cover.y < ball.y ? -3.8 : 3.8); cover.sp = 7.1; } // yüksek pres: 2. oyuncu destek baskısı yapar
          else { cover.tx = lerp(ball.x + goalSide * 8, cover.tx, .4); cover.ty = lerp(ball.y, 34, .35); cover.sp = 6.8; } // kademe
        }
        // diğerleri topa koşmaz: bölgesini korur, yalnızca en yakın pas kanalına doğru hafifçe kayar
        const targets = live(att).filter(p => p !== holder && p.pos !== 'KL');
        rest.slice(1).forEach(m => { if (m.pos === 'ST') return; const t = targets.slice().sort((a, b) => dist(a, m) - dist(b, m))[0]; if (t && dist(t, m) < 12) { m.tx = lerp(m.tx, lerp(ball.x, t.x, .72), .3); m.ty = lerp(m.ty, lerp(ball.y, t.y, .72), .3); } });
      }
      // bölge 3'te ve orta ihtimalinde stoperler ceza sahasındaki hücumculara yapışır
      const bA = AF(ball);
      if (bA.x > 76 && state === 'PLAYING') {
        const box = live(att).filter(p => { const a = AF(p); return a.x > 86 && a.y > 18 && a.y < 50; });
        live(d).filter(p => p.pos === 'ST' || p.pos === 'BK').forEach(m => { if (m === presser) return; const t = box.sort((a, b) => dist(a, m) - dist(b, m))[0]; if (t && dist(t, m) < 14) { m.tx = t.x + goalSide * (v3 ? 1.2 : 2.2); m.ty = t.y + (m.y < t.y ? -1 : 1) * (v3 ? .9 : 2.2); m.sp = 7.2; } });
      }
      return { presser, cover };
    }
    // destek koşuları: top sahibine en yakın 2 takım arkadaşı boş alana açılır (üçgen)
    function supportRuns(ex) {
      if (!holder) return;
      const h = AF(holder), mates = live(att).filter(p => p !== holder && p.pos !== 'KL' && !(ex || []).includes(p) && !p.run).sort((a, b) => dist(a, holder) - dist(b, holder)).slice(0, 2);
      mates.forEach((m, i) => {
        const side = h.y < 34 ? 1 : -1, cand = [{ x: h.x + 9, y: h.y + side * 10 }, { x: h.x + 4, y: h.y - side * 12 }, { x: h.x - 6, y: h.y + side * 13 }, { x: h.x + 14, y: h.y }];
        const best = cand.map(c => ({ c: { x: clamp(c.x, 4, 100), y: clamp(c.y, 4, 64) } })).map(o => Object.assign(o, { s: Math.min(...live(def()).map(d => dist(AF(d), o.c))) })).sort((a, b) => b.s - a.s)[i] || { c: cand[0] };
        const f = toField(att, best.c); m.run = { x: f.x, y: f.y, sp: JOG + 1 };
      });
      // Hızlı hücumcular (Pace >= 80 veya SPEED_DRIBBLER) savunma arkasına derin koşu atar:
      const lineX = (() => { const ds = live(def()).filter(d => d.pos !== 'KL').map(d => AF(d).x); return ds.length ? Math.max(...ds) : 80; })();
      const sprinter = live(att).filter(p => p !== holder && (p.pos === 'FV' || p.pos === 'KN') && (getAttrs(p).pace >= 80 || has(p, 'SPEED_DRIBBLER'))).sort((a, b) => getAttrs(b).pace - getAttrs(a).pace)[0];
      if (sprinter && h.x > 38 && h.x < 78 && lineX < 92) {
        const runTarget = toField(att, { x: clamp(lineX + 5.5, 58, 96), y: clamp(AF(sprinter).y + (AF(sprinter).y < 34 ? 4 : -4), 8, 60) });
        sprinter.run = { x: runTarget.x, y: runTarget.y, sp: Math.min(10, runSp(sprinter) * 1.05) };
      }
    }

    /* --------- karar mekanizması: decidePlayerAction() --------- */
    /* The engine must assess pass corridors and receiver arrival times together.
       FIFA/FM-inspired principles only — no proprietary engine code or assets. */
    const passQuality = (from, target) => {
      if (!from || !target || target === from || target.off || target.leaving) return -1e6;
      const distance = dist(from, target), forward = (target.x - from.x) * dir[att];
      if (distance < 2 || distance > 50) return -1e5;
      const rivals = live(def());
      const closest = rivals.reduce((v, p) => Math.min(v, dist(p, target)), 99);
      const dx = target.x - from.x, dy = target.y - from.y, d2 = dx * dx + dy * dy || 1;
      const risk = rivals.reduce((risk, p) => {
        const u = clamp(((p.x - from.x) * dx + (p.y - from.y) * dy) / d2, 0, 1);
        const gap = Math.hypot(p.x - (from.x + u * dx), p.y - (from.y + u * dy));
        return risk + (u > .08 && u < .92 && gap < 3 ? (3 - gap) * 4.5 : 0);
      }, 0);
      return Math.min(15, forward) * .22 + Math.min(8, closest) * .5 - distance * .08
        - (distance > 30 ? (distance - 30) * .42 : 0) - risk;
    };
    const choosePass = (from, choices) =>
      choices.filter(p => p && p !== from && !p.off).sort((a, b) => passQuality(from, b) - passQuality(from, a))[0] || null;
    const passTo = (to, at, o2) => Object.assign({ k: 'pass', to, at }, o2 || {});
    const towards = (p, at, m) => { const a = AF(p), dx = at.x - a.x, dy = at.y - a.y, L = Math.hypot(dx, dy) || 1, k = Math.min(1, m / L); return { x: a.x + dx * k, y: a.y + dy * k }; };
    function decidePlayerAction() {
      plan.dec++;
      const a = AF(ball), z = zoneOf(a.x), mates = live(att).filter(p => p !== holder), pressed = isUnderPressure(holder);
      if (plan.stage === 'build' && (z === 3 || plan.dec > plan.maxBuild + (v3 && plan.set !== 'counter' ? (plan.set === 'idle' ? 5 : a.x < 60 ? 4 : 0) : 0))) plan.stage = 'final';
      if ((v3 || o.serbest) && LIVE && plan.set === 'idle' && state === 'PLAYING') { plan.stage = 'build'; FL = null; return [{ k: 'flow', d: 1e9 }]; }
      if (plan.stage === 'final') return finalPhase();
      // 1. BÖLGE — geriden oyun kurma: topla depar yok, kısa pas / bek / stoper / kaleci
      if (z === 1) {
        const longOk = (plan.style === 'uzun' || has(holder, 'PLAYMAKER')) && !pressed;
        if (longOk) { const tgt = wpick(mates.filter(p => p.pos === 'FV' || p.pos === 'KN'), p => has(p, 'AERIAL_THREAT') ? 3 : 1); if (tgt) return [passTo(tgt, { x: clamp(AF(tgt).x + 6, 55, 84), y: AF(tgt).y }, { lob: true, txt: T(`${tn(holder)} uzun diyagonal topu gönderdi`, `${tn(holder)} sends a long diagonal`) })]; }
        if (pressed) { const back = mates.filter(p => (p.pos === 'KL' || p.pos === 'ST') && laneOpen(holder, p)).sort((x, y) => dist(x, holder) - dist(y, holder))[0]; if (back) return [passTo(back, AF(back), { txt: T(`${tn(holder)} baskı altında, geri döndü`, `${tn(holder)} under pressure, plays it back`) })]; }
        const opts = mates.filter(p => (p.pos === 'OS' || p.pos === 'BK' || p.pos === 'ST') && laneOpen(holder, p) && AF(p).x > a.x - 8);
        const t = choosePass(holder, opts.length ? opts : mates.filter(p => p.pos !== 'KL'));
        return t ? [passTo(t, AF(t), { txt: T(`${tn(holder)} → ${tn(t)}`, `${tn(holder)} finds ${tn(t)}`) })] : [{ k: 'hold', d: .4 }];
      }
      // 2. BÖLGE — oyunun yönünü değiştirme, ver-kaç, ters top, çalım ve derin ara pas
      const hAttr = getAttrs(holder), nearestDef = nearest(def(), holder)[0], defDist = nearestDef ? dist(nearestDef, holder) : 99;
      if (nearestDef && defDist < 5.5 && (has(holder, 'SPEED_DRIBBLER') || hAttr.dribbling >= 78) && RND() < 0.55) {
        const dAttr = getAttrs(nearestDef);
        const atkRoll = hAttr.dribbling * 0.65 + hAttr.pace * 0.35 + (RND() * 14 - 7);
        const defRoll = dAttr.defending * 0.65 + dAttr.pace * 0.35 + (RND() * 14 - 7);
        if (atkRoll >= defRoll - 4) {
          nearestDef.stunUntil = clk() + 950; nearestDef.run = null;
          const burstAt = { x: clamp(a.x + 10, 35, 90), y: clamp(a.y + (AF(nearestDef).y >= a.y ? -5 : 5), 6, 62) };
          bubble(T('ÇALIM!', 'SKILL!'), holder, '#ff4d00');
          return [{ k: 'carry', to: holder, at: burstAt, txt: T(`⚡ ${tn(holder)} şık bir çalımla ${tn(nearestDef)}'i geçti!`, `⚡ ${tn(holder)} beats ${tn(nearestDef)} with a quick dribble!`) }];
        }
      }
      const deepRunner = mates.find(p => (p.pos === 'FV' || p.pos === 'KN') && (getAttrs(p).pace >= 80 || has(p, 'SPEED_DRIBBLER')) && AF(p).x > a.x + 8 && AF(p).x < 90 && laneOpen(holder, p));
      if (deepRunner && (hAttr.passing >= 76 || has(holder, 'PLAYMAKER') || plan.style === 'arapas') && RND() < 0.45) {
        const leadSpot = { x: clamp(AF(deepRunner).x + 9, 55, 92), y: clamp(AF(deepRunner).y, 10, 58) };
        return [passTo(deepRunner, leadSpot, { through: true, txt: T(`🧠 ${tn(holder)} savunma arkasına koşan ${tn(deepRunner)}'in önüne bıraktı!`, `🧠 ${tn(holder)} threads a through ball for ${tn(deepRunner)}!`) })];
      }
      const crowd = live(def()).filter(d => dist(d, holder) < 9).length;
      const near = mates.filter(p => p.pos !== 'KL' && (a.x < 55 || AF(p).x > a.x - 5) && dist(p, holder) < 16 && laneOpen(holder, p)).sort((x, y) => dist(x, holder) - dist(y, holder))[0];
      // hücum planı: kanatlardan orta → oyunu çizgiye aç; uzun top → pivota şişir, kenarlar ikinci topa koşsun
      if (plan.style === 'kanat' && RND() < .6) {
        const wide = mates.filter(p => (p.pos === 'KN' || p.pos === 'BK') && AF(p).x > a.x - 4 && laneOpen(holder, p)).sort((x, y) => AF(y).x - AF(x).x)[0];
        if (wide) return [passTo(wide, { x: clamp(AF(wide).x + 4, 30, 92), y: AF(wide).y }, { txt: T(`${tn(holder)} oyunu kanada açtı: ${tn(wide)}`, `${tn(holder)} spreads it wide to ${tn(wide)}`) })];
      }
      if (plan.style === 'uzun' && !pressed && a.x < 60 && RND() < .55) {
        const tg = mates.filter(p => p.pos === 'FV').sort((x, y) => has(y, 'AERIAL_THREAT') - has(x, 'AERIAL_THREAT'))[0];
        if (tg) { const at = { x: clamp(AF(tg).x + 4, 62, 86), y: clamp(AF(tg).y, 22, 46) }, wings = mates.filter(p => p.pos === 'KN' || p.pos === 'OS').sort((x, y) => dist(x, tg) - dist(y, tg)).slice(0, 2);
          return [passTo(tg, at, { lob: true, txt: T(`${tn(holder)} uzun topu pivot ${tn(tg)}'e şişirdi`, `${tn(holder)} goes long to target man ${tn(tg)}`) }),
            { k: 'hold', d: .65, hold: true, runs: wings.map((w, i) => ({ p: w, at: { x: at.x - 7, y: clamp(at.y + (i ? 9 : -9), 6, 62) }, sp: runSp(w) })), txt: T(`${tn(tg)} stoperle mücadele ediyor, kenarlar ikinci topa koşuyor`, `${tn(tg)} battles the centre-back; runners chase the second ball`) }];
        }
      }
      if ((crowd >= 2 || (plan.style === 'kisa' && RND() < .5)) && near && plan.dec < plan.maxBuild + 2) {
        // Ver-kaç (one-two): pas ver, hemen ileri koş, top boşlukta seni bulsun
        const runTo = { x: clamp(a.x + 13, 40, 88), y: clamp(a.y + (a.y < 34 ? 3 : -3), 6, 62) }, me = holder;
        return [passTo(near, AF(near), { txt: T(`${tn(holder)} ile ${tn(near)} arasında duvar pas…`, `${tn(holder)} plays a one-two with ${tn(near)}…`), runs: [{ p: me, at: runTo, sp: runSp(me) }] }), { k: 'call', fn: () => [passTo(me, runTo, { through: true, txt: T(`…ve top geri ${trs(tn(me), 'loc')}!`, `…and it comes back to ${tn(me)}!`) })] }];
      }
      const central = a.y > 22 && a.y < 46, centerClosed = live(def()).filter(d => { const b = AF(d); return b.x > a.x && b.x < a.x + 18 && b.y > 22 && b.y < 46; }).length >= 3;
      if (central && centerClosed) {
        const far = mates.filter(p => (p.pos === 'BK' || p.pos === 'KN') && Math.abs(AF(p).y - a.y) > 18 && (a.x < 55 || AF(p).x > a.x - 10)).sort((x, y) => AF(y).x - AF(x).x)[0];
        if (far) return [passTo(far, { x: clamp(AF(far).x + 5, 45, 80), y: AF(far).y < 34 ? 7 : 61 }, { lob: true, txt: T(`Merkez kapalı: ${tn(holder)} oyunu ${tn(far)}'a çevirdi`, `Centre blocked: ${tn(holder)} switches play to ${tn(far)}`) })];
      }
      if (!pressed && carryDist < 8 && RND() < .35) return [{ k: 'carry', to: holder, at: towards(holder, { x: a.x + 8, y: a.y }, 7), txt: T(`${tn(holder)} topu taşıyor`, `${tn(holder)} drives forward`) }];
      const fwd = mates.filter(p => p.pos !== 'KL' && AF(p).x > a.x - 2 && laneOpen(holder, p));
      if (!fwd.length && a.x > 55) { // önü kapalı: geri dönmek yerine topu ileri taşır ya da yakın destek bekler
        if (!pressed) return [{ k: 'carry', to: holder, at: { x: clamp(a.x + 8, 4, 92), y: clamp(a.y + (34 - a.y) * .15, 6, 62) }, txt: T(`${tn(holder)} ileri sürüyor`, `${tn(holder)} drives forward`) }];
        const sup = choosePass(holder, mates.filter(p => p.pos !== 'KL' && AF(p).x > a.x - 7)); return sup ? [passTo(sup, AF(sup), { txt: T(`${tn(holder)} → ${tn(sup)}`, `${tn(holder)} finds ${tn(sup)}`) })] : [{ k: 'hold', d: .4 }];
      }
      const t = choosePass(holder, fwd.length ? fwd : mates.filter(p => p.pos !== 'KL'));
      return t ? [passTo(t, AF(t), { txt: T(`${tn(holder)} → ${tn(t)}`, `${tn(holder)} finds ${tn(t)}`) })] : [{ k: 'hold', d: .4 }];
    }

    /* --------- 3. BÖLGE — hücum setleri (evaluateAttackOptions) --------- */
    function wideMan() { const pref = plan.assister && (plan.assister.pos === 'KN' || plan.assister.pos === 'BK') ? plan.assister : null; return pref || wpick(live(att).filter(p => p.pos === 'KN' && p !== plan.shooter), p => has(p, 'SPEED_DRIBBLER') ? 2 : 1) || live(att).find(p => p.pos === 'BK'); }
    function moveIntoPosition(p, target, text) {
      // Every scripted advance must be visible in successive <=11m movements.
      // The player may run into space, but never appear inside the box instantaneously.
      const origin = AF(p), dx = target.x - origin.x, dy = target.y - origin.y;
      const length = Math.hypot(dx, dy);
      if (length < 2.5) return [];
      const n = Math.ceil(length / 10.5), steps = [];
      for (let i = 1; i <= n; i++) {
        steps.push({ k: 'carry', to: p, at: {
          x: clamp(origin.x + dx * i / n, 3, 102),
          y: clamp(origin.y + dy * i / n, 3, 65)
        }, txt: i === 1 ? text : '' });
      }
      return steps;
    }
    /* İleri bölgeye taşınmış atak geriye dönmez. Hücum planı sabit noktalar yerine topun gerçek yerinden bitirilir:
       top golcüdeyse kaleye gider; başkasındaysa golcü ceza sahasına koşar, top ona ara pas, orta ya da çizgiden çıkarma olarak gelir. */
    const holdFor = (p, at) => clamp(Math.ceil(dist(p, toField(att, at)) / 8.6), 1, 5);
    // son pas: golcü topun belirgin gerisindeyse pas bekletilir, kaleden uzaklaşan pas atılmaz
    function yetisince(S, yap) { let n = 0; const f = () => AF(S).x < Math.min(83, AF(ball).x - 6) && n++ < 7 ? [{ k: 'hold', d: .4, hold: true, runs: [{ p: S, at: { x: clamp(AF(ball).x + 1, 84, 92), y: clamp(AF(S).y, 24, 44) }, sp: runSp(S) }] }, { k: 'call', fn: f }] : yap(); return { k: 'call', fn: f }; }
    function directFinish(set, shot) {
      const S = plan.shooter, h = holder, a = AF(ball), L = [], wide = Math.abs(a.y - 34) > 13, up = a.y < 34 ? 1 : -1;
      if (h === S) {
        const at = { x: clamp(Math.max(a.x + 5, wide ? 88 : 90), 84, 94), y: clamp(a.y + (34 - a.y) * (wide ? .55 : .5), 22, 46) };
        if (a.x < 91 || wide) L.push(...moveIntoPosition(S, at, T(`${tn(S)} kaleye gidiyor!`, `${tn(S)} heads for goal!`)));
        L.push(shot(wide ? { curve: true, far: true, txt: T(`${tn(S)} dar açıdan vuruyor!`, `${tn(S)} shoots from an angle!`) } : { oneOnOne: true })); return L;
      }
      const cross = wide && (set === 'cross' || (has(S, 'AERIAL_THREAT') && set !== 'through')), bx = clamp(a.x + 8, 88, 97);
      const spot = wide ? { x: clamp(bx - (cross ? 3 : 5), 86, 92), y: cross ? 34 + up * 5 : 34 - up * 3 } : { x: clamp(a.x + 7, 86, 94), y: clamp(a.y + (AF(S).y < a.y ? -8 : 8), 24, 44) };
      const pre = wide ? spot : { x: clamp(Math.min(spot.x - 4, Math.max(a.x, onsideX(att) - .8)), 70, 92), y: spot.y }, n = holdFor(S, pre), mate = live(att).filter(p => p !== h && p !== S && (p.pos === 'KN' || p.pos === 'OS')).sort((x, y) => AF(y).x - AF(x).x)[0];
      const runs = [{ p: S, at: pre, sp: runSp(S) }].concat(mate ? [{ p: mate, at: { x: clamp(a.x - 3, 76, 88), y: clamp(34 + up * 9, 20, 48) }, sp: runSp(mate) }] : []);
      if (wide && a.x < 91) L.push(...moveIntoPosition(h, { x: bx, y: clamp(a.y, 6, 62) }, T(`${tn(h)} çizgiye iniyor`, `${tn(h)} gets to the byline`)).map((b, i) => i ? b : Object.assign(b, { runs })));
      for (let i = L.length; i < n; i++) L.push({ k: 'hold', d: 1.1, hold: true, runs, txt: i ? '' : T(`${tn(S)} ceza sahasına koşuyor`, `${tn(S)} makes a run into the box`) });
      if (!L.length) L.push({ k: 'hold', d: .3, runs });
      L.push(yetisince(S, () => [cross ? passTo(S, null, { lob: true, cross: true, follow: true, txt: T(`${tn(h)} ortaladı…`, `${tn(h)} crosses…`) }) : wide ? passTo(S, null, { follow: true, txt: T(`${tn(h)} çizgiden içeri çıkardı!`, `${tn(h)} pulls it back!`) }) : passTo(S, spot, { through: true, txt: T(`${tn(h)} ${tn(S)}'i kaleciyle karşı karşıya bıraktı!`, `${tn(h)} plays ${tn(S)} in on goal!`) }), shot(cross ? { header: true } : wide ? { power: true } : { oneOnOne: true })])); return L;
    }
    function getTo(p, at, txt) {
      if (!p || p.off || p.leaving) return [];
      if (AF(ball).x > 62) at = { x: clamp(Math.max(at.x, Math.min(AF(p).x, 94)), 3, 96), y: at.y }; // ileri bölgede geriye top sürülmez
      const first = p !== holder ? [passTo(p, AF(p), { txt })] : [];
      return first.concat(moveIntoPosition(p, at, p === holder ? txt : ''));
    }
    function finalPhase() {
      const S = plan.shooter, set = plan.set; let out = plan.out; plan.stage = 'done';
      if (set === 'idle') { // atak söner: en yakın savunmacı topu kapar (canlı modda top kaybı)
        if (LIVE && holder) { // top kaybı her zaman aynı olmaz: taç, aut, ofsayt, faul, kesilen orta
          const bA = AF(ball), r = RND(); let alt = null;
          // 3D: top durduk yere taca gitmez. Taç yalnız çizgi kenarındaki ikili mücadeleden, aut yalnız ileri bölgede uzun kaçan ara pastan çıkar
          if (v3) {
            const edge = Math.min(bA.y, 68 - bA.y) < 17, d0 = nearest(def(), ball)[0];
            if (bA.x > 58 && r < (plan.style === 'kanat' ? .34 : .16)) alt = idleCross();
            else if (edge && d0 && dist(d0, ball) < 9 && r < .42) alt = tackleOut(d0);
            else if (r < .22 && bA.x > 66) alt = strayOut('GOALKICK');
            else if (r < .26 && bA.x > 46) alt = offsideMove();
            else if (r < .33 && bA.x > 28 && bA.x < 82 && d0 && dist(d0, ball) < 6) alt = idleFoul();
          } else if (plan.style === 'kanat' && bA.x > 50 && r < .34) alt = idleCross();
          else if (r < .2) alt = strayOut('THROWIN');
          else if (r < .31 && bA.x > 48) alt = strayOut('GOALKICK');
          else if (r < .41 && bA.x > 42) alt = offsideMove();
          else if (r < .5 && bA.x > 28 && bA.x < 82) alt = idleFoul();
          if (alt) return alt;
        }
        const d = nearest(def(), ball)[0];
        return [{ k: 'lose', d: .8, by: d, txt: d ? T(`${tn(d)} araya girdi, top el değiştirdi`, `${tn(d)} steps in and wins it`) : '' }];
      }
      const gy = out === 'miss' ? (RND() < .5 ? GY0 - 1.5 - RND() * 3 : GY1 + 1.5 + RND() * 3) : out === 'post' ? (RND() < .5 ? GY0 : GY1) : GY0 + .8 + RND() * 5.7;
      const shot = (o2) => Object.assign({ k: 'shot', out, gy, txt: T(`${tn(S)} vuruyor…`, `${tn(S)} shoots…`) }, o2 || {});
      const L = [];
      if (out === 'offside') { const off = offsideMove(); if (off) return off; out = plan.out = 'block'; if (plan.c) plan.c.actualOut = 'block'; } // ofsayt kurulamadıysa metin de 'blok' yazar
      const bx0 = AF(ball).x, behind = p => !p || (p !== holder && AF(p).x < bx0 - 6);
      if (holder && holder.pos !== 'KL' && set !== 'red' && set !== 'fk' && set !== 'pen' && set !== 'corner' && (bx0 > 76 || (bx0 > 60 && (set === 'overlap' || set === 'cross' ? behind(wideMan()) : behind(S) && holder !== plan.assister)))) return directFinish(set, shot);
      if (set === 'overlap' || set === 'cross') {
        const Wm = wideMan() || plan.assister || S, flank = AF(Wm).y < 34 ? 6 : 62, fb = live(att).find(p => p.pos === 'BK' && Math.abs(AF(p).y - flank) < 26 && p !== Wm);
        L.push(...getTo(Wm, { x: 76 + rnd(6), y: flank }, T(`Top kanatta ${trs(tn(Wm), 'loc')}`, `It's out wide to ${tn(Wm)}`)));
        const runs = [{ p: S, at: { x: 92 + rnd(3), y: set === 'cross' ? (flank < 34 ? 40 : 28) : 34 + (RND() - .5) * 6 }, sp: runSp(S) }];
        if (fb) runs.push({ p: fb, at: { x: 95, y: flank < 34 ? 3 : 65 }, sp: runSp(fb) });
        const farW = live(att).find(p => p.pos === 'KN' && p !== Wm && p !== S); // ters kanat arka direğe koşar
        if (farW) runs.push({ p: farW, at: { x: 94, y: flank < 34 ? 45 : 23 }, sp: runSp(farW) });
        if (v3) live(att).filter(p => p.pos === 'OS' && p !== Wm && p !== S).slice(0, 2).forEach((m, i) => runs.push({ p: m, at: i ? { x: 78, y: flank < 34 ? 26 : 42 } : { x: 87, y: flank < 34 ? 31 : 37 }, sp: runSp(m) }));
        L.push({ k: 'hold', d: 3.4, runs, txt: fb ? T(`${tn(fb)} bindirmeye çıkıyor!`, `${tn(fb)} overlaps!`) : '' });
        let crosser = Wm;
        if (fb && !has(Wm, 'SPEED_DRIBBLER') && RND() < .6) { L.push({ k: 'call', fn: () => { // bek henüz topun önüne geçmediyse beklemek yerine kanat kendisi çizgiye iner
          if (AF(fb).x > AF(ball).x - 3) { crosser = fb; return [passTo(fb, { x: 95, y: flank < 34 ? 3 : 65 }, { through: true, txt: T(`${tn(Wm)} bindiren ${tn(fb)}'i gördü`, `${tn(Wm)} releases the overlapping ${tn(fb)}`) })]; }
          return [{ k: 'carry', to: Wm, at: { x: 96, y: flank < 34 ? 4 : 64 }, txt: T(`${tn(Wm)} çizgiye iniyor`, `${tn(Wm)} gets to the byline`) }]; } }); }
        else L.push({ k: 'carry', to: Wm, at: { x: 96, y: flank < 34 ? 4 : 64 }, txt: T(`${tn(Wm)} çizgiye iniyor`, `${tn(Wm)} gets to the byline`) });
        if (set === 'cross' || has(S, 'AERIAL_THREAT')) { L.push({ k: 'call', fn: () => [passTo(S, null, { lob: true, cross: true, follow: true, txt: T(`${tn(crosser)} arka direğe ortaladı…`, `${tn(crosser)} crosses to the back post…`) }), shot({ header: true, txt: T(`${tn(S)} kafayı vurdu!`, `${tn(S)} rises for the header!`) })] }); }
        else L.push(yetisince(S, () => [passTo(S, null, { follow: true, txt: T(`${tn(crosser)} geri çıkardı (cutback)!`, `${tn(crosser)} pulls it back!`) }), shot({ power: true })]));
        return L;
      }
      if (set === 'through' || set === 'counter') {
        let pm = (plan.assister && plan.assister.pos === 'OS' ? plan.assister : null) || live(att).filter(p => p.pos === 'OS' && p !== S).sort((a, b) => (has(b, 'PLAYMAKER') - has(a, 'PLAYMAKER')) || b.r - a.r)[0] || plan.assister;
        if (holder && holder !== S && holder.pos !== 'KL' && bx0 > 58 && behind(pm)) pm = holder;
        if (holder === S && bx0 > 60 && behind(pm)) return directFinish(set, shot);
        if (pm && pm !== S) L.push(...getTo(pm, { x: set === 'counter' ? 58 : 66 + rnd(6), y: 30 + rnd(10) }, T(`${tn(pm)} topu ayağına aldı, kafasını kaldırdı`, `${tn(pm)} takes it, head up`)));
        const lineX = (() => { const ds = live(def()).filter(p => p.pos === 'ST' || p.pos === 'BK').map(p => AF(p).x); return ds.length ? Math.max(...ds) : 88; })();
        const spot = { x: clamp(Math.max(lineX + 6, 86), 84, 93), y: 30 + rnd(8) };
        L.push({ k: 'hold', d: .35, runs: [{ p: S, at: towards(S, spot, 4), sp: runSp(S) }], txt: T(`${tn(S)} stoperlerin arasına çapraz koşuya başladı`, `${tn(S)} darts between the centre-backs`) });
        L.push({ k: 'call', fn: () => { if (has(pm, 'PLAYMAKER')) bubble(T(`${trs(tn(pm), 'abl')} kilit pas!`, `Killer ball from ${tn(pm)}!`), holder, '#0b3d91'); return [passTo(S, spot, { through: true, txt: T(`Savunma arkasına ara pas — ${tn(S)} kaleciyle karşı karşıya!`, `Through ball — ${tn(S)} is one-on-one!`) }), shot({ oneOnOne: true })]; } });
        return L;
      }
      if (set === 'target') {
        const tg = live(att).filter(p => p.pos === 'FV' && p !== S).sort((a, b) => has(b, 'AERIAL_THREAT') - has(a, 'AERIAL_THREAT'))[0] || plan.assister || live(att).find(p => p.pos === 'KN' && p !== S);
        if (tg && tg !== S) {
          const tAt = { x: 80 + rnd(4), y: 30 + rnd(8) };
          L.push(...getTo(tg, tAt, T(`Uzun top pivot ${tn(tg)}'e`, `Long ball up to ${tn(tg)}`)).map(b => Object.assign(b, { lob: plan.style === 'uzun' || dist(AF(holder), tAt) > 28 })));
          const second = live(att).filter(p => p.pos === 'KN' && p !== S && p !== tg).slice(0, 2).map((w, i) => ({ p: w, at: { x: 74, y: clamp(tAt.y + (i ? 13 : -13), 6, 62) }, sp: runSp(w) }));
          L.push({ k: 'hold', d: .9, hold: true, runs: [{ p: S, at: { x: 80 + rnd(3), y: tAt.y + (RND() < .5 ? -7 : 7) }, sp: runSp(S) }].concat(second), txt: T(`${tn(tg)} stoperi sırtına aldı, topu saklıyor`, `${tn(tg)} holds it up with his back to goal`) });
          L.push(yetisince(S, () => [passTo(S, null, { follow: true, txt: T(`${tn(tg)} tek pasla ${tn(S)}'e indirdi`, `${tn(tg)} lays it off to ${tn(S)}`) }), shot({ power: true })]));
          return L;
        }
      }
      if (set === 'cutin' || set === 'target') {
        const flank = AF(S).y < 34 ? 8 : 60;
        L.push(...getTo(S, { x: 78 + rnd(5), y: flank }, T(`${tn(S)} sağ çaprazda topla buluştu`, `${tn(S)} picks it up out wide`)));
        L.push({ k: 'carry', to: S, at: { x: 85, y: flank < 34 ? 24 : 44 }, txt: T(`${tn(S)} içeri kat ediyor…`, `${tn(S)} cuts inside…`) });
        L.push(shot({ curve: true, far: true, txt: T(`${tn(S)} uzak köşeye plase!`, `${tn(S)} curls it towards the far corner!`) }));
        return L;
      }
      if (set === 'corner') {
        const sh = holder && holder.pos !== 'KL' && bx0 > 68 ? holder : wpick(live(att).filter(p => p.pos === 'FV' || p.pos === 'KN' || p.pos === 'OS'), p => SCW[p.pos] || 1);
        L.push(...getTo(sh, { x: 84, y: 30 + rnd(8) }, T(`${tn(sh)} ceza sahası önünde`, `${tn(sh)} on the edge of the box`)));
        L.push({ k: 'shot', shooter: sh, out: 'corner', gy: RND() < .5 ? GY0 + 1 : GY1 - 1, txt: T(`${trs(tn(sh), 'gen')} şutu savunmadan sekti…`, `${tn(sh)}'s shot is deflected…`) });
        return L;
      }
      if (set === 'fk' || set === 'pen' || set === 'red') {
        const victim = set === 'red' ? S : holder && holder.pos !== 'KL' && bx0 > 66 ? holder : (live(att).filter(p => p.pos === 'KN' || p.pos === 'FV' || p.pos === 'OS').sort((a, b) => has(b, 'SPEED_DRIBBLER') - has(a, 'SPEED_DRIBBLER'))[0] || S);
        const inBox = set === 'pen' || (set === 'red' && RND() < .35);
        const at = inBox ? { x: 91 + rnd(3), y: 28 + rnd(12) } : { x: 79 + rnd(4), y: 24 + rnd(20) };
        if (set === 'red') { const pm = live(att).find(p => p.pos === 'OS'); if (pm && !(bx0 > 60 && behind(pm))) L.push(...getTo(pm, { x: 62, y: 34 })); L.push(passTo(victim, towards(victim, at, 30), { through: true, txt: T(`${tn(victim)} savunma arkasına sarktı, kaleye gidiyor!`, `${tn(victim)} breaks clear and heads for goal!`) })); }
        else {
          L.push(...getTo(victim, { x: at.x - 9, y: at.y }, T(`${tn(victim)} topla ceza sahasına yaklaşıyor`, `${tn(victim)} approaches the box`)));
          // A scripted box challenge must actually get into the box before the whistle.
          // Dribble in 12m pieces; no instantaneous movement from midfield to the spot.
          if (set === 'pen') {
            for (let k = 0; k < 4; k++) L.push({ k: 'carry', to: victim, at,
              txt: k === 0 ? T(`${tn(victim)} ceza sahasına yöneliyor`, `${tn(victim)} drives towards the box`) : '' });
          } else L.push({ k: 'carry', to: victim, at, txt: T(`${tn(victim)} çalıma gidiyor…`, `${tn(victim)} takes on his man…`) });
        }
        L.push({ k: 'foul', victim, fouler: plan.fouler || null, card: set === 'red' ? 'R' : (RND() < .55 ? 'Y' : null), dogso: set === 'red' && plan.c.dogso, next: inBox ? 'PENALTY' : 'FREEKICK' });
        return L;
      }
      // yedek: düz bitiriş
      L.push(...getTo(S, { x: 86, y: 34 }));
      L.push(shot());
      return L;
    }

    /* --------- duran toplar: CORNER / FREEKICK / PENALTY ve kart gösterimi --------- */
    // Duran toplarda oyun durur: oyuncular ışınlanmaz, koşarak / yürüyerek yerlerine dizilir.
    function arrange(p, f) { if (!p || p.off || p.leaving) return; p.run = null; p.tx = clamp(f.x, -1.5, W + 1.5); p.ty = clamp(f.y, -1.2, H + 1.2); p.sp = 9.6; p.goal = { x: p.tx, y: p.ty }; }
    const placeAF = (p, at) => { if (!p) return; p.spot = at; arrange(p, AF(at)); }; // hücum çerçevesinde hedef konum (her iki takım için)
    const regroup = (txt, max) => ({ k: 'regroup', txt, max: max || 4.2 });
    const whistle = () => { if (typeof AdvAudio !== 'undefined') AdvAudio.note(2100, .3, 'square', .02); };
    const teamName = s => (s === 'h' ? o.home : o.away).short || (s === 'h' ? o.home : o.away).name;
    function setPiece(kind, spotAF, nextOut) {
      if (kind === 'PENALTY' && foulRestart(spotAF) !== 'PENALTY') kind = 'FREEKICK';
      seg++; setState(kind); holder = null; stopBall(); ball.trail = []; ball.z = 0;
      if (diagnostics) diagnostics.restarts.push(kind);
      const A = live(att), D = live(def()), kp = D.find(p => p.pos === 'KL'), S = plan.shooter;
      A.concat(D).forEach(p => { p.spot = null; p.wall = false; });
      let taker = kind === 'PENALTY' ? (A.find(p => has(p, 'FREEKICK_MASTER') && plan.c.out === 'goal' && !plan.c.sc) || S) : (A.filter(p => has(p, 'FREEKICK_MASTER'))[0] || (kind === 'CORNER' ? A.find(p => p.pos === 'KN') : null) || A.filter(p => p.pos === 'OS').sort((a, b) => b.r - a.r)[0] || S);
      if (kp) placeAF(kp, { x: 104.3, y: 34 });
      if (kind === 'CORNER') {
        const fy = AF(ball).y < 34 ? .6 : 67.4, cf = AF({ x: 104.6, y: fy }); ball.x = cf.x; ball.y = cf.y;
        placeAF(taker, { x: 104.6, y: fy < 34 ? -.9 : 68.9 });
        const tall = A.filter(p => p !== taker && p.pos !== 'KL').sort((a, b) => (has(b, 'AERIAL_THREAT') - has(a, 'AERIAL_THREAT')) || ({ ST: 3, FV: 2, OS: 1 }[b.pos] || 0) - ({ ST: 3, FV: 2, OS: 1 }[a.pos] || 0));
        const spots = [{ x: 96, y: 30 }, { x: 97.5, y: 37 }, { x: 94, y: 34 }, { x: 99, y: 33 }, { x: 93, y: 40 }, { x: 88, y: 26 }, { x: 87, y: 42 }, { x: 84, y: 34 }];
        if (v3) { const near = fy < 34 ? 1 : -1; spots.splice(0, 9, { x: 96.5, y: 34 + near * 2 }, { x: 98.5, y: 34 - near * 3.5 }, { x: 95, y: 34 + near * 5 }, { x: 100.5, y: 34 + near * .5 }, { x: 94, y: 34 - near * 1.5 }, { x: 85, y: 34 }, { x: 93, y: fy < 34 ? 7 : 61 }, { x: 61, y: 27 }, { x: 58, y: 42 }); }
        tall.forEach((p, i) => placeAF(p, i < spots.length ? spots[i] : { x: 55 + i * 2, y: 20 + (i % 3) * 14 }));
        D.filter(p => p !== kp).forEach((d, i) => { const m = tall[i]; placeAF(d, v3 ? (m && i < 6 ? { x: Math.min(103, m.spot.x + 1.1), y: m.spot.y + (m.spot.y < 34 ? .8 : -.8) } : [{ x: 103.6, y: fy < 34 ? 30.9 : 37.1 }, { x: 99.6, y: fy < 34 ? 30 : 38 }, { x: 95.5, y: fy < 34 ? 10 : 58 }, { x: 70, y: 34 }][i - 6] || { x: 88, y: 34 }) : m && i < 6 ? { x: Math.min(103, m.spot.x + 1.7), y: m.spot.y + (m.spot.y < 34 ? 2.3 : -2.3) } : { x: 100 - (i - 6) * 9, y: i % 2 ? 26 : 42 }); });
        const hd = tall.find(p => p === S) || tall[0]; plan.shooter = hd; plan.cornerTaker = taker;
        photoFlash(dir[att] > 0 ? 'R' : 'L', 4);
        beats = [regroup(T('Korner! Uzun boylular ceza sahasına geliyor', 'Corner! The big men come up')), { k: 'call', fn: () => [
          { k: 'hold', d: 1.2, wait: true, txt: T(`Korner: ${tn(taker)} topun başında`, `Corner: ${tn(taker)} stands over it`) },
          { k: 'aim', d: .6, at: AF(hd) },
          passTo(hd, AF(hd), { kicker: taker, lob: true, cross: true, curve: true, follow: true, noCut: true, txt: T(`${tn(taker)} ortayı açtı…`, `${tn(taker)} whips it in…`) }),
          { k: 'shot', out: nextOut, header: true, gy: nextOut === 'miss' ? GY1 + 2 : nextOut === 'post' ? GY0 : GY0 + 1 + RND() * 5, txt: T(`${tn(hd)} kafayı vurdu!`, `${tn(hd)} heads it!`) }] }];
        return;
      }
      const sp = spotAF;
      if (kind === 'PENALTY') {
        placeAF(taker, { x: v3 ? 89.6 : 90.6, y: v3 ? 35.6 : 34 }); plan.shooter = taker;
        A.concat(D).filter(p => p !== taker && p !== kp).forEach((p, i) => placeAF(p, i < 16 ? { x: (v3 ? 87.6 : 86) - (i % 2) * (v3 ? 1.6 : 3) - (v3 && Math.abs(15 + i * 2.5 - 34) < 8 ? 3.4 : 0), y: 15 + i * 2.5 } : { x: 70 - (i - 16) * 6, y: 20 + (i % 2) * 24 }));
        const f = AF({ x: 94, y: 34 }); ball.x = f.x; ball.y = f.y;
        const gy = nextOut === 'miss' ? (RND() < .5 ? GY0 - 1.2 : GY1 + 1.2) : nextOut === 'post' ? GY1 : (RND() < .5 ? GY0 + 1 : GY1 - 1);
        beats = [regroup(T('PENALTI! Oyuncular ceza sahasının dışına çıkıyor', 'PENALTY! The players clear the box')), { k: 'call', fn: () => [
          { k: 'hold', d: 1.4, wait: true, txt: T(`PENALTI! ${tn(taker)} topu noktaya koydu`, `PENALTY! ${tn(taker)} places the ball on the spot`) }, { k: 'aim', d: .35, at: { x: 105, y: gy } }, ...(v3 ? [runUp(taker, .95)] : []), { k: 'shot', out: nextOut, gy, pen: true, txt: T(`${tn(taker)} vurdu…`, `${tn(taker)} strikes…`) }] }];
        return;
      }
      // FREEKICK: gerçek temas noktasından. Orta sahadaysa kısa kullanılır ve atak sahada kurulur.
      if (sp.x < 74) {
        if (taker === S) taker = A.find(p => p !== S && (p.pos === 'OS' || p.pos === 'ST')) || A.find(p => p !== S) || S;
        const support = A.find(p => p !== taker && p !== S && p.pos === 'OS') || A.find(p => p !== taker && p !== S && p.pos !== 'KL') || S;
        const sx = clamp(sp.x + 15, 18, 83), tx = clamp(sp.x + 34, 30, 91);
        placeAF(taker, { x: clamp(sp.x - 1.5, 2, W - 3), y: sp.y });
        if (support !== taker) placeAF(support, { x: sx, y: clamp(sp.y + (sp.y < 34 ? 5 : -5), 8, 60) });
        if (S !== taker && S !== support) placeAF(S, { x: tx, y: clamp(sp.y + (sp.y < 34 ? -5 : 5), 10, 58) });
        const f = AF(sp); ball.x = f.x; ball.y = f.y; plan.wall = null;
        const gy = nextOut === 'miss' ? GY1 + 1.8 : nextOut === 'post' ? GY0 : GY0 + 2.3;
        beats = [regroup(T('Serbest vuruş — oyun durdu', 'Free kick — play stops'), 2.6), { k: 'call', fn: () => {
          const L = [{ k: 'hold', d: 1, wait: true, txt: T(`Orta sahada serbest vuruş — ${tn(taker)} kısa kullanıyor`, `Free kick in midfield — ${tn(taker)} plays it short`) },
            passTo(support, AF(support), { noCut: true, txt: T(`${tn(taker)} oyunu kuruyor`, `${tn(taker)} restarts play`) })];
          if (support !== S) L.push(passTo(S, AF(S), { noCut: true, txt: T(`${tn(support)} ileri oynadı`, `${tn(support)} plays it forward`) }));
          L.push({ k: 'shot', out: nextOut, gy, power: true, txt: T(`${tn(S)} şutunu deniyor!`, `${tn(S)} takes the shot!`) });
          return L; } }];
        plan.shooter = S; return;
      }
      // Tehlikeli bölgede direkt serbest vuruş: baraj toptan 9,15 m uzağa kurulur.
      placeAF(taker, { x: sp.x - (v3 ? 3.4 : 2.4), y: sp.y + (sp.y < 34 ? -1 : 1) * (v3 ? 1.6 : 1) }); plan.shooter = (plan.c.out === 'goal' && plan.c.sc) ? S : taker; if (plan.shooter !== taker) placeAF(plan.shooter, { x: sp.x - 2, y: sp.y + (sp.y < 34 ? 2.6 : -2.6) });
      const f = AF(sp); ball.x = f.x; ball.y = f.y;
      const gx = 105, gyC = 34, vx = gx - sp.x, vy = gyC - sp.y, L = Math.hypot(vx, vy) || 1, wx = sp.x + vx / L * 9.15, wy = sp.y + vy / L * 9.15;
      const wallers = D.filter(p => p !== kp).sort((a, b) => ({ ST: 0, OS: 1, FV: 2, KN: 2, BK: 1 }[a.pos] - { ST: 0, OS: 1, FV: 2, KN: 2, BK: 1 }[b.pos])).slice(0, 4);
      wallers.forEach((p, i) => { p.wall = true; p.wallT = -1; placeAF(p, v3 ? { x: wx - vy / L * (i - 1.5) * .5, y: wy + vx / L * (i - 1.5) * .5 } : { x: wx, y: wy + (i - 1.5) * 2.1 }); });
      const others = D.filter(p => p !== kp && !wallers.includes(p)), box = A.filter(p => p !== taker && p !== plan.shooter && p.pos !== 'KL');
      box.forEach((p, i) => placeAF(p, i < 5 ? { x: 92 + (i % 2) * 3, y: 22 + i * 5 } : { x: 60 - i * 3, y: 20 + (i % 3) * 14 }));
      others.forEach((d, i) => placeAF(d, i < 5 && box[i] ? { x: box[i].spot.x + 1.7, y: box[i].spot.y + 2.3 } : { x: 70 - i * 4, y: 24 + (i % 3) * 10 }));
      plan.wall = wallers;
      const gy = nextOut === 'miss' ? GY1 + 1.8 : nextOut === 'post' ? GY0 : (sp.y < 34 ? GY1 - 1 : GY0 + 1);
      const shooter = plan.shooter;
      beats = [regroup(T('Frikik! Baraj kuruluyor', 'Free kick! The wall lines up')), { k: 'call', fn: () => [
        { k: 'hold', d: 1.4, wait: true, txt: T(`Frikik! Baraj kuruldu, ${tn(shooter)} topun başında`, `Free kick! The wall is set, ${tn(shooter)} over the ball`) }, { k: 'aim', d: .3, at: { x: 105, y: gy } }, ...(v3 ? [runUp(shooter, 1.05)] : []), { k: 'shot', out: nextOut, gy, curve: true, fk: true, txt: T(`${tn(shooter)} kavisli vurdu!`, `${tn(shooter)} bends it!`) }] }];
    }

    /* --------- santra: maç başı, her gol sonrası ve ikinci yarı --------- */
    function kickoff(c, kicker, cut) {
      att = kicker; seg++; setState('KICKOFF'); holder = null; stopBall(); ball.x = W / 2; ball.y = H / 2; ball.z = 0; ball.trail = []; ball.golde = 0;
      if (diagnostics) diagnostics.restarts.push('KICKOFF');
      const fronts = {};
      ['h', 'a'].forEach(s => {
        const ps = live(s), front = ps.filter(p => p.pos !== 'KL').sort((a, b) => b.base.x - a.base.x); fronts[s] = front;
        ps.forEach(p => { let x = Math.min(p.base.x, 49.4); const y = p.base.y; // herkes kendi yarı sahasında
          if (s !== kicker) { const dy = y - 34; if (Math.hypot(x - 52.5, dy) < 10.4) x = 52.5 - Math.sqrt(Math.max(0, 10.4 * 10.4 - dy * dy)) - .3; } // rakip orta yuvarlağın dışında bekler
          arrange(p, toField(s, { x, y })); });
      });
      const k1 = fronts[kicker][0], k2 = fronts[kicker][1], back = live(kicker).find(p => p.pos === 'OS' && p !== k1 && p !== k2) || fronts[kicker][2];
      if (k1) arrange(k1, toField(kicker, { x: 51.6, y: 34 })); if (k2) arrange(k2, toField(kicker, { x: 50.4, y: 38.6 }));
      if (cut) P.h.concat(P.a).forEach(p => { if (p.goal && !p.off && !p.leaving) { p.x = p.tx; p.y = p.ty; } });
      whistle();
      beats = [regroup(c.min + "' " + T('Takımlar santra için yerini alıyor', 'The teams line up for kick-off'), 4.6), { k: 'call', fn: () => {
        if (!k1 || !k2) return handOver(c);
        holder = k1;
        return [{ k: 'hold', d: 1.1, wait: true, hold: true, txt: c.min + "' " + T(`Santra: ${tn(k1)} topun başında`, `Kick-off: ${tn(k1)} stands over the ball`) },
          passTo(k2, null, { noCut: true, txt: T(`Santra yapıldı — ${teamName(kicker)} başladı`, `We are under way — ${teamName(kicker)} kick off`) }),
          { k: 'call', fn: () => { setState('PLAYING'); return back && back !== k2 ? [passTo(back, null, { noCut: true, txt: T(`${tn(k2)} geriye, ${tn(back)}'e oynadı`, `${tn(k2)} lays it back to ${tn(back)}`) })] : []; } },
          { k: 'call', fn: () => handOver(c) }];
      } }];
    }
    // Duran top / santra tamamlandı: sıradaki pozisyon rakibinse top el değiştirir, değilse atak buradan kurulur.
    function handOver(c) {
      setState('PLAYING'); P.h.concat(P.a).forEach(p => { p.wall = false; p.goal = null; });
      if (cutIdle && c.kind === 'idle') { cutIdle = false; plan.stage = 'over'; return []; } // sırada gerçek bir pozisyon var: dolgu akışı kısa kesilir
      if ((v3 || o.serbest) && c.kind === 'idle') { plan.stage = 'build'; FL = null; return [{ k: 'flow', d: 1e9 }]; }
      if (att === c.side) return [];
      if (v3 && holder) { const foe = holder; att = c.side; const n = nearest(att, ball)[0]; if (n) { if (dist(n, ball) > 5) { holder = foe; return [passTo(n, null, { noCut: true, loose: true, txt: T(`${tn(n)} araya girdi`, `${tn(n)} steps in`) })]; } return [{ k: 'win', by: n, d: .1, txt: T(`${tn(n)} mücadeleyi kazandı`, `${tn(n)} wins the duel`) }]; } }
      att = c.side; holder = null;
      const nh = live(att).filter(p => p.pos !== 'KL').sort((a, b) => dist(a, ball) - dist(b, ball))[0];
      return nh ? [passTo(nh, null, { noCut: true, txt: T(`${tn(nh)} araya girdi, top ${trs(teamName(att), 'loc')}`, `${tn(nh)} steps in — ${teamName(att)} have it`) })] : [];
    }
    /* --------- taç, kale vuruşu ve serbest vuruşla oyunun yeniden başlaması --------- */
    // vuruş hazırlığı: geriden kısa koşu, son adım topun yanına
    const runUp = (p, d) => ({ k: 'call', fn: () => { p.tx = ball.x - (ball.x - p.x) * .16; p.ty = ball.y - (ball.y - p.y) * .16; p.sp = 4.6; return [{ k: 'hold', d, wait: true, hold: true, prep: true }]; } });
    function restart(c, r) {
      att = r.side; seg++; setState(r.kind); holder = null; stopBall(); ball.trail = []; ball.z = 0;
      if (diagnostics) diagnostics.restarts.push(r.kind);
      const A = live(att), D = live(def()), all = A.concat(D), fwd = dir[att];
      all.forEach(p => { p.spot = null; p.wall = false; });
      const shapeAll = (bx, by) => all.forEach(p => arrange(p, toField(p.side, shapeFor(p, p.side, bx, by))));
      if (r.kind === 'GOALKICK') {
        const gk = A.find(p => p.pos === 'KL') || A[0], sy = ball.y < H / 2 ? 34 - 5 : 34 + 5, own = fwd > 0 ? 0 : W;
        ball.x = own + fwd * 5.5; ball.y = sy; shapeAll(30, 34);
        D.forEach(p => { if (Math.abs(p.tx - own) < 18) arrange(p, { x: own + fwd * 19, y: p.ty }); }); // rakip ceza sahasının dışında
        arrange(gk, { x: ball.x - fwd * (v3 ? 3.3 : 1.5), y: sy + (v3 ? 1.1 : 0) });
        const long = styleOf(att) !== 'kisa', pool = long ? A.filter(p => p.pos === 'FV' || p.pos === 'OS' || p.pos === 'KN') : A.filter(p => p.pos === 'ST' || p.pos === 'BK');
        const tg = wpick(pool.length ? pool : A.filter(p => p !== gk), p => p.pos === 'FV' ? 2 : 1);
        beats = [regroup(c.min + "' " + T('Aut. Kale vuruşu için takımlar açılıyor', 'Goal kick — the teams spread out'), 3.4), { k: 'call', fn: () => { if (!v3) holder = gk; return [
          { k: 'hold', d: 1.1, wait: true, hold: true, txt: T(`Kale vuruşu: ${tn(gk)} kullanıyor`, `Goal kick: ${tn(gk)} to take`) }, ...(v3 ? [runUp(gk, 1.0)] : []),
          passTo(tg, null, { kicker: gk, lob: long, noCut: true, txt: long ? T(`${tn(gk)} uzun oynadı, hedef ${tn(tg)}`, `${tn(gk)} goes long towards ${tn(tg)}`) : T(`${tn(gk)} kısa başlattı: ${tn(tg)}`, `${tn(gk)} plays it short to ${tn(tg)}`) }),
          { k: 'call', fn: () => handOver(c) }]; } }];
        return;
      }
      const spot = r.spot || { x: ball.x, y: ball.y }, sA = AF(spot);
      if (r.kind === 'THROWIN') {
        const top = spot.y < H / 2, inward = top ? 1 : -1; ball.x = spot.x; ball.y = top ? .15 : H - .15;
        const outf = A.filter(p => p.pos !== 'KL'), thrower = outf.slice().sort((a, b) => (dist(a, spot) - (a.pos === 'BK' ? 8 : 0)) - (dist(b, spot) - (b.pos === 'BK' ? 8 : 0)))[0];
        shapeAll(sA.x, sA.y);
        arrange(thrower, { x: spot.x, y: top ? -.9 : H + .9 });
        const mates = outf.filter(p => p !== thrower).sort((a, b) => dist(a, spot) - dist(b, spot)).slice(0, 2);
        mates.forEach((m, i) => arrange(m, { x: clamp(spot.x + fwd * (i ? -5 : 7), 3, W - 3), y: spot.y + inward * (i ? 9.5 : 7) }));
        D.filter(p => p.pos !== 'KL').sort((a, b) => dist(a, spot) - dist(b, spot)).slice(0, mates.length).forEach((d, i) => arrange(d, { x: mates[i].tx - fwd * 2.4, y: mates[i].ty + inward * 2.2 }));
        ars[top ? 1 : 0].flag = clk() + 1400;
        const to = mates[0];
        beats = [regroup(c.min + "' " + T(`Taç: ${teamName(att)} kullanacak`, `Throw-in to ${teamName(att)}`), 3), { k: 'call', fn: () => { if (!to) return handOver(c); holder = thrower; return [
          { k: 'hold', d: 1, wait: true, hold: true, overhead: true, txt: T(`Taç atışı: ${tn(thrower)} topu başının üstüne aldı`, `Throw-in: ${tn(thrower)} winds up`) },
          passTo(to, null, { throw: true, noCut: true, txt: T(`${tn(thrower)} taçı ${tn(to)}'e kullandı`, `${tn(thrower)} throws to ${tn(to)}`) }),
          { k: 'call', fn: () => handOver(c) }]; } }];
        return;
      }
      // FREEKICK (ofsayt ya da orta saha faulü): çabuk, kısa kullanılır
      ball.x = clamp(spot.x, 1, W - 1); ball.y = clamp(spot.y, 1, H - 1); shapeAll(sA.x, sA.y);
      const taker = A.filter(p => p.pos !== 'KL' || sA.x < 20).sort((a, b) => dist(a, ball) - dist(b, ball))[0];
      D.forEach(p => { const dd = Math.hypot(p.tx - ball.x, p.ty - ball.y); if (dd < 9.2) arrange(p, { x: ball.x + (p.tx - ball.x) / (dd || 1) * 9.4 + fwd * .01, y: ball.y + (p.ty - ball.y) / (dd || 1) * 9.4 }); });
      arrange(taker, { x: ball.x - fwd * .9, y: ball.y });
      beats = [regroup(c.min + "' " + T(`Serbest vuruş: ${teamName(att)}`, `Free kick to ${teamName(att)}`), 2.8), { k: 'call', fn: () => { holder = taker;
        const mate = choosePass(taker, A.filter(p => p !== taker && p.pos !== 'KL'));
        return [{ k: 'hold', d: .9, wait: true, hold: true, txt: T(`${tn(taker)} serbest vuruşu kullanıyor`, `${tn(taker)} takes the free kick`) }]
          .concat(mate ? [passTo(mate, null, { noCut: true, txt: T(`${tn(taker)} → ${tn(mate)}`, `${tn(taker)} finds ${tn(mate)}`) })] : [], [{ k: 'call', fn: () => handOver(c) }]); } }];
    }
    /* --------- top kaybı çeşitleri (canlı akış): taca çıkan pas, auta giden uzun top, ofsayt, faul, kesilen orta --------- */
    // çizgi kenarında ikili mücadele: savunmacı ayak koyar, top ondan taca çıkar ve atak yapan takım kullanır
    function tackleOut(d) {
      const me = holder, a = AF(ball), top = a.y < 34, f = AF({ x: clamp(a.x + (RND() - .35) * 5, 4, 101), y: top ? -1.7 : H + 1.7 });
      return [{ k: 'hold', d: clamp(dist(d, ball) / 7 / 2, .2, .5), hold: true, runs: [{ p: d, at: { x: a.x + 1.1, y: a.y }, sp: 8 }], txt: T(`${tn(me)} çizgide ${tn(d)} ile karşı karşıya`, `${tn(me)} takes on ${tn(d)} by the touchline`) },
        { k: 'stray', by: d, dest: f, restart: { kind: 'THROWIN', side: att, spot: { x: f.x, y: f.y < H / 2 ? 0 : H } }, txt: T(`${tn(d)} ayak koydu, top taca çıktı`, `${tn(d)} gets a foot in — out for a throw`) }];
    }
    function strayOut(kind) {
      const a = AF(ball), top = a.y < 34, me = holder;
      if (kind === 'THROWIN') {
        const dA = { x: clamp(a.x + 5 + rnd(12), 4, 100), y: top ? -1.7 : H + 1.7 }, f = AF(dA);
        return [{ k: 'stray', dest: f, restart: { kind, side: def(), spot: { x: f.x, y: f.y < H / 2 ? 0 : H } }, txt: T(`${tn(me)} pasında isabet yok — top taca çıktı`, `${tn(me)}'s pass is overhit — out for a throw-in`) }];
      }
      const f = AF({ x: W + 1.9, y: v3 ? (top ? 20 + rnd(7) : 41 + rnd(7)) : top ? 12 + rnd(14) : 42 + rnd(14) });
      return [{ k: 'stray', lob: true, dest: f, restart: { kind, side: def() }, txt: T(`${tn(me)} uzun oynadı, top auta gitti`, `${tn(me)} overhits the long ball — goal kick`) }];
    }
    function offsideMove() {
      if (!holder) return null;
      // ofsayt çizgisi: rakibin sondan ikinci oyuncusu (kaleci hariç en gerideki savunmacı); kendi yarı sahanda ofsayt olmaz
      const lineNow = () => { const xs = live(def()).filter(p => p.pos !== 'KL').map(p => AF(p).x); return Math.max(52.5, AF(ball).x, xs.length ? Math.max(...xs) : 80); };
      const dl = lineNow(), cand = live(att).filter(p => p !== holder && (p.pos === 'FV' || p.pos === 'KN'));
      const S = (plan.out === 'offside' && plan.shooter && plan.shooter !== holder && plan.shooter.pos !== 'KL' && plan.shooter) || cand.sort((a, b) => AF(b).x - AF(a).x)[0];
      if (!S || dl > 97 || dl + 3 - AF(S).x > 26) return null;
      const spot = { x: clamp(dl + 5, 55, 101), y: clamp(AF(S).y, 14, 54) }, need = clamp((dl + 2.5 - AF(S).x) / runSp(S), .35, 3);
      return [{ k: 'hold', d: need, wait: true, hold: true, runs: [{ p: S, at: spot, sp: runSp(S) }], txt: T(`${tn(S)} savunmanın arkasına koşuyor…`, `${tn(S)} runs in behind…`) },
        tryPass(0)];
      // koşucu çizgiyi henüz geçmediyse pas bekletilir (en çok 2 kez); yine olmazsa savunma keser ve metin de buna göre yazılır
      function tryPass(n) { return { k: 'call', fn: () => {
          const line = lineNow(), sx = AF(S).x;
          if (holder && sx <= line + .4 && n < 2 && line < 99) return [{ k: 'hold', d: clamp((line + 3 - sx) / runSp(S), .3, 1.6), wait: true, hold: true, runs: [{ p: S, at: { x: clamp(line + 6, 55, 102), y: spot.y }, sp: runSp(S) }] }, tryPass(n + 1)];
          if (sx <= line + .4 || !holder) { if (plan.c) plan.c.actualOut = 'block'; const d = nearest(def(), ball)[0]; return [{ k: 'lose', d: .7, by: d, txt: d ? T(`${tn(d)} araya girdi, top el değiştirdi`, `${tn(d)} steps in and wins it`) : '' }]; }
          plan.offX = AF({ x: line, y: 0 }).x; // pasın verildiği andaki ofsayt çizgisi (saha koordinatı)
          return [passTo(S, { x: clamp(sx + 9, 30, 102), y: AF(S).y }, { through: true, noCut: true, txt: T(`${tn(holder)} ara pasını verdi…`, `${tn(holder)} slips it through…`) }), { k: 'offside', who: S, d: 1.5 }];
        } }; }
    }
    function idleCross() {
      const bx = AF(ball).x, on = holder && holder.pos !== 'KL', wides = live(att).filter(p => (p.pos === 'KN' || p.pos === 'BK') && (p === holder || bx < 58 || AF(p).x > bx - 6));
      const Wm = on && bx > 76 ? holder : wpick(wides, p => p.pos === 'KN' ? 2 : 1) || (on ? holder : null), S = live(att).find(p => p.pos === 'FV' && p !== Wm) || live(att).find(p => p.pos === 'KN' && p !== Wm);
      if (!Wm || !S || Wm === S) return null;
      const flank = AF(Wm).y < 34 ? 5 : 63, far = live(att).find(p => p.pos === 'KN' && p !== Wm && p !== S), cb = live(def()).find(p => p.pos === 'ST') || nearest(def(), ball)[0];
      const L = getTo(Wm, { x: 78 + rnd(6), y: flank }, T(`Top kanatta ${trs(tn(Wm), 'loc')}`, `It's out wide to ${tn(Wm)}`));
      const runs = [{ p: S, at: { x: 93, y: flank < 34 ? 38 : 30 }, sp: runSp(S) }]; if (far) runs.push({ p: far, at: { x: 94, y: flank < 34 ? 45 : 23 }, sp: runSp(far) });
      L.push({ k: 'carry', to: Wm, at: { x: 96, y: flank < 34 ? 4 : 64 }, runs, txt: T(`${tn(Wm)} çizgiye iniyor, ceza sahası doluyor`, `${tn(Wm)} gets to the byline as the box fills up`) });
      L.push({ k: 'call', fn: () => [passTo(S, null, { lob: true, cross: true, follow: true, noCut: true, txt: T(`${tn(Wm)} ortayı açtı…`, `${tn(Wm)} swings the cross in…`) }), { k: 'lose', d: .5, by: cb, clear: true, txt: cb ? T(`${tn(cb)} ortayı kafayla uzaklaştırdı`, `${tn(cb)} heads the cross clear`) : '' }] });
      return L;
    }
    function idleFoul() {
      const v = holder, d = nearest(def(), v)[0]; if (!v || !d) return null;
      return [{ k: 'tackle', victim: v, fouler: d, d: 1.1 }];
    }

    /* --------- beat başlatma --------- */
    function applyRuns(runs) { (runs || []).forEach(r => { if (!r.p || r.p.off) return; const f = AF(r.at); r.p.run = { x: f.x, y: f.y, sp: Math.min(r.sp || RUN, 10) }; if (diagnostics) diagnostics.runs.push({ name: r.p.name, sp: r.sp }); }); }
    function startBeatInterception(b) {
      const p = b.by;
      if (p) { p.run = null; p.tx = ball.x; p.ty = ball.y; p.sp = runSp(p); }
      if (b.txt) com(clips[ci].min, b.txt);
    }
    function startBeat() {
      beat = beats.shift(); bt = 0;
      if (!beat) { if (plan && plan.stage !== 'over') { beats = decidePlayerAction() || []; if (!beats.length) return nextClip(); return startBeat(); } return nextClip(); }
      if (beat.k === 'call') { const more = beat.fn() || []; beats = more.concat(beats); return startBeat(); }
      if (beat.txt) com(clips[ci].min, beat.txt);
      applyRuns(beat.runs);
      if (beat.k === 'hold' && holder && state === 'PLAYING') supportRuns();
      if (beat.k === 'hold' && !beat.wait) beat.d=v3?clamp((beat.d||.22)*2,.3,beat.hold?1.1:.6):clamp(beat.d||.22,.08,beat.hold?.65:.28);
      if (beat.k === 'pass') {
        const r = beat.to; if (!r || r.off) { beat.k = 'hold'; beat.d = .3; return; }
        if (plan && plan.set === 'idle' && holder && !beat.noCut && !beat.lob && !beat.cross &&
            !laneOpen(holder, r) && RND() < .55) {
          if (v3) {
            const vx = r.x - ball.x, vy = r.y - ball.y, L2 = vx * vx + vy * vy || 1; let best = null;
            live(def()).forEach(d => { if (d.pos === 'KL') return; const u = clamp(((d.x - ball.x) * vx + (d.y - ball.y) * vy) / L2, .2, .95), P0 = { x: ball.x + vx * u, y: ball.y + vy * u }, g = dist(d, P0); if (g < 4 && (!best || g < best.g)) best = { d, P0, g }; });
            if (best) {
              const tm = clamp(Math.max(dist(ball, best.P0) / 16, best.g / 7), .3, 1.6), from = holder, hit = strike(from, best.P0, 'pass'); kick3(from, 'pass', best.P0, hit.x); holder = null; launch(best.P0, tm, hit);
              beat = { k: 'lose', d: tm, by: best.d, cut: true, txt: T(`${tn(best.d)} pas arasını kapatıp topu kesiyor!`, `${tn(best.d)} reads the pass and intercepts!`) };
              best.d.run = { x: best.P0.x, y: best.P0.y, sp: 8 }; best.d.tx = best.P0.x; best.d.ty = best.P0.y; best.d.sp = 8; com(clips[ci].min, beat.txt); return;
            }
          }
          const interceptor = nearest(def(), ball)[0];
          if (interceptor) {
            beat = { k: 'lose', d: .65, by: interceptor,
              txt: T(`${tn(interceptor)} pas arasını kapatıp topu kesiyor!`, `${tn(interceptor)} reads the pass and intercepts!`) };
            return startBeatInterception(beat);
          }
        }
        let target = beat.at ? AF(beat.at) : { x: r.x, y: r.y };
        if (beat.follow && r.run) target = { x: r.run.x, y: r.run.y };
        beat.rFrom = { x: r.x, y: r.y };
        const sp = Math.min(v3 ? 8.8 : 11, runSp(r)), flight = v3 ? (beat.cross ? 17 : beat.lob ? 17 : beat.throw ? 11 : beat.through ? 20 : 17) : beat.cross ? 20 : beat.lob ? 22 : beat.throw ? 15 : beat.through ? 31 : 34;
        const lead = beat.through || beat.follow ? 18 : beat.cross ? 8 : v3 ? 6 : 1.5;
        if (v3 && !beat.follow && !beat.cross && !beat.throw && !beat.wait && state === 'PLAYING') { const ms = Math.hypot(r.mx || 0, r.my || 0); if (ms > 1) { const f = clamp(dist(ball, r) / flight, .34, 1.4) * .8; target = { x: clamp(target.x + r.mx * f, 1, W - 1), y: clamp(target.y + r.my * f, 1.2, H - 1.2) }; } } // koşan arkadaşın önüne atılır, onu durdurmaz
        const intended = dist(r, target) || 1;
        const wanted = { x: r.x + (target.x - r.x) / intended * Math.min(lead, intended),
          y: r.y + (target.y - r.y) / intended * Math.min(lead, intended) };
        // A through ball is a genuine lead pass, never a teleport to an arbitrary point.
        let duration = clamp(Math.max(dist(ball, wanted) / flight, dist(r, wanted) / sp, .24), .24, 2.25);
        const reachable = Math.min(dist(r, wanted), sp * Math.max(0, duration - .1));
        const end = { x: clamp(r.x + (wanted.x - r.x) / (dist(r, wanted) || 1) * reachable, 1, W - 1),
          y: clamp(r.y + (wanted.y - r.y) / (dist(r, wanted) || 1) * reachable, 1, H - 1) };
        duration = clamp(Math.max(dist(ball, end) / flight, dist(r, end) / sp, .24), .24, 2.25);
        beat.d = duration; beat.rTo = end; beat.from = { x: ball.x, y: ball.y };
        beat.dest = { x: end.x, y: end.y };
        if (beat.curve) { const mx = (beat.from.x + beat.dest.x) / 2, my = (beat.from.y + beat.dest.y) / 2; beat.ctrl = { x: mx - dir[att] * 2, y: my + (beat.dest.y > beat.from.y ? -3 : 3) }; }
        const kk = holder || beat.kicker || null, hit = strike(kk, end, beat.throw ? 'throw' : beat.cross ? 'cross' : beat.lob ? 'lob' : beat.through ? 'through' : 'pass', beat.ctrl); beat.ctrl = hit.ctrl; kick3(kk, beat.throw ? 'throw' : beat.cross || beat.lob ? 'shot' : 'pass', end, { ...hit.x, pk: beat.throw ? undefined : beat.cross ? 'cross' : beat.lob ? 'lob' : beat.through ? 'through' : 'pass', to: pid(r) }); r.run = null; r.tx = end.x; r.ty = end.y; holder = null; carryDist = 0;
        // topa ilk hız: yerden pas sürtünmeyle yavaşlar; uzun top / orta / taç havadan (vz > 0) gider
        launch(beat.dest, beat.d, { air: !!(beat.lob || beat.throw), ctrl: beat.ctrl, spin: hit.spin, drop: beat.lob && !beat.cross, z0: beat.throw ? 1.9 : undefined, zEnd: beat.cross ? 1.75 : beat.lob ? .3 : beat.throw ? .4 : 0 });
        if (diagnostics) diagnostics.passes.push({ loose: !!beat.loose, fromX: AF(beat.from).x, toX: AF(beat.dest).x, state, receiver: r.name, duration: beat.d, distance: dist(beat.from, beat.dest), start: performance.now(), end: null, type: beat.through ? 'through' : beat.lob ? 'lob' : 'ground', receptionGap: null });
      }
      if (beat.k === 'carry') {
        const r = beat.to, f = AF(beat.at), L = dist(r, f), m = Math.min(L, 12); // kesintisiz top sürme en çok 12 m (solo koşu yok)
        const end = { x: r.x + (f.x - r.x) / (L || 1) * m, y: r.y + (f.y - r.y) / (L || 1) * m };
        // önünde rakip varsa (baskı) hız kesilir ve sürme kısalır
        const k = isUnderPressure(r) ? .45 : 1;
        beat.rFrom = { x: r.x, y: r.y }; beat.rTo = { x: lerp(r.x, end.x, k), y: lerp(r.y, end.y, k) }; beat.d = Math.max(.16, dist(r, beat.rTo) / (v3 ? (k < 1 ? 4.8 : clamp(dribSp(r) * .98, 5.2, 7.4)) : Math.max(6, dribSp(r)*1.22))); holder = r; r.run = null;
        carryDist += dist(r, beat.rTo);
      }
      if (beat.k === 'aim') { fx.aim = { from: { x: ball.x, y: ball.y }, to: AF(beat.at) }; }
      if (beat.k === 'lose') { const d = beat.by; if (d) { d.run = null; d.tx = ball.x; d.ty = ball.y; d.sp = 8; if (v3 && !beat.clear) { const far = dist(d, ball); if (far > 1) { d.run = { x: ball.x + (d.x - ball.x) / far * .7, y: ball.y + (d.y - ball.y) / far * .7, sp: 8 }; beat.d = Math.max(beat.d, clamp(far / 7.4, .4, 2.6)); } } } }
      if (beat.k === 'regroup') { // herkes yerine varana kadar (en çok beat.max sn) oyun durur
        const far = P.h.concat(P.a).filter(p => p.goal && !p.off && !p.leaving).reduce((m, p) => Math.max(m, Math.hypot(p.goal.x - p.x, p.goal.y - p.y)), 0);
        beat.d = clamp(far / (v3 ? 7.2 : 9.6) + .3, 1, (beat.max || 4.2) * (v3 ? 1.5 : 1));
      }
      if (beat.k === 'stray') { // isabetsiz pas / uzun top oyun alanını terk eder
        const hit = strike(beat.by || holder, beat.dest, beat.lob ? 'lob' : 'pass'); kick3(beat.by || holder, beat.lob ? 'shot' : 'pass', beat.dest, { ...hit.x, pk: beat.lob ? 'lob' : 'pass' }); holder = null; beat.d = clamp(dist(ball, beat.dest) / (beat.lob ? 23 : 25), .45, 2.3);
        launch(beat.dest, beat.d, { air: !!beat.lob, zEnd: beat.lob ? .5 : 0, ctrl: hit.ctrl, spin: hit.spin });
      }
      if (beat.k === 'offside') {
        const S = beat.who, x = plan.offX; fx.offside = { x, until: performance.now() + 1500 }; setState('OFFSIDE'); holder = null; stopBall(); if (S) S.run = null;
        ars[x > W / 2 ? 0 : 1].flag = clk() + 1700; whistle(); fireShow(plan.c);
        bubble(T('OFSAYT!', 'OFFSIDE!'), S || ball, '#b8860b');
        com(clips[ci].min, T(`${S ? tn(S) : ''} ofsayta takıldı — yan hakem bayrağı kaldırdı.`, `${S ? tn(S) : ''} is caught offside — the flag is up.`), 'miss');
        if (diagnostics) diagnostics.offsides.push({ x, player: S && S.name, playerX: S && S.x });
      }
      if (beat.k === 'tackle') { // orta saha faulü: kayarak müdahale, çim sıçrar, serbest vuruş
        const v = beat.victim, d = beat.fouler; holder = null; stopBall();
        if (d) { d.run = null; d.tx = v.x + dir[att] * .4; d.ty = v.y + 1.2; d.sp = 9.5; e3('slide', { p: pid(d), dir: Math.atan2(v.x - d.x, v.y - d.y) }); } e3('fall', { p: pid(v) });
        grassBurst(v, 14); whistle(); bubble(T('FAUL!', 'FOUL!'), v, '#111');
        com(clips[ci].min, T(`${tn(d)} kayarak girdi, ${tn(v)} yerde — serbest vuruş.`, `${tn(d)} slides in on ${tn(v)} — free kick.`), 'miss');
        if (diagnostics) diagnostics.fouls.push({ spot: { x: AF(v).x, y: AF(v).y }, awarded: 'FREEKICK', requested: 'idle' });
      }
      if (beat.k === 'shot') {
        const shooter = beat.shooter || (plan && plan.shooter);
        if (shooter && state === 'PLAYING' && !beat.pen && !beat.fk) {
          const at = AF(shooter), ballAt = AF(ball);
          const maxDistance = maxShotDistance(shooter.pos);
          const shootingZone = v3 ? { x: Math.max(105 - maxDistance + 4, beat.far ? 87 : 91), y: clamp(at.y, 26, 42) } : { x: 105 - maxDistance + 4, y: clamp(at.y, 18, 50) };
          const tooFar = v3 && !beat.header && (beat.tries || 0) < 3 && Math.hypot(105 - at.x, 34 - at.y) > (shooter.pos === 'OS' || beat.far ? 22 : 17); // gerçekçi şut mesafesi
          if (tooFar) beat.tries = (beat.tries || 0) + 1;
          if (tooFar || holder !== shooter || dist(ballAt, at) > 4.6 || at.x < 105 - maxDistance) {
            // Never permit a scripted shot from midfield. Build the attack on the pitch.
            const build = [];
            if (holder && holder !== shooter) build.push(passTo(shooter, AF(shooter), {
              txt: T(`${tn(holder)} topu ${tn(shooter)}'e gönderiyor`, `${tn(holder)} finds ${tn(shooter)}`) }));
            build.push(...moveIntoPosition(shooter, shootingZone,
              T(`${tn(shooter)} ceza sahasına ilerliyor`, `${tn(shooter)} advances into the final third`)));
            if (build.length) {
              beats = build.concat([beat], beats);
              return startBeat();
            }
          }
        }
        if (diagnostics) diagnostics.shots.push({
          shooter: shooter && shooter.name, pos: shooter && shooter.pos,
          x: AF(ball).x, y: AF(ball).y, distance: W - AF(ball).x,
          set: plan && plan.set, out: beat.out
        });
        startShot(beat);
      }
      if (beat.k === 'foul') {
        const v = beat.victim, d = beat.fouler && !beat.fouler.off ? beat.fouler : wpick(nearest(def(), v).slice(0, 2), p => has(p, 'AGGRESSIVE_TACKLER') ? 3 : 1);
        beat.fouler = d; beat.d = 1.1;
        // Freeze the actual contact point at the whistle — never infer it from the planned attack.
        beat.foulSpot = { x: clamp(AF(v).x, 0, W), y: clamp(AF(v).y, 0, H) };
        beat.next = foulRestart(beat.foulSpot);
        if (plan && plan.c) plan.c.actualHow = beat.next === 'PENALTY' ? 'pen' : 'fk';
        if (diagnostics) diagnostics.fouls.push({ spot: { ...beat.foulSpot }, awarded: beat.next, requested: plan.set });
        holder = null; stopBall(); grassBurst(v, 16);
        if (d) { d.run = null; d.tx = v.x - dir[att] * .2; d.ty = v.y + .9; e3('slide', { p: pid(d), dir: Math.atan2(v.x - d.x, v.y - d.y) }); } e3('fall', { p: pid(v) });
        com(clips[ci].min, beat.card === 'R' ? T(`${tn(d)} arkadan sert kaydı — düdük!`, `${tn(d)} slides in from behind — whistle!`) : T(`${tn(d)} müdahale etti, ${tn(v)} yerde — faul!`, `${tn(d)} goes in, ${tn(v)} is down — foul!`), 'miss');
        bubble(T('FAUL!', 'FOUL!'), v, '#111');
        if (typeof AdvAudio !== 'undefined') AdvAudio.note(2100, .35, 'square', .02);
      }
      if (beat.k === 'card') {
        if (beat.red) fireShow(plan.c);
        setState('CARD_SHOWN'); const p = beat.p, beatRed = !!beat.red; e3('card', { red: !!beat.red }); later(() => { if (v3 && p) v3.banner(p.side, beatRed ? 'red' : 'yellow', beatRed ? T('KIRMIZI KART', 'RED CARD') : T('SARI KART', 'YELLOW CARD'), p.num + '  ' + surname(p.name)); }); fx.cards.push({ p, red: beat.red, t: performance.now() }); if (p) p.card = beat.red || p.card === 'Y' ? 'R' : 'Y';
        bubble(beat.red ? (beat.dogso ? T('KIRMIZI KART! Son adam indirildi!', 'RED CARD! Last man brought down!') : T('KIRMIZI KART!', 'RED CARD!')) : T(`SARI KART — ${tn(p)}`, `YELLOW — ${tn(p)}`), p, beat.red ? '#c8102e' : '#c99a00');
        com(clips[ci].min, beat.red ? T(`🟥 ${p.name} kırmızı kartla oyun dışı! ${p.side === 'h' ? o.home.name : o.away.name} 10 kişi.`, `🟥 ${p.name} is sent off! ${p.side === 'h' ? o.home.name : o.away.name} are down to ten.`) : T(`🟨 ${p.name} sarı kart gördü.`, `🟨 ${p.name} is booked.`), beat.red ? 'red' : '');
        if (beat.red) shake(300);
      }
      if (beat.k === 'result') showResult(beat);
    }
    function startShot(b) {
      const S = b.shooter || plan.shooter, kp = live(def()).find(p => p.pos === 'KL'), out = b.out;
      const gx = dir[att] > 0 ? (out === 'goal' ? W + 1.2 : out === 'miss' ? W + .5 : W - .4) : (out === 'goal' ? -1.2 : out === 'miss' ? -.5 : .4);
      let gy = dir[att] > 0 ? b.gy : H - b.gy;
      if (b.far && holder) { const fy = AF(ball).y < 34 ? GY1 - .7 : GY0 + .7; if (out === 'goal' || out === 'save') gy = dir[att] > 0 ? fy : H - fy; }
      b.from = { x: ball.x, y: ball.y }; b.dest = { x: gx, y: gy }; const kicker3 = holder || S; holder = null;
      const L = dist(b.from, b.dest); b.d = clamp(L / (b.header ? 15 : b.pen ? 26 : b.power ? 28 : 24), .35, 1.4);
      if (b.curve) { const mx = (b.from.x + b.dest.x) / 2, my = (b.from.y + b.dest.y) / 2, side = (AF(ball).y < 34 ? 1 : -1) * dir[att]; b.ctrl = { x: mx, y: my - side * Math.min(7, L * .22) }; }
      if (out === 'save' && kp) { const t = b.oneOnOne && has(kp, 'WALL_GK') ? .7 : .9; b.dest = b.ctrl ? bez(b.from, b.ctrl, { x: gx, y: gy }, .93) : { x: lerp(b.from.x, gx, t), y: lerp(b.from.y, gy, t) }; kp.run = null; kp.tx = b.dest.x; kp.ty = b.dest.y; kp.sp = 9.5; }
      if (out === 'goal' && kp) kp.run = null;
      if (out === 'block' || out === 'corner') {
        const blk = (plan.wall && plan.wall[0]) || nearest(def(), ball)[0];
        if (out === 'block') { b.dest = { x: lerp(b.from.x, gx, .22), y: lerp(b.from.y, gy, .22) }; b.ctrl = null; if (blk && !plan.wall) { blk.run = null; blk.tx = b.dest.x; blk.ty = b.dest.y; } }
        else { b.dest = { x: dir[att] > 0 ? W + 1 : -1, y: gy < 34 ? GY0 - 6 : GY1 + 6 }; b.ctrl = { x: lerp(b.from.x, b.dest.x, .5), y: lerp(b.from.y, gy, .5) }; }
      }
      if (b.oneOnOne && kp && has(kp, 'WALL_GK')) { const towardsBall = { x: lerp(kp.x, ball.x, .3), y: lerp(kp.y, ball.y, .3) }; kp.tx = towardsBall.x; kp.ty = towardsBall.y; }
      if (b.header || b.power || out === 'post') shake(b.header ? 340 : 240);
      // şut fiziği: sert vuruşların arkasında hız izi; top hedefe gerçek bir yörüngeyle gider
      const zEnd = out === 'goal' ? (b.header ? .8 : b.fk ? 1.6 : .3 + RND() * 1.3) : out === 'save' ? .5 + RND() : out === 'post' ? 1.1 : out === 'miss' ? (b.header || RND() < .35 ? 3.3 : .9) : out === 'corner' ? 1.3 : .6;
      const hit = strike(kicker3, b.dest, b.header ? 'head' : b.pen ? 'pen' : b.power ? 'power' : L > 24 ? 'long' : 'shot', b.ctrl); b.ctrl = hit.ctrl; kick3(kicker3, b.header ? 'head' : 'shot', b.dest, { kmh: Math.round(L / b.d * 3.6), m: Math.round(L), ...hit.x });
      launch(b.dest, b.d, { air: true, ctrl: b.ctrl, spin: hit.spin, wob: hit.wob, skid: !b.header && !b.fk && zEnd < .75 && L > 13, z0: b.header ? Math.max(1.7, ball.z) : Math.max(.12, ball.z), zEnd });
      if (b.curve || b.fk || b.power || b.header || L / b.d > 21) ball.trail = [{ x: ball.x, y: ball.y }];
      photoFlash(dir[att] > 0 ? 'R' : 'L', 3 + rnd(3));
      if (kp && (out === 'save' || out === 'goal' || out === 'post')) { // kaleci topun köşesine doğru uzanır (dive)
        const wrong = out === 'goal' && RND() < .28, ty = out === 'save' ? b.dest.y : wrong ? kp.y - (gy - kp.y) * .6 : kp.y + (gy - kp.y) * (out === 'goal' ? .62 : .8);
        kp.dive = { t: performance.now(), dur: clamp(b.d * 1000, 320, 900), a: Math.atan2(clamp(ty, GY0 - 1.5, GY1 + 1.5) - kp.y, (out === 'save' ? b.dest.x : kp.x) - kp.x) };
        const zAt = out === 'save' || out === 'goal' ? Math.max(.3, zEnd) : 1, lat = clamp(ty, GY0 - 1.5, GY1 + 1.5) - kp.y; if (v3 && Math.abs(lat) > .9) { const face = Math.atan2(b.from.x - kp.x, b.from.y - kp.y), dur = clamp(b.d * .8, .3, .55); e3('dive', { p: pid(kp), at: Math.max(.02, b.d - dur), dur, z: zAt, sx: out === 'save' ? b.dest.x : null, sy: out === 'save' ? b.dest.y : null, face, s: Math.sign(lat * -Math.sin(face)) || 1 }); }
        if (out !== 'save') { kp.tx = kp.x; kp.ty = clamp(ty, GY0 - 1, GY1 + 1); kp.sp = 9; }
      }
      fx.aim = null;
    }
    const bez = (a, c, b, t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });

    function showResult(b) {
      const c = plan.c, S = plan.shooter, out = b.out;
      if (out === 'goal') {
        needReset = true; lastGoalBy = att; fireShow(plan.c); photoFlash(dir[att] > 0 ? 'R' : 'L', 12); goalAt = performance.now();
        if (diagnostics) diagnostics.goals.push({ side: att, x: ball.x, y: ball.y, goalLine: dir[att] > 0 ? W : 0, valid: dir[att] > 0 ? ball.x >= W : ball.x <= 0 });
        c.counted = true; if (att === 'h') score[0]++; else score[1]++; const scNow = score.slice(), minNow = q('.m2d-min').textContent; later(() => { q('.m2d-sc').textContent = scNow[0] + ' – ' + scNow[1]; if (v3) v3.setScore(scNow[0], scNow[1]); }); flash = 'GOL!'; startCheer(att);
        later(() => showFlash(T('GOOOL!', 'GOAL!'), tn(S), att === 'h' ? hc : ac, { side: att, num: S && S.num, team: (att === 'h' ? o.home : o.away).short || (att === 'h' ? o.home : o.away).name, min: minNow, sc: scNow.join(' – ') })); shake(450);
        const flair = b.header && has(S, 'AERIAL_THREAT') ? T(`${tn(S)} kule gibi yükseldi!`, `${tn(S)} towers above everyone!`) : b.curve && has(S, 'FINESSE_SHOT') ? T(`${trs(tn(S), 'abl')} falsolu plase!`, `A curler from ${tn(S)}!`) : b.fk ? T('Barajın üstünden ağlara!', 'Over the wall and in!') : b.pen ? T('Penaltıyı gole çevirdi!', 'Penalty converted!') : null;
        if (flair) bubble(flair, S, att === 'h' ? hc : ac);
        com(c.min, T(`GOOOL! ${S.name}${c.as ? ' (asist: ' + c.as + ')' : ''}! Skor ${score[0]}–${score[1]}`, `GOAL! ${S.name}${c.as ? ' (assist: ' + c.as + ')' : ''}! It’s ${score[0]}–${score[1]}`), 'goal');
        if (typeof AdvAudio !== 'undefined') { AdvAudio.note(784, .15, 'triangle', .05); setTimeout(() => AdvAudio.note(1046, .25, 'triangle', .05), 140); }
        // gol sevinci: golü atan ve en yakın 3 arkadaşı, hücum ettikleri kalenin korner direğine koşup kucaklaşır
        const cx = dir[att] > 0 ? W - 2.2 : 2.2, cy = S.y < H / 2 ? 2.4 : H - 2.4, pals = live(att).filter(p => p !== S && p.pos !== 'KL').sort((a, b) => dist(a, S) - dist(b, S));
        S.run = { x: cx, y: cy, sp: 8.6 };
        pals.slice(0, 3).forEach((p, i) => { p.run = { x: cx - dir[att] * (1.6 + (i % 2) * 2.4), y: cy + (cy < 34 ? 1 : -1) * (1.4 + i * 1.5), sp: 8 }; });
        pals.slice(3).forEach(p => { p.run = { x: lerp(p.x, W / 2 - dir[att] * 6, .5), y: lerp(p.y, 34, .2), sp: 4.5 }; });
        live(def()).forEach(p => { if (p.pos !== 'KL') { p.run = null; p.tx = lerp(p.x, W / 2 + dir[att] * 8, .35); p.ty = lerp(p.y, 34, .2); p.sp = 3; } });
        e3('goal', { side: att, who: [S].concat(pals.slice(0, 3)).map(pid), x: ball.x, y: ball.y }); celebrate = { side: att, t: performance.now(), names: [S.name].concat(pals.slice(0, 3).map(p => p.name)) };
        if (diagnostics) diagnostics.celebrations = (diagnostics.celebrations || []).concat([{ runners: 1 + Math.min(3, pals.length), corner: { x: cx, y: cy }, end: dir[att] > 0 ? 'R' : 'L' }]);
      } else {
        com(c.min, { save: has(live(def()).find(p => p.pos === 'KL'), 'WALL_GK') ? T('Panter gibi uzandı! Kaleci gole izin vermiyor.', 'What a reflex save — like a panther!') : T('Kaleci müthiş bir kurtarışla gole izin vermiyor!', 'What a save from the goalkeeper!'), miss: T(`${tn(S)} topu az farkla auta gönderdi.`, `${tn(S)} drags it just wide.`), post: T(`Direkten döndü! ${tn(S)} inanamıyor.`, `Off the post! ${tn(S)} can’t believe it.`), block: plan.wall ? T('Top baraja çarptı.', 'It hits the wall.') : T('Son anda araya giren savunma topu blokladı.', 'Blocked at the last moment.') }[out] || '', 'miss');
        if (out === 'post') bubble(T('DİREK!', 'POST!'), ball, '#111');
        if (out === 'miss' && LIVE) { pendingRestart = { kind: 'GOALKICK', side: def() }; lastLoser = att; }
        // top fiziği: direkten / kaleciden / savunmadan seken top gerçek bir hızla geri döner
        const sg = RND() < .5 ? -1 : 1, kp2 = live(def()).find(p => p.pos === 'KL');
        if (out === 'post') { flight = null; ball.vx = -dir[att] * (8 + RND() * 5); ball.vy = sg * (2 + RND() * 6); ball.vz = 2.2; }
        if (out === 'block') { flight = null; ball.vx = -dir[att] * (3 + RND() * 4); ball.vy = sg * (3 + RND() * 5); ball.vz = 2.4; }
        if (out === 'save') {
          if (kp2 && !b.header && RND() < .5) { stopBall(); holder = kp2; lastLoser = att; e3('catch', { p: pid(kp2) }); } // kaleci topu kontrol etti
          else { flight = null; ball.vx = -dir[att] * (4 + RND() * 4); ball.vy = sg * (6 + RND() * 5); ball.vz = 3 + RND() * 2; }
        }
      }
    }
    function showFlash(big, small, col, g) { if (v3 && g) { v3.goalCard({ side: g.side, num: g.num, name: small, min: g.min, sc: g.sc, team: g.team }); return; } const f = q('.m2d-flash'); f.classList.toggle('goal', !!g);
      // yayın grafiği: gol anında ışık süpürmesi ve alt bant (forma no, golcü, takım, skor, dakika)
      f.innerHTML = `<b style="--c:${col}">${esc(big)}</b><span>${esc(small)}</span>` + (g ? `<div class="m2d-l3" style="--c:${col}"><i style="color:${lum(col) > 150 ? '#111' : '#fff'};text-shadow:none">${esc(g.num || '')}</i><p><strong>${esc(small)}</strong><small>${esc(g.team || '')} · ${esc(g.min || '')}</small></p><em>${esc(g.sc || '')}</em></div>` : ''); f.hidden = true; void f.offsetWidth; f.hidden = false; }
    function endBeat(b) {
      if (b.k === 'pass' || b.k === 'carry') {
        holder = b.to;
        if (b.k === 'pass') {
          // Catch the ball at the receiver's feet, not behind them.
          const gap = dist(holder, ball);
          if (diagnostics) { const entry = diagnostics.passes[diagnostics.passes.length - 1]; if (entry) { entry.end = performance.now(); entry.receptionGap = gap; } }
          if (gap < 1.4) e3('touch', { p: pid(holder), bx: ball.x, by: ball.y, z: ball.z });
          flight = null; ball.vx = v3 ? (holder.mx || 0) * 1.05 : 0; ball.vy = v3 ? (holder.my || 0) * 1.05 : 0; ball.tc = .25; // ilk dokunuş: top alıcının ayağında / kafasında durur
        }
      }
      if (b.k === 'foul') { const red = b.card === 'R'; if (b.card) beats.unshift({ k: 'card', p: b.fouler, red, dogso: b.dogso, d: 1.5 }); beats.splice(b.card ? 1 : 0, 0, { k: 'call', fn: () => { if (red && b.fouler) startLeaving(b.fouler); const spot = b.foulSpot || AF(b.victim); setPiece(foulRestart(spot), spot, plan.out); plan.stage = 'over'; return []; } }); }
      if (b.k === 'shot') { if (b.out === 'corner') { beats = [{ k: 'hold', d: .24, txt: T('Kornere çıktı.', 'Out for a corner.') }, { k: 'call', fn: () => { setPiece('CORNER', null, plan.out); plan.stage = 'over'; return []; } }]; } else beats = [{ k: 'result', d: b.out === 'goal' ? (v3 ? 5.2 : 3.4) : v3 ? 1.5 : .8, out: b.out, header: b.header, curve: b.curve, fk: b.fk, pen: b.pen }]; plan.stage = 'over'; }
      if (b.k === 'card') setState('CARD_SHOWN');
      if (b.k === 'regroup') { let snapped = false; P.h.concat(P.a).forEach(p => { if (p.goal && !p.off && !p.leaving && Math.hypot(p.goal.x - p.x, p.goal.y - p.y) > 1.2) { p.x = p.goal.x; p.y = p.goal.y; snapped = true; } p.goal = null; }); if (snapped) seg++; }
      if (b.k === 'stray') { pendingRestart = b.restart; lastLoser = b.restart.side === att ? def() : att; plan.stage = 'over'; beats = []; if (b.restart.kind === 'THROWIN') ars[ball.y < H / 2 ? 1 : 0].flag = clk() + 1200; }
      if (b.k === 'offside') { const S = b.who; pendingRestart = { kind: 'FREEKICK', side: def(), spot: { x: clamp(S ? S.x : ball.x, 2, W - 2), y: clamp(S ? S.y : ball.y, 2, H - 2) } }; lastLoser = att; plan.stage = 'over'; beats = []; }
      if (b.k === 'tackle') { pendingRestart = { kind: 'FREEKICK', side: att, spot: { x: clamp(b.victim.x, 2, W - 2), y: clamp(b.victim.y, 2, H - 2) } }; lastLoser = def(); plan.stage = 'over'; beats = []; }
      if (b.k === 'aim') fx.aim = null;
      if (diagnostics && (b.k === 'win' || (b.k === 'lose' && b.by && !b.clear))) (diagnostics.takes = diagnostics.takes || []).push(+dist(b.by, ball).toFixed(2));
      if (b.k === 'win') { holder = b.by; b.by.run = null; b.by.tx = b.by.x; b.by.ty = b.by.y; stopBall(); e3('touch', { p: pid(holder), bx: ball.x, by: ball.y, z: ball.z }); }
      if (b.k === 'lose') { holder = b.by && !b.by.off && !b.clear ? b.by : null; if (holder) stopBall(); else if (b.clear) { kick3(b.by, ball.z > 1.1 ? 'head' : 'shot', { x: ball.x - dir[att] * 10, y: ball.y }, { pk: 'clear', eylem: 'uzaklastirma' }); flight = null; ball.vx = -dir[att] * (11 + RND() * 5); ball.vy = v3 ? Math.sign(34 - ball.y || 1) * RND() * 6 : (RND() - .5) * 12; ball.vz = 6.5; } plan.stage = 'over'; beats = []; if (b.by) { b.by.tx = b.by.x; b.by.ty = b.by.y; } lastLoser = att; }
      if (b.k === 'result') { plan.stage = 'over'; beats = []; }
    }
    let api0 = null, minTxt = '1', curMin = 1, momentum = 50, lastLoser = null, ended = false, celebrate = null, goalAt = -1e9;
    function filler() { // canlı mod: olay yokken top dolaşımı
      const side = lastLoser ? (lastLoser === 'h' ? 'a' : 'h') : (RND() * 100 < momentum ? 'h' : 'a'); lastLoser = null;
      return { side, min: curMin, kind: 'idle', out: 'lost', kickoff: needReset };
    }
    // canlı mod: skor / kart metni, olay sahada gerçekleştiği anda yazılır (hiç oynanmazsa klip biterken)
    function fireShow(c) { if (c && c.onShow) { const f = c.onShow; c.onShow = null; later(() => { try { f(); } catch (e) {} }); } }
    function nextClip() {
      const prev = clips[ci]; fireShow(prev); if (prev && prev.cb) { const f = prev.cb; prev.cb = null; later(() => setTimeout(f, 0)); }
      ci++; if (!clips.slice(ci).some(x => x.kind !== 'idle')) cutIdle = false;
      if (phase === 'BITTI' || phase === 'KAPALI') return; if (ci >= clips.length) { if (LIVE && !ended) clips.push(filler()); else return fullTime(); }
      setupClip(clips[ci]); startBeat();
    }
    /* --------- maç evresi (tek durum makinesi): ILK → DEVRE → IKINCI → BITTI → KAPALI ---------
       Kariyer halftime()/resume()/end() ile, bağımsız maç o.clock ile sürer. BITTI'den sonra yeni olay ve yeni kare isteği olmaz. */
    let phase = 'ILK', outro = 0; const CK = LIVE && o.clock ? { t: 0, m: 0, add: 0, w: 0, min: o.clock.gercek ? 60 : +o.clock.dakika || 6, ara: +o.clock.ara || 5 } : null;
    const skorYaz = () => score[0] + '–' + score[1];
    function clockStep(dt, wall) {
      if (!CK || phase === 'BITTI' || phase === 'KAPALI') return;
      if (phase === 'DEVRE') { if (!CK.dur && (CK.w += wall) >= CK.ara) api0.resume(); return; }
      if (paused) return; CK.t += dt; const son = phase === 'ILK' ? 45 : 90, bas = son - 45, dk = bas + CK.t / CK.min;
      if (dk < son) { const m = Math.floor(dk) + 1; if (m !== CK.m) { CK.m = m; api0.setMin(m); } return; }
      if (!CK.add) { CK.add = clamp(1 + Math.round((CK.stop || 0) / 6) + (son === 90 ? 1 : 0), 1, son === 90 ? 6 : 4); com(son, T(`Dördüncü hakem ${CK.add} dakika ilave süreyi gösterdi`, `${CK.add} added minutes`)); }
      const e = Math.floor(dk - son) + 1; if (e !== CK.e && e <= CK.add + 2) { CK.e = e; CK.m = son; api0.setMin(son, son + '+' + e); }
      // düdük: süre dolunca, gol pozisyonu yarım bırakılmadan
      const kritik = api0.busy() || (state === 'PLAYING' && (ball.x < 22 || ball.x > W - 22)) || !!flight; if (dk - son >= CK.add && (!kritik || dk - son >= CK.add + 2.5 && !api0.busy())) { CK.t = 0; CK.e = 0; CK.add = 0; CK.stop = 0; if (phase === 'ILK') api0.halftime(); else { ended = true; fullTime(); } }
    }
    function liveFullTime() {
      if (phase === 'BITTI' || phase === 'KAPALI') return; phase = 'BITTI'; ended = true; outro = 3; clips.length = Math.min(clips.length, Math.max(0, ci)); beats = []; beat = null; FL = null; holder = null; flight = null; plan && (plan.stage = 'over'); P.h.concat(P.a).forEach(p => { p.run = null; p.wall = false; });
      whistle(); setState('FULLTIME'); const s = score.slice();
      later(() => { q('.m2d-min').textContent = T('MS', 'FT'); q('.m2d-sc').textContent = s[0] + ' – ' + s[1]; if (v3) { v3.setMin(T('MS', 'FT')); v3.setScore(s[0], s[1]); } });
      com(90, T(`Maç sona erdi: ${o.home.name} ${s[0]} – ${s[1]} ${o.away.name}`, `Full time: ${o.home.name} ${s[0]} – ${s[1]} ${o.away.name}`), 'end');
      if (diagnostics) diagnostics.done = true; ov.querySelector('.m2d').classList.add('ft'); if (o.onEnd) later(() => o.onEnd(s));
    }
    function fullTime() {
      if (LIVE) return liveFullTime();
      flushDeferred(true);
      cancelAnimationFrame(raf); score = [o.gh, o.ga]; q('.m2d-sc').textContent = o.gh + ' – ' + o.ga; q('.m2d-min').textContent = T('MS', 'FT'); setState('PLAYING');
      com(90, T(`Maç sona erdi: ${o.home.name} ${o.gh} – ${o.ga} ${o.away.name}`, `Full time: ${o.home.name} ${o.gh} – ${o.ga} ${o.away.name}`), 'end');
      if (diagnostics) diagnostics.done = true; ov.querySelector('.m2d').classList.add('ft');
      if (v3) v3.render(performance.now()); else draw(); const b = q('[data-k=next]'); b.textContent = T('Devam ▶', 'Continue ▶'); b.classList.add('pr'); q('[data-k=end]').hidden = true; q('[data-k=spd]').hidden = true;
      b.onclick = close; b.focus();
    }
    function close() { if (closed) return; closed = true; phase = 'KAPALI'; flushDeferred(true); clips.forEach(fireShow); if (v3) { v3.dispose(); v3 = null; } cancelAnimationFrame(raf); ov.remove(); if (!EMBED) document.body.classList.remove('m2d-open'); document.removeEventListener('keydown', onKey); onDone && onDone(); }
    function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); ci = clips.length; fullTime(); } }
    if (!EMBED) document.addEventListener('keydown', onKey);

    /* ================= AÇIK OYUN MOTORU (3D) =================
       Gol pozisyonları arasındaki bütün oyun gerçek zamanlı ajanlarla oynanır; hiçbir şey süre dolunca olmaz.
       Taşıyıcı topu dokunuşlarla sürer, her an boşluk arar, pas verir ya da beden koyar. Top yalnız fiziksel temasla el değiştirir:
       pas arası, ayakta müdahale, kayarak müdahale, kontrol hatası ya da sahipsiz topa ilk varan. */
    let FL = null;
    const ss2 = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const flowNew = () => ({ t: 0, rcv: null, kicker: null, kt: 9, think: .3, since: 0, dir: null, sp: 4, aim: 0, cd: new Map(), tried: new Map(), lunge: 1, lungeOn: 0, sup: 0, last: null, gk: 0, foulT: 20, slide: null, calm: 0 });
    const headOf = p => p.hd == null ? (p.hd = dir[p.side] > 0 ? 0 : Math.PI) : p.hd, turnTo = (p, a, rate, dt) => { const d = Math.atan2(Math.sin(a - headOf(p)), Math.cos(a - headOf(p))), m = rate * dt; p.hd += clamp(d, -m, m); return Math.abs(d) - m; }, offAng = (p, t) => { const a = Math.atan2(t.y - p.y, t.x - p.x); return Math.abs(Math.atan2(Math.sin(a - headOf(p)), Math.cos(a - headOf(p)))); };
    // pas güvenliği: topun yol üstündeki her noktaya varış anı, rakiplerin oraya varış anıyla karşılaştırılır (sn; + güvenli)
    function passSafety(a, b, TT, foes, lob) { const L = dist(a, b) || 1, mu = lob ? .34 : wet ? .22 : .32, n = 1 - Math.exp(-mu * TT); let m = 2; for (let k = 1; k <= 8; k++) { const u = k / 8; if (lob && u < .82) continue; const x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u), tb = -Math.log(1 - Math.min(.999, u * n)) / mu; for (const d of foes) { const vx = d.mx || 0, vy = d.my || 0, q = Math.hypot(d.x + vx * .25 - x, d.y + vy * .25 - y), t = .2 + Math.max(0, q - .85) / 6.6; if (t - tb < m) m = t - tb; } } return m; }
    const passTime = (L, lob) => clamp(L / (lob ? 15.5 + L * .09 : clamp(9 + L * .36, 10.4, 17.5)), .22, 3);
    function flightPos(t) { // topun t sn sonraki yeri
      if (ball.fz) return tahmin(t);
      let x = ball.x, y = ball.y, z = ball.z, vx = ball.vx, vy = ball.vy;
      if (flight) { const f = flight, q = Math.min(f.T, f.t + t), u = (1 - Math.exp(-f.mu * q)) / f.n, v = 1 - u; x = v * v * f.x0 + 2 * v * u * f.c.x + u * u * f.d.x; y = v * v * f.y0 + 2 * v * u * f.c.y + u * u * f.d.y; const h = f.hops.find(k => q <= k.t1 + 1e-6); if (h) { const r = q - h.t0; z = Math.max(0, h.a + h.vz * r - .5 * GRAV * r * r); } else z = 0;
        t = f.t + t - f.T; if (t <= 0) return { x, y, z }; const e = f.mu * Math.exp(-f.mu * f.T) / f.n; vx = 2 * (f.d.x - f.c.x) * e; vy = 2 * (f.d.y - f.c.y) * e; }
      const m = (1 - Math.exp(-.32 * t)) / .32; return { x: x + vx * m, y: y + vy * m, z: flight ? 0 : Math.max(0, z + ball.vz * t - .5 * GRAV * t * t) };
    }
    function meet(p, sp) { // oyuncunun topla buluşabileceği en erken nokta
      const r = p.pos === 'KL' ? 1.1 : .6, react = Math.hypot(p.mx || 0, p.my || 0) > 3 ? .03 : .15; let b = null; for (let t = .05; t < 3.6; t += .12) { b = flightPos(t); if (b.z < 1.15 && Math.hypot(b.x - p.x, b.y - p.y) <= sp * Math.max(0, t - react) + r) return { x: b.x, y: b.y, t }; } return { x: b.x, y: b.y, t: 4 };
    }
    function takeBall(p, why, why2) { // ilk dokunuş: topun hızı söner, top koşu yönüne açılır
      const sw = p.side !== att, S = FL; holder = p; flight = null; if (sw) { S.kayip = S.t; att = p.side; P.h.concat(P.a).forEach(q => { q.run = null; q.gecKos = null; }); S.sup = 0; S.lunge = 1.1 + RND() * .7; }
      const v = Math.hypot(ball.vx, ball.vy), sp = Math.hypot(p.mx || 0, p.my || 0), tek = getAttrs(p).dribbling || 70, yk = ball.z, bas = nearest(p.side === 'h' ? 'a' : 'h', p)[0], bd = bas ? dist(bas, p) : 9, bagil = Math.hypot(ball.vx - (p.mx || 0), ball.vy - (p.my || 0)), loose = clamp((v - 13) * .05 + (75 - tek) * .008, 0, .8) * RND();
      // kontrol türü: geliş yüksekliği, bağıl hız, baskı ve teknik belirler; kötü kontrol gerçek ikinci top olur
      const tur = yk > .95 ? 'gogus' : yk > .42 ? 'uyluk' : bd < 2.6 && bas ? 'disa' : 'yumusat', kac = p.pos === 'KL' ? 0 : clamp((bagil - 11) * .022 + (74 - tek) * .006 + (bd < 1.8 ? .07 : 0) + (yk > .42 ? .06 : 0) + (wet ? .03 : 0), .008, .34);
      if (!why2 && RND() < kac) { const q = Math.atan2(ball.vy, ball.vx) + (RND() - .5) * 1.7, hv = clamp(bagil * .2, 1.5, 3.4); e3('touch', { p: pid(p), bx: ball.x, by: ball.y, z: ball.z, first: 1, tur: 'kacir', left: leftFoot(p) }); ball.vx = Math.cos(q) * hv; ball.vy = Math.sin(q) * hv; ball.vz = yk > .42 ? 1.2 : .6; ball.spn = 0; S.last = p.side; S.kicker = p; S.kt = .3; S.rcv = null; holder = null; if (sw) att = p.side; S.tried.set(p, S.t); if (diagnostics || obs) S.kacan = (S.kacan || 0) + 1; if (RND() < .4) com(curMin, T(`${tn(p)} kontrol edemedi, top açıldı`, `${tn(p)} can’t control it`)); return; }
      let ux = sp > .8 ? p.mx / sp : dir[att], uy = sp > .8 ? p.my / sp : 0; if (tur === 'disa') { const kx = (p.x - bas.x) / (bd || 1), ky = (p.y - bas.y) / (bd || 1), g = clamp((2.6 - bd) * .7, 0, 1.2); ux += kx * g; uy += ky * g; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; } let ilk = 1; if (p.pos !== 'KL' && tur !== 'disa' && bd > 2.4) { const A = AFs(p.side, p), G = Math.hypot(105 - A.x, 34 - A.y) || 1, w = clamp((bd - 2.4) / 3, .35, 1), kx = (105 - A.x) / G * dir[p.side], ky = AFs(p.side, { x: 0, y: 1 }).y > AFs(p.side, { x: 0, y: 0 }).y ? (34 - A.y) / G : -(34 - A.y) / G; ux = ux * (1 - .8 * w) + kx * w; uy = uy * (1 - .8 * w) + ky * w; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; } if (p.pos !== 'KL' && sp > .8) { const c = (ux * p.mx + uy * p.my) / sp; ilk = clamp(.58 + .42 * c, .28, 1); } /* yarım dönüşle alır: ilk dokunuş boş alana, kaleye doğru */ ball.vx = ux * ((sp * .92 + .55) * ilk + loose * 1.8) + (RND() - .5) * loose * 2; ball.vy = uy * ((sp * .92 + .55) * ilk + loose * 1.8) + (RND() - .5) * loose * 2; ball.wy = ball.vx / RB; ball.wx = -ball.vy / RB; ball.vz = 0; ball.spn = 0; if (ball.z > .3) ball.vz = -1;
      e3('touch', { p: pid(p), bx: ball.x, by: ball.y, z: ball.z, first: 1, tur, left: (ball.x - p.x) * -Math.sin(headOf(p)) + (ball.y - p.y) * Math.cos(headOf(p)) < 0 }); S.rcv = null; S.since = 0; S.dir = sp > .8 || bd > 2.4 ? { x: ux, y: uy } : null; S.aim = 0; S.last = p.side; S.tried.clear(); S.gk = 0; p.run = null;
      const near = nearest(def(), p)[0]; S.prep = null; S.tc = .2; S.sp = clamp(sp * .9, 1.6, 6.8); S.cap = Math.max(2.2, sp * .88); if (p.pos === 'KL') { S.hold = 1.1 + RND() * 2.6; S.gkMode = null; S.birak = null; S.ayakla = 0; S.sut = null; } S.think = p.pos === 'KL' ? 9 : near && dist(near, p) < 3 ? .14 + RND() * .18 : .6 + RND() * .85;
      if (sw && why) com(curMin, why);
    }
    function flowKick(p, at, kind, to) { // vuruş: hedef, yetenek ve baskıya göre sapar
      const L = dist(ball, at), at0 = getAttrs(p), near = nearest(p.side === 'h' ? 'a' : 'h', p)[0], pr = near ? clamp(1 - dist(near, p) / 3, 0, 1) : 0, err = L * (.005 + (88 - Math.min(88, at0.passing || 72)) * .0006 + pr * .014) * (kind === 'lob' || kind === 'cross' ? 1.35 : 1), q = RND() * 6.28, e = err * Math.sqrt(-Math.log(1 - RND() * .98)) * .8, d = { x: at.x + Math.cos(q) * e, y: at.y + Math.sin(q) * e };
      const lob = kind === 'lob' || kind === 'cross' || kind === 'clear', v = lob ? 15.5 + L * .09 : clamp(9 + L * .36, 10.4, 17.5), TT = passTime(L, lob), hit = strike(p, d, kind === 'clear' ? 'lob' : kind); kick3(p, lob ? 'shot' : 'pass', d, { ...hit.x, to: to ? pid(to) : -1, pk: kind });
      if (FL) FL.as = { p, t: FL.t }; holder = null; launch(d, TT, { air: lob, ctrl: hit.ctrl, spin: hit.spin, drop: kind === 'lob' || kind === 'clear', zEnd: kind === 'cross' ? 1.6 : lob ? .3 : 0 });
      const S = FL; S.kasit = 1; S.sut = null; S.rcv = to || null; S.kicker = p; S.kt = 0; S.last = p.side; S.tried.clear(); if (to) to.run = null; S.off = to && AF(to).x > onsideX(att) + .25 ? to : null; if (S.off) plan.offX = AF({ x: onsideX(att), y: 0 }).x; p.run = null;
      if (to && RND() < .5) com(curMin, T(`${tn(p)} → ${tn(to)}`, `${tn(p)} finds ${tn(to)}`));
    }
    function laneMargin(a, b, v, foes) { let m = 9; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; for (const d of foes) { const u = clamp(((d.x - a.x) * dx + (d.y - a.y) * dy) / (L * L), .04, 1), q = Math.hypot(a.x + dx * u - d.x, a.y + dy * u - d.y) - .8 - 3.1 * Math.max(0, L * u / v - .2); if (q < m) m = q; } return m; }
    function flowThink(h) {
      const S = FL, a = AF(h), foes = live(def()).filter(p => p.pos !== 'KL'), nd = foes.length ? Math.min(...foes.map(d => dist(d, h))) : 9, front = foes.some(d => { const q = AF(d); return q.x > a.x - .5 && q.x < a.x + 8 && Math.abs(q.y - a.y) < 4.5; }), st = styleOf(att), pass = getAttrs(h).passing || 72; let best = null;
      for (const m of live(att)) { if (m === h || (m.pos === 'KL' && (a.x > 30 || nd > 3.5))) continue; const L0 = dist(h, m); if (L0 < 5 || L0 > 48 || AF(m).x > onsideX(att) + .1) continue;
        const ms = Math.hypot(m.mx || 0, m.my || 0), runner = ms > 4 && (m.mx || 0) * dir[att] > 2;
        for (const lob of L0 > 20 ? [false, true] : [false]) for (const into of runner ? [1, 1.7] : [1]) {
          const T0 = passTime(L0, lob) * into, t = { x: clamp(m.x + (m.mx || 0) * T0 * .9, 2, W - 2), y: clamp(m.y + (m.my || 0) * T0 * .9, 2, H - 2) }, L = dist(h, t), TT = passTime(L, lob), q = AF(t), ang = offAng(h, t); const topuk = ang > 2.35 && L < 9 && nd < 3.2 && !lob && into === 1 && (getAttrs(h).dribbling || 70) > 72; if (q.x > 99 || (ang > 2.05 && !topuk)) continue;
          const mg = passSafety(h, t, TT, foes, lob), late = Math.max(0, dist(m, t) / 7.4 - TT); if (mg < (lob ? 0 : .03) || late > .45) continue; // rakip önce varıyorsa ya da arkadaş yetişemiyorsa o pas atılmaz
          const space = Math.min(8, ...foes.map(d => dist(d, t))), gain = (q.x - a.x) / 26;
          let v = 1.1 * gain + .06 * space + .5 * Math.min(mg, .6) - Math.abs(L - 13) / 60 - (lob ? .3 : 0) - late * .5 - (topuk ? .5 : Math.max(0, ang - .9) * .75) + RND() * .16; if (a.x > 60 && q.x < a.x - 5) v -= .9; if (st === 'kisa' && L < 17) v += .15; if (st === 'uzun' && L > 25) v += .3; if (st === 'kanat' && Math.abs(q.y - 34) > 20) v += .15; if (lob && pass < 70) v -= .2; if (m.pos === 'KL') v -= .6; if (S.kicker === m && S.since < 2) v -= .25;
          if (!best || v > best.v) best = { v, m, t, lob, L, ang, topuk, thr: into > 1 && !lob };
        } }
      const hold = (S.tek ? .15 : .2) + (front ? -.14 : .34) - clamp((3.4 - nd) * .32, 0, .85) - S.since * .12 + (has(h, 'SPEED_DRIBBLER') ? .18 : 0);
      if (a.x < 20 && nd < 2.4 && (!best || best.v < .1)) { const t = AF({ x: a.x + 38, y: a.y < 34 ? 10 : 58 }), to = nearest(att, t, [h])[0]; if (offAng(h, t) < 1.9) { com(curMin, T(`${tn(h)} tehlikeyi uzaklaştırdı`, `${tn(h)} clears the danger`)); flowKick(h, t, 'clear', to); return; } }
      if (a.x > 80 && Math.abs(a.y - 34) > 14) { const box = live(att).filter(m => m !== h && AF(m).x > 82 && Math.abs(AF(m).y - 34) < 13 && AF(m).x <= onsideX(att) + .3).map(m => ({ m, s: Math.min(...foes.map(d => dist(d, m))) })).sort((x, y) => y.s - x.s)[0]; if (box && (box.s > 1.3 || a.x > 92) && (a.x > 87 || RND() < .3)) { const m = box.m, q = AF(m), t = AF({ x: clamp(q.x + 1.5, 84, 98), y: q.y }); if (a.x > 91 && RND() < .45 && offAng(h, m) < 2.05) { const g = AF({ x: clamp(q.x - .5, 84, a.x - 1), y: q.y }); com(curMin, T(`${tn(h)} geri çıkardı!`, `${tn(h)} cuts it back!`)); flowKick(h, g, 'geri', m); return; } if (offAng(h, t) < 1.9) { com(curMin, T(`${tn(h)} ortayı açtı…`, `${tn(h)} swings the cross in…`)); flowKick(h, t, 'cross', m); return; } } }
      if (o.freeShots && a.x > 74) { const L = Math.hypot(105 - a.x, 34 - a.y), xg = xgOf(a), acik = !foes.some(d => { const q = AF(d), u = ((q.x - a.x) * (105 - a.x) + (q.y - a.y) * (34 - a.y)) / (L * L); return u > .05 && u < .9 && Math.hypot(a.x + (105 - a.x) * u - q.x, a.y + (34 - a.y) * u - q.y) < .7; });
        if (L < 28 && offAng(h, AF({ x: 105, y: 34 })) < 1.25 && RND() < (CK && CK.min > 30 ? .4 : 1) * clamp(xg * 5 + (acik ? .22 : -.03) + (nd > 2 ? .06 : 0) + (L > 21 ? -.14 : 0) + ((getAttrs(h).shooting || 70) - 74) * .004, .01, .92)) { flowShot(h); return; } }
      if (best && best.v > hold) { if (best.topuk) flowKick(h, best.t, 'topuk', best.m); else if (best.ang < 1.05 || (S.sp < 2.5 && best.ang < 1.15) || (S.tek && best.ang < 1.3 && best.L < 18)) flowKick(h, best.t, best.lob ? 'lob' : best.thr ? 'through' : 'pass', best.m); else if (!S.tek) { S.prep = { m: best.m, until: S.t + 1.05 }; e3('niyet', { p: pid(h), to: pid(best.m) }); } } // önce gövdesini açar, sonra vurur
    }
/* ŞUT REÇETELERİ — v: çıkış hızı (m/s), y/d: yatay/dikey hata (rad, orta seviye oyuncu), yan/ust: falso (rad/s), zH: hedef yükseklik aralığı */
    const SUT = {
      ust: { v: [25, 32], y: .050, d: .042, yan: 6, ust: -10, zH: [.4, 1.9], ad: ['sert vurdu', 'strikes it hard'] },
      plase: { v: [18, 23], y: .030, d: .026, yan: 46, ust: 4, zH: [.25, 1.3], ad: ['uzak köşeye plase bıraktı', 'curls it to the far corner'] },
      gelisine: { v: [20, 27], y: .052, d: .046, yan: 14, ust: 6, zH: [.2, 1.1], ad: ['gelişine vurdu', 'hits it first time'] },
      vole: { v: [22, 30], y: .078, d: .070, yan: 8, ust: 14, zH: [.4, 1.8], ad: ['vole vurdu', 'volleys'] },
      yarimvole: { v: [21, 28], y: .064, d: .060, yan: 8, ust: 10, zH: [.3, 1.5], ad: ['yarım vole vurdu', 'half-volleys'] },
      burun: { v: [19, 24], y: .045, d: .030, yan: 0, ust: 0, zH: [.1, .5], ad: ['burun vurdu', 'toe-pokes'] },
      asirtma: { v: [11, 15], y: .036, d: .045, yan: 0, ust: -30, zH: [1.2, 1.9], ad: ['kaleciyi aşırtmak istedi', 'tries the chip'] },
      penalti: { v: [22, 28], y: .030, d: .030, yan: 14, ust: 0, zH: [.2, 1.7], ad: ['penaltıyı kullandı', 'takes the penalty'] },
      frikik: { v: [23, 28], y: .034, d: .030, yan: 58, ust: 26, zH: [1.3, 2.2], ad: ['barajın üstünden vurdu', 'bends it over the wall'] },
      kafa: { v: [11, 16], y: .110, d: .085, yan: 0, ust: 0, zH: [.2, 1.6], ad: ['kafayı vurdu', 'heads it'] } };
    // konumdan gol olasılığı: uzaklık ve kale açısı (karar için; sonucu belirlemez)
    function xgOf(a) { const dx = Math.max(.5, 105 - a.x), y = a.y - 34, L = Math.hypot(dx, y), an = Math.abs(Math.atan2(7.32 * dx, dx * dx + y * y - 13.4)); return clamp(1 / (1 + Math.exp(1.6 + .13 * L - 2.1 * (an > 0 ? an : Math.PI + an))), .005, .9); }
    const sutIst = { h: { sut: 0, isabet: 0, xg: 0 }, a: { sut: 0, isabet: 0, xg: 0 } };
    function flowShot(h, tip, zor) { // şut, savunma ve kaleci teması golü gerçekten belirler; sonuç listesi yoktur
      const S = FL, a = AFs(h.side, ball), at0 = getAttrs(h), usta = at0.shooting || (at0.dribbling || 70) * .5 + (at0.passing || 70) * .5, kp = live(h.side === 'h' ? 'a' : 'h').find(p => p.pos === 'KL'), k = kp ? AFs(h.side, kp) : { x: 104, y: 34 }, L = Math.hypot(105 - a.x, 34 - a.y), rk = nearest(h.side === 'h' ? 'a' : 'h', h)[0], nd = rk ? dist(rk, h) : 9, sp = Math.hypot(h.mx || 0, h.my || 0), dar = Math.abs(a.y - 34) > (105 - a.x) * 1.25;
      if (!tip) tip = ball.z > 1.15 ? 'kafa' : ball.z > .35 ? 'vole' : S.since < .2 && ball.sek && ball.vz > 0 ? 'yarimvole' : S.since < .2 && Math.hypot(ball.vx, ball.vy) > 5 ? 'gelisine' : k.x < 99 && L < 20 && L > 7 && 105 - k.x > 5 && RND() < .5 ? 'asirtma' : L < 8 && (dar || nd < 1.2) ? 'burun' : L > 19 ? (RND() < .72 ? 'ust' : 'plase') : RND() < (has(h, 'FINESSE_SHOT') ? .7 : .48) ? 'plase' : 'ust';
      const R = SUT[tip], sol = Math.abs(headOf(h)) > 1.57 ? 1 : 1, yn = (ball.x - h.x) * -Math.sin(headOf(h)) + (ball.y - h.y) * Math.cos(headOf(h)), ayak = tip === 'kafa' ? false : Math.abs(yn) > .22 ? yn < 0 : leftFoot(h), zayif = tip !== 'kafa' && ayak !== leftFoot(h);
      // hedef: kaleciden uzak köşe; plase uzak direği arar
      const ust = GY1 - k.y, alt = k.y - GY0, kose = tip === 'plase' && Math.abs(a.y - 34) > 5 ? (a.y < 34 ? 1 : -1) : ust > alt + (RND() - .5) * 2.6 ? 1 : -1, pay = .45 + RND() * .7, hy = kose > 0 ? GY1 - pay : GY0 + pay, hz = lerp(R.zH[0], R.zH[1], RND() * RND() * .6 + RND() * .4), g = AFs(h.side, { x: 105, y: hy });
      const hata = 1.05 * (1 + (76 - usta) * .022) * (zayif ? 1.45 : 1) * (1 + clamp(1.6 - nd, 0, 1.4) * .45) * (1 + Math.max(0, sp - 4) * .07) * (wet ? 1.08 : 1), v = lerp(R.v[0], R.v[1], RND()) * (zayif ? .88 : 1) * (1 + (usta - 75) * .003) * (tip === 'asirtma' ? clamp(L / 13, .85, 1.35) : tip === 'plase' && L < 10 ? .9 : 1), ys = kose * dir[h.side] * (R.yan > 20 ? -1 : (RND() - .5) * 2) * R.yan * (.7 + RND() * .6);
      const gz0 = zor && AFs(h.side, { x: 105, y: 34 + (zor.y || 0) }), b = zor ? fizikVur({ x: gz0.x, y: gz0.y, z: zor.z == null ? .5 : zor.z }, zor.v || v, zor.yan || 0, zor.ust || 0, 0, 0) : fizikVur({ x: g.x, y: g.y, z: hz }, v, ys, R.ust, R.y * hata, R.d * hata), hiz = Math.hypot(b.vx, b.vy, b.vz);
      att = h.side; S.sut = { p: h, side: h.side, t: S.t, tip, v: hiz, xg: xgOf(a) }; sutIst[h.side].sut++; sutIst[h.side].xg += S.sut.xg;
      kick3(h, tip === 'kafa' ? 'head' : 'shot', { x: g.x, y: g.y }, { eylem: tip === 'kafa' ? 'kafa' : 'sut', pk: 'sut', tek: tip, left: zor && zor.sol != null ? !!zor.sol : ayak, how: tip === 'plase' || tip === 'gelisine' ? 'iç' : tip === 'burun' ? 'burun' : 'üst', kmh: Math.round(hiz * 3.6), m: Math.round(L), dir: Math.atan2(b.vx, b.vy), spin: clamp(ys / 60, -1, 1), v: hiz }); if (sonVurus) sonVurus.bekle = 0;
      holder = null; serbestBirak(b.vx, b.vy, b.vz, b.wx, b.wy, b.wz); S.rcv = null; S.kicker = h; S.kt = 0; S.last = h.side; S.kasit = 0; S.tried.clear(); S.prep = null; S.off = null; h.run = null; if (hiz > 21) ball.trail = [{ x: ball.x, y: ball.y }]; photoFlash(dir[h.side] > 0 ? 'R' : 'L', 3);
      com(curMin, T(`${tn(h)} ${R.ad[0]}!`, `${tn(h)} ${R.ad[1]}!`));
    }
    // gol: topun çizgiyi geçtiği sabit adımda bir kez yazılır, kutlama ve santra aynı kayıttan başlar
    function flowGol(side) {
      const S = FL, z = S.sut && S.sut.side === side ? S.sut.p : null, G = z || (S.kicker && S.kicker.side === side ? S.kicker : nearest(side, ball)[0]), as = S.as && S.as.p !== G && S.as.p.side === side && S.t - S.as.t < 9 ? S.as.p : null; att = side; if (S.sut) sutIst[side].isabet++; plan.shooter = G; plan.assister = as; plan.out = 'goal'; plan.c = { side, min: curMin, kind: 'idle', out: 'goal', sc: G.name, as: as && as.name }; FL = null; holder = null; if (CK) CK.stop = (CK.stop || 0) + 4;
      beats = [{ k: 'result', d: v3 ? 5.2 : 3.4, out: 'goal', header: S.sut && S.sut.tip === 'kafa', curve: S.sut && S.sut.tip === 'plase' }]; beat = null; startBeat();
    }
    const CALIM = { beden: 'vücut çalımı', makas: 'makas', kroke: 'iç-dış', marsilya: 'Marsilya dönüşü', cek: 'topu çekerek', dur: 'dur-kalk' }, r0 = h => dist(h, ball);
    function dribble(h, dt) {
      const S = FL, a = AF(h), foes = live(def()).filter(p => p.pos !== 'KL'); let nd = 99, nf = null; foes.forEach(d => { const q = dist(d, h); if (q < nd) { nd = q; nf = d; } });
      if ((S.aim -= dt) <= 0) { S.aim = nd < 4 ? .16 : .3; let bs = -99, bd = S.dir; const cx = S.dir ? S.dir.x : dir[att], cy = S.dir ? S.dir.y : 0;
        const G0 = Math.hypot(105 - a.x, 34 - h.y) || 1, kg = ss2(34, 70, a.x); // kendi sahasında ileri, rakip sahada doğrudan kaleye
        for (let i = 0; i < 32; i++) { const th = i * .19635, ux = Math.cos(th), uy = Math.sin(th), fx = ux * dir[att], px = a.x + fx * 7, py = h.y + uy * 7, kale = (G0 - Math.hypot(105 - px, 34 - py)) / 7; let s = lerp(fx, kale, .25 + .75 * kg) * (a.x > 62 ? 1.45 : 1.05) + .42 * (ux * cx + uy * cy);
          { let b1 = 9, b2 = 9; for (const d of foes) { const vx = d.mx || 0, vy = d.my || 0; b1 = Math.min(b1, Math.hypot(h.x + ux * 5 - d.x - vx * .5, h.y + uy * 5 - d.y - vy * .5)); b2 = Math.min(b2, Math.hypot(h.x + ux * 11 - d.x - vx, h.y + uy * 11 - d.y - vy)); } s += Math.min(b1, 6) * .11 + Math.min(b2, 8) * .055; } if (kale < -.1 && nd > 2.2) s -= .75; // baskı yoksa kaleye sırt dönmez
          if (py < 3 || py > H - 3) s -= 1.6; if (px > 100 || px < 4) s -= 1.6;
          for (const d of foes) { const rx = d.x + (d.mx || 0) * .25 - h.x, ry = d.y + (d.my || 0) * .25 - h.y, t = rx * ux + ry * uy; if (t < -.6 || t > 11) continue; const pp = Math.abs(rx * uy - ry * ux); s -= (a.x > 62 ? 1.8 : 2.3) * Math.exp(-pp * pp / 3.4) * (1 - Math.max(0, t) / 12); }
          if (S.dir && ux * cx + uy * cy > .98) s += .22; /* kararını sürdürür, zikzak çizmez */ if (s > bs) { bs = s; bd = { x: ux, y: uy, s }; } } S.dir = bd; S.open = bs; }
      if (S.prep) { const m = S.prep.m; if (S.t > S.prep.until || m.off) S.prep = null; else { const l = dist(m, h) || 1; S.dir = { x: (m.x - h.x) / l, y: (m.y - h.y) / l }; if (offAng(h, m) < .7) S.think = Math.min(S.think, 0); } }
      const A0 = accOf(h), D = S.dir || { x: dir[att], y: 0 }, top = Math.min(8.3, dribSp(h) * .98), front = foes.some(d => { const rx = d.x - h.x, ry = d.y - h.y, t = rx * D.x + ry * D.y; return t > 0 && t < 7.5 && Math.abs(rx * D.y - ry * D.x) < 2.6; });
      // tempo kademeleri: kısa süreli dalgalanma yok; kademe en az .9 sn korunur, hız insan ivmesiyle değişir
      const chased = nd < 2.4 && nf && ((nf.x - h.x) * D.x + (nf.y - h.y) * D.y) < 0, g0 = S.prep ? 2.8 : chased ? top : front ? 4.2 : a.x < 35 && nd > 9 ? 3.8 : S.since > 1 ? top * .92 : 4.8; if (S.pace == null || chased || S.prep || S.t - (S.pt || 0) > 1.5) { if (S.pace == null || Math.abs(g0 - S.pace) > .5) { S.pace = g0; S.pt = S.t; } } S.sp += clamp(S.pace - S.sp, -4.2 * dt, 3.1 * dt);
      // vücut çalımı: karşıdan gelen savunmacıya omuz atılır, ters yöne çıkılır; yiyen savunmacının ağırlığı yanlış ayakta kalır
      S.cl = (S.cl == null ? 1.2 : S.cl) - dt;
      if (S.calim) { const c = S.calim, u = S.t - c.t0; S.aim = Math.max(S.aim, .1); S.dir = c.D;
        if (c.tur === 'dur') S.sp += clamp((u < c.sure * .62 ? 1.1 : top) - S.sp, -11 * dt, 9 * dt);
        if (c.ara && u >= c.ara) { c.ara = 0; const v = c.tur === 'marsilya' ? S.sp * .9 + 1 : 3.2; ball.vx = c.d.x * v; ball.vy = c.d.y * v; e3('touch', { p: pid(h), bx: ball.x, by: ball.y, z: 0, tur: c.tur === 'marsilya' ? 'taban' : 'ic' }); }
        if (u >= c.sure) { S.calim = null; S.dir = c.d; S.aim = .55; S.sp = Math.min(top, S.sp + (c.gecti ? 1.3 : .5)); S.pace = top; S.pt = S.t; S.tc = 0; if (c.gecti && c.nf && !c.nf.off) { c.nf.stunUntil = clk() + 480; S.cd.set(c.nf, S.t + 1); e3('stumble', { p: pid(c.nf), hafif: 1 }); if (RND() < .45) com(curMin, T(`${tn(h)} ${CALIM[c.tur]} ile ${tn(c.nf)}'i geçti`, `${tn(h)} beats ${tn(c.nf)}`)); } else if (!c.gecti) S.lunge = Math.min(S.lunge, .05); } }
      // çalım: karşıdan gelen savunmacıya; tür hıza, alana, açıya ve tekniğe göre seçilir
      if (!S.calim && S.cl <= 0 && !S.prep && nf && r0(h) < .95 && nd > 1.25 && nd < 3.5 && S.sp > 1.4 && ((nf.x - h.x) * D.x + (nf.y - h.y) * D.y) / nd > .6) { const at0 = getAttrs(h), tk = at0.dribbling || 70, usta = clamp((tk - 52) / 38, .12, .95) * (has(h, 'SPEED_DRIBBLER') ? 1.3 : 1); S.cl = .7;
        if (RND() < usta * (a.x > 55 ? .8 : a.x > 30 ? .5 : .15)) { const sol = { x: D.x * .66 - D.y * .75, y: D.x * .75 + D.y * .66 }, sag = { x: D.x * .66 + D.y * .75, y: -D.x * .75 + D.y * .66 }, bos = q => { const x = h.x + q.x * 5, y = h.y + q.y * 5, A = AF({ x, y }); return Math.min(6, ...foes.map(d => Math.hypot(d.x - x, d.y - y))) + (Math.hypot(105 - a.x, 34 - a.y) - Math.hypot(105 - A.x, 34 - A.y)) * .35 - (y < 2 || y > H - 2 ? 6 : 0); }, bl = bos(sol), br = bos(sag), sg = bl > br ? 1 : -1, z = RND();
          const tur = Math.max(bl, br) < 1.6 && nd < 2.2 ? 'cek' : S.sp > 5 ? (z < .5 ? 'beden' : z < .8 && nd > 2 ? 'makas' : 'kroke') : nd < 2 ? (z < .4 ? 'kroke' : z < .62 && tk > 74 ? 'marsilya' : z < .85 ? 'cek' : 'beden') : z < .42 ? 'makas' : z < .62 ? 'dur' : z < .84 ? 'beden' : 'kroke', sure = { beden: .3, makas: tk > 80 && nd > 2.6 ? .78 : .46, kroke: .42, marsilya: .8, cek: .5, dur: .6 }[tur];
          let d = sg > 0 ? sol : sag; if (tur === 'cek') { const n = Math.cos(1.95), m = Math.sin(1.95) * sg; d = { x: D.x * n - D.y * m, y: D.x * m + D.y * n }; } const df = getAttrs(nf).defending || 70;
          S.calim = { tur, t0: S.t, sure, D: { x: D.x, y: D.y }, d, nf, ara: tur === 'marsilya' ? .42 : tur === 'kroke' ? .24 : 0, gecti: RND() < clamp(.5 + (tk - df) * .014, .15, .85) }; S.cl = 2.6 + RND() * 1.6;
          const yx = -D.y * sg, yy = D.x * sg; if (tur === 'kroke') { ball.vx = D.x * S.sp * .7 - yx * 1.9; ball.vy = D.y * S.sp * .7 - yy * 1.9; } else if (tur === 'marsilya') { ball.vx = D.x * S.sp * .45; ball.vy = D.y * S.sp * .45; } else if (tur === 'cek') { ball.vx = d.x * 1.6 + D.x * .4; ball.vy = d.y * 1.6 + D.y * .4; } else if (tur === 'makas') { ball.vx = D.x * (S.sp + .35); ball.vy = D.y * (S.sp + .35); }
          e3('calim', { p: pid(h), s: -sg, tur, sure, bx: ball.x, by: ball.y }); } }
      // topa dokunuş: top ayağın yanındayken yeni yöne itilir; hızlı koşuda uzun, baskıda kısa dokunuş
      const bx = ball.x - h.x, by = ball.y - h.y, r = Math.hypot(bx, by), ahead = bx * D.x + by * D.y, bv = ball.vx * D.x + ball.vy * D.y; S.tc = (S.tc || 0) - dt;
      if (!(S.calim && S.calim.tur !== 'beden') && r < .7 && S.tc <= 0 && ball.z < .5 && (ahead < .5 || bv < S.sp * .8)) { let sv = Math.min(S.sp, Math.hypot(h.mx || 0, h.my || 0) + .9) /* gerçek hızına göre iter, hedef hızına göre değil */ + (nd < 2.6 ? .7 : S.sp > 6 ? 1.35 : 1.0); let ux = D.x, uy = D.y; if (nf && nd < 1.9) { const kx = (h.x - nf.x) / nd, ky = (h.y - nf.y) / nd, g = (1.9 - nd) * .55; ux += kx * g; uy += ky * g; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; } { // bir dokunuşta dönebileceği açı hıza bağlıdır: hızlı koşan önce frenler, topu kademeli çevirir
          const hv0 = Math.hypot(h.mx, h.my); if (hv0 > 1.8) { const mx = h.mx / hv0, my = h.my / hv0, q = Math.atan2(mx * uy - my * ux, mx * ux + my * uy), enc = clamp(3.1 / hv0 - .02 * hv0, .34, 2.6); if (Math.abs(q) > enc) { const c = Math.cos(Math.sign(q) * enc), n = Math.sin(Math.sign(q) * enc); ux = mx * c - my * n; uy = mx * n + my * c; S.sp = Math.min(S.sp, Math.max(2, hv0 * (Math.abs(q) > 1.2 ? .55 : .78))); S.fren = S.t; } } }
        ball.vx = ux * sv; ball.vy = uy * sv; ball.vz = 0; ball.z = 0; const dn = Math.abs(Math.atan2(uy * Math.cos(headOf(h)) - ux * Math.sin(headOf(h)), ux * Math.cos(headOf(h)) + uy * Math.sin(headOf(h)))), tek = getAttrs(h).dribbling || 70;
        // dokunuş türü ve sıklığı: baskıda sık ve kısa, boş alanda ileri itip yakalama, yavaşlarken taban, yön değişirken dış/karşı ayak
        const tur = S.sp < 2.4 && S.pace < S.sp ? 'taban' : dn > .7 ? (dn > 1.5 ? 'cek' : 'dis') : S.sp > 6 && nd > 5 ? 'it' : 'ic', hata = (1 - clamp(tek / 100, .4, .97)) * (nd < 2 ? .5 : .28) * (RND() + RND() - 1), hv = Math.hypot(h.mx, h.my), svF = S.fren === S.t ? (sv = Math.min(sv, Math.max(1.6, hv * .72 + .3))) : 0, uy0 = hv > .8 ? Math.acos(clamp((ux * h.mx + uy * h.my) / hv, -1, 1)) : 0, kes = ss2(.3, 1.5, uy0) /* keskin dönüş: top ayak altında kısa çekilir, oyuncu önce frenler */, k2 = (tur === 'it' ? 1.12 : tur === 'taban' ? .8 : 1) * lerp(1, Math.min(1, (1.5 + Math.max(0, hv * Math.cos(uy0)) * .7) / sv), kes); if (kes > .1) S.sp = Math.min(S.sp, lerp(S.sp, Math.max(2, hv * .55), kes)); ball.vx = (ux * Math.cos(hata) - uy * Math.sin(hata)) * sv * k2; ball.vy = (ux * Math.sin(hata) + uy * Math.cos(hata)) * sv * k2;
        S.sonD = S.t; S.tc = tur === 'it' ? .42 : nd < 2.6 ? .27 : .32; S.ayak = tur === 'dis' || tur === 'cek' ? !S.ayak : S.ayak == null ? leftFoot(h) : S.ayak; e3('touch', { p: pid(h), bx: ball.x, by: ball.y, z: 0, tur }); }
      const gx = ball.x + ball.vx * .12 - D.x * .35 - h.x, gy = ball.y + ball.vy * .12 - D.y * .35 - h.y, g = Math.hypot(gx, gy) || 1, v = Math.min(runSp(h), S.sp * clamp(1 + (g - .25) * .5, .9, 1.55) + clamp(g - .5, 0, 1.2)) * (g < .25 ? g * 4 : 1); /* top açılınca hızlanıp yetişir */ if (g > .6) { const c = Math.min(4.2, 3 * g), m0 = runSp(h) * 1.03; let ax = ball.vx + gx / g * c, ay = ball.vy + gy / g * c; const m = Math.hypot(ax, ay); if (m > m0) { ax *= m0 / m; ay *= m0 / m; } steer(h, ax, ay, 7.5, dt); } /* açılan topa: topun hızıyla birlikte farkı kapatır, üstünden koşup geçmez */ else steer(h, gx / g * v, gy / g * v, Math.min(7.5, A0.a), dt); { const sv = Math.hypot(h.mx, h.my); turnTo(h, sv > 1.2 ? Math.atan2(h.my, h.mx) : Math.atan2(D.y, D.x), sv > 4 ? 6 : 4.5, dt); } h.tx = h.x; h.ty = h.y; h.x = clamp(h.x, .3, W - .3); h.y = clamp(h.y, .3, H - .3);
      if (r > 3.2) { holder = null; S.rcv = h; S.kicker = null; } // topu açtı: artık sahipsiz
    }
    // kaleci: topu göğsünde tutar, birkaç adım yürür, sahayı kolaçan eder; yakındaki boş arkadaşa elle atar ya da topu bırakıp degajla vurur
    /* ================= KALECİ DURUM MAKİNESİ =================
       BEKLE (açı daraltma, keeperAI) → GÖR (tepki süresi, perde) → YÜKLEN → UÇ / ÇÖMEL → TEMAS → YERDE → TOPARLAN.
       Yalnız topun gözlenen hızını kullanır; taahhüt edilen hamle havada değişmez (sekme olursa yetişemez). */
    const kaleciOf = s => live(s).find(p => p.pos === 'KL');
    function kaleciDusun() {
      const S = FL, u = S.sut; if (S.dal && S.t > S.dal.bit) S.dal = null; if (!u || holder || S.dal) return; const d = dir[u.side], kp = kaleciOf(u.side === 'h' ? 'a' : 'h'); if (!kp || (kp.stunUntil && clk() < kp.stunUntil)) return;
      if (u.tg == null) { const rx = ball.x, ry = ball.y; let perde = 0; for (const p of live('h').concat(live('a'))) { if (p === u.p || p === kp) continue; const L = dist(kp, ball) || 1, q = ((p.x - rx) * (kp.x - rx) + (p.y - ry) * (kp.y - ry)) / (L * L); if (q > .08 && q < .95 && Math.hypot(rx + (kp.x - rx) * q - p.x, ry + (kp.y - ry) * q - p.y) < .55) perde++; }
        u.perde = perde; u.tg = u.tip === 'penalti' ? .03 : .185 + (82 - (kp.r || 75)) * .0025 + Math.min(.16, perde * .055) + RND() * .045; if (u.tip === 'penalti') u.yon = RND() < .5 ? 1 : -1; }
      if (S.t - u.t < u.tg) return; let t = 0, b = null; for (t = .02; t < 1.7; t += .02) { const q = tahmin(t); if ((q.x - kp.x) * d >= -.3) { b = q; break; } } if (!b) return;
      let y = b.y, z = b.z; if (Math.abs(y - 34) > 4.7 || z > 3.0) { if (t < .3) u.izle = 1; return; }
      if (u.yon) { const l = y - kp.y; if (Math.abs(l) > .7 && Math.sign(l) !== u.yon) { y = kp.y - l * .8; z = .5; } }
      const lat = y - kp.y, al = Math.abs(lat), sg = Math.sign(lat) || 1, yakin = dist(u.p, kp) < 7.5; if (t > .75 && al > .55) return; // henüz erken: yan adımla yer alır, taahhüt etmez
      const tip = al < .55 ? (z < .55 ? 'yere' : z < 1.45 ? 'gogus' : z < 2.12 ? 'ust' : 'asir') : yakin && t < .38 ? (z < .75 ? 'ayak' : 'acil') : t < .24 && z < .7 && al < 1.05 ? 'ayak' : al < 1.15 && z < .8 ? 'cokus' : z < .6 ? 'alcak' : z < 1.5 ? 'orta' : 'kose';
      const ucus = tip === 'alcak' || tip === 'orta' || tip === 'kose' || tip === 'cokus', R = ucus ? Math.min(3.1, 1.12 + 4.5 * Math.max(0, t - .15)) : tip === 'ayak' ? 1.05 : tip === 'acil' ? .95 : .7, er = Math.min(al, R), zl = ucus ? 2.55 - .22 * er : tip === 'asir' ? 2.72 : tip === 'ust' ? 2.3 : 2, zE = clamp(z, .1, zl), dur = clamp(t * .88, .26, .62);
      S.dal = { p: kp, tip, ucus, tv: S.t + t, y: kp.y + sg * er, z: zE, x: b.x, al, sg, bit: S.t + t + (ucus ? 1.05 : .4) }; kp.stunUntil = clk() + (t + (ucus ? 1.05 : .3)) * 1000; kp.run = null; const face = Math.atan2(ball.x - kp.x, ball.y - kp.y);
      if (ucus) S.yat = { p: kp, y0: kp.y, y1: kp.y + sg * clamp(er - .55, .3, 1.9), t0: S.t + t + .1, t1: S.t + t + .8 }; if (ucus) e3('dive', { p: pid(kp), at: Math.max(.02, t - dur), dur, z: zE, sx: b.x, sy: S.dal.y, face, s: Math.sign(lat * -Math.sin(face)) || 1, tur: tip }); else e3('kurtar', { p: pid(kp), at: t, z: zE, sx: b.x, sy: S.dal.y, face, s: Math.sign(lat * -Math.sin(face)) || 1, tur: tip });
    }
    // dokunulmasa kaleye girer miydi? (isabetli şut istatistiği)
    function cerceve(d) { const b = kopya(ball), X = d > 0 ? W + RB : -RB; for (let i = 0; i < 150 && (X - b.x) * d > 0; i++) fizikAdim(b, .02); return b.y > GY0 && b.y < GY1 && b.z < YB; }
    function kaleciTemas(x0, y0, z0) { // eldiven / gövde topa gerçekten değerse kurtarış olur
      const S = FL, u = S.sut, kp = kaleciOf(u.side === 'h' ? 'a' : 'h'), d = dir[u.side]; if (!kp || u.gecti) return false; const D = S.dal && S.dal.p === kp ? S.dal : null, X = D ? D.x : kp.x - d * .2; if ((x0 - X) * d > 0 || (ball.x - X) * d <= 0) return false;
      u.gecti = 1; const q = (X - x0) / (ball.x - x0 || 1e-9), y = lerp(y0, ball.y, q), z = lerp(z0, ball.z, q), tip = D ? D.tip : 'govde', e = D ? Math.hypot(y - D.y, z - D.z) : Math.abs(y - kp.y), R = D ? (D.ucus ? .33 : tip === 'acil' ? .62 : tip === 'ayak' ? .4 : .5) : .36; if (e > R || z > 2.85 || (!D && z > 1.85)) return false;
      const hv = Math.hypot(ball.vx, ball.vy, ball.vz), el = getAttrs(kp).defending || kp.r || 75, tut = ({ gogus: 1.0, yere: .96, ust: .86, cokus: .82, alcak: .62, orta: .62, kose: .16 }[tip] || 0) - Math.max(0, hv - 15) * .034 - (D ? D.al * .06 : 0) - (wet ? .12 : 0) + (el - 75) * .006 - e / R * .12;
      ball.x = X; ball.y = y; ball.z = z; if (cerceve(d)) sutIst[u.side].isabet++; S.last = kp.side; S.kicker = null; S.rcv = null; S.tried.clear(); if (diagnostics || obs) (S.kurt = S.kurt || []).push(tip);
      if (RND() < tut) { u.sonuc = 'tuttu'; stopBall(); holder = kp; takeBall(kp, '', 1); stopBall(); FL.gkBekle = D && D.ucus ? .9 : .1; e3('catch', { p: pid(kp), bx: X, by: y, z, tur: tip }); com(curMin, T(`${tn(kp)} topu tuttu`, `${tn(kp)} holds it`)); S.sut = null; return true; }
      const parmak = e > R * .66, lat = Math.sign(y - kp.y) || 1; u.sonuc = 'celdi'; let vx, vy, vz; if (z > 1.95 || tip === 'asir') { vx = d * (4 + RND() * 3); vy = lat * RND() * 3; vz = 4.6 + RND() * 1.6; } else if (parmak) { vx = ball.vx * .62; vy = ball.vy * .5 + lat * (4 + RND() * 4); vz = ball.vz * .4 + RND() * 1.6; } else { vx = -d * hv * (.1 + RND() * .18); vy = lat * (hv * .2 + 2 + RND() * 3); vz = .8 + RND() * 2; }
      serbestBirak(vx, vy, vz, 0, 0, 0); e3('celme', { p: pid(kp), bx: X, by: y, z, tur: tip, parmak: parmak ? 1 : 0, uzuv: tip === 'ayak' ? 'ayak' : 'el' });
      com(curMin, parmak ? T(`${tn(kp)} parmaklarının ucuyla dokundu!`, `${tn(kp)} gets fingertips to it!`) : T(`${tn(kp)} çeldi, top hâlâ oyunda!`, `${tn(kp)} parries — still in play!`)); return true;
    }
    /* KALECİ DAĞITIMI: tasi → (yuvarla | hand | ayak | punt | yarim). Degajda top bırakılır, serbest düşer ve ayak temas anı düşüşten çıkar. */
    function keeperHold(k, dt) {
      const S = FL, d = dir[k.side], out = { x: d > 0 ? 11 : W - 11, y: lerp(k.y, 34, .3) }, far = dist(k, out), foes = live(def()).filter(p => p.pos !== 'KL'), baski = Math.min(...foes.map(f => dist(f, k)), 40);
      if (S.gkBekle > 0) { S.gkBekle -= dt; steer(k, 0, 0, 6, dt); S.hold = Math.max(S.hold, .5); ball.x += (k.x - ball.x) * Math.min(1, dt * 3); ball.y += (k.y - ball.y) * Math.min(1, dt * 3); ball.z = Math.max(.2, ball.z); return; }
      if (S.ayakla) return ayaklaOyna(k, dt, foes, baski);
      const busy = S.gkMode; S.hold -= dt; const v = busy === 'punt' || busy === 'yarim' ? 2.9 : busy ? .5 : far > 1 && S.hold > .3 ? 1.5 : 0, l = far || 1, kos = busy === 'punt' || busy === 'yarim'; steer(k, kos ? d * v : (out.x - k.x) / l * v, kos ? 0 : (out.y - k.y) / l * v, 5, dt); k.tx = k.x; k.ty = k.y; turnTo(k, S.gkTo && busy ? Math.atan2(S.gkTo.y - k.y, S.gkTo.x - k.x) : d > 0 ? 0 : Math.PI, 3.5, dt); if (kos) k.hd = Math.atan2(Math.sin(headOf(k)), Math.cos(headOf(k)));
      const hx = Math.cos(k.hd), hy = Math.sin(k.hd), sol = leftFoot(k), yx = hy * (sol ? 1 : -1), yy = -hx * (sol ? 1 : -1);
      if (S.birak) { // top elden çıktı: serbest düşüş, el hızını taşır
        ball.vz -= GRAV * dt; ball.z += ball.vz * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; if (ball.z <= 0) { ball.z = 0; ball.vz = -ball.vz * (wet ? .5 : .6); S.birak.sek++; }
        const vur = busy === 'yarim' ? S.birak.sek === 1 && ball.vz > 0 && ball.z > .07 : ball.vz < 0 && ball.z < .25; if (vur) degaj(k, busy); return; }
      const q = Math.min(1, dt * (busy === 'yuvarla' ? 20 : 14)), tk = kos ? clamp(1 - S.gkt / .55, 0, 1) : 0, on = .36 + tk * .16, alc = busy === 'yuvarla' ? .74 * (1 - clamp(S.gkt / .5, 0, 1)) : 0; ball.x += (k.x + hx * on + yx * tk * .12 - ball.x) * q; ball.y += (k.y + hy * on + yy * tk * .12 - ball.y) * q; ball.z += (1.18 - tk * .1 - alc - ball.z) * q; ball.vx = ball.vy = ball.vz = 0;
      if (!busy) { if (baski < 3 && S.hold > .7) S.hold = .7; if (S.hold > 0) return;
        const mates = live(k.side).filter(m => m !== k).map(m => ({ m, L: dist(m, k), s: Math.min(...foes.map(f => dist(f, m))), g: passSafety(k, m, dist(k, m) / 12, foes, false) })), yk = mates.filter(q => q.L > 7 && q.L < 19 && q.s > 5 && q.g > .3).sort((a, b) => b.s - a.s)[0], orta = mates.filter(q => q.L >= 17 && q.L < 38 && q.s > 5.5 && q.g > .1).sort((a, b) => b.s + AFs(k.side, b.m).x * .05 - a.s - AFs(k.side, a.m).x * .05)[0], st = styleOf(k.side), yogun = foes.filter(f => AFs(k.side, f).x < 36).length >= 4; let mod = S.zorla || null, z = RND();
        if (!mod) mod = st === 'uzun' || (yogun && !yk) ? (z < .62 ? 'punt' : 'yarim') : yk && z < .5 ? 'yuvarla' : yk && z < .68 ? 'birakpas' : orta && z < .9 ? 'hand' : yk ? 'yuvarla' : z < .6 ? 'punt' : 'yarim'; S.zorla = null;
        const pool = live(k.side).filter(m => ['FV', 'KN', 'OS'].includes(m.pos) && AF(m).x <= onsideX(k.side) && dist(m, k) > 25), uzak = () => wpick(pool.length ? pool : live(k.side).filter(m => m !== k), m => m.pos === 'FV' ? 2 : 1), en = mates.slice().sort((a, b) => a.L - b.L);
        S.gkTo = mod === 'yuvarla' || mod === 'birakpas' ? (yk || en[0]).m : mod === 'hand' ? (orta || en[Math.min(3, en.length - 1)]).m : uzak(); if (mod === 'birakpas') { S.ayakla = 1; S.ayT = .9; S.gkMode = null; ball.z = 1.0; e3('birak', { p: pid(k), pas: 1 }); return; } S.gkMode = mod; S.gkt = mod === 'hand' ? .42 : mod === 'yuvarla' ? .5 : .55; return; }
      if ((S.gkt -= dt) > 0) return; const m = S.gkTo, t = { x: clamp(m.x + (m.mx || 0) * .8, 3, W - 3), y: clamp(m.y + (m.my || 0) * .8, 4, H - 4) };
      if (kos) { S.birak = { sek: 0 }; ball.vx = (k.mx || 0) * 1.12 + hx * .35; ball.vy = (k.my || 0) * 1.12 + hy * .35; ball.vz = 0; e3('birak', { p: pid(k), tur: busy }); return; }
      const L = dist(k, t), yuv = busy === 'yuvarla'; kick3(k, 'gkthrow', t, { left: false, to: pid(m), pk: yuv ? 'yuvarla' : 'elle', eylem: 'elle', tek: busy, dir: Math.atan2(t.x - k.x, t.y - k.y) }); holder = null; if (yuv) { const v = clamp(3.2 + L * .52, 6, 12), c = (t.x - ball.x) / (dist(ball, t) || 1), n = (t.y - ball.y) / (dist(ball, t) || 1); serbestBirak(c * v, n * v, -.2, -n * v / RB, c * v / RB, 0); } else launch(t, clamp(L / 14, .5, 2.4), { air: true, z0: 1.75, drop: L > 24, zEnd: 0 }); com(curMin, yuv ? T(`${tn(k)} yerden yuvarladı`, `${tn(k)} rolls it out`) : T(`${tn(k)} elle uzun attı`, `${tn(k)} throws it long`)); dagitti(k, m);
    }
    function dagitti(k, m) { const S = FL; S.rcv = m; S.kicker = k; S.kt = 0; S.last = k.side; S.tried.clear(); S.off = null; if (m) m.run = null; S.gkMode = null; S.birak = null; S.ayakla = 0; S.sut = null; }
    function degaj(k, tur) { const S = FL, m = S.gkTo, u0 = AFs(k.side, m), L = clamp(dist(k, m), 32, 58), yon = Math.atan2(m.y - k.y, m.x - k.x), h = { x: k.x + Math.cos(yon) * L, y: clamp(k.y + Math.sin(yon) * L, 5, H - 5), z: 1.2 }, sek = S.birak.sek, yarim = tur === 'yarim', v = clamp(17 + L * .19 + (yarim ? 1 : 0), 22, 29), b = fizikVur(h, v, (RND() - .5) * 8, yarim ? -6 : -14, .05, .04);
      kick3(k, 'shot', h, { left: leftFoot(k), to: pid(m), pk: 'degaj', eylem: 'degaj', tek: yarim ? 'yarimvole' : 'degaj', sekme: sek, dir: Math.atan2(b.vx, b.vy), v }); if (sonVurus) sonVurus.bekle = 0; holder = null; serbestBirak(b.vx, b.vy, b.vz, b.wx, b.wy, b.wz); com(curMin, yarim ? T(`${tn(k)} yarım vole degaj yaptı`, `${tn(k)} drop-kicks it long`) : T(`${tn(k)} degajla ileri gönderdi`, `${tn(k)} punts it upfield`)); dagitti(k, m); }
    // geri pas ve yerden oyun kurma: kaleci elini kullanmaz; baskı varsa uzaklaştırır
    function ayaklaOyna(k, dt, foes, baski) { const S = FL; S.ayT -= dt; if (ball.z > 0 || ball.vz > 0) { ball.vz -= GRAV * dt; ball.z += ball.vz * dt; if (ball.z <= 0) { ball.z = 0; ball.vz = ball.vz < -1.5 ? -ball.vz * .3 : 0; } } const hx = Math.cos(headOf(k)), hy = Math.sin(headOf(k)), r = dist(k, ball); ball.vx *= Math.exp(-2.4 * dt); ball.vy *= Math.exp(-2.4 * dt); ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      const m = S.gkTo && baski > 5 ? S.gkTo : null, he = m || { x: k.x + dir[k.side] * 30, y: k.y < 34 ? 12 : 56 }; turnTo(k, Math.atan2(he.y - k.y, he.x - k.x), 4, dt); const gx = ball.x - hx * .42 - k.x, gy = ball.y - hy * .42 - k.y, g = Math.hypot(gx, gy), sp = Math.min(2.8, g * 4); steer(k, g > .05 ? gx / g * sp : 0, g > .05 ? gy / g * sp : 0, 6, dt); k.tx = k.x; k.ty = k.y;
      if (ball.z > .12 || r > .75 || (S.ayT > 0 && baski > 4) || offAng(k, he) > .5) return; if (m) { flowKick(k, { x: m.x + (m.mx || 0) * .5, y: m.y + (m.my || 0) * .5 }, 'pass', m); com(curMin, T(`${tn(k)} ayağıyla kısa oynadı`, `${tn(k)} plays it short`)); } else { const to = nearest(k.side, AF({ x: 45, y: he.y }))[0]; flowKick(k, AFs(k.side, { x: AFs(k.side, k).x + 40, y: AFs(k.side, he).y }), 'clear', to); com(curMin, T(`${tn(k)} baskı altında uzaklaştırdı`, `${tn(k)} clears under pressure`)); } S.ayakla = 0; S.gkTo = null; }
    function flowTackle(dt) { // en yakın savunmacı karşılar, uygun anda ayağını uzatır ya da kayar
      const S = FL, h = holder, d = pressing[def()]; if (!h || !d || h.pos === 'KL') return; const now = S.t, bd = dist(d, ball), hd = dist(d, h), att1 = getAttrs(h), def1 = getAttrs(d), hs = Math.hypot(h.mx || 0, h.my || 0);
      if (S.slide) { const s = S.slide; if (now >= s.t) { S.slide = null; if (dist(s.d, ball) < 1.9 && holder === s.h) { if (RND() < s.p) knock(s.d, s.h, 1); else if (S.foulT <= 0 && RND() < .4) return flowFoul(s.h, s.d); } } return; }
      if ((S.lunge -= dt) <= 0) { S.lungeOn = .5; S.lunge = 1.5 + RND() * 1.5; } S.lungeOn -= dt; const cd = S.cd.get(d) || 0; if (now < cd || (d.stunUntil && clk() < d.stunUntil)) return;
      const ds = Math.hypot(d.mx || 0, d.my || 0), skill = ((def1.defending || 70) - (att1.dribbling || 70)) * .007, mom = (def() === 'h' ? 1 : -1) * (momentum - 50) * .002, behind = ((d.x - h.x) * (h.mx || 0) + (d.y - h.y) * (h.my || 0)) < 0 ? -.13 : 0;
      if (hs > 5 && ds > 4.5 && bd > 1.4 && bd < 2.6 && RND() < dt * .26) { S.slide = { t: now + .3, d, h, p: clamp(.46 + skill + mom + behind, .15, .8) }; S.cd.set(d, now + 3); e3('slide', { p: pid(d), dir: Math.atan2(ball.x + (h.mx || 0) * .3 - d.x, ball.y + (h.my || 0) * .3 - d.y) }); d.stunUntil = clk() + 1350; return; }
      if (bd < 1.15 && S.lungeOn > 0) { S.cd.set(d, now + .9); const p = clamp(.36 + skill + mom + behind + (dist(h, ball) > .95 ? .2 : 0), .1, .85); if (RND() < p) knock(d, h, 0); else { kick3(d, 'tackle', ball, { left: false, dir: Math.atan2(ball.x - d.x, ball.y - d.y), miss: 1 }); if (S.foulT <= 0 && RND() < .16) return flowFoul(h, d); d.stunUntil = clk() + 620; S.dir = null; S.aim = 0; if (RND() < .3) com(curMin, T(`${tn(h)}, ${tn(d)}'i geçti`, `${tn(h)} goes past ${tn(d)}`)); } }
    }
    function knock(d, h, slide) { // müdahale: top boşa çıkar, iki takım da peşine düşer
      const S = FL, ax = ball.x - d.x, ay = ball.y - d.y, l = Math.hypot(ax, ay) || 1, q = Math.atan2(ay, ax) + (RND() - .5) * 1.5, v = slide ? 6.5 + RND() * 3.5 : 3.6 + RND() * 2.6; if (!slide) kick3(d, 'tackle', { x: ball.x + Math.cos(q) * 3, y: ball.y + Math.sin(q) * 3 }, { left: false, dir: Math.atan2(ax / l, ay / l) });
      holder = null; flight = null; ball.vx = Math.cos(q) * v; ball.vy = Math.sin(q) * v; ball.vz = slide ? 1.6 : 0; S.rcv = null; S.kicker = h; S.kt = 0; S.last = d.side; S.tried.clear(); h.stunUntil = clk() + (slide ? 1500 : 520); e3(slide ? 'fall' : 'stumble', { p: pid(h) }); if (diagnostics) diagnostics.pokes = (diagnostics.pokes || 0) + 1;
      com(curMin, slide ? T(`${tn(d)} kayarak müdahale etti, top boşta!`, `${tn(d)} slides in — loose ball!`) : T(`${tn(d)} ayak koydu, top boşta`, `${tn(d)} gets a foot in`));
    }
    function flowFoul(v, f) { if (o.serbest) { const a = AFs(v.side, v); att = v.side; plan.shooter = v.pos === 'KL' ? null : v; if (foulRestart(a) === 'PENALTY' || a.x > 78) { const kind = foulRestart(a) === 'PENALTY' ? 'PENALTY' : 'FREEKICK'; e3('slide', { p: pid(f), dir: Math.atan2(v.x - f.x, v.y - f.y) }); e3('fall', { p: pid(v) }); whistle(); com(curMin, T(`${tn(f)} faul yaptı!`, `Foul by ${tn(f)}!`), 'miss'); FL = null; holder = null; stopBall(); beat = null; beats = [{ k: 'hold', d: 1.1, wait: true }, { k: 'call', fn: () => { serbestDuran(kind, a); return []; } }]; startBeat(); return true; } } FL = null; beats = [{ k: 'tackle', victim: v, fouler: f, d: 1.1 }]; beat = null; holder = v; startBeat(); return true; }
    // serbest maçta duran toplar: diziliş aynı, vuruşun sonucu önceden belli değil
    function serbestDuran(kind, spotAF) {
      if (!plan.shooter || plan.shooter.off || plan.shooter.side !== att) plan.shooter = live(att).find(p => p.pos === 'FV') || live(att)[1]; plan.c = { side: att, min: curMin, kind: 'idle' }; if (CK) CK.stop = (CK.stop || 0) + 2; setPiece(kind, spotAF, 'serbest'); const c = beats[1], f = c && c.fn; if (!f) return;
      beats[1] = { k: 'call', fn: () => { const L = f().filter(b => b.k !== 'pass' && b.k !== 'shot' && b.k !== 'aim' && (b.k !== 'call' || kind !== 'CORNER')); L.push({ k: 'call', fn: () => { const S = FL = flowNew(); setState('PLAYING'); S.foulT = 12; const vur = kind === 'CORNER' ? plan.cornerTaker : plan.shooter; holder = vur; S.last = att; if (kind === 'CORNER') { const hd = plan.shooter, near = RND() < .5, h = AF({ x: near ? 99 : 96.5, y: AF(ball).y < 34 ? (near ? 31 : 38) : (near ? 37 : 30) }), en = live(att).filter(p => p !== vur && p.pos !== 'KL').sort((a, b) => dist(a, h) - dist(b, h))[0] || hd; com(curMin, T(`${tn(vur)} korneri ortaladı…`, `${tn(vur)} whips the corner in…`)); flowKick(vur, h, 'cross', en); S.off = null; }
          else { vur.hd = Math.atan2(34 - vur.y, dir[att] > 0 ? W - vur.x : -vur.x); flowShot(vur, kind === 'PENALTY' ? 'penalti' : 'frikik'); } live('h').concat(live('a')).forEach(p => { p.goal = null; }); return [{ k: 'flow', d: 1e9 }]; } }); return L; } };
    }
    function flowEnd(r) { if (r) pendingRestart = r; FL = null; beats = []; beat = null; if (plan) plan.stage = 'over'; nextClip(); }
    function flowStep(dt) {
      const S = FL; S.t += dt; S.since += dt; S.kt += dt; S.foulT -= dt; if (cutIdle || ended) { cutIdle = false; return flowEnd(); }
      if (holder && (holder.off || holder.leaving)) holder = null; if (holder && holder.side !== att) att = holder.side;
      if (S.kosu) { const k = S.kosu, p = k.p, v = S.t > k.dur ? 0 : runSp(p), a = (dir[p.side] > 0 ? 0 : Math.PI) + (S.t > k.t ? k.a : 0); p.stunUntil = clk() + 50; steer(p, Math.cos(a) * v, Math.sin(a) * v, accOf(p).a, dt); return; }
      if (S.bekleSut) { if ((S.bekleSut.t -= dt) <= 0) { const f = S.bekleSut.f; S.bekleSut = null; f(); } else if (holder && holder.pos !== 'KL') { const h = holder, sv = Math.hypot(h.mx || 0, h.my || 0); h.x += (h.mx || 0) * dt; h.y += (h.my || 0) * dt; ball.x += (h.mx || 0) * dt; ball.y += (h.my || 0) * dt; return; } }
      if (S.yat) { const Y = S.yat; if (Y.p.off || S.t > Y.t1) S.yat = null; else if (S.t > Y.t0) { const k = ss2(Y.t0, Y.t1, S.t); Y.p.y = lerp(Y.y0, Y.y1, k); Y.p.ty = Y.p.y; Y.p.my = 0; } }
      if (o.freeShots) kaleciDusun(dt);
      if (holder && holder.pos === 'KL') { keeperHold(holder, dt); if (FL !== S) return; }
      else if (holder) {
        dribble(holder, dt); if (FL !== S) return;
        if (holder) { flowTackle(dt); if (FL !== S) return; }
        if (holder && (S.think -= dt) <= 0 && dist(holder, ball) < 1.15 && S.since > .12 && !(S.t - S.sonD < .24) /* bacak geriye açılırken aynı ayak topa değemez: sürüş dokunuşu ile vuruş arası */) { S.think = .28 + RND() * .3; flowThink(holder); if (FL !== S) return; }
      }
      if (!(holder && holder.pos === 'KL')) stepBall(dt);
      if (!holder && !S.gol && !S.disari) { // sahipsiz ya da havada: her takımın en erken varanı topa gider
        const X = P.h.concat(P.a).filter(p => !p.off && !p.leaving && !(p.stunUntil && clk() < p.stunUntil) && !(p === S.kicker && (S.kt < .5 || (p.pos === 'KL' && S.kt < 12)))), M = { h: null, a: null };
        for (const p of X) { if (p.pos === 'KL' && (AFs(p.side, ball).x > 17 || Math.abs(ball.y - 34) > 21)) continue; if (dist(p, ball) > 34 && p !== S.rcv) continue; const m = meet(p, runSp(p)); m.p = p; if (p === S.rcv) m.t -= .35; if (!M[p.side] || m.t < M[p.side].t) M[p.side] = m; } S.M = M;
        for (const p of X) { const near = dist(p, ball), R = p.pos === 'KL' ? 1.25 : p === S.rcv ? 1.02 : .9; if (S.sut && ball.fz && Math.hypot(ball.vx, ball.vy) > (p.pos === 'KL' ? 8 : 13)) continue; if (near > R || ball.z > (p.pos === 'KL' ? 2.45 : 2.2) || S.t - (S.tried.has(p) ? S.tried.get(p) : -9) < (Math.hypot(ball.vx, ball.vy) < 6 ? .28 : .6)) continue; if (near > (p.pos === 'KL' ? .62 : ball.z < 1.1 ? .5 : .3) && !(ball.z < .6 && near < .8 && Math.hypot(ball.vx - (p.mx || 0), ball.vy - (p.my || 0)) < 3.2)) { const nx = ball.x + (ball.vx - (p.mx || 0)) * dt - p.x, ny = ball.y + (ball.vy - (p.my || 0)) * dt - p.y; if (Math.hypot(nx, ny) < near - .004) continue; } /* top ayağın erişeceği yere gelene kadar beklenir */ const mate = p.side === S.last, v = Math.hypot(ball.vx, ball.vy);
          if (S.off === p) { S.off = null; plan.stage = 'final'; FL = null; holder = null; beats = [{ k: 'offside', who: p, d: 1.5 }]; beat = null; startBeat(); return; }
          if (p.pos === 'KL' && S.last === p.side && S.kicker && S.kicker !== p && S.kasit && ball.z < 1) { takeBall(p, T(`${tn(p)} geri pası ayağıyla aldı`, `${tn(p)} takes the back-pass with his feet`), 1); S.ayakla = 1; S.ayT = .5 + RND() * .5; S.gkTo = (live(p.side).filter(m => m !== p && dist(m, p) > 8 && dist(m, p) < 26).map(m => ({ m, g: passSafety(p, m, passTime(dist(p, m)), live(p.side === 'h' ? 'a' : 'h'), false) })).filter(q => q.g > .15).sort((a, b) => b.g - a.g)[0] || {}).m || null; break; }
          if (p.pos === 'KL' && ball.z > 1.5 && live(p.side === 'h' ? 'a' : 'h').filter(q => dist(q, p) < 2.1).length && RND() < .72) { const d = dir[p.side], yn = Math.sign(p.y - 34 || 1), hv = 9 + RND() * 4; e3('kurtar', { p: pid(p), at: .02, z: ball.z, sx: ball.x, sy: ball.y, tur: 'yumruk', s: 1 }); e3('celme', { p: pid(p), bx: ball.x, by: ball.y, z: ball.z, tur: 'yumruk', uzuv: 'el' }); serbestBirak(d * hv, yn * (3 + RND() * 5), 4.5 + RND() * 2, 0, 0, 0); S.last = p.side; S.kicker = p; S.kt = 0; S.rcv = null; p.stunUntil = clk() + 700; com(curMin, T(`${tn(p)} yumrukla uzaklaştırdı`, `${tn(p)} punches clear`)); break; }
          if (p.pos === 'KL') { stopBall(); holder = p; takeBall(p, T(`${tn(p)} topu aldı`, `${tn(p)} gathers`), 1); stopBall(); e3('catch', { p: pid(p) }); break; }
          if (ball.z > 1.1 && ball.z < 1.42 && p.pos !== 'KL' && mate) { takeBall(p, ''); break; } // göğüs yüksekliği
          if (ball.z > 1.1) { S.tried.set(p, S.t); { const riv = live(p.side === 'h' ? 'a' : 'h').filter(q => q.pos !== 'KL' && dist(q, p) < 1.9)[0]; if (riv) e3('jump', { p: pid(riv), z: ball.z }); } const clear = p.side !== S.last || AFs(p.side, p).x < 30; if (o.freeShots && !clear) { const a = AFs(p.side, p); if (a.x > 90 && Math.abs(a.y - 34) < 11) { flowShot(p, 'kafa'); break; } } const fw = dir[p.side]; kick3(p, 'head', { x: ball.x + fw * 8, y: ball.y }, { pk: clear ? 'clear' : 'pass' }); S.kasit = 0; flight = null; ball.vx = fw * (clear ? 9 + RND() * 4 : 3 + RND() * 3); ball.vy = (RND() - .5) * 9; ball.vz = clear ? 4.5 : 1.5; S.last = p.side; S.kicker = p; S.kt = 0; S.rcv = null; if (clear) com(curMin, T(`${tn(p)} kafayla uzaklaştırdı`, `${tn(p)} heads it clear`)); break; }
          if (mate && o.freeShots && p.pos !== 'KL' && ball.z < 1 && v > 3 && S.kt > .2) { const a = AFs(p.side, p), L = Math.hypot(105 - a.x, 34 - a.y); if (L < 17 && RND() < xgOf(a) * 2.4 + .12) { holder = p; S.since = 0; flowShot(p); break; } }
          if (mate && p === S.rcv && ball.z < .35 && v < 17 && v > 3 && S.kt > .25 && RND() < (nearest(p.side === 'h' ? 'a' : 'h', p, []).some(d => dist(d, p) < 3) ? .3 : .13) * (1 + ((getAttrs(p).passing || 70) - 72) * .02)) { holder = p; S.since = 0; S.tek = 1; S.prep = null; S.sp = Math.hypot(p.mx || 0, p.my || 0); flowThink(p); S.tek = 0; if (FL !== S || !holder) break; holder = null; }
          if (mate || !S.kicker || S.kt > 2.5 || v < 5) { takeBall(p, p.side !== att ? T(`${tn(p)} boştaki topu aldı`, `${tn(p)} picks up the loose ball`) : ''); break; }
          S.tried.set(p, S.t); if (RND() < clamp(1.12 - v / 24, .3, .96)) { takeBall(p, T(`${tn(p)} araya girdi`, `${tn(p)} reads it and wins it`)); break; }
          { const c = (RND() - .5) * 1.1, k = .3, x = ball.vx; flight = null; ball.vx = (x * Math.cos(c) - ball.vy * Math.sin(c)) * k; ball.vy = (x * Math.sin(c) + ball.vy * Math.cos(c)) * k; S.last = p.side; S.kicker = p; S.kt = .2; S.rcv = null; e3('touch', { p: pid(p), bx: ball.x, by: ball.y, z: ball.z }); } }
      }
      if (S.gol) return flowGol(S.gol);
      if (S.sut && (holder || S.t - S.sut.t > 3)) S.sut = null;
      // oyun alanı dışı: top bir süre kendi hızıyla gider, sonra düdük; son dokunan takıma göre taç, korner ya da kale vuruşu
      if (S.disari) { if ((S.disari.t -= dt) <= 0) return flowEnd(S.disari.r); return; }
      if (ball.x < -RB || ball.x > W + RB || ball.y < -RB || ball.y > H + RB) { const lt = S.last || att, op = lt === 'h' ? 'a' : 'h'; holder = null; lastLoser = lt; let r; if (ball.x < -RB || ball.x > W + RB) { const sav = (ball.x < 0) === (dir.h > 0) ? 'h' : 'a'; if (lt === sav && o.serbest) { r = { kind: 'CORNER', side: op, y: ball.y }; com(curMin, T('Korner', 'Corner')); } else { r = { kind: 'GOALKICK', side: sav }; if (S.sut) com(curMin, T(`${tn(S.sut.p)} dışarı vurdu`, `${tn(S.sut.p)} is off target`), 'miss'); } } else { com(curMin, T('Top taca çıktı', 'Out for a throw-in')); r = { kind: 'THROWIN', side: op, spot: { x: clamp(ball.x, 1, W - 1), y: ball.y < 0 ? 0 : H } }; }
        if (!ball.fz) serbestBirak(ball.vx, ball.vy, ball.vz, 0, 0, 0); S.disari = { t: v3 ? .9 : .1, r }; S.rcv = null; S.M = null; }
    }
    const AFs = (s, p) => toField(s, p);
    // topsuz oyuncunun gideceği yer: rakipten uzak, pas yolu açık, kaleye yaklaştıran, arkadaşının alanını kapatmayan nokta
    function bosYer(m, h, foes, alan, mates) {
      const a = AF(m), F = foes.filter(d => d.pos !== 'KL').map(d => { const q = AF(d); return { x: q.x + (d.mx || 0) * dir[att] * .7, y: q.y + (d.my || 0) * .7 }; }), M = mates.filter(q => q !== m).map(AF).concat(alan), sek = shapeFor(m, att, h.x, h.y), ox = onsideX(att) - .6, G = q => Math.hypot(105 - q.x, 34 - q.y), g0 = G(a); let best = null, bs = -9;
      for (const r of [0, 6, 11, 17]) for (let i = 0; i < (r ? 14 : 1); i++) { const q = { x: a.x + Math.cos(i * .4488) * r, y: a.y + Math.sin(i * .4488) * r }; if (q.x > ox && r) q.x = ox; if (q.x < 4 || q.x > 99 || q.y < 3.5 || q.y > 64.5) continue; const L = Math.hypot(q.x - h.x, q.y - h.y); if (L < 6) continue; let bo = 9, yol = 9; for (const d of F) { bo = Math.min(bo, Math.hypot(d.x - q.x, d.y - q.y)); const u = clamp(((d.x - h.x) * (q.x - h.x) + (d.y - h.y) * (q.y - h.y)) / (L * L), .1, 1); yol = Math.min(yol, Math.hypot(h.x + (q.x - h.x) * u - d.x, h.y + (q.y - h.y) * u - d.y)); }
        let s = bo * .15 + Math.min(yol, 3) * .16 + (g0 - G(q)) * (m.pos === 'BK' ? .03 : .052) - Math.abs(L - 15) * .018 - Math.hypot(q.x - sek.x, q.y - sek.y) * .014 - r * .012; for (const k of M) { const d = Math.hypot(k.x - q.x, k.y - q.y); if (d < 9) s -= (9 - d) * .1; } if (s > bs) { bs = s; best = q; } }
      return best;
    }
    // topsuz oyun: destek açıları, savunma arkasına koşu, kademeli savunma ve karşılama
    function flowRuns(dt) {
      const S = FL; if (holder && (S.sup -= dt) <= 0) { S.sup = 1.7 + RND() * .9; const h = AF(holder), foes = live(def()), mates = live(att).filter(p => p !== holder && p.pos !== 'KL'); const old = new Map(mates.map(p => [p, p.run])); mates.forEach(p => { p.run = null; });
        const alan = []; mates.slice().sort((a, b) => dist(a, holder) - dist(b, holder)).slice(0, 4).forEach((m, i) => { const q = bosYer(m, h, foes, alan, mates); if (!q) return; alan.push(q); const f = toField(att, q), w = old.get(m); if (w && Math.hypot(w.x - f.x, w.y - f.y) < 6) m.run = w; else m.gecKos = { t: S.t + i * .15 + RND() * .25, r: { x: f.x, y: f.y, sp: JOG + (q.x > AF(m).x + 6 ? 1.6 : 0) } }; });
        // bindirme: top kanatta iken aynı taraftaki bek dışarıdan geçer
        if (h.x > 48 && Math.abs(h.y - 34) > 16 && holder.pos !== 'BK') { const b = mates.find(p => p.pos === 'BK' && Math.sign(AF(p).y - 34) === Math.sign(h.y - 34)); if (b && h.x - AF(b).x < 24 && RND() < .6) { const f = toField(att, { x: Math.min(97, h.x + 9), y: h.y < 34 ? 3.5 : 64.5 }); b.run = null; b.gecKos = { t: S.t + .2, r: { x: f.x, y: f.y, sp: runSp(b) } }; } }
        // hücum bölgesinde ceza sahası dolar: ön direk, arka direk, yay; koşular aynı anda başlamaz
        if (h.x > 64) { const kos = (p, x, y, sp, gec) => { if (!p || p === holder) return; const f = toField(att, { x: clamp(Math.min(x, onsideX(att) - .3), 60, 100), y }); p.gecKos = { t: S.t + gec, r: { x: f.x, y: f.y, sp } }; }, k = h.y < 34 ? 1 : -1, fv = mates.filter(p => p.pos === 'FV'), kn = mates.filter(p => p.pos === 'KN').sort((a, b) => Math.abs(AF(b).y - h.y) - Math.abs(AF(a).y - h.y)), os = mates.filter(p => p.pos === 'OS').sort((a, b) => AF(b).x - AF(a).x); kos(fv[0], Math.max(h.x + 6, 94), 34 - k * (RND() < .5 ? 2.5 : -1.5), runSp(fv[0] || holder), .1 + RND() * .5); kos(kn[0], Math.max(h.x + 3, 93), 34 + k * 6, runSp(kn[0] || holder), .3 + RND() * .8); if (h.x > 72) { kos(os[0], 86, 34 + k * 2, JOG + 1, .5 + RND() * .9); kos(os[1], 80, 34 - k * 9, JOG, .8 + RND()); } }
        const fr = mates.filter(p => (p.pos === 'FV' || p.pos === 'KN') && !p.run && !p.gecKos); if (fr.length && h.x > 30) { const r = pick(fr), q = AF(r), son = foes.filter(d => d.pos !== 'KL').map(AF), ox = onsideX(att); let by = q.y, bs = -9; for (let y = 10; y <= 58; y += 3) { const s = Math.min(8, ...son.map(d => Math.hypot(d.x - ox, (d.y - y) * 1.2))) * .2 - Math.abs(y - 34) * .016 - Math.abs(y - q.y) * .028; if (s > bs) { bs = s; by = y; } } /* iki savunmacının arasındaki boşluğa, kaleye doğru */ const f = toField(att, { x: clamp(ox - .4, 20, 99), y: by }); r.run = { x: f.x, y: f.y, sp: runSp(r) }; }
      }
      for (const p of live(att)) if (p.gecKos && S.t >= p.gecKos.t) { if (holder && holder.side === p.side && p !== holder && S.t - p.gecKos.t < .5) p.run = p.gecKos.r; p.gecKos = null; }
      const M = !holder && S.M; if (M) for (const s of ['h', 'a']) if (M[s]) { const m = M[s], p = m.p; p.run = null; p.tx = m.x; p.ty = m.y; const D = dist(p, m); p.sp = m.t < 3.5 && p === S.rcv ? clamp(D / Math.max(.15, m.t + .2) * 1.15, 3, runSp(p)) : runSp(p); p.chase = simClock; }
      const d = pressing[def()]; if (holder && d) { const gs = dir[att], k = S.lungeOn > 0 ? .1 : holder.pos === 'KL' ? 9 : 1.7, hx = holder.mx || 0, hy = holder.my || 0; d.run = null; d.tx = ball.x + hx * .3 + gs * k * .85; d.ty = ball.y + hy * .3 + (34 - ball.y) / 34 * k * .5; const far = dist(d, ball); d.sp = far > 4 ? 7.9 : S.lungeOn > 0 ? 7.6 : Math.max(4.4, Math.hypot(hx, hy) * 1.02 + .5); }
    }
    /* ================= açık oyun motoru sonu ================= */

    /* --------- ana döngü: updateMatch() + ballPhysics() --------- */
    let last = 0;
    // sürekli hızlı yol (kübik Hermite): oyuncu bir karede hızlanıp durmaz; o anki hızıyla girer, akış hızıyla çıkar
    function glide(r, b, k, out) {
      if (!b.hm) { const D = b.d, x0 = r.x, y0 = r.y, dx = b.rTo.x - x0, dy = b.rTo.y - y0, L = Math.hypot(dx, dy); let vx = r.mx || 0, vy = r.my || 0; const sp = Math.hypot(vx, vy), cap = Math.min(8.6, Math.max(L / D * 2.9 + 1, sp * .8)); if (sp > cap) { vx *= cap / sp; vy *= cap / sp; } const e = L > .8 ? Math.min(out, 6.5 * D / L) : 0; b.hm = { D, x0, y0, a: vx * D, b: vy * D, c: dx * e, d: dy * e }; }
      const h = b.hm, k2 = k * k, k3 = k2 * k, p1 = k3 - 2 * k2 + k, p2 = 3 * k2 - 2 * k3, p3 = k3 - k2, q1 = 3 * k2 - 4 * k + 1, q2 = 6 * k - 6 * k2, q3 = 3 * k2 - 2 * k;
      r.x = h.x0 + p1 * h.a + p2 * (b.rTo.x - h.x0) + p3 * h.c; r.y = h.y0 + p1 * h.b + p2 * (b.rTo.y - h.y0) + p3 * h.d;
      r.mx = (q1 * h.a + q2 * (b.rTo.x - h.x0) + q3 * h.c) / h.D; r.my = (q1 * h.b + q2 * (b.rTo.y - h.y0) + q3 * h.d) / h.D;
    }
    // hız değişimi insan sınırında kalır (m/s²)
    function steer(p, vx, vy, amax, dt) {
      const mx = p.mx || 0, my = p.my || 0, v = Math.hypot(mx, my); let dx = vx - mx, dy = vy - my;
      if (!p.name || v < 1.2 || p.pos === 'KL' || !(v3 || o.serbest)) { const l = Math.hypot(dx, dy), m = l > amax * dt ? amax * dt / l : 1; dx *= m; dy *= m; }
      else { // koşarken: hızlandıkça itme azalır, yana ivme v²/r sınırını verir (hızlı koşan dar dönemez, önce frenler)
        const P0 = accOf(p), ux = mx / v, uy = my / v; let al = dx * ux + dy * uy, la = dx * -uy + dy * ux; const it = Math.max(.7, amax * (1 - Math.pow(Math.min(1, v / (runSp(p) * 1.06)), P0.gec))), yn = Math.min(amax * 1.15, P0.yan); la = clamp(la, -yn * dt, yn * dt); al = clamp(al, -Math.max(Math.min(amax, P0.fren), 3.2) * dt, it * dt); dx = al * ux - la * uy; dy = al * uy + la * ux; }
      p.mx = mx + dx; p.my = my + dy; p.x += p.mx * dt; p.y += p.my * dt;
    }
    // sprint gücü: 6,8 m/s üstünde harcanır, yavaşlayınca döner; tekrar tekrar depar atan oyuncu geç toparlanır
    function nefesle(dt) { for (const p of P.h.concat(P.a)) { if (p.off) continue; const v = Math.hypot(p.mx || 0, p.my || 0), n = p.nef == null ? 1 : p.nef; p.nef = clamp(n + (v > 6.8 ? -.085 * (v / 7.5) : v > 4.5 ? .004 : accOf(p).toparla * (.5 + (p.stam || 100) / 200)) * dt, 0, 1); } }
    function ballPhysics(dt) {
      if (!beat) return;
      const k = clamp(bt / beat.d, 0, 1);
      if (beat.k === 'pass' && beat.rTo) {
        const r = beat.to; glide(r, beat, k, .72); // alıcı topa koşar: kendi hızından başlar, topla aynı anda varır
        r.tx = beat.rTo.x; r.ty = beat.rTo.y;
        // topun konumu stepBall()'da ilk hızdan hesaplanır (sürtünme / parabol / kavis)
      } else if (beat.k === 'carry') {
        // top sürme: top ayağa yapışık değildir; oyuncu topa yetiştikçe önüne doğru kısa dokunuşlarla iter
        const r = beat.to; glide(r, beat, k, .92); if (v3) { const o1 = beat.ox || (beat.ox = [0, 0]), qx = ball.x - r.x - o1[0], qy = ball.y - r.y - o1[1], q = Math.hypot(qx, qy), sx = r.mx || 0, sy = r.my || 0, sl = Math.hypot(sx, sy) || 1, yan = Math.abs(qx * sy - qy * sx) / sl, geri = qx * sx + qy * sy < 0; const gh = q > .5 && (yan > .3 || geri) ? Math.min((geri ? sl : 2.5) + 2, (q - .35) * 9) : 0; beat.og = (beat.og || 0) + (gh - (beat.og || 0)) * (1 - Math.exp(-14 * dt)); if (q > .01) { const g = Math.min(q, beat.og * dt) / q; o1[0] += qx * g; o1[1] += qy * g; } r.x += o1[0]; r.y += o1[1]; } r.tx = r.x; r.ty = r.y;
        const dx = beat.rTo.x - beat.rFrom.x, dy = beat.rTo.y - beat.rFrom.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        const ahead = (ball.x - r.x) * ux + (ball.y - r.y) * uy, off = Math.hypot(ball.x - r.x, ball.y - r.y);
        if (v3 ? (ahead < .5 && off < .74 && (beat.tc = beat.tc || 0) <= bt && beat.d - bt > .2) || off > 3.2 : ahead < .5 || off > 3.2) { beat.tc = bt + .22; if (off < 1.7) e3('touch', { p: pid(r), bx: ball.x, by: ball.y, z: 0 }); const v = L / beat.d * 1.8, ax = r.x + ux * 1.6 - ball.x, ay = r.y + uy * 1.6 - ball.y, al = Math.hypot(ax, ay) || 1, vv = off > 3.2 ? v * 1.5 : v; ball.vx = ax / al * vv; ball.vy = ay / al * vv; ball.z = 0; ball.vz = 0; if (diagnostics) diagnostics.touches = (diagnostics.touches || 0) + 1; }
      }
    }
    // ikili mücadele: savunmacı topa gerçekten yetişmeden top el değiştirmez. Önce ayağını uzatıp topu dürter, top boşa çıkar, sonra ona koşup alır
    function contest(b, dt) {
      if (!v3 || (b.k !== 'lose' && b.k !== 'win') || !b.by || b.by.off || b.clear || state !== 'PLAYING') return false; const d = b.by, g = dist(d, ball); if (b.t0 == null) b.t0 = bt; if (bt > b.t0 + (b.k === 'win' ? 5 : 2.4)) return false;
      if (holder && holder.side !== d.side) {
        if (g > 1.45) { d.run = { x: ball.x, y: ball.y, sp: 8.2 }; return true; }
        const v = holder, sp = Math.hypot(d.mx || 0, d.my || 0), ax = sp > 1 ? d.mx / sp : (ball.x - d.x) / (g || 1), ay = sp > 1 ? d.my / sp : (ball.y - d.y) / (g || 1), q = (RND() - .5) * 1.4, spot = { x: clamp(ball.x + ax * 2.1 - ay * q, 1.2, W - 1.2), y: clamp(ball.y + ay * 2.1 + ax * q, 1.2, H - 1.2) };
        const hit = strike(d, spot, 'pass'); kick3(d, 'pass', spot, hit.x); holder = null; launch(spot, .5, {}); d.run = { x: spot.x, y: spot.y, sp: 7.6 }; v.stunUntil = clk() + 520; v.tx = v.x; v.ty = v.y; b.t0 = bt - .6; b.d = bt + .42; if (diagnostics) diagnostics.pokes = (diagnostics.pokes || 0) + 1; return true;
      }
      if (g > 1.05) { // sahipsiz topa her an en yakın oyuncu koşar, en yakın rakip de baskıya gelir
        if (b.k === 'win') { const c = nearest(d.side, ball)[0]; if (c && c !== d && dist(c, ball) < g - .8) { d.run = null; b.by = c; } }
        const w = b.by, r = nearest(w.side === 'h' ? 'a' : 'h', ball)[0], sp = Math.hypot(ball.vx, ball.vy), t = sp > 1 ? Math.min(.6, dist(w, ball) / 9) : 0;
        w.run = { x: ball.x + ball.vx * t, y: ball.y + ball.vy * t, sp: 8.2 }; if (r && dist(r, ball) < 12) { const l = dist(r, ball) || 1; r.run = { x: ball.x + (r.x - ball.x) / l * 1.7, y: ball.y + (r.y - ball.y) / l * 1.7, sp: 7 }; }
        return true; }
      return false;
    }
    function updateMatch(ts, dt) {
      leavingUpdate(dt);
      if (beat && beat.k === 'flow') { bt += dt; if (!FL) FL = flowNew(); flowStep(dt); if (!beat || beat.k !== 'flow' || !FL) return; }
      if (beat && beat.k !== 'flow') { bt += dt; ballPhysics(dt); stepBall(dt); if (diagnostics && ball.z > diagnostics.ballMaxZ) diagnostics.ballMaxZ = ball.z; if (bt >= beat.d && !contest(beat, dt)) { const b = beat; endBeat(b); startBeat(); } }
      // top ayakta: hafifçe ilerle (sürme hızı topsuzdan yavaş), top oyuncunun önünde
      if (holder && beat && beat.k !== 'carry' && beat.k !== 'flow' && !(beat.k === 'pass' && beat.to === holder) && state === 'PLAYING') { const a = AF(holder), go = (beat.k === 'hold' && !beat.hold && !isUnderPressure(holder) && a.x < 96 ? dribSp(holder) * .5 : v3 && (beat.k === 'lose' || beat.k === 'win') ? 3.4 : 0) * dir[holder.side]; steer(holder, go, 0, 8, dt); holder.tx = holder.x; holder.ty = holder.y; }
      if (!beat) return;
      if (state !== 'PLAYING' && state !== 'CARD_SHOWN') { movePlayers(dt, ts); return; }
      if (beat.k === 'result' || beat.k === 'foul' || beat.k === 'card' || beat.k === 'tackle') {
        // gol sevinci: koşu hedefleri burada uygulanır (yoksa oyuncular yerinde kalır); "GOOOL!" yazısı 1,3 sn sonra çekilir ki sevinç görünsün
        if (beat.k === 'result') { ['h', 'a'].forEach(s => live(s).forEach(p => { if (p.run) { p.tx = p.run.x; p.ty = p.run.y; p.sp = p.run.sp; } })); if (beat.out === 'goal' && bt > (v3 ? 2.6 : 1.3)) q('.m2d-flash').hidden = true; }
        movePlayers(dt, ts); return; }
      const bA = AF(ball);
      ['h', 'a'].forEach(s => live(s).forEach(p => {
        if (locked(p)) return;
        if (p.run) { p.tx = p.run.x; p.ty = p.run.y; p.sp = p.run.sp; return; }
        if (s !== att && p.pos === 'KL') { if (!(beat.k === 'shot' && (beat.out === 'save' || beat.out === 'goal' || beat.out === 'post'))) keeperAI(p, s); return; }
        if (beat.k === 'shot' && Math.hypot(p.tx - beat.dest.x, p.ty - beat.dest.y) < .2) return;
        const f = toField(s, shapeFor(p, s, bA.x, bA.y)); p.tx = f.x + Math.sin(ts / 900 + p.num) * .5 + (v3 && p.pos !== 'KL' ? Math.sin(ts / 2300 + p.num * 2.1) * .5 : 0); p.ty = f.y + Math.cos(ts / 1100 + p.num) * .5 + (v3 && p.pos !== 'KL' ? Math.cos(ts / 2700 + p.num * 1.7) * .6 : 0); p.sp = JOG;
      }));
      if (beat.k !== 'shot') defenseUpdate();
      if (beat.k === 'flow' && FL) flowRuns(dt);
      // pivot topu saklarken en yakın stoper sırtına yapışır
      if (beat.hold && holder) { const m = nearest(def(), holder)[0]; if (m) { m.tx = holder.x + dir[att] * 1.3; m.ty = holder.y + .4; } }
      movePlayers(dt, ts);
    }
    // Kaleci: top ile kale merkezi arasındaki açıortayda durur; top yaklaştıkça öne çıkar,
    // bire birde açıyı daraltmak için ceza sahası içinde topa doğru çıkış yapar.
    function keeperAI(p, s) {
      const gx = dir[s] > 0 ? 0 : W, bx = ball.x - gx, by = ball.y - 34, dB = Math.hypot(bx, by) || 1;
      const carrier = holder && holder.side !== s ? holder : null;
      const clear = carrier && dB < 30 && Math.abs(by) < 17 && !live(s).some(d => d !== p && Math.abs(d.x - gx) < Math.abs(carrier.x - gx) - .5 && Math.abs(d.y - carrier.y) < 6);
      const rush = !!(clear || (beat && beat.k === 'pass' && beat.through && dB < 36));
      const out = rush ? clamp(dB * .38, 3.5, 11) : clamp(dB * .075, .9, 5.2);
      p.tx = gx + bx / dB * out; p.ty = 34 + by / dB * out;
      if (!rush) p.ty = clamp(p.ty, GY0 - .6, GY1 + .6);
      p.tx = dir[s] > 0 ? clamp(p.tx, .8, 16) : clamp(p.tx, W - 16, W - .8);
      p.sp = rush ? 8.2 : 6.2;
      if (diagnostics) { const off = Math.abs(p.x - gx); if (off > (diagnostics.keeperMaxOff || 0)) diagnostics.keeperMaxOff = off; diagnostics.keeperMoves = (diagnostics.keeperMoves || 0) + (Math.abs(p.ty - 34) > 1 ? 1 : 0); }
    }
    // Hakemler: orta hakem pozisyonu çaprazdan izler; iki yan hakem kendi yarı sahasında
    // sondan ikinci savunmacının (ya da daha gerideyse topun) hizasında koşar.
    const ref = { x: W / 2 - 6, y: H / 2 - 9 }, ars = [{ x: W * .75, y: H + .75, flag: 0 }, { x: W * .25, y: -.75, flag: 0 }];
    function offsideLineX(right) {
      const s = dir.h < 0 ? (right ? 'h' : 'a') : (right ? 'a' : 'h'), xs = live(s).map(p => p.x).sort((a, b) => right ? b - a : a - b), second = xs.length > 1 ? xs[1] : (right ? W : 0);
      return right ? clamp(Math.max(second, ball.x), W / 2, W) : clamp(Math.min(second, ball.x), 0, W / 2);
    }
    function updateOfficials(dt) {
      const go = (o2, tx, ty, sp) => { const dx = tx - o2.x, dy = ty - o2.y, d = Math.hypot(dx, dy), vm = d > .3 ? Math.min(sp, Math.sqrt(9 * d), d * 2.2) : 0; steer(o2, d ? dx / d * vm : 0, d ? dy / d * vm : 0, 6, dt); };
      go(ref, clamp(ball.x - dir[att] * 7, 8, W - 8), clamp(ball.y + (ball.y < H / 2 ? 9 : -9), 6, H - 6), state === 'PLAYING' ? 7.2 : 4);
      go(ars[0], offsideLineX(true), H + .75, 8.5); go(ars[1], offsideLineX(false), -.75, 8.5);
    }
    const locked = p => p === holder || (beat && (beat.k === 'pass' || beat.k === 'carry') && beat.to === p);
    /* koşu düzenleyici: hedef yumuşar, tempo kademelidir (yürü / hafif koş / koş / depar) ve en az .9 sn korunur;
       ivme temposuna göre 2-3,5 m/s², yalnız topa çıkan, baskı yapan ve depar atan oyuncu sert hızlanır. */
    function cruise(p, s, gx, gy, dt) {
      const urgent = p === pressing[s] || p.chase === simClock, k = 1 - Math.exp(-dt / (urgent ? .09 : .45)); if (p.gx == null || Math.hypot(p.gx - gx, p.gy - gy) > 25) { p.gx = gx; p.gy = gy; } p.gx += (gx - p.gx) * k; p.gy += (gy - p.gy) * k;
      const dx = p.gx - p.x, dy = p.gy - p.y, d = Math.hypot(dx, dy), cur = Math.hypot(p.mx || 0, p.my || 0); let v, amax;
      if (urgent) { v = Math.min(p.sp || 7.4, Math.sqrt(2 * accOf(p).fren * .92 * d) + .15, d * 4.5 + .2, runSp(p)); amax = accOf(p).a; p.lv = null; }
      else { const lv = p.lv == null ? cur : p.lv, W0 = p.run && p.run.sp > JOG + .5 ? 7.4 : d > 13 ? 6.6 : d > 6.5 ? 5 : d > 2.6 ? 3.1 : d > .9 ? 1.5 : .0, up = W0 > lv; if (p.lv == null || (Math.abs(W0 - lv) > .4 && simClock - (p.lt || 0) > (up ? 1.2 : 1.6))) { if (up ? d > 1.6 : true) { p.lv = W0; p.lt = simClock; } else if (p.lv == null) p.lv = Math.max(lv, W0); } v = Math.min(p.lv, Math.sqrt(2 * 2.6 * d) + .1, runSp(p)); amax = p.lv > 6.8 ? 4.6 : 2.7; }
      if (p.chase === simClock && !holder && ball.z < 1.2 && p.pos !== 'KL') { const ex = ball.x - p.x, ey = ball.y - p.y, l = Math.hypot(ex, ey) || .01; // kendisine gelmeyen topa: topun hızı + kapatma hızı; peşinden aynı hızda gitmez
        if (l < 4.5 && ball.vx * ex + ball.vy * ey > -.6 * l) { const c = clamp(l * 3, 1.2, 4.5); let ax = ball.vx + ex / l * c, ay = ball.vy + ey / l * c; const m = Math.hypot(ax, ay), mx = runSp(p) * 1.04; if (m > mx) { ax *= mx / m; ay *= mx / m; } steer(p, ax, ay, amax + 1.5, dt); turnTo(p, Math.atan2(p.my, p.mx), 6, dt); return; } }
      steer(p, d > .05 ? dx / d * v : 0, d > .05 ? dy / d * v : 0, amax + (cur > 1 && (dx * p.mx + dy * p.my) < 0 ? 2.2 : 0), dt); if (cur > .8) turnTo(p, Math.atan2(p.my, p.mx), 5, dt); else turnTo(p, Math.atan2(ball.y - p.y, ball.x - p.x), 3.2, dt);
      if (p.run && Math.hypot(p.run.x - p.x, p.run.y - p.y) < 1.2) p.run = null;
    }
    function movePlayers(dt) {
      if (diagnostics && beat) diagnostics.lastBeat = beat.k;
      const nowMs = clk();
      ['h', 'a'].forEach(s => live(s).forEach(p => { if (locked(p) && beat && beat.k !== 'result') return; if ((v3 || o.serbest) && p.wall && beat && (beat.k === 'shot' || (beat.k === 'flow' && state === 'PLAYING'))) { if (p.wallT < 0) p.wallT = simClock; if (simClock - p.wallT > .85) p.wall = false; else { p.mx = p.my = 0; return; } } /* baraj vuruşta yerinde zıplar, sonra dağılır */ if (p.stunUntil && nowMs < p.stunUntil) { if (v3 && !(FL && FL.kosu)) steer(p, 0, 0, 5.5, dt); return; } /* sendeleyen oyuncu bir iki adımda yavaşlar */ let gx = p.tx, gy = p.ty; if (v3 && !p.run && !p.wall && p.pos !== 'KL' && state === 'PLAYING' && p !== pressing[s] && p.chase !== simClock) for (const m of live(s)) { if (m === p || m.pos === 'KL') continue; const ex = p.x - m.x, ey = p.y - m.y, l = Math.hypot(ex, ey) || .1; if (l < 6) { const f = (6 - l) * .9; gx += ex / l * f * .6; gy += (ey || .1) / l * f; } } /* takım arkadaşları üst üste yığılmaz, alanı paylaşır */
        if ((v3 || o.serbest) && beat && beat.k === 'flow' && p.pos !== 'KL') return cruise(p, s, gx, gy, dt);
        const dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy), sp = Math.min(p.sp || JOG, v3 ? 8.4 : 10) * dt * (v3 && !p.run && p.pos !== 'KL' && p !== pressing[s] && p.chase !== simClock && !(beat && beat.by === p) ? clamp(d / 4.5, .16, 1) : 1); if (v3) { /* atalet: hızlanma ve frenleme insan sınırında, hedefe yaklaşırken zamanında yavaşlar */ const gk = p.pos === 'KL', br = gk ? 11 : 5.2, vm = d > .02 ? Math.min(sp / Math.max(dt, 1e-4), Math.sqrt(2 * br * d), d * 5) : 0; steer(p, d > .02 ? dx / d * vm : 0, d > .02 ? dy / d * vm : 0, gk ? 15 : 7.2 + Math.hypot(p.mx || 0, p.my || 0) * .35, dt); } else if (d > .01) { const m = Math.min(d, sp); p.x += dx / d * m; p.y += dy / d * m; } if (p.run && Math.hypot(p.run.x - p.x, p.run.y - p.y) < .4 && !(beat && beat.k === 'result')) p.run = null; }));
      const all = live('h').concat(live('a'));
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const A = all[i], B = all[j], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || .01; const MIN = v3 || o.serbest ? ((A === holder || B === holder) && A.side !== B.side && !(beat && (beat.k === 'lose' || beat.k === 'win')) ? 1.25 : .85) : state === 'PLAYING' || state === 'CARD_SHOWN' ? 3.1 : 2.1; if (d < MIN && !(A.wall && B.wall)) { const m = (MIN - d) / 2 * .7, ux = dx / d, uy = dy / d; /* ayrışma kuvveti: daireler üst üste binmez */ const ma = A.wall ? 0 : B.wall ? 2 * m : m, mb = B.wall ? 0 : A.wall ? 2 * m : m; /* baraj yerinden oynamaz */ if (!locked(A)) { A.x -= ux * ma; A.y -= uy * ma; } if (!locked(B)) { B.x += ux * mb; B.y += uy * mb; } } }
      P.h.concat(P.a).forEach(p => { p.x = clamp(p.x, -2, W + 2); p.y = clamp(p.y, -1.5, H + 1.5); });
      updateOfficials(dt);
    }
    function feed3(dt) {
      const ctl = false, bk = beat && beat.k;
      v3.push(dt, { pl: P.h.concat(P.a), ball, holder: pid(bk === 'carry' ? beat.to : holder), gk: holder && holder.pos === 'KL' && bk === 'flow' && FL && !FL.ayakla ? (FL.birak ? 'birak' : FL.gkMode || 'hold') : '', jock: bk === 'flow' && holder ? pid(pressing[def()]) : -1, refs: [ref, ars[0], ars[1]], state, beat: bk, ctl, flag: ars[0].flag > clk() ? 1 : ars[1].flag > clk() ? 2 : 0 });
    }
    // 3D sahneyi hazırla: yüklenene kadar 2D saha oynar, hazır olunca yayına geçilir
    function start3D(hazir) {
      if (v3 || v3wait || closed || typeof Match3D === 'undefined' || !Match3D.supported) return;
      v3wait = true; const pt = q('.m2d-pitch'), note = document.createElement('span'); note.className = 'm3d-note'; note.textContent = T('3D saha hazırlanıyor…', 'Preparing the 3D pitch…'); pt.appendChild(note);
      Match3D.preload().then(() => {
        note.remove(); v3wait = false; if (closed || !want3D) return;
        const all = P.h.concat(P.a), kitOf = side => { const t = side === 'h' ? o.home : o.away, swap = side === 'a' && ac !== (o.away.c1 || ac); return { name: t.name, short: t.short || t.name, c1: side === 'h' ? hc : ac, c2: swap ? (o.away.c1 || '#fff') : t.c2, kit: swap ? 'duz' : t.kit }; };
        all.forEach(p => { p.label = surname(p.name); });
        v3 = Match3D.create(pt, { home: kitOf('h'), away: kitOf('a'), gk: gkCol, night, wet, important: bigHomeMatch, gozlem: !!o.gozlem, players: all.map(p => ({ name: p.name, label: p.label, pos: p.pos, num: p.num, side: p.side })), shot: o.shot,
          onSlow: () => setTimeout(() => { want3D = false; stop3D(); const n = document.createElement('span'); n.className = 'm3d-note'; n.textContent = T('Cihaz 3D için yavaş kaldı, 2D’ye geçildi', 'This device is too slow for 3D, switched to 2D'); pt.appendChild(n); setTimeout(() => n.remove(), 3500); }, 0) });
        pt.classList.add('is3d'); v3.setScore(score[0], score[1]); v3.setMin(q('.m2d-min').textContent); v3.setSpeed(speed); feed3(0); feed3(.001); if (hazir) hazir();
      }).catch(e => { v3wait = false; if (hazir) hazir(); note.textContent = T('3D açılamadı, 2D devam ediyor', '3D unavailable, staying in 2D'); setTimeout(() => note.remove(), 2600); console.warn('Match3D', e); });
    }
    function stop3D() { if (!v3) return; flushDeferred(true); v3.dispose(); v3 = null; q('.m2d-pitch').classList.remove('is3d'); }
    let want3D = (!diagnostics || o.gozlem) && o.view !== '2d' && typeof Match3D !== 'undefined' && Match3D.pref.get();
    const STEP3 = 1 / 60; let acc3 = 0;
    /* gözlem modu (yalnız o.gozlem): duraklat, kare kare ilerlet, 0,25×/1× hız, her sabit adımın kaydı */
    const obs = o.gozlem ? { dur: false, hiz: 1, bekle: 0, kayit: false, veri: [], olay: [], sinir: 40000,
      adim(w) { if (obs.bekle > 0) { obs.bekle--; return STEP3 / speed + 1e-9; } return obs.dur ? 0 : w * obs.hiz; },
      duraklat(v) { obs.dur = v == null ? !obs.dur : !!v; }, ilerlet(n) { obs.dur = true; obs.bekle += n || 1; }, oran(v) { obs.hiz = v; obs.dur = false; },
      izle(i) { if (v3) v3.izle(i); }, isaret(v) { if (v3) v3.isaret(v); }, v3: () => v3, iptal() { return api0; },
      durum: () => ({ t: simClock, state, phase, beat: beat && beat.k, holder: pid(holder), skor: score.slice(), ball: { x: ball.x, y: ball.y, z: ball.z, vx: ball.vx, vy: ball.vy, vz: ball.vz }, P, FL }),
      /* zorunlu test sahneleri: maçta seyrek görülen dalları tetikler (yalnız gözlem modunda) */
      sahne(tip, q) { q = q || {}; const s = q.taraf || 'h', op = s === 'h' ? 'a' : 'h'; if (state !== 'PLAYING') setState('PLAYING'); pendingRestart = null; needReset = false; beats = []; plan.stage = 'build'; beat = { k: 'flow', d: 1e9 }; bt = 0; const S = FL = flowNew(); att = s; stopBall(); ball.golde = 0; ball.z = 0; if (q.islak != null) wet = !!q.islak; S.foulT = 99;
        P.h.concat(P.a).forEach(p => { p.stunUntil = 0; p.run = p.goal = p.gecKos = null; p.wall = false; p.mx = p.my = 0; p.gx = null; const g = AFs(p.side, p.pos === 'KL' ? { x: 1.6, y: 34 } : { x: p.side === s ? 30 + p.base.x * .4 : 20 + p.base.x * .3, y: p.base.y }); p.x = p.tx = g.x; p.y = p.ty = g.y; }); const kos = P[s].find(p => p.pos === (q.poz || 'FV') && !p.off), koy = (p, x, y, v) => { const g = AFs(s, { x, y }); p.x = p.tx = g.x; p.y = p.ty = g.y; p.hd = Math.atan2(0, dir[s]); p.mx = (v || 0) * dir[s]; p.my = 0; };
        if (tip === 'sut') { koy(kos, q.x || 89, q.yer == null ? 34 : q.yer, q.kos || 0); holder = kos; const g = AFs(s, { x: (q.x || 89) + .45, y: (q.yer == null ? 34 : q.yer) + (q.sol ? -.16 : .16) }); ball.x = g.x; ball.y = g.y; ball.z = q.topz || 0; S.since = 1; S.bekleSut = { t: .55, f: () => flowShot(kos, q.tip || 'ust', { y: q.y, z: q.z, v: q.v, sol: q.sol, yan: q.yan, ust: q.ust }) }; }
        else if (tip === 'dagit') { const k = P[s].find(p => p.pos === 'KL'); koy(k, 6, 34); holder = k; ball.x = k.x + dir[s] * .36; ball.y = k.y; ball.z = 1.18; S.last = s; S.hold = .4; S.zorla = q.mod; if (q.mod === 'geripas') { const m = P[s].find(p => p.pos === 'ST'); koy(m, 24, 34); m.hd += Math.PI; holder = m; ball.z = 0; ball.x = m.x - dir[s] * .4; S.zorla = null; S.bekleSut = { t: .55, f: () => flowKick(m, k, 'pass', k) }; } }
        else if (tip === 'pas') { const m = P[s].find(p => p.pos === 'OS'), L = q.L || 15; koy(kos, 45, 34, q.kos || 0); koy(m, 45 + L * Math.cos(q.aci || 0), 34 + L * Math.sin(q.aci || 0)); holder = kos; const g = AFs(s, { x: 45.45, y: q.sol ? 33.84 : 34.16 }); ball.x = g.x; ball.y = g.y; if (q.kos) ball.vx = dir[s] * q.kos; if (q.sol != null) kos.lf = !!q.sol; S.bekleSut = { t: .55, f: () => flowKick(kos, m, q.tur || 'pass', m) }; }
else if (tip === 'kosu') { koy(kos, q.x || 25, 34, q.kos || 0); kos.nef = 1; holder = null; const g = AFs(s, { x: 2, y: 2 }); ball.x = g.x; ball.y = g.y; ball.z = 0; S.disari = { t: 60, r: null }; S.kosu = { p: kos, a: q.aci || 0, t: q.don || 0, dur: q.dur || 1e9 }; } // yalnız koşu: hız profili, dönüş ve fren ölçümü
        e3('cut', { sahne: 1 }); return pid(kos); },
      yaz() { if (!obs.kayit) return; if (obs.veri.length < obs.sinir) obs.veri.push({ t: +simClock.toFixed(4), b: [ball.x, ball.y, ball.z], h: pid(holder), st: state, bt: beat && beat.k, sk: score[0] * 100 + score[1], p: P.h.concat(P.a).map(p => p.off ? null : [p.x, p.y, p.mx || 0, p.my || 0, p.hd || 0]) }); } } : null;
    function tick(ts) {
      // Request every refresh (60 fps on a 60 Hz display); the crowd layer is cached.
      if (closed) return; const wall = Math.min(.05, (ts - (last || ts)) / 1000), dt = paused ? 0 : (obs ? obs.adim(wall) : wall) * speed; last = ts;
      if (CK && !(obs && obs.dur)) clockStep(0, wall);
      if (phase === 'BITTI') { // düdükten sonra oyuncular yavaşlar, olay üretilmez; ardından kare isteği biter
        outro -= wall; if (outro <= 0 && !(v3 && v3.inReplay())) { flushDeferred(true); if (v3) v3.render(ts, 0); else draw(); raf = 0; return; }
        const n = v3 ? 0 : dt; acc3 += v3 ? dt : 0; const son = d => { P.h.concat(P.a).forEach(p => { if (!p.off) steer(p, 0, 0, 3, d); }); ball.vx *= Math.exp(-1.4 * d); ball.vy *= Math.exp(-1.4 * d); ball.x += ball.vx * d; ball.y += ball.vy * d; ball.z = Math.max(0, ball.z - 4 * d); updateOfficials(d); simClock += d; }; if (n) son(n); while (v3 && acc3 >= STEP3) { acc3 -= STEP3; son(STEP3); feed3(STEP3); }
        flushDeferred(); if (v3) v3.render(ts, acc3); else draw(); raf = requestAnimationFrame(tick); return;
      }
      // 3D'de maç sabit adımla ilerler, görüntü ekranın her karesinde ara konumla çizilir (60 / 90 / 120 Hz aynı oyun, farklı akıcılık)
      if (!paused) { if (v3 || o.serbest) { acc3 = Math.min(acc3 + dt, .25); while (acc3 >= STEP3) { acc3 -= STEP3; updateMatch(clk(), STEP3); simClock += STEP3; if (v3) feed3(STEP3); nefesle(STEP3); clockStep(STEP3, 0); if (obs) obs.yaz(); if (phase === 'BITTI' || paused) break; } flushDeferred(); } else { updateMatch(clk(), dt); simClock += dt; clockStep(dt, 0); if (obs) obs.yaz(); } }
      if (diagnostics && ts - lastSample >= 120) { lastSample = ts; diagnostics.frames.push({ time: ts, clip: seg, beat: beat && beat.k, state, ball: { x: ball.x, y: ball.y }, players: P.h.concat(P.a).map(p => ({ x: p.x, y: p.y, name: p.name, off: p.off })) }); if (diagnostics.frames.length > 1500) diagnostics.frames.shift(); }
      if (v3) v3.render(ts, acc3); else draw();
      if (!closed && (LIVE || ci < clips.length)) raf = requestAnimationFrame(tick); else raf = 0;
    }
    // koşu animasyonu: kare-kare hız ölçülür, adım fazı kat edilen mesafeyle ilerler; yön harekete ya da topa döner
    const SKINS = ['#f1c9a5', '#e0ac87', '#c68b62', '#a86d47', '#7d4b2f', '#5a3522'], HAIRS = ['#1a1410', '#2b1d14', '#4a3020', '#7a5230', '#c9a35a', '#151515'];
    function hashN(t) { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
    function gait(p, now) {
      if (!p.skin) { const h = hashN(p.name || 'x'); p.skin = SKINS[h % SKINS.length]; p.hair = HAIRS[(h >> 4) % HAIRS.length]; p.fa = p.side === 'h' ? 0 : Math.PI; p.ph = (h % 100) / 16; }
      const dt = p.gt ? Math.min(.1, (now - p.gt) / 1000) : 0, dx = p.x - (p.qx == null ? p.x : p.qx), dy = p.y - (p.qy == null ? p.y : p.qy), d = Math.hypot(dx, dy), v = dt > 0 ? d / dt : 0;
      p.qx = p.x; p.qy = p.y; p.gt = now; p.v = (p.v || 0) * .8 + v * .2;
      let want = p.fa; if (p.v > .8) want = Math.atan2(dy, dx); else want = Math.atan2(ball.y - p.y, ball.x - p.x);
      let da = want - p.fa; da = Math.atan2(Math.sin(da), Math.cos(da)); p.fa += da * Math.min(1, (p.v > .8 ? 9 : 4) * (dt || .016));
      p.ph += d * 1.35; return { a: p.fa, ph: p.ph, amp: Math.min(.62, p.v * .075) };
    }
    const cam = { z: 1, x: W / 2, y: H / 2 };
    function draw() {
      if (diagnostics) diagnostics.renderFrames++;
      const s = SC;
      const now = performance.now();
      if (now-stadiumFrameAt>=95) {
        ctx=stadiumCtx;
        if(vert)ctx.setTransform(0,s,-s,0,(H+STAND)*s,STAND*s);
        else ctx.setTransform(s,0,0,s,STAND*s,STAND*s);
        drawStadium(now);stadiumFrameAt=now;stadiumPaints++;
        if (diagnostics) diagnostics.stadiumDraws=stadiumPaints;
      }
      ctx=screenCtx;ctx.setTransform(1,0,0,1,0,0);
      ctx.drawImage(stadiumBuffer,0,0);
      if(vert)ctx.setTransform(0,s,-s,0,(H+STAND)*s,STAND*s);
      else ctx.setTransform(s,0,0,s,STAND*s,STAND*s);
      for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#2f8f3a' : '#2a8434'; ctx.fillRect(i * W / 12, 0, W / 12, H); }
      const lg = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 70); lg.addColorStop(0, 'rgba(255,255,255,.06)'); lg.addColorStop(1, 'rgba(0,0,0,.18)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = .28;
      ctx.strokeRect(.5, .5, W - 1, H - 1); ctx.beginPath(); ctx.moveTo(W / 2, .5); ctx.lineTo(W / 2, H - .5); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 9.15, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(W / 2, H / 2, .35, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
      [[.5, 1], [W - .5, -1]].forEach(([x, d]) => { ctx.strokeRect(d > 0 ? x : x - 16.5, H / 2 - 20.16, 16.5, 40.32); ctx.strokeRect(d > 0 ? x : x - 5.5, H / 2 - 9.16, 5.5, 18.32); ctx.beginPath(); ctx.arc(x + d * 11, H / 2, .3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + d * 11, H / 2, 9.15, d > 0 ? -.93 : Math.PI - .93, d > 0 ? .93 : Math.PI + .93); ctx.stroke();
        // file: çizginin dışında, ağ desenli; gol olduğunda topun çarptığı noktadan esneyip dalgalanır
        const gx0 = d > 0 ? x - .5 - 2.2 : x + .5, gx1 = gx0 + 2.2; ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(gx0, GY0, 2.2, GY1 - GY0);
        const nh = net[d > 0 ? 'L' : 'R'], tau = nh ? (now - nh.t) / 1000 : 9, amp = nh && tau < 1.9 ? nh.v * Math.exp(-2.4 * tau) * Math.cos(tau * 15) : 0, outw = d > 0 ? -1 : 1;
        const bul = (yy, fr) => amp ? outw * amp * (.25 + fr * .75) * Math.exp(-Math.pow((yy - nh.y) / 1.7, 2)) : 0;
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = .07;
        for (let yy = GY0; yy <= GY1 + .01; yy += .45) { ctx.beginPath(); for (let i2 = 0; i2 <= 5; i2++) { const fr = i2 / 5, xx = (d > 0 ? gx1 - fr * 2.2 : gx0 + fr * 2.2) + bul(yy, fr); if (i2) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); } ctx.stroke(); }
        for (let i2 = 0; i2 <= 5; i2++) { const fr = i2 / 5, bx3 = d > 0 ? gx1 - fr * 2.2 : gx0 + fr * 2.2; ctx.beginPath(); for (let yy = GY0, n2 = 0; yy <= GY1 + .01; yy += .45, n2++) { const xx = bx3 + bul(yy, fr); if (n2) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); } ctx.stroke(); }
        ctx.strokeStyle = '#fff'; ctx.lineWidth = .32; ctx.beginPath(); const lx = d > 0 ? x - .5 : x + .5, bx2 = d > 0 ? gx0 : gx1; ctx.moveTo(lx, GY0); ctx.lineTo(bx2, GY0); ctx.lineTo(bx2, GY1); ctx.lineTo(lx, GY1); ctx.stroke(); ctx.restore(); ctx.fillStyle = '#fff'; });
      // kavisli şut / frikik izi
      if (ball.trail.length > 1) { ctx.save(); for (let i = 1; i < ball.trail.length; i++) { const a = ball.trail[i - 1], b = ball.trail[i]; ctx.strokeStyle = `rgba(255,255,255,${(i / ball.trail.length) * .75})`; ctx.lineWidth = .18 + (i / ball.trail.length) * .35; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } ctx.restore(); }
      // duran top çizgisi
      if (fx.aim) { ctx.save(); ctx.setLineDash([.9, .7]); ctx.strokeStyle = 'rgba(255,240,120,.9)'; ctx.lineWidth = .22; ctx.beginPath(); ctx.moveTo(fx.aim.from.x, fx.aim.from.y); ctx.lineTo(fx.aim.to.x, fx.aim.to.y); ctx.stroke(); ctx.restore(); }
      if (plan && plan.wall && state === 'FREEKICK') { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.setLineDash([.5, .5]); ctx.lineWidth = .14; ctx.beginPath(); ctx.arc(ball.x, ball.y, 9.15, 0, 7); ctx.stroke(); ctx.restore(); }
      // ofsayt çizgisi: 1,5 sn boyunca kesikli çizgi
      if (fx.offside) { if (now > fx.offside.until) fx.offside = null; else { ctx.save(); ctx.setLineDash([1.3, .9]); ctx.lineDashOffset = -now / 60; ctx.strokeStyle = 'rgba(255,214,10,.95)'; ctx.lineWidth = .34; ctx.beginPath(); ctx.moveTo(fx.offside.x, 0); ctx.lineTo(fx.offside.x, H); ctx.stroke(); ctx.restore(); } }
      // hakemler: orta hakem ve bayraklı iki yan hakem
      [[ref, 1.12, 0], [ars[0], .95, 1], [ars[1], .95, 1]].forEach(([r, rad, ar]) => {
        ctx.beginPath(); ctx.arc(r.x + .2, r.y + .3, rad, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();
        ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 7); ctx.fillStyle = '#15171b'; ctx.fill(); ctx.lineWidth = .2; ctx.strokeStyle = '#ffe14d'; ctx.stroke();
        if (ar) { const raised = r.flag > clk(), inw = r.y < 0 ? 1 : -1, fx0 = r.x + .65, fy0 = r.y + inw * (raised ? 1.7 : .5), fw = raised ? 1.5 : .9, fh = raised ? .96 : .6;
          ctx.strokeStyle = '#111'; ctx.lineWidth = .1; ctx.beginPath(); ctx.moveTo(r.x + .4, r.y); ctx.lineTo(fx0, fy0); ctx.stroke();
          ctx.fillStyle = '#ff3b30'; ctx.fillRect(fx0, fy0 - fh / 2, fw, fh); ctx.fillStyle = '#ffd60a'; ctx.fillRect(fx0, fy0 - fh / 2, fw / 2, fh / 2); ctx.fillRect(fx0 + fw / 2, fy0, fw / 2, fh / 2); }
      });
      // oyuncular
      ['h', 'a'].forEach(sd => vis(sd).forEach(p => {
        ctx.globalAlpha = p.leaving ? .62 : 1;
        const col = colOf(p), dv = p.dive && now - p.dive.t < p.dive.dur + 650 ? p.dive : null;
        if (dv) { // kaleci uzanışı: gövde atlayış yönünde uzar, eldivenler uçta
          const k = clamp((now - dv.t) / dv.dur, 0, 1), ext = 1 + Math.sin(k * Math.PI * .5) * 1.25, cx = (ext - 1) * 1.1;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(dv.a);
          ctx.beginPath(); ctx.ellipse(cx + .3, .3, 1.55 * ext, 1.2, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx, 0, 1.55 * ext, 1.15, 0, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = .22; ctx.strokeStyle = lum(col) > 150 ? '#222' : '#fff'; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + 1.55 * ext, -.45, .42, 0, 7); ctx.arc(cx + 1.55 * ext, .45, .42, 0, 7); ctx.fill();
          ctx.restore(); return;
        }
        // animasyonlu oyuncu figürü: yön, koşu adımı, kol/bacak salınımı, kafa ve forma deseni
        const tm = sd === 'h' ? o.home : o.away, kit = tm.kit, k2 = tm.c2, g = gait(p, now), fa = g.a, cs = Math.cos(fa), sn = Math.sin(fa);
        const F = (f2, s2) => [p.x + cs * f2 - sn * s2, p.y + sn * f2 + cs * s2], sw = Math.sin(g.ph) * g.amp, outl = lum(col) > 150 ? '#222' : '#fff';
        ctx.beginPath(); ctx.ellipse(p.x + .35, p.y + .5, 1.55, 1.2, fa, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fill();
        ctx.lineCap = 'round'; const sock = p.pos === 'KL' ? '#1b1b1b' : (k2 && cdist(k2, '#2f8f3a') > 60 ? k2 : '#f2f2f2');
        [[-1, sw], [1, -sw]].forEach(([sd2, k]) => { const [hx, hy] = F(-.05, sd2 * .5), [fx2, fy2] = F(k * 1.45, sd2 * .62); ctx.strokeStyle = sock; ctx.lineWidth = .62; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(fx2, fy2); ctx.stroke(); ctx.fillStyle = '#121212'; ctx.beginPath(); ctx.arc(fx2, fy2, .36, 0, 7); ctx.fill(); });
        [[-1, -sw], [1, sw]].forEach(([sd2, k]) => { const [sx, sy] = F(0, sd2 * 1.15), [hx, hy] = F(k * 1.05 + .2, sd2 * 1.55); ctx.strokeStyle = col; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke(); ctx.fillStyle = p.pos === 'KL' ? '#f5f5f5' : p.skin; ctx.beginPath(); ctx.arc(hx, hy, p.pos === 'KL' ? .36 : .24, 0, 7); ctx.fill(); });
        const torso = () => { ctx.beginPath(); ctx.ellipse(p.x - cs * .15, p.y - sn * .15, .9, 1.5, fa, 0, 7); };
        torso(); ctx.fillStyle = col; ctx.fill();
        if (p.pos !== 'KL' && kit && kit !== 'duz' && k2 && !(sd === 'a' && ac !== (o.away.c1 || ac))) { ctx.save(); torso(); ctx.clip(); ctx.fillStyle = k2;
          // ekranda dikey görünsün: dikey sahada eksenler döner
          const V = (a, b, w, h) => vert ? ctx.fillRect(p.x + b, p.y + a, h, w) : ctx.fillRect(p.x + a, p.y + b, w, h);
          if (kit === 'dikey') { V(-1.05, -2, .5, 4); V(.15, -2, .5, 4); } else if (kit === 'ince') { [-1, -.35, .3, .95].forEach(a => V(a, -2, .14, 4)); } else if (kit === 'yatay') { V(-2, -.95, 4, .55); V(-2, .4, 4, .55); }
          else if (kit === 'yarim') V(0, -2, 2, 4); else if (kit === 'bant') V(-2, -.45, 4, .7); else if (kit === 'kol') { ctx.lineWidth = .5; ctx.strokeStyle = k2; torso(); ctx.stroke(); }
          else if (kit === 'capraz') { ctx.beginPath(); ctx.moveTo(p.x - 2, p.y - 1.2); ctx.lineTo(p.x - 1.2, p.y - 2); ctx.lineTo(p.x + 2, p.y + 1.2); ctx.lineTo(p.x + 1.2, p.y + 2); ctx.fill(); }
          ctx.restore(); }
        torso(); ctx.lineWidth = .18; ctx.strokeStyle = outl; ctx.stroke();
        const [hx0, hy0] = F(.55, 0); p.nb = F(-.6, 0); ctx.beginPath(); ctx.arc(hx0, hy0, .72, 0, 7); ctx.lineWidth = .12; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke(); ctx.fillStyle = p.skin; ctx.fill();
        ctx.beginPath(); ctx.arc(hx0 - cs * .12, hy0 - sn * .12, .64, fa + 1.75, fa + 4.53); ctx.fillStyle = p.hair; ctx.fill();
        if (p === holder) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 7); ctx.lineWidth = .16; ctx.strokeStyle = 'rgba(255,236,120,' + (.55 + Math.sin(now / 140) * .3) + ')'; ctx.stroke(); }
        ctx.lineCap = 'butt';
      }));
      // yazılar ekran koordinatında (döndürülmüş sahada da düz okunur)
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = 1;
      ['h', 'a'].forEach(sd => vis(sd).forEach(p => { ctx.globalAlpha = p.leaving ? .62 : 1; const col = colOf(p), [X, Y] = proj(p.x, p.y), [NX, NY] = p.nb ? proj(p.nb[0], p.nb[1]) : [X, Y];
        ctx.font = `800 ${1.2 * SC}px system-ui,sans-serif`; const tm = sd === 'h' ? o.home : o.away, striped = p.pos !== 'KL' && tm.kit && tm.kit !== 'duz';
        if (striped) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(p.num, NX, NY + 1); ctx.fillStyle = '#fff'; } else ctx.fillStyle = lum(col) > 150 ? '#111' : '#fff'; ctx.fillText(p.num, NX, NY + 1);
        // dairenin altında ince kondisyon barı; kart gören oyuncunun üst köşesinde kart ikonu
        const bw = 3 * SC, bh = .36 * SC, by = Y + 1.95 * SC; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(X - bw / 2 - 1, by - 1, bw + 2, bh + 2); ctx.fillStyle = p.stam > 65 ? '#59e13b' : p.stam > 40 ? '#f4c20d' : '#e5484d'; ctx.fillRect(X - bw / 2, by, bw * p.stam / 100, bh);
        if (p.card) { const cx = X + .95 * SC, cy = Y - 2.3 * SC; ctx.fillStyle = p.card === 'R' ? '#d0021b' : '#f8d000'; ctx.fillRect(cx, cy, .82 * SC, 1.16 * SC); ctx.lineWidth = 1.2; ctx.strokeStyle = '#111'; ctx.strokeRect(cx, cy, .82 * SC, 1.16 * SC); }
      }));
      ctx.globalAlpha = 1;
      // top sahibi / hedef oyuncunun adı
      // isim etiketi her zaman topla o an ilgilenen oyuncuyu gösterir (top kapılırken eski oyuncuda takılı kalmaz)
      const lab = (beat && beat.k === 'lose' && beat.by) || holder || (beat && (beat.k === 'shot' ? (beat.shooter || (plan && plan.shooter)) : beat.k === 'pass' || beat.k === 'carry' ? beat.to : null));
      if (diagnostics) diagnostics.label = lab ? lab.name : null;
      if (lab) { const t = surname(lab.name), [X, Y] = proj(lab.x, lab.y); ctx.font = `600 ${1.8 * SC}px system-ui,sans-serif`; const w = ctx.measureText(t).width + 14; ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(X - w / 2, Y - 46, w, 24); ctx.fillStyle = '#fff'; ctx.fillText(t, X, Y - 34); }
      // kart simgeleri
      fx.cards = fx.cards.filter(c => now - c.t < 2200); fx.cards.forEach(c => { const [X, Y] = proj(c.p.x, c.p.y), up = Math.min(1, (now - c.t) / 250); ctx.save(); ctx.translate(X + 18, Y - 30 - up * 14); ctx.rotate(.18); ctx.fillStyle = c.red ? '#d0021b' : '#f8d000'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.fillRect(-9, -13, 18, 26); ctx.strokeRect(-9, -13, 18, 26); ctx.restore(); });
      // aksiyon baloncukları
      fx.bubbles = fx.bubbles.filter(b => now - b.t < 2000); fx.bubbles.forEach(b => { const [X, Y] = proj(b.x, b.y), a = Math.min(1, (2000 - (now - b.t)) / 400), rise = Math.min(1, (now - b.t) / 300) * 18;
        ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${2.1 * SC}px system-ui,sans-serif`; const w = ctx.measureText(b.txt).width + 28, bx = clamp(X, w / 2 + 6, cv.width - w / 2 - 6), by = Math.max(40, Y - 70 - rise);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = b.col; ctx.lineWidth = 4; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx - w / 2, by - 22, w, 44, 22); else ctx.rect(bx - w / 2, by - 22, w, 44); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx - 8, by + 20); ctx.lineTo(clamp(X, bx - 30, bx + 30), by + 36); ctx.lineTo(bx + 8, by + 20); ctx.fill(); ctx.fillStyle = b.col; ctx.fillText(b.txt, bx, by + 1); ctx.restore(); });
      // ekran titremesi
      cv.style.transform = now < fx.shakeUntil ? `translate(${(Math.random() - .5) * 9}px,${(Math.random() - .5) * 7}px)` : '';
      if (vert) ctx.setTransform(0, s, -s, 0, (H+STAND)*s, STAND*s); else ctx.setTransform(s, 0, 0, s, STAND*s, STAND*s);
      // top
      drawPitchFx(now);
      // top: gölge yerde kalır, yükseklikle büyüyüp solar; top yükseldikçe büyür ve gölgesinden ayrılır
      const bz = Math.min(ball.z, 9), sr = .62 + bz * .13;
      ctx.beginPath(); ctx.ellipse(ball.x - up.x * .22 + bz * .1, ball.y - up.y * .22 + bz * .1, sr, sr * .82, 0, 0, 7); ctx.fillStyle = `rgba(0,0,0,${Math.max(.1, .34 - bz * .028)})`; ctx.fill();
      const bxx = ball.x + up.x * bz * .62, byy = ball.y + up.y * bz * .62, brr = .7 + bz * .1;
      ctx.beginPath(); ctx.arc(bxx, byy, brr, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = .15; ctx.strokeStyle = '#111'; ctx.stroke();
      ctx.beginPath(); ctx.arc(bxx - brr * .22, byy - brr * .22, brr * .27, 0, 7); ctx.fillStyle = 'rgba(20,20,20,.7)'; ctx.fill();
      drawConfetti(); drawSkyFx(now);
      // yayın kamerası: ceza sahası aksiyonu, duran top ve gol anında topa yumuşak yakınlaşma (azaltılmış hareket tercihinde kapalı)
      const hot = !reduce && (now - goalAt < 2600 || state === 'PENALTY' || state === 'FREEKICK' || state === 'CORNER' || (beat && beat.k === 'shot') || ball.x < 21 || ball.x > W - 21);
      cam.z += ((hot ? 1.2 : 1) - cam.z) * .04; cam.x += (ball.x - cam.x) * .07; cam.y += (ball.y - cam.y) * .07;
      if (cam.z > 1.004) { ctx.setTransform(1, 0, 0, 1, 0, 0); const [X, Y] = proj(cam.x, cam.y), sw = cv.width / cam.z, sh = cv.height / cam.z, sx = clamp(X - sw / 2, 0, cv.width - sw), sy = clamp(Y - sh / 2, 0, cv.height - sh); ctx.drawImage(cv, sx, sy, sw, sh, 0, 0, cv.width, cv.height); }
      if (diagnostics) diagnostics.camZoom = cam.z;
    }
    /* --------- stadyum: tribün, taraftar, reklam panoları, ışıklar --------- */
    const SEAT0 = 3.6, fans = [], groups = new Map(), confetti = [], flagPoles = [];
    const homeC2 = o.home.c2 && cdist(o.home.c2, hc) > 60 ? o.home.c2 : '#ffffff', awayC2 = o.away.c2 && cdist(o.away.c2, ac) > 60 ? o.away.c2 : '#ffffff';
    const isTS = /trabzonspor/i.test(homeName), tifoText = homeName.toLocaleUpperCase('tr-TR'), tifoStart = performance.now();
    const coach = { h: { arm: 0, x: 0, y: 0 }, a: { arm: 0, x: 0, y: 0 } };
    const light = c => lum(c) < 90 ? '#ffffff' : c;
    const ledWords = [[tifoText, light(hc), 0], ['BABA.', '#ff7a3d', 24], [String(o.away.name || '').toLocaleUpperCase('tr-TR'), light(ac), 34], ['LİMAN LOJİSTİK', '#7fd3ff', 58], ['KARADENİZ ENERJİ', '#b6f09c', 76], ['DRAFT · KARİYER', '#ffd166', 96]], ledSpan = 116;
    let show61At = 0, show61Done = false, show61Seats = [], smokeSrc = [], lastFx = 0, nightCv = null;
    const rain = wet ? Array.from({ length: 95 }, () => ({ x: Math.random() * 1.1, y: Math.random(), l: .014 + Math.random() * .02, v: .9 + Math.random() * .7 })) : null;
    function minuteShow(m) { if (isTS && !show61Done && m >= 61) { show61Done = true; show61At = performance.now(); if (diagnostics) diagnostics.show61 = true; } }
    let cheer = null; // {side, t}
    (function buildCrowd() {
      const awayEnd = Math.random() < .5 ? 'L' : 'R';
      const pal = (c1, c2) => [c1, c1, c1, c1, c2 || '#d9d9d9', '#262c33', '#343a42', '#2c3238'];
      const hp = pal(hc, o.home.c2 && cdist(o.home.c2, hc) > 60 ? o.home.c2 : '#ffffff'), ap = pal(ac, o.away.c2 && cdist(o.away.c2, ac) > 60 ? o.away.c2 : '#ffffff');
      for (let x = -STAND + .5; x < W + STAND - .4; x += (vert ? 1.65 : 1.3)) for (let y = -STAND + .5; y < H + STAND - .4; y += (vert ? 1.65 : 1.3)) {
        if (x > -SEAT0 && x < W + SEAT0 && y > -SEAT0 && y < H + SEAT0) continue;
        if (Math.random() < .07) continue; // boş koltuk
        const away = awayEnd === 'R' ? (x > W + SEAT0 && y < H * .55) : (x < -SEAT0 && y > H * .45);
        const col = pickF(away ? ap : hp), f = { x, y, side: away ? 'a' : 'h', ph: Math.random() * 6.28, ang: (Math.atan2(y - H / 2, x - W / 2) + Math.PI) / (2 * Math.PI) };
        fans.push(f); if (!groups.has(col)) groups.set(col, []); groups.get(col).push(f);
      }
      [8, 21, 47, 60].forEach(y => { [[-6.2, -1], [W + 6.2, 1]].forEach(([x, d]) => { const away = awayEnd === 'R' ? (x > W && y < H * .55) : (x < 0 && y > H * .45); flagPoles.push({ x, y, d, side: away ? 'a' : 'h' }); }); });
      const homeFans = fans.filter(f => f.side === 'h');
      show61Seats = Array.from({ length: 16 }, (_, i) => homeFans[Math.floor((i + .5) / 16 * homeFans.length)]).filter(Boolean);
      smokeSrc = flareSeats.length ? flareSeats : Array.from({ length: 9 }, () => homeFans[rndF(homeFans.length)]).filter(Boolean);
    })();
    /* --------- saha içi efektler: çim parçacıkları, meşale dumanı, fotoğrafçı flaşları --------- */
    function drawPitchFx(now) {
      const dtr = lastFx ? Math.min(.05, (now - lastFx) / 1000) : 0; lastFx = now;
      for (let i = grass.length - 1; i >= 0; i--) { const g = grass[i]; g.life -= dtr; if (g.life <= 0) { grass.splice(i, 1); continue; } g.x += g.vx * dtr; g.y += g.vy * dtr; g.vx *= .92; g.vy *= .92; ctx.globalAlpha = Math.min(1, g.life * 2); ctx.fillStyle = i % 3 ? '#57c063' : '#6b4f2a'; ctx.fillRect(g.x, g.y, .34, .34); }
      const smoky = (cheer && now - cheer.t < 5000) || bigHomeMatch || (show61At && now - show61At < 11000);
      if (smoky && smokeSrc.length && smoke.length < 44 && Math.random() < .3) { const s = (show61At && now - show61At < 11000 ? show61Seats : smokeSrc)[rndF(smokeSrc.length)] || smokeSrc[0]; smoke.push({ x: s.x, y: s.y, r: .8, life: 2.6, vx: .3 + Math.random() * .7, vy: -.3 - Math.random() * .6 }); }
      for (let i = smoke.length - 1; i >= 0; i--) { const s = smoke[i]; s.life -= dtr; if (s.life <= 0) { smoke.splice(i, 1); continue; } s.x += s.vx * dtr; s.y += s.vy * dtr; s.r += dtr * 1.1; ctx.globalAlpha = (s.life / 2.6) * .2; ctx.fillStyle = '#dcdcd4'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }
      for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i], el = now - f.t; if (el < 0) continue; if (el > 150) { flashes.splice(i, 1); continue; } const r = 2.6 * (1 - el / 150) + .6, g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2); }
      ctx.globalAlpha = 1;
    }
    /* --------- hava ve ışık: gece maçında spot ışığı huzmeleri, yağmur --------- */
    function buildNight() {
      nightCv = document.createElement('canvas'); nightCv.width = cv.width; nightCv.height = cv.height; const n = nightCv.getContext('2d');
      n.fillStyle = 'rgba(3,8,26,.4)'; n.fillRect(0, 0, cv.width, cv.height);
      n.globalCompositeOperation = 'destination-out';
      [[W * .25, H * .3], [W * .75, H * .3], [W * .25, H * .7], [W * .75, H * .7], [W / 2, H / 2]].forEach(([x, y]) => { const [X, Y] = proj(x, y), R = 36 * SC, g = n.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = g; n.fillRect(X - R, Y - R, R * 2, R * 2); });
      n.globalCompositeOperation = 'lighter';
      [[-STAND + 1.5, -STAND + 1.5, W * .3, H * .34], [W + STAND - 1.5, -STAND + 1.5, W * .7, H * .34], [-STAND + 1.5, H + STAND - 1.5, W * .3, H * .66], [W + STAND - 1.5, H + STAND - 1.5, W * .7, H * .66]].forEach(([x, y, tx, ty]) => {
        const [X, Y] = proj(x, y), [TX, TY] = proj(tx, ty), a = Math.atan2(TY - Y, TX - X), L = Math.hypot(TX - X, TY - Y) * 1.2, g = n.createLinearGradient(X, Y, TX, TY); g.addColorStop(0, 'rgba(255,250,220,.22)'); g.addColorStop(1, 'rgba(255,250,220,0)');
        n.fillStyle = g; n.beginPath(); n.moveTo(X, Y); n.lineTo(X + Math.cos(a - .19) * L, Y + Math.sin(a - .19) * L); n.lineTo(X + Math.cos(a + .19) * L, Y + Math.sin(a + .19) * L); n.fill(); });
    }
    let lastSky = 0;
    function drawSkyFx(now) {
      if (!night && !rain) return;
      const dtr = lastSky ? Math.min(.05, (now - lastSky) / 1000) : 0; lastSky = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (night) { if (!nightCv) buildNight(); ctx.drawImage(nightCv, 0, 0); }
      if (rain) { ctx.strokeStyle = 'rgba(205,225,255,.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (const d of rain) { d.y += d.v * dtr; d.x -= d.v * dtr * .16; if (d.y > 1) { d.y = -.04; d.x = Math.random() * 1.1; } const X = d.x * cv.width, Y = d.y * cv.height; ctx.moveTo(X, Y); ctx.lineTo(X - d.l * cv.width * .16, Y + d.l * cv.height); } ctx.stroke(); }
      if (vert) ctx.setTransform(0, SC, -SC, 0, (H + STAND) * SC, STAND * SC); else ctx.setTransform(SC, 0, 0, SC, STAND * SC, STAND * SC);
    }
    function drawStadium(now) {
      const t = now / 1000;
      // dış tribün zemini ve basamaklar
      ctx.fillStyle = '#1c2228'; ctx.fillRect(-STAND, -STAND, W + STAND * 2, H + STAND * 2);
      for (let r = SEAT0; r < STAND; r += 1.9) { ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(-r - .95, -r - .95, W + 2 * r + 1.9, .95); ctx.fillRect(-r - .95, H + r, W + 2 * r + 1.9, .95); ctx.fillRect(-r - .95, -r, .95, H + 2 * r); ctx.fillRect(W + r, -r, .95, H + 2 * r); }
      // merdiven boşlukları
      ctx.fillStyle = '#14181d'; for (let x = 8; x < W; x += 16) { ctx.fillRect(x, -STAND, .7, STAND - SEAT0); ctx.fillRect(x, H + SEAT0, .7, STAND - SEAT0); } for (let y = 10; y < H; y += 16) { ctx.fillRect(-STAND, y, STAND - SEAT0, .7); ctx.fillRect(W + SEAT0, y, STAND - SEAT0, .7); }
      // taraftarlar: sürekli kıpırdayan noktalar; Meksika dalgası yalnızca ev sahibi öndeyken ya da baskı kurarken döner
      const since = cheer ? (now - cheer.t) / 1000 : 99, wave = (t * .09) % 1;
      const waveOn = !(cheer && since < 6) && (score[0] > score[1] || momentum >= 62); // gol kutlaması bitince dalga yeniden başlayabilir
      const homeAttack = att === 'h' && state === 'PLAYING' && AF(ball).x > 68;
      groups.forEach((list, col) => {
        ctx.fillStyle = col; ctx.beginPath();
        for (const f of list) {
          let sz = .56 + Math.sin(t * 1.3 + f.ph) * .05, dy = Math.sin(t * 2.2 + f.ph) * .05;
          if (cheer && since < 5 && f.side === cheer.side) sz += Math.abs(Math.sin(t * 10 + f.ph)) * .34 * (1 - since / 5) + .08;
          else if (cheer && since < 3 && f.side !== cheer.side) sz -= .12;
          else if (waveOn) { const dw = Math.abs(f.ang - wave), dd = Math.min(dw, 1 - dw); if (dd < .045) { const k = 1 - dd / .045; sz += k * .34; dy -= k * .3; } }
          else if (homeAttack && f.side === 'h') sz += Math.abs(Math.sin(t * 6 + f.ph)) * .1;
          ctx.rect(f.x - sz / 2, f.y + dy - sz / 2, sz, sz);
        }
        ctx.fill();
      });
      if (diagnostics) { diagnostics.wave = waveOn; diagnostics.scarves = homeAttack; }
      // atak anında açılan atkılar
      if (homeAttack || (cheer && since < 5 && cheer.side === 'h')) {
        for (let i = 0; i < fans.length; i += 6) { const f = fans[i]; if (f.side !== 'h') continue; const w = 1.5 + Math.sin(t * 5 + f.ph) * .14; ctx.fillStyle = hc; ctx.fillRect(f.x - w / 2, f.y - .66, w / 2, .24); ctx.fillStyle = homeC2; ctx.fillRect(f.x, f.y - .66, w / 2, .24); }
      }
      // kale arkalarında sürekli dalgalanan kulüp bayrakları
      flagPoles.forEach((fl, i) => {
        const cA = fl.side === 'h' ? hc : ac, cB = fl.side === 'h' ? homeC2 : awayC2, wv = k => Math.sin(t * 5 + i * 1.3 + k * .7) * .3 * (k / 6);
        ctx.fillStyle = '#d7dbe0'; ctx.fillRect(fl.x - .09, fl.y - 1.7, .18, 3.4);
        for (let k = 0; k < 6; k++) { const x0 = fl.x + fl.d * k * .6, x1 = x0 + fl.d * .62; ctx.fillStyle = k % 2 ? cB : cA; ctx.beginPath(); ctx.moveTo(x0, fl.y - 1.6 + wv(k)); ctx.lineTo(x1, fl.y - 1.6 + wv(k + 1)); ctx.lineTo(x1, fl.y + .3 + wv(k + 1)); ctx.lineTo(x0, fl.y + .3 + wv(k)); ctx.fill(); }
      });
      // maç başı koreografisi (tifo): ev sahibi tribününde kulüp renklerinde kartonlar ve dev pankart
      const tEl = (now - tifoStart) / 1000;
      if (tEl < 8) {
        const al = clamp((8 - tEl) / 1.4, 0, 1) * clamp(tEl / .5, 0, 1), y0 = -STAND + 1.3, hh = STAND - SEAT0 - 1.5, cols = 36, cw = W / cols, rise = clamp(tEl / 1.6, 0, 1);
        ctx.save(); ctx.globalAlpha = al;
        for (let i = 0; i < cols; i++) { const lift = clamp(rise * cols * .75 - Math.abs(i - cols / 2), 0, 1); if (lift <= 0) continue; ctx.fillStyle = (i + Math.floor(tEl * 1.5)) % 2 ? homeC2 : hc; ctx.fillRect(i * cw + .12, y0 + hh * (1 - lift), cw - .24, hh * lift); }
        const bw = Math.min(46, W * .5); ctx.fillStyle = 'rgba(8,12,16,.92)'; ctx.fillRect(W / 2 - bw / 2, y0 + hh * .26, bw, hh * .5); ctx.strokeStyle = homeC2; ctx.lineWidth = .2; ctx.strokeRect(W / 2 - bw / 2, y0 + hh * .26, bw, hh * .5);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 2.2px system-ui,Arial,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tifoText, W / 2, y0 + hh * .52, bw - 3);
        ctx.restore(); if (diagnostics) diagnostics.tifo = true;
      }
      // 61. dakika: Trabzonspor iç saha şovu — telefon flaşları, bordo-mavi meşaleler, "BİZE HER YER TRABZON!"
      if (show61At && now - show61At < 11000) {
        const e = (now - show61At) / 1000, al = clamp(e / .6, 0, 1) * clamp((11 - e) / 1.5, 0, 1);
        ctx.save(); ctx.globalAlpha = al;
        ctx.fillStyle = '#fff'; for (let i = 0; i < 190; i++) { const f = fans[rndF(fans.length)]; if (f.side === 'h') ctx.fillRect(f.x - .19, f.y - .19, .38, .38); }
        show61Seats.forEach((f, i) => { const rr = 2.6 * (.8 + .25 * Math.sin(t * 7 + i)), g = ctx.createRadialGradient(f.x, f.y, .08, f.x, f.y, rr), c = i % 2 ? '92,184,240' : '168,24,62'; g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.25, `rgba(${c},.85)`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(f.x - rr, f.y - rr, rr * 2, rr * 2); });
        ctx.font = 'bold 2px system-ui,Arial,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        [[W / 2, -STAND + 4.4], [W / 2, H + STAND - 4.4]].forEach(([x, y]) => { ctx.fillStyle = 'rgba(88,12,36,.95)'; ctx.fillRect(x - 24, y - 1.9, 48, 3.8); ctx.strokeStyle = '#5cb8f0'; ctx.lineWidth = .22; ctx.strokeRect(x - 24, y - 1.9, 48, 3.8); ctx.fillStyle = '#fff'; ctx.fillText('BİZE HER YER TRABZON!', x, y + .1, 45); });
        ctx.restore();
      }
      // gol sevinci: meşaleler ve flaşlar
      if (cheer && since < 5) {
        const mine = fans.filter((f, i) => f.side === cheer.side && i % 97 === 0);
        mine.forEach((f, i) => { const r = 1.6 + Math.sin(t * 14 + i) * .4, g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r); g.addColorStop(0, 'rgba(255,230,160,.95)'); g.addColorStop(.35, 'rgba(255,70,30,.7)'); g.addColorStop(1, 'rgba(255,40,20,0)'); ctx.fillStyle = g; ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2); });
        ctx.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { const f = fans[rndF(fans.length)]; ctx.fillRect(f.x - .25, f.y - .25, .5, .5); }
      }
      // Important home matches: safe in-game flare effects and small chanting bubbles.
      if (bigHomeMatch) {
        for(const flare of flareSeats){
          const rr=2.3*(.8+.22*Math.sin(t*6+flare.phase));
          const g=ctx.createRadialGradient(flare.x,flare.y,.08,flare.x,flare.y,rr);
          g.addColorStop(0,'rgba(255,245,177,.95)');
          g.addColorStop(.25,'rgba(255,115,28,.72)');
          g.addColorStop(.65,'rgba(224,49,19,.26)');
          g.addColorStop(1,'rgba(220,38,15,0)');
          ctx.fillStyle=g;ctx.fillRect(flare.x-rr,flare.y-rr,rr*2,rr*2);
          ctx.fillStyle='#fff6c2';ctx.beginPath();ctx.arc(flare.x,flare.y,.2,0,Math.PI*2);ctx.fill();
          ctx.fillStyle='rgba(210,210,200,.16)';
          ctx.beginPath();ctx.ellipse(flare.x+.6,flare.y-1.3,.85,1.55,-.25,0,Math.PI*2);ctx.fill();
        }
        const phrase=chants[Math.floor(t/3.5)%chants.length];
        ctx.font='bold 1.12px system-ui,Arial,sans-serif';
        ctx.textBaseline='middle';ctx.textAlign='center';
        for(const loc of [{x:18,y:-8},{x:57,y:H+4.4}]){
          const width=Math.min(43,Math.max(17,ctx.measureText(phrase).width+5));
          const bx=clamp(loc.x,2,W-width-2),by=loc.y;
          ctx.fillStyle='rgba(8,28,40,.92)';ctx.fillRect(bx,by,width,3.5);
          ctx.strokeStyle='rgba(197,243,215,.8)';ctx.lineWidth=.11;ctx.strokeRect(bx,by,width,3.5);
          ctx.fillStyle='#f5fff2';ctx.fillText(phrase,bx+width/2,by+1.8,width-3);
          ctx.beginPath();ctx.moveTo(bx+width*.34,by+3.5);ctx.lineTo(bx+width*.37,by+4.1);ctx.lineTo(bx+width*.4,by+3.5);ctx.fillStyle='#b4d8c7';ctx.fill();
        }
      }
      // tribün çatı gölgesi
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-STAND, -STAND, W + STAND * 2, 1.2); ctx.fillRect(-STAND, H + STAND - 1.2, W + STAND * 2, 1.2); ctx.fillRect(-STAND, -STAND, 1.2, H + STAND * 2); ctx.fillRect(W + STAND - 1.2, -STAND, 1.2, H + STAND * 2);
      // koşu bandı ve saha kenarı çimi
      ctx.fillStyle = '#3b3f45'; ctx.fillRect(-SEAT0, -SEAT0, W + SEAT0 * 2, H + SEAT0 * 2);
      ctx.fillStyle = '#236b2c'; ctx.fillRect(-2.4, -2.4, W + 4.8, H + 4.8);
      // kayan LED reklam panoları; golde tüm stadyum çevresinde yanıp sönen "GOOOL!"
      const goalLed = now - goalAt < 5200, blink = Math.floor(t * 6) % 2, ledCol = cheer && cheer.side === 'a' ? ac : hc;
      ctx.fillStyle = goalLed ? (blink ? ledCol : '#f5f7fa') : '#090d12';
      ctx.fillRect(0, -3.3, W, .9); ctx.fillRect(0, H + 2.4, W, .9);
      [[-3.3, 0], [W + 2.4, 0]].forEach(([x]) => { ctx.fillRect(x, 0, .9, GY0 - 2); ctx.fillRect(x, GY1 + 2, .9, H - GY1 - 2); });
      ctx.save(); ctx.beginPath(); ctx.rect(0, -3.3, W, .9); ctx.rect(0, H + 2.4, W, .9); ctx.clip();
      ctx.font = 'bold .62px system-ui,Arial,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const off = (t * 3.4) % ledSpan;
      for (let x = -off - ledSpan; x < W + ledSpan; x += ledSpan) ledWords.forEach(([w, col, dx]) => { ctx.fillStyle = goalLed ? (blink ? '#fff' : '#111') : col; const s2 = goalLed ? T('GOOOL!', 'GOAL!') : w; ctx.fillText(s2, x + dx, -2.83); ctx.fillText(s2, W - x - dx - 8, H + 2.87); });
      ctx.restore();
      // yan panolar: akan ışık şeritleri
      for (let y = (t * 4) % 3; y < H; y += 3) { if (y > GY0 - 3 && y < GY1 + 2) continue; ctx.fillStyle = goalLed ? (blink ? '#fff' : ledCol) : 'rgba(255,255,255,.55)'; ctx.fillRect(-3.15, y, .6, .9); ctx.fillRect(W + 2.55, H - y - .9, .6, .9); }
      if (diagnostics) diagnostics.led = goalLed ? 'goal' : 'scroll';
      // teknik alan ve yedek kulübesi: teknik direktör kenarda yürür, komut verince elini kaldırır; golde yedekler ayağa fırlar
      [['h', W / 2 - 15.5], ['a', W / 2 + 6.5]].forEach(([sd, x]) => {
        const col = sd === 'h' ? hc : ac, c = coach[sd], jump = cheer && since < 4 && cheer.side === sd;
        ctx.fillStyle = 'rgba(200,230,255,.3)'; ctx.fillRect(x, H + 1.3, 9, 1.05);
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.setLineDash([.4, .3]); ctx.lineWidth = .08; ctx.strokeRect(x - .5, H + .22, 10, 1.02); ctx.setLineDash([]);
        for (let k = 0; k < 7; k++) { const jy = jump ? -Math.abs(Math.sin(t * 9 + k)) * .9 - .45 : 0; ctx.fillStyle = col; ctx.fillRect(x + .5 + k * 1.18, H + 1.55 + jy, .62, .62); ctx.fillStyle = '#f2d2b0'; ctx.fillRect(x + .66 + k * 1.18, H + 1.42 + jy, .3, .2); }
        const cx = x + 4.5 + Math.sin(t * .45 + (sd === 'h' ? 0 : 2)) * 3.6, cy = H + .74, arm = c.arm > now || jump;
        ctx.fillStyle = '#14161a'; ctx.beginPath(); ctx.arc(cx, cy, .52, 0, 7); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = .16; ctx.stroke();
        if (arm) { ctx.strokeStyle = '#f2d2b0'; ctx.lineWidth = .18; ctx.beginPath(); ctx.moveTo(cx - .2, cy); ctx.lineTo(cx - .6, cy - 1 - Math.sin(t * 12) * .15); ctx.moveTo(cx + .2, cy); ctx.lineTo(cx + .6, cy - 1 - Math.cos(t * 12) * .15); ctx.stroke(); }
        c.x = cx; c.y = cy;
      });
      if (diagnostics) diagnostics.coach = { h: { x: coach.h.x, arm: coach.h.arm > now }, a: { x: coach.a.x, arm: coach.a.arm > now } };
      // ışık direkleri
      [[-STAND + 1.5, -STAND + 1.5], [W + STAND - 1.5, -STAND + 1.5], [-STAND + 1.5, H + STAND - 1.5], [W + STAND - 1.5, H + STAND - 1.5]].forEach(([x, y]) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, 'rgba(255,255,230,.32)'); g.addColorStop(1, 'rgba(255,255,230,0)'); ctx.fillStyle = g; ctx.fillRect(x - 26, y - 26, 52, 52);
        ctx.fillStyle = '#e9eef2'; ctx.fillRect(x - 1, y - 1, 2, 2); });
    }
    function startCheer(side) {
      cheer = { side, t: performance.now() };
      const cols = side === 'h' ? [hc, o.home.c2 || '#fff', '#fff'] : [ac, o.away.c2 || '#fff', '#fff'];
      const gx = dir[side] > 0 ? W + 5 : -5;
      for (let i = 0; i < 160; i++) confetti.push({ x: gx + (Math.random() - .5) * 8, y: Math.random() * H, vx: -dir[side] * (2 + Math.random() * 6), vy: (Math.random() - .5) * 4, life: 2.5 + Math.random() * 2, rot: Math.random() * 6, col: pickF(cols) });
      for (let i = 0; i < 80; i++) { const f = fans[rndF(fans.length)]; if (f.side === side) confetti.push({ x: f.x, y: f.y, vx: (Math.random() - .5) * 3, vy: (Math.random() - .5) * 3, life: 2 + Math.random() * 2, rot: 0, col: pickF(cols) }); }
    }
    let lastConf = 0;
    function drawConfetti() {
      const now = performance.now(), dt = lastConf ? Math.min(.05, (now - lastConf) / 1000) : 0; lastConf = now;
      for (let i = confetti.length - 1; i >= 0; i--) { const c = confetti[i]; c.life -= dt; if (c.life <= 0) { confetti.splice(i, 1); continue; } c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= .985; c.vy *= .985; c.rot += dt * 6;
        ctx.globalAlpha = Math.min(1, c.life); ctx.fillStyle = c.col; const w = .35 + Math.abs(Math.sin(c.rot)) * .35; ctx.fillRect(c.x - w / 2, c.y - .2, w, .4); }
      ctx.globalAlpha = 1;
    }


    /* --------- kontroller --------- */
    q('[data-k=next]').onclick = () => {
      cancelAnimationFrame(raf);
      const c = clips[ci];
      if (c) { // atlanan pozisyonun sonucunu uygula: gol skora, kırmızı kart sahaya
        if (c.out === 'goal' && !c.counted) { c.counted = true; if (c.side === 'h') score[0]++; else score[1]++; q('.m2d-sc').textContent = score[0] + ' – ' + score[1]; }
        if (c.kind === 'red') { const f = (plan && plan.fouler) || find(c.side === 'h' ? 'a' : 'h', c.fouler); if (f) startLeaving(f); }
      }
      beats = []; beat = null; flushDeferred(true); e3('cut', {}); nextClip(); if (ci < clips.length) { last = 0; raf = requestAnimationFrame(tick); }
    };
    q('[data-k=end]').onclick = () => { ci = clips.length; fullTime(); };
    q('[data-k=spd]').onclick = e => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; if (v3) v3.setSpeed(speed); e.target.textContent = speed === 1 ? '⏩ 2x' : speed === 2 ? '⏩ 4x' : '▶ 1x'; };
    // hücum planı etiketleri (canlı maçta seçilen taktik)
    const tag = side => { const s = styleOf(side); return s !== 'dengeli' ? `<small class="m2d-style">📋 ${esc(STYLES()[s] || s)}</small>` : ''; };
    q('.m2d-tm').insertAdjacentHTML('beforeend', tag('h')); q('.m2d-tm.r').insertAdjacentHTML('afterbegin', tag('a'));
    if (LIVE) {
      // canlı kontrol nesnesi: kariyer metin maçı olayları buraya gönderir
      const api = api0 = {
        push(c, cb) { if (phase === 'BITTI' || phase === 'KAPALI') { if (c.onShow) c.onShow(); if (cb) setTimeout(cb, 0); return; } c.cb = cb; const cur = clips[ci]; if (cur && cur.kind === 'idle' && state !== 'PLAYING') { clips.splice(ci + 1, 0, c); cutIdle = true; } else if (cur && cur.kind === 'idle') { clips.splice(ci + 1, 0, c); beats = []; beat = null; nextClip(); } else { let i = clips.length; while (i > ci + 1 && clips[i - 1].kind === 'idle') i--; clips.splice(i, 0, c); } },
        busy: () => { const cur = clips[ci]; return !!(cur && cur.kind !== 'idle') || clips.slice(ci + 1).some(x => x.kind !== 'idle'); },
        setMin(m, yazi) { if (phase === 'BITTI') return; curMin = m; minTxt = yazi || String(m); q('.m2d-min').textContent = minTxt + "'"; if (v3) v3.setMin(minTxt + "'"); applyMinute(m); },
        set3D(v) { want3D = !!v; if (v) start3D(); else stop3D(); }, is3D: () => !!v3 || v3wait,
        setMomentum(p) { momentum = clamp(p, 15, 85); },
        setSpeed(v) { speed = v; if (v3) v3.setSpeed(v); },
        setScore(h, a) { score = [h, a]; q('.m2d-sc').textContent = h + ' – ' + a; if (v3) v3.setScore(h, a); },
        sub(side, outName, inName, inPos, inNum, inCond) { const p = P[side].find(x => x.name === outName && !x.off); if (p) { usedNums[side].delete(p.num); p.name = inName; p.label = surname(inName); p.acc = null; p.lf = null; p.attrs = null; p.nef = 1; p.hd = null; p.lv = null; p.r = 75; if (inPos) p.pos = inPos; p.num = freeNum(side, p.pos, inNum); p.card = null; p.sync = false; p.stam = clamp(inCond == null ? 100 : inCond, 15, 100); p.traits = typeof Traits !== 'undefined' ? Traits.of(inName, p.pos, 75) : []; bubble('↔ ' + surname(inName), p, '#111'); if (v3) v3.banner(side, 'sub', T('ÇIKAN ', 'OFF ') + surname(outName), p.num + '  ' + surname(inName)); } },
        card(side, name, kind) { const p = P[side].find(x => x.name === name && !x.off); if (p) { p.card = kind === 'R' ? 'R' : 'Y'; fx.cards.push({ p, red: kind === 'R', t: performance.now() }); if (v3) v3.banner(side, kind === 'R' ? 'red' : 'yellow', kind === 'R' ? T('KIRMIZI KART', 'RED CARD') : T('SARI KART', 'YELLOW CARD'), p.num + '  ' + surname(p.name)); } },
        setStyle(side, st) { (side === 'h' ? o.home : o.away).style = st; },
        setPress(side, v) { pressHigh[side] = !!v; },
        // maç içi diziliş: oyuncular yeni yerlerine koşarak geçer
        reshape(side, list) { list.forEach(q => { const p = P[side].find(x => x.name === q.name && !x.off); if (p) p.base = shape(q); }); },
        setTactic(side, t) { tac[side] = Object.assign({}, t); },
        setCond(side, map) { P[side].forEach(p => { if (map && map[p.name] != null) { p.stam = clamp(map[p.name], 5, 100); p.sync = true; } }); },
        shout(side, txt) { coach[side].arm = performance.now() + 2800; if (txt) coach[side].say = { txt, t: performance.now() }; },
        pause(v) { paused = !!v; last = 0; },
        halftime() { if (phase === 'DEVRE' || phase === 'BITTI') return; phase = 'DEVRE'; if (CK) { CK.w = 0; CK.t = 0; } whistle(); if (o.onHalf) later(() => o.onHalf(score.slice())); FL = null; flight = null; needReset = true; halfCut = true; lastGoalBy = null; pendingRestart = null; beats = []; beat = null; holder = null; if (plan) plan.stage = 'over'; setState('HALFTIME'); paused = true; atHalf = true; },
        // ikinci yarı: devre arası bayrağı ayrı tutulur; pause(false) önce çağrılsa bile santra mutlaka başlar
        resume() { if (phase === 'BITTI') return; if (atHalf) { atHalf = false; paused = false; last = 0; phase = 'IKINCI'; if (curMin < 46) curMin = 46; flushDeferred(true); if (!beat) nextClip(); } else if (paused) { paused = false; last = 0; } },
        info: () => ({ wet, night, gk: Object.assign({}, gkCol), nums: { h: P.h.map(p => p.num), a: P.a.map(p => p.num) } }),
        sendOff(side, name) { const p = P[side].find(x => x.name === name); if (p) startLeaving(p); },
        end() { ended = true; }, finish() { fullTime(); }, phase: () => phase, score: () => score.slice(), stats: () => JSON.parse(JSON.stringify(sutIst)), time: () => simClock,
        // hava ve ışık maçı sıfırlamadan değişir: simülasyon durur, 3D sahne yeni ışıkla kurulur, kaldığı yerden sürer
        setWeather(w) { if (w.weather) wet = w.weather === 'rain'; if (w.night != null) night = !!w.night; if (!v3) return; const p0 = paused; paused = true; stop3D(); start3D(() => { paused = p0; last = 0; v3 && v3.setMin(minTxt + "'"); }); },
        gozlem: obs,
        flush() { flushDeferred(true); clips.forEach(fireShow); flushDeferred(true); },
        close
      };
      nextClip(); raf = requestAnimationFrame(tick); if (want3D) start3D();
      return api;
    }
    if (!clips.length) { com(1, T('Maçta kayda değer bir pozisyon olmadı.', 'There were no notable chances in this match.')); fullTime(); return; }
    if (reduce) speed = 2;
    nextClip(); raf = requestAnimationFrame(tick); if (want3D) start3D();
  }
  return { show, eylemOf, STYLES, foulRestart, maxShotDistance };
})();
