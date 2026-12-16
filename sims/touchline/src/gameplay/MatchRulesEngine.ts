import * as THREE from 'three';
import { AIMatchDirector } from '../ai/AIMatchDirector';
import { PlayerControlBridge } from '../controls/PlayerControlBridge';
import { EventBus, GameEventMap, GameplayFoulPayload } from '../core/EventBus';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { BALL_RADIUS_M } from '../physics/PhysicsConstants';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { PlayerKinematicState } from './GameplayTypes';
import { MatchStatsTracker } from './MatchStatsTracker';
import {
  AdvantageState,
  DEFAULT_5V5_MATCH_CONFIG,
  MatchConfig,
  MatchHalf,
  MatchPhase,
  MatchSnapshot,
  PenaltyShootoutState,
  SetPieceKind,
  SetPieceState,
} from './MatchTypes';
import { RefereeController } from './RefereeController';
import { SetPieceMarkers } from './SetPieceMarkers';
import { OffsideEvaluator } from '../modes/OffsideEvaluator';

/**
 * Complete Phase 09 football match rules engine for 5v5 (and extensible to 7v7/11v11):
 * - Full match flow: lineup_intro -> kickoff -> live -> goal_celebration -> halftime (side swap)
 *   -> 2nd half -> optional extra time & penalty shootout -> fulltime -> rematch
 * - Regulation out-of-bounds: throw-in / kick-in, corner kick, goal kick
 * - Fouls, advantage rule (2.4 s play-on / pull-back), free kicks, penalties, yellow cards
 * - Strict regulation ball-spot validation & <= 1.5 s set-piece positioning resets
 * - Stuck-ball & set-piece deadlock watchdog guaranteeing zero softlocks
 */
export class MatchRulesEngine {
  public readonly config: MatchConfig;
  public readonly stats: MatchStatsTracker;

  private readonly aiDirector: AIMatchDirector;
  private readonly ball: BallPhysicsEngine;
  private readonly dims: PitchDimensions;
  private readonly bus: EventBus<GameEventMap> | null;
  private readonly referee: RefereeController | null;
  private readonly markers: SetPieceMarkers | null;
  private readonly controlBridge: PlayerControlBridge | null;

  private phase: MatchPhase = 'lineup_intro';
  private half: MatchHalf = 1;
  private elapsedHalfSec = 0;
  private stoppageTimeSec = 0;
  private phaseTimerSec = 0;
  private totalElapsedSec = 0;

  private kickoffTeam: 'home' | 'away' = 'home';
  private lastTouchTeam: 'home' | 'away' | null = null;
  private lastTouchPlayerId: string | null = null;
  private lastTouchPlayerName = 'Unknown';

  private activeSetPiece: SetPieceState | null = null;
  private setPieceStartPositions = new Map<string, THREE.Vector3>();
  private setPieceTargetPositions = new Map<string, THREE.Vector3>();
  private setPieceKickGraceSec = 0;

  private advantage: AdvantageState | null = null;
  private shootout: PenaltyShootoutState | null = null;
  private yellowCardsByPlayer = new Map<string, number>();

  private readonly offsideEvaluator = new OffsideEvaluator();
  private activePassTrack: { passerId: string; teamId: 'home' | 'away'; timerSec: number } | null = null;
  private stuckBallTimerSec = 0;
  private lastBallPosCheck = new THREE.Vector3();

  private bannerText: string | null = null;
  private bannerAccent: 'emerald' | 'amber' | 'neutral' = 'emerald';
  private bannerTimerSec = 0;
  private winner: 'home' | 'away' | 'draw' | null = null;

  private unsubscribes: Array<() => void> = [];

  constructor(params: {
    aiDirector: AIMatchDirector;
    ball: BallPhysicsEngine;
    dims: PitchDimensions;
    bus?: EventBus<GameEventMap> | null;
    referee?: RefereeController | null;
    markers?: SetPieceMarkers | null;
    controlBridge?: PlayerControlBridge | null;
    config?: Partial<MatchConfig>;
  }) {
    this.aiDirector = params.aiDirector;
    this.ball = params.ball;
    this.dims = params.dims;
    this.bus = params.bus ?? null;
    this.referee = params.referee ?? null;
    this.markers = params.markers ?? null;
    this.controlBridge = params.controlBridge ?? null;
    this.config = {
      ...DEFAULT_5V5_MATCH_CONFIG,
      ...params.config,
      // Enforce <= 1.5 s set-piece setup acceptance criterion
      setPieceSetupSec: Math.min(1.4, Math.max(0.2, params.config?.setPieceSetupSec ?? DEFAULT_5V5_MATCH_CONFIG.setPieceSetupSec)),
    };
    this.stats = new MatchStatsTracker(this.dims);

    this.subscribeEvents();
    this.rematch();
  }

  private subscribeEvents(): void {
    if (!this.bus) return;

    this.unsubscribes.push(
      this.bus.on('physics:goal', (ev) => {
        this.handleGoalScored(ev.goalSide);
      })
    );

    this.unsubscribes.push(
      this.bus.on('gameplay:touch', (ev) => {
        this.recordPlayerTouch(ev.playerId);
      })
    );

    this.unsubscribes.push(
      this.bus.on('gameplay:kick', (ev) => {
        this.recordPlayerTouch(ev.playerId);
        const state = this.aiDirector.movement.getState(ev.playerId);
        if (!state) return;

        const isPass =
          ev.profile === 'ground_pass' ||
          ev.profile === 'through_ball' ||
          ev.profile === 'lofted_pass' ||
          ev.profile === 'cross';

        if (isPass) {
          this.stats.recordPassAttempt(state.spec.teamId);
          this.activePassTrack = {
            passerId: state.id,
            teamId: state.spec.teamId,
            timerSec: 2.4,
          };
          if (this.config.format === '11v11' && this.phase === 'live') {
            this.offsideEvaluator.recordPassSnapshot({
              format: this.config.format,
              passingTeam: state.spec.teamId,
              passerId: state.id,
              attackDir: this.aiDirector.getAttackDir(state.spec.teamId),
              ballX: this.ball.position.x,
              players: this.aiDirector.movement.getAllStates(),
              setPieceKind: this.activeSetPiece?.kind ?? null,
            });
          }
        } else {
          const attackDir = this.aiDirector.getAttackDir(state.spec.teamId);
          const targetGoalX = attackDir * this.dims.playLength * 0.5;
          const vx = this.ball.velocity.x;
          const vz = this.ball.velocity.z;
          let onTarget = false;
          if (Math.abs(vx) > 0.5 && Math.sign(targetGoalX - state.position.x) === Math.sign(vx)) {
            const projZ = state.position.z + ((targetGoalX - state.position.x) / vx) * vz;
            onTarget = Math.abs(projZ) <= this.dims.goalWidth * 0.55;
          }
          const isPen =
            this.phase === 'penalty_shootout' ||
            this.activeSetPiece?.kind === 'penalty_kick';
          this.stats.recordShot(state.spec.teamId, state.position, targetGoalX, onTarget, isPen);
          // Shooting cleanly satisfies any pending advantage
          if (this.advantage?.active && this.advantage.beneficiaryTeam === state.spec.teamId) {
            this.advantage = null;
          }
        }
      })
    );

    this.unsubscribes.push(
      this.bus.on('gameplay:duel', (ev) => {
        const init = this.aiDirector.movement.getState(ev.initiatorId);
        if (init) {
          this.stats.recordTackle(init.spec.teamId, ev.wonBallCleanly);
          if (ev.wonBallCleanly) {
            this.recordPlayerTouch(ev.initiatorId);
          }
        }
      })
    );

    this.unsubscribes.push(
      this.bus.on('gameplay:foul', (ev) => {
        this.handleFoulEvent(ev);
      })
    );

    this.unsubscribes.push(
      this.bus.on('ai:gkSave', (ev) => {
        this.stats.recordSave(ev.teamId);
        this.recordPlayerTouch(ev.gkId);
      })
    );

    this.unsubscribes.push(
      this.bus.on('physics:collision', (ev) => {
        if (ev.kind === 'player' && ev.colliderId) {
          this.recordPlayerTouch(ev.colliderId);
        }
      })
    );
  }

