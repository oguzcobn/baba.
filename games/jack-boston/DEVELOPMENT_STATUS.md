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

## Devam noktası
Faz 02 — Görev ilerlemesi ve kalıcı kayıt: görevden çık/geri dön, bölüm dosyalarındaki beklemelerin taranması, kayıt yuvaları arası geçiş testleri.
