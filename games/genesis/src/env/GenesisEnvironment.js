import * as THREE from 'three';
import {
  ACTIONS,
  GOAL_TOL,
  Lab,
  Task,
  World,
  RNG,
} from '../brain/genesis04-core.js';

const STORAGE_KEY_V4 = 'genesis.agent.v4';
const STORAGE_KEY_V5 = 'genesis.stage06.state';

/**
 * GenesisEnvironment — Standard RL Environment Adapter
 *
 * Exposes:
 *   reset(options)
 *   observe()
 *   step(action)
 *   getReward()
 *   getState()
 *   saveState()
 *   loadState(serialized)
 *
 * CRITICAL SEPARATION:
 * Physics simulation (Rapier3D / World) is strictly isolated from Agent knowledge.
 * The Agent only ever sees (goal, chosenActionIndex, observedRestingDistance, reward).
 */
export class GenesisEnvironment {
  constructor(lab, robot, motor, physics, garden, sensors) {
    this.lab = lab;
    this.robot = robot;
    this.motor = motor;
    this.physics = physics;
    this.garden = garden;
    this.sensors = sensors;

    this.currentGoal = 6.0;
    this.lastDecision = null;
    this.lastReward = 0;
    this.lastObservedDistance = 0;
    this.lastShotTag = 'Hazır';
    this.lastHit = false;

    // Live 3D Ball Experiment state machine
    this.phase = 'idle'; // 'idle' | 'approaching' | 'aiming' | 'rolling' | 'settling' | 'recharging'
    this.phaseTimer = 0;
    this.trainingActive = false; this.live=[];
    this.activeTrial = null; // { goal, dec, learnOnFinish, tag, launched }

    // Physical perturbation RNG (separate from Agent RNG, matching GENESIS-04 separation)
    this.physRng = new RNG(lab.seed * 104729 + 7);
    this.launchWaypoint = new THREE.Vector3(garden.laneOrigin.x - 0.58, 0, 0.42);

    this.garden.setGoalMarker(this.currentGoal);
    this.lastDecision = this.lab.agent.greedy(this.currentGoal);
  }

  /**
   * Standard RL API: Reset environment episode / experiment ball
   */
  reset(options = {}) {
    const {
      resetBrain = false,
      seed = this.lab.seed,
      goal = this.currentGoal,
    } = options;

    if (resetBrain) {
      this.live=[]; this.trainingActive=false; this.lab = new Lab(Math.max(1, (seed | 0) || 42));
      this.physRng = new RNG(this.lab.seed * 104729 + 7);
    }

    this.currentGoal = goal;
    this.garden.setGoalMarker(this.currentGoal);
    this.garden.setPredMarker(0, false);

    // Reset experiment ball to 0 m concrete lane origin
    this.physics.resetDynamicBody(
      this.garden.experimentBallId,
      { x: this.garden.laneOrigin.x, y: 0.145, z: this.garden.laneOrigin.z }
    );

    this.phase = 'idle';
    this.phaseTimer = 0;
    this.activeTrial = null;
    this.lastReward = 0;
    this.lastDecision = this.lab.agent.greedy(this.currentGoal);
    return this.observe();
  }

  /**
   * Standard RL API: Structured observation from GEN-01's modular SensorSuite
   */
  observe() {
    const sensorObs = this.sensors.read(this.currentGoal);
    return {
      ...sensorObs,
      experiment: {
        goalMeters: this.currentGoal,
        phase: this.phase,
        ballDistanceMeters: Number(this._measureBallDistance().toFixed(3)),
        lastReward: Number(this.lastReward.toFixed(4)),
        lastForceN: this.lastDecision ? ACTIONS[this.lastDecision.ai] : null,
      },
      locomotion: {
        controller: this.motor.controllerLabel,
        isLearnedLocomotion: this.motor.isLearnedLocomotion,
        mode: this.motor.mode,
      },
    };
  }

