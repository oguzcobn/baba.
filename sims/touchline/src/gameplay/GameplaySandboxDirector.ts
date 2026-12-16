import * as THREE from 'three';
import { AnimationController } from '../animation/AnimationController';
import { RiggedPlayerHandle } from '../characters/CharacterTypes';
import { EventBus, GameEventMap } from '../core/EventBus';
import { ResourceTracker } from '../core/ResourceTracker';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { BALL_RADIUS_M } from '../physics/PhysicsConstants';
import { KickLaunchSolution } from '../physics/KickProfiles';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { DribbleController } from './DribbleController';
import { GroundIndicators } from './GroundIndicators';
import {
  DuelOutcome,
  KickCommand,
  MovementCommand,
  PlayerKinematicState,
} from './GameplayTypes';
import {
  findAssistedPassTarget,
  getAnimationForKickProfile,
  KickTrajectorySolver,
} from './KickTrajectorySolver';
import { PlayerMovementController } from './PlayerMovementController';
import { TackleDuelResolver } from './TackleDuelResolver';

const _shadowDummy = new THREE.Object3D();

/**
 * Coordinates Phase 06 on-ball & off-ball gameplay mechanics:
 * - Attribute-driven PlayerMovementController (momentum, turn radius, stamina, separation)
 * - Touch-based DribbleController (close control, sprint knock-on, first-touch trap)
 * - KickTrajectorySolver (all 9 kick profiles synced to Phase 04 skeletal animation)
 * - TackleDuelResolver (shielding, shoulder challenges, standing & sliding tackles)
 * - GroundIndicators (aim/power arc & pass target reticle)
 */
export class GameplaySandboxDirector {
  public readonly movement: PlayerMovementController;
  public readonly dribble: DribbleController;
  public readonly kickSolver = new KickTrajectorySolver();
  public readonly duelResolver: TackleDuelResolver;
  public readonly indicators: GroundIndicators;

  private readonly players: readonly RiggedPlayerHandle[];
  private readonly animControllers: readonly AnimationController[];
  private readonly ball: BallPhysicsEngine;
  private readonly bus: EventBus<GameEventMap> | null;
  private readonly manualCommands = new Map<string, MovementCommand>();
  private drillMode = false;
  private drillTimer = 0;
  private activePowerCharge = 0;
  private elapsedSec = 0;

  constructor(
    players: readonly RiggedPlayerHandle[],
    animControllers: readonly AnimationController[],
    ball: BallPhysicsEngine,
    dims: PitchDimensions,
    tracker: ResourceTracker,
    bus: EventBus<GameEventMap> | null = null
  ) {
    this.players = players;
    this.animControllers = animControllers;
    this.ball = ball;
    this.bus = bus;
    this.movement = new PlayerMovementController(dims);
    this.dribble = new DribbleController(bus);
    this.duelResolver = new TackleDuelResolver(bus);
    this.indicators = new GroundIndicators(tracker);

    for (const handle of players) {
      this.movement.registerPlayer(handle.spec);
    }
  }

  public setDrillMode(enabled: boolean): void {
    this.drillMode = enabled;
    this.drillTimer = 0;
  }

  public setMovementCommand(playerId: string, cmd: MovementCommand): void {
    this.manualCommands.set(playerId, cmd);
  }

  public setPowerCharge(charge: number): void {
    this.activePowerCharge = THREE.MathUtils.clamp(charge, 0, 1);
  }

  public getPlayerState(playerId: string): PlayerKinematicState | undefined {
    return this.movement.getState(playerId);
  }

  public commandKick(playerId: string, cmd: KickCommand): KickLaunchSolution | null {
    const state = this.movement.getState(playerId);
    if (!state) return null;

    const animState = getAnimationForKickProfile(cmd.profile, cmd.curl ?? 0);
    const idx = this.players.findIndex((p) => p.spec.id === playerId);
    if (idx >= 0) {
      this.animControllers[idx]?.playAction(animState, {
        ballWorldPos: this.ball.position.clone(),
      });
    }

    this.movement.setActionLock(playerId, 'kicking', 0.28);
    this.dribble.clearPossession(0.35, playerId);
    state.hasPossession = false;

    const solution = this.kickSolver.executeKick(state, this.ball, cmd);
    this.bus?.emit('gameplay:kick', {
      playerId,
      profile: cmd.profile,
      launchSpeedMps: solution.launchSpeedMps,
      accuracyFactor: solution.accuracyFactor,
      angularErrorDeg: solution.angularErrorDeg,
    });
    return solution;
  }

  public commandDuel(
    kind: 'shoulder_challenge' | 'standing_tackle' | 'sliding_tackle',
    initiatorId: string,
    targetId: string
  ): DuelOutcome | null {
    const initiator = this.movement.getState(initiatorId);
    const target = this.movement.getState(targetId);
    if (!initiator || !target) return null;

    let outcome: DuelOutcome;
    if (kind === 'shoulder_challenge') {
      outcome = this.duelResolver.resolveShoulderChallenge(initiator, target, this.movement);
    } else if (kind === 'standing_tackle') {
      outcome = this.duelResolver.resolveStandingTackle(
        initiator,
        target,
        this.ball,
        this.movement,
        this.dribble
      );
    } else {
      outcome = this.duelResolver.resolveSlidingTackle(
        initiator,
        target,
        this.ball,
        this.movement,
        this.dribble
      );
    }

    // Trigger matching Phase 04 skeletal animations for initiator and target
    const initIdx = this.players.findIndex((p) => p.spec.id === initiatorId);
    const targIdx = this.players.findIndex((p) => p.spec.id === targetId);
    if (initIdx >= 0) {
      const initAnim =
        outcome.initiatorReaction === 'stumble'
          ? 'stumble'
          : kind === 'sliding_tackle'
            ? 'tackleSlide'
            : kind === 'standing_tackle'
              ? 'tackleStanding'
              : 'shoulderChallenge';
      this.animControllers[initIdx]?.playAction(initAnim, {
        ballWorldPos: this.ball.position.clone(),
      });
    }
    if (targIdx >= 0 && outcome.targetReaction !== 'none') {
      this.animControllers[targIdx]?.playAction(outcome.targetReaction, {
        ballWorldPos: this.ball.position.clone(),
      });
    }

    return outcome;
  }

