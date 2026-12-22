// GENESIS · Aşama 30 — Yol planlama, kapanan yol ve takılmadan kurtulma (kural tabanlı; ışınlama yok)
// GridPlanner: yürünebilir alan ızgarası (0,25 m), engeller gövde yarıçapı kadar şişirilir, kapılar (gate) kapalıyken yolu keser.
// Navigator: rotayı yalnız ara hedef (waypoint) vererek izler; ilerleme yoksa geri çekilip yeniden planlar; çözüm yoksa durur ve nedenini söyler.

const SQ2 = Math.SQRT2;
export class GridPlanner {
  // areas (Aşama 37): yürünebilir dikdörtgenler [{minX,maxX,minZ,maxZ}]; verilmezse ±bound kare bahçe
  constructor({ obstacles = [], gates = [], bound = 13.2, cell = 0.25, inflate = 0.3, areas = null } = {}) {
    Object.assign(this, { obstacles, gates, bound, cell, inflate, areas });
    this.temp = []; this.clock = 0;   // takılma noktalarından öğrenilen geçici engeller (60 sn)
    this.ox = 0; this.oz = 0;
    if (areas?.length) {
      const x0 = Math.min(...areas.map((a) => a.minX)), x1 = Math.max(...areas.map((a) => a.maxX)), z0 = Math.min(...areas.map((a) => a.minZ)), z1 = Math.max(...areas.map((a) => a.maxZ));
      this.ox = (x0 + x1) / 2; this.oz = (z0 + z1) / 2; this.bound = Math.max(x1 - x0, z1 - z0) / 2;
    }
    this.n = Math.floor((2 * this.bound) / cell) + 1;
  }
  toCell(v, o = 0) { return Math.max(0, Math.min(this.n - 1, Math.round((v - o + this.bound) / this.cell))); }
  toWorld(i, o = 0) { return -this.bound + i * this.cell + o; }
  cx(v) { return this.toCell(v, this.ox); } cz(v) { return this.toCell(v, this.oz); }
  wx(i) { return this.toWorld(i, this.ox); } wz(j) { return this.toWorld(j, this.oz); }
  inAreas(x, z) { return this.areas ? this.areas.some((a) => x >= a.minX && x <= a.maxX && z >= a.minZ && z <= a.maxZ) : Math.abs(x) <= this.bound && Math.abs(z) <= this.bound; }
  inGate(g, x, z) { const b = g.box; return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ; }
  /** Bir nokta yürünebilir mi? Açık kapı kutusu, engelin içini de olsa geçilebilir kılar (kapı eşiği). */
  blocked(x, z, gateOverride = null) {
    if (!this.inAreas(x, z)) return true;
    for (const g of this.gates) {
      if (!this.inGate(g, x, z)) continue;
      const open = gateOverride === 'open' ? true : g.open();
      return !open;
    }
    const r = this.inflate;
    for (const t of this.temp) if (t.until > this.clock && Math.hypot(x - t.x, z - t.z) < t.r) return true;
    for (const ob of this.obstacles) {
      if (ob.type === 'box') { if (x > ob.minX - r && x < ob.maxX + r && z > ob.minZ - r && z < ob.maxZ + r) return true; }
      else if (Math.hypot(x - ob.x, z - ob.z) < ob.r + r) return true;
    }
    return false;
  }
  markBlocked(x, z, r = 0.45, life = 60) { this.temp = this.temp.filter((t) => t.until > this.clock).slice(-11); this.temp.push({ x, z, r, until: this.clock + life }); }
  signature() { return this.gates.map((g) => (g.open() ? 1 : 0)).join(''); }
  /** Hedef engelin içindeyse en yakın yürünebilir noktaya (en çok `snap` m) kaydırır. */
  snapGoal(to, snap, gateOverride) {
    if (!this.blocked(to.x, to.z, gateOverride)) return to;
    let best = null, bd = Infinity;
    for (let dx = -snap; dx <= snap + 1e-9; dx += this.cell) for (let dz = -snap; dz <= snap + 1e-9; dz += this.cell) {
      const d = Math.hypot(dx, dz); if (d > snap || d >= bd) continue;
      const x = to.x + dx, z = to.z + dz; if (!this.blocked(x, z, gateOverride)) { bd = d; best = { x, z }; }
    }
    return best;
  }
  /** Izgara hücresine yuvarlanınca engele düşen noktayı en yakın boş hücre merkezine taşır (snap kenarında olur). */
  _cellFree(pt, gateOverride) {
    const i0 = this.cx(pt.x), j0 = this.cz(pt.z); let best = null, bd = Infinity;
    for (let di = -3; di <= 3; di++) for (let dj = -3; dj <= 3; dj++) {
      const x = this.wx(i0 + di), z = this.wz(j0 + dj); if (this.blocked(x, z, gateOverride)) continue;
      const d = Math.hypot(x - pt.x, z - pt.z); if (d < bd) { bd = d; best = { x, z }; }
    }
    return best;
  }
  _astar(from, to, gateOverride) {
    if (this.blocked(this.wx(this.cx(to.x)), this.wz(this.cz(to.z)), gateOverride)) to = this._cellFree(to, gateOverride) || to;
    if (this.blocked(this.wx(this.cx(from.x)), this.wz(this.cz(from.z)), gateOverride)) from = this._cellFree(from, gateOverride) || from;
    const n = this.n, S = this.cx(from.x) * n + this.cz(from.z), G = this.cx(to.x) * n + this.cz(to.z);
    const free = (i, j) => i >= 0 && j >= 0 && i < n && j < n && !this.blocked(this.wx(i), this.wz(j), gateOverride);
    const g = new Float64Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), closed = new Uint8Array(n * n);
    const heap = [], push = (k, f) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    const gi = (G / n) | 0, gj = G % n, h = (k) => { const i = (k / n) | 0, j = k % n, dx = Math.abs(i - gi), dz = Math.abs(j - gj); return (Math.max(dx, dz) + (SQ2 - 1) * Math.min(dx, dz)); };
    g[S] = 0; push(S, h(S));
    let steps = 0;
    while (heap.length) {
      const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (k === G) break; if (++steps > n * n) break;
      const i = (k / n) | 0, j = k % n;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di, b = j + dj; if (!free(a, b)) continue;
        if (di && dj && (!free(i + di, j) || !free(i, j + dj))) continue;      // köşe kesme yok
        const nk = a * n + b, cost = g[k] + (di && dj ? SQ2 : 1);
        if (cost < g[nk]) { g[nk] = cost; prev[nk] = k; push(nk, cost + h(nk)); }
      }
    }
    if (!closed[G]) return null;
    const cells = []; for (let k = G; k !== -1; k = prev[k]) cells.push(k); cells.reverse();
    return cells.map((k) => ({ x: this.wx((k / n) | 0), z: this.wz(k % n) }));
  }
  lineFree(a, b, gateOverride) {
    const L = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.max(1, Math.ceil(L / 0.08));
    for (let s = 1; s < steps; s++) { const t = s / steps; if (this.blocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, gateOverride)) return false; }
    return true;
  }
  smooth(path, gateOverride) {
    if (path.length < 3) return path;
    const out = [path[0]]; let i = 0;
    while (i < path.length - 1) { let j = path.length - 1; while (j > i + 1 && !this.lineFree(path[i], path[j], gateOverride)) j--; out.push(path[j]); i = j; }
    return out;
  }
  /** Rota: {ok, path, length, goal} ya da {ok:false, reason}. */
  plan(from, to, { snap = 1.5 } = {}) {
    let start = from;
    if (this.blocked(from.x, from.z)) start = this.snapGoal(from, 1.0) || from;          // engel kenarına sıkışmış başlangıç
    const goal = this.snapGoal(to, snap);
    if (!goal) {
      const withOpen = this.snapGoal(to, snap, 'open');
      const gate = this.gates.find((g) => !g.open() && withOpen && this.inGate(g, withOpen.x, withOpen.z));
      return { ok: false, reason: gate ? `${gate.name} kapalı; hedef kapının arkasında.` : 'Hedef yürünebilir alanın dışında.' };
    }
    let cells = this._astar(start, goal);
    if (!cells) {
      const closed = this.gates.filter((g) => !g.open());
      if (closed.length && this._astar(start, goal, 'open')) return { ok: false, reason: `${closed.map((g) => g.name).join(', ')} kapalı; başka yürünebilir yol yok.` };
      return { ok: false, reason: 'Hedefe giden yürünebilir bir yol yok.' };
    }
    cells[0] = { x: start.x, z: start.z }; cells[cells.length - 1] = goal;
    const path = this.smooth(cells);
    let length = 0; for (let k = 1; k < path.length; k++) length += Math.hypot(path[k].x - path[k - 1].x, path[k].z - path[k - 1].z);
    return { ok: true, path, length, goal };
  }
}

