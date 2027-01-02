// Oyun: bisiklet, kamera, gökyüzü, trafik, harita.
const $=i=>document.getElementById(i),V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const touch=matchMedia('(pointer:coarse)').matches;
const R=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});
/* gölgelendirici günlüğünü okumak ekran kartını bekletir, yeni yere ilk girişte takılma yapar: yalnız denemede açık */R.debug.checkShaderErrors=!!window.TEST;
/* zayıf ekran kartı (tümleşik ya da yazılım) baştan hafif kademede açılır; son oturumun kademesi hatırlanır */
const ZYF=(()=>{try{const g=R.getContext(),e=g.getExtension('WEBGL_debug_renderer_info'),n=String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER));return/swiftshader|llvmpipe|basic render/i.test(n)?3:/intel(?!.*arc)|uhd|iris|hd graphics|radeon\(tm\) graphics|vega \d|radeon vega|mali-[gt][1-6]\d\b|adreno \(tm\) [3-5]/i.test(n)?2:0}catch(e){return 0}})();
let kal=touch?Math.min(3,1+HFF.k):0;if(!window.TEST){let k0=null;try{k0=localStorage.getItem('vira-kademe')}catch(e){}kal=k0===null?Math.max(kal,ZYF):clamp(+k0||0,0,4)}
/* derleme kaydını sormak her gölgelendiricide ana iş parçacığını bekletiyor; yalnız ?hata=1 ile sorulur */R.debug.checkShaderErrors=/[?&]hata=1/.test(location.search);
const test60=new URLSearchParams(location.search).get('fps')==='60';
let GQ=test60?'akici':'oto',pr=1;
if(test60)kal=touch?Math.min(3,1+HFF.k):Math.min(3,ZYF);

const oran17=()=>AKICI.oran(innerWidth,innerHeight,devicePixelRatio,touch,HFF.k,GQ==='akici'?[0,0,1,2,3][kal]:kal,GQ);
pr=oran17();R.setPixelRatio(pr);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(62,1,.3,14000);scene.fog=new THREE.FogExp2(0xffffff,.0001);
const size=()=>{const w=innerWidth,h=innerHeight;const q=oran17();if(q!==pr){pr=q;R.setPixelRatio(pr)}if(size.w===w&&size.h===h)return;size.w=w;size.h=h;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?72:60;cam.updateProjectionMatrix()};addEventListener('resize',size);size();
const son=new Son(R);son.ms=0;const ciz=()=>{ALAN19.tik();son.ciz(scene,cam)};if(touch&&HFF.k)son.bk=0;
/* güneş: yakın (95 m) ve uzak (620 m) iki gölge kademesi; uzak kademe yalnız yer değişince yenilenir */
const golge=(n,q,far)=>{const l=new THREE.DirectionalLight(0xffffff,3);l.castShadow=true;l.shadow.mapSize.set(n,n);Object.assign(l.shadow.camera,{left:-q,right:q,top:q,bottom:-q,near:10,far});return l};
const sun=golge(touch?HFF.k?768:1024:1536,95,700),sun2=golge(touch?1024:2048,620,5200);sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;sun.shadow.radius=1.6;sun2.intensity=0;sun2.shadow.bias=-.0009;sun2.shadow.normalBias=1.6;sun2.shadow.autoUpdate=false;scene.add(sun,sun.target,sun2,sun2.target);

