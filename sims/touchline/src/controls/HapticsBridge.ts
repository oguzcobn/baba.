export type HapticPatternId =
  | 'tap'
  | 'pass'
  | 'shot'
  | 'powerShot'
  | 'tackle'
  | 'woodwork'
  | 'switch'
  | 'goal';

const HAPTIC_PATTERNS: Record<HapticPatternId, number | number[]> = {
  tap: 10,
  pass: 14,
  shot: 24,
  powerShot: [18, 22, 32],
  tackle: [20, 16, 26],
  woodwork: [30, 20, 18],
  switch: 8,
  goal: [28, 30, 42, 30, 55],
};

/**
 * Optional Vibration API haptics bridge with graceful no-op fallback on unsupported devices
 * (e.g. iOS Safari or desktop browsers) and minimum cooldown throttling.
 */
export class HapticsBridge {
  private enabled = true;
  private lastTriggerMs = -1000;
  private readonly minCooldownMs = 45;
  private triggerCount = 0;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  public getTriggerCount(): number {
    return this.triggerCount;
  }

  public pulse(pattern: HapticPatternId): boolean {
    if (!this.enabled) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastTriggerMs < this.minCooldownMs) return false;

    this.lastTriggerMs = now;
    this.triggerCount += 1;

    if (!this.isSupported()) return false;
    try {
      return navigator.vibrate(HAPTIC_PATTERNS[pattern]);
    } catch {
      return false;
    }
  }
}
