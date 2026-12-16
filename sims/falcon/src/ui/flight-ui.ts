import type { Session } from '../game/session';
import type { MissionResult, MissionRunner } from '../game/missions';
import { debriefHtml, helpHtml, overlay } from './menu';

export interface FlightUiHandlers { restart(): void; exit(): void }

/**
 * In-flight interface around a Session + MissionRunner: pause menu, key help, replay transport
 * (scrub / slow motion), photo mode panel and the end-of-flight debrief.
 */
export class FlightUi {
  private modal: HTMLDivElement | null = null;
  private bar: HTMLDivElement | null = null;
  private photoPanel: HTMLDivElement | null = null;
  private crashT = 0;
  private photoSaved = { exposure: 1, sat: 1, vignette: 0.22 };
  private frameFn = (dt: number) => this.frame(dt);
  private wasPaused = false;
  private ended = false;

  constructor(readonly s: Session, readonly runner: MissionRunner, private h: FlightUiHandlers) {
    s.onFrame.push(this.frameFn);
    runner.onEnd = (r) => this.debrief(r);
    const tip = document.createElement('div');
    tip.className = 'toast';
    tip.innerHTML = (runner.combat ? '<kbd>X</kbd>/<kbd>Enter</kbd> fire missile · <kbd>T</kbd> target · <kbd>R</kbd> gun/missile · <kbd>Z</kbd> flares<br>' : '') + '<kbd>Esc</kbd> menu · <kbd>/</kbd> keys · <kbd>`</kbd> replay · <kbd>O</kbd> photo · <kbd>C</kbd> camera';
    s.ui.appendChild(tip);
    setTimeout(() => tip.classList.add('out'), 11000);
    setTimeout(() => tip.remove(), 12000);
  }

  dispose(): void {
    this.s.onFrame = this.s.onFrame.filter((f) => f !== this.frameFn);
    this.modal?.remove(); this.bar?.remove(); this.photoPanel?.remove();
    document.body.classList.remove('letterbox');
  }

  private frame(dt: number): void {
    const s = this.s, inp = s.input;
    if (inp.take('menu')) {
      if (this.photoPanel) this.togglePhoto();
      else if (s.replay.active) this.toggleReplay();
      else if (this.modal && !this.ended) this.closeModal();
      else if (!this.modal) this.pauseMenu();
    }
    if (inp.take('help') && !this.modal) this.help();
    if (inp.take('replay') && !this.modal) this.toggleReplay();
    if (inp.take('photo') && !this.modal) this.togglePhoto();
    if (this.bar && s.replay.active) {
      const r = this.bar.querySelector<HTMLInputElement>('input[type=range]')!;
      if (document.activeElement !== r) { r.max = String(s.replay.duration); r.value = String(s.replay.t); }
      this.bar.querySelector('.rt')!.textContent = `${fmt(s.replay.t - s.replay.duration)}`;
      this.bar.querySelector<HTMLElement>('[data-rp]')!.textContent = s.replay.playing ? '❚❚' : '▶';
    }
    // free flight has no failure state: after a crash, offer the debrief
    if (s.ac.damage.crashed && this.runner.status === 'free' && !s.replay.active) {
      this.crashT += dt;
      if (this.crashT > 4 && !this.ended) { this.runner.reason = s.ac.damage.crashReason || 'Aircraft destroyed'; this.runner.finish(); }
    }
  }

  private closeModal(): void { this.modal?.remove(); this.modal = null; this.s.paused = this.wasPaused; }
  private openModal(html: string, cls = ''): HTMLDivElement {
    this.modal?.remove();
    if (!this.modal) this.wasPaused = this.s.paused;
    this.s.paused = true;
    this.modal = overlay(this.s.ui, html, cls);
    return this.modal;
  }

