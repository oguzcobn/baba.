import * as THREE from 'three';
import { AnimationController } from './AnimationController';
import { AnimationStateId, UpperBodyLayerId } from './AnimationTypes';

interface PlayerMotionState {
  controller: AnimationController;
  anchorX: number;
  anchorZ: number;
  baseYaw: number;
  velocityX: number;
  velocityZ: number;
  actionTimer: number;
}

/**
 * Orchestrates natural, alive 5v5 locomotion and action choreography on the stadium pitch
 * during Phase 04 (before Phase 07 Tactical AI takes full control) and powers the
 * Phase 04 Animation Showcase stage for visual and foot-sliding QA.
 */
export class LocomotionDemoDirector {
  private readonly states: PlayerMotionState[] = [];
  private elapsed = 0;
  private mode: 'pitch-demo' | 'animation-lab' = 'pitch-demo';

  constructor(controllers: readonly AnimationController[], mode: 'pitch-demo' | 'animation-lab' = 'pitch-demo') {
    this.mode = mode;
    for (const controller of controllers) {
      const p = controller.handle.root.position;
      this.states.push({
        controller,
        anchorX: p.x,
        anchorZ: p.z,
        baseYaw: controller.handle.root.rotation.y,
        velocityX: 0,
        velocityZ: 0,
        actionTimer: 1.5 + (controller.handle.spec.number % 5) * 0.7,
      });
    }
  }

  public update(dt: number, ballWorldPos: THREE.Vector3 | null, contactShadows?: THREE.InstancedMesh | null): void {
    this.elapsed += dt;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < this.states.length; i++) {
      const s = this.states[i]!;
      const root = s.controller.handle.root;
      const role = s.controller.handle.spec.role;

      if (this.mode === 'animation-lab') {
        this.updateLabActor(s, i, dt, ballWorldPos);
      } else {
        this.updatePitchActor(s, i, role, dt, ballWorldPos);
      }

      if (contactShadows && i < contactShadows.count) {
        dummy.position.set(root.position.x, 0.009, root.position.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        contactShadows.setMatrixAt(i, dummy.matrix);
      }
    }

    if (contactShadows) {
      contactShadows.instanceMatrix.needsUpdate = true;
    }
  }

