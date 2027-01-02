'use strict';
/* ---- Işık motoru: HDR gökyüzünden ortam ışığı, iki kademeli gölge, foto dokulu fiziksel malzemeler, son işlem ---- */
const TEL=matchMedia('(pointer:coarse)').matches;
const W1=new THREE.DataTexture(new Uint8Array([188,188,188,255]),1,1);W1.needsUpdate=true;W1.colorSpace=THREE.SRGBColorSpace;
/* ag: ağaç resimleri tek atlasta 32 göz; telefonda iki kez küçülünce yapraklar kesik kâğıda dönüyordu */
const tload=(f,srgb=1,rep=1,ag=0)=>{const t=new THREE.TextureLoader().load('foto/'+f,function hz_(){if(typeof HFF==='undefined')return void setTimeout(hz_,30);t.ok=1;if(TEL&&ag){t.image=HFF.kucult(t.image,HFF.k>1?.5:2/3);t.kck=1}else if(TEL&&t.image.width>1600)t.image=HFF.kucult(t.image,.5);HFF.boy(t);HFF.sal(t)});t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=TEL?4:16;return t};
const TX={cim:tload('cim.jpg'),orman:tload('orman.jpg'),beton:tload('beton.jpg'),asfalt:tload('asfalt.jpg'),siva:tload('siva.jpg'),kiremit:tload('kiremit.jpg'),kiremitN:tload('kiremit_n.jpg',0),parke:tload('parke.jpg'),parkeN:tload('parke_n.jpg',0),tas:tload('tas.jpg'),kaya:tload('kaya.jpg'),yaya:tload('yaya.webp',1,0),agac:tload('agac.webp',1,0,1),ot:tload('ot.webp',1,0)};
TX.agac.anisotropy=TX.ot.anisotropy=2;
// bütün malzemelerin ortak kullandığı değerler
const G_={mcz:{value:60000},parl:{value:.2},ssa:{value:0},sun:{value:new THREE.Vector3(0,1,0)},wet:{value:0},yag:{value:0},gece:{value:0},t:{value:0},ply:{value:new THREE.Vector4(0,-999,0,0)},cim:{value:TX.cim},orman:{value:TX.orman},beton:{value:TX.beton},asf:{value:TX.asfalt},siva:{value:TX.siva},tas:{value:TX.tas},kaya:{value:TX.kaya}};

/* üç.js gölgelendirici parçaları: uzak gölge kademesi ve renkli hava perspektifi */
{const C=THREE.ShaderChunk;
 C.fog_fragment=`#ifdef USE_FOG
 vec3 fgX=1.-exp(-fogDensity*vFogDepth*vec3(.80,1.,1.24));vec3 fgC=fogColor;
 #if defined(STANDARD)&&NUM_DIR_LIGHTS>0
 {float fgS=max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.);fgC+=directionalLights[0].color*(.085*pow(fgS,6.)+.02*fgS);}
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fgC,fgX);
#endif`;
 const s=C.lights_fragment_begin,a=s.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),b=s.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
 C.lights_fragment_begin='float gSh=1.;\n'+s.slice(0,a)+`#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 {DirectionalLight dL=directionalLights[0];getDirectionalLightInfo(dL,directLight);
 #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 if(receiveShadow){vec3 c0=vDirectionalShadowCoord[0].xyz;float e0=max(abs(c0.x-.5),abs(c0.y-.5)),k0=smoothstep(.40,.485,e0);
  if(k0<1.)gSh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
  #if NUM_DIR_LIGHT_SHADOWS > 1
  if(k0>0.){vec3 c1=vDirectionalShadowCoord[1].xyz;float e1=max(abs(c1.x-.5),abs(c1.y-.5));gSh=mix(gSh,mix(getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]),1.,smoothstep(.45,.495,e1)),k0);}
  #else
  gSh=mix(gSh,1.,k0);
  #endif
 }
 #endif
 directLight.color*=gSh;RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#endif
`+s.slice(b)}

const GL_=`vec2 tg_(vec3 n){float a=floor(atan(n.x,-n.z)*15.2789+.5)/15.2789;return vec2(cos(a),sin(a));}
float h_(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float n_(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h_(i),h_(i+vec2(1,0)),f.x),mix(h_(i+vec2(0,1)),h_(i+vec2(1,1)),f.x),f.y);}
float f_(vec2 p){return n_(p)*.55+n_(p*2.3+7.)*.3+n_(p*5.1+3.)*.15;}
vec3 bmp(vec3 P,vec3 N,float h,float s,float fd){vec3 X=dFdx(P),Y=dFdy(P),A=cross(Y,N),B=cross(N,X);float D=dot(X,A)*fd;vec3 g=sign(D)*(dFdx(h)*A+dFdy(h)*B)*s;float gl=length(g);g*=min(1.,.62*abs(D)/max(gl,1e-9));return normalize(abs(D)*N-g);}
`;
const LUM='vec3(.3,.55,.15)';
/* türler: renk (albedo) ve kabartma/pürüz kodu */
/* alaturka kiremit: kırmızı ve eğimli yüzeylere yuvarlak oluklu sıra */
const KRM=`if(vColor.r>.165&&vColor.r>vColor.b*3.6&&vColor.g>vColor.b*1.15&&vColor.r<.62&&abs(vWn.y)>.22&&abs(vWn.y)<.992){vec3 fn_=normalize(cross(dFdx(vWp),dFdy(vWp))+1e-7);vec2 t_=tg_(fn_);float eg=max(sqrt(1.-vWn.y*vWn.y),.16);vec2 q_=vec2(dot(vWp.xz,t_)/.235,vWp.y/eg/.36);float su=fract(q_.x),ro=floor(q_.y),w_=max(fwidth(q_.x),fwidth(q_.y)),nr=1.-smoothstep(.35,1.1,w_),ol=abs(su-.5)*2.,hk=h_(vec2(floor(q_.x),ro));
  vec3 kc=mix(vec3(.30,.105,.055),vec3(.43,.19,.10),hk);kc=mix(kc,vec3(.20,.12,.085),step(.82,h_(vec2(ro,floor(q_.x)+9.))));kc=mix(vec3(.335,.135,.075),kc,nr);hh=(sqrt(max(0.,1.-ol*ol))*.9+fract(q_.y)*.35)*nr;
  diffuseColor.rgb=kc*mix(1.,mix(.42,1.15,smoothstep(.05,.75,1.-ol))*mix(.62,1.,smoothstep(0.,.16,fract(q_.y))),nr)*mix(.72,1.12,f_(vWp.xz*.45))*mix(vec3(.80,.84,.72),vec3(1.05,1.,.96),smoothstep(.32,.6,f_(vWp.xz*.16+11.)));rg_=.9;}else if(vColor.r>.165&&vColor.r>vColor.b*3.6&&vColor.g>vColor.b*1.15&&vColor.g<vColor.b*3.4&&vColor.r<.62){diffuseColor.rgb=vec3(.27,.115,.066)*mix(.6,1.1,f_(vec2(vWp.x+vWp.z,vWp.y)*2.));}`;
