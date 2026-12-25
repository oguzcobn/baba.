'use strict';
/* ==== Çoban Ev bahçesi: tavukları besleyip bahçeyle uğraşan adam, balkondan izleyen eşi ve turuncu kedisi ====
   İnsanlar ve tavuklar: Microsoft Rocketbox (MIT); yem, tırmık, ot yolma ve korkuluğa yaslanma pozları bu oyun için yapıldı. Kedi bu oyun için modellendi.
   Yerel eksen: evin kendi ekseni (+z ön cephe/deniz, +x bahçe). Pozlar işlemcide harmanlanır, ağ ekran kartında bükülür. */
const CEV={d:0,g:new THREE.Group(),n:TEL?7:10,sal:0};
CEV.W=(x,z)=>CBE.W(-x,-z);
const cevVS=`attribute vec4 aI,aG;attribute float iF;uniform highp sampler2D kem;mat4 km_(float b){int x=int(b+.5)*3,f=int(iF+.5);vec4 r0=texelFetch(kem,ivec2(x,f),0),r1=texelFetch(kem,ivec2(x+1,f),0),r2=texelFetch(kem,ivec2(x+2,f),0);return mat4(r0.x,r1.x,r2.x,0.,r0.y,r1.y,r2.y,0.,r0.z,r1.z,r2.z,0.,r0.w,r1.w,r2.w,1.);}
mat4 sk_(){mat4 m=mat4(0.);for(int i=0;i<4;i++){float w=aG[i];if(w>.003)m+=w*km_(aI[i]);}return m;}`;
const cevB=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
/* bir tür (adam, kadın, tavuk, horoz, kedi): ağ + hareket satırları + her birey için bir poz satırı */
class Cins{
 constructor(D,H,n,mt){const N=D.n,g=new THREE.InstancedBufferGeometry(),A=(k,a,s,z)=>g.setAttribute(k,new THREE.BufferAttribute(a,s,z)),no=cevB(D.o,Int8Array),N3=new Float32Array(N*3);for(let i=0;i<N;i++)for(let k=0;k<3;k++)N3[i*3+k]=no[i*4+k]/127;
  A('position',new Float32Array(cevB(D.p,Int16Array)).map(v=>v/14000),3);A('normal',N3,3);if(D.u)A('uv',cevB(D.u,Uint16Array),2,true);if(D.c){const c=cevB(D.c,Uint8Array),f=new Float32Array(c.length);for(let i=0;i<c.length;i++)f[i]=(c[i]/255)**2;A('color',f,3)}
  A('aI',cevB(D.s,Uint8Array),4);A('aG',cevB(D.w,Uint8Array),4,true);g.setIndex(new THREE.BufferAttribute(cevB(D.i,Uint16Array),1));
  const a=cevB(H.a,Int16Array);this.R=new Float32Array(a.length);for(let i=0;i<a.length;i++)this.R[i]=i%4===3?a[i]/8000:a[i]/16000;this.w=H.b*12;this.C=H.clips;this.el=H.el;this.n=n;
  this.P=new Float32Array(this.w*n);const t=this.T=new THREE.DataTexture(this.P,H.b*3,n,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;
  const yama=h=>{h.uniforms.kem={value:t};h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n'+cevVS).replace('#include <beginnormal_vertex>','mat4 S_=sk_();vec3 objectNormal=mat3(S_)*normal;').replace('#include <begin_vertex>','vec3 transformed=(S_*vec4(position,1.)).xyz;')};
  const m=SM_({roughness:.85,side:THREE.DoubleSide,...mt});m.onBeforeCompile=yama;m.customProgramCacheKey=()=>'cev1';const d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});d.onBeforeCompile=h=>{h.uniforms.kem={value:t};h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n'+cevVS).replace('#include <begin_vertex>','vec3 transformed=(sk_()*vec4(position,1.)).xyz;')};d.customProgramCacheKey=()=>'cev1d';
  const o=this.o=new THREE.InstancedMesh(g,m,n);g.setAttribute('iF',new THREE.InstancedBufferAttribute(new Float32Array(n).map((_,i)=>i),1));o.customDepthMaterial=d;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;CEV.g.add(o);
  this.b=[...Array(n)].map((_,i)=>({c:this,i,x:0,y:0,z:0,a:0,s:1,ad:Object.keys(this.C)[0],u:0,k:1,h:1,E:new Float32Array(this.w)}))}
 /* yeni harekete yumuşak geçiş: o anki poz saklanır, h saniyede yenisine karışır */
 oyna(b,ad,h=.35,u=0){if(b.ad===ad)return;b.E.set(this.P.subarray(b.i*this.w,(b.i+1)*this.w));b.ad=ad;b.u=u;b.k=0;b.h=h}
 poz(b,dt,L_){const w=this.w,o=b.i*w,P=this.P,R=this.R;if(b.k<1)b.k=Math.min(1,b.k+dt/b.h);const k=b.k*b.k*(3-2*b.k);let on=1;const L=L_||[[b.ad,1]];for(let j=0;j<w;j++)P[o+j]=k<1?b.E[j]*(1-k):0;
  for(const[ad,g]of L){if(g<.002)continue;const[s,n]=this.C[ad],tek=ad==='cin'||ad==='cout'||ad==='salla',f=tek?Math.min(n-1.001,b.u*(n-1)):((b.u%1+1)%1)*n,i=f|0,q=f-i,A=(s+i)*w,B=(s+(tek?Math.min(n-1,i+1):(i+1)%n))*w,ga=g*k*(1-q),gb=g*k*q;for(let j=0;j<w;j++)P[o+j]+=R[A+j]*ga+R[B+j]*gb}
  CEV.m.makeRotationY(b.a);if(b.s!==1)CEV.m.scale(CEV.v.setScalar(b.s));CEV.m.setPosition(b.x,b.y,b.z);this.o.setMatrixAt(b.i,CEV.m)}
 bit(){this.T.needsUpdate=true;this.o.instanceMatrix.needsUpdate=true}
 // el konumu (kişinin kendi ekseninde): 0-2 sol bilek, 3-5 sol parmak, 6-8 sağ bilek, 9-11 sağ parmak
 elde(b,j){const[s,n]=this.C[b.ad],f=((b.u%1+1)%1)*n,i=f|0,q=f-i,A=(s+i)*12+j,B=(s+(i+1)%n)*12+j;return[0,1,2].map(k=>lerp(this.el[A+k],this.el[B+k],q))}}
CEV.m=new THREE.Matrix4;CEV.v=new THREE.Vector3;
function cevKur(){{const r=CBE.r+Math.PI;CEV.g.rotation.y=-r;CEV.g.position.set(CBE.o[0],CBE.y,CBE.o[1]);CEV.g.visible=false;scene.add(CEV.g)}
/* bahçenin duran eşyası: kümes, kara lahana tarhı, su kabı, yaprak öbeği, kameriye döşemesi */
{const b=new Build(CBE.o[0],CBE.y,CBE.o[1],CBE.r+Math.PI),Z1=7.3,F2=5.95,AH='#8a6038',KO='#6b4527',h=(i,j)=>h2(i*1.7+3,j*2.3+5);
 b.box(4.6,.6,2.68,'#eaa88a',2.9,F2+.01,Z1-1.36).box(4.6,.07,2.7,'#cdc6bc',2.9,F2+.61,Z1-1.35);{const x=5.14;for(const y of[.76,1.52])b.box(.05,.05,2.5,'#1c1a19',x,F2+y,Z1-1.35);for(let i=0;i<11;i++)b.box(.022,.8,.022,'#1c1a19',x,F2+.74,Z1-2.55+i*.24)}
 const lm_=b;
 {const b=lm_,x=13.4,z=2.6;for(const s of[-1,1])b.add(new THREE.BoxGeometry(1.24,.05,1.9).rotateZ(-s*.5),'#7d3c2c',x+s*.5,1.72,z)}
 // kümes
 {const b=new Build(CBE.o[0],CBE.y,CBE.o[1],CBE.r+Math.PI);{const x=13.4,z=2.6;for(const[u,v]of[[-.8,-.6],[.8,-.6],[-.8,.6],[.8,.6]])b.box(.09,.5,.09,KO,x+u,0,z+v);b.box(1.8,.07,1.4,KO,x,.45,z);for(let i=0;i<9;i++){const u=-.8+i*.2;b.box(.185,.95+.0*i,.04,i%2?AH:'#94683f',x+u,.52,z-.66);if(Math.abs(u)>.3)b.box(.185,.95,.04,i%2?'#94683f':AH,x+u,.52,z+.66);else b.box(.185,.36,.04,AH,x+u,1.11,z+.66)}for(const s of[-1,1])for(let i=0;i<7;i++)b.box(.04,.95,.185,i%2?AH:'#94683f',x+s*.88,.52,z-.6+i*.2);b.box(.6,.55,.02,'#17120e',x,.54,z+.6);
  b.gable(1.7,.46,1.3,AH,x,1.46,z);b.add(new THREE.BoxGeometry(.42,.04,1.25).rotateX(.41),AH,x,.27,z+1.2);for(let i=0;i<5;i++)b.box(.42,.03,.03,KO,x,.44-i*.085,z+.78+i*.21);b.blk(.95,.75,x,z,2)}
 // tarh ve kara lahanalar
 {b.box(2.7,.16,3.3,'#3f2d20',8.0,0,2.9);for(const s of[-1,1])b.box(.08,.24,3.4,AH,8+s*1.38,0,2.9).box(2.8,.24,.08,AH,8,0,2.9+s*1.68);for(let r=0;r<4;r++)b.box(.34,.09,3.1,'#4d3827',7.0+r*.67,.15,2.9);
  const yp=(x,y,z,a,l,w,e,c)=>{const ca=Math.cos(a),sa=Math.sin(a),p=(t,q)=>[x+ca*l*t-sa*w*q*Math.sin(Math.min(1,t*1.15)*3.0+.12),y+Math.sin(t*2.3)*l*e-t*t*l*.35+Math.abs(q)*.03,z+sa*l*t+ca*w*q*Math.sin(Math.min(1,t*1.15)*3.0+.12)],V=[];for(let i=0;i<4;i++)for(const s of[-1,1]){const A=p(i/4,0),B=p((i+1)/4,0),C=p(i/4,s),D=p((i+1)/4,s);s>0?V.push(...A,...C,...B,...B,...C,...D):V.push(...A,...B,...C,...B,...D,...C)}const W=[];for(let i=0;i<V.length;i+=9)W.push(...V.slice(i,i+3),...V.slice(i+6,i+9),...V.slice(i+3,i+6));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...V,...W],3));g.computeVertexNormals();b.add(g,c)};
  for(let r=0;r<4;r++)for(let i=0;i<6;i++){if(r===2&&i===5||r===1&&i===5)continue;const x=7.0+r*.67+(h(r,i)-.5)*.08,z=1.5+i*.55+(h(i,r)-.5)*.1,k=.75+h(i,r+9)*.5;b.cyl(.018,.014,.34*k,'#8fa36a',x,.2,z,5);for(let j=0;j<8;j++)yp(x,.24+j*.035*k,z,j*2.4+h(r,j),.34*k*(1-j*.05),.085*k,.75+j*.12,['#4d7a4c','#5c8a55','#3f6b45','#6b9660'][(j+i)%4])}}
 // su kabı, yemlik, serpilmiş saman, yaprak öbeği
 b.cyl(.24,.27,.12,'#8d9396',11.7,0,3.9,16).cyl(.235,.235,.01,'#5d7f8c',11.7,.1,3.9,16);
 for(let i=0;i<150;i++){const a=h(i,1)*6.28,r=Math.sqrt(h(i,2)),e=i<90,x=(e?11.1:12.6)+Math.cos(a)*r*(e?.62:1.5),z=(e?7.75:4.6)+Math.sin(a)*r*(e?.5:.9),g=(e?new THREE.CircleGeometry(.045,5).scale(1.3,.8,1):new THREE.PlaneGeometry(.16,.012)).rotateX(-1.57+(h(i,3)-.5)*(e?1:.2)).rotateY(h(i,4)*6);b.add(g,e?['#a8672a','#c08a35','#7d5a2c','#8f7a35'][i%4]:'#d3b765',x,(e?.03+(1-r)*.16*h(i,5):.02),z)}
 b.done(scene).material=SM_({vertexColors:true,roughness:.9,side:THREE.DoubleSide})}
 lm_.done(scene).material=MAT.lm;
 // yemin ve toprağın düzleştiği ana kap: kova, tırmık
 const G=(f,c,ro=.7,me=0)=>{const q=new Build(0,0,0,0);f(q);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q.N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(q.C,3));const m=new THREE.Mesh(g,SM_({vertexColors:true,roughness:ro,metalness:me,side:THREE.DoubleSide}));m.castShadow=m.receiveShadow=true;CEV.g.add(m);return m};
 CEV.kova=G(q=>{q.add(new THREE.CylinderGeometry(.125,.095,.24,16,1,true),'#9aa2a6',0,.12,0).cyl(.095,.095,.008,'#7d8387',0,0,0,16).cyl(.115,.115,.01,'#d3a63c',0,.175,0,16).add(new THREE.TorusGeometry(.125,.006,5,18).rotateX(1.5708),'#b5bcc0',0,.24,0).add(new THREE.TorusGeometry(.125,.0045,4,14,Math.PI),'#5b6165',0,.24,0)},0,.45,.5);
 CEV.tir=G(q=>{q.cyl(.013,.015,1.68,'#b98a4e',0,0,0,8).box(.40,.028,.028,'#4a4f52',0,-.005,0);for(let i=0;i<11;i++)q.add(new THREE.CylinderGeometry(.004,.003,.085,4).rotateX(.25),'#4a4f52',-.19+i*.038,-.035,.008)});
 {const g=new THREE.IcosahedronGeometry(.0085,0),m=new THREE.InstancedMesh(g,SM_({color:'#e0b044',roughness:.7}),TEL?90:160);m.frustumCulled=false;m.count=0;CEV.g.add(m);CEV.yem=m;CEV.ta=[]}}}
