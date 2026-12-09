# BABA. 2.0 — Güvenlik ve Veri İzolasyonu (Aşama 02)

> **Güncelleme (09.12.2026, sahibin kararı): Uygulama herkese açık.** Giriş PIN'i kaldırıldı; herkes misafir düzeyinde girer.
> Yalnız sahibe özel bölümler — İş, İş merkezi, Davetler & erişim, Trabzonspor ve Amsterdam oyunu (`BABAAuth.OWNER_ROUTES` / `OWNER_GAMES`) — admin içindir.
> Admin girişi: gizli `#admin` adresi → PIN (PBKDF2 doğrulayıcı, deneme kısıtı; aşağıdaki §2). Admin çıkışı (`App.lock()`) cihazı misafire döndürür.
> Davetle girmiş eski misafirler kendi kimlikleriyle ve CBN verileriyle devam eder; yeni ziyaretçiler `cbn-misafir` adlı yerel CBN veritabanını kullanır.
> Sonuçlar: KI-02 (davet kodu tahmini) artık anlamsız; davet gerekmiyor. Admin PIN'i yine istemci tarafında; KI-01 ve KI-03 admin alanı için geçerli. Statik dosyalar zaten herkese açıktı (KI-04).


## 1. Tehdit modeli
BABA. GitHub Pages'te barındırılan **statik** bir uygulama. Sunucu tarafında kod yok, bu yüzden:

| Varlık | Nerede | Gerçek koruma |
|---|---|---|
| Sahibin CBN notları, görevleri vb. | Sahibin cihazında IndexedDB (`cbn`) + Supabase `cbn_records` | Cihazda: yalnız cihazın kendi kilidi. Bulutta: **Supabase Auth + RLS** |
| Messenger, skorlar, Hayat | Supabase | **Supabase Auth + RLS** |
| Oyun kayıtları | Cihazda localStorage / IndexedDB | Cihazın kendisi |
| Depodaki her dosya (`roman/`, `js/is.js`, `data/` …) | Herkese açık GitHub deposu | **Yok.** Kilit yalnızca arayüzü gizler. |
| Sahip PIN'i | Kodda yalnız doğrulayıcısı | Yavaş özet (PBKDF2) + cihazda deneme kısıtı |

Sonuçlar:
- Tarayıcıdaki hiçbir kilit, geliştirici araçlarını kullanan birine karşı gerçek bir güvenlik sınırı değil. `baba_ok` bayrağı bu yüzden **kabul edilmiş risk** olarak kaldı (KI-03). Onu "imzalı" bir belirteçle değiştirmek, aynı kişi cihaza kendi doğrulayıcısını yazabileceği için ek koruma sağlamıyordu.
- Gizli kalması gereken veri ya Supabase'de RLS arkasında tutulmalı ya da depoya hiç konmamalı.
- PIN'in görevi: çocukların ve misafirlerin sahip alanına yanlışlıkla girmesini önlemek, PIN'in kendisinin kaynak koddan kolayca çıkarılmasını engellemek.

## 2. Bu aşamada yapılanlar

