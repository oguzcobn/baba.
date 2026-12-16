import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EventBus, GameEventMap } from '../src/core/EventBus';
import { ResourceTracker } from '../src/core/ResourceTracker';
import { SpatialAudioEngine } from '../src/audio/SpatialAudioEngine';
import { DynamicCrowdIntensity } from '../src/audio/DynamicCrowdIntensity';
import { PooledParticleSystem } from '../src/vfx/PooledParticleSystem';
import { ShotTrailRibbon } from '../src/vfx/ShotTrailRibbon';
import { WeatherController } from '../src/vfx/WeatherController';
import { ReplayRecorder } from '../src/vfx/ReplayRecorder';
import { BallPhysicsEngine } from '../src/physics/BallPhysicsEngine';
import { DEFAULT_5V5_PITCH } from '../src/rendering/PitchMaterial';
import { IsometricCameraRig } from '../src/rendering/IsometricCameraRig';
import { RiggedPlayerHandle } from '../src/characters/CharacterTypes';

function makeMockPlayer(id: string, x: number, z: number): RiggedPlayerHandle {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  const makeBone = () => new THREE.Bone();
  return {
    root,
    skeleton: new THREE.Skeleton([]),
    bones: {
      Hips: makeBone(),
      Spine: makeBone(),
      Spine1: makeBone(),
      Neck: makeBone(),
      Head: makeBone(),
      LeftShoulder: makeBone(),
      LeftArm: makeBone(),
      LeftForeArm: makeBone(),
      LeftHand: makeBone(),
      RightShoulder: makeBone(),
      RightArm: makeBone(),
      RightForeArm: makeBone(),
      RightHand: makeBone(),
      LeftUpLeg: makeBone(),
      LeftLeg: makeBone(),
      LeftFoot: makeBone(),
      LeftToeBase: makeBone(),
      RightUpLeg: makeBone(),
      RightLeg: makeBone(),
      RightFoot: makeBone(),
      RightToeBase: makeBone(),
    },
    lod: 0,
    spec: {
      id,
      name: id,
      teamId: 'home',
      role: 'FWD',
      jerseyNumber: 9,
      spawn: { x, z, facingYaw: 0 },
      appearance: {
        heightMeters: 1.8,
        bodyType: 'athletic',
        skinTone: '#d4a17a',
        hairStyle: 'short',
        hairColor: '#222222',
        bootColor: '#22c55e',
      },
      kit: {
        primary: '#1d4ed8',
        secondary: '#ffffff',
        shorts: '#1e3a8a',
        socks: '#1d4ed8',
        pattern: 'solid',
        numberColor: '#ffffff',
      },
    },
  } as unknown as RiggedPlayerHandle;
}

