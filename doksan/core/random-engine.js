/* DOKSAN — rastgelelik. Oyunda Math.random; seed(n) çağrılınca aynı tohum aynı sonucu verir (testler, fikstür). */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {};
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function create(seed) { // mulberry32
    let a = (typeof seed === 'number' ? seed : hash(seed)) >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  let source = Math.random;
  const next = () => source();
  const seed = s => { source = s == null ? Math.random : create(s); };
  function shuffle(list, rng) { // Fisher–Yates: her dizilim eşit olasılıklı
    const a = list.slice(), r = rng || next;
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const poisson = (l, rng) => { const r = rng || next, L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
  D.random = { hash, create, next, seed, shuffle, poisson };
  if (typeof module !== 'undefined') module.exports = D.random;
})(typeof globalThis !== 'undefined' ? globalThis : this);
