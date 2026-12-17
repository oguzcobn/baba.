import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {
  BreakGroupId,
  ComponentId,
  ControlInput,
  DamageAlertItem,
  DrivingAssists,
  SurfaceProperties,
  VehicleSpec,
} from '../types';
import { ProceduralTexturePack } from '../rendering/proceduralTextures';
import { SoftBodyDeformer } from '../physics/softBodyDeformer';
import { VehicleDynamics } from '../physics/vehicleDynamics';
import { DeterministicRng } from '../physics/physicsArchitecture';
import {
  BuiltVehicleRig,
  createVehicleAssembly,
  VehiclePhysicsTuning,
} from './vehicleFactory';

export interface DetachedDebrisItem {
  componentId: ComponentId;
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export interface CrashEventCallbackPayload {
  worldPoint: THREE.Vector3;
  worldNormal: THREE.Vector3;
  impulseNs: number;
  plasticEnergyJ: number;
  glassShattered: boolean;
  metalCrunched: boolean;
  detachedComponents: ComponentId[];
}

const _invQuat = new THREE.Quaternion();
const _localPt = new THREE.Vector3();
const _localNorm = new THREE.Vector3();
const _worldPos = new THREE.Vector3();
const _worldQuat = new THREE.Quaternion();
const _velW = new THREE.Vector3();
const _angVelW = new THREE.Vector3();
const _partVel = new THREE.Vector3();
const _rOffset = new THREE.Vector3();
const _shadowEuler = new THREE.Euler(0, 0, 0, 'YXZ');

export class VehicleInstance {
  public readonly spec: VehicleSpec;
  public readonly tuning: VehiclePhysicsTuning;
  public readonly dynamics: VehicleDynamics;
  public readonly deformer: SoftBodyDeformer;
  public readonly rig: BuiltVehicleRig;
  public readonly detachedDebris: DetachedDebrisItem[] = [];

  private world: RAPIER.World;
  private scene: THREE.Scene;
  private textures: ProceduralTexturePack;
  private rng: DeterministicRng;
  private initialSeed: number;
  public airbagScale = 0.001;
  private airbagElapsedSec = 0;
  private simAnimTime = 0;
  private blinkTimer = 0;
  private wiperPhase = 0;
  private engineVibPhase = 0;
  private prevStepLinVel = new THREE.Vector3();
  private localAccelSmooth = new THREE.Vector3();
  private dummyTorsoPitch = 0;
  private dummyTorsoRoll = 0;
  private appliedBrokenMounts = new Set<string>();
  private appliedBreakGroups = new Set<BreakGroupId>();
  private emittedAlertIds = new Set<string>();
  public readonly damageAlerts: DamageAlertItem[] = [];
  private windshieldStage = 0;
  private headlightCracked = false;

  // Previous & current physics-step transforms for silky-smooth render interpolation
  private prevPos = new THREE.Vector3();
  private prevQuat = new THREE.Quaternion();
  private currPos = new THREE.Vector3();
  private currQuat = new THREE.Quaternion();

  constructor(
    world: RAPIER.World,
    scene: THREE.Scene,
    spec: VehicleSpec,
    textures: ProceduralTexturePack,
    isSoftwareGl: boolean,
    spawnPos: THREE.Vector3,
    spawnYawRad = 0,
    ballastKg = 0
  ) {
    this.world = world;
    this.scene = scene;
    this.spec = spec;
    this.textures = textures;

    // Deterministic seed derived from vehicle spec & initial spawn state
    let h = 0x811c9dc5;
    for (let i = 0; i < spec.id.length; i++) {
      h = Math.imul(h ^ spec.id.charCodeAt(i), 0x01000193);
    }
    h = Math.imul(h ^ Math.round(spawnPos.x * 100), 0x01000193);
    h = Math.imul(h ^ Math.round(spawnPos.z * 100), 0x01000193);
    this.initialSeed = h >>> 0;
    this.rng = new DeterministicRng(this.initialSeed);

    const assembly = createVehicleAssembly(
      world,
      spec,
      textures,
      isSoftwareGl,
      spawnPos,
      spawnYawRad,
      ballastKg
    );
    this.tuning = assembly.tuning;
    this.dynamics = assembly.dynamics;
    this.deformer = assembly.deformer;
    this.rig = assembly.rig;

    this.syncPhysicsSnapshotsImmediate();
    this.scene.add(this.rig.root);
    this.scene.add(this.rig.contactShadowMesh);
    this.syncVisualTransform(
      0.016,
      {
        throttle: 0,
        brake: 0,
        steer: 0,
        handbrake: false,
        headlights: false,
        leftIndicator: false,
        rightIndicator: false,
        hazardLights: false,
      },
      false,
      1
    );
  }

  public syncPhysicsSnapshotsImmediate() {
    const t = this.dynamics.body.translation();
    const r = this.dynamics.body.rotation();
    this.prevPos.set(t.x, t.y, t.z);
    this.currPos.set(t.x, t.y, t.z);
    this.prevQuat.set(r.x, r.y, r.z, r.w);
    this.currQuat.set(r.x, r.y, r.z, r.w);
    this.dynamics.snapshotWheelStepState();
  }

  public snapshotPrePhysicsTransform() {
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    this.dynamics.snapshotWheelStepState();
  }

  public capturePostPhysicsTransform() {
    const t = this.dynamics.body.translation();
    const r = this.dynamics.body.rotation();
    this.currPos.set(t.x, t.y, t.z);
    this.currQuat.set(r.x, r.y, r.z, r.w);
  }

  public getChassisWorldPos(target = new THREE.Vector3()): THREE.Vector3 {
    const t = this.dynamics.body.translation();
    return target.set(t.x, t.y, t.z);
  }

  public getChassisWorldQuat(target = new THREE.Quaternion()): THREE.Quaternion {
    const r = this.dynamics.body.rotation();
    return target.set(r.x, r.y, r.z, r.w);
  }

  public getForwardDir(target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(0, 0, 1).applyQuaternion(this.getChassisWorldQuat(_worldQuat));
  }

  public setInitialVelocityKmh(speedKmh: number, yawAngleOffsetDeg = 0) {
    const speedMps = speedKmh / 3.6;
    const q = this.getChassisWorldQuat(_worldQuat);
    const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    if (yawAngleOffsetDeg !== 0) {
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(yawAngleOffsetDeg));
    }
    this.dynamics.body.setLinvel(
      { x: dir.x * speedMps, y: 0, z: dir.z * speedMps },
      true
    );
    // Spin wheels and match transmission gear/RPM to initial launch velocity
    const spin = speedMps / this.spec.dimensions.wheelRadius;
    for (const w of this.dynamics.wheels) {
      w.spinRadPerSec = spin;
    }
    const maxGear = Math.max(1, this.spec.gearRatios.length - 1);
    const cruiseGear =
      speedKmh > 105
        ? Math.min(maxGear, 5)
        : speedKmh > 70
        ? Math.min(maxGear, 4)
        : speedKmh > 40
        ? Math.min(maxGear, 3)
        : speedKmh > 18
        ? Math.min(maxGear, 2)
        : 1;
    this.dynamics.gear = cruiseGear;
    const gRatio = Math.abs(this.spec.gearRatios[cruiseGear] ?? 1.0);
    const matchedRpm = spin * gRatio * this.spec.finalDrive * (60 / (2 * Math.PI));
    this.dynamics.rpm = THREE.MathUtils.clamp(
      matchedRpm,
      this.spec.idleRpm,
      this.spec.redlineRpm * 0.92
    );
  }

  public stepPhysics(
    dt: number,
    input: ControlInput,
    assists: DrivingAssists,
    surfaceFriction: number,
    surfaceQuery?: (x: number, z: number) => SurfaceProperties
  ) {
    this.dynamics.step(this.world, dt, input, assists, surfaceFriction, surfaceQuery);
  }

  /**
   * Advances Stage 02 continuous physical-time XPBD soft-body structural solver,
   * breakable mechanical mounts, progressive Rapier compound colliders, 1-DOF physical hinges,
   * and Stage 06 physics-time synchronized animations (airbag inflation/deflation, dummy torso/belt,
   * windshield wipers, engine vibration). 100% deterministic & synchronized with slow-motion.
   */
  private pushDamageAlert(id: string, label: string, severity: 'warn' | 'critical') {
    if (this.emittedAlertIds.has(id)) return;
    this.emittedAlertIds.add(id);
    this.damageAlerts.push({
      id,
      label,
      severity,
      timestampSec: this.simAnimTime,
    });
    if (this.damageAlerts.length > 8) {
      this.damageAlerts.shift();
    }
  }

