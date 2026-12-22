const test = require('node:test'), assert = require('node:assert/strict');
const { boot, fixture, KEY } = require('../harness.cjs');
test('eski kayıt: herkese profil eklenir, hiçbir güç/potansiyel değişmez, yeniden açılışta aynı kalır', () => {
  const raw = fixture('v1-sezon-ortasi'), old = JSON.parse(raw), t = boot(1, { [KEY]: raw }), s = t.open(), P = t.DK.player;
  s.squad.forEach((p, i) => { assert.equal(p.r, old.squad[i].r); assert.equal(p.pot, old.squad[i].pot); assert.equal(Math.round(P.ovr(p.at, p.pos)), p.r); }); s.academy.forEach(p => assert.equal(p.at.length, 38));
  const j = t.mem[KEY]; for (let i = 0; i < 30; i++) t.open(); assert.equal(t.mem[KEY], j);
});
test('10 sezon: özellik–güç uyumu hep korunur; gençler gelişir, yaşlılar düşer; günlük form kayda sızmaz', () => {
  const t = boot(3); t.open(); t.C._create('club', '1461'); const P = t.DK.player; let up = 0, down = 0, form = 0;
  for (let y = 0; y < 10; y++) { const b = new Map(t.C.state().squad.map(p => [p.id, [p.r, p.age]])); t.C._sim(80); t.C.state().squad.forEach(p => { assert.equal(p.day, undefined); form += p.form ? 1 : 0; assert.ok(!p.form || p.form.length <= 5); }); t.C._newSeason();
    t.C.state().squad.forEach(p => { assert.equal(Math.round(P.ovr(p.at, p.pos)), p.r, p.name); assert.ok(p.pot >= p.r); const o = b.get(p.id); if (o) { if (o[1] <= 21 && p.r > o[0]) up++; if (o[1] >= 32 && p.r < o[0]) down++; } }); }
  assert.ok(up > 5, 'gelişen ' + up); assert.ok(down > 5, 'düşen ' + down); assert.ok(form > 50);
});
