"use strict";
/* Kafa Travması Simülatörü — gerçekçi anatomik çizim motoru
   Kesitler mm cinsinden, kanonik eksenlerde (y aşağı) çizilir.
   Beyin, ekran dışı bir tuvale bir kez çizilir; her karede üçgen ağıyla deforme edilerek basılır. */

const blob = (g, x, y, rx, ry, rot, col, a = 1) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx); gr.addColorStop(0, col); gr.addColorStop(0.8, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore(); };
const RND = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

/* ---------- dokular ---------- */
function makeNoise(size, seed, lo, hi, blur) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"), im = g.createImageData(size, size), r = RND(seed);
  for (let i = 0; i < im.data.length; i += 4) { const v = lo + r() * (hi - lo); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  if (blur) { g.filter = `blur(${blur}px)`; g.drawImage(c, 0, 0); g.filter = "none"; }
  return c;
}
const TEX = {};
function textures() {
  if (TEX.grain) return TEX;
  TEX.grain = makeNoise(256, 7, 150, 255, 0.6);
  TEX.soft = makeNoise(256, 11, 120, 255, 2.5);
  // süngerimsi kemik (diploe)
  const d = document.createElement("canvas"); d.width = d.height = 128; const g = d.getContext("2d"), r = RND(3);
  g.fillStyle = "#d8c49c"; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 140; k++) { const x = r() * 128, y = r() * 128, rr = 1 + r() * 3.2; g.fillStyle = `rgba(${140 + r() * 40 | 0},${90 + r() * 30 | 0},${70 + r() * 20 | 0},${0.55 + r() * 0.35})`; g.beginPath(); g.ellipse(x, y, rr, rr * (0.6 + r() * 0.6), r() * 3, 0, 7); g.fill(); }
  TEX.diploe = d;
  // beton
  const cc = document.createElement("canvas"); cc.width = cc.height = 128; const h = cc.getContext("2d"), q = RND(9);
  h.fillStyle = "#6d747b"; h.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 420; k++) { const v = 80 + q() * 90 | 0; h.fillStyle = `rgba(${v},${v + 4},${v + 8},${0.35 + q() * 0.5})`; h.beginPath(); h.arc(q() * 128, q() * 128, 0.6 + q() * 2.4, 0, 7); h.fill(); }
  TEX.concrete = cc;
  // EPS köpük
  const ec = document.createElement("canvas"); ec.width = ec.height = 64; const e = ec.getContext("2d"), w = RND(5);
  e.fillStyle = "#eef1f3"; e.fillRect(0, 0, 64, 64);
  for (let k = 0; k < 60; k++) { e.strokeStyle = `rgba(150,160,170,${0.25 + w() * 0.3})`; e.beginPath(); e.arc(w() * 64, w() * 64, 2 + w() * 3, 0, 7); e.stroke(); }
  TEX.eps = ec;
  return TEX;
}

/* ---------- geometri ---------- */
function superellipse(a, b, n, cxm, cym, N) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    pts.push([cxm + a * Math.sign(c) * Math.abs(c) ** (2 / n), cym + b * Math.sign(s) * Math.abs(s) ** (2 / n)]);
  }
  return pts;
}
function normals(pts) {
  const N = pts.length, out = [];
  for (let i = 0; i < N; i++) {
    const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N];
    let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    out.push([nx, ny]);
  }
  // dışa bakmasını sağla
  let cxm = 0, cym = 0; pts.forEach(p => { cxm += p[0]; cym += p[1]; }); cxm /= N; cym /= N;
  const k = pts.reduce((s, p, i) => s + (p[0] - cxm) * out[i][0] + (p[1] - cym) * out[i][1], 0) < 0 ? -1 : 1;
  return out.map(n => [n[0] * k, n[1] * k]);
}
function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
function linePath(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); }

/* Kesit tanımları (mm). Kanonik: koronal → üst yukarı; sagital → yüz sağda */
const VIEWS = {};
function buildView(view) {
  if (VIEWS[view]) return VIEWS[view];
  const N = 360;
  let base;
  if (view === "coronal") {
    base = superellipse(74, 84, 2.5, 0, -10, N);
  } else {
    // sagital kafatası: açıya göre yarıçap (0 = ön/alın, π/2 = aşağı)
    const ctrl = [[0, 90], [0.35, 84], [0.62, 64], [0.95, 48], [1.35, 52], [1.75, 60], [2.15, 78], [2.55, 86], [3.14, 90], [3.8, 92], [4.4, 92], [5.0, 92], [5.6, 92], [6.283, 90]];
    const rAt = th => { for (let k = 0; k < ctrl.length - 1; k++) { const [a0, r0] = ctrl[k], [a1, r1] = ctrl[k + 1]; if (th >= a0 && th <= a1) { const f = (th - a0) / (a1 - a0), e = f * f * (3 - 2 * f); return r0 + (r1 - r0) * e; } } return 90; };
    base = []; for (let i = 0; i < N; i++) { const th = i / N * Math.PI * 2, r = rAt(th); base.push([Math.cos(th) * r * 1.02, -6 + Math.sin(th) * r * 0.9]); }
  }
  const nrm = normals(base);
  // şakak kası kalınlığı (yalnız koronalde yanlarda)
  const tw = base.map(([x, y]) => view === "coronal" ? smooth(48, 66, Math.abs(x)) * smooth(-40, -10, y) * (1 - smooth(40, 64, y)) : 0);
  const V = { view, N, base, nrm, tw };
  V.at = (i, inset) => [base[i][0] - nrm[i][0] * inset, base[i][1] - nrm[i][1] * inset];
  V.skull0 = i => 6 + 5 * tw[i];
  V.brainInset = i => V.skull0(i) + 9.2;
  V.brainOutline = base.map((_, i) => V.at(i, V.brainInset(i)));
  if (view === "sagittal") {
    // beyin: arka çukuru beyinciğe bırak (tentoryum çizgisi)
    V.brainOutline = V.brainOutline.map(([x, y]) => { const ty = 24 - (x + 10) * 0.18; if (x < -6 && y > ty) y = ty; if (x >= -6 && x < 18 && y > 26) y = 26 + Math.max(0, x - 6) * 0.1; return [x, y]; });
  }
  // yarıçap tablosu (açıya göre beyin sınırı) — ağ kenar ağırlığı için
  V.R = new Float32Array(360);
  V.brainOutline.forEach(([x, y]) => { const a = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360 | 0; V.R[a] = Math.max(V.R[a], Math.hypot(x, y)); });
  for (let k = 0; k < 3; k++) for (let a = 0; a < 360; a++) if (!V.R[a]) V.R[a] = V.R[(a + 359) % 360] || V.R[(a + 1) % 360];
  V.brain = renderBrain(V);
  VIEWS[view] = V;
  return V;
}

