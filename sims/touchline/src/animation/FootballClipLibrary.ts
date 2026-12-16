import * as THREE from 'three';
import { HumanoidBoneName, MIXAMO_HUMANOID_BONES } from '../characters/CharacterTypes';
import {
  ALL_ANIMATION_STATES,
  AnimationClipMetadata,
  AnimationStateId,
  UPPER_BODY_BONES,
  UpperBodyLayerId,
} from './AnimationTypes';

const DEG = THREE.MathUtils.DEG2RAD;
const REST_HIPS_Y = 0.94;

type EulerTuple = [number, number, number];
type PoseMap = Partial<Record<HumanoidBoneName, EulerTuple>>;

interface KeyframePose {
  /** Normalized time in [0, 1] */
  t: number;
  /** Hips world-relative offset from rest (0, 0.94, 0) in meters */
  hipsOffset?: [number, number, number];
  /** Euler XYZ angles in degrees for each bone (defaults to athletic neutral) */
  rot: PoseMap;
}

const UPPER_BODY_SET = new Set<string>(UPPER_BODY_BONES);

/**
 * Default athletic neutral pose (arms relaxed down at sides, slight natural knee readiness).
 * Any bone omitted from a keyframe inherits this neutral so zero bones ever snap to T-pose.
 */
const ATHLETIC_NEUTRAL: Record<HumanoidBoneName, EulerTuple> = {
  Hips: [0, 0, 0],
  Spine: [4, 0, 0],
  Spine1: [3, 0, 0],
  Spine2: [2, 0, 0],
  Neck: [-4, 0, 0],
  Head: [-3, 0, 0],
  LeftShoulder: [0, 0, -6],
  LeftArm: [4, -6, -70],
  LeftForeArm: [0, -22, -6],
  LeftHand: [0, 0, 0],
  RightShoulder: [0, 0, 6],
  RightArm: [4, 6, 70],
  RightForeArm: [0, 22, 6],
  RightHand: [0, 0, 0],
  LeftUpLeg: [-6, 3, -2],
  LeftLeg: [12, 0, 0],
  LeftFoot: [-6, 0, 0],
  LeftToeBase: [0, 0, 0],
  RightUpLeg: [-6, -3, 2],
  RightLeg: [12, 0, 0],
  RightFoot: [-6, 0, 0],
  RightToeBase: [0, 0, 0],
};

function buildClipFromPoses(
  name: string,
  duration: number,
  frames: readonly KeyframePose[],
  boneFilter?: Set<string>
): THREE.AnimationClip {
  const times = frames.map((f) => f.t * duration);
  const tracks: THREE.KeyframeTrack[] = [];

  // Hips position track (only when not filtered out by upper-body mask)
  if (!boneFilter || boneFilter.has('Hips')) {
    const posValues: number[] = [];
    for (const f of frames) {
      const off = f.hipsOffset ?? [0, 0, 0];
      posValues.push(off[0], REST_HIPS_Y + off[1], off[2]);
    }
    tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, posValues));
  }

  const euler = new THREE.Euler(0, 0, 0, 'XYZ');
  const quat = new THREE.Quaternion();

  for (const bone of MIXAMO_HUMANOID_BONES) {
    if (boneFilter && !boneFilter.has(bone)) continue;
    const quatValues: number[] = [];
    const base = ATHLETIC_NEUTRAL[bone];

    for (const f of frames) {
      const deg = f.rot[bone] ?? base;
      euler.set(deg[0] * DEG, deg[1] * DEG, deg[2] * DEG, 'XYZ');
      quat.setFromEuler(euler);
      quatValues.push(quat.x, quat.y, quat.z, quat.w);
    }

    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, quatValues));
  }

  return new THREE.AnimationClip(name, duration, tracks);
}

/**
 * Generates a biomechanically grounded cyclic bipedal gait clip (walk, jog, run, sprint, dribble).
 * Samples 9 evenly spaced phases [0..1] for smooth sinusoidal hip bob, pelvic twist,
 * counter-phase arm drive, and anatomical knee flexion (always >= 4 deg, never hyperextended).
 */
function buildCyclicGaitClip(
  name: string,
  params: {
    duration: number;
    thighForwardDeg: number;
    thighBackDeg: number;
    kneeSwingDeg: number;
    kneeStanceDeg: number;
    armSwingDeg: number;
    elbowBendDeg: number;
    armDropDeg: number;
    torsoLeanDeg: number;
    torsoTwistDeg: number;
    hipsBobMeters: number;
    hipsDropMeters: number;
    hipSwayZDeg: number;
    toeOffDeg: number;
  }
): THREE.AnimationClip {
  const steps = 8;
  const frames: KeyframePose[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const phi = t * Math.PI * 2;
    const sinL = Math.sin(phi);
    const cosL = Math.cos(phi);
    const sinR = Math.sin(phi + Math.PI);
    const cosR = Math.cos(phi + Math.PI);

    // Thigh: negative X = forward swing, positive X = backward push-off
    const leftThighX = sinL >= 0 ? -sinL * params.thighForwardDeg : -sinL * params.thighBackDeg;
    const rightThighX = sinR >= 0 ? -sinR * params.thighForwardDeg : -sinR * params.thighBackDeg;

    // Knee flexion: peaks during swing recovery (when cos > 0), soft bend on stance
    const leftKneeX =
      params.kneeStanceDeg + Math.max(0, cosL) * (params.kneeSwingDeg - params.kneeStanceDeg) + Math.max(0, -sinL) * 10;
    const rightKneeX =
      params.kneeStanceDeg + Math.max(0, cosR) * (params.kneeSwingDeg - params.kneeStanceDeg) + Math.max(0, -sinR) * 10;

    // Ankle: dorsiflex slightly on heel strike, plantarflex on push-off
    const leftFootX = -leftThighX * 0.28 - leftKneeX * 0.35 + Math.max(0, -sinL) * params.toeOffDeg;
    const rightFootX = -rightThighX * 0.28 - rightKneeX * 0.35 + Math.max(0, -sinR) * params.toeOffDeg;

    // Arms counter-swing opposite to legs (right arm swings forward with left leg)
    const leftArmX = sinL * params.armSwingDeg;
    const rightArmX = sinR * params.armSwingDeg;

    // Double-frequency vertical bob (lowest at mid-stance, highest at toe-off/flight)
    const bobY = -params.hipsDropMeters - Math.cos(phi * 2) * params.hipsBobMeters;
    const twistY = sinL * params.torsoTwistDeg;
    const swayZ = sinL * params.hipSwayZDeg;

    frames.push({
      t,
      hipsOffset: [0, bobY, 0],
      rot: {
        Hips: [params.torsoLeanDeg * 0.25, -twistY * 0.45, swayZ],
        Spine: [params.torsoLeanDeg * 0.45, twistY * 0.55, -swayZ * 0.5],
        Spine1: [params.torsoLeanDeg * 0.35, twistY * 0.55, -swayZ * 0.4],
        Spine2: [params.torsoLeanDeg * 0.2, twistY * 0.3, 0],
        Neck: [-params.torsoLeanDeg * 0.55, -twistY * 0.45, 0],
        Head: [-params.torsoLeanDeg * 0.45, -twistY * 0.35, 0],

        LeftShoulder: [0, twistY * 0.2, -6],
        LeftArm: [leftArmX, -8, -params.armDropDeg],
        LeftForeArm: [0, -(params.elbowBendDeg + Math.max(0, -leftArmX) * 0.35), -4],
        RightShoulder: [0, twistY * 0.2, 6],
        RightArm: [rightArmX, 8, params.armDropDeg],
        RightForeArm: [0, (params.elbowBendDeg + Math.max(0, -rightArmX) * 0.35), 4],

        LeftUpLeg: [leftThighX, 2, -2],
        LeftLeg: [leftKneeX, 0, 0],
        LeftFoot: [leftFootX, 0, 0],
        LeftToeBase: [Math.max(0, -sinL) * 14, 0, 0],

        RightUpLeg: [rightThighX, -2, 2],
        RightLeg: [rightKneeX, 0, 0],
        RightFoot: [rightFootX, 0, 0],
        RightToeBase: [Math.max(0, -sinR) * 14, 0, 0],
      },
    });
  }

  return buildClipFromPoses(name, params.duration, frames);
}

