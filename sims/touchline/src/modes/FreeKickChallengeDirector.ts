import * as THREE from 'three';
import { AIMatchDirector } from '../ai/AIMatchDirector';
import { EventBus, GameEventMap } from '../core/EventBus';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { BALL_RADIUS_M } from '../physics/PhysicsConstants';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { FreeKickChallengeState, FreeKickRoundSpec } from './GameModeTypes';

/**
 * 5-round progressive Free Kick Challenge director:
 * Places the kicker, 2-4 player defensive wall, and goalkeeper at progressively challenging
 * spots (center-edge, right curl, left curl, long-range drive, top-corner finale),
 * scoring goals with distance and streak multipliers.
 */
export class FreeKickChallengeDirector {
  private readonly aiDirector: AIMatchDirector;
  private readonly ball: BallPhysicsEngine;
  private readonly dims: PitchDimensions;
  private readonly bus: EventBus<GameEventMap> | null;
  private readonly rounds: FreeKickRoundSpec[];
  private readonly onComplete?: (score: number, goalsScored: number) => void;

  private state: FreeKickChallengeState;
  private unsubs: Array<() => void> = [];

  constructor(params: {
    aiDirector: AIMatchDirector;
    ball: BallPhysicsEngine;
    dims: PitchDimensions;
    bus?: EventBus<GameEventMap> | null;
    onComplete?: (score: number, goalsScored: number) => void;
  }) {
    this.aiDirector = params.aiDirector;
    this.ball = params.ball;
    this.dims = params.dims;
    this.bus = params.bus ?? null;
    this.onComplete = params.onComplete;

    const halfL = this.dims.playLength * 0.5;
    this.rounds = [
      {
        round: 1,
        spot: [halfL - 12.5, 0, 0.0],
        wallCenter: [halfL - 6.8, 0, 0.2],
        wallCount: 2,
        distanceM: 12.5,
        label: 'Round 1 · Edge of the Box (12.5m)',
      },
      {
        round: 2,
        spot: [halfL - 14.5, 0, -4.6],
        wallCenter: [halfL - 8.2, 0, -2.6],
        wallCount: 3,
        distanceM: 15.2,
        label: 'Round 2 · Right-Wing Curl (15.2m)',
      },
      {
        round: 3,
        spot: [halfL - 14.8, 0, 4.8],
        wallCenter: [halfL - 8.4, 0, 2.7],
        wallCount: 3,
        distanceM: 15.6,
        label: 'Round 3 · Left-Channel Finesse (15.6m)',
      },
      {
        round: 4,
        spot: [halfL - 17.8, 0, -2.4],
        wallCenter: [halfL - 10.6, 0, -1.2],
        wallCount: 3,
        distanceM: 18.0,
        label: 'Round 4 · Long-Range Dipper (18.0m)',
      },
      {
        round: 5,
        spot: [halfL - 19.2, 0, 3.6],
        wallCenter: [halfL - 11.4, 0, 2.0],
        wallCount: 4,
        distanceM: 19.5,
        label: 'Round 5 · Championship Finale (19.5m)',
      },
    ];

    this.state = {
      active: true,
      round: 1,
      totalRounds: this.rounds.length,
      score: 0,
      goalsScored: 0,
      streak: 0,
      awaitingKick: true,
      inFlight: false,
      flightTimerSec: 0,
      completed: false,
      lastResultLabel: null,
      currentSpot: this.rounds[0]!,
    };

    if (this.bus) {
      this.unsubs.push(
        this.bus.on('physics:goal', (ev) => {
          if (!this.state.active || this.state.completed || !this.state.inFlight) return;
          if (ev.goalSide === 1) {
            this.resolveRound(true, Math.abs(ev.position.z));
          }
        }),
        this.bus.on('gameplay:kick', () => {
          if (!this.state.active || this.state.completed || !this.state.awaitingKick) return;
          this.state.awaitingKick = false;
          this.state.inFlight = true;
          this.state.flightTimerSec = 0;
        })
      );
    }

    this.setupRound(1);
  }

  public getState(): FreeKickChallengeState {
    return { ...this.state };
  }

  public setupRound(roundNum: number): void {
    const spec = this.rounds[Math.max(0, Math.min(this.rounds.length - 1, roundNum - 1))]!;
    this.state.round = roundNum;
    this.state.currentSpot = spec;
    this.state.awaitingKick = true;
    this.state.inFlight = false;
    this.state.flightTimerSec = 0;

    const spotVec = new THREE.Vector3(spec.spot[0], BALL_RADIUS_M, spec.spot[2]);
    this.ball.resetBall(spotVec, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0));

    const halfL = this.dims.playLength * 0.5;
    const goalCenter = new THREE.Vector3(halfL, 0, 0);
    const toGoal = goalCenter.clone().sub(new THREE.Vector3(spec.spot[0], 0, spec.spot[2])).normalize();
    const kickerYaw = Math.atan2(toGoal.x, toGoal.z);

