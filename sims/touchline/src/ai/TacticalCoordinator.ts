import * as THREE from 'three';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { PlayerKinematicState } from '../gameplay/GameplayTypes';
import { PitchDimensions } from '../rendering/PitchMaterial';
import {
  AIDecisionOutput,
  AIDifficulty,
  DifficultyProfile,
  FormationId,
  PlayerTacticalAssignment,
  PossessionPhase,
  TeamTacticalSnapshot,
} from './AITypes';
import { getDifficultyProfile } from './DifficultyProfiles';
import { computeFormationAnchors } from './FormationAnchorMap';
import {
  evaluatePassingLanes,
  evaluateShotOpportunity,
  pointToSegmentDistXZ,
} from './PassingLaneEvaluator';

/**
 * Team-level tactical AI coordinator:
 * - Runs staggered tactical evaluation at `profile.scanHz` (default 10 Hz on Pro)
 * - Runs lightweight 60 Hz steering execution (< 0.8 ms/frame total budget)
 * - Strictly caps simultaneous pressers to `profile.maxPressers` (1–2), preventing swarm-chasing
 * - Assigns remaining defenders to marking, defensive-line cover, and passing-lane interception
 * - Coordinates off-ball triangular support, diagonal through-runs, and spacing discipline
 */
export class TacticalCoordinator {
  public readonly teamId: 'home' | 'away';
  public formation: FormationId;
  public difficulty: AIDifficulty;
  public attackDirOverride: 1 | -1 | null = null;

  private readonly dims: PitchDimensions;
  private phase: PossessionPhase = 'loose_ball';
  private prevPossessionTeam: 'home' | 'away' | null = null;
  private transitionTimerSec = 0;
  private tacticalScanTimerSec = 0;
  private decisionCooldownByPlayer = new Map<string, number>();

  private assignments = new Map<string, PlayerTacticalAssignment>();
  private presserIds: string[] = [];

  constructor(
    teamId: 'home' | 'away',
    dims: PitchDimensions,
    formation: FormationId = '5v5_1-2-1',
    difficulty: AIDifficulty = 'Pro'
  ) {
    this.teamId = teamId;
    this.dims = dims;
    this.formation = formation;
    this.difficulty = difficulty;
  }

  public getProfile(): DifficultyProfile {
    return getDifficultyProfile(this.difficulty);
  }

  public getSnapshot(): TeamTacticalSnapshot {
    return {
      teamId: this.teamId,
      formation: this.formation,
      phase: this.phase,
      presserIds: [...this.presserIds],
      assignments: this.assignments,
    };
  }

  public reset(): void {
    this.phase = 'loose_ball';
    this.prevPossessionTeam = null;
    this.transitionTimerSec = 0;
    this.tacticalScanTimerSec = 0;
    this.decisionCooldownByPlayer.clear();
    this.assignments.clear();
    this.presserIds = [];
  }

