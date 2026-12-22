const test = require('node:test'), assert = require('node:assert/strict');
require('../../core/configuration.js'); const R = require('../../core/random-engine.js'), P = require('../../simulation/player-engine.js');
const mk = (n, pos, r, age, pot) => P.sync({ name: n, pos, r, age, pot: pot || r, cond: 90 }), POS = Object.keys(P.W);
test('38 özellik; OVR ağırlıklı ortalama güce eşit; aynı oyuncu hep aynı profil', () => {
  assert.equal(P.KEYS.length, 38); assert.equal(new Set(P.KEYS).size, 38);
  for (const pos of POS) for (let i = 0; i < 300; i++) { const r = 45 + i % 50, p = mk('o' + i, pos, r, 17 + i % 20); assert.equal(Math.round(P.ovr(p.at, pos)), r, pos + r); assert.ok(p.at.every(v => v >= 5 && v <= 99)); assert.deepEqual(p.at, mk('o' + i, pos, r, 17 + i % 20).at); }
});
test('profiller benzersiz ve mevkiye uygun', () => {
  const s = new Set(); for (let i = 0; i < 500; i++) s.add(mk('a' + i, 'OS', 70, 25).at.join()); assert.equal(s.size, 500);
  const m = (pos, k) => { let t = 0; for (let i = 0; i < 200; i++) t += P.get(mk('b' + i, pos, 72, 25), k); return t / 200; };
  assert.ok(m('FV', 'fin') > m('ST', 'fin') + 15); assert.ok(m('ST', 'tac') > m('FV', 'tac') + 15); assert.ok(m('KL', 'ref') > m('OS', 'ref') + 30); assert.ok(m('KN', 'spd') > m('ST', 'spd') + 5);
});
test('dışarıdan değişen güç özelliklere yansır', () => { const p = mk('c', 'KN', 70, 22, 85); p.r = 74; P.sync(p); assert.equal(Math.round(P.ovr(p.at, 'KN')), 74); const j = p.at.join(); P.sync(p); assert.equal(p.at.join(), j); });
test('gelişim formülü: oynama, antrenman, odak ve yaş etkiler; potansiyel aşılmaz; antrenman türü dağılımı değiştirir', () => {
  const p = mk('d', 'OS', 62, 18, 82), b = { train: 0, played: true }; const w = o => P.weekly(p, Object.assign({}, b, o));
  assert.ok(w({}) > w({ played: false })); assert.ok(w({ train: 5 }) > w({})); assert.ok(w({ focus: true }) > w({})); assert.equal(P.weekly(Object.assign({}, p, { age: 33 }), b), 0);
  const q = mk('d', 'OS', 62, 18, 82), z = mk('d', 'OS', 62, 18, 82); for (let i = 0; i < 400; i++) { P.grow(q, P.weekly(q, b), 'fizik'); P.grow(z, P.weekly(z, b), 'top'); } assert.ok(q.r <= 82 && q.r >= 78, q.r); assert.ok(P.get(q, 'sta') > P.get(z, 'sta') + 3); assert.ok(P.get(z, 'pas') > P.get(q, 'pas') + 2);
});
test('zirve yaşları farklı; gerileme fizikten başlar, zihin korunur; kaleci daha geç düşer', () => {
  const pk = new Set(); for (let i = 0; i < 100; i++) pk.add(P.peak({ name: 'e' + i, pos: 'FV' })); assert.ok(pk.size >= 4);
  const run = pos => { let d = 0, phys = 0, mind = 0; for (let i = 0; i < 200; i++) { const p = mk('f' + i, pos, 76, 28), a = p.at.slice(); while (p.age < 35) { p.age++; P.season(p, R.create(i + p.age)); } d += p.r - 76; phys += p.at[P.IX.spd] - a[P.IX.spd]; mind += p.at[P.IX.dec] - a[P.IX.dec]; } return [d / 200, phys / 200, mind / 200]; };
  const kn = run('KN'), kl = run('KL'); assert.ok(kn[0] < kl[0] - 1, kn + ' / ' + kl); assert.ok(kn[1] < -8 && kn[0] > -12, kn); assert.ok(kn[2] > -2);
});
test('günlük form güçten ayrı: ortalaması sıfıra yakın, tutarsız oyuncu daha dalgalı, kalıcı gücü değiştirmez', () => {
  const rng = R.create(5), sd = p => { const x = Array.from({ length: 600 }, () => P.day(p, { rng })), m = x.reduce((a, b) => a + b) / 600; assert.ok(Math.abs(m) < .4, m); return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / 600); };
  const l = Array.from({ length: 400 }, (_, i) => mk('g' + i, 'OS', 70, 25)).sort((a, b) => P.hidden(a).tut - P.hidden(b).tut), r = l[0].at.join(); assert.ok(sd(l[0]) > sd(l[399]) + .4); assert.equal(l[0].at.join(), r); assert.equal(l[0].r, 70);
});
