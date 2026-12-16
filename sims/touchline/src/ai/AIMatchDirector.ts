import * as THREE from 'three';
import { AnimationController } from '../animation/AnimationController';
import { CharacterSpec, RiggedPlayerHandle } from '../characters/CharacterTypes';
import { EventBus, GameEventMap } from '../core/EventBus';
import { ResourceTracker } from '../core/ResourceTracker';
import { DribbleController } from '../gameplay/DribbleController';
import { PlayerKinematicState } from '../gameplay/GameplayTypes';
import { getAnimationForKickProfile, KickTrajectorySolver } from '../gameplay/KickTrajectorySolver';
import { PlayerMovementController } from '../gameplay/PlayerMovementController';
import { TackleDuelResolver } from '../gameplay/TackleDuelResolver';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { BALL_RADIUS_M } from '../physics/PhysicsConstants';
import { PitchDimensions } from '../rendering/PitchMaterial';
import {
  AIDecisionOutput,
  AIDifficulty,
  AIMatchMetrics,
  FormationId,
  TeamTacticalSnapshot,
} from './AITypes';
import { GoalkeeperAI, GKSaveEvent } from './GoalkeeperAI';
import { TacticalCoordinator } from './TacticalCoordinator';
import { TacticalDebugOverlay } from './TacticalDebugOverlay';

const _shadowDummy = new THREE.Object3D();

export interface AIMatchDirectorOptions {
  homeFormation?: FormationId;
  awayFormation?: FormationId;
  homeDifficulty?: AIDifficulty;
  awayDifficulty?: AIDifficulty;
  /** Optional set of player IDs controlled by human input instead of AI. */
  humanControlledIds?: Set<string>;
  /** When true (Phase 09 MatchRulesEngine), disables internal boundary bounce & auto goal reset. */
  externalRulesActive?: boolean;
}

/**
 * Coordinates a complete AI-vs-AI (or human + AI) match simulation combining:
 * - Phase 06 physics/movement/dribbling/kicking/tackling controllers
 * - Phase 07 TacticalCoordinator (home & away) and GoalkeeperAI (home & away)
 * - Optional Phase 04 AnimationController & 3D TacticalDebugOverlay
 *
 * Works identically in headless Vitest soak tests (no WebGL) and live TouchlineEngine scenes.
 */
export class AIMatchDirector {
  public readonly movement: PlayerMovementController;
  public readonly dribble: DribbleController;
  public readonly kickSolver = new KickTrajectorySolver();
  public readonly duelResolver: TackleDuelResolver;
  public readonly homeTactics: TacticalCoordinator;
  public readonly awayTactics: TacticalCoordinator;
  public readonly homeGK: GoalkeeperAI;
  public readonly awayGK: GoalkeeperAI;
  public readonly debugOverlay: TacticalDebugOverlay | null;

  private readonly specs: readonly CharacterSpec[];
  private readonly handles: readonly RiggedPlayerHandle[] | null;
  private readonly animControllers: readonly AnimationController[] | null;
  private readonly ball: BallPhysicsEngine;
  private readonly dims: PitchDimensions;
  private readonly bus: EventBus<GameEventMap> | null;
  private readonly humanControlledIds: Set<string>;
  private readonly externalRulesActive: boolean;
  private sidesSwapped = false;

  private activePassInfo: { passerId: string; teamId: 'home' | 'away'; timerSec: number } | null = null;
  private goalResetTimerSec = 0;
  private spacingSampleAccum = 0;
  private spacingSum = 0;
  private spacingCount = 0;
  private aiTimeSumMs = 0;
  private aiTimeSamples = 0;
  private aiTimeMaxMs = 0;

  private metrics: AIMatchMetrics = {
    elapsedSimSec: 0,
    avgTeammateSpacingM: 0,
    spacingSamples: 0,
    maxSimultaneousPressers: 0,
    passAttempts: 0,
    passCompletions: 0,
    shotsAttempted: 0,
    shotsOnTarget: 0,
    gkSaves: 0,
    gkCatches: 0,
    gkParries: 0,
    goalsHome: 0,
    goalsAway: 0,
    avgAIUpdateMs: 0,
    maxAIUpdateMs: 0,
  };

