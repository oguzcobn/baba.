'use strict';
/* ==== Duruş (DRS): çömelerek yürüme ve yüzüstü sürünme; ter ve yağmurla ıslanan giysi; kıyafet değiştirince tanınmama ====
   d: 0 ayakta, 1 çömelmiş, 2 yüzüstü. k: 0-2 arası yumuşatılmış geçiş. */
const DRS={d:0,k:0,fz:0,ter:0,is:0,u:{uTer:{value:0},uIsl:{value:0}},UST:null,n:null,yuk:0,bak:0,gd:null,nw:0,
 gec(n){if(n===DRS.d)return;const o=OYN;if(n&&(!OYN.yerde()||SEMT.kavga||KVG.a||TASI.n||S.mode!=='ride'))return;if(n===2&&SLH.el>=0)SLH.koy();if(n!==1&&DRS.n&&!DRS.yuk)DRS.siperCik(1);DRS.d=n;o.kos=0;DRS.etiket();if(n&&!DRS.ip){DRS.ip=1;toast(n===1?'Çömeldin':'Yere yattın','Polis seni daha geç görür. '+(ETK.dok?'Aynı düğme sırayla süründürür, sonra kaldırır.':'C sırayla süründürür, sonra kaldırır; Q siper alır; boşluk hemen ayağa kaldırır.'))}},
 dongu(){if(DRS.n){DRS.siperCik();return}DRS.gec((DRS.d+1)%3)},
 etiket(){if(DRS.b){DRS.b.textContent=DRS.n?'Siper çık':['Eğil','Sürün','Kalk'][DRS.d];DRS.b.classList.toggle('on',DRS.d>0||!!DRS.n)}},
 kur(){const b=DRS.b=document.createElement('button');b.id='comel';b.setAttribute('aria-label','Eğil, sürün, kalk');$('padY').insertBefore(b,$('padY').firstChild);b.addEventListener('pointerdown',e=>{e.preventDefault();DRS.dongu()});DRS.etiket();
  addEventListener('keydown',e=>{if(e.repeat||e.code!=='KeyC'||S.mode!=='ride'||DLG_.acik||!OYN.yaya()||VHC.ak||!$('map').classList.contains('off')||document.getElementById('foto')?.classList.contains('on')||FOT.a||FOT.acik)return;DRS.dongu()});
  /* kıyafet değişince polis elindeki tarifle tanıyamaz; o an görüyorsa işe yaramaz */const g=KYF.giy;KYF.giy=async function(id,s){const e=KYF.id,r=await g.call(KYF,id,s);if(r!==false&&!s&&e!==KYF.id&&VIRA.aranma){const q=SEMT.devriye;if(!q||q.kayip>1||EVM.ic){VIRA.aranma=0;CZD.kaydet();SEMT.silPolis();toast('Tanınmadın','Üstünü değiştirdin; eldeki tarif sana uymuyor. Aranma bitti.')}else toast('Polis gördü','Gözünün önünde üst değiştirmek işe yaramaz.')}return r}},
 /* hız sınırı: çömelince yavaş yürüyüş, yerde sürünme */
 hiz(v){if(DRS.n)return Math.min(v,1.15);if(!DRS.d||!v)return v;if(v>2.4&&DRS.d===1){DRS.gec(0);return v}if(DRS.d===2&&DRS.uc(.92))return 0;return Math.min(v,DRS.d===1?1.05:.55)*(DRS.d===2?sm(1.2,1.9,DRS.k):1)},
 /* duvar / engel / araç yüzeyi yokla */
 yuzey(x,z,r,y){const p=hit(x,z,r,y);if(p)return p;if(y<S.y+1.35){const e=OYN.engel(x,z,r);if(e)return e}return null},
 /* Q tuşu: en yakın duvar, korkuluk, saksı veya araca siper al / siperden çık */
 siperTus(){const o=OYN;if(!o.yerde()||SEMT.kavga||KVG.a||TASI.n||S.mode!=='ride')return;
  if(DRS.n){DRS.siperCik();return}
  let en=null;const baz=o.ky;
  for(const ao of[0,.45,-.45,.95,-.95,1.55,-1.55,Math.PI]){
   const a=baz+ao,fx=Math.sin(a),fz=-Math.cos(a);
   for(let d=.26;d<=2.45;d+=.14){
    const x=S.x+fx*d,z=S.z+fz*d,p=DRS.yuzey(x,z,.24,S.y+.58);
    if(!p)continue;
    const l=Math.hypot(p[0],p[1]);if(l<.005)continue;
    const nx=p[0]/l,nz=p[1]/l,tx=x+p[0]+nx*.14,tz=z+p[1]+nz*.14;
    if(!o.gecer(tx,tz)||hit(tx,tz,.18,S.y+.55))break;
    const yuk=!!DRS.yuzey(x,z,.28,S.y+1.42);
    const skor=d+Math.abs(ao)*.42;
    if(!en||skor<en.skor)en={skor,nx,nz,tx,tz,yuk};
    break
   }
  }
  if(!en){toast('Siper bulunamadı','Duvar, korkuluk, bank veya araç yakınına gelip Q tuşuna bas.');return}
  DRS.n=[en.nx,en.nz];DRS.yuk=en.yuk?1:0;DRS.gd={x:en.tx,z:en.tz,t:0};DRS.nk=0;DRS.ay=0;DRS.sb=0;DRS.bak=0;
  if(!en.yuk){DRS.d=1}else if(DRS.d===2)DRS.d=0;
  o.kos=0;DRS.etiket();
  if(!DRS.is_){DRS.is_=1;toast('Siperdesin',en.yuk?'Yüksek siper: A/D ile yan kay, sağ tuşla nişan al, Q ile çık.':'Alçak siper: A/D ile kay, sağ tuşla üstünden nişan al, Boşluk ile üzerinden atla, Q ile çık.')}},
 siperCik(sessiz){if(!DRS.n)return;const a=DRS.yuk;DRS.n=null;DRS.gd=null;DRS.bak=0;DRS.sb=.55;SLH.yonA=undefined;if(!sessiz&&!a&&DRS.d===1)DRS.d=0;DRS.etiket()},
 /* alçak siperden Boşluk ile doğrudan üzerinden atla */
 siperAs(){if(!DRS.n||DRS.yuk)return false;const n=DRS.n,h=Math.atan2(-n[0],n[1]);DRS.siperCik(1);DRS.d=0;DRS.k=0;DRS.etiket();S.h=h;OYN.zip=.14;return OYN.tirman(h)},
 /* siper: duvara/araca sırtını yaslar, boyunca yan yan gider; nişanda başını kaldırır; duvardan öteye itince ayrılır */
 siper(hx,hz,hdf,dt){const o=OYN;
  if(DRS.n){
   if(DRS.gd){DRS.gd.t+=dt;const dx=DRS.gd.x-S.x,dz=DRS.gd.z-S.z,D=Math.hypot(dx,dz);if(D>.06&&DRS.gd.t<.45){const v=Math.min(4.8,D*11);const k=Math.min(1,dt*14);const nx=S.x+dx/D*v*dt,nz=S.z+dz/D*v*dt;if(!hit(nx,nz,.22,S.y+.55)&&o.gecer(nx,nz)){S.x=nx;S.z=nz}return[0,0,0]}DRS.gd=null}
   const n=DRS.n,p=DRS.yuzey(S.x-n[0]*.12,S.z-n[1]*.12,.68,S.y+.55);
   if(!p){/* köşe: duvar bitti */if((DRS.nk=(DRS.nk||0)+dt)>.16){DRS.siperCik(1)}return[0,0,0]}
   DRS.nk=0;const l=Math.hypot(p[0],p[1])||1,a=p[0]/l,b=p[1]/l;
   if(a*n[0]+b*n[1]>.45){n[0]+=(a-n[0])*Math.min(1,dt*6);n[1]+=(b-n[1])*Math.min(1,dt*6);const q=Math.hypot(n[0],n[1]);n[0]/=q;n[1]/=q}
   DRS.yuk=DRS.yuzey(S.x-n[0]*.28,S.z-n[1]*.28,.55,S.y+1.42)?1:0;
   if(!DRS.yuk&&DRS.d===0)DRS.d=1;
   if(key.sh&&hdf>.5){DRS.siperCik();return null}
   const dis=hdf?hx*n[0]+hz*n[1]:0;DRS.ay=dis>.72?(DRS.ay||0)+dt:0;if(DRS.ay>.20){DRS.siperCik();return null}
   const tx=-n[1],tz=n[0],u=hdf?hx*tx+hz*tz:0;if(Math.abs(u)<.22)return[0,0,0];
   const g=Math.sign(u);/* köşeden taşma */
   if(!DRS.yuzey(S.x+tx*g*.34-n[0]*.22,S.z+tz*g*.34-n[1]*.22,.56,S.y+.55))return[0,0,0];
   return[tx*g,tz*g,SLH.an>.3?.55:.88]
  }
  DRS.sb=Math.max(0,(DRS.sb||0)-dt);if(DRS.sb>0||DRS.k<.8||SLH.el>=0)return null;const p=hit(S.x,S.z,.46,S.y+.55);if(!p)return null;const l=Math.hypot(p[0],p[1]);if(l<.01||hdf&&(hx*p[0]+hz*p[1])/l>.2)return null;DRS.n=[p[0]/l,p[1]/l];DRS.yuk=hit(S.x,S.z,.52,S.y+1.42)?1:0;DRS.etiket();if(!DRS.is_){DRS.is_=1;toast('Siperdesin','Sırtın duvarda: polis yanına gelmeden seni zor görür. Q ile siper alıp çıkabilirsin.')}return[0,0,0]},
 don(o,dt){if(!DRS.n)return false;if(SLH.el>=0&&(SLH.an>.15||SLH.nis))return false;const a=Math.atan2(DRS.n[0],-DRS.n[1])-S.h;S.h+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*10);if(o.v>.1){const m=Math.atan2(o.vx,-o.vz)-S.h;SLH.yonA=Math.atan2(Math.sin(m),Math.cos(m))}else SLH.yonA=0;return true},
 uc(d){return hit(S.x+Math.sin(S.h)*d,S.z-Math.cos(S.h)*d,.16,S.y+.32)},
 alcal(){const bk=DRS.n&&!DRS.yuk?(DRS.bak||0):0,kc=DRS.k*(1-bk*.88);return kc<=1?.42*kc:lerp(.42,1.12,kc-1)},
 /* polisin görme menzili çarpanı */
 gor(){return(DRS.n&&!DRS.bak?.20:[1,.55,.28][DRS.d])*(skyI===2?.75:1)},
 tik(dt){const o=OYN;if(DRS.n&&!OYN.yerde()){DRS.siperCik(1)}DRS.nw=(DRS.nw||0)+((DRS.n?1:0)-(DRS.nw||0))*Math.min(1,dt*8);
  const peek=DRS.n&&!DRS.yuk&&SLH.el>=0&&(SLH.nis||SLH.an>.25)?1:0;DRS.bak=(DRS.bak||0)+(peek-(DRS.bak||0))*Math.min(1,dt*11);
  if(DRS.d&&!(OYN.yerde()||o.d==='YAKLAS')||S.mode!=='ride'&&DRS.d){DRS.d=0;DRS.etiket()}DRS.k+=clamp(DRS.d-DRS.k,-dt*2.8,dt*2.8);
  /* yatarken baş ve ayak duvara girmez: boş yana kayar */if(DRS.k>1.05){const on=DRS.uc(.78),ar=DRS.uc(-1.22),k=on&&!ar?-1:ar&&!on?1:0;if(on&&ar)DRS.gec(1);else if(k){const x=S.x+Math.sin(S.h)*k*dt*1.3,z=S.z-Math.cos(S.h)*k*dt*1.3;if(!hit(x,z,.25,S.y+.45)&&OYN.gecer(x,z)){S.x=x;S.z=z}}}
  const dis=!EVM.ic&&!VHC.ak&&!MKZ.some(m=>m.ic&&m.d(S.x,S.z)>0),ef=o.d==='DEPAR'?.022:o.d==='KOS'?.010:o.d==='SPOR'?.022:o.d==='TIRMAN'?.05:o.d==='BISIKLET'&&S.gas?.006:-.007;DRS.ter=clamp(DRS.ter+dt*ef,0,1);DRS.is=clamp(DRS.is+dt*(dis&&HAV.yag()&&S.z<5e4?(HAV.d==='saganak'?.05:.028):-.009),0,1);DRS.u.uTer.value=DRS.ter;DRS.u.uIsl.value=DRS.is},
 poz(o,dt){const N=DRS.nw||0,bk=DRS.bak||0,kc=DRS.k*(1-bk*.88);if(kc<=.002&&N<=.002)return;const P0=o.poz,c=sm(0,1,Math.min(1,kc)),p=sm(0,1,Math.max(0,kc-1)),UST=DRS.UST??=['Spine','Spine1','Spine2','Neck','L_Clavicle','R_Clavicle',...ANI.kolAd('L_'),...ANI.kolAd('R_')];
  if(c>.002){const P=ANI.zincir(P0),F={L_:P.L_Foot.clone(),R_:P.R_Foot.clone()},Q={L_:P0.q.L_Foot.clone(),R_:P0.q.R_Foot.clone()};P0.pel.y-=lerp(.36,.40,N)*c;P0.pel.z+=lerp(.13,.15,N)*c;ANI.don(P0,['Pelvis'],rx(-.30*c*(1-N)));ANI.don(P0,UST,rx(lerp(-.62,.06,N)*c));ANI.don(P0,['Head'],rx(-.12*c*(1-N)));for(const k of['L_','R_']){const s=k==='L_'?-1:1,H=F[k];H.x+=s*lerp(.05,.09,N)*c;H.z-=.18*N*c;H.z+=(s<0?-.10:.12)*c*(1-Math.min(1,(o.vg||0)*1.5));ANI.zincir(P0);ANI.ik(P0,k+'Thigh',k+'Calf',k+'Foot',H,_v(s*.30,.25,-1));P0.q[k+'Foot'].copy(Q[k])}}
  else if(N>.02){/* yüksek duvara ayakta sırt yaslama */P0.pel.z+=.08*N;ANI.don(P0,UST,rx(.06*N))}
  if(N>.02&&p<=0&&SLH.el<0){/* silahsızken avuçlar duvarda */ANI.zincir(P0);for(const k of['L_','R_']){const s=k==='L_'?-1:1;ANI.el(P0,k,_v(s*.34,P0.pel.y+.24,.24),N*.9,_v(s,-.1,.4),ANI.YON.asagi)}}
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
