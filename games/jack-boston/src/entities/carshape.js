// GERÇEKÇİ ARAÇ KABUĞU — matematiksel modelleme
//  • Gövde ("tub"): uzunluk boyunca N kesit; her kesit bir SÜPERELİPS |x/a|^n + |y/b|^n = 1 (n≈4–6: yuvarlatılmış kutu).
//  • Yan profil: kontrol noktalarından geçen Catmull-Rom spline → kaput, ön cam tabanı, bel çizgisi, bagaj, kuyruk yükseklikleri.
//  • Çamurluk kemeri: tekerlek merkezi etrafında daire denklemi y = cy + √(R² − (z−wz)²) ile alt hattın yükseltilmesi.
//  • Kabin (greenhouse): ayrı loft; tavan çizgisi spline, kesitler yukarı doğru daralan (tumblehome) yarım süperelips.
//    Cam ve tavan aynı ağda: tavan köşeleri boya rengini, diğerleri koyu cam rengini taşır (vertex color).
import * as THREE from 'three';

// u: 0 = ön tampon, 1 = arka tampon. Yükseklikler metre (yerden). ws: ön cam tabanı→tavan başı, roof: tavan bitişi, rw: arka cam tabanı.
export const SHAPES = {
  sedan: { top: [[0, .62], [.05, .76], [.27, .9], [.33, .96], [.7, .97], [.86, .95], [.97, .86], [1, .7]], clear: .2, ws: [.32, .45], roof: .7, rw: .82, roofH: 1.42, n: 5, cab: .86, tum: .78 },
  taxi: 'sedan', police: 'sedan',
  hatch: { top: [[0, .62], [.05, .76], [.25, .88], [.32, .93], [.85, .95], [.97, .9], [1, .78]], clear: .2, ws: [.3, .44], roof: .82, rw: .97, roofH: 1.45, n: 5, cab: .87, tum: .8 },
  compact: { top: [[0, .66], [.06, .8], [.22, .92], [.28, .96], [.88, .98], [.98, .94], [1, .82]], clear: .2, ws: [.26, .38], roof: .86, rw: .985, roofH: 1.55, n: 4.5, cab: .9, tum: .82 },
  coupe: { top: [[0, .56], [.06, .7], [.33, .84], [.4, .9], [.72, .92], [.9, .9], [.98, .8], [1, .66]], clear: .18, ws: [.38, .52], roof: .64, rw: .9, roofH: 1.3, n: 5.5, cab: .82, tum: .74 },
  sports: { top: [[0, .44], [.06, .58], [.35, .74], [.42, .8], [.75, .86], [.93, .86], [1, .7]], clear: .14, ws: [.4, .56], roof: .66, rw: .92, roofH: 1.13, n: 6, cab: .8, tum: .7 },
  muscle: { top: [[0, .66], [.04, .8], [.38, .9], [.45, .94], [.76, .95], [.9, .94], [.98, .86], [1, .72]], clear: .2, ws: [.44, .56], roof: .7, rw: .84, roofH: 1.32, n: 6, cab: .82, tum: .76 },
  classic: { top: [[0, .7], [.04, .84], [.3, .93], [.35, .98], [.68, 1], [.88, .99], [.98, .9], [1, .78]], clear: .24, ws: [.34, .44], roof: .68, rw: .8, roofH: 1.5, n: 7, cab: .86, tum: .86 },
  wagon: { top: [[0, .62], [.05, .76], [.25, .9], [.31, .95], [.9, .98], [.98, .92], [1, .8]], clear: .2, ws: [.3, .43], roof: .93, rw: .985, roofH: 1.46, n: 5, cab: .87, tum: .82 },
  suv: { top: [[0, .86], [.05, 1.0], [.25, 1.12], [.3, 1.16], [.9, 1.18], [.98, 1.12], [1, 1.0]], clear: .34, ws: [.3, .41], roof: .92, rw: .985, roofH: 1.86, n: 6, cab: .9, tum: .86 },
  jeep: { top: [[0, .9], [.03, 1.04], [.26, 1.1], [.3, 1.12], [.97, 1.12], [1, 1.02]], clear: .4, ws: [.3, .33], roof: .95, rw: .985, roofH: 1.9, n: 9, cab: .94, tum: .95 },
  minivan: { top: [[0, .72], [.05, .86], [.16, .98], [.2, 1.02], [.92, 1.06], [.99, 1.0], [1, .9]], clear: .22, ws: [.18, .36], roof: .92, rw: .99, roofH: 1.78, n: 5, cab: .9, tum: .86 },
  van: { top: [[0, .78], [.04, .92], [.12, 1.0], [.16, 1.04], [.97, 1.08], [1, 1.0]], clear: .26, ws: [.14, .26], roof: .97, rw: .99, roofH: 2.15, n: 7, cab: .95, tum: .93 },
  ambulance: 'van',
  pickup: { top: [[0, .8], [.04, .94], [.24, 1.02], [.28, 1.05], [.97, 1.05], [1, .96]], clear: .32, ws: [.28, .38], roof: .5, rw: .56, roofH: 1.78, n: 6, cab: .9, tum: .86, bed: [.6, .99] },
  limo: { top: [[0, .62], [.04, .76], [.2, .9], [.24, .96], [.8, .97], [.9, .95], [.98, .86], [1, .7]], clear: .2, ws: [.24, .32], roof: .8, rw: .87, roofH: 1.42, n: 6, cab: .86, tum: .8 },
  hotrod: { top: [[0, .74], [.04, .9], [.4, .96], [.46, .98], [.8, .98], [.94, .92], [1, .78]], clear: .2, ws: [.48, .55], roof: .7, rw: .8, roofH: 1.3, n: 5, cab: .8, tum: .8 },
  convertible: { top: [[0, .56], [.06, .7], [.32, .84], [.38, .9], [.78, .92], [.92, .9], [.99, .78], [1, .66]], clear: .18, ws: [.38, .45], roof: .45, rw: .46, roofH: 1.18, n: 5.5, cab: .84, tum: .76, open: true },
  bus: { top: [[0, 1.0], [.02, 1.1], [.98, 1.1], [1, 1.0]], clear: .4, ws: [.04, .07], roof: .97, rw: .995, roofH: 3.05, n: 10, cab: .99, tum: .97 },
};
export const shapeFor = (kind) => { let s = SHAPES[kind]; if (typeof s === 'string') s = SHAPES[s]; return s || null; };

