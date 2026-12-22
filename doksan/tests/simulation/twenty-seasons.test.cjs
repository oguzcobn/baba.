// 10: kesintisiz 20 sezon. Her sezon: dünya tutarlılığı, maç sayıları, golde denge, tek hareket, kaydet/yeniden aç.
const test = require('node:test'), assert = require('node:assert/strict');
const { boot, me, worldProblems, KEY } = require('../harness.cjs');
const run = (seed, kind, id, lg, seasons = 20) => {
  let t = boot(seed); t.open(); t.C._create(kind, id, lg); const seen = {}, t0 = process.hrtime.bigint(); let max = 0;
  for (let y = 1; y <= seasons; y++) {
    t.C._sim(200); const s = t.C.state(), n = s.teams.length; assert.equal(s.pending.kind, 'season'); assert.equal(s.season, y);
    const T = Object.values(s.table); T.forEach(r => { assert.equal(r.p, 2 * (n - 1)); assert.equal(r.w * 3 + r.d, r.pts); }); assert.equal(T.reduce((a, r) => a + r.gf - r.ga, 0), 0);
    Object.values(s.otherLeagues).forEach(l => l.forEach(r => assert.equal(r.p, 34, 'diğer liglerde herkes 34 maç')));
    const from = s.myLeague, to = s.pending.nextLeague; seen[from] = (seen[from] || 0) + 1;
    t.C._newSeason(); assert.equal(t.C.state().myLeague, to); assert.deepEqual(worldProblems(t), [], `${y}. sezon`);
    const q = t.C.state(); assert.ok(q.squad.length >= 11, 'kadro ' + q.squad.length); assert.equal(q.xi.filter(Boolean).length, 11); assert.ok(Number.isFinite(q.budget) && Number.isFinite(q.pop));
    max = Math.max(max, t.mem[KEY].length); t = boot(seed * 1000 + y, t.mem); t.open(); assert.equal(t.C.state().myLeague, to);
  }
  assert.equal(t.C.state().history.length, seasons); assert.equal(new Set(t.C.state().history.map(h => h.season)).size, seasons);
  return { ligler: seen, ms: Number(process.hrtime.bigint() - t0) / 1e6 / seasons, kb: max / 1024 };
};
for (const [n, ...a] of [['1461 Trabzon FK', 1, 'club', '1461'], ['Trabzonspor', 2, 'club', 'ts'], ['kendi kulübüm', 3, 'new', null], ['Sakaryaspor', 4, 'club', 'sak'], ['Chelsea', 5, 'club', 'en-6', 'en'], ['Bundesliga kendi kulübüm', 6, 'new', null, 'de']])
  test('20 sezon · ' + n, tt => { const r = run(...a); tt.diagnostic(`${JSON.stringify(r.ligler)} · sezon başına ${r.ms.toFixed(0)} ms · en büyük kayıt ${r.kb.toFixed(0)} KB`); });
