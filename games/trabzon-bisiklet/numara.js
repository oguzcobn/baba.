'use strict';
/* ==== Bisiklet ve motor numaraları (sayı tuş takımı) ====
   5 ön kaldırma (basılı tut, dengede bırak-bas), 2 arka kaldırma (ön frenle), 0 zıplama, 4/6 yana yatırma, havada 7/9 tam dönüş.
   a: gövde açısı (artı: ön yukarıda), w: açı hızı, y: yerden yükseklik. Gövde, yerde kalan tekerin göbeği çevresinde döner. */
const NMR={t:{},a:0,w:0,y:0,vy:0,yn:0,dn:0,dh:0,sr:0,yol:0,en:{},ip:0,
 T:{Numpad5:'on',Numpad2:'ar',Numpad4:'sl',Numpad6:'sg',Numpad0:'zp',Numpad7:'ds',Numpad9:'dg'},
 kip(){return S.mode!=='ride'?0:OYN.d==='BISIKLET'?1:VHC.ak&&VHC.ak.iki&&OYN.d==='ARACTA'?2:0},
 bit(){const s=NMR.sr,y=NMR.yol,t=NMR.tr;NMR.sr=NMR.yol=0;if(s<.7)return;const k=t+NMR.k,r=s>(NMR.en[k]||0);if(r)NMR.en[k]=s;toast(t==='on'?'Ön kaldırma':'Arka kaldırma',`${s.toFixed(1).replace('.',',')} sn, ${Math.round(y)} m`+(r&&s>1.5?' · en iyin':''))},
 sifir(){NMR.a=NMR.w=NMR.y=NMR.vy=NMR.yn=NMR.dn=NMR.dh=NMR.sr=NMR.yol=0},
 dus(yon){const f=[Math.sin(S.h),-Math.cos(S.h)],v=S.v;NMR.sifir();lean.position.set(0,0,0);if(ANI.ok3&&MAN.ok)KZA.bas([-f[0]*.35*yon,-f[1]*.35*yon],Math.max(v,1.5),v*.4+1.6,1)},
 tik(dt){const k=NMR.kip(),q=NMR.t;if(k!==NMR.k){if(NMR.a||NMR.y)NMR.sifir();lean.position.set(0,0,0);NMR.k=k}if(!k)return;const v=k===1?null:VHC.ak,hz=v?v.p.u:S.v,hv=NMR.y>0||NMR.vy>0,oto=k===1&&$('tAuto').getAttribute('aria-pressed')==='true';
  let on=q.on&&hz>(v?2.5:1.2)&&!hv&&!oto,ar=q.ar&&!on&&hz>(NMR.a<-.05?1.0:4)&&!hv&&!oto;if((q.on||q.ar)&&!on&&!ar&&!hv&&NMR.a===0&&NMR.ip<clock&&hz<1){NMR.ip=clock+8;toast('Önce biraz hızlan','Sonra 5 ile önü, 2 ile arkayı kaldır.')}
  // zıplama
  if(q.zp&&!hv&&Math.abs(NMR.a)<.5){q.zp=0;NMR.vy=v?3.0:3.5;NMR.w+=.9;NMR.dn=0}
  if(hv||NMR.vy){NMR.vy-=9.81*dt;NMR.y+=NMR.vy*dt;const d=(q.dg?1:0)-(q.ds?1:0);if(d&&!NMR.dh)NMR.dh=d;if(NMR.dh)NMR.dn+=NMR.dh*dt*9.6;if(NMR.y<=0){const s=-NMR.vy;NMR.y=NMR.vy=0;const tam=Math.abs(NMR.dn)/6.2832,e=Math.abs(tam-Math.round(tam));if(NMR.dh){if(e>.22&&k===1){NMR.dus(1);return}if(tam>.8)toast('360°','Tam dönüş!')}NMR.dn=NMR.dh=0;VSES.vur({x:S.x,z:S.z,p:{y:S.y},T:{}},Math.min(3,s*.6));if(v)v.p.vy=(v.p.vy||0)-s*.25;NMR.w-=NMR.a*3}}
  // açı: kaldırma gücü, yer çekimi, sönüm; denge noktasına yakın ağırlık azalır
  const DG=v?1.05:1.12;let A;if(hv)A=-NMR.a*14-NMR.w*3;else if(on)A=((v?.62:.66)+(key.up?.08:0)-(key.dn?.5:0)+Math.sin(clock*2.3)*.05-NMR.a)*13-NMR.w*4.6;else if(ar)A=(-.56+Math.sin(clock*2.9)*.04-NMR.a)*13-NMR.w*4.6;else A=-Math.sign(NMR.a)*(1.2+6.2*Math.max(0,1-Math.abs(NMR.a)/DG))-NMR.w*2.2;
  if(NMR.a>.05&&key.dn)A-=6;const a0=NMR.a;NMR.w+=A*dt;NMR.a+=NMR.w*dt;if(!hv&&!on&&!ar&&(a0*NMR.a<=0||Math.abs(NMR.a)<.004)){if(Math.abs(NMR.w)>.9&&a0)VSES.vur({x:S.x,z:S.z,p:{y:S.y},T:{}},1.2);NMR.a=0;NMR.w=0}
  if(ar||NMR.a<-.12){const f=(ar?4.6:1.5)*dt;if(v)v.p.u=Math.max(0,v.p.u-f);else S.v=Math.max(0,S.v-f)}
  if(NMR.a>DG){if(k===1){NMR.dus(-1);return}NMR.a=DG;NMR.w=-.8}if(NMR.a<-.86){if(k===1){NMR.dus(1);return}NMR.a=-.86;NMR.w=.8}
  if(Math.abs(NMR.a)>.16&&!hv){NMR.tr=NMR.a>0?'on':'ar';NMR.sr+=dt;NMR.yol+=Math.abs(hz)*dt}else if(NMR.sr)NMR.bit();
  const h=((q.sg?1:0)-(q.sl?1:0))*(hv?.75:.42)*Math.min(1,.35+Math.abs(hz)/6);NMR.yn+=(h-NMR.yn)*Math.min(1,dt*6);if(!hv&&!v&&Math.abs(NMR.yn)>.03)S.h+=NMR.yn*dt*.55},
 /* göbek çevresinde dönüşün yerel kayması: [y,z] */
 kay(a,R,arka,on){const y=R,z=a>=0?arka:on,c=Math.cos(a),s=Math.sin(a);return[y-(y*c-z*s),z-(y*s+z*c)]},
 uygula(){if(NMR.k!==1||OYN.d!=='BISIKLET')return;const[y,z]=NMR.kay(NMR.a,.355,.5,-.56);lean.position.set(0,y+NMR.y,z);lean.rotation.x=S.pitch+NMR.a;lean.rotation.z-=NMR.yn;if(NMR.dn)bike.rotation.y=-S.h-NMR.dn},
 moto(v){return NMR.k===2&&v===VHC.ak?[...NMR.kay(NMR.a,.275,.62,-.62),NMR.a,NMR.yn,NMR.y,NMR.dn]:null}};
addEventListener('keydown',e=>{const k=NMR.T[e.code];if(!k||S.mode!=='ride'||DLG_.acik||!NMR.kip()||/INPUT|TEXTAREA/.test(e.target.tagName))return;e.preventDefault();if(k==='zp'&&e.repeat)return;NMR.t[k]=1});
addEventListener('keyup',e=>{const k=NMR.T[e.code];if(k)NMR.t[k]=0});addEventListener('blur',()=>{NMR.t={}});
