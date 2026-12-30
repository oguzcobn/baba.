// ÜÇ DİYAR — kart ve bölge verisi. Güç = kartın üstünde basılı SALDIRI değeri, bedel = yıldız (Özel Nadir = 6).
// k: A = açılınca, S = sürekli, T = tur sonu, P = pasif
export const EL = {
  su:{n:'Su',c:'#3db8e8',c2:'#c9f4ff'}, doga:{n:'Doğa',c:'#4fce5d',c2:'#e4ffb8'}, ruzgar:{n:'Rüzgâr',c:'#74e3c4',c2:'#effff8'},
  buz:{n:'Buz',c:'#8fd2ff',c2:'#ffffff'}, demir:{n:'Demir',c:'#e08a3c',c2:'#ffd9a0'}, zaman:{n:'Zaman',c:'#35d3bb',c2:'#fff0b0'},
  buhar:{n:'Buhar',c:'#f0a868',c2:'#fff6e8'}, ses:{n:'Ses',c:'#f5c244',c2:'#fff3c0'}, golge:{n:'Gölge',c:'#9b5cff',c2:'#e6ccff'},
  simsek:{n:'Şimşek',c:'#5aa2ff',c2:'#fff7a8'}, ates:{n:'Ateş',c:'#ff6a26',c2:'#ffe08a'}, kozmik:{n:'Kozmik',c:'#b58cff',c2:'#fff'}
};
const C = [];
const c = (art, id, name, cost, pw, el, ab, k, txt) => C.push({ art, id, name, cost, pw, el, ab, k, txt });
c(0,'dalga','Dalga Çırağı',1,40,'su','Dalga Vuruşu','A','Buradaki rastgele bir rakibe 15 hasar verir.');
c(1,'yosun','Yosun Nine',1,40,'doga','Polen Rüzgârı','A','Buradaki diğer kartların +10 güç kazanır.');
c(2,'yel','Yel Flütçüsü',1,40,'ruzgar','Yel Ezgisi','A','Buradaki rastgele bir rakibi başka bir diyara savurur.');
c(3,'penguen','Buz Pengueni',1,35,'buz','Buz Kayışı','T','Yandaki diyara kayar ve +10 güç kazanır.');
c(4,'goblin','Hurda Goblini',1,40,'demir','Hurda Tuzağı','A','Rakibin tarafına −20 güçlü bir Hurda bırakır.');
c(5,'karokcu','Kar Okçusu',2,60,'buz','Buz Oku','A','Buradaki en güçlü rakibe 25 hasar verir.');
c(6,'demirci','Kaya Demircisi',2,65,'demir','Örs Sarsıntısı','A','Elindeki en pahalı karta +25 güç döver.');
c(7,'cark','Çark Nöbetçisi',2,65,'zaman','Sarkaç Kesiği','A','Rakip gelecek tura 1 eksik enerjiyle başlar.');
c(8,'dalgic','Kazan Dalgıcı',2,60,'buhar','Buhar Kancası','A','Başka diyardan bir rakibi buraya çeker, 20 hasar verir.');
c(9,'horon','Horon Reisi',2,65,'su','Karadeniz Fırtınası','S','Buradaki her dostu için +10 güç.');
c(10,'yanki','Yankı Kedisi',3,75,'ses','Akustik Dalga','S','Buradaki diğer kartlarının “Açılınca” etkisi iki kez çalışır.');
c(11,'gokgezgini','Gök Gezgini',3,75,'ruzgar','Girdap Kesiği','A','Diğer iki diyarda birer rakibe 20 hasar verir.');
c(12,'mercansov','Mercan Şövalyesi',3,75,'su','Dalga Kalkanı','S','Bütün kartların yarı hasar alır.');
c(13,'cankesis','Çan Keşişi',3,70,'ses','Tapınak Yankısı','A','Rakibin elindeki bütün kartlara 10 hasar verir.');
c(14,'elf','Yaprak Elfi',3,75,'doga','Orman Dansçısı','A','Sahadaki rastgele iki rakibe 20 hasar verir.');
c(15,'kemence','Yayla Kemençecisi',3,70,'ses','Yayla Horonu','A','Sahadaki diğer bütün kartların +10 güç kazanır.');
c(16,'tilki','Yeşim Tilkisi',4,100,'doga','Yeşim Filizi','A','Buradaki bir rakibin 25 gücünü emer.');
c(17,'maresal','Buhar Mareşali',4,95,'buhar','Basınç Patlaması','A','Buradaki en güçlü rakibe zırh delen 45 hasar verir.');
c(18,'gozcu','Gölge Gözcüsü',4,100,'golge','Gece Pençesi','A','Buradaki en zayıf rakip 50 güç veya altındaysa onu kırar.');
c(19,'yildirim','Yıldırım Kaptanı',4,100,'simsek','Yıldırım Darbesi','A','Her diyarda bir rakibe 15 hasar verir.');
c(20,'kuklaci','Kukla Ustası',4,95,'golge','Gölge İpleri','A','Buradaki en güçlü rakibi dondurur, 20 hasar verir.');
c(21,'ork','Demir Ork',4,100,'demir','Kaya Baltası','A','Buradaki bütün rakiplere zırh delen 20 hasar verir.');
c(22,'kahraman','Şimşek Kahramanı',4,100,'simsek','Süper Şimşek','T','En çok geride olduğun diyara uçar ve +20 güç kazanır.');
c(23,'tepegoz','Tepegöz',4,100,'demir','Kaya Gürzü','A','Buradaki diğer HER karta 30 hasar verir. Seninkilere de.');
c(24,'korsan','Uzay Korsanı',4,95,'simsek','Yıldız Bordası','A','Rakibin destesinden bir kart çalar, çalınan kart +25 güç kazanır.');
c(25,'anka','Anka Kraliçesi',5,130,'ates','Anka Tufanı','A','Buradaki bütün rakiplere 20 hasar verir. Kırılırsa tam güçle yeniden doğar.');
c(26,'bilge','Zaman Bilgesi',5,120,'zaman','Zaman Çarkı','A','Savaş bir tur daha uzar.');
c(27,'aslan','Volkan Aslanı',5,125,'ates','Lav Kükremesi','A','Buradaki en zayıf rakibi kırar.');
c(28,'tulpar','Tulpar Süvarisi',5,130,'ruzgar','Tulpar Kanadı','A','Diğer diyarlardaki kartların +15 güç kazanır.');
c(29,'sahmeran','Şahmeran',5,125,'doga','Kadim Zehir','T','Buradaki bütün rakiplere 15 hasar verir.');
c(30,'bozkurt','Bozkurt',5,130,'buz','Bozkurt Uluması','A','Buraya 30 güçlü iki Kurt çağırır.');
c(31,'ejder','Kozmik Ejder',6,150,'kozmik','Yıldız Patlaması','A','Sahadaki bütün rakiplere 15 hasar verir.');
c(32,'geyik','Gökyüzü Geyiği',6,150,'kozmik','Yaşam Tutulması','A','Bütün kartlarının yarası iyileşir, her biri +5 güç kazanır.');
c(33,'bulutmim','Bulut Mimarı',6,150,'kozmik','Gök Mührü','S','Diğer iki diyarda +40 güç verir.');
c(34,'balina','Gök Balinası',6,150,'kozmik','Bulut Çağlayanı','S','Açılınca +30 güç kazanır. Rakibin bütün “Sürekli” etkilerini susturur.');
c(35,'nebula','Nebula Yaratığı',6,150,'kozmik','Kozmik Yarık','A','Buradaki bütün rakiplere 30 hasar verir.');
c(36,'dalga2','Değirmen Çırağı',1,40,'su','Su Sıçraması','A','Elindeki rastgele bir karta +20 güç verir.');
c(37,'mantar','Mantar Çırağı',1,35,'doga','Spor Bulutu','S','Buradaki rakipler −5 güç.');
c(38,'fener','Fener Bekçisi',1,40,'ates','Kıvılcım Saç','A','Rakibin elindeki bir karta 15 hasar verir.');
c(39,'postaci','Kağıt Postacı',1,40,'ruzgar','Katlı Mektup','A','1 kart çekersin.');
c(40,'cay','Çay Simyacısı',1,35,'doga','Şifalı Dem','A','Sahadaki başka bir dost kart +15 güç kazanır.');
c(41,'canci','Çan Çırağı',1,40,'ruzgar','Rüzgâr Çanı','A','Buradaki bütün rakiplere 10 hasar verir.');
c(42,'kaya','Kaya Muhafızı',2,55,'demir','Kaya Sarsıntısı','S','Buradaki kartların hasar almaz.');
c(43,'buzavci','Buz Avcısı',2,65,'buz','Donmuş Mızrak','A','Buradaki rastgele bir rakibi dondurur, 10 hasar verir.');
c(44,'kum','Kum İzcisi',2,60,'ruzgar','Kum Fırtınası','A','Rakip gelecek tur buraya kart koyamaz.');
c(45,'cam','Cam Üfleyici',2,65,'ates','Erimiş Prizma','T','Buradaki rastgele bir rakibe 10 hasar verir.');
c(46,'porselen','Porselen Şövalye',2,55,'demir','Altın Kırık','P','Hasar almaz; her darbede +25 güç kazanır.');
c(47,'pilot','Fırtına Pilotu',3,70,'ruzgar','Kasırga Dönüşü','A','Buradaki en güçlü rakibi başka bir diyara savurur, 20 hasar verir.');
c(48,'ozan','Melodi Ozanı',3,75,'ses','Yankı Dalgası','S','Buradaki diğer kartların +15 güç.');
c(49,'simya','Simya Ustası',3,75,'doga','Zümrüt İksiri','A','Buradaki bütün rakiplere 20 hasar verir.');
c(50,'sahin','Bulut Şahini',3,75,'ruzgar','Gök Dalışı','A','Buradaki tek kartınsa +50 güç kazanır.');
c(51,'murekkep','Mürekkep Ustası',3,75,'golge','Canlı Fırça','A','Buradaki en güçlü rakibe zırh delen 30 hasar verir.');
c(52,'atesbocegi','Ateş Böceği Avcısı',3,70,'ates','Işık Sürüsü','A','Diğer diyarlara 20 güçlü birer Ateş Böceği gönderir.');
c(53,'gezgin','Şimşek Gezgini',4,85,'simsek','Yıldırım Darbesi','A','Sahadaki rastgele bir rakibe 50 hasar verir.');
c(54,'kedi','Kedi Savaşçı',4,90,'doga','Ruh Kesiği','A','Rakip bu tur buraya kart koyduysa +60 güç kazanır.');
c(55,'maske','Gölge Maskesi',4,95,'golge','Gece Bıçağı','A','Buradaki her rakip için +15 güç kazanır.');
c(56,'dev','Buhar Devi',4,100,'buhar','Buhar Yumruğu','T','+10 güç kazanır. Hasar almaz ve yerinden oynatılamaz.');
c(57,'kaptan','Mercan Kaptanı',4,90,'su','Derinlik Girdabı','A','Rakibin kartları gelecek tur 1 enerji pahalı olur.');
c(58,'kahin','Kristal Kâhini',4,95,'kozmik','Kuvars Yankısı','A','+15 güç kazanır. Rakibin son açılan kartının “Açılınca” etkisini yansıtır.');
c(59,'yanardag','Yanardağ Demircisi',4,100,'ates','Lav Örsü','A','Sahadaki bütün rakiplere 10 hasar verir.');
c(61,'mimar','Zaman Mimarı',5,120,'zaman','Zaman Durağı','A','Rakip gelecek tur en fazla 1 kart oynayabilir. Kendisi +25 güç kazanır.');
c(62,'ay','Ay Dokuyucusu',5,125,'kozmik','Gümüş Rüya','A','Buradaki en güçlü rakibi dondurur; sahadaki dostların +10 güç kazanır.');
c(63,'sultan','Kukla Sultanı',5,130,'golge','Altın İpler','A','Buradaki, 40 güç veya altındaki en güçlü rakibi ele geçirir.');
c(64,'kutup','Kutup Kraliçesi',5,125,'buz','Kutup Şafağı','A','Buradaki dostların +15 güç kazanır. Rakip gelecek tur buraya kart koyamaz.');
c(65,'yildizejder','Yıldız Ejderi',6,150,'kozmik','Yıldız Patlaması','S','Bu diyardaki toplam gücün %20 artar.');
c(66,'agac','Dünya Ağacı Ruhu',6,145,'doga','Yaşam Kökü','A','Sahadaki diğer bütün kartların +20 güç kazanır.');
c(67,'gunes','Güneş Çarkı Koruyucusu',6,150,'kozmik','Ebedi Tutulma','A','Rakip kartların güçlendirmelerini siler; kendisi +25 güç kazanır.');
c(68,'boksor','Kübalı Boksör',3,75,'ates','Havana Aparkatı','A','Buradaki en güçlü rakibe önce 20, sonra 15 hasar verir.');
c(69,'kemal','Erdoğdulu Tabut Kemal',4,95,'golge','Son Durak','A','Buradaki en güçlü rakibe 10 hasar verir. Rakip gelecek tura 1 eksik enerjiyle başlar.');
c(70,'ergun','Avcı Ergün Dede',4,95,'doga','Usta Nişan','A','Buradaki en güçlü rakibin gücünü yarıya indirir (en çok 50).');
c(71,'hezarfen','Hezârfen Ahmed Çelebi',5,125,'ruzgar','Boğaz Süzülüşü','A','Buradaki en güçlü rakibe zırh delen 35 hasar verir. Kendisine gelen ilk darbeden kaçar.');
c(72,'tomris','Tomris Hatun',6,150,'kozmik','Bozkırın Hükmü','A','Sahadaki diğer bütün kartların +10 güç kazanır. Buradaki rakiplere zırh delen 10 hasar verir.');
export const CARDS = C;
export const TOKENS = [
  { art:'hurda', id:'t_hurda', name:'Hurda', cost:0, pw:-20, el:'demir', k:'', ab:'', txt:'Goblinin bıraktığı işe yaramaz yığın.', token:1 },
  { art:'bocek', id:'t_bocek', name:'Ateş Böceği', cost:0, pw:20, el:'ates', k:'', ab:'', txt:'Karanlıkta küçük bir ışık.', token:1 },
  { art:'kurt', id:'t_kurt', name:'Kurt', cost:0, pw:30, el:'buz', k:'', ab:'', txt:'Bozkurt’un çağrısına gelir.', token:1 }
];
export const BY = Object.fromEntries([...C, ...TOKENS].map(x => [x.id, x]));
// Bölgeler: resimleri kartların arka manzaralarından (karaktersiz) gelir
export const LOCS = {
  degirmen:{n:'Değirmen Deresi',art:36,el:'su',txt:'1 ve 2 bedelli kartlar burada +20 güç.'},
  volkan:{n:'Volkan Köprüsü',art:27,el:'ates',txt:'Tur sonunda buradaki her kart 10 hasar alır.'},
  fiyort:{n:'Buzul Fiyordu',art:3,el:'buz',txt:'4. turda buraya kart konulamaz.'},
  orman:{n:'Yeşim Ormanı',art:16,el:'doga',txt:'Buradaki kartlar +15 güç.'},
  saat:{n:'Saat Kulesi',art:26,el:'zaman',txt:'“Açılınca” etkileri burada iki kez çalışır.'},
  catilar:{n:'Gölge Çatıları',art:18,el:'golge',txt:'“Sürekli” etkiler burada çalışmaz.'},
  magara:{n:'Kristal Mağara',art:58,el:'kozmik',txt:'Burada hasar iki katına çıkar.'},
  yayla:{n:'Yayla Şenliği',art:15,el:'ses',txt:'Burada 4 kartı olan taraf +50 güç.'},
  ada:{n:'Gök Adaları',art:11,el:'ruzgar',txt:'Açıldığında iki oyuncu da 1 kart çeker.'},
  sokak:{n:'Fener Sokağı',art:38,el:'ates',txt:'Kartlar burada 1 enerji ucuz.'},
  nebula:{n:'Nebula Kıyısı',art:35,el:'kozmik',txt:'Her tarafın en güçlü kartı burada +40.'},
  atolye:{n:'Cam Atölyesi',art:45,el:'buhar',txt:'4. turdan itibaren kart konulamaz.'},
  gol:{n:'Lotus Gölü',art:51,el:'golge',txt:'Sakin sular. Özel bir kural yok.'}
};
export const START = ['dalga','yosun','penguen','postaci','cay','goblin','karokcu','demirci','horon','kaya','cam','gokgezgini','kemence','ozan','simya','atesbocegi','tilki','yildirim','kahraman','dev','anka','tulpar','bozkurt','ejder'];
export const DECK0 = ['dalga','yosun','postaci','karokcu','horon','ozan','kemence','tilki','dev','bozkurt','anka','ejder'];
