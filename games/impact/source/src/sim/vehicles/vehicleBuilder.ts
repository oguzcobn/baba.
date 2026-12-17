import * as THREE from 'three';
import { ComponentId, VehicleSpec } from '../types';
import { ProceduralTexturePack } from '../rendering/proceduralTextures';
import { SoftBodyDeformer } from '../physics/softBodyDeformer';

import {
  buildEngineBayAndUnderbody,
  buildExteriorSealsAndAnimatedCabin,
  buildWishboneSuspension,
} from './automotiveDetailBuilder';

export interface DetachablePartRig {
  componentId: ComponentId;
  group: THREE.Group;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
  hingeAxis?: 'x' | 'y';
  hingeMaxAngle?: number;
  currentHingeAngle: number;
  hingeAngVel: number;
  hingeLatched: boolean;
  hingeRestTarget: number;
  massKg: number;
  halfExtents: THREE.Vector3;
  detached: boolean;
}

export interface WheelVisualRig {
  id: 'FL' | 'FR' | 'RL' | 'RR';
  root: THREE.Group; // moves with suspension compression + steer + camber/toe
  spinGroup: THREE.Group; // rotates with wheel angular spin (tire + rim + brake disc)
  caliperMesh: THREE.Mesh; // stays upright with steering knuckle
  strutMesh: THREE.Mesh; // scales visually with suspension compression
  tireMesh: THREE.Mesh;
  upperArmMesh: THREE.Group;
  lowerArmMesh: THREE.Group;
  brokenDroopRad: number;
  detached: boolean;
}

export interface BuiltVehicleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  disposables: { dispose: () => void }[];
  paintMaterial: THREE.MeshPhysicalMaterial;
  glassMaterial: THREE.MeshPhysicalMaterial;
  windshieldMaterial: THREE.MeshPhysicalMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  leftIndicatorMat: THREE.MeshStandardMaterial;
  rightIndicatorMat: THREE.MeshStandardMaterial;
  headlightSpotL: THREE.SpotLight;
  headlightSpotR: THREE.SpotLight;
  steeringWheelGroup: THREE.Group;
  engineVibGroup: THREE.Group;
  wiperGroups: THREE.Group[];
  speedoNeedle: THREE.Object3D;
  tachNeedle: THREE.Object3D;
  seatbeltMesh: THREE.Mesh;
  dummyTorsoGroup: THREE.Group;
  airbagDriverMesh: THREE.Mesh;
  airbagPassengerMesh: THREE.Mesh;
  dummyHeadGroup: THREE.Group;
  contactShadowMesh: THREE.Mesh;
  lodGroup: THREE.LOD;
  wheels: WheelVisualRig[];
  detachables: Map<ComponentId, DetachablePartRig>;
  windshieldMesh: THREE.Mesh;
  sideGlassMeshes: THREE.Mesh[];
  updateLod: (camera: THREE.Camera) => void;
  setPaintColor: (hex: string, metalness: number, roughness: number) => void;
  setStressVisualization: (enabled: boolean) => void;
  dispose: () => void;
}

/**
 * Compute smooth, seam-welded vertex normals across split BoxGeometry faces by
 * quantizing coincident vertex positions into weld groups and accumulating
 * area-weighted triangle cross-product normals. Eliminates 90° shading cracks
 * along superellipse panel bevels on both static and soft-body-bound meshes.
 */
function computeWeldedSmoothNormals(geo: THREE.BufferGeometry): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const count = pos.count;
  const groupIds = new Uint32Array(count);
  const keyMap = new Map<string, number>();
  let groupCount = 0;

  for (let i = 0; i < count; i++) {
    const qx = Math.round(pos.getX(i) * 2500);
    const qy = Math.round(pos.getY(i) * 2500);
    const qz = Math.round(pos.getZ(i) * 2500);
    const key = `${qx},${qy},${qz}`;
    let gid = keyMap.get(key);
    if (gid === undefined) {
      gid = groupCount++;
      keyMap.set(key, gid);
    }
    groupIds[i] = gid;
  }

  const accum = new Float32Array(groupCount * 3);
  const index = geo.index;
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(count / 3);

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

    const ax = pos.getX(i0);
    const ay = pos.getY(i0);
    const az = pos.getZ(i0);
    const abx = pos.getX(i1) - ax;
    const aby = pos.getY(i1) - ay;
    const abz = pos.getZ(i1) - az;
    const acx = pos.getX(i2) - ax;
    const acy = pos.getY(i2) - ay;
    const acz = pos.getZ(i2) - az;

    // Area-weighted face normal (magnitude = 2 * triangle area)
    const fx = aby * acz - abz * acy;
    const fy = abz * acx - abx * acz;
    const fz = abx * acy - aby * acx;

    const g0 = groupIds[i0] * 3;
    accum[g0] += fx;
    accum[g0 + 1] += fy;
    accum[g0 + 2] += fz;

    const g1 = groupIds[i1] * 3;
    accum[g1] += fx;
    accum[g1 + 1] += fy;
    accum[g1 + 2] += fz;

    const g2 = groupIds[i2] * 3;
    accum[g2] += fx;
    accum[g2 + 1] += fy;
    accum[g2 + 2] += fz;
  }

  for (let g = 0; g < groupCount; g++) {
    const o = g * 3;
    const len = Math.hypot(accum[o], accum[o + 1], accum[o + 2]);
    if (len > 1e-10) {
      const inv = 1 / len;
      accum[o] *= inv;
      accum[o + 1] *= inv;
      accum[o + 2] *= inv;
    } else {
      accum[o] = 0;
      accum[o + 1] = 1;
      accum[o + 2] = 0;
    }
  }

  let normAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (!normAttr || normAttr.count !== count) {
    normAttr = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geo.setAttribute('normal', normAttr);
  }
  for (let i = 0; i < count; i++) {
    const o = groupIds[i] * 3;
    normAttr.setXYZ(i, accum[o], accum[o + 1], accum[o + 2]);
  }
  normAttr.needsUpdate = true;
}

/**
 * Sculpt a smooth, subdivided automotive body panel where shoulders, edges, and beltlines
 * curve continuously like stamped sheet metal (superellipse edge beveling + tumblehome crown)
 * with welded vertex normals so studio lighting produces seamless S-curve reflections.
 */
function createSculptedPanelGeometry(
  w: number,
  h: number,
  l: number,
  segsX: number,
  segsY: number,
  segsZ: number,
  profileFn?: (nx: number, ny: number, nz: number, v: THREE.Vector3) => void
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, l, segsX, segsY, segsZ);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = w > 0.001 ? THREE.MathUtils.clamp(v.x / (w * 0.5), -1, 1) : 0; // -1..1
    const ny = h > 0.001 ? THREE.MathUtils.clamp(v.y / (h * 0.5), -1, 1) : 0; // -1..1
    const nz = l > 0.001 ? THREE.MathUtils.clamp(v.z / (l * 0.5), -1, 1) : 0; // -1..1

    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);

    // Smooth superellipse corner beveling across all 3 axes (eliminates harsh cube ridges)
    const xyBevel = Math.pow(ax, 3.2) * Math.pow(ay, 3.2);
    const xzBevel = Math.pow(ax, 3.6) * Math.pow(az, 3.6);
    const yzBevel = Math.pow(ay, 3.4) * Math.pow(az, 3.4);

    v.x *= 1 - 0.085 * xyBevel - 0.055 * xzBevel;
    v.y *= 1 - 0.065 * xyBevel - 0.05 * yzBevel;
    v.z *= 1 - 0.05 * xzBevel - 0.045 * yzBevel;

    // Smoothly graded automotive crown dome on upper surfaces (no mid-panel slope break)
    const topWeight = Math.max(0, ny);
    if (topWeight > 0) {
      const crown = (1 - nx * nx * 0.85) * (1 - nz * nz * 0.45);
      v.y += crown * Math.min(h * 0.14, 0.042) * topWeight;
    }

    if (profileFn) {
      profileFn(nx, ny, nz, v);
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }
  computeWeldedSmoothNormals(geo);
  return geo;
}

/**
 * Create a realistic curved automotive tire cross-section via LatheGeometry
 * with rounded tread shoulders, gently bulging sidewalls, and a crisp rim bead lip.
 */
function createRoundedTireGeometry(
  outerRadius: number,
  width: number,
  radialSegments = 32
): THREE.BufferGeometry {
  const halfW = width * 0.5;
  const innerR = outerRadius * 0.65;
  const shoulderR = outerRadius * 0.965;
  const midSideR = outerRadius * 0.81;
  const bulgeW = halfW * 1.045;

  // Profile in X-Y plane (X = radius from axle, Y = axial offset along wheel width)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -halfW * 0.9),
    new THREE.Vector2(innerR + (outerRadius - innerR) * 0.16, -halfW * 0.98),
    new THREE.Vector2(midSideR, -bulgeW),
    new THREE.Vector2(shoulderR, -halfW * 0.94),
    new THREE.Vector2(outerRadius, -halfW * 0.78),
    new THREE.Vector2(outerRadius + 0.004, 0),
    new THREE.Vector2(outerRadius, halfW * 0.78),
    new THREE.Vector2(shoulderR, halfW * 0.94),
    new THREE.Vector2(midSideR, bulgeW),
    new THREE.Vector2(innerR + (outerRadius - innerR) * 0.16, halfW * 0.98),
    new THREE.Vector2(innerR, halfW * 0.9),
  ];

  const geo = new THREE.LatheGeometry(pts, radialSegments);
  // Rotate so axle aligns with local X axis (matching Three.js CylinderGeometry wheel convention)
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a subdivided bilinear 3D quad directly from 4 exact corner points
 * (bl = bottom-left, br = bottom-right, tr = top-right, tl = top-left)
 * so windshields, rear windows, and raked side windows seal flush against pillars.
 */
function createSubdividedQuadGeometry(
  bl: THREE.Vector3,
  br: THREE.Vector3,
  tr: THREE.Vector3,
  tl: THREE.Vector3,
  segsU: number,
  segsV: number,
  bulgeOut = 0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Approximate face outward normal for subtle automotive glass curvature
  const e1 = new THREE.Vector3().subVectors(br, bl);
  const e2 = new THREE.Vector3().subVectors(tl, bl);
  const faceN = new THREE.Vector3().crossVectors(e1, e2).normalize();

  const bot = new THREE.Vector3();
  const top = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      bot.lerpVectors(bl, br, u);
      top.lerpVectors(tl, tr, u);
      pt.lerpVectors(bot, top, v);
      if (bulgeOut !== 0) {
        const crown = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
        pt.addScaledVector(faceN, crown * bulgeOut);
      }
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a structural beam/pillar connecting two exact 3D points seamlessly.
 */
function createStrutBetween(
  pStart: THREE.Vector3,
  pEnd: THREE.Vector3,
  widthX: number,
  widthZ: number,
  mat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(pEnd, pStart);
  const len = Math.max(0.05, dir.length());
  const geo = trackGeo(new THREE.BoxGeometry(widthX, len + 0.008, widthZ, 1, 4, 1));
  // Bake orientation into geometry so SoftBodyDeformer applies displacements in exact vehicle-local axes
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  geo.applyQuaternion(q);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pStart).addScaledVector(dir, 0.5);
  return mesh;
}

export function buildPhotorealisticVehicle(
  spec: VehicleSpec,
  textures: ProceduralTexturePack,
  deformer: SoftBodyDeformer,
  isSoftwareGl: boolean
): BuiltVehicleRig {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const d = spec.dimensions;
  const halfL = d.length * 0.5;
  const halfW = d.width * 0.5;
  // Local Y origin of vehicle rigid body sits at groundClearance + 0.38 above road
  const chassisRefY = d.groundClearance + 0.38;
  const yFloor = d.groundClearance - chassisRefY; // -0.38
  const yHood = d.hoodHeight - chassisRefY;
  const yBelt = d.beltlineHeight - chassisRefY;
  const yRoof = d.roofHeight - chassisRefY;

  const frontWheelZ = halfL - d.frontOverhang;
  const rearWheelZ = frontWheelZ - d.wheelbase;

  const defaultSwatch = spec.paintPalette[0];

  // --- Calibrated Automotive PBR Materials + Real-Time Paint Abrasion & Bare Steel Damage Shader ---
  const paintMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.defaultColor),
      metalness: defaultSwatch?.metalness ?? 0.68,
      roughness: Math.max(0.18, defaultSwatch?.roughness ?? 0.2),
      roughnessMap: textures.metallicFlakeRoughness,
      clearcoat: 0.98,
      clearcoatRoughness: 0.065,
      normalMap: textures.paintMicroNormal,
      normalScale: new THREE.Vector2(0.035, 0.035),
      envMapIntensity: 1.22,
    })
  );

  // Inject GPU per-vertex damage abrasion (scuffed clearcoat -> grey primer -> raw brushed steel + crumpled normal)
  paintMaterial.customProgramCacheKey = () => 'automotive-paint-damage-v1';
  paintMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uDamageMask = { value: textures.paintDamageMask };
    shader.uniforms.uDamageNormal = { value: textures.paintDamageNormal };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aDamage;
varying float vDamage;
varying vec3 vDmgPos;
varying vec3 vDmgNorm;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vDamage = aDamage;
vDmgPos = position;
vDmgNorm = normalize( normal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uDamageMask;
uniform sampler2D uDamageNormal;
varying float vDamage;
varying vec3 vDmgPos;
varying vec3 vDmgNorm;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float dmgAmt = saturate( vDamage );
vec3 absDmgN = abs( vDmgNorm );
vec2 dmgUv = absDmgN.y > 0.62 ? vDmgPos.xz * 1.12 : ( absDmgN.x > 0.55 ? vDmgPos.zy * 1.12 : vDmgPos.xy * 1.12 );
vec3 dmgTex = texture2D( uDamageMask, dmgUv ).rgb;
float dmgScuff = smoothstep( 0.05, 0.34, dmgAmt * ( 0.72 + dmgTex.r * 0.56 ) );
float dmgPrimer = smoothstep( 0.20, 0.52, dmgAmt * ( 0.64 + dmgTex.r * 0.68 ) );
float dmgSteel = smoothstep( 0.38, 0.78, dmgAmt * ( 0.58 + dmgTex.r * 0.80 ) );
float dmgCrease = dmgTex.g * smoothstep( 0.14, 0.65, dmgAmt );
vec3 primerCol = vec3( 0.33, 0.35, 0.38 );
vec3 steelCol = vec3( 0.45, 0.48, 0.52 ) * ( 0.76 + dmgTex.b * 0.46 );
diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.86 + vec3( 0.055 ), dmgScuff * 0.36 );
diffuseColor.rgb = mix( diffuseColor.rgb, primerCol, dmgPrimer * 0.84 );
diffuseColor.rgb = mix( diffuseColor.rgb, steelCol, dmgSteel * 0.94 );
diffuseColor.rgb *= ( 1.0 - dmgCrease * 0.40 );`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix( roughnessFactor, 0.68, dmgScuff * 0.75 );
roughnessFactor = mix( roughnessFactor, 0.80, dmgPrimer * 0.72 );
roughnessFactor = mix( roughnessFactor, 0.32 + dmgTex.b * 0.20, dmgSteel * 0.92 );`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
metalnessFactor = mix( metalnessFactor, 0.06, dmgPrimer * 0.78 );
metalnessFactor = mix( metalnessFactor, 0.90, dmgSteel * 0.94 );`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if ( dmgAmt > 0.04 ) {
  vec3 dmgMapN = texture2D( uDamageNormal, dmgUv ).xyz * 2.0 - 1.0;
  float dmgNScale = smoothstep( 0.04, 0.55, dmgAmt ) * 1.18;
  dmgMapN.xy *= dmgNScale;
  #ifdef USE_NORMALMAP_TANGENTSPACE
    normal = normalize( mix( normal, normalize( tbn * dmgMapN ), smoothstep( 0.04, 0.42, dmgAmt ) * 0.88 ) );
  #endif
}`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
  material.clearcoat *= ( 1.0 - max( dmgScuff * 0.88, dmgSteel ) );
  material.clearcoatRoughness = mix( material.clearcoatRoughness, 0.74, dmgScuff * 0.85 );
