import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { VehicleId, VehicleSpec } from '../types';
import { ProceduralTexturePack } from '../rendering/proceduralTextures';
import { SoftBodyDeformer } from '../physics/softBodyDeformer';
import { VehicleDynamics } from '../physics/vehicleDynamics';
import {
  buildPhotorealisticVehicle,
  BuiltVehicleRig,
  DetachablePartRig,
  WheelVisualRig,
} from './vehicleBuilder';

export type { BuiltVehicleRig, DetachablePartRig, WheelVisualRig };
export { buildPhotorealisticVehicle };

export interface SoftBodyBeamTier {
  stiffness: number;
  yieldMult: number;
  breakMult: number;
}

export interface SoftBodyBeamStiffnessTiers {
  crashBox: SoftBodyBeamTier;
  frontRail: SoftBodyBeamTier;
  firewall: SoftBodyBeamTier;
  safetyCell: SoftBodyBeamTier;
  rearCrashBox: SoftBodyBeamTier;
  rearRail: SoftBodyBeamTier;
  bumperCrossbeamMult: number;
  firewallCrossbeamMult: number;
  longitudinalWaveIsolationDamping: number;
  frontalCrumpleEnergyShare: number;
}

/**
 * Calibrated physical mass distribution, inertia tensor, critical suspension damping,
 * anti-roll damping, slip modulation, and staged soft-body structural beam stiffness tiers.
 */
export interface VehiclePhysicsTuning {
  totalMassKg: number;
  frontWeightRatio: number;
  rearWeightRatio: number;
  frontCornerMassKg: number;
  rearCornerMassKg: number;
  chassisRefY: number;
  frontAxleZ: number;
  rearAxleZ: number;
  cogLocalY: number;
  cogLocalZ: number;
  principalInertia: { x: number; y: number; z: number };
  linearDamping: number;
  angularDamping: number;
  pitchStabilizerDampNm: number;
  rollStabilizerDampNm: number;

  // Per-axle static equilibrium & critically-calibrated suspension dampers
  eqCompFront: number;
  eqCompRear: number;
  eqLoadFrontN: number;
  eqLoadRearN: number;
  anchorYFront: number;
  anchorYRear: number;
  damperCompressionFront: number;
  damperReboundFront: number;
  damperCompressionRear: number;
  damperReboundRear: number;
  antiRollDamperFront: number;
  antiRollDamperRear: number;
  maxDampingImpulseRatio: number;
  bumpStopStiffnessMult: number;
  bumpStopDampingMult: number;
  compVelFilterHz: number;
  rollCenterHeightOffset: number;

  // Smooth C1 slip-control & standstill hold parameters (eliminates ABS/TCS sawtooth chugging)
  tcsSlipThreshold: number;
  tcsSlipCap: number;
  absSlipThreshold: number;
  absSlipCap: number;
  standstillHoldVelMps: number;

  // Soft-body node mass distribution, elastic ring-down damping & staged beam stiffness tiers
  frontNodeMassScale: number;
  rearNodeMassScale: number;
  softBodySubstepDamping: number;
  softBodySettlingDecay: number;
  softBodyRelaxIters: number;
  softBodyVelocityStopEps: number;
  beamStiffnessTiers: SoftBodyBeamStiffnessTiers;
}

export interface BuiltVehicleAssembly {
  tuning: VehiclePhysicsTuning;
  dynamics: VehicleDynamics;
  deformer: SoftBodyDeformer;
  rig: BuiltVehicleRig;
}

const ARCHETYPE_DAMPING_RATIOS: Record<
  VehicleId,
  {
    compZeta: number;
    rebZeta: number;
    arbZeta: number;
    angDamp: number;
    rollCenterFactor: number;
    stabilizerScale: number;
  }
