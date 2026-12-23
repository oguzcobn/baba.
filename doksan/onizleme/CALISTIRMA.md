# Çalıştırma

Dosyalar yerel bir web sunucusundan açılmalı (`file://` ile 3D varlıklar yüklenmez). Dış bağımlılık ve internet gerekmez.

    python3 -m http.server 8080

- Oyun: http://localhost:8080/
- Kabul testleri: http://localhost:8080/tests/ (yaklaşık 1–3 dakika sürer, tabloyu ekrana yazar)

Adres seçenekleri

- `?gozlem` duraklat, kare ilerlet, 0,25× / 1×, oyuncu takibi, temas noktaları ve top yörüngesi
- `?tohum=903` aynı maçı tekrar oynatır
- `?sure=gercek` gerçek zamanlı 2×45 dakika (ekrandaki düğmeyle de seçilir)

# Kariyere bağlama: API sözleşmesi

Bu pakette kariyer kaynağı yoktur. Kariyer `Match2D.show()` ile aynı nesneyi kullanır; eski çağrılar değişmedi.

    const m = Match2D.show({ live: true, mount, gh: 0, ga: 0, lh: 1, la: 1, ev: [], home, away });
    m.push({ side: 'h', min: 23, sc: 'Golcü', as: 'Asist', how: 'cross', out: 'goal', onShow }, bitince);
    m.setMin(45); m.halftime(); m.resume(); m.end(); m.close();

Yeni ve isteğe bağlı

- `serbest: true, freeShots: true` sonucu şut, savunma ve kaleci belirler (kariyerde kapalıdır)
- `clock: { dakika: 6 }` ya da `{ gercek: true }` saat, ilave süre, devre ve bitişi motor yönetir
- `seed`, `gozlem`, `onHalf(skor)`, `onEnd(skor)`
- `phase()`, `score()`, `stats()`, `time()`, `finish()`, `setWeather({ night, weather })`

Olay adları: eski `type` alanı (pass, shot, head, throw, gkthrow, tackle) korunur. Anlam `eylem` alanındadır; `Match2D.eylemOf(type, olay)` eski kayıtları çevirir.
