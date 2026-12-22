/* DOKSAN — futbolcu motoru: 38 özellik, mevki ağırlıklı güç, gizli karakter, gelişim, gerileme, günlük form.
   Saf hesap. Özellikler oyunun kendi tahminidir; resmî veri değildir. Aynı ad+mevki+güç her zaman aynı profili verir. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {}, rand = D.random;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), r1 = x => Math.round(x * 10) / 10;
  // kısa anahtar: [grup, taban sapma yok] — sıra kayıtta kullanılır, DEĞİŞTİRME (yalnız sona ekle)
  const GROUPS = {
    tek: ['fin', 'pas', 'fir', 'dri', 'cro', 'hea', 'tac', 'tec', 'lon', 'fre', 'pen', 'bal'],
    zih: ['dec', 'vis', 'com', 'con', 'lea', 'det', 'tea', 'ant', 'pos', 'agg', 'wor', 'cre'],
    fiz: ['acc', 'spd', 'sta', 'str', 'agi', 'bln', 'jum', 'nat'],
    kal: ['ref', 'han', 'one', 'aer', 'dis', 'cmd']
  };
  const KEYS = Object.values(GROUPS).flat(), IX = Object.fromEntries(KEYS.map((k, i) => [k, i])), groupOf = Object.fromEntries(Object.entries(GROUPS).flatMap(([g, l]) => l.map(k => [k, g])));
  // OVR = Σ(özellik × ağırlık) / Σ(ağırlık)
  const W = {
    KL: { ref: 10, han: 8, one: 6, aer: 6, cmd: 5, dis: 3, pos: 5, con: 4, com: 3, dec: 3, agi: 4, jum: 2, ant: 3 },
    ST: { tac: 9, pos: 9, hea: 7, str: 7, ant: 6, con: 5, jum: 5, dec: 5, com: 4, agg: 2, spd: 4, pas: 3, acc: 2, bal: 2, lea: 1 },
    BK: { tac: 7, cro: 5, spd: 7, acc: 6, sta: 7, pos: 5, wor: 5, ant: 4, pas: 4, dri: 3, fir: 3, dec: 3, tea: 2, agi: 2 },
    OS: { pas: 9, dec: 7, fir: 7, vis: 6, tec: 5, bal: 5, sta: 5, wor: 4, tea: 4, ant: 4, com: 4, tac: 4, cre: 3, lon: 2, pos: 2 },
    KN: { dri: 9, acc: 8, spd: 8, cro: 6, tec: 6, bal: 5, fir: 5, agi: 5, fin: 4, cre: 4, pas: 4, dec: 3, sta: 3, vis: 2 },
    FV: { fin: 11, com: 7, ant: 6, fir: 6, acc: 6, spd: 5, hea: 5, str: 5, dec: 4, tec: 4, jum: 3, bal: 3, pos: 3, lon: 2, dri: 2 }
  };
  // mevkinin doğal güçlü/zayıf yanları (güce göre sapma)
  const SHAPE = {
    KL: { tek: -38, zih: -6, fiz: -8, kal: 0, pas: -16, fir: -18, spd: -20, acc: -16, fin: -52, lea: 2 },
    ST: { tek: -14, zih: -5, fiz: -3, kal: -55, tac: 3, hea: 3, fin: -28, dri: -18, cro: -20, cre: -14, str: 4, jum: 3, spd: -5, fre: -26 },
    BK: { tek: -9, zih: -4, fiz: 1, kal: -56, tac: 1, cro: 1, spd: 4, acc: 3, sta: 5, hea: -10, fin: -20, str: -4, wor: 4, fre: -16 },
    OS: { tek: -4, zih: 1, fiz: -4, kal: -58, pas: 5, fir: 3, vis: 3, tac: -5, hea: -12, fin: -9, dec: 3, spd: -6, cro: -6 },
    KN: { tek: -3, zih: -6, fiz: 0, kal: -58, dri: 6, acc: 7, spd: 7, tac: -24, hea: -16, str: -10, agi: 5, cro: 2, fin: -4, pos: -14 },
    FV: { tek: -7, zih: -4, fiz: 0, kal: -58, fin: 6, com: 3, tac: -34, cro: -14, pas: -8, hea: 1, acc: 2, pos: -4, vis: -8, wor: -4 }
  };
  const PEAK = { KL: 31, ST: 29, OS: 28, FV: 28, BK: 27, KN: 26 }; // ortalama zirve yaşı; oyuncuya göre ±2
  const HID = ['tut', 'pro', 'sad', 'hir', 'uyu', 'sak', 'bas', 'buy']; // tutarlılık, profesyonellik, sadakat, hırs, uyum, sakatlığa yatkınlık, baskı, büyük maç (1–20)

  const seedOf = p => p.name + '|' + p.pos, gauss = r => (r() + r() + r() + r() - 2) * 1.72; // ≈ N(0,1)
  const TR = { SPEED_DRIBBLER: { dri: 9, spd: 8, acc: 7 }, FINESSE_SHOT: { tec: 7, lon: 9, fin: 4 }, PLAYMAKER: { pas: 8, vis: 10, cre: 7 }, AGGRESSIVE_TACKLER: { tac: 7, agg: 12 }, AERIAL_THREAT: { hea: 11, jum: 9, str: 4 }, FREEKICK_MASTER: { fre: 24, tec: 4 } };
  function ovr(at, pos) { const w = W[pos] || W.OS; let s = 0, t = 0; for (const k in w) { s += at[IX[k]] * w[k]; t += w[k]; } return s / t; }
  // güç değeri dışarıdan değişmişse (eski kayıt, olay kartı) özellikleri o güce taşır
  function fitTo(at, pos, r) { for (let i = 0; i < 12; i++) { const d = r - ovr(at, pos); if (Math.abs(d) < .05) break; for (let k = 0; k < at.length; k++) if (W[pos][KEYS[k]] || i === 0) at[k] = clamp(at[k] + d, 5, 99); } return at.map(r1); }
  function build(p) {
    const g = rand.create('özellik|' + seedOf(p)), S = SHAPE[p.pos] || SHAPE.OS, style = { tek: gauss(g) * 2, zih: gauss(g) * 2, fiz: gauss(g) * 2.5, kal: 0 }, age = p.age || 25, bonus = {};
    (D.traitsOf ? D.traitsOf(p) : []).forEach(t => Object.entries(TR[t] || {}).forEach(([k, v]) => { bonus[k] = v; }));
    return fitTo(KEYS.map(k => { const G = groupOf[k], aged = G === 'zih' ? (age - 26) * .5 : G === 'fiz' ? (26 - age) * .45 : 0; return clamp(p.r + (S[k] != null ? S[k] : S[G]) + (bonus[k] || 0) + style[G] + gauss(g) * 5 + clamp(aged, -5, 5), 8, 97); }), p.pos, p.r);
  }
  // p.at'i kurar ya da p.r ile uyumlar; değişiklik yoksa dokunmaz
  function sync(p) { if (!Array.isArray(p.at) || p.at.length !== KEYS.length || !p.at.every(Number.isFinite)) p.at = build(p); else if (Math.round(ovr(p.at, p.pos)) !== p.r) p.at = fitTo(p.at, p.pos, p.r); return p; }
  const get = (p, k) => p.at ? p.at[IX[k]] : build(p)[IX[k]];

  // özelliğin, aynı güç ve mevkideki ortalama oyuncuya göre farkı
  const edge = (p, k) => { const S = SHAPE[p.pos], s = S[k] != null ? S[k] : S[groupOf[k]]; return get(p, k) - (p.r + s); };
  const hidCache = new Map();
  function hidden(p) { const s = seedOf(p); let h = hidCache.get(s); if (!h) { const g = rand.create('gizli|' + s); h = Object.fromEntries(HID.map(k => [k, clamp(Math.round(11 + gauss(g) * 3.6), 1, 20)])); if (hidCache.size > 6000) hidCache.clear(); hidCache.set(s, h); } return h; }
  const peak = p => PEAK[p.pos] + (rand.hash('zirve|' + seedOf(p)) % 5) - 2;
  function personality(p) { const h = hidden(p), lea = get(p, 'lea'); if (h.pro >= 15 && h.hir >= 13) return 'ornek'; if (h.pro >= 15) return 'profesyonel'; if (lea >= p.r + 3 && h.bas >= 12) return 'lider'; if (h.hir >= 16) return 'hirsli'; if (h.sad >= 16) return 'sadik'; if (h.pro <= 6) return 'rahat'; if (h.bas <= 6) return 'gergin'; return 'dengeli'; }

  /* ---- gelişim ----
     Gelişim = YaşEğrisi × PotansiyelAçığı × Antrenman × OynamaSüresi × Teknik ekip × Profesyonellik × Kondisyon (haftalık OVR puanı) */
  const ageCurve = p => { const k = peak(p); return p.age >= k ? 0 : p.age <= 18 ? 1.15 : clamp(1.15 - (p.age - 18) / (k - 18) * .85, .3, 1.15); };
  function weekly(p, o) { // o: {train 0–5, played, focus, lent, coach .8–1.2, scale}
    const gap = p.pot - ovr(p.at, p.pos); if (gap <= .05) return 0;
    const time = o.lent ? 1.05 : o.played ? 1 : o.inj ? .1 : .4;
    return ageCurve(p) * gap * .009 * (1 + o.train * .1) * (time + (o.focus ? .55 : 0)) * (o.coach || 1) * (.7 + hidden(p).pro * .028) * clamp(.6 + p.cond / 220, .6, 1.05);
  }
  // antrenman türü hangi özelliklerin gelişeceğini belirler
  const TRAIN = { hucum: ['fin', 'lon', 'cro', 'dri', 'com', 'cre'], savunma: ['tac', 'pos', 'hea', 'ant', 'con', 'cmd', 'one'], top: ['pas', 'fir', 'tec', 'bal', 'vis', 'dec', 'dis'], fizik: ['sta', 'str', 'acc', 'spd', 'agi', 'jum', 'bln', 'nat'], dinlen: ['con', 'tea', 'nat'] };
  function grow(p, d, training) { // d OVR puanı kadar büyüt; dağılım mevki ağırlığı × antrenman × yaş
    const w = W[p.pos], T = TRAIN[training] || [], share = KEYS.map(k => (w[k] || 1) * (T.includes(k) ? 2.6 : 1) * (groupOf[k] === 'fiz' && p.age > 23 ? .5 : 1) * (groupOf[k] === 'kal' && p.pos !== 'KL' ? 0 : 1) * (p.at[IX[k]] > 94 ? .1 : p.at[IX[k]] > p.pot + 9 ? .3 : 1));
    let gain = 0, tw = 0; KEYS.forEach((k, i) => { if (w[k]) { gain += share[i] * w[k]; tw += w[k]; } }); const s = d / (gain / tw);
    p.at = p.at.map((v, i) => Math.round(clamp(v + share[i] * s, 5, 99) * 100) / 100); return apply(p);
  }
  function apply(p) { const was = p.r; p.r = Math.round(ovr(p.at, p.pos)); if (p.r > p.pot) p.pot = p.r; return p.r - was; }
  // sezon dönüşü: zirveyi geçen oyuncuda fizik düşer, tecrübe artar. Yıpranma (sakat geçen hafta) hızlandırır.
  function season(p, rng) {
    const r = rng || rand.next, past = p.age - peak(p), wear = clamp((p.wear || 0) / 30, 0, 1); if (past < 1) return 0;
    const nat = (get(p, 'nat') - 60) / 40, phys = clamp((past * .42 + .5 + wear * 1.6 - nat) * (.7 + r() * .6), 0, 4.5), tech = clamp((past - 3) * .45 * (.6 + r() * .8), 0, 3);
    p.at = p.at.map((v, i) => { const G = groupOf[KEYS[i]]; return Math.round(clamp(v - (G === 'fiz' ? phys * (KEYS[i] === 'str' ? .5 : 1) : G === 'tek' ? tech : G === 'kal' ? tech * 1.1 + phys * .25 : past > 6 ? tech * .5 : -.35), 5, 99) * 100) / 100; });
    const d = apply(p); p.pot = p.r; return d;
  }
  /* ---- o günkü performans (kalıcı güçten ayrı) ----
     Tutarsız oyuncu daha çok dalgalanır; büyük maç ve baskı karakteri önemli maçlarda devreye girer. */
  function day(p, o) { const h = hidden(p), r = o.rng || rand.next; return r1(clamp(gauss(r) * (3.1 - h.tut * .11) + (o.big ? (h.buy + h.bas - 22) * .09 : 0) + ((p.form && p.form.length ? p.form.reduce((a, b) => a + b, 0) / p.form.length : 6.7) - 6.7) * .5, -5, 5)); }
  const injuryRisk = p => (.55 + hidden(p).sak * .041) * (1 + clamp((p.wear || 0) / 40, 0, .6)), stamina = p => clamp(1.18 - (get(p, 'sta') - 50) * .006, .85, 1.2);
  // kart için altı eksen
  const AXES = { pace: ['acc', 'spd'], shooting: ['fin', 'lon', 'com', 'pen'], passing: ['pas', 'vis', 'cro', 'tec'], dribbling: ['dri', 'bal', 'agi', 'fir'], defending: ['tac', 'pos', 'ant', 'hea'], physical: ['str', 'sta', 'jum', 'agg'] };
  const axes = p => Object.fromEntries(Object.entries(AXES).map(([k, l]) => [k, Math.round(l.reduce((a, x) => a + get(p, x), 0) / l.length)]));
  D.player = { KEYS, GROUPS, IX, W, TRAIN, HID, ovr, build, sync, get, edge, hidden, peak, personality, ageCurve, weekly, grow, season, day, injuryRisk, stamina, axes };
  if (typeof module !== 'undefined') module.exports = D.player;
})(typeof globalThis !== 'undefined' ? globalThis : this);