/* ---- gökyüzü ve deniz: Poly Haven HDR panoramaları (CC0) ---- */
const U={dg:{value:1},hk:{value:.88},ssa:G_.ssa,t:G_.t,sd:G_.sun,sk:{value:W1},sk2:{value:W1},sU:{value:.6},sU2:{value:.6},sE:{value:0},skK:{value:.3},skK2:{value:.3},skM:{value:0},skT:{value:V3(1,1,1)},gr:{value:V3(.2,.2,.2)},env:{value:0},di:{value:0},dc:{value:V3(1,.9,.8)},deep:{value:V3()},fc:{value:V3()},fd:{value:.0001},si:{value:5}};
const skyM=new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,fog:false,vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:SKG+`float rh_(float n){return fract(sin(n*91.345)*47453.5453);}float rdg(float q){float i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(rh_(i),rh_(i+1.),f)*2.-1.;}
varying vec3 d;uniform vec3 gr,dc,fc;uniform float env,di,fd,hk,dg;void main(){vec3 v=normalize(d),c=gok(v);if(env>.5){c=min(c,vec3(9.*skK));/* gölgeye düşen gök ışığı çevredeki cephe ve zeminden sekerek nötrleşir: gündüz gölgeler lacivert olmaz */c=mix(vec3(dot(c,vec3(.3,.55,.15)))*vec3(1.02,1.,.96),c,mix(1.,.60,di));c=mix(gr,c,smoothstep(-.12,.03,v.y));}else{float s=max(dot(v,sd),0.);c+=dc*di*(smoothstep(.99994,.99998,s)*70.+pow(s,2200.)*3.5+pow(s,90.)*.16);c=mix(c,fc*1.04,hk*exp(-max(v.y,0.)*13.));c=mix(fc,c,smoothstep(-.008,.012,v.y));
 if(dg>.5&&v.y<.14&&v.y>-.03){float A=atan(v.x,v.z),kn=smoothstep(1.62,1.05,abs(A))*(1.-smoothstep(.0001,.0004,fd));if(kn>0.)for(int i=0;i<3;i++){float f=float(i),b=(.074-.021*f)*kn,r=0.,a=1.,q=A*(5.+4.*f)+f*17.3;for(int j=0;j<6;j++){r+=a*(1.-abs(rdg(q)));q=q*2.03+5.7;a*=.5;}float h=b*(.30+.42*r);float e=smoothstep(-fwidth(v.y),fwidth(v.y),h-v.y);vec3 m=mix(vec3(.050,.075,.060),fc*.92+dc*.03,.80-.13*f);c=mix(c,m*mix(1.,.86,smoothstep(0.,1.,(h-v.y)/max(h,.001)*.5)),e);}}}gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}),sky=new THREE.Mesh(new THREE.SphereGeometry(6500,48,32),skyM);sky.renderOrder=-1;sky.frustumCulled=false;scene.add(sky);
const water=denizYap(scene);
/* gökyüzünden yansıma ve ortam ışığı haritası */
const pmrem=new THREE.PMREMGenerator(R),envS=new THREE.Scene();{const m=new THREE.Mesh(new THREE.SphereGeometry(50,32,20),skyM.clone());for(const k in U)m.material.uniforms[k]=k==='env'?{value:1}:U[k];envS.add(m)}
let envRT=null;function ortam(){const a=R.toneMapping;R.toneMapping=THREE.NoToneMapping;const n=pmrem.fromScene(envS,0,.1,100);R.toneMapping=a;scene.environment=n.texture;envRT?.dispose();envRT=n}
// bilgisayarda 8192, telefonda ve küçük bellekte 4096 noktalık panorama; yağmur göğü 4096
const GOK={},GK8=!touch&&R.capabilities.maxTextureSize>=8192;
const SKY=[
 {n:'Gündüz',f_:'gun',sU:.5947,d:[-.50,.743,.445],s:[1,.94,.85],i:5.6,k:.42,hz:[.44,.53,.65],gr:[.36,.35,.29],f:.000052,wv:.85,deep:[.007,.052,.074],di:1,nt:0,ek:1.0,ct:[1.02,1,.975]},
 {n:'Gün batımı',f_:'aksam',sU:.6064,d:[-.926,.141,-.35],s:[1,.56,.25],i:4.2,k:.30,hz:[.37,.27,.215],gr:[.13,.095,.07],f:.000085,wv:.62,deep:[.009,.031,.043],di:.55,nt:.5,ek:1.12,ct:[1.06,.99,.92]},
 {n:'Gece',f_:'gece',sU:.5986,d:[.50,.292,-.815],s:[.62,.75,1],i:.46,k:.074,hz:[.036,.047,.066],gr:[.016,.017,.02],f:.00007,wv:.6,deep:[.0016,.0062,.010],di:0,nt:1,ek:1.75,ct:[.98,1,1.04]},
 {n:'Yağmur',f_:'yagmur',sU:.5815,d:[-.35,.75,.56],s:[.9,.96,1],i:.45,k:.40,hz:[.255,.275,.30],gr:[.075,.078,.072],f:.00050,wv:1.4,deep:[.017,.046,.052],di:0,nt:.22,ek:1.2,ct:[.97,1,1.03]},
 {n:'Alacakaranlık',f_:'alaca',sU:.6064,d:[-.865,.155,-.478],s:[1,.52,.34],i:.34,k:.40,hz:[.150,.105,.115],gr:[.066,.058,.066],f:.000080,wv:.55,deep:[.0045,.011,.017],di:0,nt:.65,ek:1.02,ct:[1.03,.985,1.0],hk:.10,pr:1,vg:.95,ga:1.5,ds:1},
 {n:'Bulutlu',f_:'yagmur',sU:.5815,d:[-.45,.70,.55],s:[1,.97,.92],i:2.1,k:.62,hz:[.40,.44,.48],gr:[.17,.17,.15],f:.00013,wv:1.0,deep:[.010,.040,.052],di:.9,nt:0,ek:1.18,ct:[1.0,1.0,.985]}];
let skyI=0,garl,glow,rain,head;
const SKY_G={a:null,b:null,c:null,t:1,dur:1,fA:'',fB:'',ort:3,wetT:0};
const skySnap=k=>({f_:k.f_,sU:k.sU,k:k.k,d:k.d.slice(),s:k.s.slice(),i:k.i,hz:k.hz.slice(),gr:k.gr.slice(),f:k.f,wv:k.wv,deep:k.deep.slice(),di:k.di,nt:k.nt,ek:k.ek,ct:k.ct.slice(),hk:k.hk??.88,pr:k.pr??(k.nt>.8?.85:k.nt>.4?.7:.28),vg:k.vg??.42,ga:k.ga??1,ds:k.ds??0,bl:k.nt>.8?.16:k.nt>.6?.12:.06,yag:k.n==='Yağmur'?1:0});
function gokYukle(fn,cb){if(GOK[fn]){GOK[fn].ok&&cb(GOK[fn]);return}const t=GOK[fn]=new THREE.TextureLoader().load('foto/gok_'+fn+(GK8&&fn!=='yagmur'?'_8k':'')+'.jpg',()=>{t.ok=1;cb(t)});t.wrapS=THREE.RepeatWrapping;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.colorSpace=THREE.NoColorSpace}
function skyUyg(c){const V=(u,a)=>U[u].value.set(...a),nt=c.nt,nMd=sm(.32,.84,nt),nHi=sm(.58,.92,nt),sf=typeof HAV!=='undefined'?HAV.sis*.0014:0,fd=c.f+sf;
 U.hk.value=c.hk;G_.parl.value=c.pr;son.mC.uniforms.vg.value=c.vg;son.mC.uniforms.gr.value=c.ga;son.mC.uniforms.ds.value=c.ds;son.mC.uniforms.bl.value=c.bl;son.mC.uniforms.ek.value=c.ek;son.mC.uniforms.ct.value.set(...c.ct);
 U.sd.value.set(...c.d).normalize();U.di.value=c.di;V('gr',c.gr);V('deep',c.deep);V('fc',c.hz);V('dc',c.s);U.si.value=c.i;U.fd.value=fd;U.wv.value=c.wv;scene.fog.color.setRGB(...c.hz);scene.fog.density=fd;sun.color.setRGB(...c.s);sun.intensity=c.i;
 LAMK.emissiveIntensity=lerp(0,9,nMd);const ic_=sm(.26,.86,nt);for(const m of ICM)m.emissiveIntensity=(m.gE||.26)*ic_;
 MAT.fac.emissiveIntensity=nt>.8?lerp(.64,1.2,(nt-.8)/.2):nt*.85;if(hav.m_)hav.m_.color.setRGB(.25,.148,.068).multiplyScalar(lerp(.04,1,nMd));MAT.shop.emissiveIntensity=nt*.88;MAT.of.emissiveIntensity=lerp(nt*.40,.75,nHi);MAT.mem.emissiveIntensity=nt*.65;MAT.pit.emissiveIntensity=nt*.65;
 if(garl)garl.visible=nt>.38;if(glow){glow.visible=nt>.32;glow.material.opacity=lerp(0,.85,sm(.32,.88,nt))}hav.visible=nt>.36;G_.gece.value=clamp(sm(.06,.88,nt),0,1);for(const l of PL)l.visible=nt>.36;if(head)head.intensity=lerp(0,26,sm(.50,.90,nt));
 G_.yag.value=c.yag;if(rain){rain.visible=c.yag>.015;rain.material.opacity=.22*sm(0,1,c.yag)}}
function setSky(i,aninda,dur){if(!SAAT.ic)SAAT.sec(((i%SKY.length)+SKY.length)%SKY.length);skyI=((i%SKY.length)+SKY.length)%SKY.length;const k=SKY[skyI],trg=skySnap(k);
 SKY_G.wetT=(skyI===3||typeof HAV!=='undefined'&&(HAV.yag()||HAV.islak>0))?1:0;$('tSky').textContent=k.n;
 if(aninda||!SKY_G.c){SKY_G.a=skySnap(k);SKY_G.b=trg;SKY_G.c=skySnap(k);SKY_G.t=1;SKY_G.dur=1;SKY_G.fA=SKY_G.fB=k.f_;SKY_G.ort=3;U.skM.value=0;U.sU.value=U.sU2.value=k.sU;U.skK.value=U.skK2.value=k.k;G_.wet.value=SKY_G.wetT;skyUyg(SKY_G.c);S2.x=1e9;
  gokYukle(k.f_,t=>{if(SKY_G.fB!==k.f_)return;U.sk.value=U.sk2.value=t;U.skM.value=0;for(const a in GOK)if(a!==k.f_&&GOK[a].ok){GOK[a].dispose();delete GOK[a]}ortam()});return}
 if(U.skM.value>.5&&SKY_G.fB&&GOK[SKY_G.fB]?.ok){U.sk.value=GOK[SKY_G.fB];U.sU.value=U.sU2.value;U.skK.value=U.skK2.value;SKY_G.fA=SKY_G.fB;U.skM.value=0}
 SKY_G.a={...SKY_G.c,d:SKY_G.c.d.slice(),s:SKY_G.c.s.slice(),hz:SKY_G.c.hz.slice(),gr:SKY_G.c.gr.slice(),deep:SKY_G.c.deep.slice(),ct:SKY_G.c.ct.slice()};
 SKY_G.b=trg;SKY_G.t=0;SKY_G.dur=Math.max(.8,dur??26);SKY_G.ort=0;SKY_G.fB=k.f_;
 if(SKY_G.fA!==k.f_){gokYukle(k.f_,t=>{if(SKY_G.fB!==k.f_)return;U.sk2.value=t;U.sU2.value=trg.sU;U.skK2.value=trg.k})}
 else{U.sk2.value=U.sk.value;U.sU2.value=trg.sU;U.skK2.value=trg.k}}
function skyTik(dt){if(!SKY_G.c||dt<=0)return;
 const wr=SKY_G.wetT>G_.wet.value?dt/26:dt/48;G_.wet.value+=clamp(SKY_G.wetT-G_.wet.value,-wr,wr);
 if(SKY_G.t<1){SKY_G.t=Math.min(1,SKY_G.t+dt/SKY_G.dur);const p=SKY_G.t*SKY_G.t*(3-2*SKY_G.t),A=SKY_G.a,B=SKY_G.b,C=SKY_G.c,L3=(o,a,b)=>{o[0]=lerp(a[0],b[0],p);o[1]=lerp(a[1],b[1],p);o[2]=lerp(a[2],b[2],p)};
  C.sU=lerp(A.sU,B.sU,p);C.k=lerp(A.k,B.k,p);C.i=lerp(A.i,B.i,p);C.f=lerp(A.f,B.f,p);C.wv=lerp(A.wv,B.wv,p);C.di=lerp(A.di,B.di,p);C.nt=lerp(A.nt,B.nt,p);C.ek=lerp(A.ek,B.ek,p);C.hk=lerp(A.hk,B.hk,p);C.pr=lerp(A.pr,B.pr,p);C.vg=lerp(A.vg,B.vg,p);C.ga=lerp(A.ga,B.ga,p);C.ds=lerp(A.ds,B.ds,p);C.bl=lerp(A.bl,B.bl,p);C.yag=lerp(A.yag,B.yag,p);
  L3(C.d,A.d,B.d);L3(C.s,A.s,B.s);L3(C.hz,A.hz,B.hz);L3(C.gr,A.gr,B.gr);L3(C.deep,A.deep,B.deep);L3(C.ct,A.ct,B.ct);
  if(SKY_G.fA!==SKY_G.fB){const ok=!!GOK[SKY_G.fB]?.ok;if(ok){U.sk2.value=GOK[SKY_G.fB];U.sU2.value=B.sU;U.skK2.value=B.k}U.skK.value=A.k;U.sU.value=A.sU;U.skM.value=ok?p:0}
  else{U.skM.value=0;U.skK.value=C.k;U.sU.value=C.sU}
  skyUyg(C);
  if(SKY_G.ort===0&&p>=.33){SKY_G.ort=1;ortam()}else if(SKY_G.ort===1&&p>=.66){SKY_G.ort=2;ortam()}
  if(SKY_G.t>=1){if(GOK[SKY_G.fB]?.ok){U.sk.value=U.sk2.value=GOK[SKY_G.fB];U.sU.value=U.sU2.value=B.sU;U.skK.value=U.skK2.value=B.k;U.skM.value=0;SKY_G.fA=SKY_G.fB;for(const a in GOK)if(a!==SKY_G.fB&&GOK[a].ok){GOK[a].dispose();delete GOK[a]}}SKY_G.ort=3;ortam();S2.x=1e9}}
 else{const sf=typeof HAV!=='undefined'?HAV.sis*.0014:0,fd=SKY_G.c.f+sf;U.fd.value=fd;scene.fog.density=fd}}
const LAMK=SM_({color:'#fff3c8',emissive:new THREE.Color(1,.68,.34),emissiveIntensity:0});const S2={x:1e9,z:0,q:620},hav=new THREE.Group(),PL=Array.from({length:touch?3:6},()=>{const l=new THREE.PointLight(0xffc68c,29,34,1.9);l.visible=false;scene.add(l);return l});scene.add(hav);let LP=[];
function gunes(cx,sy,cz){const q=95*2/sun.shadow.mapSize.x*8;sun.target.position.set(Math.round(cx/q)*q,Math.round(sy),Math.round(cz/q)*q);sun.position.copy(sun.target.position).addScaledVector(U.sd.value,320);
 {const q2=S.mode==='ride'?620:touch?1100:Math.min(1750,Math.max(700,620+(cam.position.y-sy)*5.5)|0),a=sun2.shadow.camera;if(Math.abs(q2-S2.q)>S2.q*.12){S2.q=q2;a.left=a.bottom=-q2;a.right=a.top=q2;a.updateProjectionMatrix();sun2.shadow.normalBias=1.6*q2/620;S2.x=1e9}}
 if(S.mode!=='ride'){const k=S2.q*.55;cx+=Math.sin(S.h+(S.ly||0))*k;cz-=Math.cos(S.h+(S.ly||0))*k}
 if(!sun.shadow.needsUpdate&&sun2.castShadow&&Math.hypot(cx-S2.x,cz-S2.z)>S2.q*.18){S2.x=cx;S2.z=cz;sun2.target.position.set(cx,sy,cz);sun2.position.copy(sun2.target.position).addScaledVector(U.sd.value,2600);sun2.shadow.needsUpdate=true}}

/* ---- bisiklet ve sürücü ---- */
const bike=new THREE.Group(),lean=new THREE.Group(),rider=new THREE.Group(),bar=new THREE.Group();bike.add(lean);lean.add(rider,bar);
const lam=c=>SM_({color:c}),mB=SM_({color:'#8c1a3a',roughness:.28,metalness:.35}),mK=SM_({color:'#19191c',roughness:.72}),mS=SM_({color:'#d2d6d9',roughness:.24,metalness:1}),mM=lam('#5fb4dc'),mT=lam('#d9a27c'),mJ=lam('#2c3b52');
const tube=(p,a,b,r,m)=>{const d=V3().subVectors(b,a),o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,1,8),m);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(V3(0,1,0),d.clone().normalize());o.scale.y=d.length();o.castShadow=true;p.add(o);return o};
const setTube=(o,a,b)=>{const d=V3().subVectors(b,a);o.position.copy(a).addScaledVector(d,.5);o.scale.y=d.length();o.quaternion.setFromUnitVectors(V3(0,1,0),d.normalize())};
const wheel=()=>{const g=new THREE.Group(),t=new THREE.Mesh(new THREE.TorusGeometry(.33,.024,8,30),mK),r=new THREE.Mesh(new THREE.TorusGeometry(.3,.012,6,30),mS);t.castShadow=true;g.add(t,r);for(let i=0;i<9;i++){const a=i*.698;tube(g,V3(0,0,0),V3(Math.cos(a)*.3,Math.sin(a)*.3,0),.0035,mS).castShadow=false}const o=new THREE.Group();g.rotation.y=Math.PI/2;o.add(g);o.sp=g;return o};
const wB=wheel(),wF=wheel();wB.position.set(0,.355,.5);wF.position.set(0,.355,-.12);lean.add(wB);
{const bb=V3(0,.3,.08),se=V3(0,.86,.24),hd=V3(0,.86,-.4),h2_=V3(0,.72,-.44);tube(lean,bb,se,.018,mB);tube(lean,bb,h2_,.022,mB);tube(lean,V3(0,.78,.22),hd,.018,mB);for(const s of[-.05,.05]){tube(lean,V3(s,.3,.08),V3(s,.355,.5),.011,mB);tube(lean,V3(s*.6,.78,.22),V3(s,.355,.5),.009,mB)}const sd=new THREE.Mesh(new THREE.BoxGeometry(.15,.05,.27),mK);sd.position.set(0,.862,.262);lean.add(sd);tube(lean,V3(0,.68,-.445),V3(0,.93,-.38),.024,mB);
 bar.position.set(0,0,-.44);for(const s of[-.055,.055])tube(bar,V3(s,.355,-.12),V3(s*.6,.72,0),.012,mB);tube(bar,V3(0,.7,0),V3(0,1.03,.09),.014,mS);tube(bar,V3(-.28,1.05,.1),V3(.28,1.05,.1),.013,mS);for(const s of[-1,1]){tube(bar,V3(.2*s,1.05,.1),V3(.34*s,1.05,.108),.017,mK);tube(bar,V3(.19*s,1.045,.08),V3(.29*s,1.02,.02),.006,mS)}const bl=new THREE.Mesh(new THREE.SphereGeometry(.03,12,8),lam('#d9b04a'));bl.position.set(-.13,1.08,.1);bar.add(bl);const lp=new THREE.Mesh(new THREE.CylinderGeometry(.04,.03,.07,10).rotateX(1.57),mK);lp.position.set(0,.97,-.02);bar.add(lp,wF);
 const bk=new THREE.Mesh(new THREE.BoxGeometry(.32,.2,.22),lam('#a87b4a'));bk.position.set(0,.88,-.17);bar.add(bk);const lv=new THREE.Mesh(new THREE.IcosahedronGeometry(.09,1),lam('#4f8a3c'));lv.position.set(.06,1,-.17);const ek=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8).scale(1.2,.6,1),lam('#c98a45'));ek.position.set(-.06,.99,-.16);bar.add(lv,ek);ViraCoast.basket(bar,[bk,lv,ek])}
const tireSpray=ViraCoast.spray(scene,wB,touch?40:72);
const crank=new THREE.Group();crank.position.set(0,.3,.08);lean.add(crank);crank.add(new THREE.Mesh(new THREE.TorusGeometry(.09,.012,6,20).rotateY(1.57),mS));tube(crank,V3(.08,0,0),V3(.08,.17,0),.01,mS);tube(crank,V3(-.08,0,0),V3(-.08,-.17,0),.01,mS);
const hip=[V3(.1,1.02,.24),V3(-.1,1.02,.24)],legs=[0,1].map(i=>[tube(rider,V3(),V3(0,1,0),.075,mJ),tube(rider,V3(),V3(0,1,0),.055,mJ),rider.add(new THREE.Mesh(new THREE.BoxGeometry(.09,.07,.25),mK)).children.at(-1)]);
{tube(rider,V3(0,1,.25),V3(0,1.5,.02),.15,mB).scale.x=1.12;tube(rider,V3(0,1.16,.175),V3(0,1.27,.122),.157,mM).scale.x=1.12;for(const s of[-1,1]){const sh=V3(.19*s,1.46,.02),el=V3(.27*s,1.22,-.14),ha=V3(.3*s,1.07,-.24);tube(rider,sh,el,.05,mB);tube(rider,el,ha,.038,mT)}tube(rider,V3(0,1.5,.02),V3(0,1.62,-.03),.05,mT);const hd=new THREE.Mesh(new THREE.SphereGeometry(.115,16,12).scale(.92,1.12,1),mT);hd.position.set(0,1.7,-.05);const he=new THREE.Mesh(new THREE.SphereGeometry(.142,16,8,0,6.3,0,1.6).scale(.95,1,1.15),mM);he.position.set(0,1.73,-.035);hd.castShadow=he.castShadow=true;rider.add(hd,he);const bp=new THREE.Mesh(new THREE.BoxGeometry(.28,.36,.15),lam('#3a4a3a'));bp.position.set(0,1.32,.27);bp.rotation.x=-.42;bp.castShadow=true;rider.add(bp)}
{for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(.1,.024,.085),mK);p.castShadow=true;p.position.set(.125*s,.17*s,0);crank.add(p);bike['pd'+s]=p}}
rider.visible=false;MAN.off=()=>{rider.visible=true};loadMan(lean).then(()=>{poseMan(0,0,0,0,0,0)}).catch(()=>{rider.visible=true});
/* zincir: aktarıcı dişlisi, üst ve alt kol, arka dişli */
{const zk=SM_({color:'#4a4d50',roughness:.45,metalness:.8});for(const y of[.088,-.088])tube(lean,V3(.052,.3+y,.08),V3(.052,.355+y*.42,.5),.0055,zk);const a=new THREE.Mesh(new THREE.TorusGeometry(.037,.008,6,16).rotateY(1.57),zk);a.position.set(.052,.355,.5);lean.add(a)}
scene.add(bike);ANI.yukle().then(()=>{OYN.kur();return ANI.yukle2()}).then(()=>ANI.yukle3()).then(()=>DVN.yukle().catch(e=>console.warn(e))).then(()=>{setTimeout(()=>HRK.yukle(),TEL?9000:2500)}).catch(e=>console.warn('yürüyüş animasyonu yüklenemedi',e));

/* ---- durum ---- */
const S={x:L.meydan.p[0]-70,z:L.meydan.p[1]+20,y:0,v:0,h:-1.45,st:0,pitch:0,ped:0,mode:'intro',cam:0,auto:null,ly:0,lp:0,fx:0,fy:0,fz:0,dist:0},key={};
let seen=[];try{seen=JSON.parse(localStorage.getItem('trabzon-damga')||'[]')}catch(e){}
const near2=(x,z,y)=>{let b=null,m=1e9;RD.forEach((r,ri)=>{for(let i=0;i<r.p.length;i++){const d=Math.hypot(r.p[i][0]-x,r.p[i][1]-z);if(d<m){m=d;b=[ri,i]}}});return b};
function place(x,z,face){if(VHC.tasi(x,z)){OYN.bo=null;cp.set(S.x=VHC.ak.x,S.y=ground(VHC.ak.x,VHC.ak.z),S.z=VHC.ak.z).add(V3(-Math.sin(VHC.ak.h)*6,3,Math.cos(VHC.ak.h)*6));S.h=VHC.ak.h;S.ly=S.lp=0;return}OYN.sifirla();setTimeout(()=>OYN.tas&&OYN.yerles(),0);if(z>2e4&&z<5e4){suPlace();return}const[ri,i]=near2(x,z),r=RD[ri],q=r.p[i],t=r.tan[i];let h=Math.atan2(t[0],-t[1]),dr=1;if(face&&t[0]*(face[0]-q[0])+t[1]*(face[1]-q[1])<0){h+=Math.PI;dr=-1}const side=(r.t==='main'?7:r.t==='street'?r.w*.27:0)*dr;S.x=q[0]-t[1]*side;S.z=q[1]+t[0]*side;S.h=h;S.v=0;S.y=ground(S.x,S.z);S.auto=null;$('tAuto').setAttribute('aria-pressed',false);S.ly=S.lp=0;cp.set(S.x-Math.sin(h)*6,S.y+3,S.z+Math.cos(h)*6)}
const cp=V3(),ct=V3();

/* ---- trafik ve yayalar ---- */
const joinG=gs=>{const o=new THREE.BufferGeometry();for(const[k,s]of[['position',3],['normal',3],['color',3]])o.setAttribute(k,new THREE.Float32BufferAttribute(gs.flatMap(g=>[...g.attributes[k].array]),s));return o};
const bx=(w,h,d,x,y,z,c)=>{const g=new THREE.BoxGeometry(w,h,d).translate(x,y,z).toNonIndexed(),q=rgb(c),a=[];for(let i=0;i<36;i++)a.push(...q);g.setAttribute('color',new THREE.Float32BufferAttribute(a,3));return g};
const wh=(w,z)=>[-1,1].flatMap(s=>[-1,1].map(k=>bx(.2,.62,.62,s*w,.31,k*z,'#15151a')));
const arac=ps=>{const P=[],N=[],C=[],A=[];for(const[g0,c,r]of ps){const g=g0.index?g0.toNonIndexed():g0,q=rgb(c);P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++){C.push(...q);A.push(r)}}const o=new THREE.BufferGeometry();for(const[k,v,s]of[['position',P,3],['normal',N,3],['color',C,3],['aR',A,1]])o.setAttribute(k,new THREE.Float32BufferAttribute(v,s));return o};
const prof=(w,pts,b=.05)=>{const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(...p)));return new THREE.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:true,bevelSize:b*.8,bevelThickness:b,bevelSegments:2,steps:1}).translate(0,0,-w/2+b).rotateY(Math.PI/2)};
const B_=(w,h,d,x,y,z)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z),teker=(X,Zs,r=.32)=>Zs.flatMap(z=>[-1,1].flatMap(s=>[[new THREE.CylinderGeometry(r+.055,r+.055,.05,20).rotateZ(1.5708).translate(s*(X+.075),r+.02,z),'#08080a',.95],[new THREE.CylinderGeometry(r,r,.21,20).rotateZ(1.5708).translate(s*(X+.005),r,z),'#141416',.9],[new THREE.CylinderGeometry(r*.64,r*.64,.03,14).rotateZ(1.5708).translate(s*(X+.12),r,z),'#a9adb0',.3],[new THREE.CylinderGeometry(r*.2,r*.2,.05,8).rotateZ(1.5708).translate(s*(X+.125),r,z),'#3a3c3e',.5]]));
const _on=touch?[44,30,18][HFF.k]:104,_oty=i=>OTOD[(i*7)%24],cars=filo(OTO,_on,scene,OTO.map((_,q)=>{let n=0;for(let i=0;i<_on;i++)if(_oty(i)===q)n++;return n})),dol=filo(['minibus'],touch?14:24,scene),per=yayalar(touch?[70,45,25][HFF.k]:180);scene.add(per);per.a=[];const CC=['#f4f4f2','#c9cccf','#1d1f22','#7c1420','#1f4a78','#7d8387','#e2b32c','#eeece6','#34383c','#a9aeb2','#5a1a22','#2d5f55'],PC=['#7a1632','#5fa9cf','#2d6b46','#d9c7a3','#39465c','#b5583a','#6b5a86','#e8e4da','#1f1f25'];
for(const o of[cars,dol,per])for(let i=0,n=o.count;i<n;i++){o.a.push({r:null,L:o===dol?5.95:Math.max(4.4,ARC[OTO[_oty(i)]].L),tip:i%12,ty:o===cars?_oty(i):0,j:i,wa:0,c:new THREE.Color(o===dol?'#f4f4f2':CC[(i*7+(i>>2))%CC.length])})}
insanlarYukle(scene);
const parkKur=()=>{};
const mm=new THREE.Matrix4,qq=new THREE.Quaternion,ee=new THREE.Euler(0,0,0,'YXZ'),sc1=V3(1,1,1),vv=V3();
/* yol ağırlıkları: büyük caddeler kalabalık, ara sokaklar sakin; yayalar çarşı ve caddelerde yoğun */
const agr=(r,k)=>r.kan===1||r.kan===2&&k||r.yaya&&!k?0:k?(r.t==='main'?0:r.t==='walk'?5:r.t==='bridge'?3:r.t==='bike'?1.5:r.w>=13?3:r.t==='street'?1.7:.7):(r.t==='walk'||r.t==='bridge'||r.t==='bike'?0:r.t==='main'?12:r.w>=13?10:r.w>=10?7:r.t==='street'?1.5:.14);
const RNG=[[130,400,470],[55,230,265]],HV=[null,null],YN=[cars.a.concat(dol.a),per.a];let HX=1e9,HZ=1e9,UZ=true;
/* çevredeki bütün yol parçaları: doğuş noktası bunlardan rastgele seçilir */
function havuz(){HX=S.x;HZ=S.z;for(const k of[0,1]){const h=HV[k]={r:[],i:[],w:[],t:0},R=RNG[k][1];for(const r of[...RD,KNB.R,ALT.R,VYD.Rr,GNT.Rr,...GNP.hat()]){const a=agr(r,k);if(!a)continue;const K=r.kt_&&r.kt_[4]===r.p.length?r.kt_:r.kt_=(()=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const q of r.p){if(q[0]<a)a=q[0];if(q[0]>b)b=q[0];if(q[1]<c)c=q[1];if(q[1]>d)d=q[1]}return[a,b,c,d,r.p.length]})();if(HX<K[0]-R-90||HX>K[1]+R+90||HZ<K[2]-R-90||HZ>K[3]+R+90)continue;const n=r.p.length-1;for(let i=0;i<n;i++){const d=Math.hypot(r.p[i][0]-HX,r.p[i][1]-HZ);if(d<R+90){h.r.push(r);h.i.push(i);h.t+=a*r.st;h.w.push(h.t);h.l=(h.l||0)+r.st*(k||a>1?1.1:.25)}}}}}
const yayaO=r=>r.t==='walk'||r.t==='bridge'?(Math.random()-.5)*.86*r.w:(Math.random()<.5?-1:1)*(r.w/2+.7+Math.random()*.9),aracO=r=>r.ow?(Math.random()<.5?-1:1)*(r.w>=8.4?r.w/4:0):r.t==='main'?(Math.random()<.5?4.2:8):r.w/4;
function spawn(c,kind,far){const h=HV[kind],lo=far?(kind?6:16):RNG[kind][0],hi=RNG[kind][1],ara=kind?9:17;c.r=null;if(!h.t)return;for(let q=0;q<14;q++){const v=Math.random()*h.t;let a=0,b=h.w.length-1;while(a<b){const m=a+b>>1;h.w[m]<v?a=m+1:b=m}const r=h.r[a],s=(h.i[a]+Math.random())*r.st,d=!kind&&r.ow||(Math.random()<.5?1:-1),o=kind?yayaO(r):aracO(r),T=r.tan[h.i[a]],p=r.p[h.i[a]],u=s-h.i[a]*r.st,x=p[0]+T[0]*u-T[1]*o*d,z=p[1]+T[1]*u+T[0]*o*d,D=Math.hypot(x-S.x,z-S.z);if(D<lo||D>hi)continue;if(YN[kind].some(e=>e.r&&e!==c&&Math.abs(e.x-x)<ara&&Math.abs(e.z-z)<ara))continue;
  if(!kind){const L=(r.p.length-1)*r.st,k=d>0?L-s:s;if(k<ucPay(r,d>0)+2||r.p.length<4)continue}const hd=Math.atan2(T[0]*d,-T[1]*d),gy=ground(x,z);if(TRF.aracDolu(x,z,gy,kind?.45:TRF.hx(c)+.18,kind?.45:c.L/2+1.4,hd,c,null))continue;Object.assign(c,{r,s,d,o,x,z,eg:null,jx:0,jz:0,h:hd,bk:0,v:kind?.85+Math.random()*.7:hiz(r),ph:Math.random()*8,gy});c.hh=c.h;c.cv=c.v;c.ax=x;c.az=z;if(!kind){c.gx=x;c.gz=z}c.adim=c.ph%1;c.mola=9+c.ph*4;c.tep=0;return}}
const hiz=r=>r.t==='main'?14+Math.random()*6:r.w>=13?9+Math.random()*4:(r.t==='lane'?4:7)+Math.random()*3;
/* yol bitince kavşaktaki başka bir yola geç; yoksa geri dön */
/* araç dönüşü: yolun ucuna, karşı yolun kenarına gelmeden Bezier eğrisine girer; sağ şeride katılır, orta refüjü ve kaldırımı kesmez */
const ucPay=(r,e)=>{const k=e?'ub':'ua';if(r[k]!==undefined)return r[k];const p=e?r.p.at(-1):r.p[0];let m=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const s of RH.get(rk(p[0]+a*RC,p[1]+b*RC))||[]){const q=RD[s[2]];if(q===r||!agr(q,0))continue;if(Math.hypot(s[0]-p[0],s[1]-p[1])<q.w/2+2.5)m=Math.max(m,q.w/2)}return r[k]=m?Math.min(m+2.6,r.p.length*r.st*.4):2.5},
 ucYak=c=>{const L=(c.r.p.length-1)*c.r.st;return(c.d>0?L-c.s:c.s)-ucPay(c.r,c.d>0)};
function donus(c){const r0=c.r,e=c.d>0?r0.p.at(-1):r0.p[0],h=c.h,fx=Math.sin(h),fz=-Math.cos(h),L_=[];let W=0;const dene=(r,i,d)=>{if(r.ow&&d!==r.ow)return;const N=r.p.length-1,ic=i*r.st,ug=r===r0?5:Math.max(5.5,r0.w/2+4),s=ic+d*ug;if(s<1||s>N*r.st-1)return;const u=s/r.st,k=Math.min(N-1,u|0),f=u-k,T=r.tan[k],a=r.p[k],b=r.p[k+1],o=aracO(r),x=lerp(a[0],b[0],f)-T[1]*o*d,z=lerp(a[1],b[1],f)+T[0]*o*d,tx=T[0]*d,tz=T[1]*d,dx=x-c.x,dz=z-c.z,l=Math.hypot(dx,dz);if(l<3||l>38)return;const on=(dx*fx+dz*fz)/l,ka=tx*fx+tz*fz;if(r!==r0&&(on<-.05||ka<-.75))return;
   // geniş, refüjlü yolda yalnız yakın taraftaki şeritlere katıl
   if(r.t==='main'&&Math.abs(ka)<.85){const A=r.p[Math.min(i,N)],yn=(c.x-A[0])*-T[1]+(c.z-A[1])*T[0];if(yn*d<0)return}
   const w=agr(r,0)*(ka>.7?1.6:1)*(r===r0?.001:1);W+=w;L_.push([W,r,s,d,o,x,z,Math.atan2(tx,-tz),l])};
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const s of RH.get(rk(e[0]+a*RC,e[1]+b*RC))||[]){const r=RD[s[2]];if(r===r0||!agr(r,0)||Math.hypot(s[0]-e[0],s[1]-e[1])>r.w/2+3.5)continue;let i=s[3];const q=r.p[i];if(L_.some(v=>v[1]===r&&Math.abs(v[2]-i*r.st)<14))continue;for(const d of[1,-1])dene(r,i,d)}
 if(!L_.length){dene(r0,c.d>0?r0.p.length-1-Math.ceil((ucPay(r0,1)+1)/r0.st):Math.ceil((ucPay(r0,0)+1)/r0.st),-c.d)}
 if(!L_.length){c.r=null;return}const q=Math.random()*W,v=L_.find(v=>v[0]>=q)||L_[0],k=v[8]*(Math.cos(v[7]-h)<-.5?.9:.42);c.eg={a:[c.x,c.z],b:[c.x+fx*k,c.z+fz*k],c:[v[5]-Math.sin(v[7])*k,v[6]+Math.cos(v[7])*k],e:[v[5],v[6]],l:v[8]*1.18,t:0};c.r=v[1];c.s=v[2];c.d=v[3];c.o=v[4];c.v=hiz(v[1])}
function egriGit(c,ds){const g=c.eg;g.t+=ds/g.l;const t=Math.min(1,g.t),u=1-t,P=i=>u*u*u*g.a[i]+3*u*u*t*g.b[i]+3*u*t*t*g.c[i]+t*t*t*g.e[i],D=i=>u*u*(g.b[i]-g.a[i])+2*u*t*(g.c[i]-g.b[i])+t*t*(g.e[i]-g.c[i]);c.x=P(0);c.z=P(1);c.h=Math.atan2(D(0),-D(1));if(g.t>=1){c.eg=null;yer(c)}}
function kavsak(c,kind){const L_=[],r0=c.r;let W=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const s of RH.get(rk(c.x+a*RC,c.z+b*RC))||[]){const r=RD[s[2]],w=agr(r,kind);if(r===r0||!w||Math.hypot(s[0]-c.x,s[1]-c.z)>r.w/2+r0.w/2+3)continue;W+=w;L_.push([r,s[3],W])}
 const x=c.x,z=c.z;if(L_.length){const q=Math.random()*W,e=L_.find(e=>e[2]>=q),r=e[0],N=r.p.length-1,k=Math.min(e[1],N-1);let d=k<2?1:k>N-3?-1:0;if(!d){const T=r.tan[k],g=T[0]*Math.sin(c.h)-T[1]*Math.cos(c.h);d=Math.abs(g)>.35?Math.sign(g):Math.random()<.5?1:-1}if(!kind&&r.ow)d=r.ow;c.r=r;c.s=clamp(k*r.st,.01,N*r.st-.01);c.d=d;c.o=kind?yayaO(r):aracO(r);if(!kind)c.v=hiz(r)}else{c.d*=-1;if(kind)c.o*=-1}return[x,z]}
const yer=c=>{const r=c.r,N=r.p.length-1,u=clamp(c.s/r.st,0,N-.001),k=u|0,f=u-k,a=r.p[k],b=r.p[k+1],T=r.tan[k],e=c.o*c.d;c.x=lerp(a[0],b[0],f)-T[1]*e;c.z=lerp(a[1],b[1],f)+T[0]*e;c.h=Math.atan2(T[0]*c.d,-T[1]*c.d)};
/* v20: yakınlık araması için uzamsal karma ızgara (yayalar 5 m hücre, araçlar 45 m hücre). Eskiden her yaya bütün yayalara (180x180),
   her araç bütün araçlara (128x128) bakıyordu; şimdi yalnız çevresindeki 9 hücreye bakılır. Adaylar eski dizi sırasıyla gezilir,
   kararlar aynı kalır. Bu karede yeri payından çok değişen (doğan, kavşakta atlayan) ajanlar ayrıca listelenir. */
class Izg20{constructor(H,pay,g){this.H=H;this.pay=pay;this.g=g;this.h=new Int32Array(1024).fill(-1);this.nx=new Int32Array(256);this.gx=new Float32Array(256);this.gz=new Float32Array(256);this.ig=new Uint8Array(256);this.im=new Uint8Array(256);this.mv=new Int32Array(256);this.mn=0;this.b=new Int32Array(528);this.A=null}
 k(x,z){return(x*73856093^z*19349663)&1023}
 x(e){return this.g?e.gx??e.x:e.x}z(e){return this.g?e.gz??e.z:e.z}
 kur(A){const n=A.length;this.A=A;if(this.nx.length<n){const m=n*2;this.nx=new Int32Array(m);this.gx=new Float32Array(m);this.gz=new Float32Array(m);this.ig=new Uint8Array(m);this.im=new Uint8Array(m);this.mv=new Int32Array(m);this.b=new Int32Array(m*2+16)}
  this.h.fill(-1);this.mn=0;this.im.fill(0);for(let j=n-1;j>=0;j--){const e=A[j],x=this.x(e),z=this.z(e);this.gx[j]=x;this.gz[j]=z;this.ig[j]=0;if(!e.r)continue;this.ig[j]=1;const q=this.k(Math.floor(x/this.H),Math.floor(z/this.H));this.nx[j]=this.h[q];this.h[q]=j}}
 son(c,j){if(!c.r||this.im[j])return;if(!this.ig[j]||Math.abs(this.x(c)-this.gx[j])>this.pay||Math.abs(this.z(c)-this.gz[j])>this.pay){this.im[j]=1;this.mv[this.mn++]=j}}
 sor(x,z){const b=this.b,X=Math.floor(x/this.H),Z=Math.floor(z/this.H);let n=0;for(let a=-1;a<=1;a++)for(let d=-1;d<=1;d++)for(let j=this.h[this.k(X+a,Z+d)];j>=0;j=this.nx[j])b[n++]=j;
  for(let q=0;q<this.mn;q++)b[n++]=this.mv[q];
  for(let i=1;i<n;i++){const v=b[i];let j=i-1;while(j>=0&&b[j]>v){b[j+1]=b[j];j--}b[j+1]=v}
  let m=0;for(let i=0;i<n;i++)if(!m||b[i]!==b[m-1])b[m++]=b[i];return m}}
const YGR=new Izg20(5,.9,0),ARG=new Izg20(45,4.5,1);
const _FPO=[cars,dol,per],_TRK_T=OTO;
function traffic(dt,t){TRF.dk=NaN;TRF.kr=(TRF.kr||0)+1;adamBas();SFR.bas();TGL.bas();for(let q=0;q<2;q++){const A_=_FPO[q].ALL;for(let j=0;j<A_.length;j++)A_[j].k=0}TRC.sif();SHL.tik();KNB.tik();VCT.tik(dt);OTM.tik(dt);const dxH=S.x-HX,dzH=S.z-HZ,zip2=dxH*dxH+dzH*dzH;if(zip2>4900){if(zip2>90000)UZ=true;havuz()}const cx=cam.position.x,cz=cam.position.z,fw=cam.getWorldDirection(vv),fx=fw.x,fz=fw.z,kir=inYz(S.x)&&ERD(S.x,S.z)<.3;
 ARG.kur(YN[0]);for(let oi=0;oi<3;oi++){const o=_FPO[oi],kind=oi===2?1:0,rur=kir?kind?16:o===dol?2:9:(HV[kind].l||0)/(kind?32:o===dol?190:48),A=YN[kind],R2=RNG[kind][2]*RNG[kind][2],of_=o===dol?cars.a.length:0,oa=o.a;let n=0;
 if(kind)YGR.kur(A);const B_=(c,i)=>{if(c.npc)return;const dSx=c.x-S.x,dSz=c.z-S.z,dS2=dSx*dSx+dSz*dSz;if(i>=rur&&(!kind||!c.r||dS2>4225)){c.r=null;return}if(!c.r||UZ||dS2>R2){spawn(c,kind,UZ);c.kc=0;if(!c.r)return}
  let sp=kind?KENT.tempo(c,dt):c.v;const sh=Math.sin(c.h),ch=Math.cos(c.h);
  if(kind){const yn_=YGR.sor(c.x,c.z),yb_=YGR.b;for(let q_=0;q_<yn_;q_++){const e=A[yb_[q_]];if(e===c||!e.r)continue;const dx=e.x-c.x,dz=e.z-c.z;if(dx>4||dx<-4||dz>4||dz<-4)continue;const f=dx*sh-dz*ch,l=dx*ch+dz*sh;if(f>0&&f<3.6&&Math.abs(l)<.95){if(e.d===c.d&&e.r===c.r&&f<2.6)sp=Math.min(sp,e.v*.75);const g=(l>0?-1:1)*dt*.55,y=c.o+g,m=c.r.t==='walk'||c.r.t==='bridge'?Math.abs(y)<c.r.w*.45:Math.abs(y)>c.r.w/2+.55&&Math.abs(y)<c.r.w/2+1.8;if(m)c.o=y}}sp=TRF.yayaBak(c,dt,sp)}
  else{
   sp=TRF.kacin(c,dt,sp);
   sp=TRF.hedef(c,sp,A,dt)}
  if(!kind&&(c.eg||ucYak(c)<c.cv*1.6+3))sp=Math.min(sp,c.eg?5.2:6.5);c.cv+=(sp-c.cv)*Math.min(1,dt*(sp<c.cv?(sp<.5?11:6):1.2));if(!kind&&sp===0&&c.cv<.22)c.cv=0;
  const ps=c.s,px=c.x,pz=c.z,ph=c.h,phh=c.hh,pkc=c.kc,pr=c.r,pd=c.d,po=c.o,peg=c.eg,pegt=peg?peg.t:0,pjx=c.jx,pjz=c.jz,pgx=c.gx,pgz=c.gz;
  if(!kind&&c.eg){egriGit(c,c.cv*dt)}else{c.s+=c.cv*dt*c.d;if(!kind&&ucYak(c)<=0){yer(c);donus(c);if(!c.r)return;if(!c.eg)yer(c)}else if(c.s<0||c.s>=(c.r.p.length-1)*c.r.st){c.s=clamp(c.s,0,(c.r.p.length-1)*c.r.st-.01);yer(c);const a=c.x+c.jx,b=c.z+c.jz;kavsak(c,kind);if(!kind&&agr(c.r,0)<1&&Math.random()<.8&&(a-cx)*(a-cx)+(b-cz)*(b-cz)>12100){c.r=null;return}yer(c);c.jx=a-c.x;c.jz=b-c.z}else yer(c)}
  if(!kind)TRF.savrul(c,dt);const kk=c.carp>clock?1:Math.exp(-dt*(kind?.9:1.1));c.jx*=kk;c.jz*=kk;if(kind){KENT.adim(c,dt);if(TRF.itYaya(c.ax,c.az,.34,c.gy??S.y,TRF._o)){c.ax=TRF._o[0];c.az=TRF._o[1];c.jx=c.ax-c.x;c.jz=c.az-c.z}}let dh=c.h-c.hh;dh=Math.atan2(Math.sin(dh),Math.cos(dh));c.hh+=dh*Math.min(1,dt*(kind?5:c.eg?12:5));let x=c.x+c.jx+(c.kc?ch*c.kc:0),z=c.z+c.jz+(c.kc?sh*c.kc:0);
  if(!kind){const cy=c.gy??ground(x,z);if(pgx!==undefined&&!(c.svx||c.svz)&&TRF.aracDolu(x,z,cy,TRF.hx(c)+.04,c.L/2+.10,c.hh,c,null)){c.s=ps;c.x=px;c.z=pz;c.h=ph;c.hh=phh;c.kc=pkc;c.r=pr;c.d=pd;c.o=po;c.jx=pjx;c.jz=pjz;if(peg){c.eg=peg;peg.t=pegt}else c.eg=null;c.cv=0;c.bk=(c.bk||0)+dt;x=pgx;z=pgz}c.gx=x;c.gz=z;if(c.bk>11&&((x-cx)*fx+(z-cz)*fz<-10||(x-cx)*(x-cx)+(z-cz)*(z-cz)>3025)){c.r=null;return}}
  const ux=x-cx,uz=z-cz,u2=ux*ux+uz*uz;if(ux*fx+uz*fz<-30){if(((TRF.kr+i)&15)===0)c.gy=c.r.kan===2&&!c.eg?c.r.yY(c):ground(x,z);return}const y=c.r.kan===2&&!c.eg?c.r.yY(c):ground(x,z),th=c.hh;c.gy=y;if(!kind&&u2<.64&&Math.abs(cam.position.y-(y+.9))<.9)return;
  if(kind){const an=Math.atan2(Math.sin(th),-Math.cos(th)),fz_=c.adim*8%8;if(u2<196)son.iz(c,x,y,z,th,1);if(u2<ADR*ADR&&adamKoy(c.tip,x,y,z,an,fz_))return;o.iY.setXYZ(n,c.tip,an,fz_);o.setMatrixAt(n++,mm.makeTranslation(x,y,z));return}
  const X=Math.sin(th)*2,Z=Math.cos(th)*2;if(u2<16900||((TRF.kr+i)&7)===0)c.eg_=c.r.kan===2&&!c.eg?Math.atan2(c.r.yY({s:c.s+2*c.d})-c.r.yY({s:c.s-2*c.d}),4):Math.atan2(ground(x+X,z-Z)-ground(x-X,z+Z),4);if(u2<4200)TGL.koy(x,y,z,c.eg_||0,th,c.L||4.5);son.iz(c,x,y,z,th);if(c.tr&&TRC.koy(c,x,y,z,th,u2,dt))return;ee.set(c.eg_||0,-th,0);const m_=(u2<1156?o.M:o.U)[c.ty],k_=m_.k++;c.wa=(c.wa-c.cv*dt/m_.r)%6.2832;TRF.yay(c,dt);m_.setColorAt(k_,c.c);m_.setMatrixAt(k_,mm.compose(vv.set(x,y,z),qq.setFromEuler(ee),sc1));m_.iS.setXYZW(k_,c.wa,c.y1||0,c.y2||0,(c.y3||0)+(SFR.koy(c,o===dol?'minibus':_TRK_T[c.ty],u2,mm)?SFR.TUR:0));if(c.ek)TRC.ust(c,mm)};
 for(let i=0;i<oa.length;i++){const c=oa[i];B_(c,i);if(kind)YGR.son(c,i);else ARG.son(c,i+of_)}
 if(kind){const pv=o.count;o.count=n;o.visible=n>0;if(n||pv){o.instanceMatrix.needsUpdate=true;o.iY.needsUpdate=true}}
 else{const A_=o.ALL;for(let j=0;j<A_.length;j++){const m=A_[j],pv=m.count,k=m.k;m.count=k;m.visible=k>0;if(m._cam)m._cam.visible=k>0;if(k||pv)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=m.iS.needsUpdate=true}}}TRC.bit();adamBit();SFR.bit();TGL.bit();UZ=false}

/* ---- ses ---- */

/* ---- sürüş ---- */
function autoSteer(){if(S.z>2e4&&S.z<5e4)return suOto();let A=S.auto;if(!A){const n=nearRoad(S.x,S.z,3);if(!n.o)return 0;const r=RD[n.o[2]],t=r.tan[n.o[3]];A=S.auto={ri:n.o[2],i:n.o[3],d:t[0]*Math.sin(S.h)-t[1]*Math.cos(S.h)>=0?1:-1}}
 let r=RD[A.ri],N=r.p.length;const L_=()=>Math.max(2,Math.round((6+S.v*.9)/r.st));let g=0;while(g++<40){const n=A.i+A.d;if(n<0||n>=N)break;const q=r.p[A.i],w=r.p[n];if(Math.hypot(w[0]-S.x,w[1]-S.z)<Math.hypot(q[0]-S.x,q[1]-S.z))A.i=n;else break}
 const left=A.d>0?N-1-A.i:A.i;if(left*r.st<7){const c=[];RD.forEach((q,ri)=>{if(ri===A.ri)return;let m=16+q.w/2,b=-1;q.p.forEach((p,i)=>{const d=Math.hypot(p[0]-S.x,p[1]-S.z);if(d<m){m=d;b=i}});if(b>=0)for(const d of[1,-1]){const rest=(d>0?q.p.length-1-b:b)*q.st;if(rest>25){const T=q.tan[b];c.push([ri,b,d,rest*.0004+(T[0]*Math.sin(S.h)-T[1]*Math.cos(S.h))*d+Math.random()*.7+(q.t==='bridge'?1:0)])}}});c.sort((a,b)=>b[3]-a[3]);if(c[0])A=S.auto={ri:c[0][0],i:c[0][1],d:c[0][2]};else A.d*=-1;r=RD[A.ri];N=r.p.length}
 const j=clamp(A.i+A.d*L_(),0,N-1),q=r.p[j],t=r.tan[j],o=(OSR.yan(r)-OSR.y)*A.d,x=q[0]-t[1]*o,z=q[1]+t[0]*o;let e=Math.atan2(x-S.x,-(z-S.z))-S.h;e=Math.atan2(Math.sin(e),Math.cos(e));return clamp(e*1.6,-1,1)}
function ride(dt){
 let gas=key.up?1:0,br=key.dn?1:0,st=(key.rt?1:0)-(key.lt?1:0);if(st||br){if(S.auto&&st)S.auto=null}
 if($('tAuto').getAttribute('aria-pressed')==='true'){if(!br)gas=.8;if(!st){st=autoSteer();if(Math.abs(st)>.7&&S.v>3.2){gas=0;br=S.v>6?.5:.15}}if(!key.up&&!br&&S.auto){const e=OSR.bis(dt)-S.v;gas=clamp(e*.9,0,.8);if(e<-.15){gas=0;br=clamp(-e*.55,.12,1)}}}else OSR.y=OSR.hy=0
 S.gas=gas;const zm=S.zemin=OYN.zemin(S.x,S.z),f=[Math.sin(S.h),-Math.cos(S.h)],sl=(ground(S.x+f[0]*1.2,S.z+f[1]*1.2,S.y+1)-ground(S.x-f[0]*1.2,S.z-f[1]*1.2,S.y+1))/2.4;
 S.pitch+=(Math.atan(sl)-S.pitch)*Math.min(1,dt*9);
 const sDrag=zm==='camur'?1.95:zm==='cimen'?.62:zm==='toprak'?.48:0;
 let acc=YOKUS.ivme(S.v,gas,br,S.pitch);
 if(S.v>.15&&sDrag>0)acc-=sDrag*(.45+S.v*.13);
 if(zm==='camur'&&br&&S.v>1.5)acc*=.68;
 /* durduktan sonra fren basılı kalırsa ayaklarla iterek geri geri gidilir */
 S.gt=key.dn&&S.v<=0?(S.gt||0)+dt:0;const geri=S.gt>.18;
 if(geri)S.v=Math.max(-1.45,S.v-dt*1.9);else if(S.v<0)S.v=Math.min(0,S.v+dt*(gas?5:3));else{S.v=clamp(S.v+acc*dt,0,zm==='camur'?11.5:zm==='cimen'?15.5:19);if(!gas&&S.v<.25&&acc<=0)S.v=0}
 S.gy=(S.gy||0)+((geri||S.v<-.05?1:0)-(S.gy||0))*(1-Math.exp(-dt*9));if(S.gy<.004)S.gy=0;S.gp=((S.gp||0)+Math.max(0,-S.v)*dt/.84)%1;
 const zEf=zm==='camur'?.34:zm==='cimen'?.12:zm==='toprak'?.10:0;
 S.efor=((S.efor||0)+(gas*clamp(S.pitch*4.5+zEf,0,1)-(S.efor||0))*(1-Math.exp(-dt*5)));
 const stM=zm==='camur'?.78:zm==='cimen'?.92:1;
 S.st+=(st-S.st)*Math.min(1,dt*(st?5*stM:8));
 const mudSlip=zm==='camur'&&S.v>1.2?Math.sin((S.zmT||0)*2.4)*.18*Math.min(1,S.v*.16)*(gas?.8+.6*Math.abs(S.st):.4):0;
 S.h+=(S.st*stM+mudSlip)*dt*(S.v<.6?S.v*1.4:1.75/(1+S.v*.085));
 let x=S.x+f[0]*S.v*dt,z=S.z+f[1]*S.v*dt;for(let k=0;k<2;k++){const p=hit(x,z,.5,S.y+.5);if(p){x+=p[0];z+=p[1];S.v*=.93}}{const p=hit(x+f[0]*.64,z+f[1]*.64,.26,S.y+.5);if(p){x+=p[0];z+=p[1];S.v*=.90}}if(S.v<0){const p=hit(x-f[0]*.66,z-f[1]*.66,.26,S.y+.5);if(p){x+=p[0];z+=p[1];S.v*=.5}}
 if(golD(x,z)>-.6&&!inIsk(x,z)){x=S.x;z=S.z;S.v*=.3}
 if(z>2e4){const p=z>5e4?MCK.sin(x,z):suSin(x,z);if(Math.hypot(p[0]-x,p[1]-z)>.02)S.v*=.97;x=p[0];z=p[1]}else if(rhIn(x,z)){if(rhSD(x,z)<7||Math.hypot(x-RH0[0],z-RH0[1])>900||rhW(x,z)>170){S.v*=.4;x=S.x;z=S.z}}else if(inland(x,z)<5&&!LIMY(x,z)||x<GX+250||x>GX+NX*G-250||z>GZ+NZ*G-250){S.v*=.5;if(inland(x,z)<5)z+=.3;else{x=S.x;z=S.z}}
 S.dist+=Math.hypot(x-S.x,z-S.z);S.x=x;S.z=z;const gy=ground(x,z,S.y+1);S.y+=(gy-S.y)*Math.min(1,dt*16);if(S.y<gy-.4)S.y=gy;
 S.zmT=(S.zmT||0)+Math.abs(S.v)*dt;const spF=clamp(Math.abs(S.v)/4.2,0,1),bAmp=zm==='camur'?.032:zm==='toprak'?.024:zm==='cimen'?.019:zm==='tas'?.011:.0025,bFq=zm==='tas'?13:zm==='toprak'?7.5:zm==='camur'?4.8:6.2;
 const bVal=spF*bAmp*(Math.sin(S.zmT*bFq)*.58+Math.sin(S.zmT*bFq*2.13+1.4)*.32+Math.cos(S.zmT*bFq*.61)*.24);
 S.bumpImp=dt>0?clamp((bVal-(S.bump||0))/Math.max(dt,.016)*22,-14,16):0;S.bump=bVal;
 const bSink=zm==='camur'?.026:zm==='cimen'?.008:zm==='toprak'?.004:0;
 const bRut=(zm==='camur'?.052:zm==='toprak'?.024:zm==='cimen'?.018:0)*Math.sin(S.zmT*1.85)*spF;
 if((zm==='camur'||zm==='toprak'||zm==='cimen')&&Math.abs(S.v)>1.8&&(S.pfT=(S.pfT||0)-dt)<=0){S.pfT=zm==='camur'?.13:.22;SRS.puf(S.x-f[0]*.52,S.y+.08,S.z-f[1]*.52,-f[0]*S.v*.12,-f[1]*S.v*.12,zm==='camur'?.44:.34,zm==='camur'?3:zm==='cimen'?4:1)}
 if(gas)S.ped+=dt*(2.5+S.v*.55+S.efor*2.1)*Math.min(1,S.v*1.8);bike.position.set(S.x,S.y+bVal-bSink,S.z);bike.rotation.set(0,-S.h,0);lean.rotation.x=S.pitch+bVal*2.1;lean.rotation.z=-S.st*Math.min(.42,S.v*.035)+bRut;bar.rotation.y=-S.st*.38/(1+S.v*.12)+bRut*1.5;
 const w=S.v*dt/.355;wB.sp.rotation.z+=w;wF.sp.rotation.z+=w;crank.rotation.x=-S.ped;bike.pd1.rotation.x=bike['pd-1'].rotation.x=S.ped;S.tm=(S.tm||0)+dt;poseMan(S.ped,bar.rotation.y,S.v,S.tm,gas,clamp(-S.st*.35,-.4,.4)*(1-S.gy)+.62*S.gy,S.efor);
 if(rider.visible)for(let i=0;i<2;i++){const a=-S.ped+i*Math.PI,ft=V3(hip[i].x*1.05,.3+Math.cos(a)*.17+.06,.08+Math.sin(a)*.17),h=hip[i],d=V3().subVectors(ft,h),D=Math.min(d.length(),.88),A=.46,B=.45,c=clamp((A*A+D*D-B*B)/(2*A*D),-1,1),an=Math.acos(c),dir=d.normalize(),pr_=V3(0,-dir.z,dir.y);if(pr_.z>0)pr_.negate();const kn=h.clone().addScaledVector(dir,A*c).addScaledVector(pr_,A*Math.sin(an));setTube(legs[i][0],h,kn);setTube(legs[i][1],kn,ft);legs[i][2].position.set(ft.x,ft.y-.03,ft.z-.05)}}
function camera(dt,t){
 if(FOT.a&&FOT.kam(dt))return;
 if(S.mode==='ride'&&VHC.ak){VKM.kamera(dt);HSR.sars(cam);return}
 if(S.mode==='ride'&&Math.hypot(cp.x-S.x,cp.z-S.z)>60){cp.set(S.x-Math.sin(S.h)*5,S.y+2.4,S.z+Math.cos(S.h)*5);OYN.bo=null}
 if(S.mode==='ride'&&OYN.yaya()){OYN.kamera(dt);SLH.kamera(dt);KVG.sarsinti();return}
 if(S.mode==='intro'){const a=t*.045;cam.position.set(-900+Math.sin(a)*900,330+Math.sin(a*2)*50,-1750+Math.cos(a)*250);cam.lookAt(-300,60,350);return}
 if(S.mode==='dive'){S.k+=dt/7;const k=sm(0,1,Math.min(1,S.k||0)),a=S.k0||=cam.position.clone();const e=V3(S.x-Math.sin(S.h)*5.6,S.y+2.5,S.z+Math.cos(S.h)*5.6),m=S.dv?S.dv[0]:V3(380,240,-760);const q=(p,q1,r)=>(1-k)*(1-k)*p+2*k*(1-k)*q1+k*k*r;cam.position.set(q(a.x,m.x,e.x),q(a.y,m.y,e.y),q(a.z,m.z,e.z));const l=(S.dv?S.dv[1].clone():V3(-300,60,350)).lerp(V3(S.x,S.y+1.4,S.z),sm(0,.6,S.k));cam.lookAt(l);if(S.k>=1){S.mode='ride';cp.copy(cam.position);if(S.dv){toast(S.dv[2],S.dv[3]);S.dv=null}else toast('Meydan’dasın','Pedala bas, yön ver. Sağ üstteki haritadan istediğin yere geçebilirsin.')}return}
 if(S.mode==='fly'){S.h+=((key.rt?1:0)-(key.lt?1:0))*dt*.9;const sp=((key.up?1:0)-(key.dn?1:0))*85;S.fv=(S.fv||0)+(sp-(S.fv||0))*Math.min(1,dt*2);const h=S.h+S.ly,p=S.lp-.18;S.fx+=Math.sin(h)*Math.cos(p)*S.fv*dt;S.fz-=Math.cos(h)*Math.cos(p)*S.fv*dt;S.fy+=Math.sin(p)*S.fv*dt;if(S.z>5e4){const p=MCK.sin(S.fx,S.fz);S.fx=p[0];S.fz=p[1]}else if(S.z>2e4){S.fx=clamp(S.fx,-1300,1300);S.fz=clamp(S.fz,SUZ-1300,SUZ+1300)}else if(rhIn(S.x,S.z)){S.fx=clamp(S.fx,RH0[0]-900,RH0[0]+900);S.fz=clamp(S.fz,RH0[1]-900,RH0[1]+900)}else{S.fx=clamp(S.fx,GX+300,GX+NX*G-300);S.fz=clamp(S.fz,-3500,GZ+NZ*G-300)}S.fy=clamp(S.fy,Math.max(3,hAt(S.fx,S.fz)+4),S.z>5e4?2300:1100);cam.position.set(S.fx,S.fy,S.fz);cam.lookAt(S.fx+Math.sin(h)*Math.cos(p),S.fy+Math.sin(p),S.fz-Math.cos(h)*Math.cos(p));return}
 if(!drag&&S.v>1){S.ly*=1-Math.min(1,dt*1.6);S.lp*=1-Math.min(1,dt*1.6)}
 const h=S.h+S.ly;if(S.cam===1){const p=S.pitch*.7+S.lp;cam.position.set(S.x-Math.sin(S.h)*.34,S.y+1.72,S.z+Math.cos(S.h)*.34);cam.up.set(0,1,0);cam.lookAt(cam.position.x+Math.sin(h)*Math.cos(p-.3),cam.position.y+Math.sin(p-.3),cam.position.z-Math.cos(h)*Math.cos(p-.3));cam.rotateZ(-S.st*Math.min(.12,S.v*.012));return}
 const yakin=S.cam===0, hiz=clamp(Math.abs(S.v)/15,0,1);
 let D=(yakin?3.73+hiz*.24:11)*OYN.zm;
 const up=(yakin?2.31+hiz*.10:5)-S.lp*D*.8,sh=Math.sin(h),ch=Math.cos(h);
 D=Math.max(1.35,OYN.mesafe(D,sh,ch,up,dt));
 // Bisikletle birlikte ötele, sadece dönüş ve eğimi yumuşat.
 const takip=AKICI.bisiklet;
 if(yakin&&takip&&clock-takip.t<.12&&Math.hypot(S.x-takip.x,S.z-takip.z)<2.5){
  cp.x+=S.x-takip.x;cp.z+=S.z-takip.z
 }
 const kayit=AKICI.bisiklet??={};kayit.x=S.x;kayit.z=S.z;kayit.t=yakin?clock:-1;
 const tx=S.x-sh*D,tz=S.z+ch*D,ty=Math.max(ground(tx,tz,S.y+2)+.6,S.y+up);
 const k=1-Math.exp(-dt*(yakin?10:7));
 cp.x+=(tx-cp.x)*k;cp.z+=(tz-cp.z)*k;cp.y+=(ty-cp.y)*(1-Math.exp(-dt*8));
 cam.position.copy(cp);cam.up.set(0,1,0);
 const ileri=yakin?1.17:1.5;
 OYN.bak(S.x+Math.sin(S.h)*ileri,S.y+(yakin?1.1:1.35)+S.pitch*(yakin?.65:1),S.z-Math.cos(S.h)*ileri,dt,18) }

/* ---- arayüz ---- */
let toT;function toast(b,s){const t=$('toast');t.innerHTML='<b></b><span></span>';t.children[0].textContent=b;t.children[1].textContent=s;t.classList.remove('off');clearTimeout(toT);toT=setTimeout(()=>t.classList.add('off'),5200)}
const lbK=l=>{const e=document.createElement('div');e.className='lb';e.textContent=l.n.replace(/ \(.*/,'');e.hidden=true;$('labels').append(e);return e},lbYeni=i=>lbK(LM[i]),LB=LM.map(l=>lbK(l));
const LH={rahman:58,cobansapak:9,ipek:20,arkadas:16,radisson:46,kemik:30,sumela:34,tahtali:22,ktu:12,tru:12,yat:12,tesis:16,comlekci:24,star:46,coban:12,hanife:60,kpz:15,kal:22,zorlu:16,tsclub:12,tsclub2:12,lara:10,royal:10,simit:8,barikat:22,erdogdulisesi:17,ustgecit:9,ismetpasa:13,sera:16,seratesis:12,seradin:10,ylise:12,toki:26,restoran:12,cayocagi:8,tevfik:10,kanuni:9,yildizli:16,erdogdu:26,bedesten:20,ahievren:22,tabakhane:34,vadi:8,boztepe:12,ayasofya:30,stat:44,kosk:22,ortahisar:34,gulbahar:38,manastir:22,ktu:24,havalimani:26,liman:40,ganita:12,meydan:16};
function labels(){
 const c=[],used=[],max=S.mode==='fly'||S.mode==='dive'?4000:1500;
 for(const e of LB)if(e&&!e.hidden)e.hidden=true;
 if(S.mode==='ride'||MKZ.some(m=>m.ic&&m.d(cam.position.x,cam.position.z)>0))return;
 // Uzak noktalar için arazi yüksekliği ve kamera dönüşümü gerekmiyor.
  for(let i=0;i<LM.length;i++){
   const l=LM[i],x=l.p[0],z=l.p[1];
   if(Math.abs(z-cam.position.z)>8000)continue;
   const dx=x-cam.position.x,dz=z-cam.position.z;
   if(dx*dx+dz*dz>=max*max)continue;
   vv.set(x,Math.max(hAt(x,z),0)+(LH[l.id]||12),z);
   const d=vv.distanceTo(cam.position);
   if(d<=45||d>=max)continue;
   vv.project(cam);
   if(vv.z<1&&Math.abs(vv.x)<.92&&Math.abs(vv.y)<.85)c.push({i,d,x:vv.x,y:vv.y})
  }
 c.sort((a,b)=>a.d-b.d);
 for(const a of c){if(used.length>4)break;const X=(a.x+1)/2*innerWidth,Y=(1-a.y)/2*innerHeight;if(Y<345&&X>innerWidth-235||Y<75||X<330&&Y<150||used.some(u=>Math.abs(u[0]-X)<170&&Math.abs(u[1]-Y)<30))continue;used.push([X,Y]);const e=LB[a.i]??=lbYeni(a.i);e.hidden=false;e.style.transform=`translate(${X|0}px,${Y|0}px) translate(-50%,-100%)`}}
const mw=2580,mx0=P(41,39.5975)[0],mx1=P(41,39.812)[0],mz0=-1150,mz1=3300,ms=mw/(mx1-mx0),mhh=Math.round((mz1-mz0)*ms),base=document.createElement('canvas');base.width=mw;base.height=mhh;
function drawBase(){mini.y=(mini.y||0)+1;const g=base.getContext('2d'),X=x=>(x-mx0)*ms,Y=z=>(z-mz0)*ms,st=6,W=Math.ceil(mw/st),Hh=Math.ceil(mhh/st);for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const x=mx0+(i+.5)*st/ms,z=mz0+(j+.5)*st/ms,d=golD(x,z)>0?-1:inland(x,z);if(d<0)g.fillStyle='#3f86a6';else{const y=hAt(x,z),s=clamp((hAt(x-30,z-30)-hAt(x+30,z+30))*.012,-.16,.16),a=clamp(y/420,0,1);g.fillStyle=`rgb(${clamp(205-a*95+s*-240,0,255)|0},${clamp(212-a*45+s*-240,0,255)|0},${clamp(176-a*85+s*-240,0,255)|0})`}g.fillRect(i*st,j*st,st,st)}
 g.lineCap=g.lineJoin='round';for(const p of[1,0])for(const r of RD){g.beginPath();r.p.forEach((q,i)=>g[i?'lineTo':'moveTo'](X(q[0]),Y(q[1])));g.lineWidth=(r.t==='main'?8:r.t==='lane'?1.7:4.2)+(p?(r.t==='lane'?1:2.6):0);g.strokeStyle=p?'#6d5a55':r.t==='main'?'#f2b04c':r.t==='walk'||r.t==='bridge'?'#d8879c':'#fff';g.stroke()}g.beginPath();g.moveTo(X(RW[0][0]),Y(RW[0][1]));g.lineTo(X(RW[1][0]),Y(RW[1][1]));g.lineWidth=10;g.strokeStyle='#5a5f66';g.stroke()}
function big(){ATLAS.draw()}
function openMap(o){if(SEMT.kavga&&o)return toast('Önce geri çekil','R ile karşılaşmayı bitirebilirsin.');
 $('map').classList.toggle('off',!o);$('map').inert=!o;for(const k in key)key[k]=0;if(o)ATLAS.open();else{ATLAS.f.clear();ATLAS.dol=0}}
const STAND={radisson:[-64,-55],kemik:[-38,-56],boztepe:[3,22],ahievren:[-32,10],tahtali:[-20,3],ktu:[-42,-4],tru:[0,-24],ustgecit:[42,2],erdogdulisesi:[-29,-56],stat:[-98,-132]};
function go(l){if(SEMT.kavga)SEMT.bitir('ayril');if(l.p[1]>5e4){if(S.mode==='fly')fly();const g=BLG[l.bol||'macka'];return MCK.git([l.p[0],l.p[1]-g.Z],g.id)}if(l.id!=='sumela'&&S.mode==='ride'&&VHC.ak&&!VHC.ak.tekne&&OYN.d==='ARACTA'){place(l.p[0],l.p[1],l.p);openMap(false);traffic(0,0);vis(1);return}OYN.sifirla();if(S.mode==='fly'){S.fx=S.x;S.fz=S.z;fly()}if(l.id==='sumela'){suPlace();openMap(false);S.mode='dive';S.k=0;S.k0=new THREE.Vector3(SUW[0]+46,suH(SUW[0],SUW[1]+SUZ)+27,SUZ+SUW[1]+26);S.dv=[new THREE.Vector3(84,SFY+26,SUZ+80),new THREE.Vector3(4,SFY+2,SUZ-8),'Sümela Manastırı','Patikadan yukarı pedalla; su kemerini geçince avluya inersin.'];OYN.yerles();cam.position.copy(S.k0);vis(1);return}const IN={coban:[(x,z)=>CEV.W(x,z),CBE.y,[12.6,14.2],[8.4,6],[9.6,8.2,12.6],[12.5,9,17],[4.4,7.4,7.6]],radisson:[RDS.W,RDS.y,[-13,-46.8],[-15,-12],[70,30,-125],[20,15,-88],[-8,13,-4]],kemik:[KMH.W,KMH.y,[10,-27],[-14,-18.5],[62,26,-80],[22,14,-72],[-4,9,-14]],boztepe:[CBH.W,CBH.y,[-33,-21.1],[8,-22.2],[34,20,-62],[-30,8,-40],[-4,1,-12]],ahievren:[AEV.W,AEV.y,[-26,2.5],[-8,1.4],[-48,20,-34],[-38,8,-6],[-4,4,-2]]}[l.id]||shIN(l.id);if(IN){const[W,y0,a,e,...c]=IN,V=([x,y,z])=>{const q=W(x,z);return new THREE.Vector3(q[0],y0+y,q[1])},p=V([a[0],0,a[1]]),q=V([e[0],0,e[1]]);S.x=p.x;S.z=p.z;S.h=Math.atan2(q.x-p.x,-(q.z-p.z));S.v=0;S.y=ground(S.x,S.z);S.auto=null;$('tAuto').setAttribute('aria-pressed',false);S.ly=S.lp=0;openMap(false);S.mode='dive';S.k=0;S.k0=V(c[0]);S.dv=[V(c[1]),V(c[2]),l.n,l.s];OYN.yerles();cam.position.copy(S.k0);traffic(0,0);vis(1);return}const o=STAND[l.id]||[0,0];if(l.id==='meydan')ALAN19.basla();else place(l.p[0]+o[0],l.p[1]+o[1],l.geo?l.m:l.p);OYN.yerles();openMap(false);traffic(0,0);vis(1)}
function rhMini(g,x,z,s){const Q=q=>[(q[0]-x)/s,(q[1]-z)/s];g.fillStyle='#c9d1ae';g.beginPath();RHP.forEach((q,i)=>g[i?'lineTo':'moveTo'](...Q(q)));g.fill();g.lineCap=g.lineJoin='round';for(const p of[1,0])for(const r of RD){if(!rhIn(...r.p[0]))continue;g.beginPath();r.p.forEach((q,i)=>g[i?'lineTo':'moveTo'](...Q(q)));g.lineWidth=(r.t==='main'?5:2.6)+p*1.6;g.strokeStyle=p?'#6d5a55':r.t==='main'?'#f2b04c':'#fff';g.stroke()}}
const mg=$('mini').firstChild.getContext('2d');function mini(){const s=VHC.ak?3.3:4.6;mg.fillStyle='#3f86a6';mg.fillRect(0,0,208,208);const x=S.mode==='fly'?S.fx:S.x,z=S.mode==='fly'?S.fz:S.z;mg.save();mg.translate(104,104);mg.rotate(-S.h);if(z>5e4)MCK.mini(mg,x,z,s*.5);else if(z>2e4)suMini(mg,x,z,s*.28);else if(rhIn(x,z))rhMini(mg,x,z,s);else{const K=ROTA.karo('mini',x,z,s);mg.drawImage(K.c,(K.x-x)/s-280,(K.z-z)/s-280)}const yf=(X,Z)=>[(X-x)/s,(Z-z)/s];if(z<15e3&&S.mode==='ride')ROTA.cizgi(mg,yf,6);DLM.ciz(mg,yf,5,6);mg.fillStyle='#7a1632';mg.lineWidth=2;mg.strokeStyle='#fff';for(let i=0;i<LM.length;i++){const l=LM[i],lx=(l.p[0]-x)/s,lz=(l.p[1]-z)/s;if(lx>112||lx<-112||lz>112||lz<-112)continue;mg.beginPath();mg.arc(lx,lz,5,0,7);mg.fill();mg.stroke()}if(typeof CSEHIR!=='undefined'){const kp=CSEHIR.kazaNokta();if(kp){const kx=(kp[0]-x)/s,kz=(kp[1]-z)/s,d=Math.hypot(kx,kz),cl=d>92?92/d:1;mg.fillStyle=((clock*6|0)&1)?'#ff3232':'#3898ff';mg.strokeStyle='#fff';mg.lineWidth=2.5;mg.beginPath();mg.arc(kx*cl,kz*cl,6.5,0,7);mg.fill();mg.stroke()}}if(OYN.bis){mg.fillStyle='#ffd34a';mg.strokeStyle='#2a1218';mg.lineWidth=2.5;mg.beginPath();mg.arc((OYN.bis.x-x)/s,(OYN.bis.z-z)/s,6,0,7);mg.fill();mg.stroke()}mg.restore();if(z<15e3&&S.mode==='ride'){mg.save();mg.translate(104,104);ROTA.bayrak(mg,s,S.h,84);mg.restore()}mg.beginPath();mg.moveTo(104,88);mg.lineTo(115,117);mg.lineTo(104,110);mg.lineTo(93,117);mg.closePath();mg.fillStyle='#ffd34a';mg.fill();mg.lineWidth=3;mg.strokeStyle='#2a1218';mg.stroke()}
function fly(){if(SEMT.kavga)return;if(VHC.ak){toast('Önce in','Uçmak için araçtan in.');return}if(S.mode==='ride'){OYN.sifirla();S.mode='fly';S.fx=cam.position.x;S.fy=cam.position.y+45;S.fz=cam.position.z;S.fv=0;S.ly=S.lp=0;$('gas').textContent='İleri';$('br').textContent='Geri'}else if(S.mode==='fly'){place(S.fx,S.fz);S.mode='ride';OYN.yerles();$('gas').textContent='Pedal';$('br').textContent='Fren'}$('tFly').setAttribute('aria-pressed',S.mode==='fly');$('tFly').textContent=S.mode==='fly'?(OYN.yaya()?'Yere in':'Bisiklete in'):'Uç'}
const act={cam(){if(VHC.ak){VKM.deg();return}S.cam=(S.cam+1)%3;S.ly=S.lp=0},sky(){setSky(skyI+1,0,4.5)},auto(){const b=$('tAuto'),o=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',o);S.auto=null},snd:toggleSound,fly,map(){openMap($('map').classList.contains('off'))}};
$('tCam').onclick=act.cam;$('tSky').onclick=act.sky;$('tAuto').onclick=act.auto;$('tSnd').onclick=act.snd;$('tFly').onclick=fly;$('mini').onclick=act.map;$('mx').onclick=()=>openMap(false);
for(const[id,k]of[['lt','lt'],['rt','rt'],['gas','up'],['br','dn']]){const b=$(id),s=v=>e=>{e.preventDefault();key[k]=v;b.classList.toggle('on',!!v);if(v)try{b.setPointerCapture(e.pointerId)}catch(_){}};b.addEventListener('pointerdown',s(1));for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,s(0))}addEventListener('contextmenu',e=>e.preventDefault());
const KM={ArrowUp:'up',KeyW:'up',ArrowDown:'dn',KeyS:'dn',ArrowLeft:'lt',KeyA:'lt',ArrowRight:'rt',KeyD:'rt'};addEventListener('keydown',e=>{if(S.mode==='intro')return;if(!e.repeat&&(e.code==='F9'||e.code==='Backquote')&&typeof HILE!=='undefined'){e.preventDefault();HILE.ac();return}if(typeof HILE!=='undefined'&&HILE.acik){if(!e.repeat&&e.code==='Escape'){e.preventDefault();HILE.ac(false)}return}if(!$('map').classList.contains('off')){if(!e.repeat&&['Escape','KeyM'].includes(e.code))openMap(false);return}if(KM[e.code]){if(!DLG_.acik)key[KM[e.code]]=1;e.preventDefault()}else if(!e.repeat){if(DLG_.tus(e)){e.preventDefault();return}({KeyC:act.cam,KeyG:act.sky,KeyO:act.auto,KeyF:fly,KeyM:act.map,Escape:()=>openMap(false)})[e.code]?.();if(VHC.ak&&S.mode==='ride'){if(e.code==='Space'){key.el=1;e.preventDefault();return}if(e.code==='KeyH'){VSES.korna([S.x,S.y+1,S.z],VHC.ak.tekne?.45:VHC.ak.iki?1.35:1);return}if(e.code==='KeyL'){VHC.ak.far=VHC.ak.far?0:1;return}}if(e.code==='Space'&&(e.target.tagName!=='BUTTON'||OYN.yaya())){OYN.yaya()?ETK.zipla():bell();e.preventDefault()}}});addEventListener('keyup',e=>{if(KM[e.code])key[KM[e.code]]=0;if(e.code==='Space')key.el=0});addEventListener('blur',()=>{for(const k in key)key[k]=0});
let drag=null;$('c').addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),m:0};$('c').setPointerCapture(e.pointerId)});$('c').addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||e.pointerType==='mouse'&&SLH.el>=0&&S.mode==='ride')return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.m+=Math.abs(dx)+Math.abs(dy);if(S.mode==='fly'){S.h-=dx*.005;S.lp=clamp(S.lp+dy*.004,-1.1,.9)}else DVN.surukle(dx,dy,e.pointerType!=='mouse')});$('c').addEventListener('wheel',e=>{OYN.zm=clamp(OYN.zm*Math.exp(e.deltaY*.0009),.55,2);e.preventDefault()},{passive:false});for(const n of['pointerup','pointercancel'])$('c').addEventListener(n,()=>{if(drag&&drag.m<6&&performance.now()-drag.t<300&&!OYN.yaya()&&!VHC.ak)bell();drag=null});

/* ---- görünürlük ---- */
/* balkonlar: yaklaşınca gerçek döşeme ve korkuluk geometrisi */
const BC_=new Map(),BR_=touch?150:220;function balkonHazir(){for(const b of BREC){const k=Math.floor((b[0]+b[2])/200)*1000+Math.floor((b[1]+b[3])/200);let c=BC_.get(k);if(!c)BC_.set(k,c={a:[],x:(Math.floor((b[0]+b[2])/200)+.5)*100,z:(Math.floor((b[1]+b[3])/200)+.5)*100,g:null});c.a.push(b)}}
const bG=(()=>{const p=q=>{const g=q.map(a=>{const e=new THREE.BoxGeometry(a[0],a[1],a[2]).translate(a[3],a[4],a[5]);if(a[0]<.01&&a[1]>.5){const x=[...e.index.array];e.setIndex(a[5]>1?x.slice(24):x.slice(0,12))}return e.toNonIndexed()});const o=new THREE.BufferGeometry(),k=[];q.forEach((a,i)=>{for(let n=0;n<g[i].attributes.position.count;n++)k.push(...(a[6]||[1,1,1]))});o.setAttribute('position',new THREE.Float32BufferAttribute(g.flatMap(e=>[...e.attributes.position.array]),3));o.setAttribute('normal',new THREE.Float32BufferAttribute(g.flatMap(e=>[...e.attributes.normal.array]),3));o.setAttribute('color',new THREE.Float32BufferAttribute(k,3));return o},sl=[1,.16,1.1,0,-.08,.55,[.86,.84,.8]],G=[.10,.10,.11];
 return[p([sl,[1,.92,.09,0,.46,1.06],[.03,.92,1.1,-.485,.46,.55],[.03,.92,1.1,.485,.46,.55],[1.01,.05,.15,0,.94,1.06,[.9,.88,.84]]]),p([sl,[1,.05,.05,0,.95,1.06,G],[1,.03,.03,0,.1,1.06,G],[.012,.05,1.08,-.49,.95,.54,G],[.012,.05,1.08,.49,.95,.54,G],...Array.from({length:16},(_,i)=>[.007,.86,.02,-.49+i*.98/15,.52,1.06,G]),...[-1,1].flatMap(s=>[.3,.65].map(z=>[.007,.86,.02,s*.49,.52,z,G]))])]})();
function balkon(c){const L_=[[],[]];for(const[x0,z0,x1,z1,yg,fl,nx,nz,uo,U_,col,dk]of c.a){const l=Math.hypot(x1-x0,z1-z0),n=Math.round(U_),tx=(x1-x0)/l,tz=(z1-z0)/l,cw=l/n,ty=h2(x0|0,z0|0)<.55?0:1;for(let j=0;j<n;j++){const C=(uo+j)%4;let w=1;if(C<1||C>=3)continue;if(C>=1&&C<2&&j+1<n)w=2;else if(C>=2&&j>0)continue;const u=(j+w/2)*cw,x=x0+tx*u,z=z0+tz*u;if(hit(x+nx*1.6,z+nz*1.6,.35,yg+4))continue;
   const yd=dk?Math.max(hAt(x0,z0),hAt(x1,z1))+4.1:-99;for(let f=1;f<fl;f++)if(yg+3*f>yd)L_[ty].push([x,yg+3*f+.22,z,w*cw-.22,nx,nz,col])}}
 c.g=new THREE.Group();const M=new THREE.Matrix4,X=V3(),Z=V3(),Y=V3(0,1,0),K=new THREE.Color;L_.forEach((a,i)=>{if(!a.length)return;const o=new THREE.InstancedMesh(bG[i],MAT.col,a.length);a.forEach(([x,y,z,w,nx,nz,k],q)=>{X.set(nz,0,-nx);Z.set(nx,0,nz);M.makeBasis(X.multiplyScalar(w),Y,Z).setPosition(x,y,z);o.setMatrixAt(q,M);o.setColorAt(q,K.setRGB(...k).lerp(new THREE.Color(.8,.78,.74),h2(x|0,z|0)<.35?.75:.1))});o.castShadow=!i;o.receiveShadow=true;c.g.add(o)});try{kabartma(c)}catch(e){console.warn('kabartma',e)}scene.add(c.g)}
/* cephe kabartması (Meydan ve Uzun Sokak): kat silmesi, denizlik, pencere üstü, köşe taşı, taç silme, yağmur borusu, klima.
   Yerleri cephe dokusundaki (isik.js cepheTex) pencere ve silme çizgileriyle birebir: bölme 128 px = bir pencere aralığı, bir kat = 3 m. */
const KBR={us:null,R:330,W:45,g:(()=>{const g=new THREE.BoxGeometry(1,1,1).translate(0,.5,.5).toNonIndexed();g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));return g})(),
 bolge(x,z){if(!this.us){this.us=[];for(const r of RD)if(r.n==='Uzun Sokak')for(let i=1;i<r.p.length;i++)this.us.push([r.p[i-1],r.p[i]])}const m=L.meydan.p;if(Math.hypot(x-m[0],z-m[1])<this.R)return 1;for(const[a,b]of this.us)if(segDist(x,z,a,b)<this.W)return 1;return 0}};
function kabartma(c){if(touch&&HFF.k>=2)return;const A=[[],[]],K=new THREE.Color,T=new THREE.Color,CR=new THREE.Color(.95,.93,.88),az=!touch;
 for(const[x0,z0,x1,z1,yg,fl,nx,nz,uo,U_,col,dk]of c.a){const mx=(x0+x1)/2,mz=(z0+z1)/2;if(!KBR.bolge(mx,mz))continue;const l=Math.hypot(x1-x0,z1-z0),n=Math.round(U_);if(n<1||l<2)continue;
  const tx=(x1-x0)/l,tz=(z1-z0)/l,cw=l/n,ha=hAt(x0,z0),hb=hAt(x1,z1),gm=Math.max(ha,hb,hAt(mx,mz)),ys=Math.max(yg,yg+3*Math.ceil((gm-yg-.75)/3)),ky=yg+3*fl,yd=dk?gm+4.1:-99;
  K.setRGB(...col);T.copy(K).lerp(CR,.6);const tr=[T.r,T.g,T.b],put=(s,u,y,w,h,d,k)=>{if(h>.01)A[s].push([x0+tx*u,y,z0+tz*u,w,h,d,tx,tz,nx,nz,k])};
  put(0,0,ha-.25,.44,ky-ha+.25,.06,tr);put(0,l/2,ky-.06,l+.5,.27,.2,tr);put(0,l/2,ky+.21,l+.7,.09,.3,tr);
  for(let f=1;f<fl;f++){const y=yg+3*f;if(y<ys-.01||y<yd-.4)continue;put(0,l/2,y-.02,l+.12,.2,.09,tr)}
  for(let j=0;j<n;j++){const i=(uo+j)%8,bk=i%4===1||i%4===2,u=(j+.5)*cw;for(let f=0;f<fl;f++){const yb=yg+3*f;if(yb<ys-.01||yb+.68<yd-.35)continue;
   if(!bk){put(1,u,yb+.66,cw*.594,.08,.13,tr);if(az){put(1,u,yb+2.3,cw*.56,.11,.06,tr);if(f&&((7-f%8)*7+i)%5===0)put(1,j*cw+cw*.414,yb+.12,cw*.27,.47,.27,[.86,.86,.84])}}
   else if(az)put(1,u,yb+2.47,cw*.81,.11,.06,tr)}}
  if(l>6&&h2(x0|0,z0|0)<.5)put(1,l-.4,hb-.1,.11,ky+.45-hb,.11,[.40,.41,.42])}
 const M=new THREE.Matrix4,X=V3(),Y=V3(),Z=V3(),C=new THREE.Color;A.forEach((a,s)=>{if(!a.length)return;const o=new THREE.InstancedMesh(KBR.g,MAT.col,a.length);
  a.forEach(([x,y,z,w,h,d,tx,tz,nx,nz,k],q)=>{X.set(tx*w,0,tz*w);Y.set(0,h,0);Z.set(nx*d,0,nz*d);M.makeBasis(X,Y,Z).setPosition(x,y,z);o.setMatrixAt(q,M);o.setColorAt(q,C.setRGB(...k))});
  o.castShadow=!s;o.receiveShadow=true;if(s)c.k=o;c.g.add(o)})}
/* sürücünün çevresindeki yeşil zeminde gerçek ot tutamları */
const kmzIc=(x,z)=>{for(let i=0;i<KMZ.length;i++){const P=KMZ[i];if(Math.abs(P[0][0]-x)<260&&Math.abs(P[0][1]-z)<330&&kmD(P,x,z)>-.4)return true}return false};
const OT={R:touch?17:25,n:touch?[2100,1500,1000][HFF.k]:9500,o:null,p:null,k:0,cx:1e9,cz:1e9,rem:0,n0:-1};function otlar(){if(!OT.o){const o=OT.o=new THREE.InstancedMesh(otGeo,otMat,OT.n);o.frustumCulled=false;o.receiveShadow=true;OT.p=new Float64Array(OT.n*2).fill(1e9);const K=new THREE.Color;for(let i=0;i<OT.n;i++){o.setMatrixAt(i,mm.makeScale(0,0,0));o.setColorAt(i,K.setRGB(.46+h2(i,3)*.26,.56+h2(i,4)*.22,.40+h2(i,5)*.16))}scene.add(o);o.count=otSayisi()}
 const yk=S.mode==='ride'||cam.position.y-hAt(cam.position.x,cam.position.z)<25;OT.o.visible=yk&&OT.o.count>0;if(!OT.o.visible)return;const cx=cam.position.x-Math.sin(S.h)*-OT.R*.55,cz=cam.position.z-Math.cos(S.h)*OT.R*.55,cnt=OT.o.count;if(OT.f||OT.n0!==cnt||(cx-OT.cx)*(cx-OT.cx)+(cz-OT.cz)*(cz-OT.cz)>.25){OT.cx=cx;OT.cz=cz;OT.n0=cnt;OT.rem=cnt}if(OT.rem<=0)return;const D=OT.R*2,st=Math.min(OT.rem,OT.f?1500:Math.ceil(cnt/12));OT.f=0;OT.rem-=st;let ch=0;for(let q=0;q<st;q++){const i=OT.k=(OT.k+1)%cnt,a=h2(i,11)*D,b=h2(i,12)*D,x=a+Math.round((cx-a)/D)*D,z=b+Math.round((cz-b)/D)*D;if(OT.p[i*2]===x&&OT.p[i*2+1]===z)continue;OT.p[i*2]=x;OT.p[i*2+1]=z;ch=1;
  const y=hAt(x,z);let g=0;
  if(z>5e4){const m=MCK.m(x,z);if(m<.45&&y>(MCK.deniz?2.4:1)&&MCK.suD(x,z)>2.4){const sl_=Math.hypot(hAt(x+3,z)-hAt(x-3,z),hAt(x,z+3)-hAt(x,z-3))/6;g=sl_<1.15?clamp(.88-sl_*.45,.36,.9):0}}
  else if(z>2e4){if(suYol(x,z-SUZ)[0]>3.4&&suAvlu(x,z-SUZ)<=-1&&lineDist(x,z-SUZ,SUR)>7.2&&lineDist(x,z-SUZ,SUV)>5.5){const sl_=Math.hypot(hAt(x+3,z)-hAt(x-3,z),hAt(x,z+3)-hAt(x,z-3))/6;g=sl_<1.2?clamp(.85-sl_*.42,.36,.88):0}}
  else{g=GRN[Math.round((z-GZ)/G)*NX+Math.round((x-GX)/G)]||0}
  let s=g>.35?h2(i,13)<g?.17+h2(i,14)**2.2*.54:0:otN(x,z)>.57&&h2(i,13)<.55?.13+h2(i,14)**2*.34:0;
  if(s){if(z>5e4){if(MCK.m(x,z)>.45||MCK.suD(x,z)<=2.4||hit(x,z,.25,y+.5))s=0}else if(z>2e4){if(lineDist(x,z-SUZ,SUR)<=7.2||hit(x,z,.25,y+.5))s=0}else if((x-L.manastir.p[0])**2+(z-L.manastir.p[1])**2<729||inland(x,z)<1.2||degDist(x,z)<12||shCim(x,z)||GNP.sert(x,z)||kmzIc(x,z)||bzTas(x,z)||golD(x,z)>-1.2||L_DERE.some(D=>D.some(q=>Math.abs(q[0]-x)<6&&Math.abs(q[1]-z)<6))||inYat(x,z,1)||inTsG(x,z,-.5)||inOk(x,z,.3)||inTs(x,z,.3)||inPl(x,z,.3)||inMey(x,z)||YOL.icinde(x,z,.5)||roadGap(x,z).d<2.3||hit(x,z,.25,y+.5))s=0}
  OT.o.setMatrixAt(i,s?mm.compose(vv.set(x,y-.03,z),qq.setFromAxisAngle(U1,h2(i,15)*6.28),sc2.set(s*1.25,s*(.75+h2(i,16)*.75),s*1.25)):mm.makeScale(0,0,0))}if(ch)OT.o.instanceMatrix.needsUpdate=true}
const U1=V3(0,1,0),sc2=V3();
/* zemin gölgelendiricisindeki yabani ot öbeklerinin (isik.js yb_) işlemci karşılığı */
const otN=(()=>{const F=v=>v-Math.floor(v),H=(x,y)=>{x=F(x*.1031);y=F(y*.1137);const d=x*(y+33.33)+y*(x+33.33);x+=d;y+=d;return F((x+y)*x*7.13)},n=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);return lerp(lerp(H(i,j),H(i+1,j),a),lerp(H(i,j+1),H(i+1,j+1),a),b)};return(x,z)=>{if(z>2e4)return 0;return n(x*.31+3,z*.31+3)*.58+n(x*1.7+7,z*1.7+7)*.42}})();
/* ışık halkasının derinliği e metre yukarıdaymış gibi yazılır: eğimli ya da kademeli zemine batıp parçalanmaz, yeri kaymaz */
const HALD=(m,e)=>{m.onBeforeCompile=h=>{h.vertexShader=h.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
{vec4 hw=vec4(transformed,1.);
#ifdef USE_INSTANCING
hw=instanceMatrix*hw;
#endif
float hk=1.-${e.toFixed(2)}/max(cameraPosition.y-(modelMatrix*hw).y,${(e*2.5).toFixed(2)});gl_Position.z=projectionMatrix[2][2]*mvPosition.z+projectionMatrix[3][2]/hk;}`)};m.customProgramCacheKey=()=>'hald'+e;return m};
const HAL={o:[],k:new Map(),M0:new THREE.Matrix4().makeScale(0,0,0),tik(a){if(!HAL.o.length)return;const ac=hav.visible,L=ac?a.slice(0,HAL.o.length).map(q=>q[1]):[];for(const[p,o]of HAL.k)if(!L.includes(p)){p.ha[0].setMatrixAt(p.ha[1],p.hm);p.ha[0].instanceMatrix.needsUpdate=true;o.visible=false;HAL.k.delete(p)}
 let nb=3;for(const p of L){if(HAL.k.has(p)||!p.ha||nb--<=0)continue;const o=HAL.o.find(o=>!o.visible);if(!o)break;const q=o.geometry.attributes.position;for(let i=0;i<q.count;i++){const x=p[0]+(i%11-5)*1.9,z=p[2]+((i/11|0)-5)*1.9;q.setXYZ(i,x,ground(x,z,p[1]+3)+.03,z)}q.needsUpdate=true;p.hm??=(()=>{const m=new THREE.Matrix4();p.ha[0].getMatrixAt(p.ha[1],m);return m})();p.ha[0].setMatrixAt(p.ha[1],HAL.M0);p.ha[0].instanceMatrix.needsUpdate=true;o.visible=true;HAL.k.set(p,o)}}};
