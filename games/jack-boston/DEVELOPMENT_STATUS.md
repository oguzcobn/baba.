# Jack Boston — Geliştirme Durumu

## Faz 01 — Stabilite ✅ (2026-12-05)

**Düzeltilen hatalar**
- **Yeni oyun kirlenmesi:** "Yeni Oyun" eski kaydı silse de bellekteki `save` nesnesi kalıyordu; `startStory` eski seçimleri (vinceFate…), itibarı ve Simena fotoğrafını Bölüm 1'e taşıyordu. Artık `save = null` + `freshStory()`.
- **Çakışık merkez normali (`physics/collide.js`):** `circleVsCircle` merkezler üst üsteyken `{nx:0,nz:0}` dönüyordu → cisimler hiç ayrışmıyordu. Artık deterministik birim normal (+x) ve tam derinlik.
- **Sessiz kayıt hataları:** Kayıt nesnesi `try` dışında kuruluyordu (bir sistemin `dump()` hatası görevi "Beklenmeyen hata" ile düşürüyordu); uyarı yalnız ilk hatada bir kez çıkıyordu; yedek yazılamazsa ana kayıt da atlanıyordu. Artık tümü `try` içinde, yazım geri okunarak doğrulanıyor, uyarı her 20 sn'de tekrar, `game.lastSave` durum bilgisi, kayıt düzelince "Kayıt tekrar çalışıyor" bildirimi.
- **Kayıt şeması:** `config/save_schema.json` v1 örnek belgesiydi ve gerçek formatla uyuşmuyordu. Gerçek v2 JSON Schema'ya güncellendi. Göç/doğrulama `src/systems/savefmt.js`'e taşındı (tip normalleştirme, negatif mermi/para düzeltme, bozuk kayıt reddi; girdiyi değiştirmez).
- **Zaman aşımsız görev beklemeleri:** `waitUntil(pred, {timeout, onTimeout})` eklendi. `walkTo` (NPC takılırsa beklenen sürenin 3 katı + 8 sn sonra hedefe yerleşir) ve `boardCar` (araba durmuş ve yakınken 20 sn sonra biner). Oyuncu adımları bilinçli olarak zaman aşımsız.
- **Geliştirici araçları üretimde:** `?dev` herkese bölüm atlama/hile menüsünü açıyordu ve `window.game` her zaman açıktı. Artık yalnız localhost'ta `?dev` ya da cihazda `localStorage.jack_dev=1` ile.

**Testler** (ölçülen sonuçlar, bu ortamda)
- `node tests/jack-boston-core.cjs` → 12/12 geçti (fizik: 7, kayıt/şema: 5)
- `npx playwright test tests/jack-boston-smoke.spec.cjs` → 7/7 geçti (Chromium headless, SwiftShader WebGL, ~34 sn)
- Regresyon doğrulaması: "yeni oyun" ve "kayıt hatası" testleri eski `main.js` ile çalıştırıldığında başarısız oluyor (hatayı yakalıyorlar).
- CI: `.github/workflows/jack-boston-stability.yml`

**Açık konular / sonraki faz için**
- Bölüm dosyalarındaki (chapter*.js, trabzon_story.js) özel NPC beklemeleri tek tek taranmadı; yalnız ortak yardımcılar (walkTo, boardCar) korumalı.
- Görevden çıkıp serbest dolaşıma dönme özelliği henüz yok (istendi, Faz 02 adayı).
- Mobil cihazda gerçek FPS ölçümü yapılmadı.

## Faz 02 — Görev ilerlemesi ve kalıcı kayıt ✅ (2026-12-05)

**Yapılanlar**
- Codex PR #118 (görevden çık / serbest dolaşım / göreve dön) ve #119 (evden çıkınca tekrar içeri girme hatası) Faz 01 değişiklikleriyle birleştirildi; çakışmalar çözüldü (kayıt `try` koruması + askıya alınmış görev alanı birlikte, `waitUntil` hem iptal kontrolü hem zaman aşımı).
- Askıya alınan görev kayda `story.suspendedMission` olarak yazılıyor; şema ve `checkSave` ile uyumlu.
- İptal edilen görevin bekleyen adımları reddediliyor, sonradan çağrılan beklemeler hemen reddediliyor (görev sızıntısı yok).
- Yeni oyun askıdaki görevi de temizliyor.

**Testler** (bu ortamda ölçüldü)
- `node tests/jack-boston-core.cjs` → 12/12
- `npx playwright test tests/jack-boston-smoke.spec.cjs` → 11/11 (~66 sn). Yeni: görevden çık → kaydet → sayfayı yeniden aç → Devam Et → göreve dön (para korunuyor, aynı görev indeksi); iptal sızıntısı; kayıt yuvası izolasyonu; bozuk kayıttan yedekle kurtarma.

