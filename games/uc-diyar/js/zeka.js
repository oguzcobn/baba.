// Zor seviye: en iyi adayları savaşın sonuna kadar yüzlerce kez hayalinde oynar.
// Hile yok: rakibin eli ve iki destenin sırası bilinmez, her denemede rastgele varsayılır.
import { CARDS, BY } from './cards.js';
import { cloneState, startTurn, endTurn, think, canPlay, leader, total } from './engine.js';
const R = Math.random, IDS = CARDS.map(c => c.id);
// çabuk hamle: pahalıdan ucuza, çekişmeli diyara öncelik
function cabuk(g, s) { const st = [], h = [...g.side[s].hand].sort((a, b) => BY[b.id].cost - BY[a.id].cost + (R() - .5) * 2.4), d = [0, 1, 2].map(l => total(g, l, s) - total(g, l, 1 - s)); for (const c of h) { let b = -1, v = -1e9; for (let l = 0; l < 3; l++) { if (canPlay(g, s, c.u, l, st)) continue; const q = -Math.abs(d[l] + 35) / 60 + R() * 1.3; if (q > v) { v = q; b = l; } } if (b >= 0) { st.push({ u: c.u, l: b }); d[b] += BY[c.id].pw; } } return st; }
function varsay(g0, s) { const g = cloneState(g0), o = g.side[1 - s], d = g.side[s].deck; g.seed = (R() * 2 ** 31) | 0; for (const a of [o.hand, o.deck]) for (const c of a) c.id = IDS[R() * IDS.length | 0]; for (let i = d.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[d[i], d[j]] = [d[j], d[i]]; } return g; }
function sonuna(g, s, ilk) { for (let k = 0; k < 9; k++) { const a = k ? cabuk(g, s) : ilk, b = cabuk(g, 1 - s); endTurn(g, s ? b : a, s ? a : b); if (g.over) break; startTurn(g); } const w = leader(g); return w === s ? 1 : w < 0 ? .5 : 0; }
// parça parça çalışır: adim(ms) çağrıldıkça derinleşir, istenen anda en iyi hamle alınır
export class Zeka {
  constructor(g, s) { this.g = g; this.s = s; const t = think(g, s, 1).top; if (!t.some(p => !p.length)) t.push([]); this.a = t.map((p, i) => ({ p, n: 2, w: 1.25 - i * .03 })); this.n = this.a.length * 2; }
  bir() { let b = null, v = -1; const L = Math.log(this.n); for (const a of this.a) { const q = a.w / a.n + .55 * Math.sqrt(L / a.n); if (q > v) { v = q; b = a; } } b.w += sonuna(varsay(this.g, this.s), this.s, b.p); b.n++; this.n++; }
  adim(ms) { const t = performance.now(); let k = 0; do for (let i = 0; i < 4; i++) this.bir(); while (++k < 30 && performance.now() - t < ms); }
  get iyi() { return this.a.reduce((x, y) => y.n > x.n ? y : x); }
  get plays() { return this.iyi.p; }
  get sans() { return this.iyi.w / this.iyi.n; }
}
