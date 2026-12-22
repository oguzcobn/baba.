const test = require('node:test'), assert = require('node:assert/strict');
const { boot, KEY, fixture } = require('../harness.cjs');
test('bozuk kayıt: silinmez, karantinaya kopyalanır, okunabilir hâli kurtarılır', async () => {
  const good = fixture('v1-sezon-ortasi'), raw = good.slice(0, 9000), t = boot(1, { [KEY]: raw, baba_career_save_v1_yedek: good });
  assert.equal(t.open(), null); assert.match(t.host.html, /Kariyerin silinmedi/);
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(t.mem.baba_career_save_bozuk, raw); assert.equal(t.mem[KEY], raw, 'asıl kayda dokunulmadı'); assert.match(t.host.html, /Sağlam kopyadan devam et/);
});
test('gelecek sürümün kaydı açılmaz ve üzerine yazılmaz', () => { const s = JSON.parse(fixture('v1-sezon-ortasi')); s.schema = 99; const raw = JSON.stringify(s), t = boot(1, { [KEY]: raw }); assert.equal(t.open(), null); assert.equal(t.mem[KEY], raw); });
test('dışa/içe aktarma: aynı kariyer, yeni kimlik; bozulmuş dosya reddedilir; işaretleme temizlenir', () => {
  const t = boot(3); t.open(); t.C._create('club', '1461'); t.C._sim(6);
  const sm = t.C._saves(), s = t.C.state(), txt = sm.exportText(s), r = sm.importText(txt);
  assert.ok(!r.error, r.error); assert.notEqual(r.state.sid, s.sid); assert.equal(t.DK.migration.essence(r.state), t.DK.migration.essence(s));
  assert.ok(sm.importText(txt.replace('1461 Trabzon', '1461 Trabzan')).error); assert.ok(sm.importText('{').error); assert.ok(sm.importText('{"a":1}').error); assert.ok(sm.importText('null').error);
  const evil = JSON.parse(JSON.stringify(s)); evil.squad[0].name = 'x<img src=x onerror=alert(1)>'; evil.teams[0].c1 = '#fff"onload="x';
  const e = sm.importText(JSON.stringify(evil)).state; assert.doesNotMatch(JSON.stringify([e.squad[0].name, e.teams[0].c1]).slice(2, -2).replace('","', ''), /[<>]|\\"/);
});
test('depolama dolu: oyun çökmez, eski kayıt yerinde kalır', () => {
  let q = 1e9; const t = boot(4, {}, { quota: () => q }); t.open(); t.C._create('club', '1461'); t.C._sim(2); const before = t.mem[KEY]; q = 10; t.C._sim(2);
  assert.equal(t.C.state().week, 4); assert.equal(t.mem[KEY], before);
});