**Açık konular**
- "Tüm düşmanları etkisiz hâle getir" beklemelerinde (chapter3/4, trabzon_story) erişilemeyen bir düşman görevi kilitleyebilir; oyuncu artık Duraklat → Görevden Çık veya Görevi yeniden başlat ile kurtulabiliyor, ama otomatik koruma yok.
- Bölüm akışları uçtan uca otomatik oynatılmadı (yalnız Bölüm 1 başlangıcı ve görev askıya alma test edildi).
- Mobil cihazda gerçek FPS ölçümü yapılmadı.

## Faz 03 — Render hattı (1. tur) ✅ (2026-12-05)

**Ölçüm yöntemi:** Headless Chromium + SwiftShader, `renderer.info` (çizim çağrısı, üçgen, GPU geometri/doku sayısı) ve `step()` JS süresi. SwiftShader kare süresi gerçek GPU'yu yansıtmadığı için FPS iddiası yok.

| Yüksek kalite, gece, serbest mod | Önce | Sonra |
|---|---|---|
| Oakridge çizim çağrısı/kare | 408 | 318 (−%22) |
| Boston | 180 | 167 |
| Trabzon | 141 | 136 |
| 60 araç ekle/sil sonrası GPU geometrisi | +110 (sızıntı) | +1…+5 |
| `step()` oyun mantığı | ~2,8 ms | ~2,8 ms (darboğaz değil) |

**Yapılanlar**
- Araç başına ~40 çizim çağrısının 24'ü tekerleklerdendi. Tekerlek geometri/malzemeleri paylaşılıyor, kapak grupları birleşik (3→2), tekerlek gölgesi kapalı, uzak araçta (LOD) tekerlek gizli.
- `Vehicle.dispose()` araca özel tüm geometrileri bırakıyor (eskiden trafik yenilendikçe GPU belleği büyüyordu).
- Denenip geri alınan: dünya parça boyutu 200→100/140 m (fark %3–8, trafik gürültüsü içinde).
- Yaya dokuları paletten önbelleğe alınıyor — sınırlı, sızıntı değil.

**Testler:** core 12/12, tarayıcı 13/13 (yeni: araç geometri sızıntısı, Oakridge çizim çağrısı bütçesi < 300).

**Açık konular:** Oakridge'de 879 farklı malzeme (malzeme/doku atlasıyla azaltılabilir, büyük iş); yayalarda gerçek + leke gölgesi birlikte; gerçek cihazda FPS ölçümü yok.

## Faz 04 — PBR malzemeler (1. tur) ✅ (2026-12-05)

**Birleştirilen:** Codex #117 (gece ışığı, yağmur, su ve far konisi rötuşları), Faz 01–03 ile birleştirildi. Bloom'da gündüz değerleri #120'den (mat yüzeyde hale yok), gece değerleri #117'den. #115 kapatıldı (#116 ile mükerrer, sıkıştırılmamış 8 MB görsel).

**Bulgu:** Dünya malzemelerinin çoğu MeshLambertMaterial idi (Oakridge 522, Boston 835, Trabzon 386 mesh): pürüzlülük/metallik ve HDRI ortam yansıması yok → "oyuncak" görünüm.

**Yapılanlar**
- `world/materials.js` içinde tek fabrika `worldMat()`: PBR açıkken MeshStandardMaterial; anahtar adından yüzey tahmini (metal sac/konteyner/vinç: rough 0.55 metal 0.45; tabela/neon: rough 0.35; diğer: rough 0.86). `lambert()`, cephe `litMat()` ve ortak M.* malzemeleri bu fabrikayı kullanıyor.
- PBR kararı dünya kurulmadan önce verilir: masaüstünde her zaman; telefonda yalnız kullanıcı Yüksek/Ultra seçtiyse. Kalite değişince "yeniden açınca uygulanır" bildirimi.
- Tüm modül sürümleri ?v=69'a çekildi (birleştirmeler sonrası tutarlı önbellek kırma).

**Ölçüm (yüksek kalite, gece):** çizim çağrısı Oakridge 294 / Boston 158 / Trabzon 149 (değişmedi); shader programı 62→65; `step()` 2–3,5 ms; SwiftShader kare süresi önceki ölçümle aynı aralıkta.

