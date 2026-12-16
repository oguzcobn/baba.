import * as THREE from 'three';
import { PlayerKinematicState } from '../gameplay/GameplayTypes';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { DifficultyProfile, PassingLaneOption, ShotOpportunity } from './AITypes';

/**
 * Computes minimum perpendicular distance from point P to horizontal segment AB (XZ plane).
 */
export function pointToSegmentDistXZ(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { dist: number; t: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const abLenSq = abx * abx + abz * abz;
  if (abLenSq < 1e-6) {
    return { dist: Math.hypot(px - ax, pz - az), t: 0 };
  }
  const t = THREE.MathUtils.clamp(((px - ax) * abx + (pz - az) * abz) / abLenSq, 0, 1);
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return { dist: Math.hypot(px - cx, pz - cz), t };
}

/**
 * Evaluates all available passing lanes for a ball carrier, scoring each teammate
 * by lane clearance (opponent occlusion), territorial progression, support distance,
 * and through-ball corridor viability.
 */
export function evaluatePassingLanes(
  carrier: PlayerKinematicState,
  allPlayers: readonly PlayerKinematicState[],
  dims: PitchDimensions,
  profile: DifficultyProfile,
  attackDirOverride?: 1 | -1
): PassingLaneOption[] {
  const attackDir = attackDirOverride ?? (carrier.spec.teamId === 'home' ? 1 : -1);
  const halfL = dims.playLength * 0.5;
  const halfW = dims.playWidth * 0.5;
  const opponents = allPlayers.filter((p) => p.spec.teamId !== carrier.spec.teamId);
  const options: PassingLaneOption[] = [];

  for (const mate of allPlayers) {
    if (mate.id === carrier.id || mate.spec.teamId !== carrier.spec.teamId) continue;

    // Avoid passing straight back to GK unless carrier is deep in own half
    if (mate.spec.role === 'GK' && carrier.position.x * attackDir > -halfL * 0.15) {
      continue;
    }

    const mateSpeed = Math.hypot(mate.velocity.x, mate.velocity.z);
    const runningForward = mate.velocity.x * attackDir > 1.8;
    const isThroughBall =
      mate.spec.role !== 'GK' &&
      runningForward &&
      mateSpeed > 2.4 &&
      profile.throughRunRecognition >= 0.45;

    const leadSec = isThroughBall ? 0.58 * profile.throughRunRecognition : 0.14;
    const aimX = THREE.MathUtils.clamp(
      mate.position.x + mate.velocity.x * leadSec,
      -halfL + 1.8,
      halfL - 1.8
    );
    const aimZ = THREE.MathUtils.clamp(
      mate.position.z + mate.velocity.z * leadSec,
      -halfW + 1.5,
      halfW - 1.5
    );

    const dx = aimX - carrier.position.x;
    const dz = aimZ - carrier.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.8 || dist > 30.0) continue;

    // Evaluate lane occlusion by opponents along the pass corridor
    let minLaneClearance = 1.0;
    for (const opp of opponents) {
      const seg = pointToSegmentDistXZ(
        opp.position.x,
        opp.position.z,
        carrier.position.x,
        carrier.position.z,
        aimX,
        aimZ
      );
      if (seg.t > 0.08 && seg.t < 0.96) {
        // Corridor width scales with pass distance; closer to midpoint is easier to intercept
        const interceptRadius = 1.55 + dist * 0.045;
        const localClear = THREE.MathUtils.clamp((seg.dist - 0.55) / interceptRadius, 0, 1);
        if (localClear < minLaneClearance) {
          minLaneClearance = localClear;
        }
      }
      // Also penalize tightly marked receivers
      const receiverMarkDist = Math.hypot(opp.position.x - aimX, opp.position.z - aimZ);
      if (receiverMarkDist < 2.2) {
        const markPenalty = THREE.MathUtils.clamp((receiverMarkDist - 0.6) / 1.6, 0.15, 1);
        minLaneClearance = Math.min(minLaneClearance, markPenalty);
      }
    }

    // Lower difficulty profiles have slightly noisier lane perception
    const perceivedClearance =
      minLaneClearance * profile.passVisionQuality + 0.55 * (1 - profile.passVisionQuality);

    const progression = THREE.MathUtils.clamp(((aimX - carrier.position.x) * attackDir) / 16, -0.45, 1.0);
    const idealDist = isThroughBall ? 13.0 : 8.5;
    const distFit = THREE.MathUtils.clamp(1 - Math.abs(dist - idealDist) / 22, 0.15, 1.0);
    const throughBonus = isThroughBall ? 0.14 * profile.throughRunRecognition : 0;

    const score = THREE.MathUtils.clamp(
      perceivedClearance * 0.56 + (progression * 0.5 + 0.5) * 0.26 + distFit * 0.18 + throughBonus,
      0,
      1
    );

    options.push({
      receiverId: mate.id,
      aimPoint: new THREE.Vector3(aimX, 0, aimZ),
      isThroughBall,
      clearance: minLaneClearance,
      progression,
      score,
      distanceM: dist,
    });
  }

  options.sort((a, b) => b.score - a.score);
  return options;
}

