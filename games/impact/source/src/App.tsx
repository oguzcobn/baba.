import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Gauge,
  HelpCircle,
  Home,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { SimulationEngine } from './sim/simulationEngine';
import {
  CameraMode,
  ControlInput,
  DrivingAssists,
  EnvironmentId,
  FixedLabCameraAngle,
  GraphicsSettings,
  GravityPresetId,
  LiveTimeScale,
  ReplaySpeed,
  ScenarioConfig,
  ScenarioId,
  TelemetrySnapshot,
  VehicleId,
  WeatherId,
} from './sim/types';
import { DrivingTelemetryHud } from './components/DrivingTelemetryHud';
import { ControlDock, DockTab } from './components/ControlDock';
import { HeroLandingScreen } from './components/HeroLandingScreen';
import { ControlsGuideModal } from './components/ControlsGuideModal';

const CAMERA_MODES: { id: CameraMode; label: string }[] = [
  { id: 'chase', label: 'Takip 360°' },
  { id: 'free', label: 'Serbest' },
  { id: 'interior', label: 'Kokpit' },
  { id: 'wheel', label: 'Tekerlek' },
  { id: 'cinematic', label: 'Sinematik' },
  { id: 'drone', label: 'Drone' },
  { id: 'fixed_test', label: 'Lab Kam' },
];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SimulationEngine | null>(null);

  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [showHero, setShowHero] = useState(true);
  const [heroExiting, setHeroExiting] = useState(false);
  const [showControlsGuide, setShowControlsGuide] = useState(false);
  const [activeDockTab, setActiveDockTab] = useState<DockTab | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('cinematic');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [useMph, setUseMph] = useState(false);
  const [cameraFov, setCameraFov] = useState(52);
  const [fixedLabAngle, setFixedLabAngle] = useState<FixedLabCameraAngle>('side_profile');
  const [liveTimeScale, setLiveTimeScale] = useState<LiveTimeScale>(1);
  const [gravityPreset, setGravityPreset] = useState<GravityPresetId>('earth');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [config, setConfig] = useState<ScenarioConfig>({
    scenarioId: 'frontal',
    vehicleId: 'sports',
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
  });

  const [assists, setAssists] = useState<DrivingAssists>({
    abs: true,
    tcs: true,
    esc: true,
    transmission: 'auto',
  });

  const [graphics, setGraphics] = useState<GraphicsSettings>({
    preset: 'high',
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    dof: false,
    motionBlur: false,
    pixelRatio: 1.5,
    particleScale: 1.0,
    physicsSubsteps: 4,
    showNodes: false,
    showStressHeatmap: false,
    showPhysicsDebug: false,
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let cancelled = false;
    const mobile = window.matchMedia('(pointer: coarse)').matches;
    const cores = navigator.hardwareConcurrency || 4;
    const memory = (navigator as Navigator & {deviceMemory?: number}).deviceMemory ?? 4;
    const engine = new SimulationEngine(mount, mobile ? (cores <= 4 || memory <= 4 ? 'low' : 'medium') : 'high');
    let impactSeen = false;
    let slowSamples = 0;
    let lastAdjustment = performance.now();
    let lastSample = 0;
    let autoQuality = mobile;
    const disableAutoQuality = () => { autoQuality = false; };
    window.addEventListener('impact-manual-graphics', disableAutoQuality);
    engineRef.current = engine;
    setGraphics({ ...engine.graphics });

    engine.setTelemetryListener((snap) => {
      if (cancelled) return;
      setTelemetry(snap);
      if (mobile && snap.analysis.hasImpactOccurred && !impactSeen && !document.hidden && navigator.vibrate) {
        navigator.vibrate(Math.round(Math.max(25, Math.min(180, snap.analysis.peakGForce * 4))));
      }
      impactSeen = snap.analysis.hasImpactOccurred;
      const now = performance.now();
      if (autoQuality && !document.hidden && now-lastSample >= 1000) {
        lastSample = now;
        slowSamples = snap.fps > 0 && snap.fps < 27 ? slowSamples+1 : 0;
        if (slowSamples >= 5 && now-lastAdjustment > 12000 && engine.graphics.preset !== 'low') {
          engine.setGraphicsSettings({preset:'low'});
          setGraphics({...engine.graphics});
          lastAdjustment = now;
          slowSamples = 0;
        }
      }
    });

    engine
      .init()
      .then(() => {
        if (!cancelled) {
          // Showcase the flagship sports coupe with smooth cinematic orbit behind the Hero screen
          engine.selectVehicle('sports');
          engine.setCameraMode('cinematic');
          setCameraMode('cinematic');
          setConfig({ ...engine.config });
          setReady(true);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setInitError(
            err instanceof Error ? err.message : 'WebGL / Fizik motoru başlatılamadı.'
          );
        }
      });

    const onGlobalKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'F1') {
        e.preventDefault();
        setShowControlsGuide((prev) => !prev);
      } else if (e.code === 'Escape') {
        setShowControlsGuide(false);
        setActiveDockTab(null);
      } else if (e.code === 'KeyH') {
        setCinemaMode((prev) => !prev);
      } else if (e.code === 'KeyT') {
        const eng = engineRef.current;
        if (eng) {
          const nextScale: LiveTimeScale = eng.liveTimeScale < 1 ? 1 : 0.25;
          eng.setLiveTimeScale(nextScale);
          setLiveTimeScale(nextScale);
          showToast(
            nextScale < 1 ? 'Canlı Ağır Çekim: %25' : 'Canlı Zaman Hızı: %100'
          );
        }
      } else if (e.code === 'KeyC') {
        setTimeout(() => {
          if (engineRef.current) setCameraMode(engineRef.current.cameraRig.mode);
        }, 10);
      }
    };
    window.addEventListener('keydown', onGlobalKey);

    return () => {
      cancelled = true;
      window.removeEventListener('impact-manual-graphics', disableAutoQuality);
      window.removeEventListener('keydown', onGlobalKey);
      engine.setTelemetryListener(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const dismissHeroWithTransition = (afterExit?: () => void) => {
    setHeroExiting(true);
    window.setTimeout(() => {
      setShowHero(false);
      setHeroExiting(false);
      afterExit?.();
    }, 260);
  };

  const handleReturnToHero = () => {
    const engine = engineRef.current;
    if (engine) {
      engine.setLiveTimeScale(1);
      setLiveTimeScale(1);
      engine.setCameraMode('cinematic');
      setCameraMode('cinematic');
    }
    setActiveDockTab(null);
    setCinemaMode(false);
    setShowHero(true);
  };

  const handleStartFreeDrive = () => {
    dismissHeroWithTransition(() => {
      const engine = engineRef.current;
      if (engine) {
        engine.setCameraMode('chase');
        setCameraMode('chase');
      }
    });
  };

  const handleStartAndOpenTab = (tab: DockTab) => {
    dismissHeroWithTransition(() => {
      const engine = engineRef.current;
      if (engine) {
        engine.setCameraMode('chase');
        setCameraMode('chase');
      }
      setDockCollapsed(false);
      setActiveDockTab(tab);
    });
  };

  const handleHeroQuickLaunch = (preset: {
    scenarioId: ScenarioId;
    environmentId: EnvironmentId;
    speedKmh: number;
    vehicleId?: VehicleId;
    targetVehicleId?: VehicleId;
  }) => {
    dismissHeroWithTransition(() => {
      const engine = engineRef.current;
      if (!engine) return;
      const nextCfg: ScenarioConfig = {
        ...engine.config,
        scenarioId: preset.scenarioId,
        environmentId: preset.environmentId,
        initialSpeedKmh: preset.speedKmh,
        vehicleId: preset.vehicleId ?? engine.config.vehicleId,
        targetVehicleId: preset.targetVehicleId ?? engine.config.targetVehicleId,
        impactAngleDeg: 0,
        overlapPct: preset.scenarioId === 'offset_frontal' ? 40 : engine.config.overlapPct,
      };
      engine.spawnScenario(nextCfg);
      engine.setCameraMode('chase');
      setCameraMode('chase');
      setConfig({ ...engine.config });
      setActiveDockTab(null);
    });
  };

  const handleCameraChange = (mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setCameraMode(mode);
  };

  const handleSelectVehicle = (id: VehicleId) => {
    engineRef.current?.selectVehicle(id);
    if (engineRef.current) setConfig({ ...engineRef.current.config });
  };

  const handleSelectPaint = (hex: string, metalness: number, roughness: number) => {
    engineRef.current?.setPaintSwatch(hex, metalness, roughness);
  };

  const handleLaunchScenario = (nextCfg: ScenarioConfig) => {
    engineRef.current?.spawnScenario(nextCfg);
    if (engineRef.current) setConfig({ ...engineRef.current.config });
    setActiveDockTab(null);
    showToast('Senaryo başlatıldı');
  };

  const handleSelectEnvironment = (envId: EnvironmentId) => {
    engineRef.current?.loadEnvironment(envId);
    engineRef.current?.repairPrimaryVehicle();
    if (engineRef.current) setConfig({ ...engineRef.current.config });
  };

  const handleSelectWeather = (weatherId: WeatherId) => {
    engineRef.current?.setWeather(weatherId);
    if (engineRef.current) setConfig({ ...engineRef.current.config });
  };

  const handleChangeLiveTimeScale = (scale: LiveTimeScale) => {
    setLiveTimeScale(scale);
    engineRef.current?.setLiveTimeScale(scale);
  };

  const handleToggleQuickSlowMo = () => {
    const next: LiveTimeScale = liveTimeScale < 1 ? 1 : 0.25;
    handleChangeLiveTimeScale(next);
    showToast(next < 1 ? 'Canlı Ağır Çekim: %25' : 'Normal Hız: %100');
  };

  const handleChangeGravityPreset = (preset: GravityPresetId) => {
    setGravityPreset(preset);
    engineRef.current?.setGravityPreset(preset);
  };

  const handleUpdateAssists = (next: Partial<DrivingAssists>) => {
    engineRef.current?.setDrivingAssists(next);
    setAssists((prev) => ({ ...prev, ...next }));
  };

  const handleUpdateGraphics = (next: Partial<GraphicsSettings>) => {
    window.dispatchEvent(new Event('impact-manual-graphics'));
    engineRef.current?.setGraphicsSettings(next);
    if (engineRef.current) setGraphics({ ...engineRef.current.graphics });
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.audio.setMuted(next);
  };

  const handleScreenshot = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const dataUrl = engine.pipeline.captureScreenshot();
    const link = document.createElement('a');
    link.download = `impact-crash-${config.vehicleId}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
    showToast('Ekran görüntüsü indirildi');
  };

  const handleTouchInput = useCallback((partial: Partial<ControlInput>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleChangeCameraFov = (fovDeg: number) => {
    setCameraFov(fovDeg);
    engineRef.current?.setCameraFov(fovDeg);
  };

  const handleChangeFixedLabAngle = (angle: FixedLabCameraAngle) => {
    setFixedLabAngle(angle);
    engineRef.current?.setFixedLabAngle(angle);
  };

  const handleExportTelemetry = (format: 'json' | 'csv') => {
    const engine = engineRef.current;
    if (!engine) return;
    const content = engine.exportTelemetry(format);
    const mime = format === 'json' ? 'application/json' : 'text/csv;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `impact-telemetry-${config.vehicleId}-${config.scenarioId}-${Date.now()}.${format}`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Telemetri (${format.toUpperCase()}) dışa aktarıldı`);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0B0D10]">
      {/* Dedicated Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Polished Loading / Error Curtain */}
      {!ready && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0D10] px-6 text-center">
          <div
            className="text-4xl font-bold tracking-[0.16em] text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            IMPACT<span className="text-amber-500">.</span>
          </div>
          <p className="mt-2.5 text-xs text-[#94A3B8] max-w-md">
            {initError
              ? initError
              : 'Rapier3D fizik motoru, XPBD yumuşak gövde ağı ve 3D test laboratuvarı hazırlanıyor...'}
          </p>
          {!initError && (
            <div className="mt-5 h-1 w-48 overflow-hidden rounded-full bg-white/10">
              <div className="anim-loader-bar h-full w-1/2 rounded-full bg-amber-500" />
            </div>
          )}
        </div>
      )}

      {/* Animated Hero Opening Screen over live 3D rotating vehicle */}
      {ready && (
        <HeroLandingScreen
          visible={showHero}
          exiting={heroExiting}
          activeVehicleId={config.vehicleId}
          onPreviewVehicle={handleSelectVehicle}
          onStartFreeDrive={handleStartFreeDrive}
          onStartAndOpenTab={handleStartAndOpenTab}
          onQuickLaunch={handleHeroQuickLaunch}
          onOpenControls={() => setShowControlsGuide(true)}
        />
      )}

      {/* Interactive Controls & Keyboard Shortcuts Guide Modal */}
      <ControlsGuideModal
        open={showControlsGuide}
        onClose={() => setShowControlsGuide(false)}
      />

      {/* Cinema Mode Restore Controls (only visible when HUD is hidden during live sim) */}
      {ready && !showHero && cinemaMode && (
        <div className="anim-hud-top fixed top-4 right-5 z-40 flex items-center gap-2">
          <button
            type="button"
            onClick={handleScreenshot}
            className="impact-btn-press flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0B0D10]/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#14181F]"
          >
            <Camera className="h-3.5 w-3.5" /> PNG Kaydet
          </button>
          <button
            type="button"
            onClick={() => setCinemaMode(false)}
            className="impact-btn-press flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0B0D10]/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#14181F]"
          >
            <Eye className="h-3.5 w-3.5" /> Arayüzü Göster (H)
          </button>
        </div>
      )}

      {/* Action Confirmation Toast */}
      {toastMsg && (
        <div className="anim-hud-top fixed top-16 right-5 z-50 rounded-lg border border-amber-500/45 bg-[#0B0D10]/95 px-3.5 py-2 text-xs font-medium text-amber-300 shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Full Automotive Engineering HUD Overlay (Active Simulation) */}
      {ready && !showHero && !cinemaMode && (
        <>
          {/* Clean 3-Zone Top Bar */}
          <header className="anim-hud-top pointer-events-none fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-3 px-5 py-3.5">
            {/* Zone 1: Brand Wordmark + Return to Hero */}
            <div className="pointer-events-auto flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleReturnToHero}
                title="Ana Menüye Dön"
                className="impact-btn-press text-lg font-bold tracking-[0.14em] text-white hover:text-amber-200 whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                IMPACT<span className="text-amber-500">.</span>
              </button>
              <button
                type="button"
                onClick={handleReturnToHero}
                title="Ana Menü / Açılış Ekranı"
                className="impact-btn-press flex items-center gap-1 rounded-md border border-white/12 bg-[#0B0D10]/90 px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:border-white/30 hover:text-white whitespace-nowrap"
              >
                <Home className="h-3 w-3 text-amber-400" />
                <span className="hidden sm:inline">Ana Menü</span>
              </button>
            </div>

            {/* Zone 2: Camera Rig Switcher */}
            <nav className="pointer-events-auto hidden lg:flex items-center gap-1 rounded-lg border border-white/12 bg-[#0B0D10]/90 p-1">
              {CAMERA_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleCameraChange(m.id)}
                  className={`impact-btn-press rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    cameraMode === m.id
                      ? 'bg-amber-500 text-black font-bold'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </nav>

            {/* Zone 3: Quick Actions */}
            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleQuickSlowMo}
                title="Canlı Ağır Çekim (T)"
                className={`impact-btn-press flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                  liveTimeScale < 1
                    ? 'border-amber-500/80 bg-amber-500/20 text-amber-200 font-semibold'
                    : 'border-white/12 bg-[#0B0D10]/90 text-[#E2E8F0] hover:border-white/30 hover:text-white'
                }`}
              >
                <Gauge className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">
                  {liveTimeScale < 1 ? `%${Math.round(liveTimeScale * 100)}` : 'Ağır Çekim'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.repairPrimaryVehicle();
                  showToast('Araç tamir edildi');
                }}
                title="Aracı Tamir Et (R)"
                className="impact-btn-press flex items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0D10]/90 px-2.5 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-white/30 hover:text-white whitespace-nowrap"
              >
                <Wrench className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">Tamir</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.resetCurrentScenario()}
                title="Senaryoyu Sıfırla"
                className="impact-btn-press flex items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0D10]/90 px-2.5 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-white/30 hover:text-white whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Sıfırla</span>
              </button>
              <button
                type="button"
                onClick={() => setShowControlsGuide(true)}
                title="Kontroller & Kısayollar (F1)"
                className="impact-btn-press rounded-md border border-white/12 bg-[#0B0D10]/90 p-1.5 text-[#CBD5E1] hover:border-white/30 hover:text-white"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleScreenshot}
                title="Ekran Görüntüsü Al"
                className="impact-btn-press rounded-md border border-white/12 bg-[#0B0D10]/90 p-1.5 text-[#CBD5E1] hover:border-white/30 hover:text-white"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCinemaMode(true)}
                title="Sinema Modu / Arayüzü Gizle (H)"
                className="impact-btn-press rounded-md border border-white/12 bg-[#0B0D10]/90 p-1.5 text-[#CBD5E1] hover:border-white/30 hover:text-white"
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
            </div>
          </header>

          {/* Driving Telemetry & Structural Damage HUD */}
          <DrivingTelemetryHud
            telemetry={telemetry}
            useMph={useMph}
            transmission={assists.transmission}
            liveTimeScale={liveTimeScale}
            gravityPreset={gravityPreset}
            onTouchInput={handleTouchInput}
            onShiftUp={() => engineRef.current?.shiftUp()}
            onShiftDown={() => engineRef.current?.shiftDown()}
          />

          {/* Collapsible Bottom Engineering Dock */}
          <ControlDock
            collapsed={dockCollapsed}
            activeTab={activeDockTab}
            onActiveTabChange={setActiveDockTab}
            onToggleCollapsed={() => setDockCollapsed((c) => !c)}
            config={config}
            assists={assists}
            graphics={graphics}
            telemetry={telemetry}
            muted={muted}
            useMph={useMph}
            cameraFov={cameraFov}
            fixedLabAngle={fixedLabAngle}
            liveTimeScale={liveTimeScale}
            gravityPreset={gravityPreset}
            onSelectVehicle={handleSelectVehicle}
            onSelectPaint={handleSelectPaint}
            onLaunchScenario={handleLaunchScenario}
            onSelectEnvironment={handleSelectEnvironment}
            onSelectWeather={handleSelectWeather}
            onChangeLiveTimeScale={handleChangeLiveTimeScale}
            onChangeGravityPreset={handleChangeGravityPreset}
            onUpdateAssists={handleUpdateAssists}
            onUpdateGraphics={handleUpdateGraphics}
            onChangeCameraFov={handleChangeCameraFov}
            onChangeFixedLabAngle={handleChangeFixedLabAngle}
            onExportTelemetry={handleExportTelemetry}
            onToggleMute={handleToggleMute}
            onToggleUnits={() => setUseMph((u) => !u)}
            onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
            onToggleHazards={() => engineRef.current?.toggleHazards()}
            onReplayStart={() => engineRef.current?.replay.startReplay()}
            onReplayStop={() => engineRef.current?.stopReplay()}
            onReplayTogglePause={() => {
              const r = engineRef.current?.replay;
              if (r) r.setPaused(!r.isPaused);
            }}
            onReplaySpeed={(spd: ReplaySpeed) => engineRef.current?.replay.setPlaybackSpeed(spd)}
            onReplayScrub={(frame) => engineRef.current?.replay.scrubToFrame(frame)}
            onReplayStep={(delta) => engineRef.current?.replay.stepFrame(delta)}
          />
        </>
      )}
    </div>
  );
}
