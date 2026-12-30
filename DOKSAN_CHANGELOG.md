# DOKSAN — Değişiklikler

## 2026-12-30 (canlıda) · Yeni kapak
- Oyunlar sayfasındaki kapak "Tam doksana." tanıtım görseli oldu (3 boy, sürüm numarası aynı).

## v0.13.0 — 2026-12-30 (canlıda) · Yeni logo ve açılış animasyonu
- Yeni vektörel logo (`doksan/presentation/logo.js`): O harfi kale, top sağ üst köşede, yani "doksanda". Giriş ekranı, kulüp başlığı ve kütüphane kapağında.
- Açılış animasyonu (3,2 sn): top doksana girer, file dalgalanır, kamera geri çekilip yazıyı açar. Sayfa başına bir kez oynar, dokununca geçilir, "hareketi azalt" ayarında oynamaz.

## v0.12.1 — 2026-12-24 (canlıda) · Topu yakalama ve sürme
- Topun yanındaki oyuncu aynı hızda koşup beklemez: topun hızına kapanma hızı ekleyerek yetişir, yavaş ve alçak topu hemen alır.
- İlk dokunuş yumuşatıldı; sürüşte top oyuncunun gerçek hızına göre itilir, hızlıyken bir dokunuşta dönülebilecek açı sınırlı.
- Oyuncu pas veya şuttan hemen önce topa ikinci kez dokunmaz; kaleci yuvarlarken top elini izler.
- Ölçüm (2 maç, tohum 5 ve 77): sürüşte oyuncu–top p50 0,88 → 0,42 m, p90 2,0–2,4 → 0,77 m. Topun en uzun sahipsiz süresi 5,0–5,6 → 4,3–4,9 sn (sınırlı iyileşme).

## v0.12.0 — 2026-12-24 (yayınlanmadı) · Adım ve yer fiziği
- Adım sistemi yeniden kuruldu (`match3d.js` › `basis`, `GWx`, `SIKLIK`, ADIM SİSTEMİ): basış anları kayıttan çıkarılır, basan ayak dünyada sabitlenir, kalça gerekince alçalır, yerinde dururken küçük adım atılır. Adım sıklığı/uzunluğu/temas süresi ölçülmüş yürüyüş ve futbolcu sprint değerlerine ayarlıdır.
- Geri ve yan adımda adım boyu açılır; top sürerken dokunuşu öne salınan ayak yapar.
- Top: yuvarlanma direnci çim top-yuvarlanma testine göre (1 m rampa ≈ 6,7 m kuru, 8,5 m ıslak), hava direnci yerde de var; sürüşte de aynı fizik; pas hızları düşürüldü.
- Düzeltme: ilk kez 1–1,5 m'lik hedefe giden oyuncunun hızı tanımsız kalıp maçı kilitleyebiliyordu.

