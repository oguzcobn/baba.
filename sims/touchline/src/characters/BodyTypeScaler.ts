import * as THREE from 'three';
import { BodyType, FaceStructure, HumanoidBoneName, PlayerAppearance, PlayerRole } from './CharacterTypes';

interface BodyProportionProfile {
  shoulderScaleX: number;
  chestScaleX: number;
  chestScaleZ: number;
  hipsScaleX: number;
  armScaleYZ: number;
  legScaleXZ: number;
}

const BODY_PROFILES: Record<BodyType, BodyProportionProfile> = {
  agile: {
    shoulderScaleX: 0.94,
    chestScaleX: 0.93,
    chestScaleZ: 0.92,
    hipsScaleX: 0.94,
    armScaleYZ: 0.92,
    legScaleXZ: 0.94,
  },
  balanced: {
    shoulderScaleX: 1.0,
    chestScaleX: 1.0,
    chestScaleZ: 1.0,
    hipsScaleX: 1.0,
    armScaleYZ: 1.0,
    legScaleXZ: 1.0,
  },
  athletic: {
    shoulderScaleX: 1.07,
    chestScaleX: 1.05,
    chestScaleZ: 1.04,
    hipsScaleX: 0.98,
    armScaleYZ: 1.04,
    legScaleXZ: 1.04,
  },
  powerful: {
    shoulderScaleX: 1.14,
    chestScaleX: 1.12,
    chestScaleZ: 1.12,
    hipsScaleX: 1.08,
    armScaleYZ: 1.12,
    legScaleXZ: 1.12,
  },
  goalkeeper: {
    shoulderScaleX: 1.10,
    chestScaleX: 1.06,
    chestScaleZ: 1.04,
    hipsScaleX: 1.02,
    armScaleYZ: 1.05,
    legScaleXZ: 1.04,
  },
};

const FACE_SCALES: Record<FaceStructure, [number, number, number]> = {
  sharp: [0.95, 1.03, 1.02],
  broad: [1.08, 0.98, 1.03],
  oval: [1.0, 1.01, 1.0],
};

const BASE_RIG_HEIGHT_METERS = 1.80;

/**
 * Applies anatomically plausible height, weight/body-type bone scaling,
 * and facial structure variations to a cloned Mixamo-compatible humanoid skeleton.
 */
export function applyBodyTypeAndProportions(
  root: THREE.Group,
  bones: Record<HumanoidBoneName, THREE.Bone>,
  appearance: PlayerAppearance
): void {
  const heightScale = THREE.MathUtils.clamp(appearance.heightMeters, 1.65, 2.02) / BASE_RIG_HEIGHT_METERS;
  root.scale.setScalar(heightScale);

  const profile = BODY_PROFILES[appearance.bodyType];
  // Subtle additional mass modulation from weightKg relative to height-expected mass
  const expectedKg = 74 * heightScale * heightScale;
  const massFactor = THREE.MathUtils.clamp(1 + (appearance.weightKg - expectedKg) / 140, 0.92, 1.12);

  bones.Spine1.scale.set(profile.chestScaleX * massFactor, 1, profile.chestScaleZ * massFactor);
  bones.Spine2.scale.set(profile.shoulderScaleX * massFactor, 1, profile.chestScaleZ * massFactor);

  // Counter-scale Neck & Head so torso width doesn't stretch the head unnaturally
  const invX = 1 / Math.max(0.5, bones.Spine1.scale.x * bones.Spine2.scale.x);
  const invZ = 1 / Math.max(0.5, bones.Spine1.scale.z * bones.Spine2.scale.z);
  const [fx, fy, fz] = FACE_SCALES[appearance.faceStructure];
  bones.Head.scale.set(invX * fx, fy, invZ * fz);

  bones.LeftArm.scale.set(1, profile.armScaleYZ * massFactor, profile.armScaleYZ * massFactor);
  bones.RightArm.scale.set(1, profile.armScaleYZ * massFactor, profile.armScaleYZ * massFactor);

  bones.LeftUpLeg.scale.set(profile.legScaleXZ * massFactor, 1, profile.legScaleXZ * massFactor);
  bones.RightUpLeg.scale.set(profile.legScaleXZ * massFactor, 1, profile.legScaleXZ * massFactor);
}

/**
 * Applies a natural, expressive athletic resting stance (never a rigid T-pose).
 * Phase 04's AnimationStateMachine will drive these exact bone rotations dynamically.
 */
export function applyAthleticReadyPose(
  bones: Record<HumanoidBoneName, THREE.Bone>,
  role: PlayerRole,
  variantSeed = 0
): void {
  const deg = THREE.MathUtils.degToRad;
  const sway = Math.sin(variantSeed * 2.3) * 3;

  if (role === 'GK') {
    // Goalkeeper ready crouch: knees bent, torso forward, gloved hands poised
    bones.Hips.position.y -= 0.075;
    bones.Spine.rotation.set(deg(14), 0, 0);
    bones.Spine1.rotation.set(deg(10), 0, 0);
    bones.Neck.rotation.set(deg(-14), 0, 0);

    bones.LeftUpLeg.rotation.set(deg(-24), deg(8), deg(-5));
    bones.LeftLeg.rotation.set(deg(44), 0, 0);
    bones.LeftFoot.rotation.set(deg(-20), 0, 0);

    bones.RightUpLeg.rotation.set(deg(-24), deg(-8), deg(5));
    bones.RightLeg.rotation.set(deg(44), 0, 0);
    bones.RightFoot.rotation.set(deg(-20), 0, 0);

    // Arms lowered from T-pose and bent forward into ready catching stance
    bones.LeftShoulder.rotation.set(0, 0, deg(-8));
    bones.LeftArm.rotation.set(deg(-14), deg(26), deg(-56));
    bones.LeftForeArm.rotation.set(0, deg(48), deg(12));
    bones.RightShoulder.rotation.set(0, 0, deg(8));
    bones.RightArm.rotation.set(deg(-14), deg(-26), deg(56));
    bones.RightForeArm.rotation.set(0, deg(-48), deg(-12));
    return;
  }

  // Outfield athletic stance: relaxed arms at sides, slight knee readiness, natural head turn
  bones.Hips.position.y -= 0.025;
  bones.Spine.rotation.set(deg(5), deg(sway), 0);
  bones.Spine1.rotation.set(deg(4), deg(-sway * 0.5), 0);
  bones.Head.rotation.set(deg(-5), deg(sway * 1.4), 0);

  // Arms dropped naturally from T-pose (-72 deg / +72 deg around Z) with slight elbow bend
  bones.LeftShoulder.rotation.set(0, 0, deg(-6));
  bones.LeftArm.rotation.set(deg(6 + sway), deg(-6), deg(-70));
  bones.LeftForeArm.rotation.set(0, deg(22), deg(-6));

  bones.RightShoulder.rotation.set(0, 0, deg(6));
  bones.RightArm.rotation.set(deg(8 - sway), deg(6), deg(70));
  bones.RightForeArm.rotation.set(0, deg(-22), deg(6));

  // Athletic staggered footing
  bones.LeftUpLeg.rotation.set(deg(-10), deg(5), deg(-2));
  bones.LeftLeg.rotation.set(deg(18), 0, 0);
  bones.LeftFoot.rotation.set(deg(-8), 0, 0);

  bones.RightUpLeg.rotation.set(deg(-6), deg(-5), deg(2));
  bones.RightLeg.rotation.set(deg(12), 0, 0);
  bones.RightFoot.rotation.set(deg(-6), 0, 0);
}
