import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

/**
 * Canonical fixed-timestep physics constants.
 * Strictly decoupled from rendering FPS and GraphicsPreset tiers so identical
 * scenarios produce identical simulation trajectories regardless of visual quality.
 */
export const FIXED_PHYSICS_DT = 1 / 60;
export const CANONICAL_PHYSICS_SUBSTEPS = 4; // 240 Hz internal Rapier + Pacejka solver
export const MIN_PHYSICS_SUBSTEPS = 2;
export const MAX_PHYSICS_SUBSTEPS = 8;
export const MAX_FIXED_STEPS_PER_FRAME = 4;
export const GRAVITY_MS2 = 9.80665;

/**
 * Configures Rapier's IntegrationParameters for deterministic, high-stability
 * high-speed crash resolution with CCD substeps and tight penetration tolerance.
 */
export function configureDeterministicSolver(world: RAPIER.World, subDt: number): void {
  const ip = world.integrationParameters;
  ip.dt = subDt;
  ip.numSolverIterations = 8;
  ip.numInternalPgsIterations = 2;
  ip.maxCcdSubsteps = 4;
  ip.normalizedAllowedLinearError = 0.002;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) used in place of Math.random()
 * for debris tumble perturbations so repeated scenario runs are reproducible.
 */
export class DeterministicRng {
  private state: number;

  constructor(seed = 0x51a7c0de) {
    this.state = seed >>> 0;
  }

  public reseed(seed: number): void {
    this.state = (seed >>> 0) || 0x51a7c0de;
  }

  public next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public signed(amplitude: number): number {
    return (this.next() * 2 - 1) * amplitude;
  }

  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
}

export interface BodyKinematics {
  massKg: number;
  linVel: THREE.Vector3;
  angVel: THREE.Vector3;
  speedMs: number;
  linearMomentum: THREE.Vector3;
  linearMomentumMag: number; // kg·m/s (N·s)
  angularMomentum: THREE.Vector3;
  angularMomentumMag: number; // N·m·s
  translationalKeJ: number; // Joules
  rotationalKeJ: number; // Joules
  totalKeJ: number; // Joules
  principalInertia: THREE.Vector3;
  worldCom: THREE.Vector3;
}

const _tmpQuat = new THREE.Quaternion();
const _tmpInvQuat = new THREE.Quaternion();
const _tmpLocalOmega = new THREE.Vector3();
const _tmpLocalL = new THREE.Vector3();

/**
 * Computes exact rigid-body linear momentum, angular momentum (using rotated
 * principal inertia tensor), and translational + rotational kinetic energy.
 */
export function computeBodyKinematics(
  body: RAPIER.RigidBody,
  out?: BodyKinematics
): BodyKinematics {
  const massKg = Math.max(body.mass(), 1e-6);
  const lv = body.linvel();
  const av = body.angvel();
  const rot = body.rotation();
  const pi = body.principalInertia();
  const com = body.worldCom();

  const target: BodyKinematics = out ?? {
    massKg: 0,
    linVel: new THREE.Vector3(),
    angVel: new THREE.Vector3(),
    speedMs: 0,
    linearMomentum: new THREE.Vector3(),
    linearMomentumMag: 0,
    angularMomentum: new THREE.Vector3(),
    angularMomentumMag: 0,
    translationalKeJ: 0,
    rotationalKeJ: 0,
    totalKeJ: 0,
    principalInertia: new THREE.Vector3(),
    worldCom: new THREE.Vector3(),
  };

  target.massKg = massKg;
  target.linVel.set(lv.x, lv.y, lv.z);
  target.angVel.set(av.x, av.y, av.z);
  target.speedMs = target.linVel.length();
  target.principalInertia.set(pi.x, pi.y, pi.z);
  target.worldCom.set(com.x, com.y, com.z);

  // p = m * v
  target.linearMomentum.copy(target.linVel).multiplyScalar(massKg);
  target.linearMomentumMag = target.linearMomentum.length();

  // Transform world angular velocity into body principal frame: w_local = q^-1 * w_world
  _tmpQuat.set(rot.x, rot.y, rot.z, rot.w).normalize();
  _tmpInvQuat.copy(_tmpQuat).invert();
  _tmpLocalOmega.copy(target.angVel).applyQuaternion(_tmpInvQuat);

  // L_local = I_principal * w_local
  _tmpLocalL.set(
    pi.x * _tmpLocalOmega.x,
    pi.y * _tmpLocalOmega.y,
    pi.z * _tmpLocalOmega.z
  );

  // L_world = q * L_local
  target.angularMomentum.copy(_tmpLocalL).applyQuaternion(_tmpQuat);
  target.angularMomentumMag = target.angularMomentum.length();

  // E_trans = 0.5 * m * |v|^2
  target.translationalKeJ = 0.5 * massKg * target.linVel.lengthSq();

  // E_rot = 0.5 * (Ix*wx^2 + Iy*wy^2 + Iz*wz^2)
  target.rotationalKeJ =
    0.5 *
    (pi.x * _tmpLocalOmega.x * _tmpLocalOmega.x +
      pi.y * _tmpLocalOmega.y * _tmpLocalOmega.y +
      pi.z * _tmpLocalOmega.z * _tmpLocalOmega.z);

  target.totalKeJ = target.translationalKeJ + target.rotationalKeJ;
  return target;
}

