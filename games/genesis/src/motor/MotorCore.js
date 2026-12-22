/**
 * GENESIS-07 · MOTOR ÖĞRENME ÇEKİRDEĞİ (saf JavaScript, three.js bağımlılığı yok)
 *
 * Bu dosya hem Web Worker içinde (hızlandırılmış başsız eğitim) hem ana iş parçacığında
 * (canlı 3B test, sinir ağı görselleştirme) aynen kullanılır.
 *
 * DÜRÜSTLÜK NOTLARI
 * - Öğrenilen şey NAVİGASYON politikasıdır: gövde hızı, yanal hız, dönüş ve çömelme komutları.
 *   Eklem düzeyinde fizik / denge kontrolü YOKTUR; bacak hareketi prosedürel animasyondur.
 * - Eğitim, GEN-01'in mevcut kinematik hareket modelinin (ProceduralMotorController ile aynı
 *   hız yumuşatma, hız sınırı, dönüş hızı ve ResearchGarden.resolveWalkablePosition engel çözümü)
 *   2B kopyasında yapılır. Canlı test gerçek 3B sahnede Rapier ışınlarıyla yapılır.
 * - Politika yalnızca gövde sensörlerini görür (yönelim, hız, hedef yönü/mesafesi işaret sensörü,
 *   9 lidar ışını, ayak teması, enerji, çarpışma geçmişi, önceki eylem). Harita, engel konumları,
 *   yol ya da doğru eylem hiçbir zaman verilmez.
 */

export const MOTOR_VERSION = 1;
export const OBS_DIM = 27;
export const ACT_DIM = 4;
export const RAY_ANGLES = [-1.05, -0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78, 1.05]; // SensorSuite ile aynı
export const RAY_MAX = 8;
export const BODY = { MAX_SPEED: 2.05, LAT_FRAC: 0.6, TURN: 2.4, VEL_LERP: 8.5, BOUND: 13.2, WALL: 14.575, CTRL_DT: 0.1, SUB: 6 };
export const LEVELS = [
  null,
  { id: 1, name: 'Yakındaki hedefe ulaş', layout: 'open', steps: 80, radius: 0.5, pass: 0.9 },
  { id: 2, name: 'Farklı yönlerdeki hedefler', layout: 'open', steps: 120, radius: 0.5, pass: 0.85 },
  { id: 3, name: 'Engellerin etrafından dolaş', layout: 'random', steps: 200, radius: 0.5, pass: 0.75 },
  { id: 4, name: 'Turuncu topa yaklaş', layout: 'garden', steps: 220, radius: 0.7, pass: 0.8 },
  { id: 5, name: 'Şarj istasyonunu bul', layout: 'garden', steps: 260, radius: 1.0, pass: 0.8 },
  { id: 6, name: 'Tanımadığı düzenlerde gezin', layout: 'maze', steps: 260, radius: 0.5, pass: 0.65 },
  { id: 7, name: 'Bahçeyi bağımsız keşfet', layout: 'garden', steps: 300, radius: 0, pass: 0.7 },
];
export const EXPLORE_CELLS_GOAL = 28; // Seviye 7 başarı ölçütü: 30 sn'de ≥28 yeni 1 m² hücre ve ≤12 çarpışma adımı
export const EXPLORE_COLL_MAX = 12;

