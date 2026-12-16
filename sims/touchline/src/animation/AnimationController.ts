import * as THREE from 'three';
import { RiggedPlayerHandle } from '../characters/CharacterTypes';
import { EventBus, GameEventMap } from '../core/EventBus';
import {
  AnimationStateId,
  AnimationSyncEvent,
  FootIKResult,
  LocomotionInput,
  UpperBodyLayerId,
} from './AnimationTypes';
import { FootballClipLibrary, getSharedFootballClipLibrary } from './FootballClipLibrary';
import { FootIKSolver } from './FootIKSolver';

const AIRBORNE_OR_PRONE_STATES = new Set<AnimationStateId>([
  'jump',
  'header',
  'tackleSlide',
  'fall',
  'recover',
  'gkDiveLeft',
  'gkDiveRight',
]);

export interface ActionPlayOptions {
  crossfadeSec?: number;
  ballWorldPos?: THREE.Vector3 | null;
  timeScale?: number;
}

export type AnimationSyncListener = (event: AnimationSyncEvent) => void;

/**
 * Per-player hierarchical skeletal animation controller.
 *
 * Manages:
 *  - Shared immutable FootballClipLibrary feeding this player's AnimationMixer
 *  - Continuous speed-matched locomotion state machine (eliminating foot sliding)
 *  - Smooth crossfaded one-shot football actions with exact impact sync events
 *  - Local-space upper-body overlay layering (shielding, calling for pass, GK ready)
 *  - Analytic 2-bone FootIKSolver for ground planting & foot-to-ball contact alignment
 */
export class AnimationController {
  public readonly handle: RiggedPlayerHandle;
  public readonly mixer: THREE.AnimationMixer;
  public readonly library: FootballClipLibrary;

  private readonly ikSolver = new FootIKSolver();
  private readonly actions = new Map<AnimationStateId, THREE.AnimationAction>();
  private readonly upperActions = new Map<Exclude<UpperBodyLayerId, 'none'>, THREE.AnimationAction>();
  private readonly syncListeners = new Set<AnimationSyncListener>();
  private readonly bus: EventBus<GameEventMap> | null;

  private currentState: AnimationStateId;
  private activeAction: THREE.AnimationAction;
  private isOneShotActive = false;
  private oneShotImpactFired = false;
  private oneShotBallPos: THREE.Vector3 | null = null;

  private activeUpperLayer: UpperBodyLayerId = 'none';
  private upperLayerTargetWeight = 0;
  private upperLayerWeight = 0;

  private prevCyclePhase = 0;
  private lastCrossfadeSec = 0.2;
  private lastFootIK: FootIKResult = {
    leftFootWorldY: 0.095,
    rightFootWorldY: 0.095,
    leftPlanted: true,
    rightPlanted: true,
    contactDistanceMeters: null,
  };

  // LOD update throttling (skip alternate frames for distant off-screen players on Low preset)
  private lodTickCounter = 0;
  private updateIntervalFrames = 1;

  // Scratch vectors (zero per-frame allocations)
  private readonly tmpContactWorld = new THREE.Vector3();

  constructor(
    handle: RiggedPlayerHandle,
    bus: EventBus<GameEventMap> | null = null,
    library: FootballClipLibrary = getSharedFootballClipLibrary()
  ) {
    this.handle = handle;
    this.bus = bus;
    this.library = library;
    this.mixer = new THREE.AnimationMixer(handle.root);

    // Pre-bind initial resting state
    const initialState: AnimationStateId = handle.spec.role === 'GK' ? 'gkIdle' : 'idle';
    this.currentState = initialState;
    this.activeAction = this.getOrCreateAction(initialState);
    this.activeAction.enabled = true;
    this.activeAction.setEffectiveWeight(1);
    this.activeAction.play();

    // Advance by a deterministic phase offset so teammates don't breathe/step in robotic unison
    const seedPhase = ((handle.spec.number * 0.37) % 1) * this.library.getMetadata(initialState).duration;
    this.mixer.update(seedPhase);
  }

  public getState(): AnimationStateId {
    return this.currentState;
  }

  public isPlayingOneShot(): boolean {
    return this.isOneShotActive;
  }

  public getUpperBodyLayer(): UpperBodyLayerId {
    return this.activeUpperLayer;
  }

  public getLastCrossfadeSec(): number {
    return this.lastCrossfadeSec;
  }

  public getLastFootIK(): FootIKResult {
    return this.lastFootIK;
  }

  public getNormalizedTime(): number {
    const duration = Math.max(0.001, this.activeAction.getClip().duration);
    return THREE.MathUtils.clamp(this.activeAction.time / duration, 0, 1);
  }

