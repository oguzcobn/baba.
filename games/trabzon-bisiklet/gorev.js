'use strict';
/* ==== Görev sistemi: veriyle tanımlı adımlar, hedef takibi, bırakıp sonra sürdürme, kayıt ====
   Adım: {m: metin, p: hedef yeri, bit(): tamam mı}. Oyuncu görevdeyken serbesttir; takip kapatılınca ilerleme saklanır. */
const GRV={a:null,B:{},isaret:null,f:{},t:0,
 D:{av:{ad:'Faroz’da İlk Av',ver:'Mustafa Kaptan',ozet:'Rıhtımda iki balık yakala ve kaptana sat.',adim:[
  {m:'Faroz’da Mustafa Kaptan ile konuş',p:()=>GRV.kisi('mustafa'),bit:()=>false},
  {m:'Emre’den oltanın yerini öğren',p:()=>GRV.kisi('emre'),bit:()=>false},
  {get m(){return 'Oltayla balık tut • '+Math.min(2,VIRA.adet())+'/2'},p:()=>[FRZ.o1.x,FRY+.7,FRZ.o1.z],bit:()=>VIRA.adet()>=2},
  {m:'Kovayı Mustafa Kaptan’a sat',p:()=>GRV.kisi('mustafa'),bit:()=>false}],son:'Rastgele!'},
 mahalle:{ad:'Mahalleye Dönüş',ver:'Baban',ozet:'Çoban Ev’den çık, Arkadaş Çay Evi’nde İsmail’i bul.',
  adim:[
   {m:'Çoban Ev’in bahçesinden çık',p:()=>[OYN.bis?.x??CBE.o[0],CBE.y,OYN.bis?.z??CBE.o[1]],bit:()=>Math.hypot(S.x-CBE.o[0],S.z-CBE.o[1])>17||!OYN.yaya()},
   {m:'Bisikletine bin',p:()=>OYN.bis?[OYN.bis.x,OYN.bis.y,OYN.bis.z]:null,bit:()=>OYN.d==='BISIKLET'},
   {m:'Arkadaş Çay Evi’ne git',ek:'Uzun yol. İstersen haritadan geç; bisikletteysen bisiklet de seninle gelir.',p:()=>GRV.cay(1.6),bit:()=>GRV.uz(GRV.cay(1.6))<30},
   {m:'Bisikletini çay evinin önüne park et',p:()=>GRV.cay(1.6),bit:()=>OYN.yerde()&&OYN.bis&&GRV.uz(GRV.cay(1.6))<34&&OYN.uzak()<45},
   {m:'Mavi kapıdan içeri gir',p:()=>GRV.cay(-.6,-4.35),bit:()=>GRV.ice()},
   {m:'İsmail ile konuş',p:()=>GRV.kisi('ismail'),bit:()=>!!GRV.f.ism},
   {m:'Çaycı Hasan’a çay söyle',p:()=>GRV.kisi('hasan'),bit:()=>!!GRV.f.cay},
   {m:'İsmail’in masasına otur',p:()=>{const T=CAY.T,q=T.w(...CAY.mas[1]);return[q[0],T.y+.8,q[1]]},bit:()=>OYN.oturuyor()&&OYN.otr.m===1},
   {m:'Çayından bir yudum al',p:null,bit:()=>!!GRV.f.yud},
   {m:'İsmail’i dinle',p:()=>GRV.kisi('ismail'),bit:()=>!!GRV.f.anl},
   {m:'Masadaki notu al',p:()=>GRV.not?.p,bit:()=>!!GRV.f.not}],
  son:'Not cebinde: “Faroz, gün doğmadan. Mustafa Kaptan’ı sor.”',ac:'faroz'},
  faroz:{ad:'Faroz’da Sabah',ver:'İsmail’in notu',ozet:'Notu oku, gün doğarken Faroz’da Mustafa Kaptan’ı bul.',
  adim:[
   {m:'İsmail’in verdiği notu oku',p:null,bit:()=>!!GRV.f.oku},
   {m:'Çay evinden ayrıl',p:()=>GRV.uz(GRV.cay(1.6))<30?GRV.cay(5):null,bit:()=>GRV.uz(GRV.cay(-5))>26},
   {m:'Faroz Limanı’na git',ek:'Bisikletle ya da arabayla git; istersen haritadan geç.',p:()=>[-2226,FRY,-500],bit:()=>GRV.uz([-2226,0,-500])<34},
   {m:'Mustafa Kaptan ile tanış',p:()=>GRV.kisi('mustafa'),bit:()=>!!GRV.f.mus},
   {m:'Emre ile konuş',p:()=>GRV.kisi('emre'),bit:()=>!!GRV.f.emr},
   {m:'Üç kasayı teknenin yanına taşı',ek:'Kasanın yanında E ile al, işaretli yere götürüp bırak.',p:()=>{GRV.kasaKur();const k=TASI.L.find(k=>!k.bitti);return TASI.n?GRV.kasaYer():k?[k.x,k.y+.3,k.z]:null},bit:()=>(GRV.f.kas||0)>=3},
   {m:'Kaptanın kamyonetine bin',p:()=>{const v=GRV.kam();return v?[v.x,v.p.y+.6,v.z]:null},bit:()=>VHC.ak&&VHC.ak===GRV.kam()&&OYN.d==='ARACTA'},
   {m:'Moloz’daki pazardan malzemeyi al',ek:'Kamyoneti pazarın yanına çek, inip tezgâhtan ağ ipini al.',p:()=>GRV.tez(),bit:()=>!!GRV.f.mal},
   {m:'Kamyonetle limana geri dön',p:()=>{const v=GRV.kam();return v&&VHC.ak!==v&&GRV.uz([v.x,0,v.z])>6?[v.x,v.p.y+.6,v.z]:[-2226,FRY,-500]},bit:()=>{const v=GRV.kam(),b=v&&Math.hypot(v.x+2226,v.z+500)<98&&v.hiz()<1&&GRV.uz([-2226,0,-500])<98;if(b&&!GRV.tek().acik()){VHC.ver(GRV.tek());NPC.L.mustafa?.der('Malzeme tamam. Mavi Umut’u al, ağı şamandıraya bırak!')}return b}},
   {m:'Mavi Umut’a in',ek:'Rıhtımdaki kırmızı demir merdivenden.',p:()=>{const v=GRV.tek();const m=v&&VHC.merdiven(v);return m?[m.x,FRY+.6,m.z]:null},bit:()=>VHC.ak?.tekne&&OYN.d==='ARACTA'},
   {m:'Turuncu şamandıraya git, ağı bırak',p:()=>[FRZ.sp[0],SY0+2,FRZ.sp[1]],bit:()=>!!GRV.f.ag},
   {m:'Rıhtıma dön, tekneyi bağla',p:()=>{const v=GRV.tek(),m=v&&VHC.merdiven(v);return m?[m.x,FRY+.6,m.z]:null},bit:()=>!VHC.ak&&OYN.yerde()&&!!GRV.f.ag&&GRV.uz([-2210,0,-500])<70},
   {m:'Mustafa Kaptan ile konuş',p:()=>GRV.kisi('mustafa'),bit:()=>!!GRV.f.son}],
  son:'Kaptan seni tayfadan saydı. Kamyonet ve Mavi Umut artık sana da açık.',ac:'sefer'},
  kuymak:{ad:'Annenin Kuymağı',ver:'Annen',ozet:'Çoban Ev’de annenin pazar listesini al.',
  adim:[
   {m:'Çoban Ev’de annenle konuş',ek:'Annen balkonda; aşağıdan seslenebilirsin.',p:()=>GRV.kisi('yenge')||[CBE.o[0],CBE.y+1,CBE.o[1]],bit:()=>!!GRV.f.kyk},
   {get m(){const e=PZR.eksik();return'Kadınlar Pazarı’ndan al: '+e.map(k=>PZR.T[k].ad.toLowerCase()).join(', ')},ek:'Pazar Moloz’da. Bisikletle ya da arabayla git; istersen haritadan geç.',p:()=>PZR.hedef(),bit:()=>!PZR.eksik().length},
   {m:'Poşeti annene götür',p:()=>GRV.kisi('yenge')||[CBE.o[0],CBE.y+1,CBE.o[1]],bit:()=>!!GRV.f.kys}],
  son:'Kuymak ocakta. Baban kaşığı kapmış bile.'},
  odun:{ad:'Babanın Odunları',ver:'Baban',ozet:'Çoban Ev’de babanın odununu duvarın dibine taşı.',
  adim:[
   {m:'Çoban Ev’de babanla konuş',p:()=>GRV.kisi('amca')||[CBE.o[0],CBE.y+1,CBE.o[1]],bit:()=>!!GRV.f.odk},
   {get m(){return`Odunları duvarın dibine istifle (${ODN.say()}/${ODN.N})`},ek:'Ağacın altındaki bağı E ile al, evin duvarındaki sundurmaya götür.',p:()=>ODN.hedef(),bit:()=>ODN.say()>=ODN.N},
   {m:'Babanın yanına git',p:()=>GRV.kisi('amca'),bit:()=>!!GRV.f.ods}],
  son:'Soba yandı, baca tütüyor. Babanın yüzü gülüyor.'},
  sefer:{ad:'İlk Sefer',ver:'Dursun Usta',ozet:'Meydan’daki dolmuş durağında Dursun Usta’yı bul.',
  adim:[
   {m:'Meydan’da Dursun Usta’yı bul',ek:'Beyaz dolmuşun yanında bekliyor.',p:()=>GRV.kisi('dursun'),bit:()=>!!GRV.f.dur},
   {m:'Dolmuşla bir sefer yap',ek:'Dursun Usta’dan hat seç. Durakta dur, kapıyı aç, para üstünü doğru ver.',p:()=>GRV.kisi('dursun'),bit:()=>!!GRV.f.sfr},
   {m:'Moloz’da Hamdi Usta’dan balık al',ek:'Kadınlar Pazarı’nın yakınındaki mavi tezgâh; akşam 21.30’a kadar açık.',p:()=>GRV.kisi('hamdi')||BLK.yerel(0,1.2,0),bit:()=>!!GRV.f.blk&&Object.values(CZD.bal).some(k=>k>0)},
   {m:'Balığı Dursun Usta’ya götür',p:()=>GRV.kisi('dursun'),bit:()=>!!GRV.f.dso}],
  son:'Dursun Usta’nın dolmuşu artık sana açık. Konuşup istediğin hatta çıkabilirsin.'}},
 kam(){return VHC.A.find(v=>v.sahip==='mustafa'&&!v.tekne)},tek(){return VHC.A.find(v=>v.tekne)},
 /* pazar tezgâhı: Kadınlar Pazarı'nın yanında ulaşılabilir bir nokta */
 tez(){if(!GRV._tz){const p=L.kpz.p;let b=null;for(let k=0;k<500&&!b;k++){const a=k*2.4,d=6+k*.09,x=p[0]+Math.cos(a)*d,z=p[1]+Math.sin(a)*d,y=ground(x,z);if(!hit(x,z,.7,y+.6)&&OYN.gecer(x,z)&&nearRoad(x,z,2).d>.6&&nearRoad(x,z,2).d<9)b=[x,y,z]}GRV._tz=b||[p[0],ground(...p),p[1]];const B=new Build(0,0,0),[x,y,z]=GRV._tz;B.box(.62,.34,.44,'#a5793f',x,y,z).add(new THREE.TorusGeometry(.16,.055,8,20).rotateX(1.57),'#e8e2cc',x-.12,y+.39,z).add(new THREE.TorusGeometry(.14,.05,8,20).rotateX(1.57),'#2f7a6a',x+.14,y+.39,z);const o=B.done(scene);o.material=SM_({vertexColors:true,roughness:.8});GRV._to=o;ETK.ekle({id:'malzeme',tur:'gorev',ad:'Ağ ipi ve mantarlar',p:[x,y+.35,z],yo:.35,m:1.9,pay:.5,on:.3,kosul:()=>GRV.a==='faroz'&&GRV.kay('faroz').i===7,ey:[{ad:'Malzemeyi teslim al',yap:()=>OYN.eylem('al',{tam:1,T:1.9,u1:.5,h:Math.atan2(x-S.x,-(z-S.z)),el:()=>[x,y+.42,z],an:.5,yap:()=>{GRV.f.mal=1;o.visible=false;GRV.kaydet();toast('Teslim aldın','İki kangal ağ ipi, bir torba mantar. Kamyonete dön.')}})}]})}GRV._to.visible=GRV.a==='faroz'&&!GRV.f.mal;return[GRV._tz[0],GRV._tz[1]+.5,GRV._tz[2]]},
 kasaYer(){const v=GRV.tek(),m=v&&VHC.merdiven(v);return m?[m.x-1.2,FRY+.2,m.z+2.6]:[-2204,FRY+.2,-500]},
 kasaKur(){if(TASI.L.some(k=>k.tur))TASI.temiz();if(TASI.L.length||(GRV.f.kas||0)>=3)return;const n=3-(GRV.f.kas||0);for(let i=0;i<n;i++)TASI.ekle({id:i,x:-2222.4+i*.9,z:-487.5-i*.35,y:FRY,r:.3*i})},
 kasa(k){const p=GRV.kasaYer();if(GRV.a!=='faroz'||GRV.kay('faroz').i!==5||Math.hypot(k.x-p[0],k.z-p[2])>2.6){if(GRV.a==='faroz'&&GRV.kay('faroz').i===5)toast('Biraz daha','İşaretli yere, merdivenin yanına bırak.');return}k.bitti=1;ETK.sil('kasa'+k.id);GRV.f.kas=(GRV.f.kas||0)+1;GRV.kaydet();bell();if(GRV.f.kas===3){NPC.L.emre?.der('Eline sağlık, hepsi tamam!');NPC.L.emre?.ilis(6);VHC.ver(GRV.kam())}},
 /* araçtayken göreve özel eylem */
 arac(v){if(GRV.a==='faroz'&&GRV.kay('faroz').i===10&&v.tekne&&Math.hypot(v.x-FRZ.sp[0],v.z-FRZ.sp[1])<22)return{ad:'Ağı bırak',yap:()=>{if(v.hiz()>1.6)return toast('Yavaşla','Ağ, tekne dururken bırakılır.');GRV.f.ag=1;v.p.gaz=0;GRV.kaydet();toast('Ağ suda','Mantarlar sıra sıra dizildi. Şimdi rıhtıma dön.');GRV.agCiz(v)}};return null},
 agCiz(v){const b=new Build(0,0,0);for(let i=0;i<26;i++)b.add(new THREE.SphereGeometry(.10,8,6).scale(1.4,.8,.8),i%6?'#e8a51e':'#e9e4d4',-i*.9,.02,Math.sin(i*.35)*2.2);const o=b.done(scene);o.material=SM_({vertexColors:true,roughness:.6});o.position.set(FRZ.sp[0]-1,SY0+.05,FRZ.sp[1]);GRV.agO=o},
 elde(){if(GRV.a==='faroz'&&GRV.kay('faroz').i===0&&OYN.yerde())return{ad:'Notu oku',yap:()=>GRV.notOku()};return null},
 notOku(){OYN.eylem('telbak',{T:3.2,w:.95});toast('İsmail’in notu','“Faroz, gün doğmadan. Mustafa Kaptan’ı sor. Ağ onarıyorsa selamımı söyle, eli boş durma.”');GRV.f.oku=1;GRV.kaydet()},
 cay(z=0,x=-3){const T=CAY.T,q=T.w(x,z);return[q[0],T.y+.6,q[1]]},uz(p){return p?Math.hypot(p[0]-S.x,p[2]-S.z):1e9},ice(){return MKZ.some(m=>m.ic&&m.d(S.x,S.z)>.15)},kisi(id){const n=NPC.L[id];return n?[n.x,n.y+1.2,n.z]:null},
 kay(id){return GRV.B[id]??={d:'yok',i:0}},acik(id){return GRV.B[id]?.d==='suruyor'||GRV.B[id]?.d==='bekliyor'},
 kaydet(){try{localStorage.setItem('trabzon-gorev',JSON.stringify({a:GRV.a,B:GRV.B,f:GRV.f}))}catch(e){}},
 kur(){try{const k=JSON.parse(localStorage.getItem('trabzon-gorev')||'null');if(k){GRV.a=k.a;GRV.B=k.B||{};GRV.f=k.f||{};
   if(k.kasa&&GRV.B.faroz&&!GRV.B.av){GRV.B.av=GRV.B.faroz;delete GRV.B.faroz;if(GRV.a==='faroz')GRV.a='av'}
   if(GRV.a&&!Object.hasOwn(GRV.D,GRV.a))GRV.a=null;
   for(const id in GRV.B){const t=GRV.B[id];if(!Object.hasOwn(GRV.D,id)||!t){delete GRV.B[id];continue}
    if(!Number.isInteger(t.i)||t.i<0||t.i>=GRV.D[id].adim.length)t.i=0}
   
   // çay evinin ortasında kaldıysa oturma ve sipariş baştan alınır
   const m=GRV.B.mahalle;if(m&&m.d!=='bitti'&&m.i>=6&&m.i<9){GRV.f.cay=GRV.f.yud=0;m.i=6}}}catch(e){}if(GRV.f.anl&&!GRV.f.not&&GRV.B.mahalle?.d!=='bitti')GRV.notKoy();$('grv').onclick=()=>{if(DLM.a)return;if(!GRV.a&&!GRV.isaret){GRV.siradakiBasla();return}if(GRV.a){GRV.birak()}else GRV.isaret=null;GRV.ciz(1)};
  const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:'#ffd34a',transparent:true,opacity:.92,depthTest:false,fog:false,toneMapped:false}),o=new THREE.Mesh(new THREE.OctahedronGeometry(.16,0).scale(1,1.5,1),m);o.renderOrder=9;g.add(o);g.visible=false;scene.add(g);GRV.ok=g},
 basla(id){const d=GRV.D[id];if(!d||d.kapali)return false;const k=GRV.kay(id);if(k.d==='bitti'){k.i=0;if(id==='kaset'){delete k.message;delete k.route;delete k.dest;delete k.heard;delete k.meters;KASET84.reset()}for(const q of id==='av'||id==='kaset'?[]:id==='kuymak'?['kyk','kys']:id==='odun'?['odk','odn','ods']:id==='sefer'?['dur','sfr','blk','dso']:id==='kardes'?['kd1','kd2','kda','kdp','kds','kd7']:id==='faroz'?['oku','mus','emr','kas','mal','ag','son']:['ism','cay','yud','anl','not'])delete GRV.f[q]}if(id==='faroz'||id==='odun')TASI.temiz();if(id==='odun')ODN.goster();k.d='suruyor';GRV.a=id;MZK.ver(16);GRV.kaydet();toast(d.ad,d.adim[k.i].m+'.');GRV.ciz(1);NPC.st=0;return true},
 birak(){if(GRV.a==='kaset')KASET84.reset();const k=GRV.a&&GRV.kay(GRV.a);if(k&&k.d==='suruyor')k.d='bekliyor';const ad=GRV.D[GRV.a]?.ad;GRV.a=null;GRV.kaydet();if(ad)toast('Görev bekletildi',ad+' kaldığı yerden sürer; telefondan (T) devam edebilirsin.')},
 surdur(id){if(GRV.a&&GRV.a!==id)GRV.birak();if(TASI.L.some(k=>(k.tur==='odun')!==(id==='odun')))TASI.temiz();GRV.kay(id).d='suruyor';GRV.a=id;GRV.kaydet();GRV.ciz(1)},
 /* olay bildirimi */
 olay(ad){if(ad==='siparis')GRV.f.cay=1;if(ad==='yudum')GRV.f.yud=1;if(GRV.a||Object.values(GRV.B).some(b=>b.d==='bekliyor'))GRV.kaydet()},
 ad(){const k=GRV.a&&GRV.kay(GRV.a);return k&&GRV.D[GRV.a].adim[k.i]},
 tik(dt){if(GRV.a==='kaset')KASET84.tick(dt);else if(KASET84.valid||KASET84.hold)KASET84.reset();DLG_.tik(dt);GRV.servis(dt);if(FRZ.sam){const p=FRZ.sp,m=1-.9*sakin(p[0],p[1]),y=dalgaY(p[0],p[1],clock,m);FRZ.sam.visible=Math.hypot(p[0]-cam.position.x,p[1]-cam.position.z)<1500;FRZ.sam.position.set(p[0],SY0+y,p[1]);FRZ.sam.rotation.set(Math.sin(clock*1.1)*.10,0,Math.cos(clock*.9)*.10);if(GRV.agO)GRV.agO.position.y=SY0+.04+y*.8}const A=GRV.ad();if(A&&S.mode==='ride'&&(GRV.t-=dt)<0){GRV.t=.25;const k=GRV.kay(GRV.a);let q=A;while(q&&q.bit()){k.i++;q=GRV.D[GRV.a].adim[k.i];if(!q){GRV.tamam(GRV.a);break}GRV.kaydet();GRV.yeni=2.2;bell()}GRV.ciz()}else if((!A||DLM.a)&&(GRV.t-=dt)<0){GRV.t=.25;GRV.ciz()}
  const p=GRV.hedef(),g=GRV.ok;if(g){const d=p?Math.hypot(p[0]-cam.position.x,p[2]-cam.position.z):1e9;g.visible=!!p&&d<900&&S.mode==='ride'&&!DLG_.acik;if(g.visible){g.position.set(p[0],p[1]+(d<12?.55:1.6+d*.02)+Math.sin(clock*2.4)*.06,p[2]);g.rotation.y=clock*1.5;g.scale.setScalar(clamp(d*.055,.55,26))}}},
 /* görev yokken: yarım kalan, sırası gelen ya da en yakındaki iş; panele dokununca (klavyede K) başlar */
 sirada(){if(S.mode!=='ride'||TASI.n||SEMT.kavga)return null;const B=GRV.B,W=Object.keys(GRV.D),fr=Math.hypot(S.x+2225,S.z+450)<260;if(fr&&B.av?.d!=='bitti'&&!GRV.acik('faroz'))return'av';
  return W.find(i=>B[i]?.d==='bekliyor')||W.find(i=>B[i]?.d==='siradaki')||(fr?'av':null)||['mahalle','kaset','kardes','av','kuymak','odun','sefer'].find(i=>!B[i]||B[i].d==='yok')||null},
 siradakiBasla(id=GRV.sirada()){if(!id||GRV.a||DLM.a)return false;const d=GRV.kay(id).d;if(d==='bekliyor')GRV.surdur(id);else if(id==='mahalle')GRV.sahne();else{GRV.basla(id);if(id==='faroz'&&(SAAT.t<5||SAAT.t>9))SAAT.kur(5.4)}
  if(id==='av')for(const n of[NPC.L.mustafa,NPC.L.emre])n?.plan(true);NPC.st=0;ETK.a='?';return true},
 hedef(){if(DLM.a)return DLM.hedef();const A=GRV.ad();if(A)return A.p?A.p():null;const l=GRV.isaret;if(l){if(Math.hypot(l.p[0]-S.x,l.p[1]-S.z)<45)GRV.isaret=null;return[l.p[0],ground(...l.p)+2,l.p[1]]}return null},
 ciz(){const e=$('grv'),J=DLM.yazi(),A=GRV.ad(),l=GRV.isaret,p=GRV.hedef();if(J){e.classList.remove('off');e.querySelector('b').textContent=J[0];e.querySelector('em').textContent=J[1];e.querySelector('span').textContent=J[2];const y=e.querySelector('svg');y.style.display=p?'':'none';if(p)y.style.transform=`rotate(${Math.atan2(p[0]-S.x,-(p[2]-S.z))-(OYN.yaya()?OYN.ky:S.h+S.ly)}rad)`;return}const on=!A&&!l&&GRV.sirada();e.classList.toggle('oneri',!!on);if(on){e.classList.remove('off');e.querySelector('b').textContent=GRV.kay(on).d==='bekliyor'?'Yarım kalan iş':'Sıradaki iş';e.querySelector('em').textContent=GRV.D[on].ad;e.querySelector('span').textContent=ETK.dok?'Başlat':'K: başlat';e.querySelector('svg').style.display='none';return}e.classList.toggle('off',!A&&!l);if(!A&&!l)return;const D=GRV.uz(p),u=p?D<950?Math.round(D)+' m':(D/1000).toFixed(1).replace('.',',')+' km':'';e.querySelector('b').textContent=A?GRV.D[GRV.a].ad:'Yol işareti';e.querySelector('em').textContent=A?A.m:l.n;const s=e.querySelector('span'),y=e.querySelector('svg');s.textContent=u;y.style.display=p?'':'none';if(p){const h=Math.atan2(p[0]-S.x,-(p[2]-S.z))-(OYN.yaya()&&!OYN.otr?OYN.ky:S.h+S.ly);y.style.transform=`rotate(${h}rad)`}},
 tamam(id){const d=GRV.D[id],k=GRV.kay(id);k.d='bitti';if(id==='kaset'){
 const end=k.route+'-'+k.dest;
 k.archive=[...new Set([...(k.archive||[]),end])];
 k.message=true;KASET84.reset()
}GRV.a=null;MZK.ver(20);toast(d.ad+' tamamlandı',d.son);if(d.ac)GRV.kay(d.ac).d='siradaki';if(HRK.ok)setTimeout(()=>{if(OYN.d==='BEKLE'&&!DLG_.acik)HRK.oyna('sevin2')},900);GRV.kaydet();GRV.ciz(1)},
 ozet(){const A=GRV.ad();if(A)return`Görev: ${GRV.D[GRV.a].ad}\n${A.m}${A.ek?'\n'+A.ek:''}`;const b=Object.keys(GRV.B).find(i=>GRV.B[i].d==='bekliyor');if(b)return`Bekleyen görev: ${GRV.D[b].ad}`;const s=Object.keys(GRV.B).find(i=>GRV.B[i].d==='siradaki');return s?`Sıradaki: ${GRV.D[s].ad}. ${GRV.D[s].ozet}`:'Şu an görevin yok.'},
 menu(ger){const L_=[],k=GRV.kay('mahalle');KASET84.menu(L_);
  if(!GRV.a&&!DLM.a)L_.push({ad:'Faroz’da İlk Av • '+(GRV.B.av?.d==='bekliyor'?'Sürdür':'Başla'),yap:()=>{
   if(GRV.B.av?.d==='bekliyor')GRV.surdur('av');else GRV.basla('av');
   for(const n of [NPC.L.mustafa,NPC.L.emre])n.plan(true);
   NPC.st=0;DLG_.kapat()
  }});
  if(GRV.a)L_.push({ad:'Görevi beklet',yap:()=>{GRV.birak();ger()}});else if(k.d==='bekliyor')L_.push({ad:'“Mahalleye Dönüş”ü sürdür',yap:()=>{GRV.surdur('mahalle');ger()}});else if(k.d==='yok'||k.d==='bitti')L_.push({ad:k.d==='bitti'?'“Mahalleye Dönüş”ü yeniden oyna':'“Mahalleye Dönüş” görevine başla',yap:()=>{DLG_.kapat();GRV.sahne()}});{const f=GRV.B.faroz;if(f&&GRV.a!=='faroz')L_.push(f.d==='bekliyor'?{ad:'“Faroz’da Sabah”ı sürdür',yap:()=>{GRV.surdur('faroz');ger()}}:{ad:f.d==='bitti'?'“Faroz’da Sabah”ı yeniden oyna':'“Faroz’da Sabah” görevine başla',yap:()=>{if(GRV.a)GRV.birak();GRV.basla('faroz');if(SAAT.t<5||SAAT.t>9)SAAT.kur(5.4);ger()}})}{const f=GRV.kay('sefer');if(GRV.a!=='sefer')L_.push(f.d==='bekliyor'?{ad:'“İlk Sefer”i sürdür',yap:()=>{GRV.surdur('sefer');ger()}}:{ad:f.d==='bitti'?'“İlk Sefer”i yeniden oyna':'“İlk Sefer” görevine başla',yap:()=>{if(GRV.a)GRV.birak();GRV.basla('sefer');ger()}})}{const f=GRV.kay('kardes');if(GRV.a!=='kardes')L_.push(f.d==='bekliyor'?{ad:'“Annenin Sürprizi”ni sürdür',yap:()=>{GRV.surdur('kardes');ger()}}:{ad:f.d==='bitti'?'“Annenin Sürprizi”ni yeniden oyna':'“Annenin Sürprizi” (Kaan ve Mete ile)',yap:()=>{if(GRV.a)GRV.birak();GRV.basla('kardes');ger()}})}{const f=GRV.kay('kuymak');if(GRV.a!=='kuymak')L_.push(f.d==='bekliyor'?{ad:'“Annenin Kuymağı”nı sürdür',yap:()=>{GRV.surdur('kuymak');ger()}}:{ad:f.d==='bitti'?'“Annenin Kuymağı”nı yeniden oyna':'“Annenin Kuymağı” görevine başla',yap:()=>{if(GRV.a)GRV.birak();GRV.basla('kuymak');ger()}})}{const f=GRV.kay('odun');if(GRV.a!=='odun')L_.push(f.d==='bekliyor'?{ad:'“Babanın Odunları”nı sürdür',yap:()=>{GRV.surdur('odun');ger()}}:{ad:f.d==='bitti'?'“Babanın Odunları”nı yeniden oyna':'“Babanın Odunları” görevine başla',yap:()=>{if(GRV.a)GRV.birak();GRV.basla('odun');ger()}})}return L_},
 /* görevi Çoban Ev'in bahçesinden başlat: yaya, bisiklet bahçe yolunda */
 sahne(){const W=CEV.W,a=W(9.5,12.2),b=W(13.6,15.2);if(OYN.otr)OYN.sifirla();openMap(false);if(OYN.d==='BISIKLET'){if(!ANI.ok)return;S.v=0;OYN.bis=OYN.dur_(S.x,S.z,S.h,S.y);OYN.sahneye();OYN.d='BEKLE'}
  const q=mkBosB(b[0],b[1]);OYN.bis=OYN.dur_(q[0],q[1],q[2],ground(q[0],q[1]));S.x=a[0];S.z=a[1];S.h=Math.atan2(q[0]-a[0],-(q[1]-a[1]));OYN.sifirla();S.mode='ride';OYN.yerles();OYN.park();cp.set(S.x-Math.sin(S.h)*4,S.y+2.2,S.z+Math.cos(S.h)*4);OYN.bo=null;traffic(0,0);vis(1);GRV.basla('mahalle')},
 /* ---- diyalog kancaları ---- */
 karsila(n){
  const tape=GRV.B.kaset;
  if(!GRV.a&&tape?.d==='bitti'&&tape.message&&n.id===(tape.dest==='aile'?'yenge':tape.route==='faroz'?'mustafa':'hasan')){
   return {soz:[tape.dest==='aile'?'Baban dün gece o kaseti üç defa başa sardı. Senin küçücükken çıkardığın sesi arıyormuş.':tape.route==='faroz'?'Teknelerin adlarını yazdık ama birini unutmuşuz. Babanın ilk kayığı, Kırlangıç.':'Sen gittikten sonra herkes bir hikâye anlattı. Çayın altını iki kere yaktım.'],dug:'Bunu da kaydedelim',son:()=>{if(tape.message){tape.message=false;n.ilis(5);GRV.kaydet()}return false}}
  }
  const oz=OZG.karsila(n);if(oz)return oz;const kr=KRD.karsila(n);if(kr)return kr;const av=VIRA.konus(n);if(av)return av;const od=ODN.karsila(n)||PZR.karsila(n);if(od)return od;if(n.id==='dursun'){const q=GRV.a==='sefer'?GRV.kay('sefer').i:-1;if(!GRV.f.dur)return{soz:['Hoş geldin. Ben Dursun, otuz senedir bu direksiyondayım.','Dizim tutmuyor artık, yokuşta debriyaj bana zulüm. Eli ayağı düzgün bir şoför arıyorum.','İş belli: durakta duracaksın, kapıyı açacaksın, parayı alıp üstünü vereceksin. Biri “müsait bir yerde” derse sağa yanaşacaksın.','Yolcu sarsılırsa konuşur, konuşursa benim adım çıkar. Ona göre.'],dug:'Anlaştık',son:()=>{GRV.f.dur=1;n.s.tan=1;n.ilis(8);if(GRV.a!=='sefer'&&!GRV.a)GRV.basla('sefer'),GRV.f.dur=1;GRV.kaydet();return false}};if(q===3&&!GRV.f.dso)return{soz:['O poşet bana mı? Kokusundan bildim, Hamdi’nin tezgâhı.','Yolcudan da soruşturdum, laf etmediler. Bu şehirde şoföre bundan iyi övgü yok.','Anahtarın yedeği sende dursun. Hangi hatta istersen çık.'],dug:'Afiyet olsun usta',son:()=>{const b=Object.keys(CZD.bal).find(k=>CZD.bal[k]>0);if(b)CZD.bal[b]--;GRV.f.dso=1;CZD.ekle(400);n.ilis(18);n.ani('balik');VHC.ver(DLM.v);GRV.kaydet();DLG_.kapat('Al şu 400 lira da benden!');return true}}}
  {const q=GRV.a==='faroz'?GRV.kay('faroz').i:-1;
   if(n.id==='mustafa'&&q===3&&!GRV.f.mus)return{soz:['Hayırlı sabahlar. Bu saatte rıhtıma ya balıkçı gelir ya derdi olan. Sen hangisisin?','İsmail mi yolladı? O zaman iş değişti. İsmail’in “git” dediği adam geri çevrilmez.','Ben Mustafa. Şu mavi taka benim, adı Mavi Umut. Ağın yarısı elimde, yarısı Emre’nin aklında.','Bak şurada olta sallayan o. Git tanış, kasaların yerini göstersin. Eli boş durma.'],dug:'Eyvallah Kaptan',son:()=>{GRV.f.mus=1;n.s.tan=1;n.ilis(10);n.ani('is');GRV.kaydet();DLG_.kapat('Rastgele!');return true}};
   if(n.id==='emre'&&q===4&&!GRV.f.emr)return{soz:['Kaptan seni bana mı gönderdi? Oh, sonunda bir çift el daha!','Şuradaki üç mavi kasa merdivenin yanına gidecek. Çömel, dizinden kalk; belinle kaldırırsan akşama inlersin.','Onlar bitince Kaptan kamyoneti verir. Moloz’da, pazarın orada iki kangal ağ ipimiz bekliyor, onu alıp gelirsin.'],dug:'Hallederim',son:()=>{GRV.f.emr=1;n.s.tan=1;n.ilis(8);n.ani('is');GRV.kasaKur();GRV.kaydet();DLG_.kapat('Dikkat et, zemin kaygan!');return true}};
   if(n.id==='mustafa'&&q===12&&!GRV.f.son)return{soz:['Gördüm, gördüm. Ağı düz bırakmışsın. İlk seferinde ben ağı pervaneye dolamıştım, sakın Emre’ye anlatma.','Deniz adamı bir günde tartar. Seni tarttı, geçer not verdi.','Kamyonetin anahtarı sende kalsın, lazım oldukça kullan. Mavi Umut da öyle, yeter ki dönünce bağla.','Haydi şimdi İsmail’e uğra, çayını içerken anlatırsın. O dinlemeyi sever.'],dug:'Sağ ol Kaptan',son:()=>{GRV.f.son=1;n.ilis(20);n.ani('tayfa');NPC.L.ismail?.ilis(5);VHC.ver(GRV.kam());VHC.ver(GRV.tek());GRV.kaydet();DLG_.kapat('Yarın da gel!');return true}}}
  const k=GRV.B.mahalle;if(n.id==='ismail'&&k?.d==='suruyor'){
   if(k.i===5&&!GRV.f.ism)return{soz:['Demek sen geldin. Baban haber etmişti, “bisikletle gelecek” dedi.','Ben İsmail. Otuz yıl Faroz’dan denize çıktım, şimdi burada çay eskitiyorum.','Ayakta konuşulmaz. Hasan’a bir çay söyle, sonra otur karşıma. Sana bir işten bahsedeceğim.'],dug:'Olur',son:()=>{GRV.f.ism=1;n.s.tan=1;n.ilis(8);n.ani('gorev');GRV.kaydet();DLG_.kapat('Hasan! Bir çay!');return true}};
   if(k.i===9&&!GRV.f.anl)return{soz:['Şimdi iyi dinle. Faroz’da Mustafa Kaptan vardır, eski ortağım. Takası küçük ama ağı bereketlidir.','Tayfası eksik. Emre daha acemi, tek başına yetişemiyor. Sabah gün doğmadan bir çift el daha lazım.','Parası çok değil ama limanda tanınırsın. Tanınan adam bu şehirde aç kalmaz.','Adresi kâğıda yazdım, masaya koyuyorum. Al, cebine at. Gerisini kaptan anlatır.'],her:i=>{if(i===3)GRV.notKoy()},dug:'Sağ ol İsmail Abi',son:()=>{GRV.f.anl=1;n.ilis(10);n.ani('faroz');GRV.kaydet();DLG_.kapat('Haydi, yolun açık olsun.');return true}}}
  return null},
 secenek(n,K){const k=GRV.kay('mahalle'),L_=[...ODN.secenek(n),...PZR.secenek(n,K)];if(n.id==='amca'&&(k.d==='yok'||k.d==='bekliyor'))L_.push({ad:'Görev iste',yap:()=>DLG_.yaz_({soz:['Mahalleye mi dönüyorsun? İyi ettin. Arkadaş Çay Evi’ne uğra, İsmail’i bul.','Eski balıkçıdır, Faroz’da işi bilir. Bisikletin yolun kenarında, al git.'],dug:'Gidiyorum',son:()=>{DLG_.kapat('Yavaş sür!');const u=OYN.bis;if(!u||OYN.uzak()>120){const b=CEV.W(13.6,15.2),q=mkBosB(b[0],b[1]);OYN.bis=OYN.dur_(q[0],q[1],q[2],ground(q[0],q[1]))}k.d==='bekliyor'?GRV.surdur('mahalle'):GRV.basla('mahalle');n.ilis(5);return true}})});
  else if(n.id==='ismail'&&k.d!=='suruyor')L_.push(K('Görev iste',()=>DLG_.soyle(k.d==='bitti'?'Sana diyeceğimi dedim: Faroz, gün doğmadan. Mustafa Kaptan’ı sor.':'İş var ama önce seni tanıyayım. Çoban Ev’e, babana uğra, o seni bana yollasın.')));return L_},
 oneri(n){const k=GRV.kay('mahalle');if(n.id==='mustafa'&&k.d==='bitti')return'İsmail’in yolladığı sensin demek. Cebindeki notu bir oku, sonra gel konuşalım.';if(k.d==='yok')return DLG_.sec(n,['Arkadaş Çay Evi’nde İsmail Abi vardır, iş arayanı o bilir. Ama önce Yıldızlı’ya, Çoban Ev’e, babana uğra.','Baban seni soruyordu, Çoban Ev’e bir uğra.'],'gr');return null},
 ipucu(){const A=GRV.ad();return A?`Aklında bir iş var senin: “${A.m}.” ${A.p?(()=>{const p=A.p();if(!p)return'';const[u,k]=DLG_.yon({p:[p[0],p[2]]});return GRV.uz(p)>60?k[0].toUpperCase()+k.slice(1)+', '+u+'.':'Hemen şurada.'})():''}`:null},
 /* ---- görev nesnesi: katlanmış not ---- */
 notKoy(){if(GRV.not)return;const T=CAY.T,[x,z]=CAY.mas[1],p=mkP(T,x-.08,.05+.745,z-.12),g=new THREE.BoxGeometry(.13,.004,.09),o=new THREE.Mesh(g,mkIsik({color:'#f4eed8',roughness:.9},.35));o.position.set(...p);o.rotation.y=.5-T.r;MEK.G.add(o);GRV.not={p,o};NPC.L.ismail?.yap('al',2);
  ETK.ekle({id:'not',tur:'gorev',ad:'İsmail’in notu',p,yo:.75,m:1.7,pay:.6,on:.3,kosul:()=>!!GRV.f.anl,ey:[{ad:'Notu al',yap:()=>GRV.notAl()}]})},
 notAl(){const q=GRV.not;if(!q||GRV.nA)return;GRV.nA=1;if(!OYN.oturuyor()){OYN.eylem('al',{tam:1,T:1.9,u1:.5,h:Math.atan2(q.p[0]-S.x,-(q.p[2]-S.z)),el:()=>q.p,an:.5,yap:()=>{q.o.visible=false},bit:()=>GRV.notBit()});return}OYN.elv={t:0,p:q.p,T:1.5,an:()=>{q.o.visible=false},son:()=>GRV.notBit()}},
 notBit(){const q=GRV.not;GRV.f.not=1;GRV.nA=0;ETK.sil('not');if(q)MEK.G.remove(q.o);GRV.not=null;GRV.kaydet()},
 /* ---- çay servisi: Hasan ocaktan masaya ---- */
 servis(dt){const q=CAY.sip,h=NPC.L.hasan,T=CAY.T;if(OYN.cay&&!OYN.otr)OYN.cay=null;if(!T||!h)return;
  if(!q){return}if(!h.gor){CAY.sip=null;return}
  if(q.d===0){// hazırla
   q.t=(q.t||0)+dt;h.kon||(h.ck='ocak');if(q.t>3.2&&OYN.oturuyor()&&OYN.otr.masa&&!h.kon){q.d=1;q.yer=OYN.otr;const[mx,mz]=CAY.mas[q.yer.m],sx=mx<0?1:-1,L_=[[-.95,-9.62],[-.95,-7.45],[.1,-7.3],[.1,mz+(mz<-3?-1.15:-1.35)],[mx+sx*.82,mz-.86]].map(([x,z])=>T.w(x,z));h.tas=mkBardak({p:[0,0,0],tb:0});h.gecis();h.git={yol:L_,i:0,ser:1,v:1.25,son:()=>{q.d=2}};q.don=L_}
   return}
  if(q.d===2){const p=q.yer.masa,a=Math.atan2(p[0]-h.x,-(p[2]-h.z));if(h.don(a,dt,6)<.12){q.d=3;const b=h.tas;h.tas=null;h.koy={t:0,p,b,son:()=>{mkBarSil(b);if(OYN.oturuyor()&&OYN.otr===q.yer){OYN.cay={masa:p,kal:4,u:0,icer:0,yudum:()=>{MEK.ENV.cay++;YASAM.cay();GRV.olay('yudum')}};h.der(DLG_.sec(h,['Afiyet olsun!','Buyur, tavşan kanı.','Sıcak, dikkat et.'],'ha'))}q.bit=1}}}return}
  if(q.d===3&&!h.koy){q.d=4;const L_=[...q.don].reverse().slice(1),y=h.rt?.y?.();h.git={yol:[...L_,[y?.x??h.x,y?.z??h.z]],i:0,ser:1,v:1.25,son:()=>{h.gecis();h.v=0;h.ck='ocak';h.t=0;CAY.sip=null}}}
  if(q.d===4&&!h.git)CAY.sip=null}};
