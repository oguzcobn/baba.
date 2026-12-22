// Aşama 02: yaşayan dünya. Kadrolar, para, teknik direktör ve transferler 15 sezon boyunca tutarlı ve dengeli kalır.
const test = require('node:test'), assert = require('node:assert/strict');
const { boot, fixture, KEY, me } = require('../harness.cjs');
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const lgs = s => Object.fromEntries(Object.entries(s.world.leagues).filter(([, ids]) => ids.some(i => s.uni.clubs[i])));
const power = (t, s) => Object.fromEntries(Object.entries(lgs(s)).map(([l, ids]) => [l, avg(ids.filter(i => s.uni.squads[i]).map(i => t.DK.universe.strength(s.uni.squads[i])))]));
const check = (t, s) => { const e = t.DK.universe.create({ me: () => me(s).id, tier: () => 1, year: () => s.year }); assert.deepEqual(Array.from(e.validate(s.uni, lgs(s))), []); };
test('eski kayıt geçişinde rakip kadrolar birebir aynı oyuncularla başlar', () => {
  const raw = fixture('v1-sezon-ortasi'), old = JSON.parse(raw), t = boot(1, { [KEY]: raw }), s = t.open(), taken = new Set(old.removed);
  let n = 0;
  for (const id of s.world.leagues.TUR_2L_BEYAZ) { if (id === me(s).id) continue; const sq = s.uni.squads[id]; assert.ok(sq.length >= 18); assert.ok(sq.every(p => !taken.has(p[0]))); n++; }
  Object.values(old.otherLeagues).flat().forEach(r => assert.ok(r.str === t.C._str(r.id), r.id + ' gücü değişti'));
  assert.equal(n, 17); assert.equal(Object.keys(s.uni.clubs).length, 71);
});
for (const [n, a] of [['Türkiye', ['club', '1461']], ['Premier League', ['club', 'en-6', 'en']]]) test('15 sezon denge · ' + n, tt => {
  const t = boot(21); t.open(); t.C._create(...a); const p0 = power(t, t.C.state()), k = { tr: 0, td: 0, kriz: 0, genc: 0 }; let fees = 0;
  const first = new Map(Object.entries(t.C.state().uni.squads).map(([id, q]) => [id, q.map(p => p[0]).join()]));
  for (let y = 0; y < 15; y++) {
    t.C._sim(80); const yr = t.C.state().year; t.C._newSeason(); const s = t.C.state(); check(t, s);
    s.uni.log.filter(e => e.y === yr).forEach(e => { k[e.k] = (k[e.k] || 0) + 1; if (e.k === 'tr') { fees += e.fee; assert.notEqual(e.from, e.id); assert.ok(e.fee >= 0); } });
  }
  const s = t.C.state(), p1 = power(t, s);
  for (const l in p0) assert.ok(Math.abs(p1[l] - p0[l]) < 3, `${l}: ${p0[l].toFixed(1)} → ${p1[l].toFixed(1)}`);
  if (n === 'Türkiye') assert.ok(p1.TUR_SL > p1.TUR_1L + 2 && p1.TUR_1L > p1.TUR_2L_BEYAZ + 2, 'lig düzeyleri ayrık kalır');
  assert.ok(k.tr > 150, 'transfer ' + k.tr); assert.ok(k.td > 5, 'teknik direktör ' + k.td); assert.ok(k.kriz > 0, 'kriz'); assert.ok(k.genc > 0, 'genç');
  let changed = 0; first.forEach((v, id) => { if (s.uni.squads[id].map(p => p[0]).join() !== v) changed++; }); assert.equal(changed, first.size);
  tt.diagnostic(`15 sezon: ${k.tr} kayıtlı transfer, ${k.td} teknik direktör değişimi, ${k.kriz} mali kriz, ${k.genc} üst düzey genç · güç ${Object.keys(p0).map(l => l + ' ' + p0[l].toFixed(1) + '→' + p1[l].toFixed(1)).join(', ')}`);
});
test('kullanıcı transferi: oyuncu rakipten gerçekten çıkar, para rakibe gider; satılan oyuncu alıcının kadrosuna girer', () => {
  const t = boot(31); t.open(); t.C._create('club', 'ts'); const s = t.C.state(); s.budget = 500; while (s.squad.length > 25) s.squad.pop(); const x = t.C._market().sort((a, b) => a.price - b.price)[0], c = s.uni.clubs[x.club], b0 = c.b, n0 = s.uni.squads[x.club].length;
  const p = t.C._buy(x); assert.equal(p.name, x.name); assert.equal(p.age, x.age); assert.equal(s.uni.squads[x.club].length, n0 - 1); assert.ok(Math.abs(c.b - b0 - x.price) < .11); assert.ok(!t.C._market().some(q => q.club === x.club && q.name === x.name));
  t.C._sell(s.squad.find(q => q.id === p.id)); const at = Object.entries(s.uni.squads).filter(([, q]) => q.some(r => r[0] === p.name && r[1] === p.pos)); assert.ok(at.length >= 1); assert.ok(!s.squad.some(q => q.id === p.id));
});
test('kayıt: dünya yeniden açılışta aynen durur, devre arası dönemi bir kez yapılır', () => { const t = boot(41); t.open(); t.C._create('club', 'sak'); t.C._sim(17); const j = JSON.stringify(t.C.state().uni); assert.equal(t.C.state().uni.w, 1); for (let i = 0; i < 20; i++) t.open(); assert.equal(JSON.stringify(t.C.state().uni), j); });
