import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { ContactPointImpulse } from './physicsArchitecture';

const MAX_COLLIDER_SEGMENTS = 1800;
const MAX_VECTOR_SEGMENTS = 640;
const CONTACT_TTL_SEC = 0.75;

interface StoredContactMarker {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  impulseNs: number;
  createdAtSec: number;
}

const BOX_EDGES: readonly [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const UNIT_CORNERS: readonly [number, number, number][] = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];

/**
 * Zero-GC Three.js 3D Physics Debug Visualizer.
 * Renders live Rapier compound colliders (color-coded by deformation zone),
 * Center-of-Gravity axes, velocity vectors, and decaying per-contact-point
 * collision impulse arrows directly from the live physics world.
 */
export class PhysicsDebugOverlay {
  public readonly group = new THREE.Group();
  private visible = false;

  private readonly colliderGeo: THREE.BufferGeometry;
  private readonly colliderMat: THREE.LineBasicMaterial;
  private readonly colliderLines: THREE.LineSegments;
  private readonly colliderPositions: Float32Array;
  private readonly colliderColors: Float32Array;

  private readonly vectorGeo: THREE.BufferGeometry;
  private readonly vectorMat: THREE.LineBasicMaterial;
  private readonly vectorLines: THREE.LineSegments;
  private readonly vectorPositions: Float32Array;
  private readonly vectorColors: Float32Array;

  private readonly contactMarkers: StoredContactMarker[] = [];

  // Reusable math scratchpad (zero per-frame heap allocation)
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpCorners: THREE.Vector3[] = Array.from({ length: 8 }, () => new THREE.Vector3());
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpAxis = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.group.name = 'PhysicsDebugOverlay';
    this.group.visible = false;

