import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ResourceTracker } from '../core/ResourceTracker';
import { QualityPresetConfig } from '../rendering/QualityPresets';
import { createPitchMaterial, PitchDimensions } from '../rendering/PitchMaterial';
import { createGrassInstancer, GrassInstancerHandle } from '../rendering/GrassInstancer';
import { GoalNetClothSim } from '../physics/GoalNetClothSim';
import { StadiumBundle } from './ModernEuropeanStadium';

interface AnimatedSpectator {
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  amp: number;
  scaleY: number;
}

/**
 * Merges static non-instanced meshes sharing material & shadow flags to keep draw calls low.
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
    if (!rawGeo.attributes.uv) {
      const count = rawGeo.attributes.position!.count;
      rawGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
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

function createSharedNetTexture(tracker: ResourceTracker): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(242, 246, 248, 0.84)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= size; i += 16) {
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

function buildGoalFrame(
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
  const dir = side;

  const vPostGeo = tracker.track(new THREE.CylinderGeometry(postR, postR, gh, 12));
  const leftPost = new THREE.Mesh(vPostGeo, postMat);
  leftPost.position.set(0, gh / 2, -gw / 2);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(vPostGeo, postMat);
  rightPost.position.set(0, gh / 2, gw / 2);
  rightPost.castShadow = true;

  const crossbarGeo = tracker.track(new THREE.CylinderGeometry(postR, postR, gw + postR * 2, 12));
  const crossbar = new THREE.Mesh(crossbarGeo, postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(0, gh, 0);
  crossbar.castShadow = true;

  const thinR = 0.036;
  const topDepthGeo = tracker.track(new THREE.CylinderGeometry(thinR, thinR, gd * 0.72, 8));
  const botDepthGeo = tracker.track(new THREE.CylinderGeometry(thinR, thinR, gd, 8));
  const backDropLen = Math.hypot(gh, gd * 0.28);
  const backDropGeo = tracker.track(new THREE.CylinderGeometry(thinR, thinR, backDropLen, 8));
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
    tracker.track(new THREE.CylinderGeometry(thinR, thinR, gw, 8)),
    postMat
  );
  backGroundBar.rotation.x = Math.PI / 2;
  backGroundBar.position.set(dir * gd, thinR, 0);
  group.add(leftPost, rightPost, crossbar, backGroundBar);
  group.position.set(side * (dims.playLength / 2), 0, 0);
  return group;
}

function attachGoalsAndNets(
  root: THREE.Group,
  dims: PitchDimensions,
  postColor: number,
  tracker: ResourceTracker,
  excludeBatch: Set<THREE.Object3D>
): [GoalNetClothSim, GoalNetClothSim] {
  const postMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: postColor, roughness: 0.25, metalness: 0.22 })
  );
  const netTex = createSharedNetTexture(tracker);
  const netMat = tracker.track(
    new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      opacity: 0.88,
      roughness: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  root.add(buildGoalFrame(dims, -1, postMat, tracker));
  root.add(buildGoalFrame(dims, 1, postMat, tracker));

  const westNet = new GoalNetClothSim(dims, -1, netMat, tracker);
  const eastNet = new GoalNetClothSim(dims, 1, netMat, tracker);
  root.add(westNet.mesh, eastNet.mesh);
  excludeBatch.add(westNet.mesh);
  excludeBatch.add(eastNet.mesh);
  return [westNet, eastNet];
}

function attachCornerFlags(
  root: THREE.Group,
  dims: PitchDimensions,
  flagColor: number,
  tracker: ResourceTracker,
  excludeBatch: Set<THREE.Object3D>
): THREE.Mesh[] {
  const flags: THREE.Mesh[] = [];
  const poleMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.35 }));
  const flagMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: flagColor, roughness: 0.55, side: THREE.DoubleSide })
  );
  const poleGeo = tracker.track(new THREE.CylinderGeometry(0.022, 0.022, 1.35, 8));
  const flagGeo = tracker.track(new THREE.PlaneGeometry(0.45, 0.28, 3, 1));
  flagGeo.translate(0.225, 0, 0);

  const hx = dims.playLength * 0.5;
  const hz = dims.playWidth * 0.5;
  const corners: Array<[number, number]> = [
    [-hx, -hz],
    [hx, -hz],
    [-hx, hz],
    [hx, hz],
  ];

  for (const [cx, cz] of corners) {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(cx, 0.675, cz);
    root.add(pole);

    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(cx, 1.2, cz);
    root.add(flag);
    excludeBatch.add(flag);
    flags.push(flag);
  }
  return flags;
}

function createAnimatedSpectators(
  root: THREE.Group,
  spots: AnimatedSpectator[],
  palette: number[],
  preset: QualityPresetConfig,
  tracker: ResourceTracker
): { mesh: THREE.InstancedMesh | null; spots: AnimatedSpectator[] } {
  if (preset.spectatorDensity <= 0 || spots.length === 0) {
    return { mesh: null, spots: [] };
  }
  const cap = Math.min(spots.length, preset.id === 'Ultra' ? 520 : preset.id === 'High' ? 360 : 180);
  const used = spots.slice(0, cap);

  const geo = tracker.track(new THREE.CapsuleGeometry(0.18, 0.42, 4, 6));
  const mat = tracker.track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }));
  const inst = tracker.track(new THREE.InstancedMesh(geo, mat, used.length));
  inst.castShadow = false;
  inst.receiveShadow = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < used.length; i++) {
    const s = used[i]!;
    dummy.position.set(s.baseX, s.baseY, s.baseZ);
    dummy.scale.set(1, s.scaleY, 1);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    color.setHex(palette[i % palette.length]!);
    inst.setColorAt(i, color);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  root.add(inst);
  return { mesh: inst, spots: used };
}

function makeEmptyGrassHandle(): GrassInstancerHandle {
  return {
    mesh: null,
    clumpCount: 0,
    update: () => {},
  };
}

function createStreetConcretePitchMaterial(
  dims: PitchDimensions,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.MeshStandardMaterial {
  const texW = 1536;
  const texH = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = texW;
  canvas.height = texH;
  const ctx = canvas.getContext('2d')!;

  const toU = (x: number) => ((x + dims.apronLength / 2) / dims.apronLength) * texW;
  const toV = (z: number) => ((z + dims.apronWidth / 2) / dims.apronWidth) * texH;

  // Outer asphalt perimeter
  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, texW, texH);

  // Inner painted street court surface (deep terracotta-slate with subtle geometric court zones)
  const x0 = toU(-dims.playLength / 2);
  const y0 = toV(-dims.playWidth / 2);
  const pw = toU(dims.playLength / 2) - x0;
  const ph = toV(dims.playWidth / 2) - y0;

  ctx.fillStyle = '#333B48';
  ctx.fillRect(x0, y0, pw, ph);

  // Bold stylized center circle accent
  ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
  ctx.beginPath();
  ctx.arc(toU(0), toV(0), (dims.playWidth * 0.19 / dims.apronWidth) * texH, 0, Math.PI * 2);
  ctx.fill();

  // Subtle concrete expansion joints
  ctx.strokeStyle = 'rgba(15, 18, 24, 0.26)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 8; i++) {
    const gx = x0 + (pw * i) / 8;
    ctx.beginPath();
    ctx.moveTo(gx, y0);
    ctx.lineTo(gx, y0 + ph);
    ctx.stroke();
  }

  // Crisp street court markings
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 6;
  ctx.strokeRect(x0, y0, pw, ph);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(toU(0), y0);
  ctx.lineTo(toU(0), y0 + ph);
  ctx.stroke();

  // Center circle
  ctx.beginPath();
  ctx.arc(toU(0), toV(0), (dims.playWidth * 0.19 / dims.apronWidth) * texH, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty arcs (street D-boxes)
  const penR = (dims.playWidth * 0.27 / dims.apronWidth) * texH;
  ctx.beginPath();
  ctx.arc(x0, toV(0), penR, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x0 + pw, toV(0), penR, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  const tex = tracker.track(new THREE.CanvasTexture(canvas));
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  return tracker.track(
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
}

function updateSpectatorsAndFlags(
  elapsedSeconds: number,
  spectators: { mesh: THREE.InstancedMesh | null; spots: AnimatedSpectator[] },
  flags: THREE.Mesh[],
  dummy: THREE.Object3D
): void {
  if (spectators.mesh && spectators.spots.length > 0) {
    for (let i = 0; i < spectators.spots.length; i++) {
      const s = spectators.spots[i]!;
      const hop = Math.max(0, Math.sin(elapsedSeconds * 3.1 + s.phase)) * s.amp;
      dummy.position.set(s.baseX, s.baseY + hop, s.baseZ);
      dummy.scale.set(1, s.scaleY, 1);
      dummy.updateMatrix();
      spectators.mesh.setMatrixAt(i, dummy.matrix);
    }
    spectators.mesh.instanceMatrix.needsUpdate = true;
  }

  for (let i = 0; i < flags.length; i++) {
    const f = flags[i]!;
    f.rotation.y = Math.sin(elapsedSeconds * 4.2 + i * 1.4) * 0.32;
  }
}

/**
 * 2. Small Urban Football Stadium ("Foundry Park"):
 * Intimate red-brick terraces, dark steel cantilever roofs, surrounding mid-rise facades.
 */
