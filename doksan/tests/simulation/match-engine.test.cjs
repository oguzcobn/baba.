// Aşama 04: maç motoru. Skor olaylardan çıkar; istatistikler olaylarla birebir tutar; dağılımlar makul aralıkta kalır.
const test = require('node:test'), assert = require('node:assert/strict');
require('../../core/configuration.js'); const R = require('../../core/random-engine.js'), P = require('../../simulation/player-engine.js'), E = require('../../simulation/match-engine.js');
const POS = ['KL', 'ST', 'ST', 'BK', 'BK', 'OS', 'OS', 'OS', 'KN', 'KN', 'FV'];
const team = (n, r, o) => Object.assign({ name: n, style: 'dengeli', press: .3, players: POS.map((pos, i) => Object.assign(P.sync({ id: n + i, name: n + i, pos, r, age: 25, pot: r }), { cond: 100 })), bench: ['ST', 'BK', 'OS', 'KN', 'FV'].map((pos, i) => Object.assign(P.sync({ id: n + 'b' + i, name: n + 'b' + i, pos, r: r - 4, age: 25, pot: r }), { cond: 100 })) }, o);
const many = (a, b, n, oa, ob, k) => Array.from({ length: n }, (_, i) => E.play(Object.assign({ home: team('h' + i % 20, a, oa), away: team('a' + i % 20, b, ob), rng: R.create(i * 7 + 1) }, k)));
const avg = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
test('aynı tohum aynı maç; skor ve bütün sayılar olay kaydından çıkar', () => {
  const a = many(70, 68, 60), b = many(70, 68, 60); a.forEach((x, i) => assert.deepEqual([x.gh, x.ga, x.M.ev.length], [b[i].gh, b[i].ga, b[i].M.ev.length]));
  a.forEach(({ gh, ga, M }) => [['h', M.h, gh], ['a', M.a, ga]].forEach(([t, T, g]) => {
    const sh = M.ev.filter(e => e.k === 'shot' && e.t === t), all = T.players.concat(T.gone || []), s = k => all.reduce((x, p) => x + p.s[k], 0);
    assert.equal(sh.filter(e => e.out === 'goal').length, g); assert.equal(T.s.goals, g); assert.equal(sh.length, T.s.shots); assert.equal(sh.filter(e => e.out === 'goal' || e.out === 'save').length, T.s.on);
    assert.equal(M.ev.filter(e => e.k === 'corner' && e.t === t).length, T.s.corners); assert.equal(M.ev.filter(e => e.k === 'offside' && e.t === t).length, T.s.off); assert.equal(M.ev.filter(e => e.k === 'foul' && e.t !== t).length, T.s.fouls);
    assert.ok(Math.abs(sh.reduce((x, e) => x + e.xg, 0) - T.s.xg) < 1e-6); assert.equal(s('g'), g); assert.equal(s('sh'), T.s.shots); assert.ok(s('a') <= g); assert.ok(T.s.passOk <= T.s.pass);
    sh.forEach(e => { assert.ok(e.xg > 0 && e.xg < 1); assert.ok(all.includes(e.p)); assert.notEqual(e.as, e.p); });
  }));
});
test('eşit takımlar: maç başı değerler futbola yakın aralıkta (varsayım aralıkları)', tt => {
  const l = many(70, 70, 500), T = f => avg(l, x => f(x.M.h.s) + f(x.M.a.s)) / 2, cards = avg(l, x => x.M.ev.filter(e => e.card === 'yellow').length) / 2, red = avg(l, x => x.M.ev.filter(e => e.card && e.card !== 'yellow').length) / 2, goals = T(s => s.goals), xg = T(s => s.xg), pen = l.flatMap(x => x.M.ev.filter(e => e.how === 'pen')), draws = avg(l, x => x.gh === x.ga ? 1 : 0);
  const v = { gol: goals, xg, şut: T(s => s.shots), isabet: T(s => s.on), pas: T(s => s.passOk / s.pass), korner: T(s => s.corners), faul: T(s => s.fouls), ofsayt: T(s => s.off), sarı: cards, kırmızı: red, beraberlik: draws, penaltıGol: avg(pen, e => e.out === 'goal' ? 1 : 0) };
  for (const [k, a, b] of [['gol', 1.2, 1.8], ['xg', 1.2, 1.8], ['şut', 9, 15], ['isabet', 3.2, 5.8], ['pas', .74, .88], ['korner', 2.8, 6], ['faul', 9, 15], ['ofsayt', 1.2, 3], ['sarı', 1.4, 3.2], ['kırmızı', .03, .2], ['beraberlik', .2, .36], ['penaltıGol', .62, .9]]) assert.ok(v[k] > a && v[k] < b, `${k}: ${v[k].toFixed(3)}`);
  assert.ok(Math.abs(goals - xg) < .2, 'xG gole yakın'); tt.diagnostic(Object.entries(v).map(([k, x]) => k + ' ' + x.toFixed(2)).join(' · '));
});
test('güçlü takım daha çok kazanır ve topa daha çok sahip olur; zayıf takımın da şansı vardır', () => { const l = many(76, 70, 400), w = avg(l, x => x.gh > x.ga ? 1 : 0), u = avg(l, x => x.gh < x.ga ? 1 : 0); assert.ok(w > .6 && w < .9, w); assert.ok(u > .02, u); assert.ok(avg(l, x => x.M.h.s.poss / (x.M.h.s.poss + x.M.a.s.poss)) > .52); });
test('oyun anlayışı oyunu değiştirir: kanat daha çok orta, uzun top daha az isabetli pas, kısa pas daha çok top', () => {
  const c = st => { const l = many(70, 70, 250, { style: st }), h = f => avg(l, f); return { cross: h(x => x.M.ev.filter(e => e.t === 'h' && e.how === 'cross').length), acc: h(x => x.M.h.s.passOk / x.M.h.s.pass), poss: h(x => x.M.h.s.poss / (x.M.h.s.poss + x.M.a.s.poss)) }; }, d = c('dengeli'), k = c('kanat'), u = c('uzun'), s = c('kisa');
  assert.ok(k.cross > d.cross * 1.1, k.cross + '/' + d.cross); assert.ok(u.acc < d.acc - .01); assert.ok(s.poss > d.poss + .01);
});
test('eksik kalan takım zorlanır; yorgunluk etkiler', () => {
  const l = many(70, 70, 300, { players: team('x', 70).players.slice(0, 10) }); assert.ok(avg(l, x => x.ga - x.gh) > .1);
  const f = Array.from({ length: 300 }, (_, i) => { const h = team('h', 70); h.players.forEach(p => { p.cond = 35; }); return E.play({ home: h, away: team('a', 70), rng: R.create(i) }); }); assert.ok(avg(f, x => x.ga - x.gh) > .1, avg(f, x => x.ga - x.gh));
});
test('eleme maçı: uzatma ve seri penaltı, kazanan her zaman belli', () => { const l = many(70, 70, 400, {}, {}, { knockout: true, neutral: true }); l.forEach(x => { if (x.pens) { assert.equal(x.gh, x.ga); assert.notEqual(x.pens[0], x.pens[1]); } else assert.notEqual(x.gh, x.ga); }); assert.ok(l.some(x => x.pens) && l.some(x => x.et && !x.pens)); });
test('rakip teknik direktör: geride yüklenir, öndeyken kapanır, oyuncu değiştirir (en çok 5)', () => {
  const M = E.start({ home: team('h', 70), away: team('a', 70), rng: R.create(3) }), t = M.a, A = t.A; assert.equal(E.manage(M, t, -1, 65, R.create(1)).mode, 'hucum'); assert.ok(t.A > A); assert.equal(E.manage(M, t, -1, 85, R.create(1)).mode, 'yuklen'); assert.equal(E.manage(M, t, 1, 84, R.create(1)).mode, 'kapan'); assert.ok(t.A < A);
  many(70, 70, 80).forEach(x => [x.M.h, x.M.a].forEach(q => assert.ok((q.subs || 0) <= 5))); assert.ok(avg(many(70, 70, 80), x => x.M.h.subs || 0) > 1);
});
test('talimat değişimi: canlı güncelleme, birikme ve rakibe sızıntı yok', () => {
  const h = team('h', 70, {ti:{}}), a = team('a',70), game = E.start({home:h,away:a,rng:R.create(19)});
  const original = {...a.S};
  Object.assign(h.ti,{width:'genis',tempo:'hizli',line:'yuksek'});
  for(let n=0;n<90;n++) game.setTeam(h);
  assert.equal(h.S.line,original.line+2); assert.equal(h.S.k,1.14); assert.equal(h.S.w,1.16);
  assert.deepEqual(a.S,original);
  h.ti={width:'dar',tempo:'yavas',line:'derin'}; game.setTeam(h);
  assert.equal(h.S.line,-2); assert.equal(h.S.k,.88); assert.equal(h.S.w,.82);
  h.ti={}; game.setTeam(h);
  assert.equal(h.S.line,0); assert.equal(h.S.k,1); assert.equal(h.S.w,1);
});
test('eşleşmiş 120 tohum: genişlik ve tempo farklı maç davranışları üretir', tt => {
  const run = ti => many(70,70,120,{ti});
  const crosses = l => avg(l,x=>x.M.ev.filter(e=>e.t==='h' && e.how==='cross').length);
  const passes = l => avg(l,x=>x.M.h.s.pass);
  const narrow=crosses(run({width:'dar'})), wide=crosses(run({width:'genis'}));
  const slow=passes(run({tempo:'yavas'})), fast=passes(run({tempo:'hizli'}));
  tt.diagnostic(JSON.stringify({narrow,wide,slow,fast}));
  assert.ok(wide>narrow); assert.ok(fast>slow);
});
test('hız: tam maç 30 ms altında', tt => { const t = process.hrtime.bigint(); many(70, 70, 100); const ms = Number(process.hrtime.bigint() - t) / 1e8; tt.diagnostic(ms.toFixed(1) + ' ms/maç'); assert.ok(ms < 30); });

test('savunma çizgisi: rakibin ofsayt sayısı değişir', tt => {
  const off = line => avg(many(70,70,180,{ti:{line}}),x=>x.M.a.s.off);
  const deep=off('derin'), high=off('yuksek');
  tt.diagnostic(JSON.stringify({deep,high})); assert.ok(high>deep);
});