  constructor(
    specsOrHandles: readonly CharacterSpec[] | readonly RiggedPlayerHandle[],
    ball: BallPhysicsEngine,
    dims: PitchDimensions,
    bus: EventBus<GameEventMap> | null = null,
    options: AIMatchDirectorOptions = {},
    animControllers: readonly AnimationController[] | null = null,
    tracker: ResourceTracker | null = null
  ) {
    const isHandles =
      specsOrHandles.length > 0 && 'root' in (specsOrHandles[0] as RiggedPlayerHandle);
    this.handles = isHandles ? (specsOrHandles as readonly RiggedPlayerHandle[]) : null;
    this.specs = isHandles
      ? (specsOrHandles as readonly RiggedPlayerHandle[]).map((h) => h.spec)
      : (specsOrHandles as readonly CharacterSpec[]);
    this.animControllers = animControllers;
    this.ball = ball;
    this.dims = dims;
    this.bus = bus;
    this.humanControlledIds = options.humanControlledIds ?? new Set<string>();
    this.externalRulesActive = options.externalRulesActive ?? false;

    this.movement = new PlayerMovementController(dims);
    this.dribble = new DribbleController(bus);
    this.duelResolver = new TackleDuelResolver(bus);

    this.homeTactics = new TacticalCoordinator(
      'home',
      dims,
      options.homeFormation ?? '5v5_1-2-1',
      options.homeDifficulty ?? 'Pro'
    );
    this.awayTactics = new TacticalCoordinator(
      'away',
      dims,
      options.awayFormation ?? '5v5_1-2-1',
      options.awayDifficulty ?? 'Pro'
    );
    this.homeGK = new GoalkeeperAI('home', dims);
    this.awayGK = new GoalkeeperAI('away', dims);
    this.debugOverlay = tracker ? new TacticalDebugOverlay(this.specs.length, tracker) : null;

    for (const spec of this.specs) {
      this.movement.registerPlayer(spec);
    }

    if (this.bus && !this.externalRulesActive) {
      this.bus.on('physics:goal', (ev) => {
        if (this.goalResetTimerSec > 0) return;
        if (ev.goalSide === 1) this.metrics.goalsHome += 1;
        else this.metrics.goalsAway += 1;
        this.goalResetTimerSec = 1.1;
      });
    }
  }

  public setDifficulty(home: AIDifficulty, away: AIDifficulty = home): void {
    this.homeTactics.difficulty = home;
    this.awayTactics.difficulty = away;
  }

  public setFormations(home: FormationId, away: FormationId = home): void {
    this.homeTactics.formation = home;
    this.awayTactics.formation = away;
  }

  public setSideSwap(swapped: boolean): void {
    this.sidesSwapped = swapped;
    const homeDir: 1 | -1 = swapped ? -1 : 1;
    const awayDir: 1 | -1 = swapped ? 1 : -1;
    this.homeTactics.attackDirOverride = homeDir;
    this.awayTactics.attackDirOverride = awayDir;
    this.homeGK.attackDirOverride = homeDir;
    this.awayGK.attackDirOverride = awayDir;
  }

  public getAttackDir(teamId: 'home' | 'away'): 1 | -1 {
    if (teamId === 'home') return this.sidesSwapped ? -1 : 1;
    return this.sidesSwapped ? 1 : -1;
  }

  public isSidesSwapped(): boolean {
    return this.sidesSwapped;
  }

  public getHandles(): readonly RiggedPlayerHandle[] | null {
    return this.handles;
  }

  public getAnimControllers(): readonly AnimationController[] | null {
    return this.animControllers;
  }

  public getMetrics(): AIMatchMetrics {
    return {
      ...this.metrics,
      avgTeammateSpacingM: this.spacingCount > 0 ? this.spacingSum / this.spacingCount : 0,
      spacingSamples: this.spacingCount,
      avgAIUpdateMs: this.aiTimeSamples > 0 ? this.aiTimeSumMs / this.aiTimeSamples : 0,
      maxAIUpdateMs: this.aiTimeMaxMs,
    };
  }

