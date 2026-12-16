import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { PitchDimensions } from './PitchMaterial';

export interface GrassInstancerHandle {
  mesh: THREE.InstancedMesh | null;
  clumpCount: number;
  update: (elapsedSeconds: number) => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a single crossed 2-blade grass clump (4 triangles) for ultra-low-cost GPU instancing.
 */
function createGrassClumpGeometry(tracker: ResourceTracker): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const w = 0.042;
  const h = 0.065;

  // Two crossed vertical tapered blades (6 vertices, 2 triangles per clump = 2 tris total!)
  const positions = new Float32Array([
    // Blade A along X
    -w, 0, 0,
     w, 0, 0,
     0, h, 0.015,
    // Blade B along Z
     0, 0, -w,
     0, 0,  w,
     0.015, h, 0,
  ]);

  const normals = new Float32Array([
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
  ]);

  const uvs = new Float32Array([
    0, 0,
    1, 0,
    0.5, 1,
    0, 0,
    1, 0,
    0.5, 1,
  ]);

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  return tracker.track(geo);
}

/**
 * GPU-instanced procedural grass clumps with wind sway and mowing-stripe tinting.
 * Renders up to 42,000 grass clumps in a single draw call.
 */
export function createGrassInstancer(
  dims: PitchDimensions,
  clumpCount: number,
  tracker: ResourceTracker
): GrassInstancerHandle {
  if (clumpCount <= 0) {
    return { mesh: null, clumpCount: 0, update: () => {} };
  }

  const geometry = createGrassClumpGeometry(tracker);
  const timeUniform = { value: 0 };

  const material = tracker.track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    })
  );

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float swayWeight = clamp(position.y / 0.065, 0.0, 1.0);
        float worldX = instanceMatrix[3][0];
        float worldZ = instanceMatrix[3][2];
        float wave = sin(uTime * 1.9 + worldX * 0.45 + worldZ * 0.35) * 0.028;
        transformed.x += wave * swayWeight * swayWeight;
        transformed.z += wave * 0.55 * swayWeight * swayWeight;
      #endif`
    );
  };

  const mesh = new THREE.InstancedMesh(geometry, material, clumpCount);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.frustumCulled = true;

  const rand = seededRandom(88421);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const lightStripe = new THREE.Color(0x74ad4a);
  const darkStripe = new THREE.Color(0x5d943c);
  const stripeW = dims.playLength / 12;

  for (let i = 0; i < clumpCount; i++) {
    const x = (rand() - 0.5) * (dims.playLength - 0.5);
    const z = (rand() - 0.5) * (dims.playWidth - 0.5);

    dummy.position.set(x, 0.002, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.72 + rand() * 0.68;
    dummy.scale.set(s, 0.75 + rand() * 0.55, s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    const stripeIdx = Math.floor((x + dims.playLength / 2) / stripeW);
    color.copy(stripeIdx % 2 === 0 ? lightStripe : darkStripe);
    color.offsetHSL((rand() - 0.5) * 0.02, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.06);
    mesh.setColorAt(i, color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();

  return {
    mesh,
    clumpCount,
    update: (elapsedSeconds: number) => {
      timeUniform.value = elapsedSeconds;
    },
  };
}