/* ===================== Tekrarlanabilir RNG ===================== */
export class RNG {
  constructor(s) { this.s = (s | 0) || 1; }
  next() { let a = this.s = (this.s + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  gauss() { const u = this.next() || 1e-12, v = this.next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
}

/* ===================== Sinir ağı: yoğun katmanlar, tanh, geri yayılım, Adam ===================== */
export class Net {
  constructor(sizes, rng, outGain = 1) {
    this.sizes = sizes; this.W = []; this.b = [];
    for (let l = 0; l < sizes.length - 1; l++) {
      const n = sizes[l], m = sizes[l + 1], W = new Float64Array(n * m), g = (l === sizes.length - 2 ? outGain : 1) * Math.sqrt(1 / n);
      if (rng) for (let k = 0; k < W.length; k++) W[k] = rng.gauss() * g;
      this.W.push(W); this.b.push(new Float64Array(m));
    }
  }
  forward(x) {
    const acts = [x instanceof Float64Array ? x : Float64Array.from(x)], L = this.W.length;
    for (let l = 0; l < L; l++) {
      const n = this.sizes[l], m = this.sizes[l + 1], a = acts[l], W = this.W[l], b = this.b[l], o = new Float64Array(m);
      for (let j = 0; j < m; j++) { let s = b[j]; const r = j * n; for (let i = 0; i < n; i++) s += W[r + i] * a[i]; o[j] = l < L - 1 ? Math.tanh(s) : s; }
      acts.push(o);
    }
    return acts;
  }
  zeroGrads() { return { W: this.W.map((w) => new Float64Array(w.length)), b: this.b.map((b) => new Float64Array(b.length)) }; }
  backward(acts, dOut, g) {
    let delta = dOut;
    for (let l = this.W.length - 1; l >= 0; l--) {
      const n = this.sizes[l], m = this.sizes[l + 1], a = acts[l], W = this.W[l], gW = g.W[l], gb = g.b[l];
      for (let j = 0; j < m; j++) { const d = delta[j]; if (d === 0) continue; gb[j] += d; const r = j * n; for (let i = 0; i < n; i++) gW[r + i] += d * a[i]; }
      if (l > 0) { const p = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < m; j++) s += W[j * n + i] * delta[j]; p[i] = s * (1 - a[i] * a[i]); } delta = p; }
    }
  }
  params() { return [...this.W, ...this.b]; }
}

export class Adam {
  constructor(params, lr) { this.lr = lr; this.t = 0; this.m = params.map((p) => new Float64Array(p.length)); this.v = params.map((p) => new Float64Array(p.length)); }
  step(params, grads, scale, clip = 0.5) {
    let n2 = 0; for (const g of grads) for (let k = 0; k < g.length; k++) n2 += g[k] * g[k];
    const nrm = Math.sqrt(n2) * scale, c = scale * (nrm > clip ? clip / nrm : 1);
    this.t++; const b1 = 0.9, b2 = 0.999, bc1 = 1 - b1 ** this.t, bc2 = 1 - b2 ** this.t;
    for (let p = 0; p < params.length; p++) {
      const P = params[p], G = grads[p], M = this.m[p], V = this.v[p];
      for (let k = 0; k < P.length; k++) { const g = G[k] * c; M[k] = b1 * M[k] + (1 - b1) * g; V[k] = b2 * V[k] + (1 - b2) * g * g; P[k] -= this.lr * (M[k] / bc1) / (Math.sqrt(V[k] / bc2) + 1e-8); }
    }
    return nrm;
  }
}

/* ===================== Hafif aktör-eleştirmen (Gauss politika + değer ağı) ===================== */
const LOG2PI = Math.log(2 * Math.PI);
export class ActorCritic {
  constructor(rng) {
    this.pi = new Net([OBS_DIM, 64, 64, ACT_DIM], rng, 0.01);
    this.v = new Net([OBS_DIM, 64, 64, 1], rng, 1);
    this.logStd = new Float64Array(ACT_DIM).fill(-0.5);
    this.optPi = new Adam([...this.pi.params(), this.logStd], 3e-4);
    this.optV = new Adam(this.v.params(), 1e-3);
  }
  value(obs) { const a = this.v.forward(obs); return a[a.length - 1][0]; }
  act(obs, rng, deterministic = false) {
    const acts = this.pi.forward(obs), mu = acts[acts.length - 1], u = new Float64Array(ACT_DIM);
    let logp = 0;
    for (let i = 0; i < ACT_DIM; i++) {
      const std = Math.exp(this.logStd[i]);
      u[i] = deterministic ? mu[i] : mu[i] + std * rng.gauss();
      const z = (u[i] - mu[i]) / std; logp += -0.5 * z * z - this.logStd[i] - 0.5 * LOG2PI;
    }
    return { u, mu, logp, acts };
  }
  /** PPO-clip güncellemesi. batch: {obs[], u[], logp[], adv[], ret[]} */
  update(batch, opt) {
    const { epochs = 6, mb = 256, clip = 0.2, entCoef = 0.002, lrScale = 1, rng } = opt;
    const N = batch.obs.length, idx = Array.from({ length: N }, (_, i) => i);
    this.optPi.lr = 3e-4 * lrScale; this.optV.lr = 1e-3 * lrScale;
    let piLoss = 0, vLoss = 0, kl = 0, clipFrac = 0, count = 0;
    for (let e = 0; e < epochs; e++) {
      for (let i = N - 1; i > 0; i--) { const j = rng.int(i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      for (let s = 0; s < N; s += mb) {
        const end = Math.min(N, s + mb), B = end - s, gPi = this.pi.zeroGrads(), gStd = new Float64Array(ACT_DIM), gV = this.v.zeroGrads();
        for (let k = s; k < end; k++) {
          const t = idx[k], o = batch.obs[t], u = batch.u[t], A = batch.adv[t];
          const acts = this.pi.forward(o), mu = acts[acts.length - 1];
          let lp = 0; const std = new Float64Array(ACT_DIM);
          for (let i = 0; i < ACT_DIM; i++) { std[i] = Math.exp(this.logStd[i]); const z = (u[i] - mu[i]) / std[i]; lp += -0.5 * z * z - this.logStd[i] - 0.5 * LOG2PI; }
          const ratio = Math.exp(Math.max(-20, Math.min(20, lp - batch.logp[t])));
          kl += batch.logp[t] - lp;
          const clipped = (A > 0 && ratio > 1 + clip) || (A < 0 && ratio < 1 - clip);
          if (clipped) clipFrac++;
          piLoss += -Math.min(ratio * A, Math.max(1 - clip, Math.min(1 + clip, ratio)) * A);
          const dlogp = clipped ? 0 : -A * ratio; // d(kayıp)/d(logp)
          const dMu = new Float64Array(ACT_DIM);
          for (let i = 0; i < ACT_DIM; i++) {
            const z = (u[i] - mu[i]) / std[i];
            dMu[i] = dlogp * z / std[i];
            gStd[i] += dlogp * (z * z - 1) - entCoef; // entropi bonusu: -c * d(sum logStd)
          }
          this.pi.backward(acts, dMu, gPi);
          const av = this.v.forward(o), vv = av[av.length - 1][0], dv = vv - batch.ret[t];
          vLoss += dv * dv; this.v.backward(av, [dv], gV);
          count++;
        }
        this.optPi.step([...this.pi.params(), this.logStd], [...gPi.W, ...gPi.b, gStd], 1 / B);
        this.optV.step(this.v.params(), [...gV.W, ...gV.b], 1 / B, 5);
        for (let i = 0; i < ACT_DIM; i++) this.logStd[i] = Math.max(-2.5, Math.min(0.3, this.logStd[i]));
      }
    }
    return { piLoss: piLoss / count, vLoss: vLoss / count, kl: kl / count, clipFrac: clipFrac / count, std: Array.from(this.logStd, Math.exp) };
  }
  /* --- serileştirme (Float64 → base64, birebir geri yükleme) --- */
  toJSON(withOpt = true) {
    const P = (arrs) => arrs.map(f64ToB64);
    const o = { pi: { sizes: this.pi.sizes, W: P(this.pi.W), b: P(this.pi.b) }, v: { sizes: this.v.sizes, W: P(this.v.W), b: P(this.v.b) }, logStd: f64ToB64(this.logStd) };
    if (withOpt) o.opt = { pi: { t: this.optPi.t, m: P(this.optPi.m), v: P(this.optPi.v) }, v: { t: this.optV.t, m: P(this.optV.m), v: P(this.optV.v) } };
    return o;
  }
  static from(o) {
    const ac = new ActorCritic(null);
    const load = (net, src) => {
      if (!src || src.sizes.join() !== net.sizes.join()) throw new Error('Ağ mimarisi uyumsuz');
      net.W = src.W.map((s, i) => checkLen(b64ToF64(s), net.W[i].length)); net.b = src.b.map((s, i) => checkLen(b64ToF64(s), net.b[i].length));
    };
    load(ac.pi, o.pi); load(ac.v, o.v); ac.logStd = checkLen(b64ToF64(o.logStd), ACT_DIM);
    ac.optPi = new Adam([...ac.pi.params(), ac.logStd], 3e-4); ac.optV = new Adam(ac.v.params(), 1e-3);
    if (o.opt) {
      const lo = (opt, src, params) => { opt.t = src.t | 0; opt.m = src.m.map((s, i) => checkLen(b64ToF64(s), params[i].length)); opt.v = src.v.map((s, i) => checkLen(b64ToF64(s), params[i].length)); };
      lo(ac.optPi, o.opt.pi, [...ac.pi.params(), ac.logStd]); lo(ac.optV, o.opt.v, ac.v.params());
    }
    return ac;
  }
  clone() { return ActorCritic.from(JSON.parse(JSON.stringify(this.toJSON(true)))); }
}
function checkLen(a, n) { if (a.length !== n) throw new Error('Ağırlık boyutu uyumsuz'); for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) throw new Error('Geçersiz ağırlık'); return a; }
export function f64ToB64(arr) {
  const u8 = new Uint8Array(Float64Array.from(arr).buffer); let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
export function b64ToF64(str) {
  const s = atob(str), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return new Float64Array(u8.buffer);
}

/* ===================== Ortak geometri: engel çözümü ve 2B ışın ===================== */
/** ResearchGarden.resolveWalkablePosition ile birebir aynı mantık (merkez noktası testi). */
export function resolveWalkable(obstacles, nx, nz, ox, oz) {
  let x = nx, z = nz;
  for (const ob of obstacles) {
    if (ob.type === 'box') {
      if (x > ob.minX && x < ob.maxX && z > ob.minZ && z < ob.maxZ) { if (ox <= ob.minX || ox >= ob.maxX) x = ox; else z = oz; }
    } else {
      const dx = x - ob.x, dz = z - ob.z, d = Math.hypot(dx, dz);
      if (d < ob.r && d > 0.0001) { x = ob.x + (dx / d) * ob.r; z = ob.z + (dz / d) * ob.r; }
    }
  }
  return { x, z };
}
/** Yatay 2B ışın: engel ayak izleri + çevre duvarları. Mesafe (m) döndürür. */
export function castRay2D(obstacles, x, z, dx, dz, max = RAY_MAX) {
  let best = max;
  // çevre duvarları
  if (dx > 1e-9) best = Math.min(best, (BODY.WALL - x) / dx); else if (dx < -1e-9) best = Math.min(best, (-BODY.WALL - x) / dx);
  if (dz > 1e-9) best = Math.min(best, (BODY.WALL - z) / dz); else if (dz < -1e-9) best = Math.min(best, (-BODY.WALL - z) / dz);
  for (const ob of obstacles) {
    if (ob.type === 'box') {
      let t0 = 0, t1 = best;
      for (const [p, d, lo, hi] of [[x, dx, ob.minX, ob.maxX], [z, dz, ob.minZ, ob.maxZ]]) {
        if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { t0 = Infinity; break; } }
        else { let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { t0 = Infinity; break; } }
      }
      if (t0 < best) best = t0;
    } else {
      const ox = x - ob.x, oz = z - ob.z, b = ox * dx + oz * dz, c = ox * ox + oz * oz - ob.r * ob.r, disc = b * b - c;
      if (disc >= 0) { const sq = Math.sqrt(disc); let t = -b - sq; if (t < 0) t = c < 0 ? 0 : -b + sq; if (t >= 0 && t < best) best = t; }
    }
  }
  return Math.max(0, best);
}
export function lidar(obstacles, x, z, yaw) {
  return RAY_ANGLES.map((a) => castRay2D(obstacles, x, z, Math.sin(yaw + a), Math.cos(yaw + a)));
}

/* ===================== Gözlem kodlayıcı (sim ve canlı 3B için ortak) ===================== */
/**
 * s: { yaw, vx, vz, x, z, target:{x,z}|null, explore:bool, rays[9], contactL, contactR, energy(0..100), collNow, collHist, prevA[4] }
 * Not: x,z yalnızca hedef işaret sensörünün göreli yön/mesafe hesabı için kullanılır; ağa mutlak konum verilmez.
 */
export function encodeObs(s) {
  const o = new Float64Array(OBS_DIM), sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
  o[0] = sy; o[1] = cy;
  o[2] = (s.vx * sy + s.vz * cy) / BODY.MAX_SPEED;          // ileri hız
  o[3] = (-s.vx * cy + s.vz * sy) / BODY.MAX_SPEED;         // sağa hız
  if (s.target) {
    const dx = s.target.x - s.x, dz = s.target.z - s.z, f = dx * sy + dz * cy, l = dx * cy - dz * sy, b = Math.atan2(l, f), d = Math.hypot(dx, dz);
    o[4] = Math.sin(b); o[5] = Math.cos(b); o[6] = Math.tanh(d / 6); o[7] = 1;
  }
  for (let i = 0; i < 9; i++) o[8 + i] = Math.min(RAY_MAX, s.rays[i]) / RAY_MAX;
  o[17] = s.contactL ? 1 : 0; o[18] = s.contactR ? 1 : 0;
  o[19] = s.energy / 100; o[20] = s.collNow ? 1 : 0; o[21] = s.collHist;
  for (let i = 0; i < 4; i++) o[22 + i] = s.prevA[i];
  o[26] = s.explore ? 1 : 0;
  return o;
}
/** Ağ çıktısını gövde komutlarına çevirir (sim ve canlı için ortak). */
export function decodeAction(u) {
  const c = (v) => Math.max(-1, Math.min(1, v));
  return { fwd: c(u[0]), lat: c(u[1]), turn: c(u[2]), crouch: Math.max(0, c(u[3])) };
}
/** Gövde komutlarını dünya hızına çevirir: ileri = (sin yaw, cos yaw), sağ = (-cos yaw, sin yaw). */
export function commandToWorld(cmd, yaw) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), k = BODY.MAX_SPEED * (1 - 0.5 * cmd.crouch);
  let vx = (sy * cmd.fwd - cy * cmd.lat * BODY.LAT_FRAC) * k, vz = (cy * cmd.fwd + sy * cmd.lat * BODY.LAT_FRAC) * k;
  const sp = Math.hypot(vx, vz); if (sp > BODY.MAX_SPEED) { vx *= BODY.MAX_SPEED / sp; vz *= BODY.MAX_SPEED / sp; }
  return { vx, vz, turnRate: cmd.turn * BODY.TURN, crouch: cmd.crouch };
}

