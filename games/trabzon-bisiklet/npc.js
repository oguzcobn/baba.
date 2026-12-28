'use strict';
/* ==== Yaşayan NPC'ler ====
   Gövde: yayalarla aynı 12 Rocketbox modeli (MIT). Hareket: oyuncuyla aynı kayıtlar ve aynı iskelet çözücü (animation.js); her modelin kendi kemik ölçüsü insan/iskelet.json'da.
   Uzaktakiler (>70 m) yalnız saatine göre yerine konur; 28-70 m seyrek, <28 m her kare canlanır. Adlar, yaşlar ve öyküler kurgudur. */
const npVS=`attribute vec4 aI,aG;attribute float iF;uniform highp sampler2D kem;mat4 km_(float b){int x=int(b+.5)*3,f=int(iF+.5);vec4 r0=texelFetch(kem,ivec2(x,f),0),r1=texelFetch(kem,ivec2(x+1,f),0),r2=texelFetch(kem,ivec2(x+2,f),0);return mat4(r0.x,r1.x,r2.x,0.,r0.y,r1.y,r2.y,0.,r0.z,r1.z,r2.z,0.,r0.w,r1.w,r2.w,1.);}
mat4 sk_(){mat4 m=mat4(0.);for(int i=0;i<4;i++){float w=aG[i];if(w>.003)m+=w*km_(aI[i]);}return m;}`;
const NPC={L:{},A:[],yk:[],ok:false,I:null,H:{},KAP:10,sure:0,GIZ:70,
 /* ---- iskeletler ---- */
 yukle(){return fetch('insan/iskelet.json').then(r=>r.ok?r.json():Promise.reject(Error('iskelet '+r.status))).then(D=>{NPC.I=D.map((d,q)=>{const R={q,n:d.n,b:{},C:{},order:[]};d.n.forEach((n,i)=>{R.b[n]={bp:_v(d.p[i*3],d.p[i*3+1],d.p[i*3+2])};const c=d.c.slice(i*4,i*4+4);if(Math.abs(c[3])<.9999)R.C[n]=_q().set(...c)});const ek=n=>{if(R.order.includes(n)||!R.b[n])return;const p=PAR[n];if(p&&R.b[p])ek(p);R.order.push(n)};for(const n of d.n)ek(n);R.boy=R.b.Pelvis.bp.y;R.kad=q<3||q>5&&q<9;R.t=[];return R});NPC.ok=true}).catch(e=>console.warn('NPC iskeleti yüklenemedi',e))},
 /* model başına örneklenmiş ağ; geometri ve doku yayalarınkiyle ortak, poz satırı kişiye özel */
 govde(q){if(NPC.H[q])return NPC.H[q];const A=ADM[q],R=NPC.I?.[q];if(!A||!R)return null;const K=NPC.KAP,g=new THREE.InstancedBufferGeometry();for(const k of['position','normal','uv','aI','aG'])g.setAttribute(k,A.geometry.attributes[k]);const yz=YUZ.npcEk(g,q);g.setAttribute('iM',new THREE.InstancedBufferAttribute(new Float32Array(K*4),4));g.attributes.iM.setUsage(THREE.DynamicDrawUsage);g.setIndex(A.geometry.index);g.setAttribute('iF',new THREE.InstancedBufferAttribute(new Float32Array(K).map((_,i)=>i),1));
  const w=R.n.length*12,P=new Float32Array(w*K),t=new THREE.DataTexture(P,R.n.length*3,K,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;const uniform={value:-1};const yama=h=>{h.uniforms.uniformRow=uniform;h.uniforms.kem={value:t};h.uniforms.yzP={value:new THREE.Vector4(...yz)};h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n'+npVS+YUZ.VS).replace('#include <beginnormal_vertex>','mat4 S_=sk_();vec3 objectNormal=mat3(S_)*normal;').replace('#include <begin_vertex>','vec3 transformed=(S_*vec4(yuz_(position),1.)).xyz;');
 h.vertexShader='uniform float uniformRow;varying float police_;\n'+h.vertexShader.replace('vec3 transformed=(S_', 'police_=1.-step(.4,abs(iF-uniformRow));vec3 transformed=(S_');
 h.fragmentShader='varying float police_;\n'+h.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(police_>.5 && vMapUv.x<.5)diffuseColor.rgb=vec3(.021,.055,.12)*(.44+2.8*dot(diffuseColor.rgb,vec3(.33)));')
 };
  const m=SM_({map:A.material.map,roughness:.84,alphaTest:.42,side:THREE.DoubleSide});if(q===14){m.color.setRGB(.86,.84,.83);m.normalMap=new THREE.TextureLoader().load('insan/y14_n.webp?v=22');m.normalScale=new THREE.Vector2(.8,.8)}m.onBeforeCompile=yama;NHD.mat(m,'npc3'+(q===14));const d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:A.material.map,alphaTest:.42,side:THREE.DoubleSide});d.onBeforeCompile=h=>{h.uniforms.kem={value:t};h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n'+npVS).replace('#include <begin_vertex>','vec3 transformed=(sk_()*vec4(position,1.)).xyz;')};d.customProgramCacheKey=()=>'npc1d';
  const o=new THREE.InstancedMesh(g,m,K);o.customDepthMaterial=d;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.count=0;scene.add(o);return NPC.H[q]={o,t,P,w,R,uniform,k:0,sa:Array(K).fill(null)}},
 _P:null,
 orn(R,o,ad,f){ANI.ornek(o,ad,f);for(const n in R.C)if(o.q[n])o.q[n].multiply(R.C[n]);const k=ANI.k[ad].pel[1];o.pel.y*=R.boy/((R.kad&&k>.905)?.919:.8952);return o},
 /* pozu ekran kartı satırına yaz (model +z'ye bakar, poz -z'ye) */
 yaz(H,s,o){const P=ANI.P,R=H.R,W=H.w*s,D=H.P;for(let i=0;i<R.n.length;i++){const n=R.n[i],q=o.q[n]||o.q.Pelvis,p=P[n],b=R.b[n].bp,x=q.x,y=q.y,z=q.z,w=q.w,m0=1-2*(y*y+z*z),m1=2*(x*y-w*z),m2=2*(x*z+w*y),m3=2*(x*y+w*z),m4=1-2*(x*x+z*z),m5=2*(y*z-w*x),m6=2*(x*z-w*y),m7=2*(y*z+w*x),m8=1-2*(x*x+y*y),A=W+i*12;
   D[A]=m0;D[A+1]=-m1;D[A+2]=m2;D[A+3]=-(p.x-(m0*b.x+m1*b.y+m2*b.z));D[A+4]=-m3;D[A+5]=m4;D[A+6]=-m5;D[A+7]=p.y-(m3*b.x+m4*b.y+m5*b.z);D[A+8]=m6;D[A+9]=-m7;D[A+10]=m8;D[A+11]=-(p.z-(m6*b.x+m7*b.y+m8*b.z))}},
 /* ---- oyun saati: gökyüzü seçimi günün dilimini verir, dilim içinde dakika dakika ilerler ---- */
 SA:[10.5,17.6,21.4,14,19.2],
 saat(){return SAAT.t},
 saatYaz(){const s=NPC.saat(),h=s|0,d=Math.floor(s*60+1e-8)%60;return(h<10?'0':'')+h+':'+(d<10?'0':'')+d},
 dolu(x,z,r){for(const n of NPC.yk)if(n.gor&&Math.hypot(n.x-x,n.z-z)<r+(n.otr?.32:0))return true;return false},
 /* etkileşime açık kişiler: yakın NPC'ler, bahçedekiler ve sokaktaki yayalar */
 etk(){const L_=[];for(const n of NPC.yk)if(n.gor&&n.e&&!n.sl&&!n.kork&&!n.kv)L_.push(n.e);for(const c of per.a)if(c.r&&!c.npc&&Math.abs(c.x+c.jx-S.x)<2.4&&Math.abs(c.z+c.jz-S.z)<2.4){c.et??={id:'yaya'+c.j,tur:'npc',ad:'Yaya',p:()=>[c.x+c.jx,S.y+1.3,c.z+c.jz],yo:1.3,m:2.1,on:-.1,pay:.4,ey:[{ad:'Selam ver',yap:()=>NPC.yayaKonus(c)},{ad:'Kavga çıkar',kosul:()=>KVG.yayaS(c)&&SLH.el<0,yap:()=>KVG.sataC(c)}]};L_.push(c.et)}return L_},
 /* sokaktaki yaya durup konuşur, sonra yoluna döner */
 yayaKonus(c){const kad=NPC.I[c.tip].kad,n=new Kisi({id:'y'+c.j,ad:kad?'Bir hanım':'Bir bey',yas:0,mes:'Yoldan geçen',kis:['neşeli','sakin','meraklı','ağırbaşlı'][c.j%4],tip:c.tip,gec:c});n.x=c.x+c.jx;n.z=c.z+c.jz;n.y=ground(n.x,n.z);n.h=c.hh;n.gor=1;c.npc=n;NPC.A.push(n);NPC.yk.push(n);OYN.eylem('selam',{T:1.9});DLG_.ac(n)},
 birak(n){const c=n.gec;c.npc=null;c.ax=n.x;c.az=n.z;c.adim=n.faz;c.jx=n.x-c.x;c.jz=n.z-c.z;NPC.A.splice(NPC.A.indexOf(n),1);const i=NPC.yk.indexOf(n);if(i>=0)NPC.yk.splice(i,1);n.sil()},
 /* olaylar: çarpma, zil, televizyon */
 carpti(o){if(o.n){const n=o.n;if(n.kz>0)return;n.kz=6;n.ani('carp');n.ilis(-6);n.ruh=Math.max(-1,n.ruh-.4);n.yap(n.kis==='aksi'?'kizgin':'omuz',1.9);n.der(DLG_.sec(n,['Yavaş ol!','Önüne baksana!','Dikkat et biraz.','Aman, az kalsın düşüyordum.'],'cp'));n.bakT=3}else if(o.c){const c=o.c;if(c.kz>clock)return;c.kz=clock+8;c.cv=0;NPC.balon(['Yavaş!','Önüne bak!','Pardon!','Dikkat!'][c.j%4],()=>[c.x+c.jx,S.y+1.95,c.z+c.jz],2.2)}},
 olay(ad,p){for(const n of NPC.yk){const D=Math.hypot(n.x-p[0],n.z-p[2]);if(ad==='zil'&&D<14){n.bakT=2.6}if(ad==='tv'&&D<14&&n.id==='cemil'&&n.gor){n.ani('tv');n.ilis(-4);n.yap('omuz',1.8);n.der('Ayıp ettin, tam gol pozisyonuydu!')}}},
 /* konuşma balonları: ekranda en çok üç */
 B:[],balon(s,p,T=3.2){let b=NPC.B.find(b=>b.t<=0);if(!b){if(NPC.B.length>=3)b=NPC.B.reduce((a,q)=>q.t<a.t?q:a);else{b={e:document.createElement('div')};b.e.className='bal';$('labels').append(b.e);NPC.B.push(b)}}b.t=T;b.p=p;b.e.textContent=s;b.e.hidden=false},
 balonlar(dt){for(const b of NPC.B){if(b.t<=0)continue;b.t-=dt;const p=b.p();vv.set(p[0],p[1],p[2]);const d=vv.distanceTo(cam.position);vv.project(cam);const g=b.t>0&&vv.z<1&&d<16&&Math.abs(vv.x)<.95&&Math.abs(vv.y)<.95&&!DLG_.acik;b.e.hidden=!g;if(g)b.e.style.transform=`translate(${(vv.x+1)/2*innerWidth|0}px,${(1-vv.y)/2*innerHeight|0}px) translate(-50%,-100%)`}},
 /* oturan oyuncunun karşısındaki kişi */
 karsi(){const q=OYN.otr;if(!q)return null;let b=null,m=2.7;for(const n of NPC.yk){if(!n.gor||n.git)continue;const D=Math.hypot(n.x-S.x,n.z-S.z);if(D<m&&(q.m===undefined||n.yer?.m===q.m||n.id==='hasan')&&(q.bank===undefined||n.yer?.bank===q.bank||D<2.2)){m=D;b=n}}return b},
 tik(dt){if(!NPC.ok||!ANI.ok2)return;const t0=performance.now();NPC.kare=(NPC.kare||0)+1;const px=S.mode==='fly'?cam.position.x:S.x,pz=S.mode==='fly'?cam.position.z:S.z;
  // seyrek işler: kim yakında, kimin saati geldi (saniyede iki kez, sırayla)
  if((NPC.st=(NPC.st||0)-dt)<=0){NPC.st=.5;cobanKisi();NPC.yk=[];for(const n of NPC.A){n.D=Math.hypot(n.x-px,n.z-pz);n.plan(n.D>NPC.GIZ);n.D=Math.hypot(n.x-px,n.z-pz);if(n.D<NPC.GIZ+(n.D0?6:0)){n.D0=1;NPC.yk.push(n)}else{n.D0=0;n.birakSatir()}}}
  for(const n of NPC.yk){n.D=Math.hypot(n.x-px,n.z-pz);const s=n.D<28||n.kon||n.sl||n.kv?1:n.D<45?3:6;n.bd=(n.bd||0)+dt;if((NPC.kare+n.no)%s)continue;n.tik(Math.min(.25,n.bd),s>1);n.bd=0}
  for(const q in NPC.H){const H=NPC.H[q];let top=H.sa.length;while(top&&!H.sa[top-1])top--;H.o.count=top;H.o.visible=top>0;if(top){H.o.instanceMatrix.needsUpdate=true;H.t.needsUpdate=true}}
  NPC.balonlar(dt);NPC.sure+=(performance.now()-t0-NPC.sure)*.05},
 kaydet(){try{const o={};for(const n of NPC.A)if(!n.gec)o[n.id]=n.s;localStorage.setItem('trabzon-npc',JSON.stringify(o))}catch(e){}},
 kur(){let K={};try{K=JSON.parse(localStorage.getItem('trabzon-npc')||'{}')}catch(e){}NPC.yukle();npcListe().forEach(d=>{const n=new Kisi(d);if(K[d.id])Object.assign(n.s,K[d.id]);NPC.A.push(n);NPC.L[d.id]=n;n.plan(true)})}};

