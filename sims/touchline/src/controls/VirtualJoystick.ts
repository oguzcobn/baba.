import { JOYSTICK_RADIUS_PX, JoystickConfig, JoystickSizePreset } from './ControlTypes';

export interface JoystickState {
  active: boolean;
  pointerId: number | null;
  originX: number;
  originY: number;
  knobOffsetX: number;
  knobOffsetY: number;
  /** Normalized output [-1..1] after deadzone remapping (+X right, +Y down). */
  valueX: number;
  valueY: number;
  magnitude: number;
  /** True when pushed into the outer sprint ring. */
  sprintRingEngaged: boolean;
}

/**
 * Pure multi-touch virtual joystick state engine:
 * - Tracks a single pointerId so right-hand action taps never interfere
 * - Supports floating origin inside the left-half safe zone
 * - Smooth deadzone remapping + outer sprint-threshold detection
 * - Adjustable size preset (small / medium / large)
 */
export class VirtualJoystick {
  private config: JoystickConfig;
  private state: JoystickState = {
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    knobOffsetX: 0,
    knobOffsetY: 0,
    valueX: 0,
    valueY: 0,
    magnitude: 0,
    sprintRingEngaged: false,
  };

  constructor(config: Partial<JoystickConfig> = {}) {
    this.config = {
      sizePreset: config.sizePreset ?? 'medium',
      deadzone: config.deadzone ?? 0.12,
      sprintThreshold: config.sprintThreshold ?? 0.88,
      floating: config.floating ?? true,
    };
  }

  public setSizePreset(preset: JoystickSizePreset): void {
    this.config.sizePreset = preset;
  }

  public getSizePreset(): JoystickSizePreset {
    return this.config.sizePreset;
  }

  public getRadiusPx(): number {
    return JOYSTICK_RADIUS_PX[this.config.sizePreset];
  }

  public getConfig(): Readonly<JoystickConfig> {
    return this.config;
  }

  public getState(): Readonly<JoystickState> {
    return this.state;
  }

  public handlePointerDown(
    pointerId: number,
    clientX: number,
    clientY: number,
    anchorX?: number,
    anchorY?: number
  ): boolean {
    if (this.state.active) return false;
    this.state.active = true;
    this.state.pointerId = pointerId;
    this.state.originX = this.config.floating ? clientX : (anchorX ?? clientX);
    this.state.originY = this.config.floating ? clientY : (anchorY ?? clientY);
    this.updateOffset(clientX, clientY);
    return true;
  }

  public handlePointerMove(pointerId: number, clientX: number, clientY: number): boolean {
    if (!this.state.active || this.state.pointerId !== pointerId) return false;
    this.updateOffset(clientX, clientY);
    return true;
  }

  public handlePointerUp(pointerId: number): boolean {
    if (!this.state.active || this.state.pointerId !== pointerId) return false;
    this.reset();
    return true;
  }

  public reset(): void {
    this.state.active = false;
    this.state.pointerId = null;
    this.state.knobOffsetX = 0;
    this.state.knobOffsetY = 0;
    this.state.valueX = 0;
    this.state.valueY = 0;
    this.state.magnitude = 0;
    this.state.sprintRingEngaged = false;
  }

  private updateOffset(clientX: number, clientY: number): void {
    const radius = this.getRadiusPx();
    const dx = clientX - this.state.originX;
    const dy = clientY - this.state.originY;
    const dist = Math.hypot(dx, dy);

    const clampedDist = Math.min(dist, radius);
    const nx = dist > 1e-4 ? dx / dist : 0;
    const ny = dist > 1e-4 ? dy / dist : 0;

    this.state.knobOffsetX = nx * clampedDist;
    this.state.knobOffsetY = ny * clampedDist;

    const rawMag = clampedDist / radius;
    if (rawMag <= this.config.deadzone) {
      this.state.valueX = 0;
      this.state.valueY = 0;
      this.state.magnitude = 0;
      this.state.sprintRingEngaged = false;
      return;
    }

    const remapped = Math.min(1, (rawMag - this.config.deadzone) / (1 - this.config.deadzone));
    this.state.valueX = nx * remapped;
    this.state.valueY = ny * remapped;
    this.state.magnitude = remapped;
    this.state.sprintRingEngaged = remapped >= this.config.sprintThreshold;
  }
}