  public getTacticalSnapshots(): [TeamTacticalSnapshot, TeamTacticalSnapshot] {
    return [this.homeTactics.getSnapshot(), this.awayTactics.getSnapshot()];
  }

  public resetKickoff(): void {
    this.dribble.clearPossession(0.2);
    this.homeTactics.reset();
    this.awayTactics.reset();
    this.homeGK.reset();
    this.awayGK.reset();
    this.activePassInfo = null;
    this.goalResetTimerSec = 0;

    for (const spec of this.specs) {
      const s = this.movement.getState(spec.id);
      if (!s) continue;
      s.position.set(spec.spawnPosition[0], 0, spec.spawnPosition[2]);
      s.velocity.set(0, 0, 0);
      s.facingYawRad = spec.facingYawRad;
      s.actionLock = 'none';
      s.actionLockTimer = 0;
      s.hasPossession = false;
      s.stamina = 1.0;
      s.balance = 1.0;
    }

    this.ball.resetBall(new THREE.Vector3(0, BALL_RADIUS_M, 0));
  }

  public update(dt: number, playerShadows: THREE.InstancedMesh | null = null): void {
    this.metrics.elapsedSimSec += dt;

    // Handle post-goal kickoff reset smoothly
    if (this.goalResetTimerSec > 0) {
      this.goalResetTimerSec -= dt;
      if (this.goalResetTimerSec <= 0) {
        this.resetKickoff();
      }
      return;
    }

    // Keep ball inside playable pitch during continuous Phase 07/08 demos (disabled when MatchRulesEngine owns out-of-bounds)
    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;
    if (!this.externalRulesActive) {
      if (Math.abs(this.ball.position.z) > halfW - 0.15) {
        this.ball.position.z = Math.sign(this.ball.position.z) * (halfW - 0.2);
        this.ball.velocity.z *= -0.55;
        this.ball.velocity.x *= 0.85;
      }
      if (
        Math.abs(this.ball.position.x) > halfL - 0.12 &&
        Math.abs(this.ball.position.z) > this.dims.goalWidth * 0.5 + 0.25
      ) {
        this.ball.position.x = Math.sign(this.ball.position.x) * (halfL - 0.2);
        this.ball.velocity.x *= -0.55;
        this.ball.velocity.z *= 0.85;
      }
    }

    const allStates = this.movement.getAllStates();
    const carrierId = this.dribble.getCarrierId();

    // Measure pure AI decision + steering execution budget (target < 0.8 ms/frame)
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

    const homeDecisions = this.homeTactics.step(allStates, this.ball, carrierId, dt);
    const awayDecisions = this.awayTactics.step(allStates, this.ball, carrierId, dt);

    const onGKSave = (ev: GKSaveEvent) => {
      this.metrics.gkSaves += 1;
      if (ev.saveType === 'catch') this.metrics.gkCatches += 1;
      else this.metrics.gkParries += 1;
      this.dribble.clearPossession(0.25);
      this.bus?.emit('ai:gkSave', {
        gkId: ev.gkId,
        teamId: ev.teamId,
        saveType: ev.saveType,
        ballSpeedMps: ev.ballSpeedMps,
      });
    };

    const homeGkState = allStates.find((p) => p.spec.teamId === 'home' && p.spec.role === 'GK');
    const awayGkState = allStates.find((p) => p.spec.teamId === 'away' && p.spec.role === 'GK');

    if (homeGkState) {
      homeDecisions.set(
        homeGkState.id,
        this.homeGK.update(homeGkState, this.ball, allStates, this.homeTactics.getProfile(), dt, onGKSave)
      );
    }
    if (awayGkState) {
      awayDecisions.set(
        awayGkState.id,
        this.awayGK.update(awayGkState, this.ball, allStates, this.awayTactics.getProfile(), dt, onGKSave)
      );
    }

    const aiElapsedMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
    this.aiTimeSumMs += aiElapsedMs;
    this.aiTimeSamples += 1;
    if (aiElapsedMs > this.aiTimeMaxMs) this.aiTimeMaxMs = aiElapsedMs;

    // Track simultaneous presser count for anti-swarm verification
    const homeSnap = this.homeTactics.getSnapshot();
    const awaySnap = this.awayTactics.getSnapshot();
    const maxPressNow = Math.max(homeSnap.presserIds.length, awaySnap.presserIds.length);
    if (maxPressNow > this.metrics.maxSimultaneousPressers) {
      this.metrics.maxSimultaneousPressers = maxPressNow;
    }

    // Apply AI movement, kicks, duels, and goalkeeper actions
    const allDecisions = new Map<string, AIDecisionOutput>([
      ...homeDecisions.entries(),
      ...awayDecisions.entries(),
    ]);

    for (let i = 0; i < this.specs.length; i++) {
      const spec = this.specs[i]!;
      if (this.humanControlledIds.has(spec.id)) continue;

      const decision = allDecisions.get(spec.id);
      if (!decision) continue;

      this.movement.stepPlayer(spec.id, decision.movement, dt);

      if (decision.gkAction && this.animControllers?.[i]) {
        this.animControllers[i]!.playAction(decision.gkAction, {
          ballWorldPos: this.ball.position.clone(),
        });
      }

      if (decision.kick) {
        const state = this.movement.getState(spec.id);
        if (state) {
          const isPass =
            decision.kick.profile === 'ground_pass' ||
            decision.kick.profile === 'through_ball' ||
            decision.kick.profile === 'lofted_pass' ||
            decision.kick.profile === 'cross';

          if (isPass) {
            this.metrics.passAttempts += 1;
            this.activePassInfo = { passerId: spec.id, teamId: spec.teamId, timerSec: 2.2 };
          } else {
            this.metrics.shotsAttempted += 1;
            // Check if aimed inside goal mouth width
            const attackDir = this.getAttackDir(spec.teamId);
            const goalX = halfL * attackDir;
            const dx = goalX - state.position.x;
            if (Math.abs(decision.kick.aimDirection.x) > 0.1 && Math.sign(dx) === Math.sign(decision.kick.aimDirection.x)) {
              const projZ = state.position.z + (dx / decision.kick.aimDirection.x) * decision.kick.aimDirection.z;
              if (Math.abs(projZ) <= this.dims.goalWidth * 0.55) {
                this.metrics.shotsOnTarget += 1;
              }
            }
          }

          if (this.animControllers?.[i] && !decision.gkAction) {
            const anim = getAnimationForKickProfile(decision.kick.profile, decision.kick.curl ?? 0);
            this.animControllers[i]!.playAction(anim, {
              ballWorldPos: this.ball.position.clone(),
            });
          }

          this.movement.setActionLock(spec.id, 'kicking', 0.24);
          this.dribble.clearPossession(0.32, spec.id);
          state.hasPossession = false;
          this.kickSolver.executeKick(state, this.ball, decision.kick);
        }
      }

      if (decision.duel) {
        const initState = this.movement.getState(spec.id);
        const targState = this.movement.getState(decision.duel.targetId);
        if (initState && targState) {
          const outcome =
            decision.duel.kind === 'shoulder_challenge'
              ? this.duelResolver.resolveShoulderChallenge(initState, targState, this.movement)
              : decision.duel.kind === 'standing_tackle'
                ? this.duelResolver.resolveStandingTackle(
                    initState,
                    targState,
                    this.ball,
                    this.movement,
                    this.dribble
                  )
                : this.duelResolver.resolveSlidingTackle(
                    initState,
                    targState,
                    this.ball,
                    this.movement,
                    this.dribble
                  );

          if (this.animControllers?.[i]) {
            const anim =
              outcome.initiatorReaction === 'stumble'
                ? 'stumble'
                : decision.duel.kind === 'shoulder_challenge'
                  ? 'shoulderChallenge'
                  : 'tackleStanding';
            this.animControllers[i]!.playAction(anim, {
              ballWorldPos: this.ball.position.clone(),
            });
          }
        }
      }
    }

    // Enforce player-to-player separation and step touch-based dribbling
    this.movement.resolvePlayerCollisions();
    this.dribble.step(allStates, this.ball, dt);

    // Detect pass completion when a teammate takes possession of an active pass
    const newCarrierId = this.dribble.getCarrierId();
    if (this.activePassInfo) {
      this.activePassInfo.timerSec -= dt;
      if (newCarrierId && newCarrierId !== this.activePassInfo.passerId) {
        const receiver = this.movement.getState(newCarrierId);
        if (receiver && receiver.spec.teamId === this.activePassInfo.teamId) {
          this.metrics.passCompletions += 1;
        }
        this.activePassInfo = null;
      } else if (this.activePassInfo.timerSec <= 0) {
        this.activePassInfo = null;
      }
    }

    // Sample average open-play teammate spacing every 0.25 s
    this.spacingSampleAccum += dt;
    if (this.spacingSampleAccum >= 0.25) {
      this.spacingSampleAccum = 0;
      const spacing = this.computeAverageOutfieldSpacing(allStates);
      if (spacing > 0) {
        this.spacingSum += spacing;
        this.spacingCount += 1;
      }
    }

    // Sync Three.js transforms, skeletal animations, contact shadows, and debug overlay
    if (this.handles) {
      for (let i = 0; i < this.handles.length; i++) {
        const handle = this.handles[i]!;
        const state = this.movement.getState(handle.spec.id);
        if (!state) continue;

        handle.root.position.copy(state.position);
        handle.root.rotation.y = state.facingYawRad;

        const ctrl = this.animControllers?.[i];
        if (ctrl) {
          const decision = allDecisions.get(handle.spec.id);
          const upper = state.isShielding
            ? 'shieldBall'
            : decision?.callForPass
              ? 'callForPass'
              : handle.spec.role === 'GK'
                ? 'gkReady'
                : 'none';
          ctrl.setUpperBodyLayer(upper);
          ctrl.update(dt, {
            velocityX: state.velocity.x,
            velocityZ: state.velocity.z,
            facingYawRad: state.facingYawRad,
            forwardAccel: state.forwardAccelMps2,
            yawRateRadPerSec: state.yawRateRadPerSec,
            isDribbling: state.hasPossession,
            isSprinting: state.isSprinting,
            ballWorldPos: this.ball.position,
          });
        }

        if (playerShadows) {
          _shadowDummy.position.set(state.position.x, 0.011, state.position.z);
          _shadowDummy.rotation.set(-Math.PI / 2, 0, 0);
          const s = 0.85 + (handle.spec.appearance.weightKg - 65) * 0.004;
          _shadowDummy.scale.set(s, s, 1);
          _shadowDummy.updateMatrix();
          playerShadows.setMatrixAt(i, _shadowDummy.matrix);
        }
      }
      if (playerShadows) {
        playerShadows.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.debugOverlay && this.debugOverlay.isEnabled()) {
      const byId = new Map<string, PlayerKinematicState>();
      for (const s of allStates) byId.set(s.id, s);
      this.debugOverlay.update(
        [homeSnap, awaySnap],
        byId,
        this.ball.position,
        [this.homeGK.getLastInterceptPoint(), this.awayGK.getLastInterceptPoint()]
      );
    }
  }

  private computeAverageOutfieldSpacing(allStates: readonly PlayerKinematicState[]): number {
    let totalDist = 0;
    let pairCount = 0;
    for (const team of ['home', 'away'] as const) {
      const outfield = allStates.filter((p) => p.spec.teamId === team && p.spec.role !== 'GK');
      for (let i = 0; i < outfield.length; i++) {
        for (let j = i + 1; j < outfield.length; j++) {
          const a = outfield[i]!;
          const b = outfield[j]!;
          totalDist += Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
          pairCount += 1;
        }
      }
    }
    return pairCount > 0 ? totalDist / pairCount : 0;
  }
}
