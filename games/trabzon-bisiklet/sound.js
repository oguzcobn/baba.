'use strict';
/* ---- ses: açılışta yumuşak ezgi (kendi bestemiz), sonra gerçek kayıtlardan çevre sesi (ses/*.mp3) ve gerçek bisiklet kayıtları (ses/b_*.mp3) ---- */
const LOOP={kus:32.5,sehir:23.1,kalabalik:15.1,gece:18.5,dere:16.5083,dalga:40.5,ruzgar:13.3,yagmur:16.5,liman:34.4953,stat:18};
const BLOOP={b_asfalt: 9.2, b_tas: 11.2, b_pedal: 7.1, b_bosta: 1.9};
let AC,OUT,MUZ=null,mz=0,amb={},bk={},shot={},sut=9,but=0,pedal=0,cob=false,brk=false,bt=0,soundOn=true;
const DEN=new Map(),dk=(x,z)=>Math.floor(x/120)+','+Math.floor(z/120);for(const b of OSM.blds){const k=dk(b[0],b[1]);DEN.set(k,(DEN.get(k)||0)+1)}
const dens=(x,z)=>{let s=0;for(const a of[-60,60])for(const b of[-60,60])s+=DEN.get(dk(x+a,z+b))||0;return Math.min(1,s/36)};
function audio(){if(AC)return;try{
 // geniş tampon: görüntü ağırken ses çatırdamasın
 AC=new(window.AudioContext||webkitAudioContext)({latencyHint:'playback'});const cp=AC.createDynamicsCompressor(),lp=AC.createBiquadFilter();cp.threshold.value=-14;cp.knee.value=14;cp.ratio.value=3.2;cp.attack.value=.005;cp.release.value=.22;lp.type='lowpass';lp.frequency.value=15000;lp.Q.value=.5;OUT=AC.createGain();OUT.gain.value=0;OUT.connect(lp).connect(cp).connect(AC.destination);if(soundOn)OUT.gain.setTargetAtTime(1,AC.currentTime+.05,1.1);
 {const g=AC.createGain();g.gain.value=0;g.connect(OUT);MUZ=g.gain;load('muzik',b=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=.15;s.loopEnd=48.15;s.connect(g);s.start(0,.15)})}
 for(const n in LOOP){const g=AC.createGain();g.gain.value=0;g.connect(OUT);amb[n]={g:g.gain,v:0};
  load(n,b=>{amb[n].b=b;const s=AC.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=.15;s.loopEnd=.15+LOOP[n];s.connect(g);s.start(0,.15+Math.random()*LOOP[n]*.9);amb[n].ok=true})}
 // bisiklet: hepsi gerçek kayıt; hız kaydın çalma hızını ve düzeyini değiştirir
 for(const n in BLOOP){const g=AC.createGain();g.gain.value=0;g.connect(OUT);const o=bk[n]={g:g.gain};load(n,b=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=.15;s.loopEnd=.15+BLOOP[n];s.connect(g);s.start(0,.2);o.r=s.playbackRate})}
 for(const n of['b_fren','b_zil','a_asfalt','a_tas','a_ahsap','a_cimen','a_toprak'])load(n,b=>{shot[n]=b});
}catch(e){AC=null}}
/* telefonda sesler 24 kHz tek kanala açılır: 140 MB yerine 35 MB */
const sesCoz=b=>new Promise((o,e)=>{let D=AC;if(TEL)try{D=new(window.OfflineAudioContext||webkitOfflineAudioContext)(1,1,24000)}catch(x){D=AC}D.decodeAudioData(b,o,e)}).then(b=>{if(!TEL||b.numberOfChannels<2)return b;const m=AC.createBuffer(1,b.length,b.sampleRate),d=m.getChannelData(0),x=b.getChannelData(0),y=b.getChannelData(1);for(let i=0;i<d.length;i++)d[i]=(x[i]+y[i])*.5;return m});
let kuy=Promise.resolve();const load=(n,f)=>{kuy=kuy.then(()=>fetch('ses/'+n+'.mp3?v=3')).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>sesCoz(b)).then(f).catch(()=>{})};
function play(n,v,r=1){if(!AC||!shot[n])return;const s=AC.createBufferSource(),g=AC.createGain();s.buffer=shot[n];s.playbackRate.value=r;g.gain.value=v;s.connect(g).connect(OUT);s.start()}
/* ---- ayak sesi: gerçek kayıtlar (Kenney, CC0). Zemin başına 4 örnek; aynı örnek üst üste gelmez, tonu hafif değişir ---- */
let aySon=-1;const AYS={say:0,son:''};
function ayakSes(ad,v,hz){AYS.say++;AYS.son=ad;const cm=ad==='camur',b=shot['a_'+(cm?'toprak':ad)];if(!AC||!b)return;let i=Math.random()*4|0;if(i===aySon)i=(i+1)%4;aySon=i;const s=AC.createBufferSource(),g=AC.createGain();s.buffer=b;s.playbackRate.value=(cm?.72:.93)+Math.random()*.14+(hz>3?.05:0);g.gain.value=v*(ad==='cimen'?.78:cm?.92:1);s.connect(g).connect(OUT);s.start(0,i*.4,.42);if(cm&&typeof SIC!=='undefined'&&SIC.ses)SIC.ses(clamp(.06+hz*.022,.06,.16))}
/* ---- üç boyutlu yerel sesler: kaynağa yaklaşınca başlar, yönü ve uzaklığı kulaktan bellidir ---- */
const S3=[];const ses3=(n,p,v,r=6,ko,R=70)=>{const o={n,p,v,r,ko,R};S3.push(o);return o};
function ses3Tik(t){const L_=AC.listener,e=cam.matrixWorld.elements,P=cam.position,f=[-e[8],-e[9],-e[10]],u=[e[4],e[5],e[6]];if(L_.positionX){const q=(p,v)=>p.setTargetAtTime(v,t,.06);q(L_.positionX,P.x);q(L_.positionY,P.y);q(L_.positionZ,P.z);q(L_.forwardX,f[0]);q(L_.forwardY,f[1]);q(L_.forwardZ,f[2]);q(L_.upX,u[0]);q(L_.upY,u[1]);q(L_.upZ,u[2])}else{L_.setPosition(P.x,P.y,P.z);L_.setOrientation(...f,...u)}
 for(const o of S3){const d=Math.hypot(o.p[0]-P.x,o.p[1]-P.y,o.p[2]-P.z),ac=d<o.R&&(!o.ko||o.ko()),b=amb[o.n]?.b;if(ac&&!o.s&&b){const s=AC.createBufferSource(),p=AC.createPanner(),g=AC.createGain();s.buffer=b;s.loop=true;s.loopStart=.15;s.loopEnd=.15+LOOP[o.n];p.panningModel=TEL?'equalpower':'HRTF';p.distanceModel='inverse';p.refDistance=o.r;p.rolloffFactor=1.5;if(p.positionX){p.positionX.value=o.p[0];p.positionY.value=o.p[1];p.positionZ.value=o.p[2]}else p.setPosition(...o.p);g.gain.value=0;g.gain.setTargetAtTime(o.v,t,.8);s.connect(g).connect(p).connect(OUT);s.start(0,.15+Math.random()*LOOP[o.n]*.8);o.s=s;o.g=g}else if(!ac&&o.s){const s=o.s;o.g.gain.setTargetAtTime(0,t,.3);s.stop(t+1.4);o.s=null}}}