  public update(dt: number, playerShadows: THREE.InstancedMesh | null): void {
    this.elapsedSec += dt;

    if (this.drillMode) {
      this.updateInteractiveDrillScript(dt);
    }

    // 1. Step attribute-driven movement physics for all players
    for (const handle of this.players) {
      const cmd = this.manualCommands.get(handle.spec.id) ?? { moveX: 0, moveZ: 0 };
      this.movement.stepPlayer(handle.spec.id, cmd, dt);
    }

    // 2. Enforce non-interpenetration player separation
    this.movement.resolvePlayerCollisions();

    // 3. Evaluate touch-based physical dribbling
    const allStates = this.movement.getAllStates();
    this.dribble.step(allStates, this.ball, dt);

    // 4. Sync Three.js transforms, Phase 04 AnimationController, and contact shadows
    for (let i = 0; i < this.players.length; i++) {
      const handle = this.players[i]!;
      const state = this.movement.getState(handle.spec.id);
      const ctrl = this.animControllers[i];
      if (!state) continue;

      handle.root.position.copy(state.position);
      handle.root.rotation.y = state.facingYawRad;

      if (ctrl) {
        ctrl.setUpperBodyLayer(state.isShielding ? 'shieldBall' : 'none');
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

    // 5. Update minimalist ground aim/power/pass-target indicators
    const carrierId = this.dribble.getCarrierId() ?? this.players[0]?.spec.id ?? null;
    const carrier = carrierId ? this.movement.getState(carrierId) ?? null : null;
    let passTargetPos: THREE.Vector3 | null = null;
    if (carrier) {
      const aimDir = new THREE.Vector3(Math.sin(carrier.facingYawRad), 0, Math.cos(carrier.facingYawRad));
      const candidate = findAssistedPassTarget(carrier, allStates, aimDir, false);
      passTargetPos = candidate ? candidate.teammate.position : null;
    }

    this.indicators.update({
      carrierPos: carrier ? carrier.position : null,
      aimYawRad: carrier ? carrier.facingYawRad : 0,
      powerCharge: this.activePowerCharge,
      passTargetPos,
      elapsedSec: this.elapsedSec,
    });
  }

  /**
   * Cycles a live 1v1 dribble -> target pass -> curled finish -> tackle duel drill
   * for Phase 06 visual and interactive validation.
   */
  private updateInteractiveDrillScript(dt: number): void {
    this.drillTimer += dt;
    const dribbler = this.players[4]; // Home FWD #9
    const support = this.players[3];  // Home MID #10
    const defender = this.players[6]; // Away DEF #4
    if (!dribbler || !support || !defender) return;

    const dState = this.movement.getState(dribbler.spec.id);
    const defState = this.movement.getState(defender.spec.id);
    if (!dState || !defState) return;

    if (this.drillTimer < 3.0) {
      // Phase A: Dribbler weaves toward East goal while defender closes in
      const weaveZ = Math.sin(this.drillTimer * 2.2) * 0.45;
      this.manualCommands.set(dribbler.spec.id, { moveX: 0.9, moveZ: weaveZ, sprint: this.drillTimer > 1.2 });
      this.manualCommands.set(support.spec.id, { moveX: 0.55, moveZ: -0.25 });
      const toDribblerX = dState.position.x - defState.position.x;
      const toDribblerZ = dState.position.z - defState.position.z;
      const dist = Math.max(0.01, Math.hypot(toDribblerX, toDribblerZ));
      this.manualCommands.set(defender.spec.id, {
        moveX: toDribblerX / dist,
        moveZ: toDribblerZ / dist,
        sprint: true,
      });
      this.activePowerCharge = THREE.MathUtils.clamp((this.drillTimer - 2.2) / 0.8, 0, 0.82);
    } else if (this.drillTimer < 3.05) {
      // Phase B: Curled shot at East goal
      this.commandKick(dribbler.spec.id, {
        profile: 'curled_shot',
        aimDirection: new THREE.Vector3(1, 0, -0.15),
        power: 0.8,
        curl: 0.85,
      });
      this.activePowerCharge = 0;
    } else if (this.drillTimer > 6.5) {
      // Reset drill smoothly
      this.drillTimer = 0;
      dState.position.set(-6, 0, 1.2);
      dState.velocity.set(0, 0, 0);
      dState.facingYawRad = Math.PI / 2;
      defState.position.set(1.5, 0, -0.6);
      defState.velocity.set(0, 0, 0);
      defState.facingYawRad = -Math.PI / 2;
      this.ball.resetBall(new THREE.Vector3(-5.3, BALL_RADIUS_M, 1.2));
    }
  }
}
