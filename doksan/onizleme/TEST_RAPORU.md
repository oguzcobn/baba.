# DOKSAN 3D · Test raporu

23 Aralık 2026. Ortam: bulut sunucuda başsız Chrome, yazılımsal WebGL (SwiftShader). Sayılar gerçek 3D sahnenin son pozundan alındı; ekran kartlı cihazda ölçüm yapılmadı.

## Önce ve sonra

| Ölçüm | Önce | Sonra | Hedef |
|---|---|---|---|
| Uzuv–top yüzey aralığı p95 (canlı akış) | 0,120 m (n=198) | 0,037 / 0,029 m (tohum 903 n=165, 1207 n=199) | 0,05 m |
| 5 cm içinde temas payı | %78,8 | %98,2 / %97,5 | – |
| Basışta ayak kayması p95 | 0,164 m | 0,004 m | 0,04 m |
| Yere yakın parmak hızı p95 | 5,3 m/s | 1,5 / 1,6 m/s | – |
| Bitişte anons edilen skor | 0–0 (canlı skor 1–0) | canlı skorla aynı | aynı |
| Son düdükten sonra olay / kare isteği | sürüyordu | 0 / 0 | 0 |

"Önce" sütunundaki temas ve ayak değerleri, aşama 03'ün ortasındaki ilk ölçümdür (aynı tohum 903): hız profili değişmişti, temas ve ayak düzeltmeleri henüz yoktu. Son iki satır maç raporundaki bulgulardır.

## Kabul testleri (`tests/`), 33/33 geçti

| Test | n | Sonuç | Ölçüm |
|---|---|---|---|
| Pas: 2 yön × 2 ayak × duran/hareketli × kuru/ıslak × 5/15/30 m, vuruş oluştu | 48 | GEÇTİ | 48/48 |
| Pas yüzey aralığı p95 ≤ 0,05 m | 48 | GEÇTİ | p50 0.000, p95 0.024, en kötü 0.033 m |
| Pas temas zamanı p95 ≤ 1 adım | 48 | GEÇTİ | p95 0.000 |
| Pas çıkış yönü hedefe uyuyor (iki kale yönü) | 48 | GEÇTİ | en büyük sapma 0.292 rad (falso payı dâhil) |
| İstenen ayakla vuruldu | 48 | GEÇTİ | 48/48 (koşu yönüne göre diğer ayak seçilebilir) |
| Pas takım arkadaşına ulaştı | 48 | GEÇTİ | 41/48 |
| Şut ızgarası: 2 yön × 2 ayak × sağ/orta/sol × alçak/orta/yüksek | 36 | GEÇTİ | 36/36 şut, 28 kurtarış, 11 gol |
| Şut yüzey aralığı p95 ≤ 0,05 m | 36 | GEÇTİ | p50 0.000, p95 0.041, en kötü 0.047 m; zaman p95 0.000 adım |
| Eldiven–top aralığı p95 ≤ 0,05 m | 28 | GEÇTİ | p50 0.000, p95 0.039, en kötü 0.042 m  |
| Kaleci havada hamle değiştirmiyor | 36 | GEÇTİ | 0 ihlal |
| Bir şuttan tek gol | 36 | GEÇTİ | 0 ihlal |
| Kurtarış çeşitleri | 28 | GEÇTİ | orta 8, kose 16, gogus 4, ust 4, asir 4 |
| Kurtarılamaz şut gol oluyor | 4 | GEÇTİ | 4/4 |
| Direkten dönüş (süpürülmüş çarpışma) | 4 | GEÇTİ | 4/4 |
| Üst direkten dönüş | 4 | GEÇTİ | 1 üst direk, 3 kaleci dokunuşu |
| Kaleci dağıtımı: yerden yuvarlama | 4 | GEÇTİ | 4/4, aralık p95 0.024 m |
| Kaleci dağıtımı: omuz üstü atış | 4 | GEÇTİ | 4/4, aralık p95 0.000 m |
| Kaleci dağıtımı: degaj (0 sekme) | 4 | GEÇTİ | 4/4, aralık p95 0.027 m |
| Kaleci dağıtımı: yarım vole degaj (1 sekme) | 4 | GEÇTİ | 4/4, aralık p95 0.000 m |
| Kaleci dağıtımı: topu yere bırakıp ayakla kısa pas | 4 | GEÇTİ | 4/4, aralık p95 0.000 m |
| Kaleci dağıtımı: geri pası ayakla oynama | 4 | GEÇTİ | 4/4, aralık p95 0.000 m, elle alma 0 |
| 20 m sprint: 2,6–3,9 sn, tepe ≤ 9,3 m/s | 8 | GEÇTİ | Ev Jale patlayici 5 m 1.23 / 20 m 3.22 sn, 7.8 m/s; Ev Can uzun 5 m 1.30 / 20 m 3.17 sn, 8.3 m/s; Ev Işık patlayici 5 m 1.20 / 20 m 3.05 sn, 8.4 m/s; Ev Fer patlayici 5 m 1.22 / 20 m 3.13 sn, 8.1 m/s; Dep Jale dengeli 5 m 1.27 / 20 m 3.17 sn, 8.2 m/s; Dep Can uzun 5 m 1.30 / 20 m 3.18 sn, 8.3 m/s; Dep Işık dengeli 5 m 1.28 / 20 m 3.30 sn, 7.7 m/s; Dep Fer dengeli 5 m 1.23 / 20 m 3.07 sn, 8.6 m/s |
| Farklı hızlanma tipleri var | 8 | GEÇTİ | patlayici, uzun, dengeli |
| Ani fren mesafesi v²/2a ile uyumlu (3–8 m/s²) | 8 | GEÇTİ | 7.7 m/s → 4.7 m; 8.2 m/s → 5.4 m; 8.3 m/s → 5.7 m; 8.0 m/s → 5.2 m; 8.0 m/s → 5.4 m; 8.2 m/s → 5.5 m; 7.6 m/s → 4.9 m; 8.5 m/s → 5.9 m |
| Sprintten 90° dönüş: önce yavaşlar, anında dönmez | 8 | GEÇTİ | 7.7→4.5 m/s, 1.18 sn; 8.2→4.8 m/s, 1.30 sn; 8.4→4.8 m/s, 1.37 sn; 8.0→4.7 m/s, 1.28 sn; 8.1→4.8 m/s, 1.30 sn; 8.2→4.8 m/s, 1.35 sn; 7.6→4.5 m/s, 1.23 sn; 8.5→5.1 m/s, 1.33 sn |
| Basışta ayak kayması p95 ≤ 0,04 m | 3804 | GEÇTİ | p50 0.000, p95 0.004, en kötü 0.006 m |
| Canlı akışta tüm temaslar p95 ≤ 0,05 m | 103 | GEÇTİ | p50 0.000, p95 0.028, en kötü 0.319 m; zaman hatası p95 1.000 adım; 5 cm üstü: disa 0.32 (9.3 sn), ic 0.05 (27.5 sn), topuk 0.05 (27.5 sn), dis 0.10 (28.6 sn) |
| 30/60/120 Hz: aynı olay sırası ve skor | 3 | GEÇTİ | 30 Hz 0–0, 129 olay; 60 Hz 0–0, 129 olay; 120 Hz 0–0, 129 olay |
| Maç BITTI durumuna geçti, sonrası olay ve kare isteği 0 | 3 | GEÇTİ | 0/0 0/0 0/0 |
| Bitiş anonsu canlı skoru söylüyor | 3 | GEÇTİ | Maç sona erdi: Ev 0 – 0 Dep |
| Kariyer push(): sonuç, geri çağrı ve skor birer kez | 5 | GEÇTİ | cross/goal 1–0 cb1; cutin/save 1–0 cb1; pen/goal 1–1 cb1; long/miss 1–1 cb1; fk/post 1–1 cb1 |
| halftime / resume / sub / card / setTactic / end güvenli | 1 | GEÇTİ | DEVRE → IKINCI → BITTI |
| Bitişten sonra çağrılar skoru değiştirmiyor, geri çağrı kaybolmuyor | 1 | GEÇTİ | 1–1 |

