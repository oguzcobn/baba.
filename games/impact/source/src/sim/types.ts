export type VehicleId =
  | 'sedan'
  | 'sports'
  | 'muscle'
  | 'rally'
  | 'hypercar'
  | 'suv'
  | 'hatchback'
  | 'pickup'
  | 'armored'
  | 'truck'
  | 'bus'
  | 'classic';

export type EnvironmentId = 'lab' | 'highway' | 'proving' | 'city' | 'mountain' | 'offroad';

export type SurfaceMaterialType = 'asphalt' | 'wet_asphalt' | 'gravel' | 'grass' | 'ice';

export interface SurfaceProperties {
  friction: number;
  rollingResistanceMult: number;
  surfaceType: SurfaceMaterialType;
  roughnessBumpAmp: number;
}

export type WeatherId =
  | 'clear'
  | 'overcast'
  | 'rain'
  | 'heavy_rain'
  | 'fog'
  | 'sunrise'
  | 'sunset'
  | 'night';

export type ScenarioId =
  | 'free_drive'
  | 'frontal'
  | 'offset_frontal'
  | 'small_overlap'
  | 'frontal_pole'
  | 'oblique_side_pole'
  | 'oblique_rmdb'
  | 'side_impact'
  | 'rear_end'
  | 'vehicle_to_vehicle'
  | 'rollover'
  | 'barrier'
  | 'multi_vehicle'
  | 'demolition_derby'
  | 'high_speed_highway_crash'
  | 'guardrail_scrape'
  | 'truck_underride'
  | 'suspension'
  | 'emergency_braking'
  | 'wet_handling'
  | 'ramp_landing';

export type GravityPresetId = 'earth' | 'moon' | 'mars' | 'heavy';
export type LiveTimeScale = 1 | 0.5 | 0.25 | 0.1;
export type ScenarioCategory = 'crash' | 'action' | 'handling';

export type ImpactSide = 'driver' | 'passenger';

export type CameraMode =
  | 'chase'
  | 'free'
  | 'drone'
  | 'interior'
  | 'wheel'
  | 'cinematic'
  | 'fixed_test';

export type FixedLabCameraAngle = 'side_profile' | 'overhead_gantry' | 'front_three_quarter';

export type ReplaySpeed = 1 | 0.5 | 0.25 | 0.1 | 0.05 | 0.01;

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

export type DrivetrainType = 'FWD' | 'RWD' | 'AWD';

export type ComponentId =
  | 'chassis'
  | 'engine'
  | 'radiator'
  | 'frontBumper'
  | 'rearBumper'
  | 'hood'
  | 'trunk'
  | 'doorFL'
  | 'doorFR'
  | 'doorRL'
  | 'doorRR'
  | 'windshield'
  | 'sideWindows'
  | 'headlights'
  | 'taillights'
  | 'mirrors'
  | 'exhaust'
  | 'wheelFL'
  | 'wheelFR'
  | 'wheelRL'
  | 'wheelRR'
  | 'suspensionFront'
  | 'suspensionRear'
  | 'steering'
  | 'airbags';

export interface PacejkaParams {
  B: number; // Stiffness
  C: number; // Shape
  D: number; // Peak grip coefficient
  E: number; // Curvature
}

export interface VehicleDimensions {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  trackFront: number;
  trackRear: number;
  wheelRadius: number;
  wheelWidth: number;
  groundClearance: number;
  hoodLength: number;
  cabinLength: number;
  trunkLength: number;
  hoodHeight: number;
  beltlineHeight: number;
  roofHeight: number;
  frontOverhang: number;
  rearOverhang: number;
  cabinWidthRatio: number;
  hasRearDoors: boolean;
  isCabOver?: boolean;
  isPickupBed?: boolean;
  isCargoBox?: boolean;
  isBusBody?: boolean;
  isClassic?: boolean;
  hasRearWing?: boolean;
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  category: string;
  year: string;
  description: string;
  defaultColor: string;
  paintPalette: { name: string; hex: string; metalness: number; roughness: number }[];
  mass: number; // kg
  weightDistributionFront: number; // 0..1
  cgHeight: number; // meters above ground
  dimensions: VehicleDimensions;
  drivetrain: DrivetrainType;
  maxTorqueNm: number;
  peakTorqueRpm: number;
  idleRpm: number;
  redlineRpm: number;
  hasTurbo: boolean;
  gearRatios: number[]; // [R, 1, 2, 3, 4, 5, 6]
  finalDrive: number;
  brakeTorqueNm: number;
  maxSteerAngleRad: number;
  dragCoefficient: number;
  frontalAreaM2: number;
  rollingResistance: number;
  suspensionRestLength: number;
  suspensionMaxTravel: number;
  springStiffnessFront: number; // N/m
  springStiffnessRear: number; // N/m
  damperCompression: number; // Ns/m
  damperRebound: number; // Ns/m
  antiRollFront: number; // N/m
  antiRollRear: number; // N/m
  tireLong: PacejkaParams;
  tireLat: PacejkaParams;
  // Stage 05 realistic drivetrain & tire calibration
  flywheelInertiaKgM2?: number;
  lsdLockingRatio?: number; // 0 = open diff, 0.35..0.8 = limited slip
  tireLoadSensitivity?: number; // fractional mu reduction per 100% overload
  downforceCoeff?: number; // aerodynamic CL (positive = downforce)
  nominalTirePressurePsi?: number;
  // Structural deformation characteristics
  frontCrumpleStiffness: number; // 0.5..2.0
  cabinRigidity: number; // 0.5..2.0
  rearCrumpleStiffness: number; // 0.5..2.0
  yieldThreshold: number; // strain threshold for plastic deformation
  breakThreshold: number; // strain threshold for component detachment
}

