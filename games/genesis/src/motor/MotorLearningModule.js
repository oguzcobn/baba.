import { onay } from '../Onay.js';
import {Coach20} from './Coach20.js';
import {Memory19} from './Memory19.js';
import {Angle18} from './Angle18.js';
import {Replay17} from './Replay17.js';
import {World16} from './World16.js';
import {Survey} from './Survey.js';
import weights from './weights.js';
import * as THREE from 'three';
import {
  ActorCritic, NavSim, RNG, LEVELS, RAY_ANGLES, RAY_MAX, BODY, EXPLORE_CELLS_GOAL, EXPLORE_COLL_MAX,
  encodeObs, decodeAction, commandToWorld, castRay2D, reachable,
} from './MotorCore.js';
import { createMotorRunner } from './motor-runner.js';

const STORE = 'genesis.motor.v1';
const STORE_LIVE = 'genesis.motor.live.v1';
const LEARNED_LABEL = 'Öğrenilmiş Navigasyon Politikası · PPO aktör-eleştirmen (bacak animasyonu prosedürel)';
const fmt = (v, d = 2) => Number(v || 0).toFixed(d).replace('.', ',');
const pct = (v) => (v === null || v === undefined ? '—' : `%${Math.round(v * 100)}`);
const STATIC_TAGS = new Set(['wall', 'facility', 'obstacle', 'charger', 'door']);

/**
 * MotorLearningModule — GEN-01 için bağımsız lokomosyon (navigasyon) öğrenme modülü.
 * Mevcut GENESIS-04 top-kuvveti beyninden tamamen ayrıdır; ona dokunmaz.
 * - Eğitim: Web Worker içinde başsız 2B kinematik simülasyon (PPO).
 * - Canlı test: gerçek 3B sahnede, GENESIS_API.setLocomotionPolicy üzerinden.
 */
