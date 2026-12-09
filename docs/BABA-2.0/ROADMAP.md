# BABA. 2.0 — Yol Haritası

Her aşama ayrı bir dalda (`baba-2.0/asama-NN`) geliştirilir. Bir aşama ancak **çıkış kriterleri** sağlanınca, testler yeşilken ve sahip onay verdikten sonra `main`'e birleştirilir. Kriterler ölçülebilir olmalı; ölçüm yoksa iddia da yok.

**Her aşamada geçerli genel kriterler**
- `node tests/baba2/static-integrity.cjs` yeşil.
- `tests/baba2/*.spec.cjs` yeşil (yalnız `known-issues.json` içindeki maddeler hariç; yeni madde eklemek gerekçe ister).
- `data-preservation.spec.cjs` yeşil. Hiçbir localStorage anahtarı, IndexedDB kaydı ya da oyun kaydı kaybolmaz.
- Performans `tools/baba2/perf-baseline.cjs` ile ölçülür ve `PERFORMANCE-BASELINE.json` ile karşılaştırılır. Gerileme varsa gerekçesi yazılır.
- Değişiklik tek bir PR'da ve `git revert` ile geri alınabilir.

| # | Aşama | Amaç | Çıkış kriteri (özet) | Durum |
|---|---|---|---|---|
| 01 | Analiz, yedek, test altyapısı | Ölç, belgeleyip bekçileri kur | Bu belge seti + 4 test paketi + CI iş akışı + yedek dalı | **Tamamlandı** (dal `baba-2.0/asama-01`, CI yeşil) |
| 02 | Güvenlik ve veri izolasyonu | KI-01…KI-06, KI-10 | Merkezi yetki modülü; PIN PBKDF2 + deneme kısıtı; yetişkin içerik `OWNER_GAMES`'te; XSS ve davetli izolasyonu testli. Sunucu tarafı davetler ve PIN yenileme sahibin kararına/eylemine bağlı (SECURITY.md §3) | **Tamamlandı** (dal `baba-2.0/asama-02`, sahip eylemleri bekliyor) |
| 03 | Modüler yükleme + SW | KI-08, KI-09, KI-15, KI-16 | Giriş ekranı ≤ 15 istek ve ≤ 150 KB; mobil LCP (aynı profil) ≥ %40 iyileşme; SW ilk ziyarette ≤ 2 MB; CDN betikleri yerelde | **Tamamlandı** (dal `baba-2.0/asama-03`). Oturum açık sayfaların mobil LCP hedefi tutmadı; ayrıntılar aşağıda |
| 04 | Game Launcher | Açılış güvenilirliği, KI-07, KI-12, KI-13 | Tek katalog manifesti; 52/52 oyun ağsız açılıyor; eskimiş testler güncel; açılışta yükleme göstergesi ve zaman aşımı/yeniden deneme | **Ertelendi** (09.12.2026, sahibin isteğiyle Aşama 05'e geçildi). 52/52 oyun ağsız açılıyor (Aşama 03); launcher, KI-12, KI-17 ve KI-19 açık |
| 05 | BABA Design System | Ortak token ve bileşenler | 27 CSS dosyasının ortak token'lara bağlanması; erişilebilirlik ≥ 95 (LH); `confirm()` kalkıyor (KI-14) | **Tamamlandı** (dal `baba-2.0/asama-05`). Token'lara bağlama kısmi: 546 sabit renk; ayrıntılar aşağıda |
| 06 | Bugün + navigasyon | Sadeleştirilmiş gezinme | Mobil alt menü + hızlı arama; kabuk rotalarının tamamı ≤ 3 dokunuşta | **Tamamlandı** (dal `baba-2.0/asama-06`; birleştirme sahibin onayında) |
| 07 | CBN entegrasyonu | CBN modülleri Bugün'e bağlansın | IndexedDB şeması bozulmadan; eşitleme testleri | **Tamamlandı** (dal `baba-2.0/asama-07`; birleştirme sahibin onayında) |
| 08 | BABA Game SDK | Oyun ↔ kabuk sözleşmesi | `postMessage` API'si (pause/resume/save/exit); en az 5 oyun SDK'ya geçmiş | **Tamamlandı** (dal `baba-2.0/asama-08`; birleştirme sahibin onayında) |
| 09 | ZEN. 2.0 | Sahneler launcher/SDK üzerinden | Harici iframe sahneleri izole; ölçülmüş açılış süreleri | **Tamamlandı** (dal `baba-2.0/asama-09`; birleştirme sahibin onayında) |
| 10 | Oyun kütüphanesi | KI-11 | Oyunlar sayfası mobil LH ≥ 75; kapaklar tembel yükleniyor; video yalnız Wi-Fi/izinle | **Tamamlandı** (dal `baba-2.0/asama-10`; birleştirme sahibin onayında) |
| 11 | BABA. LAB | Geliştirme merkezi | Lab/Play/Akış tek merkezde | **Atlandı** (09.12.2026, sahibin kararı: üç sayfa çalışıyor, ≤ 3 dokunuşta ve hızlı aramada; kazanç görünüşte) |
| 12 | Final | Regresyon + yayın | Tüm testler yeşil; Pages yayını testlere bağlı | **Tamamlandı** (dal `baba-2.0/asama-12`); testli yayın sahibin Pages ayarıyla etkinleşir — FINAL-REPORT.md |

## Aşama 02'ye geçiş kriterleri
Aşama 02'ye ancak aşağıdakiler tamamlandığında başlanmalı:

1. [x] Mevcut durum envanteri (`AUDIT.md`, `INVENTORY.json`)
2. [x] Yedek: `main` @ `7ab7f91` → `baba-2.0/yedek-main-7ab7f91` dalı
3. [x] Statik bütünlük testi yerelde yeşil (14/14)
4. [x] Kabuk rotaları masaüstü ve mobilde yeşil (66/66)
5. [x] 52 oyun aç/kapat/yeniden aç testi tamamlandı; bilinen sorunlar listede
6. [x] Veri koruma ve SW güncelleme testleri yeşil (5/5)
7. [x] Performans başlangıcı kaydedildi (yerel ölçüm + Lighthouse)
8. [x] `BABA 2.0 baseline` iş akışı GitHub Actions'ta yeşil (çalışma 48074519167: static, shell-and-data, games 1-4)
9. [ ] **Sahip kararı:** `main` için branch koruması (zorunlu kontroller) açılsın mı? (KI-10)
10. [ ] **Sahip kararı:** "Sahibe özel" içerik gerçekten gizli mi olmalı, yoksa gizlemek yeterli mi? (KI-04) Aşama 02'nin kapsamını bu belirler.
11. [ ] İsteğe bağlı: Canlı site performans ölçümü (`workflow_dispatch` → `run_perf: true`)

## Aşama 02 sonucu (08.12.2026)
Ayrıntılar SECURITY.md, KNOWN-ISSUES.md ve TEST-BASELINE.md §5'te.

**Tamamlanan**
- [x] Önceki aşamanın kırık testleri: arcade ve kütüphane testleri güncellendi; match2d doğrulandı; 1919 sahibin isteğiyle kapsam dışı.
- [x] `js/auth.js` merkezi yetki modülü; PBKDF2 PIN doğrulayıcısı, deneme kısıtı, eski özet taşıma.
- [x] `amsterdam-coffeeshop` sahibe özel (KI-05).
- [x] XSS ve davetli ↔ sahip izolasyon testleri (`tests/baba2/security.spec.cjs`).
- [x] Masaüstü ve mobil testler yeşil; performans Aşama 01 ile karşılaştırıldı (PERFORMANCE-ASAMA-02.json: +1 istek, +3 KB; zamanlar ölçüm gürültüsü içinde).
- [x] Canlı site ilk kez ölçüldü (GitHub Actions üzerinden).

**Sahip eylemi bekleyen (Aşama 03'e geçişi engellemez)**
- [ ] Yeni PIN belirleyip doğrulayıcıyı `DEFAULT_VERIFIER`'a taşımak (KI-01).
- [ ] Sunucu tarafı davetler isteniyor mu? (KI-02)
- [ ] `main` için dal koruması (KI-10).
- [ ] `baba-2.0/asama-01` ve `baba-2.0/asama-02` dallarının `main`'e birleştirilmesi. Testler yeşil; birleştirme ve yayın yalnız sahibin onayıyla yapılır.

## Aşama 03'e geçiş kriterleri
1. [x] Aşama 02 dalında `BABA 2.0 baseline` CI yeşil
2. [x] `data-preservation` ve `security` testleri yeşil
3. [ ] Aşama 01 + 02 dallarının sahibin onayıyla `main`'e alınması (Aşama 03, kabuk ve SW'yi değiştireceği için bu temel üzerine kurulmalı)

## Aşama 03 sonucu (08.12.2026)
Ayrıntılar: PERFORMANCE-ASAMA-03.json, TEST-BASELINE.md §6, ARCHITECTURE.md §3.

| Kriter | Hedef | Sonuç | Durum |
|---|---|---|---|
| Giriş ekranı istek sayısı | ≤ 15 | 76 → **12** | ✅ |
| Giriş ekranı aktarım | ≤ 150 KB | 621 → **84 KB** | ✅ |
| Mobil LCP iyileşmesi (giriş ekranı) | ≥ %40 | 4.160 → **956 ms** (−%77) | ✅ |
| Mobil LCP iyileşmesi (oyun rotaları: 2048, dsan-shipyard, koy) | ≥ %40 | −%57…−%62 | ✅ |
| Mobil LCP iyileşmesi (oturum açık sayfalar: Bugün, CBN, Oyunlar) | ≥ %40 | −%4…−%9 (FCP −%57) | ❌ |
| SW ilk ziyaret ön yüklemesi | ≤ 2 MB | 40,3 MB → **1,84 MB** | ✅ |
| CDN betikleri yerelde | hepsi | 9 kütüphane yerelde; Tailwind (4 oyun) ve üçüncü taraf 3D modeller/WASM CDN'de | ⚠️ kısmen |

Oturum açık sayfalarda LCP'nin pek değişmemesinin nedeni: bu sayfalarda en büyük öğe CBN/Bugün içeriği, o içerik de CBN paketi (~13 dosya) ve ortak modüller yüklendikten sonra çiziliyor. Daha fazla kazanç için CBN paketinin bölünmesi ve kritik içeriğin önce çizilmesi gerekiyor; bu iş Aşama 07 (CBN entegrasyonu) için not edildi.

## Aşama 04'e geçiş kriterleri
1. [x] Aşama 03 dalında testler yeşil (masaüstü + mobil; CI çalışması push sonrası)
2. [x] Görsel gerileme yok (21 sayfa × 2 cihaz, Aşama 02 ile piksel karşılaştırması %0 fark)
3. [x] Aşama 01–03, sahibin onayıyla 08.12.2026'da `main`'e alındı (7ab7f91 → 7adca9d, ileri sarma). Pages yayını ve `main` iş akışları yeşil; "Mobile browser smoke tests" de artık yeşil (önceden kırmızıydı).

### Canlı ölçüm: yayın öncesi → sonrası (mobil profil)
| Sayfa | LCP | Aktarım | İstek |
|---|---|---|---|
| Giriş ekranı | 3,68 → **0,85 sn** | 610 → 79 KB | 75 → 11 |
| 2048 | 3,64 → **1,44 sn** | 611 → 108 KB | 75 → 15 |
| koy | 3,63 → **1,44 sn** | 2.550 → 2.046 KB | 86 → 26 |
| DSAn tersane | 3,64 → **1,43 sn** | 890 → 388 KB | 86 → 26 |
| CBN | 4,12 → 3,99 sn | 611 → 410 KB | 75 → 55 |
| Bugün | 3,73 → 3,60 sn | 716 → 724 KB | 78 → 80 |
| Oyunlar | 19,9 → 19,1 sn | 4.401 → 4.408 KB | 128 → 130 |

Lighthouse mobil performans: giriş 80 → **100**, Oyunlar 74 → **80**, ZEN 90 → 85 (ZEN değişmedi; tek koşuluk oynaklık). Oyunlar sayfasının mobildeki yavaşlığı (KI-11) Aşama 10'un konusu.

## Erişim modeli değişikliği (09.12.2026, sahibin kararı)
Uygulama herkese açık; PIN yalnız gizli `#admin` girişinde, sahibe özel bölümler için kullanılıyor. Dal: `baba-2.0/acik-erisim` (SECURITY.md başı, PERFORMANCE-ERISIM.json).

## Aşama 05 sonucu (09.12.2026)
Ayrıntılar: DESIGN-SYSTEM.md, TEST-BASELINE.md §7, PERFORMANCE-ASAMA-05.json.

| Kriter | Sonuç | Durum |
|---|---|---|
| Ortak token kaynağı | `css/tokens.css` (palet + anlamsal + biçim); eski kök değişkenler token'lara bağlı | ✅ |
| 27 CSS dosyasının token'lara bağlanması | 23 dosyada 546 sabit renk birebir aynı token'a bağlandı (görsel fark %0). Kalan ~990 tekil renk modül elden geçirmelerinde taşınacak | ⚠️ kısmen |
| Lighthouse erişilebilirlik ≥ 95 (6 sayfa) | 95 / 100 / 100 / 96 / 95 / 100 (önceden 95 / 100 / 88 / 96 / 95 / 95) | ✅ |
| `confirm()` / `prompt()` / `alert()` kalkıyor (KI-14) | Uygulama kodunda 0 (önceden 33); `BABAUI` diyalogları | ✅ |

## Aşama 06'ya geçiş kriterleri
1. [x] Aşama 05 testleri yeşil (yerel masaüstü + mobil)
2. [x] `baba-2.0/asama-05` CI çalışması yeşil (48174496566)
3. [x] Açık erişim ve Aşama 05 sahibin onayıyla `main`'e alındı (d9bb8ac, `baba-v230`)

## Amsterdam oyunu herkese açıldı (09.12.2026, sahibin kararı)
`BABAAuth.OWNER_GAMES` boş; `amsterdam-coffeeshop` ziyaretçi, davetli ve sahip için aynı. Sahibe özel kalanlar: İş, İş merkezi, Davetler & erişim, Trabzonspor. Test: `security.spec.cjs`.

## Aşama 06 sonucu (09.12.2026)
Ayrıntılar: TEST-BASELINE.md §8, PERFORMANCE-ASAMA-06.json.

| Kriter | Sonuç | Durum |
|---|---|---|
| Mobil alt menü | Bugün · CBN · Ana · Oyunlar · Ara. Menü artık kabukta (`quick-nav.js/css`): paket yüklenmesinden bağımsız, doğrudan `#oyunlar` açılışında da var (önceden yoktu). CBN kendi alt çubuğunu korur | ✅ |
| Hızlı arama | Düğme alt menüde ve üst çubukta; 52 oyun + tüm kabuk sayfaları + CBN alt sayfaları (Görevler, Takvim, Notlar); sahibe özel sayfalar yalnız sahipte | ✅ |
| Kabuk rotaları ≤ 3 dokunuş | Ziyaretçi 15/15, sahip 19/19 rota (test: `navigation.spec.cjs`, gerçek görünür bağlantılardan hesaplanır) | ✅ |
| Bugün sayfası | Değiştirilmedi (içeriği Aşama 07'nin CBN entegrasyonuna bırakıldı) | — |

## Aşama 07'ye geçiş kriterleri
1. [x] Aşama 06 testleri yeşil (yerel masaüstü + mobil)
2. [x] `baba-2.0/asama-06` CI çalışması yeşil (48240566979)
3. [x] Amsterdam değişikliği ve Aşama 06 sahibin onayıyla `main`'e alındı (5d8b35b, `baba-v231`)

## Aşama 07 sonucu (09.12.2026)
Ayrıntılar: TEST-BASELINE.md §9, PERFORMANCE-ASAMA-07.json.

| Kriter | Sonuç | Durum |
|---|---|---|
| CBN modülleri Bugün'e bağlandı | Bugün sayfasında yeni "Son notlar" (4) ve "Alışkanlıklar (n/m bugün)" kartları, gelen kutusu kısayolu; yalnız okuma, mevcut `CBN.S` verisinden | ✅ |
| IndexedDB şeması bozulmadan | Şema sürümü, depo listesi ve not sayısı değişmedi (test); kod yeni depo/sürüm eklemedi | ✅ |
| Eşitleme testleri | Çevrimdışı kuyruk: düzenleme kuyruğa giriyor, yenilemede korunuyor, ağ yokken hata yok. **Doğrulanamayan:** gerçek Supabase ile uçtan uca eşitleme (sandbox dış ağa kapalı) | ⚠️ kısmen |
| Aşama 03'ten not: CBN paketinin bölünmesi | Yapılmadı; Bugün sayfası hâlâ `social` + `cbn` paketlerini bekliyor (mobil LCP ~4,2 sn). İleri bir aşamaya (10/12) kaldı | ❌ |

## Aşama 08'e geçiş kriterleri
1. [x] Aşama 07 testleri yeşil (yerel masaüstü + mobil)
2. [x] `baba-2.0/asama-07` CI çalışması yeşil (48248245620)
3. [x] Aşama 07 sahibin onayıyla `main`'e alındı (9f2a49c, `baba-v232`)

## Aşama 08 sonucu (09.12.2026)
Ayrıntılar: GAME-SDK.md, TEST-BASELINE.md §10.

| Kriter | Sonuç | Durum |
|---|---|---|
| `postMessage` API'si: pause / resume / save / exit | `games/_lib/baba-sdk.js` (oyun) + `js/game-host.js` (kabuk). Varsayılan duraklatma ek oyun kodu gerektirmez (rAF, zaman, ses, medya) | ✅ |
| En az 5 oyun SDK'ya geçmiş | 5: kafa-topu, yilan-arenasi, runaway-cheese, akvaryum, dune (3'ünde kayıt işleyicisi) | ✅ |
| Arka plana geçişte duraklat + kaydet; rotadan çıkarken kaydet | Testli (masaüstü + mobil) | ✅ |
| Gerçek telefonda kilit/sekme değişimi | Doğrulanamadı (yalnız tarayıcı öykünmesi) | ⚠️ |

## Aşama 09'a geçiş kriterleri
1. [x] Aşama 08 testleri yeşil (yerel masaüstü + mobil)
2. [x] `baba-2.0/asama-08` CI çalışması yeşil (48262832775)
3. [x] Aşama 08 ve yeni PIN doğrulayıcısı sahibin onayıyla `main`'e alındı (`baba-v234`)

## Aşama 09 sonucu (09.12.2026)
Ayrıntılar: GAME-SDK.md, TEST-BASELINE.md §11, PERFORMANCE-ASAMA-09.json.

| Kriter | Sonuç | Durum |
|---|---|---|
| Sahneler launcher/SDK üzerinden | 11/11 yerel ZEN sahnesi Game SDK'da; ZEN başlatıcısı `BABAGameHost` ile bağlanıyor: arka planda duraklat + kaydet, kapatınca kayıt ve iframe temizliği. Yükleme 7 sn'yi aşarsa ya da hata olursa "Yeniden dene" | ✅ |
| Harici iframe sahneleri izole | After Hours: `sandbox` (betik + kendi kökeni + işaretçi kilidi + form; üst pencereyi yönlendiremez, açılır pencere açamaz), `referrerpolicy=no-referrer`, SDK köprüsü bağlanmaz. **Doğrulanamayan:** sahnenin sandbox altında gerçekten çalıştığı (sandbox dış ağa kapalı) | ⚠️ kısmen |
| Ölçülmüş açılış süreleri | 11 sahne × masaüstü/mobil ölçüldü; medyan masaüstü ~1,2–1,4 sn, mobil öykünme ~0,9 sn; en yavaş EMBER. ve GMN-09 (3,8–4,7 sn). SDK'lı ve SDK'sız sürüm medyanları ölçüm oynaklığı içinde aynı | ✅ |
| Ek düzeltme | Zen Yolculuk three.js'i CDN yerine yerelden (`games/_lib`, DRACOLoader eklendi): ağsız açılışta "THREE is not defined" hatası giderildi | ✅ |

## Aşama 10'a geçiş kriterleri
1. [x] Aşama 09 testleri yeşil (yerel masaüstü + mobil)
2. [x] `baba-2.0/asama-09` CI çalışması yeşil (48272680740; artık navigation, cbn-today, game-sdk ve zen testleri de CI'da)
3. [x] Aşama 09 sahibin onayıyla `main`'e alındı (`baba-v235`; önce `main`'deki Zen Yolculuk düzeltmesi #135 ile birleştirildi, birleşik sürümün CI'ı 48297445426 yeşil)

## Aşama 10 sonucu (09.12.2026)
Ayrıntılar: TEST-BASELINE.md §12, PERFORMANCE-ASAMA-10.json.

| Kriter | Sonuç | Durum |
|---|---|---|
| Oyunlar sayfası mobil Lighthouse ≥ 75 | **49 → 83–87** (4 koşu). LCP 10,0 → 1,7 sn, aktarım 8,4 → 1,36 MB (yerel sunucu, Lighthouse mobil profili) | ✅ |
| Kapaklar tembel | Kart kapakları `loading=lazy` (zaten vardı) + mobilde doğru boyut ipucu (2 sütun → 640 px sürüm; önce 1280 iniyordu). Vitrin görselleri yalnız sıra gelince (etkin + sonraki) iniyor | ✅ |
| Video yalnız Wi-Fi/izinle | Telefonda yalnız `connection.type` Wi-Fi/kablolu ise ya da kullanıcı ▶ ile izin verdiyse (izin hatırlanır). Bağlantı türü bilinmeyen telefon (iOS) ve hücresel: video yok, poster görseli. Veri tasarrufu açıksa hiçbir cihazda yok. Masaüstünde sayfa yüklendikten ve tarayıcı boşa çıktıktan sonra başlar | ✅ |
| Gerçek iPhone/Android'de davranış | Doğrulanamadı (yalnız bağlantı türü taklidiyle) | ⚠️ |

## Aşama 11'e geçiş kriterleri
1. [x] Aşama 10 testleri yeşil (yerel masaüstü + mobil)
2. [x] `baba-2.0/asama-10` CI çalışması yeşil (48320235550; ilk koşu 48315208806 KI-22 yüzünden kırmızıydı)
3. [x] Aşama 10 sahibin onayıyla `main`'e alındı (19fccd2, `baba-v236`)