/* ---------- beyin (ekran dışı) ---------- */
const BPX = 4; // px/mm
const BB = { x0: -82, y0: -98, w: 164, h: 230 };
function renderBrain(V) {
  const c = document.createElement("canvas"); c.width = BB.w * BPX; c.height = BB.h * BPX;
  const g = c.getContext("2d"), r = RND(V.view === "coronal" ? 21 : 42), T = textures();
  g.scale(BPX, BPX); g.translate(-BB.x0, -BB.y0);
  g.lineJoin = g.lineCap = "round";
  const GRAY = "#b9a2a1", GRAY2 = "#ab9394", WHITE = "#efe7e1", CSF = "#a9cfdb", SULC = "#7a6566";
  const outline = V.brainOutline;
  // beyin sapı → omurilik (önce, altta kalsın)
  const stem = V.view === "coronal"
    ? [[-13, 26], [13, 26], [12, 52], [8, 72], [5.5, 84], [5, 140], [-5, 140], [-5.5, 84], [-8, 72], [-12, 52]]
    : [[8, 12], [14, 26], [12, 42], [4, 56], [0, 66], [-2, 74], [-3, 140], [-12, 140], [-12, 74], [-14, 62], [-12, 46], [-10, 30], [-6, 16]];
  { const sg = g.createLinearGradient(-15, 0, 15, 0); sg.addColorStop(0, "#c9b8b5"); sg.addColorStop(0.5, "#e2d6d2"); sg.addColorStop(1, "#c4b2af"); g.fillStyle = sg; }
  polyPath(g, stem); g.fill(); g.strokeStyle = "#9c8587"; g.lineWidth = 0.6; g.stroke();
  // beyincik (sagital, arka çukur)
  if (V.view === "sagittal") {
    g.save(); g.fillStyle = GRAY2; g.beginPath(); g.ellipse(-44, 46, 32, 19, -0.12, 0, 7); g.fill(); g.clip();
    g.strokeStyle = "#8a7072"; g.lineWidth = 0.45;
    for (let k = 0; k < 30; k++) { g.beginPath(); g.ellipse(-30, 46, 3 + k * 1.15, 2.4 + k * 0.72, -0.12, 1.25, 5.25); g.stroke(); }
    const tree = (x, y, a, len, d) => { if (d > 4 || len < 1.6) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; g.strokeStyle = WHITE; g.lineWidth = Math.max(0.7, 3.4 - d * 0.75); g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); for (const da of [-0.5, 0.05, 0.55]) if (r() > 0.3) tree(x2, y2, a + da + (r() - 0.5) * 0.3, len * 0.6, d + 1); };
    for (const a of [Math.PI * 0.8, Math.PI * 0.95, Math.PI * 1.1, Math.PI * 1.26, Math.PI * 0.66]) tree(-22, 47, a, 10, 0);
    g.restore();
    g.fillStyle = CSF; polyPath(g, [[-11, 36], [-19, 46], [-10, 55]]); g.fill(); // 4. ventrikül
  }
  // beyin yarıküreleri
  g.save();
  polyPath(g, outline); g.fillStyle = GRAY; g.fill(); g.clip();
  // beyaz cevher (içe ofset)
  const nn = normals(outline);
  const inner = outline.map((p, i) => [p[0] - nn[i][0] * 3.4, p[1] - nn[i][1] * 3.4]);
  polyPath(g, inner); g.fillStyle = WHITE; g.fill();
  // oluklar (sulci)
  const sulci = [];
  let acc = 0;
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i], q = outline[(i + 1) % outline.length]; acc += Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (acc < 6.5 + r() * 3.5) continue; acc = 0;
    const [x, y] = p;
    if (V.view === "coronal" && Math.abs(x) < 7 && y < 0) continue;
    if (V.view === "coronal" && Math.abs(x) < 18 && y > 25) continue;
    if (V.view === "sagittal" && y > 24) continue;
    let a = Math.atan2(-nn[i][1], -nn[i][0]) + (r() - 0.5) * 0.35;
    const depth = 9 + r() * 11, pts = [[x + nn[i][0] * 1.5, y + nn[i][1] * 1.5]];
    let cxp = x, cyp = y;
    for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 0.38; cxp += Math.cos(a) * depth / 9; cyp += Math.sin(a) * depth / 9; pts.push([cxp, cyp]); }
    sulci.push(pts);
    if (r() > 0.82) { const m = pts[4 + (r() * 2 | 0)]; const b = [m]; let bx = m[0], by = m[1], ba = a + (r() > 0.5 ? 0.9 : -0.9); for (let k = 0; k < 4; k++) { bx += Math.cos(ba) * 1.6; by += Math.sin(ba) * 1.6; ba += (r() - 0.5) * 0.4; b.push([bx, by]); } sulci.push(b); }
  }
  const fiss = [];
  if (V.view === "coronal") {
    fiss.push([[0, -100], [0.6, -70], [-0.4, -45], [0.3, -26], [0, -17]]);                         // interhemisferik yarık
    for (const s of [-1, 1]) fiss.push([[s * 72, 14], [s * 60, 13], [s * 48, 10], [s * 40, 6], [s * 37, -2]]); // Sylvius yarığı
  } else {
    fiss.push([[-8, -80], [-12, -60], [-14, -45]]);                                               // merkezi oluk izi
    fiss.push([[-70, 2], [-58, 0], [-50, 4]]);                                                    // parieto-oksipital
  }
  g.strokeStyle = GRAY; g.lineWidth = 5.4; [...sulci, ...fiss].forEach(p => { linePath(g, p); g.stroke(); });
  g.strokeStyle = "rgba(150,120,122,.35)"; g.lineWidth = 2.2; [...sulci, ...fiss].forEach(p => { linePath(g, p); g.stroke(); });
  g.strokeStyle = SULC; g.lineWidth = 0.55; [...sulci, ...fiss].forEach(p => { linePath(g, p.slice(0, -1)); g.stroke(); });
  if (V.view === "coronal") { g.strokeStyle = "#efe7e3"; g.lineWidth = 1.1; linePath(g, fiss[0]); g.stroke(); } // falx
  // derin yapılar
  if (V.view === "coronal") {
    for (const s of [-1, 1]) {
      blob(g, s * 38, 8, 2.8, 13, 0, "rgba(171,147,148,.95)");                                          // insula
      blob(g, s * 25, 10, 7.5, 12.5, s * 0.15, "rgba(178,155,155,.9)");                                  // putamen
      blob(g, s * 19.5, 12, 3.8, 7.5, s * 0.15, "rgba(214,200,198,.9)");                                 // globus pallidus
      blob(g, s * 14.5, -3, 5.2, 8.5, s * -0.2, "rgba(176,153,153,.9)");                                 // kaudat
      blob(g, s * 8, 19, 8, 9.5, 0, "rgba(170,146,147,.9)");                                              // talamus
      g.fillStyle = CSF; polyPath(g, [[s * 1.4, -13], [s * 12, -12], [s * 17, -7], [s * 12, -1], [s * 4, 1], [s * 1.4, -2]]); g.fill(); // lateral ventrikül
      blob(g, s * 28, 44, 5.5, 3.8, 0.3 * s, "rgba(171,147,148,.95)");                                   // hipokampus
      g.fillStyle = CSF; g.beginPath(); g.ellipse(s * 30, 40, 4, 1.4, 0.3 * s, 0, 7); g.fill();          // temporal boynuz
    }
    g.fillStyle = CSF; g.fillRect(-1, 6, 2, 22);                                                          // 3. ventrikül
    g.strokeStyle = "#f6f1ee"; g.lineWidth = 5; linePath(g, [[-30, -11], [-15, -16], [0, -17], [15, -16], [30, -11]]); g.stroke(); // korpus kallozum
    g.fillStyle = "#e8dfdb"; g.fillRect(-1.2, -13, 2.4, 13);                                              // septum
  } else {
    g.strokeStyle = "#f6f1ee"; g.lineWidth = 5; linePath(g, [[30, 4], [28, -4], [14, -10], [0, -11], [-16, -9], [-27, -3], [-27, 3]]); g.stroke(); // korpus kallozum
    g.fillStyle = "#f6f1ee"; g.beginPath(); g.ellipse(29, 2, 4, 5, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-27, 1, 4.5, 4.5, 0, 0, 7); g.fill();
    g.fillStyle = CSF; polyPath(g, [[25, 2], [22, -4], [10, -6], [-10, -5], [-22, -1], [-20, 3], [-6, 1], [12, 1]]); g.fill();          // lateral ventrikül
    blob(g, 2, 13, 14, 8, 0, "rgba(170,146,147,.9)");                                                    // talamus
    g.strokeStyle = GRAY2; g.lineWidth = 3.2; linePath(g, [[36, 8], [34, -8], [18, -16], [0, -18], [-20, -15], [-34, -6]]); g.stroke(); // singulat girus sınırı
    g.strokeStyle = SULC; g.lineWidth = 0.7; linePath(g, [[38, 9], [36, -10], [18, -19], [0, -21], [-21, -18], [-36, -8]]); g.stroke();
  }
  g.restore();
  // ince doku dokusu ve hacim gölgesi
  g.save(); polyPath(g, outline); g.clip();
  g.globalAlpha = 0.22; g.globalCompositeOperation = "multiply";
  { const pt = g.createPattern(T.grain, "repeat"); pt.setTransform(new DOMMatrix().scale(0.25)); g.fillStyle = pt; } g.fillRect(BB.x0, BB.y0, BB.w, BB.h);
  g.restore();
  g.save(); g.globalCompositeOperation = "source-atop";
  const rg = g.createRadialGradient(-20, -30, 10, 0, 0, 110); rg.addColorStop(0, "rgba(255,255,255,.18)"); rg.addColorStop(0.6, "rgba(0,0,0,0)"); rg.addColorStop(1, "rgba(40,10,20,.35)");
  g.fillStyle = rg; g.fillRect(BB.x0, BB.y0, BB.w, BB.h); g.restore();
  // ağ hücreleri için içerik maskesi
  const data = g.getImageData(0, 0, c.width, c.height).data;
  return { canvas: c, alphaAt: (x, y) => { const px = ((x - BB.x0) * BPX) | 0, py = ((y - BB.y0) * BPX) | 0; if (px < 0 || py < 0 || px >= c.width || py >= c.height) return 0; return data[(py * c.width + px) * 4 + 3]; } };
}

