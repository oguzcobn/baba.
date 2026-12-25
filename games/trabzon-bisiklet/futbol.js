'use strict';
/* ==== Futbol sohbeti: Cemil. Olgular 25 Aralık 2026 tarihli haberlere göredir; yorumlar kurgu karakterindir.
   Sezon ilerleyince yalnız FUT.G (olgular) ve ilgili sözler güncellenir. ==== */
const FUT={G:{tarih:'25 Aralık 2026',puan:34,mac:16,g:11,b:1,m:4,lider:'Galatasaray',lp:39},
 geldi:()=>Date.now()>=Date.UTC(2026,11,31,21),
 /* konu: [senin sözün, [[Cemil, senin karşılığın], ...]] */
 K:{
  rich:['Richarlison’u duydun mu?',()=>[
   ['Duymaz mıyım! Paketi elimde unuttum, müşteri kapıda bekliyor, ben telefona bakıyorum. Richarlison bizde!',[['Resmî mi bu, dedikodu mu?',1],['Kaça almışız?',2]]],
   ['Resmî resmî. Tottenham da duyurdu, bizimkiler de. '+(FUT.geldi()?'Ocak başında kadroya katıldı.':'1 Ocak’ta transfer dönemi açılınca katılıyor.')+' Sözleşme 2029’a kadar.',[['Kaça almışız?',2],['Orada oynamıyordu ama?',3]]],
   ['Orası karışık. Biri 8 milyon avro diyor, biri 12. Taksitli, bonuslu işler. Ben kargo ücretini hesaplayamıyorum, onu nasıl hesaplayayım!',[['Orada oynamıyordu ama?',3],['Sence tutar mı?',4]]],
   ['Bu sezon tek maça çıkmış, ağustosta. Sonra kadroya yazmamışlar. Ama geçen sezon ligde 11 gol atmış adam, 29 yaşında. Paslıdır, açılır.',[['Sence tutar mı?',4],['Onuachu ne olacak?',5]]],
   ['Bak ben sana söyleyeyim: hırslı oyuncu Trabzon’da tutar. Bu şehir koşanı sever. İlk golünü atsın, o akşam bütün paketler geç gider.',[['Onuachu ne olacak?',5],['İnşallah dediğin gibi olur.',6]]],
   ['İşte güzel dert o. Biri kafaya çıkar, öbürü seken topu kovalar. Hocanın yerinde olmak istemezdim, ama böyle dertle uyurum.',[['İnşallah dediğin gibi olur.',6]]],
   ['Olacak olacak. Kaçırırsa da söyleniriz, o da bizim hakkımız.',null]]],
  lig:['Ligde durum ne?',()=>[
   ['Devreye üçüncü girdik: 16 maç, 34 puan. Galatasaray 39 ile önde, Beşiktaş 35. Amedspor da 33 ile ensemizde.',[['Fark kapanır mı?',1],['Nerede kaybettik puanları?',2]]],
   ['Beş puan ne ki? Aralık başında fark bire inmişti. İkinci yarı daha 18 maç var, hesap makinesini kaldırma.',[['Nerede kaybettik puanları?',2],['Umudun var yani.',3]]],
   ['Son iki hafta yaktı bizi. Fenerbahçe’ye 3-1, üstüne evde Kocaeli’ye 1-0. Oysa ondan önce üst üste kazanıyorduk.',[['Kocaeli maçını izledin mi?',4],['Umudun var yani.',3]]],
   ['Umut bedava, kargo ücreti de yok. Nisanda yine gel, aynı şeyi konuşuruz.',null],
   ['İzledim de keşke izlemeseydim. Doksan artı beş! Montumu giymiştim, beraberliğe razı olmuştum. Bir de o golü seyrettim.',[['Olur böyle maçlar.',5]]],
   ['Olur da hep son dakikada bize olur. Neyse, ara iyi geldi. Dinlensinler.',null]]],
  salah:['Salah’a ne diyorsun?',()=>[
   ['Ağustosta geldi, hâlâ alışamadım. Her maç gözümü ovuşturuyorum: gerçekten o mu diye.',[['Hakkını veriyor mu?',1],['Fabinho da geldi.',2]]],
   ['Veriyor. İlk gollerini Başakşehir’e attı, iki tane. Kasım başında ligde dokuzu bulmuştu. Atmadığı gün de attırıyor.',[['Fabinho da geldi.',2],['Avrupa nasıl gidiyor?',3]]],
   ['Ha, orta sahanın kilidi. Richarlison’la ikisi Brezilyalı, artık soyunma odasında horonla sambayı karıştırırlar.',[['Avrupa nasıl gidiyor?',3]]],
   ['Konferans Ligi’nde evde Jablonec’i 2-0 yendik. Biri Onuachu’nun kafası, biri Fabinho’nun penaltısı. Avrupa gecesi başka oluyor, sahil bile daha gürültülü.',null]]]},
 ac(n){DLG_.alt=1;DLG_.ben('konus2');n.ilis(n.s.konu.fut?1:5);n.s.konu.fut=(n.s.konu.fut||0)+1;n.yap('konus2',2.4);
  DLG_.soyle(n.id==='umut'?DLG_.sec(n,['Futbol mu? Önce tabloya bak, sonra gel konuş.','Kara Kartal konuşacaksan otur.','Hah, yine ağlamaya mı geldin?'],'fa'):n.s.konu.fut===1?'Futbol mu? Otur o zaman, bu iş ayakta konuşulmaz. Devre arasındayız, haber çok.':DLG_.sec(n,['Yine mi futbol? İyi, zaten başka derdim yok.','Sor bakalım, gündem yoğun.','Gel, anlatacaklarım var.'],'fa'));FUT.konular(n)},
 konular(n){const o=n.s.konu.fo||(n.s.konu.fo={});DLG_.sun([...Object.entries(n.id==='umut'?UMT.FK:FUT.K).map(([k,[ad,f]])=>({ad:ad+(o[k]?' (yine)':''),yap:()=>{o[k]=1;FUT.git(n,f(),0)}})),{ad:'Başka bir şey konuşalım',yap:()=>{DLG_.soyle(n.id==='umut'?'İyi, dersini aldın.':'Olur, o da olur.');DLG_.ana()}}])},
 git(n,q,i){const[s,c]=q[i];DLG_.ben(['konus1','konus3','dinle1'][i%3],1.4);n.yap(['konus1','konus2','konus3'][i%3],2.6);DLG_.soyle(s);if(!c){n.ilis(2);DLG_.sun([{ad:'Başka ne var?',yap:()=>{DLG_.soyle(n.id==='umut'?'Sor lan, çekinme.':'Sor, bende haber bitmez.');FUT.konular(n)}},{ad:'Eyvallah '+n.ad,yap:()=>{DLG_.soyle(n.id==='umut'?'Eyvallah kardeşim.':'Eyvallah. Bordo mavi günler!');DLG_.ana()}}]);return}DLG_.sun(c.map(([ad,j])=>({ad,yap:()=>FUT.git(n,q,j)})))}};
