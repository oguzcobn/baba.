# VİRA v20 — performans raporu (28 Aralık 2026)

Dal: `performance/v20` (taban: v19b, 2e689a0). 28 Ara 14:00 onayla v19e üzerine birleştirilip yayına alındı (sw.js baba-v338).

## Ölçüm ortamı ve sınırlar
- Ölçümler başsız Chromium + SwiftShader (yazılım çizici) ile yapıldı; **ekran kartı yok**. Bu yüzden gerçek FPS, GPU çizim süresi, gölge/yansıma maliyeti ve doku belleği ölçülemedi, tahmin edilmedi.
- Ölçülebilenler: oyun mantığının işlemci süresi (çizim kapalıyken `frame()`), kare başına çöp (JS heap artışı), GC sayısı, çizim çağrısı ve üçgen sayısı, derlenen program sayısı, yükleme süresi (yazılım çizicide).
- Kullanıcının isteğiyle (28 Ara 13:52) iki sürümün tam karşılaştırma koşusu yarıda durduruldu. Aşağıdaki öncesi/sonrası sayılar **aynı tarayıcı oturumunda eski ve yeni kodun sırayla çalıştırılmasıyla** alındı (A/B), ya da ayrıca belirtildi.

## Tespit edilen darboğazlar (v19b, Meydan)
| Alt sistem | ms/kare | çöp KB/kare |
|---|---|---|
| Kare (çizim hariç) toplam | 7,57 | 2128 |
| `traffic()` (yaya + araç) | 4,83 | 1917 |
| NPC.tik | 0,41 | 27 |
| OYN.guncelle | 0,28 | 43 |
| vis | 0,23 | 64 |
- `traffic()` tek başına kare işinin ~%64'ü ve çöpün ~%90'ı: her yaya 180 yayanın hepsine, her araç 128 aracın hepsine bakıyordu (O(n²)). 760-960 MB'lık yığında bu çöp, ölçümde 80-210 ms'lik kare takılmalarıyla birlikte görüldü.
- Yeni bölgeye ilk girişte gölgelendirici derleniyor: Meydan 55-57, Koton 15-16, Erdoğdu 8-9 program. Neden: çevre haritası sonradan yükleniyor, araç farı görününce spot ışığı sayısı 1→2 oluyor, sahne son işlem hedefine çiziliyor; bunların hepsi program anahtarını değiştiriyor.
- Çizim: Meydan'da ~890 çizim çağrısı (702 sahne + 167 gölge + son işlem), ~4,85 milyon üçgen; Koton önünde ~1180 çağrı, ~6,4 milyon üçgen.

