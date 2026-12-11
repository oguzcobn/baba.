# BABA. 2.0 — Test Başlangıç Durumu

- **Ölçüm tarihi:** 2026-12-08
- **Sürüm:** `main` @ `7ab7f91` (testler `baba-2.0/asama-01` dalında; uygulama kodu aynı)
- **Ortam:** Linux, Node 22, Playwright 1.58.2, Google Chrome for Testing 158 (`PW_CHANNEL=chrome`), başsız, GPU'suz (SwiftShader)

## 1. Nasıl çalıştırılır

```bash
# bir kez
npm install --no-save --package-lock=false @playwright/test@1.58.2
npx playwright install chromium        # ya da sistem Chrome'u için: export PW_CHANNEL=chrome

# statik (tarayıcısız, ~1 sn)
node tests/baba2/static-integrity.cjs
node tools/baba2/inventory.cjs docs/BABA-2.0/INVENTORY.json

# tarayıcı testleri (yerel sunucuyu kendisi başlatır: tools/baba2/serve.cjs, port 4180)
npx playwright test --config=tests/baba2/playwright.config.cjs                       # hepsi
npx playwright test --config=tests/baba2/playwright.config.cjs tests/baba2/app-routes.spec.cjs
npx playwright test --config=tests/baba2/playwright.config.cjs tests/baba2/data-preservation.spec.cjs
npx playwright test --config=tests/baba2/playwright.config.cjs tests/baba2/game-lifecycle.spec.cjs --shard=1/4

# performans
node tools/baba2/perf-baseline.cjs --runs 3 --lighthouse --out /tmp/perf.json      # lighthouse@12 gerekir
BABA_TEST_URL=https://oguzcobn.github.io/baba./ node tools/baba2/perf-baseline.cjs   # canlı site
```

