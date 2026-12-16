import * as THREE from 'three';
import { CharacterSpec } from '../characters/CharacterTypes';
import { PitchDimensions, DEFAULT_5V5_PITCH } from '../rendering/PitchMaterial';
import { MovementCommand, PlayerActionLock, PlayerKinematicState } from './GameplayTypes';

export interface DerivedPhysicalProfile {
  massKg: number;
  maxRunSpeedMps: number;
  maxSprintSpeedMps: number;
  accelerationMps2: number;
  decelerationMps2: number;
  /** Base max angular turn rate (rad/s) at low speed. */
  baseTurnRateRadPerSec: number;
  /** High-speed turning stiffness factor (heavier & less agile players turn much wider). */
  highSpeedTurnPenalty: number;
  strengthNorm: number;
  agilityNorm: number;
  balanceNorm: number;
  staminaDrainPerSec: number;
  staminaRecoverPerSec: number;
}

/**
 * Derives realistic football physical parameters from CharacterSpec attributes and weight.
 * Ensures heavy, strong defenders have noticeably wider turning radii and higher momentum
 * than light, agile wingers.
 */
export function derivePhysicalProfile(spec: CharacterSpec): DerivedPhysicalProfile {
  const massKg = THREE.MathUtils.clamp(spec.appearance.weightKg, 58, 102);
  const pace = THREE.MathUtils.clamp(spec.attributes.pace / 99, 0.25, 1.0);
  const agility = THREE.MathUtils.clamp(spec.attributes.agility / 99, 0.25, 1.0);
  const strength = THREE.MathUtils.clamp(spec.attributes.strength / 99, 0.25, 1.0);
  const balance = THREE.MathUtils.clamp(spec.attributes.balance / 99, 0.25, 1.0);
  const staminaAttr = THREE.MathUtils.clamp(spec.attributes.stamina / 99, 0.25, 1.0);

  // Heavier players carry higher inertia: massFactor > 1 for >75 kg, < 1 for <75 kg
  const massFactor = massKg / 75.0;

  const maxRunSpeedMps = THREE.MathUtils.lerp(4.9, 6.2, pace);
  const maxSprintSpeedMps = THREE.MathUtils.lerp(6.8, 9.2, pace);
  const accelerationMps2 = THREE.MathUtils.lerp(7.5, 13.5, 0.65 * agility + 0.35 * pace) / Math.pow(massFactor, 0.45);
  const decelerationMps2 = THREE.MathUtils.lerp(9.5, 15.5, 0.6 * balance + 0.4 * agility) / Math.pow(massFactor, 0.4);

  // Agile light players pivot dramatically tighter than heavy defenders at sprint speed
  const baseTurnRateRadPerSec = THREE.MathUtils.lerp(4.4, 8.8, agility) / Math.pow(massFactor, 0.55);
  const highSpeedTurnPenalty = THREE.MathUtils.lerp(0.68, 0.32, agility) * Math.pow(massFactor, 0.65);

  const staminaDrainPerSec = THREE.MathUtils.lerp(0.11, 0.055, staminaAttr);
  const staminaRecoverPerSec = THREE.MathUtils.lerp(0.06, 0.12, staminaAttr);

  return {
    massKg,
    maxRunSpeedMps,
    maxSprintSpeedMps,
    accelerationMps2,
    decelerationMps2,
    baseTurnRateRadPerSec,
    highSpeedTurnPenalty,
    strengthNorm: strength,
    agilityNorm: agility,
    balanceNorm: balance,
    staminaDrainPerSec,
    staminaRecoverPerSec,
  };
}

/**
 * Computes the steady-state minimum turning radius (meters) for a player moving at `speedMps`.
 * Used both internally by steering and by repeatable Phase 06 unit tests.
 */
export function computeEffectiveTurnRateRadPerSec(
  profile: DerivedPhysicalProfile,
  speedMps: number,
  stamina: number
): number {
  const speedNorm = THREE.MathUtils.clamp(speedMps / 8.5, 0, 1.25);
  const speedAttenuation = 1 / (1 + profile.highSpeedTurnPenalty * speedNorm * speedNorm * 2.6);
  const fatigueAttenuation = 0.78 + 0.22 * THREE.MathUtils.clamp(stamina, 0, 1);
  return Math.max(1.35, profile.baseTurnRateRadPerSec * speedAttenuation * fatigueAttenuation);
}

