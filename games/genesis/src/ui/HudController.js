import { onay } from '../Onay.js';
import { ACTIONS } from '../brain/genesis04-core.js';

const fmt = (v, d = 2) => Number(v || 0).toFixed(d).replace('.', ',');
const pct = (v) => `${Math.round((v || 0) * 100)}%`;

const PHASE_LABELS = {
  idle: 'Hazır · Beklemede',
  approaching: 'Deney alanına yürüyor',
  aiming: 'Çömelip hedefi ölçüyor',
  rolling: 'Topu gözlemliyor',
  settling: 'Sonucu kaydediyor',
  recharging: 'Şarj istasyonunda',
};

export class HudController {
  constructor(app) {
    this.app = app;
    this.el = {};
    this._bindElements();
    this._bindControls();
    this._bindKeyboard();
  }

  _bindElements() {
    const ids = [
      'status-phase', 'status-controller', 'status-physics', 'status-fps',
      'energy-fill', 'energy-val', 'energy-state',
      'obs-front', 'obs-ball', 'obs-surface', 'obs-contact', 'obs-orient', 'obs-joints', 'obs-collisions',
      'act-force', 'act-goal', 'act-mode', 'act-reward', 'act-tag',
      'mem-stm', 'mem-ltm', 'mem-sleeps', 'mem-forgot',
      'perf-episodes', 'perf-fam', 'perf-unseen', 'perf-wm', 'perf-eps', 'perf-cur',
      'goal-slider', 'goal-val', 'time-slider', 'time-val', 'auto-day-toggle',
      'speed-select', 'quality-select', 'pause-btn', 'train-btn', 'test-btn', 'fast-btn', 'reset-btn',
      'mode-auto-btn', 'mode-manual-btn', 'door-btn', 'charger-btn', 'legacy-btn',
      'export-btn', 'import-btn', 'import-file', 'save-status',
      'net-canvas', 'bars-canvas', 'perf-canvas', 'radar-canvas',
      'fpv-hud', 'manual-hint', 'toggle-left', 'toggle-right', 'panel-left', 'panel-right',
    ];
    for (const id of ids) {
      this.el[id] = document.getElementById(id);
    }
    this.camButtons = Array.from(document.querySelectorAll('[data-cam]'));
  }

