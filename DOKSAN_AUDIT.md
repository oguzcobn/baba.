# DOKSAN — Teknik denetim (Aşama 00)
Tarih: 2026-12-22 · Temel: `ae032f5` · Durum etiketleri: VERIFIED (test kanıtı var) · IMPLEMENTED · PARTIAL · PLANNED

## 1. Sistem haritası
| Dosya | Görev | Durum |
|---|---|---|
| js/career.js (1.673 satır, 227 KB) | Kariyer: ekranlar, hafta/sezon, transfer, taktik, metin maç motoru | Çalışıyor; tek dosyada çok iş var |
| js/career-ui.js · club-id.js · traits.js | Pencere/ikon · forma/arma · oyuncu özellikleri | Çalışıyor |
| js/career-2026-expansion.js · draft-data.js | 72 Türk + 108 Avrupa kulübü | Kimlikler benzersiz (denetlendi) |
| js/career-birthdates.js | Gerçek doğum tarihleri | `tests/career-birthdates.cjs` geçiyor |
| js/match2d.js · match3d.js | Maçın görsel oynatımı | Sonucu metin motoru belirler; görsel onu izler |
| js/draft*.js · football-hub.js | Ayrı Draft modu · giriş sayfası | Kariyerden bağımsız kayıt (`draft_state`) |
| js/loader.js · sw.js · index.html | Paket yükleme · çevrimdışı · kabuk | Statik testler 24/24 |
| games/akyazi · pitch · touchline | Bağımsız futbol oyunları | Kariyerle bağlantısı yok |

## 2. Bulunan hatalar
| # | Önem | Bulgu (eski kodda üretildi) | Sonuç |
|---|---|---|---|
| A1 | P0 | 2. Lig şampiyonu 1461 Trabzon FK 1. Lig'e çıkıyor, kariyer yeniden açılınca `migrate()` onu Süper Lig'e taşıyor | Düzeltildi, VERIFIED |
| A2 | P0 | Bozuk kayıt "kayıt yok" sayılıyor; yeni kariyer üzerine yazıyor | Düzeltildi, VERIFIED |
| A3 | P0 | Premier League 2. sezonda 18 takıma iniyor, TFF 1. Lig'den Türk kulüpleri giriyor | Düzeltildi, VERIFIED |
| A4 | P0 | Yükselen kulübün gittiği ligde bir kulüp tamamen kayboluyor (72 yerine 71) | Düzeltildi, VERIFIED |
| A5 | P1 | Play-off yok: `chance(.35)` yazı-turası | Gerçek eleme maçları, VERIFIED |
| A6 | P1 | Kulüp lig değiştirince diğer liglerde yükselme/düşme uygulanmıyor; her sezon başa dönüyorlar | Kalıcı lig dünyası, VERIFIED |
| A7 | P1 | Diğer liglerde fikstür yok; takımlar her hafta rastgele eşleşiyor | Çift devreli fikstür, VERIFIED |
| A8 | P1 | Tek takımlı (BAY) haftada kariyer kilitleniyor | Düzeltildi, VERIFIED |
| A9 | P1 | Kayıt hatası (dolu depolama) sessizce yutuluyor | İkinci kopya + uyarı, VERIFIED |
| A10 | P2 | Ödül `19 - sıra`: 20 takımlı ligde sonuncu eksi ödül alıyor | Düzeltildi, VERIFIED |
| A11 | P2 | Tabloda her ligde "ilk 2 Avrupa, son 3 düşer" yazıyor | Lige göre bölge ve açıklama, IMPLEMENTED |
| A12 | P2 | Kulüp listesi her aramada yeniden üretiliyor | Önbellek eklendi; toplam sezon süresi kısalmadı (aşağıda) |

## 2b. v0.2'de kapananlar
| # | Önem | Bulgu | Sonuç |
|---|---|---|---|
| B1 | P1 | Rakip kadrolar sabitti | Yaşayan dünya motoru, VERIFIED |
| B9 | P1 | Her açılışta önbellek siliniyor, çevrimdışı açılmıyordu | `index.html` düzeltildi, VERIFIED (Chrome) |
| A13 | P2 | Sıradaki maç kutusunda takım adları okunmuyordu; lig değişince son rakibin adı kısaltmaya düşüyordu | Düzeltildi, IMPLEMENTED |

## 3. Açık bulgular (düzeltilmedi)
| # | Önem | Bulgu |
|---|---|---|
| B2 | P1 | Ekonomi şişiyor: harcama yapılmazsa 20 sezonda bütçe 250–520 M€ (3 kariyer simülasyonu) |
| B3 | P1 | Avrupa kupaları yalnız lig aşaması; eleme turları, final ve kupa yok. Yabancı ligden Avrupa'ya katılım yok |
| B4 | P2 | Türkiye Kupası yok; yabancı liglerde küme düşme yok (alt lig verisi yok) |
| B5 | P2 | Transfer pazarı yalnız kendi ligini gösteriyor |
| B6 | P2 | Oyuncunun kulübü play-off'ta simüle ediliyor, canlı oynanamıyor |
| B7 | P2 | career.js hâlâ büyük; taktik, ekonomi, transfer ayrılmadı |
| B11 | P2 | Yabancı lig kariyerinde Türk ligleri yalnız güç sayısıyla ilerliyor (kadro ve transfer yok) |
| B12 | P2 | Hırs, sadakat ve uyum yalnız kişilikte görünüyor; transfer kararını etkilemiyor |
| B14 | P2 | 2D/3D sahadaki top hareketi pozisyonu canlandırır; sonucu motor belirler. Direnç/Magnus motorun kendisinde yok |
| B15 | P2 | Rakiplerin kendi aralarındaki maçlar hızlı güç formülüyle hesaplanıyor (maç motoru haftada ~8 maç için telefonda yavaş kalır) |
| B8 | P3 | Sezon sonu metni "altyapıdan 2 oyuncu" diyor; gerçekte 3–4 aday geliyor |

## 4. Mantık ölçümü (20 sezon × 3 kariyer)
Maç başına 2,67–2,93 gol · ev sahibi galibiyeti %43–44 · beraberlik %20–24. Sonuç dağılımı makul; maç motoruna bu aşamada dokunulmadı.

## 5. Performans (Node, aynı makine, 12 sezonun ortancası)
| | Eski | v0.1 |
|---|---|---|
| Sezon + yeni sezon | 255 ms | 317 ms |
| Kaydı açma | 1,8 ms | 2,8 ms |
| Kayıt boyutu | 35 KB | 42 KB |

Artış diğer liglerin fikstürü, play-off ve kayıt doğrulamasından gelir; hafta başına yaklaşık 2 ms.
