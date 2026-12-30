'use strict';
/* ==== Dolmuşçuluk mesleği (OZG): telefondan Özgür abiyi ara, beş soruluk sınavı geç, lisansını al; haritadan durak seç, orada bekleyen
   dolmuşun direksiyonuna geç. Sefer düzeni (yolcu, ücret, para üstü, puan) DLM'dedir. Lisans ve sınav oyuna özgüdür. ==== */
const OZG={K:{lis:0,no:0,gun:0,sefer:0,kaz:0,durak:null},v:null,D:[],q:null,yr:null,
 kur(){try{Object.assign(OZG.K,JSON.parse(localStorage.getItem('vira-dolmus')||'{}'))}catch(e){}
  const m=L.meydan.p,H=DLM.HAT,ek=(id,n,p,hat)=>OZG.D.push({id:'dol_'+id,n,p,hat,s:hat.map(q=>H[q[0]].ad).join(' ')});
  ek('meydan','Meydan',[m[0]+34,m[1]-14],Object.keys(H).map(k=>[k,0]));ek('pazarkapi','Pazarkapı',DLM.PZ,Object.keys(H).filter(k=>H[k].b).map(k=>[k,0]));
  for(const k in H){const u=H[k].via.at(-1),o=OZG.D.find(d=>Math.hypot(d.p[0]-u[1],d.p[1]-u[2])<120);if(o)o.hat.push([k,1]);else ek(k,u[0],[u[1],u[2]],[[k,1]])}
  OZG.yr=OZG.bos(DLM.dy[0]+2.2,DLM.dy[1]+1.6);const d=OZG.D.find(d=>d.id===OZG.K.durak);if(OZG.K.lis&&d)OZG.arac(d)},
 kaydet(){try{localStorage.setItem('vira-dolmus',JSON.stringify(OZG.K))}catch(e){}},
 bos(x,z){const b=mkBos(x,z,{r:.4,yol:.45,ar:.7});return b?[b[0],b[1]]:[x,z]},
 rutbe:()=>OZG.K.sefer>=30?'Usta şoför':OZG.K.sefer>=10?'Kalfa':'Çırak şoför',
 /* ustalaştıkça pay artar */ek:()=>OZG.K.sefer>=30?.08:OZG.K.sefer>=10?.04:0,

 /* ---------- telefon ve yüz yüze konuşma aynı pencereden ---------- */
 ac(){if(DLG_.acik)return;DLG_.acik=true;DLG_.n=null;OYN.kl=1;for(const k in key)key[k]=0;$('hud').classList.add('konusma');$('dlg').classList.remove('off');$('dlg').inert=false;if(OYN.yaya())OYN.eylem('telbak',{d:1,T:1e9,w:.95})},
 de(s,L_,mes){if(DLG_.n)DLG_.soyle(s);else{$('dad').textContent='Özgür Abi';$('dmes').textContent=mes||'Telefonda';$('dsoz').textContent=s}DLG_.sun(L_)},
 sira(S_,son,i=0){OZG.de(S_[i],[{ad:i<S_.length-1?'Devam':'Tamam abi',yap:()=>i<S_.length-1?OZG.sira(S_,son,i+1):son()}])},
 menu(L_){if(DLM.a)return;L_.unshift(OZG.K.lis?{ad:'Dolmuşçuluk • Durak seç',yap:()=>{DLG_.kapat();OZG.harita()}}:{ad:'Dolmuşçu ol • Özgür abiyi ara',yap:()=>OZG.ara()});if(OZG.K.lis)L_.push({ad:'Özgür abiyi ara',yap:()=>OZG.ara()})},
 ara(){OYN.eylem('telkon',{d:1,T:1e9,w:.95});const t=OZG.cg=(OZG.cg||0)+1;let k=0;const cal=()=>{if(OZG.cg!==t||!DLG_.acik||DLG_.n)return;if(k++<2){play('b_zil',.16,.62);setTimeout(cal,850);return}OZG.karsi()};OZG.de('Çalıyor…',[{ad:'Kapat',yap:()=>{OZG.cg++;DLG_.telAna()}}],'Aranıyor');setTimeout(cal,350)},
 karsi(){if(!OZG.K.lis)return OZG.de('Alo! Dolmuşçu Özgür ben. Arkadan korna geliyor, bağırarak konuş.',[{ad:'Abi, ben de dolmuşçu olmak istiyorum',yap:()=>OZG.tanit()},{ad:'Yanlış aradım',yap:()=>DLG_.n?DLG_.bitir():DLG_.kapat()}]);
  const K=OZG.K;OZG.de(`Buyur ${OZG.rutbe().toLowerCase()}! ${K.sefer?`${K.sefer} sefer yapmışsın, ${CZD.yaz(K.kaz)} kazanmışsın.`:'Lisansın hazır, daha direksiyona geçmedin.'} Hangi durağa gönderelim seni?`,[{ad:'Haritadan durak seçeyim',yap:()=>{DLG_.kapat();OZG.harita()}},{ad:'Lisansımı göster',yap:()=>OZG.kart()},{ad:'İşin püf noktası ne?',yap:()=>OZG.de(OZG.PUF[OZG.pi=((OZG.pi??-1)+1)%OZG.PUF.length],[{ad:'Eyvallah abi',yap:()=>OZG.karsi()}])},{ad:'Sonra konuşuruz',yap:()=>DLG_.n?DLG_.bitir():DLG_.kapat()}])},
 PUF:['Durağa on metre kala ayağını gazdan çek. Yolcu freni belinde hissetmesin, memnuniyetin yüz kalır.','Para üstünü acele verme. Eksik verirsen iki sokak ötede konuşulur, fazlası da senin cebinden gider.','“Müsait bir yerde” dendi mi sağa yanaş, tam dur, sonra kapıyı aç. Yürüyen araçta kapı açılmaz.','Sabah yedi ile dokuz buçuk, akşam dört buçuk ile yedi buçuk arası duraklar kalabalık olur. Parayı o saatlerde kazanırsın.','Son durakta inip dinlenme. Dönüş yolcusu bekliyor, hemen ters sefere çık.'],
 tanit(){OZG.sira(['Direksiyon tutmak kolay, insan taşımak zor. Yirmi yıldır bu yollardayım, onu bilirim.','Önce lisansını alacaksın. Beş soru soracağım, dördünü bilirsen iş tamam. Bilemezsen kızmam, bir daha sorarım.'],()=>OZG.sinav())},

 /* ---------- lisans sınavı ---------- */
 SOR:[['Kapı açıkken ne yaparsın?','Beklerim, kapanmadan kalkmam','Yavaş yavaş kalkarım','Korna çalıp kalkarım','Kapı kapanmadan tekerlek dönmez.'],
  ['Yolcu “Müsait bir yerde” dedi. Ne yaparsın?','Sağa yanaşır, tam dururum','Olduğum şeritte dururum','Son durağa kadar gitmem gerekir','Sağa yanaşıp tam duracaksın, sonra kapı.'],
  ['Tam yolcu 100 lira uzattı, yakın hat. Üstü ne kadar?','60 lira','50 lira','71 lira','Yakın hatta tam 40 lira. Yüzden kırk çıkar, altmış.'],
  ['Öğrenci yakın hatta kaç lira verir?','29 lira','40 lira','20 lira','Öğrenci yirmi dokuz lira.'],
  ['Işık kırmızı, yol bomboş. Ne yaparsın?','Yeşili beklerim','Bakıp geçerim','Kornayla geçerim','Kırmızı kırmızıdır, yolcu da sana bakıyor.'],
  ['Boztepe dolmuşu nereden kalkar?','Meydan’dan','Pazarkapı’dan','Faroz’dan','Doğu hatları Meydan’dan kalkar.'],
  ['Erdoğdu dolmuşu yolcu toplamak için nereye uğrar?','Pazarkapı’ya','Çömlekçi’ye','Ganita’ya','Batı hatları Pazarkapı’ya uğrar.'],
  ['Yaşlı bir teyze bindi. Ne zaman kalkarsın?','Oturduktan sonra','Kapı kapanır kapanmaz','Ücretini verince','Teyze oturmadan debriyaj bırakılmaz.'],
  ['Durağı kaçırdın, yolcu inecekti. Ne yaparsın?','İlk uygun yerde sağa yanaşırım','Geri geri giderim','Söylemem, fark etmez','Geri gitmek yok. İlk uygun yerde sağa.'],
  ['Virajda yolcular söylenmeye başladı. Neden?','Viraja hızlı girdim','Radyo kısık','Hava yağmurlu','Virajı yavaş alacaksın, ayakta yolcu var.']],
 sinav(){const S_=OZG.SOR.map((q,i)=>[Math.random(),i]).sort((a,b)=>a[0]-b[0]).slice(0,5).map(q=>q[1]);OZG.q={S:S_,i:0,d:0};OZG.soru()},
 soru(){const Q=OZG.q,q=OZG.SOR[Q.S[Q.i]],A=[1,2,3].map(k=>[Math.random(),k]).sort((a,b)=>a[0]-b[0]).map(e=>e[1]);OZG.de(`${Q.i+1}. soru: ${q[0]}`,A.map(k=>({ad:q[k],yap:()=>{const ok=k===1;Q.d+=ok?1:0;Q.i++;play(ok?'b_zil':'m_kapi',ok?.3:.2,ok?1.25:.8);OZG.de((ok?['Doğru! ','Aynen öyle. ','Bravo. '][Q.i%3]:'Olmadı. ')+q[4],[{ad:Q.i<5?'Sıradaki soru':'Sonuç ne abi?',yap:()=>Q.i<5?OZG.soru():OZG.sonuc()}],`Sınav • ${Q.d}/${Q.i} doğru`)}})),`Sınav • ${Q.d}/${Q.i} doğru`)},
 sonuc(){const Q=OZG.q;OZG.q=null;if(Q.d<4)return OZG.de(`${Q.d} doğru. Dört lazımdı ama az kalmış. Dersini aldın, bir daha soralım mı?`,[{ad:'Bir daha sor abi',yap:()=>OZG.sinav()},{ad:'Sonra denerim',yap:()=>DLG_.n?DLG_.bitir():DLG_.kapat()}]);
  const K=OZG.K;K.lis=1;K.no=6100+Math.floor(Math.random()*900);K.gun=VIRA.gun;OZG.kaydet();const n=NPC.L.ozgur;if(n){n.s.tan=1;n.ilis(12)}bell();toast('Dolmuşçuluk lisansı alındı','Haritadan durağını seç, dolmuşun orada bekliyor.');OZG.kart(`${Q.d} doğru, helal olsun! Lisansın çıktı. Dolmuş benden, mazotu da benden. Haritadan bir durak seç, aracı oraya yollayayım.`)},
 kart(s){OZG.de(s||'Lisansın bu. Torpidoda dursun, sorarlarsa gösterirsin.',[{ad:'Haritadan durak seç',yap:()=>{DLG_.kapat();OZG.harita()}},{ad:'Sonra',yap:()=>DLG_.n?DLG_.bitir():DLG_.kapat()}]);const K=OZG.K,c=document.createElement('canvas');c.width=680;c.height=400;c.id='ozk';c.setAttribute('role','img');c.setAttribute('aria-label',`Dolmuşçuluk lisansı, numara 61-${K.no}`);const g=c.getContext('2d'),ciz=im=>{const a=g.createLinearGradient(0,0,680,400);a.addColorStop(0,'#f6ead6');a.addColorStop(1,'#e9d3b4');g.fillStyle=a;g.beginPath();g.roundRect(0,0,680,400,26);g.fill();g.save();g.clip();g.fillStyle='#10233f';g.fillRect(0,0,680,82);g.fillStyle='#ff9a56';g.fillRect(0,82,680,7);g.strokeStyle='#10233f14';g.lineWidth=2;for(let i=0;i<26;i++){g.beginPath();for(let x=0;x<=680;x+=14)g.lineTo(x,120+i*13+Math.sin(x*.018+i*.5)*9);g.stroke()}
    g.fillStyle='#fff';g.font='800 34px Archivo,Arial';g.textBaseline='middle';g.fillText('DOLMUŞÇULUK LİSANSI',30,43);g.textAlign='right';g.fillStyle='#ffd34a';g.font='800 30px Archivo,Arial';g.fillText('D',648,43);g.textAlign='left';g.fillStyle='#c8b797';g.fillRect(30,116,186,238);if(im)g.drawImage(im,30,116,186,238);g.strokeStyle='#10233f';g.lineWidth=3;g.strokeRect(30,116,186,238);
    const y=(i,a,b)=>{g.fillStyle='#6d5a40';g.font='600 19px Archivo,Arial';g.fillText(a,246,130+i*60);g.fillStyle='#10233f';g.font='800 27px Archivo,Arial';g.fillText(b,246,157+i*60)};y(0,'Lisans no','61-'+K.no);y(1,'Veriliş',K.gun+'. gün, Trabzon');y(2,'Hatlar','Tüm hatlar');y(3,'Derece',OZG.rutbe());
    g.translate(604,330);g.rotate(-.22);g.scale(.9,.9);g.strokeStyle='#b5323acc';g.fillStyle='#b5323acc';g.lineWidth=4;g.beginPath();g.arc(0,0,52,0,7);g.stroke();g.textAlign='center';g.font='800 17px Archivo,Arial';g.fillText('ONAY',0,-15);g.font='800 19px Archivo,Arial';g.fillText('ÖZGÜR',0,8);g.restore()};ciz();const im=new Image();im.onload=()=>ciz(im);im.src='insan/vesika.webp?v=67';$('dsoz').after(c)},

 /* ---------- haritadan durak ---------- */
 harita(){ATLAS.dol=1;openMap(true)},
 secildi(d,git){ATLAS.dol=0;openMap(false);if(d.hat.length<2)return OZG.basla(d,d.hat[0],git);OZG.ac();const b=q=>DLM.HAT[q[0]],sun=L_=>OZG.de(`${d.n} durağı. Hangi hatta çalışacaksın?`,[...L_.map(q=>({ad:`${q[1]?b(q).ad+' – Meydan':b(q).ad} · ${b(q).u[0]} TL`,yap:()=>{DLG_.kapat();OZG.basla(d,q,git)}})),{ad:'Başka durak seç',yap:()=>{DLG_.kapat();OZG.harita()}}],'Hat seçimi');
  if(d.hat.length>7)OZG.de(`${d.n} durağı. Doğu mu, batı mı?`,[...[['Doğu hatları',0],['Batı hatları',1]].map(([ad,k])=>({ad,yap:()=>sun(d.hat.filter(q=>b(q).b===k))})),{ad:'Başka durak seç',yap:()=>{DLG_.kapat();OZG.harita()}}],'Hat seçimi');else sun(d.hat)},
 /* dolmuşu durağın yanındaki sokağa bırak */
 arac(d){let v=OZG.v;const q=VHC.yerBul(d.p[0],d.p[1],v||{W:1.02,L:5.95},260);if(!q)return null;
  if(!v){v=OZG.v=new Arac({id:'dolmus_oz',tip:'minibus',hep:1,x:q[0],z:q[1],h:q[2],renk:'#f4f4f2',ad:'Dolmuşun',sahip:'ozgur',erisim:'odunc',surK:0,surH:0});VHC.ekle(v)}
  if(VHC.ak===v)return null;v.kutu(0);[v.x,v.z,v.h]=q;v.p=Object.assign(VPH.yeni(v.tip,v.x,v.z,v.h),{kur:0});VPH.suspan(v,.016,v.T);v.p.vy=v.p.vp=v.p.vr=0;v.surK=v.surH=0;v.hasar=0;v.yakit=Math.max(v.yakit,v.T.depo*.8);v.durum='PARKED';v.kutu(1);VHC.etk(v);v.dok=1;VHC.kaydet();
  const w=v.w(v.W+1.5,-1.4);OZG.yr=OZG.bos(w[0],w[2]);const n=NPC.L.ozgur;if(n){n.rt=null;n.plan(true);NPC.st=0}return v},
 yer(){const p=OZG.yr||[0,0],v=OZG.v,t=v||{x:p[0]+1,z:p[1]};return{x:p[0],z:p[1],y:ground(p[0],p[1]),h:Math.atan2(t.x-p[0],-(t.z-p[1]))+(v?2.4:0)}},
 basla(d,q,git){if(DLM.a)DLM.bitir();const v=OZG.arac(d);if(!v)return toast('Durak dolu','Aracı bırakacak yer bulunamadı, başka bir durak seç.');if(!DLM.basla(q[0],q[1],v)){return}
  OZG.K.durak=d.id;OZG.kaydet();if(git||S.z>2e4){const w=v.w(-v.W-1.6,-.6),b=mkBos(w[0],w[2],{r:.4,ar:.7})||[w[0],w[2]];go({id:'dolmus',n:d.n,s:'',p:[b[0],b[1]]});S.x=b[0];S.z=b[1];S.y=ground(S.x,S.z);S.h=Math.atan2(v.x-S.x,-(v.z-S.z));OYN.yerles();toast(d.n+' durağı','Özgür abi bıraktı. Dolmuşun direksiyonuna geç.')}else toast(d.n+' durağı','Dolmuşun orada bekliyor. Sarı oku izle.')},
 /* yüz yüze */
 karsila(n){if(n.id!=='ozgur')return null;if(!OZG.K.lis)return{soz:['Hoş geldin. Dolmuşçu Özgür derler bana, bu duraktaki en eski anahtar bende.','Dolmuşçu olmak istiyorsan önce lisans. Beş soru, dört doğru.'],dug:'Sor abi',son:()=>{OZG.sinav();return true}};if(DLM.a?.v===OZG.v&&!DLM.a.bas&&!OZG.K.gor)return{soz:['İşte araban. Lastiği sağlam, freni yeni.','Direksiyona geç, sarı oku izle. Durakta tam dur, E ile kapıyı aç, para üstünü doğru ver.'],dug:'Eyvallah abi',son:()=>{OZG.K.gor=1;OZG.kaydet();DLG_.kapat('Hayırlı işler!');return true}};return null},
 secenek(n,L_){if(n.id!=='ozgur'||!OZG.K.lis)return;if(!DLM.a)L_.push({ad:'Haritadan durak seç',yap:()=>{DLG_.kapat();OZG.harita()}});L_.push({ad:'Lisansımı göster',yap:()=>OZG.kart()})},
 kisi:()=>[{id:'ozgur',ad:'Özgür Abi',yas:48,mes:'Dolmuşçu',kis:'neşeli',tip:11,ev:'Yenicuma',isy:'Dolmuş durağı',taraf:1,rutin:[{s:[0,24],y:()=>OZG.yer(),is:'sohbet'}]}],
 bitti(p){const K=OZG.K,r=OZG.rutbe();K.sefer++;K.kaz+=p;OZG.kaydet();if(OZG.rutbe()!==r)setTimeout(()=>{bell();toast('Yeni derece: '+OZG.rutbe(),'Özgür abi payını artırdı.')},4200)}
};