> = {
  sedan: { compZeta: 0.68, rebZeta: 0.96, arbZeta: 0.38, angDamp: 0.38, rollCenterFactor: 0.35, stabilizerScale: 0.55 },
  sports: { compZeta: 0.74, rebZeta: 1.04, arbZeta: 0.42, angDamp: 0.36, rollCenterFactor: 0.32, stabilizerScale: 0.65 },
  muscle: { compZeta: 0.66, rebZeta: 0.94, arbZeta: 0.4, angDamp: 0.4, rollCenterFactor: 0.35, stabilizerScale: 0.6 },
  rally: { compZeta: 0.74, rebZeta: 1.02, arbZeta: 0.4, angDamp: 0.38, rollCenterFactor: 0.38, stabilizerScale: 0.64 },
  hypercar: { compZeta: 0.78, rebZeta: 1.08, arbZeta: 0.44, angDamp: 0.35, rollCenterFactor: 0.3, stabilizerScale: 0.7 },
  suv: { compZeta: 0.7, rebZeta: 0.98, arbZeta: 0.4, angDamp: 0.44, rollCenterFactor: 0.45, stabilizerScale: 0.62 },
  hatchback: { compZeta: 0.68, rebZeta: 0.94, arbZeta: 0.38, angDamp: 0.36, rollCenterFactor: 0.34, stabilizerScale: 0.55 },
  pickup: { compZeta: 0.72, rebZeta: 1.0, arbZeta: 0.4, angDamp: 0.45, rollCenterFactor: 0.47, stabilizerScale: 0.64 },
  armored: { compZeta: 0.76, rebZeta: 1.06, arbZeta: 0.44, angDamp: 0.52, rollCenterFactor: 0.52, stabilizerScale: 0.76 },
  truck: { compZeta: 0.76, rebZeta: 1.08, arbZeta: 0.46, angDamp: 0.54, rollCenterFactor: 0.55, stabilizerScale: 0.78 },
  bus: { compZeta: 0.78, rebZeta: 1.1, arbZeta: 0.48, angDamp: 0.58, rollCenterFactor: 0.58, stabilizerScale: 0.82 },
  classic: { compZeta: 0.58, rebZeta: 0.82, arbZeta: 0.36, angDamp: 0.4, rollCenterFactor: 0.35, stabilizerScale: 0.45 },
};

/**
 * Per-archetype Euro NCAP / IIHS staged structural stiffness & yield ratios.
 * Enforces a strict progressive impedance gradient (crashBox < frontRail << firewall/safetyCell)
 * so longitudinal frontal kinetic energy is absorbed exclusively in the front crumple zone
 * without transmitting panel-dislodging stress waves into side doors or rear structures.
 */
const ARCHETYPE_BEAM_TIER_RATIOS: Record<
  VehicleId,
  {
    crashBoxStiffMult: number;
    frontRailStiffMult: number;
    firewallStiffMult: number;
    safetyCellStiffMult: number;
    rearCrashBoxStiffMult: number;
    rearRailStiffMult: number;
    crashBoxYieldMult: number;
    frontRailYieldMult: number;
    firewallYieldMult: number;
    safetyCellYieldMult: number;
    bumperCrossbeamMult: number;
    firewallCrossbeamMult: number;
    waveIsolationDamp: number;
    frontalEnergyShare: number;
  }
