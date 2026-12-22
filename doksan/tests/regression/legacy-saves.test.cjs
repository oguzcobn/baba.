// 9: Eski sürümün ürettiği GERÇEK kayıtlar (fixtures/v1-*). Kadro, bütçe, geçmiş korunmalı; lig kendiliğinden değişmemeli.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { boot, fixture, me, worldProblems, KEY } = require('../harness.cjs');
const names = fs.readdirSync(path.join(__dirname, '../fixtures')).map(f => f.replace('.json.gz', ''));
const plain = x => JSON.parse(JSON.stringify(x));
for (const n of names) test('eski kayıt: ' + n, () => {
  const raw = fixture(n), old = JSON.parse(raw), t = boot(7, { [KEY]: raw }), s = t.open();
  assert.ok(s, 'açılmalı'); assert.equal(t.mem.baba_career_save_v1_yedek, raw, 'dönüşüm öncesi kayıt aynen saklandı');
  assert.equal(t.DK.migration.essence(s), t.DK.migration.essence(old)); assert.equal(s.v, 1); assert.equal(s.schema, 3);
  assert.equal(s.myLeague, n === 'v1-kacan-yukselme' ? 'TUR_1L' : old.myLeague);
  if (n !== 'v1-kacan-yukselme') { assert.deepEqual(plain(s.table), old.table, 'puan tablosu'); assert.deepEqual(plain(s.fix), old.fix, 'fikstür'); assert.deepEqual(plain(s.results), old.results); assert.deepEqual(plain(s.otherLeagues), old.otherLeagues); }
  const j = t.mem[KEY]; for (let i = 0; i < 100; i++) t.open(); assert.equal(t.mem[KEY], j, '100 açılışta kayıt değişmedi');
  assert.equal(!!s.leagueFix, n === 'v1-cift-yukselme');
  // kariyer iki sezon daha sorunsuz sürer, eksik kulüpler geri gelir
  const want = old.pending && old.pending.kind === 'season' ? old.pending.nextLeague : null;
  t.C._sim(60); t.C._newSeason(); if (want) assert.equal(t.C.state().myLeague, want, 'ilan edilen lig korunur');
  assert.deepEqual(worldProblems(t), []); t.C._sim(60); t.C._newSeason(); assert.deepEqual(worldProblems(t), []);
  if (n === 'v1-premier-kirli') assert.ok(t.C.state().teams.length === 20 && t.C.state().teams.every(x => x.id.startsWith('en-')), 'Türk kulüpleri Premier Lig’den çıktı');
});
test('çift yükselmiş kayıt: kullanıcı isterse doğru lige döner, kadro ve bütçe aynı kalır', () => {
  const raw = fixture('v1-cift-yukselme'), t = boot(8, { [KEY]: raw }); t.open(); assert.match(t.host.html, /iki lig birden/); const e = t.DK.migration.essence(t.C.state());
  t.C._relocate(t.C.state().leagueFix.to); assert.equal(t.C.state().myLeague, 'TUR_1L'); assert.equal(t.DK.migration.essence(t.C.state()), e); assert.deepEqual(worldProblems(t), []); assert.equal(t.C.state().fix.length, 34);
});
test('dönüşümden geçmiş kayıt eski yayın sürümünün okuma koşulunu sağlar (geri dönüş güvenli)', () => { const t = boot(9, { [KEY]: fixture('v1-sezon-ortasi') }); t.open(); const s = JSON.parse(t.mem[KEY]); assert.equal(s.v, 1); ['squad', 'teams', 'fix', 'table', 'otherLeagues', 'history', 'myLeague'].forEach(k => assert.ok(k in s)); });
