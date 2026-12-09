# BABA. 2.0 — Bilinen Sorunlar (Aşama 01 başlangıç kaydı)

**Durum etiketleri**
- **Doğrulandı:** Sorun test ya da ölçümle yeniden üretildi.
- **Kodla doğrulandı:** Kaynak kod incelemesiyle kesinleşti ama çalışma zamanında üretilmedi.
- **Doğrulanamadı:** Bu ortamda test edilemedi.

**Önem dereceleri:** Kritik / Yüksek / Orta / Düşük.

Makinece okunan bilinen sorun listesi `tests/baba2/known-issues.json` dosyasında. Testler bu listedeki hataları regresyon saymıyor; listeye girmemiş her yeni hata testi kırıyor. Bir sorun düzeltildiğinde hem bu dosyadan hem JSON'dan kaldırılmalı.

| ID | Başlık | Önem | Durum | Aşama |
|---|---|---|---|---|
| KI-01 | Sahip PIN'i istemci tarafında; varsayılan PIN kaynak koddan bulunabiliyor | Yüksek (önceden Kritik) | **Giderildi (09.12.2026):** sahip yeni PIN belirledi; yeni doğrulayıcı (yeni tuz) kodda, eski PIN hiçbir cihazda geçmiyor (git geçmişindeki eski özet artık işe yaramıyor) | 02 |
| KI-02 | Davet kodu herkese açık algoritmayla üretilebiliyor; sahte davet kabul ediliyor | Orta (önceden Kritik) | Açık; etkisinin sınırlı olduğu test edildi (sahip verisi ve sahip sayfaları kapalı, XSS yok) | 02→sahip kararı |
| KI-03 | `baba_ok` bayrağı tek satırla oturum açtırıyor | Düşük | **Kabul edilmiş risk** (statik istemcide aşılamaz sınır yok; SECURITY.md §1) | — |
| KI-04 | "Sahibe özel" içerik statik barındırmada herkese açık | Yüksek | Kodla doğrulandı | 02 |
| KI-05 | Yetişkin temalı oyun herkese açık katalogda; PIN kapısı ölü kod | — | **Giderildi (02):** `OWNER_GAMES`; test edildi | 02 |
| KI-06 | Supabase publishable key istemcide (beklenen durum); canlı RLS doğrulanmadı | Düşük | Doğrulanamadı | 02 |
| KI-07 | 10 oyun CDN betiklerine bağımlı; 4 katalog oyunu ağsız açılmıyor | Düşük (önceden Yüksek) | **Büyük ölçüde giderildi (03):** kütüphaneler `games/_lib`'de, 4 oyun ağsız açılıyor; Tailwind + 3D modeller CDN'de | 03 / 04 |
| KI-08 | Kabuk her rotada 47 betik + 27 CSS yüklüyor | — | **Giderildi (03):** kabuk 6 betik + 4 CSS; diğerleri paketler hâlinde | 03 |
| KI-09 | SW ilk ziyarette 317 dosya / 40,3 MB indiriyor | — | **Giderildi (03):** 81 dosya / 1,84 MB; oyunlar açıldıkça önbelleğe giriyor | 03 |
| KI-10 | CI kırmızıyken `main` GitHub Pages'e yayınlanıyor | Yüksek | **Çözüm hazır (Aşama 12):** `pages-deploy.yml` yalnız hızlı test seti geçerse yayınlar; etkinleşmesi için sahibin Settings → Pages → Source = GitHub Actions yapması gerekiyor (API bu ortamda kapalı) | 12 |
| KI-11 | Oyunlar sayfası mobilde ağır (LH 45, 4,4–8 MB) | Orta | **Giderildi (Aşama 10: LH 83–87, 1,36 MB)** | 03 / 10 |
| KI-12 | Ağır 3D oyunlar aynı kökenli iframe'de ana iş parçacığını uzun süre kilitliyor | Orta | Doğrulandı (yazılımsal GPU) | 04 / 08 |
| KI-13 | Mevcut 35 Playwright testi kırık (eskimiş ya da gerçek hata) | Düşük | **Kısmen giderildi (02):** arcade + kütüphane düzeltildi; match2d tek işçiyle geçiyor; 1919 (19 test) sahibin isteğiyle test dışı | 02 |
| KI-14 | Davetli çıkışı yerleşik `confirm()` kullanıyor | — | **Giderildi (05):** uygulama kodunda yerleşik diyalog kalmadı, `BABAUI` | 05 |
| KI-15 | SW güncellemesinden hemen sonraki gezinme bir kez `ERR_ABORTED` verdi | Düşük | Gözlendi, kök nedeni doğrulanmadı | 03 |
| KI-16 | Depo 186 MB; tek dosyalık ağır içerikler var | Düşük | Doğrulandı | 03 / 12 |
| KI-17 | `amsterdam-coffeeshop` CI'da 270 sn içinde açılamadı | Orta | Doğrulandı (CI); uzun süreyle geçiyor | 04 |
| KI-18 | 1919 oyunu test edilmiyor | — | Sahibin isteği (08.12.2026) | — |
| KI-19 | Jack Boston "tanık telefonla arar" testi kararsız | Düşük | Doğrulandı: yerelde 4 koşuda 1 hata, `main` CI'da da başarısız | 04 |
| KI-20 | Lighthouse CI konteynerinde açılmadı (Target closed / NO_FCP) | — | **Giderildi:** CI çalışması 48108136158'de 6/6 Lighthouse raporu üretildi | — |

