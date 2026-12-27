'use strict';
/* ==== Pencere ardında oda: ek geometri ve sahne olmadan, camın içine ışın gönderilerek çizilir.
   Zemin katta dükkân (MYD.ic duvarları), üst katlarda perdeli daire. Yerel y=0 binanın tabanıdır. ==== */
const ODA={t:null,GL:`uniform sampler2D odT;uniform float odG;varying vec3 vL_,vE_,vN_;varying vec3 vP_;
float oh_(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 odaci_(float tk){vec3 n=normalize(vN_);if(abs(n.y)>.45)return vec3(0.);n=normalize(vec3(n.x,0.,n.z));vec3 T=vec3(n.z,0.,-n.x),w=normalize(vE_);vec3 d=vec3(dot(w,T),w.y,max(.03,-dot(w,n)));
 float zk=step(.5,vP_.y),H=mix(3.,max(3.3,vP_.z+.5),zk),kt=floor(vP_.x*.6),y=clamp(vL_.y-vP_.x+(zk>.5?.35:vP_.z>1.75?.08:.85),.02,H-.02),W=mix(3.4,5.2,zk),D=mix(3.6,5.5,zk),u=dot(vL_,T),cx=floor(u/W),x=u-cx*W,yn=dot(vL_,n);vec2 id=vec2(cx+floor(yn*.5)*17.,kt+floor(dot(n,vec3(3.,0.,7.))*2.)*13.);float r=oh_(id),r2=oh_(id+7.3);
 vec2 p=vec2(x,y);float tz=D/d.z,tx=(d.x>0.?W-x:x)/max(abs(d.x),1e-4),ty=(d.y>0.?H-y:y)/max(abs(d.y),1e-4),t=min(tz,min(tx,ty));vec3 q=vec3(p,0.)+d*t,c;
 if(zk>.5){float ci=floor(r*7.99);vec2 h0=vec2(mod(ci,4.),1.-floor(ci/4.+.01))*vec2(.25,.5),k=vec2(.25,.5);float tm=1.5/d.z;vec2 m=p+d.xy*tm;float ce=fract(m.x/1.7+r);
  if(tm<t&&m.y<.95&&ce>.2&&ce<.8&&m.x>.3&&m.x<W-.3)c=m.y>.87?vec3(.60,.54,.45):mix(vec3(.13,.10,.08),vec3(.30,.23,.17),r2)*(.6+.4*m.y);
  else if(t==tz)c=textureGrad(odT,h0+k*clamp(vec2(q.x/W,q.y/H),.006,.994),vec2(0.),vec2(0.)).rgb;else if(t==tx)c=textureGrad(odT,h0+k*clamp(vec2(q.z/D*.8+.1,q.y/H),.006,.994),vec2(0.),vec2(0.)).rgb*.6;
  else if(d.y<0.){vec2 f=floor(q.xz/.6);c=mix(vec3(.30,.27,.23),vec3(.37,.34,.30),mod(f.x+f.y,2.));}else{vec2 f=abs(fract(q.xz/vec2(1.8,1.6))-.5);c=f.x<.30&&f.y<.10?vec3(3.,2.8,2.4):vec3(.55,.53,.50);}
  return c*(1.-.35*clamp(t/9.,0.,1.))*mix(vec3(.62),vec3(1.2,1.05,.84),odG);}
 // daire: duvar rengi, tavan lambası, dolap ve koltuk gölgesi, önde perde
 vec3 dv=mix(vec3(.52,.47,.38),mix(vec3(.40,.48,.50),vec3(.56,.44,.38),step(.66,r)),step(.33,r));
 if(t==tz){c=dv;vec2 g=q.xy;if(g.y<.95&&abs(g.x-W*(.3+.4*r2))<.9)c*=.35;if(abs(g.x-W*(.75-.5*r))<.32&&abs(g.y-1.65)<.24)c=mix(c*.4,vec3(.3,.34,.3),r2);}else if(t==tx){c=dv*.72;if(q.y<2.0&&q.z>1.7)c*=.42;}else c=d.y<0.?vec3(.26,.18,.11):vec3(.62,.60,.56)+vec3(1.6,1.35,.95)*smoothstep(.34,.18,length(q.xz-vec2(W*.5,D*.45)));
 float yak=step(.52,oh_(id+3.1))*odG;c*=mix(.30*(1.-odG*.93),1.05,yak)*mix(vec3(1.),vec3(1.15,.95,.70),yak);
 float tp=.16/d.z,px=x+d.x*tp,ac=.10+.32*r2,pk=min(px,W-px)/W,pr=.5+.5*sin(px*46.+sin(px*9.)*2.);float tul=step(.35,r);vec3 pc=mix(vec3(.62,.60,.56),mix(vec3(.45,.30,.22),vec3(.34,.40,.44),r2),step(.6,r))*(.62+.38*pr);
 vec3 is=mix(vec3(.55*(1.-odG*.92)),vec3(.95,.74,.48),yak);if(pk<ac)c=pc*is;else if(tul>.5)c=mix(c,vec3(.78,.77,.74)*(.72+.28*pr)*is,.46);
 return c;}`,
 yama(m){if(!ODA.t){ODA.t=MYD.ic();ODA.t.anisotropy=4;ODA.t.generateMipmaps=false;ODA.t.minFilter=THREE.LinearFilter}const es=m.onBeforeCompile,ka=m.customProgramCacheKey?.call(m);m.onBeforeCompile=(h,r)=>{es?.call(m,h,r);h.uniforms.odT={value:ODA.t};h.uniforms.odG=G_.gece;
  h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aP;varying vec3 vL_,vE_,vN_;varying vec3 vP_;').replace('#include <begin_vertex>','#include <begin_vertex>\nvL_=position;vP_=aP;vN_=normal;vE_=position-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;');
  h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\n'+ODA.GL).replace('#include <emissivemap_fragment>','{vec3 od_=odaci_(0.);float vr=step(.0001,dot(od_,vec3(1.)));totalEmissiveRadiance=mix(totalEmissiveRadiance,od_*.86,vr);diffuseColor.rgb*=mix(1.,.10,vr);}')};m.customProgramCacheKey=()=>'oda1'+(ka?String(ka).length+String(ka).slice(-24):'');m.metalness=Math.min(m.metalness,.12);m.roughness=.05;return m},
 /* her cam yüzüne: alt kotu, dükkân mı (yerden 1,7 m'den alçakta başlayan büyük cam), boyu */
 hazir(o){const g=o.geometry;if(g.attributes.aP)return o;const p=g.attributes.position,n=p.count,I=g.index,A=new Float32Array(n*3),u=new Int32Array(n).map((_,i)=>i),f=i=>{while(u[i]!==i)i=u[i]=u[u[i]];return i},m=I?I.count:n;for(let i=0;i<m;i+=3){const a=f(I?I.getX(i):i),b=f(I?I.getX(i+1):i+1),c=f(I?I.getX(i+2):i+2);u[b]=a;u[f(c)]=a}
  if(!I)for(let i=0;i+5<n;i+=6)u[f(i+3)]=f(i);const B=new Map();for(let i=0;i<n;i++){const k=f(i),y=p.getY(i);let e=B.get(k);if(!e)B.set(k,e=[y,y,0,0,0]);if(y<e[0])e[0]=y;if(y>e[1])e[1]=y;e[2]+=p.getX(i);e[3]+=p.getZ(i);e[4]++}
  o.updateMatrixWorld(true);const v=new THREE.Vector3;for(const e of B.values()){v.set(e[2]/e[4],e[0],e[3]/e[4]).applyMatrix4(o.matrixWorld);const h=e[1]-e[0];e[5]=v.y-hAt(v.x,v.z)<1.7&&h>1.7?1:0}for(let i=0;i<n;i++){const e=B.get(f(i));A[i*3]=e[0];A[i*3+1]=e[5];A[i*3+2]=e[1]-e[0]}g.setAttribute('aP',new THREE.BufferAttribute(A,3));return o}};