export interface DrivingAssists {
  abs: boolean;
  tcs: boolean;
  esc: boolean;
  transmission: 'auto' | 'manual';
}

export interface GraphicsSettings {
  preset: GraphicsPreset;
  shadows: boolean;
  shadowMapSize: number;
  bloom: boolean;
  dof: boolean;
  motionBlur: boolean;
  pixelRatio: number;
  particleScale: number;
  physicsSubsteps: number;
  showNodes: boolean;
  showStressHeatmap: boolean;
  showPhysicsDebug: boolean;
}

export interface ScenarioConfig {
  scenarioId: ScenarioId;
  vehicleId: VehicleId;
  targetVehicleId: VehicleId;
  environmentId: EnvironmentId;
  weatherId: WeatherId;
  initialSpeedKmh: number;
  impactAngleDeg: number;
  massBallastKg: number;
  surfaceFrictionOverride: number | null; // null = use weather/environment default
  overlapPct: number; // 15..50% for small/moderate overlap & oblique barrier tests
  impactSide: ImpactSide; // driver (+X) or passenger (-X) side strike
  poleDiameterMm: number; // 200..450 mm rigid steel pole diameter (254 mm Euro NCAP / FMVSS 214)
  poleOffsetPct: number; // -70..+70% lateral strike alignment across vehicle width (0 = center)
}

export interface ScenarioDefinition {
  id: ScenarioId;
  name: string;
  shortDesc: string;
  category: ScenarioCategory;
  recommendedEnv: EnvironmentId;
  defaultSpeedKmh: number;
  defaultAngleDeg: number;
  defaultWeather?: WeatherId;
  hasTargetVehicle?: boolean;
  isMultiVehicle?: boolean;
  configurableOverlap?: boolean;
  configurablePole?: boolean;
  configurablePoleOffset?: boolean;
  configurableSide?: boolean;
  defaultOverlapPct?: number;
  defaultPoleDiameterMm?: number;
  angleRange?: [number, number];
}

export interface ControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1 (left positive, right negative)
  handbrake: boolean;
  headlights: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  hazardLights: boolean;
}

export interface ComponentStatus {
  id: ComponentId;
  label: string;
  integrity: number; // 0..100
  detached: boolean;
  cracked?: boolean;
  shattered?: boolean;
  punctured?: boolean;
  deployed?: boolean;
  jammed?: boolean;
  temperatureC?: number;
}

export type BreakGroupId =
  | 'frontbumper_mounts'
  | 'rearbumper_mounts'
  | 'hood_latch'
  | 'hood_hinges'
  | 'trunk_latch'
  | 'trunk_hinges'
  | 'doorFL_latch'
  | 'doorFR_latch'
  | 'doorRL_latch'
  | 'doorRR_latch'
  | 'radiator_mounts'
  | 'engine_mounts'
  | 'oilpan_guard'
  | 'driveshaft_group'
  | 'exhaust_mounts'
  | 'wheelhub_FL'
  | 'wheelhub_FR'
  | 'wheelhub_RL'
  | 'wheelhub_RR'
  | 'tierod_FL'
  | 'tierod_FR'
  | 'halfshaft_FL'
  | 'halfshaft_FR'
  | 'halfshaft_RL'
  | 'halfshaft_RR'
  | 'windshield_frame';

export interface DamageAlertItem {
  id: string;
  label: string;
  severity: 'warn' | 'critical';
  timestampSec: number;
}

export interface WheelTelemetry {
  id: 'FL' | 'FR' | 'RL' | 'RR';
  compression: number; // 0..1
  loadN: number;
  slipRatio: number;
  slipAngleDeg: number;
  camberDeg: number;
  toeDeg: number;
  rpm: number;
  tirePressurePsi: number;
  brakeTempC: number;
  punctured: boolean;
  detached: boolean;
  halfshaftBroken: boolean;
  tieRodBroken: boolean;
  suspensionBroken: boolean;
  absActive: boolean;
  inContact: boolean;
}

