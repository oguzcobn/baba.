import * as THREE from 'three';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { ADBOARD_COR, GOALPOST_COR, GOALPOST_RADIUS_M, PLAYER_COR } from './PhysicsConstants';

export type CollisionKind = 'ground' | 'goalpost' | 'crossbar' | 'net' | 'player' | 'adboard';

export interface CapsuleCollider {
  id: string;
  kind: 'goalpost' | 'crossbar' | 'player';
  a: THREE.Vector3;
  b: THREE.Vector3;
  radius: number;
  restitution: number;
  /** Optional linear velocity of moving collider (e.g., player). */
  velocity?: THREE.Vector3;
}

export interface PlaneBoundCollider {
  id: string;
  kind: 'adboard';
  /** Outward-facing normal pointing back into the arena. */
  normal: THREE.Vector3;
  /** Point on the plane. */
  point: THREE.Vector3;
  /** Maximum height of the board. */
  maxY: number;
  restitution: number;
}

export interface SweptHit {
  t: number; // Time of impact in [0, 1]
  point: THREE.Vector3; // Ball center at impact
  normal: THREE.Vector3; // Unit normal pushing ball away from obstacle
  kind: CollisionKind;
  colliderId: string;
  restitution: number;
  colliderVelocity?: THREE.Vector3;
}

const _d = new THREE.Vector3();
const _m = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _closest = new THREE.Vector3();

/**
 * Exact continuous swept sphere vs. capsule (line segment AB with radius segRadius).
 * Uses analytical quadratic TOI against the infinite cylinder + endcap spheres so fast
 * 38 m/s strikes cannot tunnel through 0.06 m goalposts or player capsules.
 */
export function sweepSphereCapsule(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  ballRadius: number,
  a: THREE.Vector3,
  b: THREE.Vector3,
  segRadius: number
): { t: number; normal: THREE.Vector3; hitCenter: THREE.Vector3 } | null {
  const R = ballRadius + segRadius;
  const R2 = R * R;

  _d.subVectors(p1, p0);
  _ab.subVectors(b, a);
  const abLenSq = _ab.lengthSq();

  // Degenerate segment -> sphere-vs-sphere sweep
  if (abLenSq < 1e-8) {
    return sweepSpherePoint(p0, _d, a, R);
  }

  // Check if already overlapping at t = 0
  _m.subVectors(p0, a);
  const s0 = THREE.MathUtils.clamp(_m.dot(_ab) / abLenSq, 0, 1);
  _closest.copy(a).addScaledVector(_ab, s0);
  const distSq0 = p0.distanceToSquared(_closest);
  if (distSq0 <= R2) {
    const normal = p0.clone().sub(_closest);
    if (normal.lengthSq() < 1e-10) {
      normal.set(0, 1, 0);
    } else {
      normal.normalize();
    }
    // Only report if moving into the capsule or deeply overlapping
    if (_d.dot(normal) <= 0 || distSq0 < (R * 0.995) * (R * 0.995)) {
      return {
        t: 0,
        normal,
        hitCenter: _closest.clone().addScaledVector(normal, R + 1e-4),
      };
    }
    return null;
  }

  let bestT = Number.POSITIVE_INFINITY;
  let bestNormal: THREE.Vector3 | null = null;
  let bestCenter: THREE.Vector3 | null = null;

  // 1. Infinite cylinder intersection: |(m + t*d) - proj_ab(m + t*d)|^2 = R^2
  const mDotAb = _m.dot(_ab);
  const dDotAb = _d.dot(_ab);

  // Project perpendicular to ab
  const mx = _m.x - (mDotAb / abLenSq) * _ab.x;
  const my = _m.y - (mDotAb / abLenSq) * _ab.y;
  const mz = _m.z - (mDotAb / abLenSq) * _ab.z;

  const dx = _d.x - (dDotAb / abLenSq) * _ab.x;
  const dy = _d.y - (dDotAb / abLenSq) * _ab.y;
  const dz = _d.z - (dDotAb / abLenSq) * _ab.z;

  const qa = dx * dx + dy * dy + dz * dz;
  const qb = 2 * (mx * dx + my * dy + mz * dz);
  const qc = mx * mx + my * my + mz * mz - R2;

  if (qa > 1e-12) {
    const disc = qb * qb - 4 * qa * qc;
    if (disc >= 0) {
      const tCyl = (-qb - Math.sqrt(disc)) / (2 * qa);
      if (tCyl >= 0 && tCyl <= 1) {
        const s = (mDotAb + tCyl * dDotAb) / abLenSq;
        if (s >= 0 && s <= 1) {
          const hitCenter = p0.clone().addScaledVector(_d, tCyl);
          const axisPt = a.clone().addScaledVector(_ab, s);
          const normal = hitCenter.clone().sub(axisPt).normalize();
          if (_d.dot(normal) < 0) {
            bestT = tCyl;
            bestNormal = normal;
            bestCenter = hitCenter;
          }
        }
      }
    }
  }

  // 2. Endcap sphere checks at a and b
  for (const cap of [a, b]) {
    const hit = sweepSpherePoint(p0, _d, cap, R);
    if (hit && hit.t < bestT) {
      bestT = hit.t;
      bestNormal = hit.normal;
      bestCenter = hit.hitCenter;
    }
  }

  if (bestNormal && bestCenter && bestT <= 1) {
    return { t: bestT, normal: bestNormal, hitCenter: bestCenter };
  }
  return null;
}

