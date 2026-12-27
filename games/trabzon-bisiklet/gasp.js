'use strict';
/* ==== Trafikten araba alma ====
   Yavaşlayan ya da duran bir aracın yanına gelince (önüne çıkınca zaten durur) sürücü indirilir: oyuncu kapıya yürür, kapı açılır, sürücü dışarı çekilir ve kaçar, oyuncu direksiyona geçer. */
const GSP={c:null,o:null,dol:0,t:0,is:null,
 yer(c,X=-1.25,Z=.1){const C=Math.cos(c.hh),s=Math.sin(c.hh);return[c.gx+X*C-Z*s,c.gz+X*s+Z*C]},
 ara(){GSP.c=null;if(S.mode!=='ride'||!OYN.yaya()||VHC.ak||GSP.is||KVG.a)return;let m=3.1;for(const o of[cars,dol])for(const c of o.a){if(!c.r||c.gx===undefined||c.npc)continue;const dx=c.gx-S.x,dz=c.gz-S.z;if(Math.abs(dx)>6||Math.abs(dz)>6||(c.cv||0)>4.5)continue;const C=Math.cos(c.hh),s=Math.sin(c.hh),u=Math.abs(-dx*C-dz*s)-.95,w=Math.abs(dx*s-dz*C)-c.L/2,d=Math.hypot(Math.max(0,u),Math.max(0,w));if(d<m){m=d;GSP.c=c;GSP.dol=o===dol}}if(m>2.1)GSP.c=null},
 oge(){const c=GSP.c;if(!c||!c.r)return null;return GSP.o??={id:'gasp',tur:'otomobil',ad:'Araba',p:()=>{const c=GSP.c;if(!c)return[1e9,0,0];const dx=S.x-c.gx,dz=S.z-c.gz,C=Math.cos(c.hh),s=Math.sin(c.hh),u=clamp(dx*C+dz*s,-.9,.9),w=clamp(-dx*s+dz*C,-c.L/2,c.L/2),x=c.gx+u*C-w*s,z=c.gz+u*s+w*C;return[x,S.y+.8,z]},yo:.8,m:2.3,yf:2,uz:1,on:.18,ey:()=>[{ad:GSP.dol?'Dolmuşu al, şoförü indir':'Arabayı al, sürücüyü indir',yap:()=>GSP.al()}]}},
 al(){const c=GSP.c,dl=GSP.dol;if(!c||!c.r||!OYN.yerde()||GSP.is)return;c.cv=0;const v=HSR.canla(c,dl);if(!v)return;GSP.c=null;v.sv={x:0,z:0,r:0,t:0};v.sin=0;v.gasp=1;v.erisim='yok';v.durum='LOCKED';
  const q=VHC.kapiYer(v,-1);if(!q){toast('Kapı açılmıyor','Sürücü kapısının önü kapalı.');v.erisim='calinti';v.durum='PARKED';return}
  q.h=v.h+1.5708;q.yol=VHC.dolas(v,-1,q);GSP.is={v,t:0,n:null,a:0};q.bit=()=>{if(GSP.is?.v!==v)return;GSP.is.a=1;GSP.is.t=0;OYN.gec('BEKLE');OYN.eylem('kapi',{tam:1,T:1.55,u1:.25,h:v.h+1.5708,an:.8,el:()=>{const w=v.w(-v.W-.02,.05);return[w[0],v.p.y+.92,w[2]]},yap:()=>{}})};
  if(!OYN.yakla(q)){GSP.is=null;v.erisim='calinti';v.durum='PARKED'}else GSP.surucu(v)},
 /* sürücü: uzaktaki bir yaya kaydı koltuğa alınır */
 surucu(v){let p=null,m=-1;for(const c of per.a){if(!c.r||c.npc||c.sl)continue;const d=Math.hypot(c.x-S.x,c.z-S.z);if(d>m){m=d;p=c}}if(!p)return;const w=v.w(-.36,.12);p.jx=w[0]-p.x;p.jz=w[2]-p.z;const n=SLH.kisiYap(p);if(!n)return;n.x=w[0];n.z=w[2];n.y=v.p.y;n.h=v.h;n.git=null;n.kork=1;n.gspG=1;GSP.is.n=n},
 tik(dt){const G=GSP.is;if((GSP.t-=dt)<0){GSP.t=.12;GSP.ara()}if(!G)return;const v=G.v,n=G.n;G.t+=dt;
  if(!G.a){if(n){const w=v.w(-.36,.12);n.x=w[0];n.z=w[2];n.y=v.p.y-.32;n.h=v.h;n.git=null}if(G.t>9||!['YAKLAS'].includes(OYN.d)&&G.t>.4){GSP.bitir(0)}return}
  if(G.t>.38&&!v.kh[0]){v.kh[0]=1;VSES.kapi(v)}
  const T0=.72,T1=1.25;if(n){if(G.t<T0){const w=v.w(-.36,.12);n.x=w[0];n.z=w[2];n.y=v.p.y-.32}else if(G.t<T1+.02){if(!G.s){G.s=1;n.der(['Ne yapıyorsun lan!','Arabam! Bırak arabamı!','Dur kardeşim, vurma!','Tamam tamam, al senin olsun!'][n.no%4]);SLH.ses('s_vur',.12,.8,[n.x,n.y+1,n.z])}const k=sm(T0,T1,G.t),a=v.w(-.36,.12),b=v.w(-v.W-1.15,1.75);n.x=lerp(a[0],b[0],k);n.z=lerp(a[2],b[2],k);n.y=lerp(v.p.y-.32,ground(b[0],b[2],v.p.y+1),k);n.h=v.h-1.5708+k*2.2}}
  if(G.t>1.62&&OYN.yerde())GSP.bitir(1)},
 bitir(tam){const G=GSP.is,v=G.v,n=G.n;GSP.is=null;v.erisim='calinti';v.durum='PARKED';v.dok=0;if(n){n.gspG=0;n.y=ground(n.x,n.z,v.p.y+1);if(!tam){const b=v.w(-v.W-1.1,1.6);n.x=b[0];n.z=b[2];n.y=ground(n.x,n.z,v.p.y+1)}SLH.panT=clock+10;SLH.kac(n,S.x,S.z)}VHC.CAL.n++;VHC.CAL.t=90;const Y=NPC.yk.filter(q=>q.gor&&q!==n&&!q.kork&&Math.hypot(q.x-S.x,q.z-S.z)<16);if(Y[0]){Y[0].bakT=4;Y[0].der(Y[0].id==='umut'?'Lan ne yaptın, in şu arabadan!':'Adamın arabasını aldı!')}if(tam&&VHC.bin(v,0))v.motor=1}};
{const e=NPC.etk;NPC.etk=function(){const L_=e.call(NPC),o=GSP.oge();return o?[...L_,o]:L_}}