  private updatePitchActor(
    s: PlayerMotionState,
    index: number,
    role: string,
    dt: number,
    ballWorldPos: THREE.Vector3 | null
  ): void {
    const root = s.controller.handle.root;

    if (role === 'GK') {
      // Goalkeeper shuffles laterally across goal mouth tracking the ball
      const targetZ = ballWorldPos ? THREE.MathUtils.clamp(ballWorldPos.z * 0.25, -1.6, 1.6) : Math.sin(this.elapsed * 1.1 + index) * 1.1;
      const dz = targetZ - root.position.z;
      const vz = THREE.MathUtils.clamp(dz * 2.2, -1.9, 1.9);
      root.position.z += vz * dt;
      s.velocityX = 0;
      s.velocityZ = vz;
      s.controller.setUpperBodyLayer(Math.abs(vz) > 0.3 ? 'gkReady' : 'none', 0.85);
      s.controller.update(dt, {
        velocityX: 0,
        velocityZ: vz,
        facingYawRad: root.rotation.y,
        ballWorldPos,
      });
      return;
    }

    // Outfield players run smooth curved football patterns (jog/run/dribble/call-for-pass)
    const phase = this.elapsed * (0.42 + (index % 3) * 0.08) + index * 1.15;
    const radiusX = 2.6 + (index % 3) * 0.9;
    const radiusZ = 2.1 + ((index + 1) % 3) * 0.7;

    const targetX = s.anchorX + Math.sin(phase) * radiusX;
    const targetZ = s.anchorZ + Math.cos(phase * 0.85) * radiusZ;

    const prevX = root.position.x;
    const prevZ = root.position.z;
    const dx = targetX - prevX;
    const dz = targetZ - prevZ;
    const dist = Math.hypot(dx, dz);

    const maxSpeed = index % 4 === 0 ? 6.8 : index % 2 === 0 ? 4.4 : 2.9;
    const desiredSpeed = Math.min(maxSpeed, dist * 1.8);
    const desiredVx = dist > 0.05 ? (dx / dist) * desiredSpeed : 0;
    const desiredVz = dist > 0.05 ? (dz / dist) * desiredSpeed : 0;

    // Smooth acceleration/deceleration (no instant velocity snaps)
    const accelLerp = Math.min(1, dt * 4.5);
    const prevSpeed = Math.hypot(s.velocityX, s.velocityZ);
    s.velocityX = THREE.MathUtils.lerp(s.velocityX, desiredVx, accelLerp);
    s.velocityZ = THREE.MathUtils.lerp(s.velocityZ, desiredVz, accelLerp);

    root.position.x += s.velocityX * dt;
    root.position.z += s.velocityZ * dt;

    const speed = Math.hypot(s.velocityX, s.velocityZ);
    const forwardAccel = (speed - prevSpeed) / Math.max(0.001, dt);

    let yawRate = 0;
    if (speed > 0.35) {
      const desiredYaw = Math.atan2(s.velocityX, s.velocityZ);
      const deltaYaw = shortestAngleDelta(root.rotation.y, desiredYaw);
      const turnStep = THREE.MathUtils.clamp(deltaYaw, -dt * 5.2, dt * 5.2);
      root.rotation.y += turnStep;
      yawRate = turnStep / Math.max(0.001, dt);
    }

    // Occasional upper-body call-for-pass or shielding layer
    const upperLayer: UpperBodyLayerId =
      index === 3 && Math.sin(this.elapsed * 0.9) > 0.55
        ? 'callForPass'
        : index === 7 && Math.sin(this.elapsed * 0.7) > 0.6
          ? 'shieldBall'
          : 'none';
    s.controller.setUpperBodyLayer(upperLayer, 0.82);

    s.controller.update(dt, {
      velocityX: s.velocityX,
      velocityZ: s.velocityZ,
      facingYawRad: root.rotation.y,
      forwardAccel,
      yawRateRadPerSec: yawRate,
      isDribbling: index === 2 || index === 6,
      isSprinting: speed > 6.2,
      ballWorldPos,
    });
  }

  private updateLabActor(
    s: PlayerMotionState,
    index: number,
    dt: number,
    ballWorldPos: THREE.Vector3 | null
  ): void {
    const labShowcaseStates: readonly AnimationStateId[] = [
      'sprint',
      'dribble',
      'shootPower',
      'shootCurled',
      'tackleSlide',
      'gkDiveRight',
    ];
    const desired = labShowcaseStates[index % labShowcaseStates.length]!;
    const root = s.controller.handle.root;

    if (desired === 'sprint' || desired === 'dribble') {
      const speed = desired === 'sprint' ? 7.4 : 4.1;
      s.controller.update(dt, {
        velocityX: Math.sin(root.rotation.y) * speed,
        velocityZ: Math.cos(root.rotation.y) * speed,
        facingYawRad: root.rotation.y,
        isDribbling: desired === 'dribble',
        isSprinting: desired === 'sprint',
        ballWorldPos,
      });
      return;
    }

    s.actionTimer -= dt;
    if (!s.controller.isPlayingOneShot() && s.actionTimer <= 0) {
      const localBall = new THREE.Vector3(0, 0.11, 0.55)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), root.rotation.y)
        .add(root.position);
      s.controller.playAction(desired, { ballWorldPos: localBall });
      s.actionTimer = 1.6;
    }

    s.controller.update(dt, {
      velocityX: 0,
      velocityZ: 0,
      facingYawRad: root.rotation.y,
      ballWorldPos,
    });
  }
}

function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}
