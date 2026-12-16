import * as THREE from 'three';
import { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { AssetDescriptor, AssetManager } from '../core/AssetManager';
import { ResourceTracker } from '../core/ResourceTracker';
import {
  CHARACTER_ASSET_PROVENANCE,
  CharacterLODLevel,
  CharacterSpec,
  HairStyleId,
  HumanoidBoneName,
  MIXAMO_HUMANOID_BONES,
  RiggedPlayerHandle,
} from './CharacterTypes';
import { createPlayerKitAtlas } from './KitTextureAtlas';
import { applyAthleticReadyPose, applyBodyTypeAndProportions } from './BodyTypeScaler';

export const CHARACTER_ASSET_IDS = {
  footballerLod0: 'char:footballer_lod0',
  footballerLod1: 'char:footballer_lod1',
  goalkeeperLod0: 'char:goalkeeper_lod0',
  hairstyles: 'char:hairstyles',
} as const;

export const CHARACTER_ASSET_MANIFEST: readonly AssetDescriptor[] = [
  {
    id: CHARACTER_ASSET_IDS.footballerLod0,
    url: CHARACTER_ASSET_PROVENANCE.lod0Url,
    kind: 'gltf',
    stage: 'characters',
  },
  {
    id: CHARACTER_ASSET_IDS.footballerLod1,
    url: CHARACTER_ASSET_PROVENANCE.lod1Url,
    kind: 'gltf',
    stage: 'characters',
  },
  {
    id: CHARACTER_ASSET_IDS.goalkeeperLod0,
    url: CHARACTER_ASSET_PROVENANCE.goalkeeperUrl,
    kind: 'gltf',
    stage: 'characters',
  },
  {
    id: CHARACTER_ASSET_IDS.hairstyles,
    url: CHARACTER_ASSET_PROVENANCE.hairstylesUrl,
    kind: 'gltf',
    stage: 'characters',
  },
];

/**
 * Factory that instantiates rigged 3D football players from loaded glTF/GLB assets
 * using SkeletonUtils.clone(), attaches sculpted hairstyles to the Head bone,
 * binds dynamic PBR KitTextureAtlases, and tracks all per-scene GPU resources cleanly.
 */
export class RiggedPlayerFactory {
  private readonly assetManager: AssetManager;
  private readonly hairGeometries = new Map<HairStyleId, THREE.BufferGeometry>();

  constructor(assetManager: AssetManager) {
    this.assetManager = assetManager;
    this.indexHairGeometries();
  }

  private indexHairGeometries(): void {
    const hairGltf = this.assetManager.get<GLTF>(CHARACTER_ASSET_IDS.hairstyles);
    if (!hairGltf) return;

    const styles: HairStyleId[] = ['fade', 'crop', 'curls', 'undercut', 'flow', 'ponytail'];
    hairGltf.scene.traverse((node) => {
      if (node instanceof THREE.Mesh && node.geometry instanceof THREE.BufferGeometry) {
        for (const style of styles) {
          if (node.name.toLowerCase().includes(style)) {
            this.hairGeometries.set(style, node.geometry);
          }
        }
      }
    });
  }

  public createPlayer(
    spec: CharacterSpec,
    tracker: ResourceTracker,
    lodLevel: CharacterLODLevel = 0,
    poseSeed = 0
  ): RiggedPlayerHandle {
    if (this.hairGeometries.size === 0) {
      this.indexHairGeometries();
    }

    const templateId =
      spec.role === 'GK'
        ? CHARACTER_ASSET_IDS.goalkeeperLod0
        : lodLevel === 1
          ? CHARACTER_ASSET_IDS.footballerLod1
          : CHARACTER_ASSET_IDS.footballerLod0;

    const templateGltf = this.assetManager.get<GLTF>(templateId);
    if (!templateGltf) {
      throw new Error(`Character GLB "${templateId}" not loaded in AssetManager`);
    }

    const clonedScene = SkeletonUtils.clone(templateGltf.scene);
    const root = new THREE.Group();
    root.name = `Player_${spec.id}`;
    root.add(clonedScene);

    let skinnedMesh: THREE.SkinnedMesh | null = null;
    clonedScene.traverse((node) => {
      if (node instanceof THREE.SkinnedMesh) {
        skinnedMesh = node;
      }
    });

    if (!skinnedMesh) {
      throw new Error(`Cloned character "${templateId}" is missing a SkinnedMesh`);
    }

    const mesh = skinnedMesh as THREE.SkinnedMesh;
    const skeleton = tracker.track(mesh.skeleton);

    const bones = {} as Record<HumanoidBoneName, THREE.Bone>;
    for (const boneName of MIXAMO_HUMANOID_BONES) {
      const found = skeleton.bones.find((b) => b.name === boneName);
      if (!found) {
        throw new Error(`Missing required humanoid bone "${boneName}" in "${templateId}"`);
      }
      bones[boneName] = found;
    }

    // Create dynamic PBR kit + face + boots + socks atlas (tracked in scene tracker)
    const atlas = createPlayerKitAtlas(spec, tracker, lodLevel === 0 ? 1024 : 512);
    const material = tracker.track(
      new THREE.MeshStandardMaterial({
        map: atlas.map,
        roughnessMap: atlas.roughnessMap,
        roughness: 1.0,
        metalness: 0.04,
      })
    );

    mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;

    // Attach sculpted hairstyle to Head bone
    let hairMesh: THREE.Mesh | null = null;
    const hairGeo = this.hairGeometries.get(spec.appearance.hairStyle);
    if (hairGeo) {
      const hairMat = tracker.track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(spec.appearance.hairColor),
          roughness: 0.68,
          metalness: 0.04,
        })
      );
      hairMesh = new THREE.Mesh(hairGeo, hairMat);
      hairMesh.name = `Hair_${spec.appearance.hairStyle}`;
      hairMesh.castShadow = true;
      hairMesh.receiveShadow = false;
      bones.Head.add(hairMesh);
    }

    // Apply height, body type, facial structure, and athletic resting stance
    applyBodyTypeAndProportions(root, bones, spec.appearance);
    applyAthleticReadyPose(bones, spec.role, poseSeed);

    root.position.set(spec.spawnPosition[0], spec.spawnPosition[1], spec.spawnPosition[2]);
    root.rotation.y = spec.facingYawRad;
    root.updateMatrixWorld(true);

    return {
      spec,
      root,
      skinnedMesh: mesh,
      skeleton,
      bones,
      hairMesh,
      lodLevel,
      provenance: CHARACTER_ASSET_PROVENANCE,
    };
  }
}

/**
 * Single-draw-call GPU-instanced soft contact shadow batch for all players on the pitch.
 */
export function createInstancedPlayerShadows(
  players: readonly RiggedPlayerHandle[],
  tracker: ResourceTracker
): THREE.InstancedMesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(6, 10, 8, 0.50)');
  grad.addColorStop(0.55, 'rgba(6, 10, 8, 0.22)');
  grad.addColorStop(1, 'rgba(6, 10, 8, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = tracker.track(new THREE.CanvasTexture(canvas));
  const geo = tracker.track(new THREE.PlaneGeometry(1.15, 1.15));
  geo.rotateX(-Math.PI / 2);

  const mat = tracker.track(
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    })
  );

  const count = Math.max(1, players.length);
  const instanced = new THREE.InstancedMesh(geo, mat, count);
  instanced.name = 'PlayerContactShadows';
  instanced.frustumCulled = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < players.length; i++) {
    const p = players[i]!;
    dummy.position.set(p.root.position.x, 0.009, p.root.position.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
  }
  instanced.instanceMatrix.needsUpdate = true;
  return instanced;
}
