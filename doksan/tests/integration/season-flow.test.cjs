// Direktifteki 10 zorunlu senaryo (tarayıcısız; gerçek kariyer kodu). Tarayıcı karşılığı: ../regression/browser.spec.cjs
const test = require('node:test'), assert = require('node:assert/strict');
const { boot, me, finishAt, worldProblems, fixture, KEY } = require('../harness.cjs');
const ok = t => assert.deepEqual(worldProblems(t), []);
test('1–5: 1461 Trabzon FK · 2. Lig şampiyonluğu → 1. Lig → kapat/aç → yeni sezon → Süper Lig', () => {
  const t = boot(11); t.open(); t.C._create('club', '1461'); ok(t);
  finishAt(t.C, 1); let s = t.C.state();
  assert.equal(s.history.length, 1); assert.ok(s.history[0].champ); assert.equal(s.history[0].league, 'TUR_2L_BEYAZ'); assert.equal(s.history[0].via, 'champion'); // 1
  assert.equal(t.open().pending.nextLeague, 'TUR_1L'); assert.equal(t.C.state().myLeague, 'TUR_2L_BEYAZ', 'sezon sonu ekranında lig değişmez');
  assert.equal(t.C._newSeason(), true); assert.equal(t.C.state().myLeague, 'TUR_1L'); ok(t); // 2
  assert.equal(t.C._newSeason(), false, 'aynı sezon ikinci kez işlenmez'); assert.equal(t.C.state().season, 2);
  const j = t.mem[KEY]; for (let i = 0; i < 100; i++) { t.open(); assert.equal(t.C.state().myLeague, 'TUR_1L'); } assert.equal(t.mem[KEY], j, '100 açılış, bayt bayt aynı kayıt'); // 3
  const t2 = boot(12, t.mem); assert.equal(t2.open().myLeague, 'TUR_1L'); assert.equal(t2.mem[KEY], j, 'uygulama yeniden başlatıldı');
  t2.C._sim(5); assert.equal(t2.C.state().week, 5); assert.equal(t2.open().myLeague, 'TUR_1L'); // 4
  finishAt(t2.C, 2); t2.C._newSeason(); assert.equal(t2.C.state().myLeague, 'TUR_SL'); assert.equal(t2.C.state().history[0].via, 'direct'); ok(t2); // 5
  assert.equal(t2.C.state().history.filter(h => h.move === 'promotion').length, 2);
});
test('6: Süper Lig’de ilk 4 Avrupa kupasına gider, 5. gitmez; maçlar oynanır', () => {
  [[1, 'UEFA_UCL'], [2, 'UEFA_UCL'], [3, 'UEFA_UEL'], [4, 'UEFA_UECL'], [5, null]].forEach(([r, cup]) => {
    const t = boot(20 + r); t.open(); t.C._create('club', 'ts'); finishAt(t.C, r); t.C._newSeason(); const s = t.C.state();
    assert.equal(s.myUefa, cup); assert.equal(s.uefaState ? s.uefaState.cupId : null, cup); ok(t);
    if (cup) { t.C._sim(34); const u = t.C.state().uefaState; assert.ok(u.myMatches.every(m => m.played)); assert.equal(Object.keys(u.table).length, 36); }
  });
});
test('7: küme düşme (Süper Lig → 1. Lig → 2. Lig)', () => {
  const t = boot(31); t.open(); t.C._create('club', 'ts'); finishAt(t.C, 17); t.C._newSeason(); assert.equal(t.C.state().myLeague, 'TUR_1L'); assert.equal(t.C.state().myUefa, null); ok(t); t.open(); assert.equal(t.C.state().myLeague, 'TUR_1L');
  finishAt(t.C, 18); t.C._newSeason(); assert.match(t.C.state().myLeague, /^TUR_2L/); ok(t);
  finishAt(t.C, 18); t.C._newSeason(); assert.match(t.C.state().myLeague, /^TUR_2L/, 'en alt ligde düşme yok'); ok(t);
});
test('8: play-off gerçekten oynanır; kazanan yükselir, kaybeden kalır', () => {
  let up = 0, stay = 0;
  for (let i = 0; i < 24; i++) {
    const t = boot(100 + i); t.open(); t.C._create('club', 'sak'); finishAt(t.C, 4); const s = t.C.state(), id = me(s).id, po = s.pending.outcome.playoffs.find(p => p.league === 'TUR_1L');
    assert.ok(po.seeds.includes(id)); assert.equal(po.matches.length, 4);
    const won = po.winner === id; assert.equal(s.pending.nextLeague, won ? 'TUR_SL' : 'TUR_1L'); assert.equal(t.open().pending.nextLeague, won ? 'TUR_SL' : 'TUR_1L', 'yenilemede sonuç değişmez');
    t.C._newSeason(); assert.equal(t.C.state().myLeague, won ? 'TUR_SL' : 'TUR_1L'); if (won) assert.equal(t.C.state().history[0].via, 'playoff'); ok(t); won ? up++ : stay++;
  }
  assert.ok(up > 0 && stay > 0, up + '/' + stay);
});
test('BAY: 17 takımlı ligde kariyer kilitlenmeden sezon biter', () => {
  const t = boot(41); t.open(); t.C._create('club', '1461'); const d = JSON.parse(t.mem[KEY]), drop = d.teams.find(x => !x.me).id;
  d.teams = d.teams.filter(x => x.id !== drop); delete d.table[drop]; d.fix = t.DK.league.fixtures(d.teams.map(x => x.id), t.DK.random.create(1)); t.mem[KEY] = JSON.stringify(d);
  assert.equal(t.open().fix.length, 34); let byes = 0, card = 0;
  for (let w = 0; w < 34; w++) {
    const s = t.C.state(), id = me(s).id, bye = !s.fix[w].flat().includes(id), p = s.table[id].p;
    if (bye) { s.pending = null; if (!s.sponsor) { s.sponsor = s.offers[0]; s.offers = null; } t.C._saves().save(s); t.open(); card += /BAY haftası/.test(t.host.html); }
    t.C._sim(1); const q = t.C.state(); assert.equal(q.week, w + 1); assert.equal(q.table[id].p, p + (bye ? 0 : 1)); byes += bye;
  }
  const s = t.C.state(); assert.equal(byes, 2); assert.equal(card, 2, 'BAY kartı gösterildi'); assert.ok(Object.values(s.table).every(r => r.p === 32)); assert.equal(t.C._newSeason(), true);
  assert.deepEqual(worldProblems(t), [], 'eksik kulüp yeni sezonda döner');
});
test('yabancı lig: 20 takım kalır, Türk kulübü girmez, 38 hafta, son sıranın ödülü eksi olmaz', () => {
  const t = boot(51); t.open(); t.C._create('club', 'en-6', 'en'); assert.equal(t.C.state().fix.length, 38);
  for (const r of [1, 20, 10]) { finishAt(t.C, r); assert.ok(t.C.state().pending.prize > 0); t.C._newSeason(); const s = t.C.state(); assert.equal(s.myLeague, 'en'); assert.equal(s.teams.length, 20); assert.ok(s.teams.every(x => x.id.startsWith('en-'))); assert.equal(s.myUefa, null); ok(t); }
});
test('kendi kulübü ve draft kurulumu: dünya tutarlı', () => { for (const [k, lg] of [['new', 'tr'], ['draft', 'tr'], ['new', 'de']]) { const t = boot(61); t.open(); t.C._create(k, null, lg); ok(t); finishAt(t.C, 9); t.C._newSeason(); ok(t); } });