// Catmull-Rom (merkezcil olmayan) — u değerine göre yükseklik
function spline(pts) {
  return (u) => {
    u = Math.max(0, Math.min(1, u)); let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const t = (u - p1[0]) / Math.max(1e-6, p2[0] - p1[0]), t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  };
}
const sgnPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function gridGeometry(N, M, fn, colorFn, closed) {
  const pos = [], col = [], idx = []; const cols = closed ? M : M + 1;
  for (let i = 0; i <= N; i++) for (let j = 0; j < cols; j++) { const [x, y, z] = fn(i, j); pos.push(x, y, z); const c = colorFn ? colorFn(i, j, x, y, z) : [1, 1, 1]; col.push(c[0], c[1], c[2]); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * cols + j, b = i * cols + (closed ? (j + 1) % M : j + 1), c = a + cols, d = b + cols; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}

// Gövde + kabin geometrisi üret. livery: (u, ySide, side) → [r,g,b] çarpan (polis iki renk, taksi şeridi vb.)
export function buildShell(kind, W, L, wheelR, wheelZ, livery) {
  const S = shapeFor(kind); const T = spline(S.top); const hw0 = W / 2; const N = 34, M = 28;
  const wheels = wheelZ.map(z => ({ z, cy: wheelR, R: wheelR + 0.08 }));
  const bottom = (u) => { const z = L / 2 - u * L; let b = S.clear; for (const w of wheels) { const dz = z - w.z; if (Math.abs(dz) < w.R) b = Math.max(b, w.cy + Math.sqrt(w.R * w.R - dz * dz) * 0.92); } return b; };
  const halfW = (u) => hw0 * (1 - 0.16 * Math.pow(Math.abs(2 * u - 1), 9)) * (1 - 0.05 * Math.pow(Math.abs(2 * u - 1), 3));
  const n = S.n, pe = 2 / n;
  // GÖVDE
  const body = gridGeometry(N, M, (i, j) => {
    const u = i / N, z = L / 2 - u * L; let top = T(u); if (S.bed && u > S.bed[0] && u < S.bed[1]) top = Math.min(top, 0.98);
    let bot = bottom(u); if (bot > top - 0.12) bot = top - 0.12; const mid = (top + bot) / 2, hh = (top - bot) / 2, hw = halfW(u);
    const th = j / M * Math.PI * 2; let x = hw * sgnPow(Math.cos(th), pe), y = mid + hh * sgnPow(Math.sin(th), pe);
    // uçları top-down'da yuvarlat (burun/kuyruk): yan kenarları içeri kıvır
    return [x, y, z];
  }, (i, j, x, y, z) => livery ? livery(i / N, y, x) : [1, 1, 1], true);
  capEnds(body, N, M);
  body.computeVertexNormals();
  // KABİN
  let cab = null, roofIdx = [];
  if (!S.open || true) {
    const a = S.ws[0], b = S.ws[1], c = S.roof, d = S.rw; const CN = 22, CM = 16;
    const R = S.open ? spline([[a, T(a)], [b, S.roofH], [b + 0.015, T(b + 0.015) + 0.02]]) : spline([[a, T(a) - 0.01], [a + (b - a) * 0.55, T(a) + (S.roofH - T(a)) * 0.78], [b, S.roofH], [c, S.roofH - 0.02], [c + (d - c) * 0.5, T(d) + (S.roofH - T(d)) * 0.62], [d, T(d) - 0.01]]);
    const u0 = a, u1 = S.open ? b + 0.015 : d;
    cab = gridGeometry(CN, CM, (i, j) => {
      const u = u0 + (u1 - u0) * i / CN, z = L / 2 - u * L; const base = T(u) - 0.03, top = Math.max(base + 0.005, R(u)); const hwB = halfW(u) * S.cab, hwT = hwB * S.tum;
      const ph = j / CM * Math.PI; const cx = Math.cos(ph), sy = Math.sin(ph); const yy = sgnPow(sy, 0.45); const w = hwB + (hwT - hwB) * yy;
      return [w * sgnPow(cx, 0.45), base + (top - base) * yy, z];
    }, (i, j) => { const u = u0 + (u1 - u0) * i / CN; const ph = j / CM * Math.PI; const roof = !S.open && Math.sin(ph) > 0.86 && u > b + 0.005 && u < S.roof + 0.004; return roof ? [-1, -1, -1] : [1, 1, 1]; }, false);
    const cc = cab.attributes.color; for (let k = 0; k < cc.count; k++) if (cc.getX(k) < 0) roofIdx.push(k);
    cab.computeVertexNormals();
  }
  return { body, cab, roofIdx, T, S, halfW, frontY: T(0.02), rearY: T(0.98), roofY: S.roofH, roofZ: L / 2 - (S.ws[1] + S.roof) / 2 * L };
}
function capEnds(g, N, M) {
  // burun ve kuyruk uçlarını üçgen yelpazesiyle kapat
  const p = g.attributes.position, c = g.attributes.color, pos = Array.from(p.array), col = Array.from(c.array), idx = Array.from(g.index.array);
  for (const [ring, flip] of [[0, true], [N, false]]) {
    let cx = 0, cy = 0, cz = 0; for (let j = 0; j < M; j++) { const k = ring * M + j; cx += p.getX(k); cy += p.getY(k); cz += p.getZ(k); }
    const ci = pos.length / 3; pos.push(cx / M, cy / M, cz / M); col.push(c.getX(ring * M), c.getY(ring * M), c.getZ(ring * M));
    for (let j = 0; j < M; j++) { const a = ring * M + j, b = ring * M + (j + 1) % M; if (flip) idx.push(ci, b, a); else idx.push(ci, a, b); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
}

// Paylaşılan ortam yansıması (gökyüzü/ufuk/zemin gradyanı) — boyalı yüzeylere parlak yansıma verir
let ENV = null;
export function envTexture() {
  if (ENV) return ENV; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#4a6584'); g.addColorStop(0.45, '#9aaabb'); g.addColorStop(0.5, '#d8d2c6'); g.addColorStop(0.53, '#3a3835'); g.addColorStop(1, '#151413');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128); x.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 6; i++) x.fillRect(20 + i * 40, 30 + (i % 2) * 8, 18, 3);
  ENV = new THREE.CanvasTexture(c); ENV.mapping = THREE.EquirectangularReflectionMapping; ENV.colorSpace = THREE.SRGBColorSpace; return ENV;
}
export function paintMaterial(color, finish = 1) { return new THREE.MeshPhongMaterial({ color: new THREE.Color(color), shininess: 80 * finish, specular: 0x555555, envMap: envTexture(), reflectivity: 0.1 * finish, combine: THREE.MixOperation, vertexColors: true }); }
export function glassMaterial() { return new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 70, specular: 0x666666, envMap: envTexture(), reflectivity: 0.09, combine: THREE.MixOperation, vertexColors: true }); }
