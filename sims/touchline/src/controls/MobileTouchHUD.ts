import { L, word } from '../i18n';
import { IsometricCameraRig } from '../rendering/IsometricCameraRig';
import { ActionSlotKey } from './ContextActionPad';
import { ControlMode, JoystickSizePreset } from './ControlTypes';
import { InputManager } from './InputManager';

const SVG_NS = 'http://www.w3.org/2000/svg';

function slotIconPath(action: string): string {
  switch (action) {
    case 'pass':
      return 'M5 12h12m0 0l-4.5-4.5M17 12l-4.5 4.5';
    case 'shoot':
      return 'M12 4v3m0 10v3M4 12h3m10 0h3M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z';
    case 'through':
      return 'M5 17L17 5m0 0h-6m6 0v6';
    case 'sprint':
      return 'M13 4l-7 9h5l-1 7 8-10h-5l0-6z';
    case 'switch':
      return 'M7 8h10l-3-3m3 11H7l3 3';
    case 'tackle':
      return 'M6 16l5-5 3 3 4-6';
    case 'slide':
      return 'M4 16h12l4-4M9 12l3-4';
    default:
      return 'M12 6v12M6 12h12';
  }
}

interface ButtonDomRefs {
  slot: ActionSlotKey;
  el: HTMLDivElement;
  labelEl: HTMLSpanElement;
  iconPathEl: SVGPathElement;
  ringEl: SVGCircleElement;
}

/**
 * Minimal, Apple Arcade-inspired landscape dual-thumb touch HUD:
 * - Left safe zone: floating or anchored virtual joystick with sprint halo
 * - Right safe zone: ergonomic 4-button action arc (Pass/Shoot/Through/Sprint <-> Switch/Slide/Tackle/Sprint)
 * - Live SVG charge ring around held Shoot/Pass/Through buttons
 * - Subtle top-right quick settings pill (Joystick Size S/M/L, Camera Elevation 34°/38°/44°)
 * - Full iOS/Android safe-area inset support and multi-touch pointer isolation
 */
export class MobileTouchHUD {
  private readonly container: HTMLElement;
  private readonly input: InputManager;
  private readonly cameraRig: IsometricCameraRig;

  private readonly root: HTMLDivElement;
  private readonly styleEl: HTMLStyleElement;
  private readonly leftZone: HTMLDivElement;
  private readonly joyBase: HTMLDivElement;
  private readonly joyKnob: HTMLDivElement;
  private readonly rightCluster: HTMLDivElement;
  private readonly buttons = new Map<ActionSlotKey, ButtonDomRefs>();
  private readonly modeBadge: HTMLSpanElement;
  private readonly sizeBtn: HTMLButtonElement;
  private readonly elevBtn: HTMLButtonElement;

  private visible = true;
  private lastMode: ControlMode = 'attack';
  private readonly elevSteps = [34, 38, 44];
  private elevStepIdx = 1;
  private readonly sizeSteps: JoystickSizePreset[] = ['small', 'medium', 'large'];

  private readonly onLeftPointerDown: (e: PointerEvent) => void;
  private readonly onWindowPointerMove: (e: PointerEvent) => void;
  private readonly onWindowPointerUp: (e: PointerEvent) => void;

