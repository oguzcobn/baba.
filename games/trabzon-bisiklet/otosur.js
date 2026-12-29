'use strict';
/* ==== Otomatik sürüşte trafik kuralları (bisiklet) ve taksinin yol boyu taraması.
   Işıkta durur, öndeki araca mesafe bırakır, yayaya yol verir, kesişen araca göre yavaşlar, duran aracın solundan
   karşıdan gelen yoksa dolaşır, yolun sağından gider. ==== */
const OSR={y:0,hy:0,bek:0,neden:'',tt:0,
 /* bisikletin yoldaki yanal yeri: ana yolda en sağ şeridin dışı, sokakta sağ kenar */
 yan:r=>r.t==='main'?Math.max(5.6,r.w/2-1.05):r.t==='walk'||r.w<3.4?0:Math.max(.5,r.w/2-1.0),
 /* bulunduğu yerden ileriye, yolu izleyen noktalar: [x,z,yol boyu uzaklık,yön x,yön z] */
 iz(A,uz,ek=0){const r=RD[A.ri],o=(OSR.yan(r)-ek)*A.d,L_=[];let i=A.i,s=0,px=S.x,pz=S.z,T=[Math.sin(S.h),-Math.cos(S.h)];L_.push([px,pz,0,...T]);
  for(let k=1;s<uz&&k<90;k++){const n=i+A.d*k;let x,z;if(n>=0&&n<r.p.length){const t=r.tan[n];x=r.p[n][0]-t[1]*o;z=r.p[n][1]+t[0]*o}else{x=px+T[0]*2;z=pz+T[1]*2}const dx=x-px,dz=z-pz,l=Math.hypot(dx,dz);if(l<.8)continue;if(k===1&&dx*T[0]+dz*T[1]<0)continue;T=[dx/l,dz/l];s+=l;L_.push([x,z,s,...T]);px=x;pz=z}return L_},
 /* bir nokta izin neresinde: [boyuna, yanal(+sağ), yön] */
 yer(L_,x,z,uz){let m=1e9,b=null;for(let i=0;i<L_.length-1;i++){const p=L_[i],q=L_[i+1],dx=x-p[0],dz=z-p[1],l=q[2]-p[2],f=dx*q[3]+dz*q[4];if(f<(i?0:-3)||f>l+(i===L_.length-2?0:.3))continue;const e=-dx*q[4]+dz*q[3],a=Math.abs(e);if(a<m){m=a;b=[p[2]+f,e,q[3],q[4]]}}return b},
 /* çevredeki her engel: x,z,yön,yarı en,yarı boy,hız,tür */
 engel(R,ben){const E=[],ek=(x,z,h,w,l,v,t,c)=>{if(Math.abs(x-S.x)<R&&Math.abs(z-S.z)<R)E.push({x,z,h,w,l,v,t,c})};for(const o of[cars,dol])for(const c of o.a)if(c.r&&c.gx!==undefined)ek(c.gx,c.gz,c.hh,o===dol?1.05:.94,c.L/2,c.cv||0,'arac',c);
  for(const v of VHC.yk)if(v!==ben&&!v.tekne)ek(v.x,v.z,v.h,v.iki?.35:v.W,v.L/2,v.hiz(),v.hiz()<.3?'park':'arac',v);for(const p of PRKD.yakin(S.x,S.z,R))if(!p.v&&!p.tek&&Math.abs(p[1]-S.y)<2.2)ek(p[0],p[2],-p[3],.95,2.2,0,'park',p);
  for(const n of NPC.yk)if(n.gor&&!n.arac&&!n.dis)ek(n.x,n.z,n.h,.32,.32,n.git?1.3:0,'yaya',n);for(const c of per.a)if(c.r&&!c.npc)ek(c.x+c.jx,c.z+c.jz,c.h||0,.32,.32,1.2,'yaya',c);return E},
 /* yaya gerçekten yolda mı: kaldırımdaki sayılmaz (sonuç çeyrek saniye saklanır) */
 yolda(e){const c=e.c;if(!(c.yoT>clock)||c.yoT>clock+.3){c.yoT=clock+.25;const g=roadGap(e.x,e.z);c.yoD=g.ri<0||g.d<.05||RD[g.ri].t==='walk'&&g.d<.6}return c.yoD},
 /* izi kesen engel varsa izin verilen hız. on: aracın ön ucu, G: yarı genişlik */
 tara(L_,E,v,on,G,b=2.4){let vm=1e9,ne='',k=null;const d=t=>L_[Math.min(L_.length-1,t)];for(const e of E){let y=OSR.yer(L_,e.x,e.z);const c=Math.cos(e.h),s=Math.sin(e.h),f=[s,-c];if(y){const u=f[0]*y[2]+f[1]*y[3],n=Math.abs(f[0]*y[3]-f[1]*y[2]),yb=Math.abs(u)*e.l+n*e.w,yn=Math.abs(u)*e.w+n*e.l,pay=e.t==='yaya'?(n<.5||!e.v?.28:.6):e.t==='park'?.18:.35;
    if(y[0]+yb>on-.3&&Math.abs(y[1])<yn+G+pay&&(e.t!=='yaya'||OSR.yolda(e))){const vo=u>.5?e.v*u:0,g=TRF.guv(y[0]-yb-on-(e.t==='yaya'?1.6:1.2)-v*.28,vo,b);if(g<vm){vm=g;ne=e.t;k=e}continue}}
   // kesişen: birkaç saniye sonra aynı yerde olacaksak yavaşla
   if(e.v>.7&&(e.t!=='yaya'||OSR.yolda(e)))for(let t=.4;t<3;t+=.4){const X=e.x+f[0]*e.v*t,Z=e.z+f[1]*e.v*t,q=OSR.yer(L_,X,Z);if(!q)continue;const u=f[0]*q[2]+f[1]*q[3];if(u>.6)break;const n=Math.abs(f[0]*q[3]-f[1]*q[2]),yb=Math.abs(u)*e.w+n*e.w+.3,yn=Math.abs(u)*e.w+n*e.l;if(Math.abs(q[1])<yn+G+.25&&Math.abs(q[0]-yb-Math.max(v,1.5)*t)<(e.t==='yaya'?2.4:4.5)+on&&q[0]>on){const g=TRF.guv(q[0]-yb-on-1.8,0,b);if(g<vm){vm=g;ne=e.t==='yaya'?'yaya':'kesen';k=e}break}}}
  return[vm,ne,k]},
 /* bisiklet: her karede izin verilen hız; yanal kayma OSR.y ile autoSteer'e gider */
 bis(dt){const A=S.auto;if(!A||S.z>2e4&&S.z<5e4)return 9;const r=RD[A.ri],v=S.v,L_=OSR.iz(A,34,OSR.y),E=OSR.engel(48);let[vm,ne,k]=OSR.tara(L_,E,v,.85,.36);
  // duran engelin solundan dolaş: karşıdan ve arkadan gelen yoksa
  if((OSR.tt-=dt)<=0){OSR.tt=.3;const durgun=E.filter(e=>e.t==='park'||e.t==='arac'&&e.v<.3&&e.c.sab>1.6||e.t==='yaya'&&(!e.v||Math.abs(Math.sin(e.h-S.h))<.5));for(const e of E)if(e.t==='arac'&&e.c)e.c.sab=e.v<.3?(e.c.sab||0)+.3:0;
   const en=OSR.yan(r)+Math.max(0,r.w/2-1.1);let sec=null;const isikta=OSR.isik(A,v)<8;for(const y of[0,.7,1.4,2.1,2.8,3.5]){if(y>en)break;const I=OSR.iz(A,18,y).slice(1);if(I.length<2)break;const[g]=OSR.tara(I,durgun,0,0,.36);if(g<4)continue;if(y>.8&&E.some(e=>{if(e.t!=='arac'||e.v<.5)return 0;const q=OSR.yer(OSR.iz(A,42,y),e.x,e.z);if(!q)return 0;const u=Math.sin(e.h)*q[2]-Math.cos(e.h)*q[3];return Math.abs(q[1])<e.w+.8&&(u<-.3||q[0]<4)}))continue;sec=y;break}
   if(sec!==null&&!(isikta&&sec>OSR.hy))OSR.hy=sec}
  OSR.y+=clamp(OSR.hy-OSR.y,-dt*1.1,dt*1.1);
  const is=OSR.isik(A,v);if(is<vm){vm=is;ne='ışık'}
  // yaya ya da araç çok uzun beklerse adım adım ilerle, dokunmadan
  OSR.bek=v<.3&&vm<.6&&ne!=='ışık'?OSR.bek+dt:v>1.2?0:OSR.bek;const bos_=u=>!E.some(e=>{const X=S.x+Math.sin(S.h)*u-e.x,Z=S.z-Math.cos(S.h)*u-e.z,c=Math.cos(e.h),n=Math.sin(e.h);return Math.hypot(Math.max(0,Math.abs(X*c+Z*n)-e.w),Math.max(0,Math.abs(-X*n+Z*c)-e.l))<.55});if(OSR.bek>7&&ne!=='ışık'&&is>2&&bos_(1)&&bos_(1.7))vm=Math.max(vm,1);
  // önü tümden kapalıysa geri dön
  if(OSR.bek>8&&ne==='park'&&r.t!=='main'||OSR.bek>(r.t==='main'?45:24)&&k&&k.v<.3){A.d*=-1;OSR.y=OSR.hy=0;OSR.bek=0;OSR.don=clock+5}if(OSR.don>clock&&!E.some(e=>Math.hypot(e.x-S.x-Math.sin(S.h)*1.6,e.z-S.z+Math.cos(S.h)*1.6)<e.w+.7))vm=Math.max(vm,1.4);
  OSR.neden=ne;return Math.min(vm,r.t==='main'?9.5:r.w>6?7.5:5.5)},
 isik(A,v){const r=RD[A.ri];if(!r.isk)return 1e9;const t=r.tan[A.i],q=r.p[A.i],s=A.i*r.st+(S.x-q[0])*t[0]+(S.z-q[1])*t[1];return TRF.isikHiz(r,s,A.d,v,.9)},
 /* taksi: önündeki yol noktalarını tarar */
 oto(v,Y,i,hz){const L_=[[v.x,v.z,0,Math.sin(v.h),-Math.cos(v.h)]];let s=0,px=v.x,pz=v.z;for(let n=i+1;n<Y.length&&s<34;n++){const dx=Y[n][0]-px,dz=Y[n][1]-pz,l=Math.hypot(dx,dz);if(l<.8||n<i+4&&dx*L_[0][3]+dz*L_[0][4]<0)continue;s+=l;L_.push([Y[n][0],Y[n][1],s,dx/l,dz/l]);px=Y[n][0];pz=Y[n][1]}if(L_.length<3)return 1e9;return OSR.tara(L_,OSR.engel(42,v).filter(e=>e.t==='yaya'&&e.v>0),hz,v.L/2,v.W,2.2)[0]}};