  /**
   * Advances tactical state (10 Hz staggered scan) and produces 60 Hz steering,
   * kick, and tackle commands for every outfield player on this team.
   */
  public step(
    allPlayers: readonly PlayerKinematicState[],
    ball: BallPhysicsEngine,
    carrierId: string | null,
    dt: number
  ): Map<string, AIDecisionOutput> {
    const profile = this.getProfile();
    const teamPlayers = allPlayers.filter((p) => p.spec.teamId === this.teamId);
    const opponents = allPlayers.filter((p) => p.spec.teamId !== this.teamId);

    // Decrement per-player kick/tackle decision cooldowns
    for (const [id, cd] of this.decisionCooldownByPlayer.entries()) {
      const next = cd - dt;
      if (next <= 0) this.decisionCooldownByPlayer.delete(id);
      else this.decisionCooldownByPlayer.set(id, next);
    }

    // Update possession phase & counterattack/defensive transition timers
    const carrier = carrierId ? allPlayers.find((p) => p.id === carrierId) ?? null : null;
    const currPossessionTeam = carrier ? carrier.spec.teamId : null;
    if (currPossessionTeam && currPossessionTeam !== this.prevPossessionTeam) {
      this.transitionTimerSec = 2.6;
      this.prevPossessionTeam = currPossessionTeam;
    } else if (this.transitionTimerSec > 0) {
      this.transitionTimerSec = Math.max(0, this.transitionTimerSec - dt);
    }

    if (currPossessionTeam === this.teamId) {
      this.phase = this.transitionTimerSec > 0 ? 'transition_attack' : 'attack';
    } else if (currPossessionTeam !== null) {
      this.phase = this.transitionTimerSec > 0 ? 'transition_defend' : 'defend';
    } else {
      this.phase = 'loose_ball';
    }

    // Staggered tactical evaluation at profile.scanHz (e.g. 10 Hz on Pro)
    this.tacticalScanTimerSec -= dt;
    if (this.tacticalScanTimerSec <= 0 || this.assignments.size === 0) {
      this.tacticalScanTimerSec = 1 / profile.scanHz;
      this.recomputeTacticalAssignments(teamPlayers, opponents, allPlayers, ball, carrier, profile);
    }

    // 60 Hz lightweight steering & action execution for outfield players
    const decisions = new Map<string, AIDecisionOutput>();
    for (const player of teamPlayers) {
      if (player.spec.role === 'GK') continue;
      const assignment = this.assignments.get(player.id);
      if (!assignment) continue;

      if (carrier && carrier.id === player.id) {
        decisions.set(
          player.id,
          this.decideOnBallAction(player, allPlayers, opponents, ball, assignment, profile)
        );
      } else {
        decisions.set(
          player.id,
          this.decideOffBallSteering(player, teamPlayers, opponents, ball, carrier, assignment, profile)
        );
      }
    }

    return decisions;
  }

