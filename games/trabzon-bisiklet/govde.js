'use strict';
/* ==== Oyuncunun gövdesi: Blender'da kumaş simülasyonuyla kırıştırılmış eşofman (araclar/govde.py, govde2.py).
   Kumaş: örgü dokusu, hav parlaması, dirsek ve diz büküldükçe çıkan kırışık. Gece: yakın sokak lambası karakterin kenarını aydınlatır. ==== */
const GVD={u:{uKar:{value:new THREE.Color(0,0,0)},uBuk:{value:new THREE.Vector4},uYer:{value:new THREE.Vector4},uRz:{value:new THREE.Vector2},uRk:{value:new THREE.Vector3},uRv:{value:0}},bas:'uniform vec3 uKar;\n',
 /* rüzgâr: sırt, etek, kol ve paça kumaşı hızla dalgalanır (metre) */
 dal:`\nfloat dalga_(vec3 p){float ax=abs(p.x),sirt=smoothstep(.92,1.0,p.y)*smoothstep(1.42,1.22,p.y)*smoothstep(.30,.20,ax)*mix(.35,1.,smoothstep(-.02,.08,p.z)),paca=smoothstep(.09,.16,p.y)*smoothstep(.62,.35,p.y)*mix(.5,1.,smoothstep(-.03,.06,p.z)),kol=smoothstep(1.2,1.3,p.y)*smoothstep(.24,.32,ax)*smoothstep(.50,.42,ax)*.6;
  float t=uRz.x;return uRz.y*(sirt*(sin(p.y*34.-t*13.+sin(p.x*15.+t*3.)*1.6)+.5*sin(p.y*61.+p.x*24.-t*21.))+paca*(sin(p.y*30.+t*15.+p.x*9.)+.4*sin(p.y*55.+t*24.))+kol*sin(ax*48.-t*17.+p.z*20.));}\n`,
 mat(m){m.roughness=.80;m.envMapIntensity=.8;m.onBeforeCompile=h=>{Object.assign(h.uniforms,GVD.u);h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vB_;uniform vec2 uRz;'+GVD.dal).replace('#include <begin_vertex>','#include <begin_vertex>\nvB_=position;transformed+=objectNormal*dalga_(position);');
  h.fragmentShader=GVD.bas+'uniform vec4 uBuk,uYer;uniform vec2 uRz;uniform vec3 uRk;uniform float uRv;varying vec3 vB_;\n'+GVD.dal+h.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   {float k_=uRv*smoothstep(.45,.68,(diffuseColor.r-max(diffuseColor.g,diffuseColor.b))/(diffuseColor.r+.004))*smoothstep(.35,.45,vB_.y);diffuseColor.rgb=mix(diffuseColor.rgb,uRk*(diffuseColor.r/.205),k_);}`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float ten_=smoothstep(.22,.34,(diffuseColor.r-diffuseColor.b))*smoothstep(.10,.18,diffuseColor.g),ku_=1.-ten_;
   {vec3 p=vB_;float sg=step(0.,p.x),
    /* dirsek ve diz: bükülme arttıkça iç yanda kat kat kırışık */
    b=p.y>1.1?mix(uBuk.x,uBuk.y,sg):0.,s=abs(p.x)-uYer.x,ic=smoothstep(.045,-.045,p.z-uYer.y),h1=clamp(b*.8,0.,1.)*exp(-s*s*(s>0.?120.:70.))*(.5+.5*sin(s*165.+sin(p.y*70.+p.z*40.)*1.5+3.*p.z))*.0062*mix(.22,1.,ic),
    bd=p.y<.95?mix(uBuk.z,uBuk.w,sg):0.,t=p.y-uYer.z,ar=smoothstep(-.04,.05,p.z-uYer.w),h2=clamp(bd*.8,0.,1.)*exp(-t*t*60.)*(.5+.5*sin(t*120.+sin(p.x*60.)*1.4))*.0075*mix(.25,1.,ar),
    /* örgü: 1,7 mm sıra, uzakta kendiliğinden kaybolur */
    fw=length(fwidth(p)),g=smoothstep(.0011,.00035,fw),w_=(sin(p.y*3700.)+sin((p.x+p.z)*3700.))*.00006*g,H=(h1+h2+w_)*ku_+dalga_(p);
    vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),R1=cross(Y,normal),R2=cross(normal,X);float D=dot(X,R1);vec3 G=sign(D)*(dFdx(H)*R1+dFdy(H)*R2);normal=normalize(abs(D)*normal-G);
    diffuseColor.rgb*=1.-.22*clamp((h1+h2)*-130.+.35*step(.0001,h1+h2),0.,1.);}`)
  .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   {float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.),k_=pow(1.-nv,3.);vec3 is_=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;/* hav */reflectedLight.directDiffuse+=is_*k_*.55*ku_;reflectedLight.directDiffuse+=uKar*(diffuseColor.rgb*(.03+.58*pow(clamp(dot(normal,vec3(.56,.62,.55)),0.,1.),1.6))+(diffuseColor.rgb*.8+.03)*pow(1.-nv,2.4)*(.55+.45*normal.y)*1.1);reflectedLight.directSpecular*=mix(.75,1.,ten_);}`)};m.customProgramCacheKey=()=>'kumas3';return m},
 yukle(un){if(TEL)return;return fetch('insan/govde.json').then(r=>r.ok?r.json():Promise.reject(Error('govde '+r.status))).then(D=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(un(D.p,Int16Array)).map(v=>v/16000),3));g.setAttribute('normal',new THREE.BufferAttribute(un(D.n,Int8Array),3,true));g.setAttribute('uv',new THREE.BufferAttribute(un(D.u,Float32Array),2));g.setAttribute('skinIndex',new THREE.BufferAttribute(un(D.si,Uint8Array),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(un(D.sw,Uint8Array),4,true));g.setIndex(new THREE.BufferAttribute(un(D.i,Uint16Array),1));
   const m=GVD.m=new THREE.SkinnedMesh(g,MAN.m.material[0]);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;MAN.g.add(m);m.bind(MAN.m.skeleton,new THREE.Matrix4());MAN.m.geometry.groups[0].count=0;return EL3.yukle(un)}).catch(e=>console.warn(e))},
 aci(a,b){const p=MAN.b[a]?.quaternion,q=MAN.b[b]?.quaternion;return p&&q?2*Math.acos(Math.min(1,Math.abs(p.dot(q)))):0},
 tik(){if(!MAN.ok)return;const B=MAN.b,u=GVD.u;if(!GVD.y){GVD.y=1;const e=B.R_Forearm.bp,k=B.R_Calf.bp;u.uYer.value.set(Math.abs(e.x),e.z,k.y,k.z);GVD.sag=B.R_Forearm.bp.x>0}
  const s=GVD.sag,l=s?'L_':'R_',r=s?'R_':'L_';u.uBuk.value.set(GVD.aci(l+'UpperArm',l+'Forearm'),GVD.aci(r+'UpperArm',r+'Forearm'),GVD.aci(l+'Thigh',l+'Calf'),GVD.aci(r+'Thigh',r+'Calf'));
  {const t=clock,dt=Math.min(.1,Math.max(1e-3,t-(GVD.t0??t))),P=GVD.p0??=[S.x,S.z],h=Math.min(22,Math.hypot(S.x-P[0],S.z-P[1])/dt);GVD.t0=t;P[0]=S.x;P[1]=S.z;GVD.hz=(GVD.hz||0)+((VHC.ak&&VHC.ak.tip!=='moto'?0:h)-(GVD.hz||0))*Math.min(1,dt*3);const a=Math.min(.0062,.0005+GVD.hz*.00055);GVD.fz=((GVD.fz||0)+dt*(.35+Math.min(1.3,GVD.hz*.09)))%628;u.uRz.value.set(GVD.fz,a)}
  let e=0;const nt=SKY[skyI].nt;if(nt>.6)for(const[d]of KF3.lam||[])e+=1/(1+d*d*.012);e=nt>.6?.38+Math.min(1,e)*.42:0;const h=GVD.kr??=new THREE.Color(0,0,0),c=GVD.kh??=new THREE.Color;c.setRGB(1,.74,.46).multiplyScalar(e);h.lerp(c,.08);u.uKar.value.copy(h)}};