export interface ContactPointImpulse {
  worldPoint: THREE.Vector3;
  /** Unit normal pointing inward into the target body (direction of impulse on target) */
  inwardNormal: THREE.Vector3;
  normalImpulseNs: number;
  tangentImpulseNs: number;
  totalImpulseNs: number;
  penetrationDepthM: number;
  leverArm: THREE.Vector3;
  angularImpulseNms: THREE.Vector3;
  otherBodyHandle: number;
  colliderHandle: number;
}

/**
 * Deduplicates overlapping contact impulses reported across multiple compound
 * colliders on the same rigid body against the same colliding body within a
 * single physics substep. Prevents double-counting collision impulses.
 */
export class SubstepContactDeduplicator {
  private seenBuckets = new Set<string>();
  public deduplicatedCount = 0;

  public resetSubstep(): void {
    this.seenBuckets.clear();
  }

  /**
   * Returns true if this contact point is unique for this substep and registers it.
   * Spatial bucket size is 12 cm to merge adjacent compound-collider seam hits while
   * preserving distinct left/right or front/rear contact patches.
   */
  public tryRegister(
    targetBodyHandle: number,
    otherBodyHandle: number,
    worldPoint: THREE.Vector3
  ): boolean {
    const bx = Math.round(worldPoint.x * 8);
    const by = Math.round(worldPoint.y * 8);
    const bz = Math.round(worldPoint.z * 8);
    const key = `${targetBodyHandle}:${otherBodyHandle}:${bx}:${by}:${bz}`;
    if (this.seenBuckets.has(key)) {
      this.deduplicatedCount++;
      return false;
    }
    this.seenBuckets.add(key);
    return true;
  }
}

const _cPos = new THREE.Vector3();
const _cRot = new THREE.Quaternion();
const _cPt = new THREE.Vector3();
const _cNorm = new THREE.Vector3();
const _cImpulseVec = new THREE.Vector3();

/**
 * Extracts per-contact-point impulses from all active Rapier manifolds between
 * two colliders, respecting contact solver impulses when available and falling
 * back to penetration-weighted manifold decomposition without double counting.
 */