  private recomputeTacticalAssignments(
    teamPlayers: readonly PlayerKinematicState[],
    opponents: readonly PlayerKinematicState[],
    allPlayers: readonly PlayerKinematicState[],
    ball: BallPhysicsEngine,
    carrier: PlayerKinematicState | null,
    profile: DifficultyProfile
  ): void {
    const attackDir: 1 | -1 = this.attackDirOverride ?? (this.teamId === 'home' ? 1 : -1);
    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;

    const anchors = computeFormationAnchors(
      teamPlayers,
      this.teamId,
      this.formation,
      this.phase,
      ball.position,
      this.dims,
      attackDir
    );

    const outfield = teamPlayers.filter((p) => p.spec.role !== 'GK');
    this.presserIds = [];

    // Predict where the ball will be shortly for smart interception/pressing
    const leadSec = 0.25 * profile.interceptionLeadFactor;
    const predBallX = THREE.MathUtils.clamp(ball.position.x + ball.velocity.x * leadSec, -halfL + 1, halfL - 1);
    const predBallZ = THREE.MathUtils.clamp(ball.position.z + ball.velocity.z * leadSec, -halfW + 1, halfW - 1);

    if (carrier && carrier.spec.teamId === this.teamId) {
      // === ATTACKING / IN-POSSESSION ASSIGNMENTS ===
      const lanes = evaluatePassingLanes(carrier, allPlayers, this.dims, profile, attackDir);
      const bestLane = lanes[0] ?? null;

      // Pick at most one forward/midfielder to make a diagonal through-run into space
      let throughRunnerId: string | null = null;
      let bestRunnerScore = -Infinity;
      for (const mate of outfield) {
        if (mate.id === carrier.id || mate.spec.role === 'DEF') continue;
        const ahead = (mate.position.x - carrier.position.x) * attackDir;
        const score = ahead * 0.6 + (mate.spec.role === 'FWD' ? 4.5 : 1.5);
        if (score > bestRunnerScore) {
          bestRunnerScore = score;
          throughRunnerId = mate.id;
        }
      }

      for (const player of outfield) {
        const anchor = anchors.get(player.id) ?? player.position.clone();
        if (player.id === carrier.id) {
          this.assignments.set(player.id, {
            playerId: player.id,
            teamId: this.teamId,
            role: player.spec.role,
            task: 'carry',
            anchorPos: anchor,
            targetPos: new THREE.Vector3(halfL * attackDir * 0.85, 0, player.position.z * 0.5),
            markTargetId: null,
            passOption: bestLane,
            gkInterceptPoint: null,
          });
          continue;
        }

        if (player.id === throughRunnerId && profile.throughRunRecognition >= 0.45) {
          // Diagonal run into open channel ahead of carrier
          const runX = THREE.MathUtils.clamp(
            carrier.position.x + attackDir * (8.5 + 3.5 * profile.throughRunRecognition),
            -halfL + 3.5,
            halfL - 2.6
          );
          const channelSign = carrier.position.z >= 0 ? -1 : 1;
          const runZ = THREE.MathUtils.clamp(
            anchor.z * 0.55 + channelSign * (halfW * 0.36),
            -halfW + 2.2,
            halfW - 2.2
          );
          this.assignments.set(player.id, {
            playerId: player.id,
            teamId: this.teamId,
            role: player.spec.role,
            task: 'through_run',
            anchorPos: anchor,
            targetPos: new THREE.Vector3(runX, 0, runZ),
            markTargetId: null,
            passOption: null,
            gkInterceptPoint: null,
          });
        } else {
          // Triangular support: hold formation width & offer an open passing angle
          const supportTarget = anchor.clone();
          // Ensure clean lateral separation from carrier
          const distToCarrier = Math.hypot(
            supportTarget.x - carrier.position.x,
            supportTarget.z - carrier.position.z
          );
          if (distToCarrier < 6.5) {
            const awayZ = supportTarget.z >= carrier.position.z ? 1 : -1;
            supportTarget.z = THREE.MathUtils.clamp(
              carrier.position.z + awayZ * 7.2,
              -halfW + 2.0,
              halfW - 2.0
            );
          }
          this.assignments.set(player.id, {
            playerId: player.id,
            teamId: this.teamId,
            role: player.spec.role,
            task: 'support',
            anchorPos: anchor,
            targetPos: supportTarget,
            markTargetId: null,
            passOption: null,
            gkInterceptPoint: null,
          });
        }
      }
      return;
    }

    // === DEFENDING OR LOOSE-BALL ASSIGNMENTS (STRICT ANTI-SWARMING) ===
    // Rank outfield players by distance to predicted ball, preferring MID/FWD to press first
    // so DEF preserves the defensive line unless the ball is deep in the defensive third.
    const ballInDefensiveThird = ball.position.x * attackDir < -halfL * 0.25;
    const pressCandidates = outfield
      .map((p) => {
        const d = Math.hypot(p.position.x - predBallX, p.position.z - predBallZ);
        const rolePenalty = p.spec.role === 'DEF' && !ballInDefensiveThird ? 4.2 : 0;
        return { player: p, score: d + rolePenalty };
      })
      .sort((a, b) => a.score - b.score);

    // Strictly cap pressers to 1 on loose ball or Amateur/SemiPro, and at most 2 on Pro/WorldClass
    const maxPressers = !carrier ? 1 : profile.maxPressers;
    const presserSet = new Set<string>();
    for (let i = 0; i < Math.min(maxPressers, pressCandidates.length); i++) {
      // Second presser only engages if within 9 m of carrier (prevents cross-pitch chasing)
      if (i === 1 && pressCandidates[i]!.score > 9.0) break;
      presserSet.add(pressCandidates[i]!.player.id);
      this.presserIds.push(pressCandidates[i]!.player.id);
    }

    // Dangerous unmarked opposing outfield runners (excluding carrier & GK)
    const oppRunners = opponents
      .filter((o) => o.spec.role !== 'GK' && (!carrier || o.id !== carrier.id))
      .sort((a, b) => a.position.x * attackDir - b.position.x * attackDir); // closest to our goal first

    const markedOpponents = new Set<string>();

    for (const player of outfield) {
      const anchor = anchors.get(player.id) ?? player.position.clone();

      if (presserSet.has(player.id)) {
        // Primary presser closes down ball/carrier; secondary presser cuts inside passing lane
        const isSecondary = this.presserIds[1] === player.id;
        const targetPos = isSecondary
          ? new THREE.Vector3(
              predBallX - attackDir * 2.2,
              0,
              THREE.MathUtils.clamp(predBallZ * 0.72, -halfW + 2, halfW - 2)
            )
          : new THREE.Vector3(predBallX, 0, predBallZ);

        this.assignments.set(player.id, {
          playerId: player.id,
          teamId: this.teamId,
          role: player.spec.role,
          task: 'press',
          anchorPos: anchor,
          targetPos,
          markTargetId: carrier ? carrier.id : null,
          passOption: null,
          gkInterceptPoint: null,
        });
        continue;
      }

      // Defenders hold central cover line; midfielders mark runners or block passing lanes
      if (player.spec.role === 'DEF') {
        const ownGoalX = -halfL * attackDir;
        const coverX = THREE.MathUtils.lerp(ownGoalX + attackDir * 5.2, predBallX, 0.32);
        const coverZ = THREE.MathUtils.clamp(predBallZ * 0.42 + anchor.z * 0.35, -halfW + 3.0, halfW - 3.0);
        this.assignments.set(player.id, {
          playerId: player.id,
          teamId: this.teamId,
          role: player.spec.role,
          task: 'cover_line',
          anchorPos: anchor,
          targetPos: new THREE.Vector3(coverX, 0, coverZ),
          markTargetId: null,
          passOption: null,
          gkInterceptPoint: null,
        });
        continue;
      }

      // Find nearest dangerous unmarked opponent near this player's zone
      let bestOpp: PlayerKinematicState | null = null;
      let bestOppDist = Infinity;
      for (const opp of oppRunners) {
        if (markedOpponents.has(opp.id)) continue;
        const d = Math.hypot(opp.position.x - anchor.x, opp.position.z - anchor.z);
        if (d < 12.5 && d < bestOppDist) {
          bestOppDist = d;
          bestOpp = opp;
        }
      }

      if (bestOpp) {
        markedOpponents.add(bestOpp.id);
        // Position goal-side of opponent (and slightly inside passing lane from carrier)
        const goalSideOffset = -attackDir * (1.8 - 0.65 * profile.markingTightness);
        const markPos = new THREE.Vector3(
          THREE.MathUtils.clamp(bestOpp.position.x + goalSideOffset, -halfL + 2.5, halfL - 2.5),
          0,
          THREE.MathUtils.clamp(bestOpp.position.z * 0.85, -halfW + 2.0, halfW - 2.0)
        );
        // Blend slightly toward carrier->opponent passing lane for interceptions
        if (carrier && profile.interceptionLeadFactor > 0.65) {
          markPos.lerp(carrier.position, 0.16 * profile.interceptionLeadFactor);
        }
        this.assignments.set(player.id, {
          playerId: player.id,
          teamId: this.teamId,
          role: player.spec.role,
          task: carrier ? 'mark' : 'intercept',
          anchorPos: anchor,
          targetPos: markPos,
          markTargetId: bestOpp.id,
          passOption: null,
          gkInterceptPoint: null,
        });
      } else {
        this.assignments.set(player.id, {
          playerId: player.id,
          teamId: this.teamId,
          role: player.spec.role,
          task: 'cover_line',
          anchorPos: anchor,
          targetPos: anchor.clone(),
          markTargetId: null,
          passOption: null,
          gkInterceptPoint: null,
        });
      }
    }
  }