---

### KI-01 — Sahip PIN'i istemci tarafında; varsayılan PIN kaynak koddan bulunabiliyor
- **Kanıt:** `js/games.js:8-10`. `DEFAULT_HASH` kaynak kodda duruyor; PIN özeti kriptografik olmayan `cyrb53('lale-ela:'+pin)` ile alınıyor. 6 haneli uzayın tamamı (10⁶ aday) Node'da **475 ms**'de tarandı ve **tek eşleşme** bulundu. PIN bilerek hiçbir belgeye yazılmadı.
- **Etki:** Siteyi açabilen herkes sahip oturumu açabilir. Kodun kendi yorumu bunu yalnızca çocuk kilidi olarak tanımlıyor; ancak sahip rotaları (İş, Trabzonspor, Davetler) ve CBN verisi aynı kapının arkasında.
- **Not:** Varsayılan PIN cihazda değiştirildiyse o cihazda özet localStorage'da tutuluyor. Yine de aynı yöntemle bulunabilir.

### KI-02 — Davet kodu herkese açık algoritmayla üretilebiliyor
- **Kanıt:** `inviteCode(ad)` gizli bir anahtar içermiyor. `app-routes.spec.cjs` › "davetli yalnız sahip rotalarını göremez" testi kodu kaynaktan üretti ve uygulama sahte daveti kabul etti (`forgedInviteAccepted: true`, masaüstü ve mobil).
- **Etki:** Herkes istediği isimle davetli olabilir. Bu, CBN'nin `cbn-g-<kod>` veritabanını ve davetli rotalarını açıyor. Sahibe özel rotalar (is, erisim, ts) davetliye kapalı kalıyor; bu da testle doğrulandı.

### KI-03 — `baba_ok` bayrağı tek satırla oturum açtırıyor
- **Kanıt:** `sessionStorage.setItem('baba_ok','1')` yazmak sahip oturumu açmaya yetiyor. Mevcut testler ve Aşama 01 testleri bu yöntemi kullanıyor.

### KI-04 — "Sahibe özel" içerik statik barındırmada herkese açık
- **Kanıt:** GitHub Pages'te sunucu tarafında erişim denetimi yok. `roman/*.html`, `js/is.js` ve `data/*` gibi dosyalar doğrudan adresle indirilebiliyor. Kilit yalnızca arayüzü gizliyor.
- **Not:** Bu ortamda canlı siteye erişilemediği için doğrudan istekle denenmedi.

### KI-05 — Yetişkin temalı oyun herkese açık katalogda
- **Kanıt:** `OWNER_GAMES = []` olduğu için `publicGameRoute('amsterdam-coffeeshop')` doğru dönüyor ve rota oturumsuz da açılıyor. Oyunun kendi `src/owner-gate.js` dosyası PIN mantığını kopyalıyor ve `baba_ok` ile `baba_pin6_hash` anahtarlarını okuyor (KI-01/KI-03 ile aşılabilir).
- **Öneri (Aşama 02):** Oyunu `OWNER_GAMES` listesine taşıyın ve tek bir merkezi yetki fonksiyonu kullanın.

### KI-06 — Supabase publishable key istemcide
- **Kanıt:** Anahtar `js/cbn/sync.js`, `js/msn.js`, `js/scores.js` ve `js/life-game.js` içinde. SQL dosyalarında 17 tablonun 17'sinde RLS açık ve politikalar `auth.uid()` ile sınırlı (statik test). Publishable key'in istemcide bulunması tasarım gereği.
- **Doğrulanamadı:** Canlı veritabanındaki politikaların SQL dosyalarıyla aynı olup olmadığı. Veritabanına erişim yoktu, erişilmeye de çalışılmadı.