/* ---------- üçgen doku eşleme ---------- */
function drawTri(ctx, img, d, s) {
  // d: hedef 3 nokta (px), s: kaynak 3 nokta (px). Dikişleri gizlemek için hafif şişir.
  const mx = (d[0][0] + d[1][0] + d[2][0]) / 3, my = (d[0][1] + d[1][1] + d[2][1]) / 3;
  const D = d.map(([x, y]) => { const dx = x - mx, dy = y - my, l = Math.hypot(dx, dy) || 1; return [x + dx / l * 0.7, y + dy / l * 0.7]; });
  const [[x0, y0], [x1, y1], [x2, y2]] = D, [[u0, v0], [u1, v1], [u2, v2]] = s;
  const den = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1); if (!den) return;
  const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / den, b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / den;
  const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / den, dd = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / den;
  const e = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / den, f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / den;
  ctx.save(); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.clip();
  ctx.transform(a, b, c, dd, e, f); ctx.drawImage(img, 0, 0); ctx.restore();
}

/* ---------- renk ölçekleri ---------- */
function diverging(t) { // -1..1 → mavi..beyaz..kırmızı
  t = clamp(t, -1, 1);
  const A = t < 0 ? [59, 76, 192] : [180, 4, 38], W = [221, 221, 221], k = Math.abs(t);
  return `rgb(${W[0] + (A[0] - W[0]) * k | 0},${W[1] + (A[1] - W[1]) * k | 0},${W[2] + (A[2] - W[2]) * k | 0})`;
}
function inferno(t) {
  const S = [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]];
  t = clamp(t, 0, 1) * (S.length - 1); const i = Math.min(S.length - 2, t | 0), f = t - i, a = S[i], b = S[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/* ---------- çatlak ağı (yüzey görünümü) ---------- */
function crackNetwork(kind, seed) {
  const r = RND(seed), cracks = [];
  const grow = (x, y, a, len, depth, t0) => {
    const pts = [[x, y]]; let px = x, py = y, aa = a; const n = 12;
    for (let k = 0; k < n; k++) { aa += (r() - 0.5) * 0.5; px += Math.cos(aa) * len / n; py += Math.sin(aa) * len / n; pts.push([px, py]); }
    cracks.push({ pts, t0, w: Math.max(0.6, 2.2 - depth * 0.6) });
    if (depth < 2) for (let b = 0; b < 2; b++) if (r() > 0.35) { const j = 3 + (r() * 7 | 0); grow(pts[j][0], pts[j][1], aa + (r() > 0.5 ? 1 : -1) * (0.5 + r() * 0.6), len * (0.35 + r() * 0.25), depth + 1, t0 + j / n * 0.6); }
  };
  if (kind === "depressed") {
    const spokes = 9;
    for (let k = 0; k < spokes; k++) grow(0, 0, (k / spokes) * Math.PI * 2 + r() * 0.3, 40 + r() * 25, 1, 0);
    for (const rr of [13, 24]) { const pts = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2; pts.push([Math.cos(a) * rr * (1 + (r() - 0.5) * 0.18), Math.sin(a) * rr * (1 + (r() - 0.5) * 0.18)]); } cracks.push({ pts, t0: rr / 40, w: 1.4, ring: true }); }
  } else {
    const a0 = r() * Math.PI * 2;
    grow(0, 0, a0, 70 + r() * 15, 0, 0); grow(0, 0, a0 + Math.PI + (r() - 0.5) * 0.6, 55 + r() * 20, 0, 0.1);
    if (r() > 0.4) grow(0, 0, a0 + Math.PI / 2 + (r() - 0.5), 35, 1, 0.2);
  }
  return cracks;
}