let vt=0;function vis(f){UZAK17.tik(f);{const uz=cam.position.z>15e3;SUG.visible=uz&&cam.position.z<5e4;MCK.G.visible=uz&&!!MCK.ok&&cam.position.z>5e4;if(cam.position.z<5e4){if(MCK.acik){MCK.acik=0;MCK.kapat()}}else if(MCK.ok){MCK.acik=1;if(f||!((MCK.t=(MCK.t||0)+1)%5))MCK.vis()}if(uz!==!!S.guz){S.guz=uz;for(const k of SKY){k.d0??=k.d[0];k.d[0]=uz?Math.abs(k.d0):k.d0}if(uz&&skyI===4){S.esk=1;setSky(0,1)}else if(!uz&&S.esk){S.esk=0;setSky(skyI?skyI:4,1)}else setSky(skyI,1)}}if(f)OT.f=1;otlar();if(!f&&vis.mode===S.mode&&(vt=(vt+1)%10))return;
 if(!f&&vis.sky===skyI&&vis.mode===S.mode&&vis.kal===kal&&Math.hypot(cam.position.x-vis.x,cam.position.z-vis.z)<2&&clock-vis.t<1)return;
 vis.x=cam.position.x;vis.z=cam.position.z;vis.sky=skyI;vis.mode=S.mode;vis.kal=kal;vis.t=clock;const x=cam.position.x,z=cam.position.z,rd=S.mode==='ride';{let nb=f?9:1;const br2=BR_*BR_,brp2=(BR_+25)*(BR_+25),ck2=(touch?95:135)**2;for(const c of BC_.values()){const dx=c.x-x,dz=c.z-z,d2=dx*dx+dz*dz;if(!c.g&&d2<br2&&nb-->0)balkon(c);if(c.g){c.g.visible=d2<brp2;if(c.k)c.k.visible=d2<ck2}}if(!hav.visible&&HAL.k.size)HAL.tik([]);if(hav.visible){for(let i=0;i<hav.children.length;i++){const c=hav.children[i],dx=c.cx-x,dz=c.cz-z;c.visible=dx*dx+dz*dz<1440000}const a=[];for(let i=0;i<LP.length;i++){const p=LP[i],dx=p[0]-S.x,dz=p[2]-S.z,d2=dx*dx+dz*dz;if(d2<3600)a.push([Math.sqrt(d2),p])}a.sort((u,v)=>u[0]-v[0]);/* lamba sık dizilen sokakta ışık üst üste binip zemini patlatmasın */let nc=0;for(let i=0;i<a.length&&a[i][0]<26;i++)nc++;const sk_=1/Math.max(1,Math.pow(nc/2,.85)),plN=sm(.36,.88,SKY_G.c?SKY_G.c.nt:SKY[skyI].nt);KF3.lam=a.slice(0,3);HAL.tik(a);for(let i=0;i<PL.length;i++){const l=PL[i],p=a[i];l.intensity=p?lerp(0,46,plN)*sk_:0;if(p)l.position.set(p[1][0],p[1][1]+5.6,p[1][2])}}}{const q=[],sgR=rd?(touch?650:720):850,sdR=rd?(touch?690:820):950,brR=touch?1250:2600,F=rd?Math.min(skyI===3?1700:3000,(touch?[2400,2150,1850,1550,1300]:[3000,2800,2450,2100,1650])[kal]):4600,shR=rd?(touch?[470,420,360,300,240][kal]:[780,740,660,540,420][kal]):S2.q*1.75,ctR=rd?(touch?480:850):1500,tF=F*.7;UFK.F=F;KNR.uz=0;for(const c of CH.values()){const d=Math.hypot(c.x-x,c.z-z);if(c.sg&&d<sgR)q.push([d,c]);if(c.side){c.side.visible=d<sdR;KNR.ayr(c,x,z);if(d>brR&&c.sg0&&(touch||++KNR.uz>36))KNR.birak(c)}c.g.visible=d<F&&!c.uk;if(c.shop)c.shop.visible=d<900;if(c.lamp)c.lamp.visible=d<1000;if(c.cat)c.cat.visible=d<ctR;const n=d<shR;if(c.sh!==n){c.sh=n;for(let j=0;j<c.near.length;j++)c.near[j].castShadow=n}if(c.t1.length+c.t2.length){const tv=d<tF;if(c.tv!==tv){c.tv=tv;for(let j=0;j<c.near.length;j++)if(c.near[j].isInstancedMesh)c.near[j].visible=tv}}}q.sort((a,b)=>a[0]-b[0]);for(let i=0;i<DET.length;i++){const e=DET[i],dx=e[1]-x,dz=e[2]-z;e[0].visible=dx*dx+dz*dz<e[3]*e[3]}const kq=[];for(let i=0;i<q.length;i++)if(q[i][1]!==KNR.C)kq.push(q[i][1]);KNR.q=kq;KNR.yk=q.length?q[0][0]:1e9;if(f)for(let i=0;i<Math.min(q.length,7);i++)buildSide(q[i][1])}}

