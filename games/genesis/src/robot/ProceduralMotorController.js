import * as THREE from 'three';
import { clampToAreas } from '../Sahil37.js';

/**
 * ProceduralMotorController
 *
 * ÖNEMLİ TASARIM İLKESİ:
 * Mevcut GENESIS-04 yapay beyni yalnızca topa uygulanacak kuvveti öğrenir;
 * yürüme politikasını öğrenmiş gibi davranmaz.
 * Bu sınıf açıkça etiketlenmiş bir prosedürel hareket denetleyicisidir ve
 * ileride öğrenilmiş bir yürüyüş politikası ile değiştirilmek üzere
 * `setLearnedPolicy(policyFn)` arayüzünü sunar.
 */
export class ProceduralMotorController {
  constructor(robot, physicsWorld, garden) {
    this.robot = robot;
    this.physics = physicsWorld;
    this.garden = garden;

    this.controllerLabel = 'Prosedürel Hareket Denetleyicisi (Öğrenilmiş Politika İçin Hazır)';
    this.isLearnedLocomotion = false;
    this.externalPolicy = null;

    this.mode = 'autonomous'; // 'autonomous' | 'manual'
    this.state = 'approaching_ball'; // 'approaching_ball' | 'crouching_aim' | 'watching_ball' | 'charging' | 'manual_control' | 'exploring'
    this.waypoint = null;
    this.maxSpeed = 2.05;
    this.turnSpeed = 5.4;

    // Manual keyboard input state
    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      crouch: false,
    };

    this._desiredVel = new THREE.Vector3();
    this._bodyPos = new THREE.Vector3();
    this._bodyQuat = new THREE.Quaternion();
  }

  /**
   * Gelecekteki öğrenilmiş lokomosyon politikalarını bağlamak için kanca.
   * policyFn(observation) => { moveX, moveZ, turnRate, crouch }
   */
  setLearnedPolicy(policyFn, label = 'Öğrenilmiş Hareket Politikası') {
    this.externalPolicy = typeof policyFn === 'function' ? policyFn : null;
    this.isLearnedLocomotion = Boolean(this.externalPolicy);
    this.controllerLabel = this.isLearnedLocomotion
      ? label
      : 'Prosedürel Hareket Denetleyicisi (Öğrenilmiş Politika İçin Hazır)';
  }

  setMode(mode) {
    this.mode = mode === 'manual' ? 'manual' : 'autonomous';
    if (this.mode === 'manual') {
      this.state = 'manual_control';
    }
  }

  setWaypoint(pos) {
    this.waypoint = pos ? pos.clone() : null;
  }

  update(dt, observation = null) {
    const r = this.robot;
    this._desiredVel.set(0, 0, 0);
    let targetCrouch = 0;

    if (this.externalPolicy && observation) {
      const cmd = this.externalPolicy(observation) || {};
      this._desiredVel.set(cmd.moveX || 0, 0, cmd.moveZ || 0).clampLength(0, this.maxSpeed);
      r.yaw += (cmd.turnRate || 0) * dt;
      targetCrouch = THREE.MathUtils.clamp(cmd.crouch || 0, 0, 1);
    } else if (this.mode === 'manual') {
      const fwd = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0);
      const turn = (this.keys.left ? 1 : 0) - (this.keys.right ? 1 : 0);
      r.yaw += turn * 2.4 * dt;
      if (fwd !== 0) {
        const speed = (this.keys.crouch ? 0.95 : this.maxSpeed) * fwd;
        this._desiredVel.set(Math.sin(r.yaw) * speed, 0, Math.cos(r.yaw) * speed);
      }
      targetCrouch = this.keys.crouch ? 0.85 : 0;
      // Look forward in manual mode unless near ball
      r.lookTarget.set(
        r.position.x + Math.sin(r.yaw) * 3.0,
        0.55,
        r.position.z + Math.cos(r.yaw) * 3.0
      );
    } else {
      // Autonomous procedural navigation to current waypoint
      if (this.waypoint) {
        const dx = this.waypoint.x - r.position.x;
        const dz = this.waypoint.z - r.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.14) {
          const speed = Math.min(this.maxSpeed, Math.max(0.55, dist * 1.45));
          this._desiredVel.set((dx / dist) * speed, 0, (dz / dist) * speed);
          const targetYaw = Math.atan2(dx, dz);
          r.yaw = this._lerpAngle(r.yaw, targetYaw, Math.min(1, dt * this.turnSpeed));
        } else if (this.state === 'crouching_aim') {
          targetCrouch = 0.88; // Deep crouch next to wooden ramp & orange ball (matching visual reference)
          const ballPos = this.garden.getExperimentBallPosition();
          const targetYaw = Math.atan2(ballPos.x - r.position.x, ballPos.z - r.position.z);
          r.yaw = this._lerpAngle(r.yaw, targetYaw, Math.min(1, dt * 6));
        }
      }
    }

    // Smooth velocity & position integration
    r.velocity.lerp(this._desiredVel, Math.min(1, dt * 8.5));
    // Aşama 37: bahçe + geçit + sahil alanlarına sınır (duvardan geçme yok)
    const cl = clampToAreas(r.position.x + r.velocity.x * dt, r.position.z + r.velocity.z * dt, r.position.x, r.position.z);
    const nextX = cl.x, nextZ = cl.z;

    // Keep out of research facility solid interior walls & water basin deep center
    const clamped = this.garden.resolveWalkablePosition(nextX, nextZ, r.position.x, r.position.z);
    r.position.x = clamped.x;
    r.position.z = clamped.z;
    r.position.y = clamped.y;

    r.crouchAmount = THREE.MathUtils.lerp(r.crouchAmount, targetCrouch, Math.min(1, dt * 5.5));

    // Sync GEN-01 kinematic rigid body into Rapier3D physics world so it physically interacts with cubes/balls
    this._bodyPos.set(r.position.x, r.position.y + 0.36, r.position.z);
    this._bodyQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, r.yaw);
    this.physics.setKinematicTransform(r.bodyId||'gen01_body', this._bodyPos, this._bodyQuat);

    r.update(dt, this.physics);
  }

  _lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }
}