## Yapılanlar
1. **Uzamsal karma ızgara** (`app.js` `Izg20`, `YGR` yaya 5 m, `ARG` araç 45 m; `trafik.js` `hedef_`): komşu araması yalnız çevredeki 9 hücrede. Adaylar eski dizi sırasıyla gezildiği için kararlar birebir aynı.
2. **Gölgelendirici ön derleme + ön yükleme** (`app.js` `DERLE20`): açılış ekranında oyundaki gerçek durumla derleme (son işlem hedefi, çevre haritası, gündüz, +1 araç farı, masaüstünde gece lambaları). Masaüstünde dokular ve ağ verisi de açılışta ekran kartına gönderilir (60'lık parçalar). Yalnız paralel derleme destekleyen tarayıcıda; Safari/iOS'ta (engelleyerek derlediği için) atlanır; bellek sınırlı telefon kipinde (`HFF.k>0`) yapılmaz; en çok 9 sn bekler. `?derle=1` ölçüm için zorlar.
3. **Cihaz profili + uyarlanır çözünürlük** (`akicilik.js` `PROFIL20`): Ultra PC 120 / High PC 90 / Balanced PC 60 / High Mobile 60 / Balanced Mobile 45 / Low Mobile 30. Tazeleme hızı ölçülür, hedef ekranın üstüne çıkmaz. Yüksek profillerde önce çözünürlük 0,05 adımla en çok %15 iner, sonra profil bir basamak iner; saniyelik pencerelerin 90. yüzdeliği, inmek için 2 kötü saniye, çıkmak için 4 iyi saniye (histerezis). Telefonda düşüşten sonra 5 dk profil yükselmez. Balanced PC ve Low Mobile'da eski kademe sistemi değişmeden çalışır. Görüntü düğmesinin ipucunda profil ve hedef görünür.
4. `index.html` sürüm ekleri `?v=20` (yalnız değişen 3 dosya).

## Öncesi / sonrası (ölçülen)
| Ölçüm | v19b | v20 |
|---|---|---|
| `traffic()` süresi, Meydan, 3 tekrar (aynı oturum A/B) | 6,11 / 4,63 / 4,29 ms | 1,90 / 2,28 / 2,04 ms |
| `traffic()` çöpü, aynı ölçüm | 2356 / 1926 / 2123 KB/kare | 469 / 604 / 416 KB/kare |
| Kare işi, Erdoğdu oto sürüş, 900 kare (aynı oturum A/B): ortanca / %1 en kötü (p99) / en kötü | 2,9 / 14,1 / 24,9 ms | 1,9 / 9,3 / 16,1 ms |
| Aynı ölçümde 16,7 ms'yi aşan kare | 2 | 0 |
| Bölgeye ilk girişte derlenen program: Meydan / Koton / Erdoğdu | 55-57 / 15-16 / 8-9 | 33* / 0 / 0 |
| Açılışta hazır program | 105 | 311 |
| Ön derleme + yükleme süresi (yazılım çizici, paralel derleme yok) | — | 66-73 sn ek |
- *Meydan'daki 33'ün 15'i gölge derinlik, 10'u son işlem programı; gerçek oyunda açılış filmi sırasında çizilen ilk 4 kare bunları zaten derliyor (ölçüm düzeneğinde bu kareler yoktu).
- **Eşdeğerlik**: ızgaralı arama her yaya/araç için eski tam tarama ile karşılaştırıldı; yaya 283.584 + 250.391, araç 101.988 kontrolde **0 fark**.
- Çizim çağrısı ve üçgen sayısı değişmedi (bu turda hedeflenmedi).

## Test senaryoları
| Senaryo | Durum |
|---|---|
| Meydan yoğun trafik ve yaya | ölçüldü (yukarıda) |
| Koton önü cam yansıması | ilk girişte derleme 15→0; cam gölgelendiricisi değişmedi; görsel karşılaştırma alınmadı |
| Erdoğdu'da bisiklet (oto sürüş) | ölçüldü (yukarıda) |
| Yüksek hızda otomobil | araç fiziği sürülerek test edilmedi; 30 m/s ana yolda hızlı akış yalnız v19b'de ölçüldü (p99 103 ms) |
| Polis kovalamacası | kodda bir kovalamaca sistemi bulunamadı (polis yalnız diyalogda geçiyor) |
| Gece ve yağmur | yalnız v19b'de ölçüldü |
| Araç ve yaya çarpışmaları | ayrı test edilmedi; trafik kararlarının birebir aynı olduğu doğrulandı |
| Harita/uçuş | yalnız v19b'de ölçüldü |
| Bisikletten inme/yürüme/koşma | dokunulmadı, test edilmedi |
| 30 dk kesintisiz oynanış belleği | v19b: 108.000 kare oto sürüş, 6 bölge, yığın 833→961 MB, geometri sabit 2909, doku 422→406, en kötü kare 173 ms. v20: koşu durduruldu, ölçülmedi |
| Mobil yatay/dikey | test edilmedi |
| Bölgeler arası hızlı seyahat | ilk kare derlemesi ölçüldü (yukarıda) |
- Birim testleri: `testler/profil20.cjs` (yeni), `akicilik17.cjs`, `alan19.cjs` geçti.

## Kalan sorunlar
- Kare başına ~1000 çizim çağrısı ve 5-6 milyon üçgen; gölge masaüstünde her kare yenileniyor. Birleştirme/örnekleme ile azaltılabilir, ama ekran kartı olmadan kazanç ölçülemez.
- Kalan çöp ~0,4-0,6 MB/kare (KENT.adim, vis, otlar, OYN.guncelle, şerit değiştirme döngüsü).
- İlk görüşte ağ/doku yükleme telefonda hâlâ oyun sırasında (bellek için bilerek).
- Ön derleme gerçek ekran kartında açılışı ne kadar uzatıyor, ölçülmedi.

## Yayına almak için
`sw.js` içindeki `CACHE` sürümü artırılmalı, dal `main`'e alınmalı. Onayın olmadan yapılmadı.
