import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {
  ComponentId,
  ComponentStatus,
  ControlInput,
  DrivingAssists,
  PacejkaParams,
  SurfaceProperties,
  VehicleSpec,
  WheelTelemetry,
} from '../types';
import { computeVehiclePhysicsTuning, VehiclePhysicsTuning } from '../vehicles/vehicleFactory';
import { BodyKinematics, computeBodyKinematics } from './physicsArchitecture';

export type CompoundColliderRole = 'frontCrumple' | 'centerTub' | 'rearCrumple' | 'cabinUpper';

export interface CompoundColliderZone {
  role: CompoundColliderRole;
  collider: RAPIER.Collider;
  restHalfExtents: THREE.Vector3;
  restOffset: THREE.Vector3;
  currentHalfExtents: THREE.Vector3;
  currentOffset: THREE.Vector3;
}

export interface DeformationZoneExtents {
  frontCrushM: number; // inward crush at +Z nose (meters >= 0)
  rearCrushM: number; // inward crush at -Z tail (meters >= 0)
  leftCrushM: number; // inward crush at +X flank (meters >= 0)
  rightCrushM: number; // inward crush at -X flank (meters >= 0)
  roofCrushM: number; // downward crush on +Y roof (meters >= 0)
}

export interface WheelRuntime {
  id: 'FL' | 'FR' | 'RL' | 'RR';
  componentId: ComponentId;
  isFront: boolean;
  isLeft: boolean;
  localAnchor: THREE.Vector3;
  eqCompression: number;
  eqLoadN: number;
  compression: number; // meters
  prevCompression: number;
  prevStepCompression: number; // previous fixed-step compression for render interpolation
  smoothCompVel: number; // filtered compression velocity (m/s)
  compressionNorm: number; // 0..1
  inContact: boolean;
  contactPoint: THREE.Vector3;
  contactNormal: THREE.Vector3;
  normalLoadN: number;
  spinRadPerSec: number;
  spinAngle: number;
  prevStepSpinAngle: number; // previous fixed-step spin angle for render interpolation
  steerAngle: number;
  slipRatio: number;
  slipAngleRad: number;
  camberDamageRad: number;
  toeDamageRad: number;
  tirePressurePsi: number;
  brakeTempC: number;
  punctured: boolean;
  detached: boolean;
  halfshaftBroken: boolean;
  tieRodBroken: boolean;
  suspensionBroken: boolean;
  freeSteerAngle: number;
  freeSteerVel: number;
  absActive: boolean;
  skidIntensity: number;
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _anchorW = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _velW = new THREE.Vector3();
const _angVelW = new THREE.Vector3();
const _rVec = new THREE.Vector3();
const _wheelVel = new THREE.Vector3();
const _wheelFwd = new THREE.Vector3();
const _wheelRight = new THREE.Vector3();
const _forceVec = new THREE.Vector3();

function evalPacejka(x: number, p: PacejkaParams, peakLoadN: number): number {
  const bx = p.B * x;
  return peakLoadN * p.D * Math.sin(p.C * Math.atan(bx - p.E * (bx - Math.atan(bx))));
}

/**
 * Smooth C1 soft-clamp for ABS/TCS slip regulation so tire longitudinal force
 * never exhibits discontinuous sawtooth jumps or pitch chugging.
 */
function smoothClampSlip(slip: number, threshold: number, cap: number): number {
  const absVal = Math.abs(slip);
  if (absVal <= threshold) return slip;
  const span = Math.max(cap - threshold, 0.01);
  const clampedAbs = threshold + span * Math.tanh((absVal - threshold) / span);
  return Math.sign(slip) * clampedAbs;
}

export class VehicleDynamics {
  public readonly spec: VehicleSpec;
  public readonly tuning: VehiclePhysicsTuning;
  public readonly body: RAPIER.RigidBody;
  public readonly collider: RAPIER.Collider; // primary center safety-cell collider (legacy handle compat)
  public readonly compoundZones: CompoundColliderZone[] = [];
  public readonly wheels: WheelRuntime[];

  public gear = 1; // -1=R, 0=N, 1..6
  public rpm: number;
  public turboBoostBar = 0;
  public speedMps = 0;
  public steerCurrentRad = 0;
  public steeringMisalignmentRad = 0;
  public absEngaged = false;
  public tcsEngaged = false;
  public escEngaged = false;

  // Mechanical health, fluids & BeamNG-inspired powertrain/thermal failure state
  public engineHealth = 100;
  public radiatorHealth = 100;
  public coolantTempC = 86;
  public coolantLevelPct = 100;
  public oilLevelPct = 100;
  public oilTempC = 88;
  public oilPanDamaged = false;
  public driveshaftBroken = false;
  public engineSeized = false;
  public engineMountBroken = false;
  public fuelTankDamaged = false;
  public fuelLevelPct = 100;
  public maxBrakeTempC = 38;
  public brakeFadePct = 0;
  public engineStalled = false;
  public airbagsDeployed = false;
  private shiftCutTimer = 0;
  public frontSuspensionHealth = 100;
  public rearSuspensionHealth = 100;
  public components: Map<ComponentId, ComponentStatus> = new Map();

  private shiftCooldown = 0;
  private massBallastKg = 0;
  private currentMassKg: number;
  private currentCogLocal = new THREE.Vector3();
  private currentInertia = new THREE.Vector3();
  private lastAppliedCrush: DeformationZoneExtents = {
    frontCrushM: 0,
    rearCrushM: 0,
    leftCrushM: 0,
    rightCrushM: 0,
    roofCrushM: 0,
  };

  constructor(
    world: RAPIER.World,
    spec: VehicleSpec,
    spawnPos: THREE.Vector3,
    spawnYawRad = 0,
    ballastKg = 0,
    tuning?: VehiclePhysicsTuning
  ) {
    this.spec = spec;
    this.tuning = tuning ?? computeVehiclePhysicsTuning(spec, ballastKg);
    this.rpm = spec.idleRpm;
    this.massBallastKg = ballastKg;
    this.currentMassKg = this.tuning.totalMassKg;
    this.currentCogLocal.set(0, this.tuning.cogLocalY, this.tuning.cogLocalZ);
    this.currentInertia.set(
      this.tuning.principalInertia.x,
      this.tuning.principalInertia.y,
      this.tuning.principalInertia.z
    );

    const d = spec.dimensions;
    const tCfg = this.tuning;

    // Create Rapier Dynamic RigidBody with CCD, exact calibrated CoG, and automotive inertia tensor
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnPos.x, spawnPos.y, spawnPos.z)
      .setCcdEnabled(true)
      .setSoftCcdPrediction(0.14)
      .setLinearDamping(tCfg.linearDamping)
      .setAngularDamping(tCfg.angularDamping)
      .setAdditionalMassProperties(
        this.currentMassKg,
        { x: this.currentCogLocal.x, y: this.currentCogLocal.y, z: this.currentCogLocal.z },
        { x: this.currentInertia.x, y: this.currentInertia.y, z: this.currentInertia.z },
        { x: 0, y: 0, z: 0, w: 1 }
      );

    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spawnYawRad);
    bodyDesc.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    this.body = world.createRigidBody(bodyDesc);

    // Progressive deformation-aware 4-zone compound collision assembly:
    //  1) centerTub    — rigid passenger safety cell between front & rear bulkheads
    //  2) frontCrumple — sacrificial front longitudinal rails & bumper zone (+Z)
    //  3) rearCrumple  — sacrificial rear crush rails & bumper zone (-Z)
    //  4) cabinUpper   — greenhouse / pillars / roof / cargo box
    // All colliders use density=0 so body mass/CoG/inertia stay exact and analytically verified,
    // plus RestitutionCombineRule.Min so rigid concrete/steel walls never cause elastic trampoline bounce.
    const chassisRefY = tCfg.chassisRefY;
    const yFloor = d.groundClearance - chassisRefY;
    const yBelt = d.beltlineHeight - chassisRefY;
    const yRoof = d.roofHeight - chassisRefY;

    const halfW = d.width * 0.47;
    const lowerBottomY = yFloor + 0.04;
    const halfH = Math.max(0.22, (yBelt - lowerBottomY) * 0.5);
    const lowerCenterY = lowerBottomY + halfH;
    const halfL = d.length * 0.48;