/**
 * Evaluates whether the ball carrier has a high-value shooting opportunity
 * against the opponent goal, selecting near/far corner and curled/power/chip profile.
 */
export function evaluateShotOpportunity(
  carrier: PlayerKinematicState,
  allPlayers: readonly PlayerKinematicState[],
  dims: PitchDimensions,
  attackDirOverride?: 1 | -1
): ShotOpportunity | null {
  if (carrier.spec.role === 'GK') return null;

  const attackDir = attackDirOverride ?? (carrier.spec.teamId === 'home' ? 1 : -1);
  const goalX = (dims.playLength * 0.5) * attackDir;
  const distToGoalX = (goalX - carrier.position.x) * attackDir;

  // Must be in realistic shooting range (within ~18 m on 5v5 pitch)
  const maxRange = Math.min(24, dims.playLength * 0.44);
  if (distToGoalX <= 1.2 || distToGoalX > maxRange) return null;

  const distTotal = Math.hypot(goalX - carrier.position.x, carrier.position.z);
  if (distTotal > maxRange + 2.5) return null;

  // Locate opposing goalkeeper to aim away from their current Z offset
  const oppGk = allPlayers.find(
    (p) => p.spec.teamId !== carrier.spec.teamId && p.spec.role === 'GK'
  );
  const halfGoalW = dims.goalWidth * 0.5 - 0.36;
  const gkZ = oppGk ? oppGk.position.z : 0;
  const targetZ = gkZ >= 0 ? -halfGoalW * 0.78 : halfGoalW * 0.78;

  const targetPoint = new THREE.Vector3(goalX, 0.7, targetZ);
  const aimDirection = new THREE.Vector3(
    goalX - carrier.position.x,
    0,
    targetZ - carrier.position.z
  ).normalize();

  // Check outfield blocker occlusion along the shot corridor
  let blockerClearance = 1.0;
  for (const opp of allPlayers) {
    if (opp.spec.teamId === carrier.spec.teamId || opp.spec.role === 'GK') continue;
    const seg = pointToSegmentDistXZ(
      opp.position.x,
      opp.position.z,
      carrier.position.x,
      carrier.position.z,
      goalX,
      targetZ
    );
    if (seg.t > 0.05 && seg.t < 0.92 && seg.dist < 1.35) {
      blockerClearance = Math.min(blockerClearance, THREE.MathUtils.clamp(seg.dist / 1.35, 0.15, 1));
    }
  }

  // Distance and angle quality
  const distScore = THREE.MathUtils.clamp(1 - (distTotal - 5.5) / (maxRange - 3), 0.1, 1.0);
  const angleCos = Math.abs(aimDirection.x);
  const angleScore = THREE.MathUtils.clamp((angleCos - 0.35) / 0.65, 0.05, 1.0);
  const shootingAttr = THREE.MathUtils.clamp(carrier.spec.attributes.shooting / 99, 0.4, 1.0);

  const score = THREE.MathUtils.clamp(
    distScore * 0.44 + angleScore * 0.24 + blockerClearance * 0.22 + shootingAttr * 0.10,
    0,
    1
  );

  // Choose shot profile: chip if GK rushed far off line, curled from angle, else power drive
  let profile: ShotOpportunity['profile'] = 'power_shot';
  let curl = 0;
  let power = THREE.MathUtils.clamp(0.62 + (distTotal / maxRange) * 0.3, 0.55, 0.94);

  const gkOffLine = oppGk ? Math.abs(oppGk.position.x - goalX) : 0;
  if (gkOffLine > 4.2 && distTotal > 8 && distTotal < 16) {
    profile = 'chip_shot';
    power = 0.68;
  } else if (Math.abs(carrier.position.z) > 2.6 || blockerClearance < 0.75) {
    profile = 'curled_shot';
    // Curve inward toward the far corner
    curl = targetZ > carrier.position.z ? -0.78 : 0.78;
    power = THREE.MathUtils.clamp(0.66 + (distTotal / maxRange) * 0.22, 0.62, 0.88);
  }

  return {
    aimDirection,
    targetPoint,
    profile,
    power,
    curl,
    score,
  };
}
