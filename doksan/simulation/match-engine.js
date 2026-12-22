/* DOKSAN — maç motoru. Skor önceden belirlenmez: top oyuncudan oyuncuya geçer, her pas/çalım/şut iki tarafın
   özellikleri, konumu ve yorgunluğuyla çözülür; skor ve bütün istatistikler bu olaylardan sayılır.
   Saf hesap (DOM yok). Canlı maç, hızlı simülasyon ve kendi ligindeki rakip maçları aynı motoru kullanır.
   Katsayılar simülasyon varsayımıdır: doğrulanmış maç verisiyle değil, lig ortalaması düzeyinde makul
   şut/gol/pas sayıları verecek biçimde ayarlandı (bkz. DOKSAN_ARCHITECTURE.md, tests/simulation/match-engine).
   Koordinat: topa sahip takım +x yönüne hücum eder; saha 105 × 68 m. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {}, P = D.player, rand = D.random, IX = P.IX;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, sig = z => 1 / (1 + Math.exp(-z)), hyp = Math.hypot;
  const GX = 105, GY = 34;
  // ayarlanabilir katsayılar (hepsi varsayım)
  const K = {
    home: 1.15,                       // ev sahibi etkisi (özellik puanı)
    pass: { base: 2.55, skill: .04, dist: .030, press: 1.25, open: 1.0, lane: .85 },
    dribble: { base: .12, skill: .034 }, foul: .092, yellow: .2, red: .0012,
    // xG: P(gol) = 1/(1+e^-z); uzaklık m, açı radyan
    xg: { b: -1.02, dist: -.108, angle: 1.32, press: -.95, head: -.62, long: .3, fk: .3, rebound: .5, one: .5 },
    fin: .017, gk: .019,              // bitirici ve kaleci özelliğinin 1 puanı (z birimi)
    shoot: 1.0, pen: 1.2
  };
  const STYLE = { // tercih çarpanları: kısa, uzun, kanat, ara pas, tempo, savunma çizgisi (m)
    dengeli: { s: 1, l: 1, w: 1, t: 1, k: 1, line: 0, ctr: 1 }, kisa: { s: 1.45, l: .5, w: .9, t: 1, k: .93, line: 2, ctr: .8 }, kanat: { s: 1, l: 1, w: 1.7, t: .85, k: 1, line: 1, ctr: 1, ex: -.08 },
    arapas: { s: 1.05, l: .8, w: .8, t: 1.75, k: 1.03, line: 1, ctr: 1.15, ex: .1 }, uzun: { s: .75, l: 1.9, w: 1, t: .9, k: 1.1, line: -3, ctr: 1.1, ex: -.2 }, kontra: { s: .85, l: 1.35, w: 1, t: 1.45, k: 1.12, line: -5, ctr: 1.7, ex: .04 }
  };
  const LINE = { KL: -99, ST: 0, BK: 3, OS: 13, KN: 21, FV: 29 };
  const DEFAULT_SLOTS = { KL: [[50, 94]], ST: [[37, 80], [63, 80]], BK: [[12, 74], [88, 74]], OS: [[28, 54], [50, 60], [72, 54]], KN: [[14, 24], [86, 24]], FV: [[50, 14]] };

  /* bireysel rol ve görev → sahadaki davranış. dx: hücumda ileri kayma (m), dy: içe kayma (m), sh: şut isteği, cr: orta isteği,
     dr: çalım isteği, th: ara pas arama, rv: topu isteme, tg: uzun topta hedef olma, gd: top kesme, sw: kaleci süpürücü.
     Bedeli de aynı yerden gelir: öne çıkan oyuncu top kaybında geç döner (bkz. block). Değerler denge varsayımıdır. */
  const NJ = { dx: 0, dy: 0, sh: 1, cr: 1, dr: 0, th: 0, rv: 0, tg: 0, gd: 0, sw: 0 };
  const JOB = {
    KL: { klasik: {}, libero: { sw: 1, rv: .1 } },
    ST: { klasik: { dx: -1, th: -.08, gd: .15 }, topcu: { dx: 3, th: .16, rv: .12 } },
    BK: { savunma: { dx: -6, cr: .6, dr: -.03, gd: .25 }, hucum: { dx: 7, cr: 1.5, dr: .03, rv: .08 } },
    OS: { onlibero: { dx: -7, sh: .65, gd: .5, th: -.05 }, b2b: { dx: 3, sh: 1.1, gd: .1 }, kurucu: { dx: -1, th: .2, rv: .22, sh: .9, gd: -.2 } },
    KN: { klasik: { dx: 1, dy: -3, cr: 1.22, sh: .85, dr: .02 }, ice: { dx: 2, dy: 4, cr: .8, sh: 1.45, dr: .04, th: .06, rv: .06 }, savunan: { dx: -7, cr: .95, sh: .8, gd: .4 } },
    FV: { bitirici: { dx: 3, sh: 1.18, rv: -.06 }, hedef: { dx: 1, tg: .4, rv: .05 }, sahte9: { dx: -9, sh: .85, th: .16, rv: .2 } }
  };
  const DUTY = { sav: { dx: -5, sh: .8, cr: .85, gd: .25 }, huc: { dx: 5, sh: 1.12, cr: 1.1, gd: -.2 } };
  function job(pos, role, duty) {
    const a = (JOB[pos] || {})[role], b = pos === 'KL' ? null : DUTY[duty]; if (!a && !b) return NJ;
    const j = { ...NJ, ...a }; if (b) { j.dx += b.dx; j.sh *= b.sh; j.cr *= b.cr; j.gd += b.gd; } return j;
  }
  /* tercihin bedeli: öne çıkan rol, yüksek hat ve geniş oyun arkada alan bırakır; tersi ceza sahasını kalabalıklaştırır.
     Rakibin şut kalitesine eklenir (z birimi). Eşit takımlarda hiçbir seçenek bedelsiz üstün olmasın diye ölçülerek ayarlandı. */
  const EXW = { ST: .6, BK: .4, OS: 1.4, KN: .9, FV: .3, KL: 0 };
  function exposure(t) {
    let e = 0; for (const p of t.players) if (!p.off) e += p.j.dx * EXW[p.pos]; e /= 10;
    const ti = t.ti || {}, l = ti.line === 'yuksek' ? .19 : ti.line === 'derin' ? -.18 : 0, w = ti.width === 'dar' ? -.13 : ti.width === 'genis' ? .06 : 0;
    return clamp((e > 0 ? .085 : -.17) * Math.pow(Math.abs(e), .75), -.45, .35) + l + w + (t.S.ex || 0) + ((t.press == null ? .3 : t.press) - .3) * .16;
  }
  const inward = (y, dy) => Math.abs(y - 34) < 3 ? 0 : (y < 34 ? dy : -dy);
  // 2D/3D sahada görünen diziliş noktası: motorla aynı rol kaymasının yarısı (x: 0–100 sol-sağ, y: 0 rakip kale)
  const jobSlot = (pos, role, duty, x, y) => { const j = job(pos, role, duty); return [clamp(x + inward(x * .68, j.dy) / .68 * .8, 5, 95), pos === 'KL' ? y : clamp(y - j.dx * .55, 9, 88)]; };

  /* takım: { name, style, press 0–1, line m, A, B (hücum/savunma ek puanı), players:[{ id, name, pos, slot:[x,y], at, cond, day, morale }] } */
  // Manager instructions are applied to the original plan on every refresh.
  // These are game balance parameters, not measured tracking data.
  function instructions(t) {
    const base = STYLE[t.style] || STYLE.dengeli, ti = t.ti;
    if (!ti) return base;
    const width = ti.width === 'dar' ? .82 : ti.width === 'genis' ? 1.16 : 1;
    const tempo = ti.tempo === 'yavas' ? .88 : ti.tempo === 'hizli' ? 1.14 : 1;
    const line = ti.line === 'derin' ? -2 : ti.line === 'yuksek' ? 2 : 0;
    return { ...base, man: ti.mark === 'adam' ? 1 : 0, width, w: base.w * width, k: base.k * tempo, line: base.line + line };
  }
  function prep(t) {
    const used = {};
    t.players.forEach(p => {
      if (!p.slot) { const l = DEFAULT_SLOTS[p.pos] || [[50, 50]], i = used[p.pos] = (used[p.pos] || 0) + 1; p.slot = l[(i - 1) % l.length]; }
      p.bx = (100 - p.slot[1]) * 1.05; p.by = p.slot[0] * .68; p.j = job(p.pos, p.role, p.duty); p.jy = inward(p.by, p.j.dy); if (!p.s) p.s = blank(); tune(p);
    });
    if (!t.s) t.s = { shots: 0, on: 0, xg: 0, corners: 0, fouls: 0, off: 0, pass: 0, passOk: 0, poss: 0, tackles: 0, saves: 0, goals: 0 };
    let q = 0, n = 0; t.players.forEach(p => { if (!p.off && p.pos !== 'KL') { q += p.at[IX.pas] + p.at[IX.dec] + p.at[IX.tac] * .5 + p.at[IX.wor] * .5; n++; } }); t.q = n ? q / n / 3 : 50;
    t.S = instructions(t); t.ex = exposure(t); t.A = t.A || 0; t.B = t.B || 0; return t;
  }
  const blank = () => ({ g: 0, a: 0, sh: 0, on: 0, ps: 0, ok: 0, key: 0, tk: 0, sv: 0, fo: 0, xg: 0, lost: 0 });
  // yorgunluk, günlük form ve moral özelliklere o an uygulanır
  function tune(p) { const c = p.cond == null ? 100 : p.cond; p.f = .86 + .14 * clamp(c / 88, 0, 1); p.m = (p.day || 0) * .55 + clamp(((p.morale == null ? 70 : p.morale) - 68) / 12, -2, 2) + (p.fit || 0); return p; }
  const v = (p, k) => (66 + (p.at[IX[k]] - 66) * FLAT) * p.f + p.m, FLAT = .62; // farkları yumuşatır: tek özellik maçı belirlemez
  const live = t => t.players.filter(p => !p.off), keeper = t => { let b = null; for (const p of t.players) if (!p.off && (p.pos === 'KL' || !b)) { b = p; if (p.pos === 'KL') break; } return b; };

  function start(o) {
    const rng = o.rng || rand.next, H = prep(o.home), A = prep(o.away), T = [H, A], num = () => rng() + rng() - 1;
    const M = { h: H, a: A, min: 0, score: [0, 0], ev: [], extra: 0, over: false };
    let who = rng() < .5 ? 0 : 1, sec = 0, ball, hold = null, trans = 0, prevPass = null, chain = 0, dead = 0, out = null;
    const adv = i => (o.neutral ? 0 : i === 0 ? K.home : -K.home * .35);
    const emit = e => { e.min = M.min; e.t = who === 0 ? 'h' : 'a'; M.ev.push(e); if (out) out.push(e); return e; };

    // savunmacıların o anki konumu (hücum eden takımın koordinatında)
    const DP = []; let dn = 0, tight = 1;
    function block(bx, by) {
      const d = T[1 - who], b = GX - bx, line = clamp(b - 13 + d.S.line + (d.line || 0), 13, 46) + (trans > 0 ? 9 : 0); dn = 0; tight = 1 + clamp((d.S.line + (d.line || 0)) * .035, -.3, .2); // geri çekilen takım daha sıkı durur
      for (const p of d.players) { if (p.off || p.pos === 'KL') continue; const L = LINE[p.pos], x = clamp(line + L * .8 + num() * 3 + (trans > 0 && p.j.dx > 0 ? p.j.dx * 1.1 : p.j.dx * .15), 5, 92), pull = p.pos === 'FV' ? .15 : .42, y = clamp(68 - p.by + (by - (68 - p.by)) * pull * .8 + num() * 4, 1, 67); const q = DP[dn] || (DP[dn] = {}); q.p = p; q.x = GX - x; q.y = y; dn++; }
      return GX - line; // ofsayt çizgisi
    }
    const near = (x, y) => { let b = null, bd = 99; for (let i = 0; i < dn; i++) { const d = hyp(DP[i].x - x, DP[i].y - y); if (d < bd) { bd = d; b = DP[i].p; } } return [b, bd]; };
    const press = (d, t) => clamp(Math.exp(-d * tight / 5.2) * (.8 + (t.press || 0) * .5), 0, 1.15);
    const lane = (x1, y1, x2, y2) => { let n = 0; const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1; for (let i = 0; i < dn; i++) { const u = clamp(((DP[i].x - x1) * dx + (DP[i].y - y1) * dy) / l2, .15, .9), d = hyp(DP[i].x - x1 - u * dx, DP[i].y - y1 - u * dy); if (d < 2.6 / tight) n += 1 - d * tight / 2.6; } return T[1 - who].S.man ? n * .85 : n; }; // adam markajında pas yolları daha açık kalır
    const spot = (p, bx, by, off) => { const t = T[who], fwd = (p.bx - 50) * .62 + p.j.dx * .85 + (t.A > 1 ? 2 : 0); return [clamp(Math.min(bx + fwd * (bx > 70 ? .75 : 1) + num() * 6 + (trans > 0 ? 5 : 0), off - .3 + (p.pos === 'FV' || p.pos === 'KN' ? num() * 1.1 : -2)), 3, 101), clamp(p.by + p.jy + (p.by - 34) * ((t.S.width || 1) - 1) + (by - 34) * .22 + num() * 6, 2, 66)]; };
    function pickBy(t, w) { let s = 0; const l = t.players, W = pickBy.W || (pickBy.W = []); for (let i = 0; i < l.length; i++) { W[i] = l[i].off ? 0 : Math.max(0, w(l[i])); s += W[i]; } let r = rng() * s; for (let i = 0; i < l.length; i++) { r -= W[i]; if (r <= 0 && W[i] > 0) return l[i]; } return keeper(t); }

    const tick = s => { sec += s; T[who].s.poss += Math.min(s, 6); };
    function give(i, x, y, p) { who = i; ball = [clamp(x, 2, 103), clamp(y, 1, 67)]; hold = p || nearest(T[i], ball[0], ball[1]); prevPass = null; chain = 0; }
    function nearest(t, x, y) { let b = null, bd = 1e9; for (const p of t.players) { if (p.off || (p.pos === 'KL' && x > 20)) continue; const d = hyp(p.bx * .8 + 8 - x, p.by - y) + rng() * 10; if (d < bd) { bd = d; b = p; } } return b || keeper(t); }
    function lose(x, y, p) { if (hold) hold.s.lost++; give(1 - who, GX - x, 68 - y, p); trans = 3; }
    function goalKick() { const t = 1 - who; dead += 18; give(t, 10, 34, keeper(T[t])); trans = 0; }
    function kickoff(i) { give(i, 50, 34); trans = 0; }

    /* ---- şut ---- */
    function chance_(x, y, pr, o2) { const dx = GX - x, dy = Math.abs(y - GY), dist = hyp(dx, dy), a = Math.abs(Math.atan2(7.32 * dx, dx * dx + dy * dy - 13.4)), X = K.xg; return X.b + T[1 - who].ex - (tight < 1 ? (1 - tight) * 1.1 : 0) + X.dist * dist + X.angle * a + X.press * pr + (o2.head ? X.head : 0) + (o2.long ? X.long : 0) + (o2.fk ? X.fk : 0) + (o2.rebound ? X.rebound : 0) + (o2.one ? X.one : 0); }
    function shoot(p, x, y, pr, how, as, o2) {
      o2 = o2 || {}; const at = T[who], df = T[1 - who], gk = keeper(df), z = how === 'pen' ? K.pen : chance_(x, y, pr, o2) + (o2.long && gk && gk.j.sw ? .25 : 0), xg = sig(z);
      const fin = how === 'pen' ? v(p, 'pen') * .6 + v(p, 'com') * .4 : how === 'fk' ? v(p, 'fre') * .8 + v(p, 'tec') * .2 : o2.head ? v(p, 'hea') * .7 + v(p, 'jum') * .3 : o2.long ? v(p, 'lon') * .65 + v(p, 'tec') * .35 : v(p, 'fin') * .6 + v(p, 'com') * .25 + v(p, 'tec') * .15;
      const kq = gk ? gk.pos === 'KL' ? v(gk, 'ref') * .4 + v(gk, how === 'through' ? 'one' : 'han') * .3 + v(gk, o2.head || how === 'corner' ? 'aer' : 'pos') * .3 : 18 : 5;
      const ref = 68, pg = sig(z + (fin + at.A * .55 + adv(who) * .5 - ref) * K.fin - (kq + df.B * .55 + adv(1 - who) * .5 - ref) * K.gk);
      at.s.shots++; at.s.xg += xg; p.s.sh++; p.s.xg += xg; if (as) as.s.key++;
      const blk = how === 'pen' ? 0 : clamp(.10 + pr * .24 + (o2.long ? .08 : 0) + (o2.one ? -.08 : 0), .02, .42), r = rng();
      let res; if (r < pg) res = 'goal'; else { const q = rng(); res = q < blk ? 'block' : q < blk + (1 - blk) * clamp(.36 + (fin - 65) * .003 + (how === 'pen' ? .3 : 0) - (o2.long ? .04 : 0), .15, .8) ? 'save' : rng() < .045 ? 'post' : 'miss'; }
      if (res === 'goal' || res === 'save') { at.s.on++; p.s.on++; }
      const e = emit({ k: 'shot', p, as: as || null, out: res, how, xg, x, y, head: !!o2.head });
      dead += 4;
      if (res === 'goal') { M.score[who]++; at.s.goals++; p.s.g++; if (as) as.s.a++; dead += 42; kickoff(1 - who); return e; }
      if (res === 'save') { df.s.saves++; if (gk) gk.s.sv++; if (rng() < .30) return corner(); if (how !== 'rebound' && rng() < .09) { const s = pickBy(at, q => q.pos === 'FV' ? 3 : q.pos === 'KN' ? 1.6 : q.pos === 'OS' ? 1 : .2); return shoot(s, 97 - rng() * 5, 34 + num() * 6, .55, 'rebound', null, { rebound: true }); } dead += 8; give(1 - who, 10, 34, gk); trans = rng() < .3 ? 2 : 0; return e; }
      if (res === 'block' && rng() < .42) return corner();
      if (res === 'block') { lose(x, y); return e; }
      if (res === 'post' && rng() < .5) { lose(98, 34); return e; }
      goalKick(); return e;
    }
    function corner() {
      const at = T[who], df = T[1 - who]; at.s.corners++; dead += 24; const tk = pickBy(at, p => p.pos === 'KL' ? 0 : Math.pow(1.09, v(p, 'cro')));
      emit({ k: 'corner', p: tk });
      const hd = pickBy(at, p => p === tk || p.pos === 'KL' ? 0 : ({ ST: 3, FV: 2.4, OS: 1, KN: .6, BK: .5 }[p.pos]) * Math.pow(1.07, v(p, 'hea') * .6 + v(p, 'jum') * .4 - 60)), dd = pickBy(df, p => p.pos === 'KL' ? 0 : Math.pow(1.05, v(p, 'hea')));
      const w = sig(-1.0 + (v(tk, 'cro') - 65) * .015 + (v(hd, 'hea') + v(hd, 'jum') - v(dd, 'hea') - v(dd, 'jum')) * .018 + (at.A - df.B) * .02);
      if (rng() < w) return shoot(hd, 95 + rng() * 5, 34 + num() * 7, .45 + rng() * .35, 'corner', tk, { head: true });
      if (rng() < .10) { const s = pickBy(at, p => p.pos === 'OS' || p.pos === 'KN' ? Math.pow(1.06, v(p, 'lon')) : 0); return shoot(s, 82 + rng() * 4, 34 + num() * 12, .5, 'long', null, { long: true }); }
      lose(92, 34, rng() < .45 ? keeper(df) : dd);
    }
    function freeKick(x, y) {
      const at = T[who]; dead += 26; const dist = hyp(GX - x, y - GY);
      if (dist < 30 && dist > 17 && Math.abs(y - 34) < 17 && rng() < .62) { const p = pickBy(at, q => q.pos === 'KL' || q.pos === 'ST' || q.pos === 'BK' ? 0 : Math.pow(1.16, v(q, 'fre') - 60)); return shoot(p, x, y, .25, 'fk', null, { fk: true, long: true }); }
      if (x > 70 && rng() < .55) return cross(pickBy(at, q => q.pos === 'KL' ? 0 : Math.pow(1.09, v(q, 'cro'))), x, y, true);
      hold = nearest(at, x, y); ball = [x, y]; trans = 0; prevPass = null;
    }
    function foul(x, y, df) { // faulü yapan savunma oyuncusu
      const t = T[1 - who]; t.s.fouls++; df.s.fo++; const box = x > 88.5 && y > 13.8 && y < 54.2, dogso = x > 76 && rng() < .012;
      let card = null; if (dogso || rng() < K.red) card = 'red'; else if (rng() < K.yellow * (.55 + v(df, 'agg') / 130) * (df.yc ? .28 : 1) * (x > 65 ? 1.25 : 1) * (box ? 1.7 : 1)) { df.yc = (df.yc || 0) + 1; card = df.yc >= 2 ? 'second' : 'yellow'; }
      const e = emit({ k: 'foul', p: hold, by: df, card, pen: box, dogso: card === 'red', x, y }); if (card === 'red' || card === 'second') { df.off = true; }
      if (box) { dead += 55; const p = pickBy(T[who], q => q.pos === 'KL' ? 0 : Math.pow(1.2, v(q, 'pen') - 60)); shoot(p, 94, 34, 0, 'pen', null); return e; }
      freeKick(x, y); return e;
    }
    function cross(p, x, y, set) {
      const at = T[who], df = T[1 - who], pr = set ? .1 : press(near(x, y)[1], df); tick(2.5); p.s.ps++; at.s.pass++;
      if (!set && rng() < .10 + pr * .16) { if (rng() < .5) return corner(); return lose(x, y); }
      const back = !set && x > 95 && rng() < .38, tg = pickBy(at, q => q === p || q.pos === 'KL' ? 0 : ({ FV: 3.4, KN: 1.5, OS: 1.2, ST: set ? 2.2 : .15, BK: .3 }[q.pos]) * (back ? 1 : Math.pow(1.05, v(q, 'hea') * .5 + v(q, 'ant') * .5 - 60))), dd = pickBy(df, q => q.pos === 'KL' ? .5 : ({ ST: 4, BK: 2, OS: 1, KN: .3, FV: .1 }[q.pos] || .1));
      const w = sig((back ? -.45 : -1.05) + (v(p, 'cro') - 65) * .026 + ((back ? v(tg, 'ant') + v(tg, 'fir') : v(tg, 'hea') + v(tg, 'jum')) - (back ? v(dd, 'ant') + v(dd, 'pos') : v(dd, 'hea') + v(dd, 'jum'))) * .016 + (at.A + adv(who) - df.B - adv(1 - who)) * .035 + (trans > 0 ? .3 : 0));
      if (rng() < w) { p.s.ok++; at.s.passOk++; return shoot(tg, back ? 90 + rng() * 6 : 93 + rng() * 6, 34 + num() * (back ? 9 : 7), .4 + rng() * .4, back ? 'cutback' : 'cross', p, { head: !back && rng() < .72 }); }
      if (rng() < .2) return corner(); const gk = keeper(df); if (gk && rng() < .25 + (v(gk, 'cmd') - 60) * .006) { dead += 6; lose(100, 34, gk); trans = 0; return; }
      dd.s.tk++; lose(92, 34 + num() * 14, dd);
    }

    /* ---- bir aksiyon: topa sahip oyuncunun kararı ---- */
    function act() {
      const at = T[who], df = T[1 - who], p = hold && !hold.off ? hold : nearest(at, ball[0], ball[1]), S = at.S; hold = p;
      let [x, y] = ball; const off = block(x, y), [nd, d0] = near(x, y), pr = p.pos === 'KL' ? .1 : press(d0, df) * (trans > 0 ? .8 : 1), edge = (at.A + adv(who)) - (df.B + adv(1 - who));
      // orta alan üstünlüğü: iyi takım, rakibin oyun kurmasını daha sık bozar
      if (x < 66 && nd && p.pos !== 'KL' && rng() < clamp(.022 - (at.q - df.q + edge * .4) * .0055 + ((df.press || 0) - .3) * .02 + nd.j.gd * .012, 0, .1) / (S.s > 1.2 ? 1.5 : 1)) { tick(2); nd.s.tk++; df.s.tackles++; return lose(x, y, nd); }
      if (trans > 0) trans--; chain++;
      const dist = hyp(GX - x, y - GY);
      // savunmacı uzaktan şut denemez. Şut isteği: konum kalitesi, baskı ve oyuncunun karar verme özelliği
      if (p.pos !== 'KL' && dist < 33) {
        const long = dist > 18.5, q = sig(chance_(x, y, pr, { long })), will = clamp((long ? .062 + (v(p, 'lon') - 60) * .0032 : .10 + q * 2.0) * K.shoot * (1 + edge * .02) * (long ? 1 - (v(p, 'dec') - 60) * .006 : 1) * p.j.sh, .008, .85);
        if (!(long && (p.pos === 'ST' || p.pos === 'BK')) && rng() < will) { tick(1.5); const how = long ? 'long' : trans > 0 || (prevPass && prevPass.kind === 'through') ? 'through' : Math.abs(p.by - 34) > 14 && Math.abs(y - 34) > 5 ? 'cutin' : prevPass && prevPass.kind === 'long' ? 'target' : 'through'; return shoot(p, x, y, pr, how, prevPass && prevPass.from !== p ? prevPass.from : null, { long }); }
      }
      if (x > 80 && Math.abs(y - 34) > 14 && p.pos !== 'KL' && rng() < .40 * S.w * p.j.cr) return cross(p, x, y);
      // çalım
      const wantD = p.pos === 'KL' ? 0 : clamp(.10 + (v(p, 'dri') - 60) * .005 + (pr > .35 ? .05 : 0) + (trans > 0 ? .1 : 0) - (x < 35 ? .07 : 0) + p.j.dr, .02, .42);
      if (nd && rng() < wantD) {
        const space = d0 > 9, z = K.dribble.base + (v(p, 'dri') * .4 + v(p, 'agi') * .2 + v(p, 'acc') * .25 + v(p, 'bal') * .15 - v(nd, 'tac') * .5 - v(nd, 'pos') * .2 - v(nd, 'spd') * .2 - v(nd, 'str') * .1) * K.dribble.skill + edge * .04 + (space ? 1.1 : 0) + (df.S.man ? .15 : 0); tick(2.6); // adam markajında geçilen oyuncunun arkası boştur
        if (rng() < sig(z)) { ball = [clamp(x + 5 + rng() * 9 + (trans > 0 ? 6 : 0) + (df.S.man ? 1 : 0), 2, 101), clamp(y + num() * 7 + (x > 72 ? (34 - y) * .12 : 0), 1, 67)]; return; }
        if (rng() < K.foul * 2.0 * (.6 + v(nd, 'agg') / 160)) return foul(x, y, nd);
        nd.s.tk++; df.s.tackles++; if (rng() < .22) { dead += 9; return; } return lose(x, y, nd); // taç: top bizde kalır
      }
      if (nd && pr > .3 && rng() < K.foul * pr * .55) return foul(x, y, nd);
      // baskı altında uzaklaştırma
      if (x < 28 && pr > .55 && rng() < .30 - (v(p, 'com') - 60) * .005) { tick(3); at.s.pass++; p.s.ps++; const nx = clamp(x + 38 + rng() * 14, 40, 85); if (rng() < .27) { ball = [nx, 34 + num() * 24]; hold = nearest(at, nx, ball[1]); at.s.passOk++; p.s.ok++; prevPass = { from: p, kind: 'long' }; return; } return lose(nx, 34 + num() * 20); }
      // pas: birkaç seçenek görür, karar verme ve görüş en iyisini seçme ihtimalini artırır
      const see = 3 + (rng() < (v(p, 'vis') - 45) / 50 ? 1 : 0) + (rng() < (v(p, 'dec') - 45) / 60 ? 1 : 0), n = at.players.length, dk = keeper(df); let best = null, bu = -99;
      for (let i = 0; i < see; i++) {
        const q = at.players[Math.floor(rng() * n)]; if (q === p || q.off || (q.pos === 'KL' && (x > 45 || rng() < .5))) continue;
        const [qx, qy] = q.pos === 'KL' ? [8, 34] : spot(q, x, y, off), L = hyp(qx - x, qy - y); if (L < 3 || L > 62) continue;
        const od = near(qx, qy)[1], open = clamp(od * tight / 9 - (df.S.man ? .17 : 0), 0, 1), ln = lane(x, y, qx, qy), gain = qx - x, thr = gain > 9 && qx > 60 && od < 8 && off - qx < 7, long = L > 30, wide = Math.abs(qy - 34) > 18;
        const sk = long ? v(p, 'pas') * .5 + v(p, 'vis') * .25 + v(p, 'tec') * .25 : v(p, 'pas') * .65 + v(p, 'dec') * .2 + v(p, 'tec') * .15, C = K.pass;
        const z = C.base + (sk - 66) * C.skill - Math.max(0, L - 12) * C.dist - pr * C.press + (open - .5) * C.open - ln * C.lane - (thr ? .95 + (dk && dk.j.sw ? .16 : 0) : 0) + (v(q, 'fir') - 66) * .01 + edge * .02;
        const u = sig(z) * 2.2 + gain * .030 * (gain > 0 ? 1 : .8) + open * .5 + (thr ? .32 * S.t + p.j.th : 0) + q.j.rv + (long ? (S.l - 1) * .55 - .25 + q.j.tg : (S.s - 1) * .5) + (wide ? (S.w - 1) * .6 : 0) + (trans > 0 && gain > 0 ? .25 * S.ctr : 0) + (qx > 82 ? .25 : 0) + num() * (.75 - (v(p, 'dec') - 60) * .006);
        if (u > bu) { bu = u; best = [q, qx, qy, z, thr, long, L]; }
      }
      if (!best) { tick(1.5); ball = [clamp(x + num() * 3, 3, 100), y]; return; }
      const [q, qx, qy, z, thr, long, L] = best; tick((1.9 + L * .045 + rng() * 1.9) / S.k); at.s.pass++; p.s.ps++;
      if (thr && rng() < clamp(.072 - (v(q, 'ant') - 60) * .0009 + ((df.line || 0) + (df.ti ? df.S.line - (STYLE[df.style] || STYLE.dengeli).line : 0)) * .004, .02, .16)) { at.s.off++; emit({ k: 'offside', p: q }); dead += 14; at.s.pass--; p.s.ps--; return give(1 - who, GX - qx, 68 - qy); }
      if (rng() < sig(z)) {
        at.s.passOk++; p.s.ok++; prevPass = { from: p, kind: thr ? 'through' : long ? 'long' : 'short' }; hold = q; ball = [thr ? clamp(qx + 4 + rng() * 6, 0, 99) : qx, qy];
        if (thr && ball[0] > 84 && Math.abs(qy - 34) < 15 && rng() < .46) { tick(2); const c = near(ball[0], ball[1]); return shoot(q, ball[0], qy + (34 - qy) * .4, press(c[1], df) * .7, 'through', p, { one: true }); }
        return;
      }
      if (rng() < .20) { dead += 9; if (rng() < .5) return give(1 - who, GX - qx, qy < 34 ? 67 : 1); return; } // top taca çıktı
      const c = near((x + qx) / 2 + num() * 8, (y + qy) / 2)[0]; if (c && rng() < .4) c.s.tk++; lose(x + (qx - x) * (.4 + rng() * .5), y + (qy - y) * .6, c);
    }

    /* ---- zaman ---- */
    // bir dakika oynatır; o dakikanın olaylarını döndürür. 45. ve son dakikaya duraklamalar eklenir.
    M.minute = () => {
      M.min++; out = []; let end = 60; if (M.min === 45) end += 60 * Math.round(.6 + rng() * 1.8); if (M.min === 46 || M.min === 1) kickoff(M.min === 1 ? who : who);
      let guard = 0; while (sec < end && guard++ < 160) { if (dead > 0) { const d = Math.min(dead, end - sec); sec += d; dead -= d; if (sec >= end) break; } if (!live(T[who]).length) break; act(); }
      sec = Math.max(0, sec - end); const r = out; out = null; return r;
    };
    M.added = () => clamp(2 + Math.round((H.s.goals + A.s.goals) * .4 + (H.s.fouls + A.s.fouls) * .06 + rng() * 2), 2, 8);
    M.tire = (t, k) => t.players.forEach(p => { if (p.off) return; if (p.cond == null) p.cond = 100; p.cond = clamp(p.cond - k * P.stamina(p), 0, 100); tune(p); });
    M.tune = t => t.players.forEach(tune);
    M.replace = (t, out_, in_) => { const i = t.players.indexOf(out_); if (i < 0) return; in_.slot = out_.slot; in_.bx = out_.bx; in_.by = out_.by; in_.role = out_.role; in_.duty = out_.duty; in_.j = job(in_.pos, in_.role, in_.duty); in_.jy = inward(in_.by, in_.j.dy); in_.s = in_.s || blank(); tune(in_); (t.gone = t.gone || []).push(out_); t.players[i] = in_; if (hold === out_) hold = in_; if (prevPass && prevPass.from === out_) prevPass = null; };
    M.setTeam = t => { prep(t); if (hold && !t.players.includes(hold) && !T[1 - T.indexOf(t)].players.includes(hold)) { hold = null; prevPass = null; if (!ball) ball = [50, 34]; } };
    kickoff(who); return M;
  }

  /* ---- rakibin takım talimatları: oyun anlayışından ve güç farkından (rakip − sen) çıkar ---- */
  const PLAN = { dengeli: {}, kisa: { line: 'yuksek', width: 'genis', tempo: 'yavas' }, kanat: { width: 'genis' }, arapas: { press: 'yuksek', line: 'yuksek', width: 'dar' }, uzun: { tempo: 'hizli' }, kontra: { press: 'dusuk', line: 'derin', tempo: 'hizli' } };
  const pressOf = ti => ti.press === 'yuksek' ? .7 : ti.press === 'dusuk' ? .15 : .3;
  function plan(style, diff) {
    const t = { press: 'orta', line: 'orta', width: 'normal', tempo: 'normal', mark: 'alan', ...PLAN[style] };
    if (diff <= -5) { t.line = 'derin'; t.width = 'dar'; if (t.press === 'yuksek') t.press = 'orta'; } else if (diff >= 6 && t.line === 'derin') t.line = 'orta'; return t;
  }
  // maç içi karşı hamle: karşısındaki talimata tek bir cevap verir; iyi teknik direktör (q 1–5) daha sık görür
  function react(t, opp, min, q, rng) {
    if (![28, 46, 63].includes(min) || !t.ti || !opp.ti || rng() > .12 + q * .11) return null; const o = opp.ti, a = [];
    if (o.line === 'yuksek' && t.ti.tempo !== 'hizli') a.push(['tempo', 'hizli', 'line']); if (o.press === 'yuksek' && t.ti.width !== 'genis') a.push(['width', 'genis', 'press']); if (o.width === 'dar' && t.ti.width !== 'genis') a.push(['width', 'genis', 'narrow']); if (o.width === 'genis' && t.ti.width !== 'dar') a.push(['width', 'dar', 'wide']); if (o.line === 'derin' && t.ti.line !== 'yuksek') a.push(['line', 'yuksek', 'deep']);
    if (!a.length) return null; const c = a[Math.floor(rng() * a.length)]; t.ti = { ...t.ti, [c[0]]: c[1] }; t.S = instructions(t); t.ex = exposure(t); return { key: c[0], to: c[1], why: c[2] };
  }

  /* ---- yapay zekâ teknik direktörü: skora ve dakikaya göre taktik ve oyuncu değişikliği ---- */
  function manage(M, t, diff, min, rng) {
    const base = t.base || (t.base = { A: t.A, B: t.B, style: t.style, press: t.press || .3, line: t.line || 0 }), old = t.mode || 'normal';
    let mode = 'normal'; if (min >= 60 && diff < 0) mode = min >= 80 || diff <= -2 ? 'yuklen' : 'hucum'; else if (min >= 70 && diff > 0) mode = min >= 82 ? 'kapan' : 'koru'; if (diff <= -4) mode = 'normal';
    if (mode !== old) { t.mode = mode; const d = { normal: [0, 0, 0, 0], hucum: [1.4, -1.3, .15, 3], yuklen: [2.4, -2.8, .25, 6], koru: [-1.2, 1.1, -.1, -3], kapan: [-2.3, 2, -.15, -6] }[mode]; t.A = base.A + d[0]; t.B = base.B + d[1]; t.press = clamp(base.press + d[2], 0, 1); t.line = base.line + d[3]; t.style = mode === 'yuklen' && min >= 80 ? 'uzun' : mode === 'kapan' ? 'kontra' : base.style; t.S = instructions(t); t.ex = exposure(t); }
    const subs = []; if (t.bench && t.bench.length && (t.subs || 0) < 5 && [58, 66, 74, 82].includes(min)) {
      const tired = t.players.filter(p => !p.off && p.pos !== 'KL').sort((a, b) => (a.cond - (a.yc ? 8 : 0)) - (b.cond - (b.yc ? 8 : 0)));
      for (const o of tired.slice(0, 4)) { if (subs.length >= (min === 66 ? 2 : 1) || t.subs >= 5) break; const same = t.bench.filter(b => b.pos === o.pos).sort((a, b) => b.r - a.r)[0]; if (!same || (same.r < o.r - 5 && o.cond > 60)) continue; t.bench.splice(t.bench.indexOf(same), 1); M.replace(t, o, same); t.subs = (t.subs || 0) + 1; subs.push([o, same]); }
    }
    return { mode: mode !== old ? mode : null, subs };
  }
  // tarafsız/hızlı tam maç. knockout: beraberlikte 30 dk uzatma ve gerçek oyuncularla seri penaltılar
  function play(o) {
    const rng = o.rng || rand.next, M = start(o); let last = 90;
    const run = to => { while (M.min < to) { M.minute(); if (M.min % 5 === 0) { M.tire(M.h, 1.6); M.tire(M.a, 1.6); manage(M, M.h, M.score[0] - M.score[1], M.min + (M.min % 10 ? 1 : 0), rng); } if (M.min >= 55) [[M.h, 1], [M.a, -1]].forEach(([t, s]) => manage(M, t, s * (M.score[0] - M.score[1]), M.min, rng)); } };
    run(90); last += M.added(); run(last); let et = false, pens = null;
    if (o.knockout && M.score[0] === M.score[1]) { et = true; run(last + 30); if (M.score[0] === M.score[1]) pens = shootout(M, rng); }
    return { gh: M.score[0], ga: M.score[1], et, pens, M };
  }
  function shootout(M, rng) {
    const order = t => t.players.filter(p => !p.off).sort((a, b) => (v(b, 'pen') + v(b, 'com')) - (v(a, 'pen') + v(a, 'com'))), O = [order(M.h), order(M.a)], G = [keeper(M.a), keeper(M.h)], s = [0, 0];
    const kick = (i, n) => { const p = O[i][n % O[i].length], g = G[i]; return rng() < sig(K.pen + (v(p, 'pen') * .5 + v(p, 'com') * .5 - 68) * .02 - (v(g, 'ref') - 68) * .012); };
    for (let n = 0; n < 5; n++) { if (kick(0, n)) s[0]++; if (s[0] > s[1] + 5 - n || s[1] > s[0] + 4 - n) break; if (kick(1, n)) s[1]++; if (s[0] > s[1] + 4 - n || s[1] > s[0] + 4 - n) break; }
    for (let n = 5; s[0] === s[1] && n < 60; n++) { const a = kick(0, n), b = kick(1, n); s[0] += a; s[1] += b; } if (s[0] === s[1]) s[0]++;
    return s;
  }
  // 1–10 arası maç notu: tamamen maçta yapılanlardan
  function rating(p, o) { const s = p.s; let r = 6.25 + s.g * 1.05 + s.a * .65 + s.key * .13 + (s.sh - s.on) * -.03 + s.tk * .1 + (s.ps ? (s.ok / s.ps - .78) * Math.min(1, s.ps / 25) * 2.2 : 0) - s.lost * .022 - s.fo * .07 + s.sv * .22 - (o.yc ? .3 : 0) - (o.rc ? 1.5 : 0) + (o.won ? .25 : o.lost ? -.25 : 0); if (p.pos === 'KL' || p.pos === 'ST' || p.pos === 'BK') r += o.conc === 0 ? .55 : -Math.min(1.1, o.conc * .24); if (o.mins < 25) r = 6.1 + (r - 6.1) * .7; return clamp(Math.round(r * 10) / 10, 1, 10); }
  D.match = { start, play, manage, rating, shootout, K, STYLE, xg: null, prep, tune, JOB, job, jobSlot, plan, react, pressOf };
  if (typeof module !== 'undefined') module.exports = D.match;
})(typeof globalThis !== 'undefined' ? globalThis : this);