    // Partition total length into front crumple (~27%), rigid center tub (~48%), rear crumple (~25%)
    const frontLen = Math.max(0.45, Math.min(d.hoodLength * 0.82, halfL * 0.62));
    const rearLen = Math.max(0.42, Math.min(Math.max(d.trunkLength, 0.72) * 0.78, halfL * 0.52));
    const centerHalfL = Math.max(0.45, (halfL * 2 - frontLen - rearLen) * 0.5);

    const frontMaxZ = halfL;
    const frontMinZ = frontMaxZ - frontLen;
    const rearMinZ = -halfL;
    const rearMaxZ = rearMinZ + rearLen;
    const centerMidZ = (frontMinZ + rearMaxZ) * 0.5;
    const centerActualHalfL = Math.max(centerHalfL, (frontMinZ - rearMaxZ) * 0.5);

    const makeZone = (
      role: CompoundColliderRole,
      hx: number,
      hy: number,
      hz: number,
      ox: number,
      oy: number,
      oz: number,
      friction: number,
      restitution: number
    ): CompoundColliderZone => {
      const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(ox, oy, oz)
        .setDensity(0)
        .setFriction(friction)
        .setRestitution(restitution)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setActiveEvents(
          RAPIER.ActiveEvents.COLLISION_EVENTS | RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS
        );
      const col = world.createCollider(desc, this.body);
      const zone: CompoundColliderZone = {
        role,
        collider: col,
        restHalfExtents: new THREE.Vector3(hx, hy, hz),
        restOffset: new THREE.Vector3(ox, oy, oz),
        currentHalfExtents: new THREE.Vector3(hx, hy, hz),
        currentOffset: new THREE.Vector3(ox, oy, oz),
      };
      this.compoundZones.push(zone);
      return zone;
    };

    const centerZone = makeZone(
      'centerTub',
      halfW,
      halfH,
      centerActualHalfL,
      0,
      lowerCenterY,
      centerMidZ,
      0.56,
      0.03
    );
    this.collider = centerZone.collider;

    // Slight 0.015 m overlap at bulkheads prevents narrow poles from slipping through seams
    makeZone(
      'frontCrumple',
      halfW * 0.96,
      halfH * 0.94,
      frontLen * 0.5 + 0.015,
      0,
      lowerCenterY,
      (frontMinZ + frontMaxZ) * 0.5 - 0.015,
      0.58,
      0.02
    );

    makeZone(
      'rearCrumple',
      halfW * 0.96,
      halfH * 0.94,
      rearLen * 0.5 + 0.015,
      0,
      lowerCenterY,
      (rearMinZ + rearMaxZ) * 0.5 + 0.015,
      0.58,
      0.02
    );

    // Upper cabin / cargo-box collider so rollovers, pole strikes & bridge impacts collide accurately
    const cabinHalfW = halfW * d.cabinWidthRatio;
    const cabinHalfH = Math.max(0.2, (yRoof - yBelt) * 0.5);
    const cabinHalfL = d.isCargoBox
      ? halfL * 0.94
      : Math.min(halfL * 0.92, d.cabinLength * 0.46);
    const cabinOffsetY = yBelt + cabinHalfH;
    const cabinOffsetZ = d.isBusBody || d.isCargoBox
      ? 0
      : d.isPickupBed
      ? 0.35
      : -0.18;

    makeZone(
      'cabinUpper',
      cabinHalfW,
      cabinHalfH,
      cabinHalfL,
      0,
      cabinOffsetY,
      cabinOffsetZ,
      0.64,
      0.03
    );

    const wheelDefs: {
      id: 'FL' | 'FR' | 'RL' | 'RR';
      comp: ComponentId;
      isFront: boolean;
      isLeft: boolean;
      x: number;
      y: number;
      z: number;
      eqComp: number;
      eqLoadN: number;
    }[] = [
      {
        id: 'FL',
        comp: 'wheelFL',
        isFront: true,
        isLeft: true,
        x: d.trackFront * 0.5,
        y: tCfg.anchorYFront,
        z: tCfg.frontAxleZ,
        eqComp: tCfg.eqCompFront,
        eqLoadN: tCfg.eqLoadFrontN,
      },
      {
        id: 'FR',
        comp: 'wheelFR',
        isFront: true,
        isLeft: false,
        x: -d.trackFront * 0.5,
        y: tCfg.anchorYFront,
        z: tCfg.frontAxleZ,
        eqComp: tCfg.eqCompFront,
        eqLoadN: tCfg.eqLoadFrontN,
      },
      {
        id: 'RL',
        comp: 'wheelRL',
        isFront: false,
        isLeft: true,
        x: d.trackRear * 0.5,
        y: tCfg.anchorYRear,
        z: tCfg.rearAxleZ,
        eqComp: tCfg.eqCompRear,
        eqLoadN: tCfg.eqLoadRearN,
      },
      {
        id: 'RR',
        comp: 'wheelRR',
        isFront: false,
        isLeft: false,
        x: -d.trackRear * 0.5,
        y: tCfg.anchorYRear,
        z: tCfg.rearAxleZ,
        eqComp: tCfg.eqCompRear,
        eqLoadN: tCfg.eqLoadRearN,
      },
    ];

    this.wheels = wheelDefs.map((w) => ({
      id: w.id,
      componentId: w.comp,
      isFront: w.isFront,
      isLeft: w.isLeft,
      localAnchor: new THREE.Vector3(w.x, w.y, w.z),
      eqCompression: w.eqComp,
      eqLoadN: w.eqLoadN,
      compression: w.eqComp,
      prevCompression: w.eqComp,
      prevStepCompression: w.eqComp,
      smoothCompVel: 0,
      compressionNorm: THREE.MathUtils.clamp(w.eqComp / Math.max(spec.suspensionMaxTravel, 0.05), 0, 1),
      inContact: true,
      contactPoint: new THREE.Vector3(),
      contactNormal: new THREE.Vector3(0, 1, 0),
      normalLoadN: w.eqLoadN,
      spinRadPerSec: 0,
      spinAngle: 0,
      prevStepSpinAngle: 0,
      steerAngle: 0,
      slipRatio: 0,
      slipAngleRad: 0,
      camberDamageRad: 0,
      toeDamageRad: 0,
      tirePressurePsi: spec.nominalTirePressurePsi ?? 35,
      brakeTempC: 38,
      punctured: false,
      detached: false,
      halfshaftBroken: false,
      tieRodBroken: false,
      suspensionBroken: false,
      freeSteerAngle: 0,
      freeSteerVel: 0,
      absActive: false,
      skidIntensity: 0,
    }));

