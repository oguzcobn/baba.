import * as THREE from 'three';
import { BreakGroupId, ComponentId, VehicleSpec } from '../types';
import type { SoftBodyBeamStiffnessTiers, VehiclePhysicsTuning } from '../vehicles/vehicleFactory';

export type NodeZone =
  | 'front_crumple'
  | 'engine_bay'
  | 'cabin_floor'
  | 'cabin_roof'
  | 'rear_crumple'
  | 'left_side'
  | 'right_side';

export interface StructuralNode {
  index: number;
  station: number; // 0 (rear bumper) .. 6 (front bumper)
  zone: NodeZone;
  component: ComponentId;
  restX: number;
  restY: number;
  restZ: number;
  mass: number;
  invMass: number;
  isCoreAnchor: boolean;
  tearLimit: number; // Cohesive joint/spot-weld tear energy limit before node separation
  spotWeldsTotal: number; // Discrete BIW spot-welds uniting panels/rails at this joint
  incidentBeamCount: number; // Total structural beams meeting at this joint
}

export type BeamRole =
  | 'crash_box'
  | 'front_rail'
  | 'firewall'
  | 'safety_cell'
  | 'rear_rail'
  | 'crossmember'
  | 'door_beam'
  | 'torsion_brace'
  | 'mount_link';

export type StructuralMaterialId =
  | 'MildSteel'
  | 'DP600_HSLA'
  | 'UHSS_Boron'
  | 'Aluminum_6061'
  | 'CastIron_Alloy'
  | 'LaminatedGlass';

export type MountTarget =
  | 'suspensionFL'
  | 'suspensionFR'
  | 'suspensionRL'
  | 'suspensionRR'
  | 'engine'
  | 'radiator'
  | 'hoodHinge'
  | 'trunkHinge'
  | 'doorFLHinge'
  | 'doorFRHinge'
  | 'doorRLHinge'
  | 'doorRRHinge';

export type PlasticStage = 0 | 1 | 2 | 3; // 0=Elastic, 1=Yield/Hardening, 2=Buckling Plateau, 3=Necking/Tearing

export type CrossmemberKind =
  | 'front_bumper'
  | 'core_support'
  | 'strut_cross'
  | 'firewall_cross'
  | 'floor_cross'
  | 'roof_bow'
  | 'rear_cross'
  | 'front_rail'
  | 'rear_rail'
  | 'side_sill'
  | 'pillar_post';

export type BeamType = 'normal' | 'crush_accordion' | 'support_stop' | 'cohesive_seam';

export interface CrossmemberHinge {
  left: number;
  center: number;
  right: number;
  beamA: number; // Index of constituent beam (left <-> center), or -1
  beamB: number; // Index of constituent beam (center <-> right), or -1
  coupledHinges: number[]; // Adjacent structural hinges sharing an endpoint node (load-shedding graph)
  kind: CrossmemberKind;
  label: string;
  material: StructuralMaterialId;
  restMidX: number;
  restMidY: number;
  restMidZ: number;
  restSpan: number;
  restBendAngleDeg: number; // Initial geometric bend angle at rest (degrees)
  plasticBendX: number;
  plasticBendY: number;
  plasticBendZ: number;
  buckleDirX: number;
  buckleDirY: number;
  buckleDirZ: number;
  eccentricDirX: number; // Live impact-eccentric buckling axis
  eccentricDirY: number;
  eccentricDirZ: number;
  bendCompliance: number;
  bendYieldM: number;
  buckleThresholdM: number;
  eulerCompressionRatio: number;
  postBuckleSoftening: number;
  bendAngleDeg: number; // Live measured deviation angle (degrees)
  plasticAngleDeg: number; // Permanent plastic hinge angle (degrees)
  axialLoadRatio: number; // N / N_cr normalized axial compression ratio
  interactionValue: number; // Coupled P-M collapse surface value Phi = 0.72*n^2 + m
  hingeFatigue: number; // 0..0.55 flexural load-shedding fatigue from buckled adjacent hinges
  kecmanResistance: number; // 1.0 -> 0.32 Kecman thin-walled box-section post-buckling moment resistance
  cascaded: boolean; // True when load was shed from an adjacent buckled crossmember/rail hinge
  buckleRatio: number; // 0..1.5 localized plastic hinge progression
  buckled: boolean;
}

export interface StructuralMaterialProps {
  yieldMult: number;
  breakMult: number;
  compYieldMult: number; // Asymmetric compressive buckling yield multiplier (<1 for thin-walled tubes)
  tensYieldMult: number; // Asymmetric tensile yield multiplier
  hardeningRate: number;
  bauschingerFactor: number; // Kinematic reverse-loading yield softening factor
  strainRateSensitivity: number; // Johnson-Cook dynamic strain-rate hardening C_JC
  crushStackRatio: number; // Solid-stack crush bottom-out ratio (BeamNG SUPPORT beam engagement)
  fatigueRate: number;
  bucklingCompressionRatio: number;
  maxTensileStretch: number;
  stage2BuckleStrain: number; // Compressive plastic strain onset of post-buckling plateau
  stage3NeckingFraction: number; // Fraction of breakStrain where localized necking/tearing begins
  postBuckleComplianceMult: number; // Stiffness softening during Stage 2 collapse plateau
  neckingComplianceMult: number; // Stiffness softening during Stage 3 ductile necking
  beamDampRatio: number; // Axial hysteretic damping along beam axis
  nodeTearMult: number; // Cohesive joint toughness factor
}

export const STRUCTURAL_MATERIALS: Record<StructuralMaterialId, StructuralMaterialProps> = {
  MildSteel: {
    yieldMult: 0.88,
    breakMult: 1.14,
    compYieldMult: 0.86,
    tensYieldMult: 1.12,
    hardeningRate: 0.24,
    bauschingerFactor: 0.24,
    strainRateSensitivity: 0.045,
    crushStackRatio: 0.37,
    fatigueRate: 0.88,
    bucklingCompressionRatio: 0.78,
    maxTensileStretch: 1.24,
    stage2BuckleStrain: 0.085,
    stage3NeckingFraction: 0.72,
    postBuckleComplianceMult: 1.85,
    neckingComplianceMult: 2.6,
    beamDampRatio: 0.16,
    nodeTearMult: 0.94,
  },
  DP600_HSLA: {
    yieldMult: 1.0,
    breakMult: 1.12,
    compYieldMult: 0.9,
    tensYieldMult: 1.14,
    hardeningRate: 0.4,
    bauschingerFactor: 0.28,
    strainRateSensitivity: 0.036,
    crushStackRatio: 0.39,
    fatigueRate: 0.68,
    bucklingCompressionRatio: 0.74,
    maxTensileStretch: 1.22,
    stage2BuckleStrain: 0.105,
    stage3NeckingFraction: 0.74,
    postBuckleComplianceMult: 1.65,
    neckingComplianceMult: 2.35,
    beamDampRatio: 0.14,
    nodeTearMult: 1.08,
  },
  UHSS_Boron: {
    yieldMult: 1.28,
    breakMult: 1.24,
    compYieldMult: 0.96,
    tensYieldMult: 1.1,
    hardeningRate: 0.18,
    bauschingerFactor: 0.16,
    strainRateSensitivity: 0.022,
    crushStackRatio: 0.48,
    fatigueRate: 0.44,
    bucklingCompressionRatio: 0.56,
    maxTensileStretch: 1.16,
    stage2BuckleStrain: 0.145,
    stage3NeckingFraction: 0.78,
    postBuckleComplianceMult: 1.45,
    neckingComplianceMult: 2.15,
    beamDampRatio: 0.12,
    nodeTearMult: 1.35,
  },
  Aluminum_6061: {
    yieldMult: 0.96,
    breakMult: 0.88,
    compYieldMult: 0.84,
    tensYieldMult: 1.04,
    hardeningRate: 0.32,
    bauschingerFactor: 0.22,
    strainRateSensitivity: 0.018,
    crushStackRatio: 0.38,
    fatigueRate: 0.94,
    bucklingCompressionRatio: 0.72,
    maxTensileStretch: 1.18,
    stage2BuckleStrain: 0.092,
    stage3NeckingFraction: 0.64,
    postBuckleComplianceMult: 2.05,
    neckingComplianceMult: 2.9,
    beamDampRatio: 0.15,
    nodeTearMult: 0.86,
  },
  CastIron_Alloy: {
    yieldMult: 1.04,
    breakMult: 0.74,
    compYieldMult: 1.08,
    tensYieldMult: 0.82,
    hardeningRate: 0.1,
    bauschingerFactor: 0.12,
    strainRateSensitivity: 0.012,
    crushStackRatio: 0.52,
    fatigueRate: 0.76,
    bucklingCompressionRatio: 0.54,
    maxTensileStretch: 1.14,
    stage2BuckleStrain: 0.11,
    stage3NeckingFraction: 0.58,
    postBuckleComplianceMult: 2.25,
    neckingComplianceMult: 3.2,
    beamDampRatio: 0.13,
    nodeTearMult: 0.78,
  },
  LaminatedGlass: {
    yieldMult: 0.64,
    breakMult: 0.58,
    compYieldMult: 0.95,
    tensYieldMult: 0.78,
    hardeningRate: 0.05,
    bauschingerFactor: 0.08,
    strainRateSensitivity: 0.01,
    crushStackRatio: 0.5,
    fatigueRate: 1.0,
    bucklingCompressionRatio: 0.48,
    maxTensileStretch: 1.12,
    stage2BuckleStrain: 0.055,
    stage3NeckingFraction: 0.52,
    postBuckleComplianceMult: 2.4,
    neckingComplianceMult: 3.4,
    beamDampRatio: 0.18,
    nodeTearMult: 0.65,
  },
};

export interface StructuralBeam {
  a: number;
  b: number;
  role: BeamRole;
  beamType: BeamType;
  material: StructuralMaterialId;
  mountTarget?: MountTarget;
  breakGroup?: BreakGroupId;
  initialLength: number;
  restLength: number;
  compliance: number; // 1 / stiffness
  yieldStrain: number;
  breakStrain: number;
  supportThreshold: number; // Unilateral compression engagement ratio for support_stop beams
  supportEngaged: boolean; // Live compression-only support stop engagement
  everEngagedSupport: boolean; // Cumulative engagement record during crash pulse
  accordionFoldCount: number; // Progressive multi-lobe crush folds formed in crush_accordion beams
  adiabaticHeat: number; // 0..1 high-rate plastic thermal softening state
  fatigueDamage: number; // 0..0.72 permanent cyclic weakening across repeated impacts
  broken: boolean;
  stress: number; // normalized 0..1+
  plasticStrain: number;
  cumPlasticStrain: number; // Cumulative plastic path length (isotropic hardening + cyclic fatigue)
  signedPlasticStrain: number; // Signed (restLength - initialLength)/initialLength for Bauschinger effect
  dynamicYieldFactor: number; // Live Johnson-Cook strain-rate hardening multiplier
  stage: PlasticStage; // Multi-stage constitutive deformation state
  buckled: boolean; // Entered Stage 2 compressive buckling plateau
  bottomedOut: boolean; // Engaged solid-stack crush stop (BeamNG SUPPORT beam stiffening)
  neckingFactor: number; // 0..1 Stage 3 ductile necking progression
  peakCompressionStrain: number;
  peakTensileStrain: number;
}

interface BoundMeshEntry {
  mesh: THREE.Mesh;
  componentId: ComponentId;
  basePositions: Float32Array;
  baseNormals: Float32Array;
  creasePhase: Float32Array;
  hoodFoldFactor: Float32Array;
  damageAttr: THREE.BufferAttribute;
  nodeIndices: Uint16Array; // 4 node indices per vertex
  nodeWeights: Float32Array; // 4 weights per vertex
  weldGroupId: Uint16Array; // Maps coincident BoxGeometry seam vertices to a shared weld group
  weldGroupCount: number;
  weldNormScratch: Float32Array; // Preallocated per-group normal accumulator (zero GC)
  vertexCount: number;
  detached: boolean;
}

interface BoundAttachmentEntry {
  object: THREE.Object3D;
  componentId: ComponentId;
  basePosition: THREE.Vector3;
  baseRotation: THREE.Euler;
  nodeIndices: Uint16Array; // 4 nearest eligible structural nodes
  nodeWeights: Float32Array; // 4 inverse-distance weights
  nodeLeft: number;
  nodeRight: number;
  nodeFront: number;
  nodeRear: number;
  spanX: number;
  spanZ: number;
  tiltScale: number;
  detached: boolean;
}

export interface ImpactResponse {
  maxNodeDisplacementM: number;
  plasticEnergyJ: number;
  newlyBrokenBeams: number;
  newlyBrokenMounts: MountTarget[];
  newlyBrokenBreakGroups: BreakGroupId[];
  newlyBuckledCrossmembers: string[];
  newlyTornNodes: number;
  newlyTornZones: NodeZone[];
  componentStressDelta: Partial<Record<ComponentId, number>>;
}

export interface ContinuousDamageReport {
  plasticEnergyJ: number;
  newlyBrokenBeams: number;
  newlyBrokenMounts: MountTarget[];
  newlyBrokenBreakGroups: BreakGroupId[];
  newlyBuckledCrossmembers: string[];
  newlyTornNodes: number;
  newlyTornZones: NodeZone[];
  componentStressDelta: Partial<Record<ComponentId, number>>;
  activeLoadMode: LoadPathMode;
}

export type LoadPathMode = 'none' | 'frontal' | 'rear' | 'left' | 'right' | 'general';

export class SoftBodyDeformer {
  public readonly spec: VehicleSpec;
  public readonly nodes: StructuralNode[] = [];
  public readonly beams: StructuralBeam[] = [];
  public readonly crossmembers: CrossmemberHinge[] = [];

  // Contiguous typed arrays for zero-GC XPBD substeps & mesh vertex sync
  public pos: Float32Array;
  public prevPos: Float32Array;
  public vel: Float32Array;
  private dxArr: Float32Array;
  private dyArr: Float32Array;
  private dzArr: Float32Array;
  private nodeDamage: Float32Array;
  private nodeBeamStrain: Float32Array;
  private nodeBuckleFactor: Float32Array;
  private nodeBuckleDir: Float32Array; // Weighted directional buckling axis per node (anisotropic V-kink creasing)
  private nodeTearDamage: Float32Array;
  private nodeTearProgress: Float32Array; // 0..1.5 normalized cohesive damage vs tearLimit
  private nodeSpotWeldIntegrity: Float32Array; // 1.0 (intact) -> 0.0 (fully unzipped/torn)
  private nodeSpotWeldsRemaining: Uint8Array; // Discrete remaining spot-welds per structural node
  private totalSpotWelds = 0;
  private nodePullForce: Float32Array; // Preallocated 3-float net directional pull vector per node
  private nodeTorn: Uint8Array;
  private nodeTearDir: Float32Array;
  private nodeBrokenCount: Uint8Array;
  private nodeImpactWeights: Float32Array;
  private nodeIncidentBeams: number[][] = [];

  private boundMeshes: BoundMeshEntry[] = [];
  private boundAttachments: BoundAttachmentEntry[] = [];
  private dirtyVisuals = false;
  private totalPlasticEnergyJ = 0;
  private maxIntrusionM = 0;
  private firewallZ = 0.6;
  private rearBulkheadZ = -0.6;
  private substepDamping = 0.78;
  private settlingDecay = 18.0;
  private relaxIters = 1;
  private velStopEps = 0.002;
  private frontNodeMassScale = 1.0;
  private rearNodeMassScale = 1.0;
  private beamTiers: SoftBodyBeamStiffnessTiers;

  // Continuous physical-time structural solver state (progresses across 240 Hz substeps)
  private activeLoadMode: LoadPathMode = 'none';
  private activeLoadOrigin = new THREE.Vector3();
  private activeLoadRadiusM = 1.18;
  private activeLoadTimer = 0;
  private remainingPlasticBudgetJ = Number.POSITIVE_INFINITY;
  private brokenMounts = new Set<MountTarget>();
  private brokenBreakGroups = new Set<BreakGroupId>();
  private pendingPlasticEnergyJ = 0;
  private pendingBrokenBeams = 0;
  private pendingBrokenMounts: MountTarget[] = [];
  private pendingBrokenBreakGroups: BreakGroupId[] = [];
  private pendingBuckledCrossmembers: string[] = [];
  private pendingTornNodes = 0;
  private pendingTornZones: NodeZone[] = [];
  private pendingStressDelta: Partial<Record<ComponentId, number>> = {};

  // Visualization objects for Structural Stress, Crossmember Buckling & Node-Beam X-Ray
  public readonly debugGroup: THREE.Group;
  private beamLineGeo: THREE.BufferGeometry;
  private beamLineMesh: THREE.LineSegments;
  private buckleLineGeo: THREE.BufferGeometry;
  private buckleLineMesh: THREE.LineSegments;
  private nodePointsGeo: THREE.BufferGeometry;
  private nodePointsMesh: THREE.Points;

