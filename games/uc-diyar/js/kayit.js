// Kalıcı kayıt: localStorage "uc_diyar_v1"; erişilemezse oyun kayıtsız sürer
import { BY, CARDS, START, DECK0 } from './cards.js';
const A = 'uc_diyar_v1';
export const KAYIT = { v: 1, kol: [...START], deste: [...DECK0], yildiz: 0, mac: 0, gal: 0, zorluk: 1, hiz: 1, ses: true };
export function oku() { try { const o = JSON.parse(localStorage.getItem(A)); if (!o || o.v !== 1) return; const say = (n, a, b) => Number.isFinite(o[n]) ? Math.max(a, Math.min(b, Math.floor(o[n] * 10) / 10)) : KAYIT[n]; const kol = Array.isArray(o.kol) ? [...new Set([...START, ...o.kol.filter(i => BY[i] && !BY[i].token)])] : KAYIT.kol, d = Array.isArray(o.deste) ? [...new Set(o.deste)].filter(i => kol.includes(i)) : []; Object.assign(KAYIT, { kol, deste: d.length === 12 ? d : KAYIT.deste, yildiz: say('yildiz', 0, 99999), mac: say('mac', 0, 99999), gal: say('gal', 0, 99999), zorluk: say('zorluk', 0, 2), hiz: [1, 1.5, 2].includes(o.hiz) ? o.hiz : 1, ses: o.ses !== false }); } catch {} }
export function yaz() { try { localStorage.setItem(A, JSON.stringify(KAYIT)); } catch {} }
export const DUZEY = ['Kolay', 'Orta', 'Zor'];
const R = [['Çırak', 0], ['Savaşçı', 8], ['Akıncı', 20], ['Usta', 40], ['Kahraman', 70], ['Efsane', 110], ['Üç Diyar Hâkimi', 160]];
export function rutbe(y) { let i = 0; while (i < R.length - 1 && y >= R[i + 1][1]) i++; const n = R[i + 1]; return { ad: R[i][0], i, sonra: n?.[0], kalan: n ? n[1] - y : 0, k: n ? (y - R[i][1]) / (n[1] - R[i][1]) : 1 }; }
// maç ödülü: koleksiyonda olmayan rastgele kartlar
export function odul(n) { const a = CARDS.filter(c => !KAYIT.kol.includes(c.id)).map(c => c.id), o = []; while (o.length < n && a.length) o.push(a.splice(Math.random() * a.length | 0, 1)[0]); KAYIT.kol.push(...o); return o; }
