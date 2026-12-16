import * as THREE from 'three';
import { HumanoidBoneName } from '../characters/CharacterTypes';
import { FootIKResult } from './AnimationTypes';

/**
 * Analytic 2-bone (Hip -> Knee -> Ankle) Foot IK and Foot-to-Ball Contact Solver.
 *
 * Solves exact cosine-law leg angles in Hips-local space after AnimationMixer.update() so:
 *  1. Pelvis pitch, twist, and sway never introduce leg-angle error.
 *  2. Pelvis drop is computed once across both planted legs so neither leg disturbs the other.
 *  3. Planted feet stay locked within < 1 cm of the turf plane; swing feet never clip below turf.
 *  4. Knees always flex forward anatomically (positive X rotation, 0..130 deg).
 *  5. During kick impact windows, the striking foot aligns accurately toward the ball contact point.
 */
export class FootIKSolver {
  private readonly ankleRestHeight = 0.095;
  private readonly thighLen = 0.41;
  private readonly shinLen = 0.40;
  private readonly maxReach = 0.806;
  private readonly minReach = 0.24;

  // Reusable scratch vectors/matrices (zero per-frame heap allocations)
  private readonly tmpHipPos = new THREE.Vector3();
  private readonly tmpFootPos = new THREE.Vector3();
  private readonly tmpTargetWorld = new THREE.Vector3();
  private readonly tmpTargetHips = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpWorldPos = new THREE.Vector3();
  private readonly tmpInvHips = new THREE.Matrix4();

  public solve(
    root: THREE.Group,
    bones: Record<HumanoidBoneName, THREE.Bone>,
    options: {
      groundY?: number;
      leftPlantWeight: number;
      rightPlantWeight: number;
      strikingFoot?: 'left' | 'right' | null;
      kickBlendWeight?: number;
      ballWorldPos?: THREE.Vector3 | null;
      disableGroundClamp?: boolean;
    }
  ): FootIKResult {
    const groundY = options.groundY ?? 0;
    const heightScale = root.scale.y || 1;
    const desiredAnkleWorldY = groundY + this.ankleRestHeight * heightScale;

    root.updateMatrixWorld(true);

    // 1. Pre-pass: compute unified pelvis drop if any planted foot exceeds max leg reach
    if (!options.disableGroundClamp) {
      const dropL = options.leftPlantWeight > 0.5 ? this.computeRequiredPelvisDrop(bones, 'left', desiredAnkleWorldY) : 0;
      const dropR = options.rightPlantWeight > 0.5 ? this.computeRequiredPelvisDrop(bones, 'right', desiredAnkleWorldY) : 0;
      const pelvisDrop = Math.min(0.16, Math.max(dropL, dropR));
      if (pelvisDrop > 0.001) {
        bones.Hips.position.y -= pelvisDrop;
        root.updateMatrixWorld(true);
      }

      this.clampFootToGround(root, bones, 'left', desiredAnkleWorldY, options.leftPlantWeight);
      this.clampFootToGround(root, bones, 'right', desiredAnkleWorldY, options.rightPlantWeight);
    }

    // 2. Foot-to-ball contact synchronization during kick impact window
    let contactDistanceMeters: number | null = null;
    if (
      options.strikingFoot &&
      options.ballWorldPos &&
      (options.kickBlendWeight ?? 0) > 0.01
    ) {
      const blend = THREE.MathUtils.clamp(options.kickBlendWeight ?? 0, 0, 1);
      this.alignFootToBall(root, bones, options.strikingFoot, options.ballWorldPos, desiredAnkleWorldY, blend);
      root.updateMatrixWorld(true);

      const footBone = options.strikingFoot === 'left' ? bones.LeftFoot : bones.RightFoot;
      const toeBone = options.strikingFoot === 'left' ? bones.LeftToeBase : bones.RightToeBase;
      footBone.getWorldPosition(this.tmpFootPos);
      toeBone.getWorldPosition(this.tmpWorldPos);
      // Contact point is midpoint between instep (foot) and toe-base
      this.tmpFootPos.lerp(this.tmpWorldPos, 0.55);
      contactDistanceMeters = this.tmpFootPos.distanceTo(options.ballWorldPos);
    } else {
      root.updateMatrixWorld(true);
    }

    bones.LeftFoot.getWorldPosition(this.tmpFootPos);
    const leftFootWorldY = this.tmpFootPos.y;
    bones.RightFoot.getWorldPosition(this.tmpFootPos);
    const rightFootWorldY = this.tmpFootPos.y;

    return {
      leftFootWorldY,
      rightFootWorldY,
      leftPlanted: options.leftPlantWeight > 0.5,
      rightPlanted: options.rightPlantWeight > 0.5,
      contactDistanceMeters,
    };
  }

  private computeRequiredPelvisDrop(
    bones: Record<HumanoidBoneName, THREE.Bone>,
    side: 'left' | 'right',
    desiredAnkleWorldY: number
  ): number {
    const upLeg = side === 'left' ? bones.LeftUpLeg : bones.RightUpLeg;
    const foot = side === 'left' ? bones.LeftFoot : bones.RightFoot;

    foot.getWorldPosition(this.tmpFootPos);
    this.tmpTargetWorld.set(this.tmpFootPos.x, desiredAnkleWorldY, this.tmpFootPos.z);

    this.tmpInvHips.copy(bones.Hips.matrixWorld).invert();
    this.tmpHipPos.copy(upLeg.position);
    this.tmpTargetHips.copy(this.tmpTargetWorld).applyMatrix4(this.tmpInvHips);
    this.tmpDir.subVectors(this.tmpTargetHips, this.tmpHipPos);

    const horizSq = this.tmpDir.x * this.tmpDir.x + this.tmpDir.z * this.tmpDir.z;
    const maxReachSq = this.maxReach * this.maxReach;
    if (horizSq >= maxReachSq * 0.92) {
      return Math.max(0, this.tmpDir.length() - this.maxReach + 0.01);
    }
    const maxVert = Math.sqrt(maxReachSq - horizSq);
    const currentVert = -this.tmpDir.y;
    return currentVert > maxVert ? currentVert - maxVert + 0.008 : 0;
  }