  private recordPlayerTouch(playerId: string): void {
    const state = this.aiDirector.movement.getState(playerId);
    if (!state) return;
    if (this.config.format === '11v11' && this.phase === 'live') {
      const offside = this.offsideEvaluator.onPlayerTouch(state.id, state.spec.teamId);
      if (offside.isOffside && offside.spot) {
        const defendingTeam: 'home' | 'away' = state.spec.teamId === 'home' ? 'away' : 'home';
        this.blowWhistle('foul');
        this.showBanner('OFFSIDE', 'amber', 1.8);
        this.startSetPiece('free_kick', defendingTeam, new THREE.Vector3(offside.spot.x, 0, offside.spot.z), 6.0);
        return;
      }
    }
    this.lastTouchTeam = state.spec.teamId;
    this.lastTouchPlayerId = state.id;
    this.lastTouchPlayerName = state.spec.name;
  }

  /**
   * Resets the entire match cleanly for a brand-new fixture or instant Rematch.
   */
  public rematch(): void {
    this.stats.reset();
    this.aiDirector.setSideSwap(false);
    this.aiDirector.resetKickoff();
    this.referee?.resetForKickoff();
    this.markers?.hide();

    this.half = 1;
    this.elapsedHalfSec = 0;
    this.stoppageTimeSec = 0;
    this.totalElapsedSec = 0;
    this.kickoffTeam = 'home';
    this.lastTouchTeam = null;
    this.lastTouchPlayerId = null;
    this.lastTouchPlayerName = 'Unknown';
    this.activeSetPiece = null;
    this.advantage = null;
    this.shootout = null;
    this.yellowCardsByPlayer.clear();
    this.activePassTrack = null;
    this.offsideEvaluator.reset();
    this.stuckBallTimerSec = 0;
    this.setPieceKickGraceSec = 0;
    this.winner = null;

    this.positionPlayersForKickoff('home', true);
    this.ball.resetBall(new THREE.Vector3(0, BALL_RADIUS_M, 0));

    if (this.config.lineupIntroSec > 0) {
      this.setPhase('lineup_intro');
      this.phaseTimerSec = this.config.lineupIntroSec;
      this.showBanner(`${this.config.homeShortCode} vs ${this.config.awayShortCode}`, 'neutral', this.config.lineupIntroSec);
    } else {
      this.enterKickoff('home');
    }
  }

  public getPhase(): MatchPhase {
    return this.phase;
  }

  public getHalf(): MatchHalf {
    return this.half;
  }

  public getActiveSetPiece(): SetPieceState | null {
    return this.activeSetPiece;
  }

  public getAdvantageState(): AdvantageState | null {
    return this.advantage;
  }

  public startImmediatePenaltyShootout(): void {
    this.startPenaltyShootout();
  }

  public getShootoutState(): PenaltyShootoutState | null {
    return this.shootout;
  }

  public getLastTouchTeam(): 'home' | 'away' | null {
    return this.lastTouchTeam;
  }

  /**
   * Explicitly records a last-touch team (useful for deterministic set-piece QA drills).
   */
  public setLastTouchTeam(teamId: 'home' | 'away', playerId?: string): void {
    this.lastTouchTeam = teamId;
    if (playerId) {
      this.recordPlayerTouch(playerId);
    }
  }

  /**
   * Public hook to trigger a foul programmatically for E2E/unit testing.
   */
  public triggerFoul(payload: GameplayFoulPayload): void {
    this.handleFoulEvent(payload);
  }

  /**
   * Validates that a set-piece ball spot sits strictly on its FIFA / 5v5 regulation mark.
   */
  public validateRegulationSpot(
    kind: SetPieceKind,
    spot: THREE.Vector3,
    awardedTo: 'home' | 'away'
  ): boolean {
    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;
    const eps = 0.25;

    if (Math.abs(spot.y - BALL_RADIUS_M) > 0.05) return false;

    switch (kind) {
      case 'kickoff':
        return Math.hypot(spot.x, spot.z) <= 0.05;
      case 'corner_kick':
        return (
          Math.abs(Math.abs(spot.x) - (halfL - 0.15)) <= eps &&
          Math.abs(Math.abs(spot.z) - (halfW - 0.15)) <= eps
        );
      case 'goal_kick': {
        const ownGoalX = -this.aiDirector.getAttackDir(awardedTo) * halfL;
        const expectedX = ownGoalX + this.aiDirector.getAttackDir(awardedTo) * 4.2;
        return Math.abs(spot.x - expectedX) <= eps && Math.abs(spot.z) <= this.dims.goalWidth * 0.65;
      }
      case 'throw_in':
        return Math.abs(Math.abs(spot.z) - halfW) <= eps && Math.abs(spot.x) <= halfL - 0.3;
      case 'penalty_kick': {
        const attackDir = this.aiDirector.getAttackDir(awardedTo);
        const expectedX = attackDir * (halfL - 6.0);
        return Math.abs(spot.x - expectedX) <= 0.05 && Math.abs(spot.z) <= 0.05;
      }
      case 'free_kick':
        return Math.abs(spot.x) <= halfL - 0.5 && Math.abs(spot.z) <= halfW - 0.3;
    }
  }

  /**
   * Main fixed-timestep match rules tick. Runs alongside AIMatchDirector and PlayerControlBridge.
   */
  public update(dt: number, playerShadows: THREE.InstancedMesh | null = null): void {
    this.totalElapsedSec += dt;

    if (this.bannerTimerSec > 0) {
      this.bannerTimerSec = Math.max(0, this.bannerTimerSec - dt);
      if (this.bannerTimerSec === 0) {
        this.bannerText = null;
      }
    }

    if (this.setPieceKickGraceSec > 0) {
      this.setPieceKickGraceSec = Math.max(0, this.setPieceKickGraceSec - dt);
    }

    const allStates = this.aiDirector.movement.getAllStates();
    const carrierId = this.aiDirector.dribble.getCarrierId();

    // Always update the animated on-pitch referee
    this.referee?.update(dt, this.ball.position, allStates, carrierId);

    switch (this.phase) {
      case 'lineup_intro':
        this.lockBallAt(0, 0);
        this.syncPlayerVisualsOnly(dt, playerShadows);
        this.phaseTimerSec -= dt;
        if (this.phaseTimerSec <= 0) {
          this.enterKickoff(this.kickoffTeam);
        }
        break;

      case 'kickoff':
        this.updateKickoffPhase(dt, playerShadows);
        break;

      case 'live':
        this.updateLivePhase(dt, playerShadows);
        break;

      case 'goal_celebration':
        this.updateGoalCelebrationPhase(dt, playerShadows);
        break;

      case 'set_piece_setup':
        this.updateSetPieceSetupPhase(dt, playerShadows);
        break;

      case 'set_piece_ready':
        this.updateSetPieceReadyPhase(dt, playerShadows);
        break;

      case 'halftime':
        this.lockBallAt(0, 0);
        this.syncPlayerVisualsOnly(dt, playerShadows);
        this.phaseTimerSec -= dt;
        if (this.phaseTimerSec <= 0) {
          this.startSecondHalf();
        }
        break;

      case 'extra_time_break':
        this.lockBallAt(0, 0);
        this.syncPlayerVisualsOnly(dt, playerShadows);
        this.phaseTimerSec -= dt;
        if (this.phaseTimerSec <= 0) {
          this.startNextExtraTimeHalf();
        }
        break;

      case 'penalty_shootout':
        this.updatePenaltyShootoutPhase(dt, playerShadows);
        break;

      case 'fulltime':
        this.syncPlayerVisualsOnly(dt, playerShadows);
        this.markers?.hide();
        break;
    }
  }

