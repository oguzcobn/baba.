# PITCH. • Aşama 04

BABA. içinde Oyunlar → Futbol → PITCH. yolunu izleyin. Kırmızı oyuncu sağ kaleye hücum eder. WASD veya oklarla hareket edin. Topa yakınken Boşluk ya da X ile vurun. Şutu basılı tutabilirsiniz. İki kişilik oyunda birinci oyuncu WASD ve Boşluk, ikinci oyuncu oklar ve Enter kullanır. Esc maçı durdurur. Antrenmanda R ile topu ve oyuncuyu sıfırlayın.

## Kurulum ve dağıtım

Depoyu indirin. Node 22.12+ ile games/pitch içinde npm ci ve npm run dev çalıştırın. BABA. entegrasyonunu denemek için depo kökünden python -m http.server 8030 çalıştırıp http://localhost:8030/#oyunlar adresini açın. GitHub Pages doğrudan games/pitch/index.html ve göreli modülleri sunar. Üst dizindeki _lib/baba-sdk.js duraklatma desteğini sağlar.

Bağımsız yayın için npm run build ile dist içeriğini herhangi bir statik sunucuya kopyalayın. Bu pakete SDK dahildir. Yerel sunucu ve oyun internet bağlantısı olmadan çalışır. BABA. çevrimdışı kullanım için daha önce açılan oyun dosyalarını servis çalışanıyla saklar.

## Test

npm test ile fizik ve maç testlerini çalıştırın. Depo kökünü 8030 portunda sunarken Python Playwright ve /usr/bin/chromium ile games/pitch içinden npm run build ardından python tests/browser.py çalıştırın.

Bu sürümde çok oyunculu maç aynı klavyede oynanır. Ağ sunucusu sonraki aşamaya aittir.

## Saha ve maç kuralları

Maç ayarlarında stadyumu seçerek takım dizilişini ve ölçüleri önizleyin. JSON yükle alanı en fazla 16 KiB büyüklüğünde bir PITCH. saha dosyasını açık sekmedeki listeye ekler. Örnek dosya aşağıdadır.

```json
{
  "name": "Liman",
  "color": "#195260",
  "w": 400,
  "h": 210,
  "goal": 70,
  "radius": 55,
  "spawn": 0.33
}
```

w ve h merkezden kenarlara uzaklıkları, goal kale açıklığının yarısını belirtir. w 280–580, h 160–300, goal 48 ile h/2 arasındadır. spawn ilk oyuncunun merkezden uzaklığının w değerine oranıdır (0,27–0,40). Yuvarlak köşe için radius en az 24 olmalıdır. Açılı duvarlar için radius alanını kaldırıp cutX ve cutY değerlerini girin. Örneğin 70 ve 52. cutX en fazla w × 0,3 olabilir. radius ve cutY üst sınırı h − goal − 44 değeridir.

Santra öncesindeki iki saniye ve gol bildirimi maç süresinden düşmez. Gol için topun tamamı direklerin arasından geçmelidir. Golü yiyen taraf santraya yakın başlar. Süre eşitlikle biterse seçime göre maç berabere biter veya ilk gol kazanır. Gol sınırına ulaşmak maçı bitirir. Serbest antrenmanda süre ve gol sınırı uygulanmaz.

## 11’e 11 ve takım kontrolü

Maç ayarlarında Takımlar → 11 × 11 · 4-3-3 seçin. Bilgisayara karşı, aynı klavyede iki oyuncu veya seyirci modları kullanılabilir. Her iki takımda bir kaleci, dört savunmacı, üç orta saha ve üç hücumcu vardır. Daha küçük sahalar 22 oyuncuya yer açmak için genişler. Kalecilerin çevresi altın, kontrol ettiğiniz oyuncunun çevresi yeşildir.

Q tuşu veya mobilde Değiştir, topa en yakın diğer takım arkadaşına geçer. İkinci oyuncu Sağ Shift kullanır. Kontrol etmediğiniz oyuncular pas yolu arar, rakipleri marke eder ve şutları karşılar. Zorluk seviyesi karar sıklığını, öngörü süresini ve pas tercihlerini etkiler. Herkes aynı hareket ve şut kurallarına tabidir.

## Penaltı serisi

Maç ayarlarında Mod → Penaltı serisi seçin. Yukarı ve aşağı yönleriyle nişan alın. Altı saniye içinde Boşluk, X veya Şut ile vuruşu başlatın. Rakibin sırasında kalecinizi aynı yönlerle hareket ettirin. Mobilde joystick kullanın. Gösterge son beş vuruşu gösterir. Her takımın beş hakkı vardır. Fark kapanamayınca seri erken biter. Eşitlik durumunda her iki takım da birer vuruş yaptıktan sonra öne geçen taraf kazanır.

## Ana menü ve kişiselleştirme

Hızlı maç satırında oklarla veya A ve D tuşlarıyla takım boyutunu seçin. İlk seçenek 1’e 1, sola bir adımda 11’e 11. W ve S ile modlar arasında gezinip Enter ile başlayın. Menü sesini alt çubuktan açıp kapatabilirsiniz. Bilgisayara karşı, İki oyuncu ve Maçı izle seçenekleri takım ve saha ayarlarını açar. Antrenman ve Penaltı serisi doğrudan başlar. Maç sırasında sol üstteki PITCH. logosu ana menüyü açar. Maça dön ile aynı oturumdaki oyuna devam edebilirsiniz.

Skora dokunarak veya oyun sırasında Tab ile maç özetini açın. Özet açıkken oyun durur. Skor, gol zamanları, atan oyuncular, asistler, kendi kalesine goller ve penaltı sonuçları maç olaylarından gelir.

Ayarlar menüsünde görünen adınızı, grafik stilini, çözünürlüğü ve kamerayı seçin. Yakın kamera topu ve kontrol edilen oyuncuları kadrajda tutar. Klasik görünüm saha şeritlerini ve gölgeleri kaldırır. Ayarlar tarayıcıda yerel olarak saklanır.

Klavye tuşları bölümünde bir eyleme tıklayıp istediğiniz tuşa basın. Zaten kullanılan bir tuşu seçerseniz iki eylemin tuşları yer değiştirir. Esc atamayı iptal eder. Mobil kontroller bölümünde joystick tarafı, boyut, kenar boşluğu, joystick ve şut yüksekliği, oyuncu değiştirme düğmesinin yatay konumu ayarlanabilir. Sıfırla, tüm kişisel ayarları varsayılana döndürür.

Tarayıcı testlerine ek olarak aynı sunucuda python tests/interface.py çalıştırın.
