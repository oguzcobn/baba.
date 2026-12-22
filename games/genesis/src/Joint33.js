// GENESIS · Aşama 33 — Ortak görevler (kural tabanlı rol paylaşımı)
// Görev: "topu <yere> getirin". Bulucu topu bulur, alır ve hedefe taşır; hazırlayıcı hedefe gider ve hedef alandaki
// küpleri iterek alanı boşaltır. Top yalnız hedef hazır olunca bırakılır. Konuşmalar gerçek görev durumundan üretilir.
// Durumlar: istek → kabul → çalışıyor → bekliyor → yardım → tamam | başarısız. Başarısız rol bir kez devredilir; ikinci başarısızlıkta görev nedeniyle durur.

export const CLEAR_R = 1.3, DONE_R = 1.4, WAIT_HELP = 40, TIMEOUT = 240;
export const STATE_TR = { istek: 'istek', kabul: 'kabul', çalışıyor: 'çalışıyor', bekliyor: 'bekliyor', yardım: 'yardım', tamam: 'tamam', başarısız: 'başarısız', devretti: 'devretti' };
const f1 = (x) => x.toFixed(1).replace('.', ',');
const cap = (s) => s[0].toLocaleUpperCase('tr') + s.slice(1);

/**
 * env: { areaCenter?(place)→{x,z}, names:[a,b], ballOf(who)→id|null, place:{name,x,z,snap}, clutter()→[{id,x,z}], dist(who,{x,z}), ballState()→{x,y,z,held,speed} }
 * Tamamlanma: top elde değil, durmuş (hız < 0,25 m/sn), yerde ya da bankın üstünde (y < 0,8 m) ve hedefe 1,4 m'den yakın.
 * Dönen olaylar: {say:[who,text]} {run:[who,steps,label]} {drop:who} {cancel:who} {end:{ok,text}}
 */
