// GENESIS · Aşama 29 — Mekânsal hafıza (karakter başına; kural tabanlı)
// Her izlenebilir nesnenin SABİT kimliği vardır (örn. top-1). Konum yalnız karakter nesneyi GÖRDÜĞÜNDE güncellenir:
// nesne görülmeden taşınırsa karakter eski yeri "son gördüğüm yer" olarak anlatır. Rehberdeki sahne bilgisi buraya yazılmaz.

export const SPACE_KEY = 'genesis.space.29';
export const NAMES = ['GEN-01', 'Ulaş'];
const MOVE_EPS = 0.3, WRITE_GAP_MS = 15_000, NOW_MS = 2500;
const norm = (s) => String(s ?? '').trim().toLocaleLowerCase('tr');
const okNum = (v) => Number.isFinite(v) && Math.abs(v) < 100;
const fmtM = (v) => v.toFixed(1).replace('.', ',');
const clock = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const ago = (ms) => (ms < 90_000 ? `${Math.max(1, Math.round(ms / 1000))} sn önce` : ms < 5_400_000 ? `${Math.round(ms / 60_000)} dk önce` : `${Math.round(ms / 3_600_000)} sa önce`);
export const validEntry = (e) => e && /^[a-zçğıöşü0-9-]{2,24}$/.test(e.id) && (e.observer === 0 || e.observer === 1) && okNum(e.x) && okNum(e.z) && Number.isFinite(e.time) &&
  typeof e.desc === 'string' && e.desc.length <= 60 && (e.name === null || (typeof e.name === 'string' && e.name.length <= 30)) && typeof e.place === 'string' && e.place.length <= 60;

/** Görüntüdeki leke ↔ aday gövde eşlemesi: aynı renk ve izdüşümü lekenin kutusu içinde (±6 px); en yakın merkez kazanır. */
export function matchBlob(o, cands, pad = 6) {
  let best = null, bd = Infinity;
  const cx = o.l + o.W / 2, cy = o.t + o.H / 2;
  for (const c of cands) {
    if (c.color !== o.color || !Number.isFinite(c.px) || !Number.isFinite(c.py)) continue;
    if (c.px < o.l - pad || c.px > o.l + o.W + pad || c.py < o.t - pad || c.py > o.t + o.H + pad) continue;
    const d = Math.hypot(c.px - cx, c.py - cy); if (d < bd) { bd = d; best = c; }
  }
  return best;
}

export class SpaceMemory {
  constructor(storage, { now = () => Date.now(), place = () => 'bahçede' } = {}) {
    this.storage = storage; this.now = now; this.place = place; this.temp = false; this.lastWrite = 0;
    let d = null; try { d = JSON.parse(storage?.getItem(SPACE_KEY) || 'null'); } catch { d = null; }
    this.m = [new Map(), new Map()]; this.focus = [null, null];      // sohbette üzerinde konuşulan nesnenin kimliği
    for (const e of Array.isArray(d?.entries) ? d.entries : []) if (validEntry(e)) this.m[e.observer].set(e.id, e);
  }
  save(force = false) {
    const t = this.now(); if (!force && t - this.lastWrite < WRITE_GAP_MS) { this.dirty = true; return; }
    this.lastWrite = t; this.dirty = false;
    try { this.storage.setItem(SPACE_KEY, JSON.stringify({ v: 1, entries: [...this.m[0].values(), ...this.m[1].values()] })); this.temp = false; } catch { this.temp = true; }
  }
  /** Karakter nesneyi gördü: kimlik sabit, konum/zaman/gözlemci güncellenir. Ad yalnız öğretilmişse yazılır. */
  observe(who, { id, name = null, color, shape, x, z }) {
    if (!(who === 0 || who === 1) || !okNum(x) || !okNum(z)) return null;
    const t = this.now(), prev = this.m[who].get(id);
    const e = { id, observer: who, name: name ? String(name).slice(0, 30) : prev?.name ?? null, desc: `${norm(color)} ${norm(shape)} nesne`.slice(0, 60), x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, time: t, place: this.place(x, z), moved: prev ? Math.hypot(prev.x - x, prev.z - z) > MOVE_EPS : false, first: prev?.first ?? t };
    if (!validEntry(e)) return null;
    this.m[who].set(id, e);
    this.save(!prev || e.moved);                                         // yeni nesne ya da yer değişimi hemen yazılır
    return e;
  }
  find(who, query) {
    const q = norm(query); if (!q) return [];
    const list = [...this.m[who].values()];
    const byId = list.filter((e) => e.id === q);
    if (byId.length) return byId;
    const named = list.filter((e) => e.name && norm(e.name) === q);
    if (named.length) return named.sort((a, b) => b.time - a.time);
    return list.filter((e) => e.desc.includes(q) || (e.name && norm(e.name).includes(q))).sort((a, b) => b.time - a.time);
  }
  /** "X nerede?" — yalnız karakterin kendi gözlemi. Şu an görüyorsa "şu an", değilse "son gördüğüm yer". */
  where(who, query) {
    const hits = this.find(who, query);
    if (!hits.length) return null;
    const fi = hits.findIndex((h) => h.id === this.focus[who]);
    const t = this.now(), e = hits[fi >= 0 ? fi : 0], label = e.name ? `“${e.name}”` : `bir ${e.desc}`;
    const pos = `x ${fmtM(e.x)}, z ${fmtM(e.z)}`;
    const extra = hits.length > 1 ? (fi >= 0 ? ` Konuştuğumuz nesneyi söylüyorum; bu ada uyan ${hits.length - 1} nesne daha gördüm.` : ` Bu ada uyan ${hits.length} nesne gördüm; en son görüleni söylüyorum.`) : '';
    if (t - e.time < NOW_MS) return `${label} şu an görüş alanımda: ${e.place} (${pos}). Kimlik: ${e.id}.${extra}`;
    return `${label} için son gördüğüm yer: ${e.place} (${pos}), ${clock(e.time)} (${ago(t - e.time)}). O zamandan beri görmedim; yeri değişmiş olabilir. Kimlik: ${e.id}, gözlemci: ${NAMES[who]}.${extra}`;
  }
  setFocus(who, id) { if ((who === 0 || who === 1) && typeof id === 'string') this.focus[who] = id; }
  list(who) { return [...this.m[who].values()].sort((a, b) => b.time - a.time); }
}