  private setPhase(next: MatchPhase): void {
    const prev = this.phase;
    if (prev === next) return;
    this.phase = next;
    this.bus?.emit('match:phaseChanged', {
      from: prev,
      to: next,
      half: this.half,
      clockDisplay: this.formatClock(),
    });
  }

  private showBanner(text: string, accent: 'emerald' | 'amber' | 'neutral', durationSec: number): void {
    this.bannerText = text;
    this.bannerAccent = accent;
    this.bannerTimerSec = durationSec;
  }

  private blowWhistle(reason: 'kickoff' | 'foul' | 'goal' | 'halftime' | 'fulltime' | 'penalty' | 'out_of_bounds'): void {
    this.referee?.triggerSignal('whistle', 1.1);
    this.bus?.emit('match:whistle', { reason });
  }

  private enterKickoff(teamId: 'home' | 'away'): void {
    this.kickoffTeam = teamId;
    this.aiDirector.dribble.clearPossession(0.15);
    this.aiDirector.homeTactics.reset();
    this.aiDirector.awayTactics.reset();
    this.aiDirector.homeGK.reset();
    this.aiDirector.awayGK.reset();
    this.advantage = null;

    this.positionPlayersForKickoff(teamId, true);
    this.ball.resetBall(new THREE.Vector3(0, BALL_RADIUS_M, 0));

    const taker = this.selectSetPieceTaker(teamId, 'kickoff');
    if (taker && teamId === this.config.humanTeam && this.controlBridge) {
      this.controlBridge.switchPlayer('kickoff', taker.id);
    }

    this.activeSetPiece = {
      kind: 'kickoff',
      awardedTo: teamId,
      takerId: taker?.id ?? null,
      spot: new THREE.Vector3(0, BALL_RADIUS_M, 0),
      setupTimerSec: 0,
      setupDurationSec: 0,
      readyElapsedSec: 0,
      minOpponentDistanceM: 4.5,
    };

    this.setPhase('kickoff');
    this.blowWhistle('kickoff');
    this.showBanner('KICKOFF', 'emerald', 1.4);
    this.bus?.emit('match:setPiece', {
      kind: 'kickoff',
      teamId,
      spot: { x: 0, y: BALL_RADIUS_M, z: 0 },
    });
  }

  private updateKickoffPhase(dt: number, playerShadows: THREE.InstancedMesh | null): void {
    const sp = this.activeSetPiece;
    if (!sp) {
      this.setPhase('live');
      return;
    }

    sp.readyElapsedSec += dt;
    this.markers?.show(sp.spot, 'kickoff', sp.awardedTo, sp.minOpponentDistanceM, this.totalElapsedSec);

    // Allow human input to kick off immediately if human team has kickoff
    const isHumanTurn = sp.awardedTo === this.config.humanTeam && this.controlBridge !== null;
    if (isHumanTurn) {
      this.controlBridge.update(dt);
    }

    const ballMoved = Math.hypot(this.ball.position.x, this.ball.position.z) > 0.32 || this.ball.velocity.length() > 1.2;
    if (ballMoved) {
      this.activeSetPiece = null;
      this.markers?.hide();
      this.setPhase('live');
      return;
    }

    // AI kickoff (or human auto-kickoff watchdog after 2.4 s so match never stalls)
    const autoDelay = isHumanTurn ? 2.4 : 0.45;
    if (sp.readyElapsedSec >= autoDelay) {
      this.executeAutomaticSetPiece(sp);
      this.activeSetPiece = null;
      this.markers?.hide();
      this.setPhase('live');
      return;
    }

    this.syncPlayerVisualsOnly(dt, playerShadows);
  }

  private updateLivePhase(dt: number, playerShadows: THREE.InstancedMesh | null): void {
    this.markers?.hide();

    // Advance match clock
    this.elapsedHalfSec += dt;

    // Step human controls + AI match simulation
    if (this.controlBridge && this.config.humanTeam !== null) {
      this.controlBridge.update(dt);
    }
    this.aiDirector.update(dt, playerShadows);

    // Track possession stats
    const carrierId = this.aiDirector.dribble.getCarrierId();
    const carrier = carrierId ? this.aiDirector.movement.getState(carrierId) ?? null : null;
    if (carrier) {
      this.stats.recordPossession(carrier.spec.teamId, dt);
      this.recordPlayerTouch(carrier.id);
    } else if (this.lastTouchTeam) {
      this.stats.recordPossession(this.lastTouchTeam, dt * 0.35);
    }

    // Track pass completion
    if (this.activePassTrack) {
      this.activePassTrack.timerSec -= dt;
      if (carrier && carrier.id !== this.activePassTrack.passerId) {
        if (carrier.spec.teamId === this.activePassTrack.teamId) {
          this.stats.recordPassCompletion(this.activePassTrack.teamId);
        }
        this.activePassTrack = null;
    this.offsideEvaluator.reset();
      } else if (this.activePassTrack.timerSec <= 0) {
        this.activePassTrack = null;
    this.offsideEvaluator.reset();
      }
    }

    // Evaluate Advantage Rule window
    if (this.advantage?.active) {
      this.advantage.remainingSec -= dt;
      if (carrier && carrier.spec.teamId !== this.advantage.beneficiaryTeam) {
        // Advantage failed: opponent regained possession -> pull play back for original free kick!
        const adv = this.advantage;
        this.advantage = null;
        this.awardFreeKick(adv.beneficiaryTeam, adv.foulSpot, adv.severity === 'yellow_card', adv.offenderId);
        return;
      }
      if (this.advantage.remainingSec <= 0) {
        // Advantage played on successfully
        this.advantage = null;
      }
    }

    // Check Out-of-Bounds (only after brief grace period following a set-piece kick)
    if (this.setPieceKickGraceSec <= 0 && this.checkOutOfBounds()) {
      return;
    }

    // Stuck-ball watchdog (prevents ball deadlocks in corners or behind adboards)
    const moveDist = this.ball.position.distanceTo(this.lastBallPosCheck);
    if (moveDist < 0.04 && !carrier) {
      this.stuckBallTimerSec += dt;
      if (this.stuckBallTimerSec > 4.0) {
        this.stuckBallTimerSec = 0;
        const halfL = this.dims.playLength * 0.5;
        const halfW = this.dims.playWidth * 0.5;
        const clampedX = THREE.MathUtils.clamp(this.ball.position.x, -halfL + 2.0, halfL - 2.0);
        const clampedZ = THREE.MathUtils.clamp(this.ball.position.z, -halfW + 2.0, halfW - 2.0);
        this.ball.resetBall(new THREE.Vector3(clampedX, BALL_RADIUS_M, clampedZ));
      }
    } else {
      this.stuckBallTimerSec = 0;
      this.lastBallPosCheck.copy(this.ball.position);
    }

    // Check end of half / stoppage time whistle
    const regDuration = this.half <= 2 ? this.config.halfDurationSec : this.config.extraTimeHalfSec;
    if (this.elapsedHalfSec >= regDuration + this.stoppageTimeSec) {
      // Wait up to 1.5 s extra if a live shot is actively flying toward goal
      const ballFlyingFast = this.ball.velocity.length() > 14;
      if (!ballFlyingFast || this.elapsedHalfSec >= regDuration + this.stoppageTimeSec + 1.5) {
        this.handleEndOfHalf();
      }
    }
  }

