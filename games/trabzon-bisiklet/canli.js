'use strict';
/* ==== Canlılık katmanı: hareket kaydının üstüne eklenir. Nefes ve yorgunluk, virajda yatış, dönüşe önce başın girmesi,
   bakışın kameraya ve konuşulan kişiye gitmesi, kollarda ve bileklerde gecikme, parmaklarda küçük kıpırtı ve koşarken kapanan el. ==== */
const CNL={ef:0,nf:0,w:0,bas:{y:0,p:0,vy:0,vp:0},yat:0,kv:{L_:{x:0,z:0,vx:0,vz:0},R_:{x:0,z:0,vx:0,vz:0}},av:[0,0],ax:[0,0],el:{L_:.0,R_:.0},hb:0,
 yay(o,k,v,h,d,s,dt){o[v]+=((h-o[k])*s-o[v]*d)*dt;o[k]+=o[v]*dt},
 /* parmak bükümü: her boğum bir öncekinin üstüne eklenir (dünya eksenli dönüşler) */
 buk(o,P,k,f){const w=P[k+'Hand'],a=_v().subVectors(P[k+'Finger2'],w).normalize(),yn=_v().subVectors(P[k+'Finger1'],P[k+'Finger4']).normalize(),D=_v().crossVectors(a,yn).multiplyScalar(CNL.sg[k]);const e=_v().crossVectors(a,D.negate()).normalize();
  for(let i=1;i<5;i++){const c=f(i);for(const[n,m]of[['',.45],['1',1.25],['2',1.9]]){const q=o.q[k+'Finger'+i+n];q&&q.premultiply(_q().setFromAxisAngle(e,c*m))}}
  const c=f(0),u=_v().subVectors(P[k+'Finger02']||P[k+'Finger01'],P[k+'Finger0']).normalize(),t=_v().crossVectors(u,_v().subVectors(P[k+'Finger2'],P[k+'Finger0']).normalize());if(t.lengthSq()>1e-4){t.normalize();for(const[n,m]of[['',.25],['1',.6],['2',1.0]]){const q=o.q[k+'Finger0'+n];q&&q.premultiply(_q().setFromAxisAngle(t,c*m))}}},
 hedef(){const o=OYN;if(DLG_.acik&&DLG_.n&&DLG_.n.x!==undefined){const n=DLG_.n;return[Math.atan2(n.x-S.x,-(n.z-S.z)),Math.atan2((n.y??S.y)+(n.otr?1.2:1.62)-S.y-1.62,Math.max(.6,Math.hypot(n.x-S.x,n.z-S.z))),1]}
  const a=Math.atan2(Math.sin(o.ky+S.ly-S.h),Math.cos(o.ky+S.ly-S.h));if(Math.abs(a)<1.95)return[o.ky+S.ly,clamp(-(S.lp||0)*.55-.03,-.45,.4),.8];return[S.h,0,.3]},
 poz(P,dt){const o=OYN,yr=['BEKLE','YURU','KOS','DEPAR'].includes(o.d),ot=o.d==='OTURUR';if(!dt||!ANI.ok)return;dt=Math.min(dt,.05);
  if(!CNL.sg){CNL.sg={};for(const k of['L_','R_']){const b=MAN.b,a=_v().subVectors(b[k+'Finger2'].bp,b[k+'Hand'].bp),y=_v().subVectors(b[k+'Finger1'].bp,b[k+'Finger4'].bp);CNL.sg[k]=Math.sign(_v().crossVectors(a,y).x)*(k==='R_'?1:-1)}CNL.kol=k=>['L_','R_'].includes(k)?ANI.kolAd(k):[];CNL.kl=[...ANI.kolAd('L_'),...ANI.kolAd('R_')];CNL.bl={};for(const k of['L_','R_'])CNL.bl[k]=[ANI.kolAd(k).filter(n=>!/UpperArm/.test(n)),ANI.kolAd(k).filter(n=>/Hand|Finger/.test(n))]}
  const nis=SLH.el>=0&&SLH.an>.2||FOT.w>.3,kav=!!KVG.a||!!SEMT.kavga;CNL.w+=(((yr||ot)&&!kav&&!TASI.n?1:0)-CNL.w)*Math.min(1,dt*6);const w=CNL.w,v=o.vg||0,D=(ad,x,y,z)=>ANI.don(P,ad,_q().setFromEuler(new THREE.Euler(x,y,z)));if(w<.02)return;
  // yorgunluk ve nefes
  CNL.ef+=((v>4.4?1:v>2.3?.62:v>.4?.18:0)-CNL.ef)*dt/(v>2.3?5:9);const e=Math.max(CNL.ef,VIRA.enerji<15?.55:0);CNL.nf=(CNL.nf+dt*lerp(.24,.72,e))%1;const s=Math.sin(CNL.nf*6.2832),na=lerp(.55,1,.5+.5*s),A=w*(1-sm(1.5,4,v)*.6);
  {const g=(.010+.030*e)*s*A;D(['Spine1','Spine2','Neck','Head','L_Clavicle','R_Clavicle',...CNL.kl],g,0,0);D(['Neck','Head'],-g*.9,0,0);const c=(.012+.040*e)*(.5+.5*s)*A;D(['L_Clavicle'],0,0,-c);D(['R_Clavicle'],0,0,c);P.pel.y+=(.0015+.004*e)*s*A*(ot?0:1);void na}
  // dönüş hızı: virajda gövde içe yatar, baş dönüşten önce bakar
  const dh=Math.atan2(Math.sin(S.h-(CNL.h0??S.h)),Math.cos(S.h-(CNL.h0??S.h)))/dt;CNL.h0=S.h;CNL.dn=(CNL.dn||0)+(clamp(dh,-6,6)-(CNL.dn||0))*Math.min(1,dt*7);
  if(yr&&!nis){const b=clamp(CNL.dn*v*.017,-.17,.17)*w;CNL.yat+=(b-CNL.yat)*Math.min(1,dt*8);if(Math.abs(CNL.yat)>.002){D(['Pelvis','Spine','Spine1','Spine2','Neck','L_Clavicle','R_Clavicle',...CNL.kl],0,0,-CNL.yat);D(['Head'],0,0,-CNL.yat*.35);P.pel.x+=CNL.yat*.10}D(['Spine1','Spine2','L_Clavicle','R_Clavicle',...CNL.kl],0,-clamp(CNL.dn*.030,-.12,.12)*w,0)}
  // bakış
  if(!nis&&!HRK.a&&!o.us){const[a,p,g]=CNL.hedef(),f=clamp(Math.atan2(Math.sin(a-S.h),Math.cos(a-S.h))*g+CNL.dn*.10,-1.12,1.12)*(1-sm(3.5,6,v)*.6),B=CNL.bas;CNL.yay(B,'y','vy',f,15,62,dt);CNL.yay(B,'p','vp',p,14,55,dt);const y=B.y*w,q=B.p*w;D(['Spine2','L_Clavicle','R_Clavicle',...CNL.kl],0,-y*.10,0);D(['Neck'],q*.35,-y*.42,0);D(['Head'],q*.85,-y*.78,-y*.05)}
  // kollar ve bilekler: gövdenin ivmesine geç kalır
  const c=Math.cos(S.h),n=Math.sin(S.h),vx=o.vx*c+o.vz*n,vz=-o.vx*n+o.vz*c,ax=clamp((vx-CNL.av[0])/dt,-14,14),az=clamp((vz-CNL.av[1])/dt,-14,14);CNL.av=[vx,vz];CNL.ax[0]+=(ax-CNL.ax[0])*Math.min(1,dt*10);CNL.ax[1]+=(az-CNL.ax[1])*Math.min(1,dt*10);
  if(!nis&&!HRK.a&&!MRK.sep&&SLH.el<0){const vur=v>.4?Math.pow(Math.max(0,Math.cos(o.faz*12.566)),6)*Math.min(1,v/4):0;for(const k of['L_','R_']){const u=k==='L_'?-1:1,K=CNL.kv[k];CNL.yay(K,'x','vx',clamp(-CNL.ax[1]*.018+vur*.10,-.3,.3),7,70,dt);CNL.yay(K,'z','vz',clamp(-CNL.ax[0]*.016-CNL.dn*.022+u*.03*vur,-.26,.26),7,70,dt);D(CNL.bl[k][0],K.x*.55*w,0,K.z*.6*w);D(CNL.bl[k][1],K.x*.7*w,0,K.z*.7*w)}
   // parmaklar
   const Z=ANI.zincir(P),t=o.sn;for(const k of['L_','R_']){const h=v>4.4?.52:v>2.3?.34:v>.4?.07:.03;CNL.el[k]+=(h-CNL.el[k])*Math.min(1,dt*4);const b=CNL.el[k],z=k==='L_'?3.7:0;CNL.buk(P,Z,k,i=>(b*(1+.10*(i-2))+(.030+.02*Math.sin(t*.31+z))*Math.sin(t*(.62+.13*i)+i*1.9+z)*(1-b))*w*(i?1:.7))}}
 }};