export interface CrashAnalysisReport {
  hasImpactOccurred: boolean;
  preImpactSpeedKmh: number; // Measured before first impact
  postImpactSpeedKmh: number; // Measured after impact impulse
  deltaVKmh: number; // Measured 3D vector ||v_post - v_pre||
  collisionEnergyKj: number; // Measured delta(E_trans + E_rot)
  translationalEnergyKj: number; // Measured 0.5 * m * |v|^2
  rotationalEnergyKj: number; // Measured 0.5 * w^T I w
  absorbedPlasticEnergyKj: number; // Measured XPBD plastic beam work (<= collisionEnergyKj)
  linearMomentumKgms: number; // Measured |p| = m * |v|
  angularMomentumNms: number; // Measured |L| = |I * w|
  totalImpulseNs: number; // Measured cumulative contact-point impulse sum
  peakContactImpulseNs: number; // Measured max single contact-point impulse
  effectiveRestitution: number; // Measured normal rebound / approach ratio
  contactPointCount: number; // Measured unique contact points recorded
  currentAccelG: number; // Measured 10ms sliding-window accelerometer
  peakGForce: number; // Measured 10ms sliding-window peak G
  brakingDistanceM: number; // Measured
  estimatedDeformationDepthMm: number; // Measured max XPBD node intrusion
  impactDirectionDeg: number; // Measured (0=Front, 90=Right, 180=Rear, -90=Left)
  impactZoneLabel: string;
  vehicleMassKg: number; // Measured live body.mass()
  vehicleCogHeightM: number; // Measured world/local CoG height
  principalInertiaYaw: number; // Measured Iyy (kg*m^2)
  structuralIntegrityPct: number; // Measured from beam health
  brokenBeamsCount: number; // Measured fractured JBeam links
  totalBeamsCount: number; // Measured total JBeam links
  stage1YieldBeamsCount: number; // Measured Stage 1 strain-hardened beams
  stage2BucklingBeamsCount: number; // Measured Stage 2 buckled beams
  stage3NeckingBeamsCount: number; // Measured Stage 3 ductile-necking beams
  bottomedOutBeamsCount: number; // Measured solid-stack bottomed-out crush beams
  buckledCrossmembersCount: number; // Measured buckled crossmember, rail & pillar plastic hinges
  totalCrossmembersCount: number; // Measured total crossmember, rail & pillar hinge triplets
  maxCrossmemberBuckleDeg: number; // Measured peak plastic hinge kink angle (deg)
  tornNodesCount: number; // Measured structural nodes exceeding cohesive tear limits
  totalNodesCount: number; // Measured total structural lattice nodes
  spotWeldIntegrityPct: number; // Measured average non-anchor node spot-weld integrity %
  poppedSpotWeldsCount: number; // Measured discrete spot-welds popped across joints
  totalSpotWeldsCount: number; // Measured total BIW spot-welds across non-anchor nodes
  accordionFoldsCount: number; // Measured progressive multi-lobe crush folds formed
  engagedSupportStopsCount: number; // Measured unilateral SUPPORT crush-transfer stops engaged
  cascadedHingesCount: number; // Measured adjacent hinges receiving buckled load-shedding fatigue
  peakKecmanSofteningPct: number; // Measured peak Kecman thin-walled post-buckling softening (%)
  peakDeformationStage: 'Elastic' | 'Yield' | 'Buckling' | 'Tearing'; // Peak active constitutive stage
  chassisTwistDeg: number; // Measured from chassis node plane
  steeringMisalignmentDeg: number;
  suspensionFrontHealthPct: number;
  suspensionRearHealthPct: number;
  engineHealthPct: number;
  radiatorHealthPct: number;
  coolantTempC: number;
  coolantLevelPct: number;
  oilLevelPct: number;
  oilTempC: number;
  oilPanDamaged: boolean;
  driveshaftBroken: boolean;
  engineSeized: boolean;
  fuelLevelPct: number;
  fuelTankDamaged: boolean;
  maxBrakeTempC: number;
  brakeFadePct: number;
  brokenBreakGroups: BreakGroupId[];
  engineStalled: boolean;
  airbagsDeployed: boolean;
  gForceHistory: number[]; // Deterministic physics-time samples
  speedHistory: number[];
}

export interface PhysicsProfileSnapshot {
  fixedHz: number;
  substepHz: number;
  physicsStepMs: number;
  rapierStepMs: number;
  xpbdStepMs: number;
  substepsPerFrame: number;
  droppedSteps: number;
  rigidBodyCount: number;
  colliderCount: number;
  ccdBodyCount: number;
  activeContactPoints: number;
  deduplicatedContacts: number;
  energyClampCount: number;
}

export interface ReplayState {
  isReplaying: boolean;
  isPaused: boolean;
  playbackSpeed: ReplaySpeed;
  currentFrame: number;
  totalFrames: number;
  durationSec: number;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  rpm: number;
  redlineRpm: number;
  gear: number; // -1=R, 0=N, 1..6
  throttle: number;
  brake: number;
  steerDeg: number;
  turboBoostBar: number;
  absEngaged: boolean;
  tcsEngaged: boolean;
  escEngaged: boolean;
  headlightsOn: boolean;
  fps: number;
  activeParticles: number;
  detachedCount: number;
  surfaceFriction: number;
  wheels: WheelTelemetry[];
  components: ComponentStatus[];
  damageAlerts: DamageAlertItem[];
  analysis: CrashAnalysisReport;
  physicsProfile: PhysicsProfileSnapshot;
  replay: ReplayState;
}
