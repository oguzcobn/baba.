import * as THREE from 'three';
import { EventBus, GameEventMap } from '../core/EventBus';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { BALL_MASS_KG } from '../physics/PhysicsConstants';
import { DuelOutcome, PlayerKinematicState } from './GameplayTypes';
import { PlayerMovementController } from './PlayerMovementController';
import { DribbleController } from './DribbleController';

const _dir = new THREE.Vector3();
const _impulse = new THREE.Vector3();

/**
 * Resolves physical football duels: shielding, shoulder-to-shoulder challenges,
 * standing tackles, and sliding tackles with ball-first vs. leg-contact foul detection,
 * momentum/strength physics, and stumble/fall/recovery reactions.
 */
export class TackleDuelResolver {
  private readonly bus: EventBus<GameEventMap> | null;

  constructor(bus: EventBus<GameEventMap> | null = null) {
    this.bus = bus;
  }

  /**
   * Resolves a shoulder-to-shoulder physical challenge between two nearby players.
   */
  public resolveShoulderChallenge(
    challenger: PlayerKinematicState,
    target: PlayerKinematicState,
    movement: PlayerMovementController
  ): DuelOutcome {
    const dx = target.position.x - challenger.position.x;
    const dz = target.position.z - challenger.position.z;
    const dist = Math.max(0.01, Math.hypot(dx, dz));
    const nx = dx / dist;
    const nz = dz / dist;

    const cProf = movement.getProfile(challenger.id);
    const tProf = movement.getProfile(target.id);

    const cMass = cProf?.massKg ?? challenger.spec.appearance.weightKg;
    const tMass = tProf?.massKg ?? target.spec.appearance.weightKg;
    const cStr = (challenger.spec.attributes.strength / 99) * 0.55 + (cMass / 95) * 0.30 + challenger.balance * 0.15;
    const tStr =
      ((target.spec.attributes.strength / 99) * 0.55 + (tMass / 95) * 0.30 + target.balance * 0.15) *
      (target.isShielding ? 1.22 : 1.0);

    const margin = cStr - tStr;
    const challengerWins = margin >= 0;

    // Apply physical pushback impulse scaled by strength delta
    const pushMag = THREE.MathUtils.clamp(1.8 + Math.abs(margin) * 4.5, 1.5, 4.2);
    if (challengerWins) {
      target.velocity.x += nx * pushMag;
      target.velocity.z += nz * pushMag;
      target.balance = Math.max(0.2, target.balance - (0.35 + Math.max(0, margin) * 0.5));
      challenger.velocity.x -= nx * pushMag * 0.25;
      challenger.velocity.z -= nz * pushMag * 0.25;
    } else {
      challenger.velocity.x -= nx * pushMag * 0.9;
      challenger.velocity.z -= nz * pushMag * 0.9;
      challenger.balance = Math.max(0.2, challenger.balance - 0.35);
    }

    const targetStumbles = challengerWins && (margin > 0.12 || target.balance < 0.42);
    const challengerStumbles = !challengerWins && margin < -0.18;

    movement.setActionLock(challenger.id, challengerStumbles ? 'stumble' : 'shoulderChallenge', challengerStumbles ? 0.48 : 0.24);
    if (targetStumbles) {
      movement.setActionLock(target.id, 'stumble', 0.52);
    }

    const outcome: DuelOutcome = {
      kind: 'shoulder_challenge',
      initiatorId: challenger.id,
      targetId: target.id,
      winnerId: challengerWins ? challenger.id : target.id,
      wonBallCleanly: challengerWins,
      isFoul: false,
      foulSeverity: 'none',
      targetReaction: targetStumbles ? 'stumble' : 'none',
      initiatorReaction: challengerStumbles ? 'stumble' : 'none',
    };
    this.bus?.emit('gameplay:duel', outcome);
    return outcome;
  }

  /**
   * Resolves a standing tackle attempt against the ball carrier.
   * Clean ball-first contact knocks the ball away without a foul; clipping the player
   * while out of ball reach triggers a foul and stumble.
   */
  public resolveStandingTackle(
    tackler: PlayerKinematicState,
    target: PlayerKinematicState,
    ball: BallPhysicsEngine,
    movement: PlayerMovementController,
    dribble: DribbleController
  ): DuelOutcome {
    const defNorm = THREE.MathUtils.clamp(tackler.spec.attributes.defending / 99, 0.3, 1.0);
    const reachM = THREE.MathUtils.lerp(1.15, 1.55, defNorm);

    const distToBall = Math.hypot(ball.position.x - tackler.position.x, ball.position.z - tackler.position.z);
    const distToTarget = Math.hypot(target.position.x - tackler.position.x, target.position.z - tackler.position.z);

    // Shielding puts the carrier's body between tackler and ball
    const shieldedPenalty = target.isShielding ? 0.38 : 0;
    const hitsBallFirst = distToBall <= reachM && distToBall + shieldedPenalty <= distToTarget + 0.18;

    movement.setActionLock(tackler.id, 'tacklingStanding', 0.38);

    if (hitsBallFirst) {
      _dir.set(Math.sin(tackler.facingYawRad), 0.18, Math.cos(tackler.facingYawRad)).normalize();
      _impulse.copy(_dir).multiplyScalar(BALL_MASS_KG * 8.5);
      ball.applyImpulse(_impulse);
      dribble.clearPossession(0.45, target.id);
      target.hasPossession = false;
      target.balance = Math.max(0.3, target.balance - 0.3);
      movement.setActionLock(target.id, 'stumble', 0.42);

      const outcome: DuelOutcome = {
        kind: 'standing_tackle',
        initiatorId: tackler.id,
        targetId: target.id,
        winnerId: tackler.id,
        wonBallCleanly: true,
        isFoul: false,
        foulSeverity: 'none',
        targetReaction: 'stumble',
        initiatorReaction: 'none',
      };
      this.bus?.emit('gameplay:duel', outcome);
      return outcome;
    }

    // Missed ball: check if tackler clipped the carrier's legs
    const clippedCarrier = distToTarget <= reachM * 0.92;
    if (clippedCarrier) {
      movement.setActionLock(target.id, 'stumble', 0.58);
      target.balance = 0.22;
    }

    const outcome: DuelOutcome = {
      kind: 'standing_tackle',
      initiatorId: tackler.id,
      targetId: target.id,
      winnerId: target.id,
      wonBallCleanly: false,
      isFoul: clippedCarrier,
      foulSeverity: clippedCarrier ? 'free_kick' : 'none',
      targetReaction: clippedCarrier ? 'stumble' : 'none',
      initiatorReaction: 'none',
    };
    this.bus?.emit('gameplay:duel', outcome);
    if (outcome.isFoul) {
      this.bus?.emit('gameplay:foul', {
        offenderId: tackler.id,
        victimId: target.id,
        severity: outcome.foulSeverity,
        position: { x: target.position.x, y: 0, z: target.position.z },
      });
    }
    return outcome;
  }