## v0.11.0 — 2026-12-23 (yayınlanmadı) · Koşu, çalım, kaleci, tribün, model
- Koşu: topu süren kaleye ve boş alana yönelir, ilk dokunuş yarım dönüşle açılır; topsuz oyuncu boş ve pas alabileceği yere gider (`bosYer`).
- Çalım: vücut, makas, iç-dış, Marsilya, topu çekme, dur-kalk; simülasyon ve 3D hareket birlikte.
- Kaleci: balistik uçuş, düşüş, kayma, düştüğü yerde doğrulma; havada durma ve ani iniş yok.
- Tribün: 16 kişi × 4 duruş, alkış, ritimli zıplama, takım renginde meşale ve duman, oyun durunca tribün planı.
- Model: kas hacmi ve hatları, oturan kol, manşet, dokuma, file panel, dikiş, arma, çorap ribi, ter.
- Kafa ve ayak vuruşunda oyuncunun yeri vuruşa kadar her karede yenilenir (koşarken 48 cm'ye varan kayma giderildi).

## v0.10.2 — 2026-12-23 (yayınlanmadı) · Baraj ve forma
Baraj omuz omuza durur, eller önde kavuşuk, vuruşta yerinde birlikte zıplar, sonra dağılır (`match2d.js`, `match3d.js`). Koşarken forma eteği gövdeye yakın kalır.

## v0.10.1 — 2026-12-23 · Baş ve bakış
Baş artık gövdeyle savrulmuyor: bakış hedefi (top, koşu yönü, omuz kontrolü) dünyada seçilir, yay ile döner, boyun sınırlarında durur. Kod: `js/match3d.js` › `bakis`.

## v0.10.0 — 2026-12-23 · Maç motoru
On aşamalı geliştirme komutu uygulandı. Dosya dosya değişiklik: `doksan/onizleme/DEGISIKLIKLER.md`. Ölçümler ve eksikler: `doksan/onizleme/TEST_RAPORU.md`. Kariyer kaydı ve şema değişmedi.

## v0.9.0 — 2026-12-23 (dal `doksan/v0.9-akicilik`, yayınlanmadı) · Akıcılık
**Hareket:** pas alan ve top süren oyuncu sabit hızla kaymıyor; kendi hızından başlayan sürekli bir eğriyle koşuyor (`glide`), hızlanma ve frenleme insan sınırında (`steer`). Hakemler de aynı kurala bağlı.
**Takım yerleşimi:** topsuz takım arkadaşları birbirine 6 m'den fazla yaklaşınca açılıyor.
**Oyuncu:** ada bağlı koşu tarzı (adım boyu, kol salınımı, dirsek, omuz, gövde eğimi), karşı bacakla kol salınımı, gevşek kıvrık parmaklar, her ayağın altında temas gölgesi. Boş oyuncu el kaldırıp top ister, oyun durunca elini beline koyar, çevresini kolaçan eder.
**Çim:** yeni zemin: yaprak yaprak çizilmiş doku, öbek ve kuruluk farkları, kenarı düzensiz biçme şeritleri, ceza noktası/kale önü yıpranması, çime işlemiş çizgi boyası. Yakın kameralarda 3B yapraklar zeminle aynı renk işlevini, ışığı ve gölgeyi kullanır (telefonda 45 bin, kalite düşünce azalır). Doku ölçeği piksel boyuna göre kademe değiştirir, her kamera uzaklığında keskin kalır. Yeni dosya inmez; dokular cihazda üretilir.
**Forma fiziği:** etek ve sırt yaylı kumaş gibi davranır (rüzgârda arkada şişer, frende öne savrulur, dönüşte açılır, adımda zıplar); şort bacağa göre savrulur. Kıvrımlar gövde burulması ve adımla yer değiştirir; yağmurda kumaş ağırlaşır. Tekrar görüntülerinde de kaydedilir (`clothLive`, `clothStep`).
**Işık:** gündüz sıcak güneş ve gökyüzü/çim yansıması; gece dört projektör, arkadan kenar ışığı; ince kumaştan ışık geçişi; köşe kararması azaldı.
**Açık oyun motoru:** 3D'de gol pozisyonları arasındaki oyun artık gerçek zamanlı (`flowStep`): top sürme, pas kararı, pas arası, pres, müdahale, sahipsiz top, topsuz koşu. Süreyle el değiştirme yok. Ayrıntı ve ölçüm: `DOKSAN_MAC_RAPORU.md`. Kalıcı test: `open-play.spec.cjs`.
**Gerçek hareket kayıtları:** elle yazılmış pozların büyük kısmı gerçek insan kaydıyla değişti (`data/match3d/moves.bin`, 187 KB, CMU mocap; araç: `tools/match3d/moves.py`): 5 ve 7 m/sn koşu, savunma kayması, üç ayrı duruş, beş ayrı futbolcunun top vuruşu, kaleci el atışı, fren, iki gol sevinci, eller belde. Bilek ve parmaklar kolun devamı gibi durur.
**Pas:** pas öncesi gövde açılır, en çok ±49° döner; arkaya dönerek pas yok. Rakibin önce varacağı pas atılmaz. Kısa, sert, dış ayak, havadan pas ve degaj ayrı. Golcü ceza sahasına girmeden top geri çıkarılmaz (`yetisince`).
**Kaleci:** topu göğsünde tutar, elle atar ya da degaj yapar; hazır duruşu ve kale vuruşu gerilmesi yenilendi.
**Topa temas:** top artık yalnız ayak değince yön ve hız değiştirir. Senaryolu bölümlerde topu oyuncuya yapıştıran takip ve ekrandaki top yumuşatması kaldırıldı; oyuncu topa gider, gövde ve ayak dokunuşa uzanır. Ayak topa 0,30 m'den uzakken olan dokunuş: %46 → %4-5 (150 sn'lik kayıtlar).
**İkili mücadele:** omuz omuza yaslanma, hava topunda rakip de sıçrar, ilk kontrol hareketi.
**Yakın çekim:** oyuncunun çevresindeki renk halesi giderildi (alan derinliği öndeki rengi arkaya taşımıyor).
**Animasyon:** karşılama, ayakta müdahale, sendeleme, top saklama, göğüsle kontrol.
**Yüz ve saç:** gözenekli ten, doğal göz, göz altı ve burun gölgesi, başa oturan saç, oyuncuların yaklaşık üçte birinde kısa tıraş.
**Top fiziği:** yol vuran ayağa, ayağın yüzüne (iç/dış/üst) ve koşu yönüne göre hesaplanır (`strike`, `launch`): falso, hava ve çim direnci, sekme, sert yerden pasta kayma, uzak şutta hafif yalpalama, sekme sonrası kalan falso. Top ayaktayken gövdenin baktığı yönde durur, yakın rakibe karşı beden araya girer.
**Top kapma:** rakip yetişmeden top el değiştirmez (`contest`): ayak uzatır, top boşa çıkar, koşup alır.
**El değiştirme (kök neden):** yeni pozisyon rakibe geçince top vuruşsuz ona gidiyordu (`continueClip`). Artık hatalı pas, ikili mücadele ya da sahipsiz topa koşu ile olur; 13 el değiştirmenin hepsi 1,05 m içinde temasla. Köşe vuruşunda vuran oyuncu görünür.
**Ani duruş:** pasa koşanın hızı korunur, top önüne atılır; çalım yiyen ve top kaptıran donmaz, sendeleyerek yavaşlar. 0,17 sn'de 3,2 m/sn'den büyük hız değişimi (3 dk 50 sn, 22 oyuncu): 36 → 17.
**Yağmur:** sahayı boydan boya kesen beyaz çizgi hatası giderildi (damlanın iki ucu ayrı sarılıyordu); ince, uçları sönen damlalar. Yağmurlu gündüz ışığı daha kontrastlı, formalar ıslak parlar.
**Panolar:** 16 sponsor, BABA. oyunları kendi renkleriyle. Damen için görselli yuva hazır (`SPONSOR_IMG`), logo dosyası bekleniyor.
**Kamera:** TV açısı biraz daha yakın, telefonda ayrıca yakınlaşır.
**Ölçüm (önce → sonra):** oyuncu yolunda ivmenin %99'luk değeri 19,9 → 10 m/sn²; aynı takımdan 2,5 m içinde koşan çift 1,06 → 0,07 (kare başına).
**Kayıt:** kariyer kaydı ve şema değişmedi.