const _s1=new THREE.Vector3,_s0=new THREE.Matrix4().makeScale(0,0,0);let npNo=0;
class Kisi{
 constructor(d){Object.assign(this,d);this.no=npNo++;this.x=0;this.y=0;this.z=0;this.h=0;this.v=0;this.faz=0;this.sn=Math.random()*20;this.ruh=.3;this.gor=0;this.kz=0;this.bak=0;this.bakT=0;this.t=0;this.hiz=.9+(this.no%5)*.06;
  // kalıcı bellek: ilişki, tanışma, konuşulanlar, oyuncunun yaptıkları
  this.s={ark:d.gec?0:10,kon:0,tan:0,kul:[],ani:[],konu:{},kus:0};if(!d.dis)this.e={id:'npc-'+d.id,tur:'npc',ad:d.ad,p:()=>[this.x,this.y+(this.otr?1.05:1.35),this.z],yo:this.otr?1.0:1.3,m:2.4,yf:1,on:.12,pay:.5,ey:()=>[{ad:(d.gec?'':d.ad)+(d.gec?'Konuş':' ile konuş'),yap:()=>DLG_.ac(this)}]}}
 ani(k){const a=this.s.ani;a.push(k);if(a.length>12)a.shift();if(!this.gec)NPC.kaydet()}
 ilis(k){this.s.ark=clamp(this.s.ark+k,-50,100)}
 der(s,T){this.bs=s;this.b0=clock;NPC.balon(s,()=>[this.x,this.y+(this.otr?1.55:1.98)*1,this.z],T)}
 /* bir hareketi bir süre öne al */
 yap(ad,T){if(!ANI.k[ad])return;this.ek={ad,t:0,T:T||ANI.k[ad].T}}
 birakSatir(){if(this.id==='memur'&&KENT.form)KENT.form.visible=false;if(this.H){if(this.id==='memur')this.H.uniform.value=-1;this.H.sa[this.sr]=null;this.H.o.setMatrixAt(this.sr,_s0);this.H=null}}
 sil(){this.birakSatir()}
 /* saate, havaya ve göreve göre nerede ne yapmalı */
 plan(uzak){if(this.kv||this.gec||this.dis||this.kon||this.taks||this.arac||this.sl||this.kork||this.hst>clock)return;const s=NPC.saat(),yag=skyI===3;let r=null;for(const q of this.rutin){if(q.gor&&!q.gor())continue;if(q.yag!==undefined&&q.yag!==yag)continue;if(s>=q.s[0]&&s<q.s[1]){r=q;break}}const y=r?.y?.();if(!y){// evde: yakındaysak yürüyüp uzaklaşır
   if(uzak||!this.gor||this.D>68){this.gor=0;this.rt=null;this.birakSatir()}else if(this.rt){this.rt=null;this.otr=0;const a=Math.atan2(this.x-S.x,this.z-S.z);this.git={yol:[[this.x+Math.sin(a)*45,this.z+Math.cos(a)*45]],i:0,son:()=>{this.gor=0;this.birakSatir()}}}return}
  if(this.rt===r){if(uzak&&this.git&&!this.git.ser&&this.id!=="memur"&&Math.hypot(y.x-S.x,y.z-S.z)>NPC.GIZ)this.yerles(y,r);return}this.rt=r;if(uzak||!this.gor){this.yerles(y,r)}else this.gitYer(y,r)}
 yerles(y,r){this.yer=y;this.is=r.is;this.git=null;this.otr=y.otur?1:0;const f=[Math.sin(y.h),-Math.cos(y.h)],o=this.otr?OYN.OTZ:0;this.x=y.x+f[0]*o;this.z=y.z+f[1]*o;this.y=y.y??ground(this.x,this.z);this.h=y.h;this.gor=1;this.kr=1;this.t=Math.random()*8;this.ck=null}
 gitYer(y,r){const kos=skyI===3&&!r.ic;const L_=[...(this.otr?[]:[]),...(y.yol||[]),[y.x+(y.otur?Math.sin(y.h)*OYN.OTZ:0),y.z-(y.otur?Math.cos(y.h)*OYN.OTZ:0)]];if(!r.ic&&!y.otur&&!y.yol){
   const rota=NAV.yaya(this.x,this.z,y.x,y.z,this.y,this)||viraRota(this.x,this.z,y.x,y.z);
   if(rota)L_.splice(0,L_.length,...rota)
  }
  if(this.otr)this.gecis();this.otr=0;this.git={yol:L_,nv:!r.ic&&!y.otur&&!y.yol,i:0,kos,son:()=>{this.gecis();this.yerles(y,r);this.kr=0}}}

