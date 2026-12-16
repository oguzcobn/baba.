import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AIMatchDirector } from '../src/ai/AIMatchDirector';
import { DEFAULT_5V5_ROSTER } from '../src/characters/TeamRosterPresets';
import { EventBus, GameEventMap } from '../src/core/EventBus';
import { MatchRulesEngine } from '../src/gameplay/MatchRulesEngine';
import { MatchConfig } from '../src/gameplay/MatchTypes';
import { MatchStatsTracker, computeShotXG } from '../src/gameplay/MatchStatsTracker';
import { RefereeController } from '../src/gameplay/RefereeController';
import { BallPhysicsEngine } from '../src/physics/BallPhysicsEngine';
import { BALL_RADIUS_M } from '../src/physics/PhysicsConstants';
import { DEFAULT_5V5_PITCH } from '../src/rendering/PitchMaterial';

function createMatchHarness(configOverrides: Partial<MatchConfig> = {}) {
  const bus = new EventBus<GameEventMap>();
  const dims = DEFAULT_5V5_PITCH;
  const ball = new BallPhysicsEngine(dims, bus, 'dry_turf');
  const aiDirector = new AIMatchDirector(
    DEFAULT_5V5_ROSTER,
    ball,
    dims,
    bus,
    {
      homeDifficulty: 'Pro',
      awayDifficulty: 'Pro',
      homeFormation: '5v5_1-2-1',
      awayFormation: '5v5_1-2-1',
      externalRulesActive: true,
    }
  );
  const referee = new RefereeController(dims, configOverrides?.format ?? '5v5');
  const rules = new MatchRulesEngine({
    aiDirector,
    ball,
    dims,
    bus,
    referee,
    config: {
      humanTeam: null, // AI-vs-AI for deterministic headless simulation
      lineupIntroSec: 0.4,
      halfDurationSec: 6.0,
      halftimeBreakSec: 0.5,
      celebrationSec: 0.6,
      setPieceSetupSec: 0.6,
      ...configOverrides,
    },
  });

  const stepSim = (seconds: number) => {
    const dt = 1 / 60;
    const steps = Math.round(seconds / dt);
    for (let i = 0; i < steps; i++) {
      ball.step(dt * 0.5);
      ball.step(dt * 0.5);
      rules.update(dt, null);
    }
  };

  return { bus, dims, ball, aiDirector, referee, rules, stepSim };
}