/* ===================== Bahçe düzeni (ResearchGarden ayak izleri; canlıda gerçek bahçeden okunur) ===================== */
export const DEFAULT_GARDEN = {
  obstacles: [
    { type: 'box', minX: -14.8, maxX: -7.9, minZ: -12.2, maxZ: 0.4 },
    { type: 'circle', x: 2.5, z: -7.8, r: 2.05 },
    { type: 'box', minX: 4.1, maxX: 7.1, minZ: -5.2, maxZ: -4.0 },
    { type: 'circle', x: 8.5, z: -8.2, r: 2.85 },
    ...[[11.2, -11.5, 1.15], [12.4, -5.2, 1.05], [11.8, 2.8, 1.2], [10.5, 10.6, 1.1], [3.5, 11.8, 0.95], [-5.2, 11.4, 1.1], [-11.8, 9.5, 1.05], [4.2, -12.0, 1.15], [-2.5, -11.8, 1.0]].map(([x, z, s]) => ({ type: 'circle', x, z, r: 0.7 * s })),
    { type: 'box', minX: -8.27, maxX: -7.83, minZ: 5.22, maxZ: 5.58 }, // şarj direği
  ],
  charger: { x: -7.2, z: 5.4 },
  balls: [{ x: -4.5, z: 0 }, { x: 1.2, z: 3.6 }, { x: -1.8, z: 5.2 }],
};

