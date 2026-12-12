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

## 2. Sokak seviyesi ve performans

Önce balkonları ada bazında grupla. Uzakta cam ve korkulukları sadeleştir. Ardından Yıldızlı Değirmen Sokak’ta bina ve balkon kapıları, basamaklar, istinat duvarları, yağmur olukları ve kaldırım rampaları ekle. Yol ve yaya güzergâhlarına taşmayı iki yönde sürerek kontrol et.

Her eklemede aynı 60 saniyelik rotayı gündüz ve yağmurlu gece koşullarında üç kez ölç. Orta sınıf telefonda 30 FPS, masaüstünde 60 FPS hedefle. Kare süresinin 95. yüzdeliğini ve bellek kullanımını kaydet. Hedef aşılırsa önce uzak ayrıntıları azalt.

## 3. Trabzon’a özgü çevre

Ganita ve Moloz kıyısında dalgakıran, deniz korkuluğu, oturma alanları ve yön tabelalarını konumlandır. Boztepe’de keskin dağ siluetini yumuşat, yamaçlara kademeli konut ve bitki kümeleri ekle. Referans fotoğraflarla üç sabit kamera açısından kıyı çizgisini, bina ölçeğini ve görüş mesafesini karşılaştır.

## 4. Karadeniz havası

Mevcut hava sistemindeki yağış ve ıslaklık değerlerini asfalt pürüzlülüğü, birikinti, lastik spreyi ve kıyı pusuyla eşleştir. Yağış kesilince zemini kademeli kurut. Gece far ışığında şeritlerin okunabilirliğini ve tünel çıkışındaki pozlamayı ölç.

## 5. Şehir yaşamı

Dolmuş duraklarını yaya rotalarıyla birleştir. Park edilmiş araçları ve saat bazlı trafik yoğunluğunu pilot bölgeden başlayarak ekle. On dakikalık sürüşte kavşak tıkanması, yaya çakışması ve sahne yeniden yüklenirken bellek artışını kontrol et.