/**
 * Generates a one-shot football kick/pass clip with wind-up, plant-foot anchor,
 * explosive hip-snap impact at impactPhase, and athletic follow-through.
 */
function buildKickClip(
  name: string,
  params: {
    duration: number;
    windupThighDeg: number;
    windupKneeDeg: number;
    impactThighDeg: number;
    impactKneeDeg: number;
    followThighDeg: number;
    torsoLeanDeg: number;
    torsoTwistWindup: number;
    torsoTwistFollow: number;
    footYawDeg: number;
    footPitchDeg: number;
    hipsDrop: number;
  }
): THREE.AnimationClip {
  const frames: KeyframePose[] = [
    // 0.00: Approach & plant left foot
    {
      t: 0.0,
      hipsOffset: [0, -params.hipsDrop * 0.6, 0],
      rot: {
        Spine: [8, -8, 0],
        Spine1: [6, -6, 0],
        LeftUpLeg: [-18, 4, -3],
        LeftLeg: [24, 0, 0],
        LeftFoot: [-6, 0, 0],
        RightUpLeg: [10, -4, 3],
        RightLeg: [28, 0, 0],
        RightFoot: [8, 0, 0],
        LeftArm: [-18, -10, -60],
        LeftForeArm: [0, -38, -8],
        RightArm: [14, 10, 64],
        RightForeArm: [0, 32, 8],
      },
    },
    // 0.28: Backswing / wind-up (right leg cocked back, left arm out for balance)
    {
      t: 0.28,
      hipsOffset: [0, -params.hipsDrop, 0],
      rot: {
        Hips: [params.torsoLeanDeg * 0.3, params.torsoTwistWindup * 0.5, 4],
        Spine: [params.torsoLeanDeg * 0.5, params.torsoTwistWindup, 6],
        Spine1: [params.torsoLeanDeg * 0.4, params.torsoTwistWindup * 0.7, 5],
        Neck: [-10, -params.torsoTwistWindup * 0.7, -4],
        LeftUpLeg: [-24, 6, -4],
        LeftLeg: [34, 0, 0],
        LeftFoot: [-10, 0, 0],
        RightUpLeg: [params.windupThighDeg, -8, 4],
        RightLeg: [params.windupKneeDeg, 0, 0],
        RightFoot: [params.footPitchDeg, params.footYawDeg, 0],
        LeftArm: [-24, -18, -36],
        LeftForeArm: [0, -34, -8],
        RightArm: [28, 12, 62],
        RightForeArm: [0, 44, 8],
      },
    },
    // 0.52: Peak foot-to-ball contact
    {
      t: 0.52,
      hipsOffset: [0, -params.hipsDrop * 0.85, 0.04],
      rot: {
        Hips: [params.torsoLeanDeg * 0.2, 6, -5],
        Spine: [params.torsoLeanDeg * 0.5, 10, -6],
        Spine1: [params.torsoLeanDeg * 0.3, 12, -5],
        Neck: [-8, -14, 4],
        LeftUpLeg: [-14, 4, -5],
        LeftLeg: [24, 0, 0],
        LeftFoot: [-10, 0, 0],
        RightUpLeg: [params.impactThighDeg, params.footYawDeg * 0.4, 3],
        RightLeg: [params.impactKneeDeg, 0, 0],
        RightFoot: [params.footPitchDeg, params.footYawDeg, 0],
        LeftArm: [18, -14, -46],
        LeftForeArm: [0, -42, -8],
        RightArm: [-22, 16, 54],
        RightForeArm: [0, 48, 8],
      },
    },
    // 0.78: Follow-through across body
    {
      t: 0.78,
      hipsOffset: [0, -params.hipsDrop * 0.35, 0.08],
      rot: {
        Hips: [4, params.torsoTwistFollow * 0.5, -7],
        Spine: [6, params.torsoTwistFollow, -8],
        Spine1: [4, params.torsoTwistFollow * 0.7, -5],
        Neck: [-6, -params.torsoTwistFollow * 0.8, 5],
        LeftUpLeg: [-8, 2, -4],
        LeftLeg: [14, 0, 0],
        LeftFoot: [-6, 0, 0],
        RightUpLeg: [params.followThighDeg, 10, -4],
        RightLeg: [22, 0, 0],
        RightFoot: [16, 4, 0],
        LeftArm: [28, -10, -56],
        LeftForeArm: [0, -44, -8],
        RightArm: [-30, 14, 44],
        RightForeArm: [0, 52, 8],
      },
    },
    // 1.00: Recover to athletic stance
    {
      t: 1.0,
      hipsOffset: [0, -0.025, 0],
      rot: {},
    },
  ];
  return buildClipFromPoses(name, params.duration, frames);
}

/**
 * Shared, immutable library of all 32 football AnimationClips + 4 upper-body-masked overlay clips.
 * One FootballClipLibrary instance feeds every player's AnimationMixer with zero clip duplication.
 */
export class FootballClipLibrary {
  private readonly clips = new Map<AnimationStateId, THREE.AnimationClip>();
  private readonly metadata = new Map<AnimationStateId, AnimationClipMetadata>();
  private readonly upperLayerClips = new Map<Exclude<UpperBodyLayerId, 'none'>, THREE.AnimationClip>();

  constructor() {
    this.buildAllClips();
    this.buildUpperBodyOverlayClips();
  }

  public getClip(state: AnimationStateId): THREE.AnimationClip {
    const clip = this.clips.get(state);
    if (!clip) {
      throw new Error(`Missing AnimationClip for state "${state}"`);
    }
    return clip;
  }

  public getMetadata(state: AnimationStateId): AnimationClipMetadata {
    const meta = this.metadata.get(state);
    if (!meta) {
      throw new Error(`Missing AnimationClipMetadata for state "${state}"`);
    }
    return meta;
  }

  public getUpperLayerClip(layer: Exclude<UpperBodyLayerId, 'none'>): THREE.AnimationClip {
    const clip = this.upperLayerClips.get(layer);
    if (!clip) {
      throw new Error(`Missing upper-body layer clip "${layer}"`);
    }
    return clip;
  }

  public listStates(): readonly AnimationStateId[] {
    return ALL_ANIMATION_STATES;
  }

  private register(meta: AnimationClipMetadata, clip: THREE.AnimationClip): void {
    this.metadata.set(meta.id, meta);
    this.clips.set(meta.id, clip);
  }

