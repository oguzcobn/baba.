'use strict';
/* ==== Yaya karakter animasyonu ====
   dur / yuru / hizli / kos / depar: Microsoft Rocketbox hareket yakalama kayıtları (MIT), insan/hareket.json.
   Zıplama, düşme, bisiklete inme ve binme: aynı kemiklerde ters kinematikle kurulan pozlar.
   Poz = {q: kemik → yönelim (karakter ekseninde), pel: leğen konumu}; ileri = -z. */
const ANI={ok:false,ok2:false,ok3:false,k:{},n:[],
 // etkin iskelet: oyuncu (MAN) ya da bir NPC iskeleti; zincir ve ters kinematik bunun ölçülerini kullanır
 get R(){return ANI._R||MAN},set R(r){ANI._R=r},
 // hız düğümleri: her kaydın kendi gerçek yer hızı
 duz:[['yuru',1.01],['hizli',1.5],['kos',2.88],['depar',5.84]],
 yukle(){return fetch('insan/hareket.json').then(r=>r.ok?r.json():Promise.reject(Error('hareket.json '+r.status))).then(D=>{ANI.n=D.n;for(const a in D.k){const k=D.k[a],b=atob(k.q),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);k.a=new Int16Array(u.buffer);ANI.k[a]=k}ANI.ok=true})},
 /* oturma, konuşma, dinleme, selam, telefon...: aynı kaynaktan ikinci paket */
 yukle2(){return fetch('insan/hareket2.json').then(r=>r.ok?r.json():Promise.reject(Error('hareket2.json '+r.status))).then(D=>{for(const a in D.k){const k=D.k[a],b=atob(k.q),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);k.a=new Int16Array(u.buffer);ANI.k[a]=k}ANI.ok2=true})},
 /* yandan oturma-kalkma, çömelme: aynı kaynaktan üçüncü paket (araç, yük kaldırma) */
 yukle3(){return fetch('insan/hareket3.json').then(r=>r.ok?r.json():Promise.reject(Error('hareket3.json '+r.status))).then(D=>{for(const a in D.k){const k=D.k[a],b=atob(k.q),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);k.a=new Int16Array(u.buffer);ANI.k[a]=k}ANI.ok3=true})},
 yeni(){const o={q:{},pel:new THREE.Vector3(0,.895,0)};for(const n of ANI.n)o.q[n]=new THREE.Quaternion();return o},
 kopya(a,b){for(const n of ANI.n)a.q[n].copy(b.q[n]);a.pel.copy(b.pel);return a},
 /* a ← a ile b karışımı; yalnız: isteğe bağlı kemik süzgeci */
 kar(a,b,w,yalniz){if(w<=0)return a;for(const n of ANI.n)if(!yalniz||yalniz.test(n))a.q[n].slerp(b.q[n],Math.min(1,w));if(!yalniz)a.pel.lerp(b.pel,Math.min(1,w));return a},
 /* kayıttan poz: faz 0..1, sol ayak önde = 0 */
 _a:new THREE.Quaternion(),_b:new THREE.Quaternion(),
 ornek(o,ad,f){const k=ANI.k[ad],F=k.F,N=ANI.n.length;f=k.tek?clamp(f,0,1)*(F-1.001):((f+(k.faz||0))%1+1)%1*F;const i=f|0,j=k.tek?Math.min(F-1,i+1):(i+1)%F,t=f-i,A=i*N*4,B=j*N*4,a=k.a,s=1/32767;for(let n=0;n<N;n++){const p=A+n*4,r=B+n*4;ANI._a.set(a[p]*s,a[p+1]*s,a[p+2]*s,a[p+3]*s);ANI._b.set(a[r]*s,a[r+1]*s,a[r+2]*s,a[r+3]*s);o.q[ANI.n[n]].copy(ANI._a.slerp(ANI._b,t).normalize())}const e=k.pel;o.pel.set(lerp(e[i*3],e[j*3],t),lerp(e[i*3+1],e[j*3+1],t),lerp(e[i*3+2],e[j*3+2],t));return o},
 /* bir tam adım çevriminde alınan yol (m): ayak kaymasın diye çevrim hızı buradan bulunur */
 adimBoyu(v){const D=ANI.duz,yol=a=>ANI.k[a].yol;if(v<=D[0][1])return yol('yuru')*lerp(.62,1,clamp(v/D[0][1],0,1));for(let i=1;i<D.length;i++)if(v<=D[i][1])return lerp(yol(D[i-1][0]),yol(D[i][0]),(v-D[i-1][1])/(D[i][1]-D[i-1][1]));return yol('depar')*Math.min(1.12,v/5.84)},
 /* durma → yürüme → koşma → depar: komşu iki kayıt aynı fazda karıştırılır */
 yuruyus(o,v,faz,t){const D=ANI.duz,T=ANI._t??=ANI.yeni();ANI.ornek(o,'dur',t/ANI.k.dur.T);if(v<.03)return o;let i=1;while(i<D.length-1&&v>D[i][1])i++;const w=clamp((v-D[i-1][1])/(D[i][1]-D[i-1][1]),0,1);const H=ANI._h??=ANI.yeni();ANI.ornek(H,D[i-1][0],faz);if(w>0)ANI.kar(H,ANI.ornek(T,D[i][0],faz),w);return ANI.kar(o,H,sm(0,.75,v))},
 /* ---- iskelet zinciri ve ters kinematik ---- */
 P:{},
 zincir(o){const P=ANI.P,B=ANI.R.b;for(const n of ANI.R.order){const p=P[n]??=new THREE.Vector3(),q=PAR[n];if(n==='Pelvis'||!q||!o.q[q])p.copy(o.pel);else p.copy(B[n].bp).sub(B[q].bp).applyQuaternion(o.q[q]).add(P[q])}return P},
 /* a-b-c iki kemik: c hedefe gider, dirsek/diz kutup yönüne bükülür */
 ik(o,a,b,c,H,kutup){const P=ANI.P,B=ANI.R.b,s=P[a],ab=_v().subVectors(B[b].bp,B[a].bp),bc=_v().subVectors(B[c].bp,B[b].bp),l1=ab.length(),l2=bc.length(),d=H.clone().sub(s),L=clamp(d.length(),Math.abs(l1-l2)+.02,(l1+l2)*.998);d.normalize();const k=(l1*l1+L*L-l2*l2)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-k*k)),n=kutup.clone().addScaledVector(d,-kutup.dot(d));if(n.lengthSq()<1e-8)n.set(0,0,-1);n.normalize();
  const e=s.clone().addScaledVector(d,k).addScaledVector(n,h),w=s.clone().addScaledVector(d,L);
  // mevcut burulmayı koruyarak yönü düzelt
  for(const[m,g,v]of[[a,ab,e.clone().sub(s)],[b,bc,w.clone().sub(e)]]){const x=g.clone().applyQuaternion(o.q[m]).normalize();o.q[m].premultiply(_q().setFromUnitVectors(x,v.normalize()))}
  P[b].copy(e);P[c].copy(w)},
 dizYon(k){const P=ANI.P;return _v().subVectors(P[k+'Calf'],_v().addVectors(P[k+'Thigh'],P[k+'Foot']).multiplyScalar(.5))},
 /* ayakları zemine oturt: sol/sag = ayağın altındaki zeminin gövde kotuna göre farkı, cok = diz bükülmesi */
 zemin(o,sol,sag,cok,egim,kay){const P=ANI.zincir(o),y={L_:P.L_Foot.clone(),R_:P.R_Foot.clone()},pl={L_:ANI.dizYon('L_'),R_:ANI.dizYon('R_')};o.pel.y+=Math.min(sol,sag,0)*.9-cok;ANI.zincir(o);
  for(const[k,d]of[['L_',sol],['R_',sag]]){const H=y[k],Q=kay?kay[k]:null;H.y+=d;if(Q){H.x+=Q[0];H.z+=Q[1]}if(Math.abs(d)+cok+(Q?Math.abs(Q[0])+Math.abs(Q[1]):0)<.004)continue;pl[k].z-=.05;const f=o.q[k+'Foot'].clone();ANI.ik(o,k+'Thigh',k+'Calf',k+'Foot',H,pl[k]);o.q[k+'Foot'].copy(f)}
  if(Math.abs(egim)>.02){const e=rx(clamp(Math.atan(egim),-.5,.5));for(const k of['L_','R_']){const h=clamp(1-(P[k+'Foot'].y-.13)/.12,0,1);o.q[k+'Foot'].premultiply(_q().slerp(e,h));o.q[k+'Toe0'].premultiply(_q().slerp(e,h))}}return o},
 don(o,ad,q){for(const n of ad)if(o.q[n])o.q[n].premultiply(q)},
 kolAd:k=>ANI.n.filter(n=>n.startsWith(k)&&/Arm|Forearm|Hand|Finger/.test(n)),
 /* havada: bacaklar toplanır, kollar açılır; w = ağırlık, vy = dikey hız */
 hava(o,w,vy,kosu){if(w<=0)return o;const u=clamp(vy/4,-1,1),P=ANI.zincir(o),k0=kosu>.3?1:.35;for(const[k,s]of[['L_',-1],['R_',1]]){const on=k==='L_'?-1:1,H=_v(.10*s,.10+lerp(.10,.26,sm(-1,.6,u))+(on<0?.08*k0:0),on*lerp(.10,.30,k0)),Q=P[k+'Foot'].clone().lerp(H.add(_v(0,o.pel.y-.895,0)),w);const f=o.q[k+'Foot'].clone().slerp(rx(-.35+.25*u),w);ANI.ik(o,k+'Thigh',k+'Calf',k+'Foot',Q,_v(.12*s,.1,-1));o.q[k+'Foot'].copy(f);o.q[k+'Toe0'].slerp(f,w);
   ANI.don(o,ANI.kolAd(k),_q().slerp(_q().setFromEuler(new THREE.Euler(.35*on*k0+.25*(1-u)*.5,0,s*(.42+.30*(1-u)*.5))),w))}
  ANI.don(o,['Spine','Spine1','Spine2','Neck','Head',...ANI.kolAd('L_'),...ANI.kolAd('R_'),'L_Clavicle','R_Clavicle'],_q().slerp(rx(-.10-.06*u),w));return o},
 /* ---- bisikletten inme: k 0 = selede, 1 = yanında ayakta; s = -1 sol, 1 sağ. Binme aynı hareketin tersidir. Bisiklet ekseninde çözülür ---- */
 INX:.60,INZ:.10,
 egri(N,t){let i=1;while(i<N.length-1&&t>N[i][0])i++;const g=j=>N[clamp(j,0,N.length-1)],a=g(i-1),b=g(i),f=clamp((t-a[0])/(b[0]-a[0]||1),0,1),p0=g(i-2),p3=g(i+1),v=_v();for(let c=1;c<4;c++){const A=p0[c],B=a[c],C=b[c],D=p3[c];v.setComponent(c-1,.5*(2*B+(C-A)*f+(2*A-5*B+4*C-D)*f*f+(3*B-A-3*C+D)*f*f*f))}return v},
 inis(o,sele,ayakta,k,s,dy){const T=s<0?'L_':'R_',D=s<0?'R_':'L_',X=ANI.INX*s,Z=ANI.INZ;ANI.kopya(o,sele);
  // gövde: seleden kalk, öne eğil, yana geç
  const eg=.62*sm(.02,.30,k)*(1-sm(.62,.95,k)),yaw=-s*.34*sm(.22,.5,k)*(1-sm(.66,.96,k)),yat=s*.10*sm(.05,.3,k)*(1-sm(.6,.9,k)),dn=_q().setFromAxisAngle(_v(0,1,0),yaw).multiply(_q().setFromAxisAngle(_v(0,0,1),-yat)),b=sm(0,.22,k);
  for(const[n,e]of[['Pelvis',.45],['Spine',.7],['Spine1',.9],['Spine2',1],['Neck',.45],['Head',.12],['L_Clavicle',1],['R_Clavicle',1]])o.q[n].slerp(dn.clone().multiply(rx(-eg*e)),b);
  const s0=sele.pel,son=ayakta.pel;o.pel.copy(ANI.egri([[0,s0.x,s0.y,s0.z],[.18,s*.05,1.0,.17],[.40,s*.21,.955,.12],[.66,s*.33,.925,.14],[1,X+son.x,son.y+dy,Z+son.z]],k));
  // omurga ve kolların başlangıcı yeni gövdeye göre
  const P=ANI.zincir(o),S=ANI._sP,ay=.105,xT=.088*s,
   ft=ANI.egri([[0,S[T].x,S[T].y,S[T].z],[.12,s*.27,.30,.03],[.24,s*.33,ay+dy*.5,.06],[.70,s*.33,ay+dy*.5,.06],[.84,s*.50,ay+dy+.07,.10],[1,X+xT*1.25,ay+dy,Z+.015]],k),
   fd=ANI.egri([[0,S[D].x,S[D].y,S[D].z],[.24,S[D].x,S[D].y+.02,S[D].z],[.36,-s*.20,.56,.52],[.48,-s*.10,.96,.80],[.58,s*.22,.90,.80],[.70,s*.46,.42,.52],[.80,s*.52,ay+dy,.20],[1,X-xT*1.25,ay+dy,Z+.015]],k);
  ANI.ik(o,T+'Thigh',T+'Calf',T+'Foot',ft,_v(s*.22,.1,-1));ANI.ik(o,D+'Thigh',D+'Calf',D+'Foot',fd,_v(-s*lerp(.2,.9,sm(.28,.42,k)*(1-sm(.6,.76,k))),.15,lerp(-1,-.25,sm(.3,.45,k)*(1-sm(.58,.72,k)))));
  const dz=_q().setFromAxisAngle(_v(0,1,0),yaw);for(const[p,w]of[[T,sm(.08,.24,k)],[D,sm(.72,.82,k)]])for(const n of['Foot','Toe0'])o.q[p+n].slerp(dz,w);{const w=sm(.30,.46,k)*(1-sm(.66,.80,k));for(const n of['Foot','Toe0'])o.q[D+n].slerp(rx(-1.0),w)}
  // eller: yakın el gidonda kalır, uzak el önce bırakır
  const al=ANI._al??=ANI.yeni();ANI.kopya(al,o);for(const p of[T,D])ANI.ik(o,p+'UpperArm',p+'Forearm',p+'Hand',S['e'+p],_v((p==='L_'?-1:1)*.75,-.75,.35));for(const p of['L_','R_'])for(const n of ANI.n)if(n.startsWith(p)&&/Hand|Finger/.test(n))o.q[n].copy(sele.q[n]);
  const bir=(p,w)=>{if(w>0)ANI.kar(o,ayakta,w,p==='L_'?/^L_(UpperArm|Forearm|Hand|Finger)/:/^R_(UpperArm|Forearm|Hand|Finger)/)};bir(D,sm(.34,.56,k));bir(T,sm(.80,.97,k));
  // sonda tümüyle ayakta poza var
  const w=sm(.80,1,k);if(w>0){const A=ANI._ay??=ANI.yeni();ANI.kopya(A,ayakta);A.pel.x+=X;A.pel.y+=dy;A.pel.z+=Z;ANI.kar(o,A,w)}return o},
 /* seledeki pozu iskeletten oku (poseMan çağrıldıktan sonra) */
 seleOku(o){for(const n of ANI.n)o.q[n].copy(MAN.b[n].quaternion);o.pel.copy(MAN.b.Pelvis.position);const S=ANI._sP={};for(const p of['L_','R_']){S[p]=MAN.b[p+'Foot'].position.clone();S['e'+p]=MAN.b[p+'Hand'].position.clone()}return o},
 /* gövde üstü süzgeci: kollar, baş, omurga */
 UST:/Arm|Forearm|Hand|Finger|Clavicle|Neck|Head|Spine1|Spine2/,KOL:/^R_(Clavicle|UpperArm|Forearm|Hand|Finger)/,
 /* el duruşları: [parmak yönü, avuç yönü, parmak bükümü]; sağ ele göre, sol elde x çevrilir */
 YON:{diz:[[-.10,-.12,-1],[.05,-1,-.08],[.10,.22,.34]],uzan:[[-.06,-.12,-1],[-1,-.2,0],[.12,.25,.35]],asagi:[[-.12,-.30,-1],[0,-1,.25],[.25,.5,.7]],bardak:[[-.42,-.12,-.90],[-.86,-.1,.40],[.55,1.15,1.7]],agiz:[[-.55,.52,-.66],[-.72,.1,.69],[.55,1.15,1.7]],tut:[[-.35,-.1,-.93],[-.5,-.85,.1],[.7,1.6,2.3]],dayan:[[-.1,.1,-1],[0,-1,-.1],[.05,.1,.15]]},
 yonQ(k,Y){const s=k==='L_'?-1:1,B=ANI.R.b,d0=_v().subVectors(B[k+'Finger2'].bp,B[k+'Hand'].bp).normalize(),d1=_v(Y[0][0]*s,Y[0][1],Y[0][2]).normalize(),p1=_v(Y[1][0]*s,Y[1][1],Y[1][2]);return{q:_q().setFromRotationMatrix(basis(d1,p1).multiply(basis(d0,_v(-s,-.35,0)).transpose())),ax:_v().crossVectors(d1,p1).normalize(),b:Y[2]}},
 yonKar:(A,B,t)=>[0,1,2].map(i=>A[i].map((v,j)=>lerp(v,B[i][j],t))),
 /* avuçtaki bardağın tabanı verilirse bileğin yeri */
 bilek(p,Y){const d=_v(...Y[0]).normalize(),n=_v(...Y[1]).normalize();return _v(p.x,p.y+.045,p.z).addScaledVector(d,-.088).addScaledVector(n,-.040)},
 /* eli hedefe götür (karakter ekseni); w ağırlık, k 'R_' ya da 'L_', Y el duruşu */
 /* otururken yana sarkan el minderin içine girmesin: uyluğun üstüne alınır */
 dizde(o){const P=ANI.zincir(o),h=P.Pelvis;for(const k of['L_','R_']){const q=P[k+'Hand'],s=k==='L_'?-1:1,y=q.y-h.y,w=(1-sm(.03,.12,y))*sm(-.24,-.06,q.z-h.z);if(w>.01)ANI.el(o,k,_v(h.x+s*.15,h.y+.135,h.z-.27),w,_v(s*.8,-.5,.5),ANI.YON.diz)}},
 el(o,k,H,w,kut,Y){if(w<=0)return;const P=ANI.zincir(o),s=k==='L_'?-1:1,T=P[k+'Hand'].clone().lerp(H,w);const h=o.q[k+'Hand'].clone();ANI.ik(o,k+'UpperArm',k+'Forearm',k+'Hand',T,kut||_v(s*.7,-.9,.25));const e=ANI.yonQ(k,Y||ANI.YON.uzan);o.q[k+'Hand'].copy(h.slerp(e.q,w));for(let f=1;f<5;f++)['','1','2'].forEach((j,i)=>{const n=k+'Finger'+f+j;if(o.q[n])o.q[n].slerp(_q().setFromAxisAngle(e.ax,e.b[i]+(f-1)*.05).multiply(e.q),w)});['','1','2'].forEach((j,i)=>{const n=k+'Finger0'+j;if(o.q[n])o.q[n].slerp(_q().setFromAxisAngle(e.ax,e.b[i]*.35).multiply(e.q),w)})},
 /* çay yudumu: u 0..1, masa = bardağın durduğu nokta (karakter ekseni). Döner: bardak elde mi, bardağın yeri, eğimi */
 yudum(o,u,masa){const P=ANI.zincir(o),s=(a,b)=>sm(a,b,u),w=s(0,.16)*(1-s(.86,1)),k=s(.24,.44)*(1-s(.62,.80)),ic_=s(.42,.5)*(1-s(.56,.66)),Y=ANI.yonKar(ANI.YON.bardak,ANI.YON.agiz,k);ANI.don(o,['Neck','Head'],rx(.10*ic_-.06*k));const A=P.Head.clone().add(_v(.012,-.022,-.165)),B=masa.clone().lerp(A,k);B.y+=Math.sin(k*Math.PI)*.03;B.z-=Math.sin(k*Math.PI)*.04;ANI.el(o,'R_',ANI.bilek(B,Y),w,_v(.75,-.8,.05),Y);return{el:u>.15&&u<.86,p:u>.15&&u<.86?B:masa.clone(),eg:.80*ic_}},
 /* yüzme: dururken suda asılı kalma, ilerlerken serbest stil kulaç ve ayak vuruşu */
 yuz(o,v,faz,t){
  ANI.ornek(o,'dur',t/ANI.k.dur.T);
  const sw=sm(.18,.90,v),a=faz*6.283185;
  /* gövde: yüzerken öne yatar, nefes almak için baş kalkar; kulaçla hafif yalpa */
  const roll=Math.sin(a)*.24*sw,pitch=-1.26*sw;
  ANI.don(o,['Pelvis'],_q().setFromEuler(new THREE.Euler(pitch,0,roll)));
  ANI.don(o,['Spine','Spine1','Spine2'],rx(.16*sw));
  ANI.don(o,['Neck','Head'],_q().setFromEuler(new THREE.Euler(.52*sw,Math.sin(a)*.12*sw,0)));
  o.pel.y+=lerp(.04*Math.sin(t*2.9),.36,sw);
  o.pel.z-=.22*sw;
  /* kollar: dururken göğüs hizasında suyu süpürür, yüzerken sırayla öne uzanıp kulaç çeker */
  for(const[k,s,ph]of[['L_',-1,0],['R_',1,Math.PI]]){
   const p=a+ph,ca=Math.cos(p),sa=Math.sin(p);
   const tx=s*(.36+.14*Math.sin(t*3.1+ph)),ty=1.08+.07*Math.cos(t*3.1+ph),tz=-.24-.08*Math.sin(t*3.1+ph);
   const fx=s*(.24+.14*Math.max(0,-sa)),fy=1.18+.30*sa,fz=-.36-.42*ca;
   const H=_v(lerp(tx,fx,sw),lerp(ty,fy,sw),lerp(tz,fz,sw));
   ANI.el(o,k,H,1,_v(s*.85,sa>0?.45:-.65,.25),ANI.YON.dayan);
  }
  /* bacaklar: sırayla serbest ayak vuruşu / suda pedal */
  for(const[k,ph]of[['L_',0],['R_',Math.PI]]){
   const kick=Math.sin(a*2+ph),tr=Math.sin(t*3.8+ph);
   o.q[k+'Thigh'].premultiply(rx(lerp(-.22+.24*tr,.34*kick,sw)));
   o.q[k+'Calf'].premultiply(rx(lerp(.55+.26*Math.max(0,-tr),.28+.24*Math.max(0,-kick),sw)));
   o.q[k+'Foot'].premultiply(rx(-.45*sw));
  }
  return o
 },
 uygula(o){ANI.R=MAN;const P=ANI.zincir(o);for(const n of MAN.order){if(!o.q[n]){if(MAN.b[n]){MAN.b[n].position.copy(o.pel);MAN.b[n].quaternion.copy(o.q.Pelvis)}continue}MAN.b[n].position.copy(P[n]);MAN.b[n].quaternion.copy(o.q[n])}}};