  _bindControls() {
    const { env, cameraRig, lighting, garden, motor, legacyModal } = this.app;

    // Collapsible sidebars for clean cinematic view
    this.el['toggle-left']?.addEventListener('click', () => {
      this.el['panel-left']?.classList.toggle('collapsed');
    });
    this.el['toggle-right']?.addEventListener('click', () => {
      this.el['panel-right']?.classList.toggle('collapsed');
    });

    // Camera switcher
    for (const btn of this.camButtons) {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.cam;
        cameraRig.setMode(mode);
        this.camButtons.forEach((b) => b.classList.toggle('active', b.dataset.cam === mode));
        if (this.el['fpv-hud']) {
          this.el['fpv-hud'].classList.toggle('visible', mode === 'fpv');
        }
      });
    }

    // Pause / Resume
    this.el['pause-btn']?.addEventListener('click', () => {
      this.app.paused = !this.app.paused;
      this.el['pause-btn'].innerHTML = this.app.paused ? '▶<span class="lbl21"> Devam Et</span>' : 'Ⅱ<span class="lbl21"> Duraklat</span>'; this.el['pause-btn'].setAttribute('aria-label', this.app.paused ? 'Devam et' : 'Duraklat');
      this.el['pause-btn'].classList.toggle('accent', this.app.paused);
    });

    // Simulation speed
    this.el['speed-select']?.addEventListener('change', (e) => {
      this.app.simSpeed = parseFloat(e.target.value) || 1;
    });

    // Adaptive graphics quality
    this.el['quality-select']?.addEventListener('change', (e) => {
      this.app.setQualityPreset(e.target.value);
    });

    // Autonomous / Manual modes
    this.el['mode-auto-btn']?.addEventListener('click', () => this._setControlMode('autonomous'));
    this.el['mode-manual-btn']?.addEventListener('click', () => this._setControlMode('manual'));

    // Goal slider
    this.el['goal-slider']?.addEventListener('input', (e) => {
      const g = parseFloat(e.target.value);
      env.setGoal(g);
      if (this.el['goal-val']) this.el['goal-val'].textContent = `${fmt(g)} m`;
      this.refreshAll(true);
    });

    // Time of day & Auto day/night cycle
    this.el['time-slider']?.addEventListener('input', (e) => {
      const h = parseFloat(e.target.value);
      lighting.setTimeOfDay(h);
      if (this.el['time-val']) this.el['time-val'].textContent = this._formatClock(h);
    });
    this.el['auto-day-toggle']?.addEventListener('change', (e) => {
      lighting.autoCycle = Boolean(e.target.checked);
    });

    // Experiment controls
    this.el['test-btn']?.addEventListener('click', () => {
      env.trainingActive = false;
      this._syncTrainButton();
      env.triggerSingleTestShot();
    });

    this.el['train-btn']?.addEventListener('click', () => {
      env.trainingActive = !env.trainingActive;
      if (env.trainingActive && motor.mode === 'manual') {
        this._setControlMode('autonomous');
      }
      this._syncTrainButton();
      if (env.trainingActive && env.phase === 'idle') {
        env.triggerSingleTrainShot();
      }
    });

    this.el['fast-btn']?.addEventListener('click', () => {
      env.trainingActive = false;
      this._syncTrainButton();
      env.runFastBatch(500);
      this._setSaveStatus('● +500 deneme tamamlandı ve kaydedildi');
      this.refreshAll(true);
    });

    this.el['reset-btn']?.addEventListener('click', async()=>{
      if (!(await onay('Öğrenilen tüm beyin ağırlıkları ve hafıza sıfırlansın mı?'))) return;
      env.trainingActive = false;
      this._syncTrainButton();
      env.reset({ resetBrain: true, seed: env.lab.seed, goal: env.currentGoal });
      env.saveState(true);
      this._setSaveStatus('● Beyin ve ortam sıfırlandı');
      this.refreshAll(true);
    });

    // World interactions
    this.el['door-btn']?.addEventListener('click', () => {
      const open = garden.toggleDoor();
      this.el['door-btn'].textContent = open ? 'Kapıyı Kapat' : 'Kapıyı Aç';
    });

    this.el['charger-btn']?.addEventListener('click', () => {
      env.trainingActive = false;
      this._syncTrainButton();
      this._setControlMode('autonomous');
      env.activeTrial = null;
      env.phase = 'recharging';
      motor.state = 'charging';
      motor.setWaypoint(garden.chargerPos);
    });

    // Original GENESIS-04 Lab Mode
    this.el['legacy-btn']?.addEventListener('click', () => {
      env.trainingActive = false;
      this._syncTrainButton();
      this.app.paused = true;
      legacyModal.open();
    });

    // Save / Load JSON (compatible with both GENESIS-04 and GENESIS-05 JSON!)
    this.el['export-btn']?.addEventListener('click', () => {
      const payload = env.saveState(true);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `genesis-06-durum-${env.lab.agent.n}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      this._setSaveStatus('● JSON dışa aktarıldı');
    });

    this.el['import-btn']?.addEventListener('click', () => this.el['import-file']?.click());
    this.el['import-file']?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        env.loadState(text);
        if (this.el['goal-slider']) this.el['goal-slider'].value = String(env.currentGoal);
        if (this.el['goal-val']) this.el['goal-val'].textContent = `${fmt(env.currentGoal)} m`;
        this._setSaveStatus(`● İçe aktarıldı (${env.lab.agent.n} deneme)`);
        this.refreshAll(true);
      } catch (err) {
        this._setSaveStatus(`İçe aktarma hatası: ${err.message}`);
      }
      e.target.value = '';
    });
  }

  _bindKeyboard() {
    const { motor, garden, cameraRig } = this.app;
    const onKey = (e, down) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') motor.keys.forward = down;
      if (k === 's' || k === 'arrowdown') motor.keys.backward = down;
      if (k === 'a' || k === 'arrowleft') motor.keys.left = down;
      if (k === 'd' || k === 'arrowright') motor.keys.right = down;
      if (k === 'c') motor.keys.crouch = down;

      if (!down) return;
      if (k === ' ') {
        if (e.target?.closest?.('button,summary,a,[role=log]')) return; // Aşama 39: odaktaki düğmeyi Boşluk çalıştırsın
        e.preventDefault();
        this.el['pause-btn']?.click();
      } else if (k === 'e') {
        const open = garden.toggleDoor();
        if (this.el['door-btn']) this.el['door-btn'].textContent = open ? 'Kapıyı Kapat' : 'Kapıyı Aç';
      } else if (k === '1') this._selectCam('cinematic', cameraRig);
      else if (k === '2') this._selectCam('orbit', cameraRig);
      else if (k === '3') this._selectCam('fpv', cameraRig);
      else if (k === '4') this._selectCam('topdown', cameraRig);
      else if (k === '5') this._selectCam('drone', cameraRig);
    };
    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));
  }

  _selectCam(mode, cameraRig) {
    cameraRig.setMode(mode);
    this.camButtons.forEach((b) => b.classList.toggle('active', b.dataset.cam === mode));
    if (this.el['fpv-hud']) this.el['fpv-hud'].classList.toggle('visible', mode === 'fpv');
  }

  _setControlMode(mode) {
    const { motor, env } = this.app;
    motor.setMode(mode);
    if (mode === 'manual') {
      if(env.activeTrial&&!env.activeTrial.launched)env.abortApproach();
      if(env.phase==='recharging')env.phase='idle';
      env.trainingActive = false;
      this._syncTrainButton();
    }
    this.el['mode-auto-btn']?.classList.toggle('active', mode === 'autonomous');
    this.el['mode-manual-btn']?.classList.toggle('active', mode === 'manual');
    this.el['manual-hint']?.classList.toggle('visible', mode === 'manual');
  }

  _syncTrainButton() {
    if (!this.el['train-btn']) return;
    const on = this.app.env.trainingActive;
    this.el['train-btn'].textContent = on ? '■ Eğitimi Durdur' : '▶ 3B Eğitimi Başlat';
    this.el['train-btn'].classList.toggle('active-run', on);
  }

  _setSaveStatus(msg) {
    if (this.el['save-status']) this.el['save-status'].textContent = msg;
  }

  _formatClock(h) {
    const hh = Math.floor(h) % 24;
    const mm = Math.floor((h - Math.floor(h)) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  refreshAll(redrawCharts = false) {
    const { env, lighting } = this.app;
    const st = env.getState();
    this._syncTrainButton();
    const logs=env.live;
    document.getElementById('live06').textContent=logs.length ?
      logs.filter(x=>x.hit).length+'/'+logs.length+' isabet · '+fmt(logs.reduce((z,x)=>z+Math.abs(x.goal-x.d),0)/logs.length)+' m hata' : 'Henüz atış yok';
    for(const id of ['goal-slider','test-btn','fast-btn']) if(this.el[id])this.el[id].disabled=!!env.activeTrial;
    
    const obs = env.observe();
    const A = env.lab.agent;
    const dec = env.lastDecision || A.greedy(env.currentGoal);

    // Status & System
    if (this.el['status-phase']) {
      this.el['status-phase'].textContent = st.mode === 'manual' ? 'Manuel Kontrol' : (PHASE_LABELS[st.phase] || st.phase);
    }
    if (this.el['status-controller']) this.el['status-controller'].textContent = st.controllerLabel;
    if (this.el['status-physics']) this.el['status-physics'].textContent = st.physicsBackend;
    if (this.el['status-fps']) this.el['status-fps'].textContent = `${Math.round(this.app.fps)} FPS · DPR ${this.app.currentDpr.toFixed(2)}`;

    // Energy
    const ePct = Math.max(0, Math.min(100, obs.energy.level));
    if (this.el['energy-fill']) {
      this.el['energy-fill'].style.width = `${ePct}%`;
      this.el['energy-fill'].style.background = ePct < 22 ? '#ff8b42' : '#67f0d4';
    }
    if (this.el['energy-val']) this.el['energy-val'].textContent = `%${Math.round(ePct)}`;
    if (this.el['energy-state']) this.el['energy-state'].textContent = obs.energy.charging ? 'Şarj oluyor' : 'Aktif tüketim';

    // Observations
    if (this.el['obs-front']) this.el['obs-front'].textContent = `${fmt(obs.distanceSensing.front)} m`;
    if (this.el['obs-ball']) this.el['obs-ball'].textContent = `${fmt(obs.distanceSensing.toExperimentBall)} m`;
    if (this.el['obs-surface']) this.el['obs-surface'].textContent = obs.groundContact.surface;
    if (this.el['obs-contact']) {
      const lf = obs.groundContact.leftFoot ? 'Sol ✓' : 'Sol ·';
      const rf = obs.groundContact.rightFoot ? 'Sağ ✓' : 'Sağ ·';
      this.el['obs-contact'].textContent = `${lf} / ${rf}`;
    }
    if (this.el['obs-orient']) {
      const [px, , pz] = obs.bodyOrientation.position;
      this.el['obs-orient'].textContent = `(${fmt(px, 1)}, ${fmt(pz, 1)}) · ${Math.round(obs.bodyOrientation.yawRad * 57.3)}°`;
    }
    if (this.el['obs-joints']) {
      const j = obs.jointPositions;
      this.el['obs-joints'].textContent = `Baş ${Math.round(j.headYaw * 57.3)}° · Diz ${Math.round(j.kneeR * 57.3)}°`;
    }
    if (this.el['obs-collisions']) {
      this.el['obs-collisions'].textContent = obs.collisions.length ? obs.collisions.map((c) => c.tag).join(', ') : 'Temas yok';
    }

    // Current Action
    if (this.el['act-force']) this.el['act-force'].textContent = `${fmt(ACTIONS[dec.ai])} N`;
    if (this.el['act-goal']) this.el['act-goal'].textContent = `${fmt(env.currentGoal)} m`;
    if (this.el['act-mode']) this.el['act-mode'].textContent = dec.mode || 'test';
    if (this.el['act-reward']) this.el['act-reward'].textContent = fmt(env.lastReward);
    if (this.el['act-tag']) this.el['act-tag'].textContent = env.lastShotTag;

    // Memory
    if (this.el['mem-stm']) this.el['mem-stm'].textContent = `${A.stm.length} / 24`;
    if (this.el['mem-ltm']) this.el['mem-ltm'].textContent = `${A.ltm.length} / 1200`;
    if (this.el['mem-sleeps']) this.el['mem-sleeps'].textContent = `${A.sleeps}`;
    if (this.el['mem-forgot']) this.el['mem-forgot'].textContent = `${A.forgot}`;

    // Real Learning Performance (from preserved GENESIS-04 Lab evaluations)
    const h = env.lab.hist[env.lab.hist.length - 1];
    if (this.el['perf-episodes']) this.el['perf-episodes'].textContent = `${A.n}`;
    if (this.el['perf-fam']) this.el['perf-fam'].textContent = `${Math.round(h.fam * 9)} / 9 (${pct(h.fam)})`;
    if (this.el['perf-unseen']) this.el['perf-unseen'].textContent = `${Math.round(h.un * 8)} / 8 (${pct(h.un)})`;
    if (this.el['perf-wm']) this.el['perf-wm'].textContent = `${fmt(h.wm)} m`;
    if (this.el['perf-eps']) this.el['perf-eps'].textContent = fmt(A.eps);
    if (this.el['perf-cur']) this.el['perf-cur'].textContent = fmt(A.rIntAvg);

    // Sync time display when auto cycle runs
    if (lighting.autoCycle && this.el['time-slider'] && this.el['time-val']) {
      this.el['time-slider'].value = lighting.timeOfDay.toFixed(1);
      this.el['time-val'].textContent = this._formatClock(lighting.timeOfDay);
    }

    this._drawRadar(obs.raycastVision);
    if (redrawCharts) {
      this._drawNet(A, dec);
      this._drawBars(A, dec);
      this._drawPerf(env.lab.hist);
    }
  }

  _fitCanvas(canvas, height) {
    if (!canvas) return null;
    const w = canvas.clientWidth || 260;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rw = Math.round(w * dpr);
    const rh = Math.round(height * dpr);
    if (canvas.width !== rw || canvas.height !== rh) {
      canvas.width = rw;
      canvas.height = rh;
    }
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, height);
    return { ctx, w, h: height };
  }

  _drawRadar(rays) {
    const f = this._fitCanvas(this.el['radar-canvas'], 72);
    if (!f) return;
    const { ctx, w, h } = f;
    const cx = w / 2;
    const cy = h - 8;
    const maxR = Math.min(w * 0.44, h - 14);

    ctx.strokeStyle = 'rgba(138, 218, 202, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, Math.PI, 0);
    ctx.arc(cx, cy, maxR * 0.5, Math.PI, 0);
    ctx.stroke();

    for (const r of rays) {
      const frac = Math.min(1, r.distance / 14);
      const ang = -Math.PI / 2 + r.angleRad;
      const ex = cx + Math.cos(ang) * maxR * frac;
      const ey = cy + Math.sin(ang) * maxR * frac;
      ctx.strokeStyle = r.hit ? 'rgba(103, 240, 212, 0.72)' : 'rgba(143, 169, 174, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      if (r.hit) {
        ctx.fillStyle = r.tag === 'experiment_ball' || r.tag === 'ball' ? '#ff8b42' : '#67f0d4';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawNet(A, dec) {
    const f = this._fitCanvas(this.el['net-canvas'], 132);
    if (!f) return;
    const { ctx, w, h } = f;
    const F = ACTIONS[dec.ai];
    const acts = A.q.forward([dec.g / 10, F / 10]);
    const S = A.q.sizes;
    const L = S.length;
    const px = (l) => 18 + ((w - 36) * l) / (L - 1);
    const py = (l, i) => (S[l] === 1 ? h / 2 : 10 + ((h - 20) * i) / (S[l] - 1));
    const col = (v, a) => (v >= 0 ? `rgba(103,240,212,${a})` : `rgba(255,139,66,${a})`);

    for (let l = 0; l < L - 1; l++) {
      const n = S[l], m = S[l + 1], W = A.q.W[l];
      for (let j = 0; j < m; j += 2) {
        for (let i = 0; i < n; i++) {
          const c = W[j * n + i] * acts[l][i];
          const a = Math.min(0.5, Math.abs(c) * 0.55);
          if (a < 0.03) continue;
          ctx.strokeStyle = col(c, a);
          ctx.lineWidth = 0.7 + Math.min(1.5, Math.abs(c));
          ctx.beginPath();
          ctx.moveTo(px(l), py(l, i));
          ctx.lineTo(px(l + 1), py(l + 1, j));
          ctx.stroke();
        }
      }
    }
    for (let l = 0; l < L; l++) {
      for (let i = 0; i < S[l]; i++) {
        const v = acts[l][i];
        const r = S[l] > 4 ? 2.4 : 5.2;
        ctx.fillStyle = col(v, 0.3 + 0.7 * Math.min(1, Math.abs(v)));
        ctx.beginPath();
        ctx.arc(px(l), py(l, i), r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#9bb3b8';
    ctx.font = '10px monospace';
    ctx.fillText(`Q=${fmt(acts[L - 1][0])}`, w - 58, 12);
  }

  _drawBars(A, dec) {
    const f = this._fitCanvas(this.el['bars-canvas'], 96);
    if (!f) return;
    const { ctx, w, h } = f;
    const n = ACTIONS.length;
    const bw = (w - 12) / n;
    const s = dec.score;
    const lo = Math.min(...s, -1);
    const hi = Math.max(...s, 1);
    const Y = (v) => h - 14 - ((h - 24) * (v - lo)) / (hi - lo);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(6, Y(0));
    ctx.lineTo(w - 6, Y(0));
    ctx.stroke();

    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i === dec.ai ? '#ffffff' : 'rgba(103,240,212,0.72)';
      const y0 = Y(0), y1 = Y(s[i]);
      ctx.fillRect(6 + i * bw + 0.6, Math.min(y0, y1), Math.max(1, bw - 1.2), Math.max(1, Math.abs(y1 - y0)));
    }

    ctx.strokeStyle = '#ff8b42';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    A.cur.forEach((c, i) => {
      const yy = h - 14 - ((h - 24) * Math.min(1.2, c)) / 1.2 * 0.4;
      if (i) ctx.lineTo(6 + (i + 0.5) * bw, yy);
      else ctx.moveTo(6 + (i + 0.5) * bw, yy);
    });
    ctx.stroke();
  }

  _drawPerf(H) {
    const f = this._fitCanvas(this.el['perf-canvas'], 96);
    if (!f) return;
    const { ctx, w, h } = f;
    const N = Math.max(1, H[H.length - 1].n);
    const X = (n) => 24 + ((w - 30) * n) / N;
    const Y = (v) => h - 14 - ((h - 22) * Math.min(1, Math.max(0, v)));

    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    for (const v of [0, 0.5, 1]) {
      ctx.beginPath();
      ctx.moveTo(X(0), Y(v));
      ctx.lineTo(X(N), Y(v));
      ctx.stroke();
    }
    const line = (fn, color, dash = []) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash(dash);
      ctx.beginPath();
      H.forEach((p, i) => {
        if (i) ctx.lineTo(X(p.n), Y(fn(p)));
        else ctx.moveTo(X(p.n), Y(fn(p)));
      });
      ctx.stroke();
      ctx.setLineDash([]);
    };
    line((p) => p.eps, '#8fa9ae', [3, 3]);
    line((p) => p.wm / 2, '#9fb6ff');
    line((p) => p.un, '#ff8b42');
    line((p) => p.fam, '#67f0d4');
  }
}
