/**
 * Unified input: keyboard (smoothed digital axes), mouse (free-look / mouse-stick), gamepads and
 * joysticks / HOTAS through the Gamepad API. Configurable bindings, sensitivity, dead-zones and
 * response curves are persisted to localStorage.
 */
export type Action =
  | 'pitchUp' | 'pitchDown' | 'rollLeft' | 'rollRight' | 'yawLeft' | 'yawRight'
  | 'throttleUp' | 'throttleDown' | 'throttleIdle' | 'throttleMil' | 'throttleAB'
  | 'gear' | 'airbrake' | 'wheelBrake' | 'flaps' | 'canopy' | 'engine' | 'lights' | 'parkingBrake'
  | 'fire' | 'nextWeapon' | 'lock' | 'flare'
  | 'camNext' | 'camCockpit' | 'camChase' | 'camOrbit' | 'camFlyby' | 'camTower' | 'camFree' | 'camWing' | 'camGear' | 'camWeapon'
  | 'zoomIn' | 'zoomOut' | 'lookBack' | 'pause' | 'timeScale' | 'hud' | 'photo' | 'replay' | 'menu' | 'help' | 'fbw' | 'trimReset';

export const DEFAULT_BINDINGS: Record<Action, string[]> = {
  pitchUp: ['KeyS', 'ArrowDown'], pitchDown: ['KeyW', 'ArrowUp'],
  rollLeft: ['KeyA', 'ArrowLeft'], rollRight: ['KeyD', 'ArrowRight'],
  yawLeft: ['KeyQ'], yawRight: ['KeyE'],
  throttleUp: ['ShiftLeft', 'Equal', 'NumpadAdd'], throttleDown: ['ControlLeft', 'Minus', 'NumpadSubtract'],
  throttleIdle: ['Digit1'], throttleMil: ['Digit2'], throttleAB: ['Digit3'],
  gear: ['KeyG'], airbrake: ['KeyB'], wheelBrake: ['Period', 'Space'], flaps: ['KeyF'], canopy: ['KeyK'], engine: ['KeyI'], lights: ['KeyL'], parkingBrake: ['KeyJ'],
  fire: ['Enter', 'KeyX'], nextWeapon: ['KeyR'], lock: ['KeyT'], flare: ['KeyZ'],
  camNext: ['KeyC'], camCockpit: ['F1', 'KeyV'], camChase: ['F2'], camOrbit: ['F3'], camFlyby: ['F4'], camTower: ['F5'], camFree: ['F6'], camWing: ['F7'], camGear: ['F8'], camWeapon: ['F9'],
  zoomIn: ['BracketRight'], zoomOut: ['BracketLeft'], lookBack: ['KeyY'],
  pause: ['KeyP'], timeScale: ['KeyU'], hud: ['KeyH'], photo: ['KeyO'], replay: ['Backquote'], menu: ['Escape'], help: ['Slash'], fbw: ['KeyM'], trimReset: ['Backspace'],
};

export interface AxisSettings { sensitivity: number; deadzone: number; expo: number; invertPitch: boolean }
export interface InputSettings { bindings: Record<Action, string[]>; axis: AxisSettings; mouseStick: boolean; gamepadMap: { roll: number; pitch: number; yaw: number; throttle: number; lookX: number; lookY: number } }

const STORE = 'falcon.input.v1';

export function loadInputSettings(): InputSettings {
  const def: InputSettings = { bindings: { ...DEFAULT_BINDINGS }, axis: { sensitivity: 1, deadzone: 0.08, expo: 0.35, invertPitch: false }, mouseStick: false, gamepadMap: { roll: 0, pitch: 1, yaw: 2, throttle: 3, lookX: 2, lookY: 3 } };
  try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s) return { ...def, ...s, bindings: { ...def.bindings, ...s.bindings }, axis: { ...def.axis, ...s.axis } }; } catch { /* ignore */ }
  return def;
}
export function saveInputSettings(s: InputSettings): void { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* ignore */ } }

export interface FlightInput { stickX: number; stickY: number; pedals: number; throttleRate: number; throttleAbs: number | null; brake: number; lookX: number; lookY: number }

export class Input {
  settings = loadInputSettings();
  private down = new Set<string>();
  private pressed = new Set<Action>();
  private keyToAction = new Map<string, Action[]>();
  private kx = 0; private ky = 0; private kz = 0;
  mouseDX = 0; mouseDY = 0; wheel = 0;
  mouseDown = false;
  mouseStickX = 0; mouseStickY = 0;
  gamepadName = '';
  readonly state: FlightInput = { stickX: 0, stickY: 0, pedals: 0, throttleRate: 0, throttleAbs: null, brake: 0, lookX: 0, lookY: 0 };
  private gpPrev: boolean[] = [];
  enabled = true;

