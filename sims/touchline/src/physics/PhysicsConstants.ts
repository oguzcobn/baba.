export const GRAVITY_MPS2 = 9.81;
export const AIR_DENSITY_KGPM3 = 1.225;

/** FIFA Law 2 regulation Size 5 football parameters. */
export const BALL_MASS_KG = 0.43;
export const BALL_RADIUS_M = 0.11;
export const BALL_AREA_M2 = Math.PI * BALL_RADIUS_M * BALL_RADIUS_M;
/** Hollow-sphere moment of inertia I = (2/3) * m * r^2. */
export const BALL_INERTIA_KGM2 = (2 / 3) * BALL_MASS_KG * BALL_RADIUS_M * BALL_RADIUS_M;

export const GOALPOST_RADIUS_M = 0.06;
export const GOALPOST_COR = 0.72;
export const ADBOARD_COR = 0.56;
export const PLAYER_COR = 0.42;

export type PitchSurfaceId = 'dry_turf' | 'wet_pitch' | 'street_concrete';

export interface PitchSurfaceProfile {
  id: PitchSurfaceId;
  label: string;
  /** Normal bounce coefficient of restitution (0..1). */
  restitution: number;
  /** Rolling resistance coefficient mu_r decelerating grounded balls. */
  rollingResistance: number;
  /** Tangential Coulomb friction during bounce / skid. */
  slidingFriction: number;
  /** Spin-to-linear grip factor during bounce (lower on wet pitch so ball skids faster). */
  spinGrip: number;
  /** Horizontal speed retention multiplier on wet-pitch low skid. */
  skidRetention: number;
}

export const SURFACE_PROFILES: Record<PitchSurfaceId, PitchSurfaceProfile> = {
  dry_turf: {
    id: 'dry_turf',
    label: 'Dry Turf',
    restitution: 0.62,
    rollingResistance: 0.045,
    slidingFriction: 0.52,
    spinGrip: 0.85,
    skidRetention: 0.92,
  },
  wet_pitch: {
    id: 'wet_pitch',
    label: 'Wet Pitch',
    restitution: 0.56,
    rollingResistance: 0.028,
    slidingFriction: 0.28,
    spinGrip: 0.48,
    skidRetention: 1.04,
  },
  street_concrete: {
    id: 'street_concrete',
    label: 'Street Concrete',
    restitution: 0.74,
    rollingResistance: 0.022,
    slidingFriction: 0.62,
    spinGrip: 0.92,
    skidRetention: 0.96,
  },
};

/**
 * Reynolds-dependent aerodynamic drag coefficient C_d for a FIFA match ball.
 * Transitions smoothly across the drag crisis (v_c ≈ 12.9 m/s, width v_s ≈ 1.25 m/s)
 * from subcritical ~0.47 to supercritical ~0.20 (arXiv:1710.02784v2).
 */
export function computeDragCoefficient(speedMps: number): number {
  const cdSub = 0.47;
  const cdSuper = 0.20;
  const vc = 12.9;
  const vs = 1.25;
  const transition = 1 / (1 + Math.exp((speedMps - vc) / vs));
  return cdSuper + (cdSub - cdSuper) * transition;
}

/**
 * Magnus lift coefficient C_L as a saturating function of spin ratio S = r * |w| / |v|.
 * Calibrated so a 25 m curled free kick (27 m/s, 6 rps sidespin) bends ~3.2–3.8 m laterally.
 */
export function computeMagnusLiftCoefficient(spinRatio: number): number {
  if (spinRatio <= 1e-5) return 0;
  const clMax = 0.35;
  return clMax * (1 - Math.exp(-5.4 * spinRatio));
}
