import * as THREE from 'three';
import { getQualityPreset, QualityPresetConfig, QualityPresetId } from './QualityPresets';
import { RiggedPlayerHandle } from '../characters/CharacterTypes';
import { AnimationController } from '../animation/AnimationController';

export interface DeviceCapabilities {
  rendererString: string;
  maxTextureSize: number;
  hardwareConcurrency: number;
  deviceMemoryGb: number | null;
  isMobileViewport: boolean;
  isSoftwareRenderer: boolean;
}

export interface AdaptivePerfState {
  presetId: QualityPresetId;
  drsEnabled: boolean;
  currentScale: number;
  minScale: number;
  maxScale: number;
  targetFrameMs: number;
  rollingP95Ms: number;
  scaleAdjustments: number;
  offscreenCulledAnimations: number;
}

/**
 * Probes WebGL2 hardware capabilities and navigator hints to recommend
 * an initial graphics preset without blocking startup.
 */
export function probeDeviceCapabilities(renderer?: THREE.WebGLRenderer): DeviceCapabilities {
  let rendererString = 'unknown';
  let maxTextureSize = 4096;

  if (renderer) {
    try {
      const gl = renderer.getContext();
      maxTextureSize = renderer.capabilities.maxTextureSize || 4096;
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        rendererString = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'unknown');
      } else {
        rendererString = String(gl.getParameter(gl.RENDERER) || 'unknown');
      }
    } catch {
      rendererString = 'unknown';
    }
  }

  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const hardwareConcurrency = nav?.hardwareConcurrency ?? 4;
  const deviceMemoryGb =
    nav && 'deviceMemory' in nav && typeof (nav as Navigator & { deviceMemory?: number }).deviceMemory === 'number'
      ? (nav as Navigator & { deviceMemory: number }).deviceMemory
      : null;

  const isMobileViewport =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(nav?.userAgent ?? ''));

  const isSoftwareRenderer = /SwiftShader|llvmpipe|Software|ANGLE \(Google, Vulkan.*SwiftShader/i.test(
    rendererString
  );

  return {
    rendererString,
    maxTextureSize,
    hardwareConcurrency,
    deviceMemoryGb,
    isMobileViewport,
    isSoftwareRenderer,
  };
}

/**
 * Deterministic GPU-tier classifier mapping hardware capabilities to Low/Medium/High/Ultra.
 */
export function classifyRecommendedPreset(caps: DeviceCapabilities): QualityPresetId {
  if (caps.isSoftwareRenderer) return 'Medium';

  const r = caps.rendererString.toLowerCase();
  const lowEndGpu = /mali-4|mali-t|adreno \(tm\) [2345]\d\d|powervr|intel hd graphics [345]\d\d/.test(r);
  const highEndDesktopGpu = /rtx|radeon rx [6789]|apple m[1234]|gtx 16|gtx 20|arc a7/.test(r);
  const flagshipMobileGpu = /apple gpu|adreno \(tm\) 7\d\d|mali-g7[1289]|immortalis/.test(r);

  if (lowEndGpu || caps.maxTextureSize < 4096 || (caps.deviceMemoryGb !== null && caps.deviceMemoryGb <= 2)) {
    return 'Low';
  }

  if (caps.isMobileViewport) {
    if (flagshipMobileGpu && caps.hardwareConcurrency >= 6 && (caps.deviceMemoryGb === null || caps.deviceMemoryGb >= 6)) {
      return 'High';
    }
    return caps.hardwareConcurrency <= 4 ? 'Low' : 'Medium';
  }

  if (highEndDesktopGpu && caps.hardwareConcurrency >= 8 && caps.maxTextureSize >= 8192) {
    return 'Ultra';
  }
  if (caps.hardwareConcurrency >= 4 && caps.maxTextureSize >= 4096) {
    return 'High';
  }
  return 'Medium';
}

/**
 * Closed-loop Dynamic Resolution Scaling (DRS) + Frustum/Distance Animation LOD controller.
 * Protects target FPS under thermal throttling without ever slowing physics, AI, or input polling.
 */
export class AdaptivePerformanceController {
  private preset: QualityPresetConfig;
  private drsEnabled = true;
  private currentScale: number;
  private readonly minScale = 0.65;
  private readonly frameWindowMs: number[] = [];
  private readonly windowCapacity = 45;
  private readonly cooldownFrames = 30;
  private framesSinceAdjustment = 0;
  private scaleAdjustments = 0;
  private rollingP95Ms = 16.67;
  private offscreenCulledAnimations = 0;

  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly tempSphere = new THREE.Sphere();

