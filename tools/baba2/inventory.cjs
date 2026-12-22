#!/usr/bin/env node
/* BABA. 2.0 — Aşama 01 statik envanter.
   Depoyu değiştirmez; yalnızca okur ve bir JSON raporu üretir.
   Kullanım: node tools/baba2/inventory.cjs [çıktı.json]
   Kütüphane olarak: const { buildInventory } = require('./inventory.cjs') */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = p => fs.existsSync(path.join(ROOT, p));
const size = p => { try { return fs.statSync(path.join(ROOT, p)).size; } catch (_) { return 0; } };
const uniq = a => [...new Set(a)].sort();

function walk(dir, filter, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules' || e.name === 'test-results') continue;
    const p = dir ? dir + '/' + e.name : e.name;
    if (e.isDirectory()) walk(p, filter, out); else if (!filter || filter(p)) out.push(p);
  }
  return out;
}

/* sw.js içindeki sabit dizgi dizisini (FILES / CORE) güvenli biçimde çözer. */
function swArray(src, name) {
  const m = src.match(new RegExp('const ' + name + '=(\\[[^\\]]*\\])'));
  if (!m) return [];
  return vm.runInNewContext(m[1], Object.create(null), { timeout: 200 });
}
/* Önbellek yolunu depodaki dosyaya çevirir ('./' → index.html, 'zen/' → zen/index.html). */
const swToFile = f => f === './' ? 'index.html' : f.endsWith('/') ? f + 'index.html' : f.replace(/^\.\//, '');

function buildInventory() {
  const index = read('index.html');
  const scripts = [...index.matchAll(/<script src="([^"?]+)(?:\?v=([^"]+))?"/g)].map(m => ({ file: m[1], v: m[2] || null }));
  const styles = [...index.matchAll(/<link rel="stylesheet" href="([^"?]+)(?:\?v=([^"]+))?"/g)].map(m => ({ file: m[1], v: m[2] || null }));
  const navLinks = [...index.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m => ({ href: m[1], label: m[2] }));

  const sw = read('sw.js');
  const swFiles = swArray(sw, 'FILES'), swCore = swArray(sw, 'CORE');
  const cacheName = (sw.match(/const CACHE='([^']+)'/) || [])[1] || null;
  const swAll = uniq([...swFiles, ...swCore]);
  const swMissing = swAll.filter(f => !exists(swToFile(f)));
  const precacheBytes = swAll.reduce((s, f) => s + size(swToFile(f)), 0);
  const warmRe = (sw.match(/const WARM_RE=(\/.*\/);/) || [])[1];
  const warmList = warmRe ? uniq([...swCore, ...swFiles.filter(f => vm.runInNewContext(warmRe).test(f))]) : swAll;
  const warmBytes = warmList.reduce((s, f) => s + size(swToFile(f)), 0);

  const manifest = JSON.parse(read('manifest.webmanifest'));
  const manifestIconsMissing = (manifest.icons || []).map(i => i.src).filter(s => !exists(s));

  // Uygulama kabuğu kaynakları (classic script). js/globe.js ve js/vendor ES modülüdür.
  const appJs = walk('js', p => p.endsWith('.js'));
  const syntaxErrors = [];
  for (const f of appJs) {
    const src = read(f);
    if (f.startsWith('js/vendor/') || /^\s*(import|export)\b/m.test(src)) continue;
    try { new vm.Script(src, { filename: f }); } catch (e) { syntaxErrors.push({ file: f, error: String(e.message) }); }
  }
  const moduleFiles = appJs.filter(f => !f.startsWith('js/vendor/') && /^\s*(import|export)\b/m.test(read(f)));
  // ES modüllerinin göreli import hedefleri gerçekten var mı?
  const moduleImportsMissing = [];
  for (const f of moduleFiles) {
    for (const m of read(f).matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const target = rel(path.resolve(ROOT, path.dirname(f), m[1]));
      if (!exists(target)) moduleImportsMissing.push({ from: f, import: m[1], resolved: target });
    }
  }
  // Dinamik yüklenen betikler (loadScript('...'), import('./...'))
  const dynamicLoadsMissing = [];
  for (const f of appJs) {
    for (const m of read(f).matchAll(/loadScript\(\s*['"]([^'"]+)['"]/g)) if (!exists(m[1])) dynamicLoadsMissing.push({ from: f, file: m[1] });
    for (const m of read(f).matchAll(/import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) {
      const target = rel(path.resolve(ROOT, path.dirname(f), m[1]));
      if (!exists(target)) dynamicLoadsMissing.push({ from: f, file: target });
    }
  }

  // Aşama 03: js/loader.js paketleri (tembel yüklenen modüller)
  const loaderSrc = exists('js/loader.js') ? read('js/loader.js') : '';
  const loaderFiles = uniq([...loaderSrc.matchAll(/'((?:js|css|doksan)\/[^'?]+)\?v=[^']*'/g)].map(m => m[1]));
  const loaderMissing = loaderFiles.filter(f => !exists(f));
  const referencedJs = new Set([...scripts.map(s => s.file), ...loaderFiles]);
  const referencedCss = new Set([...styles.map(s => s.file), ...loaderFiles]);
  const unreferencedJs = appJs.filter(f => !referencedJs.has(f) && !f.startsWith('js/vendor/'));
  const cssFiles = walk('css', p => p.endsWith('.css'));
  const unreferencedCss = cssFiles.filter(f => !referencedCss.has(f));

  // Kaynak taraması: uygulama kabuğu + ZEN + oyunların kendi kodu (vendor/lib/üçüncü parti hariç)
  const scan = uniq([
    ...appJs, 'index.html', 'sw.js', 'zen/index.html',
    ...walk('games', p => /\.(js|html)$/.test(p) && !/\/(vendor|lib|libs|decoders|node_modules)\//.test(p) && !/three(\.module)?(\.min)?\.js$/.test(p) && size(p) < 3e6),
    ...walk('roman', p => /\.(js|html)$/.test(p) && size(p) < 3e6),
  ]);
  const storageKeys = {}, idbNames = {}, hosts = {};
  const destructiveCalls = [];
  for (const f of scan) {
    const src = read(f);
    const area = f.startsWith('games/') ? 'games/' + f.split('/')[1] : f.startsWith('js/cbn/') ? 'cbn' : f.startsWith('roman/') ? 'roman' : f.startsWith('zen/') ? 'zen' : 'app';
    const addKey = k => { (storageKeys[k] = storageKeys[k] || new Set()).add(area); };
    for (const m of src.matchAll(/(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*['"`]([^'"`$]+)['"`]/g)) addKey(m[1]);
    for (const m of src.matchAll(/\bls\.(?:get|set)\(\s*['"]([^'"]+)['"]/g)) addKey(m[1]);
    for (const m of src.matchAll(/indexedDB\.open\(\s*([^,)]+)/g)) (idbNames[m[1].trim()] = idbNames[m[1].trim()] || new Set()).add(f);
    for (const m of src.matchAll(/https?:\/\/([a-z0-9][a-z0-9.-]*\.[a-z]{2,})/gi)) { const h = m[1].toLowerCase(); (hosts[h] = hosts[h] || new Set()).add(area); }
    for (const m of src.matchAll(/(localStorage\.clear|sessionStorage\.clear|indexedDB\.deleteDatabase)\s*\(/g)) destructiveCalls.push({ file: f, call: m[1] });
  }
  const setMap = o => Object.fromEntries(Object.entries(o).sort().map(([k, v]) => [k, [...v].sort()]));

  // Supabase
  const sqlFiles = walk('supabase', p => p.endsWith('.sql'));
  const sqlTables = [], sqlFunctions = [], rlsTables = [];
  for (const f of sqlFiles) {
    const s = read(f);
    for (const m of s.matchAll(/create table if not exists public\.([a-z_]+)/g)) sqlTables.push(m[1]);
    for (const m of s.matchAll(/create or replace function public\.([a-z_]+)/g)) sqlFunctions.push(m[1]);
    for (const m of s.matchAll(/alter table public\.([a-z_]+)\s+enable row level security/g)) rlsTables.push(m[1]);
  }
  const clientTables = [], clientRpc = [];
  for (const f of appJs) {
    const s = read(f);
    for (const m of s.matchAll(/\/rest\/v1\/([a-z_]+)/g)) if (m[1] !== 'rpc') clientTables.push(m[1]);
    for (const m of s.matchAll(/\/rest\/v1\/rpc\/['"`]?\s*\+?\s*['"`]?([a-z_]+)/g)) clientRpc.push(m[1]);
    for (const m of s.matchAll(/rpc\(\s*['"]([a-z_]+)['"]/g)) clientRpc.push(m[1]);
  }
  const publishableKeys = uniq(appJs.flatMap(f => [...read(f).matchAll(/sb_publishable_[A-Za-z0-9_-]+/g)].map(m => f)));

  // Rotalar (statik tahmin; kesin katalog tarayıcı testinde okunur)
  const games = read('js/games.js');
  const routeIds = uniq([...games.matchAll(/r === '([a-z0-9-]+)'/g)].map(m => m[1]));
  const catalogIds = uniq([...games.matchAll(/\{\s*id:\s*'([a-z0-9-]+)'/g)].map(m => m[1]));
  const ownerOnly = (games.match(/const OWNER_ONLY = \[([^\]]*)\]/) || [, ''])[1].match(/[a-z-]+/g) || [];

  // Oyun klasörleri
  const refCorpus = [read('js/games.js'), read('js/oyunlar.js'), read('zen/index.html'), sw, read('js/lab.js'), read('js/play.js')].join('\n');
  const gameDirs = fs.readdirSync(path.join(ROOT, 'games'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => {
    const d = 'games/' + e.name, files = walk(d);
    const html = exists(d + '/index.html') ? read(d + '/index.html') : '';
    const cdnScripts = [...html.matchAll(/<script[^>]+src="(https?:\/\/[^"]+)"/g)].map(m => m[1]);
    return { dir: d, hasIndex: exists(d + '/index.html'), cdnScripts, files: files.length, bytes: files.reduce((s, f) => s + size(f), 0), referenced: refCorpus.includes(d + '/') || refCorpus.includes("'" + e.name + "'") };
  });

  const totalBytes = walk('', null).reduce((s, f) => s + size(f), 0);
  const big = walk('', null).map(f => ({ file: f, bytes: size(f) })).sort((a, b) => b.bytes - a.bytes).slice(0, 25);
  const shellBytes = [...scripts, ...styles].reduce((s, x) => s + size(x.file), 0) + size('index.html');

  return {
    generatedAt: new Date().toISOString(),
    shell: {
      index: { scripts: scripts.length, styles: styles.length, bytesJsCssHtml: shellBytes, navLinks },
      scripts, styles,
      missingScripts: scripts.filter(s => !exists(s.file)).map(s => s.file),
      missingStyles: styles.filter(s => !exists(s.file)).map(s => s.file),
      loaderFiles, loaderMissing, unreferencedJs, unreferencedCss, moduleFiles, moduleImportsMissing, dynamicLoadsMissing, syntaxErrors,
    },
    serviceWorker: { cacheName, coreCount: swCore.length, filesCount: swFiles.length, uniqueCount: swAll.length, precacheBytes, warmCount: warmList.length, warmBytes, missing: swMissing, core: swCore },
    manifest: { start_url: manifest.start_url, scope: manifest.scope, display: manifest.display, iconsMissing: manifestIconsMissing },
    routes: { routeIds, catalogIdsStatic: catalogIds, ownerOnly },
    storage: { localStorageKeys: setMap(storageKeys), indexedDB: setMap(idbNames), destructiveCalls },
    supabase: { sqlFiles, sqlTables: uniq(sqlTables), rlsTables: uniq(rlsTables), sqlFunctions: uniq(sqlFunctions), clientTables: uniq(clientTables), clientRpc: uniq(clientRpc), clientTablesWithoutSql: uniq(clientTables).filter(t => !sqlTables.includes(t)), filesWithPublishableKey: publishableKeys },
    externalHosts: setMap(hosts),
    games: { dirs: gameDirs.length, withoutIndex: gameDirs.filter(g => !g.hasIndex).map(g => g.dir), unreferenced: gameDirs.filter(g => !g.referenced).map(g => g.dir), withCdnScripts: gameDirs.filter(g => g.cdnScripts.length).map(g => ({ dir: g.dir, cdnScripts: g.cdnScripts })), list: gameDirs },
    repo: { files: walk('', null).length, bytes: totalBytes, largest: big },
  };
}

module.exports = { buildInventory, swToFile };
if (require.main === module) {
  const inv = buildInventory();
  const out = process.argv[2];
  if (out) { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, JSON.stringify(inv, null, 2) + '\n'); }
  const s = inv.shell, w = inv.serviceWorker;
  console.log(`index.html: ${s.scripts.length} script, ${s.styles.length} css, kabuk ${(s.index.bytesJsCssHtml / 1024).toFixed(0)} KB`);
  console.log(`sw.js ${w.cacheName}: bilinen ${w.uniqueCount} dosya (${(w.precacheBytes / 1048576).toFixed(1)} MB), ilk ziyarette ön yükleme ${w.warmCount} dosya / ${(w.warmBytes / 1048576).toFixed(2)} MB, eksik ${w.missing.length}`);
  console.log(`oyun klasörü: ${inv.games.dirs}, referanssız ${inv.games.unreferenced.length}; rota ${inv.routes.routeIds.length}`);
  console.log(`localStorage anahtarı: ${Object.keys(inv.storage.localStorageKeys).length}; IndexedDB: ${Object.keys(inv.storage.indexedDB).join(', ')}`);
  console.log(`Supabase tablo: ${inv.supabase.sqlTables.length} (RLS ${inv.supabase.rlsTables.length}); istemci tablosu: ${inv.supabase.clientTables.length}`);
}
