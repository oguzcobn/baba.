/* DOKSAN — kayıt yöneticisi.
   Birincil kopya: localStorage 'baba_career_save' (eşzamanlı; diğer BABA sayfaları da bunu okur).
   İkinci kopya : IndexedDB 'doksan' → saves (her kariyer bir kayıt) + backups (yedek halkası).
   Hiçbir okunamayan kayıt silinmez; önce karantinaya kopyalanır. */
(root => {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {}, M = D.migration, cfg = D.config;
  const KEY = 'baba_career_save', META = 'doksan_save_meta', LEGACY = 'baba_career_save_v1_yedek', BAD = 'baba_career_save_bozuk';
  const KEEP = { season: 5, manual: 10, deleted: 5, restore: 5 }; // listede olmayan türler (dönüşüm öncesi, bozuk) budanmaz
  const hash = str => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0'); };

  function create(o) {
    const ls = o.storage, idbf = o.indexedDB || null, now = o.now || Date.now, wait = o.debounce == null ? 400 : o.debounce;
    let dbp = null, timer = null, dirty = null, lastJson = null, held = false, writeChain = Promise.resolve();
    const get = k => { try { return ls.getItem(k); } catch (e) { return null; } };
    const put = (k, v) => { try { ls.setItem(k, v); return ls.getItem(k) === v; } catch (e) { return false; } };
    const meta = () => { try { return JSON.parse(get(META)) || {}; } catch (e) { return {}; } };

    /* ---- IndexedDB ---- */
    function db() {
      if (dbp) return dbp;
      if (!idbf) return Promise.reject(new Error('IndexedDB yok'));
      dbp = new Promise((res, rej) => {
        let r; try { r = idbf.open('doksan', 1); } catch (e) { return rej(e); }
        r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('saves')) d.createObjectStore('saves', { keyPath: 'sid' }); if (!d.objectStoreNames.contains('backups')) d.createObjectStore('backups', { keyPath: 'id' }).createIndex('sid', 'sid'); };
        r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; res(r.result); };
        r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('IndexedDB meşgul'));
      });
      dbp.catch(() => { dbp = null; });
      return dbp;
    }
    const tx = (store, mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('işlem iptal')); }));
    const good = r => r && typeof r.json === 'string' && r.hash === hash(r.json) ? r : null;

    const info = s => { const m = s.teams.find(t => t.me) || {}; return { name: m.name, short: m.short, c1: m.c1, c2: m.c2, league: s.myLeague, season: s.season, year: s.year, week: s.week, weeks: s.fix.length }; };
    

    /* ---- açılış ---- */
    // status: empty | ok | corrupt
    function read() {
      const raw = get(KEY);
      if (raw == null || raw === '' || raw === 'null') return { status: 'empty', raw: null, state: null };
      let s = null, why = '';
      try { s = JSON.parse(raw); } catch (e) { why = 'JSON okunamıyor'; }
      why = why || M.problem(s);
      return why ? { status: 'corrupt', raw, state: null, why } : { status: 'ok', raw, state: s };
    }
    // okunamayan kaydın aynısını saklar; saklanamazsa false (çağıran üstüne yazmamalı)
    async function quarantine(raw, why) {
      if (!raw) return true;
      const a = get(BAD) === raw || (get(BAD) == null && put(BAD, raw));
      let b = false; try { const id = 'bozuk-' + hash(raw); await tx('backups', 'readwrite', st => st.put({ id, sid: '?', kind: 'corrupt', at: now(), note: why || '', hash: hash(raw), json: raw, info: {} })); b = true; } catch (e) {}
      return a || b;
    }
    // dönüşümden önce eski kaydın aynısı saklanır. true = eşzamanlı kopya alındı, aksi hâlde Promise<boolean>
    function guard(raw, sid) {
      const kept = get(LEGACY), sync = kept === raw || (kept == null && put(LEGACY, raw));
      const deep = tx('backups', 'readwrite', st => st.put({ id: 'v1-' + hash(raw), sid, kind: 'pre-migration', at: now(), note: 'Dönüşüm öncesi asıl kayıt', hash: hash(raw), json: raw, info: {} })).then(() => true, () => false);
      return sync || deep;
    }

    /* ---- yazma ---- */
    function save(s, force) {
      const json = JSON.stringify(s);
      if (!force && json === lastJson && get(KEY) === json) return true;
      lastJson = json; dirty = { sid: s.sid, info: info(s), json, seq: Math.max(meta().seq || 0, dirty ? dirty.seq : 0) + 1 };
      if (held) return true;
      return commit();
    }
    function commit() {
      if (!dirty) return true;
      const ok = put(KEY, dirty.json);
      if (ok) put(META, JSON.stringify({ sid: dirty.sid, seq: dirty.seq, hash: hash(dirty.json), at: now() }));
      clearTimeout(timer);
      if (ok && wait) timer = setTimeout(() => { flush().catch(() => {}); }, wait); else flush().catch(() => {});
      return ok;
    }
    // bekleyen yazmayı IndexedDB'ye işler ve geri okuyup doğrular
    function flush() {
      clearTimeout(timer);
      const d = dirty; if (!d || held || !d.sid) return writeChain;
      const job = writeChain.catch(() => {}).then(async () => {
        const r = { sid: d.sid, seq: d.seq, savedAt: now(), hash: hash(d.json), json: d.json, info: d.info };
        await tx('saves', 'readwrite', st => st.put(r));
        const back = await tx('saves', 'readonly', st => st.get(r.sid));
        if (!good(back) || back.hash !== r.hash) throw new Error('kayıt doğrulanamadı');
        if (dirty === d) dirty = null;
        return true;
      });
      writeChain = job; return job;
    }
    const hold = () => { held = true; }, release = () => { held = false; return commit(); };

    /* ---- kurtarma ---- */
    // localStorage'daki sürümden yeni olan ikinci kopya (kota hatasında localStorage geride kalabilir)
    async function newer(s) {
      const m = meta(), raw = get(KEY);
      if (!m.sid || m.sid !== s.sid || m.hash !== hash(raw || '')) return null; // dışarıdan değişmişse localStorage esastır
      const r = good(await tx('saves', 'readonly', st => st.get(s.sid)));
      if (!r || r.seq <= m.seq) return null;
      const st = JSON.parse(r.json); return M.problem(st) ? null : st;
    }
    async function recover() {
      const m = meta(), pool = [];
      const every = store => tx(store, 'readonly', st => st.getAll()).then(l => l || [], () => []), all = await every('saves'), bk = await every('backups');
      if (m.sid) all.filter(r => r.sid === m.sid).forEach(r => pool.push([r, 'son otomatik kayıt']));
      bk.filter(r => r.kind !== 'corrupt' && r.kind !== 'deleted' && (!m.sid || r.sid === m.sid)).sort((a, b) => b.at - a.at).forEach(r => pool.push([r, 'yedek']));
      for (const [r, from] of pool) { if (!good(r)) continue; try { const s = JSON.parse(r.json); if (!M.problem(s)) return { state: s, from, at: r.savedAt || r.at }; } catch (e) {} }
      const old = get(LEGACY); if (old) { try { const s = JSON.parse(old); if (!M.problem(s)) return { state: s, from: 'dönüşüm öncesi kayıt', at: null }; } catch (e) {} }
      return null;
    }

    /* ---- kariyerler ve yedekler ---- */
    const slots = async () => ((await tx('saves', 'readonly', st => st.getAll())) || []).map(r => Object.assign({ sid: r.sid, at: r.savedAt, ok: !!good(r) }, r.info)).sort((a, b) => b.at - a.at);
    const slot = async sid => { const r = good(await tx('saves', 'readonly', st => st.get(sid))); if (!r) return null; const s = JSON.parse(r.json); return M.problem(s) ? null : s; };
    async function backup(s, kind, note) {
      const json = JSON.stringify(s), at = now();
      await tx('backups', 'readwrite', st => st.put({ id: kind + '-' + at + '-' + hash(json).slice(0, 6), sid: s.sid, kind, at, note: note || '', hash: hash(json), json, info: info(s) }));
      if (KEEP[kind]) { const same = (await backups(s.sid)).filter(b => b.kind === kind).slice(KEEP[kind]); for (const b of same) await tx('backups', 'readwrite', st => st.delete(b.id)); }
      return true;
    }
    const backups = async sid => ((await tx('backups', 'readonly', st => st.getAll())) || []).filter(b => !sid || b.sid === sid || b.kind === 'corrupt' || b.kind === 'deleted').map(b => ({ id: b.id, sid: b.sid, kind: b.kind, at: b.at, note: b.note, ok: !!good(b), info: b.info || {} })).sort((a, b) => b.at - a.at);
    async function backupState(id) { const r = good(await tx('backups', 'readonly', st => st.get(id))); if (!r) return null; try { const s = JSON.parse(r.json); return M.problem(s) ? null : s; } catch (e) { return null; } }
    // etkin kariyeri ekrandan çeker; IndexedDB kopyası doğrulanmadan localStorage boşaltılmaz
    async function park(s) { save(s, true); await flush(); clearActive(); return true; }
    function clearActive() { clearTimeout(timer); dirty = null; lastJson = null; try { ls.removeItem(KEY); ls.removeItem(META); } catch (e) {} }
    async function remove(s) { await backup(s, 'deleted', 'Silinen kariyer'); await writeChain.catch(() => {}); await tx('saves', 'readwrite', st => st.delete(s.sid)); }

    /* ---- dışa / içe aktarma ---- */
    const exportText = s => { const state = JSON.stringify(s); return JSON.stringify({ format: 'doksan-kariyer', app: cfg.VERSION, schema: s.schema || 1, at: new Date(now()).toISOString(), hash: hash(state), state }); };
    // dosya yabancı kaynaklı olabilir: metinlerdeki işaretleme karakterleri ve tehlikeli anahtarlar temizlenir
    const clean = v => typeof v === 'string' ? v.replace(/[<>"`]/g, '') : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype').map(([k, x]) => [k.replace(/[<>"`]/g, ''), clean(x)])) : v;
    function importText(text) {
      if (String(text).length > 12e6) return { error: 'Dosya çok büyük' };
      let f; try { f = JSON.parse(text); } catch (e) { return { error: 'Dosya bozuk: JSON okunamıyor' }; }
      let s = f;
      if (f && f.format === 'doksan-kariyer') { if (typeof f.state !== 'string' || hash(f.state) !== f.hash) return { error: 'Dosya bozuk: bütünlük denetimi tutmadı' }; try { s = JSON.parse(f.state); } catch (e) { return { error: 'Dosya bozuk' }; } }
      const why = M.problem(s); if (why) return { error: 'Bu dosya bir DOKSAN kariyeri değil ya da bozuk (' + why + ')' };
      s = clean(s); s.sid = newId(); return { state: s };
    }
    const newId = () => 'k' + now().toString(36) + Math.random().toString(36).slice(2, 6);
    return { read, quarantine, guard, save, flush, hold, release, newer, recover, slots, slot, backup, backups, backupState, park, clearActive, remove, exportText, importText, newId, available: () => db().then(() => true, () => false), KEYS: { KEY, META, LEGACY, BAD } };
  }
  D.saves = { create, hash };
  if (typeof module !== 'undefined') module.exports = D.saves;
})(typeof globalThis !== 'undefined' ? globalThis : this);