  constructor(
    container: HTMLElement,
    input: InputManager,
    cameraRig: IsometricCameraRig
  ) {
    this.container = container;
    this.input = input;
    this.cameraRig = cameraRig;

    this.styleEl = document.createElement('style');
    this.styleEl.textContent = `
      .tl-hud {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 40;
        font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif;
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
      }
      .tl-hud.tl-hidden { display: none; }
      .tl-left-zone {
        position: absolute;
        left: 0;
        bottom: 0;
        width: 44%;
        height: 62%;
        pointer-events: auto;
        touch-action: none;
      }
      .tl-joy-base {
        position: absolute;
        left: calc(max(24px, env(safe-area-inset-left, 0px)) + 26px);
        bottom: calc(max(20px, env(safe-area-inset-bottom, 0px)) + 22px);
        border-radius: 50%;
        border: 2px solid rgba(244, 246, 248, 0.28);
        background: radial-gradient(circle, rgba(14, 16, 19, 0.24) 0%, rgba(14, 16, 19, 0.48) 100%);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: border-color 0.14s ease, opacity 0.16s ease;
        opacity: 0.78;
        pointer-events: none;
      }
      .tl-joy-base.tl-active {
        opacity: 1;
        border-color: rgba(110, 231, 183, 0.72);
      }
      .tl-joy-base.tl-sprint {
        border-color: rgba(252, 211, 77, 0.92);
        box-shadow: 0 0 18px rgba(245, 158, 11, 0.35);
      }
      .tl-joy-knob {
        width: 42%;
        height: 42%;
        border-radius: 50%;
        background: rgba(244, 246, 248, 0.88);
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.42);
        transform: translate3d(0px, 0px, 0px);
        will-change: transform;
      }
      .tl-right-cluster {
        position: absolute;
        right: calc(max(20px, env(safe-area-inset-right, 0px)) + 18px);
        bottom: calc(max(18px, env(safe-area-inset-bottom, 0px)) + 16px);
        width: 212px;
        height: 186px;
        pointer-events: none;
      }
      .tl-btn {
        position: absolute;
        width: 66px;
        height: 66px;
        border-radius: 50%;
        background: rgba(14, 16, 19, 0.56);
        border: 1.5px solid rgba(244, 246, 248, 0.32);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: #F4F6F8;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        pointer-events: auto;
        touch-action: none;
        cursor: pointer;
        transition: transform 0.08s ease, background 0.12s ease, border-color 0.12s ease;
      }
      .tl-btn.tl-pressed {
        transform: scale(0.92);
        background: rgba(34, 197, 94, 0.34);
        border-color: #6EE7B7;
      }
      .tl-btn[data-slot="secondary"] {
        right: 6px;
        bottom: 66px;
        width: 72px;
        height: 72px;
        border-color: rgba(245, 158, 11, 0.62);
      }
      .tl-btn[data-slot="secondary"].tl-pressed {
        background: rgba(245, 158, 11, 0.38);
        border-color: #FCD34D;
      }
      .tl-btn[data-slot="primary"] {
        right: 84px;
        bottom: 8px;
        width: 70px;
        height: 70px;
        border-color: rgba(110, 231, 183, 0.55);
      }
      .tl-btn[data-slot="tertiary"] {
        right: 92px;
        bottom: 94px;
        width: 62px;
        height: 62px;
      }
      .tl-btn[data-slot="sprint"] {
        right: 8px;
        bottom: 4px;
        width: 58px;
        height: 58px;
      }
      .tl-btn-label {
        font-size: 9.5px;
        font-weight: 700;
        letter-spacing: 0.06em;
        line-height: 1;
        color: #F4F6F8;
      }
      .tl-btn-ring {
        position: absolute;
        inset: -3px;
        width: calc(100% + 6px);
        height: calc(100% + 6px);
        transform: rotate(-90deg);
        pointer-events: none;
      }
      .tl-topbar {
        position: absolute;
        top: calc(max(12px, env(safe-area-inset-top, 0px)) + 6px);
        right: calc(max(14px, env(safe-area-inset-right, 0px)) + 10px);
        display: flex;
        align-items: center;
        gap: 8px;
        pointer-events: auto;
      }
      /* Phones in landscape: stack the pills so they clear the centred scoreboard. */
      @media (max-width: 1000px) {
        .tl-topbar { flex-direction: column; align-items: flex-end; gap: 6px; }
        .tl-topbar .tl-pill { height: 26px; }
      }
      .tl-pill {
        height: 30px;
        padding: 0 11px;
        border-radius: 999px;
        background: rgba(14, 16, 19, 0.62);
        border: 1px solid rgba(244, 246, 248, 0.22);
        color: #F4F6F8;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        cursor: pointer;
      }
      .tl-mode-badge {
        color: #6EE7B7;
      }
      .tl-mode-badge.tl-def {
        color: #FCD34D;
      }
    `;
    document.head.appendChild(this.styleEl);

    this.root = document.createElement('div');
    this.root.className = 'tl-hud';
    this.root.setAttribute('data-testid', 'touchline-mobile-hud');

    // Left virtual joystick zone
    this.leftZone = document.createElement('div');
    this.leftZone.className = 'tl-left-zone';
    this.leftZone.setAttribute('data-testid', 'touchline-joystick-zone');

    this.joyBase = document.createElement('div');
    this.joyBase.className = 'tl-joy-base';
    this.joyKnob = document.createElement('div');
    this.joyKnob.className = 'tl-joy-knob';
    this.joyBase.appendChild(this.joyKnob);
    this.leftZone.appendChild(this.joyBase);
    this.root.appendChild(this.leftZone);

    // Right ergonomic action cluster
    this.rightCluster = document.createElement('div');
    this.rightCluster.className = 'tl-right-cluster';
    this.rightCluster.setAttribute('data-testid', 'touchline-action-cluster');
    (['primary', 'secondary', 'tertiary', 'sprint'] as ActionSlotKey[]).forEach((slot) => {
      const refs = this.createActionButton(slot);
      this.buttons.set(slot, refs);
      this.rightCluster.appendChild(refs.el);
    });
    this.root.appendChild(this.rightCluster);

    // Top-right minimal HUD quick controls (Mode indicator, Joystick size, Camera elevation)
    const topBar = document.createElement('div');
    topBar.className = 'tl-topbar';

    const modePill = document.createElement('div');
    modePill.className = 'tl-pill';
    this.modeBadge = document.createElement('span');
    this.modeBadge.className = 'tl-mode-badge';
    this.modeBadge.textContent = L('ATTACK', 'HÜCUM');
    modePill.appendChild(this.modeBadge);

    this.sizeBtn = document.createElement('button');
    this.sizeBtn.type = 'button';
    this.sizeBtn.className = 'tl-pill';
    this.sizeBtn.setAttribute('data-testid', 'touchline-joystick-size-btn');
    this.sizeBtn.textContent = `${L('STICK', 'KOL')}: M`;
    this.sizeBtn.addEventListener('click', () => {
      const curIdx = this.sizeSteps.indexOf(this.input.getJoystickSize());
      const next = this.sizeSteps[(curIdx + 1) % this.sizeSteps.length]!;
      this.input.setJoystickSize(next);
      this.applyJoystickDiameter();
    });

    this.elevBtn = document.createElement('button');
    this.elevBtn.type = 'button';
    this.elevBtn.className = 'tl-pill';
    this.elevBtn.setAttribute('data-testid', 'touchline-camera-elev-btn');
    this.elevBtn.textContent = `${L('CAM', 'KAMERA')}: ${Math.round(this.cameraRig.getElevationDeg())}°`;
    this.elevBtn.addEventListener('click', () => {
      this.elevStepIdx = (this.elevStepIdx + 1) % this.elevSteps.length;
      const deg = this.elevSteps[this.elevStepIdx]!;
      this.cameraRig.setGameplayElevationDeg(deg, false);
      this.elevBtn.textContent = `${L('CAM', 'KAMERA')}: ${deg}°`;
    });

    topBar.append(modePill, this.sizeBtn, this.elevBtn);
    this.root.appendChild(topBar);
    this.container.appendChild(this.root);

    this.applyJoystickDiameter();
    this.syncActionLabels('attack');

    // Pointer listeners
    this.onLeftPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      const rect = this.leftZone.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      if (this.input.joystick.handlePointerDown(e.pointerId, e.clientX, e.clientY)) {
        const r = this.input.joystick.getRadiusPx();
        this.joyBase.style.left = `${Math.max(12, localX - r)}px`;
        this.joyBase.style.top = `${Math.max(12, localY - r)}px`;
        this.joyBase.style.bottom = 'auto';
      }
    };

