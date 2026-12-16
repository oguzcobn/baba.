import * as THREE from 'three';
import { AnimationStateId } from '../animation/AnimationTypes';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { computeKickLaunch, KickLaunchSolution, KickProfileId } from '../physics/KickProfiles';
import { KickCommand, PlayerKinematicState } from './GameplayTypes';

export interface PassTargetCandidate {
  teammate: PlayerKinematicState;
  aimPoint: THREE.Vector3;
  score: number;
  distanceM: number;
}

/**
 * Maps each of the 9 football kick profiles to its corresponding Phase 04 skeletal animation.
 */
export function getAnimationForKickProfile(
  profile: KickProfileId,
  curl = 0
): AnimationStateId {
  switch (profile) {
    case 'ground_pass':
      return Math.abs(curl) > 0.45 ? 'passOutside' : 'passInside';
    case 'through_ball':
      return Math.abs(curl) > 0.35 ? 'passOutside' : 'passInside';
    case 'lofted_pass':
    case 'cross':
      return 'shootCurled';
    case 'curled_shot':
      return 'shootCurled';
    case 'chip_shot':
      return 'shootChip';
    case 'power_shot':
    case 'volley':
      return 'shootPower';
    case 'header':
      return 'header';
  }
}

/**
 * Computes body-facing alignment in [0, 1] between a player's current facing yaw
 * and the desired horizontal kick aim direction (1.0 = squared up, 0.0 = 180° behind).
 */
export function computeBodyAlignment(
  facingYawRad: number,
  aimDirection: THREE.Vector3
): number {
  const fx = Math.sin(facingYawRad);
  const fz = Math.cos(facingYawRad);
  const ax = aimDirection.x;
  const az = aimDirection.z;
  const aLen = Math.hypot(ax, az);
  if (aLen < 1e-6) return 1.0;
  const dot = THREE.MathUtils.clamp((fx * ax + fz * az) / aLen, -1, 1);
  return 0.5 * (dot + 1);
}

/**
 * Finds the highest-scoring open teammate inside an aim cone for assisted passing
 * or lead-ahead through balls.
 */
export function findAssistedPassTarget(
  passer: PlayerKinematicState,
  teammates: readonly PlayerKinematicState[],
  aimDirection: THREE.Vector3,
  isThroughBall: boolean
): PassTargetCandidate | null {
  const aimLen = Math.hypot(aimDirection.x, aimDirection.z);
  const ax = aimLen > 1e-5 ? aimDirection.x / aimLen : Math.sin(passer.facingYawRad);
  const az = aimLen > 1e-5 ? aimDirection.z / aimLen : Math.cos(passer.facingYawRad);

  let best: PassTargetCandidate | null = null;
  const maxConeCos = Math.cos(THREE.MathUtils.degToRad(36));

  for (const mate of teammates) {
    if (mate.id === passer.id || mate.spec.teamId !== passer.spec.teamId) continue;

    // Lead ahead for through balls based on teammate's current run velocity
    const leadSec = isThroughBall ? 0.65 : 0.12;
    const aimPoint = new THREE.Vector3(
      mate.position.x + mate.velocity.x * leadSec,
      0,
      mate.position.z + mate.velocity.z * leadSec
    );

    const dx = aimPoint.x - passer.position.x;
    const dz = aimPoint.z - passer.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.0 || dist > 38.0) continue;

    const cosAngle = (dx * ax + dz * az) / dist;
    if (cosAngle < maxConeCos) continue;

    // Prefer tighter angular match and mid-range passing distances
    const distScore = 1 - Math.abs(dist - (isThroughBall ? 14 : 9)) / 35;
    const score = cosAngle * 0.72 + THREE.MathUtils.clamp(distScore, 0, 1) * 0.28;

    if (!best || score > best.score) {
      best = { teammate: mate, aimPoint, score, distanceM: dist };
    }
  }

  return best;
}

/**
 * Evaluates player state (balance, sprint speed, body orientation, contact timing,
 * weak-foot penalty, and passing/shooting attributes) to produce a physically
 * grounded KickLaunchSolution across all 9 kick types.
 */
export class KickTrajectorySolver {
  public solveKick(
    player: PlayerKinematicState,
    ballPos: THREE.Vector3,
    cmd: KickCommand
  ): KickLaunchSolution {
    const isPass =
      cmd.profile === 'ground_pass' ||
      cmd.profile === 'through_ball' ||
      cmd.profile === 'lofted_pass' ||
      cmd.profile === 'cross';

    const rawAttr = isPass ? player.spec.attributes.passing : player.spec.attributes.shooting;
    const baseAttrNorm = THREE.MathUtils.clamp(rawAttr / 99, 0.3, 1.0);

    // Body orientation alignment: 180 deg backward strike drops alignment to 0.0
    const bodyAlignment = computeBodyAlignment(player.facingYawRad, cmd.aimDirection);

    // Contact distance timing penalty if ball is slightly far from sweet-spot (~0.55 m)
    const distToBall = Math.hypot(ballPos.x - player.position.x, ballPos.z - player.position.z);
    const distanceTiming = THREE.MathUtils.clamp(1 - Math.max(0, distToBall - 0.65) / 1.1, 0.35, 1.0);
    const timing = THREE.MathUtils.clamp((cmd.timing ?? 1.0) * distanceTiming, 0.2, 1.0);

    // Weak-foot subtle penalty if curling/striking opposite preferred side
    const rightX = Math.cos(player.facingYawRad);
    const rightZ = -Math.sin(player.facingYawRad);
    const ballSideDot = (ballPos.x - player.position.x) * rightX + (ballPos.z - player.position.z) * rightZ;
    const onPreferredSide =
      (player.preferredFoot === 'right' && ballSideDot >= -0.05) ||
      (player.preferredFoot === 'left' && ballSideDot <= 0.05);
    const effectiveAttr = onPreferredSide ? baseAttrNorm : baseAttrNorm * 0.88;

    const playerSpeedMps = Math.hypot(player.velocity.x, player.velocity.z);

    return computeKickLaunch({
      profile: cmd.profile,
      aimDirection: cmd.aimDirection,
      power: cmd.power,
      curl: cmd.curl ?? 0,
      balance: player.balance,
      playerSpeedMps,
      bodyAlignment,
      timing,
      attributeRating: effectiveAttr,
      deterministicErrorSign: cmd.deterministicErrorSign ?? 0,
    });
  }

  public executeKick(
    player: PlayerKinematicState,
    ball: BallPhysicsEngine,
    cmd: KickCommand
  ): KickLaunchSolution {
    const solution = this.solveKick(player, ball.position, cmd);
    ball.velocity.copy(solution.velocity);
    ball.angularVelocity.copy(solution.angularVelocity);
    return solution;
  }
}
