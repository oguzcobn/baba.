import {
  ACESFilmicToneMapping, CircleGeometry, Color, DirectionalLight, Fog, Mesh, Vector3, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Scene, type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildAircraft, type AircraftParts } from '../aircraft/model';
import { AircraftAnimator } from '../aircraft/animator';
import { Aircraft } from '../physics/aircraft';
import { FlatGround } from '../physics/ground';
import { LIVERIES } from '../aircraft/liveries';
import { MISSIONS, SCHOOL, type MissionDef, type MissionResult } from '../game/missions';
import { ACHIEVEMENTS, loadProgress } from '../game/progress';
import { PRESETS, loadSettings, saveSettings, type UserSettings } from '../core/settings';
import { DEFAULT_BINDINGS, loadInputSettings, saveInputSettings, type Action } from '../core/input';
import { WEATHER, type WeatherId } from '../world/weather-presets';

export interface LaunchConfig { missionId: string; livery: string; time: number; weather: WeatherId; start: 'runway' | 'air' | 'approach' | 'parked' }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const fmtTime = (h: number) => `${Math.floor(h).toString().padStart(2, '0')}:${Math.round((h % 1) * 60).toString().padStart(2, '0')}`;
const fmtDur = (s: number) => `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60).toString().padStart(2, '0')}m`;

export const ACTION_LABELS: Partial<Record<Action, string>> = {
  pitchUp: 'Pitch up (pull)', pitchDown: 'Pitch down (push)', rollLeft: 'Roll left', rollRight: 'Roll right', yawLeft: 'Rudder left', yawRight: 'Rudder right',
  throttleUp: 'Throttle up', throttleDown: 'Throttle down', throttleIdle: 'Throttle idle', throttleMil: 'Throttle MIL', throttleAB: 'Afterburner',
  gear: 'Landing gear', airbrake: 'Speed brake', wheelBrake: 'Wheel brakes', canopy: 'Canopy', engine: 'Engine start / stop', parkingBrake: 'Parking brake',
  fire: 'Fire', nextWeapon: 'Next weapon', lock: 'Cycle target', flare: 'Flares',
  camNext: 'Next camera', camCockpit: 'Cockpit view', camChase: 'Chase view', camOrbit: 'Orbit view', camFlyby: 'Fly-by view', camTower: 'Tower view', camFree: 'Free camera', camWing: 'Wing camera', camGear: 'Gear camera',
  zoomIn: 'Zoom in', zoomOut: 'Zoom out', lookBack: 'Look back', pause: 'Pause', timeScale: 'Time scale / slow motion', hud: 'Toggle HUD', photo: 'Photo mode', replay: 'Replay',
  menu: 'Pause menu', help: 'Help', fbw: 'Flight-path hold assist',
};