/**
 * Navigator: agent = { pos():{x,z}, setWaypoint({x,z}|null) }. Yalnız ara hedef verir; konumu hiç değiştirmez.
 * target(): hedef noktası (hareketli olabilir, örn. diğer karakter). arrive: varış yarıçapı (m).
 */
export class Navigator {
  constructor(planner) { this.planner = planner; this.active = null; }
  start(agent, { name, target, arrive = 0.45, snap = 1.5 }) {
    this.stop(null);
    const t = target(), from = agent.pos(), p = this.planner.plan(from, t, { snap });
    if (!p.ok) return { ok: false, text: `${name} hedefine gidemiyorum: ${p.reason}` };
    this.active = { agent, name, target, arrive, snap, path: p.path, idx: 1, length: p.length, t: 0, lastCheck: 0, ref: { ...from }, stuck: 0, recover: 0, sig: this.planner.signature(), lastTarget: { ...t }, replanAt: 2 };
    agent.setWaypoint(p.path[Math.min(1, p.path.length - 1)]);
    return { ok: true, text: `${name} hedefine gidiyorum: rota ${p.length.toFixed(1).replace('.', ',')} m, ${p.path.length > 2 ? (p.path.length - 2) + ' dönüş noktası' : 'düz yol'}.`, plan: p };
  }
  stop(reason) {
    const A = this.active; this.active = null;
    if (A) A.agent.setWaypoint(null);
    return A && reason ? { type: 'stopped', text: `Durdum: ${reason}` } : null;
  }
  _replan(A, why) {
    const p = this.planner.plan(A.agent.pos(), A.target(), { snap: A.snap });
    if (!p.ok) { this.active = null; A.agent.setWaypoint(null); return { type: 'unreachable', text: `Durdum. ${A.name} hedefine ulaşamıyorum: ${p.reason}` }; }
    A.path = p.path; A.idx = 1; A.length = p.length; A.sig = this.planner.signature(); A.lastTarget = { ...A.target() };
    A.agent.setWaypoint(p.path[Math.min(1, p.path.length - 1)]);
    return why ? { type: 'replan', text: why } : null;
  }
  tick(dt) {
    const A = this.active; if (!A) return null;
    A.t += dt; this.planner.clock += dt; const pos = A.agent.pos(), tgt = A.target();
    if (Math.hypot(pos.x - tgt.x, pos.z - tgt.z) <= A.arrive || (A.idx >= A.path.length - 1 && Math.hypot(pos.x - A.path[A.path.length - 1].x, pos.z - A.path[A.path.length - 1].z) < 0.3)) {
      this.active = null; A.agent.setWaypoint(null); return { type: 'arrived', text: `${A.name} hedefine vardım.` };
    }
    if (A.recover > 0) { A.recover -= dt; if (A.recover <= 0) return this._replan(A, null); return null; }
    // Yol kapandı mı (kapı durumu değişti) ya da hareketli hedef 0,8 m'den fazla kaydı mı?
    if (this.planner.signature() !== A.sig) return this._replan(A, 'Yol durumu değişti; yeniden planladım.');
    if ((A.replanAt -= dt) <= 0) { A.replanAt = 2; if (Math.hypot(tgt.x - A.lastTarget.x, tgt.z - A.lastTarget.z) > 0.8) return this._replan(A, null); }
    // Ara hedef ilerletme
    const w = A.path[A.idx];
    if (w && Math.hypot(pos.x - w.x, pos.z - w.z) < 0.35 && A.idx < A.path.length - 1) { A.idx++; A.agent.setWaypoint(A.path[A.idx]); }
    // Takılma: 3 sn'de 0,12 m'den az ilerleme → geri çekil ve yeniden planla; 3 denemeden sonra dur
    if (A.t - A.lastCheck >= 3) {
      const moved = Math.hypot(pos.x - A.ref.x, pos.z - A.ref.z);
      A.lastCheck = A.t; A.ref = { ...pos };
      if (moved < 0.12) {
        if (++A.stuck > 3) { this.active = null; A.agent.setWaypoint(null); return { type: 'stuck', text: `Durdum. ${A.name} yolunda takıldım; üç kurtulma denemesi işe yaramadı. Yolu bir nesne kapatıyor olabilir.` }; }
        const nx = A.path[A.idx] || tgt, dx = pos.x - nx.x, dz = pos.z - nx.z, L = Math.hypot(dx, dz) || 1;
        this.planner.markBlocked(pos.x - 0.55 * dx / L, pos.z - 0.55 * dz / L);   // önümdeki görünmeyen engeli hatırla
        const ang = (A.stuck % 2 ? 1 : -1) * 0.8;
        const bx = pos.x + 0.7 * (dx / L * Math.cos(ang) - dz / L * Math.sin(ang)), bz = pos.z + 0.7 * (dx / L * Math.sin(ang) + dz / L * Math.cos(ang));
        A.agent.setWaypoint(this.planner.blocked(bx, bz) ? { x: pos.x + 0.5 * dx / L, z: pos.z + 0.5 * dz / L } : { x: bx, z: bz });
        A.recover = 1.2;
        return { type: 'recover', text: `Takıldım; geri çekilip başka yol deniyorum (${A.stuck}/3).` };
      }
    }
    return null;
  }
}