export function extractContactPointImpulses(
  world: RAPIER.World,
  col1: RAPIER.Collider,
  col2: RAPIER.Collider,
  totalForceMagnitudeN: number,
  totalForceDir: { x: number; y: number; z: number },
  subDt: number,
  targetIsCol1: boolean,
  targetBody: RAPIER.RigidBody,
  otherBodyHandle: number,
  deduplicator: SubstepContactDeduplicator
): ContactPointImpulse[] {
  const results: ContactPointImpulse[] = [];
  const targetHandle = targetBody.handle;
  const targetCol = targetIsCol1 ? col1 : col2;
  const com = targetBody.worldCom();
  const comVec = new THREE.Vector3(com.x, com.y, com.z);
  const eventImpulseBudgetNs = Math.max(0, totalForceMagnitudeN * subDt);

  const rawPoints: {
    worldPt: THREE.Vector3;
    inwardNorm: THREE.Vector3;
    solverNormalImp: number;
    solverTangentImp: number;
    penDepth: number;
  }[] = [];

  world.contactPair(col1, col2, (manifold, flipped) => {
    const numContacts = manifold.numContacts();
    const numSolver = manifold.numSolverContacts();
    const mNorm = manifold.normal();
    // Rapier manifold.normal() points from shape 1 toward shape 2 (when !flipped).
    // Inward normal into target body is +mNorm if target is col2 (!flipped), or -mNorm if target is col1 (!flipped).
    const sign = (targetIsCol1 ? -1 : 1) * (flipped ? -1 : 1);
    _cNorm.set(mNorm.x * sign, mNorm.y * sign, mNorm.z * sign);
    if (_cNorm.lengthSq() > 1e-8) {
      _cNorm.normalize();
    } else {
      _cNorm.set(totalForceDir.x, totalForceDir.y, totalForceDir.z);
      if (_cNorm.lengthSq() > 1e-8) _cNorm.normalize();
      else _cNorm.set(0, 0, -1);
    }

    const colT = targetCol.translation();
    const colR = targetCol.rotation();
    _cPos.set(colT.x, colT.y, colT.z);
    _cRot.set(colR.x, colR.y, colR.z, colR.w);

    if (numContacts > 0) {
      for (let i = 0; i < numContacts; i++) {
        // Use solverContactPoint when index matches, else transform localContactPoint
        let worldPt: THREE.Vector3;
        if (i < numSolver) {
          const sp = manifold.solverContactPoint(i);
          if (!sp) continue;
          worldPt = new THREE.Vector3(sp.x, sp.y, sp.z);
        } else {
          const lp = targetIsCol1
            ? manifold.localContactPoint1(i)
            : manifold.localContactPoint2(i);
          if (!lp) continue;
          _cPt.set(lp.x, lp.y, lp.z).applyQuaternion(_cRot).add(_cPos);
          worldPt = _cPt.clone();
        }

        const dist = manifold.contactDist(i);
        const penDepth = Math.max(0, -dist);
        const sNorm = Math.max(0, manifold.contactImpulse(i));
        const sTx = manifold.contactTangentImpulseX(i);
        const sTy = manifold.contactTangentImpulseY(i);
        const sTan = Math.hypot(sTx, sTy);

        rawPoints.push({
          worldPt,
          inwardNorm: _cNorm.clone(),
          solverNormalImp: sNorm,
          solverTangentImp: sTan,
          penDepth,
        });
      }
    } else if (numSolver > 0) {
      for (let i = 0; i < numSolver; i++) {
        const sp = manifold.solverContactPoint(i);
        if (!sp) continue;
        const penDepth = Math.max(0, -manifold.solverContactDist(i));
        rawPoints.push({
          worldPt: new THREE.Vector3(sp.x, sp.y, sp.z),
          inwardNorm: _cNorm.clone(),
          solverNormalImp: 0,
          solverTangentImp: 0,
          penDepth,
        });
      }
    }
  });

  if (rawPoints.length === 0) {
    // Fallback if contact separated between step and drain: use collider center
    const ct = targetCol.translation();
    const fallbackPt = new THREE.Vector3(ct.x, ct.y, ct.z);
    if (!deduplicator.tryRegister(targetHandle, otherBodyHandle, fallbackPt)) {
      return results;
    }
    const inwardNorm = new THREE.Vector3(
      totalForceDir.x * (targetIsCol1 ? 1 : -1),
      totalForceDir.y * (targetIsCol1 ? 1 : -1),
      totalForceDir.z * (targetIsCol1 ? 1 : -1)
    );
    if (inwardNorm.lengthSq() > 1e-8) inwardNorm.normalize();
    else inwardNorm.set(0, 0, -1);

    const lever = fallbackPt.clone().sub(comVec);
    _cImpulseVec.copy(inwardNorm).multiplyScalar(eventImpulseBudgetNs);
    const angImp = lever.clone().cross(_cImpulseVec);
    results.push({
      worldPoint: fallbackPt,
      inwardNormal: inwardNorm,
      normalImpulseNs: eventImpulseBudgetNs,
      tangentImpulseNs: 0,
      totalImpulseNs: eventImpulseBudgetNs,
      penetrationDepthM: 0,
      leverArm: lever,
      angularImpulseNms: angImp,
      otherBodyHandle,
      colliderHandle: targetCol.handle,
    });
    return results;
  }

  // Deduplicate contact points across compound collider seams on the same substep
  const uniquePoints = rawPoints.filter((pt) =>
    deduplicator.tryRegister(targetHandle, otherBodyHandle, pt.worldPt)
  );
  if (uniquePoints.length === 0) return results;

  // Normalize impulse distribution across unique points so total never exceeds measured contact impulse
  let sumSolverImp = 0;
  let sumWeights = 0;
  for (const pt of uniquePoints) {
    sumSolverImp += pt.solverNormalImp;
    sumWeights += Math.max(0.002, pt.penDepth);
  }

  const useSolverRatio = sumSolverImp > 1e-3;
  // Cap total distributed impulse by the event budget (or solver sum if event budget is tiny)
  const totalNormalBudget =
    eventImpulseBudgetNs > 1e-3
      ? useSolverRatio
        ? Math.min(sumSolverImp, eventImpulseBudgetNs)
        : eventImpulseBudgetNs
      : sumSolverImp;

  for (const pt of uniquePoints) {
    const share = useSolverRatio
      ? pt.solverNormalImp / sumSolverImp
      : Math.max(0.002, pt.penDepth) / sumWeights;

    const normalImpulseNs = totalNormalBudget * share;
    const tangentImpulseNs = useSolverRatio
      ? pt.solverTangentImp * (totalNormalBudget / Math.max(sumSolverImp, 1e-6))
      : 0;
    const totalImpulseNs = Math.hypot(normalImpulseNs, tangentImpulseNs);
    if (totalImpulseNs < 1e-3) continue;

    const lever = pt.worldPt.clone().sub(comVec);
    _cImpulseVec.copy(pt.inwardNorm).multiplyScalar(normalImpulseNs);
    const angImp = lever.clone().cross(_cImpulseVec);

    results.push({
      worldPoint: pt.worldPt,
      inwardNormal: pt.inwardNorm,
      normalImpulseNs,
      tangentImpulseNs,
      totalImpulseNs,
      penetrationDepthM: pt.penDepth,
      leverArm: lever,
      angularImpulseNms: angImp,
      otherBodyHandle,
      colliderHandle: targetCol.handle,
    });
  }

  return results;
}

