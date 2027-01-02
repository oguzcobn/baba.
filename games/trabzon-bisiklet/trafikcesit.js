'use strict';
/* ==== Trafik çeşitliliği: gerçekçi kasalı kamyonet (oyuk kabin, saydam yansımalı cam, iç mekân, gerçek 3B şoför,
   dönen çift arka teker, gece yanan far/stop, 61 plaka), kurye motoru, sarı sedanlara taksi levhası, suv'a tavan kutusu,
   ticariye merdiven. Marka ve yazılı reklam yoktur. ==== */
const TRC={M:null,m:new THREE.Matrix4(),e:new THREE.Euler(0,0,0,'YXZ'),q:new THREE.Quaternion(),v:new THREE.Vector3(),b:new THREE.Vector3(1,1,1),c0:new THREE.Color(),
 kur(scene){
  const g0=new THREE.Group(),mt=SM_({vertexColors:true,roughness:.46,metalness:.08}),K='#17181a',C='#23303a',n=cars.count,kn=Math.ceil(n/12)+2;
  const ag=(f,N,golge=1,boya=0)=>{const b=new Build(0,0,0);f(b);const o=b.done(g0),m=new THREE.InstancedMesh(o.geometry,mt,N);m.frustumCulled=false;m.castShadow=!!golge;m.receiveShadow=true;m.count=0;if(boya)m.setColorAt(0,new THREE.Color('#fff'));scene.add(m);return m};
  const cap=(r,l)=>new THREE.CapsuleGeometry(r,l,4,10);
  const tek=(b,r,w,x,z)=>b.add(new THREE.CylinderGeometry(r,r,w,26).rotateZ(Math.PI/2),K,x,r,z).add(new THREE.CylinderGeometry(r*.55,r*.55,w+.02,20).rotateZ(Math.PI/2),'#8d9296',x,r,z);
  const kol=(b,A,B,r,c)=>{const p=V3(...A),d=V3(...B).sub(p),l=d.length(),g=cap(r,l);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),d.clone().normalize()));p.addScaledVector(d,.5);b.add(g,c,p.x,p.y,p.z)};

  /* ---- Kamyonet temiz geometri derleyicisi (üçgen renk gürültüsü yok, pürüzsüz yüzey) ---- */
  const _mT=new THREE.Matrix4(),_eT=new THREE.Euler(0,0,0,'YXZ'),_qT=new THREE.Quaternion(),_vT=new THREE.Vector3(),_sT=new THREE.Vector3(1,1,1);
  const mkB=(withCol=1,withAx=0,withUv=0)=>{
   const P=[],N=[],Cl=[],Ax=[],Uv=[];
   const push=(geo,col,x=0,y=0,z=0,rx=0,ry=0,rz=0,ax=null)=>{
    const g=geo.index?geo.toNonIndexed():geo.clone();
    if(rx||ry||rz||x||y||z){_mT.compose(_vT.set(x,y,z),_qT.setFromEuler(_eT.set(rx,ry,rz)),_sT);g.applyMatrix4(_mT)}
    if(!g.attributes.normal)g.computeVertexNormals();
    const p=g.attributes.position.array,no=g.attributes.normal.array,u=g.attributes.uv?.array,cnt=p.length/3;
    for(let i=0;i<p.length;i++){P.push(p[i]);N.push(no[i])}
    if(withCol){const q=rgb(col||'#fff');for(let i=0;i<cnt;i++)Cl.push(q[0],q[1],q[2])}
    if(withAx){const ay=ax?ax[0]:0,az=ax?ax[1]:0;for(let i=0;i<cnt;i++)Ax.push(ay,az)}
    if(withUv){if(u)for(let i=0;i<u.length;i++)Uv.push(u[i]);else for(let i=0;i<cnt;i++)Uv.push(0,0)}
    g.dispose();
   };
   const box=(w,h,d,col,x=0,y=0,z=0,rx=0,ry=0,rz=0,ax=null)=>push(new THREE.BoxGeometry(w,h,d),col,x,y,z,rx,ry,rz,ax);
   const cyl=(rt,rb,h,sg,col,x=0,y=0,z=0,rx=0,ry=0,rz=0,ax=null)=>push(new THREE.CylinderGeometry(rt,rb,h,sg),col,x,y,z,rx,ry,rz,ax);
   const rod=(A,B,r,col,sg=8)=>{
    const a=V3(...A),b=V3(...B),d=b.clone().sub(a),l=d.length();if(l<1e-4)return;
    const g=new THREE.CylinderGeometry(r,r,l,sg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),d.normalize()));
    a.addScaledVector(b.sub(a),.5);
    push(g,col,a.x,a.y,a.z);
   };
   const yama=(nu,nv,fn,flip=0,col='#fff')=>{
    const vp=[],vi=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const q=fn(i/nu,j/nv);vp.push(q[0],q[1],q[2])}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,c=a+nu+1;flip?vi.push(a,c,a+1,a+1,c,c+1):vi.push(a,a+1,c,a+1,c+1,c)}
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vp,3));
    g.setIndex(vi);g.computeVertexNormals();
    push(g,col);
   };
   const done=()=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
    if(withCol)g.setAttribute('color',new THREE.Float32BufferAttribute(Cl,3));
    if(withAx)g.setAttribute('aAx',new THREE.Float32BufferAttribute(Ax,2));
    if(withUv)g.setAttribute('uv',new THREE.Float32BufferAttribute(Uv,2));
    return g;
   };
   return{push,box,cyl,rod,yama,done};
  };

  /* ---- Kamyonet ortak kabin profil fonksiyonları (ileri -z, arka +z, sürücü sol -x) ---- */
  const cabW=y=>y<=1.38?(.98-(y<.68?(.68-y)*.12:0)):lerp(.98,.89,clamp((y-1.38)/.82,0,1));
  const cabZf=y=>y<=1.38?lerp(-2.82,-2.76,clamp((y-.58)/.80,0,1)):lerp(-2.76,-2.49,clamp((y-1.38)/.78,0,1));
  const cabCorner=t=>.20*Math.pow(Math.max(0,(Math.abs(t)-.72)/.28),2.2);
  const cabFrontPt=(t,y)=>{const w=cabW(y);return[t*w,y,cabZf(y)+cabCorner(t)]};
  const sideBotY=z=>{
   const dz=z+1.94;let y=.56;
   if(Math.abs(dz)<.465)y=Math.max(y,.39+Math.sqrt(Math.max(0,.465*.465-dz*dz)));
   if(z>-1.44&&z<-1.14)y=Math.max(y,.74);
   return y;
  };
  const sideBeltY=z=>z<-2.44?1.40:z<-2.04?lerp(1.40,1.34,sm(-2.44,-2.34,z)):lerp(1.34,1.40,sm(-2.04,-1.86,z));

  /* ---- 1. OYUK BOYALI KABİN + TAVAN RÜZGARLIĞI (clearcoat otomotiv boyası, renk örnekten gelir) ---- */
  const kabinG=(()=>{
   const B=mkB(0);
   // alt ön burun (yuvarlak köşeli tek parça)
   B.yama(22,6,(u,v)=>{const t=lerp(-1,1,u),y=lerp(.56,1.40,v),p=cabFrontPt(t,y);p[2]-=.014*Math.cos(t*1.5708)*Math.sin(v*Math.PI);return p},1);
   // sol ve sağ alt kapı / yan paneller (teker yuvası kesikli + basamak oyuntulu + alçalan bel çizgisi)
   for(const s of[-1,1]){
    B.yama(24,5,(u,v)=>{
     const zA=cabZf(1.38)+.20,z=lerp(zA,-1.08,u),y0=sideBotY(z),y1=sideBeltY(z),y=lerp(y0,y1,v);
     const zClamp=Math.max(z,cabZf(y)+.20);
     return[s*cabW(y),y,zClamp];
    },s>0?1:0);
    // A-sütunu (ön cam yan direği, yuvarlak köşe sarımlı)
    B.yama(6,8,(u,v)=>{
     const y=lerp(1.38,2.16,v);
     if(u<=.70){const t=s*lerp(.89,1,u/.70);return cabFrontPt(t,y)}
     const k=(u-.70)/.30;return[s*cabW(y),y,cabZf(y)+.20+k*.075];
    },s>0?1:0);
    // B-sütunu / arka kabin köşesi (z = -1.32 .. -1.08)
    B.yama(5,6,(u,v)=>{
     const y=lerp(1.38,2.18,v),z=lerp(-1.32,-1.08,u),w=cabW(y);
     const pull=u>.65?.05*Math.pow((u-.65)/.35,2):0;
     return[s*(w-pull),y,z];
    },s>0?1:0);
    // üst tavan yan rayı (kapı camı üstü)
    B.yama(14,4,(u,v)=>{
     const a=v*1.5708,z0=lerp(-2.46,-1.08,u),xE=cabW(2.14);
     const x=s*(xE-.09+.09*Math.cos(a)),y=2.14+.10*Math.sin(a);
     return[x,y,z0];
    },s>0?1:0);
   }
   // ön cam üstü alın şeridi (yuvarlak tavan geçişi)
   B.yama(20,5,(u,v)=>{
    const t=lerp(-1,1,u),a=v*1.5708,y=2.12+.12*Math.sin(a),w=cabW(Math.min(y,2.20))-.08*v*v;
    const zBase=lerp(-2.50,-2.32,1-Math.cos(a));
    return[t*w,y,zBase+cabCorner(t)*(1-.35*v)];
   },1);
   // kubbeli kabin tavanı
   B.yama(14,8,(u,v)=>{
    const t=lerp(-1,1,u),z=lerp(-2.33,-1.08,v),x=t*.81;
    const y=2.24+.035*Math.cos(t*1.5708)*Math.sin(lerp(.25,1,v)*1.5708);
    return[x,y,z];
   },1);
   // arka kabin dış duvarı (kasaya bakan tam kapalı sac)
   B.yama(12,8,(u,v)=>{
    const t=lerp(-1,1,u),y=lerp(.56,2.24,v),w=cabW(Math.min(y,2.20))-.05;
    return[t*w,y,-1.08];
   },0);
   // aerodinamik tavan rüzgarlığı (kabin üstünden kasa yüksekliğine akıcı kavis)
   const rfY=v=>2.26+.60*Math.pow(v,.76),rfZ=v=>lerp(-2.20,-1.04,v),rfW=v=>lerp(.74,.99,Math.pow(v,.85));
   B.yama(14,8,(u,v)=>{const t=lerp(-1,1,u),w=rfW(v),y=rfY(v)+.03*Math.cos(t*1.5708)*(1-v*.4);return[t*w,y,rfZ(v)+.07*t*t*(1-v*.7)]},1);
   for(const s of[-1,1])B.yama(8,3,(u,v)=>{const z=rfZ(u),yTop=rfY(u),y=lerp(2.24,yTop,v),w=lerp(.80,rfW(u),v);return[s*w,y,z]},s>0?1:0);
   B.yama(10,3,(u,v)=>{const t=lerp(-1,1,u),y=lerp(2.24,2.86,v);return[t*lerp(.80,.99,v),y,-1.04]},0);
   return B.done();
  })();
  const kabinMat=TEL?SM_({color:'#fff',roughness:.36,metalness:.14,side:THREE.DoubleSide}):new THREE.MeshPhysicalMaterial({color:'#fff',roughness:.30,metalness:.18,clearcoat:.85,clearcoatRoughness:.06,envMapIntensity:1.1,side:THREE.DoubleSide});
  kabinMat.onBeforeCompile=h=>{
   h.fragmentShader=h.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(!gl_FrontFacing){diffuseColor.rgb=vec3(.09,.10,.11);}');
  };
  kabinMat.customProgramCacheKey=()=>'kmyKab1';
  const kabinM=new THREE.InstancedMesh(kabinG,kabinMat,kn);
  kabinM.frustumCulled=false;kabinM.castShadow=true;kabinM.receiveShadow=true;kabinM.count=0;kabinM.setColorAt(0,new THREE.Color('#fff'));scene.add(kabinM);

  /* ---- 2. SAYDAM YANSIMALI OTO CAMI (ön cam, yan kapı camları, şeffaf far camları) ---- */
  const camG=(()=>{
   const B=mkB(0);
   // ön cam (hafif bombeli lamine cam, A-sütunu fitiline tam oturur)
   B.yama(12,4,(u,v)=>{
    const t=lerp(-.905,.905,u),y=lerp(1.39,2.135,v),p=cabFrontPt(t,y);
    p[2]+=.016-.018*Math.cos(t*1.5708);
    return p;
   },1);
   // sol ve sağ kapı camları (önde A-sütunu eğimini ve bel çizgisi basamağını takip eder)
   for(const s of[-1,1]){
    B.yama(10,4,(u,v)=>{
     const zF=lerp(cabZf(1.38)+.25,cabZf(2.12)+.25,v),z=lerp(zF,-1.30,u);
     const y0=sideBeltY(z)-.01,y=lerp(y0,2.12,v);
     return[s*(cabW(y)-.014),y,z];
    },s>0?1:0);
    // şeffaf polikarbonat far lens camları (reflektör ve ampullerin 7mm önünde)
    B.yama(4,2,(u,v)=>{
     const x=s*lerp(.56,.94,u),y=lerp(.72,.94,v),z=cabZf(y)+cabCorner(x/cabW(y))-.045;
     return[x,y,z];
    },s>0?1:0);
   }
   return B.done();
  })();
  const camMat=new THREE.MeshStandardMaterial({color:'#0d171a',transparent:true,opacity:.23,roughness:.04,metalness:.12,envMapIntensity:1.65,depthWrite:false,side:THREE.DoubleSide});
  camMat.onBeforeCompile=h=>{
   h.fragmentShader=h.fragmentShader.replace('#include <opaque_fragment>','{float fr_=pow(1.-min(1.,abs(dot(normalize(vViewPosition),normal))),4.);diffuseColor.a=clamp(max(diffuseColor.a+fr_*.54,dot(outgoingLight,vec3(.50))),0.,.90);}\n#include <opaque_fragment>');
  };
  camMat.customProgramCacheKey=()=>'kmyCam1';
  const camM=new THREE.InstancedMesh(camG,camMat,kn);
  camM.frustumCulled=false;camM.castShadow=false;camM.receiveShadow=false;camM.renderOrder=4;camM.count=0;scene.add(camM);

  /* ---- 3. ŞASİ, İÇ MEKÂN, ÖN PANJUR, TAMPON, AYNALAR, SİLECEKLER VE YALITIMLI KASA ---- */
  const kmyG=(()=>{
   const B=mkB(1),K1='#15171a',K2='#262a2f',K3='#3a3f45',CR='#cfd4d9',AL='#b9bec3',KS='#efeee9',IC='#24282e',KT='#2e353f',KR='#1b1e23';

   // -- Cam fitilleri, kapı çizgileri, kapı kolları, basamaklar, çamurluk dudakları --
   B.box(1.74,.045,.04,K1,0,1.40,-2.765);B.box(1.62,.04,.04,K1,0,2.13,-2.505);
   // üst dış güneşlik (füme siperlik)
   B.box(1.66,.035,.22,'#1b2027',0,2.195,-2.565,.22);
   for(const s of[-1,1]){
    // yan kapı cam altı fitili ve B-sütunu siyah çıtası
    B.box(.025,.032,.66,K1,s*.975,1.405,-1.65);B.box(.025,.032,.46,K1,s*.975,1.345,-2.22);
    B.box(.03,.76,.055,K1,s*.935,1.76,-1.315,0,0,s*.11);
    // dikey ticari kapı kolu + kapı fitil çizgisi
    B.box(.032,.15,.042,K1,s*.995,1.16,-1.40);B.box(.016,.74,.016,K1,s*.985,.98,-1.32);
    // basamak oyuntusu ve kaymaz alüminyum basamak plakası
    B.box(.12,.20,.30,K1,s*.93,.65,-1.29);B.box(.10,.022,.28,AL,s*.94,.575,-1.29);
    // ön çamurluk siyah lastik dudağı (yay)
    for(let i=0;i<9;i++){
     const a=lerp(.18,Math.PI-.18,i/8),z=-1.94+Math.cos(a)*.47,y=.39+Math.sin(a)*.47;
     B.box(.055,.045,.13,K1,s*.985,y,z,a-Math.PI/2);
    }
    // çamurluk içi koyu davlumbaz
    B.push(new THREE.CylinderGeometry(.455,.455,.38,14,1,true,0,Math.PI).rotateZ(Math.PI/2),K1,s*.80,.39,-1.94);
    // ön ve arka lastik paçalıkları (çamurluk lastiği)
    B.box(.26,.38,.022,K1,s*.85,.32,-1.46);
    B.box(.48,.48,.024,K1,s*.76,.38,1.94);
    // çift kollu ticari kamyon yan aynası (boru kol + ana ayna + alt geniş açı ayna + ayna camı)
    B.rod([s*.91,2.03,-2.45],[s*1.12,2.03,-2.54],.012,K1,7);
    B.rod([s*1.12,2.03,-2.54],[s*1.12,1.45,-2.54],.012,K1,7);
    B.rod([s*1.12,1.45,-2.54],[s*.97,1.44,-2.45],.012,K1,7);
    B.box(.055,.33,.165,K2,s*1.135,1.81,-2.56,0,s*-.12);
    B.box(.012,.29,.135,'#9db3bf',s*1.135,1.81,-2.475,0,s*-.12);
    B.box(.048,.135,.15,K2,s*1.135,1.53,-2.56,0,s*-.12);
    B.box(.012,.11,.125,'#9db3bf',s*1.135,1.53,-2.482,0,s*-.12);
   }

   // -- Ön panjur, silecekler, tampon, sis farı yuvaları ve derin reflektörlü far kasetleri --
   B.box(1.06,.38,.045,K1,0,1.08,-2.806);
   for(let i=0;i<3;i++)B.box(1.02,.036,.028,i===1?CR:'#525860',0,.96+i*.11,-2.834);
   // alt siyah ızgara şeridi + iki silecek kolu ve lastiği
   B.box(1.52,.075,.04,K1,0,1.36,-2.768);
   for(const sx of[-.42,.18]){
    B.rod([sx,1.39,-2.768],[sx+.44,1.52,-2.718],.010,K1,6);
    B.rod([sx+.16,1.44,-2.750],[sx+.54,1.55,-2.708],.012,'#0c0e10',6);
   }
   // ağır hizmet ön tampon + köşe dönüşleri + alt havalandırma + plaka çerçevesi + çeki halkaları
   B.box(1.94,.30,.24,K2,0,.48,-2.75);
   for(const s of[-1,1]){
    B.box(.12,.30,.28,K2,s*.945,.48,-2.66);
    B.cyl(.056,.056,.05,12,K1,s*.73,.46,-2.86,Math.PI/2);
    B.box(.05,.04,.04,K3,s*.52,.36,-2.86);
    // derin far kaseti + krom reflektör çanakları + yan sinyal çerçevesi
    B.box(.36,.22,.034,K1,s*.75,.83,-2.808);
    B.cyl(.068,.045,.020,12,CR,s*.68,.83,-2.823,Math.PI/2);
    B.cyl(.055,.038,.020,12,CR,s*.82,.84,-2.823,Math.PI/2);
    B.box(.08,.21,.15,K1,s*.95,.83,-2.72);
   }
   B.box(.82,.11,.06,K1,0,.45,-2.855);
   B.box(.545,.135,.018,K1,0,.45,-2.862);

   // -- TAM KABİN İÇ MEKÂNI (camdan net görünür: taban, göğüs, göstergeler, koltuklar, vites, direksiyon) --
   B.box(1.80,.06,1.56,KR,0,.97,-1.88);
   B.box(.42,.24,1.08,IC,0,1.11,-1.88);
   B.box(1.78,1.24,.06,'#2b3036',0,1.60,-1.14);
   B.box(1.56,.04,1.18,'#858a90',0,2.21,-1.72);
   for(const s of[-1,1]){
    B.box(.06,.38,1.18,IC,s*.91,1.19,-1.84);
    B.box(.09,.06,.48,K2,s*.87,1.24,-1.82);
    B.box(.52,.11,.018,'#7c8187',s*.44,2.14,-2.42,.35);
   }
   // dikiz aynası (iç)
   B.rod([0,2.14,-2.48],[0,2.04,-2.47],.009,K1,6);
   B.box(.20,.065,.028,K1,0,2.03,-2.47);
   // ön göğüs (dashboard), gösterge siperliği, orta konsol, yolcu tutamağı
   B.box(1.76,.16,.44,IC,0,1.31,-2.52);
   B.box(1.74,.28,.30,KR,0,1.12,-2.56);
   B.box(.48,.12,.26,K2,-.48,1.43,-2.47);
   B.box(.42,.08,.03,'#141c24',-.48,1.43,-2.345);
   B.box(.36,.16,.06,'#181b20',.02,1.28,-2.31);
   B.rod([.36,1.36,-2.34],[.68,1.36,-2.34],.014,K1,6);
   // vites kolu ve el freni
   B.rod([-.15,1.20,-2.08],[-.16,1.42,-2.12],.010,CR,6);
   B.push(new THREE.SphereGeometry(.026,10,8),K1,-.16,1.435,-2.12);
   B.rod([-.12,1.16,-1.74],[-.12,1.29,-1.88],.010,K1,6);
   // sürücü koltuğu (SFR.yer('kamyonet') = [-.48, 1.26, -1.78] ile birebir uyumlu)
   const seat=(x,w)=>{
    B.box(w*.82,.16,.38,KR,x,1.07,-1.78);
    B.push(new THREE.CapsuleGeometry(.065,Math.max(.08,w-.14),3,8).rotateZ(Math.PI/2).scale(1,1,3.3),KT,x,1.18,-1.82);
    B.push(new THREE.CapsuleGeometry(.065,Math.max(.08,w-.14),3,8).rotateZ(Math.PI/2).scale(1,4.1,1),KT,x,1.49,-1.54,.24);
   };
   seat(-.48,.48);
   B.push(new THREE.CapsuleGeometry(.048,.14,3,8).rotateZ(Math.PI/2).scale(1,1.35,1),'#232931',-.48,1.89,-1.44);
   // yolcu ikili bankı + iki başlık
   seat(.34,.86);
   for(const hx of[.14,.54])B.push(new THREE.CapsuleGeometry(.046,.12,3,8).rotateZ(Math.PI/2).scale(1,1.3,1),'#232931',hx,1.88,-1.44);
   // direksiyon mili ve 3 kollu direksiyon simidi (tam [-.48, 1.26+.290, -1.78-.405] = [-.48, 1.550, -2.185], eğim -.42)
   const dx=-.48,dy=1.550,dz=-2.185,deg=-.42;
   B.push(new THREE.TorusGeometry(.185,.017,8,24),K1,dx,dy,dz,deg);
   B.push(new THREE.CylinderGeometry(.058,.062,.042,14).rotateX(Math.PI/2).translate(0,0,-.01),K2,dx,dy,dz,deg);
   B.push(new THREE.BoxGeometry(.34,.032,.015).translate(0,0,-.012),K2,dx,dy,dz,deg);
   B.push(new THREE.BoxGeometry(.036,.17,.015).translate(0,-.09,-.012),K2,dx,dy,dz,deg);
   B.push(new THREE.CylinderGeometry(.024,.028,.40,8).rotateX(Math.PI/2).translate(0,-.01,-.21),K1,dx,dy,dz,deg);

   // -- Şasi rayları, dingiller, diferansiyel, yakıt deposu, akü, hava tüpleri, egzoz, yan ve arka koruma barları --
   for(const s of[-1,1]){
    B.box(.09,.17,5.36,K2,s*.40,.64,.02);
    // yan bisiklet/alt koruma barları (alüminyum çift ray)
    B.box(.035,.065,2.04,AL,s*.975,.40,-.12);
    B.box(.035,.065,2.04,AL,s*.975,.54,-.12);
    for(const bz of[-.92,.02,.74])B.box(.04,.30,.04,K2,s*.94,.52,bz);
    // arka makas yayları
    B.box(.08,.10,1.02,K3,s*.46,.49,1.48);
    // arka kauçuk rampa takozları + dikey arka koruma ayakları
    B.box(.12,.14,.09,K1,s*.88,.72,2.81);
    B.box(.06,.30,.06,K2,s*.48,.54,2.68);
   }
   for(const cz of[-2.25,-1.10,.15,1.48,2.64])B.box(.80,.12,.09,K2,0,.64,cz);
   B.cyl(.045,.045,1.62,10,K2,0,.39,-1.94,0,0,Math.PI/2);
   B.cyl(.058,.058,1.56,10,K2,0,.39,1.48,0,0,Math.PI/2);
   B.push(new THREE.SphereGeometry(.155,12,10),K2,0,.39,1.48);
   // sağ dizel yakıt deposu + 2 kayış + kapak
   B.box(.36,.34,.92,K3,.73,.52,-.22);
   for(const fz of[-.48,.04])B.box(.38,.36,.04,K1,.73,.52,fz);
   B.cyl(.038,.038,.05,10,AL,.76,.70,-.54);
   // sol akü kutusu + 2 hava fren tüpü + egzoz susturucusu ve borusu
   B.box(.32,.26,.46,K1,-.72,.52,-.46);
   for(const ay of[.42,.56])B.cyl(.068,.068,.54,12,K2,-.68,ay,.24,Math.PI/2);
   B.cyl(.10,.10,.62,12,'#5d6065',-.32,.42,.26,Math.PI/2);
   B.rod([-.32,.42,.55],[-.62,.34,.72],.028,'#6a6d72',8);
   // arka çelik koruma tamponu (kırmızı-beyaz ikaz şeritli) + arka stop kasaları + plaka çerçevesi
   B.box(1.94,.11,.08,'#e5e6e2',0,.40,2.74);
   for(let i=-4;i<=4;i+=2)B.box(.20,.114,.084,'#b91d24',i*.21,.40,2.74);
   for(const s of[-1,1])B.box(.42,.14,.07,K1,s*.75,.60,2.74);
   B.box(.545,.135,.018,K1,0,.57,2.778);

   // -- Yalıtımlı kapalı kasa (alüminyum profiller, köşe koruyucular, arka çift kapı, paslanmaz kilit milleri, menteşeler) --
   B.box(2.06,2.10,3.74,KS,0,1.82,.91);
   B.box(2.08,.09,3.76,K3,0,.76,.91);
   // üst-alt ve dikey alüminyum kenar profilleri
   B.box(2.10,.075,3.78,AL,0,2.87,.91);
   B.box(2.10,.07,3.78,AL,0,.81,.91);
   for(const s of[-1,1]){
    for(const kz of[-.96,2.78]){
     B.box(.08,2.12,.08,AL,s*1.03,1.83,kz);
     for(const ky of[.82,2.86])B.box(.11,.11,.11,'#8f959b',s*1.03,ky,kz);
    }
    // yan panel dikey birleşim çıtaları
    for(let i=0;i<4;i++)B.box(.022,2.02,.038,'#d4d6d2',s*1.036,1.84,-.24+i*.78);
    // arka kapı menteşeleri (kapı başına 3 ağır menteşe) + ECE-70 ikaz plakası
    for(const hy of[1.06,1.84,2.60])B.box(.08,.055,.04,'#7b8086',s*1.00,hy,2.79);
    B.box(.36,.09,.016,'#d99c1a',s*.76,.92,2.785);
    B.box(.26,.042,.018,'#b91d24',s*.76,.92,2.787);
   }
   // arka çift kapı orta fitili ve 4 dikey paslanmaz kilit mili + mandallar
   B.box(.026,2.02,.025,K1,0,1.84,2.782);
   B.box(1.98,.032,.032,K1,0,2.82,2.782);
   for(const lx of[-.66,-.24,.24,.66]){
    B.cyl(.014,.014,1.90,8,CR,lx,1.84,2.805);
    for(const cy of[.96,1.84,2.70])B.box(.045,.055,.038,'#60656b',lx,cy,2.796);
    B.box(.034,.14,.045,K1,lx+(lx<0?-.05:.05),1.38,2.815);
   }
   return B.done();
  })();
  const kmyMat=SM_({vertexColors:true,roughness:.52,metalness:.14});
  const kmyM=new THREE.InstancedMesh(kmyG,kmyMat,kn);
  kmyM.frustumCulled=false;kmyM.castShadow=true;kmyM.receiveShadow=true;kmyM.count=0;scene.add(kmyM);

  /* ---- 4. DÖNEN PROFİLLİ TİCARİ TEKERLEKLER (ön tek + arka çift teker, Lathe lastik profili + derin jant + bijon) ---- */
  const tekerG=(()=>{
   const B=mkB(1,1);
   const lastik=(x,z,w,s,cift=0)=>{
    const hw=w/2,R=.39,Ri=.215,pts=[
     [Ri,-hw*.86],[Ri+.025,-hw*.98],[R-.06,-hw],[R-.018,-hw*.93],[R,-hw*.72],
     [R,hw*.72],[R-.018,hw*.93],[R-.06,hw],[Ri+.025,hw*.98],[Ri,hw*.86]
    ].map(([r,y])=>new THREE.Vector2(r,y));
    const g=new THREE.LatheGeometry(pts,24).rotateZ(Math.PI/2);
    B.push(g,'#17191c',x,R,z,0,0,0,[R,z]);
    // jant diski (ön dışa hafif bombeli, arka derin ticari çanak)
    const rim=new THREE.CylinderGeometry(Ri+.01,Ri+.01,w*.68,20).rotateZ(Math.PI/2);
    B.push(rim,'#a6acb2',x,R,z,0,0,0,[R,z]);
    if(!cift){
     // dış yüz: jant çemberi, koyu göbek çukuru, 6 havalandırma deliği ve 6 bijon
     const ox=x+s*(hw*.58);
     B.push(new THREE.TorusGeometry(Ri*.88,.018,6,20).rotateY(Math.PI/2),'#c2c7cc',ox,R,z,0,0,0,[R,z]);
     B.cyl(.085,.095,.075,12,'#2a2e33',x+s*(hw*.64),R,z,0,0,Math.PI/2,[R,z]);
     for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      B.cyl(.014,.014,.03,6,'#595e64',ox+s*.018,R+Math.cos(a)*.115,z+Math.sin(a)*.115,0,0,Math.PI/2,[R,z]);
      B.cyl(.026,.026,.02,8,'#222529',ox+s*.006,R+Math.cos(a+.52)*.155,z+Math.sin(a+.52)*.155,0,0,Math.PI/2,[R,z]);
     }
    }
   };
   for(const s of[-1,1]){
    // ön tekerler
    lastik(s*.855,-1.94,.24,s,0);
    // arka çift (ikiz) tekerler: iç + dış
    lastik(s*.635,1.48,.20,s,1);
    lastik(s*.875,1.48,.20,s,0);
    // arka derin göbek çıkıntısı
    B.cyl(.075,.095,.12,12,'#24282d',s*.86,.39,1.48,0,0,Math.PI/2,[.39,1.48]);
   }
   return B.done();
  })();
  const tekerIW=new THREE.InstancedBufferAttribute(new Float32Array(kn),1);
  tekerIW.setUsage(THREE.DynamicDrawUsage);
  tekerG.setAttribute('iW',tekerIW);
  const tekerMat=SM_({vertexColors:true,roughness:.66,metalness:.22});
  tekerMat.onBeforeCompile=h=>{
   h.vertexShader=h.vertexShader
    .replace('#include <common>','#include <common>\nattribute vec2 aAx;attribute float iW;vec3 kTk_(vec3 q,float c,float s){q.yz=vec2(c*q.y-s*q.z,s*q.y+c*q.z);return q;}')
    .replace('#include <beginnormal_vertex>','float kCs_=cos(iW),kSn_=sin(iW);vec3 objectNormal=kTk_(normal,kCs_,kSn_);')
    .replace('#include <begin_vertex>','vec3 transformed=position;transformed.yz-=aAx;transformed=kTk_(transformed,kCs_,kSn_);transformed.yz+=aAx;');
  };
  tekerMat.customProgramCacheKey=()=>'kmyTek1';
  const tekerM=new THREE.InstancedMesh(tekerG,tekerMat,kn);
  tekerM.frustumCulled=false;tekerM.castShadow=true;tekerM.receiveShadow=true;tekerM.count=0;tekerM.iW=tekerIW;scene.add(tekerM);

  /* ---- 5. GECE YANAN FARLAR, SİNYALLER, STOPLAR VE GABARİ LAMBALARI ---- */
  const isikG=(()=>{
   const B=mkB(1);
   for(const s of[-1,1]){
    // ön far projektörleri + gündüz ledi + köşe turuncu sinyal + tampon sis farı
    B.cyl(.048,.048,.014,12,'#fff8e6',s*.68,.83,-2.834,Math.PI/2);
    B.cyl(.038,.038,.014,12,'#fff4dc',s*.82,.84,-2.834,Math.PI/2);
    B.box(.26,.022,.014,'#f6fbff',s*.75,.745,-2.834);
    B.box(.065,.16,.11,'#ff9618',s*.955,.83,-2.725);
    B.cyl(.042,.042,.022,10,'#fff3d4',s*.73,.46,-2.875,Math.PI/2);
    // kasa üst ön beyaz + arka kırmızı gabari lambaları
    B.box(.08,.045,.03,'#f5f7fa',s*.94,2.82,-.97);
    B.box(.08,.045,.03,'#ff2020',s*.94,2.82,2.79);
    // yan turuncu şerit lambaları
    for(const mz of[-.45,.88,2.18])B.box(.022,.038,.085,'#ff9416',s*1.045,.76,mz);
    // arka çok odalı stop lambaları (kırmızı fren/park + turuncu sinyal + beyaz geri vites)
    B.box(.19,.10,.025,'#eb1c22',s*.84,.60,2.775);
    B.box(.09,.10,.025,'#ff9618',s*.68,.60,2.775);
    B.box(.08,.10,.025,'#f3f6f8',s*.585,.60,2.775);
   }
   return B.done();
  })();
  const isikMat=SM_({vertexColors:true,roughness:.22,metalness:.05});
  isikMat.onBeforeCompile=h=>{
   h.uniforms.gece=G_.gece;
   h.fragmentShader=h.fragmentShader
    .replace('#include <common>','#include <common>\nuniform float gece;')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.16+2.45*gece);');
  };
  isikMat.customProgramCacheKey=()=>'kmyIsk1';
  const isikM=new THREE.InstancedMesh(isikG,isikMat,kn);
  isikM.frustumCulled=false;isikM.castShadow=false;isikM.receiveShadow=false;isikM.count=0;scene.add(isikM);

  /* ---- 6. GERÇEK 61 TR PLAKALAR (ön + arka, araba.js PLK atlasından örnek başına ayrı numara) ---- */
  const plakaG=(()=>{
   const B=mkB(0,0,1);
   B.push(new THREE.PlaneGeometry(.52,.115),'#fff',0,.45,-2.874,0,Math.PI,0);
   B.push(new THREE.PlaneGeometry(.52,.115),'#fff',0,.57,2.790,0,0,0);
   return B.done();
  })();
  const plakaMat=SM_({map:PLK.doku(),roughness:.45,metalness:.05});
  plakaMat.onBeforeCompile=h=>{
   h.fragmentShader=h.fragmentShader.replace('#include <color_fragment>',
    '#include <color_fragment>\n{vec3 pc_=vec3(.37);\n#ifdef USE_INSTANCING_COLOR\npc_=vColor;\n#endif\nfloat pi_=mod(floor(dot(pc_,vec3(155.,143.,386.))+.37),16.);diffuseColor.rgb=texture2D(map,vec2((mod(pi_,2.)+vMapUv.x)*.5,1.-(floor(pi_*.5)+1.-vMapUv.y)*.125)).rgb;}'
   );
  };
  plakaMat.customProgramCacheKey=()=>'kmyPlk1';
  const plakaM=new THREE.InstancedMesh(plakaG,plakaMat,kn);
  plakaM.frustumCulled=false;plakaM.castShadow=false;plakaM.receiveShadow=false;plakaM.count=0;plakaM.setColorAt(0,new THREE.Color('#fff'));scene.add(plakaM);

  /* ---- 7. UZAK KAMYONET YEDEK ŞOFÖRÜ (yakında SFR gerçek 3B Rocketbox şoför devreye girince gizlenir) ---- */
  const soforG=(()=>{
   const B=mkB(1),X=-.48,hy=1.26,hz=-1.78,C1='#283546',T1='#d4a47e',S1='#1d1b1a';
   B.push(new THREE.CapsuleGeometry(.138,.30,4,10).scale(1.34,1,.84),C1,X,hy+.24,hz+.10,.22);
   B.push(new THREE.CapsuleGeometry(.052,.05,3,8),T1,X,hy+.54,hz+.15);
   B.push(new THREE.SphereGeometry(.10,14,10).scale(.86,1.16,1),T1,X,hy+.675,hz+.11);
   B.push(new THREE.SphereGeometry(.108,14,10,0,6.2832,0,1.45).scale(.88,1.12,1.02),S1,X,hy+.70,hz+.125,.30);
   for(const s of[-1,1]){
    const a=[X+s*.19,hy+.42,hz+.13],b=[X+s*.24,hy+.22,hz-.12],c=[X+s*.16,hy+.33,hz-.41];
    B.rod(a,b,.048,C1,8);B.rod(b,c,.038,C1,8);
    B.push(new THREE.SphereGeometry(.040,8,6),T1,c[0],c[1],c[2]);
   }
   return B.done();
  })();
  const soforM=new THREE.InstancedMesh(soforG,SM_({vertexColors:true,roughness:.84,metalness:0}),kn);
  soforM.frustumCulled=false;soforM.castShadow=false;soforM.receiveShadow=true;soforM.count=0;scene.add(soforM);

  TRC.M={
   kamyonet:kmyM,kabin:kabinM,kamyonetCam:camM,kamyonetTeker:tekerM,kamyonetIsik:isikM,kamyonetPlaka:plakaM,kamyonetSofor:soforM,
   ...Object.fromEntries([['kurye0','#d8641c'],['kurye1','#1f5f9a']].map(([ad,kt],j)=>[ad,ag(b=>{for(const z of[-.66,.62])tek(b,.25,.11,0,z);b.add(EVM.yk(.36,.10,.62,.04),'#e9e7e1',0,.32,-.02).add(EVM.yk(.38,.46,.12,.05).rotateX(-.22),'#e9e7e1',0,.62,-.42).add(EVM.yk(.34,.30,.74,.08),j?'#7c1420':'#e9e7e1',0,.56,.42).add(EVM.yk(.30,.09,.62,.04),K,0,.76,.34).box(.16,.09,.05,'#f4f1e2',0,.90,-.52).box(.14,.07,.04,'#a3161c',0,.62,.81).box(.2,.12,.02,'#f3f3f1',0,.42,.83);kol(b,[-.30,1.02,-.40],[.30,1.02,-.40],.016,K);kol(b,[0,.30,-.64],[0,1.0,-.42],.03,'#8d9296');
      // sürücü
      const P='#26303d',D=j?'#33373c':'#4a3a2c',T='#d2a07a';b.add(cap(.145,.34).scale(1.22,1,.82).rotateX(.10),D,0,1.13,.20);for(const s of[-1,1]){kol(b,[s*.10,.86,.24],[s*.15,.80,-.16],.075,P);kol(b,[s*.15,.80,-.16],[s*.13,.42,-.10],.056,P);b.box(.10,.08,.25,K,s*.13,.36,-.14);kol(b,[s*.20,1.33,.16],[s*.27,1.10,-.06],.05,D);kol(b,[s*.27,1.10,-.06],[s*.27,1.03,-.36],.042,D);b.add(new THREE.SphereGeometry(.05,8,6),T,s*.27,1.03,-.40)}
      b.add(cap(.05,.06),T,0,1.44,.17).add(new THREE.SphereGeometry(.142,18,14).scale(.95,1.06,1.08),j?'#e9e9e6':'#1c1d20',0,1.62,.13).add(new THREE.SphereGeometry(.136,16,8,-2.5,1.86,1.05,.72).scale(.98,1.06,1.10),C,0,1.62,.125);
      b.add(EVM.yk(.46,.44,.44,.04),kt,0,1.05,.70).box(.47,.05,.45,K,0,1.02,.70)},Math.ceil(n/18)+2)])),
   taksi:ag(b=>b.box(.44,.09,.20,K,0,-.04,0).add(EVM.yk(.42,.15,.15,.03),'#f6d24a',0,.11,0),n,0),kutu:ag(b=>{for(const z of[-.38,.38])b.box(1.10,.10,.05,'#9a9fa3',0,-.06,z);b.add(EVM.yk(.80,.30,1.62,.10),'#24272b',0,.18,0)},n),merd:ag(b=>{for(const z of[-.75,.75])b.box(1.30,.05,.05,'#6d7276',0,.06,z);for(const s of[-1,1])b.box(.05,.06,2.5,'#c9ccce',.18+s*.19,.12,0);for(let i=0;i<9;i++)b.box(.36,.03,.04,'#c9ccce',.18,.13,-1.1+i*.275)},n)};
  TRC.H=cars.M.map(m=>{const p=m.geometry.attributes.position;let y=0;for(let i=0;i<p.count;i++)y=Math.max(y,p.getY(i));return y});
  const kRenk=['#ecebe6','#244672','#bfc4c8','#841e24','#2c353f','#c4881e'];
  cars.a.forEach((c,i)=>{if(i%12===7){c.tr='kamyonet';c.L=5.7;c.tc=new THREE.Color(kRenk[(i>>2)%kRenk.length])}else if(i%9===4){c.tr='kurye'+(i%2);c.L=2;c.tc=new THREE.Color('#fff')}else if(c.ty===0&&c.c.r>.6&&c.c.b<.1)c.ek='taksi';else if(c.ty===2&&i%5<2)c.ek='kutu';else if(c.ty===3&&i%3===0)c.ek='merd'})},
 sif(){if(TRC.M)for(const k in TRC.M)TRC.M[k].k=0},
 /* araç gövdesinin yerine çizilenler */
 koy(c,x,y,z,th,d2=9e4,dt=.016){
  if(!TRC.M)return 0;
  const m=TRC.M[c.tr],k=m.k||0;if(k>=m.instanceMatrix.count)return 1;
  TRC.e.set(c.eg_||0,-th,c.tr==='kamyonet'?0:clamp((c.h-c.hh)*.5,-.35,.35));
  m.setMatrixAt(k,TRC.m.compose(TRC.v.set(x,y,z),TRC.q.setFromEuler(TRC.e),TRC.b));m.k=k+1;
  if(c.tr==='kamyonet'){
   c.wa=((c.wa||0)-(c.cv||0)*(dt||.016)/.39)%6.2832;
   const a=TRC.M.kabin,cm=TRC.M.kamyonetCam,tk=TRC.M.kamyonetTeker,is=TRC.M.kamyonetIsik,pl=TRC.M.kamyonetPlaka;
   a.setMatrixAt(k,TRC.m);a.setColorAt(k,c.tc);a.k=k+1;
   cm.setMatrixAt(k,TRC.m);cm.k=k+1;
   tk.setMatrixAt(k,TRC.m);tk.iW.setX(k,c.wa);tk.k=k+1;
   is.setMatrixAt(k,TRC.m);is.k=k+1;
   pl.setMatrixAt(k,TRC.m);pl.setColorAt(k,TRC.c0.setRGB(((c.j*17)%97)/97,((c.j*31)%89)/89,((c.j*47)%83)/83));pl.k=k+1;
   if(!(typeof SFR!=='undefined'&&SFR.koy(c,'kamyonet',d2,TRC.m))){
    const sf=TRC.M.kamyonetSofor,sk=sf.k||0;
    if(sk<sf.instanceMatrix.count){sf.setMatrixAt(sk,TRC.m);sf.k=sk+1}
   }
  }
  return 1;
 },
 ust(c,M){if(!TRC.M||!c.ek)return;const m=TRC.M[c.ek],k=m.k||0;m.setMatrixAt(k,TRC.m.makeTranslation(0,TRC.H[c.ty]-.03,c.ek==='taksi'?.12:.45).premultiply(M));m.k=k+1},
 bit(){if(TRC.M)for(const k in TRC.M){const m=TRC.M[k],pv=m.count,n=m.k||0;m.count=n;m.visible=n>0;if(n||pv){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(m.iW)m.iW.needsUpdate=true}}}};
