import {studio} from "./Studio21.js";
import {ExperimentLog,migrate} from "./Portable25.js";
import {Context26,USER_NAME} from "./Context26.js";
import {Curiosity27,Persona27,DEFAULT_AGES} from "./Curiosity27.js";
import {FactStore} from "./Facts28.js";
import {SpaceMemory,matchBlob} from "./Space29.js";
import {placeName} from "./Context26.js";
import {Plan} from "./Plan.js";
import {Pair} from './Pair.js';
import {mountTalk} from './Talk.js';
import {Stage13} from './stage13/Stage13.js';
import {Visor} from './vision/Visor.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { Lab } from './brain/genesis04-core.js';
import { ProceduralTextures } from './graphics/ProceduralTextures.js';
import { SkyAndLighting } from './graphics/SkyAndLighting.js';
import { PhysicsWorld } from './physics/PhysicsWorld.js';
import { ResearchGarden } from './world/ResearchGarden.js';
import { Gen01Robot } from './robot/Gen01Robot.js';
import { ProceduralMotorController } from './robot/ProceduralMotorController.js';
import { SensorSuite } from './sensors/SensorSuite.js';
import { GenesisEnvironment } from './env/GenesisEnvironment.js';
import { CameraRig } from './camera/CameraRig.js';
import { LegacyLabModal } from './ui/LegacyLabModal.js';
import { HudController } from './ui/HudController.js';
import { MotorLearningModule } from './motor/MotorLearningModule.js';
import { GridPlanner, Navigator, parseGo, PLACES, labGate } from './Nav30.js';
import { GoalManager, LOW } from './Goals31.js';
import { Hands, Errand, parseObjectCmd, OBJECT_FORMS } from './Grasp32.js';
import { JointTask, parseJoint, createDriver } from './Joint33.js';
import { Progress, skills, level } from './Seviye.js';
import { mountRamp } from './Ramp34UI.js';
import { Duygu, sadLine, COMFORT } from './Duygu.js';
import { TransferLedger, LineVariety } from './Share35.js';
import { mountDay } from './Day36UI.js';
import { mountVoice } from './VoiceUI38.js';
import { mountPerf } from './PerfUI39.js';
import { mountKamera } from './KameraUI.js';
import { SahilScene } from './Sahil37Scene.js';
import { AREAS, PLACES37, LANDMARKS37, AreaWatch } from './Sahil37.js';

class GenesisStage05App {
  constructor() {
    this.paused = false;
    this.simSpeed = 1.0;
    this.qualityPreset = 'auto'; // 'auto' | 'low' | 'medium' | 'high'
    this.currentDpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.useBloom = true;
    this.fps = 60;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._hudTimer = 0;
    this._chartTimer = 0;
    this._rafId = 0;
    this._lastTime = 0;
    this._disposed = false;
  }

