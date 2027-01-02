'use strict';
/* ==== Trafikteki sürücüler (v74): yakındaki dolmuş ve arabaların şoförü gerçek insan modelidir ====
   Yayalarla aynı Rocketbox gövdeleri (MIT). Oturuş ve direksiyonu kavrayış oyuncunun kullandığı çözücüyle (VHC.otoPoz + KPT) bir kez hesaplanır,
   iki duruş (yola bakan, yana bakan) ağa yazılır; ekran kartı ikisi arasında geçer. Çalışırken iskelet çözülmez.
   Uzaktaki araçta eski sade şekil kalır; yakında iS.w'ye eklenen iki tur o şekli gizler. */
const SFR={H:{},UZ:TEL?17:30,KAP:TEL?4:9,sira:0,bek:0,DOL:[10,12,4,11,13],OTO:[5,11,0,10,9,7,3],TUR:12.566370614,
 /* araç türünün koltuk yeri: arabaGeo'daki ölçülerle aynı */
 yer:ad=>SFR['y_'+ad]??=(()=>{if(ad==='kamyonet')return[-.48,1.26,-1.78];const S=ARC[ad],fl=(S.sil||.24)+(ad==='minibus'?.24:.03);return[-S.W*.42,fl+.25,S.kapi[1]-.02]})(),
 hazir:q=>NPC.ok&&ADM[q]&&NPC.I?.[q]&&ANI.k?.otur,
 kur(q){const A=ADM[q],R=NPC.I[q],G=A.geometry.attributes,n=G.position.count,eR=ANI.R,eC=KPT.C,eP=ANI.P,H={P:new Float32Array(R.n.length*12),w:0,R};ANI.R=R;KPT.C={};
  const poz=(bk,gz)=>{const o=ANI.yeni(),v={bk_:bk,T:{dir:.6},p:{dir:0,gaz:gz,fren:0,vg:0,u:0,ax:0,ay:0},M:{ic:{sx:.42,hy:0,hz:0,fl:-.25,R:.185,eg:.42,dm:_v(-.42,.290,-.405),dn:new THREE.Group()}}};VHC.otoPoz(o,v,-1,bk?2.2:.4,.016,(a,ad,f)=>NPC.orn(R,a,ad,f));ANI.zincir(o);NPC.yaz(H,0,o);
   const D=H.P,p=new Float32Array(n*3),m=new Float32Array(n*3),I=G.aI,W=G.aG,P=G.position,N=G.normal;for(let i=0;i<n;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=N.getX(i),b=N.getY(i),c=N.getZ(i);let X=0,Y=0,Z=0,U=0,V=0,T=0,S_=0;for(let k=0;k<4;k++){const w=W.getComponent(i,k);if(w<.003)continue;const j=I.getComponent(i,k)*12;S_+=w;X+=w*(D[j]*x+D[j+1]*y+D[j+2]*z+D[j+3]);Y+=w*(D[j+4]*x+D[j+5]*y+D[j+6]*z+D[j+7]);Z+=w*(D[j+8]*x+D[j+9]*y+D[j+10]*z+D[j+11]);U+=w*(D[j]*a+D[j+1]*b+D[j+2]*c);V+=w*(D[j+4]*a+D[j+5]*b+D[j+6]*c);T+=w*(D[j+8]*a+D[j+9]*b+D[j+10]*c)}
    /* model +z'ye, araç -z'ye bakar; koltuk noktası sıfır */S_=S_||1;p[i*3]=-X/S_+.42;p[i*3+1]=Y/S_;p[i*3+2]=-Z/S_;const l=Math.hypot(U,V,T)||1;m[i*3]=-U/l;m[i*3+1]=V/l;m[i*3+2]=-T/l}return{p,m}};
  const a=poz(0,.25),b=poz(.62,.1);ANI.R=eR;KPT.C=eC;ANI.P=eP;
  const g=new THREE.BufferGeometry(),at=(k,d,s)=>g.setAttribute(k,new THREE.BufferAttribute(d,s));at('position',a.p,3);at('normal',a.m,3);at('po2',b.p,3);at('no2',b.m,3);g.setAttribute('uv',G.uv);g.setIndex(A.geometry.index);const iB=new THREE.InstancedBufferAttribute(new Float32Array(SFR.KAP),1);iB.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iB',iB);
  const m=SM_({map:A.material.map,roughness:.84,alphaTest:.42,side:THREE.DoubleSide});m.onBeforeCompile=h=>{h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 po2,no2;attribute float iB;').replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(mix(normal,no2,iB));').replace('#include <begin_vertex>','vec3 transformed=mix(position,po2,iB);');/* araç içi: tavanın altına düşen dağınık ışık */h.fragmentShader=h.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.10*gece_;').replace('#include <common>','#include <common>\nuniform float geceS;\n#define gece_ (1.-geceS*.95)');h.uniforms.geceS=G_.gece};m.customProgramCacheKey=()=>'sfr1';
  const o=new THREE.InstancedMesh(g,m,SFR.KAP);o.frustumCulled=false;o.receiveShadow=true;o.castShadow=false;o.count=0;o.k=0;o.iB=iB;scene.add(o);return SFR.H[q]=o},
 bas(){for(const q in SFR.H)SFR.H[q].k=0;SFR.yeni=0},
 _m:new THREE.Matrix4(),
 /* aracın matrisi M; gerçek şoför konduysa 1 döner */
 koy(c,ad,d2,M){if(d2>SFR.UZ*SFR.UZ)return 0;const L_=ad==='minibus'||ad==='kamyonet'?SFR.DOL:SFR.OTO;let q=L_[(c.j*5+(c.j>>2))%L_.length],o=SFR.H[q];
  if(!o){/* karede en çok bir gövde hazırlanır */if(SFR.yeni||!SFR.hazir(q))return 0;SFR.yeni=1;try{o=SFR.kur(q)}catch(e){console.warn('şoför',e);SFR.UZ=0;return 0}}
  if(o.k>=SFR.KAP)return 0;const y=SFR.yer(ad),t=clock*.21+c.j*1.7,b=Math.sin(t)*Math.sin(t*1.7+c.j);o.iB.setX(o.k,sm(.45,.75,b)*(c.cv>6?.45:1)+.03*Math.sin(clock*1.3+c.j));o.setMatrixAt(o.k++,SFR._m.makeTranslation(y[0],y[1],y[2]).premultiply(M));return 1},
 bit(){for(const q in SFR.H){const o=SFR.H[q];o.count=o.k;o.visible=o.k>0;if(o.k){o.instanceMatrix.needsUpdate=true;o.iB.needsUpdate=true}}}};