export function computeTurningRadiusMeters(
  spec: CharacterSpec,
  speedMps: number,
  stamina = 1.0
): number {
  const profile = derivePhysicalProfile(spec);
  const omega = computeEffectiveTurnRateRadPerSec(profile, speedMps, stamina);
  return speedMps / Math.max(1e-4, omega);
}

export function normalizeAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Attribute-driven football player movement controller with momentum carryover,
 * speed-dependent turning radius, stamina, dynamic balance, stumble/fall/recovery
 * state transitions, and non-interpenetration player separation.
 */
export class PlayerMovementController {
  public readonly dims: PitchDimensions;
  private readonly states = new Map<string, PlayerKinematicState>();
  private readonly profiles = new Map<string, DerivedPhysicalProfile>();

  constructor(dims: PitchDimensions = DEFAULT_5V5_PITCH) {
    this.dims = dims;
  }

  public registerPlayer(spec: CharacterSpec): PlayerKinematicState {
    const profile = derivePhysicalProfile(spec);
    const bodyRadius = THREE.MathUtils.lerp(0.32, 0.40, THREE.MathUtils.clamp((spec.appearance.weightKg - 62) / 32, 0, 1));
    const state: PlayerKinematicState = {
      id: spec.id,
      spec,
      position: new THREE.Vector3(spec.spawnPosition[0], 0, spec.spawnPosition[2]),
      velocity: new THREE.Vector3(),
      facingYawRad: spec.facingYawRad,
      yawRateRadPerSec: 0,
      forwardAccelMps2: 0,
      stamina: 1.0,
      balance: 1.0,
      isShielding: false,
      isSprinting: false,
      hasPossession: false,
      preferredFoot: spec.number % 4 === 0 ? 'left' : 'right',
      actionLock: 'none',
      actionLockTimer: 0,
      slideVelocity: new THREE.Vector3(),
      bodyRadius,
    };
    this.states.set(spec.id, state);
    this.profiles.set(spec.id, profile);
    return state;
  }

  public getState(playerId: string): PlayerKinematicState | undefined {
    return this.states.get(playerId);
  }

  public getProfile(playerId: string): DerivedPhysicalProfile | undefined {
    return this.profiles.get(playerId);
  }

  public getAllStates(): PlayerKinematicState[] {
    return Array.from(this.states.values());
  }

  public setActionLock(
    playerId: string,
    lock: PlayerActionLock,
    durationSec: number,
    slideVel?: THREE.Vector3
  ): void {
    const state = this.states.get(playerId);
    if (!state) return;
    state.actionLock = lock;
    state.actionLockTimer = Math.max(0, durationSec);
    if (slideVel) {
      state.slideVelocity.copy(slideVel);
      state.velocity.copy(slideVel);
    }
    if (lock === 'stumble') {
      state.balance = Math.min(state.balance, 0.35);
    } else if (lock === 'fall') {
      state.balance = 0.1;
    }
  }