/* bisiklet için boş, iki yanı açık yer */
function mkBosB(x,z){for(let k=0;k<400;k++){const a=k*2.399,d=k*.06,X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d,y=ground(X,Z);if(hit(X,Z,.8,y+.5)||!OYN.gecer(X,Z))continue;for(const h of[0,.8,1.6,2.4])if(OYN.bul(X,Z,h,y))return[X,Z,h]}return[x,z,0]}

// Son Kaset: tamamen kurgusal kayıt. Mikrofon veya ağ erişimi yok.
const KASET84={
 get state(){return GRV.kay('kaset')},
 get port(){return this.state.route==='faroz'},
 get name(){return this.port?'Faroz':'Ganita'},
 get goal(){return this.port?180:100},
 point(home=false){
  if(!home&&this.port)return [-2226,FRY+1,-500];
  const [x,z]=L[home?'meydan':'ganita'].p;
  return [x,ground(x,z)+1,z]
 },
 near(home=false){return GRV.uz(this.point(home))<(home?48:55)},
 reset(){this.valid=false;this.hold=0;this.note=''},
 tick(dt){
  const k=this.state,auto=S.auto||$('tAuto').getAttribute('aria-pressed')==='true';
  if(S.mode!=='ride'||DLG_.acik||FOT.a||VHC.ak||OYN.d!=='BISIKLET'||auto||!(dt>0&&dt<=.1)){
   this.reset();this.note=auto?'Otomatik sürüşü kapat':'Bisiklete bin';return
  }
  const speed=Math.abs(S.v)*3.6;
  if(k.i===1){
   const prev=this.valid,dx=S.x-this.x,dz=S.z-this.z;
   this.valid=true;this.x=S.x;this.z=S.z;
   const min=this.port?12:8,max=this.port?22:24;
   this.note=speed<min?'Hızlan':speed>max?'Yavaşla':'Kayıt';
   if(!prev||speed<min||speed>max)return;
   const delta=Math.hypot(dx,dz);
   if(delta>Math.abs(S.v)*dt*2+.25)return;
   const before=k.meters||0;
   k.meters=Math.min(this.goal,before+Math.min(delta,Math.abs(S.v)*dt*1.2));
   if(Math.floor(before/20)!==Math.floor(k.meters/20))GRV.kaydet();
   if(before<this.goal*.5&&k.meters>=this.goal*.5)toast('İsmail • A yüzü',this.port?'“Dinle, zincirin altında bir tekne motoru var. Baban bu sesi tanır.”':'“Bir zil daha duyuyorum. O gün bisiklete yalnız binmemişsin.”');
   if(before<this.goal&&k.meters>=this.goal)toast('Zincirin sesi tamam',this.name+' işaretinde bisikletle 3 saniye dur.');
  }else if(k.i===2){
   this.hold=this.near()&&speed<1?Math.min(3,(this.hold||0)+dt):0;
   if(this.hold>=3&&!k.heard){
    k.heard=true;GRV.kaydet();
    toast(this.name+' • B yüzü',this.port?'“O düdüğü babam çalardı. Eve dönüyoruz demekti.”':'“Şu iki zil… Biri benimdi, öteki senin babanın.”')
   }
  }
 },
 page(){
  const k=this.state,back={ad:'Telefona dön',yap:()=>DLG_.telAna()};
  const show=(s,options)=>{$('dad').textContent='Son Kaset';$('dmes').textContent='İsmail • Ses arşivi';DLG_.soyleT(s);DLG_.sun([...options,back])};
  if(GRV.a!=='kaset'){
   const again=k.d==='bitti';
   return show(again?this.ending()+'\nArşiv '+(k.archive||[]).length+'/4 • '+(k.dest==='aile'?'Annenle konuş.':this.port?'Mustafa Kaptan’ı gör.':'Hasan’a uğra.'):'İsmail: “Babanın eski teybinin içinde bir kaset buldum. Üstünde ‘Oğluma, Trabzon’un sesi’ yazıyor. A yüzü silinmiş. Bisikletini alıp Meydan’a gelir misin?”',
   [{ad:k.d==='bekliyor'?'Kayda devam et':again?'Yeni kayıt başlat':'Meydan’a git',yap:()=>{
    if(GRV.a||DLM.a)return;
    DLG_.kapat();GRV.siradakiBasla('kaset')
   }}])
  }
  if(k.i===0&&this.near(true)){
   const choose=route=>{if(GRV.a!=='kaset'||k.i!==0||k.route)return;k.route=route;GRV.kaydet();DLG_.kapat();GRV.t=0;toast('A yüzü • '+this.name,this.port?'180 m boyunca 12–22 km/sa tuttur.':'100 m boyunca 8–24 km/sa tuttur.')};
   return show('İsmail: “Önce zincirin sesini kaydet. B yüzünde bir iskele gıcırdıyor, sonra iki zil… Sence nerede çekilmiş?”',[
    {ad:'Ganita • 100 m, 8–24 km/sa',yap:()=>choose('ganita')},
    {ad:'Faroz • 180 m, 12–22 km/sa',yap:()=>choose('faroz')}
   ])
  }
  if(k.i===3&&this.near(true)){
   const finish=dest=>{if(k.dest||GRV.a!=='kaset'||k.i!==3)return;k.dest=dest;GRV.kaydet();DLG_.kapat();GRV.t=0};
   return show((this.port?'Mustafa Kaptan: “Baban limana her gelişinde aynı düdüğü beklerdi. O gün seni ilk kez tekneye bindirdi.”':'İsmail: “Baban iki zil çalınca pedalı bıraktım. Döndüm baktım, sen ilk kez tek başına sürüyordun.”')+'\nKasetin sonuna kimin adını yazalım?',[
    {ad:'Aileye sakla',yap:()=>finish('aile')},{ad:'Mahalle arşivine bırak',yap:()=>finish('mahalle')}
   ])
  }
  show(GRV.ad().m+'\n'+(GRV.ad().ek||'İşaretli noktaya git.'),[{ad:'Yola dön',yap:()=>DLG_.kapat()}])
 },
 ending(){const k=this.state;return k.dest==='aile'?(this.port?'Baban düdüğü duyunca masaya iki kez vurdu. “Bu da benim cevabımdı.”':'Baban iki zili duyunca güldü. “O gün arkandan koşmayı bıraktım.”'):(this.port?'Faroz’da balıkçılar kayıt için eski teknelerin adlarını tek tek yazdı.':'Çay evinde kaset çalınca herkes ilk bisikletinin rengini söyledi.')},
 menu(items){
  if(DLM.a||(GRV.a&&GRV.a!=='kaset'))return;
  const k=GRV.B.kaset;
  items.unshift({ad:'“Son Kaset” • '+(GRV.a==='kaset'?'Dinle':k?.d==='bitti'?'Arşiv':k?.d==='bekliyor'?'Sürdür':'Başla'),yap:()=>this.page()})
 }
};
GRV.D.kaset={
 ad:'Son Kaset',ver:'İsmail',ozet:'Babanın yarım kalan şehir kaydını tamamla.',
 adim:[
 {get m(){return KASET84.near(true)?(OYN.d==='BISIKLET'?'İn • Telefon → Son Kaset':'Telefon → Son Kaset'):'Meydan’a git'},p:()=>KASET84.point(true),bit:()=>!!KASET84.state.route},
 {get m(){const c=KASET84;return (c.note||'Sür')+' · '+(c.port?'12–22':'8–24')+' km/sa · '+Math.floor(c.state.meters||0)+'/'+c.goal+' m'},ek:'Elle sür. Aralık dışına çıkarsan kayıt bekler, mesafe silinmez.',p:()=>KASET84.point(),bit:()=>KASET84.state.meters>=KASET84.goal},
 {get m(){const c=KASET84;return c.name+' • Bisikletle dur '+Math.floor(c.hold||0)+'/3 sn'},p:()=>KASET84.point(),bit:()=>!!KASET84.state.heard},
 {get m(){return KASET84.near(true)?(OYN.d==='BISIKLET'?'İn • Telefon → Son Kaset':'Telefon → Son Kaset • Karar ver'):'Meydan’a dön'},p:()=>KASET84.point(true),bit:()=>!!KASET84.state.dest}
 ],get son(){return KASET84.ending()}
};
KASET84.reset();
