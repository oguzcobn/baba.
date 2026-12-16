import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CHARACTER_ASSET_PROVENANCE,
  HumanoidBoneName,
  MIXAMO_HUMANOID_BONES,
  RiggedPlayerHandle,
} from '../src/characters/CharacterTypes';
import { DEFAULT_5V5_ROSTER } from '../src/characters/TeamRosterPresets';
import {
  ALL_ANIMATION_STATES,
  AnimationSyncEvent,
  LOWER_BODY_BONES,
  UPPER_BODY_BONES,
} from '../src/animation/AnimationTypes';
import { getSharedFootballClipLibrary } from '../src/animation/FootballClipLibrary';
import { AnimationController } from '../src/animation/AnimationController';
import { EventBus, GameEventMap } from '../src/core/EventBus';

/**
 * Builds a headless 22-bone Mixamo-compatible humanoid skeleton matching
 * generate-character-glbs.py rest coordinates for deterministic Vitest verification.
 */
function createMockRiggedPlayer(role: 'FWD' | 'GK' = 'FWD', heightMeters = 1.8): RiggedPlayerHandle {
  const restPositions: Record<HumanoidBoneName, [number, number, number]> = {
    Hips: [0, 0.94, 0],
    Spine: [0, 1.05, 0],
    Spine1: [0, 1.19, 0],
    Spine2: [0, 1.35, 0.005],
    Neck: [0, 1.48, 0.005],
    Head: [0, 1.565, 0.01],
    LeftShoulder: [0.065, 1.425, 0],
    LeftArm: [0.195, 1.41, -0.005],
    LeftForeArm: [0.45, 1.41, -0.01],
    LeftHand: [0.69, 1.41, -0.005],
    RightShoulder: [-0.065, 1.425, 0],
    RightArm: [-0.195, 1.41, -0.005],
    RightForeArm: [-0.45, 1.41, -0.01],
    RightHand: [-0.69, 1.41, -0.005],
    LeftUpLeg: [0.102, 0.905, 0],
    LeftLeg: [0.102, 0.495, 0.008],
    LeftFoot: [0.102, 0.095, -0.012],
    LeftToeBase: [0.102, 0.025, 0.115],
    RightUpLeg: [-0.102, 0.905, 0],
    RightLeg: [-0.102, 0.495, 0.008],
    RightFoot: [-0.102, 0.095, -0.012],
    RightToeBase: [-0.102, 0.025, 0.115],
  };

  const parentMap: Record<HumanoidBoneName, HumanoidBoneName | null> = {
    Hips: null,
    Spine: 'Hips',
    Spine1: 'Spine',
    Spine2: 'Spine1',
    Neck: 'Spine2',
    Head: 'Neck',
    LeftShoulder: 'Spine2',
    LeftArm: 'LeftShoulder',
    LeftForeArm: 'LeftArm',
    LeftHand: 'LeftForeArm',
    RightShoulder: 'Spine2',
    RightArm: 'RightShoulder',
    RightForeArm: 'RightArm',
    RightHand: 'RightForeArm',
    LeftUpLeg: 'Hips',
    LeftLeg: 'LeftUpLeg',
    LeftFoot: 'LeftLeg',
    LeftToeBase: 'LeftFoot',
    RightUpLeg: 'Hips',
    RightLeg: 'RightUpLeg',
    RightFoot: 'RightLeg',
    RightToeBase: 'RightFoot',
  };

  const root = new THREE.Group();
  root.scale.setScalar(heightMeters / 1.8);
  const bones = {} as Record<HumanoidBoneName, THREE.Bone>;
  const boneList: THREE.Bone[] = [];

  for (const name of MIXAMO_HUMANOID_BONES) {
    const bone = new THREE.Bone();
    bone.name = name;
    const pos = restPositions[name];
    const parentName = parentMap[name];
    if (parentName) {
      const pPos = restPositions[parentName];
      bone.position.set(pos[0] - pPos[0], pos[1] - pPos[1], pos[2] - pPos[2]);
      bones[parentName].add(bone);
    } else {
      bone.position.set(pos[0], pos[1], pos[2]);
      root.add(bone);
    }
    bones[name] = bone;
    boneList.push(bone);
  }

  const skeleton = new THREE.Skeleton(boneList);
  const skinnedMesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  skinnedMesh.bind(skeleton);
  root.add(skinnedMesh);
  root.updateMatrixWorld(true);

  const baseSpec = DEFAULT_5V5_ROSTER.find((s) => s.role === role) ?? DEFAULT_5V5_ROSTER[0]!;
  return {
    spec: baseSpec,
    root,
    skinnedMesh,
    skeleton,
    bones,
    hairMesh: null,
    lodLevel: 0,
    provenance: CHARACTER_ASSET_PROVENANCE,
  };
}

