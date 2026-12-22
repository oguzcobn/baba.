// GENESIS · Aşama 27 — Merak, soru seçimi ve kişilik (kural tabanlı puanlama; dil modeli yok)
// Puan bileşenleri: bilinmeyen nesne, önceki hata, sonuçla anlamlı ilişki, yenilik ve bekleme süresi.
// Aynı girdi → aynı sıralama (eşitlikte Türkçe alfabetik). Kapalıyken yeni istek üretilmez.

import { originOfJournal } from './Facts28.js';
export const CURIOSITY_KEY = 'genesis.curiosity.27';
export const FAIL_COOLDOWN_MS = 10 * 60_000;
export const REQUEST_GAP_MS = 60_000;                  // çevrimiçi araştırma: dakikada en fazla bir konu
export const NAMES = ['GEN-01', 'Ulaş'];
const norm = (s) => String(s).trim().toLocaleLowerCase('tr');
const MONTHS = 'ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık';
/** Tarih/yıl/liste gibi bahçeyle ilgisiz bağlantılar. */
export const dateLike = (t) => new RegExp(`(^\\d)|\\b1\\d{3}\\b|\\b20\\d{2}\\b|yüzyıl|\\b(${MONTHS})\\b|listesi$|^liste`, 'i').test(norm(t));
const BASE = { 'unknown-object': 3, wish: 2.5, link: 1.5, 'unknown-topic': 1.3, world: 1.2, memory: 1.4, seed: 1, measure: 0.8 };
const WHY = {
  'unknown-object': 'Adını bilmediğim bir nesne gördüm',
  wish: 'Sohbette yanıtını bilemediğimiz bir soru kaldı',
  'unknown-topic': 'Rehberde adı geçen ama ikimizin de anı defterinde olmayan bir konu',
  link: 'Önceki bir sonucun içinde geçti',
  world: 'Bahçede var ama bu konuda henüz konuşmadık',
  memory: 'Diğerinin yeni öğrendiğini merak ettim',
  seed: 'Dünya rehberimizden seçtim',
  measure: 'Durumumuzu ölçmek istedim',
};

