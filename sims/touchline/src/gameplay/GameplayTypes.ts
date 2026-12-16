import * as THREE from 'three';
import { CharacterSpec } from '../characters/CharacterTypes';
import { KickProfileId } from '../physics/KickProfiles';

export type PlayerActionLock =
  | 'none'
  | 'kicking'
  | 'tacklingStanding'
  | 'tacklingSlide'
  | 'shoulderChallenge'
  | 'stumble'
  | 'fall'
  | 'recover';

export interface MovementCommand {
  /** Desired world-space horizontal movement direction (magnitude 0..1). */
  moveX: number;
  moveZ: number;
  /** True when sprint button/trigger is held. */
  sprint?: boolean;
  /** True when shielding the ball with body between ball and defender. */
  shield?: boolean;
  /** Optional explicit look/facing direction (e.g. when strafing or shielding). */
  lookAtX?: number;
  lookAtZ?: number;
}

export interface PlayerKinematicState {
  id: string;
  spec: CharacterSpec;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  facingYawRad: number;
  yawRateRadPerSec: number;
  forwardAccelMps2: number;
  /** Current stamina in [0, 1]. */
  stamina: number;
  /** Dynamic physical balance in [0, 1] (1 = planted, drops on sharp turns/duels/fatigue). */
  balance: number;
  /** True when actively shielding the ball. */
  isShielding: boolean;
  /** True when sprinting with available stamina. */
  isSprinting: boolean;
  /** True when this player is the active ball carrier. */
  hasPossession: boolean;
  /** Preferred kicking foot. */
  preferredFoot: 'left' | 'right';
  /** Active action lock & remaining duration in seconds. */
  actionLock: PlayerActionLock;
  actionLockTimer: number;
  /** Slide velocity vector preserved during a committed slide tackle. */
  slideVelocity: THREE.Vector3;
  /** Capsule radius for player-to-player separation (meters). */
  bodyRadius: number;
}

export interface DribbleTouchEvent {
  playerId: string;
  touchType: 'close_control' | 'sprint_knock_on' | 'first_touch_trap';
  ballSpeedMps: number;
  touchDistanceM: number;
}

export interface KickCommand {
  profile: KickProfileId;
  aimDirection: THREE.Vector3;
  /** Charge power in [0, 1]. */
  power: number;
  /** Desired curl in [-1, 1]. */
  curl?: number;
  /** Contact timing quality in [0, 1]. */
  timing?: number;
  /** Optional deterministic dispersion sign in [-1, 1] for repeatable testing. */
  deterministicErrorSign?: number;
  /** If true, launch ball immediately instead of waiting for animation impact frame. */
  immediate?: boolean;
}

export interface DuelOutcome {
  kind: 'shoulder_challenge' | 'standing_tackle' | 'sliding_tackle';
  initiatorId: string;
  targetId: string;
  winnerId: string;
  wonBallCleanly: boolean;
  isFoul: boolean;
  foulSeverity: 'none' | 'free_kick' | 'yellow_card';
  targetReaction: 'none' | 'stumble' | 'fall';
  initiatorReaction: 'none' | 'stumble';
}