## v0.8.0 — 2026-12-23 (dal `doksan/v0.8-hareket`, 23 Aralık 2026 canlıda) · 3D hareket
**Eklenen:** iki eklemli ters kinematik: yerdeki ayak kilitlenir, vuran ayak topa, kalecinin elleri topa ulaşır; top sürerken ayak topa dokunur. Vuruş koşusunda adımlar destek ayağına göre ayarlanır. İvmeye göre gövde yatışı, eylemsizlikli poz geçişi, yaylı dönüş ve kamera, oyuncularda hızlanma ataleti, gövdelerin iç içe geçmemesi.
**Değişen:** kaleci topa yüzü dönük yan adımla yer değiştirir; kurtarışta topun gerçek noktasına uzanır, tutunca topu elinde tutar. Forma kolu kola oturur, parmaklar gevşek.
**Yüz ve saç:** her oyuncuya adına göre sabit yüz hatları, baş ölçüsü, sakal, saç çizgisi ve kademeli yan kesim (gölgelendiricide; yeni dosya inmez). Boyun boşluğu kapandı, omuzlar inceldi, ten turuncuya kaçmıyor.
**Düşme, kayma, kafa vuruşu:** aşamalı hareket dizileri; gövde çime oturur, eller yere dayanır, kafa vuruşunda sıçrama topun yüksekliğine göre. Pas alırken ayak topa uzanır.
**Atak akışı:** ileri bölgeye taşınan top artık orta sahaya geri verilmiyor. Bitiriş topun gerçek yerinden kurulur: golcü kaleye gider, çizgiye inen ortalar ya da içeri çıkarır, ortadaki ara pas verir. 120 pozisyonda, 62. metreden sonra 5 metreden uzun geri pas: 155 → 7 (kalanı en çok 6 m). Yeni otomatik test: `attack-flow.spec.cjs`.
**Ölçüm (önce → sonra):** koşuda yerdeki ayağın kayması 1,5 → 0 m/sn (ortanca); en sert poz sıçraması yarıdan az; vuruşta ayak-top uzaklığı 0,50 → 0,15 m; kurtarışta el-top 0,26–0,71 → 0,09–0,27 m.

