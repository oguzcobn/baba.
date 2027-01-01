# Vira: proje durumu (eski adları: VİRA, Bisikletle Trabzon)
- AD KURALI: oyunun adı her yerde "Vira" yazılır. Klasör ve rota (trabzon-bisiklet) kayıtlar bozulmasın diye değişmez.
- index.html (arayüz), data.js (OSM kaynaklı yol/bina/kıyı/yükselti), world.js (arazi, yollar, binalar), landmarks.js (yapılar), app.js (sürüş, kamera, harita).
- Veri: OpenTopoMap z16 görüntülerinden çıkarıldı (22 Aralık 2026). 1.821 yol parçası, 329 km; 15.936 bina parçası. Lisans: ODbL / CC-BY-SA, atıf sayfada.
- Temsilî: bina kat sayısı ve cephesi, mahalle camileri, sur ayrıntısı. Kanuni Bulvarı tünelleri v35'te.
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
- 28 Aralık (v22): Umut'un fotoğraftan yapılmış yüzü kaldırıldı, standart Rocketbox yüzü geldi (depo herkese açık). 29 Aralık: Umut'un herkese açık yayına da onayı olduğunu kullanıcı bildirdi; fotoğraflı yüz geri kondu.
- Bilinen kusur: çok yüksekten batı ufkunda arazi kenarı köşeli görünüyor. FPS gerçek cihazda ölçülmedi.
- 28 Aralık (v22): otosur.js (OSR: bisikletin otomatik sürüşü ışığa, öndeki araca, yayaya uyar, duranı soldan geçer; takside yalnız yaya kuralı). foto.js (FOT: P tuşu/kamera düğmesi; selfie, kamera, serbest). dolgu.js (DLG2: boş parselleri dolduran ~6.200 temsilî bina; telefonda ada içleri daha seyrek). SKY 5 "Bulutlu" (SAAT.bul). Araç takip kamerası alçak ve yakın (referans video), süspansiyon yumuşak. Zemin: aF<0 yapılı mahalle betonu.
- 28 Aralık (v23): aile.js (AIL): Çoban Ev'in içi (EVM evi, hep:1, alınıp satılmaz; kapı ön cephede), anne, baba, Kaan (20), Mete (14). Görev sürerken anne/baba yalnız bahçede. İç mekân CBE.y+27'de kurulu (elektrik tellerinin üstünde).
- 28 Aralık (v24): kırlentler oturana göre yana kayar (evesya.js kol), oturanın eli uyluğa alınır (ANI.dizde). Araçlar: ARC_YAN boya yansıması, ince panel çizgisi, cam direkleri, jant, stop, egzoz yeri. Asfalt koyu ve az benekli. Testler: tests/vira-scope.cjs, yalnız VİRA değişince diğer oyunların testleri çalışmaz; Kariyer testleri hiç çalışmaz.
- 28 Aralık (v25): `yukleme.js` (YUKLE): slaytlı yükleme ekranı (video/s_*.webp, _d dikey; hikâyeler YUKLE.ilk içinde), betikler `type=vira` ile sırayla yüklenir, `boot/buildWorld/fillCity/DLG2.kur` async ve parçalı, `isit()` perde arkası ısınma (en çok 14 sn). Açılış filmi artık kullanılmıyor. `FARH` (vehicle.js): sahnede hep 2 spot ışık; araç farları görünmez ayar taşıyıcı (kazada 138 gölgelendirici derlenip oyunun donması bundandı). YENİ IŞIK EKLERKEN görünür ışık sayısını değiştirme. Polis: y15 (Rocketbox Police_Male_01, üretim /tmp/pol.py mantığı: exp + doku lacivert, POLİS yazısı), depar koşusu. Gözlük camı ters yüz, göz akı, araba alt takımı, Uzun Sokak'ta yola taşan bina, sıfır yönlü yol engeli düzeltildi. `GRV.sirada()/siradakiBasla()` görevsizken sıradaki iş (K tuşu); Faroz balıkçı evinden av görevi başlar. Test: ADM artık 16.
- 28 Aralık (v26): `hava.js` (HAV: açık/bulut/sis/yağmur/sağanak, gece yağmur göğü SKY[3] karışımı, ıslak yol süresi, şemsiye, şimşek, ezan vakti; ezan KAYDI YOK, gelirse ses/ezan.mp3 + HAV.SES=1). `mac.js` (MAC: üç günde bir ya da telefondan; 16 Meydan, 18 stat, 20 maç, galibiyette kutlama; kalabalık NPC.govde'nin ayrı örneği, dört kişi bir pozu paylaşır; meşale ışığı PL havuzundan ödünç). `kardes.js` (KRD: "Annenin Sürprizi" görevi, kardeşler takip eder, arabaya biner, selfieye girer). `album.js` (ALB: IndexedDB `vira-album`, 60 foto, salon duvarı). 2 numaralı "Trabzon defteri" fikri yapılmadı.
- 29 Aralık (v27): ezan sesi eklendi (`ses/ezan.mp3`, CC0, kullanıcının indirip gönderdiği Commons kaydı); telefonda "Ezanı dinle". Yukarıdaki "ezan kaydı yok" notu geçersiz.
- 29 Aralık (v28): `uzun.js` (UZG): Uzun Sokak'ın Sultan Sokak – Kazazoğlu arası OSM izinden; yol ekseni, 21 parsel cephesi (kat ve renk temsilî), İl Kültür ve Turizm Müdürlüğü ve Tevfik Serdar binaları (KTÜ sanalkent kataloğundaki anlatım ve görünüşe göre baştan modellendi). Sıradaki aday: Bulutlar Ticarethanesi (61.13.54.12), Meydan ucu. `magaza.js` (MGZ): girilebilir 5 mağaza, satın alma (`trabzon-magaza`), `insan/kalip.webp` kalıbına oyun içinde boyanan formalar, isim-numara baskısı, kadro boyası, evdekilere hediye. Kulüp arması, sponsor, marka yok.
- 29 Aralık (v29): `yukleme.js` açılış hatası: 3B yoksa/dosya inmezse nedeni yazar, dosyayı 4 kez dener, 'Yeniden dene' (canlıya yalnız bu alındı, b543cfb). `yolkenari.js` (YKN): refüj bariyeri, çalı, korkuluk, 74 yön levhası, hız levhası. `uzun.js` dukkan3: Kazancıoğlu, Kumlar, Turfanda (KTÜ 61.13.54.16/.15/.14; OSM parselleri). Tarama: telefon menüsü, kişiler, evler, 89 durak, araçlar 0 hata. Kalan: Bulutlar Ticarethanesi'nin yeri belirsiz; trafik çeşitliliği; başarım ölçümü.
- 29 Aralık (v30): Umut'un fotoğraflı yüzü BABA.'da canlı (be27969; kendisinin onayı var, herkese açık olabilir). `trafikcesit.js` (TRC): kasalı kamyonet (kabin ayrı boyanır), kurye motoru, taksi levhası, tavan kutusu, merdiven; c.tr=gövde yerine, c.ek=üstüne; kamyonet/kurye çarpınca ezilen araca dönmez (hasar.js canla). `hafif.js` bol(): Build.done dev ağları karelere böler; bir karedeki üçgen masaüstünde ~%19, telefonda ana çizim ~%15-17 azaldı (sayım; gerçek cihaz FPS ölçülmedi).
- 29 Aralık (v31): `oturma.js` (OTM): ~600 sandalye/tabure ayrı nesne (4 model, 70 m kare InstancedMesh). OTM.koy(tip,x,y,z,h,{m:[masa x,z,yarı en,derinlik,yön],kn}) → CEKIS durumu (arkalıktan çekme) → önüne geç → OTURMA → sku ile masaya yanaşma; kalkarken tersi, oyuncu 3,2 m uzaklaşınca sandalye yerine döner. OTM.sira/sabit: bank, ağaç çevresi, basamak. OTM.ele yamaçta oturtur, çakışanı kaldırır. Gövde sırtı oturma merkezinin 0,216 m gerisinde: arkalık iç yüzü ≥ .222 olmalı. Oturulamayan: şadırvan tabureleri, Boztepe kamelyaları, tribün.
- 29 Aralık (v32): `sahil.js` (SHL) + `model_sahil.glb` (Blender 5.3/bpy; kaynak betik repo dışı /home/claude/blend/sahil.py): D010 Ayasofya–Beşirli 21 m bölünmüş yol; bisiklet+yürüyüş yolu, Ayasofya Plajı, ~7000 taş tahkimat, Faroz mendireği (beton üst, dalga duvarı, fener, iki iskele), 4 üst geçit (yürünür, SHL.UG), 7 saha, büfe/kamelya/spor/oyun/bisiklet istasyonu. Yerler OSM z17 (px 1,1265 m); fener rengi, donatı sıklığı temsilî. SIRADAKİ (kullanıcı istedi): (3) mağaza türleri+restoran+kilo+kardiyo+spor salonu, (4) Kanuni Bulvarı tünel/viyadük (Bahçecik 535 m, Çatak 223 m, Boztepe), Tanjant, (5) yolların tek yön/yaya/köy yolu bilgisi (OSM ekran kesitinden; Overpass robots ile kapalı).
- 29 Aralık (v33): `vucut.js` (VCT: kilo/kas/kardiyo, `trabzon-vucut`; gövde köşe gölgelendiricide kalınlaşır), `spor.js` (SPR, DRM.SPOR; squat, bench, dambıl, lat, barfiks, şınav, mekik, torba, bant; hepsi IK), `dukkan.js` (DKN) + `model_ic.glb` (araclar/ic_blender.py): manav, kuruyemiş, av bayii, spor salonu, 6 lokanta. Adlar/yerler/fiyatlar kurgu. Silah artık telefondan değil bayiden (MGZ.d.slh). Sahil aletleri: barfiks, şınav, mekik.
- SIRADA: aşama 2 tüneller/köprüler, aşama 3 yollar tek tek (tek yön, trafiğe kapalı, köy), aşama 4 yapılar.
- 29 Aralık (v34): `kavra.js`: KVR (15 parmak kemiği çubuk yarıçapına göre kapanır, `KVR.tut(poz,el,c,eksen,avuçYönü,r,w,kapanma)`; `KVR.bur` bilek dönüşünü kola yayar), TRB (kum torbası sarkacı, yüzey teması, deri göçmesi). SPR hareketleri buna geçti; vuruş dizisi `SPR.KM`. Ölçüm: 1000 karede en derin boğum −1 mm.
- 29 Aralık (v35): `kanuni.js` (KNB, world.js'ten önce): Kanuni Sultan Süleyman Bulvarı 8,7 km; eksen/köprü/tünel sınırları Nominatim'den (OSM ODbL; `nominatim…/search?q=…&polygon_geojson=1&extratags=1&dedupe=0` bulut tarayıcıda açılıyor). 9 köprü, 6 tünel. Yüzey parçaları RD'de `kan:1` (kotu KNB.y), trafik `KNB.R` (`kan:2`), `KNB.ust` köprü/tünel zemini, `KNB.tup` tünelde üstteki kutuları yok sayar, arazi+asfalt gölgelendiricisinde portal kesimi. Ayak aralığı, kaplama, donatı temsilî; portal arkasında yapım hâlindeki Ortahisar geçişi yok.
- SIRADA: Tanjant/Yavuz Selim köprüleri, öteki yollar aynı yöntemle tek tek (oneway etiketi Nominatim extratags'te var).
- 29 Aralık (v36): `tekyon.js` (TYN): OSM z17 haritasından okunan 9 tek yönlü cadde/sokak (`r.ow`: r.p sırasına göre ±1; trafik uyar), 2 araca kapalı çarşı sokağı (`r.yaya`), Yavuz Selim Bulvarı 13 m tek parça + Tabakhane Vadisi köprüsü (BR), ok/levha/baba. Harita ölçeği: 1900 px pencerede z17 ekran görüntüsü 1 görünen px = 1,1265 m, merkez (760,418). Nominatim 629 hatası vermeye başladı; ısrar etme.
- SIRADA: Meydan Viyadüğü (şu an düzayak), Beşirli–Fatih ve Değirmendere tek yönleri, köy yolları.

## v37 – bilinen kamu yapıları (yapilar.js, model_yapi.bin, YPL)
- Trabzon Lisesi (Taut tarifi), Cumhuriyet Ortaokulu, Hayri Gür sahası, Valilik (Balcı makalesi), Cudibey Ortaokulu, kamu binaları meydanı. İzler OSM z18; Cumhuriyet/Cudibey/kamu cepheleri temsilî.
- Blender kaynağı /home/claude/blend/yapi.py; sıkı ikili biçim (int16 5 mm + 3 bayt renk). Merdiven yürüyüşü YPL.M/ust. Bahçeyi kesen adsız ara yollar plat() içinde kesiliyor.
- Kalan: Öğretmenevi, 24 Şubat, Ali Soylu İHL, Haluk Ongan Tiyatrosu, İl Halk Kütüphanesi, Atapark camii, Ortahisar Belediyesi, Hüseyin Kazaz KM, Jandarma tesisi, Mesleki Eğitim, Yavuz Selim İO, T. Serdar İO; Atatürk heykeli.

## v38 – Kahramanmaraş Caddesi rotası (cadde.js MRS + cadde_veri.js CDV) ve ikinci yapı grubu (model_yapi2.bin)
- Kullanıcının haritada çizdiği 1,3 km: tek eksen, Zağnos'ta ve PTT–Halkevi arasında eksik yol tamamlandı; 310 parsel gerçek çokgeniyle (MRS.bina), ~300 dükkân cephesi, yaya bölümü (dökme agrega, saksılı ağaç, bank, direk), 7 dolmuş durağı, surlar, Sebze-Meyve Pazarı.
- Veri üretimi: /tmp/cad.py → cad2.py → mrs.py (z19 OSM kareleri). MRS.W = araç yolu genişlikleri. MRS.OZ = elle yapılmış binaya bırakılan parseller.
- Yeni yapılar: Haluk Ongan Tiyatrosu, Hüseyin Kazaz KM, Öğretmenevi, Ali Soylu AİHL, 24 Şubat OO, Ortahisar Belediyesi, Kaymakamlık.
- Kalan: rotanın 2. seçeneği (Tabakhane Sokak – Uzun Sokak), Müftü Camii ayrıntısı, tescilli 4 bina, bankta oturma, Atatürk heykeli.

## v39 – fotoğrafa göre düzeltme
- Kaynak: Robot8A (Commons + Panoramax, CC BY-SA). Google/Yandex sokak görüntüsü kullanılmaz (şartları model/veri üretimini yasaklıyor).
- model_yapi3.bin: İlçe Millî Eğitim (milli), taş banka (tasbanka). PTT önü + Tabakhane bazalt sıra parke (RM.sira), koyu karo kaldırım (pave_mrs/karo), yaya bölümü ortasında taş yol (tasyol). MRS.FOTO = fotoğraftan renk/kat.
- Bulgu: Şenol Güneş Cd, Maraş (z≈-176) ile İnönü (z≈+60) altından ALT GEÇİTLE geçiyor (beton duvar, sarı-siyah bordür, turuncu lamba, üstte korkuluk). Oyunda hâlâ düz kavşak → sıradaki iş.
- Panoramax Tabakhane dizisi c838537f… (39.7226, 41.0052–41.0060), 35+ kare.

## v40 – Şenol Güneş Caddesi alt geçidi (alt.js, ALT)
- Eksen/kollar/örtülü sınır OSM z19. Açık yarma + örtülü bölüm (z −179…66), iki yanda tek yönlü 4,6 m kollar (RD `kol:1`), üstte yaya alanı. Trafik `ALT.R` (`kan:2`, `yY`), zemin `ALT.ust`, çarpışma `ALT.tup`, arazi kesimi gölgelendiricide `ALT.kod()` (KNB.kes_ içine eklenir). Güney rampası ~%11,8 (arazi kaynaklı, gerçeği ölçülmedi). Kolon, levha temsilî.
- Atapark duvarı kolun batı kaldırımının arkasına alındı (sehir.js wx(z)).
- NAV rotası alt geçidi bilmez (üst kollardan geçirir).
- SRN (alt.js sonu): alt geçidin kuzeyi. Batı suru + burç + kayalık, mazı/çit şeridi, sarı-siyah bordür, refüj, sur üstü evler, lila-pembe köşe binası Panoramax 2019'dan (Robot8A); Avrasya Çarşısı'nın izi OSM, cephesi ve rengi temsilî (açık foto yok).
- Kullanıcı Google Sokak Görünümü ekran görüntüsü/video gönderdi (Şenol Güneş, Ayasofya kavşağı); model onlardan çıkarılmadı. instantstreetview.com da Google görüntüsüdür.
- İSTEK (16:12): yol kenarı/merkez binalar gerçek renk ve mimariyle. SIRADA: Tabakhane–Uzun Sokak cepheleri (Panoramax dizisi), Ayasofya altı çiçekli kavşak (açık foto bbox 39.6935–39.6990 boş; Commons'a bak).

## v41 – Tabakhane Sokak (tabak.js, TBS_)
- 14 yapı (13 bina + büfe) tek tek: `TBS_.L` = [yan, z0, z1, derinlik, kat, seçenek]; renk/kat/balkon/vitrin Panoramax 2020 dizisinden, sınırlar OSM z19. Cepheler yol ekseninden 4,45 m. Mavi cam yapı fotoğrafta inşaat hâlindeydi, bitmiş hâli tahminî. Arka cepheler, tabela adları genel.
- `TBK` adı world.js'te dolu. SIRADA: aynı yöntemle Uzun Sokak başı (Commons), Ayasofya altı kavşak (açık foto aranacak).

## v42 – Ayasofya Kavşağı viyadüğü (viyaduk.js, VYD)
- D010 kavşağın üstünden köprüyle (x −3048…−2718), iki yanda istinatlı dolgu; daire R 50 m, 2 yay hâlinde tek yön; tek yönlü yan yollar ve köprü altı bağlantılar (RD `vyd:1`). KNB.kopru geçici N/st/sc takasıyla kullanılır. Eksen/yön OSM z18; boykesit temsilî. Ayasofya eteği Commons (Robot8A 2019).
- Horon heykeli hâlâ eski özgün figürler: açık lisanslı foto yok.

## v43 – Kanuni İlkokulu yeniden (landmarks.js OK bloğu)
- Cephe kullanıcının gönderdiği iki okul fotoğrafına göre: gri püskürtme sıva, taş kaide, pembe parmaklık/korkuluk, balkonlu giriş, çift merdiven (yürünür: okMerd), kör batı duvarı levhaları. Doğu/kuzey cephe temsilî. Islahane Cd çevresi için açık foto yok (Panoramax bbox boş).
- KULLANICI İSTEĞİ (17:04): şehri büyüt: köyler, yaylalar, ormanlar. Önce MAÇKA, sonra AKÇAABAT. Yollar birebir; yükseldikçe evler küçülsün; ilçelerin önemli noktaları araştırılıp eklensin.

## v44 — Maçka, Güzelce ve köy evi
- `macka.js`: bölge motoru (`MCKP`, etkin bölge `MCK`, `MCZ`, `BLG`), Maçka (z=60000). `guzelce.js`: Güzelce (z=80000), köy evi `KEV`. Veri: `bolge_*.bin` (blend/macka, blend/guzelce, paket.py).
- Yeni bölge: OSM z16 3×3 PNG + terrarium z13 + arazi örtüsü → cikar.py, yol.py, paket.py → `BLG.x=bolgeYap({...})`. Sıradaki: Akçaabat.
- Yollar RD'ye ilk gidişte eklenir (`mck:1`). D885 Maçka Tüneli iki ağız arası geçiş (`MCK.tunel`). Köy evleri 4 kalıp, örneklenmiş; rakımla küçülür.
- Temsilî: köy evlerinin yeri, resmî binalar, kale; ölçülmedi: gerçek telefon hızı.

## v45 — Trabzon–Zigana koridoru (D885, kesintisiz)
- `koridor.js`: degir, esir, sukenari, hamsi, koster bölgeleri; sıra `BSIRA`. D885 tek küresel çizgi (`D.dd`: a,p,t,k,n), her bölgede aynı kot. Kapılar `MCK.kapi/hazirla/gec/sehre/tasi`: oyuncu, araç, trafik aynı metreye taşınır.
- Tüneller `KNB.tunel` ile (geçici takas `cek_`), adlar `TNAD`; parça parça kurulur (`tunKur`). Arazi tüp tavanında kırpılır (`kes`).
- Veri hattı: /home/claude/blend/koridor (hazir.py, d885.py, paket2.py). Akçaabat aynı yolla.
- Temsilî: ev yerleri, levhalar, iki yön tek eksen; dere/köy yolu D885 yarmasında hemzemin. Ölçülmedi: gerçek telefon hızı.

## v46 — akıcı devinim (devinim.js / DVN)
- Ataletli geçiş: `OYN.gecisle` artık poz karıştırmaz, farkı hızıyla sönümler (`DVN.gecis`). `insan/hareket6.json` (araclar/yeni.py, CMU): kbas, kdur1-2, zipY, zipK, yanR, yanL, geri; A = aynalı.
- `DVN.hiz` kalkış/duruşta hızı kayda bağlar; `DVN.yonlu` nişan ve kavgada her yöne adım + adım boyu uzatma. Araca binişte gövde öne bakar (`gecPoz`).
- Bakış: parmağı sağa çekince sağa bakar; telefon menüsünde hassasiyet (`vira-bakis`). Bilgisayarda tıklayınca fare kilitlenir.
- KULLANICI (29.12 18:58): GTA 6 hissi. Sırada: Akçaabat (OSM z16 karelerinin 5'i alındı; ızgara boylam 39.5568+.01674, enlem 41.0285/41.0139/40.9993/40.9847).

## v47–48 — kendini onaran açılış, açılış filmi
- `YUKLE.onar`: index.html `VSUR` ile yukleme.js `VSUR_` tutmazsa ya da betik bozulursa oyunun önbelleği silinir, dosyalar yeniden iner (`onr=`, en çok 2 kez). HER YAYINDA VSUR, VSUR_ ve yukleme.js?v= birlikte artar. sw.js: VİRA betikleri aynı sürüm için önce önbellekten.
- `YUKLE.film`: video/acilis.mp4 (kullanıcının Gemini ile ürettiği akşam çekimi, sessiz, döngü). Kullanıcı yeni hero sahneleri gönderebilir.
- v49: açılış filmi stat + akşam şehir (araclar/acilis.py klipleri sıraya dizer; yeni klip gelirse sona eklenir).
- v50: telefondan açılan görev konuşmasında boş kişi hatası (DLG_.ana). Rastgele oynatma testi: /tmp/may.txt (tuş+düğme+tık, 128 durak, NaN denetimi).
- v51: aranma oturumlar arası taşınmaz; polis bisiklette de ifade alır, oyuncunun içine girmez (kent.js polis).
- v52: bisikletle geri gitme (durunca fren basılı: app.js ride, insan.js ayak adımı S.gy/S.gp); bisikletle yayaya çarpma (KENT.bisiklet).
- v53: esnaf.js (Köseoğlu Market, Aydın Kırtasiye; mg_aydin gergin), rubenis.js (Rubenis AVM içi: 3 kat, yürüyen merdiven, asansör, yemek katı; h.ozel + h.yuk ev.js kancaları). İç ölçüler temsilî, marka yok.
- v54: Rubenis iki kapı (RBN.dis ön/arka, kayar kanat; h.arka + h.K2 ile giriş/çıkış), tabela gece ışıklı.
- v55 akıcılık: KNR (kaldırım üretici, kare payıyla; eskiden 80-150 ms donma), havuz() yol kutusu, mini harita karosu, AKICI eşik 19,5 ms, ZYF zayıf GPU baştan kademe 2, vira-kademe kaydı, kademe 1+ yakın gölge 30 Hz, Rubenis parça parça kurulum. Ölçüm (10.265 kare, 5 cadde): 7 ms üstü kare 85 → 16.
- v56: KUC (akicilik.js) birkaç pikselden küçük ağları katmanla gizler; çatı eşyası çeyrek parçalara bölündü, gölgeye girmez. İnönü: çizim 1612→1219, üçgen 8,35→6,27 M (iki gölge dahil).
- v57: Akçaabat (akca.js, bolge_akca.bin; üretici blend/akca/yol2.py+paket.py). BLG.akca Z 123000, deniz:1, sehirli:1; D010 kapısı MCKP.kapiAkca / SEH010 (şehirde −10139,−791). Izgara bit3 = yapılı zemin (gri). alcak() sahil tarafında 1-2 kat sınırı. Temsilî: cepheler, konaklar, kilise yeri. Sıradaki: yaylalar, Akçakale.
- v58: Hıdırnebi–Balıklı yaylaları (hidir.js, bolge_hidir.bin; üretici blend/hidir). BLG.hidir Z 131000, anayolu yok (dd uzakta sahte 6 düğüm). MCK kancaları: ustu(x,z) platform kotu, golS göl kıyısı sınırı, bnEv/bnTip bina izi kalıbı. Ulaşım: yayla dolmuşu HDN.durak (akca ↔ hidir). U.dg: yüksekte gök siluet dağları kapanır. Radyo (radyo.js v14'ten beri var): ilk binişte TRT Trabzon kendiliğinden açılır, trabzon-radyo2 kaydı.
- v58 ek: OYN.yuksek/yukPoz (player.js): 1,35–2,75 m duvara tutunup tırmanma; kenar kotu ışınla geometriden ölçülür, kutunun ust/top değeri o an düzeltilir. Sıradaki GTA fikirleri: yüzüstü sürünme, siper, kas/kilo değişimi, ter ve ıslak giysi.
- v59: durus.js (DRS): çömel/sürün/kalk (C, #comel), polis görüş menzili DRS.gor, kıyafet değiştirince aranma biter, ter/ıslak giysi (uTer,uIsl; vucut.js yama içinden). ÖNEMLİ düzeltme: telefonda hafif.js ağ dizilerini siliyor; KUC.boy (v56) boş dizide her karede hata veriyordu → korumalı. Geometri okuyan yeni kod daima position.array denetlemeli; telefon denemesi: kosu.sh ... mob.
- v60: kopek.js (KPK; insan/kopek.json, üretici blend/kopek/uret.py): 11 sokak köpeği, sevme/simit/peşinden gelme. durus.js siper: çömelmişken duvara yaslanma (DRS.n normal, DRS.siper/don). Sıradaki: Akçaabat–Hıdırnebi arası yol, diğer yaylalar.
- v61 (canlıda: cd068e5): cevre.js (CVR): Meydan çevresinden 26 yapı (F tablosu: OSM z19 cephe uçları; cephe = Commons fotoğrafları). Yer ayırma SHQ ile, uzun.js P'den 4 parsel çıkarıldı, eski belediye ve İskender Paşa Camii landmarks.js'ten buraya taşındı, "Trabzon" yazısı CVR.yazi (kuzeyden okunur). TSP/SAR/ISB 2022 Flickr fotoğraflarına göre (sarı). Fotoğrafsız/temsilî (dz ve KOS): SUL, KOS, XSI, NAS, ULU, GLO, DEF, GAR, KAL, YAZ, ARK arka yüzleri; kullanıcının kendi fotoğrafı gelirse önce bunlar. Güneydeki Koton binası eskiden yapılmıştı. Commons peş peşe isteği 429 ile kesiyor: 40 sn ara ver. Google Sokak Görünümü kullanılmıyor.
- v62: oyunun adı her yerde Vira (başlık, açılış, telefon, harita, mağaza, BABA. listesi, kapak).
- v63: logo (logo.svg; kaynak /home/claude/logo/logo.py) açılış ekranında ve BABA. kapaklarında (trabzon-bisiklet-hd ve bisiklet2-hd aynı görsel).
- v65: yükleme ekranında film YOK (kullanıcı istemedi); 8 efektsiz 4K çekim yavaş geçişle (9 sn). Çekim aracı /home/claude/afis/cek.py. Kısa link: baba. reposunda vira/.
- v66: ganita.js (GNT): Gazipaşa Cd. kesintisiz, D010 üstü köprü + Ganita dönüş kolu + doğu kolu, yan yollar (OSM z19), merdiven; D010 doğuya 21 m uzatıldı. Trafik GNT.Rr, zemin GNT.ust, kot GNT.kot1. Kesit/ayak/korkuluk/kot temsilî (açık foto yok). NAV köprüyü bilmez. Eksik: Güzelhisar altı D010 tünelleri.

- 30 Aralık v67: dolmuşçuluk işi (ozgur.js, OZG): telefonda Özgür abi → 5 soruluk sınav → lisans kartı → haritadan durak → araç durakta. NAV artık tek yönde ters gitmez (×7) ve 4,5 m'den dar sokağı seçmez (×12); 12 hatta ters yön ve dar sokak 0 m.
- 30 Aralık v68: Ganita Parkı (ganita_park.js GNP + ganita_veri.js + ganita_harita.webp + model_ganita.bin). Üretim /home/claude/gnt: mos.py (OSM z19 kesit), bake.py (2 m kot/kıyı/bölge ızgarası, 0,5 m alan haritası), dona.py (ağaç, lamba, bank, taş), blend/ganita.py + pak.py (ağlar). hAt/inland GNP bölgesinde bu ızgaradan okunur; eski arazi 3 m gömülür. Kot, cephe, anıt, donatı temsilî; güncel açık lisanslı fotoğraf bulunamadı.

- 30 Aralık v69  ve v70 (Kadim Yarık oturumundan, ÖNEMLİ: ayrı kopyada çalışıyorsan önce bunu al): telefonda %100'de çökme. Ölçüm (tarayıcı benzetimi, ekran kartı): eski k=0 932 MB, k=2 908 MB (hafif kip işe yaramıyordu); yeni k=1 712, k=2 627. `hafif.js` HFF.boy() dokuları küçültür, telefon k=1 ile başlar; `yukleme.js` isit() telefonda slaytları atar, ısınma çizimlerini azaltır; üç yarım açılıştan sonra otomatik döngü yerine mesaj. Kalan en büyük yük: ağlar 346 MB. Gerçek iPhone'da ölçülmedi. v70: HFF.kaynak() ortak köşeleri birleştirir (k=1 690 MB); tb_taban: bir kez yarıda kapanan telefonda k=2 kalıcı.

- 31 Aralık v71: telefon.js (TLF): elde 3B telefon (bakarken ekran yüze döner, ararken kulakta; el başın dönüşünü izler), telefon menüsü simgeli telefon ekranı, görüşme ekranı (çalma, süre, kapatma), sağ önden kamera. TLF.cagri(ad,sonra) yeni aramalar için.
- 31 Aralık v72: telefon görüşmesinde dirsek aşağıda/yanda, telefon çene hattında eğik, parmaklar bitişik.

- 31 Aralık v73: kokpit.js (KPT): oyuncunun aracında ayrıntılı iç mekân (vIc det=1; KPT.tik binince değiştirir), direksiyon; eller KPT.coz (parmaklar simit yüzeyine değene kadar bükülür, R başına bir kez) + KPT.eller (el değiştirme, spiker aralığı, elle viteste topuz). Kol yetişmesi: KPT.eks > 0 ise el simitten kopar, dm/R değişirse denetle. rota.js (ROTA): GRV.hedef'e NAV.yol, mini harita çizgisi/bayrağı, #nvg dönüş kutusu, araç ekranı, karo() net yol karosu. otoFizik: direksiyon ivmesi, yanak gecikmesi (30 cm), Ackermann, düşey yük, turbo/emme, güç katsayıları düştü. Ölçüm 0–100: hatch 10,8 (9,2), sedan 9,9 (8,7), ticari 12,5; 100–0: 48 m (51). Araç içinde cam.near .07 ve kokpit bulanmaz. Dikiz aynası gerçek yansıma değil.

- 31 Aralık v74 (ayrı kopyadan, 1 Ocak'ta depoya alındı): sofor.js (SFR: trafikte gerçek insan sürücüler), zamansal kenar yumuşatma (isik.js son.ta, kyT/kyF), birleşik bordür köşeleri (KSE).
- 1 Ocak v75: ufuk.js (UFK): tepenin ardında kalan parça, arazi karesi ve yapı çizilmez (25 m kot ızgarasında ışın; 260 m'den yakına dokunmaz; katman maskesini UZAK17/KUC ile paylaşır, `o.uf`). 14 yer × 3 yön karşılaştırmasında görüntü aynı; çizim çağrısı Liman 1091→385, Forum 1277→627, Ayasofya 1490→770, Meydan 1473→1043. Kaldırım ağları uzaklaşınca boşalır (KNR.birak; telefonda 1250 m). Bilgisayarda da doku ve ağ kopyaları karta gidince bırakılır (konum kalır: tırmanma ışını). Telefonda (HFF.k≥1) zamansal yumuşatma kapalı: iki tam boy hedef belleği. Hareketli araç/insan: son.iz ile kutu listesi, zamansal yumuşatma ve hareket bulanıklığı onları kendi hareketiyle hesaplar (plaka ve kenar bozulması bitti). NAV ayrı kotlu yolları bilir (NAV.ek: Kanuni, alt geçit, Ayasofya ve Gazipaşa köprüsü; yalnız alt=1). Safari tuval süzgeci yok: SRS.doku gölgeyi kendisi hesaplar; TGL trafikteki ve park etmiş araçların temas gölgesi. PRKSON: sonradan eklenen park yerleri PRK sonuna yazılır (araç kimliği sırası kaymasın); stat otoparkı artık gerçek araç. MAT.zebra aşınma.
- Deneme yolu: `vira/deneme` dalına itince GitHub eyleminde oyun yazılım çizicisiyle açılır (.github/vira/kos.cjs, sahne.json), çıktı `vira/cikti-*` dalına düşer. Gerçek iPhone'da ölçülmedi.