/** Rotating 3-D preview of the selected livery behind the menu. */
export class MenuBackdrop {
  scene = new Scene();
  cam = new PerspectiveCamera(32, 1, 0.1, 500);
  parts: AircraftParts | null = null;
  anim: AircraftAnimator | null = null;
  private ac = new Aircraft(new FlatGround(0));
  private raf = 0; private t = 0; private last = performance.now();
  private livery = '';
  private right = new Vector3();
  constructor(private renderer: WebGLRenderer) {
    const pm = new PMREMGenerator(renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    this.scene.fog = new Fog('#07090d', 26, 60);
    this.scene.background = new Color('#07090d');
    const key = new DirectionalLight('#fff3e0', 2.4); key.position.set(-6, 9, 6); this.scene.add(key);
    const rim = new DirectionalLight('#7fb6ff', 1.6); rim.position.set(8, 3, -9); this.scene.add(rim);
    const floor = new Mesh(new CircleGeometry(80, 64), new MeshStandardMaterial({ color: '#0d1117', roughness: 0.35, metalness: 0.6 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2.45; this.scene.add(floor);
    this.ac.placeOnGround(0, 0, 0);
    this.loop();
  }
  setLivery(id: string): void {
    if (id === this.livery) return;
    this.livery = id;
    if (this.parts) this.scene.remove(this.parts.root);
    const lv = LIVERIES.find((l) => l.id === id) ?? LIVERIES[0];
    this.parts = buildAircraft({ livery: lv, detail: 1, textureSize: 1024 });
    this.parts.root.position.y = -2.45 + 2.32;
    this.scene.add(this.parts.root);
    this.anim = new AircraftAnimator(this.parts);
  }
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now(); const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; this.t += dt;
    const r = this.renderer;
    const w = r.domElement.clientWidth, h = r.domElement.clientHeight;
    r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    const a = this.t * 0.12;
    this.cam.position.set(Math.sin(a) * 25, 3.6 + Math.sin(this.t * 0.07) * 1.2, Math.cos(a) * 25);
    // wide screens: frame the aircraft right of the menu column
    const side = w > h * 1.3 ? 6.5 : 0;
    this.right.set(Math.cos(a), 0, -Math.sin(a));
    this.cam.lookAt(this.right.x * -side, -0.6, this.right.z * -side);
    if (this.parts && this.anim) {
      // gentle control-surface exercise for the showroom
      this.ac.controls.stickX = Math.sin(this.t * 0.6) * 0.4; this.ac.controls.stickY = Math.sin(this.t * 0.45) * 0.3;
      this.ac.surfaces.flapL = Math.sin(this.t * 0.6) * 0.15; this.ac.surfaces.flapR = -this.ac.surfaces.flapL;
      this.ac.surfaces.elevL = this.ac.surfaces.elevR = Math.sin(this.t * 0.45) * 0.12;
      this.ac.surfaces.rudder = Math.sin(this.t * 0.3) * 0.1;
      this.anim.update(dt, this.ac, { strobeOn: true });
    }
    r.toneMapping = ACESFilmicToneMapping;
    r.render(this.scene, this.cam);
  };
  dispose(): void { cancelAnimationFrame(this.raf); this.scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); }); this.scene.environment?.dispose(); }
}

type Tab = 'fly' | 'school' | 'logbook' | 'settings' | 'controls';

/** HTML main menu. All state is read from / written to the persisted settings & progress. */
export class MainMenu {
  readonly el = document.createElement('div');
  private tab: Tab = 'fly';
  private cat: MissionDef['category'] | 'all' = 'free';
  private sel: MissionDef = MISSIONS[0];
  settings: UserSettings = loadSettings();
  cfg: LaunchConfig;
  private captureAction: Action | null = null;
  constructor(root: HTMLElement, private backdrop: MenuBackdrop, private onLaunch: (c: LaunchConfig) => void) {
    this.el.className = 'menu';
    root.appendChild(this.el);
    this.cfg = { missionId: 'free', livery: this.settings.livery || 'ghost', time: 10.5, weather: 'scattered', start: 'runway' };
    this.backdrop.setLivery(this.cfg.livery);
    this.render();
    addEventListener('keydown', this.onKey, true);
  }
  dispose(): void { removeEventListener('keydown', this.onKey, true); this.el.remove(); }

  private onKey = (e: KeyboardEvent) => {
    if (!this.captureAction) return;
    e.preventDefault(); e.stopPropagation();
    const s = loadInputSettings();
    if (e.code !== 'Escape') {
      // a key may drive only one action: remove it elsewhere
      for (const k of Object.keys(s.bindings) as Action[]) s.bindings[k] = s.bindings[k].filter((c) => c !== e.code);
      s.bindings[this.captureAction] = [e.code, ...s.bindings[this.captureAction].filter((c) => c !== e.code)].slice(0, 2);
      saveInputSettings(s);
    }
    this.captureAction = null;
    this.render();
  };

