'use strict';
/* ==== Trafikten araba alma (akıcı sürücü indirme) ====
   4 aşamalı kesintisiz iskelet koreografisi:
   1) Kapı kolunu kavrayıp kapıyı savurarak açma
   2) Kabine eğilip iki elle sürücünün omzunu/yakasını kavrama
   3) Gövde dönüşü ve ağırlık aktarımıyla sürücüyü eşikten dışarı çekip sendeletme
   4) Açık kapıdan beklemeden doğrudan sürücü koltuğuna geçip motoru çalıştırma. */
const GSP={c:null,o:null,dol:0,t:0,is:null,T:1.90,
 yer(c,X=-1.25,Z=.1){const C=Math.cos(c.hh),s=Math.sin(c.hh);return[c.gx+X*C-Z*s,c.gz+X*s+Z*C]},
 ara(){GSP.c=null;if(S.mode!=='ride'||!OYN.yaya()||VHC.ak||GSP.is||KVG.a)return;let m=3.1;for(const o of[cars,dol])for(const c of o.a){if(!c.r||c.gx===undefined||c.npc)continue;const dx=c.gx-S.x,dz=c.gz-S.z;if(Math.abs(dx)>6||Math.abs(dz)>6||(c.cv||0)>4.5)continue;const C=Math.cos(c.hh),s=Math.sin(c.hh),u=Math.abs(-dx*C-dz*s)-.95,w=Math.abs(dx*s-dz*C)-c.L/2,d=Math.hypot(Math.max(0,u),Math.max(0,w));if(d<m){m=d;GSP.c=c;GSP.dol=o===dol}}if(m>2.1)GSP.c=null},
 oge(){const c=GSP.c;if(!c||!c.r)return null;return GSP.o??={id:'gasp',tur:'otomobil',ad:'Araba',p:()=>{const c=GSP.c;if(!c)return[1e9,0,0];const dx=S.x-c.gx,dz=S.z-c.gz,C=Math.cos(c.hh),s=Math.sin(c.hh),u=clamp(dx*C+dz*s,-.9,.9),w=clamp(-dx*s+dz*C,-c.L/2,c.L/2),x=c.gx+u*C-w*s,z=c.gz+u*s+w*C;return[x,S.y+.8,z]},yo:.8,m:2.3,yf:2,uz:1,on:.18,ey:()=>[{ad:GSP.dol?'Dolmuşu al, şoförü indir':'Arabayı al, sürücüyü indir',yap:()=>GSP.al()}]}},
 al(){const c=GSP.c,dl=GSP.dol;if(!c||!c.r||!OYN.yerde()||GSP.is)return;c.cv=0;const v=HSR.canla(c,dl);if(!v)return;GSP.c=null;VHC.modele(v);v.sv={x:0,z:0,r:0,t:0};v.sin=0;v.gasp=1;v.erisim='yok';v.durum='LOCKED';
  const q=VHC.kapiYer(v,-1);if(!q){toast('Kapı açılmıyor','Sürücü kapısının önü kapalı.');v.erisim='calinti';v.durum='PARKED';return}
  q.h=v.h+1.5708;q.yol=VHC.dolas(v,-1,q);
  const ic=v.M?.ic,sx=ic?.sx||.42,hz=ic?.hz||.18,hy=ic?.hy||.62;
  const G=GSP.is={v,q,t:0,n:null,a:0,sx,hz,hy,s:0,d:0,p0:[q.x,q.z]};
  q.bit=()=>{if(GSP.is!==G)return;G.a=1;G.t=0;G.p0=[S.x,S.z];OYN.gec('BEKLE');
   OYN.eylem('dur',{tam:1,T:GSP.T,gec:.20,poz:(o,f,dt)=>GSP.oynPoz(G,o,f,dt),bit:()=>{if(GSP.is===G)GSP.bitir(1)}})};
  if(!OYN.yakla(q)){GSP.is=null;v.erisim='calinti';v.durum='PARKED'}else GSP.surucu(v)},
 /* sürücü: kabin içine oturtulur ve canlı iskeletle tepki verir */
 surucu(v){let p=null,m=-1;for(const c of per.a){if(!c.r||c.npc||c.sl)continue;const d=Math.hypot(c.x-S.x,c.z-S.z);if(d>m){m=d;p=c}}if(!p)return;const G=GSP.is,w=v.w(-G.sx,G.hz);p.jx=w[0]-p.x;p.jz=w[2]-p.z;const n=SLH.kisiYap(p);if(!n)return;
  n.x=w[0];n.z=w[2];n.y=v.p.y;n.h=v.h;n.git=null;n.kork=1;n.gspG=1;n.gecis(.18);
  n.isl=(o,dt)=>GSP.surPoz(G,n,o,dt);G.n=n},
 /* oyuncunun 4 aşamalı akıcı çekme koreografisi */
 oynPoz(G,o,f,dt){const v=G.v,t=f*GSP.T,q=G.q,n=G.n;
  // konum: kapı açılırken hafif geri çekil, uzanırken eşiğe sokul, çekerken yana/geriye adım aç, sonunda kapı ağzına hizalan
  const wAc=sm(.12,.42,t)*(1-sm(.46,.68,t)),wUz=sm(.46,.82,t)*(1-sm(.92,1.16,t)),wCk=sm(.92,1.44,t)*(1-sm(1.56,1.88,t)),wGr=sm(1.50,1.90,t);
  const locX=-v.W-.42-.14*wAc+.10*wUz-.26*wCk,locZ=.50-.06*wUz+.24*wCk+(.52-.50)*wGr;
  const wp=v.w(locX,locZ);S.x=lerp(G.p0[0],wp[0],sm(0,.18,t));S.z=lerp(G.p0[1],wp[2],sm(0,.18,t));S.y=ground(S.x,S.z,v.p.y+1);
  // bakış yönü: kapıya dönük → çekişte dışa/geriye savrulan gövde → giriş için araç yönüne yumuşak hizalanma
  const hedH=v.h+1.5708-.36*wCk-1.35*wGr;const dh=Math.atan2(Math.sin(hedH-S.h),Math.cos(hedH-S.h));S.h+=dh*Math.min(1,dt*11);
  ANI.ornek(o,'dur',OYN.sn/ANI.k.dur.T);
  // gövde eğimi, bükülmesi ve dizlerden güç alma
  const eg=sm(.46,.82,t)*(1-sm(1.06,1.48,t)),bk=sm(.88,1.38,t)*(1-sm(1.56,1.88,t));
  const pitch=-.12*wAc-.36*eg+.16*bk-.08*wGr,yaw=-.18*wAc+.24*eg-.56*bk+.22*wGr,roll=.08*eg-.14*bk;
  o.pel.y-=.035*wAc+.075*eg+.055*bk;o.pel.z+=-.04*eg+.06*bk;
  const GV=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L_Clavicle','R_Clavicle',...(VHC._k??=[...ANI.kolAd('L_'),...ANI.kolAd('R_')])];
  ANI.don(o,GV,_q().setFromEuler(new THREE.Euler(pitch*.45,yaw*.35,roll*.5)));
  ANI.don(o,['Spine','Spine1','Spine2'],_q().setFromEuler(new THREE.Euler(pitch*.55,yaw*.65,roll*.5)));
  ANI.don(o,['Neck','Head'],_q().setFromEuler(new THREE.Euler(-pitch*.35,-yaw*.25,0)));
  // dinamik ayak adımlaması: çekişte arka ayağa yüklenip ön ayağı sabitle
  ANI.zincir(o);
  const adF=sm(.88,1.32,t)*(1-sm(1.58,1.88,t));
  for(const[k,s]of[['L_',-1],['R_',1]]){
   const F=ANI.P[k+'Foot'].clone();
   F.x+=s*(.04+.05*adF);F.z+=(s<0?-.10*eg+.14*adF:.08*eg-.10*adF);F.y=.105+(s<0?.05*Math.sin(sm(.88,1.22,t)*Math.PI):0);
   ANI.ik(o,k+'Thigh',k+'Calf',k+'Foot',F,_v(s*.18,.25,-1));
  }
  // 1. aşama: sağ el canlı kapı kolunu tutup açar
  const wKol=sm(.04,.22,t)*(1-sm(.42,.60,t));
  if(wKol>0&&v.M){
   const kL=VHC.kolYer(v,-1),kw=v.w(kL.x,kL.z,kL.y);
   ANI.el(o,'R_',OYN.yerel(kw),wKol,_v(.5,-.7,.2),ANI.YON.tut);
   ANI.el(o,'L_',_v(-.24,.96,-.26),wKol*.55,_v(-.7,-.5,.2),ANI.YON.tut);
  }
  // 2–3. aşama: iki el kabine girip sürücünün omuz/yakasını kavrar ve dışarı çeker
  const wTut=sm(.48,.76,t)*(1-sm(1.36,1.62,t));
  if(wTut>0){
   const pullK=sm(.90,1.42,t),tx=lerp(-G.sx-.04,-v.W-.82,pullK),tz=lerp(G.hz-.02,G.hz+.92,pullK),ty=lerp(G.hy+.36,G.hy+.30-.08*sm(1.18,1.45,t),pullK);
   const rW=v.w(tx+.08,tz-.08,ty+.05),lW=v.w(tx-.12,tz+.08,ty-.04);
   ANI.el(o,'R_',OYN.yerel(rW),wTut,_v(.65,-.65,.15),ANI.YON.tut);
   ANI.el(o,'L_',OYN.yerel(lW),wTut*.95,_v(-.65,-.65,.20),ANI.YON.tut);
  }
  // 4. aşama: sol el açık kapı kenarına/tavan direğine yönelerek binişe akıcı bağlanır
  const wBag=sm(1.52,1.88,t);
  if(wBag>0){
   const kW=v.w(-v.W+.04,G.hz-.28,(v.M?.S?.bel?.[0]||1.02)+.10);
   ANI.el(o,'L_',OYN.yerel(kW),wBag*.75,_v(-.8,-.5,.1),ANI.YON.tut);
  }
  void n;void q},
 /* sürücünün kabin içi oturuş → şaşkın savunma → eşikten çekilme → asfaltta sendeleme pozu */
 surPoz(G,n,o,dt){const v=G.v,R=ANI.R;
  if(!G.a){
   NPC.orn(R,o,'otur',n.sn/4);o.pel.set(0,G.hy,0);
   const GV=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L_Clavicle','R_Clavicle',...ANI.kolAd('L_'),...ANI.kolAd('R_')];
   ANI.don(o,GV,rx(.24));ANI.don(o,['Neck','Head'],_q().setFromEuler(new THREE.Euler(-.18,.68,0)));
   ANI.zincir(o);
   const dm=v.M?.ic?.dm;
   if(dm){const dx=dm.x+G.sx,dy=dm.y,dz=dm.z-G.hz;ANI.el(o,'L_',_v(dx-.14,dy+.04,dz),1,_v(-.8,-.5,.2),ANI.YON.tut);ANI.el(o,'R_',_v(dx+.14,dy+.04,dz),1,_v(.8,-.5,.2),ANI.YON.tut)}
   return
  }
  const t=G.t,k1=sm(.90,1.26,t),k2=sm(1.22,1.60,t),k3=sm(1.56,1.88,t);
  if(t<.92){
   // kapı açılınca ürküp sağa kaçınır, sol eliyle kendini korur
   NPC.orn(R,o,'otur',n.sn/4);o.pel.set(0,G.hy,0);
   const urk=sm(.20,.68,t);
   const GV=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L_Clavicle','R_Clavicle',...ANI.kolAd('L_'),...ANI.kolAd('R_')];
   ANI.don(o,GV,_q().setFromEuler(new THREE.Euler(.24+.14*urk,-.35*urk,-.18*urk)));
   ANI.don(o,['Neck','Head'],_q().setFromEuler(new THREE.Euler(-.14,.82,0)));
   ANI.zincir(o);
   ANI.el(o,'L_',_v(-.28,.96+.14*urk,-.30),clamp(.4+.6*urk,0,1),_v(-.8,-.4,.3),ANI.YON.dayan);
   ANI.el(o,'R_',_v(.22,.88+.08*urk,-.26),clamp(.4+.5*urk,0,1),_v(.8,-.5,.2),ANI.YON.tut);
  }else{
   // eşikten çekiliş → asfaltta alçak sendeleme → koşuya kalkış
   const st=sm(.92,1.34,t),yr=sm(1.28,1.58,t);
   NPC.orn(R,o,'otur',n.sn/4);
   const D=G._d??=ANI.yeni();NPC.orn(R,D,'dur',n.sn/4);
   ANI.kar(o,D,sm(1.06,1.46,t));
   const cok=Math.sin(clamp((t-1.14)/.62,0,1)*Math.PI);
   o.pel.y=lerp(G.hy,.895-.24*cok*(1-k3*.7),sm(.96,1.42,t));
   o.pel.z+=-.06*cok;
   const GV=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L_Clavicle','R_Clavicle',...ANI.kolAd('L_'),...ANI.kolAd('R_')];
   ANI.don(o,GV,_q().setFromEuler(new THREE.Euler(-.38*cok*(1-k3*.6),.28*st*(1-yr),.34*st*(1-yr)-.18*cok*(1-k3))));
   ANI.don(o,['Neck','Head'],_q().setFromEuler(new THREE.Euler(.22*cok,-.45*(1-k3),0)));
   ANI.zincir(o);
   // kollar dengesini bulmak için açılır, sonra savrulur
   const fl=sm(.94,1.24,t)*(1-sm(1.62,1.88,t));
   if(fl>0){
    ANI.el(o,'L_',_v(-.44-.10*cok,.92+.24*(1-yr)-.12*cok,-.34),fl,_v(-.9,-.2,.3),ANI.YON.dayan);
    ANI.el(o,'R_',_v(.42+.10*cok,.96+.20*(1-yr)-.14*cok,-.38),fl,_v(.9,-.2,.3),ANI.YON.dayan);
   }
   // bacaklar eşikten dışarı savrulur ve yere basıp denge arar
   if(t>1.08){
    const ad=sm(1.12,1.52,t),lY=.105+.12*Math.sin(ad*Math.PI),rY=.105+.08*Math.sin(sm(1.30,1.68,t)*Math.PI);
    ANI.ik(o,'L_Thigh','L_Calf','L_Foot',_v(-.20,lY,-.18*cok),_v(-.25,.3,-1));
    ANI.ik(o,'R_Thigh','R_Calf','R_Foot',_v(.22,rY,.16*cok),_v(.25,.3,-1));
   }
  }
  void dt},
 tik(dt){const G=GSP.is;if((GSP.t-=dt)<0){GSP.t=.12;GSP.ara()}if(!G)return;const v=G.v,n=G.n;G.t+=dt;
  if(!G.a){
   if(n){const w=v.w(-G.sx,G.hz);n.x=w[0];n.z=w[2];n.y=v.p.y;n.h=v.h;n.git=null;n.v=0}
   if(G.t>9||!['YAKLAS'].includes(OYN.d)&&G.t>.4){GSP.bitir(0)}
   return
  }
  // kapıyı aç
  if(G.t>.22&&!v.kh[0]){v.kh[0]=1;VSES.kapi(v)}
  // sürücü tepki sözü
  if(n&&!G.s&&G.t>.52){
   G.s=1;
   n.der(['Ne yapıyorsun lan!','Arabam! Bırak arabamı!','Dur kardeşim, vurma!','Tamam tamam, al senin olsun!'][n.no%4],2.6);
  }
  // sürücü konum & dönüş yayı: koltuk → kapı eşiği → asfaltta sendeleme noktası
  if(n){
   if(G.t<.90){
    const w=v.w(-G.sx,G.hz);n.x=w[0];n.z=w[2];n.y=v.p.y;n.h=v.h;n.v=0;
   }else{
    const k=sm(.90,1.56,G.t),kArc=Math.sin(k*Math.PI);
    const a=v.w(-G.sx,G.hz),m_=v.w(-v.W-.58,G.hz+.52),b=v.w(-v.W-1.42,1.88);
    // ikinci dereceden Bézier çekiş yayı: kapı direğine çarpmadan dışarı süzülür
    const ik=1-k,x=ik*ik*a[0]+2*ik*k*m_[0]+k*k*b[0],z=ik*ik*a[2]+2*ik*k*m_[2]+k*k*b[2];
    const gY=ground(x,z,v.p.y+1);
    n.x=x;n.z=z;n.y=lerp(v.p.y,gY,sm(.22,.82,k))+.06*kArc*(1-sm(.6,1,k));
    n.h=v.h-k*2.35-.25*sm(1.52,1.88,G.t);
    n.v=0;
    if(!G.d&&G.t>1.34){
     G.d=1;SLH.ses('s_vur',.16,.84,[n.x,n.y+1,n.z]);
     if(typeof SRS!=='undefined'&&SRS.puf)SRS.puf(n.x,gY+.04,n.z,-Math.cos(v.h)*1.6,-Math.sin(v.h)*1.6,.42,0);
    }
   }
  }
  if(G.t>GSP.T+.18&&OYN.yerde())GSP.bitir(1)},
 bitir(tam){const G=GSP.is;if(!G)return;const v=G.v,n=G.n;GSP.is=null;v.erisim='calinti';v.durum='PARKED';v.dok=0;
  if(n){n.gspG=0;n.isl=null;n.gecis(.26);n.y=ground(n.x,n.z,v.p.y+1);if(!tam){const b=v.w(-v.W-1.25,1.75);n.x=b[0];n.z=b[2];n.y=ground(n.x,n.z,v.p.y+1)}SLH.panT=clock+10;SLH.kac(n,S.x,S.z)}
  VHC.CAL.n++;VHC.CAL.t=90;
  const Y=NPC.yk.filter(q=>q.gor&&q!==n&&!q.kork&&Math.hypot(q.x-S.x,q.z-S.z)<16);
  if(Y[0]){Y[0].bakT=4;Y[0].der(Y[0].id==='umut'?'Lan ne yaptın, in şu arabadan!':'Adamın arabasını aldı!')}
  if(tam){
   // kapı zaten sonuna kadar açık: doğrudan oturma animasyonuna kesintisiz geç
   v.kh[0]=1;v.kapi[0]=1;
   if(VHC.bin(v,0,{acikKapi:1,q:G.q}))v.motor=1;
  }}};
{const e=NPC.etk;NPC.etk=function(){const L_=e.call(NPC),o=GSP.oge();return o?[...L_,o]:L_}}