  private applyBrokenBreakGroups(groups: BreakGroupId[]) {
    for (const bg of groups) {
      if (this.appliedBreakGroups.has(bg)) continue;
      this.appliedBreakGroups.add(bg);

      switch (bg) {
        case 'hood_latch': {
          const hood = this.rig.detachables.get('hood');
          if (hood && !hood.detached) {
            hood.hingeLatched = false;
            hood.hingeAngVel -= 2.2;
          }
          this.pushDamageAlert('bg_hood_latch', 'Hood latch broken', 'warn');
          break;
        }
        case 'hood_hinges':
          this.pushDamageAlert('bg_hood_hinges', 'Hood cowl hinges fractured', 'critical');
          break;
        case 'trunk_latch': {
          const trunk = this.rig.detachables.get('trunk');
          if (trunk && !trunk.detached) {
            trunk.hingeLatched = false;
            trunk.hingeAngVel += 2.0;
          }
          this.pushDamageAlert('bg_trunk_latch', 'Trunk latch broken', 'warn');
          break;
        }
        case 'doorFL_latch':
        case 'doorFR_latch':
        case 'doorRL_latch':
        case 'doorRR_latch': {
          const compId = bg.replace('_latch', '') as ComponentId;
          const status = this.dynamics.components.get(compId);
          const part = this.rig.detachables.get(compId);
          if (part && !part.detached && !status?.jammed) {
            part.hingeLatched = false;
            part.hingeAngVel += Math.sign(part.hingeMaxAngle ?? 1) * 1.5;
            this.pushDamageAlert(`bg_${bg}`, `${compId.replace('door', 'Door ')} latch broken`, 'warn');
          }
          break;
        }
        case 'tierod_FL':
        case 'tierod_FR': {
          const idx = bg === 'tierod_FL' ? 0 : 1;
          const w = this.dynamics.wheels[idx];
          if (w && !w.detached && !w.tieRodBroken) {
            w.tieRodBroken = true;
            w.toeDamageRad += (w.isLeft ? 1 : -1) * 0.14;
            this.pushDamageAlert(`tierod_${w.id}`, `${w.id} steering tie rod snapped`, 'critical');
          }
          break;
        }
        case 'halfshaft_FL':
        case 'halfshaft_FR':
        case 'halfshaft_RL':
        case 'halfshaft_RR': {
          const mapIdx: Record<string, number> = {
            halfshaft_FL: 0,
            halfshaft_FR: 1,
            halfshaft_RL: 2,
            halfshaft_RR: 3,
          };
          const w = this.dynamics.wheels[mapIdx[bg]];
          if (w && !w.detached && !w.halfshaftBroken) {
            const driven =
              this.spec.drivetrain === 'AWD' ||
              (this.spec.drivetrain === 'FWD' && w.isFront) ||
              (this.spec.drivetrain === 'RWD' && !w.isFront);
            if (driven) {
              w.halfshaftBroken = true;
              this.pushDamageAlert(`halfshaft_${w.id}`, `${w.id} CV halfshaft broken`, 'critical');
            }
          }
          break;
        }
        case 'wheelhub_FL':
        case 'wheelhub_FR':
        case 'wheelhub_RL':
        case 'wheelhub_RR': {
          const mapIdx: Record<string, number> = {
            wheelhub_FL: 0,
            wheelhub_FR: 1,
            wheelhub_RL: 2,
            wheelhub_RR: 3,
          };
          const idx = mapIdx[bg];
          const wDyn = this.dynamics.wheels[idx];
          const wVis = this.rig.wheels[idx];
          if (wDyn && wVis && !wDyn.detached && !wDyn.suspensionBroken) {
            wDyn.suspensionBroken = true;
            wDyn.camberDamageRad += (wDyn.isLeft ? -1 : 1) * 0.16;
            wVis.brokenDroopRad = (wDyn.isLeft ? -1 : 1) * 0.22;
            this.pushDamageAlert(`susp_${wDyn.id}`, `${wDyn.id} suspension strut broken`, 'critical');
          }
          break;
        }
        case 'oilpan_guard':
          if (!this.dynamics.oilPanDamaged) {
            this.dynamics.oilPanDamaged = true;
            this.pushDamageAlert('oilpan', 'Oil pan ruptured — Oil leaking', 'critical');
          }
          break;
        case 'driveshaft_group':
          if (!this.dynamics.driveshaftBroken && this.spec.drivetrain !== 'FWD') {
            this.dynamics.driveshaftBroken = true;
            this.pushDamageAlert('driveshaft', 'Driveshaft broken — Rear drive lost', 'critical');
          }
          break;
        case 'engine_mounts':
          if (!this.dynamics.engineMountBroken) {
            this.dynamics.engineMountBroken = true;
            this.pushDamageAlert('eng_mounts', 'Engine mounts broken', 'warn');
          }
          break;
        case 'radiator_mounts':
          this.dynamics.radiatorHealth = Math.max(0, this.dynamics.radiatorHealth - 36);
          this.pushDamageAlert('radiator', 'Radiator damaged — Coolant leaking', 'warn');
          break;
        default:
          break;
      }
    }
  }

  private applyStructuralFailureEvents(buckledCrossmembers: string[], tornZones: string[]) {
    for (const label of buckledCrossmembers) {
      this.pushDamageAlert(`buckle_${label}`, `${label} buckled`, 'warn');
    }
    for (const z of tornZones) {
      const zoneLabel =
        z === 'front_crumple'
          ? 'Front crash-box seam torn'
          : z === 'engine_bay'
          ? 'Front frame-rail joint torn'
          : z === 'rear_crumple'
          ? 'Rear crumple seam torn'
          : z === 'left_side'
          ? 'Left sill/pillar weld torn'
          : z === 'right_side'
          ? 'Right sill/pillar weld torn'
          : z === 'cabin_roof'
          ? 'Roof pillar weld torn'
          : 'Structural chassis joint torn';
      this.pushDamageAlert(`tear_${z}`, zoneLabel, 'critical');
    }
  }