    const states = this.aiDirector.movement.getAllStates();
    const homeOutfield = states.filter((p) => p.spec.teamId === 'home' && p.spec.role !== 'GK');
    const awayOutfield = states.filter((p) => p.spec.teamId === 'away' && p.spec.role !== 'GK');
    const awayGK = states.find((p) => p.spec.teamId === 'away' && p.spec.role === 'GK');
    const homeGK = states.find((p) => p.spec.teamId === 'home' && p.spec.role === 'GK');

    // Place primary kicker right behind the ball
    const kicker = homeOutfield[homeOutfield.length - 1] ?? homeOutfield[0];
    if (kicker) {
      kicker.position.set(spec.spot[0] - toGoal.x * 1.15, 0, spec.spot[2] - toGoal.z * 1.15);
      kicker.velocity.set(0, 0, 0);
      kicker.facingYawRad = kickerYaw;
    }

    // Move remaining home teammates well behind the kicker out of the shot lane
    let supportIdx = 0;
    for (const p of homeOutfield) {
      if (p === kicker) continue;
      p.position.set(-4 - supportIdx * 2.2, 0, (supportIdx % 2 === 0 ? -1 : 1) * 5.5);
      p.velocity.set(0, 0, 0);
      p.facingYawRad = Math.PI / 2;
      supportIdx++;
    }
    if (homeGK) {
      homeGK.position.set(-halfL + 2.2, 0, 0);
      homeGK.velocity.set(0, 0, 0);
      homeGK.facingYawRad = Math.PI / 2;
    }

    // Position defensive wall perpendicular to shot line
    const perpZ = toGoal.x;
    const perpX = -toGoal.z;
    const wallCount = Math.min(spec.wallCount, awayOutfield.length);
    for (let i = 0; i < awayOutfield.length; i++) {
      const def = awayOutfield[i]!;
      def.velocity.set(0, 0, 0);
      if (i < wallCount) {
        const offset = (i - (wallCount - 1) * 0.5) * 0.72;
        def.position.set(
          spec.wallCenter[0] + perpX * offset,
          0,
          spec.wallCenter[2] + perpZ * offset
        );
        def.facingYawRad = Math.atan2(-toGoal.x, -toGoal.z);
      } else {
        def.position.set(halfL - 4.0, 0, (i % 2 === 0 ? -1 : 1) * 8.5);
        def.facingYawRad = -Math.PI / 2;
      }
    }

    // Position away goalkeeper biased toward far post
    if (awayGK) {
      const gkBiasZ = spec.spot[2] >= 0 ? -0.65 : 0.65;
      awayGK.position.set(halfL - 0.9, 0, gkBiasZ);
      awayGK.velocity.set(0, 0, 0);
      awayGK.facingYawRad = -Math.PI / 2;
    }

    // Visual transforms sync cleanly on the next AIMatchDirector tick via movement state
  }

  /**
   * Programmatic/assisted strike trigger (used by UI or automated tests).
   */
  public takeShot(aimZOffset = 0, power = 0.78, curl = 0.75): void {
    if (!this.state.active || this.state.completed || !this.state.awaitingKick) return;
    const halfL = this.dims.playLength * 0.5;
    const target = new THREE.Vector3(halfL + 1.5, 0, aimZOffset);
    const dir = target.sub(new THREE.Vector3(this.ball.position.x, 0, this.ball.position.z)).normalize();
    this.ball.applyKick({
      profile: 'curled_shot',
      aimDirection: dir,
      power,
      curl,
    });
    this.state.awaitingKick = false;
    this.state.inFlight = true;
    this.state.flightTimerSec = 0;
  }

  private resolveRound(scored: boolean, goalAbsZ = 0): void {
    this.state.inFlight = false;
    if (scored) {
      this.state.goalsScored += 1;
      this.state.streak += 1;
      const topCornerBonus = goalAbsZ > this.dims.goalWidth * 0.28 ? 150 : 0;
      const distBonus = Math.round(this.state.currentSpot.distanceM * 10);
      const pts = 250 + distBonus + topCornerBonus + (this.state.streak - 1) * 75;
      this.state.score += pts;
      this.state.lastResultLabel = topCornerBonus > 0 ? `TOP CORNER! +${pts}` : `GOAL! +${pts}`;
    } else {
      this.state.streak = 0;
      this.state.lastResultLabel = 'MISSED / SAVED';
    }

    if (this.state.round >= this.state.totalRounds) {
      this.state.completed = true;
      this.state.awaitingKick = false;
      this.onComplete?.(this.state.score, this.state.goalsScored);
    } else {
      this.setupRound(this.state.round + 1);
    }
  }

  public update(dt: number): void {
    if (!this.state.active || this.state.completed) return;
    if (!this.state.inFlight) return;

    this.state.flightTimerSec += dt;
    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;
    const pos = this.ball.position;
    const speed = this.ball.velocity.length();

    // Check if shot went out of bounds or settled without scoring
    const outOfBounds =
      pos.x > halfL + 2.5 || pos.x < -halfL || Math.abs(pos.z) > halfW + 1.5;
    const settled = this.state.flightTimerSec > 1.0 && speed < 0.7;
    const timedOut = this.state.flightTimerSec > 3.6;

    if (outOfBounds || settled || timedOut) {
      this.resolveRound(false);
    }
  }

  public dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.state.active = false;
  }
}