 gecis(s=.45){if(this.P){ANI.kopya(this.E??=ANI.yeni(),this.P);this.kr=0;this.krs=s}}
 don(h,dt,k=4.5){const a=Math.atan2(Math.sin(h-this.h),Math.cos(h-this.h));this.h+=clamp(a*k,-3.6,3.6)*dt;this.dv=Math.abs(a)>.25?.7:0;return Math.abs(a)}
 /* yürü: noktadan noktaya, kutulara çarpınca kay */
 yuru(dt){const g=this.git;if(!g.ser&&!g.nv){g.nv=1;let p=[this.x,this.z];const Y=[];for(const q of g.yol.slice(g.i)){const r=NAV.yaya(p[0],p[1],q[0],q[1],this.y,this);Y.push(...(r||[q]));p=q}g.yol=Y;g.i=0}const q=g.yol[g.i],dx=q[0]-this.x,dz=q[1]-this.z,D=Math.hypot(dx,dz),V=g.v||(g.kos?2.9:this.hiz*1.15);if(D<.12){if(++g.i>=g.yol.length){this.git=null;this.v=0;g.son&&g.son()}return}
  const son=g.i===g.yol.length-1,hd=son?Math.min(V,D*2.4+.25):V;const e=this.don(Math.atan2(dx,-dz),dt,6);this.dv=0;this.v+=((e>1.1?.05:hd)-this.v)*Math.min(1,dt*5);const s=this.v*dt;let x=this.x+dx/D*Math.min(s,D),z=this.z+dz/D*Math.min(s,D);if(!g.ser){const p=hit(x,z,.22,this.y+.6);if(p){x+=p[0];z+=p[1];g.tk=(g.tk||0)+dt;if(g.tk>1.1&&(g.yn||0)<3){g.yn=(g.yn||0)+1;g.tk=0;g.nv=0}else if(g.tk>4){g.tk=0;g.i=Math.min(g.i+1,g.yol.length-1);if(son){g.nv=0;g.yn=0;this.v=0;return}}}}
  // oyuncunun içinden geçme
  if(OYN.yaya()&&!g.ser){const a=x-S.x,b=z-S.z,d=Math.hypot(a,b)||.01;if(d<.62){x+=a/d*(.62-d)-b/d*dt*.5;z+=b/d*(.62-d)+a/d*dt*.5}}const dist=Math.hypot(x-this.x,z-this.z),step=Math.min(dist,Math.max(0,s));if(dist>step){x=this.x+(x-this.x)*step/dist;z=this.z+(z-this.z)*step/dist}this.v=dt?step/dt:0;this.x=x;this.z=z;const y=ground(x,z,this.y+1);this.y+=clamp(y-this.y,-dt*3,dt*3)}
 /* işe uygun hareket seçimi: her kişi kendi süresiyle değiştirir, ikisi aynı anda aynı şeyi yapmaz */
 sec(){const K={otur:['otur','otur','oturdus','telbakO'],sohbetO:['otur','oturdus','konO','konO','dinO'],cayO:['otur','oturdus','yudum','yudum','konO'],tavla:['zar','zar','oturdus','konO','yudum'],mac:['otur','oturdus','konO','yudum','sevin'],ayak:['dur','bekle','bakin'],sohbet:['konus1','konus3','dinle1','dinle2','konus2','gul'],bekle:['dur','bekle','bakin','telbak'],tel:['telkon'],esnaf:['dur','bakin','bekle','selamU'],ocak:['ocak','ocak','dur','bakin'],ag:['ag','ag','bakin','dur'],olta:['olta'],manzara:['otur','oturdus','otur','konO']}[this.is]||['dur'];if(HRK.ok&&!this.otr&&HRK.EK[this.is])K.push(...HRK.EK[this.is]);// yanındaki aynı işi yapıyorsa sırayla: biri konuşurken öbürü dinler, zarı aynı anda atmazlar
  const es=NPC.yk.find(n=>n!==this&&n.gor&&n.is===this.is&&Math.hypot(n.x-this.x,n.z-this.z)<3),kn=/^konus|^konO|^zar|^gul|^anlat|^azar|^tarif/,ye=es&&kn.test(es.ck||'')&&es.t<(es.ct||0)-.8;const U=ye?K.filter(a=>!kn.test(a)):K,V=U.length?U:K;let a,g=0;do{a=V[Math.random()*V.length|0]}while((a===this.ck||es&&a===es.ck&&Math.abs(es.t)<1.5)&&V.length>1&&g++<6);if((a==='yudum'||a==='zar')&&!this.yer?.masa)a='otur';this.gecis(.6);this.ck=a;this.t=0;this.ct=ANI.k[a]?.km?ANI.k[a].T:a==='yudum'?4.8:a==='zar'?3.4+Math.random()*.7:a==='sevin'?2.6:4+Math.random()*6;if(a==='konO'||/^konus/.test(a)){const s=DLG_.fis(this);if(s&&this.D<11&&Math.random()<.6)this.der(s,3.4)}}
 tik(dt,ucuz){if(!this.gor)return;const H=NPC.govde(this.tip);if(!H)return;if(!this.H){let i=H.sa.indexOf(null);if(i<0){const u=H.sa.reduce((a,n)=>n.D>a.D?n:a);if(u.D<=this.D+2)return;i=u.sr;u.birakSatir()}H.sa[i]=this;if(this.id==='memur')H.uniform.value=i;this.H=H;this.sr=i;this.P??=ANI.yeni();this.kr=1}
  if(this.sl){SLH.kisi(this,dt,H);return}if(this.kv){KVG.kisi(this,dt,H);return}const R=H.R;ANI.R=R;this.sn+=dt;this.t+=dt;this.kz=Math.max(0,this.kz-dt);this.bakT=Math.max(0,this.bakT-dt);this.dv=0;const o=this.P,kad=R.kad;
  if(this.git&&!this.kon)this.yuru(dt);else this.v*=Math.exp(-dt*8);
  const oy=Math.hypot(S.x-this.x,S.z-this.z),hO=Math.atan2(S.x-this.x,-(S.z-this.z));
  // konuşurken ayaktaysa oyuncuya döner, sonra eski yönüne
  if(this.kon&&!this.otr)this.don(hO,dt);else if(!this.git&&!this.otr&&this.yer)this.don(this.yer.h,dt,3);
  // ---- poz ----
  const X=ANI._n1??=ANI.yeni();
  if(this.otr){NPC.orn(R,o,this.ck==='oturdus'&&!this.kon?'oturdus':'otur',this.sn/4+this.no*.37);o.pel.z+=OYN.OTZ}
  else{const v=Math.max(this.v,this.dv);if(v>.06){const st=!kad&&HRK.ok&&HRK.STIL[this.kis],yu=st||(kad?'kyuru':'yuru'),L_=kad?1.456*R.boy/.919:ANI.k[yu].yol*R.boy/.895;if(this.v>2){this.faz=(this.faz+v*dt/ANI.adimBoyu(v))%1;NPC.orn(R,o,'kos',this.faz)}else{this.faz=(this.faz+v*dt/L_)%1;NPC.orn(R,o,kad?'kdur':'dur',this.sn/7);ANI.kar(o,NPC.orn(R,X,yu,this.faz),sm(0,.6,v))}}else NPC.orn(R,o,kad?'kdur':'dur',this.sn/7+this.no*.3)}
  let ust=null,w=1;
  if(this.kon){const d=DLG_.konusan===this;ust=d?(this.kiz?'kizgin':kad&&!this.otr?'kkonus':['konus1','konus3','konus2'][this.no%3]):['dinle1','dinle2'][this.no%2];w=this.otr?(d?.75:.35):1;if(this.kd!==d){this.kd=d;this.gecis(.35);if(d&&HRK.ok&&!this.otr&&Math.random()<.6)this.yap(this.kiz?HRK.var_(['azar1','azar2','kizK']):HRK.var_(['anlat1','anlat3','tarif','silk1','anlat2']),3.6)}}
  else if(!this.git){if(this.t>(this.ct||0))this.sec();const c=this.ck;if(c==='konO'){ust=kad?'kkonus':'konus1';w=.7}else if(c==='dinO'){ust='dinle1';w=.4}else if(c==='telbakO'){ust='telbak';w=.95}else if(c==='selamU'){ust=this.D<9&&this.t<2.8?'selam':'bakin'}else if(ANI.k[c]&&!['otur','oturdus','dur'].includes(c))ust=c}
  if(ust){NPC.orn(R,X,ust,ANI.k[ust].tek?Math.min(1,this.t/ANI.k[ust].T):this.sn/ANI.k[ust].T);const g=this.otr?sm(0,.6,this.t+(this.kon?9:0)):1;if(!this.otr&&!ANI.k[ust].tek&&w===1&&this.v<.1){ANI.kar(o,X,1)}else ANI.kar(o,X,w*g,ANI.UST)}
  if(this.ek){const e=this.ek;e.t+=dt;const g=sm(0,.25,e.t)*(1-sm(e.T-.35,e.T,e.t));NPC.orn(R,X,e.ad,ANI.k[e.ad].tek?Math.min(1,e.t/ANI.k[e.ad].T):e.t/ANI.k[e.ad].T);ANI.kar(o,X,g*(this.otr?.8:1),ANI.UST);if(e.t>=e.T)this.ek=null}
  if(this.otr&&!this.yer?.masa)ANI.dizde(o);this.elde(o,dt);
  // baş oyuncuya: konuşurken hep, yoksa yakından geçince kısa süre
  {const ac=Math.atan2(Math.sin(hO-this.h),Math.cos(hO-this.h)),is=(this.kon||this.bakT>0||oy<3.4&&this.ilgi(dt))&&Math.abs(ac)<1.9&&oy<16,ds=is?clamp(ac,-1.15,1.15):0;this.bak+=(ds-this.bak)*Math.min(1,dt*(this.kon?5:3));if(Math.abs(this.bak)>.01){const q=a=>_q().setFromAxisAngle(_v(0,1,0),-a);ANI.don(o,['Spine2','L_Clavicle','R_Clavicle'],q(this.bak*.14));ANI.don(o,['Neck'],q(this.bak*.42));ANI.don(o,['Head'],q(this.bak*.86))}}
  if(this.kr<1){this.kr=Math.min(1,this.kr+dt/(this.krs||.45));ANI.kar(o,this.E,1-sm(0,1,this.kr))}
  if(this.D<24)YUZ.kisi(this,dt);SEMT.poz(o,this);ANI.zincir(o);NPC.yaz(H,this.sr,o);if(this.bd_)this.bd_();const an=Math.atan2(Math.sin(this.h),-Math.cos(this.h));H.o.setMatrixAt(this.sr,(this.olc?_am.makeRotationY(an).scale(_s1.setScalar(this.olc)):_am.makeRotationY(an)).setPosition(this.x,this.y,this.z));if(this.id==='memur')KENT.giy(this,an,ANI.P);ANI.R=MAN}
 ilgi(dt){this.il=(this.il??Math.random()*9)-dt;if(this.il<-3.2)this.il=5+Math.random()*9;return this.il<0}
 yerel(p){const c=Math.cos(this.h),n=Math.sin(this.h),dx=p[0]-this.x,dz=p[2]-this.z;return _v(dx*c+dz*n,p[1]-this.y,-dx*n+dz*c)}
 dunya(v){const c=Math.cos(this.h),n=Math.sin(this.h);return[this.x+v.x*c-v.z*n,this.y+v.y,this.z+v.x*n+v.z*c]}
 /* ellerin işi: çay, zar, ağ, ocak, olta, taşınan bardak, tokalaşma */
 elde(o,dt){const c=this.ck,B=this.brd,s=(a,b)=>sm(a,b,this.t);if(this.tok){const q=this.tok;q.t+=dt;const w=sm(0,.45,q.t)*(1-sm(1.7,2.2,q.t));ANI.el(o,'R_',this.yerel(q.p()),w,_v(.4,-1,.1));if(q.t>2.2)this.tok=null;return}
  if(this.tas){const Y=ANI.YON.bardak,H=_v(.13,1.06+Math.sin(this.sn*5)*.004,-.38);ANI.el(o,'R_',ANI.bilek(H,Y),1,null,Y);this.tas.p=this.dunya(H);return}
  if(this.koy){const q=this.koy;q.t+=dt;const m=this.yerel(q.p),w=1-sm(1.1,1.6,q.t),k=sm(0,.7,q.t),Y=ANI.YON.bardak,G=_v(.13,1.06,-.38).lerp(m,k),A=ANI.bilek(G,Y);ANI.don(o,['Spine','Spine1','Spine2','Neck'],rx(-.30*k*w));ANI.el(o,'R_',A,w,null,Y);if(q.b&&k<1)q.b.p=this.dunya(G);else if(q.b){q.b.p=q.p;q.b.tb=1;q.son&&q.son();q.b=null}if(q.t>1.7)this.koy=null;return}
  if(this.isl){this.isl(o,dt);return}
  if(this.git)return;
  if(c==='yudum'&&this.yer?.masa){const b=ANI.yudum(o,Math.min(1,this.t/4.6),this.yerel(this.yer.masa));if(!B){this.brd=mkBardak({p:this.yer.masa,tb:0});mkBardak({p:this.yer.masa,tb:2})}const q=this.brd;q.p=b.el?this.dunya(b.p):this.yer.masa;q.eg=b.eg*(b.el?1:0);q.h=this.h;return}
  if(B&&(B.eg||B.p!==this.yer?.masa)&&this.yer?.masa){B.p=this.yer.masa;B.eg=0}
  if(c==='zar'){const u=this.t/3.2,w=sm(0,.18,u)*(1-sm(.8,1,u)),sl=u>.2&&u<.48?Math.sin(u*70)*.028:0;ANI.el(o,'R_',_v(.10+sl,.90+.10*(1-sm(.46,.56,u))-.05*sm(.46,.56,u),-.66-.10*sm(.46,.56,u)),w,null,ANI.YON.asagi);if(!this.zs&&u>.55){this.zs=1;if(this.D<12)ayakSes('ahsap',.16*(1-this.D/13),9)}if(u<.3)this.zs=0;return}
  if(c==='sevin'){const w=s(0,.3)*(1-s(1.9,2.5));for(const k of['L_','R_'])ANI.el(o,k,_v(k==='L_'?-.34:.34,1.62+Math.sin(this.t*11)*.05,-.02+OYN.OTZ*.6),w,_v(k==='L_'?-1:1,-.3,.2));return}
  if(c==='ocak'){const a=this.t*1.3,H=_v(.20+Math.sin(a)*.12,1.18+Math.max(0,Math.sin(a*2))*.06,-.42);ANI.el(o,'R_',H,s(0,.5),null,ANI.YON.asagi);ANI.el(o,'L_',_v(-.18,1.14,-.40),s(0,.5),null,ANI.YON.bardak);return}
  if(c==='ag'){const a=this.t*2.1;ANI.don(o,['Spine','Spine1','Neck','Head'],rx(-.14*s(0,.6)));ANI.el(o,'L_',_v(-.12,.96+Math.sin(a)*.02,-.34),s(0,.6),null,ANI.YON.tut);ANI.el(o,'R_',_v(.10+Math.cos(a)*.10,1.00+Math.sin(a)*.09,-.36),s(0,.6),null,ANI.YON.tut);return}
  if(c==='olta'){const a=Math.sin(this.sn*.7)*.02;ANI.el(o,'R_',_v(.13,1.08+a,-.32),1,null,ANI.YON.tut);ANI.el(o,'L_',_v(-.02,1.20+a,-.40),1,null,ANI.YON.tut);const p=this.dunya(_v(.06,1.05+a,-.34));oltaKoy(MEK.k2,p,this.h,.78+a*2+(this.sn%17<1.2?Math.sin(this.sn%17/1.2*Math.PI)*-.35:0))}}}