  public setUpdateIntervalFrames(interval: 1 | 2): void {
    this.updateIntervalFrames = interval;
  }

  public onSyncEvent(listener: AnimationSyncListener): () => void {
    this.syncListeners.add(listener);
    return () => this.syncListeners.delete(listener);
  }

  /**
   * Triggers a one-shot football action (pass, shot, tackle, header, GK dive, stumble, etc.)
   * with smooth crossfade blending and optional ball target for foot-to-ball IK sync.
   */
  public playAction(state: AnimationStateId, options: ActionPlayOptions = {}): void {
    const meta = this.library.getMetadata(state);
    const fade = THREE.MathUtils.clamp(options.crossfadeSec ?? meta.crossfadeSec, 0.12, 0.25);

    const next = this.getOrCreateAction(state);
    next.reset();
    next.setLoop(meta.loop ? THREE.LoopRepeat : THREE.LoopOnce, meta.loop ? Infinity : 1);
    next.clampWhenFinished = !meta.loop;
    next.setEffectiveTimeScale(options.timeScale ?? 1.0);
    next.setEffectiveWeight(1.0);
    next.enabled = true;
    next.play();

    if (next !== this.activeAction) {
      this.activeAction.crossFadeTo(next, fade, false);
    }

    this.activeAction = next;
    this.currentState = state;
    this.isOneShotActive = !meta.loop;
    this.oneShotImpactFired = false;
    this.oneShotBallPos = options.ballWorldPos ? options.ballWorldPos.clone() : null;
    this.lastCrossfadeSec = fade;
    this.prevCyclePhase = 0;
  }

  /**
   * Activates or clears a local-space upper-body overlay layer (e.g. shielding, calling for pass)
   * without disturbing lower-body locomotion tracks.
   */
  public setUpperBodyLayer(layer: UpperBodyLayerId, weight = 0.85): void {
    if (layer === 'none') {
      this.upperLayerTargetWeight = 0;
      return;
    }

    if (this.activeUpperLayer !== layer && this.activeUpperLayer !== 'none') {
      const prev = this.upperActions.get(this.activeUpperLayer);
      prev?.fadeOut(0.16);
    }

    let action = this.upperActions.get(layer);
    if (!action) {
      const clip = this.library.getUpperLayerClip(layer);
      action = this.mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      this.upperActions.set(layer, action);
    }

    action.enabled = true;
    action.play();
    this.activeUpperLayer = layer;
    this.upperLayerTargetWeight = THREE.MathUtils.clamp(weight, 0, 1);
  }

