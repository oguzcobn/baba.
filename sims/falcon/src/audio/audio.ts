import type { Camera, Vector3 } from 'three';
import type { Aircraft, FlightEvent } from '../physics/aircraft';

/**
 * Procedural sound: every voice is synthesised with Web Audio nodes (oscillators, filtered noise,
 * envelopes) so the simulator ships without audio assets. External views place the engine in 3-D
 * (HRTF panner, distance roll-off, Doppler on the turbine tones); the cockpit view muffles the
 * engine and brings wind, buffet and warning tones forward.
 */
export class FlightAudio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private engineBus!: GainNode;
  private panner!: PannerNode;
  private muffle!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private whine: OscillatorNode[] = [];
  private whineGain!: GainNode;
  private rumbleF!: BiquadFilterNode; private rumbleG!: GainNode;
  private abF!: BiquadFilterNode; private abG!: GainNode; private crackleG!: GainNode;
  private windF!: BiquadFilterNode; private windG!: GainNode;
  private buffetG!: GainNode;
  private rainG!: GainNode;
  private rollG!: GainNode; private rollF!: BiquadFilterNode;
  private warnOsc!: OscillatorNode; private warnG!: GainNode;
  private warnT = 0;
  volume = 0.8;
  muted = false;
  private started = false;
  private prevDist = 0;

  /** Must be called from a user gesture (browser autoplay policy). */
  start(): void {
    if (this.started) { void this.ctx?.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.started = true;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    // white noise source buffer
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // engine chain: voices → engineBus → muffle (cockpit lowpass) → panner → master
    this.engineBus = ctx.createGain();
    this.muffle = ctx.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000;
    this.panner = ctx.createPanner(); this.panner.panningModel = 'HRTF'; this.panner.distanceModel = 'inverse'; this.panner.refDistance = 12; this.panner.rolloffFactor = 1.1; this.panner.maxDistance = 20000;
    this.engineBus.connect(this.muffle).connect(this.panner).connect(this.master);

    // turbine whine: fundamental + blade-pass harmonics through a resonant band-pass
    this.whineGain = ctx.createGain(); this.whineGain.gain.value = 0;
    const wbp = ctx.createBiquadFilter(); wbp.type = 'bandpass'; wbp.Q.value = 2.5; wbp.frequency.value = 2400;
    this.whineGain.connect(wbp).connect(this.engineBus);
    for (const [type, mul, g] of [['sawtooth', 1, 0.12], ['triangle', 2.01, 0.25], ['sine', 3.97, 0.18]] as const) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = 400 * mul;
      const og = ctx.createGain(); og.gain.value = g;
      o.connect(og).connect(this.whineGain); o.start();
      (o as OscillatorNode & { mul?: number }).mul = mul;
      this.whine.push(o);
    }
    // core rumble: low-passed noise
    [this.rumbleF, this.rumbleG] = this.noiseVoice('lowpass', 120, 0.7, this.engineBus);
    // afterburner roar: band of noise plus an amplitude-modulated crackle layer
    [this.abF, this.abG] = this.noiseVoice('lowpass', 900, 0.5, this.engineBus);
    const [, cg] = this.noiseVoice('bandpass', 2200, 1.2, this.engineBus);
    this.crackleG = cg;
    // wind & buffet (not positional)
    [this.windF, this.windG] = this.noiseVoice('bandpass', 600, 0.6, this.master);
    [, this.buffetG] = this.noiseVoice('lowpass', 45, 1.5, this.master);
    [, this.rainG] = this.noiseVoice('highpass', 3500, 0.4, this.master);
    [this.rollF, this.rollG] = this.noiseVoice('lowpass', 300, 1, this.master);
    // warning tone
    this.warnOsc = ctx.createOscillator(); this.warnOsc.type = 'square'; this.warnOsc.frequency.value = 800;
    this.warnG = ctx.createGain(); this.warnG.gain.value = 0;
    const wl = ctx.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 2500;
    this.warnOsc.connect(wl).connect(this.warnG).connect(this.master); this.warnOsc.start();
  }

  private noiseVoice(type: BiquadFilterType, f: number, q: number, out: AudioNode): [BiquadFilterNode, GainNode] {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(flt).connect(g).connect(out); src.start(0, Math.random() * 1.9);
    return [flt, g];
  }

  private set(p: AudioParam, v: number, tc = 0.05): void { p.setTargetAtTime(v, this.ctx!.currentTime, tc); }

  /**
   * @param enginePos render-space engine position
   * @param cockpit whether the camera is in the cockpit
   */
  update(dt: number, ac: Aircraft, cam: Camera, enginePos: Vector3, cockpit: boolean, rain: number, timeScale: number, paused: boolean): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.master.gain.setTargetAtTime(this.muted || paused ? 0 : this.volume, ctx.currentTime, 0.05);
    if (paused) return;
    // listener at the camera
    const L = ctx.listener;
    const f = { x: 0, y: 0, z: -1 }, u = { x: 0, y: 1, z: 0 };
    const q = cam.quaternion;
    const rot = (v: { x: number; y: number; z: number }) => {
      const ix = q.w * v.x + q.y * v.z - q.z * v.y, iy = q.w * v.y + q.z * v.x - q.x * v.z, iz = q.w * v.z + q.x * v.y - q.y * v.x, iw = -q.x * v.x - q.y * v.y - q.z * v.z;
      return { x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y, y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z, z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x };
    };
    const fw = rot(f), up = rot(u);
    const t = ctx.currentTime;
    if (L.positionX) {
      L.positionX.setValueAtTime(cam.position.x, t); L.positionY.setValueAtTime(cam.position.y, t); L.positionZ.setValueAtTime(cam.position.z, t);
      L.forwardX.setValueAtTime(fw.x, t); L.forwardY.setValueAtTime(fw.y, t); L.forwardZ.setValueAtTime(fw.z, t);
      L.upX.setValueAtTime(up.x, t); L.upY.setValueAtTime(up.y, t); L.upZ.setValueAtTime(up.z, t);
      this.panner.positionX.setValueAtTime(enginePos.x, t); this.panner.positionY.setValueAtTime(enginePos.y, t); this.panner.positionZ.setValueAtTime(enginePos.z, t);
    }
    const dist = cam.position.distanceTo(enginePos);
    // Doppler from the rate of change of distance (sim time aware)
    const vr = dt > 0 ? (dist - this.prevDist) / dt : 0;
    this.prevDist = dist;
    const doppler = cockpit ? 1 : Math.min(1.8, Math.max(0.55, 343 / (343 + Math.max(-300, Math.min(300, vr)))));
    const e = ac.engine;
    const run = e.rpm;
    const pitchScale = Math.max(0.25, Math.min(1.5, timeScale)) ** 0.15;
    for (const o of this.whine) {
      const mul = (o as OscillatorNode & { mul?: number }).mul ?? 1;
      this.set(o.frequency, (180 + run * 1250) * mul * doppler * pitchScale, 0.08);
    }
    const alive = e.state === 'off' ? 0 : 1;
    this.set(this.whineGain.gain, alive * Math.max(0, run - 0.1) * (cockpit ? 0.06 : 0.12));
    this.set(this.rumbleG.gain, alive * run * run * (cockpit ? 0.35 : 0.5));
    this.set(this.rumbleF.frequency, 60 + run * 260 * doppler);
    this.set(this.abG.gain, e.ab * (cockpit ? 0.45 : 1.1));
    this.set(this.abF.frequency, 500 + e.ab * 900);
    this.set(this.crackleG.gain, e.ab * (0.25 + 0.25 * Math.random()) * (cockpit ? 0.1 : 0.5), 0.01);
    this.set(this.muffle.frequency, cockpit ? 900 + (ac.canopy > 0.1 ? 4000 : 0) : 20000, 0.1);
    // aerodynamic noise
    const qb = ac.qbar;
    this.set(this.windG.gain, Math.min(0.6, qb / 60000) * (cockpit ? 0.8 : 0.35) * (1 + ac.surfaces.airbrake * 0.8));
    this.set(this.windF.frequency, 300 + Math.min(2500, ac.tas * 5));
    this.set(this.buffetG.gain, Math.min(1, ac.coeffs.buffet * 1.4 + (ac.onGround ? 0 : 0)) * (cockpit ? 0.9 : 0.3));
    this.set(this.rainG.gain, rain * (cockpit ? 0.35 : 0.2));
    // tyre roll on the ground
    this.set(this.rollG.gain, ac.onGround ? Math.min(0.4, ac.groundSpeed / 120) : 0);
    this.set(this.rollF.frequency, 120 + ac.groundSpeed * 6);
    // warnings (cockpit only): stall horn, pull-up, over-G
    this.warnT += dt;
    let warn = 0, wf = 800;
    if (cockpit) {
      const sinkTerrain = !ac.onGround && ac.agl < 300 && ac.vel.y < -25 && !ac.controls.gearDown;
      if (ac.coeffs.stallFactor > 0.25 && !ac.onGround) { warn = Math.sin(this.warnT * 18) > 0 ? 0.08 : 0; wf = 420; }
      else if (sinkTerrain) { warn = (this.warnT % 0.6) < 0.25 ? 0.09 : 0; wf = (this.warnT % 1.2) < 0.6 ? 1000 : 750; }
      else if (ac.nz > 9.2) { warn = (this.warnT % 0.3) < 0.15 ? 0.05 : 0; wf = 1200; }
      else if (ac.fuel < ac.cfg.internalFuel * 0.1 && (this.warnT % 6) < 0.4) { warn = 0.05; wf = 660; }
    }
    this.set(this.warnOsc.frequency, wf, 0.005);
    this.set(this.warnG.gain, warn, 0.01);
  }

  /** One-shot cues for physics events. */
  event(ev: FlightEvent, cockpit: boolean): void {
    switch (ev.type) {
      case 'touchdown': this.burst('bandpass', 1400, 0.35, 0.25, 0.5); this.burst('lowpass', 120, 0.5, 0.25, 0.6); break;
      case 'hardLanding': this.burst('lowpass', 90, 1.0, 0.5, 1); break;
      case 'gearCollapse': this.burst('lowpass', 200, 1.2, 1.2, 1); this.burst('bandpass', 2500, 0.6, 1.5, 0.6); break;
      case 'crash': this.explosion(cockpit ? 0 : 60); break;
      case 'scrape': this.burst('bandpass', 3000, 0.2, 0.3, 0.25); break;
      default: break;
    }
  }

  /** Gear / canopy motor hum. */
  motor(seconds: number): void { this.burst('bandpass', 180, 0.12, seconds, 6); }

  thunder(distance: number): void {
    const ctx = this.ctx; if (!ctx) return;
    const delay = distance / 343;
    const g = Math.max(0.15, Math.min(1, 3000 / distance));
    setTimeout(() => { this.burst('lowpass', 140, g, 3.5, 0.4); this.burst('lowpass', 60, g * 0.8, 5, 0.3); }, delay * 1000);
  }

  gun(): void { this.burst('bandpass', 700, 0.5, 0.05, 1.2); this.burst('lowpass', 150, 0.5, 0.05, 1); }
  launch(): void { this.burst('lowpass', 800, 0.9, 1.6, 0.4); this.burst('bandpass', 2500, 0.4, 1.2, 0.5); }
  flare(): void { this.burst('highpass', 3000, 0.25, 0.25, 1); }
  explosion(distance: number): void {
    const g = Math.max(0.1, Math.min(1.2, 600 / Math.max(50, distance)));
    const d = Math.max(0, distance / 343);
    setTimeout(() => { this.burst('lowpass', 220, g, 2.2, 0.6); this.burst('lowpass', 60, g, 3, 0.5); this.burst('bandpass', 1500, g * 0.4, 0.6, 0.8); }, d * 1000);
  }

  private burst(type: BiquadFilterType, f: number, gain: number, dur: number, q: number): void {
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running') return;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = ctx.createGain(); const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  dispose(): void { void this.ctx?.close(); this.ctx = null; this.started = false; }
}
