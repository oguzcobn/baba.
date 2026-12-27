'use strict';
/* ==== AŞAMA 04: cüzdan, dolmuş ve taksi işi, balıkçı tezgâhı ====
   CZD: para ve poşet. DLM: sefer (yolcu alma, ücret, para üstü, inme isteği, puan). BLK: tartıp poşete koyan balıkçı.
   Hat adları, uzunlukları ve ücretler: Trabzon Büyükşehir Belediye Meclisi'nin 19 Ekim 2026'da yürürlüğe giren dolmuş tarifesi (yerel basından).
   Doğu/batı ayrımı ve Pazarkapı kalkışı: 9 Şubat 2026 UKOME düzeni. Hattın geçtiği semtler (via) tarifedeki sıradadır;
   aradaki sokaklar NAV ile bulunur, durakların tam yeri ve bazı son noktalar (tah:1) tahmindir. */
const CZD={tl:300,bal:{},
 kur(){try{const k=JSON.parse(localStorage.getItem('trabzon-para')||'null');if(k){CZD.tl=k.tl;CZD.bal=k.bal||{};DLM.K=k.is||DLM.K}}catch(e){}},
 kaydet(){try{localStorage.setItem('trabzon-para',JSON.stringify({tl:CZD.tl,bal:CZD.bal,is:DLM.K,vira:VIRA,saat:SAAT.t,yag:SAAT.yag}))}catch(e){}},
 yaz:n=>Math.round(n).toLocaleString('tr-TR')+' TL',
 ekle(n){CZD.tl=Math.round(CZD.tl+n);CZD.kaydet()},
 harca(n){if(CZD.tl<n)return false;CZD.ekle(-n);return true},
 poset(){const L_=Object.entries(CZD.bal).filter(q=>q[1]>0).map(([a,k])=>k+' kg '+BLK.T[a].ad.toLowerCase());return L_.length?'Poşette: '+L_.join(', '):''}};

