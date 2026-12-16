import { EventBus, GameEventMap } from '../core/EventBus';
import { CrowdMood } from './AudioTypes';
import { SpatialAudioEngine } from './SpatialAudioEngine';

export interface CrowdUpdateInput {
  ballX: number;
  ballSpeedMps: number;
  halfLength: number;
  isRain: boolean;
}

/**
 * Dynamic stadium crowd and weather ambience controller:
 * - Continuously scales crowd intensity [0.15 .. 1.0] from attacking box proximity, shots, saves, and goals
 * - Synthesizes subtle looped stadium murmur + rain ambience bed via Web Audio when unlocked
 */
export class DynamicCrowdIntensity {
  private readonly audio: SpatialAudioEngine;
  private readonly bus: EventBus<GameEventMap>;
  private readonly unsubs: Array<() => void> = [];

  private intensity = 0.22;
  private targetIntensity = 0.22;
  private mood: CrowdMood = 'calm';
  private reactionBoost = 0;
  private rainLevel = 0;

  private ambientRunning = false;
  private crowdSource: AudioBufferSourceNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  constructor(audio: SpatialAudioEngine, bus: EventBus<GameEventMap>) {
    this.audio = audio;
    this.bus = bus;
    this.bindEvents();
  }

  private bindEvents(): void {
    this.unsubs.push(
      this.bus.on('match:goal', () => {
        this.reactionBoost = 1.0;
        this.mood = 'goal';
      }),
      this.bus.on('ai:gkSave', () => {
        this.reactionBoost = Math.max(this.reactionBoost, 0.72);
        this.mood = 'save';
      }),
      this.bus.on('physics:collision', (e) => {
        if (e.kind === 'goalpost' || e.kind === 'crossbar') {
          this.reactionBoost = Math.max(this.reactionBoost, 0.68);
          this.mood = 'chance';
          this.audio.playCue('crowd_gasp', e.position, 0.68);
        }
      }),
      this.bus.on('gameplay:kick', (e) => {
        if (e.launchSpeedMps >= 22) {
          this.reactionBoost = Math.max(this.reactionBoost, 0.42);
        }
      }),
      this.bus.on('match:fulltime', () => {
        this.reactionBoost = 0.85;
        this.mood = 'fulltime';
      })
    );
  }

  private ensureAmbientBeds(): void {
    if (this.ambientRunning) return;
    const ctx = this.audio.getAudioContext();
    const dest = this.audio.getMasterInput();
    const noise = this.audio.getNoiseBuffer();
    if (!ctx || !dest || !noise || ctx.state !== 'running') return;

    const crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = noise;
    crowdSrc.loop = true;
    const crowdFilt = ctx.createBiquadFilter();
    crowdFilt.type = 'bandpass';
    crowdFilt.frequency.value = 480;
    crowdFilt.Q.value = 0.6;
    const crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.04;
    crowdSrc.connect(crowdFilt).connect(crowdGain).connect(dest);
    crowdSrc.start();

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noise;
    rainSrc.loop = true;
    const rainFilt = ctx.createBiquadFilter();
    rainFilt.type = 'highpass';
    rainFilt.frequency.value = 2600;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilt).connect(rainGain).connect(dest);
    rainSrc.start();

    this.crowdSource = crowdSrc;
    this.crowdFilter = crowdFilt;
    this.crowdGain = crowdGain;
    this.rainSource = rainSrc;
    this.rainGain = rainGain;
    this.ambientRunning = true;
  }

  public update(dt: number, input: CrowdUpdateInput): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    this.ensureAmbientBeds();

    const zoneNorm = Math.min(1, Math.abs(input.ballX) / Math.max(1, input.halfLength));
    const attackTension = Math.max(0, (zoneNorm - 0.45) / 0.55) * 0.42;
    const paceBonus = Math.min(0.18, (input.ballSpeedMps / 28) * 0.18);

    this.reactionBoost = Math.max(0, this.reactionBoost - safeDt * 0.32);
    this.targetIntensity = Math.min(1, 0.18 + attackTension + paceBonus + this.reactionBoost * 0.72);

    const smooth = 1 - Math.exp(-3.2 * safeDt);
    this.intensity += (this.targetIntensity - this.intensity) * smooth;

    if (this.reactionBoost < 0.15) {
      if (this.intensity > 0.55) this.mood = 'chance';
      else if (this.intensity > 0.34) this.mood = 'building';
      else this.mood = 'calm';
    }

    const targetRain = input.isRain ? 1 : 0;
    this.rainLevel += (targetRain - this.rainLevel) * (1 - Math.exp(-2.5 * safeDt));

    const ctx = this.audio.getAudioContext();
    if (ctx && this.crowdGain && this.crowdFilter) {
      this.crowdGain.gain.setTargetAtTime(0.03 + this.intensity * 0.14, ctx.currentTime, 0.08);
      this.crowdFilter.frequency.setTargetAtTime(420 + this.intensity * 560, ctx.currentTime, 0.08);
    }
    if (ctx && this.rainGain) {
      this.rainGain.gain.setTargetAtTime(this.rainLevel * 0.075, ctx.currentTime, 0.12);
    }

    this.audio.setCrowdDiagnostics(this.intensity, this.mood);
  }

  public getIntensity(): number {
    return this.intensity;
  }

  public getMood(): CrowdMood {
    return this.mood;
  }

  public dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    try {
      this.crowdSource?.stop();
      this.rainSource?.stop();
    } catch {
      // ignore if already stopped
    }
    this.crowdSource = null;
    this.crowdFilter = null;
    this.crowdGain = null;
    this.rainSource = null;
    this.rainGain = null;
    this.ambientRunning = false;
  }
}
