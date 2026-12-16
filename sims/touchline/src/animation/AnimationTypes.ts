import * as THREE from 'three';
import { HumanoidBoneName } from '../characters/CharacterTypes';

/**
 * Complete set of 32 skeletal animation states covering all required
 * locomotion, passing, shooting, physical duels, celebrations, and goalkeeper actions.
 */
export type AnimationStateId =
  // Locomotion & turns
  | 'idle'
  | 'walk'
  | 'jog'
  | 'run'
  | 'sprint'
  | 'accelerate'
  | 'decelerate'
  | 'strafeLeft'
  | 'strafeRight'
  | 'turnLeft'
  | 'turnRight'
  | 'pivot180'
  | 'dribble'
  // Passing & shooting
  | 'passInside'
  | 'passOutside'
  | 'shootPower'
  | 'shootCurled'
  | 'shootChip'
  | 'header'
  | 'jump'
  // Tackling & physical reactions
  | 'tackleSlide'
  | 'tackleStanding'
  | 'shoulderChallenge'
  | 'stumble'
  | 'fall'
  | 'recover'
  // Celebrations & goalkeeper
  | 'celebrate'
  | 'gkIdle'
  | 'gkDiveLeft'
  | 'gkDiveRight'
  | 'gkCatch'
  | 'gkDistribute';

export const ALL_ANIMATION_STATES: readonly AnimationStateId[] = [
  'idle',
  'walk',
  'jog',
  'run',
  'sprint',
  'accelerate',
  'decelerate',
  'strafeLeft',
  'strafeRight',
  'turnLeft',
  'turnRight',
  'pivot180',
  'dribble',
  'passInside',
  'passOutside',
  'shootPower',
  'shootCurled',
  'shootChip',
  'header',
  'jump',
  'tackleSlide',
  'tackleStanding',
  'shoulderChallenge',
  'stumble',
  'fall',
  'recover',
  'celebrate',
  'gkIdle',
  'gkDiveLeft',
  'gkDiveRight',
  'gkCatch',
  'gkDistribute',
] as const;

export type UpperBodyLayerId = 'none' | 'shieldBall' | 'callForPass' | 'armBalance' | 'gkReady';

export const LOWER_BODY_BONES: readonly HumanoidBoneName[] = [
  'Hips',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'LeftToeBase',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
  'RightToeBase',
] as const;

export const UPPER_BODY_BONES: readonly HumanoidBoneName[] = [
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
] as const;

export type AnimationSyncEventType =
  | 'onFootstep'
  | 'onKickImpact'
  | 'onHeaderImpact'
  | 'onTackleContact'
  | 'onGkCatch'
  | 'onStateComplete';

export interface AnimationSyncEvent {
  type: AnimationSyncEventType;
  playerId: string;
  state: AnimationStateId;
  foot?: 'left' | 'right';
  worldContactPos?: THREE.Vector3;
  normalizedTime: number;
}

export interface AnimationClipMetadata {
  id: AnimationStateId;
  duration: number;
  loop: boolean;
  /** Natural horizontal ground speed (m/s) at timeScale = 1.0 (0 for stationary/one-shot) */
  referenceSpeedMps: number;
  /** Default smooth crossfade duration in seconds (always in [0.12, 0.25]) */
  crossfadeSec: number;
  /** Normalized cycle times [0..1] when left/right foot plants on turf */
  leftFootPlantPhase?: number;
  rightFootPlantPhase?: number;
  /** Normalized time [0..1] of peak ball/body impact for one-shot actions */
  impactPhase?: number;
  impactEventType?: AnimationSyncEventType;
  strikingFoot?: 'left' | 'right';
}

export interface LocomotionInput {
  /** World-space horizontal velocity (m/s) */
  velocityX: number;
  velocityZ: number;
  /** Current player facing yaw in radians (0 = +Z) */
  facingYawRad: number;
  /** Forward acceleration (m/s^2), positive = accelerating, negative = braking */
  forwardAccel?: number;
  /** Yaw angular velocity (rad/s) for turn/pivot detection */
  yawRateRadPerSec?: number;
  /** True when player is actively dribbling the ball */
  isDribbling?: boolean;
  /** True when sprint input is active */
  isSprinting?: boolean;
  /** Optional world-space ball position for foot-to-ball contact alignment */
  ballWorldPos?: THREE.Vector3 | null;
}

export interface FootIKResult {
  leftFootWorldY: number;
  rightFootWorldY: number;
  leftPlanted: boolean;
  rightPlanted: boolean;
  contactDistanceMeters: number | null;
}
