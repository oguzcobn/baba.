import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {
  CameraMode,
  ControlInput,
  CrashAnalysisReport,
  DrivingAssists,
  EnvironmentId,
  FixedLabCameraAngle,
  GraphicsPreset,
  GraphicsSettings,
  GravityPresetId,
  LiveTimeScale,
  ScenarioConfig,
  SurfaceProperties,
  TelemetrySnapshot,
  VehicleId,
  WeatherId,
} from './types';
import {
  ENVIRONMENT_LIST,
  GRAVITY_PRESETS,
  VEHICLE_SPECS,
  WEATHER_LIST,
} from './vehicles/vehicleSpecs';
import { createProceduralTextures, ProceduralTexturePack } from './rendering/proceduralTextures';
import { getPresetSettings, RenderPipeline } from './rendering/rendererSetup';
import { buildEnvironment, BuiltEnvironment } from './environments/environmentBuilder';
import { VehicleInstance } from './vehicles/vehicleInstance';
import { CrashParticleSystem, ImpactSurfaceMaterial } from './effects/particleSystem';
import { ImpactAudioMaterial, SpatialAudioEngine } from './audio/spatialAudio';
import { CameraRig } from './camera/cameraRig';
import { ReplayManager } from './replay/replayManager';
import {
  BodyKinematics,
  configureDeterministicSolver,
  ContactPointImpulse,
  CrashAccelerometer,
  DeterministicRng,
  enforceImpactEnergyAndPlasticCoupling,
  extractContactPointImpulses,
  FIXED_PHYSICS_DT,
  MAX_FIXED_STEPS_PER_FRAME,
  MAX_PHYSICS_SUBSTEPS,
  MIN_PHYSICS_SUBSTEPS,
  PhysicsProfiler,
  SubstepContactDeduplicator,
} from './physics/physicsArchitecture';
import { PhysicsDebugOverlay } from './physics/physicsDebugger';

export type TelemetryListener = (snapshot: TelemetrySnapshot) => void;

const _vTmp1 = new THREE.Vector3();
const _vTmp2 = new THREE.Vector3();
const _vTmp3 = new THREE.Vector3();
const _qTmp = new THREE.Quaternion();
const _camFwd = new THREE.Vector3();

export class SimulationEngine {
  public readonly pipeline: RenderPipeline;
  public readonly audio: SpatialAudioEngine;
  public readonly cameraRig: CameraRig;
  public readonly replay: ReplayManager;

  private world!: RAPIER.World;
  private eventQueue!: RAPIER.EventQueue;
  private textures: ProceduralTexturePack;
  private particles: CrashParticleSystem;
  private physicsDebugOverlay: PhysicsDebugOverlay;

  private currentEnv: BuiltEnvironment | null = null;
  private primaryVehicle: VehicleInstance | null = null;
  private secondaryVehicles: VehicleInstance[] = [];
  private colliderToVehicle = new Map<number, VehicleInstance>();
  private colliderRoleMap = new Map<number, string>();

  // Dynamically spawned scenario test rigs (curved-edge barriers, calibrated rigid poles, sled rails)
  private scenarioRigGroup: THREE.Group | null = null;
  private scenarioRigBodies: RAPIER.RigidBody[] = [];
  private scenarioRigDisposables: { dispose: () => void }[] = [];
  private narrowImpactColliderRadii = new Map<number, number>();
  private isObliqueSledApproach = false;
  private scenarioTowVelocity: THREE.Vector3 | null = null;

  public config: ScenarioConfig;
  public assists: DrivingAssists = {
    abs: true,
    tcs: true,
    esc: true,
    transmission: 'auto',
  };
  public graphics: GraphicsSettings;

  // Input state (merged keyboard + touch)
  private keys = new Set<string>();
  private touchInput: Partial<ControlInput> = {};
  private headlightsManual = false;
  private leftIndicator = false;
  private rightIndicator = false;
  private hazardLights = false;
  private scenarioAutoBrake = false;
  private scenarioSteerOverride: number | null = null;
  private scenarioElapsedSec = 0;

  // Crash Test Analysis, Real Accelerometer & Physics Profiler
  private analysis: CrashAnalysisReport;
  private accelerometer = new CrashAccelerometer(0.01); // 10 ms sliding-window accelerometer
  private contactDeduplicator = new SubstepContactDeduplicator();
  private profiler = new PhysicsProfiler();
  private simRng = new DeterministicRng();
  private preImpactVelW = new THREE.Vector3();
  private preImpactTotalKeJ = 0;
  private preImpactNormalSpeedMs = 0;
  private peakDeltaVMs = 0;
  private cumulativeImpulseNs = 0;
  private peakContactImpulseNs = 0;
  private uniqueContactPointCount = 0;
  private brakeStartPos: THREE.Vector3 | null = null;
  private isBrakingTest = false;
  private impactCooldown = 0;
  private fluidLeakTimer = 0;
  private historySampleTick = 0;

  // Loop & Pacing State
  private rafId = 0;
  private lastTimeMs = 0;
  private accumulator = 0;
  private telemetryAccum = 0;
  private fpsSamples = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private disposed = false;
  private paused = false;
  public liveTimeScale: LiveTimeScale = 1;
  public gravityPreset: GravityPresetId = 'earth';
  private telemetryListener: TelemetryListener | null = null;

  constructor(container: HTMLElement, initialPreset: GraphicsPreset = 'high') {
    this.pipeline = new RenderPipeline(container, initialPreset);
    this.graphics = getPresetSettings(initialPreset, this.pipeline.isSoftwareGl);
    this.textures = createProceduralTextures(this.pipeline.renderer.capabilities.getMaxAnisotropy());
    this.particles = new CrashParticleSystem(this.pipeline.scene, this.textures);
    this.physicsDebugOverlay = new PhysicsDebugOverlay(this.pipeline.scene);
    this.audio = new SpatialAudioEngine();
    this.cameraRig = new CameraRig(
      this.pipeline.camera,
      this.pipeline.renderer.domElement,
      this.pipeline.isSoftwareGl
    );
    this.replay = new ReplayManager();

    this.config = {
      scenarioId: 'frontal',
      vehicleId: 'sedan',
      targetVehicleId: 'suv',
      environmentId: 'lab',
      weatherId: 'clear',
      initialSpeedKmh: 64,
      impactAngleDeg: 0,
      overlapPct: 25,
      impactSide: 'driver',
      poleDiameterMm: 254,
      poleOffsetPct: 0,
      massBallastKg: 0,
      surfaceFrictionOverride: null,
    };

    this.analysis = this.createFreshAnalysis(VEHICLE_SPECS.sedan.mass);
    this.configureLightingAndToneMapping();
    this.bindEvents();
  }

  /**
   * Calibrates Three.js PBR tone mapping, exposure, restrained ambient fill,
   * and selective HDR bloom so bodywork stays crisp with zero white washout.
   */
  private configureLightingAndToneMapping() {
    const isIndoor = this.currentEnv?.isIndoor ?? this.config.environmentId === 'lab';
    const weather = this.config.weatherId;

    this.pipeline.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.pipeline.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const isNight = weather === 'night';
    const bloomThreshold = isNight ? 2.2 : 2.55;
    const bloomStrength = isNight ? 0.12 : isIndoor ? 0.07 : 0.08;
    const bloomRadius = isNight ? 0.2 : 0.16;

    this.pipeline.configurePbrAndBloom({
      toneMapping: THREE.AgXToneMapping,
      bloomThreshold,
      bloomStrength,
      bloomRadius,
    });
  }

  private syncAllContactShadows() {
    this.primaryVehicle?.syncContactShadow();
    for (const sec of this.secondaryVehicles) {
      sec.syncContactShadow();
    }
  }

  private createFreshAnalysis(massKg: number, cogHeightM = 0.55, yawInertia = 2500): CrashAnalysisReport {
    return {
      hasImpactOccurred: false,
      preImpactSpeedKmh: 0,
      postImpactSpeedKmh: 0,
      deltaVKmh: 0,
      collisionEnergyKj: 0,
      translationalEnergyKj: 0,
      rotationalEnergyKj: 0,
      absorbedPlasticEnergyKj: 0,
      linearMomentumKgms: 0,
      angularMomentumNms: 0,
      totalImpulseNs: 0,
      peakContactImpulseNs: 0,
      effectiveRestitution: 0,
      contactPointCount: 0,
      currentAccelG: 0,
      peakGForce: 0,
      brakingDistanceM: 0,
      estimatedDeformationDepthMm: 0,
      impactDirectionDeg: 0,
      impactZoneLabel: 'None',
      vehicleMassKg: Math.round(massKg),
      vehicleCogHeightM: Number(cogHeightM.toFixed(2)),
      principalInertiaYaw: Math.round(yawInertia),
      structuralIntegrityPct: 100,
      brokenBeamsCount: 0,
      totalBeamsCount: 0,
      stage1YieldBeamsCount: 0,
      stage2BucklingBeamsCount: 0,
      stage3NeckingBeamsCount: 0,
      bottomedOutBeamsCount: 0,
      buckledCrossmembersCount: 0,
      totalCrossmembersCount: 0,
      maxCrossmemberBuckleDeg: 0,
      tornNodesCount: 0,
      totalNodesCount: 0,
      spotWeldIntegrityPct: 100,
      poppedSpotWeldsCount: 0,
      totalSpotWeldsCount: 0,
      accordionFoldsCount: 0,
      engagedSupportStopsCount: 0,
      cascadedHingesCount: 0,
      peakKecmanSofteningPct: 0,
      peakDeformationStage: 'Elastic',
      chassisTwistDeg: 0,
      steeringMisalignmentDeg: 0,
      suspensionFrontHealthPct: 100,
      suspensionRearHealthPct: 100,
      engineHealthPct: 100,
      radiatorHealthPct: 100,
      coolantTempC: 86,
      coolantLevelPct: 100,
      oilLevelPct: 100,
      oilTempC: 88,
      oilPanDamaged: false,
      driveshaftBroken: false,
      engineSeized: false,
      fuelLevelPct: 100,
      fuelTankDamaged: false,
      maxBrakeTempC: 38,
      brakeFadePct: 0,
      brokenBreakGroups: [],
      engineStalled: false,
      airbagsDeployed: false,
      gForceHistory: new Array(48).fill(0),
      speedHistory: new Array(48).fill(0),
    };
  }

  private resetImpactMetrics(veh: VehicleInstance) {
    this.accelerometer.reset();
    this.contactDeduplicator.deduplicatedCount = 0;
    this.profiler.reset();
    this.physicsDebugOverlay.clearContacts();
    this.preImpactVelW.set(0, 0, 0);
    this.preImpactTotalKeJ = 0;
    this.preImpactNormalSpeedMs = 0;
    this.peakDeltaVMs = 0;
    this.cumulativeImpulseNs = 0;
    this.peakContactImpulseNs = 0;
    this.uniqueContactPointCount = 0;
    this.historySampleTick = 0;
    const kin = veh.dynamics.computeKinematics();
    this.analysis = this.createFreshAnalysis(
      kin.massKg,
      veh.dynamics.getCogHeightM(),
      kin.principalInertia.y
    );
  }