  /**
   * Advances a single player's physical locomotion by `dt` seconds.
   */
  public stepPlayer(playerId: string, cmd: MovementCommand, dt: number): void {
    const state = this.states.get(playerId);
    const profile = this.profiles.get(playerId);
    if (!state || !profile || dt <= 0) return;

    const prevSpeed = Math.hypot(state.velocity.x, state.velocity.z);
    const prevYaw = state.facingYawRad;

    // 1. Handle active action locks (slide tackle, stumble, fall -> recover)
    if (state.actionLock !== 'none') {
      state.actionLockTimer -= dt;
      if (state.actionLock === 'tacklingSlide') {
        // Committed ground slide decelerates via turf friction
        const drag = Math.exp(-3.4 * dt);
        state.slideVelocity.multiplyScalar(drag);
        state.velocity.copy(state.slideVelocity);
        state.isSprinting = false;
        state.isShielding = false;
      } else if (state.actionLock === 'fall') {
        const drag = Math.exp(-6.5 * dt);
        state.velocity.multiplyScalar(drag);
        state.isSprinting = false;
        state.isShielding = false;
      } else if (state.actionLock === 'stumble' || state.actionLock === 'recover') {
        const drag = Math.exp(-4.2 * dt);
        state.velocity.multiplyScalar(drag);
        state.isSprinting = false;
      } else {
        // kicking / standing tackle / shoulder challenge: carry momentum with mild damping
        const drag = Math.exp(-2.8 * dt);
        state.velocity.multiplyScalar(drag);
        state.isSprinting = false;
      }

      if (state.actionLockTimer <= 0) {
        if (state.actionLock === 'fall') {
          state.actionLock = 'recover';
          state.actionLockTimer = 0.55;
        } else {
          state.actionLock = 'none';
          state.actionLockTimer = 0;
        }
      }

      this.integratePositionAndBounds(state, dt);
      const newSpeed = Math.hypot(state.velocity.x, state.velocity.z);
      state.forwardAccelMps2 = (newSpeed - prevSpeed) / dt;
      state.yawRateRadPerSec = normalizeAngleRad(state.facingYawRad - prevYaw) / dt;
      return;
    }

    // 2. Normal controlled movement with inertia, momentum, turning radius, and stamina
    const inputMag = Math.min(1, Math.hypot(cmd.moveX, cmd.moveZ));
    const hasInput = inputMag > 0.04;
    state.isShielding = Boolean(cmd.shield) && !cmd.sprint;

    const wantsSprint = Boolean(cmd.sprint) && hasInput && state.stamina > 0.06 && !state.isShielding;
    state.isSprinting = wantsSprint;

    if (wantsSprint) {
      state.stamina = Math.max(0, state.stamina - profile.staminaDrainPerSec * dt);
    } else {
      const recoveryMult = hasInput ? 0.55 : 1.0;
      state.stamina = Math.min(1, state.stamina + profile.staminaRecoverPerSec * recoveryMult * dt);
    }

    // Fatigue reduces peak sprint speed slightly (never below comfortable run)
    const staminaSpeedFactor = 0.84 + 0.16 * state.stamina;
    const dribbleSpeedCap = state.hasPossession ? 0.91 : 1.0;
    const shieldSpeedCap = state.isShielding ? 0.52 : 1.0;
    const topSpeed =
      (wantsSprint ? profile.maxSprintSpeedMps : profile.maxRunSpeedMps) *
      staminaSpeedFactor *
      dribbleSpeedCap *
      shieldSpeedCap;

    const targetSpeed = hasInput ? topSpeed * inputMag : 0;

    // 3. Speed-dependent turning: heavy/fast players cannot snap-rotate instantaneously
    const turnRate = computeEffectiveTurnRateRadPerSec(profile, prevSpeed, state.stamina);
    let desiredYaw = state.facingYawRad;
    if (cmd.lookAtX !== undefined && cmd.lookAtZ !== undefined) {
      const lx = cmd.lookAtX - state.position.x;
      const lz = cmd.lookAtZ - state.position.z;
      if (lx * lx + lz * lz > 1e-4) {
        desiredYaw = Math.atan2(lx, lz);
      }
    } else if (hasInput) {
      desiredYaw = Math.atan2(cmd.moveX, cmd.moveZ);
    }

    const yawError = normalizeAngleRad(desiredYaw - state.facingYawRad);
    const maxYawStep = turnRate * dt;
    const appliedYaw = THREE.MathUtils.clamp(yawError, -maxYawStep, maxYawStep);
    state.facingYawRad = normalizeAngleRad(state.facingYawRad + appliedYaw);
    state.yawRateRadPerSec = appliedYaw / dt;

    // 4. Momentum-preserving acceleration & deceleration
    if (hasInput) {
      // Steer desired velocity along the player's actual turned heading (prevents instant 180 deg velocity reversal)
      const moveHeading =
        cmd.lookAtX !== undefined && cmd.lookAtZ !== undefined
          ? Math.atan2(cmd.moveX, cmd.moveZ)
          : state.facingYawRad;

      // Sharp cuts force natural braking before re-accelerating
      const cutSeverity = Math.abs(yawError) / Math.PI; // 0 = straight, 1 = 180° reversal
      const effectiveTargetSpeed = targetSpeed * (1 - 0.55 * cutSeverity * THREE.MathUtils.clamp(prevSpeed / 7, 0, 1));

      const desiredVx = Math.sin(moveHeading) * effectiveTargetSpeed;
      const desiredVz = Math.cos(moveHeading) * effectiveTargetSpeed;

      const dvx = desiredVx - state.velocity.x;
      const dvz = desiredVz - state.velocity.z;
      const dvMag = Math.hypot(dvx, dvz);

      if (dvMag > 1e-5) {
        const isBraking = effectiveTargetSpeed < prevSpeed || cutSeverity > 0.45;
        const maxAccel = isBraking ? profile.decelerationMps2 : profile.accelerationMps2;
        const step = Math.min(dvMag, maxAccel * dt);
        state.velocity.x += (dvx / dvMag) * step;
        state.velocity.z += (dvz / dvMag) * step;
      }
    } else if (prevSpeed > 1e-4) {
      // Natural momentum braking (never stops in 1 frame)
      const decelStep = Math.min(prevSpeed, profile.decelerationMps2 * dt);
      const scale = (prevSpeed - decelStep) / prevSpeed;
      state.velocity.x *= scale;
      state.velocity.z *= scale;
    } else {
      state.velocity.set(0, 0, 0);
    }

    // 5. Dynamic balance: drops during high-speed sharp turns & low stamina, recovers when planted
    const newSpeed = Math.hypot(state.velocity.x, state.velocity.z);
    const lateralStress = THREE.MathUtils.clamp((Math.abs(state.yawRateRadPerSec) * newSpeed) / 38, 0, 0.55);
    const targetBalance = THREE.MathUtils.clamp(
      0.55 + 0.45 * profile.balanceNorm - lateralStress - (1 - state.stamina) * 0.15,
      0.25,
      1.0
    );
    state.balance = THREE.MathUtils.lerp(state.balance, targetBalance, 1 - Math.exp(-6.5 * dt));

    this.integratePositionAndBounds(state, dt);
    state.forwardAccelMps2 = (newSpeed - prevSpeed) / dt;
  }