**Görsel doğrulama:** Boston yurt önü gündüz/gece önce-sonra görüntüsü alındı; bu karede yol/kaldırım zaten PBR olduğundan fark direk ve bina cephesinde sınırlı. Bina yoğun bölgelerde referans karşılaştırması yapılmadı.

**Testler:** core 12/12, tarayıcı 15/15 (yeni: masaüstü PBR, telefon Orta kalitede Lambert).

**Açık konular:** Cephe dokularında ayrı pürüzlülük/normal haritası yok (cam ve duvar aynı pürüzlülükte); araç gövdeleri dışındaki özel nesnelerde (fener, saha) birkaç Lambert kaldı; gerçek telefonda PBR maliyeti ölçülmedi.

## Faz 05 — Işık, gölge, yansıma (1. tur) ✅ (2026-12-05)
- **Cephe camları:** gece-ışığı maskesinden pürüzlülük haritası üretiliyor; pencere pikselleri ≈0.14 pürüzlülükle HDRI'yi yansıtıyor, duvar 0.88 mat (yalnız PBR açıkken).
- **Gölge titremesi:** güneş gölge kamerası ışık uzayında gölge dokusu texel ızgarasına oturtuluyor; kamera kaydıkça gölge kenarları yüzmüyor.
- Doğrulama: oyun hatasız açılıyor ve tüm testler geçiyor; titreme azalması için otomatik görsel ölçüm yapılmadı (gerçek ekranda gözle kontrol önerilir).