/**
 * SAE J211-inspired 10 ms sliding-window accelerometer measured over actual
 * high-frequency physics substeps. Produces physically faithful G-force readings
 * independent of rendering FPS and without artificial pulse-duration fabrication.
 */
export class CrashAccelerometer {
  private readonly windowSec: number;
  private readonly samples: { dt: number; dvx: number; dvy: number; dvz: number }[] = [];
  private windowTime = 0;
  private sumDvx = 0;
  private sumDvy = 0;
  private sumDvz = 0;

  public currentG = 0;
  public peakG = 0;
  public longitudinalG = 0;
  public lateralG = 0;
  public verticalG = 0;

  constructor(windowSec = 0.01) {
    this.windowSec = windowSec;
  }

  public reset(): void {
    this.samples.length = 0;
    this.windowTime = 0;
    this.sumDvx = 0;
    this.sumDvy = 0;
    this.sumDvz = 0;
    this.currentG = 0;
    this.peakG = 0;
    this.longitudinalG = 0;
    this.lateralG = 0;
    this.verticalG = 0;
  }

  /**
   * Feeds a single physics substep velocity delta into the 10 ms sliding window.
   * Transforms world delta-V into chassis local frame for longitudinal/lateral/vertical Gs.
   */
  public pushSubstep(
    subDt: number,
    preVel: THREE.Vector3,
    postVel: THREE.Vector3,
    bodyRot: { x: number; y: number; z: number; w: number }
  ): number {
    if (subDt <= 1e-6) return this.currentG;

    // World velocity change excluding gravity free-fall (specific force felt by an accelerometer)
    const dvx = postVel.x - preVel.x;
    const dvy = postVel.y - preVel.y + GRAVITY_MS2 * subDt;
    const dvz = postVel.z - preVel.z;

    this.samples.push({ dt: subDt, dvx, dvy, dvz });
    this.windowTime += subDt;
    this.sumDvx += dvx;
    this.sumDvy += dvy;
    this.sumDvz += dvz;

    while (this.samples.length > 1 && this.windowTime - this.samples[0].dt >= this.windowSec) {
      const oldest = this.samples.shift()!;
      this.windowTime -= oldest.dt;
      this.sumDvx -= oldest.dvx;
      this.sumDvy -= oldest.dvy;
      this.sumDvz -= oldest.dvz;
    }

    const invDenom = 1 / Math.max(this.windowTime, subDt);
    const ax = this.sumDvx * invDenom;
    const ay = this.sumDvy * invDenom - GRAVITY_MS2; // remove 1g static gravity baseline for crash G
    const az = this.sumDvz * invDenom;

    // Transform into vehicle local frame
    _tmpQuat.set(bodyRot.x, bodyRot.y, bodyRot.z, bodyRot.w).normalize();
    _tmpInvQuat.copy(_tmpQuat).invert();
    _tmpLocalOmega.set(ax, ay, az).applyQuaternion(_tmpInvQuat);

    this.lateralG = _tmpLocalOmega.x / GRAVITY_MS2;
    this.verticalG = _tmpLocalOmega.y / GRAVITY_MS2;
    this.longitudinalG = _tmpLocalOmega.z / GRAVITY_MS2;

    const totalG = Math.hypot(this.lateralG, this.verticalG, this.longitudinalG);
    this.currentG = totalG;
    if (totalG > this.peakG) {
      this.peakG = totalG;
    }
    return totalG;
  }
}

