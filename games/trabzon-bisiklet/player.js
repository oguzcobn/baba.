'use strict';
/* ==== Oyuncu: bisikletten bağımsız yürüyen karakter ve hareket durum makinesi ====
   S.mode 'ride' kaldı: "oyuncu yerde" demektir; ses, ışık, ot, etiket ve harita S.x/S.z'yi okumayı sürdürür.
   OYN.d bisiklette mi, yürüyor mu, koşuyor mu, havada mı olduğunu tutar. Bisiklet bırakıldığı yerde kalır (OYN.bis). */
const YERDE=['BEKLE','YURU','KOS','DEPAR','KONMA'],YG=['ZIPLA','DUS','YAKLAS','TIRMAN','EYLEM','YUZ'];
const DRM={
 BISIKLET:{g:['FREN','KAZA']},KAZA:{g:['KALKIS']},KALKIS:{g:['BEKLE']},FREN:{g:['INIS','BISIKLET']},INIS:{g:['BEKLE']},
 BEKLE:{g:['BINARAC','YURU','KOS','DEPAR',...YG]},YURU:{g:['BEKLE','KOS','DEPAR',...YG]},KOS:{g:['BEKLE','YURU','DEPAR',...YG]},DEPAR:{g:['BEKLE','YURU','KOS',...YG]},
 ZIPLA:{g:['DUS','KONMA','TIRMAN','YUZ']},DUS:{g:['KONMA','YUZ']},KONMA:{g:['BEKLE','YURU','KOS','DEPAR',...YG]},
 YUZ:{g:['BEKLE','YURU','KOS','ZIPLA','TIRMAN']},
 TIRMAN:{g:['BEKLE']},EYLEM:{g:['BEKLE']},
 YAKLAS:{g:['BINIS','BEKLE','OTURMA','EYLEM','BINARAC']},BINARAC:{g:['ARACTA']},ARACTA:{g:['INARAC']},INARAC:{g:['BEKLE']},BINIS:{g:['BISIKLET']},
 OTURMA:{g:['OTURUR']},OTURUR:{g:['KALKMA']},KALKMA:{g:['BEKLE']}};
