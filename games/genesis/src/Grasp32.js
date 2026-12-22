// GENESIS · Aşama 32 — Nesne etkileşimi: itme, alma, taşıma, bırakma (kural tabanlı; gerçek fizik gövdeleri)
// Nesne hiçbir zaman konum atamasıyla taşınmaz: tutulan gövdeye her adımda el noktasına doğru sınırlı hız verilir.
// Bırakılınca hız servosu kalkar; nesne yerçekimiyle düşer.

export const REACH = 0.62;        // gövde merkezinden nesne yüzeyine yatay uzanma (m)
export const LIFT_TIME = 0.5;     // yerden el yüksekliğine kaldırma süresi (sn)
export const MAX_SERVO = 4.5;     // taşıma servosunun en yüksek hızı (m/sn)
export const SLIP = 0.75;         // el ile nesne arası bu mesafeyi aşarsa nesne elden kayar (m)
export const MAX_SIZE = 0.24;     // tek kişinin alabileceği en büyük yarıçap / yarı kenar (m)

const hyp = (x, z) => Math.hypot(x, z);
/**
 * phys: { state(id)→{pos:{x,y,z}, vel}, size(id)→yarıçap/yarı kenar, mass(id), setVel(id,v), impulse(id,i) }
 * agents: [{ name, pos()→{x,y,z}, yaw(), vel()→{x,z}, hand()→{x,y,z} }]
 */
export class Hands {
  constructor(phys, agents) { this.phys = phys; this.agents = agents; this.held = [null, null]; this.lift = [0, 0]; this.from = [null, null]; this.log = []; }
  holder(id) { const i = this.held.indexOf(id); return i < 0 ? null : i; }
  /** Yatay yüzey mesafesi (negatif: iç içe). */
  gap(who, id) { const s = this.phys.state(id); if (!s) return Infinity; const p = this.agents[who].pos(); return hyp(s.pos.x - p.x, s.pos.z - p.z) - this.phys.size(id); }
  inReach(who, id) { return this.gap(who, id) <= REACH; }
  _note(text) { this.log.push(text); this.log = this.log.slice(-30); return text; }
  _far(who, id, verb) { const g = this.gap(who, id); return { ok: false, need: 'approach', text: `${verb} için uzanamıyorum; nesne ${Math.max(0, g).toFixed(1).replace('.', ',')} m ötede. Önce yaklaşmam gerekiyor.` }; }

