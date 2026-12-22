// GENESIS · Antrenman — karakterler sırayla gerçek işler yapar; seviye puanları bu işlerden yükselir.
// Hiçbir sayaç elle artırılmaz: her adım sohbet komutuyla ya da mevcut öğretme yoluyla yapılır, bitmesi beklenir.
// Ad öğretimi sahne rehberindeki gerçek nesne türlerinden yapılır ve "öğretim (antrenman)" olarak kaydedilir.

export const STEPS = [
  [0, '@adlar', 'Gördüğü nesnelerin adlarını öğreniyor'],
  [0, 'Banka git', 'Rota bulup banka gidiyor'],
  [0, 'Topu al', 'Topa uzanıp alıyor'],
  [0, 'Bırak', 'Topu bırakıyor'],
  [0, 'Mavi küpü it', 'Küpü itiyor'],
  [1, '@adlar', 'Ulaş nesne adlarını öğreniyor'],
  [1, 'Şarj istasyonuna git', 'Ulaş rota bulup gidiyor'],
  [1, 'Topu al', 'Ulaş topu alıyor'],
  [1, 'Bırak', 'Ulaş topu bırakıyor'],
  [1, 'Mor küpü it', 'Ulaş küpü itiyor'],
  [0, 'Birlikte topu banka getirin', 'Birlikte ortak görev yapıyorlar'],
  [0, 'Rampa deneyi yap', 'GEN-01 rampa deneyi yapıyor'],
  [1, 'Rampa deneyi yap', 'Ulaş rampa deneyi yapıyor'],
  [1, 'Havuza git', 'Ulaş havuza gidiyor'],
];
const NAMES = [['Turuncu', 'yuvarlak', 'top'], ['Mavi', 'köşeli', 'mavi küp'], ['Mor', 'köşeli', 'mor küp']];

/** a: uygulama; ask(text): sohbet kutusuna yazıp gönderir. onChange(state) arayüz için. */
export class Antrenman {
  constructor(a, ask, onChange = () => {}) { this.a = a; this.ask = ask; this.onChange = onChange; this.i = -1; this.running = false; this.timer = null; this.since = 0; this.log = []; }
  busy() {
    const a = this.a;
    return a.paused || a.nav30?.some((n) => n.active) || a.errand32?.some((e) => e && !e.done) || (a.joint33 && !a.joint33.over) || a.ramp34?.running || a.sensors?.energy < 18;
  }
  start() {
    if (this.running) return; this.running = true; this.i = -1; this.log = [];
    const s = document.getElementById('social23'); this.socialWas = !!s?.checked; if (s && !s.checked) { s.checked = true; s.dispatchEvent(new Event('change')); }
    this._next(); this.timer = setInterval(() => this._poll(), 700); this.onChange(this);
  }
  stop(why = 'durduruldu') {
    if (!this.running) return; this.running = false; clearInterval(this.timer);
    const s = document.getElementById('social23'); if (s && !this.socialWas && s.checked) { s.checked = false; s.dispatchEvent(new Event('change')); }
    this.log.push('Antrenman ' + why + '.'); this.onChange(this);
  }
  _poll() {
    if (!this.running) return;
    if (this.a.paused) return;                                   // "Dur" denince bekler; antrenman komutları da durur
    const waited = Date.now() - this.since;
    if (waited < 1500 || (this.busy() && waited < 120000)) return;
    this._next();
  }
  _teach(w) {
    const a = this.a, v = a.visor; let n = 0;
    for (const o of v?.seen || []) {
      const m = NAMES.find(([c, sh]) => o.color === c && o.shape === sh); if (!m || o.name === m[2]) continue;
      if (a.context26) a.context26.via = 'antrenmanda';
      v.eye.teach(o, m[2]); o.name = m[2]; n++;
      a.memory24?.note(w, 'Öğretim', m[2], `Antrenmanda sahne rehberindeki adı öğrendim: rengi ${o.color}, şekli ${o.shape}.`);
    }
    v?.save?.(); v?.paint?.(); return n;
  }
  _next() {
    const a = this.a;
    if (this.i >= 0) { const [w, , what] = STEPS[this.i]; a.memory24?.note(w, 'Dünya', what, 'Antrenman adımı: ' + what + '.'); a.memory24?.save?.(); }
    this.i++; this.since = Date.now();
    if (this.i >= STEPS.length) { this.stop('tamamlandı'); return; }
    const [w, cmd, what] = STEPS[this.i];
    if (a.pair && a.pair.which !== w) a.pair.switch?.(w);
    if (cmd === '@adlar') { const n = this._teach(w); this.log.push(`${what}: ${n} yeni ad.`); a.event22?.('curious', n ? `${n} nesnenin adını öğrendim.` : 'Şu an görüş alanımda adını bilmediğim nesne yok.', w); }
    else { this.log.push(what + '…'); this.ask(cmd); }
    this.onChange(this);
  }
  progress() { return { i: Math.max(0, this.i), n: STEPS.length, running: this.running, last: this.log.at(-1) || '' }; }
}
