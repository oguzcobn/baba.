/* DOKSAN — yaşayan futbol dünyası: yönetilmeyen kulüplerin kadrosu, parası, teknik direktörü ve kararları.
   Saf hesap; kulüp ve lig verisini ctx ile alır. Oyuncu kaydı kısa dizidir: [ad, mevki, reyting, yaş, potansiyel, üretilmiş mi]
   U = { v, clubs: { id: kulüp }, squads: { id: [oyuncu…] }, log: [olay…], w: devre arası hangi sezonda yapıldı } */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {}, rand = D.random;
  const N = 0, POS = 1, R = 2, AGE = 3, POT = 4, GEN = 5;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), r1 = x => Math.round(x * 10) / 10, sum = a => a.reduce((x, y) => x + y, 0), avg = a => a.length ? sum(a) / a.length : 0;
  const SHAPE = { KL: 2, ST: 4, BK: 4, OS: 5, KN: 3, FV: 2 }, XI = { KL: 1, ST: 2, BK: 2, OS: 3, KN: 2, FV: 1 }, MIN = 18, MAX = 26, KEEPN = 23;
  // yönetim karakteri: transfer bütçesi payı, sabır (teknik direktör), genç tercihi, borca giriş sınırı
  const CHAR = { temkinli: [.45, 1.15, 0, 0], hirsli: [.95, .8, 0, -.35], sabirli: [.6, 1.5, .1, -.1], genclik: [.55, 1.2, .5, 0], savurgan: [1, .7, -.1, -.6] };
  const PHIL = { dengeli: [0, 0], kisa: [.3, -.3], kanat: [.4, -.4], arapas: [.6, -.6], uzun: [-.2, .2], kontra: [-.5, .5] };
  const TIER = { 1: { rev: 6.7, lvl: 68.5 }, 2: { rev: 2.8, lvl: 61.5 }, 3: { rev: 1.55, lvl: 54.5 } }; // sezonluk taban gelir (M€) ve lig düzeyi
  const FN = ['Arda', 'Berat', 'Can', 'Deniz', 'Emre', 'Furkan', 'Görkem', 'Hakan', 'İlker', 'Kerem', 'Levent', 'Mert', 'Oğuz', 'Poyraz', 'Rüzgar', 'Sinan', 'Tuna', 'Umut', 'Yiğit', 'Batuhan', 'Cenk', 'Doruk', 'Ege', 'Koray', 'Selim', 'Tolga', 'Alperen', 'Barış', 'Çağan', 'Metehan'];
  const LN = ['Acar', 'Aksoy', 'Altun', 'Ateş', 'Bozkurt', 'Bulut', 'Ceylan', 'Coşkun', 'Duman', 'Ekinci', 'Er', 'Güler', 'Güneş', 'Işık', 'Karaca', 'Keskin', 'Kocaman', 'Köse', 'Oral', 'Özer', 'Sarı', 'Soylu', 'Taş', 'Tekin', 'Toprak', 'Tunç', 'Uçar', 'Uysal', 'Yalçın', 'Yaman'];
  const FE = ['Alex', 'Bruno', 'Cole', 'Dani', 'Emil', 'Finn', 'Goran', 'Ivan', 'Jonas', 'Karim', 'Louis', 'Milan', 'Nils', 'Pablo', 'Quentin', 'Ruben', 'Sven', 'Tomas', 'Viktor', 'Yann'], LE_ = ['Baker', 'Carvalho', 'Dahl', 'Esposito', 'Fischer', 'Gomez', 'Hansen', 'Ibarra', 'Janssen', 'Keller', 'Laurent', 'Moretti', 'Nowak', 'Olsen', 'Petit', 'Romero', 'Stone', 'Torres', 'Varga', 'Weber'];

  const value = p => { const ag = p[AGE] <= 21 ? 1.5 : p[AGE] <= 24 ? 1.25 : p[AGE] >= 34 ? .45 : p[AGE] >= 31 ? .7 : 1; return Math.max(.05, .08 * Math.pow(1.25, p[R] - 60) * ag * (p[POT] - p[R] > 6 ? 1.2 : 1)); };
  const wages = sq => sum(sq.map(p => .045 + value(p) * .16));   // sezonluk maaş yükü (M€)
  function strength(sq) { const by = {}; sq.forEach(p => (by[p[POS]] = by[p[POS]] || []).push(p[R])); let t = 0; for (const k in XI) { const l = (by[k] || []).sort((a, b) => b - a); for (let i = 0; i < XI[k]; i++) t += l[i] == null ? 50 : l[i]; } return t / 11; }

  function create(ctx) {
    const rng = ctx.rng || rand.next, FX = ctx.foreign ? 3.1 : 1, LX = ctx.foreign ? 5 : 0, rev = lg => TIER[ctx.tier(lg)].rev * FX, int = n => Math.floor(rng() * n), pick = a => a[int(a.length)], chance = p => rng() < p;
    const names = U => { const s = new Set(); Object.values(U.squads).forEach(q => q.forEach(p => s.add(p[N]))); (ctx.reserved ? ctx.reserved() : []).forEach(n => s.add(n)); return s; };
    const newName = (used, foreign) => { for (let i = 0; i < 60; i++) { const n = foreign ? pick(FE) + ' ' + pick(LE_) : pick(FN) + ' ' + pick(LN); if (!used.has(n)) { used.add(n); return n; } } const n = `${pick(foreign ? FE : FN)} ${pick(foreign ? LE_ : LN)} ${pick(foreign ? LE_ : LN)}`; used.add(n); return n; };
    const coach = (used, foreign) => ({ n: newName(used, foreign), y: 0, q: 1 + int(5), c: 60 });
    const tierOf = lg => ctx.tier(lg), level = (U, id, lg) => TIER[tierOf(lg)].lvl + LX + (U.clubs[id].rep - 50) * .16; // kulübün doğal kadro düzeyi

    /* ---- kuruluş: bugünkü kadrolar aynen alınır, güçler değişmez ---- */
    function init(leagues, squadOf) {
      const U = { v: 1, clubs: {}, squads: {}, log: [], w: 0 }, used = names({ squads: {} });
      Object.entries(leagues).forEach(([lg, ids]) => {
        ids.forEach(id => { U.squads[id] = squadOf(id); });
        const st = ids.map(id => [id, strength(U.squads[id])]).sort((a, b) => b[1] - a[1]), m = avg(st.map(x => x[1])), T = TIER[tierOf(lg)];
        st.forEach(([id, s]) => {
          const h = rand.create('kulüp|' + id), rep = Math.round(clamp(50 + (s - m) * 5 , 15, 95));
          U.clubs[id] = { rep, b: r1(T.rev * (.25 + rep / 160) * FX), ch: Object.keys(CHAR)[Math.floor(h() * 5)], ph: Object.keys(PHIL)[Math.floor(h() * 6)], yth: clamp(Math.round(1 + rep / 30 + h() * 2), 1, 5), co: coach(used, ctx.foreign), debt: 0, exp: 0, h: [] };
        });
      });
      plan(U, leagues); return U;
    }
    /* ---- sezon beklentisi: güç sırasından; hedef ve taraftar beklentisi itibardan ---- */
    function plan(U, leagues) {
      Object.values(leagues).forEach(ids => {
        const own = ids.filter(id => U.clubs[id]), st = own.map(id => [id, strength(U.squads[id]) + (U.clubs[id].rep - 50) * .02]).sort((a, b) => b[1] - a[1]);
        st.forEach(([id], i) => { U.clubs[id].exp = Math.max(1, Math.round((i + 1) / own.length * ids.length)); });
      });
    }
    function goal(U, id, lg, n) { const e = U.clubs[id].exp, t = tierOf(lg); if (t > 1 && !ctx.foreign) return e <= 3 ? 'yukselme' : e <= 7 ? 'playoff' : e > n - 4 && t < 3 ? 'kume' : 'orta'; return e <= 2 ? 'sampiyonluk' : e <= 5 ? 'avrupa' : e > n - 4 ? 'kume' : 'orta'; }

    const note = (U, k, e) => { U.log.unshift(Object.assign({ k, y: ctx.year() }, e)); if (U.log.length > 90) U.log.length = 90; };
    const homegrown = (U, id, lg, used) => { const c = U.clubs[id], pos = pick(['KL', 'ST', 'ST', 'BK', 'BK', 'OS', 'OS', 'OS', 'KN', 'KN', 'FV']), L = level(U, id, lg), r = Math.round(clamp(L - 15 + int(7) + c.yth * .6, 42, 74)), pot = Math.round(clamp(L - 9 + int(10) + c.yth * .8 + (chance(.06 + c.yth * .015) ? 5 + int(8) : 0), r + 2, 92)); return [newName(used, ctx.foreign), pos, r, 17 + int(3), pot, 1]; };
    const freeAgent = (U, id, lg, pos, used) => { const r = Math.round(level(U, id, lg) - 5 + int(5)); return [newName(used, ctx.foreign), pos, clamp(r, 45, 78), 23 + int(9), clamp(r + int(3), 45, 80), 1]; };

    /* ---- teknik direktör ---- */
    function judge(U, id, lg, rank, w, used, big) {
      const c = U.clubs[id]; if (!rank) return false;
      c.co.c = clamp(c.co.c + (c.exp - rank) * (big ? 4 : 2.2) / CHAR[c.ch][1] + (rank <= 2 ? 6 : 0), 0, 100);
      const limit = c.debt ? 14 : 22; if (c.co.c >= limit || !chance(big ? .85 : .6)) return false;
      const old = c.co; c.co = coach(used, ctx.foreign); if (chance(.7)) c.ph = pick(Object.keys(PHIL).filter(p => p !== c.ph));
      note(U, 'td', { id, lg, a: old.n, b: c.co.n, ph: c.ph, w }); return true;
    }

    /* ---- transfer dönemi ----
       Her kulüp en zayıf mevkisine bakar; parası, karakteri ve satıcının rızası uygunsa alır. */
    function window_(U, leagues, o) {
      const lgOf = {}, all = []; Object.entries(leagues).forEach(([lg, ids]) => ids.forEach(id => { if (U.clubs[id]) { lgOf[id] = lg; all.push(id); } }));
      const pool = []; all.forEach(id => { const sq = U.squads[id], order = sq.slice().sort((a, b) => b[R] - a[R]); sq.forEach(p => pool.push({ p, from: id, star: order.indexOf(p) < 2 })); });
      const deals = [], bought = {}, sold = {}, moved = new Set();
      for (let pass = 0; pass < o.passes; pass++) rand.shuffle(all, rng).forEach(id => {
        const c = U.clubs[id], sq = U.squads[id], K = CHAR[c.ch], lg = lgOf[id], t = tierOf(lg);
        if ((bought[id] || 0) >= o.max || sq.length >= MAX || !chance(o.appetite)) return;
        const L = level(U, id, lg), cash = (c.b + (c.debt ? 0 : -K[3] * rev(lg) * .4)) * K[0]; if (cash < .1) return;
        // ihtiyaç: ilk 11'e göre eksik ya da zayıf mevki
        let need = null, worst = 99; for (const pos in XI) { const l = sq.filter(p => p[POS] === pos).sort((a, b) => b[R] - a[R]), s = avg([...Array(XI[pos])].map((_, i) => l[i] ? l[i][R] : 45)) + (l.length < SHAPE[pos] ? -3 : 0) + rng() * 2; if (s < worst) { worst = s; need = pos; } }
        const cur = sq.filter(p => p[POS] === need).sort((a, b) => b[R] - a[R])[XI[need] - 1], base = cur ? cur[R] : 45;
        let best = null, bs = 0;
        for (let k = 0; k < 90; k++) {
          const x = pool[int(pool.length)]; if (x.from === id || x.p[POS] !== need || moved.has(x.p)) continue;
          const f = U.clubs[x.from], ft = tierOf(lgOf[x.from]), S = U.squads[x.from]; if (S.length <= MIN || (sold[x.from] || 0) >= o.max + 1) continue;
          if (x.p[R] > L + 5 || (ft < t && x.p[R] > L + 3)) continue;                                    // oyuncu kendi düzeyinin çok altına inmez
          const fee = value(x.p) * (x.star ? 1.6 : 1.05) * (f.debt ? .8 : 1); if (fee > cash) continue;
          if (x.star && !f.debt && f.rep >= c.rep && !chance(.15)) continue;                             // güçlü kulüp yıldızını bırakmaz
          const now = x.p[R] - base, fut = Math.max(0, x.p[POT] - x.p[R]) * (x.p[AGE] < 24 ? .35 + K[2] : 0) - Math.max(0, x.p[AGE] - 29) * (.6 + K[2]);
          const s = now + fut + 1 - fee / Math.max(cash, .1); if (now + fut < 1 || s <= bs) continue; bs = s; best = { x, fee };
        }
        if (!best) return;
        const { x, fee } = best, f = U.clubs[x.from]; U.squads[x.from] = U.squads[x.from].filter(p => p !== x.p); sq.push(x.p); c.b = r1(c.b - fee); f.b = r1(f.b + fee);
        moved.add(x.p); bought[id] = (bought[id] || 0) + 1; sold[x.from] = (sold[x.from] || 0) + 1;
        const d = { id, lg, from: x.from, flg: lgOf[x.from], n: x.p[N], pos: x.p[POS], r: x.p[R], fee: r1(fee), w: o.week || 0 }; deals.push(d);
      });
      deals.sort((a, b) => b.fee - a.fee).slice(0, o.keep || 24).reverse().forEach(d => note(U, 'tr', d));
      return deals;
    }
    function tidy(U, id, lg, used, cap) { // mevki eksiklerini serbest oyuncuyla tamamlar, fazlayı bırakır
      const sq = U.squads[id]; for (const pos in SHAPE) while (sq.filter(p => p[POS] === pos).length < SHAPE[pos] - (pos === 'KL' ? 0 : 1)) sq.push(freeAgent(U, id, lg, pos, used));
      while (sq.length < MIN) sq.push(freeAgent(U, id, lg, pick(['ST', 'BK', 'OS', 'KN', 'FV']), used));
      while (sq.length > (cap || MAX)) { const ok = sq.filter(p => sq.filter(q => q[POS] === p[POS]).length > SHAPE[p[POS]]).sort((a, b) => (a[R] + (a[AGE] < 21 ? 6 : 0)) - (b[R] + (b[AGE] < 21 ? 6 : 0)))[0]; sq.splice(sq.indexOf(ok || sq[0]), 1); }
    }

    /* ---- sezon dönüşü ----
       before/ranks: biten sezonun ligleri ve sıraları · after: yeni sezonun ligleri */
    function advance(U, before, ranks, after) {
      const used = names(U), where = {}; Object.entries(before).forEach(([lg, ids]) => ids.forEach(id => { where[id] = [lg, ids.length]; }));
      Object.entries(after).forEach(([lg, ids]) => ids.forEach(id => {
        const c = U.clubs[id]; if (!c) return;
        const [blg, n] = where[id] || [lg, ids.length], rank = ranks[id] || Math.ceil(n / 2), t = tierOf(blg), T = TIER[t], sq = U.squads[id];
        // para: taban gelir + itibar + sıra ödülü − maaş − altyapı
        const income = (T.rev * (.55 + c.rep / 110) + (n + 1 - rank) * T.rev * .022) * FX, cost = wages(sq) + c.yth * rev(blg) * .012;
        c.b = r1(c.b + income - cost); const lim = CHAR[c.ch][3] * rev(blg) * .5 - .3;
        if (c.b < lim) { c.debt++; if (c.debt === 1) note(U, 'kriz', { id, lg }); } else if (c.b > 0) { if (c.debt) note(U, 'duzeldi', { id, lg }); c.debt = 0; }
        c.b = r1(Math.min(c.b, rev(blg) * 2));                                                         // fazla nakit tesis ve borca gider
        if (c.b > rev(blg) * 1.3 && c.yth < 5 && chance(.25)) { c.yth++; c.b = r1(c.b - rev(blg) * .5); }
        // başarı/başarısızlık itibarı değiştirir; lig değişimi ölçeği de değiştirir
        const up = tierOf(lg) - t; c.rep = Math.round(clamp(c.rep + clamp((c.exp - rank) * .9, -7, 7) + (rank === 1 ? 5 : 0) + (50 - c.rep) * .04 + (up > 0 ? 14 : up < 0 ? -16 : 0), 10, 97));
        c.h.push([ctx.year(), blg, rank]); c.h = c.h.slice(-6); c.co.y++;
        judge(U, id, blg, rank, 0, used, true);
        // yaş, gelişim, düşüş, bırakma
        U.squads[id] = sq.filter(p => {
          const real = p[GEN] ? null : ctx.age && ctx.age(p[N]); p[AGE] = real != null ? real + 1 : p[AGE] + 1;
          const top = D.player ? D.player.peak({ name: p[N], pos: p[POS] }) : 28;                      // herkes aynı yaşta zirve yapmaz
          if (p[R] < p[POT] && p[AGE] < top) p[R] = Math.min(p[POT], p[R] + Math.round((p[POT] - p[R]) * (p[AGE] <= 21 ? .3 : .22) * (.6 + rng() * .8) + c.co.q * .08));
          else if (p[AGE] >= top + 3) { p[R] = Math.max(45, p[R] - (p[POS] === 'KL' ? int(2) : p[AGE] >= top + 6 ? 1 + int(3) : int(3))); }
          if (p[AGE] >= top) p[POT] = p[R];
          return !(p[AGE] >= 39 || (p[AGE] >= 35 && chance(.38)) || (p[AGE] >= 30 && p[R] < level(U, id, lg) - 10));
        });
        for (let k = 0, m = 1 + (chance(.35 + c.yth * .1) ? 1 : 0); k < m; k++) { const y = homegrown(U, id, lg, used); U.squads[id].push(y); if (y[POT] >= TIER[tierOf(lg)].lvl + LX + 8) note(U, 'genc', { id, lg, n: y[N], pos: y[POS], r: y[R], pot: y[POT] }); }
        tidy(U, id, lg, used, KEEPN);
      }));
      // borçlu kulüp en değerli oyuncusunu satışa çıkarır (window_ içinde %20 indirim ve yıldız kilidi kalkar)
      const deals = window_(U, after, { passes: 4, max: 4, appetite: .7, keep: 26 });
      Object.entries(after).forEach(([lg, ids]) => ids.forEach(id => { if (U.clubs[id]) tidy(U, id, lg, used); }));
      plan(U, after); return deals;
    }
    // devre arası: kısa transfer dönemi · sezon içi: teknik direktör değerlendirmesi
    const winter = (U, leagues, week) => { const d = window_(U, leagues, { passes: 1, max: 1, appetite: .45, keep: 10, week }), used = names(U); Object.entries(leagues).forEach(([lg, ids]) => ids.forEach(id => { if (U.clubs[id]) tidy(U, id, lg, used); })); return d; };
    const review = (U, lg, ids, ranks, week) => { const used = names(U); return ids.filter(id => U.clubs[id] && judge(U, id, lg, ranks[id], week, used, false)); };
    // kullanıcının sattığı oyuncu için alıcı: parası yeten ve oyuncunun düzeyine yakın kulüp
    function buyer(U, leagues, p, fee) { const l = []; Object.entries(leagues).forEach(([lg, ids]) => ids.forEach(id => { const c = U.clubs[id]; if (c && c.b >= fee && U.squads[id].length < MAX && p[R] >= level(U, id, lg) - 9 && p[R] <= level(U, id, lg) + 7) l.push(id); })); return l.length ? pick(l) : null; }
    // kulüp yönetimi kullanıcıya geçmeden / geçtikten sonra dünyaya katılan kulüp
    function ensure(U, id, lg, squad) { if (U.clubs[id]) return; const tmp = init({ [lg]: [id] }, () => squad); U.clubs[id] = tmp.clubs[id]; U.clubs[id].rep = 50; U.squads[id] = tmp.squads[id]; }
    // tutarlılık: boş liste = sorunsuz
    function validate(U, leagues) {
      const bad = [], ids = Object.values(leagues).flat().filter(id => id !== ctx.me());
      ids.forEach(id => { const c = U.clubs[id], s = U.squads[id]; if (!c || !s) return bad.push(id + ': kulüp verisi yok'); if (s.length < MIN || s.length > MAX + 2) bad.push(`${id}: ${s.length} oyuncu`); if (!s.some(p => p[POS] === 'KL')) bad.push(id + ': kaleci yok'); if (![c.b, c.rep, c.co.c].every(Number.isFinite)) bad.push(id + ': sayı bozuk'); if (new Set(s).size !== s.length) bad.push(id + ': yinelenen oyuncu'); s.forEach(p => { if (!(p[R] >= 40 && p[R] <= 95 && p[AGE] >= 15 && p[AGE] <= 42 && p[POT] >= p[R])) bad.push(`${id}: ${p.join('/')}`); }); });
      return bad;
    }
    return { init, plan, goal, advance, winter, review, buyer, ensure, validate, level, rev };
  }
  D.universe = { create, strength, value, wages, PHIL, CHAR, SHAPE, MIN, MAX };
  if (typeof module !== 'undefined') module.exports = D.universe;
})(typeof globalThis !== 'undefined' ? globalThis : this);