/* ---------------- kişiler ---------------- */
function npcListe(){const T=CAY.T,Wp=(x,z,dx,dz,e={})=>{const q=T.w(x,z);return{x:q[0],z:q[1],y:T.y+.05,h:mkH(T,dx,dz),...e}},sa=(m,i)=>()=>{const e=MEK.sand.find(q=>q.id===`say${m}${i}`);return{...e,otur:1}},bn=(k,i)=>()=>{const b=MEK.BN[k];const e=MEK.sand.find(q=>q.id===b.bank+i);return{...e,otur:1}};
 const di=(x,z,h)=>({x,z,h,y:ground(x,z)}),m=L.meydan.p,ME=[[-6,9],[-4.9,9.5],[15,3],[-20,-4]].map(q=>mkBos(m[0]+q[0],m[1]+q[1],{r:.4,yol:.8,ar:.7})),ark=(()=>{const q=T.w(-6.2,1.2);return mkBos(q[0],q[1],{r:.35,ar:.6})})(),BS=(()=>{const q=CBH.W(-21,1.35);return mkBos(q[0],q[1],{r:.35,ad:.03,ar:.6})})(),yz=(a,b)=>Math.atan2(b[0]-a[0],-(b[1]-a[1]));
 const buf=YASAM.buf,hep=[0,24],sok=mkBos(m[0]+5,m[1]+6,{r:1.3,ar:1.8});
 return[
 {id:'ayla61',ad:'Ayla',yas:38,mes:'Büfeci',kis:'neşeli',tip:2,ev:'Ortahisar',isy:'Meydan Büfesi',rutin:[
  {s:[6,17],y:()=>di(buf.x-.62,buf.z-1,Math.PI),is:'esnaf'}]},
 {id:'salih61',ad:'Salih',yas:42,mes:'Büfeci',kis:'sakin',tip:12,ev:'Ortahisar',isy:'Meydan Büfesi',rutin:[
  {s:[0,6],y:()=>di(buf.x+.62,buf.z-1,Math.PI),is:'esnaf'},{s:[17,24],y:()=>di(buf.x+.62,buf.z-1,Math.PI),is:'esnaf'}]},
 {id:'bora',ad:'Bora',yas:29,mes:'Pazar esnafı',kis:'aksi',tip:10,ev:'Ortahisar',isy:'Meydan',rutin:[{s:hep,y:()=>di(sok[0],sok[1],yz(sok,m)),is:'bekle'}]},
 {id:'memur',ad:'Polis • Eren',yas:36,mes:'Devriye polisi',kis:'sakin',tip:5,ev:'Ortahisar',isy:'Meydan',rutin:[{s:hep,gor:()=>!!SEMT.devriye,y:()=>SEMT.devriye.p,is:'ayak'}]},
 {id:'deniz',ad:'Deniz',yas:27,mes:'Fotoğrafçı',kis:'meraklı',tip:1,ev:'Ortahisar',isy:'Meydan',rutin:[
  {s:hep,yag:true,y:()=>di(...ME[3].slice(0,2),yz(ME[3],m)),is:'tel'},
  ...Array.from({length:4},(_,i)=>({s:[8,21],gor:()=>Math.floor(clock/38)%4===i,
    y:()=>{const p=[ME[3],ME[2],ME[1],ME[3]][i];return di(p[0]+1.6,p[1]+1.5,yz(p,m))},is:['ayak','bekle','sohbet','tel'][i]}))]},

 UMT.kisi(),...DLM.kisi(),
 {id:'ismail',ad:'İsmail',yas:58,mes:'Emekli balıkçı',kis:'ağırbaşlı',tip:3,ev:'Faroz Mahallesi',isy:'—',gorev:'mahalle',rutin:[{s:hep,gor:()=>GRV.acik('mahalle'),y:sa(1,0),is:'cayO',ic:1},{s:[8,20.8],y:sa(1,0),is:'cayO',ic:1}]},
 {id:'hasan',ad:'Hasan',yas:41,mes:'Çaycı',kis:'neşeli',tip:10,ev:'Erdoğdu',isy:'Arkadaş Çay Evi',rutin:[{s:[7,24],y:()=>Wp(1.6,-9.62,0,1),is:'ocak',ic:1}]},
 {id:'yusuf',ad:'Yusuf Amca',yas:67,mes:'Emekli kamyon şoförü',kis:'aksi',tip:12,ev:'Erdoğdu',isy:'—',rutin:[{s:[10,23],y:sa(3,0),is:'tavla',ic:1}]},
 {id:'kemal',ad:'Kemal Usta',yas:61,mes:'Marangoz',kis:'sakin',tip:13,ev:'Bahçecik',isy:'Erdoğdu’da atölye',rutin:[{s:[10,23],y:sa(3,2),is:'tavla',ic:1}]},
 {id:'cemil',ad:'Cemil',yas:34,mes:'Kargo dağıtıcısı',kis:'neşeli',tip:11,ev:'Yenicuma',isy:'Bütün şehir',taraf:1,rutin:[{s:[17,23.5],y:sa(2,3),is:'mac',ic:1},{s:[10,17],yag:true,y:sa(2,3),is:'mac',ic:1},{s:[10,17],y:()=>di(ark[0],ark[1],Math.atan2(S.x-ark[0],-(S.z-ark[1]))*0+Math.atan2(Math.sin(T.r)*-1,-Math.cos(T.r))),is:'tel'}]},
 {id:'mustafa',ad:'Mustafa Kaptan',yas:52,mes:'Balıkçı',kis:'ağırbaşlı',tip:4,ev:'Faroz Mahallesi',isy:'Faroz Limanı',rutin:[{s:hep,gor:()=>GRV.a==='av'||VIRA.adet()>0||GRV.a==='faroz',y:()=>di(-2225.4,-502.6,1.57),is:'ag'},{s:[5,18.5],yag:false,y:()=>di(-2225.4,-502.6,1.57),is:'ag'},{s:[18.5,20.5],y:bn('f1',0),is:'manzara'}]},
 {id:'emre',ad:'Emre',yas:24,mes:'Tayfa',kis:'meraklı',tip:11,ev:'Faroz Mahallesi',isy:'Mustafa Kaptan’ın takası',taraf:1,rutin:[{s:hep,gor:()=>GRV.a==='av'||VIRA.siparis===3||GRV.a==='faroz',y:()=>di(FRZ.o2.x,FRZ.o2.z,FRZ.o2.h),is:'olta'},{s:[6,22.5],yag:false,y:()=>di(FRZ.o2.x,FRZ.o2.z,FRZ.o2.h),is:'olta'}]},
 {id:'zeynep',ad:'Zeynep',yas:29,mes:'Öğretmen',kis:'sakin',tip:6,ev:'Ortahisar',isy:'Kanuni İlköğretim Okulu',rutin:[{s:[9,20.5],yag:false,y:bn('g0',0),is:'sohbetO'}]},
 {id:'elif',ad:'Elif',yas:31,mes:'Hemşire',kis:'neşeli',tip:7,ev:'Ortahisar',isy:'Numune Kampüsü',rutin:[{s:[9,20.5],yag:false,y:bn('g0',1),is:'sohbetO'}]},
 {id:'orhan',ad:'Orhan Hoca',yas:66,mes:'Emekli tarih öğretmeni',kis:'ağırbaşlı',tip:12,ev:'Boztepe',isy:'—',rutin:[{s:[9,21],yag:false,y:bn('b1',0),is:'manzara'}]},
 {id:'fatma',ad:'Fatma Abla',yas:47,mes:'Çay bahçesi çalışanı',kis:'neşeli',tip:8,ev:'Boztepe',isy:'Boztepe Çay Bahçesi',rutin:[{s:[9,23.5],y:()=>di(BS[0],BS[1],Math.atan2(CBH.W(0,-20)[0]-CBH.W(0,0)[0],-(CBH.W(0,-20)[1]-CBH.W(0,0)[1]))),is:'esnaf'}]},
 {id:'murat',ad:'Murat',yas:38,mes:'Taksi şoförü',kis:'meraklı',tip:5,ev:'Çömlekçi',isy:'Meydan',taraf:1,rutin:[{s:hep,gor:()=>VIRA.siparis===1,y:()=>di(ME[0][0],ME[0][1],yz(ME[0],ME[1])),is:'sohbet'},{s:[7,23],y:()=>di(ME[0][0],ME[0][1],yz(ME[0],ME[1])),is:'sohbet'}]},
 {id:'halil',ad:'Halil',yas:44,mes:'Simitçi',kis:'neşeli',tip:4,ev:'Tabakhane',isy:'Meydan',rutin:[{s:[7,23],y:()=>di(ME[1][0],ME[1][1],yz(ME[1],ME[0])),is:'sohbet'}]},
 {id:'selin',ad:'Selin',yas:21,mes:'Öğrenci (KTÜ)',kis:'meraklı',tip:2,ev:'Kalkınma Mahallesi',isy:'KTÜ',rutin:[{s:[9,22],yag:false,y:bn('m0',0),is:'otur'}]},
 {id:'nurten',ad:'Nurten Hanım',yas:55,mes:'Çiçekçi',kis:'ağırbaşlı',tip:0,ev:'Gülbaharhatun',isy:'Meydan',rutin:[{s:hep,gor:()=>VIRA.siparis===2,y:()=>di(ME[2][0],ME[2][1],yz(ME[2],m)),is:'esnaf'},{s:[8,19.6],y:()=>di(ME[2][0],ME[2][1],yz(ME[2],m)),is:'esnaf'}]}]}