function bell(){play('b_zil',.55)}
/* bulunulan yere göre karışım (0-1) */
function mix(){const r=S.mode==='ride',x=r?S.x:cam.position.x,z=r?S.z:cam.position.z,up=r?0:Math.max(0,cam.position.y-ground(x,z)-3),far=Math.exp(-up/130),night=G_.gece.value,wet=G_.yag.value;
 const D=dens(x,z),main=1-sm(12,130,nearRoad(x,z,3,s=>RD[s[2]].t!=='main').d),sea=1-sm(12,240,inland(x,z)),near=(id,a,b)=>1-sm(a,b,Math.hypot(L[id].p[0]-x,L[id].p[1]-z));
 const nr=nearRoad(x,z,2),R0=nr.o&&nr.d<14?RD[nr.o[2]]:null,walk=R0&&WALK.test(R0.n)?1:0,[u,w]=sL(x,z),e=Math.hypot(Math.max(0,Math.abs(u)-55),Math.max(0,Math.abs(w)-40)),bowl=1-sm(45,260,e);
 const crowd=Math.max(walk,near('meydan',45,150),near('bedesten',25,110),near('kpz',45,110),near('boztepe',25,90)*.8,near('ganita',25,100)*.8,near('zagnos',20,90)*.5),vad=near('vadi',35,130),gd=golD(x,z),gol=inSr(x,z)?1:0,akar=gol?Math.max(...L_DERE.map(D=>1-sm(6,55,Math.min(...D.map(q=>Math.hypot(q[0]-x,q[1]-z)))))):0,park=Math.max(isGreen(x,z)?1:0,vad,gol);
 if(z>2e4)return{r,R0,wet,m:{sehir:0,kalabalik:.10*(1-night),kus:(1-night)*lerp(1,.25,wet)*.75,gece:night*.6,dalga:0,liman:0,dere:.34,stat:0,yagmur:wet*.85,ruzgar:.32+wet*.18}};
 return{r,R0,wet,m:{
  sehir:(.1+.36*D+.5*main)*(1-.4*vad)*lerp(1,.55,night)*(.35+.65*far)*(1-.6*bowl),
  kalabalik:crowd*lerp(.62,.35,night)*lerp(1,.5,wet)*far,
  kus:(1-night)*lerp(1,.25,wet)*clamp(.18+.7*park+.55*(1-D)*(1-park)-.5*main*(1-vad)-.3*crowd,0,1)*far*.75*(1-.8*bowl),
  gece:night*clamp(.25+.6*(1-D)+.3*park-.4*main,0,.9)*far*.6,
  dalga:sea*.95*far,
  liman:near('liman',150,420)*.6*far,
  dere:Math.max((1-sm(14,95,degDist(x,z)))*.8,vad*.4,akar*.7,gol*(1-sm(3,45,-gd))*.14)*far,
  stat:(MAC.e==='mac'?.75:0)*bowl+(.08*bowl+.92*(1-sm(8,70,e)))*(1-sm(0,120,up)*.6)*.95*(bowl>0?1:0),
  yagmur:wet*.85,
  ruzgar:clamp((r?Math.pow((VHC.ak?VHC.ak.hiz()*.7:Math.abs(S.v))/14,1.6)*.6:.18)+sm(90,340,r?S.y:cam.position.y)*.25+sea*.06,0,.75)}}}
