# Kadim Yarık: proje durumu
Oyunun tamamı `public/kadim-yarik.html` içinde; `src/App.tsx` yalnızca onu iframe ile açar.

## Yapıldı (25.12.2026)
- Adil başlangıç: 2,5 sn dokunulmazlık; hikâyede düşmanlar oyuncu kıpırdayana dek saldırmaz (`enemiesAwake`), ilk iki düşman ileri alındı
- Uçuruma düşen düşman silinir (hasar almışsa puanı sayılır); yürüyen düşman kenarda durur
- Pencere/sekme değişince otomatik duraklatma
- Dik telefonda "yan çevir" uyarısı (oyun bekler); yatay telefon için küçük HUD ve seçim ekranı
- Seçim ekranı: "Yetenekler" ve "Kostüm, Silah ve Zırh" sekmeleri

## Sırada
1. Zehirli Orman'a özgü harita (`buildLevel`, `bType === 1`): mantar ve rüzgârla dikey tırmanış
2. Bölüme özel düşmanlar
3. Oynayarak öğretme, zorluk seçeneği, kalıcı yetenekler
4. Dosyayı parçalara bölme; kullanılmayan `src/assets/images` ve `.aistudio` temizliği

Not: Bölüm düğmeleri `.stage-tab[data-stage]` ile seçilir; başka sekmelerde `data-stage` kullanma.
