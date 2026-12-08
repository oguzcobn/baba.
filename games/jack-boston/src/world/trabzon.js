// TRABZON — sahil (kuzey) → bayır (güney). Kamera denizden şehre bakar (camYaw = π).
// Bölgeler (batı→doğu): Akyazı & Papara Park & Şehir Hastanesi | Erdoğdu & KTÜ | Faroz (Yalı) balıkçı limanı |
// Merkez: Meydan, Uzun Sokak, Fatih Camii, Gülbahar Hatun, İskender Paşa | Boztepe (yüksek) | Liman, Forum AVM, Değirmendere.
// + ayrı harita: YAYLA (sisli virajlı yol, köy, göl, serender, köy camisi, düğün alanı).
import * as THREE from 'three';
import { Batcher } from '../engine/batch.js?v=76';
import { StaticGrid } from '../physics/collide.js?v=76';
import * as T from '../engine/textures.js?v=76';
import { M, initMaterials, litMat, lambert, addFacadeImage } from './materials.js?v=76';

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * r * r));

// ---------- ortak doku yardımcıları
function cv(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return T.toTex(c); }
const stoneTex = () => cv(128, 128, (x, w, h) => { const r = T.rng(4); x.fillStyle = '#a39a8a'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let i = -((y / 16) % 2) * 12; i < w; i += 24) { const v = (r() - .5) * 30; x.fillStyle = `rgb(${165 + v},${156 + v},${140 + v})`; x.fillRect(i + 1, y + 1, 22, 14); } });
const signTex = (text, bg, fg) => cv(256, 48, (x) => { x.fillStyle = bg; x.fillRect(0, 0, 256, 48); x.fillStyle = fg; x.font = 'bold 22px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 25); });
const tsTex = () => cv(256, 64, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#6e1a2e' : '#4aa3d9'; x.beginPath(); x.moveTo(i * 16, h); x.lineTo(i * 16 + 8, 0); x.lineTo(i * 16 + 16, h); x.fill(); x.fillStyle = i % 2 ? '#4aa3d9' : '#6e1a2e'; x.beginPath(); x.moveTo(i * 16 + 8, 0); x.lineTo(i * 16 + 16, h); x.lineTo(i * 16 + 24, 0); x.fill(); } });

// ---------- arazi üzerine oturan şerit (yol/kaldırım)
function strip(b, mat, H, x0, z0, x1, z1, w, yOff, mu = 14, uFull = true) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 4)), dx = (x1 - x0) / L, dz = (z1 - z0) / L, px = -dz * w / 2, pz = dx * w / 2;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, cx = x0 + (x1 - x0) * t, cz = z0 + (z1 - z0) * t, v = (L * t) / mu;
    for (const s of [-1, 1]) { const x = cx + px * s, z = cz + pz * s; pos.push(x, H(x, z) + yOff, z); uv.push(uFull ? (s < 0 ? 0 : 1) : (s < 0 ? 0 : w / mu), v); }
    if (i < n) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  b.geom(mat, g, new THREE.Matrix4());
}

function makeTerrain(H, x0, x1, z0, z1, seg, mat, uvScale) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.round((x1 - x0) / seg), Math.round((z1 - z0) / seg)); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, H(p.getX(i), p.getZ(i)) - 0.02); u.setXY(i, p.getX(i) / uvScale, p.getZ(i) / uvScale); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}