### KI-07 — CDN'e bağımlı oyunlar ağsız açılmıyor
- **Kanıt:** `game-lifecycle.spec.cjs` dış ağı engelleyerek çalıştırıldı. **apex-gp, demir-cephe, kar, geko-bahcesi** her iki projede `THREE is not defined` hatası verdi. Toplam 10 oyun CDN'den betik yüklüyor (INVENTORY → `games.withCdnScripts`).
- **Etki:** SW bu oyunların HTML'ini önbelleğe alıyor ama CDN betiklerini almıyor; bu yüzden oyunlar çevrimdışıyken açılmıyor. Ayrıca üçüncü taraf erişilebilirliğine ve gizliliğine bağımlılık oluşuyor. `cdn.tailwindcss.com` çalışma zamanında CSS derliyor.
- **Doğrulanamadı:** Bu dört oyunun çevrimiçi davranışı (bu ortamda CDN'lere erişim yok).

### KI-08 — Kabuk her rotada her modülü yüklüyor
- **Kanıt:** Giriş ekranı dahil her rota **76 istek / ~621 KB** (gzip) aktarıyor; JS gövdesi 485 KB, CSS 104 KB. Lighthouse 28 render-blocking kaynak raporluyor (mobil); kullanılmayan JS ~1,2 sn kazanç fırsatı sunuyor. Mobil profilde (CPU 4x, 1,6 Mbps) giriş ekranı **LCP ~4,1 sn**, Lighthouse mobil performans **78**.

### KI-09 — Service worker ilk ziyarette 40 MB indiriyor
- **Kanıt:** `FILES` 317 dosya ve 40,3 MB (statik envanter). SW testi güncelleme sonrasında önbellekte 317 giriş saydı. İndirme `activate` sırasında arka planda yapılıyor ve `.glb` modellerle oyun HTML'lerini kapsıyor.

### KI-10 — CI kırmızıyken yayın sürüyor
- **Kanıt (`gh run list`):** "Mobile browser smoke tests" `main`'de başarısız (9 test). "Jack Boston stability tests" son `main` çalışmasında 2 testte başarısız, ama yerelde 30/30 geçti (CI'da kararsız). Aynı commit'lerde `pages-build-deployment` başarılı.
- **Çözüm önerisi:** Branch koruması ile `BABA 2.0 baseline` kontrolleri zorunlu tutulsun ve Pages yayını Actions'a taşınıp testlere bağlansın. Bu bir repo ayarı; sahibinin onayı gerekiyor.

### KI-11 — Oyunlar sayfası mobilde ağır
- **Kanıt:** Lighthouse mobilde performans **45**, LCP 6,4 sn, TBT 2,9 sn, 8 MB. Kendi ölçümümüzde (mobil profil) LCP 11,6 sn, `load` 27 sn, 3.647 DOM düğümü. Hero videosu ve 52 kapak görseli aynı anda yükleniyor.

### KI-12 — Ağır 3D oyunlar ana iş parçacığını kilitliyor
- **Kanıt:** `#koy` için iframe yüklemesi masaüstünde 34 sn, mobil profilde 51 sn. Toplam engelleme süresi (TBT) masaüstünde ~33 sn, mobilde ~47 sn. Aynı kökenli iframe kabukla aynı ana iş parçacığını paylaşıyor. Yaşam döngüsü testinde (6 paralel işçiyle) `operasyon-hatti`, `surus`, `pelagos`, `yasam`, `dune` ve `jack-boston` da 10–80 sn aralığında açıldı.
- **Uyarı:** Ölçümler GPU'suz başsız Chrome'da (SwiftShader) alındı; gerçek cihazda değerler çok daha düşük olabilir. Gerçek cihazda doğrulanmalı.

### KI-13 — Mevcut testlerin 35'i kırık
Yerelde 167 Playwright testinin 132'si geçti. Kırıkların sınıflandırması:
- **1919 (19 test) — eskimiş test:** `games/1919/age.js` artık `type="module"` olarak yükleniyor. `S`, `war`, `zoom` gibi değişkenler modül kapsamında ve testler bunları `window` üzerinde arıyor.
- **Arcade (13 test) — eskimiş test:** Flash/arcade oyunları kaldırılmış ve rotaları `#oyunlar`'a yönleniyor. Testler hâlâ bu oyunları bekliyor.
- **Oyun kütüphanesi (2 test) — eskimiş test:** Testteki sabit liste 54 kimlik içeriyor; katalogda artık 52 oyun var.
- **match2d masaüstü (1 test) — belirsiz:** Bir kez yeniden üretildi. Kararsızlık analizi tamamlanmadı (3 tekrarlı koşu zaman aşımına uğradı).
- **Öneri:** Eskimiş testler Aşama 04'te (Game Launcher) yeni katalogla güncellenmeli ya da kaldırılmalı. 1919 için modül bir test kancası sunmalı.