  async init() {
    const mount = document.getElementById('viewport');
    const loaderText = document.getElementById('loader-text');
    const loader = document.getElementById('loader');

    try {
      if (loaderText) loaderText.textContent = 'WebGL2 sahnesi ve PBR dokular hazırlanıyor…';
      this._initRenderer(mount);

      if (loaderText) loaderText.textContent = 'Rapier3D fizik motoru başlatılıyor…';
      this.physics = new PhysicsWorld();
      await this.physics.init();

      this.textures = new ProceduralTextures();
      this.lighting = new SkyAndLighting(this.scene, this.renderer);
      this.garden = new ResearchGarden(this.scene, this.physics, this.textures);
      // Aşama 37: sahil alanı (aynı dünya; kimlikler ve fizik ortak)
      this.sahil37 = new SahilScene(this.scene, this.physics);
      this.garden.walkableObstacles.push({ type: 'box', minX: 18.55, maxX: 19.45, minZ: 2.15, maxZ: 3.05 }, { type: 'circle', x: 24.5, z: -3.55, r: 0.12 },
        { type: 'box', minX: 14.9, maxX: 16.9, minZ: 0.9, maxZ: 1.1 }, { type: 'box', minX: 14.9, maxX: 16.9, minZ: -1.1, maxZ: -0.9 });

      if (loaderText) loaderText.textContent = 'GEN-01 dijital bedeni ve sensörler kuruluyor…';
      this.robot = new Gen01Robot(this.textures);
      this.scene.add(this.robot.root);

      // Register GEN-01 kinematic body collider inside Rapier3D physics world
      this.physics.addKinematicBox(
        'gen01_body',
        new THREE.Vector3(this.robot.position.x, 0.36, this.robot.position.z),
        new THREE.Vector3(0.24, 0.36, 0.24),
        { tag: 'robot' }
      );

      this.motor = new ProceduralMotorController(this.robot, this.physics, this.garden);
      this.sensors = new SensorSuite(this.robot, this.physics, this.garden);

      // Preserve existing GENESIS-04 brain & restore saved state if present
      const lab = new Lab(42);
      this.env = new GenesisEnvironment(lab, this.robot, this.motor, this.physics, this.garden, this.sensors);
      const restored=this.env.tryRestoreFromStorage();

      // Start GEN-01 in a natural crouching pose near the launch lane & wooden ramp (matching reference!)
      if(!restored) this.robot.position.set(this.garden.laneOrigin.x - 0.58, 0, 0.42);
      if(!restored) this.robot.yaw = Math.PI * 0.62;
      this.motor.state = 'crouching_aim';
      this.motor.setWaypoint(new THREE.Vector3(this.garden.laneOrigin.x - 0.58, 0, 0.42));

      this.cameraRig = new CameraRig(this.camera, this.renderer.domElement, this.robot, this.garden);
      this.legacyModal = new LegacyLabModal(this.env, () => {
        this.paused = false;
        this.hud.refreshAll(true);
      });
      this.hud = new HudController(this);

      // Expose documented public JS API for future learning agents
      window.GENESIS_API = {
        reset: (opts) => this.env.reset(opts),
        observe: () => this.env.observe(),
        step: (action) => this.env.step(action),
        getReward: () => this.env.getReward(),
        getState: () => this.env.getState(),
        saveState: (persist = true) => this.env.saveState(persist),
        loadState: (data) => this.env.loadState(data),
        setLocomotionPolicy: (fn, label) => this.motor.setLearnedPolicy(fn, label),
      };

      // GENESIS-07: bağımsız motor (navigasyon) öğrenme modülü — top beyninden ayrı
      this.motorLearning = new MotorLearningModule(this);
      window.GENESIS_API.motorLearning = {
        startTraining: (fast = false) => this.motorLearning.startTraining(fast),
        pause: () => this.motorLearning.pause(),
        test: (level = 1) => this.motorLearning.startTest(level),
        stopTest: () => this.motorLearning.stopTest(true),
        restoreBest: () => this.motorLearning.restoreBest(),
        useProcedural: () => this.motorLearning.useProcedural(),
        benchmark: () => this.motorLearning.benchmark(),
        isTesting: () => Boolean(this.motorLearning.test),
        getSummary: () => this.motorLearning.summary,
        getLiveResults: () => this.motorLearning.liveResults.slice(),
        getBenchmark: () => this.motorLearning.bench,
      };

      this.visor=new Visor(this);this.pair=new Pair(this);this.stage13=new Stage13(this);
      // Aşama 25: ilk açılışta yedek + şema sürümü (eski kayıtlar silinmez), gerçek top deneylerinin günlüğü
      try{this.migration25=migrate(localStorage)}catch(e){this.migration25={migrated:false,error:String(e)}}
      this.experiments25=new ExperimentLog(globalThis.localStorage??{getItem(){return null},setItem(){throw Error('yok')}});
      // Aşama 28: köken alanlı bilgi deposu; atışta önce model tahmini, sonra fizik ölçümü ayrı iddialar olarak saklanır
      this.facts28=new FactStore(globalThis.localStorage);
      this.env.onTrial=(t)=>{this.experiments25.record({who:0,goal:t.goal,action:t.action,result:t.result,detail:t.detail});
        if(Number.isFinite(t.force)&&Number.isFinite(t.measured)){const subj='kuvvet '+String(t.force).replace('.',',')+' n',f=v=>v.toFixed(2).replace('.',',')+' m';
          if(Number.isFinite(t.pred))this.facts28.add({who:0,subject:subj,predicate:'mesafe',value:f(t.pred),num:t.pred,origin:'tahmin',source:{type:'dünya modeli'}});
          this.facts28.add({who:0,subject:subj,predicate:'mesafe',value:f(t.measured),num:t.measured,origin:'gözlem',source:{type:'fizik ölçümü'}})}};
      // Aşama 27: merak puanlaması ve konuşma kişiliği (yaş yalnız üslubu etkiler)
      this.curiosity27=new Curiosity27(globalThis.localStorage);
      {let ages=DEFAULT_AGES;try{const p=JSON.parse(localStorage.getItem('genesis.persona.27')||'null');if(Array.isArray(p?.ages)&&p.ages.length===2&&p.ages.every(n=>[18,35].includes(n)))ages=p.ages}catch{}this.persona27=new Persona27(ages)}
      // Aşama 26: karakter bazında konuşma bağlamı, görüş kayıtları ve öğretim kökeni
      // Aşama 29: karakter başına mekânsal hafıza (sabit kimlik, son görülen konum; yalnız görüldüğünde güncellenir)
      this.space29=new SpaceMemory(globalThis.localStorage,{place:placeName});
      // Aşama 30: yol planlama (yalnız ara hedef verir; ışınlama yok)
      for(const p of PLACES37)if(!PLACES.some(q=>q.name===p.name))PLACES.push(p);
      this.nav30planner=new GridPlanner({obstacles:this.garden.walkableObstacles,gates:[labGate(this.garden)],areas:AREAS});
      this.nav30=[new Navigator(this.nav30planner),new Navigator(this.nav30planner)];
      const v3=w=>w?new THREE.Vector3(w.x,0,w.z):null;
      this.nav30agents=[{pos:()=>({x:this.robot.position.x,z:this.robot.position.z}),setWaypoint:w=>this.motor.setWaypoint(v3(w))},
       {pos:()=>({x:this.pair.peer.position.x,z:this.pair.peer.position.z}),setWaypoint:w=>this.pair.motor.setWaypoint(v3(w))}];
      this.go30=(who,q)=>{
       const c=parseGo(q,PLACES.map(p=>p.name));if(!c)return null;
       const me=who?'Ulaş':'GEN-01';
       if(c.unknown)return `“${c.unknown}” tanıdığım bir yer değil. Gidebileceğim yerler: bank, şarj istasyonu, havuz, saksı halkası, deney hattının başı, laboratuvar kapısı, sahil, seyir terası, çay masası, can simidi.`;
       let target,name,arrive=.45,snap=1.5;
       if(c.person){const t=c.person==='ulaş'?1:0;if(t===who)return 'Zaten '+me+' benim.';
        target=t?()=>({x:this.pair.peer.position.x,z:this.pair.peer.position.z}):()=>({x:this.robot.position.x,z:this.robot.position.z});name=t?'Ulaş':'GEN-01';arrive=1.2;snap=1.2}
       else{const p=PLACES.find(p=>p.name===c.place);target=()=>p;name=p.name[0].toLocaleUpperCase('tr')+p.name.slice(1);snap=p.snap}
       if(this.paused)return 'Simülasyon duraklatılmış. Önce “Devam” yaz.';
       if(!who){
        if(this.motor.mode==='manual')return 'Elle sürüş açık. Rota için Otonom moda geç.';
        this.motorLearning?.stopTest?.(false);if(this.env.activeTrial)this.env.abortApproach();this.env.trainingActive=false;
       }else{this.pair.mode='nav';this.pair.timer=0;}
       const spec={name,target,arrive,snap};
       const r=this.nav30[who].start(this.nav30agents[who],spec);
       if(r.ok&&!who){const t=this.goals31.request(name,spec);this.navTask0=t.id;if(this.sensors.energy<LOW)r.text+=` Ama enerjim %${Math.round(this.sensors.energy)}; önce şarja gideceğim, sonra bu göreve döneceğim.`}
       if(!r.ok&&who)this.pair.mode='wait';
       this.route30=r.ok?r.plan.path:null;this.route30who=who;
       if(!r.ok)setTimeout(()=>this.upset(who,'kapalı yol',r.text),400);
       return r.text};
      // Aşama 31: hedef ve karar yöneticisi (GEN-01)
      this.goals31=new GoalManager();
      this.chargeTo31=()=>{const n=this.nav30[0];if(this.env.phase!=='recharging'){this.env.phase='recharging';this.motor.state='charging';this.robot.setMood?.('charging',4)}
       if(this.motor.mode==='manual')return;const r=n.start(this.nav30agents[0],{name:'Şarj istasyonu',target:()=>({x:this.garden.chargerPos.x,z:this.garden.chargerPos.z}),arrive:.6,snap:1});
       this.navTask0=null;this.route30=r.ok?r.plan.path:null;this.route30who=0;if(!r.ok)this.motor.setWaypoint(this.garden.chargerPos)};
      this.goalTick31=dt=>{const G=this.goals31,n0=G.log.length;
       const acts=G.step({dt,paused:false,energy:this.sensors.energy,trialActive:!!this.env.activeTrial,wants:{experiment:!!this.env.trainingActive,explore:!!this.motorLearning?.test?.survey,social:['follow','meet'].includes(this.pair.mode)}});
       for(const x of acts){if(x.do==='suspend'&&x.task.params?.errand){G.cancelled.add(x.task.id);G.suspended=G.suspended.filter(t=>t!==x.task);if(this.errand32[0]?.joint&&this.joint33&&!this.joint33.over){this.errandTask0=null;this.nav30[0].stop(null);this.joint33drv.ended(0,{type:'failed',text:'Enerjim %18 altına indi; şarj olmam gerekiyor.'});this.errand32[0]?.cancel();continue}
        this.errand32[0]?.cancel();this.errandTask0=null;this.nav30[0].stop(null);const d=this.hands32.drop(0,'şarj için elimdekini bıraktım; bu taşıma görevini yeniden başlatmayacağım.');this.event22?.('unsure',d.ok?d.text:'Şarj için “'+x.task.label+'” görevini bıraktım; yeniden başlatmayacağım.',0)}
        else if(x.do==='suspend')this.nav30[0].stop(null);else if(x.do==='endCharge'){if(this.env.phase==='recharging')this.env.phase='idle';this.motor.state='exploring'}else if(x.do==='charge'){this.chargeTo31();this.progress?.add(0,'charge')}
        else if(x.do==='resume'){const r=this.nav30[0].start(this.nav30agents[0],x.task.params);if(r.ok){this.navTask0=x.task.id;this.route30=r.plan.path;this.route30who=0}else G.finish(x.task.id,false,r.text)}}
       const e=G.log.length>n0?G.log.at(-1):null;if(e&&['charge','user','safety'].includes(e.goal)&&!(e.goal==='user'&&!/Şarj bitti/.test(e.reason)))this.event22?.(e.goal==='charge'?'unsure':e.goal==='safety'?'surprised':'happy',e.reason,0)};
      // Aşama 32: nesne etkileşimi (gerçek gövdeler; konum ataması yok)
      const P=this.physics,ent=id=>P.bodies.get(id);
      this.hands32=new Hands({state:id=>P.getBodyState(id),size:id=>{const e=ent(id);return e?.radius||e?.halfExtents?.x||.2},mass:id=>ent(id)?.mass||1,setVel:(id,v)=>P.setLinearVelocity(id,v),carry:(id,on)=>P.setCarried(id,on),impulse:(id,j)=>P.applyImpulse(id,j)},
       [{name:'GEN-01',pos:()=>this.robot.position,yaw:()=>this.robot.yaw,vel:()=>this.robot.velocity,walk:w=>this.motor.setWaypoint(w?new THREE.Vector3(w.x,0,w.z):null),hand:()=>({x:this.robot.position.x+Math.sin(this.robot.yaw)*.5,y:.68,z:this.robot.position.z+Math.cos(this.robot.yaw)*.5})},
        {name:'Ulaş',pos:()=>this.pair.peer.position,yaw:()=>this.pair.peer.yaw,vel:()=>this.pair.peer.velocity||{x:0,z:0},walk:w=>this.pair.motor.setWaypoint(w?new THREE.Vector3(w.x,0,w.z):null),hand:()=>({x:this.pair.peer.position.x+Math.sin(this.pair.peer.yaw)*.5,y:.7,z:this.pair.peer.position.z+Math.cos(this.pair.peer.yaw)*.5})}]);
      P.held={has:id=>this.hands32.shielded(id)};
      this.errand32=[null,null];
      this.navStart32=(who,spec)=>{if(!who){this.motorLearning?.stopTest?.(false);if(this.env.activeTrial)this.env.abortApproach();this.env.trainingActive=false}else{this.pair.mode='nav';this.pair.timer=0}
       const r=this.nav30[who].start(this.nav30agents[who],spec);if(!r.ok&&who)this.pair.mode='wait';if(r.ok){this.route30=r.plan.path;this.route30who=who}return r};
      const objId=(key,who)=>{const g=this.garden,me=who?this.pair.peer.position:this.robot.position;
       const ids=key==='top'?[g.experimentBallId,...g.extraBallIds]:key==='küp-mavi'?[g.cubeIds[3]]:key==='küp-mor'?[g.cubeIds[5]]:g.cubeIds;
       const held=this.hands32.held[who];if(held&&ids.includes(held))return held;
       return ids.map(id=>({id,s:P.getBodyState(id)})).filter(o=>o.s).sort((a,b)=>Math.hypot(a.s.pos.x-me.x,a.s.pos.z-me.z)-Math.hypot(b.s.pos.x-me.x,b.s.pos.z-me.z))[0]?.id};
      this.obj32=(who,q)=>{
       const c=parseObjectCmd(q,OBJECT_FORMS,PLACES.map(p=>p.name));if(!c)return null;if(c.error)return c.error;
       if(this.paused)return 'Simülasyon duraklatılmış. Önce “Devam” yaz.';
       if(c.drop){this.errand32[who]?.cancel();return this.hands32.drop(who).text}
       if(!who&&this.motor.mode==='manual')return 'Elle sürüş açık. Otonom moda geçersen yapabilirim.';
       if(!who&&this.sensors.energy<LOW)return `Enerjim %${Math.floor(this.sensors.energy)}; taşıma işine başlamadan önce şarj olmalıyım.`;
       const id=objId(c.obj,who);if(!id)return 'O nesneyi sahnede bulamadım.';
       const nm={top:'Top','küp-mavi':'Mavi küp','küp-mor':'Mor küp','küp':'Küp'}[c.obj];
       const steps=c.verb==='al'?[{approach:id,name:nm},{pick:id}]:c.verb==='it'?[{approach:id,name:nm},{push:id}]:(()=>{const p=PLACES.find(p=>p.name===c.to);return[{approach:id,name:nm},{pick:id},{go:{name:p.name[0].toLocaleUpperCase('tr')+p.name.slice(1),target:()=>p,snap:p.snap}},{drop:true}]})();
       const label=nm+(c.verb==='al'?'yu alma':c.verb==='it'?'yu itme':'yu '+c.to+' yerine götürme');
       this.errand32[who]?.cancel();this.nav30[who].stop(null);
       if(!who){const t=this.goals31.request(label,{errand:true});this.errandTask0=t.id;this.navTask0=null}
       const E=new Errand(steps,{who,hands:this.hands32,go:spec=>this.navStart32(who,spec),say:t=>this.event22?.('happy',t,who)},label);
       this.errand32[who]=E;const r=E.start();if(r.type!=='step')this.end32(who,r);return r.text};
      this.end32=(w,r)=>{if(!r)return;if(r.type==='step'){this.event22?.('calm',r.text,w);return}
       if(r.type==='failed'&&!this.errand32[w]?.joint){if(/taşıyor|tutuyor/.test(r.text||''))setTimeout(()=>this.upset(w,'nesne başkasında',r.text),400);else if(/elimden kaydı/.test(r.text||''))this.upset(w,'elden kaydı',r.text)}
       if(this.errand32[w]?.joint&&this.joint33&&!this.joint33.over){this.joint33drv.ended(w,r);return}
       if(!w&&this.errandTask0!=null){this.goals31.finish(this.errandTask0,r.type==='done',r.type==='done'?'':r.text);this.errandTask0=null}
       if(w&&this.pair.mode==='nav')this.pair.mode='wait'};
      // Aşama 33: ortak görev (rol paylaşımı; konuşmalar görev durumundan)
      this.joint33=null;
      this.joint33cmd=(who,q)=>{const c=parseJoint(q,PLACES.map(p=>p.name));if(!c)return null;if(c.error)return c.error;
       const J=this.joint33;
       if(c.status)return J?J.status():'Henüz ortak görev başlatılmadı.';
       if(c.cancel){if(!J||J.over)return 'Süren bir ortak görev yok.';this.joint33drv.apply(J.cancel('kullanıcı istedi'));return 'Ortak görevi iptal ettim.'}
       if(this.paused)return 'Simülasyon duraklatılmış. Önce “Devam” yaz.';
       if(J&&!J.over)return 'Zaten süren bir ortak görev var: '+J.status();
       if(this.sensors.energy<LOW)return `GEN-01'in enerjisi %${Math.floor(this.sensors.energy)}; ortak göreve şarjdan sonra başlayalım.`;
       const place=PLACES.find(p=>p.name===c.place),pos=w=>w?this.pair.peer.position:this.robot.position;
       const J2=new JointTask({areaCenter:P0=>this.nav30planner.snapGoal({x:P0.x,z:P0.z},P0.snap),names:['GEN-01','Ulaş'],place:{...place,name:place.name},ballOf:w=>objId('top',w),
        ballState:()=>{const s=P.getBodyState(J2.ballId);return{x:s.pos.x,y:s.pos.y,z:s.pos.z,held:this.hands32.holder(J2.ballId)!=null,speed:s.vel.length()}},
        clutter:()=>this.garden.cubeIds.map(id=>({id,s:P.getBodyState(id)})).filter(o=>o.s).map(o=>({id:o.id,x:o.s.pos.x,z:o.s.pos.z})),
        dist:(w,p)=>Math.hypot(pos(w).x-p.x,pos(w).z-p.z)});
       this.joint33=J2;
       this.joint33drv=createDriver(J2,{say:(w,t)=>this.event22?.(/başard|Kabul|Devrald/.test(t)?'happy':/Yapamad|getiremedim|hazırlayamadım/.test(t)?'surprised':'curious',t,w),
        drop:w=>this.hands32.drop(w),cancel:w=>{this.errand32[w]?.cancel();this.nav30[w].stop(null);if(w&&this.pair.mode==='nav')this.pair.mode='wait'},
        end:r=>{if(r.ok){this.record36?.('ortak');this.progress.add(0,'joint');this.progress.add(1,'joint');this.duygu.success(0,'ortak görev');this.duygu.success(1,'ortak görev')}else if(!/iptal/.test(r.text)){this.upset(0,'ortak görev',r.text);setTimeout(()=>this.upset(1,'ortak görev',r.text),900)}J2.history.forEach(h=>{const m=h.match(/→ (GEN-01|Ulaş):/);if(m)this.progress.add(m[1]==='Ulaş'?1:0,'jointHelp')});this.event22?.(r.ok?'happy':'unsure',r.text,0);if(this.errandTask0!=null){this.goals31.finish(this.errandTask0,r.ok,r.ok?'':r.text);this.errandTask0=null}},
        run:(w,steps,label)=>{this.errand32[w]?.cancel();this.nav30[w].stop(null);
         if(!w){const t=this.goals31.request('Ortak görev: '+label,{errand:true});this.errandTask0=t.id;this.navTask0=null}
         const E=new Errand(steps,{who:w,hands:this.hands32,go:spec=>this.navStart32(w,spec),say:t=>this.event22?.('happy',t,w)},label);E.joint=true;this.errand32[w]=E;return E.start()}});
       const ev=J2.start(who);setTimeout(()=>this.joint33drv.apply(ev),0);
       return 'Ortak görev isteği: topu '+place.name+' yanına birlikte götürmek.'};
      // Duygu: üzülme senaryoları ve zamanla öğrenilen başa çıkma (simüle; gerçek his değil)
      this.day36panel=mountDay(this);
      this.voice38panel=mountVoice(this);
      this.perf39panel=mountPerf(this);mountKamera(this);
      this.share35=new TransferLedger();this.lineVariety=new LineVariety();
      this.duygu=new Duygu(globalThis.localStorage);this.lastCmd=[null,null];this.duyguChain=[0,0];
      const NM=['GEN-01','Ulaş'];
      const retry=(w,ms)=>setTimeout(()=>{const q=this.lastCmd[w];if(!q||this.paused||!this.say10)return;if(this.duyguChain[w]>=2){this.event22?.('calm','Şimdilik bırakıyorum; istersen sonra yeniden söyle.',w);return}
       this.duyguChain[w]++;this.pair.switch?.(w);this.retrying=true;try{this.say10(q)}finally{this.retrying=false}},ms);
      this.upset=(w,kind,detail='')=>{const r=this.duygu.upset(w,kind,detail);if(!r)return;this.record36?.('üzüntü',kind);const o=1-w;
       this.event22?.('sad',sadLine(w,kind,r.strategy,r.seen,NM[o]),w);
       if(this.duygu.sad[w]>.5)setTimeout(()=>this.event22?.('happy',COMFORT[o],o),1800);
       if(kind==='tahmin tutmadı')return;            // deney sürüyor; bir sonraki atış sonucu belirler
       if(r.strategy==='yeniden dene')retry(w,3500);
       else if(r.strategy==='mola ver')retry(w,10000);
       else setTimeout(()=>{                           // yardım iste: ortak gerçek bir eylem
        if(kind==='kapalı yol'&&/kapı/.test(detail)&&!this.garden.doorOpen){this.garden.toggleDoor(true);this.event22?.('happy','Kapıyı açtım, şimdi geçebilirsin.',o)}
        else if(kind==='nesne başkasında'){const h=this.hands32.held.findIndex((id,i)=>i!==w&&id);if(h>=0){this.hands32.drop(h,'bıraktım; arkadaşım alsın.');this.event22?.('happy','Al, senin olsun.',h)}else this.event22?.('curious','Şu an kimse tutmuyor; bir daha dene.',o)}
        else this.event22?.('curious',w?'Yanındayım, birlikte deneyelim.':'Birlikte bir daha deneyelim.',o);
        retry(w,3000)},1500)};
      // Aşama 34: rampa deneyi (önce tahmin, sonra ölçüm)
      this.ramp34panel=mountRamp(this,THREE);
      // Seviye: gerçek kayıtlardan beceri puanları
      this.progress=new Progress(globalThis.localStorage);
      {const pk=this.hands32.pick.bind(this.hands32),pu=this.hands32.push.bind(this.hands32);
       this.hands32.pick=(w,id)=>{const r=pk(w,id);if(r.ok){this.progress.add(w,'pick');this.record36?.('taşıma');this.duygu.success(w,'nesne başkasında')||this.duygu.success(w,'elden kaydı')}return r};
       this.hands32.push=(w,id,...x)=>{const r=pu(w,id,...x);if(r.ok)this.progress.add(w,'push');return r}}
      this.seviyeSrc=w=>{const eye=this.pair?.eyes?.[w],rows=this.memory24?.rows||[],ex=(this.experiments25?.rows||[]).filter(r=>r.who===w);
       let conflicts=0;try{conflicts=this.facts28.conflicts(w).length}catch{}
       return{words:new Set((eye?.memory||[]).map(e=>e.name)).size,facts:this.facts28.claims.filter(c=>c.who===w).length,conflicts,
        journal:rows.filter(r=>r.who===w).length,research:rows.filter(r=>r.who===w&&(r.kind==='Vikipedi'||r.kind==='Crossref')).length,
        asked:Object.keys(this.curiosity27?.s?.[w]?.asked||{}).length,places:this.space29?.m?.[w]?.size||0,
        experiments:ex.length,hits:ex.filter(r=>r.success).length,counters:this.progress.get(w),chargedOnce:!w&&this.goals31.log.some(e=>e.goal==='charge')}};
      this.seviyeText=w=>{const sk=skills(this.seviyeSrc(w)),L=level(sk),best=sk.slice().sort((x,y)=>y.score-x.score)[0],low=sk.slice().sort((x,y)=>x.score-y.score)[0];
       return `Seviye ${L.n} (${L.name}). En iyi olduğum: ${best.name.toLocaleLowerCase('tr')} (${best.score}/100). En zayıf: ${low.name.toLocaleLowerCase('tr')} (${low.score}/100). Bilincim yok; bunlar yaptığım işlerin sayısı.`};
      this.stop30=(reason)=>{if(this.ramp34?.running)this.ramp34.stop('kullanıcı “Dur” dedi');if(this.joint33&&!this.joint33.over)this.joint33drv.apply(this.joint33.cancel('kullanıcı “Dur” dedi'));this.goals31.cancelAll('kullanıcı “Dur” dedi');this.errand32.forEach(e=>e?.cancel());this.errandTask0=null;let any=false;this.nav30.forEach((n,i)=>{if(n.active){any=true;n.stop(null);if(i&&this.pair.mode==='nav')this.pair.mode='wait'}});this.route30=null;return any};
      addEventListener('pagehide',()=>this.space29.save(true));
      // BABA. kabuğu: kaydet ve duraklat (SDK yoksa etkisiz)
      globalThis.BABASDK?.on?.('save',()=>{this.space29.save(true);this.facts28?.save();this.context26?.save();this.duygu?.save()});globalThis.BABASDK?.on?.('pause',()=>this.voice38?.stop());
      {const g=this.garden;this.track29=[...[g.experimentBallId,...g.extraBallIds].map((id,i)=>({id,label:'top-'+(i+1),color:'Turuncu'})),{id:g.cubeIds[3],label:'küp-mavi',color:'Mavi'},{id:g.cubeIds[5],label:'küp-mor',color:'Mor'},...LANDMARKS37.map(L=>({id:L.id,label:L.id,color:L.color,static:{x:L.x,y:L.y,z:L.z}}))].filter(t=>t.id);this.area37=new AreaWatch()}
      this.context26=new Context26(globalThis.localStorage,{journal:()=>this.memory24?.rows||[],experiments:()=>this.experiments25?.rows||[],vocabulary:w=>this.pair.eyes[w].memory.map(e=>e.name),space:(w,obj)=>this.space29.where(w,obj)});
      this.pair.eyes.forEach((eye,i)=>{const teach=eye.teach.bind(eye);eye.teach=(o,label)=>{const before=eye.memory.length;teach(o,label);if(eye.memory.length!==before||label?.trim()){const nm=label.trim().slice(0,30);this.context26.taughtBy(i,nm,USER_NAME,this.context26.via||'vizörde');this.context26.setObject(i,nm);if(o?.color)this.facts28.add({who:i,subject:nm,predicate:'renk',value:o.color,origin:'öğretim',source:{type:USER_NAME}});if(o?.shape)this.facts28.add({who:i,subject:nm,predicate:'şekil',value:o.shape,origin:'öğretim',source:{type:USER_NAME}})}this.context26.via=null}});
      {const ex=this.pair.exchange.bind(this.pair);this.pair.exchange=()=>{const names=this.pair.eyes.map(e=>new Set(e.memory.map(x=>x.name.trim().toLocaleLowerCase('tr'))));const msg=ex();
        this.pair.eyes.forEach((e,i)=>{for(const n of new Set(e.memory.map(x=>x.name.trim().toLocaleLowerCase('tr'))))if(!names[i].has(n)){const from=1-i;this.context26.taughtBy(i,n,from?'Ulaş':'GEN-01','yakın paylaşımla',this.context26.firstSource(from,n)||'bilinmiyor')}});return msg}}
      studio(this);mountTalk(this);
      window.GENESIS_API.stage13={start:()=>this.stage13.startAuto(),stop:()=>this.stage13.stopAuto(),ask:(q)=>this.stage13.command(String(q).trim().toLocaleLowerCase('tr').replace(/[.!?,]+$/,'')),events:()=>this.stage13.store.list(),exportEvents:()=>this.stage13.store.exportData(),state:()=>({auto:this.stage13.settings.auto,mode:this.stage13.store.mode,open:Object.values(this.stage13.meta).filter(Boolean).map(m=>({action:m.action,owned:m.owned})),last:this.stage13.lastDecision&&{action:this.stage13.lastDecision.action,forced:this.stage13.lastDecision.forced},current:this.stage13.current})};
      this._bindResize();
      window.addEventListener('beforeunload', () => this.dispose());

      this.hud.refreshAll(true);
      if (loader) {
        loader.classList.add('hidden');
        setTimeout(() => loader.remove(), 450);
      }

      this._lastTime = performance.now();
      this._loop(this._lastTime);
    } catch (err) {
      console.error('GENESIS-08 başlatma hatası:', err);
      if (loaderText) loaderText.textContent = `Başlatma hatası: ${err.message}`;
    }
  }

