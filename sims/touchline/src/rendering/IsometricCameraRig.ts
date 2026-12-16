import * as THREE from 'three';
import { PitchDimensions } from './PitchMaterial';

export type CameraPresetView =
  | 'overview'
  | 'center'
  | 'westGoal'
  | 'eastGoal'
  | 'corner'
  | 'lineup'
  | 'closeup';

export type CameraMode = 'manual' | 'gameplay' | 'transition' | 'replay';

export interface IsometricCameraOptions {
  frustumSize?: number;
  azimuthDeg?: number;
  elevationDeg?: number;
  distance?: number;
}

export interface CameraTrackingFrame {
  ballPosition: THREE.Vector3;
  ballVelocity: THREE.Vector3;
  activePlayerPosition?: THREE.Vector3 | null;
  activePlayerVelocity?: THREE.Vector3 | null;
  /** +1 when attacking toward +X (east goal), -1 toward -X (west goal). */
  attackDirection?: -1 | 1;
  /** Optional open teammates used to ensure passing options remain clearly framed. */
  passingOptionPositions?: readonly THREE.Vector3[];
  pitchDims: PitchDimensions;
}

export interface CameraDiagnostics {
  mode: CameraMode;
  azimuthDeg: number;
  elevationDeg: number;
  frustumSize: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  maxAzimuthDeltaDeg: number;
}

const _projVec = new THREE.Vector3();

/**
 * Dynamic orthographic isometric camera rig:
 * - ~45° horizontal azimuth (locked during normal gameplay for zero rotation snaps)
 * - Adjustable elevation (32°–48° gameplay, 30°–52° showcase)
 * - Smooth spring-damped lead-ahead tracking of ball + carrier velocity
 * - Dynamic attacking zoom into the final third & passing-option framing awareness
 * - Smooth cinematic transitions & screen-to-world isometric stick projection
 */
export class IsometricCameraRig {
  public readonly camera: THREE.OrthographicCamera;
  private frustumSize: number;
  private targetFrustumSize: number;
  private azimuthRad: number;
  private readonly gameplayAzimuthRad: number;
  private elevationRad: number;
  private targetElevationRad: number;
  private readonly distance: number;

  private readonly currentTarget = new THREE.Vector3(0, 0, 0);
  private readonly desiredTarget = new THREE.Vector3(0, 0, 0);
  private readonly targetVelocity = new THREE.Vector3(0, 0, 0);
  private aspect = 16 / 9;

  private mode: CameraMode = 'manual';
  private maxAzimuthDeltaDeg = 0;
  private lastAzimuthRad: number;

  // Smooth transition state
  private transitionElapsed = 0;
  private transitionDuration = 0.6;
  private readonly transitionStartTarget = new THREE.Vector3();
  private readonly transitionEndTarget = new THREE.Vector3();
  private transitionStartFrustum = 26;
  private transitionEndFrustum = 26;

  constructor(aspect: number, options: IsometricCameraOptions = {}) {
    this.aspect = Math.max(0.5, aspect);
    this.frustumSize = options.frustumSize ?? 26;
    this.targetFrustumSize = this.frustumSize;
    this.azimuthRad = THREE.MathUtils.degToRad(options.azimuthDeg ?? 45);
    this.gameplayAzimuthRad = this.azimuthRad;
    this.lastAzimuthRad = this.azimuthRad;
    this.elevationRad = THREE.MathUtils.degToRad(options.elevationDeg ?? 38);
    this.targetElevationRad = this.elevationRad;
    this.distance = options.distance ?? 78;

    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * this.aspect) / 2,
      (this.frustumSize * this.aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.5,
      260
    );

