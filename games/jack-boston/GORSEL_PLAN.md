# Jack Boston görsel planı
- Ultra piksel oranı en fazla 2, mobil Yüksek en fazla 1,6. Mobil Otomatik Orta’dan başlar.
- Otomatik kalite 40 FPS altında en az 10 saniye arayla düşer. Art arda üç 25–34 FPS ölçümü kaliteyi korur.
- Beş PBR yüzey, dünya ölçekli UV, makro renk varyasyonu ve canvas geri dönüşü. Roughness doğrudan JPG’den alınır. Mobilde 512–1024 px dokular GPU yüklemesinden sonra CPU belleğinden bırakılır.
- PMREM ile gündüz/gece HDRI geçişi (gece haritası oyun sırasında IBL 0,05’i aşınca yüklenir), ACES pozlama, sıcak–soğuk ışık ve üstel sis. HDRI yalnız ortam ışığı ve yansımaları besler.
- Yüksek/Ultra’da UnrealBloomPass. Orta ve üstünde FXAA, vinyet, renk derecelendirme ve isteğe bağlı kontur/gren.
- Kaportada vernik, yansıtıcı cam ve yağmurda 0,15’e inen asfalt pürüzlülüğü. Mobilde yalnız Ultra kaporta verniğini kullanır.
- Boston ve Trabzon’da sekiz 512 px, kalite 75 JPG tabela/vitrin, ±50 gölge alanı, fener huzmesi ve hareketli su. Mobilde PointLight ve toz yalnız Yüksek/Ultra’da çalışır.
- Sırada fiziksel telefonda FPS, doku belleği ve gece parlaması ölçümü ile model yenilemeleri var.

## Aşama 7
- Gece ve yağmurda lacivert ortam dolgusu ve sis, amber yerel ışıklar ve daha kontrollü pencere/bloom parlaması.
- Yağmurda asfalta değişken pürüzlülük, birikinti maskesi ve soğutulmuş PMREM yansıması. Far ve lamba havuzu kenarları yumuşatıldı.
- Gündüz pozlaması 0,93. Kaldırım taşı daha koyu, fıskiye suyu düşük pürüzlülüklü ve dalgalı.
- Mobilde yoğun yağmur, damla halkaları, birikinti ayrıntısı ve ikinci su-normal örneği Yüksek/Ultra’da çalışır.
