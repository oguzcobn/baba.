import * as THREE from 'three';

export type KickProfileId =
  | 'ground_pass'
  | 'through_ball'
  | 'lofted_pass'
  | 'cross'
  | 'power_shot'
  | 'curled_shot'
  | 'chip_shot'
  | 'volley'
  | 'header';

export interface KickLaunchRequest {
  profile: KickProfileId;
  /** Desired horizontal aim direction (normalized internally). */
  aimDirection: THREE.Vector3;
  /** Charge power in [0, 1]. */
  power?: number;
  /** Desired lateral curl direction in [-1, 1] (+1 curves left, -1 curves right relative to aim). */
  curl?: number;
  /** Player balance factor in [0, 1] (1 = planted, 0 = off-balance). */
  balance?: number;
  /** Player movement speed in m/s at strike moment. */
  playerSpeedMps?: number;
  /** Alignment between body facing and aim direction in [0, 1] (1 = squared up). */
  bodyAlignment?: number;
  /** Contact timing quality in [0, 1] (1 = sweet spot). */
  timing?: number;
  /** Player attribute rating in [0, 1]. */
  attributeRating?: number;
  /** Deterministic jitter seed in [-1, 1] for repeatable test error modeling. */
  deterministicErrorSign?: number;
}

export interface KickLaunchSolution {
  profile: KickProfileId;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  launchSpeedMps: number;
  elevationDeg: number;
  accuracyFactor: number;
  angularErrorDeg: number;
}

interface ProfileTuning {
  minSpeed: number;
  maxSpeed: number;
  elevationDeg: number;
  /** Backspin (+), topspin (-) around lateral right axis (rad/s). */
  pitchSpinRad: number;
  /** Sidespin magnitude around world +Y axis (rad/s). */
  sideSpinRad: number;
}

const PROFILE_TUNING: Record<KickProfileId, ProfileTuning> = {
  ground_pass: {
    minSpeed: 10.5,
    maxSpeed: 17.5,
    elevationDeg: 1.5,
    pitchSpinRad: -12,
    sideSpinRad: 2,
  },
  through_ball: {
    minSpeed: 12.5,
    maxSpeed: 21.0,
    elevationDeg: 2.5,
    pitchSpinRad: -15,
    sideSpinRad: 8,
  },
  lofted_pass: {
    minSpeed: 14.0,
    maxSpeed: 22.5,
    elevationDeg: 32,
    pitchSpinRad: 18, // backspin cushions landing
    sideSpinRad: 5,
  },
  cross: {
    minSpeed: 18.0,
    maxSpeed: 25.5,
    elevationDeg: 24,
    pitchSpinRad: 10,
    sideSpinRad: 32, // whipping outswinger/inswinger
  },
  power_shot: {
    minSpeed: 24.0,
    maxSpeed: 34.5,
    elevationDeg: 11.5,
    pitchSpinRad: -18, // slight topspin dip
    sideSpinRad: 4,
  },
  curled_shot: {
    minSpeed: 21.5,
    maxSpeed: 28.5,
    elevationDeg: 14.5,
    pitchSpinRad: -8,
    sideSpinRad: 38, // ~6 rps strong Magnus whip
  },
  chip_shot: {
    minSpeed: 11.5,
    maxSpeed: 17.0,
    elevationDeg: 40,
    pitchSpinRad: 26, // heavy backspin so ball drops sharply over keeper
    sideSpinRad: 2,
  },
  volley: {
    minSpeed: 23.0,
    maxSpeed: 33.0,
    elevationDeg: 10.0,
    pitchSpinRad: -24, // driven downward dip
    sideSpinRad: 10,
  },
  header: {
    minSpeed: 13.0,
    maxSpeed: 21.5,
    elevationDeg: 8.5,
    pitchSpinRad: -10,
    sideSpinRad: 6,
  },
};

export const ALL_KICK_PROFILES: readonly KickProfileId[] = [
  'ground_pass',
  'through_ball',
  'lofted_pass',
  'cross',
  'power_shot',
  'curled_shot',
  'chip_shot',
  'volley',
  'header',
];

