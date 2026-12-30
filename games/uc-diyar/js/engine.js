// ÜÇ DİYAR — kural motoru. Görüntüden bağımsız: durum düz veri, her değişiklik g.ev içine olay olarak yazılır.
import { BY, CARDS, LOCS } from './cards.js';
export const SLOTS = 4, HAND = 7;
export const cloneState = g => ({ ...g, ev: null,
  locs: g.locs.map(l => ({ ...l })),
  side: g.side.map(s => ({ ...s, deck: s.deck.map(c => ({ ...c })), hand: s.hand.map(c => ({ ...c })), lock: [...s.lock] })),
  board: g.board.map(l => l.map(a => a.map(c => ({ ...c })))) });
export function rnd(g) { g.seed = (g.seed + 0x6D2B79F5) | 0; let t = Math.imul(g.seed ^ g.seed >>> 15, 1 | g.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const pick = (g, a) => a.length ? a[Math.floor(rnd(g) * a.length)] : null;
const shuffle = (g, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mk = (g, id, own) => ({ u: ++g.uid, id, own, bf: 0, dm: 0, fz: false, rev: false, loc: -1, pt: 0 });
export function newGame(d0, d1, seed, locIds) {
  const g = { seed: seed | 0, uid: 0, turn: 0, max: 6, over: false, first: 0, last: [null, null], ev: [], locs: [], side: [], board: [[[], []], [[], []], [[], []]] };
  const ids = locIds || shuffle(g, Object.keys(LOCS)).slice(0, 3);
  g.locs = ids.map(id => ({ id, rev: false }));
  for (const [s, d] of [d0, d1].entries()) g.side.push({ deck: shuffle(g, d.map(id => mk(g, id, s))), hand: [], energy: 0, minus: 0, costUp: 0, one: 0, lock: [0, 0, 0] });
  for (let i = 0; i < 3; i++) { draw(g, 0, 1); draw(g, 1, 1); }
  return g;
}
const all = (g, s) => g.board.flatMap(l => s == null ? [...l[0], ...l[1]] : l[s]).filter(c => c.rev);
export const locOn = (g, l, id) => g.locs[l].rev && g.locs[l].id === id;
const live = (g, c) => c.rev && !c.fz && !locOn(g, c.loc, 'catilar') && (c.id === 'balina' || !g.board.some((l, i) => l[1 - c.own].some(x => x.id === 'balina' && x.rev && !x.fz && !locOn(g, i, 'catilar'))));
const has = (g, l, s, id, not) => g.board[l][s].some(c => c.id === id && c !== not && live(g, c));
export const base = c => BY[c.id].pw + c.bf - c.dm;
export function power(g, c) {
  let p = base(c); if (c.loc < 0) return p; if (!c.rev) return 0;
  const l = c.loc, mine = g.board[l][c.own], foe = g.board[l][1 - c.own];
  if (locOn(g, l, 'orman')) p += 15;
  if (locOn(g, l, 'degirmen') && BY[c.id].cost > 0 && BY[c.id].cost <= 2) p += 20;
  if (c.id === 'horon' && live(g, c)) p += 10 * (mine.filter(x => x.rev).length - 1);
  for (const x of mine) if (x !== c && x.id === 'ozan' && live(g, x)) p += 15;
  for (const x of foe) if (x.id === 'mantar' && live(g, x)) p -= 5;
  return p;
}
export function total(g, l, s) {
  const a = g.board[l][s].filter(c => c.rev), ps = a.map(c => power(g, c)); let t = ps.reduce((x, y) => x + y, 0);
  if (locOn(g, l, 'nebula') && a.length) t += 40;
  if (locOn(g, l, 'yayla') && a.length >= SLOTS) t += 50;
  for (let o = 0; o < 3; o++) if (o !== l) for (const x of g.board[o][s]) if (x.id === 'bulutmim' && live(g, x)) t += 40;
  if (t > 0) for (const x of a) if (x.id === 'yildizejder' && live(g, x)) t = Math.round(t * 1.2 / 5) * 5;
  return t;
}
export function snap(g) { const p = {}; for (const c of all(g)) p[c.u] = power(g, c); return { p, t: [0, 1, 2].map(l => [total(g, l, 0), total(g, l, 1)]), b: g.board.map(l => l.map(a => a.map(c => c.u))) }; }
function E(g, t, o = {}) { if (g.ev) g.ev.push({ t, ...o, s: snap(g) }); }
function draw(g, s, quiet) {
  const S = g.side[s]; if (!S.deck.length || S.hand.length >= HAND) return null;
  const c = S.deck.pop(); c.own = s; S.hand.push(c); if (!quiet) E(g, 'draw', { side: s, c: { ...c } }); return c;
}
function hit(g, src, c, n, pierce) {
  if (!c || !c.rev || c.loc < 0 || !g.board[c.loc][c.own].includes(c)) return;
  const l = c.loc; if (locOn(g, l, 'magara')) n *= 2;
  if (c.id === 'hezarfen' && !c.kac) { c.kac = 1; E(g, 'hit', { from: src && src.u, u: c.u, n: 0, block: 1, kac: 1 }); return; }
  if (c.id === 'porselen') { c.bf += 25; E(g, 'hit', { from: src && src.u, u: c.u, n: 0, gold: 1 }); return; }
  if (c.id === 'dev' || (!pierce && has(g, l, c.own, 'kaya'))) { E(g, 'hit', { from: src && src.u, u: c.u, n: 0, block: 1 }); return; }
  if (!pierce && [0, 1, 2].some(i => has(g, i, c.own, 'mercansov'))) n = Math.max(5, Math.floor(n / 10) * 5);
  c.dm += n; E(g, 'hit', { from: src && src.u, u: c.u, n });
  if (power(g, c) <= 0) kill(g, c);
}
function kill(g, c) {
  const a = g.board[c.loc][c.own], i = a.indexOf(c); if (i < 0) return;
  if (c.id === 'anka') { c.dm = 0; c.bf = Math.max(0, c.bf); E(g, 'rebirth', { u: c.u }); return; }
  if (c.id === 'dev' || c.id === 'porselen') return;
  a.splice(i, 1); E(g, 'kill', { u: c.u }); c.loc = -1; c.rev = false;
}
function buff(g, src, c, n) { if (!c) return; c.bf += n; E(g, 'buff', { from: src && src.u, u: c.u, n, hand: c.loc < 0 ? c.own + 1 : 0 }); }
function buffAll(g, src, a, n) { if (!a.length) return; a.forEach(c => c.bf += n); E(g, 'buffs', { from: src.u, us: a.map(c => c.u), n }); }
function hits(g, src, a, n, pierce) { for (const c of [...a]) hit(g, src, c, n, pierce); }
function move(g, c, to) {
  if (!c || c.fz || c.id === 'dev' || to === c.loc || g.board[to][c.own].length >= SLOTS) return false;
  const a = g.board[c.loc][c.own]; a.splice(a.indexOf(c), 1); g.board[to][c.own].push(c); c.loc = to; E(g, 'move', { u: c.u, to }); return true;
}
function fling(g, c) { if (!c) return; move(g, c, pick(g, [0, 1, 2].filter(l => l !== c.loc && g.board[l][c.own].length < SLOTS)) ?? c.loc); }
function spawn(g, src, id, l, s) { if (g.board[l][s].length >= SLOTS) return; const c = mk(g, id, s); c.rev = true; c.loc = l; g.board[l][s].push(c); E(g, 'spawn', { u: c.u, from: src.u, c: { ...c }, loc: l, side: s }); }
const strong = (g, a) => a.filter(c => c.rev).sort((x, y) => power(g, y) - power(g, x))[0];
const weak = (g, a) => a.filter(c => c.rev && power(g, c) > 0).sort((x, y) => power(g, x) - power(g, y))[0];
const good = (g, a) => a.filter(c => c.rev && power(g, c) > 0);
const FX = {
  dalga: (g, c, F) => hit(g, c, pick(g, good(g, F)), 15),
  yosun: (g, c, F, M) => buffAll(g, c, M, 10),
  yel: (g, c, F) => fling(g, pick(g, good(g, F).filter(x => !x.fz && x.id !== 'dev'))),
  goblin: (g, c) => spawn(g, c, 't_hurda', c.loc, 1 - c.own),
  karokcu: (g, c, F) => hit(g, c, strong(g, F), 25),
  demirci: (g, c) => buff(g, c, [...g.side[c.own].hand].sort((a, b) => BY[b.id].cost - BY[a.id].cost)[0], 25),
  cark: (g, c) => { g.side[1 - c.own].minus += 1; E(g, 'curse', { side: 1 - c.own, from: c.u, m: '−1 enerji' }); },
  dalgic: (g, c) => { const t = g.board[c.loc][1 - c.own].length < SLOTS && pick(g, good(g, all(g, 1 - c.own)).filter(x => x.loc !== c.loc && !x.fz && x.id !== 'dev')); if (t) { move(g, t, c.loc); hit(g, c, t, 20); } },
  gokgezgini: (g, c) => { for (const l of [0, 1, 2]) if (l !== c.loc) hit(g, c, pick(g, good(g, g.board[l][1 - c.own])), 20); },
  cankesis: (g, c) => { const h = g.side[1 - c.own].hand; h.forEach(x => { x.dm += Math.min(10, Math.max(0, base(x) - 5)); }); if (h.length) E(g, 'handhit', { from: c.u, side: 1 - c.own, us: h.map(x => x.u), n: 10 }); },
  elf: (g, c) => { const a = shuffle(g, good(g, all(g, 1 - c.own))); hits(g, c, a.slice(0, 2), 20); },
  kemence: (g, c) => buffAll(g, c, all(g, c.own).filter(x => x !== c), 10),
  tilki: (g, c, F) => { const t = pick(g, good(g, F)); if (t) { const b = t.dm; hit(g, c, t, 25); if (t.dm > b || t.loc < 0) buff(g, c, c, 25); } },
  maresal: (g, c, F) => hit(g, c, strong(g, F), 45, 1),
  gozcu: (g, c, F) => { const t = weak(g, F); if (t && power(g, t) <= 50) { E(g, 'strike', { from: c.u, u: t.u }); kill(g, t); } },
  yildirim: (g, c) => { for (const l of [0, 1, 2]) hit(g, c, pick(g, good(g, g.board[l][1 - c.own])), 15); },
  kuklaci: (g, c, F) => { const t = strong(g, F); if (t) { freeze(g, c, t); hit(g, c, t, 20); } },
  ork: (g, c, F) => hits(g, c, good(g, F), 20, 1),
  tepegoz: (g, c, F, M) => hits(g, c, [...good(g, F), ...good(g, M)], 30),
  korsan: (g, c) => { const d = g.side[1 - c.own].deck, h = g.side[c.own].hand; if (d.length && h.length < HAND) { const x = d.pop(); x.own = c.own; x.bf += 25; h.push(x); E(g, 'draw', { side: c.own, c: { ...x }, steal: 1 }); } },
  anka: (g, c, F) => hits(g, c, good(g, F), 20),
  bilge: (g, c) => { if (g.max < 8) { g.max++; E(g, 'extra', { from: c.u, max: g.max }); } },
  aslan: (g, c, F) => { const t = weak(g, F); if (t) { E(g, 'strike', { from: c.u, u: t.u }); kill(g, t); } },
  tulpar: (g, c) => buffAll(g, c, all(g, c.own).filter(x => x.loc !== c.loc), 15),
  bozkurt: (g, c) => { spawn(g, c, 't_kurt', c.loc, c.own); spawn(g, c, 't_kurt', c.loc, c.own); },
  ejder: (g, c) => hits(g, c, good(g, all(g, 1 - c.own)), 15),
  geyik: (g, c) => { const a = all(g, c.own); a.forEach(x => x.dm = 0); buffAll(g, c, a, 5); },
  balina: (g, c) => buff(g, c, c, 30),
  nebula: (g, c, F) => hits(g, c, good(g, F), 30),
  dalga2: (g, c) => buff(g, c, pick(g, g.side[c.own].hand), 20),
  fener: (g, c) => { const x = pick(g, g.side[1 - c.own].hand); if (x) { x.dm += Math.min(15, Math.max(0, base(x) - 5)); E(g, 'handhit', { from: c.u, side: 1 - c.own, us: [x.u], n: 15 }); } },
  postaci: (g, c) => draw(g, c.own),
  cay: (g, c) => buff(g, c, pick(g, all(g, c.own).filter(x => x !== c)), 15),
  canci: (g, c, F) => hits(g, c, good(g, F), 10),
  buzavci: (g, c, F) => { const t = pick(g, good(g, F)); if (t) { freeze(g, c, t); hit(g, c, t, 10); } },
  kum: (g, c) => lock(g, c),
  pilot: (g, c, F) => { const t = strong(g, F.filter(x => !x.fz && x.id !== 'dev')); if (t) { fling(g, t); hit(g, c, t, 20); } },
  simya: (g, c, F) => hits(g, c, good(g, F), 20),
  sahin: (g, c) => { if (g.board[c.loc][c.own].length === 1) buff(g, c, c, 50); },
  murekkep: (g, c, F) => hit(g, c, strong(g, F), 30, 1),
  atesbocegi: (g, c) => { for (const l of [0, 1, 2]) if (l !== c.loc) spawn(g, c, 't_bocek', l, c.own); },
  gezgin: (g, c) => hit(g, c, pick(g, good(g, all(g, 1 - c.own))), 50),
  kedi: (g, c) => { if (g.board[c.loc][1 - c.own].some(x => x.pt === g.turn)) buff(g, c, c, 60); },
  maske: (g, c, F) => { const n = F.filter(x => x.rev).length; if (n) buff(g, c, c, 15 * n); },
  kaptan: (g, c) => { g.side[1 - c.own].costUp = g.turn + 1; E(g, 'curse', { side: 1 - c.own, from: c.u, m: 'Kartlar +1 bedel' }); },
  kahin: (g, c, F, M) => { const id = g.last[1 - c.own]; buff(g, c, c, 15); if (id && id !== 'kahin' && FX[id]) { E(g, 'copy', { from: c.u, id }); FX[id](g, c, F, M); } },
  yanardag: (g, c) => hits(g, c, good(g, all(g, 1 - c.own)), 10),
  mimar: (g, c) => { g.side[1 - c.own].one = g.turn + 1; E(g, 'curse', { side: 1 - c.own, from: c.u, m: 'Gelecek tur en fazla 1 kart' }); buff(g, c, c, 25); },
  ay: (g, c, F) => { const t = strong(g, F); if (t) freeze(g, c, t); buffAll(g, c, all(g, c.own).filter(x => x !== c), 10); },
  sultan: (g, c, F, M) => { const t = strong(g, F.filter(x => x.rev && power(g, x) <= 40 && power(g, x) > 0)); if (t && g.board[c.loc][c.own].length < SLOTS) { const a = g.board[c.loc][t.own]; a.splice(a.indexOf(t), 1); t.own = c.own; g.board[c.loc][c.own].push(t); E(g, 'steal', { from: c.u, u: t.u, side: c.own }); } },
  kutup: (g, c, F, M) => { buffAll(g, c, M, 15); lock(g, c); },
  agac: (g, c) => buffAll(g, c, all(g, c.own).filter(x => x !== c), 20),
  boksor: (g, c, F) => { const t = strong(g, F); hit(g, c, t, 20); hit(g, c, t, 15); },
  kemal: (g, c, F) => { hit(g, c, strong(g, F), 10); g.side[1 - c.own].minus += 1; E(g, 'curse', { side: 1 - c.own, from: c.u, m: '−1 enerji' }); },
  ergun: (g, c, F) => { const t = strong(g, F); if (t && power(g, t) > 0) hit(g, c, t, Math.min(50, Math.ceil(power(g, t) / 10) * 5), 1); },
  hezarfen: (g, c, F) => hit(g, c, strong(g, F), 35, 1),
  tomris: (g, c, F) => { buffAll(g, c, all(g, c.own).filter(x => x !== c), 10); hits(g, c, good(g, F), 10, 1); },
  gunes: (g, c) => { const a = all(g, 1 - c.own).filter(x => x.bf > 0); a.forEach(x => x.bf = 0); if (a.length) E(g, 'cleanse', { from: c.u, us: a.map(x => x.u) }); buff(g, c, c, 25); a.forEach(x => { if (power(g, x) <= 0) kill(g, x); }); }
};
function freeze(g, src, t) { t.fz = true; E(g, 'freeze', { from: src.u, u: t.u }); }
function lock(g, c) { g.side[1 - c.own].lock[c.loc] = g.turn + 1; E(g, 'lock', { from: c.u, loc: c.loc, side: 1 - c.own }); }
export const costOf = (g, s, c, l) => { let k = BY[c.id].cost; if (g.side[s].costUp === g.turn) k++; if (l != null && l >= 0 && locOn(g, l, 'sokak')) k--; return Math.max(1, k); };
export function locShut(g, s, l) { return g.side[s].lock[l] === g.turn || (locOn(g, l, 'fiyort') && g.turn === 4) || (locOn(g, l, 'atolye') && g.turn >= 4); }
// staged: [{u,l}] — bu tur masaya kapalı konanlar
export function left(g, s, staged) { return g.side[s].energy - staged.reduce((n, p) => n + costOf(g, s, g.side[s].hand.find(c => c.u === p.u), p.l), 0); }
export function canPlay(g, s, u, l, staged) {
  const c = g.side[s].hand.find(x => x.u === u); if (!c || staged.some(p => p.u === u)) return 'yok';
  if (g.side[s].one === g.turn && staged.length >= 1) return 'Bu tur en fazla 1 kart oynayabilirsin';
  if (locShut(g, s, l)) return 'Bu diyar bu tur kapalı';
  if (g.board[l][s].length + staged.filter(p => p.l === l).length >= SLOTS) return 'Bu diyarda yer yok';
  if (costOf(g, s, c, l) > left(g, s, staged)) return 'Enerjin yetmiyor';
  return '';
}
export function startTurn(g) {
  g.turn++;
  for (const S of g.side) { S.energy = Math.max(0, g.turn - S.minus); S.minus = 0; }
  E(g, 'turn', { n: g.turn, max: g.max });
  if (g.turn <= 3) { const L = g.locs[g.turn - 1]; L.rev = true; E(g, 'loc', { loc: g.turn - 1, id: L.id }); if (L.id === 'ada') { draw(g, 0); draw(g, 1); } }
  draw(g, 0); draw(g, 1);
}
export function leader(g) { let w = [0, 0], sum = [0, 0]; for (let l = 0; l < 3; l++) { const a = total(g, l, 0), b = total(g, l, 1); sum[0] += a; sum[1] += b; if (a > b) w[0]++; if (b > a) w[1]++; } return w[0] !== w[1] ? (w[0] > w[1] ? 0 : 1) : sum[0] === sum[1] ? -1 : sum[0] > sum[1] ? 0 : 1; }
export function endTurn(g, plays0, plays1) {
  const P = [plays0, plays1], ld = leader(g); g.first = ld < 0 ? (rnd(g) < .5 ? 0 : 1) : ld;
  const q = [[], []];
  for (const s of [0, 1]) for (const p of P[s]) {
    const h = g.side[s].hand, i = h.findIndex(c => c.u === p.u); if (i < 0) continue;
    const c = h.splice(i, 1)[0]; c.loc = p.l; c.pt = g.turn; g.board[p.l][s].push(c); q[s].push(c);
  }
  E(g, 'place', { a: q.map(a => a.map(c => ({ ...c }))), first: g.first });
  for (const s of [g.first, 1 - g.first]) for (const c of q[s]) {
    if (c.loc < 0) continue; c.rev = true; E(g, 'reveal', { u: c.u, c: { ...c } });
    const f = FX[c.id];
    if (f) { let n = 1; if (has(g, c.loc, s, 'yanki', c)) n++; if (locOn(g, c.loc, 'saat')) n++;
      for (let i = 0; i < n && c.loc >= 0 && c.rev; i++) { const L = c.loc; E(g, 'abil', { u: c.u, again: i }); f(g, c, g.board[L][1 - s], g.board[L][s].filter(x => x !== c && x.rev)); } }
    g.last[s] = c.id;
    if (power(g, c) <= 0 && c.loc >= 0 && !BY[c.id].token) kill(g, c);
  }
  // tur sonu
  for (const s of [g.first, 1 - g.first]) for (const c of all(g, s)) {
    if (!c.rev || c.loc < 0 || c.fz) continue; const F = g.board[c.loc][1 - s];
    if (c.id === 'penguen') { const to = [c.loc + 1, c.loc - 1].filter(l => l >= 0 && l < 3 && g.board[l][s].length < SLOTS); E(g, 'abil', { u: c.u }); c.bf += 10; if (to.length) move(g, c, to[0]); E(g, 'buff', { from: c.u, u: c.u, n: 10 }); }
    else if (c.id === 'dev') buff(g, c, c, 10);
    else if (c.id === 'cam') { const t = pick(g, good(g, F)); if (t) { E(g, 'abil', { u: c.u }); hit(g, c, t, 10); } }
    else if (c.id === 'sahmeran') { const a = good(g, F); if (a.length) { E(g, 'abil', { u: c.u }); hits(g, c, a, 15); } }
    else if (c.id === 'kahraman') { const d = [0, 1, 2].filter(l => l === c.loc || g.board[l][s].length < SLOTS).map(l => [total(g, l, s) - total(g, l, 1 - s) - (l === c.loc ? power(g, c) : 0), l]).sort((a, b) => a[0] - b[0]); if (d[0][1] !== c.loc) { E(g, 'abil', { u: c.u }); move(g, c, d[0][1]); buff(g, c, c, 20); } }
  }
  for (let l = 0; l < 3; l++) if (locOn(g, l, 'volkan')) { const a = good(g, [...g.board[l][0], ...g.board[l][1]]); if (a.length) { E(g, 'locfx', { loc: l }); hits(g, null, a, 10); } }
  if (g.turn >= g.max) { g.over = true; g.win = leader(g); E(g, 'end', { win: g.win }); }
}
export function wins(g) { return [0, 1, 2].map(l => Math.sign(total(g, l, 0) - total(g, l, 1))); }

// ───────── yapay zekâ: yalnız kendi elini ve masayı görür
function score(g, s) {
  let v = 0, sum = 0; const late = g.turn / g.max;
  const p = [];
  for (let l = 0; l < 3; l++) { const d = total(g, l, s) - total(g, l, 1 - s); sum += d; p.push(1 / (1 + Math.exp(-d / (95 - 70 * late)))); }
  v = p[0] * p[1] + p[0] * p[2] + p[1] * p[2] - 2 * p[0] * p[1] * p[2]; // en az iki diyarı alma olasılığı
  const S = g.side[s], O = g.side[1 - s];
  return v * 100 + sum * .02 * (1.3 - late) + S.hand.length * (g.over ? 0 : .5) - (g.over ? 0 : O.minus * -2) + (O.one > g.turn ? 3 : 0) + (O.costUp > g.turn ? 2 : 0) + (g.over ? 0 : S.hand.reduce((n, c) => n + c.bf - c.dm, 0) * .04 - O.hand.reduce((n, c) => n + c.bf - c.dm, 0) * .04);
}
function trial(g0, s, plays, guess) { const g = cloneState(g0); g.seed = (Math.random() * 2 ** 31) | 0;
  if (guess) { // rakibin olası hamlesi: eli bilinmez, enerjisine uygun rastgele bir kart varsayılır
    const o = 1 - s, e = g.side[o].energy, L = [0, 1, 2].filter(l => g.board[l][o].length < SLOTS && !locShut(g, o, l)), k = CARDS.filter(c => c.cost <= e && c.cost >= e - 2);
    if (L.length && k.length) { const c = mk(g, k[Math.random() * k.length | 0].id, o); g.side[o].hand.push(c); const q = [{ u: c.u, l: L[Math.random() * L.length | 0] }]; endTurn(g, s ? q : plays, s ? plays : q); return g; }
  } endTurn(g, s ? [] : plays, s ? plays : []); return g; }
export function think(g, s, level = 1) {
  const out = [[]], hand = [...g.side[s].hand].sort((a, b) => BY[b.id].cost - BY[a.id].cost), cap = [90, 260, 420][level];
  const rec = (i, st) => { if (out.length > 1500) return; for (let k = i; k < hand.length; k++) for (const l of [0, 1, 2]) if (!canPlay(g, s, hand[k].u, l, st)) { const n = [...st, { u: hand[k].u, l }]; out.push(n); rec(k + 1, n); } };
  rec(0, []);
  let list = out; if (list.length > cap) { const E0 = g.side[s].energy; list = list.map(p => [left(g, s, p) + Math.random() * 1.6 * (E0 > 3 ? 1.4 : 1), p]).sort((a, b) => a[0] - b[0]).slice(0, cap).map(x => x[1]); }
  let r = list.map(p => { p = [...p].sort(() => Math.random() - .5); return [score(trial(g, s, p), s) - left(g, s, p) * (g.turn < g.max ? .6 : 0) + (level === 0 ? Math.random() * 16 : Math.random() * .8), p]; }).sort((a, b) => b[0] - a[0]);
  if (level === 2) r = r.slice(0, 14).map(([v, p]) => { let t = 0; for (let i = 0; i < 12; i++) t += score(trial(g, s, p, 1), s); return [t / 12, p]; }).sort((a, b) => b[0] - a[0]);
  return { plays: r[0][1], value: r[0][0], top: r.slice(0, 16).map(x => x[1]) };
}
export function makeDeck(rand, lead, pool = CARDS) {
  const el = BY[lead].el, want = [2, 3, 2, 2, 2, 1], d = [lead]; want[BY[lead].cost - 1]--;
  const w = c => (c.el === el ? 2.2 : 1) * rand();
  want.forEach((n, i) => { pool.filter(c => c.cost === i + 1 && c.id !== lead).map(c => [w(c), c.id]).sort((a, b) => b[0] - a[0]).slice(0, n).forEach(x => d.push(x[1])); });
  return d.slice(0, 12);
}
// s tarafının şu anki masaya göre kazanma olasılığı (bahis kararları için)
export function chance(g, s) { const late = g.turn / g.max, p = [0, 1, 2].map(l => 1 / (1 + Math.exp(-(total(g, l, s) - total(g, l, 1 - s)) / (95 - 70 * late)))); return p[0] * p[1] + p[0] * p[2] + p[1] * p[2] - 2 * p[0] * p[1] * p[2]; }