/* ============================ ana çizim ============================ */
const Render = {
  mode: "anat", labels: true, zoom: false, crackCache: null,
  draw(cx, W, H, R, i, ctxInfo) {
    const { state, SITES, SCEN, PROT, fmt, G } = ctxInfo;
    const T = textures(), st = SITES[state.site], sc = SCEN[state.scen], pr = PROT[state.prot];
    const V = buildView(st.view);
    const u = st.dir;                         // kanonik ekranda kafadan darbe noktasına yön
    const S = Math.min(W / 300, H / 250);     // px/mm
    const t = R.t[i], sdt = R.sdt;
    const xsmm = R.xsA[i] * 1000, comp = R.comp[i] * 1000;
    const Fnow = R.F[i], aNow = R.a[i];
    const fracNow = R.fracture !== "none" && t >= R.fracT;
    const fracAge = fracNow ? (t - R.fracT) * 1000 : 0;
    const thr = Math.min(R.thrLin, R.thrDep);
    // kafatası içe bükülmesi (mm): yerel kemik rijitliği ~1,5 kN/mm
    const bend = clamp(Fnow / 1.5e6 * 1000, 0, 5);
    const depDepth = R.fracture === "depressed" && fracNow ? clamp(2 + (R.Fmax / R.thrDep - 1) * 5, 2, 8) * smooth(0, 1.2, fracAge) : 0;

    cx.save();
    cx.clearRect(0, 0, W, H);
    // arka plan
    const bg = cx.createRadialGradient(W * 0.45, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.75); bg.addColorStop(0, "#132131"); bg.addColorStop(1, "#070c12");
    cx.fillStyle = bg; cx.fillRect(0, 0, W, H);
    cx.strokeStyle = "rgba(120,160,190,.06)"; cx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, H); cx.stroke(); }
    for (let y = 0; y < H; y += 32) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); }

    // kamera
    const C0 = { x: W * 0.47, y: H * (u[1] < -0.5 ? 0.56 : 0.48) };
    let imp = 0, best = -1e9; V.base.forEach((p, k) => { const d = V.nrm[k][0] * u[0] + V.nrm[k][1] * u[1]; if (d > best) { best = d; imp = k; } });
    const impPt = V.base[imp];
    cx.translate(C0.x, C0.y);
    if (Render.zoom) { const z = 2.1; cx.translate(-impPt[0] * S * (z - 1) * 0.85, -impPt[1] * S * (z - 1) * 0.85); cx.scale(z, z); }
    cx.scale(S, S);
    // kafa, darbe yönünün tersine itilir
    cx.save();
    cx.translate(-u[0] * xsmm, -u[1] * xsmm);

    const angTo = k => Math.acos(clamp(V.nrm[k][0] * u[0] + V.nrm[k][1] * u[1], -1, 1));
    const defScalp = k => comp * gauss(angTo(k), 0.17);
    const defSkull = k => { const d = angTo(k); return bend * (gauss(d, 0.22) - 0.22 * gauss(d - 0.55, 0.16)) + depDepth * smooth(0.16, 0.1, d); };
    const layer = (inset, defFn) => V.base.map((_, k) => V.at(k, (typeof inset === "function" ? inset(k) : inset) + defFn(k)));

    /* boyun / yüz yumuşak dokusu, omurga */
    drawNeckFace(cx, V);
    // koruma (arka kabuk)
    const crushMM = R.crush[i] * 1000;
    if (pr.Fp) drawProtection(cx, V, state.prot, crushMM, angTo, T);

    /* deri katmanları */
    const scalp = layer(0, defScalp);
    const skin = cx.createLinearGradient(-80, -90, 80, 90); skin.addColorStop(0, "#e3b394"); skin.addColorStop(1, "#b07a5e");
    polyPath(cx, scalp); cx.fillStyle = skin; cx.fill();
    polyPath(cx, layer(1.4, k => defScalp(k) * 0.85)); cx.fillStyle = "#d29a85"; cx.fill();          // dermis
    polyPath(cx, layer(2.6, k => defScalp(k) * 0.7)); cx.fillStyle = "#e9cf9a"; cx.fill();           // deri altı yağ
    polyPath(cx, layer(4.2, k => defScalp(k) * 0.5)); cx.fillStyle = "#e9e1d3"; cx.fill();           // galea
    // şakak kası
    if (V.view === "coronal") {
      for (const side of [1, -1]) {
        const idx = []; V.base.forEach((p, k) => { if (V.tw[k] > 0.05 && Math.sign(p[0]) === side) idx.push(k); });
        if (idx.length > 2) {
          idx.sort((a, b) => V.base[a][1] - V.base[b][1]);
          const outer = idx.map(k => V.at(k, 4.6 + defScalp(k) * 0.4)), innr = idx.slice().reverse().map(k => V.at(k, V.skull0(k) - 0.2 + defSkull(k) * 0.3));
          polyPath(cx, outer.concat(innr)); cx.fillStyle = "#a9493f"; cx.fill();
          cx.save(); cx.clip(); cx.strokeStyle = "rgba(255,200,190,.18)"; cx.lineWidth = 0.35;
          for (let k = -60; k < 80; k += 2.2) { cx.beginPath(); cx.moveTo(side * 40, k); cx.lineTo(side * 90, k - 14); cx.stroke(); }
          cx.restore();
        }
      }
    }
    /* kafatası */
    const sk = off => layer(k => V.skull0(k) + off, defSkull);
    const bone = cx.createLinearGradient(-70, -90, 70, 80); bone.addColorStop(0, "#fbf5e6"); bone.addColorStop(1, "#d9cdb2");
    polyPath(cx, sk(0)); cx.fillStyle = bone; cx.fill();
    polyPath(cx, sk(2.0)); { const pt = cx.createPattern(T.diploe, "repeat"); pt.setTransform(new DOMMatrix().scale(0.3)); cx.fillStyle = pt; } cx.fill();
    polyPath(cx, sk(5.1)); cx.fillStyle = "#f3ead6"; cx.fill();
    polyPath(cx, sk(6.9)); cx.fillStyle = "#e7c9c4"; cx.fill();                                      // dura
    polyPath(cx, sk(7.5)); cx.fillStyle = "#a9d3e0"; cx.fill();                                      // BOS
    // gerilim ısı haritası (kemikte)
    const Fn = Fnow / thr;
    if (Fn > 0.03) {
      cx.save(); polyPath(cx, sk(0)); polyPathAppend(cx, sk(6.9)); cx.clip("evenodd");
      const p = V.at(imp, V.skull0(imp)), rad = 18 + 40 * Math.min(1.5, Fn);
      const g = cx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad), al = Math.min(0.9, Fn * 0.85);
      g.addColorStop(0, `rgba(255,40,30,${al})`); g.addColorStop(0.35, `rgba(255,150,40,${al * 0.75})`); g.addColorStop(1, "rgba(255,220,60,0)");
      cx.globalCompositeOperation = "multiply"; cx.fillStyle = g; cx.fillRect(-150, -150, 300, 300); cx.restore();
    }
    // kırık: kalınlık boyunca açılan çatlaklar
    if (fracNow) {
      const open = smooth(0, 1.5, fracAge) * (R.fracture === "depressed" ? 1.2 : 0.7);
      const offs = R.fracture === "depressed" ? [-0.16, 0.16] : [0.12, -0.27];
      offs.forEach((da, n) => {
        // darbe noktasından açısal ofsetteki indeks
        let k = imp, bestD = 9; V.base.forEach((_, j) => { const a = Math.atan2(V.nrm[j][1], V.nrm[j][0]) - (Math.atan2(u[1], u[0]) + da); const d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (d < bestD) { bestD = d; k = j; } });
        const o = V.at(k, V.skull0(k) - 0.3 + defSkull(k)), iN = V.at(k, V.skull0(k) + 5.4 + defSkull(k));
        const tx = -V.nrm[k][1], ty = V.nrm[k][0], rr = RND(77 + n);
        const pts = []; for (let s = 0; s <= 6; s++) { const f = s / 6, j = (rr() - 0.5) * 1.6; pts.push([o[0] + (iN[0] - o[0]) * f + tx * j, o[1] + (iN[1] - o[1]) * f + ty * j]); }
        cx.strokeStyle = "#2b1d18"; cx.lineWidth = 0.35 + open; cx.lineJoin = "miter"; linePath(cx, pts); cx.stroke();
      });
    }

    /* beyin: deforme edilen ağ */
    const rel = k => { const j = clamp(k, 0, R.rel.length - 1); return R.rel[j] * 1000; };
    const Rmax = Math.max(...V.brainOutline.map(p => p[0] * u[0] + p[1] * u[1]));
    const cS = 6;                    // kayma dalgası hızı (mm/ms) — beyin dokusu ~1–6 m/s
    const exag = 2.5;
    const dispAt = (x, y, phys) => {
      const proj = x * u[0] + y * u[1], s = Rmax - proj;
      const lag = Math.round((s / cS) / 1000 / sdt);
      const r0 = rel(i - lag) * (phys ? 1 : exag);
      const a = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360 | 0, rr = Math.hypot(x, y), Rb = V.R[a] || 60;
      const w = 0.45 + 0.55 * (1 - Math.pow(clamp(rr / Rb, 0, 1), 4));
      const da = Math.acos(clamp((x * u[0] + y * u[1]) / (rr || 1), -1, 1));
      const push = (bend + depDepth * 0.8) * gauss(da, 0.28) * Math.exp(-Math.max(0, Rb - rr) / 9);
      const m = clamp(r0, -4, 4) * w + push;
      return [-u[0] * m, -u[1] * m];
    };
    const B = V.brain, NX = 22, NY = 30, gx0 = BB.x0, gy0 = BB.y0, cw = BB.w / NX, ch = BB.h / NY;
    const verts = [], phys = [];
    for (let yv = 0; yv <= NY; yv++) for (let xv = 0; xv <= NX; xv++) {
      const x = gx0 + xv * cw, y = gy0 + yv * ch, d = dispAt(x, y, false);
      verts.push([x + d[0], y + d[1], x, y]);
      if (Render.mode === "strain") { const p = dispAt(x, y, true); phys.push([x + p[0], y + p[1]]); }
    }
    const still = Math.abs(rel(i)) < 0.02 && bend < 0.02 && depDepth < 0.02;
    if (still) {
      cx.drawImage(B.canvas, gx0, gy0, BB.w, BB.h);
    } else {
      const tf = cx.getTransform();
      cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
      const toPx = (x, y) => [tf.a * x + tf.c * y + tf.e, tf.b * x + tf.d * y + tf.f];
      for (let yv = 0; yv < NY; yv++) for (let xv = 0; xv < NX; xv++) {
        const a = yv * (NX + 1) + xv, b = a + 1, c = a + NX + 1, d = c + 1;
        const cxm = gx0 + (xv + 0.5) * cw, cym = gy0 + (yv + 0.5) * ch;
        if (!B.alphaAt(cxm, cym) && !B.alphaAt(cxm - cw / 2, cym - ch / 2) && !B.alphaAt(cxm + cw / 2, cym + ch / 2) && !B.alphaAt(cxm + cw / 2, cym - ch / 2) && !B.alphaAt(cxm - cw / 2, cym + ch / 2)) continue;
        const P = k => toPx(verts[k][0], verts[k][1]), Q = k => [(verts[k][2] - gx0) * BPX, (verts[k][3] - gy0) * BPX];
        drawTri(cx, B.canvas, [P(a), P(b), P(c)], [Q(a), Q(b), Q(c)]);
        drawTri(cx, B.canvas, [P(b), P(d), P(c)], [Q(b), Q(d), Q(c)]);
      }
      cx.restore();
    }
    // deforme olmuş beyin sınırı (katman maskeleri için)
    const warpedOutline = V.brainOutline.map(([x, y]) => { const d = dispAt(x, y, false); return [x + d[0], y + d[1]]; });

    /* basınç / gerinim katmanları */
    let hud = null;
    if (Render.mode === "pressure") {
      const pc = 1040 * aNow * G * (st.L) / 2 / 1000;
      cx.save(); polyPath(cx, warpedOutline); cx.clip();
      const L = 2 * Rmax, ang = Math.atan2(u[1], u[0]);
      cx.rotate(ang);
      for (let s = -Rmax - 5; s < Rmax + 5; s += 2) { const p = pc * (s / Rmax); cx.fillStyle = diverging(p / 160); cx.globalAlpha = 0.78; cx.fillRect(s, -140, 2.2, 280); }
      cx.globalAlpha = 0.85; cx.strokeStyle = "rgba(20,20,30,.55)"; cx.lineWidth = 0.35;
      const step = Math.abs(pc) > 200 ? 50 : 20;
      if (Math.abs(pc) > step) for (let pv = -Math.floor(Math.abs(pc) / step) * step; pv <= Math.abs(pc); pv += step) { if (!pv) continue; const s = (pv / pc) * Rmax; cx.beginPath(); for (let yy = -120; yy <= 120; yy += 4) cx.lineTo(s + Math.sin(yy * 0.05) * 1.2, yy); cx.stroke(); }
      cx.restore(); void L;
      hud = { title: "Kafa içi basınç", lo: "−160 kPa", hi: "+160 kPa", scale: k => diverging(k * 2 - 1) };
    } else if (Render.mode === "strain") {
      cx.save(); polyPath(cx, warpedOutline); cx.clip();
      let maxE = 0;
      for (let yv = 0; yv < NY; yv++) for (let xv = 0; xv < NX; xv++) {
        const a = yv * (NX + 1) + xv, b = a + 1, c = a + NX + 1, d = c + 1;
        for (const tri of [[a, b, c], [b, d, c]]) {
          const [p0, p1, p2] = tri.map(k => phys[k]), [s0, s1, s2] = tri.map(k => [verts[k][2], verts[k][3]]);
          const sx1 = s1[0] - s0[0], sy1 = s1[1] - s0[1], sx2 = s2[0] - s0[0], sy2 = s2[1] - s0[1], det = sx1 * sy2 - sx2 * sy1; if (!det) continue;
          const dx1 = p1[0] - p0[0], dy1 = p1[1] - p0[1], dx2 = p2[0] - p0[0], dy2 = p2[1] - p0[1];
          const F11 = (dx1 * sy2 - dx2 * sy1) / det, F12 = (dx2 * sx1 - dx1 * sx2) / det, F21 = (dy1 * sy2 - dy2 * sy1) / det, F22 = (dy2 * sx1 - dy1 * sx2) / det;
          const E11 = 0.5 * (F11 * F11 + F21 * F21 - 1), E22 = 0.5 * (F12 * F12 + F22 * F22 - 1), E12 = 0.5 * (F11 * F12 + F21 * F22);
          const e1 = (E11 + E22) / 2 + Math.sqrt(((E11 - E22) / 2) ** 2 + E12 * E12);
          maxE = Math.max(maxE, e1);
          const col = inferno(0.25 + 0.75 * e1 / 0.3);
          const v = tri.map(k => [verts[k][0], verts[k][1]]);
          const al = clamp(e1 / 0.04, 0, 1) * 0.82; if (al < 0.02) continue; cx.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${al})`; polyPath(cx, v); cx.fill();
        }
      }
      cx.restore();
      hud = { title: "En büyük asal gerinim", lo: "0", hi: "0,30", scale: k => { const c = inferno(k); return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; }, extra: `anlık tepe ≈ ${fmt(maxE, 3)}` };
    }

    // koruma (ön kabuk) ve çarpan cisim
    if (pr.Fp) drawProtectionFront(cx, V, state.prot, crushMM, angTo, T);
    cx.restore(); // kafa ötelemesi
    drawImpactor(cx, R, i, V, imp, u, sc, state, pr, T);

    // anatomi etiketleri
    if (Render.labels && Render.mode === "anat") drawLabels(cx, V, S, u, W, H);
    cx.restore();

    /* yüzey çatlak penceresi */
    drawCrackInset(cx, W, H, R, fracNow, fracAge, sc);
    /* renk ölçeği */
    if (hud) drawScale(cx, W, H, hud);
  }
};

function spline(ctx, pts, closed) {
  const n = pts.length, P = k => pts[closed ? (k + n) % n : clamp(k, 0, n - 1)];
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let k = 0; k < (closed ? n : n - 1); k++) {
    const p0 = P(k - 1), p1 = P(k), p2 = P(k + 1), p3 = P(k + 2);
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) ctx.closePath();
}
function blobC(cx, x, y, rx, ry, rot, col) { blob(cx, x, y, rx, ry, rot, col); }
function drawNeckFace(cx, V) {
  const skinG = cx.createLinearGradient(-60, 60, 60, 160); skinG.addColorStop(0, "#c48f74"); skinG.addColorStop(1, "#9d6c56");
  cx.fillStyle = skinG;
  const bone = "#e8dcc1", disc = "#9fb6c4";
  if (V.view === "coronal") {
    polyPath(cx, [[-56, 50], [56, 50], [50, 100], [54, 175], [-54, 175], [-50, 100]]); cx.fill();
    cx.fillStyle = "#b47a64"; polyPath(cx, [[-44, 90], [-20, 92], [-22, 175], [-48, 175]]); cx.fill(); polyPath(cx, [[44, 90], [20, 92], [22, 175], [48, 175]]); cx.fill();
    for (let y = 78; y < 175; y += 15) { for (const s of [-1, 1]) { cx.fillStyle = bone; cx.beginPath(); cx.roundRect(s > 0 ? 7 : -19, y, 12, 11, 3); cx.fill(); } cx.fillStyle = disc; cx.fillRect(-19, y + 11, 38, 4); }
    cx.fillStyle = "#6a4d45"; cx.fillRect(-7, 72, 14, 110); // omurga kanalı
  } else {
    const prof = [[-86, 44], [-70, 92], [-62, 175], [36, 175], [40, 124], [60, 115], [84, 109], [93, 98], [88, 87], [94, 79], [91, 73], [95, 67], [91, 58], [100, 56], [104, 50], [96, 36], [88, 24], [95, 12], [93, -4], [60, 30], [0, 48]];
    spline(cx, prof, true); cx.fill();
    const sh = cx.createLinearGradient(60, 0, 110, 0); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(255,220,200,.18)"); cx.fillStyle = sh; spline(cx, prof, true); cx.fill();
    // burun boşluğu, damak, dil, dişler, alt çene
    blobC(cx, 76, 42, 17, 10, 0.25, "rgba(70,40,38,.55)");
    cx.fillStyle = bone; cx.beginPath(); cx.roundRect(42, 55, 46, 2.6, 1.3); cx.fill();
    blobC(cx, 64, 68, 23, 8.5, 0.06, "rgba(196,112,106,.95)");
    cx.fillStyle = "#f3ecdc"; cx.beginPath(); cx.roundRect(84, 58, 5, 8, 1.5); cx.fill(); cx.beginPath(); cx.roundRect(83, 74, 5, 8, 1.5); cx.fill();
    cx.strokeStyle = bone; cx.lineWidth = 3.6; cx.lineCap = "round"; spline(cx, [[34, 96], [58, 107], [80, 105], [86, 92], [84, 82]], false); cx.stroke();
    // servikal omurlar: gövdeler önde, dikensi çıkıntılar arkada
    for (let y = 74, n = 0; y < 175; y += 15, n++) {
      cx.fillStyle = bone; cx.beginPath(); cx.roundRect(-1, y, 20, 11, 3); cx.fill();
      cx.fillStyle = disc; cx.fillRect(0, y + 11, 18, 4);
      cx.fillStyle = bone; polyPath(cx, [[-14, y + 1], [-30 - n, y + 4], [-32 - n, y + 9], [-14, y + 9]]); cx.fill();
    }
    cx.fillStyle = "#6a4d45"; cx.fillRect(-14, 68, 13, 115);
  }
}
function polyPathAppend(ctx, pts) { pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }

function drawProtection(cx, V, kind, crush, angTo) {
  const off = kind === "hardhat" ? 30 : 22;
  const k0 = V.base.map((_, k) => { const p = V.base[k], n = V.nrm[k]; return [p[0] + n[0] * (off - crush * gauss(angTo(k), 0.3)), p[1] + n[1] * (off - crush * gauss(angTo(k), 0.3))]; });
  const top = (p, k) => V.nrm[k][1] < (kind === "hardhat" ? -0.42 : -0.25); // yalnız tepe
  const shell = k0.filter(top);
  if (kind === "hardhat") {
    // süspansiyon bandı ve kayışlar (kabuğun altında)
    cx.strokeStyle = "#5f6b76"; cx.lineWidth = 1.4;
    V.base.forEach((p, k) => { if (!top(p, k) || k % 24) return; const s = k0[k]; cx.beginPath(); cx.moveTo(s[0], s[1]); cx.lineTo(p[0] + V.nrm[k][0] * 3, p[1] + V.nrm[k][1] * 3); cx.stroke(); });
    void shell;
  }
}
function drawProtectionFront(cx, V, kind, crush, angTo, T) {
  const off = kind === "hardhat" ? 30 : 22, th = kind === "hardhat" ? 3.2 : 20;
  const idx = V.base.map((_, k) => k).filter(k => V.nrm[k][1] < (kind === "hardhat" ? -0.42 : -0.25));
  idx.sort((a, b) => Math.atan2(V.nrm[a][1], V.nrm[a][0]) - Math.atan2(V.nrm[b][1], V.nrm[b][0]));
  const P = (k, o) => { const p = V.base[k], n = V.nrm[k], c = crush * gauss(angTo(k), 0.3); return [p[0] + n[0] * (o - (o === off ? c : 0)), p[1] + n[1] * (o - (o === off ? c : 0))]; };
  if (kind === "hardhat") {
    const outer = idx.map(k => P(k, off)), inner = idx.slice().reverse().map(k => P(k, off - th));
    const g = cx.createLinearGradient(-90, -120, 90, 40); g.addColorStop(0, "#ffd659"); g.addColorStop(0.55, "#f0ad1c"); g.addColorStop(1, "#b9780c");
    polyPath(cx, outer.concat(inner)); cx.fillStyle = g; cx.fill(); cx.strokeStyle = "#8a5a06"; cx.lineWidth = 0.5; cx.stroke();
    // siper
    const e1 = outer[0], e2 = outer[outer.length - 1];
    cx.fillStyle = "#e09f16"; for (const e of [e1, e2]) { cx.beginPath(); cx.ellipse(e[0] + Math.sign(e[0]) * 6, e[1] + 1.5, 12, 2.4, 0, 0, 7); cx.fill(); }
    // baş bandı
    cx.strokeStyle = "#4b5661"; cx.lineWidth = 2.2; const hb = idx.filter((_, n) => n === 0 || n === idx.length - 1).map(k => [V.base[k][0] + V.nrm[k][0] * 1.5, V.base[k][1] + V.nrm[k][1] * 1.5]); for (const p of hb) { cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(p[0] + Math.sign(p[0]) * 3, p[1] + 10); cx.stroke(); }
  } else {
    const outer = idx.map(k => P(k, off)), mid = idx.map(k => P(k, off - 1.2)), inner = idx.slice().reverse().map(k => { const p = V.base[k], n = V.nrm[k]; return [p[0] + n[0] * 1, p[1] + n[1] * 1]; });
    polyPath(cx, mid.concat(inner)); cx.save(); { const pt = cx.createPattern(T.eps, "repeat"); pt.setTransform(new DOMMatrix().scale(0.3)); cx.fillStyle = pt; } cx.fill(); cx.restore();
    polyPath(cx, outer.concat(mid.slice().reverse())); cx.fillStyle = "#2f7fd0"; cx.fill();
  }
}

function drawImpactor(cx, R, i, V, imp, u, sc, state, pr, T) {
  const extra = pr.Fp ? (state.prot === "hardhat" ? 30 : 22) : 0;
  const Rs = Math.hypot(V.base[imp][0], V.base[imp][1]);
  const along = k => Rs + extra - R.xiA[clamp(k, 0, R.xiA.length - 1)] * 1000;
  const ang = Math.atan2(u[1], u[0]);
  const vel = i > 0 ? Math.abs(R.xiA[i] - R.xiA[i - 1]) / R.sdt : 0;
  const ghosts = !sc.fixed && vel > 1.5 && R.F[i] <= 0 ? 4 : 0;
  for (let gI = ghosts; gI >= 0; gI--) {
    const k = i - gI * 6, a = along(k);
    cx.save(); cx.globalAlpha = gI ? 0.12 : 1;
    cx.translate(u[0] * a, u[1] * a); cx.rotate(ang);
    drawTool(cx, sc.draw, state, T);
    cx.restore();
  }
}
function drawTool(cx, kind, state, T) {
  // yerel: +x kafadan uzağa, uç x=0
  if (kind === "hammer") {
    const m = cx.createLinearGradient(0, -14, 0, 14); m.addColorStop(0, "#5c666f"); m.addColorStop(0.35, "#d9e1e6"); m.addColorStop(0.6, "#8b96a0"); m.addColorStop(1, "#4b545c");
    cx.fillStyle = m; cx.beginPath(); cx.moveTo(0, -11); cx.lineTo(3, -13); cx.lineTo(28, -13); cx.lineTo(30, -11); cx.lineTo(30, 11); cx.lineTo(28, 13); cx.lineTo(3, 13); cx.lineTo(0, 11); cx.closePath(); cx.fill();
    cx.fillStyle = "rgba(255,255,255,.35)"; cx.fillRect(0.3, -11, 1.2, 22);
    const w = cx.createLinearGradient(10, 0, 20, 0); w.addColorStop(0, "#7a4a24"); w.addColorStop(0.5, "#b07a45"); w.addColorStop(1, "#6b3f1e");
    cx.fillStyle = w; cx.beginPath(); cx.moveTo(11, 13); cx.lineTo(19, 13); cx.lineTo(20, 140); cx.lineTo(10, 140); cx.closePath(); cx.fill();
    cx.strokeStyle = "rgba(60,30,10,.35)"; cx.lineWidth = 0.4; for (let k = 0; k < 5; k++) { cx.beginPath(); cx.moveTo(12 + k * 1.6, 16); cx.bezierCurveTo(13 + k * 1.6, 60, 11 + k * 1.6, 100, 12.5 + k * 1.6, 138); cx.stroke(); }
    cx.fillStyle = "#59616a"; cx.fillRect(10.5, 13, 9, 4);
  } else if (kind === "wrench") {
    const m = cx.createLinearGradient(0, -12, 0, 12); m.addColorStop(0, "#6c7781"); m.addColorStop(0.45, "#e1e7eb"); m.addColorStop(1, "#56606a");
    cx.fillStyle = m; cx.beginPath(); cx.ellipse(11, 0, 11, 14, 0, 0, 7); cx.fill(); cx.fillRect(16, -5, 110, 10);
    cx.fillStyle = "#0b1118"; cx.beginPath(); cx.moveTo(2, -5); cx.lineTo(9, -5); cx.lineTo(9, 5); cx.lineTo(2, 5); cx.closePath(); cx.fill();
    cx.fillStyle = "rgba(255,255,255,.3)"; cx.fillRect(20, -4, 100, 1.4);
  } else if (kind === "fist") {
    const glove = state.prot === "boxing", rr = glove ? 26 : 17;
    const g = cx.createRadialGradient(rr * 0.6, -rr * 0.4, 2, rr, 0, rr * 1.4);
    if (glove) { g.addColorStop(0, "#ff7a6a"); g.addColorStop(0.5, "#c3291e"); g.addColorStop(1, "#6e100a"); } else { g.addColorStop(0, "#f2c4a6"); g.addColorStop(0.6, "#c98f70"); g.addColorStop(1, "#8b5a44"); }
    cx.fillStyle = g; cx.beginPath(); cx.ellipse(rr, 0, rr, rr + 4, 0, 0, 7); cx.fill(); cx.fillRect(rr, -13, 110, 26);
    if (!glove) { cx.strokeStyle = "rgba(90,50,35,.5)"; cx.lineWidth = 0.6; for (const y of [-10, -3, 4, 11]) { cx.beginPath(); cx.arc(5, y, 3.2, 1.2, 5.1); cx.stroke(); } }
    else { cx.fillStyle = "rgba(255,255,255,.35)"; cx.beginPath(); cx.ellipse(rr * 0.7, -rr * 0.5, rr * 0.35, rr * 0.18, -0.5, 0, 7); cx.fill(); }
  } else if (kind === "floor") {
    { const pt = cx.createPattern(T.concrete, "repeat"); pt.setTransform(new DOMMatrix().scale(0.4)); cx.fillStyle = pt; } cx.fillRect(0, -240, 26, 480);
    const sh = cx.createLinearGradient(0, 0, 14, 0); sh.addColorStop(0, "rgba(255,255,255,.25)"); sh.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = sh; cx.fillRect(0, -240, 14, 480);
    
  }
}

function drawLabels(cx, V, S, u, W, H) {
  const L = V.view === "coronal" ? [
    ["Deri ve deri altı yağ", [0, -94]], ["Galea aponörotika", [-28, -88]], ["Kafatası (dış tabla)", [-50, -73]], ["Diploe (süngerimsi kemik)", [-56, -63]], ["Dura mater", [34, -69]], ["Beyin omurilik sıvısı", [44, -58]],
    ["Gri cevher (korteks)", [50, -40]], ["Beyaz cevher", [28, -32]], ["Falks serebri", [0, -60]], ["Korpus kallozum", [14, -16]], ["Lateral ventrikül", [9, -7]], ["Kaudat çekirdek", [-15, -3]], ["Putamen", [25, 10]],
    ["Talamus", [8, 19]], ["Sylvius yarığı", [55, 12]], ["Şakak kası", [-66, -4]], ["Hipokampus", [28, 44]], ["Beyin sapı", [0, 50]], ["Omurilik", [0, 120]], ["Servikal omur", [13, 110]]
  ] : [
    ["Deri ve deri altı yağ", [0, -90]], ["Kafatası", [-40, -80]], ["Gri cevher (korteks)", [-30, -64]], ["Beyaz cevher", [-34, -40]], ["Korpus kallozum", [0, -11]], ["Lateral ventrikül", [5, -3]],
    ["Talamus", [4, 13]], ["Beyincik", [-58, 48]], ["Arbor vitae", [-34, 46]], ["Pons (beyin sapı)", [10, 40]], ["Omurilik", [-7, 120]], ["Servikal omur gövdesi", [9, 110]], ["Burun boşluğu", [78, 42]], ["Dil", [62, 70]], ["Alt çene kemiği", [70, 103]]
  ];
  const m = cx.getTransform(), scr = ([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  const left = u[0] > 0.2 || (Math.abs(u[0]) <= 0.2);
  cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.font = "12px system-ui"; cx.lineWidth = 1;
  const pts = L.map(l => ({ name: l[0], p: scr(l[1]) })).sort((a, b) => a.p[1] - b.p[1]);
  const top = left ? 90 : 128, bot = left ? H - 30 : H - Math.min(W, H) * 0.22 - 70, step = (bot - top) / Math.max(1, pts.length - 1);
  pts.forEach((l, k) => {
    const y = top + k * step, xText = left ? 14 : W - 14, xElbow = left ? 175 : W - 175;
    cx.strokeStyle = "rgba(230,237,243,.38)"; cx.beginPath(); cx.moveTo(l.p[0], l.p[1]); cx.lineTo(xElbow, y); cx.lineTo(left ? xText + cx.measureText(l.name).width + 6 : xText - cx.measureText(l.name).width - 6, y); cx.stroke();
    cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(l.p[0], l.p[1], 2.2, 0, 7); cx.fill();
    cx.fillStyle = "rgba(230,237,243,.92)"; cx.textAlign = left ? "left" : "right"; cx.fillText(l.name, xText, y + 4);
  });
  cx.restore();
}

function drawCrackInset(cx, W, H, R, fracNow, fracAge, sc) {
  const r = Math.min(W, H) * 0.11, x = W - 24 - r, y = H - 22 - r;
  cx.save();
  cx.fillStyle = "rgba(7,12,18,.85)"; cx.strokeStyle = "#22313f"; cx.lineWidth = 1;
  cx.beginPath(); cx.roundRect(x - r - 8, y - r - 26, r * 2 + 16, r * 2 + 34, 8); cx.fill(); cx.stroke();
  cx.fillStyle = "#8ea1b3"; cx.font = "600 11px system-ui"; cx.textAlign = "center"; cx.fillText("Kafatası yüzeyi · darbe noktası", x, y - r - 10);
  cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.save(); cx.clip();
  const g = cx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1); g.addColorStop(0, "#fff8e8"); g.addColorStop(0.7, "#e2d2b0"); g.addColorStop(1, "#a89270");
  cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2);
  cx.globalAlpha = 0.18; cx.globalCompositeOperation = "multiply"; cx.fillStyle = cx.createPattern(textures().soft, "repeat"); cx.fillRect(x - r, y - r, r * 2, r * 2); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over";
  // dikiş (sutur) çizgisi
  cx.strokeStyle = "rgba(110,85,55,.55)"; cx.lineWidth = 1; cx.beginPath();
  for (let k = 0; k <= 40; k++) { const yy = y - r + k / 40 * 2 * r; cx.lineTo(x + r * 0.55 + Math.sin(k * 2.1) * 3, yy); } cx.stroke();
  if (fracNow) {
    if (!Render.crackCache || Render.crackCache.key !== R.fracture + R.cfg.scen + R.cfg.site) Render.crackCache = { key: R.fracture + R.cfg.scen + R.cfg.site, net: crackNetwork(R.fracture, 1234 + R.cfg.scen.length * 7) };
    const g2 = smooth(0, 2.2, fracAge), s = r / 80;
    if (R.fracture === "depressed") { const dg = cx.createRadialGradient(x, y, 0, x, y, 16 * s * 1.6); dg.addColorStop(0, `rgba(60,40,25,${0.45 * g2})`); dg.addColorStop(1, "rgba(60,40,25,0)"); cx.fillStyle = dg; cx.beginPath(); cx.arc(x, y, 26 * s, 0, 7); cx.fill(); }
    cx.strokeStyle = "#2a1a12"; cx.lineCap = "round"; cx.lineJoin = "round";
    Render.crackCache.net.forEach(c => {
      const f = clamp((g2 - c.t0) / (1 - c.t0 + 1e-6), 0, 1); if (f <= 0) return;
      const n = Math.max(2, Math.round(c.pts.length * f));
      cx.lineWidth = c.w * s * 1.6; cx.beginPath(); c.pts.slice(0, n).forEach((p, k) => k ? cx.lineTo(x + p[0] * s, y + p[1] * s) : cx.moveTo(x + p[0] * s, y + p[1] * s)); cx.stroke();
    });
  } else {
    cx.fillStyle = "rgba(90,70,50,.35)"; cx.beginPath(); cx.arc(x, y, 3, 0, 7); cx.fill();
  }
  cx.restore();
  cx.fillStyle = fracNow ? "#ef6a5b" : "#5fd38d"; cx.font = "600 11px system-ui";
  cx.fillText(fracNow ? (R.fracture === "depressed" ? "Çökme kırığı ilerliyor" : "Lineer kırık ilerliyor") : (R.fracture === "none" ? "Kırık yok" : "Kırık bekleniyor…"), x, y + r + 4 + 0);
  cx.restore();
  void sc;
}

function drawScale(cx, W, H, hud) {
  const w = 160, h = 10, x = 26, y = 96;
  cx.save();
  cx.fillStyle = "rgba(7,12,18,.85)"; cx.beginPath(); cx.roundRect(x - 10, y - 26, w + 20, 56, 8); cx.fill();
  for (let k = 0; k < w; k++) { cx.fillStyle = hud.scale(k / w); cx.fillRect(x + k, y, 1, h); }
  cx.fillStyle = "#e6edf3"; cx.font = "600 11px system-ui"; cx.textAlign = "left"; cx.fillText(hud.title, x, y - 8);
  cx.fillStyle = "#8ea1b3"; cx.font = "10px system-ui"; cx.fillText(hud.lo, x, y + h + 12); cx.textAlign = "right"; cx.fillText(hud.hi, x + w, y + h + 12);
  if (hud.extra) { cx.textAlign = "right"; cx.fillText(hud.extra, x + w, y - 8); }
  cx.restore();
}

window.Render = Render;
