# Aşama 01 — Oynanabilir prototip

Fizik 60 Hz sabit adımlı. Çizim son iki durum arasında ara değerleme yapıyor. Çarpışma çözümünde ters kütle, hız darbesi, konum düzeltmesi ve hızlı hareket için uyarlamalı alt adımlar kullanılıyor. Top çizgiyi bütünüyle geçince oyun tek gol kaydediyor. Rakip topun beklenen konumuna göre şut açısı seçiyor.

İlk testte hareketsiz oyuncuya karşı düz hücum kilitleniyordu. Hedefi kale merkezinden kaydırdıktan sonra rakip gol testini geçti. Vite çıktısında SDK yorumundaki kapanış etiketi kaçış karakteriyle düzeltildi.

- Node testleri 6/6. Hareket, şut, çarpışma, sekiz sahada yüksek hız, gol, yeniden başlatma, süre, altın gol ve rakip.
- Playwright Chromium ile masaüstü, yatay mobil emülasyonu, yerel maç, BABA. kartı, dist ve çevrimdışı yeniden yükleme geçti. Görüntüler docs altında.
- BABA. statik kontrolleri 24/24. Servis çalışanı güvenlik testi geçti.

Aşama 02–10 açık. Mevcut sahalar dikdörtgen ve bot kararları temel düzeyde. Ağ, penaltılar, özel saha düzenleyicisi, profil ve sıralama, ses, kayıt ve tekrar sistemleri sonraki teslimlerin kapsamındadır. Fizik testleri bütün uç durumların matematiksel garantisini vermez.

## Aşama 02 — Saha geometrisi, çarpışma ve maç kuralları

Sekiz saha ortak geometri tanımı kullanır. Beşinde yay, üçünde eğimli duvar vardır. Çarpışma çözümü yüzey normalini kullanır. Hızlı topun direğe ilk değdiği an hareket doğrusu ile genişletilmiş direk çemberinin kesişiminden hesaplanır. Dinamik gövdeler ve duvarlar alt adımlarla çözülür. JSON içe aktarma simetrik köşe geometrisini destekler. Görsel editör Aşama 07 kapsamındadır.

Santra geri sayımı, golü yiyen tarafın başlangıç konumu, son dokunuşa göre gol ve önceki takım arkadaşına asist, kendi kalesine gol, beraberlik seçimi ve son adımda eşitlik düzeltmesi eklendi. Rövanş son oynanan ayarları kullanır.

- 13 Node testi geçti. Her sahada beşe beş seyirci simülasyonu maç sonuna ulaştı.
- Playwright ile masaüstü ve mobil kontroller, saha önizlemesi, JSON kabulü ve reddi, kütüphane, Vite ve çevrimdışı açılış kontrol edildi. Görseller docs dizininde.
- BABA. statik bütünlük ve servis çalışanı kontrolleri geçti.

## Aşama 03 — Takım yapay zekâsı ve çevrimdışı modlar

11’e 11 seçeneği, 4-3-3 dizilişi, oyuncu değiştirme ve bilgisayara karşı penaltı serisi eklendi. Takım kararları sahanın fizik kurallarıyla hesaplanan ortak top tahminini kullanır. Botlar pozisyona göre baskı, destek, markaj, kaleyi koruma, şut, pas ve duvardan pas arasında seçim yapar. Top köşede kaldığında son dokunan taraf geri çekilerek çıkış alanı açar. Kısa dokunuşlar iki fizik adımı arasında kaybolmasın diye şut girdisi bir sonraki adıma kadar tutulur.

- 20 Node testi geçti. Sekiz stadyumda 22 oyunculu seyirci maçları ve Klasik sahada beş zorluk seviyesi maç sonuna ulaştı.
- Playwright Chromium ile masaüstü ve mobil emülasyonunda 11’e 11, oyuncu değiştirme, penaltı vuruşu ve kaleciye geçiş denendi. Önceki BABA. kartı, saha JSON, Vite ve çevrimdışı testleri geçti. Ekran görüntüleri docs/team ve docs/penalty adlarıyla kaydedildi.
- Bulut Chromium ölçümünde 11’e 11 seyirci modunda 10.000 tick çağrısı yaklaşık 615 ms sürdü. Bu ölçüm 9.087 aktif fizik adımı ile geri sayım ve gol aralarını kapsar. Çizim süresi ölçüm dışıdır.

## Aşama 04 — Menü, kontroller ve mobil görünüm

Hızlı maç, mod seçimi, oyuna dönüş, oynanış rehberi ve kişisel ayarlar ana menüye taşındı. Skor düğmesi veya Tab ile maç olayları görüntülenebilir. Kişisel ayarlar pitch.preferences.v1 anahtarında tutulur. Kamera yakınlığı, klasik görünüm ve piksel oranı yalnızca çizimi etkiler. Ana menüde oyun döngüsü durur. Menü hareketleri azaltılmış hareket tercihine uyar.

- 20 Node testi, 24 statik kontrol ve servis çalışanı güvenlik testi geçti.
- Playwright ile 1280 × 720 masaüstü, 844 × 390 yatay ve 390 × 844 dikey mobil emülasyonları geçti. Tuş atama, yeniden yükleme, mobil kontrollerin yerleşimi, eşzamanlı iki dokunma, menüye dönüş ve özete erişim denendi. Görseller docs/home-*.png dosyalarındadır.
- BABA. oyun kartı, santra, penaltı, 11’e 11, yerel maç, JSON saha yükleme, bağımsız Vite çıktısı ve çevrimdışı açılış doğrulandı. Tarayıcı testleri Chromium üzerinde çalıştı.

## Menü ve maç arayüzü güncellemesi

Gece stadyumu, forma simgesi, klavyeyle gezilebilen mod listesi, hızlı takım boyutu seçimi, ses ve tam ekran kontrolleri eklendi. Geniş ekranlarda maç ayarları ile saha önizlemesi yan yana gösterilir. Skor ve maç bildirimleri yeni menü tasarımını kullanır. Bu sürümde çok oyunculu seçenek aynı klavyede iki kişiliktir. Çevrimiçi çalışma ertelendi.

20 Node testi, üç ekran boyutunda arayüz testleri, Playwright oyun akışı, BABA. kartı, üretim paketi ve çevrimdışı açılış geçti. Ana menüden 11’e 11 başlatma, maç özeti ve menü sesi de test edildi.
