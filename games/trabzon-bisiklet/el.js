'use strict';
/* ==== Ayrıntılı eller (el.py): tırnak, boğum kırışığı, kiriş, damar, avuç çizgisi. Yalnız bilgisayarda; telefonda eski eller kalır.
   TEN.ek: yüz ve elde ortak deri ışığı – deri altı saçılma, iki katlı parlama, parmak ucu ve kulakta arkadan sızan ışık. ==== */
const TEN={/* n: 0..1 deri maskesi; ince: ışığın içinden geçebildiği yer */
 ek:(m,ince,ton='vec3(1.)')=>`
   #if NUM_DIR_LIGHTS>0
   {vec3 V_=normalize(vViewPosition),L_=directionalLights[0].direction;float nl_=dot(normal,L_),nv_=clamp(dot(normal,V_),0.,1.),
     go_=clamp(dot(reflectedLight.directDiffuse,vec3(1.))/(dot(directionalLights[0].color*diffuseColor.rgb,vec3(1.))*max(nl_,.06)*.3183+1e-4),0.,1.);
    /* gölge sınırında kırmızıya dönen yumuşak geçiş */
    reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.42,.115,.055)*smoothstep(-.34,.04,nl_)*(1.-smoothstep(.04,.50,nl_))*.075*(${m});
    /* arkadan gelen ışık ince yerden kırmızı sızar */
    float ge_=pow(clamp(dot(V_,-normalize(L_+normal*.35)),0.,1.),3.);reflectedLight.directDiffuse+=directionalLights[0].color*vec3(.55,.085,.030)*ge_*(${ince})*.16*(${m});
    /* ikinci, geniş parlama: derinin yağ tabakası */
    vec3 H_=normalize(L_+V_);float nh_=clamp(dot(normal,H_),0.,1.),fr_=.028+.6*pow(1.-clamp(dot(V_,H_),0.,1.),5.);reflectedLight.directSpecular+=directionalLights[0].color*pow(nh_,16.)*fr_*clamp(nl_,0.,1.)*go_*.16*(${m});}
   #endif
   {float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);/* gölgede deri soğumaz: çevre ışığı bir miktar kırmızı saçılır */reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(1.10,.985,.95),${m});reflectedLight.directDiffuse+=uKar*diffuseColor.rgb*(.10+.42*clamp(dot(normal,vec3(.56,.62,.55)),0.,1.)+.8*pow(1.-nv,2.4))*(${m});}`};
const EL3={ok:0,m:[],mat:null,
 yukle(un){if(TEL)return;const tx=(f,c)=>{const t=new THREE.TextureLoader().load('insan/'+f+'?v=22');if(c)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
  return fetch('insan/el.json?v=22').then(r=>r.ok?r.json():Promise.reject(Error('el '+r.status))).then(D=>{const p=new Float32Array(un(D.p,Int16Array)).map(v=>v/3e4),n=un(D.n,Int8Array),u=un(D.u,Uint16Array),si=un(D.si,Uint8Array),sw=un(D.sw,Uint8Array),ix=un(D.i,Uint16Array),B=MAN.m.skeleton.bones,es=B.map(b=>B.findIndex(q=>q.name===b.name.replace(/^([RL])_/,(_,a)=>(a==='R'?'L':'R')+'_')));
   const m=EL3.mat=SM_({map:tx('el.webp',1),normalMap:tx('el_n.webp'),roughness:.60,envMapIntensity:.55});m.normalScale.set(.9,.9);
   m.onBeforeCompile=h=>{Object.assign(h.uniforms,GVD.u);h.uniforms.uTon=EL3.ton;h.fragmentShader=GVD.bas+'uniform vec3 uTon;\n'+h.fragmentShader.replace('#include <roughnessmap_fragment>',`float tr_=clamp((1.-diffuseColor.a)*1.65,0.,1.);diffuseColor.a=1.;float roughnessFactor=mix(roughness,.27,tr_);diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.10,1.13,1.11))*.80*uTon;`).replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+TEN.ek('(1.-tr_*.7)','.55')+`
    reflectedLight.directSpecular*=mix(.55,1.3,tr_);reflectedLight.indirectSpecular*=mix(.55,1.1,tr_);{vec3 q_=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;float l_=dot(q_,vec3(.3,.59,.11)),k_=1./(1.+max(0.,l_-.30)*1.5);reflectedLight.directDiffuse*=k_;reflectedLight.indirectDiffuse*=k_;}`)};m.customProgramCacheKey=()=>'el1';
   for(const s of[1,-1]){const g=new THREE.BufferGeometry(),P=p.slice(),N=n.slice(),S_=si.slice(),I=ix.slice();if(s<0){for(let i=0;i<P.length;i+=3){P[i]=-P[i];N[i]=-N[i]}for(let i=0;i<S_.length;i++)S_[i]=es[S_[i]];for(let i=0;i<I.length;i+=3){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}}g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3,true));g.setAttribute('uv',new THREE.BufferAttribute(u,2,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(S_,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true));g.setIndex(new THREE.BufferAttribute(I,1));const o=new THREE.SkinnedMesh(g,m);o.frustumCulled=false;o.castShadow=o.receiveShadow=true;MAN.g.add(o);o.bind(MAN.m.skeleton,new THREE.Matrix4());EL3.m.push(o)}
   // eski elleri gövdeden çıkar
   const I=GVD.m.geometry.index.array,at=new Set([...un(D.gR,Uint16Array),...un(D.gL,Uint16Array)]),y=new Uint16Array(I.length-at.size*3);let k=0;for(let i=0;i<I.length/3;i++)if(!at.has(i)){y[k++]=I[i*3];y[k++]=I[i*3+1];y[k++]=I[i*3+2]}GVD.m.geometry.setIndex(new THREE.BufferAttribute(y,1));EL3.ok=1;EL3.gor()}).catch(e=>console.warn(e))},
 ton:{value:new THREE.Vector3(1.46,1.60,1.66)},
 /* yeni el eşofman ve ceketlerde; kolu açık giysilerde kol ile el tek parça kalır */
 uzun:k=>k&&k.q===undefined,
 kes(m){const g=m.geometry,B=MAN.m.skeleton.bones,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,el=i=>{let w=0;for(let k=0;k<4;k++)if(/_(Hand|Finger)/.test(B[si.getComponent(i,k)].name))w+=sw.getComponent(i,k);return w>.55},I=g.index.array,y=[];for(let i=0;i<I.length;i+=3)if(!(el(I[i])&&el(I[i+1])&&el(I[i+2])))y.push(I[i],I[i+1],I[i+2]);g.setIndex(y)},
 gor(){if(!EL3.ok)return;const k=KYF.L.find(k=>k.id===KYF.id),v=!KYF.m||EL3.uzun(k);for(const o of EL3.m)o.visible=v;if(KYF.m&&v&&!KYF.m.kes){KYF.m.kes=1;EL3.kes(KYF.m)}}};