  private buildAllClips(): void {
    // 1. Idle & breathing
    this.register(
      { id: 'idle', duration: 2.6, loop: true, referenceSpeedMps: 0, crossfadeSec: 0.22 },
      buildClipFromPoses('idle', 2.6, [
        {
          t: 0.0,
          hipsOffset: [0, -0.024, 0],
          rot: {
            Spine: [5, 2, 0],
            Spine1: [4, -1, 0],
            Head: [-5, 4, 0],
            LeftUpLeg: [-10, 5, -2],
            LeftLeg: [18, 0, 0],
            LeftFoot: [-8, 0, 0],
            RightUpLeg: [-7, -5, 2],
            RightLeg: [13, 0, 0],
            RightFoot: [-6, 0, 0],
          },
        },
        {
          t: 0.5,
          hipsOffset: [0, -0.014, 0],
          rot: {
            Spine: [3, -2, 0],
            Spine1: [2, 2, 0],
            Head: [-3, -5, 0],
            LeftArm: [6, -4, -67],
            RightArm: [6, 4, 67],
            LeftUpLeg: [-8, 5, -2],
            LeftLeg: [15, 0, 0],
            LeftFoot: [-7, 0, 0],
            RightUpLeg: [-9, -5, 2],
            RightLeg: [16, 0, 0],
            RightFoot: [-7, 0, 0],
          },
        },
        {
          t: 1.0,
          hipsOffset: [0, -0.024, 0],
          rot: {
            Spine: [5, 2, 0],
            Spine1: [4, -1, 0],
            Head: [-5, 4, 0],
            LeftUpLeg: [-10, 5, -2],
            LeftLeg: [18, 0, 0],
            LeftFoot: [-8, 0, 0],
            RightUpLeg: [-7, -5, 2],
            RightLeg: [13, 0, 0],
            RightFoot: [-6, 0, 0],
          },
        },
      ])
    );

    // 2. Walk
    this.register(
      {
        id: 'walk',
        duration: 1.04,
        loop: true,
        referenceSpeedMps: 1.48,
        crossfadeSec: 0.2,
        leftFootPlantPhase: 0.5,
        rightFootPlantPhase: 0.0,
      },
      buildCyclicGaitClip('walk', {
        duration: 1.04,
        thighForwardDeg: 22,
        thighBackDeg: 18,
        kneeSwingDeg: 42,
        kneeStanceDeg: 8,
        armSwingDeg: 16,
        elbowBendDeg: 20,
        armDropDeg: 70,
        torsoLeanDeg: 5,
        torsoTwistDeg: 6,
        hipsBobMeters: 0.018,
        hipsDropMeters: 0.025,
        hipSwayZDeg: 2.2,
        toeOffDeg: 10,
      })
    );

    // 3. Jog
    this.register(
      {
        id: 'jog',
        duration: 0.72,
        loop: true,
        referenceSpeedMps: 3.25,
        crossfadeSec: 0.18,
        leftFootPlantPhase: 0.5,
        rightFootPlantPhase: 0.0,
      },
      buildCyclicGaitClip('jog', {
        duration: 0.72,
        thighForwardDeg: 34,
        thighBackDeg: 26,
        kneeSwingDeg: 68,
        kneeStanceDeg: 14,
        armSwingDeg: 32,
        elbowBendDeg: 56,
        armDropDeg: 66,
        torsoLeanDeg: 11,
        torsoTwistDeg: 10,
        hipsBobMeters: 0.032,
        hipsDropMeters: 0.042,
        hipSwayZDeg: 3.0,
        toeOffDeg: 16,
      })
    );

    // 4. Run
    this.register(
      {
        id: 'run',
        duration: 0.56,
        loop: true,
        referenceSpeedMps: 5.45,
        crossfadeSec: 0.16,
        leftFootPlantPhase: 0.5,
        rightFootPlantPhase: 0.0,
      },
      buildCyclicGaitClip('run', {
        duration: 0.56,
        thighForwardDeg: 46,
        thighBackDeg: 35,
        kneeSwingDeg: 90,
        kneeStanceDeg: 16,
        armSwingDeg: 36,
        elbowBendDeg: 68,
        armDropDeg: 62,
        torsoLeanDeg: 18,
        torsoTwistDeg: 14,
        hipsBobMeters: 0.042,
        hipsDropMeters: 0.055,
        hipSwayZDeg: 3.6,
        toeOffDeg: 20,
      })
    );

    // 5. Sprint
    this.register(
      {
        id: 'sprint',
        duration: 0.44,
        loop: true,
        referenceSpeedMps: 7.9,
        crossfadeSec: 0.14,
        leftFootPlantPhase: 0.5,
        rightFootPlantPhase: 0.0,
      },
      buildCyclicGaitClip('sprint', {
        duration: 0.44,
        thighForwardDeg: 58,
        thighBackDeg: 44,
        kneeSwingDeg: 108,
        kneeStanceDeg: 18,
        armSwingDeg: 44,
        elbowBendDeg: 78,
        armDropDeg: 58,
        torsoLeanDeg: 25,
        torsoTwistDeg: 18,
        hipsBobMeters: 0.048,
        hipsDropMeters: 0.068,
        hipSwayZDeg: 4.2,
        toeOffDeg: 24,
      })
    );

    // 6. Accelerate (explosive forward drive)
    this.register(
      {
        id: 'accelerate',
        duration: 0.5,
        loop: true,
        referenceSpeedMps: 4.8,
        crossfadeSec: 0.14,
        leftFootPlantPhase: 0.5,
        rightFootPlantPhase: 0.0,
      },
      buildCyclicGaitClip('accelerate', {
        duration: 0.5,
        thighForwardDeg: 54,
        thighBackDeg: 40,
        kneeSwingDeg: 98,
        kneeStanceDeg: 24,
        armSwingDeg: 58,
        elbowBendDeg: 88,
        armDropDeg: 56,
        torsoLeanDeg: 32,
        torsoTwistDeg: 16,
        hipsBobMeters: 0.036,
        hipsDropMeters: 0.085,
        hipSwayZDeg: 4.0,
        toeOffDeg: 22,
      })
    );

    // 7. Decelerate (low center of gravity braking plant)
    this.register(
      { id: 'decelerate', duration: 0.48, loop: false, referenceSpeedMps: 1.8, crossfadeSec: 0.14 },
      buildClipFromPoses('decelerate', 0.48, [
        {
          t: 0.0,
          hipsOffset: [0, -0.07, 0],
          rot: {
            Spine: [6, 0, 0],
            LeftUpLeg: [-36, 6, -4],
            LeftLeg: [42, 0, 0],
            LeftFoot: [-16, 0, 0],
            RightUpLeg: [14, -4, 4],
            RightLeg: [36, 0, 0],
            LeftArm: [-18, -14, -48],
            RightArm: [-18, 14, 48],
          },
        },
        {
          t: 0.55,
          hipsOffset: [0, -0.13, 0],
          rot: {
            Hips: [-6, 0, 0],
            Spine: [-6, 0, 0],
            Spine1: [-4, 0, 0],
            LeftUpLeg: [-44, 8, -5],
            LeftLeg: [58, 0, 0],
            LeftFoot: [-22, 0, 0],
            RightUpLeg: [-20, -8, 5],
            RightLeg: [54, 0, 0],
            RightFoot: [-14, 0, 0],
            LeftArm: [-10, -20, -40],
            LeftForeArm: [0, -52, -10],
            RightArm: [-10, 20, 40],
            RightForeArm: [0, 52, 10],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.03, 0], rot: {} },
      ])
    );

    // 8 & 9. Lateral strafing (Left & Right)
    for (const dir of [-1, 1] as const) {
      const id: AnimationStateId = dir === 1 ? 'strafeLeft' : 'strafeRight';
      this.register(
        {
          id,
          duration: 0.68,
          loop: true,
          referenceSpeedMps: 2.4,
          crossfadeSec: 0.16,
          leftFootPlantPhase: 0.5,
          rightFootPlantPhase: 0.0,
        },
        buildClipFromPoses(id, 0.68, [
          {
            t: 0.0,
            hipsOffset: [0, -0.085, 0],
            rot: {
              Spine: [14, 0, dir * -6],
              Spine1: [10, 0, dir * -4],
              LeftUpLeg: [-24, 8, -16],
              LeftLeg: [46, 0, 0],
              LeftFoot: [-18, 0, 12],
              RightUpLeg: [-24, -8, 16],
              RightLeg: [46, 0, 0],
              RightFoot: [-18, 0, -12],
              LeftArm: [-12, -16, -48],
              LeftForeArm: [0, -46, -8],
              RightArm: [-12, 16, 48],
              RightForeArm: [0, 46, 8],
            },
          },
          {
            t: 0.5,
            hipsOffset: [0, -0.055, 0],
            rot: {
              Spine: [12, 0, dir * 5],
              LeftUpLeg: [-20, 4, -4],
              LeftLeg: [36, 0, 0],
              LeftFoot: [-16, 0, 2],
              RightUpLeg: [-20, -4, 4],
              RightLeg: [36, 0, 0],
              RightFoot: [-16, 0, -2],
              LeftArm: [-8, -12, -54],
              RightArm: [-8, 12, 54],
            },
          },
          {
            t: 1.0,
            hipsOffset: [0, -0.085, 0],
            rot: {
              Spine: [14, 0, dir * -6],
              Spine1: [10, 0, dir * -4],
              LeftUpLeg: [-24, 8, -16],
              LeftLeg: [46, 0, 0],
              LeftFoot: [-18, 0, 12],
              RightUpLeg: [-24, -8, 16],
              RightLeg: [46, 0, 0],
              RightFoot: [-18, 0, -12],
              LeftArm: [-12, -16, -48],
              LeftForeArm: [0, -46, -8],
              RightArm: [-12, 16, 48],
              RightForeArm: [0, 46, 8],
            },
          },
        ])
      );
    }

    // 10 & 11. Turn Left / Turn Right
    for (const dir of [1, -1] as const) {
      const id: AnimationStateId = dir === 1 ? 'turnLeft' : 'turnRight';
      this.register(
        { id, duration: 0.42, loop: false, referenceSpeedMps: 2.0, crossfadeSec: 0.14 },
        buildClipFromPoses(id, 0.42, [
          {
            t: 0.0,
            hipsOffset: [0, -0.06, 0],
            rot: {
              Hips: [6, dir * 12, dir * 8],
              Spine: [10, dir * 18, dir * 8],
              Head: [-6, dir * 24, 0],
              LeftUpLeg: [-24, dir * 10, -6],
              LeftLeg: [40, 0, 0],
              RightUpLeg: [-14, dir * 8, 6],
              RightLeg: [34, 0, 0],
              LeftArm: [-10, -12, -52],
              RightArm: [-10, 12, 52],
            },
          },
          {
            t: 0.5,
            hipsOffset: [0, -0.09, 0],
            rot: {
              Hips: [8, dir * 24, dir * 12],
              Spine: [12, dir * 22, dir * 10],
              Head: [-8, dir * 18, 0],
              LeftUpLeg: [-30, dir * 16, -8],
              LeftLeg: [50, 0, 0],
              RightUpLeg: [-22, dir * 14, 8],
              RightLeg: [44, 0, 0],
              LeftArm: [-16, -16, -44],
              RightArm: [12, 16, 44],
            },
          },
          { t: 1.0, hipsOffset: [0, -0.03, 0], rot: {} },
        ])
      );
    }

    // 12. Pivot 180 (sharp Cruyff/cutback turn)
    this.register(
      { id: 'pivot180', duration: 0.56, loop: false, referenceSpeedMps: 1.5, crossfadeSec: 0.14 },
      buildClipFromPoses('pivot180', 0.56, [
        {
          t: 0.0,
          hipsOffset: [0, -0.08, 0],
          rot: {
            Hips: [10, 20, 10],
            Spine: [16, 30, 8],
            LeftUpLeg: [-34, 14, -8],
            LeftLeg: [54, 0, 0],
            RightUpLeg: [-12, -10, 6],
            RightLeg: [36, 0, 0],
          },
        },
        {
          t: 0.45,
          hipsOffset: [0, -0.14, 0],
          rot: {
            Hips: [12, 42, 14],
            Spine: [18, 36, 12],
            Head: [-10, 32, 0],
            LeftUpLeg: [-42, 22, -10],
            LeftLeg: [68, 0, 0],
            RightUpLeg: [16, -16, 8],
            RightLeg: [48, 0, 0],
            LeftArm: [-24, -20, -38],
            RightArm: [24, 18, 42],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.03, 0], rot: {} },
      ])
    );

    // 13. Dribble (athletic low-center touch cadence)
    this.register(
      {
        id: 'dribble',
        duration: 0.62,
        loop: true,
        referenceSpeedMps: 4.2,
        crossfadeSec: 0.15,
        leftFootPlantPhase: 0.5,
        rightFootPlantPhase: 0.0,
      },
      buildCyclicGaitClip('dribble', {
        duration: 0.62,
        thighForwardDeg: 40,
        thighBackDeg: 28,
        kneeSwingDeg: 78,
        kneeStanceDeg: 20,
        armSwingDeg: 34,
        elbowBendDeg: 64,
        armDropDeg: 56,
        torsoLeanDeg: 20,
        torsoTwistDeg: 12,
        hipsBobMeters: 0.026,
        hipsDropMeters: 0.064,
        hipSwayZDeg: 4.0,
        toeOffDeg: 18,
      })
    );

    // 14. Inside-foot pass
    this.register(
      {
        id: 'passInside',
        duration: 0.56,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.14,
        impactPhase: 0.52,
        impactEventType: 'onKickImpact',
        strikingFoot: 'right',
      },
      buildKickClip('passInside', {
        duration: 0.56,
        windupThighDeg: 24,
        windupKneeDeg: 48,
        impactThighDeg: -26,
        impactKneeDeg: 18,
        followThighDeg: -42,
        torsoLeanDeg: 10,
        torsoTwistWindup: -18,
        torsoTwistFollow: 20,
        footYawDeg: 58,
        footPitchDeg: -4,
        hipsDrop: 0.06,
      })
    );

    // 15. Outside-foot (trivela) pass
    this.register(
      {
        id: 'passOutside',
        duration: 0.6,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.14,
        impactPhase: 0.52,
        impactEventType: 'onKickImpact',
        strikingFoot: 'right',
      },
      buildKickClip('passOutside', {
        duration: 0.6,
        windupThighDeg: 28,
        windupKneeDeg: 56,
        impactThighDeg: -30,
        impactKneeDeg: 16,
        followThighDeg: -46,
        torsoLeanDeg: 12,
        torsoTwistWindup: -24,
        torsoTwistFollow: 28,
        footYawDeg: -32,
        footPitchDeg: 18,
        hipsDrop: 0.075,
      })
    );

    // 16. Powerful shooting (laces drive)
    this.register(
      {
        id: 'shootPower',
        duration: 0.68,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.13,
        impactPhase: 0.52,
        impactEventType: 'onKickImpact',
        strikingFoot: 'right',
      },
      buildKickClip('shootPower', {
        duration: 0.68,
        windupThighDeg: 48,
        windupKneeDeg: 96,
        impactThighDeg: -36,
        impactKneeDeg: 14,
        followThighDeg: -72,
        torsoLeanDeg: 18,
        torsoTwistWindup: -34,
        torsoTwistFollow: 38,
        footYawDeg: 4,
        footPitchDeg: 34,
        hipsDrop: 0.095,
      })
    );

    // 17. Curled / finesse shot
    this.register(
      {
        id: 'shootCurled',
        duration: 0.7,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.14,
        impactPhase: 0.52,
        impactEventType: 'onKickImpact',
        strikingFoot: 'right',
      },
      buildKickClip('shootCurled', {
        duration: 0.7,
        windupThighDeg: 42,
        windupKneeDeg: 84,
        impactThighDeg: -34,
        impactKneeDeg: 16,
        followThighDeg: -64,
        torsoLeanDeg: 14,
        torsoTwistWindup: -38,
        torsoTwistFollow: 44,
        footYawDeg: 42,
        footPitchDeg: 20,
        hipsDrop: 0.09,
      })
    );

    // 18. Chip shot (scooping under the ball)
    this.register(
      {
        id: 'shootChip',
        duration: 0.62,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.14,
        impactPhase: 0.52,
        impactEventType: 'onKickImpact',
        strikingFoot: 'right',
      },
      buildKickClip('shootChip', {
        duration: 0.62,
        windupThighDeg: 30,
        windupKneeDeg: 62,
        impactThighDeg: -28,
        impactKneeDeg: 24,
        followThighDeg: -36,
        torsoLeanDeg: -6,
        torsoTwistWindup: -16,
        torsoTwistFollow: 14,
        footYawDeg: 12,
        footPitchDeg: -14,
        hipsDrop: 0.07,
      })
    );

    // 19. Jump (vertical aerial leap)
    this.register(
      { id: 'jump', duration: 0.78, loop: false, referenceSpeedMps: 0, crossfadeSec: 0.14 },
      buildClipFromPoses('jump', 0.78, [
        {
          t: 0.0,
          hipsOffset: [0, -0.16, 0],
          rot: {
            Spine: [18, 0, 0],
            LeftUpLeg: [-46, 4, -3],
            LeftLeg: [78, 0, 0],
            LeftFoot: [-24, 0, 0],
            RightUpLeg: [-46, -4, 3],
            RightLeg: [78, 0, 0],
            RightFoot: [-24, 0, 0],
            LeftArm: [28, -8, -60],
            RightArm: [28, 8, 60],
          },
        },
        {
          t: 0.45,
          hipsOffset: [0, 0.46, 0],
          rot: {
            Spine: [-6, 0, 0],
            LeftUpLeg: [-14, 2, -2],
            LeftLeg: [28, 0, 0],
            LeftFoot: [24, 0, 0],
            RightUpLeg: [-22, -2, 2],
            RightLeg: [38, 0, 0],
            RightFoot: [24, 0, 0],
            LeftArm: [-36, -12, -28],
            LeftForeArm: [0, -42, -8],
            RightArm: [-36, 12, 28],
            RightForeArm: [0, 42, 8],
          },
        },
        {
          t: 0.82,
          hipsOffset: [0, -0.11, 0],
          rot: {
            Spine: [14, 0, 0],
            LeftUpLeg: [-36, 4, -3],
            LeftLeg: [62, 0, 0],
            LeftFoot: [-20, 0, 0],
            RightUpLeg: [-36, -4, 3],
            RightLeg: [62, 0, 0],
            RightFoot: [-20, 0, 0],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.025, 0], rot: {} },
      ])
    );

    // 20. Header (aerial arch + forehead snap)
    this.register(
      {
        id: 'header',
        duration: 0.8,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.14,
        impactPhase: 0.48,
        impactEventType: 'onHeaderImpact',
      },
      buildClipFromPoses('header', 0.8, [
        {
          t: 0.0,
          hipsOffset: [0, -0.15, 0],
          rot: {
            Spine: [16, 0, 0],
            LeftUpLeg: [-42, 4, -3],
            LeftLeg: [74, 0, 0],
            RightUpLeg: [-42, -4, 3],
            RightLeg: [74, 0, 0],
          },
        },
        {
          t: 0.3,
          hipsOffset: [0, 0.42, 0],
          rot: {
            Spine: [-18, 0, 0],
            Spine1: [-14, 0, 0],
            Neck: [-12, 0, 0],
            Head: [-16, 0, 0],
            LeftUpLeg: [14, 0, -3],
            LeftLeg: [42, 0, 0],
            RightUpLeg: [14, 0, 3],
            RightLeg: [42, 0, 0],
            LeftArm: [12, -16, -26],
            RightArm: [12, 16, 26],
          },
        },
        {
          t: 0.48,
          hipsOffset: [0, 0.44, 0.08],
          rot: {
            Spine: [22, 0, 0],
            Spine1: [18, 0, 0],
            Neck: [14, 0, 0],
            Head: [18, 0, 0],
            LeftUpLeg: [-24, 0, -3],
            LeftLeg: [34, 0, 0],
            RightUpLeg: [-24, 0, 3],
            RightLeg: [34, 0, 0],
            LeftArm: [24, -14, -44],
            RightArm: [24, 14, 44],
          },
        },
        {
          t: 0.84,
          hipsOffset: [0, -0.1, 0],
          rot: {
            Spine: [12, 0, 0],
            LeftUpLeg: [-32, 4, -3],
            LeftLeg: [56, 0, 0],
            RightUpLeg: [-32, -4, 3],
            RightLeg: [56, 0, 0],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.025, 0], rot: {} },
      ])
    );

    // 21. Sliding tackle
    this.register(
      {
        id: 'tackleSlide',
        duration: 0.92,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.13,
        impactPhase: 0.42,
        impactEventType: 'onTackleContact',
        strikingFoot: 'right',
      },
      buildClipFromPoses('tackleSlide', 0.92, [
        {
          t: 0.0,
          hipsOffset: [0, -0.18, 0],
          rot: {
            Spine: [20, -14, 8],
            LeftUpLeg: [-36, 8, -6],
            LeftLeg: [64, 0, 0],
            RightUpLeg: [-48, -6, 4],
            RightLeg: [30, 0, 0],
          },
        },
        {
          t: 0.35,
          hipsOffset: [0, -0.68, 0.18],
          rot: {
            Hips: [-58, -22, 34],
            Spine: [16, 12, -10],
            Spine1: [14, 10, -8],
            Head: [22, 14, -12],
            LeftUpLeg: [-18, 12, -14],
            LeftLeg: [92, 0, 0],
            RightUpLeg: [-32, -6, 6],
            RightLeg: [10, 0, 0],
            RightFoot: [16, 18, 0],
            LeftArm: [-24, -18, -32],
            RightArm: [18, 12, 42],
          },
        },
        {
          t: 0.65,
          hipsOffset: [0, -0.64, 0.22],
          rot: {
            Hips: [-52, -18, 28],
            Spine: [18, 10, -8],
            Head: [18, 10, -10],
            LeftUpLeg: [-24, 10, -12],
            LeftLeg: [88, 0, 0],
            RightUpLeg: [-28, -4, 4],
            RightLeg: [16, 0, 0],
            LeftArm: [-18, -14, -36],
            RightArm: [14, 10, 48],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.04, 0], rot: {} },
      ])
    );

    // 22. Standing tackle
    this.register(
      {
        id: 'tackleStanding',
        duration: 0.56,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.13,
        impactPhase: 0.44,
        impactEventType: 'onTackleContact',
        strikingFoot: 'right',
      },
      buildClipFromPoses('tackleStanding', 0.56, [
        {
          t: 0.0,
          hipsOffset: [0, -0.09, 0],
          rot: {
            Spine: [16, -10, 0],
            LeftUpLeg: [-24, 6, -4],
            LeftLeg: [42, 0, 0],
            RightUpLeg: [10, -6, 4],
            RightLeg: [36, 0, 0],
          },
        },
        {
          t: 0.44,
          hipsOffset: [0, -0.22, 0.14],
          rot: {
            Hips: [14, 16, -6],
            Spine: [22, 18, -6],
            Head: [-16, -18, 4],
            LeftUpLeg: [24, 8, -8],
            LeftLeg: [48, 0, 0],
            RightUpLeg: [-58, 10, 6],
            RightLeg: [20, 0, 0],
            RightFoot: [-10, 32, 0],
            LeftArm: [24, -14, -44],
            RightArm: [-28, 16, 46],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.03, 0], rot: {} },
      ])
    );

    // 23. Shoulder challenge
    this.register(
      {
        id: 'shoulderChallenge',
        duration: 0.52,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.14,
        impactPhase: 0.42,
        impactEventType: 'onTackleContact',
      },
      buildClipFromPoses('shoulderChallenge', 0.52, [
        {
          t: 0.0,
          hipsOffset: [0, -0.08, 0],
          rot: {
            Spine: [12, 14, -8],
            LeftUpLeg: [-26, 6, -6],
            LeftLeg: [44, 0, 0],
            RightUpLeg: [-14, -6, 6],
            RightLeg: [34, 0, 0],
          },
        },
        {
          t: 0.42,
          hipsOffset: [0, -0.11, 0.06],
          rot: {
            Hips: [10, -12, 16],
            Spine: [16, -18, 16],
            Spine1: [12, -14, 14],
            LeftShoulder: [0, 0, 12],
            LeftArm: [-18, -22, -52],
            LeftForeArm: [0, -74, -10],
            RightArm: [12, 12, 54],
            RightForeArm: [0, 56, 8],
            LeftUpLeg: [-32, 8, -10],
            LeftLeg: [52, 0, 0],
            RightUpLeg: [-16, -8, 10],
            RightLeg: [38, 0, 0],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.03, 0], rot: {} },
      ])
    );

    // 24. Stumble (off-balance recovery step)
    this.register(
      { id: 'stumble', duration: 0.64, loop: false, referenceSpeedMps: 1.2, crossfadeSec: 0.13 },
      buildClipFromPoses('stumble', 0.64, [
        {
          t: 0.0,
          hipsOffset: [0, -0.08, 0],
          rot: {
            Hips: [18, -12, 14],
            Spine: [22, -14, 12],
            LeftArm: [-28, -20, -28],
            RightArm: [-20, 20, 28],
            LeftUpLeg: [-36, 8, -8],
            LeftLeg: [54, 0, 0],
            RightUpLeg: [18, -6, 8],
            RightLeg: [46, 0, 0],
          },
        },
        {
          t: 0.5,
          hipsOffset: [0, -0.14, 0.06],
          rot: {
            Hips: [24, 10, -10],
            Spine: [26, 12, -10],
            LeftArm: [-36, -12, -24],
            RightArm: [16, 16, 36],
            LeftUpLeg: [12, 4, -6],
            LeftLeg: [42, 0, 0],
            RightUpLeg: [-44, -8, 6],
            RightLeg: [62, 0, 0],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.03, 0], rot: {} },
      ])
    );

    // 25. Fall (controlled athletic turf impact)
    this.register(
      { id: 'fall', duration: 0.72, loop: false, referenceSpeedMps: 0, crossfadeSec: 0.13 },
      buildClipFromPoses('fall', 0.72, [
        {
          t: 0.0,
          hipsOffset: [0, -0.12, 0],
          rot: {
            Hips: [16, 0, 14],
            Spine: [18, 0, 12],
            LeftArm: [-28, -16, -24],
            RightArm: [-28, 16, 24],
          },
        },
        {
          t: 0.55,
          hipsOffset: [0, -0.72, 0.14],
          rot: {
            Hips: [68, 12, 24],
            Spine: [18, -8, -8],
            Head: [-24, 0, 0],
            LeftUpLeg: [-24, 8, -10],
            LeftLeg: [62, 0, 0],
            RightUpLeg: [-18, -8, 10],
            RightLeg: [48, 0, 0],
            LeftArm: [-68, -14, -36],
            LeftForeArm: [0, -48, -8],
            RightArm: [-64, 14, 36],
            RightForeArm: [0, 48, 8],
          },
        },
        {
          t: 1.0,
          hipsOffset: [0, -0.76, 0.18],
          rot: {
            Hips: [76, 8, 18],
            Spine: [14, -4, -4],
            Head: [-28, 0, 0],
            LeftUpLeg: [-20, 6, -8],
            LeftLeg: [54, 0, 0],
            RightUpLeg: [-14, -6, 8],
            RightLeg: [40, 0, 0],
            LeftArm: [-72, -10, -42],
            RightArm: [-70, 10, 42],
          },
        },
      ])
    );

    // 26. Recover (push up from turf to athletic stance)
    this.register(
      { id: 'recover', duration: 0.76, loop: false, referenceSpeedMps: 0, crossfadeSec: 0.16 },
      buildClipFromPoses('recover', 0.76, [
        {
          t: 0.0,
          hipsOffset: [0, -0.74, 0.14],
          rot: {
            Hips: [72, 6, 12],
            Spine: [16, 0, 0],
            Head: [-24, 0, 0],
            LeftUpLeg: [-24, 6, -8],
            LeftLeg: [62, 0, 0],
            RightUpLeg: [-16, -6, 8],
            RightLeg: [48, 0, 0],
            LeftArm: [-70, -10, -44],
            RightArm: [-70, 10, 44],
          },
        },
        {
          t: 0.48,
          hipsOffset: [0, -0.34, 0.06],
          rot: {
            Hips: [32, 0, 0],
            Spine: [26, 0, 0],
            Head: [-28, 0, 0],
            LeftUpLeg: [-72, 6, -6],
            LeftLeg: [104, 0, 0],
            RightUpLeg: [-36, -6, 6],
            RightLeg: [82, 0, 0],
            LeftArm: [-42, -10, -52],
            RightArm: [-42, 10, 52],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.025, 0], rot: {} },
      ])
    );

    // 27. Goal celebration (arms-wide triumphant stride + fist pump)
    this.register(
      { id: 'celebrate', duration: 1.4, loop: true, referenceSpeedMps: 2.8, crossfadeSec: 0.18 },
      buildClipFromPoses('celebrate', 1.4, [
        {
          t: 0.0,
          hipsOffset: [0, -0.04, 0],
          rot: {
            Spine: [-6, 0, 0],
            Spine1: [-8, 0, 0],
            Head: [-14, 0, 0],
            LeftArm: [-18, -16, 18],
            LeftForeArm: [0, -26, -6],
            RightArm: [-18, 16, -18],
            RightForeArm: [0, 26, 6],
            LeftUpLeg: [-28, 4, -4],
            LeftLeg: [42, 0, 0],
            RightUpLeg: [18, -4, 4],
            RightLeg: [46, 0, 0],
          },
        },
        {
          t: 0.5,
          hipsOffset: [0, 0.22, 0],
          rot: {
            Spine: [-10, 8, 0],
            Spine1: [-10, 8, 0],
            Head: [-18, -6, 0],
            LeftArm: [-32, -10, 38],
            LeftForeArm: [0, -44, -8],
            RightArm: [-32, 10, -38],
            RightForeArm: [0, 44, 8],
            LeftUpLeg: [16, 4, -4],
            LeftLeg: [52, 0, 0],
            RightUpLeg: [-32, -4, 4],
            RightLeg: [48, 0, 0],
          },
        },
        {
          t: 1.0,
          hipsOffset: [0, -0.04, 0],
          rot: {
            Spine: [-6, 0, 0],
            Spine1: [-8, 0, 0],
            Head: [-14, 0, 0],
            LeftArm: [-18, -16, 18],
            LeftForeArm: [0, -26, -6],
            RightArm: [-18, 16, -18],
            RightForeArm: [0, 26, 6],
            LeftUpLeg: [-28, 4, -4],
            LeftLeg: [42, 0, 0],
            RightUpLeg: [18, -4, 4],
            RightLeg: [46, 0, 0],
          },
        },
      ])
    );

    // 28. Goalkeeper ready idle
    this.register(
      { id: 'gkIdle', duration: 2.0, loop: true, referenceSpeedMps: 0, crossfadeSec: 0.2 },
      buildClipFromPoses('gkIdle', 2.0, [
        {
          t: 0.0,
          hipsOffset: [0, -0.075, 0],
          rot: {
            Spine: [14, 0, 0],
            Spine1: [10, 0, 0],
            Neck: [-14, 0, 0],
            LeftUpLeg: [-24, 8, -5],
            LeftLeg: [44, 0, 0],
            LeftFoot: [-20, 0, 0],
            RightUpLeg: [-24, -8, 5],
            RightLeg: [44, 0, 0],
            RightFoot: [-20, 0, 0],
            LeftShoulder: [0, 0, -8],
            LeftArm: [-14, 26, -56],
            LeftForeArm: [0, -48, 12],
            RightShoulder: [0, 0, 8],
            RightArm: [-14, -26, 56],
            RightForeArm: [0, 48, -12],
          },
        },
        {
          t: 0.5,
          hipsOffset: [0, -0.095, 0],
          rot: {
            Spine: [16, 0, 0],
            Spine1: [12, 0, 0],
            Neck: [-16, 0, 0],
            LeftUpLeg: [-28, 8, -6],
            LeftLeg: [50, 0, 0],
            LeftFoot: [-22, 0, 0],
            RightUpLeg: [-28, -8, 6],
            RightLeg: [50, 0, 0],
            RightFoot: [-22, 0, 0],
            LeftShoulder: [0, 0, -8],
            LeftArm: [-18, 28, -52],
            LeftForeArm: [0, -52, 12],
            RightShoulder: [0, 0, 8],
            RightArm: [-18, -28, 52],
            RightForeArm: [0, 52, -12],
          },
        },
        {
          t: 1.0,
          hipsOffset: [0, -0.075, 0],
          rot: {
            Spine: [14, 0, 0],
            Spine1: [10, 0, 0],
            Neck: [-14, 0, 0],
            LeftUpLeg: [-24, 8, -5],
            LeftLeg: [44, 0, 0],
            LeftFoot: [-20, 0, 0],
            RightUpLeg: [-24, -8, 5],
            RightLeg: [44, 0, 0],
            RightFoot: [-20, 0, 0],
            LeftShoulder: [0, 0, -8],
            LeftArm: [-14, 26, -56],
            LeftForeArm: [0, -48, 12],
            RightShoulder: [0, 0, 8],
            RightArm: [-14, -26, 56],
            RightForeArm: [0, 48, -12],
          },
        },
      ])
    );

    // 29 & 30. Goalkeeper Dive Left / Dive Right
    for (const dir of [1, -1] as const) {
      const id: AnimationStateId = dir === 1 ? 'gkDiveLeft' : 'gkDiveRight';
      this.register(
        {
          id,
          duration: 0.88,
          loop: false,
          referenceSpeedMps: 0,
          crossfadeSec: 0.12,
          impactPhase: 0.44,
          impactEventType: 'onGkCatch',
        },
        buildClipFromPoses(id, 0.88, [
          {
            t: 0.0,
            hipsOffset: [0, -0.14, 0],
            rot: {
              Hips: [10, 0, dir * -16],
              Spine: [14, 0, dir * -12],
              LeftUpLeg: [-32, 8, -8],
              LeftLeg: [58, 0, 0],
              RightUpLeg: [-32, -8, 8],
              RightLeg: [58, 0, 0],
            },
          },
          {
            t: 0.44,
            hipsOffset: [dir * 0.65, -0.18, 0.08],
            rot: {
              Hips: [8, dir * 10, dir * -78],
              Spine: [-6, 0, dir * -8],
              Spine1: [-6, 0, dir * -6],
              Head: [-8, 0, dir * 18],
              LeftArm: [-14, 10, 56],
              LeftForeArm: [0, -14, 0],
              RightArm: [-14, -10, -56],
              RightForeArm: [0, 14, 0],
              LeftUpLeg: [-6, 0, -4],
              LeftLeg: [14, 0, 0],
              RightUpLeg: [-12, 0, 4],
              RightLeg: [24, 0, 0],
            },
          },
          {
            t: 0.78,
            hipsOffset: [dir * 0.72, -0.68, 0.1],
            rot: {
              Hips: [14, dir * 8, dir * -84],
              Spine: [6, 0, 0],
              LeftArm: [-24, 16, 40],
              LeftForeArm: [0, -32, 0],
              RightArm: [-24, -16, -40],
              RightForeArm: [0, 32, 0],
              LeftUpLeg: [-14, 0, -4],
              LeftLeg: [34, 0, 0],
              RightUpLeg: [-20, 0, 4],
              RightLeg: [42, 0, 0],
            },
          },
          { t: 1.0, hipsOffset: [0, -0.075, 0], rot: {} },
        ])
      );
    }

    // 31. Goalkeeper Catch (high/chest secure)
    this.register(
      {
        id: 'gkCatch',
        duration: 0.64,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.13,
        impactPhase: 0.4,
        impactEventType: 'onGkCatch',
      },
      buildClipFromPoses('gkCatch', 0.64, [
        {
          t: 0.0,
          hipsOffset: [0, -0.08, 0],
          rot: {
            Spine: [10, 0, 0],
            LeftArm: [-36, 22, -34],
            LeftForeArm: [0, -46, 10],
            RightArm: [-36, -22, 34],
            RightForeArm: [0, 46, -10],
            LeftUpLeg: [-20, 6, -4],
            LeftLeg: [36, 0, 0],
            RightUpLeg: [-20, -6, 4],
            RightLeg: [36, 0, 0],
          },
        },
        {
          t: 0.4,
          hipsOffset: [0, 0.04, 0],
          rot: {
            Spine: [-6, 0, 0],
            Head: [-10, 0, 0],
            LeftArm: [-64, 24, -16],
            LeftForeArm: [0, -52, 16],
            RightArm: [-64, -24, 16],
            RightForeArm: [0, 52, -16],
            LeftUpLeg: [-10, 4, -3],
            LeftLeg: [18, 0, 0],
            RightUpLeg: [-10, -4, 3],
            RightLeg: [18, 0, 0],
          },
        },
        {
          t: 0.78,
          hipsOffset: [0, -0.06, 0],
          rot: {
            Spine: [12, 0, 0],
            LeftArm: [-28, 34, -46],
            LeftForeArm: [0, -86, 18],
            RightArm: [-28, -34, 46],
            RightForeArm: [0, 86, -18],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.075, 0], rot: {} },
      ])
    );

    // 32. Goalkeeper Distribution (overarm throw)
    this.register(
      {
        id: 'gkDistribute',
        duration: 0.72,
        loop: false,
        referenceSpeedMps: 0,
        crossfadeSec: 0.15,
        impactPhase: 0.55,
        impactEventType: 'onKickImpact',
      },
      buildClipFromPoses('gkDistribute', 0.72, [
        {
          t: 0.0,
          hipsOffset: [0, -0.06, 0],
          rot: {
            Spine: [6, -24, 0],
            Spine1: [4, -18, 0],
            LeftArm: [-20, -10, -44],
            RightArm: [28, -12, 16],
            RightForeArm: [0, 32, 0],
            LeftUpLeg: [-24, 6, -4],
            LeftLeg: [36, 0, 0],
            RightUpLeg: [18, -6, 4],
            RightLeg: [28, 0, 0],
          },
        },
        {
          t: 0.55,
          hipsOffset: [0, -0.08, 0.08],
          rot: {
            Spine: [16, 26, 0],
            Spine1: [12, 22, 0],
            Head: [-12, -26, 0],
            LeftArm: [22, -12, -56],
            RightArm: [-68, 16, 18],
            RightForeArm: [0, 18, 0],
            LeftUpLeg: [-32, 6, -4],
            LeftLeg: [48, 0, 0],
            RightUpLeg: [24, -6, 4],
            RightLeg: [36, 0, 0],
          },
        },
        { t: 1.0, hipsOffset: [0, -0.075, 0], rot: {} },
      ])
    );
  }