/* yürüme alanı ve engeller (yerel) */
const cevEng=[[13.4,2.6,1.35],[8.0,2.1,1.75],[8.0,3.7,1.75],[11.7,3.9,.35]],cevYol=(e,hx,hz,v,dt,don=2.6)=>{const w=Math.atan2(hx-e.x,hz-e.z);let d=Math.atan2(Math.sin(w-e.a),Math.cos(w-e.a));e.a+=clamp(d,-don*dt,don*dt);const k=v*dt*clamp(1.25-Math.abs(d)*.9,.12,1);e.x+=Math.sin(e.a)*k;e.z+=Math.cos(e.a)*k;return k},cevBak=(e,w,dt,h=2.5)=>{const d=Math.atan2(Math.sin(w-e.a),Math.cos(w-e.a));e.a+=clamp(d,-h*dt,h*dt);return Math.abs(d)};
function cevYukle(){CEV.d=1;const res=(u,W,H)=>new Promise((ok,no)=>{const im=new Image;im.onload=()=>{const c=document.createElement('canvas'),s=TEL?.5:1;c.width=W*s;c.height=H*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;ok(t)};im.onerror=no;im.src=u}),js=u=>fetch(u).then(r=>r.ok?r.json():Promise.reject());
 return Promise.all([js('insan/ev.json'),js('insan/y4.json'),js('insan/y1.json'),res('insan/y4.webp',1536,768),res('insan/y1.webp',1536,768),res('insan/kus.webp',1536,512)]).then(([E,M4,M1,t4,t1,tk])=>{
  const ku=q=>{const t=tk.clone();t.wrapS=THREE.RepeatWrapping;t.repeat.set(1/3,1);t.offset.set(q/3,0);t.needsUpdate=true;return t},nb=Math.ceil((CEV.n-1)*.62);
  CEV.adam=new Cins(M4,E.m,1,{map:t4,alphaTest:.42,roughness:.82});CEV.kadin=new Cins(M1,E.k,1,{map:t1,alphaTest:.42,roughness:.82});CEV.kedi=new Cins(E.c,E.c,1,{vertexColors:true,roughness:.92});
  CEV.kus=[new Cins(E.t,E.t,nb,{map:ku(0)}),new Cins(E.t,E.t,CEV.n-1-nb,{map:ku(1)}),new Cins(E.h,E.h,1,{map:ku(2)})];
  CEV.kl=CEV.kus.flatMap(c=>c.b);CEV.kl.forEach((e,i)=>{e.x=9.2+(i%4)*1.3;e.z=8+(i/4|0)*1.7;e.a=i*2.1;e.s=e.c===CEV.kus[2]?1.02:.96+h2(i,7)*.16;e.t=h2(i,3)*2;e.hx=e.x;e.hz=e.z;e.no=i;e.u=h2(i,9)});
  const a=CEV.adam.b[0];a.x=9.6;a.z=9.6;a.a=.7;a.is=0;a.t=0;a.yol=null;const k=CEV.kadin.b[0];k.x=4.46;k.y=6.63;k.z=7.665;k.a=.856;k.bak=0;const c=CEV.kedi.b[0];c.x=1.9;c.y=6.63;c.z=7.9;c.a=1.5;c.is=0;c.t=0;CEV.kv=[9.9,0,9.7];CEV.d=2}).catch(()=>{CEV.d=3})}