export class Curiosity27 {
  constructor(storage, now = () => Date.now()) {
    this.storage = storage; this.now = now; this.temp = false;
    let d = null; try { d = JSON.parse(storage?.getItem(CURIOSITY_KEY) || 'null'); } catch { d = null; }
    const side = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([k, v]) => k.length <= 90 && Number.isFinite(v)).slice(-400)) : {});
    this.s = [0, 1].map((w) => ({ asked: side(d?.[w]?.asked), last: side(d?.[w]?.last), failed: side(d?.[w]?.failed) }));
    this.wishes = Array.isArray(d?.wishes) ? d.wishes.filter((x) => x && (x.who === 0 || x.who === 1) && typeof x.topic === 'string' && x.topic.length <= 80 && Number.isFinite(x.time)).slice(-20) : [];
  }
  save() {
    try { this.storage.setItem(CURIOSITY_KEY, JSON.stringify({ v: 1, 0: this.s[0], 1: this.s[1], wishes: this.wishes })); this.temp = false; } catch { this.temp = true; }
  }
  /** Tek aday puanı ve bileşenleri. */
  score(who, c, now = this.now()) {
    const k = norm(c.key || c.topic), st = this.s[who], parts = { base: BASE[c.kind] ?? 1 };
    const failedAt = st.failed[k];
    if (failedAt && now - failedAt < FAIL_COOLDOWN_MS) return { ...c, key: k, score: -Infinity, parts: { ...parts, cooldown: true }, why: 'Son aramada sonuç alamadık, biraz bekliyorum.' };
    if (failedAt) parts.error = -0.5;                                  // önceki hata: tekrar denenebilir ama öncelik düşer
    const n = st.asked[k] || 0; parts.novelty = n ? -Math.min(3, n) : 1.5;
    if (c.kind === 'link') parts.relation = c.related ? 1 : 0;
    if (dateLike(c.topic)) parts.relation = (parts.relation || 0) - 3;    // ilgisiz tarih/yıl/liste bağlantısı
    if (st.last[k]) parts.wait = Math.min(2, (now - st.last[k]) / 300_000);
    if (Number.isFinite(c.bias)) parts.variety = c.bias;                // sohbette aynı türü art arda sormama
    const score = Object.values(parts).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
    // Gerekçe her zaman tek cümle
    let why = WHY[c.kind] || WHY.seed;
    if (c.kind === 'link' && c.from) why = `“${c.from}” sonucunda geçti${c.related ? ', konuyla ilgili görünüyor' : ''}`;
    why += parts.error ? '; daha önce sonuç alamamıştık, yeniden deniyorum.' : n === 0 ? ' ve bunu daha önce hiç sormadım.' : '.';
    return { ...c, key: k, score, parts, why };
  }
  rank(who, cands, now = this.now()) {
    const seen = new Set(), out = [];
    for (const c of cands) { const k = norm(c.key || c.topic); if (!k || seen.has(k)) continue; seen.add(k); out.push(this.score(who, c, now)); }
    return out.sort((a, b) => (b.score - a.score) || a.key.localeCompare(b.key, 'tr'));
  }
  pick(who, cands, { enabled = true, now = this.now() } = {}) {
    if (!enabled) return null;
    const top = this.rank(who, cands, now).find((x) => Number.isFinite(x.score));
    return top || null;
  }
  asked(who, key, now = this.now()) { const k = norm(key); this.s[who].asked[k] = (this.s[who].asked[k] || 0) + 1; this.s[who].last[k] = now; this.save(); }
  fail(who, key, now = this.now()) { this.s[who].failed[norm(key)] = now; this.save(); }
  succeed(who, key) { delete this.s[who].failed[norm(key)]; this.wishes = this.wishes.filter((x) => !(x.who === who && norm(x.topic) === norm(key))); this.save(); }
  wish(who, topic, now = this.now()) {
    const t = String(topic).trim().slice(0, 80); if (!t || this.wishes.some((x) => x.who === who && norm(x.topic) === norm(t))) return false;
    this.wishes.push({ who, topic: t, time: now }); this.wishes = this.wishes.slice(-20); this.save(); return true;
  }
}

/** Çevrimiçi araştırma kapısı: kapalı, gizli sekme, duraklatma ya da bekleyen istek varken veya 60 sn dolmadan hayır. */
export function canRequest({ enabled, hidden = false, paused = false, pending = false, now, lastRequest = -Infinity }) {
  return !!enabled && !hidden && !paused && !pending && now - lastRequest >= REQUEST_GAP_MS;
}

/* ---------------- Kişilik ve yaş (yalnız konuşma üslubu) ---------------- */
export const DEFAULT_AGES = [35, 18];                    // GEN-01 35, Ulaş 18 (Ayarlar'dan değiştirilebilir)
export class Persona27 {
  constructor(ages = DEFAULT_AGES) { this.ages = ages.slice(); this.count = [0, 0]; this.lastLine = ['', '']; }
  young(who) { return this.ages[who] < 25; }
  /** Soru öneki. 18 yaş: enerjik ve doğrudan; 35 yaş: ölçülü ve yönlendirici. Yerel ifade seyrek (her 6 satırda en fazla 1). */
  ask(who, text, peer) {
    const i = this.count[who]++, y = this.young(who), other = NAMES[1 - who];
    const young = [`${this.ages[1 - who] > this.ages[who] ? 'Abi' : other}, ${text}`, `Merak ettim: ${text}`, `${other}, bir şey soracağım: ${text}`, `Hadi söyle bakalım, ${text}`, `${text} Çok merak ediyorum!`, `Ula ${other}, ${text}`];
    const adult = [`${other}, ${text}`, `Şunu düşünüyorum: ${text}`, `Bir ölçüm sorusu: ${text}`, `${text}`, `Sence ${text}`, `Uşağum, ${text}`];
    return this._pick(who, y ? young : adult, i);
  }
  answer(who, text, kind = 'ok') {
    const i = this.count[who]++, y = this.young(who);
    const pre = kind === 'unknown'
      ? (y ? ['Valla bilmiyorum.', 'Hiç fikrim yok, ama öğrenirim!', 'Bilmiyorum, birlikte bakalım.'] : ['Bunu bilmiyorum.', 'Kaydım yok.', 'Anı defterimde bulamadım.'])
      : (y ? ['Bak şimdi:', 'Bunu biliyorum!', 'Hemen söyleyeyim:'] : ['Kayıtlarıma göre:', 'Ölçüm şunu söylüyor:', 'Kısaca:']);
    return this._pick(who, pre.map((p) => `${p} ${text}`.trim()), i);
  }
  intro(who) { return this.young(who) ? `Ben ${NAMES[who]}, ${this.ages[who]} yaşındayım. Her şeyi merak ediyorum, durmadan soru sorarım!` : `Ben ${NAMES[who]}. ${this.ages[who]} yaşındaki bir kişilikle konuşuyorum: önce ölçer, sonra konuşurum.`; }
  /** Aynı karakter art arda aynı satırı söylemez: gerekirse bir sonraki kalıba geçer. */
  _pick(who, arr, i) { arr = arr.map((l) => l.charAt(0).toLocaleUpperCase('tr') + l.slice(1)); let line = arr[i % arr.length]; if (line === this.lastLine[who] && arr.length > 1) { this.count[who]++; line = arr[(i + 1) % arr.length]; } this.lastLine[who] = line; return line; }
}

