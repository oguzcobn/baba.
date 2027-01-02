'use strict';
/* ==== Kabin (v85): on üç aracın her birine ayrı iç mekân ====
   Oyuncunun bindiği araçta kurulur. Bütün döşeme tek ağ ve tek malzemedir: her köşe malzeme türünü (sert plastik, deri, kumaş, ahşap, karbon,
   krom…) taşır, farkı ekran kartı çizer; iç mekân tek çizim çağrısı kalır. Düzenler özgündür, gerçek bir markanın arması ya da birebir kokpiti yoktur.
   Birim metre; x sağ, y yukarı, z arkaya. yD göğüs üstü, zD göğüs önü, hy/hz kalça. */
/* malzeme türleri */
const MK={sert:0,yum:1,deri:2,kum:3,ahs:4,kar:5,alu:6,krom:7,siyah:8,isik:9,hali:10,suet:11,yazi:12};
class IB{
 constructor(){this.P=[];this.N=[];this.C=[];this.T=[];this.I=[];this.m=null}
 /* yerel eksen: panel eğikse parçaları o eksende koy */
 yer(x,y,z,rx=0,ry=0,rz=0){this.m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z);return this}
 sifir(){this.m=null;return this}
 ek(g,c,t=0,x=0,y=0,z=0){if(x||y||z)g.translate(x,y,z);if(this.m)g.applyMatrix4(this.m);const p=g.attributes.position.array,n=g.attributes.normal.array,b=this.P.length/3,q=rgb(c),ix=g.index?.array;for(let i=0;i<p.length;i+=3){const k=.86+.16*n[i+1];this.P.push(p[i],p[i+1],p[i+2]);this.N.push(n[i],n[i+1],n[i+2]);this.C.push(q[0]*k,q[1]*k,q[2]*k);this.T.push(t)}if(ix)for(let i=0;i<ix.length;i++)this.I.push(ix[i]+b);else for(let i=0;i<p.length/3;i++)this.I.push(b+i);return this}
 /* yumuşak yüzey: f(u,v) -> [x,y,z] */
 yuz(f,u0,u1,v0,v1,nu,nv,c,t=0,ters=0){const p=[],ix=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++)p.push(...f(lerp(u0,u1,i/nu),lerp(v0,v1,j/nv)));for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;ters?ix.push(a,b,a+1,b,b+1,a+1):ix.push(a,a+1,b,b,a+1,b+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return this.ek(g,c,t)}
 /* köşesi yuvarlatılmış kutu, merkezden */
 kt(w,h,d,c,t=0,x=0,y=0,z=0,r=.004,b=.002){const B=Math.min(b,w*.3,h*.3,d*.3),g=new THREE.ExtrudeGeometry(KPT.yk(w-B*2,h-B*2,Math.min(r,w*.45-B,h*.45-B)),{depth:Math.max(.0005,d-B*2),bevelEnabled:true,bevelSize:B,bevelThickness:B,bevelSegments:TEL?1:2,curveSegments:TEL?3:5}).translate(0,0,B-d/2);return this.ek(g,c,t,x,y,z)}
 bx(w,h,d,c,t=0,x=0,y=0,z=0){return this.ek(new THREE.BoxGeometry(w,h,d),c,t,x,y,z)}
 /* silindir: e ekseni */
 sl(r0,r1,h,c,t,x,y,z,e='y',n=TEL?14:24){const g=new THREE.CylinderGeometry(r1,r0,h,n);if(e==='z')g.rotateX(Math.PI/2);if(e==='x')g.rotateZ(Math.PI/2);return this.ek(g,c,t,x,y,z)}
 hl(r,w,c,t,x,y,z,e='z',n=TEL?20:36){const g=new THREE.TorusGeometry(r,w,TEL?5:8,n);if(e==='y')g.rotateX(Math.PI/2);if(e==='x')g.rotateY(Math.PI/2);return this.ek(g,c,t,x,y,z)}
 top(r,c,t,x,y,z,sx=1,sy=1,sz=1){return this.ek(new THREE.SphereGeometry(r,TEL?12:20,TEL?9:14).scale(sx,sy,sz),c,t,x,y,z)}
 kap(r,l,c,t,x,y,z,rx=0,ry=0,rz=0,s=null){const g=new THREE.CapsuleGeometry(r,l,TEL?4:7,TEL?9:16);if(s)g.scale(...s);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);return this.ek(g,c,t,x,y,z)}
 boru(L_,r,c,t,n=TEL?14:30){return this.ek(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L_.map(q=>new THREE.Vector3(...q)),false,'centripetal'),n,r,TEL?6:9),c,t)}
 bitir(par){const g=new THREE.BufferGeometry(),F=(a,n)=>new THREE.BufferAttribute(new Float32Array(a),n);g.setAttribute('position',F(this.P,3));g.setAttribute('normal',F(this.N,3));g.setAttribute('color',F(this.C,3));g.setAttribute('kt',F(this.T,1));g.setIndex(new THREE.BufferAttribute(this.P.length/3>65535?new Uint32Array(this.I):new Uint16Array(this.I),1));const o=new THREE.Mesh(g,KBN.mat());o.castShadow=false;o.receiveShadow=true;par.add(o);return o}}
