import React from 'react';
import {
  ArrowRight,
  Car,
  Compass,
  Flag,
  Flame,
  HelpCircle,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { EnvironmentId, ScenarioId, VehicleId } from '../sim/types';
import { VEHICLE_SPECS } from '../sim/vehicles/vehicleSpecs';
import { DockTab } from './ControlDock';

interface HeroLandingScreenProps {
  visible: boolean;
  exiting: boolean;
  activeVehicleId: VehicleId;
  onPreviewVehicle: (id: VehicleId) => void;
  onStartFreeDrive: () => void;
  onStartAndOpenTab: (tab: DockTab) => void;
  onQuickLaunch: (preset: {
    scenarioId: ScenarioId;
    environmentId: EnvironmentId;
    speedKmh: number;
    vehicleId?: VehicleId;
    targetVehicleId?: VehicleId;
  }) => void;
  onOpenControls: () => void;
}

const SHOWCASE_VEHICLES: { id: VehicleId; tag: string }[] = [
  { id: 'sports', tag: 'Spor Coupe' },
  { id: 'hypercar', tag: 'Hiper Otomobil' },
  { id: 'muscle', tag: 'V8 Muscle' },
  { id: 'rally', tag: 'WRC Ralli' },
  { id: 'armored', tag: 'Zırhlı 4x4' },
  { id: 'sedan', tag: 'Modern Sedan' },
];

const QUICK_LAUNCH_CARDS: {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  icon: React.ReactNode;
  preset: {
    scenarioId: ScenarioId;
    environmentId: EnvironmentId;
    speedKmh: number;
    vehicleId?: VehicleId;
    targetVehicleId?: VehicleId;
  };
}[] = [
  {
    id: 'quick_free',
    title: 'Serbest Sürüş',
    subtitle: 'Açık test alanında özgürce sür, rampa atla ve drift yap',
    meta: 'Test Alanı · Manuel',
    icon: <Compass className="h-4 w-4 text-amber-400" />,
    preset: {
      scenarioId: 'free_drive',
      environmentId: 'proving',
      speedKmh: 0,
    },
  },
  {
    id: 'quick_offset',
    title: 'Euro NCAP %40 Çarpışma',
    subtitle: 'Asimetrik şasi katlanması ve gerçek zamanlı kiriş bükülmesi',
    meta: '64 km/h · Laboratuvar',
    icon: <ShieldAlert className="h-4 w-4 text-amber-400" />,
    preset: {
      scenarioId: 'offset_frontal',
      environmentId: 'lab',
      speedKmh: 64,
    },
  },
  {
    id: 'quick_derby',
    title: '4 Araçlı Çarpışma Arenası',
    subtitle: 'Dört aracın kavşak merkezinde zincirleme çarpışması',
    meta: '72 km/h · Şehir Merkezi',
    icon: <Flame className="h-4 w-4 text-amber-400" />,
    preset: {
      scenarioId: 'demolition_derby',
      environmentId: 'city',
      speedKmh: 72,
      targetVehicleId: 'suv',
    },
  },
  {
    id: 'quick_ramp',
    title: 'Yüksek Hız Rampa Atlayışı',
    subtitle: 'Rampadan uçuş, sert iniş ve süspansiyon limit testi',
    meta: '96 km/h · Test Alanı',
    icon: <Sparkles className="h-4 w-4 text-amber-400" />,
    preset: {
      scenarioId: 'ramp_landing',
      environmentId: 'proving',
      speedKmh: 96,
    },
  },
];

export const HeroLandingScreen: React.FC<HeroLandingScreenProps> = ({
  visible,
  exiting,
  activeVehicleId,
  onPreviewVehicle,
  onStartFreeDrive,
  onStartAndOpenTab,
  onQuickLaunch,
  onOpenControls,
}) => {
  if (!visible) return null;

  const currentSpec = VEHICLE_SPECS[activeVehicleId];

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col justify-between overflow-y-auto transition-all duration-300 ${
        exiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
    >
      {/* Calibrated directional dark scrim preserving the live rotating 3D vehicle on the right */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(96deg, rgba(11,13,16,0.94) 0%, rgba(11,13,16,0.82) 38%, rgba(11,13,16,0.34) 68%, rgba(11,13,16,0.22) 100%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(11,13,16,0.68) 0%, rgba(11,13,16,0.06) 26%, rgba(11,13,16,0.16) 66%, rgba(11,13,16,0.95) 100%)',
        }}
      />

      {/* Top Navigation Header inside Hero */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-6 sm:px-10 pt-6 anim-hero-1">
        <div className="flex items-center gap-4">
          <div
            className="text-2xl font-bold tracking-[0.16em] text-white whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            IMPACT<span className="text-amber-500">.</span>
          </div>
          <span className="hidden md:inline text-xs text-[#8E98A8] tracking-wide">
            Araç Çarpışma & Yumuşak Gövde Fizik Simülatörü
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onStartAndOpenTab('vehicles')}
            className="impact-btn-press hidden sm:flex items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0D10]/88 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-white/30 hover:text-white whitespace-nowrap"
          >
            <Car className="h-3.5 w-3.5 text-amber-400" />
            Garaj (12)
          </button>
          <button
            type="button"
            onClick={() => onStartAndOpenTab('scenarios')}
            className="impact-btn-press hidden sm:flex items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0D10]/88 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-white/30 hover:text-white whitespace-nowrap"
          >
            <Flag className="h-3.5 w-3.5 text-amber-400" />
            Senaryolar (21)
          </button>
          <button
            type="button"
            onClick={onOpenControls}
            className="impact-btn-press flex items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0D10]/88 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-white/30 hover:text-white whitespace-nowrap"
          >
            <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
            Kontroller
          </button>
        </div>
      </header>

      {/* Center Hero Main Column + Live 3D Showcase Selector */}
      <main className="relative z-10 flex flex-1 flex-col lg:flex-row lg:items-center justify-between gap-8 px-6 sm:px-10 py-6">
        <div className="max-w-xl flex flex-col items-start">
          {/* Quiet unboxed kicker metadata (zero static pill clutter) */}
          <div className="anim-hero-1 text-[11px] font-mono uppercase tracking-[0.16em] text-amber-400/95">
            240 Hz XPBD Fizik · 12 Araç · 21 Test Senaryosu · 6 Harita
          </div>

          <h1
            className="anim-hero-2 mt-3 text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-white leading-[1.05]"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            Gerçekçi Çarpışma Fiziğini Keşfet.
          </h1>

          <p className="anim-hero-3 mt-4 text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-lg">
            Çok aşamalı şasi katlanması, kiriş bükülmesi, kopan parçalar, mekanik arızalar ve
            ağır çekim tekrarlarla her darbeyi gerçek zamanlı deneyimle.
          </p>

          {/* Primary & Secondary Action Buttons */}
          <div className="anim-hero-4 mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartFreeDrive}
              className="impact-btn-press group flex items-center gap-2.5 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-black shadow-lg hover:bg-amber-400 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-black" />
              <span>Simülasyonu Başlat</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => onStartAndOpenTab('scenarios')}
              className="impact-btn-press flex items-center gap-2 rounded-lg border border-white/16 bg-[#14181F]/92 px-5 py-3 text-sm font-semibold text-white hover:border-amber-500/60 hover:bg-[#1A202A] whitespace-nowrap"
            >
              <Flag className="h-4 w-4 text-amber-400" />
              <span>Çarpışma Testi Seç</span>
            </button>
          </div>

          {/* Live Vehicle Showcase Switcher directly synced to the 3D scene behind */}
          <div className="anim-hero-4 mt-7 w-full">
            <div className="flex items-center justify-between text-[11px] text-[#94A3B8] mb-2">
              <span className="font-medium text-[#E2E8F0]">Canlı 3D Vitrin Aracı</span>
              <span className="font-mono tabular-nums text-[#CBD5E1]">
                {currentSpec.name} · {currentSpec.mass} kg · {currentSpec.maxTorqueNm} Nm · {currentSpec.drivetrain}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SHOWCASE_VEHICLES.map((item) => {
                const isSelected = activeVehicleId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onPreviewVehicle(item.id)}
                    className={`impact-btn-press rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      isSelected
                        ? 'border-amber-500/80 bg-amber-500/18 text-amber-200 font-semibold'
                        : 'border-white/12 bg-[#0B0D10]/85 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {item.tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Side: Subtle live showcase telemetry plaque anchored low-right so the 3D car stays completely clear */}
        <div className="hidden lg:flex flex-col items-end justify-end self-end anim-hero-4">
          <div className="rounded-lg border border-white/12 bg-[#0B0D10]/86 px-4 py-3 text-right max-w-xs">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-amber-400">
              {currentSpec.category} · {currentSpec.year}
            </div>
            <div
              className="mt-0.5 text-lg font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {currentSpec.name}
            </div>
            <div className="mt-1 text-xs font-mono tabular-nums text-[#94A3B8]">
              {currentSpec.mass} kg · {currentSpec.maxTorqueNm} Nm · {currentSpec.redlineRpm} RPM
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Quick-Launch Featured Modes Strip */}
      <section className="relative z-10 px-6 sm:px-10 pb-6 pt-2 anim-hero-5">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#CBD5E1]">
            Hızlı Başlangıç Modları
          </span>
          <span className="hidden sm:inline text-[11px] text-[#8E98A8]">
            Tek tıkla doğrudan aksiyona veya test laboratuvarına geç
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {QUICK_LAUNCH_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onQuickLaunch(card.preset)}
              className="impact-card-hover impact-btn-press group flex flex-col items-start justify-between rounded-lg border border-white/12 bg-[#0E1218]/92 p-3.5 text-left hover:border-amber-500/60 hover:bg-[#141A23]"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {card.icon}
                  <span className="text-sm font-semibold text-white group-hover:text-amber-200 transition-colors">
                    {card.title}
                  </span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[#64748B] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-amber-400" />
              </div>
              <p className="mt-1.5 text-xs text-[#94A3B8] leading-snug">{card.subtitle}</p>
              <div className="mt-2.5 text-[10px] font-mono text-[#CBD5E1]/80">{card.meta}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