  public stepFixedDeformation(fixedDt: number, isRaining = false) {
    this.simAnimTime += fixedDt;

    // 1. Continuous physical-time XPBD solve (4 substeps @ 240 Hz inside deformer)
    this.deformer.stepContinuous(fixedDt);
    const contReport = this.deformer.consumeContinuousDamageReport();
    if (contReport.newlyBrokenBreakGroups.length > 0) {
      this.applyBrokenBreakGroups(contReport.newlyBrokenBreakGroups);
    }
    if (contReport.newlyBuckledCrossmembers.length > 0 || contReport.newlyTornZones.length > 0) {
      this.applyStructuralFailureEvents(contReport.newlyBuckledCrossmembers, contReport.newlyTornZones);
    }
    if (contReport.newlyBrokenMounts.length > 0) {
      for (const m of contReport.newlyBrokenMounts) {
        if (this.appliedBrokenMounts.has(m)) continue;
        this.appliedBrokenMounts.add(m);
        if (m === 'suspensionFL' || m === 'suspensionFR') {
          this.dynamics.frontSuspensionHealth = Math.max(15, this.dynamics.frontSuspensionHealth - 28);
          const idx = m === 'suspensionFL' ? 0 : 1;
          const wDyn = this.dynamics.wheels[idx];
          const wVis = this.rig.wheels[idx];
          if (wDyn && wVis) {
            wDyn.camberDamageRad += (wDyn.isLeft ? -1 : 1) * 0.14;
            wDyn.toeDamageRad += (wDyn.isLeft ? 1 : -1) * 0.09;
            wVis.brokenDroopRad = (wDyn.isLeft ? -1 : 1) * 0.18;
          }
        } else if (m === 'suspensionRL' || m === 'suspensionRR') {
          this.dynamics.rearSuspensionHealth = Math.max(15, this.dynamics.rearSuspensionHealth - 28);
          const idx = m === 'suspensionRL' ? 2 : 3;
          const wDyn = this.dynamics.wheels[idx];
          const wVis = this.rig.wheels[idx];
          if (wDyn && wVis) {
            wDyn.camberDamageRad += (wDyn.isLeft ? -1 : 1) * 0.12;
            wVis.brokenDroopRad = (wDyn.isLeft ? -1 : 1) * 0.15;
          }
        } else if (m === 'engine') {
          this.dynamics.engineHealth = Math.max(0, this.dynamics.engineHealth - 32);
        } else if (m === 'radiator') {
          this.dynamics.radiatorHealth = Math.max(0, this.dynamics.radiatorHealth - 38);
        } else if (m === 'hoodHinge') {
          const p = this.rig.detachables.get('hood');
          if (p) {
            p.hingeLatched = false;
            p.hingeAngVel -= 1.8;
          }
        } else if (m === 'trunkHinge') {
          const p = this.rig.detachables.get('trunk');
          if (p) {
            p.hingeLatched = false;
            p.hingeAngVel += 1.6;
          }
        } else if (m === 'doorFLHinge' || m === 'doorFRHinge' || m === 'doorRLHinge' || m === 'doorRRHinge') {
          const compId = m.replace('Hinge', '') as ComponentId;
          const p = this.rig.detachables.get(compId);
          if (p) {
            p.hingeLatched = false;
            p.hingeAngVel += Math.sign(p.hingeMaxAngle ?? 1) * 1.4;
          }
        }
      }
    }
    this.dynamics.updateDeformationColliders(this.deformer.getZoneIntrusionExtents());

    // BeamNG ongoing mechanical failure checks (torsional driveshaft snap, oil/thermal seizure, brake fade)
    if (
      !this.dynamics.driveshaftBroken &&
      this.spec.drivetrain !== 'FWD' &&
      this.deformer.getChassisTwistDeg() > 5.8
    ) {
      this.dynamics.driveshaftBroken = true;
      this.pushDamageAlert('driveshaft', 'Driveshaft snapped from chassis twist', 'critical');
    }
    if (this.dynamics.engineSeized) {
      if (this.dynamics.oilPanDamaged && this.dynamics.oilLevelPct < 10) {
        this.pushDamageAlert('eng_seize_oil', 'Engine seized — Oil starvation', 'critical');
      } else {
        this.pushDamageAlert('eng_seize_heat', 'Engine seized — Overheated', 'critical');
      }
    }
    if (this.dynamics.fuelTankDamaged && this.dynamics.fuelLevelPct <= 0.5) {
      this.pushDamageAlert('fuel_empty', 'Fuel tank empty — Engine stalled', 'critical');
    }
    if (this.dynamics.brakeFadePct >= 25) {
      this.pushDamageAlert('brake_fade', 'Brake fade warning — Rotors overheated', 'warn');
    }

    // 2. Measure true vehicle-local linear acceleration & yaw rate for physical hinges & occupant kinematics
    const lv = this.dynamics.body.linvel();
    const av = this.dynamics.body.angvel();
    _velW.set(lv.x, lv.y, lv.z);
    _angVelW.set(av.x, av.y, av.z);
    const invQ = this.getChassisWorldQuat(_worldQuat).invert();
    _rOffset
      .copy(_velW)
      .sub(this.prevStepLinVel)
      .multiplyScalar(1 / Math.max(fixedDt, 0.001))
      .applyQuaternion(invQ);
    this.prevStepLinVel.copy(_velW);
    const accelAlpha = 1 - Math.exp(-18 * fixedDt);
    this.localAccelSmooth.lerp(_rOffset, accelAlpha);

    const localForwardSpeed = _partVel.copy(_velW).applyQuaternion(invQ).z;
    const localYawRate = _angVelW.y;

    // 3. Integrate 1-DOF physical hinge dynamics (hood, trunk, doors) with real inertia, air lift & stops
    for (const part of this.rig.detachables.values()) {
      if (part.detached || !part.hingeAxis || part.hingeMaxAngle === undefined) continue;
      const status = this.dynamics.components.get(part.componentId);
      const integrity = status?.integrity ?? 100;

      // Unlatch automatically once panel latch sustains impact distortion
      if (part.hingeLatched && (integrity < 76 || Math.abs(part.currentHingeAngle) > 0.03)) {
        part.hingeLatched = false;
      }
      if (part.hingeLatched) continue;

      const maxA = part.hingeMaxAngle;
      const minStop = Math.min(0, maxA);
      const maxStop = Math.max(0, maxA);
      let torque = 0;

      if (part.hingeAxis === 'x') {
        // Hood (maxA < 0 opens up) / Trunk (maxA > 0 opens up): longitudinal braking/accel + aero ram air + gravity
        const isHood = part.componentId === 'hood';
        const gravDir = isHood ? 1 : -1; // gravity closes hood (+), closes trunk (-)
        const aeroLift = isHood
          ? -Math.max(0, localForwardSpeed) * Math.max(0, localForwardSpeed) * 0.0085
          : Math.max(0, localForwardSpeed) * 0.04;
        const inertialKick = isHood ? this.localAccelSmooth.z * 0.045 : -this.localAccelSmooth.z * 0.04;
        const bentSpring = (part.hingeRestTarget - part.currentHingeAngle) * 2.2;
        torque = gravDir * 3.4 + aeroLift + inertialKick + bentSpring - part.hingeAngVel * 3.6;
      } else {
        // Hinged side doors (Y axis): lateral acceleration + yaw centrifugal swing + air drag
        const sideSign = Math.sign(maxA || 1);
        const lateralSwing = -this.localAccelSmooth.x * sideSign * 0.075 + localYawRate * sideSign * 1.4;
        const airClose = -sideSign * Math.max(0, localForwardSpeed) * 0.14;
        const bentSpring = (part.hingeRestTarget - part.currentHingeAngle) * 1.6;
        torque = lateralSwing + airClose + bentSpring - part.hingeAngVel * 4.2;
      }

      part.hingeAngVel = THREE.MathUtils.clamp(part.hingeAngVel + torque * fixedDt, -9.5, 9.5);
      part.currentHingeAngle += part.hingeAngVel * fixedDt;

      // Inelastic mechanical hinge end-stops
      if (part.currentHingeAngle < minStop) {
        part.currentHingeAngle = minStop;
        if (part.hingeAngVel < 0) part.hingeAngVel = -part.hingeAngVel * 0.22;
      } else if (part.currentHingeAngle > maxStop) {
        part.currentHingeAngle = maxStop;
        if (part.hingeAngVel > 0) part.hingeAngVel = -part.hingeAngVel * 0.22;
      }
    }

    // 4. Stage 06 Physics-Time Synchronized Animations (airbags inflate -> hold -> vent deflate)
    if (this.dynamics.airbagsDeployed) {
      this.airbagElapsedSec += fixedDt;
      if (this.airbagElapsedSec < 0.045) {
        // Rapid 45 ms pyrotechnic inflation
        this.airbagScale = THREE.MathUtils.clamp(this.airbagElapsedSec / 0.045, 0.05, 1.0);
      } else if (this.airbagElapsedSec < 0.72) {
        // Full cushion hold during primary impact pulse
        this.airbagScale = 1.0;
      } else {
        // Controlled vent-port deflation down to ~44% soft deflated bag over 1.8 s
        const ventT = THREE.MathUtils.clamp((this.airbagElapsedSec - 0.72) / 1.8, 0, 1);
        this.airbagScale = THREE.MathUtils.lerp(1.0, 0.44, ventT);
      }
    }

    // 5. Crash-test dummy torso & seatbelt inertial response (3-point belt clamps forward pitch!)
    const decelG = THREE.MathUtils.clamp(-this.localAccelSmooth.z / 9.81, -2.5, 25);
    const latG = THREE.MathUtils.clamp(this.localAccelSmooth.x / 9.81, -12, 12);
    // Seatbelt pretensioner limits max torso forward lunge to ~0.34 rad even at 25 G
    const targetTorsoPitch = THREE.MathUtils.clamp(decelG * 0.065, -0.12, 0.34);
    const targetTorsoRoll = THREE.MathUtils.clamp(-latG * 0.045, -0.24, 0.24);
    const dummyAlpha = 1 - Math.exp(-14 * fixedDt);
    this.dummyTorsoPitch += (targetTorsoPitch - this.dummyTorsoPitch) * dummyAlpha;
    this.dummyTorsoRoll += (targetTorsoRoll - this.dummyTorsoRoll) * dummyAlpha;

    // 6. Windshield wipers (active in rain) & engine RPM vibration phase (100% physics-time!)
    if (isRaining && this.windshieldStage < 3) {
      this.wiperPhase += fixedDt * 3.8;
    } else if (this.wiperPhase > 0.01) {
      // Park smoothly back to rest
      const rem = this.wiperPhase % (Math.PI * 2);
      if (rem > 0.06 && rem < Math.PI * 2 - 0.06) {
        this.wiperPhase += fixedDt * 3.8;
      } else {
        this.wiperPhase = 0;
      }
    }

    if (!this.dynamics.engineStalled && this.dynamics.rpm > 100) {
      this.engineVibPhase += fixedDt * (this.dynamics.rpm / 60) * Math.PI * 0.5;
    }
    this.blinkTimer += fixedDt;
  }