function insideAny(obs, x, z, pad) {
  for (const ob of obs) {
    if (ob.type === 'box') { if (x > ob.minX - pad && x < ob.maxX + pad && z > ob.minZ - pad && z < ob.maxZ + pad) return true; }
    else if (Math.hypot(x - ob.x, z - ob.z) < ob.r + pad) return true;
  }
  return Math.abs(x) > BODY.BOUND - 0.3 || Math.abs(z) > BODY.BOUND - 0.3;
}
/** Ortam tarafı erişilebilirlik denetimi (yalnızca görev üretimi için; politikaya verilmez). */
export function reachable(obs, ax, az, bx, bz) {
  const R = 0.5, N = Math.ceil((2 * BODY.BOUND) / R) + 1, cell = (v) => Math.max(0, Math.min(N - 1, Math.round((v + BODY.BOUND) / R)));
  const free = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) free[i * N + j] = insideAny(obs, -BODY.BOUND + i * R, -BODY.BOUND + j * R, 0.2) ? 0 : 1;
  const s = cell(ax) * N + cell(az), g = cell(bx) * N + cell(bz); free[s] = 1; free[g] = 1;
  const seen = new Uint8Array(N * N), q = [s]; seen[s] = 1;
  while (q.length) { const c = q.pop(); if (c === g) return true; const i = (c / N) | 0, j = c % N;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const k = a * N + b; if (free[k] && !seen[k]) { seen[k] = 1; q.push(k); } } }
  return false;
}

