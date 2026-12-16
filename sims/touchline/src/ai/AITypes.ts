import * as THREE from 'three';
import { PlayerRole } from '../characters/CharacterTypes';
import { KickCommand, MovementCommand } from '../gameplay/GameplayTypes';

export type AIDifficulty = 'Amateur' | 'SemiPro' | 'Pro' | 'WorldClass';

export type FormationId =
  | '5v5_1-2-1'
  | '5v5_2-2'
  | '7v7_2-3-1'
  | '11v11_4-3-3'
  | '11v11_4-4-2'
  | '11v11_3-5-2';

export type PossessionPhase =
  | 'attack'
  | 'transition_attack'
  | 'defend'
  | 'transition_defend'
  | 'loose_ball';

export type TacticalTaskId =
  | 'carry'
  | 'support'
  | 'through_run'
  | 'press'
  | 'mark'
  | 'cover_line'
  | 'intercept'
  | 'gk_position'
  | 'gk_dive'
  | 'gk_catch'
  | 'gk_distribute';

/**
 * Decision-making quality profile per difficulty level.
 * Strictly governs tactical perception, reaction time, and decision thresholds—
 * NEVER grants artificial speed boosts or hidden physics advantages.
 */
export interface DifficultyProfile {
  id: AIDifficulty;
  /** Tactical re-evaluation frequency in Hz (staggered across frames). */
  scanHz: number;
  /** Human goalkeeper reaction delay before dive commitment (seconds). */
  gkReactionDelaySec: number;
  /** Passing-lane vision & receiver selection precision [0..1]. */
  passVisionQuality: number;
  /** Minimum shot quality score required to shoot rather than circulate [0..1]. */
  shotSelectionThreshold: number;
  /** Tightness of off-ball marking & defensive line discipline [0..1]. */
  markingTightness: number;
  /** Probability of spotting and executing diagonal through-ball runs [0..1]. */
  throughRunRecognition: number;
  /** Quality of ball-trajectory interception anticipation [0..1]. */
  interceptionLeadFactor: number;
  /** Maximum simultaneous outfield pressers chasing the ball carrier (1 or 2). */
  maxPressers: 1 | 2;
  /** Cooldown between on-ball carrier kick decisions (seconds). */
  decisionCooldownSec: number;
}

export interface FormationSlot {
  role: PlayerRole;
  /** Normalized pitch X in [-1, 1] where -1 is own goal, +1 is opponent goal. */
  nx: number;
  /** Normalized pitch Z in [-1, 1] from left touchline to right touchline. */
  nz: number;
  /** How strongly this slot pushes forward during attack [0..1]. */
  attackPush: number;
  /** How deeply this slot drops during defense [0..1]. */
  defenseDrop: number;
}

export interface PassingLaneOption {
  receiverId: string;
  aimPoint: THREE.Vector3;
  isThroughBall: boolean;
  /** 1.0 = completely unobstructed lane, 0.0 = directly blocked. */
  clearance: number;
  /** Progressive territorial gain toward opponent goal [-1..1]. */
  progression: number;
  /** Overall utility score in [0..1]. */
  score: number;
  distanceM: number;
}

export interface ShotOpportunity {
  aimDirection: THREE.Vector3;
  targetPoint: THREE.Vector3;
  profile: 'power_shot' | 'curled_shot' | 'chip_shot';
  power: number;
  curl: number;
  /** Combined open-angle, distance, and occlusion score in [0..1]. */
  score: number;
}

export interface PlayerTacticalAssignment {
  playerId: string;
  teamId: 'home' | 'away';
  role: PlayerRole;
  task: TacticalTaskId;
  anchorPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  markTargetId: string | null;
  passOption: PassingLaneOption | null;
  gkInterceptPoint: THREE.Vector3 | null;
}

export interface AIDecisionOutput {
  movement: MovementCommand;
  kick?: KickCommand;
  duel?: {
    kind: 'shoulder_challenge' | 'standing_tackle' | 'sliding_tackle';
    targetId: string;
  };
  gkAction?: 'gkDiveLeft' | 'gkDiveRight' | 'gkCatch' | 'gkDistribute';
  callForPass?: boolean;
}

export interface TeamTacticalSnapshot {
  teamId: 'home' | 'away';
  formation: FormationId;
  phase: PossessionPhase;
  presserIds: string[];
  assignments: Map<string, PlayerTacticalAssignment>;
}

export interface AIMatchMetrics {
  elapsedSimSec: number;
  avgTeammateSpacingM: number;
  spacingSamples: number;
  maxSimultaneousPressers: number;
  passAttempts: number;
  passCompletions: number;
  shotsAttempted: number;
  shotsOnTarget: number;
  gkSaves: number;
  gkCatches: number;
  gkParries: number;
  goalsHome: number;
  goalsAway: number;
  avgAIUpdateMs: number;
  maxAIUpdateMs: number;
}
