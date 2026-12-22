// GENESIS · Aşama 35 — Bilgi paylaşımı ve kişilik
// 1) Aktarım defteri: bir bilgi ancak dinleyen "aldım" dediğinde aktarılmış sayılır. Araya girilen, duraklatılan ya da
//    12 sn içinde onaylanmayan anlatım "yarıda kaldı" olarak yazılır ve sayılmaz. İlk kaynak ve aktaran saklanır.
// 2) Konuşma değişkeni: aynı olayda aynı karakter aynı cümleyi arka arkaya söylemez; Ulaş'ın yerel ifadeleri seyrek kalır.

export const ACK_TIMEOUT = 12;
const NAMES = ['GEN-01', 'Ulaş'];

export class TransferLedger {
  constructor() { this.t = 0; this.open = []; this.done = []; this.broken = []; this.seq = 0; }
  /** Anlatım başlar. first: bilginin ilk kaynağı (anlatanın kendi kökeni ya da zincirin başı). */
  begin(from, to, topic, value, first) {
    const r = { id: ++this.seq, from, to, topic, value, first: String(first || NAMES[from]).replace(/^(kaynak|gözlem|öğretim) · /, ''), at: this.t };
    this.open.push(r); return r;
  }
  /** Dinleyen onayladı: aktarım sayılır. Açık değilse (yarıda kaldıysa) null. */
  ack(id) {
    const i = this.open.findIndex((r) => r.id === id); if (i < 0) return null;
    const r = this.open.splice(i, 1)[0]; r.ackAt = this.t; this.done.push(r); this.done = this.done.slice(-100); return r;
  }
  /** Araya girilince tüm açık anlatımlar sayılmaz. */
  interrupt(reason) { const n = this.open.length; for (const r of this.open) this.broken.push({ ...r, reason }); this.open = []; this.broken = this.broken.slice(-100); return n; }
  tick(dt) { this.t += dt; const late = this.open.filter((r) => this.t - r.at > ACK_TIMEOUT); if (late.length) { this.open = this.open.filter((r) => !late.includes(r)); for (const r of late) this.broken.push({ ...r, reason: 'onay gelmedi' }); } return late; }
  /** Zincirdeki ilk kaynak: anlatan bunu başkasından aldıysa o kaydın ilk kaynağı korunur. */
  firstSourceOf(who, topic, fallback) { const prev = [...this.done].reverse().find((r) => r.to === who && r.topic.toLocaleLowerCase('tr') === topic.toLocaleLowerCase('tr')); return prev ? prev.first : fallback; }
  summary() {
    const last = this.done.slice(-5).reverse().map((r) => `“${r.topic}”: ${NAMES[r.from]} → ${NAMES[r.to]} (ilk kaynak: ${r.first})`);
    return `${this.done.length} bilgi aktarıldı, ${this.broken.length} anlatım yarıda kaldı ve sayılmadı.` + (last.length ? ' Son aktarımlar: ' + last.join('; ') + '.' : '');
  }
}

/** Kişiliğe göre onay cümlesi: GEN-01 ölçüm ve kaynak odaklı, Ulaş sıcak ve meraklı. */
export function ackLine(to, r, i = 0) {
  if (to === 0) return [`Kaydettim: “${r.topic}”. İlk kaynak ${r.first}, aktaran ${NAMES[r.from]}. Doğrulamak için ölçüm fırsatı arayacağım.`,
    `Not edildi. “${r.topic}” bilgisi ${NAMES[r.from]} üzerinden geldi; ilk kaynağı ${r.first}.`][i % 2];
  return [`Vay, bunu bilmiyordum! “${r.topic}” not aldım. Kaynağı ${r.first}, değil mi?`,
    `Çok güzel, teşekkürler! “${r.topic}” artık benim de defterimde.`, `Aa, ne ilginç! “${r.topic}” konusunu sen anlatınca daha iyi anladım.`][i % 3];
}

// Aynı olayın farklı söyleyişleri (olay anahtarı: kalıbı eşleşen ilk satır). $1… yakalanan parça.
const VARIANTS = [
  [/^(.+) hedefine vardım\.$/, [['$1 hedefine vardım.', '$1 noktasına ulaştım; sapma 0,5 m içinde.', 'Varış tamam: $1.'], ['$1 hedefine vardım.', 'Geldim işte, $1 burası!', 'Tamamdır, $1 yanındayım.']]],
  [/^Uzandım ve aldım\.$/, [['Uzandım ve aldım.', 'Temas sağlandı; nesne elimde.', 'Kavradım. Taşımaya hazırım.'], ['Uzandım ve aldım.', 'Aldım, elimde!', 'Hop, yakaladım.']]],
  [/^Bıraktım; yere düşüyor\.$/, [['Bıraktım; yere düşüyor.', 'Bıraktım. Yerçekimi işini yapıyor.', 'Nesneyi serbest bıraktım.'], ['Bıraktım; yere düşüyor.', 'Bıraktım, bak nasıl düşüyor!', 'Tamam, elimden bıraktım.']]],
  [/^(Üzülme|Hiç dert etme)/, [['Üzülme, bu ölçümle bir sonraki denemede daha iyi tahmin ederiz.', 'Bir başarısızlık da veridir; tekrar deneyelim.', 'Sonuç kötü ama nedeni ölçülebilir; birlikte bakalım.'],
    ['Hiç dert etme be! Ben buradayım, birlikte hallederiz.', 'Üzülme, birlikte bir yolunu buluruz.', 'Boş ver, bir daha deneriz; yanındayım.']]],
];
const LOCAL = /\b(be|hemşehrim|uşağum|da gel|haçan)\b/;

/** Konuşma süzgeci: olay başına son cümleyi ve Ulaş'ın yerel ifade sıklığını izler. */
export class LineVariety {
  constructor() { this.lastByEvent = new Map(); this.count = [0, 0]; this.lastLocal = [-99, -99]; }
  key(text) { for (let k = 0; k < VARIANTS.length; k++) { const m = VARIANTS[k][0].exec(text); if (m) return { k, m }; } return null; }
  fix(who, text) {
    const n = ++this.count[who], hit = this.key(text), cool = who === 1 && n - this.lastLocal[1] < 4;
    const ek = hit ? who + ':' + hit.k + ':' + (hit.m[1] || '') : null, last = ek ? this.lastByEvent.get(ek) : null;
    let pool = hit ? VARIANTS[hit.k][1][who].map((t) => t.replace(/\$(\d)/g, (_, i) => hit.m[+i] ?? '')) : [text];
    if (!pool.includes(text)) pool = [text, ...pool];
    let ok = pool.filter((x) => x !== last); if (!ok.length) ok = pool;
    if (cool) { const plain = ok.filter((x) => !LOCAL.test(x)); if (plain.length) ok = plain; }
    let out = ok.includes(text) ? text : ok[(pool.indexOf(last) + 1) % ok.length] ?? ok[0];
    if (cool && LOCAL.test(out)) out = out.replace(/\s*\bbe\b(?=[!.,])/, '').replace(/, hemşehrim/, '');
    if (who === 1 && LOCAL.test(out)) this.lastLocal[1] = n;
    if (ek) this.lastByEvent.set(ek, out);
    return out;
  }
}