export function buildSmallUrbanStadium(
  preset: QualityPresetConfig,
  tracker: ResourceTracker,
  dims: PitchDimensions
): StadiumBundle {
  const root = new THREE.Group();
  const excludeBatch = new Set<THREE.Object3D>();

  const pitchMat = createPitchMaterial(dims, preset.anisotropy, tracker);
  const pitchMesh = new THREE.Mesh(
    tracker.track(new THREE.PlaneGeometry(dims.apronLength, dims.apronWidth)),
    pitchMat
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);
  excludeBatch.add(pitchMesh);

  const grass = createGrassInstancer(dims, preset.grassClumpCount, tracker);
  if (grass.mesh) {
    root.add(grass.mesh);
    excludeBatch.add(grass.mesh);
  }

  const goalNets = attachGoalsAndNets(root, dims, 0xf8fafc, tracker, excludeBatch);
  const flags = attachCornerFlags(root, dims, 0xf59e0b, tracker, excludeBatch);

  const brickMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x8a4838, roughness: 0.85 }));
  const steelMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.45, metalness: 0.65 }));
  const concreteMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x5c626d, roughness: 0.88 }));
  const windowMat = tracker.track(
    new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xd97706, emissiveIntensity: 0.45, roughness: 0.3 })
  );

  // Outer urban ground apron
  const apron = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.apronLength + 28, 0.6, dims.apronWidth + 28)),
    concreteMat
  );
  apron.position.y = -0.32;
  apron.receiveShadow = true;
  root.add(apron);

  const halfL = dims.apronLength * 0.5;
  const halfW = dims.apronWidth * 0.5;
  const spectatorSpots: AnimatedSpectator[] = [];

  // North & South intimate tiered brick terraces with cantilever roofs
  for (const zSign of [-1, 1] as const) {
    const baseZ = zSign * (halfW + 1.4);
    for (let t = 0; t < 4; t++) {
      const step = new THREE.Mesh(
        tracker.track(new THREE.BoxGeometry(dims.playLength + 4, 0.72, 1.45)),
        t % 2 === 0 ? concreteMat : brickMat
      );
      step.position.set(0, 0.36 + t * 0.68, baseZ + zSign * (t * 1.35));
      step.castShadow = true;
      step.receiveShadow = true;
      root.add(step);

      // Populate spectators on north stand (visible from isometric camera)
      if (zSign === -1) {
        const count = Math.floor(dims.playLength / 2.0);
        for (let c = 0; c < count; c++) {
          const sx = -dims.playLength * 0.46 + (c / Math.max(1, count - 1)) * (dims.playLength * 0.92);
          spectatorSpots.push({
            baseX: sx,
            baseY: 1.05 + t * 0.68,
            baseZ: baseZ + zSign * (t * 1.35),
            phase: c * 0.7 + t * 1.2,
            amp: 0.12,
            scaleY: 0.9 + ((c + t) % 3) * 0.08,
          });
        }
      }
    }

    // Back brick wall + corrugated steel cantilever roof on North side
    if (zSign === -1) {
      const wall = new THREE.Mesh(
        tracker.track(new THREE.BoxGeometry(dims.playLength + 6, 5.4, 0.7)),
        brickMat
      );
      wall.position.set(0, 2.7, baseZ - 5.2);
      wall.castShadow = true;
      root.add(wall);

      const roof = new THREE.Mesh(
        tracker.track(new THREE.BoxGeometry(dims.playLength + 7, 0.28, 6.2)),
        steelMat
      );
      roof.position.set(0, 5.8, baseZ - 2.4);
      roof.rotation.x = 0.08;
      roof.castShadow = true;
      root.add(roof);
    }
  }

  // Surrounding urban apartment silhouettes behind North & West edges
  const bldgConfigs: Array<[number, number, number, number, number]> = [
    [-halfL - 5, -halfW - 9, 10, 12, 8],
    [-halfL + 10, -halfW - 12, 12, 15, 9],
    [halfL - 12, -halfW - 12, 11, 13, 8],
    [halfL + 5, -halfW - 9, 9, 11, 8],
    [-halfL - 8, 2, 8, 10, 14],
  ];
  for (const [bx, bz, bw, bh, bd] of bldgConfigs) {
    const bldg = new THREE.Mesh(tracker.track(new THREE.BoxGeometry(bw, bh, bd)), brickMat);
    bldg.position.set(bx, bh / 2, bz);
    bldg.castShadow = true;
    root.add(bldg);

    const winBand = new THREE.Mesh(tracker.track(new THREE.BoxGeometry(bw * 0.72, 0.55, bd + 0.12)), windowMat);
    winBand.position.set(bx, bh * 0.65, bz);
    root.add(winBand);
  }

  const spectators = createAnimatedSpectators(
    root,
    spectatorSpots,
    [0xf59e0b, 0xef4444, 0x3b82f6, 0xf4f6f8, 0x10b981],
    preset,
    tracker
  );

  batchStaticMeshes(root, tracker, excludeBatch);
  const dummy = new THREE.Object3D();

  return {
    root,
    dims,
    grass,
    goalNets,
    update: (t: number) => {
      grass.update(t);
      updateSpectatorsAndFlags(t, spectators, flags, dummy);
    },
  };
}

