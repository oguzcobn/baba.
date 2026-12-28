# Bisikletle Trabzon: proje durumu
- index.html (arayüz), data.js (OSM kaynaklı yol/bina/kıyı/yükselti), world.js (arazi, yollar, binalar), landmarks.js (yapılar), app.js (sürüş, kamera, harita).
- Veri: OpenTopoMap z16 görüntülerinden çıkarıldı (22 Aralık 2026). 1.821 yol parçası, 329 km; 15.936 bina parçası. Lisans: ODbL / CC-BY-SA, atıf sayfada.
- Temsilî: bina kat sayısı ve cephesi, mahalle camileri, sur ayrıntısı. Tüneller yok.
- Sıradaki fikir: ham .osm dosyasıyla kopuk sokakları ve sokak adlarını tamamlamak.
- 22 Aralık: Meydan, eski belediye, İskenderpaşa Camii ve Uzun Sokak açık lisanslı fotoğraflara göre yenilendi. Tek tek bina eşleşmesi yaklaşık. Panoramax'ta Tabakhane çevresinde sokak görüntüsü dizisi var (koleksiyon c838537f, Robot8A).
- 22 Aralık: Ortahisar Fatih Camii, Tabakhane Camii, Zağnos Vadisi Parkı, viyadük, surlar ve İç Kale fotoğraflara göre yenilendi. Damga sayısı 16. Sırada: Ayasofya, Boztepe, Kunduracılar.
- 22 Aralık: Ayasofya ve Atatürk Köşkü fotoğraflara göre baştan modellendi. Sırada: Boztepe, Kunduracılar, Gülbahar Hatun.
- 22 Aralık: Gülbahar Hatun, Bedesten + çarşı tezgâhları, Kızlar Manastırı, Ahi Evren Dede Camii fotoğraflara göre. Damga 18. Boztepe çay bahçesi için fotoğraf yok, temsilî. Sırada: Ganita/liman, stadyum, KTÜ.
- 22 Aralık: Papara Park ve Akyazı kompleksi: membran kabuk, iki kat tribün, platform (rampa: batı yanı), güney tünelinden sahaya giriş, 7 antrenman sahası, tesisler, otoparklar. DK[] = binilebilir üst kotlar.
- 22 Aralık: ses sistemi sound.js + ses/*.mp3 (snd/mk.py üretir). mix() = yere göre karışım; bisiklet: ses/b_*.mp3 gerçek kayıt (snd/mkbike.py).
- 22 Aralık: Ganita/Güzelhisar kayalığı (GZP, GZY), liman (PORT, PQY), mendirek (MEND) fotoğraf ve haritaya göre. Erdoğdu: ERS = elle çizilen 56 sokak, ERB = çatı ayrıntısı alan binalar; cephe/dükkân temsilî.
- 22 Aralık: fitBox/roadGap binaları yol+kaldırım dışına alır; buildSide = yaklaşınca kurulan kaldırım, bordür, yaya geçidi; asphalt()/paving() dokuları; wetRoads yağmurda ıslak yol.
- 22 Aralık: sürücü = Rocketbox Male_Adult_10 (MIT), insan.js: loadMan + poseMan (ters kinematik); dönüştürücü /home/claude/rb/exp.py. Yayalar hâlâ geometrik.
- 22 Aralık: dünya batıya 1,5 km genişledi (GX=-11300, NX=760; osm/mosaic2, extract2, merge). Yıldızlı: YRS yolları, ZP = nokta karesi, YZ0 merkez, DET = uzaklığa göre gizlenen ayrıntı. Kullanıcının verdiği nokta 41.0030887,39.6139973; ayrıntı için kullanıcı fotoğrafı bekleniyor.
- Foto-gerçekçi aşama: isik.js (malzemeler MKIND, 2 kademeli gölge, son işlem Son, ağaç/insan görüntü atlasları), foto/ (CC0 dokular, 2-4 MB). Üreticiler /home/claude/bake (bake.html, yaya.html, mk*.py). Kalite kademesi kalite(0-4), düğme tGfx.
- Kanuni İlköğretim Okulu: okL/okW yerel çerçeve, inOk alan, landmarks.js'te blok; cephe temsilî, fotoğraf bekleniyor.
- Tevfik Serdar A.L.: tsL/tsW çerçeve, TSP sınır, TSY düz platform, kind 'mozaik'; cephe okul sitesi fotoğrafına bakılarak, kat sayısı tahmin.
- Yıldızlı TOKİ: TOKI/TKC/PLT (YL lise, RST restoran, CO1-CO2 çay ocağı), YTR iç yollar, tokiKur() [world.js]; ayrıntılar landmarks.js "Yıldızlı Anadolu Lisesi, TOKİ" bölümü; park araçları parkKur(), gece ışığı ICM [app.js]. Yerler OSM; cephe, kat, renk, çay ocağı yeri temsilî.
- Sera Gölü: sera.js (vadi yükseltisi, Terrain Tiles z14), world.js 'Sera Gölü' bölümü (GOL kıyı çokgeni, GRY yollar, ince ızgara SF 6,25 m, golD göle uzaklık, ISK iskele, GYP yapılar), gol.js (orman, evler, su+yansıma, tesisler, tekneler, kazlar; golTik). LY=93,2 m. Kıyı yolu çizgisi, adacıklar, evler, binalar temsilî.

- Deniz (deniz.js): Gerstner dalga + FFT ayrıntı dokusu, akıntı, kıyı kırılması, dere bulanıklığı; 6 seyreden + 5 demirli yük gemisi, römorkör, gırgırlar (ağ çeviren), takalar, sandallar, bağlı tekneler, martılar. isik.js gokL (mip) eklendi. BABA.'ya henüz aktarılmadı.

- Yaya/trafik: doğuş çevredeki yolların tümüne uzunluk×ağırlıkla dağıtılıyor (havuz/agr/spawn), en az 9 m yaya / 17 m araç aralığı; kavşakta yol değiştirme, takip mesafesi, kavşakta yol verme. Sayılar 180/104/24 (telefon 95/52/14). BABA.'ya aktarılmadı.

- Erdoğdu kavşağı (KP/K, world.js): OSM z19'dan yeniden çizilen yollar; IPO=İsmetpaşa İlkokulu, LSE=Erdoğdu Lisesi, ANO=1911 mektep, UG/ugY=üst geçit katı (yalnız y verilince), okulB/giris/cit/saha ortak okul yapıcıları (landmarks.js). Kat/cephe temsilî. BABA.'ya aktarılmadı.

- Yol temizliği: KUT (world.js) = yolun çevresinden dolaştığı sabit yapılar; okul çitleri yol+kaldırım dışına itilir; bahçe duvarı, tezgâh, liman eşyası roadGap ile denetlenir; park etmiş dolmuşlar kaldırıldı. Denetim betikleri: t/aud.js (çarpışma kutuları), t/aud2.js (görünen geometri).

- Meydan (MP/ZQ/DP/LPX pikselleri, yolKes): merkez sokakları OSM z19'dan yeniden çizildi, Uzun Sokak doğru yönde. OZ = özel binaların son yeri (PHOTO 6. alan); yuz()/vitrin()/sinema() cephe yapıcıları. KAL=Kanuni Anadolu Lisesi, HSA=halı saha, inMey=meydan taş döşemesi. İşletme adları düz yazı, logo yok. BABA.'ya aktarılmadı.

- Moloz Kadınlar Pazarı: MZ/MK pikselleri, KPZ düz zemin (içinde sürülür), KPW(z) yarı genişlik, PSUR sur duvarı. İç mekân THREE.LOD ile uzakta gizlenir; satıcılar yayalar() resimleri (iY.z=3 duruş). BABA.'ya aktarılmadı.

- Hanife Hatun Camii: HNP (yk=yükseltilmiş zemin, arazi kazılmaz), HNR merdiven rampaları hnY() ile sürülür; avluya girilir, harim kapısı kapalı çarpışma. ISI() = gece aydınlanan köşe renkli malzeme. BABA.'ya aktarılmadı.

- Düzeltme turu: yol uçları OSM.roads üzerinde en yakın yola bağlanıyor (merkez 16 m, diğer 6 m); inCEN = çimensiz merkez zemini; Uzun Sokak telleri binaya/direğe bağlı; havada kalan yapılar t/a2.js ile taranıp taş temel listesi landmarks.js'e yazıldı (arazi/yol değişirse yeniden tara).

- araba.js: ARC gövde ölçüleri, arabaGeo/arabaDoku (kesit örgü + tuval doku), filo() tür başına InstancedMesh (o.M), iS=tekerlek dönüşü. 3B yayalar: insan/y0-11.json+webp (bake/av.py + av.html üretir), kemik matrisleri dokuda (24 kare), adamKoy() yakındakileri çizer, uzaktakiler yaya.webp (6x2 kişi, 8 yön x 8 adım). Star Konutları STK, Çoban Ev CBE (sahibinin fotoğrafı); Y1-Y5 = Yıldızlı OSM z17 pikselleri. BABA.'ya aktarılmadı.

- Uzak görünüm (foto1.py, gok4k.py): yapi()=bina yoğunluğu, ormn()=orman yoğunluğu (aF özniteliği zemin gölgelendiricisine gider), ~240 bin ağaç; catiEsya()/catiKur() çatı eşyası (C.cat); sun2 gölge alanı uçuşta 1750 m'ye büyür (S2.q); harita dışı tepeler buildWorld içinde; ufuk dağları skyM içinde; son geçişte keskinleştirme ve kontrast. Görüntü: yüksek = en az 1,5 kat piksel. BABA.'ya aktarılmadı.

- Yol düzeltme (yolduz.py): YEK bloğu yarım yolları birleştirir (yasak() bölgeleri hariç); ince arazi FT/FH (8,33 m) yol çevresinde, yol kotu r.y boyuna yumuşak, kavşaklarda ortak; hAt ince hücreyi kendisi seçer. Denetim: t/n1.js (dalga, bileşen), t/n3.js (açık cadde uçları).

- Ses (snd/yumusak.py): tüm kayıtlar kaynaktan yeniden, tizi kısılmış; muzik.mp3 48 sn açılış ezgisi; AudioContext latencyHint playback; SES_K çevre düzeyleri; dosyalar ?v=2.

- 2026 turu (yer26.py, isik2.py, duz26.py, acilis.py): Yat Limanı (YDK/YRH/YDS çokgenleri, inYat, YATY; SD yeniden tanımlı), Trabzonspor tesisleri (TES), Çömlekçi (CM1, CM2), Uzun Sokak 2026 döşemesi ('uzun' dokusu) ve sarı yapı. Binalar yoldan kaldırım+0,6 m geride; adacık binaları yok. Araçlar yol ucunda eğriyle döner (ucPay/donus/egriGit), denetim t/tr.js.
- Işık: SKY[4] Alacakaranlık açılış ışığı (foto/gok_alaca.jpg, bake/alaca.py). Yansıma: Son.mR/mS ekran uzayı, malzeme alfasında 1-yansıtma (G_.ssa, G_.parl); kalite k<2 iken açık.
- Açılış: video/hero.mp4 (hero/cek.py, pre.js, plan.json) #hv; kemençe ezgisi snd/kemence.py; sesler ?v=3.

- Yol birleşimleri (yol24.py, b, c): YO yüzey kotları; yoy()/kavG() yaya yolunu taşıt yolunda alta indirir, köşe yuvarlar; dolgu() taş zemin (merk() içinde yol kenarı, dışarıda kavşak köşesi, MAT.swd); kaldırım uçları rampalı; Meydan parkı döşemesi MPK çokgeni.
- 24 Aralık ikinci tur (yol24d.py): Kunduracılar tek yol (KNE), dolgu kenarı yola eşit uzaklıkta kesilir, KUT ve cami/TOKİ kaydırmalarıyla yola taşan yapı kalmadı (t/k2.js ile denetlenir).
- 24 Aralık üçüncü tur (sumela.js, bake/sumela*.py): Sümela ayrı bölge (SUZ=30000 z kayması, SUB=900 kot), ilk gidişte suKur() ile kurulur; patika SUPS, avlu SUA dışına çıkılmaz (suSin). Aya Varvara (SUW), sis. Yeni malzemeler: kayalik, moloz (MAT.mol), kesme (MAT.kes: Ayasofya, Ortahisar, Gülbahar), KRM kiremit. Kızlar Manastırı onarılmış hâliyle yeniden kuruldu. Kaynak: Commons fotoğrafları ve 'Show Me Turkiye - Trabzon' filmi (yalnız bakıldı). Sırada olabilecekler: Vazelon, Ortamahalle, Uzungöl.
- 24 Aralık dördüncü tur (kampus.js): KTÜ Kanuni Kampüsü (KMA), Trabzon Üniversitesi Fatih Kampüsü (KMB): izler OSM z17 karesinden okunan piksel koordinatı (KMY; kalan OSM kutuları KMR), kmTex cephe dokuları, KMF sahalar (plat), KMZ tuğla meydan, kapılar, uçak. kmDuzelt() yola taşanı içeri alır. Erdoğdu Tahtalı Camii: tahtaliKur(), TCM. t/k2.js = 1 (minare kaldırımda). Durak sayısı 50.
- 24 Aralık, yol turu 5: Çömlekçi podyumu yol koridorundan çekildi; köprü uçları (Tabakhane, Zağnos, Yavuz Selim) güverteye bağlandı; liman Devlet yolu rıhtımdan ayrıldı; kendine kapanan yollar ikiye bölünür; eğim sınırlayıcı sabit noktalar arasında doğrusal; `yolAlt` asfalt altındaki toprağı görüntüde indirir. BABA. v6 ile canlıda.
- 24 Aralık: Çoban Ev bahçesi (cobanev.js, insan/ev.json, insan/kus.webp): yem serpen/tırmıklayan/ot yolan adam, tavuklar+horoz, balkonda eşi ve turuncu kedi; go(coban) bahçeye indirir. Pozlar /home/claude/rb/ev/ev.html+ev.py, kedi kedi.py ile üretilir. BABA. v7 ile canlıda.
- 25 Aralık: `boztepe.js`: Radisson Blu (RDS), Yavuz Selim Kemik Hastanesi (KMH), Boztepe Çay Bahçesi + seyir yolu (CBH, BZN), Ahi Evren Dede Camii gerçek yerinde ve zeminde (AEV). Yer/iz OSM; cephe fotoğraflara bakılarak elle. go() bu duraklarda yapının önüne indirir (app.js IN). BABA.: henüz alınmadı.
- 25 Aralık, yol turu 6: TES sahaları/çitleri/direkleri yoldan ve kaldırımdan çekildi (SA yerel ölçü), tesis içi boyalı yollar gerçek yola çevrildi ('Tesis Yolu'), Özyazıcı Caddesi'nin 39 m'lik boşluğu kapandı, üst üste binen iki ara sokak silindi. Çıkmaz uçlar: world.js buildWorld 'geniş dönüş cebi' bloğu (geniş cep / yarım daire / düz bordür, r.ceb), az farkla kavuşmayan uçlar tan hesabından önce uzatılır. BABA.: henüz alınmadı.
- 25 Aralık, Sümela onarımı: patika gerçek basamaklı (dort/yz yüzey toplayıcı), kesintisiz korkuluk + istinat duvarı, su kemeri tek duvarda 7 göz, avlu kenarları toprağa iner; SUG geometrisi SUZ merkezli (gölge/kabartma noktalanması giderildi); isik.js: kayalik kabartması yumuşak mip, zemin dik yamaçta kaya dokusu. BABA.: henüz alınmadı (isik.js de kopyalanacak, yaya.webp?v=2 eki korunmalı).
- 25 Aralık, Sümela 2: kapıyla kaya arasındaki boşluk dolduruldu, merdivenin kaya yanına da korkuluk (Sg döngüsü), mutfak kapısı basamak kotunda (y 1.25), kaya kaidesinin düz kesik üstü eğimli.
- Sümela lambaları patikanın dışına alındı.
- 25 Aralık, 14 yeni yer (sehir.js; sıra: boztepe.js'ten sonra, world.js'ten önce): SHP.* OSM kare pikseli→metre, shPlat() düzlükler, SHQ yasak alanlar (shIn→FREE), SHYOL eksik yollar (Şenol Güneş, İnönü, Deva, Sağlık, Forum), ortu() araziye serilen boyalı zemin, blok() pencere dizili bina (InstancedMesh), shIN() durağa iniş. Yerler: Atapark, Rubenis, Forum, Bahçecik Mezarlığı, Erdoğdu Bey Camii, Botanik, Ahi Evren hastanesi, Numune, Fatih Devlet, Medical Park, Avni Aker Millet Bahçesi, Yavuz Selim Sahası (tribün 1.012, saha 45x90: haber), Ayasofya kavşağı, çocuk parkı. Gülbahar Hatun Camii gerçek yerine (-1213,177) taşındı. Durak 66. BABA.: henüz alınmadı (index.html'de yeni betik var).
- 25 Aralık, sokak.js (sehir.js'ten sonra, world.js'ten önce): Çoban Ev sapağı, İpek Sokak × Köseoğlu, Arkadaş Çay Evi, Akçaabat Rahman Camii (rhIn/rhH/rhSD: ana ızgaranın batısında x<-12600 ayrı bölge; hAt ve inland oraya yönlenir, yolları SHYOL'da, rhMini küçük haritası app.js'te). dizi() cepheyi ana yola göre hizalar, yan sokağı ayrı ölçer. PRK [x,y,z,açı,renk?,tip?]. SHQ.aya Ayasofya kavşağı çokgeni. BABA.: sokak.js + index.html satırı da kopyalanacak.

## AŞAMA 00 & 01 — bisikletten bağımsız karakter (25 Aralık 2026)
Yedek: /home/claude/yedek_asama00 (bu aşamadan önceki tam kopya).
**Yeni dosyalar** (sıra: cobanev.js → animation.js → player.js → interaction.js → app.js)
- `animation.js` / ANI: `insan/hareket.json` (Rocketbox dur, yürü, hızlı yürü, koş, depar; 52 kemik), faz eşli karışım, iki kemikli ters kinematik, ayağı zemine oturtma, zıplama ve inme/binme pozları.
- `player.js` / OYN + DRM: durum makinesi BISIKLET→FREN→INIS→BEKLE/YURU/KOS/DEPAR/ZIPLA/DUS/KONMA→YAKLAS→BINIS→BISIKLET; fizik, çarpışma, yaya kamerası (3 mod), bırakılan bisiklet (OYN.bis).
- `interaction.js` / ETK: E, Shift, boşluk; dokunmatik çubuk, Koş, Zıpla, İn/Bin düğmesi.
**Değişenler**: app.js — place/go/fly başında OYN.sifirla(); frame() ride yerine OYN.guncelle(); camera() yayada OYN.kamera(); boşluk yayada zıplar; hız göstergesi; küçük haritada bisiklet noktası. index.html — düğmeler, stil, yardım. insan.js, world.js, ses, trafik, deniz, Sümela dosyalarına dokunulmadı.
**Kurallar**: S.mode 'ride' = oyuncu yerde (bisikletli ya da yaya); S.x/S.y/S.z her zaman oyuncudur; yayayken S.v=0. Yeni sistem yaya mı diye OYN.yaya() ile sorsun.
**Tarayıcıda test edildi** (başsız Chromium, 1100×700 ve 390×780): 33 davranış kontrolü — sürüş, fren+inme, iki yandan binme, bisikletin yerinde kalması, yürüme 1,7 / koşma 3,6 / depar 6,2 m/sn, zıplama 0,8 m, 8 durakta 24 yürüyüşte duvara girme yok, denize yürüyememe, üst geçit merdiveni, düşme, harita/uçuş geçişi, Sümela ve Rahman Camii, otomatik sürüş, trafik, dokunmatik. Yaya hesabı kare başına yaklaşık 0,16 ms.
**Doğrulanmadı**: gerçek telefon ve tablet, gerçek ekran kartında akıcılık, Safari/Firefox, oyun kolu yok.
**Eksik / sınır**: ayak sesi yok; zıplayarak duvar ve bank üstüne çıkılmaz (kutuların üstü yürünebilir değil); zıplama, inme ve binme gerçek kayıt değil; arabalar yola bırakılan bisiklet için durmaz; harita geçişi ve uçuş bisikleti yanında getirir; bina içleri yok.

- 25 Aralık, yol turu 7: ikiye bölünmüş 20 dolayında kavşak world.js 'ikiye bölünmüş kavşak' bloğunda kavisle birleştirildi (KVS listesi), yan sokaklar yeni gövdeye uzatıldı. buildSide: kendi üstünden kıvrılan yolda asfalta binen kaldırım kesilir (ust()), sonda tüm parçalar roadGap ile süzülür. Yedek: /home/claude/yedek_yol7.

- 25 Aralık, gökyüzü: 2K'dan büyütülmüş panoramalar yerine Poly Haven'ın aynı gökyüzlerinin gerçek 8K/4K asılları (CC0, GitHub aynalarından; 2K ile benzerlik 1.0 doğrulandı). foto/gok_*_8k.jpg bilgisayar, foto/gok_*.jpg telefon (4096). Kaynak betik: /home/claude/gok8/yap.py. Kullanılmayan gökyüzü ekran kartı belleğinden atılır.

## AŞAMA 02 — etkileşim, NPC, diyalog, görev (25 Aralık 2026)
Yedek: /home/claude/yedek_asama01. Belgeler: CHANGELOG, BUG_TRACKER, TEST_REPORT, ROADMAP, TECHNICAL_DEBT.
**Betik sırası**: … animation → player → interaction → ust → mekan → npc → dialogue → gorev → app.
- `ETK` (interaction.js): ETK.ekle({id,tur,ad,p,m,yf,yo,kosul,ey:[{ad,kosul,yap}],uz,pay,on}); ETK.simdi() = o anki E/Q/R işleri.
- `MEK`/`CAY`/`FRZ` (mekan.js): MKN.T çay evinin yerel ekseni (sokak.js caye); MKZ (sokak.js) kapalı ve yükseltilmiş alanların zemini, ground() önce buna bakar. MEK.sand oturulan yerler. caySoyle() sipariş, GRV.servis() Hasan'ın yürüyüşü.
- `NPC`/`Kisi` (npc.js): iskelet insan/iskelet.json, pozlar ANI ile (ANI.R etkin iskelet). NPC.saat() gökyüzünden. localStorage: trabzon-npc, trabzon-gorev.
- `DLG_` (dialogue.js): DLG_.SOZ havuzu [metin, süzgeç]. `GRV` (gorev.js): GRV.D adımları.
- `OYN` yeni durumlar: TIRMAN, EYLEM, OTURMA, OTURUR, KALKMA; OYN.yakla(q), otur(yer), eylem(ad,{tam,el,…}), cagir(). S.mode kuralı aynı.
- Yayayken haritadan geçiş ve uçuş artık yaya sürer; bisiklet yerinde kalır (önceki aşamanın kuralı değişti).
- Üretim betikleri: bake/h2.py (hareket2, iskelet), bake/av2.py (y12, y13; h2.py'den SONRA çalıştırılır). Testler: t/a02.py, t/dav2.py.

- 25 Aralık, oyuncunun yüzü: /home/claude/yuz (yap.py üretir, bak1.py önizler, karakter_yuz.blend). Kaynak kullanıcının portresi; yan ve arka tahminî. Eski yüz: /home/claude/yedek_yuz/insan. Açılış filmi ve kapak eski karakteri gösterir.
- 25 Aralık, AŞAMA 03: vehicle.js/vehiclePhysics.js (motosiklet, tekne, çarpışma, yay), otoFizik.js (VPH.oto: dört tekerli otomobil modeli; VPH.adim'i sarar), surus.js (SRS: kumanda, elle vites, lastik izi/dumanı, gösterge, temas gölgesi), vehicleCamera.js (VKM, VSES), trafik.js (TRF), nav.js, zaman.js, yuz.js, tasi.js, kaza.js (KZA: bez bebek düşüş), umut.js (UMT, ev UME), futbol.js (FUT), bake/umut_yuz.py + umut_goz.py (insan/y14.*). yuzm.py yuz.json'ı baştan yazar: arkasından umut_yuz.py ve umut_goz.py çalıştırılır.
- Açılış filmi v2: hero2/film5.js + film5.py (1920×1080, 24 kare/sn, alan derinliği ve hareket bulanıklığı); sahneler ayrı dosyada, sonra birleştirilir. Bellek: aynı anda en çok iki çekim.
- silah.js (SLH): poz/eller/hedefPoz silah tutuşu, kisi() vurulan ve çatışan kişinin karesi (Kisi.tik'ten çağrılır), bez()/bezTik() kaza.js çözücüsünü başka gövdeye ödünç alır (ile()). arayuz.css'i bake/arayuz.py üretir; index.html'deki eski kurallardan sonra yüklenir.
- 26 Aralık: telefon belleği hafifletildi (hafif.js; TEL kipi, k=0/1/2, ?hafif=2 ile denenir). Ölçüm: /tmp/bel.py benzeri tarayıcı bellek testi.
- 26 Aralık: AŞAMA 04 birinci bölüm: dolmus.js (CZD para, DLM dolmuş/taksi, BLK balıkçı), "İlk Sefer" görevi. Sırada: otobüs (İ-02), market.
- 26 Aralık: 12 gerçek dolmuş hattı, muhabbet.js (yolcu konuşmaları), kavga.js + hareket4.json (CMU boks kaydı; araç: araclar/box), araç titremesi giderildi.
- 26 Aralık: gerçek arazi (araclar/dem), yollar.js (YOL merdiven/kaplama), kat.js, su.js (SIC), hareket bulanıklığı + göz uyumu (isik.js Son). Sırada: otobüs, market, fotoğrafı gelen sokakların birebir modellenmesi.
- 26 Aralık: radyo.js (RAD canlı radyo, MZK görev müziği), kaza.js hacimli ragdoll.

- Babanın Odunları (odun.js, ODN): kesim kütüğü ODN.kt, istif ODN.is (CEV.W yerel); GRV.f.odn = konan bağ (0-4), 4 olunca baca tüter. NPC 'amca' = Baban, 'yenge' = Annen.

- 28 Aralık (v19b): cephe kabartması (app.js `kabartma`/`KBR`: Meydan 330 m + Uzun Sokak 45 m; kat silmesi, taç silme, köşe taşı, denizlik, pencere üstü, klima, yağmur borusu; cepheTex ile birebir). Atapark yeniden (sehir.js: tuğla meydan `PZ`, çiçeklik + uzun taş kaide + `MYD.heykel` heykeli, tuğla kaideli eski top, Şenol Güneş Cd. boyunca kesme taş duvar + fenerli babalar + merdiven/korkuluk, 14 m bayrak, palmiyeler, kafe şemsiyeleri; kullanıcının sokak görüntülerine bakılarak, ölçüler tahmini). Numune beyaz; Kahramanmaraş Cd. hastane önü çınar sırası (kullanıcının videosundan). meydan.js: `MYD.heykel` artık birden çok heykel kuyruğu alır.
- 28 Aralık (v19c): sakal yenilendi — insan/kafa3.json'a yüz dokusundaki (head2.jpg) sakal bölgesine göre 5.671 kısa tel kartı eklendi (kil grubu; yanak, çene, çene altı, favoriler; bıyıkta seyrek). Yüz yüzeyi oyundaki baş örgüsünden alındı; üretici betik depoda yok (oturumda /home/user/tz/sakal/gen.py idi). Saç değişmedi. kafa3.json 3,2 MB → 4,6 MB.
- 28 Aralık (v19d): saçın yanları ve ensesi tıraşlı (2.657 tutam çıkarıldı; head2.jpg/head2k.jpg kafa derisine aşağı doğru açılan tıraş geçişi), sakal azaltıldı (yeni tel ~480, eski sakal tellerinin ~%30'u çıkarıldı, boyun altı dokuda temizlendi; bıyık aynı). kafa3.json 4,6 MB → 2,3 MB (kullanılmayan köşeler atıldı). Üretici betikler oturumda: /home/user/tz/sakal/gen2.py, /home/user/tz/sac2/tex.py.
- 28 Aralık (v19e): bıyık inceltildi ve kısaltıldı (bıyık tellerinin ~yarısı çıkarıldı, kalanlar %55 boyda; dokuda alt kenar ve uçlar açıldı).
- 28 Aralık (v20, dal performance/v20): Izg20 ızgarası (app.js YGR/ARG, trafik.js hedef_) yaya/araç komşu araması; DERLE20 açılışta ön derleme (+1 spot, gece) ve masaüstünde doku/ağ ön yükleme (?derle=1 zorlar); PROFIL20 (akicilik.js) cihaz profili + uyarlanır çözünürlük, testler/profil20.cjs. Ayrıntı ve ölçümler V20_PERFORMANS.md. Yayın: sw.js CACHE artırılmalı.
- 28 Aralık (v20 üstüne, Uzun Sokak): Google Sokak Görünümü yürüyüşüne göre (Eyl 2025, batı ucu Ağu 2022; 50 kare /mnt/project-files/ref/uzunsokak) iki yakada aralıksız dükkânlı cephe duvarı (world.js: UZT bölüm tablosu, uzSec, UZF=4,7 m cephe hattı, UZD=13 m derinlik; 52 bina; ara sokak, özel yapı, sarı tarihî yapı ve meydan boşluğu korunur; bu banttaki OSM binaları atlanır). isik.js: geometrik speküler kenar yumuşatma, ekran uzayı yansıma titreşimi ve parlaklık sınırı düşürüldü (gün batımında zemin parıltısı biraz azaldı, tamamen gitmedi). Meydan çevresi binaları henüz Sokak Görünümü'ne göre yapılmadı.
- 28 Aralık (v22): AŞAMA 04 tamam. otobus.js (OTB: 12 m belediye otobüsü, kapı/binme/koltuk/yolcu, 120 KTÜ, 120 Beşirli, 105 Fatih; Selma Kaptan), market.js (MRK: raf, sepet, kasa, çanta; Melek). Menemen ve makarna ev ocağında.
- 28 Aralık (v22): karakter: el.js (EL3 ayrıntılı el, TEN ortak ten ışığı; yalnız bilgisayar), canli.js (CNL: nefes, yatış, bakış, kol gecikmesi, parmak), kafa3.js saç parlaması kısıldı. insan/el.* Rocketbox elinden üretildi.
- 28 Aralık (v22): Umut'un fotoğraftan yapılmış yüzü kaldırıldı, standart Rocketbox yüzü geldi (depo herkese açık). Fotoğraflı yüzü geri koyma.
- Bilinen kusur: çok yüksekten batı ufkunda arazi kenarı köşeli görünüyor. FPS gerçek cihazda ölçülmedi.
- 28 Aralık (v22): otosur.js (OSR: bisikletin otomatik sürüşü ışığa, öndeki araca, yayaya uyar, duranı soldan geçer; takside yalnız yaya kuralı). foto.js (FOT: P tuşu/kamera düğmesi; selfie, kamera, serbest). dolgu.js (DLG2: boş parselleri dolduran ~6.200 temsilî bina; telefonda ada içleri daha seyrek). SKY 5 "Bulutlu" (SAAT.bul). Araç takip kamerası alçak ve yakın (referans video), süspansiyon yumuşak. Zemin: aF<0 yapılı mahalle betonu.
- 28 Aralık (v23): aile.js (AIL): Çoban Ev'in içi (EVM evi, hep:1, alınıp satılmaz; kapı ön cephede), anne, baba, Kaan (20), Mete (14). Görev sürerken anne/baba yalnız bahçede. İç mekân CBE.y+27'de kurulu (elektrik tellerinin üstünde).
- 28 Aralık (v24): kırlentler oturana göre yana kayar (evesya.js kol), oturanın eli uyluğa alınır (ANI.dizde). Araçlar: ARC_YAN boya yansıması, ince panel çizgisi, cam direkleri, jant, stop, egzoz yeri. Asfalt koyu ve az benekli. Testler: tests/vira-scope.cjs, yalnız VİRA değişince diğer oyunların testleri çalışmaz; Kariyer testleri hiç çalışmaz.
