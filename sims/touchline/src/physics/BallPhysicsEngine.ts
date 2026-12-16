import * as THREE from 'three';
import { EventBus, GameEventMap } from '../core/EventBus';
import { DEFAULT_5V5_PITCH, PitchDimensions } from '../rendering/PitchMaterial';
import {
  AIR_DENSITY_KGPM3,
  BALL_AREA_M2,
  BALL_INERTIA_KGM2,
  BALL_MASS_KG,
  BALL_RADIUS_M,
  computeDragCoefficient,
  computeMagnusLiftCoefficient,
  GRAVITY_MPS2,
  PitchSurfaceId,
  PitchSurfaceProfile,
  SURFACE_PROFILES,
} from './PhysicsConstants';
import {
  buildStadiumColliders,
  CapsuleCollider,
  CollisionKind,
  PlaneBoundCollider,
  sweepSphereAdBoard,
  sweepSphereCapsule,
  SweptHit,
} from './SweptCollisionSolver';
import { GoalNetClothSim } from './GoalNetClothSim';
import { computeKickLaunch, KickLaunchRequest, KickLaunchSolution } from './KickProfiles';

export interface BallStateSnapshot {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  isGrounded: boolean;
  speedMps: number;
  spinRps: number;
}

export interface PhysicsCollisionEvent {
  kind: CollisionKind;
  colliderId: string;
  position: { x: number; y: number; z: number };
  normal: { x: number; y: number; z: number };
  impactSpeed: number;
}

export interface GoalScoredEvent {
  /** -1 = ball entered West goal, +1 = ball entered East goal */
  goalSide: -1 | 1;
  position: { x: number; y: number; z: number };
  ballSpeedMps: number;
}

const _omegaCrossV = new THREE.Vector3();
const _vHat = new THREE.Vector3();
const _omegaHat = new THREE.Vector3();
const _dragForce = new THREE.Vector3();
const _magnusForce = new THREE.Vector3();
const _dq = new THREE.Quaternion();
const _nextPos = new THREE.Vector3();

/**
 * Dedicated 120 Hz football physics engine.
 * Simulates an independent FIFA Size 5 ball with gravity, Reynolds drag-crisis air resistance,
 * 3D Magnus curvature, aerodynamic spin decay, surface-aware bounce spin-transfer, rolling
 * resistance, continuous swept collision detection (goalposts, crossbars, ad boards, players),
 * deformable goal net interaction, and exact full-sphere goal-line detection.
 */
export class BallPhysicsEngine {
  public readonly dims: PitchDimensions;
  public readonly position = new THREE.Vector3(0, BALL_RADIUS_M, 0);
  public readonly prevPosition = new THREE.Vector3(0, BALL_RADIUS_M, 0);
  public readonly velocity = new THREE.Vector3();
  public readonly angularVelocity = new THREE.Vector3();
  public readonly quaternion = new THREE.Quaternion();
  public readonly prevQuaternion = new THREE.Quaternion();

  private surface: PitchSurfaceProfile = SURFACE_PROFILES.dry_turf;
  private readonly staticCapsules: CapsuleCollider[];
  private readonly adBoards: PlaneBoundCollider[];
  private playerCapsules: CapsuleCollider[] = [];
  private goalNets: GoalNetClothSim[] = [];
  private readonly bus: EventBus<GameEventMap> | null;

  private grounded = true;
  private lastGoalSide: -1 | 1 | null = null;
  private collisionCount = 0;

  constructor(
    dims: PitchDimensions = DEFAULT_5V5_PITCH,
    bus: EventBus<GameEventMap> | null = null,
    surfaceId: PitchSurfaceId = 'dry_turf'
  ) {
    this.dims = dims;
    this.bus = bus;
    this.surface = SURFACE_PROFILES[surfaceId];
    const colliders = buildStadiumColliders(dims);
    this.staticCapsules = colliders.capsules;
    this.adBoards = colliders.adBoards;
  }