  private abort = new AbortController();
  constructor(el: HTMLElement) {
    this.rebuild();
    const signal = this.abort.signal;
    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
      const acts = this.keyToAction.get(e.code);
      if (acts || /^F\d+$/.test(e.code) || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!this.down.has(e.code)) acts?.forEach((a) => this.pressed.add(a));
      this.down.add(e.code);
    }, { signal });
    addEventListener('keyup', (e) => this.down.delete(e.code), { signal });
    addEventListener('blur', () => this.down.clear(), { signal });
    el.addEventListener('mousedown', (e) => { this.mouseDown = true; if (e.button === 2) e.preventDefault(); }, { signal });
    addEventListener('mouseup', () => (this.mouseDown = false), { signal });
    el.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    addEventListener('mousemove', (e) => {
      if (this.mouseDown || document.pointerLockElement) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
      const r = el.getBoundingClientRect();
      this.mouseStickX = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouseStickY = ((e.clientY - r.top) / r.height) * 2 - 1;
    }, { signal });
    el.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false, signal });
  }

  dispose(): void { this.abort.abort(); }

  rebuild(): void {
    this.keyToAction.clear();
    for (const [a, keys] of Object.entries(this.settings.bindings) as [Action, string[]][]) for (const k of keys) {
      const l = this.keyToAction.get(k) ?? []; l.push(a); this.keyToAction.set(k, l);
    }
  }

  held(a: Action): boolean { return this.settings.bindings[a].some((k) => this.down.has(k)); }
  /** Edge-triggered: true once per key press. */
  take(a: Action): boolean { const p = this.pressed.has(a); this.pressed.delete(a); return p; }

  private curve(v: number): number {
    const { deadzone, expo, sensitivity } = this.settings.axis;
    const s = Math.sign(v), a = Math.abs(v);
    if (a < deadzone) return 0;
    const x = (a - deadzone) / (1 - deadzone);
    return s * Math.min(1, ((1 - expo) * x + expo * x * x * x) * sensitivity);
  }

  update(dt: number): FlightInput {
    const st = this.state;
    const tgtX = (this.held('rollRight') ? 1 : 0) - (this.held('rollLeft') ? 1 : 0);
    const tgtY = (this.held('pitchUp') ? 1 : 0) - (this.held('pitchDown') ? 1 : 0);
    const tgtZ = (this.held('yawRight') ? 1 : 0) - (this.held('yawLeft') ? 1 : 0);
    // keyboard axes ramp smoothly (no instantaneous full deflection)
    const ramp = (cur: number, tgt: number, up: number, back: number) => { const r = tgt !== 0 ? up : back; const d = tgt - cur; return cur + Math.sign(d) * Math.min(Math.abs(d), r * dt); };
    this.kx = ramp(this.kx, tgtX, 2.6, 4.5);
    this.ky = ramp(this.ky, tgtY, 1.8, 3.5);
    this.kz = ramp(this.kz, tgtZ, 3, 4);
    let sx = this.kx, sy = this.ky, sz = this.kz;
    let thrRate = (this.held('throttleUp') ? 1 : 0) - (this.held('throttleDown') ? 1 : 0);
    let thrAbs: number | null = null;
    let lookX = 0, lookY = 0;
    if (this.settings.mouseStick && document.pointerLockElement == null) {
      sx += this.curve(this.mouseStickX); sy += this.curve(this.mouseStickY) * (this.settings.axis.invertPitch ? -1 : 1);
    }
    // gamepads / joysticks / HOTAS
    this.gamepadName = '';
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp || !gp.connected) continue;
      this.gamepadName = gp.id;
      const m = this.settings.gamepadMap;
      const ax = (i: number) => (i < gp.axes.length ? gp.axes[i] : 0);
      const isStd = gp.mapping === 'standard';
      sx += this.curve(ax(isStd ? 0 : m.roll));
      sy += this.curve(ax(isStd ? 1 : m.pitch)) * (this.settings.axis.invertPitch ? -1 : 1);
      if (isStd) {
        lookX = this.curve(ax(2)); lookY = this.curve(ax(3));
        const lt = gp.buttons[6]?.value ?? 0, rt = gp.buttons[7]?.value ?? 0;
        thrRate += rt - lt;
        sz += (gp.buttons[5]?.pressed ? 1 : 0) - (gp.buttons[4]?.pressed ? 1 : 0);
        const map: [number, Action][] = [[0, 'gear'], [1, 'airbrake'], [2, 'fire'], [3, 'camNext'], [9, 'pause'], [12, 'nextWeapon'], [13, 'flare'], [14, 'camCockpit'], [15, 'camChase'], [10, 'lock']];
        for (const [b, a] of map) { const p = !!gp.buttons[b]?.pressed; if (p && !this.gpPrev[b]) this.pressed.add(a); this.gpPrev[b] = p; }
      } else {
        // joystick / HOTAS: absolute throttle on its axis (−1 … 1 → 1 … 0), twist for rudder
        sz += this.curve(ax(m.yaw));
        if (gp.axes.length > m.throttle) thrAbs = (1 - ax(m.throttle)) / 2;
        const p0 = !!gp.buttons[0]?.pressed; if (p0 && !this.gpPrev[0]) this.pressed.add('fire'); this.gpPrev[0] = p0;
      }
    }
    st.stickX = Math.max(-1, Math.min(1, sx));
    st.stickY = Math.max(-1, Math.min(1, sy));
    st.pedals = Math.max(-1, Math.min(1, sz));
    st.throttleRate = Math.max(-1, Math.min(1, thrRate));
    st.throttleAbs = thrAbs;
    st.brake = this.held('wheelBrake') ? 1 : 0;
    st.lookX = lookX; st.lookY = lookY;
    return st;
  }

  consumeMouse(): { dx: number; dy: number; wheel: number } { const r = { dx: this.mouseDX, dy: this.mouseDY, wheel: this.wheel }; this.mouseDX = this.mouseDY = this.wheel = 0; return r; }
  clearEdges(): void { this.pressed.clear(); }
}