/* ---- kurulum ---- */
let clock=0,last=0,fr=0,slow=0,ut=0,plane;
/* kare zamanlaması: tarayıcının saat dalgalanması ekranın gerçek yenileme aralığına oturtulur, hareket eşit adımlarla akar */
let kP=0,kB=0,kL=[];const kS=new Float32Array(40);function akis(ham){if(ham<.002||ham>.045)return ham;kL.push(ham);if(kL.length>40)kL.shift();if(kL.length>=20&&(kL.length<40||fr%20===0)){for(let i=0;i<kL.length;i++)kS[i]=kL[i];const q=kS.subarray(0,kL.length);q.sort();kP=q[q.length>>1]}if(!kP)return ham;const n=Math.max(1,Math.round((ham+kB)/kP)),d=n*kP;kB=clamp(kB+ham-d,-.02,.02);const e=kB*.08;kB-=e;return Math.min(.05,d+e)}
function frame(dt){if(FOT.dur()){son.dt=dt;return FOT.kare(dt)}son.dt=dt;dt=SLH.zaman(dt);SLH.tik(dt);clock+=dt;U.t.value=clock;skyTik(dt);golTik(clock);NMR.tik(dt);if(S.mode==='ride'){OYN.guncelle(dt);NMR.uygula()}camera(dt,clock);denizTik(clock);
 if(S.mode==='ride'){if(VHC.ak)G_.ply.value.set(VHC.ak.x,ground(VHC.ak.x,VHC.ak.z),VHC.ak.z,VHC.ak.iki?.95:1.85);else if(OYN.yaya())G_.ply.value.set(S.x,S.y,S.z,.72);else G_.ply.value.set(S.x,S.y,S.z,1.02)}else G_.ply.value.set(0,-999,0,0);
 if(bike.visible)ViraCoast.basketTick(dt,S,bike,bar);
 tireSpray(clock,dt,S.mode==='ride'&&OYN.d==='BISIKLET'&&bike.visible&&!VHC.ak,S.v,S.h,S.zemin,G_.wet.value);sky.position.copy(cam.position);const cx=S.mode==='ride'?S.x:cam.position.x,cz=S.mode==='ride'?S.z:cam.position.z,sy=S.mode==='ride'?S.y:hAt(cx,cz),hiz0=VHC.ak?VHC.ak.hiz():OYN.yaya()?OYN.vg||0:Math.abs(S.v),durgun=S.mode==='ride'&&hiz0<.15&&!drag,soluk=skyI===2||skyI===3;if(AKICI.golge(clock,kal,touch,cx,cz,durgun,soluk))sun.shadow.needsUpdate=true;gunes(cx,sy,cz);
 {const fpA=!!VHC.ak&&OYN.d==='ARACTA'&&VKM.i===2&&!VHC.ak.tekne,fpY=S.mode==='ride'&&!VHC.ak&&OYN.yaya()&&S.cam===1&&!OYN.man&&!EVM.ayna&&!(FOT.a&&FOT.m==='arka'&&FOT.w>.6),fp=fpA||fpY;MAN.g.visible=!(S.mode==='ride'&&!VHC.ak&&((S.cam===1&&!OYN.yaya())||FOT.a&&FOT.m==='arka'&&FOT.w>.6||OYN.man&&OYN.otr));if(MAN.m&&MAN.fp!==fp){MAN.fp=fp;MAN.m.material[1].visible=MAN.m.material[2].visible=!fp}const n=fp?.06:S.mode==='ride'?.3:1.5;if(cam.near!==n&&!FOT.a){cam.near=n;cam.updateProjectionMatrix()}sacLod();SACF.tik(dt)}bike.visible=S.mode!=='fly'||!!OYN.bis;AYG.son();UZL.tik();SAAT.tik(dt);if(S.mode!=='intro'){VHC.tik(dt);PRKD.tik();TRF.isikCiz();TRF.taksiTik(dt);YKN.tik(dt);DLM.tik(dt);KVG.tik(dt);YUZ.tik(dt);traffic(dt,clock);cevTik(dt);mekanTik(dt);if(typeof CSEHIR!=='undefined')CSEHIR.tik(dt);NPC.tik(dt);KENT.tik(dt);GRV.tik(dt);SEMT.tik(dt);YASAM.tik(dt);if(typeof HILE!=='undefined')HILE.tik(dt)}MYD.tik();GSP.tik(dt);NHD.tik(dt);AG3.tik(dt);EVM.tik(dt);KNR.tik(KNR.yk<330?(touch?4:3.2):(touch?2:1.5));MRK.tik(dt);MGZ.tik();AIL.tik();FOT.tik(dt);TLF.tik(dt);KPT.tik(dt);GLR.tik(dt);DNY.tik(dt);ROTA.tik(dt);vis();UFK.tik();KUC.tik();FARH.tik();HAV.tik(dt);MAC.tik(dt);MAC.isik();KRD.tik(dt);ALB.tik();
 for(let fi=0;fi<FLAGS.length;fi++){const f=FLAGS[fi],md=Math.abs(f.position.x-cam.position.x)+Math.abs(f.position.z-cam.position.z);if(md>380||md>120&&((fr+fi)%3)!==0)continue;const p=f.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(clock*4-p.getX(i)*.9)*p.getX(i)*.07);p.needsUpdate=true}
 if(rain.visible){rain.position.copy(cam.position);const p=rain.geometry.attributes.position.array,q=rain._k??=cam.position.clone(),ux=cam.position.x-q.x,uz=cam.position.z-q.z,uy=cam.position.y-q.y,sc=Math.hypot(ux,uz)>4,ax=sc?0:ux,az=sc?0:uz,sd=dt>0?.025/dt:0;q.copy(cam.position);/* damla dünyada düşey iner; ilerledikçe kameraya eğik gelir */const sar=(v)=>v>13?v-26:v<-13?v+26:v;for(let i=1;i<p.length;i+=6){let y=p[i]-dt*22-(sc?0:uy);if(y<-9)y+=20;else if(y>11)y-=20;const x=sar(p[i-1]-ax),z=sar(p[i+1]-az);p[i-1]=x;p[i]=y;p[i+1]=z;p[i+2]=x+.02+ax*sd;p[i+3]=y+.55;p[i+4]=z+az*sd}rain.geometry.attributes.position.needsUpdate=true}
 {const a=(clock%70)/70,k=(a-.12)/.4,d=(RW[1][0]-RW[0][0]),e=RW[1][1]-RW[0][1],l=Math.hypot(d,e);const s=a<.12?0:k*k*9000,cl=Math.max(0,s-1500);plane.visible=a<.75;plane.position.set(RW[0][0]+d/l*s,28.4+cl*.17,RW[0][1]+e/l*s);plane.rotation.y=-Math.atan2(d,-e);plane.rotation.x=cl>0?.17:0}
 SIC.tik(dt);ODN.tik(dt);HSR.tik(dt);HRK.tik(dt);RAD.tik(dt);DRS.tik(dt);KPK.tik(dt);/* yüksek yaylada ufuk dağları gerçek araziden gelir */U.dg.value=cam.position.z>5e4&&cam.position.y>700?0:1;sound(dt);VSES.tik(dt);SRS.tik(dt);
 if(((MCK.kt=(MCK.kt||0)+dt)>.05)){MCK.kt=0;MCK.kapi()}if((ut+=dt)>.12&&S.mode!=='intro'){ut=0;labels();mini();ETK.ara();ETK.yenile();if(S.mode==='ride'){REHBER.goster();const V_=VHC.ak;$('sp').textContent=V_?Math.round(V_.hiz()*(V_.tekne?1.944:3.6))+(V_.tekne?' knot':' km/sa')+(V_.iki||V_.tekne?'':' · '+(V_.p.vites<0?'geri':V_.p.vites+'. vites'))+' · yakıt %'+Math.round(V_.yakit/V_.T.depo*100)+(V_.hasar>1?' · hasar %'+Math.round(V_.hasar):''):Math.round((OYN.yaya()?OYN.vg||0:Math.abs(S.v))*3.6)+' km/sa · rakım '+Math.max(0,Math.round(S.y+(S.z>2e4?SUB:0)))+' m';for(const l of LM)if(!seen.includes(l.id)&&Math.hypot(l.p[0]-S.x,l.p[1]-S.z)<Math.max(75,l.r+85,l.id==='liman'?300:0,l.id==='havalimani'?300:0,l.id==='ktu'?150:0)){seen.push(l.id);try{localStorage.setItem('trabzon-damga',JSON.stringify(seen))}catch(e){}if(l.id!=='meydan'){toast(l.n,l.s);bell()}break}}else if(S.mode==='fly'){$('st').textContent='Trabzon üstünde';$('sp').textContent=Math.round(S.fy)+' m · bakmak için sürükle'}}
 AYNA.tik();ciz()}