  public setSurface(surfaceId: PitchSurfaceId): void {
    this.surface = SURFACE_PROFILES[surfaceId];
  }

  public getSurface(): PitchSurfaceProfile {
    return this.surface;
  }

  public setGoalNets(nets: GoalNetClothSim[]): void {
    this.goalNets = nets;
  }

  public setPlayerColliders(colliders: CapsuleCollider[]): void {
    this.playerCapsules = colliders;
  }

  public resetBall(
    position: THREE.Vector3 = new THREE.Vector3(0, BALL_RADIUS_M, 0),
    velocity: THREE.Vector3 = new THREE.Vector3(),
    angularVelocity: THREE.Vector3 = new THREE.Vector3()
  ): void {
    this.position.copy(position);
    this.prevPosition.copy(position);
    this.velocity.copy(velocity);
    this.angularVelocity.copy(angularVelocity);
    this.quaternion.identity();
    this.prevQuaternion.identity();
    this.grounded = position.y <= BALL_RADIUS_M + 0.005 && Math.abs(velocity.y) < 0.1;
    this.lastGoalSide = null;
  }

  /**
   * Applies one of the 9 calibrated football kick trajectory profiles.
   */
  public applyKick(request: KickLaunchRequest): KickLaunchSolution {
    const solution = computeKickLaunch(request);
    this.velocity.copy(solution.velocity);
    this.angularVelocity.copy(solution.angularVelocity);
    this.grounded = false;
    this.lastGoalSide = null;
    return solution;
  }

  /**
   * Direct physical impulse (used for foot-to-ball dribble touches and deflections).
   */
  public applyImpulse(
    impulseNs: THREE.Vector3,
    spinImpulseRad: THREE.Vector3 | null = null
  ): void {
    this.velocity.addScaledVector(impulseNs, 1 / BALL_MASS_KG);
    if (spinImpulseRad) {
      this.angularVelocity.add(spinImpulseRad);
    }
    if (this.velocity.y > 0.15) {
      this.grounded = false;
    }
  }

