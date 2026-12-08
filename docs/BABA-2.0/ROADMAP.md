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
| 01 | Analiz, yedek, test altyapısı | Ölç, belgeleyip bekçileri kur | Bu belge seti + 4 test paketi + CI iş akışı + yedek dalı | **Tamamlandı (onay bekliyor)** |
| 02 | Güvenlik ve veri izolasyonu | KI-01…KI-06, KI-10 | Sahip yetkisi sunucu doğrulamalı; davet kodları tahmin edilemez ve iptal edilebilir; yetişkin içerik `OWNER_GAMES`'te; Aşama 01 erişim testleri "sahte davet reddedilir" diye güncellendi | Bekliyor |
| 03 | Modüler yükleme + SW | KI-08, KI-09, KI-15, KI-16 | Giriş ekranı ≤ 15 istek ve ≤ 150 KB; mobil LCP (aynı profil) ≥ %40 iyileşme; SW ilk ziyarette ≤ 2 MB; CDN betikleri yerelde | Bekliyor |
| 04 | Game Launcher | Açılış güvenilirliği, KI-07, KI-12, KI-13 | Tek katalog manifesti; 52/52 oyun ağsız açılıyor; eskimiş testler güncel; açılışta yükleme göstergesi ve zaman aşımı/yeniden deneme | Bekliyor |
| 05 | BABA Design System | Ortak token ve bileşenler | 27 CSS dosyasının ortak token'lara bağlanması; erişilebilirlik ≥ 95 (LH); `confirm()` kalkıyor (KI-14) | Bekliyor |
| 06 | Bugün + navigasyon | Sadeleştirilmiş gezinme | Mobil alt menü + hızlı arama; kabuk rotalarının tamamı ≤ 3 dokunuşta | Bekliyor |
| 07 | CBN entegrasyonu | CBN modülleri Bugün'e bağlansın | IndexedDB şeması bozulmadan; eşitleme testleri | Bekliyor |
| 08 | BABA Game SDK | Oyun ↔ kabuk sözleşmesi | `postMessage` API'si (pause/resume/save/exit); en az 5 oyun SDK'ya geçmiş | Bekliyor |
| 09 | ZEN. 2.0 | Sahneler launcher/SDK üzerinden | Harici iframe sahneleri izole; ölçülmüş açılış süreleri | Bekliyor |
| 10 | Oyun kütüphanesi | KI-11 | Oyunlar sayfası mobil LH ≥ 75; kapaklar tembel yükleniyor; video yalnız Wi-Fi/izinle | Bekliyor |
| 11 | BABA. LAB | Geliştirme merkezi | Lab/Play/Akış tek merkezde | Bekliyor |
| 12 | Final | Regresyon + yayın | Tüm testler yeşil; Pages yayını testlere bağlı | Bekliyor |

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
