import * as THREE from 'three';
import { AIMatchDirector } from '../ai/AIMatchDirector';
import { pointToSegmentDistXZ } from '../ai/PassingLaneEvaluator';
import { AnimationController } from '../animation/AnimationController';
import { EventBus, GameEventMap } from '../core/EventBus';
import { PlayerKinematicState } from '../gameplay/GameplayTypes';
import { GroundIndicators } from '../gameplay/GroundIndicators';
import { getAnimationForKickProfile } from '../gameplay/KickTrajectorySolver';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { IsometricCameraRig } from '../rendering/IsometricCameraRig';
import { ControlsMetrics, QueuedActionCommand } from './ControlTypes';
import { InputManager } from './InputManager';

const _tmpVec = new THREE.Vector3();

/**
 * Bridges human controls (InputManager), dynamic isometric camera (IsometricCameraRig),
 * minimalist ground indicators, and live 5v5 match simulation (AIMatchDirector):
 * - Drives the active human-controlled Home player while AI controls all 9 other players
 * - Directional assisted passing with real-time teammate reticle
 * - Smart auto-switch on passes / loose balls + instant manual switch
 * - Context-sensitive Attack <-> Defense mode switching
 * - Haptic feedback hooks on kicks, tackles, woodwork, and goals
 */
export class PlayerControlBridge {
  private readonly input: InputManager;
  private readonly cameraRig: IsometricCameraRig;
  private readonly aiDirector: AIMatchDirector;
  private readonly ball: BallPhysicsEngine;
  private readonly dims: PitchDimensions;
  private readonly animControllers: readonly AnimationController[] | null;
  private readonly indicators: GroundIndicators | null;
  private readonly bus: EventBus<GameEventMap> | null;
  private readonly humanIds: Set<string>;

  private activePlayerId: string;
  private readonly teamId: 'home' | 'away' = 'home';
  private elapsedSec = 0;
  private autoSwitchCooldown = 0;
  private passAssistEnabled = true;
  private shotAssistEnabled = true;

  private manualSwitches = 0;
  private autoSwitches = 0;
  private visibilitySamples = 0;
  private visibilityPassSamples = 0;
  private unsubscribes: Array<() => void> = [];

  constructor(params: {
    input: InputManager;
    cameraRig: IsometricCameraRig;
    aiDirector: AIMatchDirector;
    ball: BallPhysicsEngine;
    dims: PitchDimensions;
    humanControlledIds: Set<string>;
    animControllers?: readonly AnimationController[] | null;
    indicators?: GroundIndicators | null;
    bus?: EventBus<GameEventMap> | null;
  }) {
    this.input = params.input;
    this.cameraRig = params.cameraRig;
    this.aiDirector = params.aiDirector;
    this.ball = params.ball;
    this.dims = params.dims;
    this.humanIds = params.humanControlledIds;
    this.animControllers = params.animControllers ?? null;
    this.indicators = params.indicators ?? null;
    this.bus = params.bus ?? null;

    // Select Home FWD (or first outfield Home player) as initial controlled player
    const all = this.aiDirector.movement.getAllStates();
    const initial =
      all.find((p) => p.spec.teamId === this.teamId && p.spec.role === 'FWD') ??
      all.find((p) => p.spec.teamId === this.teamId && p.spec.role !== 'GK') ??
      all[0]!;
    this.activePlayerId = initial.id;
    this.humanIds.clear();
    this.humanIds.add(this.activePlayerId);

    // Wire optional haptic feedback to physics woodwork & goal events
    if (this.bus) {
      this.unsubscribes.push(
        this.bus.on('physics:collision', (ev) => {
          if (ev.kind === 'goalpost' || ev.kind === 'crossbar') {
            this.input.haptics.pulse('woodwork');
          }
        })
      );
      this.unsubscribes.push(
        this.bus.on('physics:goal', () => {
          this.input.haptics.pulse('goal');
        })
      );
    }
  }

  public getActivePlayerId(): string {
    return this.activePlayerId;
  }

  public getActivePlayerState(): PlayerKinematicState | null {
    return this.aiDirector.movement.getState(this.activePlayerId) ?? null;
  }

