# Trabzon Drive 3D · Şehir geliştirme planı

## 1. Yıldızlı apartmanları — uygulandı

![Yıldızlı’da yeni cepheler](yildizli.png)

Oyun kamerasıyla aynı noktadan alınan [önceki görüntü](once.png) ile karşılaştırın. Bu çalışma oyundaki OSM tabanlı bina sınırlarını kullanır. Cepheler gerçek adreslerin birebir kopyası değildir.

- Duvar başına pencere sayısı kenar uzunluğundan hesaplanıyor. Pencereler temelin üzerinde başlıyor ve kat sayısına uyuyor.
- Cam, doğrama, perde, denizlik, klima dış ünitesi ve sıva ayrıntıları mevcut altı doku çiftinde üretiliyor. Gece ışığı pencere çerçevelerini ve perdeleri izliyor.
- Dört ve üzeri katlı binalarda balkonlar yakın yola dönük uygun duvar boyunca uzanıyor. Döşeme, cam ve metal parçalar üç InstancedMesh kullanıyor.
- Harita, araç fiziği, yol ağı ve çarpışma sınırları korunuyor. Giriş kapıları, balkon kapıları ve çevre düzenlemesi sonraki aşamada.

### Doğrulama

9f964a5 tabanıyla karşılaştırma için Chromium ve yazılımsal WebGL kullanıldı. Yalnızca Yıldızlı sahnesinde 39 bina oluşturuldu. Kamera (321.09, 23.31, 562.72), hedef (303.09, 23.31, 584.72), dikey görüş açısı 58°, çözünürlük 960 × 540. Gölgeler kapalıyken gündüz ve gece tek kare ölçümleri aşağıda.

| Ölçüm | Önce | Sonra |
|---|---:|---:|
| Çizim çağrısı | 156 | 146 |
| Üçgen | 14.636 | 26.900 |

Bu örnek kare tüm oyun için FPS tahmini vermez. Tam oyunda ayrıca BMW ile sürüş başlatıldı ve hız göstergesi kontrol edildi.

## 2. Sokak seviyesi ve performans — uygulandı

![Yıldızlı apartman girişleri](sokak.png)

- Yola dönük cephelerde giriş kapısı, sundurma, basamaklar, yağmur iniş borusu ve balkon kapıları eklendi. Eğimli girişlerde alçak istinat duvarları kullanılıyor.
- Kaldırım taşları, bordürler ve kavşak yaklaşımında alçalan yüzeyler oluşturuldu. Uygun girişlerden yakındaki kaldırıma taş yaya bağlantıları uzanıyor. Bu öğeler görsel amaçlı. Yaya rotaları ve araç çarpışma sınırları değişmedi.
- Bina ayrıntıları 64 metrelik 10 bölgeye ayrıldı. Kamera bölge merkezinden 105 metre uzaklaşınca yalnızca balkon döşemesi ve giriş kapısı korunuyor. 215 metreden sonra ek parçalar çizilmiyor. Yaklaşırken geçiş mesafesi kısaltılarak sınırdaki titreşim önleniyor.

### Ölçüm

5c24e4c sürümüyle aynı Yıldızlı test sahnesinde karşılaştırma yapıldı. Kameranın X ve Y koordinatları ile hedef sabit tutuldu.

| Kamera Z | Önceki üçgen | Yeni üçgen | Önceki çizim çağrısı | Yeni çizim çağrısı |
|---|---:|---:|---:|---:|
| 562,72 | 26.900 | 20.088 | 146 | 152 |
| 437,72 | 31.518 | 29.734 | 410 | 422 |
| 94,72 | 37.018 | 28.562 | 746 | 744 |

İlk konuma dönüldüğünde başlangıçtaki ayrıntı düzeyi geri geldi. Yakın ve orta planda çizim çağrıları arttığı için gerçek cihazda kare süresi ayrıca ölçülmeli.

### Kalan saha testleri

Yıldızlı Değirmen Sokak’ı iki yönde sürerek kaldırım ve yaya bağlantılarını kontrol et. Her eklemede aynı 60 saniyelik rotayı gündüz ve yağmurlu gece koşullarında üç kez ölç. Orta sınıf telefonda 30 FPS, masaüstünde 60 FPS hedefle. Kare süresinin 95. yüzdeliğini ve bellek kullanımını kaydet. Hedef aşılırsa önce uzak ayrıntıları azalt.

## 3. Ganita, Moloz ve Boztepe — uygulandı

Limanın Moloz tarafındaki 160 metrelik kıyı şeridine iki ahşap seyir iskelesi, banklar, aydınlatma direkleri, korkuluklar ve kayalık kıyı koruması eklendi. Tabelalar yol tarafından okunabiliyor. İskeleler araç sürüş alanının dışında kalıyor.

