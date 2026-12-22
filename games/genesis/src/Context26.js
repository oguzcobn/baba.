// GENESIS · Aşama 26 — Konuşma bağlamı ve hatırlama (kural tabanlı; dil modeli yok)
// Her karakterin bağlamı (son nesne, konuşan, zaman), görüş kayıtları ve "kim öğretti" kökeni AYRI tutulur.
// Bir karakter, diğerinin gördüğünü ya da bağlamını kendi bilgisi gibi kullanmaz.

export const CONTEXT_KEY = 'genesis.context.26';
export const NAMES = ['GEN-01', 'Ulaş'];
export const USER_NAME = 'Oğuzhan';
const ABL = { 'GEN-01': "GEN-01'den", 'Ulaş': "Ulaş'tan", 'Oğuzhan': "Oğuzhan'dan" };
const CAP_SEEN = 80, CAP_TAUGHT = 120, SEEN_GAP_MS = 10_000, CONTEXT_TTL_MS = 30 * 60_000;
export const BASE_OBJECTS = ['top', 'kutu', 'küp', 'rampa', 'bank', 'şarj istasyonu', 'kapı', 'merdiven', 'ağaç', 'havuz', 'saksı'];
const STOP = new Set(['toprak', 'toplam', 'toplu', 'topla', 'toplantı', 'topluluk', 'kutup', 'kapıcı']);
export const LANDMARKS = [
  { name: 'şarj istasyonu', x: -7.2, z: 5.4 }, { name: 'deney hattının başı', x: -4.5, z: 0 }, { name: 'saksı halkası', x: 2.5, z: -7.8 },
  { name: 'havuz', x: 8.5, z: -8.2 }, { name: 'bank', x: 5.6, z: -4.6 }, { name: 'laboratuvar binası', x: -11.3, z: -5.9 },
  { name: 'sahil geçidi', x: 15, z: 0 }, { name: 'çay masası', x: 19, z: 2.6 }, { name: 'balıkçı teknesi', x: 21.5, z: -4.9 }, { name: 'can simidi', x: 24.5, z: -3.45 }, { name: 'seyir terası', x: 28.6, z: 0 },
];
const norm = (s) => String(s).trim().toLocaleLowerCase('tr').replace(/[.!?,]+$/g, '').replace(/\s+/g, ' ');
const clock = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const dateTR = (t) => new Date(t).toLocaleDateString('tr-TR');
const acc = (name) => { // Türkçe belirtme hâli (yaklaşık): top→topu, kutu→kutuyu, küp→küpü
  const v = [...name].reverse().find((c) => 'aeıioöuü'.includes(c)) || 'e', last = name.slice(-1), vowelEnd = 'aeıioöuü'.includes(last);
  const h = 'aı'.includes(v) ? 'ı' : 'ei'.includes(v) ? 'i' : 'ou'.includes(v) ? 'u' : 'ü';
  return name.includes(' ') ? name + "'" + (vowelEnd ? 'y' : '') + h : name + (vowelEnd ? 'y' : '') + h;
};
export function placeName(x, z) {
  let best = null, bd = 4;
  for (const l of LANDMARKS) { const d = Math.hypot(x - l.x, z - l.z); if (d < bd) { bd = d; best = l; } }
  if (best) return best.name + ' yakınında';
  if (Math.abs(x) < 4 && Math.abs(z) < 4) return 'bahçenin ortasında';
  return 'bahçenin ' + (z < 0 ? 'kuzey' : 'güney') + (x < 0 ? 'batısında' : 'doğusunda');
}

const okWho = (w) => w === 0 || w === 1;
const okStr = (s, n) => typeof s === 'string' && s.length > 0 && s.length <= n;
const okT = (t) => Number.isFinite(t) && t > Date.UTC(2024, 0, 1);
export const validSeen = (r) => r && okWho(r.who) && okStr(r.name, 30) && okT(r.time) && Number.isFinite(r.x) && Number.isFinite(r.z) && okStr(r.place, 60);
export const validTaught = (r) => r && okWho(r.who) && okStr(r.name, 30) && okT(r.time) && okStr(r.teacher, 30) && okStr(r.via, 40) && (r.first === undefined || okStr(r.first, 30));

export class Context26 {
  /** sources: { journal(): Memory24 satırları, experiments(): deney satırları, vocabulary(who): öğrenilmiş adlar } */
  constructor(storage, sources = {}, now = () => Date.now()) {
    this.storage = storage; this.src = sources; this.now = now; this.temp = false;
    this.ctx = [this._blank(), this._blank()];
    let d = null; try { d = JSON.parse(storage?.getItem(CONTEXT_KEY) || 'null'); } catch { d = null; }
    this.seen = Array.isArray(d?.seen) ? d.seen.filter(validSeen).slice(-CAP_SEEN * 2) : [];
    this.taught = Array.isArray(d?.taught) ? d.taught.filter(validTaught).slice(-CAP_TAUGHT * 2) : [];
    this.lastSeenAt = new Map();
  }
  _blank() { return { object: null, candidates: [], speaker: null, time: 0, pending: null }; }
  save() {
    try { this.storage.setItem(CONTEXT_KEY, JSON.stringify({ v: 1, seen: this.seen, taught: this.taught })); this.temp = false; } catch { this.temp = true; }
  }
  _cap(list, cap, who) { const mine = list.filter((r) => r.who === who); if (mine.length <= cap) return list; const drop = new Set(mine.slice(0, mine.length - cap)); return list.filter((r) => !drop.has(r)); }