  /**
   * Resolves a committed high-speed sliding tackle with ball-first vs. from-behind foul detection.
   */
  public resolveSlidingTackle(
    tackler: PlayerKinematicState,
    target: PlayerKinematicState,
    ball: BallPhysicsEngine,
    movement: PlayerMovementController,
    dribble: DribbleController
  ): DuelOutcome {
    const defNorm = THREE.MathUtils.clamp(tackler.spec.attributes.defending / 99, 0.3, 1.0);
    const slideReachM = THREE.MathUtils.lerp(1.75, 2.25, defNorm);

    const slideDirX = Math.sin(tackler.facingYawRad);
    const slideDirZ = Math.cos(tackler.facingYawRad);
    const slideSpeed = Math.max(6.8, Math.hypot(tackler.velocity.x, tackler.velocity.z) * 1.15);
    movement.setActionLock(
      tackler.id,
      'tacklingSlide',
      0.72,
      new THREE.Vector3(slideDirX * slideSpeed, 0, slideDirZ * slideSpeed)
    );

    const distToBall = Math.hypot(ball.position.x - tackler.position.x, ball.position.z - tackler.position.z);
    const distToTarget = Math.hypot(target.position.x - tackler.position.x, target.position.z - tackler.position.z);

    // Check if tackler is approaching directly from behind target's facing direction
    const toTargetX = (target.position.x - tackler.position.x) / Math.max(0.01, distToTarget);
    const toTargetZ = (target.position.z - tackler.position.z) / Math.max(0.01, distToTarget);
    const targetFwdX = Math.sin(target.facingYawRad);
    const targetFwdZ = Math.cos(target.facingYawRad);
    const fromBehindDot = toTargetX * targetFwdX + toTargetZ * targetFwdZ;
    const isFromBehind = fromBehindDot > 0.65;

    const wonBallCleanly = distToBall <= slideReachM && distToBall <= distToTarget + 0.25 && !isFromBehind;

    if (wonBallCleanly) {
      _dir.set(slideDirX, 0.22, slideDirZ).normalize();
      _impulse.copy(_dir).multiplyScalar(BALL_MASS_KG * 12.5);
      ball.applyImpulse(_impulse);
      dribble.clearPossession(0.55, target.id);
      target.hasPossession = false;

      const knockedDown = distToTarget <= slideReachM * 0.85;
      if (knockedDown) {
        movement.setActionLock(target.id, 'fall', 0.78);
      }

      const outcome: DuelOutcome = {
        kind: 'sliding_tackle',
        initiatorId: tackler.id,
        targetId: target.id,
        winnerId: tackler.id,
        wonBallCleanly: true,
        isFoul: false,
        foulSeverity: 'none',
        targetReaction: knockedDown ? 'fall' : 'none',
        initiatorReaction: 'none',
      };
      this.bus?.emit('gameplay:duel', outcome);
      return outcome;
    }

    const hitTarget = distToTarget <= slideReachM * 0.95;
    if (hitTarget) {
      movement.setActionLock(target.id, 'fall', 0.85);
      dribble.clearPossession(0.65, target.id);
    }

    const severity: DuelOutcome['foulSeverity'] = !hitTarget
      ? 'none'
      : isFromBehind
        ? 'yellow_card'
        : 'free_kick';

    const outcome: DuelOutcome = {
      kind: 'sliding_tackle',
      initiatorId: tackler.id,
      targetId: target.id,
      winnerId: target.id,
      wonBallCleanly: false,
      isFoul: hitTarget,
      foulSeverity: severity,
      targetReaction: hitTarget ? 'fall' : 'none',
      initiatorReaction: 'none',
    };
    this.bus?.emit('gameplay:duel', outcome);
    if (outcome.isFoul) {
      this.bus?.emit('gameplay:foul', {
        offenderId: tackler.id,
        victimId: target.id,
        severity: outcome.foulSeverity,
        position: { x: target.position.x, y: 0, z: target.position.z },
      });
    }
    return outcome;
  }
}