/**
 * 3. Coastal Football Pitch ("Mirador del Mar"):
 * Sun-bleached cliff terrace, shimmering turquoise ocean horizon, nautical balustrades, cypress trees.
 */
export function buildCoastalPitchStadium(
  preset: QualityPresetConfig,
  tracker: ResourceTracker,
  dims: PitchDimensions
): StadiumBundle {
  const root = new THREE.Group();
  const excludeBatch = new Set<THREE.Object3D>();

  const pitchMat = createPitchMaterial(dims, preset.anisotropy, tracker);
  const pitchMesh = new THREE.Mesh(
    tracker.track(new THREE.PlaneGeometry(dims.apronLength, dims.apronWidth)),
    pitchMat
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);
  excludeBatch.add(pitchMesh);

  const grass = createGrassInstancer(dims, preset.grassClumpCount, tracker);
  if (grass.mesh) {
    root.add(grass.mesh);
    excludeBatch.add(grass.mesh);
  }

  const goalNets = attachGoalsAndNets(root, dims, 0xffffff, tracker, excludeBatch);
  const flags = attachCornerFlags(root, dims, 0x06b6d4, tracker, excludeBatch);

  const limestoneMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.78 }));
  const cliffMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0xb99d7a, roughness: 0.9 }));
  const oceanMat = tracker.track(
    new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      roughness: 0.22,
      metalness: 0.18,
    })
  );
  const foliageMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x2d5a3c, roughness: 0.85 }));
  const trunkMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }));

  // Limestone terrace platform
  const terrace = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.apronLength + 10, 4.2, dims.apronWidth + 10)),
    cliffMat
  );
  terrace.position.y = -2.14;
  terrace.receiveShadow = true;
  root.add(terrace);

  // Shimmering ocean plane below the cliff
  const ocean = new THREE.Mesh(tracker.track(new THREE.PlaneGeometry(260, 260)), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -4.1, -30);
  root.add(ocean);
  excludeBatch.add(ocean);

  const halfL = dims.apronLength * 0.5;
  const halfW = dims.apronWidth * 0.5;
  const spectatorSpots: AnimatedSpectator[] = [];

  // Low Mediterranean stone parapet overlooking the sea (North side)
  const parapet = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.apronLength + 8, 1.1, 0.85)),
    limestoneMat
  );
  parapet.position.set(0, 0.55, -(halfW + 3.2));
  parapet.castShadow = true;
  root.add(parapet);

  // Sculpted sun-lit seating steps along West end
  for (let t = 0; t < 3; t++) {
    const step = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(1.5, 0.7, dims.playWidth + 4)),
      limestoneMat
    );
    step.position.set(-(halfL + 1.5 + t * 1.4), 0.35 + t * 0.65, 0);
    step.castShadow = true;
    step.receiveShadow = true;
    root.add(step);

    const count = Math.floor(dims.playWidth / 2.2);
    for (let c = 0; c < count; c++) {
      const sz = -dims.playWidth * 0.45 + (c / Math.max(1, count - 1)) * (dims.playWidth * 0.9);
      spectatorSpots.push({
        baseX: -(halfL + 1.5 + t * 1.4),
        baseY: 1.0 + t * 0.65,
        baseZ: sz,
        phase: c * 0.8 + t,
        amp: 0.11,
        scaleY: 0.92 + (c % 3) * 0.06,
      });
    }
  }

  // Coastal cypress trees along the cliff corners
  const treeCoords: Array<[number, number]> = [
    [-halfL - 2, -halfW - 3.6],
    [-halfL + 6, -halfW - 4.0],
    [halfL - 6, -halfW - 4.0],
    [halfL + 2, -halfW - 3.6],
    [halfL + 3.4, -halfW + 4],
  ];
  for (const [tx, tz] of treeCoords) {
    const trunk = new THREE.Mesh(tracker.track(new THREE.CylinderGeometry(0.16, 0.22, 1.4, 7)), trunkMat);
    trunk.position.set(tx, 0.7, tz);
    root.add(trunk);

    const crown = new THREE.Mesh(tracker.track(new THREE.ConeGeometry(0.95, 4.8, 8)), foliageMat);
    crown.position.set(tx, 3.6, tz);
    crown.castShadow = true;
    root.add(crown);
  }

  const spectators = createAnimatedSpectators(
    root,
    spectatorSpots,
    [0x06b6d4, 0xf8fafc, 0xf97316, 0xfacc15, 0x1d4ed8],
    preset,
    tracker
  );

  batchStaticMeshes(root, tracker, excludeBatch);
  const dummy = new THREE.Object3D();

  return {
    root,
    dims,
    grass,
    goalNets,
    update: (t: number) => {
      grass.update(t);
      ocean.position.y = -4.1 + Math.sin(t * 1.1) * 0.08;
      updateSpectatorsAndFlags(t, spectators, flags, dummy);
    },
  };
}

