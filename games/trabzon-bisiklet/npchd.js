'use strict';
/* ==== Yakındaki yayalar: 14 metreye giren modele 2 kat net doku ve yüzey kabartması yüklenir (araclar/yaya_hd.py; Rocketbox, MIT).
   Aynı anda en çok 6 model; uzaklaşınca bellek geri verilir. Ten, kumaş ve saç ayrı ışıklanır. ==== */
const NHD={H:new Map(),t:0,duz:null,EN:TEL?(HFF.k?0:2):8,
 duzT(){if(!NHD.duz){NHD.duz=new THREE.DataTexture(new Uint8Array([128,128,255,255]),1,1);NHD.duz.needsUpdate=true}return NHD.duz},
 mat(m,ad){const es=m.onBeforeCompile;if(!m.normalMap&&!TEL)m.normalMap=NHD.duzT();m.onBeforeCompile=(h,r)=>{es&&es.call(m,h,r);Object.assign(h.uniforms,GVD.u);
  h.fragmentShader=GVD.bas+h.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat QA_=diffuseColor.a;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   /* saç şeridi: saydam kenardan sızan siyah geri alınır, ışık başın yuvarlağına göre */if(sc_>.5){normal=normalize(vNormal);diffuseColor.rgb/=clamp(QA_,.66,1.);diffuseColor.rgb=max(diffuseColor.rgb,vec3(.012,.009,.007));}
   {vec2 q=vMapUv*vec2(2.,1.)*900.;float g=smoothstep(.9,.25,max(fwidth(q.x),fwidth(q.y)));diffuseColor.rgb*=1.+ku_*g*.10*(sin(q.x*6.2832)*sin(q.y*6.2832));}`)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float sc_=step(.5,vMapUv.x)*step(vMapUv.y,.3334),ten_=(1.-sc_)*smoothstep(.10,.22,(diffuseColor.r-diffuseColor.b)/(diffuseColor.r+.02))*smoothstep(1.02,1.25,diffuseColor.r/(diffuseColor.g+.004))*smoothstep(.72,.50,(diffuseColor.r-diffuseColor.b)/(diffuseColor.r+.02))*mix(smoothstep(.16,.3,diffuseColor.r),1.,step(.5,vMapUv.x)),ku_=(1.-ten_)*(1.-sc_)*step(vMapUv.x,.5);
   roughnessFactor=mix(roughnessFactor,.56,ten_*step(.5,vMapUv.x));`)
  .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   {float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.),k_=pow(1.-nv,3.);
   #if NUM_DIR_LIGHTS>0
   float nl=dot(normal,directionalLights[0].direction);reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.40,.115,.06)*smoothstep(-.30,.05,nl)*(1.-smoothstep(.05,.45,nl))*.05*ten_;
   #endif
   vec3 is_=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;reflectedLight.directDiffuse+=is_*k_*.45*ku_;reflectedLight.directSpecular*=mix(.8,.45,ten_);reflectedLight.indirectSpecular*=mix(.8,.5,ten_);
   reflectedLight.directDiffuse+=uKar*diffuseColor.rgb*(.04+.34*clamp(dot(normal,vec3(.56,.62,.55)),0.,1.)+.6*pow(1.-nv,2.4));}`)};m.customProgramCacheKey=()=>ad;return m},
 kur(q,mt){const e=NHD.H.get(q);if(!e||!e.ok)return;for(const m of[ADM[q]?.material,NPC.H[q]?.o.material])if(m&&m.map!==e.a){m.userData.a0??=m.map;m.userData.n0??=m.normalMap;m.map=e.a;m.normalMap=e.n;m.normalScale.set(.9,.9)}},
 birak(q){const e=NHD.H.get(q);if(!e)return;NHD.H.delete(q);e.ip=1;for(const m of[ADM[q]?.material,NPC.H[q]?.o.material])if(m&&m.userData.a0&&m.map===e.a){m.map=m.userData.a0;m.normalMap=m.userData.n0}e.a?.dispose();e.n?.dispose()},
 yukle(q){const e={t:clock,ok:0};NHD.H.set(q,e);const L=new THREE.TextureLoader(),y=(f,c)=>new Promise((o,h)=>L.load(f,t=>{if(c)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;o(t)},undefined,h));
  Promise.all([y('insan/y'+q+'h.webp',1),y('insan/y'+q+'hn.webp')]).then(([a,n])=>{if(e.ip){a.dispose();n.dispose();return}/* yükleme takılması iki kareye bölünür */R.initTexture(a);requestAnimationFrame(()=>{if(e.ip){a.dispose();n.dispose();return}R.initTexture(n);e.a=a;e.n=n;e.ok=1;NHD.kur(q)})}).catch(()=>{e.hata=1})},
 tik(dt){if(!NHD.EN||(NHD.t-=dt)>0)return;NHD.t=.4;const M=new Map(),ek=(q,x,z)=>{if(!(q>=0&&q<14))return;const d=Math.hypot(x-cam.position.x,z-cam.position.z);if(d<(TEL?13:25)&&d<(M.get(q)??1e9))M.set(q,d)};for(const n of SLH.kisiler())ek(n.c?n.c.tip:n.R?.q??n.q??n.tip,n.x,n.z);
  const s=[...M].sort((a,b)=>a[1]-b[1]).slice(0,NHD.EN);for(const[q]of s){const e=NHD.H.get(q);if(e){e.t=clock;NHD.kur(q)}}for(const[q,d]of s)if(d<(TEL?10:20)&&!NHD.H.has(q)){if(NHD.H.size>=NHD.EN){let k=-1,m=clock-4;for(const[a,e]of NHD.H)if(e.t<m){m=e.t;k=a}if(k<0)break;NHD.birak(k)}NHD.yukle(q);break}}};