// ======================================================================= ŞEHİR
export function buildTrabzon(scene) {
  initMaterials();
  const group = new THREE.Group(); scene.add(group); const statics = new StaticGrid(24);
  const chunks = new Map(); const B = (x, z) => { const k = Math.floor(x / 200) + ',' + Math.floor(z / 200); if (!chunks.has(k)) chunks.set(k, new Batcher()); return chunks.get(k); };
  const roadB = new Batcher(), poolB = new Batcher(); const r = T.rng(61); const L = {}; const lamps = [], sidewalkSegs = [], parkSpots = [], mosques = [];
  const addObb = (x, z, hx, hz, a = 0, tag = 'bld') => statics.add({ type: 'obb', x, z, hx, hz, a, tag }); const addCircle = (x, z, rad, tag = 'pole') => statics.add({ type: 'circle', x, z, r: rad, tag });
  const COAST = -255; const FADE = [];
  // yükseklik: sahil düz, güneye doğru bayır; Boztepe tepesi; Zağnos vadisi; Akyazı ve liman daha düz
  const PADS = [{ x: -470, z: -110, rx: 150, rz: 95 }, { x: 40, z: -80, rx: 48, rz: 38 }, { x: 330, z: -205, rx: 140, rz: 45 }, { x: 390, z: -60, rx: 40, rz: 26 }, { x: -340, z: -80, rx: 40, rz: 40 },
    { x: -80, z: 40, rx: 22, rz: 24 }, { x: -215, z: -60, rx: 18, rz: 20 }, { x: 150, z: -60, rx: 16, rz: 18 }, { x: 70, z: 180, rx: 13, rz: 14 }, { x: -100, z: -175, rx: 12, rz: 13 }, { x: -200, z: 150, rx: 12, rz: 13 }, { x: 140, z: 318, rx: 24, rz: 14 }];
  const H = (x, z) => { let h = H0(x, z); for (const p of PADS) { const q = Math.max(Math.abs(x - p.x) / p.rx, Math.abs(z - p.z) / p.rz); if (q < 1.25) { const w = 1 - ss(0.85, 1.25, q); h = h + (p.h - h) * w; } } return h; };
  const H0 = (x, z) => {
    if (z < COAST + 18) return 0;
    const t = z - (COAST + 18); const flatW = ss(-330, -250, x) * (1 - ss(260, 360, x) * 0.55);
    let h = t * 0.105 * flatW + t * 0.03 * (1 - flatW);
    h += 20 * gauss(x, z, 150, 275, 70) * ss(COAST + 40, COAST + 140, z);
    h -= 9 * Math.exp(-((x + 30) ** 2) / (2 * 22 * 22)) * ss(COAST + 60, COAST + 140, z);
    return Math.max(0, h);
  };
  for (const p of PADS) p.h = p.x < -400 || p.x > 300 ? 0 : H0(p.x, p.z);
  // ---- zemin, deniz
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 600), M.water); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.06, COAST - 300); group.add(sea);
  roadB.plane(M.sand, 0, 0.03, COAST - 12, 1240, 14, 10, 10);
  // ---- yol ağı (düğümler)
  const X = [-500, -380, -260, -140, -20, 100, 220, 340, 460], Z = [COAST + 5, -140, -20, 100, 220];
  const nodes = [], nidx = new Map(); const nid = (x, z) => { const k = x + ',' + z; if (!nidx.has(k)) { nidx.set(k, nodes.length); nodes.push({ x, z, links: [], id: nodes.length }); } return nidx.get(k); };
  const link = (a, b) => { if (nodes[a].links.includes(b)) return; nodes[a].links.push(b); nodes[b].links.push(a); };
  const lampG = new THREE.CylinderGeometry(0.12, 0.16, 6.5, 6), headG = new THREE.BoxGeometry(0.6, 0.25, 0.9);
  const roads = [];
  const road = (x0, z0, x1, z1) => { link(nid(x0, z0), nid(x1, z1)); roads.push([x0, z0, x1, z1]); };
  // Karadeniz Sahil Yolu (uzun, kesintisiz)
  for (let i = 0; i < X.length - 1; i++) road(X[i], Z[0], X[i + 1], Z[0]);
  road(-620 + 40, Z[0], X[0], Z[0]); road(X[8], Z[0], 600, Z[0]);
  // yukarı çıkan sokaklar ve ara caddeler (her yerde değil — düzensiz doku)
  const skip = new Set(['-500,100', '-500,220', '-380,220', '460,220', '340,220', '-20,220']);
  for (const x of X) for (let j = 0; j < Z.length - 1; j++) { if (skip.has(x + ',' + Z[j + 1])) continue; if (x === -500 && j <= 1) continue; if (x === -20 && j >= 1) continue; road(x, Z[j], x, Z[j + 1]); }
  for (let j = 1; j < Z.length; j++) for (let i = 0; i < X.length - 1; i++) { const a = X[i], b = X[i + 1]; if (a === -500 && Z[j] === -140) continue; if (skip.has(a + ',' + Z[j]) || skip.has(b + ',' + Z[j])) continue; if (j === 4 && (a < -260 || b > 220)) continue; road(a, Z[j], b, Z[j]); }
  // Boztepe serpantini
  const curve = (P) => { const out = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; const n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 9)); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push([Math.round(f(p0[0], p1[0], p2[0], p3[0]) * 10) / 10, Math.round(f(p0[1], p1[1], p2[1], p3[1]) * 10) / 10]); } } out.push(P[P.length - 1]); for (let i = 0; i < out.length - 1; i++) { road(out[i][0], out[i][1], out[i + 1][0], out[i + 1][1]); roads[roads.length - 1].curve = true; } };
  curve([[100, 220], [112, 242], [148, 258], [166, 276], [150, 294], [140, 306]]);
  // Maçka / yayla yolu çıkışı
  curve([[-140, 220], [-140, 262], [-128, 306], [-100, 350]]);
  for (const [x0, z0, x1, z1] of roads) {
    const L2 = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L2, dz = (z1 - z0) / L2;
    const diag = Math.abs(dx) > 0.05 && Math.abs(dz) > 0.05;
    if (diag) { strip(roadB, M.road, H, x0 - dx * 2.5, z0 - dz * 2.5, x1 + dx * 2.5, z1 + dz * 2.5, 12, 0.065, 14); for (const s of [-1, 1]) strip(roadB, M.side, H, x0 - dz * 7.2 * s - dx * 2.5, z0 + dx * 7.2 * s - dz * 2.5, x1 - dz * 7.2 * s + dx * 2.5, z1 + dx * 7.2 * s + dz * 2.5, 2.4, 0.15, 4, false); continue; }
    strip(roadB, M.road, H, x0 + dx * 7, z0 + dz * 7, x1 - dx * 7, z1 - dz * 7, 14, 0.06);
    for (const s of [-1, 1]) {
      const ox = -dz * 9 * s, oz = dx * 9 * s; strip(roadB, M.side, H, x0 + dx * 9 + ox, z0 + dz * 9 + oz, x1 - dx * 9 + ox, z1 - dz * 9 + oz, 4, 0.18, 4, false);
      sidewalkSegs.push({ ax: x0 + dx * 10 + ox, az: z0 + dz * 10 + oz, bx: x1 - dx * 10 + ox, bz: z1 - dz * 10 + oz });
    }
    // lamba
    for (let d = 20; d < L2 - 14; d += 36) { const lx = x0 + dx * d - dz * 10.4, lz = z0 + dz * d + dx * 10.4; lamp(lx, lz, dz, -dx); }
  }
  for (const n of nodes) { const dg = n.links.some(j => Math.abs(nodes[j].x - n.x) > 1 && Math.abs(nodes[j].z - n.z) > 1); const ax = n.links.some(j => Math.abs(nodes[j].x - n.x) <= 1 || Math.abs(nodes[j].z - n.z) <= 1); if (ax) strip(roadB, M.inter, H, n.x - 7, n.z, n.x + 7, n.z, 14, 0.07, 14); else if (dg) disc(n.x, n.z, 6.6, 0.07); }
  function disc(cx, cz, rad, yo) { const pos = [cx, H(cx, cz) + yo, cz], uv = [0.5, 0.5], idx = []; const N = 14; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad; pos.push(x, H(x, z) + yo, z); uv.push(0.5 + Math.cos(a) * 0.45, 0.5 + Math.sin(a) * 0.45); if (i) idx.push(0, i + 1, i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); roadB.geom(M.road, g, new THREE.Matrix4()); }
  // yol mesafesi + arazi (yolların altında çökertilmiş, çim yoldan taşmaz)
  const roadDist = (x, z) => { let best = 1e9; for (const [x0, z0, x1, z1] of roads) { const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz; const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2)); const d = Math.hypot(x0 + dx * t - x, z0 + dz * t - z); if (d < best) best = d; } return best; };
  group.add(makeTerrain((x, z) => { const h = H(x, z), d = roadDist(x, z); return h - (d < 12.5 ? 0.45 : d < 16 ? 0.45 * (16 - d) / 3.5 : 0); }, -620, 620, COAST - 10, 380, 5, M.grass, 10));
  // ---- lambalar
  function lamp(x, z, fx, fz) {
    for (const [ox, oz] of [[0,0],[.6,0],[-.6,0],[0,.6],[0,-.6]]) if (onRoad(x + ox, z + oz)) return;
    const b = B(x, z), y = H(x, z); const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(fx, fz)); const m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    b.geom(M.pole, lampG, m.compose(new THREE.Vector3(x, y + 3.25, z), q, one)); b.geom(M.lampHead, headG, m.compose(new THREE.Vector3(x + fx * 1.6, y + 6.3, z + fz * 1.6), q, one));
    poolB.plane(M.lightPool, x + fx * 2, y + 0.25, z + fz * 2, 12, 12, 1, 1, 0, true); addCircle(x, z, 0.35); lamps.push({ x, z, hx: x + fx * 1.6, hz: z + fz * 1.6, hy: y + 6.15 });
  }
  // ---- bina yardımcıları (yamaca oturan, temel duvarı görünen)
  const stoneM = lambert('tzstone', stoneTex()); const tileRoof = M.shingles[2];
  const palette = ['#e8d8b8', '#d8e4e8', '#f0e0c8', '#e6c8b0', '#cfd8c4', '#f2ead8', '#d9c4c8', '#c8d0dc', '#ecdcc0'];
  function footprintY(cx, cz, w, d) { let lo = 1e9, hi = -1e9; for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const y = H(cx + ox * w / 2, cz + oz * d / 2); lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi]; }
  function apt(cx, cz, w, d, floors, o = {}) {
    const b = B(cx, cz); const [lo, hi] = footprintY(cx, cz, w, d); const col = o.color || palette[(r() * palette.length) | 0]; const v = (r() * 3) | 0;
    if (hi - lo > 0.3) b.box(cx, lo - 0.5, cz, w, hi - lo + 0.5, d, { side: stoneM, top: stoneM }, { mu: 4, mv: 2 });
    const up = litMat('tzapt' + col + v, T.upperFacadeTex('paint', col, v), T.upperFacadeTex('paint', col, v, true));
    const front = o.front || 'nz'; const mats = { side: up };
    if (o.shop) mats[front] = litMat('tzshop' + col + o.shop, T.storefrontTex('#8e6a50', v, o.shop, o.awning || '#6e1a2e'), T.storefrontTex('#8e6a50', v, o.shop, o.awning || '#6e1a2e', true));
    b.box(cx, hi, cz, w, 4, d, o.shop ? mats : { side: up }, { mu: 6, mv: 4 });
    if (floors > 1) b.box(cx, hi + 4, cz, w, (floors - 1) * 3.2, d, { side: up, top: o.tile ? M.roofFlat2 : M.roofFlat }, { mu: 6, mv: 3.2 });
    const top = hi + 4 + (floors - 1) * 3.2;
    if (o.tile) { b.box(cx, top, cz, w + 0.8, 0.5, d + 0.8, { side: tileRoof, top: tileRoof }, { mu: 4, mv: 1, mt: 4 }); }
    else for (let i = 0; i < 2; i++) b.box(cx + (r() - .5) * (w - 4), top, cz + (r() - .5) * (d - 4), 1.2, 1.2, 1.2, { side: M.metalBox, top: M.roofMetal }, { mu: 1.2, mv: 1.2 });
    if (o.sign) { const sm = lambert('tzsign' + o.sign, signTex(o.sign, o.signBg || '#6e1a2e', '#f2e3bd')); b.box(cx, hi + 4.2, cz + (front === 'nz' ? -d / 2 - 0.15 : d / 2 + 0.15), Math.min(w - 2, 14), 1.4, 0.2, { [front]: sm }, { uFixed: true, vFixed: true }); }
    if (o.photo) addFacadeImage(b, o.photo, front, cx, hi + 2.1, cz, w, d);
    addObb(cx, cz, w / 2, d / 2); return top;
  }
  function woodHouse(cx, cz, o = {}) {
    const b = B(cx, cz), w = o.w || 9, d = o.d || 8; const [lo, hi] = footprintY(cx, cz, w, d);
    b.box(cx, lo - 0.5, cz, w, hi - lo + 1.6, d, { side: stoneM, top: stoneM }, { mu: 4, mv: 2 });
    const wc = o.color || ['#8a5a3a', '#7a4e32', '#9a6a44', '#6e4a30'][(r() * 4) | 0]; const wm = litMat('tzwood' + wc, T.sidingTex(wc, 2, false), T.sidingTex(wc, 2, false, true)); const dm = litMat('tzwoodd' + wc, T.sidingTex(wc, 2, true), T.sidingTex(wc, 2, true, true));
    b.box(cx, hi + 1.1, cz, w, 3, d, { side: wm, nz: dm }, { mu: 4, mv: 3 });
    b.box(cx, hi + 4.1, cz, w + 1, 0.6, d + 1, { side: tileRoof, top: tileRoof }, { mu: 4, mv: 1, mt: 4 }); b.box(cx, hi + 4.7, cz, w * 0.6, 0.8, d + 1, { side: tileRoof, top: tileRoof }, { mu: 4, mv: 1, mt: 4 });
    addObb(cx, cz, w / 2, d / 2);
  }
  function mosque(cx, cz, s, name, minarets = 1, front = 'nz') {
    const b = B(cx, cz); const [lo, hi] = footprintY(cx, cz, 24 * s, 24 * s); const base = hi;
    if (hi - lo > 0.3) b.box(cx, lo - 0.5, cz, 30 * s, hi - lo + 0.5, 34 * s, { side: stoneM, top: M.plaza }, { mu: 4, mv: 2 });
    b.plane(M.plaza, cx, base + 0.05, cz - 14 * s, 26 * s, 10 * s, 4, 4);
    const wall = lambert('mqw', cv(64, 64, (x) => { x.fillStyle = '#e8e0d0'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(120,100,80,0.25)'; for (let y = 0; y < 64; y += 8) x.fillRect(0, y, 64, 1); x.fillStyle = '#4a6a7a'; x.beginPath(); x.moveTo(20, 60); x.lineTo(20, 28); x.arc(32, 28, 12, Math.PI, 0); x.lineTo(44, 60); x.fill(); }));
    b.box(cx, base, cz, 20 * s, 9 * s, 20 * s, { side: wall, top: M.roofFlat2 }, { mu: 5, mv: 9 * s });
    const domeM = lambert('mqdome', cv(32, 32, (x) => { x.fillStyle = '#7d8790'; x.fillRect(0, 0, 32, 32); x.fillStyle = 'rgba(255,255,255,0.15)'; for (let i = 0; i < 32; i += 4) x.fillRect(i, 0, 1, 32); }));
    const dome = new THREE.SphereGeometry(8 * s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); const mtx = new THREE.Matrix4();
    b.geom(domeM, dome, mtx.makeTranslation(cx, base + 9 * s, cz)); b.geom(M.darkMetal, new THREE.ConeGeometry(0.3, 2.5 * s, 6), mtx.makeTranslation(cx, base + 17.5 * s, cz));
    for (const ox of [-1, 1]) b.geom(domeM, new THREE.SphereGeometry(3.5 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mtx.makeTranslation(cx + ox * 7 * s, base + 9 * s, cz - 7 * s));
    for (let k = 0; k < minarets; k++) { const mx = cx + (k ? -1 : 1) * 12 * s, mz = cz + 9 * s; const minM = lambert('mqmin', stoneTex()); b.geom(minM, new THREE.CylinderGeometry(1.1 * s, 1.3 * s, 28 * s, 12), mtx.makeTranslation(mx, base + 14 * s, mz)); b.geom(M.white, new THREE.CylinderGeometry(1.8 * s, 1.8 * s, 0.6, 12), mtx.makeTranslation(mx, base + 22 * s, mz)); b.geom(domeM, new THREE.ConeGeometry(1.2 * s, 5 * s, 12), mtx.makeTranslation(mx, base + 30.5 * s, mz)); addCircle(mx, mz, 1.4 * s, 'bld'); }
    // şadırvan
    b.geom(stoneM, new THREE.CylinderGeometry(2 * s, 2.2 * s, 1, 10), mtx.makeTranslation(cx, base + 0.5, cz - 15 * s)); b.geom(domeM, new THREE.ConeGeometry(3 * s, 2 * s, 10), mtx.makeTranslation(cx, base + 3.5, cz - 15 * s));
    addObb(cx, cz, 10 * s, 10 * s); addCircle(cx, cz - 15 * s, 2.3 * s, 'bld');
    const m = { name, x: cx, z: cz, court: { x: cx + 4 * s, z: cz - 15 * s }, door: { x: cx, z: cz - 10 * s - 2 }, r: 18 * s }; mosques.push(m); return m;
  }
  const RES = [[-80, 40, 36], [-215, -60, 28], [150, -60, 24], [70, 180, 20], [-100, -175, 18], [-200, 150, 18], [40, -80, 52], [125, 180, 14]];
  const blockFill = (x0, x1, z0, z1, kind) => {
    const pad = 12; for (let x = x0 + pad; x < x1 - pad - 8; x += 22 + r() * 6) for (let z = z0 + pad; z < z1 - pad - 8; z += 22 + r() * 6) {
      const w = 14 + r() * 6, d = 12 + r() * 5, cx = x + w / 2, cz = z + d / 2; if (cx + w / 2 > x1 - pad || cz + d / 2 > z1 - pad) continue;
      if (RES.some(([rx, rz, rr]) => Math.abs(cx - rx) < rr + w / 2 && Math.abs(cz - rz) < rr + d / 2)) continue;
      if (kind === 'apt') apt(cx, cz, w, d, 3 + ((r() * 5) | 0), { tile: r() < .35, shop: z < z0 + pad + 4 && r() < .6 ? ['PİDE SALONU', 'KUYMAKÇI', 'BALIKÇI', 'ÇAY OCAĞI', 'FIRIN', 'KÖFTECİ', 'BIÇAKÇI', 'ECZANE', 'BAKKAL'][(r() * 9) | 0] : null });
      else if (kind === 'low') woodHouse(cx, cz, { w: Math.min(w, 11), d: Math.min(d, 9) });
      else if (kind === 'student') apt(cx, cz, w, d, 2 + ((r() * 4) | 0), { color: ['#f2c9a0', '#c8e0d0', '#f0d0e0', '#d0d8f0'][(r() * 4) | 0], shop: z < z0 + pad + 4 && r() < .5 ? ['ÖĞRENCİ KAFE', 'KIRTASİYE', 'TOST EVİ', 'ÇAY OCAĞI'][(r() * 4) | 0] : null });
    }
  };
  // ---- blok doldurma (yolların arası)
  const zoneOf = (x, z) => x < -300 ? 'akyazi' : x < -150 ? 'erdogdu' : x < -60 && z < -120 ? 'faroz' : x < 220 ? (z > 120 ? 'boztepe' : 'merkez') : x < 400 ? (z < -150 ? 'liman' : 'dogu') : 'degirmendere';
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) {
    const x0 = X[i] + 11, x1 = X[i + 1] - 11, z0 = Z[j] + 11, z1 = Z[j + 1] - 11, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; const zn = zoneOf(cx, cz);
    if (zn === 'akyazi' || zn === 'liman' || (i === 3 && j === 1) || (i === 4 && j === 0) || (i === 4 && j === 1)) continue; // özel alanlar
    blockFill(x0, x1, z0, z1, (i === 3 && j === 0) ? 'low' : zn === 'erdogdu' ? 'student' : zn === 'boztepe' || zn === 'degirmendere' ? 'low' : 'apt');
  }
  // ---- MERKEZ: Meydan (Atatürk Alanı), Uzun Sokak, camiler
  L.meydan = { x: 40, z: -80, name: 'Meydan (Atatürk Alanı)' };
  roadB.plane(M.plaza, 40, H(40, -80) + 0.1, -80, 90, 70, 6, 6);
  { const b = B(40, -80); const mtx = new THREE.Matrix4(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, x = 40 + Math.cos(a) * 26, z = -80 + Math.sin(a) * 20; b.geom(M.bark, new THREE.CylinderGeometry(0.3, 0.4, 3, 6), mtx.makeTranslation(x, H(x, z) + 1.5, z)); b.geom(M.foliage[k % 4], new THREE.IcosahedronGeometry(3, 1), mtx.makeTranslation(x, H(x, z) + 4.8, z)); addCircle(x, z, 0.5, 'tree'); }
    for (let k = 0; k < 10; k++) { const x = 20 + (k % 5) * 9, z = -96 + Math.floor(k / 5) * 7; b.box(x, H(x, z), z, 1.4, 0.75, 1.4, { side: M.wood, top: M.wood }, { mu: 1, mv: 1 }); } }
  L.cayBahcesi = { x: 30, z: -93, name: 'Meydan Çay Bahçesi' };
  // Uzun Sokak: yayalara açık cadde (araç girmez) — kendi bloğunda, yollardan uzak
  { const xs = [-121, -104.5, -88, -71.5, -55, -38.5]; const shops = ['TRABZONSPOR STORE', 'KUYMAKÇI', 'SÜRMENE BIÇAK', 'AKÇAABAT KÖFTE', 'KEMENÇE ATÖLYESİ', 'VAKFIKEBİR EKMEK'];
    xs.forEach((x, k) => apt(x, -66, 14, 12, 4, { front: 'nz', shop: shops[k], photo: ({ 1: 5, 3: 6, 5: 8 })[k], awning: k % 2 ? '#4aa3d9' : '#6e1a2e', color: palette[k] }));
    xs.forEach((x, k) => apt(x, -96, 14, 12, 3 + (k % 3), { tile: k % 2 === 0 }));
    strip(roadB, M.plaza, H, -128, -80, -32, -80, 14, 0.12, 6, false);
    L.firin = { x: -38.5, z: -77, name: 'Vakfıkebir Fırını' }; L.tsStore = { x: -121, z: -77, name: 'Trabzonspor Store' }; L.uzunSokak = { x: -80, z: -80, name: 'Uzun Sokak' }; }
  const fatih = mosque(-80, 40, 1.15, 'Ortahisar Fatih Büyük Camii', 1); L.fatih = fatih.door;
  const gulbahar = mosque(-215, -60, 0.9, 'Gülbahar Hatun Camii', 1); L.gulbahar = gulbahar.door;
  const iskender = mosque(150, -60, 0.8, 'İskender Paşa Camii', 1); L.iskender = iskender.door;
  const boztepeMq = mosque(70, 180, 0.6, 'Boztepe Mahalle Camii', 1);
  const yaliMq = mosque(-100, -175, 0.55, 'Yalı Mahalle Camii', 1);
  const erdMq = mosque(-200, 150, 0.55, 'Erdoğdu Mahalle Camii', 1);
  // ---- FAROZ / YALI balıkçı limanı (sahil yolunun deniz tarafı; yollara taşmaz)
  { const hx = -110, hz = COAST - 22; const b = B(hx, hz); b.box(hx, -0.2, hz - 8, 90, 1.2, 4, { side: stoneM, top: M.conc }, { mu: 4, mv: 1 }); b.box(hx - 45, -0.2, hz + 2, 4, 1.2, 24, { side: stoneM, top: M.conc }, { mu: 4, mv: 1 });
    const hull = (x, z, c) => { const bb = B(x, z); bb.box(x, -0.3, z, 3.2, 1.4, 9, { side: lambert('boat' + c, T.upperFacadeTex('paint', c, 0)), top: M.wood }, { mu: 3, mv: 1.4 }); bb.box(x, 1.1, z - 1.5, 2.2, 1.6, 2.6, { side: M.white, top: M.roofFlat2 }, { mu: 2, mv: 1.6 }); };
    for (let k = 0; k < 7; k++) hull(hx - 30 + k * 9, hz - 1, ['#d9d4c7', '#3d6a8a', '#b8312f', '#2f5a4a', '#e8b730', '#d9d4c7', '#3d6a8a'][k]);
    for (let k = 0; k < 5; k++) { const x = hx - 30 + k * 13, z = COAST - 12; b.box(x, 0, z, 7, 2.6, 4, { side: lambert('stall', T.sidingTex('#5a7a8a', 1, false)), top: lambert('stallroof', T.roofTex('metal', '#4aa3d9', 1)) }, { mu: 4, mv: 2.6 }); addObb(x, z, 3.5, 2); }
    L.faroz = { x: -155, z: COAST - 9, name: 'Faroz (Yalı) Balıkçı Limanı' }; L.balikPazari = { x: hx - 4, z: COAST - 7, name: 'Balık Pazarı' }; }
  // ---- AKYAZI: Papara Park + Şehir Hastanesi
  { const cx = -470, cz = -105; const b = B(cx, cz); const fm = lambert('tsfacade', tsTex()); fm.side = THREE.DoubleSide;
    const ring = new THREE.CylinderGeometry(70, 72, 15, 48, 1, true); ring.scale(1, 1, 0.78); fm.transparent = true; const ringM = new THREE.Mesh(ring, fm); ringM.position.set(cx, 7.5, cz); ringM.castShadow = true; group.add(ringM);
    const roof = new THREE.RingGeometry(48, 72, 48, 1); roof.rotateX(-Math.PI / 2); roof.scale(1, 1, 0.78); const rm = lambert('tsroof', T.roofTex('metal', '#9aa6ae', 0)).clone(); rm.transparent = true; rm.side = THREE.DoubleSide; const roofM = new THREE.Mesh(roof, rm); roofM.position.set(cx, 15, cz); group.add(roofM); FADE.push({ cx, cz, r: 95, mats: [fm, rm] });
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(78, 50), new THREE.MeshLambertMaterial({ map: cv(128, 80, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#4f9a3a' : '#5aa844'; x.fillRect(i * 16, 0, 16, 80); } x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.strokeRect(4, 4, 120, 72); x.beginPath(); x.moveTo(64, 4); x.lineTo(64, 76); x.stroke(); x.beginPath(); x.arc(64, 40, 10, 0, 7); x.stroke(); x.strokeRect(4, 24, 14, 32); x.strokeRect(110, 24, 14, 32); }) })); pitch.rotation.x = -Math.PI / 2; pitch.position.set(cx, 0.08, cz); group.add(pitch);
    const stands = new THREE.Mesh(new THREE.RingGeometry(42, 66, 48, 3), new THREE.MeshLambertMaterial({ map: cv(64, 64, (x) => { for (let y = 0; y < 64; y += 4) { x.fillStyle = (y / 4) % 2 ? '#6e1a2e' : '#4aa3d9'; x.fillRect(0, y, 64, 4); } }), side: THREE.DoubleSide })); stands.rotation.x = -Math.PI / 2; stands.scale.set(1, 0.78, 1); stands.position.set(cx, 3, cz); group.add(stands);
    for (let a = 0; a < 48; a++) { const an = a / 48 * Math.PI * 2; addObb(cx + Math.cos(an) * 71, cz + Math.sin(an) * 71 * 0.78, 5.5, 1.5, -an + Math.PI / 2); }
    b.box(cx, 15, cz + 56.5, 26, 3, 0.4, { pz: lambert('ppsign', signTex('PAPARA PARK', '#6e1a2e', '#9fd4f5')) }, { uFixed: true, vFixed: true });
    L.papara = { x: cx, z: cz + 64, name: 'Papara Park' }; L.paparaC = { x: cx, z: cz }; L.gise = { x: cx + 30, z: cz + 62, name: 'Bilet Gişesi' };
    // Şehir hastanesi (Akyazı)
    apt(-340, -60, 52, 26, 6, { color: '#eef0f0', shop: 'ACİL', sign: 'Trabzon Şehir Hastanesi', signBg: '#a01e1e', awning: '#a01e1e' }); L.hospital = { x: -340, z: -60 - 16, name: 'Trabzon Şehir Hastanesi' }; L.ambulanceSpot = { x: -300, z: -78, a: 0 }; L.taxiSpot = { x: 12, z: -133.5, a: Math.PI / 2 };
    roadB.plane(M.parking, -330, H(-330, -105) + 0.1, -105, 70, 30, 6, 6); for (let k = 0; k < 6; k++) parkSpots.push({ x: -358 + k * 10, z: -105, a: 0 }); }
  // ---- LİMAN (doğu) + Forum AVM
  { for (let k = 0; k < 4; k++) { const x = 270 + k * 40; const b = B(x, COAST - 30); const cm = lambert('tzcrane', T.upperFacadeTex('metal', '#d9a03a', 0)); for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) b.box(x + ox, 0, COAST - 30 + oz, 0.7, 20, 0.7, { side: cm, top: cm }, { mu: 1, mv: 4 }); b.box(x, 20, COAST - 36, 3, 2, 30, { side: cm, top: cm }, { mu: 3, mv: 2 }); addObb(x, COAST - 30, 3.5, 3.5); }
    roadB.plane(M.conc, 330, 0.03, COAST - 30, 200, 40, 8, 8);
    const cc = ['#b8432f', '#2f6a8e', '#c9a646', '#3f7a4a', '#6e1a2e', '#4aa3d9']; for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) { const x = 250 + i * 6, z = -210 + j * 14; const n = 1 + ((r() * 3) | 0); for (let k = 0; k < n; k++) { const c = cc[(r() * 6) | 0]; B(x, z).box(x, H(x, z) + k * 2.6, z, 2.5, 2.6, 12, { side: lambert('tzc' + c, T.upperFacadeTex('metal', c, 1)), top: lambert('tzct' + c, T.roofTex('metal', c, 2)) }, { mu: 3, mv: 2.6, mt: 3 }); } addObb(x, z, 1.25, 6); }
    L.liman = { x: 300, z: COAST + 18, name: 'Trabzon Limanı' };
    apt(390, -60, 70, 40, 3, { color: '#c8ccd2', shop: 'FORUM', sign: 'Forum Trabzon', signBg: '#2f4a7a' }); L.forum = { x: 390, z: -60 - 22, name: 'Forum Trabzon AVM' }; }
  // ---- BOZTEPE seyir tepesi & çay bahçesi
  { const x = 140, z = 318; L.boztepe = { x, z, name: 'Boztepe Seyir Terası' }; const b = B(x, z); roadB.plane(M.plaza, x, H(x, z) + 0.15, z, 40, 22, 6, 6);
    for (let k = 0; k < 8; k++) { const px = x - 15 + (k % 4) * 10, pz = z - 4 + Math.floor(k / 4) * 8; b.box(px, H(px, pz), pz, 1.4, 0.75, 1.4, { side: M.wood, top: M.wood }, { mu: 1, mv: 1 }); }
    L.jackHomeTz = { x: 125, z: 170, name: 'Boztepe\'deki Ev' }; woodHouse(125, 180, { w: 11, d: 9, color: '#9a6a44' }); }
  // ağaçlar yamaçlarda
  { const mtx = new THREE.Matrix4(); for (let k = 0; k < 260; k++) { const x = -600 + r() * 1200, z = -100 + r() * 470; if (roadDist(x, z) < 15) continue; if (statics.query(x, z, 4, []).length) continue; const y = H(x, z), s = 0.8 + r() * 0.6; B(x, z).geom(M.bark, new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 3 * s, 6), mtx.makeTranslation(x, y + 1.5 * s, z)); B(x, z).geom(M.foliage[(r() * 4) | 0], new THREE.IcosahedronGeometry(2.4 * s, 1), mtx.makeTranslation(x, y + 4.2 * s, z)); addCircle(x, z, 0.5 * s, 'tree'); } }
  L.yaylaExit = { x: -100, z: 350, name: 'Maçka / Yayla Yolu' }; L.airport = { x: 560, z: COAST + 5, name: 'Havalimanı Yolu' };
  for (const [x, z] of [[0, COAST - 40], [0, 395], [-635, 0], [635, 0]]) addObb(x, z, x ? 6 : 700, x ? 700 : 6, 0, 'edge');
  for (const n of nodes) if (r() < 0.3 && n.z > COAST + 20) parkSpots.push({ x: n.x + 20, z: n.z - 5.2, a: Math.PI / 2 });
  roadB.build(group, { castShadow: false }); for (const b of chunks.values()) b.build(group);
  const pg = new THREE.Group(); poolB.build(pg, { castShadow: false }); pg.children.forEach(m => { m.castShadow = m.receiveShadow = false; m.renderOrder = 2; }); group.add(pg);
  function onRoad(x, z) { for (const [x0, z0, x1, z1] of roads) { const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz; const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2)); if (Math.hypot(x0 + dx * t - x, z0 + dz * t - z) < 7) return true; } return false; }
  const zones = [
    { id: 'faroz', name: 'Faroz (Yalı)', x0: -200, x1: -40, z0: COAST - 30, z1: -128, gang: 'yali' },
    { id: 'erdogdu', name: 'Erdoğdu', x0: -300, x1: -150, z0: -120, z1: 240, gang: 'tepe' },
    { id: 'merkez', name: 'Ortahisar Merkez', x0: -150, x1: 220, z0: -120, z1: 120, gang: null },
    { id: 'boztepe', name: 'Boztepe', x0: -20, x1: 260, z0: 120, z1: 380, gang: null },
    { id: 'akyazi', name: 'Akyazı', x0: -620, x1: -300, z0: COAST - 30, z1: 380, gang: null },
    { id: 'liman', name: 'Liman & Doğu', x0: 220, x1: 620, z0: COAST - 30, z1: 380, gang: null },
  ];
  return {
    name: 'trabzon', fade: FADE, roads, group, statics, nodes, sidewalkSegs, lamps, L, parkSpots, mosques, zones, heightAt: H, onRoad, camYaw: Math.PI, fogScale: 0.85,
    surfaceAt: (x, z) => onRoad(x, z) ? 'road' : z < COAST + 18 ? 'sand' : 'grass',
    paintMap: (g, ox, oz, W, Hh) => { g.fillStyle = '#6f9a58'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#5aa0b8'; g.fillRect(0, 0, W, oz + COAST - 8); g.fillStyle = '#e2cfa2'; g.fillRect(0, oz + COAST - 8, W, 12); },
    water: sea, lighthouse: null, bounds: { x0: -620, x1: 620, z0: COAST - 40, z1: 390 },
  };
}

// ======================================================================= YAYLA
export function buildYayla(scene) {
  initMaterials();
  const group = new THREE.Group(); scene.add(group); const statics = new StaticGrid(24); const b = new Batcher(), rb = new Batcher(); const r = T.rng(19); const L = {}; const mosques = [];
  const addObb = (x, z, hx, hz) => statics.add({ type: 'obb', x, z, hx, hz, a: 0, tag: 'bld' }); const addCircle = (x, z, rad) => statics.add({ type: 'circle', x, z, r: rad, tag: 'tree' });
  const H = (x, z) => { let h = (z + 320) * 0.16 + 6 * Math.sin(x * 0.012) * Math.cos(z * 0.01); h -= 14 * gauss(x, z, 140, 210, 55); if (z > 160) h = Math.max(h, 86 + 0 * x) - (z > 160 ? 0 : 0); return Math.max(0, h); };
  group.add(makeTerrain(H, -420, 420, -340, 340, 6, M.grass, 10));
  const lake = new THREE.Mesh(new THREE.CircleGeometry(48, 40), M.water); lake.rotation.x = -Math.PI / 2; lake.position.set(140, H(140, 210) + 0.4, 210); group.add(lake); addCircle(140, 210, 44);
  // virajlı yol (serpantin)
  const pts = [[0, -330], [0, -260], [-120, -210], [110, -150], [-110, -90], [100, -30], [-90, 30], [60, 90], [-20, 140], [20, 175]];
  const nodes = pts.map(([x, z], i) => ({ x, z, links: [], id: i })); for (let i = 0; i < pts.length - 1; i++) { nodes[i].links.push(i + 1); nodes[i + 1].links.push(i); strip(rb, M.road, H, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 12, 0.06); }
  // bariyerler (yol kenarı korkuluk) ve ağaçlar
  const mtx = new THREE.Matrix4(); const pine = new THREE.ConeGeometry(2.6, 8, 8), trunk = new THREE.CylinderGeometry(0.3, 0.45, 4, 6);
  const nearRoad = (x, z) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz; const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2)); if (Math.hypot(x0 + dx * t - x, z0 + dz * t - z) < 12) return true; } return false; };
  for (let k = 0; k < 700; k++) { const x = (r() - .5) * 820, z = -330 + r() * 660; if (nearRoad(x, z) || (z > 150 && Math.abs(x - 10) < 110 && z < 300) || Math.hypot(x - 140, z - 210) < 56) continue; const y = H(x, z), s = 0.8 + r() * 0.8; b.geom(M.bark, trunk, mtx.makeTranslation(x, y + 2, z)); b.geom(M.foliage[(r() * 4) | 0], pine, mtx.compose(new THREE.Vector3(x, y + 7 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s))); addCircle(x, z, 0.6 * s); }
  // köy
  const stoneM = lambert('tzstone2', stoneTex()), roof = M.shingles[2];
  const house = (cx, cz, w = 9, d = 8, col = '#7a4e32') => { const y = H(cx, cz); b.box(cx, y - 1.5, cz, w, 3.5, d, { side: stoneM, top: stoneM }, { mu: 4, mv: 2 }); const wm = litMat('yw' + col, T.sidingTex(col, 3, false), T.sidingTex(col, 3, false, true)); b.box(cx, y + 2, cz, w, 3, d, { side: wm }, { mu: 4, mv: 3 }); b.box(cx, y + 5, cz, w + 1, 0.6, d + 1, { side: roof, top: roof }, { mu: 4, mv: 1, mt: 4 }); addObb(cx, cz, w / 2, d / 2); };
  const vx = 10, vz = 220; for (let k = 0; k < 9; k++) house(vx - 70 + (k % 3) * 40 + (r() - .5) * 8, vz - 50 + Math.floor(k / 3) * 34, 9, 8, ['#7a4e32', '#8a5a3a', '#6e4a30'][k % 3]);
  // serender (ayaklı ahşap ambar)
  const ser = (x, z) => { const y = H(x, z); for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) b.box(x + ox, y, z + oz, 0.4, 2.4, 0.4, { side: M.wood, top: M.wood }, { mu: 1, mv: 1 }); b.box(x, y + 2.4, z, 4.4, 0.25, 4.4, { side: M.darkMetal, top: M.darkMetal }); b.box(x, y + 2.65, z, 4, 2.4, 4, { side: lambert('serW', T.sidingTex('#6a4628', 1, false)) }, { mu: 4, mv: 2.4 }); b.box(x, y + 5.05, z, 5, 0.5, 5, { side: roof, top: roof }, { mu: 4, mv: 1, mt: 4 }); addObb(x, z, 2.2, 2.2); };
  ser(vx + 70, vz - 30); ser(vx - 95, vz + 30); L.serender = { x: vx + 70, z: vz - 25, name: 'Serender' };
  // köy camisi (ahşap minareli)
  { const x = vx + 10, z = vz + 45, y = H(x, z); const wm = lambert('kcw', T.sidingTex('#e8e0d0', 0, false)); b.box(x, y - 1, z, 12, 7, 12, { side: wm, top: roof }, { mu: 4, mv: 3 }); b.box(x, y + 6, z, 13, 1, 13, { side: roof, top: roof }, { mu: 4, mv: 1 }); b.geom(M.wood, new THREE.CylinderGeometry(0.8, 0.9, 14, 8), mtx.makeTranslation(x + 7.5, y + 7, z + 5)); b.geom(roof, new THREE.ConeGeometry(1, 3, 8), mtx.makeTranslation(x + 7.5, y + 15.5, z + 5)); addObb(x, z, 6, 6); mosques.push({ name: 'Köy Camii', x, z, court: { x, z: z - 9 }, door: { x, z: z - 8 }, r: 14 }); }
  // düğün alanı (çayır + bayraklar)
  L.dugun = { x: vx - 40, z: vz + 70, name: 'Düğün Alanı' }; rb.plane(M.grass, L.dugun.x, H(L.dugun.x, L.dugun.z) + 0.1, L.dugun.z, 30, 24, 6, 6);
  L.koy = { x: 20, z: 175, name: 'Yayla Köyü' }; L.findik = { x: -25, z: 140, name: 'Fındık Bahçesi' }; L.koyEvi = { x: vx - 30, z: vz - 6, name: 'Restore Edilecek Köy Evi' }; L.cityExit = { x: 0, z: -325, name: 'Şehre Dönüş Yolu' }; L.lake = { x: 140, z: 160, name: 'Göl' };
  for (const [x, z] of [[0, -350], [0, 350], [-430, 0], [430, 0]]) addObb(x, z, x ? 6 : 450, x ? 450 : 6);
  rb.build(group, { castShadow: false }); b.build(group);
  const sidewalkSegs = []; for (let i = 0; i < pts.length - 1; i++) sidewalkSegs.push({ ax: pts[i][0] + 8, az: pts[i][1], bx: pts[i + 1][0] + 8, bz: pts[i + 1][1] });
  const onRoad = (x, z) => nearRoad(x, z) && (() => { for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz; const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2)); if (Math.hypot(x0 + dx * t - x, z0 + dz * t - z) < 6) return true; } return false; })();
  return { name: 'yayla', group, statics, nodes, sidewalkSegs, lamps: [], L, parkSpots: [{ x: 30, z: 170, a: 0 }], mosques, zones: [], heightAt: H, onRoad, camYaw: Math.PI, fogScale: 0.32, surfaceAt: (x, z) => onRoad(x, z) ? 'road' : 'grass', paintMap: (g, ox, oz, W, Hh) => { g.fillStyle = '#3f6a32'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#5aa0b8'; g.beginPath(); g.arc(ox + 140, oz + 210, 48, 0, 7); g.fill(); }, water: lake, lighthouse: null, bounds: { x0: -420, x1: 420, z0: -340, z1: 340 } };
}
