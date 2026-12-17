import React, { useEffect, useState } from 'react';
import {
  Activity,
  Car,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Film,
  Flag,
  Gauge,
  Globe,
  Pause,
  Play,
  Sliders,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DrivingAssists,
  EnvironmentId,
  FixedLabCameraAngle,
  GraphicsPreset,
  GraphicsSettings,
  GravityPresetId,
  LiveTimeScale,
  ReplaySpeed,
  ScenarioCategory,
  ScenarioConfig,
  TelemetrySnapshot,
  VehicleId,
  WeatherId,
} from '../sim/types';
import {
  ENVIRONMENT_LIST,
  GRAVITY_PRESETS,
  LIVE_TIME_SCALES,
  SCENARIO_DEFINITIONS,
  VEHICLE_LIST,
  VEHICLE_SPECS,
  WEATHER_LIST,
} from '../sim/vehicles/vehicleSpecs';
import { AnalysisPanel } from './AnalysisPanel';

export type DockTab = 'vehicles' | 'scenarios' | 'environment' | 'analysis' | 'replay' | 'settings';

const ENV_LABELS_TR: Record<EnvironmentId, string> = {
  lab: 'Çarpışma Laboratuvarı',
  highway: 'Otoyol Ağı',
  proving: 'Açık Test Alanı',
  city: 'Modern Şehir',
  mountain: 'Alp Dağ Yolu',
  offroad: 'Arazi & Çakıl Parkuru',
};

const WEATHER_LABELS_TR: Record<WeatherId, string> = {
  clear: 'Açık Hava',
  overcast: 'Bulutlu',
  rain: 'Yağmurlu',
  heavy_rain: 'Sağanak',
  fog: 'Yoğun Sis',
  sunrise: 'Gün Doğumu',
  sunset: 'Gün Batımı',
  night: 'Gece Sürüşü',
};

const PRESET_LABELS_TR: Record<GraphicsPreset, string> = {
  low: 'Düşük',
  medium: 'Orta',
  high: 'Yüksek',
  ultra: 'Ultra',
  cinematic: 'Sinematik',
};

