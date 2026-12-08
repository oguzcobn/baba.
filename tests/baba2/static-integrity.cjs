#!/usr/bin/env node
/* BABA. 2.0 — Aşama 01 statik bütünlük testi (tarayıcısız, ~1 sn).
   Kırmızıya döndüğü durumlar:
   - index.html'nin yüklediği bir JS/CSS dosyası yoksa ya da sözdizimi hatalıysa
   - manifest ikonları eksikse
   - service worker'ın önbelleğe aldığı bir dosya yoksa (bilinen listedekiler hariç)
   - ES modül importu / dinamik yükleme hedefi yoksa
   - uygulama kodunda kullanıcı verisini toptan silen bir çağrı belirirse
   - istemcinin kullandığı Supabase tablosu SQL'de tanımlı değilse ya da RLS'siz tablo varsa */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildInventory } = require('../../tools/baba2/inventory.cjs');

const known = JSON.parse(fs.readFileSync(path.join(__dirname, 'known-issues.json'), 'utf8'));
const inv = buildInventory();
const checks = [];
const check = (name, fn) => { try { fn(); checks.push(['PASS', name]); } catch (e) { checks.push(['FAIL', name, e.message.split('\n')[0]]); } };

check('index.html betikleri mevcut', () => assert.deepEqual(inv.shell.missingScripts, []));
check('index.html stilleri mevcut', () => assert.deepEqual(inv.shell.missingStyles, []));
check('uygulama JS sözdizimi', () => assert.deepEqual(inv.shell.syntaxErrors, []));
check('ES modül importları çözülüyor', () => assert.deepEqual(inv.shell.moduleImportsMissing, []));
check('dinamik yükleme hedefleri mevcut', () => assert.deepEqual(inv.shell.dynamicLoadsMissing, []));
check('manifest ikonları mevcut', () => assert.deepEqual(inv.manifest.iconsMissing, []));
check('SW CORE dosyaları mevcut', () => assert.deepEqual(inv.serviceWorker.missing.filter(f => inv.serviceWorker.core.includes(f)), []));
check('SW önbellek listesinde yeni eksik dosya yok', () => assert.deepEqual(inv.serviceWorker.missing.filter(f => !known.swMissingFiles.includes(f)), []));
check('SW önbellek adı sürümlü (baba-vN)', () => assert.match(inv.serviceWorker.cacheName || '', /^baba-v\d+$/));
check('uygulama kodunda toptan veri silme çağrısı yok', () => assert.deepEqual(inv.storage.destructiveCalls.filter(d => !d.file.startsWith('games/')), []));
check('istemci Supabase tabloları SQL’de tanımlı', () => assert.deepEqual(inv.supabase.clientTablesWithoutSql, []));
check('tüm Supabase tablolarında RLS açık', () => assert.deepEqual(inv.supabase.sqlTables.filter(t => !inv.supabase.rlsTables.includes(t)), []));
check('her oyun klasöründe index.html ya da bilinen istisna', () => assert.deepEqual(inv.games.withoutIndex.filter(d => !(known.gameDirsWithoutIndex || []).includes(d)), []));
check('sw.js kullanıcı verisine dokunmuyor', () => { const s = fs.readFileSync(path.resolve(__dirname, '../../sw.js'), 'utf8'); assert.doesNotMatch(s, /indexedDB\.|localStorage\.|deleteDatabase\(/); });

check('yetki modülü games.js’ten önce yükleniyor', () => { const i = inv.shell.scripts.map(x => x.file); assert.ok(i.indexOf('js/auth.js') >= 0 && i.indexOf('js/auth.js') < i.indexOf('js/games.js')); });
check('uygulama kabuğunda hızlı PIN özeti yok', () => { for (const f of ['js/games.js', 'js/auth.js']) assert.doesNotMatch(fs.readFileSync(path.resolve(__dirname, '../..', f), 'utf8'), /DEFAULT_HASH|cyrb\('lale-ela:' \+ pin\) ===? (stored|DEF)/); });

check('yükleyici paketlerindeki dosyalar mevcut', () => assert.deepEqual(inv.shell.loaderMissing, []));
check('her uygulama modülü index.html ya da yükleyicide', () => assert.deepEqual(inv.shell.unreferencedJs.filter(f => !['js/globe.js'].includes(f)), []));
check('yükleyici index.html’de games.js’ten önce', () => { const i = inv.shell.scripts.map(x => x.file); assert.ok(i.indexOf('js/loader.js') >= 0 && i.indexOf('js/loader.js') < i.indexOf('js/games.js')); });
check('SW ilk ziyaret ön yüklemesi ≤ 2 MB', () => assert.ok(inv.serviceWorker.warmBytes <= 2 * 1048576, (inv.serviceWorker.warmBytes / 1048576).toFixed(2) + ' MB'));

check('oyunlar CDN’den betik yüklemiyor (yalnız Tailwind istisnası)', () => assert.deepEqual(inv.games.withCdnScripts.flatMap(g => g.cdnScripts.filter(u => !u.startsWith('https://cdn.tailwindcss.com/')).map(u => g.dir + ' ' + u)), []));

check('uygulama kodunda tarayıcının engelleyici diyalogları yok (BABAUI kullanılır)', () => { const bad = []; for (const f of inv.shell.scripts.map(x => x.file).concat(inv.shell.loaderFiles.filter(x => x.endsWith('.js')))) { if (['js/ui.js', 'js/lab.js'].includes(f)) continue; const src = fs.readFileSync(path.resolve(__dirname, '../..', f), 'utf8'); for (const m of src.matchAll(/(^|[^\w.$])(confirm|prompt|alert)\(/g)) bad.push(f + ' ' + m[2]); } assert.deepEqual(bad, []); });
check('tasarım token dosyası kabukta ilk stil', () => assert.equal(inv.shell.styles[0] && inv.shell.styles[0].file, 'css/tokens.css'));
check('token dosyası temel token’ları tanımlıyor', () => { const t = fs.readFileSync(path.resolve(__dirname, '../../css/tokens.css'), 'utf8'); for (const k of ['--bb-fg', '--bb-bg', '--bb-mute', '--bb-accent', '--bb-border', '--bb-radius', '--bb-focus', '--bb-z-dialog']) assert.match(t, new RegExp(k + '\\s*:')); });

for (const c of checks) console.log(c[0] === 'PASS' ? '✓' : '✗', c[1], c[2] ? '— ' + c[2] : '');
const failed = checks.filter(c => c[0] === 'FAIL').length;
console.log(`\n${checks.length - failed}/${checks.length} statik kontrol geçti`);
process.exit(failed ? 1 : 0);