  private decideOnBallAction(
    carrier: PlayerKinematicState,
    allPlayers: readonly PlayerKinematicState[],
    opponents: readonly PlayerKinematicState[],
    _ball: BallPhysicsEngine,
    assignment: PlayerTacticalAssignment,
    profile: DifficultyProfile
  ): AIDecisionOutput {
    const attackDir: 1 | -1 = this.attackDirOverride ?? (this.teamId === 'home' ? 1 : -1);
    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;
    const canKick = (this.decisionCooldownByPlayer.get(carrier.id) ?? 0) <= 0;

    // Measure closest opponent pressure
    let nearestOppDist = Infinity;
    let nearestOpp: PlayerKinematicState | null = null;
    for (const opp of opponents) {
      if (opp.spec.role === 'GK') continue;
      const d = Math.hypot(opp.position.x - carrier.position.x, opp.position.z - carrier.position.z);
      if (d < nearestOppDist) {
        nearestOppDist = d;
        nearestOpp = opp;
      }
    }

    // 1. Evaluate shooting opportunity first when in attacking range
    if (canKick) {
      const shot = evaluateShotOpportunity(carrier, allPlayers, this.dims, attackDir);
      if (shot && shot.score >= profile.shotSelectionThreshold) {
        this.decisionCooldownByPlayer.set(carrier.id, profile.decisionCooldownSec + 0.35);
        return {
          movement: {
            moveX: shot.aimDirection.x,
            moveZ: shot.aimDirection.z,
          },
          kick: {
            profile: shot.profile,
            aimDirection: shot.aimDirection,
            power: shot.power,
            curl: shot.curl,
          },
        };
      }
    }

    // 2. Evaluate passing lanes (pass under pressure or when a high-value progressive lane opens)
    const lanes = evaluatePassingLanes(carrier, allPlayers, this.dims, profile, attackDir);
    const bestLane = lanes[0] ?? null;
    assignment.passOption = bestLane;

    if (canKick && bestLane) {
      const underPressure = nearestOppDist < 3.4;
      const highValuePass = bestLane.score > 0.68 && bestLane.clearance > 0.52 && bestLane.progression > 0.08;
      const safeOutletUnderPressure = underPressure && bestLane.clearance > 0.38;

      if (highValuePass || safeOutletUnderPressure) {
        const aimDir = new THREE.Vector3(
          bestLane.aimPoint.x - carrier.position.x,
          0,
          bestLane.aimPoint.z - carrier.position.z
        ).normalize();
        const power = THREE.MathUtils.clamp(0.32 + bestLane.distanceM / 28, 0.34, 0.82);

        this.decisionCooldownByPlayer.set(carrier.id, profile.decisionCooldownSec);
        return {
          movement: { moveX: aimDir.x, moveZ: aimDir.z },
          kick: {
            profile: bestLane.isThroughBall ? 'through_ball' : 'ground_pass',
            aimDirection: aimDir,
            power,
            curl: 0,
          },
        };
      }
    }

    // 3. Dribble into open space toward goal, angling away from nearest pressing defender
    let steerX = attackDir * 0.92;
    let steerZ = -carrier.position.z * 0.04; // gently drift toward central attacking corridor

    if (nearestOpp && nearestOppDist < 4.5) {
      const awayX = carrier.position.x - nearestOpp.position.x;
      const awayZ = carrier.position.z - nearestOpp.position.z;
      const inv = 1 / Math.max(0.25, nearestOppDist);
      steerX += awayX * inv * 0.45;
      steerZ += awayZ * inv * 0.85;
    }

    // Keep away from touchlines and endlines
    if (Math.abs(carrier.position.z) > halfW - 2.6) {
      steerZ -= Math.sign(carrier.position.z) * 0.9;
    }
    if (carrier.position.x * attackDir > halfL - 3.0) {
      steerX -= attackDir * 0.65;
    }

    const len = Math.max(1e-4, Math.hypot(steerX, steerZ));
    const shouldShield = nearestOppDist < 2.1 && !bestLane;
    const openAhead = nearestOppDist > 4.2 && carrier.stamina > 0.35;

    return {
      movement: {
        moveX: steerX / len,
        moveZ: steerZ / len,
        sprint: openAhead,
        shield: shouldShield,
      },
    };
  }

