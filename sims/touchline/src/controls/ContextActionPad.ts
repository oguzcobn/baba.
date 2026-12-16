import { ContextActionId, ControlMode, QueuedActionCommand } from './ControlTypes';

export type ActionSlotKey = 'primary' | 'secondary' | 'tertiary' | 'sprint';

export interface ActiveSlotPress {
  slot: ActionSlotKey;
  action: ContextActionId;
  pointerId: number;
  pressedAtMs: number;
  chargeRatio: number;
}

export interface SlotDescriptor {
  slot: ActionSlotKey;
  action: ContextActionId;
  label: string;
  chargeable: boolean;
}

const ATTACK_SLOTS: Record<ActionSlotKey, SlotDescriptor> = {
  primary: { slot: 'primary', action: 'pass', label: 'PASS', chargeable: true },
  secondary: { slot: 'secondary', action: 'shoot', label: 'SHOOT', chargeable: true },
  tertiary: { slot: 'tertiary', action: 'through', label: 'THROUGH', chargeable: true },
  sprint: { slot: 'sprint', action: 'sprint', label: 'SPRINT', chargeable: false },
};

const DEFENSE_SLOTS: Record<ActionSlotKey, SlotDescriptor> = {
  primary: { slot: 'primary', action: 'switch', label: 'SWITCH', chargeable: false },
  secondary: { slot: 'secondary', action: 'slide', label: 'SLIDE', chargeable: false },
  tertiary: { slot: 'tertiary', action: 'tackle', label: 'TACKLE', chargeable: false },
  sprint: { slot: 'sprint', action: 'sprint', label: 'SPRINT', chargeable: false },
};

/**
 * Multi-touch context-sensitive right-side action pad:
 * - Tracks independent pointerIds per slot (Sprint + Charge Shoot simultaneously)
 * - Short press (< 160 ms) triggers crisp normal pass/shot; holding charges up to 1.0 over 650 ms
 * - Contextually flips Attack (Pass / Shoot / Through / Sprint) <-> Defense (Switch / Slide / Tackle / Sprint)
 */
export class ContextActionPad {
  private mode: ControlMode = 'attack';
  private readonly activePresses = new Map<ActionSlotKey, ActiveSlotPress>();
  private readonly queue: QueuedActionCommand[] = [];
  private readonly shortPressThresholdMs = 160;
  private readonly fullChargeDurationMs = 650;

  public setMode(mode: ControlMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
  }

  public getMode(): ControlMode {
    return this.mode;
  }

  public getSlotDescriptors(): Record<ActionSlotKey, SlotDescriptor> {
    return this.mode === 'attack' ? ATTACK_SLOTS : DEFENSE_SLOTS;
  }

  public getActivePresses(): ReadonlyMap<ActionSlotKey, ActiveSlotPress> {
    return this.activePresses;
  }

  public getActivePointerCount(): number {
    return this.activePresses.size;
  }

  public isSprintHeld(): boolean {
    return this.activePresses.has('sprint');
  }

  public isPressHeld(): boolean {
    return this.mode === 'defense' && this.activePresses.has('tertiary');
  }

  public handleSlotDown(slot: ActionSlotKey, pointerId: number, nowMs: number): void {
    const desc = this.getSlotDescriptors()[slot];
    this.activePresses.set(slot, {
      slot,
      action: desc.action,
      pointerId,
      pressedAtMs: nowMs,
      chargeRatio: 0,
    });

    // Non-chargeable discrete actions fire immediately on press for minimal latency (< 16 ms)
    if (!desc.chargeable && desc.action !== 'sprint') {
      this.queue.push({
        action: desc.action,
        power: 0.65,
        isCharged: false,
        device: 'touch',
        inputTimestampMs: nowMs,
      });
    }
  }

  public update(nowMs: number): {
    chargeAction: 'shoot' | 'pass' | 'through' | null;
    chargeRatio: number;
  } {
    let chargeAction: 'shoot' | 'pass' | 'through' | null = null;
    let chargeRatio = 0;

    for (const press of this.activePresses.values()) {
      if (press.action === 'shoot' || press.action === 'pass' || press.action === 'through') {
        const heldMs = Math.max(0, nowMs - press.pressedAtMs);
        press.chargeRatio = Math.min(1, heldMs / this.fullChargeDurationMs);
        if (press.chargeRatio >= chargeRatio) {
          chargeRatio = press.chargeRatio;
          chargeAction = press.action;
        }
      }
    }

    return { chargeAction, chargeRatio };
  }

  public handlePointerUp(pointerId: number, nowMs: number): boolean {
    let matched = false;
    for (const [slot, press] of Array.from(this.activePresses.entries())) {
      if (press.pointerId !== pointerId) continue;
      matched = true;
      this.activePresses.delete(slot);

      if (press.action === 'shoot' || press.action === 'pass' || press.action === 'through') {
        const heldMs = Math.max(0, nowMs - press.pressedAtMs);
        const isCharged = heldMs >= this.shortPressThresholdMs;
        const power = isCharged
          ? Math.min(1, 0.36 + (heldMs / this.fullChargeDurationMs) * 0.64)
          : 0.34;
        this.queue.push({
          action: press.action,
          power,
          isCharged,
          device: 'touch',
          inputTimestampMs: nowMs,
        });
      }
    }
    return matched;
  }

  public drainActions(): QueuedActionCommand[] {
    if (this.queue.length === 0) return [];
    return this.queue.splice(0, this.queue.length);
  }

  public reset(): void {
    this.activePresses.clear();
    this.queue.length = 0;
  }
}