  /**
   * Standard RL API: Execute one discrete force action (0..36) in the 3D ball experiment.
   * Supports both live 3D execution (async physical roll) and synchronous physics step for batch/API calls.
   */
  step(action) {
    const ai = typeof action === 'number'
      ? Math.max(0, Math.min(ACTIONS.length - 1, action | 0))
      : Math.max(0, Math.min(ACTIONS.length - 1, (action?.forceIndex ?? 0) | 0));
    const goal = typeof action === 'object' && Number.isFinite(action?.goal) ? action.goal : this.currentGoal;
    const learn = typeof action === 'object' && action?.learn === false ? false : true;
    const immediate = Boolean(typeof action === 'object' && action?.immediate);

    if (immediate) {
      // Synchronous fast step using the exact preserved GENESIS-04 World model
      const F = ACTIONS[ai];
      const out = World.simulate(F, this.lab.env);
      const r = Task.reward(goal, out.d);
      if (learn) {
        this.lab.agent.learn(goal, ai, out.d, r);
        if (this.lab.agent.n % 25 === 0) this.lab.log(this.lab.evaluate());
      }
      this.lastReward = r;
      this.lastObservedDistance = out.d;
      this.lastHit = Task.hit(goal, out.d);
      return {
        observation: this.observe(),
        reward: r,
        done: true,
        info: { goal, forceN: F, distance: out.d, hit: this.lastHit },
      };
    }

    // Launch live 3D Rapier ball trial
    const dec = {
      ...this.lab.agent.evaluate(goal),
      ai,
      mode: learn ? 'api_adım' : 'test',
    };
    this.startLiveTrial(goal, dec, learn, learn ? '3B fizik adımı' : '3B test · hafıza değişmez');
    return {
      observation: this.observe(),
      reward: this.lastReward,
      done: false,
      info: { goal, forceN: ACTIONS[ai], phase: this.phase },
    };
  }

  /**
   * Standard RL API: Latest scalar reward
   */
  getReward() {
    return this.lastReward;
  }

  /**
   * Standard RL API: Full inspectable state snapshot
   */
  getState() {
    const A = this.lab.agent;
    const latestHist = this.lab.hist[this.lab.hist.length - 1];
    return {
      version: 6,
      app: 'GENESIS-06',
      physicsBackend: this.physics.backend,
      phase: this.phase,
      trainingActive: this.trainingActive,
      mode: this.motor.mode,
      controllerLabel: this.motor.controllerLabel,
      isLearnedLocomotion: this.motor.isLearnedLocomotion,
      currentGoal: this.currentGoal,
      lastReward: this.lastReward,
      lastObservedDistance: this.lastObservedDistance,
      lastHit: this.lastHit,
      lastShotTag: this.lastShotTag,
      energy: this.sensors.energy,
      charging: this.sensors.isCharging,
      doorOpen: this.garden.doorOpen,
      agentSummary: {
        episodes: A.n,
        eps: A.eps,
        curiosity: A.rIntAvg,
        wMB: A.wMB(),
        stm: A.stm.length,
        ltm: A.ltm.length,
        sleeps: A.sleeps,
        forgot: A.forgot,
        familiarScore: latestHist ? latestHist.fam : 0,
        unseenScore: latestHist ? latestHist.un : 0,
        wmError: latestHist ? latestHist.wm : 0,
      },
    };
  }