    this.initComponents();
  }

  private initComponents() {
    const entries: [ComponentId, string][] = [
      ['chassis', 'Structural Chassis'],
      ['engine', 'Engine & Block'],
      ['radiator', 'Radiator & Cooling'],
      ['frontBumper', 'Front Bumper'],
      ['rearBumper', 'Rear Bumper'],
      ['hood', 'Hood / Bonnet'],
      ['trunk', 'Trunk / Cargo Gate'],
      ['doorFL', 'Front-Left Door'],
      ['doorFR', 'Front-Right Door'],
      ['doorRL', 'Rear-Left Door'],
      ['doorRR', 'Rear-Right Door'],
      ['windshield', 'Windshield Glass'],
      ['sideWindows', 'Side & Rear Glass'],
      ['headlights', 'Headlights'],
      ['taillights', 'Taillights'],
      ['mirrors', 'Side Mirrors'],
      ['exhaust', 'Exhaust System'],
      ['wheelFL', 'Front-Left Wheel'],
      ['wheelFR', 'Front-Right Wheel'],
      ['wheelRL', 'Rear-Left Wheel'],
      ['wheelRR', 'Rear-Right Wheel'],
      ['suspensionFront', 'Front Suspension'],
      ['suspensionRear', 'Rear Suspension'],
      ['steering', 'Steering Rack'],
      ['airbags', 'SRS Airbags'],
    ];

    this.components.clear();
    for (const [id, label] of entries) {
      this.components.set(id, {
        id,
        label,
        integrity: 100,
        detached: false,
        cracked: false,
        shattered: false,
        punctured: false,
        deployed: false,
        jammed: false,
      });
    }
  }

  public resetHealthAndState() {
    this.gear = 1;
    this.rpm = this.spec.idleRpm;
    this.turboBoostBar = 0;
    this.steerCurrentRad = 0;
    this.steeringMisalignmentRad = 0;
    this.engineHealth = 100;
    this.radiatorHealth = 100;
    this.coolantTempC = 86;
    this.coolantLevelPct = 100;
    this.oilLevelPct = 100;
    this.oilTempC = 88;
    this.oilPanDamaged = false;
    this.driveshaftBroken = false;
    this.engineSeized = false;
    this.engineMountBroken = false;
    this.fuelTankDamaged = false;
    this.fuelLevelPct = 100;
    this.maxBrakeTempC = 38;
    this.brakeFadePct = 0;
    this.engineStalled = false;
    this.airbagsDeployed = false;
    this.frontSuspensionHealth = 100;
    this.rearSuspensionHealth = 100;
    for (const w of this.wheels) {
      w.compression = w.eqCompression;
      w.prevCompression = w.eqCompression;
      w.prevStepCompression = w.eqCompression;
      w.smoothCompVel = 0;
      w.compressionNorm = THREE.MathUtils.clamp(
        w.eqCompression / Math.max(this.spec.suspensionMaxTravel, 0.05),
        0,
        1
      );
      w.normalLoadN = w.eqLoadN;
      w.inContact = true;
      w.spinRadPerSec = 0;
      w.prevStepSpinAngle = w.spinAngle;
      w.camberDamageRad = 0;
      w.toeDamageRad = 0;
      w.tirePressurePsi = this.spec.nominalTirePressurePsi ?? 35;
      w.brakeTempC = 38;
      w.punctured = false;
      w.detached = false;
      w.halfshaftBroken = false;
      w.tieRodBroken = false;
      w.suspensionBroken = false;
      w.freeSteerAngle = 0;
      w.freeSteerVel = 0;
      w.absActive = false;
      w.skidIntensity = 0;
    }
    this.shiftCutTimer = 0;
    this.initComponents();
    this.restoreMassProperties();
    this.resetDeformationColliders();
  }

  /**
   * Restores calibrated baseline total mass, CoG, and principal inertia tensor.
   */
  public restoreMassProperties() {
    this.currentMassKg = this.tuning.totalMassKg;
    this.currentCogLocal.set(0, this.tuning.cogLocalY, this.tuning.cogLocalZ);
    this.currentInertia.set(
      this.tuning.principalInertia.x,
      this.tuning.principalInertia.y,
      this.tuning.principalInertia.z
    );
    this.body.setAdditionalMassProperties(
      this.currentMassKg,
      { x: this.currentCogLocal.x, y: this.currentCogLocal.y, z: this.currentCogLocal.z },
      { x: this.currentInertia.x, y: this.currentInertia.y, z: this.currentInertia.z },
      { x: 0, y: 0, z: 0, w: 1 },
      true
    );
  }

  /**
   * Dynamically subtracts a detached wheel or body component's mass from the rigid body,
   * shifting the vehicle Center of Gravity and updating its principal inertia tensor via
   * the parallel-axis theorem so losing heavy hardware alters vehicle dynamics authentically.
   */
  public removeDetachedMass(detachedMassKg: number, localOffset: THREE.Vector3) {
    const minChassisMass = this.tuning.totalMassKg * 0.55;
    const actualRemoved = Math.min(Math.max(0, detachedMassKg), Math.max(0, this.currentMassKg - minChassisMass));
    if (actualRemoved < 0.5) return;

    const oldMass = this.currentMassKg;
    const newMass = oldMass - actualRemoved;

    // Exact CoG shift: c_new = (m_old * c_old - m_part * r_part) / m_new
    const newCx = (oldMass * this.currentCogLocal.x - actualRemoved * localOffset.x) / newMass;
    const newCy = (oldMass * this.currentCogLocal.y - actualRemoved * localOffset.y) / newMass;
    const newCz = (oldMass * this.currentCogLocal.z - actualRemoved * localOffset.z) / newMass;

    // Subtract point-mass inertia contribution around CoG (clamped to positive floor)
    const rx = localOffset.x - this.currentCogLocal.x;
    const ry = localOffset.y - this.currentCogLocal.y;
    const rz = localOffset.z - this.currentCogLocal.z;

    const dIx = actualRemoved * (ry * ry + rz * rz);
    const dIy = actualRemoved * (rx * rx + rz * rz);
    const dIz = actualRemoved * (rx * rx + ry * ry);

    this.currentMassKg = newMass;
    this.currentCogLocal.set(newCx, newCy, newCz);
    this.currentInertia.set(
      Math.max(this.tuning.principalInertia.x * 0.55, this.currentInertia.x - dIx),
      Math.max(this.tuning.principalInertia.y * 0.55, this.currentInertia.y - dIy),
      Math.max(this.tuning.principalInertia.z * 0.55, this.currentInertia.z - dIz)
    );

    this.body.setAdditionalMassProperties(
      this.currentMassKg,
      { x: this.currentCogLocal.x, y: this.currentCogLocal.y, z: this.currentCogLocal.z },
      { x: this.currentInertia.x, y: this.currentInertia.y, z: this.currentInertia.z },
      { x: 0, y: 0, z: 0, w: 1 },
      true
    );
  }

  /**
   * Resets all 4 progressive compound colliders back to their undeformed rest shapes.
   */
  public resetDeformationColliders() {
    this.lastAppliedCrush = {
      frontCrushM: 0,
      rearCrushM: 0,
      leftCrushM: 0,
      rightCrushM: 0,
      roofCrushM: 0,
    };
    for (const z of this.compoundZones) {
      z.currentHalfExtents.copy(z.restHalfExtents);
      z.currentOffset.copy(z.restOffset);
      z.collider.setHalfExtents({
        x: z.restHalfExtents.x,
        y: z.restHalfExtents.y,
        z: z.restHalfExtents.z,
      });
      z.collider.setTranslationWrtParent({
        x: z.restOffset.x,
        y: z.restOffset.y,
        z: z.restOffset.z,
      });
    }
  }

  /**
   * Progressively retracts and reshapes the Rapier compound colliders as the XPBD
   * structural lattice plastically crushes. Uses a 12 mm deadband to prevent broadphase
   * churn while ensuring the physical collision envelope tracks deformed bodywork accurately.
   */
  public updateDeformationColliders(extents: DeformationZoneExtents): boolean {
    const delta =
      Math.abs(extents.frontCrushM - this.lastAppliedCrush.frontCrushM) +
      Math.abs(extents.rearCrushM - this.lastAppliedCrush.rearCrushM) +
      Math.abs(extents.leftCrushM - this.lastAppliedCrush.leftCrushM) +
      Math.abs(extents.rightCrushM - this.lastAppliedCrush.rightCrushM) +
      Math.abs(extents.roofCrushM - this.lastAppliedCrush.roofCrushM);

    if (delta < 0.012) return false;
    this.lastAppliedCrush = { ...extents };

    for (const zone of this.compoundZones) {
      let hx = zone.restHalfExtents.x;
      let hy = zone.restHalfExtents.y;
      let hz = zone.restHalfExtents.z;
      let ox = zone.restOffset.x;
      let oy = zone.restOffset.y;
      let oz = zone.restOffset.z;

      if (zone.role === 'frontCrumple') {
        // Retract +Z front face inward while anchoring rear face at firewall
        const maxCrush = Math.max(0.05, zone.restHalfExtents.z * 1.35);
        const crush = THREE.MathUtils.clamp(extents.frontCrushM, 0, maxCrush);
        hz = Math.max(0.14, zone.restHalfExtents.z - crush * 0.5);
        oz = zone.restOffset.z - crush * 0.5;
      } else if (zone.role === 'rearCrumple') {
        // Retract -Z rear face inward while anchoring front face at rear bulkhead
        const maxCrush = Math.max(0.05, zone.restHalfExtents.z * 1.35);
        const crush = THREE.MathUtils.clamp(extents.rearCrushM, 0, maxCrush);
        hz = Math.max(0.14, zone.restHalfExtents.z - crush * 0.5);
        oz = zone.restOffset.z + crush * 0.5;
      } else if (zone.role === 'centerTub') {
        // Asymmetric left (+X) / right (-X) flank intrusion
        const maxSide = zone.restHalfExtents.x * 0.45;
        const lCrush = THREE.MathUtils.clamp(extents.leftCrushM, 0, maxSide);
        const rCrush = THREE.MathUtils.clamp(extents.rightCrushM, 0, maxSide);
        hx = Math.max(zone.restHalfExtents.x * 0.58, zone.restHalfExtents.x - (lCrush + rCrush) * 0.5);
        ox = zone.restOffset.x + (rCrush - lCrush) * 0.5;
      } else if (zone.role === 'cabinUpper') {
        // Roof downward crush + modest upper flank crush
        const maxRoof = zone.restHalfExtents.y * 0.55;
        const rCrush = THREE.MathUtils.clamp(extents.roofCrushM, 0, maxRoof);
        hy = Math.max(0.12, zone.restHalfExtents.y - rCrush * 0.5);
        oy = zone.restOffset.y - rCrush * 0.5;

        const sideCrush = Math.min(zone.restHalfExtents.x * 0.35, (extents.leftCrushM + extents.rightCrushM) * 0.35);
        hx = Math.max(zone.restHalfExtents.x * 0.65, zone.restHalfExtents.x - sideCrush * 0.5);
      }

      zone.currentHalfExtents.set(hx, hy, hz);
      zone.currentOffset.set(ox, oy, oz);
      zone.collider.setHalfExtents({ x: hx, y: hy, z: hz });
      zone.collider.setTranslationWrtParent({ x: ox, y: oy, z: oz });
    }

    return true;
  }

  public getColliderRoleEntries(): { handle: number; role: CompoundColliderRole }[] {
    return this.compoundZones.map((z) => ({ handle: z.collider.handle, role: z.role }));
  }

  public computeKinematics(out?: BodyKinematics): BodyKinematics {
    return computeBodyKinematics(this.body, out);
  }

  public getCogHeightM(): number {
    return this.tuning.chassisRefY + this.currentCogLocal.y;
  }

  public snapshotWheelStepState() {
    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      w.prevStepCompression = w.compression;
      w.prevStepSpinAngle = w.spinAngle;
    }
  }

  public shiftUp() {
    if (this.gear < this.spec.gearRatios.length - 1) {
      this.gear = this.gear === -1 ? 1 : this.gear + 1;
      this.shiftCutTimer = 0.085;
    }
  }

  public shiftDown() {
    if (this.gear > -1) {
      this.gear = this.gear === 1 ? -1 : this.gear - 1;
      this.shiftCutTimer = 0.075;
    }
  }

  public getTotalMassKg(): number {
    return this.currentMassKg;
  }

  public step(
    world: RAPIER.World,
    dt: number,
    input: ControlInput,
    assists: DrivingAssists,
    surfaceFriction: number,
    surfaceQuery?: (x: number, z: number) => SurfaceProperties
  ) {
    // CRITICAL for Rapier3D: user forces/torques are persistent across steps until cleared
    this.body.resetForces(true);
    this.body.resetTorques(true);

    const t = this.body.translation();
    const r = this.body.rotation();
    _pos.set(t.x, t.y, t.z);
    _quat.set(r.x, r.y, r.z, r.w);

    // Vehicle local axes in world space (+Z forward, +X left, +Y up)
    _fwd.set(0, 0, 1).applyQuaternion(_quat);
    _right.set(1, 0, 0).applyQuaternion(_quat);
    _up.set(0, 1, 0).applyQuaternion(_quat);

    const lv = this.body.linvel();
    const av = this.body.angvel();
    _velW.set(lv.x, lv.y, lv.z);
    _angVelW.set(av.x, av.y, av.z);

    const forwardSpeed = _velW.dot(_fwd);
    this.speedMps = _velW.length();

    // BeamNG-inspired Thermal, Cooling, Oil Starvation & Fuel Leak Simulation
    const rpmLoad01 = THREE.MathUtils.clamp(
      (this.rpm - this.spec.idleRpm) / Math.max(1000, this.spec.redlineRpm - this.spec.idleRpm),
      0,
      1
    );
    const engineActive = !this.engineStalled && !this.engineSeized;

    // 1. Radiator puncture & coolant boil-over
    if (this.radiatorHealth < 68) {
      const leakRate = (1 - this.radiatorHealth / 100) * (3.2 + rpmLoad01 * 2.4);
      this.coolantLevelPct = Math.max(0, this.coolantLevelPct - leakRate * dt);
      const dryBoost = 1 + (1 - this.coolantLevelPct / 100) * 1.85;
      const heatRate = (1 - this.radiatorHealth / 100) * (1.5 + input.throttle * 3.4) * dryBoost;
      this.coolantTempC = Math.min(144, this.coolantTempC + heatRate * dt);
      if (this.coolantTempC > 116) {
        this.engineHealth = Math.max(0, this.engineHealth - (1.8 + (this.coolantTempC - 116) * 0.14) * dt);
      }
      if (this.coolantTempC > 134 && this.coolantLevelPct < 15) {
        this.engineSeized = true;
      }
    } else {
      this.coolantTempC = THREE.MathUtils.lerp(this.coolantTempC, 88 + input.throttle * 7, dt * 0.4);
    }

    // 2. Oil pan rupture & lubrication starvation (classic BeamNG bottom-out / heavy frontal failure)
    if (this.oilPanDamaged) {
      const oilDrainRate = engineActive ? 4.8 + rpmLoad01 * 5.2 : 1.8;
      this.oilLevelPct = Math.max(0, this.oilLevelPct - oilDrainRate * dt);
      if (engineActive && this.oilLevelPct < 38) {
        const starveFactor = 1 - this.oilLevelPct / 38;
        this.oilTempC = Math.min(168, this.oilTempC + (3.5 + starveFactor * 9.5 + rpmLoad01 * 5.0) * dt);
        this.engineHealth = Math.max(0, this.engineHealth - (2.4 + starveFactor * 7.2) * dt);
        if (this.oilLevelPct < 8) {
          this.engineSeized = true;
        }
      }
    } else {
      this.oilTempC = THREE.MathUtils.lerp(this.oilTempC, 90 + rpmLoad01 * 18, dt * 0.25);
    }

    // 3. Fuel tank rupture
    if (this.fuelTankDamaged) {
      this.fuelLevelPct = Math.max(0, this.fuelLevelPct - 3.6 * dt);
      if (this.fuelLevelPct <= 0.1) {
        this.engineStalled = true;
      }
    }

    if (this.engineHealth < 16 || this.engineSeized) {
      this.engineStalled = true;
    }

    // Post-collision steering rack authority degradation (damaged steering / front suspension slows & restricts turning)
    const steeringComp = this.components.get('steering');
    const steeringIntegrity01 = THREE.MathUtils.clamp((steeringComp?.integrity ?? 100) / 100, 0.25, 1.0);
    const frontSusp01 = THREE.MathUtils.clamp(this.frontSuspensionHealth / 100, 0.25, 1.0);
    const steerAuthority = 0.55 + 0.45 * Math.min(steeringIntegrity01, frontSusp01);

    // Speed-sensitive steering smoothing (heavy, non-arcade feel)
    const speedSteerFactor = 1 / (1 + Math.pow(Math.abs(forwardSpeed) / 28, 1.55));
    const targetSteer =
      input.steer * this.spec.maxSteerAngleRad * Math.max(0.24, speedSteerFactor) * steerAuthority +
      this.steeringMisalignmentRad;
    const steerRate = 5.5 * (0.5 + 0.5 * steeringIntegrity01);
    this.steerCurrentRad = THREE.MathUtils.lerp(
      this.steerCurrentRad,
      THREE.MathUtils.clamp(targetSteer, -this.spec.maxSteerAngleRad, this.spec.maxSteerAngleRad),
      1 - Math.exp(-steerRate * dt)
    );

    // Automatic transmission shifting logic with brief realistic shift torque cut
    this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);
    this.shiftCutTimer = Math.max(0, this.shiftCutTimer - dt);
    if (assists.transmission === 'auto' && this.shiftCooldown <= 0) {
      if (input.brake > 0.25 && Math.abs(forwardSpeed) < 0.6 && this.speedMps < 1.2 && input.throttle < 0.1) {
        this.gear = -1;
        this.shiftCooldown = 0.25;
        this.shiftCutTimer = 0.08;
      } else if (input.throttle > 0.15 && this.gear === -1 && forwardSpeed > -0.6 && this.speedMps < 1.5) {
        this.gear = 1;
        this.shiftCooldown = 0.25;
        this.shiftCutTimer = 0.08;
      } else if (this.gear >= 1) {
        const upRpm = this.spec.redlineRpm * (0.76 + input.throttle * 0.16);
        const downRpm = this.spec.idleRpm + (this.spec.redlineRpm - this.spec.idleRpm) * 0.34;
        if (this.rpm > upRpm && this.gear < this.spec.gearRatios.length - 1) {
          this.gear++;
          this.shiftCooldown = 0.42;
          this.shiftCutTimer = 0.09;
        } else if (this.rpm < downRpm && this.gear > 1) {
          this.gear--;
          this.shiftCooldown = 0.38;
          this.shiftCutTimer = 0.07;
        }
      }
    }

    // Compute engine torque from bell-shaped torque curve & flywheel rotational inertia
    const activeGearIdx = this.gear === -1 ? 0 : Math.max(1, this.gear);
    const gearRatio = this.spec.gearRatios[activeGearIdx] ?? 1.0;
    const effectiveThrottle = this.engineStalled
      ? 0
      : this.gear === -1
      ? input.brake
      : input.throttle;
    const effectiveBrake = this.gear === -1 ? input.throttle : input.brake;

    // Average actively connected driven wheel angular speed (respecting driveshaft & per-wheel halfshaft breaks!)
    let drivenSpin = 0;
    let drivenCount = 0;
    for (const w of this.wheels) {
      if (w.detached || w.halfshaftBroken) continue;
      const rearCut = !w.isFront && this.driveshaftBroken;
      if (rearCut) continue;
      const isDriven =
        this.spec.drivetrain === 'AWD' ||
        (this.spec.drivetrain === 'FWD' && w.isFront) ||
        (this.spec.drivetrain === 'RWD' && !w.isFront);
      if (isDriven) {
        drivenSpin += w.spinRadPerSec;
        drivenCount++;
      }
    }
    const avgDrivenRadSec = drivenCount > 0 ? drivenSpin / drivenCount : 0;
    const wheelBasedRpm =
      drivenCount > 0
        ? Math.abs(avgDrivenRadSec) * Math.abs(gearRatio) * this.spec.finalDrive * (60 / (2 * Math.PI))
        : this.spec.idleRpm;

    // Integrate engine angular speed with real flywheel inertia (I_flywheel) + clutch slip
    // When driveshaft / all halfshafts snap (drivenCount === 0), engine free-revs to redline just like BeamNG!
    const flywheelI = this.spec.flywheelInertiaKgM2 ?? 0.25;
    if (this.engineStalled || this.engineSeized) {
      this.rpm = Math.max(0, this.rpm - (this.engineSeized ? 6500 : 2600) * dt);
    } else {
      const omegaEngine = (this.rpm * 2 * Math.PI) / 60;
      const omegaWheelEq = (Math.max(this.spec.idleRpm, wheelBasedRpm) * 2 * Math.PI) / 60;
      const drivetrainConnected = drivenCount > 0;
      const clutchStiffness = !drivetrainConnected ? 0 : this.shiftCutTimer > 0 ? 4.0 : 18.0;
      const freeRevTorque = effectiveThrottle * this.spec.maxTorqueNm * (drivetrainConnected ? 0.45 : 0.72);
      const internalFriction = (omegaEngine - (this.spec.idleRpm * 2 * Math.PI) / 60) * 0.22;
      const clutchTorque = (omegaWheelEq - omegaEngine) * clutchStiffness * flywheelI;
      const alphaEngine = (freeRevTorque - internalFriction + clutchTorque * 4.5) / Math.max(flywheelI, 0.08);
      const nextOmega = omegaEngine + alphaEngine * dt;
      const integratedRpm = (nextOmega * 60) / (2 * Math.PI);
      const clutchBlend = drivetrainConnected
        ? THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 3.5, 0.15, 0.85)
        : 0;
      const blendedRpm = THREE.MathUtils.lerp(
        integratedRpm,
        Math.max(this.spec.idleRpm, wheelBasedRpm),
        clutchBlend * (1 - Math.exp(-14 * dt))
      );
      this.rpm = THREE.MathUtils.clamp(blendedRpm, this.spec.idleRpm * 0.92, this.spec.redlineRpm);
    }

    // Turbo spool simulation
    if (this.spec.hasTurbo && !this.engineStalled) {
      const boostTarget =
        effectiveThrottle > 0.25 && this.rpm > this.spec.idleRpm * 1.8 && this.shiftCutTimer <= 0
          ? effectiveThrottle * Math.min(1.45, (this.rpm / this.spec.redlineRpm) * 1.7)
          : -0.25;
      this.turboBoostBar = THREE.MathUtils.lerp(this.turboBoostBar, boostTarget, 1 - Math.exp(-4.5 * dt));
    } else {
      this.turboBoostBar = 0;
    }

    // Torque curve factor (0.68 at idle -> 1.0 at peakTorqueRpm -> 0.82 at redline)
    const rpmNorm = (this.rpm - this.spec.peakTorqueRpm) / (this.spec.redlineRpm - this.spec.idleRpm);
    const curveFactor = Math.max(0.55, 1.0 - 0.9 * rpmNorm * rpmNorm);
    const healthFactor = this.engineStalled ? 0 : Math.max(0.2, this.engineHealth / 100);
    const thermalFactor = this.coolantTempC > 112 || this.oilTempC > 132 ? 0.62 : 1.0;
    const shiftCutFactor = this.shiftCutTimer > 0 ? 0.15 : 1.0;

    const revLimitFactor =
      wheelBasedRpm > this.spec.redlineRpm * 0.96
        ? THREE.MathUtils.clamp(1 - (wheelBasedRpm - this.spec.redlineRpm * 0.96) / (this.spec.redlineRpm * 0.08), 0, 1)
        : 1.0;
    const reverseGovernor =
      this.gear === -1 && forwardSpeed < -10.5
        ? THREE.MathUtils.clamp(1 - (-forwardSpeed - 10.5) / 2.5, 0, 1)
        : 1.0;

    let engineTorque =
      this.spec.maxTorqueNm *
      curveFactor *
      healthFactor *
      thermalFactor *
      shiftCutFactor *
      revLimitFactor *
      reverseGovernor *
      effectiveThrottle;
    if (effectiveThrottle < 0.05 && !this.engineStalled && Math.abs(forwardSpeed) > 1.5) {
      // Calibrated off-throttle engine braking (~0.04-0.06 G coasting deceleration in cruise gear)
      engineTorque = -this.spec.maxTorqueNm * 0.055 * Math.sign(forwardSpeed);
    }

    // Step 1: Raycast each wheel & compute suspension compression
    const d = this.spec.dimensions;
    const restLen = this.spec.suspensionRestLength;
    const maxTravel = this.spec.suspensionMaxTravel;

    this.absEngaged = false;
    this.tcsEngaged = false;
    this.escEngaged = false;

    for (const w of this.wheels) {
      w.prevCompression = w.compression;
      w.absActive = false;
      w.skidIntensity = 0;

      if (w.detached) {
        w.inContact = false;
        w.normalLoadN = 0;
        w.compression = 0;
        w.compressionNorm = 0;
        continue;
      }

      // Compute world ray origin and downward suspension ray direction
      _anchorW.copy(w.localAnchor).applyQuaternion(_quat).add(_pos);
      _rayDir.copy(_up).negate();

      const effRadius = w.punctured ? d.wheelRadius * 0.84 : d.wheelRadius;
      const suspHealth = w.isFront ? this.frontSuspensionHealth : this.rearSuspensionHealth;
      const cornerCollapseMult = w.suspensionBroken ? 0.52 : 1.0;
      const effRestLen = restLen * (0.55 + 0.45 * (suspHealth / 100)) * cornerCollapseMult;
      const maxRayLen = effRestLen + effRadius;

      const ray = new RAPIER.Ray(
        { x: _anchorW.x, y: _anchorW.y, z: _anchorW.z },
        { x: _rayDir.x, y: _rayDir.y, z: _rayDir.z }
      );

      // Exclude the vehicle's own rigid body from the suspension raycast
      const hit = world.castRayAndGetNormal(ray, maxRayLen, true, undefined, undefined, undefined, this.body);

      if (hit && hit.timeOfImpact >= 0 && hit.timeOfImpact <= maxRayLen) {
        w.inContact = true;
        const distToGround = hit.timeOfImpact;
        const currentLen = Math.max(0, distToGround - effRadius);
        w.compression = THREE.MathUtils.clamp(effRestLen - currentLen, 0, maxTravel * 1.25);
        w.compressionNorm = THREE.MathUtils.clamp(w.compression / Math.max(maxTravel, 0.05), 0, 1);
        w.contactPoint.copy(_anchorW).addScaledVector(_rayDir, distToGround);
        w.contactNormal.set(hit.normal.x, hit.normal.y, hit.normal.z).normalize();
      } else {
        w.inContact = false;
        w.compression = 0;
        w.compressionNorm = 0;
        w.normalLoadN = 0;
      }
    }

    // Step 2: Filter compression velocities & apply critically-calibrated Suspension + Damped Anti-Roll Bar + Pacejka Tire Forces
    // Compute ESC target yaw rate from Ackermann bicycle model
    const targetYawRate =
      Math.abs(forwardSpeed) > 3.5
        ? (forwardSpeed / d.wheelbase) * Math.tan(this.steerCurrentRad)
        : 0;
    const actualYawRate = _angVelW.dot(_up);
    const yawError = actualYawRate - targetYawRate;

    const tCfg = this.tuning;
    const com = this.body.worldCom();
    const velAlpha = 1 - Math.exp(-tCfg.compVelFilterHz * dt);

    // Pre-pass: compute smooth analytical compression velocity per wheel so anti-roll dampers can pair L/R cleanly
    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      if (!w.inContact || w.detached) {
        w.smoothCompVel = THREE.MathUtils.lerp(w.smoothCompVel, 0, velAlpha);
        continue;
      }
      _rVec.set(w.contactPoint.x - com.x, w.contactPoint.y - com.y, w.contactPoint.z - com.z);
      _wheelVel.copy(_angVelW).cross(_rVec).add(_velW);
      const rawCompVel = THREE.MathUtils.clamp(-_wheelVel.dot(w.contactNormal), -7.5, 7.5);
      w.smoothCompVel = THREE.MathUtils.lerp(w.smoothCompVel, rawCompVel, velAlpha);
    }

    // Damped Anti-Roll Bar forces per axle (spring + velocity damping prevents lateral roll wobble/jitter)
    const arbFrontSpring = (this.wheels[0].compression - this.wheels[1].compression) * this.spec.antiRollFront;
    const arbFrontDamp = (this.wheels[0].smoothCompVel - this.wheels[1].smoothCompVel) * tCfg.antiRollDamperFront;
    const arbFrontDelta = arbFrontSpring + arbFrontDamp;

    const arbRearSpring = (this.wheels[2].compression - this.wheels[3].compression) * this.spec.antiRollRear;
    const arbRearDamp = (this.wheels[2].smoothCompVel - this.wheels[3].smoothCompVel) * tCfg.antiRollDamperRear;
    const arbRearDelta = arbRearSpring + arbRearDamp;

    // Pre-compute exact Ackermann inner/outer front wheel steer angles (cot(delta_o) - cot(delta_i) = track / wheelbase)
    let frontLeftAckermann = this.steerCurrentRad;
    let frontRightAckermann = this.steerCurrentRad;
    if (Math.abs(this.steerCurrentRad) > 0.004) {
      const turnRadius = d.wheelbase / Math.tan(Math.abs(this.steerCurrentRad));
      const halfTrack = d.trackFront * 0.5;
      const innerAngle = Math.atan2(d.wheelbase, Math.max(0.45, turnRadius - halfTrack));
      const outerAngle = Math.atan2(d.wheelbase, turnRadius + halfTrack);
      if (this.steerCurrentRad > 0) {
        // Turning left (+X is left): FL is inner wheel (sharper), FR is outer wheel
        frontLeftAckermann = innerAngle;
        frontRightAckermann = outerAngle;
      } else {
        // Turning right: FR is inner wheel (sharper), FL is outer wheel
        frontLeftAckermann = -outerAngle;
        frontRightAckermann = -innerAngle;
      }
    }

    const lsdLock = this.spec.lsdLockingRatio ?? 0.35;
    const loadSensK = this.spec.tireLoadSensitivity ?? 0.14;
    const nominalPsi = this.spec.nominalTirePressurePsi ?? 35;

    let peakBrakeTemp = 38;
    let maxBrakeFade = 0;

    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      // Update tire air pressure loss if punctured
      if (w.punctured && w.tirePressurePsi > 4) {
        w.tirePressurePsi = Math.max(4, w.tirePressurePsi - 18 * dt);
      }

      // Convective brake rotor cooling (even when airborne/off-throttle)
      const coolCoeff = 0.018 + Math.min(this.speedMps, 45) * 0.0022;
      w.brakeTempC = Math.max(32, w.brakeTempC - (w.brakeTempC - 32) * coolCoeff * dt);

      if (!w.inContact || w.detached) {
        // Free-spinning wheel slowdown
        w.spinRadPerSec *= Math.exp(-2.2 * dt);
        w.spinAngle += w.spinRadPerSec * dt;
        if (w.brakeTempC > peakBrakeTemp) peakBrakeTemp = w.brakeTempC;
        continue;
      }

      // Apply exact Ackermann steering angle + collision-induced toe misalignment,
      // OR dynamic free-caster flutter when the steering tie rod has snapped (BeamNG mechanic!)
      if (w.isFront && w.tieRodBroken) {
        const roadCasterTorque =
          -w.slipAngleRad * Math.min(Math.abs(forwardSpeed), 25) * 1.35 +
          Math.sin(w.spinAngle * 2.2) * Math.min(Math.abs(forwardSpeed), 20) * 0.45;
        w.freeSteerVel += (roadCasterTorque - w.freeSteerVel * 5.2) * dt;
        w.freeSteerAngle = THREE.MathUtils.clamp(w.freeSteerAngle + w.freeSteerVel * dt, -0.72, 0.72);
        w.steerAngle = w.freeSteerAngle;
      } else {
        const baseSteer = w.isFront ? (w.isLeft ? frontLeftAckermann : frontRightAckermann) : 0;
        w.steerAngle = baseSteer + w.toeDamageRad;
        w.freeSteerAngle = w.steerAngle;
      }
      _wheelFwd.copy(_fwd).applyAxisAngle(_up, w.steerAngle);
      _wheelRight.copy(_right).applyAxisAngle(_up, w.steerAngle);

      // Velocity of contact patch: v_cm + omega x (p - com)
      _rVec.set(w.contactPoint.x - com.x, w.contactPoint.y - com.y, w.contactPoint.z - com.z);
      _wheelVel.copy(_angVelW).cross(_rVec).add(_velW);

      const suspHealth = w.isFront ? this.frontSuspensionHealth : this.rearSuspensionHealth;
      const cornerSuspMult = w.suspensionBroken ? 0.34 : 1.0;
      const springMult = (0.35 + 0.65 * (suspHealth / 100)) * cornerSuspMult;
      const springK = (w.isFront ? this.spec.springStiffnessFront : this.spec.springStiffnessRear) * springMult;

      const compVel = w.smoothCompVel;
      const baseDamperC = w.isFront
        ? compVel >= 0
          ? tCfg.damperCompressionFront
          : tCfg.damperReboundFront
        : compVel >= 0
        ? tCfg.damperCompressionRear
        : tCfg.damperReboundRear;
      const damperC = baseDamperC * (0.5 + 0.5 * (suspHealth / 100)) * (w.suspensionBroken ? 0.38 : 1.0);

      // Explicit-Euler stability cap prevents damper velocity inversion even at 2 substeps
      const cornerMass = w.isFront ? tCfg.frontCornerMassKg : tCfg.rearCornerMassKg;
      const maxStableDampForce =
        (cornerMass * Math.abs(compVel) * tCfg.maxDampingImpulseRatio) / Math.max(dt, 0.002);
      let rawDampForce = compVel * damperC;
      if (w.compression > maxTravel * 0.85 && compVel > 0) {
        rawDampForce *= tCfg.bumpStopDampingMult;
      }
      const clampedDampForce = THREE.MathUtils.clamp(
        rawDampForce,
        -maxStableDampForce,
        maxStableDampForce
      );

      let springForce = w.compression * springK + clampedDampForce;
      // Progressive bump stop near full travel
      if (w.compression > maxTravel * 0.85) {
        const excess = w.compression - maxTravel * 0.85;
        springForce += excess * springK * tCfg.bumpStopStiffnessMult;
      }

      // Add damped anti-roll bar transfer & clamp to physically stable maximum load per corner
      const arbForce = w.isFront
        ? w.isLeft
          ? arbFrontDelta
          : -arbFrontDelta
        : w.isLeft
        ? arbRearDelta
        : -arbRearDelta;
      const maxCornerForce = tCfg.totalMassKg * 9.81 * 2.4;
      springForce = THREE.MathUtils.clamp(springForce + arbForce, 0, maxCornerForce);
      w.normalLoadN = springForce;

      // Apply vertical suspension force at wheel contact point
      _forceVec.copy(w.contactNormal).multiplyScalar(springForce);
      this.body.addForceAtPoint(
        { x: _forceVec.x, y: _forceVec.y, z: _forceVec.z },
        { x: w.contactPoint.x, y: w.contactPoint.y, z: w.contactPoint.z },
        true
      );

      const vLong = _wheelVel.dot(_wheelFwd);
      const vLat = _wheelVel.dot(_wheelRight);

      // Query per-wheel road surface properties (asphalt, wet, gravel, grass, ice)
      const localSurface = surfaceQuery ? surfaceQuery(w.contactPoint.x, w.contactPoint.z) : null;
      const wheelBaseFriction = localSurface ? localSurface.friction : surfaceFriction;
      const surfaceRollMult = localSurface ? localSurface.rollingResistanceMult : 1.0;

      // Drive torque with realistic open / limited-slip differential (LSD) left-right bias
      // Respects central driveshaft snap (cuts rear axle) and per-wheel CV halfshaft breakage!
      const rearShaftCut = !w.isFront && this.driveshaftBroken;
      const isDriven =
        !w.halfshaftBroken &&
        !rearShaftCut &&
        (this.spec.drivetrain === 'AWD' ||
          (this.spec.drivetrain === 'FWD' && w.isFront) ||
          (this.spec.drivetrain === 'RWD' && !w.isFront));

      let driveForce = 0;
      if (isDriven && drivenCount > 0) {
        const pairIdx = i ^ 1; // FL<->FR (0<->1), RL<->RR (2<->3)
        const pairWheel = this.wheels[pairIdx];
        // Open differential loses torque if paired halfshaft snapped; LSD retains torque proportional to lsdLock
        const pairBrokenLoss =
          pairWheel && (pairWheel.halfshaftBroken || pairWheel.detached) ? 0.25 + lsdLock * 0.75 : 1.0;
        // LSD shifts torque toward slower-spinning wheel (higher grip) proportional to lsdLockingRatio
        const spinDiff = pairWheel && !pairWheel.detached ? pairWheel.spinRadPerSec - w.spinRadPerSec : 0;
        const diffBias = THREE.MathUtils.clamp(1 + Math.tanh(spinDiff * 0.25) * lsdLock * 0.45, 0.55, 1.45);
        // AWD center bias (42% front / 58% rear)
        const axleWeight =
          this.spec.drivetrain === 'AWD' ? (w.isFront ? 0.84 : 1.16) : 1.0;
        const wheelTorque =
          ((engineTorque * gearRatio * this.spec.finalDrive) / drivenCount) *
          diffBias *
          axleWeight *
          pairBrokenLoss;
        driveForce = wheelTorque / d.wheelRadius;
      }

      // Thermodynamic brake fade: brake rotor heats with braking power & fades progressively above 380°C
      const wheelFade01 = THREE.MathUtils.clamp((w.brakeTempC - 380) / 300, 0, 1) * 0.55;
      if (wheelFade01 > maxBrakeFade) maxBrakeFade = wheelFade01;

      // Post-collision braking degradation (damaged wheel/suspension reduces braking authority up to 38%)
      const wheelComp = this.components.get(w.componentId);
      const wheelHealth01 = THREE.MathUtils.clamp((wheelComp?.integrity ?? 100) / 100, 0.3, 1.0);
      const brakeDamageMult =
        (0.62 + 0.38 * Math.min(wheelHealth01, suspHealth / 100)) * (1 - wheelFade01);

      // Braking distribution (65% front, 35% rear) + handbrake locks rear wheels
      let brakeForceMag =
        effectiveBrake *
        (this.spec.brakeTorqueNm / d.wheelRadius) *
        (w.isFront ? 0.34 : 0.19) *
        brakeDamageMult;
      if (input.handbrake && !w.isFront) {
        brakeForceMag += (this.spec.brakeTorqueNm / d.wheelRadius) * 0.55 * brakeDamageMult;
      }

      // Accumulate brake rotor thermal energy (Q = F_brake * |vLong| * dt / C_rotor)
      if (brakeForceMag > 50 && Math.abs(vLong) > 0.6) {
        const rotorHeatCap = w.isFront ? 2800 : 2100;
        const clampedBrakePower = Math.min(brakeForceMag, w.normalLoadN * 1.1) * Math.abs(vLong);
        w.brakeTempC = Math.min(720, w.brakeTempC + (clampedBrakePower * dt) / rotorHeatCap);
      }
      if (w.brakeTempC > peakBrakeTemp) peakBrakeTemp = w.brakeTempC;

      // Electronic Stability Control (ESC) selective wheel braking
      if (assists.esc && Math.abs(yawError) > 0.22 && Math.abs(forwardSpeed) > 6) {
        const brakeThisWheel =
          (yawError > 0 && !w.isLeft && w.isFront) || (yawError < 0 && w.isLeft && w.isFront);
        if (brakeThisWheel) {
          brakeForceMag += Math.min(4500, Math.abs(yawError) * 5200);
          this.escEngaged = true;
        }
      }

      // Rolling resistance (higher on gravel/grass and dramatically higher when underinflated/punctured)
      const pressureRatio = THREE.MathUtils.clamp(w.tirePressurePsi / Math.max(nominalPsi, 10), 0.12, 1.05);
      const pressureRollMult = 1 + (1 - pressureRatio) * 4.5;
      const rollingRes =
        w.normalLoadN * this.spec.rollingResistance * surfaceRollMult * pressureRollMult;

      // Pacejka Tire Load Sensitivity: peak mu decreases smoothly under heavy vertical load transfer
      const loadRatio = w.normalLoadN / Math.max(w.eqLoadN, 500);
      const loadSensitivityFactor = THREE.MathUtils.clamp(
        1 - loadSensK * (loadRatio - 1),
        0.72,
        1.12
      );
      const pressureGripMult = 0.52 + 0.48 * pressureRatio;
      const camberPenalty = 1 - Math.min(0.28, Math.abs(w.camberDamageRad) * 0.75);
      const wheelSurfaceGrip =
        wheelBaseFriction * loadSensitivityFactor * pressureGripMult * camberPenalty;
      const maxPeakGripN = w.normalLoadN * wheelSurfaceGrip * this.spec.tireLong.D;

      // Requested longitudinal force before slip saturation
      let reqLongForce = driveForce;
      if (brakeForceMag > 1) {
        if (Math.abs(vLong) > 0.25) {
          reqLongForce -= Math.sign(vLong) * brakeForceMag;
        } else {
          // Static brake hold at standstill
          reqLongForce = -vLong * this.getTotalMassKg() * 2.5;
        }
      }
      if (Math.abs(vLong) > 0.1) {
        reqLongForce -= Math.sign(vLong) * rollingRes;
      }

      // Smooth C1 ABS modulation if braking exceeds peak tire grip (zero sawtooth jitter)
      let rawSlipRatio =
        maxPeakGripN > 50 ? THREE.MathUtils.clamp(reqLongForce / (maxPeakGripN * 1.15), -1, 1) : 0;
      if (
        assists.abs &&
        effectiveBrake > 0.2 &&
        Math.abs(vLong) > 2.5 &&
        Math.abs(rawSlipRatio) > tCfg.absSlipThreshold
      ) {
        w.absActive = true;
        this.absEngaged = true;
        rawSlipRatio = smoothClampSlip(rawSlipRatio, tCfg.absSlipThreshold, tCfg.absSlipCap);
      }

      // Smooth C1 TCS modulation if throttle spin exceeds peak traction (zero chugging oscillation)
      if (
        assists.tcs &&
        effectiveThrottle > 0.15 &&
        isDriven &&
        Math.abs(rawSlipRatio) > tCfg.tcsSlipThreshold
      ) {
        this.tcsEngaged = true;
        rawSlipRatio = smoothClampSlip(rawSlipRatio, tCfg.tcsSlipThreshold, tCfg.tcsSlipCap);
      }

      // Lateral slip angle
      const slipAngle =
        Math.abs(vLong) > 0.6 || Math.abs(vLat) > 0.4
          ? -Math.atan2(vLat, Math.max(Math.abs(vLong), 1.5))
          : 0;

      w.slipRatio = rawSlipRatio;
      w.slipAngleRad = slipAngle;

      // Evaluate Pacejka Magic Formula pure forces (with load sensitivity & tire pressure baked in)
      const effLoad = w.normalLoadN * wheelSurfaceGrip;
      const Fx0 = evalPacejka(rawSlipRatio, this.spec.tireLong, effLoad);
      const Fy0 = evalPacejka(slipAngle, this.spec.tireLat, effLoad);

      // Combined-slip Friction Ellipse weighting
      const sTot = Math.hypot(rawSlipRatio, Math.tan(THREE.MathUtils.clamp(slipAngle, -1.2, 1.2)));
      let Fx = Fx0;
      let Fy = Fy0;
      if (sTot > 0.001 && Math.abs(Fx0) > 1 && Math.abs(Fy0) > 1) {
        const wx = Math.abs(rawSlipRatio) / sTot;
        const wy = Math.abs(Math.tan(THREE.MathUtils.clamp(slipAngle, -1.2, 1.2))) / sTot;
        const maxFx = Math.abs(Fx0);
        const maxFy = Math.abs(Fy0);
        const radius =
          (maxFx * maxFy) / Math.sqrt(Math.pow(maxFy * wx, 2) + Math.pow(maxFx * wy, 2) + 1e-6);
        Fx = wx * radius * Math.sign(Fx0);
        Fy = wy * radius * Math.sign(Fy0);
      }

      // Smoothly blend low-speed lateral damping into Pacejka lateral force (zero transition pop or jitter)
      const lowSpdBlend = THREE.MathUtils.smoothstep(Math.abs(vLong), 0.35, 2.2);
      const linearLat = THREE.MathUtils.clamp(-vLat * tCfg.totalMassKg * 0.9, -effLoad, effLoad);
      Fy = THREE.MathUtils.lerp(linearLat, Fy, lowSpdBlend);

      // Cap longitudinal force to prevent reversing past zero when braking or parked (rock-solid standstill)
      if (brakeForceMag > 1 && Math.abs(vLong) < 0.8 && effectiveThrottle < 0.05) {
        Fx = THREE.MathUtils.clamp(-vLong * tCfg.totalMassKg * 0.95, -effLoad, effLoad);
      } else if (
        effectiveThrottle < 0.02 &&
        brakeForceMag <= 1 &&
        this.speedMps < tCfg.standstillHoldVelMps &&
        Math.abs(vLong) < tCfg.standstillHoldVelMps
      ) {
        Fx = THREE.MathUtils.clamp(-vLong * tCfg.totalMassKg * 0.9, -effLoad * 0.35, effLoad * 0.35);
      }

      // Apply horizontal tire forces at calibrated roll-center height (realistic body roll without jacking chatter)
      const forcePointY = Math.min(w.contactPoint.y + tCfg.rollCenterHeightOffset, com.y - 0.14);
      _forceVec
        .copy(_wheelFwd)
        .multiplyScalar(Fx)
        .addScaledVector(_wheelRight, Fy);

      this.body.addForceAtPoint(
        { x: _forceVec.x, y: _forceVec.y, z: _forceVec.z },
        { x: w.contactPoint.x, y: forcePointY, z: w.contactPoint.z },
        true
      );

      // Visual wheel spin rate (locked wheels stop spinning under non-ABS heavy braking)
      if (!w.absActive && effectiveBrake > 0.75 && !assists.abs && Math.abs(vLong) > 3) {
        w.spinRadPerSec = THREE.MathUtils.lerp(w.spinRadPerSec, 0, 1 - Math.exp(-15 * dt));
      } else if (input.handbrake && !w.isFront) {
        w.spinRadPerSec = 0;
      } else {
        const slipBonus = isDriven ? rawSlipRatio * 14 : 0;
        w.spinRadPerSec = vLong / d.wheelRadius + slipBonus;
      }
      w.spinAngle += w.spinRadPerSec * dt;

      // Skid & smoke intensity based on combined slip magnitude
      const slipMag = Math.hypot(rawSlipRatio, Math.abs(slipAngle) * 1.4);
      w.skidIntensity =
        this.speedMps > 2.2 && slipMag > 0.22
          ? THREE.MathUtils.clamp((slipMag - 0.22) * 2.2, 0, 1)
          : 0;
    }

    this.maxBrakeTempC = peakBrakeTemp;
    this.brakeFadePct = Math.round((maxBrakeFade / 0.55) * 100);

    // Step 3: Grounded chassis pitch & roll stabilization damping (leaves airborne flips unconstrained)
    let groundedWheels = 0;
    for (let i = 0; i < this.wheels.length; i++) {
      if (this.wheels[i].inContact && !this.wheels[i].detached) groundedWheels++;
    }
    if (groundedWheels >= 2) {
      const pitchRate = _angVelW.dot(_right);
      const rollRate = _angVelW.dot(_fwd);
      const stabScale = groundedWheels * 0.25;
      _forceVec
        .copy(_right)
        .multiplyScalar(-pitchRate * tCfg.pitchStabilizerDampNm * stabScale)
        .addScaledVector(_fwd, -rollRate * tCfg.rollStabilizerDampNm * stabScale);
      this.body.addTorque({ x: _forceVec.x, y: _forceVec.y, z: _forceVec.z }, true);
    }

    // Step 4: Aerodynamic Drag & Downforce
    if (this.speedMps > 0.5) {
      const airDensity = 1.225;
      const qDyn = 0.5 * airDensity * this.spec.frontalAreaM2 * this.speedMps * this.speedMps;
      const dragMag = qDyn * this.spec.dragCoefficient;
      const downforceMag = qDyn * (this.spec.downforceCoeff ?? 0.06);
      _forceVec
        .copy(_velW)
        .normalize()
        .multiplyScalar(-dragMag)
        .addScaledVector(_up, -downforceMag);
      this.body.addForce({ x: _forceVec.x, y: _forceVec.y, z: _forceVec.z }, true);
    }
  }

  public getWheelTelemetry(): WheelTelemetry[] {
    return this.wheels.map((w) => ({
      id: w.id,
      compression: Number(w.compressionNorm.toFixed(2)),
      loadN: Math.round(w.normalLoadN),
      slipRatio: Number(w.slipRatio.toFixed(2)),
      slipAngleDeg: Number(THREE.MathUtils.radToDeg(w.slipAngleRad).toFixed(1)),
      camberDeg: Number(THREE.MathUtils.radToDeg(w.camberDamageRad).toFixed(1)),
      toeDeg: Number(THREE.MathUtils.radToDeg(w.toeDamageRad).toFixed(1)),
      rpm: Math.round(Math.abs(w.spinRadPerSec) * (60 / (2 * Math.PI))),
      tirePressurePsi: Number(w.tirePressurePsi.toFixed(1)),
      brakeTempC: Math.round(w.brakeTempC),
      punctured: w.punctured,
      detached: w.detached,
      halfshaftBroken: w.halfshaftBroken,
      tieRodBroken: w.tieRodBroken,
      suspensionBroken: w.suspensionBroken,
      absActive: w.absActive,
      inContact: w.inContact,
    }));
  }

  public getComponentList(): ComponentStatus[] {
    return Array.from(this.components.values());
  }
}