export class JointTask {
  constructor(env) {
    this.env = env; this.t = 0; this.handed = false; this.over = false; this.result = null;
    this.ballId = null; this.role = [null, null]; this.st = [null, null]; this.since = [0, 0]; this.helped = false; this.history = [];
  }
  _set(who, s) { this.st[who] = s; this.since[who] = this.t; this.history.push(`${this.t.toFixed(0)} sn · ${this.env.names[who]}: ${s}`); }
  _say(out, who, text) { out.push({ say: [who, text] }); }
  /** Bulucu hedef alanın dışında (merkezden 1,9 m) bekler; alan hazır olunca içeri girip bırakır. */
  _stage(who) { const P = this.center(), b = this.env.ballState(); let dx = b.x - P.x, dz = b.z - P.z; const L = Math.hypot(dx, dz) || 1; return { x: P.x + dx / L * 1.9, z: P.z + dz / L * 1.9 }; }
  _finderSteps(who) { const P = this.env.place, st = this._stage(who); return [{ approach: this.ballId, name: 'Top' }, { pick: this.ballId }, { go: { name: cap(P.name) + ' önü', target: () => st, arrive: 0.4, snap: 1.2 } }]; }
  // Merkeze 0,9 m kala durup bırak: taşınan top bank gibi engellere çarpmasın
  _dropSteps() { const P = this.env.place; return [{ go: { name: cap(P.name), target: () => this._dropPoint(), arrive: 0.9, snap: 1.2 } }, { drop: true }]; }
  _goDrop(who, out, text) { this._set(who, 'bırakıyor'); out.push({ run: [who, this._dropSteps(), 'Topu bırakma'] }); this._say(out, who, text); }
  _prepSteps() {
    const P = this.center(), steps = [{ go: { name: cap(this.env.place.name), target: () => P, arrive: 0.6, snap: 1.2 } }], c0 = P;
    // Küpü hedefin merkezinden dışarı doğru it: önce küpün iç tarafına geç, sonra dışa doğru güçlü it
    for (const c of this.env.clutter()) if (Math.hypot(c.x - P.x, c.z - P.z) < CLEAR_R) steps.push({ approach: c.id, name: 'Küp', behind: c0 }, { push: c.id, away: c0, strength: 2 });
    return steps;
  }
  /** Hedef alanın merkezi: yer bir nesnenin içindeyse (bank) önündeki yürünebilir nokta. */
  center() { if (!this._c) { const P = this.env.place; this._c = this.env.areaCenter?.(P) || { x: P.x, z: P.z }; } return this._c; }
  _dropPoint() { return this.center(); }
  /** Başlat: bulucu topa yakın olan; topa ikisi de yoksa görev hiç başlamaz. */
  start(requester = 0) {
    const out = [], E = this.env, n = E.names;
    this.ballId = E.ballOf(0) ?? E.ballOf(1);
    if (!this.ballId) { this.over = true; this.result = { ok: false, text: 'Sahnede alınabilir bir top yok; ortak görev başlamadı.' }; out.push({ end: this.result }); return out; }
    const b = E.ballState(), d = [0, 1].map((w) => E.dist(w, b));
    const F = d[0] <= d[1] ? 0 : 1, P = 1 - F; this.role[F] = 'bulucu'; this.role[P] = 'hazırlayıcı';
    this._set(requester, 'istek'); this._set(1 - requester, 'kabul');
    this._say(out, requester, `${n[1 - requester]}, topu birlikte ${E.place.name} yanına götürelim mi? Top bana ${f1(d[requester])} m, sana ${f1(d[1 - requester])} m uzakta.`);
    this._say(out, 1 - requester, F === 1 - requester ? `Kabul. Topa ben daha yakınım (${f1(d[F])} m); topu ben bulup getiririm, sen hedefi hazırla.` : `Kabul. Sen topa daha yakınsın; ben ${E.place.name} yanındaki alanı hazırlarım.`);
    this._set(F, 'çalışıyor'); this._set(P, 'çalışıyor');
    out.push({ run: [F, this._finderSteps(F), 'Topu bulup getirme'] }, { run: [P, this._prepSteps(), 'Hedefi hazırlama'] });
    return out;
  }
  _ready() { const P = this.center(); return this.env.clutter().every((c) => Math.hypot(c.x - P.x, c.z - P.z) >= CLEAR_R); }
  _finish(ok, text, out) { this.over = true; this.result = { ok, text }; out.push({ end: this.result }); }
  /** Bir rolün görev zinciri bitti. r = {type:'done'|'failed', text} */
  ended(who, r) {
    const out = []; if (this.over) return out;
    const n = this.env.names, other = 1 - who, role = this.role[who];
    // İtilen küp kaydığı için uzanılamadıysa bu hazırlık başarısızlığı değildir: alanı 1,5 sn sonra denetle
    if (r.type === 'failed' && (role === 'hazırlayıcı' || this.st[who] === 'yardım') && /uzanamıyorum|arkasına geçmem/.test(r.text)) r = { type: 'done', text: r.text };
    // Bırakmaya giderken top elden kaydıysa top zaten hedefin yanına düşmüştür; tamamlanmayı ölçüm belirler
    if (r.type === 'failed' && this.st[who] === 'bırakıyor' && /elimden kaydı/.test(r.text)) { this._set(who, 'tamam'); return out; }
    if (r.type === 'done') {
      // İtilen küp hâlâ kayıyor olabilir: hazırlık denetimini 1,5 sn sonra yap
      const prepping = role === 'hazırlayıcı' || this.st[who] === 'yardım';   // (bırakıyor durumunda denetim yok)
      if (prepping && !r.checked) { this.pending = this.pending || []; this.pending.push({ who, at: this.t + 1.5, r: { ...r, checked: true } }); return out; }
      if (role === 'bulucu') {
        if (this.st[who] === 'bırakıyor') { this._set(who, 'tamam'); return out; }
        if (this._ready()) this._goDrop(who, out, 'Hedef hazır; topu bırakmaya gidiyorum.');
        else if (this.st[who] === 'yardım') {
          if (((this.tries = this.tries || [0, 0])[who] += 1) > 3) return this.ended(who, { type: 'failed', text: 'Küpleri üç denemede hedef alandan çıkaramadım.' });
          out.push({ run: [who, this._prepSteps(), 'Hedefi hazırlama (yardım)'] }); this._say(out, who, 'Alanda hâlâ küp var; bir kez daha itiyorum.');
        }
        else { this._set(who, 'bekliyor'); this._say(out, who, `Topu getirdim. ${n[other]}, hedef alan hazır olunca bırakacağım.`); }
      } else {
        if (!this._ready() && ((this.tries = this.tries || [0, 0])[who] += 1) > 3) return this.ended(who, { type: 'failed', text: 'Küpleri üç denemede hedef alandan çıkaramadım.' });
        if (!this._ready()) { this._set(who, 'çalışıyor'); out.push({ run: [who, this._prepSteps(), 'Hedefi hazırlama'] }); this._say(out, who, 'Alanda hâlâ küp var; bir kez daha itiyorum.'); return out; }
        this._set(who, 'bekliyor'); this._say(out, who, `${cap(this.env.place.name)} yanındaki alan boş. Hazırım, bekliyorum.`);
        if (this.st[other] === 'bekliyor' && this.role[other] === 'bulucu') this._goDrop(other, out, 'Tamam, topu bırakmaya gidiyorum.');
      }
      return out;
    }
    // Başarısızlık: rolü bir kez devret, sonra nedeniyle dur
    this._set(who, 'başarısız'); const why = r.text.replace(/^.*?yarım kaldı: /, '');
    if (role === 'bulucu') out.push({ drop: who });
    if (this.handed || this.st[other] === 'başarısız') {
      this._say(out, who, `Yapamadım: ${why}`);
      this._finish(false, `Ortak görev durdu: ${n[who]} ${role} rolünü tamamlayamadı (${why}) ve devredilecek kimse kalmadı.`, out);
      out.push({ cancel: other }); return out;
    }
    this.handed = true; this._say(out, who, `${role === 'bulucu' ? 'Topu getiremedim' : 'Hedefi hazırlayamadım'}: ${why} ${n[other]}, devralır mısın?`);
    this.role[who] = null; this.history.push(`${this.t.toFixed(0)} sn · ${n[who]} → ${n[other]}: ${role} rolü devredildi`);
    if (role === 'bulucu') {
      this.role[other] = 'bulucu'; this._set(other, 'yardım'); this.helpPrep = !this._ready(); out.push({ cancel: other }, { run: [other, this._finderSteps(other), 'Topu bulup getirme (devralındı)'] });
      this._say(out, other, `Devraldım. Topu ben getiriyorum; hedef ${this._ready() ? 'zaten boş' : 'henüz tam boş değil, bırakmadan önce bakacağım'}.`);
    } else {
      this._set(other, this.st[other] === 'bekliyor' ? 'yardım' : this.st[other]); this.helpPrep = true;
      this._say(out, other, 'Tamam, hedef alanı da ben hazırlayacağım.');
      if (this.st[other] === 'yardım') out.push({ run: [other, this._prepSteps(), 'Hedefi hazırlama (devralındı)'] });
    }
    return out;
  }
  /** Her adımda: süre, bekleme yardımı ve tamamlanma denetimi. */
  tick(dt) {
    const out = []; if (this.over) return out; this.t += dt; const n = this.env.names;
    if (this.pending?.length) { const due = this.pending.filter((p) => this.t >= p.at); this.pending = this.pending.filter((p) => this.t < p.at); for (const p of due) out.push(...this.ended(p.who, p.r)); if (this.over) return out; }
    if (this.t > TIMEOUT) { this._finish(false, `Ortak görev durdu: ${TIMEOUT} sn içinde bitmedi.`, out); out.push({ cancel: 0 }, { cancel: 1 }); return out; }
    for (const w of [0, 1]) {
      // Hazırlama devralındıysa bulucu vardığında hazırlamayı kendisi yapar
      if (this.helpPrep && this.role[w] === 'bulucu' && this.st[w] === 'bekliyor') { this.helpPrep = false; this._set(w, 'yardım'); out.push({ run: [w, this._prepSteps(), 'Hedefi hazırlama (yardım)'] }); }
      if (this.role[w] === 'bulucu' && this.st[w] === 'bekliyor' && this.t - this.since[w] > WAIT_HELP && !this.helped) {
        this.helped = true; this._set(w, 'yardım'); this._say(out, w, `${WAIT_HELP} sn bekledim. ${n[1 - w]}, hedefi hazırlamana yardım ediyorum.`);
        out.push({ run: [w, this._prepSteps(), 'Hedefi hazırlama (yardım)'] });
      }
    }
    const b = this.env.ballState(), P = { ...this.env.place, ...this.center() };
    if (!b.held && b.y < 0.8 && (b.speed ?? 0) < 0.25 && Math.hypot(b.x - P.x, b.z - P.z) < DONE_R && this.st.some((s) => s === 'tamam')) {
      this._say(out, this.role[0] === 'bulucu' ? 1 : 0, `Top ${P.name} yanında, hedefe ${f1(Math.hypot(b.x - P.x, b.z - P.z))} m. Birlikte başardık!`);
      this._finish(true, `Ortak görev tamamlandı: top ${P.name} yanında (${this.t.toFixed(0)} sn).`, out);
    }
    return out;
  }
  /** Yardım rolündeki bulucu hazırlamayı bitirince */

