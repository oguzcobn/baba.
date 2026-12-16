import * as THREE from 'three';
import { EventBus, GameEventMap } from './EventBus';

export const LOGIC_HZ = 60;
export const LOGIC_DT = 1 / LOGIC_HZ;
export const PHYSICS_SUBSTEPS = 2;
export const PHYSICS_DT = LOGIC_DT / PHYSICS_SUBSTEPS; // 1 / 120 s
export const MAX_FRAME_DT = 0.05; // Clamp spikes to 50 ms to prevent spiral of death
export const MAX_STEPS_PER_FRAME = 4;

export interface GameLoopCallbacks {
  onPhysicsStep: (physicsDt: number) => void;
  onLogicStep: (logicDt: number) => void;
  onRender: (alpha: number, frameDt: number) => void;
}

export interface LoopMetrics {
  fps: number;
  frameTimeMs: number;
  p95FrameTimeMs: number;
  logicStepsLastFrame: number;
  physicsStepsLastFrame: number;
  totalLogicSteps: number;
  totalPhysicsSteps: number;
  simulatedTime: number;
}

export class GameLoop {
  private readonly callbacks: GameLoopCallbacks;
  private readonly bus?: EventBus<GameEventMap>;
  private readonly timer = new THREE.Timer();
  private accumulator = 0;
  private running = false;
  private paused = false;
  private totalLogicSteps = 0;
  private totalPhysicsSteps = 0;
  private logicStepsLastFrame = 0;
  private physicsStepsLastFrame = 0;
  private readonly frameHistoryMs: number[] = [];
  private readonly maxHistory = 120;
  private visibilityHandler: (() => void) | null = null;
  private renderer: THREE.WebGLRenderer | null = null;

  constructor(callbacks: GameLoopCallbacks, bus?: EventBus<GameEventMap>) {
    this.callbacks = callbacks;
    this.bus = bus;
  }

  public start(renderer: THREE.WebGLRenderer): void {
    if (this.running) return;
    this.running = true;
    this.renderer = renderer;
    this.accumulator = 0;
    this.timer.reset();

    if (typeof document !== 'undefined') {
      this.timer.connect(document);
      this.visibilityHandler = () => {
        const hidden = document.hidden;
        this.setPaused(hidden);
        this.bus?.emit('loop:visibility', { hidden });
      };
      document.addEventListener('visibilitychange', this.visibilityHandler);
    }

    renderer.setAnimationLoop((timestamp: number) => {
      if (!this.running) return;
      this.timer.update(timestamp);
      const rawDt = this.timer.getDelta();
      this.advance(rawDt);
    });
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    this.renderer?.setAnimationLoop(null);
    this.renderer = null;

    if (typeof document !== 'undefined') {
      this.timer.disconnect();
      if (this.visibilityHandler) {
        document.removeEventListener('visibilitychange', this.visibilityHandler);
        this.visibilityHandler = null;
      }
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.timer.reset();
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  /**
   * Advances simulation by a single frame delta (in seconds).
   * Exposed publicly so deterministic Vitest suites can drive exact 30/60/120 Hz cadences.
   */
  public advance(rawDtSeconds: number): { alpha: number; logicSteps: number; physicsSteps: number } {
    if (this.paused) {
      this.logicStepsLastFrame = 0;
      this.physicsStepsLastFrame = 0;
      return { alpha: this.accumulator / LOGIC_DT, logicSteps: 0, physicsSteps: 0 };
    }

    const clampedDt = Math.min(Math.max(rawDtSeconds, 0), MAX_FRAME_DT);
    this.accumulator += clampedDt;

    let logicSteps = 0;
    let physicsSteps = 0;

    while (this.accumulator >= LOGIC_DT - 1e-9 && logicSteps < MAX_STEPS_PER_FRAME) {
      for (let s = 0; s < PHYSICS_SUBSTEPS; s++) {
        this.callbacks.onPhysicsStep(PHYSICS_DT);
        physicsSteps++;
        this.totalPhysicsSteps++;
      }
      this.callbacks.onLogicStep(LOGIC_DT);
      logicSteps++;
      this.totalLogicSteps++;
      this.accumulator -= LOGIC_DT;
      if (this.accumulator < 0) {
        this.accumulator = 0;
      }
    }

    // If hit step cap under extreme hitching, discard leftover backlog cleanly
    if (logicSteps === MAX_STEPS_PER_FRAME && this.accumulator > LOGIC_DT) {
      this.accumulator = 0;
    }

    const alpha = Math.min(Math.max(this.accumulator / LOGIC_DT, 0), 1);
    this.logicStepsLastFrame = logicSteps;
    this.physicsStepsLastFrame = physicsSteps;

    if (rawDtSeconds > 0) {
      this.frameHistoryMs.push(rawDtSeconds * 1000);
      if (this.frameHistoryMs.length > this.maxHistory) {
        this.frameHistoryMs.shift();
      }
    }

    this.callbacks.onRender(alpha, clampedDt);
    return { alpha, logicSteps, physicsSteps };
  }

  public getMetrics(): LoopMetrics {
    const count = this.frameHistoryMs.length;
    if (count === 0) {
      return {
        fps: 0,
        frameTimeMs: 0,
        p95FrameTimeMs: 0,
        logicStepsLastFrame: this.logicStepsLastFrame,
        physicsStepsLastFrame: this.physicsStepsLastFrame,
        totalLogicSteps: this.totalLogicSteps,
        totalPhysicsSteps: this.totalPhysicsSteps,
        simulatedTime: this.totalLogicSteps * LOGIC_DT,
      };
    }

    let sum = 0;
    for (let i = 0; i < count; i++) {
      sum += this.frameHistoryMs[i] ?? 0;
    }
    const avgMs = sum / count;
    const sorted = [...this.frameHistoryMs].sort((a, b) => a - b);
    const p95Index = Math.min(count - 1, Math.floor(count * 0.95));
    const p95Ms = sorted[p95Index] ?? avgMs;

    return {
      fps: avgMs > 0 ? 1000 / avgMs : 0,
      frameTimeMs: avgMs,
      p95FrameTimeMs: p95Ms,
      logicStepsLastFrame: this.logicStepsLastFrame,
      physicsStepsLastFrame: this.physicsStepsLastFrame,
      totalLogicSteps: this.totalLogicSteps,
      totalPhysicsSteps: this.totalPhysicsSteps,
      simulatedTime: this.totalLogicSteps * LOGIC_DT,
    };
  }
}