  /**
   * Process a real measured collision contact from Rapier3D, drive XPBD soft-body deformation,
   * retract progressive compound colliders, apply component-level destruction, shatter glass,
   * deploy airbags, and detach broken parts with real mass/CoG/inertia updates.
   */
  public handleCollisionImpulse(
    worldPoint: THREE.Vector3,
    worldNormal: THREE.Vector3,
    impulseNs: number,
    impactRadiusM = 1.15,
    measuredG = 0,
    availableEnergyJ?: number
  ): CrashEventCallbackPayload {
    this.getChassisWorldPos(_worldPos);
    this.getChassisWorldQuat(_worldQuat);
    _invQuat.copy(_worldQuat).invert();

    // Transform world collision point & inward crush normal into vehicle local space
    _localPt.copy(worldPoint).sub(_worldPos).applyQuaternion(_invQuat);
    _localNorm.copy(worldNormal).applyQuaternion(_invQuat).normalize();

    // Tight localized soft-body impact footprint capped by real available rigid-body energy
    const response = this.deformer.applyLocalImpact(
      _localPt,
      _localNorm,
      impulseNs,
      impactRadiusM,
      availableEnergyJ
    );

    // Immediately process BeamNG JBeam breakGroup fractures, crossmember buckling & node tears
    if (response.newlyBrokenBreakGroups.length > 0) {
      this.applyBrokenBreakGroups(response.newlyBrokenBreakGroups);
    }
    if (response.newlyBuckledCrossmembers.length > 0 || response.newlyTornZones.length > 0) {
      this.applyStructuralFailureEvents(response.newlyBuckledCrossmembers, response.newlyTornZones);
    }
    this.dynamics.updateDeformationColliders(this.deformer.getZoneIntrusionExtents());

    let glassShattered = false;
    const detachedNow: ComponentId[] = [];
    const totalMassKg = this.dynamics.getTotalMassKg();
    // Prefer real measured 10ms sliding-window accelerometer G; fall back to impulse/mass estimate only in standalone tests
    const severityG =
      measuredG > 0.25 ? measuredG : impulseNs / Math.max(totalMassKg * 0.05, 40) / 9.80665;
    const dmgScale = THREE.MathUtils.clamp(impulseNs / (totalMassKg * 2.2), 0, 12);

    // Compute exact 3D spatial + directional inward crush weights
    // (_localNorm points INWARD along the push vector acting on this vehicle)
    const d = this.spec.dimensions;
    const halfL = d.length * 0.5;
    const halfW = d.width * 0.5;
    const chassisCenterY = d.groundClearance + 0.38;
    const beltLocalY = d.beltlineHeight - chassisCenterY;

    const frontWeight = THREE.MathUtils.clamp(-_localNorm.z, 0, 1);
    const rearWeight = THREE.MathUtils.clamp(_localNorm.z, 0, 1);
    const leftSideWeight = THREE.MathUtils.clamp(-_localNorm.x, 0, 1);
    const rightSideWeight = THREE.MathUtils.clamp(_localNorm.x, 0, 1);
    const roofWeight = THREE.MathUtils.clamp(-_localNorm.y, 0, 1);

    // Strict directional & spatial impact zones (prevents offset frontal hits from triggering side/rear zones)
    const isFrontHit =
      _localPt.z > halfL * 0.28 && (frontWeight > 0.25 || _localPt.z > halfL * 0.62);
    const isRearHit =
      _localPt.z < -halfL * 0.28 && (rearWeight > 0.25 || _localPt.z < -halfL * 0.62);
    const isRoofHit = _localPt.y > beltLocalY * 0.92 && roofWeight > 0.32;
    const isLeftCabinHit =
      _localPt.x > halfW * 0.42 &&
      Math.abs(_localPt.z) < halfL * 0.68 &&
      (leftSideWeight > 0.32 || isRoofHit);
    const isRightCabinHit =
      _localPt.x < -halfW * 0.42 &&
      Math.abs(_localPt.z) < halfL * 0.68 &&
      (rightSideWeight > 0.32 || isRoofHit);

    const isPureFront = isFrontHit && !isRearHit && !isLeftCabinHit && !isRightCabinHit && !isRoofHit;
    const isPureRear = isRearHit && !isFrontHit && !isLeftCabinHit && !isRightCabinHit && !isRoofHit;
    const isPureLeftSide =
      isLeftCabinHit && !isRightCabinHit && !isFrontHit && !isRearHit && !isRoofHit;
    const isPureRightSide =
      isRightCabinHit && !isLeftCabinHit && !isFrontHit && !isRearHit && !isRoofHit;

    // Precompute exact 3D distance from local impact point to each wheel hub
    const wheelDist = new Map<ComponentId, number>();
    for (const w of this.dynamics.wheels) {
      const dist = Math.hypot(
        _localPt.x - w.localAnchor.x,
        (_localPt.y - w.localAnchor.y) * 0.65,
        _localPt.z - w.localAnchor.z
      );
      wheelDist.set(w.componentId, dist);
    }

    // Apply soft-body structural stress propagation strictly gated by Euro NCAP / IIHS load paths
    for (const [compKey, rawDelta] of Object.entries(response.componentStressDelta)) {
      const compId = compKey as ComponentId;
      const status = this.dynamics.components.get(compId);
      if (!status || !rawDelta) continue;

      let delta = rawDelta;
      let minIntegrityFloor = 0;

      if (isPureFront) {
        // Pure frontal hits NEVER propagate damage to rear crumple zone, rear doors, or side mirrors
        if (
          compId === 'rearBumper' ||
          compId === 'trunk' ||
          compId === 'taillights' ||
          compId === 'exhaust' ||
          compId === 'suspensionRear' ||
          compId === 'wheelRL' ||
          compId === 'wheelRR' ||
          compId === 'doorRL' ||
          compId === 'doorRR' ||
          compId === 'mirrors' ||
          compId === 'sideWindows'
        ) {
          continue;
        }
        // FMVSS 206: Front doors may experience slight A-pillar frame warp on severe frontal crash,
        // but stay closed inside the UHSS safety cell and never fail structurally from longitudinal load alone
        if (compId === 'doorFL' || compId === 'doorFR') {
          delta *= 0.16;
          minIntegrityFloor = 56;
        }
        if (compId === 'wheelFL' || compId === 'wheelFR') {
          const wd = wheelDist.get(compId) ?? 99;
          if (wd > 1.08) continue;
        }
      } else if (isPureRear) {
        // Pure rear hits NEVER propagate damage to front crumple zone, engine, mirrors, or front doors
        if (
          compId === 'frontBumper' ||
          compId === 'hood' ||
          compId === 'headlights' ||
          compId === 'radiator' ||
          compId === 'engine' ||
          compId === 'steering' ||
          compId === 'suspensionFront' ||
          compId === 'wheelFL' ||
          compId === 'wheelFR' ||
          compId === 'doorFL' ||
          compId === 'doorFR' ||
          compId === 'mirrors' ||
          compId === 'windshield' ||
          compId === 'sideWindows'
        ) {
          continue;
        }
        if (compId === 'doorRL' || compId === 'doorRR') {
          delta *= 0.16;
          minIntegrityFloor = 58;
        }
        if (compId === 'wheelRL' || compId === 'wheelRR') {
          const wd = wheelDist.get(compId) ?? 99;
          if (wd > 1.08) continue;
        }
      } else if (isPureLeftSide) {
        if (
          compId === 'doorFR' ||
          compId === 'doorRR' ||
          compId === 'wheelFR' ||
          compId === 'wheelRR' ||
          compId === 'frontBumper' ||
          compId === 'rearBumper' ||
          compId === 'headlights' ||
          compId === 'taillights' ||
          compId === 'exhaust' ||
          compId === 'trunk' ||
          compId === 'hood'
        ) {
          continue;
        }
      } else if (isPureRightSide) {
        if (
          compId === 'doorFL' ||
          compId === 'doorRL' ||
          compId === 'wheelFL' ||
          compId === 'wheelRL' ||
          compId === 'frontBumper' ||
          compId === 'rearBumper' ||
          compId === 'headlights' ||
          compId === 'taillights' ||
          compId === 'exhaust' ||
          compId === 'trunk' ||
          compId === 'hood'
        ) {
          continue;
        }
      }

      status.integrity = Math.max(minIntegrityFloor, Math.round(status.integrity - delta));
    }

    const damageComp = (id: ComponentId, amount: number, minFloor = 0) => {
      if (amount <= 0) return;
      const c = this.dynamics.components.get(id);
      if (!c) return;
      c.integrity = Math.max(minFloor, Math.round(c.integrity - amount));
    };

    // Apply zone-specific mechanical consequences based on 3D contact location & inward load direction
    if (isFrontHit) {
      const fInt = Math.max(frontWeight, 0.45) * dmgScale;
      damageComp('frontBumper', fInt * 18);
      damageComp('headlights', fInt * 15);
      damageComp('radiator', fInt * 12);
      damageComp('hood', fInt * 13);
      damageComp('engine', fInt * 7.0);
      damageComp('suspensionFront', fInt * 7.5);
      damageComp('steering', fInt * 6.5);

      // Severe frontal A-pillar intrusion cracks windshield (laminated) and can jam front doors SHUT
      if (severityG > 16 || fInt > 3.2) {
        damageComp('windshield', fInt * 10.5);
      }
      if (fInt > 4.2) {
        // FMVSS 206: doors remain latched closed in warped aperture (jammed, NEVER swung open or detached)
        const dFL = this.dynamics.components.get('doorFL');
        const dFR = this.dynamics.components.get('doorFR');
        if (dFL && _localPt.x > -halfW * 0.35) dFL.jammed = true;
        if (dFR && _localPt.x < halfW * 0.35) dFR.jammed = true;
      }

      // IIHS 25% Small-Overlap / corner impact: damage front wheel ONLY when contact reaches that wheel well
      const flDist = wheelDist.get('wheelFL') ?? 99;
      const frDist = wheelDist.get('wheelFR') ?? 99;
      if (flDist < 1.08) {
        const prox = THREE.MathUtils.clamp(1 - flDist / 1.08, 0.18, 1);
        damageComp('wheelFL', fInt * 14 * prox);
      }
      if (frDist < 1.08) {
        const prox = THREE.MathUtils.clamp(1 - frDist / 1.08, 0.18, 1);
        damageComp('wheelFR', fInt * 14 * prox);
      }
    }

    if (isRearHit) {
      const rInt = Math.max(rearWeight, 0.45) * dmgScale;
      damageComp('rearBumper', rInt * 18);
      damageComp('taillights', rInt * 15);
      damageComp('trunk', rInt * 13);
      damageComp('exhaust', rInt * 16);
      damageComp('suspensionRear', rInt * 7.5);

      const rlDist = wheelDist.get('wheelRL') ?? 99;
      const rrDist = wheelDist.get('wheelRR') ?? 99;
      if (rlDist < 1.08) {
        const prox = THREE.MathUtils.clamp(1 - rlDist / 1.08, 0.18, 1);
        damageComp('wheelRL', rInt * 14 * prox);
      }
      if (rrDist < 1.08) {
        const prox = THREE.MathUtils.clamp(1 - rrDist / 1.08, 0.18, 1);
        damageComp('wheelRR', rInt * 14 * prox);
      }
    }

    if (isLeftCabinHit) {
      const sInt = Math.max(leftSideWeight, isRoofHit ? 0.55 : 0.45) * dmgScale;
      const frontDoorShare = THREE.MathUtils.clamp(
        (_localPt.z + halfL * 0.25) / (halfL * 0.55),
        0.15,
        1.0
      );
      const rearDoorShare = THREE.MathUtils.clamp(
        (halfL * 0.2 - _localPt.z) / (halfL * 0.55),
        0.15,
        1.0
      );
      damageComp('doorFL', sInt * 16 * frontDoorShare);
      damageComp('doorRL', sInt * 14 * rearDoorShare);
      damageComp('sideWindows', sInt * 15);
      // Side mirror sits on front door near A-pillar
      if (_localPt.z > -halfL * 0.12 && _localPt.z < halfL * 0.58) {
        damageComp('mirrors', sInt * 22);
      }
      const flDist = wheelDist.get('wheelFL') ?? 99;
      const rlDist = wheelDist.get('wheelRL') ?? 99;
      if (flDist < 1.08) damageComp('wheelFL', sInt * 13 * (1 - flDist / 1.08));
      if (rlDist < 1.08) damageComp('wheelRL', sInt * 13 * (1 - rlDist / 1.08));
    }

    if (isRightCabinHit) {
      const sInt = Math.max(rightSideWeight, isRoofHit ? 0.55 : 0.45) * dmgScale;
      const frontDoorShare = THREE.MathUtils.clamp(
        (_localPt.z + halfL * 0.25) / (halfL * 0.55),
        0.15,
        1.0
      );
      const rearDoorShare = THREE.MathUtils.clamp(
        (halfL * 0.2 - _localPt.z) / (halfL * 0.55),
        0.15,
        1.0
      );
      damageComp('doorFR', sInt * 16 * frontDoorShare);
      damageComp('doorRR', sInt * 14 * rearDoorShare);
      damageComp('sideWindows', sInt * 15);
      if (_localPt.z > -halfL * 0.12 && _localPt.z < halfL * 0.58) {
        damageComp('mirrors', sInt * 22);
      }
      const frDist = wheelDist.get('wheelFR') ?? 99;
      const rrDist = wheelDist.get('wheelRR') ?? 99;
      if (frDist < 1.08) damageComp('wheelFR', sInt * 13 * (1 - frDist / 1.08));
      if (rrDist < 1.08) damageComp('wheelRR', sInt * 13 * (1 - rrDist / 1.08));
    }

    if (isRoofHit) {
      const roofInt = Math.max(roofWeight, 0.5) * dmgScale;
      damageComp('windshield', roofInt * 16);
      damageComp('sideWindows', roofInt * 15);
      damageComp('mirrors', roofInt * 14);
      damageComp('chassis', roofInt * 5.5);
    }

    damageComp('chassis', dmgScale * 4.2);

    // Sync mechanical scalars on VehicleDynamics
    this.dynamics.engineHealth = this.dynamics.components.get('engine')?.integrity ?? 100;
    this.dynamics.radiatorHealth = this.dynamics.components.get('radiator')?.integrity ?? 100;
    this.dynamics.frontSuspensionHealth =
      this.dynamics.components.get('suspensionFront')?.integrity ?? 100;
    this.dynamics.rearSuspensionHealth =
      this.dynamics.components.get('suspensionRear')?.integrity ?? 100;

    // BeamNG-inspired undercarriage, oil pan, radiator, driveshaft & fuel tank rupture checks
    const deltaVImpactMps = impulseNs / Math.max(totalMassKg, 400);
    const isUndercarriageHit = _localPt.y < -0.12 && _localNorm.y > 0.35 && deltaVImpactMps > 5.2;

    if (
      !this.dynamics.oilPanDamaged &&
      ((isUndercarriageHit && _localPt.z > 0.15) ||
        (isFrontHit && deltaVImpactMps > 11.5 && this.dynamics.engineHealth < 66))
    ) {
      this.dynamics.oilPanDamaged = true;
      this.pushDamageAlert('oilpan', 'Oil pan ruptured — Oil leaking', 'critical');
    }
    if (this.dynamics.radiatorHealth < 65) {
      this.pushDamageAlert('radiator', 'Radiator damaged — Coolant leaking', 'warn');
    }
    if (
      !this.dynamics.driveshaftBroken &&
      this.spec.drivetrain !== 'FWD' &&
      ((isUndercarriageHit && Math.abs(_localPt.z) < halfL * 0.52 && deltaVImpactMps > 6.8) ||
        (isRearHit && deltaVImpactMps > 16.5 && this.dynamics.rearSuspensionHealth < 55))
    ) {
      this.dynamics.driveshaftBroken = true;
      this.pushDamageAlert('driveshaft', 'Driveshaft broken — Rear drive lost', 'critical');
    }
    if (
      !this.dynamics.fuelTankDamaged &&
      ((isUndercarriageHit && _localPt.z < -0.35 && deltaVImpactMps > 6.5) ||
        (isRearHit && deltaVImpactMps > 14.5))
    ) {
      this.dynamics.fuelTankDamaged = true;
      this.pushDamageAlert('fueltank', 'Fuel tank ruptured — Fuel leaking', 'critical');
    }

    // Steering rack misalignment under asymmetric front impacts
    const steerStatus = this.dynamics.components.get('steering');
    if (isFrontHit && steerStatus && steerStatus.integrity < 85) {
      const biasDir = _localPt.x >= 0 ? 1 : -1;
      const loss = (100 - steerStatus.integrity) / 100;
      this.dynamics.steeringMisalignmentRad = THREE.MathUtils.clamp(
        this.dynamics.steeringMisalignmentRad + biasDir * loss * 0.045,
        -0.22,
        0.22
      );
    }

    // BeamNG Wheel, Tie-Rod, Halfshaft, Strut & Hub Damage on direct wheel-well contact
    for (let i = 0; i < this.dynamics.wheels.length; i++) {
      const w = this.dynamics.wheels[i];
      const wVis = this.rig.wheels[i];
      const wComp = this.dynamics.components.get(w.componentId);
      if (!wComp) continue;
      const wDist = wheelDist.get(w.componentId) ?? 99;

      if (wComp.integrity < 72 && !w.detached) {
        const dmg = (72 - wComp.integrity) / 72;
        w.camberDamageRad = (w.isLeft ? 1 : -1) * dmg * 0.24;
        w.toeDamageRad = (w.isLeft ? -1 : 1) * dmg * 0.16;
      }
      // Front steering tie rod snaps under severe corner/wheel hit -> dynamic free-caster flutter
      if (w.isFront && !w.detached && !w.tieRodBroken && wDist < 1.12 && wComp.integrity < 56 && deltaVImpactMps > 6.8) {
        w.tieRodBroken = true;
        this.pushDamageAlert(`tierod_${w.id}`, `${w.id} steering tie rod snapped`, 'critical');
      }
      // CV halfshaft snaps under heavy corner/axle hit
      const isDrivenWheel =
        this.spec.drivetrain === 'AWD' ||
        (this.spec.drivetrain === 'FWD' && w.isFront) ||
        (this.spec.drivetrain === 'RWD' && !w.isFront);
      if (isDrivenWheel && !w.detached && !w.halfshaftBroken && wDist < 1.12 && wComp.integrity < 46 && deltaVImpactMps > 7.8) {
        w.halfshaftBroken = true;
        this.pushDamageAlert(`halfshaft_${w.id}`, `${w.id} CV halfshaft broken`, 'critical');
      }
      // Corner suspension strut / control arm snaps -> dramatic ride-height sag & camber collapse
      if (!w.detached && !w.suspensionBroken && wDist < 1.12 && wComp.integrity < 36 && deltaVImpactMps > 8.6) {
        w.suspensionBroken = true;
        if (wVis) wVis.brokenDroopRad = (w.isLeft ? -1 : 1) * 0.24;
        this.pushDamageAlert(`susp_${w.id}`, `${w.id} suspension strut broken`, 'critical');
      }
      if (wComp.integrity < 45 && !w.punctured) {
        w.punctured = true;
        wComp.punctured = true;
        this.pushDamageAlert(`tire_${w.id}`, `${w.id} tire punctured`, 'warn');
      }
      if (wComp.integrity < 16 && !w.detached && wDist < 1.08 && dmgScale > 2.2) {
        this.detachWheel(i, worldNormal);
        wComp.detached = true;
        detachedNow.push(w.componentId);
        this.pushDamageAlert(`hub_${w.id}`, `${w.id} wheel hub sheared off`, 'critical');
      }
    }

    // Progressive 3-stage laminated windshield damage (Stage 1 spiderweb -> Stage 2 heavily crazed -> Stage 3 shatter)
    const wsComp = this.dynamics.components.get('windshield');
    if (wsComp) {
      if (wsComp.integrity < 76 && this.windshieldStage < 1) {
        this.windshieldStage = 1;
        wsComp.cracked = true;
        this.rig.windshieldMaterial.color.set('#334252');
        this.rig.windshieldMaterial.normalMap = this.textures.glassCrackNormal;
        this.rig.windshieldMaterial.normalScale.set(1.5, 1.5);
        this.rig.windshieldMaterial.emissive.set('#c8dcf0');
        this.rig.windshieldMaterial.emissiveMap = this.textures.glassCrackAlpha;
        this.rig.windshieldMaterial.emissiveIntensity = 0.42;
        this.rig.windshieldMaterial.roughness = 0.26;
        this.rig.windshieldMaterial.opacity = 0.8;
        this.rig.windshieldMaterial.needsUpdate = true;
        glassShattered = true;
      }
      if (wsComp.integrity < 46 && this.windshieldStage < 2) {
        this.windshieldStage = 2;
        wsComp.cracked = true;
        this.rig.windshieldMaterial.color.set('#5a6b7d');
        this.rig.windshieldMaterial.normalMap = this.textures.glassCrackNormal;
        this.rig.windshieldMaterial.normalScale.set(2.4, 2.4);
        this.rig.windshieldMaterial.emissive.set('#dce8f4');
        this.rig.windshieldMaterial.emissiveMap = this.textures.glassCrackHeavyAlpha;
        this.rig.windshieldMaterial.emissiveIntensity = 0.62;
        this.rig.windshieldMaterial.roughness = 0.46;
        this.rig.windshieldMaterial.opacity = 0.92;
        this.rig.windshieldMaterial.needsUpdate = true;
        glassShattered = true;
      }
      if (wsComp.integrity < 22 && !wsComp.shattered) {
        this.windshieldStage = 3;
        wsComp.shattered = true;
        this.rig.windshieldMesh.visible = false;
        glassShattered = true;
        this.pushDamageAlert('windshield', 'Windshield shattered', 'warn');
      }
    }
    const swComp = this.dynamics.components.get('sideWindows');
    if (swComp) {
      if (swComp.integrity < 68 && !swComp.cracked) {
        swComp.cracked = true;
        this.rig.glassMaterial.color.set('#354454');
        this.rig.glassMaterial.normalMap = this.textures.glassCrackNormal;
        this.rig.glassMaterial.normalScale.set(1.4, 1.4);
        this.rig.glassMaterial.emissive.set('#c4d8ec');
        this.rig.glassMaterial.emissiveMap = this.textures.glassCrackAlpha;
        this.rig.glassMaterial.emissiveIntensity = 0.36;
        this.rig.glassMaterial.roughness = 0.28;
        this.rig.glassMaterial.opacity = 0.8;
        this.rig.glassMaterial.needsUpdate = true;
        glassShattered = true;
      }
      if (swComp.integrity < 38 && !swComp.shattered) {
        swComp.shattered = true;
        for (const m of this.rig.sideGlassMeshes) {
          m.visible = false;
        }
        glassShattered = true;
      }
    }

    // Headlight destruction
    const hlComp = this.dynamics.components.get('headlights');
    if (hlComp && hlComp.integrity < 40) {
      this.rig.headlightMat.emissiveIntensity = 0;
      this.rig.headlightSpotL.intensity = 0;
      this.rig.headlightSpotR.intensity = 0;
    }

    // SRS Airbag Deployment trigger on severe frontal/side/rollover deceleration
    // (Never deploy front steering-wheel/dash airbags during a pure rear-end impact)
    const deltaVMps = impulseNs / Math.max(totalMassKg, 400);
    if (
      !isPureRear &&
      ((severityG > 18 && deltaVMps >= 5.0) || this.deformer.getMaxDeformationMm() >= 150) &&
      !this.dynamics.airbagsDeployed
    ) {
      this.dynamics.airbagsDeployed = true;
      const ab = this.dynamics.components.get('airbags');
      if (ab) {
        ab.deployed = true;
        ab.integrity = 0;
      }
      this.rig.airbagDriverMesh.visible = true;
      this.rig.airbagPassengerMesh.visible = true;
      this.pushDamageAlert('airbags', 'SRS Airbags deployed', 'critical');
    }

    // Hinged panel buckling / opening & FMVSS 206 / 113 physically gated detachment
    for (const [compId, part] of this.rig.detachables.entries()) {
      if (part.detached) continue;
      const compStatus = this.dynamics.components.get(compId);
      if (!compStatus) continue;

      // 1. Progressive hinge buckling — ONLY when THAT panel's own zone is struck
      if (part.hingeAxis && part.hingeMaxAngle !== undefined) {
        if (compId === 'hood' && (isFrontHit || isRoofHit) && compStatus.integrity < 80) {
          // FMVSS 113: hood latch pops & buckles upward in an inverted-V while rear cowl hinges retain it
          const openFrac = THREE.MathUtils.clamp((80 - compStatus.integrity) / 68, 0, 1);
          part.currentHingeAngle = part.hingeMaxAngle * openFrac * 0.52;
        } else if (compId === 'trunk' && (isRearHit || isRoofHit) && compStatus.integrity < 78) {
          const openFrac = THREE.MathUtils.clamp((78 - compStatus.integrity) / 60, 0, 1);
          part.currentHingeAngle = part.hingeMaxAngle * openFrac * 0.68;
        } else if (
          (compId === 'doorFL' && ((isLeftCabinHit && _localPt.z > -halfL * 0.18) || isRoofHit)) ||
          (compId === 'doorRL' && ((isLeftCabinHit && _localPt.z < halfL * 0.18) || isRoofHit)) ||
          (compId === 'doorFR' && ((isRightCabinHit && _localPt.z > -halfL * 0.18) || isRoofHit)) ||
          (compId === 'doorRR' && ((isRightCabinHit && _localPt.z < halfL * 0.18) || isRoofHit))
        ) {
          // FMVSS 206: doors ONLY pop ajar on direct lateral/rollover damage to THAT door
          if (compStatus.integrity < 58) {
            const openFrac = THREE.MathUtils.clamp((58 - compStatus.integrity) / 46, 0, 1);
            part.currentHingeAngle = part.hingeMaxAngle * openFrac * 0.55;
            compStatus.jammed = true;
          }
        }
      }

      // 2. Strict Zone-Gated Detachment Rules calibrated against physical delta-V (m/s)
      let canDetach = false;
      switch (compId) {
        case 'frontBumper':
          canDetach =
            isFrontHit && _localPt.z > halfL * 0.35 && compStatus.integrity <= 28 && deltaVMps > 11.5;
          break;
        case 'hood':
          // FMVSS 113: dual cowl hinges retain buckled hood through 64-100 km/h frontal hits;
          // detaches only under catastrophic frontal shear (>112 km/h, deltaV > 31 m/s) or severe rollover
          canDetach =
            compStatus.integrity <= 6 &&
            ((isFrontHit && _localPt.z > halfL * 0.15 && deltaVMps > 31.0) ||
              (isRoofHit && deltaVMps > 16.0));
          break;
        case 'rearBumper':
          canDetach =
            isRearHit && _localPt.z < -halfL * 0.35 && compStatus.integrity <= 28 && deltaVMps > 11.5;
          break;
        case 'exhaust':
          canDetach =
            isRearHit && _localPt.z < -halfL * 0.3 && compStatus.integrity <= 30 && deltaVMps > 11.5;
          break;
        case 'trunk':
          canDetach =
            isRearHit && _localPt.z < -halfL * 0.22 && compStatus.integrity <= 14 && deltaVMps > 25.0;
          break;
        case 'doorFL':
          canDetach =
            ((isLeftCabinHit && _localPt.z > -halfL * 0.18) || isRoofHit) &&
            compStatus.integrity <= 12 &&
            deltaVMps > 15.5;
          break;
        case 'doorRL':
          canDetach =
            ((isLeftCabinHit && _localPt.z < halfL * 0.18) || isRoofHit) &&
            compStatus.integrity <= 12 &&
            deltaVMps > 15.5;
          break;
        case 'doorFR':
          canDetach =
            ((isRightCabinHit && _localPt.z > -halfL * 0.18) || isRoofHit) &&
            compStatus.integrity <= 12 &&
            deltaVMps > 15.5;
          break;
        case 'doorRR':
          canDetach =
            ((isRightCabinHit && _localPt.z < halfL * 0.18) || isRoofHit) &&
            compStatus.integrity <= 12 &&
            deltaVMps > 15.5;
          break;
        case 'mirrors':
          canDetach =
            (((isLeftCabinHit || isRightCabinHit) &&
              _localPt.z > -halfL * 0.12 &&
              _localPt.z < halfL * 0.58) ||
              isRoofHit) &&
            compStatus.integrity <= 46 &&
            deltaVMps > 7.0;
          break;
        default:
          canDetach = false;
          break;
      }

      if (canDetach) {
        this.detachBodyPart(compId, worldNormal);
        compStatus.detached = true;
        detachedNow.push(compId);
        this.pushDamageAlert(`detach_${compId}`, `${compStatus.label} detached`, 'warn');
      }
    }

    return {
      worldPoint: worldPoint.clone(),
      worldNormal: worldNormal.clone(),
      impulseNs,
      plasticEnergyJ: response.plasticEnergyJ,
      glassShattered,
      metalCrunched: impulseNs > totalMassKg * 1.1,
      detachedComponents: detachedNow,
    };
  }