interface ControlDockProps {
  collapsed: boolean;
  activeTab: DockTab | null;
  onActiveTabChange: (tab: DockTab | null) => void;
  onToggleCollapsed: () => void;
  config: ScenarioConfig;
  assists: DrivingAssists;
  graphics: GraphicsSettings;
  telemetry: TelemetrySnapshot | null;
  muted: boolean;
  useMph: boolean;
  cameraFov: number;
  fixedLabAngle: FixedLabCameraAngle;
  liveTimeScale: LiveTimeScale;
  gravityPreset: GravityPresetId;
  onSelectVehicle: (id: VehicleId) => void;
  onSelectPaint: (hex: string, metalness: number, roughness: number) => void;
  onLaunchScenario: (cfg: ScenarioConfig) => void;
  onSelectEnvironment: (envId: EnvironmentId) => void;
  onSelectWeather: (weatherId: WeatherId) => void;
  onChangeLiveTimeScale: (scale: LiveTimeScale) => void;
  onChangeGravityPreset: (preset: GravityPresetId) => void;
  onUpdateAssists: (next: Partial<DrivingAssists>) => void;
  onUpdateGraphics: (next: Partial<GraphicsSettings>) => void;
  onChangeCameraFov: (fovDeg: number) => void;
  onChangeFixedLabAngle: (angle: FixedLabCameraAngle) => void;
  onExportTelemetry: (format: 'json' | 'csv') => void;
  onToggleMute: () => void;
  onToggleUnits: () => void;
  onToggleHeadlights: () => void;
  onToggleHazards: () => void;
  onReplayStart: () => void;
  onReplayStop: () => void;
  onReplayTogglePause: () => void;
  onReplaySpeed: (spd: ReplaySpeed) => void;
  onReplayScrub: (frame: number) => void;
  onReplayStep: (delta: number) => void;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  collapsed,
  activeTab,
  onActiveTabChange,
  onToggleCollapsed,
  config,
  assists,
  graphics,
  telemetry,
  muted,
  useMph,
  cameraFov,
  fixedLabAngle,
  liveTimeScale,
  gravityPreset,
  onSelectVehicle,
  onSelectPaint,
  onLaunchScenario,
  onSelectEnvironment,
  onSelectWeather,
  onChangeLiveTimeScale,
  onChangeGravityPreset,
  onUpdateAssists,
  onUpdateGraphics,
  onChangeCameraFov,
  onChangeFixedLabAngle,
  onExportTelemetry,
  onToggleMute,
  onToggleUnits,
  onToggleHeadlights,
  onToggleHazards,
  onReplayStart,
  onReplayStop,
  onReplayTogglePause,
  onReplaySpeed,
  onReplayScrub,
  onReplayStep,
}) => {
  const [draftScenario, setDraftScenario] = useState<ScenarioConfig>(config);
  const [scenarioFilter, setScenarioFilter] = useState<'all' | ScenarioCategory>('all');
  const [activePaintHex, setActivePaintHex] = useState(
    VEHICLE_SPECS[config.vehicleId].defaultColor
  );

  useEffect(() => {
    setActivePaintHex(VEHICLE_SPECS[config.vehicleId].defaultColor);
  }, [config.vehicleId]);

  const currentSpec = VEHICLE_SPECS[config.vehicleId];
  const activeScenarioDef = SCENARIO_DEFINITIONS.find((s) => s.id === draftScenario.scenarioId);
  const filteredScenarios =
    scenarioFilter === 'all'
      ? SCENARIO_DEFINITIONS
      : SCENARIO_DEFINITIONS.filter((s) => s.category === scenarioFilter);
  const replay = telemetry?.replay;

  const handleTabClick = (tab: DockTab) => {
    if (collapsed) onToggleCollapsed();
    const nextTab = activeTab === tab ? null : tab;
    onActiveTabChange(nextTab);
    if (tab === 'scenarios') {
      setDraftScenario((prev) => ({
        ...prev,
        vehicleId: config.vehicleId,
        environmentId: config.environmentId,
        weatherId: config.weatherId,
        overlapPct: prev.overlapPct ?? config.overlapPct,
        impactSide: prev.impactSide ?? config.impactSide,
        poleDiameterMm: prev.poleDiameterMm ?? config.poleDiameterMm,
        poleOffsetPct: prev.poleOffsetPct ?? config.poleOffsetPct,
      }));
    }
  };

  const tabs: { id: DockTab; label: string; icon: React.ReactNode }[] = [
    { id: 'vehicles', label: 'Garaj', icon: <Car className="h-3.5 w-3.5" /> },
    { id: 'scenarios', label: 'Senaryolar', icon: <Flag className="h-3.5 w-3.5" /> },
    { id: 'environment', label: 'Dünya & Fizik', icon: <CloudSun className="h-3.5 w-3.5" /> },
    { id: 'analysis', label: 'Analiz', icon: <Activity className="h-3.5 w-3.5" /> },
    { id: 'replay', label: 'Tekrar', icon: <Film className="h-3.5 w-3.5" /> },
    { id: 'settings', label: 'Ayarlar', icon: <Sliders className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-1/2 z-30 w-[min(1020px,96vw)] -translate-x-1/2 flex flex-col items-center transition-transform duration-200"
      style={{
        transform: collapsed ? 'translate(-50%, calc(100% - 26px))' : 'translate(-50%, 0)',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Expandable Precision Tray directly above Bottom Dock */}
      {!collapsed && activeTab && (
        <div className="anim-tray-reveal pointer-events-auto mb-2 w-full rounded-xl border border-white/14 bg-[#0B0D10]/95 px-4 py-3.5 text-[#F1F5F9] shadow-2xl">
          <div key={activeTab} className="anim-tab-fade">
            {/* 1. GARAGE / VEHICLES GALLERY & PAINT SWATCHES */}
            {activeTab === 'vehicles' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div>
                    <span
                      className="text-sm font-bold tracking-wide text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {currentSpec.name}
                    </span>
                    <span className="mx-2 text-[#5a6475]">·</span>
                    <span className="text-xs text-[#94A3B8]">
                      {currentSpec.category} · {currentSpec.mass} kg · {currentSpec.drivetrain} ·{' '}
                      {currentSpec.maxTorqueNm} Nm · {currentSpec.redlineRpm} RPM
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#8E98A8]">Boya</span>
                    {currentSpec.paintPalette.map((sw) => (
                      <button
                        key={sw.name}
                        type="button"
                        title={sw.name}
                        onClick={() => {
                          setActivePaintHex(sw.hex);
                          onSelectPaint(sw.hex, sw.metalness, sw.roughness);
                        }}
                        className={`h-5 w-5 rounded-sm border transition-transform duration-150 ${
                          activePaintHex === sw.hex
                            ? 'scale-115 border-amber-400 ring-1 ring-amber-400'
                            : 'border-white/25 hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="impact-scroll grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[214px] overflow-y-auto pr-1">
                  {VEHICLE_LIST.map((v) => {
                    const selected = v.id === config.vehicleId;
                    const powerPct = Math.min(100, Math.round((v.maxTorqueNm / 1200) * 100));
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setActivePaintHex(v.defaultColor);
                          onSelectVehicle(v.id);
                        }}
                        className={`impact-card-hover impact-btn-press flex flex-col items-start rounded-lg border px-3 py-2 text-left ${
                          selected
                            ? 'border-amber-500/80 bg-amber-500/14 text-white'
                            : 'border-white/10 bg-[#131720] text-[#CBD5E1] hover:border-white/25 hover:text-white'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{v.name}</span>
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/30"
                            style={{ backgroundColor: v.defaultColor }}
                          />
                        </div>
                        <span className="text-[10px] text-[#8E98A8] mt-0.5 truncate w-full">
                          {v.category} · {v.drivetrain} · {v.mass} kg
                        </span>
                        <div className="mt-1.5 flex w-full items-center gap-2">
                          <div className="h-1 flex-1 overflow-hidden rounded-sm bg-white/10">
                            <div
                              className="h-full bg-amber-400/85"
                              style={{ width: `${Math.max(18, powerPct)}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] tabular-nums text-[#94A3B8]">
                            {v.maxTorqueNm} Nm
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2. CRASH SCENARIO CONFIGURATOR (21 PROTOCOLS + FILTER TABS) */}
            {activeTab === 'scenarios' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F1F5F9]">
                      Test & Aksiyon Senaryosu Seç ({filteredScenarios.length})
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          ['all', 'Tümü'],
                          ['crash', 'Çarpışma'],
                          ['action', 'Aksiyon'],
                          ['handling', 'Sürüş'],
                        ] as const
                      ).map(([cat, label]) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setScenarioFilter(cat)}
                          className={`impact-btn-press rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                            scenarioFilter === cat
                              ? 'bg-amber-500 text-black font-semibold'
                              : 'border border-white/12 bg-[#14181F] text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="impact-scroll grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[192px] overflow-y-auto pr-1">
                    {filteredScenarios.map((sc) => {
                      const active = draftScenario.scenarioId === sc.id;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() =>
                            setDraftScenario((prev) => ({
                              ...prev,
                              scenarioId: sc.id,
                              environmentId: sc.recommendedEnv,
                              initialSpeedKmh: sc.defaultSpeedKmh,
                              impactAngleDeg: sc.defaultAngleDeg,
                              overlapPct: sc.defaultOverlapPct ?? prev.overlapPct,
                              poleDiameterMm: sc.defaultPoleDiameterMm ?? prev.poleDiameterMm,
                              poleOffsetPct: sc.configurablePoleOffset ? prev.poleOffsetPct : 0,
                              weatherId: sc.defaultWeather ?? prev.weatherId,
                            }))
                          }
                          onDoubleClick={() => {
                            const next: ScenarioConfig = {
                              ...draftScenario,
                              scenarioId: sc.id,
                              environmentId: sc.recommendedEnv,
                              initialSpeedKmh: sc.defaultSpeedKmh,
                              impactAngleDeg: sc.defaultAngleDeg,
                              overlapPct: sc.defaultOverlapPct ?? draftScenario.overlapPct,
                              poleDiameterMm:
                                sc.defaultPoleDiameterMm ?? draftScenario.poleDiameterMm,
                              poleOffsetPct: sc.configurablePoleOffset
                                ? draftScenario.poleOffsetPct
                                : 0,
                              weatherId: sc.defaultWeather ?? draftScenario.weatherId,
                            };
                            setDraftScenario(next);
                            onLaunchScenario(next);
                          }}
                          className={`impact-btn-press rounded-md border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'border-amber-500/80 bg-amber-500/16 text-white'
                              : 'border-white/10 bg-[#131720] text-[#CBD5E1] hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <div className="text-[11px] font-semibold truncate">{sc.name}</div>
                          <div className="text-[10px] text-[#8E98A8] font-mono tabular-nums mt-0.5 truncate">
                            {sc.defaultSpeedKmh > 0 ? `${sc.defaultSpeedKmh} km/h` : 'Manuel'} ·{' '}
                            {ENV_LABELS_TR[sc.recommendedEnv]}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between gap-2.5 border-t lg:border-t-0 lg:border-l border-white/10 pt-3 lg:pt-0 lg:pl-4 text-xs">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                    <label className="flex flex-col gap-1">
                      <span className="flex justify-between text-[11px] text-[#8E98A8] whitespace-nowrap">
                        <span>Başlangıç Hızı</span>
                        <span className="font-mono text-white tabular-nums">
                          {draftScenario.initialSpeedKmh} km/h
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={160}
                        step={2}
                        value={draftScenario.initialSpeedKmh}
                        onChange={(e) =>
                          setDraftScenario((p) => ({
                            ...p,
                            initialSpeedKmh: Number(e.target.value),
                          }))
                        }
                        className="impact-slider w-full"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="flex justify-between text-[11px] text-[#8E98A8] whitespace-nowrap">
                        <span>
                          {draftScenario.scenarioId === 'oblique_side_pole'
                            ? 'Kızak Açısı'
                            : 'Çarpışma Açısı'}
                        </span>
                        <span className="font-mono text-white tabular-nums">
                          {draftScenario.impactAngleDeg}°
                        </span>
                      </span>
                      <input
                        type="range"
                        min={activeScenarioDef?.angleRange?.[0] ?? -45}
                        max={activeScenarioDef?.angleRange?.[1] ?? 45}
                        step={5}
                        value={draftScenario.impactAngleDeg}
                        onChange={(e) =>
                          setDraftScenario((p) => ({
                            ...p,
                            impactAngleDeg: Number(e.target.value),
                          }))
                        }
                        className="impact-slider w-full"
                      />
                    </label>

                    {activeScenarioDef?.configurableOverlap && (
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between text-[11px] text-[#8E98A8] whitespace-nowrap">
                          <span>Bariyer Örtüşme</span>
                          <span className="font-mono text-white tabular-nums">
                            %{draftScenario.overlapPct}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={15}
                          max={50}
                          step={5}
                          value={draftScenario.overlapPct}
                          onChange={(e) =>
                            setDraftScenario((p) => ({ ...p, overlapPct: Number(e.target.value) }))
                          }
                          className="impact-slider w-full"
                        />
                      </label>
                    )}

                    {activeScenarioDef?.configurablePole && (
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between text-[11px] text-[#8E98A8] whitespace-nowrap">
                          <span>Direk Çapı</span>
                          <span className="font-mono text-white tabular-nums">
                            {draftScenario.poleDiameterMm} mm
                          </span>
                        </span>
                        <input
                          type="range"
                          min={200}
                          max={450}
                          step={2}
                          value={draftScenario.poleDiameterMm}
                          onChange={(e) =>
                            setDraftScenario((p) => ({
                              ...p,
                              poleDiameterMm: Number(e.target.value),
                            }))
                          }
                          className="impact-slider w-full"
                        />
                      </label>
                    )}

                    {activeScenarioDef?.configurablePoleOffset && (
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between text-[11px] text-[#8E98A8] whitespace-nowrap">
                          <span>Vuruş Ofseti</span>
                          <span className="font-mono text-white tabular-nums">
                            {draftScenario.poleOffsetPct === 0
                              ? 'Merkez'
                              : draftScenario.poleOffsetPct > 0
                              ? `Sol +${draftScenario.poleOffsetPct}%`
                              : `Sağ ${draftScenario.poleOffsetPct}%`}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={-70}
                          max={70}
                          step={5}
                          value={draftScenario.poleOffsetPct}
                          onChange={(e) =>
                            setDraftScenario((p) => ({
                              ...p,
                              poleOffsetPct: Number(e.target.value),
                            }))
                          }
                          className="impact-slider w-full"
                        />
                      </label>
                    )}

                    {activeScenarioDef?.configurableSide && (
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] text-[#8E98A8] whitespace-nowrap">
                          Darbe Tarafı
                        </span>
                        <div className="grid grid-cols-2 gap-1">
                          {(['driver', 'passenger'] as const).map((side) => {
                            const selected = draftScenario.impactSide === side;
                            return (
                              <button
                                key={side}
                                type="button"
                                onClick={() => setDraftScenario((p) => ({ ...p, impactSide: side }))}
                                className={`impact-btn-press rounded border py-1 text-[11px] font-medium whitespace-nowrap ${
                                  selected
                                    ? 'border-amber-500/80 bg-amber-500/20 text-white'
                                    : 'border-white/12 bg-[#14181F] text-[#94A3B8] hover:border-white/25 hover:text-white'
                                }`}
                              >
                                {side === 'driver' ? 'Sürücü (Sol)' : 'Yolcu (Sağ)'}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <label className="flex flex-col gap-1">
                      <span className="flex justify-between text-[11px] text-[#8E98A8] whitespace-nowrap">
                        <span>Ek Ağırlık (Balast)</span>
                        <span className="font-mono text-white tabular-nums">
                          +{draftScenario.massBallastKg} kg
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1500}
                        step={50}
                        value={draftScenario.massBallastKg}
                        onChange={(e) =>
                          setDraftScenario((p) => ({
                            ...p,
                            massBallastKg: Number(e.target.value),
                          }))
                        }
                        className="impact-slider w-full"
                      />
                    </label>

                    {activeScenarioDef?.hasTargetVehicle && (
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-[#8E98A8] whitespace-nowrap">
                          Hedef Araç
                        </span>
                        <select
                          value={draftScenario.targetVehicleId}
                          onChange={(e) =>
                            setDraftScenario((p) => ({
                              ...p,
                              targetVehicleId: e.target.value as VehicleId,
                            }))
                          }
                          className="rounded border border-white/15 bg-[#14181F] px-2 py-1 text-[11px] text-white outline-none focus:border-amber-500"
                        >
                          {VEHICLE_LIST.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.name} ({v.category})
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/8">
                    <span
                      className="text-[11px] text-[#94A3B8] line-clamp-2"
                      title={activeScenarioDef?.shortDesc}
                    >
                      {activeScenarioDef?.shortDesc}
                    </span>
                    <button
                      type="button"
                      onClick={() => onLaunchScenario(draftScenario)}
                      className="impact-btn-press shrink-0 flex items-center gap-1.5 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-black hover:bg-amber-400 whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5 fill-black" />
                      Testi Başlat
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 3. ENVIRONMENTS, WEATHER, GRAVITY & LIVE SLOW-MOTION */}
            {activeTab === 'environment' && (
              <div className="flex flex-col gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#F1F5F9] mb-1.5">
                    Harita & Test Alanı
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {ENVIRONMENT_LIST.map((env) => {
                      const active = config.environmentId === env.id;
                      return (
                        <button
                          key={env.id}
                          type="button"
                          onClick={() => onSelectEnvironment(env.id)}
                          className={`impact-card-hover impact-btn-press rounded-lg border px-2.5 py-2 text-left ${
                            active
                              ? 'border-amber-500/80 bg-amber-500/16 text-white'
                              : 'border-white/10 bg-[#131720] text-[#CBD5E1] hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-semibold truncate">
                            {ENV_LABELS_TR[env.id]}
                          </div>
                          <div className="text-[10px] text-[#8E98A8] font-mono mt-0.5">
                            Tutunma μ {env.surfaceFriction.toFixed(2)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#8E98A8] mr-1">
                      Hava & Saat
                    </span>
                    {WEATHER_LIST.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onSelectWeather(w.id)}
                        className={`impact-btn-press rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                          config.weatherId === w.id
                            ? 'bg-amber-500 text-black font-semibold'
                            : 'border border-white/12 bg-[#14181F] text-[#CBD5E1] hover:border-white/30'
                        }`}
                      >
                        {WEATHER_LABELS_TR[w.id]}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleHeadlights}
                      className="impact-btn-press rounded border border-white/15 bg-[#14181F] px-2.5 py-1 text-[11px] text-[#E2E8F0] hover:border-white/30 whitespace-nowrap"
                    >
                      Farlar (L)
                    </button>
                    <button
                      type="button"
                      onClick={onToggleHazards}
                      className="impact-btn-press rounded border border-white/15 bg-[#14181F] px-2.5 py-1 text-[11px] text-[#E2E8F0] hover:border-white/30 whitespace-nowrap"
                    >
                      Dörtlüler
                    </button>
                  </div>
                </div>

                {/* Live Slow-Motion (Bullet Time) + Gravity Modifiers */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[#8E98A8] mr-1">
                      <Gauge className="h-3.5 w-3.5 text-amber-400" />
                      Canlı Zaman Hızı (T)
                    </span>
                    {LIVE_TIME_SCALES.map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => onChangeLiveTimeScale(sc)}
                        className={`impact-btn-press rounded px-2.5 py-1 text-[11px] font-mono tabular-nums ${
                          liveTimeScale === sc
                            ? 'bg-amber-500 text-black font-semibold'
                            : 'border border-white/12 bg-[#14181F] text-[#CBD5E1] hover:border-white/30'
                        }`}
                      >
                        {Math.round(sc * 100)}%
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[#8E98A8] mr-1">
                      <Globe className="h-3.5 w-3.5 text-amber-400" />
                      Yerçekimi
                    </span>
                    {GRAVITY_PRESETS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onChangeGravityPreset(g.id)}
                        className={`impact-btn-press rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                          gravityPreset === g.id
                            ? 'bg-amber-500 text-black font-semibold'
                            : 'border border-white/12 bg-[#14181F] text-[#CBD5E1] hover:border-white/30'
                        }`}
                      >
                        {g.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4. ENGINEERING CRASH-TEST ANALYSIS */}
            {activeTab === 'analysis' && (
              <AnalysisPanel
                telemetry={telemetry}
                showNodes={graphics.showNodes}
                showPhysicsDebug={graphics.showPhysicsDebug}
                onToggleNodes={() =>
                  onUpdateGraphics({
                    showNodes: !graphics.showNodes,
                    showStressHeatmap: !graphics.showNodes,
                  })
                }
                onTogglePhysicsDebug={() =>
                  onUpdateGraphics({
                    showPhysicsDebug: !graphics.showPhysicsDebug,
                  })
                }
                onExportTelemetry={onExportTelemetry}
              />
            )}

            {/* 5. SYNCHRONIZED SLOW-MOTION REPLAY TIMELINE */}
            {activeTab === 'replay' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!replay?.isReplaying ? (
                      <button
                        type="button"
                        onClick={onReplayStart}
                        disabled={(replay?.totalFrames ?? 0) < 2}
                        className="impact-btn-press flex items-center gap-1.5 rounded bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5 fill-black" /> Tekrarı Başlat
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={onReplayTogglePause}
                          className="impact-btn-press flex items-center gap-1 rounded border border-white/15 bg-[#14181F] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                        >
                          {replay.isPaused ? (
                            <Play className="h-3.5 w-3.5" />
                          ) : (
                            <Pause className="h-3.5 w-3.5" />
                          )}
                          {replay.isPaused ? 'Oynat' : 'Duraklat'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onReplayStep(-1)}
                          title="Önceki Kare"
                          className="impact-btn-press rounded border border-white/15 bg-[#14181F] p-1.5 text-white hover:bg-white/10"
                        >
                          <StepBack className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReplayStep(1)}
                          title="Sonraki Kare"
                          className="impact-btn-press rounded border border-white/15 bg-[#14181F] p-1.5 text-white hover:bg-white/10"
                        >
                          <StepForward className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={onReplayStop}
                          className="impact-btn-press rounded border border-amber-500/45 bg-amber-500/12 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/22 whitespace-nowrap"
                        >
                          Canlı Simülasyona Dön
                        </button>
                      </>
                    )}
                  </div>

                  {/* Slow-Motion Speed Multipliers (100% down to 1%) */}
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[11px] text-[#8E98A8] mr-1">Oynatma Hızı</span>
                    {([1, 0.5, 0.25, 0.1, 0.05, 0.01] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onReplaySpeed(spd)}
                        className={`impact-btn-press rounded px-2 py-1 text-[11px] font-mono tabular-nums ${
                          replay?.playbackSpeed === spd
                            ? 'bg-amber-500 text-black font-semibold'
                            : 'border border-white/12 bg-[#14181F] text-[#CBD5E1] hover:border-white/30'
                        }`}
                      >
                        {Math.round(spd * 100)}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Timeline Scrubber */}
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] tabular-nums text-[#8E98A8] w-16">
                    Kare {replay?.currentFrame ?? 0}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, (replay?.totalFrames ?? 1) - 1)}
                    value={replay?.currentFrame ?? 0}
                    onChange={(e) => onReplayScrub(Number(e.target.value))}
                    className="impact-slider flex-1"
                  />
                  <span className="font-mono text-[11px] tabular-nums text-[#8E98A8] w-16 text-right">
                    {replay?.durationSec ?? 0} sn
                  </span>
                </div>
              </div>
            )}

            {/* 6. GRAPHICS PRESETS, PHYSICS COMPLEXITY & DRIVING ASSISTS */}
            {activeTab === 'settings' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                {/* Graphics Presets */}
                <div className="flex flex-col gap-2">
                  <div className="font-semibold text-[#F1F5F9]">Grafik Kalitesi</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['low', 'medium', 'high', 'ultra', 'cinematic'] as GraphicsPreset[]).map(
                      (p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onUpdateGraphics({ preset: p })}
                          className={`impact-btn-press rounded px-2.5 py-1 text-[11px] ${
                            graphics.preset === p
                              ? 'bg-amber-500 text-black font-semibold'
                              : 'border border-white/12 bg-[#14181F] text-[#CBD5E1] hover:border-white/30'
                          }`}
                        >
                          {PRESET_LABELS_TR[p]}
                        </button>
                      )
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#CBD5E1]">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={graphics.shadows}
                        onChange={(e) => onUpdateGraphics({ shadows: e.target.checked })}
                      />
                      Gölgeler
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={graphics.bloom}
                        onChange={(e) => onUpdateGraphics({ bloom: e.target.checked })}
                      />
                      Işık Parlaması
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={graphics.dof}
                        onChange={(e) => onUpdateGraphics({ dof: e.target.checked })}
                      />
                      Alan Derinliği
                    </label>
                  </div>
                </div>

                {/* Driving Dynamics & Assists */}
                <div className="flex flex-col gap-2">
                  <div className="font-semibold text-[#F1F5F9]">Sürüş Destekleri & Fizik</div>
                  <div className="flex flex-wrap gap-2">
                    {(['abs', 'tcs', 'esc'] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onUpdateAssists({ [key]: !assists[key] })}
                        className={`impact-btn-press rounded px-2.5 py-1 text-[11px] font-mono uppercase ${
                          assists[key]
                            ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                            : 'border border-white/12 bg-[#14181F] text-[#8E98A8]'
                        }`}
                      >
                        {key} {assists[key] ? 'Açık' : 'Kapalı'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAssists({
                          transmission: assists.transmission === 'auto' ? 'manual' : 'auto',
                        })
                      }
                      className="impact-btn-press rounded border border-white/15 bg-[#14181F] px-2.5 py-1 text-[11px] text-[#E2E8F0] hover:border-white/30"
                    >
                      Vites: {assists.transmission === 'auto' ? 'Otomatik' : 'Manuel (Q/E)'}
                    </button>
                  </div>
                  <label className="flex flex-col gap-1 pt-1">
                    <span className="flex justify-between text-[11px] text-[#8E98A8]">
                      <span>Fizik Alt Adımı (Sabit)</span>
                      <span className="font-mono text-white tabular-nums">
                        {graphics.physicsSubsteps}x ({graphics.physicsSubsteps * 60} Hz)
                      </span>
                    </span>
                    <input
                      type="range"
                      min={2}
                      max={8}
                      step={1}
                      value={graphics.physicsSubsteps}
                      onChange={(e) =>
                        onUpdateGraphics({ physicsSubsteps: Number(e.target.value) })
                      }
                      className="impact-slider w-full"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] text-[#CBD5E1] cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={graphics.showPhysicsDebug}
                      onChange={(e) => onUpdateGraphics({ showPhysicsDebug: e.target.checked })}
                    />
                    3D Çarpışma Kutuları & Temas Vektörleri
                  </label>
                </div>

                {/* Camera, Controls, Units & Audio */}
                <div className="flex flex-col gap-2">
                  <div className="font-semibold text-[#F1F5F9]">Kamera, Birim & Ses</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleUnits}
                      className="impact-btn-press rounded border border-white/15 bg-[#14181F] px-2.5 py-1 text-[11px] text-white hover:border-white/30"
                    >
                      Birim: {useMph ? 'MPH' : 'KM/H'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className="impact-btn-press flex items-center gap-1.5 rounded border border-white/15 bg-[#14181F] px-2.5 py-1 text-[11px] text-white hover:border-white/30"
                    >
                      {muted ? (
                        <VolumeX className="h-3.5 w-3.5 text-red-400" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      {muted ? 'Ses Kapalı' : '3D Ses Açık'}
                    </button>
                  </div>
                  <label className="flex flex-col gap-1">
                    <span className="flex justify-between text-[11px] text-[#8E98A8]">
                      <span>Kamera Görüş Açısı (FOV)</span>
                      <span className="font-mono text-white tabular-nums">{cameraFov}°</span>
                    </span>
                    <input
                      type="range"
                      min={35}
                      max={85}
                      step={1}
                      value={cameraFov}
                      onChange={(e) => onChangeCameraFov(Number(e.target.value))}
                      className="impact-slider w-full"
                    />
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-[#8E98A8] mr-1">Lab Kamerası</span>
                    {(
                      [
                        ['side_profile', 'Yan'],
                        ['overhead_gantry', 'Üst'],
                        ['front_three_quarter', '3/4'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeFixedLabAngle(id)}
                        className={`impact-btn-press rounded px-2 py-0.5 text-[10px] ${
                          fixedLabAngle === id
                            ? 'bg-amber-500 text-black font-semibold'
                            : 'border border-white/12 bg-[#14181F] text-[#CBD5E1] hover:border-white/30'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="pointer-events-auto flex items-center gap-1 rounded-t-md border border-b-0 border-white/12 bg-[#0B0D10]/94 px-3.5 py-0.5 text-[10px] font-medium text-[#8E98A8] hover:text-white transition-colors"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3 w-3" /> Menüyü Göster
          </>
        ) : (
          <>
            <ChevronDown className="h-3 w-3" /> Menüyü Gizle
          </>
        )}
      </button>

      {/* Main Horizontal Control Dock */}
      <div className="pointer-events-auto flex items-center justify-between gap-1.5 rounded-xl border border-white/14 bg-[#0B0D10]/94 px-2 py-1.5 shadow-2xl overflow-x-auto max-w-full">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => {
            const isOpen = activeTab === tab.id && !collapsed;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab.id)}
                className={`impact-btn-press flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  isOpen
                    ? 'bg-amber-500 text-black font-bold'
                    : 'text-[#CBD5E1] hover:bg-white/8 hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-2 border-l border-white/10 pl-3 pr-2 text-[11px] text-[#8E98A8] whitespace-nowrap shrink-0">
          <span className="font-medium text-[#E2E8F0]">{currentSpec.name}</span>
          <span aria-hidden="true">·</span>
          <span>{ENV_LABELS_TR[config.environmentId]}</span>
        </div>
      </div>
    </div>
  );
};
