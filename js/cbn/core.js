"use strict";
/* =====================================================================
   CBN — Personal OS · çekirdek
   Veri: IndexedDB ("cbn" veritabanı, şema sürümlü, yalnızca bu cihazda).
   Kabuk: masaüstü sol menü + mobil alt navigasyon, açık/koyu tema, TR/EN.
   Modüller CBN.register(id, { render }) ile eklenir; yönlendirme #cbn/<modül>/<alt>.
   ===================================================================== */
const CBN = (() => {
  const SCHEMA = 2;
  /* her kullanıcının kendi veritabanı: sahibi "cbn", davetliler "cbn-g-<davet kodu>" (aynı cihazı paylaşsalar bile kayıtlar karışmaz) */
  const me = () => (typeof App !== 'undefined' && App.user && App.user()) || null;
  const dbName = () => { const u = me(); return 'cbn' + (u && u.key ? '-' + u.key : ''); };
  let dbKey = null, dbReady = false, sessionMutated = false, persistAsked = false;
  const MIRROR_OWNER_KEY = 'cbn_owner_mirror_v1', PENDING_OWNER_KEY = 'cbn_owner_pending_v1';
  const mirrorKey = k => k === 'cbn' ? MIRROR_OWNER_KEY : ('cbn_mirror_v1:' + k);
  const pendingKey = k => k === 'cbn' ? PENDING_OWNER_KEY : ('cbn_pending_v1:' + k);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const pad = n => String(n).padStart(2, '0');
  const S = { notes: [], folders: [], tasks: [], events: [], items: [], settings: null };
  const mods = {};
  let db = null, readyP = null, el = null, cur = { mod: 'home', sub: [] }, leaveFns = [], flushFns = [], ticker = null, mirrorT = null;

  /* ---------- dil ---------- */
  const L = (tr, en) => I18N.lang === 'en' ? en : tr;      // BABA. genelindeki dil seçimini izler
  const loc = () => I18N.locale;
  const low = s => String(s || '').toLocaleLowerCase('tr-TR');

  /* ---------- tarih ---------- */
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const pd = s => { const a = String(s).split('-'); return new Date(+a[0], a[1] - 1, +a[2]); };
  const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  function fmtDate(v) {
    if (!v) return '';
    const d = typeof v === 'string' ? pd(v) : new Date(v), dd = pad(d.getDate()), mm = pad(d.getMonth() + 1), yy = d.getFullYear(), f = S.settings.dateFmt;
    return f === 'mdy' ? `${mm}/${dd}/${yy}` : f === 'ymd' ? `${yy}-${mm}-${dd}` : `${dd}.${mm}.${yy}`;
  }
  const fmtTime = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const fmtStamp = ms => fmtDate(ms) + ' ' + fmtTime(ms);
  function fmtDay(s) {
    const t = today();
    if (s === t) return L('Bugün', 'Today');
    if (s === addDays(t, 1)) return L('Yarın', 'Tomorrow');
    if (s === addDays(t, -1)) return L('Dün', 'Yesterday');
    return pd(s).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' });
  }

  /* ---------- varsayılanlar ---------- */
  const MODS = ['home', 'notes', 'tasks', 'calendar', 'projects', 'family', 'finance', 'goals', 'work', 'inbox', 'graph', 'settings'];
  const COLORS = { home: '#6366F1', notes: '#F59E0B', tasks: '#2563EB', calendar: '#EF4444', projects: '#10B981', family: '#EC4899', finance: '#14B8A6', goals: '#F97316', work: '#0EA5E9', inbox: '#8B5CF6', graph: '#84CC16', settings: '#64748B' };
  const MOD_NAME = { home: ['Ana Sayfa', 'Home'], notes: ['Notlar', 'Notes'], tasks: ['Görevler', 'Tasks'], calendar: ['Takvim', 'Calendar'], projects: ['Projeler', 'Projects'], family: ['Aile', 'Family'], finance: ['Finans', 'Finance'], goals: ['Hedefler', 'Goals'], work: ['İş Alanı', 'Work'], inbox: ['Sesli Kutu', 'Voice Inbox'], graph: ['Bilgi Haritası', 'Knowledge Graph'], settings: ['Ayarlar', 'Settings'] };
  const WIDGETS = [{ id: 'overview', w: 3 }, { id: 'capture', w: 2 }, { id: 'focus', w: 1 }, { id: 'upcoming', w: 1 }, { id: 'recent', w: 1 }];
  const SEED_FOLDERS = ['Personal', 'Family', 'Damen / Work', 'Scotland', 'Photography', 'Game Development', 'Ideas', 'Travel', 'Important'];
  const defaults = () => ({ lang: 'tr', theme: 'system', dateFmt: 'dmy', startPage: 'home', notif: true, modules: MODS.map(id => ({ id, hidden: false, name: '' })), widgets: WIDGETS.map(w => ({ id: w.id, w: w.w, hidden: false })), focus: [], notesView: 'list', tasksView: 'today', calView: 'month', lastBackup: null });
  function normSettings(v) {
    const d = defaults(), s = Object.assign({}, d, v && typeof v === 'object' ? v : {});
    const fix = (arr, base, keep) => { const a = (Array.isArray(arr) ? arr : []).filter(x => x && base.some(b => b.id === x.id)).map(keep); base.forEach(b => { if (!a.some(x => x.id === b.id)) a.push(b); }); return a; };
    s.modules = fix(s.modules, d.modules, m => ({ id: m.id, hidden: !!m.hidden && m.id !== 'settings', name: String(m.name || '').slice(0, 30) }));
    s.widgets = fix(s.widgets, d.widgets, w => ({ id: w.id, w: [1, 2, 3].includes(w.w) ? w.w : 1, hidden: !!w.hidden }));
    if (!Array.isArray(s.focus)) s.focus = [];
    if (!['tr', 'en'].includes(s.lang)) s.lang = 'tr';
    if (!['system', 'light', 'dark'].includes(s.theme)) s.theme = 'system';
    if (!MODS.includes(s.startPage) || s.startPage === 'settings') s.startPage = 'home';
    return s;
  }
  const modName = id => { const m = S.settings.modules.find(x => x.id === id); return (m && m.name) || L(MOD_NAME[id][0], MOD_NAME[id][1]); };

  /* ---------- tüm CBN hesapları için yerel güvenlik yedeği (her kullanıcı kendi dbKey anahtarında izole) ---------- */
  const hasActiveDb = () => !!(db && dbReady && dbKey && dbKey === dbName());
  const readLs = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const writeLs = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const hasAnyRecords = obj => !!(obj && ((obj.notes || []).length || (obj.tasks || []).length || (obj.events || []).length || (obj.items || []).length));
  function saveMirrorNow() {
    clearTimeout(mirrorT); mirrorT = null;
    if (!hasActiveDb() || !S.settings) return;
    const mk = mirrorKey(dbKey);
    // Dolu bir güvenlik yedeğini oturum içi bilinçli silme olmadan boş veriyle ezme
    if (!hasAnyRecords(S) && !sessionMutated) {
      const prev = readLs(mk);
      if (hasAnyRecords(prev)) return;
    }
    const payload = { v: 1, db: dbKey, savedAt: Date.now(), notes: S.notes, folders: S.folders, tasks: S.tasks, events: S.events, items: S.items, settings: S.settings };
    if (writeLs(mk, payload)) return;
    // Görsel içeren büyük notlar localStorage kotasını aşarsa metin ağırlıklı hafif kopyayı sakla
    const slimNotes = S.notes.map(n => ({ ...n, content: String(n.content || '').length > 80000 ? `<p>${esc(n.text || '')}</p>` : n.content }));
    if (writeLs(mk, { ...payload, notes: slimNotes })) return;
    // Kota hâlâ doluysa tüm notları metin özetine indirgeyerek kritik not başlık ve metinlerini mutlaka koru
    const textOnlyNotes = S.notes.map(n => ({ ...n, content: `<p>${esc(n.text || '')}</p>` }));
    writeLs(mk, { ...payload, notes: textOnlyNotes });
  }
  const saveMirror = () => { if (!hasActiveDb()) return; clearTimeout(mirrorT); mirrorT = setTimeout(saveMirrorNow, 300); };
  function stagePending(store, rec) {
    if (!db || !dbKey || dbKey !== dbName() || !['notes', 'folders', 'tasks', 'events', 'items'].includes(store) || !rec || !rec.id) return;
    const pk = pendingKey(dbKey);
    const map = readLs(pk) || {};
    map[store + '|' + rec.id] = { store, rec, at: Date.now() };
    writeLs(pk, map);
  }
  function clearPending(store, id) {
    if (!dbKey) return;
    const pk = pendingKey(dbKey);
    const map = readLs(pk);
    if (!map || !map[store + '|' + id]) return;
    delete map[store + '|' + id];
    try { if (Object.keys(map).length) localStorage.setItem(pk, JSON.stringify(map)); else localStorage.removeItem(pk); } catch (e) {}
  }

  /* ---------- IndexedDB ---------- */
  function openDb() {
    return new Promise((res, rej) => {
      let r; try { r = indexedDB.open(dbKey = dbName(), SCHEMA); } catch (e) { return rej(e); }
      r.onupgradeneeded = () => {        // yalnızca ekleme yapar; mevcut kayıtları silen migrasyon yok
        const d = r.result, mk = (n, o) => d.objectStoreNames.contains(n) ? null : d.createObjectStore(n, o);
        mk('notes', { keyPath: 'id' }); mk('folders', { keyPath: 'id' }); mk('tasks', { keyPath: 'id' }); mk('events', { keyPath: 'id' });
        const v = mk('versions', { keyPath: 'id' }); if (v) v.createIndex('noteId', 'noteId');
        const f = mk('files', { keyPath: 'id' }); if (f) f.createIndex('noteId', 'noteId');
        mk('meta', { keyPath: 'key' });
        const it = mk('items', { keyPath: 'id' }); if (it) it.createIndex('kind', 'kind');   // şema 2: projeler, aile, finans, hedefler, iş, gelen kutusu
      };
      r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); res(r.result); };
      r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
    });
  }
  const rq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const txDone = (n, fn) => new Promise((res, rej) => { if (!db) return rej(new Error('nodb')); const t = db.transaction(n, 'readwrite'); fn(t.objectStore(n)); t.oncomplete = () => res(); t.onerror = t.onabort = () => rej(t.error); });
  const idb = {
    all: n => db ? rq(db.transaction(n).objectStore(n).getAll()) : Promise.reject(new Error('nodb')),
    get: (n, k) => db ? rq(db.transaction(n).objectStore(n).get(k)) : Promise.reject(new Error('nodb')),
    byIndex: (n, i, k) => db ? rq(db.transaction(n).objectStore(n).index(i).getAll(k)) : Promise.reject(new Error('nodb')),
    put: (n, v) => txDone(n, s => s.put(v)),
    del: (n, k) => txDone(n, s => s.delete(k)),
    clear: n => txDone(n, s => s.clear())
  };
  const saveErr = e => { console.error('[CBN] kayıt hatası', e); toast(L('Kayıt yazılamadı. Depolama alanını kontrol et.', 'Could not save. Check device storage.'), { type: 'err' }); };
  const hook = (n, id, d) => { try { if (typeof CBN !== 'undefined' && CBN.sync) CBN.sync.mark(n, id, d); } catch (e) {} };
  function put(n, o) {
    if (!db || dbKey !== dbName()) return Promise.resolve();
    sessionMutated = true;
    hook(n, o.id, false);
    const a = S[n]; if (Array.isArray(a)) { const i = a.findIndex(x => x.id === o.id); if (i < 0) a.push(o); else a[i] = o; }
    stagePending(n, o);
    saveMirror();
    return idb.put(n, o).then(() => clearPending(n, o.id)).catch(saveErr);
  }
  function del(n, id) {
    if (!db || dbKey !== dbName()) return Promise.resolve();
    sessionMutated = true;
    hook(n, id, true);
    const a = S[n]; if (Array.isArray(a)) { const i = a.findIndex(x => x.id === id); if (i >= 0) a.splice(i, 1); }
    clearPending(n, id);
    saveMirror();
    return idb.del(n, id).catch(saveErr);
  }
  const saveSettings = () => {
    if (!db || dbKey !== dbName()) return Promise.resolve();
    sessionMutated = true;
    hook('meta', 'settings', false);
    saveMirror();
    return idb.put('meta', { key: 'settings', value: S.settings }).catch(saveErr);
  };

  async function init() {
    if (!('indexedDB' in window)) throw new Error('noidb');
    dbReady = false;
    sessionMutated = false;
    // Tarayıcıdan kalıcı depolama iste: depolama baskısında mevcut kullanıcı kayıtlarını kendiliğinden silmesin
    if (!persistAsked && navigator.storage && navigator.storage.persist) {
      persistAsked = true;
      navigator.storage.persist().catch(() => {});
    }
    db = await openDb();
    const [notes, folders, tasks, events, items, meta] = await Promise.all(['notes', 'folders', 'tasks', 'events', 'items', 'meta'].map(idb.all));
    Object.assign(S, { notes, folders, tasks, events, items });
    const m = {}; meta.forEach(x => m[x.key] = x.value);
    S.settings = normSettings(m.settings);
    const own = !(me() && me().key);      // örnek projeler, aile profilleri ve kişisel klasörler yalnızca sahibine
    const recovered = [];
    const pk = pendingKey(dbKey), mk = mirrorKey(dbKey);
    // 1. Tüm kullanıcı hesapları için: önceki oturumda sekme/güncelleme/çıkış anında IndexedDB'ye yazımı yarım kalan kayıtları kurtar
    const pend = readLs(pk);
    if (pend && typeof pend === 'object') {
      let pendOk = true;
      for (const k of Object.keys(pend)) {
        const entry = pend[k];
        if (!entry || !['notes', 'folders', 'tasks', 'events', 'items'].includes(entry.store) || !entry.rec || !entry.rec.id) continue;
        const arr = S[entry.store], idx = arr.findIndex(x => x.id === entry.rec.id);
        const curRec = idx >= 0 ? arr[idx] : null;
        if (!curRec || (+entry.rec.updatedAt || 0) >= (+curRec.updatedAt || 0)) {
          try {
            await idb.put(entry.store, entry.rec);
            if (idx >= 0) arr[idx] = entry.rec; else arr.push(entry.rec);
            recovered.push([entry.store, entry.rec.id]);
          } catch (e) { pendOk = false; }
        }
      }
      if (pendOk) { try { localStorage.removeItem(pk); } catch (e) {} }
    }
    // 2. Tüm kullanıcı hesapları için: IndexedDB boşaldıysa ama yerel güvenlik yedeğinde kayıtlar varsa geri yükle
    const mirror = readLs(mk);
    const idbHasData = hasAnyRecords(S);
    if (!idbHasData && !m.seeded && mirror && mirror.v === 1 && hasAnyRecords(mirror)) {
      for (const stName of ['notes', 'folders', 'tasks', 'events', 'items']) {
        const rows = Array.isArray(mirror[stName]) ? mirror[stName] : [];
        for (const row of rows) {
          if (!row || !row.id) continue;
          if (!S[stName].some(x => x.id === row.id)) {
            S[stName].push(row);
            await idb.put(stName, row);
            recovered.push([stName, row.id]);
          }
        }
      }
      if (mirror.settings && typeof mirror.settings === 'object') {
        S.settings = normSettings(mirror.settings);
        await idb.put('meta', { key: 'settings', value: S.settings });
      }
      m.seeded = Date.now(); m.seeded2 = Date.now();
      await idb.put('meta', { key: 'seeded', value: m.seeded });
      await idb.put('meta', { key: 'seeded2', value: m.seeded2 });
      await idb.put('meta', { key: 'schema', value: SCHEMA });
    }
    dbReady = true;
    if (!m.seeded2) {      // şema 2 başlangıç kayıtları: örnek projeler ve aile profilleri (düzenlenebilir), bir kez
      const mkI = (kind, p, i) => put('items', Object.assign({ id: uid() + kind[0] + i, kind, createdAt: Date.now() + i, updatedAt: Date.now() }, p));
      if (!S.items.some(x => x.kind === 'project')) { const P = own ? ['Lale & Ela Adventure Game', 'Empires of the Valley', 'BABA. App', 'Scotland Relocation Plan', 'Photography Portfolio'] : []; for (let i = 0; i < P.length; i++) await mkI('project', { name: P[i], desc: '', status: 'active', goals: '', links: '', phases: [], ideas: [], decisions: [], noteIds: [] }, i); }
      if (!S.items.some(x => x.kind === 'member')) { const M = own ? ['Oğuzhan', 'Nicole', 'Lale', 'Ela'] : [me().name]; for (let i = 0; i < M.length; i++) await mkI('member', { name: M[i], role: '', birthday: '' }, i); }
      await idb.put('meta', { key: 'seeded2', value: Date.now() }); await idb.put('meta', { key: 'schema', value: SCHEMA });
    }
    if (!m.seeded) {       // başlangıç klasörleri yalnızca ilk açılışta, bir kez
      const SF = own ? SEED_FOLDERS : ['Personal', 'Family', 'Work', 'Ideas', 'Travel', 'Important'];
      if (!S.folders.length) for (let i = 0; i < SF.length; i++) await put('folders', { id: uid() + i, name: SF[i], order: i, createdAt: Date.now() });
      await idb.put('meta', { key: 'seeded', value: Date.now() });
      await idb.put('meta', { key: 'schema', value: SCHEMA });
    }
    if (hasAnyRecords(S) || S.folders.length) saveMirrorNow();
    if (typeof CBN !== 'undefined' && CBN.sync) {
      await CBN.sync.attach();
      for (const [stName, id] of recovered) CBN.sync.mark(stName, id, false);
    }
  }
  function clearMemory() {
    clearTimeout(mirrorT); mirrorT = null;
    S.notes = []; S.folders = []; S.tasks = []; S.events = []; S.items = []; S.settings = null;
  }
  function closeDbOnly() {
    readyP = null; dbKey = null; dbReady = false; sessionMutated = false;
    if (db) { try { db.close(); } catch (e) {} db = null; }
    clearMemory();
  }
  const ready = () => {
    if (!me()) return Promise.reject(new Error('nouser'));
    if (readyP && dbKey !== dbName()) {
      if (typeof CBN !== 'undefined' && CBN.sync && CBN.sync.detach) CBN.sync.detach();
      closeDbOnly();      // kullanıcı değişti
    }
    return readyP || (readyP = init().catch(e => { readyP = null; throw e; }));
  };
  async function reload() {
    if (typeof CBN !== 'undefined' && CBN.sync && CBN.sync.detach) CBN.sync.detach();
    closeDbOnly();
    await ready();
  }
  async function flush() {
    const fns = flushFns.slice();
    await Promise.allSettled(fns.map(f => { try { return Promise.resolve(f()); } catch (e) { console.error(e); return Promise.resolve(); } }));
    saveMirrorNow();
  }
  async function beforeSwitch() {
    try { await flush(); } catch (e) {}
    try { if (typeof CBN !== 'undefined' && CBN.sync && CBN.sync.flush) await CBN.sync.flush(2200); } catch (e) {}
    try { if (typeof CBN !== 'undefined' && CBN.sync && CBN.sync.detach) CBN.sync.detach(); } catch (e) {}
    leave();
    closeDbOnly();
  }

  /* ---------- içerik temizleyici (not HTML'i ve içe aktarılan yedekler için) ---------- */
  const OK_TAGS = new Set(['P', 'DIV', 'BR', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'A', 'IMG', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'HR']);
  const DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'TITLE', 'HEAD', 'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'NOSCRIPT', 'TEMPLATE', 'VIDEO', 'AUDIO', 'CANVAS']);
  function sanitize(html) {
    const doc = new DOMParser().parseFromString('<body>' + String(html || ''), 'text/html');
    (function walk(node) {
      [...node.childNodes].forEach(c => {
        if (c.nodeType === 8) return c.remove();
        if (c.nodeType !== 1) return;
        const t = c.tagName.toUpperCase();
        if (DROP_TAGS.has(t)) return c.remove();
        walk(c);
        if (!OK_TAGS.has(t)) { while (c.firstChild) node.insertBefore(c.firstChild, c); return c.remove(); }
        [...c.attributes].forEach(a => {
          const n = a.name.toLowerCase(), v = a.value;
          const keep = (t === 'A' && n === 'href' && /^(https?:|mailto:)/i.test(v.trim())) ||
            (t === 'IMG' && n === 'src' && /^(data:image\/(png|jpeg|gif|webp);base64,|https:\/\/)/i.test(v.trim())) ||
            (t === 'IMG' && n === 'alt') || (t === 'UL' && n === 'class' && v === 'cl') || (t === 'LI' && n === 'data-c' && /^[01]$/.test(v)) ||
            ((t === 'TD' || t === 'TH') && (n === 'colspan' || n === 'rowspan') && /^\d{1,2}$/.test(v));
          if (!keep) c.removeAttribute(a.name);
        });
        if (t === 'A') { if (!c.getAttribute('href')) { while (c.firstChild) node.insertBefore(c.firstChild, c); return c.remove(); } c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener noreferrer'); }
        if (t === 'IMG' && !c.getAttribute('src')) c.remove();
      });
    })(doc.body);
    return doc.body.innerHTML;
  }
  const toText = html => { const d = new DOMParser().parseFromString('<body>' + String(html || '').replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)>/gi, '$& '), 'text/html'); return (d.body.textContent || '').replace(/\s+/g, ' ').trim(); };

  /* ---------- arayüz yardımcıları ---------- */
  const ICON = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 10h6M9 14h6M9 18h3"/>',
    tasks: '<path d="m3.5 6 1.5 1.5L7.5 5M3.5 12 5 13.5 7.5 11M3.5 18 5 19.5 7.5 17M11 6h9.5M11 12h9.5M11 18h9.5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    projects: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8v8M12 8v5M16 8v3"/>',
    family: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2.5 20c.5-3.5 2.7-5.5 5.5-5.5s5 2 5.5 5.5M14.5 20c.3-2.5 1.3-4 3-4s3 1.500 3.500 4"/>',
    finance: '<path d="M5 20V11M11 20V4M17 20v-7M21 20H3"/>',
    goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    inbox: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    ai: '<path d="M11 3l1.900 5.100L18 10l-5.100 1.900L11 17l-1.900-5.100L4 10l5.100-1.900z"/><path d="M18.500 15l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>',
    graph: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8.400 6.500l7.200 1.100M7.200 8.200l3.700 7.600M16.700 10.200l-3.500 5.700"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/>',
    more: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>',
    settings: '<path d="M4 6h8M16 6h4M4 12h2M10 12h10M4 18h10M18 18h2"/><circle cx="14" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'
  };
  const icon = n => `<svg class="cbn-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ''}</svg>`;

  function toast(msg, o = {}) {
    let box = document.querySelector('.cbn-toasts');
    if (!box) { box = document.createElement('div'); box.className = 'cbn-toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'cbn-toast' + (o.type ? ' ' + o.type : '');
    t.innerHTML = `<span>${esc(msg)}</span>${o.action ? `<button type="button">${esc(o.action)}</button>` : ''}${o.sticky ? '<button type="button" class="x" aria-label="' + L('Kapat', 'Close') + '">✕</button>' : ''}`;
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 220); };
    const b = t.querySelector('button:not(.x)'); if (b) b.onclick = () => { kill(); o.onAction && o.onAction(); };
    const x = t.querySelector('.x'); if (x) x.onclick = kill;
    box.appendChild(t); if (!o.sticky) setTimeout(kill, o.action ? 7000 : 3200);
    return kill;
  }
  function modal({ title, html, onOpen, wide }) {
    const prev = document.activeElement, ov = document.createElement('div'); ov.className = 'cbn-ov';
    ov.innerHTML = `<div class="cbn-modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button type="button" class="cbn-x" aria-label="${L('Kapat', 'Close')}">✕</button></header><div class="cbn-mbody">${html}</div></div>`;
    const box = ov.firstChild;
    const key = e => {
      if (!ov.isConnected) return document.removeEventListener('keydown', key, true);
      if (ov !== [...document.querySelectorAll('.cbn-ov')].pop()) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') { const f = [...box.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    };
    function close() { ov.remove(); document.removeEventListener('keydown', key, true); try { prev && prev.focus && prev.focus(); } catch (e) {} }
    document.addEventListener('keydown', key, true);
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    box.querySelector('.cbn-x').onclick = close;
    document.body.appendChild(ov);
    if (onOpen) onOpen(box, close);
    const af = box.querySelector('[autofocus]') || box.querySelector('.cbn-mbody input,.cbn-mbody textarea,.cbn-mbody select,.cbn-mbody button'); if (af) setTimeout(() => af.focus(), 30);
    return close;
  }
  const confirmBox = (msg, ok, danger) => new Promise(res => {
    let done = false;
    modal({ title: L('Onay', 'Confirm'), html: `<p class="cbn-cmsg">${esc(msg)}</p><div class="cbn-actions"><button type="button" class="cbn-btn ghost" data-a="no">${L('Vazgeç', 'Cancel')}</button><button type="button" class="cbn-btn ${danger ? 'danger' : ''}" data-a="yes" autofocus>${esc(ok || L('Tamam', 'OK'))}</button></div>`,
      onOpen(box, close) { box.querySelector('[data-a=yes]').onclick = () => { done = true; close(); res(true); }; box.querySelector('[data-a=no]').onclick = close; new MutationObserver((_, o) => { if (!box.isConnected) { o.disconnect(); if (!done) res(false); } }).observe(document.body, { childList: true }); } });
  });
  const promptBox = (title, label, value) => new Promise(res => {
    let done = false;
    modal({ title, html: `<form class="cbn-form"><label>${esc(label)}<input name="v" value="${esc(value || '')}" maxlength="80" required autofocus></label><div class="cbn-actions"><button type="button" class="cbn-btn ghost" data-a="no">${L('Vazgeç', 'Cancel')}</button><button class="cbn-btn">${L('Kaydet', 'Save')}</button></div></form>`,
      onOpen(box, close) { const f = box.querySelector('form'); f.onsubmit = e => { e.preventDefault(); const v = f.v.value.trim(); if (!v) return; done = true; close(); res(v); }; box.querySelector('[data-a=no]').onclick = close; new MutationObserver((_, o) => { if (!box.isConnected) { o.disconnect(); if (!done) res(null); } }).observe(document.body, { childList: true }); } });
  });
  function download(name, data, type) { const a = document.createElement('a'), u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain' })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  const empty = (emoji, title, text, btn) => `<div class="cbn-empty"><div class="cbn-empty-e" aria-hidden="true">${emoji}</div><b>${esc(title)}</b>${text ? `<p>${esc(text)}</p>` : ''}${btn || ''}</div>`;

  /* ---------- tema ---------- */
  const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const isDark = () => S.settings.theme === 'dark' || (S.settings.theme === 'system' && mq && mq.matches);
  function applyTheme() { document.body.classList.toggle('cbn-dark', !!(el && el.isConnected && isDark())); }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (S.settings && el && el.isConnected) applyTheme(); });
  function toggleTheme() {
    S.settings.theme = isDark() ? 'light' : 'dark';
    saveSettings();
    applyTheme();
    const b = el && el.querySelector('.cbn-theme');
    if (b) {
      b.innerHTML = icon(isDark() ? 'sun' : 'moon');
      const lbl = isDark() ? L('Açık tema', 'Light theme') : L('Koyu tema', 'Dark theme');
      b.title = lbl;
      b.setAttribute('aria-label', lbl);
    }
  }

  /* ---------- kabuk + yönlendirme ---------- */
  const go = path => { const h = '#cbn' + (path ? '/' + path : ''); if (location.hash === h) refresh(); else location.hash = h; };
  function leave() { leaveFns.forEach(f => { try { f(); } catch (e) { console.error(e); } }); leaveFns = []; document.querySelectorAll('.cbn-ov').forEach(o => o.remove()); }
  const onLeave = f => leaveFns.push(f);
  const onFlush = f => { flushFns.push(f); return () => { const i = flushFns.indexOf(f); if (i >= 0) flushFns.splice(i, 1); }; };
  function flushSyncAndMirror() {
    flushFns.slice().forEach(f => { try { f(); } catch (e) {} });
    saveMirrorNow();
  }
  addEventListener('pagehide', flushSyncAndMirror);
  addEventListener('beforeunload', flushSyncAndMirror);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSyncAndMirror(); });

  /* Notification center reads existing local tasks and calendar events. */
  function notificationItems() {
    const td = today(), end = addDays(td, 7);
    const tasks = S.tasks.filter(t => t.due && t.due <= end && !['completed', 'cancelled'].includes(t.status))
      .map(t => ({ type: 'task', id: t.id, title: t.title, date: t.due, time: t.dueTime || '', late: t.due < td || (t.due === td && !!t.dueTime && t.dueTime < nowHM()) }));
    const events = S.events.filter(e => e.date && e.date >= td && e.date <= end)
      .map(e => ({ type: 'event', id: e.id, title: e.title, date: e.date, time: e.start || '', late: false }));
    return tasks.concat(events).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || String(a.title || '').localeCompare(String(b.title || ''))).slice(0, 100);
  }
  function showNotificationCenter() {
    const entries = notificationItems();
    const rows = entries.map(n => `<button class="cbn-notification-row${n.late ? ' late' : ''}" type="button" data-type="${n.type}" data-id="${esc(n.id)}"><span class="cbn-notification-kind">${n.type === 'task' ? icon('tasks') : icon('calendar')}</span><span class="cbn-notification-info"><strong>${esc(n.title || L('Başlıksız', 'Untitled'))}</strong><small>${esc(fmtDay(n.date))} · ${esc(fmtDate(n.date))}${n.time ? ' · ' + esc(n.time) : ''}${n.late ? ' · ' + L('Gecikmiş', 'Overdue') : ''}</small></span><span aria-hidden="true">›</span></button>`).join('');
    modal({ title: L('Bildirim Merkezi', 'Notification Center'), wide: true,
      html: `<p class="cbn-notification-intro">${L('Geciken görevler ve önümüzdeki 7 günün görev ve etkinlikleri. Uygulama kapalıyken bildirim gönderilmez.', 'Overdue tasks and tasks/events in the next 7 days. Notifications are not sent when the app is closed.')}</p>${entries.length ? `<div class="cbn-notification-list">${rows}</div>` : empty('🔔', L('Yaklaşan kayıt yok', 'Nothing coming up'), L('Görev ve takvim kayıtların burada görünecek.', 'Tasks and calendar events will appear here.'))}`,
      onOpen(box, close) { box.querySelectorAll('.cbn-notification-row').forEach(btn => btn.onclick = () => { const type = btn.dataset.type; const id = btn.dataset.id; close(); if (type === 'task') { go('tasks/today'); if (CBN.tasks && CBN.tasks.form) { const task = S.tasks.find(t => t.id === id); if (task) CBN.tasks.form(task); } } else { const event = S.events.find(e => e.id === id); go(event && event.date ? 'calendar/day/' + event.date : 'calendar'); } }); }
    });
  }
  function bind3DMotion(rootEl) {
    if (!rootEl) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fine = !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine) return;
    let active = null, raf = 0, rx = 0, ry = 0, mx = 50, my = 50;
    /* Sadece büyük vitrin kartlarında yumuşak 3D eğim — menü linklerinde ve butonlarda titreme olmaması için kapalı */
    const sel = '.hm-tile, .m3-choice';
    const clear = node => {
      if (!node) return;
      node.classList.remove('is-3d-hover');
      node.style.removeProperty('--bx');
      node.style.removeProperty('--by');
      node.style.removeProperty('--mx');
      node.style.removeProperty('--my');
    };
    const apply = () => {
      raf = 0;
      if (!active) return;
      active.style.setProperty('--bx', rx.toFixed(2) + 'deg');
      active.style.setProperty('--by', ry.toFixed(2) + 'deg');
      active.style.setProperty('--mx', mx.toFixed(1) + '%');
      active.style.setProperty('--my', my.toFixed(1) + '%');
    };
    const onMove = e => {
      const t = e.target && e.target.closest ? e.target.closest(sel) : null;
      if (t !== active) { clear(active); active = t; if (active) active.classList.add('is-3d-hover'); }
      if (!active || active.disabled) return;
      const r = active.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      rx = -ny * 7;
      ry = nx * 7;
      mx = ((e.clientX - r.left) / r.width) * 100;
      my = ((e.clientY - r.top) / r.height) * 100;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeaveBox = () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      clear(active); active = null;
    };
    rootEl.addEventListener('pointermove', onMove, { passive: true });
    rootEl.addEventListener('pointerleave', onLeaveBox);
    rootEl.addEventListener('pointercancel', onLeaveBox);
    onLeave(() => {
      if (raf) cancelAnimationFrame(raf);
      clear(active); active = null;
      rootEl.removeEventListener('pointermove', onMove);
      rootEl.removeEventListener('pointerleave', onLeaveBox);
      rootEl.removeEventListener('pointercancel', onLeaveBox);
    });
  }
  function drawShell() {
    const vis = S.settings.modules.filter(m => !m.hidden);
    const a = (m, cls, idx) => `<a class="${cls}${m.id === cur.mod ? ' on' : ''}" href="#cbn/${m.id}" style="--mc:${COLORS[m.id]};--mi:${idx || 0}" ${m.id === cur.mod ? 'aria-current="page"' : ''}><i class="cbn-chip">${icon(m.id)}</i><span>${esc(modName(m.id))}</span></a>`;
    const mInfo = CBN.profile && CBN.profile.info ? CBN.profile.info() : null;
    const notifCount = notificationItems().length;
    el.innerHTML = `<div class="cbn" lang="${I18N.lang}">
      <a class="cbn-skip" href="#cbnMain">${L('İçeriğe geç', 'Skip to content')}</a>
      <aside class="cbn-side" aria-label="CBN">
        <div class="cbn-side-top">
          <a class="cbn-brand" href="#cbn"><b>CBN</b><span>Personal OS</span></a>
          <div class="cbn-side-util">
            <button type="button" class="cbn-util-btn cbn-notifications" title="${L('Bildirim Merkezi', 'Notification Center')}" aria-label="${L('Bildirim Merkezi', 'Notification Center')}">${icon('bell')}${notifCount ? `<em class="cbn-util-cnt">${notifCount}</em>` : ''}</button>
            <button type="button" class="cbn-util-btn cbn-theme" title="${isDark() ? L('Açık tema', 'Light theme') : L('Koyu tema', 'Dark theme')}" aria-label="${isDark() ? L('Açık tema', 'Light theme') : L('Koyu tema', 'Dark theme')}">${icon(isDark() ? 'sun' : 'moon')}</button>
          </div>
        </div>
        <button type="button" class="cbn-find">${icon('search')}<span>${L('Ara ya da komut…', 'Search or command…')}</span><kbd>⌘K</kbd></button>
        <nav class="cbn-menu" aria-label="${L('CBN modülleri', 'CBN modules')}">${vis.map((m, i) => a(m, 'cbn-link', i)).join('')}</nav>
        <div class="cbn-side-foot">
          <button type="button" class="cbn-me" data-a="mascot" aria-label="${L('3D maskotu değiştir', 'Change 3D mascot')}">${CBN.profile && CBN.profile.mine(40, { track: true }) || ''}<span class="cbn-me-txt"><strong>${esc(CBN.profile ? CBN.profile.name() : '')}</strong><small>${mInfo ? esc(L(mInfo.name[0], mInfo.name[1])) + ' · ' + L('Değiştir', 'Switch') : ''}</small></span></button>
          <p class="cbn-sync">${CBN.sync ? esc(CBN.sync.label()) : L('Veriler yalnızca bu cihazda', 'Data stays on this device')}</p>
        </div>
      </aside>
      <section class="cbn-main" id="cbnMain" tabindex="-1"></section>
      <nav class="cbn-tabs" aria-label="${L('CBN modülleri', 'CBN modules')}">${vis.slice(0, 4).map((m, i) => a(m, 'cbn-tab', i)).join('')}<button type="button" class="cbn-tab${vis.slice(0, 4).some(m => m.id === cur.mod) ? '' : ' on'}" data-more style="--mc:#64748B"><i class="cbn-chip">${icon('more')}</i><span>${L('Menü', 'Menu')}</span></button></nav>
    </div>`;
    el.querySelector('[data-a=mascot]').onclick = () => CBN.profile && CBN.profile.wizard();
    el.querySelector('.cbn-notifications').onclick = showNotificationCenter;
    el.querySelector('.cbn-theme').onclick = toggleTheme;
    el.querySelector('.cbn-find').onclick = () => CBN.palette && CBN.palette();
    el.querySelector('[data-more]').onclick = () => modal({ title: 'CBN', html: `<div class="cbn-more">${vis.map((m, i) => a(m, 'cbn-mi', i)).join('')}<button type="button" class="cbn-mi" data-mascot style="--mc:#2F5DFF"><i class="cbn-chip">${CBN.profile && CBN.profile.mine(28, { track: false }) || ''}</i><span>${L('3D Maskot', '3D Mascot')}</span></button><button type="button" class="cbn-mi" data-notifications style="--mc:#6366F1"><i class="cbn-chip">${icon('bell')}</i><span>${L('Bildirimler', 'Notifications')}</span></button><button type="button" class="cbn-mi" data-find style="--mc:#111827"><i class="cbn-chip">${icon('search')}</i><span>${L('Ara', 'Search')}</span></button></div>`, onOpen(box, close) { box.querySelector('[data-mascot]').onclick = () => { close(); CBN.profile && CBN.profile.wizard(); }; box.querySelector('[data-notifications]').onclick = () => { close(); showNotificationCenter(); }; box.querySelector('[data-find]').onclick = () => { close(); CBN.palette && CBN.palette(); }; } });
    bind3DMotion(el.querySelector('.cbn'));
    if (CBN.profile && CBN.profile.ensureCursorTracker) CBN.profile.ensureCursorTracker();
  }
  function renderMod() {
    const main = el && el.querySelector('#cbnMain'); if (!main) return;
    const m = mods[cur.mod]; main.style.setProperty('--mc', COLORS[cur.mod] || '#6366F1'); main.dataset.mod = cur.mod;
    try { if (m) m.render(main, cur.sub); else main.innerHTML = empty('🧭', L('Sayfa bulunamadı', 'Page not found'), ''); }
    catch (e) { console.error(e); main.innerHTML = empty('⚠️', L('Bu bölüm açılırken hata oluştu', 'This section failed to open'), String(e && e.message || e)); }
  }
  function refresh() { if (el && el.isConnected) renderMod(); }
  function redraw() { if (!el || !el.isConnected) return; leave(); applyTheme(); drawShell(); renderMod(); }
  async function open(root, route) {
    leave(); el = root;
    if (!S.settings) root.innerHTML = `<div class="cbn"><div class="cbn-skel side"></div><div class="cbn-skel-col"><div class="cbn-skel h"></div><div class="cbn-skel-row"><div class="cbn-skel"></div><div class="cbn-skel"></div><div class="cbn-skel"></div></div></div></div>`;
    try { await ready(); }
    catch (e) {
      console.error('[CBN]', e);
      root.innerHTML = `<div class="cbn-fatal">${empty('🗄️', 'CBN yerel veritabanı açılamadı', 'Tarayıcı IndexedDB erişimine izin vermiyor (gizli sekme ya da depolama kısıtı olabilir). CBN veri kaydedemeyeceği için açılmadı; BABA.\'nın diğer bölümleri etkilenmez.')}</div>`;
      return;
    }
    if (!root.isConnected) return;
    const p = String(route || '').split('/').slice(1).filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    cur = { mod: p[0] || S.settings.startPage, sub: p.slice(1) };
    if (!mods[cur.mod]) cur = { mod: 'home', sub: [] };
    applyTheme(); drawShell();
    const mn = el.querySelector('#cbnMain'); mn.classList.add('anim'); setTimeout(() => mn.classList.remove('anim'), 900);
    renderMod(); start();
  }
  const register = (id, m) => { mods[id] = m; };

  /* ---------- hatırlatmalar (yalnızca uygulama açıkken) ---------- */
  async function notify(title, body, url) {
    toast('⏰ ' + title + (body ? ' · ' + body : ''), { sticky: true });
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
        if (reg && reg.showNotification) await reg.showNotification('⏰ ' + title, { body, icon: 'img/icon-192.png', badge: 'img/icon-192.png', data: { url } });
        else new Notification('⏰ ' + title, { body, icon: 'img/icon-192.png' });
      }
    } catch (e) {}
    try { if (typeof Snd !== 'undefined') { Snd.note(880, .15, 'triangle', .06); Snd.note(1320, .2, 'triangle', .06, .18); } } catch (e) {}
  }
  function check() {
    if (!S.settings || !S.settings.notif || !me() || dbKey !== dbName()) return;
    const now = Date.now(), fresh = at => now - at < 12 * 3600e3; let ch = false;
    S.tasks.forEach(t => {
      if (!t.remindAt || t.remindAt > now || t.remFired === t.remindAt || t.status === 'completed' || t.status === 'cancelled') return;
      if (fresh(t.remindAt)) notify(t.title, L('Görev hatırlatması', 'Task reminder'), './#cbn/tasks');
      t.remFired = t.remindAt; put('tasks', t); ch = true;
    });
    S.events.forEach(e => {
      if (e.remindMin == null || e.remindMin === '') return;
      const at = new Date(e.date + 'T' + (e.start || '09:00')).getTime() - e.remindMin * 60000;
      if (isNaN(at) || at > now || e.remFired === at) return;
      if (fresh(at)) notify(e.title, fmtDay(e.date) + (e.start ? ' ' + e.start : '') + (e.location ? ' · ' + e.location : ''), './#cbn/calendar');
      e.remFired = at; put('events', e); ch = true;
    });
    if (ch && cur.mod === 'home' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) refresh();
  }
  function start() {
    if (ticker) return;
    ticker = setInterval(check, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    ready().then(check).catch(() => {});
  }

  return { ready, SCHEMA, S, L, loc, low, esc, uid, pad, ymd, today, pd, addDays, nowHM, fmtDate, fmtTime, fmtStamp, fmtDay, idb, put, del, saveSettings, normSettings, defaults, reload, flush, beforeSwitch, saveMirrorNow, sanitize, toText, icon, toast, modal, confirmBox, promptBox, download, empty, me, dbName, applyTheme, isDark, toggleTheme, COLORS, go, refresh, redraw, open, leave, onLeave, onFlush, register, start, modName, MODS, MOD_NAME, get cur() { return cur; } };
})();
