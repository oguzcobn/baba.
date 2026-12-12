# PITCH. • Aşama 01

BABA. içinde Oyunlar → Futbol → PITCH. yolunu izleyin. Kırmızı oyuncu sağ kaleye hücum eder. WASD veya oklarla hareket edin. Topa yakınken Boşluk ya da X ile vurun. Şutu basılı tutabilirsiniz. İki kişilik oyunda birinci oyuncu WASD ve Boşluk, ikinci oyuncu oklar ve Enter kullanır. Esc maçı durdurur. Antrenmanda R ile topu ve oyuncuyu sıfırlayın.

## Kurulum ve dağıtım

Depoyu indirin. Node 22.12+ ile games/pitch içinde npm ci ve npm run dev çalıştırın. BABA. entegrasyonunu denemek için depo kökünden python -m http.server 8030 çalıştırıp http://localhost:8030/#oyunlar adresini açın. GitHub Pages doğrudan games/pitch/index.html ve göreli modülleri sunar. Üst dizindeki _lib/baba-sdk.js duraklatma desteğini sağlar.

Bağımsız yayın için npm run build ile dist içeriğini herhangi bir statik sunucuya kopyalayın. Bu pakete SDK dahildir. Yerel sunucu ve oyun internet bağlantısı olmadan çalışır. BABA. çevrimdışı kullanım için daha önce açılan oyun dosyalarını servis çalışanıyla saklar.

## Test

npm test ile fizik ve maç testlerini çalıştırın. Depo kökünü 8030 portunda sunarken Python Playwright ve /usr/bin/chromium ile games/pitch içinden npm run build ardından python tests/browser.py çalıştırın.

Bu sürümde çok oyunculu maç aynı klavyede oynanır. Ağ sunucusu sonraki aşamaya aittir.
