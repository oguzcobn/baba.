const test = require('node:test'), assert = require('node:assert/strict');
const { boot, me } = require('../harness.cjs');
test('kariyer maçı: rapor, skor, golcüler, kartlar ve tablo aynı olaylardan gelir (1 sezon)', () => {
  const t = boot(5); t.open(); t.C._create('club', 'ts'); let late = 0, subs = 0;
  for (let w = 0; w < 34; w++) {
    t.C._sim(1); const s = t.C.state(), L = s.matchLog, r = L.report, gf = L.home ? L.res.gh : L.res.ga, ga = L.home ? L.res.ga : L.res.gh;
    assert.equal(L.ev.filter(e => e.t === 'me').length, gf); assert.equal(L.ev.filter(e => e.t === 'op').length, ga);
    assert.ok(r.me.on >= gf && r.me.shots >= r.me.on && r.op.on >= ga); assert.equal(r.my.reduce((a, p) => a + p.g, 0), gf); assert.equal(r.my.reduce((a, p) => a + p.sh, 0), r.me.shots);
    assert.ok(r.my.length >= 11 && r.opp.length >= 11); r.my.concat(r.opp).forEach(p => assert.ok(p.r >= 1 && p.r <= 10)); assert.equal(r.mom.length, 90); assert.ok(r.my.filter(p => p.sub).length <= 5);
    late += L.ev.filter(e => e.min > 90).length; subs += r.opp.filter(p => p.sub).length;
    const res = s.results[w].find(q => q.h === me(s).id || q.a === me(s).id); assert.equal(res.gh, L.res.gh);
  }
  assert.ok(late > 0, 'uzatma dakikası golü'); assert.ok(subs > 20, 'rakip değişiklik ' + subs);
});
test('Avrupa maçları da motorla oynanır, puanlar tutar', () => { const t = boot(6); t.open(); t.C._create('club', 'gs'); t.C._sim(34); const u = t.C.state().uefaState, m = u.table[me(t.C.state()).id]; assert.equal(m.p, 8); assert.equal(m.gf, u.myMatches.reduce((a, x) => a + (x.home ? x.gh : x.ga), 0)); assert.equal(m.pts, m.w * 3 + m.d); });
test('aynı anda birden çok sakat/cezalı olunca hiçbir oyuncu iki mevkiye yazılmaz (10 sezon tohumu)', () => {
  for (let sd = 1; sd <= 10; sd++) { const t = boot(sd); t.open(); t.C._create('club', 'ts'); for (let w = 0; w < 34; w++) { const s = t.C.state(), xi = s.xi.filter(Boolean); assert.equal(new Set(xi).size, xi.length, `tohum ${sd} hafta ${w}`); t.C._sim(1); } }
  const t = boot(3); t.open(); t.C._create('club', 'ts'); const s = t.C.state(); s.xi[4] = s.xi[1]; t.C._saves().save(s); const q = t.open(); assert.equal(new Set(q.xi).size, 11, 'eski kayıttaki çift yazım açılışta düzelir');
});

test('kariyer talimatları maç motoruna ve yeniden açılan kayda taşınır', () => {
  const t=boot(43); t.open(); t.C._create('club','1461');
  const eski={width:'genis',line:'derin',tempo:'hizli',press:'dusuk'}, ti={...eski,mark:'alan'}; // eski kayıtta markaj yok: alan savunmasıyla tamamlanır
  t.C.state().ti={...eski};
  const start=t.DK.match.start; let found=false;
  t.DK.match.start=o=>{
    const match=start(o), mine=[o.home,o.away].find(side=>side.mine);
    if(mine){ found=true; assert.deepEqual({mark:'alan',...mine.ti},ti); assert.equal(mine.press,.15); }
    return match;
  };
  t.C._sim(1); assert.ok(found); assert.deepEqual(t.open().ti,ti);
});

test('hazır dizilişler bölge kuralına uyar; özel diziliş ve görev motora taşınır, bozuk olan atılır', () => {
  const t=boot(44); t.open(); t.C._create('club','1461'); const s=t.C.state();
  const base=[['KL',50,94],['ST',28,80],['ST',50,83],['ST',72,80],['BK',10,54],['OS',38,58],['OS',62,58],['BK',90,54],['KN',16,24],['FV',50,14],['KN',84,24]];
  s.cf={on:true,s:base}; s.duty={4:'huc'}; s.roles={5:'onlibero'}; const start=t.DK.match.start; let mine=null;
  t.DK.match.start=o=>{ const m=start(o); mine=[o.home,o.away].find(q=>q.mine)||mine; return m; };
  t.C._sim(1); assert.ok(mine); const wb=mine.players.filter(p=>p.pos==='BK'&&!p.off); assert.ok(wb.some(p=>p.duty==='huc'&&p.j.dx===5)); assert.ok(mine.players.some(p=>p.role==='onlibero')); assert.equal(mine.players.filter(p=>p.pos==='ST').length,3);
  t.C.state().cf={on:true,s:base.slice(0,9)}; t.C._sim(1); const again=boot(1,t.mem).open(); assert.ok(!again.cf || !again.cf.on || again.cf.s.length===11);
});