  public async init(): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.80665, z: 0 });
    configureDeterministicSolver(
      this.world,
      FIXED_PHYSICS_DT / THREE.MathUtils.clamp(this.graphics.physicsSubsteps, MIN_PHYSICS_SUBSTEPS, MAX_PHYSICS_SUBSTEPS)
    );
    this.eventQueue = new RAPIER.EventQueue(true);

    // Boot directly into Crash Test Laboratory with Modern Sedan parked ready for action
    this.loadEnvironment(this.config.environmentId);
    this.spawnScenario({ ...this.config, scenarioId: 'free_drive', initialSpeedKmh: 0 });

    // Pre-warm shaders once on hardware GPUs
    if (!this.pipeline.isSoftwareGl) {
      this.pipeline.renderer.compile(this.pipeline.scene, this.pipeline.camera);
    }

    this.lastTimeMs = performance.now();
    this.loop();
  }

  public setTelemetryListener(cb: TelemetryListener | null) {
    this.telemetryListener = cb;
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    this.pipeline.renderer.domElement.addEventListener('pointerdown', this.onUserGesture);
    this.pipeline.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onUserGesture = () => {
    this.audio.unlock();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onResize = () => {
    this.pipeline.resize();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    // Ignore typing inside input fields
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }
    this.audio.unlock();
    this.keys.add(e.code);

    if (e.code === 'KeyE' && this.assists.transmission === 'manual') {
      this.primaryVehicle?.dynamics.shiftUp();
    } else if (e.code === 'KeyQ' && this.assists.transmission === 'manual') {
      this.primaryVehicle?.dynamics.shiftDown();
    } else if (e.code === 'KeyL') {
      this.headlightsManual = !this.headlightsManual;
    } else if (e.code === 'KeyR') {
      this.repairPrimaryVehicle();
    } else if (e.code === 'KeyC') {
      const modes: CameraMode[] = [
        'chase',
        'free',
        'interior',
        'wheel',
        'cinematic',
        'drone',
        'fixed_test',
      ];
      const next = modes[(modes.indexOf(this.cameraRig.mode) + 1) % modes.length];
      this.setCameraMode(next);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  public setTouchInput(partial: Partial<ControlInput>) {
    this.audio.unlock();
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public toggleHeadlights() {
    this.headlightsManual = !this.headlightsManual;
  }

  public toggleHazards() {
    this.hazardLights = !this.hazardLights;
  }

  public shiftUp() {
    this.primaryVehicle?.dynamics.shiftUp();
  }

  public shiftDown() {
    this.primaryVehicle?.dynamics.shiftDown();
  }

  public setPaused(p: boolean) {
    this.paused = p;
  }

  public setLiveTimeScale(scale: LiveTimeScale) {
    this.liveTimeScale = scale;
  }

  public setGravityPreset(preset: GravityPresetId) {
    this.gravityPreset = preset;
    const found = GRAVITY_PRESETS.find((g) => g.id === preset);
    if (this.world && found) {
      this.world.gravity = { x: 0, y: found.gravityY, z: 0 };
      // Wake bodies so gravity changes take effect immediately
      this.primaryVehicle?.dynamics.body.wakeUp();
      for (const s of this.secondaryVehicles) {
        s.dynamics.body.wakeUp();
      }
    }
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraRig.setMode(mode, this.primaryVehicle ?? undefined);
  }

  public setCameraFov(fovDeg: number) {
    this.cameraRig.setBaseFov(fovDeg);
  }

  public setFixedLabAngle(angle: FixedLabCameraAngle) {
    this.cameraRig.setFixedLabAngle(angle);
  }

  public stopReplay() {
    this.replay.stopReplay(this.primaryVehicle, this.secondaryVehicles);
  }

  public exportTelemetry(format: 'json' | 'csv'): string {
    const a = this.analysis;
    const profile = this.profiler.getSnapshot(this.world, this.graphics.physicsSubsteps);
    const wheels = this.primaryVehicle ? this.primaryVehicle.dynamics.getWheelTelemetry() : [];
    const components = this.primaryVehicle ? this.primaryVehicle.dynamics.getComponentList() : [];

    const payload = {
      exportedAtIso: new Date().toISOString(),
      scenario: this.config,
      measured: {
        hasImpactOccurred: a.hasImpactOccurred,
        preImpactSpeedKmh: a.preImpactSpeedKmh,
        postImpactSpeedKmh: a.postImpactSpeedKmh,
        vectorDeltaVKmh: a.deltaVKmh,
        collisionEnergyLossKj: a.collisionEnergyKj,
        translationalKeKj: a.translationalEnergyKj,
        rotationalKeKj: a.rotationalEnergyKj,
        absorbedPlasticWorkKj: a.absorbedPlasticEnergyKj,
        linearMomentumKgms: a.linearMomentumKgms,
        angularMomentumNms: a.angularMomentumNms,
        totalContactImpulseNs: a.totalImpulseNs,
        peakContactImpulseNs: a.peakContactImpulseNs,
        effectiveRestitution: a.effectiveRestitution,
        contactPointCount: a.contactPointCount,
        currentAccel10msG: a.currentAccelG,
        peakAccel10msG: a.peakGForce,
        brakingDistanceM: a.brakingDistanceM,
        maxXpbdIntrusionMm: a.estimatedDeformationDepthMm,
        impactDirectionDeg: a.impactDirectionDeg,
        vehicleMassKg: a.vehicleMassKg,
        vehicleCogHeightM: a.vehicleCogHeightM,
        principalInertiaYawKgM2: a.principalInertiaYaw,
        solverSubstepHz: profile.substepHz,
        physicsStepMs: Number(profile.physicsStepMs.toFixed(3)),
        wheels,
      },
      estimated: {
        structuralIntegrityPct: a.structuralIntegrityPct,
        chassisTwistDeg: a.chassisTwistDeg,
        steeringMisalignmentDeg: a.steeringMisalignmentDeg,
        suspensionFrontHealthPct: a.suspensionFrontHealthPct,
        suspensionRearHealthPct: a.suspensionRearHealthPct,
        engineHealthPct: a.engineHealthPct,
        radiatorHealthPct: a.radiatorHealthPct,
        coolantTempC: a.coolantTempC,
        airbagsDeployed: a.airbagsDeployed,
        components,
      },
      unvalidated: {
        occupantBiomechanicsHicNic: null,
        euroNcapStarRating: null,
        disclaimer:
          'Real-time Rapier3D rigid-body + XPBD soft-body simulation output. Measured values reflect direct physics-engine state; structural integrity and component health are heuristic estimates; occupant injury metrics and regulatory crash ratings are not modeled or certified.',
      },
    };

    if (format === 'json') {
      return JSON.stringify(payload, null, 2);
    }

    const rows: [string, string, string][] = [
      ['category', 'metric', 'value'],
      ['measured', 'vehicle_id', this.config.vehicleId],
      ['measured', 'scenario_id', this.config.scenarioId],
      ['measured', 'environment_id', this.config.environmentId],
      ['measured', 'pre_impact_speed_kmh', String(a.preImpactSpeedKmh)],
      ['measured', 'post_impact_speed_kmh', String(a.postImpactSpeedKmh)],
      ['measured', 'vector_delta_v_kmh', String(a.deltaVKmh)],
      ['measured', 'collision_energy_loss_kj', String(a.collisionEnergyKj)],
      ['measured', 'absorbed_plastic_work_kj', String(a.absorbedPlasticEnergyKj)],
      ['measured', 'total_contact_impulse_ns', String(a.totalImpulseNs)],
      ['measured', 'effective_restitution', String(a.effectiveRestitution)],
      ['measured', 'peak_10ms_accel_g', String(a.peakGForce)],
      ['measured', 'braking_distance_m', String(a.brakingDistanceM)],
      ['measured', 'max_xpbd_intrusion_mm', String(a.estimatedDeformationDepthMm)],
      ['measured', 'vehicle_mass_kg', String(a.vehicleMassKg)],
      ['measured', 'solver_substep_hz', String(profile.substepHz)],
      ['estimated', 'structural_integrity_pct', String(a.structuralIntegrityPct)],
      ['estimated', 'chassis_twist_deg', String(a.chassisTwistDeg)],
      ['estimated', 'steering_misalignment_deg', String(a.steeringMisalignmentDeg)],
      ['estimated', 'engine_health_pct', String(a.engineHealthPct)],
      ['estimated', 'radiator_health_pct', String(a.radiatorHealthPct)],
      ['unvalidated', 'occupant_biomechanics_hic', 'NOT_MODELED'],
    ];
    return rows.map((r) => r.join(',')).join('\n');
  }

  public setGraphicsSettings(next: Partial<GraphicsSettings>) {
    if (next.preset && next.preset !== this.graphics.preset) {
      // Strictly preserve physics solver substeps & debug overlays across graphics preset switches
      this.graphics = {
        ...getPresetSettings(next.preset, this.pipeline.isSoftwareGl),
        physicsSubsteps: this.graphics.physicsSubsteps,
        showNodes: this.graphics.showNodes,
        showStressHeatmap: this.graphics.showStressHeatmap,
        showPhysicsDebug: this.graphics.showPhysicsDebug,
      };
    } else {
      this.graphics = {
        ...this.graphics,
        ...next,
        physicsSubsteps: THREE.MathUtils.clamp(
          next.physicsSubsteps ?? this.graphics.physicsSubsteps,
          MIN_PHYSICS_SUBSTEPS,
          MAX_PHYSICS_SUBSTEPS
        ),
      };
    }
    this.pipeline.applySettings(this.graphics);
    this.configureLightingAndToneMapping();
    this.particles.setParticleScale(this.graphics.particleScale);
    this.physicsDebugOverlay.setVisible(this.graphics.showPhysicsDebug);
    if (this.primaryVehicle) {
      this.primaryVehicle.rig.setStressVisualization(
        this.graphics.showNodes || this.graphics.showStressHeatmap
      );
    }
  }

  public setDrivingAssists(next: Partial<DrivingAssists>) {
    this.assists = { ...this.assists, ...next };
  }

  public setPaintSwatch(hex: string, metalness: number, roughness: number) {
    this.primaryVehicle?.rig.setPaintColor(hex, metalness, roughness);
  }

  public setWeather(weather: WeatherId) {
    this.config.weatherId = weather;
    const isIndoor = this.currentEnv?.isIndoor ?? false;
    this.pipeline.applyWeatherLighting(weather, isIndoor);
    this.configureLightingAndToneMapping();
    this.currentEnv?.setWeatherSurface(weather);
    this.particles.setWeather(isIndoor ? 'clear' : weather);
  }

  public loadEnvironment(envId: EnvironmentId) {
    this.config.environmentId = envId;
    if (this.currentEnv) {
      this.currentEnv.dispose();
      this.currentEnv = null;
    }
    this.currentEnv = buildEnvironment(envId, this.world, this.pipeline.scene, this.textures);
    this.setWeather(this.config.weatherId);
  }

  public selectVehicle(vehicleId: VehicleId) {
    this.config.vehicleId = vehicleId;
    this.spawnScenario({
      ...this.config,
      vehicleId,
      scenarioId: 'free_drive',
      initialSpeedKmh: 0,
    });
  }

  public repairPrimaryVehicle() {
    if (!this.primaryVehicle) return;
    this.replay.stopReplay(this.primaryVehicle, this.secondaryVehicles);
    this.particles.clearAll();
    const cur = this.primaryVehicle.getChassisWorldPos();
    const minRideY = this.primaryVehicle.spec.dimensions.groundClearance + 0.42;
    this.primaryVehicle.repairInPlace(new THREE.Vector3(cur.x, Math.max(minRideY, cur.y + 0.25), cur.z), 0);
    this.pipeline.updateShadowTarget(this.primaryVehicle.rig.root.position);
    this.syncAllContactShadows();
    this.resetImpactMetrics(this.primaryVehicle);
  }

  public resetCurrentScenario() {
    this.spawnScenario({ ...this.config });
  }

  private clearScenarioRig() {
    this.narrowImpactColliderRadii.clear();
    if (this.scenarioRigGroup) {
      this.pipeline.scene.remove(this.scenarioRigGroup);
      this.scenarioRigGroup = null;
    }
    for (const d of this.scenarioRigDisposables) {
      d.dispose();
    }
    this.scenarioRigDisposables.length = 0;
    for (const body of this.scenarioRigBodies) {
      if (this.world.bodies.contains(body.handle)) {
        this.world.removeRigidBody(body);
      }
    }
    this.scenarioRigBodies.length = 0;
  }

  private ensureScenarioRigGroup(): THREE.Group {
    if (!this.scenarioRigGroup) {
      this.scenarioRigGroup = new THREE.Group();
      this.scenarioRigGroup.name = 'scenario_test_rig';
      this.pipeline.scene.add(this.scenarioRigGroup);
    }
    return this.scenarioRigGroup;
  }

  private trackRigDisposable<T extends { dispose: () => void }>(res: T): T {
    this.scenarioRigDisposables.push(res);
    return res;
  }

  /**
   * Spawns a rigid concrete + steel crash barrier anchored with its inner strike corner at
   * world (0, 0, rigZ), extending outward along `sideSign * +X`, optionally rotated around
   * that inner corner by `barrierYawRad` and optionally equipped with an IIHS 150 mm rounded
   * steel bullnose edge for Small Overlap Rigid Barrier testing.
   */
  private spawnOverlapBarrierRig(
    rigZ: number,
    sideSign: 1 | -1,
    barrierYawRad: number,
    isCurvedBullnose: boolean
  ) {
    const root = this.ensureScenarioRigGroup();
    const pivot = new THREE.Group();
    pivot.position.set(0, 0, rigZ);
    pivot.rotation.y = barrierYawRad;
    root.add(pivot);

    const concreteMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xb9bec6,
        map: this.textures.concreteAlbedo,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    const chevronMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        map: this.textures.barrierChevron,
        roughness: 0.52,
        metalness: 0.16,
      })
    );
    const steelMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x3f4754,
        roughness: 0.36,
        metalness: 0.82,
      })
    );
    const honeycombMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x9aa4b2,
        roughness: 0.44,
        metalness: 0.72,
      })
    );
    const tapeMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.65,
        metalness: 0.05,
      })
    );

    const blockW = 2.6;
    const blockH = 1.65;
    const blockD = 2.2;
    const bullnoseR = isCurvedBullnose ? 0.15 : 0;
    const blockLocalX = sideSign * (bullnoseR + blockW * 0.5);
    const blockLocalZ = blockD * 0.5;

    // Main reinforced concrete reaction block
    const blockGeo = this.trackRigDisposable(new THREE.BoxGeometry(blockW, blockH, blockD));
    const blockMesh = new THREE.Mesh(blockGeo, concreteMat);
    blockMesh.position.set(blockLocalX, blockH * 0.5, blockLocalZ);
    blockMesh.castShadow = true;
    blockMesh.receiveShadow = true;
    pivot.add(blockMesh);

    // High-contrast steel strike faceplate (chevron or honeycomb aluminum)
    const faceGeo = this.trackRigDisposable(new THREE.BoxGeometry(blockW, blockH * 0.82, 0.08));
    const faceMesh = new THREE.Mesh(faceGeo, isCurvedBullnose ? chevronMat : honeycombMat);
    faceMesh.position.set(blockLocalX, blockH * 0.52, -0.02);
    faceMesh.castShadow = true;
    faceMesh.receiveShadow = true;
    pivot.add(faceMesh);

    // Top steel clamping beam & fiducial target cap
    const capGeo = this.trackRigDisposable(new THREE.BoxGeometry(blockW + 0.08, 0.12, blockD + 0.08));
    const capMesh = new THREE.Mesh(capGeo, steelMat);
    capMesh.position.set(blockLocalX, blockH + 0.06, blockLocalZ);
    capMesh.castShadow = true;
    pivot.add(capMesh);

    // Heavy floor base anchor skirt
    const baseGeo = this.trackRigDisposable(new THREE.BoxGeometry(blockW + 0.24, 0.1, blockD + 0.24));
    const baseMesh = new THREE.Mesh(baseGeo, steelMat);
    baseMesh.position.set(blockLocalX, 0.05, blockLocalZ);
    baseMesh.receiveShadow = true;
    pivot.add(baseMesh);

    // Floor alignment cut-line stripe along world X = 0 so user sees exact overlap plane
    const cutLineGeo = this.trackRigDisposable(new THREE.PlaneGeometry(0.08, 16));
    const cutLine = new THREE.Mesh(cutLineGeo, tapeMat);
    cutLine.rotation.x = -Math.PI / 2;
    cutLine.position.set(0, 0.014, rigZ - 8.0);
    cutLine.receiveShadow = true;
    root.add(cutLine);

    const rotQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), barrierYawRad);
    const localToWorld = (lx: number, ly: number, lz: number) =>
      new THREE.Vector3(lx, ly, lz).applyQuaternion(rotQ).add(new THREE.Vector3(0, 0, rigZ));

    // Rapier fixed body for concrete reaction block
    const blockWorld = localToWorld(blockLocalX, blockH * 0.5, blockLocalZ);
    const blockRb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(blockWorld.x, blockWorld.y, blockWorld.z)
        .setRotation({ x: rotQ.x, y: rotQ.y, z: rotQ.z, w: rotQ.w })
    );
    const blockCol = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(blockW * 0.5, blockH * 0.5, blockD * 0.5)
        .setFriction(0.65)
        .setRestitution(0.05)
        .setActiveEvents(
          RAPIER.ActiveEvents.COLLISION_EVENTS | RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS
        ),
      blockRb
    );
    this.scenarioRigBodies.push(blockRb);
    if (isCurvedBullnose) {
      this.narrowImpactColliderRadii.set(blockCol.handle, 0.92);
    }

    // IIHS 150 mm (6-inch) rounded steel bullnose cylinder flush along the inner strike edge
    if (isCurvedBullnose) {
      const bullLocalX = sideSign * bullnoseR;
      const bullLocalZ = bullnoseR;
      const bullGeo = this.trackRigDisposable(
        new THREE.CylinderGeometry(bullnoseR, bullnoseR, blockH, 24)
      );
      const bullMesh = new THREE.Mesh(bullGeo, steelMat);
      bullMesh.position.set(bullLocalX, blockH * 0.5, bullLocalZ);
      bullMesh.castShadow = true;
      bullMesh.receiveShadow = true;
      pivot.add(bullMesh);

      // Amber edge highlight ring on bullnose
      const stripeGeo = this.trackRigDisposable(
        new THREE.CylinderGeometry(bullnoseR + 0.004, bullnoseR + 0.004, 0.22, 24)
      );
      const stripeMesh = new THREE.Mesh(stripeGeo, chevronMat);
      stripeMesh.position.set(bullLocalX, 0.72, bullLocalZ);
      pivot.add(stripeMesh);

      const bullWorld = localToWorld(bullLocalX, blockH * 0.5, bullLocalZ);
      const bullRb = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(bullWorld.x, bullWorld.y, bullWorld.z)
      );
      const bullCol = this.world.createCollider(
        RAPIER.ColliderDesc.cylinder(blockH * 0.5, bullnoseR)
          .setFriction(0.5)
          .setRestitution(0.04)
          .setActiveEvents(
            RAPIER.ActiveEvents.COLLISION_EVENTS | RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS
          ),
        bullRb
      );
      this.scenarioRigBodies.push(bullRb);
      // Focused deformation radius on the 150 mm rounded steel bullnose edge
      this.narrowImpactColliderRadii.set(bullCol.handle, 0.86);
    }
  }

  /**
   * Spawns a calibrated vertical rigid steel pole (FMVSS 214 / Euro NCAP / frontal pole)
   * with concrete mounting plinth, 25 cm fiducial measurement bands, and optional carrier sled
   * guide rails along `-sledDir` for oblique side-pole testing.
   */
  private spawnRigidPoleRig(
    poleX: number,
    poleZ: number,
    diameterMm: number,
    sledDir?: THREE.Vector3
  ) {
    const root = this.ensureScenarioRigGroup();
    const poleR = THREE.MathUtils.clamp(diameterMm, 150, 500) / 2000;
    const poleH = 3.2;

    const steelMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.34,
        metalness: 0.72,
      })
    );
    const bandMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x16191f,
        roughness: 0.5,
        metalness: 0.4,
      })
    );
    const plinthMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x4b5563,
        roughness: 0.72,
        metalness: 0.45,
      })
    );
    const railMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.38,
        metalness: 0.78,
      })
    );

    const poleGeo = this.trackRigDisposable(new THREE.CylinderGeometry(poleR, poleR, poleH, 28));
    const poleMesh = new THREE.Mesh(poleGeo, steelMat);
    poleMesh.position.set(poleX, poleH * 0.5, poleZ);
    poleMesh.castShadow = true;
    poleMesh.receiveShadow = true;
    root.add(poleMesh);

    // 25 cm high-contrast calibration bands along pole height
    const bandGeo = this.trackRigDisposable(
      new THREE.CylinderGeometry(poleR + 0.003, poleR + 0.003, 0.25, 28)
    );
    for (const bandY of [0.55, 1.05, 1.55, 2.05]) {
      const band = new THREE.Mesh(bandGeo, bandMat);
      band.position.set(poleX, bandY, poleZ);
      root.add(band);
    }

    // Bolted steel base flange + circular concrete plinth
    const plinthGeo = this.trackRigDisposable(
      new THREE.CylinderGeometry(poleR + 0.22, poleR + 0.26, 0.08, 24)
    );
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(poleX, 0.04, poleZ);
    plinth.receiveShadow = true;
    root.add(plinth);

    // Optional Euro NCAP low-friction carrier sled guide rails along approach vector
    if (sledDir) {
      const dirN = sledDir.clone().setY(0).normalize();
      const perp = new THREE.Vector3(-dirN.z, 0, dirN.x);
      const railLen = 8.5;
      const railYaw = Math.atan2(dirN.x, dirN.z);
      const railGeo = this.trackRigDisposable(new THREE.BoxGeometry(0.14, 0.018, railLen));
      for (const lateral of [-1.25, 1.25]) {
        const rail = new THREE.Mesh(railGeo, railMat);
        const mid = new THREE.Vector3(poleX, 0.009, poleZ)
          .addScaledVector(dirN, -railLen * 0.5 - poleR - 0.35)
          .addScaledVector(perp, lateral);
        rail.position.copy(mid);
        rail.rotation.y = railYaw;
        rail.receiveShadow = true;
        root.add(rail);
      }
    }

    const poleRb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(poleX, poleH * 0.5, poleZ)
    );
    const poleCol = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(poleH * 0.5, poleR)
        .setFriction(0.55)
        .setRestitution(0.04)
        .setActiveEvents(
          RAPIER.ActiveEvents.COLLISION_EVENTS | RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS
        ),
      poleRb
    );
    this.scenarioRigBodies.push(poleRb);
    // Tight focused crush radius scales with pole diameter for authentic V-shaped intrusion
    const focusedRadius = THREE.MathUtils.clamp(0.62 + poleR * 1.15, 0.68, 0.88);
    this.narrowImpactColliderRadii.set(poleCol.handle, focusedRadius);
  }

  /**
   * Spawns a portable wide rigid concrete barrier centered at (0, 0, rigZ) with optional yaw.
   */
  private spawnCenteredRigidBarrierRig(rigZ: number, widthM: number, barrierYawRad: number) {
    const root = this.ensureScenarioRigGroup();
    const blockH = 1.7;
    const blockD = 1.8;

    const concreteMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xb9bec6,
        map: this.textures.concreteAlbedo,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    const chevronMat = this.trackRigDisposable(
      new THREE.MeshStandardMaterial({
        map: this.textures.barrierChevron,
        roughness: 0.5,
        metalness: 0.14,
      })
    );

    const group = new THREE.Group();
    group.position.set(0, 0, rigZ + blockD * 0.5);
    group.rotation.y = barrierYawRad;
    root.add(group);

    const blockGeo = this.trackRigDisposable(new THREE.BoxGeometry(widthM, blockH, blockD));
    const blockMesh = new THREE.Mesh(blockGeo, concreteMat);
    blockMesh.position.set(0, blockH * 0.5, 0);
    blockMesh.castShadow = true;
    blockMesh.receiveShadow = true;
    group.add(blockMesh);

    const faceGeo = this.trackRigDisposable(new THREE.BoxGeometry(widthM, blockH * 0.78, 0.08));
    const faceMesh = new THREE.Mesh(faceGeo, chevronMat);
    faceMesh.position.set(0, blockH * 0.52, -blockD * 0.5 - 0.02);
    faceMesh.castShadow = true;
    faceMesh.receiveShadow = true;
    group.add(faceMesh);

    const rotQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), barrierYawRad);
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(0, blockH * 0.5, rigZ + blockD * 0.5)
        .setRotation({ x: rotQ.x, y: rotQ.y, z: rotQ.z, w: rotQ.w })
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(widthM * 0.5, blockH * 0.5, blockD * 0.5)
        .setFriction(0.65)
        .setRestitution(0.05)
        .setActiveEvents(
          RAPIER.ActiveEvents.COLLISION_EVENTS | RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS
        ),
      rb
    );
    this.scenarioRigBodies.push(rb);
  }

  private clearAllVehicles() {
    this.colliderToVehicle.clear();
    this.colliderRoleMap.clear();
    if (this.primaryVehicle) {
      this.primaryVehicle.dispose();
      this.primaryVehicle = null;
    }
    for (const sv of this.secondaryVehicles) {
      sv.dispose();
    }
    this.secondaryVehicles.length = 0;
  }

  private registerVehicleColliders(v: VehicleInstance) {
    const n = v.dynamics.body.numColliders();
    for (let i = 0; i < n; i++) {
      const col = v.dynamics.body.collider(i);
      this.colliderToVehicle.set(col.handle, v);
    }
    for (const entry of v.dynamics.getColliderRoleEntries()) {
      this.colliderRoleMap.set(entry.handle, entry.role);
    }
  }

  /**
   * Configure and launch any of the automotive crash scenarios (or Free Drive).
   */
  public spawnScenario(nextConfig: ScenarioConfig) {
    this.config = { ...nextConfig };
    this.replay.clear();
    this.particles.clearAll();
    this.scenarioAutoBrake = false;
    this.scenarioSteerOverride = null;
    this.scenarioElapsedSec = 0;
    this.brakeStartPos = null;
    this.isBrakingTest = false;
    this.isObliqueSledApproach = false;
    this.scenarioTowVelocity = null;
    this.simRng.reseed(
      (Math.round(nextConfig.initialSpeedKmh * 10) ^
        (Math.round(nextConfig.impactAngleDeg * 10) << 8) ^
        (nextConfig.overlapPct << 16) ^
        (nextConfig.poleDiameterMm << 20)) >>> 0
    );

    if (!this.currentEnv || this.currentEnv.id !== nextConfig.environmentId) {
      this.loadEnvironment(nextConfig.environmentId);
    } else {
      this.setWeather(nextConfig.weatherId);
    }

    this.clearAllVehicles();
    this.clearScenarioRig();

    const spec = VEHICLE_SPECS[nextConfig.vehicleId];
    const targetSpec = VEHICLE_SPECS[nextConfig.targetVehicleId];
    const halfW = spec.dimensions.width * 0.5;
    const halfL = spec.dimensions.length * 0.5;
    const ySpawn = spec.dimensions.groundClearance + 0.4;
    const tYSpawn = targetSpec.dimensions.groundClearance + 0.4;
    const angleRad = THREE.MathUtils.degToRad(nextConfig.impactAngleDeg);
    const sideSign: 1 | -1 = nextConfig.impactSide === 'passenger' ? -1 : 1;
    const rigZ = nextConfig.environmentId === 'lab' ? 14 : 20;
    const yAxis = new THREE.Vector3(0, 1, 0);

    let pPos = new THREE.Vector3(0, ySpawn, 0);
    let pYaw = angleRad;
    let pSpeed = nextConfig.initialSpeedKmh;
    let pVelYawOffsetDeg = 0;

    // Helper: place vehicle `approachDist` meters back from an exact contact point on its perimeter
    const placeBackwardsFromContact = (
      targetWorldPt: THREE.Vector3,
      localContactPt: THREE.Vector3,
      vehicleYawRad: number,
      travelDirWorld: THREE.Vector3,
      approachDist: number
    ) => {
      const worldContactOffset = localContactPt.clone().applyAxisAngle(yAxis, vehicleYawRad);
      const impactCenter = targetWorldPt.clone().sub(worldContactOffset);
      pPos.copy(impactCenter).addScaledVector(travelDirWorld, -approachDist);
      pPos.y = ySpawn;
    };

    const addSecondary = (
      sId: VehicleId,
      pos: THREE.Vector3,
      yaw: number,
      speedKmh: number
    ) => {
      const sv = new VehicleInstance(
        this.world,
        this.pipeline.scene,
        VEHICLE_SPECS[sId],
        this.textures,
        this.pipeline.isSoftwareGl,
        pos,
        yaw,
        0
      );
      if (speedKmh !== 0) {
        sv.setInitialVelocityKmh(speedKmh);
      }
      this.registerVehicleColliders(sv);
      this.secondaryVehicles.push(sv);
    };

    switch (nextConfig.scenarioId) {
      case 'free_drive':
        pPos.set(0, ySpawn, nextConfig.environmentId === 'lab' ? -4 : 0);
        pYaw = 0;
        pSpeed = 0;
        break;

      case 'frontal': {
        // Full-width rigid concrete barrier (built-in wall in Lab/Proving, portable rig elsewhere)
        const clampedYaw = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(nextConfig.impactAngleDeg, -30, 30)
        );
        pYaw = clampedYaw;
        const travelDir = new THREE.Vector3(Math.sin(pYaw), 0, Math.cos(pYaw));
        if (pSpeed > 0) {
          this.scenarioTowVelocity = travelDir.clone().multiplyScalar(pSpeed / 3.6);
        }
        if (nextConfig.environmentId === 'lab') {
          placeBackwardsFromContact(
            new THREE.Vector3(0, 0, 26.7),
            new THREE.Vector3(0, 0, halfL),
            pYaw,
            travelDir,
            10.5
          );
          this.cameraRig.setFixedTestAnchor(
            new THREE.Vector3(10.5, 2.4, 21),
            new THREE.Vector3(0, 1, 26)
          );
        } else if (nextConfig.environmentId === 'proving') {
          placeBackwardsFromContact(
            new THREE.Vector3(-32, 0, 36.8),
            new THREE.Vector3(0, 0, halfL),
            pYaw,
            travelDir,
            10.5
          );
          this.cameraRig.setFixedTestAnchor(
            new THREE.Vector3(-22, 2.6, 30),
            new THREE.Vector3(-32, 1, 36.5)
          );
        } else {
          this.spawnCenteredRigidBarrierRig(rigZ, 6.0, 0);
          placeBackwardsFromContact(
            new THREE.Vector3(0, 0, rigZ),
            new THREE.Vector3(0, 0, halfL),
            pYaw,
            travelDir,
            10.5
          );
          this.cameraRig.setFixedTestAnchor(
            new THREE.Vector3(9.5, 2.4, rigZ - 5.5),
            new THREE.Vector3(0, 1, rigZ)
          );
        }
        break;
      }

      case 'small_overlap': {
        // IIHS 25% Small Overlap Rigid Barrier with 150 mm rounded steel bullnose edge
        const overlapFrac = THREE.MathUtils.clamp((nextConfig.overlapPct ?? 25) / 100, 0.15, 0.5);
        const overlapW = spec.dimensions.width * overlapFrac;
        const clampedYaw = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(nextConfig.impactAngleDeg, -15, 15)
        );
        pYaw = clampedYaw;
        const travelDir = new THREE.Vector3(Math.sin(pYaw), 0, Math.cos(pYaw));
        if (pSpeed > 0) {
          this.scenarioTowVelocity = travelDir.clone().multiplyScalar(pSpeed / 3.6);
        }

        this.spawnOverlapBarrierRig(rigZ, sideSign, 0, true);
        // Align inner boundary of the engaged overlap strip cleanly with the bullnose edge at X = 0
        placeBackwardsFromContact(
          new THREE.Vector3(0, 0, rigZ),
          new THREE.Vector3(sideSign * (halfW - overlapW), 0, halfL),
          pYaw,
          travelDir,
          9.0
        );
        this.cameraRig.setFixedTestAnchor(
          new THREE.Vector3(-sideSign * 6.2, 2.2, rigZ - 5.4),
          new THREE.Vector3(sideSign * 0.25, 0.95, rigZ + 0.5)
        );
        break;
      }

      case 'offset_frontal': {
        // Euro NCAP / IIHS 40% Moderate Overlap Barrier (flat honeycomb face, configurable overlap & side)
        const overlapFrac = THREE.MathUtils.clamp((nextConfig.overlapPct ?? 40) / 100, 0.15, 0.5);
        const overlapW = spec.dimensions.width * overlapFrac;
        const clampedYaw = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(nextConfig.impactAngleDeg, -15, 15)
        );
        pYaw = clampedYaw;
        const travelDir = new THREE.Vector3(Math.sin(pYaw), 0, Math.cos(pYaw));
        if (pSpeed > 0) {
          this.scenarioTowVelocity = travelDir.clone().multiplyScalar(pSpeed / 3.6);
        }

        this.spawnOverlapBarrierRig(rigZ, sideSign, 0, false);
        placeBackwardsFromContact(
          new THREE.Vector3(0, 0, rigZ),
          new THREE.Vector3(sideSign * (halfW - overlapW), 0, halfL),
          pYaw,
          travelDir,
          9.0
        );
        this.cameraRig.setFixedTestAnchor(
          new THREE.Vector3(-sideSign * 6.8, 2.4, rigZ - 5.8),
          new THREE.Vector3(sideSign * 0.3, 1.0, rigZ + 0.4)
        );
        break;
      }

      case 'oblique_rmdb': {
        // NHTSA Oblique Rigid Barrier (15° angled barrier face inducing wheel/A-pillar wedging & yaw)
        const overlapFrac = THREE.MathUtils.clamp((nextConfig.overlapPct ?? 35) / 100, 0.15, 0.5);
        const overlapW = spec.dimensions.width * overlapFrac;
        const obliqueRad = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(nextConfig.impactAngleDeg, -30, 30)
        );
        const barrierYaw = sideSign * obliqueRad;
        pYaw = 0;
        const travelDir = new THREE.Vector3(0, 0, 1);
        if (pSpeed > 0) {
          this.scenarioTowVelocity = travelDir.clone().multiplyScalar(pSpeed / 3.6);
        }

        this.spawnOverlapBarrierRig(rigZ, sideSign, barrierYaw, false);
        placeBackwardsFromContact(
          new THREE.Vector3(0, 0, rigZ),
          new THREE.Vector3(sideSign * (halfW - overlapW), 0, halfL),
          pYaw,
          travelDir,
          9.0
        );
        this.cameraRig.setFixedTestAnchor(
          new THREE.Vector3(-sideSign * 6.8, 2.4, rigZ - 5.6),
          new THREE.Vector3(sideSign * 0.3, 1.0, rigZ + 0.3)
        );
        break;
      }

      case 'frontal_pole': {
        // Frontal Rigid Steel Pole Impact (configurable diameter 200..450 mm, offset -70%..+70%, angle)
        const diamMm = THREE.MathUtils.clamp(nextConfig.poleDiameterMm ?? 254, 150, 500);
        const poleR = diamMm / 2000;
        const offsetFrac = THREE.MathUtils.clamp((nextConfig.poleOffsetPct ?? 0) / 100, -0.75, 0.75);
        const clampedYaw = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(nextConfig.impactAngleDeg, -30, 30)
        );
        pYaw = clampedYaw;
        const travelDir = new THREE.Vector3(Math.sin(pYaw), 0, Math.cos(pYaw));
        if (pSpeed > 0) {
          this.scenarioTowVelocity = travelDir.clone().multiplyScalar(pSpeed / 3.6);
        }

        this.spawnRigidPoleRig(0, rigZ, diamMm);
        const poleFrontPt = new THREE.Vector3(0, 0, rigZ).addScaledVector(travelDir, -poleR);
        placeBackwardsFromContact(
          poleFrontPt,
          new THREE.Vector3(offsetFrac * halfW, 0, halfL),
          pYaw,
          travelDir,
          8.5
        );
        this.cameraRig.setFixedTestAnchor(
          new THREE.Vector3(6.4, 2.1, rigZ - 4.6),
          new THREE.Vector3(0, 0.95, rigZ)
        );
        break;
      }

      case 'oblique_side_pole': {
        // Euro NCAP / FMVSS 214 Oblique Side Pole (75° lateral sled strike into rigid steel pole)
        const diamMm = THREE.MathUtils.clamp(nextConfig.poleDiameterMm ?? 254, 150, 500);
        const poleR = diamMm / 2000;
        const obliqueDeg = THREE.MathUtils.clamp(
          Math.abs(nextConfig.impactAngleDeg || 75),
          55,
          90
        );
        const sledVelYawDeg = sideSign * obliqueDeg;
        const sledVelYawRad = THREE.MathUtils.degToRad(sledVelYawDeg);
        const travelDir = new THREE.Vector3(Math.sin(sledVelYawRad), 0, Math.cos(sledVelYawRad));

        pYaw = 0;
        pVelYawOffsetDeg = sledVelYawDeg;
        this.isObliqueSledApproach = true;
        if (pSpeed > 0) {
          this.scenarioTowVelocity = travelDir.clone().multiplyScalar(pSpeed / 3.6);
        }

        this.spawnRigidPoleRig(0, rigZ, diamMm, travelDir);
        const poleSurfacePt = new THREE.Vector3(0, 0, rigZ).addScaledVector(travelDir, -poleR);
        // Target occupant head/shoulder & B-pillar line slightly forward of chassis midpoint
        const bPillarLocalZ = spec.dimensions.length * 0.04;
        placeBackwardsFromContact(
          poleSurfacePt,
          new THREE.Vector3(sideSign * halfW, 0, bPillarLocalZ),
          pYaw,
          travelDir,
          4.2
        );
        this.cameraRig.setFixedTestAnchor(
          new THREE.Vector3(sideSign * 4.4, 2.3, rigZ - 5.8),
          new THREE.Vector3(0, 0.95, rigZ)
        );
        break;
      }

      case 'barrier': {
        // Angled Deflection Rigid Barrier (centered barrier rotated by impactAngleDeg)
        const barrierYaw = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(nextConfig.impactAngleDeg, -35, 35)
        );
        pYaw = 0;
        const travelDir = new THREE.Vector3(0, 0, 1);
        if (pSpeed > 0) {
          this.scenarioTowVelocity = travelDir.clone().multiplyScalar(pSpeed / 3.6);
        }
        this.spawnCenteredRigidBarrierRig(rigZ, 5.2, barrierYaw);
        placeBackwardsFromContact(
          new THREE.Vector3(0, 0, rigZ),
          new THREE.Vector3(0, 0, halfL),
          pYaw,
          travelDir,
          9.0
        );
        this.cameraRig.setFixedTestAnchor(
          new THREE.Vector3(7.2, 2.4, rigZ - 5.5),
          new THREE.Vector3(0, 1, rigZ)
        );
        break;
      }

      case 'side_impact':
        // Primary vehicle stationary; bullet vehicle strikes selected side (driver +X or passenger -X) at 90 deg
        pPos.set(0, ySpawn, 8);
        pYaw = 0;
        pSpeed = 0;
        addSecondary(
          nextConfig.targetVehicleId,
          new THREE.Vector3(sideSign * 22, tYSpawn, 8),
          -sideSign * (Math.PI / 2),
          Math.max(40, nextConfig.initialSpeedKmh)
        );
        this.cameraRig.setFixedTestAnchor(
          new THREE.Vector3(-sideSign * 9, 3.2, 16),
          new THREE.Vector3(0, 1, 8)
        );
        break;

      case 'rear_end':
        // Primary vehicle stopped ahead; target vehicle impacts its rear bumper at high speed
        pPos.set(0, ySpawn, 18);
        pYaw = 0;
        pSpeed = 0;
        addSecondary(
          nextConfig.targetVehicleId,
          new THREE.Vector3(0, tYSpawn, -12),
          0,
          Math.max(45, nextConfig.initialSpeedKmh)
        );
        this.cameraRig.setFixedTestAnchor(new THREE.Vector3(9, 2.4, 17), new THREE.Vector3(0, 1, 18));
        break;

      case 'vehicle_to_vehicle':
        // Head-on opposing momentum test
        pPos.set(-0.4, ySpawn, -16);
        pYaw = angleRad * 0.5;
        addSecondary(
          nextConfig.targetVehicleId,
          new THREE.Vector3(0.4, tYSpawn, 28),
          Math.PI - angleRad * 0.5,
          Math.max(35, nextConfig.initialSpeedKmh)
        );
        this.cameraRig.setFixedTestAnchor(new THREE.Vector3(11, 2.8, 6), new THREE.Vector3(0, 1, 6));
        break;

      case 'multi_vehicle':
        // 3-vehicle intersection pileup
        pPos.set(0, ySpawn, -6);
        pYaw = 0;
        addSecondary(
          nextConfig.targetVehicleId,
          new THREE.Vector3(-18, tYSpawn, 34),
          Math.PI / 2,
          44
        );
        addSecondary(
          nextConfig.vehicleId === 'hatchback' ? 'sedan' : 'hatchback',
          new THREE.Vector3(20, ySpawn, 38),
          -Math.PI / 2,
          48
        );
        this.cameraRig.setFixedTestAnchor(new THREE.Vector3(14, 5.2, 20), new THREE.Vector3(0, 1, 35));
        break;

      case 'demolition_derby': {
        // 4-vehicle converging cross-intersection demolition pileup
        const spd = Math.max(58, nextConfig.initialSpeedKmh);
        pPos.set(0, ySpawn, -18);
        pYaw = 0;
        pSpeed = spd;
        addSecondary(
          nextConfig.targetVehicleId,
          new THREE.Vector3(0, tYSpawn, 32),
          Math.PI,
          spd * 0.92
        );
        addSecondary(
          nextConfig.vehicleId === 'muscle' ? 'rally' : 'muscle',
          new THREE.Vector3(-25, ySpawn, 7),
          Math.PI / 2,
          spd * 0.96
        );
        addSecondary(
          nextConfig.vehicleId === 'armored' ? 'suv' : 'armored',
          new THREE.Vector3(25, VEHICLE_SPECS[nextConfig.vehicleId === 'armored' ? 'suv' : 'armored'].dimensions.groundClearance + 0.42, 7),
          -Math.PI / 2,
          spd * 0.88
        );
        this.cameraRig.setFixedTestAnchor(new THREE.Vector3(16, 6.2, -10), new THREE.Vector3(0, 1.0, 7));
        break;
      }

      case 'high_speed_highway_crash': {
        // 130 km/h highway overtaking / lane-change collision into slower highway traffic
        const spd = Math.max(110, nextConfig.initialSpeedKmh);
        pPos.set(-0.55, ySpawn, -22);
        pYaw = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(nextConfig.impactAngleDeg, -18, 18));
        pSpeed = spd;
        addSecondary(
          nextConfig.targetVehicleId,
          new THREE.Vector3(0.45, tYSpawn, 22),
          0,
          42
        );
        this.cameraRig.setFixedTestAnchor(new THREE.Vector3(10, 2.8, 20), new THREE.Vector3(0, 1, 24));
        break;
      }

      case 'truck_underride': {
        // High-energy impact against a massive 7.4-ton commercial box truck
        const truckSpec = VEHICLE_SPECS.truck;
        const truckY = truckSpec.dimensions.groundClearance + 0.44;
        pPos.set(0, ySpawn, -18);
        pYaw = angleRad * 0.35;
        pSpeed = Math.max(68, nextConfig.initialSpeedKmh);
        addSecondary('truck', new THREE.Vector3(0, truckY, 16), Math.PI, 28);
        this.cameraRig.setFixedTestAnchor(new THREE.Vector3(10.5, 2.8, 4), new THREE.Vector3(0, 1.3, 4));
        break;
      }

      case 'guardrail_scrape': {
        // High-speed mountain road glancing guardrail scrape with wheel/suspension stress & sparks
        const guardAngle = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(Math.abs(nextConfig.impactAngleDeg || 14), 8, 28)
        );
        pPos.set(2.2, ySpawn, -8);
        pYaw = -guardAngle;
        pSpeed = Math.max(76, nextConfig.initialSpeedKmh);
        this.spawnCenteredRigidBarrierRig(14, 14.0, Math.PI * 0.5 - 0.14);
        this.cameraRig.setFixedTestAnchor(new THREE.Vector3(-8, 2.8, 6), new THREE.Vector3(0, 1, 14));
        break;
      }

      case 'rollover':
        // Line up directly with the asymmetric corkscrew ramp at X = -14.8, Z = 48 in Proving Ground
        pPos.set(-14.0, ySpawn, 4);
        pYaw = 0;
        pSpeed = Math.max(65, nextConfig.initialSpeedKmh);
        break;

      case 'suspension':
        // Line up with the alternating washboard strip at X = +16m in Proving Ground
        pPos.set(16.0, ySpawn, -10);
        pYaw = 0;
        pSpeed = Math.max(45, nextConfig.initialSpeedKmh);
        break;

      case 'emergency_braking':
        // Start at configured speed and apply automatic full threshold braking after 0.35s
        pPos.set(0, ySpawn, -20);
        pYaw = 0;
        pSpeed = Math.max(60, nextConfig.initialSpeedKmh);
        this.isBrakingTest = true;
        break;

      case 'wet_handling':
        // Rain-slicked slalom corridor at X = 36m in Proving Ground
        pPos.set(34.2, ySpawn, -8);
        pYaw = 0;
        pSpeed = Math.max(50, nextConfig.initialSpeedKmh);
        if (nextConfig.weatherId === 'clear') {
          this.setWeather('rain');
        }
        break;

      case 'ramp_landing':
        // Line up with the symmetric high-speed launch ramp at X = 0, Z = 55m
        pPos.set(0, ySpawn, -6);
        pYaw = 0;
        pSpeed = Math.max(75, nextConfig.initialSpeedKmh);
        break;
    }

    const primary = new VehicleInstance(
      this.world,
      this.pipeline.scene,
      spec,
      this.textures,
      this.pipeline.isSoftwareGl,
      pPos,
      pYaw,
      nextConfig.massBallastKg
    );
    primary.rig.setStressVisualization(this.graphics.showNodes || this.graphics.showStressHeatmap);
    if (pSpeed > 0) {
      primary.setInitialVelocityKmh(pSpeed, pVelYawOffsetDeg);
    }
    this.registerVehicleColliders(primary);
    this.primaryVehicle = primary;
    this.resetImpactMetrics(primary);

    // Refresh camera, directional shadow frustum, and grounded contact shadows immediately on frame 0
    this.cameraRig.setMode(this.cameraRig.mode, primary);
    this.pipeline.updateShadowTarget(primary.rig.root.position);
    this.syncAllContactShadows();
  }

  private getCurrentSurfaceFriction(): number {
    if (this.config.surfaceFrictionOverride !== null) {
      return this.config.surfaceFrictionOverride;
    }
    const envBase =
      ENVIRONMENT_LIST.find((e) => e.id === this.config.environmentId)?.surfaceFriction ?? 0.96;
    const weatherMult =
      this.currentEnv?.isIndoor
        ? 1.0
        : WEATHER_LIST.find((w) => w.id === this.config.weatherId)?.frictionMult ?? 1.0;
    return Number((envBase * weatherMult).toFixed(2));
  }

  private readActiveControlInput(): ControlInput {
    const k = this.keys;
    let throttle = k.has('KeyW') || k.has('ArrowUp') ? 1 : 0;
    let brake = k.has('KeyS') || k.has('ArrowDown') ? 1 : 0;
    let steer = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) steer += 1;
    if (k.has('KeyD') || k.has('ArrowRight')) steer -= 1;
    let handbrake = k.has('Space');

    if (this.touchInput.throttle) throttle = Math.max(throttle, this.touchInput.throttle);
    if (this.touchInput.brake) brake = Math.max(brake, this.touchInput.brake);
    if (this.touchInput.steer) steer = this.touchInput.steer;
    if (this.touchInput.handbrake) handbrake = true;

    // Automated scenario triggers (Emergency Braking / Wet Slalom)
    if (this.scenarioAutoBrake) {
      throttle = 0;
      brake = 1.0;
    }
    if (this.scenarioSteerOverride !== null && throttle === 0 && steer === 0) {
      steer = this.scenarioSteerOverride;
      throttle = 0.55;
    }

    return {
      throttle,
      brake,
      steer,
      handbrake,
      headlights: this.headlightsManual,
      leftIndicator: this.leftIndicator,
      rightIndicator: this.rightIndicator,
      hazardLights: this.hazardLights,
    };
  }

  private stepPhysicsFixed(fixedDt: number, droppedSteps = 0) {
    if (!this.primaryVehicle) return;
    const tStepStart = performance.now();
    let rapierMs = 0;
    let xpbdMs = 0;
    let activeContactsThisStep = 0;

    const input = this.readActiveControlInput();
    if (
      this.analysis.hasImpactOccurred ||
      input.throttle > 0.05 ||
      input.brake > 0.05 ||
      Math.abs(input.steer) > 0.05 ||
      input.handbrake ||
      this.scenarioElapsedSec > 2.2
    ) {
      this.isObliqueSledApproach = false;
      this.scenarioTowVelocity = null;
    }
    const hasTowForce = this.scenarioTowVelocity !== null;
    // Crash-lab floor tow-cable holds exact configured target impact velocity until t = 0 contact
    if (this.scenarioTowVelocity) {
      const curVel = this.primaryVehicle.dynamics.body.linvel();
      this.primaryVehicle.dynamics.body.setLinvel(
        {
          x: THREE.MathUtils.lerp(curVel.x, this.scenarioTowVelocity.x, 0.45),
          y: curVel.y,
          z: THREE.MathUtils.lerp(curVel.z, this.scenarioTowVelocity.z, 0.45),
        },
        true
      );
    }
    // Euro NCAP flying-floor Teflon carrier sled glides laterally until initial pole contact
    const friction = this.isObliqueSledApproach ? 0.04 : this.getCurrentSurfaceFriction();
    this.scenarioElapsedSec += fixedDt;

    // Emergency braking scenario trigger
    if (this.isBrakingTest && this.scenarioElapsedSec > 0.35) {
      if (!this.scenarioAutoBrake) {
        this.scenarioAutoBrake = true;
        this.brakeStartPos = this.primaryVehicle.getChassisWorldPos().clone();
      }
      if (this.brakeStartPos && this.primaryVehicle.dynamics.speedMps > 0.25) {
        this.analysis.brakingDistanceM = Number(
          this.primaryVehicle.getChassisWorldPos().distanceTo(this.brakeStartPos).toFixed(2)
        );
      }
    }

    // Wet-road sinusoidal slalom steering demo if user isn't manually steering
    if (this.config.scenarioId === 'wet_handling' && this.scenarioElapsedSec < 8.5) {
      this.scenarioSteerOverride = Math.sin(this.scenarioElapsedSec * 2.1) * 0.68;
    } else {
      this.scenarioSteerOverride = null;
    }

    // Deterministic high-frequency solver substeps (default 4 -> 240 Hz), decoupled from graphics presets
    const substeps = THREE.MathUtils.clamp(
      this.graphics.physicsSubsteps,
      MIN_PHYSICS_SUBSTEPS,
      MAX_PHYSICS_SUBSTEPS
    );
    const subDt = fixedDt / substeps;
    configureDeterministicSolver(this.world, subDt);

    const neutralInput: ControlInput = {
      throttle: 0,
      brake: 0,
      steer: 0,
      handbrake: false,
      headlights: false,
      leftIndicator: false,
      rightIndicator: false,
      hazardLights: false,
    };

    const allVehicles = [this.primaryVehicle, ...this.secondaryVehicles];

    // Capture pre-step transform so render loop can smoothly interpolate between fixed steps
    for (const veh of allVehicles) {
      veh.snapshotPrePhysicsTransform();
    }

    const preKinMap = new Map<VehicleInstance, BodyKinematics>();
    const hasPrimaryExternalDrive = hasTowForce || input.throttle > 0.05;

    const surfaceQuery: ((x: number, z: number) => SurfaceProperties) | undefined =
      this.currentEnv && !this.isObliqueSledApproach && this.config.surfaceFrictionOverride === null
        ? (wx: number, wz: number) =>
            this.currentEnv!.getSurfacePropertiesAt(wx, wz, this.config.weatherId)
        : undefined;

    for (let s = 0; s < substeps; s++) {
      // 1) Snapshot exact pre-substep rigid-body kinematics (velocity, angular velocity, KE, momentum)
      for (const veh of allVehicles) {
        preKinMap.set(veh, veh.dynamics.computeKinematics(preKinMap.get(veh)));
      }

      // 2) Step vehicle dynamics + Rapier solver
      const tRapier = performance.now();
      this.primaryVehicle.stepPhysics(subDt, input, this.assists, friction, surfaceQuery);
      for (const sec of this.secondaryVehicles) {
        sec.stepPhysics(subDt, neutralInput, this.assists, friction, surfaceQuery);
      }
      this.contactDeduplicator.resetSubstep();
      this.world.step(this.eventQueue);
      rapierMs += performance.now() - tRapier;

      // 3) Measure true 240 Hz 10 ms sliding-window accelerometer on primary vehicle
      const preP = preKinMap.get(this.primaryVehicle)!;
      const postLv = this.primaryVehicle.dynamics.body.linvel();
      _vTmp1.set(postLv.x, postLv.y, postLv.z);
      this.accelerometer.pushSubstep(
        subDt,
        preP.linVel,
        _vTmp1,
        this.primaryVehicle.dynamics.body.rotation()
      );

      // 4) Contact-point-level impulse extraction, deduplication, XPBD deformation & energy coupling
      const colStats = this.processCollisionEvents(subDt, preKinMap, hasPrimaryExternalDrive);
      xpbdMs += colStats.xpbdMs;
      activeContactsThisStep += colStats.contactPoints;
    }

    // 5) Deterministic fixed-step XPBD settling, animations & progressive compound collider updates
    const isRaining =
      !this.currentEnv?.isIndoor &&
      (this.config.weatherId === 'rain' || this.config.weatherId === 'heavy_rain');
    const tXpbdSettle = performance.now();
    for (const veh of allVehicles) {
      veh.stepFixedDeformation(fixedDt, isRaining);
      veh.capturePostPhysicsTransform();
    }
    xpbdMs += performance.now() - tXpbdSettle;

    // 6) Update live measured kinematics, momentum, energy & 10 ms accelerometer report
    const liveKin = this.primaryVehicle.dynamics.computeKinematics();
    const speedKmh = liveKin.speedMs * 3.6;
    this.analysis.vehicleMassKg = Math.round(liveKin.massKg);
    this.analysis.vehicleCogHeightM = Number(this.primaryVehicle.dynamics.getCogHeightM().toFixed(2));
    this.analysis.principalInertiaYaw = Math.round(liveKin.principalInertia.y);
    this.analysis.linearMomentumKgms = Math.round(liveKin.linearMomentumMag);
    this.analysis.angularMomentumNms = Math.round(liveKin.angularMomentumMag);
    this.analysis.translationalEnergyKj = Number((liveKin.translationalKeJ / 1000).toFixed(1));
    this.analysis.rotationalEnergyKj = Number((liveKin.rotationalKeJ / 1000).toFixed(1));
    this.analysis.currentAccelG = Number(this.accelerometer.currentG.toFixed(1));
    if (this.scenarioElapsedSec > 0.12 || this.analysis.hasImpactOccurred) {
      this.analysis.peakGForce = Number(
        Math.max(this.analysis.peakGForce, this.accelerometer.peakG).toFixed(1)
      );
    }

    // Track vector delta-V & post-impact speed continuously after impact until primary pulse finishes
    if (this.analysis.hasImpactOccurred) {
      this.analysis.postImpactSpeedKmh = Number(speedKmh.toFixed(1));
      const vecDeltaVMs = liveKin.linVel.distanceTo(this.preImpactVelW);
      if (vecDeltaVMs > this.peakDeltaVMs) {
        this.peakDeltaVMs = vecDeltaVMs;
        this.analysis.deltaVKmh = Number((this.peakDeltaVMs * 3.6).toFixed(1));
      }
      if (this.preImpactTotalKeJ > 100) {
        const keLossKj = Math.max(0, (this.preImpactTotalKeJ - liveKin.totalKeJ) / 1000);
        if (keLossKj > this.analysis.collisionEnergyKj) {
          this.analysis.collisionEnergyKj = Number(keLossKj.toFixed(1));
        }
      }
    }

    // Deterministic physics-time history sampling (20 Hz sim time, independent of render FPS)
    this.historySampleTick++;
    if (this.historySampleTick >= 3) {
      this.historySampleTick = 0;
      this.analysis.gForceHistory.push(this.analysis.currentAccelG);
      if (this.analysis.gForceHistory.length > 48) this.analysis.gForceHistory.shift();
      this.analysis.speedHistory.push(Number(speedKmh.toFixed(1)));
      if (this.analysis.speedHistory.length > 48) this.analysis.speedHistory.shift();
    }

    // Emit tire smoke / wet spray / skid marks from slipping wheels
    const isWet =
      !this.currentEnv?.isIndoor &&
      (this.config.weatherId === 'rain' || this.config.weatherId === 'heavy_rain');
    let maxSlip = 0;
    const yawEuler = new THREE.Euler().setFromQuaternion(
      this.primaryVehicle.getChassisWorldQuat(_qTmp),
      'YXZ'
    );
    for (const w of this.primaryVehicle.dynamics.wheels) {
      if (w.skidIntensity > maxSlip) maxSlip = w.skidIntensity;
      if (w.inContact && !w.detached && w.skidIntensity > 0.18) {
        this.particles.emitTireEffect(w.contactPoint, yawEuler.y, w.skidIntensity, isWet);
      }
      // BeamNG rim-on-asphalt sparks when rolling on a blown flat tire or collapsed strut
      if (
        w.inContact &&
        !w.detached &&
        ((w.punctured && w.tirePressurePsi < 8 && speedKmh > 14) ||
          (w.suspensionBroken && speedKmh > 12))
      ) {
        if (this.simRng.next() < 0.35) {
          _vTmp1.copy(w.contactPoint).setY(w.contactPoint.y + 0.04);
          _vTmp2.set(liveKin.linVel.x, 0.35, liveKin.linVel.z);
          this.particles.emitScrapeSparks(
            _vTmp1,
            _vTmp2,
            THREE.MathUtils.clamp(speedKmh / 48, 0.28, 1.15)
          );
        }
      }
      // Overheated brake rotor smoke wisps under thermal fade
      if (!w.detached && w.brakeTempC > 395 && speedKmh > 10 && this.simRng.next() < 0.25) {
        _vTmp1.copy(w.contactPoint).setY(w.contactPoint.y + 0.28);
        this.particles.emitEngineDamagePlume(
          _vTmp1,
          THREE.MathUtils.clamp((w.brakeTempC - 380) / 360, 0.15, 0.75),
          0
        );
      }
    }

    // Emit realistic radiator steam, oil overheating smoke, and oil/coolant leaks (never fire/explosions on ordinary collisions)
    const dyn = this.primaryVehicle.dynamics;
    const radH = dyn.radiatorHealth;
    const engH = dyn.engineHealth;
    const hasRadiatorSteam = (radH < 70 || dyn.coolantTempC > 108) && dyn.coolantLevelPct > 2;
    const hasOilSmoke = dyn.oilTempC > 135 || engH < 45;
    if (hasRadiatorSteam || hasOilSmoke || dyn.oilPanDamaged) {
      const hoodWorld = new THREE.Vector3(0, 0.45, this.primaryVehicle.spec.dimensions.length * 0.34)
        .applyQuaternion(this.primaryVehicle.getChassisWorldQuat(_qTmp))
        .add(this.primaryVehicle.getChassisWorldPos(_vTmp3));
      const steamAmt = hasRadiatorSteam
        ? Math.max(0.18, ((72 - radH) / 72) * (0.4 + 0.6 * (dyn.coolantLevelPct / 100)))
        : 0;
      const darkOilSmoke = hasOilSmoke ? THREE.MathUtils.clamp((145 - engH * 0.9) / 145, 0.15, 0.7) : 0;
      if (steamAmt > 0.05 || darkOilSmoke > 0.05) {
        this.particles.emitEngineDamagePlume(hoodWorld, Math.max(steamAmt, darkOilSmoke), 0);
      }

      this.fluidLeakTimer += fixedDt;
      const oilLeaking = (dyn.oilPanDamaged || engH < 48) && dyn.oilLevelPct > 1;
      const coolantLeaking = radH < 68 && dyn.coolantLevelPct > 1;
      if (this.fluidLeakTimer > 0.55 && speedKmh < 18 && (oilLeaking || coolantLeaking)) {
        this.fluidLeakTimer = 0;
        const leakGroundPos = new THREE.Vector3(hoodWorld.x, 0.02, hoodWorld.z);
        this.particles.emitFluidLeak(
          leakGroundPos,
          oilLeaking && (!coolantLeaking || this.simRng.next() < 0.55) ? 'oil' : 'coolant'
        );
      }
    }

    // Emit ground-scrape sparks & continuous spatial metal-scrape audio when metal slides on road
    let strongestScrapeSpeed = 0;
    const strongestScrapePos = new THREE.Vector3();
    for (const veh of allVehicles) {
      for (const debris of veh.detachedDebris) {
        this.colliderRoleMap.set(debris.collider.handle, 'debris');
        if (debris.componentId.startsWith('wheel')) continue;
        const pt = debris.body.translation();
        if (pt.y > 0.38) continue;
        const dvDeb = debris.body.linvel();
        const slideSpeed = Math.hypot(dvDeb.x, dvDeb.z);
        if (slideSpeed > 2.4) {
          if (slideSpeed > strongestScrapeSpeed) {
            strongestScrapeSpeed = slideSpeed;
            strongestScrapePos.set(pt.x, Math.max(0.05, pt.y), pt.z);
          }
          if (this.simRng.next() < 0.55) {
            _vTmp1.set(pt.x, Math.max(0.04, pt.y - 0.05), pt.z);
            _vTmp2.set(dvDeb.x, dvDeb.y, dvDeb.z);
            this.particles.emitScrapeSparks(
              _vTmp1,
              _vTmp2,
              THREE.MathUtils.clamp(slideSpeed / 10, 0.4, 1.8)
            );
          }
        }
      }
    }
    // Also detect inverted / rolled chassis roof scraping across road
    const chassisUpY = new THREE.Vector3(0, 1, 0)
      .applyQuaternion(this.primaryVehicle.getChassisWorldQuat(_qTmp)).y;
    if (chassisUpY < 0.35 && liveKin.speedMs > 2.0) {
      if (liveKin.speedMs > strongestScrapeSpeed) {
        strongestScrapeSpeed = liveKin.speedMs;
        this.primaryVehicle.getChassisWorldPos(strongestScrapePos);
      }
      if (this.simRng.next() < 0.45) {
        this.primaryVehicle.getChassisWorldPos(_vTmp1);
        _vTmp1.y = Math.max(0.05, _vTmp1.y - 0.35);
        this.particles.emitScrapeSparks(
          _vTmp1,
          liveKin.linVel,
          THREE.MathUtils.clamp(liveKin.speedMs / 10, 0.35, 1.5)
        );
      }
    }
    this.audio.updateScrapeAudio(
      strongestScrapePos,
      strongestScrapeSpeed,
      THREE.MathUtils.clamp((strongestScrapeSpeed - 1.5) / 14, 0, 1)
    );

    // Update continuous 3D spatial audio
    this.pipeline.camera.getWorldDirection(_camFwd);
    this.audio.updateContinuous(
      this.primaryVehicle.spec.id,
      this.primaryVehicle.dynamics.rpm,
      this.primaryVehicle.spec.redlineRpm,
      input.throttle,
      this.primaryVehicle.dynamics.turboBoostBar,
      speedKmh,
      maxSlip,
      this.currentEnv?.isIndoor ? 'clear' : this.config.weatherId,
      this.primaryVehicle.dynamics.engineStalled,
      this.pipeline.camera.position,
      _camFwd
    );

    // Record synchronized replay keyframe
    this.replay.recordStep(fixedDt, this.primaryVehicle, this.secondaryVehicles);

    // Decay impact sound cooldown
    if (this.impactCooldown > 0) this.impactCooldown -= fixedDt;

    // Record real CPU timings into PhysicsProfiler
    const totalPhysicsMs = performance.now() - tStepStart;
    this.profiler.recordFrame(
      totalPhysicsMs,
      rapierMs,
      xpbdMs,
      substeps,
      droppedSteps,
      activeContactsThisStep,
      this.contactDeduplicator.deduplicatedCount
    );
  }

  private processCollisionEvents(
    subDt: number,
    preKinMap: Map<VehicleInstance, BodyKinematics>,
    hasPrimaryExternalDrive: boolean
  ): { xpbdMs: number; contactPoints: number } {
    let xpbdMs = 0;
    let totalContactsExtracted = 0;

    // Collect deduplicated per-contact-point impulses grouped by vehicle for this substep
    const vehicleImpulses = new Map<
      VehicleInstance,
      { impulses: ContactPointImpulse[]; impactRadiusM: number; hitOtherVehicle: boolean }
    >();

    const enqueueImpulses = (
      veh: VehicleInstance,
      pts: ContactPointImpulse[],
      otherColliderHandle: number,
      hitOtherVehicle: boolean
    ) => {
      if (pts.length === 0) return;
      const radiusM = this.narrowImpactColliderRadii.get(otherColliderHandle) ?? 1.15;
      let bucket = vehicleImpulses.get(veh);
      if (!bucket) {
        bucket = { impulses: [], impactRadiusM: radiusM, hitOtherVehicle };
        vehicleImpulses.set(veh, bucket);
      } else {
        bucket.impactRadiusM = Math.min(bucket.impactRadiusM, radiusM);
        bucket.hitOtherVehicle = bucket.hitOtherVehicle || hitOtherVehicle;
      }
      for (const p of pts) {
        bucket.impulses.push(p);
      }
    };

    this.eventQueue.drainContactForceEvents((event) => {
      const h1 = event.collider1();
      const h2 = event.collider2();
      const v1 = this.colliderToVehicle.get(h1);
      const v2 = this.colliderToVehicle.get(h2);
      if (!v1 && !v2) return;

      const totalForceMag = event.totalForceMagnitude();
      const eventImpulseNs = totalForceMag * subDt;
      // Ignore gentle tire-curb or suspension settling contacts
      if (eventImpulseNs < 950) return;

      const c1 = this.world.getCollider(h1);
      const c2 = this.world.getCollider(h2);
      if (!c1 || !c2) return;

      const forceDir = event.maxForceDirection();
      const parent1 = c1.parent();
      const parent2 = c2.parent();
      const otherHandleFor1 = parent2 ? parent2.handle : h2;
      const otherHandleFor2 = parent1 ? parent1.handle : h1;

      if (v1) {
        const pts1 = extractContactPointImpulses(
          this.world,
          c1,
          c2,
          totalForceMag,
          forceDir,
          subDt,
          true,
          v1.dynamics.body,
          otherHandleFor1,
          this.contactDeduplicator
        );
        enqueueImpulses(v1, pts1, h2, Boolean(v2));
      }
      if (v2) {
        const pts2 = extractContactPointImpulses(
          this.world,
          c1,
          c2,
          totalForceMag,
          forceDir,
          subDt,
          false,
          v2.dynamics.body,
          otherHandleFor2,
          this.contactDeduplicator
        );
        enqueueImpulses(v2, pts2, h1, Boolean(v1));
      }
    });

    // Apply coalesced per-contact-point impulses per vehicle with strict energy conservation
    for (const [veh, data] of vehicleImpulses.entries()) {
      const { impulses, impactRadiusM, hitOtherVehicle } = data;
      if (impulses.length === 0) continue;

      totalContactsExtracted += impulses.length;
      this.physicsDebugOverlay.recordContactImpulses(impulses, this.scenarioElapsedSec);

      // Compute impulse-weighted contact centroid, average inward normal, and summed impulse
      let sumImpulseNs = 0;
      let maxPointImpulseNs = 0;
      const weightedPt = new THREE.Vector3();
      const weightedNorm = new THREE.Vector3();

      for (const cp of impulses) {
        sumImpulseNs += cp.totalImpulseNs;
        if (cp.totalImpulseNs > maxPointImpulseNs) maxPointImpulseNs = cp.totalImpulseNs;
        weightedPt.addScaledVector(cp.worldPoint, cp.totalImpulseNs);
        weightedNorm.addScaledVector(cp.inwardNormal, cp.totalImpulseNs);
      }
      if (sumImpulseNs < 950) continue;

      weightedPt.multiplyScalar(1 / sumImpulseNs);
      if (weightedNorm.lengthSq() > 1e-8) weightedNorm.normalize();
      else weightedNorm.copy(impulses[0].inwardNormal);

      const preKin = preKinMap.get(veh) ?? veh.dynamics.computeKinematics();
      const postKinBeforeCoupling = veh.dynamics.computeKinematics();

      // Real rigid-body energy available for structural plastic work on this substep:
      //  - Moving vehicle hitting barrier: Delta KE lost + small impulse work allowance
      //  - Stationary vehicle struck by bullet vehicle: kinetic work imparted 0.5 * J^2 / m
      const keDropJ = Math.max(0, preKin.totalKeJ - postKinBeforeCoupling.totalKeJ);
      const impulseWorkJ = (0.5 * sumImpulseNs * sumImpulseNs) / Math.max(preKin.massKg, 200);
      const availableEnergyJ =
        preKin.speedMs > 1.0 ? Math.max(keDropJ, Math.min(preKin.totalKeJ, impulseWorkJ)) : impulseWorkJ;

      const measuredG =
        veh === this.primaryVehicle ? Math.max(this.accelerometer.currentG, this.accelerometer.peakG) : 0;

      // Apply localized XPBD structural impact & progressive compound collider retraction
      const tXpbd = performance.now();
      const payload = veh.handleCollisionImpulse(
        weightedPt,
        weightedNorm,
        sumImpulseNs,
        impactRadiusM,
        measuredG,
        availableEnergyJ
      );
      xpbdMs += performance.now() - tXpbd;

      // Couple plastic deformation energy back into rigid body (damps artificial elastic bounce
      // and strictly prevents Rapier depenetration from injecting kinetic energy)
      const isDriven = veh === this.primaryVehicle && hasPrimaryExternalDrive;
      const coupling = enforceImpactEnergyAndPlasticCoupling(
        veh.dynamics.body,
        preKin,
        payload.plasticEnergyJ,
        weightedNorm,
        isDriven,
        hitOtherVehicle
      );
      if (coupling.energyClamped) {
        this.profiler.energyClampCount++;
      }

      // Elevate replay recorder to 60 Hz around real collision events
      this.replay.markCollisionEvent();

      // Emit material-aware crash VFX and spatial 3D sound scaled by real measured impulse
      const energyNorm = THREE.MathUtils.clamp(
        sumImpulseNs / (veh.dynamics.getTotalMassKg() * 7.5),
        0.12,
        2.2
      );
      const impactMat: ImpactSurfaceMaterial = hitOtherVehicle
        ? 'metal'
        : this.config.environmentId === 'offroad'
        ? 'gravel'
        : 'concrete';
      const audioMat: ImpactAudioMaterial = hitOtherVehicle
        ? 'metal'
        : this.config.environmentId === 'offroad'
        ? 'wood'
        : 'concrete';
      this.particles.emitCrashBurst(
        payload.worldPoint,
        payload.worldNormal,
        energyNorm,
        payload.glassShattered,
        impactMat
      );
      this.audio.playCrashImpact(
        payload.worldPoint,
        Math.min(1, energyNorm * 0.7),
        payload.glassShattered,
        payload.detachedComponents.length > 0 || energyNorm > 0.4,
        audioMat
      );

      // Update engineering Crash Analysis Report with 100% real measured values (zero fabrication)
      if (veh === this.primaryVehicle) {
        this.cameraRig.triggerImpactShake(Math.min(1, energyNorm * 0.65));
        const postKin = veh.dynamics.computeKinematics();

        if (!this.analysis.hasImpactOccurred) {
          this.analysis.hasImpactOccurred = true;
          this.preImpactVelW.copy(preKin.linVel);
          this.preImpactTotalKeJ = preKin.totalKeJ;
          this.analysis.preImpactSpeedKmh = Number((preKin.speedMs * 3.6).toFixed(1));
          // Approach normal speed (positive when moving opposite to inward push normal)
          this.preImpactNormalSpeedMs = Math.max(0, -preKin.linVel.dot(weightedNorm));
        }

        this.cumulativeImpulseNs += sumImpulseNs;
        this.peakContactImpulseNs = Math.max(this.peakContactImpulseNs, maxPointImpulseNs);
        this.uniqueContactPointCount += impulses.length;
        this.analysis.totalImpulseNs = Math.round(this.cumulativeImpulseNs);
        this.analysis.peakContactImpulseNs = Math.round(this.peakContactImpulseNs);
        this.analysis.contactPointCount = this.uniqueContactPointCount;

        const postSpeedKmh = postKin.speedMs * 3.6;
        this.analysis.postImpactSpeedKmh = Number(postSpeedKmh.toFixed(1));

        // True 3D vector delta-V: ||v_post - v_pre||
        const vecDeltaVMs = postKin.linVel.distanceTo(this.preImpactVelW);
        if (vecDeltaVMs > this.peakDeltaVMs) {
          this.peakDeltaVMs = vecDeltaVMs;
          this.analysis.deltaVKmh = Number((this.peakDeltaVMs * 3.6).toFixed(1));
        }

        // True collision energy:
        //  - Moving primary vehicle: measured loss in (translational + rotational) KE
        //  - Stationary primary vehicle struck by another vehicle: KE gained + plastic work absorbed
        const keLossKj =
          this.preImpactTotalKeJ > 100
            ? Math.max(0, (this.preImpactTotalKeJ - postKin.totalKeJ) / 1000)
            : (postKin.totalKeJ + veh.deformer.getAbsorbedPlasticEnergyKj() * 1000) / 1000;
        this.analysis.collisionEnergyKj = Number(
          Math.max(this.analysis.collisionEnergyKj, keLossKj).toFixed(1)
        );

        // True measured effective restitution along collision normal
        if (this.preImpactNormalSpeedMs > 1.0) {
          const reboundNormalMs = Math.max(0, postKin.linVel.dot(weightedNorm));
          const cor = THREE.MathUtils.clamp(reboundNormalMs / this.preImpactNormalSpeedMs, 0, 1);
          this.analysis.effectiveRestitution = Number(cor.toFixed(2));
        }

        // Impact direction in vehicle local frame (0°=Front, 90°=Right, 180°=Rear, -90°=Left)
        const invQ = veh.getChassisWorldQuat(_qTmp).invert();
        const localDir = weightedNorm.clone().applyQuaternion(invQ);
        const deg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(-localDir.x, -localDir.z)));
        this.analysis.impactDirectionDeg = deg;
        this.analysis.impactZoneLabel =
          Math.abs(deg) < 35
            ? 'Frontal Impact'
            : Math.abs(deg) > 145
            ? 'Rear Impact'
            : deg > 0
            ? 'Right Side Impact'
            : 'Left Side Impact';
      }
    }

    return { xpbdMs, contactPoints: totalContactsExtracted };
  }

  private emitTelemetrySnapshot() {
    if (!this.telemetryListener || !this.primaryVehicle) return;
    const v = this.primaryVehicle;
    const speedKmh = v.dynamics.speedMps * 3.6;

    this.analysis.estimatedDeformationDepthMm = v.deformer.getMaxDeformationMm();
    // Strictly ensure reported absorbed plastic energy never exceeds measured collision energy
    const rawPlasticKj = v.deformer.getAbsorbedPlasticEnergyKj();
    this.analysis.absorbedPlasticEnergyKj =
      this.analysis.collisionEnergyKj > 0
        ? Number(Math.min(rawPlasticKj, this.analysis.collisionEnergyKj).toFixed(1))
        : rawPlasticKj;
    this.analysis.structuralIntegrityPct = v.deformer.getStructuralIntegrityPct();
    const stageCounts = v.deformer.getStageBeamCounts();
    this.analysis.brokenBeamsCount = stageCounts.broken;
    this.analysis.totalBeamsCount = v.deformer.getTotalBeamsCount();
    this.analysis.stage1YieldBeamsCount = stageCounts.yield;
    this.analysis.stage2BucklingBeamsCount = stageCounts.buckling;
    this.analysis.stage3NeckingBeamsCount = stageCounts.necking;
    this.analysis.bottomedOutBeamsCount = stageCounts.bottomedOut;
    this.analysis.buckledCrossmembersCount = v.deformer.getBuckledCrossmembersCount();
    this.analysis.totalCrossmembersCount = v.deformer.getTotalCrossmembersCount();
    this.analysis.maxCrossmemberBuckleDeg = v.deformer.getMaxCrossmemberBuckleDeg();
    this.analysis.tornNodesCount = v.deformer.getTornNodesCount();
    this.analysis.totalNodesCount = v.deformer.getTotalNodesCount();
    this.analysis.spotWeldIntegrityPct = v.deformer.getAverageSpotWeldIntegrityPct();
    this.analysis.poppedSpotWeldsCount = v.deformer.getPoppedSpotWeldsCount();
    this.analysis.totalSpotWeldsCount = v.deformer.getTotalSpotWeldsCount();
    this.analysis.accordionFoldsCount = v.deformer.getAccordionFoldsCount();
    this.analysis.engagedSupportStopsCount = v.deformer.getEngagedSupportStopsCount();
    this.analysis.cascadedHingesCount = v.deformer.getCascadedHingesCount();
    this.analysis.peakKecmanSofteningPct = v.deformer.getPeakKecmanSofteningPct();
    this.analysis.peakDeformationStage = v.deformer.getPeakDeformationStage();
    this.analysis.chassisTwistDeg = v.deformer.getChassisTwistDeg();
    this.analysis.steeringMisalignmentDeg = Number(
      THREE.MathUtils.radToDeg(v.dynamics.steeringMisalignmentRad).toFixed(1)
    );
    this.analysis.suspensionFrontHealthPct = Math.round(v.dynamics.frontSuspensionHealth);
    this.analysis.suspensionRearHealthPct = Math.round(v.dynamics.rearSuspensionHealth);
    this.analysis.engineHealthPct = Math.round(v.dynamics.engineHealth);
    this.analysis.radiatorHealthPct = Math.round(v.dynamics.radiatorHealth);
    this.analysis.coolantTempC = Math.round(v.dynamics.coolantTempC);
    this.analysis.coolantLevelPct = Math.round(v.dynamics.coolantLevelPct);
    this.analysis.oilLevelPct = Math.round(v.dynamics.oilLevelPct);
    this.analysis.oilTempC = Math.round(v.dynamics.oilTempC);
    this.analysis.oilPanDamaged = v.dynamics.oilPanDamaged;
    this.analysis.driveshaftBroken = v.dynamics.driveshaftBroken;
    this.analysis.engineSeized = v.dynamics.engineSeized;
    this.analysis.fuelLevelPct = Math.round(v.dynamics.fuelLevelPct);
    this.analysis.fuelTankDamaged = v.dynamics.fuelTankDamaged;
    this.analysis.maxBrakeTempC = Math.round(v.dynamics.maxBrakeTempC);
    this.analysis.brakeFadePct = Math.round(v.dynamics.brakeFadePct);
    this.analysis.brokenBreakGroups = v.deformer.getBrokenBreakGroups();
    this.analysis.engineStalled = v.dynamics.engineStalled;
    this.analysis.airbagsDeployed = v.dynamics.airbagsDeployed;

    const isNightOrRain =
      this.config.weatherId === 'night' ||
      this.config.weatherId === 'rain' ||
      this.config.weatherId === 'heavy_rain';

    this.telemetryListener({
      speedKmh: Number(speedKmh.toFixed(1)),
      rpm: Math.round(v.dynamics.rpm),
      redlineRpm: v.spec.redlineRpm,
      gear: v.dynamics.gear,
      throttle: this.readActiveControlInput().throttle,
      brake: this.readActiveControlInput().brake,
      steerDeg: Math.round(THREE.MathUtils.radToDeg(v.dynamics.steerCurrentRad)),
      turboBoostBar: Number(v.dynamics.turboBoostBar.toFixed(2)),
      absEngaged: v.dynamics.absEngaged,
      tcsEngaged: v.dynamics.tcsEngaged,
      escEngaged: v.dynamics.escEngaged,
      headlightsOn: this.headlightsManual || isNightOrRain,
      fps: this.currentFps,
      activeParticles: this.particles.activeCount,
      detachedCount: v.detachedDebris.length,
      surfaceFriction: this.getCurrentSurfaceFriction(),
      wheels: v.dynamics.getWheelTelemetry(),
      components: v.dynamics.getComponentList(),
      damageAlerts: [...v.damageAlerts],
      analysis: {
        ...this.analysis,
        brokenBreakGroups: [...this.analysis.brokenBreakGroups],
        gForceHistory: [...this.analysis.gForceHistory],
        speedHistory: [...this.analysis.speedHistory],
      },
      physicsProfile: this.profiler.getSnapshot(this.world, this.graphics.physicsSubsteps),
      replay: this.replay.getState(),
    });
  }

  private loop = () => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.min(0.1, Math.max(0.0005, (nowMs - this.lastTimeMs) / 1000));
    this.lastTimeMs = nowMs;

    // Track real FPS
    this.fpsSamples++;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsSamples / this.fpsAccum);
      this.fpsSamples = 0;
      this.fpsAccum = 0;
    }

    const input = this.readActiveControlInput();
    const isNightOrRain =
      this.config.weatherId === 'night' ||
      this.config.weatherId === 'rain' ||
      this.config.weatherId === 'heavy_rain';

    if (this.primaryVehicle) {
      if (this.replay.isReplaying) {
        this.replay.applyReplayFrame(rawDt, this.primaryVehicle, this.secondaryVehicles);
        this.syncAllContactShadows();
      } else if (!this.paused) {
        const simDt = rawDt * this.liveTimeScale;
        this.accumulator += simDt;
        const maxAccum = FIXED_PHYSICS_DT * MAX_FIXED_STEPS_PER_FRAME;
        let droppedSteps = 0;
        if (this.accumulator > maxAccum) {
          droppedSteps = Math.floor((this.accumulator - maxAccum) / FIXED_PHYSICS_DT);
          this.accumulator = maxAccum;
        }

        let steps = 0;
        while (this.accumulator >= FIXED_PHYSICS_DT && steps < MAX_FIXED_STEPS_PER_FRAME) {
          this.stepPhysicsFixed(FIXED_PHYSICS_DT, steps === 0 ? droppedSteps : 0);
          this.accumulator -= FIXED_PHYSICS_DT;
          steps++;
        }
        const interpAlpha = THREE.MathUtils.clamp(this.accumulator / FIXED_PHYSICS_DT, 0, 1);

        this.primaryVehicle.syncVisualTransform(simDt, input, isNightOrRain, interpAlpha);
        for (const sec of this.secondaryVehicles) {
          sec.syncVisualTransform(
            simDt,
            {
              throttle: 0,
              brake: 0,
              steer: 0,
              handbrake: false,
              headlights: isNightOrRain,
              leftIndicator: false,
              rightIndicator: false,
              hazardLights: false,
            },
            isNightOrRain,
            interpAlpha
          );
        }
      }

      // Update live 3D Physics Debug Overlay (compound colliders, CoG axes, contact impulse normals)
      const vehicleBodies = [
        this.primaryVehicle.dynamics.body,
        ...this.secondaryVehicles.map((s) => s.dynamics.body),
      ];
      this.physicsDebugOverlay.update(
        this.world,
        this.colliderRoleMap,
        vehicleBodies,
        this.scenarioElapsedSec
      );

      // Update camera, vehicle LOD, shadow frustum target, post effects & particles
      const vehPos = this.primaryVehicle.rig.root.position;
      const liveSpeedKmh = this.primaryVehicle.dynamics.speedMps * 3.6;
      const roadRoughness = this.currentEnv
        ? this.currentEnv.getSurfacePropertiesAt(vehPos.x, vehPos.z, this.config.weatherId)
            .roughnessBumpAmp
        : 0.003;
      this.primaryVehicle.rig.updateLod(this.pipeline.camera);
      for (const sec of this.secondaryVehicles) {
        sec.rig.updateLod(this.pipeline.camera);
      }
      this.cameraRig.update(
        rawDt,
        this.primaryVehicle,
        liveSpeedKmh,
        this.replay.isPaused || this.paused ? 0 : roadRoughness,
        this.replay.isPaused || this.paused ? 0 : this.analysis.currentAccelG
      );
      this.pipeline.updateShadowTarget(vehPos);
      this.pipeline.updateFocusDistance(this.cameraRig.getFocusDistance(vehPos));
      this.pipeline.updatePostEffects(rawDt, liveSpeedKmh);
      this.particles.update(
        this.replay.isPaused || this.paused
          ? 0
          : this.replay.isReplaying
          ? rawDt * this.replay.playbackSpeed
          : rawDt * this.liveTimeScale,
        this.pipeline.camera.position
      );
    }

    this.pipeline.render();

    // Throttle React telemetry updates to ~18 Hz so UI never steals render frame budget
    this.telemetryAccum += rawDt;
    if (this.telemetryAccum >= 0.055) {
      this.telemetryAccum = 0;
      this.emitTelemetrySnapshot();
    }

    if (this.pipeline.isSoftwareGl) {
      this.rafId = this.pipeline.afterDraw(this.loop);
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    this.pipeline.renderer.domElement.removeEventListener('pointerdown', this.onUserGesture);
    this.pipeline.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);

    this.clearAllVehicles();
    this.clearScenarioRig();
    this.currentEnv?.dispose();
    this.physicsDebugOverlay.dispose();
    this.particles.dispose();
    this.audio.dispose();
    this.cameraRig.dispose();
    this.textures.dispose();
    this.pipeline.dispose();
    this.eventQueue?.free();
    this.world?.free();
  }
}