/**
 * Computes physically plausible launch velocity and 3D spin vector for all 9 football
 * kick profiles, factoring in player balance, sprint speed, body orientation, timing,
 * and skill attributes.
 */
export function computeKickLaunch(req: KickLaunchRequest): KickLaunchSolution {
  const tuning = PROFILE_TUNING[req.profile];
  const power = THREE.MathUtils.clamp(req.power ?? 0.75, 0, 1);
  const curl = THREE.MathUtils.clamp(req.curl ?? 0, -1, 1);
  const balance = THREE.MathUtils.clamp(req.balance ?? 1.0, 0, 1);
  const alignment = THREE.MathUtils.clamp(req.bodyAlignment ?? 1.0, 0, 1);
  const timing = THREE.MathUtils.clamp(req.timing ?? 1.0, 0, 1);
  const attr = THREE.MathUtils.clamp(req.attributeRating ?? 0.85, 0, 1);
  const speedPenalty = THREE.MathUtils.clamp((req.playerSpeedMps ?? 0) / 14, 0, 0.35);

  // Composite strike quality: balance & body orientation directly modulate power and accuracy
  const quality = THREE.MathUtils.clamp(
    0.35 * balance + 0.30 * alignment + 0.20 * timing + 0.15 * attr - speedPenalty * 0.25,
    0.15,
    1.0
  );

  // Off-balance or misaligned strikes lose power and introduce angular dispersion
  const speedScale = 0.72 + 0.28 * quality;
  const baseSpeed = THREE.MathUtils.lerp(tuning.minSpeed, tuning.maxSpeed, power);
  const launchSpeedMps = baseSpeed * speedScale;

  // Maximum angular error scales inversely with quality (0.4 deg planted -> ~10 deg off-balance)
  const maxErrorDeg = (1 - quality) * 11.5;
  const errorSign = req.deterministicErrorSign ?? 0;
  const angularErrorDeg = maxErrorDeg * errorSign;

  // Build horizontal orthonormal basis (forward, right, up)
  const fwd = new THREE.Vector3(req.aimDirection.x, 0, req.aimDirection.z);
  if (fwd.lengthSq() < 1e-8) fwd.set(1, 0, 0);
  fwd.normalize();

  // Apply yaw error from balance/timing
  if (Math.abs(angularErrorDeg) > 1e-4) {
    fwd.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(angularErrorDeg));
  }

  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(fwd, up).normalize();

  // Slight elevation lift if player leans back (low balance on power shot)
  const elevDeg = tuning.elevationDeg + (1 - quality) * (req.profile === 'power_shot' ? 5.0 : 1.5);
  const elevRad = THREE.MathUtils.degToRad(elevDeg);

  const velocity = new THREE.Vector3()
    .addScaledVector(fwd, Math.cos(elevRad) * launchSpeedMps)
    .addScaledVector(up, Math.sin(elevRad) * launchSpeedMps);

  // Spin vector:
  // - Sidespin around +Y: omega_y > 0 with fwd=(+1,0,0) => omega x v = (0,+,0) x (+,0,0) = (0,0,-)
  //   which bends left in right-handed Three.js coordinates (+X forward, -Z left, +Z right).
  // - Backspin/topspin around `right`:
  //   With fwd=(+1,0,0), right=(0,0,+1): omega x v = (0,0,+) x (+,0,0) = (0,+,0) => upward lift (backspin)!
  const effectiveCurl = req.profile === 'curled_shot' || req.profile === 'cross'
    ? (Math.abs(curl) < 0.1 ? 1.0 : curl)
    : curl;

  const angularVelocity = new THREE.Vector3()
    .addScaledVector(up, tuning.sideSpinRad * effectiveCurl * (0.65 + 0.35 * power))
    .addScaledVector(right, tuning.pitchSpinRad * (0.6 + 0.4 * power));

  return {
    profile: req.profile,
    velocity,
    angularVelocity,
    launchSpeedMps,
    elevationDeg: elevDeg,
    accuracyFactor: quality,
    angularErrorDeg,
  };
}
