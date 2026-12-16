import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { EventBus, GameEventMap, PerformanceSnapshot } from './EventBus';
import { GameStateMachine } from './GameStateMachine';
import { ResourceTracker } from './ResourceTracker';
import { GameLoop } from './GameLoop';
import { AssetManager } from './AssetManager';
import { createWebGL2Renderer, RendererBundle } from '../rendering/WebGL2RendererConfig';
import type { createPhysicsWorld as CreatePhysicsWorldFn } from '../physics/RapierBootstrap';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { BALL_RADIUS_M, PitchSurfaceId } from '../physics/PhysicsConstants';
import { KickLaunchRequest, KickLaunchSolution } from '../physics/KickProfiles';
import { makePlayerCapsule } from '../physics/SweptCollisionSolver';
import { createMatchBallMesh } from '../physics/MatchBallMesh';
import { TelemetryOverlay } from '../ui/TelemetryOverlay';
import { getQualityPreset, QualityPresetConfig, QualityPresetId } from '../rendering/QualityPresets';
import {
  AdaptivePerformanceController,
  AdaptivePerfState,
  classifyRecommendedPreset,
  probeDeviceCapabilities,
} from '../rendering/AdaptivePerformanceController';
import { IsometricCameraRig } from '../rendering/IsometricCameraRig';
import { createContactShadowDecal, createStadiumLightingRig, LightingRigBundle } from '../rendering/LightingRig';
import { createPostFXPipeline, PostFXBundle } from '../rendering/PostFXPipeline';
import { buildModernEuropeanStadium, StadiumBundle } from '../stadiums/ModernEuropeanStadium';
import { CharacterLODLevel, RiggedPlayerHandle } from '../characters/CharacterTypes';
import {
  CHARACTER_ASSET_MANIFEST,
  createInstancedPlayerShadows,
  RiggedPlayerFactory,
} from '../characters/RiggedPlayerFactory';
import { buildCharacterShowcaseSpecs, DEFAULT_5V5_ROSTER } from '../characters/TeamRosterPresets';
import { AnimationController } from '../animation/AnimationController';
import { AnimationStateId } from '../animation/AnimationTypes';
import { getSharedFootballClipLibrary } from '../animation/FootballClipLibrary';
import { LocomotionDemoDirector } from '../animation/LocomotionDemoDirector';
import { GameplaySandboxDirector } from '../gameplay/GameplaySandboxDirector';
import { AIMatchDirector } from '../ai/AIMatchDirector';
import { AIDifficulty, FormationId } from '../ai/AITypes';
import { GroundIndicators } from '../gameplay/GroundIndicators';
import { InputManager } from '../controls/InputManager';
import { MobileTouchHUD } from '../controls/MobileTouchHUD';
import { PlayerControlBridge } from '../controls/PlayerControlBridge';
import { JoystickSizePreset } from '../controls/ControlTypes';
import { MatchRulesEngine } from '../gameplay/MatchRulesEngine';
import { MatchConfig } from '../gameplay/MatchTypes';
import { RefereeController } from '../gameplay/RefereeController';
import { SetPieceMarkers } from '../gameplay/SetPieceMarkers';
import { MatchScoreboardHUD } from '../ui/MatchScoreboardHUD';
import { SpatialAudioEngine } from '../audio/SpatialAudioEngine';
import { DynamicCrowdIntensity } from '../audio/DynamicCrowdIntensity';
import { PooledParticleSystem } from '../vfx/PooledParticleSystem';
import { ShotTrailRibbon } from '../vfx/ShotTrailRibbon';
import { WeatherController } from '../vfx/WeatherController';
import { ReplayRecorder } from '../vfx/ReplayRecorder';
import { WeatherConditionId } from '../vfx/VFXTypes';
import { CharacterSpec, TeamKitConfig } from '../characters/CharacterTypes';
import { PitchDimensions } from '../rendering/PitchMaterial';
import {
  buildStadiumById,
  getPitchDimensionsForFormat,
  getStadiumMetadata,
  StadiumId,
} from '../stadiums/StadiumRegistry';
import { GameModeId, MatchLaunchConfig } from '../modes/GameModeTypes';
import { buildTeamRosterForFormat, ClubDefinition, getClubById } from '../modes/ClubCatalog';
import { ProgressionStore } from '../modes/ProgressionStore';
import { FreeKickChallengeDirector } from '../modes/FreeKickChallengeDirector';
import { MenuScreenId, PremiumMenuUI } from '../ui/PremiumMenuUI';
import { PlayerPreviewStage } from '../ui/PlayerPreviewStage';

/**
 * Core TOUCHLINE. engine orchestrating WebGL2 rendering, Rapier3D physics,
 * fixed-timestep simulation, progressive asset loading, stadium environments,
 * rigged 3D football characters, skeletal animation & Foot IK, and leak-free GPU disposal.
 */
export class TouchlineEngine {
  public readonly bus = new EventBus<GameEventMap>();
  public readonly stateMachine: GameStateMachine;
  public readonly tracker = new ResourceTracker();
  public readonly loop: GameLoop;
  public readonly scene = new THREE.Scene();

  private readonly container: HTMLElement;
  private readonly assetTracker = new ResourceTracker();
  private rendererBundle: RendererBundle | null = null;
  private assetManager: AssetManager | null = null;
  private playerFactory: RiggedPlayerFactory | null = null;
  private telemetry: TelemetryOverlay | null = null;
  private cameraRig: IsometricCameraRig | null = null;
  private postFX: PostFXBundle | null = null;
  private stadium: StadiumBundle | null = null;
  private players: RiggedPlayerHandle[] = [];
  private animControllers: AnimationController[] = [];
  private locomotionDirector: LocomotionDemoDirector | null = null;
  private gameplayDirector: GameplaySandboxDirector | null = null;
  private aiDirector: AIMatchDirector | null = null;
  private inputManager: InputManager | null = null;
  private touchHUD: MobileTouchHUD | null = null;
  private controlBridge: PlayerControlBridge | null = null;
  private playIndicators: GroundIndicators | null = null;
  private matchRules: MatchRulesEngine | null = null;
  private refereeController: RefereeController | null = null;
  private setPieceMarkers: SetPieceMarkers | null = null;
  private scoreboardHUD: MatchScoreboardHUD | null = null;
  private lightingRig: LightingRigBundle | null = null;
  private audioEngine: SpatialAudioEngine | null = null;
  private crowdIntensity: DynamicCrowdIntensity | null = null;
  private particleSystem: PooledParticleSystem | null = null;
  private shotTrail: ShotTrailRibbon | null = null;
  private weatherController: WeatherController | null = null;
  private replayRecorder: ReplayRecorder | null = null;
  private vfxUnsubs: Array<() => void> = [];
  private readonly progressionStore = new ProgressionStore();
  private premiumMenu: PremiumMenuUI | null = null;
  private playerPreviewStage: PlayerPreviewStage | null = null;
  private freeKickDirector: FreeKickChallengeDirector | null = null;
  private currentStadiumId: StadiumId = 'modern_european';
  private activeGameMode: GameModeId = 'quick_match';
  private activeLaunchConfig: MatchLaunchConfig | null = null;
  private autoGoalReplayEnabled = false;
  private pendingReplayTimer = -1;
  private pendingReplayGoalSide: -1 | 1 = 1;
  private playerShadows: THREE.InstancedMesh | null = null;
  private currentPreset: QualityPresetConfig = getQualityPreset('High');
  private readonly adaptivePerf = new AdaptivePerformanceController('High', true);
  private animLodTick = 0;

  private rapier: typeof RAPIER | null = null;
  private createPhysicsWorld: typeof CreatePhysicsWorldFn | null = null;
  private physicsWorld: RAPIER.World | null = null;
  private ballPhysics: BallPhysicsEngine | null = null;
  private ballBody: RAPIER.RigidBody | null = null;
  private ballMesh: THREE.Mesh | null = null;
  private ballContactShadow: THREE.Mesh | null = null;
  private prevBallPos = new THREE.Vector3(0, 2.5, 0);
  private currBallPos = new THREE.Vector3(0, 2.5, 0);
  private prevBallQuat = new THREE.Quaternion();
  private currBallQuat = new THREE.Quaternion();
  private manualBallControl = false;
  private demoKickTimer = 0;
  private demoKickIndex = 0;

