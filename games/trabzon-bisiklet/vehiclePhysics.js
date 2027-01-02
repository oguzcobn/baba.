'use strict';
/* ==== Araç fiziği (SI birimleri: m, kg, N, N·m, rad/sn) ====
   Otomobil: motor tork eğrisi → vites → çekiş tekeri → lastik tutuş çemberi; ön/arka yanal kuvvet kayma açısından (Pacejka biçimi);
   ağırlık transferi, dört köşede yay-sönüm, yokuş, sürüklenme (hızın karesi), yuvarlanma direnci, ıslak zemin.
   Motosiklet: aynı boyuna model; dönüş yatış açısından (tan φ = v·ω/g). Tekne: itme, dümen, su direnci; gövde altı noktada örneklenen dalgayı yay-sönümle izler.
   Dış adım 1/60 sn, düzlem denklemleri içinde 4 alt adım. Araç ekseni: ileri = [sin h, -cos h], sağ = [cos h, sin h]. */
const VPH={G:9.81,RO:1.204,DT:1/60,ALT:4,
 /* m kütle, P en yüksek güç (kW, bilgi), T tork eğrisi [d/dk, N·m], vt vites oranları, son son dişli, cek: çekiş ('on'|'arka'), hcg ağırlık merkezi yüksekliği, on: ön aksa düşen pay, C B: lastik, mu: kuru tutuş, cda, crr, fr: en yüksek fren ivmesi, dir: en büyük teker açısı, depo L, tuk: L/100 km eşdeğeri, sar: yay frekansı (Hz) */
 TIP:{
 sedan:{ad:'Sedan',m:1240,P:81,T:[[800,95],[1600,128],[2600,146],[4000,150],[5200,142],[6300,112]],vt:[3.55,1.95,1.28,.95,.76],son:4.07,geri:3.4,cek:'on',hcg:.53,on:.61,mu:.96,cda:.66,crr:.013,fr:8.6,dir:.60,depo:47,tuk:6.4,sar:1.35,rol:850,kes:6300},
 hatch:{ad:'Hatchback',m:1070,P:59,T:[[800,78],[1600,102],[2600,116],[3800,121],[5000,112],[6200,88]],vt:[3.73,2.05,1.39,1.03,.80],son:4.36,geri:3.5,cek:'on',hcg:.54,on:.62,mu:.94,cda:.65,crr:.013,fr:8.4,dir:.62,depo:42,tuk:5.8,sar:1.4,rol:860,kes:6200},
 suv:{ad:'Arazi tipi',m:1520,P:96,T:[[800,150],[1500,225],[2200,280],[3000,276],[3900,232],[4700,160]],vt:[3.78,2.12,1.36,.97,.76],son:3.95,geri:3.6,cek:'dort',hcg:.66,on:.57,mu:.92,cda:.84,crr:.015,fr:8.0,dir:.58,depo:55,tuk:7.6,sar:1.3,rol:800,kes:4700},
 ticari:{ad:'Hafif ticari',m:1390,P:66,T:[[800,130],[1500,190],[2100,208],[2900,196],[3800,158],[4500,112]],vt:[3.91,2.24,1.44,1.03,.77],son:4.0,geri:3.8,cek:'on',hcg:.68,on:.58,mu:.88,cda:.92,crr:.015,fr:7.5,dir:.60,depo:50,tuk:6.6,sar:1.45,rol:800,kes:4500},
 minibus:{ad:'Dolmuş',m:2650,P:96,T:[[700,210],[1400,300],[2200,318],[3000,290],[3700,220]],vt:[4.7,2.5,1.5,1.0,.78],son:4.1,geri:4.4,cek:'arka',hcg:.88,on:.45,mu:.84,cda:1.9,crr:.016,fr:6.8,dir:.62,depo:70,tuk:10.5,sar:1.4,rol:750,kes:3700},
 scooter:{ad:'Scooter',iki:1,m:128,P:9,T:[[1600,7],[3500,9.6],[5500,11.2],[7000,11],[8600,8.4]],vt:[2.6],son:7.6,geri:0,cvt:1,cek:'arka',hcg:.62,on:.42,mu:.92,cda:.52,crr:.018,fr:7.4,dir:.62,depo:6,tuk:2.4,sar:1.9,rol:1650,kes:8600,W:.32,L:1.86,wf:-.62,wr:.62,r:.275},
 taka:{ad:'Taka',tekne:1,m:4200,P:30,it:5200,geriIt:2300,depo:90,rol:650,kes:2200}},
 /* aracın yeni fizik durumu */
 yeni(tip,x,z,h){const T=VPH.TIP[tip],A=ARC[tip],o={u:0,w:0,r:0,vites:1,vg:0,dev:0,gaz:0,fren:0,dir:0,ef:0,wOn:0,wAr:0,donOn:0,donAr:0,ax:0,ay:0,y:T.tekne?0:ground(x,z),vy:0,pit:0,rol:0,vp:0,vr:0,sus:[0,0,0,0],kay:0,yat:0,hava:0,uy:0,pat:[0,0,0,0]};
  o.a=T.tekne?0:Math.abs(A?.wf??T.wf);o.b=T.tekne?0:(A?.wr??T.wr);o.dn=o.a+o.b;o.R=A?.r??T.r;o.iz=A?A.W-.115:0;o.Iz=T.m*(o.dn*o.dn)*.26||1;return o},
 tork(T,d){const E=T.T;if(d<=E[0][0])return E[0][1];for(let i=1;i<E.length;i++)if(d<=E[i][0])return lerp(E[i-1][1],E[i][1],(d-E[i-1][0])/(E[i][0]-E[i-1][0]));return Math.max(0,E.at(-1)[1]*(1-(d-E.at(-1)[0])/260))},
 tutus(T,p,yag){return T.mu*(yag?.64:1)},
 oran(T,p){if(p.vites<0)return-T.geri*T.son;if(!p.vites)return 0;if(T.cvt){const k=clamp((Math.abs(p.u)-3)/19,0,1);return lerp(T.vt[0],T.vt[0]*.36,k)*T.son}return T.vt[p.vites-1]*T.son},
 /* ---- otomobil / motosiklet: bir dış adım. g = {gaz 0..1, fren 0..1, el 0..1, dir -1..1, ters}, q = {x,z,h}; yer(x,z) zemin kotu ---- */
 adim(v,g,dt){const T=VPH.TIP[v.tip],p=v.p,q=v,gm=VPH.G,yag=typeof G_!=='undefined'&&G_.wet?G_.wet.value:(skyI===3?1:0),m=T.m+(v.yuk||0),n=VPH.ALT,h=dt/n;
  // yüzey algısı (motosiklette ön/arka teker altındaki gerçek zemin: asfalt, taş, çimen, toprak, çamur)
  let yMu=1,yCrr=1;
  if(T.iki){const s_=Math.sin(q.h),c_=Math.cos(q.h),y0={m:1,c:1,p:.0022},ysO=typeof VPH.yuzey==='function'?VPH.yuzey(q.x+s_*p.a,q.z-c_*p.a):y0,ysA=typeof VPH.yuzey==='function'?VPH.yuzey(q.x-s_*p.b,q.z+c_*p.b):y0;p.ys=[ysO,ysO,ysA,ysA];yMu=lerp(ysO.m,ysA.m,.58);yCrr=(ysO.c+ysA.c)*.5}
  const mu=T.mu*lerp(1,.64,yag)*yMu*(p.pat.some(Boolean)?.78:1);
  // direksiyon: motosiklette yavaşta çevik gidon, hızlandıkça yumuşak yatış denetimi
  const hz=Math.abs(p.u),enB=T.iki?T.dir/(1+hz*hz*.009+hz*.022):T.dir/(1+hz*hz*.0105+hz*.028),hed=g.dir*enB,dh=(Math.abs(g.dir)>.02?(T.iki?2.4:1.9):(T.iki?3.8:3.1))/(1+hz*.028)*dt;p.dir+=clamp(hed-p.dir,-dh,dh);
  // sürücünün pedalları/gaz kolu: ani değil, akıcı tepki
  p.gaz+=clamp(g.gaz-p.gaz,-dt*7.5,dt*(T.iki?5.2:4.5));p.fren+=clamp(g.fren-p.fren,-dt*9.5,dt*(T.iki?6.8:6));p.ef=g.el;
  // vites: ileri/geri dururken değişir; ileride devre ve gaza göre otomatik
  p.vg=Math.max(0,p.vg-dt);const cal=v.motor&&!v.stop;
  if(g.ters&&p.u<.6&&p.vites>0&&T.geri){p.vites=-1;p.vg=.35}else if(!g.ters&&g.gaz>.05&&p.vites<0&&p.u>-.6){p.vites=1;p.vg=.35}
  const io=VPH.oran(T,p),wT=T.cek==='on'?p.wOn:p.wAr,dt_=Math.abs(wT*io)*9.5493,kav=clamp(1500+1500*p.gaz,T.rol,T.kes*.62);
  if(!T.cvt&&p.vites>0&&p.vg<=0&&cal&&(p.vk=(p.vk||0)-dt)<=0){const dt_=Math.abs(p.u/p.R*io)*9.5493,yuk=lerp(.40,.93,Math.pow(p.gaz,1.3))*T.kes,ind=lerp(.22,.46,p.gaz)*T.kes,egm=p.egim||0,on=p.vites<T.vt.length&&dt_>yuk&&!(egm>.09&&p.gaz>.6&&dt_*T.vt[p.vites]/T.vt[p.vites-1]<T.kes*.42);if(on){p.vites++;p.vg=.32;p.vk=.9;v.olay&&v.olay('vites')}else if(p.vites>1&&dt_*T.vt[p.vites-2]/T.vt[p.vites-1]<T.kes*.80&&dt_<ind){p.vites--;p.vg=.26;p.vk=.6;v.olay&&v.olay('vites')}}
  // motor devri: debriyaj kalkışta kayar
  const hd=!cal?0:p.vg>0?lerp(p.dev,Math.max(T.rol,dt_),.35):p.gaz>.03?Math.max(dt_,T.cvt?lerp(T.rol,T.kes*.72,p.gaz):kav*Math.min(1,.45+p.gaz)):Math.max(T.rol,dt_);p.dev+=(Math.min(hd,T.kes*1.03)-p.dev)*Math.min(1,dt*(hd>p.dev?11:7));
  // zemin: teker noktalarının kotu (dış adımda bir kez)
  VPH.suspan(v,dt,T);const s=Math.sin(q.h),c=Math.cos(q.h),eI=p.eI||0,eY=p.eY||0,hv=p.hava?0:1;
  let Fx=0,Fz=0;const guc=1-.55*clamp((v.hasar-35)/65,0,1);
  for(let i=0;i<n;i++){const u=p.u,w=p.w,r=p.r,au=Math.abs(u),yv=clamp(au/2.6-.25,0,1);// yv: 0 düşük hız geometrisi, 1 kuvvet modeli
   // dikey yükler: durağan + boyuna transfer; aerodinamik kaldırma yok sayılır
   const dN=m*p.ax*T.hcg/p.dn,No=Math.max(60,m*gm*T.on-dN)*hv,Na=Math.max(60,m*gm*(1-T.on)+dN)*hv;
   // çekiş
   const io_=p.vg>0||!cal||v.bitti?0:io,te=VPH.tork(T,p.dev)*p.gaz*guc*(p.dev>T.kes?0:1),mf=cal&&p.vg<=0&&io?-(.045*T.T[2][1]+p.dev*.0042*T.T[2][1]/60)*(1-p.gaz)*Math.min(1,au/3)*Math.sign(u*io||1):0;
   let Fc=(te*Math.abs(io_)*.90*Math.sign(io_||1)+mf*Math.abs(io)*Math.sign(io||1))/p.R;if(io_<0&&te)Fc=-Math.abs(te*io_)*.90/p.R;
   const PO=T.cek==='on'?1:T.cek==='arka'?0:.5;let Fco=Fc*PO,Fca=Fc*(1-PO);
   // fren: ön/arka dağılım; ABS tutuş sınırında
   const fb=p.fren*T.fr*m*Math.min(1,au*4),yn=Math.sign(u);let Fbo=fb*.66,Fba=fb*.34+(p.ef?Math.min(1,au*4)*Na*mu*.92:0);
   let To=Fco-yn*Fbo,Ta=Fca-yn*Fba;const Mo=mu*No,Ma=mu*Na*(p.ef?.86:1);
   p.sO=Math.abs(To)>Mo*.985?1:0;p.sA=Math.abs(Ta)>Ma*.985?1:0;To=clamp(To,-Mo*.985,Mo*.985);Ta=clamp(Ta,-Ma*.985,Ma*.985);
   // yanal kuvvet: kayma açısı → sihirli formül, tutuş çemberinde kalan pay
   const uk=Math.max(au,1.2),d=p.dir*(u<0?-1:1),ao=Math.atan2(w+p.a*r*Math.sign(u||1),uk)-d,aa=Math.atan2(w-p.b*r*Math.sign(u||1),uk),mf_=a=>Math.sin(1.42*Math.atan(9.5*a));let Yo=-mf_(ao)*Math.sqrt(Math.max(.02,Mo*Mo-To*To)),Ya=-mf_(aa)*Math.sqrt(Math.max(.02,Ma*Ma-Ta*Ta))*(p.ef?.55:1);
   const cd=Math.cos(p.dir),sd=Math.sin(p.dir),dr=.5*VPH.RO*T.cda*u*au+T.crr*yCrr*m*gm*clamp(u*2,-1,1);
   const ax=(To*cd-Yo*sd*yn*0-Math.abs(Yo*sd)*yn+Ta-dr)/m-gm*eI*hv,ay=(Yo*cd+Ya)/m-gm*eY*hv*yv;
   if(T.iki||yv<1){// geometrik dönüş: yavaşta otomobil, her hızda motosiklet
    const rg=T.iki?VPH.yatis(v,T,g,h,mu):u*Math.tan(p.dir)/p.dn,wg=T.iki?0:rg*p.b;p.u+=ax*h;const k=T.iki?0:yv;p.w=lerp(wg,p.w+(ay-u*r)*h,k);p.r=lerp(rg,p.r+((p.a*Yo*cd-p.b*Ya)/p.Iz)*Math.sign(u||1)*h,k);p.ay+=((u*p.r)-p.ay)*Math.min(1,h*10)}
   else{p.u+=(ax+w*r)*h;p.w+=(ay-u*r)*h;p.r+=(p.a*Yo*cd-p.b*Ya)/p.Iz*Math.sign(u||1)*h;p.ay+=((Yo*cd+Ya)/m-p.ay)*Math.min(1,h*10)}
   p.ax+=((To*cd+Ta)/m-p.ax)*Math.min(1,h*10);
   // duruş: fren ya da motor freni aracı tutar; eller serbestken yokuşta kaymaz (otomatik el freni)
   const tut=(p.fren>.05||p.ef||p.gaz<.03&&Math.abs(p.u)<.35)&&hv;if(tut&&Math.abs(p.u)<.16&&Math.abs(eI)*gm<T.fr){p.u=0;p.w*=.5;if(Math.abs(p.w)<.05)p.w=0;p.r*=.4}
   // dönerek ilerleme
   q.h+=p.r*h;const S_=Math.sin(q.h),C_=Math.cos(q.h);Fx+=(S_*p.u+C_*p.w)*h;Fz+=(-C_*p.u+S_*p.w)*h}
  // tekerlerin açısal hızı: tutunuyorsa yol hızı, patinajda motora, kilitte sıfıra yaklaşır
  const pat=(f)=>f?(p.gaz>.2&&p.fren<.1?p.u/p.R+Math.sign(io||1)*Math.min(26,p.gaz*30):p.u/p.R*.35):p.u/p.R,cO=T.cek!=='arka';p.wOn+=((cO||p.fren>.1?pat(p.sO):p.u/p.R)-p.wOn)*Math.min(1,dt*16);p.wAr+=((p.ef&&Math.abs(p.u)>.5?0:(T.cek!=='on'||p.fren>.1)?pat(p.sA):p.u/p.R)-p.wAr)*Math.min(1,dt*16);p.donOn=(p.donOn-p.wOn*dt)%6.28319;p.donAr=(p.donAr-p.wAr*dt)%6.28319;
  const ka=Math.abs(p.w-p.r*p.b)*(yag>.3?.5:1),kz=(p.sO&&(p.fren>.3||p.gaz>.4&&cO)||p.sA&&(p.ef||p.gaz>.4&&!cO))&&Math.abs(p.u)>1.5?1:0;p.kay+=(clamp((ka-1.1)*.5+kz*.55,0,1)*hv-p.kay)*Math.min(1,dt*9);
  if(T.iki){const kO=p.sO&&p.fren>.25&&hz>2?.85:0,kA=(p.sA&&(p.gaz>.35||p.fren>.3)&&hz>1.2)?.9:0;p.kz=[kO,kO,kA,kA]}
  if(cal){const y=T.tuk/100/1000*Math.abs(p.u)*dt*(.5+p.gaz*1.5)+dt*.00018*(T.iki?.3:1);v.yakit=Math.max(0,v.yakit-y);if(!v.yakit){v.motor=0;v.olay&&v.olay('yakit')}}
  return[Fx,Fz]},
 /* motosiklet yatışı: hızla artan jiroskopik denge, viraj başlangıcında doğal ters gidon (counter-steer), yavaşta gidon çevikliği ve yere inen ayaklar */
 yatis(v,T,g,h,mu){const p=v.p,u=p.u,au=Math.abs(u),enY=Math.min(.68,Math.atan(mu*.86)),rG=u*Math.tan(p.dir)/p.dn;
  // hedef yatış: hızlandıkça doğrudan sürücü girişinden gelen yanal yatış + geometrik viraj eğimi
  const kH=sm(1.5,5.5,au),gLean=clamp(g.dir*enY*(.35+.65*sm(3.5,14,au)),-enY,enY),is=lerp(clamp(Math.atan(u*rG/VPH.G),-enY*.6,enY*.6),clamp(lerp(Math.atan(u*rG/VPH.G),gLean,.58),-enY,enY),kH);
  // hız arttıkça jiroskopik ataletle daha pürüzsüz, tok yatış sönümü
  p.vy_=p.vy_||0;const kp=lerp(32,20,sm(5,22,au)),kd=lerp(9.2,7.6,sm(5,22,au)),a=(is-p.yat)*kp-p.vy_*kd;p.vy_+=a*h;p.yat=clamp(p.yat+p.vy_*h,-enY,enY);
  // viraj başlangıcında hissedilen anlık ters-gidon (counter-steer) seğirmesi
  const csH=kH*clamp(-p.vy_*.095,-.11,.11);p.cs_=(p.cs_||0)+(csH-(p.cs_||0))*Math.min(1,h*18);
  const rY=au>.6?VPH.G*Math.tan(p.yat)/u:0,k=sm(1.8,4.6,au);
  // ayaklar: yavaşlarken/dururken sol ayak yere iner, tam duruşta sağ ayak da hafifçe destek verir
  const solH=(au<2.1||(au<3.2&&p.fren>.25))?1:0,sagH=(au<.22&&p.gaz<.05)?1:0;
  p.ayakY=(p.ayakY||0)+(solH-(p.ayakY||0))*Math.min(1,h*6.5);
  p.ayakR=(p.ayakR||0)+(sagH-(p.ayakR||0))*Math.min(1,h*5.5);
  return lerp(clamp(rG,-1.75,1.75),clamp(rY,-1.95,1.95),k)},
 /* dört köşe (motosiklette iki) yay-sönüm: gövde düzlemi zemine yapışık değil, izler; boşlukta serbest düşer */
 suspan(v,dt,T){const p=v.p,s=Math.sin(v.h),c=Math.cos(v.h),Y=(X,Z)=>{const x=v.x+X*c-Z*s,z=v.z+X*s+Z*c;return ground(x,z,p.y+1.1)},iz=p.iz;let y;if(T.iki)y=[Y(0,-p.a),Y(0,-p.a),Y(0,p.b),Y(0,p.b)];else y=[Y(-iz,-p.a),Y(iz,-p.a),Y(-iz,p.b),Y(iz,p.b)];
  if(!p.kur){p.kur=1;p.y=(y[0]+y[1]+y[2]+y[3])/4;p.gy=y.slice()}
  // yüzey pürüzü: asfalt 2 mm, parke 6 mm, çimen ve toprak 2 cm, çamur 3 cm (motosiklette de çalışır)
  if(p.ys){const q=(p.yo=(p.yo||0)+Math.abs(p.u)*dt),pk=T.iki?.75:1;for(let i=0;i<4;i++){const e=q+(i<2?0:-p.dn),t=i&1?3.7:0;y[i]+=p.ys[i].p*pk*(Math.sin(e*1.9+t)+.7*Math.sin(e*4.3+t*2)+.5*Math.sin(e*9.1+t*3))*Math.min(1,Math.abs(p.u)/2)}}
  // tek örnekte 35 cm'den büyük kot sıçraması (duvar dibi, köprü kenarı) tekere işlemez
  for(let i=0;i<4;i++){if(Math.abs(y[i]-p.gy[i])>.55&&!p.hava)y[i]=p.gy[i]+clamp(y[i]-p.gy[i],-.55,.18);p.gy[i]=y[i]}
  const on=(y[0]+y[1])/2,ar=(y[2]+y[3])/2,sl=(y[0]+y[2])/2,sg=(y[1]+y[3])/2,hY=(on*p.b+ar*p.a)/p.dn,hP=Math.atan2(on-ar,p.dn),hR=T.iki?0:Math.atan2(sg-sl,iz*2);p.egim=hP;p.eI=Math.sin(hP);p.eY=T.iki?0:-Math.sin(hR)*-1;
  // ağırlık transferi gövdeyi başa/kıça ve dışa yatırır (motosiklette frende ön çatal dalması belirgin)
  const w=T.sar*6.2832,z_=T.iki?.46:.42,yumP=T.iki?(p.ax<0?.038:.026):.0098*T.hcg/.55,yumR=.0150*T.hcg/.55;p.vy+=(-VPH.G+(p.y<=hY+.10?(hY+VPH.G/(w*w)-p.y)*w*w-2*z_*w*(p.vy-(p.hy===undefined?0:clamp((hY-p.hy)/dt,-6,6))):0))*dt;p.hy=hY;p.y+=p.vy*dt;if(p.y<hY-.09){p.y=hY-.09;if(p.vy<0){if(p.vy<-3.2)v.olay&&v.olay('dip',-p.vy);p.vy*=-.12}}p.hava=p.y>hY+.10?1:0;
  /* gövde ağır ağır yaylanır: fren ve virajda bir kez salınıp oturur */const kP=w*w*(T.iki?1.32:.86),cP=2*(T.iki?.44:.31)*w*1.0;p.vp+=((hP+clamp(p.ax,-9,9)*yumP-p.pit)*(p.hava?0:kP)-(p.vp)*(p.hava?.4:cP))*dt;p.pit+=p.vp*dt;p.vr+=((hR+clamp(p.ay,-9,9)*-yumR*-1-p.rol)*(p.hava?0:kP)-p.vr*(p.hava?.4:cP))*dt;p.rol+=p.vr*dt;
  if(T.iki){const fdH=clamp(-p.ax*.0075,-.022,.050);p.forkDive=(p.forkDive||0)+(fdH-(p.forkDive||0))*Math.min(1,dt*14)}
  // tekerlerin gövdeye göre yeri
  const KS=[[-1,-1],[1,-1],[-1,1],[1,1]];for(let i=0;i<4;i++){const X=KS[i][0]*iz,Z=KS[i][1]<0?-p.a:p.b,g=p.y+X*Math.sin(p.rol)-Z*Math.sin(p.pit);p.sus[i]=clamp(y[i]-g,-.13,.11)}},
 /* ---- gövde çarpması: temas noktası, yüzey normali (araçtan dışa itme yönü), karşı kütle (Infinity = duvar). Döner: şiddet (m/sn) ---- */
 vur(v,nx,nz,cx,cz,mK=Infinity,vx=0,vz=0){const p=v.p,T=VPH.TIP[v.tip],m=T.m+(v.yuk||0),s=Math.sin(v.h),c=Math.cos(v.h),X=cx-v.x,Z=cz-v.z,gx=s*p.u+c*p.w-p.r*Z,gz=-c*p.u+s*p.w+p.r*X,vn=(gx-vx)*nx+(gz-vz)*nz;if(vn>=0)return 0;const kr=X*nz-Z*nx,im=1/m+(mK===Infinity?0:1/mK)+kr*kr/p.Iz,es=.05+.27*Math.exp(vn*.35),J=-(1+es)*vn/im,tx=-nz,tz=nx,vt=(gx-vx)*tx+(gz-vz)*tz,Jt=clamp(-vt/im*.5,-J*.35,J*.35);const ix=nx*J+tx*Jt,iz=nz*J+tz*Jt;p.u+=(s*ix-c*iz)/m;p.w+=(c*ix+s*iz)/m;p.r=clamp(p.r+(X*iz-Z*ix)/p.Iz,-5,5);v.sonJ=J;return-vn},
 /* ---- tekne ---- */
 NOK:[[0,-.42],[-.36,-.14],[.36,-.14],[-.36,.24],[.36,.24],[0,.42]],
 tekne(v,g,dt){const T=VPH.TIP.taka,p=v.p,m=T.m,n=VPH.ALT,h=dt/n,L=v.L,B=v.B,s0=Math.sin(v.h),c0=Math.cos(v.h);p.gaz+=clamp((v.motor?g.gaz-g.geri:0)-p.gaz,-dt*1.4,dt*1.0);p.dir+=clamp(g.dir*.62-p.dir,-dt*1.3,dt*1.3);const hD=v.motor?T.rol+(T.kes-T.rol)*Math.abs(p.gaz):0;p.dev+=(hD-p.dev)*Math.min(1,dt*2.2);
  let X=0,Z=0;for(let i=0;i<n;i++){const u=p.u,w=p.w,it=p.gaz>0?p.gaz*T.it:p.gaz*T.geriIt,Fx=it-(95*u+210*u*Math.abs(u)),Fy=-(900*w+2600*w*Math.abs(w)),ak=u+Math.max(0,p.gaz)*2.2;p.u+=(Fx/m+w*p.r)*h;p.w+=(Fy/m-u*p.r)*h;const M=p.dir*ak*Math.abs(ak)*560-p.r*(9800+5200*Math.abs(u))-w*u*420;p.r+=M/(m*L*L*.085)*h;v.h+=p.r*h;const s=Math.sin(v.h),c=Math.cos(v.h);X+=(s*p.u+c*p.w)*h;Z+=(-c*p.u+s*p.w)*h}
  // dalga: gövdenin altı noktası; her biri kendi batmasına göre kaldırır → yükselme, baş-kıç ve yalpa ayrı ayrı salınır
  const t=clock,sk=1-.9*sakin(v.x,v.z);if(!p.kur){p.kur=1;p.y=SY0}let F=0,My=0,Mr=0;const W=[];for(const[bx_,bz]of VPH.NOK){const lx=bx_*B,lz=bz*L,x=v.x+lx*c0-lz*s0,z=v.z+lx*s0+lz*c0,y=SY0+dalgaY(x,z,t,sk),g_=p.y+lx*Math.sin(p.rol)-lz*Math.sin(p.pit),bat=clamp(y-g_+.42,0,.95);W.push(y);const f=bat/.42*VPH.G/6;F+=f;My+=-lz*f;Mr+=lx*f}
  p.vy+=(F-VPH.G-p.vy*2.6)*dt;p.y+=p.vy*dt;p.vp+=(My/(L*L*.075)-p.vp*2.1+(p.ax_||0)*.05)*dt;p.pit=clamp(p.pit+p.vp*dt,-.32,.32);p.vr+=(Mr/(B*B*.20)-p.vr*1.5+p.u*p.r*.16)*dt;p.rol=clamp(p.rol+p.vr*dt,-.38,.38);p.su=W;
  if(v.motor){v.yakit=Math.max(0,v.yakit-dt*(.0006+.0032*Math.abs(p.gaz)));if(!v.yakit)v.motor=0}return[X,Z]}};
