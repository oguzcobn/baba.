'use strict';
/* ==== Duruş (DRS): çömelerek yürüme ve yüzüstü sürünme; ter ve yağmurla ıslanan giysi; kıyafet değiştirince tanınmama ====
   d: 0 ayakta, 1 çömelmiş, 2 yüzüstü. k: 0-2 arası yumuşatılmış geçiş. */
const DRS={d:0,k:0,fz:0,ter:0,is:0,u:{uTer:{value:0},uIsl:{value:0}},UST:null,
 gec(n){if(n===DRS.d)return;const o=OYN;if(n&&(!OYN.yerde()||SEMT.kavga||KVG.a||TASI.n||S.mode!=='ride'))return;DRS.d=n;o.kos=0;DRS.etiket();if(n&&!DRS.ip){DRS.ip=1;toast(n===1?'Çömeldin':'Yere yattın','Polis seni daha geç görür. '+(ETK.dok?'Aynı düğme sırayla süründürür, sonra kaldırır.':'C sırayla süründürür, sonra kaldırır; boşluk hemen ayağa kaldırır.'))}},
 dongu(){DRS.gec((DRS.d+1)%3)},
 etiket(){if(DRS.b){DRS.b.textContent=['Eğil','Sürün','Kalk'][DRS.d];DRS.b.classList.toggle('on',DRS.d>0)}},
 kur(){const b=DRS.b=document.createElement('button');b.id='comel';b.setAttribute('aria-label','Eğil, sürün, kalk');$('padY').insertBefore(b,$('padY').firstChild);b.addEventListener('pointerdown',e=>{e.preventDefault();DRS.dongu()});DRS.etiket();
  addEventListener('keydown',e=>{if(e.repeat||e.code!=='KeyC'||S.mode!=='ride'||DLG_.acik||!OYN.yaya()||VHC.ak||!$('map').classList.contains('off')||document.getElementById('foto')?.classList.contains('on')||FOT.a||FOT.acik)return;DRS.dongu()});
  /* kıyafet değişince polis elindeki tarifle tanıyamaz; o an görüyorsa işe yaramaz */const g=KYF.giy;KYF.giy=async function(id,s){const e=KYF.id,r=await g.call(KYF,id,s);if(r!==false&&!s&&e!==KYF.id&&VIRA.aranma){const q=SEMT.devriye;if(!q||q.kayip>1||EVM.ic){VIRA.aranma=0;CZD.kaydet();SEMT.silPolis();toast('Tanınmadın','Üstünü değiştirdin; eldeki tarif sana uymuyor. Aranma bitti.')}else toast('Polis gördü','Gözünün önünde üst değiştirmek işe yaramaz.')}return r}},
 /* hız sınırı: çömelince yavaş yürüyüş, yerde sürünme */
 hiz(v){if(!DRS.d||!v)return v;if(v>2.4&&DRS.d===1){DRS.gec(0);return v}if(DRS.d===2&&DRS.uc(.92))return 0;return Math.min(v,DRS.d===1?1.05:.55)*(DRS.d===2?sm(1.2,1.9,DRS.k):1)},
 /* siper: çömelmişken duvara yanaşınca sırtını yaslar, duvar boyunca yan yan gider; duvardan öteye itince ayrılır */
 siper(hx,hz,hdf,dt){const o=OYN;if(DRS.n){const n=DRS.n,p=hit(S.x,S.z,.62,S.y+.55);if(!p){/* köşe: duvar bitti */if((DRS.nk=(DRS.nk||0)+dt)>.12){DRS.n=null;SLH.yonA=undefined}return[0,0,0]}DRS.nk=0;const l=Math.hypot(p[0],p[1])||1,a=p[0]/l,b=p[1]/l;if(a*n[0]+b*n[1]>.5){n[0]+=(a-n[0])*Math.min(1,dt*6);n[1]+=(b-n[1])*Math.min(1,dt*6);const q=Math.hypot(n[0],n[1]);n[0]/=q;n[1]/=q}
   const dis=hdf?hx*n[0]+hz*n[1]:0;DRS.ay=dis>.75?(DRS.ay||0)+dt:0;if(DRS.ay>.22){DRS.n=null;DRS.ay=0;DRS.sb=.8;SLH.yonA=undefined;return null}
   const tx=-n[1],tz=n[0],u=hdf?hx*tx+hz*tz:0;if(Math.abs(u)<.3)return[0,0,0];const g=Math.sign(u);/* köşeden taşma */if(!hit(S.x+tx*g*.30-n[0]*.1,S.z+tz*g*.30-n[1]*.1,.55,S.y+.55))return[0,0,0];return[tx*g,tz*g,.75]}
  DRS.sb=Math.max(0,(DRS.sb||0)-dt);if(DRS.sb>0||DRS.k<.8||SLH.el>=0)return null;const p=hit(S.x,S.z,.46,S.y+.55);if(!p)return null;const l=Math.hypot(p[0],p[1]);if(l<.01||hdf&&(hx*p[0]+hz*p[1])/l>.2)return null;DRS.n=[p[0]/l,p[1]/l];if(!DRS.is_){DRS.is_=1;toast('Siperdesin','Sırtın duvarda: polis yanına gelmeden seni zor görür. Duvardan uzağa yürüyünce ayrılırsın.')}return[0,0,0]},
 don(o,dt){if(!DRS.n||DRS.d!==1)return false;const a=Math.atan2(DRS.n[0],-DRS.n[1])-S.h;S.h+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*9);if(o.v>.1){const m=Math.atan2(o.vx,-o.vz)-S.h;SLH.yonA=Math.atan2(Math.sin(m),Math.cos(m))}return true},
 uc(d){return hit(S.x+Math.sin(S.h)*d,S.z-Math.cos(S.h)*d,.16,S.y+.32)},
 alcal(){return DRS.k<=1?.42*DRS.k:lerp(.42,1.12,DRS.k-1)},
 /* polisin görme menzili çarpanı */
 gor(){return(DRS.n?.22:[1,.55,.28][DRS.d])*(skyI===2?.75:1)},
 tik(dt){const o=OYN;if(DRS.n&&(DRS.d!==1||!OYN.yerde())){DRS.n=null;SLH.yonA=undefined}DRS.nw=(DRS.nw||0)+((DRS.n?1:0)-(DRS.nw||0))*Math.min(1,dt*6);if(DRS.d&&!(OYN.yerde()||o.d==='YAKLAS')||S.mode!=='ride'&&DRS.d){DRS.d=0;DRS.etiket()}DRS.k+=clamp(DRS.d-DRS.k,-dt*2.3,dt*2.3);
  /* yatarken baş ve ayak duvara girmez: boş yana kayar */if(DRS.k>1.05){const on=DRS.uc(.78),ar=DRS.uc(-1.22),k=on&&!ar?-1:ar&&!on?1:0;if(on&&ar)DRS.gec(1);else if(k){const x=S.x+Math.sin(S.h)*k*dt*1.3,z=S.z-Math.cos(S.h)*k*dt*1.3;if(!hit(x,z,.25,S.y+.45)&&OYN.gecer(x,z)){S.x=x;S.z=z}}}
  const dis=!EVM.ic&&!VHC.ak&&!MKZ.some(m=>m.ic&&m.d(S.x,S.z)>0),ef=o.d==='DEPAR'?.022:o.d==='KOS'?.010:o.d==='SPOR'?.022:o.d==='TIRMAN'?.05:o.d==='BISIKLET'&&S.gas?.006:-.007;DRS.ter=clamp(DRS.ter+dt*ef,0,1);DRS.is=clamp(DRS.is+dt*(dis&&HAV.yag()&&S.z<5e4?(HAV.d==='saganak'?.05:.028):-.009),0,1);DRS.u.uTer.value=DRS.ter;DRS.u.uIsl.value=DRS.is},
 poz(o,dt){if(DRS.k<=.002)return;const P0=o.poz,c=sm(0,1,Math.min(1,DRS.k)),p=sm(0,1,Math.max(0,DRS.k-1)),UST=DRS.UST??=['Spine','Spine1','Spine2','Neck','L_Clavicle','R_Clavicle',...ANI.kolAd('L_'),...ANI.kolAd('R_')];
  {const P=ANI.zincir(P0),F={L_:P.L_Foot.clone(),R_:P.R_Foot.clone()},Q={L_:P0.q.L_Foot.clone(),R_:P0.q.R_Foot.clone()};const N=DRS.nw||0;P0.pel.y-=lerp(.36,.42,N)*c;P0.pel.z+=lerp(.13,.14,N)*c;ANI.don(P0,['Pelvis'],rx(-.30*c*(1-N)));ANI.don(P0,UST,rx(lerp(-.62,.04,N)*c));ANI.don(P0,['Head'],rx(-.12*c));for(const k of['L_','R_']){const s=k==='L_'?-1:1,H=F[k];H.x+=s*lerp(.05,.09,N)*c;H.z-=.20*N*c;H.z+=(s<0?-.10:.12)*c*(1-Math.min(1,(o.vg||0)*1.5));ANI.zincir(P0);ANI.ik(P0,k+'Thigh',k+'Calf',k+'Foot',H,_v(s*.30,.25,-1));P0.q[k+'Foot'].copy(Q[k])}}
  if(DRS.nw>.02&&p<=0){/* avuçlar duvarda */ANI.zincir(P0);for(const k of['L_','R_']){const s=k==='L_'?-1:1;ANI.el(P0,k,_v(s*.34,P0.pel.y+.20,.24),DRS.nw*c*.9,_v(s,-.1,.4),ANI.YON.asagi)}}
  if(p<=0)return;
  /* sürünme: karşı kol ve bacak birlikte çeker */const v=o.vg||0;DRS.fz=(DRS.fz+v*dt/.82)%1;const X=DRS.X??=ANI.yeni(),A=DRS.fz*6.2832,g=sm(.02,.2,v);ANI.ornek(X,'dur',0);for(const n of ANI.n)X.q[n].premultiply(rx(-1.50));X.pel.set(.02*Math.sin(A)*g,.155,.34);ANI.don(X,['Spine1'],rx(.12));ANI.don(X,['Spine2','L_Clavicle','R_Clavicle',...ANI.kolAd('L_'),...ANI.kolAd('R_')],rx(.26));ANI.don(X,['Neck'],rx(.62));ANI.don(X,['Head'],rx(1.12));ANI.don(X,['Pelvis','Spine'],_q().setFromAxisAngle(_v(0,0,1),.10*Math.sin(A)*g));
  const eg=o.eg||0,yz=(x,z)=>clamp(z*-eg,-.3,.3);
  for(const[k,s,f]of[['L_',-1,0],['R_',1,Math.PI]]){const u=.5+.5*Math.sin(A+f)*g,b=.5+.5*Math.sin(A+f+Math.PI)*g,w=Math.max(0,Math.cos(A+f))*g;ANI.zincir(X);ANI.el(X,k,_v(s*(.20+.05*(1-u)),.055+.07*w+yz(0,-.55),-.36-.24*u),1,_v(s*1,.05,.55),ANI.YON.dayan);
   const q=rx(-2.75);ANI.ik(X,k+'Thigh',k+'Calf',k+'Foot',_v(s*(.13+.15*b),.10+yz(0,.9),.34+.84-.26*b),_v(s,.12,-.2));X.q[k+'Foot'].copy(DRS.fq??=ANI.ornek(ANI.yeni(),'dur',0).q[k+'Foot']).premultiply(q);if(X.q[k+'Toe0'])X.q[k+'Toe0'].copy(X.q[k+'Foot'])}
  ANI.kar(P0,X,p)},
 /* terli ve ıslak giysi: koyulaşır, parlar */
 yama(h){Object.assign(h.uniforms,DRS.u);h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDr;').replace('#include <begin_vertex>','vDr=position;\n#include <begin_vertex>');
  h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vDr;uniform float uTer,uIsl;').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
{float ax=abs(vDr.x),gv=1.-smoothstep(1.50,1.56,vDr.y),n_=.5+.5*sin(vDr.x*61.+sin(vDr.y*47.)*2.)*sin(vDr.y*53.+vDr.x*19.);
float t_=max(exp(-pow((vDr.y-1.36)/.10,2.)-pow(ax/.10,2.)),exp(-pow((vDr.y-1.33)/.075,2.)-pow((ax-.17)/.05,2.)));t_=smoothstep(.75-.6*uTer,1.-.45*uTer,t_+.16*n_)*smoothstep(.12,.5,uTer);
float w_=max(t_*gv,uIsl*smoothstep(0.,.35,uIsl*1.35-.35*(1.-smoothstep(.2,1.5,vDr.y))+.1*n_));diffuseColor.rgb*=mix(1.,mix(.84,.55,gv),w_);roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.42),max(w_,uTer*(1.-gv)*.6));}`)}};