export class MotorLearningModule {
  constructor(app) {
    this.app = app;
    this.summary = null;
    this.livePolicy = null; this._policyIter = -1;
    this.test = null; this.liveSeed = 1;
    this.liveResults = this._loadLive();
    this.layout = this._extractLayout();
    this.workerMode = 'Web Worker';
    this.bench = null;
    this._buildMarker();
    this._buildUI();
    this._startRunner();
    this.navigator=ActorCritic.from(weights);
    this.world=new World16();
    try{this.world=new World16(JSON.parse(localStorage.getItem('genesis.world16')||'{}'))}catch{}
    this.replay=new Replay17();
    try{this.replay=new Replay17(JSON.parse(localStorage.getItem('genesis.replay17')||'[]'))}catch{}
    const byId=id=>document.getElementById(id);
    this.coach=new Coach20();
    try{this.coach=new Coach20(JSON.parse(localStorage.getItem('genesis.coach20')||'[]'))}catch{}
    byId('coach20').onchange=()=>{if(byId('coach20').checked)byId('world16').checked=true};
    byId('clear20').onclick=async()=>{
      if(this.test?.survey||!(await onay('Sadece Aşama 20 değerlendirmeleri silinsin mi?')))return;
      this.coach=new Coach20();this.saveMap();this.drawMap();
    };
    this.memory19=new Memory19();
    try{this.memory19=new Memory19(JSON.parse(localStorage.getItem('genesis.memory19')||'{}'))}catch{}
    byId('memory19').onchange=()=>{if(byId('memory19').checked)byId('world16').checked=true};
    byId('clear19').onclick=async()=>{
      if(this.test?.survey||!(await onay('Yalnızca Aşama 19 uzun süreli hafızası silinsin mi?')))return;
      this.memory19=new Memory19();this.saveMap();this.drawMap();
    };
    let past=[];
    try{past=JSON.parse(localStorage.getItem('genesis.angle18')||'[]')}catch{}
    this.lab=new Angle18(this.navigator,this.layout,past);
    byId('clear18').onclick=async()=>{
      if(this.test?.survey||!(await onay('Yalnızca açı deneyleri silinsin mi?')))return;
      this.lab=new Angle18(this.navigator,this.layout);this.saveMap();this.drawMap();
    };
    const refreshReplay=()=>{
      byId('summary17').textContent=this.replay.report();
      byId('view17').hidden=!this.replay.items.length;
      this.replay.draw(byId('canvas17'),byId('caption17'));
    };
    this.refreshReplay=refreshReplay;
    byId('replay17').onchange=()=>{if(byId('replay17').checked)byId('world16').checked=true};
    byId('world16').onchange=()=>{if(!byId('world16').checked)byId('coach20').checked=byId('memory19').checked=byId('replay17').checked=false};
    for(const [id,step] of [['prev17',-1],['next17',1]])byId(id).onclick=()=>{
      const n=this.replay.items.length;
      if(n){this.replay.index=(this.replay.index+step+n)%n;refreshReplay()}
    };
    byId('clear17').onclick=async()=>{
      if(this.test?.survey||!(await onay('Sadece yeniden oynatma kayıtları silinsin mi?')))return;
      this.replay=new Replay17();this.saveMap();refreshReplay();
    };
    refreshReplay();
    document.getElementById('forget16').onclick=async()=>{
      if(this.test?.survey||!(await onay('Yalnızca hareket tahminleri ve hata geçmişi silinsin mi?')))return;
      this.world=new World16();this.saveMap();
    };
    this.map=new Survey();
    try {this.map=new Survey(JSON.parse(localStorage.getItem('genesis.map8')||'[]'))}catch{}
    const go=document.getElementById('go8');
    go.onclick=()=>{
      if(this.test?.survey){this.stopTest();return}
      if(this.app.sensors.energy<20){this.status8='Önce şarj et';return}
      this.app.hud._setControlMode('autonomous');
      this.startTest(7,true);
    };
    document.getElementById('clear8').onclick=async()=>{
      if(this.test?.survey||!(await onay('Ziyaret haritası silinsin mi?')))return;
      this.map=new Survey();this.status8='Harita temizlendi';this.saveMap()
    };
    for(const id of ['test-btn','train-btn','charger-btn','mode-manual-btn','reset-btn','legacy-btn','import-btn','fast-btn']){
      document.getElementById(id)?.addEventListener('click',()=>this.stopTest(false),true)
    }
    window.addEventListener('pagehide',()=>this.saveMap());
  }
  saveMap(){
    try{localStorage.setItem('genesis.coach20',JSON.stringify(this.coach.rows))}catch{this.temporary=true}
    try{localStorage.setItem('genesis.memory19',JSON.stringify({rows:this.memory19.rows}))}catch{this.temporary=true}
    try{localStorage.setItem('genesis.angle18',JSON.stringify(this.lab.history))}catch{this.temporary=true}
    try{localStorage.setItem('genesis.replay17',JSON.stringify(this.replay.rows))}catch{this.temporary=true}
    try{localStorage.setItem('genesis.world16',JSON.stringify({bins:this.world.bins}))}catch{this.temporary=true}
    try{localStorage.setItem('genesis.map8',JSON.stringify([...this.map.visits]))}catch{this.temporary=true}
  }
  drawMap(){
    const t=this.test?.survey?this.test:null, ctx=document.getElementById('map8').getContext('2d');
    ctx.fillStyle='#0b1921';ctx.fillRect(0,0,280,280);
    for(let i=0;i<784;i++){
      let n=this.map.visits.get(i);
      ctx.fillStyle=n?(n>1?'#2a9389':'#70e6cc'):'#162b36';ctx.fillRect(i%28*10,Math.floor(i/28)*10,9,9)
    }
    const dot=(p,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(140+p.x*10,140+p.z*10,7,0,Math.PI*2);ctx.fill()};
    const toggle=document.getElementById('curious15');
    toggle.disabled=!!t;
    const info=document.getElementById('reason15');
    const msg=t?this.map.explain():this.map.curious?'Son tur · '+this.map.explain(true):'İlk ziyaret 1 puan getirir. Aynı hücreye her dönüşte kazanılan puan azalır.';
    if(info.textContent!==msg)info.textContent=msg;
    document.getElementById('lab18').disabled=document.getElementById('clear18').disabled=!!t;
    const output=document.getElementById('report18'),text=this.lab.report();
    if(output.textContent!==text)output.textContent=text;
    document.getElementById('memory19').disabled=document.getElementById('clear19').disabled=!!t;
    const readout=document.getElementById('report19'),msg19=this.memory19.report();
    if(readout.textContent!==msg19)readout.textContent=msg19;
    document.getElementById('coach20').disabled=document.getElementById('clear20').disabled=!!t;
    const panel=document.getElementById('report20'),report20=this.coach.report(!!this.map.training);
    if(panel.textContent!==report20)panel.textContent=report20;
    const hist=document.getElementById('history20');
    const list=this.coach.rows.slice(-5).reverse().map((r,i)=>[i?'−'+i:'Son',r.cells,r.coll,r.error===null?'—':Math.round(r.error*100)].join('  ·  ')).join('\n')||'Tamamlanan tur yok.';
    if(hist.textContent!==list)hist.textContent=list;
    const enabled=document.getElementById('world16');
    document.getElementById('replay17').disabled=document.getElementById('clear17').disabled=!!t;
    enabled.disabled=document.getElementById('forget16').disabled=!!t;
    const report=document.getElementById('report16');
    const summary=(t&&this.map.world?this.map.forecastText()+' ':'')+this.world.report();
    if(report.textContent!==summary)report.textContent=summary;
    if(t&&this.map.world&&this.map.options.length){
      const a=this.map.options[0].forecast,alt=this.map.alternative;
      if(alt){
       ctx.strokeStyle='#b29eff';ctx.beginPath();ctx.moveTo(140+a.x0*10,140+a.z0*10);
       ctx.lineTo(140+alt.x*10,140+alt.z*10);ctx.stroke();
      }
      if(this.map.pending){
       ctx.strokeStyle='#75cbff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(140+a.x*10,140+a.z*10,5,0,Math.PI*2);ctx.stroke();ctx.lineWidth=1;
      }
    }
    if(t?.target&&(this.map.curious||this.map.world)){
      ctx.strokeStyle='#ffb875';ctx.setLineDash([3,3]);ctx.beginPath();
      ctx.moveTo(140+this.app.robot.position.x*10,140+this.app.robot.position.z*10);
      ctx.lineTo(140+t.target.x*10,140+t.target.z*10);ctx.stroke();ctx.setLineDash([]);
    }
    if(t?.target)dot(t.target,'#ff8b42');dot(this.app.robot.position,'white');
    document.getElementById('area8').textContent=this.map.visits.size+' m²';
    document.getElementById('go8').textContent=t?'Keşfi durdur':'Keşfi başlat';
    document.getElementById('clear8').disabled=!!t;
    document.getElementById('stat8').textContent=(t?Math.ceil(Math.max(0,30-t.t))+' sn · +'+(this.map.visits.size-this.map.start)+' yeni hücre':this.status8||'30 sn · Hazır PPO modeli')+(this.temporary?' · Kayıt kapalı':'');
  }

  /* ---------- Bahçe ayak izleri (yalnızca ortam/simülasyon tarafı; politikaya verilmez) ---------- */
  _extractLayout() {
    const g = this.app.garden;
    const obstacles = g.walkableObstacles.map((o) => ({ ...o }));
    obstacles.push({ type: 'box', minX: g.chargerPos.x - 1.07, maxX: g.chargerPos.x - 0.63, minZ: g.chargerPos.z - 0.18, maxZ: g.chargerPos.z + 0.18 });
    const balls = [{ x: g.laneOrigin.x, z: g.laneOrigin.z }, { x: 1.2, z: 3.6 }, { x: -1.8, z: 5.2 }];
    return { obstacles, charger: { x: g.chargerPos.x, z: g.chargerPos.z }, balls };
  }

