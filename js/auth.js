"use strict";
/* =====================================================================
   BABA. — merkezi yetki modülü (BABA 2.0 · Aşama 02)
   Sahip PIN'i doğrulama, deneme kısıtlaması, eski özetlerin taşınması ve sahip/davetli rota politikası.

   Tehdit modeli (docs/BABA-2.0/SECURITY.md):
   - Site statik (GitHub Pages); tarayıcıdaki her kilit, geliştirici araçlarını kullanan biri tarafından aşılabilir.
     Gerçek gizlilik yalnızca sunucuda (Supabase + RLS) tutulan veride vardır.
   - Bu modülün amacı: (1) PIN'in herkese açık kaynak koddan saniyeler içinde çıkarılmasını önlemek
     (yavaş PBKDF2-SHA256, tuzlu), (2) cihazda deneme-yanılmayı yavaşlatmak, (3) yetki kararlarını tek yerde toplamak.
   - 6 haneli bir PIN çevrimdışı saldırıya karşı tam korunamaz; PIN başka hiçbir yerde kullanılmamalıdır.
   ===================================================================== */
const BABAAuth = (() => {
  const PIN_LEN = 6;
  // Varsayılan sahip PIN'inin doğrulayıcısı (PBKDF2-SHA256, 600.000 tur). PIN'in kendisi kodda yok.
  const DEFAULT_VERIFIER = {"v":2,"salt":"c44e852b92cd5a8df12f6730f0270c53","iter":600000,"hash":"e48f5e584e8f36b7b742655170602ead59c9f5cf0b5ad6a203215f81c3fc23bd"};   // 09.12.2026: sahibin yeni PIN doğrulayıcısı (PIN kodda yok)
  const KEY_V2 = 'baba_pin_v2', KEY_LEGACY = 'baba_pin6_hash', KEY_THROTTLE = 'baba_pin_throttle';
  const FREE_TRIES = 5, BASE_WAIT = 30_000, MAX_WAIT = 15 * 60_000;
  const LS = {
    get(k) { try { const v = localStorage.getItem(k); return v === null ? null : JSON.parse(v); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const unhex = h => new Uint8Array(String(h).match(/../g).map(x => parseInt(x, 16)));
  const enc = new TextEncoder();

  async function pbkdf2(pin, saltHex, iter) {
    const key = await crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: iter }, key, 256));
  }
  async function makeVerifier(pin, iter = DEFAULT_VERIFIER.iter) {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    return { v: 2, salt, iter, hash: await pbkdf2(pin, salt, iter) };
  }
  const validV2 = v => v && v.v === 2 && /^[0-9a-f]{32}$/.test(v.salt) && /^[0-9a-f]{64}$/.test(v.hash) && Number.isInteger(v.iter) && v.iter >= 1000;
  // Eski cihaz özeti (cyrb53, BABA 1.x "Şifreyi değiştir"). Yalnızca taşıma için okunur.
  const cyrb = (str, seed = 0) => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };

  /* ---------- deneme kısıtlaması (cihaz başına) ---------- */
  function throttle() {
    const t = LS.get(KEY_THROTTLE) || { n: 0, until: 0 };
    return { fails: t.n || 0, waitMs: Math.max(0, (t.until || 0) - Date.now()) };
  }
  function fail() {
    const t = LS.get(KEY_THROTTLE) || { n: 0, until: 0 }; t.n = (t.n || 0) + 1;
    if (t.n >= FREE_TRIES) t.until = Date.now() + Math.min(MAX_WAIT, BASE_WAIT * 2 ** (t.n - FREE_TRIES));
    LS.set(KEY_THROTTLE, t);
  }

  /* ---------- PIN doğrulama ---------- */
  let busy = false;
  async function verifyPin(pin) {
    pin = String(pin || '');
    if (!/^[0-9]{6}$/.test(pin)) return { ok: false, reason: 'format' };
    const th = throttle(); if (th.waitMs > 0) return { ok: false, reason: 'throttled', waitMs: th.waitMs };
    if (busy) return { ok: false, reason: 'busy' };
    busy = true;
    try {
      const own = LS.get(KEY_V2), legacy = LS.get(KEY_LEGACY);
      let ok = false;
      if (validV2(own)) ok = await pbkdf2(pin, own.salt, own.iter) === own.hash;
      else if (typeof legacy === 'string' && legacy) {
        ok = cyrb('lale-ela:' + pin) === legacy;
        if (ok) { LS.set(KEY_V2, await makeVerifier(pin)); LS.del(KEY_LEGACY); }   // tek seferlik taşıma
      } else ok = await pbkdf2(pin, DEFAULT_VERIFIER.salt, DEFAULT_VERIFIER.iter) === DEFAULT_VERIFIER.hash;
      if (ok) LS.del(KEY_THROTTLE); else fail();
      return ok ? { ok: true } : { ok: false, reason: 'wrong', ...throttle() };
    } catch (e) { return { ok: false, reason: 'error' }; }
    finally { busy = false; }
  }
  // "Şifreyi değiştir": yeni PIN yalnızca bu cihaz için PBKDF2 doğrulayıcısı olarak saklanır.
  async function setDevicePin(pin) {
    if (!/^[0-9]{6}$/.test(String(pin))) return false;
    LS.set(KEY_V2, await makeVerifier(String(pin))); LS.del(KEY_LEGACY); return true;
  }

  /* ---------- rota politikası (tek karar noktası) ---------- */
  const OWNER_ROUTES = ['is', 'erisim', 'ts', 'ismerkez'];
  const OWNER_GAMES = [];   // Amsterdam oyunu 09.12.2026'da herkese açıldı; sahibe özel oyun gerekirse buraya eklenir
  function canOpen(route, who) {   // who: 'owner' | 'guest' | 'public'
    const r = String(route || '').split('/')[0];
    if (who === 'owner') return true;
    if (OWNER_ROUTES.includes(r) || OWNER_GAMES.includes(r)) return false;
    return true;
  }
  // Sahibin bu cihazda belirlediği PIN'in doğrulayıcısı (PIN'i içermez); tüm cihazlar için DEFAULT_VERIFIER'a taşınabilir.
  const deviceVerifier = () => { const v = LS.get(KEY_V2); return validV2(v) ? { v: 2, salt: v.salt, iter: v.iter, hash: v.hash } : null; };
  return { PIN_LEN, verifyPin, setDevicePin, deviceVerifier, throttle, canOpen, OWNER_ROUTES, OWNER_GAMES };
})();