function sweepSpherePoint(
  p0: THREE.Vector3,
  d: THREE.Vector3,
  center: THREE.Vector3,
  R: number
): { t: number; normal: THREE.Vector3; hitCenter: THREE.Vector3 } | null {
  const ox = p0.x - center.x;
  const oy = p0.y - center.y;
  const oz = p0.z - center.z;
  const a = d.lengthSq();
  const b = 2 * (ox * d.x + oy * d.y + oz * d.z);
  const c = ox * ox + oy * oy + oz * oz - R * R;

  if (c <= 0) {
    const normal = new THREE.Vector3(ox, oy, oz);
    if (normal.lengthSq() < 1e-10) normal.set(0, 1, 0);
    else normal.normalize();
    if (d.dot(normal) < 0) {
      return {
        t: 0,
        normal,
        hitCenter: center.clone().addScaledVector(normal, R + 1e-4),
      };
    }
    return null;
  }

  if (a < 1e-12) return null;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0 || t > 1) return null;
  const hitCenter = p0.clone().addScaledVector(d, t);
  const normal = hitCenter.clone().sub(center).normalize();
  if (d.dot(normal) >= 0) return null;
  return { t, normal, hitCenter };
}

/**
 * Swept sphere against an axis-aligned vertical advertising board plane.
 */
export function sweepSphereAdBoard(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  ballRadius: number,
  board: PlaneBoundCollider
): SweptHit | null {
  const d0 =
    (p0.x - board.point.x) * board.normal.x +
    (p0.y - board.point.y) * board.normal.y +
    (p0.z - board.point.z) * board.normal.z;
  const d1 =
    (p1.x - board.point.x) * board.normal.x +
    (p1.y - board.point.y) * board.normal.y +
    (p1.z - board.point.z) * board.normal.z;

  // Moving away from board
  if (d1 >= d0) return null;
  // Never reaches board surface
  if (d1 > ballRadius) return null;

  let t = 0;
  if (d0 > ballRadius) {
    t = (d0 - ballRadius) / Math.max(1e-8, d0 - d1);
  }
  t = THREE.MathUtils.clamp(t, 0, 1);

  const hitCenter = new THREE.Vector3().lerpVectors(p0, p1, t);
  if (hitCenter.y - ballRadius > board.maxY) return null;

  return {
    t,
    point: hitCenter,
    normal: board.normal.clone(),
    kind: 'adboard',
    colliderId: board.id,
    restitution: board.restitution,
  };
}

/**
 * Builds static stadium goalpost, crossbar, and advertising board colliders
 * matching ModernEuropeanStadium.ts geometry 1-to-1.
 */
export function buildStadiumColliders(dims: PitchDimensions): {
  capsules: CapsuleCollider[];
  adBoards: PlaneBoundCollider[];
} {
  const capsules: CapsuleCollider[] = [];
  const halfL = dims.playLength / 2;
  const halfGW = dims.goalWidth / 2;
  const gh = dims.goalHeight;

  for (const side of [-1, 1] as const) {
    const gx = side * halfL;
    const prefix = side === -1 ? 'west' : 'east';

    // Left vertical goalpost
    capsules.push({
      id: `${prefix}_post_left`,
      kind: 'goalpost',
      a: new THREE.Vector3(gx, 0, -halfGW),
      b: new THREE.Vector3(gx, gh, -halfGW),
      radius: GOALPOST_RADIUS_M,
      restitution: GOALPOST_COR,
    });

    // Right vertical goalpost
    capsules.push({
      id: `${prefix}_post_right`,
      kind: 'goalpost',
      a: new THREE.Vector3(gx, 0, halfGW),
      b: new THREE.Vector3(gx, gh, halfGW),
      radius: GOALPOST_RADIUS_M,
      restitution: GOALPOST_COR,
    });

    // Crossbar
    capsules.push({
      id: `${prefix}_crossbar`,
      kind: 'crossbar',
      a: new THREE.Vector3(gx, gh, -halfGW),
      b: new THREE.Vector3(gx, gh, halfGW),
      radius: GOALPOST_RADIUS_M,
      restitution: GOALPOST_COR,
    });
  }

  // Perimeter ad boards matching ModernEuropeanStadium positions
  const adBoards: PlaneBoundCollider[] = [
    {
      id: 'ad_north',
      kind: 'adboard',
      point: new THREE.Vector3(0, 0, -dims.playWidth / 2 - 2.79),
      normal: new THREE.Vector3(0, 0, 1),
      maxY: 0.9,
      restitution: ADBOARD_COR,
    },
    {
      id: 'ad_south',
      kind: 'adboard',
      point: new THREE.Vector3(0, 0, dims.playWidth / 2 + 2.79),
      normal: new THREE.Vector3(0, 0, -1),
      maxY: 0.6,
      restitution: ADBOARD_COR,
    },
    {
      id: 'ad_west',
      kind: 'adboard',
      point: new THREE.Vector3(-halfL - 3.49, 0, 0),
      normal: new THREE.Vector3(1, 0, 0),
      maxY: 0.9,
      restitution: ADBOARD_COR,
    },
    {
      id: 'ad_east',
      kind: 'adboard',
      point: new THREE.Vector3(halfL + 3.49, 0, 0),
      normal: new THREE.Vector3(-1, 0, 0),
      maxY: 0.6,
      restitution: ADBOARD_COR,
    },
  ];

  return { capsules, adBoards };
}

/**
 * Helper to construct a vertical player capsule collider from root world position.
 */
export function makePlayerCapsule(
  id: string,
  pos: THREE.Vector3,
  height = 1.8,
  radius = 0.34,
  velocity?: THREE.Vector3
): CapsuleCollider {
  return {
    id,
    kind: 'player',
    a: new THREE.Vector3(pos.x, radius, pos.z),
    b: new THREE.Vector3(pos.x, Math.max(radius + 0.1, height - radius), pos.z),
    radius,
    restitution: PLAYER_COR,
    velocity,
  };
}