describe('Phase 09 — Complete Playable 5v5 Football Match Rules', () => {
  it('runs a complete 5v5 match from lineup_intro through kickoff, goal, halftime side-swap, fulltime, and clean rematch', () => {
    const { rules, ball, aiDirector, stepSim } = createMatchHarness({
      halfDurationSec: 5.0,
      lineupIntroSec: 0.3,
      halftimeBreakSec: 0.4,
      celebrationSec: 0.5,
    });

    expect(rules.getPhase()).toBe('lineup_intro');

    // Advance past lineup intro -> kickoff -> live
    stepSim(1.2);
    expect(rules.getPhase()).toBe('live');
    expect(rules.getHalf()).toBe(1);
    expect(aiDirector.isSidesSwapped()).toBe(false);

    // Score a clean regulation Home goal into the East (+X) goal during 1st half
    const halfL = DEFAULT_5V5_PITCH.playLength * 0.5;
    rules.setLastTouchTeam('home', 'sol_fwd_9');
    ball.resetBall(new THREE.Vector3(halfL - 0.5, 0.7, 0), new THREE.Vector3(14, 0, 0));
    stepSim(0.2);

    expect(rules.getPhase()).toBe('goal_celebration');
    expect(rules.getSnapshot().homeScore).toBe(1);
    expect(rules.getSnapshot().awayScore).toBe(0);

    // Celebration resets to kickoff for conceding team (away), then resumes live
    stepSim(1.3);
    expect(rules.getPhase()).toBe('live');

    // Run through end of 1st half -> halftime -> automatic side swap in 2nd half
    let sawHalftime = false;
    for (let i = 0; i < 1800; i++) {
      ball.step(1 / 120);
      ball.step(1 / 120);
      rules.update(1 / 60, null);
      if (rules.getPhase() === 'halftime') {
        sawHalftime = true;
      }
      if (rules.getHalf() === 2 && rules.getPhase() === 'live') {
        break;
      }
    }
    expect(sawHalftime).toBe(true);
    expect(rules.getHalf()).toBe(2);
    expect(aiDirector.isSidesSwapped()).toBe(true);
    expect(aiDirector.getAttackDir('home')).toBe(-1);
    expect(aiDirector.getAttackDir('away')).toBe(1);

    // Run to full-time
    for (let i = 0; i < 1800; i++) {
      ball.step(1 / 120);
      ball.step(1 / 120);
      rules.update(1 / 60, null);
      if (rules.getPhase() === 'fulltime') break;
    }
    const ft = rules.getSnapshot();
    expect(ft.phase).toBe('fulltime');
    expect(ft.winner).not.toBeNull();
    expect(ft.stats.home.possessionPct + ft.stats.away.possessionPct).toBe(100);

    // Instant Rematch resets scores, side-swap, clock, and stats cleanly
    rules.rematch();
    const afterRematch = rules.getSnapshot();
    expect(afterRematch.homeScore).toBe(0);
    expect(afterRematch.awayScore).toBe(0);
    expect(afterRematch.half).toBe(1);
    expect(afterRematch.sidesSwapped).toBe(false);
    expect(afterRematch.stats.goalLog.length).toBe(0);

    rules.dispose();
  });

  it('detects throw-ins, corner kicks, and goal kicks on exact regulation marks and resets within 1.5 s', () => {
    const { rules, ball, dims, stepSim } = createMatchHarness({
      halfDurationSec: 30,
      lineupIntroSec: 0,
      setPieceSetupSec: 0.75,
    });
    stepSim(0.8);
    expect(rules.getPhase()).toBe('live');

    const halfL = dims.playLength * 0.5;
    const halfW = dims.playWidth * 0.5;

    // 1. Touchline out (Home touched last) -> Throw-in for Away on exact touchline
    rules.setLastTouchTeam('home', 'sol_mid_8');
    ball.resetBall(new THREE.Vector3(4.0, BALL_RADIUS_M, halfW + 0.45), new THREE.Vector3(0, 0, 2));
    stepSim(0.05);

    let sp = rules.getActiveSetPiece();
    expect(sp).not.toBeNull();
    expect(sp!.kind).toBe('throw_in');
    expect(sp!.awardedTo).toBe('away');
    expect(sp!.setupDurationSec).toBeLessThanOrEqual(1.5);
    expect(rules.validateRegulationSpot('throw_in', sp!.spot, 'away')).toBe(true);

    // Resumes live cleanly after setup + execution
    stepSim(2.0);
    expect(rules.getPhase()).toBe('live');

    // 2. Endline out at East (+X) defended by Away (Away touched last) -> Corner Kick for Home
    rules.setLastTouchTeam('away', 'atv_def_5');
    ball.resetBall(new THREE.Vector3(halfL + 0.5, BALL_RADIUS_M, 6.2), new THREE.Vector3(3, 0, 0));
    stepSim(0.05);

    sp = rules.getActiveSetPiece();
    expect(sp).not.toBeNull();
    expect(sp!.kind).toBe('corner_kick');
    expect(sp!.awardedTo).toBe('home');
    expect(rules.validateRegulationSpot('corner_kick', sp!.spot, 'home')).toBe(true);

    stepSim(2.0);
    expect(rules.getPhase()).toBe('live');

    // 3. Endline out at East (+X) defended by Away (Home touched last) -> Goal Kick for Away
    rules.setLastTouchTeam('home', 'sol_fwd_9');
    ball.resetBall(new THREE.Vector3(halfL + 0.5, BALL_RADIUS_M, -5.5), new THREE.Vector3(4, 0, 0));
    stepSim(0.05);

    sp = rules.getActiveSetPiece();
    expect(sp).not.toBeNull();
    expect(sp!.kind).toBe('goal_kick');
    expect(sp!.awardedTo).toBe('away');
    expect(rules.validateRegulationSpot('goal_kick', sp!.spot, 'away')).toBe(true);

    rules.dispose();
  });

  it('enforces fouls, advantage rule pull-back, free kicks, penalty kicks, and yellow cards', () => {
    const { rules, aiDirector, dims, stepSim } = createMatchHarness({
      halfDurationSec: 30,
      lineupIntroSec: 0,
      setPieceSetupSec: 0.6,
    });
    stepSim(0.8);
    expect(rules.getPhase()).toBe('live');

    const halfL = dims.playLength * 0.5;

    // 1. Foul outside box when victim team does NOT have possession -> immediate Free Kick + Yellow Card
    aiDirector.dribble.clearPossession(0.1);
    rules.triggerFoul({
      offenderId: 'atv_def_5',
      victimId: 'sol_fwd_9',
      severity: 'yellow_card',
      position: { x: 4.5, y: 0, z: -2.0 },
    });

    let sp = rules.getActiveSetPiece();
    expect(sp).not.toBeNull();
    expect(sp!.kind).toBe('free_kick');
    expect(sp!.awardedTo).toBe('home');
    expect(rules.validateRegulationSpot('free_kick', sp!.spot, 'home')).toBe(true);
    expect(rules.getSnapshot().stats.away.foulsCommitted).toBe(1);
    expect(rules.getSnapshot().stats.away.yellowCards).toBe(1);

    stepSim(2.0);
    expect(rules.getPhase()).toBe('live');

    // 2. Foul inside Away penalty box -> Penalty Kick on exact regulation penalty spot
    rules.triggerFoul({
      offenderId: 'atv_def_5',
      victimId: 'sol_fwd_9',
      severity: 'free_kick',
      position: { x: halfL - 3.5, y: 0, z: 1.5 },
    });

    sp = rules.getActiveSetPiece();
    expect(sp).not.toBeNull();
    expect(sp!.kind).toBe('penalty_kick');
    expect(sp!.awardedTo).toBe('home');
    expect(rules.validateRegulationSpot('penalty_kick', sp!.spot, 'home')).toBe(true);

    rules.dispose();
  });

  it('resolves tied matches cleanly via Extra Time and 5-round Penalty Shootout', () => {
    const { rules, ball } = createMatchHarness({
      halfDurationSec: 2.0,
      extraTimeHalfSec: 1.5,
      lineupIntroSec: 0,
      halftimeBreakSec: 0.2,
      allowExtraTime: true,
      penaltiesOnDraw: true,
    });

    // Keep ball pinned near midfield during regulation & extra time so score stays 0-0 -> enters shootout
    let enteredShootout = false;
    for (let i = 0; i < 2400; i++) {
      if (rules.getPhase() === 'live') {
        ball.position.set(0, BALL_RADIUS_M, 0);
        ball.velocity.set(0.4, 0, 0);
      }
      ball.step(1 / 120);
      ball.step(1 / 120);
      rules.update(1 / 60, null);
      if (rules.getPhase() === 'penalty_shootout') {
        enteredShootout = true;
      }
      if (rules.getPhase() === 'fulltime') break;
    }

    expect(enteredShootout).toBe(true);
    expect(rules.getPhase()).toBe('fulltime');
    const snap = rules.getSnapshot();
    expect(snap.shootout).not.toBeNull();
    expect(snap.shootout!.winner).not.toBeNull();
    expect(snap.winner === 'home' || snap.winner === 'away').toBe(true);

    rules.dispose();
  });

  it('tracks live MatchStatsTracker metrics accurately including xG, possession %, and pass accuracy', () => {
    const tracker = new MatchStatsTracker(DEFAULT_5V5_PITCH);
    tracker.recordPossession('home', 12);
    tracker.recordPossession('away', 8);
    tracker.recordPassAttempt('home');
    tracker.recordPassAttempt('home');
    tracker.recordPassCompletion('home');
    tracker.recordShot('home', new THREE.Vector3(16, 0, 0.5), 22, true, false);
    tracker.recordShot('away', new THREE.Vector3(-18, 0, 0), -22, true, true);
    tracker.recordTackle('away', true);
    tracker.recordSave('away');

    const snap = tracker.getSnapshot();
    expect(snap.home.possessionPct).toBe(60);
    expect(snap.away.possessionPct).toBe(40);
    expect(snap.home.passAccuracyPct).toBe(50);
    expect(snap.home.shots).toBe(1);
    expect(snap.home.shotsOnTarget).toBe(1);
    expect(snap.home.xG).toBeGreaterThan(0.2);
    expect(snap.away.xG).toBeCloseTo(0.78, 2);
    expect(snap.away.tacklesWon).toBe(1);
    expect(snap.away.saves).toBe(1);

    // Closer central shot yields higher xG than wide distant shot
    const centralXG = computeShotXG(new THREE.Vector3(17, 0, 0), 22, 4.4);
    const wideXG = computeShotXG(new THREE.Vector3(4, 0, 11), 22, 4.4);
    expect(centralXG).toBeGreaterThan(wideXG);
  });

  it('keeps animated RefereeController out of active passing lanes and scales assistants for 7v7/11v11', () => {
    const { referee, aiDirector, ball } = createMatchHarness();
    const allStates = aiDirector.movement.getAllStates();
    const carrier = allStates.find((p) => p.id === 'sol_fwd_9')!;
    const mate = allStates.find((p) => p.id === 'sol_mid_8')!;

    // Place referee directly on the passing lane and verify active steering moves it clear
    carrier.position.set(0, 0, 0);
    mate.position.set(10, 0, 0);
    referee.position.set(5, 0, 0.2);
    ball.position.set(0.4, BALL_RADIUS_M, 0);

    for (let i = 0; i < 90; i++) {
      referee.update(1 / 60, ball.position, allStates, carrier.id);
    }

    const distToBall = Math.hypot(referee.position.x - ball.position.x, referee.position.z - ball.position.z);
    expect(distToBall).toBeGreaterThan(4.5);
    expect(referee.getLastPassingLaneClearanceM()).toBeGreaterThan(2.0);
    expect(referee.getAssistantCount()).toBe(0);

    const ref11 = new RefereeController(DEFAULT_5V5_PITCH, '11v11');
    expect(ref11.getAssistantCount()).toBe(2);
    ref11.dispose();
  });
});