  /**
   * Advances the ball simulation by dt (recommended fixed 1/120 s = 0.008333 s).
   */
  public step(dt: number): void {
    this.prevPosition.copy(this.position);
    this.prevQuaternion.copy(this.quaternion);

    // 1. Aerodynamic forces: gravity, quadratic drag (with drag crisis), 3D Magnus lift
    const speed = this.velocity.length();
    if (speed > 1e-4) {
      const cd = computeDragCoefficient(speed);
      const dragMag = 0.5 * AIR_DENSITY_KGPM3 * cd * BALL_AREA_M2 * speed * speed;
      _dragForce.copy(this.velocity).multiplyScalar(-dragMag / speed);
      this.velocity.addScaledVector(_dragForce, dt / BALL_MASS_KG);

      const omegaMag = this.angularVelocity.length();
      if (omegaMag > 1e-4) {
        const spinRatio = (BALL_RADIUS_M * omegaMag) / speed;
        const cl = computeMagnusLiftCoefficient(spinRatio);
        _vHat.copy(this.velocity).divideScalar(speed);
        _omegaHat.copy(this.angularVelocity).divideScalar(omegaMag);
        _omegaCrossV.crossVectors(_omegaHat, _vHat);
        const crossLen = _omegaCrossV.length();
        if (crossLen > 1e-5) {
          const magnusMag = 0.5 * AIR_DENSITY_KGPM3 * cl * BALL_AREA_M2 * speed * speed;
          _magnusForce.copy(_omegaCrossV).multiplyScalar(magnusMag);
          this.velocity.addScaledVector(_magnusForce, dt / BALL_MASS_KG);
        }
      }
    }

    // Gravity (when airborne or above ground); ground normal force balances downward lift while rolling
    if (!this.grounded || this.position.y > BALL_RADIUS_M + 0.002) {
      this.velocity.y -= GRAVITY_MPS2 * dt;
    } else if (this.velocity.y < 0) {
      this.velocity.y = 0;
    }

    // Aerodynamic spin decay
    const spinDecay = Math.exp(-0.42 * dt);
    this.angularVelocity.multiplyScalar(spinDecay);

    // 2. Swept Continuous Collision Detection (up to 4 sub-bounces per 120 Hz step)
    let remainingDt = dt;
    for (let iter = 0; iter < 4 && remainingDt > 1e-6; iter++) {
      _nextPos.copy(this.position).addScaledVector(this.velocity, remainingDt);

      const hit = this.findEarliestSweptHit(this.position, _nextPos);
      if (!hit) {
        this.position.copy(_nextPos);
        break;
      }

      // Advance to time of impact
      this.position.copy(hit.point);
      this.resolveSweptHit(hit);

      // Push slightly clear of surface normal to prevent sticky re-hits
      this.position.addScaledVector(hit.normal, 1e-4);
      remainingDt *= Math.max(0, 1 - hit.t);
    }

    // 3. Ground contact, rolling resistance & pure-rolling spin alignment
    if (this.position.y <= BALL_RADIUS_M + 0.003 && Math.abs(this.velocity.y) < 0.35) {
      this.position.y = BALL_RADIUS_M;
      this.velocity.y = 0;
      this.grounded = true;

      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed > 0.015) {
        const decel = this.surface.rollingResistance * GRAVITY_MPS2 * dt;
        const newSpeed = Math.max(0, horizSpeed - decel);
        const scale = newSpeed / horizSpeed;
        this.velocity.x *= scale;
        this.velocity.z *= scale;

        // Smoothly couple angular velocity toward pure rolling (omega = up x v / r)
        const targetWx = this.velocity.z / BALL_RADIUS_M;
        const targetWz = -this.velocity.x / BALL_RADIUS_M;
        const couple = 1 - Math.exp(-16 * dt);
        this.angularVelocity.x = THREE.MathUtils.lerp(this.angularVelocity.x, targetWx, couple);
        this.angularVelocity.z = THREE.MathUtils.lerp(this.angularVelocity.z, targetWz, couple);
        this.angularVelocity.y *= Math.exp(-3.5 * dt);
      } else {
        this.velocity.set(0, 0, 0);
        this.angularVelocity.multiplyScalar(Math.exp(-12 * dt));
      }
    } else if (this.position.y > BALL_RADIUS_M + 0.01) {
      this.grounded = false;
    }

    // 4. Goal net cloth collision & spring-damper integration
    for (let i = 0; i < this.goalNets.length; i++) {
      const net = this.goalNets[i]!;
      const netHit = net.collideBall(this.position, this.velocity, BALL_RADIUS_M);
      if (netHit.hit && netHit.impactSpeed > 0.3) {
        this.collisionCount++;
        this.bus?.emit('physics:collision', {
          kind: 'net',
          colliderId: net.mesh.name,
          position: { x: this.position.x, y: this.position.y, z: this.position.z },
          normal: { x: -net.side, y: 0, z: 0 },
          impactSpeed: netHit.impactSpeed,
        });
      }
      net.step(dt);
    }

    // 5. Integrate quaternion orientation from angular velocity: dq/dt = 0.5 * [w, 0] * q
    const wx = this.angularVelocity.x;
    const wy = this.angularVelocity.y;
    const wz = this.angularVelocity.z;
    const wMag = Math.hypot(wx, wy, wz);
    if (wMag > 1e-5) {
      const halfAngle = 0.5 * wMag * dt;
      const s = Math.sin(halfAngle) / wMag;
      _dq.set(wx * s, wy * s, wz * s, Math.cos(halfAngle));
      this.quaternion.premultiply(_dq).normalize();
    }