const KIND={
 duvar:{u:['siva'],c:`vec2 wq=vec2(dot(vWp.xz,vec2(-vWn.z,vWn.x)),vWp.y);wd=length(vViewPosition);float wm=texture2D(roughnessMap,vRoughnessMapUv).r;
  hh=texture2D(siva,wq*.42).g;float gr=f_(vec2(wq.x*1.7,wq.y*.16)),bl=f_(wq*.23+11.);
  vec3 wc=vColor*mix(1.,hh*2.,.8*smoothstep(60.,6.,wd)+.2)*mix(.76,1.05,smoothstep(.22,.58,gr))*mix(vec3(.80,.77,.72),vec3(1.04),smoothstep(.2,.7,bl));
  diffuseColor.rgb=texture2D(map,vMapUv).rgb*mix(vec3(1.),wc,wm);`,n:`normal=bmp(-vViewPosition,normal,hh*wm,.011*smoothstep(24.,3.,wd),faceDirection);`},
 dukkan:{u:['siva'],c:`wd=length(vViewPosition);diffuseColor.rgb*=.86+.2*f_(vWp.xy*.9+vWp.z);`,r:`{float uq=vWp.x*.7+vWp.z*.7;totalEmissiveRadiance*=mix(.34,.80,f_(vec2(uq*5.,vWp.y*.6)))*(1.-.30*smoothstep(.40,.47,abs(fract(vWp.y*2.1)-.5)))*mix(.6,1.1,smoothstep(.2,.8,f_(vec2(uq*.5,3.))))*vec3(1.,.86,.66);}`},
 cati:{u:[],c:`diffuseColor.rgb=texture2D(map,vMapUv).rgb*mix(vec3(1.),vColor/vec3(.36,.075,.04),.72)*mix(.62,1.12,f_(vWp.xz*.35))*mix(vec3(.74,.78,.70),vec3(1.06,1.,.96),smoothstep(.3,.62,f_(vWp.xz*.07+31.)));`},
 duz:{u:['beton'],c:`wd=length(vViewPosition);{/* düşey yüzde doku duvara dik izdüşer: eğik çizgi yapmaz */vec3 an_=abs(vWn);vec2 bu_=an_.y>.6?vWp.xz:an_.x>an_.z?vWp.zy:vWp.xy;vec3 b_=texture2D(beton,bu_*.31).rgb;hh=dot(b_,${LUM});float ky=smoothstep(.75,.95,vWn.y);diffuseColor.rgb=vColor*mix(1.,hh/.158,mix(.24,.6,smoothstep(.6,.9,vWn.y))*smoothstep(90.,10.,wd))*(.72+.5*f_(vWp.xz*.4+vWp.y))*mix(1.,.52+.75*smoothstep(.25,.65,f_(vWp.xz*.16+3.)),ky);}`,n:`normal=bmp(-vViewPosition,normal,hh,.02*smoothstep(20.,3.,wd),faceDirection);`},
 lm:{u:['siva','tas','kaya','cim'],c:`wd=length(vViewPosition);{vec3 a_=abs(vWn);a_=pow(a_,vec3(4.));a_/=a_.x+a_.y+a_.z;float ny=abs(vWn.y),rb=vColor.r/max(vColor.b,.001),gb=vColor.g/max(vColor.b,.001),lu=dot(vColor,${LUM});
  float st=smoothstep(1.32,1.38,rb)*(1.-smoothstep(2.25,2.35,rb))*smoothstep(1.2,1.26,gb)*smoothstep(1.02,1.05,vColor.r/vColor.g),kr=st*(1.-smoothstep(.185,.20,lu)),cg=smoothstep(1.12,1.25,vColor.g/max(vColor.r,.001))*smoothstep(1.5,1.9,gb)*smoothstep(.6,.8,vWn.y);
  float g_=f_(vec2(vWp.x+vWp.z,vWp.y*.22)*1.3),fd=smoothstep(140.,20.,wd);
  if(st>.01){vec3 fn_=normalize(cross(dFdx(vWp),dFdy(vWp))+1e-7);vec2 q_=ny>.7?vWp.xz:vec2(dot(vWp.xz,tg_(fn_)),vWp.y);float ta=dot(texture2D(tas,q_*.31,1.3).rgb,${LUM})/.268,k1=dot(texture2D(kaya,vWp.zy*.19,1.3).rgb*a_.x+texture2D(kaya,vWp.xz*.19,1.3).rgb*a_.y+texture2D(kaya,vWp.xy*.19,1.3).rgb*a_.z,${LUM})/.286;hh=mix(ta,k1,step(.5,kr))*.5;diffuseColor.rgb*=mix(1.,mix(1.,hh*2.,.85*fd+.1),st);}
  else if(cg>.01){vec3 c_=mix(texture2D(cim,vWp.xz*.37).rgb,texture2D(cim,vWp.zx*.083).rgb,.5);hh=dot(c_,${LUM})*2.5;diffuseColor.rgb=c_*vec3(.54,.76,.62)*mix(.75,1.25,f_(vWp.xz*.13));}
  else{hh=texture2D(siva,vWp.zy*.5).g*a_.x+texture2D(siva,vWp.xz*.5).g*a_.y+texture2D(siva,vWp.xy*.5).g*a_.z;diffuseColor.rgb*=mix(1.,hh*2.,smoothstep(50.,5.,wd)*.8);}
  float ak=smoothstep(.42,.80,lu),yt=smoothstep(.8,.97,vWn.y);diffuseColor.rgb*=mix(.84,1.07,g_)*mix(1.,.80,ak)*mix(1.,.66+.42*f_(vWp.xz*.10)+.10*(f_(vWp.xz*1.3)-.5),yt*ak);rg_=st;
  /* düz zemin: açık renk beton dört metrelik derzli dökülür, koyu renk asfalt taneli görünür; ikisinde de kılcal çatlak, yama ve su izi */
  float pl=smoothstep(.97,.995,vWn.y)*(1.-st)*(1.-step(.01,cg))*smoothstep(110.,30.,wd)*(1.-smoothstep(1.35,1.6,max(rb,1./max(rb,.01))));
  if(pl>.01){vec2 p_=vWp.xz;float w_=max(fwidth(p_.x),fwidth(p_.y)),as=1.-smoothstep(.17,.25,lu),in_=texture2D(siva,mat2(.83,-.56,.56,.83)*p_*1.9).g,ir=texture2D(siva,mat2(.31,.95,-.95,.31)*p_*.71+n_(p_*.21)*.4).g;/* dönük iki örnek: doku tekrarı fayans gibi görünmesin */
   vec2 e_=2.-abs(fract(p_*.25)-.5)*4.;float dz=(1.-smoothstep(.008,.016+w_,min(e_.x,e_.y)))*min(1.,.03/max(w_,.03))*(1.-as),pd=mix(.87+.20*h_(floor(p_*.25)),.88+.2*step(.72,h_(floor(p_/vec2(5.3,3.7)))),as);
   ${TEL?'float ct=0.,lk=smoothstep(.56,.80,n_(p_*.5+4.));':`float cz=abs(n_(p_*.55+3.*n_(p_*.9))-.5),ct=(1.-smoothstep(.0,.006+w_*.9,cz))*min(1.,.02/max(w_,.02))*smoothstep(.52,.70,n_(p_*.13+9.))*smoothstep(.40,.62,n_(p_*.63+5.)),lk=smoothstep(.56,.80,f_(p_*.31+4.));`}
   float tn=clamp(1.+((in_*.5+ir*.5)*2.-1.)*mix(.9,1.5,as)*smoothstep(22.,4.,wd),.6,1.4)*mix(1.,.90+.22*h_(floor(p_*55.)),as*smoothstep(7.,2.,wd));
   diffuseColor.rgb*=mix(1.,pd*tn*(1.-.55*dz)*(1.-.55*ct)*(1.-.24*lk),pl);hh=mix(hh,in_*mix(.5,1.1,as)-dz*.8-ct*.6,pl*smoothstep(30.,8.,wd));}}`+KRM,y:`ysm=parl*.42*smoothstep(.93,.985,vWn.y)*(1.-step(.06,vColor.g-max(vColor.r,vColor.b)));`,n:`normal=bmp(-vViewPosition,normal,hh,mix(.012,.05,rg_)*smoothstep(40.,3.,wd),faceDirection);`},
 kayalik:{u:['kaya'],c:`wd=length(vViewPosition);{vec3 a_=pow(abs(vWn),vec3(3.));a_/=a_.x+a_.y+a_.z;
  #define K3(s) (texture2D(kaya,vWp.zy*s).rgb*a_.x+texture2D(kaya,vWp.xz*s).rgb*a_.y+texture2D(kaya,vWp.xy*s).rgb*a_.z)
  vec3 b1=K3(.034),b2=K3(.15),b3=K3(.71);float l1=dot(b1,${LUM})/.286,l2=dot(b2,${LUM})/.286,l3=dot(b3,${LUM})/.286,yk=smoothstep(60.,8.,wd);
  #define K3B(s,b) dot(texture2D(kaya,vWp.zy*s,b).rgb*a_.x+texture2D(kaya,vWp.xz*s,b).rgb*a_.y+texture2D(kaya,vWp.xy*s,b).rgb*a_.z,vec3(.3,.55,.15))
  hh=K3B(.034,2.2)/.286*2.6+K3B(.15,2.8)/.286*.7*smoothstep(260.,60.,wd);vec2 yz=vec2(vWp.x*.7-vWp.z,vWp.y);
  float ak=f_(vec2(yz.x*.32,yz.y*.018)),ta=f_(vec2(yz.x*.03+4.,yz.y*.05));diffuseColor.rgb=vColor*mix(vec3(1.),b1/dot(b1,${LUM}),.55)*mix(.55,1.25,smoothstep(.35,1.5,l1))*mix(.72,1.22,clamp(l2*.5,0.,1.))*mix(1.,mix(.75,1.2,l3*.5),yk);
  diffuseColor.rgb*=mix(1.,.42,smoothstep(.52,.70,ak)*(1.-smoothstep(.2,.7,vWn.y)));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.22,1.02,.76),smoothstep(.5,.72,ta)*.7);
  float ot=smoothstep(.34,.62,vWn.y+(f_(vWp.xz*.35+vWp.y*.2)-.5)*.55);ot*=smoothstep(.20,.62,l3*.55+f_(vWp.xz*2.3+vWp.y*1.7)*.55)*smoothstep(.25,.55,f_(vWp.xz*.6+vWp.y*.5+9.)+.12);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.030,.043,.016),vec3(.085,.082,.034),f_(vWp.xz*.9+vWp.y*.7))*mix(.45,1.5,f_(vWp.xz*5.+vWp.y*3.))*mix(.6,1.25,clamp(l3*.6,0.,1.)),ot*.94);}`,n:`normal=bmp(-vViewPosition,normal,hh,mix(.13,.065,smoothstep(60.,8.,wd))*smoothstep(900.,120.,wd),faceDirection);`},
 /* kıyı taşı: mendirek ve sahil kayaları. Üç yönden kaya dokusu, su hizasında ıslak koyu kuşak ve yosun */
 kiyi:{u:['kaya'],c:`wd=length(vViewPosition);{vec3 a_=pow(abs(vWn),vec3(4.));a_/=a_.x+a_.y+a_.z;
  #define K3(s) (texture2D(kaya,vWp.zy*s).rgb*a_.x+texture2D(kaya,vWp.xz*s).rgb*a_.y+texture2D(kaya,vWp.xy*s).rgb*a_.z)
  vec3 b2=K3(.17),b3=K3(.83);float l2=dot(b2,${LUM})/.286,l3=dot(b3,${LUM})/.286,yk=smoothstep(45.,6.,wd),su=smoothstep(1.55,.55,vWp.y+(f_(vWp.xz*.9)-.5)*.7);
  hh=(l2*.75+l3*.34*yk)*smoothstep(160.,30.,wd);diffuseColor.rgb*=mix(vec3(1.),b2/max(dot(b2,${LUM}),.02),.4)*mix(.62,1.28,clamp(l2*.5,0.,1.))*mix(1.,mix(.72,1.22,clamp(l3*.5,0.,1.)),yk)*mix(1.15,1.55,f_(vWp.xz*.21+vWp.y*.3));
  diffuseColor.rgb*=mix(1.,.58,su);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.030,.040,.016),smoothstep(.95,.35,vWp.y)*smoothstep(.42,.62,f_(vWp.xz*1.7+vWp.y))*.7);}`,r:`roughnessFactor=mix(.92,${TEL?'.74':'.42'},smoothstep(1.35,.5,vWp.y));`,n:`normal=bmp(-vViewPosition,normal,hh,${TEL?'.011':'mix(.042,.026,smoothstep(60.,8.,wd))'}*smoothstep(160.,30.,wd),faceDirection);`},
 /* kesme taş: Ayasofya, Ortahisar, Gülbahar gibi tarihî yapılar */
 kesme:{u:['tas','siva'],c:`wd=length(vViewPosition);{vec3 fn_=normalize(cross(dFdx(vWp),dFdy(vWp))+1e-7);float mx=max(vColor.r,max(vColor.g,vColor.b)),mn=min(vColor.r,min(vColor.g,vColor.b)),sat=(mx-mn)/max(mx,.001),lu=dot(vColor,${LUM});
  if(abs(vWn.y)<.35&&sat<.62&&lu>.13&&lu<.70&&vColor.b<vColor.r*1.04){vec2 q_=vec2(dot(vWp.xz,tg_(fn_)),vWp.y);float ro=floor(q_.y/.46),ge=mix(.62,1.15,h_(vec2(ro,3.))),k_=q_.x/ge+h_(vec2(ro,9.))*7.,co=floor(k_);vec2 e_=vec2(min(fract(k_),1.-fract(k_))*ge,min(fract(q_.y/.46),1.-fract(q_.y/.46))*.46);float w_=max(fwidth(q_.x),fwidth(q_.y)),dz=1.-smoothstep(.006,.022+w_,min(e_.x,e_.y)),nr=1.-smoothstep(.05,.22,w_),h1=h_(vec2(co,ro)),h2_=h_(vec2(co+31.,ro));
   vec3 t_=mix(vec3(1.),mix(vec3(1.05,1.0,.87),vec3(.84,.88,.92),smoothstep(.62,.72,h1)),.62);float tx=texture2D(siva,q_*.9).g*2.;diffuseColor.rgb*=mix(vec3(1.),t_*mix(.82,1.12,h2_)*mix(1.,tx,.55),nr)*mix(1.,.52,dz*nr);hh=(1.-dz)*nr+tx*.18;rg_=1.;
   diffuseColor.rgb*=mix(.70,1.06,f_(vec2(q_.x*.35,q_.y*.12+3.)))*mix(.80,1.,smoothstep(0.,.5,f_(q_*.9+5.)));}
  else{hh=texture2D(siva,vWp.xz*.5).g;diffuseColor.rgb*=mix(1.,hh*2.,smoothstep(50.,5.,wd)*.6)*mix(.8,1.05,f_(vWp.xz*.3+vWp.y));}totalEmissiveRadiance*=diffuseColor.rgb*(rg_>.8?3.:1.6)*(1.-smoothstep(.3,.6,abs(vWn.y)))*mix(.35,1.15,f_(vec2((vWp.x+vWp.z)*.16,vWp.y*.10)));}`+KRM,n:`normal=bmp(-vViewPosition,normal,hh,mix(.012,.030,rg_)*smoothstep(45.,4.,wd),faceDirection);`},
 /* moloz taş duvar: açık harç, düzensiz taş (Sümela, Kızlar Manastırı) */
 moloz:{u:['siva'],c:`wd=length(vViewPosition);{vec3 fn_=normalize(cross(dFdx(vWp),dFdy(vWp))+1e-7);float mx=max(vColor.r,max(vColor.g,vColor.b)),mn=min(vColor.r,min(vColor.g,vColor.b)),sat=(mx-mn)/max(mx,.001),lu=dot(vColor,${LUM});
  if(abs(vWn.y)<.35&&sat<.66&&lu>.14&&vColor.b<vColor.r*.76){vec2 q0=vec2(dot(vWp.xz,tg_(fn_)),vWp.y);float tx=texture2D(siva,q0*.9).g*2.;diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,${LUM})),diffuseColor.rgb,.70);
   float ts=0.,nr=0.;
   if(wd<65.){float by_=mix(1.,1.42,smoothstep(.44,.56,f_(q0*.45+7.)));vec2 q_=q0*vec2(2.35,4.1)*by_;q_.x+=.35*sin(floor(q_.y)*2.4)+.5*f_(q0*1.3);q_.y+=.35*(f_(q0*vec2(.6,.9)+3.)-.5);vec2 c_=floor(q_),f2=fract(q_);float a1=9.,a2=9.,ih=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(float(i),float(j)),o=g+.5+.34*(vec2(h_(c_+g),h_(c_+g+71.))*2.-1.)-f2;float d=dot(o,o);if(d<a1){a2=a1;a1=d;ih=h_(c_+g+13.);}else if(d<a2)a2=d;}
    float w_=max(fwidth(q_.x),fwidth(q_.y));nr=(1.-smoothstep(.25,1.1,w_))*smoothstep(65.,45.,wd);ts=smoothstep(.05,.05+.14+w_*.5,sqrt(a2)-sqrt(a1));float sx=fract(ih*7.3),sy=fract(ih*23.7);vec3 tc=mix(mix(vec3(.70,.70,.71),vec3(1.05,.97,.86),ih),vec3(.93,.76,.60),step(.90,sy))*mix(.60,1.14,sx);diffuseColor.rgb*=mix(vec3(.86,.84,.80),mix(vec3(.98,.95,.90),tc,ts)*mix(1.,tx,.75),nr);}
   else diffuseColor.rgb*=vec3(.86,.84,.80);
   // eski sıva kalıntıları, yağmur akıntısı, dipte yosun ve nem
   float sv=smoothstep(.665,.72,f_(q0*vec2(.17,.23)+11.)+(f_(q0*1.9)-.5)*.20+(tx-1.)*.10);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.375,.325)*mix(.78,1.08,f_(q0*.8+2.))*mix(1.,tx,.35),sv*.72);hh=mix(ts*nr+tx*.22,tx*.35+.55,sv*.8);rg_=1.;
   float ak_=smoothstep(.50,.80,f_(vec2(q0.x*1.15,q0.y*.055+3.)))*(.55+.45*f_(vec2(q0.x*5.,q0.y*.3)));diffuseColor.rgb*=mix(1.,.50,ak_)*mix(.70,1.08,f_(vec2(q0.x*.22,q0.y*.09+3.)))*mix(.80,1.04,smoothstep(.1,.6,f_(q0*.7+5.)));
   float ys_=smoothstep(.62,.80,f_(q0*vec2(.33,.20)+21.)+(tx-1.)*.16);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.70,.46),ys_*.65);}
  else if(vWn.y>.94&&sat<.5&&lu>.2){vec2 q_=vWp.xz/vec2(.95,.62);float r_=floor(q_.y);q_.x+=h_(vec2(r_,4.))*3.;vec2 f2=abs(fract(q_)-.5),w_=fwidth(q_);float w2=max(w_.x,w_.y),nr=1.-smoothstep(.2,.9,w2),dz=smoothstep(.44-w2,.48,max(f2.x,f2.y)),tx=texture2D(siva,vWp.xz*.6).g*2.;hh=(1.-dz)*nr+tx*.2;diffuseColor.rgb*=vec3(.62,.63,.64)*mix(1.,mix(.72,1.12,h_(vec2(floor(q_.x),r_)))*mix(1.,.55,dz)*mix(1.,tx,.45),nr)*mix(.72,1.08,f_(vWp.xz*.23));rg_=.6;}
  else{hh=texture2D(siva,vWp.xz*.5).g;diffuseColor.rgb*=mix(1.,hh*2.,smoothstep(50.,5.,wd)*.6)*mix(.8,1.05,f_(vWp.xz*.3+vWp.y));}totalEmissiveRadiance*=diffuseColor.rgb*(rg_>.8?3.:1.6)*(1.-smoothstep(.3,.6,abs(vWn.y)))*mix(.35,1.15,f_(vec2((vWp.x+vWp.z)*.16,vWp.y*.10)));}`+KRM,n:`if(wd<60.)normal=bmp(-vViewPosition,normal,hh,mix(.012,.040,rg_)*smoothstep(60.,4.,wd),faceDirection);`},
 mozaik:{u:['siva'],c:`wd=length(vViewPosition);{vec2 q_=(abs(vWn.y)>.7?vWp.xz:vec2(dot(vWp.xz,normalize(vec2(-vWn.z,vWn.x)+1e-5)),vWp.y))/.075;vec2 i_=floor(q_),f_2=abs(fract(q_)-.5),w_=fwidth(q_);float nr=1.-smoothstep(.25,.9,max(w_.x,w_.y)),dz=smoothstep(.43-w_.x*.5,.47,max(f_2.x,f_2.y));hh=1.-dz*nr;diffuseColor.rgb*=mix(1.,.86+.26*h_(i_),nr)*mix(1.,.62,dz*nr)*mix(.90,1.05,f_(vec2(vWp.x+vWp.z,vWp.y*.25)*1.1));rg_=nr*(1.-dz);}`,r:`roughnessFactor=mix(.62,.30,rg_);`,n:`if(wd<12.)normal=bmp(-vViewPosition,normal,hh,.004*smoothstep(12.,2.,wd),faceDirection);`},
 yol:{u:['asf'],c:`wd=length(vViewPosition);{vec2 q_=vWn.y<.55?vec2(vWp.x+vWp.z,vWp.y):vWp.xz;float a1=texture2D(asf,q_*.83${TEL?',.9':''}).g,a2=texture2D(asf,q_*.083+.37).g,k_=smoothstep(45.,4.,wd);hh=a1;float lg=f_(q_*.11);
  diffuseColor.rgb*=mix(1.,a1*2.,.58*k_+.08)*mix(1.,a2*2.,.42)*mix(.80,1.05,lg)*mix(.74,1.,ygr)*mix(1.,.80,smoothstep(60.,400.,wd));pud=wet*smoothstep(.47,.55,f_(q_*.21+4.));diffuseColor.rgb*=mix(1.,.50,wet)*mix(1.,.62,pud);diffuseColor.rgb*=mix(1.,.86,parl);ygr=smoothstep(.0,.02,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));}`,y:`ysm=max(max(parl*.62*mix(.55,1.35,hh*1.2)*mix(.72,1.1,f_(vWp.xz*.33+2.)),wet*.55),pud)*smoothstep(.8,.93,vWn.y)*(1.-ygr);`,
  r:`roughnessFactor=mix(mix(mix(.78,.40,parl*mix(.72,1.15,hh)*(1.-ygr)),.34,wet),.038,pud);`,n:`if(wd<18.)normal=normalize(mix(bmp(-vViewPosition,normal,hh,.020*smoothstep(18.,1.5,wd),faceDirection),normal,pud));`},
 zemin:{u:['cim','orman','beton','kaya'],c:`wd=length(vViewPosition);{vec2 q_=vWp.xz;float gn=smoothstep(.015,.075,vColor.g-.5*(vColor.r+vColor.b));gn=max(gn,.94*max(smoothstep(.985,.955,vWn.y),smoothstep(.34,.50,f_(q_*.05+31.))));gn*=1.-smoothstep(.22,.62,-vF);
  /* boş arsa ve kaldırım ardı: taşların arasında öbek öbek yabani ot */float yb_=0.,yw_=smoothstep(180.,110.,wd);if(wd<180.){yb_=n_(q_*.31+3.)*.58+n_(q_*1.7+7.)*.42;gn=max(gn,smoothstep(.50,.63,yb_)*mix(.9,.6,smoothstep(.3,.8,-vF))*yw_);}
  float uz=smoothstep(60.,420.,wd);vec3 cg=vec3(0.),cb=vec3(0.);
  if(gn>.005){float fr=f_(q_*.035+5.);vec3 c1=texture2D(cim,mat2(.8,-.6,.6,.8)*q_*.09).rgb,c2=texture2D(orman,mat2(.6,.8,-.8,.6)*q_*.051).rgb;if(wd<320.){float dm=smoothstep(320.,220.,wd);c1=mix(c1,texture2D(cim,q_*.37).rgb,.55*dm);c2=mix(c2,texture2D(orman,q_*.24).rgb,.5*dm);}
   cg=mix(c1*vec3(.70,.86,.60),c2*vec3(.36,.50,.32),smoothstep(.50,.74,fr+.18*(wd<350.?n_(q_*.7)-.5:0.)));
   {vec2 tr=mat2(.86,-.51,.51,.86)*q_+14.*vec2(n_(q_*.017),n_(q_*.019+4.)),tc=floor(tr/vec2(74.,47.)),tf=abs(fract(tr/vec2(74.,47.))-.5);float th=h_(tc),kr=smoothstep(.40,.62,f_(q_*.0031+2.));vec3 ot=mix(vec3(.72,.80,.62),mix(vec3(1.12,1.06,.84),vec3(.92,1.10,.82),step(.35,th)),step(.22,th))*mix(.82,1.15,h_(tc+7.));cg*=mix(vec3(1.),ot*mix(1.,.74,smoothstep(.47,.49,max(tf.x,tf.y))),kr*(1.-vF)*.9);}vec3 vt=vColor/max(dot(vColor,${LUM}),.02)*.158;cg*=mix(vec3(1.),vt/vec3(.095,.225,.055),.22)*mix(.70,1.22,f_(q_*.012));
   {float k1=n_(q_*.105),k2=wd<600.?n_(q_*.27+9.):.5;hf=k1*.62+k2*.38;float dk=smoothstep(.12,.62,vF+.35*(f_(q_*.03+2.)-.5));rg_=dk;vec3 or=mix(vec3(.0085,.0165,.0070),mix(vec3(.027,.045,.014),vec3(.042,.052,.018),n_(q_*.021)),smoothstep(.22,.78,hf));cg=mix(cg,mix(cg*.42,or,.35+.65*uz),dk);}
   cg*=vec3(.47,.50,.52);}
  if(gn<.995){vec3 bt0=texture2D(beton,q_*.29).rgb;float fn0=f_(q_*.09);cb=bt0*mix(.8,1.25,fn0)*(vColor/vec3(.30,.285,.245));if(wd<260.)cb=mix(cb,cb*vec3(.72,.66,.55),smoothstep(.45,.7,f_(q_*.31+9.)));
   cb*=mix(1.,.62+.62*f_(q_*.055+21.),uz)*vec3(.86,.85,.83)*vec3(.80,.78,.76);cb*=mix(vec3(1.),vec3(1.18,.97,.72),smoothstep(.34,.50,yb_)*.85*yw_);float bt=smoothstep(.15,.50,-vF);if(bt>.005){vec3 b2=vec3(dot(bt0,vec3(.33)))*vec3(1.,.985,.95)*mix(.68,.94,fn0);if(wd<40.)b2*=mix(1.,.80,smoothstep(.485,.497,max(abs(fract(q_.x*.25)-.5),abs(fract(q_.y*.25)-.5)))*smoothstep(40.,8.,wd));cb=mix(cb,b2,bt);}}
  vec3 cc=mix(cb,cg,gn);hf*=gn;{float dk=1.-smoothstep(.50,.72,vWn.y);if(dk>0.){vec3 a_=pow(abs(vWn),vec3(3.));a_/=a_.x+a_.y+a_.z;vec3 k1=texture2D(kaya,vWp.zy*.043).rgb*a_.x+texture2D(kaya,q_*.043).rgb*a_.y+texture2D(kaya,vWp.xy*.043).rgb*a_.z;vec3 kr=k1;if(wd<220.){vec3 k2=texture2D(kaya,vWp.zy*.19).rgb*a_.x+texture2D(kaya,q_*.19).rgb*a_.y+texture2D(kaya,vWp.xy*.19).rgb*a_.z;kr=mix(k1,k1*dot(k2,${LUM})/.286,.7*smoothstep(220.,160.,wd));}kr*=.62*mix(.7,1.15,f_(vWp.xy*.05+vWp.z*.04));if(gn>.005)kr=mix(kr,cg*1.1,smoothstep(.45,.7,f_(vec2(vWp.x+vWp.z,vWp.y)*.11))*.75*gn);cc=mix(cc,kr,dk);hf*=1.-dk;}}hh=dot(cc,${LUM});diffuseColor.rgb=cc*mix(1.,.62,wet);}`,r:`roughnessFactor=mix(.97,.62,wet);`,n:`if(wd<26.)normal=bmp(-vViewPosition,normal,hh,.05*smoothstep(26.,2.,wd),faceDirection);if(wd>30.&&wd<2000.&&rg_>.01)normal=bmp(-vViewPosition,normal,hf*rg_,1.1*smoothstep(30.,160.,wd)*(1.-smoothstep(700.,2000.,wd)),faceDirection);`},
 araba:{u:['gece'],c:`if(vR<.2||vR>.28)diffuseColor.rgb=vBc;`,r:`roughnessFactor=vR;metalnessFactor=vR<.09?.62:vR<.4?.26:0.;if(vR>.09&&vR<.13)totalEmissiveRadiance+=vBc*gece*(vR<.11?4.0:3.0);`}};
