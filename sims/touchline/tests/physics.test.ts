import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EventBus, GameEventMap } from '../src/core/EventBus';
import { ResourceTracker } from '../src/core/ResourceTracker';
import { DEFAULT_5V5_PITCH } from '../src/rendering/PitchMaterial';
import { BallPhysicsEngine } from '../src/physics/BallPhysicsEngine';
import { GoalNetClothSim } from '../src/physics/GoalNetClothSim';
import { ALL_KICK_PROFILES, computeKickLaunch } from '../src/physics/KickProfiles';
import {
  BALL_RADIUS_M,
  computeDragCoefficient,
  computeMagnusLiftCoefficient,
} from '../src/physics/PhysicsConstants';
import { makePlayerCapsule } from '../src/physics/SweptCollisionSolver';

const DT_120HZ = 1 / 120;

describe('Phase 05 — Advanced Football Physics', () => {
  it('simulates realistic Magnus lateral bend (2.8–4.0 m) on a 25 m curled free kick at 27 m/s and 6 rps', () => {
    const engine = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, 'dry_turf');
    const elevRad = THREE.MathUtils.degToRad(18);
    const speed = 27;
    const vx = Math.cos(elevRad) * speed;
    const vy = Math.sin(elevRad) * speed;
    const spinRad = 6.0 * Math.PI * 2; // 6 rps sidespin around +Y

    // Start far enough back in open space so we measure unobstructed 25 m flight
    engine.resetBall(
      new THREE.Vector3(-15, BALL_RADIUS_M, 0),
      new THREE.Vector3(vx, vy, 0),
      new THREE.Vector3(0, spinRad, 0)
    );

    let lateralAt25m = 0;
    for (let step = 0; step < 300; step++) {
      engine.step(DT_120HZ);
      if (engine.position.x - -15 >= 25.0) {
        lateralAt25m = Math.abs(engine.position.z);
        break;
      }
    }

    expect(lateralAt25m).toBeGreaterThanOrEqual(2.8);
    expect(lateralAt25m).toBeLessThanOrEqual(4.0);

    // Drag crisis & Magnus curves are monotonic and bounded
    expect(computeDragCoefficient(5)).toBeGreaterThan(0.45);
    expect(computeDragCoefficient(30)).toBeLessThan(0.22);
    expect(computeMagnusLiftCoefficient(0.2)).toBeGreaterThan(0.2);
    expect(computeMagnusLiftCoefficient(2.0)).toBeLessThanOrEqual(0.35);
  });

  it('produces distinct physical trajectories for all 9 kick profiles and models balance/orientation', () => {
    const aim = new THREE.Vector3(1, 0, 0);
    const apexByProfile: Record<string, number> = {};
    const speedByProfile: Record<string, number> = {};

    for (const profile of ALL_KICK_PROFILES) {
      const engine = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, 'dry_turf');
      engine.resetBall(new THREE.Vector3(-12, BALL_RADIUS_M, 0));
      const sol = engine.applyKick({
        profile,
        aimDirection: aim,
        power: 0.8,
        curl: profile === 'curled_shot' || profile === 'cross' ? 1.0 : 0,
      });
      speedByProfile[profile] = sol.launchSpeedMps;

      let maxApex = 0;
      for (let i = 0; i < 180; i++) {
        engine.step(DT_120HZ);
        if (engine.position.y > maxApex) maxApex = engine.position.y;
      }
      apexByProfile[profile] = maxApex;
    }

    expect(ALL_KICK_PROFILES.length).toBe(9);
    expect(speedByProfile['power_shot']!).toBeGreaterThan(speedByProfile['ground_pass']! + 10);
    expect(apexByProfile['chip_shot']!).toBeGreaterThan(apexByProfile['ground_pass']! + 2.5);
    expect(apexByProfile['lofted_pass']!).toBeGreaterThan(apexByProfile['through_ball']! + 2.0);

    // Off-balance & misaligned strike loses velocity and increases angular error
    const planted = computeKickLaunch({
      profile: 'power_shot',
      aimDirection: aim,
      power: 0.9,
      balance: 1.0,
      bodyAlignment: 1.0,
      timing: 1.0,
      deterministicErrorSign: 1,
    });
    const offBalance = computeKickLaunch({
      profile: 'power_shot',
      aimDirection: aim,
      power: 0.9,
      balance: 0.25,
      bodyAlignment: 0.3,
      timing: 0.4,
      playerSpeedMps: 7.5,
      deterministicErrorSign: 1,
    });
    expect(offBalance.launchSpeedMps).toBeLessThan(planted.launchSpeedMps * 0.9);
    expect(Math.abs(offBalance.angularErrorDeg)).toBeGreaterThan(
      Math.abs(planted.angularErrorDeg) + 4.0
    );
  });

  it('differentiates dry turf, wet pitch, and street concrete bounce, rolling resistance, and spin coupling', () => {
    const measureBounceHeight = (surface: 'dry_turf' | 'wet_pitch' | 'street_concrete') => {
      const eng = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, surface);
      eng.resetBall(new THREE.Vector3(0, 3.0, 0), new THREE.Vector3(0, 0, 0));
      let hitGround = false;
      let peakAfterBounce = 0;
      for (let i = 0; i < 240; i++) {
        eng.step(DT_120HZ);
        if (!hitGround && eng.position.y <= BALL_RADIUS_M + 0.02 && eng.velocity.y > 0) {
          hitGround = true;
        }
        if (hitGround && eng.position.y > peakAfterBounce) {
          peakAfterBounce = eng.position.y;
        }
      }
      return peakAfterBounce;
    };

    const hDry = measureBounceHeight('dry_turf');
    const hWet = measureBounceHeight('wet_pitch');
    const hStreet = measureBounceHeight('street_concrete');
    expect(hStreet).toBeGreaterThan(hDry);
    expect(hDry).toBeGreaterThan(hWet);

    // Rolling distance on wet pitch > dry turf due to lower rolling resistance
    const measureRollDist = (surface: 'dry_turf' | 'wet_pitch' | 'street_concrete') => {
      const eng = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, surface);
      eng.resetBall(new THREE.Vector3(-18, BALL_RADIUS_M, 0), new THREE.Vector3(4.2, 0, 0));
      for (let i = 0; i < 720; i++) eng.step(DT_120HZ);
      return eng.position.x - -18;
    };
    expect(measureRollDist('wet_pitch')).toBeGreaterThan(measureRollDist('dry_turf') + 2.0);
    expect(measureRollDist('street_concrete')).toBeGreaterThan(measureRollDist('wet_pitch'));

    // Topspin kicks forward faster after bounce than heavy backspin
    const runSpinBounce = (wz: number) => {
      const eng = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, 'dry_turf');
      // Forward +X: topspin has wz < 0 (bottom moves -X), backspin has wz > 0 (bottom moves +X)
      eng.resetBall(
        new THREE.Vector3(-5, 1.5, 0),
        new THREE.Vector3(8, -4, 0),
        new THREE.Vector3(0, 0, wz)
      );
      for (let i = 0; i < 50; i++) eng.step(DT_120HZ);
      return eng.velocity.x;
    };
    expect(runSpinBounce(-40)).toBeGreaterThan(runSpinBounce(40) + 1.2);
  });

  it('prevents tunneling across 1,000 swept CCD shots at 38 m/s against goalposts, crossbar, and player capsules', () => {
    const halfL = DEFAULT_5V5_PITCH.playLength / 2;
    const halfGW = DEFAULT_5V5_PITCH.goalWidth / 2;
    const gh = DEFAULT_5V5_PITCH.goalHeight;
    let tunneled = 0;

    // 500 shots straight at East right goalpost (x = halfL, z = halfGW)
    for (let i = 0; i < 500; i++) {
      const eng = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, 'dry_turf');
      const offsetX = 0.25 + (i / 500) * 1.4; // vary phase relative to 120Hz step boundary
      const heightY = 0.2 + (i % 15) * 0.11;
      eng.resetBall(
        new THREE.Vector3(halfL - offsetX, heightY, halfGW),
        new THREE.Vector3(38.0, 0, 0)
      );
      let bounced = false;
      for (let s = 0; s < 12; s++) {
        eng.step(DT_120HZ);
        if (eng.velocity.x < 0) {
          bounced = true;
          break;
        }
      }
      if (!bounced || eng.position.x > halfL + 0.05) tunneled++;
    }

    // 250 shots at East crossbar (x = halfL, y = gh, z = 0)
    for (let i = 0; i < 250; i++) {
      const eng = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, 'dry_turf');
      const offsetX = 0.25 + (i / 250) * 1.2;
      eng.resetBall(new THREE.Vector3(halfL - offsetX, gh, 0), new THREE.Vector3(38.0, 0, 0));
      let bounced = false;
      for (let s = 0; s < 12; s++) {
        eng.step(DT_120HZ);
        if (eng.velocity.x < 0) {
          bounced = true;
          break;
        }
      }
      if (!bounced) tunneled++;
    }

    // 250 shots at a player capsule standing at (0, 0, 0)
    const defender = makePlayerCapsule('def_1', new THREE.Vector3(0, 0, 0), 1.82, 0.34);
    for (let i = 0; i < 250; i++) {
      const eng = new BallPhysicsEngine(DEFAULT_5V5_PITCH, null, 'dry_turf');
      eng.setPlayerColliders([defender]);
      const offsetX = 0.48 + (i / 250) * 1.2;
      eng.resetBall(new THREE.Vector3(-offsetX, 0.95, 0), new THREE.Vector3(38.0, 0, 0));
      let bounced = false;
      for (let s = 0; s < 12; s++) {
        eng.step(DT_120HZ);
        if (eng.velocity.x < 0) {
          bounced = true;
          break;
        }
      }
      if (!bounced || eng.position.x > 0.1) tunneled++;
    }

    expect(tunneled).toBe(0);
  });

  it('verifies full-sphere FIFA goal-line detection and deformable goal net catch + ripple', () => {
    const bus = new EventBus<GameEventMap>();
    const goals: Array<{ goalSide: -1 | 1 }> = [];
    const netHits: number[] = [];
    bus.on('physics:goal', (g) => goals.push({ goalSide: g.goalSide }));
    bus.on('physics:collision', (c) => {
      if (c.kind === 'net') netHits.push(c.impactSpeed);
    });

    const tracker = new ResourceTracker();
    const netMat = tracker.track(new THREE.MeshBasicMaterial());
    const eastNet = new GoalNetClothSim(DEFAULT_5V5_PITCH, 1, netMat, tracker);
    const engine = new BallPhysicsEngine(DEFAULT_5V5_PITCH, bus, 'dry_turf');
    engine.setGoalNets([eastNet]);

    const halfL = DEFAULT_5V5_PITCH.playLength / 2;

    // 1. Ball partially over line (center at halfL + 0.04 < halfL + 0.11) must NOT count as a goal
    engine.resetBall(new THREE.Vector3(halfL + 0.04, 0.6, 0), new THREE.Vector3(0, 0, 0));
    engine.step(DT_120HZ);
    expect(goals.length).toBe(0);

    // 2. Drive a 24 m/s shot cleanly into the East goal pocket
    engine.resetBall(new THREE.Vector3(halfL - 2.0, 1.0, 0), new THREE.Vector3(24.0, 0.4, 0));
    let peakNetRipple = 0;
    for (let s = 0; s < 90; s++) {
      engine.step(DT_120HZ);
      peakNetRipple = Math.max(peakNetRipple, eastNet.getMaxDisplacement());
    }

    expect(goals.length).toBe(1);
    expect(goals[0]!.goalSide).toBe(1);
    expect(netHits.length).toBeGreaterThanOrEqual(1);
    expect(peakNetRipple).toBeGreaterThan(0.08);
    // Ball stays caught inside the goal pocket and loses > 75% of inward velocity
    expect(engine.position.x).toBeLessThanOrEqual(halfL + DEFAULT_5V5_PITCH.goalDepth + 0.05);
    expect(engine.velocity.length()).toBeLessThan(6.0);

    tracker.disposeAll();
  });
});