  private pauseMenu(): void {
    const d = this.openModal(`
      <h2>PAUSED</h2><div class="sub">${this.runner.def.title}</div>
      <div class="col">
        <button data-a="resume">Resume</button>
        <button data-a="replay">Instant replay</button>
        <button data-a="photo">Photo mode</button>
        <button data-a="help">Keys &amp; controls</button>
        <button data-a="restart">Restart</button>
        <button data-a="end">End flight &amp; debrief</button>
        <button data-a="quit" class="ghost">Quit to menu</button>
      </div>`, 'pause');
    d.querySelectorAll<HTMLElement>('[data-a]').forEach((b) => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'resume') this.closeModal();
      else if (a === 'replay') { this.closeModal(); this.toggleReplay(); }
      else if (a === 'photo') { this.closeModal(); this.togglePhoto(); }
      else if (a === 'help') this.help();
      else if (a === 'restart') this.h.restart();
      else if (a === 'end') { this.closeModal(); this.runner.finish(); }
      else if (a === 'quit') { this.runner.dispose(); this.h.exit(); }
    });
  }

  private help(): void {
    const d = this.openModal(helpHtml(), 'help');
    d.querySelector<HTMLElement>('[data-close]')!.onclick = () => this.closeModal();
  }

  private debrief(r: MissionResult): void {
    this.ended = true;
    if (this.s.replay.active) this.toggleReplay();
    if (this.photoPanel) this.togglePhoto();
    const d = this.openModal(debriefHtml(r), 'debrief');
    d.querySelector<HTMLElement>('[data-retry]')!.onclick = () => this.h.restart();
    d.querySelector<HTMLElement>('[data-menu]')!.onclick = () => this.h.exit();
  }

  toggleReplay(): void {
    const s = this.s;
    if (s.replay.active) {
      s.replay.end(s.ac); this.bar?.remove(); this.bar = null;
      return;
    }
    if (!s.replay.begin(s.ac)) { this.runner.msg('REPLAY — fly a little longer first', 2.5); return; }
    s.rig.setMode('flyby', s.camTarget());
    const b = this.bar = document.createElement('div');
    b.className = 'replaybar';
    b.innerHTML = `<span class="tag">● REPLAY</span><button data-rp>❚❚</button>
      <input type="range" min="0" step="0.01" max="${s.replay.duration}" value="${s.replay.t}">
      <span class="rt"></span>
      <span class="speeds">${[0.1, 0.25, 0.5, 1, 2].map((v) => `<button data-sp="${v}" class="${v === 1 ? 'on' : ''}">${v}×</button>`).join('')}</span>
      <button data-cam>Camera (C)</button><button data-x>Exit</button>`;
    s.ui.appendChild(b);
    s.replay.speed = 1;
    const r = b.querySelector<HTMLInputElement>('input')!;
    r.oninput = () => { s.replay.t = +r.value; };
    b.querySelector<HTMLElement>('[data-rp]')!.onclick = () => { if (!s.replay.playing && s.replay.t >= s.replay.duration - 0.05) s.replay.t = 0; s.replay.playing = !s.replay.playing; };
    b.querySelectorAll<HTMLElement>('[data-sp]').forEach((e) => e.onclick = () => { s.replay.speed = +e.dataset.sp!; b.querySelectorAll('[data-sp]').forEach((x) => x.classList.toggle('on', x === e)); });
    b.querySelector<HTMLElement>('[data-cam]')!.onclick = () => s.rig.next(s.camTarget());
    b.querySelector<HTMLElement>('[data-x]')!.onclick = () => this.toggleReplay();
  }

  togglePhoto(): void {
    const s = this.s, gu = s.post.grade.uniforms;
    if (this.photoPanel) {
      s.photo = false; this.photoPanel.remove(); this.photoPanel = null;
      gu.uExposure.value = this.photoSaved.exposure; gu.uSat.value = this.photoSaved.sat; gu.uVignette.value = this.photoSaved.vignette;
      document.body.classList.remove('letterbox');
      return;
    }
    this.photoSaved = { exposure: gu.uExposure.value, sat: gu.uSat.value, vignette: gu.uVignette.value };
    s.photo = true;
    if (s.rig.mode === 'cockpit') s.rig.setMode('orbit', s.camTarget());
    const p = this.photoPanel = document.createElement('div');
    p.className = 'photopanel';
    const sl = (k: string, label: string, min: number, max: number, step: number, v: number) => `<label>${label}<input type="range" data-p="${k}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
    p.innerHTML = `<h3>PHOTO MODE</h3>
      ${sl('fov', 'Field of view', 10, 90, 1, s.rig.fov)}
      ${sl('exp', 'Exposure', 0.4, 2, 0.02, gu.uExposure.value)}
      ${sl('sat', 'Saturation', 0, 1.6, 0.02, gu.uSat.value)}
      ${sl('vig', 'Vignette', 0, 0.8, 0.02, gu.uVignette.value)}
      ${sl('tod', 'Time of day', 0, 23.9, 0.05, s.sky.state.timeOfDay)}
      <label class="row"><input type="checkbox" data-p="lb"> Cinematic letterbox</label>
      <div class="hint">Drag to orbit · C cycles cameras · F6 free camera (W/S/A/D move, Q/E height) · [ ] zoom</div>
      <div class="btns"><button data-shot>Save picture</button><button data-x>Exit</button></div>`;
    s.ui.appendChild(p);
    p.querySelectorAll<HTMLInputElement>('[data-p]').forEach((i) => i.oninput = () => {
      const v = +i.value;
      switch (i.dataset.p) {
        case 'fov': s.rig.fov = v; break;
        case 'exp': gu.uExposure.value = v; break;
        case 'sat': gu.uSat.value = v; break;
        case 'vig': gu.uVignette.value = v; break;
        case 'tod': s.sky.state.timeOfDay = v; break;
        case 'lb': document.body.classList.toggle('letterbox', i.checked); break;
      }
    });
    p.querySelector<HTMLElement>('[data-shot]')!.onclick = () => this.capture();
    p.querySelector<HTMLElement>('[data-x]')!.onclick = () => this.togglePhoto();
  }

  /** Render a frame and read it back in the same task (no preserveDrawingBuffer needed). */
  capture(): void {
    const s = this.s;
    s.frame();
    s.canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `falcon-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }
}

function fmt(t: number): string { const a = Math.abs(t); return `${t < 0 ? '−' : ''}${Math.floor(a / 60)}:${Math.floor(a % 60).toString().padStart(2, '0')}`; }
