import { startHangarPreview } from './ui/hangar';
import { createRenderer } from './render/env';
import { Session } from './game/session';
import { MissionRunner, findMission } from './game/missions';
import { loadSettings, preset } from './core/settings';
import { MainMenu, MenuBackdrop, type LaunchConfig } from './ui/menu';
import { FlightUi } from './ui/flight-ui';
import type { WeatherId } from './world/weather-presets';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const params = new URLSearchParams(location.search);
type G = { __falcon?: Session; __runner?: MissionRunner; __flightUi?: FlightUi; __app?: unknown };
const g = window as unknown as G;

if (params.get('view') === 'hangar') startHangarPreview(canvas, params);
else {
  const renderer = createRenderer(canvas);
  let backdrop: MenuBackdrop | null = null;
  let menu: MainMenu | null = null;
  let session: Session | null = null;
  let flightUi: FlightUi | null = null;
  let last: LaunchConfig | null = null;

  const showMenu = () => {
    backdrop = new MenuBackdrop(renderer);
    menu = new MainMenu(ui, backdrop, (c) => launch(c));
  };

  const teardown = () => {
    flightUi?.dispose(); flightUi = null;
    if (session) { session.stop(); session = null; }
    g.__falcon = undefined; g.__runner = undefined;
  };

  const launch = (c: LaunchConfig) => {
    last = c;
    menu?.dispose(); menu = null;
    backdrop?.dispose(); backdrop = null;
    teardown();
    const def = findMission(c.missionId);
    const settings = loadSettings();
    const load = document.createElement('div');
    load.className = 'loading';
    load.innerHTML = `<div class="logo">FALCON</div><div class="sub">${def.title}</div><div class="bar"><i></i></div><div class="tip">${def.briefing[0] ?? ''}</div>`;
    ui.appendChild(load);
    // let the loading screen paint before the (synchronous) world build
    setTimeout(() => {
      const base = preset(params.get('q') ?? settings.quality);
      const res = params.has('res') ? Math.min(2, Math.max(0.5, +params.get('res')! || 1)) : settings.resolution;
      const q = { ...base, renderScale: base.renderScale * res };
      const s = session = new Session(renderer, canvas, ui, {
        livery: c.livery, timeOfDay: c.time, weather: c.weather, start: c.start, quality: q, missionId: def.id,
        adaptive: settings.adaptiveResolution && !params.has('noadapt'),
      });
      s.rig.cockpitFov = settings.fov;
      s.audio.volume = settings.volume;
      s.hudExtra.metric = settings.metric;
      const runner = new MissionRunner(s, def);
      flightUi = new FlightUi(s, runner, { restart: () => launch(last!), exit: () => { teardown(); showMenu(); } });
      g.__falcon = s; g.__runner = runner; g.__flightUi = flightUi;
      s.start();
      // keep the loading card until the nearby terrain has streamed in (or 6 s at most)
      const t0 = performance.now();
      const bar = load.querySelector<HTMLElement>('.bar i')!;
      const wait = () => {
        const el = performance.now() - t0, p = s.terrain.pendingCount;
        bar.style.width = `${p === 0 ? 100 : Math.min(95, el / 60)}%`;
        if ((p === 0 && el > 700) || el > 6000) { load.classList.add('out'); setTimeout(() => load.remove(), 600); }
        else requestAnimationFrame(wait);
      };
      wait();
      const cam = params.get('camMode'); if (cam) s.rig.setMode(cam as never);
    }, 40);
  };

  // direct start (links, tests): ?mission=landing or ?start=air&time=…&weather=…
  if (params.has('mission') || params.has('start')) {
    const def = findMission(params.get('mission') ?? 'free');
    const st = loadSettings();
    launch({
      missionId: def.id, livery: params.get('livery') ?? st.livery,
      time: Number(params.get('time') ?? def.defaults.time),
      weather: (params.get('weather') as WeatherId) ?? def.defaults.weather,
      start: (params.get('start') as LaunchConfig['start']) ?? def.defaults.start,
    });
  } else showMenu();
  g.__app = { launch, showMenu };
}