  /**
   * Detects when the full ball crosses a touchline or goal line (excluding valid goals)
   * and awards a Throw-In, Corner Kick, or Goal Kick on the exact regulation mark.
   */
  private checkOutOfBounds(): boolean {
    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;
    const bx = this.ball.position.x;
    const by = this.ball.position.y;
    const bz = this.ball.position.z;
    const tol = BALL_RADIUS_M;

    // 1. Touchline out -> Throw-In / Kick-In
    if (Math.abs(bz) > halfW + tol) {
      const awardedTo: 'home' | 'away' = this.lastTouchTeam === 'home' ? 'away' : 'home';
      const clampedX = THREE.MathUtils.clamp(bx, -halfL + 0.8, halfL - 0.8);
      const spotZ = Math.sign(bz) * halfW;
      this.stoppageTimeSec = Math.min(18, this.stoppageTimeSec + 0.4);
      this.startSetPiece('throw_in', awardedTo, new THREE.Vector3(clampedX, BALL_RADIUS_M, spotZ), 3.0);
      return true;
    }

    // 2. Endline out (outside goal mouth or over crossbar) -> Corner Kick or Goal Kick
    if (Math.abs(bx) > halfL + tol) {
      const inGoalMouth = Math.abs(bz) < this.dims.goalWidth * 0.5 - BALL_RADIUS_M && by < this.dims.goalHeight - BALL_RADIUS_M;
      if (inGoalMouth) {
        // BallPhysicsEngine handles goal detection and emits physics:goal
        return false;
      }

      const endSign: 1 | -1 = bx >= 0 ? 1 : -1;
      // Which team defends this endline?
      const homeAttackDir = this.aiDirector.getAttackDir('home');
      const defendingTeam: 'home' | 'away' = endSign === -homeAttackDir ? 'home' : 'away';
      const attackingTeam: 'home' | 'away' = defendingTeam === 'home' ? 'away' : 'home';

      if (this.lastTouchTeam === defendingTeam) {
        // Corner Kick for attacking team at nearest corner arc
        const cornerZSign = bz >= 0 ? 1 : -1;
        const spot = new THREE.Vector3(
          endSign * (halfL - 0.15),
          BALL_RADIUS_M,
          cornerZSign * (halfW - 0.15)
        );
        this.stats.recordCorner(attackingTeam);
        this.stoppageTimeSec = Math.min(18, this.stoppageTimeSec + 0.6);
        this.startSetPiece('corner_kick', attackingTeam, spot, 4.5);
        return true;
      } else {
        // Goal Kick for defending team on their goal-area mark
        const outDir = this.aiDirector.getAttackDir(defendingTeam);
        const spotX = endSign * halfL + outDir * 4.2;
        const spotZ = (bz >= 0 ? 1 : -1) * Math.min(1.8, this.dims.goalWidth * 0.4);
        this.stoppageTimeSec = Math.min(18, this.stoppageTimeSec + 0.5);
        this.startSetPiece('goal_kick', defendingTeam, new THREE.Vector3(spotX, BALL_RADIUS_M, spotZ), 5.0);
        return true;
      }
    }

    return false;
  }

  private handleFoulEvent(ev: GameplayFoulPayload): void {
    if (this.phase !== 'live' || ev.severity === 'none') return;

    const offender = this.aiDirector.movement.getState(ev.offenderId);
    const victim = this.aiDirector.movement.getState(ev.victimId);
    if (!offender || !victim || offender.spec.teamId === victim.spec.teamId) return;

    const foulTeam = offender.spec.teamId;
    const beneficiaryTeam = victim.spec.teamId;
    const isYellow = ev.severity === 'yellow_card';

    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;
    const foulSpot = new THREE.Vector3(
      THREE.MathUtils.clamp(ev.position.x, -halfL + 1.0, halfL - 1.0),
      BALL_RADIUS_M,
      THREE.MathUtils.clamp(ev.position.z, -halfW + 0.6, halfW - 0.6)
    );

    // Check if foul occurred inside the offending team's own penalty area -> Penalty Kick!
    const offenderOwnGoalSign = -this.aiDirector.getAttackDir(foulTeam);
    const inPenaltyBox =
      Math.sign(foulSpot.x) === offenderOwnGoalSign &&
      Math.abs(foulSpot.x) >= halfL - 7.5 &&
      Math.abs(foulSpot.z) <= 6.8;

    if (inPenaltyBox) {
      this.stats.recordFoul(foulTeam, isYellow);
      if (isYellow) this.recordYellowCard(offender.id);
      this.stoppageTimeSec = Math.min(18, this.stoppageTimeSec + 1.2);
      const attackDir = this.aiDirector.getAttackDir(beneficiaryTeam);
      const penSpot = new THREE.Vector3(attackDir * (halfL - 6.0), BALL_RADIUS_M, 0);
      this.referee?.triggerSignal(isYellow ? 'card_yellow' : 'whistle', 1.4);
      this.blowWhistle('penalty');
      this.startSetPiece('penalty_kick', beneficiaryTeam, penSpot, 5.5);
      return;
    }

    // Advantage Rule check: if beneficiary team retains possession outside the box, play on for 2.4 s
    const carrierId = this.aiDirector.dribble.getCarrierId();
    const carrier = carrierId ? this.aiDirector.movement.getState(carrierId) : null;
    const beneficiaryHasBall = carrier?.spec.teamId === beneficiaryTeam;

    if (beneficiaryHasBall) {
      this.advantage = {
        active: true,
        beneficiaryTeam,
        offenderId: offender.id,
        victimId: victim.id,
        foulSpot,
        severity: isYellow ? 'yellow_card' : 'free_kick',
        remainingSec: 2.4,
      };
      this.referee?.triggerSignal('advantage', 1.6);
      this.showBanner('ADVANTAGE', 'emerald', 1.5);
      return;
    }

    this.awardFreeKick(beneficiaryTeam, foulSpot, isYellow, offender.id);
  }

  private awardFreeKick(
    beneficiaryTeam: 'home' | 'away',
    foulSpot: THREE.Vector3,
    isYellow: boolean,
    offenderId: string
  ): void {
    const foulTeam: 'home' | 'away' = beneficiaryTeam === 'home' ? 'away' : 'home';
    this.stats.recordFoul(foulTeam, isYellow);
    if (isYellow) {
      this.recordYellowCard(offenderId);
      this.referee?.triggerSignal('card_yellow', 1.5);
    } else {
      this.referee?.triggerSignal(beneficiaryTeam === 'home' ? 'point_home' : 'point_away', 1.2);
    }
    this.stoppageTimeSec = Math.min(18, this.stoppageTimeSec + 0.9);
    this.blowWhistle('foul');
    this.startSetPiece('free_kick', beneficiaryTeam, foulSpot, 5.0);
  }

  private recordYellowCard(playerId: string): void {
    const count = (this.yellowCardsByPlayer.get(playerId) ?? 0) + 1;
    this.yellowCardsByPlayer.set(playerId, count);
  }