const KBN={
 /* ---- tek malzeme ---- */
 mat(){const m=SM_({vertexColors:true,side:THREE.DoubleSide});m.onBeforeCompile=h=>{h.uniforms.gece=G_.gece;h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute float kt;varying vec3 vK;varying vec3 vKn;varying float vKt;').replace('#include <begin_vertex>','#include <begin_vertex>\nvK=position;vKn=normal;vKt=kt;');
  h.fragmentShader=h.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vK;varying vec3 vKn;varying float vKt;uniform float gece;float kh_(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float kn_(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(kh_(i),kh_(i+vec3(1,0,0)),f.x),mix(kh_(i+vec3(0,1,0)),kh_(i+vec3(1,1,0)),f.x),f.y),mix(mix(kh_(i+vec3(0,0,1)),kh_(i+vec3(1,0,1)),f.x),mix(kh_(i+vec3(0,1,1)),kh_(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec2 kd_(){vec3 a=abs(vKn);return a.y>a.x&&a.y>a.z?vK.xz:a.x>a.z?vK.zy:vK.xy;}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
int k_=int(vKt+.5);float kg_=0.,kR_=.80,kM_=0.,kA_=1.,kB_=.55;
if(k_==0){kg_=430.;}else if(k_==1){kg_=620.;kR_=.62;kA_=.95;}else if(k_==2){kg_=460.;kR_=.46;kA_=.90;kB_=.55;}
else if(k_==3){kR_=.96;vec2 q=kd_()*620.;float w_=length(fwidth(q));float a=sin(q.x)*sin(q.y);diffuseColor.rgb*=mix(1.,.80+.34*step(0.,a),1.-smoothstep(.8,2.4,w_));diffuseColor.rgb*=.92+.16*kn_(vK*90.);}
else if(k_==4){kR_=.24;kA_=.85;float d=kn_(vec3(vK.x*2.2,vK.y*16.,vK.z*16.))*3.2+vK.y*26.;float s=abs(fract(d)*2.-1.);diffuseColor.rgb*=mix(.58,1.18,smoothstep(.05,.9,s))*(.82+.34*kn_(vec3(vK.x*9.,vK.y*520.,vK.z*520.)));}
else if(k_==5){kR_=.20;kA_=.55;vec2 q=floor(kd_()*230.);float a=mod(q.x+floor(q.y*.5)*1.+q.y,4.);diffuseColor.rgb*=mix(.55,1.9,step(a,1.5));}
else if(k_==6){kR_=.34;kM_=.78;kA_=.55;diffuseColor.rgb*=.93+.14*kn_(vec3(vK.x*14.,vK.yz*900.));}
else if(k_==7){kR_=.10;kM_=.95;kA_=.30;}else if(k_==8){kR_=.07;kM_=.05;kA_=.14;}
else if(k_==9){kR_=.5;kA_=0.;}else if(k_==10){kR_=1.;kA_=.8;diffuseColor.rgb*=.66+.62*kn_(vK*420.);}
else if(k_==11){kR_=1.;kA_=.85;diffuseColor.rgb*=.86+.26*kn_(vK*260.);}else{kR_=.6;kA_=.2;}`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=kR_;').replace('#include <metalnessmap_fragment>','float metalnessFactor=kM_;')
   .replace('#include <normal_fragment_maps>',`if(kg_>0.){/* ince deri/plastik damarı: uzakta kaybolur */vec3 p_=vK*kg_;float w_=length(fwidth(p_)),f_=1.-smoothstep(.45,1.3,w_);if(f_>.01){float b_=kn_(p_)*.6+kn_(p_*2.1)*.4;vec3 dx_=dFdx(-vViewPosition),dy_=dFdy(-vViewPosition),r1_=cross(dy_,normal),r2_=cross(normal,dx_);float d_=dot(dx_,r1_);vec3 g_=sign(d_)*(dFdx(b_)*r1_+dFdy(b_)*r2_);normal=normalize(abs(d_)*normal-g_*f_*kB_/kg_);}}`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{/* camlardan giren dağınık ışık; ortam ışığı ve yazılar geceleri yanar */vec3 n_=inverseTransformDirection(normal,viewMatrix);totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.62,.68,.78),vec3(1.,.95,.86),n_.y*.5+.5)*(.45+.55*max(0.,n_.y))*mix(kA_,kA_*.03,gece);if(k_==9)totalEmissiveRadiance+=diffuseColor.rgb*mix(.35,1.35,gece);if(k_==12)totalEmissiveRadiance+=diffuseColor.rgb*mix(.55,.75,gece);}`)};m.customProgramCacheKey=()=>'kbn1';return m},
 /* ---- araç araç renk ve döşeme ----
   u üst göğüs, a alt göğüs, s ara şerit [renk, tür], mt ince metal, k koltuk [orta renk, tür, yan renk, tür, desen, dikiş], tv tavan, hl halı, ab ortam ışığı */
 TM:{
 sedan:{u:'#3c3e43',a:'#6f685f',s:['#a7adb2',6],mt:'#b9bec2',k:['#4a4c52',3,'#33363c',2,'yatay','#8b8f95'],tv:'#b9b3a8',hl:'#1d1e21',ab:'#ffffff',sim:'uc',gs:'cift',gv:1},
 hatch:{u:'#26282c',a:'#2f3238',s:['#1c4f8f',8],mt:'#9aa0a5',k:['#2b2e34',3,'#1f2125',3,'dikey','#3f8fe0'],tv:'#8f9296',hl:'#15161a',ab:'#3f8fe0',sim:'uc',gs:'cift',gv:1},
 suv:{u:'#2b2a2a',a:'#7a4a2c',s:['#8d9296',6],mt:'#c2c7cb',k:['#8a5433',2,'#2a2827',2,'yatay','#d9a070'],tv:'#3a3836',hl:'#1a1817',ab:'#ffb060',sim:'uc',gs:'cift',gv:1},
 ticari:{u:'#3d434b',a:'#4b525b',s:['#2b2f35',0],mt:'#8f959a',k:['#3a4552',3,'#2b333d',3,'duz','#596676'],tv:'#a8a9a6',hl:'#22252a',ab:0,sim:'dort',gs:'analog',gv:0},
 minibus:{u:'#33312f',a:'#54504a',s:['#6a4526',4],mt:'#b9a468',k:['#7a2430',3,'#4a161e',3,'dikey','#d9b45a'],tv:'#8a7f70',hl:'#3a1a1e',ab:'#4fb0ff',sim:'dort',gs:'analog',gv:0},
 klasik:{u:'#2a211b',a:'#6b4c30',s:['#8a5a30',4],mt:'#d9dde0',k:['#8c6a45',2,'#5a402a',2,'dikey','#c9a878'],tv:'#d3c8b0',hl:'#4a3626',ab:0,sim:'klasik',gs:'klasik',gv:0},
 spor:{u:'#17181b',a:'#1d1e22',s:['#3a3d42',5],mt:'#8f9499',k:['#1b1c20',11,'#a01822',2,'baklava','#e0323c'],tv:'#131417',hl:'#121316',ab:'#ff2a30',sim:'spor',gs:'spor',gv:1},
 elektro:{u:'#a3a29c',a:'#b9b6ad',s:['#b99b74',4],mt:'#c9ced2',k:['#bcb9b0',2,'#a19e95',2,'duz','#4fb8b0'],tv:'#b9b7b0',hl:'#6f6d68',ab:'#49d6d0',sim:'iki',gs:'elektro',gv:1},
 pikap:{u:'#2b2622',a:'#4a3a2c',s:['#5c6166',6],mt:'#c2c7cb',k:['#a06c3e',2,'#33291f',2,'yatay','#e0b27a'],tv:'#8b8174',hl:'#1c1815',ab:'#ff9a3a',sim:'dort',gs:'kaba',gv:1},
 steysin:{u:'#2b2d31',a:'#a78d6c',s:['#7a5434',4],mt:'#c2c7cb',k:['#b89a74',2,'#a3865f',2,'dikey','#f0dcb8'],tv:'#cfc6b6',hl:'#3a3128',ab:'#ffd9a0',sim:'iki',gs:'cift',gv:1},
 luks:{u:'#1a1614',a:'#b7aa92',s:['#54341f',4],mt:'#d9dde0',k:['#bfb197',2,'#a89a80',2,'baklava','#7a5a34'],tv:'#b5ab98',hl:'#8d8270',ab:'#ffb870',sim:'iki',gs:'luks',gv:1},
 arazi:{u:'#2b2d2a',a:'#383b37',s:['#7d8a5c',0],mt:'#9aa0a5',k:['#6e6a52',3,'#3a3b34',3,'duz','#b98a3a'],tv:'#4a4c48',hl:'#17181a',ab:0,sim:'dort',gs:'kaba',gv:0},
 mini:{u:'#2b2320',a:'#c2b8a3',s:['#b0242d',8],mt:'#dfe3e6',k:['#c4baa5',2,'#9c1f28',2,'yatay','#b5242e'],tv:'#c0b8a6',hl:'#3a2420',ab:'#ff6a50',sim:'mini',gs:'mini',gv:1}},
 tema:t=>KBN.TM[t]||KBN.TM.sedan,
 /* ---- koltuk: orta, yan destek, baş desteği, dikiş ---- */
 koltuk(b,T,x,z,hy,fl,w,o={}){const[c,t,c2,t2,ds,dk]=T.k,hw=w/2,q=TEL||o.sade?.5:1,sp=o.spor?1:0,bh=o.des??(sp?.075:.036),yT=hy-.090,N=Math.PI,n=(a)=>Math.max(4,Math.round(a*q)),
   dz=(u,v,L_)=>{const a=ds==='yatay'?Math.pow(Math.abs(Math.cos(v*L_*N)),8):ds==='dikey'?Math.pow(Math.abs(Math.cos(u*3.5*N)),8):ds==='baklava'?Math.max(Math.pow(Math.abs(Math.cos((u*3+v*L_*.75)*N)),12),Math.pow(Math.abs(Math.cos((u*3-v*L_*.75)*N)),12)):0;return-.0075*a},
   en=u=>hw*Math.sign(u)*Math.sin(Math.min(1,Math.abs(u))*N/2*.96)/Math.sin(N/2*.96),ys=u=>bh*Math.exp(-Math.pow((Math.abs(u)-.72)/.17,2)),kn=u=>{const e=Math.max(0,(Math.abs(u)-.80)/.20);return e*e};
  const Z0=z-.335,Z1=z+.215,mi=(u,v)=>{/* v: 0 ön alt → 1 arka */const a=clamp(v/.24,0,1),zz=v<.24?Z0+.045*(1-Math.sin(a*N/2)):lerp(Z0+.0,Z1,(v-.24)/.76)+.0,y=v<.24?yT-.15*(1-Math.sin(a*N/2)):yT+.014*Math.sin((v-.24)/.76*N*.5)-.035*((v-.24)/.76);return[x+en(u),y+ys(u)*sm(.10,.45,v)-.11*kn(u)+(Math.abs(u)<.56?dz(u/.56,(v-.24)/.76,4)*sm(.24,.3,v):0),zz]};
  const th=.34,cy=Math.cos(th),sy=Math.sin(th),H=o.boy??.64,/* ön ve arka yüz aynı kenar çizgisinde birleşir; üst köşeler yuvarlanır */yu=u=>Math.sqrt(Math.max(0,1-Math.pow(Math.abs(u),5))),yv=v=>{const q=clamp((v-.80)/.20,0,1);return Math.sqrt(Math.max(0,1-q*q*q))},gk=v=>{const q=clamp((v-.72)/.28,0,1);return(1-.08*sm(.55,1,v))*(1-.30*(1-Math.sqrt(1-q*q*.96)))},
   sy_=(u,v,d)=>{const l=v*H-.03-.030*sm(.8,1,v)*u*u;return[x+en(u)*gk(v),hy-.115+l*cy+d*sy,z+.135+l*sy-d*cy]},
   si=(u,v)=>sy_(u,v,-.022+(.080+ys(u)*(1-.75*sm(.55,.9,v))*1.1+.012*Math.sin(v*N)+(Math.abs(u)<.56?dz(u/.56,v,6)*(1-sm(.8,.95,v)):0))*yu(u)*yv(v));
  for(const[f,nv,ters]of[[mi,26,0],[si,38,0]]){b.yuz(f,-1,-.56,0,1,n(9),n(nv),c2,t2,ters);b.yuz(f,-.56,.56,0,1,n(ds==='duz'?8:30),n(nv),c,t,ters);b.yuz(f,.56,1,0,1,n(9),n(nv),c2,t2,ters);/* dikiş */if(!o.sade)for(const u of[-.56,.56]){const L_=[];for(let i=0;i<=12;i++){const p=f(u,.05+.9*i/12);L_.push([p[0],p[1]+(f===mi?.0012:0),p[2]-(f===mi?0:.0012)])}b.boru(L_,.0016,dk,2,n(24))}}
  // arkalık sırtı ve ayak
  const sr=(u,v)=>sy_(u,v,-.022-(.040+.016*Math.cos(u*N/2))*yu(u)*yv(v));b.yuz(sr,-1,1,0,1,n(16),n(18),sp?'#2a2d31':c2,sp?5:t2,1);
  if(!o.sade)b.kt(w*.62,.16,.010,'#141518',0,x,hy+.06,z+.265,.02);b.bx(w-.10,Math.max(.03,hy-.235-fl),.36,'#141518',0,x,(fl+hy-.235)/2,z-.10);
  if(sp){/* bütünleşik baş desteği ve kemer yuvaları */b.yer(x,hy+.545,z+.335,-.26).kt(w*.60,.27,.10,c2,t2,0,0,0,.07,.03).kt(w*.36,.15,.012,c,t,0,.02,-.054,.04,.005);for(const s of[-1,1])b.kt(.056,.032,.012,'#08090a',8,s*.075,-.085,-.050,.012);b.sifir()}
  else if(!o.bassiz){b.yer(x,hy+.615,z+.385,-.16).kt(w*.54,.165,.090,c,t,0,0,0,.055,.028).sifir();for(const s of[-1,1])b.sl(.006,.006,.10,'#9aa0a5',7,x+s*.055,hy+.525,z+.355,'y',8)}
  if(!o.sade&&!o.kemersiz){/* kemer kilidi */b.kt(.030,.075,.022,'#17181a',0,x+(x<0?1:-1)*(hw+.005),hy-.085,z+.06,.006);b.kt(.022,.018,.024,'#b3201c',0,x+(x<0?1:-1)*(hw+.005),hy-.052,z+.058,.003)}},
 /* ---- direksiyon ---- */
 simit(R,T){const g=new THREE.Group(),b=new IB(),N=Math.PI,rr=KPT.RR,n=TEL?48:88,tip=T.sim,duz=tip==='spor',tor=(r,w,c,t,a0,a1)=>{const q=new THREE.TorusGeometry(r,w,TEL?10:16,a0===undefined?n:Math.max(4,Math.round(n*(a1-a0)/6.283)),a0===undefined?6.28319:a1-a0);if(a0)q.rotateZ(a0);if(duz){const p=q.attributes.position,K=.59,yd=-R*Math.cos(K);for(let i=0;i<p.count;i++){const a=Math.atan2(p.getY(i),p.getX(i)),d=Math.abs(Math.atan2(Math.sin(a+N/2),Math.cos(a+N/2)));if(d<K){const cy=r*Math.sin(a);p.setY(i,p.getY(i)+(yd*(r/R)-cy)*sm(K,K*.82,d))}}q.computeVertexNormals()}b.ek(q,c,t)};
  const D=tip==='mini'?'#c2b8a3':tip==='klasik'?'#1a1613':T===KBN.TM.elektro?'#a19e95':'#1b1c1f',AL=T.mt;
  if(duz){tor(R,rr,D,11);tor(R,rr+.0008,'#1d1e22',2,-.42,.55);tor(R,rr+.0008,'#1d1e22',2,N-.55,N+.42);tor(R,rr+.0012,'#c9202a',2,N/2-.055,N/2+.055)}
  else{tor(R,rr,D,tip==='klasik'?1:2);if(tip!=='klasik')for(const a of[.86,N-.86,N+.72,-.72])tor(R,rr+.0006,'#0c0d0e',2,a-.006,a+.006);if(tip==='klasik')for(let i=0;i<40;i++)b.top(.0052,D,1,Math.cos(i/40*2*N)*(R-rr*.5),Math.sin(i/40*2*N)*(R-rr*.5),-rr*.78);if(tip==='iki'&&T.s[1]===4){tor(R,rr+.0007,T.s[0],4,N/2-.55,N/2+.55)}}
  // dikiş çizgisi
  if(tip!=='klasik')tor(R-rr-.0002,.0007,tip==='spor'?'#e0323c':T.k[5],12);
  const kol=(a,w0,w1,c,t,d=.010)=>{const s=new THREE.Shape(),l=R*(duz&&Math.abs(Math.sin(a)+1)<.2?.83:1)-rr*.55;s.moveTo(.046,-w0/2);s.quadraticCurveTo(l*.72,-w1*.42,l,-w1*.62);s.lineTo(l,w1*.62);s.quadraticCurveTo(l*.72,w1*.42,.046,w0/2);b.ek(new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.002,bevelThickness:.003,bevelSegments:2,curveSegments:6}).translate(0,0,-.010).rotateZ(a),c,t)};
  const tus=(s,A=.14)=>{const a=s>0?-A:N+A,q=x=>[Math.cos(a)*x,Math.sin(a)*x],[x,y]=q(.101);b.kt(.052,.032,.006,'#101114',8,x,y,.006,.009);for(const[i,j,k]of[[-.014,.007,0],[.014,.007,1],[-.014,-.007,2],[.014,-.007,3]]){b.kt(.019,.010,.004,'#2c2f33',1,x+i,y+j-i*.14*s,.0105,.003,.001);b.bx(.006,.0015,.0006,'#e6eaec',12,x+i,y+j-i*.14*s,.0128);if(k&1)b.bx(.0015,.005,.0006,'#e6eaec',12,x+i,y+j-i*.14*s,.0128)}const[u,w]=q(.139);b.kt(.010,.028,.004,AL,6,u,w,.005,.004,.001)};
  const yas=(w,h,c,t,r=.02)=>{/* bombeli yastık */b.yuz((u,v)=>{const a=Math.pow(Math.abs(u),2.6)+Math.pow(Math.abs(v),2.6),k=Math.pow(Math.max(0,1-a*.82),.5);return[u*w*(1-.12*v*v),v*h*(1-.05*u*u),-.006+k*(.030+r*.4)]},-1,1,-1,1,TEL?10:20,TEL?8:16,c,t,1);b.kt(w*1.9,h*1.8,.014,c,t,0,0,-.010,Math.min(w,h)*.7,.004)};
  const V=()=>{/* arma: yalnız halka ve küçük V */b.hl(.0130,.0015,AL,7,0,.004,.0325);for(const s of[-1,1]){const q=new THREE.BoxGeometry(.0026,.0135,.002).rotateZ(-s*.42).translate(s*.0027,.004,.0325);b.ek(q,AL,7)}};
  if(tip==='uc'){kol(-.14,.062,.034,'#232428',1);kol(N+.14,.062,.034,'#232428',1);kol(-N/2,.070,.040,'#232428',1);yas(.072,.050,'#26272b',1);b.kt(.022,.050,.004,AL,6,0,-.112,.004,.006,.001);tus(1);tus(-1)}
  else if(tip==='spor'){kol(-.10,.050,.030,'#26282c',5);kol(N+.10,.050,.030,'#26282c',5);for(const s of[-1,1])kol(-N/2+s*.20,.030,.022,'#2b2e32',5);yas(.058,.046,'#1b1c20',11);tus(1,.10);tus(-1,.10);/* kulakçıklar, başlat ve sürüş kipi */for(const s of[-1,1]){b.kt(.030,.105,.005,'#33363b',5,s*.128,.030,-.034,.010);b.kt(.012,.020,.002,'#e0323c',12,s*.130,.060,-.030,.003,.0006)}b.sl(.0135,.0135,.008,'#b3161e',1,.050,-.056,.010,'z');b.hl(.0145,.0014,AL,6,.050,-.056,.013);b.sl(.0125,.0125,.008,'#2b2e33',1,-.050,-.056,.010,'z');b.hl(.0138,.0014,AL,6,-.050,-.056,.013)}
  else if(tip==='iki'){kol(-.16,.074,.044,T===KBN.TM.elektro?'#b3b0a7':'#1f1d1c',2,.012);kol(N+.16,.074,.044,T===KBN.TM.elektro?'#b3b0a7':'#1f1d1c',2,.012);yas(.082,.044,T===KBN.TM.elektro?'#b9b6ad':'#221f1d',2);tus(1,.16);tus(-1,.16);for(const s of[-1,1])b.ek(new THREE.BoxGeometry(.105,.0022,.002).rotateZ(-s*.16).translate(s*.118,-.038,.007),AL,7)}
  else if(tip==='dort'){for(const a of[-.20,N+.20])kol(a,.046,.030,'#25272a',0);for(const s of[-1,1])kol(-N/2+s*.55,.040,.028,'#25272a',0);yas(.078,.058,'#2b2d31',0);if(T.gv){tus(1,.20);tus(-1,.20)}}
  else if(tip==='klasik'){for(const a of[-.22,N+.22])for(const e of[-.010,.010])b.ek(new THREE.CylinderGeometry(.0042,.0052,R-.02,8).rotateZ(-N/2).translate((R)/2+.01,0,0).rotateZ(a).translate(-Math.sin(a)*e,Math.cos(a)*e,-.004),'#d9dde0',7);tor(R*.60,.0034,'#d9dde0',7);b.sl(.050,.044,.020,'#1d1815',1,0,0,.004,'z',32);b.hl(.047,.0026,'#d9dde0',7,0,0,.013)}
  else if(tip==='mini'){for(const a of[0,N,-N/2]){kol(a,.040,.026,'#d9dde0',6,.006);}b.sl(.052,.044,.028,'#e9e0cf',2,0,0,.004,'z',32);b.hl(.048,.0026,'#d9dde0',7,0,0,.016);for(const s of[-1,1]){b.sl(.019,.019,.008,'#1b1c1f',8,s*.100,0,.006,'z');b.hl(.0195,.0015,'#d9dde0',7,s*.100,0,.010);b.sl(.0075,.0075,.005,'#e9e0cf',1,s*.100,0,.0115,'z')}}
  if(tip!=='klasik')V();b.sl(.052,.046,.05,'#141518',0,0,0,-.032,'z');const a=b.bitir(g);return g},
 /* simit kollarının açıları: eller üstüne basmaz */
 KOL:{uc:[-.14,Math.PI+.14,-Math.PI/2],spor:[-.10,Math.PI+.10,-Math.PI/2-.45,-Math.PI/2,-Math.PI/2+.45],iki:[-.16,Math.PI+.16],dort:[-.20,Math.PI+.20,-Math.PI/2-.55,-Math.PI/2+.55],klasik:[-.22,Math.PI+.22],mini:[0,Math.PI,-Math.PI/2]}};
