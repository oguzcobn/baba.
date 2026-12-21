import React from 'react';
import { ControlInput, GravityPresetId, LiveTimeScale, TelemetrySnapshot } from '../sim/types';

interface DrivingTelemetryHudProps {
  telemetry: TelemetrySnapshot | null;
  useMph: boolean;
  transmission: 'auto' | 'manual';
  liveTimeScale: LiveTimeScale;
  gravityPreset: GravityPresetId;
  onTouchInput: (partial: Partial<ControlInput>) => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
}

function integrityStroke(pct: number): string {
  if (pct >= 75) return '#34d399';
  if (pct >= 42) return '#f59e0b';
  return '#dc2626';
}

const GRAVITY_SHORT: Record<GravityPresetId, string> = {
  earth: '',
  mars: 'Mars 0.38G',
  moon: 'Ay 0.16G',
  heavy: 'Ağır 1.6G',
};

export const DrivingTelemetryHud: React.FC<DrivingTelemetryHudProps> = ({
  telemetry,
  useMph,
  transmission,
  liveTimeScale,
  gravityPreset,
  onTouchInput,
  onShiftUp,
  onShiftDown,
}) => {
  const [steering,setSteering]=React.useState(0);
  const [pedals,setPedals]=React.useState({brake:0,throttle:0});
  const [tilt,setTilt]=React.useState(false);
  const [tiltStatus,setTiltStatus]=React.useState('');
  const [sensitivity,setSensitivity]=React.useState(1);
  const neutral=React.useRef<number|null>(null);
  const filtered=React.useRef(0);
  const enableTilt=async()=>{
    if(tilt){setTilt(false);setTiltStatus('');return;}
    try{
      const api=window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>};
      if(!api){setTiltStatus('Sensör desteklenmiyor');return;}
      if(api.requestPermission && await api.requestPermission()!=='granted'){setTiltStatus('Sensör izni verilmedi');return;}
      neutral.current=null;filtered.current=0;setTilt(true);setTiltStatus('Telefonu düz tutun');
    }catch{setTiltStatus('Sensör erişimi başarısız');}
  };
  React.useEffect(()=>{
    if(!tilt)return;
    let last=performance.now();
    const reset=()=>{neutral.current=null;filtered.current=0;setSteering(0);onTouchInput({steer:0});};
    const update=(e:DeviceOrientationEvent)=>{
      if(document.hidden||e.gamma===null||e.beta===null)return;
      const angle=screen.orientation?.angle ?? Number((window as Window & {orientation?:number}).orientation ?? 0);
      const raw=angle===90?e.beta:angle===270||angle===-90?-e.beta:angle===180?-e.gamma:e.gamma;
      if(neutral.current===null){neutral.current=raw;setTiltStatus('Eğim aktif');}
      const delta=((raw-neutral.current+540)%360)-180;
      const target=Math.abs(delta)<3?0:Math.max(-1,Math.min(1,-delta*sensitivity/32));
      filtered.current+=(target-filtered.current)*0.24;
      last=performance.now();setSteering(filtered.current);onTouchInput({steer:filtered.current});
    };
    const timer=window.setInterval(()=>{if(last&&performance.now()-last>1200){reset();last=0;setTiltStatus('Sensör verisi yok');setTilt(false);}},250);
    window.addEventListener('deviceorientation',update);
    window.addEventListener('orientationchange',reset);
    window.addEventListener('blur',reset);
    document.addEventListener('visibilitychange',reset);
    return()=>{window.clearInterval(timer);window.removeEventListener('deviceorientation',update);window.removeEventListener('orientationchange',reset);window.removeEventListener('blur',reset);document.removeEventListener('visibilitychange',reset);reset();};
  },[tilt,sensitivity,onTouchInput]);
  const wheelPointer=React.useRef<number|null>(null);
  const wheelOrigin=React.useRef(0);
  const pedalPointers=React.useRef<Partial<Record<'brake'|'throttle',number>>>({});
  const releaseWheel=(e:React.PointerEvent<HTMLDivElement>)=>{if(wheelPointer.current!==e.pointerId)return;wheelPointer.current=null;setSteering(0);onTouchInput({steer:0});};
  const pedal=(e:React.PointerEvent<HTMLButtonElement>,field:'brake'|'throttle')=>{const r=e.currentTarget.getBoundingClientRect();const value=Math.max(0.15,Math.min(1,(r.bottom-e.clientY)/r.height));setPedals(p=>({...p,[field]:value}));onTouchInput({[field]:value});};
  const releasePedal=(field:'brake'|'throttle',id:number)=>{if(pedalPointers.current[field]!==id)return;delete pedalPointers.current[field];setPedals(p=>({...p,[field]:0}));onTouchInput({[field]:0});};
  React.useEffect(() => {
    const reset = () => { wheelPointer.current=null;pedalPointers.current={};setSteering(0);setPedals({brake:0,throttle:0});onTouchInput({ steer: 0, throttle: 0, brake: 0, handbrake: false }); };
    const visibility = () => { if (document.hidden) reset(); };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', visibility);
    return () => { window.removeEventListener('blur', reset); document.removeEventListener('visibilitychange', visibility); onTouchInput({steer:0,throttle:0,brake:0,handbrake:false}); };
  }, [onTouchInput]);
  if (!telemetry) return null;

  const speedVal = useMph ? telemetry.speedKmh * 0.621371 : telemetry.speedKmh;
  const speedUnit = useMph ? 'MPH' : 'KM/H';
  const rpmPct = Math.min(100, Math.max(0, (telemetry.rpm / Math.max(telemetry.redlineRpm, 1000)) * 100));
  const gearLabel = telemetry.gear === -1 ? 'R' : telemetry.gear === 0 ? 'N' : String(telemetry.gear);

  const compMap = new Map(telemetry.components.map((c) => [c.id, c]));
  const wheelMap = new Map(telemetry.wheels.map((w) => [w.id, w]));
  const cFront = compMap.get('frontBumper')?.integrity ?? 100;
  const cRear = compMap.get('rearBumper')?.integrity ?? 100;
  const cHood = compMap.get('hood')?.integrity ?? 100;
  const cTrunk = compMap.get('trunk')?.integrity ?? 100;
  const cRad = compMap.get('radiator')?.integrity ?? 100;
  const cEngine = compMap.get('engine')?.integrity ?? 100;
  const cDoorL = compMap.get('doorFL')?.integrity ?? 100;
  const cDoorR = compMap.get('doorFR')?.integrity ?? 100;
  const cWs = compMap.get('windshield')?.integrity ?? 100;
  const cWFL = compMap.get('wheelFL')?.integrity ?? 100;
  const cWFR = compMap.get('wheelFR')?.integrity ?? 100;
  const cWRL = compMap.get('wheelRL')?.integrity ?? 100;
  const cWRR = compMap.get('wheelRR')?.integrity ?? 100;
  const a = telemetry.analysis;

  const wheelColor = (id: 'FL' | 'FR' | 'RL' | 'RR', integrity: number): string => {
    const w = wheelMap.get(id);
    if (!w) return integrityStroke(integrity);
    if (w.detached) return '#ef4444';
    if (w.suspensionBroken || w.tieRodBroken || w.halfshaftBroken) return '#dc2626';
    if (w.punctured) return '#f59e0b';
    return integrityStroke(integrity);
  };

  const recentAlerts = telemetry.damageAlerts.slice(-4).reverse();

  const mechanicalStatusLine = a.engineSeized
    ? { text: 'Motor Kilitlendi', cls: 'text-red-400 font-semibold' }
    : a.driveshaftBroken
    ? { text: 'Şaft Koptu', cls: 'text-red-400 font-semibold' }
    : a.oilPanDamaged
    ? { text: `Yağ Kaçağı · %${a.oilLevelPct}`, cls: 'text-amber-400 font-medium' }
    : a.coolantTempC >= 112
    ? { text: `Hararet ${a.coolantTempC}°C`, cls: 'text-red-400 font-medium' }
    : a.brakeFadePct >= 12
    ? { text: `Fren Şişmesi %${a.brakeFadePct}`, cls: 'text-amber-400 font-medium' }
    : a.engineStalled
    ? { text: 'Motor Stop Etti', cls: 'text-amber-400' }
    : a.airbagsDeployed
    ? { text: 'Hava Yastığı Açıldı', cls: 'text-amber-300' }
    : a.tornNodesCount > 0
    ? { text: `Yırtık Eklem: ${a.tornNodesCount}`, cls: 'text-red-400 font-medium' }
    : a.buckledCrossmembersCount > 0
    ? { text: `Bükülen Kiriş: ${a.buckledCrossmembersCount}`, cls: 'text-orange-400 font-medium' }
    : a.brokenBeamsCount > 0
    ? { text: `Kırık Kiriş: ${a.brokenBeamsCount}`, cls: 'text-amber-300' }
    : { text: `Kopan Parça: ${telemetry.detachedCount}`, cls: 'text-[#8E98A8]' };

  const activeModifiers: string[] = [];
  if (liveTimeScale < 1) activeModifiers.push(`${Math.round(liveTimeScale * 100)}% Ağır Çekim`);
  if (gravityPreset !== 'earth') activeModifiers.push(GRAVITY_SHORT[gravityPreset]);

  return (
    <>
      {/* Bottom-Left: Live Mechanical Failure Alerts + Structural Damage Silhouette */}
      <div className="anim-hud-left pointer-events-none fixed bottom-24 left-5 z-20 hidden sm:flex flex-col items-start gap-2">
        {recentAlerts.length > 0 && (
          <div className="flex flex-col gap-1 max-w-[260px]">
            {recentAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`anim-alert-in rounded-md border bg-[#0B0D10]/92 px-2.5 py-1 text-[11px] font-medium tracking-tight shadow-sm ${
                  alert.severity === 'critical'
                    ? 'border-red-500/45 text-red-200'
                    : 'border-amber-400/40 text-amber-100'
                }`}
              >
                {alert.label}
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3.5 rounded-xl border border-white/12 bg-[#0B0D10]/90 px-3.5 py-2.5 shadow-lg">
          <svg
            viewBox="0 0 64 116"
            className="h-20 w-12 shrink-0"
            aria-label="Araç Yapısal Bütünlük Diyagramı"
          >
            {/* Chassis silhouette */}
            <rect
              x="14"
              y="14"
              width="36"
              height="88"
              rx="8"
              fill="rgba(255,255,255,0.03)"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.5"
            />
            {/* Front & Rear Bumpers */}
            <path
              d="M 16 14 Q 32 8 48 14"
              fill="none"
              stroke={integrityStroke(cFront)}
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              d="M 16 102 Q 32 108 48 102"
              fill="none"
              stroke={integrityStroke(cRear)}
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            {/* Radiator bar */}
            <line
              x1="20"
              y1="18"
              x2="44"
              y2="18"
              stroke={integrityStroke(cRad)}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Hood outline */}
            <rect
              x="18"
              y="20"
              width="28"
              height="19"
              rx="2.5"
              fill="none"
              stroke={integrityStroke(cHood)}
              strokeWidth="1.1"
              strokeOpacity="0.8"
            />
            {/* Engine Bay Block */}
            <rect
              x="24"
              y="23"
              width="16"
              height="13"
              rx="2"
              fill={integrityStroke(cEngine)}
              fillOpacity="0.38"
              stroke={integrityStroke(cEngine)}
              strokeWidth="1.4"
            />
            {/* Driveshaft centerline */}
            <line
              x1="32"
              y1="36"
              x2="32"
              y2="86"
              stroke={a.driveshaftBroken ? '#dc2626' : 'rgba(148,163,184,0.45)'}
              strokeWidth={a.driveshaftBroken ? '2.2' : '1.4'}
              strokeDasharray={a.driveshaftBroken ? '3 3' : undefined}
            />
            {/* Windshield */}
            <path
              d="M 19 42 L 45 42 L 43 52 L 21 52 Z"
              fill={integrityStroke(cWs)}
              fillOpacity="0.22"
              stroke={integrityStroke(cWs)}
              strokeWidth="1.3"
            />
            {/* Trunk deck */}
            <rect
              x="19"
              y="84"
              width="26"
              height="14"
              rx="2"
              fill="none"
              stroke={integrityStroke(cTrunk)}
              strokeWidth="1.1"
              strokeOpacity="0.78"
            />
            {/* Left & Right Doors */}
            <line
              x1="13"
              y1="38"
              x2="13"
              y2="82"
              stroke={integrityStroke(cDoorL)}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <line
              x1="51"
              y1="38"
              x2="51"
              y2="82"
              stroke={integrityStroke(cDoorR)}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* 4 Wheels */}
            <rect
              x="7"
              y="20"
              width="5"
              height="16"
              rx="1.5"
              fill={wheelColor('FL', cWFL)}
              fillOpacity={wheelMap.get('FL')?.detached ? 0.25 : 1}
              stroke={wheelMap.get('FL')?.detached ? '#ef4444' : 'none'}
              strokeWidth="1"
            />
            <rect
              x="52"
              y="20"
              width="5"
              height="16"
              rx="1.5"
              fill={wheelColor('FR', cWFR)}
              fillOpacity={wheelMap.get('FR')?.detached ? 0.25 : 1}
              stroke={wheelMap.get('FR')?.detached ? '#ef4444' : 'none'}
              strokeWidth="1"
            />
            <rect
              x="7"
              y="78"
              width="5"
              height="16"
              rx="1.5"
              fill={wheelColor('RL', cWRL)}
              fillOpacity={wheelMap.get('RL')?.detached ? 0.25 : 1}
              stroke={wheelMap.get('RL')?.detached ? '#ef4444' : 'none'}
              strokeWidth="1"
            />
            <rect
              x="52"
              y="78"
              width="5"
              height="16"
              rx="1.5"
              fill={wheelColor('RR', cWRR)}
              fillOpacity={wheelMap.get('RR')?.detached ? 0.25 : 1}
              stroke={wheelMap.get('RR')?.detached ? '#ef4444' : 'none'}
              strokeWidth="1"
            />
          </svg>

          <div className="flex flex-col gap-1 text-[11px] leading-tight">
            <div className="text-[#8E98A8] font-medium">Yapısal Bütünlük</div>
            <div className="font-mono text-base font-semibold tabular-nums text-[#F1F5F9]">
              %{a.structuralIntegrityPct}
            </div>
            <div className="text-[#8E98A8] font-mono tabular-nums">
              Zirve {a.peakGForce.toFixed(1)} G · {a.coolantTempC}°C
            </div>
            <div className={`font-mono tabular-nums ${mechanicalStatusLine.cls}`}>
              {mechanicalStatusLine.text}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Right: Minimalist Speedometer, Tachometer & Gear Cluster */}
      <div className="anim-hud-right pointer-events-none fixed bottom-24 right-5 z-20 flex flex-col gap-2 rounded-xl border border-white/12 bg-[#0B0D10]/90 px-4 py-3 min-w-[224px] shadow-lg">
        {activeModifiers.length > 0 && (
          <div className="text-[10px] font-mono text-amber-400 tracking-wide">
            {activeModifiers.join(' · ')}
          </div>
        )}

        <div className="flex items-end justify-between gap-4">
          <div className="flex items-baseline gap-1.5">
            <span
              className="text-3xl font-bold tracking-tight tabular-nums text-[#F1F5F9]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {Math.round(speedVal)}
            </span>
            <span className="text-[11px] font-medium text-[#8E98A8]">{speedUnit}</span>
          </div>

          <div className="flex items-center gap-2">
            {transmission === 'manual' && (
              <div className="pointer-events-auto flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={onShiftUp}
                  className="impact-btn-press rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-white hover:bg-white/15"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={onShiftDown}
                  className="impact-btn-press rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-white hover:bg-white/15"
                >
                  -
                </button>
              </div>
            )}
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/45 bg-amber-500/12">
              <span
                className="text-xl font-bold tabular-nums text-amber-400"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {gearLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Precision Linear Tachometer Bar */}
        <div className="flex flex-col gap-1">
          <div className="h-1.5 w-full overflow-hidden rounded-sm bg-white/10">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${rpmPct}%`,
                backgroundColor: rpmPct > 86 ? '#dc2626' : rpmPct > 68 ? '#f59e0b' : '#e2e8f0',
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8E98A8]">
            <span>{telemetry.rpm} RPM</span>
            <span>
              {telemetry.turboBoostBar > 0.05
                ? `+${telemetry.turboBoostBar.toFixed(1)} bar`
                : `μ ${telemetry.surfaceFriction.toFixed(2)}`}
            </span>
          </div>
        </div>

        {/* Quiet Electronic Assist Text Indicators (Zero Pill Clutter) */}
        <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[10px] font-mono tracking-wider">
          <span className={telemetry.absEngaged ? 'text-amber-400 font-semibold' : 'text-[#5a6475]'}>
            ABS
          </span>
          <span className={telemetry.tcsEngaged ? 'text-amber-400 font-semibold' : 'text-[#5a6475]'}>
            TCS
          </span>
          <span className={telemetry.escEngaged ? 'text-amber-400 font-semibold' : 'text-[#5a6475]'}>
            ESC
          </span>
          <span
            className={telemetry.headlightsOn ? 'text-sky-300 font-semibold' : 'text-[#5a6475]'}
          >
            FAR
          </span>
          <span className="text-[#8E98A8]">{telemetry.fps} FPS</span>
        </div>
      </div>

      {/* Analog mobile driving controls */}
      <div className="impact-touch-controls pointer-events-none fixed inset-x-0 z-30 flex justify-between items-end" style={{bottom:'calc(76px + env(safe-area-inset-bottom))',paddingLeft:'max(12px, env(safe-area-inset-left))',paddingRight:'max(12px, env(safe-area-inset-right))'}}>
        <div className="pointer-events-auto relative flex items-center justify-center rounded-full border-4 border-slate-400/70 bg-slate-950/80 select-none" role="slider" aria-label="Direksiyon" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round(steering*100)} style={{width:'clamp(92px,22vmin,140px)',aspectRatio:1,touchAction:'none',transform:'rotate('+(-steering*85)+'deg)'}}
          onPointerDown={e=>{if(tilt||wheelPointer.current!==null)return;e.preventDefault();wheelPointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);wheelOrigin.current=e.clientX;}}
          onPointerMove={e=>{if(wheelPointer.current!==e.pointerId)return;const value=Math.max(-1,Math.min(1,(wheelOrigin.current-e.clientX)/55));setSteering(value);onTouchInput({steer:value});}}
          onPointerUp={releaseWheel} onPointerCancel={releaseWheel} onLostPointerCapture={releaseWheel}>
          <div className="absolute inset-x-2 h-2 bg-slate-400/70 rounded pointer-events-none"/><div className="absolute bottom-2 top-1/2 w-2 bg-slate-400/70 rounded pointer-events-none"/><span className="relative rounded-full bg-slate-800 p-3 text-xs text-white pointer-events-none">IMPACT</span>
        </div>
        <div className="pointer-events-auto absolute left-3 bottom-full mb-2 flex flex-col gap-1 rounded-lg bg-slate-950/80 p-2 text-xs text-white">
          <button type="button" className="min-h-10 px-2 border rounded" onClick={enableTilt}>{tilt?'Direksiyona dön':'Eğimle sür'}</button>
          {tilt&&<><button type="button" className="min-h-10 border rounded" onClick={()=>{neutral.current=null;filtered.current=0;onTouchInput({steer:0});}}>Kalibre et</button><label>Hassasiyet <input type="range" min="0.5" max="1.8" step="0.1" value={sensitivity} onChange={e=>setSensitivity(Number(e.target.value))}/></label></>}
          {tiltStatus&&<span role="status">{tiltStatus}</span>}
        </div>
        <div className="pointer-events-auto flex items-end gap-2">
          <button type="button" aria-label="El freni" className="rounded-lg border border-white/30 bg-slate-950/90 px-3 h-12 text-xs text-white" style={{touchAction:'none'}} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);onTouchInput({handbrake:true});}} onPointerUp={()=>onTouchInput({handbrake:false})} onPointerCancel={()=>onTouchInput({handbrake:false})} onLostPointerCapture={()=>onTouchInput({handbrake:false})}>EL FRENİ</button>
          {(['brake','throttle'] as const).map(field=><button key={field} type="button" aria-label={field==='brake'?'Fren':'Gaz'} className={'relative overflow-hidden rounded-lg border h-20 w-14 text-xs font-bold text-white '+(field==='brake'?'border-red-500 bg-red-950/80':'border-emerald-500 bg-emerald-950/80')} style={{touchAction:'none'}} onPointerDown={e=>{e.preventDefault();if(pedalPointers.current[field]!==undefined)return;pedalPointers.current[field]=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);pedal(e,field);}} onPointerMove={e=>{if(pedalPointers.current[field]===e.pointerId)pedal(e,field);}} onPointerUp={e=>releasePedal(field,e.pointerId)} onPointerCancel={e=>releasePedal(field,e.pointerId)} onLostPointerCapture={e=>releasePedal(field,e.pointerId)}><span className="absolute inset-x-0 bottom-0 bg-white/25 pointer-events-none" style={{height:(pedals[field]*100)+'%'}}/><span className="relative">{field==='brake'?'FREN':'GAZ'}</span></button>)}
        </div>
      </div>
      <style>{` .impact-touch-controls{display:none} @media(pointer:coarse){.impact-touch-controls{display:flex}.anim-hud-right{bottom:auto!important;top: max(70px,env(safe-area-inset-top));right:8px;min-width:150px;padding:8px;transform:scale(.85);transform-origin:top right}.anim-hud-left{display:none!important}} `}</style>
    </>
  );
};