> = {
  // Modern unibody sedan: soft front crash boxes, progressive shotgun/lower rails, UHSS boron firewall
  sedan: {
    crashBoxStiffMult: 0.66,
    frontRailStiffMult: 1.06,
    firewallStiffMult: 1.78,
    safetyCellStiffMult: 1.68,
    rearCrashBoxStiffMult: 0.76,
    rearRailStiffMult: 1.08,
    crashBoxYieldMult: 0.7,
    frontRailYieldMult: 0.9,
    firewallYieldMult: 1.72,
    safetyCellYieldMult: 1.65,
    bumperCrossbeamMult: 1.48,
    firewallCrossbeamMult: 1.42,
    waveIsolationDamp: 0.05,
    frontalEnergyShare: 0.25,
  },
  // Carbon/alloy sports chassis: stiffer front crash attenuator, ultra-rigid monocoque firewall & tub
  sports: {
    crashBoxStiffMult: 0.68,
    frontRailStiffMult: 1.12,
    firewallStiffMult: 1.92,
    safetyCellStiffMult: 1.85,
    rearCrashBoxStiffMult: 0.8,
    rearRailStiffMult: 1.12,
    crashBoxYieldMult: 0.72,
    frontRailYieldMult: 0.92,
    firewallYieldMult: 1.85,
    safetyCellYieldMult: 1.78,
    bumperCrossbeamMult: 1.52,
    firewallCrossbeamMult: 1.5,
    waveIsolationDamp: 0.04,
    frontalEnergyShare: 0.24,
  },
  // High-torque V8 muscle coupe: progressive long-hood rails with reinforced cabin bulkhead
  muscle: {
    crashBoxStiffMult: 0.68,
    frontRailStiffMult: 1.08,
    firewallStiffMult: 1.8,
    safetyCellStiffMult: 1.72,
    rearCrashBoxStiffMult: 0.78,
    rearRailStiffMult: 1.08,
    crashBoxYieldMult: 0.7,
    frontRailYieldMult: 0.9,
    firewallYieldMult: 1.74,
    safetyCellYieldMult: 1.66,
    bumperCrossbeamMult: 1.5,
    firewallCrossbeamMult: 1.44,
    waveIsolationDamp: 0.05,
    frontalEnergyShare: 0.25,
  },
  // WRC rally hatch: welded tubular roll-cage safety cell with responsive front crash cones
  rally: {
    crashBoxStiffMult: 0.66,
    frontRailStiffMult: 1.08,
    firewallStiffMult: 1.94,
    safetyCellStiffMult: 1.92,
    rearCrashBoxStiffMult: 0.78,
    rearRailStiffMult: 1.1,
    crashBoxYieldMult: 0.7,
    frontRailYieldMult: 0.9,
    firewallYieldMult: 1.88,
    safetyCellYieldMult: 1.84,
    bumperCrossbeamMult: 1.5,
    firewallCrossbeamMult: 1.52,
    waveIsolationDamp: 0.04,
    frontalEnergyShare: 0.25,
  },
  // Carbon monocoque hypercar: sacrificial front attenuator ahead of ultra-stiff carbon tub
  hypercar: {
    crashBoxStiffMult: 0.66,
    frontRailStiffMult: 1.14,
    firewallStiffMult: 2.02,
    safetyCellStiffMult: 1.98,
    rearCrashBoxStiffMult: 0.82,
    rearRailStiffMult: 1.16,
    crashBoxYieldMult: 0.72,
    frontRailYieldMult: 0.94,
    firewallYieldMult: 1.94,
    safetyCellYieldMult: 1.9,
    bumperCrossbeamMult: 1.54,
    firewallCrossbeamMult: 1.56,
    waveIsolationDamp: 0.038,
    frontalEnergyShare: 0.24,
  },
  // High-riding SUV: dual-level upper/lower frontal rails with reinforced bulkhead crossmember
  suv: {
    crashBoxStiffMult: 0.68,
    frontRailStiffMult: 1.1,
    firewallStiffMult: 1.82,
    safetyCellStiffMult: 1.72,
    rearCrashBoxStiffMult: 0.78,
    rearRailStiffMult: 1.1,
    crashBoxYieldMult: 0.72,
    frontRailYieldMult: 0.92,
    firewallYieldMult: 1.75,
    safetyCellYieldMult: 1.68,
    bumperCrossbeamMult: 1.5,
    firewallCrossbeamMult: 1.45,
    waveIsolationDamp: 0.05,
    frontalEnergyShare: 0.25,
  },
  // Compact hatchback: high-efficiency progressive front crush cans protecting shorter cabin
  hatchback: {
    crashBoxStiffMult: 0.64,
    frontRailStiffMult: 1.04,
    firewallStiffMult: 1.8,
    safetyCellStiffMult: 1.7,
    rearCrashBoxStiffMult: 0.75,
    rearRailStiffMult: 1.06,
    crashBoxYieldMult: 0.68,
    frontRailYieldMult: 0.88,
    firewallYieldMult: 1.72,
    safetyCellYieldMult: 1.66,
    bumperCrossbeamMult: 1.46,
    firewallCrossbeamMult: 1.44,
    waveIsolationDamp: 0.05,
    frontalEnergyShare: 0.26,
  },
  // Body-on-frame pickup: boxed front frame horns absorb impact ahead of heavy cab mounts & bed gap
  pickup: {
    crashBoxStiffMult: 0.7,
    frontRailStiffMult: 1.12,
    firewallStiffMult: 1.85,
    safetyCellStiffMult: 1.75,
    rearCrashBoxStiffMult: 0.82,
    rearRailStiffMult: 1.14,
    crashBoxYieldMult: 0.74,
    frontRailYieldMult: 0.94,
    firewallYieldMult: 1.78,
    safetyCellYieldMult: 1.7,
    bumperCrossbeamMult: 1.54,
    firewallCrossbeamMult: 1.48,
    waveIsolationDamp: 0.045,
    frontalEnergyShare: 0.23,
  },
  // Heavy armored 4x4 tactical vehicle: reinforced ram bumper and steel crew citadel
  armored: {
    crashBoxStiffMult: 0.74,
    frontRailStiffMult: 1.18,
    firewallStiffMult: 2.0,
    safetyCellStiffMult: 1.96,
    rearCrashBoxStiffMult: 0.86,
    rearRailStiffMult: 1.18,
    crashBoxYieldMult: 0.78,
    frontRailYieldMult: 0.98,
    firewallYieldMult: 1.9,
    safetyCellYieldMult: 1.88,
    bumperCrossbeamMult: 1.62,
    firewallCrossbeamMult: 1.56,
    waveIsolationDamp: 0.038,
    frontalEnergyShare: 0.21,
  },
  // Commercial box truck: cab-over front crush bumper isolated from heavy cargo box & rear rails
  truck: {
    crashBoxStiffMult: 0.68,
    frontRailStiffMult: 1.08,
    firewallStiffMult: 1.88,
    safetyCellStiffMult: 1.8,
    rearCrashBoxStiffMult: 0.84,
    rearRailStiffMult: 1.15,
    crashBoxYieldMult: 0.72,
    frontRailYieldMult: 0.92,
    firewallYieldMult: 1.8,
    safetyCellYieldMult: 1.75,
    bumperCrossbeamMult: 1.55,
    firewallCrossbeamMult: 1.5,
    waveIsolationDamp: 0.04,
    frontalEnergyShare: 0.22,
  },
  // Transit bus: reinforced front impact absorber decoupled from long monocoque passenger hull
  bus: {
    crashBoxStiffMult: 0.66,
    frontRailStiffMult: 1.06,
    firewallStiffMult: 1.86,
    safetyCellStiffMult: 1.78,
    rearCrashBoxStiffMult: 0.82,
    rearRailStiffMult: 1.12,
    crashBoxYieldMult: 0.7,
    frontRailYieldMult: 0.9,
    firewallYieldMult: 1.76,
    safetyCellYieldMult: 1.72,
    bumperCrossbeamMult: 1.52,
    firewallCrossbeamMult: 1.48,
    waveIsolationDamp: 0.04,
    frontalEnergyShare: 0.22,
  },
  // Classic 1970s steel body: deeper front nose deformation with controlled bulkhead isolation
  classic: {
    crashBoxStiffMult: 0.62,
    frontRailStiffMult: 0.98,
    firewallStiffMult: 1.62,
    safetyCellStiffMult: 1.56,
    rearCrashBoxStiffMult: 0.72,
    rearRailStiffMult: 1.02,
    crashBoxYieldMult: 0.66,
    frontRailYieldMult: 0.86,
    firewallYieldMult: 1.58,
    safetyCellYieldMult: 1.54,
    bumperCrossbeamMult: 1.42,
    firewallCrossbeamMult: 1.38,
    waveIsolationDamp: 0.06,
    frontalEnergyShare: 0.27,
  },
};

