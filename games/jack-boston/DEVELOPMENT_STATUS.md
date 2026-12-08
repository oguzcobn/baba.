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

## Devam noktası
Faz 07 — Gerçekçi araç sürüşü ve süspansiyon (sabit zaman adımlı fizik). Önce kullanıcıdan: bozuk görünen animasyon/menü örnekleri ve gerçek telefonda FPS ekran görüntüsü.