## Serbest maç dengesi (çizimsiz, 24 maç, 2×45 hızlı)

Maç başına 1,0 gol, 12,1 şut, 7,3 isabetli şut. 24 maçın hepsi doğru bitti. Skorlar arasında 1–0, 0–2 ve 0–0 var. 3D'de baştan sona oynatılan üç maç: 0–1, 2–1 ve 0–0.

## Mevcut oyunun testleri

- Kariyer: 17/17. Maç motoru: 5/5. Kural, çevrimdışı ve bütünlük testleri geçti.
- DOKSAN: 15/15. Bir önceki koşuda, iki ağır test aynı anda çalışırken canlı kariyer maçı testi bir kez zaman aşımına uğradı; tek başına üç kez geçti.

## Gerçek görüntüyle bakılan hareketler

Kare şeritlerinde gözle kontrol edildi: köşeye uzanış, alçak uzanış ve yatarak tutma, ayakla blok, kucakta tutma, degaj, yarım vole degaj, yerden yuvarlama, omuz üstü atış, kafa topu ikilisi, pas, ilk kontrol, top sürme. Bir maçın tamamına yaklaşık 19 saniyede bir alınan 30 kareyle bakıldı.

## Kodlandı ama görüntüyle ayrı ayrı doğrulanmadı

- Vole, yarım vole, burun, aşırtma ve frikik vuruşlarının görünüşü (sayısal olarak çalışıyor)
- Vücut çalımı, omuz üstü bakış, uylukla kontrol, topuk pası
- Yumruklama, üstten aşırma, bire birde açılma
- Bindirme, karşı pres, skora göre yerleşim (kodda var, etkisi ayrı ölçülmedi)
- Yeni kamera payı ve ölü bölge (yalnız kare örneklerinde görüldü)

## Eksik ya da doğrulanamayan

- **FPS, bellek, 3D'den 2D'ye geçiş sayısı:** gerçek telefon ve bilgisayarda ölçülmedi. 60 / 30 FPS hedefi için kanıt yok.
- **Kesintisiz izleme:** video izleyemiyorum; akıcılık ve ses eşzamanı insan gözüyle kontrol edilmeli.
- **Tam önce/sonra kaydı:** eski ve yeni sürüm aynı kamerada yan yana kaydedilmedi. Tohum 903 dışındaki "önce" ölçümü yok.
- **Kafa vuruşu:** tek tek ölçümlerde aralık 0,20 m'ye çıkabiliyor; toplam hedef tutsa da bu tür tek başına hedefin üstünde.
- **Gerçek zamanlı 2×45:** başlatılabiliyor, 90 dakika baştan sona oynatılmadı. Şut isteği azaltıldı, denge ölçülmedi.
- **Yeni hareket klibi eklenmedi:** yeni kaleci hareketleri özgün anahtar pozlar ve ters kinematikle yapıldı. Yürüyüş, koşu ve vuruşlar CMU kayıtlarıdır.
- **Tek ayakla yükselen kafa vuruşu, dizle dış ayak basışının ayrı klipleri, avantaj kuralı** yapılmadı.
- **Ekran kartı olmadan 3D açılamazsa** oyun 2D'ye döner; serbest maç orada da oynanır.
