'use strict';
/* ==== Yumruk dövüşü ====
   Vuruşlar gerçek boks kaydı: CMU Graphics Lab Motion Capture Database, 13 ve 14 no'lu kişiler (serbest kullanım), insan/hareket4.json.
   Savunma, sarsılma ve yaylı gövde tepkisi burada hesaplanır; nakavt kaza.js'teki bez bebekle düşer, baygın yatar, kalkıp uzaklaşır. Kan ve ağır yara yok.
   Kadınlar, Umut ve adı bilinen yaşlılar hedef olmaz; okul ve ibadet yeri çevresinde kavga edilmez. ==== */
const KVG={ok:0,a:0,F:[],h:null,w:0,st:null,sv:0,svT:0,kom:0,komT:0,sy:null,bek:0,iz:[],ort:70,hsay:0,kac:0,v:{x:0,z:0},
 HAFIF:['jab','kros','krosel','krose'],GUC:{jab:9,kros:13,krosel:14,krose:16,govdeR:15,govdeL:13,savur:24,biriki:12,seri3:10,seri3b:10,serig:12,ikikr:15},HIZ:{jab:1.15,savur:.95,biriki:1.05,seri3:1.05,seri3b:1.05},
 yukle(){if(KVG.ok)return KVG.ok;return KVG.ok=fetch('insan/hareket4.json').then(r=>r.ok?r.json():Promise.reject(Error('hareket4 '+r.status))).then(D=>{for(const a in D.k){const k=D.k[a],b=atob(k.q),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);k.a=new Int16Array(u.buffer);ANI.k[a]=k}KVG.hz=1}).catch(e=>{KVG.ok=0;console.warn(e)})},
 /* vuruşun gerçek erişimi: temas anında yumruğun ileri uzaklığı + rakibin öne eğik başı */
 mes(ad){const M=KVG.M??={};if(M[ad])return M[ad];const o=ANI.yeni(),eR=ANI._R;ANI.R=MAN;ANI.ornek(o,ad,ANI.k[ad].vur);const P=ANI.zincir(o),z=-P[ANI.k[ad].el+'Hand'].z;ANI._R=eR;return M[ad]=clamp(z+(/govde/.test(ad)?.14:.18),.95,1.5)},
 kad:n=>!!NPC.I?.[n.tip]?.kad,
 yas:n=>(n.yas||0)>=55,
 yayaS(c){return !NPC.I?.[c.tip]?.kad},
 /* ---- başlat ---- */
 sinir(){const y=SLH.yasak();if(y){toast('Burada olmaz',y+' çevresinde kavga edilmez.');return 1}return 0},
 sataC(c){if(KVG.sinir())return;KVG.basla(SLH.kisiYap(c))},
 /* en yakın uygun kişi: önündeki 2,3 m */
 ara(){let b=null,m=2.4;const bak=(o,x,z,c)=>{const dx=x-S.x,dz=z-S.z,d=Math.hypot(dx,dz);if(d>m)return;const a=Math.atan2(dx,-dz)-S.h;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))>1.2)return;m=d;b=[o,c]};for(const n of NPC.yk)if(n.gor&&!n.dis&&!n.arac&&!n.sl&&!n.otr)bak(n,n.x,n.z,0);for(const c of per.a)if(c.r&&!c.npc)bak(c,c.x+c.jx,c.z+c.jz,1);return b},
 basla(n){if(SEMT.kavga||!OYN.yaya()||VHC.ak||TASI.n||SLH.olu)return;KVG.yukle();if(n.id==='umut'){n.der('Bana el mi kaldıracaksın? Gel otur, konuşalım.');return}if(KVG.kad(n)||KVG.yas(n)){n.der(KVG.kad(n)?'Çekil git, polisi ararım!':'Ayıp ediyorsun evladım.');n.ilis?.(-10);if(n.gec&&!n.kork)SLH.kac(n,S.x,S.z);return}
  if(SLH.el>=0||SLH.gec_){/* silah hemen kalkar: animasyonu beklerse kavga iptal olur, silah havada kalır */SLH.el=-1;SLH.gec_=null;SLH.nis=SLH.ates=0;SLH.dld=null;for(const g of SLH.G||[])g.visible=false;SLH.hud()}KVG.hedefle(n,'o');KVG.a=1;KVG.h=n;KVG.kac=0;$('hud').classList.add('kavga');if(!KVG.say){KVG.say=1;toast('Kavga',touch?'Yumruk, Sağlam ve Savun düğmeleri. Uzaklaşırsan kavga biter.':'Sol tık ya da G yumruk, H sağlam yumruk, sağ tık ya da B savun, boşluk geri sıyrıl.')}n.der(DLG_.sec(n,['Sen kime dalaşıyorsun!','Gel lan buraya!','Belanı mı arıyorsun?','Yürü git, elimden bir kaza çıkacak!'],'kvb'));
  // ürkek olan kaçar; cesur olanın arkadaşı da karışabilir
  if(n.gec&&h2(n.no,3)<.18){SLH.kac(n,S.x,S.z);n.kv=null;KVG.F=KVG.F.filter(q=>q!==n);n.der('Tamam abi, sakin ol!');KVG.bit(1);return}
  if(n.gec&&h2(n.no,4)<.28){const c=per.a.find(c=>c.r&&!c.npc&&KVG.yayaS(c)&&Math.hypot(c.x+c.jx-n.x,c.z+c.jz-n.z)<16);if(c){const m=SLH.kisiYap(c);KVG.hedefle(m,'o');m.kv.bk=2.5+Math.random()*2;m.der('Bırak lan arkadaşımı!')}}
  KVG.seyir(n.x,n.z)},
 hedefle(n,hd){n.kon=0;if(DLG_.n===n)DLG_.kapat();n.git=null;n.ek=null;n.kork=0;if(n.otr){n.gecis?.();n.otr=0}n.kv={hp:100,hd,d:'gard',t:0,bk:.9+Math.random()*.8,yn:Math.random()<.5?1:-1,yt:1.5,s:KVG.yay(),vx:0,vz:0,sv:0,cs:.75+h2(n.no||1,7)*.5};if(!KVG.F.includes(n))KVG.F.push(n);n.gecis?.(.25);return n.kv},
 yay:()=>({x:0,y:0,z:0,wx:0,wy:0,wz:0}),
 /* çevredekiler durup bakar */
 seyir(x,z){for(const c of per.a){if(KVG.iz.length>=(TEL?3:5))break;if(!c.r||c.npc)continue;const d=Math.hypot(c.x+c.jx-x,c.z+c.jz-z);if(d<5||d>17)continue;const n=SLH.kisiYap(c);n.taks=1;n.izl=1;n.v=0;n.is='sohbet';n.yer={x:n.x,z:n.z,h:Math.atan2(x-n.x,-(z-n.z))};KVG.iz.push(n);if(KVG.iz.length<3)setTimeout(()=>n.izl&&n.der(['Ayırın şunları!','Yapmayın gençler!','Polisi arayın!','Oha, girdiler birbirine!'][n.no%4],3),900+KVG.iz.length*1400)}},
 dagit(){for(const n of KVG.iz){n.izl=0;n.taks=0;if(!n.kork&&!n.sl&&NPC.A.includes(n))SLH.birak(n)}KVG.iz=[]},
 bit(s){KVG.a=0;KVG.sars=0;KVG.sy=null;KVG.sira=undefined;KVG.v.x=KVG.v.z=0;KVG.h=null;KVG.sv=0;KVG.st=null;$('hud').classList.remove('kavga');for(const n of KVG.F.slice())if(n.kv?.hd==='o')KVG.birak(n);if(!KVG.F.length)setTimeout(()=>{if(!KVG.F.length)KVG.dagit()},s?1500:3500)},
 birak(n){n.kv=null;KVG.F=KVG.F.filter(q=>q!==n);n.gecis?.(.4);if(n.gec)SLH.birak(n);else{n.rt=null}},
 yer:t=>t==='o'?{x:S.x,z:S.z,y:S.y}:t,
 /* ---- oyuncunun vuruşu ---- */
 vur(g){if(SEMT.kavga||!OYN.yerde()||VHC.ak||SLH.olu||S.mode!=='ride'||DLG_.acik||!KVG.hz&&(KVG.yukle(),1))return;if(!KVG.a){const b=KVG.ara();if(!b)return;if(KVG.sinir())return;KVG.basla(b[1]?SLH.kisiYap(b[0]):b[0]);if(!KVG.a)return}
  const s=KVG.st;if(s){const k=ANI.k[s.ad];if(s.u>k.vur+.10)KVG.sira=g;else if(s.u>k.vur-.1)KVG.sira=g;return}if(KVG.sars>.0)return;KVG.sirada(g)},
 sirada(g){let ad;if(g){ad=KVG.komT>0?['serig','ikikr','seri3'][KVG.kom%3]:'savur'}else{ad=KVG.HAFIF[KVG.komT>0?KVG.kom%4:0]}KVG.kom=KVG.komT>0?KVG.kom+1:1;KVG.komT=.9;KVG.st={ad,u:KVG.kom>1?.10:0,b:0};KVG.sira=undefined;KVG.sv=0;KVG.gc(.10)},
 gc(s){if(KVG.B){ANI.kopya(KVG.E??=ANI.yeni(),KVG.B);KVG.kr=0;KVG.krs=s}},
 siyril(){if(!KVG.a||KVG.st||KVG.sy)return false;const n=KVG.h;if(!n)return false;const a=Math.atan2(S.x-n.x,-(S.z-n.z));KVG.sy={t:0,x:Math.sin(a)*.55+Math.cos(a)*(KVG.syn=-(KVG.syn||1))*.6,z:-Math.cos(a)*.55+Math.sin(a)*KVG.syn*.6};KVG.gc(.10);return true},
 it(x,z,o){/* oyuncuyu ya da kişiyi çarpışmalı kaydır */if(o==='o'){const X=S.x+x,Z=S.z+z,q=hit(X,Z,.26,S.y+.6);if(!q&&OYN.gecer(X,Z)){S.x=X;S.z=Z}}else{let X=o.x+x,Z=o.z+z;const q=hit(X,Z,.24,o.y+.6);if(q){X+=q[0];Z+=q[1]}o.x=X;o.z=Z}},
 /* kesintisiz kombinasyonda her yumruk kendi anında değer */
 vurus(s,k,v,hd){const H=k.hit;if(!H){if(!s.b&&s.u>=k.vur){s.b=1;KVG.isabet(v,hd,s.ad)}return}s.n??=0;while(s.n<H.length&&s.u>=H[s.n][0]){const e=H[s.n++];KVG.son3=s.n===H.length;if(s.n===H.length)s.b=1;KVG.isabet(v,hd,s.ad,e[1]);if(v!=='o'&&!v.kv)return}},
 /* ---- isabet ---- */
 isabet(v,hd,ad,el){const A=KVG.yer(v),B=KVG.yer(hd),dx=B.x-A.x,dz=B.z-A.z,D=Math.hypot(dx,dz)||.01,h=v==='o'?S.h:v.h,a=Math.atan2(dx,-dz)-h;if(D>KVG.mes(ad)+.32||Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))>.8){SLH.ses('s_vin',.10,1.5,[A.x,A.y+1.3,A.z]);return}
  const d={x:dx/D,z:dz/D},k=ANI.k[ad],yan=(el||k.el)==='L_'?-1:1,kr=/krose|ikikr/.test(ad),gv=/govde|serig/.test(ad)&&!(ad==='serig'&&k.hit.at(-1)[1]===el&&KVG.son3),p=_v(B.x-d.x*.16,B.y+(gv?1.12:1.55),B.z-d.z*.16);let g=KVG.GUC[ad]*(v==='o'?1.25:.8*(v.kv?.cs||1));
  const sav=hd==='o'?KVG.sv&&!KVG.st:hd.kv?.sv>0;if(hd==='o'&&KVG.sy&&KVG.sy.t<.62){SLH.ses('s_vin',.10,1.4);return}
  if(hd!=='o'&&hd.kv?.d==='egil'&&hd.kv.t<.62&&!gv){SLH.ses('s_vin',.12,1.4,[p.x,p.y,p.z]);return}
  if(sav){g*=.18;SLH.ses('s_vur',.22,1.25,[p.x,p.y,p.z]);KVG.tepki(hd,d,yan,.35,gv,kr)}else{SLH.ses('s_vur',.62,ad==='savur'?.8:1,[p.x,p.y,p.z]);ayakSes('toprak',.28,1);KVG.tepki(hd,d,yan,g/13,gv,kr);SRS.puf(p.x,p.y-.05,p.z,0,0,.16,0);if(v==='o'||hd==='o'){KVG.cam=Math.min(.05,g*.0022);if(g>17)SLH.kt=.10}}
  if(hd==='o'){SLH.can-=g*.55;SLH.canT=0;SLH.vg=Math.max(SLH.vg||0,sav?.1:.45);SLH.hud(1);if(SLH.can<=0){KVG.dy=1;KVG.bit(1);SLH.ol(_v(d.x,0,d.z))}return}
  const q=hd.kv;if(!q)return;q.hp-=g;if(v==='o'&&!hd.gec)hd.ilis?.(-6);if(q.hp<=0){KVG.nakavt(hd,d,p,ad==='savur'?1.7:1.15,v);return}if(!sav&&Math.random()<.3)hd.der(['Ah!','Uf!','Hıh!'][Math.random()*3|0],1)},
 tepki(hd,d,yan,g,gv,kr){const s=hd==='o'?KVG.s??=KVG.yay():hd.kv?.s;if(!s)return;const h=hd==='o'?S.h:hd.h,f=d.x*Math.sin(h)-d.z*Math.cos(h),r=d.x*Math.cos(h)+d.z*Math.sin(h);g=Math.min(g,2);s.wx+=(gv?-5:6.6)*-f*g;s.wz+=-r*6*g+(kr?yan*2.4*g:0);s.wy+=yan*(kr?9.5:4)*g;s.gv=gv?1:0;const it=1.15*g;if(hd==='o'){KVG.v.x+=d.x*it;KVG.v.z+=d.z*it;if(g>.5){KVG.st=null;KVG.sira=undefined;KVG.sars=.22+g*.16;KVG.gc(.09)}}else{const q=hd.kv;q.vx+=d.x*it;q.vz+=d.z*it;if(g>.5){q.d='sars';q.t=0;q.T=.28+g*.20;hd.gecis?.(.09)}}},
 nakavt(n,d,p,it,v){KVG.F=KVG.F.filter(q=>q!==n);n.kv=null;for(const m of KVG.F)if(m.kv.hd===n)KVG.birak(m);n.sl={hp:55,d:null,t:0,par:'govde',yan:'R',v:[0,1.4,0],lk:1,uy:5+Math.random()*4};SLH.yik(n,'kafa',_v(d.x,.15,d.z),p,it*1.25);n.sl.b.par='govde';n.sl.b.can=.9;KVG.hsay++;if(v==='o'){SLH.kt=.55;n.ilis?.(-20);n.ani?.('kavga');KVG.h=KVG.F.find(q=>q.kv.hd==='o')||null;if(!KVG.h){toast('Yere serdin','Birazdan kendine gelir. Uzaklaşsan iyi olur.');KVG.bit()}}},
 /* ---- ortak poz: temel duruş, adım, vuruş, savunma, yay ---- */
 yere(o,R){/* tabana oturt */const P=ANI.zincir(o),m=Math.min(P.L_Foot.y,P.R_Foot.y),t=R.b.L_Foot.bp.y+.012;o.pel.y-=clamp(m-t,-.12,.30)},
 yumruk(o,w){const P=ANI.zincir(o);for(const k of['L_','R_']){const s=k==='L_'?-1:1,d=_v().subVectors(P[k+'Hand'],P[k+'Forearm']).normalize(),n=_v(-s*.85,-.9*(1-Math.max(0,d.y)),-.25*Math.max(0,d.y));n.addScaledVector(d,-n.dot(d)).normalize();const e=ANI.yonQ(k,[[d.x*s,d.y,d.z],[n.x*s,n.y,n.z],[1.25,1.65,1.2]]);o.q[k+'Hand'].slerp(e.q,w);for(let f=1;f<5;f++)['','1','2'].forEach((j,i)=>{const b=k+'Finger'+f+j;if(o.q[b])o.q[b].slerp(_q().setFromAxisAngle(e.ax,e.b[i]).multiply(e.q),w)});['','1','2'].forEach((j,i)=>{const b=k+'Finger0'+j;if(o.q[b])o.q[b].slerp(_q().setFromAxisAngle(e.ax,e.b[i]*.45).multiply(e.q),w)})}},
 kur_(o,R,orn,q,dt){/* q: {sn,v,faz,yn,st,sv,s,kad} */
  orn(R,o,'gard',q.sn/ANI.k.gard.T);if(q.v>.08){const X=KVG._x??=ANI.yeni();if(DVN.ok&&q.yl!==undefined)DVN.yonlu(orn,R,X,q.faz,q.yl,q.v,q.kad);else orn(R,X,q.kad?'kyuru':'yuru',q.faz);const w=sm(0,.7,q.v)*.95;ANI.kar(o,X,w,/Thigh|Calf|Foot|Toe/);o.pel.lerp(X.pel,w)}
  if(q.st){const k=ANI.k[q.st.ad],Y=KVG._y??=ANI.yeni();orn(R,Y,q.st.ad,q.st.u);const w=sm(0,.10,q.st.u)*(1-sm(.80,1,q.st.u));ANI.kar(o,Y,w);/* vururken ilerliyorsa bacaklar adım atar, kaymaz */if(DVN.ok&&q.gz>.35){const X=KVG._x??=ANI.yeni();DVN.yonlu(orn,R,X,q.faz,0,Math.min(1.7,q.gz),q.kad);ANI.kar(o,X,sm(.35,1.3,q.gz)*.85,/Thigh|Calf|Foot|Toe/)}}
  if(q.eg!==undefined){const Y=KVG._y??=ANI.yeni();orn(R,Y,'egil',q.eg);ANI.kar(o,Y,sm(0,.14,q.eg)*(1-sm(.82,1,q.eg)))}
  KVG.yere(o,R);
  if(q.sv>0){ANI.don(o,['Spine','Spine1','Spine2'],rx(-.09*q.sv));ANI.don(o,['Neck','Head'],rx(-.16*q.sv));const P=ANI.zincir(o),H=P.Head;for(const k of['L_','R_']){const s=k==='L_'?-1:1;ANI.el(o,k,_v(H.x+s*.075,H.y+.015,H.z-.20),q.sv,_v(s*.35,-1,-.15),ANI.YON.agiz)}}
  KVG.yumruk(o,1);
  const s=q.s;if(s){for(const a of['x','y','z']){const w='w'+a;s[w]+=(-s[a]*150-s[w]*13)*dt;s[a]=clamp(s[a]+s[w]*dt,-.7,.7)}if(Math.abs(s.x)+Math.abs(s.y)+Math.abs(s.z)>.004){const e=_q().setFromEuler(new THREE.Euler(s.x,-s.y,s.z)),kol=KVG.kol??=[...ANI.kolAd('L_'),...ANI.kolAd('R_'),'L_Clavicle','R_Clavicle'];ANI.don(o,['Spine'],_q().slerp(e,s.gv?.8:.35));ANI.don(o,['Spine1','Spine2',...kol],_q().slerp(e,s.gv?1:.6));ANI.don(o,['Neck'],e);ANI.don(o,['Head'],s.gv?_q().slerp(e,.7):_q().slerp(e,1).multiply(_q().slerp(e,.7)))}}},
 /* ---- oyuncu ---- */
 don(o,dt){if(!KVG.a||!KVG.h||o.kos&&!KVG.st&&(o.vg||0)>2.2)return false;const n=KVG.h,a=Math.atan2(n.x-S.x,-(n.z-S.z))-S.h,e=Math.atan2(Math.sin(a),Math.cos(a));S.h+=clamp(e*11,-9,9)*dt;o.don=0;return true},
 hizSin(v){if(!KVG.a)return v;if(KVG.st||KVG.sars>0||KVG.sy)return 0;return OYN.kos||key.sh?v:Math.min(v,KVG.sv?.9:1.75)},
 poz(o,dt){const is=KVG.a&&KVG.hz&&!VHC.ak&&!((o.vg||0)>2.4)&&['BEKLE','YURU','KOS'].includes(o.d)|0;KVG.w+=((is||KVG.a&&KVG.hz&&(o.vg||0)<2.4?1:0)-KVG.w)*(1-Math.exp(-dt*8));if(KVG.w<.01){KVG.w=0;KVG.B=null;return}
  const B=KVG.B??=ANI.yeni(),v=o.vg||0,n=KVG.h;let yn=1;if(n&&v>.1){const a=Math.atan2(o.vx,-o.vz)-S.h;yn=DVN.ok?1:Math.cos(a)<-.2?-1:1;KVG.yl=a}KVG.faz=((KVG.faz||0)+yn*(DVN.ok?dt/lerp(1.05,.74,clamp(v/1.5,0,1))*sm(0,.1,Math.max(v,KVG.gz||0)):v*dt/1.15)+10)%1;KVG.sw=(KVG.sw||0)+((KVG.sv?1:0)-(KVG.sw||0))*(1-Math.exp(-dt*16));ANI.R=MAN;KVG.kur_(B,MAN,(R,q,a,f)=>ANI.ornek(q,a,f),{sn:o.sn,v,gz:KVG.gz||0,yl:KVG.yl,faz:KVG.faz,st:KVG.st,eg:KVG.sy?clamp(KVG.sy.t/.85,0,1):undefined,sv:KVG.sw,s:KVG.s??=KVG.yay()},dt);if(KVG.kr<1){KVG.kr=Math.min(1,KVG.kr+dt/KVG.krs);ANI.kar(B,KVG.E,1-sm(0,1,KVG.kr))}ANI.kar(o.poz,B,KVG.w)},
 /* ---- rakip ---- */
 kisi(n,dt,H){const q=n.kv,R=H.R,o=n.P,hd=q.hd,T=KVG.yer(hd);ANI.R=R;n.sn+=dt;q.t+=dt;n.git=null;if(!KVG.hz){return}
  const dx=T.x-n.x,dz=T.z-n.z,D=Math.hypot(dx,dz)||.01,h=Math.atan2(dx,-dz);let vx=0,vz=0;q.sv=Math.max(0,q.sv-dt);
  if(q.d==='gard'){q.bk-=dt;q.yt-=dt;if(q.yt<0){q.yt=.8+Math.random()*1.8;q.yn=Math.random()<.35?0:Math.random()<.5?1:-1}const uz=D>1.62?1:D<1.28?-1:0,V=D>4?2.7:1.35;vx=Math.sin(h)*uz*V+Math.cos(h)*q.yn*.55*(uz?.4:1);vz=-Math.cos(h)*uz*V+Math.sin(h)*q.yn*.55*(uz?.4:1);
   // oyuncu vuruyorsa bazen kapanır
   if(hd==='o'&&KVG.st&&!KVG.st.gr&&D<1.6){KVG.st.gr=1;const z=Math.random();if(z<.20*q.cs)q.sv=.5;else if(z<.34*q.cs){q.d='egil';q.t=0;n.gecis?.(.08)}}
   const olu=hd==='o'?SLH.olu:!hd.kv;if(olu){KVG.birak(n);return}
   if(q.bk<0&&D<1.95&&q.sv<=0&&(hd!=='o'||KVG.sira_(n))){const L_=['jab','kros','biriki','seri3','seri3b','ikikr','krosel','serig','jab','savur','biriki'];q.st={ad:L_[Math.random()*L_.length|0],u:0};q.d='vur';q.t=0;n.gecis?.(.12)}}
  else if(q.d==='vur'){const s=q.st,k=ANI.k[s.ad],o0=s.u;s.u+=dt*(KVG.HIZ[s.ad]||1)*.92/k.T;if(o0<k.vur){const l=clamp(D-KVG.mes(s.ad),-.45,.7),z=(k.vur-o0)*k.T;if(D<2.3)KVG.it(dx/D*l*Math.min(1,dt/Math.max(z,dt)),dz/D*l*Math.min(1,dt/Math.max(z,dt)),n)}
   KVG.vurus(s,k,n,hd);if(!n.kv)return;if(s.u>=1){q.st=null;q.d='gard';q.bk=(.55+Math.random()*1.5)/q.cs;if(Math.random()<.25)q.bk=.12;n.gecis?.(.18)}}
  else if(q.d==='egil'){if(q.t<.45){vx=Math.cos(h)*q.yn*.9;vz=Math.sin(h)*q.yn*.9}if(q.t>.9){q.d='gard';q.bk=Math.min(q.bk,.05);n.gecis?.(.12)}}
  else if(q.d==='sars'){q.st=null;if(q.t>q.T){q.d='gard';q.bk=Math.max(q.bk,.35+Math.random()*.5);n.gecis?.(.2)}}
  const f=1-Math.exp(-dt*6);q.ux=(q.ux||0)+(vx-(q.ux||0))*f;q.uz=(q.uz||0)+(vz-(q.uz||0))*f;q.vx*=Math.exp(-dt*5.5);q.vz*=Math.exp(-dt*5.5);KVG.it((q.ux+q.vx)*dt,(q.uz+q.vz)*dt,n);n.y+=clamp(ground(n.x,n.z,n.y+1)-n.y,-dt*4,dt*4);
  // iç içe geçme
  for(const m of KVG.F)if(m!==n&&m.kv){const a=n.x-m.x,b=n.z-m.z,e=Math.hypot(a,b)||.01;if(e<.72){n.x+=a/e*(.72-e)*.5;n.z+=b/e*(.72-e)*.5}}{const a=n.x-S.x,b=n.z-S.z,e=Math.hypot(a,b)||.01;if(e<.66){n.x+=a/e*(.66-e);n.z+=b/e*(.66-e)}}
  n.don(h,dt,8);const tx=q.ux+q.vx,tz=q.uz+q.vz,v=Math.hypot(tx,tz),yn=tx*Math.sin(n.h)-tz*Math.cos(n.h)<-.1?-1:1;n.faz=(n.faz+(DVN.ok&&v<2?dt/lerp(1.05,.74,clamp(v/1.5,0,1))*sm(0,.1,v):yn*v*dt/1.15)+10)%1;n.v=0;q.sw=(q.sw||0)+((q.sv>0?1:0)-(q.sw||0))*(1-Math.exp(-dt*16));
  if(v>2&&q.d==='gard'){NPC.orn(R,o,'dur',n.sn/7);ANI.kar(o,NPC.orn(R,KVG._x??=ANI.yeni(),'kos',n.faz),sm(1.6,2.4,v));KVG.yumruk(o,1)}else KVG.kur_(o,R,NPC.orn,{sn:n.sn+n.no*.7,v,yl:v>.05?Math.atan2(tx,-tz)-n.h:0,faz:n.faz,st:q.st,eg:q.d==='egil'?clamp(q.t/.9,0,1):undefined,sv:q.sw,s:q.s},dt);
  if(n.kr<1){n.kr=Math.min(1,n.kr+dt/(n.krs||.3));ANI.kar(o,n.E,1-sm(0,1,n.kr))}if(n.D<24)YUZ.kisi(n,dt);ANI.zincir(o);NPC.yaz(H,n.sr,o);H.o.setMatrixAt(n.sr,_am.makeRotationY(Math.atan2(Math.sin(n.h),-Math.cos(n.h))).setPosition(n.x,n.y,n.z));ANI.R=MAN},
 /* aynı anda tek kişi vursun */
 sira_(n){return!KVG.F.some(m=>m!==n&&m.kv?.d==='vur'&&m.kv.hd==='o')&&!(KVG.sars>0&&Math.random()<.8)},
 /* ---- her kare ---- */
 tik(dt){/* kavga bitse de sönümlenmeli: yoksa kamera titrer kalır */KVG.cam=(KVG.cam||0)*Math.exp(-dt*9);if(KVG.cam<.0005)KVG.cam=0;for(const n of KVG.iz)if(n.yer&&KVG.F[0])n.yer.h=Math.atan2(KVG.F[0].x-n.x,-(KVG.F[0].z-n.z));
  for(const n of KVG.F.slice()){if(!NPC.A.includes(n)||n.sl||n.D>70)KVG.F=KVG.F.filter(q=>q!==n)}
  KVG.ortam(dt);if(!KVG.F.length&&KVG.iz.length&&!KVG.a&&(KVG.izT=(KVG.izT||0)+dt)>5){KVG.izT=0;KVG.dagit()}
  if(!SLH.var){SLH.canT+=dt;if(SLH.canT>6&&SLH.can<100&&!SLH.olu){SLH.can=Math.min(100,SLH.can+dt*9);SLH.hud(1)}SLH.vg=Math.max(0,(SLH.vg||0)-dt*1.6);if(!SLH.olu)$('vurg').style.opacity=clamp(SLH.vg*.8+(SLH.can<35?.3:0),0,1)}
  const E=$('kvh');if(!KVG.a){if(E&&!E.hidden)E.hidden=true;return}
  if(S.mode!=='ride'||!OYN.yaya()||VHC.ak||SLH.olu||SLH.el>=0||DLG_.acik){KVG.bit(1);return}
  KVG.F.filter(n=>n.kv.hd==='o').forEach(n=>{const d=Math.hypot(n.x-S.x,n.z-S.z);if(!KVG.h||!KVG.h.kv||d<Math.hypot(KVG.h.x-S.x,KVG.h.z-S.z)-.7&&!KVG.st)KVG.h=n});const n=KVG.h;if(!n||!n.kv){KVG.bit();return}
  E.hidden=false;E.firstChild.style.width=clamp(n.kv.hp,0,100)+'%';
  const dx=n.x-S.x,dz=n.z-S.z,D=Math.hypot(dx,dz)||.01;if(D>13){KVG.kac+=dt;if(KVG.kac>1.5){toast('Uzaklaştın','Peşini bıraktılar.');KVG.bit(1);return}}else KVG.kac=0;
  KVG.komT-=dt;KVG.sars=Math.max(0,(KVG.sars||0)-dt);KVG.v.x*=Math.exp(-dt*5.5);KVG.v.z*=Math.exp(-dt*5.5);if(Math.hypot(KVG.v.x,KVG.v.z)>.03)KVG.it(KVG.v.x*dt,KVG.v.z*dt,'o');
  if(KVG.sy){const y=KVG.sy;y.t+=dt;const v=2.1*(1-sm(.15,.6,y.t));KVG.it(y.x*v*dt,y.z*v*dt,'o');if(y.t>.85){KVG.sy=null;KVG.gc(.15)}}
  const s=KVG.st,X0=S.x,Z0=S.z;if(s){const k=ANI.k[s.ad],o0=s.u;s.u+=dt*(KVG.HIZ[s.ad]||1)*1.12/k.T;if(o0<k.vur&&D<2.7){const l=clamp(D-KVG.mes(s.ad),-.35,.62),z=(k.vur-o0)*k.T,w=Math.min(1,dt/Math.max(z,dt));KVG.it(dx/D*l*w,dz/D*l*w,'o')}if(dt>0)KVG.gz=(KVG.gz||0)+(Math.hypot(S.x-X0,S.z-Z0)/dt-(KVG.gz||0))*Math.min(1,dt*30);KVG.vurus(s,k,'o',n);if(KVG.st===s){if(KVG.sira!==undefined&&s.u>k.vur+.16)KVG.sirada(KVG.sira);else if(s.u>=1){KVG.st=null;KVG.komT=.55;KVG.gc(.16)}}}else if(KVG.gz)KVG.gz=0},
 /* kamera sarsıntısı */
 sarsinti(){const c=KVG.cam||0;if(c>.001){cam.position.x+=Math.sin(clock*61)*c;cam.position.y+=Math.sin(clock*73)*c*.8}},
 /* mahallede ara sıra iki genç birbirine girer (Erdoğdu, Faroz, Bahçecik) */
 ortam(dt){if((KVG.ort-=dt)>0)return;KVG.ort=25;if(KVG.F.length||KVG.a||S.mode!=='ride'||!OYN.yaya()||SLH.kv)return;const b=['erdogdu','erdogdulisesi','faroz','bahcecik'].some(i=>L[i]&&Math.hypot(L[i].p[0]-S.x,L[i].p[1]-S.z)<420);if(!b||SLH.yasak()||Math.random()>.45)return;const A=per.a.filter(c=>c.r&&!c.npc&&KVG.yayaS(c)&&(d=>d>9&&d<34)(Math.hypot(c.x+c.jx-S.x,c.z+c.jz-S.z)));for(const a of A)for(const c of A)if(a!==c&&Math.hypot(a.x-c.x,a.z-c.z)<14){KVG.ikili(a,c);return}},
 ikili(a,c){KVG.yukle();const n=SLH.kisiYap(a),m=SLH.kisiYap(c);KVG.hedefle(n,m);KVG.hedefle(m,n);n.der('Ne bakıyorsun lan!');setTimeout(()=>m.kv&&m.der('Sana ne, gel bakalım!'),900);KVG.seyir(n.x,n.z);KVG.ort=160;return[n,m]},
 kur(){const h=$('hud'),d=document.createElement('div');d.id='kvp';d.innerHTML='<button id="kY" aria-label="Yumruk">Yumruk</button><button id="kS" aria-label="Sağlam yumruk">Sağlam</button><button id="kB" aria-label="Savun">Savun</button>';h.appendChild(d);const e=document.createElement('div');e.id='kvh';e.hidden=true;e.innerHTML='<i></i>';h.appendChild(e);
  const st=document.createElement('style');st.textContent='@media(max-width:700px){#hud #kvh{left:16px;top:calc(68px + env(safe-area-inset-top));transform:none;width:120px}}#kvh{position:absolute;left:50%;top:calc(18px + env(safe-area-inset-top));transform:translateX(-50%);width:min(38vw,230px);height:6px;border-radius:3px;background:#0008;overflow:hidden}#kvh i{display:block;height:100%;background:#ff5a4a;transition:width .18s}#kvp{display:none}@media(hover:none),(pointer:coarse){#hud.kavga #kvp{display:block}#hud.kavga #zip,#hud.kavga #sSil,#hud.kavga #etk,#hud.kavga #etk2,#hud.kavga #etk3{display:none!important}#kvp button{position:absolute;border-radius:50%;border:1px solid #fff4;background:#1b1f25b8;color:#fff;font:600 12px system-ui,sans-serif;pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none}#kvp button.on{background:#ffffffe0;color:#17131a}#kY{right:calc(20px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));width:80px;height:80px;background:#c0392bd9!important}#kS{right:calc(110px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));width:64px;height:64px}#kB{right:calc(30px + env(safe-area-inset-right));bottom:calc(120px + env(safe-area-inset-bottom));width:64px;height:64px}#hud.kavga #kos{position:absolute;right:calc(108px + env(safe-area-inset-right));bottom:calc(104px + env(safe-area-inset-bottom));width:48px!important;height:48px!important}}';document.head.append(st);
  const bas=(i,f,g)=>{const b=$(i);b.addEventListener('pointerdown',q=>{q.preventDefault();b.classList.add('on');f()});for(const q of['pointerup','pointercancel'])b.addEventListener(q,()=>{b.classList.remove('on');g&&g()})};bas('kY',()=>KVG.vur(0));bas('kS',()=>KVG.vur(1));bas('kB',()=>{KVG.sv=1},()=>{KVG.sv=0});
  addEventListener('keydown',q=>{if(q.repeat||S.mode!=='ride'||DLG_.acik||VHC.ak||SLH.el>=0||!OYN.yaya())return;if(q.code==='KeyG')KVG.vur(0);else if(q.code==='KeyH'&&KVG.a)KVG.vur(1);else if(q.code==='KeyB'&&KVG.a)KVG.sv=1});addEventListener('keyup',q=>{if(q.code==='KeyB')KVG.sv=0});
  const c=$('c');c.addEventListener('mousedown',q=>{if(!KVG.a||touch)return;if(q.button===0)KVG.vur(0);if(q.button===2)KVG.sv=1});addEventListener('mouseup',q=>{if(q.button===2)KVG.sv=0});addEventListener('blur',()=>{KVG.sv=0})}};
