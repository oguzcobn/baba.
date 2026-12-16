import { EventBus, GameEventMap } from '../core/EventBus';
import {
  AudioEngineDiagnostics,
  AudioTriggerRecord,
  CrowdMood,
  SoundCueId,
  SpatialPoint3,
} from './AudioTypes';

interface WebAudioWindow {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

/**
 * Spatial Web Audio API engine for TOUCHLINE.:
 * - Master DynamicsCompressorNode limiter prevents clipping under dense crowd + kick + whistle stacks
 * - PannerNode (equalpower / HRTF) anchors kicks, bounces, footsteps, and woodwork hits to 3D pitch coordinates
 * - Velocity-layered procedural foley synthesis (zero external CDN dependencies, instant mobile load)
 * - Clean mobile unlock on first touch/pointer/keyboard gesture
 * - Graceful headless/Node fallback with full trigger telemetry for deterministic testing
 */
export class SpatialAudioEngine {
  private readonly bus: EventBus<GameEventMap>;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private unlocked = false;
  private muted = false;
  private masterVolume = 0.85;
  private peakGainClamped = false;

  private readonly unsubs: Array<() => void> = [];
  private readonly triggerHistory: AudioTriggerRecord[] = [];
  private readonly maxHistory = 64;
  private unlockHandler: (() => void) | null = null;

  private crowdIntensity = 0.2;
  private crowdMood: CrowdMood = 'calm';

  constructor(bus: EventBus<GameEventMap>) {
    this.bus = bus;
    this.bindEventBus();
    this.attachMobileUnlockListeners();
  }

  private getAudioContextCtor(): typeof AudioContext | null {
    if (typeof window === 'undefined') return null;
    const w = window as WebAudioWindow;
    return w.AudioContext ?? w.webkitAudioContext ?? null;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = this.getAudioContextCtor();
    if (!Ctor) return null;

    try {
      const ctx = new Ctor();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -6;
      compressor.knee.value = 12;
      compressor.ratio.value = 12;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.12;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.masterVolume;

      master.connect(compressor);
      compressor.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.noiseBuffer = this.createNoiseBuffer(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 1.5));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Deterministic xorshift white noise
    let seed = 0x517cc1b7;
    for (let i = 0; i < length; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      data[i] = ((seed >>> 0) / 0xffffffff) * 2 - 1;
    }
    return buffer;
  }

  private attachMobileUnlockListeners(): void {
    if (typeof window === 'undefined') return;
    this.unlockHandler = () => {
      void this.unlock();
    };
    window.addEventListener('pointerdown', this.unlockHandler, { passive: true });
    window.addEventListener('touchstart', this.unlockHandler, { passive: true });
    window.addEventListener('keydown', this.unlockHandler, { passive: true });
  }

  private detachMobileUnlockListeners(): void {
    if (typeof window === 'undefined' || !this.unlockHandler) return;
    window.removeEventListener('pointerdown', this.unlockHandler);
    window.removeEventListener('touchstart', this.unlockHandler);
    window.removeEventListener('keydown', this.unlockHandler);
    this.unlockHandler = null;
  }