  private startSetPiece(
    kind: SetPieceKind,
    awardedTo: 'home' | 'away',
    spot: THREE.Vector3,
    minOpponentDistanceM: number
  ): void {
    this.aiDirector.dribble.clearPossession(0.25);
    this.advantage = null;
    this.ball.resetBall(spot);

    const taker = this.selectSetPieceTaker(awardedTo, kind);
    this.computeSetPieceFormations(kind, awardedTo, spot, taker?.id ?? null, minOpponentDistanceM);

    if (taker && awardedTo === this.config.humanTeam && this.controlBridge) {
      this.controlBridge.switchPlayer('kickoff', taker.id);
    }

    this.activeSetPiece = {
      kind,
      awardedTo,
      takerId: taker?.id ?? null,
      spot: spot.clone(),
      setupTimerSec: 0,
      setupDurationSec: this.config.setPieceSetupSec,
      readyElapsedSec: 0,
      minOpponentDistanceM,
    };

    const labels: Record<SetPieceKind, string> = {
      kickoff: 'KICKOFF',
      throw_in: 'THROW-IN',
      corner_kick: 'CORNER KICK',
      goal_kick: 'GOAL KICK',
      free_kick: 'FREE KICK',
      penalty_kick: 'PENALTY KICK',
    };
    const teamCode = awardedTo === 'home' ? this.config.homeShortCode : this.config.awayShortCode;
    this.showBanner(`${labels[kind]} · ${teamCode}`, awardedTo === 'home' ? 'emerald' : 'amber', 1.7);

    if (kind === 'throw_in' || kind === 'corner_kick' || kind === 'goal_kick') {
      this.blowWhistle('out_of_bounds');
    }

    this.setPhase('set_piece_setup');
    this.bus?.emit('match:setPiece', {
      kind,
      teamId: awardedTo,
      spot: { x: spot.x, y: spot.y, z: spot.z },
    });
  }

  private updateSetPieceSetupPhase(dt: number, playerShadows: THREE.InstancedMesh | null): void {
    const sp = this.activeSetPiece;
    if (!sp) {
      this.setPhase('live');
      return;
    }

    sp.setupTimerSec += dt;
    const t = Math.min(1, sp.setupTimerSec / Math.max(0.01, sp.setupDurationSec));
    const smoothT = t * t * (3 - 2 * t);

    for (const state of this.aiDirector.movement.getAllStates()) {
      const start = this.setPieceStartPositions.get(state.id);
      const target = this.setPieceTargetPositions.get(state.id);
      if (start && target) {
        state.position.lerpVectors(start, target, smoothT);
        state.velocity.set(0, 0, 0);
        const dx = sp.spot.x - state.position.x;
        const dz = sp.spot.z - state.position.z;
        if (Math.hypot(dx, dz) > 0.1) {
          state.facingYawRad = Math.atan2(dx, dz);
        }
      }
    }

    this.lockBallAt(sp.spot.x, sp.spot.z);
    this.markers?.show(sp.spot, sp.kind, sp.awardedTo, sp.minOpponentDistanceM, this.totalElapsedSec);
    this.syncPlayerVisualsOnly(dt, playerShadows);

    if (t >= 1) {
      this.setPhase('set_piece_ready');
    }
  }

  private updateSetPieceReadyPhase(dt: number, playerShadows: THREE.InstancedMesh | null): void {
    const sp = this.activeSetPiece;
    if (!sp) {
      this.setPhase('live');
      return;
    }

    sp.readyElapsedSec += dt;
    this.markers?.show(sp.spot, sp.kind, sp.awardedTo, sp.minOpponentDistanceM, this.totalElapsedSec);

    const isHumanTurn = sp.awardedTo === this.config.humanTeam && this.controlBridge !== null;
    if (isHumanTurn) {
      this.controlBridge.update(dt);
    }

    const ballMoved =
      Math.hypot(this.ball.position.x - sp.spot.x, this.ball.position.z - sp.spot.z) > 0.35 ||
      this.ball.velocity.length() > 1.4;

    if (ballMoved) {
      this.setPieceKickGraceSec = 0.45;
      this.activeSetPiece = null;
      this.markers?.hide();
      this.setPhase('live');
      return;
    }

    const autoDelay = isHumanTurn ? 2.6 : 0.45;
    if (sp.readyElapsedSec >= autoDelay) {
      this.executeAutomaticSetPiece(sp);
      this.setPieceKickGraceSec = 0.45;
      this.activeSetPiece = null;
      this.markers?.hide();
      this.setPhase('live');
      return;
    }

    this.lockBallAt(sp.spot.x, sp.spot.z);
    this.syncPlayerVisualsOnly(dt, playerShadows);
  }

  private executeAutomaticSetPiece(sp: SetPieceState): void {
    const taker = sp.takerId ? this.aiDirector.movement.getState(sp.takerId) : this.selectSetPieceTaker(sp.awardedTo, sp.kind);
    if (!taker) return;

    const attackDir = this.aiDirector.getAttackDir(sp.awardedTo);
    const halfL = this.dims.playLength * 0.5;
    const allStates = this.aiDirector.movement.getAllStates();
    const teammates = allStates.filter((p) => p.spec.teamId === sp.awardedTo && p.id !== taker.id && p.spec.role !== 'GK');

    // Default inward aim vector
    let aim = new THREE.Vector3(attackDir, 0, -Math.sign(sp.spot.z || 0.01) * 0.3).normalize();
    let profile: 'ground_pass' | 'lofted_pass' | 'cross' | 'curled_shot' | 'power_shot' = 'ground_pass';
    let power = 0.55;
    let curl = 0;

    if (sp.kind === 'penalty_kick') {
      const targetZ = (Math.sin(this.totalElapsedSec * 17.3) >= 0 ? 1 : -1) * (this.dims.goalWidth * 0.34);
      aim = new THREE.Vector3(attackDir * halfL - sp.spot.x, 0, targetZ - sp.spot.z).normalize();
      profile = 'power_shot';
      power = 0.82;
    } else if (sp.kind === 'corner_kick') {
      const targetX = attackDir * (halfL - 5.5);
      aim = new THREE.Vector3(targetX - sp.spot.x, 0, -sp.spot.z * 0.9).normalize();
      profile = 'cross';
      power = 0.68;
      curl = sp.spot.z >= 0 ? 0.65 : -0.65;
    } else if (sp.kind === 'goal_kick') {
      const targetMate = teammates[0];
      if (targetMate) {
        aim = new THREE.Vector3(targetMate.position.x - sp.spot.x, 0, targetMate.position.z - sp.spot.z).normalize();
      } else {
        aim = new THREE.Vector3(attackDir, 0, 0).normalize();
      }
      profile = 'lofted_pass';
      power = 0.58;
    } else if (sp.kind === 'free_kick') {
      const distToGoal = Math.hypot(attackDir * halfL - sp.spot.x, sp.spot.z);
      if (distToGoal < 16) {
        aim = new THREE.Vector3(attackDir * halfL - sp.spot.x, 0, -sp.spot.z * 0.35).normalize();
        profile = 'curled_shot';
        power = 0.76;
        curl = sp.spot.z >= 0 ? 0.7 : -0.7;
      } else if (teammates[0]) {
        aim = new THREE.Vector3(teammates[0].position.x - sp.spot.x, 0, teammates[0].position.z - sp.spot.z).normalize();
        profile = 'ground_pass';
        power = 0.6;
      }
    } else if (teammates[0]) {
      // kickoff or throw_in -> clean pass to nearest open teammate
      let nearest = teammates[0];
      let bestD = Infinity;
      for (const m of teammates) {
        const d = Math.hypot(m.position.x - sp.spot.x, m.position.z - sp.spot.z);
        if (d < bestD) {
          bestD = d;
          nearest = m;
        }
      }
      aim = new THREE.Vector3(nearest.position.x - sp.spot.x, 0, nearest.position.z - sp.spot.z).normalize();
      profile = 'ground_pass';
      power = sp.kind === 'kickoff' ? 0.42 : 0.54;
    }

    taker.facingYawRad = Math.atan2(aim.x, aim.z);
    this.aiDirector.dribble.clearPossession(0.28, taker.id);
    this.aiDirector.kickSolver.executeKick(taker, this.ball, {
      profile,
      aimDirection: aim,
      power,
      curl,
      immediate: true,
    });
    this.recordPlayerTouch(taker.id);
  }