/* adamın işleri: sırayla ve durmadan döner */
const CEVI=[['git',9.2,10.0,1],['don',.75],['yem',4],['birak'],['bekle',1.2],['git',11.75,6.15,0],['don',-.38],['tirmik',7],['bekle',.8],['git',8.05,5.05,0],['don',Math.PI],['cin'],['ot',5],['cout'],['don',-1.05],['bekle',4.2,1],['git',9.35,9.35,0],['don',.75],['al']];
function cevAdam(dt){const C=CEV.adam,a=C.b[0],I=CEV.kon?['dinle',1e9]:CEVI[a.is],ileri=()=>{a.is=(a.is+1)%CEVI.length;a.t=0;a.bas=0;a.nr=0},ilk=!a.bas;a.bas=1;a.t+=dt;
 switch(I[0]){
  case'git':{const D=Math.hypot(I[1]-a.x,I[2]-a.z);C.oyna(a,I[3]&&CEV.el?'yuruk':'yuru',.4,.01);a.u+=cevYol(a,I[1],I[2],.95*clamp(D*1.4,.35,1),dt)/1.32;if(D<.14)ileri();break}
  case'don':C.oyna(a,CEV.el?'yuruk':'yuru',.3,.01);a.u+=dt*.42;if(cevBak(a,I[1],dt,1.8)<.04)ileri();break;
  case'yem':C.oyna(a,'yem',.4);{const e=a.u;a.u+=dt/3.1;a.a=.75+Math.sin(a.t*.5)*.3;const p=e%1,q=a.u%1;if(p<.68&&q>.52&&a.k>.9)cevSerp(a,dt);if(a.u>=I[1])ileri()}break;
  case'birak':C.oyna(a,'dur',.7);a.u+=dt/11;CEV.el=Math.max(0,1-a.t/.8);if(a.t>.9){CEV.el=0;ileri()}break;
  case'al':C.oyna(a,'yuruk',.7,.01);CEV.el=Math.min(1,a.t/.8);if(a.t>.9){CEV.el=1;ileri()}break;
  case'tirmik':C.oyna(a,'tirmik',.7);CEV.tk=Math.min(1,(CEV.tk||0)+dt/.8);if(CEV.tk>=1||a.u)a.u+=dt/2.3;if(a.u>=I[1])ileri();break;
  case'cin':C.oyna(a,'cin',.4);a.u=clamp(a.t/3.4,0,1);if(a.t>3.4)ileri();break;
  case'cout':C.oyna(a,'cout',.4);a.u=clamp(a.t/3.4,0,1);if(a.t>3.4)ileri();break;
  case'ot':C.oyna(a,'ot',.4);a.u+=dt/3;if(a.u>=I[1])ileri();break;
  case'dinle':{C.oyna(a,CEV.el?'yuruk':'dur',.6,.01);if(!CEV.el)a.u+=dt/11.7;const X=S.x-CBE.o[0],Z=S.z-CBE.o[1],r=CBE.r+Math.PI,c=Math.cos(r),s_=Math.sin(r);cevBak(a,[X*c+Z*s_,-X*s_+Z*c],dt,1.8);break}
  default:C.oyna(a,'dur',.6);a.u+=dt/11.7;if(I[2]&&ilk)CEV.sal=1;if(a.t>I[1])ileri()}
 if(I[0]!=='tirmik')CEV.tk=Math.max(0,(CEV.tk||0)-dt/.8);
 C.poz(a,dt);C.bit();
 // kova: eldeyken parmakların altında asılı, değilse yerde
 const ca=Math.cos(a.a),sa=Math.sin(a.a),lw=(p)=>[a.x+p[0]*ca+p[2]*sa,p[1],a.z-p[0]*sa+p[2]*ca];{const f=['yem','yuruk'].includes(a.ad)?C.elde(a,3):[.36,.80,.14],w=lw([f[0],f[1]-.335,f[2]]);if(I[0]==='birak'&&ilk){const y=lw([.40,0,.26]);CEV.kv=y}const k=sm(0,1,CEV.el??=1);CEV.kova.position.set(lerp(CEV.kv[0],w[0],k),lerp(CEV.kv[1],w[1],k),lerp(CEV.kv[2],w[2],k));CEV.kova.rotation.y=a.a+1.57}
 // tırmık: kümese dayalı ↔ iki elde
 {const u=a.ad==='tirmik'?(a.u%1+1)%1:0,s=u<.55?sm(0,.55,u):1-sm(.6,1,u),ka=u<.55?0:Math.sin((u-.55)/.45*Math.PI)*.10,g=[.05,.03+ka,1.60-.34*s],T_=[-.24,1.27,0];T_[2]=g[2]-Math.sqrt(1.68*1.68-(1.27-g[1])**2-.29*.29);const A=lw(g),B=lw(T_),k=sm(0,1,CEV.tk),p=[lerp(12.42,A[0],k),lerp(.07,A[1],k),lerp(3.75,A[2],k)],t=[lerp(12.62,B[0],k),lerp(1.68,B[1],k),lerp(3.42,B[2],k)],y=CEV.v.set(t[0]-p[0],t[1]-p[1],t[2]-p[2]).normalize().clone(),x=new THREE.Vector3(ca,0,-sa).multiplyScalar(k).add(new THREE.Vector3(.8*(1-k),0,.6*(1-k)));x.addScaledVector(y,-x.dot(y)).normalize();const z=new THREE.Vector3().crossVectors(x,y);CEV.tir.quaternion.setFromRotationMatrix(CEV.m.makeBasis(x,y,z));CEV.tir.position.set(...p)}}