  /* ---------- Kayıt kaynakları ---------- */
  /** Görüş: etkin vizörün karakteri bir adı tanıdığında. Aynı ad için en fazla 10 sn'de bir kayıt (kare başına değil). */
  sighting(who, name, x, z) {
    const n = norm(name), k = who + '|' + n, t = this.now();
    if (!okStr(n, 30) || (this.lastSeenAt.get(k) || 0) > t - SEEN_GAP_MS) return null;
    this.lastSeenAt.set(k, t);
    const row = { who, name: n, time: t, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, place: placeName(x, z) };
    this.seen.push(row); this.seen = this._cap(this.seen, CAP_SEEN, who); this.save(); return row;
  }
  /** Öğretim kökeni: kullanıcı öğretti (sohbet/vizör) ya da diğer karakter aktardı (ilk kaynak korunur). */
  taughtBy(who, name, teacher, via, first) {
    const row = { who, name: norm(name), time: this.now(), teacher: String(teacher).slice(0, 30), via: String(via).slice(0, 40) };
    if (first) row.first = String(first).slice(0, 30);
    if (!validTaught(row)) return null;
    this.taught.push(row); this.taught = this._cap(this.taught, CAP_TAUGHT, who); this.save(); return row;
  }
  firstSource(who, name) {
    const r = this.taught.filter((x) => x.who === who && x.name === norm(name)).pop();
    return r ? r.first || r.teacher : null;
  }