/**
 * Energy conservation and plastic rebound coupling guard.
 * 1) Prevents Rapier Baumgarte depenetration from artificially injecting kinetic energy
 *    during an unpowered impact (strictly enforcing E_post <= E_pre).
 * 2) Couplers XPBD plastic crush work back into the rigid body by damping unrealistic
 *    elastic bounce-back velocity along the inward collision normal.
 */
export function enforceImpactEnergyAndPlasticCoupling(
  body: RAPIER.RigidBody,
  preKin: BodyKinematics,
  plasticWorkJ: number,
  avgInwardNormal: THREE.Vector3 | null,
  hasExternalDrivingForce: boolean,
  allowDynamicEnergyTransfer = false
): { energyClamped: boolean; reboundDampedJ: number } {
  const postKin = computeBodyKinematics(body);
  let energyClamped = false;
  let reboundDampedJ = 0;

  // 1) Plastic crush rebound damping: when structural metal yields plastically on static impact,
  //    cancel artificial rigid-body elastic rebound along the collision normal.
  if (
    !allowDynamicEnergyTransfer &&
    plasticWorkJ > 120 &&
    avgInwardNormal &&
    avgInwardNormal.lengthSq() > 0.25
  ) {
    const norm = avgInwardNormal.clone().normalize();
    const vPost = postKin.linVel;
    const vRebound = vPost.dot(norm); // positive = bouncing back away from barrier

    if (vRebound > 0.2) {
      // Energy currently sitting in rebound along the normal
      const reboundKeJ = 0.5 * postKin.massKg * vRebound * vRebound;
      const absorbFrac = THREE.MathUtils.clamp(
        plasticWorkJ / Math.max(plasticWorkJ + reboundKeJ * 0.65, 1),
        0.25,
        0.86
      );
      const dvCancel = vRebound * absorbFrac;
      const newVx = vPost.x - norm.x * dvCancel;
      const newVy = vPost.y - norm.y * dvCancel * 0.65;
      const newVz = vPost.z - norm.z * dvCancel;

      const keBefore = postKin.translationalKeJ;
      body.setLinvel({ x: newVx, y: newVy, z: newVz }, true);
      const keAfter = 0.5 * postKin.massKg * (newVx * newVx + newVy * newVy + newVz * newVz);
      reboundDampedJ = Math.max(0, keBefore - keAfter);

      const av = postKin.angVel;
      const angDamp = 1 - absorbFrac * 0.16;
      body.setAngvel({ x: av.x * angDamp, y: av.y * angDamp, z: av.z * angDamp }, true);
    }
  }

  // 2) Strict energy creation guard during unpowered static-barrier collision substeps
  //    (disabled when receiving real momentum transfer from another moving dynamic vehicle)
  if (!hasExternalDrivingForce && !allowDynamicEnergyTransfer) {
    const updatedPost = computeBodyKinematics(body);
    const maxAllowedKeJ = preKin.totalKeJ + 25;
    if (updatedPost.totalKeJ > maxAllowedKeJ && updatedPost.totalKeJ > 50) {
      const scale = Math.sqrt(Math.max(0, preKin.totalKeJ) / updatedPost.totalKeJ);
      body.setLinvel(
        {
          x: updatedPost.linVel.x * scale,
          y: updatedPost.linVel.y * scale,
          z: updatedPost.linVel.z * scale,
        },
        true
      );
      body.setAngvel(
        {
          x: updatedPost.angVel.x * scale,
          y: updatedPost.angVel.y * scale,
          z: updatedPost.angVel.z * scale,
        },
        true
      );
      energyClamped = true;
    }
  }

  return { energyClamped, reboundDampedJ };
}

