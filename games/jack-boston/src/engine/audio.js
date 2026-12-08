// WebAudio ile sentezlenen sesler: motor, siren, çarpma, silah, yumruk, cam, yağmur ve huzurlu lo-fi radyo
const G5 = [0.16, 0.32, 0.5, 0.72, 1.1], G4 = [0.22, 0.45, 0.7, 1.1];
const ENG = {
  i4: { cyl: 4, idle: 850, red: 6300, h1: 0.9, sub: 0.3, saw: 0.22, nz: 0.35, lp: 520, lpR: 1700, peak: 170, pg: 5, vol: 1, pop: 0.3, crackle: 0.4, gears: G5 },
  i4s: { cyl: 4, idle: 950, red: 7000, h1: 0.8, sub: 0.18, saw: 0.32, nz: 0.4, lp: 700, lpR: 2200, peak: 210, pg: 4, vol: 0.9, pop: 0.5, crackle: 0.8, gears: G5 },
  i4old: { cyl: 4, idle: 780, red: 5200, h1: 0.8, sub: 0.32, saw: 0.3, nz: 0.6, lp: 450, lpR: 1300, peak: 150, pg: 6, vol: 1.05, pop: 0.6, crackle: 1.2, gears: G4 },
  v6: { cyl: 6, idle: 800, red: 7200, h1: 0.9, sub: 0.38, saw: 0.35, nz: 0.35, lp: 600, lpR: 2300, peak: 140, pg: 6, vol: 1.05, pop: 0.6, crackle: 1, gears: G5 },
  v8: { cyl: 8, idle: 680, red: 6000, h1: 1, sub: 0.65, saw: 0.3, nz: 0.4, lp: 420, lpR: 1600, peak: 105, pg: 8, vol: 1.2, pop: 0.8, crackle: 2, lope: true, gears: G4 },
  v8tt: { cyl: 8, idle: 720, red: 7000, h1: 1, sub: 0.55, saw: 0.26, nz: 0.32, lp: 480, lpR: 1900, peak: 115, pg: 7, vol: 1.15, pop: 0.5, crackle: 1.4, gears: G5, turbo: true },
  ev: { ev: true, cyl: 4, idle: 0, red: 1, h1: 0, sub: 0, saw: 0, nz: 0, lp: 400, lpR: 400, peak: 100, pg: 0, vol: 0, pop: 0, crackle: 0, gears: [1.1] },
  diesel: { cyl: 4, idle: 720, red: 4300, h1: 0.7, sub: 0.5, saw: 0.18, nz: 0.75, lp: 380, lpR: 1000, peak: 120, pg: 5, vol: 1.05, pop: 0.1, crackle: 0, gears: G5 },
  moto: { cyl: 2, idle: 1150, red: 10500, h1: 0.85, sub: 0.25, saw: 0.4, nz: 0.5, lp: 900, lpR: 3200, peak: 230, pg: 5, vol: 1.05, pop: 0.7, crackle: 1.5, gears: [0.14, 0.27, 0.42, 0.6, 0.8, 1.1] },
  scooter: { cyl: 1, idle: 1700, red: 8500, h1: 0.6, sub: 0.1, saw: 0.55, nz: 0.7, lp: 1300, lpR: 2600, peak: 420, pg: 4, vol: 0.8, pop: 0, crackle: 0, gears: [1.1] },
  bus: { cyl: 6, idle: 560, red: 2600, h1: 0.7, sub: 0.75, saw: 0.15, nz: 0.7, lp: 300, lpR: 700, peak: 90, pg: 7, vol: 1.2, pop: 0, crackle: 0, gears: G4 },
};
export class Audio {
  constructor() { this.ctx = null; this.enabled = true; this.listener = { x: 0, z: 0 }; this.musicOn = true; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = 0.7 * (this.userVol ?? 1); this.master.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.22; this.musicBus.connect(this.master);
    // gürültü tamponu
    const len = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // motor (oyuncu + yakındaki trafik)
    this.engP = this.makeEngine(this.sfx); this.engT = this.makeEngine(this.sfx); this.eState = { rpm: 0.1, gear: 1, load: 0, dip: 0 };
    // lastik sesi
    this.skidSrc = ctx.createBufferSource(); this.skidSrc.buffer = this.noise; this.skidSrc.loop = true; this.skidF = ctx.createBiquadFilter(); this.skidF.type = 'bandpass'; this.skidF.frequency.value = 1800; this.skidF.Q.value = 3; this.skidG = ctx.createGain(); this.skidG.gain.value = 0;
    this.skidSrc.connect(this.skidF); this.skidF.connect(this.skidG); this.skidG.connect(this.sfx); this.skidSrc.start();
    // siren
    this.sir = { o: ctx.createOscillator(), lfo: ctx.createOscillator(), lg: ctx.createGain(), g: ctx.createGain() };
    this.sir.o.type = 'square'; this.sir.o.frequency.value = 750; this.sir.lfo.frequency.value = 0.9; this.sir.lg.gain.value = 220; this.sir.lfo.connect(this.sir.lg); this.sir.lg.connect(this.sir.o.frequency);
    const sf = ctx.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 1600; this.sir.o.connect(sf); sf.connect(this.sir.g); this.sir.g.gain.value = 0; this.sir.g.connect(this.sfx); this.sir.o.start(); this.sir.lfo.start();
    // yağmur/ortam
    this.amb = ctx.createBufferSource(); this.amb.buffer = this.noise; this.amb.loop = true; this.ambF = ctx.createBiquadFilter(); this.ambF.type = 'lowpass'; this.ambF.frequency.value = 900; this.ambG = ctx.createGain(); this.ambG.gain.value = 0.02;
    this.amb.connect(this.ambF); this.ambF.connect(this.ambG); this.ambG.connect(this.master); this.amb.start();
    this.startMusic();
  }
  vol(x, z, r = 90) { const d = Math.hypot(x - this.listener.x, z - this.listener.z); const v = Math.max(0, 1 - d / r); return Number.isFinite(v) ? v : 0; }
  burst({ dur = 0.2, freq = 1000, q = 1, type = 'lowpass', gain = 0.5, x, z, r, attack = 0.002, pitchDrop = 0 }) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime; const v = x === undefined ? 1 : this.vol(x, z, r); if (v <= 0) return;
    const s = ctx.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; if (pitchDrop) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * pitchDrop), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  tone({ f0 = 200, f1 = 60, dur = 0.2, type = 'sine', gain = 0.5, x, z, r }) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime; const v = x === undefined ? 1 : this.vol(x, z, r); if (v <= 0) return;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  crash(x, z, power) { const p = Math.min(1, power / 15); this.burst({ dur: 0.35 + p * 0.4, freq: 600, gain: 0.35 + p * 0.6, x, z, r: 120, pitchDrop: 0.3 }); this.tone({ f0: 120, f1: 40, dur: 0.3, gain: 0.4 * p + 0.1, x, z }); if (p > 0.4) this.burst({ dur: 0.25, freq: 3500, type: 'highpass', gain: 0.18 * p, x, z }); }
  punch(x, z, heavy) { this.burst({ dur: 0.12, freq: heavy ? 500 : 900, gain: 0.6, x, z, r: 50 }); this.tone({ f0: heavy ? 140 : 200, f1: 60, dur: 0.12, gain: 0.5, x, z }); }
  whoosh() { this.burst({ dur: 0.18, freq: 1200, type: 'bandpass', q: 0.8, gain: 0.15, attack: 0.06 }); }
  // silah sesleri: mermi patlaması (gürültü patlaması) + gövde (düşük ton) + kuyruk yankısı (uzun, kısık gürültü); kalibreye göre
  gun(x, z, kind) {
    if (kind === 'silenced') { this.burst({ dur: 0.09, freq: 1600, type: 'bandpass', gain: 0.3, x, z, r: 40 }); this.tone({ f0: 260, f1: 90, dur: 0.05, gain: 0.18, x, z }); this.tone({ f0: 2400, f1: 1800, dur: 0.03, type: 'square', gain: 0.03, x, z, r: 20 }); return; }
    const P = { pistol: [0.3, 2500, 0.8, 170, 0.18, 0.5], revolver: [0.55, 1800, 1, 120, 0.3, 0.9], smg: [0.16, 3000, 0.62, 200, 0.1, 0.25], shotgun: [0.6, 1300, 1, 100, 0.36, 1.1], rifle: [0.34, 3400, 0.9, 150, 0.16, 0.8], sniper: [0.9, 2200, 1, 80, 0.45, 1.8] }[kind] || [0.3, 2500, 0.8, 170, 0.18, 0.5];
    const [dur, freq, gain, low, lowDur, tail] = P;
    this.burst({ dur, freq, gain, x, z, r: 220, pitchDrop: 0.15, attack: 0.001 });
    this.tone({ f0: low, f1: 32, dur: lowDur, gain: gain * 0.75, x, z, r: 220 });
    if (kind === 'rifle' || kind === 'sniper') this.tone({ f0: 5200, f1: 2600, dur: 0.025, type: 'square', gain: 0.12, x, z, r: 200 }); // süpersonik çatırtı
    setTimeout(() => this.burst({ dur: tail, freq: 700, type: 'lowpass', gain: gain * 0.18, x, z, r: 300, pitchDrop: 0.3, attack: 0.02 }), 60); // bina yankısı
  }
  // şarjör değiştirme: çıkar (klik) → tak (klak) → sürgü/horoz; pompalıda tek tek fişek
  reload(kind, T = 1.5) {
    const click = (t, f, g = 0.12) => setTimeout(() => { this.tone({ f0: f, f1: f * 0.7, dur: 0.035, type: 'square', gain: g }); this.burst({ dur: 0.04, freq: f * 1.6, type: 'bandpass', gain: g * 0.8 }); }, t * 1000);
    if (kind === 'shotgun') { for (let i = 0; i < 5; i++) click(0.25 + i * (T - 0.6) / 5, 900, 0.1); click(T - 0.25, 600, 0.16); click(T - 0.12, 750, 0.16); return; }
    if (kind === 'revolver') { click(0.15, 1200); for (let i = 0; i < 6; i++) click(0.5 + i * 0.22, 2600, 0.05); click(T - 0.2, 1500, 0.14); return; }
    click(0.12, 1100); click(T * 0.55, 800, 0.16); click(T - 0.18, 1400, 0.15); click(T - 0.1, 900, 0.13);
  }
  cycle(x, z, pump) { const a = pump ? 650 : 1300; this.tone({ f0: a, f1: a * 0.7, dur: 0.04, type: 'square', gain: 0.12, x, z, r: 40 }); setTimeout(() => this.tone({ f0: a * 1.2, f1: a * 0.8, dur: 0.04, type: 'square', gain: 0.12, x, z, r: 40 }), 120); }
  dryFire() { this.tone({ f0: 2200, f1: 1800, dur: 0.02, type: 'square', gain: 0.08 }); }
  ricochet(x, z) { this.tone({ f0: 3800 + Math.random() * 1500, f1: 900, dur: 0.22, type: 'sine', gain: 0.08, x, z, r: 60 }); }
  tink(x, z) { this.tone({ f0: 3200 + Math.random() * 1200, f1: 2600, dur: 0.08, type: 'triangle', gain: 0.08, x, z, r: 25 }); }
  glass() { this.burst({ dur: 0.3, freq: 4500, type: 'highpass', gain: 0.25 }); for (let i = 0; i < 4; i++) setTimeout(() => this.tone({ f0: 3000 + Math.random() * 3000, f1: 2500, dur: 0.06, type: 'triangle', gain: 0.06 }), i * 40); }
  explosion(x, z) { this.burst({ dur: 1.8, freq: 400, gain: 1, x, z, r: 300, pitchDrop: 0.1, attack: 0.005 }); this.tone({ f0: 80, f1: 25, dur: 1.2, gain: 1, x, z, r: 300 }); }
  hit() { this.tone({ f0: 900, f1: 300, dur: 0.07, type: 'square', gain: 0.08 }); }
  // uzaktan, yumuşak ezan benzeri ezgi (hicaz dizisi, vibrato, yankı) — sentez
  ezan(gain = 0.07) {
    if (!this.ctx) return 0; const c = this.ctx, t0 = c.currentTime + 0.1; const base = 196;
    const sc = [0, 1, 4, 5, 7, 8, 10, 12].map(k => base * Math.pow(2, k / 12));
    const phr = [[3, 3.2], [4, 1.2], [3, 0.8], [2, 1], [3, 2.6], [0, 0.6], [3, 2.2], [5, 1], [4, 0.8], [3, 0.8], [2, 2.4], [1, 0.8], [0, 3]];
    const o = c.createOscillator(); o.type = 'sawtooth'; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 3;
    const g = c.createGain(); g.gain.value = 0; const lfo = c.createOscillator(); lfo.frequency.value = 5.2; const lg = c.createGain(); lg.gain.value = 4; lfo.connect(lg); lg.connect(o.frequency);
    const dl = c.createDelay(); dl.delayTime.value = 0.38; const fb = c.createGain(); fb.gain.value = 0.42; dl.connect(fb); fb.connect(dl);
    o.connect(f); f.connect(g); g.connect(this.musicBus); g.connect(dl); dl.connect(this.musicBus);
    let t = t0; for (const [n, d] of phr) { o.frequency.setTargetAtTime(sc[n], t, 0.12); g.gain.setTargetAtTime(gain, t, 0.2); g.gain.setTargetAtTime(gain * 0.55, t + d * 0.8, 0.2); t += d; }
    g.gain.setTargetAtTime(0, t, 0.6); o.start(t0); lfo.start(t0); o.stop(t + 3); lfo.stop(t + 3); return t - t0;
  }
  crowd(dur = 2, gain = 0.25) { this.burst({ dur, freq: 700, q: 0.6, type: 'bandpass', gain }); }
  kemence(gain = 0.06) {
    if (!this.ctx) return; const c = this.ctx; let t = c.currentTime + 0.05; const notes = [0, 2, 3, 5, 7, 5, 3, 2, 0, 3, 5, 7, 8, 7, 5, 3]; const b = 440;
    for (let r = 0; r < 4; r++) for (const n of notes) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = b * Math.pow(2, n / 12); const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.03); g.gain.linearRampToValueAtTime(0, t + 0.17); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.2); t += 0.18; }
  }
  pickup() { this.tone({ f0: 660, f1: 990, dur: 0.15, type: 'triangle', gain: 0.2 }); setTimeout(() => this.tone({ f0: 990, f1: 1320, dur: 0.2, type: 'triangle', gain: 0.15 }), 90); }
  horn() { this.tone({ f0: 420, f1: 400, dur: 0.35, type: 'square', gain: 0.12 }); this.tone({ f0: 520, f1: 500, dur: 0.35, type: 'square', gain: 0.1 }); }
  door() { this.tone({ f0: 180, f1: 90, dur: 0.12, gain: 0.3 }); this.burst({ dur: 0.08, freq: 1500, gain: 0.15 }); }
  phone() { for (let i = 0; i < 3; i++) setTimeout(() => { this.tone({ f0: 1400, f1: 1400, dur: 0.12, type: 'sine', gain: 0.12 }); setTimeout(() => this.tone({ f0: 1750, f1: 1750, dur: 0.12, type: 'sine', gain: 0.12 }), 130); }, i * 600); }
  setEngine(on) { if (!on && this.ctx) { for (const e of [this.engP]) { const t = this.ctx.currentTime; e.out.gain.setTargetAtTime(0, t, 0.08); e.tg.gain.setTargetAtTime(0, t, 0.1); e.wg.gain.setTargetAtTime(0, t, 0.1); } } }
  makeEngine(dest) {
    const c = this.ctx; const wave = (h) => { const re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1); h.forEach((a, i) => im[i + 1] = a); return c.createPeriodicWave(re, im); };
    const curve = (k) => { const n = 1024, a = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; a[i] = Math.tanh(k * x) / Math.tanh(k); } return a; };
    const o1 = c.createOscillator(); o1.setPeriodicWave(wave([1, 0.75, 0.55, 0.4, 0.3, 0.2, 0.14, 0.09, 0.06, 0.04]));
    const o2 = c.createOscillator(); o2.type = 'sine'; const o3 = c.createOscillator(); o3.type = 'sawtooth'; o3.detune.value = 14;
    const nz = c.createBufferSource(); nz.buffer = this.noise; nz.loop = true; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 0.8;
    const am = c.createGain(); am.gain.value = 0.5; const amO = c.createOscillator(); amO.type = 'square'; const amG = c.createGain(); amG.gain.value = 0.5; amO.connect(amG); amG.connect(am.gain); nz.connect(nf); nf.connect(am);
    const g1 = c.createGain(), g2 = c.createGain(), g3 = c.createGain(), gn = c.createGain(); o1.connect(g1); o2.connect(g2); o3.connect(g3); am.connect(gn);
    const mix = c.createGain(); mix.gain.value = 0.6; for (const g of [g1, g2, g3, gn]) g.connect(mix);
    const sh = c.createWaveShaper(); sh.curve = curve(2.2); sh.oversample = '2x'; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
    const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 150; pk.Q.value = 1.1; pk.gain.value = 6; const out = c.createGain(); out.gain.value = 0;
    mix.connect(sh); sh.connect(lp); lp.connect(pk); pk.connect(out); out.connect(dest);
    const tz = c.createBufferSource(); tz.buffer = this.noise; tz.loop = true; const tf = c.createBiquadFilter(); tf.type = 'lowpass'; tf.frequency.value = 380; const tg = c.createGain(); tg.gain.value = 0; tz.connect(tf); tf.connect(tg); tg.connect(dest);
    const wz = c.createBufferSource(); wz.buffer = this.noise; wz.loop = true; wz.playbackRate.value = 0.7; const wf = c.createBiquadFilter(); wf.type = 'highpass'; wf.frequency.value = 1100; const wg = c.createGain(); wg.gain.value = 0; wz.connect(wf); wf.connect(wg); wg.connect(dest);
    for (const n of [o1, o2, o3, nz, amO, tz, wz]) n.start();
    return { o1, o2, o3, amO, nf, g1, g2, g3, gn, lp, pk, out, tg, tf, wg, prof: null };
  }
  applyProfile(e, P) { if (e.prof === P) return; e.prof = P; const t = this.ctx.currentTime; e.g1.gain.setValueAtTime(P.h1, t); e.g2.gain.setValueAtTime(P.sub, t); e.g3.gain.setValueAtTime(P.saw, t); e.gn.gain.setValueAtTime(P.nz, t); e.pk.frequency.setValueAtTime(P.peak, t); e.pk.gain.setValueAtTime(P.pg, t); }
  voice(e, P, rpmN, load, gain, dop = 1) {
    if (this._dm) { gain *= this._dm.gain; dop *= this._dm.dop; } // hasarlı motor: teklemeler ve dalgalanan ses
    if (!isFinite(rpmN)) rpmN = 0.1; if (!isFinite(load)) load = 0; if (!isFinite(gain)) gain = 0; if (!isFinite(dop)) dop = 1;
    const t = this.ctx.currentTime, rpm = P.idle + (P.red - P.idle) * rpmN; let f = rpm / 60 * P.cyl / 2 * dop;
    if (P.lope && rpmN < 0.25) f *= 1 + (Math.random() - 0.5) * 0.06;
    e.o1.frequency.setTargetAtTime(f, t, 0.03); e.o2.frequency.setTargetAtTime(f / 2, t, 0.03); e.o3.frequency.setTargetAtTime(f, t, 0.03); e.amO.frequency.setTargetAtTime(f, t, 0.03);
    e.nf.frequency.setTargetAtTime(Math.min(4000, f * 2.6 + 200), t, 0.05); e.lp.frequency.setTargetAtTime(P.lp + rpmN * P.lpR + load * 900, t, 0.05);
    e.out.gain.setTargetAtTime(gain, t, 0.05);
  }
  // st: { on, speed, maxV, throttle, brake, kind, surface, dt }
  engineUpdate(st) {
    if (!this.ctx) return; const P = ENG[st.kind] || ENG.i4, e = this.engP, S = this.eState, t = this.ctx.currentTime; this.applyProfile(e, P);
    // hasar: hp<60 hafif titreme, hp<30 sık tekleme + egzoz patlaması (deterministik olmayan, ama sınırlı)
    const hp = Number.isFinite(st.hp) ? st.hp : 100; this._dm = null;
    if (hp < 60 && st.on) { const sev = 1 - Math.max(0, hp) / 60; const miss = hp < 30 && Math.random() < (st.dt || 0.016) * 4;
      this._dm = { gain: miss ? 0.15 : 1 - sev * 0.15 * Math.random(), dop: 1 + (Math.random() - 0.5) * 0.05 * sev };
      if (hp < 30 && Math.random() < (st.dt || 0.016) * 1.2) this.burst({ dur: 0.07, freq: 500, q: 1.2, type: 'bandpass', gain: 0.14 }); }
    if (!isFinite(st.speed)) st.speed = 0; if (!isFinite(st.dt)) st.dt = 1 / 60; if (!isFinite(S.rpm)) S.rpm = 0.1; if (!isFinite(S.load)) S.load = 0;
    if (!st.on) { e.out.gain.setTargetAtTime(0, t, 0.1); S.rpm = 0.1; if (this.ev) this.ev.g.gain.setTargetAtTime(0, t, 0.1); return; }
    if (P.ev) return this.evUpdate(st, e, t); else if (this.ev) this.ev.g.gain.setTargetAtTime(0, t, 0.1);
    if (st.rpmN != null && isFinite(st.rpmN)) { // fizik motorundan gerçek devir/vites (registry araçları)
      if (st.gear > (S.gear || 1) && S.load > 0.3) { S.dip = 0.12; if (Math.random() < P.pop) this.burst({ dur: 0.05, freq: 900, q: 1.5, type: 'bandpass', gain: 0.12 }); if (P.turbo) this.burst({ dur: 0.18, freq: 3800, q: 6, type: 'bandpass', gain: 0.05 }); }
      S.gear = st.gear; S.rpm += (Math.min(1, 0.08 + st.rpmN * 0.92) - S.rpm) * Math.min(1, st.dt * 12); S.load += ((st.throttle ? 1 : 0) - S.load) * Math.min(1, st.dt * 6);
      S.dip = Math.max(0, (S.dip || 0) - st.dt); this.voice(e, P, S.rpm, S.load, (0.05 + 0.055 * S.load + 0.02 * S.rpm) * P.vol * (S.dip > 0 ? 0.45 : 1));
      const sp2 = Math.abs(st.speed); e.tg.gain.setTargetAtTime(Math.min(1, sp2 / 28) * 0.05, t, 0.1); e.tf.frequency.setTargetAtTime(220 + sp2 * 14, t, 0.1); e.wg.gain.setTargetAtTime(Math.min(0.08, (sp2 / 45) ** 2 * 0.08), t, 0.15); return;
    }
    const sf = Math.min(1.05, Math.abs(st.speed) / st.maxV), B = P.gears; let gear = 1; while (gear < B.length && sf > B[gear - 1]) gear++;
    if (gear > S.gear && S.load > 0.3) { S.dip = 0.12; if (Math.random() < P.pop) this.burst({ dur: 0.05, freq: 900, q: 1.5, type: 'bandpass', gain: 0.12 }); }
    S.gear = gear; const lo = gear > 1 ? B[gear - 2] : 0, hi = B[gear - 1];
    let target = gear === 1 && sf < 0.05 ? 0.04 + st.throttle * 0.42 : 0.28 + 0.66 * Math.min(1, (sf - lo) / (hi - lo));
    if (st.reverse) target = Math.min(0.55, 0.08 + sf * 3);
    if (st.slip) target = Math.min(1, target + 0.25);
    S.rpm += (target - S.rpm) * Math.min(1, st.dt * (target > S.rpm ? 7 : 4.5)); S.load += ((st.throttle ? 1 : 0) - S.load) * Math.min(1, st.dt * 6);
    if (!st.throttle && S.rpm > 0.68 && Math.random() < st.dt * P.crackle) this.burst({ dur: 0.04, freq: 1400, q: 2, type: 'bandpass', gain: 0.06 });
    S.dip = Math.max(0, S.dip - st.dt); const dipK = S.dip > 0 ? 0.45 : 1;
    this.voice(e, P, Math.max(0, S.rpm), S.load, (0.05 + 0.055 * S.load + 0.02 * S.rpm) * P.vol * dipK);
    const rough = st.surface === 'grass' || st.surface === 'sand' || st.surface === 'dirt' ? 1.8 : 1; const sp = Math.abs(st.speed);
    e.tg.gain.setTargetAtTime(Math.min(1, sp / 28) * 0.05 * rough, t, 0.1); e.tf.frequency.setTargetAtTime(220 + sp * 14 * rough, t, 0.1); e.wg.gain.setTargetAtTime(Math.min(0.06, (sp / 40) ** 2 * 0.06), t, 0.15);
  }
  // Elektrik motoru: içten yanmalı motor sesi YOK — hıza bağlı inverter/motor vınlaması (iki harmonik), düşük hızda yaya uyarı uğultusu, lastik+rüzgâr
  evUpdate(st, e, t) {
    const c = this.ctx; e.out.gain.setTargetAtTime(0, t, 0.05);
    if (!this.ev) { const g = c.createGain(); g.gain.value = 0; const o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(); o1.type = 'sine'; o2.type = 'triangle'; o3.type = 'sine';
      const g1 = c.createGain(), g2 = c.createGain(), g3 = c.createGain(); g1.gain.value = 0.6; g2.gain.value = 0.18; g3.gain.value = 0; o1.connect(g1).connect(g); o2.connect(g2).connect(g); o3.connect(g3).connect(g); g.connect(this.master); [o1, o2, o3].forEach(o => o.start()); this.ev = { g, o1, o2, o3, g3 }; }
    const sp = Math.abs(st.speed), E = this.ev, load = st.throttle ? 1 : 0.35;
    E.o1.frequency.setTargetAtTime(180 + sp * 52, t, 0.05); E.o2.frequency.setTargetAtTime(360 + sp * 104, t, 0.05);
    E.o3.frequency.setTargetAtTime(420 + sp * 6, t, 0.1); E.g3.gain.setTargetAtTime(sp < 8 ? 0.5 : 0, t, 0.2); // AVAS benzeri düşük hız uyarısı
    E.g.gain.setTargetAtTime((0.012 + Math.min(1, sp / 40) * 0.03) * load, t, 0.08);
    e.tg.gain.setTargetAtTime(Math.min(1, sp / 28) * 0.06, t, 0.1); e.tf.frequency.setTargetAtTime(220 + sp * 14, t, 0.1); e.wg.gain.setTargetAtTime(Math.min(0.09, (sp / 45) ** 2 * 0.09), t, 0.15);
  }
  // en yakındaki trafik aracı: mesafe zayıflaması + basit Doppler
  trafficUpdate(car, dist, vr) {
    if (!this.ctx) return; const e = this.engT, t = this.ctx.currentTime; if (car && (!isFinite(dist) || !isFinite(vr) || !isFinite(car.speed))) car = null;
    if (!car) { e.out.gain.setTargetAtTime(0, t, 0.2); e.tg.gain.setTargetAtTime(0, t, 0.2); return; }
    const P = ENG[car.K.eng] || ENG.i4; this.applyProfile(e, P); const sf = Math.min(1, Math.abs(car.speed || 0) / car.K.maxV); const B = P.gears; let g = 1; while (g < B.length && sf > B[g - 1]) g++;
    const lo = g > 1 ? B[g - 2] : 0, rpmN = 0.25 + 0.6 * Math.min(1, (sf - lo) / (B[g - 1] - lo)); const att = Math.max(0, 1 - dist / 38) ** 1.6; const dop = Math.max(0.8, Math.min(1.25, 1 + vr / 90));
    this.voice(e, P, rpmN, 0.5, (0.045 + 0.03 * rpmN) * P.vol * att, dop); e.tg.gain.setTargetAtTime(sf * 0.05 * att, t, 0.1); e.wg.gain.setTargetAtTime(0, t, 0.1);
  }
  setSkid(v) { if (this.ctx) this.skidG.gain.setTargetAtTime(v * 0.18, this.ctx.currentTime, 0.04); }
  // Takip müziği (prosedürel): yıldız arttıkça tempo/katman artar — bas nabzı (minör arpej), hi-hat, 4★+ gerilim pedi, 5★ davul. 0 = susar (yumuşak geçiş)
  pursuit(level) {
    if (!this.ctx) return; const c = this.ctx;
    if (!this.pm) { const g = c.createGain(); g.gain.value = 0; g.connect(this.master); this.pm = { g, lvl: 0, step: 0, next: 0 }; }
    const P = this.pm; P.lvl = level; P.g.gain.setTargetAtTime(level ? 0.11 + level * 0.012 : 0, c.currentTime, level ? 0.6 : 1.8);
    if (!level || P.timer) return;
    P.timer = setInterval(() => {
      if (!P.lvl && P.g.gain.value < 0.003) { clearInterval(P.timer); P.timer = null; return; }
      const bpm = 112 + P.lvl * 8, st = 60 / bpm / 2; let t = Math.max(c.currentTime + 0.02, P.next);
      while (t < c.currentTime + 0.25) { const i = P.step++ % 16, root = [55, 55, 65.4, 49][(P.step >> 4) % 4];
        const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = root * (i % 4 === 2 ? 1.5 : 1); f.type = 'lowpass'; f.frequency.value = 300 + P.lvl * 120; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + st * 0.9); o.connect(f).connect(g).connect(P.g); o.start(t); o.stop(t + st);
        if (P.lvl >= 2 && i % 2 === 1) { const b = c.createBufferSource(); b.buffer = this.noiseBuf || (this.noiseBuf = (() => { const nb = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate), d = nb.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; return nb; })()); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const hg = c.createGain(); hg.gain.setValueAtTime(0.18, t); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); b.connect(hp).connect(hg).connect(P.g); b.start(t); b.stop(t + 0.05); }
        if (P.lvl >= 5 && (i % 8 === 0 || i % 8 === 6)) { const k = c.createOscillator(), kg = c.createGain(); k.frequency.setValueAtTime(120, t); k.frequency.exponentialRampToValueAtTime(40, t + 0.12); kg.gain.setValueAtTime(0.7, t); kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); k.connect(kg).connect(P.g); k.start(t); k.stop(t + 0.2); }
        if (P.lvl >= 4 && i === 0) { const pd = c.createOscillator(), pg = c.createGain(); pd.type = 'triangle'; pd.frequency.value = root * 4 * 1.189; pg.gain.setValueAtTime(0.0001, t); pg.gain.exponentialRampToValueAtTime(0.12, t + 0.4); pg.gain.exponentialRampToValueAtTime(0.0001, t + st * 15); pd.connect(pg).connect(P.g); pd.start(t); pd.stop(t + st * 16); }
        t += st; }
      P.next = t;
    }, 100);
  }
  setSiren(v) { if (this.ctx) this.sir.g.gain.setTargetAtTime(v * 0.08, this.ctx.currentTime, 0.1); }
  setRain(v) { if (this.ctx) { this.ambG.gain.setTargetAtTime(0.02 + v * 0.16, this.ctx.currentTime, 0.5); this.ambF.frequency.setTargetAtTime(v ? 2500 : 700, this.ctx.currentTime, 0.5); } }
  // Huzurlu lo-fi radyo: yumuşak akorlar + bas + ara sıra piyano notası
  startMusic() {
    const ctx = this.ctx; const STY = { sunset_lofi: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], rainy_jazz: [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [45, 48, 52, 55]], acoustic_evening: [[48, 52, 55, 60], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]] }; let bar = 0;
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const play = () => {
      if (!this.ctx) return; const t = ctx.currentTime + 0.05; const chords = STY[this.style] || STY.sunset_lofi; const ch = chords[bar % 4]; const dur = this.style === 'rainy_jazz' ? 3.8 : 3.2;
      if (this.musicOn) {
        for (const n of ch) {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(n); o.detune.value = (Math.random() - .5) * 12;
          const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; const g = ctx.createGain();
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
          o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + dur + 0.1);
        }
        const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = mtof(ch[0] - 12); const bg = ctx.createGain(); bg.gain.setValueAtTime(0.25, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 1.5); b.connect(bg); bg.connect(this.musicBus); b.start(t); b.stop(t + 1.6);
        for (let k = 0; k < 4; k++) if (Math.random() < 0.55) {
          const n = ch[(Math.random() * 4) | 0] + 12 + (Math.random() < 0.3 ? 2 : 0); const tt = t + k * 0.8 + (Math.random() < .5 ? 0.4 : 0);
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(n); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.12, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + 1.2);
          o.connect(g); g.connect(this.musicBus); o.start(tt); o.stop(tt + 1.3);
        }
        // vinyl çıtırtısı
        this.burst({ dur: 0.04, freq: 5000, type: 'highpass', gain: 0.02 });
      }
      bar++; setTimeout(play, dur * 1000 - 50);
    };
    play();
  }
}
