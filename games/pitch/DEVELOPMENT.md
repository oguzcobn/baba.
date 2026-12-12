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