  cancel(reason) { const out = []; if (this.over) return out; this._finish(false, `Ortak görev iptal edildi: ${reason}.`, out); out.push({ cancel: 0 }, { cancel: 1 }); return out; }
  status() {
    if (!this.ballId) return 'Ortak görev yok.';
    const n = this.env.names, s = [0, 1].map((w) => `${n[w]}: ${this.role[w] || 'rol yok'}, ${this.st[w]}`).join(' · ');
    return (this.over ? this.result.text + ' ' : `Ortak görev sürüyor (${this.t.toFixed(0)} sn). `) + s + '.';
  }
}
export function parseJoint(q, places) {
  if (/^(ortak görev(in)? (durumu|ne durumda)|ortak görev\??)$/.test(q)) return { status: true };
  if (/^(ortak görevi (iptal et|bırak|durdur))$/.test(q)) return { cancel: true };
  const m = q.match(/^(?:birlikte|ortak görev:?|beraber) topu (.+?) (?:getirin|götürün|getir|götür)$/) || q.match(/^topu birlikte (.+?) (?:getirin|götürün)$/);
  if (!m) return null;
  const s = m[1];
  for (const p of [...places].sort((a, b) => b.length - a.length)) if (new RegExp(`^${p}'?((n?[ıiuü]n|y?[ae]|n[ae])?( yanına)?)$`).test(s)) return { place: p };
  return { error: `“${s}” diye bir yer bilmiyorum. Örnek: “Birlikte topu banka getirin”.` };
}

/**
 * Olay sürücüsü: olayları sırayla uygular. Bir rol zinciri hemen biterse (ör. yol yok) onun sonucu kuyruğun sonuna eklenir;
 * böylece aynı turdaki eski bir "run" olayı devredilen rolü ezmez.
 * exec = { say(who,text), drop(who), cancel(who), run(who,steps,label)→ilk sonuç {type,text}, end(result) }
 */
export function createDriver(J, exec) {
  const queue = []; let busy = false;
  const apply = (evs) => {
    queue.push(...evs); if (busy) return; busy = true;
    try {
      while (queue.length) {
        const e = queue.shift();
        if (e.say) exec.say(e.say[0], e.say[1]);
        if (e.drop != null) exec.drop(e.drop);
        if (e.cancel != null) exec.cancel(e.cancel);
        if (e.end) exec.end?.(e.end);
        if (e.run) { const [w, steps, label] = e.run; const r = exec.run(w, steps, label); if (r && r.type !== 'step') queue.push(...J.ended(w, r)); }
      }
    } finally { busy = false; }
  };
  return { apply, ended: (w, r) => { if (r && r.type !== 'step') apply(J.ended(w, r)); }, tick: (dt) => apply(J.tick(dt)) };
}
