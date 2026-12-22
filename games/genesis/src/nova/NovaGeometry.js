import * as THREE from 'three';

/**
 * LOD configuration presets tuned to strict triangle budgets:
 * - high:   <= 45,000 triangles
 * - medium: <= 20,000 triangles
 * - low:    <=  8,000 triangles
 */
export const LOD_PRESETS = Object.freeze({
  high: {
    curveSegments: 10,
    bevelSegments: 2,
    radialSegments: 16,
    latheSegments: 18,
    tubeSegments: 12,
    tubeRadial: 6,
    microDetails: true,
    springCoils: true,
    simplePanels: false,
  },
  medium: {
    curveSegments: 6,
    bevelSegments: 1,
    radialSegments: 11,
    latheSegments: 12,
    tubeSegments: 8,
    tubeRadial: 5,
    microDetails: true,
    springCoils: false,
    simplePanels: false,
  },
  low: {
    curveSegments: 4,
    bevelSegments: 1,
    radialSegments: 7,
    latheSegments: 8,
    tubeSegments: 5,
    tubeRadial: 4,
    microDetails: false,
    springCoils: false,
    simplePanels: true,
  },
});

/**
 * Zero-dependency BufferGeometry merger (normalizes indexed/non-indexed & UV/normals)
 * so each articulated joint merges static parts per material, keeping draw calls < 70.
 */
export function mergeGeometries(geometries) {
  if (!geometries || geometries.length === 0) return null;
  const nonIndexed = [];
  let totalVerts = 0;

  for (let i = 0; i < geometries.length; i++) {
    const src = geometries[i];
    if (!src) continue;
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    if (!pos || pos.count === 0) {
      g.dispose();
      continue;
    }
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    }
    nonIndexed.push(g);
    totalVerts += pos.count;
  }

  if (nonIndexed.length === 0) return null;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset3 = 0;
  let offset2 = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    const g = nonIndexed[i];
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const u = g.attributes.uv.array;
    positions.set(p, offset3);
    normals.set(n, offset3);
    uvs.set(u, offset2);
    offset3 += p.length;
    offset2 += u.length;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

class PartBatcher {
  constructor(materials, createdGeometries) {
    this.materials = materials;
    this.createdGeometries = createdGeometries;
    this.buckets = new Map();
  }

  add(matKey, geometry, transform = null) {
    if (!geometry) return;
    if (transform) {
      const m = new THREE.Matrix4();
      const pos = transform.pos ? new THREE.Vector3(...transform.pos) : new THREE.Vector3();
      const rot = transform.rot ? new THREE.Euler(...transform.rot) : new THREE.Euler();
      const quat = new THREE.Quaternion().setFromEuler(rot);
      const scl = transform.scale ? new THREE.Vector3(...transform.scale) : new THREE.Vector3(1, 1, 1);
      m.compose(pos, quat, scl);
      geometry.applyMatrix4(m);
    }
    if (!this.buckets.has(matKey)) {
      this.buckets.set(matKey, []);
    }
    this.buckets.get(matKey).push(geometry);
  }

  buildInto(parentGroup, namePrefix, castShadow = true, receiveShadow = true) {
    for (const [matKey, list] of this.buckets.entries()) {
      const merged = mergeGeometries(list);
      for (const g of list) g.dispose();
      if (!merged) continue;
      this.createdGeometries.push(merged);
      const mat = this.materials[matKey];
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `${namePrefix}_${matKey}`;
      mesh.castShadow = castShadow && matKey !== 'smokedGlass' && !matKey.startsWith('decal');
      mesh.receiveShadow = receiveShadow && !matKey.startsWith('emissive');
      parentGroup.add(mesh);
    }
    this.buckets.clear();
  }
}

function createRoundedRectShape(width, height, radius) {
  const w = width * 0.5;
  const h = height * 0.5;
  const r = Math.min(radius, w * 0.95, h * 0.95);
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}