  private handleGoalScored(goalSide: -1 | 1): void {
    // Handle penalty shootout goal separately
    if (this.phase === 'penalty_shootout' && this.shootout?.active && this.shootout.inFlight) {
      this.resolveShootoutAttempt(true);
      return;
    }

    if (this.phase !== 'live') return;

    // Determine scoring team accounting for halftime side swap
    const homeAttackDir = this.aiDirector.getAttackDir('home');
    const scoringTeam: 'home' | 'away' = goalSide === homeAttackDir ? 'home' : 'away';
    const concedingTeam: 'home' | 'away' = scoringTeam === 'home' ? 'away' : 'home';

    const scorerId = this.lastTouchTeam === scoringTeam ? this.lastTouchPlayerId : null;
    const scorerName = this.lastTouchTeam === scoringTeam ? this.lastTouchPlayerName : (scoringTeam === 'home' ? this.config.homeShortCode : this.config.awayShortCode);
    const minute = this.getDisplayMinute();
    const isPenalty = this.activeSetPiece?.kind === 'penalty_kick';

    this.stats.recordGoal(scoringTeam, scorerId, scorerName, minute, this.half, isPenalty);
    this.stoppageTimeSec = Math.min(18, this.stoppageTimeSec + 1.5);
    this.advantage = null;
    this.kickoffTeam = concedingTeam;

    // Trigger celebration animation on scorer & teammates
    const anims = this.aiDirector.getAnimControllers();
    const allStates = this.aiDirector.movement.getAllStates();
    if (anims) {
      for (let i = 0; i < allStates.length; i++) {
        const s = allStates[i]!;
        if (s.spec.teamId === scoringTeam && anims[i]) {
          anims[i]!.playAction('celebrate');
        }
      }
    }

    const snap = this.stats.getSnapshot();
    this.blowWhistle('goal');
    this.showBanner(`GOAL! ${scorerName.toUpperCase()}`, scoringTeam === 'home' ? 'emerald' : 'amber', this.config.celebrationSec);
    this.setPhase('goal_celebration');
    this.phaseTimerSec = this.config.celebrationSec;

    this.bus?.emit('match:goal', {
      scoringTeam,
      scorerId,
      scorerName,
      minute,
      homeScore: snap.home.goals,
      awayScore: snap.away.goals,
      isPenalty,
    });
  }

  private updateGoalCelebrationPhase(dt: number, playerShadows: THREE.InstancedMesh | null): void {
    this.phaseTimerSec -= dt;
    this.syncPlayerVisualsOnly(dt, playerShadows);
    if (this.phaseTimerSec <= 0) {
      this.enterKickoff(this.kickoffTeam);
    }
  }

  private handleEndOfHalf(): void {
    const snap = this.stats.getSnapshot();

    if (this.half === 1) {
      this.blowWhistle('halftime');
      this.setPhase('halftime');
      this.phaseTimerSec = this.config.halftimeBreakSec;
      this.showBanner('HALF TIME', 'neutral', this.config.halftimeBreakSec);
      return;
    }

    if (this.half === 2) {
      const tied = snap.home.goals === snap.away.goals;
      if (tied && this.config.allowExtraTime) {
        this.blowWhistle('halftime');
        this.half = 3;
        this.setPhase('extra_time_break');
        this.phaseTimerSec = 1.6;
        this.showBanner('EXTRA TIME', 'amber', 1.6);
        return;
      }
      if (tied && this.config.penaltiesOnDraw) {
        this.startPenaltyShootout();
        return;
      }
      this.finishMatch(false);
      return;
    }

    if (this.half === 3) {
      this.blowWhistle('halftime');
      this.half = 4;
      this.setPhase('extra_time_break');
      this.phaseTimerSec = 1.4;
      this.showBanner('ET HALF TIME', 'neutral', 1.4);
      return;
    }

    // End of ET2
    if (snap.home.goals === snap.away.goals) {
      this.startPenaltyShootout();
    } else {
      this.finishMatch(false);
    }
  }

  private startSecondHalf(): void {
    this.half = 2;
    this.elapsedHalfSec = 0;
    this.stoppageTimeSec = 0;
    // Regulation halftime side swap!
    this.aiDirector.setSideSwap(true);
    this.enterKickoff('away');
  }

  private startNextExtraTimeHalf(): void {
    this.elapsedHalfSec = 0;
    this.stoppageTimeSec = 0;
    this.aiDirector.setSideSwap(this.half === 4);
    this.enterKickoff(this.half === 3 ? 'home' : 'away');
  }

  private startPenaltyShootout(): void {
    this.half = 5;
    this.aiDirector.setSideSwap(false);
    this.shootout = {
      active: true,
      round: 1,
      turnTeam: 'home',
      homeScore: 0,
      awayScore: 0,
      homeTaken: 0,
      awayTaken: 0,
      attempts: [],
      shotTimerSec: 0,
      inFlight: false,
      kickerId: null,
      keeperId: null,
      winner: null,
    };
    this.setPhase('penalty_shootout');
    this.showBanner('PENALTY SHOOTOUT', 'amber', 2.0);
    this.setupNextShootoutKick();
  }

  private setupNextShootoutKick(): void {
    const so = this.shootout;
    if (!so) return;

    const halfL = this.dims.playLength * 0.5;
    const penSpot = new THREE.Vector3(halfL - 6.0, BALL_RADIUS_M, 0);
    this.ball.resetBall(penSpot);

    const all = this.aiDirector.movement.getAllStates();
    const takers = all.filter((p) => p.spec.teamId === so.turnTeam && p.spec.role !== 'GK');
    const taker = takers[(so.round - 1) % Math.max(1, takers.length)] ?? all[0]!;
    const keeperTeam: 'home' | 'away' = so.turnTeam === 'home' ? 'away' : 'home';
    const keeper = all.find((p) => p.spec.teamId === keeperTeam && p.spec.role === 'GK') ?? all[0]!;

    so.kickerId = taker.id;
    so.keeperId = keeper.id;
    so.inFlight = false;
    so.shotTimerSec = 0;

    // Position kicker behind spot, keeper on East goal line, others at center circle
    for (const s of all) {
      s.velocity.set(0, 0, 0);
      if (s.id === taker.id) {
        s.position.set(penSpot.x - 1.3, 0, 0);
        s.facingYawRad = Math.PI / 2;
      } else if (s.id === keeper.id) {
        s.position.set(halfL - 0.5, 0, 0);
        s.facingYawRad = -Math.PI / 2;
      } else {
        s.position.set(-2 + (s.spec.number % 5) * 0.8, 0, (s.spec.teamId === 'home' ? -3 : 3));
        s.facingYawRad = Math.PI / 2;
      }
    }
  }

