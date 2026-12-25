'use strict';
/* ==== Umut: oyuncunun en yakın arkadaşı ve Erdoğdu'daki evi ====
   Yüzü, kendisinin izniyle kullanıcının verdiği fotoğraftan; gövde Rocketbox (MIT). Evin yeri, planı, eşyası ve barı kurgudur, gerçek adres değildir.
   Yerel eksen: +z sokak, -z dip duvar; ön cephe z=0. */
const UMT={T:null,kp:null,tv:{ac:1,k:0},yer:null,
 SOZ:{
  selam:[['Ooo, gel lan buraya! Nerelerdeydin?'],['Geç geç, ayakkabını çıkar ama. Yeni sildim.',b=>b.ic],['Ne var ne yok kardeşim?'],['Suratın asık. Kim yaptı, söyle.'],['Geldin mi? İyi. Aç mısın?']],
  donus:[['Yine sen. İyi ki sen.'],['Kapıyı çalmana gerek yok, kaç kere söyledim.',b=>b.ic],['Tam seni arayacaktım.'],['Geç otur, çay taze.',b=>b.ic],['Uykusuzum, bana ters laf etme. Neyse, gel.',b=>b.sab]],
  sohbet:[['Dün gece bir adam hesaba itiraz etti. Bir baktım yüzüne, özür diledi. Ben bir şey demedim ki!'],['Bar işletmek içki satmak değil. Kim eve nasıl dönecek, ona bakacaksın. Anahtarı alırım, taksiyi ben çağırırım.'],['Burada ilk yıl kimse beni tanımazdı. Şimdi bakkala inemiyorum, herkes çay ısmarlıyor.'],['Hatay’da sofraya üç kişi oturur, on kişilik yemek çıkar. Ben başka türlü pişirmeyi bilmiyorum.'],['Künefenin peyniri uzamıyorsa o künefe değildir, tatlı kaplı üzüntüdür.'],['Annem zahter yollamış. Poşeti açtım, ev Antakya oldu.'],['Kuymağa laf etmem. Ama yanına biberli ekmek koy, bak nasıl oluyor.'],['Ben bağırıyorum diye kızgın sanıyorlar. Benim normal sesim bu.'],['Karşı komşu teyzenin kömürünü taşıdım, bana altı kavanoz turşu verdi. Kazançlı çıktım.'],['Erdoğdu’nun yokuşu spor salonundan iyidir. Bir de poşetle çık, o zaman konuşalım.'],['Bir derdin olursa saat kaç demeden ara. Açmazsam kapıya gel.'],['Lafı dolandırmam: iyi görünmüyorsan söylerim. Bugün iyisin.'],['Harbiye’de dere kenarında otururduk, ayağımız suda. Burada da dere var ama suyu buz!'],['Şu maçları evde izliyorum artık. Barda izleyince müşteriye laf ediyorum.',b=>b.ic]],
  tartis:[['Bak şimdi. Sesini alçalt, sonra konuşalım.'],['Sana kızmam. Ama devam edersen kızarım.'],['Haklıysan söyle, özür dilerim. Haksızsan otur, çay koyayım.'],['Bana artistlik yapma, seni ben tanıyorum.']],
  kus:[['Konuşma benimle. Beş dakika ver.'],['Kırıldım mı? Kırıldım. Geçer mi? Bakarız.']],
  ozur:[['Tamam lan, uzatma. Gel buraya.'],['Özür neymiş, kardeşiz biz.'],['Unuttum bile. Hadi otur.']],
  veda:[['Dikkat et kendine. Eve varınca yaz.'],['Hadi güle güle. Yarın da gel.'],['Yokuşta hız yapma, aklım sende kalmasın.'],['Bir şey olursa ara. Olmazsa da ara.']],
  simit:[['Sen getirdiysen yerim. Yarısı senin.'],['Bunun yanına zahter çayı iyi gider.']],
  yok:[['Senden bir şey istemem, arada uğra yeter.'],['İş yok. Otur, soluklan.'],['Bir gün barda kasalar gelince haber ederim, belinden kaçarsan bozuşuruz.']],
  yardim_:[]},
 FK:{
  bjk:['Beşiktaş nasıl gidiyor?',()=>[
   ['İkinci girdik devreye: 35 puan. Senin takım kaç? 34 mü? Ben bir şey demiyorum, tablo konuşuyor.',[['Bir puan fark mı olur!',1],['Galatasaray’a dört puan var ama.',2]]],
   ['Olur. Bir puanla şampiyonluk da olur, bir ömür laf da. Ben ikisine de razıyım.',[['Galatasaray’a dört puan var ama.',2],['Aralık başında önünüzdeydik.',3]]],
   ['Var, 39 yapmışlar. Dört puan bir haftada kapanmaz ama iki haftada kapanır. Sabır.',[['Aralık başında önünüzdeydik.',3]]],
   ['Öndeydiniz, biz 29’dayken siz 34’teydiniz. Sonra siz durdunuz, biz yürüdük. Üzme kendini, çay koyayım.',null]]],
  rich:['Richarlison’u aldık, duydun mu?',()=>[
   ['Duydum. Tottenham’dan '+(FUT.geldi()?'geldi':'geliyor')+', 2029’a kadar imza. İyi iş yaptınız, kıskandım mı? Kıskandım.',[['Vay, itiraf ettin!',1],['Sizin savunma dayanır mı?',2]]],
   ['Doğruya doğru derim. Ama bu sezon tek maç oynamış adam. Önce bir terlesin, sonra konuşuruz.',[['Sizin savunma dayanır mı?',2]]],
   ['Gelsin görelim. Bize atarsa bir hafta sana kapıyı açmam. Atamazsa künefe benden.',[['Anlaştık.',3]]],
   ['Tokalaştık bak, şahidimiz duvar. Sözünden dönen bulaşığı yıkar.',null]]],
  deplasman:['Trabzon’da Beşiktaşlı olmak zor mu?',()=>[
   ['Zor değil, eğlenceli. Kapıya bordo mavi atkı asmışlar bir sabah. Yıkadım, ütüledim, geri astım.',[['Kim yapmış?',1],['Barda maç açıyor musun?',2]]],
   ['Biliyorum kim yaptığını. Sırıtma öyle.',[['Barda maç açıyor musun?',2]]],
   ['Açıyorum, herkes kendi takımını tutar. Tek kural var: küfür yok, kavga yok. Kuralı bozan bulaşığa.',null]]]},
 kur(sc){UMT.G=new THREE.Group();sc.add(UMT.G);
  const o=UME.W(0,4.1),r=UME.r,T=UMT.T={x:o[0],z:o[1],r,W:9.4,D:8.2,w:(x,z)=>[o[0]+x*Math.cos(r)-z*Math.sin(r),o[1]+x*Math.sin(r)+z*Math.cos(r)]};
  let Ym=-1e9;for(const a of[-4.8,-2,0,2,4.8])for(const b of[.1,-3,-6,-8.3])Ym=Math.max(Ym,hAt(...T.w(a,b)));T.y=Ym+.40;const gz=ground(...T.w(3.2,1.5)),N=Math.PI,Y=.05,H=2.78,W=T.W,D=T.D,zc=-D/2,n=()=>new Build(o[0],T.y,o[1],r),b=n(),k=n(),d=n();
  const duz=(w,h,m,x,y,z,rx_,ry)=>{const q=T.w(x,z),e=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);e.rotation.order='YXZ';e.position.set(q[0],T.y+y,q[1]);e.rotation.set(rx_,ry-r,0);e.receiveShadow=true;UMT.G.add(e);return e},res=(w,h,f,e=.30)=>mkIsik({map:cvs(w,h,f),roughness:.75},e);
  MKZ.push({cx:T.w(0,zc)[0],cz:T.w(0,zc)[1],R:9,ic:1,ses:'ahsap',ad:'Umut’un evi',y:T.y+Y,d:(x,z)=>{const p=x-o[0],q=z-o[1],c=Math.cos(r),s=Math.sin(r),u=p*c+q*s,v=-p*s+q*c;return Math.min(W/2-.1-Math.abs(u),.02-v,v+D-.1)}});
  // ---- dış: açık yeşil sıvalı, iki katlı, kiremitli Erdoğdu evi ----
  const SV='#b9c9a8',BY='#efece2',f0=-(T.y-gz)-1.2;d.box(W+.1,-f0-.02,D+.1,'#8f8a80',0,f0,zc);
  const dv=(w,h,x,y)=>d.box(w,h,.2,SV,x,y,-.1);dv(2,H+.2,-3.7,0);dv(2.2,.9,-1.6,0);dv(2.2,.78,-1.6,2.2);dv(3.22,H+.2,1.11,0);dv(.96,.76,3.2,2.22);dv(1.02,H+.2,4.19,0);
  for(const s of[-1,1])d.box(.2,H+.2,D-.2,SV,s*(W/2-.1),0,zc-.1);d.box(W,H+.2,.2,SV,0,0,-D+.1);
  d.box(W+.3,.22,D+.3,BY,0,H+.18,zc).box(W,2.75,D,SV,0,H+.4,zc).box(W+.5,.16,D+.5,BY,0,H+3.15,zc).gable(D+1.1,2.0,W+1.0,'#a4553c',0,H+3.3,zc,N/2);
  for(const s of[-1,1])d.box(.9,1.2,.6,'#8a4a38',s*2.6,H+3.9,zc-1.4);
  const pen=(x,y,w,h,z=.02)=>{d.box(w+.16,h+.16,.07,BY,x,y-.08,z).box(w,h,.06,'#2c3b44',x,y,z+.03).box(.06,h,.05,BY,x,y,z+.05).box(w+.3,.07,.22,'#d6d2c6',x,y-.16,z+.06)};
  for(const x of[-3.1,-.6])pen(x,H+1.35,1.4,1.3);
  d.box(3.3,.16,1.35,BY,2.7,H+.38,.6);d.box(.95,2.1,.07,'#6d4a30',2.2,H+.55,.03);pen(3.7,H+1.35,1,1.2);for(let i=0;i<=16;i++)d.box(.03,.85,.03,'#3b4145',1.1+i*.2,H+.54,1.22);for(const s of[1.1,4.3])for(let i=0;i<6;i++)d.box(.03,.85,.03,'#3b4145',s,H+.54,.1+i*.2);d.box(3.3,.05,.05,'#3b4145',2.7,H+1.38,1.22);
  for(let i=0;i<5;i++)d.box(.42,.5,.02,['#f2f2ee','#1c1c1e','#7f98a8','#f2f2ee','#5c6b4a'][i],1.5+i*.58,H+.92,1.32); // balkonda çamaşır
  for(const z of[-2.4,-5.8])for(const s of[-1,1]){d.box(.06,1.3,1.3,BY,s*(W/2+.02),H+1.27,z).box(.08,1.14,1.14,'#2c3b44',s*(W/2+.03),H+1.35,z)}
  d.box(.05,.05,.6,'#6d7275',-4.0,H+2.6,.25).add(new THREE.SphereGeometry(.42,16,5,0,6.28,0,1.05).rotateX(1.1),'#dcdcd8',-4.0,H+2.68,.55);
  // giriş sundurması, basamaklar, ayakkabılık, saksılar
  const bs=T.y+Y-gz,ns=Math.max(2,Math.ceil(bs/.21));for(let i=1;i<=ns;i++){const son=i===ns,y=son?gz-T.y:Y-bs*i/ns,z0=.02+(i-1)*.36,z1=son?1.45:.02+i*.36;d.box(1.7,3,z1-z0,'#a39d92',3.2,y-3,(z0+z1)/2);const c=T.w(3.2,(z0+z1)/2);MKZ.unshift({cx:c[0],cz:c[1],R:1.5,y:T.y+y,ses:'tas',d:(x,z)=>{const p=x-c[0],q=z-c[1],C=Math.cos(r),S_=Math.sin(r);return Math.min(.85-Math.abs(p*C+q*S_),(z1-z0)/2-Math.abs(-p*S_+q*C))}})}
  const yG=(x,z)=>hAt(...T.w(x,z))-T.y;for(const[x,c]of[[1.7,'#c9526a'],[1.2,'#e3b23a'],[4.55,'#d9643c']]){const y=yG(x,.55);d.cyl(.16,.2,.34,'#b0633f',x,y,.55,12).add(new THREE.SphereGeometry(.24,9,7),'#4f7a3a',x,y+.5,.55);for(let i=0;i<6;i++)d.add(new THREE.SphereGeometry(.05,6,5),c,x+Math.cos(i)*.18,y+.6+(i%3)*.05,.55+Math.sin(i)*.18)}
  for(const[hx,hz,x,z]of[[W/2,.12,0,-D+.1],[.12,D/2,W/2-.1,zc],[.12,D/2,-W/2+.1,zc],[2.7,.12,-2.0,-.1],[.52,.12,4.19,-.1]])d.blk(hx,hz,x,z,H+.2);d.blk(1.05,.12,1.67,-.1,H+.2);d.blk(W/2,D/2,0,zc,H+5,H+.12);
  {const m=mkBit(d,sc,SM_({vertexColors:true,roughness:.92}));m.castShadow=true}
  // ---- iç: zemin, tavan, duvarlar ----
  const rep=(t,x,y)=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(x,y);t.anisotropy=8;return t},par=rep(cvs(256,256,g=>{g.fillStyle='#7a5232';g.fillRect(0,0,256,256);for(let i=0;i<8;i++)for(let j=0;j<3;j++){const v=h2(i*3+1,j*7+2)*26;g.fillStyle=`rgb(${146+v},${103+v*.8},${66+v*.6})`;g.fillRect(i*32,j*90-(i%2)*45,31,89);for(let q=0;q<7;q++){g.fillStyle='rgba(70,40,20,.10)';g.fillRect(i*32+h2(i,q)*28,j*90,1,89)}}}),W/1.6,D/1.6);
  duz(W-.3,D-.3,mkIsik({map:par,roughness:.5},.22),0,Y+.004,zc,-N/2,0);duz(W-.3,D-.3,mkIsik({color:'#f0ece0'},.40),0,H+.1,zc,N/2,0);
  const KR='#e6dcc6',in_=(w,x,z,ry,c=KR)=>b.box(ry?.02:w,H+.05,ry?w:.02,c,x,Y,z);in_(D-.4,W/2-.21,zc,1);in_(D-.4,-W/2+.21,zc,1);in_(W-.4,0,-D+.21,0);
  for(const[w,x,y,h]of[[2,-3.7,0,H],[2.2,-1.6,0,.88],[2.2,-1.6,2.2,.6],[3.22,1.11,0,H],[.96,3.2,2.24,.56],[1.02,4.19,0,H]])b.box(w,h,.02,KR,x,Y+y,-.215);
  // bölme: salon | mutfak ve yatak odası; kapı boşluğu
  b.box(4.9,H,.12,'#ded2b6',-2.05,Y,-5.2).box(.12,H,2.8,'#ded2b6',1.45,Y,-6.65).box(.95,.62,.12,'#ded2b6',.9,Y+2.16,-5.2);b.blk(2.45,.09,-2.05,-5.2,H);b.blk(.09,1.4,1.45,-6.65,H);for(const x of[.42,1.36])b.box(.08,2.16,.16,'#6d4a30',x,Y,-5.2);b.box(1.02,.08,.16,'#6d4a30',.89,Y+2.14,-5.2);
  // halı, pencere, perde
  const hali=(w,h,x,z,A,B,ry=0)=>duz(w,h,res(256,180,g=>{g.fillStyle=A;g.fillRect(0,0,256,180);g.strokeStyle=B;g.lineWidth=7;g.strokeRect(12,12,232,156);g.lineWidth=2;g.strokeRect(24,24,208,132);for(let i=0;i<9;i++)for(let j=0;j<5;j++){g.fillStyle=(i+j)%2?B:'#e8d9b6';g.beginPath();const X=40+i*22,Z=38+j*26;g.moveTo(X,Z-9);g.lineTo(X+9,Z);g.lineTo(X,Z+9);g.lineTo(X-9,Z);g.fill()}for(let i=0;i<900;i++){g.fillStyle='rgba(0,0,0,.07)';g.fillRect(h2(i,1)*256,h2(i,2)*180,2,1)}},.24),x,Y+.016,z,-N/2,ry);
  hali(3.3,2.3,-2.0,-2.7,'#7d2a2a','#20202a');hali(1.9,1.2,-1.0,-6.3,'#33485c','#c9a45a');hali(.95,.6,3.2,-.75,'#4a4a4c','#d8d4c8');
  {const g=new THREE.MeshStandardMaterial({color:'#9fb4ba',transparent:true,opacity:.18,roughness:.05,depthWrite:false,side:2}),e=duz(2.2,1.3,g,-1.6,1.55,-.1,0,0);e.renderOrder=3}
  for(const x of[-2.7,-1.6,-.5])b.box(.07,1.32,.12,'#f4f1e8',x,.9,-.1);for(const y of[.88,2.18])b.box(2.3,.07,.14,'#f4f1e8',-1.6,y,-.1);
  const perde=(x,w)=>{for(let i=0;i<w/.09;i++)b.box(.085,2.05,.05+(i%2)*.035,i%5===2?'#8c2f35':'#ddd0b4',x-w/2+i*.09,Y+.35,-.31)};perde(-3.0,.62);perde(-.2,.62);b.box(3.8,.05,.05,'#6d4a30',-1.6,Y+2.42,-.31);
  // koltuk takımı: L köşe, dantel örtü; siyah beyaz yastıklar
  const kol=(x,z,w,a)=>{const c=Math.cos(a),s=Math.sin(a),B=(W_,h,D_,cl,u,y,v)=>b.box(W_,h,D_,cl,x+u*c+v*s,Y+y,z-u*s+v*c,a);B(w,.30,.82,'#4b3a33',0,.06,0);B(w-.3,.12,.62,'#8a6a55',0,.34,-.06);B(w,.50,.2,'#6f5545',0,.36,.32);for(const u of[-1,1])B(.15,.58,.82,'#5d463a',u*(w/2-.07),.06,0);B(w*.5,.03,.24,'#efe9da',0,.86,.30);b.blk(Math.abs(c)*w/2+Math.abs(s)*.4,Math.abs(s)*w/2+Math.abs(c)*.4,x,z,.86)};
  kol(-3.95,-2.75,2.5,-N/2);kol(-1.9,-4.68,2.4,0);
  const yst=(x,z,c1,c2,ry)=>{for(let i=0;i<4;i++)b.box(.095,.34,.11,i%2?c1:c2,x+(ry?0:(i-1.5)*.095),Y+.48,z+(ry?(i-1.5)*.095:0),ry)};yst(-4.12,-1.75,'#141416','#f2f0ea',N/2);yst(-1.0,-4.52,'#141416','#f2f0ea',0);
  // sehpa: tepsi, bardaklar, zahter, künefe
  b.box(1.15,.05,.62,'#5d3a21',-2.15,Y+.42,-2.75);for(const u of[-.5,.5])for(const v of[-.24,.24])b.box(.05,.42,.05,'#4a2e1a',-2.15+u,Y,-2.75+v);b.blk(.55,.29,-2.15,-2.75,.5);k.cyl(.20,.21,.025,'#c9a24a',-1.95,Y+.47,-2.75,24).cyl(.17,.17,.02,'#d98a35',-1.95,Y+.495,-2.75,24);for(let i=0;i<9;i++)k.box(.02,.008,.02,'#6f9a45',-1.95+Math.cos(i*2.4)*.03*Math.sqrt(i)*1.4,Y+.515,-2.75+Math.sin(i*2.4)*.03*Math.sqrt(i)*1.4);
  for(const[u,v]of[[-2.5,-2.62],[-2.38,-2.92]])mkBardak({p:mkP(T,u,Y+.472,v),tb:1});
  // tv ünitesi ve vitrin
  b.box(2.1,.42,.42,'#5d3a21',.05,Y,-.62-0).box(.02,.02,.02,'#000',0,0,0);
  const tx=1.2;b.box(.42,.46,1.7,'#5d3a21',tx,Y,-2.5).box(.02,.36,.8,'#7a4e2e',tx-.215,Y+.05,-2.92).box(.02,.36,.8,'#7a4e2e',tx-.215,Y+.05,-2.08);b.blk(.22,.86,tx,-2.5,1.3);b.box(.05,.74,1.24,'#141517',tx+.02,Y+.56,-2.5).box(.16,.10,.4,'#222',tx+.02,Y+.46,-2.5);
  {const c=document.createElement('canvas');c.width=256;c.height=144;const t=UMT.tv.x=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;UMT.tv.c=c;UMT.tv.m=duz(1.16,.66,new THREE.MeshBasicMaterial({map:t,toneMapped:false}),tx-.012,Y+.93,-2.5,0,-N/2);ETK.ekle({id:'umuttv',tur:'televizyon',ad:'Televizyon',p:mkP(T,tx-.1,Y+.9,-2.5),yo:1,yf:1.2,m:2.4,on:-.2,pay:.6,ey:[{ad:'Televizyonu kapat',kosul:()=>UMT.tv.ac,yap:()=>{UMT.tv.ac=0;const u=NPC.L.umut;if(u?.gor&&u.is==='evde')u.der('Lan maç vardı!')}},{ad:'Televizyonu aç',kosul:()=>!UMT.tv.ac,yap:()=>{UMT.tv.ac=1}}]})}
  // duvar: siyah beyaz atkı (arma yok), Harbiye resmi, saat, ayna
  {const s=(f,w,h,x,y,z,ry)=>duz(w,h,res(256,160,f),x,y,z,0,ry);const xs=-W/2+.235;
   s(g=>{for(let i=0;i<16;i++){g.fillStyle=i%2?'#111113':'#f4f2ec';g.fillRect(i*16,0,16,160)}g.fillStyle='#111113';g.fillRect(40,56,176,48);g.fillStyle='#fff';g.font='700 23px Arial';g.textAlign='center';g.fillText('SİYAH BEYAZ',128,91)},1.7,.26,xs,2.12,-2.75,N/2);
   const mz=g=>{const q=g.createLinearGradient(0,0,0,160);q.addColorStop(0,'#bcd6df');q.addColorStop(1,'#dfe9d6');g.fillStyle=q;g.fillRect(0,0,256,160);for(let l=0;l<3;l++){g.fillStyle=['#7d9a7b','#5b8353','#3f6b3c'][l];g.beginPath();g.moveTo(0,160);for(let x=0;x<=256;x+=6)g.lineTo(x,58+l*22+Math.sin(x*.03*(l+1)+l)*12);g.lineTo(256,160);g.fill()}g.fillStyle='#eef6f6';for(let i=0;i<7;i++)g.fillRect(118+i*4+Math.sin(i)*3,72,3,62);g.fillStyle='#7fb0b5';g.beginPath();g.ellipse(134,142,62,12,0,0,7);g.fill()};
   s(mz,.95,.6,-3.4,1.95,-5.13,0);b.box(1.03,.68,.02,'#4a2e1a',-3.4,1.61,-5.135+.0);s(mz,.95,.6,-3.4,1.95,-5.115,0);
   s(g=>{g.fillStyle='#e9dcc0';g.fillRect(0,0,256,160);const C=['#a8452f','#2f5f6b','#d2a24a','#3a3a3a','#e9dcc0'];for(let i=0;i<32;i++)for(let j=0;j<20;j++){const R=Math.hypot(i-16,j-10);g.fillStyle=C[(Math.floor(R/2.2)+((Math.atan2(j-10,i-16)*4|0)&1))%5];g.fillRect(i*8+.5,j*8+.5,7,7)}},.8,.5,-1.0,1.95,-5.115,0);b.box(.88,.58,.02,'#4a2e1a',-1.0,1.66,-5.135)}
  // vitrin/büfe ve duvar rafı: bar kültürü
  b.box(1.5,.9,.42,'#5d3a21',3.55,Y,-4.0,N/2*0);b.box(1.5,1.05,.05,'#4a2e1a',3.55,Y+.9,-4.18).box(1.5,.04,.34,'#7a4e2e',3.55,Y+1.35,-4.03).box(1.5,.04,.34,'#7a4e2e',3.55,Y+1.75,-4.03);b.blk(.76,.23,3.55,-4.0,2);
  for(let i=0;i<9;i++){const x=2.95+i*.15,c=['#5b7d4a','#7a4a22','#c9d3d3','#8d2a35','#3b5a6e'][i%5];k.cyl(.034,.034,.17,c,x,Y+1.39,-4.03,10).cyl(.014,.014,.08,c,x,Y+1.56,-4.03,8)}for(let i=0;i<8;i++)k.cyl(.026,.032,.09,'#dfe7e7',2.98+i*.16,Y+1.79,-4.03,10);k.cyl(.05,.045,.2,'#c3c6c8',3.0,Y+.9,-3.95,14).cyl(.03,.05,.07,'#c3c6c8',3.0,Y+1.1,-3.95,14).box(.34,.05,.24,'#caa36a',3.6,Y+.9,-3.92);
  // mutfak
  b.box(2.9,.88,.6,'#cfc4a8',3.0,Y,-7.62).box(2.95,.05,.64,'#6f6a63',3.0,Y+.88,-7.62);b.blk(1.45,.32,3.0,-7.62,.95);for(let i=0;i<4;i++)b.box(.62,.72,.02,'#b9a987',1.95+i*.7,Y+.10,-7.31);b.box(2.9,.7,.32,'#cfc4a8',3.0,Y+1.55,-7.80);for(let i=0;i<4;i++)b.box(.03,.12,.03,'#7a6a4a',2.2+i*.7,Y+1.62,-7.63);
  b.box(2.9,.60,.02,'#e9e4d4',3.0,Y+.93,-7.965);for(let i=0;i<14;i++)b.box(.01,.6,.012,'#b9b3a3',1.6+i*.21,Y+.93,-7.95);
  b.box(.62,1.72,.62,'#e6e8e8',4.15,Y,-5.75).box(.02,.02,.6,'#9aa0a3',3.835,Y+1.12,-5.75).box(.03,.4,.03,'#8d9396',3.82,Y+1.2,-5.98);b.blk(.33,.33,4.15,-5.75,1.8);
  k.box(.56,.03,.5,'#2a2c2e',2.4,Y+.93,-7.6);for(const[u,v]of[[-.14,-.12],[.14,-.12],[-.14,.12],[.14,.12]])k.cyl(.06,.06,.02,'#555',2.4+u,Y+.96,-7.6+v,12);k.cyl(.09,.10,.11,'#b9bcbe',2.26,Y+.98,-7.72,16).cyl(.075,.09,.09,'#d9dcdd',2.26,Y+1.09,-7.72,16).cyl(.17,.15,.05,'#8e6a3a',2.56,Y+.98,-7.5,20);
  for(let i=0;i<6;i++)k.cyl(.045,.045,.13,['#7d8b4a','#b5452c','#d2a03a','#5b3a22','#c9682c','#6f7a3a'][i],3.2+i*.13,Y+.93,-7.78,10);b.box(.75,.04,.75,'#7a4e2e',3.2,Y+.72,-5.9).box(.08,.72,.08,'#4a2e1a',3.2,Y,-5.9);b.blk(.36,.36,3.2,-5.9,.78);k.cyl(.12,.07,.09,'#c96a3a',3.2,Y+.76,-5.9,16);for(let i=0;i<4;i++)k.add(new THREE.SphereGeometry(.045,8,6),['#d9742e','#c9452e','#e0a23a','#d9742e'][i],3.2+Math.cos(i*1.6)*.05,Y+.87,-5.9+Math.sin(i*1.6)*.05);
  // yatak odası
  b.box(1.5,.32,2.05,'#5d3a21',-3.7,Y,-6.9).box(1.44,.18,1.98,'#efeae0',-3.7,Y+.32,-6.9).box(1.5,.10,1.35,'#3a4a5c',-3.7,Y+.46,-6.6).box(1.5,.9,.07,'#4a2e1a',-3.7,Y,-7.93);for(const u of[-.36,.36])b.box(.6,.12,.36,'#f6f3ec',-3.7+u,Y+.5,-7.66);b.blk(.75,1.0,-3.7,-6.9,.6);b.box(1.6,2.05,.58,'#7a5536',.35,Y,-7.68).box(.02,1.9,.02,'#4a2e1a',.35,Y+.08,-7.38);b.blk(.8,.3,.35,-7.68,2.1);b.box(.45,.45,.4,'#5d3a21',-2.6,Y,-7.75);k.cyl(.05,.09,.18,'#d9c48a',-2.6,Y+.45,-7.75,12);
  // sobası, ayakkabılık, askı
  k.cyl(.22,.25,.7,'#35383a',-4.1,Y,-4.7,18).cyl(.24,.2,.05,'#2b2d2f',-4.1,Y+.7,-4.7,18).cyl(.055,.055,H-.7,'#6d7072',-4.1,Y+.75,-4.7,10).cyl(.10,.11,.13,'#b9bcbe',-4.1,Y+.76,-4.7,14);b.blk(.25,.25,-4.1,-4.7,1);
  b.box(.34,.8,.9,'#7a4e2e',4.2,Y,-1.35);for(let i=0;i<4;i++)b.box(.26,.08,.1,['#1c1c1e','#f0eee8','#5a3a22','#2f3b4a'][i],4.18,Y+.8,-1.68+i*.2);b.blk(.18,.46,4.2,-1.35,.9);b.box(.03,.08,.9,'#5d3a21',4.44,Y+1.7,-1.35);b.box(.12,.75,.34,'#26282b',4.38,Y+1.0,-1.55).box(.12,.7,.32,'#6a5a3a',4.38,Y+1.05,-1.12);
  {const l=mkIsik({color:'#fff0d2'},1.5);for(const[x,z]of[[-1.7,-2.7],[3.1,-1.9],[3.0,-6.4],[-2.2,-6.6]]){const q=T.w(x,z),e=new THREE.Mesh(new THREE.CylinderGeometry(.22,.26,.10,20),l);e.position.set(q[0],T.y+H+.03,q[1]);UMT.G.add(e)}}
  mkBit(b,UMT.G,mkIsik({vertexColors:true,roughness:.78},.25));mkBit(k,UMT.G,mkIsik({vertexColors:true,roughness:.35,metalness:.2},.25));
  // oturma yerleri
  [[-3.86,-2.15,1,0,-2.5,-2.62],[-3.86,-3.35,1,0,-2.38,-2.92],[-2.4,-4.60,0,1],[-1.4,-4.60,0,1]].forEach(([x,z,u,v,mx,mz],i)=>{const q=T.w(x,z),e={id:'umk'+i,m:90,i,x:q[0],z:q[1],y:T.y+Y,h:mkH(T,u,v),...(mx?{masa:mkP(T,mx,Y+.472,mz)}:{})};MEK.sand.push(e);ETK.ekle({id:'umkoltuk'+i,tur:'sandalye',ad:'Koltuk',p:[q[0],T.y+.5,q[1]],yo:.45,m:1.35,pay:.5,on:-.12,kosul:()=>!NPC.dolu(q[0],q[1],.4),ey:[{ad:'Otur',yap:()=>OYN.otur(e)}]})});
  // kapı
  {const pv=new THREE.Group(),q=T.w(2.74,-.06),e=new Build(0,0,0);pv.position.set(q[0],T.y+Y,q[1]);e.box(.90,2.12,.055,'#5a3322',.46,.02,0).box(.62,.70,.07,'#6d422d',.46,1.22,0).box(.62,.80,.07,'#6d422d',.46,.22,0);for(const s of[-1,1])e.box(.13,.03,.035,'#d7c07a',.80,1.02,s*.05);const w=e.done(pv);w.material=mkIsik({vertexColors:true,roughness:.5},.10);UMT.G.add(pv);const c=T.w(3.2,-.06);block(c[0],c[1],.48,.08,Math.cos(r),Math.sin(r),T.y+2.3);const bl=BX.get(Math.floor(c[0]/BC)*4096+Math.floor(c[1]/BC)).at(-1),top=bl.top,kl=mkP(T,3.54,1.05,-.05);UMT.kp={g:pv,a:0,h:0,bl,top};
   const ac=h=>{UMT.kp.h=h;if(h)bl.top=-1e9;ayakSes('ahsap',.4,1)},gir=h=>()=>OYN.eylem('kapi',{tam:1,T:1.5,u1:.36,h:Math.atan2(c[0]-S.x,-(c[1]-S.z)),an:.45,el:()=>kl,yap:()=>{ac(h);const u=NPC.L.umut;if(h&&(!u?.gor||u.is!=='evde'))toast('Umut evde yok','Anahtarın sende. Akşamları barındadır.')}});UMT.ac=ac;
   ETK.ekle({id:'umutkapi',tur:'kapi',ad:'Umut’un kapısı',p:mkP(T,3.2,1.0,-.05),yo:.95,m:1.7,pay:.35,on:.25,ey:[{ad:'Kapıyı aç',kosul:()=>!UMT.kp.h,yap:gir(1)},{ad:'Kapıyı kapat',kosul:()=>!!UMT.kp.h&&!NPC.dolu(c[0],c[1],.8),yap:gir(0)}]})}
  const bak=(id,ad,p,b_,s,m=1.7)=>ETK.ekle({id,tur:'esya',ad,p,yo:.9,m,pay:.5,on:-.1,ey:[{ad:'Bak',yap:()=>toast(b_,s)}]});
  bak('umkunefe','Künefe tepsisi',mkP(T,-1.95,.6,-2.75),'Künefe','Umut kendi yapmış. Tepsinin kenarında bir dilim eksik, belli ki dayanamamış.');bak('umbar','Vitrin',mkP(T,3.55,1.2,-3.8),'Vitrin','Bardan eve getirdiği bardaklar, bir karıştırıcı ve açılmamış meyve suyu şişeleri.');bak('umresim','Harbiye resmi',mkP(T,-3.4,1.9,-5.0),'Harbiye, Hatay','Şelalenin altında çay bahçesi. Umut çocukluğunun geçtiği yer diyor.',2.2);
  UMT.yer=T.w(3.2,1.6)},
 tik(dt){const T=UMT.T;if(!T)return;const u=NPC.L.umut;if(u&&!u.s.konu.dost){u.s.konu.dost=1;u.s.ark=Math.max(u.s.ark,82);u.s.tan=1}const D=Math.hypot(S.x-T.x,S.z-T.z);UMT.G.visible=D<75;if(D>60)return;const kp=UMT.kp;{const q=T.w(3.2,-.05),y=u&&u.git&&Math.hypot(u.x-q[0],u.z-q[1])<1.5;if(y&&!kp.h){UMT.ac(1);kp.oto=1}else if(kp.oto&&!y&&kp.h&&!NPC.dolu(q[0],q[1],.9)&&Math.hypot(S.x-q[0],S.z-q[1])>1.2){UMT.ac(0);kp.oto=0}}kp.a+=(kp.h-kp.a)*Math.min(1,dt*4);kp.g.rotation.y=-T.r+kp.a*1.75;if(!kp.h&&kp.a<.12&&kp.bl.top<0)kp.bl.top=kp.top;
  if(D<16&&(UMT.tv.k+=dt)>.12){UMT.tv.k=0;const g=UMT.tv.c.getContext('2d'),t=clock;if(!UMT.tv.ac){g.fillStyle='#08090a';g.fillRect(0,0,256,144)}else{g.fillStyle='#3f8a3c';g.fillRect(0,0,256,144);for(let i=0;i<8;i+=2){g.fillStyle='rgba(255,255,255,.06)';g.fillRect(i*32,0,32,144)}g.strokeStyle='rgba(255,255,255,.7)';g.beginPath();g.moveTo(128+Math.sin(t*.2)*30,0);g.lineTo(128+Math.sin(t*.2)*30,144);g.stroke();for(let i=0;i<14;i++){g.fillStyle=i%2?'#f4f2ec':'#b03030';const x=128+Math.sin(t*.35+i*2.1)*96+Math.sin(t*1.3+i)*8,y=74+Math.cos(t*.27+i*1.7)*52;g.fillRect(x,y,4,9);if(i%2){g.fillStyle='#111';g.fillRect(x+1.3,y,1.4,5)}}g.fillStyle='#fff';g.fillRect(128+Math.sin(t*.9)*70,74+Math.cos(t*1.1)*38,3,3)}UMT.tv.x.needsUpdate=true}},
 kisi(){const T=UMT.T,Y_=[[3.2,1.5],[3.2,-1.1],[-.4,-1.75],[-2.9,-1.75]].map(q=>T.w(...q)),y=i=>()=>({...MEK.sand.find(q=>q.id==='umk'+i),otur:1,yol:Y_}),p=()=>{const q=T.w(1.6,2.0);return{yol:[...Y_].reverse(),x:q[0],z:q[1],h:mkH(T,.3,1),y:ground(...q)}};return{id:'umut',ad:'Umut',yas:33,mes:'Bar işletmecisi · Hataylı · Beşiktaşlı',kis:'sert',tip:14,ev:'Erdoğdu',isy:'Kendi barı',rutin:[{s:[10,17.5],y:y(0),is:'evde',ic:1},{s:[17.5,19.5],yag:false,y:p,is:'kapida'},{s:[17.5,19.5],y:y(0),is:'evde',ic:1},{s:[2.5,5],y:y(0),is:'evde',ic:1}]}},
 ara(){const u=NPC.L.umut;GRV.isaret={id:'umutev',n:'Umut’un evi',p:UMT.yer};const s=SAAT.t;return u?.gor?s<17.5?'“Evdeyim, gel. Çay koyuyorum. Aç gelme, aç gel… anladın işte.”\nHaritana işaretlendi.':'“Kapının önündeyim, hava alıyorum. Yetişirsen beraber çıkarız.”\nHaritana işaretlendi.':s>=5&&s<10?'“Uyuyorum lan! Dünya yanıyorsa söyle. Yanmıyorsa öğlene doğru gel.”':'“Bardayım, içerisi dolu. Anahtar sende, eve geç; künefe masada.”\nEvi haritana işaretlendi.'}};
