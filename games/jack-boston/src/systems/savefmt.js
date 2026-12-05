// Kayıt biçimi: sürüm, göç (migration), doğrulama ve normalleştirme.
// Saf modül (DOM/three yok) — tarayıcıda main.js, Node'da testler kullanır.
// Şema belgesi: config/save_schema.json (v2).

export const SAVE_VER = 2;
export const AGE = { 1: 16, 2: 16, 3: 18, 4: 20, 5: 22, 6: 24, 7: 25, 8: 26, 9: 28, 10: 30 };
export const MAX_ACT = 11; // 11 = Trabzon sonrası serbest dolaşım

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonNegInt = (v, d = 0) => { const n = Math.floor(+v); return Number.isFinite(n) && n >= 0 ? n : d; };

// Yüklenebilir mi? (bozuk/başka oyunun verisi elenir)
export function validSave(d) {
  if (!isObj(d) || !isObj(d.story)) return false;
  const act = +d.story.act;
  return Number.isInteger(act) && act >= 1 && act <= MAX_ACT;
}

// Eski sürümleri günceller ve alan tiplerini düzeltir. Girdiyi değiştirmez, yeni nesne döner.
export function migrate(src) {
  if (!validSave(src)) return null;
  const d = JSON.parse(JSON.stringify(src));
  const v = parseInt(d.version) || 1;
  d.player = isObj(d.player) ? d.player : {};
  if (v < 2) { d.player.age = AGE[d.story.act] || 16; d.player.mag = isObj(d.player.mag) ? d.player.mag : {}; }
  d.version = SAVE_VER;
  const s = d.story;
  s.act = +s.act;
  s.missionIndex = nonNegInt(s.missionIndex);
  s.queued = !!s.queued;
  s.choices = isObj(s.choices) ? s.choices : {};
  s.extra = isObj(s.extra) ? s.extra : {};
  const p = d.player;
  p.money = nonNegInt(p.money, 0);
  p.peaceRep = Number.isFinite(+p.peaceRep) ? +p.peaceRep : 50;
  p.streetRep = Number.isFinite(+p.streetRep) ? +p.streetRep : 10;
  p.owned = isObj(p.owned) ? p.owned : Object.fromEntries((Array.isArray(p.weapons) ? p.weapons : ['fists']).map(w => [w, true]));
  const ammo = isObj(p.ammo) ? p.ammo : {};
  p.ammo = Object.fromEntries(Object.entries(ammo).map(([k, n]) => [k, nonNegInt(n)]));
  if (!isObj(p.mag)) p.mag = {};
  d.memories = Array.isArray(d.memories) ? d.memories : [];
  if (d.world !== undefined && typeof d.world !== 'string') delete d.world;
  return d;
}

// Şema uyumluluk denetimi (testler ve geliştirici modu için): hata listesini döner, boş liste = geçerli
export function checkSave(d) {
  const e = [];
  if (!isObj(d)) return ['kayıt bir nesne değil'];
  if (d.version !== SAVE_VER) e.push(`version ${SAVE_VER} olmalı (${d.version})`);
  if (!Number.isFinite(d.savedAt)) e.push('savedAt sayı olmalı');
  if (!validSave(d)) e.push('story.act 1–' + MAX_ACT + ' arası tam sayı olmalı');
  else {
    if (!Number.isInteger(d.story.missionIndex) || d.story.missionIndex < 0) e.push('story.missionIndex ≥0 tam sayı olmalı');
    if (typeof d.story.queued !== 'boolean') e.push('story.queued boolean olmalı');
    if (!isObj(d.story.choices)) e.push('story.choices nesne olmalı');
    if (!isObj(d.story.extra)) e.push('story.extra nesne olmalı');
  }
  const p = d.player;
  if (!isObj(p)) e.push('player nesne olmalı');
  else {
    if (!Number.isFinite(p.money) || p.money < 0) e.push('player.money ≥0 sayı olmalı');
    if (!isObj(p.owned)) e.push('player.owned nesne olmalı');
    if (!isObj(p.ammo) || Object.values(p.ammo).some(n => !Number.isFinite(n) || n < 0)) e.push('player.ammo ≥0 sayılardan oluşmalı');
  }
  if (!Array.isArray(d.memories)) e.push('memories dizi olmalı');
  return e;
}

// Yeni oyunun başlangıç hikâye durumu (önceki kayıttan hiçbir şey taşınmaz)
export function freshStory() {
  return { chapter: 1, choices: { oakridgeNightRace: null, tommyRevenge: null, vinceFate: null }, peaceRep: 50, streetRep: 10, hasSimenaPhoto: false, memories: [], garage: [], queuedChapter: null };
}
