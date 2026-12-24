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
