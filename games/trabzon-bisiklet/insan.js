'use strict';
/* ---- gerçek insan sürücü: Microsoft Rocketbox avatarı (MIT), kemikli ağ; poz her karede bisiklete göre çözülür ---- */
const MAN={ok:false,b:{},g:new THREE.Group()};
const PAR={Pelvis:'Bip01',Spine:'Pelvis',Spine1:'Spine',Spine2:'Spine1',Neck:'Spine2',Head:'Neck'};for(const s of['L_','R_']){PAR[s+'Clavicle']='Spine2';PAR[s+'UpperArm']=s+'Clavicle';PAR[s+'Forearm']=s+'UpperArm';PAR[s+'Hand']=s+'Forearm';for(let f=0;f<5;f++){PAR[s+'Finger'+f]=s+'Hand';PAR[s+'Finger'+f+'1']=s+'Finger'+f;PAR[s+'Finger'+f+'2']=s+'Finger'+f+'1'}PAR[s+'Thigh']='Pelvis';PAR[s+'Calf']=s+'Thigh';PAR[s+'Foot']=s+'Calf';PAR[s+'Toe0']=s+'Foot'}
function loadMan(parent){const L_=new THREE.TextureLoader(),tx=(f,c)=>{const t=L_.load('insan/'+f);if(c)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
 return fetch('insan/adam.json').then(r=>r.ok?r.json():Promise.reject()).then(D=>{const un=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
  const g=new THREE.BufferGeometry(),p=new Float32Array(un(D.p,Int16Array)).map(v=>v/16000);g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(un(D.n,Int8Array),3,true));g.setAttribute('uv',new THREE.BufferAttribute(un(D.u,Float32Array),2));g.setAttribute('skinIndex',new THREE.BufferAttribute(un(D.si,Uint8Array),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(un(D.sw,Uint8Array),4,true));g.setIndex(new THREE.BufferAttribute(un(D.i,Uint16Array),1));D.groups.forEach((q,i)=>g.addGroup(q[0],q[1],i));
  const mt=(k,sp,sh)=>SM_({map:tx(k+(TEL?'k':'')+'.jpg'+(k==='head2'?'?v=4':''),1),normalMap:tx(k+'_n'+(TEL?'k':'')+'.jpg'),normalScale:new THREE.Vector2(1,1),roughness:sh>15?.58:.86}),SC_=SM_({map:tx('sac.png',1),alphaTest:.36,roughness:.88,envMapIntensity:.45,side:THREE.DoubleSide}),mats=[GVD.mat(mt('body2',0x101010,12)),mt('head2',0x1c1815,22),SC_];
  // ten: gölge sınırında deri altından geçen sıcak ışık; göz yüzeyi ıslak, dudak yarı parlak
  mats[1].onBeforeCompile=h=>{Object.assign(h.uniforms,GVD.u);h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBx_;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBx_=position-vec3(0.,1.587,-.008);');h.fragmentShader=GVD.bas+'varying vec3 vBx_;\n'+h.fragmentShader.replace('#include <roughnessmap_fragment>',`float gz_=step(.19,vMapUv.x)*step(vMapUv.x,.37)*step(vMapUv.y,.20);if(gz_>.5&&vMapUv.y<.165)discard;float yg_=smoothstep(.42,.18,diffuseColor.r-diffuseColor.b);float roughnessFactor=mix(roughness+.22-.05*(1.-yg_)+.18*yg_*(1.-smoothstep(.10,.30,diffuseColor.r)),.12,gz_);diffuseColor.rgb=mix(pow(diffuseColor.rgb,vec3(1.10,1.13,1.11))*.80,diffuseColor.rgb*.9,gz_);diffuseColor.rgb*=mix(vec3(1.),vec3(1.06,.99,.89),yg_*.8*(1.-gz_));`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
${TEN.ek('(1.-gz_)','smoothstep(.055,.075,abs(vBx_.x))*step(-.03,vBx_.y)*step(vBx_.y,.12)+.25*smoothstep(-.115,-.13,vBx_.z)')}
   // mat ten: parlama yarıdan az, en aydınlık yer yumuşak sınırlanır
   reflectedLight.directSpecular*=mix(.38,1.,gz_);reflectedLight.indirectSpecular*=mix(.45,1.,gz_);{vec3 q_=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;float l_=dot(q_,vec3(.3,.59,.11)),k_=1./(1.+max(0.,l_-.30)*1.5);reflectedLight.directDiffuse*=k_;reflectedLight.indirectDiffuse*=k_;}`)};mats[1].customProgramCacheKey=()=>'ten9';
  // saç: tel yönünde iki kat parlama (Kajiya-Kay), arkadan ışık sızması, uçlarda yaylanma
  SC_.onBeforeCompile=h=>{h.uniforms.uS_=SACF.u;h.vertexShader='uniform vec3 uS_;\n'+h.vertexShader.replace('#include <skinning_vertex>',`float su_=1.-(vMapUv.y-.085)/.90;if(vMapUv.y>.08){transformed+=uS_*su_*su_;}
#include <skinning_vertex>`);
   h.fragmentShader=h.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <alphatest_fragment>','if(vMapUv.y>.08){float ko_=diffuseColor.g;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(ko_),.38)*(.85+1.2*ko_);}\ndiffuseColor.a*=1.+.9*clamp(length(fwidth(vMapUv))*90.,0.,1.4);\n#include <alphatest_fragment>').replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   #if NUM_DIR_LIGHTS>0
   if(vMapUv.y>.08){vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);vec2 a=dFdx(vMapUv),b=dFdy(vMapUv);float dt_=a.x*b.y-a.y*b.x;vec3 T=normalize((-px*b.x+py*a.x)*sign(dt_)+1e-7);
    float tn=diffuseColor.g*3.;vec3 L=directionalLights[0].direction,V=normalize(vViewPosition),H=normalize(L+V),T1=normalize(T+normal*(-.10+.16*tn)),T2=normalize(T+normal*(.14+.16*tn));
    float d1=dot(T1,H),d2=dot(T2,H),nl=smoothstep(-.35,.55,dot(normal,L)),k1=pow(sqrt(max(0.,1.-d1*d1)),90.),k2=pow(sqrt(max(0.,1.-d2*d2)),22.),gol=clamp(dot(reflectedLight.directDiffuse,vec3(1.))/(dot(directionalLights[0].color*diffuseColor.rgb,vec3(1.))*.18+1e-5),0.,1.);
    reflectedLight.directSpecular=directionalLights[0].color*nl*gol*(vec3(.011,.010,.009)*k1+vec3(.014,.009,.006)*k2*(.4+2.*tn));}
   #endif`)};SC_.customProgramCacheKey=()=>'sac10';
  const bones=[],inv=[];for(const[n,x,y,z]of D.bones){const b=new THREE.Bone();b.name=n;b.bp=new THREE.Vector3(x,y,z);b.position.copy(b.bp);bones.push(b);MAN.b[n]=b;MAN.g.add(b);inv.push(new THREE.Matrix4().makeTranslation(-x,-y,-z))}
  const m=new THREE.SkinnedMesh(g,mats);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.bindMode='detached';MAN.g.add(m);parent.add(MAN.g);m.bind(new THREE.Skeleton(bones,inv),new THREE.Matrix4());m.bindMode='attached';MAN.m=m;
  MAN.order=[];const add=n=>{if(MAN.order.includes(n)||!MAN.b[n])return;const q=PAR[n];if(q&&MAN.b[q])add(q);MAN.order.push(n)};for(const b of bones)add(b.name);MAN.ok=true;KF3.yukle();GVD.yukle(un)})}