### KI-14 — Davetli çıkışı yerleşik `confirm()` kullanıyor
`App.lock()` davetli için tarayıcının engelleyici diyaloğunu açıyor. Tasarım sistemiyle (Aşama 05) uygulama içi modale taşınmalı.

### KI-15 — SW güncellemesinden hemen sonra gezinme iptali
SW testinde güncelleme sonrası ilk `reload` bir kez `net::ERR_ABORTED` verdi; ikinci denemede sorun çıkmadı. Muhtemel neden `clients.claim()` ile `controllerchange` arasındaki yarış. Kök neden doğrulanmadı.

### KI-16 — Depo boyutu
Depo 186 MB; hero videoları toplam ~55 MB, `roman/falezde-sabah.html` 7,8 MB. Bunlar klonlama, CI ve Pages derleme süresini artırıyor.

### KI-17 — `amsterdam-coffeeshop` CI'da zaman aşımına uğruyor
- **Kanıt:** `BABA 2.0 baseline` CI çalışmasında (masaüstü, 4 parçadan 1. parça) iki denemede de zaman aşımı oldu. İlk denemede iframe tutamacı 270 sn içinde alınamadı; tekrarda `#view` 15 sn içinde içerik üretmedi. Yerelde test geçti.
- **Muhtemel neden:** Ağır `.glb` modelleri (toplam ~10 MB) ve KI-12'deki ana iş parçacığı kilidi. Kesin neden doğrulanmadı.
- **Geçici önlem:** `known-issues.json → slowGames` listesindeki oyunlara 10 dk test süresi ve uzun bekleme verildi. Aşama 04'te launcher yükleme göstergesi ve zaman aşımıyla ele alınmalı.

---
## Aşama 02 güncellemeleri (08.12.2026)
- **KI-01:** PIN doğrulaması `js/auth.js` modülünde PBKDF2-SHA256 (600k tur, tuzlu) ile yapılıyor. 5 yanlış denemeden sonra katlanarak artan bekleme var. Eski cihaz özetleri ilk doğru girişte taşınıyor. Bir tahmin ~120 ms, 6 haneli uzayın tamamı ~35 CPU-saati sürüyor (önceden 0,5 sn). Ama eski `cyrb53` özeti git geçmişinde herkese açık, bu yüzden mevcut PIN hâlâ kurtarılabilir. Kapanması için sahibin PIN'i değiştirip doğrulayıcıyı `DEFAULT_VERIFIER`'a taşıması gerekiyor (SECURITY.md §3). GPU'lu bir saldırgana karşı 6 haneli PIN dakikalar mertebesinde dayanır; PIN başka yerde kullanılmamalı.
- **KI-02:** Sahte davetle girilen oturumun sahibin CBN verisine ve sahibe özel rotalara erişemediği, davet adındaki HTML'in çalışmadığı test edildi. Kalıcı çözüm sunucu tarafı davetler (sahip kararı).
- **KI-05:** Ek bulgu: `games/amsterdam-coffeeshop/src/owner-gate.js` hiçbir yerden yüklenmiyor (ölü kod); oyunun kendi kapısı hiç çalışmıyordu. Koruma artık `BABAAuth.OWNER_GAMES` ile sağlanıyor. Doğrudan dosya adresi (KI-04) hâlâ açık.
- **KI-13:**
  - `arcade-import` güncel kataloğa göre yeniden yazıldı (2 oyun + kaldırılan 8 rotanın kütüphaneye yönlenmesi). Kaldırılan oyunların sanat testi (`arcade-art-direction.spec.cjs`) silindi.
  - `oyunlar-library` katalogu `GAMES` dizisinden okuyor. Vitrin ve "son oynanan" kontrolleri zamanlamaya bağlı kararsızlıktan arındırıldı (3 tekrarlı koşu yeşil).
  - match2d tek işçiyle 5/5 geçti; CI zaten tek işçiyle çalıştırıyor.
  - 1919 testlerine sahibin isteğiyle dokunulmadı; o testler çalıştırılmıyor.