  private clampFootToGround(
    root: THREE.Group,
    bones: Record<HumanoidBoneName, THREE.Bone>,
    side: 'left' | 'right',
    desiredAnkleWorldY: number,
    weight: number
  ): void {
    const upLeg = side === 'left' ? bones.LeftUpLeg : bones.RightUpLeg;
    const knee = side === 'left' ? bones.LeftLeg : bones.RightLeg;
    const foot = side === 'left' ? bones.LeftFoot : bones.RightFoot;

    foot.getWorldPosition(this.tmpFootPos);
    const penetrating = this.tmpFootPos.y < desiredAnkleWorldY - 0.002;
    const effectiveWeight = penetrating || weight > 0.5 ? 1.0 : weight;

    if (effectiveWeight <= 0.02) return;
    if (!penetrating && Math.abs(desiredAnkleWorldY - this.tmpFootPos.y) < 0.002) return;

    this.tmpTargetWorld.set(this.tmpFootPos.x, desiredAnkleWorldY, this.tmpFootPos.z);
    this.tmpInvHips.copy(bones.Hips.matrixWorld).invert();
    this.tmpHipPos.copy(upLeg.position);
    this.tmpTargetHips.copy(this.tmpTargetWorld).applyMatrix4(this.tmpInvHips);

    this.solveTwoBoneLegAngles(upLeg, knee, foot, this.tmpHipPos, this.tmpTargetHips, effectiveWeight, true);
    root.updateMatrixWorld(true);
  }

  private alignFootToBall(
    root: THREE.Group,
    bones: Record<HumanoidBoneName, THREE.Bone>,
    side: 'left' | 'right',
    ballWorldPos: THREE.Vector3,
    desiredAnkleWorldY: number,
    weight: number
  ): void {
    const upLeg = side === 'left' ? bones.LeftUpLeg : bones.RightUpLeg;
    const knee = side === 'left' ? bones.LeftLeg : bones.RightLeg;
    const foot = side === 'left' ? bones.LeftFoot : bones.RightFoot;

    this.tmpInvHips.copy(bones.Hips.matrixWorld).invert();
    this.tmpHipPos.copy(upLeg.position);
    this.tmpTargetWorld.copy(ballWorldPos);
    this.tmpTargetWorld.y = Math.max(desiredAnkleWorldY, this.tmpTargetWorld.y);
    this.tmpTargetHips.copy(this.tmpTargetWorld).applyMatrix4(this.tmpInvHips);
    // Offset slightly back along -Z so instep/laces meet ball surface cleanly
    this.tmpTargetHips.z -= 0.08;

    this.solveTwoBoneLegAngles(upLeg, knee, foot, this.tmpHipPos, this.tmpTargetHips, weight, false);
    root.updateMatrixWorld(true);
  }

  /**
   * Analytic law-of-cosines 2-bone IK solver in Hips-local space (UpLeg's exact parent).
   * Legs point along -Y; -X swings thigh forward (+Z) and +X bends knee backward anatomically.
   */
  private solveTwoBoneLegAngles(
    upLeg: THREE.Bone,
    knee: THREE.Bone,
    foot: THREE.Bone,
    hipLocal: THREE.Vector3,
    targetHips: THREE.Vector3,
    weight: number,
    keepFootFlat: boolean
  ): void {
    this.tmpDir.subVectors(targetHips, hipLocal);
    const dist = THREE.MathUtils.clamp(this.tmpDir.length(), this.minReach, this.maxReach);

    const a = this.thighLen;
    const b = this.shinLen;
    const cosKnee = THREE.MathUtils.clamp((a * a + b * b - dist * dist) / (2 * a * b), -1, 1);
    const kneeInterior = Math.acos(cosKnee);
    const kneeBendRad = THREE.MathUtils.clamp(Math.PI - kneeInterior, 0.04, 2.25);

    const cosHipOffset = THREE.MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1);
    const hipOffsetRad = Math.acos(cosHipOffset);

    const downY = Math.max(0.05, -this.tmpDir.y);
    const forwardPitch = Math.atan2(this.tmpDir.z, downY);
    const desiredUpLegX = -(forwardPitch + hipOffsetRad);
    const lateralAngle = THREE.MathUtils.clamp(Math.atan2(this.tmpDir.x, downY), -0.45, 0.45);

    upLeg.rotation.x = THREE.MathUtils.lerp(upLeg.rotation.x, desiredUpLegX, weight);
    upLeg.rotation.y = THREE.MathUtils.lerp(upLeg.rotation.y, 0, weight);
    upLeg.rotation.z = THREE.MathUtils.lerp(upLeg.rotation.z, lateralAngle, weight);
    knee.rotation.x = THREE.MathUtils.lerp(knee.rotation.x, kneeBendRad, weight);

    if (keepFootFlat) {
      const desiredFootX = -(upLeg.rotation.x + knee.rotation.x);
      foot.rotation.x = THREE.MathUtils.lerp(foot.rotation.x, THREE.MathUtils.clamp(desiredFootX, -0.7, 0.7), weight);
    }
  }
}