  /**
   * Standard RL API: Serialize brain (GENESIS-04 compatible) + Stage 05 world/body state
   */
  saveState(persistToLocalStorage = true) {
    const labJson = this.lab.toJSON();
    const state = {
      v: 5,
      app: 'GENESIS-05',
      live:this.live.slice(), physSeed:this.physRng.s, savedAt: new Date().toISOString(),
      genesis04: labJson,
      world: {
        currentGoal: this.currentGoal,
        robotPos: [this.robot.position.x, this.robot.position.y, this.robot.position.z],
        robotYaw: this.robot.yaw,
        energy: this.sensors.energy,
        doorOpen: this.garden.doorOpen,
        mode: this.motor.mode,
      },
    };
    if (persistToLocalStorage && typeof localStorage !== 'undefined') {
      try {
        // Keep GENESIS-04 storage key synced so Original Lab Mode shares the exact same brain!
        localStorage.setItem(STORAGE_KEY_V4, JSON.stringify(labJson));
        localStorage.setItem(STORAGE_KEY_V5, JSON.stringify(state));
      } catch {
        // Ignore quota / privacy mode errors cleanly
      }
    }
    return state;
  }

  /**
   * Standard RL API: Load either a GENESIS-05 state envelope OR a raw GENESIS-04 JSON export!
   */
  loadState(serialized) {
    const data = typeof serialized === 'string' ? JSON.parse(serialized) : serialized;
    if (!data || typeof data !== 'object') {
      throw new Error('Geçersiz durum dosyası');
    }

    if (data.v === 4 && data.app === 'GENESIS-04') {
      this.lab = Lab.from(data);
    } else if (data.v === 5 && data.app === 'GENESIS-05' && data.genesis04) {
      this.lab = Lab.from(data.genesis04);
      if (data.world) {
        if (Number.isFinite(data.world.currentGoal)) {
          this.currentGoal = data.world.currentGoal;
          this.garden.setGoalMarker(this.currentGoal);
        }
        if (Array.isArray(data.world.robotPos) && data.world.robotPos.length === 3) {
          this.robot.position.set(data.world.robotPos[0], data.world.robotPos[1], data.world.robotPos[2]);
        }
        if (Number.isFinite(data.world.robotYaw)) this.robot.yaw = data.world.robotYaw;
        if (Number.isFinite(data.world.energy)) this.sensors.energy = data.world.energy;
        if (typeof data.world.doorOpen === 'boolean') this.garden.toggleDoor(data.world.doorOpen);
        if (data.world.mode) this.motor.setMode(data.world.mode);
      }
    } else {
      throw new Error('Bu dosya geçerli bir GENESIS-04 veya GENESIS-05 kaydı değil');
    }

    this.activeTrial=null; this.phase='idle'; this.phaseTimer=0; this.trainingActive=false;
    this.live=data.v===4?this.live:Array.isArray(data.live)?data.live.filter(x=>x&&Number.isFinite(x.d)&&Number.isFinite(x.goal)).slice(-50):[];
    this.physRng = new RNG(this.lab.seed * 104729 + 7);
    if(Number.isInteger(data.physSeed)) this.physRng.s=data.physSeed;
    this.lastDecision = this.lab.agent.greedy(this.currentGoal);
    this.saveState(true);
    return this.getState();
  }