  /**
   * Resolves pairwise player-to-player collisions so footballers never pass through each other.
   * Heavier, stronger players resist pushback more effectively (inverse-mass weighted separation).
   */
  public resolvePlayerCollisions(): number {
    const list = this.getAllStates();
    let separationCount = 0;

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;
        const minDist = a.bodyRadius + b.bodyRadius;

        if (distSq < minDist * minDist) {
          separationCount++;
          const dist = Math.sqrt(distSq);
          const nx = dist > 1e-5 ? dx / dist : 1;
          const nz = dist > 1e-5 ? dz / dist : 0;
          const overlap = minDist - dist;

          const profA = this.profiles.get(a.id)!;
          const profB = this.profiles.get(b.id)!;
          const effMassA = profA.massKg * (0.85 + 0.35 * profA.strengthNorm) * (a.isShielding ? 1.25 : 1.0);
          const effMassB = profB.massKg * (0.85 + 0.35 * profB.strengthNorm) * (b.isShielding ? 1.25 : 1.0);
          const invSum = 1 / (effMassA + effMassB);
          const ratioA = effMassB * invSum;
          const ratioB = effMassA * invSum;

          a.position.x -= nx * overlap * ratioA;
          a.position.z -= nz * overlap * ratioA;
          b.position.x += nx * overlap * ratioB;
          b.position.z += nz * overlap * ratioB;

          // Exchange normal momentum component so players bump rather than slide through
          const rvx = b.velocity.x - a.velocity.x;
          const rvz = b.velocity.z - a.velocity.z;
          const vn = rvx * nx + rvz * nz;
          if (vn < 0) {
            const restitution = 0.15;
            const jImp = -(1 + restitution) * vn;
            a.velocity.x -= nx * jImp * ratioA;
            a.velocity.z -= nz * jImp * ratioA;
            b.velocity.x += nx * jImp * ratioB;
            b.velocity.z += nz * jImp * ratioB;
          }
        }
      }
    }

    return separationCount;
  }

  private integratePositionAndBounds(state: PlayerKinematicState, dt: number): void {
    state.position.x += state.velocity.x * dt;
    state.position.z += state.velocity.z * dt;
    state.position.y = 0;

    // Keep within stadium apron bounds
    const boundX = this.dims.playLength / 2 + 2.8;
    const boundZ = this.dims.playWidth / 2 + 2.8;
    state.position.x = THREE.MathUtils.clamp(state.position.x, -boundX, boundX);
    state.position.z = THREE.MathUtils.clamp(state.position.z, -boundZ, boundZ);
  }
}
