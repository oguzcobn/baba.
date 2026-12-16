import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  CHARACTER_ASSET_PROVENANCE,
  HumanoidBoneName,
  MIXAMO_HUMANOID_BONES,
} from '../src/characters/CharacterTypes';
import { CHARACTER_ASSET_MANIFEST } from '../src/characters/RiggedPlayerFactory';
import { applyAthleticReadyPose, applyBodyTypeAndProportions } from '../src/characters/BodyTypeScaler';
import { buildCharacterShowcaseSpecs, DEFAULT_5V5_ROSTER } from '../src/characters/TeamRosterPresets';

function parseGlbJson(filePath: string): Record<string, unknown> {
  const buf = fs.readFileSync(filePath);
  expect(buf.readUInt32LE(0)).toBe(0x46546c67); // "glTF"
  expect(buf.readUInt32LE(4)).toBe(2);          // version 2
  const jsonLen = buf.readUInt32LE(12);
  expect(buf.readUInt32LE(16)).toBe(0x4e4f534a); // "JSON"
  return JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
}

function makeMockBoneMap(): Record<HumanoidBoneName, THREE.Bone> {
  const map = {} as Record<HumanoidBoneName, THREE.Bone>;
  for (const name of MIXAMO_HUMANOID_BONES) {
    const b = new THREE.Bone();
    b.name = name;
    map[name] = b;
  }
  return map;
}

describe('Phase 03 Professional 3D Football Character Models', () => {
  it('ships valid rigged glTF 2.0 GLB assets with all 22 Mixamo-compatible bones and LOD reduction', () => {
    const baseDir = path.resolve('public/assets/characters');
    const lod0 = parseGlbJson(path.join(baseDir, 'footballer_lod0.glb')) as {
      nodes: Array<{ name: string }>;
      skins: Array<{ joints: number[] }>;
      meshes: Array<{ primitives: Array<{ attributes: Record<string, number>; indices: number }> }>;
      accessors: Array<{ count: number }>;
    };
    const lod1 = parseGlbJson(path.join(baseDir, 'footballer_lod1.glb')) as typeof lod0;
    const gk0 = parseGlbJson(path.join(baseDir, 'goalkeeper_lod0.glb')) as typeof lod0;
    const hair = parseGlbJson(path.join(baseDir, 'hairstyles.glb')) as {
      meshes: Array<{ name: string }>;
    };

    for (const gltf of [lod0, lod1, gk0]) {
      expect(gltf.skins.length).toBe(1);
      expect(gltf.skins[0]!.joints.length).toBe(MIXAMO_HUMANOID_BONES.length);
      const nodeNames = new Set(gltf.nodes.map((n) => n.name));
      for (const bone of MIXAMO_HUMANOID_BONES) {
        expect(nodeNames.has(bone)).toBe(true);
      }
      const attrs = gltf.meshes[0]!.primitives[0]!.attributes;
      expect(attrs.POSITION).toBeDefined();
      expect(attrs.NORMAL).toBeDefined();
      expect(attrs.TEXCOORD_0).toBeDefined();
      expect(attrs.JOINTS_0).toBeDefined();
      expect(attrs.WEIGHTS_0).toBeDefined();
    }

    const lod0Tris = lod0.accessors[lod0.meshes[0]!.primitives[0]!.indices]!.count / 3;
    const lod1Tris = lod1.accessors[lod1.meshes[0]!.primitives[0]!.indices]!.count / 3;
    expect(lod0Tris).toBeGreaterThan(2500);
    expect(lod1Tris).toBeLessThan(lod0Tris);
    expect(hair.meshes.length).toBe(6);
  });

  it('defines a 10-player 5v5 roster with distinct roles, body types, hairstyles, and team numbers', () => {
    expect(DEFAULT_5V5_ROSTER.length).toBe(10);
    const home = DEFAULT_5V5_ROSTER.filter((p) => p.teamId === 'home');
    const away = DEFAULT_5V5_ROSTER.filter((p) => p.teamId === 'away');
    expect(home.length).toBe(5);
    expect(away.length).toBe(5);
    expect(home.filter((p) => p.role === 'GK').length).toBe(1);
    expect(away.filter((p) => p.role === 'GK').length).toBe(1);

    // Unique jersey numbers per team
    expect(new Set(home.map((p) => p.number)).size).toBe(5);
    expect(new Set(away.map((p) => p.number)).size).toBe(5);

    // Distinct hairstyles and body types represented
    expect(new Set(DEFAULT_5V5_ROSTER.map((p) => p.appearance.hairStyle)).size).toBe(6);
    expect(new Set(DEFAULT_5V5_ROSTER.map((p) => p.appearance.bodyType)).size).toBe(5);
    expect(buildCharacterShowcaseSpecs().length).toBe(6);
  });

  it('scales height/body proportions accurately and poses characters out of T-pose', () => {
    const agileRoot = new THREE.Group();
    const agileBones = makeMockBoneMap();
    const agileSpec = DEFAULT_5V5_ROSTER.find((p) => p.appearance.bodyType === 'agile')!;
    applyBodyTypeAndProportions(agileRoot, agileBones, agileSpec.appearance);
    applyAthleticReadyPose(agileBones, agileSpec.role, 1);

    const powerRoot = new THREE.Group();
    const powerBones = makeMockBoneMap();
    const powerSpec = DEFAULT_5V5_ROSTER.find((p) => p.appearance.bodyType === 'powerful')!;
    applyBodyTypeAndProportions(powerRoot, powerBones, powerSpec.appearance);
    applyAthleticReadyPose(powerBones, powerSpec.role, 2);

    expect(powerRoot.scale.y).toBeGreaterThan(agileRoot.scale.y);
    expect(powerBones.Spine2.scale.x).toBeGreaterThan(agileBones.Spine2.scale.x);
    expect(Math.abs(agileBones.LeftArm.rotation.z)).toBeGreaterThan(0.8);
    expect(Math.abs(powerBones.RightArm.rotation.z)).toBeGreaterThan(0.8);

    const gkBones = makeMockBoneMap();
    applyAthleticReadyPose(gkBones, 'GK', 0);
    expect(gkBones.LeftLeg.rotation.x).toBeGreaterThan(0.5);
  });

  it('registers all character GLBs in the progressive manifest under the characters stage', () => {
    expect(CHARACTER_ASSET_MANIFEST.length).toBe(4);
    for (const item of CHARACTER_ASSET_MANIFEST) {
      expect(item.stage).toBe('characters');
      expect(item.kind).toBe('gltf');
    }
    expect(CHARACTER_ASSET_PROVENANCE.boneStandard).toBe('mixamo-22');
  });
});
