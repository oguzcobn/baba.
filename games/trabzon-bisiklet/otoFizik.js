'use strict';
/* ==== Otomobil sürüş modeli: dört ayrı teker ====
   Her tekerin kendi dönüşü, kayma oranı ve kayma açısı var; boyuna ve yanal kuvvet aynı tutuşu paylaşır (birleşik kayma eğrisi, tepe ~%11 / ~8°).
   Ağırlık önden arkaya ve içten dışa taşınır; yük arttıkça lastiğin verimi düşer (önden kayma / arkadan kopma kendiliğinden çıkar).
   Motor, kaymalı tork dönüştürücü ve kilitlenen kavramayla tekere bağlıdır; açık diferansiyel, ABS, çekiş denetimi, el freniyle kilitlenen arka tekerler.
   Direksiyon: hıza göre tutuş sınırı, kendiliğinden toplama ve kaymada karşı vermeye yardım. Dış adım 1/60, iç adım 1/600 sn. */
Object.assign(VPH,{
 KP:.11,AP:.145,N_:10,
 /* bu hızda anlamlı en büyük teker açısı: yanal ivme tutuşu biraz aşacak kadar */
 enB(T,hz,mu){if(T.iki)return T.dir/(1+hz*hz*.0105+hz*.028);const dn=2.62;return Math.min(T.dir,Math.atan(dn*(mu||T.mu)*VPH.G*.96/Math.max(1,hz*hz))+.035+.05/(1+hz*.12))},
 egri(r){return r<1?2*r/(1+r*r):.76+.24*2*r/(1+r*r)},
 /* tekerin altındaki yüzey: tutuş çarpanı, yuvarlanma direnci, pürüz (m) */
 yuzey(x,z){if(typeof roadGap!=='function')return VPH.Y0;const w=Math.round(G_.wet.value*3);if(VPH.yW!==w){VPH.yW=w;VPH.yC?.clear()}const k=Math.round(x/1.5)*1e5+Math.round(z/1.5),C=VPH.yC??=new Map();let s=C.get(k);if(!s){if(C.size>4000)C.clear();const a=OYN.zeminAd(x,z);s=a==='tas'?VPH.Y1:a==='cimen'?VPH.Y2:a==='toprak'?VPH.Y3:a==='camur'?VPH.Y4:VPH.Y0;C.set(k,s)}return s},
 Y0:{m:1,c:1,p:.0022,ad:'asfalt'},Y1:{m:.90,c:1.25,p:.0065,ad:'tas'},Y2:{m:.55,c:5,p:.017,ad:'cimen'},Y3:{m:.62,c:4,p:.020,ad:'toprak'},Y4:{m:.36,c:7.8,p:.030,ad:'camur'},
 oto(v,g,dt){const T=VPH.TIP[v.tip],p=v.p,gm=VPH.G,yag=G_.wet.value,m=T.m+(v.yuk||0),n=VPH.N_,h=dt/n,R=p.R,iz=p.iz,L=p.dn,hv=p.hava?0:1,cal=v.motor&&!v.stop,W=p.W??=Array(4).fill(p.u/p.R),sin=Math.sin(v.h),cos=Math.cos(v.h);
  // yüzey (dış adımda bir kez) ve patlak lastik
  const X=[-iz,iz,-iz,iz],Z=[p.a,p.a,-p.b,-p.b],ys=v===VHC.ak&&!VHC.oto?X.map((x,i)=>VPH.yuzey(v.x+x*cos+Z[i]*sin,v.z+x*sin-Z[i]*cos)):[VPH.Y0,VPH.Y0,VPH.Y0,VPH.Y0];p.ys=ys;
  const mw=ys.map((y,i)=>T.mu*lerp(1,y===VPH.Y1?.56:y===VPH.Y4?.82:.64,yag)*y.m*(p.pat[i]?.62:1));
  // direksiyon: hedef açı + kendiliğinden toplama (ön tekerler gidiş yönüne döner)
  const hz=Math.abs(p.u),en=VPH.enB(T,hz,p.mo_=(mw[0]+mw[1])/2);let hed=g.dir*en;if(hz>4&&p.u>0){const sa=Math.atan2(p.w+p.a*p.r*.35,p.u),q=clamp((Math.abs(sa)-.05)/.12,0,1);hed+=clamp(sa,-.5,.5)*q*(1-.45*Math.abs(g.dir))*.9}hed=clamp(hed,-T.dir,T.dir);
  const hs=(Math.abs(g.dir)>.02?(g.an?2.6:Math.sign(hed-p.dir)!==Math.sign(p.dir)?1.7:1.0):1.35)/(1+hz*.022);/* kolların ivmesi: simit bir anda dönmeye başlamaz, hedefe yumuşak oturur */p.dh=lerp(p.dh||0,clamp((hed-p.dir)*11,-hs,hs),1-Math.exp(-dt*(g.an?26:15)));p.dir=clamp(p.dir+p.dh*dt,-T.dir,T.dir);
  // pedallar: ayak süresi. Klavye freni tam basmaya yaklaşık yarım saniyede ulaşır
  const kg=g.an?14:g.gaz>p.gaz?5:8,kf=g.an?14:g.fren>p.fren?(p.fren<.45?6:1.7):9;p.gaz+=clamp(g.gaz-p.gaz,-dt*kg,dt*kg);p.fren+=clamp(g.fren-p.fren,-dt*kf,dt*kf);p.ef=g.el;
  // vites seçimi
  p.vg=Math.max(0,p.vg-dt);p.vk=(p.vk||0)-dt;if(g.ters&&p.u<.6&&p.vites>0){p.vites=-1;p.vg=.35}else if(!g.ters&&g.gaz>.05&&p.vites<0&&p.u>-.6){p.vites=1;p.vg=.35}
  const io=VPH.oran(T,p),onC=T.cek==='on',ark=T.cek==='arka',cek=onC?(W[0]+W[1])/2:ark?(W[2]+W[3])/2:(W[0]+W[1]+W[2]+W[3])/4,yD=Math.abs(p.u/R*io)*9.5493;
  const deg=k=>{p.vites+=k;p.vg=v.man?.17:k>0?.23:.19;p.vk=k>0?.8:.5;v.olay&&v.olay('vites')};
  if(cal&&p.vites>0&&p.vg<=0){if(v.man){if(v.iste>0&&p.vites<T.vt.length)deg(1);else if(v.iste<0&&p.vites>1&&yD*T.vt[p.vites-2]/T.vt[p.vites-1]<T.kes*.98)deg(-1);v.iste=0}
   else if(p.vk<=0){const yuk=lerp(.40,.885,Math.pow(p.gaz,1.3))*T.kes,ind=lerp(.21,.47,p.gaz)*T.kes,eg=p.egim||0,yan=Math.abs(p.ay)>4.5;if(p.vites<T.vt.length&&yD>yuk&&!yan&&!(eg>.09&&p.gaz>.6&&yD*T.vt[p.vites]/T.vt[p.vites-1]<T.kes*.42))deg(1);else if(p.vites>1&&yD*T.vt[p.vites-2]/T.vt[p.vites-1]<T.kes*.80&&(yD<ind||p.fren>.6&&yD<T.kes*.34))deg(-1)}}
  VPH.suspan(v,dt,T);const eI=p.eI||0,eY=p.eY||0,guc=1-.55*clamp((v.hasar-35)/65,0,1),Tm=T.Tm??=Math.max(...T.T.map(q=>q[1])),rr=T.rol/9.5493,Kc=Tm*1.12/Math.pow(T.kes*.40/9.5493,2),iv=1.0+R*R*3.2,ie=.17+Tm*.0005;
  /* gövdenin düşey ivmesi teker yükünü değiştirir: tepede hafifler, çukurda bastırır */const az=clamp((p.vy-(p.vyo??p.vy))/dt,-9,9);p.vyo=p.vy;p.az=lerp(p.az||0,az,.30);const kv=clamp(1+p.az/gm*.8,.45,1.45);/* emme gecikmesi ve turbo dolumu */p.em=lerp(p.em||0,p.gaz,1-Math.exp(-dt*11));p.bo=lerp(p.bo||0,T.tur?p.em*clamp((p.dev-T.rol)/900,.15,1):1,1-Math.exp(-dt*(T.tur?3.2:30)));const tg=p.em*(T.tur?.66+.34*p.bo:1),B_=p.bl??=[0,0,0,0],td=Math.tan(p.dir),AC_=[Math.atan(td/(1+td*iz/L)),Math.atan(td/(1-td*iz/L)),0,0];
  let we=p.dev/9.5493,Fx=0,Fz=0,kayM=0;p.abs??=[1,1,1,1];p.tcs??=1;const RO=p.ro??=[0,0,0,0];
  for(let s=0;s<n;s++){const u=p.u,w=p.w,r=p.r,au=Math.abs(u),yv=clamp(au/2.4-.35,0,1);
   // yükler: boyuna ve yanal taşınma
   const dX=m*p.ax*T.hcg/L,dY=m*p.ay*T.hcg/(2*iz),No=m*gm*T.on,Na=m*gm*(1-T.on),N=[(No-dX)/2+dY*.60,(No-dX)/2-dY*.60,(Na+dX)/2+dY*.40,(Na+dX)/2-dY*.40].map(q=>Math.max(0,q)*hv*kv),N0=m*gm/4;
   // motor ve aktarma
   const wt=cek*0+(onC?(W[0]+W[1])/2:ark?(W[2]+W[3])/2:(W[0]+W[1]+W[2]+W[3])/4),bag=p.vg<=0&&io&&!v.bitti?1:0,wi=wt*io,dD=we*9.5493;let te=cal?VPH.tork(T,dD)*tg*guc*p.tcs*(dD>T.kes?0:1):0;const sur=cal?(.035+dD/T.kes*.105)*Tm*(1-p.gaz*.8):.2*Tm;if(cal&&dD<T.rol)te+=Math.min(.5*Tm,(rr-we)*3.2);
   let Tc=0,ck=1;if(bag){const or=clamp(wi/Math.max(we,1),-1,1.3),kil=or>.86||T.vt&&p.vites>1&&or>.7,cap=kil?Tm*1.7:Math.min(Tm*1.7,Kc*we*we*(1.05-.55*Math.max(0,or))+(p.gaz>.05?0:0));Tc=clamp((we-wi)*(kil?10:2.2),-Tm*.55,cap);if(p.gaz<.04&&Math.abs(u)<2.6&&Tc>0)Tc=0;ck=kil?1:1+.85*clamp(1-or,0,1)}
   we=Math.max(cal?rr*.55:0,we+(te-(we>rr*1.02?sur:0)-Tc)/ie*h);
   const Ta=Tc*ck*io*.91,pay=onC?[.5,.5,0,0]:ark?[0,0,.5,.5]:[.25,.25,.25,.25],kD=onC?(W[0]-W[1])*9:0,kA=!onC?(W[2]-W[3])*9:0;
   let SX=0,SY=0,MZ=0;
   for(let i=0;i<4;i++){const on=i<2,S=on?Math.sin(AC_[i]):0,C=on?Math.cos(AC_[i]):1,vx=u-r*X[i],vy=w+r*Z[i],vl=C*vx+S*vy,vs=-S*vx+C*vy,e=Math.max(Math.abs(vl),1.4),ka=(W[i]*R-vl)/e,ta=vs/e*yv,a=ka/VPH.KP,b=B_[i]+=(ta/VPH.AP-B_[i])*Math.min(1,h*Math.max(6,Math.abs(vl))/.30),/* yanak esnemesi: yanal kuvvet ~30 cm yuvarlanınca dolar */ro=Math.hypot(a,b),Ni=N[i],F=mw[i]*Ni*(1-.075*(Ni/N0-1))*(on?.95:1.03),f=ro>1e-5?VPH.egri(ro)/ro:2;let fx=F*f*a;const fy=-F*f*b,Cw=F*f*R/(e*VPH.KP);
    const J=1/(iv*(1+(pay[i]?ie*io*io*pay[i]*.5*(bag&&ck<1.02?1:0)/iv:0))+h*R*Cw);let Tt=Ta*pay[i]-(on?(i?-kD:kD):(i===3?-kA:kA));let w1=W[i]+h*(Tt-R*fx)*J;
    // fren: ayak freni ön ağırlıklı, ABS kilitlenmeyi keser; el freni arka tekeri kilitler
    let Tb=p.fren*T.fr*1.42*m*R*(on?.345:.155)*p.abs[i]+(!on&&p.ef?mw[i]*Na*.62*R:0)+ys[i].c*T.crr*Ni*R;if(p.fren>.05&&au>2.2){const kk=(w1*R-vl)/e;p.abs[i]=clamp(p.abs[i]+(kk*Math.sign(vl||1)<-.118?-34:22)*h,.12,1)}else p.abs[i]=1;
    const db=h*Tb*J;w1=Math.abs(w1)<=db?0:w1-Math.sign(w1)*db;fx=clamp(fx+Cw*(w1-W[i]),-F,F);W[i]=w1;RO[i]=ro;
    SX+=C*fx-S*fy;SY+=S*fx+C*fy;MZ+=Z[i]*(S*fx+C*fy)-X[i]*(C*fx-S*fy);if(s===n-1){const q=clamp((ro-1.05)/1.6,0,1)*Math.min(1,Math.hypot(vs,W[i]*R-vl)/2.2)*(Ni>40?1:0);p.kz=p.kz||[0,0,0,0];p.kz[i]=q;kayM=Math.max(kayM,q)}}
   // denge denetimi: arka fazla kayarsa dış ön tekeri frenler gibi toparlar (el freninde ve kapatılınca karışmaz)
   if(!v.espYok&&!p.ef&&u>5&&hv){const ba=Math.atan2(w-p.b*r,u),rh=clamp(u*Math.tan(p.dir)/(L*(1+u*u/420)),-mw[0]*gm/u,mw[0]*gm/u),dr_=r-rh,k=clamp((Math.abs(ba)-.075)/.10,0,1);p.esp=k*(dr_*r>0?1:.25);MZ-=clamp(dr_*p.Iz*7+ba*-1*p.Iz*9,-m*gm*.42*iz,m*gm*.42*iz)*p.esp;SX-=p.esp*m*1.3}else p.esp=0;
   if(p.gaz>.1&&!v.tcsYok){const kk=(wt*R-u)/Math.max(au,1.4)*Math.sign(io||1);p.tcs=clamp(p.tcs+(kk>.16?-9:4)*h,.22,1)}else p.tcs=1;
   const sr=.5*VPH.RO*T.cda*u*au,ax=(SX-sr)/m-gm*eI*hv-(p.gaz<.04&&au<2.6&&au>.05?Math.sign(u)*.7*hv:0),ay=SY/m-gm*eY*hv*yv;
   // çok yavaşta geometrik dönüş, hızlandıkça kuvvet modeli
   const rg=u*Math.tan(p.dir)/L;p.u+=(ax+w*r*yv)*h;const w2=p.w+(ay-u*r)*h,r2=p.r+MZ/p.Iz*h;p.w=lerp(rg*p.b,w2,yv);p.r=lerp(rg,r2,yv);p.ax+=(SX/m-p.ax)*Math.min(1,h*11);p.ay+=(lerp(u*p.r,SY/m,yv)-p.ay)*Math.min(1,h*9);
   if((p.fren>.05||p.ef||p.gaz<.03&&Math.abs(p.u)<.35)&&hv&&Math.abs(p.u)<.18&&Math.abs(eI)*gm<T.fr){p.u=0;p.w*=.5;if(Math.abs(p.w)<.05)p.w=0;p.r*=.4;W.fill(0)}
   v.h+=p.r*h;const S_=Math.sin(v.h),C_=Math.cos(v.h);Fx+=(S_*p.u+C_*p.w)*h;Fz+=(-C_*p.u+S_*p.w)*h}
  if(!cal)we*=Math.exp(-dt*3);p.dev=we*9.5493;p.wOn=(W[0]+W[1])/2;p.wAr=(W[2]+W[3])/2;p.donOn=(p.donOn-p.wOn*dt)%6.28319;p.donAr=(p.donAr-p.wAr*dt)%6.28319;p.sO=Math.max(RO[0],RO[1])>1.15?1:0;p.sA=Math.max(RO[2],RO[3])>1.15?1:0;p.kay+=(kayM*hv*(yag?.55:1)-p.kay)*Math.min(1,dt*12);
  if(cal){const y=T.tuk/100/1000*Math.abs(p.u)*dt*(.5+p.gaz*1.5)+dt*.00018;v.yakit=Math.max(0,v.yakit-y);if(!v.yakit){v.motor=0;v.olay&&v.olay('yakit')}}
  return[Fx,Fz]}});
{const eski=VPH.adim;VPH.adim=(v,g,dt)=>VPH.TIP[v.tip].iki?eski(v,g,dt):VPH.oto(v,g,dt)}
/* oyun ayarı: Trabzon'un dik yokuşları için motorlar fabrika değerinden biraz güçlü (v73: ölçülü kalkış) */
{for(const t of['suv','ticari','minibus'])VPH.TIP[t].tur=1;const K={hatch:1.42,sedan:1.42,suv:1.25,ticari:1.42,minibus:1.38,scooter:1.35};for(const t in K){const T=VPH.TIP[t];T.T=T.T.map(([d,n])=>[d,n*K[t]]);T.P=Math.round(T.P*K[t])}}