  /** dir verilirse (birim yatay vektör) o yöne, verilmezse karakterden nesneye doğru iter. */
  push(who, id, strength = 1, dir = null) {
    const A = this.agents[who], s = this.phys.state(id);
    if (!s) return { ok: false, text: 'O nesneyi bulamıyorum.' };
    if (this.holder(id) != null) return { ok: false, text: `${this.agents[this.holder(id)].name} onu tutuyor; itemem.` };
    if (!this.inReach(who, id)) return this._far(who, id, 'İtmek');
    const p = A.pos(); let dx = s.pos.x - p.x, dz = s.pos.z - p.z; const L = hyp(dx, dz) || 1; dx /= L; dz /= L;
    if (dir) { if (dx * dir.x + dz * dir.z < 0.2) return { ok: false, need: 'approach', text: 'Bu yöne itmek için nesnenin arkasına geçmem gerekiyor.' }; dx = dir.x; dz = dir.z; }
    const J = Math.min(3.6, 1.1 * strength) * Math.max(0.5, this.phys.mass(id)) ** 0.5;   // ağır nesneye biraz daha kuvvet
    this.phys.impulse(id, { x: dx * J, y: 0.02, z: dz * J });
    // Sürekli itme: el temas ettiği sürece (en çok 0,7 sn) nesne itme yönünde yürür; tek darbe sürtünmede hemen sönüyordu
    (this.pushing = this.pushing || [null, null])[who] = { id, dx, dz, t: 0, speed: Math.min(1.4, 0.7 * strength) };
    return { ok: true, text: this._note(`Dokunup ittim (itme ${J.toFixed(1).replace('.', ',')} N·s).`) };
  }
  pick(who, id) {
    const A = this.agents[who], s = this.phys.state(id);
    if (!s) return { ok: false, text: 'O nesneyi bulamıyorum.' };
    const h = this.holder(id);
    if (h === who) return { ok: false, text: 'Zaten elimde.' };
    if (h != null) return { ok: false, text: `${this.agents[h].name} taşıyor; önce onun bırakması gerekiyor.` };
    if (this.held[who] != null) return { ok: false, text: 'Elim dolu; önce bırakmam gerekiyor.' };
    if (this.phys.size(id) > MAX_SIZE) return { ok: false, text: 'Bu nesne tek başıma taşıyamayacağım kadar büyük.' };
    if (!this.inReach(who, id)) return this._far(who, id, 'Almak');
    if (hyp(s.vel.x, s.vel.z) > 1.5) return { ok: false, text: 'Hızla hareket ediyor; durmasını bekliyorum.' };
    this.phys.carry?.(id, true);
    this.held[who] = id; this.lift[who] = 0; this.from[who] = { x: s.pos.x, y: s.pos.y, z: s.pos.z };
    return { ok: true, text: this._note('Uzandım ve aldım.') };
  }
  drop(who, why = '') {
    const id = this.held[who]; if (id == null) return { ok: false, text: 'Elimde bir şey yok.' };
    this.held[who] = null; this.phys.carry?.(id, false); const v = this.agents[who].vel?.() || { x: 0, z: 0 };
    (this.recent = this.recent || new Map()).set(id, (this.clock || 0) + 1.5);   // bırakılan nesne 1,5 sn gövde temasıyla itilmez
    this.phys.setVel(id, { x: v.x, y: 0, z: v.z });                // yalnız yatay hız devralınır; düşüşü yerçekimi yapar
    return { ok: true, id, who, text: this._note(why ? why[0].toLocaleUpperCase('tr') + why.slice(1) : 'Bıraktım; yere düşüyor.') };
  }
  /** El hedefi: kaldırma sırasında yerden ele doğru yumuşak geçiş. */
  target(who) {
    const h = this.agents[who].hand(), f = this.from[who], t = Math.min(1, this.lift[who] / LIFT_TIME), e = t * t * (3 - 2 * t);
    return f ? { x: f.x + (h.x - f.x) * e, y: f.y + (h.y - f.y) * e, z: f.z + (h.z - f.z) * e } : h;
  }
  /** Her fizik adımından önce çağrılır. Elden kayma olayı döner. */
  /** Elde mi ya da az önce mi bırakıldı (gövde teması itmesin) */
  shielded(id) { return this.held.includes(id) || (this.recent?.get(id) ?? -1) > (this.clock || 0); }
  update(dt) {
    const out = []; this.clock = (this.clock || 0) + dt;
    for (let w = 0; w < 2; w++) {
      const P = this.pushing?.[w]; if (!P) continue;
      P.t += dt; const s = this.phys.state(P.id);
      if (!s || P.t > 0.9 || this.held[w] === P.id || this.gap(w, P.id) > REACH + 0.35) { this.pushing[w] = null; this.agents[w].walk?.(null); continue; }
      // Karakter itmeyi sürdürmek için nesnenin arkasından yürür (temas korunur)
      const k = this.phys.size(P.id) + 0.4; this.agents[w].walk?.({ x: s.pos.x - P.dx * k + P.dx * 0.3, z: s.pos.z - P.dz * k + P.dz * 0.3 });
      const along = s.vel.x * P.dx + s.vel.z * P.dz;
      if (along < P.speed) this.phys.setVel(P.id, { x: P.dx * P.speed, y: s.vel.y, z: P.dz * P.speed });
    }
    for (let w = 0; w < 2; w++) {
      const id = this.held[w]; if (id == null) continue;
      const s = this.phys.state(id); if (!s) { this.held[w] = null; continue; }
      this.lift[w] += dt;
      const T = this.target(w), d = { x: T.x - s.pos.x, y: T.y - s.pos.y, z: T.z - s.pos.z }, L = Math.hypot(d.x, d.y, d.z);
      // Dönüşte el noktası hızla yer değiştirir; ancak 0,5 sn boyunca uzak kalırsa nesne takılmış sayılır
      this.far = this.far || [0, 0]; this.far[w] = this.lift[w] > LIFT_TIME && L > SLIP ? this.far[w] + dt : 0;
      if (this.far[w] > 0.5) { this.far[w] = 0; out.push(this.drop(w, 'nesne elimden kaydı; bir yere takıldı.')); continue; }
      // Nesne bir engele dayanmışsa (el uzakta kaldıysa) servo yavaşlar: çarpışma çözümü nesneyi fırlatmasın
      const k = Math.min(L > 0.3 ? 2.5 : MAX_SERVO, L / 0.12) / (L || 1);
      this.phys.setVel(id, { x: d.x * k, y: d.y * k + (this.phys.carry ? 0 : 9.81 * dt), z: d.z * k });   // el kısıtı yoksa yerçekimini dengeleyen pay
    }
    return out;
  }
  carrying(who) { return this.held[who]; }
  liftAmount(who) { return this.held[who] == null ? 0 : Math.min(1, this.lift[who] / LIFT_TIME); }
}

/**
 * Errand: komut zinciri (yaklaş → al/it → git → bırak). ops = { go(spec)→{ok,text}, navActive(), hands, who }
 * Adımlar: {approach:id} {pick:id} {push:id} {go:spec} {drop:true}
 */