/* ---------------- Yerel karşılıklı soru-cevap üretici (ağ kullanmaz) ---------------- */
/**
 * s: { atlas:{groups:[{name,fact,topic}]}, journals:[rows0, rows1], energy, d, ballDist:[d0,d1], lastExperiment, wishes(who) }
 * Dönen: { asker, question, answer(v)->{text, learn?:{who,title,summary}, wish?:{who,topic}} }
 */
export function nextDialogue(cur, persona, who, s, now) {
  const other = 1 - who, cands = [];
  for (const g of s.atlas?.groups || []) cands.push({ kind: 'world', key: 'w:' + g.name, topic: g.name, g });
  const theirs = (s.journals?.[other] || []).filter((r) => r.kind !== 'Crossref' && (r.kind !== 'Dünya' || !/anlattı:/.test(r.summary))).slice(0, 3);
  for (const r of theirs) cands.push({ kind: 'memory', key: 'm:' + r.title, topic: r.title, r });
  cands.push({ kind: 'measure', key: 'measure:d', topic: 'aramızdaki mesafe' }, { kind: 'measure', key: 'measure:ball', topic: 'topa uzaklık' });
  if (other === 0) cands.push({ kind: 'measure', key: 'measure:energy', topic: 'enerji' });
  if (s.lastExperiment && other === 0) cands.push({ kind: 'measure', key: 'measure:exp:' + s.lastExperiment.id, topic: 'son atış', exp: s.lastExperiment });
  const queued = new Set(cur.wishes.map((x) => norm(x.topic)));             // araştırma listesindeki konu yeniden sorulmaz
  for (const t of s.unknownTopics?.(who) || []) if (!queued.has(norm(t))) cands.push({ kind: 'unknown-topic', key: 'q:' + t, topic: t });
  cur.lastKind = cur.lastKind || [null, null];
  for (const c of cands) {
    c.bias = c.kind === cur.lastKind[who] ? -2.5 : 0;
    const lastAt = cur.s[who].last[norm(c.key)];
    if (c.kind === 'measure' && lastAt && now - lastAt < 180_000) c.bias -= 3;   // aynı ölçümü 3 dakika içinde yeniden sorma
    const otherAt = cur.s[other].last[norm(c.key)];
    if (otherAt && now - otherAt < 300_000) c.bias -= 4;                          // diğerinin az önce sorduğunu tekrar sorma
  }
  const c = cur.pick(who, cands, { now }); if (!c) return null;
  cur.asked(who, c.key, now); cur.lastKind[who] = c.kind;
  const mine = (title) => (s.journals?.[who] || []).some((r) => norm(r.title) === norm(title));
  if (c.kind === 'world') {
    const g = c.g, knowsSelf = mine(g.name);
    return { asker: who, why: c.why, question: persona.ask(who, `${g.name.toLocaleLowerCase('tr')} hakkında ne biliyorsun?`), answer: () => {
      // Crossref başlığı bilgi sayılmaz; yalnız gözlem/anlatım/Vikipedi anısı kullanılır
      const peerKnows = (s.journals?.[other] || []).find((r) => norm(r.title) === norm(g.name) && r.kind !== 'Crossref');
      const heard = peerKnows?.summary.match(/^(GEN-01|Ulaş) anlattı: (.*)$/);
      const text = heard ? `${heard[1] === 'Ulaş' ? "Ulaş'tan" : "GEN-01'den"} duydum: ${heard[2].split(/(?<=[.!?])\s/)[0]}` : peerKnows ? `Anı defterimde var: ${peerKnows.summary.split(/(?<=[.!?])\s/)[0]}` : `Rehbere göre: ${g.fact}`;
      return { text: persona.answer(other, text), learn: knowsSelf ? null : { who, title: g.name, summary: `${NAMES[other]} anlattı: ${g.fact}`, topic: g.topic, first: peerKnows && !heard ? originOfJournal(peerKnows).label : 'kaynak · Dünya rehberi' } };
    } };
  }
  if (c.kind === 'memory') {
    const r = c.r;
    return { asker: who, why: c.why, question: persona.ask(who, `“${r.title}” konusunda ne öğrendin?`), answer: () => {
      const first = (r.summary || '').split(/(?<=[.!?])\s/)[0].slice(0, 170);
      return { text: persona.answer(other, first || 'Ayrıntısını kaydetmemişim.'), learn: mine(r.title) ? null : { who, title: r.title, summary: `${NAMES[other]} anlattı: ${first}`, topic: r.topic || r.title, first: originOfJournal(r).label } };
    } };
  }
  if (c.kind === 'unknown-topic') {
    return { asker: who, why: c.why, question: persona.ask(who, `${c.topic} nedir?`), answer: () => {
      const known = (s.journals?.[other] || []).find((r) => norm(r.title) === norm(c.topic) || norm(r.topic) === norm(c.topic));
      if (known) return { text: persona.answer(other, known.summary.split(/(?<=[.!?])\s/)[0].slice(0, 170)), learn: mine(known.title) ? null : { who, title: known.title, summary: `${NAMES[other]} anlattı: ${known.summary.slice(0, 300)}`, topic: known.topic, first: originOfJournal(known).label } };
      const tail = ['Araştırma listemize ekliyorum; çevrimiçi araştırma açıksa sırası gelince bakarız.', 'Listeye yazdım, sırası gelince araştıracağız.'][cur.s[who].asked['q:' + norm(c.topic)] % 2 || 0];
      return { text: persona.answer(other, tail, 'unknown'), wish: { who, topic: c.topic } };
    } };
  }
  // ölçüm soruları: anlık sensör değeri; anı olarak kaydedilmez
  const q = { 'measure:d': 'aramızda kaç metre var?', 'measure:ball': 'topa ne kadar uzaktasın?', 'measure:energy': 'enerjin yüzde kaç?' }[c.key] || 'son atışın nasıl geçti?';
  return { asker: who, why: c.why, question: persona.ask(who, q), answer: (v) => {
    const m = (x) => x.toFixed(1).replace('.', ',') + ' m';
    let t;
    if (c.key === 'measure:d') t = `Şu an aramızda ${m(v.d)} var.`;
    else if (c.key === 'measure:ball') t = Number.isFinite(v.ballDist?.[other]) ? `En yakın topa ${m(v.ballDist[other])} uzaktayım.` : 'Yerde bir top göremiyorum.';
    else if (c.key === 'measure:energy') t = `Enerjim %${Math.round(v.energy)}.`;
    else t = `Hedef ${String(c.exp.goal).replace('.', ',')} m idi, sonuç: ${c.exp.result}. ${c.exp.detail}`.trim();
    return { text: persona.answer(other, t) };
  } };
}