const OYN={d:'BISIKLET',t:0,g:new THREE.Group(),v:0,vx:0,vz:0,vy:0,ky:0,faz:0,sn:0,cok:0,cokH:0,hv:0,sol:0,sag:0,eg:0,yan:-1,bis:null,kos:0,kosT:0,zip:0,yer:0,suW:0,suDer:0,suT:0,
 dy:[],ky2:{},us:null,otr:null,bo:null,uz:0,zm:1,kl:0,son_:{},
 HIZ:{yuru:1.7,kos:3.6,depar:6.2,yuz:1.65,yuzHiz:2.65},ZIP:4.3,YC:11.5,R:.28,BAS:.5,INS:1.9,BIN:1.8,
 yaya(){return OYN.d!=='BISIKLET'&&OYN.d!=='FREN'},
 yerde(){return YERDE.includes(OYN.d)},oturuyor(){return OYN.d==='OTURUR'},
 gec(d){if(d===OYN.d)return true;if(!DRM[OYN.d].g.includes(d))return false;OYN.onceki=OYN.d;OYN.d=d;OYN.t=0;OYN.hrk=0;ETK.yenile();return true},
 kur(){const o=OYN;o.poz=ANI.yeni();o.esk=ANI.yeni();o.kr=1;o.sele=ANI.yeni();o.ayak=ANI.yeni();scene.add(o.g);o.g.visible=false;
  // park ayağı
  o.ayk=tube(lean,_v(-.05,.30,.16),_v(-.17,.012,.20),.009,mK);o.ayk.visible=false},
 /* ---- inme ---- */
 /* yan nokta uygun mu: engel yok, kot farkı küçük, su/sınır değil */
 yanNokta(s,x,z,h,y){const c=Math.cos(h),n=Math.sin(h),X=ANI.INX*s,Z=ANI.INZ,px=x+X*c-Z*n,pz=z+X*n+Z*c,gy=ground(px,pz,y+1);if(hit(px,pz,.24,gy+.5)||Math.abs(gy-y)>.38||!OYN.gecer(px,pz))return null;for(const t of[.35,.7]){const a=x+(px-x)*t,b=z+(pz-z)*t;if(Math.abs(ground(a,b,y+1)-y)>.4)return null}return{x:px,z:pz,y:gy,s,dy:gy-y}},
 gecer(x,z){if(mkY(x,z)!==null)return true;if(z>5e4)return MCK.ic(x,z);if(z>2e4){const p=suSin(x,z);return Math.hypot(p[0]-x,p[1]-z)<.3}if(golD(x,z)>-.6)return true;if(rhIn(x,z))return rhSD(x,z)>-220&&Math.hypot(x-RH0[0],z-RH0[1])<950&&rhW(x,z)<190;return(inland(x,z)>-220||LIMY(x,z))&&x>GX+250&&x<GX+NX*G-250&&z<GZ+NZ*G-250},
 bul(x,z,h,y){for(const s of[-1,1]){const q=OYN.yanNokta(s,x,z,h,y);if(q)return q}return null},
 in(){const o=OYN;if(o.d!=='BISIKLET'||S.mode!=='ride')return;if(!ANI.ok||!MAN.ok){toast('Karakter yükleniyor','Birkaç saniye sonra tekrar dene.');return}$('tAuto').setAttribute('aria-pressed',false);S.auto=null;o.gec('FREN')},
 inBasla(){const o=OYN,q=o.bul(S.x,S.z,S.h,S.y);if(!q){o.gec('BISIKLET');toast('Burada inilmez','İki yanın da kapalı ya da çok dik. Biraz ilerleyip tekrar dene.');return}
  S.v=0;S.st=0;S.gy=0;o.bis=o.dur_(S.x,S.z,S.h,S.y);S.y=o.bis.y;S.pitch=o.bis.p;q.dy=q.y-S.y;o.hd=q;o.yan=q.s;poseMan(S.ped,0,0,S.tm||0,0,0);ANI.seleOku(o.sele);o.sahneye();o.sn=0;o.gec('INIS')},
 dur_(x,z,h,y){const f=[Math.sin(h),-Math.cos(h)],gA=ground(x-f[0]*.5,z-f[1]*.5,y+1),gO=ground(x+f[0]*.56,z+f[1]*.56,y+1),e=clamp(gO-gA,-.6,.6);return{x,z,h,y:gA+e*.5/1.06,p:Math.atan2(e,1.06),ped:S.ped}},
 /* karakter ağını bisikletten ayırıp sahneye al / geri ver */
 sahneye(){if(MAN.g.parent!==OYN.g)OYN.g.add(MAN.g);OYN.g.visible=true},
 bisiklete(){if(MAN.g.parent!==lean)lean.add(MAN.g);OYN.g.visible=false},
 /* harita geçişi ve uçuş: bisikletteysen bisikletle, yayaysan yaya gidersin; bisiklet bıraktığın yerde kalır */
 sifirla(){const o=OYN;DVN.b=DVN.z=null;DVN.yT=0;if(VHC.ak)VHC.kes();TASI.at();o.v=o.vx=o.vz=o.vy=o.vg=0;o.kos=0;o.us=null;o.otr=null;o.man=0;o.cay=null;if(o.d==='BISIKLET')return;if(o.bis)o.bis.yat=0;if(o.d==='BINIS'||o.d==='FREN'){o.d='BISIKLET';o.t=0;o.bis=null;o.bisiklete();o.ayk.visible=false;lean.rotation.set(0,0,0);bar.rotation.y=0;S.v=0;S.st=0;S.gy=0;poseMan(S.ped,0,0,S.tm||0,0,0)}else{o.d='BEKLE';o.t=0;o.tas=1;o.hv=o.cok=o.sol=o.sag=o.eg=0;o.kr=1}ETK.yenile()},
 /* yeni yere konduktan sonra: karakteri oraya al */
 yerles(){const o=OYN;if(!o.yaya()||!ANI.ok)return;o.tas=0;for(let k=0;k<40&&(hit(S.x,S.z,o.R,S.y+.6)||!o.gecer(S.x,S.z));k++){const a=k*2.4,d=.4+k*.14;const x=S.x+Math.cos(a)*d,z=S.z+Math.sin(a)*d;if(!hit(x,z,o.R,ground(x,z)+.6)&&o.gecer(x,z)){S.x=x;S.z=z;break}}S.y=o.zem(S.x,S.z,ground(S.x,S.z)+.3);o.ky=S.h;S.ly=0;o.canlandir(0)},
 /* bisikleti isteyerek yanına getirme (telefon menüsü) */
 cagir(){const o=OYN;if(!o.yaya()||!o.bis||!o.yerde())return false;for(let i=0;i<24;i++){const a=o.ky+1.57+i*2.4,d=1.5+i*.12,x=S.x+Math.sin(a)*d,z=S.z-Math.cos(a)*d,y=ground(x,z,S.y+1);if(mkY(x,z)!==null&&mkY(x,z,1)!==null&&MKZ.some(m=>m.ic&&m.d(x,z)>0)||hit(x,z,.6,y+.5)||!o.gecer(x,z)||Math.abs(y-S.y)>.6)continue;const b=o.dur_(x,z,S.h,y);if(!o.bul(x,z,S.h,b.y))continue;o.bis=b;o.park();return true}return false},
 /* ---- binme ---- */
 uzak(){const b=OYN.bis;return b?Math.hypot(b.x-S.x,b.z-S.z):1e9},
 bin(){const o=OYN,b=o.bis;if(!b||!o.yerde()||o.uzak()>2.4||Math.abs(b.y-S.y)>1)return false;if(b.yat)return KZA.kaldir();
  // iki yandan yakın olanı seç; öbür yana geçilecekse bisikletin önünden ya da arkasından dolaş
  const L_=[-1,1].map(s=>o.yanNokta(s,b.x,b.z,b.h,b.y)).filter(Boolean).sort((p,q)=>Math.hypot(p.x-S.x,p.z-S.z)-Math.hypot(q.x-S.x,q.z-S.z));if(!L_.length){toast('Bisiklete yaklaşılamıyor','Yanı kapalı; diğer taraftan dene.');return false}const q=L_[0],c=Math.cos(b.h),n=Math.sin(b.h),yn=(S.x-b.x)*c+(S.z-b.z)*n;q.h=b.h;q.yol=[];if(yn*q.s<-.05){const il=(S.x-b.x)*n-(S.z-b.z)*c,k=(il>0?1:-1)*1.35;for(const u of[-.75,.75])q.yol.push([b.x+n*k+c*u*q.s,b.z-c*k+n*u*q.s])}
  q.bit=()=>{o.yan=q.s;poseMan(o.bis.ped,0,0,S.tm,0,0);S.ped=o.bis.ped;ANI.seleOku(o.sele);o.kx=S.x-q.x;o.kz=S.z-q.z;o.gec('BINIS');o.gecis(0)};return o.yakla(q)},
 /* ---- bir noktaya kendi yürüyerek git, dön, sonra işi yap. Yol tıkanırsa ışınlanmaz, vazgeçer ---- */
 yakla(q){const o=OYN;o.hd=q;o.hi=0;o.ht=0;o.hm=1e9;return o.gec('YAKLAS')},
 /* ---- oturma: yer = {x,y,z,h,yan?} oturulan nokta ve bakış yönü ---- */
 OTZ:.46,
 otur(yer,bit){const o=OYN;if(!o.yerde()||!ANI.ok2)return false;if(OTM.dolu(yer)){toast('Dolu','Burada biri oturuyor.');return false}OTM.hy=yer;if(yer.r)return OTM.otur(yer,bit);const f=[Math.sin(yer.h),-Math.cos(yer.h)],r=[Math.cos(yer.h),Math.sin(yer.h)],q={x:yer.x+f[0]*o.OTZ,z:yer.z+f[1]*o.OTZ,h:yer.h,y:S.y,ser:1,yol:[]};
  // sandalyenin yanından gir: boş olan ve yakın olan yan
  if(yer.masa){const L_=[-1,1].map(s=>[yer.x+r[0]*s*.66+f[0]*.12,yer.z+r[1]*s*.66+f[1]*.12]).filter(p=>!hit(p[0],p[1],.16,S.y+.6)&&!NPC.dolu(p[0],p[1],.4)).sort((a,b)=>Math.hypot(a[0]-S.x,a[1]-S.z)-Math.hypot(b[0]-S.x,b[1]-S.z));if(L_[0])q.yol.push(L_[0])}else q.yol.push(...OTM.yol(yer));
  q.bit=()=>{if(OTM.dolu(yer)){o.gec('BEKLE');toast('Dolu','Buraya senden önce biri oturdu.');return}o.otr=yer;o.kyy=S.y-yer.y;o.kx=S.x-q.x;o.kz=S.z-q.z;o.sx=q.x;o.sz=q.z;o.gecisle();o.gec('OTURMA');bit&&bit()};return o.yakla(q)},
 kalk(){const o=OYN;if(o.d!=='OTURUR')return false;o.man=0;o.cay=null;if(o.otr.r&&o.sku>0){o.skc=1;return true}o.gecisle();return o.gec('KALKMA')},
 /* kısa eylem: gövdenin üstünde (yürürken de) ya da tüm gövdeyle */
 eylem(ad,o_={}){const o=OYN,k=ANI.k[ad];if(!k&&!o_.poz)return false;const T=o_.T||(k?k.T:1);if(o_.tam){if(!o.yerde())return false;o.ey={ad,T,u0:o_.u0||0,u1:o_.u1||1,h:o_.h,an:o_.an||.5,yap:o_.yap,bit:o_.bit,el:o_.el,poz:o_.poz};o.vx=o.vz=0;o.gecisle(o_.gec||.24);return o.gec('EYLEM')}if(!k)return false;o.us={ad,T,t:0,w:o_.w||1,d:o_.d,suz:o_.suz||ANI.UST};return true},
 /* poz sıçramasın: o anki poz saklanır, yenisi .25 sn'de üstüne biner */
 gecisle(s=.28){if(OYN.poz){ANI.kopya(OYN.esk,OYN.poz);OYN.kr=0;OYN.krs=s}},
 /* ---- her kare ---- */
 guncelle(dt){const o=OYN;o.t+=dt;DVN.bakTik(dt);DVN.fareTik();
  if(o.d==='BISIKLET'){const v=S.v,X=S.x,Z=S.z,h=S.h;ride(dt);KENT.bisiklet(v);if(o.d==='BISIKLET')TRF.bisCarp();if(o.d==='BISIKLET')KZA.yokla(dt,v,X,Z,h);return}
  if(o.d==='FREN'){const u=key.up,a=key.dn;key.up=0;key.dn=S.v>.35?1:0;ride(dt);TRF.bisCarp();key.up=u;key.dn=a;if(S.v<=.35||o.t>4)o.inBasla();return}
  S.v=0;o.sn+=dt;S.tm=(S.tm||0)+dt;if(SLH.olu){SLH.oluTik(dt);o.park();return}if(o.d==='KAZA'||o.d==='KALKIS'){KZA.tik(dt);KZA.bis(dt);o.park();return}KZA.bis(dt);if(o.tas)o.yerles();if(o.d==='BINARAC'||o.d==='ARACTA'||o.d==='INARAC'){VHC.guncelle(dt);o.park();return}o.cevre();
  if(o.d==='INIS'||o.d==='BINIS')o.gecis(dt);else if(o.d==='OTURMA'||o.d==='OTURUR'||o.d==='KALKMA')o.oturus(dt);else if(o.d==='CEKIS')OTM.cekis(dt);else if(o.d==='SPOR')SPR.tik(dt);else if(o.d==='EYLEM'||o.d==='TIRMAN')o.ozel(dt);else o.yuru(dt);o.park()},
 /* çevredeki hareketli engeller: arabalar kutu, insanlar daire */
 cevre(){const L_=OYN.dy;L_.length=0;for(const o of[cars,dol])for(const c of o.a){if(!c.r)continue;const x=c.gx??c.x,z=c.gz??c.z;if(Math.abs(x-S.x)<9&&Math.abs(z-S.z)<9&&Math.abs((c.gy??ground(x,z,S.y+1))-S.y)<2.2)L_.push({x,z,c:Math.cos(c.hh),s:Math.sin(c.hh),hx:TRF.hx(c),hz:c.L/2})}
  for(const v of VHC.yk){if(v.tekne||v===VHC.ak||Math.abs(v.p.y-S.y)>=2.2)continue;const R=v.L/2+4;if(Math.abs(v.x-S.x)<R&&Math.abs(v.z-S.z)<R)L_.push({x:v.x,z:v.z,c:Math.cos(v.h),s:Math.sin(v.h),hx:v.iki?.30:v.W,hz:v.L/2})}
  {const M=TRF.pkIzg(),ix=Math.floor(S.x/24),iz=Math.floor(S.z/24);for(let a=-1;a<=1;a++)for(let d=-1;d<=1;d++){const Q=M.get((ix+a)*4096+(iz+d));if(!Q)continue;for(let i=0;i<Q.length;i++){const q=Q[i];if(q.p.v||q.p.tek||Math.abs(q.y-S.y)>=2.2)continue;if(Math.abs(q.x-S.x)<7&&Math.abs(q.z-S.z)<7)L_.push({x:q.x,z:q.z,c:Math.cos(q.h),s:Math.sin(q.h),hx:q.hx,hz:q.hz})}}}
  for(const c of per.a)if(c.r&&Math.abs(c.x+c.jx-S.x)<3&&Math.abs(c.z+c.jz-S.z)<3)L_.push({x:c.x+c.jx,z:c.z+c.jz,r:.27,c});for(const n of NPC.yk)if(n.gor&&Math.abs(n.x-S.x)<3&&Math.abs(n.z-S.z)<3&&Math.abs(n.y-S.y)<1.5&&!n.otr)L_.push({x:n.x,z:n.z,r:.27,n})},
 engel(x,z,r){for(const o of OYN.dy){const dx=x-o.x,dz=z-o.z;if(o.r){const d=Math.hypot(dx,dz)||.01,k=o.r+r-d;if(k>0){if((OYN.vg||0)>1.2&&!o.v){o.v=1;NPC.carpti(o)}const e=Math.min(k,.045);return[dx/d*e,dz/d*e]}continue}const u=dx*o.c+dz*o.s,v=-dx*o.s+dz*o.c,pu=o.hx+r-Math.abs(u),pv=o.hz+r-Math.abs(v);if(pu>0&&pv>0){if(pu<pv){const k=pu*(u>=0?1:-1);return[k*o.c,k*o.s]}const k=pv*(v>=0?1:-1);return[-k*o.s,k*o.c]}}return null},
 /* üstüne basılabilen alçak engeller (duvar, bank, set): kutunun ölçülmüş üst kotu */
 ust_(x,z,ym,p=.02){let m=-1e9;for(const o of BX.get(Math.floor(x/BC)*4096+Math.floor(z/BC))||[]){if(o.ust===undefined||o.ust>ym||o.ust<=m)continue;const dx=x-o.x,dz=z-o.z;if(Math.abs(dx*o.c+dz*o.s)<o.hx+p&&Math.abs(-dx*o.s+dz*o.c)<o.hz+p)m=o.ust}return m},
 /* çit, korkuluk, alçak duvar ve bariyerlerin üst kotu: USTK dışındaki tüm kutuları da tanır */
 engelUst(x,z,ym,p=.04){let m=-1e9;for(const o of BX.get(Math.floor(x/BC)*4096+Math.floor(z/BC))||[]){const u=o.ust!==undefined?o.ust:o.top;if(u===undefined||u>ym||u<=m||o.bot>S.y+.85)continue;const dx=x-o.x,dz=z-o.z;if(Math.abs(dx*o.c+dz*o.s)<o.hx+p&&Math.abs(-dx*o.s+dz*o.c)<o.hz+p)m=u}return m},
 /* ölçülen üst kotları kutulara bağla: .37 m'ye kadar yürüyerek, 1,25 m'ye kadar boşlukla çıkılır */
 ustKur(){const H=new Map();for(const a of BX.values())for(const b of a)H.set(Math.round(b.x*10)+','+Math.round(b.z*10),b);let n=0;for(let i=0;i<USTK.length;i+=3){const b=H.get(USTK[i]+','+USTK[i+1]);if(!b||b.ust!==undefined||MKZ.some(m=>m.ic&&m.d(b.x,b.z)>0))continue;const u=USTK[i+2]/100,g=ground(b.x,b.z,u+.3),h=u-g;if(h>1.3&&h<2.9)b.uy=u;if(h<.08||h>1.62||b.top<u-.06||b.top>u+.7)continue;b.ust=u;b.top=h>.37?Math.max(u+.02,g+.56):u;n++}OYN.ustY=USTK.length/3-n;return OYN.ustN=n},
 zem(x,z,y){const g=ground(x,z,y+1),u=OYN.ust_(x,z,y+.37);return u>g?u:g},
 park(){const b=OYN.bis;if(!b)return;const k=OYN.d==='INIS'?sm(.35,.9,OYN.t/OYN.INS):OYN.d==='BINIS'?1-sm(.1,.6,OYN.t/OYN.BIN):1;bike.position.set(b.x,b.y,b.z);bike.rotation.set(0,-b.h,0);lean.rotation.set(b.p,0,.085*k);bar.rotation.y=.30*k;OYN.ayk.visible=k>.5;if(b.yat){lean.rotation.z=b.yat;bike.position.y+=Math.abs(Math.sin(b.yat))*.05;bar.rotation.y=b.gd||0;OYN.ayk.visible=false}},
 gecis(dt){const o=OYN,b=o.bis,in_=o.d==='INIS',f=clamp(o.t/(in_?o.INS:o.BIN),0,1),k=in_?f:1-f;ANI.ornek(o.ayak,'dur',o.sn/ANI.k.dur.T);ANI.inis(o.poz,o.sele,o.ayak,k,o.yan,o.hd.dy);ANI.uygula(o.poz);{const w=in_?0:1-sm(0,.25,f);o.g.position.set(b.x+(o.kx||0)*w,b.y,b.z+(o.kz||0)*w)}o.g.rotation.set(0,-b.h,0);
  const w=sm(0,1,k);S.x=lerp(b.x,o.hd.x,w);S.z=lerp(b.z,o.hd.z,w);S.y=lerp(b.y,o.hd.y,w);S.h=b.h;
  if(f>=1){if(in_){S.x=o.hd.x;S.z=o.hd.z;S.y=o.hd.y;o.v=o.vx=o.vz=o.vy=0;o.ky=S.h+S.ly;S.ly=0;o.gec('BEKLE')}else{S.x=b.x;S.z=b.z;S.y=b.y;S.h=b.h;S.v=0;S.st=0;S.gy=0;S.auto=null;o.bisiklete();o.ayk.visible=false;o.bis=null;lean.rotation.set(0,0,0);o.gec('BISIKLET');ride(0)}}},
 /* istenen yön: klavye ya da dokunmatik çubuk, kameraya göre */
 girdi(){let x=(key.rt?1:0)-(key.lt?1:0),y=(key.up?1:0)-(key.dn?1:0);if(ETK.cb.on){x=ETK.cb.x;y=ETK.cb.y}const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}return[x,y,Math.min(1,l)]},
 yuru(dt){const o=OYN,n=Math.max(1,Math.ceil(dt/.0168-.02));for(let i=0;i<n;i++){o.adim(dt/n);if(!o.yerde()&&!['YAKLAS','ZIPLA','DUS','YUZ'].includes(o.d))return}o.canlandir(dt)},
 adim(dt){const o=OYN,H=o.HIZ;
  // kamera açısı karakterden bağımsız; sürükleme S.ly üzerinden gelir
  o.ky+=S.ly;S.ly=0;
  let[ix,iy,g]=o.girdi(),hx=0,hz=0,hdf=0;const yk=o.d==='YAKLAS';
  if(o.kl){ix=iy=g=0}
  if(yk){const q=o.hd,ara=q.yol&&o.hi<q.yol.length,A=ara?q.yol[o.hi]:[q.x,q.z],dx=A[0]-S.x,dz=A[1]-S.z,D=Math.hypot(dx,dz),a=Math.atan2(Math.sin(q.h-S.h),Math.cos(q.h-S.h));
   if(D<o.hm-.06){o.hm=D;o.ht=0}else o.ht+=dt;
   if(ara&&D<.16){o.hi++;o.hm=1e9;o.ht=0}
   else if(!ara&&D<.07){const k=Math.min(1,dt*9);S.x+=dx*k;S.z+=dz*k;S.h+=a*Math.min(1,dt*8);o.vx=o.vz=0;o.don=Math.abs(a)>.12?Math.sign(a)*.5:0;o.ht=Math.min(o.ht,.5);if(Math.abs(a)<.05){S.h+=a*.0;q.bit();return}}
   else if(o.ht>1.3||g>.5&&o.t>.4){const v=g>.5;o.gec('BEKLE');if(!v)toast('Yol kapalı','Oraya yürüyemedim; başka yandan dene.');return}
   else{hx=dx/D;hz=dz/D;hdf=clamp(D*3,.30,q.ser&&ara===false?1.1:1.6)}}
  else if(g>.08){const c=Math.cos(o.ky),s=Math.sin(o.ky);hx=ix*c+iy*s;hz=ix*s-iy*c;const l=Math.hypot(hx,hz)||1;hx/=l;hz/=l;const kos=(key.sh||o.kos)&&g>.5;o.kosT=kos?o.kosT+dt:0;hdf=TASI.n?1.25:kos?(o.kosT>1.4&&VIRA.enerji>=15&&VIRA.tokluk>0?H.depar:H.kos):(HRK.hizK()||H.yuru)*(ETK.cb.on?clamp(g*1.25,.45,1):1)}
  else{o.kosT=0;o.kos=ETK.dok?o.kos&&ETK.cb.on:0}
  if(!yk)hdf=DRS.hiz(KVG.hizSin(SLH.hizSin(hdf)));
  if(!yk&&(DRS.d===1||DRS.n)){const q=DRS.siper(hx,hz,hdf,dt);if(q)[hx,hz,hdf]=q}
  // eğim: yokuş yavaşlatır, çok dik yamaç durdurur
  const hav=o.d==='ZIPLA'||o.d==='DUS',yuz=o.d==='YUZ',gx=(x,z)=>o.zem(x,z,S.y);
  const su=typeof suSeviye==='function'?suSeviye(S.x,S.z):null,gy0=gx(S.x,S.z),der0=su?Math.max(0,su.y-gy0):0;
  {const q=yuz?null:DVN.hiz(o,dt,hx,hz,hdf,g,yk,hav,g>.5&&(key.sh||o.kos)&&hdf>2.4);if(q){[hx,hz,hdf]=q;o.dvI=q[3]}else o.dvI=0}
  if(yuz){hdf=g>.08?((key.sh||o.kos)&&g>.5?H.yuzHiz:H.yuz)*(ETK.cb.on?clamp(g*1.2,.45,1):1):0}
  else if(!hav){const e=.45,ux=hdf?hx:Math.sin(S.h),uz=hdf?hz:-Math.cos(S.h),eg=(gx(S.x+ux*e,S.z+uz*e)-gx(S.x-ux*e,S.z-uz*e))/(2*e);o.eg+=(clamp(eg,-1.5,1.5)-o.eg)*Math.min(1,dt*10);{const m=clamp(o.eg,-1,1);hdf*=m>0?clamp(1/(1+1.15*m+1.6*m*m),.32,1):clamp(1-Math.max(0,-m-.18)*.62-.0,.45,1)*(m>-.18?1+(-m)*.12:1.02)}const zm=o.zmn=o.zemin(S.x,S.z);if(zm==='camur')hdf*=.76;else if(zm==='cimen')hdf*=.93;else if(zm==='toprak')hdf*=.96;const batH=der0>.1?0:zm==='camur'?-.038:zm==='cimen'?-.012:zm==='toprak'?-.005:0;o.bat=(o.bat||0)+(batH-(o.bat||0))*Math.min(1,dt*8);if(der0>.16)hdf*=lerp(1,.46,sm(.16,1.02,der0))}
  // hızlanma: ağırlık öne alınır, durma birkaç adım sürer; suda akıntı ve sürtünme işler
  const akX=su&&der0>.2?(yuz?su.fx:su.fx*.45):0,akZ=su&&der0>.2?(yuz?su.fz:su.fz*.45):0;
  const kars=!yuz&&o.v>2.2&&hdf&&(hx*o.vx+hz*o.vz)<-.2*o.v,iv=(yuz?(hdf>o.v?3.2:2.6):o.dvI?o.dvI:hav?2.2:kars?12:hdf>o.v?lerp(4.2,3.2,clamp(o.v/6,0,1)):hdf?6:lerp(5.5,8.5,clamp(o.v/5,0,1)))*dt,tx=hx*hdf+akX,tz=hz*hdf+akZ,dx=tx-o.vx,dz=tz-o.vz,D=Math.hypot(dx,dz),m=D>iv?iv/D:1;if(!hav||hdf){o.vx+=dx*m;o.vz+=dz*m}
  // olduğu yerde geri dönüş: önce gövde döner, sonra yürür (FPS'te anında strafe/geri yürür)
  if(!hav&&!yuz&&!yk&&hdf&&o.v<.7&&SLH.an<.3&&S.cam!==1){const a=Math.atan2(hx,-hz)-S.h,e=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));if(e>1.1){const k=Math.exp(-dt*14);o.vx*=k;o.vz*=k}}
  // çarpışma: kısa adımlarla ilerle, kutulardan ve yüksek basamaktan kay
  const yol=Math.hypot(o.vx,o.vz)*dt,n=Math.max(1,Math.ceil(yol/.14)),x0=S.x,z0=S.z;for(let i=0;i<n;i++){let x=S.x+o.vx*dt/n,z=S.z+o.vz*dt/n;const yy=(hav?Math.min(S.y,o.yer):S.y)+o.BAS;for(let k=0;k<3;k++){const p=hit(x,z,yk&&o.hd.ser?.12:o.R,yy)||(yk&&o.hd.ser?null:o.engel(x,z,o.R));if(!p)break;x+=p[0];z+=p[1]}
   if(o.bis)for(const e of yk&&o.hd.s&&o.hi>=(o.hd.yol||[]).length?[]:[-.42,.05,.45]){const cx=o.bis.x-Math.sin(o.bis.h)*e,cz=o.bis.z+Math.cos(o.bis.h)*e,ax=x-cx,az=z-cz,d=Math.hypot(ax,az)||.01,r=.40;if(d<r&&S.y<o.bis.y+1){x+=ax/d*(r-d);z+=az/d*(r-d)}}
   if(z>2e4){const p=z>5e4?MCK.sin(x,z):suSin(x,z);x=p[0];z=p[1]}
   const dn=(a,b)=>o.gecer(a,b)&&(yuz?gx(a,b)-(su?su.y:S.y+1.2)<=.55:(gx(a,b)-S.y<=o.BAS+.02||hav&&gx(a,b)-S.y<=.12))&&!hit(a,b,yk&&o.hd.ser?.08:o.R*.6,yy);
   if(dn(x,z)){S.x=x;S.z=z}else if(dn(x,S.z))S.x=x;else if(dn(S.x,z))S.z=z;else break}
  {let a=(S.x-x0)/(dt||1),b=(S.z-z0)/(dt||1);const h0=Math.hypot(o.vx,o.vz)+.05,h1=Math.hypot(a,b);if(h1>h0){a*=h0/h1;b*=h0/h1}const k=Math.min(1,dt*18);if(!yk){o.vx+=(a-o.vx)*k;o.vz+=(b-o.vz)*k}}o.v=Math.min(Math.hypot(S.x-x0,S.z-z0)/(dt||1e9),Math.hypot(o.vx,o.vz)+.3);o.vg=(o.vg||0)+(o.v-(o.vg||0))*Math.min(1,dt*12);
  if(!yk&&!hav&&!yuz&&(DRS.don(o,dt)||KVG.don(o,dt)||SLH.don(o,dt,hx,hz,hdf))){}else if(S.cam===1&&!yk&&!yuz){const e=Math.atan2(Math.sin(o.ky-S.h),Math.cos(o.ky-S.h));S.h+=e*(1-Math.exp(-dt*(o.v>.15?16:12)));o.don=e}else if(o.v>.15&&hdf&&!yk||yk&&hdf>.6){const a=Math.atan2(yuz?hx:o.vx,-(yuz?hz:o.vz))-S.h,e=Math.atan2(Math.sin(a),Math.cos(a));S.h+=e*Math.min(1,dt*(hav?3:yuz?5.5:lerp(9,6.5,clamp(o.v/6,0,1))));o.don=e}else if(hdf&&!hav&&!yk){const a=Math.atan2(hx,-hz)-S.h,e=Math.atan2(Math.sin(a),Math.cos(a));S.h+=clamp(e*7,-5.2,5.2)*dt;o.don=e}
  // yerçekimi, zıplama, su kaldırma kuvveti ve yüzme geçişi
  const gy=gx(S.x,S.z),su1=typeof suSeviye==='function'?suSeviye(S.x,S.z):null,der=su1?Math.max(0,su1.y-gy):0;
  /* suya giriş sıçraması ve yüzme/yürüme halkaları */
  if(su1&&der>.24){
   if(!SIC.o&&typeof SIC!=='undefined')SIC.kur();
   if(!(o.suDer>.24)&&SIC.o){SIC.hal(S.x,su1.y,S.z,.55);SIC.ses(clamp(.35+Math.abs(o.vy)*.09,.35,.95));for(let q=0;q<14;q++){const a=q*.45+Math.random()*.3,sp=.8+Math.random()*1.8;SIC.at(S.x,su1.y+.05,S.z,Math.cos(a)*sp,1.2+Math.random()*1.6,Math.sin(a)*sp,.018,.55,.55,3.5)}}
   o.suT=(o.suT||0)+dt*(yuz?1+o.v*.75:o.v*.9);
   if(o.suT>.52&&SIC.o){o.suT=0;SIC.hal(S.x,su1.y,S.z,yuz?.45+o.v*.12:.28);if(yuz&&o.v>.35){SIC.ses(.24);for(let q=0;q<5;q++){const a=Math.random()*6.28;SIC.at(S.x+Math.cos(a)*.35,su1.y+.04,S.z+Math.sin(a)*.35,Math.cos(a)*.7,.55+Math.random()*.7,Math.sin(a)*.7,.012,.38,.4,3)}}}
  }
  o.suDer=der;
  o.zip=Math.max(0,o.zip-dt);o.son=hav?(o.son||0)+dt:0;
  const suGir=su1&&(der>1.02||(hav&&S.y<su1.y-.92&&der>.78));
  if(suGir&&!yuz&&!yk&&o.gec('YUZ')){o.vy=clamp(o.vy*.25,-1.5,.5)}
  if(o.d==='YUZ'){
   if(!su1||der<.80){S.y=Math.max(S.y,gy);o.vy=0;o.gecisle(.28);o.gec(o.v>.25?'YURU':'BEKLE')}
   else{
    if(o.zip>0&&o.tirman())return;
    const hY=su1.y-1.26+Math.sin(o.sn*2.8)*.035+(o.zip>0?.18:0);
    o.vy+=(hY-S.y)*14*dt;o.vy*=Math.exp(-5.5*dt);S.y=Math.max(gy+.05,S.y+o.vy*dt);
   }
  }else{
   if(!(S.y>gy-1.2)){S.y=gy;o.vy=0}
   if(!hav&&o.zip>0&&!yk&&o.tirman())return;
   if(DVN.yT>0){DVN.yT-=dt;o.zip=.05;if(DVN.yT<=0)DVN.yT=-1}
   if(!hav){if(o.zip>0&&!yk&&(DVN.yT<0||DVN.zipBas(o))&&o.gec('ZIPLA')){DVN.yT=0;DVN.zipSec(o);o.zip=0;o.vy=o.ZIP;o.yer=S.y;S.y+=.02}else if(gy<S.y-o.BAS-.05&&o.gec('DUS')){o.vy=0;o.yer=S.y;DVN.zipSec(o)}else S.y+=clamp(gy-S.y,-dt*Math.max(3.5,o.v*1.6),dt*Math.max(3.2,o.v*1.5))}
   else{o.vy-=o.YC*dt;S.y+=o.vy*dt;if(o.vy<0&&o.d==='ZIPLA')o.gec('DUS');if(S.y<=gy&&o.vy<=0){S.y=gy;o.cokH=clamp(-o.vy*.055,.05,.30)*(DVN.z?.35:1);if(o.d==='ZIPLA')o.gec('DUS');o.gec('KONMA');o.vy=0}}
  }
  o.suW+=(((o.d==='YUZ')?1:0)-o.suW)*Math.min(1,dt*7);
  o.hv+=((hav?1:0)-o.hv)*Math.min(1,dt*(hav?11:9));
  {const h=o.d==='KONMA'?o.cokH*Math.sin(clamp(o.t/.34,0,1)*Math.PI):0;o.cok+=(h-o.cok)*Math.min(1,dt*22)}
  if(o.d==='KONMA'&&o.t>.30||['BEKLE','YURU','KOS','DEPAR'].includes(o.d))o.gec(o.v<.25?'BEKLE':o.v<2.4?'YURU':o.v<4.6?'KOS':'DEPAR');
  // kamera yavaşça yürüyüş yönüne döner (yalnız klavyeyle de oynanabilsin)
  if(g>.08&&!drag&&!yk&&S.cam!==1&&SLH.el<0&&!KVG.a){const a=Math.atan2(Math.sin(S.h-o.ky),Math.cos(S.h-o.ky));if(Math.abs(a)<2.3)o.ky+=a*Math.min(1,dt*.85)}
  },
 /* boşluk + önünde alçak engel: ellerini koyup üstüne çık */
 /* B-101: engelin yüksekliğine ve derinliğine göre karar: çit/korkuluk/alçak duvar → ellerini koyup üzerinden atla; geniş üst → üstüne çık; ince baba → tepesinde dur */
 tirman(hOpt){const o=OYN,hd=hOpt!==undefined?hOpt:(S.cam===1?o.ky:S.h),f=[Math.sin(hd),-Math.cos(hd)],v0=o.vg||0;
  for(const d of[.26,.40,.54,.68,.82,.96]){const x=S.x+f[0]*d,z=S.z+f[1]*d,u=o.engelUst(x,z,S.y+1.58,.07),h=u-S.y;if(h>.34&&h<=1.58){let e=d;while(e<d+1.35&&Math.abs(o.engelUst(S.x+f[0]*e,S.z+f[1]*e,S.y+1.66,.05)-u)<.16)e+=.08;const en=e-d;
   if(en<=.76){const L_=e+.40,ax=S.x+f[0]*L_,az=S.z+f[1]*L_,ay=o.zem(ax,az,u+.2);if(ay>S.y-2.6&&ay<u+.15&&!hit(ax,az,.22,ay+.6)&&!hit(ax,az,.18,u+.45)&&o.gecer(ax,az)&&!o.dolu_(ax,az)){o.zip=0;S.h=hd;o.tr={x0:S.x,z0:S.z,y0:S.y,x1:ax,z1:az,y1:ay,yt:u,dm:(d+e)/2/L_,d,as:1,v0,T:clamp(.50+h*.25-Math.min(.14,v0*.03),.44,.88)};o.vx=o.vz=0;o.gecisle(.12);return o.gec('TIRMAN')}}
   const us=o.ust_(x,z,S.y+1.55,.03);if(us>S.y+.34&&us<=S.y+1.55){if(en<.46){const m=(d+e)/2-.02,X=S.x+f[0]*m,Z=S.z+f[1]*m;if(en>.10&&!hit(X,Z,.12,us+.6)){o.zip=0;S.h=hd;o.tr={x0:S.x,z0:S.z,y0:S.y,x1:X,z1:Z,y1:us,d,T:.60+h*.40};o.vx=o.vz=0;o.gecisle(.15);return o.gec('TIRMAN')}}const X=x+f[0]*.26,Z=z+f[1]*.26,Y=o.ust_(X,Z,S.y+1.55,.05)>=us-.02?[X,Z]:[x+f[0]*.06,z+f[1]*.06];if(hit(Y[0],Y[1],.12,us+.6))return false;o.zip=0;S.h=hd;o.tr={x0:S.x,z0:S.z,y0:S.y,x1:Y[0],z1:Y[1],y1:us,d,T:.60+h*.40};o.vx=o.vz=0;o.gecisle(.15);return o.gec('TIRMAN')}}}
  return o.yuksek(f)},
 /* yüksek duvar: boyu aşan kenara sıçra, tutun, kendini çek. Kenarın kotu o an çizilen geometriden ölçülür; üstü düz ve boş değilse tırmanılmaz */
 yuksek(f){const o=OYN;let b=null,d=.3;for(;d<1.05&&!b;d+=.08){const x=S.x+f[0]*d,z=S.z+f[1]*d;for(const q of BX.get(Math.floor(x/BC)*4096+Math.floor(z/BC))||[]){if(!(q.top>S.y+1.5)||q.bot>S.y+1)continue;const u=x-q.x,v=z-q.z;if(Math.abs(u*q.c+v*q.s)<q.hx&&Math.abs(-u*q.s+v*q.c)<q.hz){b=q;break}}}if(!b)return false;d-=.08;
  const R=o.isn??=new THREE.Raycaster(),ol=(x,z)=>{R.set(_v(x,S.y+3.05,z),_v(0,-1,0));R.near=0;R.far=2.2;let m=null;scene.traverseVisible(q=>{if(!q.isMesh||q.isSkinnedMesh||q.isInstancedMesh||!(q.geometry.attributes.position?.array||q.geometry.attributes.position?.data?.array)||q.material.transparent&&q.material.opacity<.5)return;const g=q.geometry;if(!g.boundingSphere)g.computeBoundingSphere();/* yalnız konum ve dizinle sınanır: yön ve doku dizileri karta yüklenince bırakılmıştır */if(g.index&&!g.index.array)return;const T=o.isT??=new THREE.Mesh(new THREE.BufferGeometry()),Y=T.geometry;Y.attributes={position:g.attributes.position};Y.index=g.index;Y.groups=g.groups;Y.drawRange=g.drawRange;Y.boundingSphere=g.boundingSphere;T.material=q.material;T.matrixWorld=q.matrixWorld;const H=o.isH??=[];H.length=0;T.raycast(R,H);for(const h of H)if(!m||h.distance<m.distance){m=h;m.object=q}});if(!m||!m.face)return null;const n=m.face.normal.clone().transformDirection(m.object.matrixWorld);return Math.abs(n.y)<.8?null:m.point.y};
  /* kenardan içeri ilk düz nokta */let u=null,e=d+.05;const by=b.uy??(b.top<S.y+2.75?b.top:null);for(;e<d+.75;e+=.14){u=ol(S.x+f[0]*e,S.z+f[1]*e);if(u!==null)break}if(u===null){if(by===null)return false;/* telefonda ağ verisi silinmişse önceden ölçülen kot */u=by;e=d+.05}const h=u-S.y;if(h<1.35||h>2.75)return false;let i=e+.34,X=S.x+f[0]*i,Z=S.z+f[1]*i,w=ol(X,Z);if(w===null&&u===by){const p=X-b.x,q=Z-b.z;if(Math.abs(p*b.c+q*b.s)<b.hx&&Math.abs(-p*b.s+q*b.c)<b.hz)w=u}if(w===null||Math.abs(w-u)>.18){i=e+.06;X=S.x+f[0]*i;Z=S.z+f[1]*i;w=u}
  /* üstünde durulacak yer boş mu */const t0=b.top,s0=b.ust;b.ust=w;b.top=w+.02;if(hit(X,Z,.14,w+.7)||hit(S.x,S.z,.12,w+.9)||o.dolu_(X,Z)){b.top=t0;b.ust=s0;return false}
  o.zip=0;const k=Math.max(0,d-.36);o.tr={yk:1,x0:S.x,z0:S.z,y0:S.y,xa:S.x+f[0]*k,za:S.z+f[1]*k,x1:X,z1:Z,y1:w,yt:u,de:d-k+.06,di:i-k,T:1.35+h*.32};o.vx=o.vz=0;if(window.VIRA)VIRA.enerji=Math.max(5,VIRA.enerji-1);o.gecisle(.14);return o.gec('TIRMAN')},
 /* sıçra → asıl → çek → diz at, doğrul */
 yukPoz(dt){const o=OYN,q=o.tr,f=clamp(o.t/q.T,0,1),P0=o.poz,A=q.yt-2.02,s1=sm(0,.16,f),s2=sm(.27,.66,f),s3=sm(.64,.93,f),kx=sm(.62,.92,f);S.x=lerp(lerp(q.x0,q.xa,s1),q.x1,kx);S.z=lerp(lerp(q.z0,q.za,s1),q.z1,kx);
  const as=Math.max(q.y0,A);S.y=lerp(lerp(lerp(q.y0,as,s1),q.yt-1.0,s2),q.y1,s3)-.05*Math.sin(clamp((f-.16)/.11,0,1)*Math.PI);ANI.ornek(P0,'dur',o.sn/ANI.k.dur.T);const eg=.62*sm(.46,.70,f)*(1-sm(.80,1,f));ANI.don(P0,['Spine','Spine1','Spine2'],rx(-eg));P0.pel.z-=.06*eg;P0.pel.y-=.20*Math.sin(sm(.62,1,f)*Math.PI);
  const P=ANI.zincir(P0),zk=-(q.de-kx*q.di),w=sm(.03,.14,f)*(1-sm(.80,.94,f)),yk=q.yt-S.y+.05;for(const k of['L_','R_'])ANI.el(P0,k,_v(k==='L_'?-.24:.24,yk,Math.min(.10,zk-.04)),w,s2<.6?_v(k==='L_'?-.5:.5,-1,.35):null,s2<.6?ANI.YON.uzan:ANI.YON.dayan);
  /* ayaklar: duvara dayanıp iki adım, sonra sağ diz kenara */const g=sm(.12,.24,f)*(1-sm(.88,1,f)),yz=-(q.de-.14)+kx*q.di;for(const[k,x,a]of[['L_',-.12,0],['R_',.13,1]]){const H=P[k+'Foot'].clone(),ad=.5+.5*Math.sin(f*19+(a?0:Math.PI));let y=.16+.26*ad*s2,z=yz;if(kx>0){const m=sm(a?.60:.74,a?.80:.94,f);y=lerp(y+(1-m)*0,q.y1-S.y+.105+.14*Math.sin(m*Math.PI),m);z=lerp(Math.min(yz,.25),P[k+'Foot'].z,m)}ANI.ik(P0,k+'Thigh',k+'Calf',k+'Foot',H.lerp(_v(x,y,z),g),_v(.12*(a?1:-1),.15,-1))}
  o.bitir(dt);if(f>=1){S.y=q.y1;o.v=o.vg=0;o.gecisle();o.gec('BEKLE')}},
 dolu_(x,z){return NPC.dolu(x,z,.35)||VHC.dolu(x,z,.3)},
 ozel(dt){const o=OYN;
  if(o.d==='TIRMAN'&&o.tr.as){/* üstünden aşma: iki el üstte, bacaklar yandan toplanıp geçer */const q=o.tr,f=clamp(o.t/q.T,0,1),k=sm(.08,.94,f),P0=o.poz;S.x=lerp(q.x0,q.x1,k);S.z=lerp(q.z0,q.z1,k);const tp=q.yt+.04-.44,a=sm(.04,.40,f),b=sm(.54,1,f);S.y=lerp(lerp(q.y0,Math.max(q.y0+.12,tp),a),q.y1,b);ANI.ornek(P0,'dur',o.sn/ANI.k.dur.T);const e=Math.sin(clamp(f,0,1)*Math.PI);ANI.don(P0,['Pelvis','Spine','Spine1','Spine2'],_q().setFromEuler(new THREE.Euler(-.42*e,0,.30*e)));const D=Math.hypot(q.x1-q.x0,q.z1-q.z0),zk=-(q.dm*D-k*D),w=sm(0,.16,f)*(1-sm(.62,.80,f));ANI.zincir(P0);const P=ANI.P;for(const[s,x]of[['L_',-.20],['R_',.16]])ANI.el(P0,s,_v(x,q.yt-S.y+.06,clamp(zk,-.55,.35)),w,null,ANI.YON.dayan);ANI.zincir(P0);for(const[s,x]of[['L_',.16],['R_',.34]]){const H=ANI.P[s+'Foot'].clone().lerp(_v(x+.22*e,P0.pel.y-.42,-.36+.10*(x>.2)),e);const h=P0.q[s+'Foot'].clone();ANI.ik(P0,s+'Thigh',s+'Calf',s+'Foot',H,_v(.5,.2,-1));P0.q[s+'Foot'].copy(h)}void P;o.bitir(dt);if(f>=1){S.y=q.y1;const sp=clamp(Math.max(1.35,q.v0||0),1.35,4.2);o.v=o.vg=sp;o.vx=Math.sin(S.h)*sp;o.vz=-Math.cos(S.h)*sp;o.gecisle();o.gec('BEKLE')}return}
  if(o.d==='TIRMAN'&&o.tr.yk)return o.yukPoz(dt);
  if(o.d==='TIRMAN'){const q=o.tr,f=clamp(o.t/q.T,0,1),ky=sm(.08,.72,f),kx=sm(.34,.92,f),h=q.y1-q.y0;S.x=lerp(q.x0,q.x1,kx);S.z=lerp(q.z0,q.z1,kx);S.y=lerp(q.y0,q.y1,ky);const P0=o.poz;ANI.ornek(P0,'dur',o.sn/ANI.k.dur.T);const eg=.55*sm(.02,.3,f)*(1-sm(.62,1,f));ANI.don(P0,['Spine','Spine1','Spine2'],rx(-eg));P0.pel.z-=.05*eg;P0.pel.y-=.16*Math.sin(f*Math.PI);
   const P=ANI.zincir(P0),zk=-(q.d-kx*Math.hypot(q.x1-q.x0,q.z1-q.z0)),w=sm(0,.18,f)*(1-sm(.55,.8,f));for(const k of['L_','R_'])ANI.el(P0,k,_v(k==='L_'?-.2:.2,q.y1-S.y+.07,Math.min(-.12,zk+.03)),w,null,ANI.YON.dayan);
   const ad=(k,a,b)=>{const g=sm(a,b,f),H=P[k+'Foot'].clone();const son=H.clone(),bas=_v(H.x,.105+(q.y0-S.y),H.z);H.lerpVectors(bas,_v(H.x,.105+(q.y1-S.y),H.z*.4-.02),g);H.y+=Math.sin(g*Math.PI)*.16;ANI.ik(P0,k+'Thigh',k+'Calf',k+'Foot',H,_v(0,.1,-1))};ad('R_',.10,.48);ad('L_',.42,.90);o.bitir(dt);if(f>=1){S.y=q.y1;o.v=o.vg=0;o.gecisle();o.gec('BEKLE')}return}
  const e=o.ey,f=clamp(o.t/e.T,0,1);if(e.h!==undefined){const a=Math.atan2(Math.sin(e.h-S.h),Math.cos(e.h-S.h));S.h+=a*Math.min(1,dt*7)}if(e.poz){e.poz(o.poz,f,dt)}else{ANI.ornek(o.poz,e.ad,lerp(e.u0,e.u1,f));if(e.el){const c=Math.cos(S.h),n=Math.sin(S.h),q=e.el(),dx=q[0]-S.x,dz=q[2]-S.z,H=_v(dx*c+dz*n,q[1]-S.y,-dx*n+dz*c);ANI.el(o.poz,'R_',H,sm(.12,.42,f)*(1-sm(.62,.95,f)))}}if(!e.ok&&f>=e.an){e.ok=1;e.yap&&e.yap()}o.bitir(dt);if(f>=1){o.gecisle();o.gec('BEKLE');e.bit&&e.bit()}},
 /* oturma, oturuş, kalkma: kök, sandalyenin önündeki ayakta durma noktasıdır */
 oturus(dt){const o=OYN,q=o.otr,k=o.d;S.x=o.sx+(o.kx||0)*0;S.z=o.sz;const w=k==='OTURMA'?1-sm(0,.4,o.t):0;S.x+=(o.kx||0)*w;S.z+=(o.kz||0)*w;S.h=q.h;S.y=q.y+(o.kyy||0)*w;{const g=OTM.kay(o,dt);if(g){S.x+=Math.sin(q.h)*g;S.z-=Math.cos(q.h)*g}if(o.skc&&o.sku<=0&&k==='OTURUR'){o.skc=0;o.gecisle();o.gec('KALKMA');return o.oturus(0)}}
  if(k==='OTURMA'){const T=ANI.k.oturma.T/1.25;ANI.ornek(o.poz,'oturma',o.t/T);if(o.t>=T){o.gecisle(.35);o.gec('OTURUR')}}
  else if(k==='KALKMA'){const T=ANI.k.kalkma.T/1.3;ANI.ornek(o.poz,'kalkma',o.t/T);o.poz.pel.z+=o.OTZ;if(o.t>=T){o.otr=null;o.v=o.vg=0;o.ky=S.h+S.ly;S.ly=0;o.gecisle(.35);o.gec('BEKLE')}}
  else{ANI.ornek(o.poz,o.t%23>15?'oturdus':'otur',o.sn/4);o.poz.pel.z+=o.OTZ;const e=o.t%23>15;if(o.od!==e){o.od=e;o.gecisle(.6)}
   if(o.cay&&o.cay.icer){o.cay.u+=dt/4.6;const m=o.yerel(o.cay.masa),b=ANI.yudum(o.poz,Math.min(1,o.cay.u),m);o.cay.k=b;if(o.cay.u>=1){o.cay.icer=0;o.cay.kal--;o.cay.yudum&&o.cay.yudum()}}}
  if(o.otr){OTM.yuk(o);OTM.ayak(o)}o.ustbin(dt);if(o.elv){const e=o.elv;e.t+=dt;const f=e.t/e.T;ANI.don(o.poz,['Spine','Spine1','Spine2','Neck'],rx(-.16*sm(0,.4,f)*(1-sm(.6,1,f))));ANI.el(o.poz,'R_',o.yerel(e.p),sm(0,.42,f)*(1-sm(.55,1,f)));if(f>=.48&&e.an){e.an();e.an=null}if(f>=1){o.elv=null;e.son&&e.son()}}o.bitir(dt)},
 yerel(p){const c=Math.cos(S.h),n=Math.sin(S.h),dx=p[0]-S.x,dz=p[2]-S.z;return _v(dx*c+dz*n,p[1]-S.y,-dx*n+dz*c)},
 dunya(v){const c=Math.cos(S.h),n=Math.sin(S.h);return[S.x+v.x*c-v.z*n,S.y+v.y,S.z+v.x*n+v.z*c]},
 /* gövde üstü eylem (selam, konuşma, telefon) alttaki yürüyüş ya da oturuşa biner */
 ustbin(dt){const o=OYN,u=o.us;if(!u)return;u.t+=dt;const k=ANI.k[u.ad],T=u.d?1e9:u.T,g=sm(0,.35,u.t)*(1-sm(T-.4,T,u.t))*(1-(u.cik=u.bitir?Math.min(1,(u.cik||0)+dt*3):0));if(u.t>=T||u.bitir&&u.cik>=1){o.us=null;return}const Q=ANI._u??=ANI.yeni();ANI.ornek(Q,u.ad,u.t/k.T);ANI.kar(o.poz,Q,g*u.w,u.suz)},
 /* FPS göz noktası (OYN.g yerel ekseninde): kamera ve silah aynı noktayı kullanır */
 fpGoz(){const o=OYN,ot=['OTURMA','OTURUR','KALKMA'].includes(o.d),gz=o.d==='INIS'||o.d==='BINIS'||o.d==='KAZA',bW=!ot&&!gz&&o.hv<.2&&o.suW<.2?sm(.2,2.2,o.vg||0)*(1-SLH.an*.85):0,bobY=Math.sin(o.faz*12.566)*.016*bW,bobX=Math.cos(o.faz*6.283)*.009*bW,ey=(ot?1.24:1.63-DRS.alcal())-o.cok*.65+bobY,ez=ot?o.OTZ-.12:(SLH.el>=0||SLH.gec_?-.085:-.115);return _v(bobX,ey,ez)},
 /* karışım + iskelete yaz */
 bitir(dt){const o=OYN;ANI.R=MAN;DVN.gecis(o,dt);CNL.poz(o.poz,dt);if(OYN.yerde())DRS.poz(o,dt);if(SLH.var&&(SLH.el>=0||SLH.gec_)&&!SLH.olu&&o.suW<.2&&(OYN.yerde()||o.d==='ZIPLA'||o.d==='DUS'))SLH.poz(o,dt);if(SLH.var)SLH.asi(o);YASAM.poz(o.poz,dt);DKN.poz(o.poz,dt);MRK.poz(o.poz);FOT.poz(o.poz);TLF.poz(o.poz);MAC.pozO(o.poz);SEMT.poz(o.poz);DVN.kaydet(o.poz,dt);if(dt>0){DVN.son_=DVN.sn1;DVN.sn1=DVN.oz(o.poz)}ANI.uygula(o.poz);const bs=o.hv<.3&&o.suW<.2&&o.yerde()?(o.bat||0):0;o.g.position.set(S.x,S.y+bs,S.z);o.g.rotation.set(0,-S.h,0)},
 canlandir(dt){const o=OYN;if(!ANI.ok)return;ANI.R=MAN;
  // yerinde dönerken de adım at: dönüş hızı küçük bir yürüyüş hızı sayılır
  const dh=Math.atan2(Math.sin(S.h-(o.h0??S.h)),Math.cos(S.h-(o.h0??S.h)));o.h0=S.h;o.dv=(o.dv||0)+((dt?Math.min(1.1,Math.abs(dh)/dt*.22):0)-(o.dv||0))*Math.min(1,dt*9);const v=Math.max(o.vg||0,o.dv>.12?o.dv:0),hava=o.d==='ZIPLA'||o.d==='DUS';if(!hava)o.faz=(o.faz+SLH.yon*v*dt*(1+.32*Math.min(.35,Math.abs(o.eg||0)))/HRK.boy(v,ANI.adimBoyu(v))+4)%1;if(DVN.ok&&SLH.yonA!==undefined&&!hava){const w=sm(.05,.35,v);ANI.ornek(o.poz,'dur',o.sn/ANI.k.dur.T);if(w>0){const X=DVN._k??=ANI.yeni(),L_=DVN.yonlu((R,q,a,f)=>ANI.ornek(q,a,f),MAN,X,DVN.fz=((DVN.fz||0)+4)%1,SLH.yonA,v);DVN.fz+=v*dt/Math.max(.2,L_);ANI.kar(o.poz,X,w);o.faz=DVN.fz%1}}else{ANI.yuruyus(o.poz,v,o.faz,o.sn);HRK.yuru(o.poz,v,o.faz)}
  DVN.poz(o);const zp=DVN.zipPoz(o,dt);
  if(v<.05&&ANI.ok2&&!DVN.b&&!zp&&!DRS.d)HRK.bos(o);else{HRK.oto=null;HRK.otoT=o.t+5}
  // hızlanırken öne, yavaşlarken geriye yatar
  {const iv=dt?((o.vg||0)-(o.v0||0))/dt:0;o.v0=o.vg||0;o.on=(o.on||0)+(clamp(iv*.022,-.10,.13)-(o.on||0))*Math.min(1,dt*7);const e=(o.on+clamp(o.eg||0,-.28,.35)*.63*sm(.08,1.2,v))*(1-o.hv)*(S.cam===1?.45:1);if(Math.abs(e)>.004){ANI.don(o.poz,['Pelvis','Spine','Spine1','Spine2','Neck','L_Clavicle','R_Clavicle',...(o.kol_??=[...ANI.kolAd('L_'),...ANI.kolAd('R_')])],rx(-e));o.poz.pel.z-=e*.18}}
  o.ustbin(dt);
  // dönüşe ve hızlanmaya göre hafif yatma
  o.yt=(o.yt||0)+((clamp(-(o.don||0)*v*.075,-.23,.23))-(o.yt||0))*Math.min(1,dt*6);o.don=(o.don||0)*Math.exp(-dt*8);
  if(!zp)ANI.hava(o.poz,o.hv*(DVN.ok?0:1),o.vy,v);DVN.ust(o,dt,v);KVG.poz(o,dt);
  // ayak altı: yüz kotu gerçek zeminden
  const P=ANI.zincir(o.poz),c=Math.cos(S.h),s=Math.sin(S.h),zm=p=>o.hv>.5?0:clamp(o.zem(S.x+p.x*c-p.z*s,S.z+p.x*s+p.z*c,S.y+.02)-S.y,-.42,.42),k=Math.min(1,dt*13);o.sol+=(zm(P.L_Foot)-o.sol)*k;o.sag+=(zm(P.R_Foot)-o.sag)*k;// yere basan ayak dünyada kilitlenir: kalkana kadar kaymaz. Aynı an ayak sesinin de anıdır
  const kay=o.kay??={L_:[0,0],R_:[0,0]};for(const[k,sf]of[['L_',-1],['R_',1]]){const A=P[k+'Foot'],T=P[k+'Toe0'],alt=Math.min(A.y-.10,T.y-.02),K=o.ky2[k]??={},W=[S.x+T.x*c-T.z*s,S.z+T.x*s+T.z*c],bas=!hava&&o.hv<.3&&alt<(K.b?.055:.028)&&!(DLK.w>.02&&DLK.w<1);
   if(bas&&!K.b){K.b=1;K.x=W[0];K.z=W[1];if(v>.3||K.h)o.basti(k,W,v)}else if(!bas&&K.b)K.b=0;K.h=hava;
   let ex=0,ez=0;if(K.b){ex=K.x-W[0];ez=K.z-W[1];const l=Math.hypot(ex,ez),m=.16;if(l>m){ex*=m/l;ez*=m/l;K.x=W[0]+ex;K.z=W[1]+ez}}const q=K.b&&!OYN.kilitsiz?1:K.b?0:Math.min(1,dt*12),hx=ex*c+ez*s,hz=-ex*s+ez*c;kay[k][0]+=(hx-kay[k][0])*q;kay[k][1]+=(hz-kay[k][1])*q}
  if(o.suW>.01){
   o.yuzF=((o.yuzF||0)+dt*(.65+v*.42))%1;
   if(o.suW>.98){ANI.yuz(o.poz,v,o.yuzF,o.sn);o.bitir(dt);o.g.rotation.z=0;return}
   const YP=o._yp??=ANI.yeni();ANI.yuz(YP,v,o.yuzF,o.sn);ANI.kar(o.poz,YP,o.suW);
  }
  TASI.poz(o.poz);if(o.suW<.5){if(!hava&&o.zmn==='camur'&&v>.2){const tr=sm(.2,1.6,v);o.poz.pel.y-=.018*Math.abs(Math.sin(o.faz*6.283))*tr;o.poz.pel.z-=.014*tr}ANI.zemin(o.poz,o.sol*(1-o.hv),o.sag*(1-o.hv),o.cok,o.eg*(1-o.hv),kay)}o.bitir(dt);o.g.rotation.z=(S.cam===1?0:o.yt)*(1-o.suW)},
 /* ayak bastı: zemine göre ses ve toz/çimen/çamur serpintisi */
 basti(k,W,v){OYN.adSay=(OYN.adSay||0)+1;const zm=OYN.zemin(W[0],W[1]);ayakSes(zm,clamp(.16+v*.085,.18,.62)*(DRS.d?.35:1),v);
  if(v>.45&&(zm==='camur'||zm==='toprak'||zm==='cimen')&&typeof SRS!=='undefined'&&SRS.puf){const c=zm==='camur'?3:zm==='cimen'?4:1;SRS.puf(W[0],S.y+.02,W[1],-Math.sin(S.h)*v*.32,Math.cos(S.h)*v*.32,clamp(.16+v*.06,.16,.44),c)}},
 zemin(x,z){const w=Math.round(G_.wet.value*3),k=(Math.round(x*1.6)*1e6+Math.round(z*1.6))*5+w;if(OYN._zk===k)return OYN._zv;OYN._zk=k;return OYN._zv=OYN.zeminAd(x,z)},
 zeminAd(x,z){for(const m of MKZ)if(m.ses&&m.d(x,z)>0)return m.ses;
  const wet=G_.wet.value;
  if(z>5e4){if(!MCK.ok)return'cimen';const e=MCK.D8&&MCK.dn(x,z);if(e&&Math.abs(e[1])<12.6&&e[2]<1)return'asfalt';if(MCK.KR.length&&MCK.kopru(x,z)!==null)return'asfalt';const mk=MCK.m(x,z);if(mk>.86){const g=MCK.RI?roadGap(x,z):null;if(g&&g.ri>=MCK.RI&&g.d<0)return RD[g.ri].t==='lane'?'tas':'asfalt';if(g&&g.ri>=MCK.RI&&g.d<1.8&&MCK.kal)return'tas'}if(MCK.suBilgi&&MCK.suBilgi(x,z))return'camur';if(MCK.orm(x,z)>.62||mk>.48)return wet>.22?'camur':'toprak';return wet>.42&&noise(x*.16,z*.16)>.50?'camur':'cimen'}
  if(z>2e4&&z<5e4){if(suAvlu(x,z-SUZ)>-1.2||Math.abs(z-SUZ)<60&&Math.abs(x)<70&&suYol(x,z-SUZ)[0]>3)return'tas';if(typeof suDereBilgi==='function'&&suDereBilgi(x,z))return'camur';if(suYol(x,z-SUZ)[0]<3.2)return wet>.22?'camur':'toprak';return wet>.42&&noise(x*.16,z*.16)>.50?'camur':'cimen'}
  if(bzY(x,z)!==null||GNP.dek(x,z))return'ahsap';if(GNP.w(x,z)>.6)return GNP.sert(x,z)?'tas':wet>.48&&noise(x*.18,z*.18)>.54?'camur':'cimen';const n=nearRoad(x,z,2),r=n.o&&RD[n.o[2]];if(r&&n.d<r.w/2)return r.t==='walk'||r.t==='bridge'||r.tex==='cobble'?'tas':'asfalt';if(r&&n.d<r.w/2+2.3)return'tas';
  const gr=isGreen(x,z);if(golD(x,z)>-4.5&&golD(x,z)<=.2)return'camur';if(!gr)return wet>.22?'camur':'toprak';return wet>.42&&noise(x*.18,z*.18)>.50?'camur':'cimen'},
 /* bakış noktası oyuncuya göre yumuşatılır: bisiklet ↔ yürüyüş ↔ oturma geçişinde atlamaz */
 bak(x,y,z,dt,h=13){const b=OYN.bo??=_v(x-S.x,y-S.y,z-S.z),k=1-Math.exp(-dt*h),n=_v(x-S.x,y-S.y,z-S.z);if(b.distanceTo(n)>5)b.copy(n);else b.lerp(n,k);cam.lookAt(S.x+b.x,S.y+b.y,S.z+b.z)},
 /* arkada duvar varsa kamera hemen yaklaşır, açılınca yavaş uzaklaşır; yanları da yoklar */
 mesafe(D,sh,ch,up,dt){let T=.7;for(let d=.7;d<=D+.01;d+=.2){const x=S.x-sh*d,z=S.z+ch*d,y=S.y+lerp(1.6,up,d/D);if(hit(x,z,.22,y)||hit(x+ch*.2,z+sh*.2,.08,y)||hit(x-ch*.2,z-sh*.2,.08,y))break;T=d}const o=OYN;o.uz=o.uz||T;o.uz+=(T-o.uz)*(1-Math.exp(-dt*(T<o.uz?22:3.2)));return Math.min(o.uz,T+.35)},
 /* ---- yaya kamerası: omuz üstü, göz hizası, geniş; otururken yandan, manzarada göz hizası ---- */
 kamera(dt){const o=OYN,gz=o.d==='INIS'||o.d==='BINIS'||o.d==='KAZA',ot=['OTURMA','OTURUR','KALKMA'].includes(o.d),h=(gz?S.h+S.ly:ot?S.h+S.ly:o.ky),bas=ot?1.16:1.60;cam.up.set(0,1,0);
  if(o.kam){const k=1-Math.exp(-dt*4.5),q=o.kam;cp.x+=(q[0]-cp.x)*k;cp.y+=(q[1]-cp.y)*k;cp.z+=(q[2]-cp.z)*k;cam.position.copy(cp);o.bak(q[3],q[4],q[5],dt,5);return}
  if(o.man&&ot){const p=clamp(S.lp-.02,-.6,.7),a=h+(drag?0:Math.sin(o.sn*.11)*.34),f=[Math.sin(S.h),-Math.cos(S.h)],k=1-Math.exp(-dt*2.6),tx=S.x-f[0]*(o.OTZ-.16),tz=S.z-f[1]*(o.OTZ-.16),ty=S.y+1.27;cp.x+=(tx-cp.x)*k;cp.y+=(ty-cp.y)*k;cp.z+=(tz-cp.z)*k;cam.position.copy(cp);o.bak(tx+Math.sin(a)*Math.cos(p)*4,ty+Math.sin(p)*4,tz-Math.cos(a)*Math.cos(p)*4,dt,3);return}
  if(S.cam===1){const p=clamp(S.lp+(SLH.el>=0?SLH.tep*.07:0),-1.15,1.05),g_=o.fpGoz(),w=o.dunya(g_),bs=o.hv<.3&&o.suW<.2&&o.yerde()?(o.bat||0):0;cam.position.set(w[0],w[1]+bs,w[2]);cp.copy(cam.position);o.bo=null;cam.lookAt(cam.position.x+Math.sin(h)*Math.cos(p),cam.position.y+Math.sin(p),cam.position.z-Math.cos(h)*Math.cos(p));if(!ot&&!VHC.ak){const fv=SLH.el>=0&&SLH.an>.005?lerp(70,SLH.el===1?46:SLH.el===2?52:56,SLH.an):70+5*sm(3.8,6.2,o.vg||0);VKM.fov(fv,dt*3)}return}
  // ayna: gardırop ve dükkânda karakteri boydan gösteren, çevresini yavaşça döndüren kamera
  if(EVM.ayna){const q=EVM.ayna,X=S.x+Math.sin(q.a)*q.d,Z=S.z-Math.cos(q.a)*q.d,yn=innerWidth>innerHeight?q.d*.30:0,alt=yn?0:q.d*.17,c=Math.cos(q.a),s=Math.sin(q.a);q.t+=dt;const u=q.t%13,d=u<3?0:u<5?sm(3,5,u)*Math.PI:u<8?Math.PI:u<10?Math.PI*(1+sm(8,10,u)):0;S.h=o.ky=q.a+d;cam.up.set(0,1,0);cam.position.set(X,S.y+q.y+.12,Z);cp.copy(cam.position);cam.lookAt(S.x+c*yn,S.y+q.y-alt,S.z+s*yn);o.bo=null;return}
  const ic=MKZ.some(m=>m.ic&&m.d(S.x,S.z)>0);let D=(S.cam===2?8.5:ot?3.0:3.3+Math.min(1.1,o.vg*.16||0))*o.zm*(ic?.82:1),up=(S.cam===2?3.6:ot?1.75:1.95)-S.lp*D*.8;const a=ot?h+.42:h,sh=Math.sin(a),ch=Math.cos(a),T=D;if(ic)up=Math.min(up,2.75);up-=DRS.alcal()*.8;D=o.mesafe(D,sh,ch,up,dt);up=lerp(1.72,up,D/T);
  {const m=S.cam||ot||ic||gz?0:innerWidth<innerHeight?.13:.34;o.om=(o.om||0)+(m*Math.min(1,D/T)-(o.om||0))*(1-Math.exp(-dt*4))}const mx=Math.cos(h)*o.om,mz=Math.sin(h)*o.om,tx=S.x-sh*D+mx,tz=S.z+ch*D+mz,suC=typeof suSeviye==='function'?suSeviye(tx,tz):null,ty=Math.max(ground(tx,tz,S.y+2)+.35,suC?suC.y+.48:-1e9,S.y+up),k=1-Math.exp(-dt*11);cp.x+=(tx-cp.x)*k;cp.z+=(tz-cp.z)*k;cp.y+=(ty-cp.y)*(1-Math.exp(-dt*8));cam.position.copy(cp);const e=ot?-.3:.9;if(!ot&&!SLH.kf&&!VHC.ak)VKM.fov(60+7*sm(3.8,6.2,o.vg||0),dt);o.bak(S.x+Math.sin(h)*e+mx,S.y+(ot?1.05:o.d==='YUZ'?1.35:1.42-DRS.alcal()*.85),S.z-Math.cos(h)*e+mz,dt)}};
