'use strict';
/* ==== Evrensel etkileşim motoru + girdi ====
   Her nesne: {id, tur, ad, p:[x,y,z] ya da ()=>[x,y,z], m: uzaklık, yf: izin verilen kot farkı, kosul(), ey:[{ad, kosul(), yap(o)}], uz: görüş hattı aranmaz}
   Duran nesneler 8 m'lik ızgaradadır; yalnız oyuncunun çevresindeki 9 göz taranır. Hareketliler (NPC, yaya, bisiklet) çevre listesinden gelir. */
const ETK={dok:matchMedia('(pointer:coarse)').matches,cb:{on:0,x:0,y:0},a:'',N:new Map,G:new Map,H:8,hed:null,say:0,
 _k:(x,z)=>Math.floor(x/8)*65536+Math.floor(z/8),
 ekle(o){if(ETK.N.has(o.id))ETK.sil(o.id);o={m:1.7,yf:1.3,...o};ETK.N.set(o.id,o);const p=typeof o.p==='function'?o.p():o.p;o.k=ETK._k(p[0],p[2]);(ETK.G.get(o.k)||ETK.G.set(o.k,[]).get(o.k)).push(o);return o},
 sil(id){const o=ETK.N.get(id);if(!o)return;ETK.N.delete(id);const L_=ETK.G.get(o.k);L_.splice(L_.indexOf(o),1);if(ETK.hed===o)ETK.hed=null},
 /* görüş hattı: göğüsten nesneye, duvar kutularına takılıyor mu */
 gorus(p,pay=.45){const x=S.x,z=S.z,y=S.y+1.15,dx=p[0]-x,dz=p[2]-z,dy=p[1]-y,D=Math.hypot(dx,dz),n=Math.ceil((D-pay)/.18);for(let i=1;i<=n;i++){const t=i*.18/D;if(hit(x+dx*t,z+dz*t,.02,y+dy*t))return false}return true},
 eylemler(o){return(typeof o.ey==='function'?o.ey():o.ey).filter(e=>!e.kosul||e.kosul(o))},
 /* oyuncunun hâline, bakışına, uzaklığa, kota ve görüş hattına göre en uygun nesne */
 ara(){ETK.hed=null;ETK.say=0;if(S.mode!=='ride'||DLG_.acik||!OYN.yerde())return null;const A=[];const bak=(o,p)=>{ETK.say++;const dx=p[0]-S.x,dz=p[2]-S.z,D=Math.hypot(dx,dz);if(D>o.m||Math.abs(p[1]-S.y-(o.yo||0))>o.yf)return;const h=Math.atan2(dx,-dz),a=Math.abs(Math.atan2(Math.sin(h-S.h),Math.cos(h-S.h))),b=Math.abs(Math.atan2(Math.sin(h-OYN.ky),Math.cos(h-OYN.ky)));if(D>.55&&Math.min(a,b)>1.25)return;A.push([D/o.m+Math.min(a,b)*.55-(o.on||0),o,p])};
  const i=Math.floor(S.x/8),j=Math.floor(S.z/8);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const o of ETK.G.get((i+a)*65536+j+b)||[])bak(o,typeof o.p==='function'?o.p():o.p);
  const B=OYN.bis;if(B&&OYN.uzak()<2.4&&Math.abs(B.y-S.y)<1)A.push([OYN.uzak()/2.4+.1,ETK.BIS,[B.x,B.y+.6,B.z]]);
  for(const o of NPC.etk())bak(o,o.p());
  /* sıradan yaya, kapı ya da görev nesnesinin düğmesini kapatmasın */const yy=o=>String(o.id).startsWith('yaya')?1:0;A.sort((x,y)=>yy(x[1])-yy(y[1])||x[0]-y[0]);for(const[,o,p]of A){if(o.kosul&&!o.kosul(o))continue;if(!o.uz&&!ETK.gorus(p,o.pay))continue;if(!ETK.eylemler(o).length)continue;return ETK.hed=o}return null},
 BIS:{id:'bisiklet',tur:'bisiklet',ad:'Bisiklet',ey:[{ad:'Bisiklete bin',kosul:()=>!OYN.bis?.yat,yap:()=>OYN.bin()},{ad:'Bisikleti kaldır',kosul:()=>!!OYN.bis?.yat,yap:()=>KZA.kaldir()}],pay:.7},
 /* şu an E ve Q'nun yapacağı işler */
 simdi(){if(S.mode!=='ride'||DLG_.acik)return[];if(VHC.ak){if(OYN.d!=='ARACTA')return[];const v=VHC.ak,q=GRV.arac(v),D_=DLM.simdi(v);if(D_&&D_.length>2)return D_;return[...(D_||[]),...(q?[q]:[]),{ad:v.tekne?'Rıhtıma çık':v.iki?'Motordan in':'Araçtan in',yap:()=>VHC.in()},...(v.kol&&!VHC.oto&&!v.taksi?[{ad:'Sürücü koltuğuna geç',yap:()=>{v.kol=0;OYN.gecisle(.6);VHC.calistir(v)}}]:[])]}if(TASI.n)return TASI.simdi();if(SEMT.kavga)return SEMT.tuslar();
  if(SEMT.devriye?.yakin&&OYN.yerde())return[{ad:'İfade ver',yap:()=>SEMT.ifade()}];
  const kisi=YASAM.alici();
  if(kisi&&kisi.gor&&OYN.yerde()&&Math.hypot(kisi.x-S.x,kisi.z-S.z)<2.5&&Math.abs(kisi.y-S.y)<1.3&&ETK.gorus([kisi.x,kisi.y+1.2,kisi.z]))return [{ad:kisi.ad+' • Paketi ver',yap:()=>YASAM.teslim(kisi)}];
{const q=GRV.elde();if(q)return[q]}if(OYN.d==='BISIKLET')return[{ad:'Bisikletten in',yap:()=>OYN.in()}];
  if(OYN.oturuyor()){const c=OYN.cay,L_=[];if(c&&!c.icer&&c.kal>0)L_.push({ad:'Çaydan yudum al',yap:()=>{c.icer=1;c.u=0}});if(GRV.not&&GRV.f.anl&&OYN.otr.m===1&&!GRV.nA)L_.unshift({ad:'Notu al',yap:()=>GRV.notAl()});const k=NPC.karsi();if(k&&!c?.icer)L_.push({ad:k.ad+' ile konuş',yap:()=>DLG_.ac(k)});if(OYN.otr.masa&&!c&&!CAY.sip&&NPC.L.hasan?.gor)L_.unshift({ad:'Çay söyle',yap:()=>caySoyle()});if(OYN.otr.man)L_.push({ad:OYN.man?'Manzaradan çık':'Manzarayı izle',yap:()=>{OYN.man=OYN.man?0:1;S.ly=S.lp=0}});if(!c?.icer)L_.push({ad:'Kalk',yap:()=>OYN.kalk()});return L_.length>2?[L_[0],L_.at(-1),...L_.slice(1,-1)]:L_}
  const o=ETK.hed;return o?ETK.eylemler(o).map(e=>({ad:e.ad,yap:()=>e.yap(o)})):[]},
 e(i=0){if(S.mode!=='ride'||!$('map').classList.contains('off'))return;if(OYN.yaya())ETK.ara();const L_=ETK.simdi();if(L_[i]){L_[i].yap();ETK.a='?';ETK.yenile()}else if(!i&&OYN.yerde()&&OYN.bis&&OYN.uzak()>2.4&&!DLG_.acik)toast('Yakında bir şey yok',`Bisikletin ${OYN.uzak()<950?Math.round(OYN.uzak())+' m':(OYN.uzak()/1000).toFixed(1).replace('.',',')+' km'} ötede, bıraktığın yerde. Telefondan yanına getirtebilirsin.`)},
 zipla(){if(SEMT.kavga)return;if(KVG.siyril()||KVG.a)return;if(S.mode==='ride'&&OYN.yaya())OYN.zip=.14},
 /* düğmeler ve ipucu */
 yenile(){const ar=!!VHC.ak,y=OYN.yaya()&&!ar;$('hud').classList.toggle('yaya',y);if(ETK.ar!==ar){ETK.ar=ar;$('hud').classList.toggle('arac',ar);const t=ar&&VHC.ak.tekne;$('gas').textContent=ar?t?'İleri':'Gaz':'Pedal';$('br').textContent=t?'Geri':'Fren';$('hud').classList.toggle('tekne',!!t)}$('hud').classList.toggle('oturan',['OTURMA','OTURUR','KALKMA'].includes(OYN.d));const L_=ETK.simdi(),s=L_.slice(0,3).map(e=>e.ad).join('|');if(s!==ETK.a){ETK.a=s;['etk','etk2','etk3'].forEach((id,i)=>{const b=$(id),e=L_[i];b.classList.toggle('off',!e);if(e){b.innerHTML=`<kbd>${'EQR'[i]}</kbd><span></span>`;b.lastChild.textContent=e.ad}})}$('kos').classList.toggle('on',!!OYN.kos)},
 kur(){['etk','etk2','etk3'].forEach((id,i)=>$(id).onclick=()=>ETK.e(i));$('tTel').onclick=()=>DLG_.telefon();const z=$('zip');z.addEventListener('pointerdown',e=>{e.preventDefault();z.classList.add('on');ETK.zipla()});for(const n of['pointerup','pointercancel','lostpointercapture'])z.addEventListener(n,()=>z.classList.remove('on'));
  for(const[id,f,g]of[['eld',()=>{key.el=1},()=>{key.el=0}],['krn',()=>VSES.korna([S.x,S.y+1,S.z],VHC.ak?.tekne?.45:VHC.ak?.iki?1.35:1),()=>{}],['frl',()=>{if(VHC.ak)VHC.ak.far=VHC.ak.far?0:1},()=>{}]]){const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();b.classList.add('on');f()});for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>{b.classList.remove('on');g()})}
  $('kos').addEventListener('pointerdown',e=>{e.preventDefault();OYN.kos=OYN.kos?0:1;ETK.yenile()});
  // yürüyüş çubuğu
  const j=$('cubuk'),t=j.firstElementChild,C=ETK.cb;let id=null;const hr=e=>{const r=j.getBoundingClientRect(),R=r.width/2-14;let x=(e.clientX-r.left-r.width/2)/R,y=(e.clientY-r.top-r.height/2)/R;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}C.x=x;C.y=-y;t.style.transform=`translate(${x*R*.72}px,${y*R*.72}px)`},bit=e=>{if(id!==e.pointerId)return;id=null;C.on=C.x=C.y=0;t.style.transform=''};
  j.addEventListener('pointerdown',e=>{if(id!==null)return;e.preventDefault();id=e.pointerId;C.on=1;try{j.setPointerCapture(id)}catch(_){}hr(e)});j.addEventListener('pointermove',e=>{if(id===e.pointerId)hr(e)});for(const n of['pointerup','pointercancel','lostpointercapture'])j.addEventListener(n,bit);
  addEventListener('keydown',e=>{if(S.mode!=='ride'||DLG_.acik||!$('map').classList.contains('off'))return;if(e.code==='ShiftLeft'||e.code==='ShiftRight')key.sh=1;else if(!e.repeat){const i=['KeyE','KeyQ','KeyR'].indexOf(e.code);if(i===2&&!SEMT.kavga&&SLH.rTus())return;if(i>=0)ETK.e(i);else if(e.code==='KeyT')DLG_.telefon();else if(e.code==='KeyK'&&!GRV.isaret)GRV.siradakiBasla()}});addEventListener('keyup',e=>{if(e.code==='ShiftLeft'||e.code==='ShiftRight')key.sh=0});
  ETK.yenile()}};