| # | Değişiklik | Dosyalar | Doğrulama |
|---|---|---|---|
| 1 | **Merkezi yetki modülü** `BABAAuth`: PIN doğrulama, deneme kısıtı, sahip/davetli rota politikası tek yerde | `js/auth.js` (yeni), `js/games.js`, `index.html`, `sw.js` | `security.spec.cjs`, statik test |
| 2 | **PIN özeti PBKDF2-SHA256'ya taşındı** (600.000 tur, 16 bayt rastgele tuz). Kodda PIN yok, yalnızca doğrulayıcısı var. Hızlı `cyrb53` PIN özeti uygulama kabuğundan kaldırıldı. | `js/auth.js`, `js/games.js` | Bir tahmin Node'da ~114–135 ms sürüyor; 10⁶ adayın tamamı ~32–37 CPU-saati (önceden **0,5 sn**). Sahibin mevcut PIN'i gerçek PIN ekranıyla açıldı (PIN hiçbir yere yazılmadı). |
| 3 | **Deneme kısıtı:** 5 yanlış denemeden sonra 30 sn bekleme; her yeni yanlışta süre ikiye katlanıyor (en çok 15 dk). Cihaz başına tutuluyor. | `js/auth.js` | test |
| 4 | **Eski cihaz PIN'leri taşınıyor:** "Şifreyi değiştir" ile cihaza yazılmış eski `baba_pin6_hash` ilk doğru girişte PBKDF2 doğrulayıcısına (`baba_pin_v2`) çevriliyor ve eski özet siliniyor. Kullanıcı aynı PIN'le girmeye devam ediyor. | `js/auth.js` | test |
| 5 | **(09.12.2026'da geri alındı — sahibin kararıyla herkese açık)** ~~Yetişkin temalı oyun sahibe özel:~~ `amsterdam-coffeeshop`, `OWNER_GAMES` listesine alındı. Ziyaretçi ve davetli kütüphanesinde görünmüyor, doğrudan rotayla da açılamıyor. Sahip için değişiklik yok. | `js/auth.js` | test (ziyaretçi, davetli, sahip) |
| 6 | **PIN'i gerçekten yenileme aracı:** Davetler & erişim sayfasına "Şifreyi değiştir" ve "Bu cihazın doğrulayıcısını kopyala" düğmeleri eklendi. Kopyalanan doğrulayıcı PIN'i içermiyor. | `js/games.js` | test |
| 7 | **Davet bağlantısında XSS denetimi:** Kötü niyetli bir adla gelen davet bağlantısı 18 rotada ve kilit ekranında betik çalıştıramadı. | — (kod değişikliği gerekmedi) | test |
| 8 | **Davetli ↔ sahip veri izolasyonu (aynı cihaz):** Davetli ayrı CBN veritabanı kullanıyor (`cbn-g-<kod>`), sahibin notunu göremiyor, `is` / `erisim` / `ts` / `ismerkez` sayfalarına giremiyor. | — | test |

## 3. Kalan riskler ve sahibin yapması gerekenler

1. **Eski varsayılan PIN hâlâ kurtarılabilir (KI-01, Yüksek).** Eski `cyrb53` özeti git geçmişinde ve kullanılmayan `games/amsterdam-coffeeshop/src/owner-gate.js` dosyasında duruyor. PBKDF2 ancak **yeni** bir PIN için koruma sağlar. Yapılacaklar:
   1. Davetler & erişim → **Şifreyi değiştir** ile yeni bir PIN belirleyin (başka hiçbir yerde kullanmadığınız).
   2. **Bu cihazın doğrulayıcısını kopyala** düğmesine basın ve çıkan metni bana gönderin. `js/auth.js` içindeki `DEFAULT_VERIFIER` ile değiştireyim; böylece diğer cihazlarda da yeni PIN geçerli olur.
2. **Davet kodları hâlâ addan türetiliyor (KI-02, Orta).** Testler, sahte bir davetin sahibin verisine ya da sahibe özel sayfalara erişemediğini gösterdi. Ama "yalnız davetliler" kuralı zorlanamıyor. Gerçek çözüm sunucuda iptal edilebilir davetler (Supabase `invites` tablosu + RPC). Bu çözüm SQL'in sahibin Supabase panelinde çalıştırılmasını gerektiriyor ve mevcut davet bağlantılarını etkileyecek; karar sahibin.
3. **Depodaki "özel" içerik herkese açık (KI-04).** Gizli olması gereken bir şey varsa depodan çıkarılmalı. Git geçmişinden silmek ayrı ve geri alınamaz bir işlem.
4. **Pages yayını testlere bağlı değil (KI-10).** Dal koruması bir repo ayarı; sahibin onayını bekliyor.
5. **Ölü kod:** `games/amsterdam-coffeeshop/src/owner-gate.js` hiçbir yerden yüklenmiyor. Yani oyunun kendi PIN kapısı hiç çalışmıyordu. Dosyaya dokunulmadı; silinmesi önerilir.

## 4. Davranış değişiklikleri (kullanıcı açısından)
- PIN girişi ~0,2–1 sn sürüyor; bu sırada "Kontrol ediliyor…" yazıyor.
- Üst üste 5 yanlış PIN sonrasında bekleme süresi gösteriliyor.
- Ziyaretçiler ve davetliler Amsterdam oyununu artık görmüyor.
- Diğer bütün özellikler, kayıtlar ve davet bağlantıları aynı şekilde çalışıyor.

## PIN yenilendi (09.12.2026)
Sahip yeni PIN belirledi; doğrulayıcısı (`v2`, PBKDF2-SHA256, 600.000 tur, yeni tuz) `js/auth.js` → `DEFAULT_VERIFIER`'a yazıldı. PIN'in kendisi kodda, depoda ve oturum kayıtlarında yok. Eski PIN artık hiçbir cihazda kabul edilmez (cihaza özel `baba_pin_v2` doğrulayıcısı olan cihazlar hariç: o cihazda belirlenen PIN geçerli kalır). KI-01 (eski özetin git geçmişinde olması) böylece etkisizleşti.
