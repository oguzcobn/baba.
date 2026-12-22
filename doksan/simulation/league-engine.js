/* DOKSAN — lig motoru: fikstür, sıralama, play-off, yükselme/düşme, dünya üyeliği.
   Saf hesap: DOM, kayıt ve kariyer durumu bilmez; girdiyi değiştirmez. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {};
  const cfg = D.config, rand = D.random;

  /* ---------- fikstür ---------- */
  // Çift devreli lig. Tek sayılı ligde her hafta bir takım BAY geçer (o hafta listede yer almaz).
  // n çift: 2(n-1) hafta · n tek: 2n hafta
  function fixtures(ids, rng) {
    const arr = rng ? rand.shuffle(ids, rng) : ids.slice();
    if (new Set(arr).size !== arr.length) throw new Error('Fikstürde yinelenen takım');
    if (arr.length < 2) return [];
    if (arr.length % 2) arr.push(null);
    const n = arr.length, first = [];
    for (let r = 0; r < n - 1; r++) {
      const week = [];
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        if (a === null || b === null) continue;
        week.push((i === 0 ? r % 2 : i % 2) ? [b, a] : [a, b]);
      }
      first.push(week); arr.splice(1, 0, arr.pop());
    }
    return first.concat(first.map(w => w.map(([a, b]) => [b, a])));
  }
  const byeOf = (week, ids) => { const busy = new Set((week || []).flat()); return ids.filter(id => !busy.has(id)); };
  const weeksFor = n => n < 2 ? 0 : n % 2 ? 2 * n : 2 * (n - 1);

  /* ---------- sıralama ---------- */
  // puan → averaj → atılan gol → kimlik (son ölçüt sıranın her açılışta aynı çıkmasını sağlar)
  const compare = (x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

  /* ---------- eleme maçı ve play-off ---------- */
  // rates(ev, dep, tarafsız) → [λev, λdep]; beraberlikte uzatma, sonra penaltılar
  function knockout(h, a, o) {
    const rng = o.rng || rand.next, [lh, la] = o.rates(h, a, !!o.neutral), g = l => Math.min(6, rand.poisson(l, rng));
    let gh, ga, et = false, pens = null, w;
    const fix = o.force && (o.force.id === h || o.force.id === a) ? (o.force.win ? o.force.id : o.force.id === h ? a : h) : null;
    for (let i = 0; ; i++) {
      if (o.play) { const q = o.play(h, a, !!o.neutral); gh = q.gh; ga = q.ga; et = q.et; pens = q.pens; w = gh > ga || (pens && pens[0] > pens[1]) ? h : a; if (!fix || w === fix) break; if (i > 25) { w = fix; gh = fix === h ? 1 : 0; ga = 1 - gh; et = false; pens = null; break; } continue; }
      gh = g(lh); ga = g(la); et = false; pens = null;
      if (gh === ga) { et = true; gh += rand.poisson(lh / 3, rng); ga += rand.poisson(la / 3, rng); }
      if (gh === ga) {
        let x = 0, y = 0; const p = () => rng() < .76;
        for (let k = 0; k < 5; k++) { if (x > y + 5 - k || y > x + 5 - k) break; if (p()) x++; if (x > y + 5 - k || y > x + 4 - k) break; if (p()) y++; }
        while (x === y) { const m = p(), n = p(); if (m) x++; if (n) y++; }
        pens = [x, y];
      }
      w = gh > ga || (pens && pens[0] > pens[1]) ? h : a;
      if (!fix || w === fix) break;
      if (i > 60) { w = fix; gh = fix === h ? 1 : 0; ga = 1 - gh; et = false; pens = null; break; }
    }
    return { h, a, gh, ga, et, pens, w, neutral: !!o.neutral, round: o.round };
  }
  // Sıralı listeyle eleme: tek sayıda takım varsa en üst sıradaki doğrudan finali bekler (1. Lig 3–7 düzeni)
  function playoff(seeds, o) {
    const matches = [], order = id => seeds.indexOf(id);
    const play = (x, y, round, neutral) => { const [h, a] = order(x) <= order(y) ? [x, y] : [y, x]; const m = knockout(h, a, Object.assign({}, o, { round, neutral })); matches.push(m); return m.w; };
    let live = seeds.slice(), wait = null;
    if (live.length > 1 && live.length % 2) wait = live.shift();
    while (live.length > 1) {
      live.sort((x, y) => order(x) - order(y));
      const last = live.length === 2 && wait === null, next = [];
      for (let i = 0; i < live.length / 2; i++) next.push(play(live[i], live[live.length - 1 - i], last ? 'final' : live.length === 2 ? 'semi' : wait === null && live.length === 4 ? 'semi' : 'quarter', last));
      live = next;
    }
    const winner = wait === null ? live[0] : play(wait, live[0], 'final', true);
    return { seeds: seeds.slice(), matches, winner };
  }

  /* ---------- sezon sonucu ---------- */
  /* standings: { ligId: [kulüpId…] } (1.'den sona) · forced: { id, to } eski kayıtta ilan edilmiş hareket.
     Bütün liglerin hareketi tek seferde, aynı tablodan hesaplanır. */
  function resolveSeason(sys, standings, o) {
    const ids = cfg.system(sys).filter(id => (standings[id] || []).length), moves = [], playoffs = [], rng = o.rng || rand.next, F = o.forced || null;
    const rank = (lg, id) => standings[lg].indexOf(id) + 1, tier = t => ids.filter(id => cfg.league(id).tier === t);
    const homeOf = id => ids.find(lg => standings[lg].includes(id));
    const fLg = F && homeOf(F.id), fUp = F && F.to !== fLg && cfg.league(F.to).tier < cfg.league(fLg).tier, fDown = F && F.to !== fLg && cfg.league(F.to).tier > cfg.league(fLg).tier;
    const force = F ? { id: F.id, win: fUp } : null;
    for (let t = 1; tier(t).length; t++) {
      const lower = tier(t + 1), upper = tier(t); if (!lower.length) break;
      const up = []; const add = (id, from, via) => { if (!up.some(m => m.id === id)) up.push({ id, from, to: upper[0], type: 'promotion', via, rank: rank(from, id) }); };
      const groupWinners = [];
      lower.forEach(lg => {
        const L = cfg.league(lg), list = standings[lg];
        list.slice(0, L.direct).forEach((id, i) => add(id, lg, i === 0 ? 'champion' : 'direct'));
        if (!L.playoff) return;
        const seeds = list.slice(L.playoff[0] - 1, L.playoff[1]);
        if (fUp && fLg === lg && rank(lg, F.id) > L.playoff[1]) seeds[seeds.length - 1] = F.id; // eski kural play-off'u bir sıra aşağıdan veriyordu
        if (!seeds.length) return;
        const po = playoff(seeds, { rates: o.rates, rng, force }); po.league = lg; playoffs.push(po); groupWinners.push({ id: po.winner, lg });
      });
      if (groupWinners.length === 1) add(groupWinners[0].id, groupWinners[0].lg, 'playoff');
      else if (groupWinners.length > 1) {
        const fin = playoff(groupWinners.map(g => g.id), { rates: o.rates, rng, force }); fin.league = 'final'; fin.of = lower; playoffs.push(fin);
        add(fin.winner, groupWinners.find(g => g.id === fin.winner).lg, 'playoff');
      }
      // düşenler: yükselen sayısı kadar; boşalan gruplara, boşluğu en çok olandan başlayarak dağıtılır
      const src = upper[0], down = standings[src].slice(-cfg.league(src).relegate || standings[src].length).slice(-up.length);
      const free = Object.fromEntries(lower.map(lg => [lg, cfg.league(lg).size - standings[lg].length + up.filter(m => m.from === lg).length]));
      const queue = down.slice().sort((x, y) => (F && y === F.id ? 1 : 0) - (F && x === F.id ? 1 : 0));
      queue.forEach(id => {
        const best = fDown && id === F.id && lower.includes(F.to) ? F.to : rand.shuffle(lower, rng).sort((x, y) => free[y] - free[x])[0];
        free[best]--; moves.push({ id, from: src, to: best, type: 'relegation', via: 'table', rank: rank(src, id) });
      });
      moves.push(...up);
    }
    return { champions: Object.fromEntries(ids.map(lg => [lg, standings[lg][0]])), moves, playoffs };
  }

  /* ---------- dünya üyeliği ---------- */
  // Hareketleri hepsini birden uygular; eksik/fazla kalan ligleri yedekteki kulüplerle tam sayıya getirir.
  function applyMoves(sys, world, moves, o) {
    const ids = cfg.system(sys), out = {}, seen = new Set(), home = (o && o.home) || (() => null);
    ids.forEach(lg => { out[lg] = (world.leagues[lg] || []).filter(id => !seen.has(id) && seen.add(id)); });
    moves.forEach(m => { if (!out[m.from] || !out[m.to] || !out[m.from].includes(m.id)) return; out[m.from] = out[m.from].filter(id => id !== m.id); });
    moves.forEach(m => { if (out[m.to] && !ids.some(lg => out[lg].includes(m.id))) out[m.to].push(m.id); });
    const keep = o && o.keep, moved = new Set(moves.map(m => m.id)), size = lg => cfg.league(lg).size, room = lg => size(lg) - out[lg].length;
    let reserve = (world.reserve || []).filter(id => !seen.has(id) && seen.add(id));
    reserve = reserve.filter(id => { const h = home(id); if (out[h] && room(h) > 0) { out[h].push(id); return false; } return true; });
    ids.forEach(lg => { while (room(lg) < 0) { const i = out[lg].findLastIndex ? out[lg].findLastIndex(id => id !== keep && !moved.has(id)) : -1; const j = i >= 0 ? i : out[lg].findIndex(id => id !== keep); reserve.push(out[lg].splice(j, 1)[0]); } });
    const near = (a, b) => Math.abs(cfg.league(a).tier - cfg.league(b).tier);
    reserve = reserve.filter(id => { const h = out[home(id)] ? home(id) : ids[ids.length - 1], to = ids.filter(lg => room(lg) > 0).sort((a, b) => near(a, h) - near(b, h))[0]; if (!to) return true; out[to].push(id); return false; });
    return { leagues: Object.assign({}, world.leagues, out), reserve };
  }
  // Tutarlılık denetimi: boş liste = sorunsuz
  function validateWorld(sys, world) {
    const bad = [], where = new Map();
    cfg.system(sys).forEach(lg => { const l = world.leagues[lg] || []; if (l.length !== cfg.league(lg).size) bad.push(`${lg}: ${l.length} takım (beklenen ${cfg.league(lg).size})`); l.forEach(id => { if (where.has(id)) bad.push(`${id} hem ${where.get(id)} hem ${lg} içinde`); where.set(id, lg); }); });
    return bad;
  }
  D.league = { fixtures, byeOf, weeksFor, compare, knockout, playoff, resolveSeason, applyMoves, validateWorld };
  if (typeof module !== 'undefined') module.exports = D.league;
})(typeof globalThis !== 'undefined' ? globalThis : this);