  /**
   * Advances the skeletal state machine, blends locomotion from physical velocity/acceleration,
   * fires footstep & impact sync events, and runs analytic Foot IK.
   */
  public update(dt: number, input: LocomotionInput): void {
    if (dt <= 0) return;

    // Optional LOD throttling for distant players
    this.lodTickCounter++;
    if (this.updateIntervalFrames > 1 && this.lodTickCounter % this.updateIntervalFrames !== 0) {
      return;
    }
    const effectiveDt = dt * this.updateIntervalFrames;

    const speed = Math.hypot(input.velocityX, input.velocityZ);
    const meta = this.library.getMetadata(this.currentState);

    // 1. Update locomotion state machine when no one-shot action is locking the body
    if (!this.isOneShotActive) {
      const targetState = this.selectLocomotionState(input, speed);
      if (targetState !== this.currentState) {
        this.transitionLocomotion(targetState);
      }

      // Scale playback speed to actual ground speed & player height to eliminate foot sliding
      const activeMeta = this.library.getMetadata(this.currentState);
      if (activeMeta.referenceSpeedMps > 0.05) {
        const heightScale = this.handle.root.scale.y || 1;
        const matchedScale = speed / (activeMeta.referenceSpeedMps * heightScale);
        this.activeAction.setEffectiveTimeScale(THREE.MathUtils.clamp(matchedScale, 0.55, 1.45));
      } else {
        this.activeAction.setEffectiveTimeScale(1.0);
      }
    }

    // 2. Smoothly ramp upper-body overlay weight
    if (this.activeUpperLayer !== 'none') {
      const rate = 6.5;
      this.upperLayerWeight = THREE.MathUtils.lerp(
        this.upperLayerWeight,
        this.upperLayerTargetWeight,
        Math.min(1, effectiveDt * rate)
      );
      const upperAction = this.upperActions.get(this.activeUpperLayer);
      if (upperAction) {
        upperAction.setEffectiveWeight(this.upperLayerWeight);
        if (this.upperLayerTargetWeight === 0 && this.upperLayerWeight < 0.02) {
          upperAction.stop();
          this.activeUpperLayer = 'none';
          this.upperLayerWeight = 0;
        }
      }
    }

    // 3. Step Three.js AnimationMixer
    this.mixer.update(effectiveDt);

    // 4. Evaluate normalized phase, footsteps, and one-shot impact/completion events
    const currentMeta = this.library.getMetadata(this.currentState);
    const duration = Math.max(0.001, currentMeta.duration);
    const normTime = currentMeta.loop
      ? (this.activeAction.time % duration) / duration
      : THREE.MathUtils.clamp(this.activeAction.time / duration, 0, 1);

    this.checkSyncEvents(currentMeta, normTime);

    // 5. Analytic Foot IK + Foot-to-Ball Contact Alignment
    const disableGroundClamp = AIRBORNE_OR_PRONE_STATES.has(this.currentState);
    let leftPlantWeight = 0.9;
    let rightPlantWeight = 0.9;

    if (currentMeta.loop && currentMeta.referenceSpeedMps > 0) {
      // Smooth bell-shaped stance weight centered on each foot's plant phase
      const leftDist = circularPhaseDistance(normTime, currentMeta.leftFootPlantPhase ?? 0.5);
      const rightDist = circularPhaseDistance(normTime, currentMeta.rightFootPlantPhase ?? 0.0);
      leftPlantWeight = THREE.MathUtils.clamp(1 - leftDist * 4.0, 0, 1);
      rightPlantWeight = THREE.MathUtils.clamp(1 - rightDist * 4.0, 0, 1);
    } else if (this.isOneShotActive && currentMeta.strikingFoot) {
      // Plant non-striking foot firmly while striking foot swings freely toward ball
      leftPlantWeight = currentMeta.strikingFoot === 'right' ? 1.0 : 0.0;
      rightPlantWeight = currentMeta.strikingFoot === 'left' ? 1.0 : 0.0;
    }

    let kickBlendWeight = 0;
    const ballPos = this.oneShotBallPos ?? input.ballWorldPos ?? null;
    if (this.isOneShotActive && currentMeta.strikingFoot && currentMeta.impactPhase !== undefined && ballPos) {
      const distToImpact = Math.abs(normTime - currentMeta.impactPhase);
      if (distToImpact < 0.16) {
        kickBlendWeight = Math.cos((distToImpact / 0.16) * (Math.PI / 2));
      }
    }

    this.lastFootIK = this.ikSolver.solve(this.handle.root, this.handle.bones, {
      groundY: 0,
      leftPlantWeight,
      rightPlantWeight,
      strikingFoot: currentMeta.strikingFoot ?? null,
      kickBlendWeight,
      ballWorldPos: ballPos,
      disableGroundClamp,
    });

    // 6. Auto-return to locomotion when one-shot clip finishes
    if (this.isOneShotActive && normTime >= 0.99) {
      this.emitSync({
        type: 'onStateComplete',
        playerId: this.handle.spec.id,
        state: this.currentState,
        normalizedTime: 1,
      });
      this.isOneShotActive = false;
      this.oneShotBallPos = null;
      const returnState = this.selectLocomotionState(input, speed);
      this.transitionLocomotion(returnState);
    }

    this.prevCyclePhase = normTime;
    void meta;
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.handle.root);
    this.actions.clear();
    this.upperActions.clear();
    this.syncListeners.clear();
  }

  private getOrCreateAction(state: AnimationStateId): THREE.AnimationAction {
    let action = this.actions.get(state);
    if (!action) {
      const clip = this.library.getClip(state);
      action = this.mixer.clipAction(clip);
      this.actions.set(state, action);
    }
    return action;
  }

  private transitionLocomotion(targetState: AnimationStateId): void {
    const meta = this.library.getMetadata(targetState);
    const fade = THREE.MathUtils.clamp(meta.crossfadeSec, 0.12, 0.25);

    const next = this.getOrCreateAction(targetState);
    next.setLoop(meta.loop ? THREE.LoopRepeat : THREE.LoopOnce, meta.loop ? Infinity : 1);
    next.clampWhenFinished = !meta.loop;
    next.enabled = true;
    next.setEffectiveWeight(1.0);

    // Phase-sync cyclic locomotion clips so legs never scissor during walk->jog->run->sprint blends
    if (meta.loop && this.library.getMetadata(this.currentState).loop && next.getClip().duration > 0) {
      next.time = this.prevCyclePhase * next.getClip().duration;
    } else {
      next.reset();
    }

    next.play();
    if (next !== this.activeAction) {
      this.activeAction.crossFadeTo(next, fade, false);
    }

    this.activeAction = next;
    this.currentState = targetState;
    this.lastCrossfadeSec = fade;
  }

  private selectLocomotionState(input: LocomotionInput, speed: number): AnimationStateId {
    const isGK = this.handle.spec.role === 'GK';
    const fwdX = Math.sin(input.facingYawRad);
    const fwdZ = Math.cos(input.facingYawRad);
    const rightX = Math.cos(input.facingYawRad);
    const rightZ = -Math.sin(input.facingYawRad);

    const vForward = input.velocityX * fwdX + input.velocityZ * fwdZ;
    const vLateral = input.velocityX * rightX + input.velocityZ * rightZ;

    if (speed < 0.22) {
      if (Math.abs(input.yawRateRadPerSec ?? 0) > 2.2) {
        return (input.yawRateRadPerSec ?? 0) > 0 ? 'turnLeft' : 'turnRight';
      }
      return isGK ? 'gkIdle' : 'idle';
    }

    // Lateral strafing (defensive jockeying or GK shuffling)
    if (Math.abs(vLateral) > Math.abs(vForward) * 1.15 && speed < 4.2) {
      return vLateral < 0 ? 'strafeLeft' : 'strafeRight';
    }

    // Sharp braking
    if ((input.forwardAccel ?? 0) < -5.5 && speed > 2.0) {
      return 'decelerate';
    }

    // Explosive burst acceleration from low/mid speed
    if ((input.forwardAccel ?? 0) > 5.0 && speed >= 1.8 && speed < 5.5) {
      return 'accelerate';
    }

    // Dribbling cadence when carrying the ball
    if (input.isDribbling && speed >= 1.4 && speed < 6.4) {
      return 'dribble';
    }

    if (speed < 2.3) return 'walk';
    if (speed < 4.35) return 'jog';
    if (speed < 6.65 && !input.isSprinting) return 'run';
    return 'sprint';
  }

  private checkSyncEvents(meta: ReturnType<FootballClipLibrary['getMetadata']>, normTime: number): void {
    // Footsteps for cyclic locomotion
    if (meta.loop && meta.leftFootPlantPhase !== undefined && meta.rightFootPlantPhase !== undefined) {
      if (crossedPhase(this.prevCyclePhase, normTime, meta.leftFootPlantPhase)) {
        this.handle.bones.LeftFoot.getWorldPosition(this.tmpContactWorld);
        this.emitSync({
          type: 'onFootstep',
          playerId: this.handle.spec.id,
          state: meta.id,
          foot: 'left',
          worldContactPos: this.tmpContactWorld.clone(),
          normalizedTime: normTime,
        });
      }
      if (crossedPhase(this.prevCyclePhase, normTime, meta.rightFootPlantPhase)) {
        this.handle.bones.RightFoot.getWorldPosition(this.tmpContactWorld);
        this.emitSync({
          type: 'onFootstep',
          playerId: this.handle.spec.id,
          state: meta.id,
          foot: 'right',
          worldContactPos: this.tmpContactWorld.clone(),
          normalizedTime: normTime,
        });
      }
    }

    // Peak impact event for one-shot football actions
    if (
      this.isOneShotActive &&
      !this.oneShotImpactFired &&
      meta.impactPhase !== undefined &&
      meta.impactEventType &&
      normTime >= meta.impactPhase
    ) {
      this.oneShotImpactFired = true;
      const contactBone =
        meta.strikingFoot === 'left'
          ? this.handle.bones.LeftFoot
          : meta.strikingFoot === 'right'
            ? this.handle.bones.RightFoot
            : this.handle.bones.Head;
      contactBone.getWorldPosition(this.tmpContactWorld);
      this.emitSync({
        type: meta.impactEventType,
        playerId: this.handle.spec.id,
        state: meta.id,
        foot: meta.strikingFoot,
        worldContactPos: this.tmpContactWorld.clone(),
        normalizedTime: normTime,
      });
    }
  }

  private emitSync(event: AnimationSyncEvent): void {
    for (const listener of this.syncListeners) {
      listener(event);
    }
    this.bus?.emit('anim:sync', {
      playerId: event.playerId,
      state: event.state,
      eventType: event.type,
      foot: event.foot,
      normalizedTime: event.normalizedTime,
    });
  }
}

function crossedPhase(prev: number, curr: number, target: number): boolean {
  if (curr >= prev) {
    return prev < target && curr >= target;
  }
  // Wrapped around 1.0 -> 0.0
  return prev < target || curr >= target;
}

function circularPhaseDistance(a: number, b: number): number {
  const diff = Math.abs(a - b);
  return Math.min(diff, 1 - diff);
}
