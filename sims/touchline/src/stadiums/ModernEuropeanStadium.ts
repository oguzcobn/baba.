import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { QualityPresetConfig } from '../rendering/QualityPresets';
import { createPitchMaterial, DEFAULT_5V5_PITCH, PitchDimensions } from '../rendering/PitchMaterial';
import { createGrassInstancer, GrassInstancerHandle } from '../rendering/GrassInstancer';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GoalNetClothSim } from '../physics/GoalNetClothSim';

/**
 * Merges static non-instanced meshes sharing the same material & shadow flags
 * to dramatically reduce WebGL draw calls on mobile GPUs.
 */
function batchStaticMeshes(
  root: THREE.Group,
  tracker: ResourceTracker,
  exclude: Set<THREE.Object3D>
): void {
  root.updateMatrixWorld(true);
  type Bucket = {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    geos: THREE.BufferGeometry[];
    meshes: THREE.Mesh[];
  };
  const buckets = new Map<string, Bucket>();

  root.traverse((obj) => {
    if (exclude.has(obj)) return;
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (Array.isArray(obj.material)) return;
    const key = `${obj.material.uuid}_${obj.castShadow ? 1 : 0}_${obj.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: obj.material,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        geos: [],
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    const rawGeo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    rawGeo.applyMatrix4(obj.matrixWorld);
    // Ensure consistent attributes (position, normal, uv)
    if (!rawGeo.attributes.uv) {
      const count = rawGeo.attributes.position!.count;
      rawGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes if any
    for (const attr of Object.keys(rawGeo.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
        rawGeo.deleteAttribute(attr);
      }
    }
    bucket.geos.push(rawGeo);
    bucket.meshes.push(obj);
  });

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length <= 1) {
      for (const g of bucket.geos) g.dispose();
      continue;
    }
    const merged = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    if (!merged) continue;
    tracker.track(merged);
    const combined = new THREE.Mesh(merged, bucket.material);
    combined.castShadow = bucket.castShadow;
    combined.receiveShadow = bucket.receiveShadow;
    root.add(combined);
    for (const m of bucket.meshes) {
      m.parent?.remove(m);
    }
  }
}


export interface StadiumBundle {
  root: THREE.Group;
  dims: PitchDimensions;
  grass: GrassInstancerHandle;
  goalNets: [GoalNetClothSim, GoalNetClothSim];
  update: (elapsedSeconds: number) => void;
}

function createNetTexture(tracker: ResourceTracker): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(242, 246, 248, 0.85)';
  ctx.lineWidth = 3;
  const step = 16;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = tracker.track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAdBoardTexture(tracker: ResourceTracker, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#11151b';
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural accent stripe
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, h - 10, w, 10);

  const panels = [
    { text: 'TOUCHLINE.', accent: '#6ee7b7' },
    { text: 'EUROPEAN ARENA', accent: '#f4f6f8' },
    { text: 'PURE FOOTBALL', accent: '#fcd34d' },
    { text: 'TOUCHLINE.', accent: '#6ee7b7' },
  ];

  const pw = w / panels.length;
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  panels.forEach((p, idx) => {
    const x0 = idx * pw;
    if (idx > 0) {
      ctx.fillStyle = '#262b33';
      ctx.fillRect(x0, 14, 2, h - 34);
    }
    ctx.fillStyle = p.accent;
    ctx.fillText(p.text, x0 + pw / 2, h / 2 - 4);
  });

  const tex = tracker.track(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a regulation goal frame (cylindrical posts, crossbar, back stanchions, ground frame)
 * plus semi-transparent woven goal netting.
 */
function buildGoal(
  dims: PitchDimensions,
  side: -1 | 1,
  postMat: THREE.Material,
  tracker: ResourceTracker
): THREE.Group {
  const group = new THREE.Group();
  const postR = 0.06;
  const gw = dims.goalWidth;
  const gh = dims.goalHeight;
  const gd = dims.goalDepth;
  const dir = side; // -1 = West goal extending toward -X, +1 = East goal extending toward +X

  const vPostGeo = tracker.track(new THREE.CylinderGeometry(postR, postR, gh, 14));
  const leftPost = new THREE.Mesh(vPostGeo, postMat);
  leftPost.position.set(0, gh / 2, -gw / 2);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(vPostGeo, postMat);
  rightPost.position.set(0, gh / 2, gw / 2);
  rightPost.castShadow = true;

  const crossbarGeo = tracker.track(new THREE.CylinderGeometry(postR, postR, gw + postR * 2, 14));
  const crossbar = new THREE.Mesh(crossbarGeo, postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(0, gh, 0);
  crossbar.castShadow = true;

  // Rear stanchions & ground frame
  const thinR = 0.036;
  const topDepthGeo = tracker.track(new THREE.CylinderGeometry(thinR, thinR, gd * 0.72, 10));
  const botDepthGeo = tracker.track(new THREE.CylinderGeometry(thinR, thinR, gd, 10));
  const backDropLen = Math.hypot(gh, gd * 0.28);
  const backDropGeo = tracker.track(new THREE.CylinderGeometry(thinR, thinR, backDropLen, 10));
  const backDropAngle = Math.atan2(gd * 0.28, gh) * dir;

  for (const zSign of [-1, 1] as const) {
    const z = zSign * (gw / 2);
    const topBar = new THREE.Mesh(topDepthGeo, postMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(dir * (gd * 0.36), gh, z);

    const botBar = new THREE.Mesh(botDepthGeo, postMat);
    botBar.rotation.z = Math.PI / 2;
    botBar.position.set(dir * (gd * 0.5), thinR, z);

    const backSupport = new THREE.Mesh(backDropGeo, postMat);
    backSupport.rotation.z = -backDropAngle;
    backSupport.position.set(dir * (gd * 0.86), gh / 2, z);

    group.add(topBar, botBar, backSupport);
  }

  const backGroundBar = new THREE.Mesh(
    tracker.track(new THREE.CylinderGeometry(thinR, thinR, gw, 10)),
    postMat
  );
  backGroundBar.rotation.x = Math.PI / 2;
  backGroundBar.position.set(dir * gd, thinR, 0);
  group.add(backGroundBar);

  // Dynamic spring-damper GoalNetClothSim meshes are attached separately at world scale.
  group.add(leftPost, rightPost, crossbar);
  group.position.set(side * (dims.playLength / 2), 0, 0);
  return group;
}

/**
 * Flagship Phase 02 environment: Modern European Stadium.
 * Combines sunlit Monument Valley-inspired sculptural limestone arches & tiered stands
 * with high-res PBR mowed turf, GPU-instanced grass, animated spectators, dugouts,
 * tunnel, ad boards, corner flags, floodlights, and detailed goal frames.
 */
export function buildModernEuropeanStadium(
  preset: QualityPresetConfig,
  tracker: ResourceTracker,
  dims: PitchDimensions = DEFAULT_5V5_PITCH
): StadiumBundle {
  const root = new THREE.Group();
  root.name = 'ModernEuropeanStadium';

  // Shared architectural PBR materials (low draw-call count via material reuse)
  const sandstoneMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0xd9c3a5, roughness: 0.82, metalness: 0.04 })
  );
  const concreteDarkMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.88, metalness: 0.08 })
  );
  const trackMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0x8f533c, roughness: 0.9, metalness: 0.02 })
  );
  const roofSteelMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.42, metalness: 0.55 })
  );
  const postMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0xf6f8fa, roughness: 0.28, metalness: 0.15 })
  );
  const netMat = tracker.track(
    new THREE.MeshStandardMaterial({
      map: createNetTexture(tracker),
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      roughness: 0.8,
      depthWrite: false,
    })
  );
  const adMat = tracker.track(
    new THREE.MeshStandardMaterial({
      map: createAdBoardTexture(tracker, preset.anisotropy),
      roughness: 0.45,
      metalness: 0.12,
    })
  );
  const glassMat = tracker.track(
    new THREE.MeshStandardMaterial({
      color: 0x9ac6e8,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.42,
    })
  );
  const floodlightGlowMat = tracker.track(
    new THREE.MeshStandardMaterial({
      color: 0xfff6e0,
      emissive: new THREE.Color(0xffe4a8),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );

  // 1. Outer stadium surround ground & terracotta track apron
  const surroundGeo = tracker.track(new THREE.PlaneGeometry(180, 180));
  const surroundMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0x26312a, roughness: 0.96, metalness: 0 })
  );
  const surround = new THREE.Mesh(surroundGeo, surroundMat);
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.04;
  surround.receiveShadow = true;
  root.add(surround);

  const trackGeo = tracker.track(new THREE.BoxGeometry(dims.apronLength + 7, 0.06, dims.apronWidth + 7));
  const track = new THREE.Mesh(trackGeo, trackMat);
  track.position.y = -0.035;
  track.receiveShadow = true;
  root.add(track);

  // 2. Main PBR Pitch Surface
  const pitchMat = createPitchMaterial(dims, preset.anisotropy, tracker);
  const pitchGeo = tracker.track(new THREE.PlaneGeometry(dims.apronLength, dims.apronWidth));
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);

  // 3. GPU-Instanced Grass Blades (1 draw call)
  const grass = createGrassInstancer(dims, preset.grassClumpCount, tracker);
  if (grass.mesh) {
    root.add(grass.mesh);
  }

  // 4. Goals (West & East) + Phase 05 Deformable Spring-Damper Goal Nets
  root.add(buildGoal(dims, -1, postMat, tracker));
  root.add(buildGoal(dims, 1, postMat, tracker));
  const westGoalNet = new GoalNetClothSim(dims, -1, netMat, tracker);
  const eastGoalNet = new GoalNetClothSim(dims, 1, netMat, tracker);
  root.add(westGoalNet.mesh, eastGoalNet.mesh);

  // 5. Perimeter Advertising Boards (North, West, South low-profile, East low-profile)
  const boardH = 0.85;
  const boardDepth = 0.22;
  const adNorth = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.playLength + 4, boardH, boardDepth)),
    adMat
  );
  adNorth.position.set(0, boardH / 2, -dims.playWidth / 2 - 2.9);
  adNorth.castShadow = true;
  adNorth.receiveShadow = true;

  const adWest = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(boardDepth, boardH, dims.playWidth + 3.2)),
    adMat
  );
  adWest.position.set(-dims.playLength / 2 - 3.6, boardH / 2, 0);
  adWest.castShadow = true;
  adWest.receiveShadow = true;

  // Lowered South & East boards so 45-degree camera sightline stays crisp and open
  const adSouth = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.playLength + 4, 0.55, boardDepth)),
    adMat
  );
  adSouth.position.set(0, 0.275, dims.playWidth / 2 + 2.9);
  adSouth.receiveShadow = true;

  const adEast = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(boardDepth, 0.55, dims.playWidth + 3.2)),
    adMat
  );
  adEast.position.set(dims.playLength / 2 + 3.6, 0.275, 0);
  adEast.receiveShadow = true;

  root.add(adNorth, adWest, adSouth, adEast);

  // 6. Tiered Architectural Stands (North & West showcase backdrop + sculptural colonnade)
  const tierCount = 6;
  const tierDepth = 1.35;
  const tierHeight = 0.72;
  const northStartZ = -dims.apronWidth / 2 - 1.4;
  const westStartX = -dims.apronLength / 2 - 1.4;
  const northLen = dims.apronLength + 12;
  const westLen = dims.apronWidth + 12;

  const seatPositions: Array<{ x: number; y: number; z: number; rotY: number }> = [];

  for (let t = 0; t < tierCount; t++) {
    const h = (t + 1) * tierHeight;

    // North tiered step
    const nStep = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(northLen, h, tierDepth)),
      sandstoneMat
    );
    nStep.position.set(-2.5, h / 2, northStartZ - t * tierDepth - tierDepth / 2);
    nStep.castShadow = true;
    nStep.receiveShadow = true;
    root.add(nStep);

    // West tiered step
    const wStep = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(tierDepth, h, westLen)),
      sandstoneMat
    );
    wStep.position.set(westStartX - t * tierDepth - tierDepth / 2, h / 2, -2.5);
    wStep.castShadow = true;
    wStep.receiveShadow = true;
    root.add(wStep);

    // Collect seat coordinates along North & West tiers
    const seatZ = northStartZ - t * tierDepth - tierDepth * 0.45;
    for (let sx = -dims.playLength / 2 - 2; sx <= dims.playLength / 2 + 2; sx += 1.05) {
      // Leave central gap for stadium tunnel on lower 3 tiers
      if (t < 3 && Math.abs(sx) < 2.2) continue;
      seatPositions.push({ x: sx, y: h + 0.14, z: seatZ, rotY: 0 });
    }

    const seatX = westStartX - t * tierDepth - tierDepth * 0.45;
    for (let sz = -dims.playWidth / 2 - 1; sz <= dims.playWidth / 2 + 1; sz += 1.05) {
      seatPositions.push({ x: seatX, y: h + 0.14, z: sz, rotY: Math.PI / 2 });
    }
  }

  // Monument Valley-inspired Colonnade Pillars & Roof Canopy along North & West upper concourse
  const topH = tierCount * tierHeight;
  const pillarH = 5.4;
  const pillarGeo = tracker.track(new THREE.BoxGeometry(1.15, pillarH, 1.35));
  const archSpanCountN = 9;
  const archSpanCountW = 6;

  const pillarInst = new THREE.InstancedMesh(
    pillarGeo,
    sandstoneMat,
    archSpanCountN + archSpanCountW
  );
  pillarInst.castShadow = true;
  pillarInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let pIdx = 0;
  const northBackZ = northStartZ - tierCount * tierDepth + 0.4;
  for (let i = 0; i < archSpanCountN; i++) {
    const px = -dims.apronLength / 2 - 3 + (i / (archSpanCountN - 1)) * (dims.apronLength + 5);
    dummy.position.set(px, topH + pillarH / 2, northBackZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pillarInst.setMatrixAt(pIdx++, dummy.matrix);
  }
  const westBackX = westStartX - tierCount * tierDepth + 0.4;
  for (let j = 0; j < archSpanCountW; j++) {
    const pz = -dims.apronWidth / 2 + 1.5 + (j / (archSpanCountW - 1)) * (dims.apronWidth + 2);
    dummy.position.set(westBackX, topH + pillarH / 2, pz);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pillarInst.setMatrixAt(pIdx++, dummy.matrix);
  }
  pillarInst.instanceMatrix.needsUpdate = true;
  root.add(pillarInst);

  // Sleek cantilevered roof canopies & steel fascia beams (North + West)
  const roofN = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(northLen + 2, 0.55, 6.2)),
    roofSteelMat
  );
  roofN.position.set(-2.5, topH + pillarH + 0.25, northBackZ + 1.8);
  roofN.castShadow = true;
  roofN.receiveShadow = true;

  const roofW = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(6.2, 0.55, westLen + 2)),
    roofSteelMat
  );
  roofW.position.set(westBackX + 1.8, topH + pillarH + 0.25, -2.5);
  roofW.castShadow = true;
  roofW.receiveShadow = true;
  root.add(roofN, roofW);

  // Stadium Tunnel Entrance (centered in North lower tier)
  const tunnelArch = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(4.0, 2.3, 2.8)),
    concreteDarkMat
  );
  tunnelArch.position.set(0, 1.15, northStartZ - 1.2);
  root.add(tunnelArch);

  // 7. Team Dugouts & Player Benches on North Touchline
  for (const xPos of [-8.5, 8.5]) {
    const dugout = new THREE.Group();
    const shelterBack = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(5.2, 1.75, 0.12)),
      glassMat
    );
    shelterBack.position.set(0, 0.88, -0.65);

    const shelterRoof = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(5.4, 0.1, 1.45)),
      roofSteelMat
    );
    shelterRoof.position.set(0, 1.8, 0);
    shelterRoof.castShadow = true;

    const bench = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(4.8, 0.42, 0.55)),
      concreteDarkMat
    );
    bench.position.set(0, 0.21, -0.2);

    dugout.add(shelterBack, shelterRoof, bench);
    dugout.position.set(xPos, 0, -dims.playWidth / 2 - 4.1);
    root.add(dugout);
  }

  // 8. GPU-Instanced Stadium Seats & Stylized Spectators (2 draw calls total)
  const seatGeo = tracker.track(new THREE.BoxGeometry(0.62, 0.28, 0.54));
  const seatMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.05 })
  );
  const seatInst = new THREE.InstancedMesh(seatGeo, seatMat, seatPositions.length);
  seatInst.receiveShadow = true;

  const seatPalette = [new THREE.Color(0xc88a55), new THREE.Color(0xb87646), new THREE.Color(0x8c6345)];
  seatPositions.forEach((sp, i) => {
    dummy.position.set(sp.x, sp.y, sp.z);
    dummy.rotation.set(0, sp.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    seatInst.setMatrixAt(i, dummy.matrix);
    seatInst.setColorAt(i, seatPalette[i % seatPalette.length]!);
  });
  seatInst.instanceMatrix.needsUpdate = true;
  if (seatInst.instanceColor) seatInst.instanceColor.needsUpdate = true;
  root.add(seatInst);

  // Instanced spectators scaled by quality preset
  const spectatorStride = Math.max(1, Math.round(1 / Math.max(0.2, preset.spectatorDensity)));
  const spectatorSeats = seatPositions.filter((_, idx) => (idx * 7 + 3) % 10 < preset.spectatorDensity * 9 && idx % spectatorStride === 0);
  let spectatorInst: THREE.InstancedMesh | null = null;
  const spectatorBaseY: number[] = [];

  if (spectatorSeats.length > 0) {
    // Sculpted stylized torso + head silhouette merged into one InstancedMesh geometry
    const torso = new THREE.CylinderGeometry(0.17, 0.22, 0.56, 8);
    torso.translate(0, -0.06, 0);
    const head = new THREE.SphereGeometry(0.13, 8, 6);
    head.translate(0, 0.34, 0);
    const posA = torso.attributes.position!.array as Float32Array;
    const posB = head.attributes.position!.array as Float32Array;
    const normA = torso.attributes.normal!.array as Float32Array;
    const normB = head.attributes.normal!.array as Float32Array;
    const idxA = torso.index!.array;
    const idxB = head.index!.array;
    const mergedPos = new Float32Array(posA.length + posB.length);
    mergedPos.set(posA, 0);
    mergedPos.set(posB, posA.length);
    const mergedNorm = new Float32Array(normA.length + normB.length);
    mergedNorm.set(normA, 0);
    mergedNorm.set(normB, normA.length);
    const vOffset = posA.length / 3;
    const mergedIdx = new Uint16Array(idxA.length + idxB.length);
    mergedIdx.set(idxA, 0);
    for (let k = 0; k < idxB.length; k++) mergedIdx[idxA.length + k] = idxB[k]! + vOffset;
    const specGeo = tracker.track(new THREE.BufferGeometry());
    specGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    specGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    specGeo.setIndex(new THREE.BufferAttribute(mergedIdx, 1));
    torso.dispose();
    head.dispose();
    const specMat = tracker.track(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0 })
    );
    spectatorInst = new THREE.InstancedMesh(specGeo, specMat, spectatorSeats.length);
    const fanColors = [
      new THREE.Color(0x28568f),
      new THREE.Color(0xd96b27),
      new THREE.Color(0xe6dfd5),
      new THREE.Color(0x2e7d4b),
      new THREE.Color(0xa63838),
      new THREE.Color(0x3a4352),
    ];

    spectatorSeats.forEach((sp, i) => {
      const baseY = sp.y + 0.42;
      spectatorBaseY.push(baseY);
      dummy.position.set(sp.x, baseY, sp.z);
      dummy.rotation.set(0, sp.rotY, 0);
      dummy.scale.set(1, 0.92 + (i % 4) * 0.06, 1);
      dummy.updateMatrix();
      spectatorInst!.setMatrixAt(i, dummy.matrix);
      spectatorInst!.setColorAt(i, fanColors[(i * 5 + 1) % fanColors.length]!);
    });
    spectatorInst.instanceMatrix.needsUpdate = true;
    if (spectatorInst.instanceColor) spectatorInst.instanceColor.needsUpdate = true;
    root.add(spectatorInst);
  }

  // 9. Corner Flags (4 animated cloths)
  const flagMeshes: THREE.Mesh[] = [];
  const poleGeo = tracker.track(new THREE.CylinderGeometry(0.022, 0.022, 1.45, 8));
  const flagGeo = tracker.track(new THREE.PlaneGeometry(0.48, 0.32, 4, 1));
  const flagMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65, side: THREE.DoubleSide })
  );

  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const pole = new THREE.Mesh(poleGeo, postMat);
      pole.position.set(sx * (dims.playLength / 2), 0.725, sz * (dims.playWidth / 2));
      pole.castShadow = true;

      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(sx * (dims.playLength / 2) + 0.24, 1.28, sz * (dims.playWidth / 2));
      flagMeshes.push(flag);
      root.add(pole, flag);
    }
  }

  // 10. Sleek Corner Floodlight Towers (NW & NE) with subtle bloom-triggering lamp heads
  const pylonGeo = tracker.track(new THREE.CylinderGeometry(0.24, 0.42, 17, 10));
  const lampHeadGeo = tracker.track(new THREE.BoxGeometry(3.2, 1.1, 0.45));
  for (const fx of [-dims.apronLength / 2 - 4, dims.apronLength / 2 + 2]) {
    const pylon = new THREE.Mesh(pylonGeo, roofSteelMat);
    pylon.position.set(fx, 8.5, northBackZ - 2.5);
    pylon.rotation.x = 0.08;
    pylon.castShadow = true;

    const lamp = new THREE.Mesh(lampHeadGeo, floodlightGlowMat);
    lamp.position.set(fx, 16.8, northBackZ - 1.6);
    lamp.lookAt(0, 0, 0);
    root.add(pylon, lamp);
  }

  // Batch static stadium geometry by material to stay well under the < 90 draw-call mobile budget
  batchStaticMeshes(root, tracker, new Set<THREE.Object3D>([pitchMesh, westGoalNet.mesh, eastGoalNet.mesh, ...flagMeshes]));

  // Subtle ambient animation update (grass sway, corner flags, gentle spectator motion)
  const update = (elapsedSeconds: number) => {
    grass.update(elapsedSeconds);
    for (let i = 0; i < flagMeshes.length; i++) {
      flagMeshes[i]!.rotation.y = Math.sin(elapsedSeconds * 3.4 + i * 1.1) * 0.24;
    }
  };

  return { root, dims, grass, goalNets: [westGoalNet, eastGoalNet], update };
}