/* görüntü kalitesi: otomatikte cihaz zorlanırsa kademe kademe iner */
function otSayisi(){return Math.round(OT.n*[1,.88,.64,.43,.23][kal])}
function kalite(k){
 kal=k;size();const yuk=GQ==='yuksek',off=GQ==='hafif';if(off!==son.off){son.off=off;son.w=0}
 son.ao=k<2;son.ya=GQ==='akici'?k===0:k<2;son.sis=k<3?1:0;
 const blur=GQ!=='akici'&&k<2&&!(touch&&HFF.k)?1:0;if(blur!==son.bk){son.bk=blur;son.w=0}
 /* Faz 1: zamansal kenar yumuşatma (TAA) açıkken MSAA=0 (üçlü AA çakışmasını kaldırır) */
 const t=(k<4||GQ==='akici')&&!son.off&&!(touch&&HFF.k)?1:0;if(t!==son.ta){son.ta=t;son.w=0}
 son.ms=t||GQ==='akici'?0:k<1?(yuk?(touch?2:4):touch?0:2):0;
 if(OT.o)OT.o.count=otSayisi();
 sun2.castShadow=k<3;if(sun2.castShadow)sun2.shadow.needsUpdate=true;
 if(GQ==='oto'&&!window.TEST)try{localStorage.setItem('vira-kademe',Math.max(0,k-(k>1?1:0)))}catch(e){}
 sun.shadow.needsUpdate=true
}
$('tGfx').onclick=()=>{
 GQ=GQ==='oto'?'akici':GQ==='akici'?'yuksek':GQ==='yuksek'?'hafif':'oto';
 AKIS60.reset();AKICI.sifirla();PROFIL20.ara();kalite(GQ==='hafif'?4:GQ==='yuksek'?0:touch?1+HFF.k:0);
 $('tGfx').title='';son.tz=1;$('tGfx').textContent={oto:'Görüntü: oto',akici:'Akıcı · 60 hedef',yuksek:'Görüntü: yüksek',hafif:'Görüntü: hafif'}[GQ]
};
const fps80=document.createElement('button');
fps80.style.cssText='position:fixed;left:50%;top:calc(6px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:6;background:#101b28db;color:white;border-radius:12px;padding:5px 10px;font:600 12px system-ui;white-space:nowrap';
fps80.hidden=true;fps80.textContent='FPS ölçülüyor…';fps80.title='Göstergeyi gizle';
fps80.onclick=()=>{fps80.hidden=true;fps80.dismissed=true};
if(test60){document.body.append(fps80);$('tGfx').textContent='Akıcı · 60 hedef'}
AKIS60.update=(fps,k)=>{
 const aa=son.ok?(son.ta?'TAA':'FXAA'):'Standart';
 const label=fps.toFixed(1)+' FPS · '+aa+' · P95 '+AKIS60.p95.toFixed(1)+' ms';
 if(test60)fps80.textContent=label;
 $('tGfx').title=label;
};
const VIRA_LAB79=typeof ViraGraphicsLab==='undefined'?null:ViraGraphicsLab.create(R,()=>({profile:GQ==='oto'?(PROFIL20.AD[PROFIL20.p]||'ölçülüyor'):GQ==='akici'?'Akıcı 60':'elle',quality:GQ,tier:kal,pixelRatio:pr,resolution:[R.domElement.width,R.domElement.height],device:touch?'touch':'desktop',webgl:R.capabilities.isWebGL2?'WebGL2':'WebGL1',camera:{position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),fov:cam.fov,near:cam.near,far:cam.far},sky:skyI,mode:S.mode}));
let ara79=true;
document.addEventListener('visibilitychange',()=>{if(document.hidden){PROFIL20.ara();AKIS60.pause();fps80.hidden=true;VIRA_LAB79?.pause();ara79=true}});
function loop(t){
 requestAnimationFrame(loop);
 const ms=t-last;last=t;
 if(document.hidden||!$('map').classList.contains('off')||S.mode==='intro'){AKICI.bisiklet=null;if(!ara79){PROFIL20.ara();AKIS60.pause();fps80.hidden=true;VIRA_LAB79?.pause();ara79=true}return}
 if(ara79){PROFIL20.ara();son.tz=1;ara79=false}
 if(GQ==='akici'&&S.mode==='ride'&&!FOT.a){
  if(test60&&!fps80.dismissed&&fps80.hidden)fps80.hidden=false;
  const next=AKIS60.sample(ms,kal);if(next!==kal){kalite(next);son.tz=1}
 }else if(!fps80.hidden||AKIS60.n){fps80.hidden=true;AKIS60.pause()}
 if(S.mode==='ride'&&GQ==='oto'){const d=PROFIL20.olc(ms,touch,HFF.k,navigator.hardwareConcurrency||4,navigator.deviceMemory||4),k=AKICI.olc(ms,kal,touch);if(k!==kal)kalite(k);else if(d)size();if(d)$('tGfx').title=PROFIL20.AD[PROFIL20.p]+' · hedef '+PROFIL20.FPS[PROFIL20.p]+' FPS · çözünürlük %'+Math.round(PROFIL20.dr*100)}
 fr=(fr+1)%120;const dt=akis(Math.min(.05,ms/1000||.016));
 if(VIRA_LAB79?.active){VIRA_LAB79.begin(ms);try{frame(dt)}finally{VIRA_LAB79.end(ms)}}else frame(dt)
}
/* v20: gölgelendiricileri açılış ekranında önceden derle. Eskiden yeni bir bölgeye ilk girişte onlarca program oyun sırasında derleniyor,
   ekran kartında yüzlerce milisaniyelik takılma yapıyordu. Ekran kartı paralel derlemeyi destekliyorsa ana iş parçacığı beklemez.
   En hafif telefon kipinde (HFF.k=2) yapılmaz, orta kipte yalnız 350 m çevresi derlenir. En çok 30 sn beklenir, sonra açılış sürer. */