let SM=null;const SES_K={kus:.55,gece:.5,dere:.65,yagmur:.7,liman:.6,kalabalik:.7,sehir:.7,stat:.85,dalga:.8,ruzgar:.75};
function sound(dt){if(!AC||!OUT)return;const t=AC.currentTime;
 // ezgi yalnız görev başında ve sonunda (MZK)
 mz=S.mode==='ride'?mz+dt:S.mode==='fly'?Math.min(mz,22):0;const gir=S.mode==='intro'?.12:S.mode==='dive'?.3:S.mode==='ride'?.35+.65*sm(0,14,mz):1;MUZ.setTargetAtTime(MZK.hedef(dt),t,1.1);
 if((sut+=dt)>.2){sut=0;SM=mix();ses3Tik(t);const kp=MKZ.some(m=>m.ic&&m.d(cam.position.x,cam.position.z)>0)?.28:VHC.ak&&!VHC.ak.iki&&!VHC.ak.tekne&&VKM.i===2?.45:1;for(const n in amb)if(amb[n].g)amb[n].g.setTargetAtTime(SM.m[n]*HAV.ses(n)*gir*kp*(SES_K[n]||.8),t,kp<1||SM.kp<1?.5:1.3);SM.kp=kp;cob=!!(SM.R0&&(SM.R0.tex==='cobble'||SM.R0.t==='walk'))}
 if((but+=dt)<.06)return;but=0;
 const v=SM.r&&!VHC.ak&&OYN.d==='BISIKLET'?Math.abs(S.v):0,on=sm(.3,2.5,v),k=v/7,set=(n,g,r)=>{const o=bk[n];o.g.setTargetAtTime(g,t,.13);if(o.r)o.r.setTargetAtTime(r,t,.15)};
 const zm=S.zemin||'asfalt',off=zm==='cimen'||zm==='toprak'||zm==='camur';
 pedal+=((S.gas&&v>.4?1:0)-pedal)*Math.min(1,dt*12+.25);
 set('b_asfalt',cob||off?0:on*Math.min(.42,.1+v*.027),clamp(.72+k*.3,.72,1.25));
 set('b_tas',cob?on*Math.min(.42,.12+v*.026):off?on*Math.min(.28,.07+v*.019)*(zm==='cimen'?.72:zm==='camur'?.85:1):0,cob?clamp(.7+k*.35,.7,1.25):clamp((zm==='camur'?.48:zm==='cimen'?.56:.64)+k*.22,.48,.96));
 if(off&&v>.9){sound._zt=(sound._zt||0)+.06*(1+v*.22);if(sound._zt>.34){sound._zt=0;ayakSes(zm,clamp(.07+v*.018,.07,.24),v)}}
 set('b_pedal',on*pedal*(.13+.09*Math.min(1,v/9)),clamp((2.5+v*.55)/6.6,.62,1.3)); // zincir ve pedal: krankın gerçek dönüş hızıyla
 set('b_bosta',on*(1-pedal)*.10,clamp(.5+k*.4,.5,1.15));
 const br=SM.r&&key.dn&&v>3.5;if(br&&!brk&&t-bt>1.2){bt=t;play('b_fren',clamp(.12+v*.022,.14,.42),clamp(1.12-v*.016,.82,1.06))}brk=br}