  constructor(presetId: QualityPresetId = 'High', drsEnabled = true) {
    this.preset = getQualityPreset(presetId);
    this.drsEnabled = drsEnabled;
    this.currentScale = this.preset.maxPixelRatio;
  }

  public setPreset(presetId: QualityPresetId): void {
    this.preset = getQualityPreset(presetId);
    this.currentScale = this.preset.maxPixelRatio;
    this.frameWindowMs.length = 0;
    this.framesSinceAdjustment = 0;
  }

  public setDrsEnabled(enabled: boolean): void {
    this.drsEnabled = enabled;
    if (!enabled) {
      this.currentScale = this.preset.maxPixelRatio;
    }
  }

  /**
   * Feeds a measured render frame duration (ms) and returns the new effective pixel ratio
   * if an adjustment is warranted, or null if unchanged.
   */
  public recordFrame(frameTimeMs: number, devicePixelRatio = 1): number | null {
    const clampedMs = Math.max(1, Math.min(200, frameTimeMs));
    this.frameWindowMs.push(clampedMs);
    if (this.frameWindowMs.length > this.windowCapacity) {
      this.frameWindowMs.shift();
    }

    const sorted = [...this.frameWindowMs].sort((a, b) => a - b);
    const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    this.rollingP95Ms = sorted[p95Idx] ?? clampedMs;

    if (!this.drsEnabled) return null;

    this.framesSinceAdjustment++;
    if (this.frameWindowMs.length < 20 || this.framesSinceAdjustment < this.cooldownFrames) {
      return null;
    }

    const maxAllowed = Math.min(Math.max(1, devicePixelRatio), this.preset.maxPixelRatio);
    const targetMs = 1000 / this.preset.targetFps;
    const prevScale = this.currentScale;

    if (this.rollingP95Ms > targetMs * 1.15 && this.currentScale > this.minScale) {
      this.currentScale = Math.max(this.minScale, Number((this.currentScale - 0.1).toFixed(2)));
    } else if (this.rollingP95Ms < targetMs * 0.78 && this.currentScale < maxAllowed) {
      this.currentScale = Math.min(maxAllowed, Number((this.currentScale + 0.05).toFixed(2)));
    }

    if (Math.abs(this.currentScale - prevScale) >= 0.01) {
      this.framesSinceAdjustment = 0;
      this.scaleAdjustments++;
      return this.currentScale;
    }
    return null;
  }

  /**
   * Updates per-player skeletal animation update cadence based on camera frustum visibility,
   * distance to the ball, and current graphics preset.
   */
  public updateAnimationLOD(
    camera: THREE.Camera,
    players: RiggedPlayerHandle[],
    controllers: AnimationController[],
    ballPosition: THREE.Vector3 | null
  ): number {
    camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    const baseInterval: 1 | 2 = this.preset.id === 'Low' ? 2 : 1;
    const offscreenInterval: 1 | 2 = 2;
    let culled = 0;

    const count = Math.min(players.length, controllers.length);
    for (let i = 0; i < count; i++) {
      const p = players[i]!;
      const ctrl = controllers[i]!;
      this.tempSphere.center.set(p.root.position.x, p.root.position.y + 0.95, p.root.position.z);
      this.tempSphere.radius = 1.45;

      const inFrustum = this.frustum.intersectsSphere(this.tempSphere);
      const nearBall = ballPosition ? p.root.position.distanceToSquared(ballPosition) < 121 : false;

      if (nearBall) {
        ctrl.setUpdateIntervalFrames(1);
      } else if (inFrustum) {
        ctrl.setUpdateIntervalFrames(baseInterval);
      } else {
        ctrl.setUpdateIntervalFrames(offscreenInterval);
        culled++;
      }
    }

    this.offscreenCulledAnimations = culled;
    return culled;
  }

  public getState(): AdaptivePerfState {
    return {
      presetId: this.preset.id,
      drsEnabled: this.drsEnabled,
      currentScale: this.currentScale,
      minScale: this.minScale,
      maxScale: this.preset.maxPixelRatio,
      targetFrameMs: Number((1000 / this.preset.targetFps).toFixed(2)),
      rollingP95Ms: Number(this.rollingP95Ms.toFixed(2)),
      scaleAdjustments: this.scaleAdjustments,
      offscreenCulledAnimations: this.offscreenCulledAnimations,
    };
  }
}
