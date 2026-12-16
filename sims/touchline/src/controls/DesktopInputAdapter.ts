import { ControlMode, InputDeviceSource, QueuedActionCommand } from './ControlTypes';

interface ChargeTrack {
  action: 'shoot' | 'pass' | 'through' | 'cross' | 'finesse';
  pressedAtMs: number;
  device: InputDeviceSource;
}

/**
 * Unified desktop keyboard + Web Gamepad API adapter.
 *
 * Keyboard bindings (Classic Football Layout):
 * - Move: Arrow keys (ArrowUp / ArrowDown / ArrowLeft / ArrowRight)
 * - Sprint: KeyE (and ShiftLeft / ShiftRight fallback)
 * - Pass (Attack) / Standing Tackle (Defense): KeyS
 * - Through Ball (Attack) / Switch Player (Defense): KeyW
 * - Cross / Lofted Pass (Attack) / Slide Tackle (Defense): KeyA
 * - Shoot (Attack) / Standing Tackle (Defense): KeyD (and Enter fallback)
 * - Finesse / Curled Shot (Attack) / Press (Defense): KeyC
 * - Manual Switch (anytime): KeyQ / Tab
 * - Camera Elevation: BracketLeft (-) / BracketRight (+)
 */
export class DesktopInputAdapter {
  private readonly pressedKeys = new Set<string>();
  private readonly queue: QueuedActionCommand[] = [];
  private activeCharge: ChargeTrack | null = null;
  private mode: ControlMode = 'attack';
  private lastDevice: InputDeviceSource = 'keyboard';
  private attached = false;

  // Gamepad previous button states for edge detection
  private prevGpButtons: boolean[] = [];
  private readonly shortPressThresholdMs = 160;
  private readonly fullChargeDurationMs = 650;

  private readonly onElevationStep?: (deltaDeg: number) => void;