    this.colliderPositions = new Float32Array(MAX_COLLIDER_SEGMENTS * 2 * 3);
    this.colliderColors = new Float32Array(MAX_COLLIDER_SEGMENTS * 2 * 3);
    this.colliderGeo = new THREE.BufferGeometry();
    this.colliderGeo.setAttribute('position', new THREE.BufferAttribute(this.colliderPositions, 3));
    this.colliderGeo.setAttribute('color', new THREE.BufferAttribute(this.colliderColors, 3));
    this.colliderGeo.setDrawRange(0, 0);
    this.colliderMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthTest: true,
    });
    this.colliderLines = new THREE.LineSegments(this.colliderGeo, this.colliderMat);
    this.colliderLines.frustumCulled = false;
    this.group.add(this.colliderLines);

    this.vectorPositions = new Float32Array(MAX_VECTOR_SEGMENTS * 2 * 3);
    this.vectorColors = new Float32Array(MAX_VECTOR_SEGMENTS * 2 * 3);
    this.vectorGeo = new THREE.BufferGeometry();
    this.vectorGeo.setAttribute('position', new THREE.BufferAttribute(this.vectorPositions, 3));
    this.vectorGeo.setAttribute('color', new THREE.BufferAttribute(this.vectorColors, 3));
    this.vectorGeo.setDrawRange(0, 0);
    this.vectorMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    });
    this.vectorLines = new THREE.LineSegments(this.vectorGeo, this.vectorMat);
    this.vectorLines.frustumCulled = false;
    this.vectorLines.renderOrder = 999;
    this.group.add(this.vectorLines);

    scene.add(this.group);
  }

  public setVisible(enabled: boolean): void {
    this.visible = enabled;
    this.group.visible = enabled;
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public clearContacts(): void {
    this.contactMarkers.length = 0;
  }

  public recordContactImpulses(impulses: ContactPointImpulse[], simTimeSec: number): void {
    for (const imp of impulses) {
      if (imp.totalImpulseNs < 80) continue;
      if (this.contactMarkers.length >= 64) {
        this.contactMarkers.shift();
      }
      this.contactMarkers.push({
        point: imp.worldPoint.clone(),
        normal: imp.inwardNormal.clone(),
        impulseNs: imp.totalImpulseNs,
        createdAtSec: simTimeSec,
      });
    }
  }

  /**
   * Rebuilds wireframe vertex buffers from live Rapier colliders, vehicle CoGs,
   * and recent contact-point impulse vectors.
   */
  public update(
    world: RAPIER.World,
    colliderRoleMap: Map<number, string>,
    vehicleBodies: RAPIER.RigidBody[],
    simTimeSec: number
  ): void {
    // Prune expired contact markers even when hidden so memory stays bounded
    while (
      this.contactMarkers.length > 0 &&
      simTimeSec - this.contactMarkers[0].createdAtSec > CONTACT_TTL_SEC
    ) {
      this.contactMarkers.shift();
    }

    if (!this.visible) return;

    let colVert = 0;
    const pushColSeg = (a: THREE.Vector3, b: THREE.Vector3, r: number, g: number, bl: number) => {
      if (colVert + 2 > MAX_COLLIDER_SEGMENTS * 2) return;
      const o1 = colVert * 3;
      this.colliderPositions[o1] = a.x;
      this.colliderPositions[o1 + 1] = a.y;
      this.colliderPositions[o1 + 2] = a.z;
      this.colliderColors[o1] = r;
      this.colliderColors[o1 + 1] = g;
      this.colliderColors[o1 + 2] = bl;

      const o2 = (colVert + 1) * 3;
      this.colliderPositions[o2] = b.x;
      this.colliderPositions[o2 + 1] = b.y;
      this.colliderPositions[o2 + 2] = b.z;
      this.colliderColors[o2] = r;
      this.colliderColors[o2 + 1] = g;
      this.colliderColors[o2 + 2] = bl;
      colVert += 2;
    };

    world.forEachCollider((col) => {
      const shapeType = col.shapeType();
      const t = col.translation();
      const rot = col.rotation();

      // Skip huge ground slabs so the viewport remains clean and readable
      if (shapeType === RAPIER.ShapeType.Cuboid) {
        const he = col.halfExtents();
        if (!he || he.x > 40 || he.z > 40) return;

        const role = colliderRoleMap.get(col.handle) ?? 'obstacle';
        let r = 0.94, g = 0.27, b = 0.27; // obstacle red
        if (role === 'frontCrumple') {
          r = 0.96; g = 0.62; b = 0.04; // amber
        } else if (role === 'centerTub') {
          r = 0.13; g = 0.83; b = 0.93; // cyan safety cell
        } else if (role === 'rearCrumple') {
          r = 0.06; g = 0.73; b = 0.51; // emerald
        } else if (role === 'cabinUpper') {
          r = 0.22; g = 0.74; b = 0.97; // sky
        } else if (role === 'debris') {
          r = 0.75; g = 0.52; b = 0.99; // purple
        }

        this.tmpPos.set(t.x, t.y, t.z);
        this.tmpQuat.set(rot.x, rot.y, rot.z, rot.w);

        for (let i = 0; i < 8; i++) {
          const [sx, sy, sz] = UNIT_CORNERS[i];
          this.tmpCorners[i]
            .set(sx * he.x, sy * he.y, sz * he.z)
            .applyQuaternion(this.tmpQuat)
            .add(this.tmpPos);
        }
        for (const [ia, ib] of BOX_EDGES) {
          pushColSeg(this.tmpCorners[ia], this.tmpCorners[ib], r, g, b);
        }
      } else if (shapeType === RAPIER.ShapeType.Cylinder) {
        const rad = col.radius();
        const hh = col.halfHeight();
        this.tmpPos.set(t.x, t.y, t.z);
        this.tmpQuat.set(rot.x, rot.y, rot.z, rot.w);
        const segs = 12;
        const r = 0.98, g = 0.45, b = 0.09;
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          // Top ring
          this.tmpA.set(Math.cos(a0) * rad, hh, Math.sin(a0) * rad).applyQuaternion(this.tmpQuat).add(this.tmpPos);
          this.tmpB.set(Math.cos(a1) * rad, hh, Math.sin(a1) * rad).applyQuaternion(this.tmpQuat).add(this.tmpPos);
          pushColSeg(this.tmpA, this.tmpB, r, g, b);
          // Bottom ring
          this.tmpA.set(Math.cos(a0) * rad, -hh, Math.sin(a0) * rad).applyQuaternion(this.tmpQuat).add(this.tmpPos);
          this.tmpB.set(Math.cos(a1) * rad, -hh, Math.sin(a1) * rad).applyQuaternion(this.tmpQuat).add(this.tmpPos);
          pushColSeg(this.tmpA, this.tmpB, r, g, b);
          // Vertical ribs every 3rd segment
          if (i % 3 === 0) {
            this.tmpA.set(Math.cos(a0) * rad, -hh, Math.sin(a0) * rad).applyQuaternion(this.tmpQuat).add(this.tmpPos);
            this.tmpB.set(Math.cos(a0) * rad, hh, Math.sin(a0) * rad).applyQuaternion(this.tmpQuat).add(this.tmpPos);
            pushColSeg(this.tmpA, this.tmpB, r, g, b);
          }
        }
      }
    });

    this.colliderGeo.setDrawRange(0, colVert);
    (this.colliderGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.colliderGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

    // Vectors: CoG crosshairs + velocity vectors + contact-point impulse normals
    let vecVert = 0;
    const pushVecSeg = (a: THREE.Vector3, b: THREE.Vector3, r: number, g: number, bl: number) => {
      if (vecVert + 2 > MAX_VECTOR_SEGMENTS * 2) return;
      const o1 = vecVert * 3;
      this.vectorPositions[o1] = a.x;
      this.vectorPositions[o1 + 1] = a.y;
      this.vectorPositions[o1 + 2] = a.z;
      this.vectorColors[o1] = r;
      this.vectorColors[o1 + 1] = g;
      this.vectorColors[o1 + 2] = bl;

      const o2 = (vecVert + 1) * 3;
      this.vectorPositions[o2] = b.x;
      this.vectorPositions[o2 + 1] = b.y;
      this.vectorPositions[o2 + 2] = b.z;
      this.vectorColors[o2] = r;
      this.vectorColors[o2 + 1] = g;
      this.vectorColors[o2 + 2] = bl;
      vecVert += 2;
    };

    for (const rb of vehicleBodies) {
      const com = rb.worldCom();
      const rot = rb.rotation();
      this.tmpPos.set(com.x, com.y, com.z);
      this.tmpQuat.set(rot.x, rot.y, rot.z, rot.w);

      // Local principal axes at Center of Gravity (0.45 m arms)
      this.tmpAxis.set(0.45, 0, 0).applyQuaternion(this.tmpQuat).add(this.tmpPos);
      pushVecSeg(this.tmpPos, this.tmpAxis, 1, 0.25, 0.25); // X red
      this.tmpAxis.set(0, 0.45, 0).applyQuaternion(this.tmpQuat).add(this.tmpPos);
      pushVecSeg(this.tmpPos, this.tmpAxis, 0.25, 1, 0.35); // Y green
      this.tmpAxis.set(0, 0, 0.55).applyQuaternion(this.tmpQuat).add(this.tmpPos);
      pushVecSeg(this.tmpPos, this.tmpAxis, 0.25, 0.65, 1); // Z blue

      // Linear velocity vector from CoG
      const lv = rb.linvel();
      const speed = Math.hypot(lv.x, lv.y, lv.z);
      if (speed > 0.35) {
        const scale = Math.min(2.6, speed * 0.12);
        this.tmpB.set(
          com.x + (lv.x / speed) * scale,
          com.y + (lv.y / speed) * scale,
          com.z + (lv.z / speed) * scale
        );
        pushVecSeg(this.tmpPos, this.tmpB, 0.13, 0.83, 0.93);
      }
    }

    // Contact-point markers & impulse vectors
    for (const m of this.contactMarkers) {
      const ageFrac = 1 - THREE.MathUtils.clamp((simTimeSec - m.createdAtSec) / CONTACT_TTL_SEC, 0, 1);
      const r = 1.0 * ageFrac;
      const g = (m.impulseNs > 6000 ? 0.25 : 0.72) * ageFrac;
      const b = 0.08 * ageFrac;

      // Small 3D contact cross (8 cm)
      const s = 0.08;
      this.tmpA.set(m.point.x - s, m.point.y, m.point.z);
      this.tmpB.set(m.point.x + s, m.point.y, m.point.z);
      pushVecSeg(this.tmpA, this.tmpB, r, g, b);
      this.tmpA.set(m.point.x, m.point.y - s, m.point.z);
      this.tmpB.set(m.point.x, m.point.y + s, m.point.z);
      pushVecSeg(this.tmpA, this.tmpB, r, g, b);
      this.tmpA.set(m.point.x, m.point.y, m.point.z - s);
      this.tmpB.set(m.point.x, m.point.y, m.point.z + s);
      pushVecSeg(this.tmpA, this.tmpB, r, g, b);

      // Scaled impulse vector (logarithmic length so small & massive impacts are both legible)
      const len = THREE.MathUtils.clamp(Math.log10(Math.max(10, m.impulseNs)) * 0.38, 0.25, 1.9);
      this.tmpB.copy(m.point).addScaledVector(m.normal, len);
      pushVecSeg(m.point, this.tmpB, 1.0, 0.85 * ageFrac, 0.15 * ageFrac);
    }

    this.vectorGeo.setDrawRange(0, vecVert);
    (this.vectorGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.vectorGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.group.removeFromParent();
    this.colliderGeo.dispose();
    this.colliderMat.dispose();
    this.vectorGeo.dispose();
    this.vectorMat.dispose();
  }
}