export class Errand {
  constructor(steps, ops, label) { this.steps = steps; this.ops = ops; this.i = -1; this.label = label; this.done = false; this.waiting = false; this.retries = 0; }
  _next() {
    const o = this.ops, H = o.hands;
    while (++this.i < this.steps.length) {
      const st = this.steps[this.i];
      if (st.approach != null) {
        const nx = this.steps[this.i + 1], tid = nx?.pick ?? nx?.push, h = tid != null ? H.holder(tid) : null;
        if (h != null && h !== o.who) return this._fail(`${H.agents[h].name} onu tutuyor; önce onun bırakması gerekiyor.`);
        if (!st.behind && H.inReach(o.who, st.approach)) continue;
        // behind: {x,z} verilirse nesnenin o noktaya göre arkasına (itilecek yönün tersine) geçilir
        const tgt = () => { const s = H.phys.state(st.approach); if (!st.behind) return { x: s.pos.x, z: s.pos.z };
          let ax = s.pos.x - st.behind.x, az = s.pos.z - st.behind.z; const L = hyp(ax, az) || 1, k = H.phys.size(st.approach) + 0.42; return { x: s.pos.x - ax / L * k, z: s.pos.z - az / L * k }; };
        const r = o.go({ name: st.name || 'Nesne', target: tgt, arrive: st.behind ? 0.22 : REACH - 0.08 + H.phys.size(st.approach), snap: 0.8 });
        if (!r.ok && st.behind) { st.behind = null; const nx2 = this.steps[this.i + 1]; if (nx2?.push != null) nx2.away = null; this.i--; continue; }   // arkasına geçilemiyorsa düz yaklaş
        if (!r.ok) return this._fail(r.text);
        this.waiting = true; return { type: 'step', text: r.text };
      }
      const r = st.pick != null ? H.pick(o.who, st.pick) : st.push != null ? H.push(o.who, st.push, st.strength || 1, st.away ? (() => { const s = H.phys.state(st.push); const ax = s.pos.x - st.away.x, az = s.pos.z - st.away.z, L = hyp(ax, az) || 1; return { x: ax / L, z: az / L }; })() : null) : st.drop ? H.drop(o.who) : st.go ? o.go(st.go) : { ok: true };
      if (!r.ok && r.need === 'approach' && this.retries++ < 2) {   // arkasına geçilemediyse ikinci denemede düz yaklaş, kendi yönünde it
        const prev = this.steps[this.i - 1]; if (prev?.behind) prev.behind = null; if (st.away) st.away = null; this.i -= 2; continue; }   // nesne kaydıysa yeniden yaklaş
      if (!r.ok) return this._fail(r.text);
      if (st.go) { this.waiting = true; return { type: 'step', text: r.text }; }
      if (this.i < this.steps.length - 1) o.say?.(r.text); else { this.done = true; return { type: 'done', text: r.text }; }
    }
    this.done = true; return { type: 'done', text: `${this.label} tamamlandı.` };
  }
  _fail(text) { this.done = true; return { type: 'failed', text: `${this.label} yarım kaldı: ${text}` }; }
  start() { return this._next(); }
  /** Rota bittiğinde çağrılır: arrived ise sürdür, değilse dur. */
  navEnded(ok, text) { if (this.done || !this.waiting) return null; this.waiting = false; return ok ? this._next() : this._fail(text); }
  cancel() { this.done = true; }
}

/** Türkçe komutlar: "topu al", "mavi küpü al", "bırak", "topu it", "topu banka götür". */
export function parseObjectCmd(q, objects, places) {
  if (/^(bırak|yere bırak|elindekini bırak|onu bırak)$/.test(q)) return { drop: true };
  const m = q.match(/^(.+?) (al|kaldır|it|ittir|götür|taşı)$/); if (!m) return null;
  let s = m[1], verb = m[2], to = null;
  if (verb === 'götür' || verb === 'taşı') {
    for (const p of [...places].sort((a, b) => b.length - a.length)) {
      const re = new RegExp(`^(.+?) ${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'?(y?[ae]|n[ae])$`);
      const k = s.match(re); if (k) { s = k[1]; to = p; break; }
    }
    if (!to) return { error: 'Nereye götüreyim? Örnek: “Topu banka götür”.' };
  }
  const obj = objects.find((o) => o.forms.includes(s.replace(/[’']/g, '')));
  if (!obj) return { error: `“${s}” diye bir nesne tanımıyorum. Top, mavi küp ya da mor küp diyebilirsin.` };
  return { obj: obj.key, verb: verb === 'kaldır' ? 'al' : verb === 'ittir' ? 'it' : verb === 'taşı' ? 'götür' : verb, to };
}
export const OBJECT_FORMS = [
  { key: 'top', forms: ['top', 'topu', 'turuncu top', 'turuncu topu'] },
  { key: 'küp-mavi', forms: ['mavi küp', 'mavi küpü', 'maviyi'] },
  { key: 'küp-mor', forms: ['mor küp', 'mor küpü', 'moru'] },
  { key: 'küp', forms: ['küp', 'küpü', 'kutu', 'kutuyu'] },
];