  constructor(spec: VehicleSpec, tuning?: VehiclePhysicsTuning) {
    this.spec = spec;
    const defaultCrashBox = spec.frontCrumpleStiffness * 0.66;
    const defaultFrontRail = Math.max(defaultCrashBox * 1.48, spec.frontCrumpleStiffness * 1.06);
    const defaultFirewall = Math.max(defaultFrontRail * 1.56, spec.cabinRigidity * 1.78);
    const defaultSafetyCell = Math.max(defaultFrontRail * 1.48, spec.cabinRigidity * 1.68);
    const defaultRearCrash = spec.rearCrumpleStiffness * 0.76;
    const defaultRearRail = Math.max(defaultRearCrash * 1.36, spec.rearCrumpleStiffness * 1.08);
    this.beamTiers = tuning?.beamStiffnessTiers ?? {
      crashBox: { stiffness: defaultCrashBox, yieldMult: 0.7, breakMult: 1.22 },
      frontRail: { stiffness: defaultFrontRail, yieldMult: 0.9, breakMult: 1.1 },
      firewall: { stiffness: defaultFirewall, yieldMult: 1.72, breakMult: 1.6 },
      safetyCell: { stiffness: defaultSafetyCell, yieldMult: 1.65, breakMult: 1.54 },
      rearCrashBox: { stiffness: defaultRearCrash, yieldMult: 0.78, breakMult: 1.18 },
      rearRail: { stiffness: defaultRearRail, yieldMult: 0.96, breakMult: 1.08 },
      bumperCrossbeamMult: 1.48,
      firewallCrossbeamMult: 1.42,
      longitudinalWaveIsolationDamping: 0.05,
      frontalCrumpleEnergyShare: 0.25,
    };
    if (tuning) {
      this.substepDamping = tuning.softBodySubstepDamping;
      this.settlingDecay = tuning.softBodySettlingDecay;
      this.relaxIters = tuning.softBodyRelaxIters;
      this.velStopEps = tuning.softBodyVelocityStopEps;
      this.frontNodeMassScale = tuning.frontNodeMassScale;
      this.rearNodeMassScale = tuning.rearNodeMassScale;
    }
    this.buildStructuralLattice(spec);

    const n = this.nodes.length;
    this.pos = new Float32Array(n * 3);
    this.prevPos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.dxArr = new Float32Array(n);
    this.dyArr = new Float32Array(n);
    this.dzArr = new Float32Array(n);
    this.nodeDamage = new Float32Array(n);
    this.nodeBeamStrain = new Float32Array(n);
    this.nodeBuckleFactor = new Float32Array(n);
    this.nodeBuckleDir = new Float32Array(n * 3);
    this.nodeTearDamage = new Float32Array(n);
    this.nodeTearProgress = new Float32Array(n);
    this.nodeSpotWeldIntegrity = new Float32Array(n);
    this.nodeSpotWeldIntegrity.fill(1);
    this.nodeSpotWeldsRemaining = new Uint8Array(n);
    let weldSum = 0;
    for (let i = 0; i < n; i++) {
      this.nodeSpotWeldsRemaining[i] = this.nodes[i].spotWeldsTotal;
      weldSum += this.nodes[i].spotWeldsTotal;
    }
    this.totalSpotWelds = weldSum;
    this.nodePullForce = new Float32Array(n * 3);
    this.nodeTorn = new Uint8Array(n);
    this.nodeTearDir = new Float32Array(n * 3);
    this.nodeBrokenCount = new Uint8Array(n);
    this.nodeImpactWeights = new Float32Array(n);

    // Build debug X-Ray wireframe + crossmember hinge overlay + node visualizer
    this.debugGroup = new THREE.Group();
    this.debugGroup.visible = false;

    const beamPositions = new Float32Array(this.beams.length * 6);
    const beamColors = new Float32Array(this.beams.length * 6);
    this.beamLineGeo = new THREE.BufferGeometry();
    this.beamLineGeo.setAttribute('position', new THREE.BufferAttribute(beamPositions, 3));
    this.beamLineGeo.setAttribute('color', new THREE.BufferAttribute(beamColors, 3));
    const beamMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
    });
    this.beamLineMesh = new THREE.LineSegments(this.beamLineGeo, beamMat);
    this.beamLineMesh.renderOrder = 20;
    this.debugGroup.add(this.beamLineMesh);

    // Crossmember / rail V-buckling hinge indicator lines (2 segments = 4 vertices = 12 floats per hinge)
    const bucklePositions = new Float32Array(Math.max(1, this.crossmembers.length) * 12);
    const buckleColors = new Float32Array(Math.max(1, this.crossmembers.length) * 12);
    this.buckleLineGeo = new THREE.BufferGeometry();
    this.buckleLineGeo.setAttribute('position', new THREE.BufferAttribute(bucklePositions, 3));
    this.buckleLineGeo.setAttribute('color', new THREE.BufferAttribute(buckleColors, 3));
    this.buckleLineGeo.setDrawRange(0, 0);
    const buckleMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthTest: false,
    });
    this.buckleLineMesh = new THREE.LineSegments(this.buckleLineGeo, buckleMat);
    this.buckleLineMesh.renderOrder = 21;
    this.debugGroup.add(this.buckleLineMesh);

    const nodePositions = new Float32Array(n * 3);
    const nodeColors = new Float32Array(n * 3);
    this.nodePointsGeo = new THREE.BufferGeometry();
    this.nodePointsGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
    this.nodePointsGeo.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3));
    const nodeMat = new THREE.PointsMaterial({
      size: 0.085,
      vertexColors: true,
      depthTest: false,
      transparent: true,
      opacity: 0.95,
    });
    this.nodePointsMesh = new THREE.Points(this.nodePointsGeo, nodeMat);
    this.nodePointsMesh.renderOrder = 22;
    this.debugGroup.add(this.nodePointsMesh);

    this.resetPositions();
  }

  private buildStructuralLattice(spec: VehicleSpec) {
    const d = spec.dimensions;
    const halfW = d.width * 0.48;
    const halfL = d.length * 0.49;
    // Note: in our vehicle local frame, +Z is FRONT, -Z is REAR, +Y is UP relative to chassis center
    // Chassis center sits roughly at y = groundClearance + 0.36
    const yBase = -0.26;
    const yBelt = d.beltlineHeight - (d.groundClearance + 0.38);
    const yRoof = d.roofHeight - (d.groundClearance + 0.38);
    const yHood = d.hoodHeight - (d.groundClearance + 0.38);

    // 7 longitudinal stations from Rear (-halfL) to Front (+halfL)
    const zStations = [
      -halfL, // 0: rear bumper / crash boxes
      -halfL + d.rearOverhang * 0.72, // 1: rear quarter / rear rails
      -halfL + d.rearOverhang + d.wheelbase * 0.25, // 2: rear bulkhead / C-pillar
      0.0, // 3: B-pillar / center safety cell
      halfL - d.frontOverhang - d.wheelbase * 0.22, // 4: UHSS firewall / A-pillar bulkhead
      halfL - d.frontOverhang * 0.65, // 5: strut tower / front longitudinal rails & engine bay
      halfL, // 6: front bumper reinforcement beam / sacrificial crash boxes
    ];

    this.rearBulkheadZ = zStations[2];
    this.firewallZ = zStations[4];

    const xCols = [-halfW, 0, halfW];
    const gridIdx: number[][][] = []; // [station][layer][col]

    const tearArchetypeScale =
      spec.id === 'classic'
        ? 0.86
        : spec.id === 'pickup' || spec.id === 'truck' || spec.id === 'bus'
        ? 1.14
        : 1.0;

    const addNode = (
      station: number,
      x: number,
      y: number,
      z: number,
      zone: NodeZone,
      component: ComponentId,
      mass: number,
      isCoreAnchor = false
    ): number => {
      const idx = this.nodes.length;
      const safeMass = Math.max(mass, 1.0);
      const baseTearLimit = isCoreAnchor
        ? 1e9
        : zone === 'front_crumple'
        ? 1.12
        : zone === 'rear_crumple'
        ? 1.18
        : zone === 'engine_bay'
        ? 1.42
        : zone === 'left_side' || zone === 'right_side'
        ? 1.52
        : zone === 'cabin_roof'
        ? 1.6
        : 2.35;
      const spotWeldsTotal = isCoreAnchor
        ? 0
        : zone === 'cabin_floor'
        ? 6
        : zone === 'front_crumple' || zone === 'rear_crumple'
        ? 5
        : 4;
      this.nodes.push({
        index: idx,
        station,
        zone,
        component,
        restX: x,
        restY: y,
        restZ: z,
        mass: safeMass,
        invMass: isCoreAnchor ? 0.03 / safeMass : 1.0 / safeMass,
        isCoreAnchor,
        tearLimit: baseTearLimit * tearArchetypeScale,
        spotWeldsTotal,
        incidentBeamCount: 0,
      });
      return idx;
    };

    for (let s = 0; s < zStations.length; s++) {
      const z = zStations[s];
      gridIdx[s] = [];

      // Determine whether this station has a roof layer
      const hasRoof =
        d.isBusBody ||
        (d.isCargoBox && s <= 4) ||
        (d.isCabOver && s >= 4) ||
        (!d.isPickupBed && !d.isCargoBox && s >= 2 && s <= 4) ||
        (d.isPickupBed && s >= 3 && s <= 4);

      const layerCount = hasRoof ? 3 : 2;
      for (let l = 0; l < layerCount; l++) {
        gridIdx[s][l] = [];
        for (let c = 0; c < 3; c++) {
          let x = xCols[c];
          let y = yBase;

          if (l === 1) {
            if (s >= 5 && !d.isCabOver && !d.isBusBody) {
              y = yHood;
            } else if (s <= 1 && d.isPickupBed) {
              y = yBelt * 0.92;
            } else {
              y = yBelt;
            }
          } else if (l === 2) {
            y = yRoof;
            x *= d.cabinWidthRatio;
          }

          // Classify structural zone, component mapping, and realistic BIW inertial mass
          let zone: NodeZone = 'cabin_floor';
          let comp: ComponentId = 'chassis';
          let isAnchor = false;
          let nodeMass = spec.mass / 90;

          if (s === 6) {
            zone = 'front_crumple';
            comp = l === 0 ? 'frontBumper' : c === 1 ? 'radiator' : 'headlights';
            nodeMass *= 0.68 * this.frontNodeMassScale;
          } else if (s === 5) {
            zone = 'engine_bay';
            comp = l === 1 ? 'hood' : c === 1 ? 'engine' : 'suspensionFront';
            nodeMass *= (c === 1 && l === 0 ? 2.5 : 0.94) * this.frontNodeMassScale;
          } else if (s === 0) {
            zone = 'rear_crumple';
            comp = l === 0 ? (c === 1 ? 'exhaust' : 'rearBumper') : c === 1 ? 'trunk' : 'taillights';
            nodeMass *= 0.72 * this.rearNodeMassScale;
          } else if (s === 1) {
            zone = 'rear_crumple';
            comp = l === 1 ? 'trunk' : 'suspensionRear';
            nodeMass *= (c === 1 && l === 0 && d.isBusBody ? 2.2 : 1.02) * this.rearNodeMassScale;
          } else if (l === 2) {
            zone = 'cabin_roof';
            comp = s === 4 ? 'windshield' : 'sideWindows';
            nodeMass *= 0.72;
          } else if (s === 4 && l === 0) {
            // UHSS Boron-Steel Firewall / Lower A-Pillar Toe-Box Bulkhead:
            // Acts as the rigid reaction wall for front longitudinal frame rails so doorFL/doorFR aren't driven by rail crush
            zone = 'cabin_floor';
            comp = 'chassis';
            nodeMass *= c === 1 ? 2.8 : 2.15;
            if (c === 1) isAnchor = true;
          } else if (s === 2 && l === 0 && c === 1) {
            // Rear bulkhead central tunnel anchor (prevents whole-lattice longitudinal drift on front/rear hits)
            zone = 'cabin_floor';
            comp = 'chassis';
            nodeMass *= 2.5;
            isAnchor = true;
          } else {
            // Mid cabin floor / sills / doors (+X is Left, -X is Right in +Z forward frame)
            if (c === 2) {
              zone = 'left_side';
              comp = s >= 3 ? 'doorFL' : 'doorRL';
              nodeMass *= s === 4 ? 1.45 : 1.1;
            } else if (c === 0) {
              zone = 'right_side';
              comp = s >= 3 ? 'doorFR' : 'doorRR';
              nodeMass *= s === 4 ? 1.45 : 1.1;
            } else {
              zone = 'cabin_floor';
              comp = 'chassis';
              nodeMass *= 2.2;
              if (l === 0 && s === 3) {
                isAnchor = true; // Central safety-cell floor spine anchor
              }
            }
          }

          gridIdx[s][l][c] = addNode(s, x, y, z, zone, comp, nodeMass, isAnchor);
        }
      }
    }

    // Determine vehicle-specific metallurgical material assignment per beam role
    const pickMaterial = (role: BeamRole, mountTarget?: MountTarget): StructuralMaterialId => {
      if (mountTarget) {
        if (
          mountTarget === 'suspensionFL' ||
          mountTarget === 'suspensionFR' ||
          mountTarget === 'suspensionRL' ||
          mountTarget === 'suspensionRR' ||
          mountTarget === 'engine'
        ) {
          return 'CastIron_Alloy';
        }
        if (mountTarget === 'radiator') return 'Aluminum_6061';
        return spec.id === 'classic' ? 'MildSteel' : 'DP600_HSLA';
      }
      if (spec.id === 'classic') {
        return role === 'safety_cell' || role === 'firewall' ? 'DP600_HSLA' : 'MildSteel';
      }
      if (spec.id === 'sports') {
        if (role === 'crash_box' || role === 'front_rail' || role === 'rear_rail') {
          return 'Aluminum_6061';
        }
        if (role === 'firewall' || role === 'safety_cell' || role === 'door_beam') {
          return 'UHSS_Boron';
        }
        return 'DP600_HSLA';
      }
      if (spec.id === 'pickup' || spec.id === 'truck') {
        if (role === 'front_rail' || role === 'rear_rail' || role === 'crossmember') {
          return 'DP600_HSLA';
        }
        if (role === 'firewall' || role === 'safety_cell' || role === 'door_beam') {
          return 'UHSS_Boron';
        }
        return 'MildSteel';
      }
      if (role === 'firewall' || role === 'safety_cell' || role === 'door_beam') {
        return 'UHSS_Boron';
      }
      if (role === 'front_rail' || role === 'rear_rail' || role === 'crossmember' || role === 'torsion_brace') {
        return 'DP600_HSLA';
      }
      return 'MildSteel';
    };

    const beamSet = new Set<string>();
    const addBeam = (
      a: number,
      b: number,
      zoneStiffness: number,
      role: BeamRole,
      yieldMult = 1.0,
      breakMult = 1.0,
      mountTarget?: MountTarget,
      materialOverride?: StructuralMaterialId,
      breakGroup?: BreakGroupId,
      beamTypeOverride?: BeamType,
      supportThreshold = 0.78
    ) => {
      if (a === b || a === undefined || b === undefined) return;
      const beamType: BeamType =
        beamTypeOverride ??
        (role === 'crash_box' || role === 'front_rail' || role === 'rear_rail'
          ? 'crush_accordion'
          : role === 'mount_link' || breakGroup !== undefined
          ? 'cohesive_seam'
          : 'normal');
      const keyPrefix = beamType === 'support_stop' ? 'sup_' : '';
      const key = a < b ? `${keyPrefix}${a}_${b}` : `${keyPrefix}${b}_${a}`;
      if (beamSet.has(key)) {
        // Attach mount target & BeamNG breakGroup metadata to existing structural link if requested
        if (beamType !== 'support_stop' && (mountTarget || breakGroup)) {
          const existing = this.beams.find(
            (bm) =>
              bm.beamType !== 'support_stop' &&
              ((bm.a === a && bm.b === b) || (bm.a === b && bm.b === a))
          );
          if (existing) {
            if (mountTarget && !existing.mountTarget) existing.mountTarget = mountTarget;
            if (breakGroup && !existing.breakGroup) existing.breakGroup = breakGroup;
          }
        }
        return;
      }
      beamSet.add(key);

      const na = this.nodes[a];
      const nb = this.nodes[b];
      const len = Math.hypot(nb.restX - na.restX, nb.restY - na.restY, nb.restZ - na.restZ);
      if (len < 0.05) return;

      const material = materialOverride ?? pickMaterial(role, mountTarget);
      const matProps = STRUCTURAL_MATERIALS[material];

      // XPBD compliance (lower = stiffer)
      const baseCompliance = 0.00018 / Math.max(zoneStiffness, 0.35);
      this.beams.push({
        a,
        b,
        role,
        beamType,
        material,
        mountTarget,
        breakGroup,
        initialLength: len,
        restLength: len,
        compliance: baseCompliance,
        yieldStrain: spec.yieldThreshold * yieldMult * matProps.yieldMult,
        breakStrain: spec.breakThreshold * breakMult * matProps.breakMult,
        supportThreshold,
        supportEngaged: false,
        everEngagedSupport: false,
        accordionFoldCount: 0,
        adiabaticHeat: 0,
        fatigueDamage: 0,
        broken: false,
        stress: 0,
        plasticStrain: 0,
        cumPlasticStrain: 0,
        signedPlasticStrain: 0,
        dynamicYieldFactor: 1.0,
        stage: 0,
        buckled: false,
        bottomedOut: false,
        neckingFactor: 0,
        peakCompressionStrain: 0,
        peakTensileStrain: 0,
      });
    };

    // 3-Tier Staged Automotive BIW Stiffness & Yield Profile calibrated per archetype in vehicleFactory.ts:
    // Tier 1 (station 6): Sacrificial front crash boxes (softest, early ductile folding)
    // Tier 2 (station 5): Front longitudinal frame rails & shotgun rails (progressive absorption)
    // Tier 3 (stations 2..4): UHSS boron-steel firewall & cabin safety cell (strictly stiffer survival cell)
    const tiers = this.beamTiers;
    const stationProfile = (
      s: number
    ): { k: number; role: BeamRole; yieldM: number; breakM: number } => {
      if (s === 6) {
        return {
          k: tiers.crashBox.stiffness,
          role: 'crash_box',
          yieldM: tiers.crashBox.yieldMult,
          breakM: tiers.crashBox.breakMult,
        };
      }
      if (s === 5) {
        return {
          k: tiers.frontRail.stiffness,
          role: 'front_rail',
          yieldM: tiers.frontRail.yieldMult,
          breakM: tiers.frontRail.breakMult,
        };
      }
      if (s === 4) {
        return {
          k: tiers.firewall.stiffness,
          role: 'firewall',
          yieldM: tiers.firewall.yieldMult,
          breakM: tiers.firewall.breakMult,
        };
      }
      if (s === 0) {
        return {
          k: tiers.rearCrashBox.stiffness,
          role: 'rear_rail',
          yieldM: tiers.rearCrashBox.yieldMult,
          breakM: tiers.rearCrashBox.breakMult,
        };
      }
      if (s === 1) {
        return {
          k: tiers.rearRail.stiffness,
          role: 'rear_rail',
          yieldM: tiers.rearRail.yieldMult,
          breakM: tiers.rearRail.breakMult,
        };
      }
      return {
        k: tiers.safetyCell.stiffness,
        role: 'safety_cell',
        yieldM: tiers.safetyCell.yieldMult,
        breakM: tiers.safetyCell.breakMult,
      };
    };

    // Connect lattice: lateral crossmembers, vertical pillars, staged longitudinal rails, and shear trusses
    for (let s = 0; s < zStations.length; s++) {
      const prof = stationProfile(s);
      const k = prof.k;
      const layers = gridIdx[s].length;

      for (let l = 0; l < layers; l++) {
        // Front bumper reinforcement beam (s === 6) & firewall crossmember (s === 4) have high lateral tie-in stiffness
        const crossBoost =
          s === 6 ? tiers.bumperCrossbeamMult : s === 4 ? tiers.firewallCrossbeamMult : 1.0;
        const crossRole: BeamRole =
          s === 4 ? 'firewall' : s >= 5 || s <= 1 ? 'crossmember' : 'safety_cell';
        addBeam(gridIdx[s][l][0], gridIdx[s][l][1], k * crossBoost, crossRole, prof.yieldM, prof.breakM);
        addBeam(gridIdx[s][l][1], gridIdx[s][l][2], k * crossBoost, crossRole, prof.yieldM, prof.breakM);
        addBeam(gridIdx[s][l][0], gridIdx[s][l][2], k * 0.82 * crossBoost, crossRole, prof.yieldM, prof.breakM);

        // Vertical pillars & cross-bracing within station
        if (l + 1 < layers) {
          for (let c = 0; c < 3; c++) {
            addBeam(
              gridIdx[s][l][c],
              gridIdx[s][l + 1][c],
              k * (l === 1 ? 0.88 : 1.12),
              prof.role,
              prof.yieldM,
              prof.breakM
            );
          }
          // Lateral shear diagonals
          addBeam(gridIdx[s][l][0], gridIdx[s][l + 1][1], k * 0.72, prof.role, prof.yieldM, prof.breakM);
          addBeam(gridIdx[s][l][1], gridIdx[s][l + 1][0], k * 0.72, prof.role, prof.yieldM, prof.breakM);
          addBeam(gridIdx[s][l][1], gridIdx[s][l + 1][2], k * 0.72, prof.role, prof.yieldM, prof.breakM);
          addBeam(gridIdx[s][l][2], gridIdx[s][l + 1][1], k * 0.72, prof.role, prof.yieldM, prof.breakM);
        }
      }

      // Longitudinal rails and diagonal shear braces to next station
      if (s + 1 < zStations.length) {
        const nextProf = stationProfile(s + 1);
        const nextLayers = gridIdx[s + 1].length;
        const sharedLayers = Math.min(layers, nextLayers);
        const isCrashBoxSpan = s === 5; // 5 <-> 6: sacrificial front crash boxes
        const isFrontRailSpan = s === 4; // 4 <-> 5: engine-bay longitudinal rails into firewall
        const isRearCrashSpan = s === 0; // 0 <-> 1: rear crash boxes
        const isRearRailSpan = s === 1; // 1 <-> 2: rear rails into C-pillar bulkhead

        const spanRole: BeamRole = isCrashBoxSpan
          ? 'crash_box'
          : isFrontRailSpan
          ? 'front_rail'
          : isRearCrashSpan || isRearRailSpan
          ? 'rear_rail'
          : 'safety_cell';

        // Staged rail stiffness driven directly by vehicleFactory.ts beamStiffnessTiers
        const kLong = isCrashBoxSpan
          ? tiers.crashBox.stiffness * 1.03
          : isFrontRailSpan
          ? tiers.frontRail.stiffness * 1.04
          : isRearCrashSpan
          ? tiers.rearCrashBox.stiffness * 1.02
          : isRearRailSpan
          ? tiers.rearRail.stiffness * 1.04
          : Math.max((k + nextProf.k) * 0.52, tiers.safetyCell.stiffness);

        const yLong = isCrashBoxSpan
          ? tiers.crashBox.yieldMult
          : isFrontRailSpan
          ? tiers.frontRail.yieldMult
          : isRearCrashSpan
          ? tiers.rearCrashBox.yieldMult
          : isRearRailSpan
          ? tiers.rearRail.yieldMult
          : tiers.safetyCell.yieldMult;
        const bLong = isCrashBoxSpan
          ? tiers.crashBox.breakMult
          : isFrontRailSpan
          ? tiers.frontRail.breakMult
          : isRearCrashSpan
          ? tiers.rearCrashBox.breakMult
          : isRearRailSpan
          ? tiers.rearRail.breakMult
          : tiers.safetyCell.breakMult;

        for (let l = 0; l < sharedLayers; l++) {
          for (let c = 0; c < 3; c++) {
            // Outer lower frame rails (c = 0, 2, l = 0) are primary longitudinal energy absorbers
            const railBoost = l === 0 && (c === 0 || c === 2) ? 1.15 : 1.0;
            addBeam(gridIdx[s][l][c], gridIdx[s + 1][l][c], kLong * railBoost, spanRole, yLong, bLong);
          }
          // Floor/beltline X-bracing (distributes offset frontal loads smoothly across both rails into firewall)
          const diagBoost = isFrontRailSpan || isCrashBoxSpan ? 0.82 : 0.75;
          addBeam(gridIdx[s][l][0], gridIdx[s + 1][l][1], kLong * diagBoost, spanRole, yLong, bLong);
          addBeam(gridIdx[s][l][1], gridIdx[s + 1][l][0], kLong * diagBoost, spanRole, yLong, bLong);
          addBeam(gridIdx[s][l][1], gridIdx[s + 1][l][2], kLong * diagBoost, spanRole, yLong, bLong);
          addBeam(gridIdx[s][l][2], gridIdx[s + 1][l][1], kLong * diagBoost, spanRole, yLong, bLong);

          // Side-panel vertical shear diagonals
          if (l + 1 < sharedLayers) {
            for (const c of [0, 1, 2]) {
              addBeam(gridIdx[s][l][c], gridIdx[s + 1][l + 1][c], kLong * 0.82, spanRole, yLong, bLong);
              addBeam(gridIdx[s][l + 1][c], gridIdx[s + 1][l][c], kLong * 0.82, spanRole, yLong, bLong);
            }
          }
        }

        // Connect A-pillar / C-pillar slanted windshield & rear window struts
        if (layers === 3 && nextLayers === 2) {
          for (let c = 0; c < 3; c++) {
            addBeam(
              gridIdx[s][2][c],
              gridIdx[s + 1][1][c],
              tiers.firewall.stiffness * 0.72,
              'firewall',
              tiers.firewall.yieldMult * 0.78,
              tiers.firewall.breakMult * 0.84
            );
          }
        } else if (layers === 2 && nextLayers === 3) {
          for (let c = 0; c < 3; c++) {
            addBeam(
              gridIdx[s][1][c],
              gridIdx[s + 1][2][c],
              tiers.safetyCell.stiffness * 0.72,
              'safety_cell',
              tiers.safetyCell.yieldMult * 0.78,
              tiers.safetyCell.breakMult * 0.84
            );
          }
        }

        // 3D Box-Section Torsional Bracing (controls realistic chassis twist & bending under asymmetric impacts)
        if (sharedLayers >= 2) {
          const torsionBoost =
            spec.id === 'sports' ? 0.92 : spec.id === 'bus' ? 0.88 : spec.id === 'classic' ? 0.56 : 0.72;
          addBeam(
            gridIdx[s][0][0],
            gridIdx[s + 1][1][2],
            kLong * torsionBoost,
            'torsion_brace',
            yLong * 1.05,
            bLong * 1.05
          );
          addBeam(
            gridIdx[s][0][2],
            gridIdx[s + 1][1][0],
            kLong * torsionBoost,
            'torsion_brace',
            yLong * 1.05,
            bLong * 1.05
          );
        }
      }
    }

    // Vehicle-specific structural reinforcements & BeamNG breakGroup mount/latch links
    // 1. Side-impact door reinforcement intrusion beams & latch breakGroups (stations 2..4 on left c=2 & right c=0)
    const doorBeamK =
      tiers.safetyCell.stiffness * (spec.id === 'classic' ? 0.62 : spec.id === 'sports' ? 1.15 : 0.95);
    for (const [col, hingeFront, hingeRear, latchFront, latchRear] of [
      [2, 'doorFLHinge', 'doorRLHinge', 'doorFL_latch', 'doorRL_latch'],
      [0, 'doorFRHinge', 'doorRRHinge', 'doorFR_latch', 'doorRR_latch'],
    ] as [number, MountTarget, MountTarget, BreakGroupId, BreakGroupId][]) {
      // Front door diagonal intrusion bar & latch/hinge link (stations 3 <-> 4)
      addBeam(gridIdx[3][0][col], gridIdx[4][1][col], doorBeamK, 'door_beam', 1.1, 1.15, hingeFront, undefined, latchFront);
      addBeam(gridIdx[3][1][col], gridIdx[4][0][col], doorBeamK, 'door_beam', 1.1, 1.15, hingeFront, undefined, latchFront);
      // Rear door diagonal intrusion bar & latch/hinge link (stations 2 <-> 3)
      addBeam(gridIdx[2][0][col], gridIdx[3][1][col], doorBeamK * 0.95, 'door_beam', 1.05, 1.12, hingeRear, undefined, latchRear);
      addBeam(gridIdx[2][1][col], gridIdx[3][0][col], doorBeamK * 0.95, 'door_beam', 1.05, 1.12, hingeRear, undefined, latchRear);
    }

    // 2. Breakable Suspension Strut-Tower, Control-Arm, Tie-Rod & Wheel Hub Mounts
    addBeam(gridIdx[5][0][2], gridIdx[5][1][2], tiers.frontRail.stiffness * 1.08, 'mount_link', 0.86, 0.84, 'suspensionFL', undefined, 'wheelhub_FL');
    addBeam(gridIdx[5][0][0], gridIdx[5][1][0], tiers.frontRail.stiffness * 1.08, 'mount_link', 0.86, 0.84, 'suspensionFR', undefined, 'wheelhub_FR');
    addBeam(gridIdx[1][0][2], gridIdx[1][1][2], tiers.rearRail.stiffness * 1.08, 'mount_link', 0.88, 0.86, 'suspensionRL', undefined, 'wheelhub_RL');
    addBeam(gridIdx[1][0][0], gridIdx[1][1][0], tiers.rearRail.stiffness * 1.08, 'mount_link', 0.88, 0.86, 'suspensionRR', undefined, 'wheelhub_RR');

    // Steering tie-rod & front/rear halfshaft links (connect steering rack / diff center to wheel uprights)
    addBeam(gridIdx[5][0][1], gridIdx[5][0][2], tiers.frontRail.stiffness * 0.92, 'mount_link', 0.72, 0.78, undefined, 'CastIron_Alloy', 'tierod_FL');
    addBeam(gridIdx[5][0][1], gridIdx[5][0][0], tiers.frontRail.stiffness * 0.92, 'mount_link', 0.72, 0.78, undefined, 'CastIron_Alloy', 'tierod_FR');
    addBeam(gridIdx[1][0][1], gridIdx[1][0][2], tiers.rearRail.stiffness * 0.96, 'mount_link', 0.78, 0.84, undefined, 'CastIron_Alloy', 'halfshaft_RL');
    addBeam(gridIdx[1][0][1], gridIdx[1][0][0], tiers.rearRail.stiffness * 0.96, 'mount_link', 0.78, 0.84, undefined, 'CastIron_Alloy', 'halfshaft_RR');

    // 3. Engine cradle, Oil pan guard, Driveshaft tunnel, Radiator core support, Hood/Trunk latches & hinges
    addBeam(gridIdx[5][0][1], gridIdx[4][0][1], tiers.frontRail.stiffness * 1.25, 'mount_link', 0.92, 0.82, 'engine', undefined, 'engine_mounts');
    addBeam(gridIdx[6][0][1], gridIdx[5][0][1], tiers.crashBox.stiffness * 0.92, 'mount_link', 0.68, 0.76, undefined, 'Aluminum_6061', 'oilpan_guard');
    addBeam(gridIdx[3][0][1], gridIdx[2][0][1], tiers.safetyCell.stiffness * 1.12, 'mount_link', 0.95, 0.92, undefined, 'CastIron_Alloy', 'driveshaft_group');
    addBeam(gridIdx[6][1][1], gridIdx[5][1][1], tiers.crashBox.stiffness * 0.95, 'mount_link', 0.72, 0.78, 'radiator', undefined, 'radiator_mounts');
    // Hood latch (station 6 <-> 5 upper center, breaks early on front hits) vs Cowl hinges (station 4 <-> 5 outer, stronger!)
    addBeam(gridIdx[6][1][2], gridIdx[5][1][1], tiers.crashBox.stiffness * 0.74, 'mount_link', 0.64, 0.68, undefined, 'MildSteel', 'hood_latch');
    addBeam(gridIdx[6][1][0], gridIdx[5][1][1], tiers.crashBox.stiffness * 0.74, 'mount_link', 0.64, 0.68, undefined, 'MildSteel', 'hood_latch');
    addBeam(gridIdx[4][1][2], gridIdx[5][1][2], tiers.frontRail.stiffness * 0.9, 'mount_link', 0.84, 0.92, 'hoodHinge', undefined, 'hood_hinges');
    addBeam(gridIdx[4][1][0], gridIdx[5][1][0], tiers.frontRail.stiffness * 0.9, 'mount_link', 0.84, 0.92, 'hoodHinge', undefined, 'hood_hinges');
    // Trunk latch (station 0 <-> 1 center) & hinges (station 2 <-> 1 outer)
    addBeam(gridIdx[0][1][1], gridIdx[1][1][1], tiers.rearCrashBox.stiffness * 0.78, 'mount_link', 0.68, 0.72, undefined, 'MildSteel', 'trunk_latch');
    addBeam(gridIdx[2][1][2], gridIdx[1][1][2], tiers.rearRail.stiffness * 0.9, 'mount_link', 0.84, 0.92, 'trunkHinge', undefined, 'trunk_hinges');
    addBeam(gridIdx[2][1][0], gridIdx[1][1][0], tiers.rearRail.stiffness * 0.9, 'mount_link', 0.84, 0.92, 'trunkHinge', undefined, 'trunk_hinges');
    // Bumper mount & exhaust breakGroups
    addBeam(gridIdx[6][0][0], gridIdx[5][0][0], tiers.crashBox.stiffness * 0.85, 'crash_box', 0.7, 0.82, undefined, undefined, 'frontbumper_mounts');
    addBeam(gridIdx[6][0][2], gridIdx[5][0][2], tiers.crashBox.stiffness * 0.85, 'crash_box', 0.7, 0.82, undefined, undefined, 'frontbumper_mounts');
    addBeam(gridIdx[0][0][0], gridIdx[1][0][0], tiers.rearCrashBox.stiffness * 0.85, 'rear_rail', 0.72, 0.84, undefined, undefined, 'rearbumper_mounts');
    addBeam(gridIdx[0][0][2], gridIdx[1][0][2], tiers.rearCrashBox.stiffness * 0.85, 'rear_rail', 0.72, 0.84, undefined, undefined, 'rearbumper_mounts');
    addBeam(gridIdx[0][0][1], gridIdx[1][0][1], tiers.rearCrashBox.stiffness * 0.75, 'mount_link', 0.65, 0.76, undefined, 'MildSteel', 'exhaust_mounts');

    // 4. Archetype-specific chassis extras:
    // Body-on-frame pickup/truck: continuous lower ladder rails bypassing cab floor
    if (d.isPickupBed || d.isCargoBox) {
      for (const col of [0, 2]) {
        addBeam(gridIdx[1][0][col], gridIdx[3][0][col], tiers.rearRail.stiffness * 1.35, 'rear_rail', 1.15, 1.25);
        addBeam(gridIdx[3][0][col], gridIdx[5][0][col], tiers.frontRail.stiffness * 1.35, 'front_rail', 1.15, 1.25);
      }
    }
    // Sports car: front shock-tower strut cross-brace
    if (spec.id === 'sports') {
      addBeam(
        gridIdx[5][1][0],
        gridIdx[5][1][2],
        tiers.frontRail.stiffness * 1.45,
        'crossmember',
        1.1,
        1.1,
        undefined,
        'Aluminum_6061'
      );
    }
    // Bus: longitudinal roof hoop ring braces
    if (d.isBusBody) {
      for (let s = 1; s <= 4; s++) {
        if (gridIdx[s].length === 3 && gridIdx[s + 1].length === 3) {
          addBeam(gridIdx[s][2][0], gridIdx[s + 1][2][2], tiers.safetyCell.stiffness * 0.9, 'torsion_brace', 1.1, 1.2);
          addBeam(gridIdx[s][2][2], gridIdx[s + 1][2][0], tiers.safetyCell.stiffness * 0.9, 'torsion_brace', 1.1, 1.2);
        }
      }
    }
    // 4b. BeamNG Compression-Only SUPPORT Load-Transfer Stops
    //     (Zero stiffness in tension; engage only when engine-bay / bumper / strut clearance closes
    //      to transfer severe crash momentum cleanly into the engine block & UHSS firewall bulkhead)
    addBeam(
      gridIdx[6][0][1],
      gridIdx[5][0][1],
      tiers.frontRail.stiffness * 1.65,
      'crossmember',
      1.2,
      1.4,
      undefined,
      'CastIron_Alloy',
      undefined,
      'support_stop',
      0.82
    );
    addBeam(
      gridIdx[6][0][0],
      gridIdx[5][0][0],
      tiers.frontRail.stiffness * 1.45,
      'front_rail',
      1.2,
      1.4,
      undefined,
      'DP600_HSLA',
      undefined,
      'support_stop',
      0.78
    );
    addBeam(
      gridIdx[6][0][2],
      gridIdx[5][0][2],
      tiers.frontRail.stiffness * 1.45,
      'front_rail',
      1.2,
      1.4,
      undefined,
      'DP600_HSLA',
      undefined,
      'support_stop',
      0.78
    );
    addBeam(
      gridIdx[5][0][1],
      gridIdx[4][0][1],
      tiers.firewall.stiffness * 1.65,
      'firewall',
      1.5,
      1.6,
      undefined,
      'UHSS_Boron',
      undefined,
      'support_stop',
      0.84
    );
    for (const col of [0, 2]) {
      addBeam(
        gridIdx[5][0][col],
        gridIdx[4][0][col],
        tiers.firewall.stiffness * 1.38,
        'firewall',
        1.4,
        1.5,
        undefined,
        'UHSS_Boron',
        undefined,
        'support_stop',
        0.82
      );
      addBeam(
        gridIdx[5][1][col],
        gridIdx[4][1][col],
        tiers.firewall.stiffness * 1.3,
        'firewall',
        1.4,
        1.5,
        undefined,
        'UHSS_Boron',
        undefined,
        'support_stop',
        0.82
      );
    }
    addBeam(
      gridIdx[0][0][1],
      gridIdx[1][0][1],
      tiers.rearRail.stiffness * 1.45,
      'rear_rail',
      1.2,
      1.4,
      undefined,
      'DP600_HSLA',
      undefined,
      'support_stop',
      0.78
    );

    // 5. Build 3-Node Localized Crossmember, Frame-Rail & Pillar Buckling Hinges
    //    (Coupled P-M axial-moment yield surface + Kecman softening + Euler snap-through + load-shedding graph)
    const findBeamIndex = (u: number, v: number): number => {
      for (let bi = 0; bi < this.beams.length; bi++) {
        const bm = this.beams[bi];
        if (bm.beamType === 'support_stop') continue;
        if ((bm.a === u && bm.b === v) || (bm.a === v && bm.b === u)) return bi;
      }
      return -1;
    };

    const addCrossmemberHinge = (
      left: number,
      center: number,
      right: number,
      kind: CrossmemberKind,
      label: string,
      stiffness: number,
      bendYieldM: number,
      buckleThresholdM: number,
      eulerCompressionRatio: number,
      buckleDirX: number,
      buckleDirY: number,
      buckleDirZ: number,
      material: StructuralMaterialId
    ) => {
      if (left === undefined || center === undefined || right === undefined) return;
      const nL = this.nodes[left];
      const nC = this.nodes[center];
      const nR = this.nodes[right];
      if (!nL || !nC || !nR) return;
      const restSpan = Math.hypot(nR.restX - nL.restX, nR.restY - nL.restY, nR.restZ - nL.restZ);
      if (restSpan < 0.12) return;
      const dirLen = Math.max(1e-5, Math.hypot(buckleDirX, buckleDirY, buckleDirZ));
      const bdx = buckleDirX / dirLen;
      const bdy = buckleDirY / dirLen;
      const bdz = buckleDirZ / dirLen;
      const matProps = STRUCTURAL_MATERIALS[material];

      // Measure initial rest bend angle (deviation from straight 180 deg)
      const u1x = nC.restX - nL.restX;
      const u1y = nC.restY - nL.restY;
      const u1z = nC.restZ - nL.restZ;
      const u2x = nR.restX - nC.restX;
      const u2y = nR.restY - nC.restY;
      const u2z = nR.restZ - nC.restZ;
      const l1 = Math.max(1e-5, Math.hypot(u1x, u1y, u1z));
      const l2 = Math.max(1e-5, Math.hypot(u2x, u2y, u2z));
      const restCos = THREE.MathUtils.clamp((u1x * u2x + u1y * u2y + u1z * u2z) / (l1 * l2), -1, 1);
      const restBendAngleDeg = THREE.MathUtils.radToDeg(Math.acos(restCos));

      this.crossmembers.push({
        left,
        center,
        right,
        beamA: findBeamIndex(left, center),
        beamB: findBeamIndex(center, right),
        coupledHinges: [],
        kind,
        label,
        material,
        restMidX: nC.restX - (nL.restX + nR.restX) * 0.5,
        restMidY: nC.restY - (nL.restY + nR.restY) * 0.5,
        restMidZ: nC.restZ - (nL.restZ + nR.restZ) * 0.5,
        restSpan,
        restBendAngleDeg,
        plasticBendX: 0,
        plasticBendY: 0,
        plasticBendZ: 0,
        buckleDirX: bdx,
        buckleDirY: bdy,
        buckleDirZ: bdz,
        eccentricDirX: bdx,
        eccentricDirY: bdy,
        eccentricDirZ: bdz,
        bendCompliance: 0.00145 / Math.max(stiffness, 0.35),
        bendYieldM: bendYieldM * matProps.yieldMult,
        buckleThresholdM,
        eulerCompressionRatio,
        postBuckleSoftening: matProps.postBuckleComplianceMult,
        bendAngleDeg: 0,
        plasticAngleDeg: 0,
        axialLoadRatio: 0,
        interactionValue: 0,
        hingeFatigue: 0,
        kecmanResistance: 1.0,
        cascaded: false,
        buckleRatio: 0,
        buckled: false,
      });
    };

    // Lateral crossmembers across all 7 longitudinal stations
    for (let s = 0; s < zStations.length; s++) {
      const layers = gridIdx[s].length;
      const prof = stationProfile(s);
      for (let l = 0; l < layers; l++) {
        const nL = gridIdx[s][l][0];
        const nC = gridIdx[s][l][1];
        const nR = gridIdx[s][l][2];
        if (s === 6 && l === 0) {
          addCrossmemberHinge(
            nL,
            nC,
            nR,
            'front_bumper',
            'Front Bumper Crossmember',
            tiers.crashBox.stiffness * tiers.bumperCrossbeamMult,
            0.052,
            0.145,
            0.115,
            0,
            0.22,
            -0.97,
            pickMaterial('crossmember')
          );
        } else if (s === 6 && l === 1) {
          addCrossmemberHinge(
            nL,
            nC,
            nR,
            'core_support',
            'Radiator Core Support',
            tiers.crashBox.stiffness * 1.05,
            0.048,
            0.135,
            0.105,
            0,
            0.44,
            -0.9,
            spec.id === 'sports' ? 'Aluminum_6061' : 'MildSteel'
          );
        } else if (s === 5 && l === 0) {
          addCrossmemberHinge(
            nL,
            nC,
            nR,
            'strut_cross',
            'Front Subframe Crossmember',
            tiers.frontRail.stiffness * 1.25,
            0.058,
            0.165,
            0.125,
            0,
            -0.46,
            -0.88,
            pickMaterial('front_rail')
          );
        } else if (s === 5 && l === 1) {
          addCrossmemberHinge(
            nL,
            nC,
            nR,
            'strut_cross',
            'Strut Tower Crossmember',
            tiers.frontRail.stiffness * 1.08,
            0.055,
            0.16,
            0.12,
            0,
            0.64,
            -0.76,
            pickMaterial('crossmember')
          );
        } else if (s === 4 && l <= 1) {
          addCrossmemberHinge(
            nL,
            nC,
            nR,
            'firewall_cross',
            'Firewall Crossmember',
            tiers.firewall.stiffness * tiers.firewallCrossbeamMult,
            0.072,
            0.21,
            0.16,
            0,
            0.22,
            -0.97,
            'UHSS_Boron'
          );
        } else if (l === 2) {
          addCrossmemberHinge(
            nL,
            nC,
            nR,
            'roof_bow',
            `Roof Crossbow S${s}`,
            tiers.safetyCell.stiffness * 0.92,
            0.056,
            0.155,
            0.12,
            0,
            -0.96,
            0.12,
            'UHSS_Boron'
          );
        } else if (s === 0 || s === 1) {
          addCrossmemberHinge(
            nL,
            nC,
            nR,
            'rear_cross',
            s === 0 ? 'Rear Bumper Crossmember' : 'Rear Subframe Crossmember',
            prof.k * 1.15,
            0.054,
            0.15,
            0.12,
            0,
            0.34,
            0.94,
            pickMaterial('rear_rail')
          );
        } else {
          addCrossmemberHinge(
            nL,
            nC,
            nR,
            'floor_cross',
            `Cabin Floor Crossmember S${s}`,
            tiers.safetyCell.stiffness * 1.2,
            0.068,
            0.195,
            0.15,
            0,
            0.85,
            0.1,
            'UHSS_Boron'
          );
        }
      }
    }

    // Longitudinal rail 3-node buckling hinges (front rails 4-5-6, rear rails 0-1-2, side sills 2-3-4)
    for (const col of [0, 2]) {
      const sideSign = col === 2 ? 1 : -1; // +X left, -X right
      const sideLabel = col === 2 ? 'Left' : 'Right';
      // Lower & upper front rails (kink outward/downward on lower rail, upward/outward on upper shotgun rail)
      addCrossmemberHinge(
        gridIdx[4][0][col],
        gridIdx[5][0][col],
        gridIdx[6][0][col],
        'front_rail',
        `${sideLabel} Front Frame Rail`,
        tiers.frontRail.stiffness * 1.15,
        0.054,
        0.155,
        0.11,
        sideSign * 0.56,
        -0.48,
        -0.25,
        pickMaterial('front_rail')
      );
      addCrossmemberHinge(
        gridIdx[4][1][col],
        gridIdx[5][1][col],
        gridIdx[6][1][col],
        'front_rail',
        `${sideLabel} Upper Fender Rail`,
        tiers.frontRail.stiffness * 0.92,
        0.05,
        0.145,
        0.105,
        sideSign * 0.48,
        0.78,
        -0.22,
        pickMaterial('crash_box')
      );
      // Lower rear frame rail
      addCrossmemberHinge(
        gridIdx[0][0][col],
        gridIdx[1][0][col],
        gridIdx[2][0][col],
        'rear_rail',
        `${sideLabel} Rear Frame Rail`,
        tiers.rearRail.stiffness * 1.12,
        0.056,
        0.155,
        0.115,
        sideSign * 0.48,
        0.66,
        0.24,
        pickMaterial('rear_rail')
      );
      // Side rocker sill & door beltline (buckle inward under side pole / T-bone impacts)
      addCrossmemberHinge(
        gridIdx[2][0][col],
        gridIdx[3][0][col],
        gridIdx[4][0][col],
        'side_sill',
        `${sideLabel} Rocker Sill`,
        tiers.safetyCell.stiffness * 0.72,
        0.036,
        0.115,
        0.105,
        -sideSign * 0.94,
        0.24,
        0,
        'UHSS_Boron'
      );
      addCrossmemberHinge(
        gridIdx[2][1][col],
        gridIdx[3][1][col],
        gridIdx[4][1][col],
        'side_sill',
        `${sideLabel} Door Beltline`,
        tiers.safetyCell.stiffness * 0.62,
        0.032,
        0.105,
        0.095,
        -sideSign * 0.95,
        0.2,
        0,
        'UHSS_Boron'
      );
      // Vertical A/B/C-pillar plastic buckling hinges (floor -> beltline -> roof for side-pole & rollover kinking)
      for (const s of [2, 3, 4]) {
        if (gridIdx[s].length === 3) {
          const pillarName = s === 4 ? 'A-Pillar' : s === 3 ? 'B-Pillar' : 'C-Pillar';
          addCrossmemberHinge(
            gridIdx[s][0][col],
            gridIdx[s][1][col],
            gridIdx[s][2][col],
            'pillar_post',
            `${sideLabel} ${pillarName}`,
            tiers.safetyCell.stiffness * (s === 3 ? 0.78 : 0.88),
            s === 3 ? 0.036 : 0.044,
            s === 3 ? 0.118 : 0.135,
            0.11,
            -sideSign * 0.94,
            -0.28,
            0,
            'UHSS_Boron'
          );
        }
      }
    }

    // 5b. Precompute structural crossmember-to-rail hinge load-shedding adjacency graph
    for (let i = 0; i < this.crossmembers.length; i++) {
      const a = this.crossmembers[i];
      for (let j = i + 1; j < this.crossmembers.length; j++) {
        const b = this.crossmembers[j];
        const sharesJoint =
          a.left === b.left ||
          a.left === b.center ||
          a.left === b.right ||
          a.center === b.left ||
          a.center === b.right ||
          a.right === b.left ||
          a.right === b.center ||
          a.right === b.right;
        if (sharesJoint) {
          a.coupledHinges.push(j);
          b.coupledHinges.push(i);
        }
      }
    }

    // 6. Build O(degree) node-to-beam incidence adjacency lists for fast node tear limit evaluation
    //    (Excludes unilateral support_stop contact beams so slack stops do not skew broken-link ratios)
    this.nodeIncidentBeams = Array.from({ length: this.nodes.length }, () => []);
    for (let bi = 0; bi < this.beams.length; bi++) {
      const b = this.beams[bi];
      if (b.beamType === 'support_stop') continue;
      this.nodeIncidentBeams[b.a].push(bi);
      this.nodeIncidentBeams[b.b].push(bi);
      this.nodes[b.a].incidentBeamCount++;
      this.nodes[b.b].incidentBeamCount++;
    }
  }

  public resetPositions() {
    for (let i = 0; i < this.nodes.length; i++) {
      const nd = this.nodes[i];
      const o = i * 3;
      this.pos[o] = nd.restX;
      this.pos[o + 1] = nd.restY;
      this.pos[o + 2] = nd.restZ;
      this.prevPos[o] = nd.restX;
      this.prevPos[o + 1] = nd.restY;
      this.prevPos[o + 2] = nd.restZ;
      this.vel[o] = 0;
      this.vel[o + 1] = 0;
      this.vel[o + 2] = 0;
      this.nodeSpotWeldsRemaining[i] = nd.spotWeldsTotal;
    }
    for (const b of this.beams) {
      b.restLength = b.initialLength;
      b.broken = false;
      b.stress = 0;
      b.plasticStrain = 0;
      b.cumPlasticStrain = 0;
      b.signedPlasticStrain = 0;
      b.dynamicYieldFactor = 1.0;
      b.supportEngaged = false;
      b.everEngagedSupport = false;
      b.accordionFoldCount = 0;
      b.adiabaticHeat = 0;
      b.fatigueDamage = 0;
      b.stage = 0;
      b.buckled = false;
      b.bottomedOut = false;
      b.neckingFactor = 0;
      b.peakCompressionStrain = 0;
      b.peakTensileStrain = 0;
    }
    for (const h of this.crossmembers) {
      h.plasticBendX = 0;
      h.plasticBendY = 0;
      h.plasticBendZ = 0;
      h.eccentricDirX = h.buckleDirX;
      h.eccentricDirY = h.buckleDirY;
      h.eccentricDirZ = h.buckleDirZ;
      h.bendAngleDeg = 0;
      h.plasticAngleDeg = 0;
      h.axialLoadRatio = 0;
      h.interactionValue = 0;
      h.hingeFatigue = 0;
      h.kecmanResistance = 1.0;
      h.cascaded = false;
      h.buckleRatio = 0;
      h.buckled = false;
    }
    this.totalPlasticEnergyJ = 0;
    this.maxIntrusionM = 0;
    this.activeLoadMode = 'none';
    this.activeLoadTimer = 0;
    this.remainingPlasticBudgetJ = Number.POSITIVE_INFINITY;
    this.brokenMounts.clear();
    this.brokenBreakGroups.clear();
    this.pendingPlasticEnergyJ = 0;
    this.pendingBrokenBeams = 0;
    this.pendingBrokenMounts.length = 0;
    this.pendingBrokenBreakGroups.length = 0;
    this.pendingBuckledCrossmembers.length = 0;
    this.pendingTornNodes = 0;
    this.pendingTornZones.length = 0;
    this.pendingStressDelta = {};
    this.nodeDamage.fill(0);
    this.nodeBeamStrain.fill(0);
    this.nodeBuckleFactor.fill(0);
    this.nodeBuckleDir.fill(0);
    this.nodeTearDamage.fill(0);
    this.nodeTearProgress.fill(0);
    this.nodeSpotWeldIntegrity.fill(1);
    this.nodePullForce.fill(0);
    this.nodeTorn.fill(0);
    this.nodeTearDir.fill(0);
    this.nodeBrokenCount.fill(0);
    for (const entry of this.boundMeshes) {
      entry.detached = false;
      const attr = entry.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      (attr.array as Float32Array).set(entry.basePositions);
      attr.needsUpdate = true;
      (entry.damageAttr.array as Float32Array).fill(0);
      entry.damageAttr.needsUpdate = true;
      this.recomputeEntryNormals(entry);
    }
    for (const att of this.boundAttachments) {
      att.detached = false;
      att.object.position.copy(att.basePosition);
      att.object.rotation.copy(att.baseRotation);
    }
    this.dirtyVisuals = true;
    this.updateDebugVisuals();
  }

  /**
   * Shared zone-isolated node eligibility filter preventing front/rear crumple deformation
   * from bleeding across panel shutlines into doors, mirrors, or the opposite end of the vehicle.
   */
  private isNodeEligibleForComponent(componentId: ComponentId, nd: StructuralNode, vz: number): boolean {
    switch (componentId) {
      case 'frontBumper':
      case 'radiator':
      case 'headlights':
      case 'hood':
      case 'engine':
        return nd.station >= 4;
      case 'rearBumper':
      case 'trunk':
      case 'taillights':
      case 'exhaust':
        return nd.station <= 2;
      case 'doorFL':
      case 'doorRL':
        return (
          nd.station >= 2 &&
          nd.station <= 4 &&
          (nd.zone === 'left_side' || nd.zone === 'cabin_floor' || nd.zone === 'cabin_roof')
        );
      case 'doorFR':
      case 'doorRR':
        return (
          nd.station >= 2 &&
          nd.station <= 4 &&
          (nd.zone === 'right_side' || nd.zone === 'cabin_floor' || nd.zone === 'cabin_roof')
        );
      case 'mirrors':
      case 'sideWindows':
        return nd.station >= 2 && nd.station <= 4;
      case 'windshield':
        return nd.station === 4 || nd.zone === 'cabin_roof';
      default:
        // Shared chassis/fender/quarter meshes: respect firewall & rear bulkhead boundaries cleanly
        if (vz < this.firewallZ - 0.14 && nd.station >= 5) return false;
        if (vz > this.rearBulkheadZ + 0.14 && nd.station <= 1) return false;
        return true;
    }
  }

  /**
   * Bind a vehicle panel mesh to the structural node lattice using
   * precomputed 4-nearest-node Inverse-Distance Cage Skinning.
   */
  public bindMesh(
    mesh: THREE.Mesh,
    componentId: ComponentId,
    localOffset?: THREE.Vector3,
    hoodLengthRef?: number
  ) {
    const geom = mesh.geometry;
    const posAttr = geom.getAttribute('position') as THREE.BufferAttribute;
    if (!posAttr) return;

    const vCount = posAttr.count;
    const basePositions = new Float32Array(posAttr.array as Float32Array);
    const normAttr = geom.getAttribute('normal') as THREE.BufferAttribute | undefined;
    const baseNormals = normAttr
      ? new Float32Array(normAttr.array as Float32Array)
      : new Float32Array(vCount * 3);
    const creasePhase = new Float32Array(vCount);
    const hoodFoldFactor = new Float32Array(vCount);
    const nodeIndices = new Uint16Array(vCount * 4);
    const nodeWeights = new Float32Array(vCount * 4);

    // Attach per-vertex aDamage attribute (0 = factory paint, 1 = bare crumpled steel)
    let damageAttr = geom.getAttribute('aDamage') as THREE.BufferAttribute | undefined;
    if (!damageAttr || damageAttr.count !== vCount) {
      damageAttr = new THREE.BufferAttribute(new Float32Array(vCount), 1);
      geom.setAttribute('aDamage', damageAttr);
    }

    const ox = localOffset ? localOffset.x : mesh.position.x;
    const oy = localOffset ? localOffset.y : mesh.position.y;
    const oz = localOffset ? localOffset.z : mesh.position.z;

    // Precompute hood longitudinal span for realistic central V-fold buckling
    let minZ = 1e9;
    let maxZ = -1e9;
    if (componentId === 'hood') {
      if (hoodLengthRef && hoodLengthRef > 0.1) {
        minZ = 0;
        maxZ = hoodLengthRef;
      } else {
        for (let v = 0; v < vCount; v++) {
          const bz = basePositions[v * 3 + 2];
          if (bz < minZ) minZ = bz;
          if (bz > maxZ) maxZ = bz;
        }
      }
    }
    const zSpan = Math.max(0.15, maxZ - minZ);

    const topIdx = [0, 0, 0, 0];
    const topDist = [1e9, 1e9, 1e9, 1e9];

    for (let v = 0; v < vCount; v++) {
      const vx = basePositions[v * 3] + ox;
      const vy = basePositions[v * 3 + 1] + oy;
      const vz = basePositions[v * 3 + 2] + oz;

      // Deterministic spatial phase for sharp stamped sheet-metal accordion folds
      creasePhase[v] = vz * 14.5 + vx * 9.2 + vy * 7.8;
      if (componentId === 'hood') {
        const tHood = THREE.MathUtils.clamp((basePositions[v * 3 + 2] - minZ) / zSpan, 0, 1);
        // Peak V-tent buckle occurs around 42-55% along the hood length
        hoodFoldFactor[v] = Math.sin(tHood * Math.PI) * (1 - Math.abs(tHood - 0.48) * 0.45);
      } else {
        hoodFoldFactor[v] = 0;
      }

      const pickNearest = (strictFilter: boolean) => {
        topDist[0] = topDist[1] = topDist[2] = topDist[3] = 1e9;
        topIdx[0] = topIdx[1] = topIdx[2] = topIdx[3] = 0;
        let found = 0;
        for (let n = 0; n < this.nodes.length; n++) {
          const nd = this.nodes[n];
          if (strictFilter && !this.isNodeEligibleForComponent(componentId, nd, vz)) continue;
          const dx = vx - nd.restX;
          const dy = vy - nd.restY;
          const dz = vz - nd.restZ;
          const dSq = dx * dx + dy * dy + dz * dz;
          found++;

          if (dSq < topDist[3]) {
            let k = 3;
            while (k > 0 && dSq < topDist[k - 1]) {
              topDist[k] = topDist[k - 1];
              topIdx[k] = topIdx[k - 1];
              k--;
            }
            topDist[k] = dSq;
            topIdx[k] = n;
          }
        }
        return found;
      };

      if (pickNearest(true) < 4) {
        pickNearest(false);
      }

      // Inverse distance squared weighting with soft floor for smooth panel bending
      let wSum = 0;
      const wArr = [0, 0, 0, 0];
      for (let k = 0; k < 4; k++) {
        const w = 1.0 / (topDist[k] + 0.036);
        wArr[k] = w;
        wSum += w;
      }
      const base4 = v * 4;
      for (let k = 0; k < 4; k++) {
        nodeIndices[base4 + k] = topIdx[k];
        nodeWeights[base4 + k] = wArr[k] / wSum;
      }
    }

    // Build spatial weld groups for coincident seam vertices (e.g. BoxGeometry split edges)
    // so deformation creases NEVER rip edges apart and normals remain 100% continuous across bevels.
    const weldGroupId = new Uint16Array(vCount);
    const keyToGroup = new Map<string, number>();
    let weldGroupCount = 0;
    for (let v = 0; v < vCount; v++) {
      const v3 = v * 3;
      const qx = Math.round(basePositions[v3] * 2500);
      const qy = Math.round(basePositions[v3 + 1] * 2500);
      const qz = Math.round(basePositions[v3 + 2] * 2500);
      const key = `${qx}_${qy}_${qz}`;
      let gid = keyToGroup.get(key);
      if (gid === undefined) {
        gid = weldGroupCount++;
        keyToGroup.set(key, gid);
      }
      weldGroupId[v] = gid;
    }

    const weldNormScratch = new Float32Array(weldGroupCount * 3);
    // Unify baseNormals across every welded seam group so crease/buckle offsets move shared edge vertices identically
    for (let v = 0; v < vCount; v++) {
      const g3 = weldGroupId[v] * 3;
      const v3 = v * 3;
      weldNormScratch[g3] += baseNormals[v3];
      weldNormScratch[g3 + 1] += baseNormals[v3 + 1];
      weldNormScratch[g3 + 2] += baseNormals[v3 + 2];
    }
    for (let g = 0; g < weldGroupCount; g++) {
      const g3 = g * 3;
      const len = Math.hypot(
        weldNormScratch[g3],
        weldNormScratch[g3 + 1],
        weldNormScratch[g3 + 2]
      );
      if (len > 1e-6) {
        weldNormScratch[g3] /= len;
        weldNormScratch[g3 + 1] /= len;
        weldNormScratch[g3 + 2] /= len;
      } else {
        weldNormScratch[g3] = 0;
        weldNormScratch[g3 + 1] = 1;
        weldNormScratch[g3 + 2] = 0;
      }
    }
    for (let v = 0; v < vCount; v++) {
      const g3 = weldGroupId[v] * 3;
      const v3 = v * 3;
      baseNormals[v3] = weldNormScratch[g3];
      baseNormals[v3 + 1] = weldNormScratch[g3 + 1];
      baseNormals[v3 + 2] = weldNormScratch[g3 + 2];
    }

    const entry: BoundMeshEntry = {
      mesh,
      componentId,
      basePositions,
      baseNormals,
      creasePhase,
      hoodFoldFactor,
      damageAttr,
      nodeIndices,
      nodeWeights,
      weldGroupId,
      weldGroupCount,
      weldNormScratch,
      vertexCount: vCount,
      detached: false,
    };
    this.boundMeshes.push(entry);
    this.recomputeEntryNormals(entry);
  }

  /**
   * Area-weighted welded vertex normal computation (zero per-frame GC).
   * Accumulates triangle cross-products into shared seam groups so beveled panel edges
   * and crumpled sheet metal never exhibit hard normal discontinuities or NaN shading artifacts.
   */
  private recomputeEntryNormals(entry: BoundMeshEntry) {
    const geom = entry.mesh.geometry;
    const posAttr = geom.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!posAttr) return;
    let normAttr = geom.getAttribute('normal') as THREE.BufferAttribute | undefined;
    if (!normAttr || normAttr.count !== entry.vertexCount) {
      normAttr = new THREE.BufferAttribute(new Float32Array(entry.vertexCount * 3), 3);
      geom.setAttribute('normal', normAttr);
    }

    const pos = posAttr.array as Float32Array;
    const norm = normAttr.array as Float32Array;
    const wId = entry.weldGroupId;
    const acc = entry.weldNormScratch;
    acc.fill(0);

    const index = geom.getIndex();
    if (index) {
      const idxArr = index.array;
      const triCount = idxArr.length;
      for (let i = 0; i < triCount; i += 3) {
        const ia = idxArr[i];
        const ib = idxArr[i + 1];
        const ic = idxArr[i + 2];
        const a3 = ia * 3;
        const b3 = ib * 3;
        const c3 = ic * 3;

        const abx = pos[b3] - pos[a3];
        const aby = pos[b3 + 1] - pos[a3 + 1];
        const abz = pos[b3 + 2] - pos[a3 + 2];
        const acx = pos[c3] - pos[a3];
        const acy = pos[c3 + 1] - pos[a3 + 1];
        const acz = pos[c3 + 2] - pos[a3 + 2];

        const cx = aby * acz - abz * acy;
        const cy = abz * acx - abx * acz;
        const cz = abx * acy - aby * acx;
        if (cx * cx + cy * cy + cz * cz < 1e-18) continue;

        const ga = wId[ia] * 3;
        const gb = wId[ib] * 3;
        const gc = wId[ic] * 3;
        acc[ga] += cx;
        acc[ga + 1] += cy;
        acc[ga + 2] += cz;
        acc[gb] += cx;
        acc[gb + 1] += cy;
        acc[gb + 2] += cz;
        acc[gc] += cx;
        acc[gc + 1] += cy;
        acc[gc + 2] += cz;
      }
    } else {
      const vCount = entry.vertexCount;
      for (let i = 0; i + 2 < vCount; i += 3) {
        const a3 = i * 3;
        const b3 = (i + 1) * 3;
        const c3 = (i + 2) * 3;
        const abx = pos[b3] - pos[a3];
        const aby = pos[b3 + 1] - pos[a3 + 1];
        const abz = pos[b3 + 2] - pos[a3 + 2];
        const acx = pos[c3] - pos[a3];
        const acy = pos[c3 + 1] - pos[a3 + 1];
        const acz = pos[c3 + 2] - pos[a3 + 2];
        const cx = aby * acz - abz * acy;
        const cy = abz * acx - abx * acz;
        const cz = abx * acy - aby * acx;
        if (cx * cx + cy * cy + cz * cz < 1e-18) continue;

        const ga = wId[i] * 3;
        const gb = wId[i + 1] * 3;
        const gc = wId[i + 2] * 3;
        acc[ga] += cx;
        acc[ga + 1] += cy;
        acc[ga + 2] += cz;
        acc[gb] += cx;
        acc[gb + 1] += cy;
        acc[gb + 2] += cz;
        acc[gc] += cx;
        acc[gc + 1] += cy;
        acc[gc + 2] += cz;
      }
    }

    const gCount = entry.weldGroupCount;
    for (let g = 0; g < gCount; g++) {
      const g3 = g * 3;
      const len = Math.hypot(acc[g3], acc[g3 + 1], acc[g3 + 2]);
      if (len > 1e-8) {
        const inv = 1 / len;
        acc[g3] *= inv;
        acc[g3 + 1] *= inv;
        acc[g3 + 2] *= inv;
      }
    }

    const baseN = entry.baseNormals;
    for (let v = 0; v < entry.vertexCount; v++) {
      const g3 = wId[v] * 3;
      const v3 = v * 3;
      const nx = acc[g3];
      const ny = acc[g3 + 1];
      const nz = acc[g3 + 2];
      if (nx * nx + ny * ny + nz * nz > 0.25) {
        norm[v3] = nx;
        norm[v3 + 1] = ny;
        norm[v3 + 2] = nz;
      } else {
        norm[v3] = baseN[v3];
        norm[v3 + 1] = baseN[v3 + 1];
        norm[v3 + 2] = baseN[v3 + 2];
      }
    }
    normAttr.needsUpdate = true;
  }

  /**
   * Bind a compact rigid exterior assembly (headlight unit, taillight, badge, door handle,
   * license plate, wiper, mirror, fog lamp, spoiler) to the structural node lattice so it
   * translates and tilts seamlessly with the deformed bodywork without stretching or floating.
   */
  public bindRigidAttachment(
    object: THREE.Object3D,
    componentId: ComponentId,
    vehicleLocalAnchor?: THREE.Vector3,
    tiltScale = 0.42
  ) {
    const ax = vehicleLocalAnchor ? vehicleLocalAnchor.x : object.position.x;
    const ay = vehicleLocalAnchor ? vehicleLocalAnchor.y : object.position.y;
    const az = vehicleLocalAnchor ? vehicleLocalAnchor.z : object.position.z;

    const topIdx = [0, 0, 0, 0];
    const topDist = [1e9, 1e9, 1e9, 1e9];

    const pickNearest = (strictFilter: boolean) => {
      topDist[0] = topDist[1] = topDist[2] = topDist[3] = 1e9;
      topIdx[0] = topIdx[1] = topIdx[2] = topIdx[3] = 0;
      let found = 0;
      for (let n = 0; n < this.nodes.length; n++) {
        const nd = this.nodes[n];
        if (strictFilter && !this.isNodeEligibleForComponent(componentId, nd, az)) continue;
        const dx = ax - nd.restX;
        const dy = ay - nd.restY;
        const dz = az - nd.restZ;
        const dSq = dx * dx + dy * dy + dz * dz;
        found++;

        if (dSq < topDist[3]) {
          let k = 3;
          while (k > 0 && dSq < topDist[k - 1]) {
            topDist[k] = topDist[k - 1];
            topIdx[k] = topIdx[k - 1];
            k--;
          }
          topDist[k] = dSq;
          topIdx[k] = n;
        }
      }
      return found;
    };

    if (pickNearest(true) < 4) {
      pickNearest(false);
    }

    const nodeIndices = new Uint16Array(4);
    const nodeWeights = new Float32Array(4);
    let wSum = 0;
    for (let k = 0; k < 4; k++) {
      const w = 1.0 / (topDist[k] + 0.036);
      nodeIndices[k] = topIdx[k];
      nodeWeights[k] = w;
      wSum += w;
    }
    for (let k = 0; k < 4; k++) {
      nodeWeights[k] /= wSum;
    }

    // Select neighbor nodes around the anchor to derive local panel crush pitch/yaw
    let nodeLeft = topIdx[0];
    let nodeRight = topIdx[0];
    let nodeFront = topIdx[0];
    let nodeRear = topIdx[0];
    let bestL = 1e9;
    let bestR = 1e9;
    let bestF = 1e9;
    let bestB = 1e9;
    for (let n = 0; n < this.nodes.length; n++) {
      const nd = this.nodes[n];
      if (!this.isNodeEligibleForComponent(componentId, nd, az)) continue;
      const dx = nd.restX - ax;
      const dy = nd.restY - ay;
      const dz = nd.restZ - az;
      const dL = (dx - 0.35) * (dx - 0.35) + dy * dy * 1.4 + dz * dz * 1.6;
      const dR = (dx + 0.35) * (dx + 0.35) + dy * dy * 1.4 + dz * dz * 1.6;
      const dF = dx * dx * 1.6 + dy * dy * 1.4 + (dz - 0.35) * (dz - 0.35);
      const dB = dx * dx * 1.6 + dy * dy * 1.4 + (dz + 0.35) * (dz + 0.35);
      if (dL < bestL) {
        bestL = dL;
        nodeLeft = n;
      }
      if (dR < bestR) {
        bestR = dR;
        nodeRight = n;
      }
      if (dF < bestF) {
        bestF = dF;
        nodeFront = n;
      }
      if (dB < bestB) {
        bestB = dB;
        nodeRear = n;
      }
    }

    const spanX = Math.max(0.35, Math.abs(this.nodes[nodeLeft].restX - this.nodes[nodeRight].restX));
    const spanZ = Math.max(0.35, Math.abs(this.nodes[nodeFront].restZ - this.nodes[nodeRear].restZ));

    this.boundAttachments.push({
      object,
      componentId,
      basePosition: object.position.clone(),
      baseRotation: object.rotation.clone(),
      nodeIndices,
      nodeWeights,
      nodeLeft,
      nodeRight,
      nodeFront,
      nodeRear,
      spanX,
      spanZ,
      tiltScale,
      detached: false,
    });
  }

  public markComponentDetached(componentId: ComponentId) {
    for (const entry of this.boundMeshes) {
      if (entry.componentId === componentId) {
        entry.detached = true;
      }
    }
    for (const att of this.boundAttachments) {
      if (att.componentId === componentId) {
        att.detached = true;
      }
    }
  }

  /**
   * Inject a real physical collision impulse (measured in local vehicle coordinates)
   * into the XPBD structural node-and-beam network with Euro NCAP / FEA load-path physics:
   * - Longitudinal frontal/rear impacts distribute kinetic energy across the bumper reinforcement
   *   beam into staged crash boxes and longitudinal frame rails with mass-normalized energy balance.
   * - The rigid UHSS boron-steel firewall & safety-cell spine arrest the stress wave so rear and
   *   side body panels are never dislodged or distorted by frontal collisions.
   */
  public applyLocalImpact(
    localPoint: THREE.Vector3,
    localNormal: THREE.Vector3,
    impulseMagnitudeNs: number,
    impactRadiusM = 1.18,
    maxPlasticEnergyJ?: number
  ): ImpactResponse {
    const componentStressDelta: Partial<Record<ComponentId, number>> = {};
    const newlyBrokenMounts: MountTarget[] = [];
    const newlyBrokenBreakGroups: BreakGroupId[] = [];
    const newlyBuckledCrossmembers: string[] = [];
    const newlyTornZones: NodeZone[] = [];

    // True vehicle delta-V (m/s) & normalized structural delta-V
    const deltaVMps = Math.min(impulseMagnitudeNs / Math.max(this.spec.mass, 450), 40);
    const baseDeltaV = Math.min(impulseMagnitudeNs / Math.max(this.spec.mass * 0.44, 360), 34);
    if (baseDeltaV < 0.85) {
      return {
        maxNodeDisplacementM: this.maxIntrusionM,
        plasticEnergyJ: 0,
        newlyBrokenBeams: 0,
        newlyBrokenMounts,
        newlyBrokenBreakGroups,
        newlyBuckledCrossmembers,
        newlyTornNodes: 0,
        newlyTornZones,
        componentStressDelta,
      };
    }

    const rSqMax = impactRadiusM * impactRadiusM;
    const nx = localNormal.x;
    const ny = localNormal.y;
    const nz = localNormal.z;
    const halfL = this.spec.dimensions.length * 0.5;
    const halfW = this.spec.dimensions.width * 0.5;

    // Directional load-path classification (pure frontal/rear impacts must NOT leak into opposite end or side doors)
    const isFrontalLoad = localPoint.z > halfL * 0.25 && nz < -0.35;
    const isRearLoad = localPoint.z < -halfL * 0.25 && nz > 0.35;
    const isLeftLateral = !isFrontalLoad && !isRearLoad && localPoint.x > halfW * 0.35 && nx < -0.35;
    const isRightLateral = !isFrontalLoad && !isRearLoad && localPoint.x < -halfW * 0.35 && nx > 0.35;

    const loadMode: LoadPathMode = isFrontalLoad
      ? 'frontal'
      : isRearLoad
      ? 'rear'
      : isLeftLateral
      ? 'left'
      : isRightLateral
      ? 'right'
      : 'general';

    // Register active continuous structural pulse (folds progressively across subsequent 240 Hz substeps)
    this.activeLoadMode = loadMode;
    this.activeLoadOrigin.copy(localPoint);
    this.activeLoadRadiusM = impactRadiusM;
    this.activeLoadTimer = Math.max(this.activeLoadTimer, 0.14);
    if (maxPlasticEnergyJ !== undefined && Number.isFinite(maxPlasticEnergyJ)) {
      const budget = Math.max(0, maxPlasticEnergyJ);
      this.remainingPlasticBudgetJ = Number.isFinite(this.remainingPlasticBudgetJ)
        ? Math.min(this.remainingPlasticBudgetJ + budget, 350000)
        : budget;
    } else {
      this.remainingPlasticBudgetJ = Number.POSITIVE_INFINITY;
    }

    // Step 1: Compute physically distributed node impact weights & kinetic energy balance
    this.nodeImpactWeights.fill(0);

    if (isFrontalLoad || isRearLoad) {
      const offsetNorm = THREE.MathUtils.clamp(localPoint.x / Math.max(halfW, 0.35), -1, 1);
      const absOffset = Math.abs(offsetNorm);
      const isNarrowPole = impactRadiusM < 0.9;
      let lateralSigma = THREE.MathUtils.lerp(halfW * 2.25, halfW * 0.56, Math.pow(absOffset, 1.15));
      if (isNarrowPole) {
        lateralSigma = Math.min(lateralSigma, halfW * 0.46);
      }

      let sumMassWeightSq = 0;
      for (let i = 0; i < this.nodes.length; i++) {
        const nd = this.nodes[i];
        if (nd.isCoreAnchor) continue;

        let longitudinalWeight = 0;
        if (isFrontalLoad) {
          if (nd.station === 6) {
            longitudinalWeight = 1.0;
          } else if (nd.station === 5) {
            longitudinalWeight = 0.64;
          } else if (
            nd.station === 4 &&
            (nd.zone === 'cabin_floor' || nd.zone === 'cabin_roof') &&
            deltaVMps > 16
          ) {
            longitudinalWeight = 0.08 * THREE.MathUtils.clamp((deltaVMps - 16) / 18, 0, 1);
          } else {
            continue;
          }
        } else {
          if (nd.station === 0) {
            longitudinalWeight = 1.0;
          } else if (nd.station === 1) {
            longitudinalWeight = 0.62;
          } else if (
            nd.station === 2 &&
            (nd.zone === 'cabin_floor' || nd.zone === 'cabin_roof') &&
            deltaVMps > 16
          ) {
            longitudinalWeight = 0.08 * THREE.MathUtils.clamp((deltaVMps - 16) / 18, 0, 1);
          } else {
            continue;
          }
        }

        const dxLat = nd.restX - localPoint.x;
        const lateralWeight = Math.exp(-(dxLat * dxLat) / Math.max(2 * lateralSigma * lateralSigma, 0.2));

        let zoneResist = 1.0;
        if (nd.zone === 'front_crumple') zoneResist = this.beamTiers.crashBox.stiffness * 1.28;
        else if (nd.zone === 'engine_bay') zoneResist = this.beamTiers.frontRail.stiffness * 1.08;
        else if (nd.zone === 'rear_crumple') zoneResist = this.beamTiers.rearCrashBox.stiffness * 1.22;
        else if (nd.zone === 'cabin_floor') zoneResist = this.beamTiers.firewall.stiffness * 1.35;
        else if (nd.zone === 'cabin_roof') zoneResist = this.beamTiers.safetyCell.stiffness * 1.05;

        const w = (longitudinalWeight * lateralWeight) / Math.max(zoneResist, 0.55);
        if (w > 0.005) {
          this.nodeImpactWeights[i] = w;
          sumMassWeightSq += nd.mass * w * w;
        }
      }

      const longitudinalAlign = Math.abs(nz);
      const targetCrumpleEnergyJ = Math.min(
        0.5 *
          this.spec.mass *
          deltaVMps *
          deltaVMps *
          this.beamTiers.frontalCrumpleEnergyShare *
          Math.max(longitudinalAlign, 0.55),
        220000
      );
      const velScale =
        sumMassWeightSq > 1e-4
          ? Math.min(Math.sqrt((2 * targetCrumpleEnergyJ) / sumMassWeightSq), 38)
          : 0;

      for (let i = 0; i < this.nodes.length; i++) {
        const w = this.nodeImpactWeights[i];
        if (w <= 0) continue;
        const nd = this.nodes[i];
        const o = i * 3;
        const dv = velScale * w;

        const buckleY =
          isFrontalLoad && (nd.zone === 'front_crumple' || nd.zone === 'engine_bay') && nz < -0.45
            ? Math.abs(dv) * (nd.component === 'hood' ? 0.25 : 0.09)
            : 0;

        this.vel[o] += nx * dv;
        this.vel[o + 1] += ny * dv + buckleY;
        this.vel[o + 2] += nz * dv;

        const prevComp = componentStressDelta[nd.component] ?? 0;
        componentStressDelta[nd.component] = prevComp + dv * 2.8;
      }
    } else if (isLeftLateral || isRightLateral) {
      const isNarrowPole = impactRadiusM < 0.9;
      const longitudinalSigma = isNarrowPole ? 0.48 : 0.92;
      let sumMassWeightSq = 0;

      for (let i = 0; i < this.nodes.length; i++) {
        const nd = this.nodes[i];
        if (nd.isCoreAnchor) continue;
        if (isLeftLateral && (nd.zone === 'right_side' || nd.restX < -halfW * 0.15)) continue;
        if (isRightLateral && (nd.zone === 'left_side' || nd.restX > halfW * 0.15)) continue;

        const o = i * 3;
        const dz = this.pos[o + 2] - localPoint.z;
        const latProximity = isLeftLateral
          ? THREE.MathUtils.clamp((nd.restX + halfW * 0.25) / (halfW * 1.15), 0, 1)
          : THREE.MathUtils.clamp((-nd.restX + halfW * 0.25) / (halfW * 1.15), 0, 1);
        if (latProximity <= 0.08) continue;

        const longWeight = Math.exp(-(dz * dz) / (2 * longitudinalSigma * longitudinalSigma));
        if (longWeight < 0.04) continue;

        let zoneResist = 1.0;
        if (nd.zone === 'left_side' || nd.zone === 'right_side') {
          zoneResist = this.spec.cabinRigidity * (isNarrowPole ? 0.68 : 0.78);
        } else if (nd.zone === 'cabin_roof') {
          zoneResist = this.spec.cabinRigidity * 1.18;
        } else if (nd.zone === 'cabin_floor') {
          zoneResist = this.spec.cabinRigidity * 1.55;
        } else if (nd.zone === 'front_crumple' || nd.zone === 'engine_bay') {
          zoneResist = this.spec.frontCrumpleStiffness * 1.12;
        } else {
          zoneResist = this.spec.rearCrumpleStiffness * 1.12;
        }

        const w = (longWeight * latProximity) / Math.max(zoneResist, 0.55);
        if (w > 0.01) {
          this.nodeImpactWeights[i] = w;
          sumMassWeightSq += nd.mass * w * w;
        }
      }

      const lateralAlign = Math.abs(nx);
      const lateralEnergyShare = isNarrowPole ? 0.58 : 0.46;
      const targetLateralEnergyJ = Math.min(
        0.5 *
          this.spec.mass *
          deltaVMps *
          deltaVMps *
          lateralEnergyShare *
          Math.max(lateralAlign, 0.6),
        175000
      );
      const velScale =
        sumMassWeightSq > 1e-4
          ? Math.min(Math.sqrt((2 * targetLateralEnergyJ) / sumMassWeightSq), 34)
          : 0;

      for (let i = 0; i < this.nodes.length; i++) {
        const w = this.nodeImpactWeights[i];
        if (w <= 0) continue;
        const nd = this.nodes[i];
        const o = i * 3;
        const dv = velScale * w;

        this.vel[o] += nx * dv;
        this.vel[o + 1] += ny * dv * 0.45;
        this.vel[o + 2] += nz * dv * 0.75;

        const prevComp = componentStressDelta[nd.component] ?? 0;
        componentStressDelta[nd.component] = prevComp + dv * 3.1;
      }
    } else {
      for (let i = 0; i < this.nodes.length; i++) {
        const nd = this.nodes[i];
        if (nd.isCoreAnchor) continue;

        const o = i * 3;
        const dx = this.pos[o] - localPoint.x;
        const dy = this.pos[o + 1] - localPoint.y;
        const dz = this.pos[o + 2] - localPoint.z;
        const dSq = dx * dx + dy * dy + dz * dz;

        if (dSq < rSqMax) {
          const dist = Math.sqrt(dSq);
          const falloff = Math.pow(1 - dist / impactRadiusM, 1.75);

          let zoneResist = 1.0;
          if (nd.zone === 'cabin_floor') zoneResist = this.spec.cabinRigidity * 1.85;
          else if (nd.zone === 'cabin_roof') zoneResist = this.spec.cabinRigidity * 1.25;
          else if (nd.zone === 'left_side' || nd.zone === 'right_side') {
            zoneResist = this.spec.cabinRigidity * 0.86;
          } else if (nd.zone === 'front_crumple') zoneResist = this.spec.frontCrumpleStiffness * 0.92;
          else if (nd.zone === 'engine_bay') zoneResist = this.spec.frontCrumpleStiffness * 1.15;
          else if (nd.zone === 'rear_crumple') zoneResist = this.spec.rearCrumpleStiffness * 0.95;

          const dv = (baseDeltaV * falloff) / Math.max(zoneResist, 0.55);
          this.vel[o] += nx * dv;
          this.vel[o + 1] += ny * dv;
          this.vel[o + 2] += nz * dv;

          const prevComp = componentStressDelta[nd.component] ?? 0;
          componentStressDelta[nd.component] = prevComp + dv * 3.2;
        }
      }
    }

    // Clamp nodal velocities strictly to prevent mesh explosions under extreme stacked contacts
    for (let i = 0; i < this.nodes.length; i++) {
      const o = i * 3;
      const spd = Math.hypot(this.vel[o], this.vel[o + 1], this.vel[o + 2]);
      if (spd > 38) {
        const sc = 38 / spd;
        this.vel[o] *= sc;
        this.vel[o + 1] *= sc;
        this.vel[o + 2] *= sc;
      }
    }

    // Step 2: Execute 2 initial contact-shock XPBD substeps (~8.3 ms) immediately so Rapier
    // compound colliders react on the impact frame; the remaining progressive buckling & folding
    // evolves continuously over physical time inside stepContinuous(fixedDt).
    const initialStep = this.solveStructuralSubsteps(
      2,
      1 / 240,
      4,
      componentStressDelta,
      newlyBrokenMounts,
      newlyBrokenBreakGroups,
      newlyBuckledCrossmembers,
      newlyTornZones
    );
    this.dirtyVisuals = true;

    return {
      maxNodeDisplacementM: this.maxIntrusionM,
      plasticEnergyJ: initialStep.plasticEnergyJ,
      newlyBrokenBeams: initialStep.newlyBrokenBeams,
      newlyBrokenMounts,
      newlyBrokenBreakGroups,
      newlyBuckledCrossmembers,
      newlyTornNodes: initialStep.newlyTornNodes,
      newlyTornZones,
      componentStressDelta,
    };
  }

  /** Helper: cleanly fracture a beam and cascade its breakGroup & mountTarget events */
  private fractureBeam(
    beam: StructuralBeam,
    brokenMountsOut: MountTarget[],
    brokenBreakGroupsOut: BreakGroupId[]
  ): number {
    if (beam.broken) return 0;
    beam.broken = true;
    beam.stage = 3;
    beam.neckingFactor = 1;
    let count = 1;

    if (beam.mountTarget && !this.brokenMounts.has(beam.mountTarget)) {
      this.brokenMounts.add(beam.mountTarget);
      brokenMountsOut.push(beam.mountTarget);
    }
    // BeamNG JBeam breakGroup cascade: fracturing a critical latch/mount beam
    // cleanly breaks its paired breakGroup links so parts separate or unlatch realistically
    if (beam.breakGroup && !this.brokenBreakGroups.has(beam.breakGroup)) {
      const bg = beam.breakGroup;
      this.brokenBreakGroups.add(bg);
      brokenBreakGroupsOut.push(bg);
      for (let cj = 0; cj < this.beams.length; cj++) {
        const other = this.beams[cj];
        if (!other.broken && other.breakGroup === bg) {
          other.broken = true;
          other.stage = 3;
          other.neckingFactor = 1;
          count++;
          if (other.mountTarget && !this.brokenMounts.has(other.mountTarget)) {
            this.brokenMounts.add(other.mountTarget);
            brokenMountsOut.push(other.mountTarget);
          }
        }
      }
    }
    return count;
  }

  /**
   * Core continuous XPBD node-and-beam structural solver featuring:
   * - 4-stage progressive plasticity (Elastic -> Strain Hardening -> Post-Buckling Plateau -> Ductile Necking/Fracture)
   * - 3-node localized crossmember & frame-rail Euler/flexural plastic hinge buckling
   * - Cohesive per-node tear limits with spot-weld zipper tear propagation
   * - Axial hysteretic beam damping, firewall isolation, cascading JBeam breakGroups, and anti-rubber stretch limits.
   */
  private solveStructuralSubsteps(
    substeps: number,
    dt: number,
    iterations: number,
    stressAccum: Partial<Record<ComponentId, number>>,
    brokenMountsOut: MountTarget[],
    brokenBreakGroupsOut: BreakGroupId[],
    buckledCrossmembersOut: string[],
    tornZonesOut: NodeZone[]
  ): { plasticEnergyJ: number; newlyBrokenBeams: number; newlyTornNodes: number } {
    const mode = this.activeLoadMode;
    const isFrontalLoad = mode === 'frontal';
    const isRearLoad = mode === 'rear';
    const isLeftLateral = mode === 'left';
    const isRightLateral = mode === 'right';
    const localPoint = this.activeLoadOrigin;
    const impactRadiusM = this.activeLoadRadiusM;
    const halfW = this.spec.dimensions.width * 0.5;
    const stressReachSq = (impactRadiusM * 1.35) * (impactRadiusM * 1.35);

    let stepPlasticEnergy = 0;
    let newlyBrokenBeams = 0;
    let newlyTornNodes = 0;

    const isNodeLocked = (nd: StructuralNode): boolean =>
      nd.isCoreAnchor ||
      (isFrontalLoad && (nd.station <= 3 || nd.zone === 'left_side' || nd.zone === 'right_side')) ||
      (isRearLoad && (nd.station >= 3 || nd.zone === 'left_side' || nd.zone === 'right_side'));

    for (let sub = 0; sub < substeps; sub++) {
      // 1. Predict nodal positions with strict anti-inversion bounds
      for (let i = 0; i < this.nodes.length; i++) {
        const o = i * 3;
        this.prevPos[o] = this.pos[o];
        this.prevPos[o + 1] = this.pos[o + 1];
        this.prevPos[o + 2] = this.pos[o + 2];

        const nd = this.nodes[i];
        if (nd.isCoreAnchor) continue;
        this.pos[o] += this.vel[o] * dt;
        this.pos[o + 1] += this.vel[o + 1] * dt;
        this.pos[o + 2] += this.vel[o + 2] * dt;

        const maxDisp =
          nd.zone === 'cabin_floor'
            ? 0.24
            : nd.zone === 'left_side' || nd.zone === 'right_side'
            ? isFrontalLoad || isRearLoad
              ? 0.06
              : 0.46
            : 0.74;
        const rx = this.pos[o] - nd.restX;
        const ry = this.pos[o + 1] - nd.restY;
        const rz = this.pos[o + 2] - nd.restZ;
        const disp = Math.hypot(rx, ry, rz);
        if (disp > maxDisp) {
          const s = maxDisp / disp;
          this.pos[o] = nd.restX + rx * s;
          this.pos[o + 1] = nd.restY + ry * s;
          this.pos[o + 2] = nd.restZ + rz * s;
        }
      }

      // 2. XPBD axial distance constraints with 4-stage asymmetric plasticity, Johnson-Cook rate hardening,
      //    Bauschinger reverse-yield softening, BeamNG SUPPORT solid-stack bottom-out & axial damping
      const invDtSq = 1 / (dt * dt);
      for (let iter = 0; iter < iterations; iter++) {
        if (iter === iterations - 1) {
          this.nodePullForce.fill(0);
        }
        for (let bi = 0; bi < this.beams.length; bi++) {
          const beam = this.beams[bi];
          if (beam.broken) continue;

          const oa = beam.a * 3;
          const ob = beam.b * 3;
          const dx = this.pos[ob] - this.pos[oa];
          const dy = this.pos[ob + 1] - this.pos[oa + 1];
          const dz = this.pos[ob + 2] - this.pos[oa + 2];
          const dist = Math.hypot(dx, dy, dz);
          if (dist < 1e-5) continue;

          const invDist = 1 / dist;
          const dirX = dx * invDist;
          const dirY = dy * invDist;
          const dirZ = dz * invDist;

          const ndA = this.nodes[beam.a];
          const ndB = this.nodes[beam.b];

          // BeamNG Unilateral Compression-Only SUPPORT Load-Transfer Stop:
          // Zero stiffness in tension; engages stiffly ONLY when clearance closes
          // (bumper -> engine block -> UHSS firewall / strut towers -> A-pillar bulkhead)
          if (beam.beamType === 'support_stop') {
            const stopLen = beam.initialLength * beam.supportThreshold;
            if (dist >= stopLen) {
              beam.supportEngaged = false;
              beam.bottomedOut = false;
              beam.stress *= 0.86;
              continue;
            }
            beam.supportEngaged = true;
            beam.everEngagedSupport = true;
            beam.bottomedOut = true;
            const pen = stopLen - dist;
            beam.stress = Math.min(1.6, 0.48 + (pen / Math.max(stopLen, 0.08)) * 2.8);
            const wa = ndA.invMass;
            const wb = ndB.invMass;
            const effDenom = wa + wb + beam.compliance * 0.42 * invDtSq;
            if (effDenom < 1e-9) continue;
            const lambda = -(dist - stopLen) / effDenom;
            const px = dirX * lambda;
            const py = dirY * lambda;
            const pz = dirZ * lambda;
            const lockA = isNodeLocked(ndA);
            const lockB = isNodeLocked(ndB);
            if (!lockA) {
              this.pos[oa] -= px * wa;
              this.pos[oa + 1] -= py * wa;
              this.pos[oa + 2] -= pz * wa;
            }
            if (!lockB) {
              this.pos[ob] += px * wb;
              this.pos[ob + 1] += py * wb;
              this.pos[ob + 2] += pz * wb;
            }
            continue;
          }

          const C = dist - beam.restLength;
          const strain = Math.abs(C) / beam.initialLength;
          const matProps = STRUCTURAL_MATERIALS[beam.material];

          const isShieldedByFirewall =
            (isFrontalLoad &&
              ((ndA.station <= 3 && ndB.station <= 3) ||
                ndA.zone === 'rear_crumple' ||
                ndB.zone === 'rear_crumple' ||
                ((ndA.zone === 'left_side' || ndA.zone === 'right_side') &&
                  (ndB.zone === 'left_side' || ndB.zone === 'right_side')))) ||
            (isRearLoad &&
              ((ndA.station >= 3 && ndB.station >= 3) ||
                ndA.zone === 'front_crumple' ||
                ndB.zone === 'front_crumple' ||
                ndA.zone === 'engine_bay' ||
                ndB.zone === 'engine_bay' ||
                ((ndA.zone === 'left_side' || ndA.zone === 'right_side') &&
                  (ndB.zone === 'left_side' || ndB.zone === 'right_side'))));

          const isDirectSideImpactBeam =
            (isLeftLateral && (ndA.zone === 'left_side' || ndB.zone === 'left_side')) ||
            (isRightLateral && (ndA.zone === 'right_side' || ndB.zone === 'right_side'));

          const isCrumpleRail =
            beam.role === 'crash_box' ||
            beam.role === 'front_rail' ||
            beam.role === 'rear_rail' ||
            beam.role === 'crossmember';

          // Axial relative velocity for Johnson-Cook strain-rate hardening & hysteretic damping
          const relVx = this.vel[ob] - this.vel[oa];
          const relVy = this.vel[ob + 1] - this.vel[oa + 1];
          const relVz = this.vel[ob + 2] - this.vel[oa + 2];
          const axialRelV = relVx * dirX + relVy * dirY + relVz * dirZ;
          const strainRate = Math.abs(axialRelV) / Math.max(beam.initialLength, 0.1);
          const dynamicYield = Math.min(
            1.32,
            1 + matProps.strainRateSensitivity * Math.log1p(strainRate * 0.35)
          );
          beam.dynamicYieldFactor = dynamicYield;
          if (iter === iterations - 1 && beam.adiabaticHeat > 0) {
            beam.adiabaticHeat *= 0.992;
          }

          // Multi-stage asymmetric constitutive modulation:
          // - Asymmetric compression vs tension yield (thin-walled sections cripple earlier in compression)
          // - Stage 1: dislocation isotropic strain hardening raises yield resistance modestly
          // - Bauschinger effect: reverse loading against prior plastic set softens yield
          // - Stage 2: multi-lobe progressive accordion folding on crush_accordion beams
          // - Adiabatic thermal-plastic softening from high-rate shear-band heating
          // - Stage 3: localized ductile necking softens stiffness rapidly toward cohesive rupture
          const fatigueWeakening = 1 - beam.fatigueDamage * 0.54;
          const hardeningTerm = Math.min(0.26, beam.cumPlasticStrain * matProps.hardeningRate);
          const accordionLobeMod =
            beam.beamType === 'crush_accordion' && beam.stage === 2 && C < 0
              ? 1 +
                0.14 *
                  Math.cos(
                    Math.max(0, (-beam.signedPlasticStrain - matProps.stage2BuckleStrain) / 0.082) *
                      Math.PI *
                      2
                  )
              : 1.0;
          const adiabaticSoftening = beam.stage >= 2 ? 1 - 0.16 * beam.adiabaticHeat : 1.0;
          const stageYieldMod =
            (beam.stage === 3
              ? 0.72
              : beam.stage === 2
              ? 0.84 * accordionLobeMod
              : 1 + hardeningTerm) * adiabaticSoftening;
          const asymYield = C < 0 ? matProps.compYieldMult : matProps.tensYieldMult;
          const isReverseLoad = beam.signedPlasticStrain * C < -0.004;
          const bauschingerMod = isReverseLoad
            ? 1 - Math.min(0.28, Math.abs(beam.signedPlasticStrain) * 1.8 * matProps.bauschingerFactor)
            : 1.0;

          const effectiveYieldStrain =
            beam.yieldStrain *
            asymYield *
            fatigueWeakening *
            stageYieldMod *
            bauschingerMod *
            dynamicYield *
            (isDirectSideImpactBeam ? 0.44 : 1.0);
          const effectiveBreakStrain =
            beam.breakStrain * (1 - beam.fatigueDamage * 0.36) * (1 - 0.08 * beam.adiabaticHeat);

          if (!isShieldedByFirewall) {
            beam.stress = Math.max(
              beam.stress * 0.94,
              Math.min(1.6, strain / Math.max(effectiveYieldStrain, 0.01))
            );
          }

          const stackMinLen =
            beam.initialLength *
            (isCrumpleRail ? matProps.crushStackRatio : Math.max(0.46, matProps.crushStackRatio));

          if (!isShieldedByFirewall && iter === iterations - 1 && strain > effectiveYieldStrain) {
            const excess = Math.abs(C) - effectiveYieldStrain * beam.initialLength;

            // Stage-dependent plastic flow ratio (progressive multi-stage fold progression)
            let plasticRatio = isCrumpleRail
              ? C < 0
                ? matProps.bucklingCompressionRatio
                : 0.38
              : isDirectSideImpactBeam
              ? 0.74
              : 0.54;

            if (beam.stage === 2 && C < 0) {
              // Post-buckling collapse plateau folds smoothly with periodic accordion lobe modulation
              plasticRatio = Math.min(0.9, plasticRatio * (1.14 / Math.max(0.86, accordionLobeMod)));
            } else if (beam.stage === 3) {
              // Necking zone concentrates remaining deformation rapidly into fracture
              plasticRatio = Math.min(0.92, plasticRatio * (1.22 + 0.1 * beam.adiabaticHeat));
            }

            const plasticDelta = Math.sign(C) * excess * plasticRatio;
            const maxLen = beam.initialLength * matProps.maxTensileStretch;
            const newRest = THREE.MathUtils.clamp(beam.restLength + plasticDelta, stackMinLen, maxLen);
            const dL = Math.abs(newRest - beam.restLength);
            beam.restLength = newRest;
            beam.signedPlasticStrain = (beam.restLength - beam.initialLength) / beam.initialLength;
            beam.plasticStrain = Math.abs(beam.signedPlasticStrain);
            if (dL > 1e-5) {
              beam.cumPlasticStrain = Math.min(2.5, beam.cumPlasticStrain + dL / beam.initialLength);
              // Accumulate adiabatic shear-band thermal softening during rapid plastic deformation
              beam.adiabaticHeat = Math.min(
                1.0,
                beam.adiabaticHeat + Math.min(0.28, (dL / beam.initialLength) * (1 + strainRate * 0.08) * 1.45)
              );
            }

            const compStrain = Math.max(0, -beam.signedPlasticStrain);
            const tensStrain = Math.max(0, beam.signedPlasticStrain);
            if (compStrain > beam.peakCompressionStrain) beam.peakCompressionStrain = compStrain;
            if (tensStrain > beam.peakTensileStrain) beam.peakTensileStrain = tensStrain;

            // Track discrete multi-lobe progressive accordion folds on thin-walled crush tubes
            if (beam.beamType === 'crush_accordion' && compStrain >= matProps.stage2BuckleStrain) {
              const folds = Math.min(6, 1 + Math.floor((compStrain - matProps.stage2BuckleStrain) / 0.082));
              if (folds > beam.accordionFoldCount) beam.accordionFoldCount = folds;
            }

            // Advance 4-stage progressive plastic deformation state
            const neckingOnset = effectiveBreakStrain * matProps.stage3NeckingFraction;
            if (beam.plasticStrain >= neckingOnset || tensStrain >= effectiveBreakStrain * 0.68) {
              beam.stage = 3;
              beam.neckingFactor = THREE.MathUtils.clamp(
                (beam.plasticStrain - neckingOnset * 0.92) /
                  Math.max(effectiveBreakStrain - neckingOnset * 0.92, 0.02),
                0,
                1
              );
            } else if (compStrain >= matProps.stage2BuckleStrain) {
              beam.buckled = true;
              if (beam.stage < 2) beam.stage = 2;
            } else if (beam.plasticStrain > 0.008 && beam.stage < 1) {
              beam.stage = 1;
            }

            // Accumulate directional tensile/shear pull vector & cohesive weld damage at incident nodes
            if (C > 0 || beam.stage >= 2) {
              const pullMag = Math.min(2.4, (strain / Math.max(effectiveYieldStrain, 0.02)) * (C > 0 ? 1.15 : 0.65));
              if (!ndA.isCoreAnchor) {
                this.nodePullForce[oa] += dirX * pullMag;
                this.nodePullForce[oa + 1] += dirY * pullMag;
                this.nodePullForce[oa + 2] += dirZ * pullMag;
              }
              if (!ndB.isCoreAnchor) {
                this.nodePullForce[ob] -= dirX * pullMag;
                this.nodePullForce[ob + 1] -= dirY * pullMag;
                this.nodePullForce[ob + 2] -= dirZ * pullMag;
              }
            }

            // Accumulate permanent cyclic fatigue weakening on every plastic yield increment
            if (dL > 1e-5) {
              beam.fatigueDamage = Math.min(
                0.72,
                beam.fatigueDamage + (dL / beam.initialLength) * matProps.fatigueRate * 1.45
              );

              // Transfer cohesive joint shear/tensile damage into incident nodes
              if (beam.stage >= 2 || C > 0) {
                const tearMult =
                  beam.stage === 3 ? 2.25 : beam.stage === 2 ? 0.82 : C > 0 ? 0.55 : 0;
                if (tearMult > 0) {
                  const seamBoost = beam.beamType === 'cohesive_seam' ? 1.18 : 1.0;
                  const tearStep =
                    (dL / beam.initialLength) *
                    tearMult *
                    seamBoost *
                    (1 / Math.max(matProps.nodeTearMult, 0.5));
                  if (!ndA.isCoreAnchor) this.nodeTearDamage[beam.a] += tearStep;
                  if (!ndB.isCoreAnchor) this.nodeTearDamage[beam.b] += tearStep;
                }
              }
            }

            // True mechanical plastic work dissipated by axial automotive steel folding: W_p = F_yield * dL
            const stiffness = 1 / Math.max(beam.compliance, 1e-6);
            const stageForceScale =
              beam.stage === 2 ? 0.88 * accordionLobeMod : beam.stage === 3 ? 0.68 : 1.04;
            const yieldForceN = stiffness * 34 * stageForceScale * effectiveYieldStrain * beam.initialLength;
            let rawWork = yieldForceN * dL;
            if (Number.isFinite(this.remainingPlasticBudgetJ)) {
              rawWork = Math.min(rawWork, Math.max(0, this.remainingPlasticBudgetJ));
              this.remainingPlasticBudgetJ = Math.max(0, this.remainingPlasticBudgetJ - rawWork);
            }
            stepPlasticEnergy += rawWork;

            const inActiveEnd =
              (isFrontalLoad && (ndA.station >= 5 || ndB.station >= 5)) ||
              (isRearLoad && (ndA.station <= 1 || ndB.station <= 1));

            let proxFactor = 0;
            if (inActiveEnd) {
              const mxLat = (this.pos[oa] + this.pos[ob]) * 0.5 - localPoint.x;
              proxFactor = THREE.MathUtils.clamp(1 - Math.abs(mxLat) / (halfW * 2.6), 0.25, 1.0);
            } else {
              const mx = (this.pos[oa] + this.pos[ob]) * 0.5 - localPoint.x;
              const my = (this.pos[oa + 1] + this.pos[ob + 1]) * 0.5 - localPoint.y;
              const mz = (this.pos[oa + 2] + this.pos[ob + 2]) * 0.5 - localPoint.z;
              const beamDistSq = mx * mx + my * my + mz * mz;
              proxFactor =
                beamDistSq < stressReachSq
                  ? Math.max(0, 1 - Math.sqrt(beamDistSq) / (impactRadiusM * 1.35))
                  : 0;
            }

            if (proxFactor > 0.05) {
              const compA = ndA.component;
              const compB = ndB.component;
              const dampA = (isFrontalLoad || isRearLoad) && compA.startsWith('door') ? 0.1 : 1.0;
              const dampB = (isFrontalLoad || isRearLoad) && compB.startsWith('door') ? 0.1 : 1.0;
              stressAccum[compA] = (stressAccum[compA] ?? 0) + dL * 26 * proxFactor * dampA;
              stressAccum[compB] = (stressAccum[compB] ?? 0) + dL * 26 * proxFactor * dampB;
            }

            if (beam.plasticStrain > effectiveBreakStrain) {
              const fracCount = this.fractureBeam(beam, brokenMountsOut, brokenBreakGroupsOut);
              newlyBrokenBeams += fracCount;
              // Fracturing a beam sends a sharp cohesive tear impulse into its end nodes
              if (!ndA.isCoreAnchor) this.nodeTearDamage[beam.a] += 0.36 / Math.max(matProps.nodeTearMult, 0.5);
              if (!ndB.isCoreAnchor) this.nodeTearDamage[beam.b] += 0.36 / Math.max(matProps.nodeTearMult, 0.5);

              if (proxFactor > 0.15) {
                const compA = ndA.component;
                const compB = ndB.component;
                const dampA = (isFrontalLoad || isRearLoad) && compA.startsWith('door') ? 0.05 : 1.0;
                const dampB = (isFrontalLoad || isRearLoad) && compB.startsWith('door') ? 0.05 : 1.0;
                stressAccum[compA] = (stressAccum[compA] ?? 0) + 11 * proxFactor * dampA;
                stressAccum[compB] = (stressAccum[compB] ?? 0) + 11 * proxFactor * dampB;
              }
            }
          }

          const wa = ndA.invMass;
          const wb = ndB.invMass;
          // Multi-stage compliance softening + torn-node mobility release for peeling outer panels
          let stageComplianceMult =
            beam.stage === 3
              ? 1 + (matProps.neckingComplianceMult - 1) * (0.4 + 0.6 * beam.neckingFactor)
              : beam.stage === 2
              ? matProps.postBuckleComplianceMult
              : beam.stage === 1
              ? 0.94
              : 1.0;
          if (
            (this.nodeTorn[beam.a] === 1 || this.nodeTorn[beam.b] === 1) &&
            beam.role !== 'safety_cell' &&
            beam.role !== 'firewall'
          ) {
            stageComplianceMult *= 1.35;
          }
          const alpha = beam.compliance * stageComplianceMult * invDtSq;
          const denom = wa + wb + alpha;
          if (denom < 1e-9) continue;

          // BeamNG SUPPORT / BOUNDED beam limits:
          // 1. Anti-rubber tensile stretch clamp (dist > maxPhysDist)
          // 2. Solid-stack crush bottom-out lock-up (dist < stackMinLen -> hard steel/engine-block stack stiffening
          //    so residual impact force transfers cleanly into the next structural tier!)
          const maxPhysDist = beam.initialLength * matProps.maxTensileStretch;
          let effectiveC = C;
          let effDenom = denom;
          if (dist > maxPhysDist) {
            effectiveC = dist - maxPhysDist;
            effDenom = wa + wb + alpha * 0.25;
            beam.bottomedOut = false;
          } else if (dist < stackMinLen) {
            effectiveC = dist - stackMinLen;
            effDenom = wa + wb + beam.compliance * 0.42 * invDtSq;
            beam.bottomedOut = true;
          } else if (dist > stackMinLen * 1.04) {
            beam.bottomedOut = false;
          }

          const lambda = -effectiveC / effDenom;
          const px = dirX * lambda;
          const py = dirY * lambda;
          const pz = dirZ * lambda;

          const lockA = isNodeLocked(ndA);
          const lockB = isNodeLocked(ndB);

          if (!lockA) {
            this.pos[oa] -= px * wa;
            this.pos[oa + 1] -= py * wa;
            this.pos[oa + 2] -= pz * wa;
          }
          if (!lockB) {
            this.pos[ob] += px * wb;
            this.pos[ob + 1] += py * wb;
            this.pos[ob + 2] += pz * wb;
          }

          // Internal hysteretic axial beam damping on final iteration to eliminate elastic ringing
          if (iter === iterations - 1 && !isShieldedByFirewall) {
            const dampScale = isDirectSideImpactBeam ? 0.06 : 0.14;
            const dampImp = axialRelV * matProps.beamDampRatio * dt * dampScale;
            if (!lockA) {
              this.pos[oa] += dirX * dampImp * wa / Math.max(wa + wb, 1e-6);
              this.pos[oa + 1] += dirY * dampImp * wa / Math.max(wa + wb, 1e-6);
              this.pos[oa + 2] += dirZ * dampImp * wa / Math.max(wa + wb, 1e-6);
            }
            if (!lockB) {
              this.pos[ob] -= dirX * dampImp * wb / Math.max(wa + wb, 1e-6);
              this.pos[ob + 1] -= dirY * dampImp * wb / Math.max(wa + wb, 1e-6);
              this.pos[ob + 2] -= dirZ * dampImp * wb / Math.max(wa + wb, 1e-6);
            }
          }
        }
      }

      // 2b. Localized 3-Node Crossmember, Frame-Rail & Pillar Buckling Hinges
      //     (Coupled P-M axial-moment yield surface, impact-eccentric buckle axis, live bend angle & beam Stage-2 coupling)
      for (let hi = 0; hi < this.crossmembers.length; hi++) {
        const h = this.crossmembers[hi];
        const ndL = this.nodes[h.left];
        const ndC = this.nodes[h.center];
        const ndR = this.nodes[h.right];

        const lockL = isNodeLocked(ndL);
        const lockC = isNodeLocked(ndC);
        const lockR = isNodeLocked(ndR);
        if (lockL && lockC && lockR) continue;

        const oL = h.left * 3;
        const oC = h.center * 3;
        const oR = h.right * 3;

        const spanDx = this.pos[oR] - this.pos[oL];
        const spanDy = this.pos[oR + 1] - this.pos[oL + 1];
        const spanDz = this.pos[oR + 2] - this.pos[oL + 2];
        const curSpan = Math.hypot(spanDx, spanDy, spanDz);
        const chordComp = (h.restSpan - curSpan) / Math.max(h.restSpan, 0.12);

        // Measure live 3-point hinge bend angle (degrees deviation from rest configuration)
        const u1x = this.pos[oC] - this.pos[oL];
        const u1y = this.pos[oC + 1] - this.pos[oL + 1];
        const u1z = this.pos[oC + 2] - this.pos[oL + 2];
        const u2x = this.pos[oR] - this.pos[oC];
        const u2y = this.pos[oR + 1] - this.pos[oC + 1];
        const u2z = this.pos[oR + 2] - this.pos[oC + 2];
        const l1 = Math.max(1e-5, Math.hypot(u1x, u1y, u1z));
        const l2 = Math.max(1e-5, Math.hypot(u2x, u2y, u2z));
        const curCos = THREE.MathUtils.clamp((u1x * u2x + u1y * u2y + u1z * u2z) / (l1 * l2), -1, 1);
        const curAngleDeg = THREE.MathUtils.radToDeg(Math.acos(curCos));
        h.bendAngleDeg = Math.min(85, Math.abs(curAngleDeg - h.restBendAngleDeg));

        const midX = (this.pos[oL] + this.pos[oR]) * 0.5;
        const midY = (this.pos[oL + 1] + this.pos[oR + 1]) * 0.5;
        const midZ = (this.pos[oL + 2] + this.pos[oR + 2]) * 0.5;

        const curOffX = this.pos[oC] - midX;
        const curOffY = this.pos[oC + 1] - midY;
        const curOffZ = this.pos[oC + 2] - midZ;

        const preErrX = curOffX - (h.restMidX + h.plasticBendX);
        const preErrY = curOffY - (h.restMidY + h.plasticBendY);
        const preErrZ = curOffZ - (h.restMidZ + h.plasticBendZ);
        const preErrMag = Math.hypot(preErrX, preErrY, preErrZ);

        // Impact-eccentric buckling axis: blend actual transverse eccentric deflection (62%)
        // with stamped crush-initiator bead bias (38%) so offset & pole impacts kink asymmetrically
        if (preErrMag > 0.014) {
          const invPre = 1 / preErrMag;
          const bx = preErrX * invPre * 0.62 + h.buckleDirX * 0.38;
          const by = preErrY * invPre * 0.62 + h.buckleDirY * 0.38;
          const bz = preErrZ * invPre * 0.62 + h.buckleDirZ * 0.38;
          const bLen = Math.max(1e-5, Math.hypot(bx, by, bz));
          h.eccentricDirX = bx / bLen;
          h.eccentricDirY = by / bLen;
          h.eccentricDirZ = bz / bLen;
        }

        // Coupled P-M (Axial-Moment) thin-walled box-section plastic collapse interaction
        // + Kecman post-buckling moment softening + adjacent hinge load-shedding fatigue:
        // Phi = 0.72 * (N/N_cr)^2 + (M/M_p) >= 1 lowers bending moment required to hinge under compression
        const axialRatio = THREE.MathUtils.clamp(
          chordComp / Math.max(h.eulerCompressionRatio, 0.04),
          0,
          1.8
        );
        h.axialLoadRatio = axialRatio;
        const pmYieldReduction = Math.max(0.48, 1 - 0.45 * Math.min(1.1, axialRatio * axialRatio));
        const fatigueYieldScale = 1 - h.hingeFatigue * 0.42;
        const isSideOrPillarHit =
          (h.kind === 'side_sill' || h.kind === 'pillar_post') && (isLeftLateral || isRightLateral);
        const effectiveBendYieldM =
          h.bendYieldM * (isSideOrPillarHit ? 0.65 : 1.0) * pmYieldReduction * fatigueYieldScale;
        const momentRatio = preErrMag / Math.max(h.bendYieldM * (isSideOrPillarHit ? 0.65 : 1.0), 0.01);
        h.interactionValue = 0.72 * axialRatio * axialRatio + momentRatio;

        // Euler axial snap-through along live eccentric buckling axis (physically bounded kink increment)
        let plasticUpdated = false;
        const eulerTrigger = h.eulerCompressionRatio * (h.buckled ? 0.88 : 1.0) * fatigueYieldScale;
        if (!lockC && chordComp > eulerTrigger) {
          const eulerExcess = Math.min(0.14, chordComp - eulerTrigger);
          const kinkStep = eulerExcess * (h.buckled ? 0.052 : 0.036);
          h.plasticBendX += h.eccentricDirX * kinkStep;
          h.plasticBendY += h.eccentricDirY * kinkStep;
          h.plasticBendZ += h.eccentricDirZ * kinkStep;
          this.pos[oC] += h.eccentricDirX * kinkStep * 0.24;
          this.pos[oC + 1] += h.eccentricDirY * kinkStep * 0.24;
          this.pos[oC + 2] += h.eccentricDirZ * kinkStep * 0.24;
          plasticUpdated = true;
        }

        const errX = this.pos[oC] - midX - (h.restMidX + h.plasticBendX);
        const errY = this.pos[oC + 1] - midY - (h.restMidY + h.plasticBendY);
        const errZ = this.pos[oC + 2] - midZ - (h.restMidZ + h.plasticBendZ);
        const errMag = Math.hypot(errX, errY, errZ);

        // 3-point flexural plastic hinge yield (coupled to P-M yield surface & Kecman softening)
        let dBend = 0;
        if (errMag > effectiveBendYieldM) {
          const flexExcess = errMag - effectiveBendYieldM;
          const invErr = 1 / errMag;
          const bendRate = isSideOrPillarHit ? 0.64 : h.buckled ? 0.52 : 0.36;
          dBend = flexExcess * bendRate;

          h.plasticBendX += errX * invErr * dBend;
          h.plasticBendY += errY * invErr * dBend;
          h.plasticBendZ += errZ * invErr * dBend;
          plasticUpdated = true;

          // Flexural plastic hinge work (scaled by Kecman post-buckling resistance & bounded by KE budget)
          const hingeStiff = 1 / Math.max(h.bendCompliance, 1e-6);
          let bendWork = hingeStiff * 14 * h.kecmanResistance * effectiveBendYieldM * dBend;
          if (Number.isFinite(this.remainingPlasticBudgetJ)) {
            bendWork = Math.min(bendWork, Math.max(0, this.remainingPlasticBudgetJ));
            this.remainingPlasticBudgetJ = Math.max(0, this.remainingPlasticBudgetJ - bendWork);
          }
          stepPlasticEnergy += bendWork;
        }

        if (plasticUpdated) {
          const maxBend =
            h.kind === 'firewall_cross' || h.kind === 'floor_cross' || h.kind === 'roof_bow'
              ? 0.18
              : 0.26;
          const pMag = Math.hypot(h.plasticBendX, h.plasticBendY, h.plasticBendZ);
          if (pMag > maxBend) {
            const sc = maxBend / pMag;
            h.plasticBendX *= sc;
            h.plasticBendY *= sc;
            h.plasticBendZ *= sc;
          }

          const curPlasticMag = Math.hypot(h.plasticBendX, h.plasticBendY, h.plasticBendZ);
          h.buckleRatio = Math.min(1.5, curPlasticMag / Math.max(h.buckleThresholdM, 0.05));
          const geomPlasticAngle = Math.min(
            75,
            THREE.MathUtils.radToDeg(2 * Math.atan2(curPlasticMag, Math.max(h.restSpan * 0.5, 0.18)))
          );
          if (geomPlasticAngle > h.plasticAngleDeg) h.plasticAngleDeg = geomPlasticAngle;
          // Kecman thin-walled box-section post-buckling moment softening law
          h.kecmanResistance = Math.max(0.32, 1 - 0.58 * Math.sqrt(h.plasticAngleDeg / 38));

          if (h.buckleRatio >= 1.0 && !h.buckled) {
            h.buckled = true;
            buckledCrossmembersOut.push(h.label);
            // Couple plastic hinge buckling directly into constituent chord beams (Stage 2 softening)
            if (h.beamA >= 0) {
              const bmA = this.beams[h.beamA];
              if (!bmA.broken) {
                bmA.buckled = true;
                if (bmA.stage < 2) bmA.stage = 2;
                bmA.fatigueDamage = Math.min(0.72, bmA.fatigueDamage + 0.12);
              }
            }
            if (h.beamB >= 0) {
              const bmB = this.beams[h.beamB];
              if (!bmB.broken) {
                bmB.buckled = true;
                if (bmB.stage < 2) bmB.stage = 2;
                bmB.fatigueDamage = Math.min(0.72, bmB.fatigueDamage + 0.12);
              }
            }
            // Crossmember-to-rail load-shedding cascade: shed bounded flexural fatigue to connected hinges
            for (let ci = 0; ci < h.coupledHinges.length; ci++) {
              const adj = this.crossmembers[h.coupledHinges[ci]];
              if (
                isNodeLocked(this.nodes[adj.left]) &&
                isNodeLocked(this.nodes[adj.center]) &&
                isNodeLocked(this.nodes[adj.right])
              ) {
                continue;
              }
              adj.hingeFatigue = Math.min(0.55, adj.hingeFatigue + 0.22);
              adj.cascaded = true;
            }
            // Localized crossmember buckling concentrates high cohesive weld shear at the hinge apex
            if (!ndC.isCoreAnchor) this.nodeTearDamage[h.center] += 0.38;
          } else if (h.buckleRatio > 0.55 && dBend > 0 && !ndC.isCoreAnchor) {
            this.nodeTearDamage[h.center] += dBend * 0.65;
          }
        }

        // XPBD 3-point bending restoration constraint (Kecman post-buckling compliance softening)
        if (errMag > 1e-5) {
          const wL = lockL ? 0 : ndL.invMass;
          const wC = lockC ? 0 : ndC.invMass;
          const wR = lockR ? 0 : ndR.invMass;
          const kecmanMult = h.buckled
            ? Math.min(3.8, h.postBuckleSoftening / Math.max(0.4, h.kecmanResistance))
            : 1 / Math.max(0.65, h.kecmanResistance);
          const effBendAlpha = h.bendCompliance * kecmanMult * invDtSq;
          const bendDenom = wC + 0.25 * (wL + wR) + effBendAlpha;
          if (bendDenom > 1e-9) {
            const kCorr = (isSideOrPillarHit ? 0.14 : 0.24) / bendDenom;
            if (!lockC) {
              this.pos[oC] -= errX * kCorr * wC;
              this.pos[oC + 1] -= errY * kCorr * wC;
              this.pos[oC + 2] -= errZ * kCorr * wC;
            }
            if (!lockL) {
              this.pos[oL] += errX * kCorr * 0.5 * wL;
              this.pos[oL + 1] += errY * kCorr * 0.5 * wL;
              this.pos[oL + 2] += errZ * kCorr * 0.5 * wL;
            }
            if (!lockR) {
              this.pos[oR] += errX * kCorr * 0.5 * wR;
              this.pos[oR + 1] += errY * kCorr * 0.5 * wR;
              this.pos[oR + 2] += errZ * kCorr * 0.5 * wR;
            }
          }
        }
      }

      // 2c. 2-Phase Cohesive Per-Node Tear Limits, Discrete Spot-Weld Popping & Seam-Aware Zipper
      for (let i = 0; i < this.nodes.length; i++) {
        if (this.nodeTorn[i] === 1) continue;
        const nd = this.nodes[i];
        if (isNodeLocked(nd)) continue;

        const inc = this.nodeIncidentBeams[i];
        let brokenInc = 0;
        for (let k = 0; k < inc.length; k++) {
          if (this.beams[inc[k]].broken) brokenInc++;
        }

        const o = i * 3;
        const rx = this.pos[o] - nd.restX;
        const ry = this.pos[o + 1] - nd.restY;
        const rz = this.pos[o + 2] - nd.restZ;
        const disp = Math.hypot(rx, ry, rz);

        // Directional resultant tensile/shear imbalance contributes cohesive tear work
        const pfx = this.nodePullForce[o];
        const pfy = this.nodePullForce[o + 1];
        const pfz = this.nodePullForce[o + 2];
        const pullMag = Math.hypot(pfx, pfy, pfz);
        if (pullMag > 0.35 && disp > 0.08) {
          this.nodeTearDamage[i] += Math.min(0.11, (pullMag - 0.35) * 0.042);
        }

        const brokenFrac = nd.incidentBeamCount > 0 ? brokenInc / nd.incidentBeamCount : 0;
        const progress = Math.min(1.5, this.nodeTearDamage[i] / Math.max(nd.tearLimit, 0.2));
        this.nodeTearProgress[i] = progress;
        const weldInt = THREE.MathUtils.clamp(1 - progress * 0.88 - brokenFrac * 0.42, 0, 1);
        this.nodeSpotWeldIntegrity[i] = weldInt;

        // Discrete spot-weld popping: as cohesive damage crosses weld thresholds, pop individual welds
        if (nd.spotWeldsTotal > 0 && disp > 0.06) {
          const targetWelds = Math.min(
            nd.spotWeldsTotal,
            Math.max(0, Math.ceil(weldInt * nd.spotWeldsTotal - 0.02))
          );
          if (targetWelds < this.nodeSpotWeldsRemaining[i]) {
            const poppedNow = this.nodeSpotWeldsRemaining[i] - targetWelds;
            this.nodeSpotWeldsRemaining[i] = targetWelds;
            for (let k = 0; k < inc.length; k++) {
              const bm = this.beams[inc[k]];
              if (bm.broken || bm.role === 'safety_cell' || bm.role === 'firewall') continue;
              bm.fatigueDamage = Math.min(0.72, bm.fatigueDamage + 0.04 * poppedNow);
            }
          }
        }

        // Phase 1: Partial spot-weld unzipping weakens adjacent non-safety-cell seam links progressively
        if (weldInt < 0.55 && disp > 0.09) {
          for (let k = 0; k < inc.length; k++) {
            const bm = this.beams[inc[k]];
            if (bm.broken || bm.role === 'safety_cell' || bm.role === 'firewall') continue;
            bm.fatigueDamage = Math.min(0.72, bm.fatigueDamage + 0.012);
          }
        }

        const zipperThresholdHit =
          nd.incidentBeamCount >= 3 && brokenFrac >= 0.58 && disp > 0.14;
        const cohesiveLimitHit = this.nodeTearDamage[i] >= nd.tearLimit && disp > 0.12;

        // Phase 2: Full cohesive node tear + seam-aware directional spot-weld zipper cascade
        if (cohesiveLimitHit || zipperThresholdHit) {
          this.nodeTorn[i] = 1;
          this.nodeTearProgress[i] = Math.max(1.0, progress);
          this.nodeSpotWeldIntegrity[i] = 0;
          this.nodeSpotWeldsRemaining[i] = 0;
          newlyTornNodes++;
          tornZonesOut.push(nd.zone);

          // Push modest organic seam-tear stress into the torn panel component (door-isolated on front/rear hits)
          const tearCompDamp =
            (isFrontalLoad || isRearLoad) && nd.component.startsWith('door') ? 0.04 : 1.0;
          stressAccum[nd.component] = (stressAccum[nd.component] ?? 0) + 6.5 * tearCompDamp;

          // Capture physical outward seam-peel vector blending displacement & net pull vector
          const dirLen = Math.max(1e-4, Math.hypot(rx, ry, rz));
          let tdx = rx / dirLen;
          let tdy = ry / dirLen;
          let tdz = rz / dirLen;
          if (pullMag > 0.15) {
            const invP = 1 / pullMag;
            tdx = tdx * 0.65 + pfx * invP * 0.35;
            tdy = tdy * 0.65 + pfy * invP * 0.35;
            tdz = tdz * 0.65 + pfz * invP * 0.35;
            const tl = Math.max(1e-4, Math.hypot(tdx, tdy, tdz));
            tdx /= tl;
            tdy /= tl;
            tdz /= tl;
          }
          this.nodeTearDir[o] = tdx;
          this.nodeTearDir[o + 1] = tdy;
          this.nodeTearDir[o + 2] = tdz;

          // Spot-weld zipper propagation: sever strained incident beams & prioritize same-panel/same-zone seam neighbors
          for (let k = 0; k < inc.length; k++) {
            const bm = this.beams[inc[k]];
            if (bm.broken) continue;
            if (bm.role === 'safety_cell' || bm.role === 'firewall') {
              bm.fatigueDamage = Math.min(0.72, bm.fatigueDamage + 0.18);
              continue;
            }
            const effBreak = bm.breakStrain * (1 - bm.fatigueDamage * 0.36);
            const otherIdx = bm.a === i ? bm.b : bm.a;
            const otherNd = this.nodes[otherIdx];
            const shouldSever =
              bm.plasticStrain > effBreak * 0.56 ||
              (bm.role === 'mount_link' && bm.stress > 0.8) ||
              (bm.role === 'crash_box' && bm.stage >= 2);
            if (shouldSever) {
              newlyBrokenBeams += this.fractureBeam(bm, brokenMountsOut, brokenBreakGroupsOut);
            } else {
              bm.fatigueDamage = Math.min(0.72, bm.fatigueDamage + 0.24);
            }
            // Seam-aware directional zipper transfer: prioritize neighbors along same panel/zone seam
            if (
              !isNodeLocked(otherNd) &&
              this.nodeTorn[otherIdx] === 0 &&
              (bm.stress > 0.55 || bm.stage >= 2 || shouldSever) &&
              Math.abs(otherNd.station - nd.station) <= 1
            ) {
              const sameSeam = otherNd.component === nd.component || otherNd.zone === nd.zone;
              const transferShare = sameSeam ? 0.3 : 0.18;
              this.nodeTearDamage[otherIdx] += transferShare * otherNd.tearLimit;
            }
          }
        }
      }

      // 2d. Post-hinge anti-rubber tensile stretch enforcement pass (prevents buckling kicks from
      //     over-stretching intact structural beams beyond material ductility limits)
      for (let bi = 0; bi < this.beams.length; bi++) {
        const beam = this.beams[bi];
        if (beam.broken || beam.beamType === 'support_stop') continue;
        const maxPhysDist = beam.initialLength * STRUCTURAL_MATERIALS[beam.material].maxTensileStretch;
        const oa = beam.a * 3;
        const ob = beam.b * 3;
        const dx = this.pos[ob] - this.pos[oa];
        const dy = this.pos[ob + 1] - this.pos[oa + 1];
        const dz = this.pos[ob + 2] - this.pos[oa + 2];
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq <= maxPhysDist * maxPhysDist) continue;
        const dist = Math.sqrt(distSq);
        const ndA = this.nodes[beam.a];
        const ndB = this.nodes[beam.b];
        const lockA = isNodeLocked(ndA);
        const lockB = isNodeLocked(ndB);
        const wA = lockA ? 0 : ndA.invMass;
        const wB = lockB ? 0 : ndB.invMass;
        const wSum = wA + wB;
        if (wSum < 1e-9) continue;
        const corr = (dist - maxPhysDist) / (dist * wSum);
        if (!lockA) {
          this.pos[oa] += dx * corr * wA;
          this.pos[oa + 1] += dy * corr * wA;
          this.pos[oa + 2] += dz * corr * wA;
        }
        if (!lockB) {
          this.pos[ob] -= dx * corr * wB;
          this.pos[ob + 1] -= dy * corr * wB;
          this.pos[ob + 2] -= dz * corr * wB;
        }
      }

      // 3. Derive damped velocities from XPBD displacement with firewall wave attenuation
      const invDt = 1 / dt;
      const baseDamp = this.substepDamping;
      const waveIsolationDamp = this.beamTiers.longitudinalWaveIsolationDamping;
      for (let i = 0; i < this.nodes.length; i++) {
        const nd = this.nodes[i];
        const o = i * 3;
        const isolateWave =
          (isFrontalLoad && (nd.station <= 3 || nd.zone === 'left_side' || nd.zone === 'right_side')) ||
          (isRearLoad && (nd.station >= 3 || nd.zone === 'left_side' || nd.zone === 'right_side'));
        const damp = isolateWave ? waveIsolationDamp : baseDamp;
        let vx = (this.pos[o] - this.prevPos[o]) * invDt * damp;
        let vy = (this.pos[o + 1] - this.prevPos[o + 1]) * invDt * damp;
        let vz = (this.pos[o + 2] - this.prevPos[o + 2]) * invDt * damp;
        const spd = Math.hypot(vx, vy, vz);
        if (spd > 38) {
          const sc = 38 / spd;
          vx *= sc;
          vy *= sc;
          vz *= sc;
        }
        this.vel[o] = vx;
        this.vel[o + 1] = vy;
        this.vel[o + 2] = vz;
      }
    }

    // Track cumulative peak intrusion depth & plastic energy
    for (let i = 0; i < this.nodes.length; i++) {
      const nd = this.nodes[i];
      const o = i * 3;
      const d = Math.hypot(
        this.pos[o] - nd.restX,
        this.pos[o + 1] - nd.restY,
        this.pos[o + 2] - nd.restZ
      );
      if (d > this.maxIntrusionM) this.maxIntrusionM = d;
    }

    this.totalPlasticEnergyJ += stepPlasticEnergy;
    return { plasticEnergyJ: stepPlasticEnergy, newlyBrokenBeams, newlyTornNodes };
  }

  /**
   * Continuous physical-time XPBD structural evolution (240 Hz internal substeps per 60 Hz frame).
   * During an active crash pulse, metal rails buckle, yield, fatigue, and fracture progressively
   * across physical time; afterwards, residual elastic vibration damps cleanly to rest.
   */
  public stepContinuous(fixedDt: number, forceSync = false) {
    const dt = Math.min(Math.max(fixedDt, 1 / 240), 1 / 30);

    // Measure current nodal kinetic energy
    let kinetic = 0;
    for (let i = 0; i < this.vel.length; i++) {
      kinetic += this.vel[i] * this.vel[i];
    }

    if (this.activeLoadTimer > 0 && kinetic > 0.002) {
      // Active crash crush pulse: run 4 deterministic 240 Hz structural XPBD substeps
      const substeps = 4;
      const subDt = dt / substeps;
      const res = this.solveStructuralSubsteps(
        substeps,
        subDt,
        3,
        this.pendingStressDelta,
        this.pendingBrokenMounts,
        this.pendingBrokenBreakGroups,
        this.pendingBuckledCrossmembers,
        this.pendingTornZones
      );
      this.pendingPlasticEnergyJ += res.plasticEnergyJ;
      this.pendingBrokenBeams += res.newlyBrokenBeams;
      this.pendingTornNodes += res.newlyTornNodes;
      this.activeLoadTimer = Math.max(0, this.activeLoadTimer - dt);
      if (this.activeLoadTimer <= 0) {
        this.activeLoadMode = 'none';
      }
      this.dirtyVisuals = true;
    } else {
      if (this.activeLoadTimer > 0) {
        this.activeLoadTimer = Math.max(0, this.activeLoadTimer - dt);
        if (this.activeLoadTimer <= 0) this.activeLoadMode = 'none';
      }

      // Elastic ring-down settling with zero-jitter deadband cutoff
      const decay = Math.exp(-this.settlingDecay * dt);
      const epsSq = this.velStopEps * this.velStopEps;
      let postKinetic = 0;
      for (let i = 0; i < this.vel.length; i++) {
        const v = this.vel[i] * decay;
        if (v * v < epsSq) {
          this.vel[i] = 0;
        } else {
          this.vel[i] = v;
          postKinetic += v * v;
        }
      }

      if (postKinetic > 0.0004) {
        const settleDt = Math.min(dt, 1 / 60);
        for (let i = 0; i < this.nodes.length; i++) {
          if (this.nodes[i].isCoreAnchor) continue;
          const o = i * 3;
          this.pos[o] += this.vel[o] * settleDt * 0.22;
          this.pos[o + 1] += this.vel[o + 1] * settleDt * 0.22;
          this.pos[o + 2] += this.vel[o + 2] * settleDt * 0.22;
        }

        const invDtSq = 1 / (settleDt * settleDt);
        for (let iter = 0; iter < this.relaxIters; iter++) {
          for (let bi = 0; bi < this.beams.length; bi++) {
            const beam = this.beams[bi];
            if (beam.broken || beam.beamType === 'support_stop') continue;
            const oa = beam.a * 3;
            const ob = beam.b * 3;
            const dx = this.pos[ob] - this.pos[oa];
            const dy = this.pos[ob + 1] - this.pos[oa + 1];
            const dz = this.pos[ob + 2] - this.pos[oa + 2];
            const dist = Math.hypot(dx, dy, dz);
            if (dist < 1e-5) continue;

            const C = dist - beam.restLength;
            const wa = this.nodes[beam.a].invMass;
            const wb = this.nodes[beam.b].invMass;
            const matProps = STRUCTURAL_MATERIALS[beam.material];
            const stageComplianceMult = beam.bottomedOut
              ? 0.24
              : beam.stage === 3
              ? matProps.neckingComplianceMult
              : beam.stage === 2
              ? matProps.postBuckleComplianceMult
              : 1.0;
            const denom = wa + wb + beam.compliance * stageComplianceMult * invDtSq;
            if (denom < 1e-9) continue;

            const corr = ((-C / denom) * 0.35) / dist;
            const px = dx * corr;
            const py = dy * corr;
            const pz = dz * corr;
            if (!this.nodes[beam.a].isCoreAnchor) {
              this.pos[oa] -= px * wa;
              this.pos[oa + 1] -= py * wa;
              this.pos[oa + 2] -= pz * wa;
            }
            if (!this.nodes[beam.b].isCoreAnchor) {
              this.pos[ob] += px * wb;
              this.pos[ob + 1] += py * wb;
              this.pos[ob + 2] += pz * wb;
            }
          }
        }
        this.dirtyVisuals = true;
      }
    }

    if (this.dirtyVisuals || forceSync) {
      this.syncMeshes();
      this.updateDebugVisuals();
      this.dirtyVisuals = false;
    }
  }

  /** Backward-compatible alias for stepContinuous(dt, forceSync). */
  public stepSettling(dt: number, forceSync = false) {
    this.stepContinuous(dt, forceSync);
  }

  /** Consumes incremental structural stress, buckled crossmember & node-tear events accumulated during stepContinuous(). */
  public consumeContinuousDamageReport(): ContinuousDamageReport {
    const report: ContinuousDamageReport = {
      plasticEnergyJ: this.pendingPlasticEnergyJ,
      newlyBrokenBeams: this.pendingBrokenBeams,
      newlyBrokenMounts: this.pendingBrokenMounts.slice(),
      newlyBrokenBreakGroups: this.pendingBrokenBreakGroups.slice(),
      newlyBuckledCrossmembers: this.pendingBuckledCrossmembers.slice(),
      newlyTornNodes: this.pendingTornNodes,
      newlyTornZones: this.pendingTornZones.slice(),
      componentStressDelta: this.pendingStressDelta,
      activeLoadMode: this.activeLoadMode,
    };
    this.pendingPlasticEnergyJ = 0;
    this.pendingBrokenBeams = 0;
    this.pendingBrokenMounts.length = 0;
    this.pendingBrokenBreakGroups.length = 0;
    this.pendingBuckledCrossmembers.length = 0;
    this.pendingTornNodes = 0;
    this.pendingTornZones.length = 0;
    this.pendingStressDelta = {};
    return report;
  }

  public getBrokenMounts(): ReadonlySet<MountTarget> {
    return this.brokenMounts;
  }

  public getBrokenBreakGroups(): BreakGroupId[] {
    return Array.from(this.brokenBreakGroups);
  }

  public getBrokenBeamsCount(): number {
    let broken = 0;
    for (let i = 0; i < this.beams.length; i++) {
      if (this.beams[i].broken) broken++;
    }
    return broken;
  }

  public getTotalBeamsCount(): number {
    return this.beams.length;
  }

  public getBuckledCrossmembersCount(): number {
    let count = 0;
    for (let i = 0; i < this.crossmembers.length; i++) {
      if (this.crossmembers[i].buckled) count++;
    }
    return count;
  }

  public getTotalCrossmembersCount(): number {
    return this.crossmembers.length;
  }

  public getTornNodesCount(): number {
    let count = 0;
    for (let i = 0; i < this.nodeTorn.length; i++) {
      if (this.nodeTorn[i] === 1) count++;
    }
    return count;
  }

  public getTotalNodesCount(): number {
    return this.nodes.length;
  }

  public getPeakDeformationStage(): 'Elastic' | 'Yield' | 'Buckling' | 'Tearing' {
    let maxStage: PlasticStage = 0;
    for (let i = 0; i < this.nodeTorn.length; i++) {
      if (this.nodeTorn[i] === 1) return 'Tearing';
    }
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      if (b.broken || b.stage === 3) return 'Tearing';
      if (b.stage > maxStage) maxStage = b.stage;
    }
    if (maxStage < 2) {
      for (let i = 0; i < this.crossmembers.length; i++) {
        if (this.crossmembers[i].buckled) return 'Buckling';
      }
    }
    return maxStage === 2 ? 'Buckling' : maxStage === 1 ? 'Yield' : 'Elastic';
  }

  public getStageBeamCounts(): {
    elastic: number;
    yield: number;
    buckling: number;
    necking: number;
    broken: number;
    bottomedOut: number;
  } {
    let elastic = 0;
    let yieldCnt = 0;
    let buckling = 0;
    let necking = 0;
    let broken = 0;
    let bottomedOut = 0;
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      if (b.beamType === 'support_stop') {
        if (b.supportEngaged) bottomedOut++;
        continue;
      }
      if (b.bottomedOut && !b.broken) bottomedOut++;
      if (b.broken) broken++;
      else if (b.stage === 3) necking++;
      else if (b.stage === 2 || b.buckled) buckling++;
      else if (b.stage === 1) yieldCnt++;
      else elastic++;
    }
    return { elastic, yield: yieldCnt, buckling, necking, broken, bottomedOut };
  }

  public getAccordionFoldsCount(): number {
    let sum = 0;
    for (let i = 0; i < this.beams.length; i++) {
      sum += this.beams[i].accordionFoldCount;
    }
    return sum;
  }

  public getEngagedSupportStopsCount(): number {
    let count = 0;
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      if (b.beamType === 'support_stop' && b.everEngagedSupport) count++;
    }
    return count;
  }

  public getPoppedSpotWeldsCount(): number {
    let popped = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const total = this.nodes[i].spotWeldsTotal;
      if (total > 0) popped += Math.max(0, total - this.nodeSpotWeldsRemaining[i]);
    }
    return popped;
  }

  public getTotalSpotWeldsCount(): number {
    return this.totalSpotWelds;
  }

  public getCascadedHingesCount(): number {
    let count = 0;
    for (let i = 0; i < this.crossmembers.length; i++) {
      if (this.crossmembers[i].cascaded) count++;
    }
    return count;
  }

  public getPeakKecmanSofteningPct(): number {
    let maxSoft = 0;
    for (let i = 0; i < this.crossmembers.length; i++) {
      const soft = Math.round((1 - this.crossmembers[i].kecmanResistance) * 100);
      if (soft > maxSoft) maxSoft = soft;
    }
    return maxSoft;
  }

  public getMaxCrossmemberBuckleDeg(): number {
    let maxDeg = 0;
    for (let i = 0; i < this.crossmembers.length; i++) {
      const h = this.crossmembers[i];
      const deg = Math.max(h.plasticAngleDeg, h.buckled ? h.bendAngleDeg : 0);
      if (deg > maxDeg) maxDeg = deg;
    }
    return Number(maxDeg.toFixed(1));
  }

  public getAverageSpotWeldIntegrityPct(): number {
    let count = 0;
    let sum = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      if (this.nodes[i].isCoreAnchor) continue;
      count++;
      sum += this.nodeSpotWeldIntegrity[i];
    }
    if (count === 0) return 100;
    return Math.round((sum / count) * 100);
  }

  public getUnzippingNodesCount(): number {
    let count = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      if (this.nodeTorn[i] === 0 && this.nodeSpotWeldIntegrity[i] < 0.55) count++;
    }
    return count;
  }

  public getMountIntegrityPct(target: MountTarget): number {
    let total = 0;
    let score = 0;
    for (const b of this.beams) {
      if (b.mountTarget !== target) continue;
      total++;
      if (b.broken) continue;
      const loss = Math.min(1, b.plasticStrain / Math.max(b.breakStrain, 0.1));
      score += (1 - loss * 0.85) * (1 - b.fatigueDamage * 0.35);
    }
    if (total === 0) return 100;
    return Math.round((score / total) * 100);
  }

  public getAverageFatigueDamage(): number {
    if (this.beams.length === 0) return 0;
    let sum = 0;
    let count = 0;
    for (const b of this.beams) {
      if (b.beamType === 'support_stop') continue;
      sum += b.fatigueDamage;
      count++;
    }
    return count > 0 ? sum / count : 0;
  }

  public getMaxBeamStretchRatio(): number {
    let maxRatio = 1.0;
    for (const b of this.beams) {
      if (b.broken || b.beamType === 'support_stop') continue;
      const oa = b.a * 3;
      const ob = b.b * 3;
      const dist = Math.hypot(
        this.pos[ob] - this.pos[oa],
        this.pos[ob + 1] - this.pos[oa + 1],
        this.pos[ob + 2] - this.pos[oa + 2]
      );
      const ratio = dist / Math.max(b.initialLength, 1e-4);
      if (ratio > maxRatio) maxRatio = ratio;
    }
    return maxRatio;
  }

  /**
   * Apply inverse-distance weighted node displacements, deterministic sheet-metal accordion
   * folding creases, frontal hood V-fold buckling, and per-vertex aDamage abrasion channels
   * to all bound body panel meshes.
   */
  public syncMeshes() {
    // Reuse pre-allocated node delta, buckling & tear buffers (zero per-frame GC)
    const n = this.nodes.length;
    const dxArr = this.dxArr;
    const dyArr = this.dyArr;
    const dzArr = this.dzArr;
    const nodeDamage = this.nodeDamage;
    const nodeBeamStrain = this.nodeBeamStrain;
    const nodeBuckleFactor = this.nodeBuckleFactor;
    const nodeBuckleDir = this.nodeBuckleDir;
    const nodeTorn = this.nodeTorn;
    const nodeTearDir = this.nodeTearDir;
    const nodeBrokenCount = this.nodeBrokenCount;
    nodeBeamStrain.fill(0);
    nodeBuckleFactor.fill(0);
    nodeBuckleDir.fill(0);
    nodeBrokenCount.fill(0);

    // Accumulate max plastic beam strain, Stage 2 buckling intensity & fractured link count per node
    for (let bi = 0; bi < this.beams.length; bi++) {
      const b = this.beams[bi];
      if (b.beamType === 'support_stop') continue;
      const s = b.broken ? 1.0 : Math.min(1.0, b.plasticStrain / Math.max(b.breakStrain * 0.72, 0.08));
      if (s > nodeBeamStrain[b.a]) nodeBeamStrain[b.a] = s;
      if (s > nodeBeamStrain[b.b]) nodeBeamStrain[b.b] = s;
      if (b.buckled) {
        const bf = Math.min(1.0, b.peakCompressionStrain * 4.5);
        if (bf > nodeBuckleFactor[b.a]) nodeBuckleFactor[b.a] = bf;
        if (bf > nodeBuckleFactor[b.b]) nodeBuckleFactor[b.b] = bf;
      }
      if (b.broken) {
        if (nodeBrokenCount[b.a] < 255) nodeBrokenCount[b.a]++;
        if (nodeBrokenCount[b.b] < 255) nodeBrokenCount[b.b]++;
      }
    }

    // Propagate localized crossmember, rail & pillar plastic hinge kinks and directional axes
    for (let hi = 0; hi < this.crossmembers.length; hi++) {
      const h = this.crossmembers[hi];
      const angleFactor = h.plasticAngleDeg / 18;
      const ratio = Math.max(h.buckleRatio, angleFactor);
      if (ratio <= 0.08) continue;
      const centerB = Math.min(1.5, ratio);
      const flankB = centerB * 0.45;
      if (centerB > nodeBuckleFactor[h.center]) nodeBuckleFactor[h.center] = centerB;
      if (flankB > nodeBuckleFactor[h.left]) nodeBuckleFactor[h.left] = flankB;
      if (flankB > nodeBuckleFactor[h.right]) nodeBuckleFactor[h.right] = flankB;
      const oC = h.center * 3;
      const oL = h.left * 3;
      const oR = h.right * 3;
      nodeBuckleDir[oC] += h.eccentricDirX * centerB;
      nodeBuckleDir[oC + 1] += h.eccentricDirY * centerB;
      nodeBuckleDir[oC + 2] += h.eccentricDirZ * centerB;
      nodeBuckleDir[oL] += h.eccentricDirX * flankB;
      nodeBuckleDir[oL + 1] += h.eccentricDirY * flankB;
      nodeBuckleDir[oL + 2] += h.eccentricDirZ * flankB;
      nodeBuckleDir[oR] += h.eccentricDirX * flankB;
      nodeBuckleDir[oR + 1] += h.eccentricDirY * flankB;
      nodeBuckleDir[oR + 2] += h.eccentricDirZ * flankB;
    }

    for (let i = 0; i < n; i++) {
      const nd = this.nodes[i];
      const o = i * 3;
      const dx = this.pos[o] - nd.restX;
      const dy = this.pos[o + 1] - nd.restY;
      const dz = this.pos[o + 2] - nd.restZ;
      dxArr[i] = dx;
      dyArr[i] = dy;
      dzArr[i] = dz;
      const disp = Math.hypot(dx, dy, dz);
      // Geometric gate ensures Replay scrubbing back to pristine frames cleanly clears post-crash
      // creases & torn-seam peel while preserving full fidelity on all live deformed nodes (disp >= 4.5 cm)
      const geomGate = Math.min(1.0, disp / 0.045);
      nodeBuckleFactor[i] *= geomGate;
      const bdLen = Math.hypot(nodeBuckleDir[o], nodeBuckleDir[o + 1], nodeBuckleDir[o + 2]);
      if (bdLen > 1e-4) {
        const invBd = geomGate / bdLen;
        nodeBuckleDir[o] *= invBd;
        nodeBuckleDir[o + 1] *= invBd;
        nodeBuckleDir[o + 2] *= invBd;
      }
      const dispDmg = Math.min(1.0, disp / 0.22);
      const tearBoost = nodeTorn[i] === 1 ? 0.96 * geomGate : 0;
      nodeDamage[i] = Math.min(1.0, Math.max(dispDmg, nodeBeamStrain[i] * 0.92 * geomGate, tearBoost));
    }

    for (const entry of this.boundMeshes) {
      if (entry.detached) continue;
      const posAttr = entry.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const out = posAttr.array as Float32Array;
      const dmgOut = entry.damageAttr.array as Float32Array;
      const base = entry.basePositions;
      const baseN = entry.baseNormals;
      const phaseArr = entry.creasePhase;
      const hoodArr = entry.hoodFoldFactor;
      const nIdx = entry.nodeIndices;
      const nW = entry.nodeWeights;
      const vCount = entry.vertexCount;
      const isGlass = entry.componentId === 'windshield' || entry.componentId === 'sideWindows';
      const isHood = entry.componentId === 'hood';
      const isTrunk = entry.componentId === 'trunk';

      for (let v = 0; v < vCount; v++) {
        const b4 = v * 4;
        const i0 = nIdx[b4];
        const i1 = nIdx[b4 + 1];
        const i2 = nIdx[b4 + 2];
        const i3 = nIdx[b4 + 3];
        const w0 = nW[b4];
        const w1 = nW[b4 + 1];
        const w2 = nW[b4 + 2];
        const w3 = nW[b4 + 3];

        const ddx = dxArr[i0] * w0 + dxArr[i1] * w1 + dxArr[i2] * w2 + dxArr[i3] * w3;
        const ddy = dyArr[i0] * w0 + dyArr[i1] * w1 + dyArr[i2] * w2 + dyArr[i3] * w3;
        const ddz = dzArr[i0] * w0 + dzArr[i1] * w1 + dzArr[i2] * w2 + dzArr[i3] * w3;

        const interpDmg =
          nodeDamage[i0] * w0 +
          nodeDamage[i1] * w1 +
          nodeDamage[i2] * w2 +
          nodeDamage[i3] * w3;
        const localBroken =
          nodeBrokenCount[i0] * w0 +
          nodeBrokenCount[i1] * w1 +
          nodeBrokenCount[i2] * w2 +
          nodeBrokenCount[i3] * w3;
        const localBuckle =
          nodeBuckleFactor[i0] * w0 +
          nodeBuckleFactor[i1] * w1 +
          nodeBuckleFactor[i2] * w2 +
          nodeBuckleFactor[i3] * w3;
        const localTear =
          nodeTorn[i0] * w0 +
          nodeTorn[i1] * w1 +
          nodeTorn[i2] * w2 +
          nodeTorn[i3] * w3;

        const localDisp = Math.hypot(ddx, ddy, ddz);
        const dmg = Math.min(
          1.0,
          Math.max(interpDmg, localDisp * 3.4, localTear > 0.2 ? 0.86 + localTear * 0.14 : 0)
        );
        dmgOut[v] = dmg;

        const v3 = v * 3;
        let fx = base[v3] + ddx;
        let fy = base[v3 + 1] + ddy;
        let fz = base[v3 + 2] + ddz;

        // Multi-stage sheet-metal accordion creasing, anisotropic crossmember V-kink buckling & torn-seam peel
        if (!isGlass && dmg > 0.06) {
          const brokenAmp = 1 + Math.min(0.65, localBroken * 0.22);
          const buckleAmp = 1 + Math.min(0.55, localBuckle * 0.42);
          const foldStrength = Math.min(0.092, (dmg - 0.06) * 0.072 * brokenAmp * buckleAmp);
          const ph = phaseArr[v];
          // Sharp triangular sheet-metal kink harmonics (realistic stamped steel creases, not rubber waves)
          const s1 = Math.sin(ph);
          const s2 = Math.sin(ph * 2.17 + 1.1);
          const s3 = Math.sin(ph * 4.05 + 2.4);
          const creaseWave =
            (Math.abs(s1) * 1.48 - 0.74) +
            (Math.abs(s2) * 0.58 - 0.29) +
            (Math.abs(s3) * 0.26 - 0.13);
          const nx = baseN[v3];
          const ny = baseN[v3 + 1];
          const nz = baseN[v3 + 2];
          fx += nx * creaseWave * foldStrength;
          fy += ny * creaseWave * foldStrength;
          fz += nz * creaseWave * foldStrength;

          // Anisotropic localized crossmember/rail plastic hinge V-kink ridge (aligned to buckled axis)
          if (localBuckle > 0.28) {
            const kinkMag = Math.min(0.044, (localBuckle - 0.28) * 0.036);
            const vRidge = 1 - Math.abs(Math.sin(ph * 0.85)) * 1.65;
            const bdx =
              nodeBuckleDir[i0 * 3] * w0 +
              nodeBuckleDir[i1 * 3] * w1 +
              nodeBuckleDir[i2 * 3] * w2 +
              nodeBuckleDir[i3 * 3] * w3;
            const bdy =
              nodeBuckleDir[i0 * 3 + 1] * w0 +
              nodeBuckleDir[i1 * 3 + 1] * w1 +
              nodeBuckleDir[i2 * 3 + 1] * w2 +
              nodeBuckleDir[i3 * 3 + 1] * w3;
            const bdz =
              nodeBuckleDir[i0 * 3 + 2] * w0 +
              nodeBuckleDir[i1 * 3 + 2] * w1 +
              nodeBuckleDir[i2 * 3 + 2] * w2 +
              nodeBuckleDir[i3 * 3 + 2] * w3;
            fx += (nx * 0.55 + bdx * 0.45) * vRidge * kinkMag;
            fy += (ny * 0.55 + bdy * 0.45) * vRidge * kinkMag;
            fz += (nz * 0.55 + bdz * 0.45) * vRidge * kinkMag;
          }

          // Bounded jagged seam peel at torn cohesive joints (nodeTorn === 1)
          if (localTear > 0.22) {
            const tearMag = Math.min(0.038, (localTear - 0.22) * 0.048);
            const jagged = Math.abs(s3) - 0.35;
            const tdx =
              nodeTearDir[i0 * 3] * w0 +
              nodeTearDir[i1 * 3] * w1 +
              nodeTearDir[i2 * 3] * w2 +
              nodeTearDir[i3 * 3] * w3;
            const tdy =
              nodeTearDir[i0 * 3 + 1] * w0 +
              nodeTearDir[i1 * 3 + 1] * w1 +
              nodeTearDir[i2 * 3 + 1] * w2 +
              nodeTearDir[i3 * 3 + 1] * w3;
            const tdz =
              nodeTearDir[i0 * 3 + 2] * w0 +
              nodeTearDir[i1 * 3 + 2] * w1 +
              nodeTearDir[i2 * 3 + 2] * w2 +
              nodeTearDir[i3 * 3 + 2] * w3;
            fx += (tdx * 0.65 + nx * 0.35) * tearMag * (0.6 + jagged);
            fy += (tdy * 0.65 + ny * 0.35) * tearMag * (0.6 + jagged);
            fz += (tdz * 0.65 + nz * 0.35) * tearMag * (0.6 + jagged);
          }

          // Area-preserving lateral fender/quarter panel outward flare under longitudinal compression
          const compZ = Math.abs(ddz);
          if (!isHood && !isTrunk && compZ > 0.045 && Math.abs(nx) > 0.45) {
            const flare = Math.min(0.068, (compZ - 0.045) * 0.22) * Math.sign(nx);
            fx += flare * (0.55 + 0.45 * Math.abs(s1));
          }

          // Classic BeamNG / Euro NCAP frontal hood V-fold tenting under longitudinal compression
          if (isHood && ddz < -0.02) {
            const tentLift = hoodArr[v] * Math.min(0.31, (-ddz - 0.02) * 0.76);
            fy += tentLift;
          }
          // Rear trunk lid upward buckle under rear-end compression
          if (isTrunk && ddz > 0.025) {
            fy += Math.min(0.18, (ddz - 0.025) * 0.46) * (0.65 + 0.35 * Math.abs(s1));
          }
        }

        out[v3] = fx;
        out[v3 + 1] = fy;
        out[v3 + 2] = fz;
      }

      posAttr.needsUpdate = true;
      entry.damageAttr.needsUpdate = true;
      this.recomputeEntryNormals(entry);
    }

    // Sync compact rigid exterior assemblies (headlights, taillights, handles, grilles, plates, mirrors, wipers)
    for (let a = 0; a < this.boundAttachments.length; a++) {
      const att = this.boundAttachments[a];
      if (att.detached) continue;

      const idx = att.nodeIndices;
      const w = att.nodeWeights;
      const i0 = idx[0];
      const i1 = idx[1];
      const i2 = idx[2];
      const i3 = idx[3];

      const ddx = dxArr[i0] * w[0] + dxArr[i1] * w[1] + dxArr[i2] * w[2] + dxArr[i3] * w[3];
      const ddy = dyArr[i0] * w[0] + dyArr[i1] * w[1] + dyArr[i2] * w[2] + dyArr[i3] * w[3];
      const ddz = dzArr[i0] * w[0] + dzArr[i1] * w[1] + dzArr[i2] * w[2] + dzArr[i3] * w[3];

      att.object.position.set(
        att.basePosition.x + ddx,
        att.basePosition.y + ddy,
        att.basePosition.z + ddz
      );

      if (att.tiltScale > 0) {
        const dPitch = THREE.MathUtils.clamp(
          -((dyArr[att.nodeFront] - dyArr[att.nodeRear]) / att.spanZ) * att.tiltScale,
          -0.36,
          0.36
        );
        const dYaw = THREE.MathUtils.clamp(
          ((dzArr[att.nodeLeft] - dzArr[att.nodeRight]) / att.spanX) * att.tiltScale,
          -0.36,
          0.36
        );
        const dRoll = THREE.MathUtils.clamp(
          ((dyArr[att.nodeLeft] - dyArr[att.nodeRight]) / att.spanX) * att.tiltScale * 0.65,
          -0.28,
          0.28
        );
        att.object.rotation.set(
          att.baseRotation.x + dPitch,
          att.baseRotation.y + dYaw,
          att.baseRotation.z + dRoll
        );
      }
    }
  }

  public updateDebugVisuals() {
    if (!this.beamLineGeo || !this.nodePointsGeo) return;
    const bPos = (this.beamLineGeo.getAttribute('position') as THREE.BufferAttribute)
      .array as Float32Array;
    const bCol = (this.beamLineGeo.getAttribute('color') as THREE.BufferAttribute)
      .array as Float32Array;

    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      const oa = b.a * 3;
      const ob = b.b * 3;
      const p6 = i * 6;

      // Render compression-only SUPPORT load-transfer stops ONLY while engaged (electric cyan)
      if (b.beamType === 'support_stop' && !b.supportEngaged) {
        bPos[p6] = bPos[p6 + 3] = this.pos[oa];
        bPos[p6 + 1] = bPos[p6 + 4] = this.pos[oa + 1];
        bPos[p6 + 2] = bPos[p6 + 5] = this.pos[oa + 2];
        bCol[p6] = bCol[p6 + 3] = 0;
        bCol[p6 + 1] = bCol[p6 + 4] = 0;
        bCol[p6 + 2] = bCol[p6 + 5] = 0;
        continue;
      }

      bPos[p6] = this.pos[oa];
      bPos[p6 + 1] = this.pos[oa + 1];
      bPos[p6 + 2] = this.pos[oa + 2];
      bPos[p6 + 3] = this.pos[ob];
      bPos[p6 + 4] = this.pos[ob + 1];
      bPos[p6 + 5] = this.pos[ob + 2];

      // 4-Stage Constitutive Color Map + BeamNG SUPPORT Crush-Stack Highlight:
      // Elastic (Emerald) -> Stage 1 Yield (Gold) -> Stage 2 Buckling (Orange)
      // -> Stage 3 Necking (Magenta) -> Fractured (Crimson) | SUPPORT Stop / Solid-Stack (Electric Cyan)
      let r = 0.12;
      let g = 0.78;
      let bl = 0.52;
      if (b.beamType === 'support_stop') {
        r = 0.08;
        g = 0.96;
        bl = 1.0;
      } else if (b.broken) {
        r = 0.98;
        g = 0.1;
        bl = 0.14;
      } else if (b.bottomedOut) {
        r = 0.15;
        g = 0.92;
        bl = 1.0;
      } else if (b.stage === 3) {
        r = 1.0;
        g = 0.16;
        bl = 0.44;
      } else if (b.stage === 2 || b.buckled) {
        r = 1.0;
        g = 0.42;
        bl = 0.08;
      } else if (b.stage === 1 || b.plasticStrain > 0.008) {
        r = 0.96;
        g = 0.74;
        bl = 0.12;
      } else if (b.stress > 0.25) {
        r = 0.62;
        g = 0.88;
        bl = 0.22;
      }
      bCol[p6] = bCol[p6 + 3] = r;
      bCol[p6 + 1] = bCol[p6 + 4] = g;
      bCol[p6 + 2] = bCol[p6 + 5] = bl;
    }

    (this.beamLineGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.beamLineGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

    // Crossmember, Frame-Rail & Pillar V-Buckling Hinge Overlay
    if (this.buckleLineGeo) {
      const kPos = (this.buckleLineGeo.getAttribute('position') as THREE.BufferAttribute)
        .array as Float32Array;
      const kCol = (this.buckleLineGeo.getAttribute('color') as THREE.BufferAttribute)
        .array as Float32Array;
      let vertCount = 0;
      for (let hi = 0; hi < this.crossmembers.length; hi++) {
        const h = this.crossmembers[hi];
        if (!h.buckled && h.buckleRatio < 0.35 && h.plasticAngleDeg < 4.0) continue;
        const oL = h.left * 3;
        const oC = h.center * 3;
        const oR = h.right * 3;
        const base = vertCount * 3;
        // Segment 1: Left -> Center Apex
        kPos[base] = this.pos[oL];
        kPos[base + 1] = this.pos[oL + 1];
        kPos[base + 2] = this.pos[oL + 2];
        kPos[base + 3] = this.pos[oC];
        kPos[base + 4] = this.pos[oC + 1];
        kPos[base + 5] = this.pos[oC + 2];
        // Segment 2: Center Apex -> Right
        kPos[base + 6] = this.pos[oC];
        kPos[base + 7] = this.pos[oC + 1];
        kPos[base + 8] = this.pos[oC + 2];
        kPos[base + 9] = this.pos[oR];
        kPos[base + 10] = this.pos[oR + 1];
        kPos[base + 11] = this.pos[oR + 2];

        const cr = h.buckled ? 0.96 : 1.0;
        const cg = h.buckled ? 0.24 : 0.62;
        const cb = h.buckled ? 0.92 : 0.14;
        for (let k = 0; k < 4; k++) {
          kCol[base + k * 3] = cr;
          kCol[base + k * 3 + 1] = cg;
          kCol[base + k * 3 + 2] = cb;
        }
        vertCount += 4;
      }
      this.buckleLineGeo.setDrawRange(0, vertCount);
      (this.buckleLineGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.buckleLineGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }

    const nPos = (this.nodePointsGeo.getAttribute('position') as THREE.BufferAttribute)
      .array as Float32Array;
    const nCol = (this.nodePointsGeo.getAttribute('color') as THREE.BufferAttribute)
      .array as Float32Array;

    for (let i = 0; i < this.nodes.length; i++) {
      const nd = this.nodes[i];
      const o = i * 3;
      nPos[o] = this.pos[o];
      nPos[o + 1] = this.pos[o + 1];
      nPos[o + 2] = this.pos[o + 2];

      if (this.nodeTorn[i] === 1) {
        // Torn cohesive joint: hot crimson highlight
        nCol[o] = 1.0;
        nCol[o + 1] = 0.2;
        nCol[o + 2] = 0.24;
      } else if (this.nodeSpotWeldIntegrity[i] < 0.55) {
        // Phase-1 spot-weld unzipping node: bright warning amber-orange
        nCol[o] = 1.0;
        nCol[o + 1] = 0.58;
        nCol[o + 2] = 0.1;
      } else if (this.nodeBuckleFactor[i] >= 0.95) {
        // Buckled crossmember/pillar plastic hinge apex: electric violet-magenta
        nCol[o] = 0.92;
        nCol[o + 1] = 0.3;
        nCol[o + 2] = 0.98;
      } else {
        const disp = Math.hypot(
          this.pos[o] - nd.restX,
          this.pos[o + 1] - nd.restY,
          this.pos[o + 2] - nd.restZ
        );
        const t = Math.min(1, disp / 0.35);
        nCol[o] = 0.2 + t * 0.8;
        nCol[o + 1] = 0.9 - t * 0.72;
        nCol[o + 2] = 0.95 - t * 0.85;
      }
    }

    (this.nodePointsGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.nodePointsGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  public getStructuralIntegrityPct(): number {
    let score = 0;
    let count = 0;
    for (const b of this.beams) {
      if (b.beamType === 'support_stop') continue;
      count++;
      if (b.broken) continue;
      const loss = Math.min(1, b.plasticStrain / Math.max(b.breakStrain, 0.12));
      score += 1 - loss * 0.85;
    }
    if (count === 0) return 100;
    return Math.round((score / count) * 100);
  }

  public getChassisTwistDeg(): number {
    // Compare front left/right height delta vs rear left/right height delta
    let flY = 0;
    let frY = 0;
    let rlY = 0;
    let rrY = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const nd = this.nodes[i];
      const dy = this.pos[i * 3 + 1] - nd.restY;
      if (nd.restZ > 0.8 && nd.restX < -0.2) flY += dy;
      if (nd.restZ > 0.8 && nd.restX > 0.2) frY += dy;
      if (nd.restZ < -0.8 && nd.restX < -0.2) rlY += dy;
      if (nd.restZ < -0.8 && nd.restX > 0.2) rrY += dy;
    }
    const twistRad = Math.atan2(Math.abs((flY - frY) - (rlY - rrY)) * 0.25, this.spec.dimensions.width);
    return Number(THREE.MathUtils.radToDeg(twistRad).toFixed(2));
  }

  public getMaxDeformationMm(): number {
    return Math.round(this.maxIntrusionM * 1000);
  }

  public getAbsorbedPlasticEnergyKj(): number {
    return Number((this.totalPlasticEnergyJ / 1000).toFixed(1));
  }

  /**
   * Measures inward plastic crush extents (meters) per structural zone from live XPBD
   * nodal displacements to drive progressive Rapier compound collider retraction.
   */
  public getZoneIntrusionExtents(): {
    frontCrushM: number;
    rearCrushM: number;
    leftCrushM: number;
    rightCrushM: number;
    roofCrushM: number;
  } {
    let frontSum = 0;
    let frontCount = 0;
    let frontMax = 0;
    let rearSum = 0;
    let rearCount = 0;
    let rearMax = 0;
    let leftSum = 0;
    let leftCount = 0;
    let leftMax = 0;
    let rightSum = 0;
    let rightCount = 0;
    let rightMax = 0;
    let roofSum = 0;
    let roofCount = 0;
    let roofMax = 0;

    for (let i = 0; i < this.nodes.length; i++) {
      const nd = this.nodes[i];
      if (nd.isCoreAnchor) continue;
      const o = i * 3;
      const dx = this.pos[o] - nd.restX;
      const dy = this.pos[o + 1] - nd.restY;
      const dz = this.pos[o + 2] - nd.restZ;

      if (nd.station >= 5 && dz < -0.008) {
        const inward = -dz;
        frontSum += inward;
        frontCount++;
        if (inward > frontMax) frontMax = inward;
      }
      if (nd.station <= 1 && dz > 0.008) {
        const inward = dz;
        rearSum += inward;
        rearCount++;
        if (inward > rearMax) rearMax = inward;
      }
      if (nd.zone === 'left_side' && dx < -0.008) {
        const inward = -dx;
        leftSum += inward;
        leftCount++;
        if (inward > leftMax) leftMax = inward;
      }
      if (nd.zone === 'right_side' && dx > 0.008) {
        const inward = dx;
        rightSum += inward;
        rightCount++;
        if (inward > rightMax) rightMax = inward;
      }
      if (nd.zone === 'cabin_roof' && dy < -0.008) {
        const inward = -dy;
        roofSum += inward;
        roofCount++;
        if (inward > roofMax) roofMax = inward;
      }
    }

    // Blend mean and peak inward intrusion so localized pole strikes retract cleanly
    // without collapsing the entire collider prematurely on a single outlier node.
    const blend = (sum: number, count: number, maxVal: number) =>
      count > 0 ? (sum / count) * 0.55 + maxVal * 0.45 : 0;

    return {
      frontCrushM: blend(frontSum, frontCount, frontMax),
      rearCrushM: blend(rearSum, rearCount, rearMax),
      leftCrushM: blend(leftSum, leftCount, leftMax),
      rightCrushM: blend(rightSum, rightCount, rightMax),
      roofCrushM: blend(roofSum, roofCount, roofMax),
    };
  }

  /** Compact Int16 snapshot (millimeter node offsets) for Replay Engine */
  public captureNodeOffsets(): Int16Array {
    const out = new Int16Array(this.nodes.length * 3);
    for (let i = 0; i < this.nodes.length; i++) {
      const nd = this.nodes[i];
      const o = i * 3;
      out[o] = Math.round((this.pos[o] - nd.restX) * 1000);
      out[o + 1] = Math.round((this.pos[o + 1] - nd.restY) * 1000);
      out[o + 2] = Math.round((this.pos[o + 2] - nd.restZ) * 1000);
    }
    return out;
  }

  public applyNodeOffsets(offsets: Int16Array) {
    let maxDisp = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const nd = this.nodes[i];
      const o = i * 3;
      const dx = offsets[o] / 1000;
      const dy = offsets[o + 1] / 1000;
      const dz = offsets[o + 2] / 1000;
      this.pos[o] = nd.restX + dx;
      this.pos[o + 1] = nd.restY + dy;
      this.pos[o + 2] = nd.restZ + dz;
      const d = Math.hypot(dx, dy, dz);
      if (d > maxDisp) maxDisp = d;
    }
    this.maxIntrusionM = maxDisp;
    this.syncMeshes();
    this.updateDebugVisuals();
  }

  public dispose() {
    this.beamLineGeo.dispose();
    (this.beamLineMesh.material as THREE.Material).dispose();
    this.buckleLineGeo.dispose();
    (this.buckleLineMesh.material as THREE.Material).dispose();
    this.nodePointsGeo.dispose();
    (this.nodePointsMesh.material as THREE.Material).dispose();
  }
}