#endif`
      );
  };

  const trimDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#171a20',
      metalness: 0.14,
      roughness: 0.68,
    })
  );

  const panelGapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#050608',
      metalness: 0.05,
      roughness: 0.95,
    })
  );

  const grilleMeshMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.grilleMeshAlbedo,
      color: '#b8c0cc',
      metalness: 0.42,
      roughness: 0.44,
    })
  );

  const lensCoverMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#eef6ff',
      metalness: 0.04,
      roughness: 0.03,
      transparent: true,
      opacity: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.5,
      depthWrite: false,
    })
  );

  const glossBlackMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0e1116',
      metalness: 0.25,
      roughness: 0.16,
      clearcoat: 0.85,
      envMapIntensity: 0.95,
    })
  );

  const wheelWellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0d0f13',
      metalness: 0.04,
      roughness: 0.95,
      side: THREE.DoubleSide,
    })
  );

  const chassisSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#282d35',
      metalness: 0.72,
      roughness: 0.48,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#cfd6df',
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 0.5,
      envMapIntensity: 1.1,
    })
  );

  const engineAlloyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#848d9a',
      metalness: 0.8,
      roughness: 0.36,
    })
  );

  const radiatorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4c545f',
      metalness: 0.7,
      roughness: 0.52,
    })
  );

  const interiorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e2127',
      metalness: 0.05,
      roughness: 0.88,
    })
  );

  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.id === 'sports' ? '#4a1b1f' : spec.id === 'classic' ? '#5c412d' : '#2a2f38',
      metalness: 0.04,
      roughness: 0.82,
    })
  );

  const windshieldMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#111c28',
      metalness: 0.18,
      roughness: 0.06,
      transparent: true,
      opacity: isSoftwareGl ? 0.56 : 0.52,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const glassMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#101a24',
      metalness: 0.18,
      roughness: 0.06,
      transparent: true,
      opacity: 0.56,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d8e4f4',
      emissive: '#dbeafe',
      emissiveIntensity: 0.15,
      metalness: 0.22,
      roughness: 0.12,
    })
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7f1014',
      emissive: '#ef4444',
      emissiveIntensity: 0.2,
      metalness: 0.22,
      roughness: 0.16,
    })
  );

  const leftIndicatorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b45309',
      emissive: '#f59e0b',
      emissiveIntensity: 0.0,
      roughness: 0.25,
    })
  );

  const rightIndicatorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b45309',
      emissive: '#f59e0b',
      emissiveIntensity: 0.0,
      roughness: 0.25,
    })
  );

  const tireRubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.tireTreadAlbedo,
      normalMap: textures.tireTreadNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: '#202226',
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const isSportStyle =
    spec.id === 'sports' ||
    spec.id === 'hypercar' ||
    spec.id === 'muscle' ||
    spec.id === 'rally';
  const isUtilityStyle =
    spec.id === 'suv' || spec.id === 'pickup' || spec.id === 'armored';

  const rimAlloyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: isSportStyle || spec.id === 'armored' ? '#2c3038' : '#b8c0ca',
      metalness: 0.9,
      roughness: 0.2,
      clearcoat: 0.45,
      envMapIntensity: 1.0,
    })
  );

  const brakeDiscMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brakeRotorAlbedo,
      metalness: 0.85,
      roughness: 0.32,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSportStyle ? '#dc2626' : spec.id === 'sedan' ? '#334155' : '#64748b',
      metalness: 0.45,
      roughness: 0.35,
    })
  );

  const coilSpringMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSportStyle ? '#e11d48' : '#d97706',
      metalness: 0.55,
      roughness: 0.32,
    })
  );

  const detachables = new Map<ComponentId, DetachablePartRig>();
  const registerDetachable = (
    componentId: ComponentId,
    group: THREE.Group,
    massKg: number,
    halfExtents: THREE.Vector3,
    hingeAxis?: 'x' | 'y',
    hingeMaxAngle?: number
  ) => {
    detachables.set(componentId, {
      componentId,
      group,
      restPos: group.position.clone(),
      restRot: group.rotation.clone(),
      hingeAxis,
      hingeMaxAngle,
      currentHingeAngle: 0,
      hingeAngVel: 0,
      hingeLatched: true,
      hingeRestTarget: 0,
      massKg,
      halfExtents,
      detached: false,
    });
  };

  const enableShadows = (obj: THREE.Object3D) => {
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
  };

  // ============================================================================
  // 1. COHESIVE BODY LAYOUT COORDINATES (Zero-Gap Panel & Wheel-Arch Envelope!)
  // ============================================================================
  const lowerBodyH = Math.max(0.46, yBelt - yFloor - 0.02);
  const lowerBodyCenterY = yFloor + 0.04 + lowerBodyH * 0.5;
  const isCabOverFront = Boolean(d.isCabOver || d.isBusBody);

  const cabinCenterZ = d.isBusBody
    ? 0
    : d.isCargoBox
    ? halfL - 1.12
    : d.isPickupBed
    ? halfL - d.hoodLength - d.cabinLength * 0.5
    : halfL - d.hoodLength - d.cabinLength * 0.5 - 0.05;

  const cabinBaseFrontZ = d.isBusBody
    ? halfL - 0.14
    : d.isCargoBox
    ? halfL - 0.2
    : halfL - d.hoodLength - 0.08;

  const cabinBaseRearZ = d.isBusBody
    ? -halfL + 0.14
    : d.isCargoBox
    ? cabinCenterZ - 0.85
    : d.isPickupBed
    ? cabinBaseFrontZ - d.cabinLength
    : spec.id === 'suv' || spec.id === 'hatchback' || spec.id === 'rally' || spec.id === 'armored'
    ? -halfL + 0.18
    : cabinBaseFrontZ - d.cabinLength;

  const doorZoneStartZ = d.isBusBody
    ? halfL - 0.55
    : d.isCargoBox
    ? halfL - 0.35
    : cabinBaseFrontZ - 0.06;

  const doorZoneEndZ = d.isBusBody
    ? halfL - 1.7
    : d.isCargoBox
    ? cabinBaseRearZ + 0.08
    : d.isPickupBed
    ? cabinBaseRearZ + 0.08
    : Math.max(rearWheelZ + d.wheelRadius + 0.08, cabinBaseRearZ + 0.25);

  const totalDoorSpan = Math.max(0.85, doorZoneStartZ - doorZoneEndZ);

  // Unified front fender, door, rear quarter, hood, trunk & fascia envelope (zero seam steps or overlaps!)
  const isVerticalGate =
    spec.id === 'suv' ||
    spec.id === 'hatchback' ||
    spec.id === 'rally' ||
    spec.id === 'armored' ||
    d.isPickupBed ||
    d.isCargoBox ||
    d.isBusBody;

  const noseSweepScale = isCabOverFront ? 0.07 : 0.15;
  const noseTopTaper = isCabOverFront ? 0.012 : 0.036;
  const fasciaHalfW = d.width * 0.4925;
  const sideBodyH = lowerBodyH * 0.97;
  const sideBodyCenterY = lowerBodyCenterY;
  const sidePanelW = Math.max(0.25, d.width * 0.145);

  // Shared outer body side cross-section used identically by front fenders, doors, and rear quarters
  const bodySideProfileX = (ny: number): number => {
    const shoulderBulge = Math.sin(((ny + 1) * 0.5) * Math.PI) * 0.025;
    const upperTuck = ny > 0.25 ? Math.pow((ny - 0.25) / 0.75, 1.7) * 0.031 : 0;
    const lowerTuck = ny < -0.35 ? Math.pow((-ny - 0.35) / 0.65, 1.6) * 0.027 : 0;
    const creaseLine = Math.exp(-Math.pow((ny - 0.32) / 0.12, 2)) * 0.011;
    return shoulderBulge + creaseLine - upperTuck - lowerTuck;
  };

  // Single-source-of-truth hood & decklid half-width taper functions (fenders & quarters track these flush!)
  const hoodBaseHalfW = d.width * 0.42;
  const hoodHalfWAtT = (t: number) => hoodBaseHalfW * (1 - Math.pow(THREE.MathUtils.clamp(t, 0, 1), 1.35) * 0.075);
  const deckTrunkBaseHalfW = d.width * 0.39;
  const trunkHalfWAtT = (t: number) => deckTrunkBaseHalfW * (1 - Math.pow(THREE.MathUtils.clamp(t, 0, 1), 1.45) * 0.055);

  const frontFenderFrontZ = isCabOverFront ? halfL - 0.12 : halfL - 0.1;
  const frontFenderRearZ = doorZoneStartZ;
  const frontFenderLen = isCabOverFront
    ? Math.max(0.22, frontFenderFrontZ - frontFenderRearZ + 0.03)
    : Math.max(0.55, frontFenderFrontZ - frontFenderRearZ + 0.04);
  const frontFenderCenterZ = (frontFenderFrontZ + frontFenderRearZ) * 0.5;
  const fenderH = sideBodyH;
  const fenderCenterY = sideBodyCenterY;
  const fenderTopRearY = fenderCenterY + fenderH * 0.5;
  const hoodRearTopY = fenderTopRearY - 0.004;
  const hoodFrontTopY = isCabOverFront ? fenderTopRearY - 0.01 : yHood;
  const fenderShoulderDrop = isCabOverFront ? 0 : Math.max(0.04, fenderTopRearY - hoodFrontTopY);

  const fenderTopAtZ = (z: number) => {
    if (isCabOverFront) return fenderTopRearY;
    const t = THREE.MathUtils.clamp(
      (z - frontFenderRearZ) / Math.max(0.1, frontFenderFrontZ - frontFenderRearZ),
      0,
      1
    );
    return fenderTopRearY - Math.pow(t, 1.15) * fenderShoulderDrop;
  };
  const rearQuarterH = d.isCargoBox ? yRoof - yFloor - 0.16 : sideBodyH;
  const rearQuarterCenterY = d.isCargoBox ? (yFloor + yRoof) * 0.5 : sideBodyCenterY;
  const rearQuarterTopY = rearQuarterCenterY + rearQuarterH * 0.5;
  const rearDeckDrop = isVerticalGate ? 0 : 0.032;

  // ============================================================================
  // 2. STRUCTURAL CHASSIS FRAME, FLOOR PAN, CLAMPED WHEEL WELLS & ROCKER SILLS
  // ============================================================================
  const chassisGroup = new THREE.Group();
  const railGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.12, d.length * 0.9, 2, 2, 10));
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo.clone(), chassisSteelMat);
    disposables.push(rail.geometry);
    rail.position.set(side * halfW * 0.56, yFloor + 0.08, 0);
    chassisGroup.add(rail);
    deformer.bindMesh(rail, 'chassis');
  }

  // Solid full-width underbody floor pan
  const floorPanGeo = trackGeo(
    createSculptedPanelGeometry(d.width * 0.92, 0.09, d.length * 0.88, 4, 1, 10)
  );
  const floorPan = new THREE.Mesh(floorPanGeo, chassisSteelMat);
  floorPan.position.set(0, yFloor + 0.055, 0);
  chassisGroup.add(floorPan);
  deformer.bindMesh(floorPan, 'chassis');

  // Continuous side rocker sills / lower skirts between front and rear wheel arches
  const sillSpanLen = Math.max(0.8, d.wheelbase - d.wheelRadius * 2.18);
  const sillCenterZ = (frontWheelZ + rearWheelZ) * 0.5;
  for (const side of [-1, 1]) {
    const sillMesh = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(0.16, 0.14, sillSpanLen, 2, 2, 6)),
      d.isClassic ? chromeMat : trimDarkMat
    );
    sillMesh.position.set(side * (halfW - 0.06), yFloor + 0.09, sillCenterZ);
    chassisGroup.add(sillMesh);
    deformer.bindMesh(sillMesh, 'chassis');
  }

  // Height-clamped semicircular inner wheel-arch wells & flush fender flares (NEVER poke through fenders or hood!)
  const archR = d.wheelRadius + 0.052;
  const wellCenterY = d.wheelRadius - chassisRefY + 0.012;
  const computeArchScaleY = (wz: number, isFrontAxle: boolean) => {
    const panelTopY = isFrontAxle
      ? Math.min(fenderTopAtZ(wz), fenderTopAtZ(wz + archR * 0.55) + 0.02)
      : rearQuarterTopY;
    const maxDomeTopY = panelTopY - 0.042;
    return THREE.MathUtils.clamp((maxDomeTopY - wellCenterY) / archR, 0.56, 0.96);
  };
  const frontArchScaleY = computeArchScaleY(frontWheelZ, true);
  const rearArchScaleY = computeArchScaleY(rearWheelZ, false);

  for (const [wz, isFrontAxle, archScaleY] of [
    [frontWheelZ, true, frontArchScaleY] as const,
    [rearWheelZ, false, rearArchScaleY] as const,
  ]) {
    for (const side of [-1, 1]) {
      // Semicircular inner wheelhouse bulkhead matching arch curvature (zero rectangular corners poking through hood!)
      const innerBulkheadGeo = trackGeo(
        new THREE.CylinderGeometry(archR * 0.94, archR * 0.94, 0.05, 16, 1, false, 0, Math.PI)
      );
      innerBulkheadGeo.rotateZ(Math.PI / 2);
      innerBulkheadGeo.scale(1, archScaleY * 0.92, 1);
      const wellInner = new THREE.Mesh(innerBulkheadGeo, wheelWellMat);
      wellInner.position.set(side * (halfW - d.wheelWidth - 0.12), wellCenterY, wz);
      chassisGroup.add(wellInner);
      deformer.bindMesh(wellInner, 'chassis');

      // Upper arch liner dome above tire (clamped cleanly below sloped fender crest)
      const archDomeGeo = trackGeo(
        new THREE.CylinderGeometry(archR, archR, d.wheelWidth + 0.12, 18, 1, true, 0, Math.PI)
      );
      archDomeGeo.rotateZ(Math.PI / 2);
      archDomeGeo.scale(1, archScaleY, 1);
      const wellTop = new THREE.Mesh(archDomeGeo, wheelWellMat);
      wellTop.position.set(side * (halfW - d.wheelWidth * 0.5 - 0.055), wellCenterY, wz);
      chassisGroup.add(wellTop);
      deformer.bindMesh(wellTop, 'chassis');

      // Sculpted outer wheel-arch eyebrow flare hugging the exact fender cutout flush
      const flareTubeR = isUtilityStyle ? 0.032 : isSportStyle ? 0.025 : 0.022;
      const flareGeo = trackGeo(new THREE.TorusGeometry(archR + 0.004, flareTubeR, 10, 28, Math.PI));
      flareGeo.scale(1.0, Math.min(0.95, archScaleY + 0.015), 1.02);
      flareGeo.rotateY(Math.PI / 2);
      const flare = new THREE.Mesh(
        flareGeo,
        isUtilityStyle ? trimDarkMat : d.isClassic ? chromeMat : paintMaterial
      );
      const flareOutOffset = d.isCargoBox
        ? -0.015
        : isUtilityStyle
        ? 0.014
        : isFrontAxle
        ? 0.006
        : 0.009;
      flare.position.set(side * (halfW + flareOutOffset), wellCenterY, wz);
      chassisGroup.add(flare);
      deformer.bindMesh(flare, 'chassis');
    }
  }

  // Crossmembers
  for (const zf of [-0.38, -0.1, 0.2, 0.42]) {
    const cross = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.72, 0.08, 0.1, 4, 1, 1)),
      chassisSteelMat
    );
    cross.position.set(0, yFloor + 0.09, zf * d.length);
    chassisGroup.add(cross);
    deformer.bindMesh(cross, 'chassis');
  }
  root.add(chassisGroup);

  // ============================================================================
  // 3. ENGINE BLOCK, INTAKE MANIFOLD & RADIATOR COOLING SYSTEM (Hood-Clamped!)
  // ============================================================================
  const maxEngineTopY = isCabOverFront ? yBelt - 0.14 : yHood - 0.075;
  const engineBaseY = yFloor + 0.1;
  const engineAvailH = Math.max(0.24, maxEngineTopY - engineBaseY);
  const engineBlockH = Math.min(0.34, engineAvailH * 0.58);
  const engineIntakeH = Math.min(0.09, Math.max(0.045, engineAvailH * 0.24));

  const engineZ = d.isBusBody
    ? -halfL + 1.1
    : d.isCabOver
    ? halfL - 1.1
    : frontWheelZ - 0.12;
  const engineGroup = new THREE.Group();
  engineGroup.position.set(0, engineBaseY + engineBlockH * 0.5 + 0.02, engineZ);

  const blockMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.54, engineBlockH, 0.64, 2, 2, 2)),
    engineAlloyMat
  );
  engineGroup.add(blockMesh);

  const intakeMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, engineIntakeH, 0.54)),
    isSportStyle ? caliperMat : trimDarkMat
  );
  intakeMesh.position.y = engineBlockH * 0.5 + engineIntakeH * 0.42;
  engineGroup.add(intakeMesh);

  for (let i = -1; i <= 1; i++) {
    const runner = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 10)),
      chromeMat
    );
    runner.rotation.z = Math.PI / 2;
    runner.position.set(0, engineBlockH * 0.5 + engineIntakeH * 0.65, i * 0.15);
    engineGroup.add(runner);
  }
  root.add(engineGroup);

  const radCoreH = Math.min(0.34, engineAvailH * 0.72);
  const radiatorGroup = new THREE.Group();
  radiatorGroup.position.set(0, engineBaseY + radCoreH * 0.5 + 0.02, halfL - 0.3);
  const radCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.48, radCoreH, 0.06, 4, 3, 1)),
    radiatorMat
  );
  radiatorGroup.add(radCore);
  deformer.bindMesh(radCore, 'radiator', radiatorGroup.position);
  root.add(radiatorGroup);

  // ============================================================================
  // 4. FRONT FENDERS, REAR QUARTER PANELS, FRONT/REAR FASCIAS & BULKHEADS
  // ============================================================================

  // 4A. Front Fenders (bi-monotonic X/Y parameterization: zero inverted or collapsed triangles, flush with hood & door)
  const archCutR = archR + 0.014;
  const frontFenderBaseHalfW = sidePanelW * 0.5;
  const frontFenderHalfH = fenderH * 0.5;

  for (const side of [-1, 1]) {
    const fenderCenterX = side * (halfW - frontFenderBaseHalfW);
    const fenderGeo = trackGeo(
      createSculptedPanelGeometry(sidePanelW, fenderH, frontFenderLen, 4, 6, 24, (nx, ny, nz, v) => {
        // Strictly monotonic normalized cross-section coordinates (preserving superellipse bevels)
        const uX0 = ((v.x * side) / frontFenderBaseHalfW + 1) * 0.5;
        const uY0 = (v.y / frontFenderHalfH + 1) * 0.5;
        const tFull = THREE.MathUtils.clamp((nz + 1) * 0.5, 0, 1);

        // Compute exact inner shutline edge (flush with hood) and outer skin profile (flush with front door)
        let innerAbsX: number;
        if (!isCabOverFront) {
          const flangeIn = ny < 0.2 ? ((0.2 - ny) / 1.2) * 0.024 : 0;
          innerAbsX = hoodHalfWAtT(tFull) + 0.003 - flangeIn;
        } else {
          innerAbsX = halfW - sidePanelW;
        }

        const noseTuck = !isCabOverFront && nz > 0.25 ? Math.pow((nz - 0.25) / 0.75, 1.65) * 0.044 : 0;
        // Preliminary X (ny-independent) for corner sweep so v.z never depends on ny
        const uXPure = (nx * side + 1) * 0.5;
        const prelimWorldAbsX = THREE.MathUtils.lerp(
          !isCabOverFront ? hoodHalfWAtT(tFull) + 0.003 : halfW - sidePanelW,
          halfW - noseTuck,
          uXPure
        );
        let sweepOffsetZ = 0;
        if (!isCabOverFront) {
          const xNormNose = THREE.MathUtils.clamp(prelimWorldAbsX / fasciaHalfW, 0, 1);
          sweepOffsetZ = Math.pow(xNormNose, 2.15) * noseSweepScale * Math.pow(tFull, 2.0);
          v.z -= sweepOffsetZ;
        }

        // Use pure ny-independent column Z for wheel-arch geometry so yzBevel never folds arch-edge triangles
        const columnZ = nz * (frontFenderLen * 0.5) - sweepOffsetZ + frontFenderCenterZ;
        const distArch = Math.abs(columnZ - frontWheelZ);
        const flareCurve =
          distArch < archR * 1.18 ? Math.cos((distArch / (archR * 1.18)) * Math.PI * 0.5) : 0;
        const flareAmount = isSportStyle ? 0.028 : isUtilityStyle ? 0.024 : 0.018;

        const outerAbsX = Math.max(
          innerAbsX + 0.045,
          halfW + bodySideProfileX(ny) + flareCurve * flareAmount - noseTuck
        );
        const worldAbsX = THREE.MathUtils.lerp(innerAbsX, outerAbsX, uX0);
        v.x = side * worldAbsX - fenderCenterX;

        // Monotonic vertical column mapping across [colBotWorldY, colTopWorldY] (zero inversions & zero collapsed arch tris!)
        const dropAtZ = isCabOverFront ? 0 : Math.pow(tFull, 1.15) * fenderShoulderDrop;
        const colTopWorldY = fenderTopRearY - dropAtZ;
        let colBotWorldY = fenderCenterY - frontFenderHalfH;
        if (distArch < archCutR) {
          const archNorm = Math.max(0, 1 - (distArch / archCutR) * (distArch / archCutR));
          const endGuard = THREE.MathUtils.smoothstep(1 - Math.abs(nz), 0.02, 0.15);
          const archCeilingWorldY =
            wellCenterY + Math.pow(archNorm, 0.68) * archCutR * frontArchScaleY;
          const targetBotY = THREE.MathUtils.lerp(
            colBotWorldY,
            Math.min(colTopWorldY - 0.055, archCeilingWorldY),
            endGuard
          );
          colBotWorldY = Math.max(colBotWorldY, targetBotY);
        }
        v.y = THREE.MathUtils.lerp(colBotWorldY, colTopWorldY, uY0) - fenderCenterY;
      })
    );
    const fender = new THREE.Mesh(fenderGeo, paintMaterial);
    fender.position.set(fenderCenterX, fenderCenterY, frontFenderCenterZ);
    root.add(fender);
    deformer.bindMesh(fender, 'chassis');
  }

  // 4B. Rear Quarter Panels (bi-monotonic X/Y parameterization: flush with door, trunk decklid & curved tail)
  const rearQuarterFrontZ = d.isBusBody
    ? doorZoneEndZ
    : d.isCargoBox
    ? cabinBaseRearZ - 0.12
    : doorZoneEndZ;
  const rearQuarterRearZ = isVerticalGate ? -halfL + 0.14 : -halfL + 0.1;
  const rearQuarterLen = Math.max(0.75, rearQuarterFrontZ - rearQuarterRearZ + 0.04);
  const rearQuarterCenterZ = (rearQuarterFrontZ + rearQuarterRearZ) * 0.5;
  const qBaseW = d.isCargoBox ? 0.16 : sidePanelW;
  const qBaseHalfW = qBaseW * 0.5;
  const qHalfH = rearQuarterH * 0.5;

  for (const side of [-1, 1]) {
    const qHeight = rearQuarterH;
    const qCenterY = rearQuarterCenterY;
    const qCenterX = side * (halfW - qBaseHalfW);
    const quarterGeo = trackGeo(
      createSculptedPanelGeometry(qBaseW, qHeight, rearQuarterLen, 4, 6, 24, (nx, ny, nz, v) => {
        if (d.isCargoBox) return;

        const uX0 = ((v.x * side) / qBaseHalfW + 1) * 0.5;
        const uY0 = (v.y / qHalfH + 1) * 0.5;
        const tRear = THREE.MathUtils.clamp((1 - nz) * 0.5, 0, 1); // 0 at door edge, 1 at tail corner
        const baseColumnZ = nz * (rearQuarterLen * 0.5) + rearQuarterCenterZ;
        const deckT = THREE.MathUtils.clamp(
          (cabinBaseRearZ - baseColumnZ) / Math.max(0.15, cabinBaseRearZ - rearQuarterRearZ),
          0,
          1
        );

        let innerAbsX: number;
        if (!isVerticalGate) {
          const flangeIn = ny < 0.2 ? ((0.2 - ny) / 1.2) * 0.024 : 0;
          innerAbsX = trunkHalfWAtT(deckT) + 0.003 - flangeIn;
        } else {
          innerAbsX = d.width * 0.405;
        }

        const tailTuck = !d.isBusBody && nz < -0.45 ? Math.pow((-nz - 0.45) / 0.55, 1.65) * 0.04 : 0;
        const uXPure = (nx * side + 1) * 0.5;
        const prelimWorldAbsX = THREE.MathUtils.lerp(
          !isVerticalGate ? trunkHalfWAtT(deckT) + 0.003 : d.width * 0.405,
          halfW - tailTuck,
          uXPure
        );
        let sweepOffsetZ = 0;
        if (!isVerticalGate && !d.isBusBody) {
          const xNormTail = THREE.MathUtils.clamp(prelimWorldAbsX / fasciaHalfW, 0, 1);
          sweepOffsetZ = Math.pow(xNormTail, 2.2) * 0.14 * Math.pow(tRear, 2.0);
          v.z += sweepOffsetZ;
        }

        // Pure ny-independent column Z for wheel-arch cutout (prevents yzBevel end-cap triangle folding!)
        const columnZ = baseColumnZ + sweepOffsetZ;
        const distArch = Math.abs(columnZ - rearWheelZ);
        const haunch =
          distArch < archR * 1.25
            ? Math.cos((distArch / (archR * 1.25)) * Math.PI * 0.5) * (isSportStyle ? 0.032 : 0.02)
            : 0;

        const outerAbsX = Math.max(
          innerAbsX + 0.045,
          halfW + bodySideProfileX(ny) + haunch - tailTuck
        );
        const worldAbsX = THREE.MathUtils.lerp(innerAbsX, outerAbsX, uX0);
        v.x = side * worldAbsX - qCenterX;

        // Monotonic vertical column mapping (smooth decklid drop + non-degenerate wheel arch cutout)
        const colTopWorldY = rearQuarterTopY - (isVerticalGate ? 0 : Math.pow(deckT, 1.25) * rearDeckDrop);
        let colBotWorldY = qCenterY - qHalfH;
        if (distArch < archCutR) {
          const archNorm = Math.max(0, 1 - (distArch / archCutR) * (distArch / archCutR));
          const endGuard = THREE.MathUtils.smoothstep(1 - Math.abs(nz), 0.02, 0.15);
          const archCeilingWorldY =
            wellCenterY + Math.pow(archNorm, 0.68) * archCutR * rearArchScaleY;
          const targetBotY = THREE.MathUtils.lerp(
            colBotWorldY,
            Math.min(colTopWorldY - 0.055, archCeilingWorldY),
            endGuard
          );
          colBotWorldY = Math.max(colBotWorldY, targetBotY);
        }
        v.y = THREE.MathUtils.lerp(colBotWorldY, colTopWorldY, uY0) - qCenterY;
      })
    );
    const quarter = new THREE.Mesh(quarterGeo, paintMaterial);
    quarter.position.set(qCenterX, qCenterY, rearQuarterCenterZ);
    root.add(quarter);
    deformer.bindMesh(quarter, 'chassis');
  }

  // 4C. COMPLETE UPPER FRONT NOSE FASCIA (uniform-thickness curved wrap-around shell, flush under hood!)
  const frontNoseTopY = isCabOverFront ? yBelt - 0.015 : hoodFrontTopY - 0.006;
  const frontNoseBotY = Math.min(yFloor + 0.28, frontNoseTopY - 0.22);
  const frontNoseH = Math.max(0.22, frontNoseTopY - frontNoseBotY);
  const frontBumperBotY = yFloor + 0.03;
  const frontBumperTopY = Math.min(yFloor + 0.34, frontNoseBotY + 0.12);
  const frontBumperH = Math.max(0.2, frontBumperTopY - frontBumperBotY);
  const frontBumperCenterY = (frontBumperTopY + frontBumperBotY) * 0.5;
  const visibleNoseBotY = frontBumperTopY;
  const visibleNoseH = Math.max(0.14, frontNoseTopY - visibleNoseBotY);

  // Exact front-surface Z coordinate along the curved nose sweep for flush mounting of grille & headlights
  const noseFrontSurfaceZ = (xPos: number, nyNorm = 0.15) => {
    const nxNorm = THREE.MathUtils.clamp(Math.abs(xPos) / fasciaHalfW, 0, 1);
    return (
      halfL -
      0.18 +
      0.125 -
      Math.pow(nxNorm, 2.15) * noseSweepScale -
      Math.max(0, nyNorm) * noseTopTaper
    );
  };
  const noseSweepYaw = (xPos: number) => {
    const nxNorm = THREE.MathUtils.clamp(Math.abs(xPos) / fasciaHalfW, 0, 1);
    const dzdx = (2.15 * Math.pow(Math.max(nxNorm, 0.01), 1.15) * noseSweepScale) / fasciaHalfW;
    return -Math.sign(xPos) * Math.atan(dzdx) * 0.85;
  };

  const frontNoseMesh = new THREE.Mesh(
    trackGeo(
      createSculptedPanelGeometry(d.width * 0.985, frontNoseH, 0.25, 16, 4, 3, (nx, ny, _nz, v) => {
        // Uniform-thickness wrap-around nose curvature (never folds front face through back face!)
        v.z -= Math.pow(Math.abs(nx), 2.15) * noseSweepScale;
        if (ny > 0) {
          v.z -= ny * noseTopTaper;
        }
      })
    ),
    paintMaterial
  );
  frontNoseMesh.position.set(0, frontNoseBotY + frontNoseH * 0.5, halfL - 0.18);
  root.add(frontNoseMesh);
  deformer.bindMesh(frontNoseMesh, 'chassis');

  // Front Upper Honeycomb Radiator Grille Recess + Chrome Surround Frame + Emblem (strictly inside visible nose band!)
  const grilleW = d.width * (isUtilityStyle || spec.id === 'truck' ? 0.5 : 0.44);
  const grilleH = THREE.MathUtils.clamp(
    visibleNoseH * (isUtilityStyle ? 0.66 : 0.58),
    0.078,
    0.26
  );
  const grilleY = visibleNoseBotY + visibleNoseH * 0.52;
  const grilleBaseZ = noseFrontSurfaceZ(0, 0.08) - 0.024;
  const curveToNose = (_nx: number, _ny: number, _nz: number, v: THREE.Vector3) => {
    const nxNose = THREE.MathUtils.clamp(Math.abs(v.x) / fasciaHalfW, 0, 1);
    v.z -= Math.pow(nxNose, 2.15) * noseSweepScale;
  };

  const grilleSurround = new THREE.Mesh(
    trackGeo(createSculptedPanelGeometry(grilleW + 0.036, grilleH + 0.03, 0.048, 8, 2, 1, curveToNose)),
    d.isClassic || isUtilityStyle ? chromeMat : glossBlackMat
  );
  grilleSurround.position.set(0, grilleY, grilleBaseZ);
  root.add(grilleSurround);
  deformer.bindMesh(grilleSurround, 'radiator');

  const upperGrille = new THREE.Mesh(
    trackGeo(createSculptedPanelGeometry(grilleW, grilleH, 0.052, 8, 2, 1, curveToNose)),
    d.isClassic ? glossBlackMat : grilleMeshMat
  );
  upperGrille.position.set(0, grilleY, grilleBaseZ + 0.005);
  root.add(upperGrille);
  deformer.bindMesh(upperGrille, 'radiator');

  // Archetype-distinct grille louvers / chrome bars
  const slatOffsets = d.isClassic ? [-0.26, -0.13, 0, 0.13, 0.26] : isSportStyle ? [0] : [-0.15, 0.0, 0.15];
  for (const gy of slatOffsets) {
    const grilleBar = new THREE.Mesh(
      trackGeo(
        createSculptedPanelGeometry(
          grilleW * 0.95,
          gy === 0 ? 0.018 : 0.012,
          0.056,
          8,
          1,
          1,
          curveToNose
        )
      ),
      d.isClassic || gy === 0 ? chromeMat : trimDarkMat
    );
    grilleBar.position.set(0, grilleY + grilleH * gy, grilleBaseZ + 0.009);
    root.add(grilleBar);
    deformer.bindMesh(grilleBar, 'radiator');
  }
  const frontBadge = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(Math.min(0.04, grilleH * 0.28), Math.min(0.04, grilleH * 0.28), 0.022, 20)),
    chromeMat
  );
  frontBadge.rotation.x = Math.PI / 2;
  frontBadge.position.set(0, grilleY + grilleH * 0.04, grilleBaseZ + 0.034);
  root.add(frontBadge);
  deformer.bindRigidAttachment(frontBadge, 'radiator', frontBadge.position, 0.45);

  // Recessed Front Cowl Panel (closes trough between hood trailing edge & windshield without poking out!)
  // Note: Twin animated windshield wipers are constructed cleanly in automotiveDetailBuilder.ts
  if (!isCabOverFront) {
    const cowlMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.78, 0.055, 0.13, 6, 1, 2)),
      trimDarkMat
    );
    cowlMesh.position.set(0, hoodRearTopY - 0.036, cabinBaseFrontZ + 0.01);
    root.add(cowlMesh);
    deformer.bindMesh(cowlMesh, 'chassis');
  }

  // Interior Front Firewall & Rear Bulkhead / Trunk Tub (watertight cabin tub!)
  const firewall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.86, lowerBodyH * 0.92, 0.1, 6, 3, 1)),
    interiorMat
  );
  firewall.position.set(0, lowerBodyCenterY, cabinBaseFrontZ - 0.04);
  root.add(firewall);
  deformer.bindMesh(firewall, 'chassis');

  if (!d.isBusBody && !d.isCargoBox) {
    const rearBulkhead = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.84, lowerBodyH * 0.85, 0.1, 6, 3, 1)),
      interiorMat
    );
    rearBulkhead.position.set(0, lowerBodyCenterY, cabinBaseRearZ + 0.04);
    root.add(rearBulkhead);
    deformer.bindMesh(rearBulkhead, 'chassis');
  }

  // 4D. COMPLETE REAR TAIL FASCIA & TRUNK TUB (uniform-thickness curved wrap-around shell, flush under trunk!)
  const rearSurfaceZ = (xPos: number) => {
    if (isVerticalGate) {
      return -halfL + 0.16 - 0.07; // vertical gate rear surface
    }
    const nxNorm = THREE.MathUtils.clamp(Math.abs(xPos) / fasciaHalfW, 0, 1);
    return -halfL + 0.18 - 0.115 + Math.pow(nxNorm, 2.2) * 0.14;
  };
  const rearSweepYaw = (xPos: number) => {
    if (isVerticalGate) return 0;
    const nxNorm = THREE.MathUtils.clamp(Math.abs(xPos) / fasciaHalfW, 0, 1);
    const dzdx = (2.2 * Math.pow(Math.max(nxNorm, 0.01), 1.2) * 0.14) / fasciaHalfW;
    return Math.sign(xPos) * Math.atan(dzdx) * 0.85;
  };

  if (!isVerticalGate) {
    const rearTailBotY = yFloor + 0.32;
    const rearTailTopY = rearQuarterTopY - rearDeckDrop - 0.006;
    const rearTailH = Math.max(0.24, rearTailTopY - rearTailBotY);
    const rearTailMesh = new THREE.Mesh(
      trackGeo(
        createSculptedPanelGeometry(d.width * 0.985, rearTailH, 0.23, 16, 4, 3, (nx, ny, _nz, v) => {
          // Uniform-thickness curved rear tail sweep (zero self-intersecting corners!)
          v.z += Math.pow(Math.abs(nx), 2.2) * 0.14;
          if (ny > 0) {
            v.z += ny * 0.03;
          }
        })
      ),
      paintMaterial
    );
    rearTailMesh.position.set(0, rearTailBotY + rearTailH * 0.5, -halfL + 0.18);
    root.add(rearTailMesh);
    deformer.bindMesh(rearTailMesh, 'chassis');

    // Inner trunk cargo tub floor (visible when trunk pops open on rear impact)
    const trunkTubLen = Math.max(0.45, cabinBaseRearZ - (-halfL + 0.25));
    const trunkTub = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.78, 0.06, trunkTubLen, 4, 1, 4)),
      interiorMat
    );
    trunkTub.position.set(0, yFloor + 0.26, -halfL + 0.25 + trunkTubLen * 0.5);
    root.add(trunkTub);
    deformer.bindMesh(trunkTub, 'chassis');

    // Recessed dark license plate pocket + reflective metallic plate (grouped & bound to rear fascia)
    const rearPlateGroup = new THREE.Group();
    rearPlateGroup.position.set(0, rearTailBotY + rearTailH * 0.38, rearSurfaceZ(0) + 0.008);
    const platePocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.48, 0.15, 0.036)),
      trimDarkMat
    );
    rearPlateGroup.add(platePocket);

    const licensePlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.02)),
      chromeMat
    );
    licensePlate.position.set(0, 0, -0.015);
    rearPlateGroup.add(licensePlate);
    root.add(rearPlateGroup);
    deformer.bindRigidAttachment(rearPlateGroup, 'taillights', rearPlateGroup.position, 0.4);
  }

  // Cargo box roof, front wall, floor, rear header & aerodynamic cab fairing for Commercial Box Truck
  if (d.isCargoBox) {
    const boxRoof = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(d.width * 0.98, 0.1, rearQuarterLen, 4, 1, 8)),
      paintMaterial
    );
    boxRoof.position.set(0, yRoof - 0.06, rearQuarterCenterZ);
    root.add(boxRoof);
    deformer.bindMesh(boxRoof, 'chassis');

    const boxFloor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.94, 0.1, rearQuarterLen, 4, 1, 6)),
      trimDarkMat
    );
    boxFloor.position.set(0, yFloor + 0.22, rearQuarterCenterZ);
    root.add(boxFloor);
    deformer.bindMesh(boxFloor, 'chassis');

    const boxFrontWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.96, yRoof - yFloor - 0.16, 0.12, 4, 4, 1)),
      paintMaterial
    );
    boxFrontWall.position.set(
      0,
      (yFloor + yRoof) * 0.5,
      rearQuarterCenterZ + rearQuarterLen * 0.5 - 0.06
    );
    root.add(boxFrontWall);
    deformer.bindMesh(boxFrontWall, 'chassis');

    // Full back wall of cab behind driver seats
    const cabBackWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.92, Math.min(yRoof - yFloor - 0.25, lowerBodyH + 0.92), 0.1)),
      paintMaterial
    );
    cabBackWall.position.set(0, yFloor + (lowerBodyH + 0.92) * 0.5, cabinBaseRearZ);
    root.add(cabBackWall);
    deformer.bindMesh(cabBackWall, 'chassis');
  }

  // Pickup bed inner floor, side inner liners, rail caps & cab rear wall
  if (d.isPickupBed) {
    const bedFloor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.82, 0.1, rearQuarterLen, 4, 1, 6)),
      trimDarkMat
    );
    bedFloor.position.set(0, yFloor + 0.28, rearQuarterCenterZ);
    root.add(bedFloor);
    deformer.bindMesh(bedFloor, 'chassis');

    for (const side of [-1, 1]) {
      const railCap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, 0.034, rearQuarterLen * 0.98, 1, 1, 8)),
        trimDarkMat
      );
      railCap.position.set(side * (halfW - 0.095), rearQuarterTopY + 0.012, rearQuarterCenterZ);
      root.add(railCap);
      deformer.bindMesh(railCap, 'chassis');
    }

    const bedFrontWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.88, lowerBodyH * 0.95, 0.1)),
      paintMaterial
    );
    bedFrontWall.position.set(0, lowerBodyCenterY, rearQuarterFrontZ - 0.05);
    root.add(bedFrontWall);
    deformer.bindMesh(bedFrontWall, 'chassis');

    // Solid cab back wall below rear window
    const cabBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.9, lowerBodyH, 0.12)),
      paintMaterial
    );
    cabBack.position.set(0, lowerBodyCenterY, cabinBaseRearZ + 0.04);
    root.add(cabBack);
    deformer.bindMesh(cabBack, 'chassis');
  }

  // ============================================================================
  // 5. WATERTIGHT GREENHOUSE: EXACT CORNER PILLARS, CANT RAILS, ROOF & DOUBLE-SIDED GLASS
  // ============================================================================
  const roofHalfW = halfW * d.cabinWidthRatio;
  const beltHalfW = halfW - 0.072;
  // On commercial box trucks, cab roof sits at realistic cab height below cargo box with a wind fairing
  const yGreenhouseRoof = d.isCargoBox ? Math.min(yRoof - 0.45, yBelt + 0.92) : yRoof;
  const pillarH = Math.max(0.36, yGreenhouseRoof - yBelt);

  const frontRake = d.isBusBody || d.isCargoBox ? 0.14 : Math.min(0.76, pillarH * 1.15);
  const rearRake =
    d.isBusBody || d.isCargoBox || d.isPickupBed
      ? 0.08
      : spec.id === 'armored'
      ? 0.16
      : spec.id === 'suv'
      ? 0.22
      : spec.id === 'hatchback' || spec.id === 'rally'
      ? 0.34
      : Math.min(0.72, pillarH * 1.12);

  const roofFrontZ = cabinBaseFrontZ - frontRake;
  const roofRearZ = cabinBaseRearZ + rearRake;
  const roofLen = Math.max(0.9, roofFrontZ - roofRearZ);
  const roofCenterZ = (roofFrontZ + roofRearZ) * 0.5;

  // Exact 8 greenhouse vertices (Left = +X, Right = -X)
  const bFL = new THREE.Vector3(beltHalfW, yBelt, cabinBaseFrontZ);
  const bFR = new THREE.Vector3(-beltHalfW, yBelt, cabinBaseFrontZ);
  const bRL = new THREE.Vector3(beltHalfW, yBelt, cabinBaseRearZ);
  const bRR = new THREE.Vector3(-beltHalfW, yBelt, cabinBaseRearZ);

  const rFL = new THREE.Vector3(roofHalfW, yGreenhouseRoof, roofFrontZ);
  const rFR = new THREE.Vector3(-roofHalfW, yGreenhouseRoof, roofFrontZ);
  const rRL = new THREE.Vector3(roofHalfW, yGreenhouseRoof, roofRearZ);
  const rRR = new THREE.Vector3(-roofHalfW, yGreenhouseRoof, roofRearZ);

  // Sculpted crowned Roof Skin spanning exact roofFrontZ..roofRearZ (high-res for crisp rollover crush)
  const roofGeo = trackGeo(
    createSculptedPanelGeometry(roofHalfW * 2.02, 0.08, roofLen + 0.05, 10, 2, 12, (nx, ny, nz, v) => {
      const topW = Math.max(0, ny);
      if (topW > 0) {
        v.y += ((1 - nx * nx) * 0.048 + (1 - nz * nz) * 0.028) * topW;
      }
    })
  );
  const roofMesh = new THREE.Mesh(roofGeo, paintMaterial);
  roofMesh.position.set(0, yGreenhouseRoof - 0.015, roofCenterZ);
  root.add(roofMesh);
  deformer.bindMesh(roofMesh, 'chassis');

  // Commercial Box Truck aerodynamic roof wind deflector bridging cab roof up to cargo box
  if (d.isCargoBox) {
    const fairingH = Math.max(0.32, yRoof - yGreenhouseRoof);
    const fairingHalfH = fairingH * 0.5;
    const fairing = new THREE.Mesh(
      trackGeo(
        createSculptedPanelGeometry(roofHalfW * 1.9, fairingH, roofLen * 0.82, 4, 2, 6, (_nx, _ny, nz, v) => {
          const uY0 = (v.y / fairingHalfH + 1) * 0.5;
          const t = THREE.MathUtils.clamp((nz + 0.8) / 1.8, 0, 1);
          const colTop = fairingHalfH - t * fairingH * 0.84;
          v.y = THREE.MathUtils.lerp(-fairingHalfH, Math.max(-fairingHalfH + 0.045, colTop), uY0);
        })
      ),
      paintMaterial
    );
    fairing.position.set(0, yGreenhouseRoof + fairingH * 0.45, roofCenterZ - 0.05);
    root.add(fairing);
    deformer.bindMesh(fairing, 'chassis');
  }

  // Passenger Bus roof-mounted HVAC pod & destination header
  if (d.isBusBody) {
    const hvacPod = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(d.width * 0.62, 0.26, 2.8, 4, 2, 6)),
      trimDarkMat
    );
    hvacPod.position.set(0, yGreenhouseRoof + 0.14, -0.35);
    root.add(hvacPod);
    deformer.bindMesh(hvacPod, 'chassis');

    const destSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.56, 0.16, 0.06)),
      glossBlackMat
    );
    destSign.position.set(0, yGreenhouseRoof - 0.12, roofFrontZ + 0.06);
    root.add(destSign);
    deformer.bindRigidAttachment(destSign, 'chassis', destSign.position, 0.35);
  }

  // Roof shark-fin antenna (modern passenger cars & SUVs)
  if (!d.isBusBody && !d.isCargoBox && !d.isClassic) {
    const fin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.035, 0.065, 0.16)),
      glossBlackMat
    );
    fin.position.set(0, yGreenhouseRoof + 0.055, roofRearZ + 0.25);
    fin.rotation.x = 0.28;
    root.add(fin);
    deformer.bindRigidAttachment(fin, 'chassis', fin.position, 0.35);
  }

  // Rear roof lip spoiler on SUV, Hatchback & Rally (mounted cleanly to rear roof header above glass)
  if (spec.id === 'suv' || spec.id === 'hatchback' || spec.id === 'rally') {
    const lip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(roofHalfW * 1.94, 0.065, 0.22)),
      glossBlackMat
    );
    lip.position.set(0, yGreenhouseRoof - 0.01, roofRearZ - 0.08);
    lip.rotation.x = 0.12;
    root.add(lip);
    deformer.bindRigidAttachment(lip, 'chassis', lip.position, 0.35);
  }

  // Roof Header Rails (Front & Rear) + Side Cant Rails framing all windows cleanly
  const frontHeader = createStrutBetween(rFL, rFR, 0.058, 0.068, paintMaterial, trackGeo);
  root.add(frontHeader);
  deformer.bindMesh(frontHeader, 'chassis');

  const rearHeader = createStrutBetween(rRL, rRR, 0.058, 0.068, paintMaterial, trackGeo);
  root.add(rearHeader);
  deformer.bindMesh(rearHeader, 'chassis');

  const leftCant = createStrutBetween(rFL, rRL, 0.058, 0.066, paintMaterial, trackGeo);
  root.add(leftCant);
  deformer.bindMesh(leftCant, 'chassis');

  const rightCant = createStrutBetween(rFR, rRR, 0.058, 0.066, paintMaterial, trackGeo);
  root.add(rightCant);
  deformer.bindMesh(rightCant, 'chassis');

  // Exact Corner A-Pillars & C-Pillars (100% flush mitered connection from beltline to roof)
  const pillarPairs: [THREE.Vector3, THREE.Vector3, THREE.Material][] = [
    [bFL, rFL, paintMaterial],
    [bFR, rFR, paintMaterial],
    [bRL, rRL, paintMaterial],
    [bRR, rRR, paintMaterial],
  ];

  // Add B-Pillars (gloss black trim on modern cars, painted/chrome on classic/truck/bus)
  if (d.isBusBody) {
    for (let bi = 1; bi <= 4; bi++) {
      const f = bi / 5;
      const bz = THREE.MathUtils.lerp(cabinBaseRearZ, cabinBaseFrontZ, f);
      const rz = THREE.MathUtils.lerp(roofRearZ, roofFrontZ, f);
      pillarPairs.push([
        new THREE.Vector3(beltHalfW, yBelt, bz),
        new THREE.Vector3(roofHalfW, yGreenhouseRoof, rz),
        glossBlackMat,
      ]);
      pillarPairs.push([
        new THREE.Vector3(-beltHalfW, yBelt, bz),
        new THREE.Vector3(-roofHalfW, yGreenhouseRoof, rz),
        glossBlackMat,
      ]);
    }
  } else if (!d.isCargoBox) {
    const bMat = d.isClassic ? chromeMat : glossBlackMat;
    const bZBase = d.hasRearDoors ? doorZoneStartZ - totalDoorSpan * 0.52 : cabinCenterZ - 0.18;
    const bZTop = THREE.MathUtils.clamp(bZBase, roofRearZ + 0.15, roofFrontZ - 0.15);
    pillarPairs.push([
      new THREE.Vector3(beltHalfW - 0.008, yBelt, bZBase),
      new THREE.Vector3(roofHalfW - 0.008, yGreenhouseRoof, bZTop),
      bMat,
    ]);
    pillarPairs.push([
      new THREE.Vector3(-(beltHalfW - 0.008), yBelt, bZBase),
      new THREE.Vector3(-(roofHalfW - 0.008), yGreenhouseRoof, bZTop),
      bMat,
    ]);
  }

  for (const [pBot, pTop, pMat] of pillarPairs) {
    const pillar = createStrutBetween(pBot, pTop, 0.052, 0.068, pMat, trackGeo);
    root.add(pillar);
    deformer.bindMesh(pillar, 'chassis');
  }

  // Exact Flush Laminated Windshield (outward crown curvature, DoubleSide)
  const windshieldGeo = trackGeo(
    createSubdividedQuadGeometry(bFR, bFL, rFL, rFR, 8, 6, 0.035)
  );
  const windshieldMesh = new THREE.Mesh(windshieldGeo, windshieldMaterial);
  windshieldMesh.renderOrder = 4;
  root.add(windshieldMesh);
  deformer.bindMesh(windshieldMesh, 'windshield');

  // Exact Flush Left & Right Side Windows (follows exact tumblehome taper, outward curvature)
  const sideGlassMeshes: THREE.Mesh[] = [];
  const leftSideGeo = trackGeo(createSubdividedQuadGeometry(bFL, bRL, rRL, rFL, 8, 3, 0.02));
  const leftSideGlass = new THREE.Mesh(leftSideGeo, glassMaterial);
  leftSideGlass.renderOrder = 3;
  root.add(leftSideGlass);
  deformer.bindMesh(leftSideGlass, 'sideWindows');
  sideGlassMeshes.push(leftSideGlass);

  const rightSideGeo = trackGeo(createSubdividedQuadGeometry(bRR, bFR, rFR, rRR, 8, 3, 0.02));
  const rightSideGlass = new THREE.Mesh(rightSideGeo, glassMaterial);
  rightSideGlass.renderOrder = 3;
  root.add(rightSideGlass);
  deformer.bindMesh(rightSideGlass, 'sideWindows');
  sideGlassMeshes.push(rightSideGlass);

  // Exact Flush Rear Window (for all non-cargo-box vehicles, sits cleanly ABOVE beltline!)
  if (!d.isCargoBox) {
    const rwGeo = trackGeo(createSubdividedQuadGeometry(bRL, bRR, rRR, rRL, 6, 4, 0.025));
    const rwMesh = new THREE.Mesh(rwGeo, glassMaterial);
    rwMesh.renderOrder = 3;
    root.add(rwMesh);
    deformer.bindMesh(rwMesh, 'sideWindows');
    sideGlassMeshes.push(rwMesh);
  }

  // ============================================================================
  // 6. DETACHABLE / HINGED EXTERIOR COMPONENTS
  // ============================================================================

  // 6A. FRONT BUMPER + HONEYCOMB LOWER AIR DAM + CHIN SPLITTER + RECESSED FOG LAMPS
  const frontBumperGroup = new THREE.Group();
  frontBumperGroup.position.set(0, frontBumperCenterY, halfL - 0.1);
  const fBumpGeo = trackGeo(
    createSculptedPanelGeometry(d.width * 0.99, frontBumperH, 0.28, 16, 4, 4, (nx, ny, nz, v) => {
      // Uniform-thickness curved wrap-around bumper shell (zero corner self-intersection!)
      v.z -= Math.pow(Math.abs(nx), 2.15) * noseSweepScale;
      // Subtle aerodynamic lower chin lip projection (monotonic forward thickening)
      if (ny < -0.3) {
        v.z += (-ny - 0.3) * 0.028 * Math.max(0, (nz + 1) * 0.5);
      }
    })
  );
  const fBumpMesh = new THREE.Mesh(fBumpGeo, d.isClassic ? chromeMat : paintMaterial);
  frontBumperGroup.add(fBumpMesh);
  deformer.bindMesh(fBumpMesh, 'frontBumper', frontBumperGroup.position);

  // Lower honeycomb air-intake grille + chin splitter + fog lamp bezels (contoured & bound!)
  const fBumpHalfW = d.width * 0.495;
  const fBumpFrontLocalZ = (xPos: number) => {
    const nxNorm = THREE.MathUtils.clamp(Math.abs(xPos) / fBumpHalfW, 0, 1);
    return 0.14 - Math.pow(nxNorm, 2.15) * noseSweepScale;
  };
  const lowerIntakeH = Math.min(0.135, frontBumperH * 0.44);
  const lowerIntake = new THREE.Mesh(
    trackGeo(
      createSculptedPanelGeometry(d.width * 0.56, lowerIntakeH, 0.068, 8, 2, 2, (_nx, _ny, _nz, v) => {
        const nxNorm = THREE.MathUtils.clamp(Math.abs(v.x) / fBumpHalfW, 0, 1);
        v.z -= Math.pow(nxNorm, 2.15) * noseSweepScale;
      })
    ),
    grilleMeshMat
  );
  lowerIntake.position.set(0, -frontBumperH * 0.14, 0.114);
  frontBumperGroup.add(lowerIntake);
  deformer.bindMesh(
    lowerIntake,
    'frontBumper',
    new THREE.Vector3().addVectors(frontBumperGroup.position, lowerIntake.position)
  );

  for (const side of [-1, 1]) {
    const fogX = side * (halfW - 0.31);
    const fogLocalZ = fBumpFrontLocalZ(fogX) - 0.02;
    const fogGroup = new THREE.Group();
    fogGroup.position.set(fogX, -frontBumperH * 0.1, fogLocalZ);
    fogGroup.rotation.y = noseSweepYaw(fogX) * 0.88;
    const fogBezel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.115, 0.056, 0.032)),
      glossBlackMat
    );
    fogGroup.add(fogBezel);
    const fogLens = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.082, 0.028, 0.024)),
      headlightMat
    );
    fogLens.position.set(0, 0, 0.01);
    fogGroup.add(fogLens);
    frontBumperGroup.add(fogGroup);
    deformer.bindRigidAttachment(
      fogGroup,
      'frontBumper',
      new THREE.Vector3().addVectors(frontBumperGroup.position, fogGroup.position),
      0.4
    );
  }

  const chinSplitter = new THREE.Mesh(
    trackGeo(
      createSculptedPanelGeometry(d.width * 0.94, 0.038, 0.24, 12, 1, 2, (nx, _ny, _nz, v) => {
        v.z -= Math.pow(Math.abs(nx), 2.15) * (noseSweepScale * 0.96);
      })
    ),
    isSportStyle ? glossBlackMat : trimDarkMat
  );
  chinSplitter.position.set(0, -frontBumperH * 0.48, 0.024);
  frontBumperGroup.add(chinSplitter);
  deformer.bindMesh(
    chinSplitter,
    'frontBumper',
    new THREE.Vector3().addVectors(frontBumperGroup.position, chinSplitter.position)
  );

  root.add(frontBumperGroup);
  registerDetachable('frontBumper', frontBumperGroup, 18, new THREE.Vector3(halfW, frontBumperH * 0.5, 0.16));

  // 6B. REAR BUMPER + DIFFUSER / STEP + REFLECTORS
  const rearBumperGroup = new THREE.Group();
  rearBumperGroup.position.set(0, yFloor + 0.21, -halfL + 0.1);
  const rBumpGeo = trackGeo(
    createSculptedPanelGeometry(d.width * 0.99, 0.35, 0.26, 16, 4, 4, (nx, _ny, _nz, v) => {
      // Uniform-thickness curved wrap-around rear bumper shell (zero corner inversions!)
      v.z += Math.pow(Math.abs(nx), 2.1) * 0.15;
    })
  );
  const rBumpMesh = new THREE.Mesh(rBumpGeo, d.isClassic ? chromeMat : paintMaterial);
  rearBumperGroup.add(rBumpMesh);
  deformer.bindMesh(rBumpMesh, 'rearBumper', rearBumperGroup.position);

  const rBumpRearLocalZ = (xPos: number) => {
    const nxNorm = THREE.MathUtils.clamp(Math.abs(xPos) / fBumpHalfW, 0, 1);
    return -0.13 + Math.pow(nxNorm, 2.1) * 0.15;
  };
  const diffuser = new THREE.Mesh(
    trackGeo(
      createSculptedPanelGeometry(d.width * 0.72, 0.135, 0.075, 8, 2, 1, (_nx, _ny, _nz, v) => {
        const nxNorm = THREE.MathUtils.clamp(Math.abs(v.x) / fBumpHalfW, 0, 1);
        v.z += Math.pow(nxNorm, 2.1) * 0.15;
      })
    ),
    trimDarkMat
  );
  diffuser.position.set(0, -0.11, -0.1);
  rearBumperGroup.add(diffuser);
  deformer.bindMesh(
    diffuser,
    'rearBumper',
    new THREE.Vector3().addVectors(rearBumperGroup.position, diffuser.position)
  );

  // Subtle vertical aerodynamic diffuser fins on sports/sedan/hatchback/hypercar/muscle/rally
  if (isSportStyle || spec.id === 'sedan' || spec.id === 'hatchback') {
    for (const fx of [-0.36, -0.14, 0.14, 0.36]) {
      const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.115, 0.085)), glossBlackMat);
      fin.position.set(fx, -0.11, rBumpRearLocalZ(fx) + 0.012);
      rearBumperGroup.add(fin);
      deformer.bindRigidAttachment(
        fin,
        'rearBumper',
        new THREE.Vector3().addVectors(rearBumperGroup.position, fin.position),
        0.35
      );
    }
  }
  for (const side of [-1, 1]) {
    const refX = side * (halfW - 0.28);
    const reflector = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.032, 0.034)),
      taillightMat
    );
    reflector.position.set(refX, 0.03, rBumpRearLocalZ(refX) + 0.012);
    reflector.rotation.y = rearSweepYaw(refX) * 0.85;
    rearBumperGroup.add(reflector);
    deformer.bindRigidAttachment(
      reflector,
      'rearBumper',
      new THREE.Vector3().addVectors(rearBumperGroup.position, reflector.position),
      0.38
    );
  }
  root.add(rearBumperGroup);
  registerDetachable('rearBumper', rearBumperGroup, 18, new THREE.Vector3(halfW, 0.18, 0.16));

  // 6C. HINGED SCULPTED HOOD / BONNET (Exact flush height, width taper & leading-edge arc with fenders & nose!)
  const hoodGroup = new THREE.Group();
  const hoodRearZ = isCabOverFront ? halfL - 0.18 : cabinBaseFrontZ + 0.02;
  const hoodFrontZ = halfL - 0.1;
  const hoodLen = isCabOverFront ? 0.1 : Math.max(0.42, hoodFrontZ - hoodRearZ);
  hoodGroup.position.set(0, isCabOverFront ? yBelt - 0.05 : hoodRearTopY - 0.04, hoodRearZ);

  const hoodDrop = isCabOverFront ? 0 : Math.max(0.04, hoodRearTopY - hoodFrontTopY);
  const hoodGeo = isCabOverFront
    ? trackGeo(createSculptedPanelGeometry(d.width * 0.84, frontNoseH * 0.72, 0.09, 8, 4, 2))
    : trackGeo(
        createSculptedPanelGeometry(d.width * 0.84, 0.08, hoodLen, 14, 2, 16, (nx, ny, nz, v) => {
          v.z += hoodLen * 0.5;
          const t = THREE.MathUtils.clamp((nz + 1) * 0.5, 0, 1);
          // Taper X identically to hoodHalfWAtT(t) so hood meets fender inner shutline with zero gap or overlap
          const taper = 1 - Math.pow(t, 1.35) * 0.075;
          v.x *= taper;
          // Curve front leading edge smoothly to match frontNoseMesh & front fender corner sweep
          const xNormNose = THREE.MathUtils.clamp(Math.abs(v.x) / fasciaHalfW, 0, 1);
          v.z -= Math.pow(xNormNose, 2.15) * noseSweepScale * Math.pow(t, 1.6);
          // Smooth hood slope matched identically to front fender shoulder curve + gentle front lip kiss
          const noseLip = t > 0.84 ? Math.pow((t - 0.84) / 0.16, 2) * 0.012 : 0;
          v.y -= Math.pow(t, 1.15) * hoodDrop + noseLip;
          const topW = Math.max(0, ny);
          if (topW > 0) {
            // Sculpted central power-dome + twin aerodynamic character ridges (graded cleanly from midline)
            const absNx = Math.abs(nx);
            const powerDome = Math.max(0, 1 - absNx / 0.52) * (isSportStyle || d.isClassic ? 0.036 : 0.024);
            const sideRidge = Math.exp(-Math.pow((absNx - 0.62) / 0.12, 2)) * 0.01 * (1 - t * 0.4);
            v.y += (powerDome + sideRidge) * Math.sin(t * Math.PI * 0.88 + 0.12) * topW;
          }
        })
      );
  const hoodMesh = new THREE.Mesh(hoodGeo, paintMaterial);
  if (isCabOverFront) {
    hoodMesh.position.set(0, -frontNoseH * 0.36, 0.05);
  }
  hoodGroup.add(hoodMesh);
  deformer.bindMesh(
    hoodMesh,
    'hood',
    new THREE.Vector3().addVectors(hoodGroup.position, hoodMesh.position),
    isCabOverFront ? undefined : hoodLen
  );

  // Dark perimeter hood shutline shadow strips + inner structural bracing
  // Built with IDENTICAL hood curvature and bound with shared hoodLen so they V-fold in 100% lockstep!
  if (!isCabOverFront) {
    for (const side of [-1, 1]) {
      const gapGeo = trackGeo(
        createSculptedPanelGeometry(0.01, 0.014, hoodLen * 0.96, 1, 1, 16, (_nx, _ny, nz, v) => {
          v.z += hoodLen * 0.5;
          const t = THREE.MathUtils.clamp((nz + 1) * 0.5, 0, 1);
          const edgeX = hoodHalfWAtT(t) + 0.0015;
          const xNormNose = THREE.MathUtils.clamp(edgeX / fasciaHalfW, 0, 1);
          v.z -= Math.pow(xNormNose, 2.15) * noseSweepScale * Math.pow(t, 1.6);
          const noseLip = t > 0.84 ? Math.pow((t - 0.84) / 0.16, 2) * 0.012 : 0;
          v.x += side * edgeX;
          v.y += -(Math.pow(t, 1.15) * hoodDrop + noseLip) + 0.024;
        })
      );
      const hoodGap = new THREE.Mesh(gapGeo, panelGapMat);
      hoodGroup.add(hoodGap);
      deformer.bindMesh(hoodGap, 'hood', hoodGroup.position, hoodLen);
    }

    const braceGeo = trackGeo(
      createSculptedPanelGeometry(d.width * 0.68, 0.02, hoodLen * 0.82, 6, 1, 12, (_nx, _ny, nz, v) => {
        v.z += hoodLen * 0.48;
        const t = THREE.MathUtils.clamp((nz + 1) * 0.5, 0, 1);
        v.x *= 1 - Math.pow(t, 1.35) * 0.075;
        const xNormNose = THREE.MathUtils.clamp(Math.abs(v.x) / fasciaHalfW, 0, 1);
        v.z -= Math.pow(xNormNose, 2.15) * noseSweepScale * Math.pow(t, 1.6);
        v.y += -Math.pow(t, 1.15) * hoodDrop - 0.036;
      })
    );
    const hoodBrace = new THREE.Mesh(braceGeo, chassisSteelMat);
    hoodGroup.add(hoodBrace);
    deformer.bindMesh(hoodBrace, 'hood', hoodGroup.position, hoodLen);
  }
  root.add(hoodGroup);
  registerDetachable(
    'hood',
    hoodGroup,
    24,
    new THREE.Vector3(halfW * 0.8, 0.08, Math.max(0.18, hoodLen * 0.5)),
    'x',
    -0.85
  );

  // 6D. HINGED TRUNK / TAILGATE / LIFTGATE / CARGO DOORS (Flush with rear quarters & curved rear tail!)
  const trunkGroup = new THREE.Group();
  const trunkW = isVerticalGate
    ? d.width * (d.isCargoBox ? 0.9 : 0.8)
    : deckTrunkBaseHalfW * 2;
  const rearLowerH = Math.max(0.36, rearQuarterTopY - (yFloor + 0.32));
  const trunkH = isVerticalGate
    ? d.isCargoBox
      ? Math.max(0.8, yRoof - yFloor - 0.36)
      : rearLowerH
    : 0.08;
  const trunkL = isVerticalGate
    ? 0.14
    : Math.max(0.5, cabinBaseRearZ - (-halfL + 0.1));
  const trunkPivotZ = isVerticalGate ? -halfL + 0.16 : cabinBaseRearZ;
  const trunkPivotY = isVerticalGate
    ? d.isPickupBed
      ? yFloor + 0.32
      : d.isCargoBox
      ? yRoof - 0.06
      : rearQuarterTopY - 0.004
    : rearQuarterTopY - 0.044;
  trunkGroup.position.set(0, trunkPivotY, trunkPivotZ);

  const trunkGeo = trackGeo(
    createSculptedPanelGeometry(trunkW, trunkH, trunkL, 12, 4, 12, (_nx, _ny, nz, v) => {
      if (isVerticalGate) {
        v.y += d.isPickupBed ? trunkH * 0.5 : -trunkH * 0.5;
      } else {
        v.z -= trunkL * 0.5;
        const rearT = THREE.MathUtils.clamp((1 - nz) * 0.5, 0, 1); // 0 at rear glass, 1 at tail lip
        const taper = 1 - Math.pow(rearT, 1.45) * 0.055;
        v.x *= taper;
        // Match exact rearTailMesh & rearQuarter wrap-around corner sweep (no overhanging square corners!)
        const xNormTail = THREE.MathUtils.clamp(Math.abs(v.x) / fasciaHalfW, 0, 1);
        v.z += Math.pow(xNormTail, 2.2) * 0.14 * Math.pow(rearT, 1.7);
        // Gentle decklid slope matching rear quarter shoulders
        v.y -= Math.pow(rearT, 1.25) * rearDeckDrop;
      }
    })
  );
  const trunkMesh = new THREE.Mesh(trunkGeo, paintMaterial);
  trunkGroup.add(trunkMesh);
  deformer.bindMesh(trunkMesh, 'trunk', trunkGroup.position);

  // Contoured recessed dark trunk perimeter shutline shadow seams on decklid vehicles
  if (!isVerticalGate) {
    for (const side of [-1, 1]) {
      const trunkGapGeo = trackGeo(
        createSculptedPanelGeometry(0.01, 0.014, trunkL * 0.96, 1, 1, 12, (_nx, _ny, nz, v) => {
          v.z -= trunkL * 0.5;
          const rearT = THREE.MathUtils.clamp((1 - nz) * 0.5, 0, 1);
          const edgeX = trunkHalfWAtT(rearT) + 0.0015;
          const xNormTail = THREE.MathUtils.clamp(edgeX / fasciaHalfW, 0, 1);
          v.z += Math.pow(xNormTail, 2.2) * 0.14 * Math.pow(rearT, 1.7);
          v.x += side * edgeX;
          v.y += -Math.pow(rearT, 1.25) * rearDeckDrop + 0.024;
        })
      );
      const trunkGap = new THREE.Mesh(trunkGapGeo, panelGapMat);
      trunkGroup.add(trunkGap);
      deformer.bindMesh(trunkGap, 'trunk', trunkGroup.position);
    }
  }

  // Vertical-gate details: license plate, tailgate handle, cargo latch bars, or bus engine louvers
  if (isVerticalGate) {
    const midY = d.isPickupBed ? trunkH * 0.5 : -trunkH * 0.5;
    if (d.isCargoBox) {
      // Center barn-door split seam & dual stainless latch rods
      const seam = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.025, trunkH * 0.96, 0.04, 1, 6, 1)),
        trimDarkMat
      );
      seam.position.set(0, midY, -trunkL * 0.52);
      trunkGroup.add(seam);
      deformer.bindMesh(
        seam,
        'trunk',
        new THREE.Vector3().addVectors(trunkGroup.position, seam.position)
      );
      for (const side of [-1, 1]) {
        const rod = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.016, 0.016, trunkH * 0.88, 8, 6)),
          chromeMat
        );
        rod.position.set(side * 0.18, midY, -trunkL * 0.56);
        trunkGroup.add(rod);
        deformer.bindMesh(
          rod,
          'trunk',
          new THREE.Vector3().addVectors(trunkGroup.position, rod.position)
        );
      }
    } else if (d.isBusBody) {
      // Rear engine bay cooling louver slats
      for (let li = -2; li <= 2; li++) {
        const slat = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(trunkW * 0.64, 0.028, 0.04, 8, 1, 1)),
          trimDarkMat
        );
        slat.position.set(0, midY + li * 0.09, -trunkL * 0.52);
        trunkGroup.add(slat);
        deformer.bindMesh(
          slat,
          'trunk',
          new THREE.Vector3().addVectors(trunkGroup.position, slat.position)
        );
      }
    } else {
      // SUV / Hatchback / Pickup rear license plate pocket & tailgate grab handle
      const gatePlateGroup = new THREE.Group();
      gatePlateGroup.position.set(0, midY - 0.04, -trunkL * 0.52);
      const plateRecess = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.15, 0.04)), trimDarkMat);
      gatePlateGroup.add(plateRecess);
      const plate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.02)), chromeMat);
      plate.position.set(0, 0, -0.022);
      gatePlateGroup.add(plate);
      trunkGroup.add(gatePlateGroup);
      deformer.bindRigidAttachment(
        gatePlateGroup,
        'trunk',
        new THREE.Vector3().addVectors(trunkGroup.position, gatePlateGroup.position),
        0.4
      );

      const gateHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.05)), trimDarkMat);
      gateHandle.position.set(0, d.isPickupBed ? trunkH - 0.1 : -0.1, -trunkL * 0.54);
      trunkGroup.add(gateHandle);
      deformer.bindRigidAttachment(
        gateHandle,
        'trunk',
        new THREE.Vector3().addVectors(trunkGroup.position, gateHandle.position),
        0.4
      );
    }
  }

  // Sports car aerodynamic rear wing (grouped & bound to trunk decklid)
  if (d.hasRearWing) {
    const rearWingGroup = new THREE.Group();
    rearWingGroup.position.set(0, 0.1, -trunkL * 0.78);
    const wingBlade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.88, 0.045, 0.24)),
      glossBlackMat
    );
    wingBlade.position.set(0, 0.12, 0);
    wingBlade.rotation.x = 0.09;
    rearWingGroup.add(wingBlade);
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.04, 0.24, 0.14)),
        glossBlackMat
      );
      pylon.position.set(side * 0.48, 0, 0);
      rearWingGroup.add(pylon);
    }
    trunkGroup.add(rearWingGroup);
    deformer.bindRigidAttachment(
      rearWingGroup,
      'trunk',
      new THREE.Vector3().addVectors(trunkGroup.position, rearWingGroup.position),
      0.42
    );
  }
  root.add(trunkGroup);
  registerDetachable(
    'trunk',
    trunkGroup,
    22,
    new THREE.Vector3(trunkW * 0.5, Math.max(0.14, trunkH * 0.5), Math.max(0.14, trunkL * 0.5)),
    'x',
    0.75
  );

  // 6E. INDIVIDUAL SCULPTED DOORS (100% flush sideBodyH, sideBodyCenterY & bodySideProfileX with fenders & quarters!)
  const buildDoor = (compId: ComponentId, side: -1 | 1, pivotZ: number, len: number) => {
    const dg = new THREE.Group();
    dg.position.set(side * (halfW - 0.08), sideBodyCenterY, pivotZ);
    const doorGeo = trackGeo(
      createSculptedPanelGeometry(0.16, sideBodyH, len, 3, 6, 12, (nx, ny, _nz, v) => {
        v.z -= len * 0.5;
        if (nx * side > 0) {
          // Exact shared outer side cross-section matching front fenders & rear quarters
          v.x += side * bodySideProfileX(ny);
        }
      })
    );
    const doorMesh = new THREE.Mesh(doorGeo, paintMaterial);
    dg.add(doorMesh);
    deformer.bindMesh(doorMesh, compId, dg.position);

    // Crisp recessed dark door-gap shutlines (front vertical, rear vertical, and bottom sill seam)
    for (const seamZ of [-0.004, -len + 0.004]) {
      const vertGap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.016, sideBodyH * 0.98, 0.014, 1, 6, 1)),
        panelGapMat
      );
      vertGap.position.set(side * 0.072, 0, seamZ);
      dg.add(vertGap);
      deformer.bindMesh(vertGap, compId, new THREE.Vector3().addVectors(dg.position, vertGap.position));
    }
    const bottomGap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.016, 0.014, len * 0.98, 1, 1, 8)),
      panelGapMat
    );
    bottomGap.position.set(side * 0.068, -sideBodyH * 0.485, -len * 0.5);
    dg.add(bottomGap);
    deformer.bindMesh(
      bottomGap,
      compId,
      new THREE.Vector3().addVectors(dg.position, bottomGap.position)
    );

    // Upper window-sill weatherstrip seal along top edge of door
    const beltTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.032, len * 0.98, 1, 1, 8)),
      d.isClassic ? chromeMat : glossBlackMat
    );
    beltTrim.position.set(0, sideBodyH * 0.485, -len * 0.5);
    dg.add(beltTrim);
    deformer.bindMesh(beltTrim, compId, new THREE.Vector3().addVectors(dg.position, beltTrim.position));

    // Side body rub-strip / character crease molding
    const molding = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.028, 0.036, len * 0.92, 1, 1, 8)),
      d.isClassic ? chromeMat : trimDarkMat
    );
    molding.position.set(side * 0.088, -lowerBodyH * 0.16, -len * 0.5);
    dg.add(molding);
    deformer.bindMesh(molding, compId, new THREE.Vector3().addVectors(dg.position, molding.position));

    // Sculpted flush exterior door handle + dark recess pocket (grouped & bound rigidly to door skin)
    const handleGroup = new THREE.Group();
    handleGroup.position.set(side * 0.088, lowerBodyH * 0.27, -len * 0.8);
    const handlePocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.016, 0.044, 0.165)),
      panelGapMat
    );
    handlePocket.position.set(-side * 0.004, 0, 0);
    handleGroup.add(handlePocket);

    const handle = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(0.036, 0.028, 0.15, 2, 2, 3)),
      d.isClassic ? chromeMat : paintMaterial
    );
    handle.position.set(side * 0.007, 0, 0);
    handleGroup.add(handle);
    dg.add(handleGroup);
    deformer.bindRigidAttachment(
      handleGroup,
      compId,
      new THREE.Vector3().addVectors(dg.position, handleGroup.position),
      0.42
    );

    // Interior door card backing + padded armrest
    const innerCard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, lowerBodyH * 0.84, len * 0.92, 1, 4, 8)),
      interiorMat
    );
    innerCard.position.set(-side * 0.07, 0, -len * 0.5);
    dg.add(innerCard);
    deformer.bindMesh(
      innerCard,
      compId,
      new THREE.Vector3().addVectors(dg.position, innerCard.position)
    );

    const armRest = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.06, len * 0.45, 1, 1, 4)),
      seatMat
    );
    armRest.position.set(-side * 0.095, 0.04, -len * 0.55);
    dg.add(armRest);
    deformer.bindMesh(armRest, compId, new THREE.Vector3().addVectors(dg.position, armRest.position));

    root.add(dg);
    registerDetachable(
      compId,
      dg,
      28,
      new THREE.Vector3(0.08, lowerBodyH * 0.46, len * 0.5),
      'y',
      side * 0.95
    );
  };

  if (d.hasRearDoors && !d.isBusBody) {
    const frontLen = totalDoorSpan * 0.52 - 0.015;
    const rearLen = totalDoorSpan * 0.48 - 0.015;
    buildDoor('doorFL', 1, doorZoneStartZ, frontLen);
    buildDoor('doorFR', -1, doorZoneStartZ, frontLen);
    buildDoor('doorRL', 1, doorZoneStartZ - frontLen - 0.02, rearLen);
    buildDoor('doorRR', -1, doorZoneStartZ - frontLen - 0.02, rearLen);
  } else {
    buildDoor('doorFL', 1, doorZoneStartZ, totalDoorSpan);
    buildDoor('doorFR', -1, doorZoneStartZ, totalDoorSpan);
  }

  // 6F. SIDE MIRRORS (Stalk + Painted Housing + Reflective Mirror Glass — flush-mounted to door skin!)
  const mirrorsGroup = new THREE.Group();
  mirrorsGroup.position.set(0, yBelt + 0.045, doorZoneStartZ - 0.16);
  for (const side of [-1, 1]) {
    const sideMirror = new THREE.Group();
    sideMirror.position.set(side * (halfW - 0.025), 0, 0);
    const stalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.036, 0.055)), trimDarkMat);
    stalk.position.set(side * 0.035, 0, 0);
    sideMirror.add(stalk);
    const housing = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(0.15, 0.095, 0.105, 2, 2, 2)),
      paintMaterial
    );
    housing.position.set(side * 0.115, 0.018, -0.018);
    sideMirror.add(housing);
    const mirrorGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.12, 0.07)),
      chromeMat
    );
    mirrorGlass.rotation.y = Math.PI;
    mirrorGlass.position.set(side * 0.115, 0.018, -0.072);
    sideMirror.add(mirrorGlass);
    mirrorsGroup.add(sideMirror);
    deformer.bindRigidAttachment(
      sideMirror,
      'mirrors',
      new THREE.Vector3().addVectors(mirrorsGroup.position, sideMirror.position),
      0.4
    );
  }
  root.add(mirrorsGroup);
  registerDetachable('mirrors', mirrorsGroup, 3.5, new THREE.Vector3(0.14, 0.08, 0.08));

  // 6G. UNDERBODY EXHAUST SYSTEM (Pipe + Muffler + Chrome Tailpipe Tip flush with rear diffuser)
  const exhaustGroup = new THREE.Group();
  const exhaustStartZ = Math.min(frontWheelZ - 0.6, 0.25);
  const exhaustTipZ = -halfL + 0.06; // sits flush inside rear bumper diffuser cutout
  const exhaustLen = Math.max(0.8, exhaustStartZ - exhaustTipZ - 0.14);
  const exhaustMidZ = (exhaustStartZ + exhaustTipZ) * 0.5;
  exhaustGroup.position.set(-halfW * 0.34, yFloor + 0.04, exhaustMidZ);

  const pipe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, exhaustLen, 10)),
    chassisSteelMat
  );
  pipe.rotation.x = Math.PI / 2;
  exhaustGroup.add(pipe);

  const muffler = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.48, 12)),
    engineAlloyMat
  );
  muffler.rotation.x = Math.PI / 2;
  muffler.position.z = exhaustTipZ - exhaustMidZ + 0.36;
  exhaustGroup.add(muffler);

  const tip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.16, 12)),
    chromeMat
  );
  tip.rotation.x = Math.PI / 2;
  tip.position.z = exhaustTipZ - exhaustMidZ + 0.06;
  exhaustGroup.add(tip);
  root.add(exhaustGroup);
  registerDetachable('exhaust', exhaustGroup, 14, new THREE.Vector3(0.12, 0.1, exhaustLen * 0.5));

  // ============================================================================
  // 7. FLUSH CURVED MULTI-ELEMENT HEADLIGHTS, 3D TAILLIGHT BLADES, CHMSL & SPOTLIGHTS
  // ============================================================================
  const hlW = Math.min(0.28, d.width * 0.155);
  const hlH = THREE.MathUtils.clamp(visibleNoseH * 0.48, 0.072, 0.112);
  const hlY = THREE.MathUtils.clamp(
    visibleNoseBotY + visibleNoseH * 0.56,
    visibleNoseBotY + hlH * 0.5 + 0.016,
    frontNoseTopY - hlH * 0.5 - 0.016
  );
  const tlW = Math.min(0.32, d.width * 0.17);
  const tlH = 0.112;
  const tlY = d.isCargoBox ? yFloor + 0.36 : yBelt - 0.15;

  let hlGroupL: THREE.Group | null = null;
  let hlGroupR: THREE.Group | null = null;

  for (const side of [-1, 1]) {
    // Group complete headlight assembly recessed flush inside the curved front nose fascia & bind to SoftBodyDeformer
    const hlX = side * (halfW - hlW * 0.5 - 0.16);
    const hlSurfaceZ = noseFrontSurfaceZ(hlX, 0.12);
    const hlGroup = new THREE.Group();
    hlGroup.name = side > 0 ? 'headlightAssemblyL' : 'headlightAssemblyR';
    hlGroup.position.set(hlX, hlY, hlSurfaceZ - 0.036);
    hlGroup.rotation.y = noseSweepYaw(hlX) * 0.92;

    const wrapOuterBack = (nx: number, _ny: number, _nz: number, v: THREE.Vector3) => {
      const outerT = Math.max(0, (nx * side + 1) * 0.5);
      v.z -= Math.pow(outerT, 1.8) * 0.036;
    };

    // Deep recessed gloss-black headlight housing bezel (curved into fender sweep — zero protruding corners!)
    const hlHousing = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(hlW, hlH, 0.068, 6, 2, 2, wrapOuterBack)),
      glossBlackMat
    );
    hlHousing.position.set(0, 0, -0.008);
    hlGroup.add(hlHousing);

    if (d.isClassic) {
      // Classic 1968 twin circular chrome-bezel sealed-beam headlights
      const rOuter = Math.min(0.044, hlH * 0.42);
      for (const offset of [-hlW * 0.22, hlW * 0.22]) {
        const roundBezel = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(rOuter, 0.008, 10, 20)),
          chromeMat
        );
        roundBezel.position.set(offset, 0, 0.022);
        hlGroup.add(roundBezel);
        const roundLamp = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rOuter * 0.9, rOuter * 0.9, 0.02, 20)),
          headlightMat
        );
        roundLamp.rotation.x = Math.PI / 2;
        roundLamp.position.set(offset, 0, 0.014);
        hlGroup.add(roundLamp);
      }
    } else {
      // Modern twin LED projector cores + chrome shroud rings + signature DRL light-blade
      const ringR = Math.min(0.03, hlH * 0.31);
      for (const offset of [-hlW * 0.2, hlW * 0.14]) {
        const projRing = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(ringR, 0.006, 8, 18)),
          chromeMat
        );
        projRing.position.set(offset, -hlH * 0.05, 0.018);
        hlGroup.add(projRing);

        const projCore = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(ringR * 0.78, ringR * 0.78, 0.024, 16)),
          headlightMat
        );
        projCore.rotation.x = Math.PI / 2;
        projCore.position.set(offset, -hlH * 0.05, 0.01);
        hlGroup.add(projCore);
      }

      // Crisp upper LED DRL signature eyebrow
      const drl = new THREE.Mesh(
        trackGeo(createSculptedPanelGeometry(hlW * 0.86, Math.max(0.012, hlH * 0.14), 0.028, 6, 1, 1, wrapOuterBack)),
        headlightMat
      );
      drl.position.set(0, hlH * 0.34, 0.016);
      hlGroup.add(drl);
    }

    // Crystal-clear sculpted outer polycarbonate headlight lens cover (flush with front nose contour)
    const hlLensCover = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(hlW * 0.97, hlH * 0.94, 0.016, 6, 2, 1, wrapOuterBack)),
      lensCoverMat
    );
    hlLensCover.position.set(0, 0, 0.028);
    hlLensCover.renderOrder = 5;
    hlGroup.add(hlLensCover);

    // Front Indicator tucked cleanly inside the outer edge of the headlight housing (never poking out!)
    const fInd = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(hlW * 0.18, hlH * 0.34, 0.026)),
      side > 0 ? leftIndicatorMat : rightIndicatorMat
    );
    fInd.position.set(side * (hlW * 0.34), -hlH * 0.14, 0.004);
    hlGroup.add(fInd);

    root.add(hlGroup);
    deformer.bindRigidAttachment(hlGroup, 'headlights', hlGroup.position, 0.48);
    if (side > 0) hlGroupL = hlGroup;
    else hlGroupR = hlGroup;

    // Group complete 3D taillight assembly flush inside the curved rear tail contour & bind to SoftBodyDeformer
    const tlX = side * (halfW - tlW * 0.5 - 0.16);
    const tlSurfaceZ = rearSurfaceZ(tlX);
    const tlGroup = new THREE.Group();
    tlGroup.name = side > 0 ? 'taillightAssemblyL' : 'taillightAssemblyR';
    tlGroup.position.set(tlX, tlY, tlSurfaceZ + 0.032);
    tlGroup.rotation.y = rearSweepYaw(tlX) * 0.92;

    const wrapOuterRear = (nx: number, _ny: number, _nz: number, v: THREE.Vector3) => {
      if (isVerticalGate) return;
      const outerT = Math.max(0, (nx * side + 1) * 0.5);
      v.z += Math.pow(outerT, 1.8) * 0.032;
    };

    const tlHousing = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(tlW, tlH, 0.068, 6, 2, 2, wrapOuterRear)),
      glossBlackMat
    );
    tlHousing.position.set(0, 0, 0.008);
    tlGroup.add(tlHousing);

    for (const bladeY of [-0.02, 0.02]) {
      const tlBlade = new THREE.Mesh(
        trackGeo(createSculptedPanelGeometry(tlW * 0.84, 0.022, 0.034, 6, 1, 1, wrapOuterRear)),
        taillightMat
      );
      tlBlade.position.set(0, bladeY, -0.014);
      tlGroup.add(tlBlade);
    }

    const revLens = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tlW * 0.28, 0.02, 0.034)),
      headlightMat
    );
    revLens.position.set(-side * (tlW * 0.2), -0.036, -0.014);
    tlGroup.add(revLens);

    const tlLensCover = new THREE.Mesh(
      trackGeo(createSculptedPanelGeometry(tlW * 0.96, tlH * 0.94, 0.016, 6, 2, 1, wrapOuterRear)),
      lensCoverMat
    );
    tlLensCover.position.set(0, 0, -0.026);
    tlLensCover.renderOrder = 5;
    tlGroup.add(tlLensCover);

    // Rear Indicator tucked cleanly inside the outer edge of the taillight cluster
    const rInd = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tlW * 0.18, tlH * 0.36, 0.026)),
      side > 0 ? leftIndicatorMat : rightIndicatorMat
    );
    rInd.position.set(side * (tlW * 0.34), -0.014, -0.002);
    tlGroup.add(rInd);

    root.add(tlGroup);
    deformer.bindRigidAttachment(tlGroup, 'taillights', tlGroup.position, 0.45);
  }

  // Modern center taillight accent strip on Sedan / Sports / Hatchback / Hypercar / Muscle / Rally (contoured & bound!)
  if (isSportStyle || spec.id === 'sedan' || spec.id === 'hatchback') {
    const lightBar = new THREE.Mesh(
      trackGeo(
        createSculptedPanelGeometry(d.width * 0.42, 0.026, 0.038, 8, 1, 1, (_nx, _ny, _nz, v) => {
          if (!isVerticalGate) {
            const nxNorm = THREE.MathUtils.clamp(Math.abs(v.x) / (d.width * 0.475), 0, 1);
            v.z += Math.pow(nxNorm, 2.2) * 0.14;
          }
        })
      ),
      taillightMat
    );
    lightBar.position.set(0, tlY + 0.014, rearSurfaceZ(0) + 0.012);
    root.add(lightBar);
    deformer.bindMesh(lightBar, 'taillights');
  }

  // High-Mounted Center Brake Light (CHMSL) under rear roof header
  if (!d.isCargoBox) {
    const chmsl = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.028, 0.04)),
      taillightMat
    );
    chmsl.position.set(0, yGreenhouseRoof - 0.065, roofRearZ - 0.02);
    root.add(chmsl);
    deformer.bindRigidAttachment(chmsl, 'chassis', chmsl.position, 0.35);
  }

  // Real directional SpotLights for night driving (mounted inside left/right headlight assemblies!)
  const headlightSpotL = new THREE.SpotLight(0xfff7e6, 0, 52, Math.PI / 5, 0.55, 1.5);
  headlightSpotL.position.set(0, 0, 0.04);
  headlightSpotL.target.position.set(halfW * 0.4, hlY - 1.1, halfL + 20);
  (hlGroupL ?? root).add(headlightSpotL);
  root.add(headlightSpotL.target);

  const headlightSpotR = new THREE.SpotLight(0xfff7e6, 0, 52, Math.PI / 5, 0.55, 1.5);
  headlightSpotR.position.set(0, 0, 0.04);
  headlightSpotR.target.position.set(-halfW * 0.4, hlY - 1.1, halfL + 20);
  (hlGroupR ?? root).add(headlightSpotR);
  root.add(headlightSpotR.target);

  // ============================================================================
  // 8. COMPLETE INTERIOR CABIN: DASHBOARD, CLUSTER, SCREEN, PEDALS, SEATS & DUMMY
  // ============================================================================
  const cabinZ = d.isBusBody
    ? halfL - 1.4
    : d.isCargoBox
    ? halfL - 1.05
    : cabinCenterZ + 0.14;

  const dashZ = cabinBaseFrontZ - 0.26;
  const dash = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.84, 0.28, 0.46)),
    interiorMat
  );
  dash.position.set(0, yBelt - 0.08, dashZ);
  root.add(dash);

  // Instrument cluster binnacle + subtle backlit telemetry gauge panel
  const driverX = d.width * 0.22;
  const clusterHood = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.12, 0.26)),
    trimDarkMat
  );
  clusterHood.position.set(driverX, yBelt + 0.04, dashZ - 0.06);
  root.add(clusterHood);

  const screenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#38bdf8',
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const gaugeFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.34, 0.075)), screenMat);
  gaugeFace.rotation.y = Math.PI;
  gaugeFace.position.set(driverX, yBelt + 0.03, dashZ - 0.195);
  root.add(gaugeFace);

  // Center infotainment screen (modern vehicles)
  if (!d.isClassic) {
    const infoScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.03)), glossBlackMat);
    infoScreen.position.set(0, yBelt + 0.02, dashZ - 0.2);
    root.add(infoScreen);
    const infoGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.24, 0.12)), screenMat);
    infoGlow.rotation.y = Math.PI;
    infoGlow.position.set(0, yBelt + 0.02, dashZ - 0.218);
    root.add(infoGlow);
  }

  // Interior rear-view mirror suspended from front roof header
  const rvStalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.09, 0.02)), trimDarkMat);
  rvStalk.position.set(0, yGreenhouseRoof - 0.09, roofFrontZ - 0.04);
  root.add(rvStalk);
  const rvMirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.055, 0.03)), glossBlackMat);
  rvMirror.position.set(0, yGreenhouseRoof - 0.14, roofFrontZ - 0.05);
  root.add(rvMirror);

  // Center console + gear selector lever
  const consoleCenter = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.26, 1.1)),
    interiorMat
  );
  consoleCenter.position.set(0, yFloor + 0.24, cabinZ);
  root.add(consoleCenter);

  const shifterShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8)),
    chromeMat
  );
  shifterShaft.position.set(0, yFloor + 0.42, dashZ - 0.42);
  shifterShaft.rotation.x = 0.15;
  root.add(shifterShaft);
  const shifterKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 10, 8)), trimDarkMat);
  shifterKnob.position.set(0, yFloor + 0.49, dashZ - 0.4);
  root.add(shifterKnob);

  // Driver footwell pedals (accelerator & brake)
  for (const px of [driverX - 0.1, driverX + 0.03]) {
    const pedal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.1, 0.02)), chromeMat);
    pedal.position.set(px, yFloor + 0.2, dashZ - 0.12);
    pedal.rotation.x = 0.35;
    root.add(pedal);
  }

  // Steering Column Shaft + Rotating Steering Wheel (+X is left in +Z-forward frame)
  const steerColumn = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.038, 0.045, 0.32, 10)),
    trimDarkMat
  );
  steerColumn.rotation.x = Math.PI / 2 - 0.35;
  steerColumn.position.set(driverX, yBelt - 0.07, dashZ - 0.14);
  root.add(steerColumn);

  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(driverX, yBelt - 0.02, cabinBaseFrontZ - 0.52);
  steeringWheelGroup.rotation.x = -0.35;

  const rimGeo = trackGeo(new THREE.TorusGeometry(0.17, 0.022, 10, 24));
  const steerRim = new THREE.Mesh(rimGeo, trimDarkMat);
  steeringWheelGroup.add(steerRim);
  const steerHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14)),
    interiorMat
  );
  steerHub.rotation.x = Math.PI / 2;
  steeringWheelGroup.add(steerHub);
  for (const a of [0, 2.2, -2.2]) {
    const spoke = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.15, 0.02)), engineAlloyMat);
    spoke.rotation.z = a;
    spoke.position.set(Math.sin(a) * -0.075, Math.cos(a) * 0.075, 0);
    steeringWheelGroup.add(spoke);
  }
  root.add(steeringWheelGroup);

  // Deployable SRS Airbags
  const airbagMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e6e8ec',
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  const airbagDriverMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.23, 16, 14)), airbagMat);
  airbagDriverMesh.position.set(driverX, yBelt - 0.02, cabinBaseFrontZ - 0.6);
  airbagDriverMesh.scale.setScalar(0.001);
  airbagDriverMesh.visible = false;
  root.add(airbagDriverMesh);

  const airbagPassengerMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.26, 16, 14)),
    airbagMat
  );
  airbagPassengerMesh.position.set(-driverX, yBelt - 0.02, cabinBaseFrontZ - 0.54);
  airbagPassengerMesh.scale.setScalar(0.001);
  airbagPassengerMesh.visible = false;
  root.add(airbagPassengerMesh);

  // Sculpted Front Bucket Seats (+ Rear Bench or Multi-Row Bus Passenger Seating)
  const frontSeatZ = cabinBaseFrontZ - 0.94;
  const buildSeat = (sx: number, sz: number, seatW = 0.48) => {
    const sg = new THREE.Group();
    sg.position.set(sx, yFloor + 0.22, sz);
    const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(seatW, 0.14, 0.48)), seatMat);
    sg.add(cushion);
    const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(seatW * 0.96, 0.62, 0.13)), seatMat);
    backrest.position.set(0, 0.34, -0.2);
    backrest.rotation.x = -0.18;
    sg.add(backrest);
    const headrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(seatW * 0.5, 0.18, 0.1)), seatMat);
    headrest.position.set(0, 0.72, -0.27);
    sg.add(headrest);
    root.add(sg);
  };
  buildSeat(driverX, frontSeatZ);
  if (!d.isBusBody) {
    buildSeat(-driverX, frontSeatZ);
  }

  if (d.isBusBody) {
    // Full multi-row coach seating down left & right aisles of the bus
    for (let row = 0; row < 7; row++) {
      const rz = frontSeatZ - 1.15 - row * 1.05;
      if (rz < cabinBaseRearZ + 0.6) break;
      buildSeat(halfW * 0.52, rz, 0.78);
      buildSeat(-halfW * 0.52, rz, 0.78);
    }
  } else if (d.hasRearDoors) {
    const rearBenchZ = Math.max(cabinBaseRearZ + 0.42, frontSeatZ - 0.85);
    const rearBench = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.74, 0.18, 0.5)),
      seatMat
    );
    rearBench.position.set(0, yFloor + 0.22, rearBenchZ);
    root.add(rearBench);
    const rearBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.74, 0.56, 0.14)),
      seatMat
    );
    rearBack.position.set(0, yFloor + 0.54, rearBenchZ - 0.22);
    rearBack.rotation.x = -0.15;
    root.add(rearBack);
  }

  // Complete Articulated Crash-Test Dummy (Torso, Head, Arms gripping wheel & Seated Legs)
  const dummyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d49d2a', roughness: 0.55, metalness: 0.1 })
  );
  const dummyJointMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.65, metalness: 0.25 })
  );
  const dummyGroup = new THREE.Group();
  dummyGroup.position.set(driverX, yFloor + 0.34, frontSeatZ + 0.02);
  const torso = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.13, 0.28, 6, 12)), dummyMat);
  torso.position.y = 0.24;
  dummyGroup.add(torso);

  // Seated thighs + arms reaching forward toward steering wheel
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8)), dummyMat);
    thigh.rotation.x = Math.PI / 2;
    thigh.position.set(side * 0.09, 0.03, 0.18);
    dummyGroup.add(thigh);

    const arm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.042, 0.32, 4, 8)), dummyMat);
    arm.rotation.x = Math.PI / 2 - 0.22;
    arm.rotation.z = side * 0.14;
    arm.position.set(side * 0.16, 0.34, 0.22);
    dummyGroup.add(arm);
  }

  const dummyHeadGroup = new THREE.Group();
  dummyHeadGroup.position.set(0, 0.48, 0.02);
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.105, 14, 12)), dummyMat);
  head.position.y = 0.1;
  dummyHeadGroup.add(head);
  const fidBand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.107, 0.107, 0.024, 14)),
    dummyJointMat
  );
  fidBand.position.y = 0.1;
  dummyHeadGroup.add(fidBand);
  dummyGroup.add(dummyHeadGroup);
  root.add(dummyGroup);

  // ============================================================================
  // 9. INDEPENDENT WHEELS: CURVED LATHE TIRES, ARCHETYPE-SPECIFIC RIMS, ROTORS & CALIPERS
  // ============================================================================
  const wheelCoords: { id: 'FL' | 'FR' | 'RL' | 'RR'; x: number; z: number; isLeft: boolean }[] = [
    { id: 'FL', x: d.trackFront * 0.5, z: frontWheelZ, isLeft: true },
    { id: 'FR', x: -d.trackFront * 0.5, z: frontWheelZ, isLeft: false },
    { id: 'RL', x: d.trackRear * 0.5, z: rearWheelZ, isLeft: true },
    { id: 'RR', x: -d.trackRear * 0.5, z: rearWheelZ, isLeft: false },
  ];

  const wheels: WheelVisualRig[] = [];
  const tireOuterGeo = trackGeo(createRoundedTireGeometry(d.wheelRadius, d.wheelWidth, 32));

  const rimRadius = d.wheelRadius * (d.isClassic ? 0.62 : isSportStyle ? 0.72 : 0.67);
  const rimBarrelGeo = trackGeo(
    new THREE.CylinderGeometry(rimRadius, rimRadius, d.wheelWidth * 0.9, 28, 1, true)
  );
  rimBarrelGeo.rotateZ(Math.PI / 2);

  const rimOuterLipGeo = trackGeo(new THREE.TorusGeometry(rimRadius, 0.016, 10, 28));
  rimOuterLipGeo.rotateY(Math.PI / 2);

  const whitewallGeo = d.isClassic
    ? trackGeo(new THREE.TorusGeometry(d.wheelRadius * 0.76, 0.012, 6, 28))
    : null;
  if (whitewallGeo) whitewallGeo.rotateY(Math.PI / 2);
  const whitewallMat = d.isClassic
    ? trackMat(new THREE.MeshStandardMaterial({ color: '#e6e4dc', roughness: 0.78, metalness: 0.02 }))
    : null;

  const rotorGeo = trackGeo(
    new THREE.CylinderGeometry(rimRadius * 0.84, rimRadius * 0.84, 0.032, 24)
  );
  rotorGeo.rotateZ(Math.PI / 2);

  const wheelInitY = d.wheelRadius - chassisRefY; // exact road-contact axle height on frame 0
  const frontStrutTopLimitY = fenderTopAtZ(frontWheelZ) - 0.095;
  const rearStrutTopLimitY = rearQuarterTopY - 0.095;

  for (const wc of wheelCoords) {
    const wRoot = new THREE.Group();
    wRoot.position.set(wc.x, wheelInitY, wc.z);

    const spinGroup = new THREE.Group();
    const tireMesh = new THREE.Mesh(tireOuterGeo, tireRubberMat);
    spinGroup.add(tireMesh);

    const outSign = wc.isLeft ? 1 : -1;
    const faceX = outSign * d.wheelWidth * 0.44;

    // Classic 1968 whitewall sidewall ring
    if (whitewallGeo && whitewallMat) {
      const ww = new THREE.Mesh(whitewallGeo, whitewallMat);
      ww.position.x = outSign * d.wheelWidth * 0.48;
      spinGroup.add(ww);
    }

    // Inner dark barrel + machined outer rim lip ring
    const rimBarrel = new THREE.Mesh(rimBarrelGeo, trimDarkMat);
    spinGroup.add(rimBarrel);

    const rimLip = new THREE.Mesh(rimOuterLipGeo, d.isClassic ? chromeMat : rimAlloyMat);
    rimLip.position.x = faceX;
    spinGroup.add(rimLip);

    // Archetype-specific realistic wheel face styling
    if (isSportStyle) {
      // 5-Twin-Spoke Y-Forged concave performance wheels
      for (let s = 0; s < 5; s++) {
        const baseA = (s / 5) * Math.PI * 2;
        for (const spread of [-0.14, 0.14]) {
          const a = baseA + spread;
          const spoke = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.026, rimRadius * 0.92, 0.028)),
            rimAlloyMat
          );
          spoke.position.set(
            faceX - outSign * 0.018,
            Math.cos(a) * rimRadius * 0.48,
            Math.sin(a) * rimRadius * 0.48
          );
          spoke.rotation.x = a;
          spoke.rotation.z = outSign * 0.12; // subtle sporty dish concavity
          spinGroup.add(spoke);
        }
      }
    } else if (spec.id === 'truck' || spec.id === 'bus') {
      // Heavy-duty deep-dish commercial steel wheel disc with raised lug ring
      const steelDisc = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rimRadius * 0.96, rimRadius * 0.88, 0.045, 24)),
        rimAlloyMat
      );
      steelDisc.rotation.z = Math.PI / 2;
      steelDisc.position.x = faceX - outSign * 0.05;
      spinGroup.add(steelDisc);
      for (let s = 0; s < 8; s++) {
        const a = (s / 8) * Math.PI * 2;
        const vent = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rimRadius * 0.11, rimRadius * 0.11, 0.055, 10)),
          trimDarkMat
        );
        vent.rotation.z = Math.PI / 2;
        vent.position.set(
          faceX - outSign * 0.048,
          Math.cos(a) * rimRadius * 0.62,
          Math.sin(a) * rimRadius * 0.62
        );
        spinGroup.add(vent);
      }
    } else if (d.isClassic) {
      // Iconic vintage chrome deep-dish hubcap + radial chrome fins
      const dish = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rimRadius * 0.92, rimRadius * 0.72, 0.05, 24)),
        chromeMat
      );
      dish.rotation.z = Math.PI / 2;
      dish.position.x = faceX - outSign * 0.025;
      spinGroup.add(dish);
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(rimRadius * 0.36, 16, 10)),
        chromeMat
      );
      dome.scale.set(0.32, 1, 1);
      dome.position.x = faceX + outSign * 0.01;
      spinGroup.add(dome);
    } else {
      // Sedan/Hatchback: sleek 10-spoke machined alloy | SUV/Pickup/Armored: rugged 6-thick-spoke off-road rim
      const spokeCount = isUtilityStyle ? 6 : 10;
      const spokeWidth = isUtilityStyle ? 0.062 : 0.032;
      for (let s = 0; s < spokeCount; s++) {
        const a = (s / spokeCount) * Math.PI * 2;
        const spoke = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.028, rimRadius * 0.9, spokeWidth)),
          rimAlloyMat
        );
        spoke.position.set(
          faceX - outSign * 0.014,
          Math.cos(a) * rimRadius * 0.48,
          Math.sin(a) * rimRadius * 0.48
        );
        spoke.rotation.x = a;
        spinGroup.add(spoke);
      }
    }

    // Center hub cap + 5 metallic lug bolts
    const lugCount = spec.id === 'truck' || spec.id === 'bus' ? 8 : 5;
    for (let l = 0; l < lugCount; l++) {
      const a = (l / lugCount) * Math.PI * 2;
      const lug = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 8)),
        chromeMat
      );
      lug.rotation.z = Math.PI / 2;
      lug.position.set(
        faceX + outSign * 0.006,
        Math.cos(a) * rimRadius * 0.24,
        Math.sin(a) * rimRadius * 0.24
      );
      spinGroup.add(lug);
    }

    const hubCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(rimRadius * 0.22, rimRadius * 0.22, 0.045, 18)),
      isSportStyle || spec.id === 'armored' ? glossBlackMat : chromeMat
    );
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.x = faceX - outSign * 0.005;
    spinGroup.add(hubCap);

    const rotor = new THREE.Mesh(rotorGeo, brakeDiscMat);
    rotor.position.x = wc.isLeft ? -d.wheelWidth * 0.14 : d.wheelWidth * 0.14;
    spinGroup.add(rotor);
    wRoot.add(spinGroup);

    // Brake Caliper (fixed to steering knuckle)
    const caliperMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, rimRadius * 0.48, rimRadius * 0.34)),
      caliperMat
    );
    caliperMesh.position.set(
      wc.isLeft ? -d.wheelWidth * 0.16 : d.wheelWidth * 0.16,
      0.04,
      -rimRadius * 0.62
    );
    wRoot.add(caliperMesh);

    // Coilover Suspension Strut & Control Arm (clamped strictly under fender/quarter arch top!)
    const isFrontWheel = wc.id === 'FL' || wc.id === 'FR';
    const strutAvailH = THREE.MathUtils.clamp(
      (isFrontWheel ? frontStrutTopLimitY : rearStrutTopLimitY) - wheelInitY,
      0.18,
      0.38
    );
    const strutMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.04, 0.04, strutAvailH, 10)),
      coilSpringMat
    );
    strutMesh.position.set(wc.isLeft ? -0.18 : 0.18, strutAvailH * 0.5 + 0.015, 0);
    strutMesh.rotation.z = wc.isLeft ? -0.16 : 0.16;
    wRoot.add(strutMesh);

    const armMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.045, 0.12)),
      chassisSteelMat
    );
    armMesh.position.set(wc.isLeft ? -0.22 : 0.22, -0.02, 0);
    wRoot.add(armMesh);

    const wishbone = buildWishboneSuspension(
      root,
      new THREE.Vector3(wc.x, wheelInitY, wc.z),
      wc.isLeft,
      wc.id === 'FL' || wc.id === 'FR',
      disposables
    );

    root.add(wRoot);
    wheels.push({
      id: wc.id,
      root: wRoot,
      spinGroup,
      caliperMesh,
      strutMesh,
      tireMesh,
      upperArmMesh: wishbone.upperArmMesh,
      lowerArmMesh: wishbone.lowerArmMesh,
      brokenDroopRad: 0,
      detached: false,
    });
  }

  // Stage 03 & Stage 06 AAA mechanical details (engine bay, underbody, EPDM seals, wipers, dashboard gauges, seatbelt dummy)
  const { engineVibGroup, lodDetailGroup } = buildEngineBayAndUnderbody(spec, root, disposables);
  const { wiperGroups, speedoNeedle, tachNeedle, seatbeltMesh, dummyTorsoGroup } =
    buildExteriorSealsAndAnimatedCabin(spec, root, disposables);

  // Grounded vehicle-footprint ambient occlusion contact shadow (mounted flat in world space by VehicleInstance)
  const contactShadowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(d.width * 1.38, d.length * 1.18)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    )
  );
  contactShadowMesh.rotation.order = 'YXZ';
  contactShadowMesh.rotation.x = -Math.PI / 2;
  contactShadowMesh.position.set(0, 0.018, 0);
  contactShadowMesh.renderOrder = 2;

  // Attach SoftBodyDeformer X-Ray wireframe group to vehicle root
  root.add(deformer.debugGroup);

  // Guarantee EVERY mesh using paintMaterial has a valid aDamage vertex attribute
  // (covers non-lattice painted trim like fender flares, mirror caps, handles, wind fairings)
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (m.material === paintMaterial) {
        const posAttr = m.geometry.getAttribute('position');
        if (posAttr && !m.geometry.getAttribute('aDamage')) {
          m.geometry.setAttribute('aDamage', new THREE.BufferAttribute(new Float32Array(posAttr.count), 1));
        }
      }
    }
  });

  enableShadows(root);
  windshieldMesh.castShadow = false;
  sideGlassMeshes.forEach((m) => (m.castShadow = false));
  contactShadowMesh.castShadow = false;
  contactShadowMesh.receiveShadow = false;

  const setPaintColor = (hex: string, metalness: number, roughness: number) => {
    paintMaterial.color.set(hex);
    paintMaterial.metalness = metalness;
    paintMaterial.roughness = Math.max(0.18, roughness);
  };

  const setStressVisualization = (enabled: boolean) => {
    deformer.debugGroup.visible = enabled;
    paintMaterial.opacity = enabled ? 0.42 : 1.0;
    paintMaterial.transparent = enabled;
    paintMaterial.needsUpdate = true;
  };

  const updateLod = (camera: THREE.Camera) => {
    lodDetailGroup.update(camera);
  };

  return {
    root,
    chassisGroup: root,
    disposables,
    paintMaterial,
    glassMaterial,
    windshieldMaterial,
    headlightMat,
    taillightMat,
    leftIndicatorMat,
    rightIndicatorMat,
    headlightSpotL,
    headlightSpotR,
    steeringWheelGroup,
    engineVibGroup,
    wiperGroups,
    speedoNeedle,
    tachNeedle,
    seatbeltMesh,
    dummyTorsoGroup,
    airbagDriverMesh,
    airbagPassengerMesh,
    dummyHeadGroup,
    contactShadowMesh,
    lodGroup: lodDetailGroup,
    wheels,
    detachables,
    windshieldMesh,
    sideGlassMeshes,
    updateLod,
    setPaintColor,
    setStressVisualization,
    dispose: () => {
      disposables.forEach((dObj) => dObj.dispose());
    },
  };
}