const _q=()=>new THREE.Quaternion(),_v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),X_=_v(1,0,0),rx=a=>_q().setFromAxisAngle(X_,a);
const basis=(d,n)=>{d=d.clone().normalize();const s=_v().crossVectors(d,n).normalize(),k=_v().crossVectors(s,d);return new THREE.Matrix4().makeBasis(d,k,s)};
/* ped: krank açısı, st: gidon, v: hız, t: zaman; bütün ölçüler bisikletin kendi ekseninde (ileri = -z) */
function poseMan(ped,steer,v,t,gas,lk,efor=0){if(!MAN.ok)return;const B=MAN.b,R={},P={},bp=n=>B[n].bp,off=(n,q)=>bp(n).clone().sub(bp(q));
 const br=Math.sin(t*1.7)*(.008+.005*efor),sw=Math.sin(ped)*((gas?.022:0)+.034*efor),ln=.40+Math.min(.16,v*.012)+.15*efor;
 const put=(n,q,r)=>{P[n]=P[q].clone().add(off(n,q).applyQuaternion(R[q]));R[n]=r||R[q].clone()};
 const roll=a=>_q().setFromAxisAngle(_v(0,0,1),a),yaw=a=>_q().setFromAxisAngle(_v(0,1,0),a);
 P.Pelvis=_v(sw*.42,.985+.024*efor,.235-.038*efor);R.Pelvis=roll(sw).multiply(rx(-ln*.45));if(B.Bip01){P.Bip01=P.Pelvis.clone();R.Bip01=R.Pelvis.clone()}
 put('Spine','Pelvis',roll(sw*.4).multiply(rx(-ln*.8)));put('Spine1','Spine',rx(-ln*1.05-br));put('Spine2','Spine1',yaw(steer*.12).multiply(rx(-ln*1.15-br*2)));
 put('Neck','Spine2',yaw(steer*.3+lk*.35).multiply(rx(-ln*.62)));put('Head','Neck',yaw(steer*.55+lk).multiply(rx(-.06+br-.08*efor)));
 // iki kemikli ters kinematik
 const ik=(a,b,c,T,pole)=>{const s=P[a],l1=off(b,a).length(),l2=off(c,b).length(),d=T.clone().sub(s),D=Math.min(d.length(),(l1+l2)*.998);d.normalize();const k=(l1*l1+D*D-l2*l2)/(2*D),h=Math.sqrt(Math.max(0,l1*l1-k*k)),n=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),e=s.clone().addScaledVector(d,k).addScaledVector(n,h),w=s.clone().addScaledVector(d,D);
  R[a]=_q().setFromUnitVectors(off(b,a).normalize(),e.clone().sub(s).normalize());P[b]=e;R[b]=_q().setFromUnitVectors(off(c,b).normalize(),w.clone().sub(e).normalize());P[c]=w};
 for(const s of[1,-1]){const k=s>0?'R_':'L_';
  // bacak: ayak tarağı pedalda
  put(k+'Thigh','Pelvis');const a=-ped+(s>0?0:Math.PI),pd=_v(.115*s,.3+Math.cos(a)*.17+.018,.08+Math.sin(a)*.17),fr=rx(-.2-.16*Math.sin(a+.6)),toe=off(k+'Toe0',k+'Foot');toe.y=-.1;toe.z*=.9;const ank=pd.clone().sub(toe.applyQuaternion(fr));ank.x=.108*s;
  // geri iterken ayaklar yerde: basan ayak ileri kayar, öbürü havadan geri döner
  if(S.gy>0){const u=((S.gp||0)+(s>0?0:.5))%1,b=u<.5,w=b?u*2:(u-.5)*2,W=b?w:.5-.5*Math.cos(Math.PI*w),z=b?.27-.42*w:-.15+.42*W,y=.105+(b?.05*Math.max(0,.25-w)*4*.5:.085*Math.sin(Math.PI*w));ank.lerp(_v(.205*s,y,z),S.gy);fr.slerp(rx(b?-.05-.25*Math.max(0,.3-w):-.22*Math.sin(Math.PI*w)),S.gy)}
  ik(k+'Thigh',k+'Calf',k+'Foot',ank,_v(.10*s,.25,-1));R[k+'Foot']=fr;put(k+'Toe0',k+'Foot',rx(-.02).multiply(fr));
  // kol: el gidonla döner
  put(k+'Clavicle','Spine2',roll(-.05*s).multiply(R.Spine2));put(k+'UpperArm',k+'Clavicle');const c=Math.cos(steer),n=Math.sin(steer),hb=(x,y,z)=>_v(x*c+z*n,y,-.44-x*n+z*c),grip=hb(.275*s,1.05,.105),wr=hb(.285*s,1.098,.187);
  ik(k+'UpperArm',k+'Forearm',k+'Hand',wr,_v(.75*s,-.75,.35));
  const d0=off(k+'Finger2',k+'Hand').normalize(),p0=_v(-s,-.35,0),d1=grip.clone().sub(wr).add(_v(-.012*s,.032,-.02)).normalize(),p1=_v(0,-1,.25);const M=basis(d1,p1).multiply(basis(d0,p0).transpose());R[k+'Hand']=_q().setFromRotationMatrix(M);
  const ax=_v().crossVectors(d1,p1).normalize();for(let f=1;f<5;f++){let q=k+'Hand';[.55,1.55,2.35].forEach((an,j)=>{const nm=k+'Finger'+f+(j||'');if(B[nm]){put(nm,q,_q().setFromAxisAngle(ax,an+(f-1)*.05).multiply(R[k+'Hand']));q=nm}})}
  let q=k+'Hand';[.25,.6,.9].forEach((an,j)=>{const nm=k+'Finger0'+(j||'');if(B[nm]){put(nm,q,_q().setFromAxisAngle(ax,an).multiply(R[k+'Hand']));q=nm}})}
 for(const n of MAN.order){if(!P[n]){const q=PAR[n]||'Pelvis';if(P[q])put(n,q);else{P[n]=bp(n).clone();R[n]=_q()}}B[n].position.copy(P[n]);B[n].quaternion.copy(R[n])}}