  private detachBodyPart(compId: ComponentId, impactNormalW?: THREE.Vector3) {
    const part = this.rig.detachables.get(compId);
    if (!part || part.detached) return;
    part.detached = true;
    this.deformer.markComponentDetached(compId);

    // Measure exact world transform of the part before detaching
    part.group.updateWorldMatrix(true, false);
    const wPos = new THREE.Vector3();
    const wQuat = new THREE.Quaternion();
    part.group.getWorldPosition(wPos);
    part.group.getWorldQuaternion(wQuat);

    // Inherit true chassis linear + angular momentum (v = v_cm + omega x r) with modest physical shear
    // (No cartoonish upward/outward explosion impulse — torn parts tumble and scrape realistically)
    this.getChassisWorldPos(_worldPos);
    const lv = this.dynamics.body.linvel();
    const av = this.dynamics.body.angvel();
    _velW.set(lv.x, lv.y, lv.z);
    _angVelW.set(av.x, av.y, av.z);
    _rOffset.copy(wPos).sub(_worldPos);
    _partVel.copy(_angVelW).cross(_rOffset).add(_velW);
    _partVel.y += 0.32;
    if (_rOffset.lengthSq() > 0.001) {
      _partVel.addScaledVector(_rOffset.clone().normalize(), 0.42);
    }
    if (impactNormalW) {
      _partVel.addScaledVector(impactNormalW, 0.55);
    }

    // Re-parent into scene root as an independent physical object
    this.rig.root.remove(part.group);
    part.group.position.copy(wPos);
    part.group.quaternion.copy(wQuat);
    this.scene.add(part.group);

    // Subtract detached hardware mass from vehicle rigid body (updates CoG & inertia tensor)
    this.dynamics.removeDetachedMass(part.massKg, part.restPos);

    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(wPos.x, wPos.y, wPos.z)
      .setRotation({ x: wQuat.x, y: wQuat.y, z: wQuat.z, w: wQuat.w })
      .setCcdEnabled(true)
      .setLinvel(_partVel.x, _partVel.y, _partVel.z)
      .setAngvel({
        x: av.x + this.rng.signed(1.05),
        y: av.y + this.rng.signed(1.05),
        z: av.z + this.rng.signed(1.05),
      })
      .setLinearDamping(0.28)
      .setAngularDamping(0.48);
    const rb = this.world.createRigidBody(rbDesc);

    const colDesc = RAPIER.ColliderDesc.cuboid(
      Math.max(0.06, part.halfExtents.x),
      Math.max(0.06, part.halfExtents.y),
      Math.max(0.06, part.halfExtents.z)
    )
      .setMass(part.massKg)
      .setFriction(0.72)
      .setRestitution(0.12);
    const col = this.world.createCollider(colDesc, rb);

    this.detachedDebris.push({
      componentId: compId,
      mesh: part.group,
      body: rb,
      collider: col,
    });
  }