Ölçüm kayıtları `test-results/baba2/*.jsonl` dosyalarına yazılır (git'e girmez). CI: `.github/workflows/baba2-baseline.yml`.

## 2. Yeni Aşama 01 test paketi

| Dosya | Ne doğrular | Proje | Sonuç |
|---|---|---|---|
| `tests/baba2/static-integrity.cjs` | index/SW/manifest dosyaları mevcut, JS sözdizimi, ES modül importları, toptan veri silme çağrısı yok, Supabase tabloları SQL'de ve RLS açık | — | **14/14** |
| `tests/baba2/app-routes.spec.cjs` | 28 kabuk rotası + `zen/` + `roman/kitaplik.html`: sayfa hatası yok, yerel 4xx/5xx yok, içerik var, yatay taşma yok; oturumsuz kilit, herkese açık katalog, davetli sınırları | masaüstü + mobil | **66/66** |
| `tests/baba2/game-lifecycle.spec.cjs` | Kütüphane = `GAMES`; 52 oyunun her biri aç → kapat → yeniden aç; kapanınca iframe/oyun düzeni/medya sızıntısı yok | masaüstü + mobil | **106/106 tamamlandı**; 8'i bilinen sorun (KI-07) |
| `tests/baba2/data-preservation.spec.cjs` | localStorage + CBN IndexedDB bekçileri gezinme, oyun aç/kapat, yenileme ve kilitleme sonrası; 2048 kaydı; SW sürüm güncellemesi | masaüstü + mobil (SW yalnız masaüstü) | **5/5** (+1 bilinçli atlama) |

Tasarım notları:
- Bütün tarayıcı testleri **dış ağı engeller**. Testler deterministik olur ve uygulamanın API'siz/çevrimdışı davranışı da ölçülür. Bu yüzden CDN'e bağımlı oyunlar burada hata verir (KI-07).
- Sahip oturumu, mevcut testlerle aynı yöntemle (`sessionStorage.baba_ok`) açılır.
- `known-issues.json` bilinen hataları listeler. Listeye girmemiş her yeni hata testi kırar. Bir sorun düzeltilince satırı silinmeli; böylece test o sorunun geri gelmesini de engeller.
- Mobil proje: Pixel 7 emülasyonu (Chromium). Gerçek iOS Safari/WebKit test edilmedi.

### 2.1 Oyun açılış süreleri (yaşam döngüsü testi, 6 paralel işçi, ms)
Yalnızca göreli karşılaştırma içindir; mutlak süreler için `PERFORMANCE-BASELINE.json`'a bakın.

| Oyun | Masaüstü aç / yeniden | Mobil aç / yeniden |
|---|---|---|
| koy | 46.159 / 52.012 (3 işçili ayrı koşu) | 114.788 / 88.580 |
| operasyon-hatti | — | 78.101 / 60.664 |
| pelagos | 27.207 / 16.413 | 20.068 / 17.872 |
| surus | 22.676 / 15.509 | 23.089 / 16.247 |
| yasam | 16.718 / 11.288 | 15.137 / 10.464 |
| serpentia | 14.440 / 13.591 | 17.940 / 10.851 |
| dune | 13.651 / 9.035 | 13.283 / 9.567 |
| jack-boston | 11.713 / 8.711 | 13.177 / 8.228 |
| satır içi oyunlar (2048, sudoku, …) ve kabuk oyunları (futbol, draft, career) | ~1.700–2.800 | ~1.700–2.600 |

## 3. Mevcut test paketi (değiştirilmeden yeniden çalıştırıldı)

### 3.1 Node / Python
| Test | Sonuç |
|---|---|
| akvaryum-physics, career-birthdates, element-reaction-lab, jack-boston-core, lab-catalog, lab-models, match-rules, sw-safety | 8/8 geçti |
| bridge-smoke.py | Geçti |

### 3.2 Playwright (`tests/*.spec.cjs`, 4 işçi, 11,2 dk)
**132 geçti / 35 başarısız / 0 atlandı.**

| Dosya | Geçti | Başarısız | Sınıf (KI-13) |
|---|---|---|---|
| 1919-campaign-phase1 | 2 | 5 | Eskimiş test (age.js ES modülüne geçmiş) |
| 1919-diplomacy | 4 | 0 | |
| 1919-historical-scenario | 3 | 3 | Eskimiş test |
| 1919-live-playtest | 5 | 5 | Eskimiş test |
| 1919-long-mobile-playthrough | 0 | 2 | Eskimiş test |
| 1919-treaties-and-search | 0 | 4 | Eskimiş test |
| arcade-art-direction | 0 | 6 | Eskimiş test (oyunlar kaldırılmış) |
| arcade-games | 4 | 0 | |
| arcade-import | 2 | 7 | Eskimiş test |
| draft-balance | 1 | 0 | |
| dsan-shipyard | 8 | 0 | |
| element-reaction-lab | 2 | 0 | |
| game-cover-editor | 2 | 0 | |
| jack-boston-missions | 1 | 0 | |
| jack-boston-smoke | 30 | 0 | (CI'da son `main` çalışmasında 2 başarısız → kararsız) |
| lab-contrast | 1 | 0 | |
| match2d-browser | 4 | 1 | Belirsiz |
| mobile | 59 | 0 | |
| oyunlar-library | 1 | 2 | Eskimiş test (54 → 52 oyun) |
| rota-conference | 3 | 0 | |

### 3.3 GitHub Actions (08.12.2026, `gh run list`)
- `Jack Boston stability tests` @ main: **başarısız** (2 test; yerelde geçiyor).
- `Mobile browser smoke tests` @ main: **başarısız** (9 test).
- `pages-build-deployment` @ main: **başarılı**. Testler yayını engellemiyor (KI-10).

## 4. Doğrulanamayanlar
- Gerçek iOS Safari / WebKit ve gerçek GPU'lu cihazlar.
- Canlı site üzerinde test (bu ortamdan `github.io`'ya erişim yok). CI iş akışında `BABA_TEST_URL` ile mümkün.
- CDN'e bağımlı 10 oyunun çevrimiçi davranışı; Supabase, Messenger, Web Push ve dış API'ler (testlerde engelli).
- Kullanıcının gerçek cihazlarındaki mevcut veriler. Testler sentetik bekçi verisiyle çalışıyor.
- match2d masaüstü hatasının kararsız olup olmadığı.

## 5. Aşama 02 sonuçları (08.12.2026)
Ortam ve komutlar Aşama 01 ile aynı. 1919 oyunu sahibin isteğiyle test edilmedi (`known-issues.json → skipGames`).

| Paket | Sonuç |
|---|---|
| `static-integrity.cjs` | **16/16** (yeni: `auth.js` yükleme sırası, kabukta hızlı PIN özeti yok) |
| `app-routes.spec.cjs` (masaüstü + mobil) | **66/66** |
| `data-preservation.spec.cjs` | **5/5** (+1 bilinçli atlama) |
| `security.spec.cjs` (yeni, masaüstü + mobil) | **16/16**: XSS, davetli izolasyonu, sahibe özel oyun (ziyaretçi / davetli / sahip), PBKDF2 maliyeti, deneme kısıtı, eski özet taşıma, doğrulayıcı dışa aktarma |
| `game-lifecycle.spec.cjs` | CI'da 4 parça (sonuç: ROADMAP / PR çalışması) |
| Mevcut paket (1919 ve match2d hariç, 4 işçi) | **124/125**; tek hata Jack Boston "tanık" testi (KI-19, 4 tekrarda 1 hata; `main` CI'da da başarısız, bu aşamanın değiştirdiği dosyalarla ilgisi yok) |
| `match2d-browser.spec.cjs` (1 işçi, CI ile aynı) | **5/5** |
| `arcade-import` + `oyunlar-library` (3 tekrar) | **yeşil** |
| Node testleri + `sw-safety` | yeşil |

Ek doğrulama (depoya girmedi): sahibin mevcut PIN'i yeni PBKDF2 doğrulayıcısıyla gerçek PIN ekranından girildi ve oturum açıldı (masaüstünde doğrulama ~264 ms). PIN hiçbir dosyaya ya da çıktıya yazılmadı.

## 6. Aşama 03 sonuçları (08.12.2026)
1919 sahibin isteğiyle test edilmedi.

| Paket | Sonuç |
|---|---|
| `static-integrity.cjs` | **21/21**. Yeni kontroller: yükleyici dosyaları mevcut, her modül index ya da yükleyicide, SW ön yüklemesi ≤ 2 MB, oyunlarda CDN betiği yok (Tailwind hariç) |
| `app-routes` + `data-preservation` + `security` (masaüstü + mobil) | **87/87** (+1 bilinçli atlama) |
| `loading.spec.cjs` (yeni) | **9/9** (+1 bilinçli atlama): giriş ekranı ≤ 15 istek ve kabuk dışı modül yok; ziyaretçi #oyunlar yalnız kütüphaneyi yüklüyor; oyun rotasında arka plan yüklemesi yok, oyundan çıkınca tüm küreseller geliyor; paket yüklenemezse hata mesajı görünüyor; SW ilk ziyarette oyun/medya indirmiyor ve açılan oyunu önbelleğe alıyor |
| `game-lifecycle` masaüstü (52 oyun, ağ kapalı) | **52/52** |
| `game-lifecycle`, yerelleştirilen 8 oyun (masaüstü + mobil) | **16/16**. Önceden bilinen 4 "THREE is not defined" hatası giderildi, istisnalar listeden çıkarıldı |
| Katalog dışı yerelleştirilen oyunlar (kiri, ember, railway, demolition, ağ kapalı) | Sayfa hatası yok, `_lib` 404'ü yok |
| Mevcut paket (1919 ve match2d hariç, 4 işçi) | **125/125** |
| `match2d-browser` (1 işçi, sessiz makine) | **5/5** |
| Görsel karşılaştırma: Aşama 02 ↔ 03, 21 sayfa × masaüstü/mobil (ilk ekran) | **%0 piksel farkı** (sabit saat, animasyonlar kapalı, video/canvas/iframe gizli) |

Uyarlanan mevcut test: `mobile.spec.cjs` › "expanded dock…". Test Messenger stillerine oturumsuz sayfada güveniyordu; artık önce `msn` paketini yüklüyor.

## 7. Erişim değişikliği + Aşama 05 sonuçları (09.12.2026)
1919 sahibin isteğiyle test edilmedi.

| Paket | Sonuç |
|---|---|
| `static-integrity.cjs` | **24/24**. Yeni: tokens.css kabukta ilk stil, temel token'lar tanımlı, uygulama kodunda yerleşik diyalog yok |
| `app-routes` + `data-preservation` + `security` + `loading` + `design-system` (masaüstü + mobil) | **108/108** (+2 bilinçli atlama) |
| `design-system.spec.cjs` (yeni) | Token çözümleme (tembel CSS dahil); `BABAUI` confirm/prompt/alert klavye, odak ve dönüş değerleri; davetli çıkışı akışında uygulama içi diyalog; 9 sayfada gezinirken yerleşik diyalog açılmıyor |
| `security.spec.cjs` (yeni test) | Uçtan uca admin girişi: `#admin` → PIN → sahibe özel sayfa; admin çıkışı misafire döner |
| Mevcut paket (1919 ve match2d hariç, 4 işçi) | **125/125** |
| Node testleri | yeşil |
| Görsel karşılaştırma (açık erişim ↔ Aşama 05, 23 sayfa × 2 cihaz, ilk ekran) | 24 birim eşiğinde fark yalnız Oyunlar mobilde %0,14: hero görseli üzerindeki bulanıklık, işleme gürültüsü. 8 birim eşiğinde %0,02–0,18: bilinçli koyulaştırılan gri ikincil metinler |
| Lighthouse erişilebilirlik (6 sayfa, masaüstü) | 95 / 100 / **100** / 96 / 95 / **100** (önceden ZEN 88, Keşfet 95) |

Uyarlanan testler (erişim modeli): `app-routes` (kilit ekranı → misafir girişi ve gizli `#admin`), `loading` (kilit ekranı bütçesi → misafir ana sayfası paketleri; SW testinde ziyaret edilen sayfanın dosya sayısı sınırı kaldırıldı, "oyun/medya önceden inmez" kontrolü duruyor).

## 8. Amsterdam herkese açık + Aşama 06 sonuçları (09.12.2026)
1919 sahibin isteğiyle test edilmedi.

| Paket | Sonuç |
|---|---|
| `static-integrity.cjs` | **24/24** |
| `app-routes` + `data-preservation` + `security` + `loading` + `design-system` + `navigation` (masaüstü + mobil) | **120/120** (+6 bilinçli atlama: mobil alt menü testleri masaüstünde atlanır) |
| `navigation.spec.cjs` (yeni) | Kabuk rotalarına ≤ 3 dokunuş (ziyaretçi 15/15, sahip 19/19; görünür bağlantılardan hesaplanır, oyun rotaları açılmaz); hızlı arama (sayfa + oyun + Enter); sahibe özel sayfalar yalnız sahipte; mobil alt menü 4 sayfada: 5 öğe, ≥ 40 px, Ara düğmesi |
| `security.spec.cjs` (uyarlandı) | Amsterdam oyunu ziyaretçi, davetli ve sahip için görünür/açılır (önceden ziyaretçiden gizliydi) |
| Mevcut paket (mobile, game-cover-editor, arcade, lab-contrast, oyunlar-library; 1919 ve match2d hariç) | **80/80**. `mobile.spec` "TODAY and mobile nav" testi uyarlandı: Yedek artık alt menüde değil; Bugün kısayolunda ve hızlı aramada |
| Node testleri | yeşil |

Performans (PERFORMANCE-ASAMA-06.json, Aşama 05'e göre, 3 koşu medyanı): fark ölçüm gürültüsü içinde. Ana sayfa mobil LCP 4336 → 4416 ms (+%1,8), masaüstü 820 → 864 ms; istek sayısı ve aktarım (~400 KB mobil, 633 KB masaüstü) aynı. Oyunlar mobil LCP 8692 → 8876 ms (+%2); bu sayfanın ana sorunu KI-11 olarak Aşama 10'da.

## 9. Aşama 07 sonuçları (09.12.2026)
1919 sahibin isteğiyle test edilmedi.

| Paket | Sonuç |
|---|---|
| `static-integrity.cjs` | **24/24** |
| `app-routes` + `data-preservation` + `security` + `loading` + `design-system` + `navigation` + `cbn-today` (masaüstü + mobil) | **126/126** (+6 bilinçli atlama) |
| `cbn-today.spec.cjs` (yeni, 6 çalışma) | Bugün CBN kartları (not, alışkanlık, gelen kutusu); şema sürümü/depo listesi/not sayısı değişmez; boş veride boş durum; çevrimdışı eşitleme kuyruğu yenilemede korunur |
| Mevcut `mobile.spec` (4 profil) | **59/59** |

Performans (PERFORMANCE-ASAMA-07.json, bir önceki ölçüme göre): mobil LCP ana sayfa 4416 → 4384, Bugün 4192 → 4168, CBN 4520 → 4780 ms (aktarım 422 → 375 KB); istek sayıları aynı. Masaüstü Bugün LCP 500 → 656 ms görünüyor; diğer masaüstü sayfaları ±%6 olduğundan ölçüm gürültüsü olasıdır ama **doğrulanmadı** (3 koşu medyanı, küçük mutlak değer).

## 10. Aşama 08 sonuçları (09.12.2026)
1919 sahibin isteğiyle test edilmedi.

| Paket | Sonuç |
|---|---|
| `static-integrity.cjs` | **24/24** |
| `game-sdk.spec.cjs` (yeni, masaüstü + mobil) | **22/22**: SDK oyun betiklerinden önce; 5 oyunda duraklat → `performance.now` ve kareler durur, devamda oyun saati duraklatma süresi kadar geride (sıçrama yok), rotadan çıkarken `save`; arka plana geçişte duraklat + kaydet; `exit` → kütüphane; kayıt anahtarları korunur; SDK'sız oyunda düğme gizli; tek başına açılan oyunda SDK sessiz |
| `app-routes` + `data-preservation` + `security` + `loading` + `design-system` + `navigation` + `cbn-today` | **125/126** (+6 bilinçli atlama). Tek hata: SW sürüm güncellemesi testi 4 işçili yük altında 6 dk sınırını aştı; tek başına **12 sn'de geçti** (yük kaynaklı, kod hatası değil) |
| `game-lifecycle`: değişen 5 oyun + yasam + koy (masaüstü + mobil, ağ kapalı) | **14/14** |
| Köprü ayrı pakete alındıktan sonra `game-sdk` + `loading` + `navigation` | **43/43** (+5 atlama) |
| Mevcut paket (mobile, game-cover-editor, arcade, lab-contrast, oyunlar-library) | **80/80** |
| Node testleri | yeşil |

Performans (PERFORMANCE-ASAMA-08.json, 3 koşu medyanı): 2048 mobil LCP 1632 → 1680 ms, istek sayısı aynı (18). İlk denemede köprü `library` paketindeydi ve her oyun rotasına kritik yolda +1 istek ekliyordu (2048 mobil 1832 ms); ayrı `gamehost` paketine alındı. Ana sayfa mobil 4384 → 4456 ms (+%1,6). Oyunlar masaüstü 1108 → 1428 ms (+%29): sayfa içeriği değişmedi, yalnız arka plan ısınmasına 1,7 KB'lık bir dosya eklendi; ölçüm oynaklığı olabilir ama doğrulanmadı. Oyunlar mobil 8692 → 8836 ms (+%1,7).

## 11. Aşama 09 sonuçları (09.12.2026)
1919 sahibin isteğiyle test edilmedi.

| Paket | Sonuç |
|---|---|
| `static-integrity.cjs` | **24/24** |
| `zen.spec.cjs` (yeni, masaüstü + mobil, tek işçi) | **28/28**: 11 yerel sahne SDK'yı ilk betik olarak yüklüyor; her sahne açılıyor, SDK hazır, açılış süresi kaydediliyor, arka planda duraklıyor, "Devam et" ile sürüyor, kapatınca iframe ve katman kalmıyor, ZEN'de sayfa hatası yok; harici sahne sandbox + no-referrer, köprü yok; yanıt gelmeyen sahnede "Yeniden dene" çıkıyor ve ikinci denemede açılıyor |
| `app-routes` + `data-preservation` + `security` + `loading` + `design-system` + `navigation` + `cbn-today` + `game-sdk` | **148/148** (+6 bilinçli atlama) |
| Mevcut paket (mobile, game-cover-editor, arcade, lab-contrast, oyunlar-library) | **80/80** |
| Node testleri | yeşil |

İlk koşuda Zen Yolculuk ağsız açılışta "THREE is not defined" verdi (eskiden beri olan sorun: three.js CDN'den yükleniyordu). three r128 ve yükleyicileri `games/_lib`'den yüklenecek şekilde düzeltildi; DRACOLoader npm paketinden aynı sürümle eklendi.

## 12. Aşama 10 sonuçları (09.12.2026)
1919 sahibin isteğiyle test edilmedi.

| Paket | Sonuç |
|---|---|
| `static-integrity.cjs` | **24/24** |
| `library.spec.cjs` (yeni, masaüstü + mobil) | **10/10** (+4 bilinçli atlama: cihaza özel testler). Telefon + bilinmeyen bağlantı → video inmez, ▶ izin verir ve hatırlanır; hücresel → inmez; Wi-Fi → yükleme sonrası başlar; veri tasarrufu → hiçbir cihazda inmez; masaüstü → yükleme sonrası başlar; vitrin yalnız gezilen + sıradaki slayt görselini indirir; kapakların tamamı birden inmez, mobilde 1920 kapak inmez |
| Kabuk paketleri + `game-sdk` + `library` | **157/158** ilk koşuda. Tek hata yeni vitrin testindeydi: yük altında vitrin kendi zamanlayıcısıyla ilerleyip 3. görseli indirdi; test etkin slayda göre düzeltildi (2/2). Hero görseli değişikliğinden sonra ilgili testler **21/21** |
| Mevcut paket | **80/80**; `oyunlar-library` testi uyarlandı: 390 px görünümde video artık izinsiz inmiyor. Hero değişikliğinden sonra `oyunlar-library` + `mobile` **62/62** |
| Node testleri | yeşil |

## 13. Aşama 12 — son genel test (09.12.2026)
1919 sahibin isteğiyle test edilmedi.

| Paket | Sonuç |
|---|---|
| `BABA 2.0 baseline` tam set, CI (48331031419): statik + Node, tüm kabuk paketleri (app-routes, data-preservation, security, loading, design-system, navigation, cbn-today, game-sdk, library), ZEN, 52 oyun yaşam döngüsü (4 parça) | **Yeşil** |
| `Yayın (testli)` hızlı set, CI (48331031364) | **Yeşil**, ~6 dk; dalda yayın adımı beklendiği gibi atlandı |
| Hızlı set yerelde | **89/89** (+1 atlama), 2,9 dk |
| Mevcut paket yerelde | **80/80** |
| Performans | PERFORMANCE-FINAL.json; karşılaştırma FINAL-REPORT.md §3 |

## 14. CBN · Öncelik (10.12.2026)
Yeni modül `js/cbn/focus.js` (Görevler → "Öncelik ✦" sekmesi). Ücretsiz: anında sıralama cihazda; "Claude'a sor" metni panoya kopyalayıp claude.ai'yi açar (uygulama API çağırmaz), Claude'un JSON cevabı yapıştırılınca sıralama/öneri gösterilir. Görevler yalnız "Uygula" ile değişir; plan `S.settings.focusPlan`'da, görev kaydı yapısı değişmez.

| Paket | Sonuç |
|---|---|
| `cbn-focus.spec.cjs` (yeni, masaüstü + mobil) | **10/10**: sıralama (gecikmiş + acil önde, tamamlanan yok, bekleyen sonda), görüntüleme görevleri değiştirmez; yoğun günde "yarına taşı" yalnız Uygula ile; "Claude'a sor" panoya kopyalar + claude.ai açar, uygulama Claude'a istek göndermez; yapıştırılan cevap sıralama/not/öneri getirir, nottaki HTML çalışmaz, ertele Uygula ile işlenir, yeniden yüklemede kalır; geçersiz yapıştırma hata gösterir |
| `cbn-today` + `data-preservation` + `navigation` + `security` | yeşil (toplam 51/51, +5 bilinçli atlama) |
| `static-integrity.cjs` | 24/24 |
## 15. Açılış ekranı, kayan bant, bölüm iskeleti (10.12.2026)
- `index.html` `#bbSplash`: ilk HTML ile çizilen animasyonlu açılış (yıldız alanı, ışıltılı BABA. logosu, turuncu nokta, saate göre selamlama). Oturum başına bir kez; en az 1,9 sn (animasyon biter), en çok 3,6 sn; `pointer-events:none` (tıklamayı engellemez); hareketi azalt açıkken 0,35 sn. Otomasyonda (`navigator.webdriver`) ve `?splash=0` ile gösterilmez, `?splash=1` ile zorlanır. Ek istek yok.
- Bölüm paketi inerken "Yükleniyor…" yazısı yerine içerik iskeleti (`.bb-skel`; ekran okuyucu metni gizli).
- Bugün kayan bandı (`.td-ribbon`) her genişlikte ekranın iki kenarına uzanıyor (2480 px'te yarıda kalıyordu).

| Paket | Sonuç |
|---|---|
| `splash.spec.cjs` (yeni, masaüstü + mobil) | **13/13** (+1 atlama) |
| Kabuk paketleri + `game-sdk` + `library` | **157/158**; tek hata `library` vitrin testindeki zamanlama yarışı (bu değişiklikten bağımsız, tek başına 3/3 geçiyor) → test, etkin slaytı ve görselleri tek seferde okuyacak şekilde düzeltildi (2/2) |
| Mevcut paket | **80/80** |
| Lighthouse ana sayfa mobil | açılış ekranıyla 82–83, açılış ekranı kapalı 80 (önceki son ölçüm 83): fark yok |

## 16. BEN. — kişisel sayfa (10.12.2026)
`ben/index.html`: juliamoresco.com.br'deki "oda" mantığında özgün kişisel sayfa. Büyük tipografik giriş, çizilmiş (SVG) bir oda; raflardaki 10 nesne (fotoğraf makinesi, oyun kolu, gemi maketi, devedikeni, pasaport + bilet, bordo-mavi atkı, aile çerçevesi, kitaplar, dizüstü, kartvizit) yandan açılan çekmecelerde ilgili bölümü gösterir. Altında hakkımda, deneyim (LinkedIn profil PDF'inden), "benim dünyam", projeler, şehirler, hayal ve iletişim. TR/EN (BABA. dil ayarını paylaşır), mobilde yakın kadraj + nesne düğmeleri, klavye ve ekran okuyucu erişimi, hareketi azalt desteği. Gizlilik: sahibin seçimiyle eş/çocuk adları ve iş e-postası yok. Uygulamada üst menü "BEN." ve ana sayfa kartı; SW önbelleğinde.

| Paket | Sonuç |
|---|---|
| `ben.spec.cjs` (yeni, masaüstü + mobil) | **11/11** (+1 atlama). İlk koşu gerçek bir hata buldu: devedikeni sapları arasına tıklama arkadaki ışık katmanına gidiyordu → her nesneye görünmez tıklama alanı, süs katmanları tıklamaya kapalı |
| Kabuk paketleri (app-routes, navigation, loading, data-preservation, security, design-system) | **120/120** (+6 atlama) |
| Mevcut paket `mobile` + `oyunlar-library` | **62/62** |

### 16.1 BEN. 3B oda (10.12.2026)
`ben/room3d.js` (three.js r128, uygulamadaki yerel kopya `games/_lib`): pencereden gece Antalya denizi, sarkıt lamba (gölgeli, masaüstü), iki raf + masa; 10 etkileşimli 3B nesne + kupa ve saksı. Üzerine gelince nesne yükselir/döner ve etiket çıkar, tıklayınca çekmece açılır; açık çekmecenin nesnesi yükselmiş kalır. Fareyle (mobilde sürükleyerek) oda hafifçe döner, girişte kamera yaklaşır; hareketi azalt açıkken hareket yok. Kütüphane yalnız sahneye 600 px kala yüklenir (150 KB gzip + 8 KB); yalnız görünürken çizilir. WebGL yoksa (ya da `?3d=0`) 2B çizim yedeği kalır. Nesne düğmeleri artık her ekranda (klavye ve ekran okuyucu için).

| Paket | Sonuç |
|---|---|
| `ben.spec.cjs` (3B tıklama testi dahil) + `splash.spec.cjs` | **27/27** (+3 atlama). Test gerçek bir sorun buldu: atkının sarkan ucu yüzünden nesnenin ortasına tıklamak boşa gidiyordu → her 3B nesneye görünmez tıklama kutusu; fare paralaksı yarıya indirildi |
| Lighthouse `/ben/` | mobil **100** (LCP 1,08 sn, TBT 40 ms), masaüstü **100** |

### 16.2 BEN. yalnız sahip; aile, uzay, oyun; ayrıntılı 3B oda v5 (10.12.2026)
- Şimdilik yalnız admin oturumunda (`baba_ok`) açılır; menü bağlantısı `owner-only`, ana sayfa kartı yalnız sahipte; ziyaretçi `/ben/` adresinde ana sayfaya yönlenir; `noindex`. Sınır: statik dosya adresi bilinirse okunabilir (KI-04).
- İçerik: evli, iki kız çocuğu babası (isim yok), İskoçya hayali; kamera Nikon D3100; ilgi alanlarına uzay ve teknoloji, hobilere oyun oynamak eklendi; yeni çekmece `uzay` (2B'de teleskop, 3B'de pencereye/aya bakan teleskop).
- `room3d.js` v5: yuvarlatılmış kenarlı (bevel) ve torna (lathe) modeller, PMREM ortam yansıması, yumuşak gölgeler; DSLR (logosuz), düğmeli oyun kolu, radarı dönen römorkör, devedikeni, çerçeve, kitaplar, tuşlu dizüstü, teleskop. 11 etkileşimli nesne, görünmez tıklama kutuları korunuyor.
- `ben.spec.cjs` + `splash.spec.cjs` **29/29** (+3 atlama); statik bütünlük 24/24. Çekmece düğmesi testi `?3d=0` ile koşuyor (yazılımsal WebGL yükü).

### 16.3 BEN. renkli tasarım + izometrik 3B diorama v6 (10.12.2026, dalda — canlı değil)
- Son yön (sahip: "üst klasman tasarımcı gözü"): kemik zemin #f2ece3, mürekkep #17181c, kil #c4553b, derin petrol #1f4b57, kum #d8c5a8; grotesk + italik serif tipografi, ince çizgiler, ızgara kartlar, yumuşak (ease-out) hareketler, hafif film greni. 3B oda: alçı duvar, meşe zemin, ceviz raf/masa, pirinç lamba, kil halı, petrol taban. Önceki renkli denemeler (gökkuşağı, lacivert-turuncu) reddedildi. Eski madde: hareketli renk lekeleri, harf harf düşen gökkuşağı başlık, kayan şerit, zıplayan etiketler, renkli kartlar ve açılış animasyonları, ilerleme çubuğu, renkli imleç (yalnız fareli cihazlar). `prefers-reduced-motion` tüm animasyonları kapatır.
- `room3d.js` v6: Awwwards'taki izometrik "oda dioraması" portfolyolarından esinlenen (kopya değil) ortografik kamerayla süzülen renkli oda; nesneler ölçeklenerek belirir, salınır; dönen radar, renk değiştiren lamba, yörüngedeki roket ve gezegen, kupadan buhar, çerçeveden kalpler, teleskoptan yıldızlar, pencerede kayan yıldız, uçuşan konfeti, tıklamada renkli patlama.
- Mobilde kayan şeridin yatay taşması tıklama konumlarını kaydırıyordu (gerçek hata, 3B testi buldu) → `overflow-x` kapatıldı; giriş düşüşü nesneleri üst üste bindirdiği için yalnız ölçekle belirme.
- `ben.spec.cjs` 3B testi masaüstü + mobil geçti; 11 nesnenin hepsi mobilde doğru çekmeceyi açıyor. `splash.spec.cjs` ağır WebGL testleriyle birlikte koşunca mobilde bir kez kararsız, tek başına 39/39 (`--repeat-each=3`); dosyası değişmedi. Statik bütünlük 24/24.

### 16.4 BEN. foto-gerçekçi oda v9 (11.12.2026, dalda)
- Sahibin Gemini'de ürettiği render (`ben/room/room-wide.webp`, 2400×1350) + derinlik haritası (`room-depth.webp`). three.js shader'ı derinliğe göre paralaks yapar; lamba nefesi, pencere ışık huzmesi, toz parçacıkları, vinyet/gren; 11 nesnede tıklanabilir nokta (button, klavyeyle de erişilir). Telefonda görüntü kırpılır, sürükleyerek kaydırılır; `project(k)` nesneyi ortalar.
- Masadaki iki çerçevede sahibin Gemini ile ürettiği tek bir temsili animasyon tarzı aile portresi (eş + 2 kız; sahip tek foto istedi), küçük çerçevede gün batımı deniz manzarası; raftaki diğer portre bulanık. Logo/marka/oyun adı yok (prompt'ta istendi).
- `ben.spec.cjs` 16/16 (+2 atlama), statik bütünlük 24/24.

### 16.5 BEN. oda: tıklayınca yakınlaşma (11.12.2026, dalda)
- 3B odada nokta ya da alttaki nesne düğmesi sağ çekmeceyi açmaz: görüntü o nesneye yumuşakça yaklaşır (masaüstü 2,5×, telefon 2,1×), bilgi kartı oda içinde açılır (masaüstü sol alt, telefon alt). "Odaya dön", Esc ya da boş alana tıklama geri uzaklaştırır; odak noktaya döner. WebGL yoksa (2B yedek) çekmece aynen çalışır.
- `ben.spec.cjs` 3B testi kartı ve çekmecenin açılmadığını doğruluyor: 16/16.

### 16.7 BEN. tek ekran oda (11.12.2026, dalda)
- Sayfa kaydırılmıyor: oda tam ekran (telefonda üstte kimlik, ortada oda, altta nesne düğmeleri). Bölümler kaldırıldı; içerikleri kartlarda: İşim = tüm deneyim (7), Hakkımda = tanıtım + dünyam (8), Dijital işler = 5 proje, Seyahat = 8 şehir, İletişim = bağlantılar.
- Görsel/animasyon: kararmadan açılan ve yakından uzaklaşan giriş, monitör/oyun ekranı/PC/lambalarda nabız gibi ışıklar, pencerede deniz pırıltısı ve kayan yıldız, toz, kartta kademeli içerik girişi.
- `ben.spec.cjs` 16/16 (+2 atlama), statik 24/24.
