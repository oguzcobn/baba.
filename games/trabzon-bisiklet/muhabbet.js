'use strict';
/* ==== Dolmuş muhabbeti ====
   Bütün sözler bu oyun için yazıldı; gerçek bir konuşmanın kaydı değildir. Kişi adı, siyaset ve hakaret yok.
   Satır: [konuşan 0/1/2, söz]; konuşan 'S' ise söz şoföre: seçenekler [oyuncunun cevabı, yolcunun karşılığı, memnuniyet farkı]. ko: ne zaman uygun */
const MHB={L:[
 {s:[[0,'Hamsi kaça olmuş duydun mu?'],[1,'Duydum da, duymamış gibi yapayrum.'],[0,'Eskiden kasayla alurduk, şimdi taneyle.'],[1,'Yakında kuyumcudan, gramla alacağız.']]},
 {s:[[0,'Sabah güneş vardı, şemsiyeyi evde bıraktım.'],[1,'Trabzon’da güneşe inanılır mı uşağum?'],[0,'İnandım bir kere, sırılsıklam oldum.']],ko:()=>skyI!==3},
 {s:[[0,'Yine yağayi.'],[1,'Yağsın da, bir gün de yandan yağmasın.'],[2,'Bizim oraya yukardan aşağı yağan yağmur uğramaz.']],ko:()=>skyI===3},
 {s:[[0,'Camı biraz açsak mı?'],[1,'Aç da çocuk üşütsün.'],[0,'Çocuk nerede?'],[1,'Evde. Ama ben de üşürüm.']]},
 {s:[[0,'Akşamki maça bakacak mısın?'],[1,'Bakacağım da doktor heyecan yasak dedi.'],[0,'E ne yapacaksın?'],[1,'Sesi kapatıp bakacağım.']]},
 {s:[[0,'O gol ofsayt değildi.'],[1,'Hangisi?'],[0,'Hiçbiri. Bize gelince hepsi ofsayt.'],[2,'Bu konu açıldıysa ben ineyim.']]},
 {s:[[0,'Alo? Dolmuştayım. DOLMUŞTAYIM!'],[1,'Telefona gerek yok, bağırsan zaten duyarlar.'],[0,'Kapat kapat, geliyorum. Çayı koy.']]},
 {s:[[0,'Nerelisin?'],[1,'Buralıyım.'],[0,'Yok, asıl nerelisin?'],[1,'Yukarı mahalle.'],[0,'Ha, yabancısın yani.']]},
 {s:[[0,'Kimlerdensin sen?'],[1,'Tanımazsınız.'],[0,'Ben mi tanımam? Deden balıkçı mıydı?'],[1,'Evet!'],[0,'Bak gördün mü. Bana borcu vardı.']]},
 {s:[[0,'Bu yokuşta ayağımı frene basıyorum, sen de basıyor musun?'],[1,'Ben besmele çekiyorum.'],[2,'Ben gözümü kapatıyorum, daha rahat.']]},
 {s:[[0,'Karalahana koydum ocağa.'],[1,'Altını kıstın mı?'],[0,'...'],[1,'Kaptan, müsait bir yerde yolcuyu indir!']]},
 {s:[[0,'Oğlan İstanbul’a gitti.'],[1,'Alıştı mı?'],[0,'Alıştı da ekmeği beğenmiyor. Her hafta otobüsle ekmek yolluyorum.'],[1,'Tereyağını unutma, küser.']]},
 {s:[[0,'Dolmuş boşaldı, şöyle yayılalım.'],[1,'Yayılma, ileriki durakta üç kişi var.'],[0,'Nereden biliyorsun?'],[1,'Hep var.']]},
 {s:[[0,'Vizeler nasıl geçti?'],[1,'Geçti hocam. Üstümden geçti.'],[0,'Finalde toparlarsın.'],[1,'Bütün dönem aynı cümleyle yaşıyorum.']],ko:()=>/ktu|tip/.test(DLM.a?.hat)},
 {s:[[0,'Dersi kaçırdım, sekizde başlıyordu.'],[1,'Saat kaç şimdi?'],[0,'Boş ver, yarına yetişiyorum.']],ko:()=>/ktu|tip/.test(DLM.a?.hat)},
 {s:[[0,'Boztepe’de çay içelim mi?'],[1,'Manzarası güzel de semaver bitince kalkılmıyor.'],[0,'Kalkma zaten, akşam ışıkları seyrederiz.']],ko:()=>DLM.a?.hat==='boztepe'},
 {s:[[0,'Hastaneye mi?'],[1,'Kontrole. Dizim var.'],[0,'Benim de var, iki tane.'],[1,'Yokuşta oturunca herkesin dizi var.']],ko:()=>/boztepe|tip/.test(DLM.a?.hat)},
 {s:[[0,'Tesislerin önünden geçince camdan bakarım hep.'],[1,'Gördün mü birini?'],[0,'Bir kere bahçıvanı gördüm. İmza istedim.']],ko:()=>/tesis|ktu/.test(DLM.a?.hat)},
 {s:[[0,'Eskiden buralar hep fındıktı.'],[1,'Senin eskin ne zaman amca?'],[0,'Geçen sene.']],ko:()=>/besirli|yesiltepe|cukur|camlik/.test(DLM.a?.hat)},
 {s:[[0,'Erdoğdu’ya çıkmak kolay, inmek zor.'],[1,'Tersi değil mi o?'],[0,'Sen fren balatasını sor bir de.']],ko:()=>/erdogdu|camlik|yesiltepe/.test(DLM.a?.hat)},
 {s:[[0,'Pazardan ne aldın?'],[1,'Peynir, tereyağı, bir de laf.'],[0,'Lafı ne yaptın?'],[1,'Daha çantada, eve gidince söyleyeceğim.']],ko:()=>DLM.a?.H?.b===1},
 {s:[[0,'Kuymağı kaşıkla yiyorlarmış.'],[1,'Kim?'],[0,'Dışarıda.'],[1,'Allah ıslah etsin.']]},
 {s:[[0,'Kemençe sesi geliyor.'],[1,'Telefonum o, yengen arıyor.'],[0,'Açsana.'],[1,'Horon bitsin öyle açacağım.']]},
 {s:[[0,'Şu arkadaki bizi dinliyor.'],[2,'Dinlemiyorum. Ama ikinci anlattığın yanlış.']]},
 {s:[[0,'Yaylaya çıktınız mı bu sene?'],[1,'Çıktık. Sis vardı, yaylayı görmeden indik.'],[0,'Güzel miydi?'],[1,'Çok güzeldi, sisi pek temizdi.']]},
 {s:[[0,'Yer verir misin evladım?'],[1,'Teyze zaten oturuyorsun.'],[0,'Cam kenarını diyorum.']]},
 {s:[[0,'Geç oldu, bu saatte çocuklar uyumuştur.'],[1,'Uyumamıştır, dolmuşun sesini bekler onlar.'],[0,'Bir simit alaydım bari.']],ko:()=>SAAT.t>20||SAAT.t<4},
 {s:[[0,'Sabahın köründe nereye böyle?'],[1,'İşe. Sen?'],[0,'Ben emekliyim, alışkanlık. Biner dönerim.']],ko:()=>SAAT.t>5&&SAAT.t<9},
 {s:[[0,'Kaptan, maç ne olur bu hafta?'],['S',[['Rahat alırız.','Ağzından bal damlasın kaptan!',2],['Zor maç.','Zor da, biz zoru severiz.',1],['Futboldan anlamam.','Kaptan sen Trabzon’da mı oturuyorsun?',-1]]]]},
 {s:[[0,'Kaptan, radyoyu az açsan?'],['S',[['Tabii, aç bakalım.','Eyvallah. Bir de türkü çıksa...',2],['Radyo bozuk.','Olsun, ben söylerim o zaman.',1],['Yoldayım, sonra.','Peki kaptan, yola bak sen.',0]]]]},
 {s:[[0,'Kaptan, yeni misin bu hatta?'],['S',[['İlk günlerim.','Belli, daha yavaş gidiyorsun. Güzel.',1],['Dursun Usta’dan devraldım.','Dursun’un selamı varsa başım üstüne!',2],['Yolu sen mi göstereceksin?','Tövbe estağfurullah, bir şey demedim.',-2]]]]},
 {s:[[0,'Kaptan, trafik niye böyle?'],['S',[['Herkes aynı anda acıktı.','Doğru, benim de kazındı içim.',2],['Işıklar uzun.','Işıklar değil, sabır kısa.',1],['İn yürü istersen.','Aşk olsun kaptan.',-3]]]]},
 {s:[[0,'Kaptan, yetişir miyim beş dakikaya?'],['S',[['Yetişiriz inşallah.','İnşallah dedin, demek yetişemiyoruz.',1],['Acele etme, sağlam gidelim.','Haklısın, geç olsun güç olmasın.',2],['Tutun o zaman!','Yok yok, vazgeçtim, acelem yok!',-1]]]]},
 {s:[[0,'Kaptan, bozuk yoksa sonra verirsin.'],['S',[['Bozuk var, merak etme.','Bozuk veren şoför, nesli tükenmişti.',2],['Sağ ol, hesabını bilirim.','Biliriz biz seni kaptan.',1]]]]},
 {s:[[0,'Bizim köyde üç kişiyiz, dört fikir var.'],[1,'Dördüncü kimin?'],[0,'Ortak.']]},
 {s:[[0,'Limon var mı çantada?'],[1,'Ne yapacaksın?'],[0,'Midem bulandı, virajdan.'],[2,'Kaptan, duydun mu, virajdan diyor!']]},
 {s:[[0,'Bu durakta her gün aynı kedi bekliyor.'],[1,'Biniyor mu?'],[0,'Yok, öğrenci kartı yok.']]},
 {s:[[0,'Komşu evi boyatmış, mavi.'],[1,'E güzel.'],[0,'Bizim maviden bir ton açık. Kasıtlı.']]}],
 son:[],t:9,k:null,
 /* altyazı: hangi kamerada olursan ol okunur; her konuşanın rengi ayrı */
 R:['#ffe08a','#a8dcff','#c9f2b0','#ffffff'],
 yaz(s,T=3,r=0,kim=''){let e=$('dalt');if(!e){e=document.createElement('div');e.id='dalt';e.setAttribute('aria-live','polite');$('hud').append(e);const st=document.createElement('style');st.textContent='#dalt{position:absolute;left:50%;bottom:calc(196px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:min(84vw,560px);text-align:center;font:600 16px/1.35 system-ui,sans-serif;text-shadow:0 1px 3px #000,0 0 10px #000c;pointer-events:none;transition:opacity .2s;text-wrap:balance}#dalt.off{opacity:0}@media(hover:none) and (orientation:portrait),(pointer:coarse) and (orientation:portrait){#dalt{bottom:calc(410px + env(safe-area-inset-bottom));font-size:15px}}@media (max-height:520px){#dalt{bottom:auto;top:calc(74px + env(safe-area-inset-top))}}#hud.konusma #dalt{display:none}';document.head.append(st)}e.textContent=(kim?kim+': ':'')+s;e.style.color=MHB.R[r];e.classList.remove('off');MHB.at=T},
 de(n,s,T){const k=MHB.k?.K.indexOf(n)??0;MHB.yaz(s,T,clamp(k,0,2))},
 basla(q){const A=DLM.a,Y=A.Yc.filter(n=>n.kol&&!n.cik&&!n.istek),L_=q.s,say=Math.max(...L_.map(a=>a[0]==='S'?0:a[0]))+1;if(Y.length<say)return false;const K=[];while(K.length<say){const n=Y.splice(Math.random()*Y.length|0,1)[0];K.push(n)}MHB.k={q,K,i:0,t:.2,sor:null};return true},
 sec(){const A=DLM.a,U=MHB.L.map((q,i)=>[q,i]).filter(([q,i])=>!MHB.son.includes(i)&&(!q.ko||q.ko()));/* hatta, havaya, saate özel olanlar öne */const oz=U.filter(e=>e[0].ko),H=oz.length&&Math.random()<.45?oz:U;for(let d=0;d<8&&H.length;d++){const e=H[Math.random()*H.length|0];if(MHB.basla(e[0])){MHB.son.push(e[1]);if(MHB.son.length>22)MHB.son.shift();return}}},
 sus(){MHB.k=null;MHB.t=12},
 cevap(a){const k=MHB.k,A=DLM.a;if(!k?.sor)return;k.sor=null;k.t=2.4;MHB.yaz(a[0],2.3,3,'Sen');k.son=a[1];A.puan=clamp(A.puan+a[2],0,100);k.i++},
 /* sürücünün cevap seçenekleri */
 simdi(){const k=MHB.k;return k?.sor?k.sor.map(a=>({ad:a[0],yap:()=>MHB.cevap(a)})):null},
 tik(dt){if(MHB.at>0&&(MHB.at-=dt)<=0)$('dalt').classList.add('off');const A=DLM.a;if(!A||A.is!=='dolmus'||!A.bas||A.bit||VHC.ak!==A.v){MHB.k=null;return}const k=MHB.k,mes=A.Q.length||A.v.surH||A.Yc.some(n=>n.istek);
  if(!k){if(!mes&&A.Yc.length&&(MHB.t-=dt)<0){MHB.sec();MHB.t=MHB.k?9+Math.random()*12:4}return}
  if(k.K.some(n=>!A.Yc.includes(n))){MHB.sus();return}if(mes&&!k.sor){k.t=Math.max(k.t,.8);return}
  if((k.t-=dt)>0)return;if(k.sor){/* cevap gelmedi */k.sor=null;k.son=['Kaptan yola dalmış, neyse.','Neyse, yola bak sen.'][A.k%2];k.i++}
  if(k.son){const s=k.son;k.son=null;MHB.de(k.K[0],s,3.2);k.t=3.2;return}
  const a=k.q.s[k.i];if(!a){MHB.k=null;return}if(a[0]==='S'){k.sor=a[1];k.t=9;MHB.at=9;return}const T=clamp(1.3+a[1].length*.052,1.9,4.4);MHB.de(k.K[a[0]],a[1],T+.4);k.i++;k.t=T}};
