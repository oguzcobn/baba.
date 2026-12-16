import { EventBus, GameEventMap } from '../core/EventBus';
import { IsometricCameraRig } from '../rendering/IsometricCameraRig';
import { ContextActionPad } from './ContextActionPad';
import {
  ControlMode,
  ControlsMetrics,
  InputDeviceSource,
  JoystickSizePreset,
  UnifiedInputFrame,
} from './ControlTypes';
import { DesktopInputAdapter } from './DesktopInputAdapter';
import { HapticsBridge } from './HapticsBridge';
import { VirtualJoystick } from './VirtualJoystick';

/**
 * Unified input hub combining:
 * - Left-side multi-touch VirtualJoystick
 * - Right-side ContextActionPad (Attack / Defense)
 * - Desktop Keyboard + Web Gamepad API
 * - Isometric camera screen-to-world XZ projection
 * - Latency telemetry (< 16 ms target) & optional HapticsBridge
 */
export class InputManager {
  public readonly joystick = new VirtualJoystick();
  public readonly actionPad = new ContextActionPad();
  public readonly desktop: DesktopInputAdapter;
  public readonly haptics = new HapticsBridge();

  private readonly cameraRig: IsometricCameraRig;
  private readonly bus: EventBus<GameEventMap> | null;
  private mode: ControlMode = 'attack';
  private activeDevice: InputDeviceSource = 'touch';

  private lastLatencyMs = 0;
  private maxLatencyMs = 0;
  private latencySumMs = 0;
  private latencySamples = 0;
  private maxSimultaneousPointers = 0;

  constructor(cameraRig: IsometricCameraRig, bus: EventBus<GameEventMap> | null = null) {
    this.cameraRig = cameraRig;
    this.bus = bus;
    this.desktop = new DesktopInputAdapter((deltaDeg) => {
      const next = this.cameraRig.getElevationDeg() + deltaDeg;
      this.cameraRig.setGameplayElevationDeg(next, false);
      this.bus?.emit('camera:elevationChanged', {
        elevationDeg: this.cameraRig.getElevationDeg(),
      });
    });
  }

  public attach(): void {
    this.desktop.attach();
  }

  public detach(): void {
    this.desktop.detach();
    this.joystick.reset();
    this.actionPad.reset();
  }

  public setMode(mode: ControlMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.actionPad.setMode(mode);
    this.desktop.setMode(mode);
    this.bus?.emit('controls:modeChanged', { mode });
  }

  public getMode(): ControlMode {
    return this.mode;
  }

  public setJoystickSize(preset: JoystickSizePreset): void {
    this.joystick.setSizePreset(preset);
  }

  public getJoystickSize(): JoystickSizePreset {
    return this.joystick.getSizePreset();
  }

  public sample(nowMs: number = typeof performance !== 'undefined' ? performance.now() : Date.now()): UnifiedInputFrame {
    const joy = this.joystick.getState();
    const padCharge = this.actionPad.update(nowMs);
    const padActions = this.actionPad.drainActions();
    const desk = this.desktop.sample(nowMs);

    const activeTouchPointers = (joy.active ? 1 : 0) + this.actionPad.getActivePointerCount();
    if (activeTouchPointers > this.maxSimultaneousPointers) {
      this.maxSimultaneousPointers = activeTouchPointers;
    }

    // Touch takes priority when active; otherwise desktop keyboard/gamepad
    const usingTouch = joy.active || this.actionPad.getActivePointerCount() > 0 || padActions.length > 0;
    if (usingTouch) {
      this.activeDevice = 'touch';
    } else if (desk.hasActiveInput) {
      this.activeDevice = desk.device;
    }

    const rawStickX = joy.active ? joy.valueX : desk.stickX;
    const rawStickY = joy.active ? joy.valueY : desk.stickY;
    const worldMove = this.cameraRig.screenStickToWorldXZ(rawStickX, rawStickY);

    const sprint =
      joy.sprintRingEngaged || this.actionPad.isSprintHeld() || desk.sprint;
    const shieldOrPress = this.actionPad.isPressHeld() || desk.shieldOrPress;

    const activeChargeAction = padCharge.chargeAction ?? desk.chargeAction;
    const activeChargeRatio = padCharge.chargeAction ? padCharge.chargeRatio : desk.chargeRatio;

    const actions = [...padActions, ...desk.actions];
    for (const cmd of actions) {
      const latency = Math.max(0, nowMs - cmd.inputTimestampMs);
      this.lastLatencyMs = latency;
      if (latency > this.maxLatencyMs) this.maxLatencyMs = latency;
      this.latencySumMs += latency;
      this.latencySamples += 1;

      this.bus?.emit('controls:action', {
        action: cmd.action,
        power: cmd.power,
        device: cmd.device,
        latencyMs: latency,
      });
    }

    return {
      moveX: worldMove.x,
      moveZ: worldMove.z,
      rawStickX,
      rawStickY,
      sprint,
      shieldOrPress,
      activeChargeAction,
      activeChargeRatio,
      actions,
      activeDevice: this.activeDevice,
      activeTouchPointers,
    };
  }

  public getMetrics(): Pick<
    ControlsMetrics,
    'lastInputLatencyMs' | 'maxInputLatencyMs' | 'avgInputLatencyMs' | 'totalActionsProcessed' | 'maxSimultaneousPointers'
  > {
    return {
      lastInputLatencyMs: this.lastLatencyMs,
      maxInputLatencyMs: this.maxLatencyMs,
      avgInputLatencyMs: this.latencySamples > 0 ? this.latencySumMs / this.latencySamples : 0,
      totalActionsProcessed: this.latencySamples,
      maxSimultaneousPointers: this.maxSimultaneousPointers,
    };
  }
}