/**
 * 4. Mountain Stadium ("Aiguille Arena"):
 * Alpine timber chalet stands, sculpted snow-capped peaks, conifer forest rim.
 */
export function buildMountainStadium(
  preset: QualityPresetConfig,
  tracker: ResourceTracker,
  dims: PitchDimensions
): StadiumBundle {
  const root = new THREE.Group();
  const excludeBatch = new Set<THREE.Object3D>();

  const pitchMat = createPitchMaterial(dims, preset.anisotropy, tracker);
  const pitchMesh = new THREE.Mesh(
    tracker.track(new THREE.PlaneGeometry(dims.apronLength, dims.apronWidth)),
    pitchMat
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);
  excludeBatch.add(pitchMesh);

  const grass = createGrassInstancer(dims, preset.grassClumpCount, tracker);
  if (grass.mesh) {
    root.add(grass.mesh);
    excludeBatch.add(grass.mesh);
  }

  const goalNets = attachGoalsAndNets(root, dims, 0xf8fafc, tracker, excludeBatch);
  const flags = attachCornerFlags(root, dims, 0x38bdf8, tracker, excludeBatch);

  const timberMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.82 }));
  const slateMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }));
  const rockMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x52606d, roughness: 0.92 }));
  const snowMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 }));
  const pineMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x1e4631, roughness: 0.88 }));

  const valley = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.apronLength + 50, 0.8, dims.apronWidth + 50)),
    slateMat
  );
  valley.position.y = -0.44;
  valley.receiveShadow = true;
  root.add(valley);

  const halfL = dims.apronLength * 0.5;
  const halfW = dims.apronWidth * 0.5;
  const spectatorSpots: AnimatedSpectator[] = [];

  // Timber chalet stand on North touchline
  for (let t = 0; t < 4; t++) {
    const step = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(dims.playLength + 2, 0.7, 1.4)),
      t % 2 === 0 ? timberMat : slateMat
    );
    step.position.set(0, 0.35 + t * 0.68, -(halfW + 1.5 + t * 1.35));
    step.castShadow = true;
    step.receiveShadow = true;
    root.add(step);

    const count = Math.floor(dims.playLength / 2.2);
    for (let c = 0; c < count; c++) {
      const sx = -dims.playLength * 0.44 + (c / Math.max(1, count - 1)) * (dims.playLength * 0.88);
      spectatorSpots.push({
        baseX: sx,
        baseY: 1.0 + t * 0.68,
        baseZ: -(halfW + 1.5 + t * 1.35),
        phase: c * 0.6 + t * 1.1,
        amp: 0.12,
        scaleY: 0.9 + ((c + t) % 3) * 0.08,
      });
    }
  }

  // Sloped chalet timber roof
  const chaletRoof = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.playLength + 5, 0.35, 6.4)),
    slateMat
  );
  chaletRoof.position.set(0, 5.4, -(halfW + 4.2));
  chaletRoof.rotation.x = 0.16;
  chaletRoof.castShadow = true;
  root.add(chaletRoof);

  // Sculpted alpine mountain peaks behind North & West horizon
  const peaks: Array<[number, number, number, number]> = [
    [-halfL - 12, -halfW - 22, 16, 26],
    [-8, -halfW - 26, 20, 34],
    [16, -halfW - 24, 18, 29],
    [halfL + 14, -halfW - 20, 15, 24],
    [-halfL - 22, 0, 16, 25],
  ];
  for (const [px, pz, rad, h] of peaks) {
    const mountain = new THREE.Mesh(tracker.track(new THREE.ConeGeometry(rad, h, 6)), rockMat);
    mountain.position.set(px, h / 2 - 0.5, pz);
    root.add(mountain);

    const capH = h * 0.36;
    const cap = new THREE.Mesh(tracker.track(new THREE.ConeGeometry(rad * 0.37, capH, 6)), snowMat);
    cap.position.set(px, h - capH / 2 - 0.45, pz);
    root.add(cap);
  }

  // Alpine pine cluster
  for (let i = 0; i < 14; i++) {
    const px = -halfL - 4 + (i / 13) * (dims.apronLength + 8);
    const pz = -(halfW + 8.5 + (i % 3) * 2.2);
    const pine = new THREE.Mesh(tracker.track(new THREE.ConeGeometry(1.15, 4.4, 7)), pineMat);
    pine.position.set(px, 2.2, pz);
    pine.castShadow = true;
    root.add(pine);
  }

  const spectators = createAnimatedSpectators(
    root,
    spectatorSpots,
    [0x38bdf8, 0xf43f5e, 0xf8fafc, 0xf59e0b, 0x22c55e],
    preset,
    tracker
  );

  batchStaticMeshes(root, tracker, excludeBatch);
  const dummy = new THREE.Object3D();

  return {
    root,
    dims,
    grass,
    goalNets,
    update: (t: number) => {
      grass.update(t);
      updateSpectatorsAndFlags(t, spectators, flags, dummy);
    },
  };
}

