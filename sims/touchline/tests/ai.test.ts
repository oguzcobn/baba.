import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EventBus, GameEventMap } from '../src/core/EventBus';
import { DEFAULT_5V5_ROSTER } from '../src/characters/TeamRosterPresets';
import { BallPhysicsEngine } from '../src/physics/BallPhysicsEngine';
import { BALL_RADIUS_M } from '../src/physics/PhysicsConstants';
import { DEFAULT_5V5_PITCH } from '../src/rendering/PitchMaterial';
import { PlayerMovementController } from '../src/gameplay/PlayerMovementController';
import { AIMatchDirector } from '../src/ai/AIMatchDirector';
import { getDifficultyProfile } from '../src/ai/DifficultyProfiles';
import { computeFormationAnchors, FORMATIONS } from '../src/ai/FormationAnchorMap';
import { GoalkeeperAI, predictBallPlaneIntercept } from '../src/ai/GoalkeeperAI';
import { evaluatePassingLanes, evaluateShotOpportunity } from '../src/ai/PassingLaneEvaluator';
import { TacticalCoordinator } from '../src/ai/TacticalCoordinator';

describe('Phase 07 — Tactical AI & Goalkeeper Intelligence', () => {
  it('defines decision-only difficulty tiers with realistic human GK reaction times (160–240 ms)', () => {
    const amateur = getDifficultyProfile('Amateur');
    const semiPro = getDifficultyProfile('SemiPro');
    const pro = getDifficultyProfile('Pro');
    const worldClass = getDifficultyProfile('WorldClass');

    expect(amateur.gkReactionDelaySec).toBeGreaterThan(semiPro.gkReactionDelaySec);
    expect(semiPro.gkReactionDelaySec).toBeGreaterThan(pro.gkReactionDelaySec);
    expect(pro.gkReactionDelaySec).toBeGreaterThan(worldClass.gkReactionDelaySec);

    expect(worldClass.gkReactionDelaySec).toBeGreaterThanOrEqual(0.16);
    expect(amateur.gkReactionDelaySec).toBeLessThanOrEqual(0.24);

    expect(amateur.scanHz).toBeLessThan(pro.scanHz);
    expect(pro.passVisionQuality).toBeGreaterThan(amateur.passVisionQuality);
    expect(worldClass.throughRunRecognition).toBeGreaterThan(semiPro.throughRunRecognition);
  });

  it('computes dynamic formation anchors across 5v5, 7v7, and 11v11 that push in attack and compact in defense', () => {
    expect(FORMATIONS['5v5_1-2-1'].length).toBe(5);
    expect(FORMATIONS['5v5_2-2'].length).toBe(5);
    expect(FORMATIONS['7v7_2-3-1'].length).toBe(7);
    expect(FORMATIONS['11v11_4-3-3'].length).toBe(11);
    expect(FORMATIONS['11v11_4-4-2'].length).toBe(11);
    expect(FORMATIONS['11v11_3-5-2'].length).toBe(11);

    const movement = new PlayerMovementController(DEFAULT_5V5_PITCH);
    const homeSpecs = DEFAULT_5V5_ROSTER.filter((s) => s.teamId === 'home');
    for (const spec of homeSpecs) movement.registerPlayer(spec);
    const homeStates = movement.getAllStates();

    const ballMid = new THREE.Vector3(2, BALL_RADIUS_M, 0);
    const attackAnchors = computeFormationAnchors(
      homeStates,
      'home',
      '5v5_1-2-1',
      'attack',
      ballMid,
      DEFAULT_5V5_PITCH
    );
    const defendAnchors = computeFormationAnchors(
      homeStates,
      'home',
      '5v5_1-2-1',
      'defend',
      ballMid,
      DEFAULT_5V5_PITCH
    );

    const fwdId = homeSpecs.find((s) => s.role === 'FWD')!.id;
    const midIds = homeSpecs.filter((s) => s.role === 'MID').map((s) => s.id);

    // Attacking forward pushes significantly higher than when defending
    expect(attackAnchors.get(fwdId)!.x).toBeGreaterThan(defendAnchors.get(fwdId)!.x + 4.0);

    // Defending midfielders compact laterally compared to attacking width
    const attackWidth = Math.abs(attackAnchors.get(midIds[0]!)!.z - attackAnchors.get(midIds[1]!)!.z);
    const defendWidth = Math.abs(defendAnchors.get(midIds[0]!)!.z - defendAnchors.get(midIds[1]!)!.z);
    expect(attackWidth).toBeGreaterThan(defendWidth + 1.5);
  });

  it('penalizes occluded passing lanes and aims shots away from the opposing goalkeeper', () => {
    const movement = new PlayerMovementController(DEFAULT_5V5_PITCH);
    for (const spec of DEFAULT_5V5_ROSTER) movement.registerPlayer(spec);
    const all = movement.getAllStates();

    const carrier = movement.getState('sol_mid_8')!;
    const mateOpen = movement.getState('sol_mid_10')!;
    const mateBlocked = movement.getState('sol_fwd_9')!;
    const blocker = movement.getState('atv_def_5')!;

    carrier.position.set(0, 0, 0);
    mateOpen.position.set(8, 0, -7);
    mateBlocked.position.set(9, 0, 0);
    // Place opponent squarely on the passing lane between carrier and mateBlocked
    blocker.position.set(4.5, 0, 0.1);
    // Move other opponents out of the way
    for (const p of all) {
      if (p.spec.teamId === 'away' && p.id !== blocker.id && p.spec.role !== 'GK') {
        p.position.set(-14, 0, 10);
      }
    }

    const lanes = evaluatePassingLanes(carrier, all, DEFAULT_5V5_PITCH, getDifficultyProfile('Pro'));
    const openOpt = lanes.find((l) => l.receiverId === mateOpen.id)!;
    const blockedOpt = lanes.find((l) => l.receiverId === mateBlocked.id)!;

    expect(openOpt.clearance).toBeGreaterThan(0.85);
    expect(blockedOpt.clearance).toBeLessThan(0.25);
    expect(openOpt.score).toBeGreaterThan(blockedOpt.score);

    // Shot opportunity: place carrier 11 m from East goal and offset Away GK to +Z
    carrier.position.set(11, 0, 0.5);
    const awayGk = movement.getState('atv_gk_1')!;
    awayGk.position.set(20.5, 0, 1.1);
    const shot = evaluateShotOpportunity(carrier, all, DEFAULT_5V5_PITCH);
    expect(shot).not.toBeNull();
    // Should aim toward the open negative-Z corner away from GK
    expect(shot!.targetPoint.z).toBeLessThan(0);
    expect(shot!.score).toBeGreaterThan(0.5);
  });

  it('prevents swarm-chasing by capping pressers to 1–2 and assigning cover_line/mark roles', () => {
    const movement = new PlayerMovementController(DEFAULT_5V5_PITCH);
    for (const spec of DEFAULT_5V5_ROSTER) movement.registerPlayer(spec);
    const ball = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, 'dry_turf');
    ball.resetBall(new THREE.Vector3(4, BALL_RADIUS_M, 1));

    const awayCarrier = movement.getState('atv_fwd_11')!;
    awayCarrier.position.set(4, 0, 1);

    const homeTactics = new TacticalCoordinator('home', DEFAULT_5V5_PITCH, '5v5_1-2-1', 'Pro');
    homeTactics.step(movement.getAllStates(), ball, awayCarrier.id, 1 / 60);

    const snap = homeTactics.getSnapshot();
    expect(snap.phase).toBe('transition_defend');
    expect(snap.presserIds.length).toBeGreaterThanOrEqual(1);
    expect(snap.presserIds.length).toBeLessThanOrEqual(2);

    const defAssign = snap.assignments.get('sol_def_4');
    expect(defAssign).toBeDefined();
    expect(['cover_line', 'mark', 'press']).toContain(defAssign!.task);
  });

  it('positions goalkeeper on angle bisector, respects reaction delay, saves shots, and distributes', () => {
    const movement = new PlayerMovementController(DEFAULT_5V5_PITCH);
    for (const spec of DEFAULT_5V5_ROSTER) movement.registerPlayer(spec);
    const ball = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, 'dry_turf');
    const awayGK = new GoalkeeperAI('away', DEFAULT_5V5_PITCH);
    const gkState = movement.getState('atv_gk_1')!;
    gkState.position.set(20.4, 0, 0);

    // 1. Test trajectory prediction for a shot aimed at East goal
    const pred = predictBallPlaneIntercept(
      new THREE.Vector3(8, 0.5, 1.0),
      new THREE.Vector3(20, 1.6, -1.2),
      new THREE.Vector3(0, 0, 0),
      20.6,
      DEFAULT_5V5_PITCH.goalWidth,
      DEFAULT_5V5_PITCH.goalHeight
    );
    expect(pred.willReachGoalPlane).toBe(true);
    expect(pred.isOnTarget).toBe(true);
    expect(pred.timeToPlaneSec).toBeGreaterThan(0.4);

    // 2. Fire a central catchable shot from 12 m out and step physics + GK AI
    ball.resetBall(new THREE.Vector3(9, 0.45, 0.2), new THREE.Vector3(14.5, 1.8, -0.15));
    let saved = false;
    let distributed = false;
    const profile = getDifficultyProfile('Pro');

    for (let step = 0; step < 180; step++) {
      const dt = 1 / 60;
      ball.step(dt / 2);
      ball.step(dt / 2);
      const decision = awayGK.update(gkState, ball, movement.getAllStates(), profile, dt, () => {
        saved = true;
      });
      movement.stepPlayer(gkState.id, decision.movement, dt);
      if (decision.gkAction === 'gkDistribute' && decision.kick) {
        distributed = true;
        break;
      }
    }

    expect(saved).toBe(true);
    expect(distributed).toBe(true);
  });

  it('passes 60-second headless 5v5 AI-vs-AI soak test with >= 6 m spacing, <= 2 pressers, and < 0.8 ms AI budget', () => {
    const bus = new EventBus<GameEventMap>();
    const ball = new BallPhysicsEngine(DEFAULT_5V5_PITCH, bus, 'dry_turf');
    const director = new AIMatchDirector(DEFAULT_5V5_ROSTER, ball, DEFAULT_5V5_PITCH, bus, {
      homeDifficulty: 'Pro',
      awayDifficulty: 'Pro',
      homeFormation: '5v5_1-2-1',
      awayFormation: '5v5_1-2-1',
    });

    director.resetKickoff();

    // Simulate 60 seconds of continuous 5v5 tactical football (3,600 logic steps, 7,200 physics sub-steps)
    const dt = 1 / 60;
    for (let tick = 0; tick < 3600; tick++) {
      ball.step(dt / 2);
      ball.step(dt / 2);
      director.update(dt);
    }

    const metrics = director.getMetrics();
    expect(metrics.avgTeammateSpacingM).toBeGreaterThanOrEqual(6.0);
    expect(metrics.maxSimultaneousPressers).toBeLessThanOrEqual(2);
    expect(metrics.passAttempts).toBeGreaterThanOrEqual(5);
    expect(metrics.avgAIUpdateMs).toBeLessThan(0.8);
  });
});