  tryRestoreFromStorage() {
    if (typeof localStorage === 'undefined') return false;
    try {
      const raw5 = localStorage.getItem(STORAGE_KEY_V5) || localStorage.getItem('genesis.stage05.state');
      if (raw5) {
        this.loadState(JSON.parse(raw5));
        return true;
      }
      const raw4 = localStorage.getItem(STORAGE_KEY_V4);
      if (raw4) {
        this.loadState(JSON.parse(raw4));
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  // ===== Live 3D Experiment Helpers =====

  setGoal(g) {
    this.currentGoal = THREE.MathUtils.clamp(g, 1, 9);
    this.garden.setGoalMarker(this.currentGoal);
    this.lastDecision = this.lab.agent.greedy(this.currentGoal);
  }

  triggerSingleTestShot() {
    const g = this.currentGoal;
    const dec = this.lab.agent.greedy(g);
    this.startLiveTrial(g, dec, false, '3B test · hafıza değişmez');
  }

  triggerSingleTrainShot() {
    const g = this.lab.agent.chooseGoal();
    this.currentGoal = g;
    this.garden.setGoalMarker(g);
    const dec = this.lab.agent.act(g);
    this.startLiveTrial(g, dec, true, `${dec.mode} · 3B fizik deneyi`);
  }

  runFastBatch(episodes = 500) {
    for (let k = 0; k < episodes; k++) {
      this.lab.step(25);
    }
    this.lastDecision = this.lab.agent.greedy(this.currentGoal);
    this.saveState(true);
  }

  startLiveTrial(goal, dec, learnOnFinish, tag) {
    this.currentGoal = goal;
    this.garden.setGoalMarker(goal);
    this.lastDecision = dec;
    this.lastShotTag = tag;
    this.garden.setPredMarker(dec.pred[dec.ai], true);

    // Place orange ball cleanly at 0 m launch line
    this.physics.resetDynamicBody(
      this.garden.experimentBallId,
      { x: this.garden.laneOrigin.x, y: 0.145, z: this.garden.laneOrigin.z }
    );

    this.activeTrial = { goal, dec, learnOnFinish, tag, launched: false };
    if (this.motor.mode === 'autonomous') {
      this.motor.state = 'approaching_ball';
      this.motor.setWaypoint(this.launchWaypoint);
      this.phase = 'approaching';
    } else {
      // In manual mode, launch immediately if requested
      this._launchBall3D(dec);
      this.phase = 'rolling';
    }
    this.phaseTimer = 0;
  }

  _launchBall3D(dec) {
    const F = ACTIONS[dec.ai];
    // Real 3D physical impulse calibrated to the 1 kg ball over 1 m push distance
    // with tiny realistic force/surface noise (completely hidden from the Agent!)
    const fNoisy = Math.max(0.05, F * (1 + 0.005 * this.physRng.gauss()));
    const v0 = Math.sqrt(2 * fNoisy * 1.0 / 1.0);
    const lateralPerturb = this.physRng.gauss() * 0.015;

    // Slight rolling deceleration noise per trial
    const ballEntry = this.physics.bodies.get(this.garden.experimentBallId);
    if (ballEntry) {
      ballEntry.rollingDecel = 1.0 * (1 + 0.015 * this.physRng.gauss());
    }

    this.physics.resetDynamicBody(
      this.garden.experimentBallId,
      { x: this.garden.laneOrigin.x, y: 0.145, z: this.garden.laneOrigin.z }
    );
    // Apply real impulse (mass = 1 kg -> impulse = v0)
    this.physics.applyImpulse(this.garden.experimentBallId, { x: v0, y: 0, z: lateralPerturb });
    this.robot.triggerPushAnimation();
    this.sensors.consumeActionEnergy(0.55);
    if (this.activeTrial) this.activeTrial.launched = true;
  }

  abortApproach(){
    const trial=this.activeTrial;
    this.activeTrial=null; this.phase='idle'; this.trainingActive=false;
    this.motor.setWaypoint(null);
    this.lastShotTag='Atış iptal edildi · Topa yaklaş ve tekrar dene';
    if(trial)this.onTrial?.({goal:trial.goal,action:'Kuvvet '+String(ACTIONS[trial.dec.ai]).replace('.',',')+' N · yaklaşma',result:'iptal',detail:'Atış yapılmadan iptal edildi (topa yaklaşma koşulu bozuldu)'});
  }

  _measureBallDistance() {
    const st = this.physics.getBodyState(this.garden.experimentBallId);
    if (!st) return 0;
    return Math.max(0, st.pos.x - this.garden.laneOrigin.x);
  }

  update(dt) {
    this.sensors.updateEnergy(dt);
    this.phaseTimer += dt;
    if (this.phase === 'settling') {
      if (this.phaseTimer < .65) return;
      this.phase='idle'; this.phaseTimer=0;
    }

    // Autonomous energy management: head to charging station if battery drops below 18%
    if (this.motor.mode === 'autonomous' && !this.activeTrial && this.sensors.energy < 18 && this.phase !== 'recharging') {
      this.phase = 'recharging';
      this.motor.state = 'charging';
      this.motor.setWaypoint(this.garden.chargerPos);
      this.robot.setMood('charging', 4.0);
    }

    if (this.phase === 'recharging') {
      this.robot.lookTarget.set(this.garden.chargerPos.x, 0.8, this.garden.chargerPos.z);
      if (this.sensors.energy >= 94) {
        this.phase = 'idle';
        this.robot.setMood('happy', 1.5);
      }
      return;
    }

    // Track the orange rubber ball with GEN-01's head whenever in autonomous mode
    if (this.motor.mode === 'autonomous') {
      const ballPos = this.garden.getExperimentBallPosition();
      this.robot.lookTarget.set(ballPos.x, ballPos.y + 0.04, ballPos.z);
    }

    // Autonomous continuous training loop
    if (this.trainingActive && this.phase === 'idle' && !this.activeTrial && this.motor.mode === 'autonomous') {
      this.triggerSingleTrainShot();
    }

    if (!this.activeTrial) return;

    if (this.phase === 'approaching') {
      const dist = Math.hypot(
        this.robot.position.x - this.launchWaypoint.x,
        this.robot.position.z - this.launchWaypoint.z
      );
      if (this.phaseTimer > 35) return this.abortApproach();
      if (dist < 0.20) {
        this.phase = 'aiming';
        this.motor.state = 'crouching_aim';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'aiming') {
      if (this.phaseTimer >= 0.55) {
        const obs=this.sensors.read(this.currentGoal);
        const near=obs.distanceSensing.toExperimentBall;
        if (near>0.89 || near<0.49 || this.motor.mode!=='autonomous') return this.abortApproach();
        if (obs.energy.level<18) { this.activeTrial=null; this.phase='idle'; return; }
        this._launchBall3D(this.activeTrial.dec);
        this.phase = 'rolling';
        this.motor.state = 'watching_ball';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'rolling') {
      const st = this.physics.getBodyState(this.garden.experimentBallId);
      const speed = st ? Math.hypot(st.vel.x, st.vel.z) : 0;
      if ((this.phaseTimer > 0.35 && speed < 0.045) || this.phaseTimer > 6.5) {
        const d = this._measureBallDistance();
        const { goal, dec, learnOnFinish } = this.activeTrial;
        const r = Task.reward(goal, d);
        const hit = Task.hit(goal, d);

        this.lastObservedDistance = d;
        this.lastReward = r;
        this.lastHit = hit;

        this.live.push({goal,d,hit,force:ACTIONS[dec.ai],learn:learnOnFinish});
        this.onTrial?.({goal,force:ACTIONS[dec.ai],pred:dec.pred?.[dec.ai],measured:d,action:'Kuvvet '+String(ACTIONS[dec.ai]).replace('.',',')+' N',result:hit?'isabet':'sapma',detail:'Ölçülen mesafe '+d.toFixed(2).replace('.',',')+' m · sapma '+Math.abs(d-goal).toFixed(2).replace('.',',')+' m · '+(learnOnFinish?'öğrenmeye katıldı':'test')});
        if(this.live.length>50)this.live.shift();
        if (learnOnFinish) {
          this.lab.agent.learn(goal, dec.ai, d, r);
          if (this.lab.agent.n % 25 === 0) {
            this.lab.log(this.lab.evaluate());
          }
          if (this.lab.agent.n % 5 === 0) {
            this.saveState(true);
          }
        }

        this.robot.setMood(hit ? 'happy' : 'curious', 1.8);
        this.lastShotTag = `${hit ? 'İsabet' : `Sapma ${Math.abs(d - goal).toFixed(2).replace('.', ',')} m`} · ${this.activeTrial.tag}`;
        this.activeTrial = null;
        this.phase = 'settling';
        this.phaseTimer = 0;
      }
    }
  }
}

export { ACTIONS, GOAL_TOL };