  /**
   * Local-space bone-masked upper-body overlay clips (Spine..Head..Arms only).
   * Blended on top of lower-body locomotion without disturbing leg gait tracks.
   */
  private buildUpperBodyOverlayClips(): void {
    // Shielding ball (wide protective arms & slight shoulder turn)
    this.upperLayerClips.set(
      'shieldBall',
      buildClipFromPoses(
        'upper_shieldBall',
        0.8,
        [
          {
            t: 0.0,
            rot: {
              Spine: [12, 14, 0],
              Spine1: [10, 10, 0],
              LeftArm: [-18, -22, -32],
              LeftForeArm: [0, -64, -10],
              RightArm: [-14, 24, 34],
              RightForeArm: [0, 68, 10],
            },
          },
          {
            t: 0.5,
            rot: {
              Spine: [14, 18, 0],
              Spine1: [12, 12, 0],
              LeftArm: [-22, -26, -28],
              LeftForeArm: [0, -68, -10],
              RightArm: [-18, 26, 30],
              RightForeArm: [0, 72, 10],
            },
          },
          {
            t: 1.0,
            rot: {
              Spine: [12, 14, 0],
              Spine1: [10, 10, 0],
              LeftArm: [-18, -22, -32],
              LeftForeArm: [0, -64, -10],
              RightArm: [-14, 24, 34],
              RightForeArm: [0, 68, 10],
            },
          },
        ],
        UPPER_BODY_SET
      )
    );

    // Call for pass (raised right arm wave while running)
    this.upperLayerClips.set(
      'callForPass',
      buildClipFromPoses(
        'upper_callForPass',
        0.7,
        [
          {
            t: 0.0,
            rot: {
              Spine: [8, 0, 0],
              Head: [-4, 12, 0],
              RightArm: [-22, 12, -36],
              RightForeArm: [0, 28, -12],
            },
          },
          {
            t: 0.5,
            rot: {
              Spine: [8, 0, 0],
              Head: [-4, 14, 0],
              RightArm: [-28, 14, -48],
              RightForeArm: [0, 18, -8],
            },
          },
          {
            t: 1.0,
            rot: {
              Spine: [8, 0, 0],
              Head: [-4, 12, 0],
              RightArm: [-22, 12, -36],
              RightForeArm: [0, 28, -12],
            },
          },
        ],
        UPPER_BODY_SET
      )
    );

    // Arm balance (subtle wide balance during tight turns)
    this.upperLayerClips.set(
      'armBalance',
      buildClipFromPoses(
        'upper_armBalance',
        0.6,
        [
          {
            t: 0.0,
            rot: {
              LeftArm: [-10, -14, -36],
              LeftForeArm: [0, -38, -8],
              RightArm: [-10, 14, 36],
              RightForeArm: [0, 38, 8],
            },
          },
          {
            t: 1.0,
            rot: {
              LeftArm: [-10, -14, -36],
              LeftForeArm: [0, -38, -8],
              RightArm: [-10, 14, 36],
              RightForeArm: [0, 38, 8],
            },
          },
        ],
        UPPER_BODY_SET
      )
    );

    // GK ready upper body (hands poised while side-shuffling)
    this.upperLayerClips.set(
      'gkReady',
      buildClipFromPoses(
        'upper_gkReady',
        0.8,
        [
          {
            t: 0.0,
            rot: {
              Spine: [14, 0, 0],
              Spine1: [10, 0, 0],
              Neck: [-14, 0, 0],
              LeftArm: [-18, 28, -50],
              LeftForeArm: [0, -54, 12],
              RightArm: [-18, -28, 50],
              RightForeArm: [0, 54, -12],
            },
          },
          {
            t: 1.0,
            rot: {
              Spine: [14, 0, 0],
              Spine1: [10, 0, 0],
              Neck: [-14, 0, 0],
              LeftArm: [-18, 28, -50],
              LeftForeArm: [0, -54, 12],
              RightArm: [-18, -28, 50],
              RightForeArm: [0, 54, -12],
            },
          },
        ],
        UPPER_BODY_SET
      )
    );
  }
}

let sharedLibraryInstance: FootballClipLibrary | null = null;

/**
 * Returns the process-wide shared immutable FootballClipLibrary so all player
 * AnimationMixers reference the same AnimationClip objects without duplicating tracks.
 */
export function getSharedFootballClipLibrary(): FootballClipLibrary {
  if (!sharedLibraryInstance) {
    sharedLibraryInstance = new FootballClipLibrary();
  }
  return sharedLibraryInstance;
}