/**
 * Computes physically exact mass distribution, principal moments of inertia,
 * critically-calibrated suspension/anti-roll damping, smooth slip caps, and staged soft-body
 * beam stiffness tiers. Guarantees zero static pitch torque and strict frontal energy isolation.
 */
export function computeVehiclePhysicsTuning(
  spec: VehicleSpec,
  ballastKg = 0
): VehiclePhysicsTuning {
  const d = spec.dimensions;
  const totalMassKg = Math.max(400, spec.mass + Math.max(0, ballastKg));
  const chassisRefY = d.groundClearance + 0.38;
  const yFloor = d.groundClearance - chassisRefY; // -0.38
  const yBelt = d.beltlineHeight - chassisRefY;

  // Longitudinal axle coordinates in vehicle local space (+Z = front, -Z = rear)
  const frontAxleZ = d.length * 0.5 - d.frontOverhang;
  const rearAxleZ = frontAxleZ - d.wheelbase;

  // True front/rear weight distribution (ballast placed slightly rearward of mid-cabin)
  const ballastFrontRatio = 0.46;
  const frontWeightRatio = THREE.MathUtils.clamp(
    (spec.mass * spec.weightDistributionFront + Math.max(0, ballastKg) * ballastFrontRatio) /
      totalMassKg,
    0.34,
    0.66
  );
  const rearWeightRatio = 1 - frontWeightRatio;

  // Exact longitudinal CoG so static front/rear axle reactions produce identically 0.0 N·m pitch torque
  const cogLocalZ = rearAxleZ + d.wheelbase * frontWeightRatio;
  // Calibrated vertical CoG from spec.cgHeight, kept safely within chassis structural bounds
  const cogLocalY = THREE.MathUtils.clamp(
    spec.cgHeight - chassisRefY,
    yFloor + 0.14,
    Math.max(yFloor + 0.32, yBelt - 0.04)
  );

  // Authentic automotive principal moments of inertia via empirical radii of gyration
  // Prevents unrealistic rotational twitchiness while preserving real rollover & yaw momentum
  const rxPitch = d.length * 0.28;
  const ryPitch = d.height * 0.24;
  const rxYaw = d.length * 0.3;
  const rwYaw = d.width * 0.29;
  const rwRoll = d.width * 0.37;
  const rhRoll = d.height * 0.28;

  const principalInertia = {
    x: totalMassKg * (rxPitch * rxPitch + ryPitch * ryPitch), // Pitch inertia
    y: totalMassKg * (rxYaw * rxYaw + rwYaw * rwYaw), // Yaw inertia
    z: totalMassKg * (rwRoll * rwRoll + rhRoll * rhRoll), // Roll inertia
  };

  // Exact static per-corner sprung mass & vertical equilibrium load
  const staticWeightN = totalMassKg * 9.81;
  const eqLoadFrontN = staticWeightN * frontWeightRatio * 0.5;
  const eqLoadRearN = staticWeightN * rearWeightRatio * 0.5;
  const frontCornerMassKg = totalMassKg * frontWeightRatio * 0.5;
  const rearCornerMassKg = totalMassKg * rearWeightRatio * 0.5;

  const eqCompFront = THREE.MathUtils.clamp(
    eqLoadFrontN / spec.springStiffnessFront,
    0.03,
    spec.suspensionMaxTravel * 0.78
  );
  const eqCompRear = THREE.MathUtils.clamp(
    eqLoadRearN / spec.springStiffnessRear,
    0.03,
    spec.suspensionMaxTravel * 0.78
  );

  const anchorYFront = d.wheelRadius - chassisRefY + (spec.suspensionRestLength - eqCompFront);
  const anchorYRear = d.wheelRadius - chassisRefY + (spec.suspensionRestLength - eqCompRear);

  // Critical damping per axle: c_crit = 2 * sqrt(k * m_corner)
  const archetype = ARCHETYPE_DAMPING_RATIOS[spec.id];
  const cCritFront = 2 * Math.sqrt(spec.springStiffnessFront * frontCornerMassKg);
  const cCritRear = 2 * Math.sqrt(spec.springStiffnessRear * rearCornerMassKg);

  const damperCompressionFront = Math.max(
    spec.damperCompression * 0.85,
    cCritFront * archetype.compZeta
  );
  const damperReboundFront = Math.max(
    spec.damperRebound * 0.85,
    cCritFront * archetype.rebZeta
  );
  const damperCompressionRear = Math.max(
    spec.damperCompression * 0.85,
    cCritRear * archetype.compZeta
  );
  const damperReboundRear = Math.max(
    spec.damperRebound * 0.85,
    cCritRear * archetype.rebZeta
  );

  // Velocity-damped anti-roll bars eliminate lateral roll oscillation & curb chatter
  const antiRollDamperFront =
    archetype.arbZeta * Math.sqrt(Math.max(spec.antiRollFront, 1000) * frontCornerMassKg);
  const antiRollDamperRear =
    archetype.arbZeta * Math.sqrt(Math.max(spec.antiRollRear, 1000) * rearCornerMassKg);

  // Grounded chassis angular stabilization proportional to pitch/roll inertia (smooths bumps & braking dive)
  const pitchStabilizerDampNm = principalInertia.x * 1.15 * archetype.stabilizerScale;
  const rollStabilizerDampNm = principalInertia.z * 1.35 * archetype.stabilizerScale;

  // Soft-body nodal mass distribution aligned with actual front/rear vehicle mass balance
  const frontNodeMassScale = THREE.MathUtils.clamp(frontWeightRatio / 0.5, 0.72, 1.32);
  const rearNodeMassScale = THREE.MathUtils.clamp(rearWeightRatio / 0.5, 0.72, 1.32);

  // Compute staged soft-body beam stiffness tiers with guaranteed monotonic impedance gradient
  // (crashBox < frontRail << firewall & safetyCell) across all 8 vehicle archetypes
  const tierRatio = ARCHETYPE_BEAM_TIER_RATIOS[spec.id];
  const crashBoxStiff = spec.frontCrumpleStiffness * tierRatio.crashBoxStiffMult;
  const frontRailStiff = Math.max(
    crashBoxStiff * 1.48,
    spec.frontCrumpleStiffness * tierRatio.frontRailStiffMult
  );
  // Guarantee firewall & safety-cell stiffness strictly dominate front rails even on classic/truck/bus specs
  const firewallStiff = Math.max(
    frontRailStiff * 1.56,
    spec.cabinRigidity * tierRatio.firewallStiffMult
  );
  const safetyCellStiff = Math.max(
    frontRailStiff * 1.48,
    spec.cabinRigidity * tierRatio.safetyCellStiffMult
  );
  const rearCrashBoxStiff = spec.rearCrumpleStiffness * tierRatio.rearCrashBoxStiffMult;
  const rearRailStiff = Math.max(
    rearCrashBoxStiff * 1.36,
    spec.rearCrumpleStiffness * tierRatio.rearRailStiffMult
  );

  const beamStiffnessTiers: SoftBodyBeamStiffnessTiers = {
    crashBox: {
      stiffness: crashBoxStiff,
      yieldMult: tierRatio.crashBoxYieldMult,
      breakMult: 1.22,
    },
    frontRail: {
      stiffness: frontRailStiff,
      yieldMult: tierRatio.frontRailYieldMult,
      breakMult: 1.1,
    },
    firewall: {
      stiffness: firewallStiff,
      yieldMult: tierRatio.firewallYieldMult,
      breakMult: 1.6,
    },
    safetyCell: {
      stiffness: safetyCellStiff,
      yieldMult: tierRatio.safetyCellYieldMult,
      breakMult: 1.54,
    },
    rearCrashBox: {
      stiffness: rearCrashBoxStiff,
      yieldMult: 0.78,
      breakMult: 1.18,
    },
    rearRail: {
      stiffness: rearRailStiff,
      yieldMult: 0.96,
      breakMult: 1.08,
    },
    bumperCrossbeamMult: tierRatio.bumperCrossbeamMult,
    firewallCrossbeamMult: tierRatio.firewallCrossbeamMult,
    longitudinalWaveIsolationDamping: tierRatio.waveIsolationDamp,
    frontalCrumpleEnergyShare: tierRatio.frontalEnergyShare,
  };

  return {
    totalMassKg,
    frontWeightRatio,
    rearWeightRatio,
    frontCornerMassKg,
    rearCornerMassKg,
    chassisRefY,
    frontAxleZ,
    rearAxleZ,
    cogLocalY,
    cogLocalZ,
    principalInertia,
    linearDamping: 0.06,
    angularDamping: archetype.angDamp,
    pitchStabilizerDampNm,
    rollStabilizerDampNm,
    eqCompFront,
    eqCompRear,
    eqLoadFrontN,
    eqLoadRearN,
    anchorYFront,
    anchorYRear,
    damperCompressionFront,
    damperReboundFront,
    damperCompressionRear,
    damperReboundRear,
    antiRollDamperFront,
    antiRollDamperRear,
    maxDampingImpulseRatio: 0.65,
    bumpStopStiffnessMult: 2.1,
    bumpStopDampingMult: 1.6,
    compVelFilterHz: 18,
    rollCenterHeightOffset: d.wheelRadius * archetype.rollCenterFactor,
    tcsSlipThreshold: 0.16,
    tcsSlipCap: 0.21,
    absSlipThreshold: 0.15,
    absSlipCap: 0.19,
    standstillHoldVelMps: 0.42,
    frontNodeMassScale,
    rearNodeMassScale,
    softBodySubstepDamping: 0.76,
    softBodySettlingDecay: 20.0,
    softBodyRelaxIters: 1,
    softBodyVelocityStopEps: 0.0025,
    beamStiffnessTiers,
  };
}

