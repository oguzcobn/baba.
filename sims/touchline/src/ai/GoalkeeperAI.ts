import * as THREE from 'three';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { BALL_RADIUS_M, GRAVITY_MPS2 } from '../physics/PhysicsConstants';
import { PlayerKinematicState } from '../gameplay/GameplayTypes';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { AIDecisionOutput, DifficultyProfile } from './AITypes';
import { evaluatePassingLanes } from './PassingLaneEvaluator';

export interface GKInterceptPrediction {
  willReachGoalPlane: boolean;
  isOnTarget: boolean;
  timeToPlaneSec: number;
  interceptPoint: THREE.Vector3;
  ballSpeedAtPlaneMps: number;
}

export interface GKSaveEvent {
  gkId: string;
  teamId: 'home' | 'away';
  saveType: 'catch' | 'parry';
  ballSpeedMps: number;
  interceptPoint: THREE.Vector3;
}

/**
 * Predicts where a moving ball will cross a target X-plane (the goalkeeper's line),
 * accounting for gravity, linear drag damping, and lateral Magnus spin curvature.
 */
export function predictBallPlaneIntercept(
  ballPos: THREE.Vector3,
  ballVel: THREE.Vector3,
  ballAngVel: THREE.Vector3,
  planeX: number,
  goalWidth: number,
  goalHeight: number
): GKInterceptPrediction {
  const dx = planeX - ballPos.x;
  // Must be moving toward the plane
  if (Math.abs(ballVel.x) < 1.8 || Math.sign(dx) !== Math.sign(ballVel.x)) {
    return {
      willReachGoalPlane: false,
      isOnTarget: false,
      timeToPlaneSec: Infinity,
      interceptPoint: new THREE.Vector3(planeX, BALL_RADIUS_M, 0),
      ballSpeedAtPlaneMps: 0,
    };
  }

  const maxHorizon = 1.65;
  const stepDt = 0.02;
  let px = ballPos.x;
  let py = ballPos.y;
  let pz = ballPos.z;
  let vx = ballVel.x;
  let vy = ballVel.y;
  let vz = ballVel.z;
  const wx = ballAngVel.x;
  const wy = ballAngVel.y;
  const wz = ballAngVel.z;

  const startSign = Math.sign(planeX - px);
  let t = 0;

  while (t < maxHorizon) {
    const speed = Math.hypot(vx, vy, vz);
    // Approximate quadratic drag + Magnus lateral bend
    const dragFactor = 0.016 * speed;
    const magnusScale = 0.0085;
    const mx = (wy * vz - wz * vy) * magnusScale;
    const my = (wz * vx - wx * vz) * magnusScale;
    const mz = (wx * vy - wy * vx) * magnusScale;

    vx += (-dragFactor * vx + mx) * stepDt;
    vy += (-GRAVITY_MPS2 - dragFactor * vy + my) * stepDt;
    vz += (-dragFactor * vz + mz) * stepDt;

    const prevX = px;
    const prevY = py;
    const prevZ = pz;
    px += vx * stepDt;
    py += vy * stepDt;
    pz += vz * stepDt;
    if (py < BALL_RADIUS_M) {
      py = BALL_RADIUS_M;
      vy = Math.abs(vy) * 0.58;
    }
    t += stepDt;

    if (Math.sign(planeX - px) !== startSign || Math.abs(planeX - px) < 0.02) {
      const span = px - prevX;
      const frac = Math.abs(span) > 1e-5 ? THREE.MathUtils.clamp((planeX - prevX) / span, 0, 1) : 1;
      const ix = planeX;
      const iy = THREE.MathUtils.lerp(prevY, py, frac);
      const iz = THREE.MathUtils.lerp(prevZ, pz, frac);
      const halfW = goalWidth * 0.5 + 0.35;
      const onTarget = Math.abs(iz) <= halfW && iy <= goalHeight + 0.35;
      return {
        willReachGoalPlane: true,
        isOnTarget: onTarget,
        timeToPlaneSec: t - stepDt * (1 - frac),
        interceptPoint: new THREE.Vector3(ix, iy, iz),
        ballSpeedAtPlaneMps: Math.hypot(vx, vy, vz),
      };
    }
  }

  return {
    willReachGoalPlane: false,
    isOnTarget: false,
    timeToPlaneSec: Infinity,
    interceptPoint: new THREE.Vector3(planeX, BALL_RADIUS_M, 0),
    ballSpeedAtPlaneMps: 0,
  };
}

/**
 * Intelligent Goalkeeper AI with:
 * - Angle-bisecting positioning along the goal-to-ball threat vector
 * - Realistic human reaction delay (160 ms – 240 ms) before committing to dives
 * - Trajectory intercept prediction (gravity + Magnus spin)
 * - Dive, catch vs. wide parry selection based on reach, height, and shot speed
 * - Smart ball distribution to open teammates after a catch
 */