  private decideOffBallSteering(
    player: PlayerKinematicState,
    teamPlayers: readonly PlayerKinematicState[],
    _opponents: readonly PlayerKinematicState[],
    ball: BallPhysicsEngine,
    carrier: PlayerKinematicState | null,
    assignment: PlayerTacticalAssignment,
    profile: DifficultyProfile
  ): AIDecisionOutput {
    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;

    let targetX = assignment.targetPos.x;
    let targetZ = assignment.targetPos.z;

    // Soft teammate spacing repulsion in open play (preserves >= 6 m average tactical spacing)
    if (assignment.task !== 'press') {
      const minSpacing = 6.2;
      for (const mate of teamPlayers) {
        if (mate.id === player.id || mate.spec.role === 'GK') continue;
        const dx = player.position.x - mate.position.x;
        const dz = player.position.z - mate.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.05 && d < minSpacing) {
          const push = ((minSpacing - d) / minSpacing) * 3.4;
          targetX += (dx / d) * push;
          targetZ += (dz / d) * push;
        }
      }
      targetX = THREE.MathUtils.clamp(targetX, -halfL + 1.8, halfL - 1.8);
      targetZ = THREE.MathUtils.clamp(targetZ, -halfW + 1.5, halfW - 1.5);
    }

    // Check if presser can execute a clean tackle/challenge on opposing carrier
    if (
      assignment.task === 'press' &&
      carrier &&
      carrier.spec.teamId !== this.teamId &&
      (this.decisionCooldownByPlayer.get(player.id) ?? 0) <= 0
    ) {
      const distToCarrier = Math.hypot(
        carrier.position.x - player.position.x,
        carrier.position.z - player.position.z
      );
      if (distToCarrier < 1.45) {
        const tackleKind =
          distToCarrier < 0.95 && player.spec.attributes.strength >= 78
            ? 'shoulder_challenge'
            : 'standing_tackle';
        this.decisionCooldownByPlayer.set(player.id, 0.85);
        return {
          movement: {
            moveX: (carrier.position.x - player.position.x) / Math.max(0.1, distToCarrier),
            moveZ: (carrier.position.z - player.position.z) / Math.max(0.1, distToCarrier),
            sprint: true,
          },
          duel: {
            kind: tackleKind,
            targetId: carrier.id,
          },
        };
      }
    }