function createBeveledPanel(width, height, depth, radius, bevelSize, bevelThickness, lod) {
  if (lod.simplePanels) {
    // Low-LOD ultra-clean chamfered silhouette using minimal triangles
    const shape = createRoundedRectShape(width, height, Math.max(0.002, radius));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.002, depth),
      bevelEnabled: false,
      curveSegments: lod.curveSegments,
    });
    geo.translate(0, 0, -depth * 0.5);
    geo.computeVertexNormals();
    return geo;
  }
  const shape = createRoundedRectShape(width - bevelSize * 2, height - bevelSize * 2, Math.max(0.002, radius - bevelSize));
  const extrudeDepth = Math.max(0.002, depth - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSize,
    bevelThickness,
    bevelSegments: lod.bevelSegments,
    curveSegments: lod.curveSegments,
  });
  geo.translate(0, 0, -extrudeDepth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedVisorGeometry(width, height, curveX, curveY, segX, segY) {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const z = (1 - nx * nx) * curveX + (1 - ny * ny) * curveY;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedLathe(points2D, lod, scaleX = 1, scaleZ = 1) {
  const vecs = points2D.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  const geo = new THREE.LatheGeometry(vecs, lod.latheSegments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function addRecessedScrew(batcher, matKey, pos, rot, radius = 0.0036) {
  batcher.add(matKey, new THREE.CylinderGeometry(radius, radius, 0.003, 6), { pos, rot });
}

/**
 * Builds the complete hierarchical 3D geometry of GEN-02 NOVA.
 * Preserves exact PROJECT GENESIS joint hierarchy, meter-scale offsets,
 * < 70 draw calls, and 3-tier LOD triangle budgets.
 */
export function buildNovaRig(materials, lodName = 'high') {
  const lod = LOD_PRESETS[lodName] || LOD_PRESETS.high;
  const createdGeometries = [];

  // =========================================================================
  // 1. EXACT REQUIRED JOINT HIERARCHY (PROJECT GENESIS COMPATIBILITY)
  // =========================================================================
  const root = new THREE.Group();
  root.name = 'root';

  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.34, 0);
  root.add(pelvis);

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.055, 0);
  pelvis.add(torso);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.275, 0.01);
  torso.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.145, 0.015);
  neck.add(head);

  const face = new THREE.Group();
  face.name = 'face';
  face.position.set(0, -0.004, 0.095);
  head.add(face);

  const eyeLeft = new THREE.Group();
  eyeLeft.name = 'eyeLeft';
  eyeLeft.position.set(-0.056, 0.004, 0.104);
  head.add(eyeLeft);

  const eyeRight = new THREE.Group();
  eyeRight.name = 'eyeRight';
  eyeRight.position.set(0.056, 0.004, 0.104);
  head.add(eyeRight);

  const earLeft = new THREE.Group();
  earLeft.name = 'earLeft';
  earLeft.position.set(-0.156, 0.018, -0.008);
  head.add(earLeft);

  const earRight = new THREE.Group();
  earRight.name = 'earRight';
  earRight.position.set(0.156, 0.018, -0.008);
  head.add(earRight);

  const antenna = new THREE.Group();
  antenna.name = 'antenna';
  antenna.position.set(0.088, 0.103, -0.022);
  head.add(antenna);

  const fpvAnchor = new THREE.Group();
  fpvAnchor.name = 'fpvAnchor';
  fpvAnchor.position.set(0, 0.056, 0.112);
  head.add(fpvAnchor);

  const shoulderLeft = new THREE.Group();
  shoulderLeft.name = 'shoulderLeft';
  shoulderLeft.position.set(-0.145, 0.205, 0);
  torso.add(shoulderLeft);

  const elbowLeft = new THREE.Group();
  elbowLeft.name = 'elbowLeft';
  elbowLeft.position.set(0, -0.155, 0);
  shoulderLeft.add(elbowLeft);

  const wristLeft = new THREE.Group();
  wristLeft.name = 'wristLeft';
  wristLeft.position.set(0, -0.15, 0);
  elbowLeft.add(wristLeft);

  const shoulderRight = new THREE.Group();
  shoulderRight.name = 'shoulderRight';
  shoulderRight.position.set(0.145, 0.205, 0);
  torso.add(shoulderRight);

  const elbowRight = new THREE.Group();
  elbowRight.name = 'elbowRight';
  elbowRight.position.set(0, -0.155, 0);
  shoulderRight.add(elbowRight);

  const wristRight = new THREE.Group();
  wristRight.name = 'wristRight';
  wristRight.position.set(0, -0.15, 0);
  elbowRight.add(wristRight);

  const hipLeft = new THREE.Group();
  hipLeft.name = 'hipLeft';
  hipLeft.position.set(-0.088, -0.02, 0);
  pelvis.add(hipLeft);

  const kneeLeft = new THREE.Group();
  kneeLeft.name = 'kneeLeft';
  kneeLeft.position.set(0, -0.155, 0);
  hipLeft.add(kneeLeft);

  const ankleLeft = new THREE.Group();
  ankleLeft.name = 'ankleLeft';
  ankleLeft.position.set(0, -0.145, 0);
  kneeLeft.add(ankleLeft);

  const hipRight = new THREE.Group();
  hipRight.name = 'hipRight';
  hipRight.position.set(0.088, -0.02, 0);
  pelvis.add(hipRight);

  const kneeRight = new THREE.Group();
  kneeRight.name = 'kneeRight';
  kneeRight.position.set(0, -0.155, 0);
  hipRight.add(kneeRight);

  const ankleRight = new THREE.Group();
  ankleRight.name = 'ankleRight';
  ankleRight.position.set(0, -0.145, 0);
  kneeRight.add(ankleRight);

  // =========================================================================
  // 2. HEAD — Wide Horizontal Rounded-Rectangular Visor Cowl (7 draw calls + 2 face)
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);

    // Main sculpted graphite ceramic cranium housing + rear occipital armor
    b.add(
      'graphiteCeramic',
      createBeveledPanel(0.308, 0.206, 0.194, 0.062, 0.022, 0.026, lod),
      { pos: [0, 0, -0.008] }
    );
    b.add(
      'graphiteCeramic',
      createBeveledPanel(0.258, 0.168, 0.068, 0.048, 0.014, 0.018, lod),
      { pos: [0, 0.004, -0.088] }
    );
    b.add(
      'graphiteCeramic',
      createBeveledPanel(0.236, 0.130, 0.012, 0.032, 0.002, 0.002, lod),
      { pos: [0, -0.004, 0.083] }
    );

    // Top lavender ceramic crown inlay
    b.add(
      'lavenderCeramic',
      createBeveledPanel(0.228, 0.036, 0.142, 0.016, 0.006, 0.008, lod),
      { pos: [0, 0.095, -0.012] }
    );

    // Lower chin jawline trim + brushed pearl-silver visor frame bezel
    b.add(
      'pearlAluminum',
      createBeveledPanel(0.184, 0.024, 0.106, 0.010, 0.004, 0.005, lod),
      { pos: [0, -0.098, 0.014] }
    );
    const outerVisor = createRoundedRectShape(0.262, 0.156, 0.044);
    const innerHole = createRoundedRectShape(0.236, 0.130, 0.034);
    outerVisor.holes.push(innerHole);
    const bezelGeo = new THREE.ExtrudeGeometry(outerVisor, {
      depth: 0.016,
      bevelEnabled: !lod.simplePanels,
      bevelSize: 0.0045,
      bevelThickness: 0.005,
      bevelSegments: Math.max(1, lod.bevelSegments - 1),
      curveSegments: lod.curveSegments,
    });
    bezelGeo.computeVertexNormals();
    b.add('pearlAluminum', bezelGeo, { pos: [0, -0.004, 0.082] });

    // Subtle emissive violet accent ring tucked inside the visor perimeter
    const ledOuter = createRoundedRectShape(0.242, 0.136, 0.036);
    const ledInner = createRoundedRectShape(0.235, 0.129, 0.033);
    ledOuter.holes.push(ledInner);
    b.add(
      'emissiveViolet',
      new THREE.ExtrudeGeometry(ledOuter, { depth: 0.005, bevelEnabled: false, curveSegments: lod.curveSegments }),
      { pos: [0, -0.004, 0.094] }
    );

    // Integrated dual optical camera lenses in upper brow bezel
    for (const sx of [-0.026, 0.026]) {
      b.add('anodizedViolet', new THREE.CylinderGeometry(0.009, 0.010, 0.008, lod.radialSegments), {
        pos: [sx, 0.072, 0.094],
        rot: [Math.PI * 0.5, 0, 0],
      });
      b.add('smokedGlass', new THREE.SphereGeometry(0.0068, Math.max(6, lod.radialSegments - 4), 8), {
        pos: [sx, 0.072, 0.096],
      });
    }
    b.add('emissiveViolet', new THREE.CylinderGeometry(0.0032, 0.0032, 0.004, 8), {
      pos: [0, 0.072, 0.096],
      rot: [Math.PI * 0.5, 0, 0],
    });

    // Side ear-hub rotary mounts
    for (const side of [-1, 1]) {
      b.add('pearlAluminum', new THREE.CylinderGeometry(0.036, 0.040, 0.018, lod.radialSegments), {
        pos: [side * 0.150, 0.018, -0.008],
        rot: [0, 0, Math.PI * 0.5],
      });
      b.add('anodizedViolet', new THREE.CylinderGeometry(0.024, 0.024, 0.022, lod.radialSegments), {
        pos: [side * 0.153, 0.018, -0.008],
        rot: [0, 0, Math.PI * 0.5],
      });
    }

    // Rear cooling vents & recessed hex fasteners
    if (lod.microDetails) {
      for (let i = -2; i <= 2; i++) {
        b.add('graphiteCeramic', new THREE.BoxGeometry(0.115, 0.0055, 0.008), {
          pos: [0, 0.012 + i * 0.016, -0.123],
        });
      }
      addRecessedScrew(b, 'pearlAluminum', [-0.088, 0.062, -0.116], [Math.PI * 0.5, 0, 0]);
      addRecessedScrew(b, 'pearlAluminum', [0.088, 0.062, -0.116], [Math.PI * 0.5, 0, 0]);
      addRecessedScrew(b, 'pearlAluminum', [-0.088, -0.056, -0.116], [Math.PI * 0.5, 0, 0]);
      addRecessedScrew(b, 'pearlAluminum', [0.088, -0.056, -0.116], [Math.PI * 0.5, 0, 0]);
    }

    b.buildInto(head, 'Head');

    // Procedural face display + smoked-glass outer visor
    const displayGeo = createCurvedVisorGeometry(0.228, 0.122, 0.012, 0.006, lod.curveSegments, Math.max(4, Math.floor(lod.curveSegments * 0.6)));
    createdGeometries.push(displayGeo);
    const displayMesh = new THREE.Mesh(displayGeo, materials.faceDisplay);
    displayMesh.name = 'Head_FaceDisplay';
    displayMesh.position.set(0, 0, -0.004);
    face.add(displayMesh);

    const visorGeo = createCurvedVisorGeometry(0.236, 0.130, 0.018, 0.008, lod.curveSegments, Math.max(4, Math.floor(lod.curveSegments * 0.6)));
    createdGeometries.push(visorGeo);
    const visorMesh = new THREE.Mesh(visorGeo, materials.smokedGlass);
    visorMesh.name = 'Head_SmokedGlassVisor';
    visorMesh.position.set(0, 0, 0.005);
    visorMesh.renderOrder = 2;
    face.add(visorMesh);
  }

  // =========================================================================
  // 3. EXPRESSIVE SIDE EAR FINS (3 draw calls x 2 = 6)
  // =========================================================================
  for (const [side, group] of [[-1, earLeft], [1, earRight]]) {
    const b = new PartBatcher(materials, createdGeometries);

    const finShape = new THREE.Shape();
    finShape.moveTo(0, -0.022);
    finShape.quadraticCurveTo(side * 0.022, -0.018, side * 0.036, 0.018);
    finShape.quadraticCurveTo(side * 0.046, 0.068, side * 0.028, 0.104);
    finShape.quadraticCurveTo(side * 0.014, 0.114, side * 0.002, 0.094);
    finShape.quadraticCurveTo(side * -0.006, 0.046, 0, -0.022);

    const outerFin = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.016,
      bevelEnabled: !lod.simplePanels,
      bevelSize: 0.0035,
      bevelThickness: 0.0035,
      bevelSegments: 1,
      curveSegments: lod.curveSegments,
    });
    outerFin.translate(0, 0, -0.008);
    b.add('graphiteCeramic', outerFin, { pos: [side * 0.004, 0, 0], rot: [0, side * -0.14, 0] });

    const innerFin = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.008,
      bevelEnabled: false,
      curveSegments: Math.max(4, lod.curveSegments - 2),
    });
    innerFin.scale(0.72, 0.78, 1);
    innerFin.translate(0, 0.008, 0.005);
    b.add('lavenderCeramic', innerFin, { pos: [side * 0.005, 0, 0], rot: [0, side * -0.14, 0] });

    b.add('emissiveCyan', new THREE.BoxGeometry(0.004, 0.052, 0.004), {
      pos: [side * 0.024, 0.048, 0.009],
      rot: [0, side * -0.14, side * -0.18],
    });

    b.buildInto(group, side < 0 ? 'EarLeft' : 'EarRight');
  }

  // =========================================================================
  // 4. ILLUMINATED COMMUNICATION ANTENNA (2 draw calls)
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);
    b.add('pearlAluminum', new THREE.CylinderGeometry(0.012, 0.016, 0.010, lod.radialSegments), { pos: [0, 0.004, 0] });
    b.add('pearlAluminum', new THREE.CylinderGeometry(0.0032, 0.0062, 0.062, lod.radialSegments), { pos: [0, 0.039, 0] });
    b.add('pearlAluminum', new THREE.TorusGeometry(0.0055, 0.0016, 6, lod.radialSegments), {
      pos: [0, 0.055, 0],
      rot: [Math.PI * 0.5, 0, 0],
    });
    b.add('emissiveCyan', new THREE.SphereGeometry(0.0085, lod.radialSegments, Math.max(6, Math.floor(lod.radialSegments * 0.7))), {
      pos: [0, 0.072, 0],
    });
    b.buildInto(antenna, 'Antenna');
  }

  // =========================================================================
  // 5. NECK — Articulated Gimbal & Micro-Actuators (2 draw calls)
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);
    b.add('softRubber', new THREE.CylinderGeometry(0.036, 0.044, 0.068, lod.radialSegments), { pos: [0, 0.032, 0] });
    for (let i = 0; i < 3; i++) {
      b.add('softRubber', new THREE.TorusGeometry(0.041 - i * 0.002, 0.0048, 6, lod.radialSegments), {
        pos: [0, 0.012 + i * 0.020, 0],
        rot: [Math.PI * 0.5, 0, 0],
      });
    }
    for (const sx of [-0.034, 0.034]) {
      b.add('pearlAluminum', new THREE.CylinderGeometry(0.006, 0.006, 0.064, 8), {
        pos: [sx, 0.034, -0.008],
        rot: [0.12, 0, sx > 0 ? 0.14 : -0.14],
      });
    }
    b.add('pearlAluminum', new THREE.CylinderGeometry(0.030, 0.034, 0.018, lod.radialSegments), { pos: [0, 0.068, 0.004] });
    b.buildInto(neck, 'Neck');
  }

  // =========================================================================
  // 6. TORSO — Pear-Shaped Armor, Spine, Core, Battery & Decals (10 draw calls)
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);

    const torsoProfile = [
      [0.052, 0.015],
      [0.072, 0.045],
      [0.096, 0.088],
      [0.112, 0.135],
      [0.118, 0.185],
      [0.110, 0.228],
      [0.086, 0.258],
      [0.056, 0.270],
    ];
    b.add('graphiteCeramic', createSculptedLathe(torsoProfile, lod, 1.12, 0.88), { pos: [0, 0, 0] });

    b.add(
      'pearlAluminum',
      createBeveledPanel(0.148, 0.126, 0.032, 0.036, 0.008, 0.008, lod),
      { pos: [0, 0.175, 0.086], rot: [-0.14, 0, 0] }
    );
    b.add(
      'lavenderCeramic',
      createBeveledPanel(0.224, 0.048, 0.132, 0.022, 0.008, 0.008, lod),
      { pos: [0, 0.244, 0.002] }
    );
    b.add(
      'lavenderCeramic',
      createBeveledPanel(0.116, 0.064, 0.028, 0.022, 0.006, 0.006, lod),
      { pos: [0, 0.082, 0.078], rot: [0.16, 0, 0] }
    );

    // Visible flexible mechanical spine (4 segmented vertebrae + twin violet pistons)
    for (let i = 0; i < 4; i++) {
      const y = 0.004 + i * 0.022;
      b.add('darkMachinedMetal', new THREE.CylinderGeometry(0.036 - i * 0.002, 0.038 - i * 0.002, 0.014, lod.radialSegments), {
        pos: [0, y, -0.016],
      });
      b.add('pearlAluminum', new THREE.BoxGeometry(0.022, 0.011, 0.024), {
        pos: [0, y, -0.048 - i * 0.004],
      });
    }
    for (const sx of [-0.046, 0.046]) {
      b.add('anodizedViolet', new THREE.CylinderGeometry(0.0075, 0.0075, 0.076, 8), {
        pos: [sx, 0.042, -0.012],
        rot: [0, 0, sx > 0 ? -0.18 : 0.18],
      });
    }

    // Central Energy Core
    b.add('darkMachinedMetal', new THREE.CylinderGeometry(0.034, 0.038, 0.014, lod.radialSegments), {
      pos: [0, 0.178, 0.100],
      rot: [Math.PI * 0.5 - 0.14, 0, 0],
    });
    b.add('anodizedViolet', new THREE.TorusGeometry(0.029, 0.0045, 6, lod.radialSegments), {
      pos: [0, 0.178, 0.106],
      rot: [-0.14, 0, 0],
    });
    b.add('energyCore', new THREE.CylinderGeometry(0.022, 0.022, 0.008, lod.radialSegments), {
      pos: [0, 0.178, 0.103],
      rot: [Math.PI * 0.5 - 0.14, 0, 0],
    });

    // Shoulder socket housings
    for (const side of [-1, 1]) {
      b.add('darkMachinedMetal', new THREE.CylinderGeometry(0.034, 0.034, 0.042, lod.radialSegments), {
        pos: [side * 0.122, 0.205, 0],
        rot: [0, 0, Math.PI * 0.5],
      });
      b.add('anodizedViolet', new THREE.TorusGeometry(0.032, 0.004, 6, lod.radialSegments), {
        pos: [side * 0.132, 0.205, 0],
        rot: [0, Math.PI * 0.5, 0],
      });
    }

    // Futuristic Backpack Battery Module + 4 LED bars + Magnetic Charging Contacts
    b.add(
      'graphiteCeramic',
      createBeveledPanel(0.148, 0.158, 0.068, 0.026, 0.009, 0.010, lod),
      { pos: [0, 0.162, -0.112], rot: [0.08, 0, 0] }
    );
    b.add(
      'pearlAluminum',
      createBeveledPanel(0.118, 0.042, 0.022, 0.012, 0.004, 0.004, lod),
      { pos: [0, 0.226, -0.142], rot: [0.08, 0, 0] }
    );
    b.add('anodizedViolet', new THREE.BoxGeometry(0.062, 0.009, 0.012), {
      pos: [0, 0.244, -0.128],
    });
    // Battery indicator bars (using energyCore so they glow & shift color cleanly with 0 extra draw calls)
    for (let i = 0; i < 4; i++) {
      b.add('energyCore', new THREE.BoxGeometry(0.016, 0.009, 0.006), {
        pos: [-0.033 + i * 0.022, 0.194, -0.148],
        rot: [0.08, 0, 0],
      });
    }
    // Magnetic charging contacts on lower back
    for (const sx of [-0.026, 0.026]) {
      b.add('darkMachinedMetal', new THREE.CylinderGeometry(0.012, 0.012, 0.008, lod.radialSegments), {
        pos: [sx, 0.104, -0.144],
        rot: [Math.PI * 0.5 + 0.08, 0, 0],
      });
      b.add('chargingContacts', new THREE.CylinderGeometry(0.008, 0.008, 0.010, lod.radialSegments), {
        pos: [sx, 0.104, -0.145],
        rot: [Math.PI * 0.5 + 0.08, 0, 0],
      });
    }

    if (lod.microDetails) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          b.add('darkMachinedMetal', new THREE.BoxGeometry(0.010, 0.005, 0.036), {
            pos: [side * 0.074, 0.136 + i * 0.016, -0.114],
          });
        }
      }
      addRecessedScrew(b, 'darkMachinedMetal', [-0.056, 0.214, 0.098], [Math.PI * 0.5 - 0.14, 0, 0], 0.003);
      addRecessedScrew(b, 'darkMachinedMetal', [0.056, 0.214, 0.098], [Math.PI * 0.5 - 0.14, 0, 0], 0.003);
    }

    b.buildInto(torso, 'Torso');

    // GEN-02 Chest & NOVA Rear Decals
    const chestDecalGeo = new THREE.PlaneGeometry(0.058, 0.029);
    createdGeometries.push(chestDecalGeo);
    const chestDecal = new THREE.Mesh(chestDecalGeo, materials.decalChest);
    chestDecal.name = 'Torso_DecalChest';
    chestDecal.position.set(-0.044, 0.218, 0.103);
    chestDecal.rotation.set(-0.14, -0.16, 0);
    torso.add(chestDecal);

    const backDecalGeo = new THREE.PlaneGeometry(0.096, 0.048);
    createdGeometries.push(backDecalGeo);
    const backDecal = new THREE.Mesh(backDecalGeo, materials.decalBack);
    backDecal.name = 'Torso_DecalBack';
    backDecal.position.set(0, 0.148, -0.148);
    backDecal.rotation.set(-0.08, Math.PI, 0);
    torso.add(backDecal);
  }

  // =========================================================================
  // 7. PELVIS (3 draw calls)
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);
    b.add(
      'graphiteCeramic',
      createBeveledPanel(0.166, 0.082, 0.128, 0.030, 0.010, 0.012, lod),
      { pos: [0, -0.005, 0] }
    );
    b.add(
      'pearlAluminum',
      createBeveledPanel(0.088, 0.068, 0.136, 0.018, 0.006, 0.006, lod),
      { pos: [0, -0.016, 0.002] }
    );
    for (const side of [-1, 1]) {
      b.add('pearlAluminum', new THREE.CylinderGeometry(0.031, 0.031, 0.034, lod.radialSegments), {
        pos: [side * 0.084, -0.02, 0],
        rot: [0, 0, Math.PI * 0.5],
      });
    }
    b.buildInto(pelvis, 'Pelvis');
  }

  // =========================================================================
  // 8. ARMS — Shoulders, Elbows, Forearms, Wrists & 3+1 Articulated Hands
  // =========================================================================
  const leftFingers = [];
  const rightFingers = [];

  for (const cfg of [
    { side: -1, prefix: 'ArmL', shoulder: shoulderLeft, elbow: elbowLeft, wrist: wristLeft, fingerList: leftFingers },
    { side: 1, prefix: 'ArmR', shoulder: shoulderRight, elbow: elbowRight, wrist: wristRight, fingerList: rightFingers },
  ]) {
    const { side, prefix, shoulder, elbow, wrist, fingerList } = cfg;

    // Upper Arm (3 draw calls x 2 = 6)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('pearlAluminum', new THREE.SphereGeometry(0.032, lod.radialSegments, Math.max(6, Math.floor(lod.radialSegments * 0.7))), { pos: [0, 0, 0] });
      b.add('pearlAluminum', new THREE.CylinderGeometry(0.022, 0.022, 0.044, lod.radialSegments), {
        pos: [0, 0, 0],
        rot: [0, 0, Math.PI * 0.5],
      });
      b.add(
        'lavenderCeramic',
        createBeveledPanel(0.056, 0.072, 0.068, 0.022, 0.008, 0.008, lod),
        { pos: [side * 0.022, 0.008, 0], rot: [0, 0, side * -0.18] }
      );
      const upperArmProfile = [
        [0.022, 0.0],
        [0.031, 0.035],
        [0.033, 0.072],
        [0.027, 0.106],
        [0.020, 0.118],
      ];
      b.add('graphiteCeramic', createSculptedLathe(upperArmProfile, lod, 0.92, 1.05), { pos: [0, -0.138, 0] });
      if (lod.microDetails) {
        addRecessedScrew(b, 'pearlAluminum', [side * 0.029, -0.076, 0], [0, 0, Math.PI * 0.5], 0.0028);
      }
      b.buildInto(shoulder, `${prefix}_Upper`);
    }

    // Forearm (3 draw calls x 2 = 6)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('pearlAluminum', new THREE.CylinderGeometry(0.020, 0.020, 0.046, lod.radialSegments), {
        pos: [0, 0, 0],
        rot: [0, 0, Math.PI * 0.5],
      });
      const forearmProfile = [
        [0.018, 0.0],
        [0.027, 0.032],
        [0.033, 0.088],
        [0.029, 0.125],
        [0.021, 0.136],
      ];
      b.add('pearlAluminum', createSculptedLathe(forearmProfile, lod, 0.95, 1.12), { pos: [0, -0.140, 0] });
      b.add(
        'graphiteCeramic',
        createBeveledPanel(0.044, 0.096, 0.036, 0.014, 0.005, 0.005, lod),
        { pos: [side * 0.010, -0.078, -0.012] }
      );
      b.buildInto(elbow, `${prefix}_Forearm`);
    }

    // Palm (2 draw calls x 2 = 4) + 3 Articulated Fingers + 1 Thumb (1 draw call each = 8)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('graphiteCeramic', new THREE.SphereGeometry(0.017, Math.max(6, lod.radialSegments - 4), 6), { pos: [0, 0, 0] });
      b.add(
        'graphiteCeramic',
        createBeveledPanel(0.026, 0.048, 0.050, 0.010, 0.004, 0.004, lod),
        { pos: [0, -0.034, 0.002] }
      );
      b.add(
        'lavenderCeramic',
        createBeveledPanel(0.010, 0.036, 0.038, 0.006, 0.002, 0.002, lod),
        { pos: [side * 0.011, -0.034, 0.002] }
      );
      b.buildInto(wrist, `${prefix}_Palm`);

      const fingerSpecs = [
        { name: 'index', z: 0.016, len: 0.032 },
        { name: 'middle', z: 0.000, len: 0.035 },
        { name: 'ring', z: -0.016, len: 0.030 },
      ];
      for (const fs of fingerSpecs) {
        const fGroup = new THREE.Group();
        fGroup.name = `${prefix}_Finger_${fs.name}`;
        fGroup.position.set(0, -0.056, fs.z);
        wrist.add(fGroup);

        const fb = new PartBatcher(materials, createdGeometries);
        // Sculpted 2-segment finger with rounded soft-touch rubber tip (1 draw call per finger)
        fb.add('softRubber', new THREE.CylinderGeometry(0.0052, 0.0048, fs.len * 0.55, 7), { pos: [0, -fs.len * 0.27, 0] });
        fb.add('softRubber', new THREE.SphereGeometry(0.0052, 7, 5), { pos: [0, -fs.len * 0.55, 0] });
        fb.add('softRubber', new THREE.CylinderGeometry(0.0046, 0.0042, fs.len * 0.38, 7), {
          pos: [side * -0.002, -fs.len * 0.74, 0],
          rot: [0, 0, side * -0.18],
        });
        fb.add('softRubber', new THREE.SphereGeometry(0.0050, 7, 5), { pos: [side * -0.004, -fs.len * 0.96, 0] });
        fb.buildInto(fGroup, `${prefix}_${fs.name}`);
        fingerList.push(fGroup);
      }

      const thumbGroup = new THREE.Group();
      thumbGroup.name = `${prefix}_Thumb`;
      thumbGroup.position.set(side * -0.010, -0.034, 0.024);
      thumbGroup.rotation.set(0.45, 0, side * -0.35);
      wrist.add(thumbGroup);

      const tb = new PartBatcher(materials, createdGeometries);
      tb.add('softRubber', new THREE.CylinderGeometry(0.0058, 0.0052, 0.018, 7), { pos: [0, -0.009, 0] });
      tb.add('softRubber', new THREE.SphereGeometry(0.0056, 7, 5), { pos: [0, -0.018, 0] });
      tb.add('softRubber', new THREE.SphereGeometry(0.0056, 7, 5), { pos: [0, -0.029, 0.003] });
      tb.buildInto(thumbGroup, `${prefix}_Thumb`);
      fingerList.push(thumbGroup);
    }
  }

  // =========================================================================
  // 9. LEGS — Powerful Short Robotic Legs, Knees, Shock Absorbers & Feet
  // =========================================================================
  for (const cfg of [
    { side: -1, prefix: 'LegL', hip: hipLeft, knee: kneeLeft, ankle: ankleLeft },
    { side: 1, prefix: 'LegR', hip: hipRight, knee: kneeRight, ankle: ankleRight },
  ]) {
    const { side, prefix, hip, knee, ankle } = cfg;

    // Thigh (2 draw calls x 2 = 4)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('graphiteCeramic', new THREE.SphereGeometry(0.033, lod.radialSegments, Math.max(6, Math.floor(lod.radialSegments * 0.7))), { pos: [0, 0, 0] });
      const thighProfile = [
        [0.028, 0.0],
        [0.040, 0.042],
        [0.045, 0.095],
        [0.040, 0.132],
        [0.030, 0.145],
      ];
      b.add('graphiteCeramic', createSculptedLathe(thighProfile, lod, 0.96, 1.12), { pos: [0, -0.146, 0] });
      b.add(
        'lavenderCeramic',
        createBeveledPanel(0.022, 0.092, 0.064, 0.010, 0.004, 0.004, lod),
        { pos: [side * 0.038, -0.072, 0.004] }
      );
      b.buildInto(hip, `${prefix}_Thigh`);
    }

    // Knee & Shin + Rear Shock Absorber (3 draw calls x 2 = 6)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('graphiteCeramic', new THREE.CylinderGeometry(0.027, 0.027, 0.058, lod.radialSegments), {
        pos: [0, 0, 0],
        rot: [0, 0, Math.PI * 0.5],
      });
      b.add('graphiteCeramic', new THREE.CylinderGeometry(0.030, 0.026, 0.125, lod.radialSegments), {
        pos: [0, -0.074, 0.004],
      });
      b.add('graphiteCeramic', new THREE.CylinderGeometry(0.011, 0.011, 0.056, 8), {
        pos: [0, -0.042, -0.034],
        rot: [0.14, 0, 0],
      });

      b.add(
        'pearlAluminum',
        createBeveledPanel(0.048, 0.046, 0.026, 0.014, 0.005, 0.005, lod),
        { pos: [0, 0.004, 0.032], rot: [-0.15, 0, 0] }
      );
      b.add(
        'pearlAluminum',
        createBeveledPanel(0.062, 0.106, 0.036, 0.018, 0.006, 0.006, lod),
        { pos: [0, -0.074, 0.026], rot: [-0.08, 0, 0] }
      );
      b.add('pearlAluminum', new THREE.CylinderGeometry(0.0055, 0.0055, 0.064, 8), {
        pos: [0, -0.095, -0.042],
        rot: [0.14, 0, 0],
      });

      b.add('anodizedViolet', new THREE.CylinderGeometry(0.015, 0.015, 0.064, lod.radialSegments), {
        pos: [0, 0, 0],
        rot: [0, 0, Math.PI * 0.5],
      });
      if (lod.springCoils) {
        const pts = [];
        const turns = 5;
        const steps = 28;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const ang = t * turns * Math.PI * 2;
          const r = 0.0135;
          pts.push(new THREE.Vector3(Math.cos(ang) * r, -0.026 - t * 0.064, -0.032 - t * 0.010 + Math.sin(ang) * r));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        b.add('anodizedViolet', new THREE.TubeGeometry(curve, lod.tubeSegments * 2, 0.0022, lod.tubeRadial, false));
      } else {
        b.add('anodizedViolet', new THREE.CylinderGeometry(0.0135, 0.0135, 0.054, 7), {
          pos: [0, -0.058, -0.036],
          rot: [0.14, 0, 0],
        });
      }

      b.buildInto(knee, `${prefix}_Shin`);
    }

    // Ankle Suspension & Wide Rounded Foot (3 draw calls x 2 = 6; sole strictly at world y = 0.000)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('graphiteCeramic', new THREE.CylinderGeometry(0.020, 0.020, 0.058, lod.radialSegments), {
        pos: [0, 0.010, 0],
        rot: [0, 0, Math.PI * 0.5],
      });
      b.add(
        'graphiteCeramic',
        createBeveledPanel(0.098, 0.026, 0.166, 0.038, 0.008, 0.008, lod),
        { pos: [0, -0.002, 0.026] }
      );
      b.add(
        'pearlAluminum',
        createBeveledPanel(0.086, 0.022, 0.088, 0.034, 0.007, 0.007, lod),
        { pos: [0, 0.006, 0.062], rot: [0.08, 0, 0] }
      );
      b.add(
        'pearlAluminum',
        createBeveledPanel(0.074, 0.022, 0.044, 0.016, 0.005, 0.005, lod),
        { pos: [0, 0.004, -0.036] }
      );
      b.add(
        'softRubber',
        createBeveledPanel(0.104, 0.012, 0.172, 0.040, 0.003, 0.003, lod),
        { pos: [0, -0.014, 0.026] }
      );
      b.buildInto(ankle, `${prefix}_Foot`);
    }
  }

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    face,
    eyeLeft,
    eyeRight,
    earLeft,
    earRight,
    antenna,
    fpvAnchor,
    armL: { shoulder: shoulderLeft, elbow: elbowLeft, wrist: wristLeft, fingers: leftFingers },
    armR: { shoulder: shoulderRight, elbow: elbowRight, wrist: wristRight, fingers: rightFingers },
    legL: { hip: hipLeft, knee: kneeLeft, ankle: ankleLeft },
    legR: { hip: hipRight, knee: kneeRight, ankle: ankleRight },
    joints: {
      root,
      pelvis,
      torso,
      neck,
      head,
      face,
      eyeLeft,
      eyeRight,
      earLeft,
      earRight,
      antenna,
      fpvAnchor,
      shoulderLeft,
      elbowLeft,
      wristLeft,
      shoulderRight,
      elbowRight,
      wristRight,
      hipLeft,
      kneeLeft,
      ankleLeft,
      hipRight,
      kneeRight,
      ankleRight,
    },
    geometries: createdGeometries,
  };
}