  /* ---------- Worker / yedek yürütücü ---------- */
  _startRunner() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { saved = null; }
    const onMsg = (m) => this._onRunner(m);
    try {
      this.worker = new Worker(new URL('./motor-worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e) => onMsg(e.data);
      this.worker.onerror = (e) => { console.warn('Motor Worker hatası, ana iş parçacığına geçiliyor', e); this._fallback(saved, onMsg); };
      this.send = (m) => this.worker.postMessage(m);
    } catch (err) {
      this._fallback(saved, onMsg); return;
    }
    this.send({ cmd: 'init', state: saved, seed: 7, garden: this.layout });
  }
  _fallback(saved, onMsg) {
    if (this._fallbackOn) return; this._fallbackOn = true;
    try { this.worker?.terminate(); } catch { /* yok */ }
    this.workerMode = 'Ana iş parçacığı (Worker kullanılamadı)';
    const handle = createMotorRunner((m) => setTimeout(() => onMsg(m), 0));
    this.send = (m) => setTimeout(() => handle(m), 0);
    this.send({ cmd: 'init', state: saved, seed: 7, garden: this.layout });
  }
  _onRunner(m) {
    if (m.type === 'ready' || m.type === 'progress') { this.summary = m.summary; if (m.ms) this.lastIterMs = m.ms; this._refreshPolicy(); this.refreshUI(true); }
    else if (m.type === 'snapshot') this._persist(m.state);
    else if (m.type === 'benchProgress') this._setNote(`Tekrarlanabilir test: Seviye ${m.level} / 7 ölçüldü…`);
    else if (m.type === 'benchmark') { this.bench = m; this._renderBench(); this._setNote('Tekrarlanabilir test tamamlandı.'); }
    else if (m.type === 'exportState') this._download(m.state);
    else if (m.type === 'error' || m.type === 'warn') this._setNote(`${m.type === 'error' ? 'Hata' : 'Uyarı'}: ${m.message}`);
  }
  _persist(state) {
    this._lastState = state;
    if (this._wantExport) { this._wantExport = false; this._download(state); }
    try { localStorage.setItem(STORE, JSON.stringify(state)); this._saveMsg = '● Motor ağırlıkları tarayıcıya kaydedildi'; }
    catch {
      try { localStorage.setItem(STORE, JSON.stringify({ ...state, checkpoints: [] })); this._saveMsg = '● Kaydedildi (yer azlığından kontrol noktaları hariç)'; }
      catch { this._saveMsg = 'Tarayıcı kaydı başarısız · JSON dışa aktarmayı kullan'; }
    }
  }
  _refreshPolicy() {
    if (!this.summary?.policy || this._policyIter === this.summary.iter && this._policySeed === this.summary.seed && !this._forcePolicy) return;
    try { this.livePolicy = ActorCritic.from(this.summary.policy); this._policyIter = this.summary.iter; this._policySeed = this.summary.seed; this._forcePolicy = false; }
    catch (e) { this._setNote('Politika okunamadı: ' + e.message); }
  }

  /* ---------- Kontroller ---------- */
  startTraining(fast = false) { this.stopTest(false); this.send({ cmd: 'run', mode: fast ? 'fast' : 'normal' }); }
  pause() { this.send({ cmd: 'pause' }); }
  restoreBest() { this._forcePolicy = true; this.send({ cmd: 'restoreBest' }); }
  async reset() {
    if (!(await onay('Motor öğrenme ağırlıkları, kontrol noktaları ve en iyi politika silinsin mi? (Top beyni etkilenmez.)'))) return;
    this.stopTest(false); this._forcePolicy = true;
    const seed = Math.max(1, parseInt(this.ui.seed.value, 10) || 7);
    this.liveResults = []; this._saveLive();
    this.send({ cmd: 'reset', seed });
  }
  benchmark() { this._setNote('Tekrarlanabilir test başladı (7 seviye × 30 bölüm, önce ve sonra)…'); this.send({ cmd: 'benchmark', episodes: 30 }); }
  exportJSON() { this._wantExport = true; this.send({ cmd: 'snapshot' }); }
  _download(state) {
    const payload = { ...state, liveTests: this.liveResults };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `genesis-07-motor-iter${state.iter}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this._setNote('Motor öğrenme durumu JSON olarak dışa aktarıldı.');
  }
  async importJSON(file) {
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== 'GENESIS-07-MOTOR') throw new Error('Bu dosya bir GENESIS-07 motor kaydı değil');
      this.stopTest(false); this._forcePolicy = true;
      if (Array.isArray(data.liveTests)) { this.liveResults = data.liveTests.slice(-30); this._saveLive(); }
      this.send({ cmd: 'import', state: data });
      this._setNote('İçe aktarılıyor…');
    } catch (e) { this._setNote('İçe aktarma hatası: ' + e.message); }
  }
  useProcedural() { this.stopTest(false); window.GENESIS_API.setLocomotionPolicy(null); this._setNote('Prosedürel hareket denetleyicisi etkin (yedek mod).'); }

  /* ---------- Canlı 3B test ---------- */
  startTest(level,survey=false,voice=null) {
    if (!voice&&!survey&&!this.livePolicy) return this._setNote('Henüz politika yok.');
    this.stopTest(false);
    const { env, robot, motor } = this.app;
    env.trainingActive = false; env.activeTrial = null; env.phase = 'idle'; this.app.hud?._syncTrainButton?.();
    motor.setWaypoint(null);
    const L = LEVELS[level], rng = new RNG(1000 + this.liveSeed++);
    let target = null, kind = 'point';
    const sx = robot.position.x, sz = robot.position.z;
    if (level === 4) {
      // Hedef sensörü en yakın değil, ≥2 m uzaktaki bir turuncu topa kilitlenir (yanında başlamak testi anlamsızlaştırır)
      kind = 'ball';
      const g = this.app.garden, ids = [g.experimentBallId, ...(g.extraBallIds || [])];
      this.ballId = voice?.id || ids.find((id) => { const st = this.app.physics.getBodyState(id); return st && st.pos.y < 0.35 && Math.hypot(st.pos.x - sx, st.pos.z - sz) >= 2; });
      if (!this.ballId) return this._setNote('GEN-01\'in en az 2 m uzağında yerde duran turuncu top yok; önce biraz uzaklaştırın.');
    } else if (level === 5) {
      kind = 'charger'; target = { ...this.layout.charger };
      if (Math.hypot(target.x - sx, target.z - sz) < 3) return this._setNote('GEN-01 şarj istasyonuna zaten çok yakın (<3 m); anlamlı bir test için önce uzaklaştırın.');
    }
    else if (level === 7) kind = 'explore';
    else {
      const [dmin, dmax, spread] = level === 1 ? [1.5, 3, 0.8] : level === 2 ? [2, 6, Math.PI] : [3, 9, Math.PI];
      for (let k = 0; k < 300 && !target; k++) {
        const ang = robot.yaw + rng.range(-spread, spread), d = rng.range(dmin, dmax), p = { x: sx + Math.sin(ang) * d, z: sz + Math.cos(ang) * d };
        if (Math.abs(p.x) > 12.5 || Math.abs(p.z) > 12.5) continue;
        if (this._inside(p.x, p.z, 0.5)) continue;
        if (!reachable(this.layout.obstacles, sx, sz, p.x, p.z)) continue;
        target = p;
      }
      if (!target) return this._setNote('Bu konumdan uygun hedef bulunamadı; GEN-01\'i açık bir alana götürüp tekrar deneyin.');
    }
    this.test = {
      level, kind, target, voice, t: 0, acc: BODY.CTRL_DT, steps: 0, coll: 0, collHist: 0, collNow: false, dist: 0, energy0: this.app.sensors.energy,
      prevA: [0, 0, 0, 0], cmd: { fwd: 0, lat: 0, turn: 0, crouch: 0 }, cells: new Set(), lastPos: robot.position.clone(), lastDt: 0, obs: null,
      startDist: 0, maxT: L.steps * BODY.CTRL_DT,
    };
    if(survey){this.map=new Survey(this.map.visits,document.getElementById("curious15").checked,document.getElementById("world16").checked?this.world:null,document.getElementById("replay17").checked?this.replay:null,document.getElementById("lab18").checked?this.lab:null,document.getElementById("memory19").checked?this.memory19:null);
    if(this.map.world&&document.getElementById('coach20').checked)this.coach.start(this.map);
    this.test.survey=true;this.status8='';}
    this._visit();
    const tp = this._targetPos(); if (tp) this.test.startDist = Math.hypot(tp.x - sx, tp.z - sz);
    window.GENESIS_API.setLocomotionPolicy((obs) => this._policyFn(obs), LEARNED_LABEL);
    this._showMarker(tp, kind);
    this._setNote(survey?'Keşif · Hazır PPO modeli ve ziyaret haritası':`Canlı 3B test: Seviye ${level} — ${L.name}. Hareketi öğrenilmiş politika yönetiyor.`);
    this.refreshUI(true);
  }
  _inside(x, z, pad) {
    for (const ob of this.layout.obstacles) {
      if (ob.type === 'box') { if (x > ob.minX - pad && x < ob.maxX + pad && z > ob.minZ - pad && z < ob.maxZ + pad) return true; }
      else if (Math.hypot(x - ob.x, z - ob.z) < ob.r + pad) return true;
    }
    return false;
  }
  _targetPos() {
    const T = this.test; if (!T) return null;
    if (T.kind === 'ball') { const st = this.app.physics.getBodyState(this.ballId); return st ? { x: st.pos.x, z: st.pos.z } : null; }
    return T.target;
  }
  _visit() { const p = this.app.robot.position, k = Math.floor(p.x + 20) * 64 + Math.floor(p.z + 20); if (this.test.cells.has(k)) return false; this.test.cells.add(k); return true; }
  /** setLocomotionPolicy'ye verilen işlev: son kontrol adımında seçilen gövde komutunu güncel yönelime göre dünyaya çevirir. */
  _policyFn() {
    if (!this.test) return { moveX: 0, moveZ: 0, turnRate: 0, crouch: 0 };
    const w = commandToWorld(this.test.cmd, this.app.robot.yaw);
    return { moveX: w.vx, moveZ: w.vz, turnRate: w.turnRate, crouch: w.crouch };
  }
  /** Ana döngüde her fizik alt adımında, motor.update'ten ÖNCE çağrılır. */
  update(dt) {
    const T = this.test; if (!T) return;
    const { robot, sensors, physics } = this.app;
    // Önceki alt adımda engel çözümü hareketi kesti mi? (simülasyondaki ölçütle aynı)
    if (T.lastDt > 0) {
      const ix = THREE.MathUtils.clamp(T.lastPos.x + robot.velocity.x * T.lastDt, -BODY.BOUND, BODY.BOUND) , iz = THREE.MathUtils.clamp(T.lastPos.z + robot.velocity.z * T.lastDt, -BODY.BOUND, BODY.BOUND);
      const ux = T.lastPos.x + robot.velocity.x * T.lastDt, uz = T.lastPos.z + robot.velocity.z * T.lastDt;
      if (Math.hypot(robot.position.x - ux, robot.position.z - uz) > 1e-4 || Math.hypot(ix - ux, iz - uz) > 1e-4) T.blockedSub = true;
      T.dist += Math.hypot(robot.position.x - T.lastPos.x, robot.position.z - T.lastPos.z);
    }
    if (physics.lastCollisions.some((c) => STATIC_TAGS.has(c.tag))) T.blockedSub = true;
    T.lastPos.copy(robot.position); T.lastDt = dt; T.t += dt; T.acc += dt;
    if (T.kind === 'explore') this._visit();
    if (T.acc < BODY.CTRL_DT) return;
    T.acc -= BODY.CTRL_DT;
    // ---- kontrol adımı (10 Hz) ----
    if (T.steps > 0) { T.collNow = !!T.blockedSub; if (T.collNow) T.coll++; T.collHist = 0.85 * T.collHist + 0.15 * (T.collNow ? 1 : 0); }
    T.blockedSub = false;
    if(T.voice&&sensors.energy<18.5)return this.stopTest(false);
    if(T.survey){
      if(sensors.energy<18.5 || this.app.env.phase==='recharging'){
        this.endReason='energy';this.stopTest(false);this.status8='Düşük enerji · Şarj molası';return
      }
      const scan=sensors.readBodyLidar(RAY_ANGLES,RAY_MAX,(x,z,dx,dz)=>castRay2D(this.layout.obstacles,x,z,dx,dz,RAY_MAX));
      T.target=this.map.next(robot.position,robot.yaw,scan,T.collNow);
      if(T.steps%25===0)this.saveMap();
      if(T.steps>=300){this.endReason='timeout';this.stopTest(false);return}
      this._showMarker(T.target,'point');
    }
    const tp = this._targetPos(), L = LEVELS[T.level];
    if (tp && !T.survey) { this._showMarker(tp, T.kind); if (Math.hypot(tp.x - robot.position.x, tp.z - robot.position.z) < L.radius) return this._finish(true, 'Hedefe ulaştı'); }
    if (T.steps >= L.steps) {
      if (T.kind === 'explore') return this._finish(T.cells.size - 1 >= EXPLORE_CELLS_GOAL && T.coll <= EXPLORE_COLL_MAX, `${T.cells.size - 1} yeni hücre keşfedildi`);
      return this._finish(false, 'Süre doldu');
    }
    const rays = sensors.readBodyLidar(RAY_ANGLES, RAY_MAX, (x, z, dx, dz) => castRay2D(this.layout.obstacles, x, z, dx, dz, RAY_MAX));
    const obs = encodeObs({
      yaw: robot.yaw, vx: robot.velocity.x, vz: robot.velocity.z, x: robot.position.x, z: robot.position.z, target: tp, explore: !T.survey && T.kind === 'explore',
      rays, contactL: robot.legL.footGrounded, contactR: robot.legR.footGrounded, energy: sensors.energy, collNow: T.collNow, collHist: T.collHist, prevA: T.prevA,
    });
    const a = (T.survey||T.voice?this.navigator:this.livePolicy).act(obs, null, true), cmd = decodeAction(a.u);
    T.cmd = cmd; T.prevA = [cmd.fwd, cmd.lat, cmd.turn, cmd.crouch]; T.obs = obs; T.rays = rays; T.steps++;
  }
  _finish(success, reason) {
    const T = this.test; if (!T) return;
    const used = Math.max(0, T.energy0 - this.app.sensors.energy);
    const r = { level: T.level, success, reason, time: T.t, coll: T.coll, dist: T.dist, energyPerM: T.dist > 0.5 && used > 0 ? used / T.dist : null, pathEff: success && T.startDist > 0 && T.dist > 0 ? Math.min(1, Math.max(0, T.startDist - LEVELS[T.level].radius) / T.dist) : null, cells: T.kind === 'explore' ? T.cells.size - 1 : null, iter: this.summary?.iter ?? 0, at: new Date().toISOString() };
    if(T.voice){
      T.voice.send(success?'Topun yanına ulaştım.':'Süre doldu. Topa ulaşamadım.');
      T.voice=null;this.stopTest(false);return;
    }
    this.liveResults.push(r); if (this.liveResults.length > 30) this.liveResults.shift(); this._saveLive();
    this.stopTest(false);
    this.app.robot.setMood?.(success ? 'happy' : 'curious', 1.6);
    this._setNote(`Canlı test bitti: Seviye ${r.level} · ${success ? 'BAŞARILI' : 'başarısız'} · ${reason} · ${fmt(r.time, 1)} sn · ${r.coll} çarpışma adımı · ${fmt(r.dist)} m`);
  }
  stopTest(note = true) {
    if (!this.test) return;
    this.lastEnd={survey:!!this.test.survey,reason:this.endReason||'stopped',steps:this.test.steps};this.endReason=null; // Aşama 13: bitiş nedeni
    if(this.test.voice)this.test.voice.send("Topa yaklaşma görevi durdu.");
    if(this.test.survey){
      this.coach.finish(this.map,this.test.coll,this.lastEnd.reason==='timeout'&&this.test.steps>=300);
      this.saveMap();this.status8='+'+(this.map.visits.size-this.map.start)+' yeni hücre · '+fmt(this.test.dist,1)+' m yol';
    }
    const review=this.test.survey&&this.map.replay;
    this.test = null;
    window.GENESIS_API?.setLocomotionPolicy(null);
    this.app.robot.velocity.set(0, 0, 0);
    this.app.motor.setWaypoint(null);
    this._hideMarker();
    if(review){review.review();this.refreshReplay()}
    if(this.lastEnd.survey&&this.lastEnd.reason==='timeout'&&this.app.pair?.which===0){
      const cells=this.map.visits.size-this.map.start;
      this.app.event22?.(cells>=28?'happy':'curious',cells>=28?'Keşif tamamlandı! '+cells+' yeni hücre buldum.':'Bu turda '+cells+' yeni hücre buldum. Başka bir yön deneyelim mi?');
    }
    if (note) this._setNote('Canlı test durduruldu; prosedürel denetleyiciye dönüldü.');
  }
  _loadLive() { try { const a = JSON.parse(localStorage.getItem(STORE_LIVE) || '[]'); return Array.isArray(a) ? a.slice(-30) : []; } catch { return []; } }
  _saveLive() { try { localStorage.setItem(STORE_LIVE, JSON.stringify(this.liveResults)); } catch { /* yok */ } }

  /* ---------- 3B hedef işareti ---------- */
  _buildMarker() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.5, 40), new THREE.MeshBasicMaterial({ color: 0x67f0d4, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 8), new THREE.MeshBasicMaterial({ color: 0x67f0d4 }));
    pole.position.y = 0.65; g.add(pole);
    g.visible = false; this.marker = g; this.markerRing = ring; this.app.scene.add(g);
  }
  _showMarker(p, kind) { if (!p) { this._hideMarker(); return; } this.marker.visible = true; this.marker.position.set(p.x, 0, p.z); this.markerRing.material.color.set(kind === 'ball' ? 0xff8b42 : 0x67f0d4); this.marker.children[1].visible = kind !== 'ball'; }
  _hideMarker() { this.marker.visible = false; }

  /* ---------- Arayüz ---------- */
  _buildUI() {
    const btn = document.createElement('button'); btn.id = 'motor-btn'; btn.textContent = 'Motor Öğrenme'; btn.title = 'Kısayol: M';
    document.querySelector('.topbar .toolbar-group:last-child')?.prepend(btn);
    const chip = document.createElement('div'); chip.id = 'loco-chip'; document.body.appendChild(chip); this.chip = chip;
    const p = document.createElement('section'); p.id = 'motor-panel'; p.setAttribute('aria-label', 'Motor Öğrenme Paneli');
    p.innerHTML = `
      <div class="mp-head"><div><strong>MOTOR ÖĞRENME · GEN-01 NAVİGASYON</strong><span id="mp-mode"></span></div><button id="mp-close" title="Kapat">✕</button></div>
      <p class="mp-honest">Öğrenilen: gövde ileri/yanal hız, dönüş ve çömelme komutları (PPO aktör-eleştirmen). Bacak hareketi <b>prosedürel animasyondur</b>; eklem düzeyinde fizik ve denge kontrolü yoktur, bu nedenle öğrenilmiş iki ayaklı yürüme iddiası yoktur. Eğitim GEN-01'in kinematik beden modelinin 2B kopyasında, Web Worker içinde başsız yapılır; test gerçek 3B sahnede yapılır.</p>
      <div class="mp-levels" id="mp-levels"></div>
      <div class="mp-grid">
        <div><span>Seviye</span><b id="mp-level">—</b></div><div><span>Bölüm</span><b id="mp-eps">0</b></div>
        <div><span>Başarı (eğitim)</span><b id="mp-succ">—</b></div><div><span>Bağımsız değerlendirme</span><b id="mp-eval">—</b></div>
        <div><span>Ort. ödül</span><b id="mp-ret">—</b></div><div><span>Çarpışma / bölüm</span><b id="mp-coll">—</b></div>
        <div><span>Kat edilen mesafe</span><b id="mp-dist">—</b></div><div><span>Enerji verimliliği</span><b id="mp-energy">—</b></div>
        <div><span>İterasyon · adım</span><b id="mp-iter">—</b></div><div><span>En iyi politika</span><b id="mp-best">—</b></div>
      </div>
      <div class="mp-btns">
        <button id="mp-train" class="primary">▶ Eğitimi başlat</button><button id="mp-pause">Ⅱ Duraklat</button><button id="mp-fast">⚡ Hızlandırılmış eğitim</button>
        <span class="mp-testgrp"><select id="mp-testlvl"></select><button id="mp-test">◎ Öğrenilmiş politikayı test et (3B)</button></span>
        <button id="mp-best-btn">↺ En iyi politikayı geri yükle</button><button id="mp-proc">Prosedürel yedek mod</button><button id="mp-reset">✕ Motor öğrenmeyi sıfırla</button>
      </div>
      <div class="mp-row"><label>Tohum <input id="mp-seed" type="number" min="1" max="999999" value="7"></label><button id="mp-bench">Tekrarlanabilir test (önce / sonra)</button><button id="mp-exp">⇩ JSON</button><button id="mp-imp">⇧ JSON</button><input id="mp-file" type="file" accept="application/json,.json" hidden></div>
      <div id="mp-note" class="mp-note"></div>
      <div class="mp-charts">
        <div><h4>ÖĞRENME EĞRİLERİ</h4><canvas id="mp-curve" class="chart"></canvas><div class="legend-row"><span><i style="background:#67f0d4"></i>eğitim başarısı</span><span><i style="background:#ffffff"></i>bağımsız değerlendirme</span><span><i style="background:#ff8b42"></i>ort. ödül</span><span><i style="background:#ff5b5b"></i>çarpışma</span></div></div>
        <div><h4>SİNİR AĞI ETKİNLİĞİ · AKTÖR 27→64→64→4</h4><canvas id="mp-net" class="chart"></canvas><div class="legend-row" id="mp-netinfo"></div></div>
      </div>
      <div class="mp-tables"><div><h4>OLAYLAR · GERİLEME DENETİMİ</h4><ul id="mp-events"></ul></div><div><h4>CANLI 3B TESTLER</h4><div id="mp-live"></div></div></div>
      <div id="mp-bench-out"></div>`;
    document.body.appendChild(p);
    const $ = (id) => p.querySelector('#' + id);
    this.ui = { panel: p, seed: $('mp-seed'), testlvl: $('mp-testlvl') };
    for (let l = 1; l <= 7; l++) { const o = document.createElement('option'); o.value = l; o.textContent = `Seviye ${l}: ${LEVELS[l].name}`; this.ui.testlvl.appendChild(o); }
    const toggle = () => { p.classList.toggle('open'); btn.classList.toggle('active', p.classList.contains('open')); this.refreshUI(true); };
    btn.addEventListener('click', toggle); $('mp-close').addEventListener('click', toggle);
    window.addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') { if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return; toggle(); } });
    $('mp-train').addEventListener('click', () => this.startTraining(false));
    $('mp-fast').addEventListener('click', () => this.startTraining(true));
    $('mp-pause').addEventListener('click', () => this.pause());
    $('mp-test').addEventListener('click', () => (this.test ? this.stopTest(true) : this.startTest(parseInt(this.ui.testlvl.value, 10))));
    $('mp-best-btn').addEventListener('click', () => this.restoreBest());
    $('mp-proc').addEventListener('click', () => this.useProcedural());
    $('mp-reset').addEventListener('click', () => this.reset());
    $('mp-bench').addEventListener('click', () => this.benchmark());
    $('mp-exp').addEventListener('click', () => this.exportJSON());
    $('mp-imp').addEventListener('click', () => $('mp-file').click());
    $('mp-file').addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) this.importJSON(f); e.target.value = ''; });
    this.el = (id) => p.querySelector('#' + id);
  }
  _setNote(t) { this._note = t; const n = this.el?.('mp-note'); if (n) n.textContent = t; }

  refreshUI(charts = false) {
    this.drawMap();
    const motor = this.app.motor, learned = motor.isLearnedLocomotion;
    this.chip.textContent = learned ? '◉ ÖĞRENİLMİŞ NAVİGASYON · bacaklar prosedürel animasyon' : '○ PROSEDÜREL HAREKET DENETLEYİCİSİ';
    this.chip.classList.toggle('learned', learned);
    document.getElementById('status-controller')?.classList.toggle('learned', learned);
    const S = this.summary, p = this.ui.panel; if (!S || !p.classList.contains('open')) return;
    const e = this.el, last = S.curves[S.curves.length - 1], ev = S.lastEval?.current;
    e('mp-mode').textContent = ` · ${this.workerMode}${S.running ? (S.mode === 'fast' ? ' · hızlandırılmış eğitim sürüyor' : ' · eğitim sürüyor') : ' · duraklatıldı'}${this.lastIterMs ? ` · ${this.lastIterMs} ms/tur` : ''}`;
    e('mp-levels').innerHTML = LEVELS.slice(1).map((L) => { const passed = S.passed.some((x) => x.level === L.id); return `<span class="${passed ? 'ok' : L.id === S.level ? 'cur' : ''}" title="${L.name} · geçme ölçütü %${Math.round(L.pass * 100)}">${passed ? '✓' : L.id === S.level ? '▶' : '·'} ${L.id}. ${L.name}</span>`; }).join('');
    e('mp-level').textContent = `${S.level} / 7`;
    e('mp-eps').textContent = S.episodes.toLocaleString('tr-TR');
    e('mp-succ').textContent = last ? pct(last.trainSuccess) : '—';
    e('mp-eval').textContent = ev ? `${pct(ev.success)} (Sv ${S.lastEval.level}, ${ev.n} bölüm)` : '—';
    e('mp-ret').textContent = last ? fmt(last.ret, 1) : '—';
    e('mp-coll').textContent = ev ? fmt(ev.coll, 1) : (last ? fmt(last.coll, 1) : '—');
    e('mp-dist').textContent = ev ? `${fmt(ev.dist)} m` : '—';
    e('mp-energy').textContent = ev ? `${fmt(ev.energyPerM, 3)} enerji/m${ev.pathEff ? ` · yol ${pct(ev.pathEff)}` : ''}` : '—';
    e('mp-iter').textContent = `${S.iter} · ${(S.steps / 1000).toFixed(0)} bin`;
    e('mp-best').textContent = S.best ? `iter ${S.best.iter} · Sv ${S.best.level} · ${pct(S.best.success)}` : '—';
    e('mp-test').textContent = this.test ? '■ Testi durdur' : '◎ Öğrenilmiş politikayı test et (3B)';
    e('mp-train').classList.toggle('active-run', S.running && S.mode !== 'fast');
    e('mp-fast').classList.toggle('active-run', S.running && S.mode === 'fast');
    if (this.ui.seed !== document.activeElement) this.ui.seed.value = S.seed;
    e('mp-events').innerHTML = S.events.slice(-7).reverse().map((x) => `<li><b>${x.iter}</b> ${x.text}</li>`).join('') + (S.regressStreak ? '<li class="warn">Son değerlendirmede gerileme var · bir sonraki değerlendirmede sürerse en iyi politikaya otomatik dönülür</li>' : '');
    const live = this.liveResults.slice(-8).reverse();
    e('mp-live').innerHTML = (this.test ? `<p class="mp-run">Sürüyor: Seviye ${this.test.level} · ${fmt(this.test.t, 1)} sn · ${this.test.coll} çarpışma · ${fmt(this.test.dist)} m${this.test.kind === 'explore' ? ` · ${this.test.cells.size - 1} hücre` : ''}</p>` : '') +
      (live.length ? `<table><tr><th>Sv</th><th>Sonuç</th><th>Süre</th><th>Çarp.</th><th>Mesafe</th><th>Enerji/m</th></tr>${live.map((r) => `<tr><td>${r.level}</td><td class="${r.success ? 'ok' : 'bad'}">${r.success ? '✓' : '✗'} ${r.reason}</td><td>${fmt(r.time, 1)} sn</td><td>${r.coll}</td><td>${fmt(r.dist, 1)} m</td><td>${r.energyPerM === null ? '—' : fmt(r.energyPerM, 3)}</td></tr>`).join('')}</table>` : '<p class="mp-muted">Henüz canlı test yok. Bir seviye seçip “test et”e bas.</p>');
    const n = this.el('mp-note'); if (n && !n.textContent) n.textContent = this._note || this._saveMsg || '';
    if (this._saveMsg && !this._note) n.textContent = this._saveMsg;
    if (charts) { this._drawCurve(); this._drawNet(); }
  }

  _fit(c, h) {
    const w = c.clientWidth || 320, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    c.style.height = h + 'px'; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); x.font = '10px monospace'; return { x, w, h };
  }
  _drawCurve() {
    const S = this.summary, { x, w, h } = this._fit(this.el('mp-curve'), 170), C = S.curves;
    if (!C.length) { x.fillStyle = '#8ea3ab'; x.fillText('Eğitim başlayınca her iterasyon bir nokta ekler', 10, 20); return; }
    const i0 = C[0].iter, i1 = Math.max(i0 + 1, C[C.length - 1].iter), X = (i) => 28 + (w - 36) * (i - i0) / (i1 - i0), Y = (v) => h - 16 - (h - 26) * Math.max(0, Math.min(1, v));
    // seviye bantları
    let prev = C[0];
    for (let k = 1; k <= C.length; k++) { const c = C[k]; if (!c || c.level !== prev.level) { const xa = X(prev.iter), xb = X(c ? c.iter : i1); x.fillStyle = prev.level % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(103,240,212,0.05)'; x.fillRect(xa, 6, xb - xa, h - 22); x.fillStyle = '#5f7a82'; x.fillText('Sv' + prev.level, xa + 3, 16); if (c) prev = c; } }
    x.strokeStyle = 'rgba(255,255,255,0.08)'; for (const v of [0, 0.5, 1]) { x.beginPath(); x.moveTo(28, Y(v)); x.lineTo(w - 8, Y(v)); x.stroke(); x.fillStyle = '#8ea3ab'; x.fillText(Math.round(v * 100) + '%', 0, Y(v) + 3); }
    const line = (f, col) => { x.strokeStyle = col; x.lineWidth = 1.8; x.beginPath(); C.forEach((c, k) => (k ? x.lineTo(X(c.iter), Y(f(c))) : x.moveTo(X(c.iter), Y(f(c))))); x.stroke(); };
    line((c) => (c.ret + 15) / 40, '#ff8b42'); line((c) => c.coll / 30, '#ff5b5b'); line((c) => c.trainSuccess, '#67f0d4');
    x.fillStyle = '#ffffff'; for (const c of C) if (c.evalSuccess !== null && c.evalSuccess !== undefined) { x.beginPath(); x.arc(X(c.iter), Y(c.evalSuccess), 2.6, 0, 7); x.fill(); }
    x.fillStyle = '#8ea3ab'; x.textAlign = 'right'; x.fillText(`iterasyon ${i1}`, w - 8, h - 3); x.textAlign = 'left'; x.fillText(`${i0}`, 28, h - 3);
  }
  _drawNet() {
    const P = this.livePolicy, { x, w, h } = this._fit(this.el('mp-net'), 170); if (!P) return;
    const obs = this.test?.obs || Float64Array.from(this.summary.sampleObs || []); if (obs.length !== 27) return;
    const acts = P.pi.forward(obs), S = P.pi.sizes, L = S.length, px = (l) => 34 + (w - 80) * l / (L - 1), py = (l, i) => 8 + (h - 16) * (S[l] === 1 ? 0.5 : i / (S[l] - 1));
    const col = (v, a) => (v >= 0 ? `rgba(103,240,212,${a})` : `rgba(255,139,66,${a})`);
    for (let l = 0; l < L - 1; l++) {
      const n = S[l], m = S[l + 1], W = P.pi.W[l], edges = [];
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const c = W[j * n + i] * acts[l][i]; if (Math.abs(c) > 0.05) edges.push([i, j, c]); }
      edges.sort((a, b) => Math.abs(b[2]) - Math.abs(a[2]));
      for (const [i, j, c] of edges.slice(0, 260)) { x.strokeStyle = col(c, Math.min(0.5, Math.abs(c) * 0.6)); x.lineWidth = 0.5 + Math.min(1.5, Math.abs(c)); x.beginPath(); x.moveTo(px(l), py(l, i)); x.lineTo(px(l + 1), py(l + 1, j)); x.stroke(); }
    }
    for (let l = 0; l < L; l++) for (let i = 0; i < S[l]; i++) { const v = acts[l][i]; x.fillStyle = col(v, 0.3 + 0.7 * Math.min(1, Math.abs(v))); x.beginPath(); x.arc(px(l), py(l, i), S[l] > 30 ? 1.8 : 3.4, 0, 7); x.fill(); }
    const out = acts[L - 1], names = ['İleri', 'Yanal', 'Dönüş', 'Çömel'];
    x.fillStyle = '#cfe0e4'; names.forEach((nm, i) => x.fillText(`${nm} ${fmt(Math.max(-1, Math.min(1, out[i])))}`, w - 74, py(L - 1, i) + 3));
    x.fillStyle = '#8ea3ab'; x.fillText('gözlem', 0, 10);
    this.el('mp-netinfo').textContent = this.test ? 'Canlı 3B gözlemdeki gerçek etkinlikler' : `Seviye ${this.summary.level} örnek gözlemindeki gerçek etkinlikler · std ${fmt(Math.exp(P.logStd[0]))}`;
  }
  _renderBench() {
    const B = this.bench, o = this.el('mp-bench-out');
    o.innerHTML = `<h4>TEKRARLANABİLİR TEST · tohum ${this.summary?.seed} · iter ${B.iter} · seviye başına ${B.episodes} bağımsız bölüm</h4>
      <table><tr><th>Seviye</th><th>Önce başarı</th><th>Sonra başarı</th><th>Çarpışma önce → sonra</th><th>Enerji/m sonra</th><th>Yol verimi sonra</th></tr>
      ${B.rows.map((r) => `<tr><td>${r.level}. ${r.name}</td><td>${pct(r.before.success)}</td><td class="${r.after.success >= LEVELS[r.level].pass ? 'ok' : ''}">${pct(r.after.success)}</td><td>${fmt(r.before.coll, 1)} → ${fmt(r.after.coll, 1)}</td><td>${fmt(r.after.energyPerM, 3)}</td><td>${r.level === 7 ? `${fmt(r.after.cells, 1)} hücre` : pct(r.after.pathEff)}</td></tr>`).join('')}</table>
      <p class="mp-muted">“Önce” = aynı tohumun eğitilmemiş başlangıç ağı. Değerlendirme tohumları eğitimde kullanılmaz; Seviye 3 ve 6 düzenleri ajan için yenidir. Belirlenimlilik: aynı tohumla iki kısa eğitim → ${B.hashes.join(' / ')} · ${B.deterministic ? 'aynı ✓' : 'FARKLI ✗'}</p>`;
  }
}