/* Çoban Ev'in bahçesindekiler: gövdeleri cobanev.js'te; konuşma, bellek ve ilişki burada */
function cobanKisi(){if(NPC.L.amca||CEV.d!==2)return;const ek=(id,ad,yas,mes,kis,al,m,yo)=>{const n=new Kisi({id,ad,yas,mes,kis,dis:1,rutin:[],gorev:id==='amca'?'mahalle':null,tip:0});let K={};try{K=JSON.parse(localStorage.getItem('trabzon-npc')||'{}')[id]||{}}catch(e){}Object.assign(n.s,K);n.s.tan=1;const p=()=>{const q=al(),w=CEV.W(q.x,q.z);return[w[0],CBE.y+(q.y||0),w[1]]};Object.defineProperty(n,'x',{get:()=>p()[0],set(){}});Object.defineProperty(n,'z',{get:()=>p()[2],set(){}});Object.defineProperty(n,'y',{get:()=>p()[1],set(){}});n.otr=0;NPC.L[id]=n;NPC.A.push(n);n.tik=()=>{};n.plan=()=>{};n.gor=1;ETK.G;n.e={id:'npc-'+id,tur:'npc',ad,p:()=>{const q=p();return[q[0],q[1]+1.3,q[2]]},yo,m,yf:yo>2?3:1.2,on:.1,uz:yo>2?1:0,pay:.6,ey:[{ad:(id==='amca'?'Babanla':'Annenle')+' konuş',yap:()=>DLG_.ac(n)}]}};
 ek('amca','Baban',59,'Bahçesiyle uğraşıyor','neşeli',()=>CEV.adam.b[0],2.6,1.3);ek('yenge','Annen',55,'Balkondan izliyor','sakin',()=>CEV.kadin.b[0],8,7.6);
 ETK.ekle({id:'kumes',tur:'gorev',ad:'Kümes',p:[CEV.W(13.4,4.1)[0],CBE.y+.8,CEV.W(13.4,4.1)[1]],yo:.7,m:1.9,pay:.8,on:-.1,ey:[{ad:'Tavuklara yem at',yap:()=>{const a=Math.random()*6;OYN.eylem('al',{tam:1,T:1.9,u1:.5,an:.55,yap:()=>{const X=S.x-CBE.o[0],Z=S.z-CBE.o[1],r=CBE.r+Math.PI,c=Math.cos(r),s=Math.sin(r),x=X*c+Z*s,z=-X*s+Z*c,mx=CEV.yem.instanceMatrix.count;for(let i=0;i<16;i++){if(CEV.ta.length>=mx)CEV.ta.shift();const y=a+Math.random()*6,v=.6+Math.random();CEV.ta.push({x,y:1,z,vx:Math.sin(y)*v,vy:.6,vz:Math.cos(y)*v,t:16+Math.random()*8})}CEV.yz=[x,z,14];NPC.L.amca?.ani('yem');NPC.L.amca?.ilis(3);toast('Yem attın','Tavuklar sana koşuyor.')}})}}]});
}