## v0.7.0 — 2026-12-22 (YAYINDA) · Aşama 07 (ilk bölüm)
**Eklenen:** `finance-engine.js`: bilet, kombine, VIP loca, mağaza, forma, sponsor, yayın, Avrupa, lig ödülü; maaş, prim, teknik ekip, tesis, stadyum, seyahat, altyapı, menajer komisyonu (%5), vergi (%20). Taksitli transfer (yarısı şimdi, +%6), kredi çekme/ödeme, borç sınırında transfer yasağı, başkan desteği. Finans kartı: gelir tablosu, beklenen sezon sonucu, geçmiş sezonlar.
**Değişen:** gelirler lige göre ölçeklenir; popülarite yükseldikçe daha yavaş artar. Kasa eksiye düşmez, yerine kredi açılır.
**Düzeltilen (B2):** işlem yapılmayan 20 sezonda kasa 250–520 M€ yerine 0–270 M€ (6 kariyer ölçümü; Trabzonspor üst uç).
**Kayıt:** mevcut kasaya dokunulmaz. `eco`, `led`, `books`, `dues`, `loan` isteğe bağlı alanlar; şema 3 aynı. Eski kayıtta gelir ölçeği kadro maaşına göre bir kez ayarlanır.
**Açık:** maaş/transfer bütçesi ayrımı, sponsor pazarlığı, bilet fiyatı seçimi.

## v0.6.0 — 2026-12-22 (YAYINDA) · Aşama 05
**Eklenen:** 4 yeni diziliş (4-3-1-2, 3-4-3, 3-4-2-1, 5-4-1; toplam 10). Sürükleyerek özel diziliş; mevki bölgeden belirlenir, kural dışı bırakış geri döner, ok tuşları çalışır. Oyuncu başına görev (Savun / Destekle / Hücum et). 7 hazır taktik. Alan / adam markajı (maç içinde de).
**Değişen:** rol ve görev toplam puana eklenmiyor; maç motorunda oyuncunun yerini, şut, orta, pas ve top kesme davranışını değiştiriyor. Rol seçilmemişse "Dengeli".
**Düzeltilen:** yüksek hat, dar oyun ve hücum tercihleri motorda bedelsiz üstünlük veriyordu; savunma tercihleri savunmayı zayıflatıyordu. 1300'er maçlık eşit takım ölçümüyle dengelendi. Kadro sekmesinde her dokunuşta ekran yeniden solarak açılmıyor.
**Kayıt:** `cf` ve `duty` isteğe bağlı alanlar; şema 3 aynı. Eski sürüm kaydı açarsa hazır dizilişe döner.
**Maç içi:** canlı maçta ve devre arasında diziliş, rol ve görev değiştirme; yalnız o maçta geçerli, 2D/3D sahada oyuncular yeni yerine koşar.
**Rakip:** oyun anlayışı ve güç farkına göre pres, hat, genişlik, tempo talimatı; 28., 46. ve 63. dakikada senin talimatına karşı hamle. Beklenen plan rakip analizinde görünür.
**Açık:** rakibin bireysel görev ve farklı diziliş kullanması.
 
## Aşama 05 · İlk taktik güncellemesi (geliştirme dalı)
- Canlı maçta genişlik seçimi. Pas alacak oyuncunun konumu ve kanat tercihi genişliğe, pas süresi tempoya, savunma bloğu ve ofsayt çizgisi hat talimatına göre değişir. Düşük pres orta presten ayrıldı.
- Ayarlar her yenilemede temel oyun planından hesaplanır. Kayıt şeması değişmedi.
- Denge katsayıları oyun varsayımıdır. Mobil tarayıcıda görsel doğrulama ve 3D saha takibi açık.
- Katalog testinde kariyer için güncel doksan.webp yolu beklenir.

## v0.5.0 — 2026-12-22 (YAYINDA)
**Eklenen:** 3D maçta 60/90/120 Hz desteği: simülasyon sabit 1/60 sn adımla ilerler, görüntü her ekran karesinde ara konumla çizilir. Ekran hızı ölçülür, kalite altı basamak arasında kendiliğinden ayarlanır. Kalite düğmesi (Otomatik / Akıcı / Sinema) ve gerçek FPS göstergesi. Ortam gölgesi, çatı gölgesi, tribünde ışık ve derinlik.
**Değişen:** film tipi ton eşleme (AgX) ve renk ayarı; çim, ten, forma ve tribün renkleri. Uzak oyuncular ve gölgeler sade modelle çizilir: kare başına yaklaşık 672 bin yerine 175–210 bin üçgen.
**Düzeltilen:** yakın plandaki çimde siyah noktalar.
**Doğrulanmayan:** gerçek cihazda 120 FPS (geliştirme ortamında ekran kartı yok).

