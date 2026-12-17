import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ComponentId, VehicleId, VehicleSpec } from '../types';
import { SoftBodyDeformer } from '../physics/softBodyDeformer';
import { ProceduralTexturePack } from '../rendering/proceduralTextures';
import { BuiltVehicleRig, buildPhotorealisticVehicle } from './vehicleBuilder';

export interface VehicleGltfManifestEntry {
  vehicleId: VehicleId;
  url: string;
  scale?: number;
  yOffset?: number;
  rotateYRad?: number;
}

/**
 * Registry for external GLTF / GLB automotive assets.
 * When a URL is registered for a vehicleId, `loadVehicleRigWithGltfFallback` loads the GLB via
 * Three.js GLTFLoader, normalizes its dimensions to `spec.dimensions`, binds named submeshes to
 * the XPBD SoftBodyDeformer, wraps micro-details into THREE.LOD, and seamlessly falls back to the
 * procedural AAA automotive generator if no external GLB is registered or if loading fails.
 */
export const VEHICLE_GLTF_MANIFEST: Partial<Record<VehicleId, VehicleGltfManifestEntry>> = {};

export function registerVehicleGltfAsset(entry: VehicleGltfManifestEntry): void {
  VEHICLE_GLTF_MANIFEST[entry.vehicleId] = entry;
}

const SUBMESH_TO_COMPONENT: { pattern: RegExp; componentId: ComponentId }[] = [
  { pattern: /front.?bumper|f_bumper/i, componentId: 'frontBumper' },
  { pattern: /rear.?bumper|r_bumper/i, componentId: 'rearBumper' },
  { pattern: /hood|bonnet/i, componentId: 'hood' },
  { pattern: /trunk|boot|tailgate/i, componentId: 'trunk' },
  { pattern: /door.?fl|door.?front.?left/i, componentId: 'doorFL' },
  { pattern: /door.?fr|door.?front.?right/i, componentId: 'doorFR' },
  { pattern: /door.?rl|door.?rear.?left/i, componentId: 'doorRL' },
  { pattern: /door.?rr|door.?rear.?right/i, componentId: 'doorRR' },
  { pattern: /windshield|windscreen/i, componentId: 'windshield' },
  { pattern: /side.?window|glass/i, componentId: 'sideWindows' },
  { pattern: /headlight|headlamp/i, componentId: 'headlights' },
  { pattern: /taillight|taillamp/i, componentId: 'taillights' },
  { pattern: /mirror/i, componentId: 'mirrors' },
  { pattern: /exhaust|muffler/i, componentId: 'exhaust' },
];

const sharedLoader = new GLTFLoader();

/**
 * Loads an external GLTF/GLB vehicle mesh if registered in VEHICLE_GLTF_MANIFEST,
 * otherwise cleanly builds the procedural AAA vehicle rig.
 */
export async function loadVehicleRigWithGltfFallback(
  spec: VehicleSpec,
  textures: ProceduralTexturePack,
  deformer: SoftBodyDeformer,
  isSoftwareGl: boolean
): Promise<BuiltVehicleRig & { assetSource: 'gltf' | 'procedural' }> {
  const entry = VEHICLE_GLTF_MANIFEST[spec.id];
  // Always build the full functional chassis/wheel/interior/lighting rig as structural skeleton
  const baseRig = buildPhotorealisticVehicle(spec, textures, deformer, isSoftwareGl);

  if (!entry || !entry.url) {
    return Object.assign(baseRig, { assetSource: 'procedural' as const });
  }

  try {
    const gltf: GLTF = await sharedLoader.loadAsync(entry.url);
    const gltfRoot = gltf.scene;
    if (entry.rotateYRad) gltfRoot.rotation.y = entry.rotateYRad;

    // Normalize bounding box length to match spec.dimensions.length
    const bbox = new THREE.Box3().setFromObject(gltfRoot);
    const size = bbox.getSize(new THREE.Vector3());
    const scaleFactor =
      entry.scale ?? (size.z > 0.05 ? spec.dimensions.length / size.z : 1);
    gltfRoot.scale.setScalar(scaleFactor);

    const chassisRefY = spec.dimensions.groundClearance + 0.38;
    bbox.setFromObject(gltfRoot);
    const center = bbox.getCenter(new THREE.Vector3());
    gltfRoot.position.set(
      -center.x,
      -bbox.min.y + spec.dimensions.groundClearance - chassisRefY + (entry.yOffset ?? 0),
      -center.z
    );

    // Bind every mesh inside the loaded GLTF to the XPBD soft-body lattice
    gltfRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.geometry.isBufferGeometry) {
        let compId: ComponentId = 'chassis';
        for (const rule of SUBMESH_TO_COMPONENT) {
          if (rule.pattern.test(obj.name)) {
            compId = rule.componentId;
            break;
          }
        }
        deformer.bindMesh(obj, compId);
        baseRig.disposables.push(obj.geometry);
      }
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) baseRig.disposables.push(m);
      } else if (obj.material) {
        baseRig.disposables.push(obj.material);
      }
    });

    const gltfLod = new THREE.LOD();
    gltfLod.addLevel(gltfRoot, 0);
    baseRig.chassisGroup.add(gltfLod);
    baseRig.lodGroup = gltfLod;

    return Object.assign(baseRig, { assetSource: 'gltf' as const });
  } catch (err) {
    console.warn(`[GLTF Vehicle Pipeline] Falling back to procedural AAA rig for ${spec.id}:`, err);
    return Object.assign(baseRig, { assetSource: 'procedural' as const });
  }
}