Boztepe yamaçlarında 40 konut ve 87 ağaç yerleştirildi. Evlerin temel yüksekliği dört köşedeki arazi kotuna göre değişiyor. Deniz cephesinde balkonlar, taş kaplı temeller ve eğime bağlı giriş basamakları var. Uzak dağlarda sivri zirveler yumuşatıldı. Açık havada kar sınırı yükseltildi.

### Oyun içi karşılaştırma

Aşağıdaki görüntüler aynı kamera konumları ve 61° görüş açısıyla Chromium'da alındı. Yerleşim oyun haritasına göre tasarlandı. Gerçek Trabzon fotoğraflarıyla coğrafi doğrulama yapılmadı.

| Konum | 2. aşama | 3. aşama |
|---|---|---|
| Ganita yürüyüş yolu | ![Ganita yürüyüş yolu](phase2-ganita.png) | ![Ganita yürüyüş yolu](stage3-ganita.png) |
| Moloz kıyısı | ![Moloz kıyısı](phase2-moloz.png) | ![Moloz kıyısı](stage3-moloz.png) |
| Boztepe yamaçları | ![Boztepe yamaçları](phase2-boztepe.png) | ![Boztepe yamaçları](stage3-boztepe.png) |
| D-010 yol görünümü | ![D-010 yol görünümü](phase2-sahil.png) | ![D-010 yol görünümü](stage3-sahil.png) |

### Yol ve görüntü kontrolleri

Ana yolun 360 ve altı bağlantı yolunun 420 merkez örneğinde oyunun araç çarpışma denetimi çalıştırıldı. Hem 9e48191 sürümünde hem yeni sahnede bu 780 noktada engel bulunmadı. Kontrol tüm şeritleri veya yol dışını kapsamıyor. Kıyıdaki kayaların üst sınırı yürüyüş yüzeyinin altında tutuldu. Gerçek telefonda performans henüz ölçülmedi.

## 4. Karadeniz havası — uygulandı

| Kuru yol | Sağanak |
|---|---|
| ![Kuru asfalt](stage4-kuru.png) | ![Kıyıda sağanak](stage4-yagmur.png) |
| Gece ve lamba yansımaları | Boztepe tünel çıkışı |
| ![Yağmurlu gece](stage4-gece.png) | ![Tünel çıkışı](stage4-tunel.png) |

- Ana yol, yan yollar ve drift alanında su tabakası yağışla büyüyor. Asfaltın pürüzlülüğü ve yol tutuşu su çekildikçe kademeli olarak eski değerine dönüyor. Birikinti konumları yüzey üzerinde sabit. Işık yansımaları gökyüzü rengi ve en yakın altı lambanın konumundan hesaplanıyor.
- Kıyıda pus yoğunluğu artıyor. Yağmur bulutları güneş parlamasını azaltıyor. Gece farları ve sokak aydınlatması ıslaklığa tepki veriyor.
- Arka tekerleklerden çıkan su spreyi hız ve su miktarıyla değişiyor. Tünelde yeni sprey üretimi duruyor. Tünel giriş ve çıkışında birikintiler ile kamera pozlaması kademeli değişiyor.

### Kontroller

Chromium ve yazılımsal WebGL ile oyun açılışı ve sürüş denendi. İlk üç kare aynı kıyı kamerasından alındı. Son kare için kamera tünel çıkışına taşındı. Hava geçişinde zamanı hızlandırmak için oyunun hava güncelleme fonksiyonu doğrudan çalıştırıldı. Sağanak sonrası açık havaya geçişte ölçülen değerler aşağıda.

| Geçen oyun süresi | Yüzey suyu (0–1) | Tutuş çarpanı |
|---|---:|---:|
| 0 sn | 0,920 | %74,0 |
| 18 sn | 0,338 | %90,2 |
| 60 sn | 0,033 | %99,0 |
| 120 sn | 0 | %100 |

Sprey testi 27 m/sn hız girdisiyle yapıldı. Islak yolda parçacıklar göründü, tünel durumu etkinleştirildiğinde dağıldı. Yansımalar yaklaşık hesaplanıyor. Gerçek cihazlarda mobil kare süresi ve tünelden sürüşle çıkış sırasında pozlama geçişi ayrıca kontrol edilmeli.

## 5. Şehir yaşamı

Dolmuş duraklarını yaya rotalarıyla birleştir. Park edilmiş araçları ve saat bazlı trafik yoğunluğunu pilot bölgeden başlayarak ekle. On dakikalık sürüşte kavşak tıkanması, yaya çakışması ve sahne yeniden yüklenirken bellek artışını kontrol et.
