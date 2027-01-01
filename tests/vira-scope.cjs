// Yalnız VİRA (games/trabzon-bisiklet) değiştiyse vira=true yazar: diğer oyunların testleri o güncellemede çalıştırılmaz.
// Sürüm numarası dışındaki her değişiklikte ya da karşılaştırma yapılamazsa vira=false (tam test).
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const git = (...a) => execFileSync('git', ['-c', 'safe.directory=' + process.cwd(), ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const SURUM = {
  'vira/index.html': /games\/trabzon-bisiklet\/index\.html\?v=\d+/g,
  'js/games.js': /games\/trabzon-bisiklet\/index\.html\?v=\d+/g,
  'index.html': /js\/games\.js\?v=\d+/g,
  'sw.js': /baba-v\d+/g,
};
const SERBEST = new Set(['tests/vira-scope.cjs', '.github/workflows/mobile-smoke.yml', '.github/workflows/pages-deploy.yml']);
function yalnizVira(base) {
  if (!/^[a-f0-9]{40}$/.test(base || '') || /^0+$/.test(base)) return false;
  const p = git('diff', '--no-renames', '--name-only', '-z', base, 'HEAD').split('\0').filter(Boolean);
  if (!p.some(f => f.startsWith('games/trabzon-bisiklet/'))) return false;
  return p.every(f => {
    if (f.startsWith('games/trabzon-bisiklet/') || SERBEST.has(f)) return true;
    if (!Object.hasOwn(SURUM, f)) return false;
    const t = r => git('show', r + ':' + f).replace(SURUM[f], '#');
    return t(base) === t('HEAD');
  });
}
let v = false;
try { v = yalnizVira(process.env.BASE_SHA); } catch { console.log('Karşılaştırılacak sürüm yok: tam test'); }
console.log('vira=' + v);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'vira=' + v + '\n');