function cevSerp(a,dt){const p=CEV.adam.elde(a,9),c=Math.cos(a.a),s=Math.sin(a.a),x=a.x+p[0]*c+p[2]*s,z=a.z-p[0]*s+p[2]*c,mx=CEV.yem.instanceMatrix.count;for(let i=0;i<(TEL?3:5);i++){if(CEV.ta.length>=mx)CEV.ta.shift();const y=a.a+(Math.random()-.55)*1.3,v=1.1+Math.random()*1.3;CEV.ta.push({x,y:p[1],z,vx:Math.sin(y)*v,vy:.5+Math.random()*.9,vz:Math.cos(y)*v,t:16+Math.random()*12})}CEV.yz=[a.x+Math.sin(a.a-.1)*1.75,a.z+Math.cos(a.a-.1)*1.75,24]}
function cevYem(dt){const m=CEV.yem;CEV.ta=CEV.ta.filter(e=>(e.t-=dt)>0);let n=0;for(const e of CEV.ta){if(e.y>.012){e.vy-=9.8*dt;e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;if(e.y<=.012)e.y=.012}const k=Math.min(1,e.t);m.setMatrixAt(n++,CEV.m.makeScale(k,k,k).setPosition(e.x,e.y,e.z))}m.count=n;m.instanceMatrix.needsUpdate=true}
/* tavuklar: yem atılınca koşar, gagalar; yoksa eşelenip dolaşır, birbirine ve adama çarpmaz */
function cevKus(dt){const a=CEV.adam.b[0];if(CEV.yz&&(CEV.yz[2]-=dt)<0)CEV.yz=null;const Y=CEV.yz;let R_=null;if(S.mode==='ride'){const X=S.x-CBE.o[0],Z=S.z-CBE.o[1],r=CBE.r+Math.PI,c=Math.cos(r),s=Math.sin(r);R_=[X*c+Z*s,-X*s+Z*c]}
 for(const e of CEV.kl){const C=e.c;e.t-=dt;if(Y&&!e.yg&&Math.hypot(e.x-Y[0],e.z-Y[1])>1.5){e.yg=1;e.t=0}if(!Y)e.yg=0;
  if(e.t<=0){const r=Math.random();if(Y){const q=Math.random()*6.28,l=Math.sqrt(Math.random())*1.15;e.hx=Y[0]+Math.cos(q)*l;e.hz=Y[1]+Math.sin(q)*l;e.is='git';e.v=Math.hypot(e.hx-e.x,e.hz-e.z)>1.4?1.25:.4;e.t=6}else if(e.is==='git'||r<.55){e.is=r<.38?'gaga':r<.75?'dur':'es';e.t=e.is==='gaga'?1.6*(1+(Math.random()*3|0)):1.5+Math.random()*2.5;if(e.is==='es')e.t=2.6}else{for(let k=0;k<8;k++){const q=Math.random()*6.28,l=1+Math.random()*3;e.hx=clamp(e.x+Math.cos(q)*l,6.6,14.3);e.hz=clamp(e.z+Math.sin(q)*l,1,14);if(!cevEng.some(o=>Math.hypot(e.hx-o[0],e.hz-o[1])<o[2]+.2))break}e.is='git';e.v=.3+Math.random()*.15;e.t=9}}
  let px=0,pz=0;for(const o of CEV.kl)if(o!==e){const dx=e.x-o.x,dz=e.z-o.z,d=Math.hypot(dx,dz)||.01;if(d<.42){px+=dx/d*(.42-d);pz+=dz/d*(.42-d)}}{const dx=e.x-a.x,dz=e.z-a.z,d=Math.hypot(dx,dz)||.01;if(d<.75){px+=dx/d*(.75-d)*2;pz+=dz/d*(.75-d)*2}const q=Math.hypot(e.x-CEV.kova.position.x,e.z-CEV.kova.position.z)||.01;if(q<.32&&CEV.kova.position.y<.2){px+=(e.x-CEV.kova.position.x)/q*(.32-q)*3;pz+=(e.z-CEV.kova.position.z)/q*(.32-q)*3}}
  if(R_){const dx=e.x-R_[0],dz=e.z-R_[1],d=Math.hypot(dx,dz)||.01;if(d<.95){px+=dx/d*(.95-d)*3;pz+=dz/d*(.95-d)*3}}
  for(const o of cevEng){const dx=e.x-o[0],dz=e.z-o[1],d=Math.hypot(dx,dz)||.01;if(d<o[2]){px+=dx/d*(o[2]-d)*4;pz+=dz/d*(o[2]-d)*4}}
  const it=Math.hypot(px,pz);if(it>.002){const k=Math.min(it*2.4,.9)*dt/it;e.x+=px*k;e.z+=pz*k}
  if(e.is==='git'){const D=Math.hypot(e.hx-e.x,e.hz-e.z);if(D<.16){e.is=Y?'gaga':'dur';e.t=Y?1.6*(1+(Math.random()*2|0)):.8}else{C.oyna(e,'yuru',.18,.01);e.u+=cevYol(e,e.hx,e.hz,e.v,dt,5)/.24}}
  if(e.is!=='git'){if(it>.09&&e.is!=='gaga'){C.oyna(e,'yuru',.15,.01);e.u+=dt*1.4}else{C.oyna(e,e.is||'dur',.25,.001);e.u+=dt/(e.is==='gaga'?1.6:e.is==='es'?2.6:3.4)}}
  C.poz(e,dt)}for(const c of CEV.kus)c.bit()}