  /**
   * Switches human control to the best available outfield teammate near the ball.
   */
  public switchPlayer(reason: 'manual' | 'auto_pass' | 'auto_loose_ball' | 'kickoff' = 'manual', explicitTargetId?: string): string {
    const all = this.aiDirector.movement.getAllStates();
    const prevId = this.activePlayerId;

    let nextId = explicitTargetId;
    if (!nextId) {
      const candidates = all.filter(
        (p) => p.spec.teamId === this.teamId && p.spec.role !== 'GK' && p.id !== prevId
      );
      let bestScore = Infinity;
      for (const c of candidates) {
        const dBall = Math.hypot(
          c.position.x - this.ball.position.x,
          c.position.z - this.ball.position.z
        );
        if (dBall < bestScore) {
          bestScore = dBall;
          nextId = c.id;
        }
      }
    }

    if (!nextId || nextId === prevId) return prevId;

    this.activePlayerId = nextId;
    this.humanIds.clear();
    this.humanIds.add(nextId);

    if (reason === 'manual') {
      this.manualSwitches += 1;
      this.input.haptics.pulse('switch');
    } else if (reason !== 'kickoff') {
      this.autoSwitches += 1;
    }

    this.bus?.emit('controls:switch', {
      fromPlayerId: prevId,
      toPlayerId: nextId,
      reason,
    });
    return nextId;
  }

