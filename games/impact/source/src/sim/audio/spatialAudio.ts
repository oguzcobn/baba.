import * as THREE from 'three';
import { VehicleId, WeatherId } from '../types';

export type ImpactAudioMaterial = 'metal' | 'glass' | 'plastic' | 'concrete' | 'wood';

export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private transWhineOsc: OscillatorNode | null = null;
  private transWhineGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private tireNoiseGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private scrapeGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapePanner: PannerNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public muted = false;
  public volume = 0.65;
  private initialized = false;
  private lastCrashSoundMs = 0;

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Pre-generate 2 seconds of white noise for crashes, scrapes, tires, wind, and rain
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // 1. Dual-Harmonic Engine Synthesizer
      const eFilter = ctx.createBiquadFilter();
      eFilter.type = 'lowpass';
      eFilter.frequency.value = 240;
      eFilter.Q.value = 2.4;

      const eGain = ctx.createGain();
      eGain.gain.value = 0.001;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 48;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 96;

      osc1.connect(eFilter);
      osc2.connect(eFilter);
      eFilter.connect(eGain);
      eGain.connect(master);
      osc1.start();
      osc2.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineFilter = eFilter;
      this.engineGain = eGain;

      // 1b. Transmission / Drivetrain Gear Whine Layer
      const twOsc = ctx.createOscillator();
      twOsc.type = 'triangle';
      twOsc.frequency.value = 420;
      const twGain = ctx.createGain();
      twGain.gain.value = 0;
      twOsc.connect(twGain);
      twGain.connect(master);
      twOsc.start();
      this.transWhineOsc = twOsc;
      this.transWhineGain = twGain;

      // 2. Turbo Spool Whistle Oscillator
      const tOsc = ctx.createOscillator();
      tOsc.type = 'sine';
      tOsc.frequency.value = 1800;
      const tGain = ctx.createGain();
      tGain.gain.value = 0;
      tOsc.connect(tGain);
      tGain.connect(master);
      tOsc.start();
      this.turboOsc = tOsc;
      this.turboGain = tGain;

      // 3. Continuous Tire Scrub / Squeal Loop
      const tireSrc = ctx.createBufferSource();
      tireSrc.buffer = buf;
      tireSrc.loop = true;
      const tireF = ctx.createBiquadFilter();
      tireF.type = 'bandpass';
      tireF.frequency.value = 1350;
      tireF.Q.value = 4.2;
      const tireG = ctx.createGain();
      tireG.gain.value = 0;
      tireSrc.connect(tireF);
      tireF.connect(tireG);
      tireG.connect(master);
      tireSrc.start();
      this.tireFilter = tireF;
      this.tireNoiseGain = tireG;

      // 4. Aerodynamic Wind Noise Loop
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      const windF = ctx.createBiquadFilter();
      windF.type = 'lowpass';
      windF.frequency.value = 420;
      const windG = ctx.createGain();
      windG.gain.value = 0;
      windSrc.connect(windF);
      windF.connect(windG);
      windG.connect(master);
      windSrc.start();
      this.windGain = windG;

      // 5. Weather Rain Ambience Loop
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainF = ctx.createBiquadFilter();
      rainF.type = 'bandpass';
      rainF.frequency.value = 1900;
      rainF.Q.value = 0.6;
      const rainG = ctx.createGain();
      rainG.gain.value = 0;
      rainSrc.connect(rainF);
      rainF.connect(rainG);
      rainG.connect(master);
      rainSrc.start();
      this.rainGain = rainG;

      // 6. Continuous Spatial Metal-Scraping Loop (for sliding impacts & debris)
      const scrapeSrc = ctx.createBufferSource();
      scrapeSrc.buffer = buf;
      scrapeSrc.loop = true;
      const scrapeF = ctx.createBiquadFilter();
      scrapeF.type = 'bandpass';
      scrapeF.frequency.value = 2150;
      scrapeF.Q.value = 5.5;
      const scrapeG = ctx.createGain();
      scrapeG.gain.value = 0;
      const scrapePanner = ctx.createPanner();
      scrapePanner.panningModel = 'HRTF';
      scrapePanner.distanceModel = 'inverse';
      scrapePanner.refDistance = 4;
      scrapePanner.maxDistance = 90;
      scrapeSrc.connect(scrapeF);
      scrapeF.connect(scrapeG);
      scrapeG.connect(scrapePanner);
      scrapePanner.connect(master);
      scrapeSrc.start();
      this.scrapeFilter = scrapeF;
      this.scrapeGain = scrapeG;
      this.scrapePanner = scrapePanner;

      this.initialized = true;
    } catch {
      // Audio context blocked until user gesture
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public updateContinuous(
    vehicleId: VehicleId,
    rpm: number,
    redline: number,
    throttle: number,
    turboBoost: number,
    speedKmh: number,
    tireSlipIntensity: number,
    weather: WeatherId,
    engineStalled: boolean,
    cameraPos: THREE.Vector3,
    cameraForward: THREE.Vector3
  ) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Update 3D spatial listener pose
    const listener = this.ctx.listener;
    if (listener.positionX) {
      listener.positionX.setValueAtTime(cameraPos.x, now);
      listener.positionY.setValueAtTime(cameraPos.y, now);
      listener.positionZ.setValueAtTime(cameraPos.z, now);
      listener.forwardX.setValueAtTime(cameraForward.x, now);
      listener.forwardY.setValueAtTime(cameraForward.y, now);
      listener.forwardZ.setValueAtTime(cameraForward.z, now);
    }

    const pitchScale =
      vehicleId === 'hypercar'
        ? 1.56
        : vehicleId === 'sports'
        ? 1.32
        : vehicleId === 'rally'
        ? 1.22
        : vehicleId === 'truck' || vehicleId === 'bus'
        ? 0.64
        : vehicleId === 'armored'
        ? 0.72
        : vehicleId === 'classic' || vehicleId === 'pickup' || vehicleId === 'muscle'
        ? 0.84
        : 1.0;

    const rpmNorm = THREE.MathUtils.clamp(rpm / Math.max(redline, 1000), 0.1, 1.15);
    const baseHz = Math.max(26, (rpm / 60) * 1.45 * pitchScale);
    if (this.engineOsc1 && this.engineOsc2 && this.engineFilter && this.engineGain) {
      this.engineOsc1.frequency.setTargetAtTime(baseHz, now, 0.04);
      this.engineOsc2.frequency.setTargetAtTime(baseHz * 2.01, now, 0.04);
      this.engineFilter.frequency.setTargetAtTime(
        180 + rpmNorm * 900 + throttle * 650,
        now,
        0.05
      );
      const targetGain = engineStalled ? 0.0 : 0.075 + throttle * 0.09;
      this.engineGain.gain.setTargetAtTime(targetGain, now, 0.05);
    }

    // Transmission / drivetrain gear whine proportional to road speed & load
    if (this.transWhineOsc && this.transWhineGain) {
      const whineHz = 280 + speedKmh * 6.4 + rpmNorm * 320;
      const whineGain = engineStalled
        ? 0
        : THREE.MathUtils.clamp((speedKmh / 140) * (0.008 + throttle * 0.012), 0, 0.022);
      this.transWhineOsc.frequency.setTargetAtTime(whineHz, now, 0.06);
      this.transWhineGain.gain.setTargetAtTime(whineGain, now, 0.08);
    }

    if (this.turboOsc && this.turboGain) {
      const boostPos = Math.max(0, turboBoost);
      this.turboOsc.frequency.setTargetAtTime(1600 + boostPos * 2100, now, 0.08);
      this.turboGain.gain.setTargetAtTime(engineStalled ? 0 : boostPos * 0.025, now, 0.08);
    }

    if (this.tireNoiseGain && this.tireFilter) {
      const isWet = weather === 'rain' || weather === 'heavy_rain';
      this.tireFilter.frequency.setTargetAtTime(isWet ? 950 : 1550, now, 0.08);
      this.tireFilter.Q.setTargetAtTime(isWet ? 1.4 : 4.8, now, 0.08);
      this.tireNoiseGain.gain.setTargetAtTime(
        THREE.MathUtils.clamp(tireSlipIntensity * 0.16, 0, 0.18),
        now,
        0.04
      );
    }

    if (this.windGain) {
      const windLevel = THREE.MathUtils.clamp((speedKmh - 28) / 160, 0, 1) * 0.09;
      this.windGain.gain.setTargetAtTime(windLevel, now, 0.1);
    }

    if (this.rainGain) {
      const rainVol = weather === 'heavy_rain' ? 0.08 : weather === 'rain' ? 0.042 : 0;
      this.rainGain.gain.setTargetAtTime(rainVol, now, 0.25);
    }
  }

  /**
   * Drive continuous 3D spatial metal-scraping audio during sliding ground/barrier contact.
   */
  public updateScrapeAudio(
    worldPos: THREE.Vector3,
    scrapeSpeedMps: number,
    intensity01: number
  ) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.scrapeGain || !this.scrapeFilter || !this.scrapePanner) return;
    const now = this.ctx.currentTime;
    const clamped = this.muted ? 0 : THREE.MathUtils.clamp(intensity01, 0, 1);

    if (clamped < 0.03 || scrapeSpeedMps < 1.2) {
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    this.scrapePanner.positionX.setValueAtTime(worldPos.x, now);
    this.scrapePanner.positionY.setValueAtTime(worldPos.y, now);
    this.scrapePanner.positionZ.setValueAtTime(worldPos.z, now);
    this.scrapeFilter.frequency.setTargetAtTime(
      1450 + Math.min(2200, scrapeSpeedMps * 120),
      now,
      0.05
    );
    this.scrapeGain.gain.setTargetAtTime(clamped * 0.14, now, 0.04);
  }

  /**
   * Trigger layered 3D positional crash audio scaled by collision impulse energy and material.
   */
  public playCrashImpact(
    worldPoint: THREE.Vector3,
    intensity01: number,
    includeGlass: boolean,
    includePlastic: boolean,
    material: ImpactAudioMaterial = 'metal'
  ) {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted)
      return;
    const nowMs = performance.now();
    if (nowMs - this.lastCrashSoundMs < 48) return;
    this.lastCrashSoundMs = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const amp = THREE.MathUtils.clamp(intensity01, 0.1, 1.0);

    // 3D HRTF Spatial Panner at exact world collision coordinate
    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 5;
    panner.maxDistance = 120;
    panner.rolloffFactor = 1.1;
    panner.positionX.setValueAtTime(worldPoint.x, now);
    panner.positionY.setValueAtTime(worldPoint.y, now);
    panner.positionZ.setValueAtTime(worldPoint.z, now);
    panner.connect(this.masterGain);

    // Layer 1: Low-frequency structural chassis thud (deeper on concrete/wood)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    const subBase = material === 'concrete' ? 92 : material === 'wood' ? 128 : 115;
    subOsc.frequency.setValueAtTime(subBase * (0.85 + amp * 0.3), now);
    subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.26);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(amp * (material === 'concrete' ? 0.58 : 0.48), now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    subOsc.connect(subGain);
    subGain.connect(panner);
    subOsc.start(now);
    subOsc.stop(now + 0.34);

    // Layer 2: Material-dependent crunch & sheet-metal folding resonance
    const metalSrc = ctx.createBufferSource();
    metalSrc.buffer = this.noiseBuffer;
    const metalF = ctx.createBiquadFilter();
    metalF.type = 'bandpass';
    const centerHz =
      material === 'concrete'
        ? 360 + amp * 280
        : material === 'plastic'
        ? 980 + amp * 450
        : material === 'wood'
        ? 440 + amp * 260
        : 560 + amp * 440;
    metalF.frequency.setValueAtTime(centerHz, now);
    metalF.Q.value = material === 'metal' ? 1.85 : 1.2;
    const metalGain = ctx.createGain();
    metalGain.gain.setValueAtTime(amp * 0.42, now);
    metalGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38 + amp * 0.28);
    metalSrc.connect(metalF);
    metalF.connect(metalGain);
    metalGain.connect(panner);
    metalSrc.start(now);
    metalSrc.stop(now + 0.7);

    // Layer 3: Tempered glass crack / shatter cascade
    if (includeGlass) {
      const glassSrc = ctx.createBufferSource();
      glassSrc.buffer = this.noiseBuffer;
      const glassF = ctx.createBiquadFilter();
      glassF.type = 'highpass';
      glassF.frequency.value = 3400;
      const glassG = ctx.createGain();
      glassG.gain.setValueAtTime(amp * 0.32, now + 0.015);
      glassG.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      glassSrc.connect(glassF);
      glassF.connect(glassG);
      glassG.connect(panner);
      glassSrc.start(now + 0.015);
      glassSrc.stop(now + 0.55);
    }

    // Layer 4: Sharp plastic bumper / trim snap
    if (includePlastic || material === 'plastic') {
      const snapSrc = ctx.createBufferSource();
      snapSrc.buffer = this.noiseBuffer;
      const snapF = ctx.createBiquadFilter();
      snapF.type = 'bandpass';
      snapF.frequency.value = 2100;
      snapF.Q.value = 3.2;
      const snapG = ctx.createGain();
      snapG.gain.setValueAtTime(amp * 0.24, now);
      snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      snapSrc.connect(snapF);
      snapF.connect(snapG);
      snapG.connect(panner);
      snapSrc.start(now);
      snapSrc.stop(now + 0.14);
    }
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.initialized = false;
    }
  }
}