    this.applyCameraTransform();
  }

  public setAspect(width: number, height: number): void {
    this.aspect = Math.max(0.5, width / Math.max(1, height));
    this.updateProjection();
  }

  public getAspect(): number {
    return this.aspect;
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
    if (mode === 'gameplay') {
      this.azimuthRad = this.gameplayAzimuthRad;
      this.lastAzimuthRad = this.azimuthRad;
    }
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public setElevationDeg(deg: number, immediate = true): void {
    const clamped = THREE.MathUtils.clamp(deg, 30, 52);
    this.targetElevationRad = THREE.MathUtils.degToRad(clamped);
    if (immediate) {
      this.elevationRad = this.targetElevationRad;
      this.applyCameraTransform();
    }
  }

  public setGameplayElevationDeg(deg: number, immediate = false): void {
    const clamped = THREE.MathUtils.clamp(deg, 32, 48);
    this.targetElevationRad = THREE.MathUtils.degToRad(clamped);
    if (immediate) {
      this.elevationRad = this.targetElevationRad;
      this.applyCameraTransform();
    }
  }

  public getElevationDeg(): number {
    return THREE.MathUtils.radToDeg(this.elevationRad);
  }

  public getAzimuthDeg(): number {
    return THREE.MathUtils.radToDeg(this.azimuthRad);
  }

  public getFrustumSize(): number {
    return this.frustumSize;
  }

  public getCurrentTarget(): THREE.Vector3 {
    return this.currentTarget.clone();
  }

  public setTarget(x: number, y: number, z: number, immediate = false): void {
    this.desiredTarget.set(x, y, z);
    if (immediate) {
      this.currentTarget.copy(this.desiredTarget);
      this.targetVelocity.set(0, 0, 0);
      this.applyCameraTransform();
    }
  }

  public setFrustumSize(size: number, immediate = false): void {
    this.targetFrustumSize = THREE.MathUtils.clamp(size, 4.5, 44);
    if (immediate) {
      this.frustumSize = this.targetFrustumSize;
      this.updateProjection();
    }
  }

  /**
   * Smooth ease-in-out cinematic transition (e.g. kickoff -> live play, goal celebration -> replay).
   */
  public startTransition(
    target: THREE.Vector3,
    frustumSize: number,
    durationSec = 0.65
  ): void {
    this.mode = 'transition';
    this.transitionElapsed = 0;
    this.transitionDuration = Math.max(0.08, durationSec);
    this.transitionStartTarget.copy(this.currentTarget);
    this.transitionEndTarget.copy(target);
    this.transitionStartFrustum = this.frustumSize;
    this.transitionEndFrustum = THREE.MathUtils.clamp(frustumSize, 4.5, 44);
    this.desiredTarget.copy(target);
    this.targetFrustumSize = this.transitionEndFrustum;
  }

  /**
   * Projects 2D screen-space joystick / WASD input (+X right, -Y up on screen)
   * onto the horizontal XZ pitch plane aligned with the 45° isometric camera.
   */
  public screenStickToWorldXZ(stickX: number, stickY: number): { x: number; z: number } {
    const mag = Math.hypot(stickX, stickY);
    if (mag < 1e-4) return { x: 0, z: 0 };

    // Camera looks from (+cos(az), +sin(el), +sin(az)) toward origin:
    // Screen-up (forward into pitch) = (-cos(az), -sin(az))
    // Screen-right = (sin(az), -cos(az))
    const cosA = Math.cos(this.azimuthRad);
    const sinA = Math.sin(this.azimuthRad);

    const screenUp = -stickY; // DOM Y grows downward; negative stickY = push UP
    const worldX = stickX * sinA + screenUp * -cosA;
    const worldZ = stickX * -cosA + screenUp * -sinA;

    const len = Math.hypot(worldX, worldZ);
    if (len < 1e-5) return { x: 0, z: 0 };
    const clampedMag = Math.min(1, mag);
    return {
      x: (worldX / len) * clampedMag,
      z: (worldZ / len) * clampedMag,
    };
  }

  /**
   * Dynamic gameplay camera tracking:
   * - Leads ahead of ball + carrier velocity
   * - Smoothly zooms in during attacking penalty-box pressure
   * - Widens slightly during fast long passes or when passing options sit wide
   * - Keeps horizontal azimuth strictly locked (zero rotation snaps)
   */
  public updateDynamicTracking(frame: CameraTrackingFrame, dt: number): void {
    this.mode = 'gameplay';
    const halfL = frame.pitchDims.playLength * 0.5;
    const halfW = frame.pitchDims.playWidth * 0.5;

    // 1. Anchor blend: 72% ball, 28% active human player (if available)
    let anchorX = frame.ballPosition.x;
    let anchorZ = frame.ballPosition.z;
    if (frame.activePlayerPosition) {
      anchorX = frame.ballPosition.x * 0.72 + frame.activePlayerPosition.x * 0.28;
      anchorZ = frame.ballPosition.z * 0.72 + frame.activePlayerPosition.z * 0.28;
    }

    // 2. Velocity lead-ahead so attacking lanes & receivers stay in frame
    const leadVx =
      frame.ballVelocity.x * 0.24 + (frame.activePlayerVelocity?.x ?? 0) * 0.14;
    const leadVz =
      frame.ballVelocity.z * 0.24 + (frame.activePlayerVelocity?.z ?? 0) * 0.14;
    const leadX = THREE.MathUtils.clamp(leadVx, -3.6, 3.6);
    const leadZ = THREE.MathUtils.clamp(leadVz, -2.4, 2.4);

    // 3. Subtle passing-option framing bias when teammates are ahead
    let passBiasX = 0;
    let passBiasZ = 0;
    if (frame.passingOptionPositions && frame.passingOptionPositions.length > 0) {
      let sumX = 0;
      let sumZ = 0;
      for (const p of frame.passingOptionPositions) {
        sumX += p.x;
        sumZ += p.z;
      }
      const meanX = sumX / frame.passingOptionPositions.length;
      const meanZ = sumZ / frame.passingOptionPositions.length;
      passBiasX = THREE.MathUtils.clamp((meanX - anchorX) * 0.16, -2.2, 2.2);
      passBiasZ = THREE.MathUtils.clamp((meanZ - anchorZ) * 0.14, -1.6, 1.6);
    }

    // 4. Clamp target inside comfortable pitch bounds so stands don't crowd out the pitch
    const clampedX = THREE.MathUtils.clamp(anchorX + leadX + passBiasX, -halfL * 0.72, halfL * 0.72);
    const clampedZ = THREE.MathUtils.clamp(anchorZ + leadZ + passBiasZ, -halfW * 0.56, halfW * 0.56);
    this.desiredTarget.set(clampedX, 0.35, clampedZ);

    // 5. Dynamic attacking zoom: tighten inside final third, widen slightly on high-speed balls
    const absXNorm = Math.min(1, Math.abs(frame.ballPosition.x) / Math.max(1, halfL));
    const attackZone = THREE.MathUtils.smoothstep(absXNorm, 0.52, 0.94);
    const ballSpeed = Math.hypot(frame.ballVelocity.x, frame.ballVelocity.z);
    const speedWiden = THREE.MathUtils.clamp((ballSpeed - 10) * 0.18, 0, 2.8);

    // Base midfield frustum 25.0 -> attacking box zoom 19.6
    let desiredFrustum = THREE.MathUtils.lerp(25.0, 19.6, attackZone) + speedWiden;

    // Ensure portrait or narrow viewports don't clip passing options
    if (this.aspect < 1.45) {
      desiredFrustum += (1.45 - this.aspect) * 6.5;
    }

    // If passing options are provided and fewer than 2 are comfortably visible, gently widen
    if (frame.passingOptionPositions && frame.passingOptionPositions.length >= 2) {
      const visibleCount = this.countVisiblePoints(frame.passingOptionPositions, 0.94);
      if (visibleCount < 2) {
        desiredFrustum = Math.min(31.5, desiredFrustum + 3.2);
      }
    }

    this.targetFrustumSize = THREE.MathUtils.clamp(desiredFrustum, 18.5, 32.0);
    this.update(dt);
  }

  /**
   * Counts how many 3D world points project inside the normalized camera frustum [-margin, +margin].
   */
  public countVisiblePoints(points: readonly THREE.Vector3[], ndcMargin = 0.96): number {
    this.camera.updateMatrixWorld();
    let count = 0;
    for (const p of points) {
      _projVec.copy(p).project(this.camera);
      if (
        Math.abs(_projVec.x) <= ndcMargin &&
        Math.abs(_projVec.y) <= ndcMargin &&
        _projVec.z >= -1 &&
        _projVec.z <= 1
      ) {
        count += 1;
      }
    }
    return count;
  }

  /**
   * Deterministic framing views for multi-quadrant visual QA, character showcase, and match intros.
   */
  public setPresetView(view: CameraPresetView, immediate = true): void {
    this.mode = 'manual';
    switch (view) {
      case 'overview':
        this.setTarget(0, 0, -1.5, immediate);
        this.setFrustumSize(31, immediate);
        break;
      case 'center':
        this.setTarget(0, 0, 0, immediate);
        this.setFrustumSize(22, immediate);
        break;
      case 'westGoal':
        this.setTarget(-17, 0.5, 0, immediate);
        this.setFrustumSize(17, immediate);
        break;
      case 'eastGoal':
        this.setTarget(17, 0.5, 0, immediate);
        this.setFrustumSize(17, immediate);
        break;
      case 'corner':
        this.setTarget(-16, 0.4, -10, immediate);
        this.setFrustumSize(16, immediate);
        break;
      case 'lineup':
        this.setTarget(0, 0.7, 0, immediate);
        this.setFrustumSize(14, immediate);
        break;
      case 'closeup':
        this.setTarget(0, 0.95, 0, immediate);
        this.setFrustumSize(5.4, immediate);
        break;
    }
  }

  /**
   * Phase 10 Cinematic Replay Camera: smoothly frames dramatic low-angle or behind-shooter
   * slow-motion goal replays without polluting gameplay azimuth stability metrics.
   */
  public setReplayShot(
    targetX: number,
    targetY: number,
    targetZ: number,
    azimuthDeg: number,
    elevationDeg: number,
    frustumSize: number,
    dt: number
  ): void {
    this.mode = 'replay';
    const safeDt = Math.max(0.001, Math.min(0.1, dt));
    const lerpFactor = 1 - Math.exp(-6.5 * safeDt);

    this.desiredTarget.set(targetX, targetY, targetZ);
    this.currentTarget.lerp(this.desiredTarget, lerpFactor);
    this.azimuthRad = THREE.MathUtils.lerp(
      this.azimuthRad,
      THREE.MathUtils.degToRad(azimuthDeg),
      lerpFactor
    );
    this.elevationRad = THREE.MathUtils.lerp(
      this.elevationRad,
      THREE.MathUtils.degToRad(THREE.MathUtils.clamp(elevationDeg, 12, 52)),
      lerpFactor
    );
    this.frustumSize = THREE.MathUtils.lerp(
      this.frustumSize,
      THREE.MathUtils.clamp(frustumSize, 5.5, 36),
      lerpFactor
    );
    this.lastAzimuthRad = this.azimuthRad;
    this.updateProjection();
    this.applyCameraTransform();
  }

  /**
   * Restores the locked 45° gameplay azimuth and smoothly returns to center-circle kickoff framing.
   */
  public exitReplayMode(): void {
    this.azimuthRad = this.gameplayAzimuthRad;
    this.lastAzimuthRad = this.gameplayAzimuthRad;
    this.elevationRad = this.targetElevationRad;
    this.mode = 'gameplay';
    this.startTransition(new THREE.Vector3(0, 0.35, 0), 25.0, 0.45);
  }

  public getDiagnostics(): CameraDiagnostics {
    return {
      mode: this.mode,
      azimuthDeg: this.getAzimuthDeg(),
      elevationDeg: this.getElevationDeg(),
      frustumSize: this.frustumSize,
      targetX: this.currentTarget.x,
      targetY: this.currentTarget.y,
      targetZ: this.currentTarget.z,
      maxAzimuthDeltaDeg: this.maxAzimuthDeltaDeg,
    };
  }

  public update(dt: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));

    if (this.mode === 'transition') {
      this.transitionElapsed += safeDt;
      const u = Math.min(1, this.transitionElapsed / this.transitionDuration);
      // Cubic smoothstep
      const ease = u * u * (3 - 2 * u);
      this.currentTarget.lerpVectors(this.transitionStartTarget, this.transitionEndTarget, ease);
      this.frustumSize = THREE.MathUtils.lerp(
        this.transitionStartFrustum,
        this.transitionEndFrustum,
        ease
      );
      if (u >= 1) {
        this.mode = 'gameplay';
      }
    } else {
      // Smooth critically-damped tracking
      const posLerp = 1 - Math.exp(-5.8 * safeDt);
      const zoomLerp = 1 - Math.exp(-3.4 * safeDt);
      const elevLerp = 1 - Math.exp(-5.0 * safeDt);

      const prevX = this.currentTarget.x;
      const prevZ = this.currentTarget.z;
      this.currentTarget.lerp(this.desiredTarget, posLerp);
      if (safeDt > 1e-4) {
        this.targetVelocity.set(
          (this.currentTarget.x - prevX) / safeDt,
          0,
          (this.currentTarget.z - prevZ) / safeDt
        );
      }

      this.frustumSize = THREE.MathUtils.lerp(this.frustumSize, this.targetFrustumSize, zoomLerp);
      this.elevationRad = THREE.MathUtils.lerp(this.elevationRad, this.targetElevationRad, elevLerp);
    }

    const azDelta = Math.abs(THREE.MathUtils.radToDeg(this.azimuthRad - this.lastAzimuthRad));
    if (azDelta > this.maxAzimuthDeltaDeg) {
      this.maxAzimuthDeltaDeg = azDelta;
    }
    this.lastAzimuthRad = this.azimuthRad;

    this.updateProjection();
    this.applyCameraTransform();
  }

  private updateProjection(): void {
    this.camera.left = (-this.frustumSize * this.aspect) / 2;
    this.camera.right = (this.frustumSize * this.aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
  }

  private applyCameraTransform(): void {
    const horiz = Math.cos(this.elevationRad) * this.distance;
    const y = Math.sin(this.elevationRad) * this.distance;
    const x = Math.cos(this.azimuthRad) * horiz;
    const z = Math.sin(this.azimuthRad) * horiz;

    this.camera.position.set(
      this.currentTarget.x + x,
      this.currentTarget.y + y,
      this.currentTarget.z + z
    );
    this.camera.lookAt(this.currentTarget);
  }
}