const DLM={K:{sefer:0,taksi:0,top:0},a:null,v:null,
 PZ:[-744,-470],
 /* b: 0 doğu (Meydan), 1 batı (Meydan – Pazarkapı). via: [semt, x, z] */
 HAT:{
  yenicuma:{ad:'Yenicuma',tab:'YENİCUMA',b:0,km:1.5,u:[40,29],via:[['Yenicuma',-1100,980]]},
  boztepe:{ad:'Boztepe – Kemik Hastanesi',tab:'BOZTEPE',b:0,km:4.9,u:[40,29],via:[['Boztepe',183,799],['Yavuz Selim Kemik Hastanesi',-408,1108]]},
  ktu:{ad:'KTÜ',tab:'KTÜ',b:0,km:5,u:[40,29],via:[['Değirmendere',1400,760],['KTÜ',3256,822]]},
  tip:{ad:'Kalkınma – Tıp Fakültesi',tab:'TIP FAKÜLTESİ',b:0,km:5.5,u:[40,29],tah:1,via:[['Değirmendere',1400,760],['Kalkınma',2900,1080],['Tıp Fakültesi',3480,1330]]},
  cukur:{ad:'Çukurçayır',tab:'ÇUKURÇAYIR',b:0,km:6,u:[45,33],via:[['Çukurçayır',-67,1860]]},
  tesis:{ad:'Trabzonspor Tesisleri',tab:'TS TESİSLERİ',b:0,u:[45,33],via:[['KTÜ',3256,822],['Trabzonspor Tesisleri',4295,587]]},
  erdogdu:{ad:'Erdoğdu Cami Yanı',tab:'ERDOĞDU',b:1,km:3.2,u:[40,29],via:[['Erdoğdu Cami Yanı',-1866,994]]},
  bahcecik:{ad:'Bahçecik',tab:'BAHÇECİK',b:1,km:3.8,u:[40,29],tah:1,via:[['Bahçecik',-1242,1791]]},
  ayasofya:{ad:'Fatih – Ayasofya – Kuran Kursu',tab:'AYASOFYA',b:1,km:4.6,u:[40,29],tah:1,via:[['Ayasofya',-2890,211],['Fatih',-3040,565]]},
  camlik:{ad:'Camiyanı – Çatak – Çamlık',tab:'ÇAMLIK',b:1,km:4.3,u:[40,29],tah:1,via:[['Camiyanı',-1866,994],['Çamlık',-2560,2400]]},
  yesiltepe:{ad:'Aydınlıkevler – Yeşiltepe',tab:'YEŞİLTEPE',b:1,km:5,u:[40,29],tah:1,via:[['Aydınlıkevler',-2660,1100],['Yeşiltepe',-3250,1350]]},
  besirli:{ad:'Site – Karşıyaka – Beşirli',tab:'BEŞİRLİ',b:1,km:6,u:[45,33],tah:1,via:[['Karşıyaka',-3900,1050],['Beşirli',-4400,880]]}},
 uc(k){return DLM.HAT[k].u},
 /* minibüsteki koltuklar: [x, z] araç ekseninde; ön, tekli, iki üçlü sıra */
 KOL:[[-.55,1.67],[.55,1.67],[-.55,.66],[0,1.67],[.42,-1.16],[-.55,-.16],[0,.66],[.55,.66]],
 kur(){CZD.kur();const m=L.meydan.p,b=VHC.yerBul(m[0]+34,m[1]-14,{W:1.02,L:5.95},170)||[m[0]+30,m[1],0];const v=DLM.v=new Arac({id:'dolmus',tip:'minibus',hep:1,x:b[0],z:b[1],h:b[2],renk:'#f4f4f2',ad:'Dursun Usta’nın dolmuşu',sahip:'dursun',erisim:'yok',surK:0,surH:0});v.ev0=[b[0],b[1],b[2]];VHC.ekle(v);
  {const q=v.ev0,c=Math.cos(q[2]),s=Math.sin(q[2]);let y=null;for(const[X,Z]of[[-2.1,-1.2],[2.1,-1.2],[-2.6,.6],[2.6,.6],[0,-4.4],[0,4.4]]){const x=q[0]+X*c-Z*s,z=q[1]+X*s+Z*c;if(!hit(x,z,.4,ground(x,z)+.6)&&OYN.gecer(x,z)&&roadGap(x,z).d>.2){y=[x,z];break}}DLM.dy=y||mkBos(q[0]+3,q[1]+3,{r:.4,yol:.5,ar:.7})}
  BLK.kur();PZR.kur()},
 kisi(){const[x,z]=DLM.dy,v=DLM.v,B=BLK.y;return[
  {id:'dursun',ad:'Dursun Usta',yas:57,mes:'Dolmuşçu',kis:'neşeli',tip:4,ev:'Erdoğdu',isy:'Meydan dolmuş durağı',gorev:'sefer',taraf:1,rutin:[{s:[0,24],y:()=>({x,z,y:ground(x,z),h:Math.atan2(v.ev0[0]-x,-(v.ev0[1]-z))+2.2}),is:'sohbet'}]},
  {id:'hamdi',ad:'Hamdi Usta',yas:49,mes:'Balıkçı esnafı',kis:'sakin',tip:5,ev:'Faroz Mahallesi',isy:'Moloz’daki balık tezgâhı',taraf:1,rutin:[{s:[6,21.5],y:()=>({x:B[0],z:B[1],y:ground(B[0],B[1]),h:BLK.h}),is:'esnaf'}]}]},

 /* ---------------- yolcular ---------------- */
 yolcu(x,z,h,i){const tip=[0,1,2,3,6,7,8,9,10,11,12,13][(i*5+(clock*7|0))%12],n=new Kisi({id:'yol'+(DLM.no=(DLM.no||0)+1),ad:'Yolcu',yas:0,mes:'Yolcu',kis:'sakin',tip,rutin:[],gec:{j:i,tip,r:null,x,z,jx:0,jz:0}});n.e=null;n.taks=1;n.x=x;n.z=z;n.y=ground(x,z);n.h=h;n.gor=1;n.is='bekle';n.yer={x,z,h};NPC.A.push(n);return n},
 sil(n){n.gor=0;n.arac=0;n.sil();for(const A of[NPC.A,NPC.yk]){const i=A.indexOf(n);if(i>=0)A.splice(i,1)}},
 /* kapıya yürü, koltuğa geç */
 bindir(v,n,kap,kol,son){n.yer=null;n.nb=0;const w=v.w(...kap);n.git={yol:[[w[0],w[2]]],i:0,v:1.6,son:()=>{n.gor=0;n.arac=1;n.git=null;n.kap=kap;n.kol=kol;n.bt=0;ayakSes('ahsap',.4,1);son&&son()}}},
 indir(v,n,kap){n.arac=0;n.kol=null;const w=v.w(kap[0]+.25,kap[1]);n.x=w[0];n.z=w[2];n.y=ground(w[0],w[2],v.p.y+.8);n.h=v.h+1.57;n.gor=1;n.kr=1;const o=v.w(kap[0]+1.1,kap[1]+9+Math.random()*7);n.sonT=clock+26;n.git={yol:[[o[0],o[2]]],i:0,v:1.35,son:()=>{n.sonT=Math.min(n.sonT,clock+4);n.yer={x:n.x,z:n.z,h:n.h}}};DLM.gid.push(n)},
 gid:[],
 /* koltuktaki yolcu: kendi iskeletiyle oturur, araçla birlikte yatar */
 otur(v,n,dt){const H=NPC.govde(n.tip),ic=v.M?.ic;if(!H||!ic)return;if(!n.H){const i=H.sa.indexOf(null);if(i<0)return;H.sa[i]=n;n.H=H;n.sr=i;n.P??=ANI.yeni()}ANI.R=H.R;n.sn+=dt;n.bt=Math.min(1,(n.bt||0)+dt/1.1);const k=sm(0,1,n.bt),p=v.p,o=n.P;NPC.orn(H.R,o,'otur',n.sn/4+n.no*.37);const[X,Z]=n.kol;o.pel.set(lerp(n.kap[0]-.35,X,k)-clamp(p.ay||0,-6,6)*.005,ic.hy+(1-k)*.32,lerp(n.kap[1],Z,k)+.02);ANI.don(o,['Spine','Spine1','Spine2'],rx(-.03-clamp(p.ax||0,-6,6)*.012));{const a=Math.sin(n.sn*.31+n.no*2)*.5;ANI.don(o,['Neck','Head'],_q().setFromAxisAngle(_v(0,1,0),a*.4))}ANI.zincir(o);NPC.yaz(H,n.sr,o);const e=TRF._e??=new THREE.Euler(0,0,0,'YXZ');e.set(-p.pit,-v.h+Math.PI,-p.rol);_am.makeRotationFromEuler(e).setPosition(v.x,p.y,v.z);H.o.setMatrixAt(n.sr,_am);n.x=v.x;n.z=v.z;n.y=p.y;ANI.R=MAN},

 /* ---------------- güzergâh ve duraklar ---------------- */
 yol(a,b){const Y=TRF.rota(a[0],a[1],b[0],b[1]);if(!Y||Y.length<12)return null;const s=[0];for(let i=1;i<Y.length;i++)s.push(s[i-1]+Math.hypot(Y[i][0]-Y[i-1][0],Y[i][1]-Y[i-1][1]));Y.s=s;Y.boy=s.at(-1);return Y},
 boya(Y){const s=[0];for(let i=1;i<Y.length;i++)s.push(s[i-1]+Math.hypot(Y[i][0]-Y[i-1][0],Y[i][1]-Y[i-1][1]));Y.s=s;Y.boy=s.at(-1);return Y},
 /* durak adı: semt noktası, yakındaki bilinen yer ya da sokak */
 adla(Y,D,son){const al=new Set([son]);D.forEach((d,k)=>{if(d.son){d.ad=son;return}let ad=null;for(const[n,i]of Y.W)if(!al.has(n)&&Math.abs(Y.s[i]-d.s)<150)ad=n;if(!ad){const l=LM.filter(l=>!['uzun','simit','barikat','lara','royal'].includes(l.id)).map(l=>[Math.hypot(l.p[0]-d.x,l.p[1]-d.z)-(l.r||0)*.3,l]).sort((a,b)=>a[0]-b[0])[0];if(l&&l[0]<120){const n=l[1].n.replace(/ \(.*/,'').replace(/ ve .*/,'');if(!al.has(n))ad=n}}if(!ad){for(let q=0;q<14&&!ad;q++)for(const e of[1,-1]){const n=Y[clamp(d.i+q*e*3,0,Y.length-1)][3].n;if(n&&!/^(Ara sokak|Cadde|Devlet yolu)$|ara sokağı/.test(n)&&!al.has(n)){ad=n;break}}}if(!ad){const l=LM.filter(l=>!al.has(l.n+' yakını')).map(l=>[Math.hypot(l.p[0]-d.x,l.p[1]-d.z),l]).sort((a,b)=>a[0]-b[0])[0];if(l&&l[0]<330){const n=l[1].n.replace(/ \(.*/,'').replace(/ ve .*/,'')+' yakını';if(!al.has(n))ad=n}}d.ad=ad||(k+1)+'. durak';al.add(d.ad)})},
 /* ön cam üstündeki hat levhası */
 levha(s){const v=DLM.v;v.lev=s;const M=v.M;if(!M)return;if(!M.lev){const c=document.createElement('canvas');c.width=512;c.height=96;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const mk=(x,y,z,ry,w,h)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:'#fff',emissiveIntensity:.35,roughness:.5}));o.position.set(x,y,z);o.rotation.y=ry;M.g.add(o);return o};mk(0,1.33,-2.36,Math.PI,.92,.17).rotation.x=-.62;mk(1.012,1.16,-.60,Math.PI/2,.80,.15);M.lev={c,t}}const g=M.lev.c.getContext('2d');g.fillStyle='#10233f';g.fillRect(0,0,512,96);g.fillStyle='#ffd34a';g.textAlign='center';g.textBaseline='middle';g.font='800 62px Arial';g.fillText(s,256,51,490);M.lev.t.needsUpdate=true;M.lev.s=s},
 nerede(Y,s){let a=0,b=Y.length-1;while(a<b){const m=a+b>>1;Y.s[m]<s?a=m+1:b=m}return a},
 /* yolun sağındaki ilk boş kaldırım noktası */
 kaldirim(Y,i){for(const d of[0,2,-2,4,-4,7,-7,10,-10,14,-14]){const k=clamp(i+d,1,Y.length-2),a=Y[k-1],b=Y[k+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,y0=ground(Y[k][0],Y[k][1]);for(let o=1;o<9;o+=.25){const x=Y[k][0]+nx*o,z=Y[k][1]+nz*o,g=roadGap(x,z).d;if(g<.6)continue;if(g>2.6||hit(x,z,.35,y0+.8)||!OYN.gecer(x,z)||Math.abs(ground(x,z)-y0)>.7)break;return{i:k,x,z,h:Math.atan2(-nx,nz),t:[(b[0]-a[0])/l,(b[1]-a[1])/l]}}}return null},
 tabela(D){const b=new Build(0,0,0),G=new THREE.Group();for(const d of D){const y=ground(d.x,d.z),x=d.x-d.t[0]*1.3,z=d.z-d.t[1]*1.3,yy=ground(x,z);if(hit(x,z,.15,y+.8)||roadGap(x,z).d<.35)continue;b.cyl(.035,.035,2.5,'#8d9499',x,yy,z,8);const o=new THREE.Mesh(new THREE.BoxGeometry(.52,.52,.03),DLM.tm??=[0,0,0,0,1,1].map(k=>SM_(k?{map:cvs(128,128,g=>{g.fillStyle='#1d4f9c';g.fillRect(0,0,128,128);g.strokeStyle='#fff';g.lineWidth=6;g.strokeRect(7,7,114,114);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font='800 62px Arial';g.fillText('D',64,54);g.font='700 19px Arial';g.fillText('DOLMUŞ',64,102)}),roughness:.5}:{color:'#8d9499'})));o.position.set(x,yy+2.35,z);o.rotation.y=-Math.atan2(d.t[0],-d.t[1]);o.castShadow=true;G.add(o)}const m=b.done(G);m.material=SM_({vertexColors:true,roughness:.5});scene.add(G);return G},

 /* ---------------- dolmuş seferi ---------------- */
 hatSec(n){DLG_.sun([['Doğu hatları (Meydan’dan)',0],['Batı hatları (Pazarkapı’dan)',1]].map(([ad,b])=>({ad,yap:()=>{DLG_.soyle(b?'Batı dolmuşları Pazarkapı’da toplanır. Meydan’dan çıkar, Pazarkapı’ya uğrarsın.':'Doğu dolmuşları Meydan’dan kalkar.');DLM.hatSec2(b)}})).concat({ad:'Vazgeçtim',yap:()=>DLG_.ana()}))},
 hatSec2(b){DLG_.sun([...Object.entries(DLM.HAT).filter(q=>q[1].b===b).map(([k,h])=>({ad:`${h.ad} · ${h.u[0]} TL`,yap:()=>{DLG_.kapat('Yolun açık olsun, acele etme!');VHC.ver(DLM.v);DLM.basla(k,0)}})),{ad:'Vazgeçtim',yap:()=>DLG_.ana()}])},
 basla(hat,ters){if(DLM.a)DLM.bitir(0);const v=DLM.v,H=DLM.HAT[hat],M=['Meydan',...L.meydan.p],Z=['Pazarkapı',...DLM.PZ],V=[...(H.b?[Z]:[]),...H.via],W=ters?[...V.slice(0,-1).reverse(),M]:V;let Y=[];{let a=[v.x,v.z];for(const w of W){const p=DLM.yol(a,[w[1],w[2]]);if(!p){Y=null;break}Y=Y.concat(Y.length?p.slice(2):p);w.i=Y.length-1;a=[w[1],w[2]]}if(Y){DLM.boya(Y);Y.W=W.map(w=>[w[0],w.i])}}if(!Y){toast('Hat açılamadı','Buradan güzergâh bulunamadı. Dolmuşu Meydan’a götür.');return false}
  const ar=Math.max(290,Y.boy/9),D=[];for(let s=45;s<Y.boy-150;s+=ar){const d=DLM.kaldirim(Y,DLM.nerede(Y,s));if(d&&(!D.length||Y.s[d.i]-D.at(-1).s>140)){d.s=Y.s[d.i];D.push(d)}}{const d=DLM.kaldirim(Y,Y.length-4)||{i:Y.length-3,x:Y.at(-3)[0],z:Y.at(-3)[1],h:0,t:[0,1]};d.s=Y.s[d.i];d.son=1;D.push(d)}while(D.length>1&&D.at(-1).s-D.at(-2).s<130)D.splice(-2,1);DLM.adla(Y,D,ters?'Meydan':H.via.at(-1)[0]);
  DLM.levha(ters?'MEYDAN':H.tab);DLM.a={is:'dolmus',H,U:H.u,hat,ters,v,Y,D,k:0,s:0,i:0,Yc:[],Q:[],has:0,say:0,puan:100,kz:0,h0:v.hasar,G:DLM.tabela(D)};toast(ters?`${H.ad.split(' – ').at(-1)} – Meydan`:`Meydan – ${H.ad}`,`${D.length} durak, ${(Y.boy/1000).toFixed(1).replace('.',',')} km. Tam ${H.u[0]}, öğrenci ${H.u[1]} TL. Dolmuşun direksiyonuna geç.`);GRV.ciz(1);return true},
 bekleyen(d,k,A){d.B=[];const bos=8-A.Yc.length,sa=SAAT.t,yg=sa>=7&&sa<9.5||sa>=16.5&&sa<19.5?1.5:sa<6||sa>22?.5:1,n=d.son||k>=A.D.length-1?0:Math.min(Math.round((k?1+(h2(k*7+DLM.K.sefer*3,A.D.length)*2.4|0):3)*yg),4,Math.max(0,bos));for(let i=0;i<n;i++){let x=d.x+d.t[0]*i*.95,z=d.z+d.t[1]*i*.95;if(hit(x,z,.25,ground(x,z)+.6)||roadGap(x,z).d<.3){x=d.x-d.t[0]*(i+.6)*.6;z=d.z-d.t[1]*(i+.6)*.6}d.B.push(DLM.yolcu(x,z,d.h+(i-1)*.25,k*3+i))}},
 der(s,T=3){MHB.yaz(s,T,0)},
 kir(n,s){const A=DLM.a;if(A.kz>clock)return;A.kz=clock+5;A.puan=Math.max(0,A.puan-n);if(A.Yc.length)DLM.der(s)},
 /* ücret kuyruğu: üç seçenekten doğru para üstü */
 odeme(n){const A=DLM.a,og=n.tip===2||n.tip===11||h2(n.no,5)<.22,ki=!og&&h2(n.no,6)<.14?2:1,U=A.U[og?1:0]*ki,ne=ki>1?'İki kişi':og?'Bir öğrenci':'Bir tam',P=[50,100,200].filter(b=>b>U),b=h2(n.no,A.say)<.3?U:P[h2(n.no,8)*P.length|0];A.say+=ki;A.has+=U;if(b===U){DLM.der(`${ne}, tam para.`,2.2);return}const d=b-U,S_=new Set([d]);for(const k of og?[-11,10,5,-5,1]:[10,-10,5,-5,20])if(S_.size<3&&d+k>0&&d+k<b)S_.add(d+k);A.Q.push({b,d,ne,U,S:[...S_].sort((p,q)=>h2(p,n.no)-h2(q,n.no)),t:0});DLM.der(`${ne} uzatır mısın?`,2.4)},
 ustu(k){const A=DLM.a,q=A.Q.shift();if(!q)return;if(k===q.d){DLM.der(['Sağ ol kaptan.','Eyvallah.','Tamamdır.'][A.say%3],1.8);A.puan=Math.min(100,A.puan+1)}else if(k<q.d){DLM.kir(6,'Kaptan, para üstü eksik!');A.has-=0}else{A.has-=k-q.d;DLM.der('Fazla vermişsin kaptan, neyse hayrını gör.',2.4)}},
 /* direksiyondayken E, Q, R */
 simdi(v){const A=DLM.a;if(!A||A.v!==v||v.kol)return null;const dur=v.hiz()<.5;
  if(A.Q[0]&&A.is==='dolmus')return A.Q[0].S.map(k=>({ad:`${k} TL ver`,yap:()=>DLM.ustu(k)}));
  if(A.is==='dolmus'&&!A.bit){const m=MHB.simdi();if(m)return m}
  if(A.is==='dolmus'){if(A.bit)return[{ad:'Dönüş seferine çık',yap:()=>{const h=A.hat,t=A.ters;DLM.temiz();DLM.basla(h,t?0:1)}}];if(!dur)return null;if(v.surH)return DLM.hazir()?[{ad:'Kapıyı kapat',yap:()=>DLM.kapi(0)}]:null;const d=DLM.durak();if(d||A.Yc.some(n=>n.istek))return[{ad:'Kapıyı aç',yap:()=>DLM.ac_(d)}];return null}
  if(A.is==='taksi'){if(A.d===0&&dur&&Math.hypot(A.n.x-v.x,A.n.z-v.z)<11)return[{ad:'Müşteriyi al',yap:()=>{A.d=1;v.kh[1]=1;VSES.kapi(v);DLM.bindir(v,A.n,[v.W+.45,.15],[v.M.ic.sx,v.M.ic.hz],()=>{v.kh[1]=0;A.d=2;DLM.taksiYol()})}}];if(A.d===2&&dur&&Math.hypot(A.b[0]-v.x,A.b[1]-v.z)<26)return[{ad:'Ücreti al, indir',yap:()=>DLM.taksiSon()}]}return null},
 durak(){const A=DLM.a,v=A.v,d=A.D[A.k];return d&&Math.hypot(d.x-v.x,d.z-v.z)<11&&(Math.sin(v.h)*d.t[0]-Math.cos(v.h)*d.t[1])>.4?d:null},
 kapi(a){const v=DLM.a?.v||DLM.v;if(v.surH===a)return;v.surH=a;VSES.kapi(v,a?0:1)},
 hazir(){const A=DLM.a;return!A.bin&&!A.Yc.some(n=>n.cik)},
 ac_(d){const A=DLM.a,v=A.v,K=[v.W+.42,-.58];DLM.kapi(1);A.ack=0;
  // önce inenler, sonra binenler
  A.Yc.forEach(n=>{n.cik=d&&(d.son||n.in===A.k)||n.istek?1:0});A.inT=.7;A.durd=d;A.bin=0;
  if(d&&d.B)for(const n of d.B){if(!NPC.A.includes(n)||n.sl||n.kork)continue;A.bin++}
  A.binL=d&&d.B?d.B.filter(n=>NPC.A.includes(n)&&!n.sl&&!n.kork):[];A.K_=K;if(d){d.B=null;d.ok=1}},
 tik(dt){const v=DLM.v;if(v){const k=v.surK;v.surK+=clamp((v.surH||0)-v.surK,-dt*1.5,dt*1.5);if(v.M&&v.lev&&v.M.lev?.s!==v.lev)DLM.levha(v.lev);if(v.M?.sur&&(k!==v.surK||!v.scz)){const a=sm(0,1,v.surK);v.M.sur.position.set(.09*Math.min(1,v.surK*5),0,a*1.0);v.scz=1}}
  for(let i=DLM.gid.length-1;i>=0;i--){const n=DLM.gid[i];if(clock>n.sonT&&(Math.hypot(n.x-cam.position.x,n.z-cam.position.z)>22||clock>n.sonT+20)){DLM.gid.splice(i,1);DLM.sil(n)}}
  BLK.tik(dt);MHB.tik(dt);const A=DLM.a;if(!A)return;const w=A.v;for(const n of A.Yc)DLM.otur(w,n,dt);
  // araçtan uzaklaşınca iş düşer
  if(VHC.ak!==w){if(A.bit)return DLM.bitir();A.uz=(A.uz||0)+dt;const D=Math.hypot(w.x-S.x,w.z-S.z);if(D>120&&A.bas||A.uz>(A.bas?90:600)){DLM.bitir(0);toast('İş yarım kaldı','Aracı bıraktığın için sefer kapandı.')}}else{A.uz=0;if(!A.bas){A.bas=1;if(A.is==='dolmus')toast('İlk durak','Sarı oku izle, durakta dur, E ile kapıyı aç.')}}
  if(!A.bas||A.bit)return;
  // güzergâh üzerindeki yer
  {const Y=A.Y;if(Y){let m=1e9,b=A.i;for(let n=Math.max(0,A.i-3);n<Math.min(Y.length,A.i+40);n++){const d=Math.hypot(Y[n][0]-w.x,Y[n][1]-w.z);if(d<m){m=d;b=n}}if(m>=26&&(A.gt=(A.gt||0)-dt)<0){/* sapıp ileriden dönünce güzergâhı yeniden yakala */A.gt=.6;for(let n=A.i;n<Y.length;n++){const d=Math.hypot(Y[n][0]-w.x,Y[n][1]-w.z);if(d<m&&d<20){m=d;b=n}}}if(m<26){A.i=b;A.s=Y.s[b];A.dis=0}else if((A.dis=(A.dis||0)+dt)>5&&m>45){A.dis=-20;if(A.is==='dolmus'){const Yn=DLM.yol([w.x,w.z],[A.D[A.k].x,A.D[A.k].z]);if(Yn){A.sap=Yn;toast('Güzergâhtan çıktın','Ok seni sıradaki durağa götürüyor.')}}else DLM.taksiYol(1)}if(m<20&&A.sap)A.sap=null}}
  // sürüş rahatlığı
  if(A.Yc.length){const g=Math.abs(w.p.ax||0),y=Math.abs(w.p.ay||0);A.sr=g>5.2||y>5.6?(A.sr||0)+dt:0;if(A.sr>.25){A.sr=0;DLM.kir(3,g>5.2?'Yavaş kaptan, ayaktayız!':'Virajı yavaş al be kaptan!')}}
  if(w.hiz()>18.5&&A.Yc.length){A.hv=(A.hv||0)+dt;if(A.hv>3){A.hv=0;DLM.kir(3,'Yavaş git kaptan, yetişecek yerimiz yok!')}}
  // kırmızı ışık: dur çizgisini kırmızıda geçerse
  if((A.ik=(A.ik||0)-dt)<0){A.ik=.12;for(const J of TRF.I){const d=Math.hypot(J.x-w.x,J.z-w.z);if(d>34){if(J.gd)J.gd=0;continue}if(J.gd||w.hiz()<3)continue;for(const k of J.kol){const r=RD[k.ri],T=r.tan[clamp(Math.round(k.s/r.st),0,r.tan.length-1)],e=T[0]*Math.sin(w.h)-T[1]*Math.cos(w.h);if(Math.abs(e)<.75)continue;const f=(J.x-w.x)*Math.sin(w.h)-(J.z-w.z)*Math.cos(w.h);if(f>k.R-.5&&f<k.R+2&&d<k.R+7){J.gd=1;if(TRF.isik(J,k.g)===2&&TRF.isik(J,k.g,clock-1.3)===2){A.kz=0;A.kir=(A.kir||0)+1;A.Yc.length?DLM.kir(7,'Kırmızıda geçtin kaptan!'):(A.puan=Math.max(0,A.puan-4),toast('Kırmızı ışık','Kırmızıda geçtin.'))}break}}}}
  if(w.hasar>A.h0+.4){A.h0=w.hasar;A.kz=0;DLM.kir(9,'Aman dikkat! Çarptık!')}
  if(A.is==='taksi')return DLM.taksiTik(dt);
  // sıradaki durağın yolcuları yaklaşınca belirir
  const d=A.D[A.k];if(d&&!d.ok&&d.B===undefined&&Math.hypot(d.x-w.x,d.z-w.z)<(TEL?75:110))DLM.bekleyen(d,A.k,A);
  for(const n of A.Yc){if(n.istek||n.soy)continue;const h=n.inS??A.D[n.in]?.s;if(h!==undefined&&A.s>h-105){n.soy=1;if(n.inS!==undefined){n.istek=1;A.istS=A.s;DLM.der('Müsait bir yerde inecek var!',3.4)}else if(!A.D[n.in].son)DLM.der(`${A.D[n.in].ad}, inecek var kaptan.`,3)}}
  if(A.Yc.some(n=>n.istek)&&A.s-(A.istS??A.s)>190){A.istS=A.s;DLM.kir(5,'Kaptan, inecek vardı!')}
  // durak kaçtı
  if(d&&!d.son&&!w.surH&&A.s>d.s+45){let y=0;for(const n of d.B||[]){y++;DLM.gid.push(n);n.sonT=clock+30}for(const n of A.Yc)if(n.in===A.k){n.istek=1;A.istS=A.s;y++}if(y){A.kz=0;DLM.kir(6,'Durağı geçtin kaptan!')}A.k++}
  // kapı açıkken: indir, bindir
  if(w.surH){if(w.hiz()>1.4){DLM.kapi(0);A.binL=[];A.bin=0;for(const n of A.Yc)n.cik=0;return}A.ack+=dt;if((A.inT-=dt)<0){const n=A.Yc.find(n=>n.cik);if(n){A.Yc.splice(A.Yc.indexOf(n),1);n.cik=0;n.birakSatir();DLM.indir(w,n,A.K_);A.inT=1.05}else if(A.binL?.length){const b=A.binL.shift(),dolu=A.Yc.concat(A.yolda||[]).map(n=>n.kn),kn=DLM.KOL.findIndex((_,i)=>!dolu.includes(i));if(kn<0){A.bin--;DLM.gid.push(b);b.sonT=clock+30}else{b.kn=kn;(A.yolda??=[]).push(b);b.bS=clock;DLM.bindir(w,b,A.K_,DLM.KOL[kn],()=>DLM.bindi(b));A.inT=1.1}}}
   for(const b of[...(A.yolda||[])])if(clock-b.bS>14&&b.git){b.git.son();}
   if(A.durd&&DLM.hazir()&&A.ack>1.2){const q=A.durd;A.durd=null;A.k++;if(q.son)DLM.son();else setTimeout(()=>{if(DLM.a===A&&A.v.surH)DLM.kapi(0);if(DLM.a===A&&A.D[A.k])toast('Sıradaki: '+A.D[A.k].ad,`${A.Yc.length} yolcu var.`)},900)}else if(!A.durd&&DLM.hazir()&&A.ack>2.4)DLM.kapi(0)}},
 bindi(n){const A=DLM.a;A.yolda=(A.yolda||[]).filter(q=>q!==n);if(!A)return;A.bin=Math.max(0,A.bin-1);A.Yc.push(n);const S_=A.D.length-1,k=Math.min(S_,A.k+(A.durd?1:0)+1+(h2(n.no,A.k)*(S_-A.k)|0));n.in=k;if(k<S_&&h2(n.no,9)<.35)n.inS=(A.D[k].s+A.D[k-1].s)/2;if(n.inS!==undefined&&n.inS<A.s+160)n.inS=undefined;DLM.odeme(n)},
 son(){const A=DLM.a;A.bit=1;while(A.Q.length)A.Q.pop();DLM.kapi(0);const pay=Math.round(A.has*(.35+.2*A.puan/100)/5)*5,bah=A.puan>=95?50:0;DLM.K.sefer++;DLM.K.top+=pay+bah;CZD.ekle(pay+bah);GRV.f.sfr=1;NPC.L.dursun?.ilis(A.puan>70?8:2);NPC.L.dursun?.ani('sefer');GRV.kaydet();bell();toast('Sefer bitti',`${A.say} yolcu, hasılat ${CZD.yaz(A.has)}. Memnuniyet %${A.puan}. Payına ${CZD.yaz(pay)}${bah?' ve '+bah+' TL bahşiş':''} düştü.`)},
 temiz(){const A=DLM.a;if(!A)return;for(const n of[...A.Yc,...(A.yolda||[])]){n.birakSatir();DLM.sil(n)}for(const d of A.D||[])for(const n of d.B||[])DLM.sil(n);if(A.n&&!A.Yc.includes(A.n)&&!DLM.gid.includes(A.n))DLM.sil(A.n);if(A.G){scene.remove(A.G);A.G.traverse(o=>o.geometry?.dispose())}if(A.v)A.v.surH=0;DLM.a=null},
 bitir(){DLM.temiz();GRV.ciz(1)},

 /* ---------------- taksi işi ---------------- */
 TK:{ac:71.5,km:58.5,en:200},
 taksiBasla(){const v=VHC.A.find(v=>v.taksi);if(!v)return false;if(DLM.a)DLM.bitir(0);VHC.ver(v);v.isT=1;DLM.a={is:'taksi',v,d:0,Yc:[],Q:[],puan:100,kz:0,h0:v.hasar,i:0,s:0};DLM.musteri();return true},
 musteri(){const A=DLM.a,v=A.v;let y=null;for(let k=0;k<60&&!y;k++){const a=Math.random()*6.283,r=220+Math.random()*420,Y=DLM.yol([v.x,v.z],[v.x+Math.cos(a)*r,v.z+Math.sin(a)*r]);if(!Y||Y.boy<150||Y.boy>1300)continue;const d=DLM.kaldirim(Y,Y.length-5);if(d)y={Y,d}}if(!y){toast('Müşteri yok','Bu çevrede arayan çıkmadı, biraz ilerle.');DLM.bitir();return}const T=LM.filter(l=>!['sumela','coban','tersane'].includes(l.id)&&(q=>q>700&&q<3200)(Math.hypot(l.p[0]-y.d.x,l.p[1]-y.d.z)));A.l=T[Math.random()*T.length|0]||L.meydan;A.b=A.l.p;A.Y=y.Y;A.i=0;A.d=0;A.n=DLM.yolcu(y.d.x,y.d.z,y.d.h,Math.random()*40|0);A.puan=100;toast('Çağrı geldi',`Müşteri ${Math.round(y.Y.boy/10)*10} m ötede bekliyor.`);GRV.ciz(1)},
 taksiYol(sap){const A=DLM.a,v=A.v;if(A.d===2&&!A.Yc.includes(A.n))A.Yc.push(A.n);const h=A.d<2?[A.n.x,A.n.z]:A.b,Y=DLM.yol([v.x,v.z],h);if(Y){A.Y=Y;A.i=0;if(A.d===2&&!sap){A.b=[Y.at(-3)[0],Y.at(-3)[1]];A.km0=v.km;DLM.der(A.l.n.replace(/ \(.*/,'')+' lütfen.',3.4)}}else if(!sap){toast('Yol bulunamadı','Müşteri vazgeçti.');DLM.bitir()}},
 ucret(){const A=DLM.a,T=DLM.TK;return Math.max(T.en,Math.round(T.ac+T.km*Math.max(0,A.v.km-(A.km0??A.v.km))))},
 taksiTik(){},
 taksiSon(){const A=DLM.a,v=A.v,u=DLM.ucret(),pay=Math.round(u*.4/5)*5,b=A.puan>=90?Math.round(u*.08/5)*5:0;v.kh[1]=1;VSES.kapi(v);A.Yc=[];A.n.birakSatir();DLM.indir(v,A.n,[v.W+.45,.15]);setTimeout(()=>{v.kh[1]=0},1100);DLM.K.taksi++;DLM.K.top+=pay+b;CZD.ekle(pay+b);bell();NPC.L.murat?.ilis(3);toast('Yolculuk tamam',`Taksimetre ${CZD.yaz(u)}. Payına ${CZD.yaz(pay)}${b?' ve '+b+' TL bahşiş':''} düştü.`);A.n=null;A.d=3;setTimeout(()=>{if(DLM.a===A&&VHC.ak===v)DLM.musteri();else if(DLM.a===A)DLM.bitir()},4200)},

 /* ---------------- ok ve yazı ---------------- */
 hedef(){const A=DLM.a;if(!A)return null;const v=A.v;if(VHC.ak!==v)return[v.x,v.p.y+1.6,v.z];if(A.bit||A.d===3||A.d===1)return null;const d=A.is==='dolmus'?A.D[A.k]:A.d===0?A.n:{x:A.b[0],z:A.b[1]};if(!d)return null;if(Math.hypot(d.x-v.x,d.z-v.z)<48)return[d.x,ground(d.x,d.z)+2.1,d.z];const Y=A.sap||A.Y;if(!Y)return[d.x,ground(d.x,d.z)+2,d.z];let i=A.i;if(A.sap){let m=1e9;Y.forEach((q,k)=>{const e=Math.hypot(q[0]-v.x,q[1]-v.z);if(e<m){m=e;i=k}})}const q=Y[Math.min(Y.length-1,DLM.nerede(Y,Y.s[i]+46))];return[q[0],ground(q[0],q[1])+.4,q[1]]},
 yazi(){const A=DLM.a;if(!A)return null;const v=A.v,u=m=>m<950?Math.max(0,Math.round(m/10)*10)+' m':(m/1000).toFixed(1).replace('.',',')+' km';if(VHC.ak!==v)return[A.is==='taksi'?'Taksi işi':'Dolmuş seferi','Direksiyona geç',u(Math.hypot(v.x-S.x,v.z-S.z))];if(A.is==='taksi')return['Taksi işi',A.d===0?'Müşteriye git':A.d===2?A.l.n.replace(/ \(.*/,'')+' · '+CZD.yaz(DLM.ucret()):'',A.Y&&A.d!==3?u(A.Y.boy-Y_(A)):''];if(A.bit)return['Dolmuş seferi','Son durak','%'+A.puan];if(A.Q[0])return[`${A.Q[0].b} TL uzattılar`,`${A.Q[0].ne}: ${A.Q[0].U} TL, üstünü ver`,A.Q.length>1?`+${A.Q.length-1}`:''];const d=A.D[A.k];return[`${A.Yc.length}/8 yolcu · ${CZD.yaz(A.has)} · %${A.puan}`,A.Yc.some(n=>n.istek)?'Sağa yanaş, yolcu inecek':d?.son?'Son durak: '+d.ad:`${d?.ad} (${A.k+1}/${A.D.length})`,d?u(d.s-A.s):'']},
/* haritada hattın çizgisi ve durakları; f: dünya → tuval */
 ciz(g,f,w,r){const A=DLM.a;if(!A||!A.Y||VHC.ak!==A.v&&!A.bas)return;g.strokeStyle='#ffffff';g.lineJoin='round';for(const[c,l]of[['#10233f',w+3],['#ffd34a',w]]){g.strokeStyle=c;g.lineWidth=l;g.beginPath();for(let i=Math.max(0,A.i-6);i<A.Y.length;i+=2){const[x,y]=f(A.Y[i][0],A.Y[i][1]);i>Math.max(1,A.i-5)?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}if(A.D)A.D.forEach((d,k)=>{if(k<A.k)return;const[x,y]=f(d.x,d.z);g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=k===A.k?'#ff5a2a':'#1d4f9c';g.fill();g.lineWidth=2;g.strokeStyle='#fff';g.stroke()})},
 menu(ger){const L_=[];if(DLM.a)L_.push({ad:'Seferi bırak',yap:()=>{DLM.bitir();ger('Sefer bırakıldı.')}});return L_},
 secenek(n,K){const L_=[];if(n.id==='dursun'&&!DLM.a&&GRV.f.dur)L_.push({ad:'Dolmuş hattında çalış',yap:()=>{DLG_.soyle(`Hangi hatta çıkarsın? Tarife belediyenin: tam 40, öğrenci 29 lira; uzak hatlar 45. Yolcuyu sarsma, para üstünü eksik verme.`);DLM.hatSec(n)}});
  if(n.id==='murat'&&!DLM.a)L_.push(K('Taksinde çalışayım',()=>{DLG_.ben();if(n.s.ark<15)return DLG_.soyle('Ekmek teknem bu. Biraz tanışalım, sonra konuşuruz.');DLG_.kapat('Al anahtarı, akşama hesaplaşırız.');DLM.taksiBasla()}));
  if(n.id==='hamdi'){L_.push({ad:'Balık al',yap:()=>BLK.sec()});if(MEK.ENV.balik)L_.push(K(`Tuttuğun balığı sat (${MEK.ENV.balik})`,()=>{const k=MEK.ENV.balik,p=k*45;MEK.ENV.balik=0;CZD.ekle(p);DLG_.ben('al',1.6);n.yap('dinle1',1.5);n.ilis(3);DLG_.soyle(`Taze bunlar, belli. ${k} balık, al sana ${p} lira.`)}))}
  const b=Object.keys(CZD.bal).find(k=>CZD.bal[k]>0);if(b&&['nurten','fatma','ismail','umut','hasan','kemal'].includes(n.id))L_.push(K(`1 kg ${BLK.T[b].ad.toLowerCase()} ver`,()=>{CZD.bal[b]--;CZD.kaydet();DLG_.ben('al',1.6);n.ilis(12);n.ani('balik');DLG_.soyle('Zahmet etmişsin! Akşama tavaya atarız, ellerine sağlık.')}));return L_}};
const Y_=A=>A.Y.s[Math.min(A.i,A.Y.length-1)];

/* ---------------- balıkçı tezgâhı: seç, tartsın, poşete koysun, uzatsın; parayı ver ---------------- */
const BLK={T:{hamsi:{ad:'Hamsi',tl:150,r:'#8fa6b4',b:[.012,.075]},istavrit:{ad:'İstavrit',tl:180,r:'#9fb0a8',b:[.017,.11]},mezgit:{ad:'Mezgit',tl:260,r:'#c5b69c',b:[.022,.15]}},is:null,
 kur(){const p=L.kpz.p;let b=null;for(let k=0;k<900&&!b;k++){const a=k*2.399,d=9+k*.07,x=p[0]+Math.cos(a)*d,z=p[1]+Math.sin(a)*d,y=ground(x,z);for(let q=0;q<8&&!b;q++){const h=q*.785,c=Math.cos(h),s=Math.sin(h);if([[0,0],[1,0],[-1,0],[0,.9],[1,.9],[-1,.9],[0,-1],[0,-1.8]].every(([X,Z])=>{const u=x+X*c-Z*s,w=z+X*s+Z*c;return!hit(u,w,.42,y+.8)&&OYN.gecer(u,w)&&nearRoad(u,w,2).d>.5&&Math.abs(ground(u,w)-y)<.09}))b=[x,z,h]}}b??=[p[0]+12,p[1]+12,0];
  const[x,z,h]=b,c=Math.cos(h),s=Math.sin(h),y=ground(x,z),W=(X,Z)=>[x+X*c-Z*s,z+X*s+Z*c];Object.assign(BLK,{b,W,yy:y,h:h,y:W(0,.95),on:W(0,-.80)});/* satıcı tezgâhın arkasında (+z), müşteriye (−z) bakar */
  const B=new Build(0,0,0),G=new THREE.Group();G.position.set(x,y,z);G.rotation.y=-h;B.box(2.3,.74,.86,'#2f6f9f',0,0,0).box(2.36,.05,.94,'#dfe4e6',0,.74,0);for(const X of[-1.16,1.16])for(const Z of[-.72,1.35])B.cyl(.022,.022,2.35,'#cfd4d6',X,0,Z,7);let j=0;for(const k in BLK.T){const T=BLK.T[k],X=-.78+j*.56;B.box(.52,.10,.66,'#f3f6f7',X,.79,0).box(.48,.02,.62,'#e4eef2',X,.885,0);for(let i=0;i<(TEL?26:46);i++)B.add(new THREE.SphereGeometry(1,6,4).scale(T.b[0],T.b[0]*.8,T.b[1]).rotateY((h2(i,j)-.5)*.7),i%5?T.r:'#5f7480',X+(h2(i,3+j)-.5)*.42,.905+h2(i,9)*.045,(h2(i,7+j)-.5)*.46);B.box(.16,.11,.008,'#fff',X,.90,-.36);j++}
  B.box(.30,.10,.30,'#c9ced1',.90,.79,.06).box(.34,.02,.32,'#eef1f2',.90,.93,.06).cyl(.02,.02,.05,'#888',.90,.885,.06,8).box(.05,.40,.05,'#c9ced1',.90,.79,.27);const o=B.done(G);o.material=SM_({vertexColors:true,roughness:.42});
  const te=new THREE.Mesh(new THREE.PlaneGeometry(2.6,2.35,1,1).rotateX(-Math.PI/2),SM_({map:cvs(256,64,g=>{for(let i=0;i<8;i++){g.fillStyle=i%2?'#f2efe6':'#1f5f8f';g.fillRect(i*32,0,32,64)}}),side:THREE.DoubleSide,roughness:.85}));te.position.set(0,2.36,.3);te.rotation.x=.12;te.castShadow=true;G.add(te);kmYaziYerel(G,'TAZE BALIK',1.5,.30,0,2.14,-.86,Math.PI,'#ffffff','#1f5f8f');
  let q=0;for(const k in BLK.T){const e=new THREE.Mesh(new THREE.PlaneGeometry(.16,.10),SM_({map:cvs(128,80,g=>{g.fillStyle='#fffdf3';g.fillRect(0,0,128,80);g.fillStyle='#16324a';g.textAlign='center';g.font='800 24px Arial';g.fillText(BLK.T[k].ad,64,32);g.font='800 30px Arial';g.fillText(BLK.T[k].tl+' TL',64,66)}),roughness:.8}));e.position.set(-.78+q++*.56,.955,-.366);e.rotation.y=Math.PI;G.add(e)}
  // terazi ibresi
  const ka=new THREE.Mesh(new THREE.CircleGeometry(.12,24),SM_({color:'#fafafa',roughness:.4}));ka.position.set(.90,1.22,.238);ka.rotation.y=Math.PI;G.add(ka);BLK.ib=new THREE.Mesh(new THREE.BoxGeometry(.008,.10,.004).translate(0,.045,0),SM_({color:'#c0261c'}));BLK.ib.position.set(.90,1.22,.232);G.add(BLK.ib);
  scene.add(G);block(x,z,1.2,.50,c,s,y+1.0);BLK.G=G;
  // poşet ve banknot
  {const g=new THREE.LatheGeometry([[0,0],[.085,.005],[.11,.05],[.105,.13],[.06,.20],[.028,.235],[.05,.28]].map(a=>new THREE.Vector2(...a)),14);BLK.po=new THREE.Mesh(g,SM_({color:'#4f86b8',roughness:.35,transparent:true,opacity:.86,side:THREE.DoubleSide}));BLK.po.visible=false;BLK.po.castShadow=true;scene.add(BLK.po);BLK.pa=new THREE.Mesh(new THREE.BoxGeometry(.145,.003,.068),SM_({color:'#5a8f8a',roughness:.8}));BLK.pa.visible=false;scene.add(BLK.pa)}},
 yerel(X,Y,Z){const w=BLK.W(X,Z);return[w[0],BLK.yy+Y,w[1]]},
 sec(){const n=DLG_.n;DLG_.soyle('Buyur, hepsi bu sabahın. Hangisinden vereyim?');DLG_.sun([...Object.entries(BLK.T).map(([k,t])=>({ad:`${t.ad} · kilosu ${t.tl} TL`,yap:()=>{DLG_.soyle('Kaç kilo olsun?');DLG_.sun([1,2,3].map(kg=>({ad:`${kg} kilo · ${kg*t.tl} TL`,yap:()=>{if(CZD.tl<kg*t.tl){DLG_.soyle(`Eksik çıktı, sende ${CZD.yaz(CZD.tl)} var. Daha az vereyim mi?`);return}DLG_.kapat();BLK.al(n,k,kg)}})).concat({ad:'Vazgeçtim',yap:()=>DLG_.ana()}))}})),{ad:'Vazgeçtim',yap:()=>DLG_.ana()}])},
 al(n,k,kg){if(BLK.is)return;const o=OYN,[x,z]=BLK.on;if(!CZD.harca(kg*BLK.T[k].tl))return;const bas=()=>{BLK.is={n,k,kg,t:0,j:Object.keys(BLK.T).indexOf(k)};n.gecis();n.isl=BLK.eller;n.der('Hemen tartıyorum.',2)};if(Math.hypot(S.x-x,S.z-z)<.12||!o.yakla({x,z,y:S.y,h:BLK.h+Math.PI,yol:[],bit:()=>{o.gecisle();o.gec('BEKLE');bas()}}))bas()},
 /* satıcının elleri: 0-2,2 seç · 2,2-4,4 tart · 4,4-6,4 uzat · 6,6-8,4 parayı al */
 yol(t){const j=BLK.is.j,Y=BLK.yerel,A=Y(-.78+j*.56,1.02,.12),B=Y(.90,.96,.06),C=Y(0,1.12,-.24),e=(a,b,k)=>[0,1,2].map(i=>lerp(a[i],b[i],k)+(i===1?Math.sin(k*Math.PI)*.12:0));return t<2.2?A:t<3?e(A,B,sm(2.2,3,t)):t<4.4?B:t<5.4?e(B,C,sm(4.4,5.4,t)):C},
 eller(o,dt){const I=BLK.is,n=this;if(!I||I.n!==n){n.isl=null;return}n.ck='dur';n.t=0;n.ct=9;const t=I.t,xj=(-.78+I.j*.56)*.85,X=t<2.3?xj*sm(0,.9,t):t<4.4?lerp(xj,.72,sm(2.2,3.1,t)):lerp(.72,0,sm(4.4,5.3,t)),q0=BLK.yerel(X,0,.95-.22*sm(0,.8,t)*(1-sm(8.4,9,t)));{const u=Math.hypot(q0[0]-n.x,q0[2]-n.z)/Math.max(dt,.008);n.v=u>.12?Math.min(u,.8):0;n.x=q0[0];n.z=q0[2]}const p=BLK.yol(t),w=sm(0,.5,t)*(1-sm(6.1,6.5,t)),H=n.yerel(t<2.2?[p[0]+Math.sin(t*6)*.05,p[1]+Math.abs(Math.sin(t*5))*.05,p[2]+Math.cos(t*4)*.06]:[p[0],p[1]+.27,p[2]]);ANI.don(o,['Spine','Spine1','Spine2'],rx(-.13*w));ANI.el(o,'R_',H,w,null,ANI.YON.asagi);if(t<2.2)ANI.el(o,'L_',n.yerel([p[0]+.02,p[1]+.16,p[2]+.10]),w,null,ANI.YON.tut);const w2=sm(6.6,7.1,t)*(1-sm(8.6,8.9,t));if(w2>0)ANI.el(o,'L_',n.yerel(BLK.yerel(.12,1.12,-.20)),w2,null,ANI.YON.bardak)},
 tik(dt){const I=BLK.is;if(!I)return;const o=I.t,t=I.t+=dt,g=a=>o<a&&t>=a,p=BLK.yol(t),P=BLK.po;if(!I.n.gor||I.n.sl||I.n.kork||Math.hypot(S.x-BLK.b[0],S.z-BLK.b[1])>9){return BLK.bit()}
  P.visible=t>.5&&t<7.2;P.position.set(...p);P.scale.setScalar(clamp(.35+t*.3,0,1)*(.86+I.kg*.09));BLK.ib.rotation.z=-(sm(3,3.5,t)*(1-sm(4.4,4.7,t)))*(I.kg*1.25+Math.sin(t*16)*.12*Math.exp(-(t-3)*2.2));if(g(3))ayakSes('ahsap',.25,2);
  if(g(3.6))I.n.der(`${I.kg} kilo, ${CZD.yaz(I.kg*BLK.T[I.k].tl)}.`,2.6);
  const h=BLK.h+Math.PI;if(g(4.9))OYN.eylem('al',{tam:1,T:2.2,u1:.5,an:.55,h,el:()=>{const q=BLK.yol(BLK.is?.t??6);return[q[0],q[1]+.27,q[2]]}});if(t>6.1&&t<7.2&&OYN.poz){const k=sm(6.1,7,t),q=OYN.dunya(_v(.27,.72,-.08));P.position.set(...[0,1,2].map(i=>lerp(p[i],q[i]-(i===1?.05:0),k)))}
  if(g(7.15))OYN.eylem('al',{tam:1,T:1.7,u1:.5,an:.55,h,el:()=>BLK.yerel(.12,1.10,-.26)});BLK.pa.visible=t>7.6&&t<8.6;if(BLK.pa.visible){const k=sm(8.0,8.5,t);BLK.pa.position.set(...[0,1,2].map(i=>lerp(BLK.yerel(.12,1.12,-.25)[i],BLK.yerel(.12,1.0,.45)[i],k)));BLK.pa.rotation.y=-BLK.h+.4}
  if(t>9){const n=I.n;n.der('Bereket versin, afiyet olsun!',2.6);n.ilis(4);n.ani('balikal');CZD.bal[I.k]=(CZD.bal[I.k]||0)+I.kg;CZD.kaydet();GRV.f.blk=GRV.f.blk||GRV.a==='sefer'?1:0;toast('Balık alındı',`${I.kg} kg ${BLK.T[I.k].ad.toLowerCase()}. Kalan para ${CZD.yaz(CZD.tl)}.`);I.ver=1;BLK.bit()}},
 bit(){const I=BLK.is;if(I&&!I.ver)CZD.ekle(I.kg*BLK.T[I.k].tl);if(I){I.n.isl=null;I.n.gecis();I.n.ct=0}BLK.is=null;BLK.po.visible=BLK.pa.visible=false;BLK.ib.rotation.z=0}};
