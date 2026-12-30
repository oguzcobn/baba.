'use strict';
/* ==== Vücut (VCT): kilo, kas, kardiyo. Yenen kaloriyle harcanan kalorinin farkı kiloyu, antrenman kası, koşu kardiyoyu değiştirir.
   Sayılar oyun içindir (hızlandırılmış), beslenme önerisi değildir. Gövde, köşe gölgelendiricide bel, göğüs, omuz ve yüzden kalınlaşır. ==== */
const VCT={kg:78,kas:10,kar:10,u:{uKg:{value:0},uKas:{value:0}},g:{kg:0,kas:0},say:0,son:{},
 oku(){try{const k=JSON.parse(localStorage.getItem('trabzon-vucut')||'null');if(k)for(const a of['kg','kas','kar'])if(Number.isFinite(k[a]))VCT[a]=k[a]}catch(e){}VCT.kg=clamp(VCT.kg,56,125);VCT.kas=clamp(VCT.kas,0,100);VCT.kar=clamp(VCT.kar,0,100);VCT.son={kg:VCT.kg,kas:Math.floor(VCT.kas/10),kar:Math.floor(VCT.kar/10)}},
 kaydet(){try{localStorage.setItem('trabzon-vucut',JSON.stringify({kg:+VCT.kg.toFixed(2),kas:+VCT.kas.toFixed(1),kar:+VCT.kar.toFixed(1)}))}catch(e){}},
 KC:{cips:520,cikolata:480,cekirdek:420,findik:460,gazoz:180,su:0,elma:70,muz:110,portakal:70,armut:80,nar:120,seftali:60,uzum:140,simit:320,ayran:90,tost:430,ekmek:380,sut:160,peynir:300},
 /* yemek: g tokluk; döndürdüğü değer aynen eklenir */
 ye(g,id){const k=VCT.KC[id]??g*13;VCT.kg=clamp(VCT.kg+k/2100,56,125);return g},
 yak(k){VCT.kg=clamp(VCT.kg-k/2100,56,125)},
 hiz(){return clamp(1+(VCT.kar-10)*.0012-Math.max(0,VCT.kg-88)*.006-Math.max(0,64-VCT.kg)*.008,.78,1.12)},
 yor(){return clamp(1.12-VCT.kar*.006+Math.max(0,VCT.kg-88)*.012,.5,1.5)},
 ozet(){return`Kilo ${VCT.kg.toFixed(1).replace('.',',')} kg   •   Kas %${Math.round(VCT.kas)}   •   Kardiyo %${Math.round(VCT.kar)}`},
 sahil(){return S.x>-4800&&S.x<-1400&&typeof SHL!=='undefined'&&SHL.yolda(S.x,S.z)},
 kasla(n){const o=VCT.kas;VCT.kas=clamp(o+n*(1-o/115),0,100);return VCT.kas-o},
 yama(m){if(!m||m.userData.vct)return;m.userData.vct=1;const es=m.onBeforeCompile,ck=m.customProgramCacheKey;m.onBeforeCompile=(h,r)=>{es&&es.call(m,h,r);Object.assign(h.uniforms,VCT.u);h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nuniform float uKg,uKas;').replace('#include <begin_vertex>',`#include <begin_vertex>
{vec3 p_=position,n_=normalize(normal);float ax=abs(p_.x),kg=uKg>0.?uKg:uKg*.42,ort=1.-smoothstep(.17,.25,ax),be=exp(-pow((p_.y-1.05)/.125,2.))*ort,on=smoothstep(-.3,.9,-n_.z);
float s_=be*(.022+.066*on)+exp(-pow((p_.y-1.28)/.10,2.))*ort*.020+exp(-pow((p_.y-.80)/.15,2.))*(1.-smoothstep(.20,.27,ax))*.016+exp(-pow((p_.y-1.60)/.055,2.))*(1.-smoothstep(.07,.11,ax))*.010;
float k_=exp(-pow((p_.y-1.33)/.07,2.))*ort*on*.016+smoothstep(.15,.22,ax)*smoothstep(1.02,1.16,p_.y)*(1.-smoothstep(1.52,1.60,p_.y))*.011+exp(-pow((p_.y-1.44)/.045,2.))*smoothstep(.08,.15,ax)*.010;
transformed+=n_*(s_*kg+k_*uKas);}`);DRS.yama(h)};m.customProgramCacheKey=function(){return(ck?ck.call(m):'')+'vct2'};m.needsUpdate=true},
 tik(dt){if(!MAN.ok)return;if(EVM.ic)TRB.tik(dt);if((VCT.y_=(VCT.y_||0)-dt)<=0){VCT.y_=.7;MAN.g.traverse(o=>{if(o.isSkinnedMesh)for(const m of[].concat(o.material))VCT.yama(m)})}
  const a=clamp((VCT.kg-78)/30,-.75,1.35),b=clamp((VCT.kas-10)/90,-.1,1);VCT.u.uKg.value+=(a-VCT.u.uKg.value)*Math.min(1,dt*2);VCT.u.uKas.value+=(b-VCT.u.uKas.value)*Math.min(1,dt*2);
  if(S.mode!=='ride'||DLG_.acik||document.hidden)return;const o=OYN,dep=o.d==='DEPAR',kos=o.d==='KOS',ped=o.d==='BISIKLET'&&S.gas,sp=o.d==='SPOR';VCT.yak(dt*(dep?3.2:kos?2.3:ped?1.5:o.d==='YURU'?.9:.62)*(VIRA.tokluk<=0?1.6:1));
  if(dep||kos||ped){const q=VCT.sahil()?1.7:1;VCT.kar=clamp(VCT.kar+dt*(dep?.13:kos?.10:.045)*q*(1-VCT.kar/112),0,100);if(q>1&&!VCT.sh&&(dep||kos)){VCT.sh=1;toast('Sahil koşusu','Kardiyo burada daha hızlı artar.')}}
  const h=VCT.hiz();if(VCT.h_!==h){VCT.h_=h;const B=VCT.B??={...o.HIZ};o.HIZ.kos=B.kos*h;o.HIZ.depar=B.depar*h}
  if((VCT.say+=dt)>12){VCT.say=0;VCT.kaydet();const s=VCT.son,K=Math.floor(VCT.kar/10),M=Math.floor(VCT.kas/10);if(K>s.kar)toast('Kardiyon gelişti',`Kardiyo %${Math.round(VCT.kar)}. Daha uzun koşar, daha az yorulursun.`);else if(M>s.kas)toast('Güçlendin',`Kas %${Math.round(VCT.kas)}.`);else if(VCT.kg>s.kg+3){toast('Kilo aldın',VCT.ozet().split('   •')[0]+'. Koşu ve spor fazlasını eritir.');s.kg=VCT.kg}else if(VCT.kg<s.kg-3){toast('Kilo verdin',VCT.ozet().split('   •')[0]+(VCT.kg<66?'. Bir şeyler yemeyi unutma.':'.'));s.kg=VCT.kg}s.kar=Math.max(s.kar,K);s.kas=Math.max(s.kas,M)}}};
VCT.oku();
