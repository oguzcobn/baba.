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