/* ===================== 2B Navigasyon Simülasyonu (GEN-01 kinematik beden modeli) ===================== */
export class NavSim {
  constructor(garden = DEFAULT_GARDEN) { this.garden = garden; }

  /** Düzen üret. kind: open | random | maze | garden */
  makeLayout(kind, rng) {
    if (kind === 'garden') return this.garden.obstacles.slice();
    if (kind === 'open') return [];
    const obs = [], n = kind === 'maze' ? 8 + rng.int(6) : 4 + rng.int(5);
    for (let k = 0; k < n; k++) {
      const x = rng.range(-11, 11), z = rng.range(-11, 11);
      if (kind === 'maze' && rng.next() < 0.5) { // ince uzun duvar parçaları
        const len = rng.range(2.5, 6), th = rng.range(0.25, 0.5), horiz = rng.next() < 0.5;
        obs.push(horiz ? { type: 'box', minX: x - len / 2, maxX: x + len / 2, minZ: z - th / 2, maxZ: z + th / 2 } : { type: 'box', minX: x - th / 2, maxX: x + th / 2, minZ: z - len / 2, maxZ: z + len / 2 });
      } else if (rng.next() < 0.5) { const w = rng.range(0.6, 2.4), h = rng.range(0.6, 2.4); obs.push({ type: 'box', minX: x - w / 2, maxX: x + w / 2, minZ: z - h / 2, maxZ: z + h / 2 }); }
      else obs.push({ type: 'circle', x, z, r: rng.range(0.4, 1.3) });
    }
    return obs;
  }
  _freePoint(obs, rng, pad = 0.6) { for (let k = 0; k < 400; k++) { const x = rng.range(-12, 12), z = rng.range(-12, 12); if (!insideAny(obs, x, z, pad)) return { x, z }; } return { x: 0, z: 0 }; }