  /**
   * Finds the best assisted pass target teammate within a directional cone around stick aim.
   */
  public findAssistedPassTarget(
    carrier: PlayerKinematicState,
    aimDirX: number,
    aimDirZ: number,
    allStates: readonly PlayerKinematicState[]
  ): PlayerKinematicState | null {
    const teammates = allStates.filter(
      (p) => p.spec.teamId === carrier.spec.teamId && p.id !== carrier.id
    );
    const opponents = allStates.filter((p) => p.spec.teamId !== carrier.spec.teamId);

    const aimLen = Math.hypot(aimDirX, aimDirZ);
    const dirX = aimLen > 0.1 ? aimDirX / aimLen : Math.sin(carrier.facingYawRad);
    const dirZ = aimLen > 0.1 ? aimDirZ / aimLen : Math.cos(carrier.facingYawRad);

    let bestTarget: PlayerKinematicState | null = null;
    let bestScore = -Infinity;

    for (const mate of teammates) {
      const dx = mate.position.x - carrier.position.x;
      const dz = mate.position.z - carrier.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2 || dist > 30) continue;

      const dot = (dx * dirX + dz * dirZ) / dist;
      // Forgiving assist cone: ~±72° (cos 72° ≈ 0.30) when aiming, full forward arc when neutral
      const minDot = aimLen > 0.15 ? 0.30 : -0.20;
      if (dot < minDot) continue;

      let laneClear = 1.0;
      for (const opp of opponents) {
        const seg = pointToSegmentDistXZ(
          opp.position.x,
          opp.position.z,
          carrier.position.x,
          carrier.position.z,
          mate.position.x,
          mate.position.z
        );
        if (seg.t > 0.08 && seg.t < 0.96) {
          laneClear = Math.min(laneClear, Math.min(1, seg.dist / 2.6));
        }
      }
      const distScore = 1 - Math.abs(dist - 10) / 22;
      const score = dot * 1.4 + laneClear * 0.75 + distScore * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestTarget = mate;
      }
    }

    // Graceful fallback: pick nearest open outfield teammate if strict cone had no match
    if (!bestTarget && this.passAssistEnabled) {
      let fallbackDist = Infinity;
      for (const mate of teammates) {
        if (mate.spec.role === 'GK') continue;
        const d = Math.hypot(mate.position.x - carrier.position.x, mate.position.z - carrier.position.z);
        if (d >= 2.2 && d <= 28 && d < fallbackDist) {
          fallbackDist = d;
          bestTarget = mate;
        }
      }
    }

    return bestTarget;
  }

  public setAssistSettings(opts: { passAssist?: boolean; shotAssist?: boolean }): void {
    if (typeof opts.passAssist === 'boolean') this.passAssistEnabled = opts.passAssist;
    if (typeof opts.shotAssist === 'boolean') this.shotAssistEnabled = opts.shotAssist;
  }

  public getAssistSettings(): { passAssist: boolean; shotAssist: boolean } {
    return { passAssist: this.passAssistEnabled, shotAssist: this.shotAssistEnabled };
  }

  /**
   * Guides shots cleanly inside the opponent's goalposts while preserving left/right
   * corner aiming and automatically biasing away from the opposing goalkeeper.
   */
  public computeAssistedShotAim(
    shooter: PlayerKinematicState,
    rawAimX: number,
    rawAimZ: number,
    aimLen: number,
    allStates: readonly PlayerKinematicState[]
  ): { aimX: number; aimZ: number } {
    const attackDir = this.aiDirector.getAttackDir(this.teamId);
    const goalX = this.dims.playLength * 0.5 * attackDir;
    const toGoalX = goalX - shooter.position.x;
    const toGoalZ = -shooter.position.z;
    const toGoalDist = Math.hypot(toGoalX, toGoalZ) || 1;
    const gDirX = toGoalX / toGoalDist;
    const gDirZ = toGoalZ / toGoalDist;

    // Respect deliberate backward clearances
    if (aimLen > 0.12 && rawAimX * gDirX + rawAimZ * gDirZ < -0.25) {
      return { aimX: rawAimX, aimZ: rawAimZ };
    }

    const oppGk = allStates.find((p) => p.spec.teamId !== shooter.spec.teamId && p.spec.role === 'GK');
    const goalHalfW = Math.max(1.2, this.dims.goalWidth * 0.5 - 0.35);

    // Map lateral input cleanly across the goal mouth; if neutral, pick corner away from GK
    let targetZ = 0;
    if (aimLen > 0.15 && Math.abs(rawAimZ) > 0.18) {
      targetZ = THREE.MathUtils.clamp(rawAimZ * goalHalfW * 1.15, -goalHalfW, goalHalfW);
    } else if (oppGk) {
      targetZ = oppGk.position.z >= 0 ? -goalHalfW * 0.68 : goalHalfW * 0.68;
    } else {
      targetZ = shooter.position.z >= 0 ? -goalHalfW * 0.55 : goalHalfW * 0.55;
    }

    const dx = goalX - shooter.position.x;
    const dz = targetZ - shooter.position.z;
    const d = Math.hypot(dx, dz) || 1;
    const assistedX = dx / d;
    const assistedZ = dz / d;

    // Blend 88% assisted goal-corner vector + 12% raw stick for crisp on-target agency
    let bx = assistedX * 0.88 + rawAimX * 0.12;
    let bz = assistedZ * 0.88 + rawAimZ * 0.12;
    const bn = Math.hypot(bx, bz) || 1;
    return { aimX: bx / bn, aimZ: bz / bn };
  }

  public update(dt: number, nowMs?: number): void {
    this.elapsedSec += dt;
    this.autoSwitchCooldown = Math.max(0, this.autoSwitchCooldown - dt);

    const allStates = this.aiDirector.movement.getAllStates();
    const carrierId = this.aiDirector.dribble.getCarrierId();
    const carrierState = carrierId ? this.aiDirector.movement.getState(carrierId) ?? null : null;

    // 1. Smart Auto-Switch: if a Home teammate receives the ball, immediately switch to them
    if (carrierState && carrierState.spec.teamId === this.teamId && carrierState.id !== this.activePlayerId) {
      if (carrierState.spec.role !== 'GK') {
        this.switchPlayer('auto_pass', carrierState.id);
      }
    } else if (!carrierState && this.autoSwitchCooldown <= 0) {
      // On loose/lofted balls, switch if another outfield teammate is significantly closer
      const cur = this.getActivePlayerState();
      if (cur) {
        const curDist = Math.hypot(
          cur.position.x - this.ball.position.x,
          cur.position.z - this.ball.position.z
        );
        if (curDist > 5.5) {
          let closestMate: PlayerKinematicState | null = null;
          let closestDist = curDist - 2.4;
          for (const p of allStates) {
            if (p.spec.teamId !== this.teamId || p.spec.role === 'GK' || p.id === cur.id) continue;
            const d = Math.hypot(
              p.position.x - this.ball.position.x,
              p.position.z - this.ball.position.z
            );
            if (d < closestDist) {
              closestDist = d;
              closestMate = p;
            }
          }
          if (closestMate) {
            this.switchPlayer('auto_loose_ball', closestMate.id);
            this.autoSwitchCooldown = 0.55;
          }
        }
      }
    }

    // 2. Context-sensitive Attack vs Defense mode
    const active = this.getActivePlayerState();
    const distToBall = active
      ? Math.hypot(active.position.x - this.ball.position.x, active.position.z - this.ball.position.z)
      : 99;
    const isAttacking =
      carrierState?.spec.teamId === this.teamId ||
      (!carrierState && distToBall < 2.1);
    this.input.setMode(isAttacking ? 'attack' : 'defense');

    // 3. Sample unified input frame (Touch + Keyboard + Gamepad)
    const frame = this.input.sample(nowMs);

    if (active) {
      // Step human player movement through Phase 06 PlayerMovementController
      this.aiDirector.movement.stepPlayer(
        active.id,
        {
          moveX: frame.moveX,
          moveZ: frame.moveZ,
          sprint: frame.sprint,
          shield: isAttacking && frame.shieldOrPress,
        },
        dt
      );

      // Process discrete actions
      for (const cmd of frame.actions) {
        this.executeAction(active, cmd, frame.moveX, frame.moveZ, allStates);
      }
    }

    // 4. Update dynamic isometric camera with passing-option framing
    const openTeammates: THREE.Vector3[] = [];
    for (const p of allStates) {
      if (p.spec.teamId === this.teamId && p.spec.role !== 'GK' && p.id !== this.activePlayerId) {
        openTeammates.push(p.position);
      }
    }

    this.cameraRig.updateDynamicTracking(
      {
        ballPosition: this.ball.position,
        ballVelocity: this.ball.velocity,
        activePlayerPosition: active?.position ?? null,
        activePlayerVelocity: active?.velocity ?? null,
        attackDirection: this.aiDirector.getAttackDir(this.teamId),
        passingOptionPositions: openTeammates,
        pitchDims: this.dims,
      },
      dt
    );

    // Track passing-option visibility ratio during possession
    if (isAttacking && openTeammates.length >= 2) {
      this.visibilitySamples += 1;
      if (this.cameraRig.countVisiblePoints(openTeammates, 0.98) >= 2) {
        this.visibilityPassSamples += 1;
      }
    }

    // 5. Update minimalist ground indicators (active ring, aim chevron, power arc, pass reticle)
    if (this.indicators && active) {
      const aimLen = Math.hypot(frame.moveX, frame.moveZ);
      const aimYaw = aimLen > 0.1 ? Math.atan2(frame.moveX, frame.moveZ) : active.facingYawRad;
      const passTarget = isAttacking
        ? this.findAssistedPassTarget(active, frame.moveX, frame.moveZ, allStates)
        : null;
      this.indicators.update({
        carrierPos: active.position,
        aimYawRad: aimYaw,
        powerCharge: frame.activeChargeRatio,
        passTargetPos: passTarget?.position ?? null,
        elapsedSec: this.elapsedSec,
      });
    }
  }

  private executeAction(
    active: PlayerKinematicState,
    cmd: QueuedActionCommand,
    moveX: number,
    moveZ: number,
    allStates: readonly PlayerKinematicState[]
  ): void {
    if (cmd.action === 'switch') {
      this.switchPlayer('manual');
      return;
    }

    const playerIndex = allStates.findIndex((p) => p.id === active.id);
    const animCtrl = playerIndex >= 0 ? this.animControllers?.[playerIndex] : undefined;

    const distToBall = Math.hypot(
      active.position.x - this.ball.position.x,
      active.position.z - this.ball.position.z
    );

    // Attack actions: pass, shoot, through
    if (cmd.action === 'pass' || cmd.action === 'shoot' || cmd.action === 'through' || cmd.action === 'cross' || cmd.action === 'finesse') {
      if (distToBall > 2.65) return;

      const aimLen = Math.hypot(moveX, moveZ);
      let aimX = aimLen > 0.12 ? moveX / aimLen : Math.sin(active.facingYawRad);
      let aimZ = aimLen > 0.12 ? moveZ / aimLen : Math.cos(active.facingYawRad);

      if (cmd.action === 'pass' || cmd.action === 'through' || cmd.action === 'cross') {
        let effectivePower = cmd.power;
        const target = this.passAssistEnabled
          ? this.findAssistedPassTarget(active, moveX, moveZ, allStates)
          : null;
        if (target) {
          const leadSec = cmd.action === 'through' ? 0.52 : 0.16;
          const tx = target.position.x + target.velocity.x * leadSec + (cmd.action === 'through' ? 2.4 * this.aiDirector.getAttackDir(this.teamId) : 0);
          const tz = target.position.z + target.velocity.z * leadSec;
          const dx = tx - active.position.x;
          const dz = tz - active.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.1) {
            // Lock 92% onto assisted teammate vector + 8% raw stick for crisp pass completion
            aimX = (dx / d) * 0.92 + aimX * 0.08;
            aimZ = (dz / d) * 0.92 + aimZ * 0.08;
            const n = Math.hypot(aimX, aimZ);
            if (n > 1e-4) {
              aimX /= n;
              aimZ /= n;
            }
            // Auto-scale pass power to teammate distance so passes reliably reach their feet
            const idealPower = THREE.MathUtils.clamp(d / 17.5, 0.38, 0.88);
            effectivePower = THREE.MathUtils.clamp(idealPower * 0.65 + cmd.power * 0.35, 0.35, 0.92);
          }
        }
        const profile =
          cmd.action === 'cross'
            ? 'lofted_pass'
            : cmd.action === 'through'
              ? 'through_ball'
              : effectivePower > 0.78
                ? 'lofted_pass'
                : 'ground_pass';
        this.performKick(active, animCtrl, profile, aimX, aimZ, effectivePower, 0);
        this.input.haptics.pulse('pass');
      } else {
        // Shot Assist: automatically guide shots between the posts while preserving left/right corner aim
        if (this.shotAssistEnabled) {
          const assisted = this.computeAssistedShotAim(active, aimX, aimZ, aimLen, allStates);
          aimX = assisted.aimX;
          aimZ = assisted.aimZ;
        }
        const effectiveShotPower = Math.max(0.48, cmd.power);
        const isFinesse = cmd.action === 'finesse';
        const profile = isFinesse ? 'curled_shot' : effectiveShotPower >= 0.58 ? 'power_shot' : 'curled_shot';
        const curl = isFinesse
          ? (active.position.z >= 0 ? 0.95 : -0.95)
          : profile === 'curled_shot'
            ? (active.position.z >= 0 ? 0.55 : -0.55)
            : 0;
        this.performKick(active, animCtrl, profile, aimX, aimZ, effectiveShotPower, curl);
        this.input.haptics.pulse(effectiveShotPower >= 0.75 ? 'powerShot' : 'shot');
      }
      return;
    }

    // Defense actions: tackle, slide, press
    if (cmd.action === 'tackle' || cmd.action === 'slide') {
      const nearestOpp = this.findNearestOpponent(active, allStates, 3.6);
      if (!nearestOpp) {
        if (animCtrl) {
          animCtrl.playAction(cmd.action === 'slide' ? 'tackleSlide' : 'tackleStanding', {
            ballWorldPos: this.ball.position.clone(),
          });
        }
        this.aiDirector.movement.setActionLock(
          active.id,
          cmd.action === 'slide' ? 'tacklingSlide' : 'tacklingStanding',
          cmd.action === 'slide' ? 0.45 : 0.26
        );
        return;
      }

      const outcome =
        cmd.action === 'slide'
          ? this.aiDirector.duelResolver.resolveSlidingTackle(
              active,
              nearestOpp,
              this.ball,
              this.aiDirector.movement,
              this.aiDirector.dribble
            )
          : this.aiDirector.duelResolver.resolveStandingTackle(
              active,
              nearestOpp,
              this.ball,
              this.aiDirector.movement,
              this.aiDirector.dribble
            );

      if (animCtrl) {
        animCtrl.playAction(
          outcome.initiatorReaction === 'stumble'
            ? 'stumble'
            : cmd.action === 'slide'
              ? 'tackleSlide'
              : 'tackleStanding',
          { ballWorldPos: this.ball.position.clone() }
        );
      }
      this.input.haptics.pulse('tackle');
    }
  }

  private performKick(
    active: PlayerKinematicState,
    animCtrl: AnimationController | undefined,
    profile: 'ground_pass' | 'through_ball' | 'lofted_pass' | 'power_shot' | 'curled_shot',
    aimX: number,
    aimZ: number,
    power: number,
    curl: number
  ): void {
    _tmpVec.set(aimX, 0, aimZ).normalize();
    active.facingYawRad = Math.atan2(_tmpVec.x, _tmpVec.z);

    if (animCtrl) {
      const anim = getAnimationForKickProfile(profile, curl);
      animCtrl.playAction(anim, { ballWorldPos: this.ball.position.clone() });
    }

    this.aiDirector.movement.setActionLock(active.id, 'kicking', 0.22);
    this.aiDirector.dribble.clearPossession(0.3, active.id);
    active.hasPossession = false;
    this.aiDirector.kickSolver.executeKick(active, this.ball, {
      profile,
      aimDirection: _tmpVec.clone(),
      power,
      curl,
      immediate: true,
    });
  }

  private findNearestOpponent(
    active: PlayerKinematicState,
    allStates: readonly PlayerKinematicState[],
    maxRangeM: number
  ): PlayerKinematicState | null {
    let best: PlayerKinematicState | null = null;
    let bestDist = maxRangeM;
    for (const p of allStates) {
      if (p.spec.teamId === active.spec.teamId) continue;
      const d = Math.hypot(p.position.x - active.position.x, p.position.z - active.position.z);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  public getMetrics(): ControlsMetrics {
    const im = this.input.getMetrics();
    return {
      ...im,
      manualSwitches: this.manualSwitches,
      autoSwitches: this.autoSwitches,
      passingOptionsVisibleRatio:
        this.visibilitySamples > 0 ? this.visibilityPassSamples / this.visibilitySamples : 1,
    };
  }

  public dispose(): void {
    for (const off of this.unsubscribes) off();
    this.unsubscribes = [];
  }
}