    this.onWindowPointerMove = (e: PointerEvent) => {
      this.input.joystick.handlePointerMove(e.pointerId, e.clientX, e.clientY);
    };

    this.onWindowPointerUp = (e: PointerEvent) => {
      const now = performance.now();
      const releasedJoy = this.input.joystick.handlePointerUp(e.pointerId);
      if (releasedJoy) {
        this.resetJoystickAnchor();
      }
      this.input.actionPad.handlePointerUp(e.pointerId, now);
    };

    this.leftZone.addEventListener('pointerdown', this.onLeftPointerDown);
    window.addEventListener('pointermove', this.onWindowPointerMove);
    window.addEventListener('pointerup', this.onWindowPointerUp);
    window.addEventListener('pointercancel', this.onWindowPointerUp);
  }

  private createActionButton(slot: ActionSlotKey): ButtonDomRefs {
    const el = document.createElement('div');
    el.className = 'tl-btn';
    el.dataset.slot = slot;
    el.setAttribute('data-testid', `touchline-btn-${slot}`);

    // Charge ring SVG
    const ringSvg = document.createElementNS(SVG_NS, 'svg');
    ringSvg.setAttribute('class', 'tl-btn-ring');
    ringSvg.setAttribute('viewBox', '0 0 76 76');
    const ringEl = document.createElementNS(SVG_NS, 'circle');
    ringEl.setAttribute('cx', '38');
    ringEl.setAttribute('cy', '38');
    ringEl.setAttribute('r', '34');
    ringEl.setAttribute('fill', 'none');
    ringEl.setAttribute('stroke', '#F59E0B');
    ringEl.setAttribute('stroke-width', '3.5');
    ringEl.setAttribute('stroke-linecap', 'round');
    const circumference = 2 * Math.PI * 34;
    ringEl.setAttribute('stroke-dasharray', `${circumference.toFixed(1)}`);
    ringEl.setAttribute('stroke-dashoffset', `${circumference.toFixed(1)}`);
    ringSvg.appendChild(ringEl);
    el.appendChild(ringSvg);

    // Crisp vector action icon
    const iconSvg = document.createElementNS(SVG_NS, 'svg');
    iconSvg.setAttribute('width', '22');
    iconSvg.setAttribute('height', '22');
    iconSvg.setAttribute('viewBox', '0 0 24 24');
    iconSvg.setAttribute('fill', 'none');
    iconSvg.setAttribute('stroke', 'currentColor');
    iconSvg.setAttribute('stroke-width', '2.1');
    iconSvg.setAttribute('stroke-linecap', 'round');
    iconSvg.setAttribute('stroke-linejoin', 'round');
    const iconPathEl = document.createElementNS(SVG_NS, 'path');
    iconSvg.appendChild(iconPathEl);
    el.appendChild(iconSvg);

    const labelEl = document.createElement('span');
    labelEl.className = 'tl-btn-label';
    el.appendChild(labelEl);

    el.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      this.input.actionPad.handleSlotDown(slot, e.pointerId, performance.now());
    });

    return { slot, el, labelEl, iconPathEl, ringEl };
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.classList.toggle('tl-hidden', !visible);
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public syncVisuals(): void {
    if (!this.visible) return;

    const mode = this.input.getMode();
    if (mode !== this.lastMode) {
      this.syncActionLabels(mode);
      this.lastMode = mode;
    }
    this.applyJoystickDiameter();
    this.elevBtn.textContent = `${L('CAM', 'KAMERA')}: ${Math.round(this.cameraRig.getElevationDeg())}°`;

    // Joystick knob & sprint ring
    const joy = this.input.joystick.getState();
    this.joyBase.classList.toggle('tl-active', joy.active);
    this.joyBase.classList.toggle('tl-sprint', joy.sprintRingEngaged);
    this.joyKnob.style.transform = `translate3d(${joy.knobOffsetX.toFixed(1)}px, ${joy.knobOffsetY.toFixed(1)}px, 0px)`;

    // Buttons active press & live charge ring
    const active = this.input.actionPad.getActivePresses();
    const circumference = 2 * Math.PI * 34;
    for (const [slot, refs] of this.buttons.entries()) {
      const press = active.get(slot);
      refs.el.classList.toggle('tl-pressed', Boolean(press));
      const ratio = press?.chargeRatio ?? 0;
      const offset = circumference * (1 - ratio);
      refs.ringEl.setAttribute('stroke-dashoffset', offset.toFixed(1));
      refs.ringEl.setAttribute('stroke', ratio > 0.82 ? '#EF4444' : '#F59E0B');
    }
  }

  private syncActionLabels(mode: ControlMode): void {
    const descs = this.input.actionPad.getSlotDescriptors();
    for (const [slot, refs] of this.buttons.entries()) {
      const d = descs[slot];
      refs.labelEl.textContent = word(d.label);
      refs.iconPathEl.setAttribute('d', slotIconPath(d.action));
    }
    this.modeBadge.textContent = mode === 'attack' ? L('ATTACK', 'HÜCUM') : L('DEFENSE', 'SAVUNMA');
    this.modeBadge.classList.toggle('tl-def', mode === 'defense');
  }

  private applyJoystickDiameter(): void {
    const r = this.input.joystick.getRadiusPx();
    const d = r * 2;
    this.joyBase.style.width = `${d}px`;
    this.joyBase.style.height = `${d}px`;
    const tag = this.input.getJoystickSize().charAt(0).toUpperCase();
    this.sizeBtn.textContent = `${L('STICK', 'KOL')}: ${tag}`;
  }

  private resetJoystickAnchor(): void {
    this.joyBase.style.left = '';
    this.joyBase.style.top = '';
    this.joyBase.style.bottom = '';
  }

  public dispose(): void {
    this.leftZone.removeEventListener('pointerdown', this.onLeftPointerDown);
    window.removeEventListener('pointermove', this.onWindowPointerMove);
    window.removeEventListener('pointerup', this.onWindowPointerUp);
    window.removeEventListener('pointercancel', this.onWindowPointerUp);
    this.root.remove();
    this.styleEl.remove();
  }
}