/**
 * Lightweight rolling profiler measuring real CPU time spent inside the
 * fixed-timestep physics loop, Rapier solver, and XPBD structural deformer.
 */
export class PhysicsProfiler {
  private physicsStepMsAvg = 0;
  private rapierStepMsAvg = 0;
  private xpbdStepMsAvg = 0;
  public lastSubstepsPerFrame = 0;
  public droppedStepsTotal = 0;
  public activeContactPoints = 0;
  public deduplicatedContactsTotal = 0;
  public energyClampCount = 0;

  public reset(): void {
    this.physicsStepMsAvg = 0;
    this.rapierStepMsAvg = 0;
    this.xpbdStepMsAvg = 0;
    this.lastSubstepsPerFrame = 0;
    this.droppedStepsTotal = 0;
    this.activeContactPoints = 0;
    this.deduplicatedContactsTotal = 0;
    this.energyClampCount = 0;
  }

  public recordFrame(
    physicsMs: number,
    rapierMs: number,
    xpbdMs: number,
    substepsRun: number,
    droppedSteps: number,
    activeContacts: number,
    deduplicatedTotal: number
  ): void {
    const alpha = 0.14;
    this.physicsStepMsAvg =
      this.physicsStepMsAvg === 0 ? physicsMs : this.physicsStepMsAvg * (1 - alpha) + physicsMs * alpha;
    this.rapierStepMsAvg =
      this.rapierStepMsAvg === 0 ? rapierMs : this.rapierStepMsAvg * (1 - alpha) + rapierMs * alpha;
    this.xpbdStepMsAvg =
      this.xpbdStepMsAvg === 0 ? xpbdMs : this.xpbdStepMsAvg * (1 - alpha) + xpbdMs * alpha;
    this.lastSubstepsPerFrame = substepsRun;
    this.droppedStepsTotal += droppedSteps;
    this.activeContactPoints = activeContacts;
    this.deduplicatedContactsTotal = deduplicatedTotal;
  }

  public getSnapshot(world: RAPIER.World, substeps: number) {
    let rigidBodyCount = 0;
    let ccdBodyCount = 0;
    world.forEachRigidBody((rb) => {
      rigidBodyCount++;
      if (rb.isCcdEnabled()) ccdBodyCount++;
    });

    let colliderCount = 0;
    world.forEachCollider(() => {
      colliderCount++;
    });

    return {
      fixedHz: Math.round(1 / FIXED_PHYSICS_DT),
      substepHz: Math.round((1 / FIXED_PHYSICS_DT) * substeps),
      physicsStepMs: Number(this.physicsStepMsAvg.toFixed(2)),
      rapierStepMs: Number(this.rapierStepMsAvg.toFixed(2)),
      xpbdStepMs: Number(this.xpbdStepMsAvg.toFixed(2)),
      substepsPerFrame: this.lastSubstepsPerFrame,
      droppedSteps: this.droppedStepsTotal,
      rigidBodyCount,
      colliderCount,
      ccdBodyCount,
      activeContactPoints: this.activeContactPoints,
      deduplicatedContacts: this.deduplicatedContactsTotal,
      energyClampCount: this.energyClampCount,
    };
  }
}