  _initRenderer(mount) {
    this.scene = new THREE.Scene();

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.08, 180);

    if(!document.createElement("canvas").getContext("webgl2")){this.renderer=this.composer=new Plan(this,mount,w,h);return}
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(this.renderer.domElement);

    // Subtle Bloom post-processing pipeline
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.45, 0.86);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  setQualityPreset(preset) {
    this.qualityPreset = preset;
    // Aşama 39: düzeyler ve otomatik seçim Perf39.js'te; ölçüm mountPerf'te
    this.perf39?.apply(preset === 'auto' ? this.perf39.gov.level : preset);
  }

  _bindResize() {
    window.addEventListener('resize', () => {
      const mount = document.getElementById('viewport');
      if (!mount || this._disposed) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
    });
  }

  _loop(now) {
    if (this._disposed) return;
    this._rafId = requestAnimationFrame((t) => this._loop(t));

    const realDt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this.perf39?.tick(now - this._lastTime);
    this._lastTime = now;

    if (!this.paused) {
      const simDt = realDt * this.simSpeed;
      const subSteps = Math.max(1, Math.ceil(this.simSpeed));
      const stepDt = simDt / subSteps;

      for (let i = 0; i < subSteps; i++) {
        this.env.update(stepDt);
        this.motorLearning?.update(stepDt);
        this.motor.update(stepDt, this.motor.externalPolicy ? this.env.observe() : this.sensors.getLastObservation());
        this.pair.update(stepDt);this.stage13?.update(stepDt);
        if(this.hands32){for(const ev of this.hands32.update(stepDt)){const w=ev.who;this.errand32[w]?.cancel();this.end32(w,{type:'failed',text:ev.text});this.event22?.('surprised',ev.text,w)}this.robot.carry32=this.hands32.liftAmount(0);this.pair.peer.carry32=this.hands32.liftAmount(1)}
        this.physics.step(stepDt);
        if(this.nav30)for(let w=0;w<2;w++){const e=this.nav30[w].tick(stepDt);if(!e)continue;
         const fin=e.type!=='replan'&&e.type!=='recover';
         if(e.type==='arrived'){this.progress?.add(w,'arrive');this.record36?.('varış');this.duygu.success(w,'kapalı yol')}
         if((e.type==='unreachable'||e.type==='stuck')&&!this.errand32?.[w]?.joint)this.upset(w,'kapalı yol',e.text);
         if(fin){if(w&&this.pair.mode==='nav')this.pair.mode='wait';if(this.route30who===w)this.route30=null;
          if(!w&&this.navTask0!=null){this.goals31.finish(this.navTask0,e.type==='arrived',e.text.replace(/^Durdum\.? */,''));this.navTask0=null}}
         else if(this.route30who===w)this.route30=this.nav30[w].active?.path||null;
         this.event22?.(e.type==='arrived'?'happy':fin?'surprised':'unsure',e.text,w);
         const E32=this.errand32?.[w];if(fin&&E32&&!E32.done){const r=E32.navEnded(e.type==='arrived',e.text);if(r){this.event22?.(r.type==='failed'?'surprised':r.type==='done'?'happy':'calm',r.text,w);if(r.type!=='step')this.end32(w,r)}}}
        this.goalTick31?.(stepDt);
        this.ramp34?.tick(stepDt);
        this.duygu?.tick(stepDt);
        this.share35?.tick(stepDt);
        this.life36?.tick(stepDt);
        if(this.joint33&&!this.joint33.over)this.joint33drv.tick(stepDt);
      }
      this.lighting.update(simDt);
      this.sahil37?.update(realDt,this.camera);
      if(this.voice38){const L=this.voice38.tick(realDt);this.robot.voiceLevel=L[0]}
      this.garden.update(realDt, this.lighting.windTime, this.lighting.windStrength);
    }

    this.cameraRig.subject21=this.pair.which?this.pair.peer:this.robot;
    this.cameraRig.update(realDt);
    this.kamera?.update(realDt,now);

    if (this.useBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if(!this.paused)this.visor.update(now);
    if(!this.paused&&!this.visor.frozen&&this.context26&&now>(this._ctxNext||0)){this._ctxNext=now+500;const w=this.pair.which,body=w?this.pair.peer:this.robot;const img=this.visor.img,W=img?.width||0,H=img?.height||0,flat=!!this.renderer.flat,v3=this._v29||(this._v29=new THREE.Vector3());
      const cands=W?this.track29.map(t=>{const st=t.static?{pos:t.static}:this.physics.getBodyState(t.id);if(!st)return null;let px,py;
        if(flat){px=(st.pos.x-body.position.x)*25+W/2;py=(st.pos.z-body.position.z)*25+H/2}
        else{v3.set(st.pos.x,st.pos.y,st.pos.z).project(this.visor.camera);if(v3.z<-1||v3.z>1)return null;px=(v3.x+1)/2*W;py=(1-v3.y)/2*H}
        return {id:t.label,color:t.color,px,py,x:st.pos.x,z:st.pos.z}}).filter(Boolean):[];
      for(const ww of [0,1]){const B=ww?this.pair.peer.position:this.robot.position,ev=this.area37?.update(ww,B.x,B.z);if(ev){const t=ev.to==='sahil'?(ww?'Sahile geldik! Deniz buradan ne güzel görünüyor.':`Bahçeden sahile geçtim (x ${B.x.toFixed(1).replace('.',',')} m). Hafızam ve nesne kimlikleri aynı.`):(ww?'Bahçeye döndük.':'Sahilden bahçeye döndüm; kayıtlarım yerinde.');this.event22?.('curious',t,ww);this.memory24?.note(ww,'Dünya',ev.to==='sahil'?'Sahil':'Bahçe',t)}}
            this.blob29=this.blob29||new Map();for(const o of this.visor.seen){const m=matchBlob(o,cands);if(m)this.blob29.set(w+':'+o.id,m.id);if(m)this.space29.observe(w,{id:m.id,name:o.name||null,color:o.color,shape:o.shape,x:m.x,z:m.z})}
      for(const o of this.visor.seen)if(o.name){this.context26.sighting(w,o.name,body.position.x,body.position.z);if(o.color)this.facts28?.add({who:w,subject:o.name,predicate:'renk',value:o.color,origin:'gözlem',source:{type:'vizör'}})}}
    // Throttled HUD updates to avoid unnecessary DOM/Canvas overhead
    this.studioUpdate?.();
    this._hudTimer += realDt;
    this._chartTimer += realDt;
    if (this._hudTimer >= 0.12) {
      const redrawCharts = this._chartTimer >= 0.42;
      this.hud.refreshAll(redrawCharts);
      this.motorLearning?.refreshUI(redrawCharts);
      this._hudTimer = 0;
      if (redrawCharts) this._chartTimer = 0;
    }
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    cancelAnimationFrame(this._rafId);
    this.env?.saveState(true);
    this.cameraRig?.dispose();
    this.visor?.dispose();
    this.pair?.peer.dispose();this.robot?.dispose();
    this.garden?.dispose();
    this.lighting?.dispose();
    this.textures?.dispose();
    this.physics?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}

const app = new GenesisStage05App();
app.init();
