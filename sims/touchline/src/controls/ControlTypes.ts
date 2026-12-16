export type ControlMode = 'attack' | 'defense';

export type InputDeviceSource = 'touch' | 'keyboard' | 'gamepad';

export type JoystickSizePreset = 'small' | 'medium' | 'large';

export type ContextActionId =
  | 'pass'
  | 'shoot'
  | 'through'
  | 'cross'
  | 'finesse'
  | 'sprint'
  | 'switch'
  | 'press'
  | 'tackle'
  | 'slide';

export interface JoystickConfig {
  sizePreset: JoystickSizePreset;
  deadzone: number;
  sprintThreshold: number;
  floating: boolean;
}

export const JOYSTICK_RADIUS_PX: Record<JoystickSizePreset, number> = {
  small: 48,
  medium: 60,
  large: 74,
};

export interface QueuedActionCommand {
  action: Exclude<ContextActionId, 'sprint'>;
  /** Normalized charge power in [0, 1]. Short press = ~0.32, full hold = 1.0. */
  power: number;
  /** True when the button was held past the long-press threshold. */
  isCharged: boolean;
  /** Device that originated the input. */
  device: InputDeviceSource;
  /** High-resolution timestamp (performance.now()) when input occurred. */
  inputTimestampMs: number;
}

export interface UnifiedInputFrame {
  /** World-space horizontal movement vector (already rotated for isometric camera). */
  moveX: number;
  moveZ: number;
  /** Raw screen-space stick vector [-1..1] (+X right, +Y down). */
  rawStickX: number;
  rawStickY: number;
  /** True when sprint is held (or joystick pushed into outer sprint ring). */
  sprint: boolean;
  /** True when shielding (attack) or pressing/jockeying (defense). */
  shieldOrPress: boolean;
  /** Active charging button state for live ground power-arc feedback. */
  activeChargeAction: 'shoot' | 'pass' | 'through' | 'cross' | 'finesse' | null;
  activeChargeRatio: number;
  /** Queued discrete actions triggered since last frame (drained on read). */
  actions: QueuedActionCommand[];
  /** Most recently active input device. */
  activeDevice: InputDeviceSource;
  /** Number of currently active simultaneous touch pointers. */
  activeTouchPointers: number;
}

export interface ControlsMetrics {
  lastInputLatencyMs: number;
  maxInputLatencyMs: number;
  avgInputLatencyMs: number;
  totalActionsProcessed: number;
  maxSimultaneousPointers: number;
  manualSwitches: number;
  autoSwitches: number;
  passingOptionsVisibleRatio: number;
}
