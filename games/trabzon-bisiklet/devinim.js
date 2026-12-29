'use strict';
/* ==== Akıcı devinim (DVN) ====
   Kalkış, duruş, zıplama, yan ve geri adım kayıtları: CMU Graphics Lab Motion Capture Database (serbest kullanım), insan/hareket6.json.
   Geçişler: iki poz üst üste bindirilmez; eski pozla yeni poz arasındaki fark, eldeki hızla birlikte sönümlenir (ataletli geçiş). Uzuvlar durup yeniden başlamaz.
   Kalkış ve duruşta gövdenin yolunu kayıt belirler; ayak yerde kaymaz. */
const DVN={ok:0,b:null,yT:0,hT:0,kt:9,ayar:{s:1,n:1,ters:0},
 yukle(){return fetch('insan/hareket6.json').then(r=>r.ok?r.json():Promise.reject(Error('hareket6 '+r.status))).then(D=>{HRK.n??=D.n;for(const a in D.k){const k=D.k[a];k.a=HRK.coz(k.q,k.F);k.q=null;ANI.k[a]=k}DVN.ok=1})},
 /* ---- ataletli geçiş ---- */
 I:null,p1:null,p2:null,pn:0,pdt:.016,
 kaydet(o,dt){/* son iki sonuç pozu: hız buradan */if(!DVN.p1){DVN.p1=ANI.yeni();DVN.p2=ANI.yeni()}if(dt>0){const t=DVN.p2;DVN.p2=DVN.p1;DVN.p1=t;ANI.kopya(DVN.p1,o);DVN.pdt=dt;DVN.pn++}},
 egri5(x0,v0,T){/* x0 → 0, v0 başlangıç hızı; taşma yok (Bollo, beşinci derece) */if(x0<1e-5)return null;v0=Math.min(0,v0);if(v0<0)T=Math.min(T,-5*x0/v0);const a0=Math.max(0,(-8*v0*T-20*x0)/(T*T)),T2=T*T,T3=T2*T;return[T,x0,v0,a0/2,-(3*a0*T2+12*v0*T+20*x0)/(2*T3),(3*a0*T2+16*v0*T+30*x0)/(2*T3*T),-(a0*T2+6*v0*T+12*x0)/(2*T3*T2)]},
 deg(E,t){if(!E||t>=E[0])return 0;return E[1]+t*(E[2]+t*(E[3]+t*(E[4]+t*(E[5]+t*E[6]))))},
 basla(esk,hed,T){const I={t:0,q:{},T},A=_q(),B=_q(),hz=DVN.pn>2&&DVN.pdt>0;for(const n of ANI.n){A.copy(hed.q[n]).invert().premultiply(esk.q[n]);if(A.w<0)A.set(-A.x,-A.y,-A.z,-A.w);const s=Math.hypot(A.x,A.y,A.z);if(s<.002)continue;const a=2*Math.atan2(s,A.w),x=A.x/s,y=A.y/s,z=A.z/s;let v=0;if(hz){B.copy(DVN.p2.q[n]).invert().premultiply(DVN.p1.q[n]);if(B.w<0)B.set(-B.x,-B.y,-B.z,-B.w);v=clamp(2*(B.x*x+B.y*y+B.z*z)/DVN.pdt,-12,12)}I.q[n]=[x,y,z,DVN.egri5(a,v,T)]}
  const d=_v().subVectors(esk.pel,hed.pel),l=d.length();if(l>.001){d.divideScalar(l);const v=hz?clamp(_v().subVectors(DVN.p1.pel,DVN.p2.pel).dot(d)/DVN.pdt,-2,2):0;I.pel=[d,DVN.egri5(l,v,T)]}return I},
 /* o.kr<1 iken çağrılır: hedef pozu yerinde düzeltir */
 gecis(o,dt){if(o.kr>=1)return;const T=clamp((o.krs||.28)*1.45,.14,.75);if(o.kr===0||!DVN.I)DVN.I=DVN.basla(o.esk,o.poz,T);const I=DVN.I;I.t+=dt;o.kr=Math.min(1,Math.max(.0001,I.t/I.T));const q=_q();for(const n in I.q){const e=I.q[n],a=DVN.deg(e[3],I.t);if(a<1e-4)continue;const s=Math.sin(a/2);q.set(e[0]*s,e[1]*s,e[2]*s,Math.cos(a/2));o.poz.q[n].premultiply(q)}if(I.pel){const a=DVN.deg(I.pel[1],I.t);if(a>1e-5)o.poz.pel.addScaledVector(I.pel[0],a)}if(o.kr>=1)DVN.I=null},
 /* hedefler arasında kalan küçük kırıkları süzer: poz bir önceki sonucu çok kısa gecikmeyle izler */
 yumusak(o,dt,h){const p=DVN.ym;if(!p||DVN.ymt!==o.d||dt<=0){DVN.ym??=ANI.yeni();ANI.kopya(DVN.ym,o.poz);DVN.ymt=o.d;return}const k=1-Math.exp(-dt*h);for(const n of ANI.n){p.q[n].slerp(o.poz.q[n],k);o.poz.q[n].copy(p.q[n])}p.pel.lerp(o.poz.pel,Math.min(1,k*1.4));o.poz.pel.copy(p.pel)},
 /* ---- ayak eşleme: pozun yürüyüş çevrimindeki yeri ---- */
 oz(o){const P=ANI.zincir(o),h=P.Pelvis;return[P.L_Foot.x-h.x,P.L_Foot.y,P.L_Foot.z-h.z,P.R_Foot.x-h.x,P.R_Foot.y,P.R_Foot.z-h.z]},
 T_:{},
 tablo(ad,N){const k=ad+N;if(DVN.T_[k])return DVN.T_[k];const X=DVN._x??=ANI.yeni(),R=ANI._R;ANI.R=MAN;const o=[];for(let i=0;i<N;i++)o.push(DVN.oz(ANI.ornek(X,ad,ANI.k[ad].tek?i/(N-1):i/N)));ANI._R=R;return DVN.T_[k]=o},
 fark(a,b,c,d,w=.10){let e=0;for(let i=0;i<6;i++)e+=(a[i]-b[i])**2+w*((c[i]-d[i])*1)**2;return e},
 esFaz(a,b,ad){/* a bu kare, b 1/30 sn öncesi */const T=DVN.tablo(ad,48),N=48,g=Math.max(1,Math.round(N/30/ANI.k[ad].T));let m=1e9,k=0;for(let i=0;i<N;i++){const p=T[i],q=T[(i-g+N)%N],e=DVN.fark(a,p,a.map((v,j)=>(v-b[j])*8),p.map((v,j)=>(v-q[j])*8),.12);if(e<m){m=e;k=i}}return k/N},
 simdi(o){const a=DVN.oz(o.poz),h=DVN.son_||a;return[a,h]},
 /* ---- kalkış ve duruş ---- */
 HB:1.5,
 kalk(o,hdf){if(!DVN.ok||DVN.b)return;const A=ANI.k.kbas,z=A.hz;let i=0;while(i<z.length-6&&z[i]*DVN.HB<.75)i++;const t=DVN.tablo('kbas',A.F),u=DVN.tablo('kbasA',A.F),s=DVN.oz(o.poz);DVN.b={ad:DVN.fark(s,t[i],s,s)<DVN.fark(s,u[i],s,s)?'kbas':'kbasA',tur:1,i,hz:z,r:DVN.HB,F:A.F,t:0};o.gecisle(.20)},
 dur(o){if(!DVN.ok||DVN.b)return;const v=o.vg,s=DVN.oz(o.poz),p=DVN.son_||s,r=v>4.6?1.62:1.42;let b=null;for(const ad of['kdur1','kdur1A','kdur2','kdur2A']){const k=ANI.k[ad],T=DVN.tablo(ad,k.F);for(let i=1;i<k.F-14;i++){const f=Math.abs(k.hz[i]*r-v);if(f>.75||k.hz[i]<k.hz[i+6]-.25)continue;const e=DVN.fark(s,T[i],s.map((x,j)=>(x-p[j])*8),T[i].map((x,j)=>(x-T[i-1][j])*8*r),.12)+f*.02;if(!b||e<b.e)b={e,ad,i,hz:k.hz,F:k.F}}}
  if(!b)return;DVN.b={...b,tur:0,r,t:0,v0:v/(k_=>k_>.2?k_:1)(b.hz[b.i]*r)};o.gecisle(.16)},
 /* adımdan çağrılır: istenen hız ve yönü kayda bağlar. Döner: [hx,hz,hdf,ivme] ya da null */
 hiz(o,dt,hx,hz,hdf,g,yk,hav,kos){const B=DVN.b,mus=!yk&&!hav&&!TASI.n&&SLH.an<.05&&!(SLH.el>=0&&SLH.nis)&&!KVG.a&&!HRK.a&&o.yerde()&&DVN.ok;
  if(B&&!mus){DVN.birak(o);return null}
  if(!B){if(!mus)return null;if(hdf&&kos&&o.v<.45&&o.vg<.45&&S.h!==undefined){const a=Math.atan2(hx,-hz)-S.h;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.55&&Math.abs(o.eg||0)<.3)DVN.kalk(o,hdf)}else if(!hdf&&o.vg>2.5&&o.v>2.2&&Math.abs(o.eg||0)<.3&&o.d!=='KONMA')DVN.dur(o);if(!DVN.b)return null}
  const b=DVN.b;b.t+=dt;b.i+=dt*30*b.r;const i=Math.min(b.F-1.01,b.i),n=i|0,v=lerp(b.hz[n],b.hz[n+1],i-n)*b.r;
  if(b.tur){if(!hdf||!kos){DVN.birak(o);return null}if(b.t>.15&&o.v<v*.45){DVN.birak(o);return null}if(v>=hdf*.97||b.i>=b.F-3){DVN.birak(o,1);return null}return[hx,hz,Math.max(.25,v),22]}
  if(hdf){DVN.birak(o);return null}if(b.t>.12&&o.v<v*.4){DVN.birak(o);return null}const w=v*lerp(b.v0,1,sm(0,.3,b.t));if(w<.09||b.i>=b.F-3){DVN.birak(o);return null}const l=Math.hypot(o.vx,o.vz)||1;return[o.vx/l,o.vz/l,w,40]},
 birak(o,es){if(!DVN.b)return;const b=DVN.b;DVN.b=null;const[a,p]=DVN.simdi(o);if(o.v>.4){const D=ANI.duz;let ad='yuru';for(const[k,v]of D)if(o.v>=v*.85)ad=k;o.faz=DVN.esFaz(a,p,ad)}o.gecisle(es?.22:.24)},
 poz(o){/* yürüyüş pozunun yerine */const b=DVN.b;if(!b)return;ANI.ornek(o.poz,b.ad,clamp(b.i/(b.F-1),0,1))},
 /* ---- zıplama ---- */
 zipBas(o){/* kalkış: dururken kısa çömelme, koşarken hemen */if(!DVN.ok||o.v>1.2)return true;if(!DVN.yT){DVN.yT=.13;o.gecisle(.12);return false}return false},
 zipSec(o){const v=o.vg||0;DVN.hT=0;DVN.kt=9;if(!DVN.ok)return;let ad='zipY';if(v>1.2){const s=DVN.oz(o.poz),A=ANI.k.zipK.hv[0],F=ANI.k.zipK.F;ad=DVN.fark(s,DVN.tablo('zipK',F)[A],s,s)<=DVN.fark(s,DVN.tablo('zipKA',F)[A],s,s)?'zipK':'zipKA'}DVN.z={ad,ks:v>1.2,dus:0};if(o.d==='DUS')DVN.z.dus=1;o.gecisle(.13)},
 zipPoz(o,dt){const z=DVN.z,hav=o.d==='ZIPLA'||o.d==='DUS';if(DVN.yT>0){const k=ANI.k.zipY,A=k.hv[0],u=1-DVN.yT/.13;ANI.ornek(o.poz,'zipY',lerp(A-9,A,u)/(k.F-1));return 1}if(!z||!DVN.ok)return 0;const k=ANI.k[z.ad],[A,B]=k.hv;
  if(hav){DVN.hT+=dt;const gy=o.zem(S.x,S.z,S.y),h=Math.max(0,S.y-gy),r=(o.vy+Math.sqrt(Math.max(0,o.vy*o.vy+2*o.YC*h)))/o.YC;let u=DVN.hT/(DVN.hT+r+1e-4);if(z.dus)u=Math.max(.5,u);u=z.u=Math.max(z.u||0,clamp(u,0,.985));/* uzun düşüşte kollar açık, bacaklar yarı bükülü beklenir */const X=DVN._z??=ANI.yeni();ANI.ornek(X,z.ad,lerp(A,B,u)/(k.F-1));ANI.kopya(o.poz,X);z.f=lerp(A,B,u);DVN.kt=0;return 1}
  DVN.kt+=dt;const T=z.ks?.30:.55,f=Math.min(k.F-1,B+DVN.kt*30*(z.ks?1.15:1.0)),w=1-sm(z.ks?.02:.18,T,DVN.kt)*(1);if(DVN.kt>T||f>=k.F-1&&!z.ks&&w<=0){DVN.z=null;return 0}if(w>0){const X=DVN._z??=ANI.yeni();ANI.ornek(X,z.ad,f/(k.F-1));ANI.kar(o.poz,X,o.v>.6&&!z.ks?w*.6:w)}return .5},
 /* ---- yöne göre adım: gövde bir yana bakarken her yöne yürür. a: gövdeye göre hareket açısı (0 ileri, + sağ) ---- */
 yonlu(orn,R,o,faz,a,v,kad){const X=DVN._y??=ANI.yeni(),c=Math.cos(a),s=Math.sin(a),W=[[kad?'kyuru':'yuru',Math.max(0,c)**2],['geri',Math.max(0,-c)**2],['yanR',Math.max(0,s)**2],['yanL',Math.max(0,-s)**2]].filter(q=>q[1]>.02);let t=0,yol=0;for(const[ad,w]of W){orn(R,X,ad,faz);if(!t)ANI.kopya(o,X);else ANI.kar(o,X,w/(t+w));t+=w;yol+=w*ANI.k[ad].yol}yol/=t;
  // adım boyu uzatma: ayaklar hareket yönünde açılır, kalça hizası korunur
  const Tc=lerp(1.05,.74,clamp(v/1.5,0,1)),ist=v*Tc,k=clamp(ist/yol,.35,2.1),eR=ANI._R;ANI.R=R;if(Math.abs(k-1)>.03){const P=ANI.zincir(o),F={L_:P.L_Foot.clone(),R_:P.R_Foot.clone()},kt={L_:ANI.dizYon('L_'),R_:ANI.dizYon('R_')},T_={L_:P.L_Thigh.clone(),R_:P.R_Thigh.clone()};for(const q of['L_','R_']){const H=F[q],dx=H.x-T_[q].x*1.05,dz=H.z-T_[q].z,m=dx*s-dz*c;const e=m*(k-1);H.x+=e*s;H.z-=e*c;const f=o.q[q+'Foot'].clone();kt[q].z-=.06;ANI.ik(o,q+'Thigh',q+'Calf',q+'Foot',H,kt[q]);o.q[q+'Foot'].copy(f)}if(k>1.2)o.pel.y-=.018*(k-1)}ANI._R=eR;return yol*k},
 /* ---- başın bakışa dönmesi, koşuda gövde ---- */
 ust(o,dt,v){if(SLH.an>.02||KVG.a||HRK.a)return;const a=Math.atan2(Math.sin(o.ky-S.h),Math.cos(o.ky-S.h)),h=Math.abs(a)>2.2?0:clamp(a,-1,1)*.55*sm(.05,.7,v)*(o.d==='EYLEM'?0:1);DVN.bs=(DVN.bs||0)+(h-(DVN.bs||0))*(1-Math.exp(-dt*5));if(Math.abs(DVN.bs)>.01){const q=t=>_q().setFromAxisAngle(_v(0,1,0),-DVN.bs*t);ANI.don(o.poz,['Neck'],q(.4));ANI.don(o.poz,['Head'],q(1))}},
 /* ---- bakış: hassasiyet, telefonda süzgeç ---- */
 oku(){try{Object.assign(DVN.ayar,JSON.parse(localStorage.getItem('vira-bakis')||'{}'))}catch(e){}DVN.ayar.s=clamp(+DVN.ayar.s||1,.3,2.5);DVN.ayar.n=clamp(+DVN.ayar.n||1,.3,2.5)},
 yaz(){try{localStorage.setItem('vira-bakis',JSON.stringify(DVN.ayar))}catch(e){}},
 kuy:[0,0],
 /* parmak ya da basılı fare: hareket kuyruğa girer, birkaç karede akıtılır; nişanda ince, hızlı savuruşta geniş */
 surukle(dx,dy,dok){const A=DVN.ayar,y=OYN.yaya()&&!VHC.ak,t=A.ters?-1:1,nis=y&&SLH.el>=0&&SLH.an>.3,hz=Math.hypot(dx,dy),iv=dok?clamp(.72+hz*.035,.72,1.7):1,k=(nis?.0031*A.n*(SLH.kl?1.15:1)*($('nisg').classList.contains('k')&&!SLH.kl?.55:1):.0056*A.s)*iv*t;DVN.kuy[0]+=dx*k;DVN.kuy[1]-=dy*k*(nis?.9:.7)},
 bakTik(dt){const q=DVN.kuy,f=1-Math.exp(-dt*38);if(!q[0]&&!q[1])return;const a=q[0]*f,b=q[1]*f;q[0]-=a;q[1]-=b;if(Math.abs(q[0])+Math.abs(q[1])<1e-5)q[0]=q[1]=0;S.ly+=a;S.lp=clamp(S.lp+b,-1.1,.9)},
 menu(ger){const A=DVN.ayar,y=v=>'%'+Math.round(v*100),s=(k,ad)=>[['−',-.1],['+',.1]].map(([i,d])=>({ad:ad+' '+i,yap:()=>{A[k]=clamp(Math.round((A[k]+d)*10)/10,.3,2.5);DVN.yaz();DVN.menu(ger)}}));DLG_.soyleT(`Bakış ${y(A.s)}, nişan ${y(A.n)}${A.ters?', ters':''}.`);DLG_.sun([...s('s','Bakış hassasiyeti'),...s('n','Nişan hassasiyeti'),{ad:A.ters?'Yönü düz yap':'Yönü ters çevir',yap:()=>{A.ters=A.ters?0:1;DVN.yaz();DVN.menu(ger)}},{ad:'Geri',yap:ger}])},
 /* bilgisayarda: tıklayınca fare bakışa kilitlenir, Esc bırakır */
 kilit(){return!!document.pointerLockElement},
 fareTik(){if(DVN.kilit()&&(DLG_.acik||S.mode!=='ride'||document.querySelector('#map:not(.off):not([hidden])')&&getComputedStyle($('map')).visibility==='visible'&&$('map').classList.contains('on')))document.exitPointerLock()}};
DVN.oku();
