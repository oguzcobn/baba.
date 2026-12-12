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

## 3. Trabzon’a özgü çevre

Ganita ve Moloz kıyısında dalgakıran, deniz korkuluğu, oturma alanları ve yön tabelalarını konumlandır. Boztepe’de keskin dağ siluetini yumuşat, yamaçlara kademeli konut ve bitki kümeleri ekle. Referans fotoğraflarla üç sabit kamera açısından kıyı çizgisini, bina ölçeğini ve görüş mesafesini karşılaştır.

## 4. Karadeniz havası

Mevcut hava sistemindeki yağış ve ıslaklık değerlerini asfalt pürüzlülüğü, birikinti, lastik spreyi ve kıyı pusuyla eşleştir. Yağış kesilince zemini kademeli kurut. Gece far ışığında şeritlerin okunabilirliğini ve tünel çıkışındaki pozlamayı ölç.

## 5. Şehir yaşamı

Dolmuş duraklarını yaya rotalarıyla birleştir. Park edilmiş araçları ve saat bazlı trafik yoğunluğunu pilot bölgeden başlayarak ekle. On dakikalık sürüşte kavşak tıkanması, yaya çakışması ve sahne yeniden yüklenirken bellek artışını kontrol et.