/* eşi: korkuluğa yaslanır, başı adamı izler; adam eve bakınca el sallar */
function cevKadin(dt){const C=CEV.kadin,k=C.b[0],a=CEV.adam.b[0];const w=Math.atan2(a.x-k.x,a.z-k.z),d=clamp(Math.atan2(Math.sin(w-k.a),Math.cos(w-k.a)),-.95,.95);k.bak+=(d-k.bak)*Math.min(1,dt*1.6);
 if(CEV.sal&&k.ad!=='salla'){CEV.sal=0;C.oyna(k,'salla',.6);k.u=0}if(k.ad==='salla'){k.u+=dt/5.2;if(k.u>=1)C.oyna(k,'orta',.8,.01)}else k.u+=dt/6.5;const y=clamp(k.bak/.95,-1,1);
 C.poz(k,dt,k.ad==='salla'?null:[['sol',Math.max(0,y)],['orta',1-Math.abs(y)],['sag',Math.max(0,-y)]]);C.bit()}
/* kedi: balkonda gezer, korkuluğun dibinde oturup bahçeyi seyreder, kadının ayağına dolanır */
const CEVK=[[1.72,8.1,'dur',3.2,.2],[2.3,7.55],[3.0,8.1,'otur',9,.35],[3.2,7.5],[4.1,7.05],[4.85,6.98,'dur',2.6,1.2],[4.3,6.5],[2.6,5.7,'dur',2.4,-1],[1.3,6.2],[1.15,7.35],[1.65,8.1,'otur',7,.1],[2.3,7.5],[3.75,7.45,'otur',8,.8],[3.2,7.0],[1.6,7.0]];
function cevKedi(dt){const C=CEV.kedi,c=C.b[0],I=CEVK[c.is];if(!c.dk){C.oyna(c,'yuru',.45,.01);const D=Math.hypot(I[0]-c.x,I[1]-c.z);c.u+=cevYol(c,I[0],I[1],I[2]&&D<.3?.18:.3,dt,3.2)/.2;if(D<.13){if(I[2]){c.dk=1;c.t=0}else c.is=(c.is+1)%CEVK.length}}
 else{c.t+=dt;const f=cevBak(c,I[4],dt,2)>.12;C.oyna(c,f?'yuru':I[2],f?.25:.7,.001);c.u+=dt/(f?1.1:I[2]==='otur'?6:4.5);if(c.t>I[3]){c.dk=0;c.is=(c.is+1)%CEVK.length}}C.poz(c,dt);C.bit()}
let cevT=0;function cevTik(dt){const D=Math.hypot(cam.position.x-CBE.o[0],cam.position.z-CBE.o[1]);if(D>700)return void(CEV.g.visible=false);if(!CEV.d){cevKur();cevYukle()}const ac=CEV.d===2&&D<(TEL?170:240);CEV.g.visible=ac;if(!ac)return;dt=Math.min(dt,.1);if(D>90&&(cevT^=1)){CEV.bd=dt;return}dt+=CEV.bd||0;CEV.bd=0;cevAdam(dt);cevYem(dt);cevKus(dt);cevKadin(dt);cevKedi(dt)}