/**
 * Factory entry point for generating a complete, watertight multi-component 3D vehicle
 * with verified bounding geometry and calibrated PBR automotive materials.
 */
export function createVehicleModel(
  spec: VehicleSpec,
  textures: ProceduralTexturePack,
  deformer: SoftBodyDeformer,
  isSoftwareGl: boolean
): BuiltVehicleRig {
  const rig = buildPhotorealisticVehicle(spec, textures, deformer, isSoftwareGl);

  // Ensure every mesh matrix and bounding sphere is precomputed cleanly before first frame
  rig.root.updateMatrixWorld(true);
  rig.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !mesh.geometry.boundingSphere) {
        mesh.geometry.computeBoundingSphere();
      }
    }
  });

  return rig;
}

/**
 * Unified factory assembling tuned rigid-body suspension dynamics, XPBD soft-body lattice,
 * and photorealistic multi-component vehicle mesh with synchronized mass distribution.
 */
export function createVehicleAssembly(
  world: RAPIER.World,
  spec: VehicleSpec,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
  spawnPos: THREE.Vector3,
  spawnYawRad = 0,
  ballastKg = 0
): BuiltVehicleAssembly {
  const tuning = computeVehiclePhysicsTuning(spec, ballastKg);
  const dynamics = new VehicleDynamics(world, spec, spawnPos, spawnYawRad, ballastKg, tuning);
  const deformer = new SoftBodyDeformer(spec, tuning);
  const rig = createVehicleModel(spec, textures, deformer, isSoftwareGl);

  return {
    tuning,
    dynamics,
    deformer,
    rig,
  };
}