  private detachWheel(wheelIndex: number, impactNormalW?: THREE.Vector3) {
    const wDyn = this.dynamics.wheels[wheelIndex];
    const wVis = this.rig.wheels[wheelIndex];
    if (!wDyn || !wVis || wDyn.detached) return;

    wDyn.detached = true;
    wVis.detached = true;

    wVis.root.updateWorldMatrix(true, false);
    const wPos = new THREE.Vector3();
    const wQuat = new THREE.Quaternion();
    wVis.root.getWorldPosition(wPos);
    wVis.root.getWorldQuaternion(wQuat);

    const lv = this.dynamics.body.linvel();
    const av = this.dynamics.body.angvel();
    const wx = lv.x + (wDyn.isLeft ? 0.85 : -0.85) + (impactNormalW ? impactNormalW.x * 0.6 : 0);
    const wy = lv.y + 0.55;
    const wz = lv.z + (impactNormalW ? impactNormalW.z * 0.6 : 0);

    this.rig.root.remove(wVis.root);
    wVis.root.position.copy(wPos);
    wVis.root.quaternion.copy(wQuat);
    this.scene.add(wVis.root);

    // Subtract sheared 22 kg wheel/tire/brake assembly from chassis mass, shifting CoG & inertia
    this.dynamics.removeDetachedMass(22, wDyn.localAnchor);

    const r = this.spec.dimensions.wheelRadius;
    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(wPos.x, wPos.y + 0.08, wPos.z)
      .setRotation({ x: wQuat.x, y: wQuat.y, z: wQuat.z, w: wQuat.w })
      .setCcdEnabled(true)
      .setLinvel(wx, wy, wz)
      .setAngvel({
        x: av.x + wDyn.spinRadPerSec * 0.45,
        y: av.y + this.rng.signed(0.9),
        z: av.z + this.rng.signed(0.7),
      })
      .setLinearDamping(0.18)
      .setAngularDamping(0.28);
    const rb = this.world.createRigidBody(rbDesc);

    const colDesc = RAPIER.ColliderDesc.ball(r * 0.92)
      .setMass(22)
      .setFriction(0.75)
      .setRestitution(0.2);
    const col = this.world.createCollider(colDesc, rb);

    this.detachedDebris.push({
      componentId: wDyn.componentId,
      mesh: wVis.root,
      body: rb,
      collider: col,
    });
  }

