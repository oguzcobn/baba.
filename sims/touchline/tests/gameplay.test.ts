import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CharacterSpec } from '../src/characters/CharacterTypes';
import { DEFAULT_5V5_ROSTER } from '../src/characters/TeamRosterPresets';
import { EventBus, GameEventMap } from '../src/core/EventBus';
import { BallPhysicsEngine } from '../src/physics/BallPhysicsEngine';
import { BALL_RADIUS_M } from '../src/physics/PhysicsConstants';
import {
  computeTurningRadiusMeters,
  PlayerMovementController,
} from '../src/gameplay/PlayerMovementController';
import { DribbleController } from '../src/gameplay/DribbleController';
import {
  findAssistedPassTarget,
  KickTrajectorySolver,
} from '../src/gameplay/KickTrajectorySolver';
import { TackleDuelResolver } from '../src/gameplay/TackleDuelResolver';

function makeTestPlayer(overrides: Partial<CharacterSpec> & {
  weightKg?: number;
  agility?: number;
  strength?: number;
  balance?: number;
  pace?: number;
  dribbling?: number;
  defending?: number;
  shooting?: number;
}): CharacterSpec {
  const base = DEFAULT_5V5_ROSTER[4]!;
  return {
    ...base,
    ...overrides,
    appearance: {
      ...base.appearance,
      ...(overrides.appearance ?? {}),
      weightKg: overrides.weightKg ?? base.appearance.weightKg,
    },
    attributes: {
      ...base.attributes,
      ...(overrides.attributes ?? {}),
      agility: overrides.agility ?? base.attributes.agility,
      strength: overrides.strength ?? base.attributes.strength,
      balance: overrides.balance ?? base.attributes.balance,
      pace: overrides.pace ?? base.attributes.pace,
      dribbling: overrides.dribbling ?? base.attributes.dribbling,
      defending: overrides.defending ?? base.attributes.defending,
      shooting: overrides.shooting ?? base.attributes.shooting,
    },
  };
}

