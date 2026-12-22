const test = require('node:test'), assert = require('node:assert/strict');
const CF = require('../../core/configuration.js'), R = require('../../core/random-engine.js'), L = require('../../simulation/league-engine.js');
const ids = n => Array.from({ length: n }, (_, i) => 't' + i);
test('fikstür 2–24 takım: herkes herkesle iç+dış, haftada en çok bir maç, doğru hafta sayısı', () => {
  for (let n = 2; n <= 24; n++) {
    const t = ids(n), f = L.fixtures(t, R.create(n)), pairs = new Set();
    assert.equal(f.length, L.weeksFor(n), n + ' takım');
    f.forEach(w => { const u = w.flat(); assert.equal(new Set(u).size, u.length); assert.equal(L.byeOf(w, t).length, n % 2); w.forEach(p => pairs.add(p.join('>'))); });
    assert.equal(pairs.size, n * (n - 1));
    if (n % 2) t.forEach(x => assert.equal(f.filter(w => L.byeOf(w, t)[0] === x).length, 2, 'BAY sayısı'));
  }
});
test('fikstür: aynı tohum aynı fikstür; yinelenen takım reddedilir; üst üste en çok 3 iç/dış saha', () => {
  assert.deepEqual(L.fixtures(ids(18), R.create(5)), L.fixtures(ids(18), R.create(5)));
  assert.notDeepEqual(L.fixtures(ids(18), R.create(5)), L.fixtures(ids(18), R.create(6)));
  assert.throws(() => L.fixtures(['a', 'b', 'a']));
  const f = L.fixtures(ids(18), R.create(1));
  ids(18).forEach(x => { let run = 0, last = null, max = 0; f.forEach(w => { const h = w.find(p => p.includes(x))[0] === x; run = h === last ? run + 1 : 1; last = h; max = Math.max(max, run); }); assert.ok(max <= 3, x + ' ' + max); });
});
test('eleme maçı hiç berabere bitmez; penaltı sonucu tutarlı', () => {
  const rng = R.create(9); let p = 0, e = 0;
  for (let i = 0; i < 4000; i++) { const m = L.knockout('a', 'b', { rates: () => [1.1, 1], rng }); if (m.pens) { p++; assert.equal(m.gh, m.ga); assert.notEqual(m.pens[0], m.pens[1]); assert.equal(m.w, m.pens[0] > m.pens[1] ? 'a' : 'b'); assert.ok(m.et); } else { assert.notEqual(m.gh, m.ga); assert.equal(m.w, m.gh > m.ga ? 'a' : 'b'); if (m.et) e++; } }
  assert.ok(p > 300 && e > 100);
});
test('play-off ağacı: 5 takımda 4 maç (üst sıra finalde), 4 takımda 3 maç, üst sıra ev sahibi', () => {
  const five = L.playoff(['3', '4', '5', '6', '7'], { rates: () => [1.2, 1], rng: R.create(1) });
  assert.deepEqual(five.matches.map(m => m.round), ['quarter', 'quarter', 'semi', 'final']);
  assert.deepEqual(five.matches.slice(0, 2).map(m => m.h + m.a), ['47', '56']); assert.equal(five.matches[3].h, '3'); assert.ok(five.matches[3].neutral);
  const four = L.playoff(['2', '3', '4', '5'], { rates: () => [1.2, 1], rng: R.create(1) });
  assert.deepEqual(four.matches.map(m => m.round), ['semi', 'semi', 'final']); assert.equal(four.matches[2].w, four.winner);
});
const std = () => Object.fromEntries(CF.system('TUR').map(lg => [lg, ids(18).map(x => lg + x)]));
test('sezon sonucu 500 tohum: üst lige 3 çıkar 3 iner, dünya hep 4×18, her kulüp tek yerde', () => {
  for (let i = 0; i < 500; i++) {
    const s = std(), o = L.resolveSeason('TUR', s, { rates: () => [1.2, 1.1], rng: R.create(i) }), n = (f, t) => o.moves.filter(m => m.from.startsWith(f) && m.to.startsWith(t)).length;
    assert.equal(n('TUR_1L', 'TUR_SL'), 3); assert.equal(n('TUR_SL', 'TUR_1L'), 3); assert.equal(n('TUR_2L', 'TUR_1L'), 3); assert.equal(n('TUR_1L', 'TUR_2L'), 3);
    assert.equal(new Set(o.moves.map(m => m.id)).size, o.moves.length, 'bir kulüp sezonda bir kez taşınır');
    ['TUR_1L', 'TUR_2L_BEYAZ', 'TUR_2L_KIRMIZI'].forEach(lg => assert.ok(o.moves.some(m => m.id === s[lg][0] && m.type === 'promotion'), 'şampiyon yükselir'));
    const w = L.applyMoves('TUR', { leagues: s, reserve: [] }, o.moves, {}); assert.deepEqual(L.validateWorld('TUR', w), []); assert.equal(w.reserve.length, 0);
  }
});
test('eski kayıtta ilan edilmiş hareket korunur', () => {
  for (let i = 0; i < 100; i++) for (const [lg, r, to] of [['TUR_1L', 5, 'TUR_SL'], ['TUR_1L', 5, 'TUR_1L'], ['TUR_2L_BEYAZ', 6, 'TUR_1L'], ['TUR_2L_BEYAZ', 3, 'TUR_2L_BEYAZ'], ['TUR_1L', 17, 'TUR_2L_KIRMIZI']]) {
    const s = std(), id = s[lg][r - 1], o = L.resolveSeason('TUR', s, { rates: () => [1, 1], rng: R.create(i), forced: { id, to } }), m = o.moves.find(x => x.id === id);
    assert.equal(m ? m.to : lg, to);
  }
});
test('yabancı lig Türk kurallarına girmez', () => { ['en', 'es', 'it', 'de', 'fr'].forEach(k => { for (let r = 1; r <= 20; r++) assert.equal(CF.zone(k, r, 20), ''); assert.notEqual(CF.league(k).system, 'TUR'); }); });