/** Türkçe "X'e git" komutlarını çözümler. Hedef adları uzundan kısaya denenir; ek: a/e/ya/ye/na/ne (kesme işaretli ya da değil). */
export function parseGo(q, names) {
  const m = q.match(/^(.+?) git$/); if (!m) return null;
  const s = m[1].replace(/[’`]/g, "'");
  const person = s.match(/^(ulaş|gen-01)'?(ın|in|un|ün|nin|nın)? yanına$/);
  if (person) return { person: person[1] };
  for (const n of [...names].sort((a, b) => b.length - a.length)) {
    if (!s.startsWith(n)) continue;
    const rest = s.slice(n.length);
    if (/^'?(y?[ae]|n[ae]|[ae])?$/.test(rest)) return { place: n };
  }
  return { unknown: s };
}

/** Gidilebilir yerler (Context26 yer işaretleriyle aynı koordinatlar). snap: hedef bir nesnenin içindeyse ne kadar yakına gidilir. */
export const PLACES = [
  { name: 'şarj istasyonu', x: -7.2, z: 5.4, snap: 1.0 }, { name: 'şarj', x: -7.2, z: 5.4, snap: 1.0 },
  { name: 'deney hattının başı', x: -4.5, z: 0, snap: 1.0 }, { name: 'saksı halkası', x: 2.5, z: -7.8, snap: 3.2 },
  { name: 'havuz', x: 8.5, z: -8.2, snap: 3.6 }, { name: 'bank', x: 5.6, z: -4.6, snap: 1.6 },
  { name: 'laboratuvar', x: -9.0, z: -4.6, snap: 0.3 }, { name: 'laboratuvar kapısı', x: -9.0, z: -4.6, snap: 0.3 },
];
/** Bahçenin laboratuvar kapısı: kapı eşiği kutusu; açık mı bilgisini canlı okur. */
export function labGate(garden) {
  return { name: 'Laboratuvar kapısı', box: { minX: -9.4, maxX: -7.4, minZ: -5.4, maxZ: -3.8 }, open: () => !!garden.doorOpen };
}
