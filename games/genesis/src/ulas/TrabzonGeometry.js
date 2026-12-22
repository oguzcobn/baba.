import * as THREE from 'three';

export const LOD_PRESETS = Object.freeze({
  high: {
    curveSegments: 10,
    bevelSegments: 2,
    radialSegments: 16,
    latheSegments: 18,
    microDetails: true,
    simplePanels: false,
  },
  medium: {
    curveSegments: 6,
    bevelSegments: 1,
    radialSegments: 11,
    latheSegments: 12,
    microDetails: true,
    simplePanels: false,
  },
  low: {
    curveSegments: 4,
    bevelSegments: 1,
    radialSegments: 7,
    latheSegments: 8,
    microDetails: false,
    simplePanels: true,
  },
});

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

  let o3 = 0;
  let o2 = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    const g = nonIndexed[i];
    positions.set(g.attributes.position.array, o3);
    normals.set(g.attributes.normal.array, o3);
    uvs.set(g.attributes.uv.array, o2);
    o3 += g.attributes.position.array.length;
    o2 += g.attributes.uv.array.length;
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
    if (!this.buckets.has(matKey)) this.buckets.set(matKey, []);
    this.buckets.get(matKey).push(geometry);
  }

  buildInto(parentGroup, namePrefix) {
    for (const [matKey, list] of this.buckets.entries()) {
      const merged = mergeGeometries(list);
      for (const g of list) g.dispose();
      if (!merged) continue;
      this.createdGeometries.push(merged);
      const mesh = new THREE.Mesh(merged, this.materials[matKey]);
      mesh.name = `${namePrefix}_${matKey}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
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

function createSculptedLathe(points2D, lod, scaleX = 1, scaleZ = 1) {
  const vecs = points2D.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  const geo = new THREE.LatheGeometry(vecs, lod.latheSegments);
  if (scaleX !== 1 || scaleZ !== 1) geo.scale(scaleX, 1, scaleZ);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedFaceOverlay(width, height, radiusZ, segX, segY) {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const z = Math.sqrt(Math.max(0.05, 1 - nx * nx * 0.48 - ny * ny * 0.36)) * radiusZ;
    pos.setZ(i, z + Math.max(0, -ny) * 0.017);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Ulaş Birinci (Trabzonlu 3D Character) on the exact PROJECT GENESIS
 * joint hierarchy & meter-scale offsets so it drops directly into PROJECT GENESIS.
 */
export function buildTrabzonRig(materials, lodName = 'high') {
  const lod = LOD_PRESETS[lodName] || LOD_PRESETS.high;
  const createdGeometries = [];

  // 1. EXACT PROJECT GENESIS JOINT HIERARCHY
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
  face.position.set(0, -0.008, 0.022);
  head.add(face);

  const eyeLeft = new THREE.Group();
  eyeLeft.name = 'eyeLeft';
  eyeLeft.position.set(-0.036, 0.008, 0.102);
  head.add(eyeLeft);

  const eyeRight = new THREE.Group();
  eyeRight.name = 'eyeRight';
  eyeRight.position.set(0.036, 0.008, 0.102);
  head.add(eyeRight);

  const earLeft = new THREE.Group();
  earLeft.name = 'earLeft';
  earLeft.position.set(-0.102, -0.004, -0.004);
  head.add(earLeft);

  const earRight = new THREE.Group();
  earRight.name = 'earRight';
  earRight.position.set(0.102, -0.004, -0.004);
  head.add(earRight);

  // Beanie pom / crown anchor (keeps exact `antenna` node name for PROJECT GENESIS compatibility)
  const antenna = new THREE.Group();
  antenna.name = 'antenna';
  antenna.position.set(0, 0.128, -0.012);
  head.add(antenna);

  const fpvAnchor = new THREE.Group();
  fpvAnchor.name = 'fpvAnchor';
  fpvAnchor.position.set(0, 0.026, 0.116);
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
  // 2. HEAD — Sculpted Stylized Human Head, Beard, Wavy Hair & Trabzon Beanie
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);

    // Sculpted cranium & jawline
    const headProfile = [
      [0.044, -0.098],
      [0.076, -0.078],
      [0.095, -0.036],
      [0.102, 0.012],
      [0.100, 0.056],
      [0.084, 0.094],
      [0.046, 0.116],
      [0.001, 0.122],
    ];
    b.add('skin', createSculptedLathe(headProfile, lod, 0.96, 1.03), { pos: [0, 0, 0] });

    // Sculpted nose bridge & tip
    b.add('skin', new THREE.ConeGeometry(0.014, 0.034, Math.max(6, lod.radialSegments - 6)), {
      pos: [0, -0.008, 0.106],
      rot: [Math.PI * 0.42, 0, 0],
    });

    // Wavy dark-brown hair peeking out under beanie + sideburns + full trimmed beard
    b.add('hairBeard', new THREE.SphereGeometry(0.104, lod.radialSegments, Math.max(8, Math.floor(lod.radialSegments * 0.7)), 0, Math.PI * 2, 0, Math.PI * 0.56), {
      pos: [0, 0.018, -0.008],
      scale: [0.99, 0.98, 1.04],
    });
    // Styled wavy hair lock on forehead
    b.add('hairBeard', new THREE.CapsuleGeometry(0.018, 0.048, 4, Math.max(6, lod.radialSegments - 6)), {
      pos: [-0.034, 0.058, 0.082],
      rot: [0.22, 0.28, 1.18],
    });
    b.add('hairBeard', new THREE.CapsuleGeometry(0.015, 0.038, 4, Math.max(6, lod.radialSegments - 6)), {
      pos: [0.026, 0.062, 0.084],
      rot: [0.18, -0.22, -1.25],
    });
    // Full trimmed Karadeniz beard wrapping jawline & chin
    const beardProfile = [
      [0.046, -0.104],
      [0.082, -0.082],
      [0.099, -0.044],
      [0.096, -0.020],
    ];
    b.add('hairBeard', createSculptedLathe(beardProfile, lod, 0.98, 1.05), { pos: [0, 0, 0.003] });

    // Knitted Maritime Fisherman Beanie (*Bere*) with Bordo-Mavi Accent Stripe
    const beanieDome = [
      [0.106, 0.032],
      [0.108, 0.068],
      [0.096, 0.104],
      [0.062, 0.126],
      [0.001, 0.132],
    ];
    b.add('jacketNavy', createSculptedLathe(beanieDome, lod, 1.0, 1.06), { pos: [0, 0.004, -0.008], rot: [-0.14, 0, 0] });
    // Folded ribbed cuff
    b.add('jacketNavy', new THREE.TorusGeometry(0.102, 0.018, 8, lod.radialSegments), {
      pos: [0, 0.046, -0.006],
      rot: [Math.PI * 0.5 - 0.14, 0, 0],
      scale: [0.99, 1.05, 1.0],
    });
    // Subtle Bordo & Karadeniz Mavi woven stripe rings on beanie
    b.add('bordoAccent', new THREE.TorusGeometry(0.104, 0.0075, 6, lod.radialSegments), {
      pos: [0, 0.066, -0.010],
      rot: [Math.PI * 0.5 - 0.14, 0, 0],
      scale: [0.99, 1.05, 1.0],
    });
    b.add('maviAccent', new THREE.TorusGeometry(0.101, 0.0065, 6, lod.radialSegments), {
      pos: [0, 0.079, -0.012],
      rot: [Math.PI * 0.5 - 0.14, 0, 0],
      scale: [0.99, 1.05, 1.0],
    });

    b.buildInto(head, 'Head');

    // Procedural real-time stylized face canvas overlay (eyes, brows, mouth, blush)
    const faceGeo = createCurvedFaceOverlay(0.148, 0.118, 0.085, lod.curveSegments, Math.max(4, Math.floor(lod.curveSegments * 0.7)));
    createdGeometries.push(faceGeo);
    const faceMesh = new THREE.Mesh(faceGeo, materials.faceDisplay);
    faceMesh.name = 'Head_FaceOverlay';
    faceMesh.renderOrder = 2;
    face.add(faceMesh);
  }

  // =========================================================================
  // 3. EARS (earLeft, earRight) & BEANIE TOP POM (antenna)
  // =========================================================================
  for (const [side, group] of [[-1, earLeft], [1, earRight]]) {
    const b = new PartBatcher(materials, createdGeometries);
    b.add('skin', new THREE.SphereGeometry(0.017, Math.max(6, lod.radialSegments - 6), 8), {
      pos: [0, 0, 0],
      scale: [0.55, 1.25, 0.85],
    });
    b.buildInto(group, side < 0 ? 'EarLeft' : 'EarRight');
  }

  // Beanie pom-pom / knit button on `antenna` anchor (keeps total height ~0.98m)
  {
    const b = new PartBatcher(materials, createdGeometries);
    b.add('bordoAccent', new THREE.SphereGeometry(0.018, Math.max(8, lod.radialSegments - 4), 8), {
      pos: [0, 0.016, 0],
    });
    b.buildInto(antenna, 'BeaniePom');
  }

  // =========================================================================
  // 4. NECK & KARADENİZ KEŞAN SCARF COLLAR
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);
    b.add('skin', new THREE.CylinderGeometry(0.036, 0.042, 0.072, lod.radialSegments), { pos: [0, 0.036, 0] });
    // Chunky folded keşan scarf collar wrapped around neck
    b.add('kesanScarf', new THREE.TorusGeometry(0.058, 0.022, 8, lod.radialSegments), {
      pos: [0, 0.012, 0.002],
      rot: [Math.PI * 0.5 + 0.08, 0, 0],
      scale: [1.08, 0.96, 1.0],
    });
    b.buildInto(neck, 'Neck');
  }

  // =========================================================================
  // 5. TORSO — Navy Maritime Rain Jacket, Fisherman Sweater, Keşan Tails & Pack
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);

    // Sculpted maritime rain jacket torso
    const jacketProfile = [
      [0.096, 0.008],
      [0.104, 0.055],
      [0.112, 0.125],
      [0.122, 0.195],
      [0.114, 0.242],
      [0.076, 0.268],
    ];
    b.add('jacketNavy', createSculptedLathe(jacketProfile, lod, 1.14, 0.86), { pos: [0, 0, 0] });

    // Raised storm collar & front zipper placket
    b.add('jacketNavy', new THREE.CylinderGeometry(0.074, 0.084, 0.044, lod.radialSegments, 1, true), {
      pos: [0, 0.264, -0.004],
    });
    b.add('jacketNavy', createBeveledPanel(0.034, 0.228, 0.018, 0.008, 0.003, 0.003, lod), {
      pos: [0, 0.132, 0.096],
    });
    // Twin chest flap pockets
    for (const sx of [-0.062, 0.062]) {
      b.add('jacketNavy', createBeveledPanel(0.054, 0.058, 0.016, 0.008, 0.003, 0.003, lod), {
        pos: [sx, 0.168, 0.092],
        rot: [-0.06, sx > 0 ? 0.18 : -0.18, 0],
      });
    }

    // Cream fisherman ribbed sweater visible at collar V and lower hem
    b.add('sweaterCream', new THREE.CylinderGeometry(0.062, 0.072, 0.036, lod.radialSegments), {
      pos: [0, 0.246, 0.012],
    });
    b.add('sweaterCream', new THREE.CylinderGeometry(0.098, 0.094, 0.024, lod.radialSegments), {
      pos: [0, 0.006, 0],
      scale: [1.14, 1, 0.86],
    });

    // Draped Karadeniz Keşan scarf front tails
    b.add('kesanScarf', scarfPanel(0.044, 0.128, 0.014, 0.008, 0.003, 0.003, lod), {
      pos: [-0.036, 0.188, 0.104],
      rot: [-0.10, -0.12, 0.08],
    });
    b.add('kesanScarf', scarfPanel(0.040, 0.104, 0.014, 0.008, 0.003, 0.003, lod), {
      pos: [0.028, 0.196, 0.106],
      rot: [-0.12, 0.10, -0.10],
    });

    // Brass snap buttons & maritime zipper pull
    for (let i = 0; i < 4; i++) {
      b.add('brassMetal', new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8), {
        pos: [0, 0.056 + i * 0.048, 0.106],
        rot: [Math.PI * 0.5, 0, 0],
      });
    }

    // Maritime Field Rescue Backpack + Rescue Beacon LED
    b.add('backpack', createBeveledPanel(0.156, 0.178, 0.076, 0.028, 0.010, 0.010, lod), {
      pos: [0, 0.152, -0.114],
      rot: [0.06, 0, 0],
    });
    b.add('brassMetal', new THREE.TorusGeometry(0.012, 0.003, 6, 10), {
      pos: [0.046, 0.214, -0.152],
    });
    b.add('beaconLed', new THREE.CylinderGeometry(0.010, 0.010, 0.008, 10), {
      pos: [0, 0.218, -0.154],
      rot: [Math.PI * 0.5, 0, 0],
    });

    b.buildInto(torso, 'Torso');
  }

  // =========================================================================
  // 6. PELVIS — Work Trousers Waistband & Brass Belt Buckle
  // =========================================================================
  {
    const b = new PartBatcher(materials, createdGeometries);
    b.add('trousers', createBeveledPanel(0.186, 0.088, 0.138, 0.036, 0.010, 0.010, lod), { pos: [0, -0.008, 0] });
    b.add('brassMetal', createBeveledPanel(0.032, 0.022, 0.012, 0.004, 0.002, 0.002, lod), { pos: [0, 0.026, 0.072] });
    b.buildInto(pelvis, 'Pelvis');
  }

  // =========================================================================
  // 7. ARMS — Rain Jacket Sleeves, Sweater Cuffs, Brass Watch & Hands
  // =========================================================================
  const leftFingers = [];
  const rightFingers = [];

  for (const cfg of [
    { side: -1, prefix: 'ArmL', shoulder: shoulderLeft, elbow: elbowLeft, wrist: wristLeft, fingerList: leftFingers },
    { side: 1, prefix: 'ArmR', shoulder: shoulderRight, elbow: elbowRight, wrist: wristRight, fingerList: rightFingers },
  ]) {
    const { side, prefix, shoulder, elbow, wrist, fingerList } = cfg;

    // Upper sleeve
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('jacketNavy', new THREE.SphereGeometry(0.038, lod.radialSegments, Math.max(6, Math.floor(lod.radialSegments * 0.7))), { pos: [0, 0, 0] });
      b.add('jacketNavy', new THREE.CylinderGeometry(0.037, 0.033, 0.152, lod.radialSegments), { pos: [0, -0.076, 0] });
      // Subtle Karadeniz blue maritime band on upper sleeve
      b.add('maviAccent', new THREE.CylinderGeometry(0.0375, 0.0365, 0.018, lod.radialSegments), { pos: [0, -0.054, 0] });
      b.buildInto(shoulder, `${prefix}_Upper`);
    }

    // Forearm sleeve + sweater cuff (+ brass watch on left wrist)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('jacketNavy', new THREE.SphereGeometry(0.032, lod.radialSegments, Math.max(6, Math.floor(lod.radialSegments * 0.7))), { pos: [0, 0, 0] });
      b.add('jacketNavy', new THREE.CylinderGeometry(0.032, 0.027, 0.132, lod.radialSegments), { pos: [0, -0.066, 0] });
      b.add('sweaterCream', new THREE.CylinderGeometry(0.028, 0.025, 0.024, lod.radialSegments), { pos: [0, -0.136, 0] });
      if (side < 0) {
        // Grandfather's mechanical brass watch on left wrist
        b.add('brassMetal', new THREE.TorusGeometry(0.026, 0.0045, 6, lod.radialSegments), {
          pos: [0, -0.144, 0],
          rot: [Math.PI * 0.5, 0, 0],
        });
      }
      b.buildInto(elbow, `${prefix}_Forearm`);
    }

    // Hand (warm skin palm + 3 articulated fingers + 1 thumb)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('skin', createBeveledPanel(0.026, 0.048, 0.048, 0.011, 0.004, 0.004, lod), { pos: [0, -0.030, 0.002] });
      b.buildInto(wrist, `${prefix}_Palm`);

      const fingerSpecs = [
        { name: 'index', z: 0.015, len: 0.030 },
        { name: 'middle', z: 0.000, len: 0.033 },
        { name: 'ring', z: -0.015, len: 0.028 },
      ];
      for (const fs of fingerSpecs) {
        const fGroup = new THREE.Group();
        fGroup.name = `${prefix}_Finger_${fs.name}`;
        fGroup.position.set(0, -0.052, fs.z);
        wrist.add(fGroup);

        const fb = new PartBatcher(materials, createdGeometries);
        fb.add('skin', new THREE.CapsuleGeometry(0.0052, fs.len * 0.72, 4, 6), { pos: [0, -fs.len * 0.48, 0] });
        fb.buildInto(fGroup, `${prefix}_${fs.name}`);
        fingerList.push(fGroup);
      }

      const thumbGroup = new THREE.Group();
      thumbGroup.name = `${prefix}_Thumb`;
      thumbGroup.position.set(side * -0.010, -0.032, 0.023);
      thumbGroup.rotation.set(0.45, 0, side * -0.35);
      wrist.add(thumbGroup);

      const tb = new PartBatcher(materials, createdGeometries);
      tb.add('skin', new THREE.CapsuleGeometry(0.0058, 0.020, 4, 6), { pos: [0, -0.014, 0] });
      tb.buildInto(thumbGroup, `${prefix}_Thumb`);
      fingerList.push(thumbGroup);
    }
  }

  // =========================================================================
  // 8. LEGS — Charcoal Work Trousers & Waterproof Maritime Deck Boots
  // =========================================================================
  for (const cfg of [
    { side: -1, prefix: 'LegL', hip: hipLeft, knee: kneeLeft, ankle: ankleLeft },
    { side: 1, prefix: 'LegR', hip: hipRight, knee: kneeRight, ankle: ankleRight },
  ]) {
    const { prefix, hip, knee, ankle } = cfg;

    // Thigh
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('trousers', new THREE.SphereGeometry(0.044, lod.radialSegments, Math.max(6, Math.floor(lod.radialSegments * 0.7))), { pos: [0, 0, 0] });
      b.add('trousers', new THREE.CylinderGeometry(0.046, 0.039, 0.156, lod.radialSegments), { pos: [0, -0.078, 0] });
      b.buildInto(hip, `${prefix}_Thigh`);
    }

    // Knee & Shin + Boot Shaft
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('trousers', new THREE.SphereGeometry(0.038, lod.radialSegments, Math.max(6, Math.floor(lod.radialSegments * 0.7))), { pos: [0, 0, 0] });
      b.add('trousers', new THREE.CylinderGeometry(0.038, 0.034, 0.095, lod.radialSegments), { pos: [0, -0.048, 0] });
      // Deck boot upper cuff
      b.add('boots', new THREE.CylinderGeometry(0.037, 0.034, 0.062, lod.radialSegments), { pos: [0, -0.114, 0] });
      b.buildInto(knee, `${prefix}_Shin`);
    }

    // Waterproof Maritime Deck Boot (sole strictly grounded at world y = 0.000)
    {
      const b = new PartBatcher(materials, createdGeometries);
      b.add('boots', createBeveledPanel(0.096, 0.028, 0.164, 0.038, 0.008, 0.008, lod), { pos: [0, 0.000, 0.026] });
      b.add('bootSole', createBeveledPanel(0.102, 0.012, 0.170, 0.040, 0.003, 0.003, lod), { pos: [0, -0.014, 0.026] });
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

function scarfPanel(...args) {
  const panel = createBeveledPanel(...args);
  panel.computeBoundingBox();
  const {min, max} = panel.boundingBox;
  const {position, uv} = panel.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i)-min.x)/(max.x-min.x), (position.getY(i)-min.y)/(max.y-min.y));
  }
  return panel;
}
