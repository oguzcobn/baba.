/* DOKSAN — kulüp ekonomisi. Saf hesap: haftalık gelir/gider kalemleri, kombine, vergi, kredi, taksit ve ayar.
   Birim M€ ve oyunun kendi küçük para ölçeği; rakamlar gerçek kulüp verisi değil denge varsayımıdır.
   Hedef: ligine uygun kadrosu olan kulüp transfersiz sezonu başa baş ya da küçük artıyla kapatır. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {}, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sum = o => Object.values(o).reduce((a, x) => a + x, 0), r2 = x => Math.round(x * 100) / 100;
  // sezonluk yayın, bilet fiyatı (€), mağaza katsayısı, sponsor/ödül çarpanı, sezonluk personel, haftalık bakım tabanı, deplasman, altyapı
  const TIER = {
    1: { tv: 4, price: 13, shop: .00145, spon: .5, prize: 1, staff: 4.2, base: .05, trip: .022, youth: .6 },
    2: { tv: 1.2, price: 8, shop: .0008, spon: .24, prize: .5, staff: 1.9, base: .032, trip: .013, youth: .3 },
    3: { tv: .3, price: 5.5, shop: .0005, spon: .14, prize: .25, staff: .9, base: .02, trip: .008, youth: .15 }
  };
  const SEASON_TICKET = .3, TAX = .2, AGENT = .05, INST = { now: .5, add: .06, weeks: 34 }, LOAN = { rate: .1, weeks: 51 };
  const tier = c => TIER[c.tier] || TIER[1];
  const crowd = c => c.cap * Math.min(1, .45 + c.pop / 140), gate = c => crowd(c) * tier(c).price / 1e6 * c.k; // tek iç saha maçının bilet geliri
  // c: { tier, k, pop, cap, weeks, fac:{train,med,stadium,scout}, wages, home, bye, won, disc, sold, sponsorWin }
  function week(c) {
    const T = tier(c), i = {}, o = {}, g = c.home ? gate(c) : 0;
    if (g) { i.bilet = g * (c.sold ? 1 - SEASON_TICKET : 1) * (c.disc ? .8 : 1); i.loca = g * (.1 + c.fac.stadium * .03); }
    i.magaza = c.pop * T.shop * .55 * c.k; i.forma = c.pop * T.shop * .45 * (c.won ? 1.45 : .9) * c.k; i.yayin = T.tv / c.weeks * c.k; if (c.won && c.sponsorWin) i.sponsor = c.sponsorWin;
    o.maas = c.wages; if (c.won) o.prim = c.wages * .16; o.ekip = T.staff / c.weeks; o.tesis = T.base + (c.fac.train + c.fac.med + (c.fac.scout || 0) * .5) * .016; o.altyapi = T.youth / c.weeks * (1 + c.fac.train * .1);
    if (g) o.stad = g * .2 + c.fac.stadium * .012; else if (!c.bye) o.seyahat = T.trip;
    return { in: i, out: o, net: sum(i) - sum(o) };
  }
  const seasonTickets = c => gate(c) * (c.weeks / 2) * SEASON_TICKET;
  const prize = (c, rank, n, champ) => ((n + 1 - rank) * .3 + (champ ? 5 : 0)) * tier(c).prize * c.k;
  const sponsorK = c => (.5 + c.pop / 100) * tier(c).spon * c.k;
  // transfersiz bir sezonun beklenen sonucu (galibiyet oranı 0,4 · orta sıra · sabit sponsor)
  function estimate(c, n) {
    const f = (home, won) => week({ ...c, home, won, sold: true, sponsorWin: 0, disc: false }), mix = home => { const a = f(home, true), b = f(home, false); return [sum(a.in) * .4 + sum(b.in) * .6, sum(a.out) * .4 + sum(b.out) * .6]; }, h = mix(true), a = mix(false), H = c.weeks / 2;
    const inc = (h[0] + a[0]) * H + seasonTickets(c) + 9 * sponsorK(c) + prize(c, Math.ceil((n || 18) / 2), n || 18), out = (h[1] + a[1]) * H; return { in: inc, out, net: inc - out };
  }
  // kulüp ölçeği: kadrosunun maaşı ligine göre çok yüksek kulüpler (büyük kulüpler) aç kalmasın diye gelir çarpanı, 1–4
  function calibrate(c, n) { const a = estimate({ ...c, k: 1 }, n), b = estimate({ ...c, k: 2 }, n); return r2(clamp(a.net >= 0 ? 1 : 1 + -a.net / Math.max(.1, b.net - a.net), 1, 4)); }
  const relax = k => r2(1 + (k - 1) * .75); // her sezon lig ortalamasına biraz yaklaşır
  const limit = c => Math.max(1.5, estimate(c).in * .3), tax = profit => profit > 0 ? profit * TAX : 0;
  function borrow(loan, amt) { const left = (loan ? loan.left : 0) + amt * (1 + LOAN.rate); return { left: r2(left), w: Math.max(.01, Math.round(left / LOAN.weeks * 1000) / 1000) }; }
  const instalment = fee => ({ now: r2(fee * INST.now), w: Math.round(fee * (1 - INST.now + INST.add) / INST.weeks * 10000) / 10000, left: INST.weeks });
  const agent = fee => r2(fee * AGENT);
  D.finance = { TIER, week, seasonTickets, prize, sponsorK, estimate, calibrate, relax, limit, tax, borrow, instalment, agent, sum, SEASON_TICKET };
  if (typeof module !== 'undefined') module.exports = D.finance;
})(typeof globalThis !== 'undefined' ? globalThis : this);