## v0.4.0 — 2026-12-22 (YAYINDA)
**Eklenen:** olay tabanlı maç motoru: pas, çalım, baskı, ofsayt, orta, korner, serbest vuruş, penaltı, blok, kurtarış, ikili mücadele. xG modeli. Uzatma dakikaları. Rakip teknik direktör skora göre taktik ve oyuncu değiştiriyor. Rapora oyuncu istatistikleri.
**Değişen:** skor artık dakikalık gol olasılığından değil, sahadaki olaylardan çıkıyor. Rapor, anlatım, 2D/3D pozisyonlar ve hızlı simülasyon aynı olayları kullanıyor. Oyuncu notu yapılanlardan hesaplanıyor. Play-off ve Avrupa maçların da bu motorla.
**Düzeltilen:** beyaz formalı takımın gol yazısı okunmuyordu; ikinci sarıdan rakip hiç atılmıyordu; iki oyuncu aynı anda sakat/cezalıysa aynı yedek iki mevkiye yazılıyor, takım 10 kişi oynuyordu.

## v0.3.0 — 2026-12-22 (YAYINDA)
**Eklenen:** oyuncu başına 38 özellik ve mevkiye göre ağırlıklı güç; 8 gizli özellik ve kişilik; oyuncuya göre değişen zirve yaşı; günlük form; yıpranma ve sakatlık geçmişi; oyuncu kartında ayrıntılı profil ve veri kaynağı notu.
**Değişen:** haftalık gelişim formüle bağlandı (yaş, potansiyel açığı, antrenman, oynama, uyum, profesyonellik, kondisyon). 22–28 yaş da gelişebilir; sezon sonu ani sıçraması kalktı. Antrenman türü hangi özelliğin gelişeceğini belirler. Bitiricilik ve oyun görüşü golcü/asist seçimini, dayanıklılık yorulmayı, yatkınlık sakatlığı etkiler.
**Kayıt:** şema değişmedi; eski oyuncuların gücü ve potansiyeli aynı kalır.

## v0.2.0 — 2026-12-22 (YAYINDA, ae0c472)
**Eklenen:** yaşayan dünya: rakip kulüpler yaşlanır, genç yetiştirir, transfer yapar, borca girer, teknik direktör ve oyun anlayışı değiştirir. Lig tablosunda kulübe dokununca kulüp penceresi; "Futbol dünyası" haberleri; rakip analizinde teknik direktör ve oyun anlayışı.
**Değişen:** pazar artık rakiplerin güncel kadrosunu gösterir; ödediğin para satan kulübe gider, sattığın oyuncu alıcının kadrosuna girer. Rakipler geliştiği için hiçbir şey yapmadan yükselmek zorlaştı.
**Düzeltilen:** uygulama her açılışta önbelleğini silmiyor, kariyer çevrimdışı açılıyor; sıradaki maç kutusunda takım adları okunuyor.
**Kayıt:** şema 3; eski kayıtlar aynı kadro ve güçle geçer. Boyut yaklaşık 42 → 130 KB.

## v0.1.0 — 2026-12-22 (YAYINDA, v0.2 ile)
**Düzeltilen:** çift yükselme; bozuk kaydın üzerine yazılması; yabancı lige Türk kulübü girmesi; kaybolan kulüpler; BAY haftasında kilitlenme; 20 takımlı ligde eksi ödül; sessiz kayıt hatası.
**Eklenen:** lig motoru (fikstür, gerçek play-off, eşzamanlı yükselme/düşme, kalıcı lig dünyası); kayıt yöneticisi (IndexedDB, çoklu kariyer, yedek, elle kayıt, JSON dışa/içe aktarma, kurtarma ekranı); sezon sonu özeti; Kayıtlar penceresi; çift yükselmiş eski kayıtlara "doğru lige geç" seçeneği.
**Değişen kural:** play-off artık şans oranı değil maç. 1. Lig 3–7. sıra, 2. Lig 2–5. sıra. 2. Lig gruplarından toplam 3 kulüp çıkar.
**Testler:** `node --test 'doksan/tests/**/*.test.cjs'` · tarayıcı: `doksan/tests/regression/browser.spec.cjs` (kök dizini 4173 portunda sun).
**Geri dönüş:** eski sürüm yeni kayıtları açar (`v:1` korunur).