/**
 * 5. Night Stadium with Floodlights ("Parc Lumiere"):
 * Sleek dark bowl stands, 4 towering floodlight pylons, glowing light banks, additive light beams.
 */
export function buildNightFloodlitStadium(
  preset: QualityPresetConfig,
  tracker: ResourceTracker,
  dims: PitchDimensions
): StadiumBundle {
  const root = new THREE.Group();
  const excludeBatch = new Set<THREE.Object3D>();

  const pitchMat = createPitchMaterial(dims, preset.anisotropy, tracker);
  const pitchMesh = new THREE.Mesh(
    tracker.track(new THREE.PlaneGeometry(dims.apronLength, dims.apronWidth)),
    pitchMat
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);
  excludeBatch.add(pitchMesh);

  const grass = createGrassInstancer(dims, preset.grassClumpCount, tracker);
  if (grass.mesh) {
    root.add(grass.mesh);
    excludeBatch.add(grass.mesh);
  }

  const goalNets = attachGoalsAndNets(root, dims, 0xffffff, tracker, excludeBatch);
  const flags = attachCornerFlags(root, dims, 0x818cf8, tracker, excludeBatch);

  const bowlMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.72, metalness: 0.25 }));
  const pylonMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 }));
  const ledMat = tracker.track(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  const lampMat = tracker.track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    })
  );
  const beamMat = tracker.track(
    new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );

  const base = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.apronLength + 24, 0.6, dims.apronWidth + 24)),
    bowlMat
  );
  base.position.y = -0.32;
  base.receiveShadow = true;
  root.add(base);

  const halfL = dims.apronLength * 0.5;
  const halfW = dims.apronWidth * 0.5;
  const spectatorSpots: AnimatedSpectator[] = [];

  // Glowing LED perimeter strip along North & West touchlines
  const northLed = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.playLength + 4, 0.7, 0.18)),
    ledMat
  );
  northLed.position.set(0, 0.35, -(halfW + 0.3));
  root.add(northLed);

  // Steep night bowl tiers
  for (let t = 0; t < 5; t++) {
    const step = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(dims.playLength + 8, 0.78, 1.45)),
      bowlMat
    );
    step.position.set(0, 0.39 + t * 0.74, -(halfW + 1.5 + t * 1.35));
    step.receiveShadow = true;
    root.add(step);

    const count = Math.floor(dims.playLength / 1.8);
    for (let c = 0; c < count; c++) {
      const sx = -dims.playLength * 0.46 + (c / Math.max(1, count - 1)) * (dims.playLength * 0.92);
      spectatorSpots.push({
        baseX: sx,
        baseY: 1.08 + t * 0.74,
        baseZ: -(halfW + 1.5 + t * 1.35),
        phase: c * 0.55 + t * 0.9,
        amp: 0.16,
        scaleY: 0.92 + ((c + t) % 3) * 0.07,
      });
    }
  }

  // Four corner floodlight towers + volumetric additive cones
  const corners: Array<[number, number]> = [
    [-halfL - 2.2, -halfW - 2.2],
    [halfL + 2.2, -halfW - 2.2],
    [-halfL - 2.2, halfW + 2.2],
    [halfL + 2.2, halfW + 2.2],
  ];
  for (const [cx, cz] of corners) {
    const pole = new THREE.Mesh(tracker.track(new THREE.CylinderGeometry(0.28, 0.42, 16, 8)), pylonMat);
    pole.position.set(cx, 8, cz);
    root.add(pole);

    const bank = new THREE.Mesh(tracker.track(new THREE.BoxGeometry(2.8, 1.4, 0.6)), lampMat);
    bank.position.set(cx, 16.2, cz);
    bank.lookAt(0, 0, 0);
    root.add(bank);

    // Subtle volumetric cone aimed toward pitch center
    const cone = new THREE.Mesh(tracker.track(new THREE.ConeGeometry(8.5, 22, 16, 1, true)), beamMat);
    cone.position.set(cx * 0.58, 7.6, cz * 0.58);
    cone.lookAt(0, 0, 0);
    cone.rotateX(-Math.PI / 2);
    root.add(cone);
    excludeBatch.add(cone);
  }

  const spectators = createAnimatedSpectators(
    root,
    spectatorSpots,
    [0x6ee7b7, 0x818cf8, 0xf8fafc, 0xf59e0b, 0x38bdf8],
    preset,
    tracker
  );

  batchStaticMeshes(root, tracker, excludeBatch);
  const dummy = new THREE.Object3D();

  return {
    root,
    dims,
    grass,
    goalNets,
    update: (t: number) => {
      grass.update(t);
      updateSpectatorsAndFlags(t, spectators, flags, dummy);
    },
  };
}