/* saç kartları yakında tam, uzakta seyrek: çizilen üçgen 6.800 → 1.400 */
/* saç yayı: kafanın ivmesi ve rüzgâr uçları iter, yay geri çeker */
const SACF={u:{value:new THREE.Vector3()},p:null,v:new THREE.Vector3(),o:new THREE.Vector3(),w:new THREE.Vector3(),t:0,tik(dt){const b=MAN.b?.Head;if(!b||dt<=0||dt>.2)return;const q=b.getWorldPosition(new THREE.Vector3());if(!SACF.p||q.distanceTo(SACF.p)>3){SACF.p=q;SACF.v.set(0,0,0);SACF.w.set(0,0,0);SACF.o.set(0,0,0);return}SACF.t+=dt;const v=q.clone().sub(SACF.p).divideScalar(dt),a=v.clone().sub(SACF.v).divideScalar(dt).clampLength(0,40),ic=VHC.ak&&!VHC.ak.iki&&!VHC.ak.tekne,h=v.length();SACF.p=q;SACF.v.copy(v);
 // hava akımı: hızın tersine, titreşimli; hafif deniz esintisi
 const e=ic?0:1,g=.6+.4*Math.sin(SACF.t*9.1)+.3*Math.sin(SACF.t*23.7),F=v.clone().multiplyScalar(-.07*Math.min(h,14)*e*g/Math.max(1,h*.25)).add(new THREE.Vector3(Math.sin(SACF.t*1.7)*.5+Math.sin(SACF.t*4.3)*.35,.2*Math.sin(SACF.t*3.1),Math.cos(SACF.t*1.3)*.4).multiplyScalar(e)).addScaledVector(a,-.10);
 const n=Math.ceil(dt/.009),d=dt/n;for(let i=0;i<n;i++){SACF.w.addScaledVector(F,d).addScaledVector(SACF.o,-260*d).multiplyScalar(Math.exp(-11*d));SACF.o.addScaledVector(SACF.w,d)}SACF.o.clampLength(0,.0065);
 const Q=b.getWorldQuaternion(new THREE.Quaternion());SACF.q0??=(()=>{const i=MAN.m.skeleton.bones.indexOf(b),m=MAN.m.skeleton.boneInverses[i].clone();return new THREE.Quaternion().setFromRotationMatrix(m.invert())})();SACF.u.value.copy(SACF.o).applyQuaternion(Q.invert()).applyQuaternion(SACF.q0)}};
function sacLod(){if(!MAN.m)return;if(KF3.ok){KF3.tik();return}const g=MAN.m.geometry.groups[2],d=MAN.g.parent?Math.hypot(S.x-cam.position.x,S.y-cam.position.y,S.z-cam.position.z):9;MAN.sn??=g.count;const n=d<4.2?MAN.sn:d<9?MAN.sn/2:MAN.sn/5;g.count=(n/3|0)*3}