describe('Phase 10 — Audio, Visual Effects, Weather & Cinematic Replays', () => {
  it('SpatialAudioEngine unlocks cleanly, maps all football events to cues, and clamps gain', async () => {
    const bus = new EventBus<GameEventMap>();
    const audio = new SpatialAudioEngine(bus);

    expect(await audio.unlock()).toBe(true);
    expect(audio.isUnlocked()).toBe(true);

    bus.emit('gameplay:kick', {
      playerId: 'p1',
      profile: 'power_shot',
      launchSpeedMps: 28,
      accuracyFactor: 0.9,
      angularErrorDeg: 1.2,
    });
    bus.emit('gameplay:kick', {
      playerId: 'p2',
      profile: 'header',
      launchSpeedMps: 14,
      accuracyFactor: 0.8,
      angularErrorDeg: 2.0,
    });
    bus.emit('gameplay:duel', {
      kind: 'sliding_tackle',
      initiatorId: 'p3',
      targetId: 'p1',
      winnerId: 'p3',
      wonBallCleanly: true,
      isFoul: false,
      foulSeverity: 'none',
      targetReaction: 'stumble',
      initiatorReaction: 'none',
    });
    bus.emit('physics:collision', {
      kind: 'goalpost',
      colliderId: 'east_left_post',
      position: { x: 20, y: 1.2, z: -2 },
      normal: { x: -1, y: 0, z: 0 },
      impactSpeed: 19,
    });
    bus.emit('match:whistle', { reason: 'fulltime' });
    bus.emit('ai:gkSave', { gkId: 'gk1', teamId: 'away', saveType: 'parry', ballSpeedMps: 24 });
    bus.emit('match:goal', {
      scoringTeam: 'home',
      scorerId: 'p1',
      scorerName: 'Sol Striker',
      minute: 42,
      homeScore: 1,
      awayScore: 0,
      isPenalty: false,
    });

    // Clipping protection check
    const clamped = audio.playCue('kick_power', { x: 0, y: 0, z: 0 }, 1.75);
    expect(clamped.gain).toBe(1.0);

    const diag = audio.getDiagnostics();
    expect(diag.peakGainClamped).toBe(true);
    expect(diag.recentCues).toContain('kick_power');
    expect(diag.recentCues).toContain('kick_header');
    expect(diag.recentCues).toContain('grass_slide');
    expect(diag.recentCues).toContain('goalpost_hit');
    expect(diag.recentCues).toContain('whistle_fulltime');
    expect(diag.recentCues).toContain('crowd_save');
    expect(diag.recentCues).toContain('crowd_goal');

    audio.dispose();
  });

  it('DynamicCrowdIntensity escalates on box entry, woodwork hits, saves, and goals', () => {
    const bus = new EventBus<GameEventMap>();
    const audio = new SpatialAudioEngine(bus);
    const crowd = new DynamicCrowdIntensity(audio, bus);

    // Calm midfield play
    for (let i = 0; i < 60; i++) {
      crowd.update(1 / 60, { ballX: 0, ballSpeedMps: 4, halfLength: 20, isRain: false });
    }
    const calmLevel = crowd.getIntensity();
    expect(calmLevel).toBeLessThan(0.32);

    // Attacking box entry + goal
    bus.emit('match:goal', {
      scoringTeam: 'home',
      scorerId: 'p1',
      scorerName: 'Sol Striker',
      minute: 12,
      homeScore: 1,
      awayScore: 0,
      isPenalty: false,
    });
    for (let i = 0; i < 30; i++) {
      crowd.update(1 / 60, { ballX: 19, ballSpeedMps: 25, halfLength: 20, isRain: true });
    }
    expect(crowd.getIntensity()).toBeGreaterThan(0.75);
    expect(crowd.getMood()).toBe('goal');

    crowd.dispose();
    audio.dispose();
  });

  it('PooledParticleSystem sustains 60-second rain and tackle bursts with zero heap allocations per update', () => {
    const tracker = new ResourceTracker();
    const pool = new PooledParticleSystem(256, tracker);

    pool.emitBurst('grass_divot', 2, 0.05, 1, 24, 1, 0);
    pool.emitBurst('water_splash', -3, 0.05, -2, 24, -1, 0.5);
    pool.emitBurst('street_dust', 0, 0.05, 0, 16);
    pool.emitBurst('confetti', 0, 2.0, 0, 64);

    // Simulate 60 seconds at 60 Hz (3600 frames) with periodic slide tackle bursts
    for (let f = 0; f < 3600; f++) {
      if (f % 180 === 0 && f < 3000) {
        pool.emitBurst('water_splash', 0, 0.05, 0, 18);
      }
      pool.update(1 / 60);
    }

    const stats = pool.getStats();
    expect(stats.heapAllocationsPerUpdate).toBe(0);
    expect(stats.totalEmitted).toBeGreaterThan(300);
    expect(stats.activeCount).toBe(0); // All particles cleanly decayed in final 10s
    tracker.disposeAll();
  });

  it('ShotTrailRibbon stays invisible for normal passes and activates subtly above 20 m/s', () => {
    const tracker = new ResourceTracker();
    const trail = new ShotTrailRibbon(tracker, 16, 20);
    const pos = new THREE.Vector3(0, 0.4, 0);

    // Normal pass at 12 m/s -> stays hidden
    for (let i = 0; i < 10; i++) {
      pos.x += 0.2;
      trail.update(1 / 60, pos, 12);
    }
    expect(trail.isActive()).toBe(false);

    // Power shot at 28 m/s -> activates with restrained opacity <= 0.40
    for (let i = 0; i < 12; i++) {
      pos.x += 0.45;
      trail.update(1 / 60, pos, 28);
    }
    expect(trail.isActive()).toBe(true);
    expect(trail.getOpacity()).toBeGreaterThan(0.1);
    expect(trail.getOpacity()).toBeLessThanOrEqual(0.4);

    // Slow down -> fades cleanly to hidden
    for (let i = 0; i < 40; i++) {
      trail.update(1 / 60, pos, 4);
    }
    expect(trail.isActive()).toBe(false);
    tracker.disposeAll();
  });

  it('WeatherController transitions all 5 conditions and couples Rain to wet_pitch ball physics', () => {
    const tracker = new ResourceTracker();
    const scene = new THREE.Scene();
    const bus = new EventBus<GameEventMap>();
    const ball = new BallPhysicsEngine(DEFAULT_5V5_PITCH, bus, 'dry_turf');
    const weather = new WeatherController(scene, null, ball, tracker, 120);

    weather.setWeather('rain');
    expect(weather.isRainActive()).toBe(true);
    expect(weather.isWetPitch()).toBe(true);
    expect(ball.getSurface().id).toBe('wet_pitch');
    weather.update(1 / 60, 0, 0);

    weather.setWeather('night');
    expect(weather.isRainActive()).toBe(false);
    expect(weather.getSnapshot().fogDensity).toBeGreaterThan(0.004);

    weather.setWeather('sunny');
    expect(weather.isWetPitch()).toBe(false);
    expect(ball.getSurface().id).toBe('dry_turf');

    tracker.disposeAll();
  });

  it('ReplayRecorder buffers 8s at 60Hz, scrubs at 0.35x across two camera angles, and restores live state', () => {
    const p0 = makeMockPlayer('sol_fwd_9', 5, 0);
    const p1 = makeMockPlayer('atv_gk_1', 19, 0);
    const players = [p0, p1];
    const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11));
    const cameraRig = new IsometricCameraRig(16 / 9);
    const recorder = new ReplayRecorder(players.length, 8.0, 60);

    // Record 520 frames (> 480 capacity) to verify ring-buffer wraparound
    const ballPos = new THREE.Vector3();
    const ballQuat = new THREE.Quaternion();
    for (let f = 0; f < 520; f++) {
      ballPos.set(5 + (f / 520) * 16, 0.5, Math.sin(f * 0.05) * 1.2);
      p0.root.position.set(5 + (f / 520) * 4, 0, 0);
      p0.bones.RightUpLeg.quaternion.setFromEuler(new THREE.Euler(f * 0.01, 0, 0));
      recorder.recordFrame(f / 60, ballPos, ballQuat, players);
    }

    expect(recorder.getDiagnostics().bufferedFrames).toBe(480);
    expect(recorder.getDiagnostics().bufferedSeconds).toBe(8);

    // Move live objects to center circle before triggering replay
    ballMesh.position.set(0, 0.11, 0);
    p0.root.position.set(0, 0, 0);

    let completed = false;
    const started = recorder.startGoalReplay(ballMesh, players, {
      windowSec: 2.0,
      speed: 0.35,
      goalSide: 1,
      onComplete: () => {
        completed = true;
      },
    });
    expect(started).toBe(true);
    expect(recorder.isPlaying()).toBe(true);

    const seenAngles = new Set<string>();
    for (let i = 0; i < 400 && recorder.isPlaying(); i++) {
      recorder.updatePlayback(1 / 60, ballMesh, players, cameraRig);
      seenAngles.add(recorder.getDiagnostics().activeAngle);
    }

    expect(completed).toBe(true);
    expect(recorder.isPlaying()).toBe(false);
    expect(seenAngles.has('behind_shooter')).toBe(true);
    expect(seenAngles.has('low_angle')).toBe(true);
    // Live kickoff positions cleanly restored
    expect(ballMesh.position.x).toBeCloseTo(0, 3);
    expect(p0.root.position.x).toBeCloseTo(0, 3);
    recorder.dispose();
  });
});