  private updatePenaltyShootoutPhase(dt: number, playerShadows: THREE.InstancedMesh | null): void {
    const so = this.shootout;
    if (!so || !so.active) return;

    so.shotTimerSec += dt;
    const halfL = this.dims.playLength * 0.5;
    const penSpot = new THREE.Vector3(halfL - 6.0, BALL_RADIUS_M, 0);
    this.markers?.show(penSpot, 'penalty_kick', so.turnTeam, 4.0, this.totalElapsedSec);

    if (!so.inFlight && so.shotTimerSec >= 0.75) {
      so.inFlight = true;
      so.shotTimerSec = 0;
      const taker = so.kickerId ? this.aiDirector.movement.getState(so.kickerId) : null;
      const keeper = so.keeperId ? this.aiDirector.movement.getState(so.keeperId) : null;

      if (taker) {
        // Deterministic varied corner targeting based on round & team
        const seed = so.round * 3 + (so.turnTeam === 'home' ? 1 : 2);
        const cornerSign = seed % 2 === 0 ? 1 : -1;
        const aimZ = cornerSign * (this.dims.goalWidth * 0.36);
        const aim = new THREE.Vector3(halfL - penSpot.x, 0, aimZ).normalize();
        this.aiDirector.kickSolver.executeKick(taker, this.ball, {
          profile: 'power_shot',
          aimDirection: aim,
          power: 0.78 + (seed % 3) * 0.05,
          immediate: true,
        });

        // Keeper dives (guesses right ~40% of the time for realistic shootout drama)
        if (keeper) {
          const diveRight = seed % 5 === 0 ? cornerSign : -cornerSign;
          keeper.position.z = diveRight * (this.dims.goalWidth * 0.34);
        }
      }
    } else if (so.inFlight) {
      // Check if ball missed / was saved / stopped after 1.6 s
      const outWide = Math.abs(this.ball.position.x) > halfL + 0.5 && Math.abs(this.ball.position.z) > this.dims.goalWidth * 0.5;
      const keeper = so.keeperId ? this.aiDirector.movement.getState(so.keeperId) ?? null : null;
      const saved =
        keeper !== null &&
        Math.hypot(this.ball.position.x - keeper.position.x, this.ball.position.z - keeper.position.z) < 0.75 &&
        this.ball.position.x < halfL - 0.1;

      if (saved) {
        this.ball.velocity.x *= -0.35;
        this.resolveShootoutAttempt(false);
      } else if (outWide || so.shotTimerSec > 1.65) {
        this.resolveShootoutAttempt(false);
      }
    }

    this.syncPlayerVisualsOnly(dt, playerShadows);
  }

  private resolveShootoutAttempt(scored: boolean): void {
    const so = this.shootout;
    if (!so || !so.inFlight) return;
    so.inFlight = false;

    so.attempts.push({
      round: so.round,
      teamId: so.turnTeam,
      kickerId: so.kickerId ?? 'unknown',
      scored,
    });

    if (so.turnTeam === 'home') {
      so.homeTaken += 1;
      if (scored) so.homeScore += 1;
    } else {
      so.awayTaken += 1;
      if (scored) so.awayScore += 1;
    }

    // Check mathematical clinching in 5-round shootout + sudden death
    const maxRegRounds = 5;
    if (so.homeTaken <= maxRegRounds && so.awayTaken <= maxRegRounds) {
      const homeRem = maxRegRounds - so.homeTaken;
      const awayRem = maxRegRounds - so.awayTaken;
      if (so.homeScore > so.awayScore + awayRem) {
        so.winner = 'home';
      } else if (so.awayScore > so.homeScore + homeRem) {
        so.winner = 'away';
      }
    } else if (so.homeTaken === so.awayTaken && so.homeScore !== so.awayScore) {
      so.winner = so.homeScore > so.awayScore ? 'home' : 'away';
    }

    if (so.winner) {
      so.active = false;
      this.markers?.hide();
      this.finishMatch(true);
      return;
    }

    if (so.turnTeam === 'home') {
      so.turnTeam = 'away';
    } else {
      so.turnTeam = 'home';
      so.round += 1;
    }
    this.setupNextShootoutKick();
  }

  private finishMatch(decidedByPenalties: boolean): void {
    const snap = this.stats.getSnapshot();
    if (decidedByPenalties && this.shootout?.winner) {
      this.winner = this.shootout.winner;
    } else if (snap.home.goals > snap.away.goals) {
      this.winner = 'home';
    } else if (snap.away.goals > snap.home.goals) {
      this.winner = 'away';
    } else {
      this.winner = 'draw';
    }

    this.blowWhistle('fulltime');
    this.markers?.hide();
    this.setPhase('fulltime');
    this.showBanner('FULL TIME', 'emerald', 4.0);

    this.bus?.emit('match:fulltime', {
      homeScore: snap.home.goals,
      awayScore: snap.away.goals,
      winner: this.winner,
      decidedByPenalties,
    });
  }

  private selectSetPieceTaker(teamId: 'home' | 'away', kind: SetPieceKind): PlayerKinematicState | null {
    const teamPlayers = this.aiDirector.movement
      .getAllStates()
      .filter((p) => p.spec.teamId === teamId);
    if (teamPlayers.length === 0) return null;

    if (kind === 'goal_kick') {
      return teamPlayers.find((p) => p.spec.role === 'GK') ?? teamPlayers[0]!;
    }
    if (kind === 'kickoff' || kind === 'penalty_kick') {
      return teamPlayers.find((p) => p.spec.role === 'FWD') ?? teamPlayers.find((p) => p.spec.role !== 'GK') ?? teamPlayers[0]!;
    }
    // Corner, free kick, throw-in -> MID or FWD
    return teamPlayers.find((p) => p.spec.role === 'MID') ?? teamPlayers.find((p) => p.spec.role !== 'GK') ?? teamPlayers[0]!;
  }

  private positionPlayersForKickoff(kickoffTeam: 'home' | 'away', immediate: boolean): void {
    const halfL = this.dims.playLength * 0.5;
    const allStates = this.aiDirector.movement.getAllStates();

    for (const s of allStates) {
      const attackDir = this.aiDirector.getAttackDir(s.spec.teamId);
      // Own half is -attackDir side of X = 0
      const ownSign = -attackDir;
      let tx = ownSign * 6;
      let tz = s.spec.spawnPosition[2];

      if (s.spec.role === 'GK') {
        tx = ownSign * (halfL - 2.0);
        tz = 0;
      } else if (s.spec.role === 'DEF') {
        tx = ownSign * (halfL * 0.52);
        tz = s.spec.spawnPosition[2] * 0.85;
      } else if (s.spec.role === 'MID') {
        tx = ownSign * (halfL * 0.28);
        tz = s.spec.spawnPosition[2] * 0.9;
      } else if (s.spec.role === 'FWD') {
        tx = s.spec.teamId === kickoffTeam ? ownSign * 0.95 : ownSign * 5.2;
        tz = 0;
      }

      if (immediate) {
        s.position.set(tx, 0, tz);
        s.velocity.set(0, 0, 0);
        s.facingYawRad = attackDir === 1 ? Math.PI / 2 : -Math.PI / 2;
        s.actionLock = 'none';
        s.actionLockTimer = 0;
        s.hasPossession = false;
      }
    }
  }

