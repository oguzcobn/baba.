'use strict';
/* ---- ses: açılışta yumuşak ezgi (kendi bestemiz), sonra gerçek kayıtlardan çevre sesi (ses/*.mp3) ve gerçek bisiklet kayıtları (ses/b_*.mp3) ---- */
const LOOP={kus:32.5,sehir:23.1,kalabalik:15.1,gece:18.5,dere:16.5083,dalga:40.5,ruzgar:13.3,yagmur:16.5,liman:34.4953,stat:18};
const BLOOP={b_asfalt: 9.2, b_tas: 11.2, b_pedal: 7.1, b_bosta: 1.9};
let AC,OUT,MUZ=null,mz=0,amb={},bk={},shot={},sut=9,but=0,pedal=0,cob=false,brk=false,bt=0,soundOn=true;
const DEN=new Map(),dk=(x,z)=>Math.floor(x/120)+','+Math.floor(z/120);for(const b of OSM.blds){const k=dk(b[0],b[1]);DEN.set(k,(DEN.get(k)||0)+1)}
const dens=(x,z)=>{let s=0;for(const a of[-60,60])for(const b of[-60,60])s+=DEN.get(dk(x+a,z+b))||0;return Math.min(1,s/36)};
function audio(){if(AC)return;try{
 // geniş tampon: görüntü ağırken ses çatırdamasın
 AC=new(window.AudioContext||webkitAudioContext)({latencyHint:'playback'});const cp=AC.createDynamicsCompressor(),lp=AC.createBiquadFilter();cp.threshold.value=-20;cp.knee.value=18;cp.ratio.value=2.5;cp.attack.value=.02;cp.release.value=.45;lp.type='lowpass';lp.frequency.value=7000;lp.Q.value=.5;OUT=AC.createGain();OUT.gain.value=0;OUT.connect(lp).connect(cp).connect(AC.destination);if(soundOn)OUT.gain.setTargetAtTime(1,AC.currentTime+.05,1.1);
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
