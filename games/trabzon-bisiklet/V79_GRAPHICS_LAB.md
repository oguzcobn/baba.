# VİRA v79 adayı — Graphics Lab & adaptif profil
Taban: main/v78 (48f528472c885044dea71017ac4720eeea572fa8). Mevcut PBR, kamera, bisiklet fiziği ve dünya sahnesi korunur. Sürüm henüz yayına alınmadı.

## Bu aşamada
- Normal oyunda ölçüm paneli, GPU sorguları ve karşılaştırma işçisi çalışmaz. Geliştirici kullanımı için oyun URL'sinde `?lab=1` (mevcut sorgu varsa `&lab=1`) kullan ve paneli aç.
- Son 240 geçerli aktif oyun karesinde FPS = 1000 / ortalama kare aralığı; P50/P95/P99, CPU kare duvar süresi, tüm render geçişlerinin çizim çağrıları ve üçgen sayısı, geometri/doku **adedi**, çözünürlük ve profil. Örnek sayısı görünür. GPU süresi WebGL2 EXT_disjoint_timer_query_webgl2 varsa her 15 karede bir asenkron örneklenir; disjoint sonuçlar atılır. Bu ölçüm ek yük içerir; CPU duvar süresi sürücü beklemelerini de içerir. Doku byte belleği tahmin edilmez.
- Kareyi yakala: WebGL tuvali aynı kare sonunda PNG olarak alınır; HUD dahil değildir. Son çekim anının kamera konumu, quaternion, FOV, hava indeksi, profil ve çözünürlük bilgileri JSON'a eklenir.
- Yerel referans ve yakalanan veya yüklenen render dosyası karşılaştırılır. Aynı boyut, opak pikseller, 8×8 minimum, 2.073.600 piksel maksimum. Kırpma, ölçekleme, pozlama değiştirme ve hizalama otomatik yapılmaz. Dosya sunucuya gönderilmez. Hesaplama ayrı worker'da.
- CIEDE2000: 8-bit sRGB -> lineer sRGB -> XYZ -> CIELAB (D65), kL=kC=kH=1. Ortalama ve 95. yüzdelik; fark haritasında 0 siyah, 5 turuncu, 10+ kırmızı. Sharma, Wu ve Dalal (2005) ek test çiftlerinden yedisi simetrik olarak kontrol edildi.
- SSIM: Rec.709 ağırlıklı sRGB luma, örtüşmeyen 8×8 bloklar (kenar blokları dahil), nüfus varyansı, C1=(0.01×255)^2, C2=(0.03×255)^2. Piksel sayısına göre ağırlıklı ortalama. Klasik 11×11 Gaussian SSIM ile eşdeğer değildir. PSNR RGB 8-bit MSE; birebir eşit görüntüde JSON psnr:null ve identical:true.
- Performans: gereksiz renderer.setSize çağrısı kaldırıldı (boyut aynıysa yalnız pixel ratio değişebilir). Balanced PC ve Low Mobile profilleri yük kalktıktan sonra dört uygun saniye penceresi ile yukarı dönebilir; 5 dakikalık mobil kilit korunur. Harita/arka plan ve elle profil değişimlerinde geçici ölçümler sıfırlanır. Gerçek FPS kazancı henüz doğrulanmadı.

## Test
```sh
cd games/trabzon-bisiklet
node testler/akicilik17.cjs
node testler/alan19.cjs
node testler/profil20.cjs
node testler/grafik79.cjs
node testler/grafik-lab79-browser.cjs # Playwright + Chromium gerektirir
```
İlk dört Node testi yerelde geçti. Yerel Chromium başlatılamadı (çalıştırılabilir dosya eksik); tarayıcı fixture testi PR CI için eklenmiştir. Fixture gerçek VİRA veya fiziksel GPU benchmark'ı değildir.
Meydan, Uzun Sokak, Erdoğdu, gece/yağmur, masaüstü ve mobilde tam oyun testleri **bekliyor**. Referans fotoğraf sağlanmadı; gerçek cephe ΔE00/SSIM sonucu yok.

## Sonraki aşama
1. Aynı hava, kamera, çözünürlük, cihaz ve oynanış rotası ile 30 s ölçüm, en az 3 tekrar. Soğuk ve sıcak başlangıçları ayır.
2. Meydan için lisanslı/kullanıcının referans fotoğrafı, bilinen kamera konumu ve gerçek ölçü. Renk yönetimi, geometrik hizalama, pozlama ve dinamik nesne maskesi.
3. Çizim çağrısı ve üçgen maliyetine göre instancing/LOD pilotu ve cam, asfalt, taş PBR kalibrasyonu. Ölçülebilir görsel veya performans farkı olmayan değişiklikleri ana sürüme taşıma.
4. Yayın onayı sonrasında ana dalda sürüm bağlantıları ve service worker cache versiyonunu eş zamanlı artır.
