// Kariyeri tarayıcısız çalıştırır: gerçek kaynak dosyalar, bellekte localStorage, yutulan DOM.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const ROOT = path.resolve(__dirname, '../..');
const FILES = ['js/draft-data.js', 'js/draft-nat.js', 'js/career-birthdates.js', 'js/career-2026-expansion.js', 'doksan/core/configuration.js', 'doksan/presentation/logo.js', 'doksan/core/random-engine.js', 'doksan/simulation/league-engine.js', 'doksan/simulation/player-engine.js', 'doksan/simulation/match-engine.js', 'doksan/simulation/finance-engine.js', 'doksan/simulation/universe-engine.js', 'doksan/core/migration-manager.js', 'doksan/core/save-manager.js', 'doksan/presentation/club-card.js', 'doksan/presentation/player-attributes.js', 'doksan/presentation/finance-panel.js', 'js/career.js'];
const factory = new Function('globalThis', 'module', 'I18N', 'localStorage', 'document', 'window', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'matchMedia', 'toast', 'indexedDB', FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n').replace('const DK = DOKSAN,', 'const DK = globalThis.DOKSAN,') + '\n;return Career;');
const KEY = 'baba_career_save';
function boot(seed, mem = {}, opt = {}) {
  const localStorage = { getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { if (opt.quota && k !== 'doksan_save_meta' && String(v).length > opt.quota()) throw new Error('QuotaExceeded'); mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
  const host = { html: '', set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; }, querySelector: () => null, querySelectorAll: () => [] };
  const G = {}, env = { globalThis: G, module: undefined, I18N: undefined, localStorage, document: { querySelector: () => null, createElement: () => ({ classList: { add() {}, remove() {} }, style: {}, remove() {} }), body: { appendChild() {} } }, window: {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, matchMedia: () => ({ matches: true }), toast() {}, indexedDB: undefined };
  const C = factory(...Object.values(env)); // her çağrı yalıtılmış bir uygulama
  C._seed(seed == null ? 1 : seed);
  return { C, mem, host, DK: G.DOKSAN, open: () => { C.open(host); return C.state(); } };
}
const fixture = n => zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', n + '.json.gz'))).toString();
const me = s => s.teams.find(t => t.me);
// son haftadan önce puanları ayarlayıp sezonu istenen sırada bitirir; son hafta gerçekten oynanır
function finishAt(C, rank) {
  C._sim(C.state().fix.length - 1 - C.state().week);
  const s = C.state(); let k = 0;
  s.teams.filter(t => !t.me).forEach(t => { k++; s.table[t.id].pts = k < rank ? 900 - k * 5 : 400 - k * 5; });
  s.table[me(s).id].pts = 600; C._sim(1);
}
// dünya tutarlılığı: 72 Türk kulübü, 4×18, her kulüp tek yerde, ekrandaki ligler dünyayla aynı
function worldProblems(t) {
  const s = t.C.state(), bad = Array.from(t.DK.league.validateWorld('TUR', s.world)), all = [];
  const own = s.teams.map(x => x.id); all.push(...own); Object.values(s.otherLeagues).forEach(l => all.push(...l.map(r => r.id)));
  if (new Set(all).size !== all.length) bad.push('bir kulüp iki ligde: ' + all.filter((x, i) => all.indexOf(x) !== i));
  if (new Set(own).size !== own.length) bad.push('ligde yinelenen takım');
  if ([...own].sort().join() !== [...s.world.leagues[s.myLeague]].sort().join()) bad.push('ekrandaki lig ≠ dünya');
  if (s.world.reserve.length) bad.push('ligsiz kulüp: ' + s.world.reserve);
  if (Object.keys(s.table).length !== own.length) bad.push('tablo satırı sayısı');
  return bad;
}
module.exports = { boot, fixture, me, finishAt, worldProblems, KEY, ROOT };