  public syncVisualTransform(
    dt: number,
    input: ControlInput,
    isNightOrRain = false,
    interpAlpha = 1
  ) {
    // 1. Interpolate chassis visual transform between previous & current physics step
    const a = THREE.MathUtils.clamp(interpAlpha, 0, 1);
    this.rig.root.position.lerpVectors(this.prevPos, this.currPos, a);
    this.rig.root.quaternion.slerpQuaternions(this.prevQuat, this.currQuat, a);

    // Note: XPBD structural settling runs deterministically inside stepFixedDeformation(fixedDt),
    // decoupled from variable rendering FPS.

    // 2. Apply deterministic 1-DOF physical hinge angles + subtle loose-panel vibration after damage
    const lvNow = this.dynamics.body.linvel();
    const speedMps = Math.hypot(lvNow.x, lvNow.z);
    for (const part of this.rig.detachables.values()) {
      if (part.detached || !part.hingeAxis) continue;
      const compStatus = this.dynamics.components.get(part.componentId);
      const dmgVib =
        compStatus && compStatus.integrity < 68 && (speedMps > 1.5 || this.dynamics.rpm > 600)
          ? Math.sin(this.simAnimTime * 27 + part.restPos.z * 5) *
            ((68 - compStatus.integrity) / 68) *
            0.022
          : 0;
      if (part.hingeAxis === 'x') {
        part.group.rotation.x = part.restRot.x + part.currentHingeAngle + dmgVib;
      } else {
        part.group.rotation.y = part.restRot.y + part.currentHingeAngle + dmgVib;
      }
    }

    // 4. Sync wheel suspension heights, Ackermann steering, spin, sidewall squish, wishbone articulation & damaged wobble
    const restLen = this.spec.suspensionRestLength;
    const maxTravel = Math.max(this.spec.suspensionMaxTravel, 0.05);
    for (let i = 0; i < this.dynamics.wheels.length; i++) {
      const wDyn = this.dynamics.wheels[i];
      const wVis = this.rig.wheels[i];
      if (wDyn.detached) continue;

      const suspHealth = wDyn.isFront
        ? this.dynamics.frontSuspensionHealth
        : this.dynamics.rearSuspensionHealth;
      const cornerCollapseMult = wDyn.suspensionBroken ? 0.52 : 1.0;
      const effRestLen = restLen * (0.55 + 0.45 * (suspHealth / 100)) * cornerCollapseMult;
      const visComp = THREE.MathUtils.lerp(wDyn.prevStepCompression, wDyn.compression, a);
      const dropY = wDyn.inContact ? -(effRestLen - visComp) : -effRestLen;
      wVis.root.position.set(wDyn.localAnchor.x, wDyn.localAnchor.y + dropY, wDyn.localAnchor.z);
      wVis.root.rotation.set(0, wDyn.steerAngle, wDyn.camberDamageRad + wVis.brokenDroopRad);

      const visSpin = THREE.MathUtils.lerp(wDyn.prevStepSpinAngle, wDyn.spinAngle, a);
      const wheelIntegrity = this.dynamics.components.get(wDyn.componentId)?.integrity ?? 100;

      // Stage 06 Tire Sidewall Deformation under Vertical & Lateral Load + Punctured/Damaged Wobble
      const loadRatio = wDyn.inContact ? THREE.MathUtils.clamp(wDyn.normalLoadN / Math.max(wDyn.eqLoadN, 500), 0, 2.2) : 0;
      const verticalSquish = Math.min(0.08, loadRatio * 0.032);
      const latDeflect = THREE.MathUtils.clamp(Math.abs(wDyn.slipAngleRad) * 0.06, 0, 0.05);
      if (wDyn.punctured) {
        wVis.tireMesh.scale.set(1.08 + latDeflect, 0.84 - verticalSquish * 0.5, 0.94);
        wVis.spinGroup.rotation.z = Math.sin(visSpin * 2) * 0.11;
      } else {
        wVis.tireMesh.scale.set(1 + verticalSquish * 0.75 + latDeflect, 1 - verticalSquish, 1 + verticalSquish * 0.25);
        // Damaged bent wheel rim wobbles noticeably with rotation
        const dmgWobble = wheelIntegrity < 68 ? ((68 - wheelIntegrity) / 68) * 0.12 : 0;
        wVis.spinGroup.rotation.z = dmgWobble > 0 ? Math.sin(visSpin) * dmgWobble : 0;
      }
      wVis.spinGroup.rotation.x = visSpin;

      // Compress coilover strut & articulate double-wishbone A-arms visually
      const visCompNorm = THREE.MathUtils.clamp(visComp / maxTravel, 0, 1);
      const strutScale = THREE.MathUtils.clamp(1.15 - visCompNorm * 0.45, 0.55, 1.25);
      wVis.strutMesh.scale.y = strutScale;

      const armAngle = THREE.MathUtils.clamp(
        ((wDyn.localAnchor.y + dropY) - (this.spec.dimensions.wheelRadius - (this.spec.dimensions.groundClearance + 0.38))) * 2.2,
        -0.42,
        0.42
      );
      const sideSign = wDyn.isLeft ? 1 : -1;
      wVis.upperArmMesh.rotation.z = sideSign * armAngle + wVis.brokenDroopRad * 0.5;
      wVis.lowerArmMesh.rotation.z = sideSign * armAngle + wVis.brokenDroopRad * 0.7;
    }

    // 5. Stage 06 Cockpit & Mechanical Animations (steering wheel, gauges, engine vib, wipers, dummy torso & seatbelt)
    this.rig.steeringWheelGroup.rotation.z = this.dynamics.steerCurrentRad * 3.8;

    // Dashboard instrument needles (tachometer & speedometer)
    const rpmFrac = THREE.MathUtils.clamp(this.dynamics.rpm / Math.max(this.spec.redlineRpm, 1000), 0, 1);
    const spdFrac = THREE.MathUtils.clamp((this.dynamics.speedMps * 3.6) / 260, 0, 1);
    this.rig.tachNeedle.rotation.z = 2.1 - rpmFrac * 4.2;
    this.rig.speedoNeedle.rotation.z = 2.1 - spdFrac * 4.2;

    // Engine block vibration scaled by RPM, broken engine mounts, and mechanical damage misfire
    const misfireMult = this.dynamics.engineHealth < 65 ? 1 + (65 - this.dynamics.engineHealth) / 22 : 1;
    const mountMult = this.dynamics.engineMountBroken ? 2.4 : 1.0;
    const vibAmp = this.dynamics.engineStalled ? 0 : 0.0028 * misfireMult * mountMult;
    this.rig.engineVibGroup.rotation.z = Math.sin(this.engineVibPhase) * vibAmp * 4.2;
    this.rig.engineVibGroup.rotation.x = Math.cos(this.engineVibPhase * 0.5) * vibAmp * 2.0;

    // Windshield wipers synchronized with physics sim-time
    const wiperSweep = (1 - Math.cos(this.wiperPhase)) * 0.5 * 1.18;
    for (const wp of this.rig.wiperGroups) {
      wp.rotation.z = -wiperSweep;
    }

    // Crash-test dummy torso, head & 3-point seatbelt tension response
    this.rig.dummyTorsoGroup.rotation.x = this.dummyTorsoPitch;
    this.rig.dummyTorsoGroup.rotation.z = this.dummyTorsoRoll;
    this.rig.dummyHeadGroup.rotation.x = THREE.MathUtils.clamp(this.dummyTorsoPitch * 1.35, -0.2, 0.55);
    this.rig.dummyHeadGroup.rotation.z = THREE.MathUtils.clamp(this.dummyTorsoRoll * 1.25, -0.35, 0.35);
    // Seatbelt webbing tenses taut under deceleration
    this.rig.seatbeltMesh.scale.z = 1 + Math.min(0.35, Math.abs(this.dummyTorsoPitch));

    // 6. Stage 06 Progressive SRS Airbag Inflation & Controlled Post-Impact Deflation
    if (this.dynamics.airbagsDeployed) {
      this.rig.airbagDriverMesh.visible = true;
      this.rig.airbagPassengerMesh.visible = true;
      this.rig.airbagDriverMesh.scale.set(
        this.airbagScale,
        this.airbagScale * 0.92,
        this.airbagScale * 0.72
      );
      this.rig.airbagPassengerMesh.scale.set(
        this.airbagScale,
        this.airbagScale * 0.95,
        this.airbagScale * 0.78
      );
    }

    // 7. Sync detached physical debris bodies back to their Three.js meshes
    for (const dItem of this.detachedDebris) {
      const pt = dItem.body.translation();
      const pr = dItem.body.rotation();
      dItem.mesh.position.set(pt.x, pt.y, pt.z);
      dItem.mesh.quaternion.set(pr.x, pr.y, pr.z, pr.w);
    }

    // 8. Stage 07 Realistic Headlights (cracked lens normal + damaged flicker), Brake Lights & Indicators
    const hlIntegrity = this.dynamics.components.get('headlights')?.integrity ?? 100;
    const tlIntegrity = this.dynamics.components.get('taillights')?.integrity ?? 100;
    if (hlIntegrity < 72 && !this.headlightCracked) {
      this.headlightCracked = true;
      this.rig.headlightMat.normalMap = this.textures.glassCrackNormal;
      this.rig.headlightMat.normalScale.set(1.2, 1.2);
      this.rig.headlightMat.roughness = 0.42;
      this.rig.headlightMat.needsUpdate = true;
    }

    const hlIntact = hlIntegrity >= 36;
    const tlIntact = tlIntegrity >= 35;
    const flicker =
      hlIntact && hlIntegrity < 58
        ? Math.sin(this.simAnimTime * 43) > -0.35
          ? 0.55
          : 0.08
        : 1.0;
    const lightsActive = (input.headlights || isNightOrRain) && hlIntact;

    this.rig.headlightMat.emissiveIntensity = lightsActive ? 3.1 * flicker : hlIntact ? 0.14 : 0;
    this.rig.headlightSpotL.intensity = lightsActive ? 38 * flicker : 0;
    this.rig.headlightSpotR.intensity = lightsActive ? 38 * flicker : 0;

    this.rig.taillightMat.emissiveIntensity = tlIntact
      ? input.brake > 0.1
        ? 3.4
        : lightsActive
        ? 0.9
        : 0.16
      : 0;

    const blinkOn = Math.floor(this.blinkTimer * 2.4) % 2 === 0;
    const leftOn = (input.leftIndicator || input.hazardLights) && blinkOn;
    const rightOn = (input.rightIndicator || input.hazardLights) && blinkOn;
    this.rig.leftIndicatorMat.emissiveIntensity = leftOn ? 3.0 : 0;
    this.rig.rightIndicatorMat.emissiveIntensity = rightOn ? 3.0 : 0;

    // 9. Project soft ambient-occlusion contact shadow flat onto the road surface
    this.syncContactShadow();
  }

