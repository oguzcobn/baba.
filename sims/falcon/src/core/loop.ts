/**
 * Fixed-timestep simulation clock. Physics always advances in exact `step` increments; the
 * renderer receives an interpolation factor so motion is smooth at any frame rate.
 */
export class FixedStepClock {
  accumulator = 0;
  simTime = 0;
  timeScale = 1;
  paused = false;
  /** Max real seconds simulated per frame (avoids the spiral of death after a stall). */
  maxFrame = 0.25;
  constructor(public readonly step = 1 / 240) {}

  /** Advances by real time `dt`, calling `tick(step)` zero or more times. Returns alpha 0..1. */
  advance(dt: number, tick: (step: number) => void): number {
    if (this.paused) return this.accumulator / this.step;
    this.accumulator += Math.min(dt, this.maxFrame) * this.timeScale;
    while (this.accumulator >= this.step) {
      tick(this.step);
      this.accumulator -= this.step;
      this.simTime += this.step;
    }
    return this.accumulator / this.step;
  }
}
