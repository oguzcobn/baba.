/* DOKSAN — lig kuralları (veri; motor ve arayüz buradan okur).
   Kotalar oyunun sadeleştirilmiş kurallarıdır, TFF talimatının birebir kopyası değildir:
   her sezon Süper Lig ↔ 1. Lig arasında 3, 1. Lig ↔ 2. Lig grupları arasında 3 kulüp yer değiştirir. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {};
  const LEAGUES = {
    TUR_SL:         { system: 'TUR', tier: 1, size: 18, direct: 0, playoff: null,   relegate: 3, europe: ['UEFA_UCL', 'UEFA_UCL', 'UEFA_UEL', 'UEFA_UECL'] },
    TUR_1L:         { system: 'TUR', tier: 2, size: 18, direct: 2, playoff: [3, 7], relegate: 3 },
    TUR_2L_BEYAZ:   { system: 'TUR', tier: 3, size: 18, direct: 1, playoff: [2, 5], relegate: 0 },
    TUR_2L_KIRMIZI: { system: 'TUR', tier: 3, size: 18, direct: 1, playoff: [2, 5], relegate: 0 },
    // Avrupa ligleri kendi kapalı sistemleri: alt lig verisi olmadığı için yükselme/düşme yok
    en: { system: 'en', tier: 1, size: 20 }, es: { system: 'es', tier: 1, size: 20 }, it: { system: 'it', tier: 1, size: 20 },
    de: { system: 'de', tier: 1, size: 18 }, fr: { system: 'fr', tier: 1, size: 18 }
  };
  const league = id => Object.assign({ id, system: id, tier: 1, size: 0, direct: 0, playoff: null, relegate: 0, europe: [] }, LEAGUES[id] || {});
  const system = sys => Object.keys(LEAGUES).filter(k => LEAGUES[k].system === sys);
  // puan tablosunda sıranın anlamı: direct | playoff | europe | relegation | ''
  function zone(id, rank, n) {
    const L = league(id);
    if (rank <= L.direct) return 'direct';
    if (L.playoff && rank >= L.playoff[0] && rank <= L.playoff[1]) return 'playoff';
    if (rank <= L.europe.length) return 'europe';
    return L.relegate && rank > n - L.relegate ? 'relegation' : '';
  }
  D.config = { VERSION: '0.12.1', SCHEMA: 3, LEAGUES, league, system, zone };
  if (typeof module !== 'undefined') module.exports = D.config;
})(typeof globalThis !== 'undefined' ? globalThis : this);