const DERLE20={
 /* Safari ve iPhone: çevredeki malzemeler altışar altışar, araya nefes koyarak derlenir. Gündüz ve gece düzeni birlikte hazırlanır;
    yoksa hava kararınca sokak lambaları yanar yanmaz bütün programlar yeniden derleniyor, oyun saniyelerce donuyordu. */
 /* yalnız o an yanmayan düzen hazırlanır, ötekini ısınma turu zaten çizer; en çok 5 sn */
 async parca(D=[SKY[skyI].nt>.6?0:1]){const SN=(+/[?&]hazir=(\d+)/.exec(location.search)?.[1]||5)*1e3,L=[],G=new Set(),p=cam.position;scene.updateMatrixWorld();scene.traverseVisible(o=>{if(!o.material||!o.geometry)return;const s=o.geometry.boundingSphere,e=o.matrixWorld.elements,d=Math.hypot(e[12]+(s?s.center.x:0)-p.x,e[14]+(s?s.center.z:0)-p.z)-(s?s.radius:0);if(d>(HFF.k?160:400)&&!o.isInstancedMesh)return;for(const m of[].concat(o.material)){const k=m.uuid+(o.isInstancedMesh?1:0)+(o.isSkinnedMesh?2:0)+(o.instanceColor?4:0);if(!G.has(k)){G.add(k);L.push(o);break}}});
  if(!scene.environment)try{ortam()}catch(e){}const t0=performance.now();
  /* derlemek yetmez: ekran kartı asıl hazırlığı ilk çizimde yapar. Her malzemeden üç köşelik bir parça gerçekten çizilir (5. katman) */
  const IS=[],kc=cam.clone(),sh=R.shadowMap.autoUpdate;kc.layers.set(5);scene.traverse(o=>{if(o.isLight)IS.push(o)});
  for(const gc of D)for(let i=0;i<L.length&&performance.now()-t0<SN;i+=8){const s=L.slice(i,i+8),tm=R.toneMapping,rt=R.getRenderTarget(),ac=[],E=[];for(const o of PL)if(o.visible!==!!gc){ac.push(o);o.visible=!!gc}
   try{if(son.ok&&!son.off){son.boy();R.toneMapping=THREE.NoToneMapping;R.setRenderTarget(son.main)}R.shadowMap.autoUpdate=false;scene.matrixWorldAutoUpdate=false;for(const o of IS)o.layers.enable(5);for(const o of s){const d=o.geometry.drawRange;E.push([o,o.frustumCulled,d.start,d.count]);o.frustumCulled=false;o.layers.enable(5);o.geometry.setDrawRange(d.start,3)}R.render(scene,kc)}catch(e){console.warn('hazırlık',e)}
   finally{for(const[o,f,a,n]of E.reverse()){o.frustumCulled=f;o.layers.disable(5);o.geometry.setDrawRange(a,n)}for(const o of IS)o.layers.disable(5);scene.matrixWorldAutoUpdate=true;R.shadowMap.autoUpdate=sh;for(const o of ac)o.visible=!o.visible;R.setRenderTarget(rt);R.toneMapping=tm}await new Promise(r=>setTimeout(r,0))}DERLE20.pr=[L.length,Math.round(performance.now()-t0)]},
 basla(bitti){const t0=performance.now();let ok=0;const son_=()=>{if(ok)return;ok=1;DERLE20.ms=performance.now()-t0;DERLE20.say=R.info.programs.length;bitti()};
  if(TEL&&HFF.k>1){son_();return}YUKLE.adim('Görüntüler hazırlanıyor',.78);
  /* oyun sahneyi son işlem hedefine, ton eşlemesiz çizer; program anahtarı buna bağlı olduğundan derleme de aynı durumda yapılır.
     Paralel derleme desteği olmayan ya da onu engelleyerek uygulayan tarayıcıda (Safari, iOS: WebKit hata 251514) ana iş parçacığını kilitlememek için atlanır; ?derle=1 ile zorlanabilir (ölçüm). */
  let p=null;/* orta kipteki telefonda yalnız çevredekiler, parça parça */if(!(TEL&&HFF.k)&&R.extensions.has('KHR_parallel_shader_compile')&&!(/AppleWebKit/.test(navigator.userAgent)&&!/Chrome|Chromium|Edg|Android/.test(navigator.userAgent))||/[?&]derle=1/.test(location.search))try{const tm=R.toneMapping,rt=R.getRenderTarget();if(son.ok&&!son.off){son.boy();R.toneMapping=THREE.NoToneMapping;R.setRenderTarget(son.main)}const pl=[];if(!scene.environment)try{ortam()}catch(e){}
   /* gündüz ve gece (sokak lambaları yanık) ışık düzeni */
   try{p=R.compileAsync(scene,cam);{for(const o of PL)if(!o.visible){pl.push(o);o.visible=true}if(pl.length)p=Promise.all([p,R.compileAsync(scene,cam)]).then(()=>DERLE20.parca())}}finally{for(const o of pl)o.visible=false;R.setRenderTarget(rt);R.toneMapping=tm}}catch(e){}
  else p=DERLE20.parca().catch(()=>{});
  /* masaüstünde dokular ve ağ verisi de açılışta ekran kartına gönderilir: ilk görüşte yükleme takılması olmaz.
     Telefonda bellek sınırı yüzünden yapılmaz (orada HFF.bitir zaten gönderiyor). İş 60'ar parçaya bölünür, açılış filmi akmaya devam eder. */
  const yuk=TEL?Promise.resolve():new Promise(o=>{const T=new Set(),G=new Set();scene.traverse(n=>{if(!n.isMesh||n.isSkinnedMesh)return;const g=n.geometry;if(g&&!g.isInstancedBufferGeometry&&g.attributes.position)G.add(g);for(const m of Array.isArray(n.material)?n.material:[n.material])if(m)for(const k in m){const v=m[k];if(v&&v.isTexture&&!v.isRenderTargetTexture&&!v.isVideoTexture)T.add(v)}});
   const t=[...T],g=[...G];let i=0;const adim=()=>{try{const e=Math.min(t.length,i+60);for(;i<e;i++)R.initTexture(t[i]);if(i<t.length){setTimeout(adim,0);return}const k=i-t.length,s=g.slice(k,k+60);if(s.length){HFF.karta(s);i+=s.length;setTimeout(adim,0);return}}catch(e){}DERLE20.doku=t.length;DERLE20.ag=g.length;o()};adim()});
  Promise.all([p||Promise.resolve(),yuk]).then(son_,son_);setTimeout(son_,30000)}};