  private computeSetPieceFormations(
    kind: SetPieceKind,
    awardedTo: 'home' | 'away',
    spot: THREE.Vector3,
    takerId: string | null,
    minOppDist: number
  ): void {
    this.setPieceStartPositions.clear();
    this.setPieceTargetPositions.clear();

    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;
    const attackDir = this.aiDirector.getAttackDir(awardedTo);

    for (const s of this.aiDirector.movement.getAllStates()) {
      this.setPieceStartPositions.set(s.id, s.position.clone());

      let target = s.position.clone();
      if (s.id === takerId) {
        // Place taker right behind the regulation spot
        const backX = kind === 'throw_in' ? 0 : -attackDir * 0.85;
        const backZ = kind === 'throw_in' ? Math.sign(spot.z || 1) * 0.55 : 0;
        target.set(
          THREE.MathUtils.clamp(spot.x + backX, -halfL + 0.3, halfL - 0.3),
          0,
          THREE.MathUtils.clamp(spot.z + backZ, -halfW - 0.7, halfW + 0.7)
        );
      } else if (s.spec.role === 'GK') {
        const gkOwnGoalSign = -this.aiDirector.getAttackDir(s.spec.teamId);
        target.set(gkOwnGoalSign * (halfL - 1.2), 0, 0);
      } else if (kind === 'penalty_kick') {
        // Everyone else outside the penalty box
        target.set(attackDir * (halfL - 9.5), 0, (s.spec.teamId === awardedTo ? -2.5 : 2.5) + (s.spec.number % 3) * 1.4);
      } else {
        // Push opponents back to regulation minimum distance
        if (s.spec.teamId !== awardedTo) {
          const dx = s.position.x - spot.x;
          const dz = s.position.z - spot.z;
          const dist = Math.hypot(dx, dz);
          if (dist < minOppDist + 0.5) {
            const nx = dist > 0.1 ? dx / dist : attackDir;
            const nz = dist > 0.1 ? dz / dist : 0;
            target.set(
              THREE.MathUtils.clamp(spot.x + nx * (minOppDist + 0.8), -halfL + 1.5, halfL - 1.5),
              0,
              THREE.MathUtils.clamp(spot.z + nz * (minOppDist + 0.8), -halfW + 1.2, halfW - 1.2)
            );
          }
        } else {
          // Support teammate moves into a clean passing lane ~7 m away
          const supportX = THREE.MathUtils.clamp(spot.x + attackDir * 6.5, -halfL + 2.5, halfL - 2.5);
          const supportZ = THREE.MathUtils.clamp(spot.z * 0.4 + (s.spec.number % 2 === 0 ? 4.2 : -4.2), -halfW + 2.0, halfW - 2.0);
          target.set(supportX, 0, supportZ);
        }
      }

      this.setPieceTargetPositions.set(s.id, target);
    }
  }

  private lockBallAt(x: number, z: number): void {
    this.ball.position.set(x, BALL_RADIUS_M, z);
    this.ball.prevPosition.set(x, BALL_RADIUS_M, z);
    this.ball.velocity.set(0, 0, 0);
    this.ball.angularVelocity.set(0, 0, 0);
  }

  private syncPlayerVisualsOnly(dt: number, playerShadows: THREE.InstancedMesh | null): void {
    const handles = this.aiDirector.getHandles();
    const anims = this.aiDirector.getAnimControllers();
    if (!handles) return;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < handles.length; i++) {
      const h = handles[i]!;
      const s = this.aiDirector.movement.getState(h.spec.id);
      if (!s) continue;
      h.root.position.copy(s.position);
      h.root.rotation.y = s.facingYawRad;
      anims?.[i]?.update(dt, {
        velocityX: s.velocity.x,
        velocityZ: s.velocity.z,
        facingYawRad: s.facingYawRad,
        forwardAccel: 0,
        yawRateRadPerSec: 0,
        isDribbling: false,
        isSprinting: false,
        ballWorldPos: this.ball.position,
      });
      if (playerShadows) {
        dummy.position.set(s.position.x, 0.011, s.position.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        const scale = 0.85 + (h.spec.appearance.weightKg - 65) * 0.004;
        dummy.scale.set(scale, scale, 1);
        dummy.updateMatrix();
        playerShadows.setMatrixAt(i, dummy.matrix);
      }
    }
    if (playerShadows) {
      playerShadows.instanceMatrix.needsUpdate = true;
    }
  }

  private getDisplayMinute(): number {
    if (this.half === 1) {
      return Math.min(45, Math.floor((this.elapsedHalfSec / Math.max(1, this.config.halfDurationSec)) * 45) + 1);
    }
    if (this.half === 2) {
      return Math.min(90, 45 + Math.floor((this.elapsedHalfSec / Math.max(1, this.config.halfDurationSec)) * 45) + 1);
    }
    if (this.half === 3) {
      return Math.min(105, 90 + Math.floor((this.elapsedHalfSec / Math.max(1, this.config.extraTimeHalfSec)) * 15) + 1);
    }
    if (this.half === 4) {
      return Math.min(120, 105 + Math.floor((this.elapsedHalfSec / Math.max(1, this.config.extraTimeHalfSec)) * 15) + 1);
    }
    return 120;
  }

  private formatClock(): string {
    const regDur = this.half <= 2 ? this.config.halfDurationSec : this.config.extraTimeHalfSec;
    const baseMin = this.half === 1 ? 0 : this.half === 2 ? 45 : this.half === 3 ? 90 : 105;
    const halfSpanMin = this.half <= 2 ? 45 : 15;
    const clampedElapsed = Math.min(this.elapsedHalfSec, regDur);
    const totalMatchSec = baseMin * 60 + (clampedElapsed / Math.max(1, regDur)) * halfSpanMin * 60;
    const mins = Math.floor(totalMatchSec / 60);
    const secs = Math.floor(totalMatchSec % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  private getHalfLabel(): string {
    switch (this.half) {
      case 1: return '1ST HALF';
      case 2: return '2ND HALF';
      case 3: return 'ET 1';
      case 4: return 'ET 2';
      case 5: return 'PENALTIES';
    }
  }

  public getSnapshot(): MatchSnapshot {
    const statsSnap = this.stats.getSnapshot();
    const stoppageMin = Math.min(4, Math.ceil(this.stoppageTimeSec / 3.5));

    return {
      phase: this.phase,
      half: this.half,
      halfLabel: this.getHalfLabel(),
      elapsedHalfSec: this.elapsedHalfSec,
      stoppageTimeSec: this.stoppageTimeSec,
      stoppageMinutesDisplay: stoppageMin,
      clockDisplay: this.formatClock(),
      homeScore: statsSnap.home.goals,
      awayScore: statsSnap.away.goals,
      sidesSwapped: this.aiDirector.isSidesSwapped(),
      activeSetPiece: this.activeSetPiece
        ? {
            kind: this.activeSetPiece.kind,
            awardedTo: this.activeSetPiece.awardedTo,
            spot: {
              x: this.activeSetPiece.spot.x,
              y: this.activeSetPiece.spot.y,
              z: this.activeSetPiece.spot.z,
            },
            setupRemainingSec: Math.max(0, this.activeSetPiece.setupDurationSec - this.activeSetPiece.setupTimerSec),
          }
        : null,
      advantageActive: this.advantage?.active ?? false,
      advantageTeam: this.advantage?.active ? this.advantage.beneficiaryTeam : null,
      bannerText: this.bannerText,
      bannerAccent: this.bannerAccent,
      shootout: this.shootout
        ? {
            active: this.shootout.active,
            round: this.shootout.round,
            homeScore: this.shootout.homeScore,
            awayScore: this.shootout.awayScore,
            turnTeam: this.shootout.turnTeam,
            winner: this.shootout.winner,
          }
        : null,
      winner: this.winner,
      stats: statsSnap,
    };
  }

  public dispose(): void {
    for (const off of this.unsubscribes) off();
    this.unsubscribes = [];
    this.markers?.hide();
  }
}
