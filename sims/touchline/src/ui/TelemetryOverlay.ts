import { EventBus, GameEventMap, GameStateId, PerformanceSnapshot } from '../core/EventBus';

export class TelemetryOverlay {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  // Developer overlay: hidden for players, shown with ?debug, localStorage touchline.debug=1, or ` / F3.
  private visible = TelemetryOverlay.debugRequested();
  private unsubscribers: Array<() => void> = [];
  private currentState: GameStateId = 'Boot';
  private webgl2 = false;
  private keyHandler: (e: KeyboardEvent) => void;

  constructor(container: HTMLElement, bus: EventBus<GameEventMap>) {
    this.root = document.createElement('div');
    this.root.id = 'touchline-telemetry';
    Object.assign(this.root.style, {
      position: 'fixed',
      top: '56px',
      left: '12px',
      zIndex: '1000',
      padding: '10px 14px',
      background: 'rgba(14, 16, 19, 0.84)',
      border: '1px solid rgba(34, 197, 94, 0.35)',
      borderRadius: '8px',
      color: '#F4F6F8',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      fontSize: '12px',
      lineHeight: '1.5',
      pointerEvents: 'none',
      backdropFilter: 'blur(8px)',
      minWidth: '225px',
    });

    this.body = document.createElement('div');
    this.body.textContent = 'TOUCHLINE. · Booting...';
    this.root.appendChild(this.body);
    container.appendChild(this.root);

    this.unsubscribers.push(
      bus.on('state:changed', ({ to }) => {
        this.currentState = to;
      }),
      bus.on('engine:ready', ({ webgl2 }) => {
        this.webgl2 = webgl2;
      }),
      bus.on('perf:sample', (sample) => {
        this.renderSample(sample);
      })
    );

    this.keyHandler = (e: KeyboardEvent) => {
      if (e.key === '`' || e.key === 'F3') {
        this.setVisible(!this.visible);
      }
    };
    window.addEventListener('keydown', this.keyHandler);
    this.setVisible(this.visible);
  }

  private static debugRequested(): boolean {
    try {
      return /[?&]debug\b/.test(window.location.search) || window.localStorage.getItem('touchline.debug') === '1';
    } catch {
      return false;
    }
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.style.display = visible ? 'block' : 'none';
  }

  private renderSample(s: PerformanceSnapshot): void {
    if (!this.visible) return;
    const fpsColor = s.fps >= 55 ? '#6EE7B7' : s.fps >= 28 ? '#FCD34D' : '#F87171';
    const presetTag = s.presetId ? `${s.presetId} · ${(s.dynamicScale ?? 1).toFixed(2)}×` : this.currentState;
    this.body.innerHTML = [
      `<div style="font-weight:700;letter-spacing:0.06em;margin-bottom:4px;color:#F4F6F8;">TOUCHLINE<span style="color:#22C55E;">.</span> <span style="color:#9AA4B2;font-weight:400;">v1.0 · ${presetTag}</span></div>`,
      `<div>FPS: <strong style="color:${fpsColor}">${s.fps.toFixed(1)}</strong> · ${s.frameTimeMs.toFixed(2)} ms (p95 ${s.p95FrameTimeMs.toFixed(2)})</div>`,
      `<div>Steps: ${s.logicStepsLastFrame}L / ${s.physicsStepsLastFrame}P · ${this.webgl2 ? 'WebGL2' : 'WebGL1'}</div>`,
      `<div>Draw: ${s.drawCalls} calls · ${s.triangles} tris</div>`,
      `<div>GPU Mem: ${s.geometries} geo · ${s.textures} tex</div>`,
    ].join('');
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.keyHandler);
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.root.remove();
  }
}