  /**
   * Aligns the ambient-occlusion contact shadow strictly horizontal on the ground plane
   * beneath the vehicle (yaw-matched only) so pitching/rolling never clips it below the road.
   */
  public syncContactShadow() {
    const t = this.rig.root.position;
    const q = this.rig.root.quaternion;
    const shadow = this.rig.contactShadowMesh;
    const shadowMat = shadow.material as THREE.MeshBasicMaterial;

    // Measure uprightness & yaw without per-frame allocations
    _partVel.set(0, 1, 0).applyQuaternion(q);
    const uprightness = _partVel.y;
    _shadowEuler.setFromQuaternion(q, 'YXZ');

    // Derive ground plane elevation from active wheel contact points (supports ramps & elevated roadways)
    let groundY = 0;
    let contactCount = 0;
    let contactSumY = 0;
    for (let i = 0; i < this.dynamics.wheels.length; i++) {
      const w = this.dynamics.wheels[i];
      if (w.inContact && !w.detached) {
        contactSumY += w.contactPoint.y;
        contactCount++;
      }
    }
    if (contactCount > 0) {
      groundY = contactSumY / contactCount;
    }

    const restChassisY = this.spec.dimensions.groundClearance + 0.38;
    const liftHeight = Math.max(0, t.y - restChassisY - groundY);
    const heightFade = THREE.MathUtils.clamp(1 - liftHeight / 2.6, 0, 1);
    const tiltFade = THREE.MathUtils.clamp((uprightness - 0.35) / 0.55, 0, 1);
    const alpha = heightFade * tiltFade;

    shadow.visible = alpha > 0.02;
    if (!shadow.visible) return;

    shadow.position.set(t.x, groundY + 0.018, t.z);
    shadow.rotation.set(-Math.PI / 2, _shadowEuler.y, 0, 'YXZ');
    const spread = 1 + Math.min(liftHeight, 2.0) * 0.11;
    shadow.scale.set(spread, spread, 1);
    shadowMat.opacity = 0.84 * alpha;
  }

  public repairInPlace(resetPos?: THREE.Vector3, resetYawRad = 0) {
    // Re-attach all detached debris bodies & remove their Rapier rigid bodies
    for (const item of this.detachedDebris) {
      this.world.removeRigidBody(item.body);
      this.scene.remove(item.mesh);

      const part = this.rig.detachables.get(item.componentId);
      if (part) {
        part.detached = false;
        part.currentHingeAngle = 0;
        part.group.position.copy(part.restPos);
        part.group.rotation.copy(part.restRot);
        this.rig.root.add(part.group);
      } else {
        // Re-attach detached wheel
        const wVis = this.rig.wheels.find((w) => `wheel${w.id}` === item.componentId);
        if (wVis) {
          wVis.detached = false;
          this.rig.root.add(wVis.root);
        }
      }
    }
    this.detachedDebris.length = 0;

    // Restore glass & airbags to pristine factory state
    this.windshieldStage = 0;
    this.rig.windshieldMesh.visible = true;
    this.rig.windshieldMaterial.color.set('#111c28');
    this.rig.windshieldMaterial.normalMap = null;
    this.rig.windshieldMaterial.emissive.set('#000000');
    this.rig.windshieldMaterial.emissiveMap = null;
    this.rig.windshieldMaterial.emissiveIntensity = 0;
    this.rig.windshieldMaterial.roughness = 0.06;
    this.rig.windshieldMaterial.opacity = 0.52;
    this.rig.windshieldMaterial.needsUpdate = true;
    this.rig.glassMaterial.color.set('#101a24');
    this.rig.glassMaterial.normalMap = null;
    this.rig.glassMaterial.emissive.set('#000000');
    this.rig.glassMaterial.emissiveMap = null;
    this.rig.glassMaterial.emissiveIntensity = 0;
    this.rig.glassMaterial.roughness = 0.06;
    this.rig.glassMaterial.opacity = 0.56;
    this.rig.glassMaterial.needsUpdate = true;
    for (const sw of this.rig.sideGlassMeshes) {
      sw.visible = true;
    }

    for (const part of this.rig.detachables.values()) {
      part.currentHingeAngle = 0;
      part.hingeAngVel = 0;
      part.hingeLatched = true;
      part.hingeRestTarget = 0;
      part.group.rotation.copy(part.restRot);
    }
    for (const wVis of this.rig.wheels) {
      wVis.brokenDroopRad = 0;
    }

    this.airbagScale = 0.001;
    this.airbagElapsedSec = 0;
    this.dummyTorsoPitch = 0;
    this.dummyTorsoRoll = 0;
    this.wiperPhase = 0;
    this.prevStepLinVel.set(0, 0, 0);
    this.localAccelSmooth.set(0, 0, 0);
    this.appliedBrokenMounts.clear();
    this.appliedBreakGroups.clear();
    this.emittedAlertIds.clear();
    this.damageAlerts.length = 0;
    if (this.headlightCracked) {
      this.headlightCracked = false;
      this.rig.headlightMat.normalMap = null;
      this.rig.headlightMat.roughness = 0.12;
      this.rig.headlightMat.needsUpdate = true;
    }
    this.rig.airbagDriverMesh.visible = false;
    this.rig.airbagPassengerMesh.visible = false;

    // Reset soft-body lattice, mechanical health, compound colliders, mass properties & RNG
    this.rng.reseed(this.initialSeed);
    this.deformer.resetPositions();
    this.dynamics.resetHealthAndState();

    // Reposition rigid body upright
    const cur = this.dynamics.body.translation();
    const targetPos = resetPos ?? new THREE.Vector3(cur.x, cur.y + 0.65, cur.z);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), resetYawRad);
    this.dynamics.body.setTranslation({ x: targetPos.x, y: targetPos.y, z: targetPos.z }, true);
    this.dynamics.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.dynamics.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.dynamics.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.dynamics.body.resetForces(true);
    this.dynamics.body.resetTorques(true);
    this.syncPhysicsSnapshotsImmediate();
    this.rig.root.position.copy(targetPos);
    this.rig.root.quaternion.copy(q);
    this.syncContactShadow();
  }

  public dispose() {
    for (const item of this.detachedDebris) {
      this.world.removeRigidBody(item.body);
      this.scene.remove(item.mesh);
    }
    this.detachedDebris.length = 0;
    this.world.removeRigidBody(this.dynamics.body);
    this.scene.remove(this.rig.root);
    this.scene.remove(this.rig.contactShadowMesh);
    this.deformer.dispose();
    this.rig.dispose();
  }
}