  /** Bölüm başlat. Görev üretimi ortamın işidir; politika yalnızca gözlemi görür. */
  reset(level, rng) {
    const L = LEVELS[level];
    for (let attempt = 0; attempt < 60; attempt++) {
      let obs = this.makeLayout(L.layout, rng), start, target = null, energy = rng.range(55, 100), explore = false;
      if (level === 1 || level === 2) {
        start = this._freePoint(obs, rng); const yaw0 = rng.range(-Math.PI, Math.PI), d = level === 1 ? rng.range(1.5, 3) : rng.range(2, 6), ang = yaw0 + (level === 1 ? rng.range(-0.8, 0.8) : rng.range(-Math.PI, Math.PI));
        target = { x: start.x + Math.sin(ang) * d, z: start.z + Math.cos(ang) * d }; if (insideAny(obs, target.x, target.z, 0.4)) continue;
        this._init(obs, start, yaw0, target, energy, explore, level); return this.observe();
      }
      if (level === 3 || level === 6) {
        start = this._freePoint(obs, rng); const d = level === 3 ? rng.range(3, 8) : rng.range(4, 10), ang = rng.range(-Math.PI, Math.PI);
        target = { x: start.x + Math.sin(ang) * d, z: start.z + Math.cos(ang) * d };
        if (level === 3 && rng.next() < 0.7) { // yolun ortasına engel
          const mx = (start.x + target.x) / 2, mz = (start.z + target.z) / 2;
          obs.push(rng.next() < 0.5 ? { type: 'circle', x: mx, z: mz, r: rng.range(0.6, 1.3) } : { type: 'box', minX: mx - rng.range(0.4, 1.3), maxX: mx + rng.range(0.4, 1.3), minZ: mz - rng.range(0.4, 1.3), maxZ: mz + rng.range(0.4, 1.3) });
        }
        if (insideAny(obs, target.x, target.z, 0.5) || insideAny(obs, start.x, start.z, 0.6) || !reachable(obs, start.x, start.z, target.x, target.z)) continue;
      } else if (level === 4) {
        start = this._freePoint(obs, rng);
        target = rng.next() < 0.5 ? { ...this.garden.balls[rng.int(this.garden.balls.length)] } : this._freePoint(obs, rng, 0.5);
        const d = Math.hypot(target.x - start.x, target.z - start.z); if (d < 2 || d > 12 || !reachable(obs, start.x, start.z, target.x, target.z)) continue;
      } else if (level === 5) {
        start = this._freePoint(obs, rng); target = { ...this.garden.charger }; energy = rng.range(12, 35);
        const d = Math.hypot(target.x - start.x, target.z - start.z); if (d < 3 || d > 16 || !reachable(obs, start.x, start.z, target.x, target.z)) continue;
      } else { start = this._freePoint(obs, rng); explore = true; }
      this._init(obs, start, rng.range(-Math.PI, Math.PI), target, energy, explore, level);
      return this.observe();
    }
    throw new Error('Görev üretilemedi');
  }
  _init(obs, start, yaw, target, energy, explore, level) {
    Object.assign(this, { obstacles: obs, x: start.x, z: start.z, yaw, vx: 0, vz: 0, target, energy, explore, level, t: 0, collNow: false, collHist: 0, prevA: [0, 0, 0, 0], phase: 0, contactL: true, contactR: true, still: 0, done: false });
    this.ep = { ret: 0, coll: 0, dist: 0, energyUsed: 0, success: false, cells: 0, startDist: target ? Math.hypot(target.x - start.x, target.z - start.z) : 0 };
    this.visited = new Set(); this._visit();
    this.prevD = target ? Math.hypot(target.x - this.x, target.z - this.z) : 0;
  }
  _visit() { const k = Math.floor(this.x + 20) * 64 + Math.floor(this.z + 20); if (!this.visited.has(k)) { this.visited.add(k); return true; } return false; }
  observe() {
    return encodeObs({ yaw: this.yaw, vx: this.vx, vz: this.vz, x: this.x, z: this.z, target: this.target, explore: this.explore, rays: lidar(this.obstacles, this.x, this.z, this.yaw), contactL: this.contactL, contactR: this.contactR, energy: this.energy, collNow: this.collNow, collHist: this.collHist, prevA: this.prevA });
  }
  /** Bir kontrol adımı (0,1 sn = 6 × 1/60 sn alt adım). */
  step(u) {
    const cmd = decodeAction(u), w = commandToWorld(cmd, this.yaw), dt = BODY.CTRL_DT / BODY.SUB, L = LEVELS[this.level];
    let blocked = false, moved = 0, e0 = this.energy;
    for (let k = 0; k < BODY.SUB; k++) {
      this.yaw += w.turnRate * dt;
      const c = commandToWorld(cmd, this.yaw), a = Math.min(1, dt * BODY.VEL_LERP);
      this.vx += (c.vx - this.vx) * a; this.vz += (c.vz - this.vz) * a;
      const ix = this.x + this.vx * dt, iz = this.z + this.vz * dt;
      const cx = Math.max(-BODY.BOUND, Math.min(BODY.BOUND, ix)), cz = Math.max(-BODY.BOUND, Math.min(BODY.BOUND, iz));
      const r = resolveWalkable(this.obstacles, cx, cz, this.x, this.z);
      if (Math.hypot(r.x - ix, r.z - iz) > 1e-4) blocked = true;
      moved += Math.hypot(r.x - this.x, r.z - this.z); this.x = r.x; this.z = r.z;
      const sp = Math.hypot(this.vx, this.vz);
      // SensorSuite.updateEnergy ile aynı tüketim modeli
      const charging = Math.hypot(this.x - this.garden.charger.x, this.z - this.garden.charger.z) < 1.15 && L.layout === 'garden';
      this.energy = charging ? Math.min(100, this.energy + 9.5 * dt) : Math.max(2, this.energy - (0.24 + sp * 0.42) * dt);
      // Gen01Robot prosedürel yürüyüş fazından ayak teması (canlı sensörle aynı kural)
      if (sp > 0.04) { this.phase += dt * (4.8 + sp * 2.4); this.contactL = Math.cos(this.phase) < 0.218; this.contactR = Math.cos(this.phase + Math.PI) < 0.218; } else { this.contactL = this.contactR = true; }
    }
    this.t++;
    const ua = [cmd.fwd, cmd.lat, cmd.turn, cmd.crouch];
    // ---------- ÖDÜL ----------
    let r = -0.01; // zaman maliyeti
    let success = false;
    if (this.target) {
      const d = Math.hypot(this.target.x - this.x, this.target.z - this.z);
      r += 0.98 * (-d) - (-this.prevD); // potansiyel tabanlı ilerleme şekillendirmesi (salınımla sömürülemez)
      this.prevD = d;
      if (d < L.radius) { r += 10; success = true; }
    } else if (this._visit()) { r += 0.35; this.ep.cells++; } // her hücre bölüm başına bir kez ödüllenir
    if (blocked) r -= 0.5;
    const used = Math.max(0, e0 - this.energy); r -= 0.4 * used;                       // enerji verimliliği
    r -= 0.01 * (ua[1] * ua[1] + ua[3] * ua[3]);                                        // gereksiz yanal hareket / çömelme
    let osc = 0; for (let i = 0; i < 4; i++) osc += (ua[i] - this.prevA[i]) ** 2; r -= 0.02 * osc; // salınım
    const sp = Math.hypot(this.vx, this.vz); this.still = sp < 0.08 ? this.still + 1 : 0;
    if (this.still > 20 && !success) r -= 0.05;                                         // uzun hareketsizlik
    this.collNow = blocked; this.collHist = 0.85 * this.collHist + 0.15 * (blocked ? 1 : 0); this.prevA = ua;
    const ep = this.ep; ep.ret += r; ep.coll += blocked ? 1 : 0; ep.dist += moved; ep.energyUsed += used;
    let terminal = false, truncated = false;
    if (success) { ep.success = true; terminal = true; }
    else if (this.t >= L.steps) { truncated = true; if (this.explore) ep.success = ep.cells >= EXPLORE_CELLS_GOAL && ep.coll <= EXPLORE_COLL_MAX; }
    this.done = terminal || truncated;
    return { obs: this.observe(), r, terminal, truncated, done: this.done };
  }
}