/* sokak lambası listesi kurulduktan sonra eklenen lambalar: parıltı, yerdeki ışık halkası, yakın ışık ve yanan cam. P: [x, lamba kotu, z, dönüş] */
function gecLamba(P,en=.33,boy=.64){if(!P.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P.flatMap(p=>[p[0],p[1],p[2]]),3));if(glow)glow.add(new THREE.Points(g,glow.material));
 const M=en&&SM_({color:'#fff3d6',emissive:'#ffcf8a',emissiveIntensity:0});if(M){M.gE=2.4;ICM.push(M)}const c=M&&new THREE.InstancedMesh(new THREE.BoxGeometry(en,.04,boy),M,P.length),o=hav.m_?new THREE.InstancedMesh(new THREE.PlaneGeometry(19,19).rotateX(-Math.PI/2),hav.m_,P.length):null;
 P.forEach((p,i)=>{const q=[p[0],p[1]-5.9,p[2]],y=ground(p[0],p[2],p[1]-4);c&&c.setMatrixAt(i,mm.makeRotationY(p[3]||0).setPosition(p[0],p[1],p[2]));if(o){o.setMatrixAt(i,mm.makeTranslation(p[0],y+.06,p[2]));q.ha=[o,i]}LP.push(q)});if(c){c.computeBoundingSphere();scene.add(c)}if(o){o.cx=P[0][0];o.cz=P[0][2];hav.add(o)}}