## Faz 06 — Oynanış, görevler, menüler (1. tur) ✅ (2026-12-05)
- **Görev taraması:** 45 görevin hepsi kayıttan (bölüm, görev) başlatılıp 5 sn çalıştırıldı → çökme yok (`tests/jack-boston-missions.spec.cjs`, CI'da).
- **İptal gürültüsü:** görevden çıkınca arka planda bırakılan beklemeler "Uncaught (in promise) cancel" üretiyordu → giderildi.
- **Vince'in deposu (Bölüm 4 · Görev 3) dengesi:** 10 silahlı düşman aynı anda saldırıyordu (oyuncu sürekli ölüyordu). Artık 3 dalga (4+3+3), pompalı yalnız son dalgada, düşman hasarı ×0.6→×0.5, siper hattında 2 can paketi (+50).
- **Yeni görev yardımcıları:** `R.medkit(x, z, can)` ve `R.waves(gruplar, spawn)` — diğer zor çatışmalarda da kullanılabilir.
- **Telefon (yatay, ≤500 px yükseklik) menüleri:** görev afişi üstteki düğmelerin altına girip kesiliyordu → görev kutusu görünürken gizleniyor, değilse daraltılmış; duraklat menüsü 624 px'ten ~395 px'e (kaydırmasız) üç sütunlu düzen.

**Testler:** core 12/12, smoke 16/16, görev taraması 1/1 (45 görev).

**Açık konular:** "Animasyonları düzelt" için somut bir kusur tespit edilmedi (iskelet animasyon Faz 11); kullanıcıdan örnek istenmeli. Diğer çok düşmanlı çatışmalar (Bölüm 3 pusu, Trabzon liman savunması) henüz dengelenmedi. Görev taraması yalnız ilk 5 sn'yi kapsıyor, görev sonuna kadar otomatik oynatma yok.

## Faz 07 — Araç sürüşü ve sabit adımlı fizik ✅ (2026-12-05)

**Ölçüm** (düz yol, sedan; tarayıcıda `advancePhysics` ile)
| | Önce | Sonra (Gerçekçi) | Arcade |
|---|---|---|---|
| 6 sn tam gaz + direksiyon: 30 vs 144 FPS konum farkı | 16–54 cm | 0 cm | 0 cm |
| 90 km/s tam direksiyon yanal ivme | 3,64 g | 1,87 g | 3,59 g |
| 100→0 km/s fren mesafesi | 15,9 m (2,3 g) | 28,7 m | 15,9 m |

**Yapılanlar**
- `Game.advancePhysics(dt)`: 1/120 sn sabit zaman adımı + biriktirici (en fazla 8 adım/kare); araç gövdeleri iki adım arasında enterpolasyonla çiziliyor.
- Gerçekçi sürüş (yalnız oyuncunun aracı, motosiklet hariç): lastik yanal kuvveti doyuyor (≈1,9 g kuru sedan; ıslak ×0,62, çim/toprak ×0,6, kum ×0,45), limitte önden kayma, frenle girişte ön aks yüklenmesi (+%10), fren de tutuş sınırında.
- Ayarlar → **SÜRÜŞ: Gerçekçi / Arcade** (varsayılan Gerçekçi, `jack_handling`). Yapay zekâ araçları (trafik, polis, görev kaçışları) arcade fizikte kalıyor; görev dengesi bozulmadı (45 görev taraması geçti).

**Testler:** core 12/12, smoke 18/18 (yeni: kare hızı bağımsızlığı, sürüş ölçümleri), görev taraması 45/45.

**Açık konular:** Boyuna dinamik (hızlanma/son hız) değiştirilmedi — sedan düz yolda ~84 km/s'te dengeleniyor, katalogdaki maxV (111 km/s) değerine ulaşmıyor; gerçek motor/vites eğrisi (`K.spec`) yalnız bazı katalog araçlarında var. Görsel süspansiyon (yalpa/baş vurma) mevcut basit modelde kaldı. Gerçek cihazda sürüş hissi oyuncu tarafından denenmeli.

## Plan Adım 1 — GTA tarzı aranma sistemi ✅ (2026-12-05)
- **Kök neden:** `hitCop` her vuruşta +1 yıldız ekliyordu (5 yumruk = 5★); polis öldürmek doğrudan 3+1★; tanık ve görüş hattı yoktu (polis duvar arkasını görüyordu).
- **Isı (heat) sistemi:** her suç puan ekler; yıldız eşikleri 10/60/140/260/420. Aynı suç türü kısa sürede tekrarlanırsa tek olay (yumruk serisi = 1 saldırı). Polise 5 yumruk → 1★, polis öldürmek → 2★, sürdürülen şiddet → 3–5★.
- **Tanık:** yıldız yokken suçu bir polis görmeli ya da 28 m içinde görüş hattı olan bir sivil 4–7 sn içinde polisi arar. Tanık ölür/bayılırsa veya oyuncu ona silah doğrultursa ihbar düşer.
- **Görüş hattı:** polis ve tanıklar statik engellerin (bina) arkasını görmez; arama alanı/kaçış mevcut sistemle çalışır.
- Görev senaryolarındaki doğrudan çağrılar (opts'suz `crime`) eskisi gibi anında işler (ör. Bölüm 4'teki 2★).

## Plan Adım 2 — Zıplama ✅ (2026-12-05)
- Space / telefonda **ZIPLA**. Ölçülen: tepe 0,77 m, havada 0,6 sn; koşarak ~1 m. Havada kısıtlı kontrol, iniş çömelmesi, toz.
- Koşarak araba kaputunun üstünden geçilir (kütlesi < 3 t; otobüs/kamyon değil); `fence`/`low` etiketli engeller aşılır; bina duvarları aşılmaz.
- Yüksekten düşme hasarı **yok** (zemin yüksekliği tek katmanlı; çatı yok).

**Testler:** core 12/12, smoke 23/23 (yeni: aranma ×4, zıplama), görev taraması 45/45. Vince deposu testinin bekleme süresi 20→45 sn (telefon konuşması ~22 sn sürüyor; hata değil).

## Plan Adım 3 — Araç hareketi ve görünümü (1. tur) ✅ (2026-12-08)
- **Yaylı süspansiyon** (motosiklet hariç): gövde baş vurma/yalpa/sekme artık yay-sönümleyici (~1,7 Hz, sönüm ~0,32; ağır araç daha yumuşak). Ölçülen: 60 km/s frende burun 0,10 rad dalar, bırakınca −0,02 rad geri salınır, 2 sn'de oturur.
- **Zemin ve darbe:** çim/toprak/kumda gövde sürekli sarsılır, asfaltta hafif; kaldırım/yükseklik değişiminde sekme; çarpışmada darbe yönüne göre gövde sarsıntısı (8 m/s yan darbe → 0,046 rad yalpa).
- **Gövde görünümü:** boyaya gömülü gölgelendirme (alt kenar/eşik koyulaşır, tepe kenarı parlar, kaput/bagaj aralığı çizgisi) — ek çizim çağrısı yok. Önce/sonra görüntüsünde araçlar yere oturmuş ve hacimli görünüyor; kapak çizgileri bu kamera mesafesinde zor seçiliyor.
- **Hata düzeltmesi:** araç-araç çarpışmasında geçersiz (NaN) darbe değeri gelebiliyordu; `impact()` artık yok sayıyor, süspansiyon NaN'a karşı korumalı.

**Testler:** core 12/12, smoke 25/25 (yeni: süspansiyon), görev taraması 45/45.

**Açık konular:** Gerçek 3B araç modelleri (CC0/CC-BY) yok — bu tur prosedürel gövdeyle sınırlı; plaka, sinyal lambası, ayrı kapı/ayna parçaları eklenmedi.

## Plan Adım 4 — Yaşayan NPC dünyası (1. tur) ✅ (2026-12-08)
- Tanık polisi aradığında yerinde durup telefonu kulağına götürüyor (arama süresince hareket etmiyor); silahla tehdit edilince kaçıyor, jest temizleniyor.
- Yayalar duraklarken artık 5 farklı davranış: telefon (iki el), sigara, saate bakma, çevreye bakınma, sohbet (yağmurda yalnız telefon). Ped.gest ile kol/kafa duruşu.
- Ceset gören sivil (9 m, kişi başına bir kez) %55 kaçar, %45 çömelir.
- Yol öfkesi: oyuncu trafik arabasına hafif/orta çarpınca sürücü %40 inip kavga eder; sert çarpmada %50 inip kaçar (polis arabası hariç).
- Trafik yoğunluğu gün ritmini izliyor (gece 0,35×, sabah/akşam iş saati 1,3×, yağmurda 0,8×).
- Testler: çekirdek 12/12, smoke 27/27, görev taraması geçti.
- Yapılmadı: sinyal lambaları/korna animasyonu, otobüs durağı, park etmiş/park eden araç, yağmurda şemsiye, yol öfkesi için otomatik test.

## Plan Adım 5 — Çevreyi zenginleştirme (1. tur) ✅ (2026-12-08)
- Yeni modül world/ambience.js (dünya grubuna bağlı, dünya değişince birlikte silinir).
- Sokak eşyaları, kaldırım kenarına instanced: Oakridge 259, Boston 638, Trabzon 310 adet; yangın musluğu, posta kutusu, çöp kovası, bank, bolard, tabure. Bölgeye göre set ve renk (Trabzon: bank/bolard/tabure; Boston: musluk/posta kutusu). Çarpışmalı (statik daire/kutu), lamba ve birbirine yakın yerleştirme yok.
- Kuşlar: yerde gagalar; oyuncu 5,5 m ya da hızlı araç 9 m yaklaşınca havalanıp uzağa uçar, başka kaldırıma konar (Boston gri güvercin, Oakridge karga, Trabzon beyaz martı).
- Rüzgâr: oyuncu çevresinde rüzgâr yönünde savrulan yaprak/kâğıt (Oakridge turuncu yaprak, Boston kâğıt, Trabzon yeşil yaprak); yağmurda gizli.
- Boston buhar ızgaraları (25) yakındayken beyaz buhar yükseliyor.
- Ek çizim çağrısı: yaklaşık 7 (hepsi instanced). Mobilde kuş/çöp sayısı azaltılır.
- Testler: çekirdek 12/12, smoke 28/28, görev taraması geçti.
- Yapılmadı: hayvan çeşidi (köpek, kedi), bölgeye özgü büyük dekor (Trabzon çay bahçesi, Boston köprü/tren), prop ışıkları, kuş sesleri, görsel A/B ölçümü.

## Faz 08 — Araç sesi/hasar/özelleştirme (1. tur) ✅ (2026-12-08)
- İnceleme: garajda boya, tamir ve tuning (phone.js), hasar dumanı/yangın/patlama, motor sesi sentezi zaten vardı.
- Eklenen: hasarlı motor sesi. hp<60 hafif titreme ve ses dalgalanması; hp<30 sık tekleme ve egzoz patlaması. Sağlam araçta ses değişmez, NaN korumalı.
- Testler: çekirdek 12/12, smoke 29/29, görev taraması geçti. ?v=76.
- Yapılmadı: kaput/kapı kopması, lastik patlaması, ayrı hasar bölgesi sesleri, kayıttan hasar sesi ölçümü (gerçek kulakla dinleme yapılmadı).

## Faz 09 — Aranma geliştirmeleri (1. tur) ✅ (2026-12-08)
- İnceleme: arama alanı, son görülen yer, helikopter, barikat, askeri birim zaten vardı.
- Eklenen: kılık değiştirme. Polis seni son gördüğünde hangi araçtaydın (ya da yaya) ve boyası kaydediliyor; arama sırasında başka araca binersen/yaya kalırsan/boya değişirse arama sayacı 2× hızlı dolar, alan saniyede 2 m ek küçülür; bildirim gösterilir.
- Testler: çekirdek 12/12, smoke 30/30, görev taraması geçti. ?v=77.
- Yapılmadı: rüşvet, garajda boya yaptırınca anında düşme (canlı araca boya yansımıyor), kamera/tanık hafızası, polis köpeği.

## Devam noktası
Program fazları 10 (NPC programları), 11 (iskelet animasyon) … Kullanıcı onayıyla.
