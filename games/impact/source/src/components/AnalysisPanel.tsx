import React from 'react';
import { TelemetrySnapshot } from '../sim/types';

interface AnalysisPanelProps {
  telemetry: TelemetrySnapshot | null;
  showNodes: boolean;
  showPhysicsDebug: boolean;
  onToggleNodes: () => void;
  onTogglePhysicsDebug: () => void;
  onExportTelemetry: (format: 'json' | 'csv') => void;
}

function healthColor(pct: number): string {
  if (pct >= 75) return 'text-emerald-400';
  if (pct >= 42) return 'text-amber-400';
  return 'text-red-400';
}

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({
  telemetry,
  showNodes,
  showPhysicsDebug,
  onToggleNodes,
  onTogglePhysicsDebug,
  onExportTelemetry,
}) => {
  if (!telemetry) {
    return (
      <div className="py-4 text-xs text-[#8E98A8]">
        Initializing physics telemetry recorder...
      </div>
    );
  }

  const a = telemetry.analysis;
  const p = telemetry.physicsProfile;
  const maxG = Math.max(12, ...a.gForceHistory);
  const gPoints = a.gForceHistory
    .map((val, i) => {
      const x = (i / Math.max(1, a.gForceHistory.length - 1)) * 220;
      const y = 44 - (Math.min(val, maxG) / maxG) * 38;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
      {/* Column 1: Measured Simulation Telemetry */}
      <div className="lg:col-span-4 flex flex-col gap-2">
        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
          <span className="font-semibold text-[#F1F5F9]">Ölçülen Kinematik & Darbe</span>
          <span className="text-[11px] font-mono tabular-nums text-[#8E98A8]">
            {a.vehicleMassKg} kg · CoG {a.vehicleCogHeightM.toFixed(2)}m
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono tabular-nums text-[11px]">
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Darbe Öncesi</span>
            <span>{a.preImpactSpeedKmh.toFixed(1)} km/h</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Darbe Sonrası</span>
            <span>{a.postImpactSpeedKmh.toFixed(1)} km/h</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Vektör Δv</span>
            <span className="text-amber-400">{a.deltaVKmh.toFixed(1)} km/h</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Çarpışma ΔKE</span>
            <span>{a.collisionEnergyKj.toFixed(1)} kJ</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Doğ. Mom |p|</span>
            <span>{(a.linearMomentumKgms / 1000).toFixed(2)} kN·s</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Açısal |L|</span>
            <span>{a.angularMomentumNms} N·m·s</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Temas İtkisi</span>
            <span>{(a.totalImpulseNs / 1000).toFixed(2)} kN·s</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Ölçülen COR</span>
            <span>{a.effectiveRestitution.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Zirve 10ms G</span>
            <span className={a.peakGForce > 20 ? 'text-red-400 font-semibold' : 'text-amber-400'}>
              {a.peakGForce.toFixed(1)} G
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Ötel / Dön KE</span>
            <span>
              {a.translationalEnergyKj.toFixed(1)} / {a.rotationalEnergyKj.toFixed(1)} kJ
            </span>
          </div>
        </div>

        {/* Live 10ms Accelerometer Trace Graph */}
        <div className="mt-0.5 rounded border border-white/10 bg-[#11151C] p-2">
          <div className="flex items-center justify-between text-[11px] text-[#8E98A8] mb-1">
            <span>10ms İvmeölçer ({a.currentAccelG.toFixed(1)} G)</span>
            <span className="font-mono tabular-nums">
              {a.impactZoneLabel} ({a.impactDirectionDeg}°)
            </span>
          </div>
          <svg viewBox="0 0 220 48" className="h-11 w-full">
            <line x1="0" y1="44" x2="220" y2="44" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
            <line x1="0" y1="24" x2="220" y2="24" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
            <polyline fill="none" stroke="#f59e0b" strokeWidth="1.75" points={gPoints} />
          </svg>
        </div>
      </div>

      {/* Column 2: Structural Mechanics, Alignment & Physics Solver Profiler */}
      <div className="lg:col-span-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1.5 border-b border-white/10 pb-1.5">
          <span className="font-semibold text-[#F1F5F9] truncate">Yapı & Çözücü</span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleNodes}
              className={`impact-btn-press rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                showNodes
                  ? 'bg-amber-500 text-black font-semibold'
                  : 'border border-white/15 bg-white/5 text-[#F1F5F9] hover:bg-white/12'
              }`}
            >
              {showNodes ? 'X-Ray Gizle' : 'Kiriş X-Ray'}
            </button>
            <button
              type="button"
              onClick={onTogglePhysicsDebug}
              className={`impact-btn-press rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                showPhysicsDebug
                  ? 'bg-cyan-400 text-black font-semibold'
                  : 'border border-white/15 bg-white/5 text-[#F1F5F9] hover:bg-white/12'
              }`}
            >
              {showPhysicsDebug ? 'Kutuları Gizle' : '3D Çarpışma'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono tabular-nums text-[11px]">
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Max Intrusion</span>
            <span>{a.estimatedDeformationDepthMm} mm</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Plastic Stage</span>
            <span
              className={
                a.peakDeformationStage === 'Tearing'
                  ? 'text-red-400 font-semibold'
                  : a.peakDeformationStage === 'Buckling'
                  ? 'text-orange-400 font-medium'
                  : a.peakDeformationStage === 'Yield'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }
            >
              {a.peakDeformationStage}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">JBeam Aşama</span>
            <span className={a.brokenBeamsCount > 0 ? 'text-red-400' : a.stage2BucklingBeamsCount > 0 ? 'text-orange-400' : 'text-[#E2E8F0]'}>
              Y{a.stage1YieldBeamsCount}·B{a.stage2BucklingBeamsCount}·N{a.stage3NeckingBeamsCount}·X{a.brokenBeamsCount}
              {a.engagedSupportStopsCount > 0 ? `·S${a.engagedSupportStopsCount}` : ''}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Bükülme / Yırtık</span>
            <span className={a.tornNodesCount > 0 ? 'text-red-400' : a.buckledCrossmembersCount > 0 ? 'text-orange-400' : 'text-[#E2E8F0]'}>
              {a.buckledCrossmembersCount}H ({a.maxCrossmemberBuckleDeg.toFixed(0)}°) · {a.tornNodesCount}N
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Kaynak / Burulma</span>
            <span className={a.spotWeldIntegrityPct < 75 ? 'text-red-400' : a.spotWeldIntegrityPct < 92 ? 'text-amber-400' : 'text-[#E2E8F0]'}>
              {a.poppedSpotWeldsCount > 0
                ? `%${a.spotWeldIntegrityPct} (-${a.poppedSpotWeldsCount}W)`
                : `%${a.spotWeldIntegrityPct} · ${a.chassisTwistDeg.toFixed(1)}°`}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Direksiyon Sapma</span>
            <span>{a.steeringMisalignmentDeg.toFixed(1)}°</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Coolant</span>
            <span className={a.coolantTempC >= 110 || a.coolantLevelPct < 45 ? 'text-red-400' : healthColor(a.radiatorHealthPct)}>
              {a.coolantLevelPct}% · {a.coolantTempC}°C
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Engine Oil</span>
            <span className={a.oilPanDamaged || a.oilLevelPct < 45 ? 'text-red-400' : healthColor(a.engineHealthPct)}>
              {a.oilLevelPct}% · {a.oilTempC}°C
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Brake Rotors</span>
            <span className={a.brakeFadePct > 15 ? 'text-red-400' : a.maxBrakeTempC > 260 ? 'text-amber-400' : 'text-[#E2E8F0]'}>
              {a.maxBrakeTempC}°C{a.brakeFadePct > 0 ? ` (-${a.brakeFadePct}%)` : ''}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E98A8] font-sans">Drivetrain</span>
            <span
              className={
                a.engineSeized || a.driveshaftBroken
                  ? 'text-red-400'
                  : a.fuelTankDamaged || a.oilPanDamaged
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }
            >
              {a.engineSeized
                ? 'Seized'
                : a.driveshaftBroken
                ? 'Shaft Snap'
                : a.fuelTankDamaged
                ? `Fuel ${a.fuelLevelPct}%`
                : 'Intact'}
            </span>
          </div>
        </div>

        {/* Wheel Alignment, Brake Rotor Temp & Mechanical State Table */}
        <div className="rounded border border-white/10 bg-[#11151C] px-2.5 py-1 font-mono text-[10px] tabular-nums">
          <div className="grid grid-cols-6 text-[#8E98A8] pb-0.5 border-b border-white/5">
            <span>Wheel</span>
            <span>Load</span>
            <span>PSI</span>
            <span>Camber</span>
            <span>Brake</span>
            <span>State</span>
          </div>
          {telemetry.wheels.map((w) => {
            const fault = w.detached
              ? { label: 'Lost', cls: 'text-red-400' }
              : w.suspensionBroken
              ? { label: 'Strut!', cls: 'text-red-400' }
              : w.tieRodBroken
              ? { label: 'TieRod!', cls: 'text-red-400' }
              : w.halfshaftBroken
              ? { label: 'Axle!', cls: 'text-amber-400' }
              : w.punctured
              ? { label: 'Flat', cls: 'text-amber-400' }
              : { label: 'OK', cls: 'text-emerald-400' };
            return (
              <div key={w.id} className="grid grid-cols-6 py-0.5 text-[#E2E8F0]">
                <span>{w.id}</span>
                <span>{(w.loadN / 1000).toFixed(1)}kN</span>
                <span>{Math.round(w.tirePressurePsi)}</span>
                <span>{w.camberDeg.toFixed(1)}°</span>
                <span className={w.brakeTempC > 380 ? 'text-red-400' : w.brakeTempC > 220 ? 'text-amber-400' : ''}>
                  {w.brakeTempC}°
                </span>
                <span className={fault.cls}>{fault.label}</span>
              </div>
            );
          })}
        </div>

        {/* Real Measured Physics Solver Profiler & BreakGroups */}
        <div className="rounded border border-white/10 bg-[#11151C] px-2.5 py-1 font-mono text-[10px] tabular-nums text-[#94A3B8] flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <span>
            {p.substepHz}Hz ({p.physicsStepMs.toFixed(2)}ms: R {p.rapierStepMs.toFixed(2)} / X {p.xpbdStepMs.toFixed(2)})
          </span>
          <span>
            {a.brokenBreakGroups.length > 0
              ? `BreakGroups (${a.brokenBreakGroups.length}): ${a.brokenBreakGroups.slice(0, 3).join(', ')}${a.brokenBreakGroups.length > 3 ? '…' : ''}`
              : `RB ${p.rigidBodyCount} (${p.ccdBodyCount} CCD) · C ${p.colliderCount}`}
          </span>
        </div>
      </div>

      {/* Column 3: Estimated Component Integrity & Telemetry Export */}
      <div className="lg:col-span-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
          <span className="font-semibold text-[#F1F5F9] truncate">Estimated Component Integrity</span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onExportTelemetry('json')}
              className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-[#E2E8F0] hover:bg-white/12"
            >
              JSON
            </button>
            <button
              type="button"
              onClick={() => onExportTelemetry('csv')}
              className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-[#E2E8F0] hover:bg-white/12"
            >
              CSV
            </button>
          </div>
        </div>

        <div className="impact-scroll grid grid-cols-2 gap-x-3 gap-y-1 max-h-[164px] overflow-y-auto pr-1 font-mono text-[11px] tabular-nums">
          {telemetry.components.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between border-b border-white/5 py-0.5"
            >
              <span className="font-sans text-[#CBD5E1] truncate pr-2">{c.label}</span>
              <span className={`shrink-0 ${c.detached || c.shattered ? 'text-red-400' : healthColor(c.integrity)}`}>
                {c.detached
                  ? 'Detached'
                  : c.shattered
                  ? 'Shattered'
                  : c.deployed
                  ? 'Deployed'
                  : c.punctured
                  ? 'Punctured'
                  : c.jammed
                  ? `${c.integrity}% Jam`
                  : `${c.integrity}%`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