    // 6. Exact full-sphere goal-line detection
    this.checkGoalLine();
  }

  private findEarliestSweptHit(p0: THREE.Vector3, p1: THREE.Vector3): SweptHit | null {
    let earliest: SweptHit | null = null;

    // A. Pitch ground plane (y = 0)
    if (p1.y < BALL_RADIUS_M && p1.y < p0.y) {
      const t =
        p0.y <= BALL_RADIUS_M
          ? 0
          : THREE.MathUtils.clamp((p0.y - BALL_RADIUS_M) / Math.max(1e-8, p0.y - p1.y), 0, 1);
      const hitPoint = new THREE.Vector3().lerpVectors(p0, p1, t);
      hitPoint.y = BALL_RADIUS_M;
      earliest = {
        t,
        point: hitPoint,
        normal: new THREE.Vector3(0, 1, 0),
        kind: 'ground',
        colliderId: 'pitch_ground',
        restitution: this.surface.restitution,
      };
    }

    // B. Goalposts & crossbars (swept sphere vs capsule)
    for (let i = 0; i < this.staticCapsules.length; i++) {
      const cap = this.staticCapsules[i]!;
      const res = sweepSphereCapsule(p0, p1, BALL_RADIUS_M, cap.a, cap.b, cap.radius);
      if (res && (!earliest || res.t < earliest.t)) {
        earliest = {
          t: res.t,
          point: res.hitCenter,
          normal: res.normal,
          kind: cap.kind,
          colliderId: cap.id,
          restitution: cap.restitution,
        };
      }
    }

    // C. Dynamic player capsules
    for (let i = 0; i < this.playerCapsules.length; i++) {
      const cap = this.playerCapsules[i]!;
      const res = sweepSphereCapsule(p0, p1, BALL_RADIUS_M, cap.a, cap.b, cap.radius);
      if (res && (!earliest || res.t < earliest.t)) {
        earliest = {
          t: res.t,
          point: res.hitCenter,
          normal: res.normal,
          kind: 'player',
          colliderId: cap.id,
          restitution: cap.restitution,
          colliderVelocity: cap.velocity,
        };
      }
    }

    // D. Perimeter ad boards
    for (let i = 0; i < this.adBoards.length; i++) {
      const hit = sweepSphereAdBoard(p0, p1, BALL_RADIUS_M, this.adBoards[i]!);
      if (hit && (!earliest || hit.t < earliest.t)) {
        earliest = hit;
      }
    }

    return earliest;
  }

  private resolveSweptHit(hit: SweptHit): void {
    const relVx = this.velocity.x - (hit.colliderVelocity?.x ?? 0);
    const relVy = this.velocity.y - (hit.colliderVelocity?.y ?? 0);
    const relVz = this.velocity.z - (hit.colliderVelocity?.z ?? 0);
    const vn = relVx * hit.normal.x + relVy * hit.normal.y + relVz * hit.normal.z;
    if (vn >= 0) return;

    const impactSpeed = -vn;
    this.collisionCount++;

    if (hit.kind === 'ground') {
      // Bounce with spin-to-linear tangential coupling (backspin checks, topspin kicks forward)
      const bounceVy = impactSpeed * this.surface.restitution;

      // Contact point is at r_vec = (0, -R, 0); tangential velocity of ball bottom = v_h + w x r_vec
      // w x (0, -R, 0) = (wz * R, 0, -wx * R)
      const vSlipX = this.velocity.x + this.angularVelocity.z * BALL_RADIUS_M;
      const vSlipZ = this.velocity.z - this.angularVelocity.x * BALL_RADIUS_M;
      const slipMag = Math.hypot(vSlipX, vSlipZ);

      if (slipMag > 1e-4) {
        // Tangential Coulomb impulse clamped by mu * J_n
        const jn = BALL_MASS_KG * (impactSpeed + bounceVy);
        const maxJt = this.surface.slidingFriction * jn;
        // Effective tangential inertia factor for hollow sphere: m_eff = m / (1 + m*r^2/I) = m / 2.5
        const desiredJt = (BALL_MASS_KG / 2.5) * slipMag * this.surface.spinGrip;
        const jt = Math.min(maxJt, desiredJt);
        const tx = -vSlipX / slipMag;
        const tz = -vSlipZ / slipMag;

        this.velocity.x += (jt / BALL_MASS_KG) * tx;
        this.velocity.z += (jt / BALL_MASS_KG) * tz;

        // Torque = r_vec x J_t = (0, -R, 0) x (Jt*tx, 0, Jt*tz) = (-R*Jt*tz, 0, R*Jt*tx)
        this.angularVelocity.x += (-BALL_RADIUS_M * jt * tz) / BALL_INERTIA_KGM2;
        this.angularVelocity.z += (BALL_RADIUS_M * jt * tx) / BALL_INERTIA_KGM2;
      }

      // Wet-pitch low-skid horizontal retention
      if (impactSpeed > 1.2 && this.surface.skidRetention !== 1.0) {
        const horiz = Math.hypot(this.velocity.x, this.velocity.z);
        if (horiz > 2.0) {
          this.velocity.x *= this.surface.skidRetention;
          this.velocity.z *= this.surface.skidRetention;
        }
      }

      this.velocity.y = bounceVy < 0.32 ? 0 : bounceVy;
      if (this.velocity.y === 0) this.grounded = true;
    } else {
      // Elastic reflection off goalpost, crossbar, player, or ad board
      const e = hit.restitution;
      const jn = -(1 + e) * vn;
      this.velocity.addScaledVector(hit.normal, jn);

      // Slight tangential spin transfer on goalpost/player deflection
      const vt = this.velocity.clone().addScaledVector(hit.normal, -this.velocity.dot(hit.normal));
      const tangSpin = new THREE.Vector3().crossVectors(hit.normal, vt).multiplyScalar(0.35 / BALL_RADIUS_M);
      this.angularVelocity.lerp(tangSpin, 0.25);
    }

    if (impactSpeed > 0.6) {
      this.bus?.emit('physics:collision', {
        kind: hit.kind,
        colliderId: hit.colliderId,
        position: { x: hit.point.x, y: hit.point.y, z: hit.point.z },
        normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
        impactSpeed,
      });
    }
  }

  /**
   * Regulation FIFA Law 10 goal detection: whole ball must completely cross the goal line
   * between the posts and beneath the crossbar.
   */
  private checkGoalLine(): void {
    const halfL = this.dims.playLength / 2;
    const halfGW = this.dims.goalWidth / 2;
    const gh = this.dims.goalHeight;

    const withinMouthZ = Math.abs(this.position.z) < halfGW - BALL_RADIUS_M * 0.5;
    const withinMouthY = this.position.y < gh - BALL_RADIUS_M * 0.5;

    if (!withinMouthZ || !withinMouthY) return;

    if (this.position.x > halfL + BALL_RADIUS_M && this.lastGoalSide !== 1) {
      this.lastGoalSide = 1;
      this.bus?.emit('physics:goal', {
        goalSide: 1,
        position: { x: this.position.x, y: this.position.y, z: this.position.z },
        ballSpeedMps: this.velocity.length(),
      });
    } else if (this.position.x < -(halfL + BALL_RADIUS_M) && this.lastGoalSide !== -1) {
      this.lastGoalSide = -1;
      this.bus?.emit('physics:goal', {
        goalSide: -1,
        position: { x: this.position.x, y: this.position.y, z: this.position.z },
        ballSpeedMps: this.velocity.length(),
      });
    }
  }

  public getLastGoalSide(): -1 | 1 | null {
    return this.lastGoalSide;
  }

  public getCollisionCount(): number {
    return this.collisionCount;
  }

  public getSnapshot(): BallStateSnapshot {
    return {
      position: this.position.clone(),
      velocity: this.velocity.clone(),
      angularVelocity: this.angularVelocity.clone(),
      quaternion: this.quaternion.clone(),
      isGrounded: this.grounded,
      speedMps: this.velocity.length(),
      spinRps: this.angularVelocity.length() / (Math.PI * 2),
    };
  }
}