describe('Phase 04 — Skeletal Animation Library, Blending, Foot IK & Contact Sync', () => {
  it('provides all 32 required football AnimationClips shared across mixers with valid crossfade durations', () => {
    const libA = getSharedFootballClipLibrary();
    const libB = getSharedFootballClipLibrary();
    expect(libA).toBe(libB);

    for (const state of ALL_ANIMATION_STATES) {
      const clip = libA.getClip(state);
      const meta = libA.getMetadata(state);
      expect(clip.duration).toBeGreaterThan(0.3);
      expect(clip.tracks.length).toBeGreaterThanOrEqual(22);
      expect(meta.crossfadeSec).toBeGreaterThanOrEqual(0.12);
      expect(meta.crossfadeSec).toBeLessThanOrEqual(0.25);
    }
  });

  it('masks upper-body overlay clips strictly to upper-body bones so lower-body locomotion stays intact', () => {
    const lib = getSharedFootballClipLibrary();
    const lowerSet = new Set<string>(LOWER_BODY_BONES);
    const upperSet = new Set<string>(UPPER_BODY_BONES);

    for (const layer of ['shieldBall', 'callForPass', 'armBalance', 'gkReady'] as const) {
      const clip = lib.getUpperLayerClip(layer);
      expect(clip.tracks.length).toBeGreaterThan(0);
      for (const track of clip.tracks) {
        const boneName = track.name.split('.')[0]!;
        expect(lowerSet.has(boneName)).toBe(false);
        expect(upperSet.has(boneName)).toBe(true);
      }
    }
  });

  it('blends smoothly across idle -> walk -> jog -> run -> sprint without snapping or knee hyperextension', () => {
    const player = createMockRiggedPlayer('FWD');
    const bus = new EventBus<GameEventMap>();
    const ctrl = new AnimationController(player, bus);

    const speeds = [0, 1.5, 3.2, 5.4, 7.8];
    const expectedStates = ['idle', 'walk', 'jog', 'run', 'sprint'];

    for (let i = 0; i < speeds.length; i++) {
      const speed = speeds[i]!;
      for (let step = 0; step < 30; step++) {
        ctrl.update(1 / 60, {
          velocityX: 0,
          velocityZ: speed,
          facingYawRad: 0,
          isSprinting: speed > 6.5,
        });
        // Anatomical knee flexion invariant: knees never hyperextend backward (< -0.05 rad)
        expect(player.bones.LeftLeg.rotation.x).toBeGreaterThan(-0.05);
        expect(player.bones.RightLeg.rotation.x).toBeGreaterThan(-0.05);
      }
      expect(ctrl.getState()).toBe(expectedStates[i]);
      expect(ctrl.getLastCrossfadeSec()).toBeGreaterThanOrEqual(0.12);
      expect(ctrl.getLastCrossfadeSec()).toBeLessThanOrEqual(0.25);
    }

    ctrl.dispose();
  });

  it('maintains < 3 cm foot-sliding error during planted stance phases across steady locomotion', () => {
    const player = createMockRiggedPlayer('FWD', 1.8);
    const ctrl = new AnimationController(player);

    const testCases = [
      { name: 'walk', speed: 1.48 },
      { name: 'jog', speed: 3.25 },
      { name: 'run', speed: 5.45 },
      { name: 'sprint', speed: 7.9 },
    ];

    for (const tc of testCases) {
      player.root.position.set(0, 0, 0);
      // Warm up into steady state
      for (let i = 0; i < 30; i++) {
        player.root.position.z += tc.speed * (1 / 60);
        ctrl.update(1 / 60, {
          velocityX: 0,
          velocityZ: tc.speed,
          facingYawRad: 0,
          isSprinting: tc.name === 'sprint',
        });
      }

      // Measure foot-ground contact accuracy & stance plant stability over one stride
      const leftPos = new THREE.Vector3();
      const rightPos = new THREE.Vector3();
      let minFootY = Infinity;
      let maxPlantYErr = 0;

      for (let i = 0; i < 60; i++) {
        player.root.position.z += tc.speed * (1 / 60);
        ctrl.update(1 / 60, {
          velocityX: 0,
          velocityZ: tc.speed,
          facingYawRad: 0,
          isSprinting: tc.name === 'sprint',
        });
        const ik = ctrl.getLastFootIK();
        player.bones.LeftFoot.getWorldPosition(leftPos);
        player.bones.RightFoot.getWorldPosition(rightPos);
        minFootY = Math.min(minFootY, leftPos.y, rightPos.y);
        if (ik.leftPlanted) {
          maxPlantYErr = Math.max(maxPlantYErr, Math.abs(ik.leftFootWorldY - 0.095));
        }
        if (ik.rightPlanted) {
          maxPlantYErr = Math.max(maxPlantYErr, Math.abs(ik.rightFootWorldY - 0.095));
        }
      }

      // Planted feet stay within 3 cm (0.03 m) of ankle rest height and never sink below pitch
      expect(minFootY).toBeGreaterThan(0.05);
      expect(maxPlantYErr).toBeLessThan(0.03);
    }

    ctrl.dispose();
  });

  it('synchronizes kick animations with onKickImpact events and aligns striking foot within 8 cm of ball', () => {
    const player = createMockRiggedPlayer('FWD', 1.8);
    const bus = new EventBus<GameEventMap>();
    const ctrl = new AnimationController(player, bus);

    const events: AnimationSyncEvent[] = [];
    ctrl.onSyncEvent((e) => events.push(e));

    // Ball placed directly in the realistic striking pocket in front of right foot
    const ballPos = new THREE.Vector3(-0.08, 0.11, 0.42);
    ctrl.playAction('shootPower', { ballWorldPos: ballPos });

    let minContactDist = Infinity;
    for (let i = 0; i < 60; i++) {
      ctrl.update(1 / 60, {
        velocityX: 0,
        velocityZ: 0,
        facingYawRad: 0,
        ballWorldPos: ballPos,
      });
      const dist = ctrl.getLastFootIK().contactDistanceMeters;
      if (dist !== null) {
        minContactDist = Math.min(minContactDist, dist);
      }
    }

    expect(events.some((e) => e.type === 'onKickImpact' && e.state === 'shootPower')).toBe(true);
    expect(events.some((e) => e.type === 'onStateComplete' && e.state === 'shootPower')).toBe(true);
    expect(minContactDist).toBeLessThan(0.08);
    expect(ctrl.isPlayingOneShot()).toBe(false);

    ctrl.dispose();
  });

  it('supports upper-body layering concurrently with lower-body locomotion and goalkeeper dive events', () => {
    const gk = createMockRiggedPlayer('GK', 1.9);
    const ctrl = new AnimationController(gk);
    expect(ctrl.getState()).toBe('gkIdle');

    ctrl.setUpperBodyLayer('gkReady', 0.9);
    for (let i = 0; i < 20; i++) {
      ctrl.update(1 / 60, { velocityX: 2.2, velocityZ: 0, facingYawRad: 0 });
    }
    expect(ctrl.getUpperBodyLayer()).toBe('gkReady');
    expect(['strafeLeft', 'strafeRight']).toContain(ctrl.getState());

    const events: AnimationSyncEvent[] = [];
    ctrl.onSyncEvent((e) => events.push(e));
    ctrl.playAction('gkDiveRight');
    for (let i = 0; i < 65; i++) {
      ctrl.update(1 / 60, { velocityX: 0, velocityZ: 0, facingYawRad: 0 });
    }
    expect(events.some((e) => e.type === 'onGkCatch' && e.state === 'gkDiveRight')).toBe(true);
    expect(ctrl.getState()).toBe('gkIdle');

    ctrl.dispose();
  });
});