function toggleSound(){soundOn=!soundOn;if(!AC&&soundOn)audio();if(OUT){OUT.gain.cancelScheduledValues(AC.currentTime);OUT.gain.setTargetAtTime(soundOn?1:0,AC.currentTime,soundOn?.5:.15)};$('tSnd').textContent=soundOn?'Ses açık':'Ses kapalı';$('tSnd').setAttribute('aria-pressed',soundOn)}
document.addEventListener('visibilitychange',()=>{if(AC)document.hidden?AC.suspend():AC.resume()});
for(const e of['pointerup','keydown'])addEventListener(e,()=>{if(!AC&&soundOn&&S.mode==='intro')audio()},{once:true});
addEventListener('pointerdown',()=>{if(AC&&AC.state!=='running'&&!document.hidden)AC.resume()});
/* ==== Gerçekçi katmanlı ses sentezi: silah patlaması + şehir yankısı, pirinç kovan, vuruş onayı, marş, vites/egzoz ==== */
const SFX={_nb:null,
 nb(){if(SFX._nb||!AC)return SFX._nb;const l=AC.sampleRate*1.2|0,b=AC.createBuffer(1,l,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<l;i++)d[i]=(Math.random()*2-1);return SFX._nb=b},
 cik(p){if(!p)return OUT;const q=AC.createPanner();q.panningModel='equalpower';q.distanceModel='inverse';q.refDistance=7;q.rolloffFactor=1.35;if(q.positionX){q.positionX.value=p[0];q.positionY.value=p[1];q.positionZ.value=p[2]}else q.setPosition(...p);q.connect(OUT);return q},
 silah(k=0,p=null,slow=0){if(!AC||!OUT)return;const t=AC.currentTime,dst=SFX.cik(p),nb=SFX.nb(),r=slow?.64:1,
  cfg=[[148,40,1850,.10,.46,.52,.36],[112,30,2550,.13,.56,.62,.42],[86,25,980,.21,.76,.74,.52]][k]||[140,38,1800,.11,.5,.55,.38];
  // 1) göğüs vuran düşük frekanslı namlu darbesi (sub-punch)
  const o=AC.createOscillator(),og=AC.createGain();o.type='sine';o.frequency.setValueAtTime(cfg[0]*r,t);o.frequency.exponentialRampToValueAtTime(cfg[1]*r,t+cfg[3]);og.gain.setValueAtTime(cfg[4],t);og.gain.exponentialRampToValueAtTime(.001,t+cfg[3]+.05);o.connect(og).connect(dst);o.start(t);o.stop(t+cfg[3]+.06);
  // 2) süpersonik çatlak + barut patlaması
  const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nb;f.type='bandpass';f.frequency.setValueAtTime(cfg[2]*r,t);f.frequency.exponentialRampToValueAtTime(340*r,t+cfg[3]*1.3);f.Q.value=k===2?.65:1.15;g.gain.setValueAtTime(cfg[5],t);g.gain.exponentialRampToValueAtTime(.001,t+cfg[3]*1.45);s.connect(f).connect(g).connect(dst);s.start(t,Math.random()*.4,cfg[3]*1.55);
  // 3) keskin mekanizma/horoz tıkırtısı (yalnız oyuncuda)
  if(!p){const m=AC.createOscillator(),mg=AC.createGain();m.type='triangle';m.frequency.setValueAtTime((k===2?2900:3900)*r,t);m.frequency.exponentialRampToValueAtTime(900*r,t+.022);mg.gain.setValueAtTime(.16,t);mg.gain.exponentialRampToValueAtTime(.001,t+.026);m.connect(mg).connect(dst);m.start(t);m.stop(t+.03)}
  // 4) Trabzon sokak / vadi yankısı (bina yoğunluğuna göre sık ya da geniş yankı)
  const dn=dens(p?p[0]:S.x,p?p[2]:S.z),taps=dn>.35?[[.09,.24,1450,.22],[.21,.15,920,.28],[.37,.08,580,.36]]:[[.14,.20,1100,.28],[.32,.13,720,.38],[.54,.07,460,.48]];
  for(const[dl,gn,fr,du]of taps){const es=AC.createBufferSource(),ef=AC.createBiquadFilter(),eg=AC.createGain();es.buffer=nb;ef.type='bandpass';ef.frequency.value=fr*r;ef.Q.value=.9;eg.gain.setValueAtTime(.0001,t+dl);eg.gain.linearRampToValueAtTime(gn*cfg[6],t+dl+.018);eg.gain.exponentialRampToValueAtTime(.0008,t+dl+du);es.connect(ef).connect(eg).connect(dst);es.start(t+dl,Math.random()*.5,du+.04)}},
 kovan(zm='asfalt',p=null){if(!AC||!OUT)return;const t=AC.currentTime,dst=SFX.cik(p),sert=zm!=='cimen'&&zm!=='toprak'&&zm!=='camur',f0=sert?4400+Math.random()*1100:1350+Math.random()*350,g0=sert?.075:.025;
  for(const[dl,m,amp]of[[0,1,1],[.055,1.06,.55],[.105,1.12,.25]]){const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.setValueAtTime(f0*m,t+dl);o.frequency.exponentialRampToValueAtTime(f0*m*.92,t+dl+.038);g.gain.setValueAtTime(g0*amp,t+dl);g.gain.exponentialRampToValueAtTime(.0005,t+dl+.042);o.connect(g).connect(dst);o.start(t+dl);o.stop(t+dl+.046)}},
 vurus(kafa,olu){if(!AC||!OUT)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=kafa?'triangle':'sine';o.frequency.setValueAtTime(kafa?2350:1280,t);o.frequency.exponentialRampToValueAtTime(kafa?1180:520,t+(.045+(kafa?.04:0)));g.gain.setValueAtTime(kafa?.22:.12,t);g.gain.exponentialRampToValueAtTime(.001,t+(kafa?.095:.05));o.connect(g).connect(OUT);o.start(t);o.stop(t+.11);
  if(kafa||olu){const b=AC.createOscillator(),bg=AC.createGain();b.type='sine';b.frequency.setValueAtTime(kafa?160:115,t);b.frequency.exponentialRampToValueAtTime(48,t+.12);bg.gain.setValueAtTime(kafa?.24:.15,t);bg.gain.exponentialRampToValueAtTime(.001,t+.13);b.connect(bg).connect(OUT);b.start(t);b.stop(t+.14)}},
 vites(up=1){if(!AC||!OUT)return;const t=AC.currentTime,nb=SFX.nb(),s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nb;f.type='bandpass';f.frequency.setValueAtTime(up?420:260,t);f.frequency.exponentialRampToValueAtTime(up?160:120,t+.11);f.Q.value=2.2;g.gain.setValueAtTime(up?.095:.075,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);s.connect(f).connect(g).connect(OUT);s.start(t,Math.random()*.4,.13);
  if(up){const o=AC.createOscillator(),og=AC.createGain();o.type='triangle';o.frequency.setValueAtTime(145,t);o.frequency.exponentialRampToValueAtTime(72,t+.065);og.gain.setValueAtTime(.06,t);og.gain.exponentialRampToValueAtTime(.001,t+.07);o.connect(og).connect(OUT);o.start(t);o.stop(t+.075)}},
 mars(iki=0){if(!AC||!OUT)return;const t=AC.currentTime;for(let i=0;i<3;i++){const dl=i*.135,o=AC.createOscillator(),g=AC.createGain();o.type='sawtooth';o.frequency.setValueAtTime(iki?190:118,t+dl);o.frequency.linearRampToValueAtTime(iki?245:150,t+dl+.09);const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=520;g.gain.setValueAtTime(.001,t+dl);g.gain.linearRampToValueAtTime(.11,t+dl+.025);g.gain.exponentialRampToValueAtTime(.001,t+dl+.115);o.connect(f).connect(g).connect(OUT);o.start(t+dl);o.stop(t+dl+.12)}},
 zipla(ust=0){if(!AC||!OUT)return;const t=AC.currentTime,nb=SFX.nb(),s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nb;f.type='bandpass';f.frequency.setValueAtTime(ust?620:420,t);f.frequency.exponentialRampToValueAtTime(210,t+.11);f.Q.value=1.2;g.gain.setValueAtTime(.11,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);s.connect(f).connect(g).connect(OUT);s.start(t,Math.random()*.4,.13)}};
