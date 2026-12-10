# BABA. 2.0 — Kapanış raporu (Aşama 12, 09.12.2026)

## 1. Aşamalar
| # | Aşama | Durum |
|---|---|---|
| 01 | Analiz, yedek, test altyapısı | Tamamlandı, canlıda |
| 02 | Güvenlik ve veri izolasyonu | Tamamlandı, canlıda (sonradan sahibin kararıyla uygulama herkese açık + gizli admin girişi) |
| 03 | Modüler yükleme + SW | Tamamlandı, canlıda |
| 04 | Game Launcher | **Ertelendi** (sahibin kararı). 52/52 oyun ağsız açılıyor; KI-12, KI-17, KI-19 açık |
| 05 | Design System | Tamamlandı, canlıda |
| 06 | Bugün + navigasyon | Tamamlandı, canlıda |
| 07 | CBN entegrasyonu | Tamamlandı, canlıda |
| 08 | BABA Game SDK | Tamamlandı, canlıda (5 oyun) |
| 09 | ZEN. 2.0 | Tamamlandı, canlıda (11 sahne) |
| 10 | Oyun kütüphanesi | Tamamlandı, canlıda |
| 11 | BABA. LAB | **Atlandı** (sahibin kararı) |
| 12 | Final | Tamamlandı, canlıda; testli yayın 10.12.2026'dan beri etkin |

## 2. Testli yayın (KI-10)
- `.github/workflows/pages-deploy.yml` — `main`'e her push'ta **hızlı test seti** (statik bütünlük 24 kontrol, Node testleri, kabuk rotaları + veri koruma + güvenlik masaüstü ve mobilde: yerelde 89 test / 2,9 dk, CI'da ~6 dk). Yalnız geçerse **testten geçen o sürüm** Pages'e yayınlanır; kırılırsa canlı site eski sürümde kalır ve GitHub iş akışı kırmızı görünür.
- SDK satırı kontrolü (ZEN + oyunlar) uyarı düzeyinde: eksikse yayını durdurmaz (oyun çalışır, yalnız duraklat/kaydet köprüsü olmaz; KI-22).
- Tam set (52 oyun yaşam döngüsü, ZEN, tüm kabuk paketleri; ~35 dk) dallarda ve **her gece 04:17'de** `main` üzerinde (`baba2-baseline.yml`).
- **Durum:** 10.12.2026'da etkin (Pages kaynağı GitHub Actions; ilk testli yayın 48481217133).
- **Etkinleştirme (sahip, yapıldı):** GitHub → depo → Settings → Pages → Build and deployment → Source: **GitHub Actions**. Bu ortamdan Pages ayar API'sine erişim kapalı olduğu için yapılamadı. Ayar değişmeden önce eski "pages-build-deployment" testsiz yayını sürer; yeni iş akışının yayın adımı bilgi notu bırakıp atlanır.
- Geri alma: ayarı "Deploy from a branch → main / (root)" yapmak eski düzene döndürür.

## 3. Performans: Aşama 01 → Aşama 12
Aynı betik (`tools/baba2/perf-baseline.cjs`), aynı makine, yerel sunucu, dış istekler engelli, 3 koşu medyanı. Mobil profil: Pixel 7, CPU 4x, 150 ms RTT, 1,6 Mbps. Ham veri: PERFORMANCE-BASELINE.json, PERFORMANCE-FINAL.json.

| Senaryo (mobil) | LCP önce → sonra | Aktarım | İstek |
|---|---|---|---|
| Giriş / ana sayfa | 4160 → 4312 ms | 621 → 404 KB | 76 → 55 |
| Bugün | 4308 → 4092 ms | 621 → 423 KB | 76 → 58 |
| CBN | 4708 → 4660 ms | 621 → 421 KB | 76 → 57 |
| Oyunlar | 11628 ms → hero görseli ~1,5 sn'de* | 4412 → 4043 KB** | 129 → 136 |
| 2048 | 4076 → 1644 ms | 621 → 120 KB | 76 → 18 |
| Koy (ağır 3D) | 4072 → 1656 ms | 3069 → 2570 KB | 82 → 25 |
| DSAn Shipyard | 4056 → 1632 ms | 900 → 399 KB | 87 → 29 |
| ZEN | 316 → 328 ms | 13 → 15 KB | 1 → 2 |

\* Oyunlar sayfasında betiğin LCP'si artık logo (596 ms); hero görseli açılış animasyonu sırasında boyandığı için LCP adayı sayılmıyor. Anlamlı ölçü hero görselinin iniş süresi: 7,9 sn → 1,5 sn (PERFORMANCE-ASAMA-10.json).
\** Bu betik sahip oturumunda `load`'a kadar (arka plan paket ısınması dahil) her şeyi sayar. Lighthouse ilk yükte 7,8 MB → 1,34 MB ölçüyor.

Lighthouse (performans / erişilebilirlik):
| Sayfa | Önce | Sonra |
|---|---|---|
| Ana sayfa mobil | 78 / 93 | 83 / 95 |
| Ana sayfa masaüstü | 97 / 93 | 97 / 95 |
| Oyunlar mobil | 45 / 100 | **89** / 97 |
| Oyunlar masaüstü | 69 / 100 | 83 / 100 |
| ZEN mobil / masaüstü | 100 / 88 | 100 / 100 |

Dürüst notlar:
- Ana sayfa masaüstü LCP 460 → 788 ms: Aşama 01'de ilk ekran kilit ekranıydı; uygulama herkese açıldıktan sonra ilk ekran gerçek ana sayfa (daha çok içerik). Aynı sayfanın karşılaştırması değil.
- Oyunlar masaüstü LCP 1320 → 1944 ms: video bilerek sayfa yüklendikten sonra başlıyor ve ilk LCP adayı oluyor.
- Koy oyununda TBT ~32 sn (masaüstü) / ~45 sn (mobil) değişmedi: KI-12 (aynı kökenli iframe, yazılımsal GPU). Gerçek cihazda doğrulanmadı.

## 4. Açık kalanlar
| Konu | Not |
|---|---|
| KI-22 | OCEAN derleme yayını SDK satırını silebilir; OCEAN şablonuna satır eklenmeli |
| KI-12 / KI-17 / KI-19 | Ağır 3D oyunlar, Amsterdam CI süresi, Jack Boston kararsız test (Aşama 04 ertelendi) |
| KI-02, KI-04, KI-06 | Davet kodu algoritması, statik dosyaların herkese açık olması, canlı RLS doğrulaması (statik barındırmanın sınırları; SECURITY.md) |
| KI-21 | Marka turuncusu kontrast uyarıları; ~990 benzersiz CSS rengi henüz token'a bağlı değil |
| Gerçek cihaz | Hiçbir aşamada gerçek iPhone/Android testi yapılamadı; tümü tarayıcı öykünmesi |
| 1919 | Sahibin isteğiyle hiç test edilmedi |