describe('Phase 06: Passing, Shooting, Dribbling & Tackling', () => {
  it('gives heavy defenders >= 25% wider turning radius at 7 m/s than agile wingers and preserves momentum', () => {
    const heavyDefender = makeTestPlayer({
      id: 'heavy-def',
      weightKg: 86,
      agility: 62,
      strength: 89,
      balance: 74,
    });
    const agileWinger = makeTestPlayer({
      id: 'agile-winger',
      weightKg: 68,
      agility: 90,
      strength: 64,
      balance: 88,
    });

    const heavyRadius = computeTurningRadiusMeters(heavyDefender, 7.0);
    const agileRadius = computeTurningRadiusMeters(agileWinger, 7.0);

    expect(heavyRadius).toBeGreaterThan(agileRadius * 1.25);

    // Momentum & non-instant braking check
    const movement = new PlayerMovementController();
    const state = movement.registerPlayer(heavyDefender);
    for (let i = 0; i < 90; i++) {
      movement.stepPlayer(state.id, { moveX: 1, moveZ: 0, sprint: true }, 1 / 60);
    }
    const peakSpeed = Math.hypot(state.velocity.x, state.velocity.z);
    expect(peakSpeed).toBeGreaterThan(6.5);
    expect(state.stamina).toBeLessThan(1.0);

    // Release input: player must carry momentum and not stop in a single frame
    movement.stepPlayer(state.id, { moveX: 0, moveZ: 0 }, 1 / 60);
    const afterOneFrame = Math.hypot(state.velocity.x, state.velocity.z);
    expect(afterOneFrame).toBeGreaterThan(peakSpeed * 0.85);
  });

  it('prevents player interpenetration with mass-weighted separation', () => {
    const heavy = makeTestPlayer({
      id: 'p-heavy',
      weightKg: 90,
      strength: 92,
      spawnPosition: [-1.0, 0, 0],
      facingYawRad: Math.PI / 2,
    });
    const light = makeTestPlayer({
      id: 'p-light',
      weightKg: 64,
      strength: 58,
      spawnPosition: [1.0, 0, 0],
      facingYawRad: -Math.PI / 2,
    });

    const movement = new PlayerMovementController();
    const sHeavy = movement.registerPlayer(heavy);
    const sLight = movement.registerPlayer(light);

    for (let i = 0; i < 60; i++) {
      movement.stepPlayer(sHeavy.id, { moveX: 1, moveZ: 0, sprint: true }, 1 / 60);
      movement.stepPlayer(sLight.id, { moveX: -1, moveZ: 0, sprint: true }, 1 / 60);
      movement.resolvePlayerCollisions();
    }

    const dist = Math.hypot(sLight.position.x - sHeavy.position.x, sLight.position.z - sHeavy.position.z);
    const minDist = sHeavy.bodyRadius + sLight.bodyRadius;
    expect(dist).toBeGreaterThanOrEqual(minDist - 1e-3);
    // Heavier, stronger player pushes the lighter player past center (x > 0)
    expect(sLight.position.x).toBeGreaterThan(0.2);
  });

  it('dribbles using discrete physical ball impulses rather than magnetic attachment', () => {
    const bus = new EventBus<GameEventMap>();
    const winger = makeTestPlayer({
      id: 'dribbler',
      weightKg: 70,
      agility: 88,
      dribbling: 90,
      spawnPosition: [-8, 0, 0],
      facingYawRad: Math.PI / 2,
    });

    const movement = new PlayerMovementController();
    const state = movement.registerPlayer(winger);
    const ball = new BallPhysicsEngine(undefined, bus);
    ball.resetBall(new THREE.Vector3(-7.4, BALL_RADIUS_M, 0));

    const dribble = new DribbleController(bus);
    let touchCount = 0;
    let sawSprintKnockOn = false;
    bus.on('gameplay:touch', (e) => {
      touchCount++;
      if (e.touchType === 'sprint_knock_on') sawSprintKnockOn = true;
    });

    for (let i = 0; i < 120; i++) {
      const sprint = i >= 50;
      movement.stepPlayer(state.id, { moveX: 1, moveZ: 0, sprint }, 1 / 60);
      dribble.step([state], ball, 1 / 60);
      ball.step(1 / 120);
      ball.step(1 / 120);
    }

    // Multiple discrete touches occurred and ball advanced physically with the player
    expect(touchCount).toBeGreaterThanOrEqual(4);
    expect(touchCount).toBeLessThan(20); // Not every frame (proves non-magnetic cadence)
    expect(sawSprintKnockOn).toBe(true);
    expect(ball.position.x).toBeGreaterThan(-1.5);
    expect(Math.hypot(ball.position.x - state.position.x, ball.position.z - state.position.z)).toBeLessThan(2.6);
  });

  it('penalizes off-balance 180-degree shots versus planted in-stride strikes and assists passes', () => {
    const striker = makeTestPlayer({
      id: 'striker',
      teamId: 'home',
      shooting: 88,
      spawnPosition: [0, 0, 0],
      facingYawRad: Math.PI / 2, // facing +X
    });
    const mate = makeTestPlayer({
      id: 'mate',
      teamId: 'home',
      spawnPosition: [9.5, 0, 1.2],
      facingYawRad: Math.PI / 2,
    });

    const movement = new PlayerMovementController();
    const sStriker = movement.registerPlayer(striker);
    const sMate = movement.registerPlayer(mate);
    const solver = new KickTrajectorySolver();

    // Planted, squared-up shot toward +X
    sStriker.balance = 0.98;
    sStriker.velocity.set(2.5, 0, 0);
    const planted = solver.solveKick(sStriker, new THREE.Vector3(0.55, BALL_RADIUS_M, 0), {
      profile: 'power_shot',
      aimDirection: new THREE.Vector3(1, 0, 0),
      power: 0.85,
      deterministicErrorSign: 1,
    });

    // Off-balance 180° shot backward toward -X while sprinting forward
    sStriker.balance = 0.25;
    sStriker.velocity.set(7.5, 0, 0);
    const offBalance = solver.solveKick(sStriker, new THREE.Vector3(-0.7, BALL_RADIUS_M, 0), {
      profile: 'power_shot',
      aimDirection: new THREE.Vector3(-1, 0, 0),
      power: 0.85,
      deterministicErrorSign: 1,
    });

    expect(offBalance.launchSpeedMps).toBeLessThan(planted.launchSpeedMps * 0.9);
    expect(Math.abs(offBalance.angularErrorDeg)).toBeGreaterThan(Math.abs(planted.angularErrorDeg) * 2.5);

    // Assisted pass target selection picks the open teammate in cone
    const candidate = findAssistedPassTarget(sStriker, [sStriker, sMate], new THREE.Vector3(1, 0, 0.1), false);
    expect(candidate?.teammate.id).toBe('mate');
  });

  it('resolves clean tackles, shoulder challenges, and from-behind sliding tackle fouls', () => {
    const bus = new EventBus<GameEventMap>();
    const carrierSpec = makeTestPlayer({
      id: 'carrier',
      teamId: 'home',
      weightKg: 70,
      strength: 66,
      spawnPosition: [0, 0, 0],
      facingYawRad: Math.PI / 2, // facing +X
    });
    const defenderSpec = makeTestPlayer({
      id: 'defender',
      teamId: 'away',
      weightKg: 84,
      strength: 88,
      defending: 86,
      spawnPosition: [1.3, 0, 0.1],
      facingYawRad: -Math.PI / 2, // facing -X toward ball
    });

    const movement = new PlayerMovementController();
    const carrier = movement.registerPlayer(carrierSpec);
    const defender = movement.registerPlayer(defenderSpec);
    const ball = new BallPhysicsEngine(undefined, bus);
    const dribble = new DribbleController(bus);
    const duels = new TackleDuelResolver(bus);

    // 1. Clean ball-first standing tackle from in front
    ball.resetBall(new THREE.Vector3(0.55, BALL_RADIUS_M, 0));
    carrier.hasPossession = true;
    const cleanStanding = duels.resolveStandingTackle(defender, carrier, ball, movement, dribble);
    expect(cleanStanding.wonBallCleanly).toBe(true);
    expect(cleanStanding.isFoul).toBe(false);
    expect(ball.velocity.length()).toBeGreaterThan(5.0);

    // 2. From-behind sliding tackle missing the ball triggers foul + yellow card + fall -> recover
    carrier.actionLock = 'none';
    carrier.position.set(0, 0, 0);
    carrier.facingYawRad = Math.PI / 2;
    defender.actionLock = 'none';
    defender.position.set(-1.1, 0, 0); // directly behind carrier
    defender.facingYawRad = Math.PI / 2;
    ball.resetBall(new THREE.Vector3(1.6, BALL_RADIUS_M, 0)); // ball out of reach ahead

    let foulEvents = 0;
    bus.on('gameplay:foul', () => {
      foulEvents++;
    });
    const foulSlide = duels.resolveSlidingTackle(defender, carrier, ball, movement, dribble);
    expect(foulSlide.wonBallCleanly).toBe(false);
    expect(foulSlide.isFoul).toBe(true);
    expect(foulSlide.foulSeverity).toBe('yellow_card');
    expect(carrier.actionLock).toBe('fall');
    expect(foulEvents).toBe(1);

    // Advance time to verify fall -> recover -> none transition
    for (let i = 0; i < 60; i++) movement.stepPlayer(carrier.id, { moveX: 0, moveZ: 0 }, 1 / 60);
    expect(carrier.actionLock).toBe('recover');
    for (let i = 0; i < 45; i++) movement.stepPlayer(carrier.id, { moveX: 0, moveZ: 0 }, 1 / 60);
    expect(carrier.actionLock).toBe('none');
  });
});
