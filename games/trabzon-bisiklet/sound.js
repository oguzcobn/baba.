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
  load(n,b=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=.15;s.loopEnd=.15+LOOP[n];s.connect(g);s.start(0,.15+Math.random()*LOOP[n]*.9);amb[n].ok=true})}
 // bisiklet: hepsi gerçek kayıt; hız kaydın çalma hızını ve düzeyini değiştirir
 for(const n in BLOOP){const g=AC.createGain();g.gain.value=0;g.connect(OUT);const o=bk[n]={g:g.gain};load(n,b=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=.15;s.loopEnd=.15+BLOOP[n];s.connect(g);s.start(0,.2);o.r=s.playbackRate})}
 for(const n of['b_fren','b_zil'])load(n,b=>{shot[n]=b});
}catch(e){AC=null}}
let kuy=Promise.resolve();const load=(n,f)=>{kuy=kuy.then(()=>fetch('ses/'+n+'.mp3?v=3')).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>new Promise((o,e)=>AC.decodeAudioData(b,o,e))).then(f).catch(()=>{})};
function play(n,v,r=1){if(!AC||!shot[n])return;const s=AC.createBufferSource(),g=AC.createGain();s.buffer=shot[n];s.playbackRate.value=r;g.gain.value=v;s.connect(g).connect(OUT);s.start()}
function bell(){play('b_zil',.55)}
/* bulunulan yere göre karışım (0-1) */
function mix(){const r=S.mode==='ride',x=r?S.x:cam.position.x,z=r?S.z:cam.position.z,up=r?0:Math.max(0,cam.position.y-ground(x,z)-3),far=Math.exp(-up/130),night=skyI===2?1:0,wet=skyI===3?1:0;
 const D=dens(x,z),main=1-sm(12,130,nearRoad(x,z,3,s=>RD[s[2]].t!=='main').d),sea=1-sm(12,240,inland(x,z)),near=(id,a,b)=>1-sm(a,b,Math.hypot(L[id].p[0]-x,L[id].p[1]-z));
 const nr=nearRoad(x,z,2),R0=nr.o&&nr.d<14?RD[nr.o[2]]:null,walk=R0&&WALK.test(R0.n)?1:0,[u,w]=sL(x,z),e=Math.hypot(Math.max(0,Math.abs(u)-55),Math.max(0,Math.abs(w)-40)),bowl=1-sm(45,260,e);
 const crowd=Math.max(walk,near('meydan',45,150),near('bedesten',25,110),near('kpz',45,110),near('boztepe',25,90)*.8,near('ganita',25,100)*.8,near('zagnos',20,90)*.5),vad=near('vadi',35,130),gd=golD(x,z),gol=inSr(x,z)?1:0,akar=gol?Math.max(...L_DERE.map(D=>1-sm(6,55,Math.min(...D.map(q=>Math.hypot(q[0]-x,q[1]-z)))))):0,park=Math.max(isGreen(x,z)?1:0,vad,gol);
 if(z>2e4)return{r,R0,wet,m:{sehir:0,kalabalik:.10*(1-night),kus:(1-night)*(wet?.25:1)*.75,gece:night*.6,dalga:0,liman:0,dere:.34,stat:0,yagmur:wet*.85,ruzgar:.32}};
 return{r,R0,wet,m:{
  sehir:(.1+.36*D+.5*main)*(1-.4*vad)*(night?.55:1)*(.35+.65*far)*(1-.6*bowl),
  kalabalik:crowd*(night?.35:.62)*(wet?.5:1)*far,
  kus:(1-night)*(wet?.25:1)*clamp(.18+.7*park+.55*(1-D)*(1-park)-.5*main*(1-vad)-.3*crowd,0,1)*far*.75*(1-.8*bowl),
  gece:night*clamp(.25+.6*(1-D)+.3*park-.4*main,0,.9)*far*.6,
  dalga:sea*.95*far,
  liman:near('liman',150,420)*.6*far,
  dere:Math.max((1-sm(14,95,degDist(x,z)))*.8,vad*.4,akar*.7,gol*(1-sm(3,45,-gd))*.14)*far,
  stat:(.08*bowl+.92*(1-sm(8,70,e)))*(1-sm(0,120,up)*.6)*.95*(bowl>0?1:0),
  yagmur:wet*.85,
  ruzgar:clamp((r?Math.pow(S.v/14,1.6)*.6:.18)+sm(90,340,r?S.y:cam.position.y)*.25+sea*.06,0,.75)}}}
let SM=null;const SES_K={kus:.55,gece:.5,dere:.65,yagmur:.7,liman:.6,kalabalik:.7,sehir:.7,stat:.85,dalga:.8,ruzgar:.75};
function sound(dt){if(!AC||!OUT)return;const t=AC.currentTime;
 // ezgi: açılışta önde, sürüş başlayınca yavaşça geri çekilir
 mz=S.mode==='ride'?mz+dt:S.mode==='fly'?Math.min(mz,22):0;const gir=S.mode==='intro'?.12:S.mode==='dive'?.3:S.mode==='ride'?.35+.65*sm(0,14,mz):1;MUZ.setTargetAtTime(S.mode==='fly'?.42:lerp(.85,.16,sm(6,34,mz)),t,1.4);
 if((sut+=dt)>.2){sut=0;SM=mix();for(const n in amb)amb[n].g.setTargetAtTime(SM.m[n]*gir*(SES_K[n]||.8),t,1.3);cob=!!(SM.R0&&(SM.R0.tex==='cobble'||SM.R0.t==='walk'))}
 if((but+=dt)<.06)return;but=0;
 const v=SM.r?S.v:0,on=sm(.3,2.5,v),k=v/7,set=(n,g,r)=>{const o=bk[n];o.g.setTargetAtTime(g,t,.13);if(o.r)o.r.setTargetAtTime(r,t,.15)};
 pedal+=((S.gas&&v>.4?1:0)-pedal)*Math.min(1,dt*12+.25);
 set('b_asfalt',cob?0:on*Math.min(.42,.1+v*.027),clamp(.72+k*.3,.72,1.25));
 set('b_tas',cob?on*Math.min(.42,.12+v*.026):0,clamp(.7+k*.35,.7,1.25));
 set('b_pedal',on*pedal*.2,clamp(.8+k*.22,.8,1.2));
 set('b_bosta',on*(1-pedal)*.10,clamp(.5+k*.4,.5,1.15));
 const br=SM.r&&key.dn&&v>3.5;if(br&&!brk&&t-bt>1.2){bt=t;play('b_fren',.3)}brk=br}
function toggleSound(){soundOn=!soundOn;if(!AC&&soundOn)audio();if(OUT){OUT.gain.cancelScheduledValues(AC.currentTime);OUT.gain.setTargetAtTime(soundOn?1:0,AC.currentTime,soundOn?.5:.15)};$('tSnd').textContent=soundOn?'Ses açık':'Ses kapalı';$('tSnd').setAttribute('aria-pressed',soundOn)}
document.addEventListener('visibilitychange',()=>{if(AC)document.hidden?AC.suspend():AC.resume()});
for(const e of['pointerup','keydown'])addEventListener(e,()=>{if(!AC&&soundOn&&S.mode==='intro')audio()},{once:true});
addEventListener('pointerdown',()=>{if(AC&&AC.state!=='running'&&!document.hidden)AC.resume()});