/* lmb: lm'nin boyalı yapı hâli (krem duvar taş sanılmaz); lmi: gece kendi renginde yanan hâli */
KIND.lmb={...KIND.lm,c:KIND.lm.c.replace('float st=smoothstep(','float st=0.*smoothstep(')};KIND.lmi={...KIND.lmb,r:(KIND.lm.r||'')+'totalEmissiveRadiance*=diffuseColor.rgb;'};
const MKIND=(kind,o={})=>{const K=KIND[kind],m=new THREE.MeshStandardMaterial({roughness:.93,metalness:0,...o});m.onBeforeCompile=h=>{for(const k of['mcz','wet','parl','ssa',...K.u])h.uniforms[k]=G_[k];const car=kind==='araba',zm=kind==='zemin';
  h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform float mcz;'+(car?'attribute float aR;varying float vR;varying vec3 vBc;':'')+(zm?'attribute float aF;varying float vF;':'')).replace('#include <project_vertex>',`#include <project_vertex>
  {vec4 w_=vec4(transformed,1.);vec3 o_=objectNormal;
  #ifdef USE_INSTANCING
  w_=instanceMatrix*w_;o_=mat3(instanceMatrix)*o_;
  #endif
  vWp=(modelMatrix*w_).xyz;if(vWp.z>5e4)vWp.z-=mcz;else if(vWp.z>2e4)vWp.z-=3e4;vWn=normalize(mat3(modelMatrix)*o_);${car?'vR=aR;vBc=color;':''}${zm?'vF=aF;':''}}`);
  let f=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform float wet,parl,ssa;'+(car?'varying float vR;varying vec3 vBc;':'')+(zm?'varying float vF;':'')+K.u.map(k=>`uniform ${k==='gece'?'float':'sampler2D'} ${k};`).join('')+GL_)
   .replace('#include <map_pars_fragment>','#include <map_pars_fragment>\nfloat hh=0.,wd=0.,pud=0.,rg_=0.,hf=0.,ysm=0.,ygr=0.;').replace('#include <color_fragment>','#include <color_fragment>\n'+K.c);
  if(K.r)f=f.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+K.r);
  /* yansıma parlaması bastırma (geometrik speküler kenar yumuşatma): normal haritası piksel içinde hızlı değişince pürüzlülük yükselir; taş ve parke uzakta kum gibi kıpırdamaz */
  f=f.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n{vec3 nx_=dFdx(normal),ny_=dFdy(normal);float va_=max(dot(nx_,nx_),dot(ny_,ny_));material.roughness=min(1.,max(material.roughness,pow(clamp(va_,0.,1.),.3333)*1.25));}');if(K.n)f=f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+K.n);if(K.y)f=f.replace('#include <dithering_fragment>','#include <dithering_fragment>\n#ifdef OPAQUE\n'+K.y+'gl_FragColor.a=1.-clamp(ysm,0.,1.)*ssa;\n#endif');h.fragmentShader=f};
 m.customProgramCacheKey=()=>'k_'+kind;return m};
const SM_=(o={})=>new THREE.MeshStandardMaterial({roughness:.9,metalness:0,...o});

/* ---- cephe dokusu: renk, ışık, pürüz/maske ve yükseklikten normal ---- */
const FZ=TEL?1024:2048;
function cepheTex(){const mk=()=>{const c=document.createElement('canvas');c.width=c.height=FZ;const g=c.getContext('2d',{willReadFrequently:true});g.scale(FZ/1024,FZ/1024);return[c,g]},[cC,c]=mk(),[cH,h]=mk(),[cO,o]=mk(),[cN,e]=mk();
 let sd=4711;const R=()=>(sd=(sd*1103515245+12345)&2147483647)/2147483647;
 c.fillStyle='#fff';c.fillRect(0,0,1024,1024);h.fillStyle='rgb(150,150,150)';h.fillRect(0,0,1024,1024);o.fillStyle='rgb(255,236,0)';o.fillRect(0,0,1024,1024);e.fillStyle='#000';e.fillRect(0,0,1024,1024);
 const r=(x,y,w,q,col,hg,or)=>{if(col){c.fillStyle=col;c.fillRect(x,y,w,q)}if(hg!=null){h.fillStyle=`rgb(${hg},${hg},${hg})`;h.fillRect(x,y,w,q)}if(or){o.fillStyle=or;o.fillRect(x,y,w,q)}},NW='rgb(0,110,0)',GLS='rgb(0,14,105)',MT='rgb(0,120,60)';
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){const X=i*128,Y=j*128,L=lit[j*8+i],bk=i%4===1||i%4===2,q=R();
  // kat silmesi ve hafif is
  c.fillStyle='rgba(70,62,52,.10)';c.fillRect(X,Y+121,128,2);r(X,Y+123,128,5,null,170);
  const wx=X+(bk?18:34),wy=Y+(bk?22:30),ww=bk?92:60,wh=bk?98:64;
  // söve ve derin pencere boşluğu
  r(wx-5,wy-5,ww+10,wh+(bk?5:8),'#f1eee6',172);r(wx,wy,ww,wh,'#d9d5cb',60,NW);
  const pan=bk?[[0,.42,wh],[.42,.58,wh*.62]]:[[0,.5,wh],[.5,.5,wh]];
  if(bk)r(wx+ww*.42,wy+wh*.62+3,ww*.58,wh*.38-3,'#e9e5da',150,'rgb(200,236,0)');
  for(const[u,w0,q0]of pan){const x=wx+u*ww+1,w=w0*ww-2,F=4.5;r(x,wy+1,w,q0-2,'#f4f3ef',112,NW);const gx=x+F,gy=wy+1+F,gw=w-2*F,gh=q0-2-2*F,lg=c.createLinearGradient(0,gy,0,gy+gh);lg.addColorStop(0,'#1b2329');lg.addColorStop(.5,'#39444a');lg.addColorStop(1,'#4a5358');c.fillStyle=lg;c.fillRect(gx,gy,gw,gh);r(gx,gy,gw,gh,null,78,GLS);
   const k=(q*7+u*3)%1;
   if(k<.5){ // tül perde
    for(let s=0;s<gw;s+=2.2){const v=150+38*Math.sin(s*1.35+q*9)|0;c.fillStyle=`rgba(${v},${v},${v-7},.62)`;c.fillRect(gx+s,gy,2.3,gh)}}
   else if(k<.68){for(let s=0;s<gw;s+=2.6){const v=.75+.25*Math.sin(s*1.1),a=[[120,84,62],[92,104,116],[140,128,100]][(i+j)%3];c.fillStyle=`rgba(${a.map(b=>b*v|0)},.85)`;if(s<gw*.3||s>gw*.7)c.fillRect(gx+s,gy,2.7,gh)}}
   else if(k<.82){const sh=gh*(.3+.6*R());r(gx-1,gy-1,gw+2,sh,'#cfccc3',100,NW);for(let s=0;s<sh;s+=3.4){c.fillStyle='rgba(60,58,54,.35)';c.fillRect(gx-1,gy+s,gw+2,1)}}
   // cama düşen eğik gökyüzü parıltısı
   c.save();c.beginPath();c.rect(gx,gy,gw,gh);c.clip();c.fillStyle='rgba(190,212,226,.10)';c.beginPath();c.moveTo(gx,gy+gh*.75);c.lineTo(gx+gw,gy+gh*.1);c.lineTo(gx+gw,gy+gh*.45);c.lineTo(gx,gy+gh*1.1);c.fill();c.restore();
   if(L){const W=['#ffc66b','#ffd99a','#f1efe0','#ffb757'][(j*3+i)%4],eg=e.createLinearGradient(0,gy,0,gy+gh);eg.addColorStop(0,W);eg.addColorStop(1,'#7a4f22');e.fillStyle=eg;e.fillRect(gx,gy,gw,gh);if(k<.5)for(let s=0;s<gw;s+=4.4){e.fillStyle='rgba(40,20,0,.18)';e.fillRect(gx+s,gy,2.2,gh)}}
   r(x+w-F+.6,wy+q0*.5,1.6,7,'#9a9a98',130,MT)}
  // boşluğun üst ve sol gölgesi
  let s=c.createLinearGradient(0,wy,0,wy+11);s.addColorStop(0,'rgba(0,0,0,.55)');s.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=s;c.fillRect(wx,wy,ww,11);s=c.createLinearGradient(wx,0,wx+6,0);s.addColorStop(0,'rgba(0,0,0,.35)');s.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=s;c.fillRect(wx,wy,6,wh);
  if(!bk){r(wx-8,wy+wh,ww+16,5,'#dcd8cd',235,NW);s=c.createLinearGradient(0,wy+wh+5,0,wy+wh+12);s.addColorStop(0,'rgba(0,0,0,.34)');s.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=s;c.fillRect(wx-8,wy+wh+5,ww+16,7);
   for(const z of[wx-7,wx+ww+4])for(let n=0;n<4;n++){const l=14+R()*26,a=.05+R()*.1;s=c.createLinearGradient(0,wy+wh+5,0,wy+wh+5+l);s.addColorStop(0,`rgba(64,54,42,${a})`);s.addColorStop(1,'rgba(64,54,42,0)');c.fillStyle=s;c.fillRect(z+n*1.2,wy+wh+5,1.4,l)}
   if((j*7+i)%5===0){const ax=X+36,ay=wy+wh+9;c.fillStyle='rgba(0,0,0,.35)';c.fillRect(ax+3,ay+4,34,20);r(ax,ay,34,20,'#e4e3dc',250,NW);c.fillStyle='#2f3234';c.beginPath();c.arc(ax+12,ay+10,8,0,7);c.fill();c.strokeStyle='#a9aaa6';c.lineWidth=.8;for(let n=1;n<5;n++){c.beginPath();c.arc(ax+12,ay+10,n*1.8,0,7);c.stroke()}}}
  if(i%8===3){r(X+121,Y,4,128,'#d8d5cc',225,NW);c.fillStyle='rgba(0,0,0,.22)';c.fillRect(X+125,Y,2,128)}}
 const tx=(C,s)=>{const t=HFF.sal(new THREE.CanvasTexture(C));t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=TEL?4:8;t.colorSpace=s?THREE.SRGBColorSpace:THREE.NoColorSpace;return t};
 // yükseklik -> normal
 const D=h.getImageData(0,0,FZ,FZ),d=D.data,H_=new Uint8Array(FZ*FZ);for(let i=0;i<H_.length;i++)H_[i]=d[i*4];const M=FZ-1,sc=TEL?.030:.022;for(let y=0;y<FZ;y++)for(let x=0;x<FZ;x++){const p=y*FZ+x,a=(H_[y*FZ+((x-1)&M)]-H_[y*FZ+((x+1)&M)])*sc,b=(H_[((y+1)&M)*FZ+x]-H_[((y-1)&M)*FZ+x])*sc,l=1/Math.sqrt(a*a+b*b+1);d[p*4]=127.5+127.5*a*l;d[p*4+1]=127.5+127.5*b*l;d[p*4+2]=127.5+127.5*l}h.putImageData(D,0,0);
 return{map:tx(cC,1),emissiveMap:tx(cN,1),orm:tx(cO),normalMap:tx(cH)}}
const ormTex=(n,f)=>{const t=new THREE.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.fillStyle='rgb(255,236,0)';g.fillRect(0,0,n,n);f(g);return c})());t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};

/* ---- gerçek ağaç taramalarından 8 yönlü görüntü ağaçlar ---- */
const AGW=[8.6,11.5,8.2,11.6]; // çerçeve boyu (m): meşe tipi, yayvan, ince gövdeli, ladin
const treeVS=`attribute vec4 iA;varying vec2 vTa,vTb;varying float vMx;varying vec3 vTi;uniform vec3 sunW;uniform float tt;`;
const treeBody=`vec3 iP=instanceMatrix[3].xyz;vec3 cm=cameraPosition-iP;
 #ifdef DEPTHP
 cm=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
 #endif
 vec2 cd=normalize(cm.xz+vec2(1e-4));vec3 rt=vec3(cd.y,0.,-cd.x);vec3 bk=vec3(cd.x,0.,cd.y);float el=clamp(normalize(cm).y,0.,1.);vec3 up=normalize(vec3(0.,1.,0.)-bk*el*.75);
 float vw=(atan(cd.x,cd.y)-iA.y*6.2832)/6.2832*8.+16.;float v0=floor(vw);vMx=smoothstep(.32,.68,vw-v0);float ro=3.-iA.x;
 vec2 t0=vec2(position.x+.5,position.y);vTa=vec2((mod(v0,8.)+t0.x)/8.,(ro+t0.y)/4.);vTb=vec2((mod(v0+1.,8.)+t0.x)/8.,(ro+t0.y)/4.);
 float sw=sin(tt*1.3+iP.x*.13+iP.z*.17+position.y*2.)*.012*position.y;vTi=vec3(iA.z,iA.w,1.);`;
const treeMat=new THREE.MeshStandardMaterial({roughness:.95,map:TX.agac,alphaTest:.5,alphaToCoverage:true});
treeMat.onBeforeCompile=h=>{h.uniforms.sunW=G_.sun;h.uniforms.tt=G_.t;h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n'+treeVS).replace('#include <beginnormal_vertex>',treeBody+'vec3 objectNormal=vec3(0.,0.,1.);').replace('#include <begin_vertex>','vec3 transformed=rt*(position.x+sw)+up*position.y;')
  .replace('#include <normal_vertex>','{vec3 n_=normalize(bk*.55+rt*position.x*1.9+vec3(0.,1.,0.)*(position.y-.42)*1.7);vNormal=normalize((viewMatrix*vec4(n_,0.)).xyz);}')
  .replace('#include <worldpos_vertex>','vec4 worldPosition=vec4((instanceMatrix*vec4(transformed*vec3(.8,1.,.8),1.)).xyz+sunW*length(instanceMatrix[1].xyz)*.52,1.);');
 h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTa,vTb;varying float vMx;varying vec3 vTi;').replace('#include <map_fragment>',`vec4 ta=texture2D(map,vTa),tb=texture2D(map,vTb);float al=mix(ta.a,tb.a,vMx);diffuseColor.rgb=mix(ta.rgb*ta.a,tb.rgb*tb.a,vMx)/max(al,.01)*vec3(vTi.x*.42,vTi.y*.52,vTi.x*.48);
  float fw_=length(fwidth(vTa*vec2(3072.,1536.)));diffuseColor.a=al*(1.+min(fw_*.10,.9));`)
  .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS>0
  {float bt=pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction)*.5+.5,0.),4.);reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.62,.95,.42)*bt*gSh*.30;}
  #endif`)};
const treeDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide,map:TX.agac,alphaTest:.45});
treeDepth.onBeforeCompile=h=>{h.uniforms.tt=G_.t;h.uniforms.sunW=G_.sun;h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n#define DEPTHP\n'+treeVS).replace('#include <begin_vertex>',treeBody+'vec3 transformed=rt*(position.x+sw)+up*position.y;');
 h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTa,vTb;varying float vMx;varying vec3 vTi;').replace('#include <map_fragment>','diffuseColor.a=texture2D(map,vMx>.5?vTb:vTa).a;')};
const treeGeo=(()=>{const g=new THREE.InstancedBufferGeometry(),p=new THREE.PlaneGeometry(1,1,1,1).translate(0,.5,0);g.index=p.index;g.attributes.position=p.attributes.position;g.attributes.normal=p.attributes.normal;g.attributes.uv=p.attributes.uv;return g});
/* a: [x, y, z, çerçeve boyu, evre 0..1, tür 0..3] */
function agaclar(a){const g=treeGeo(),A=new Float32Array(a.length*4),o=new THREE.InstancedMesh(g,treeMat,a.length),M=new THREE.Matrix4;a.forEach((t,i)=>{o.setMatrixAt(i,M.makeScale(t[3],t[3],t[3]).setPosition(t[0],t[1],t[2]));const q=(t[4]*7.31)%1,w=(t[4]*13.7)%1;A.set([t[5],t[4],.86+q*.42,.9+w*.28],i*4)});g.setAttribute('iA',new THREE.InstancedBufferAttribute(A,4));o.customDepthMaterial=treeDepth;o.receiveShadow=true;AG3.kayit(o,a);return o}

/* ---- yürüyen insanlar: Microsoft Rocketbox avatarlarından (MIT) 8 yön x 8 adım görüntü ---- */
const yayaVS=`attribute vec3 iY;varying vec2 vTa,vTb;varying float vMx;`,yayaB=`vec3 iP=instanceMatrix[3].xyz;vec3 cm=cameraPosition-iP;
 #ifdef DEPTHP
 cm=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
 #endif
 vec2 cd=normalize(cm.xz+vec2(1e-4));vec3 rt=vec3(cd.y,0.,-cd.x);vec3 bk=vec3(cd.x,0.,cd.y);float vw=(atan(cd.x,cd.y)-iY.y)/6.2832*8.+32.,v0=floor(vw);vMx=smoothstep(.40,.60,vw-v0);
 vec2 o_=vec2(mod(iY.x,6.)*8.,floor(iY.x/6.)*8.+floor(mod(iY.z,8.)));vec2 t0=vec2(clamp(position.x+.5,.01,.99),clamp(position.y,.004,.996));
 vTa=vec2((o_.x+mod(v0,8.)+t0.x)/48.,1.-(o_.y+1.-t0.y)/16.);vTb=vec2((o_.x+mod(v0+1.,8.)+t0.x)/48.,1.-(o_.y+1.-t0.y)/16.);`;
const yayaMat=new THREE.MeshStandardMaterial({roughness:.88,map:TX.yaya,alphaTest:.5,alphaToCoverage:true});
yayaMat.onBeforeCompile=h=>{h.uniforms.sunW=G_.sun;h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 sunW;'+yayaVS).replace('#include <beginnormal_vertex>',yayaB+'vec3 objectNormal=vec3(0.,0.,1.);').replace('#include <begin_vertex>','vec3 transformed=rt*position.x*.95+vec3(0.,position.y*1.9-.03,0.);')
  .replace('#include <normal_vertex>','{vec3 n_=normalize(bk*.75+rt*position.x*3.2+vec3(0.,.15,0.));vNormal=normalize((viewMatrix*vec4(n_,0.)).xyz);}').replace('#include <worldpos_vertex>','vec4 worldPosition=vec4((instanceMatrix*vec4(transformed*vec3(.5,1.,.5),1.)).xyz+sunW*.55,1.);');
 h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTa,vTb;varying float vMx;').replace('#include <map_fragment>','vec4 ta=texture2D(map,vTa),tb=texture2D(map,vTb);diffuseColor=vMx>.5?tb:ta;diffuseColor.rgb*=.92;')};
const yayaDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide,map:TX.yaya,alphaTest:.45});
yayaDepth.onBeforeCompile=h=>{h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n#define DEPTHP\n'+yayaVS).replace('#include <begin_vertex>',yayaB+'vec3 transformed=rt*position.x*.95+vec3(0.,position.y*1.9-.03,0.);');h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTa,vTb;varying float vMx;').replace('#include <map_fragment>','diffuseColor.a=texture2D(map,vMx>.5?vTb:vTa).a;')};
function yayalar(n){const g=treeGeo(),o=new THREE.InstancedMesh(g,yayaMat,n);o.iY=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);o.iY.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iY',o.iY);o.customDepthMaterial=yayaDepth;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;return o}

/* ---- palmiye: kavisli, telek yapraklı dallar ---- */
const AGX=[],PALM=[];
function palmiyeler(scene){if(!PALM.length)return;const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');for(let i=0;i<150;i++){const x=6+i*3.35,l=58*Math.sin(Math.min(1,(x+20)/150)*1.5708)*Math.sqrt(Math.max(.02,1-x/520));for(const s of[-1,1]){const v=70+(i*37%50);g.strokeStyle=`rgb(${v*.62|0},${v+22},${v*.32|0})`;g.lineWidth=2.5;g.beginPath();g.moveTo(x,64);g.quadraticCurveTo(x+14,64+s*l*.55,x+26,64+s*l);g.stroke()}}g.strokeStyle='#8d9a55';g.lineWidth=4;g.beginPath();g.moveTo(0,64);g.lineTo(508,64);g.stroke();
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const P=[],N=[],U=[],I=[];for(const[px,py,pz,h]of PALM)for(let k=0;k<30;k++){const a=k*2.39996,e=1.15-k/30*1.75,L=2.9+((k*7)%5)*.14,dx=Math.cos(a),dz=Math.sin(a);let r=.1,y=h,q=e;for(let i=0;i<=6;i++){const w=.52,b=P.length/3;for(const s of[-1,0,1]){P.push(px+dx*r-dz*s*w,py+y-Math.abs(s)*.16,pz+dz*r+dx*s*w);N.push(dx*.35-dz*s*.4,.85,dz*.35+dx*s*.4);U.push(i/6,.5+s*.5)}if(i<6)for(const z of[0,1])I.push(b+z,b+z+3,b+z+1,b+z+1,b+z+3,b+z+4);r+=Math.cos(q)*L/6;y+=Math.sin(q)*L/6;q-=.30}}
 const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(I);const o=new THREE.Mesh(G,new THREE.MeshStandardMaterial({map:t,alphaTest:.4,side:THREE.DoubleSide,roughness:.6,alphaToCoverage:true}));o.castShadow=o.receiveShadow=true;scene.add(o)}
/* yer işaretlerinin kendi ağaçları: [x, y, z, boy, evre, tür] */
function ekAgac(scene){const m=new Map();for(const t of AGX){if((typeof GNP!=='undefined'&&GNP.bisYolda&&GNP.bisYolda(t[0],t[2],3.6))||(typeof SHL!=='undefined'&&SHL.yolda&&SHL.yolda(t[0],t[2])))continue;const C=chunk(t[0],t[2]);(m.get(C)||m.set(C,[]).get(C)).push(t)}for(const[C,a]of m){const o=agaclar(a);o.castShadow=true;C.g.add(o);C.near.push(o);if(!C.g.parent)scene.add(C.g)}palmiyeler(scene)}

/* ---- çim tutamları ---- */
const otGeo=(()=>{const P=[],N=[],U=[],I=[];for(let k=0;k<3;k++){const a=k*1.0472+.3,c=Math.cos(a)*.5,s=Math.sin(a)*.5,q=P.length/3,u=(k%4)/4;P.push(-c,0,-s,c,0,s,c,1,s,-c,1,-s);for(let i=0;i<4;i++)N.push(0,1,0);U.push(u+.004,0,u+.246,0,u+.246,1,u+.004,1);I.push(q,q+1,q+2,q,q+2,q+3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g})();
const otMat=new THREE.MeshStandardMaterial({map:TX.ot,alphaTest:.42,side:THREE.DoubleSide,roughness:.9,alphaToCoverage:true});
otMat.onBeforeCompile=h=>{h.uniforms.tt=G_.t;h.uniforms.ply=G_.ply;h.uniforms.yag=G_.yag;h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nuniform float tt,yag;\nuniform vec4 ply;').replace('#include <begin_vertex>','vec3 transformed=position;float wind=1.+yag*.85;vec3 wp0=instanceMatrix[3].xyz;float ph=tt*(1.9+yag*.9)+wp0.x*.7+wp0.z;transformed.x+=sin(ph)*.075*wind*position.y;transformed.z+=cos(ph*.73+wp0.x*.4)*.045*wind*position.y;if(ply.w>.05&&abs(wp0.y-ply.y)<2.1){vec2 pd=wp0.xz-ply.xz;float dl=length(pd);if(dl<ply.w){float ps=smoothstep(ply.w,.12,dl);vec2 dr=dl>.01?pd/dl:vec2(1.,0.);vec2 bx=normalize(instanceMatrix[0].xz+vec2(1e-5,0.));vec2 bz=normalize(instanceMatrix[2].xz+vec2(0.,1e-5));vec2 ldr=vec2(dot(dr,bx),dot(dr,bz));transformed.xz+=ldr*ps*.62*position.y;transformed.y*=1.-ps*.48;}}');
 h.fragmentShader=h.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=mix(.38,1.15,vMapUv.y)*vec3(.64,.78,.70);')};

/* ---- gökyüzü ---- */
const SKG=`uniform sampler2D sk,sk2;uniform vec3 sd;uniform float sU,sU2,sE,skK,skK2,skM;uniform vec3 skT;
vec3 gokS(sampler2D tx,float u0,float k0,vec3 v,float lo){float az=atan(v.x,-v.z)-atan(sd.x,-sd.z),el=asin(clamp(v.y,-1.,1.));vec2 q=vec2(u0+az/6.28318,1.-clamp((1.5708-el)/3.14159*1024./560.,.002,.985));vec3 e=pow(textureLod(tx,q,lo).rgb,vec3(2.2));return e/(1.-min(e,vec3(.93)))*k0*skT;}
vec3 gokL(vec3 v,float lo){vec3 a=gokS(sk,sU,skK,v,lo);if(skM>.001)a=mix(a,gokS(sk2,sU2,skK2,v,lo),skM);return a;}
vec3 gok(vec3 v){return gokL(v,0.);}
`;

/* ---- son işlem: HDR hedef, ortam örtülmesi, ışık taşması, film eğrisi ---- */
class Son{constructor(R){this.R=R;this.ok=R.capabilities.isWebGL2&&!!(R.extensions.get('EXT_color_buffer_float')||R.extensions.get('EXT_color_buffer_half_float'));this.ao=this.ya=true;this.ms=0;
  this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.sc=new THREE.Scene();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));this.q=new THREE.Mesh(g);this.q.frustumCulled=false;this.sc.add(this.q);
  const V='varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',m=(f,u)=>new THREE.ShaderMaterial({vertexShader:V,fragmentShader:'varying vec2 v;'+f,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false}),u=(v=null)=>({value:v});
  const Z=`uniform sampler2D tD;uniform vec4 pj;float vz(vec2 p){float d=texture2D(tD,p).x;return pj.x*pj.y/((pj.y-pj.x)*d-pj.y);}vec3 vp(vec2 p){float z=vz(p);return vec3((p*2.-1.)*pj.zw*-z,z);}`;
  this.mA=m(Z+`uniform vec2 px;uniform float fr;void main(){vec2 v_=v-px*.5;vec3 P=vp(v_);if(P.z<-1500.){gl_FragColor=vec4(1.);return;}vec3 a=vp(v_+vec2(px.x,0.))-P,b=P-vp(v_-vec2(px.x,0.)),c=vp(v_+vec2(0.,px.y))-P,d=P-vp(v_-vec2(0.,px.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
   float ns=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float oc=0.,wt=0.;for(int i=0;i<${TEL?9:14};i++){float t=(float(i)+ns)/${TEL?9:14}.,R=mix(.12,4.2,t*t)*(1.+max(0.,-P.z-60.)*.0065),g=float(i)*2.39996+ns*6.2832;vec2 o=vec2(cos(g),sin(g))*R/(pj.zw*-P.z)*.5;float ol=length(o);if(ol>.22)o*=.22/ol;vec2 w_=(floor((v_+o)/px)+.5)*px;if(w_.x<0.||w_.x>1.||w_.y<0.||w_.y>1.)continue;vec3 Q=vp(w_)-P;float l=length(Q);float h=max(0.,dot(Q/max(l,1e-3),N)-.09-.0010*-P.z/max(R,.3));float f=1./(1.+l*l/(R*R)*1.4)*step(l,R*3.);oc+=h*f;wt+=1.;}
   float A=1.-clamp(oc/max(wt,1.)*2.7,0.,.92);gl_FragColor=vec4(mix(A,1.,smoothstep(700.,1500.,-P.z)));}`,{tD:u(),pj:u(new THREE.Vector4),px:u(new THREE.Vector2),fr:u(0)});
  /* Faz 2: ayrıştırılabilir SSAO bulanıklaştırması (4x4=16 yerine 5+5=10 örnek) */
  this.mB=m(Z+`uniform sampler2D tA;uniform vec2 px;void main(){float z=vz(v),s=0.,w=0.;for(int i=-2;i<=2;i++){vec2 p=v+float(i)*px;float k=exp(-float(i*i)*.28-abs(vz(p)-z)*3./(1.+.04*-z))+1e-4;s+=texture2D(tA,p).r*k;w+=k;}gl_FragColor=vec4(s/w);}`,{tD:u(),tA:u(),pj:u(new THREE.Vector4),px:u(new THREE.Vector2)});
  this.mD=m(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 s=vec3(0.);float w=0.;for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec3 c=min(texture2D(t,v+(vec2(float(i),float(j))*2.-1.)*px).rgb,vec3(24.));float l=dot(c,vec3(.3,.6,.1));if(th>0.)c*=smoothstep(th*.6,th*2.2,l);float k=th>0.?1./(1.+l):1.;s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`,{t:u(),px:u(new THREE.Vector2),th:u(0)});
  /* ekran uzayı yansıma: yol, taş ve deniz yüzeyindeki piksellerden ışın yürütülür */
  this.mR=m(Z+`uniform sampler2D tC;uniform vec3 up;uniform vec2 px;uniform float fr;void main(){gl_FragColor=vec4(0.);float a=clamp(1.-texture2D(tC,v).a,0.,1.);if(a<.02)return;vec2 v_=v-px*.5;vec3 P=vp(v_);if(P.z<-520.)return;
   vec3 A=vp(v_+vec2(px.x,0.))-P,B=P-vp(v_-vec2(px.x,0.)),C=vp(v_+vec2(0.,px.y))-P,E=P-vp(v_-vec2(0.,px.y));vec3 N=normalize(cross(abs(A.z)<abs(B.z)?A:B,abs(C.z)<abs(E.z)?C:E));if(dot(N,up)<.80)N=up;N=normalize(mix(N,up,.35));
   float n1=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),n2=fract(n1*7.31+dot(gl_FragCoord.xy,vec2(.7548,.5698)));float sh=1.-a;vec3 V=normalize(P);N=normalize(N+cross(up,V)*(n1-.5)*.014*sh-normalize(V-up*dot(V,up))*(n2-.5)*.06*sh);
   float nv=max(dot(-V,N),0.);vec3 r=reflect(V,N);if(dot(r,up)<.004)r=normalize(r+up*(.008-dot(r,up)));float t=.25+.012*-P.z,pt=0.,hit=0.;t*=1.+n2*.3;vec2 q=v;
   for(int i=0;i<${TEL?16:30};i++){vec3 p=P+r*t;if(p.z>-.2)break;q=p.xy/(pj.zw*-p.z)*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)break;float d=vz(q)-p.z;if(d>0.&&d<(t-pt)*1.6+.5){hit=1.;break;}pt=t;t*=${TEL?'1.55':'1.27'};}
   if(hit<.5)return;float a0=pt,b0=t;for(int i=0;i<5;i++){float c=(a0+b0)*.5;vec3 p=P+r*c;q=p.xy/(pj.zw*-p.z)*.5+.5;if(vz(q)>p.z)b0=c;else a0=c;}
   vec2 e=smoothstep(vec2(0.),vec2(.10,.06),q)*smoothstep(vec2(0.),vec2(.10,.06),1.-q);float F=.045+.955*pow(1.-nv,4.2),w=clamp(a*1.5,0.,1.)*F*e.x*e.y*smoothstep(520.,300.,-P.z);gl_FragColor=vec4(min(texture2D(tC,q).rgb,vec3(5.))*w,w);}`,{tD:u(),tC:u(),pj:u(new THREE.Vector4),up:u(new THREE.Vector3),px:u(new THREE.Vector2),fr:u(0)});
  /* Faz 2: ayrıştırılabilir SSR/sis bulanıklaştırması (9x3=27 yerine yatay 3 + dikey 9 = 12 örnek) */
  this.mSH=m(Z+`uniform sampler2D tA;uniform vec2 px;void main(){float z=vz(v),W=0.;vec4 s=vec4(0.);for(int i=-1;i<=1;i++){vec2 p=v+vec2(float(i)*px.x,0.);float k=exp(-float(i*i)*.5-abs(vz(p)-z)*2./(1.+.06*-z))+1e-5;s+=texture2D(tA,p)*k;W+=k;}gl_FragColor=s/W;}`,{tD:u(),tA:u(),pj:u(new THREE.Vector4),px:u(new THREE.Vector2)});
  this.mSV=m(Z+`uniform sampler2D tA;uniform vec2 px;void main(){float z=vz(v),W=0.;vec4 s=vec4(0.);for(int j=-4;j<=4;j++){vec2 p=v+vec2(0.,float(j)*1.5*px.y);float k=exp(-float(j*j)*.09-abs(vz(p)-z)*2./(1.+.06*-z))+1e-5;s+=texture2D(tA,p)*k;W+=k;}gl_FragColor=s/W;}`,{tD:u(),tA:u(),pj:u(new THREE.Vector4),px:u(new THREE.Vector2)});
  this.mU=m(`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 s=texture2D(t,v).rgb*4.;s+=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*2.;s+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v-px*vec2(1.,-1.)).rgb;gl_FragColor=vec4(texture2D(b,v).rgb+s/16.,1.);}`,{t:u(),b:u(),px:u(new THREE.Vector2)});
  this.mC=m(`uniform sampler2D tC,tA,tB,tR,tE,tF,tL,tN,tD;uniform vec2 nf;uniform float si,fl,ya,vg,gr,ds,ek,bl,ao,tm,fg;uniform vec3 ct;uniform vec2 px;
   vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
   void main(){vec3 c=texture2D(tC,v).rgb;c=max(c,vec3(0.));{vec3 o4=(max(texture2D(tC,v+vec2(px.x,0.)).rgb,0.)+max(texture2D(tC,v-vec2(px.x,0.)).rgb,0.)+max(texture2D(tC,v+vec2(0.,px.y)).rgb,0.)+max(texture2D(tC,v-vec2(0.,px.y)).rgb,0.))*.25,s_=c-o4;c+=clamp(s_*${TEL?'.24':'.55'},-.30*c,.30*c);}if(ya>0.){vec4 y_=texture2D(tR,v);c=c*(1.-y_.a*.8)+y_.rgb;}float A=ao>0.?texture2D(tA,v).r:1.;float l=dot(c,vec3(.3,.6,.1))*ek;A=mix(A,1.,smoothstep(.35,1.6,l)*.55);c*=mix(vec3(A),vec3(1.),A*.12+vec3(.03,.015,0.));
   if(si>0.){float z_=nf.x*nf.y/(nf.y-(nf.y-nf.x)*texture2D(tD,v).x);c=mix(c,max(texture2D(tN,v).rgb,0.),smoothstep(220.,1500.,z_)*.55*(1.-step(nf.y*.98,z_)));vec4 f_=texture2D(tF,v);c=c*f_.a+f_.rgb;if(fl>0.)c+=texture2D(tL,v).rgb*fl;}
   c+=texture2D(tB,v).rgb*bl;c*=ek*ct*mix(clamp(pow(.30/max(texture2D(tE,vec2(.5)).r,.02),.40),.62,1.28),1.,ds);vec2 d=v-.5;c*=1.-dot(d,d)*vg;c=aces(c*1.55);float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,mix(si>0.?.94:1.04,mix(.80,1.04,smoothstep(0.,.35,g)),ds));c=mix(c,c*c*(3.-2.*c),si>0.?.17:.26);if(si>0.){float g2=dot(c,vec3(.21,.72,.07));c*=mix(vec3(.96,1.,1.055),vec3(1.03,1.,.955),smoothstep(.04,.55,g2));c=c*.975+vec3(.0045,.0055,.0075)*(1.-g2);}
   c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.41666))-.055,step(.0031308,c));if(fg>0.){float gz=dot(c,vec3(.2126,.7152,.0722)),zz=fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.9898,78.233)))*43758.5453);c+=(zz-.5)*mix(.012,.004,gz)*gr;}gl_FragColor=vec4(c,fg>0.?1.:dot(c,vec3(.299,.587,.114)));}`,{tC:u(),tA:u(),tB:u(),tR:u(),tE:u(),tF:u(),tL:u(),tN:u(),tD:u(),nf:u(new THREE.Vector2(.3,14000)),si:u(0),fl:u(0),ya:u(0),vg:u(.42),gr:u(1),ds:u(0),ek:u(1),bl:u(.05),ao:u(1),tm:u(0),fg:u(0),ct:u(new THREE.Vector3(1,1,1)),px:u(new THREE.Vector2)});
  /* hareket bulanıklığı: her pikselin dünya noktası önceki karenin kamerasına yansıtılır; oyuncunun aracı ya da gövdesi (kutu) kendi hareketiyle hesaplanır, bu yüzden net kalır */
  const KTU=`uniform vec4 kA[14],kB[14],kC[14];uniform int kN;
   /* hareket eden araç ve insan: içindeki nokta önceki karedeki yerine taşınır */vec3 onc_(vec3 P){for(int i=0;i<14;i++){if(i>=kN)break;vec3 d=P-kA[i].xyz;float c=kA[i].w,s=kB[i].w,y=kC[i].w;vec3 q=vec3(d.x*c+d.z*s,d.y,d.z*c-d.x*s);if(abs(q.x)<kB[i].x&&abs(q.y)<kB[i].y&&abs(q.z)<kB[i].z){vec2 r=vec2(c-s*y,s+c*y);return kC[i].xyz+vec3(q.x*r.x-q.z*r.y,q.y,q.x*r.y+q.z*r.x);}}return P;}`,kU=this.kU={kA:u(Array.from({length:14},()=>new THREE.Vector4)),kB:u(Array.from({length:14},()=>new THREE.Vector4)),kC:u(Array.from({length:14},()=>new THREE.Vector4)),kN:u(0)};
  /* Faz 2: iç döngüde 2 matris yerine ön-çarpılmış ivK + derinlik ön elemesi; 11->8 / 6->5 örnek */
  this.mM=m(`uniform sampler2D tC,tD;uniform mat4 iv,op,om,ik,ivK;uniform vec3 yb;uniform vec2 px;uniform float gc;${KTU}
   bool icQ(vec2 p,float d0){float d=texture2D(tD,p).x;if(d>=d0)return false;vec4 w=ivK*vec4(vec3(p,d)*2.-1.,1.);return all(lessThan(abs(w.xyz/w.w),yb));}
   void main(){vec4 c=texture2D(tC,v);float d0=texture2D(tD,v).x;vec4 w0=iv*vec4(vec3(v,d0)*2.-1.,1.);vec3 P=w0.xyz/w0.w;bool pIc=all(lessThan(abs((ik*vec4(P,1.)).xyz),yb));vec4 o=op*(pIc?om*vec4(P,1.):vec4(onc_(P),1.));if(o.w<=0.){gl_FragColor=c;return;}vec2 h=(v-(o.xy/o.w*.5+.5))*gc;float l=length(h/px);if(l<1.2){gl_FragColor=c;return;}h*=min(1.,${TEL?'.030':'.036'}/length(h));
    float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;vec4 s=c;float W=1.;const int N=${TEL?5:8};for(int i=0;i<N;i++){vec2 q=v+h*((float(i)+.5+n*.9)/float(N)-.5);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)continue;if(!pIc&&icQ(q,d0))continue;s+=min(texture2D(tC,q),vec4(40.));W+=1.;}gl_FragColor=s/W;}`,
   {tC:u(),tD:u(),iv:u(new THREE.Matrix4),op:u(new THREE.Matrix4),om:u(new THREE.Matrix4),ik:u(new THREE.Matrix4),ivK:u(new THREE.Matrix4),yb:u(new THREE.Vector3),px:u(new THREE.Vector2),gc:u(0),...kU});
  /* ---- kenar yumuşatma ----
     mT zamansal: görüntü her karede piksel altı kaydırılır, önceki kareler derinlikle yeni yerine taşınıp biriktirilir; eski renk 3x3 komşuluğun dağılımına kırpılır (iz bırakmaz).
     mF kenar: son renkte kalan basamaklar kenar boyunca aranıp kapsama oranına göre karıştırılır; film taneciği bundan sonra eklenir.
     mH: hafif kademede ışık eğrisi (kenar geçişi ondan sonra gelir). */
  this.kyT=m(`uniform sampler2D tC,tD,tH;uniform mat4 iv,vp_,op,om,ik;uniform vec3 yb;uniform vec2 px;uniform float tz,yn;${KTU}
   vec3 k_(vec3 c){c=min(max(c,vec3(0.)),vec3(60.));return c/(1.+max(c.r,max(c.g,c.b)));}vec3 a_(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.012);}
   vec3 y_(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 r_(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
   vec3 h_(vec2 p){/* Catmull-Rom, 5 örnek: tarih bulanmaz */vec2 S=1./px,s=p*S,q=floor(s-.5)+.5,f=s-q,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=(q+w2/w)*px,a=(q-1.)*px,b=(q+2.)*px;vec4 r=vec4(texture2D(tH,vec2(o.x,a.y)).rgb,1.)*(w.x*w0.y)+vec4(texture2D(tH,vec2(a.x,o.y)).rgb,1.)*(w0.x*w.y)+vec4(texture2D(tH,o).rgb,1.)*(w.x*w.y)+vec4(texture2D(tH,vec2(b.x,o.y)).rgb,1.)*(w3.x*w.y)+vec4(texture2D(tH,vec2(o.x,b.y)).rgb,1.)*(w.x*w3.y);return max(r.rgb/r.a,vec3(0.));}
   void main(){vec3 c0=k_(texture2D(tC,v).rgb);if(tz>.5){gl_FragColor=vec4(a_(c0),1.);return;}
    /* en yakın komşunun hareketi: siluet kenarı da birikir */float d=texture2D(tD,v).x;vec2 e=vec2(0.);for(int i=0;i<4;i++){vec2 o=(vec2(float(i-(i/2)*2),float(i/2))*2.-1.)*px;float q=texture2D(tD,v+o).x;if(q<d){d=q;e=o;}}
    vec4 w=iv*vec4(vec3(v+e,d)*2.-1.,1.);vec3 P=w.xyz/w.w,q=(ik*vec4(P,1.)).xyz;bool ic=all(lessThan(abs(q),yb));vec4 n_=vp_*vec4(P,1.),o_=op*(ic?om*vec4(P,1.):vec4(d>=1.?P:onc_(P),1.));vec2 h=v-(n_.xy/n_.w-o_.xy/o_.w)*.5;
    vec3 m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec3 s=y_(k_(texture2D(tC,v+vec2(float(i),float(j))*px).rgb));m1+=s;m2+=s*s;lo=min(lo,s);hi=max(hi,s);}m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,vec3(0.)));
    if(o_.w<=0.||h.x<0.||h.y<0.||h.x>1.||h.y>1.){gl_FragColor=vec4(a_(c0),1.);return;}
    float hz=length((h-v)/px);vec3 H=y_(k_(h_(h))),G=sd*mix(1.35,.95,min(1.,hz*.12));/* kutuya merkeze doğru kırp */vec3 a=max(m1-G,lo),b=min(m1+G,hi),ce=(a+b)*.5,ex=(b-a)*.5+1e-4,u=(H-ce)/ex;float t=max(abs(u.x),max(abs(u.y),abs(u.z)));if(t>1.)H=ce+(H-ce)/t;
    // Hızlı harekette geçmiş kare renk kutusunun dışındaysa iz süresini kısalt.
    float reject=smoothstep(1.2,3.5,t)*smoothstep(1.0,8.0,hz);
    float k=mix(.075,.16,min(1.,hz*.05))+.18*reject;/* özçekimde yüz kemiklerle oynar: eski kare yüzü yağlı boya gibi dağıtmasın */if(ic)k=max(k,yn);gl_FragColor=vec4(a_(r_(mix(H,y_(c0),k))),1.);}`,{tC:u(),tD:u(),tH:u(),iv:u(new THREE.Matrix4),vp_:u(new THREE.Matrix4),op:u(new THREE.Matrix4),om:u(new THREE.Matrix4),ik:u(new THREE.Matrix4),yb:u(new THREE.Vector3),px:u(new THREE.Vector2),tz:u(1),yn:u(0),...kU});
  this.kyF=m(`uniform sampler2D t;uniform vec2 px;uniform float tm,gr,al;float L(vec2 p){return texture2D(t,p).a;}
   void main(){vec4 M=texture2D(t,v);vec3 c=M.rgb;float m=M.a,n=L(v+vec2(0.,px.y)),s=L(v-vec2(0.,px.y)),e=L(v+vec2(px.x,0.)),w=L(v-vec2(px.x,0.)),hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),R_=hi-lo;
    if(R_>max(.035,hi*.105)){float ne=L(v+px),nw=L(v+vec2(-px.x,px.y)),se=L(v+vec2(px.x,-px.y)),sw=L(v-px),eh=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s),ev=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e);bool y=eh>=ev;
     float a=y?s:w,b=y?n:e,ga=abs(a-m),gb=abs(b-m);bool na=ga>=gb;float g=.25*max(ga,gb),st=y?px.y:px.x,ort;if(na){st=-st;ort=.5*(a+m);}else ort=.5*(b+m);vec2 p=v;if(y)p.y+=st*.5;else p.x+=st*.5;vec2 o=y?vec2(px.x,0.):vec2(0.,px.y);
     vec2 p1=p-o,p2=p+o;float l1=L(p1)-ort,l2=L(p2)-ort,ad=1.;bool b1=abs(l1)>=g,b2=abs(l2)>=g;for(int i=0;i<${TEL?6:9};i++){if(b1&&b2)break;ad=i<3?1.:i<6?2.:4.;if(!b1){p1-=o*ad;l1=L(p1)-ort;b1=abs(l1)>=g;}if(!b2){p2+=o*ad;l2=L(p2)-ort;b2=abs(l2)>=g;}}
     float d1=y?v.x-p1.x:v.y-p1.y,d2=y?p2.x-v.x:p2.y-v.y,dk=min(d1,d2),po=-dk/(d1+d2)+.5;bool kc=m<ort,dg=((d1<d2?l1:l2)<0.)!=kc;float f=dg?po:0.;
     float ah=(2.*(n+s+e+w)+ne+nw+se+sw)/12.,q=clamp(abs(ah-m)/R_,0.,1.);q=(-2.*q+3.)*q*q;f=max(f,q*q*al);vec2 r=v;if(y)r.y+=f*st;else r.x+=f*st;c=texture2D(t,r).rgb;}
    float g=dot(c,vec3(.2126,.7152,.0722)),z=fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.9898,78.233)))*43758.5453);c+=(z-.5)*mix(.012,.004,g)*gr;gl_FragColor=vec4(c,1.);}`,{t:u(),px:u(new THREE.Vector2),tm:u(0),gr:u(1),al:u(.6)});
  this.kyH=m(`uniform sampler2D tC;uniform float ek;vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
   void main(){vec3 c=aces(max(texture2D(tC,v).rgb,vec3(0.))*ek*1.5833);c=mix(c*12.92,1.055*pow(c,vec3(.41666))-.055,step(.0031308,c));gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`,{tC:u(),ek:u(1)});
  this.ta=1;this.kn=0;this.tz=1;
  /* göz uyumu: ortalama parlaklık tek piksele iner, zamanla değişir */
  this.mE=m(`uniform sampler2D t,o;uniform float k,ek;void main(){float s=0.;for(int j=0;j<8;j++)for(int i=0;i<8;i++){vec2 p=(vec2(float(i),float(j))+.5)/8.;float w=1.-.5*length(p-.5);s+=log(clamp(dot(texture2D(t,p).rgb,vec3(.3,.6,.1))*ek,.01,8.))*w;}s=exp(s/49.3);float e=texture2D(o,vec2(.5)).r;gl_FragColor=vec4(e<=0.?s:mix(e,s,k));}`,{t:u(),o:u(),k:u(1),ek:u(1)});
  this.sisKur&&this.sisKur(m,Z,u);this.bk=1;this.pv=new THREE.Matrix4;this.pm=new THREE.Matrix4;this.km=new THREE.Matrix4;this.pp=new THREE.Vector3(1e9);this.pd=new THREE.Vector3;
  this.f0=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);this.f0.needsUpdate=true;
  this.izL=[];this.kr_=0;this.w=0}
 /* hareketli nesne izi: çizildiği yer kare kare saklanır; zamansal yumuşatma ve hareket bulanıklığı onu kendi hareketiyle hesaplar */
 iz(o,x,y,z,h,ins){const q=o.iz_||(o.iz_={k:-9,x:0,y:0,z:0,h:0,X:0,Y:0,Z:0,H:0});if(q.k===this.kr_)return;const v=q.k===this.kr_-1;q.X=v?q.x:x;q.Y=v?q.y:y;q.Z=v?q.z:z;q.H=v?q.h:h;q.x=x;q.y=y;q.z=z;q.h=h;q.k=this.kr_;q.o=o;q.n=ins;const d=Math.hypot(x-q.X,z-q.Z);if(v&&d<3&&(d>.003||Math.abs(h-q.H)>.002))if(this.izL.length<400)this.izL.push(q)}
 izler(cam){const L=this.izL,U=this.kU,p=cam.position,px=p.x,pz=p.z;for(let i=0;i<VHC.yk.length;i++){const v=VHC.yk[i];if(v!==VHC.ak&&v.p)this.iz(v,v.x,v.p.y,v.z,v.h)}for(let i=0;i<NPC.yk.length;i++){const n=NPC.yk[i];if(n.gor){const dx=n.x-px,dz=n.z-pz;if(dx*dx+dz*dz<196)this.iz(n,n.x,n.y,n.z,n.h,1)}}for(let i=0;i<L.length;i++){const q=L[i];q.d=Math.hypot(q.x-px,q.z-pz)+(q.n?12:0)}if(L.length>14)L.sort((a,b)=>a.d-b.d);const n=U.kN.value=Math.min(14,L.length);for(let i=0;i<n;i++){const q=L[i],o=q.o,a=!q.n,H=a?o.L>5.2?3.2:2.1:1.95,b=o.T&&a?o.W||.93:.95,dh=Math.atan2(Math.sin(q.H-q.h),Math.cos(q.H-q.h));U.kA.value[i].set(q.x,q.y+.07+H/2,q.z,Math.cos(q.h));U.kB.value[i].set(a?b+.12:.48,H/2,a?o.L/2+.08:.55,Math.sin(q.h));U.kC.value[i].set(q.X,q.Y+.07+H/2,q.Z,dh)}L.length=0;this.kr_++}
 /* hareket bulanıklığı geçişi: kaynağı döndürür */
 hareket(cam){this.izler(cam);const u=this.mM.uniforms,vp=(this.vp??=new THREE.Matrix4).multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),pos=cam.position,dt=this.dt||.0167;let s=this.main;const D=s.depthTexture,ivJ=(this.ivJ??=new THREE.Matrix4).copy(this.vpJ||vp).invert();const d=cam.getWorldDirection(this.yd??=new THREE.Vector3);
  // kutu: bindiği araç ya da kendisi
  const a=VHC.ak,K=this.km.makeRotationY(-(a?a.h:S.h));K.setPosition(a?a.x:S.x,(a?a.p.y:S.y)+1.1,a?a.z:S.z);u.yb.value.set(a?(a.B||1.9)*.5+.35:.75,a?2.4:1.35,a?(a.L||4.4)*.5+.4:1.15);
  // kamera sıçradıysa (sahne değişimi) bulanıklık yok
  const ic_=a&&VKM.i===2&&!a.tekne&&OYN.d==='ARACTA',OM=this.OM??=new THREE.Matrix4;this.iK=(this.iK??=new THREE.Matrix4).copy(K).invert();if(ic_)/* araç içinden bakarken kokpit gözle birlikte gider */OM.copy(this.pv).invert().multiply(vp);else OM.multiplyMatrices(this.pm,this.iK);
  const dp2=pos.distanceToSquared(this.pp),dd=d.dot(this.pd),sur=dp2<(S.mode==='ride'?10.24:1600)&&dd>.9&&!FOT.a_;
  if(this.ta&&this.h1){const t=this.kyT.uniforms;t.tC.value=s.texture;t.tD.value=D;t.tH.value=this.h1.texture;t.iv.value.copy(ivJ);t.vp_.value.copy(vp);t.op.value.copy(this.pv);t.om.value.copy(OM);t.ik.value.copy(this.iK);t.yb.value.copy(u.yb.value);t.px.value.set(1/this.w,1/this.h);t.tz.value=this.tz||!sur?1:0;this.tz=0;t.yn.value=FOT.a?.6:0;this.pas(this.kyT,this.h2);[this.h1,this.h2]=[this.h2,this.h1];s=this.h1}
  /* Faz 4: kamera ve yakındaki araçlar durgunken tam çözünürlüklü hareket bulanıklığı geçişi atlanır */
  const durgun=dp2<.0004&&dd>.99995&&this.kU.kN.value===0;
  const ok=this.bk&&!durgun&&!FOT.a&&S.mode==='ride'&&dp2<10.24&&dd>.9&&dt>.001;
  if(ok){u.tC.value=s.texture;u.tD.value=D;u.iv.value.copy(ivJ);u.op.value.copy(this.pv);u.ik.value.copy(this.iK);u.ivK.value.multiplyMatrices(this.iK,ivJ);u.om.value.copy(OM);u.px.value.set(1/this.w,1/this.h);u.gc.value=Math.min(1.6,.0105/dt)*(a?ic_?.6:1:SLH.an>.05||SLH.nis?.12:.4);this.pas(this.mM,this.mb);s=this.mb}
  this.pv.copy(vp);this.pm.copy(K);this.pp.copy(pos);this.pd.copy(d);return s}
 boy(){if(this.off)return;const s=this.R.getDrawingBufferSize(this._sz??=new THREE.Vector2),w=s.x,h=s.y;if(w===this.w&&h===this.h&&this.ms===this.msW)return;this.w=w;this.h=h;this.msW=this.ms;for(const t of this.rts||[]){t.depthTexture?.dispose();t.dispose()}
  const H=THREE.HalfFloatType,o={type:H,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false};this.main=new THREE.WebGLRenderTarget(w,h,{...o,depthBuffer:true,samples:this.ms});this.main.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
  const a=[w+1>>1,h+1>>1];this.a1=new THREE.WebGLRenderTarget(...a,{...o,type:THREE.UnsignedByteType});this.a2=this.a1.clone();this.r1=new THREE.WebGLRenderTarget(...a,o);this.r2=this.r1.clone();this.dn=[];this.up=[];let x=w,y=h;for(let i=0;i<5;i++){x=Math.max(2,x+1>>1);y=Math.max(2,y+1>>1);this.dn.push(new THREE.WebGLRenderTarget(x,y,o));if(i<4)this.up.push(new THREE.WebGLRenderTarget(x,y,o))}this.mb=new THREE.WebGLRenderTarget(this.bk?w:2,this.bk?h:2,o);this.ex=new THREE.WebGLRenderTarget(64,64,o);this.e1??=new THREE.WebGLRenderTarget(1,1,{...o,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});this.e2??=this.e1.clone();this.h1=this.h2=null;if(this.ta){this.h1=new THREE.WebGLRenderTarget(w,h,o);this.h2=this.h1.clone()}this.tz=1;this.tl=this.ta?null:new THREE.WebGLRenderTarget(w,h,{...o,type:THREE.UnsignedByteType});this.rts=[...(this.tl?[this.tl]:[]),...(this.ta?[this.h1,this.h2]:[]),this.mb,this.ex,this.r1,this.r2,this.main,this.a1,this.a2,...this.dn,...this.up];this.sisBoy&&this.sisBoy(o)}
 dnA(sis){return sis&&this.n2?this.n2.texture:this.ex?this.ex.texture:this.main.texture}
 pas(m,t){this.q.material=m;this.R.setRenderTarget(t);this.R.render(this.sc,this.cam)}
 blurS(t1,t2,D,pj){const h=this.mSH.uniforms;h.tD.value=D;h.tA.value=t1.texture;h.pj.value.set(pj[0],pj[1],pj[2],pj[3]);h.px.value.set(1/t1.width,1/t1.height);this.pas(this.mSH,t2);const v=this.mSV.uniforms;v.tD.value=D;v.tA.value=t2.texture;v.pj.value.set(pj[0],pj[1],pj[2],pj[3]);v.px.value.set(1/t1.width,1/t1.height);this.pas(this.mSV,t1)}
 /* son geçiş: kenar + film taneciği, ekrana (yalnız TAA kapalıyken) */
 son_(gr){const f=this.kyF.uniforms;f.t.value=this.tl.texture;f.px.value.set(1/this.w,1/this.h);f.tm.value=(f.tm.value+7.13)%97;f.gr.value=gr;f.al.value=.75;this.pas(this.kyF,null)}
 ciz(scene,cam){const R=this.R;if(!this.ok||this.off){if(this.rts?.length){for(const t of this.rts){t.depthTexture?.dispose();t.dispose()}this.rts=[];this.w=0;this.f1=null}R.setRenderTarget(null);G_.ssa.value=0;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=this.mC.uniforms.ek.value*.95;R.render(scene,cam);return}
  R.toneMapping=THREE.NoToneMapping;this.boy();
  /* Faz 1: SSR yalnız ıslak/alacakaranlık-gece ya da sahil görüşünde; kuru gündüz iç bölgelerde 35 adımlı raymarch + bulanıklaştırma atlanır */
  const denizYak=cam.position.z<950&&cam.position.y<180;
  const ya=this.ya&&(G_.wet.value>.02||G_.parl.value>.45||G_.parl.value>.1&&denizYak);
  G_.ssa.value=ya?1:0;R.setRenderTarget(this.main);
  /* piksel altı kaydırma (Halton 2-3, 8 adım sabit tablo); derinlik okuyan geçişler kaydırılmamış kamerayla çalışır */
  if(this.ta){const n=this.kn=(this.kn+1)&7,E=cam.projectionMatrix.elements,a=E[8],b=E[9];E[8]+=Son.HX[n]/this.w;E[9]+=Son.HY[n]/this.h;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();R.render(scene,cam);(this.vpJ??=new THREE.Matrix4).multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);E[8]=a;E[9]=b;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()}else{this.vpJ=null;R.render(scene,cam)}const D=this.main.depthTexture,t=Math.tan(cam.fov*Math.PI/360),pj=this._pj??=[0,0,0,0];pj[0]=cam.near;pj[1]=cam.far;pj[2]=t*cam.aspect;pj[3]=t;
  if(this.ao){const u=this.mA.uniforms;u.tD.value=D;u.pj.value.set(pj[0],pj[1],pj[2],pj[3]);u.px.value.set(1/this.w,1/this.h);this.pas(this.mA,this.a1);const b=this.mB.uniforms;b.tD.value=D;b.tA.value=this.a1.texture;b.pj.value.set(pj[0],pj[1],pj[2],pj[3]);b.px.value.set(1/this.a1.width,0);this.pas(this.mB,this.a2);b.tA.value=this.a2.texture;b.px.value.set(0,1/this.a1.height);this.pas(this.mB,this.a1)}
  if(ya){const u=this.mR.uniforms;u.tD.value=D;u.tC.value=this.main.texture;u.pj.value.set(pj[0],pj[1],pj[2],pj[3]);u.px.value.set(1/this.w,1/this.h);u.up.value.set(0,1,0).transformDirection(cam.matrixWorldInverse);this.pas(this.mR,this.r1);this.blurS(this.r1,this.r2,D,pj)}
  const sis=this.f1&&this.sis!==0;const sisAktif=sis?this.sisCiz(cam,D,pj):false;
  /* Faz 4: kalite kademesine göre ışık taşması piramidi (kal>=2: 4 katman) ve çöp üretmeyen döngü */
  let s=this.main;const d=this.mD.uniforms,bn=typeof kal!=='undefined'&&kal>=2?4:5;if(sis){d.t.value=s.texture;d.px.value.set(.5/s.width,.5/s.height);d.th.value=0;this.pas(this.mD,this.n1);d.t.value=this.n1.texture;d.px.value.set(.5/this.n1.width,.5/this.n1.height);this.pas(this.mD,this.n2)}else if(this.ex){d.t.value=s.texture;d.px.value.set(.5/s.width,.5/s.height);d.th.value=0;this.pas(this.mD,this.ex)}for(let i=0;i<bn;i++){const q=this.dn[i];d.t.value=s.texture;d.px.value.set(.5/s.width,.5/s.height);d.th.value=i?0:.9/this.mC.uniforms.ek.value;this.pas(this.mD,q);s=q}
  const nt=SKY[skyI].nt,fl=nt>.9?.28:nt>.6?.28:nt>.4?.45:skyI===3?.35:0;
  if(sis&&fl>0){const L=this.mL.uniforms;L.t.value=this.dn[1].texture;L.px.value=1/this.dn[1].width;this.pas(this.mL,this.l1)}
  const k=this.mU.uniforms;for(let i=bn-2;i>=0;i--){k.t.value=s.texture;k.b.value=this.dn[i].texture;k.px.value.set(1/s.width,1/s.height);this.pas(this.mU,this.up[i]);s=this.up[i]}
  /* Faz 4: göz uyumu (64 örnekli log) iki karede bir birikimli dt ile güncellenir */
  const c=this.mC.uniforms;this.eDt=(this.eDt||0)+(this.dt||.016);if(!this.e0||((this.eK=(this.eK||0)+1)&1)===0){const e=this.mE.uniforms;e.t.value=this.dnA(sis);e.o.value=this.e1.texture;e.ek.value=c.ek.value;e.k.value=this.e0?1-Math.exp(-this.eDt*1.7):1;this.e0=1;this.eDt=0;this.pas(this.mE,this.e2);[this.e1,this.e2]=[this.e2,this.e1]}c.tE.value=this.e1.texture;c.tC.value=this.hareket(cam).texture;c.si.value=sis?1:0;if(sis){c.tF.value=sisAktif?this.f1.texture:this.f0;c.tL.value=fl>0?this.l1.texture:this.f0;c.tN.value=this.n2.texture;c.tD.value=D;c.nf.value.set(cam.near,cam.far);c.fl.value=fl}c.tA.value=this.a1.texture;c.tR.value=this.r1.texture;c.ya.value=ya?1:0;c.tB.value=s.texture;c.ao.value=this.ao?1:0;c.px.value.set(1/this.w,1/this.h);
  if(this.ta){c.fg.value=1;c.tm.value=(c.tm.value+7.13)%97;this.pas(this.mC,null)}else{c.fg.value=0;this.pas(this.mC,this.tl);this.son_(c.gr.value)}}}
Son.HX=[0,-.5,.5,-.75,.25,-.25,.75,-.875];Son.HY=[-.333333,.333333,-.777778,-.111111,.555556,-.555556,.111111,.777778];
