// GENESIS · Aşama 37 — Yeni alan: Trabzon kıyısından esinli küçük sahil yürüyüşü (veri ve kurallar; çizim Sahil37Scene.js'te)
// Bahçe ile sahil aynı dünyadadır: geçişte nesne kimlikleri, hareket ve hafıza değişmez; yalnız bulunulan alan değişir.

export const GARDEN = { name: 'bahçe', minX: -13.2, maxX: 13.2, minZ: -13.2, maxZ: 13.2 };
export const GATE = { name: 'sahil geçidi', minX: 13.0, maxX: 17.0, minZ: -0.85, maxZ: 0.85 };
export const SHORE = { name: 'sahil', minX: 16.8, maxX: 30.0, minZ: -3.6, maxZ: 3.6 };
export const AREAS = [GARDEN, GATE, SHORE];
export const WALL_X = 14.8, GAP = 1.2;     // doğu duvarındaki açıklık: z ∈ (−1,2; 1,2)

/** Gözlenebilir üç nesne ve bakış noktası. Renkler görme sisteminin ayırdığı bantlarda (Turuncu/Mavi/Mor). */
export const LANDMARKS37 = [
  { id: 'tekne', name: 'balıkçı teknesi', color: 'Mavi', x: 21.5, y: 0.25, z: -4.9, fact: 'Kıyıya bağlı mavi bir balıkçı teknesi. Denizde durduğu için yalnız kıyıdan bakılabilir.', topic: 'Balıkçı teknesi' },
  { id: 'masa', name: 'çay masası', color: 'Mor', x: 19.0, y: 0.55, z: 2.6, fact: 'Mor örtülü küçük bir çay masası; sahilde oturup denizi izlemek için.', topic: 'Çay' },
  { id: 'simit', name: 'can simidi', color: 'Turuncu', x: 24.5, y: 0.9, z: -3.45, fact: 'Direğe asılı turuncu can simidi; denize düşen birine atılır.', topic: 'Can simidi' },
];
export const VIEWPOINT = { id: 'seyir', name: 'seyir terası', x: 28.6, z: 0, fact: 'Sahilin ucundaki seyir terası; buradan deniz ve kıyıdaki yeşil tepeler görünür.', topic: 'Karadeniz' };
/** Nav30 için gidilebilir yeni yerler. */
export const PLACES37 = [
  { name: 'seyir terası', x: 28.4, z: 0, snap: 0.8 }, { name: 'sahil', x: 20, z: 0, snap: 1.0 },
  { name: 'çay masası', x: 19.0, z: 2.6, snap: 1.2 }, { name: 'can simidi', x: 24.5, z: -3.45, snap: 1.0 },
  { name: 'tekne', x: 21.5, z: -4.9, snap: 1.6 }, { name: 'bahçe', x: 8, z: 0, snap: 1.0 },
];

export function inRect(r, x, z) { return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ; }
export function areaOf(x, z) { return inRect(SHORE, x, z) ? 'sahil' : inRect(GATE, x, z) ? 'sahil geçidi' : inRect(GARDEN, x, z) ? 'bahçe' : null; }

/**
 * Hareket sınırı: yeni nokta bir alanın içindeyse kabul edilir. Değilse, önceki noktanın bulunduğu alanın sınırına
 * kırpılır (duvardan geçme yok, ışınlama yok). Önceki nokta da dışarıdaysa en yakın alana kırpılır.
 */
export function clampToAreas(nx, nz, ox, oz) {
  if (AREAS.some((r) => inRect(r, nx, nz))) return { x: nx, z: nz };
  const own = AREAS.find((r) => inRect(r, ox, oz));
  const cands = own ? [own] : AREAS;
  let best = null, bd = Infinity;
  for (const r of cands) { const x = Math.min(r.maxX, Math.max(r.minX, nx)), z = Math.min(r.maxZ, Math.max(r.minZ, nz)), d = Math.hypot(x - nx, z - nz); if (d < bd) { bd = d; best = { x, z }; } }
  return best;
}

/** Alan geçişlerini izler: her karakter için yalnız bahçe↔sahil değişiminde bir olay verir (geçitte titreşimde tekrar yok). */
export class AreaWatch {
  constructor() { this.area = [null, null]; }
  update(who, x, z) {
    const a = areaOf(x, z); if (!a || a === 'sahil geçidi') return null;
    const prev = this.area[who]; this.area[who] = a;
    if (!prev || prev === a) return null;
    return { who, from: prev, to: a };
  }
}

/** Mobilde uzak ayrıntı: yalnız "far" işaretli süsler 18 m'den uzaktaysa gizlenir; gözlenebilir nesneler hep görünür. */
export const FAR_DIST = 18;
export function showDetail({ mobile, dist, far, essential }) { return essential || !far || !mobile || dist <= FAR_DIST; }