  /**
   * Unlocks Web Audio on first user gesture (required by iOS Safari & Android Chrome).
   */
  public async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) {
      this.unlocked = true;
      this.detachMobileUnlockListeners();
      return true;
    }

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Play a silent 1-sample buffer to guarantee iOS Safari unlock
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);

      this.unlocked = ctx.state === 'running' || ctx.state !== 'closed';
      if (this.unlocked) {
        this.detachMobileUnlockListeners();
      }
      return this.unlocked;
    } catch {
      return false;
    }
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  public getMasterInput(): GainNode | null {
    return this.masterGain;
  }

  public getNoiseBuffer(): AudioBuffer | null {
    return this.noiseBuffer;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.02);
    }
  }

  public updateListener(position: SpatialPoint3, lookAt: SpatialPoint3): void {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    if (listener.positionX) {
      listener.positionX.value = position.x;
      listener.positionY.value = position.y;
      listener.positionZ.value = position.z;
    } else if ('setPosition' in listener) {
      listener.setPosition(position.x, position.y, position.z);
    }

    const dx = lookAt.x - position.x;
    const dy = lookAt.y - position.y;
    const dz = lookAt.z - position.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const fx = dx / len;
    const fy = dy / len;
    const fz = dz / len;

    if (listener.forwardX) {
      listener.forwardX.value = fx;
      listener.forwardY.value = fy;
      listener.forwardZ.value = fz;
      listener.upX.value = 0;
      listener.upY.value = 1;
      listener.upZ.value = 0;
    } else if ('setOrientation' in listener) {
      listener.setOrientation(fx, fy, fz, 0, 1, 0);
    }
  }

  public setCrowdDiagnostics(intensity: number, mood: CrowdMood): void {
    this.crowdIntensity = intensity;
    this.crowdMood = mood;
  }

  private bindEventBus(): void {
    this.unsubs.push(
      this.bus.on('gameplay:kick', (e) => {
        let cue: SoundCueId = 'kick_soft';
        if (e.profile === 'header') cue = 'kick_header';
        else if (e.profile === 'volley') cue = 'kick_volley';
        else if (e.launchSpeedMps >= 19 || e.profile === 'power_shot' || e.profile === 'curled_shot') {
          cue = 'kick_power';
        }
        const gain = Math.min(1, Math.max(0.28, e.launchSpeedMps / 30));
        this.playCue(cue, { x: 0, y: 0.2, z: 0 }, gain);
      }),

      this.bus.on('gameplay:touch', (e) => {
        const gain = Math.min(0.6, Math.max(0.16, e.ballSpeedMps / 18));
        this.playCue('kick_soft', { x: 0, y: 0.12, z: 0 }, gain, 1.15);
      }),

      this.bus.on('gameplay:duel', (e) => {
        if (e.kind === 'sliding_tackle') {
          this.playCue('grass_slide', { x: 0, y: 0.1, z: 0 }, 0.72);
        }
      }),

      this.bus.on('physics:collision', (e) => {
        if (e.kind === 'goalpost' || e.kind === 'crossbar') {
          const gain = Math.min(1, Math.max(0.35, e.impactSpeed / 22));
          this.playCue('goalpost_hit', e.position, gain);
        } else if (e.kind === 'net') {
          const gain = Math.min(0.85, Math.max(0.25, e.impactSpeed / 18));
          this.playCue('net_swish', e.position, gain);
        } else if (e.kind === 'ground' && e.impactSpeed > 1.35) {
          const gain = Math.min(0.75, Math.max(0.14, e.impactSpeed / 14));
          this.playCue('ball_bounce', e.position, gain);
        }
      }),

      this.bus.on('anim:sync', (e) => {
        if (e.eventType === 'onFootstep') {
          this.playCue('footstep', { x: 0, y: 0.05, z: 0 }, 0.18, e.foot === 'left' ? 0.96 : 1.04);
        }
      }),

      this.bus.on('match:whistle', (e) => {
        if (e.reason === 'fulltime' || e.reason === 'halftime') {
          this.playCue('whistle_fulltime', { x: 0, y: 1.6, z: 0 }, 0.85);
        } else if (e.reason === 'foul' || e.reason === 'penalty') {
          this.playCue('whistle_long', { x: 0, y: 1.6, z: 0 }, 0.82);
        } else {
          this.playCue('whistle_short', { x: 0, y: 1.6, z: 0 }, 0.72);
        }
      }),

      this.bus.on('match:goal', () => {
        this.playCue('crowd_goal', { x: 0, y: 4, z: 0 }, 0.95);
      }),

      this.bus.on('ai:gkSave', () => {
        this.playCue('crowd_save', { x: 0, y: 2, z: 0 }, 0.78);
      })
    );
  }

  public playCue(
    cue: SoundCueId,
    position: SpatialPoint3 = { x: 0, y: 0, z: 0 },
    rawGain = 0.75,
    pitchRate = 1.0
  ): AudioTriggerRecord {
    let gain = rawGain;
    if (gain > 1.0) {
      gain = 1.0;
      this.peakGainClamped = true;
    } else if (gain < 0) {
      gain = 0;
    }

    const record: AudioTriggerRecord = {
      cue,
      gain,
      position: { x: position.x, y: position.y, z: position.z },
      timestampMs: Date.now(),
      pitchRate,
    };

    this.triggerHistory.push(record);
    if (this.triggerHistory.length > this.maxHistory) {
      this.triggerHistory.shift();
    }

    if (!this.muted && this.ctx && this.masterGain && this.ctx.state === 'running') {
      this.synthesizeCue(this.ctx, this.masterGain, record);
    }

    return record;
  }

  private createSpatialOut(ctx: AudioContext, dest: AudioNode, pos: SpatialPoint3): AudioNode {
    if (typeof ctx.createPanner !== 'function') return dest;
    const panner = ctx.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 10;
    panner.maxDistance = 120;
    panner.rolloffFactor = 0.7;
    if (panner.positionX) {
      panner.positionX.value = pos.x;
      panner.positionY.value = pos.y;
      panner.positionZ.value = pos.z;
    } else if ('setPosition' in panner) {
      panner.setPosition(pos.x, pos.y, pos.z);
    }
    panner.connect(dest);
    return panner;
  }

  private synthesizeCue(ctx: AudioContext, dest: AudioNode, rec: AudioTriggerRecord): void {
    const now = ctx.currentTime;
    const out = this.createSpatialOut(ctx, dest, rec.position);
    const g = rec.gain * 0.75;

    switch (rec.cue) {
      case 'kick_soft':
      case 'kick_power':
      case 'kick_volley':
      case 'kick_header': {
        const isPower = rec.cue === 'kick_power' || rec.cue === 'kick_volley';
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        const startFreq = (rec.cue === 'kick_header' ? 120 : isPower ? 175 : 145) * rec.pitchRate;
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + (isPower ? 0.14 : 0.09));
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(g, now + 0.004);
        env.gain.exponentialRampToValueAtTime(0.001, now + (isPower ? 0.18 : 0.11));
        osc.connect(env).connect(out);
        osc.start(now);
        osc.stop(now + 0.2);

        // Leather slap transient
        if (this.noiseBuffer) {
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = isPower ? 1400 : 950;
          bp.Q.value = 1.4;
          const nEnv = ctx.createGain();
          nEnv.gain.setValueAtTime(g * 0.55, now);
          nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
          nSrc.connect(bp).connect(nEnv).connect(out);
          nSrc.start(now);
          nSrc.stop(now + 0.07);
        }
        break;
      }

      case 'ball_bounce': {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(115 * rec.pitchRate, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.07);
        env.gain.setValueAtTime(g * 0.6, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(env).connect(out);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }

      case 'footstep':
      case 'grass_slide':
      case 'net_swish': {
        if (!this.noiseBuffer) break;
        const dur = rec.cue === 'grass_slide' ? 0.34 : rec.cue === 'net_swish' ? 0.28 : 0.05;
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = rec.cue === 'net_swish' ? 2400 : rec.cue === 'grass_slide' ? 1100 : 750;
        filt.Q.value = rec.cue === 'net_swish' ? 0.9 : 1.2;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(g * 0.5, now + 0.012);
        env.gain.exponentialRampToValueAtTime(0.001, now + dur);
        nSrc.connect(filt).connect(env).connect(out);
        nSrc.start(now);
        nSrc.stop(now + dur + 0.02);
        break;
      }

      case 'goalpost_hit': {
        // Metallic cylinder resonant modes
        const freqs = [310, 685, 1190];
        for (let i = 0; i < freqs.length; i++) {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = i === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freqs[i]! * rec.pitchRate, now);
          const decay = 0.42 - i * 0.1;
          env.gain.setValueAtTime((g * 0.45) / (i + 1), now);
          env.gain.exponentialRampToValueAtTime(0.001, now + decay);
          osc.connect(env).connect(out);
          osc.start(now);
          osc.stop(now + decay + 0.02);
        }
        break;
      }

      case 'whistle_short':
      case 'whistle_long':
      case 'whistle_fulltime': {
        const bursts =
          rec.cue === 'whistle_fulltime'
            ? [
                [0, 0.18],
                [0.24, 0.18],
                [0.48, 0.45],
              ]
            : rec.cue === 'whistle_long'
            ? [[0, 0.42]]
            : [[0, 0.18]];
        for (const [offset, dur] of bursts) {
          const t0 = now + offset!;
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          const env = ctx.createGain();

          osc1.type = 'sine';
          osc2.type = 'sine';
          osc1.frequency.setValueAtTime(2740, t0);
          osc2.frequency.setValueAtTime(2920, t0);

          // Pea trill modulation (~34 Hz)
          lfo.frequency.setValueAtTime(34, t0);
          lfoGain.gain.setValueAtTime(85, t0);
          lfo.connect(lfoGain).connect(osc1.frequency);

          env.gain.setValueAtTime(0.001, t0);
          env.gain.linearRampToValueAtTime(g * 0.28, t0 + 0.015);
          env.gain.setValueAtTime(g * 0.26, t0 + dur! - 0.03);
          env.gain.exponentialRampToValueAtTime(0.001, t0 + dur!);

          osc1.connect(env);
          osc2.connect(env);
          env.connect(out);

          osc1.start(t0);
          osc2.start(t0);
          lfo.start(t0);
          osc1.stop(t0 + dur! + 0.02);
          osc2.stop(t0 + dur! + 0.02);
          lfo.stop(t0 + dur! + 0.02);
        }
        break;
      }

      case 'crowd_gasp':
      case 'crowd_save':
      case 'crowd_goal': {
        if (!this.noiseBuffer) break;
        const dur = rec.cue === 'crowd_goal' ? 1.45 : 0.72;
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        nSrc.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(rec.cue === 'crowd_goal' ? 920 : 680, now);
        bp.Q.value = 0.75;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(g * 0.55, now + 0.08);
        env.gain.exponentialRampToValueAtTime(0.001, now + dur);
        nSrc.connect(bp).connect(env).connect(out);
        nSrc.start(now);
        nSrc.stop(now + dur + 0.04);
        break;
      }

      case 'menu_click': {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.035);
        env.gain.setValueAtTime(g * 0.22, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(env).connect(dest);
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      }
    }
  }

  public getTriggerHistory(): readonly AudioTriggerRecord[] {
    return this.triggerHistory;
  }

  public getDiagnostics(): AudioEngineDiagnostics {
    return {
      unlocked: this.unlocked,
      muted: this.muted,
      hasWebAudio: this.ctx !== null,
      masterVolume: this.masterVolume,
      peakGainClamped: this.peakGainClamped,
      totalTriggers: this.triggerHistory.length,
      recentCues: this.triggerHistory.slice(-8).map((r) => r.cue),
      crowdIntensity: this.crowdIntensity,
      crowdMood: this.crowdMood,
    };
  }

  public dispose(): void {
    this.detachMobileUnlockListeners();
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.masterGain = null;
    this.noiseBuffer = null;
  }
}