  private render(): void {
    const nav = (['fly', 'school', 'logbook', 'settings', 'controls'] as Tab[]).map((t) => `<button class="nav ${t === this.tab ? 'on' : ''}" data-tab="${t}">${{ fly: 'Fly', school: 'Flight School', logbook: 'Logbook', settings: 'Settings', controls: 'Controls' }[t]}</button>`).join('');
    this.el.innerHTML = `
      <header class="brand"><div class="logo">FALCON</div><div class="sub">Next-Generation Flight Simulator</div></header>
      <nav class="tabs">${nav}</nav>
      <section class="panel">${this.body()}</section>
      <footer class="foot">Fictional aircraft markings, units and missions. Combat content is entertainment-only.</footer>`;
    this.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.onclick = () => { this.tab = b.dataset.tab as Tab; if (this.tab === 'school') this.select(SCHOOL[0]); else if (this.tab === 'fly' && this.sel.category === 'school') this.select(MISSIONS[0]); this.render(); });
    this.bind();
  }

  private select(d: MissionDef): void {
    this.sel = d;
    this.cfg.missionId = d.id;
    this.cfg.time = d.defaults.time; this.cfg.weather = d.defaults.weather; this.cfg.start = d.defaults.start;
  }

  private body(): string {
    if (this.tab === 'fly' || this.tab === 'school') return this.flyBody();
    if (this.tab === 'logbook') return this.logBody();
    if (this.tab === 'settings') return this.settingsBody();
    return this.controlsBody();
  }

  private flyBody(): string {
    const p = loadProgress();
    const list = this.tab === 'school' ? SCHOOL : MISSIONS.filter((m) => this.cat === 'all' || m.category === this.cat);
    const cats = this.tab === 'school' ? '' : `<div class="chips">${(['free', 'challenge', 'combat', 'cinematic', 'all'] as const).map((c) => `<button class="chip ${c === this.cat ? 'on' : ''}" data-cat="${c}">${{ free: 'Free Flight', challenge: 'Challenges', combat: 'Air Combat', cinematic: 'Cinematic', all: 'All' }[c]}</button>`).join('')}</div>`;
    const cards = list.map((m) => {
      const best = p.best[m.id];
      const medal = best !== undefined && m.medals ? (best >= m.medals[0] ? 'gold' : best >= m.medals[1] ? 'silver' : best >= m.medals[2] ? 'bronze' : '') : '';
      return `<button class="card ${m.id === this.sel.id ? 'on' : ''}" data-mission="${m.id}"><div class="t">${esc(m.title)}</div><div class="s">${esc(m.summary)}</div>${best !== undefined ? `<div class="best ${medal}">Best ${best}</div>` : ''}</button>`;
    }).join('');
    const d = this.sel, c = this.cfg;
    const liv = LIVERIES.map((l) => `<button class="swatch ${l.id === c.livery ? 'on' : ''}" data-livery="${l.id}" title="${esc(l.name)}" style="background:linear-gradient(135deg, ${l.upper} 0 50%, ${l.lower} 50% 100%)"></button>`).join('');
    const wx = (Object.keys(WEATHER) as WeatherId[]).map((w) => `<option value="${w}" ${w === c.weather ? 'selected' : ''}>${WEATHER[w].label}</option>`).join('');
    const starts = d.category === 'free' ? `<label>Start<select data-k="start">${(['runway', 'parked', 'approach', 'air'] as const).map((s) => `<option value="${s}" ${s === c.start ? 'selected' : ''}>${{ runway: 'Runway 36 (engine running)', parked: 'Parked — cold & dark', approach: 'On final approach', air: 'In the air' }[s]}</option>`).join('')}</select></label>` : '';
    return `
      ${cats}
      <div class="fly">
        <div class="cards">${cards}</div>
        <div class="setup">
          <h2>${esc(d.title)}</h2>
          <ul class="brief">${d.briefing.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
          ${d.medals ? `<div class="medals"><span class="gold">${d.medals[0]}</span><span class="silver">${d.medals[1]}</span><span class="bronze">${d.medals[2]}</span></div>` : ''}
          <label>Livery <span class="val">${esc(LIVERIES.find((l) => l.id === c.livery)?.name ?? '')}</span></label><div class="swatches">${liv}</div>
          <label>Time of day <span class="val">${fmtTime(c.time)}</span><input type="range" min="0" max="23.9" step="0.1" value="${c.time}" data-k="time" ${d.fixed?.time ? 'disabled' : ''}></label>
          <label>Weather<select data-k="weather" ${d.fixed?.weather ? 'disabled' : ''}>${wx}</select></label>
          ${starts}
          <button class="go" data-go>FLY</button>
          <div class="hint">Quality: ${esc(PRESETS.find((q) => q.id === this.settings.quality)?.label ?? '')} · press <b>/</b> in flight for keys</div>
        </div>
      </div>`;
  }

  private logBody(): string {
    const p = loadProgress();
    const rows = p.log.slice(0, 40).map((e) => `<tr><td>${new Date(e.date).toLocaleString()}</td><td>${esc(e.title)}</td><td class="${e.result}">${e.result}</td><td>${e.score}</td><td>${Math.floor(e.seconds / 60)}:${(e.seconds % 60).toString().padStart(2, '0')}</td><td>${e.maxG}</td><td>${e.maxMach}</td><td>${e.distanceKm}</td><td>${e.landings}</td></tr>`).join('');
    const ach = ACHIEVEMENTS.map((a) => `<div class="ach ${p.achievements[a.id] ? 'on' : ''}"><div class="t">${esc(a.title)}</div><div class="s">${esc(a.desc)}</div></div>`).join('');
    return `
      <div class="stats"><div><b>${fmtDur(p.totalSeconds)}</b>flight time</div><div><b>${p.log.length}</b>sorties</div><div><b>${p.totalLandings}</b>landings</div><div><b>${p.kills}</b>drones</div><div><b>${Object.keys(p.achievements).length}/${ACHIEVEMENTS.length}</b>achievements</div></div>
      <h3>Achievements</h3><div class="achs">${ach}</div>
      <h3>Recent flights</h3>
      <table class="log"><thead><tr><th>Date</th><th>Mission</th><th>Result</th><th>Score</th><th>Time</th><th>Max G</th><th>Max M</th><th>km</th><th>Ldg</th></tr></thead><tbody>${rows || '<tr><td colspan="9">No flights logged yet.</td></tr>'}</tbody></table>`;
  }

  private settingsBody(): string {
    const s = this.settings;
    const q = PRESETS.map((p) => `<option value="${p.id}" ${p.id === s.quality ? 'selected' : ''}>${p.label}</option>`).join('');
    const inp = loadInputSettings();
    return `
      <div class="form">
        <label>Graphics quality<select data-s="quality">${q}</select></label>
        <label>Render resolution <span class="val">${Math.round(s.resolution * 100)}%</span><input type="range" min="0.5" max="2" step="0.05" value="${s.resolution}" data-s="resolution"></label>
        <div class="hint">100 % = native screen pixels (up to 3× on high-DPI displays). Above 100 % supersamples for the sharpest image; lower it if the frame rate drops.</div>
        <label class="row"><input type="checkbox" data-s="adaptiveResolution" ${s.adaptiveResolution ? 'checked' : ''}> Adaptive resolution (lowers resolution to keep the frame rate up)</label>
        <label>Field of view (cockpit) <span class="val">${s.fov}°</span><input type="range" min="55" max="100" step="1" value="${s.fov}" data-s="fov"></label>
        <label>Master volume <span class="val">${Math.round(s.volume * 100)}%</span><input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-s="volume"></label>
        <label class="row"><input type="checkbox" data-s="metric" ${s.metric ? 'checked' : ''}> Metric units on the external data block</label>
        <h3>Flight controls</h3>
        <label>Stick sensitivity <span class="val">${inp.axis.sensitivity.toFixed(2)}</span><input type="range" min="0.4" max="1.6" step="0.05" value="${inp.axis.sensitivity}" data-a="sensitivity"></label>
        <label>Dead-zone <span class="val">${inp.axis.deadzone.toFixed(2)}</span><input type="range" min="0" max="0.3" step="0.01" value="${inp.axis.deadzone}" data-a="deadzone"></label>
        <label>Response curve (expo) <span class="val">${inp.axis.expo.toFixed(2)}</span><input type="range" min="0" max="0.9" step="0.05" value="${inp.axis.expo}" data-a="expo"></label>
        <label class="row"><input type="checkbox" data-a="invertPitch" ${inp.axis.invertPitch ? 'checked' : ''}> Invert pitch axis</label>
        <label class="row"><input type="checkbox" data-a="mouseStick" ${inp.mouseStick ? 'checked' : ''}> Fly with the mouse (pointer position = stick)</label>
        <div class="hint">Gamepads and joysticks / HOTAS are detected automatically through the browser Gamepad API (press a button on the device). Axis assignment for non-standard joysticks is on the Controls tab.</div>
      </div>`;
  }

  private controlsBody(): string {
    const s = loadInputSettings();
    const rows = (Object.keys(DEFAULT_BINDINGS) as Action[]).filter((a) => ACTION_LABELS[a]).map((a) => `<tr><td>${ACTION_LABELS[a]}</td><td>${s.bindings[a].map((k) => `<kbd>${esc(k.replace(/^Key|^Digit/, ''))}</kbd>`).join(' ') || '—'}</td><td><button class="mini ${this.captureAction === a ? 'cap' : ''}" data-bind="${a}">${this.captureAction === a ? 'Press a key… (Esc cancels)' : 'Rebind'}</button></td></tr>`).join('');
    const gm = s.gamepadMap;
    const pads = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(Boolean).map((g) => esc(g!.id)).join(', ') || 'none detected';
    const axisSel = (k: keyof typeof gm) => `<select data-g="${k}">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<option value="${i}" ${gm[k] === i ? 'selected' : ''}>Axis ${i}</option>`).join('')}</select>`;
    return `
      <div class="ctl">
        <div class="hint">Devices: ${pads}. Standard-mapped gamepads: left stick = roll/pitch, triggers = throttle, bumpers = rudder, right stick = look.</div>
        <div class="axes"><label>Joystick roll ${axisSel('roll')}</label><label>pitch ${axisSel('pitch')}</label><label>yaw ${axisSel('yaw')}</label><label>throttle ${axisSel('throttle')}</label></div>
        <table class="keys"><tbody>${rows}</tbody></table>
        <button class="mini" data-reset>Reset to defaults</button>
      </div>`;
  }

  private bind(): void {
    const q = <T extends HTMLElement>(sel: string) => [...this.el.querySelectorAll<T>(sel)];
    q<HTMLElement>('[data-cat]').forEach((b) => b.onclick = () => { this.cat = b.dataset.cat as typeof this.cat; const first = MISSIONS.find((m) => this.cat === 'all' || m.category === this.cat); if (first) this.select(first); this.render(); });
    q<HTMLElement>('[data-mission]').forEach((b) => b.onclick = () => { this.select([...MISSIONS, ...SCHOOL].find((m) => m.id === b.dataset.mission)!); this.render(); });
    q<HTMLElement>('[data-livery]').forEach((b) => b.onclick = () => { this.cfg.livery = b.dataset.livery!; this.settings.livery = this.cfg.livery; saveSettings(this.settings); this.backdrop.setLivery(this.cfg.livery); this.render(); });
    q<HTMLInputElement>('[data-k]').forEach((i) => i.oninput = i.onchange = () => {
      const k = i.dataset.k as 'time' | 'weather' | 'start';
      if (k === 'time') { this.cfg.time = +i.value; (i.parentElement!.querySelector('.val') as HTMLElement).textContent = fmtTime(this.cfg.time); }
      else if (k === 'weather') this.cfg.weather = i.value as WeatherId;
      else this.cfg.start = i.value as LaunchConfig['start'];
    });
    q<HTMLElement>('[data-go]').forEach((b) => b.onclick = () => this.onLaunch({ ...this.cfg }));
    q<HTMLInputElement>('[data-s]').forEach((i) => i.oninput = i.onchange = () => {
      const k = i.dataset.s as keyof UserSettings;
      const v = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value;
      (this.settings as unknown as Record<string, unknown>)[k] = v;
      saveSettings(this.settings);
      const val = i.parentElement?.querySelector('.val'); if (val) val.textContent = k === 'volume' || k === 'resolution' ? `${Math.round(+v * 100)}%` : k === 'fov' ? `${v}°` : String(v);
    });
    q<HTMLInputElement>('[data-a]').forEach((i) => i.oninput = i.onchange = () => {
      const s = loadInputSettings();
      const k = i.dataset.a!;
      if (k === 'mouseStick') s.mouseStick = i.checked;
      else if (k === 'invertPitch') s.axis.invertPitch = i.checked;
      else { (s.axis as unknown as Record<string, number>)[k] = +i.value; const val = i.parentElement?.querySelector('.val'); if (val) val.textContent = (+i.value).toFixed(2); }
      saveInputSettings(s);
    });
    q<HTMLSelectElement>('[data-g]').forEach((i) => i.onchange = () => { const s = loadInputSettings(); (s.gamepadMap as unknown as Record<string, number>)[i.dataset.g!] = +i.value; saveInputSettings(s); });
    q<HTMLElement>('[data-bind]').forEach((b) => b.onclick = () => { this.captureAction = b.dataset.bind as Action; this.render(); });
    q<HTMLElement>('[data-reset]').forEach((b) => b.onclick = () => { const s = loadInputSettings(); s.bindings = { ...DEFAULT_BINDINGS }; saveInputSettings(s); this.render(); });
  }
}

/** Small modal overlays used in flight. */
export function overlay(root: HTMLElement, html: string, cls = ''): HTMLDivElement {
  const d = document.createElement('div');
  d.className = `overlay ${cls}`;
  d.innerHTML = `<div class="box">${html}</div>`;
  root.appendChild(d);
  return d;
}

export function debriefHtml(r: MissionResult): string {
  const st = r.stats;
  const title = r.status === 'success' ? 'MISSION COMPLETE' : r.status === 'failed' ? 'MISSION FAILED' : 'FLIGHT ENDED';
  return `
    <h2 class="${r.status}">${title}</h2>
    <div class="sub">${esc(r.def.title)}${r.reason ? ` — ${esc(r.reason)}` : ''}</div>
    ${r.status !== 'free' ? `<div class="score">${r.score}${r.medal ? `<span class="medal ${r.medal}">${r.medal.toUpperCase()}</span>` : ''}</div><div class="sub">Personal best ${r.best}</div>` : ''}
    <div class="stats"><div><b>${Math.floor(r.seconds / 60)}:${Math.floor(r.seconds % 60).toString().padStart(2, '0')}</b>time</div><div><b>${st.maxG.toFixed(1)}</b>max g</div><div><b>${st.maxMach.toFixed(2)}</b>max Mach</div><div><b>${st.distanceKm.toFixed(1)}</b>km</div><div><b>${st.landings}</b>landings</div>${st.bestTouchdown !== null ? `<div><b>${st.bestTouchdown.toFixed(2)}</b>best m/s</div>` : ''}</div>
    ${r.newAchievements.length ? `<div class="newach">${r.newAchievements.map((a) => `<span>★ ${esc(a)}</span>`).join('')}</div>` : ''}
    <div class="btns"><button data-retry>Fly again</button><button data-menu>Main menu</button></div>`;
}

export function helpHtml(): string {
  const s = loadInputSettings();
  const k = (a: Action) => s.bindings[a].map((c) => `<kbd>${esc(c.replace(/^Key|^Digit/, ''))}</kbd>`).join(' ');
  const rows: [string, Action[]][] = [['Pitch', ['pitchUp', 'pitchDown']], ['Roll', ['rollLeft', 'rollRight']], ['Rudder', ['yawLeft', 'yawRight']], ['Throttle', ['throttleUp', 'throttleDown']], ['Idle / MIL / AB', ['throttleIdle', 'throttleMil', 'throttleAB']], ['Gear · Speed brake · Brakes', ['gear', 'airbrake', 'wheelBrake']], ['Canopy · Engine · Park brake', ['canopy', 'engine', 'parkingBrake']], ['Cameras', ['camNext', 'camCockpit', 'camChase', 'camOrbit', 'camFlyby', 'camTower', 'camFree']], ['Look back · Zoom', ['lookBack', 'zoomIn', 'zoomOut']], ['Weapons (combat)', ['fire', 'nextWeapon', 'lock', 'flare']], ['Pause · Time scale · HUD', ['pause', 'timeScale', 'hud']], ['Replay · Photo', ['replay', 'photo']], ['Path-hold assist', ['fbw']]];
  return `<h2>Keys</h2><table class="keys">${rows.map(([l, as]) => `<tr><td>${l}</td><td>${as.map(k).join(' ')}</td></tr>`).join('')}</table><div class="hint">Mouse drag looks around in the cockpit and orbits external cameras. Gamepads and joysticks work automatically.</div><div class="btns"><button data-close>Close</button></div>`;
}