/* ===================== Değerlendirme (bağımsız ortam, sabit tohumlar) ===================== */
export const EVAL_SEED_BASE = 9000000; // eğitim tohumlarıyla çakışmaz; Seviye 3 ve 6 düzenleri eğitimde hiç görülmez
export function evaluate(policy, level, episodes, garden, seedOffset = 0) {
  const sim = new NavSim(garden), dummy = new RNG(1);
  let succ = 0, ret = 0, coll = 0, dist = 0, energy = 0, effNum = 0, effDen = 0, cells = 0;
  for (let e = 0; e < episodes; e++) {
    const rng = new RNG(EVAL_SEED_BASE + level * 10007 + e + seedOffset);
    let o = sim.reset(level, rng);
    while (!sim.done) o = sim.step(policy.act(o, dummy, true).u).obs;
    const ep = sim.ep; succ += ep.success ? 1 : 0; ret += ep.ret; coll += ep.coll; dist += ep.dist; energy += ep.energyUsed; cells += ep.cells;
    if (ep.success && ep.startDist > 0) { effNum += Math.max(0, ep.startDist - LEVELS[level].radius); effDen += ep.dist; } // düz çizgi / izlenen yol
  }
  return { level, success: succ / episodes, ret: ret / episodes, coll: coll / episodes, dist: dist / episodes, energy: energy / episodes, pathEff: effDen > 0 ? effNum / effDen : 0, energyPerM: dist > 0 ? energy / dist : 0, cells: cells / episodes, n: episodes };
}

/* ===================== Eğitmen: PPO + GAE + müfredat + kontrol noktaları + gerileme algılama ===================== */
export class MotorTrainer {
  constructor(seed = 7, garden = DEFAULT_GARDEN) {
    this.seed = seed; this.garden = garden;
    this.rng = new RNG(seed * 2654435761 + 11); this.envRng = new RNG(seed * 40503 + 3);
    this.policy = new ActorCritic(this.rng);
    this.sim = new NavSim(garden);
    this.iter = 0; this.episodes = 0; this.steps = 0; this.level = 1; this.passed = []; this.lrScale = 1;
    this.passStreak = 0; this.regressStreak = 0;
    this.curves = []; this.evalHist = []; this.events = [{ iter: 0, text: `Tohum ${seed} ile sıfırdan başladı` }];
    this.checkpoints = []; this.best = null;
    this.recent = []; this._o = null; this.rollout = 2048; this.evalEvery = 4; this.evalEpisodes = 30;
    this.initialEval = null;
  }
  get bestScore() { return this.best ? this.best.score : -1; }
  _sampleLevel() { if (this.level > 1 && this.rng.next() < 0.3) return 1 + this.rng.int(this.level - 1); return this.level; }

  /** Bir PPO iterasyonu: rollout topla, GAE hesapla, güncelle. */
  iterate() {
    const T = this.rollout, gamma = 0.98, lam = 0.95, P = this.policy;
    const buf = { obs: [], u: [], logp: [], val: [], rew: [], nextV: [], end: [], term: [] };
    if (!this._o) this._o = this.sim.reset(this._sampleLevel(), this.envRng);
    for (let t = 0; t < T; t++) {
      const o = this._o, a = P.act(o, this.rng, false), v = P.value(o), s = this.sim.step(a.u);
      buf.obs.push(o); buf.u.push(a.u); buf.logp.push(a.logp); buf.val.push(v); buf.rew.push(s.r); buf.term.push(s.terminal);
      if (s.done) {
        buf.end.push(true); buf.nextV.push(s.terminal ? 0 : P.value(s.obs));
        const ep = this.sim.ep; this.episodes++;
        this.recent.push({ level: this.sim.level, success: ep.success, ret: ep.ret, coll: ep.coll, dist: ep.dist, energy: ep.energyUsed }); if (this.recent.length > 200) this.recent.shift();
        this._o = this.sim.reset(this._sampleLevel(), this.envRng);
      } else { buf.end.push(t === T - 1); buf.nextV.push(t === T - 1 ? P.value(s.obs) : null); this._o = s.obs; }
    }
    for (let t = 0; t < T; t++) if (buf.nextV[t] === null) buf.nextV[t] = buf.val[t + 1];
    const adv = new Float64Array(T), ret = new Float64Array(T); let last = 0;
    for (let t = T - 1; t >= 0; t--) {
      const delta = buf.rew[t] + gamma * buf.nextV[t] - buf.val[t];
      last = delta + gamma * lam * (buf.end[t] ? 0 : last); adv[t] = last; ret[t] = last + buf.val[t];
    }
    let m = 0, s2 = 0; for (const a of adv) m += a; m /= T; for (const a of adv) s2 += (a - m) ** 2; const sd = Math.sqrt(s2 / T) + 1e-8;
    const nadv = Array.from(adv, (a) => (a - m) / sd);
    const stats = P.update({ obs: buf.obs, u: buf.u, logp: buf.logp, adv: nadv, ret: Array.from(ret) }, { rng: this.rng, lrScale: this.lrScale });
    this.iter++; this.steps += T;
    const cur = this.recent.filter((e) => e.level === this.level).slice(-60), avg = (k) => cur.length ? cur.reduce((a, e) => a + (typeof e[k] === 'boolean' ? (e[k] ? 1 : 0) : e[k]), 0) / cur.length : 0;
    const point = { iter: this.iter, episodes: this.episodes, level: this.level, trainSuccess: avg('success'), ret: avg('ret'), coll: avg('coll'), dist: avg('dist'), energy: avg('energy'), std: stats.std.reduce((a, b) => a + b) / ACT_DIM, kl: stats.kl, evalSuccess: null };
    if (this.iter % this.evalEvery === 0) point.evalSuccess = this._evaluateAndAdvance().success;
    this.curves.push(point); if (this.curves.length > 600) this.curves = this.curves.filter((_, i) => i % 2 === 0 || i === this.curves.length - 1);
    return { point, stats };
  }

