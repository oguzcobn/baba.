import * as THREE from 'three';

export type BodyType = 'agile' | 'balanced' | 'athletic' | 'powerful' | 'goalkeeper';
export type HairStyleId = 'fade' | 'crop' | 'curls' | 'undercut' | 'flow' | 'ponytail';
export type FaceStructure = 'sharp' | 'broad' | 'oval';
export type KitPattern = 'solid' | 'stripes' | 'hoops' | 'sash' | 'halves';
export type PlayerRole = 'GK' | 'DEF' | 'MID' | 'FWD';
export type CharacterLODLevel = 0 | 1;

export const MIXAMO_HUMANOID_BONES = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'LeftToeBase',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
  'RightToeBase',
] as const;

export type HumanoidBoneName = (typeof MIXAMO_HUMANOID_BONES)[number];

export interface TeamKitConfig {
  teamName: string;
  shortCode: string;
  pattern: KitPattern;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  shortsColor: string;
  socksColor: string;
  numberColor: string;
  crestColor: string;
}

export interface PlayerAppearance {
  heightMeters: number; // 1.68m - 1.98m
  weightKg: number;     // 62kg - 94kg
  bodyType: BodyType;
  faceStructure: FaceStructure;
  skinTone: string;
  hairStyle: HairStyleId;
  hairColor: string;
  bootPrimaryColor: string;
  bootAccentColor: string;
  gloveColor?: string;
}

export interface PlayerAttributes {
  pace: number;       // 1-99
  agility: number;    // 1-99
  strength: number;   // 1-99
  balance: number;    // 1-99
  stamina: number;    // 1-99
  dribbling: number;  // 1-99
  passing: number;    // 1-99
  shooting: number;   // 1-99
  defending: number;  // 1-99
  goalkeeping: number;// 1-99
}

export interface CharacterSpec {
  id: string;
  name: string;
  number: number;
  teamId: 'home' | 'away';
  role: PlayerRole;
  kit: TeamKitConfig;
  appearance: PlayerAppearance;
  attributes: PlayerAttributes;
  spawnPosition: [number, number, number];
  facingYawRad: number;
}

export interface CharacterAssetProvenance {
  assetId: string;
  source: 'original-procedural-glb' | 'external-licensed-glb';
  isTemporaryAsset: boolean;
  boneStandard: 'mixamo-22';
  lod0Url: string;
  lod1Url: string;
  goalkeeperUrl: string;
  hairstylesUrl: string;
}

export const CHARACTER_ASSET_PROVENANCE: CharacterAssetProvenance = {
  assetId: 'touchline-anatomical-footballer-v1',
  source: 'original-procedural-glb',
  isTemporaryAsset: false,
  boneStandard: 'mixamo-22',
  lod0Url: './assets/characters/footballer_lod0.glb',
  lod1Url: './assets/characters/footballer_lod1.glb',
  goalkeeperUrl: './assets/characters/goalkeeper_lod0.glb',
  hairstylesUrl: './assets/characters/hairstyles.glb',
};

export interface RiggedPlayerHandle {
  spec: CharacterSpec;
  root: THREE.Group;
  skinnedMesh: THREE.SkinnedMesh;
  skeleton: THREE.Skeleton;
  bones: Record<HumanoidBoneName, THREE.Bone>;
  hairMesh: THREE.Mesh | null;
  lodLevel: CharacterLODLevel;
  provenance: CharacterAssetProvenance;
}