async function boot(){const N_=YUKLE.adim;
const bo=HFF.bosalt;await buildWorld(scene);bo();
 for(const[a,k,f]of[['Tarihî yapılar kuruluyor',.52,()=>landmarks(scene)],['Tarihî yapılar kuruluyor',.55,()=>{ViraTarih.build(scene);bo()}],['Kampüsler kuruluyor',.57,()=>kampusKur(scene)],['Boztepe kuruluyor',.58,()=>{tahtaliKur(scene);boztepeKur(scene)}],['Mahalleler kuruluyor',.60,()=>sehirKur(scene)],['Yollar çiziliyor',.62,()=>{YOL.kur(scene);bo()}],['Sera Gölü doluyor',.63,()=>seraKur(scene)],['Karadeniz dalgalanıyor',.64,()=>denizKur(scene)],['Dükkânlar açılıyor',.65,()=>mekanKur(scene)],['Trafik başlıyor',.66,()=>TRF.kur(scene)],['Ağaçlar dikiliyor',.67,()=>ekAgac(scene)],['Harita çiziliyor',.68,()=>{REHBER.kur();balkonHazir();drawBase()}]]){await N_(a,k);f()}
 await N_('Sokak lambaları yanıyor',.69);
 // sokak lambaları
 const lp=[],hang=[];for(const r of RD)if(r.t!=='bridge'&&r.t!=='lane'&&r.n!=='Uzun Sokak')for(let i=2,k=1;i<r.p.length-1;i+=6,k*=-1){const q=r.p[i],t=r.tan[i],o=(r.t==='main'?0:(r.w/2+.7)*k),x=q[0]-t[1]*o,z=q[1]+t[0]*o;const ri=RD.indexOf(r),yk=[[0,0],[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]].some(([a,b])=>{const g=roadGap(x+a,z+b,ri);return g.ri>=0&&g.d<(r.t==='main'?1.2:.35)});if(yk||r.t==='main'&&(i<3||i>r.p.length-4)||r.t!=='main'&&hit(x,z,.3,hAt(x,z)+1))continue;lp.push([x,hAt(x,z),z])}
 const lg=joinG([bx(.22,.68,.22,0,.34,0,'#373c42'),bx(.12,5.6,.12,0,3.2,0,'#4c5258'),bx(1.56,.11,.14,0,6,0,'#474d53'),bx(.54,.10,.28,.72,5.99,0,'#3c4248'),bx(.54,.10,.28,-.72,5.99,0,'#3c4248')]),lk=joinG([bx(.46,.08,.22,.72,5.90,0,'#fff'),bx(.46,.08,.22,-.72,5.90,0,'#fff')]),lmt=SM_({vertexColors:true,roughness:.42,metalness:.48}),by=new Map();for(const p of lp){const C=chunk(p[0],p[2]);(by.get(C)||by.set(C,[]).get(C)).push(p)}for(const[C,a]of by){const li=new THREE.InstancedMesh(lg,lmt,a.length);a.forEach((p,i)=>li.setMatrixAt(i,mm.makeTranslation(...p)));const l2=new THREE.InstancedMesh(lk,LAMK,a.length);l2.instanceMatrix=li.instanceMatrix;C.g.add(li,l2);C.lamp=li;if(!C.g.parent)scene.add(C.g)}
 // Uzun Sokak: tele asılı lambalar ve gece ışık süsleri
 const gp=[],gc=[],hb=new Build(0,0,0);for(const r of RD)if(r.n==='Uzun Sokak')for(let i=2,n=0;i<r.p.length-1;i+=3,n++){const q=r.p[i],t=r.tan[i],y=hAt(...q),a=Math.atan2(t[0],-t[1]),at=(u,h)=>[q[0]-t[1]*u,y+h,q[1]+t[0]*u];
  // tel iki yanda ya binaya ya da direğe bağlanır; kavşak ağzında kurulmaz
  if(roadGap(q[0],q[1],RD.indexOf(r)).d<4)continue;const uc=[-1,1].map(s=>{for(let u=r.w/2+.6;u<8.6;u+=.2){const p=at(s*u,7.6);if(hit(p[0],p[2],0,p[1]+.5))return{u:s*u,b:1}}return{u:s*(r.w/2+3.6),b:0}});if(uc.some(o=>!o.b&&roadGap(at(o.u,0)[0],at(o.u,0)[2],RD.indexOf(r)).d<.6))continue;
  {const o=(uc[0].u+uc[1].u)/2,p=at(o,7.6);hb.box(uc[1].u-uc[0].u,.05,.05,'#2b2b2b',...p,-a);for(const k of uc){const p=at(k.u,0),g=hAt(p[0],p[2]);if(k.b)hb.box(.3,.3,.3,'#3a3f42',p[0],y+7.45,p[2],-a);else{hb.cyl(.09,.06,y+7.75-g,'#3a3f42',p[0],g,p[2],8).cyl(.2,.16,.7,'#3a3f42',p[0],g,p[2],8);block(p[0],p[2],.15,.15,1,0,y+8)}}}
  for(const u of[-2.2,2.2]){const p=at(u,6.7);hb.cyl(.62,.16,.42,'#6d7a74',...p,12).cyl(.3,.3,.08,'#fff3c8',p[0],p[1]-.06,p[2],10).cyl(.03,.03,.6,'#2b2b2b',p[0],p[1]+.35,p[2],4);hang.push([p[0],p[1]-6,p[2]])}
  if(n%2)for(let k=0;k<64;k++){const u=(k/63-.5)*10.5,p=at(u,6.9-Math.abs(Math.sin(k/63*Math.PI*3))*1.1);gp.push(...p);gc.push(...(k%16<4?[1,.72,.3]:[.8,.9,1]))}}
 for(const f of FLOOD)hang.push([f[0],f[2]-5.9,f[1]]);
 hb.done(scene);{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));g.setAttribute('color',new THREE.Float32BufferAttribute(gc,3));garl=new THREE.Points(g,new THREE.PointsMaterial({size:.2,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));garl.visible=false;scene.add(garl)}
 const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(lp.concat(hang).flatMap(p=>[p[0],p[1]+5.9,p[2]]),3));const gl=cvs(64,64,g=>{const a=g.createRadialGradient(32,32,1,32,32,32);a.addColorStop(0,'#fff');for(const[t,k]of[[.08,.96],[.16,.58],[.28,.30],[.44,.14],[.62,.055],[.82,.014],[1,0]])a.addColorStop(t,`rgba(255,${212-t*54|0},${135-t*80|0},${k})`);g.fillStyle=a;g.fillRect(0,0,64,64)});glow=new THREE.Points(gg,new THREE.PointsMaterial({map:gl,size:touch&&innerWidth<innerHeight?4.6:5.8,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending,fog:true}));glow.visible=false;scene.add(glow);
 const rp=[];for(let i=0;i<1500;i++){const x=(Math.random()-.5)*26,y=Math.random()*20-9,z=(Math.random()-.5)*26;rp.push(x,y,z,x+.03,y+.55,z)}const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xb9c6ce,transparent:true,opacity:.2}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 head=new THREE.SpotLight(0xffe9c0,0,70,.62,.95,1.2);head.position.set(0,1,-.6);head.target.position.set(0,-.2,-12);bike.add(head,head.target);head.visible=false;FARH.kur();
 {plane=new THREE.Group();const w=lam('#f4f5f6'),b=lam('#5fa9cf');const f=new THREE.Mesh(new THREE.CylinderGeometry(1.95,1.95,30,14).rotateX(1.571),w),n=new THREE.Mesh(new THREE.SphereGeometry(1.95,14,10).scale(1,1,2),w),tl=new THREE.Mesh(new THREE.ConeGeometry(1.95,8,14).rotateX(1.571),w);n.position.z=-15;tl.position.z=19;const wg=new THREE.Mesh(new THREE.BoxGeometry(34,.35,4),w);wg.position.set(0,-.8,1);const tw=new THREE.Mesh(new THREE.BoxGeometry(12,.25,2.6),w);tw.position.set(0,.8,20);const fn=new THREE.Mesh(new THREE.BoxGeometry(.3,6,3.6),b);fn.position.set(0,4,20);plane.add(f,n,tl,wg,tw,fn);for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.CylinderGeometry(1,.8,3.6,12).rotateX(1.571),b);e.position.set(s*5.8,-2,-1);plane.add(e)}scene.add(plane)}
 LP=lp.concat(hang);{const t=cvs(128,128,g=>{const a=g.createRadialGradient(64,64,2,64,64,64);a.addColorStop(0,'#fff');a.addColorStop(.35,'#8a8a8a');a.addColorStop(.7,'#222');a.addColorStop(1,'#000');g.fillStyle=a;g.fillRect(0,0,128,128)}),m=new THREE.MeshBasicMaterial({map:t,color:new THREE.Color(.34,.20,.085),transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,polygonOffset:true,polygonOffsetFactor:-9,polygonOffsetUnits:-9,fog:false}),g=new THREE.PlaneGeometry(19,19).rotateX(-Math.PI/2),by2=new Map();for(const p of LP){const k=Math.floor(p[0]/600)*999+Math.floor(p[2]/600);(by2.get(k)||by2.set(k,[]).get(k)).push(p)}
  for(const a of by2.values()){const o=new THREE.InstancedMesh(g,m,a.length);a.forEach((p,i)=>{const hx=(hAt(p[0]-5,p[2])-hAt(p[0]+5,p[2]))/10,hz=(hAt(p[0],p[2]-5)-hAt(p[0],p[2]+5))/10;o.setMatrixAt(i,mm.compose(vv.set(p[0],hAt(p[0],p[2])+.05,p[2]),qq.setFromUnitVectors(U1,V3(hx,1,hz).normalize()),sc1));p.ha=[o,i]});hav.m_=HALD(m,.5);o.cx=a[0][0];o.cz=a[0][2];hav.add(o)}
  // yakın lambaların halkası zemine giydirilir: düz disk yayaların ayağını örtüyordu
  HAL.m=HALD(m.clone(),.16);HAL.m.color=m.color;HAL.m.polygonOffsetFactor=HAL.m.polygonOffsetUnits=-2;HAL.o=Array.from({length:TEL?8:16},()=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(19,19,10,10).rotateX(-Math.PI/2),HAL.m);o.frustumCulled=false;o.visible=false;scene.add(o);return o})}
 YKN.kur(scene);TRC.kur(scene);GNP.kur(scene);SHL.kur(scene);KNB.kur(scene);TYN.kur(scene);YPL.kur(scene);MRS.kur(scene);ALT.kur(scene);TBS_.kur(scene);VYD.kur(scene);GNT.kur(scene);DKN.sahil();OTM.kur(scene);await YUKLE.nefes();
 await N_('Meydan hazırlanıyor',.71);
 for(const f of[()=>{MYD.dukkan(scene)},()=>{ALAN19.kur()},()=>{AG3.yukle()},()=>{KYF.kur()},()=>{SPK.kur()},()=>{ViraTarih.yer()},()=>{EVM.kur(scene)},()=>{YASAM.kur()},()=>{OYN.ustKur()},()=>{GLR.kur(scene)},()=>{DNY.kur(scene)},()=>{PRK.push(...PRKSON.splice(0));VHC.kur();GLR.park()},()=>{PRKD.kur(scene)},()=>{ETK.kur();TLF.kur();ROTA.kur()},()=>{DRS.kur()},()=>{RAD.kur()},()=>{SRS.kur()},()=>{SLH.kur();DKN.kusan()},()=>{KVG.kur()},()=>{DLM.kur()},()=>{DLG_.kur()},()=>{NPC.kur()},()=>{if(typeof CSEHIR!=='undefined')CSEHIR.kur()},()=>{if(typeof HILE!=='undefined')HILE.kur()},()=>{KRD.kur();GRV.kur();HAV.kur();ALB.kur()},()=>{YUZ.yukle()},()=>{setSky(0,1)},()=>{VIRA.kur()},()=>{S.y=ground(S.x,S.z)},()=>{bike.position.set(S.x,S.y,S.z)},()=>{ALAN19.basla()},()=>{ride(0)},/* ilk kaldırımda 100 ms takılmasın */()=>{KSE.mal(0)}]){f();await YUKLE.nefes()}
 await N_('Son hazırlık',.76);
 UFK.kur(scene);HFF.bitir(scene,[bike,...(VHC.yk||[]).map(v=>v.g||v.M?.g).filter(Boolean)]);
 UZAK17.kur();kalite(kal);DERLE20.basla(()=>YUKLE.isit());$('go').onclick=()=>{audio();HFF.oyunda();S.mode='dive';S.k=0;S.k0=cam.position.clone();$('start').classList.add('off');$('start').inert=true;setTimeout(()=>{YUKLE.kapat()},900);$('hud').classList.remove('off')};
 if(!window.TEST)requestAnimationFrame(loop)}
setTimeout(()=>Promise.race([zemAc(),new Promise(o=>setTimeout(o,4000))]).then(()=>{boot().catch(e=>{console.error(e);YUKLE.onar(String(e?.message||e)+' @kurulum')})}),60);