  _evaluateAndAdvance() {
    const L = LEVELS[this.level], ev = evaluate(this.policy, this.level, this.evalEpisodes, this.garden);
    // önceki seviyeler: gerileme denetimi
    const prev = this.passed.map((p) => ({ level: p.level, ...evaluate(this.policy, p.level, 15, this.garden, 500) }));
    const rec = { iter: this.iter, level: this.level, current: ev, prev };
    this.evalHist.push(rec); if (this.evalHist.length > 200) this.evalHist.shift();
    const regressed = prev.filter((p) => p.success < LEVELS[p.level].pass - 0.2);
    // kontrol noktası (son 3)
    this.checkpoints.push({ iter: this.iter, level: this.level, success: ev.success, policy: this.policy.toJSON(false) }); if (this.checkpoints.length > 3) this.checkpoints.shift();
    // en iyi politika: geçilen seviye sayısı + güncel seviyedeki başarı; gerileme varken en iyi sayılmaz
    const score = this.passed.length + ev.success;
    if (!regressed.length && score > this.bestScore) this.best = { iter: this.iter, level: this.level, score, success: ev.success, policy: this.policy.toJSON(false) };
    if (regressed.length) {
      this.regressStreak++;
      this.events.push({ iter: this.iter, text: `Gerileme algılandı: Seviye ${regressed.map((p) => p.level).join(', ')} (${regressed.map((p) => Math.round(p.success * 100) + '%').join(', ')})` });
      if (this.regressStreak >= 2 && this.best) { this.restoreBest(true); this.lrScale = Math.max(0.25, this.lrScale * 0.7); this.events.push({ iter: this.iter, text: `Otomatik geri alma: en iyi politika (iter ${this.best.iter}) yüklendi, öğrenme hızı ×${this.lrScale.toFixed(2)}` }); this.regressStreak = 0; }
    } else this.regressStreak = 0;
    // seviye atlama: ardışık iki değerlendirmede ölçüt
    const ok = ev.success >= L.pass && (this.level === 7 || ev.coll <= 25) && !regressed.length;
    const already = this.passed.some((p) => p.level === this.level);
    this.passStreak = ok && !already ? this.passStreak + 1 : 0;
    if (this.passStreak >= 2) {
      this.passed.push({ level: this.level, iter: this.iter, success: ev.success });
      this.events.push({ iter: this.iter, text: `Seviye ${this.level} geçildi (%${Math.round(ev.success * 100)} başarı, bağımsız değerlendirme)` });
      this.best = { iter: this.iter, level: this.level, score: this.passed.length + 0, success: ev.success, policy: this.policy.toJSON(false) };
      if (this.level < 7) { this.level++; this.passStreak = 0; this.events.push({ iter: this.iter, text: `Seviye ${this.level} başladı: ${LEVELS[this.level].name}` }); }
      else { this.passStreak = 0; this.events.push({ iter: this.iter, text: 'Müfredat tamamlandı: 7 seviyenin tümü bağımsız değerlendirmede geçildi' }); }
      this._o = null;
    }
    return ev;
  }
  restoreBest(keepOpt = false) {
    if (!this.best) return false;
    const fresh = ActorCritic.from(this.best.policy);
    if (keepOpt) { fresh.optPi.t = this.policy.optPi.t; fresh.optV.t = this.policy.optV.t; }
    this.policy = fresh; this._o = null; return true;
  }
  evaluateAll(policy = this.policy, episodes = 30) { const out = []; for (let l = 1; l <= 7; l++) out.push(evaluate(policy, l, episodes, this.garden)); return out; }

  toJSON() {
    return {
      v: MOTOR_VERSION, app: 'GENESIS-07-MOTOR', seed: this.seed, iter: this.iter, episodes: this.episodes, steps: this.steps, level: this.level, passed: this.passed, lrScale: this.lrScale,
      passStreak: this.passStreak, regressStreak: this.regressStreak, rng: this.rng.s, envRng: this.envRng.s, policy: this.policy.toJSON(true), best: this.best, checkpoints: this.checkpoints,
      curves: this.curves, evalHist: this.evalHist.slice(-60), events: this.events.slice(-80), recent: this.recent.slice(-200), initialEval: this.initialEval,
    };
  }
  static from(o, garden = DEFAULT_GARDEN) {
    if (!o || o.app !== 'GENESIS-07-MOTOR' || o.v !== MOTOR_VERSION) throw new Error('Bu dosya bir GENESIS-07 motor öğrenme kaydı değil');
    const t = new MotorTrainer(o.seed | 0 || 7, garden);
    t.policy = ActorCritic.from(o.policy); if (o.best) ActorCritic.from(o.best.policy);
    for (const k of ['iter', 'episodes', 'steps', 'level', 'lrScale', 'passStreak', 'regressStreak']) if (Number.isFinite(o[k])) t[k] = o[k];
    if (!(t.level >= 1 && t.level <= 7)) throw new Error('Geçersiz seviye');
    t.passed = Array.isArray(o.passed) ? o.passed : []; t.best = o.best || null; t.checkpoints = Array.isArray(o.checkpoints) ? o.checkpoints : [];
    t.curves = Array.isArray(o.curves) ? o.curves : []; t.evalHist = Array.isArray(o.evalHist) ? o.evalHist : []; t.events = Array.isArray(o.events) ? o.events : [];
    t.recent = Array.isArray(o.recent) ? o.recent : []; t.initialEval = o.initialEval || null;
    t.rng.s = o.rng | 0; t.envRng.s = o.envRng | 0;
    return t;
  }
}