export class GoalkeeperAI {
  public readonly teamId: 'home' | 'away';
  private readonly dims: PitchDimensions;
  private reactionTimerSec = 0;
  private trackingThreat = false;
  private diveCooldownSec = 0;
  private holdingBallTimerSec = 0;
  private isHoldingBall = false;
  private lastInterceptPoint: THREE.Vector3 | null = null;
  public attackDirOverride: 1 | -1 | null = null;

  constructor(teamId: 'home' | 'away', dims: PitchDimensions) {
    this.teamId = teamId;
    this.dims = dims;
  }

  public getLastInterceptPoint(): THREE.Vector3 | null {
    return this.lastInterceptPoint;
  }

  public reset(): void {
    this.reactionTimerSec = 0;
    this.trackingThreat = false;
    this.diveCooldownSec = 0;
    this.holdingBallTimerSec = 0;
    this.isHoldingBall = false;
    this.lastInterceptPoint = null;
  }

  public update(
    gk: PlayerKinematicState,
    ball: BallPhysicsEngine,
    allPlayers: readonly PlayerKinematicState[],
    profile: DifficultyProfile,
    dt: number,
    onSave?: (ev: GKSaveEvent) => void
  ): AIDecisionOutput {
    if (this.diveCooldownSec > 0) this.diveCooldownSec = Math.max(0, this.diveCooldownSec - dt);

    const outDir: 1 | -1 = this.attackDirOverride ?? (this.teamId === 'home' ? 1 : -1);
    const ownGoalX = -outDir * this.dims.playLength * 0.5;

    // 1. If holding ball after a catch, hold briefly then distribute cleanly to an open teammate
    if (this.isHoldingBall) {
      this.holdingBallTimerSec -= dt;
      // Keep ball cradled in front of goalkeeper hands while scanning
      const holdX = gk.position.x + outDir * 0.45;
      ball.position.set(holdX, 1.05, gk.position.z);
      ball.velocity.set(0, 0, 0);
      ball.angularVelocity.set(0, 0, 0);

      if (this.holdingBallTimerSec <= 0) {
        this.isHoldingBall = false;
        const lanes = evaluatePassingLanes(gk, allPlayers, this.dims, profile, outDir);
        const best = lanes[0];
        const aimDir = best
          ? new THREE.Vector3(best.aimPoint.x - gk.position.x, 0, best.aimPoint.z - gk.position.z).normalize()
          : new THREE.Vector3(outDir, 0, (gk.position.z >= 0 ? -0.25 : 0.25)).normalize();
        const isLong = best ? best.distanceM > 14 : true;
        ball.position.set(holdX, 0.35, gk.position.z);

        return {
          movement: { moveX: 0, moveZ: 0, lookAtX: aimDir.x, lookAtZ: aimDir.z },
          gkAction: 'gkDistribute',
          kick: {
            profile: isLong ? 'lofted_pass' : 'ground_pass',
            aimDirection: aimDir,
            power: isLong ? 0.68 : 0.56,
            curl: 0,
            immediate: true,
          },
        };
      }

      return {
        movement: { moveX: 0, moveZ: 0, lookAtX: outDir, lookAtZ: 0 },
      };
    }

    // 2. Predict incoming shot trajectory across the goalkeeper's line
    const gkLineX = ownGoalX + outDir * 1.4;
    const prediction = predictBallPlaneIntercept(
      ball.position,
      ball.velocity,
      ball.angularVelocity,
      gkLineX,
      this.dims.goalWidth,
      this.dims.goalHeight
    );

    const ballHeadingToGoal =
      prediction.willReachGoalPlane &&
      prediction.isOnTarget &&
      prediction.ballSpeedAtPlaneMps > 4.2 &&
      prediction.timeToPlaneSec < 1.35;

    if (ballHeadingToGoal) {
      this.lastInterceptPoint = prediction.interceptPoint.clone();
      if (!this.trackingThreat) {
        this.trackingThreat = true;
        // Scale human reaction time slightly by player's goalkeeping attribute (160–240 ms base)
        const gkAttrNorm = THREE.MathUtils.clamp(gk.spec.attributes.goalkeeping / 99, 0.5, 1.0);
        this.reactionTimerSec = profile.gkReactionDelaySec * (1.12 - 0.18 * gkAttrNorm);
      } else {
        this.reactionTimerSec = Math.max(0, this.reactionTimerSec - dt);
      }

      // Once reaction delay elapses, attempt dive/catch/parry when ball approaches GK reach zone
      const distToBall = Math.hypot(
        ball.position.x - gk.position.x,
        ball.position.z - gk.position.z
      );

      if (this.reactionTimerSec <= 0 && this.diveCooldownSec <= 0) {
        const lateralDelta = prediction.interceptPoint.z - gk.position.z;
        const absLateral = Math.abs(lateralDelta);
        const gkSkill = THREE.MathUtils.clamp(gk.spec.attributes.goalkeeping / 99, 0.5, 1.0);
        const agilityNorm = THREE.MathUtils.clamp(gk.spec.attributes.agility / 99, 0.5, 1.0);
        // Realistic horizontal dive reach (~1.95 m to 2.75 m)
        const maxReach = 1.65 + (gk.spec.appearance.heightMeters - 1.75) * 1.2 + (gkSkill * 0.55 + agilityNorm * 0.35);

        // Execute physical save when ball enters the goalkeeper's immediate contact envelope
        const inSaveWindow =
          Math.abs(ball.position.x - gk.position.x) < 1.35 &&
          Math.abs(ball.position.z - gk.position.z) <= maxReach &&
          ball.position.y <= this.dims.goalHeight + 0.15;

        if (inSaveWindow) {
          this.diveCooldownSec = 0.72;
          this.trackingThreat = false;

          const diveSide: 'gkDiveLeft' | 'gkDiveRight' | 'gkCatch' =
            absLateral < 0.65
              ? 'gkCatch'
              : lateralDelta * outDir > 0
                ? 'gkDiveRight'
                : 'gkDiveLeft';

          // Catch slower central shots; parry fierce or full-stretch corner shots wide away from danger
          const canCatch =
            absLateral < 1.05 &&
            prediction.ballSpeedAtPlaneMps < 19.5 &&
            ball.position.y < 1.75;

          if (canCatch) {
            this.isHoldingBall = true;
            this.holdingBallTimerSec = 0.65;
            ball.velocity.set(0, 0, 0);
            ball.angularVelocity.set(0, 0, 0);
            onSave?.({
              gkId: gk.id,
              teamId: this.teamId,
              saveType: 'catch',
              ballSpeedMps: prediction.ballSpeedAtPlaneMps,
              interceptPoint: ball.position.clone(),
            });
            return {
              movement: { moveX: 0, moveZ: 0, lookAtX: outDir, lookAtZ: 0 },
              gkAction: 'gkCatch',
            };
          } else {
            // Deflect/parry ball away from goal mouth toward wide flank
            const parrySide = lateralDelta >= 0 ? 1 : -1;
            const parrySpeed = THREE.MathUtils.clamp(prediction.ballSpeedAtPlaneMps * 0.42, 6.5, 13.5);
            ball.velocity.set(
              outDir * parrySpeed * 0.68,
              THREE.MathUtils.clamp(2.2 + ball.position.y * 0.7, 1.8, 4.6),
              parrySide * parrySpeed * 0.78
            );
            ball.angularVelocity.set(0, parrySide * 10, -outDir * 6);
            onSave?.({
              gkId: gk.id,
              teamId: this.teamId,
              saveType: 'parry',
              ballSpeedMps: prediction.ballSpeedAtPlaneMps,
              interceptPoint: ball.position.clone(),
            });
            return {
              movement: {
                moveX: 0,
                moveZ: Math.sign(lateralDelta) * 0.85,
                sprint: true,
                lookAtX: outDir,
                lookAtZ: 0,
              },
              gkAction: diveSide,
            };
          }
        }

        // Move laterally at full agility toward predicted intercept point while waiting for arrival
        if (distToBall < 18 && absLateral > 0.15) {
          const moveZ = THREE.MathUtils.clamp(lateralDelta * 1.35, -1, 1);
          const moveX = THREE.MathUtils.clamp((prediction.interceptPoint.x - gk.position.x) * 0.8, -0.5, 0.5);
          return {
            movement: {
              moveX,
              moveZ,
              sprint: absLateral > 1.1,
              lookAtX: ball.position.x - gk.position.x,
              lookAtZ: ball.position.z - gk.position.z,
            },
          };
        }
      }
    } else {
      this.trackingThreat = false;
      this.lastInterceptPoint = null;
    }

    // 3. Angle-bisecting base positioning along goal-center -> ball vector
    const toBallX = ball.position.x - ownGoalX;
    const toBallZ = ball.position.z;
    const ballDist = Math.max(0.5, Math.hypot(toBallX, toBallZ));

    // Step off line further when ball is closer, stay tight inside penalty box
    const stepOutDist = THREE.MathUtils.clamp(1.25 + (1 - Math.min(ballDist / 26, 1)) * 2.55, 1.25, 3.8);
    const targetX = ownGoalX + outDir * stepOutDist;
    const maxZ = this.dims.goalWidth * 0.5 - 0.35;
    const targetZ = THREE.MathUtils.clamp((toBallZ / ballDist) * stepOutDist * 1.15, -maxZ, maxZ);

    const errX = targetX - gk.position.x;
    const errZ = targetZ - gk.position.z;
    const errDist = Math.hypot(errX, errZ);

    if (errDist < 0.22) {
      return {
        movement: {
          moveX: 0,
          moveZ: 0,
          lookAtX: ball.position.x - gk.position.x,
          lookAtZ: ball.position.z - gk.position.z,
        },
      };
    }

    const scale = THREE.MathUtils.clamp(errDist / 1.4, 0.25, 1.0);
    return {
      movement: {
        moveX: (errX / errDist) * scale,
        moveZ: (errZ / errDist) * scale,
        sprint: errDist > 2.2,
        lookAtX: ball.position.x - gk.position.x,
        lookAtZ: ball.position.z - gk.position.z,
      },
    };
  }
}