---
## Aşama 03 güncellemeleri (08.12.2026)
- **KI-07:** three r128 ve 0.170 (yalnız kullanılan 16 eklenti), cannon 0.6.2, simplex-noise 2.4.0, lucide 0.460.0 ve pixi.js 7.4.2, aynı sürümlerin npm paketlerinden `games/_lib/` altına kopyalandı (kaynak ve SHA-256 listesi `games/_lib/README.md`'de). apex-gp, demir-cephe, kar ve geko-bahcesi artık ağsız açılıyor; `known-issues.json` içindeki istisnaları kaldırıldı. **Kalanlar:** 4 oyunda Tailwind çalışma zamanı derleyicisi (ağsızken yalnız biçim eksik kalıyor, hata yok); demir-cephe, railway ve zen-yolculuk'ta üçüncü taraf `.glb` modelleri; demolition (Rapier), surus (Cesium), human (MediaPipe WASM) ve wild-ones-world (PeerJS) için dinamik yüklemeler.
- **KI-08 / KI-09:** `js/loader.js` ve `sw.js` (baba-v228) ile giderildi. Ölçümler PERFORMANCE-ASAMA-03.json'da.
- **Yeni gözlem:** Ağır oyunlar aynı kökenli iframe'de kabukla aynı ana iş parçacığını paylaştığı için kabuk arka planda modül yüklerken oyunun açılışı belirgin yavaşladı (koy: TBT 19 sn → 80 sn). Düzeltme: oyun rotalarında arka plan yüklemesi oyundan çıkılana kadar ertelendi. Ölçüm Aşama 02 düzeyine döndü. Kalıcı çözüm KI-12 ile birlikte Aşama 04'te.
- **KI-13 (match2d):** Ağır oyun testleriyle aynı anda çalışınca bir kez zaman aşımı oldu; tek başına 5/5 geçiyor. Kaynak çakışmasına bağlı kararsızlık.

---
## Erişim modeli değişikliği (09.12.2026, sahibin kararı)
Uygulama herkese açık; PIN yalnız gizli `#admin` girişinde, sahibe özel bölümler için kullanılıyor (SECURITY.md başı).
- **KI-02:** Davet gerekmediği için kapsam dışı kaldı.
- **KI-01 / KI-03:** Yalnız admin alanı için geçerli.
- **Performans etkisi:** Giriş ekranı kalktı; ziyaretçi doğrudan ana sayfayı görüyor ve misafir paketleri (social + cbn) ilk boyamadan önce yükleniyor. Aşama 03'teki "giriş ekranı 12 istek / 84 KB" ölçümü artık ilk ziyaret sayfasını temsil etmiyor; ilk ziyaret, oturum açık sayfalarla aynı profilde (bkz. PERFORMANCE-ERISIM.json).

---
## Aşama 05 güncellemeleri (09.12.2026)
- **KI-14:** 33 yerleşik `confirm` / `prompt` / `alert` çağrısı (games, daily, travel, is, msn, life-game, lab-runtime) `BABAUI` diyaloglarına çevrildi; `static-integrity.cjs` yenisinin eklenmesini engelliyor.
- **Yeni (KI-21, Düşük):** Kalan erişilebilirlik uyarıları:
  - Marka turuncusu (#ff4d00 / #ff5400) üzerinde küçük beyaz yazı (ana sayfa kutucukları, Bugün kısayolları) 3,2–3,3:1 kontrastta.
  - CBN'deki renkli kutucuk yazıları ve menüdeki çivit renk 2,1–4,5:1 kontrastta.
  - CBN profil düğmesinin erişilebilir adı görünen metni içermiyor.
  - Marka rengi değiştirilmedi; tasarım kararı gerekiyor.

### KI-22 — OCEAN derleme yayını SDK satırını siliyor
- **Kanıt:** `main`'e doğrudan gelen OCEAN yayını (`d89dff9`, 09.12.2026) `games/ocean/index.html`'i baştan üretti; Aşama 09'da eklenen `../_lib/baba-sdk.js` satırı kayboldu. Canlıda OCEAN ZEN'de duraklat/kaydet köprüsü olmadan açılıyordu (oyun çalışıyordu). `zen.spec.cjs` statik testi Aşama 10 CI'ında yakaladı.
- **Düzeltme:** satır Aşama 10'da geri eklendi. OCEAN'ı yayınlayan iş akışı/oturum, derlemenin `index.html` şablonuna bu satırı eklemeli; yoksa her OCEAN yayınında tekrar eder.