  private readonly keyDownHandler = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Tab'
    ) {
      e.preventDefault();
    }
    this.handleKeyDown(code, performance.now());
  };

  private readonly keyUpHandler = (e: KeyboardEvent): void => {
    this.handleKeyUp(e.code, performance.now());
  };

  private readonly blurHandler = (): void => {
    this.pressedKeys.clear();
    this.activeCharge = null;
  };

  constructor(onElevationStep?: (deltaDeg: number) => void) {
    this.onElevationStep = onElevationStep;
  }

  public attach(): void {
    if (this.attached || typeof window === 'undefined') return;
    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    window.addEventListener('blur', this.blurHandler);
    this.attached = true;
  }

  public detach(): void {
    if (!this.attached || typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    window.removeEventListener('blur', this.blurHandler);
    this.attached = false;
    this.pressedKeys.clear();
    this.activeCharge = null;
  }

  public setMode(mode: ControlMode): void {
    this.mode = mode;
  }

  /** Programmatic key-down entry point (also used directly in unit tests). */
  public handleKeyDown(code: string, nowMs: number): void {
    this.pressedKeys.add(code);
    this.lastDevice = 'keyboard';

    if (code === 'BracketLeft') {
      this.onElevationStep?.(-2);
      return;
    }
    if (code === 'BracketRight') {
      this.onElevationStep?.(2);
      return;
    }

    if (code === 'KeyQ' || code === 'Tab') {
      this.queue.push({
        action: 'switch',
        power: 1,
        isCharged: false,
        device: 'keyboard',
        inputTimestampMs: nowMs,
      });
      return;
    }

    if (this.mode === 'attack') {
      if (code === 'KeyS') {
        this.activeCharge = { action: 'pass', pressedAtMs: nowMs, device: 'keyboard' };
      } else if (code === 'KeyD' || code === 'Enter') {
        this.activeCharge = { action: 'shoot', pressedAtMs: nowMs, device: 'keyboard' };
      } else if (code === 'KeyW') {
        this.activeCharge = { action: 'through', pressedAtMs: nowMs, device: 'keyboard' };
      } else if (code === 'KeyA') {
        this.activeCharge = { action: 'cross', pressedAtMs: nowMs, device: 'keyboard' };
      } else if (code === 'KeyC') {
        this.activeCharge = { action: 'finesse', pressedAtMs: nowMs, device: 'keyboard' };
      }
    } else {
      if (code === 'KeyA') {
        this.queue.push({
          action: 'slide',
          power: 0.78,
          isCharged: false,
          device: 'keyboard',
          inputTimestampMs: nowMs,
        });
      } else if (code === 'KeyD' || code === 'KeyS') {
        this.queue.push({
          action: 'tackle',
          power: 0.72,
          isCharged: false,
          device: 'keyboard',
          inputTimestampMs: nowMs,
        });
      } else if (code === 'KeyW') {
        this.queue.push({
          action: 'switch',
          power: 1,
          isCharged: false,
          device: 'keyboard',
          inputTimestampMs: nowMs,
        });
      }
    }
  }

  /** Programmatic key-up entry point (also used directly in unit tests). */
  public handleKeyUp(code: string, nowMs: number): void {
    this.pressedKeys.delete(code);

    if (!this.activeCharge || this.activeCharge.device !== 'keyboard') return;
    const matchesPass = this.activeCharge.action === 'pass' && code === 'KeyS';
    const matchesShoot =
      this.activeCharge.action === 'shoot' && (code === 'KeyD' || code === 'Enter');
    const matchesThrough = this.activeCharge.action === 'through' && code === 'KeyW';
    const matchesCross = this.activeCharge.action === 'cross' && code === 'KeyA';
    const matchesFinesse = this.activeCharge.action === 'finesse' && code === 'KeyC';

    if (matchesPass || matchesShoot || matchesThrough || matchesCross || matchesFinesse) {
      this.releaseCharge(nowMs);
    }
  }

  public sample(nowMs: number): {
    stickX: number;
    stickY: number;
    sprint: boolean;
    shieldOrPress: boolean;
    chargeAction: 'shoot' | 'pass' | 'through' | 'cross' | 'finesse' | null;
    chargeRatio: number;
    actions: QueuedActionCommand[];
    device: InputDeviceSource;
    hasActiveInput: boolean;
  } {
    // 1. Keyboard movement strictly on Arrow keys
    let kx = 0;
    let ky = 0;
    if (this.pressedKeys.has('ArrowLeft')) kx -= 1;
    if (this.pressedKeys.has('ArrowRight')) kx += 1;
    if (this.pressedKeys.has('ArrowUp')) ky -= 1;
    if (this.pressedKeys.has('ArrowDown')) ky += 1;

    const kMag = Math.hypot(kx, ky);
    if (kMag > 1) {
      kx /= kMag;
      ky /= kMag;
    }

    let sprint =
      this.pressedKeys.has('KeyE') ||
      this.pressedKeys.has('ShiftLeft') ||
      this.pressedKeys.has('ShiftRight');
    let shieldOrPress = this.mode === 'defense' && (this.pressedKeys.has('KeyC') || this.pressedKeys.has('KeyS'));
    let stickX = kx;
    let stickY = ky;
    let hasActiveInput = kMag > 0.01 || sprint || shieldOrPress || this.activeCharge !== null;

    // 2. Web Gamepad API polling (standard gamepad mapping)
    const gp = this.getFirstGamepad();
    if (gp) {
      const deadzone = 0.15;
      const gx = Math.abs(gp.axes[0] ?? 0) > deadzone ? (gp.axes[0] ?? 0) : 0;
      const gy = Math.abs(gp.axes[1] ?? 0) > deadzone ? (gp.axes[1] ?? 0) : 0;
      if (Math.hypot(gx, gy) > 0.01) {
        stickX = gx;
        stickY = gy;
        this.lastDevice = 'gamepad';
        hasActiveInput = true;
      }

      const btn = (idx: number): boolean => Boolean(gp.buttons[idx]?.pressed);
      const was = (idx: number): boolean => Boolean(this.prevGpButtons[idx]);

      if (btn(7)) {
        sprint = true;
        this.lastDevice = 'gamepad';
        hasActiveInput = true;
      }
      if (btn(6)) {
        shieldOrPress = true;
        this.lastDevice = 'gamepad';
        hasActiveInput = true;
      }

      // LB (4) -> manual switch
      if (btn(4) && !was(4)) {
        this.lastDevice = 'gamepad';
        this.queue.push({
          action: 'switch',
          power: 1,
          isCharged: false,
          device: 'gamepad',
          inputTimestampMs: nowMs,
        });
      }

      // A (0): Pass / Switch, B (1): Shoot / Slide, X (2): Cross / Tackle, Y (3): Through / Tackle
      if (this.mode === 'attack') {
        if (btn(0) && !was(0)) this.activeCharge = { action: 'pass', pressedAtMs: nowMs, device: 'gamepad' };
        if (!btn(0) && was(0) && this.activeCharge?.action === 'pass') this.releaseCharge(nowMs);

        if (btn(1) && !was(1)) this.activeCharge = { action: 'shoot', pressedAtMs: nowMs, device: 'gamepad' };
        if (!btn(1) && was(1) && this.activeCharge?.action === 'shoot') this.releaseCharge(nowMs);

        if (btn(2) && !was(2)) this.activeCharge = { action: 'cross', pressedAtMs: nowMs, device: 'gamepad' };
        if (!btn(2) && was(2) && this.activeCharge?.action === 'cross') this.releaseCharge(nowMs);

        if (btn(3) && !was(3)) this.activeCharge = { action: 'through', pressedAtMs: nowMs, device: 'gamepad' };
        if (!btn(3) && was(3) && this.activeCharge?.action === 'through') this.releaseCharge(nowMs);
      } else {
        if (btn(0) && !was(0)) {
          this.queue.push({ action: 'switch', power: 1, isCharged: false, device: 'gamepad', inputTimestampMs: nowMs });
        }
        if (btn(1) && !was(1)) {
          this.queue.push({ action: 'slide', power: 0.78, isCharged: false, device: 'gamepad', inputTimestampMs: nowMs });
        }
        if ((btn(2) && !was(2)) || (btn(3) && !was(3))) {
          this.queue.push({ action: 'tackle', power: 0.7, isCharged: false, device: 'gamepad', inputTimestampMs: nowMs });
        }
      }

      this.prevGpButtons = gp.buttons.map((b) => b.pressed);
    }

    let chargeAction: 'shoot' | 'pass' | 'through' | 'cross' | 'finesse' | null = null;
    let chargeRatio = 0;
    if (this.activeCharge) {
      chargeAction = this.activeCharge.action;
      chargeRatio = Math.min(1, Math.max(0, nowMs - this.activeCharge.pressedAtMs) / this.fullChargeDurationMs);
    }

    const actions = this.queue.splice(0, this.queue.length);
    if (actions.length > 0) hasActiveInput = true;

    return {
      stickX,
      stickY,
      sprint,
      shieldOrPress,
      chargeAction,
      chargeRatio,
      actions,
      device: this.lastDevice,
      hasActiveInput,
    };
  }

  private releaseCharge(nowMs: number): void {
    if (!this.activeCharge) return;
    const heldMs = Math.max(0, nowMs - this.activeCharge.pressedAtMs);
    const isCharged = heldMs >= this.shortPressThresholdMs;
    const power = isCharged
      ? Math.min(1, 0.36 + (heldMs / this.fullChargeDurationMs) * 0.64)
      : 0.34;
    this.queue.push({
      action: this.activeCharge.action,
      power,
      isCharged,
      device: this.activeCharge.device,
      inputTimestampMs: nowMs,
    });
    this.activeCharge = null;
  }

  private getFirstGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]) return pads[i]!;
    }
    return null;
  }
}