/**
 * 6. Neighborhood Street Football Arena ("Court 09"):
 * Concrete/asphalt court surface, chain-link cage perimeter, geometric mural walls, street floodlights.
 */
export function buildStreetArenaStadium(
  preset: QualityPresetConfig,
  tracker: ResourceTracker,
  dims: PitchDimensions
): StadiumBundle {
  const root = new THREE.Group();
  const excludeBatch = new Set<THREE.Object3D>();

  const courtMat = createStreetConcretePitchMaterial(dims, preset.anisotropy, tracker);
  const pitchMesh = new THREE.Mesh(
    tracker.track(new THREE.PlaneGeometry(dims.apronLength, dims.apronWidth)),
    courtMat
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);
  excludeBatch.add(pitchMesh);

  // Street court has no grass blades
  const grass = makeEmptyGrassHandle();
  const goalNets = attachGoalsAndNets(root, dims, 0xf97316, tracker, excludeBatch);
  const flags = attachCornerFlags(root, dims, 0xf97316, tracker, excludeBatch);

  const wallMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x2c323d, roughness: 0.88 }));
  const muralOrange = tracker.track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 }));
  const muralTeal = tracker.track(new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.65 }));
  const postMat = tracker.track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 }));
  const fenceMat = tracker.track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.34,
      roughness: 0.5,
      metalness: 0.5,
      side: THREE.DoubleSide,
    })
  );
  const lampMat = tracker.track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    })
  );

  const halfL = dims.playLength * 0.5;
  const halfW = dims.playWidth * 0.5;

  // Surrounding urban asphalt pad
  const pad = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.apronLength + 18, 0.5, dims.apronWidth + 18)),
    wallMat
  );
  pad.position.y = -0.28;
  pad.receiveShadow = true;
  root.add(pad);

  // Low concrete kickboards + geometric mural wall on North side
  const northWall = new THREE.Mesh(
    tracker.track(new THREE.BoxGeometry(dims.playLength + 4, 2.2, 0.6)),
    wallMat
  );
  northWall.position.set(0, 1.1, -(halfW + 1.6));
  northWall.castShadow = true;
  root.add(northWall);

  // Bold geometric street mural panels
  for (let i = 0; i < 6; i++) {
    const panel = new THREE.Mesh(
      tracker.track(new THREE.BoxGeometry(3.8, 1.3, 0.1)),
      i % 2 === 0 ? muralOrange : muralTeal
    );
    panel.position.set(-dims.playLength * 0.38 + i * (dims.playLength * 0.15), 1.15, -(halfW + 1.26));
    root.add(panel);
  }

  // Chain-link fence along North & West perimeter
  const northFence = new THREE.Mesh(
    tracker.track(new THREE.PlaneGeometry(dims.playLength + 4, 2.4)),
    fenceMat
  );
  northFence.position.set(0, 3.4, -(halfW + 1.55));
  root.add(northFence);
  excludeBatch.add(northFence);

  const westFence = new THREE.Mesh(
    tracker.track(new THREE.PlaneGeometry(dims.playWidth + 2, 3.2)),
    fenceMat
  );
  westFence.rotation.y = Math.PI / 2;
  westFence.position.set(-(halfL + 2.2), 1.6, 0);
  root.add(westFence);
  excludeBatch.add(westFence);

  // Fence posts & warm neighborhood streetlamps
  for (let i = 0; i <= 6; i++) {
    const px = -(halfL + 2) + (i / 6) * (dims.playLength + 4);
    const post = new THREE.Mesh(tracker.track(new THREE.CylinderGeometry(0.08, 0.08, 4.8, 6)), postMat);
    post.position.set(px, 2.4, -(halfW + 1.6));
    root.add(post);

    if (i === 1 || i === 3 || i === 5) {
      const lamp = new THREE.Mesh(tracker.track(new THREE.BoxGeometry(0.9, 0.22, 0.35)), lampMat);
      lamp.position.set(px, 4.9, -(halfW + 1.2));
      root.add(lamp);
    }
  }

  // Street spectators leaning behind the North mural wall
  const spectatorSpots: AnimatedSpectator[] = [];
  for (let i = 0; i < 24; i++) {
    spectatorSpots.push({
      baseX: -dims.playLength * 0.44 + (i / 23) * (dims.playLength * 0.88),
      baseY: 2.55,
      baseZ: -(halfW + 2.25),
      phase: i * 0.9,
      amp: 0.14,
      scaleY: 0.94 + (i % 3) * 0.06,
    });
  }

  const spectators = createAnimatedSpectators(
    root,
    spectatorSpots,
    [0xf97316, 0x14b8a6, 0xf8fafc, 0xfacc15, 0xef4444],
    preset,
    tracker
  );

  batchStaticMeshes(root, tracker, excludeBatch);
  const dummy = new THREE.Object3D();

  return {
    root,
    dims,
    grass,
    goalNets,
    update: (t: number) => {
      updateSpectatorsAndFlags(t, spectators, flags, dummy);
    },
  };
}