  /* ---------- Nesne çözümleme ---------- */
  vocab(who) {
    const learned = (this.src.vocabulary?.(who) || []).map(norm);
    return [...new Set([...learned, ...BASE_OBJECTS])].filter((w) => w && w.length <= 30).sort((a, b) => b.length - a.length);
  }
  /** Cümledeki nesneler; birden çoksa yalın/belirtme hâlindeki (özne/nesne) tek aday öne alınır, ötekiler (-dan, -da, -a…) yardımcı sayılır. */
  objectsIn(q, who) { return this._scan(q, who).map((f) => f.w); }
  focusOf(q, who) {
    const f = this._scan(q, who); if (f.length <= 1) return f.map((x) => x.w);
    const core = f.filter((x) => /^(|y?[ıiuü]|n[ıiuü])$/.test(x.suf));
    return core.length === 1 ? [core[0].w] : f.map((x) => x.w);
  }
  _scan(q, who) {
    const text = ' ' + norm(q).replace(/[’']/g, ' ') + ' ', hits = [];
    for (const w of this.vocab(who)) {
      if (w.includes(' ')) { const i = text.indexOf(' ' + w); if (i >= 0 && !hits.some((h) => h.w.includes(w) || w.includes(h.w))) hits.push({ w, suf: text.slice(i + 1 + w.length).split(' ')[0], i }); continue; }
      const toks = text.split(/\s+/);
      for (let k = 0; k < toks.length; k++) { const tok = toks[k]; if (tok && tok.startsWith(w) && tok.length - w.length <= 4 && !STOP.has(tok) && !hits.some((h) => h.w === w || (h.w.startsWith(w) && tok.startsWith(h.w)) || h.w.includes(w))) hits.push({ w, suf: tok.slice(w.length), i: k }); }
    }
    return hits.sort((a, b) => a.i - b.i);
  }
  /** Kullanıcı mesajını dinler: bağlamı yalnız konuşulan karakter için günceller. */
  hear(q, who, speaker = USER_NAME) {
    const objs = this.focusOf(q, who), c = this.ctx[who];
    this.lastHeard = { who, objs, time: this.now() };
    if (objs.length) { c.candidates = objs; c.object = objs.length === 1 ? objs[0] : null; c.speaker = speaker; c.time = this.now(); }
    return objs;
  }
  setObject(who, name, speaker = USER_NAME) { const c = this.ctx[who]; c.object = norm(name); c.candidates = [c.object]; c.speaker = speaker; c.time = this.now(); }
  context(who) {
    const c = this.ctx[who];
    if (c.time && this.now() - c.time > CONTEXT_TTL_MS) { this.ctx[who] = { ...this._blank(), pending: c.pending }; return this.ctx[who]; }
    return c;
  }

  /* ---------- Sorular ---------- */
  answer(input, who, { selected = null } = {}) {
    const q = norm(input), c = this.context(who);
    // Bekleyen netleştirme sorusuna yanıt mı?
    const isQuestion = /(nerede gördün|kim öğretti|ne yaptık)$/.test(q);
    if (c.pending && !isQuestion) {
      const objs = this.objectsIn(q, who);
      if (objs.length === 1 && q.split(' ').length <= 3) { const p = c.pending; c.pending = null; this.setObject(who, objs[0]); return this._run(p, objs[0], who); }
      c.pending = null;
    }
    if (isQuestion) c.pending = null;
    let kind = null;
    if (/nerede gördün$/.test(q)) kind = 'where';
    else if (/kim öğretti$/.test(q)) kind = 'who';
    else if (/^(dün|bugün) ne yaptık$/.test(q)) return this.day(who, q.startsWith('dün') ? -1 : 0);
    if (!kind) { this.hear(q, who); return undefined; }
    const explicit = this.objectsIn(q, who);
    let obj = explicit.length === 1 ? explicit[0] : null;
    if (explicit.length > 1) return this._ask(who, kind, explicit);
    if (!obj && /^bu(nu|nun)?\b/.test(q) && selected) obj = norm(selected);
    if (!obj) obj = c.object;
    if (!obj) return c.candidates.length > 1 ? this._ask(who, kind, c.candidates) : this._ask(who, kind, []);
    this.setObject(who, obj, c.speaker || USER_NAME);
    return this._run(kind, obj, who);
  }
  _ask(who, kind, options) {
    this.ctx[who].pending = kind;
    if (options.length > 1) return options.slice(0, 3).map((o) => this._cap1(acc(o))).join(' mu, ') + ' mu kastediyorsun?';
    return 'Hangi nesneyi kastediyorsun? Örneğin “top” yazabilirsin.';
  }
  _cap1(s) { return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1); }
  _run(kind, obj, who) { return kind === 'where' ? this.where(who, obj) : this.who(who, obj); }

  where(who, obj) {
    const sp = this.src.space?.(who, obj); if (sp) return sp;          // Aşama 29: nesnenin kendi son görülen konumu
    const r = this.seen.filter((x) => x.who === who && x.name === obj).pop();
    if (!r) return `“${obj}” için kendi görüş kaydım yok. Rehberdeki sahne bilgisi benim gördüğüm anlamına gelmez.`;
    const same = this.now() - r.time < 86_400_000 ? 'bugün ' + clock(r.time) : dateTR(r.time) + ' ' + clock(r.time);
    return `${this._cap1(acc(obj))} en son gördüğüm zaman: ${same}. O sırada ${r.place} bulunuyordum (x ${String(r.x).replace('.', ',')}, z ${String(r.z).replace('.', ',')}). Kaynak: ${NAMES[who]} görüş kaydı. Nesne o zamandan beri yer değiştirmiş olabilir.`;
  }
  who(who, obj) {
    const t = this.taught.filter((x) => x.who === who && x.name === obj).pop();
    if (t) {
      const when = dateTR(t.time) + ' ' + clock(t.time);
      if (t.teacher === USER_NAME) return `“${obj}” adını bana ${USER_NAME} ${t.via} öğretti (${when}). Kaynak: öğretim kaydı.`;
      return `“${obj}” örneğini bana ${t.teacher} aktardı (${when}, ${t.via}). İlk kaynak: ${t.first || 'bilinmiyor'}. Kaynak: paylaşım kaydı.`;
    }
    const j = (this.src.journal?.() || []).find((r) => r.who === who && r.kind === 'Öğretim' && norm(r.title) === obj);
    if (j) return `“${obj}” adını bana sen öğrettin (${dateTR(j.time)}). Kaynak: anı defteri, öğretim kaydı.`;
    return `“${obj}” adını kimin öğrettiğine dair kaydım yok.`;
  }
  day(who, offset) {
    const d = new Date(this.now()); d.setDate(d.getDate() + offset); const ds = d.toDateString(), same = (t) => new Date(t).toDateString() === ds;
    const items = [
      ...(this.src.journal?.() || []).filter((r) => r.who === who && same(r.time)).map((r) => ({ t: r.time, s: `${r.kind.toLocaleLowerCase('tr')} anısı: ${r.title}` })),
      ...(this.src.experiments?.() || []).filter((r) => r.who === who && same(r.time)).map((r) => ({ t: r.time, s: `top deneyi (hedef ${String(r.goal).replace('.', ',')} m, ${r.result})` })),
      ...this.taught.filter((r) => r.who === who && same(r.time) && !(r.teacher === USER_NAME && (this.src.journal?.() || []).some((j) => j.who === who && j.kind === 'Öğretim' && norm(j.title) === r.name && Math.abs(j.time - r.time) < 60_000))).map((r) => ({ t: r.time, s: `“${r.name}” adını ${r.teacher === USER_NAME ? 'öğrendim' : ABL[r.teacher] + ' aldım'}` })),
    ].sort((a, b) => a.t - b.t);
    const label = offset < 0 ? 'Dün' : 'Bugün';
    if (!items.length) return `${label} için ${NAMES[who]} olarak kaydım yok. Yalnız kendi kayıtlarımı anlatabilirim.`;
    const exps = items.filter((i) => i.s.startsWith('top deneyi')).length;
    return `${label} ${items.length} kaydım var${exps ? ` (${exps} deney)` : ''}: ` + items.slice(-4).map((i) => clock(i.t) + ' ' + i.s).join('; ') + '. Kaynak: ' + NAMES[who] + ' günlüğü.';
  }
}