  private elapsedSeconds = 0;
  private perfEmitTimer = 0;
  private resizeHandler: (() => void) | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.stateMachine = new GameStateMachine(this.bus, 'Boot');
    this.loop = new GameLoop(
      {
        onPhysicsStep: (dt) => this.stepPhysics(dt),
        onLogicStep: (dt) => this.stepLogic(dt),
        onRender: (alpha, frameDt) => this.renderFrame(alpha, frameDt),
      },
      this.bus
    );
  }

  public async boot(presetId?: QualityPresetId): Promise<void> {
    const initialPresetId = presetId ?? 'High';
    this.currentPreset = getQualityPreset(initialPresetId);
    this.rendererBundle = createWebGL2Renderer({
      container: this.container,
      maxPixelRatio: this.currentPreset.maxPixelRatio,
    });
    const resolvedPresetId = presetId ?? this.detectRecommendedPreset();
    this.currentPreset = getQualityPreset(resolvedPresetId);
    this.adaptivePerf.setPreset(resolvedPresetId);
    this.rendererBundle.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.currentPreset.maxPixelRatio)
    );
    this.rendererBundle.renderer.info.autoReset = false;
    this.assetManager = new AssetManager(this.rendererBundle.renderer, this.bus, this.assetTracker);
    this.telemetry = new TelemetryOverlay(this.container, this.bus);
    this.audioEngine = new SpatialAudioEngine(this.bus);
    this.crowdIntensity = new DynamicCrowdIntensity(this.audioEngine, this.bus);

    this.setupIsometricCamera();

    this.stateMachine.transition('Loading');
    await this.assetManager.loadManifest(CHARACTER_ASSET_MANIFEST);
    this.playerFactory = new RiggedPlayerFactory(this.assetManager);

    this.buildModernEuropeanStadium(resolvedPresetId);
    this.premiumMenu = new PremiumMenuUI(this.container, this.progressionStore, {
      onLaunchMatch: (cfg) => this.launchGameMode(cfg),
      onPreviewStadium: (stadiumId, weather) => this.previewStadium(stadiumId, weather),
      onPreviewClub: (club, kit) => this.previewClubIn3D(club, kit),
      onCloseMenu: () => {
        this.playerPreviewStage?.hide();
        if (this.stateMachine.state === 'Menu') {
          this.stateMachine.transition('Match');
        }
      },
    });
    this.stateMachine.transition('Match');

    this.bus.emit('engine:ready', {
      webgl2: this.rendererBundle.isWebGL2,
      // Rapier3D is only needed by the Phase 01 diagnostic scene and loads on demand there;
      // match ball flight is BallPhysicsEngine (Magnus/drag + swept CCD).
      rapierVersion: 'on-demand',
    });

    this.loop.start(this.rendererBundle.renderer);

    // Players land on the mode picker with the live stadium behind it, not on an unlabeled
    // demo kick-about. (?debug keeps the old attract-mode start for the QA scripts.)
    if (typeof window !== 'undefined' && !/[?&]debug\b/.test(window.location.search)) {
      this.premiumMenu?.open('hub');
    }
  }

  private setupIsometricCamera(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.cameraRig = new IsometricCameraRig(w / h, {
      frustumSize: 31,
      azimuthDeg: 45,
      elevationDeg: 38,
      distance: 78,
    });
    this.cameraRig.setPresetView('overview', true);

    this.resizeHandler = () => {
      if (!this.cameraRig || !this.rendererBundle) return;
      const nw = this.container.clientWidth || window.innerWidth;
      const nh = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.rendererBundle.renderer.setSize(nw, nh, true);
      this.cameraRig.setAspect(nw, nh);
      this.postFX?.resize(nw, nh, this.rendererBundle.renderer.getPixelRatio());
    };
    window.addEventListener('resize', this.resizeHandler);
  }

  /**
   * Phase 02 + 03 + 04 flagship scene: Modern European Stadium, golden-hour PMREM HDR lighting,
   * PBR mowed pitch, GPU-instanced grass, restrained bloom, 10 rigged 5v5 footballers driven by
   * the Phase 04 skeletal AnimationController + Foot IK, and Rapier3D match ball.
   */
  public buildModernEuropeanStadium(presetId: QualityPresetId = this.currentPreset.id): void {
    this.clearSceneAndPhysics();
    this.currentPreset = getQualityPreset(presetId);
    this.adaptivePerf.setPreset(presetId);

    if (this.rendererBundle) {
      const { renderer } = this.rendererBundle;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.currentPreset.maxPixelRatio));
      renderer.shadowMap.enabled = this.currentPreset.shadowsEnabled;
      renderer.shadowMap.needsUpdate = true;
      this.lightingRig = createStadiumLightingRig(this.scene, renderer, this.currentPreset, this.tracker);
    }

    this.stadium = buildModernEuropeanStadium(this.currentPreset, this.tracker);
    this.scene.add(this.stadium.root);

    // Phase 03 + 04: Spawn 5v5 rigged anatomical footballers with shared clip library & Foot IK
    if (this.playerFactory) {
      const lod: CharacterLODLevel = presetId === 'Low' ? 1 : 0;
      const clipLibrary = getSharedFootballClipLibrary();
      const spawned: RiggedPlayerHandle[] = [];
      const controllers: AnimationController[] = [];

      for (let i = 0; i < DEFAULT_5V5_ROSTER.length; i++) {
        const spec = DEFAULT_5V5_ROSTER[i]!;
        const handle = this.playerFactory.createPlayer(spec, this.tracker, lod, i + 1);
        this.scene.add(handle.root);
        spawned.push(handle);

        const controller = new AnimationController(handle, this.bus, clipLibrary);
        controller.setUpdateIntervalFrames(presetId === 'Low' ? 2 : 1);
        controllers.push(controller);
      }

      this.players = spawned;
      this.animControllers = controllers;
      this.locomotionDirector = new LocomotionDemoDirector(this.animControllers, 'pitch-demo');

      this.playerShadows = createInstancedPlayerShadows(this.players, this.tracker);
      this.scene.add(this.playerShadows);
    }

    // Phase 05: High-detail thermally-bonded FIFA Size 5 match ball with seam normal map
    this.ballMesh = createMatchBallMesh(this.tracker);
    this.ballMesh.position.set(0, BALL_RADIUS_M, 0);
    this.scene.add(this.ballMesh);

    this.ballContactShadow = createContactShadowDecal(0.32, this.tracker);
    this.scene.add(this.ballContactShadow);

    // Phase 05: Dedicated 120 Hz aerodynamic BallPhysicsEngine + deformable goal nets
    this.ballPhysics = new BallPhysicsEngine(this.stadium.dims, this.bus, 'dry_turf');
    this.ballPhysics.setGoalNets(this.stadium.goalNets);
    this.ballPhysics.resetBall(
      new THREE.Vector3(-4, BALL_RADIUS_M, 2.0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0)
    );
    this.ballPhysics.applyKick({
      profile: 'curled_shot',
      aimDirection: new THREE.Vector3(1, 0, -0.18),
      power: 0.72,
      curl: 0.85,
    });
    this.manualBallControl = false;
    this.demoKickTimer = 0;
    this.demoKickIndex = 0;

    this.prevBallPos.copy(this.ballPhysics.position);
    this.currBallPos.copy(this.ballPhysics.position);
    this.prevBallQuat.copy(this.ballPhysics.quaternion);
    this.currBallQuat.copy(this.ballPhysics.quaternion);


    if (this.rendererBundle && this.cameraRig) {
      this.postFX = createPostFXPipeline(
        this.rendererBundle.renderer,
        this.scene,
        this.cameraRig.camera,
        this.currentPreset
      );
      this.tracker.track(this.postFX);
    }

    // Phase 10: Zero-GC pooled particle system, shot trail ribbon, weather controller & 8s replay recorder
    this.particleSystem = new PooledParticleSystem(presetId === 'Low' ? 160 : 420, this.tracker);
    this.scene.add(this.particleSystem.mesh);

    this.shotTrail = new ShotTrailRibbon(this.tracker, 18, 20);
    this.scene.add(this.shotTrail.mesh);

    this.weatherController = new WeatherController(
      this.scene,
      this.lightingRig,
      this.ballPhysics,
      this.tracker,
      presetId === 'Low' ? 160 : 480
    );

    this.replayRecorder = new ReplayRecorder(this.players.length, 8.0, 60, this.container);
    this.bindVFXEvents();
  }

  /**
   * Phase 03 Character Showcase: renders 6 distinct body types, hairstyles, kits,
   * goalkeeper gloves, and front/back jersey numbers on sunlit studio turf for close-up QA.
   */
  public buildCharacterShowcaseScene(): void {
    this.clearSceneAndPhysics();

    if (this.rendererBundle) {
      createStadiumLightingRig(this.scene, this.rendererBundle.renderer, this.currentPreset, this.tracker);
    }

    const stageGeo = this.tracker.track(new THREE.CircleGeometry(9, 48));
    stageGeo.rotateX(-Math.PI / 2);
    const stageMat = this.tracker.track(
      new THREE.MeshStandardMaterial({ color: 0x2d6836, roughness: 0.88, metalness: 0.0 })
    );
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.receiveShadow = true;
    this.scene.add(stage);

    if (this.playerFactory) {
      const specs = buildCharacterShowcaseSpecs();
      const spawned: RiggedPlayerHandle[] = [];
      for (let i = 0; i < specs.length; i++) {
        const handle = this.playerFactory.createPlayer(specs[i]!, this.tracker, 0, i + 1);
        this.scene.add(handle.root);
        spawned.push(handle);
      }
      this.players = spawned;
      this.playerShadows = createInstancedPlayerShadows(this.players, this.tracker);
      this.scene.add(this.playerShadows);
    }

    if (this.cameraRig) {
      this.cameraRig.setElevationDeg(22);
      this.cameraRig.setPresetView('closeup', true);
    }

    if (this.rendererBundle && this.cameraRig) {
      this.postFX = createPostFXPipeline(
        this.rendererBundle.renderer,
        this.scene,
        this.cameraRig.camera,
        this.currentPreset
      );
      this.tracker.track(this.postFX);
    }
  }

  /**
   * Phase 04 Animation Lab: renders 6 footballers simultaneously performing sprint,
   * dribble, power shot, curled shot, slide tackle, and goalkeeper dive with Foot IK
   * and foot-to-ball contact alignment for close-up visual validation.
   */
  public buildAnimationShowcaseScene(): void {
    this.clearSceneAndPhysics();

    if (this.rendererBundle) {
      createStadiumLightingRig(this.scene, this.rendererBundle.renderer, this.currentPreset, this.tracker);
    }

    const stageGeo = this.tracker.track(new THREE.PlaneGeometry(24, 14));
    stageGeo.rotateX(-Math.PI / 2);
    const stageMat = this.tracker.track(
      new THREE.MeshStandardMaterial({ color: 0x2d6836, roughness: 0.86, metalness: 0.0 })
    );
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.receiveShadow = true;
    this.scene.add(stage);

    if (this.playerFactory) {
      const specs = buildCharacterShowcaseSpecs();
      const clipLibrary = getSharedFootballClipLibrary();
      const spawned: RiggedPlayerHandle[] = [];
      const controllers: AnimationController[] = [];

      for (let i = 0; i < specs.length; i++) {
        const spec = specs[i]!;
        const handle = this.playerFactory.createPlayer(spec, this.tracker, 0, i + 1);
        this.scene.add(handle.root);
        spawned.push(handle);
        controllers.push(new AnimationController(handle, this.bus, clipLibrary));
      }

      this.players = spawned;
      this.animControllers = controllers;
      this.locomotionDirector = new LocomotionDemoDirector(this.animControllers, 'animation-lab');
      this.playerShadows = createInstancedPlayerShadows(this.players, this.tracker);
      this.scene.add(this.playerShadows);
    }

    if (this.cameraRig) {
      this.cameraRig.setElevationDeg(24);
      this.cameraRig.setPresetView('closeup', true);
    }

    if (this.rendererBundle && this.cameraRig) {
      this.postFX = createPostFXPipeline(
        this.rendererBundle.renderer,
        this.scene,
        this.cameraRig.camera,
        this.currentPreset
      );
      this.tracker.track(this.postFX);
    }
  }

  /**
   * Preserved Phase 01 foundation verification stage for backward-compatible smoke checks.
   */
  public async buildPhase01DiagnosticScene(): Promise<void> {
    if (!this.rapier) {
      const mod = await import('../physics/RapierBootstrap');
      this.rapier = await mod.initRapier();
      this.createPhysicsWorld = mod.createPhysicsWorld;
    }
    this.clearSceneAndPhysics();

    this.scene.background = new THREE.Color(0x0e1013);
    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x1b3322, 0.85);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(16, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 70;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0005;
    this.scene.add(hemi, sun);

    const pitchGeo = this.tracker.track(new THREE.PlaneGeometry(24, 16));
    const pitchMat = this.tracker.track(
      new THREE.MeshStandardMaterial({ color: 0x266335, roughness: 0.88, metalness: 0.0 })
    );
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    this.scene.add(pitch);

    const grid = new THREE.GridHelper(24, 24, 0x6ee7b7, 0x2f7d43);
    grid.position.y = 0.005;
    this.tracker.trackObject(grid);
    this.scene.add(grid);

    const ballRadius = 0.11;
    const ballGeo = this.tracker.track(new THREE.SphereGeometry(ballRadius, 24, 18));
    const ballMat = this.tracker.track(
      new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.35, metalness: 0.05 })
    );
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.position.set(0, 2.5, 0);
    this.scene.add(this.ballMesh);

    if (this.rapier && this.createPhysicsWorld) {
      this.physicsWorld = this.createPhysicsWorld(this.rapier);
      const groundBody = this.physicsWorld.createRigidBody(this.rapier.RigidBodyDesc.fixed());
      this.physicsWorld.createCollider(
        this.rapier.ColliderDesc.cuboid(12, 0.1, 8).setTranslation(0, -0.1, 0).setRestitution(0.62),
        groundBody
      );

      const ballDesc = this.rapier.RigidBodyDesc.dynamic()
        .setTranslation(0, 2.5, 0)
        .setLinvel(1.4, 0, -0.8)
        .setCanSleep(false);
      this.ballBody = this.physicsWorld.createRigidBody(ballDesc);
      this.physicsWorld.createCollider(
        this.rapier.ColliderDesc.ball(ballRadius).setMass(0.43).setRestitution(0.62).setFriction(0.5),
        this.ballBody
      );

      this.prevBallPos.set(0, 2.5, 0);
      this.currBallPos.set(0, 2.5, 0);
    }
  }

  public setQualityPreset(presetId: QualityPresetId): void {
    this.currentPreset = getQualityPreset(presetId);
    this.adaptivePerf.setPreset(presetId);
    if (this.activeLaunchConfig) {
      this.launchGameMode({ ...this.activeLaunchConfig, presetId });
    } else {
      this.buildModernEuropeanStadium(presetId);
    }
  }

  public getCurrentPreset(): QualityPresetConfig {
    return this.currentPreset;
  }

  public getCameraRig(): IsometricCameraRig | null {
    return this.cameraRig;
  }

  public getPlayers(): readonly RiggedPlayerHandle[] {
    return this.players;
  }

  public getAnimationControllers(): readonly AnimationController[] {
    return this.animControllers;
  }

  public triggerPlayerAction(
    playerIndex: number,
    state: AnimationStateId,
    ballWorldPos: THREE.Vector3 | null = null
  ): void {
    const controller = this.animControllers[playerIndex];
    if (!controller) return;
    controller.playAction(state, { ballWorldPos });
  }

  public getBallPhysics(): BallPhysicsEngine | null {
    return this.ballPhysics;
  }

  public setPitchSurface(surface: PitchSurfaceId): void {
    this.ballPhysics?.setSurface(surface);
  }

  public launchBallKick(
    request: KickLaunchRequest,
    origin?: THREE.Vector3
  ): KickLaunchSolution | null {
    if (!this.ballPhysics) return null;
    this.manualBallControl = true;
    if (origin) {
      this.ballPhysics.resetBall(origin);
    }
    const sol = this.ballPhysics.applyKick(request);
    this.prevBallPos.copy(this.ballPhysics.position);
    this.currBallPos.copy(this.ballPhysics.position);
    return sol;
  }

  /**
   * Phase 06 Interactive Sandbox Drill: activates attribute-driven player movement physics,
   * touch-based dribbling, 9-profile kick solver, tackle/shield duels, and minimalist ground
   * aim/power/pass-target indicators inside the flagship Modern European Stadium.
   */
  public buildPhase06DrillScene(presetId: QualityPresetId = this.currentPreset.id): void {
    this.buildModernEuropeanStadium(presetId);
    if (!this.ballPhysics || !this.stadium) return;

    this.locomotionDirector = null;
    this.gameplayDirector = null;
    this.manualBallControl = true;
    this.gameplayDirector = new GameplaySandboxDirector(
      this.players,
      this.animControllers,
      this.ballPhysics,
      this.stadium.dims,
      this.tracker,
      this.bus
    );
    this.scene.add(this.gameplayDirector.indicators.root);
    this.gameplayDirector.setDrillMode(true);

    // Place ball right at Home FWD #9's feet to begin the live 1v1 dribble & finishing drill
    const fwd = this.players[4];
    if (fwd) {
      const fState = this.gameplayDirector.getPlayerState(fwd.spec.id);
      if (fState) {
        fState.position.set(-6, 0, 1.2);
        fState.facingYawRad = Math.PI / 2;
      }
      this.ballPhysics.resetBall(new THREE.Vector3(-5.3, BALL_RADIUS_M, 1.2));
      this.prevBallPos.copy(this.ballPhysics.position);
      this.currBallPos.copy(this.ballPhysics.position);
    }
  }

  public getGameplayDirector(): GameplaySandboxDirector | null {
    return this.gameplayDirector;
  }

  public setIndicatorsVisible(visible: boolean): void {
    this.gameplayDirector?.indicators.setEnabled(visible);
  }

  /**
   * Phase 07 Tactical AI & Goalkeeper Intelligence Showcase: launches a live 5v5 AI-vs-AI
   * tactical match with dynamic formations, anti-swarming pressing, off-ball through-runs,
   * angle-bisecting goalkeepers, and toggleable 3D tactical debug overlay.
   */
  public buildPhase07TacticalScene(
    presetId: QualityPresetId = this.currentPreset.id,
    homeDifficulty: AIDifficulty = 'Pro',
    awayDifficulty: AIDifficulty = 'Pro',
    homeFormation: FormationId = '5v5_1-2-1',
    awayFormation: FormationId = '5v5_1-2-1'
  ): void {
    this.buildModernEuropeanStadium(presetId);
    if (!this.ballPhysics || !this.stadium) return;

    this.locomotionDirector = null;
    this.gameplayDirector = null;
    this.manualBallControl = true;

    this.aiDirector = new AIMatchDirector(
      this.players,
      this.ballPhysics,
      this.stadium.dims,
      this.bus,
      {
        homeDifficulty,
        awayDifficulty,
        homeFormation,
        awayFormation,
      },
      this.animControllers,
      this.tracker
    );

    if (this.aiDirector.debugOverlay) {
      this.scene.add(this.aiDirector.debugOverlay.root);
    }

    this.aiDirector.resetKickoff();
    this.prevBallPos.copy(this.ballPhysics.position);
    this.currBallPos.copy(this.ballPhysics.position);
  }

  public getAIMatchDirector(): AIMatchDirector | null {
    return this.aiDirector;
  }

  public setTacticalDebugVisible(visible: boolean): void {
    this.aiDirector?.debugOverlay?.setEnabled(visible);
  }

  public setAIDifficulty(home: AIDifficulty, away: AIDifficulty = home): void {
    this.aiDirector?.setDifficulty(home, away);
  }

  /**
   * Phase 08 Mobile Controls & Dynamic Isometric Camera Showcase: launches a live human-playable
   * 5v5 match in the Modern European Stadium with dual-thumb MobileTouchHUD, Keyboard/Gamepad
   * support, dynamic lead-ahead isometric camera tracking, assisted passing, and smart switching.
   */
  public buildPhase08PlayableScene(
    presetId: QualityPresetId = this.currentPreset.id,
    difficulty: AIDifficulty = 'Pro',
    homeFormation: FormationId = '5v5_1-2-1',
    awayFormation: FormationId = '5v5_1-2-1'
  ): void {
    this.buildModernEuropeanStadium(presetId);
    if (!this.ballPhysics || !this.stadium || !this.cameraRig) return;

    this.locomotionDirector = null;
    this.gameplayDirector = null;
    this.manualBallControl = true;

    const humanIds = new Set<string>();
    this.aiDirector = new AIMatchDirector(
      this.players,
      this.ballPhysics,
      this.stadium.dims,
      this.bus,
      {
        homeDifficulty: difficulty,
        awayDifficulty: difficulty,
        homeFormation,
        awayFormation,
        humanControlledIds: humanIds,
      },
      this.animControllers,
      this.tracker
    );

    if (this.aiDirector.debugOverlay) {
      this.scene.add(this.aiDirector.debugOverlay.root);
    }

    this.playIndicators = new GroundIndicators(this.tracker);
    this.scene.add(this.playIndicators.root);

    this.inputManager = new InputManager(this.cameraRig, this.bus);
    this.inputManager.attach();

    this.touchHUD = new MobileTouchHUD(this.container, this.inputManager, this.cameraRig);

    this.aiDirector.resetKickoff();

    this.controlBridge = new PlayerControlBridge({
      input: this.inputManager,
      cameraRig: this.cameraRig,
      aiDirector: this.aiDirector,
      ball: this.ballPhysics,
      dims: this.stadium.dims,
      humanControlledIds: humanIds,
      animControllers: this.animControllers,
      indicators: this.playIndicators,
      bus: this.bus,
    });

    // Position active Home FWD near center kickoff with ball at feet for immediate play
    const active = this.controlBridge.getActivePlayerState();
    if (active) {
      active.position.set(-1.1, 0, 0);
      active.facingYawRad = Math.PI / 2;
      this.ballPhysics.resetBall(new THREE.Vector3(-0.35, BALL_RADIUS_M, 0));
    }

    this.cameraRig.setGameplayElevationDeg(38, true);
    this.cameraRig.setMode('gameplay');
    this.cameraRig.setTarget(0, 0.35, 0, true);
    this.cameraRig.setFrustumSize(25.0, true);

    this.prevBallPos.copy(this.ballPhysics.position);
    this.currBallPos.copy(this.ballPhysics.position);
  }

  public getInputManager(): InputManager | null {
    return this.inputManager;
  }

  public getTouchHUD(): MobileTouchHUD | null {
    return this.touchHUD;
  }

  public getPlayerControlBridge(): PlayerControlBridge | null {
    return this.controlBridge;
  }

  public setTouchHUDVisible(visible: boolean): void {
    this.touchHUD?.setVisible(visible);
  }

  public setJoystickSize(preset: JoystickSizePreset): void {
    this.inputManager?.setJoystickSize(preset);
    this.touchHUD?.syncVisuals();
  }

  public setCameraElevationDeg(deg: number, immediate = false): void {
    this.cameraRig?.setGameplayElevationDeg(deg, immediate);
    this.touchHUD?.syncVisuals();
  }

  /**
   * Phase 09 Complete Playable 5v5 Match: full FIFA/5v5 MatchRulesEngine (kickoffs, throw-ins,
   * corners, goal kicks, fouls, advantage rule, free kicks, penalties, halftime side swap,
   * stoppage time, extra time & penalty shootout), animated on-pitch RefereeController,
   * 3D set-piece markers, live MatchStatsTracker, and minimal broadcast MatchScoreboardHUD.
   */
  public buildPhase09MatchScene(
    presetId: QualityPresetId = this.currentPreset.id,
    options: {
      difficulty?: AIDifficulty;
      homeFormation?: FormationId;
      awayFormation?: FormationId;
      matchConfig?: Partial<MatchConfig>;
    } = {}
  ): void {
    this.buildModernEuropeanStadium(presetId);
    if (!this.ballPhysics || !this.stadium || !this.cameraRig) return;

    this.locomotionDirector = null;
    this.gameplayDirector = null;
    this.manualBallControl = true;

    const difficulty = options.difficulty ?? 'Pro';
    const homeFormation = options.homeFormation ?? '5v5_1-2-1';
    const awayFormation = options.awayFormation ?? '5v5_1-2-1';
    const isHumanMatch = (options.matchConfig?.humanTeam ?? 'home') !== null;
    const humanIds = new Set<string>();

    this.aiDirector = new AIMatchDirector(
      this.players,
      this.ballPhysics,
      this.stadium.dims,
      this.bus,
      {
        homeDifficulty: difficulty,
        awayDifficulty: difficulty,
        homeFormation,
        awayFormation,
        humanControlledIds: humanIds,
        externalRulesActive: true,
      },
      this.animControllers,
      this.tracker
    );

    if (this.aiDirector.debugOverlay) {
      this.scene.add(this.aiDirector.debugOverlay.root);
    }

    this.setPieceMarkers = new SetPieceMarkers(this.tracker);
    this.scene.add(this.setPieceMarkers.root);

    this.refereeController = new RefereeController(
      this.stadium.dims,
      options.matchConfig?.format ?? '5v5',
      this.playerFactory,
      this.scene,
      this.tracker,
      this.bus
    );

    if (isHumanMatch) {
      this.playIndicators = new GroundIndicators(this.tracker);
      this.scene.add(this.playIndicators.root);

      this.inputManager = new InputManager(this.cameraRig, this.bus);
      this.inputManager.attach();

      this.touchHUD = new MobileTouchHUD(this.container, this.inputManager, this.cameraRig);

      this.controlBridge = new PlayerControlBridge({
        input: this.inputManager,
        cameraRig: this.cameraRig,
        aiDirector: this.aiDirector,
        ball: this.ballPhysics,
        dims: this.stadium.dims,
        humanControlledIds: humanIds,
        animControllers: this.animControllers,
        indicators: this.playIndicators,
        bus: this.bus,
      });
    }

    this.matchRules = new MatchRulesEngine({
      aiDirector: this.aiDirector,
      ball: this.ballPhysics,
      dims: this.stadium.dims,
      bus: this.bus,
      referee: this.refereeController,
      markers: this.setPieceMarkers,
      controlBridge: this.controlBridge,
      config: options.matchConfig,
    });

    this.scoreboardHUD = new MatchScoreboardHUD(this.container, this.matchRules, () => {
      this.rematch();
    });

    this.cameraRig.setGameplayElevationDeg(38, true);
    this.cameraRig.setMode('gameplay');
    this.cameraRig.setTarget(0, 0.35, 0, true);
    this.cameraRig.setFrustumSize(25.0, true);

    this.prevBallPos.copy(this.ballPhysics.position);
    this.currBallPos.copy(this.ballPhysics.position);
  }

  public getMatchRulesEngine(): MatchRulesEngine | null {
    return this.matchRules;
  }

  public getRefereeController(): RefereeController | null {
    return this.refereeController;
  }

  public getMatchScoreboardHUD(): MatchScoreboardHUD | null {
    return this.scoreboardHUD;
  }

  public rematch(): void {
    if (!this.matchRules || !this.ballPhysics) return;
    this.matchRules.rematch();
    this.prevBallPos.copy(this.ballPhysics.position);
    this.currBallPos.copy(this.ballPhysics.position);
    this.scoreboardHUD?.sync();
  }

  private bindVFXEvents(): void {
    for (const u of this.vfxUnsubs) u();
    this.vfxUnsubs = [];

    this.vfxUnsubs.push(
      this.bus.on('gameplay:duel', (e) => {
        if (!this.particleSystem || !this.ballPhysics) return;
        if (e.kind === 'sliding_tackle') {
          const isWet = this.weatherController?.isWetPitch() ?? false;
          const isStreet = this.currentStadiumId === 'street_arena';
          const kind = isStreet ? 'street_dust' : isWet ? 'water_splash' : 'grass_divot';
          this.particleSystem.emitBurst(
            kind,
            this.ballPhysics.position.x,
            0.06,
            this.ballPhysics.position.z,
            24
          );
        }
      }),
      this.bus.on('physics:collision', (e) => {
        if (!this.particleSystem) return;
        if (e.kind === 'ground' && e.impactSpeed > 2.2 && this.weatherController?.isWetPitch()) {
          this.particleSystem.emitBurst('water_splash', e.position.x, 0.05, e.position.z, 12);
        }
      }),
      this.bus.on('match:goal', (e) => {
        if (this.autoGoalReplayEnabled && this.replayRecorder && !this.replayRecorder.isPlaying()) {
          this.pendingReplayGoalSide = e.scoringTeam === 'home' ? 1 : -1;
          this.pendingReplayTimer = 0.65;
        }
      }),
      this.bus.on('match:fulltime', (e) => {
        if (this.particleSystem) {
          this.particleSystem.emitBurst('confetti', 0, 2.2, 0, 120);
        }
        const cfg = this.activeLaunchConfig;
        if (cfg) {
          this.progressionStore.recordMatchOutcome(e.homeScore, e.awayScore);
          const ctx = cfg.competitionContext;
          if (ctx?.kind === 'tournament') {
            const penWin = e.winner === 'away' ? 'away' : 'home';
            this.progressionStore.recordTournamentMatchResult(ctx.fixtureId, e.homeScore, e.awayScore, penWin);
          } else if (ctx?.kind === 'league') {
            this.progressionStore.recordLeagueFixtureResult(ctx.fixtureId, e.homeScore, e.awayScore, 'league');
          } else if (ctx?.kind === 'career') {
            this.progressionStore.recordLeagueFixtureResult(ctx.fixtureId, e.homeScore, e.awayScore, 'career');
          }
        }
      })
    );
  }

  /**
   * Phase 10 Audio, Visual Effects & Cinematic Replays showcase:
   * Launches the complete playable 5v5 match with spatial Web Audio, dynamic crowd,
   * weather system, zero-GC pooled VFX, shot trails, and automatic 0.35x goal replays.
   */
  public buildPhase10MatchScene(
    presetId: QualityPresetId = this.currentPreset.id,
    options: {
      difficulty?: AIDifficulty;
      weather?: WeatherConditionId;
      autoGoalReplay?: boolean;
      matchConfig?: Partial<MatchConfig>;
    } = {}
  ): void {
    this.buildPhase09MatchScene(presetId, {
      difficulty: options.difficulty ?? 'Pro',
      matchConfig: options.matchConfig,
    });
    this.autoGoalReplayEnabled = options.autoGoalReplay ?? true;
    if (options.weather) {
      this.setWeather(options.weather);
    }
  }

  public setWeather(condition: WeatherConditionId, forceWetPitch?: boolean): void {
    if (!this.weatherController) return;
    this.weatherController.setWeather(condition, forceWetPitch);
    this.bus.emit('weather:changed', {
      condition,
      wetPitch: this.weatherController.isWetPitch(),
    });
  }

  public triggerGoalReplay(options: { windowSec?: number; speed?: number; goalSide?: -1 | 1 } = {}): boolean {
    if (!this.replayRecorder || this.replayRecorder.isPlaying()) return false;
    const goalSide = options.goalSide ?? this.pendingReplayGoalSide;
    const speed = options.speed ?? 0.35;
    const started = this.replayRecorder.startGoalReplay(this.ballMesh, this.players, {
      windowSec: options.windowSec ?? 3.2,
      speed,
      goalSide,
      onComplete: () => {
        if (this.stateMachine.state === 'Replay') {
          this.stateMachine.transition('Match');
        }
        this.bus.emit('replay:ended', { completed: true });
      },
    });
    if (started) {
      if (this.stateMachine.state === 'Match') {
        this.stateMachine.transition('Replay');
      }
      this.bus.emit('replay:started', { goalSide, speed });
    }
    return started;
  }

  public getAudioEngine(): SpatialAudioEngine | null {
    return this.audioEngine;
  }

  public getCrowdIntensity(): DynamicCrowdIntensity | null {
    return this.crowdIntensity;
  }

  public getParticleSystem(): PooledParticleSystem | null {
    return this.particleSystem;
  }

  public getShotTrail(): ShotTrailRibbon | null {
    return this.shotTrail;
  }

  public getWeatherController(): WeatherController | null {
    return this.weatherController;
  }

  public getReplayRecorder(): ReplayRecorder | null {
    return this.replayRecorder;
  }

  /**
   * Phase 11: Builds any of the 6 stadium environments with custom pitch dimensions and squad rosters.
   */
  public buildStadiumEnvironment(
    stadiumId: StadiumId,
    presetId: QualityPresetId = this.currentPreset.id,
    customRoster?: readonly CharacterSpec[],
    customDims?: PitchDimensions
  ): void {
    this.clearSceneAndPhysics();
    this.currentPreset = getQualityPreset(presetId);
    this.currentStadiumId = stadiumId;

    if (this.rendererBundle) {
      const { renderer } = this.rendererBundle;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.currentPreset.maxPixelRatio));
      renderer.shadowMap.enabled = this.currentPreset.shadowsEnabled;
      renderer.shadowMap.needsUpdate = true;
      this.lightingRig = createStadiumLightingRig(this.scene, renderer, this.currentPreset, this.tracker);
    }

    const meta = getStadiumMetadata(stadiumId);
    const dims = customDims ?? getPitchDimensionsForFormat('5v5', stadiumId);
    this.stadium = buildStadiumById(stadiumId, this.currentPreset, this.tracker, dims);
    this.scene.add(this.stadium.root);

    // Spawn roster (custom 5v5/7v7/11v11 or default 5v5)
    const roster = customRoster ?? DEFAULT_5V5_ROSTER;
    if (this.playerFactory) {
      const useLod1 = presetId === 'Low' || (roster.length >= 20 && presetId !== 'Ultra');
      const lod: CharacterLODLevel = useLod1 ? 1 : 0;
      const clipLibrary = getSharedFootballClipLibrary();
      const spawned: RiggedPlayerHandle[] = [];
      const controllers: AnimationController[] = [];

      for (let i = 0; i < roster.length; i++) {
        const spec = roster[i]!;
        const handle = this.playerFactory.createPlayer(spec, this.tracker, lod, i + 1);
        this.scene.add(handle.root);
        spawned.push(handle);

        const controller = new AnimationController(handle, this.bus, clipLibrary);
        controller.setUpdateIntervalFrames(presetId === 'Low' || roster.length >= 20 ? 2 : 1);
        controllers.push(controller);
      }

      this.players = spawned;
      this.animControllers = controllers;
      this.locomotionDirector = new LocomotionDemoDirector(this.animControllers, 'pitch-demo');

      this.playerShadows = createInstancedPlayerShadows(this.players, this.tracker);
      this.scene.add(this.playerShadows);

      this.playerPreviewStage = new PlayerPreviewStage(this.playerFactory, this.tracker);
      this.playerPreviewStage.root.position.set(4.5, 0, 2.5);
      this.scene.add(this.playerPreviewStage.root);
    }

    this.ballMesh = createMatchBallMesh(this.tracker);
    this.ballMesh.position.set(0, BALL_RADIUS_M, 0);
    this.scene.add(this.ballMesh);

    this.ballContactShadow = createContactShadowDecal(0.32, this.tracker);
    this.scene.add(this.ballContactShadow);

    this.ballPhysics = new BallPhysicsEngine(this.stadium.dims, this.bus, meta.surface);
    this.ballPhysics.setGoalNets(this.stadium.goalNets);
    this.ballPhysics.resetBall(new THREE.Vector3(0, BALL_RADIUS_M, 0));

    this.manualBallControl = false;
    this.demoKickTimer = 0;
    this.demoKickIndex = 0;
    this.prevBallPos.copy(this.ballPhysics.position);
    this.currBallPos.copy(this.ballPhysics.position);
    this.prevBallQuat.copy(this.ballPhysics.quaternion);
    this.currBallQuat.copy(this.ballPhysics.quaternion);


    if (this.rendererBundle && this.cameraRig) {
      this.postFX = createPostFXPipeline(
        this.rendererBundle.renderer,
        this.scene,
        this.cameraRig.camera,
        this.currentPreset
      );
      this.tracker.track(this.postFX);
    }

    this.particleSystem = new PooledParticleSystem(presetId === 'Low' ? 160 : 420, this.tracker);
    this.scene.add(this.particleSystem.mesh);

    this.shotTrail = new ShotTrailRibbon(this.tracker, 18, 20);
    this.scene.add(this.shotTrail.mesh);

    this.weatherController = new WeatherController(
      this.scene,
      this.lightingRig,
      this.ballPhysics,
      this.tracker,
      presetId === 'Low' ? 160 : 480
    );
    this.setWeather(meta.defaultWeather);

    this.replayRecorder = new ReplayRecorder(this.players.length, 8.0, 60, this.container);
    this.bindVFXEvents();
  }

  /**
   * Phase 11: Unified launcher for all 10 game modes across 6 stadiums and 16 clubs.
   */
  public launchGameMode(config: MatchLaunchConfig): void {
    const presetId = config.presetId ?? this.currentPreset.id;
    const stadiumId = config.mode === 'street_5v5' ? 'street_arena' : config.stadiumId;
    const format =
      config.mode === 'match_11v11'
        ? '11v11'
        : config.mode === 'match_7v7'
          ? '7v7'
          : config.mode === 'street_5v5'
            ? '5v5'
            : config.format;
    const dims = getPitchDimensionsForFormat(format, stadiumId);

    const homeClub = getClubById(config.homeClubId);
    const awayClub = getClubById(config.awayClubId);
    const homeKit = config.customHomeKit ?? this.progressionStore.getCustomKit(homeClub.id) ?? homeClub.kit;

    const homeRoster = buildTeamRosterForFormat(
      homeClub,
      'home',
      format,
      config.homeFormation,
      dims,
      homeKit,
      config.homeAttributeBoost ?? 0
    );
    const awayRoster = buildTeamRosterForFormat(
      awayClub,
      'away',
      format,
      config.awayFormation,
      dims,
      null,
      0
    );

    this.activeGameMode = config.mode;
    this.activeLaunchConfig = { ...config, format, stadiumId };

    this.buildStadiumEnvironment(stadiumId, presetId, [...homeRoster, ...awayRoster], dims);
    if (!this.ballPhysics || !this.stadium || !this.cameraRig) return;

    this.setWeather(config.weather);
    this.locomotionDirector = null;
    this.gameplayDirector = null;
    this.manualBallControl = true;
    this.autoGoalReplayEnabled = config.mode !== 'training_arena' && config.mode !== 'free_kick_challenge';

    const isHumanMatch = (config.humanTeam ?? 'home') !== null;
    const humanIds = new Set<string>();

    this.aiDirector = new AIMatchDirector(
      this.players,
      this.ballPhysics,
      this.stadium.dims,
      this.bus,
      {
        homeDifficulty: config.difficulty,
        awayDifficulty: config.difficulty,
        homeFormation: config.homeFormation,
        awayFormation: config.awayFormation,
        humanControlledIds: humanIds,
        externalRulesActive: true,
      },
      this.animControllers,
      this.tracker
    );

    if (this.aiDirector.debugOverlay) {
      this.scene.add(this.aiDirector.debugOverlay.root);
    }

    this.setPieceMarkers = new SetPieceMarkers(this.tracker);
    this.scene.add(this.setPieceMarkers.root);

    this.refereeController = new RefereeController(
      this.stadium.dims,
      format,
      this.playerFactory,
      this.scene,
      this.tracker,
      this.bus
    );

    if (isHumanMatch) {
      this.playIndicators = new GroundIndicators(this.tracker);
      this.scene.add(this.playIndicators.root);

      this.inputManager = new InputManager(this.cameraRig, this.bus);
      this.inputManager.attach();

      this.touchHUD = new MobileTouchHUD(this.container, this.inputManager, this.cameraRig);

      this.controlBridge = new PlayerControlBridge({
        input: this.inputManager,
        cameraRig: this.cameraRig,
        aiDirector: this.aiDirector,
        ball: this.ballPhysics,
        dims: this.stadium.dims,
        humanControlledIds: humanIds,
        animControllers: this.animControllers,
        indicators: this.playIndicators,
        bus: this.bus,
      });
    }

    // Specialized mode directors
    if (config.mode === 'free_kick_challenge') {
      this.freeKickDirector = new FreeKickChallengeDirector({
        aiDirector: this.aiDirector,
        ball: this.ballPhysics,
        dims: this.stadium.dims,
        bus: this.bus,
        onComplete: (score) => {
          this.progressionStore.recordFreeKickScore(score);
        },
      });
      this.cameraRig.setGameplayElevationDeg(34, true);
      this.cameraRig.setMode('gameplay');
      this.cameraRig.setTarget(this.stadium.dims.playLength * 0.28, 0.4, 0, true);
      this.cameraRig.setFrustumSize(22, true);
    } else if (config.mode === 'training_arena') {
      this.aiDirector.resetKickoff();
      const active = this.controlBridge?.getActivePlayerState();
      if (active) {
        active.position.set(-1.1, 0, 0);
        active.facingYawRad = Math.PI / 2;
        this.ballPhysics.resetBall(new THREE.Vector3(-0.35, BALL_RADIUS_M, 0));
      }
      this.cameraRig.setGameplayElevationDeg(38, true);
      this.cameraRig.setMode('gameplay');
      this.cameraRig.setTarget(0, 0.35, 0, true);
      this.cameraRig.setFrustumSize(25.0, true);
    } else {
      this.matchRules = new MatchRulesEngine({
        aiDirector: this.aiDirector,
        ball: this.ballPhysics,
        dims: this.stadium.dims,
        bus: this.bus,
        referee: this.refereeController,
        markers: this.setPieceMarkers,
        controlBridge: this.controlBridge,
        config: {
          format,
          halfDurationSec: config.halfDurationSec ?? (format === '11v11' ? 180 : 150),
          allowExtraTime: config.allowExtraTime ?? config.mode === 'tournament',
          penaltiesOnDraw: config.penaltiesOnDraw ?? (config.mode === 'tournament' || config.mode === 'penalty_shootout'),
          humanTeam: config.humanTeam ?? 'home',
          homeTeamName: homeKit.teamName,
          homeShortCode: homeKit.shortCode,
          homePrimaryColor: homeKit.primaryColor,
          awayTeamName: awayClub.name,
          awayShortCode: awayClub.shortCode,
          awayPrimaryColor: awayClub.kit.primaryColor,
        },
      });

      if (config.mode === 'penalty_shootout') {
        this.matchRules.startImmediatePenaltyShootout();
      }

      this.scoreboardHUD = new MatchScoreboardHUD(this.container, this.matchRules, () => {
        this.rematch();
      });

      const frustum = format === '11v11' ? 34.0 : format === '7v7' ? 29.0 : 25.0;
      this.cameraRig.setGameplayElevationDeg(38, true);
      this.cameraRig.setMode('gameplay');
      this.cameraRig.setTarget(0, 0.35, 0, true);
      this.cameraRig.setFrustumSize(frustum, true);
    }

    this.prevBallPos.copy(this.ballPhysics.position);
    this.currBallPos.copy(this.ballPhysics.position);
    if (this.stateMachine.state !== 'Match') {
      this.stateMachine.transition('Match');
    }
  }

  public previewStadium(stadiumId: StadiumId, weather?: WeatherConditionId): void {
    const meta = getStadiumMetadata(stadiumId);
    this.buildStadiumEnvironment(stadiumId, this.currentPreset.id);
    this.setWeather(weather ?? meta.defaultWeather);
    if (this.cameraRig) {
      this.cameraRig.setPresetView('overview', true);
    }
    if (this.premiumMenu?.isOpen()) {
      const homeClub = getClubById(this.progressionStore.getData().preferences.lastHomeClubId);
      this.previewClubIn3D(homeClub, this.progressionStore.getCustomKit(homeClub.id));
    }
  }

  public previewClubIn3D(club: ClubDefinition, customKit: TeamKitConfig | null): void {
    if (!this.playerPreviewStage && this.playerFactory) {
      this.playerPreviewStage = new PlayerPreviewStage(this.playerFactory, this.tracker);
      this.playerPreviewStage.root.position.set(4.5, 0, 2.5);
      this.scene.add(this.playerPreviewStage.root);
    }
    this.playerPreviewStage?.showClubStar(club, customKit);
  }

  public openPremiumMenu(screen: MenuScreenId = 'hub'): void {
    if (this.stateMachine.state === 'Match') {
      this.stateMachine.transition('Menu');
    }
    this.premiumMenu?.open(screen);
  }

  public closePremiumMenu(): void {
    this.premiumMenu?.close();
  }

  public getProgressionStore(): ProgressionStore {
    return this.progressionStore;
  }

  public getPremiumMenu(): PremiumMenuUI | null {
    return this.premiumMenu;
  }

  public getPlayerPreviewStage(): PlayerPreviewStage | null {
    return this.playerPreviewStage;
  }

  public getFreeKickDirector(): FreeKickChallengeDirector | null {
    return this.freeKickDirector;
  }

  public getCurrentStadiumId(): StadiumId {
    return this.currentStadiumId;
  }

  public getActiveGameMode(): GameModeId {
    return this.activeGameMode;
  }

  public clearSceneAndPhysics(): void {
    for (const controller of this.animControllers) {
      controller.dispose();
    }
    this.animControllers = [];
    this.locomotionDirector = null;
    this.gameplayDirector = null;
    this.matchRules?.dispose();
    this.matchRules = null;
    this.refereeController?.dispose();
    this.refereeController = null;
    this.scoreboardHUD?.dispose();
    this.scoreboardHUD = null;
    this.setPieceMarkers = null;
    this.controlBridge?.dispose();
    this.controlBridge = null;
    this.touchHUD?.dispose();
    this.touchHUD = null;
    this.inputManager?.detach();
    this.inputManager = null;
    this.playIndicators = null;
    this.aiDirector = null;
    this.playerShadows = null;
    for (const u of this.vfxUnsubs) u();
    this.vfxUnsubs = [];
    this.replayRecorder?.dispose();
    this.replayRecorder = null;
    this.freeKickDirector?.dispose();
    this.freeKickDirector = null;
    this.playerPreviewStage?.dispose();
    this.playerPreviewStage = null;
    this.particleSystem = null;
    this.shotTrail = null;
    this.weatherController = null;
    this.lightingRig = null;
    this.autoGoalReplayEnabled = false;
    this.pendingReplayTimer = -1;

    while (this.scene.children.length > 0) {
      const child = this.scene.children[0];
      if (child) this.scene.remove(child);
    }
    this.tracker.disposeAll();
    this.postFX = null;
    this.stadium = null;
    this.players = [];
    this.ballMesh = null;
    this.ballContactShadow = null;
    this.ballPhysics = null;
    this.ballBody = null;
    this.manualBallControl = false;
    if (this.physicsWorld) {
      this.physicsWorld.free();
      this.physicsWorld = null;
    }
  }

  private stepPhysics(physicsDt: number): void {
    if (this.replayRecorder?.isPlaying()) return;
    // Phase 05 dedicated 120 Hz aerodynamic football simulation
    if (this.ballPhysics) {
      this.prevBallPos.copy(this.currBallPos);
      this.prevBallQuat.copy(this.currBallQuat);

      // Update live player capsule colliders from rigged players
      if (this.players.length > 0) {
        const caps = this.players.map((p) => makePlayerCapsule(p.spec.id, p.root.position, p.spec.appearance.heightMeters, 0.32));
        this.ballPhysics.setPlayerColliders(caps);
      }

      this.ballPhysics.step(physicsDt);
      this.currBallPos.copy(this.ballPhysics.position);
      this.currBallQuat.copy(this.ballPhysics.quaternion);

      // Auto-cycle showcase kicks in live stadium preview unless manually controlled
      if (!this.manualBallControl) {
        this.demoKickTimer += physicsDt;
        const settled = this.ballPhysics.velocity.length() < 0.28 && this.ballPhysics.position.y <= BALL_RADIUS_M + 0.02;
        if (this.demoKickTimer > 5.0 || (this.demoKickTimer > 1.8 && settled)) {
          this.demoKickTimer = 0;
          this.demoKickIndex = (this.demoKickIndex + 1) % 3;
          if (this.demoKickIndex === 0) {
            this.ballPhysics.resetBall(new THREE.Vector3(-4, BALL_RADIUS_M, 2.4));
            this.ballPhysics.applyKick({
              profile: 'curled_shot',
              aimDirection: new THREE.Vector3(1, 0, -0.2),
              power: 0.72,
              curl: 0.9,
            });
          } else if (this.demoKickIndex === 1) {
            this.ballPhysics.resetBall(new THREE.Vector3(2, BALL_RADIUS_M, -4.5));
            this.ballPhysics.applyKick({
              profile: 'chip_shot',
              aimDirection: new THREE.Vector3(1, 0, 0.22),
              power: 0.85,
            });
          } else {
            this.ballPhysics.resetBall(new THREE.Vector3(5, BALL_RADIUS_M, 0.8));
            this.ballPhysics.applyKick({
              profile: 'power_shot',
              aimDirection: new THREE.Vector3(-1, 0, -0.05),
              power: 0.78,
            });
          }
          this.prevBallPos.copy(this.ballPhysics.position);
          this.currBallPos.copy(this.ballPhysics.position);
        }
      }
      return;
    }

    // Preserved Phase 01 diagnostic scene Rapier fallback
    if (!this.physicsWorld || !this.ballBody) return;
    this.prevBallPos.copy(this.currBallPos);
    this.physicsWorld.timestep = physicsDt;
    this.physicsWorld.step();

    const t = this.ballBody.translation();
    this.currBallPos.set(t.x, t.y, t.z);

    const maxX = this.stadium ? this.stadium.dims.playLength / 2 - 2 : 10;
    const maxZ = this.stadium ? this.stadium.dims.playWidth / 2 - 2 : 6;
    const lv = this.ballBody.linvel();
    if (
      Math.abs(t.x) > maxX ||
      Math.abs(t.z) > maxZ ||
      (t.y < 0.14 && Math.hypot(lv.x, lv.y, lv.z) < 0.25)
    ) {
      this.ballBody.setTranslation({ x: 0, y: 2.2, z: 0 }, true);
      this.ballBody.setLinvel({ x: 3.2, y: 0.8, z: -1.6 }, true);
      this.ballBody.setAngvel({ x: 0, y: 2.5, z: -4.2 }, true);
      this.prevBallPos.set(0, 2.2, 0);
      this.currBallPos.set(0, 2.2, 0);
    }
  }

  private stepLogic(logicDt: number): void {
    this.elapsedSeconds += logicDt;
    this.animLodTick = (this.animLodTick + 1) % 6;
    if (this.animLodTick === 0 && this.cameraRig && this.players.length > 0 && this.animControllers.length > 0) {
      this.adaptivePerf.updateAnimationLOD(
        this.cameraRig.camera,
        this.players,
        this.animControllers,
        this.ballPhysics?.position ?? this.currBallPos
      );
    }
    this.stadium?.update(this.elapsedSeconds);
    this.playerPreviewStage?.update(logicDt);
    this.freeKickDirector?.update(logicDt);

    if (this.replayRecorder?.isPlaying()) {
      this.replayRecorder.updatePlayback(logicDt, this.ballMesh, this.players, this.cameraRig);
      this.particleSystem?.update(logicDt * 0.35);
      this.weatherController?.update(
        logicDt * 0.35,
        this.ballMesh?.position.x ?? 0,
        this.ballMesh?.position.z ?? 0
      );
      return;
    }

    if (this.pendingReplayTimer >= 0) {
      this.pendingReplayTimer -= logicDt;
      if (this.pendingReplayTimer <= 0) {
        this.pendingReplayTimer = -1;
        this.triggerGoalReplay({ goalSide: this.pendingReplayGoalSide });
        if (this.replayRecorder?.isPlaying()) return;
      }
    }
    if (this.matchRules && this.aiDirector) {
      this.matchRules.update(logicDt, this.playerShadows);
      if (!this.controlBridge && this.cameraRig && this.ballPhysics && this.stadium) {
        this.cameraRig.updateDynamicTracking(
          {
            ballPosition: this.ballPhysics.position,
            ballVelocity: this.ballPhysics.velocity,
            activePlayerPosition: null,
            activePlayerVelocity: null,
            attackDirection: this.aiDirector.getAttackDir('home'),
            passingOptionPositions: [],
            pitchDims: this.stadium.dims,
          },
          logicDt
        );
      }
      this.touchHUD?.syncVisuals();
      this.scoreboardHUD?.sync();
    } else if (this.controlBridge && this.aiDirector) {
      this.controlBridge.update(logicDt);
      this.touchHUD?.syncVisuals();
      this.aiDirector.update(logicDt, this.playerShadows);
    } else if (this.aiDirector) {
      this.cameraRig?.update(logicDt);
      this.aiDirector.update(logicDt, this.playerShadows);
    } else if (this.gameplayDirector) {
      this.cameraRig?.update(logicDt);
      this.gameplayDirector.update(logicDt, this.playerShadows);
    } else if (this.locomotionDirector) {
      this.cameraRig?.update(logicDt);
      this.locomotionDirector.update(logicDt, this.ballBody || this.ballPhysics ? this.currBallPos : null, this.playerShadows);
    } else {
      this.cameraRig?.update(logicDt);
      // Static showcase subtle breathing when director is inactive
      for (let i = 0; i < this.players.length; i++) {
        const p = this.players[i]!;
        const phase = this.elapsedSeconds * 2.1 + i * 0.9;
        p.bones.Spine1.rotation.x = THREE.MathUtils.degToRad(4 + Math.sin(phase) * 1.4);
        p.bones.Head.rotation.y = THREE.MathUtils.degToRad(Math.sin(phase * 0.55) * 6.0);
      }
    }

    // Phase 10 per-frame VFX, weather, crowd intensity, spatial audio listener, and replay capture
    const ballPos = this.ballPhysics?.position ?? this.currBallPos;
    const ballSpeed = this.ballPhysics ? this.ballPhysics.velocity.length() : 0;

    this.particleSystem?.update(logicDt);
    this.shotTrail?.update(logicDt, ballPos, ballSpeed);
    this.weatherController?.update(logicDt, ballPos.x, ballPos.z);

    if (this.crowdIntensity && this.stadium) {
      this.crowdIntensity.update(logicDt, {
        ballX: ballPos.x,
        ballSpeedMps: ballSpeed,
        halfLength: this.stadium.dims.playLength * 0.5,
        isRain: this.weatherController?.isRainActive() ?? false,
      });
    }

    if (this.audioEngine && this.cameraRig) {
      const camPos = this.cameraRig.camera.position;
      const target = this.cameraRig.getCurrentTarget();
      this.audioEngine.updateListener(
        { x: camPos.x, y: camPos.y, z: camPos.z },
        { x: target.x, y: target.y, z: target.z }
      );
    }

    if (this.replayRecorder && this.ballPhysics) {
      this.replayRecorder.recordFrame(
        this.elapsedSeconds,
        this.ballPhysics.position,
        this.ballPhysics.quaternion,
        this.players
      );
    }
  }

  private renderFrame(alpha: number, frameDt: number): void {
    if (!this.rendererBundle || !this.cameraRig) return;

    if (this.ballMesh && !this.replayRecorder?.isPlaying()) {
      this.ballMesh.position.lerpVectors(this.prevBallPos, this.currBallPos, alpha);
      if (this.ballPhysics) {
        this.ballMesh.quaternion.slerpQuaternions(this.prevBallQuat, this.currBallQuat, alpha);
      } else if (this.ballBody) {
        const q = this.ballBody.rotation();
        this.ballMesh.quaternion.set(q.x, q.y, q.z, q.w);
      }
      if (this.ballContactShadow) {
        const h = Math.max(0, this.ballMesh.position.y - 0.11);
        const s = 1 + h * 0.28;
        this.ballContactShadow.position.set(this.ballMesh.position.x, 0.008, this.ballMesh.position.z);
        this.ballContactShadow.scale.set(s, s, 1);
        const mat = this.ballContactShadow.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0.15, 1 - h * 0.24);
      }
    }

    this.rendererBundle.renderer.info.reset();
    if (this.postFX && this.postFX.enabled) {
      this.postFX.render();
    } else {
      this.rendererBundle.renderer.render(this.scene, this.cameraRig.camera);
    }

    const newScale = this.adaptivePerf.recordFrame(frameDt * 1000, window.devicePixelRatio || 1);
    if (newScale !== null && this.rendererBundle) {
      const { renderer } = this.rendererBundle;
      renderer.setPixelRatio(newScale);
      const nw = this.container.clientWidth || window.innerWidth;
      const nh = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.postFX?.resize(nw, nh, newScale);
    }

    this.perfEmitTimer += frameDt;
    if (this.perfEmitTimer >= 0.25) {
      this.perfEmitTimer = 0;
      const snapshot = this.getPerformanceSnapshot();
      this.bus.emit('perf:sample', snapshot);
    }
  }

  public getPerformanceSnapshot(): PerformanceSnapshot {
    const metrics = this.loop.getMetrics();
    const info = this.rendererBundle?.renderer.info;
    return {
      fps: metrics.fps,
      frameTimeMs: metrics.frameTimeMs,
      p95FrameTimeMs: metrics.p95FrameTimeMs,
      logicStepsLastFrame: metrics.logicStepsLastFrame,
      physicsStepsLastFrame: metrics.physicsStepsLastFrame,
      drawCalls: info?.render.calls ?? 0,
      triangles: info?.render.triangles ?? 0,
      geometries: info?.memory.geometries ?? 0,
      textures: info?.memory.textures ?? 0,
      presetId: this.currentPreset.id,
      dynamicScale: this.adaptivePerf.getState().currentScale,
    };
  }

  public detectRecommendedPreset(): QualityPresetId {
    const caps = probeDeviceCapabilities(this.rendererBundle?.renderer);
    return classifyRecommendedPreset(caps);
  }

  public getAdaptivePerfState(): AdaptivePerfState {
    return this.adaptivePerf.getState();
  }

  public setAdaptiveResolutionEnabled(enabled: boolean): void {
    this.adaptivePerf.setDrsEnabled(enabled);
    if (!enabled && this.rendererBundle) {
      const dpr = Math.min(window.devicePixelRatio || 1, this.currentPreset.maxPixelRatio);
      this.rendererBundle.renderer.setPixelRatio(dpr);
      const nw = this.container.clientWidth || window.innerWidth;
      const nh = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.postFX?.resize(nw, nh, dpr);
    }
  }


  public getAssetManager(): AssetManager | null {
    return this.assetManager;
  }

  public dispose(): void {
    this.loop.stop();
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    this.clearSceneAndPhysics();
    this.assetTracker.disposeAll();
    this.assetManager?.dispose();
    this.premiumMenu?.dispose();
    this.premiumMenu = null;
    this.telemetry?.dispose();
    this.crowdIntensity?.dispose();
    this.crowdIntensity = null;
    this.audioEngine?.dispose();
    this.audioEngine = null;
    this.rendererBundle?.dispose();
    this.bus.clear();
  }
}