    // Opportunistic ball-interception step when ball rolls through player's immediate corridor
    if (!carrier && assignment.task !== 'press') {
      const seg = pointToSegmentDistXZ(
        player.position.x,
        player.position.z,
        ball.position.x,
        ball.position.z,
        ball.position.x + ball.velocity.x * 0.6,
        ball.position.z + ball.velocity.z * 0.6
      );
      if (seg.dist < 2.2 * profile.interceptionLeadFactor && seg.t > 0.1) {
        targetX = ball.position.x + ball.velocity.x * 0.45 * seg.t;
        targetZ = ball.position.z + ball.velocity.z * 0.45 * seg.t;
      }
    }

    const dx = targetX - player.position.x;
    const dz = targetZ - player.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.45) {
      return {
        movement: {
          moveX: 0,
          moveZ: 0,
          lookAtX: ball.position.x - player.position.x,
          lookAtZ: ball.position.z - player.position.z,
        },
        callForPass: assignment.task === 'through_run',
      };
    }

    const throttle = THREE.MathUtils.clamp(dist / 2.4, 0.35, 1.0);
    const shouldSprint =
      (assignment.task === 'press' && dist > 1.8) ||
      (assignment.task === 'through_run' && dist > 2.2) ||
      (this.phase === 'transition_attack' && player.spec.role === 'FWD' && dist > 2.8) ||
      (dist > 6.5 && player.stamina > 0.3);

    return {
      movement: {
        moveX: (dx / dist) * throttle,
        moveZ: (dz / dist) * throttle,
        sprint: shouldSprint,
        lookAtX: dist < 2.2 ? ball.position.x - player.position.x : undefined,
        lookAtZ: dist < 2.2 ? ball.position.z - player.position.z : undefined,
      },
      callForPass: assignment.task === 'through_run',
    };
  }
}
