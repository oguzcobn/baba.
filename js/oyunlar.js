"use strict";
/* =====================================================================
   BABA. — OYUN KÜTÜPHANESİ (#oyunlar)
   Disney+ tarzı: en çok oynanan/seçkin oyunların vitrini · kategori karoları ·
   içeriğe göre yatay şeritler · filtrelenebilir tüm oyunlar · skor çağrısı. Tüm hareketler prefers-reduced-motion'a uyar.
   ===================================================================== */
const BABALibrary = (() => {
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const IMPORTED_ARCADE = new Set(["demir-cephe","apex-gp","yorunge","solstice-swell","kar","ambermere","element","surus","living-island","gunblood","wild-ones-world","rota-conference","runaway-cheese","sis-hatti","kafa-travma"]);
  const SHOT = new Set(['colde-yolcu','runa','trabzon-bisiklet','solaris','piksel-kupa-27','gokyuzunun-son-carklari','frontline','ay1','kokturk','touchline','falcon','gezi','mahalle','akyazi','ninja-rift','pitch','trabzon-drive-3d','geko-bahcesi','lanternlight','human','demir-cephe','apex-gp','yorunge','solstice-swell','kar','ambermere','surus','living-island','runaway-cheese','sis-hatti','subterra']);
  const NO1920 = new Set(['pelagos','serpentia','yasam','dune','mudafi','mete-cubugu','kartal','astra-orbit','operasyon-hatti','simitci','yelken','subterra','impact']);
  // Yüksek çözünürlüklü kapaklar: img/library/<id>-hd-800|1600|2560.webp (16:9)
  const HD = new Set(['uc-diyar','kadim-yarik','koz-ile-ayaz','colde-yolcu','akyazi','ambermere','apex-gp','astra-orbit','ay1','career','demir-cephe','dune','falcon','frontline','geko-bahcesi','gezi','gokyuzunun-son-carklari','gunblood','human','iki-milyarin-golgesi','impact','kar','kartal','kokturk','lanternlight','living-island','mahalle','mete-cubugu','modern-age-2026','mudafi','ninja-rift','operasyon-hatti','pelagos','piksel-kupa-27','pitch','runa','runaway-cheese','serpentia','simitci','sis-hatti','sisli-yokus','solaris','solstice-swell','subterra','surus','touchline','trabzon-bisiklet','trabzon-drive-3d','wild-ones-world','yasam','yelken','yorunge']);
  const COVER = (id, w) => HD.has(id) ? `img/library/${id}-hd-${w <= 640 ? 800 : w <= 1280 ? 1600 : 2560}.webp` : SHOT.has(id) ? `img/library/${id}-shot.jpg` : id === 'modern-age-2026' ? `img/library/modern-age-2026-${w <= 640 ? 640 : 1280}.webp` : IMPORTED_ARCADE.has(id) ? `img/library/${id}-1280.svg` : `img/library/${id}-${w}.webp`;
  const SRCSET = id => HD.has(id) ? [800, 1600, 2560].map(w => `img/library/${id}-hd-${w}.webp ${w}w`).join(', ') : SHOT.has(id) ? `img/library/${id}-shot.jpg 960w` : NO1920.has(id) ? `img/library/${id}-640.webp 640w, img/library/${id}-1280.webp 1280w` : id === 'modern-age-2026' ? `${COVER(id, 640)} 640w, ${COVER(id, 1280)} 1280w` : IMPORTED_ARCADE.has(id) ? `${COVER(id, 1280)} 1280w` : `${COVER(id, 640)} 640w, ${COVER(id, 1280)} 1280w, ${COVER(id, 1920)} 1920w`;

  // Kategori ve kısa tanıtım metinleri (kart, vitrin ve şeritler)
  const META = {
    'runa': { cat: 'act', accent: '#b8452c', time: ['9 bölüm · Hikâye', '9 chapters · Story'], isNew: true, blurb: ['Kızı kaçırılan bir Viking babanın yolculuğu: karlı ladin ormanı, donmuş göl, fırtına ve fiyort; balta dövüşü ve yoldaş kurdun Boz.', 'A Viking father’s journey to his kidnapped daughter: snowy spruce forest, frozen lake, storm and fjord; axe combat and your wolf Boz.'] },
    'trabzon-bisiklet': {cat:'sim',accent:'#7a1632',time:['3D bisiklet · Gezi','3D cycling · Tour'],isNew:true,blurb:['Gerçek harita verisiyle kurulmuş Trabzon’u bisikletle gez: Meydan, Moloz, Boztepe, Yıldızlı, KTÜ ve Sümela dahil 50 durak.','Cycle through a Trabzon built from real map data, with 50 stops from Meydan, Moloz and Boztepe to Sera Lake.']},
    'solaris': {cat:'sim',accent:'#38bdf8',time:['3D uzay · Keşif','3D space · Exploration'],isNew:true,blurb:['Güneş sistemi, gezegenler, uydular, uzay araçları ve yüzey keşifleriyle 3D uzay simülasyonu.','A 3D space simulation with the solar system, planets, moons, spacecraft and surface exploration.']},
    'piksel-kupa-27': {cat:'foot', accent:'#34d399', time:['Tek maç · Turnuva','Single match · Cup'], isNew:true, blurb:['Yıldızını seç, özel güçlerle gol at; yapay zekâya veya arkadaşına karşı mücadele et.','Choose your star, score with special abilities and challenge the AI or a friend.']},
    'gokyuzunun-son-carklari': {cat:'act', accent:'#e7b863', time:['3D · Makine inşası','3D · Machine building'], isNew:true, blurb:['Kendi savaş makineni parçalardan inşa et, atölyeni kullan ve gökyüzünü savun.','Build your own war machine from parts, use your workshop and defend the skies.']},
    'ninja-rift': {cat:'arc', accent:'#26bbad', time:['7 karakter · 10 bölüm','7 heroes · 10 stages'], isNew:true, blurb:['Yedi kahramandan birini seç, on boyutu keşfet ve 500 puanda özel gücünü aç.','Choose one of seven heroes, explore ten dimensions and unlock your power at 500 points.']},
    'frontline': {cat:'act', accent:'#f5b324', time:['4 harita · 4 mod','4 maps · 4 modes'], isNew:true, blurb:['Taktik 3D savaş: Sahara Storm, Metropol ve Iron Valley’de fetih, hücum, ölüm maçı ve zırhlı muharebe; araçlar, yıkım ve manga emirleri.','Tactical 3D warfare: conquest, assault, deathmatch and armored battles across Sahara Storm, Metropol and Iron Valley; vehicles, destruction and squad orders.']},
    'ay1': {cat:'sim', accent:'#5ec8f5', time:['25 bölüm · 3D','25 chapters · 3D'], isNew:true, blurb:['Apollo 11’i yeniden yaşa: roketini tasarla, yörüngeye çık, Ay’a in ve Mars’a uzan; NASA modelleri ve görev kontrol ekranı.','Relive Apollo 11: design your rocket, reach orbit, land on the Moon and reach for Mars; NASA models and a mission control console.']},
    'kadim-yarik': {cat:'act', accent:'#facc15', time:['49 kahraman · 8 evren','49 heroes · 8 realms'], isNew:true, blurb:['Yarıklar Tapınağı’ndan sekiz evrene geç, görevleri tamamla ve kahramanını geliştir. On dört bölümlük hikâye ve arena modları da seni bekliyor.','Explore eight realms from the Rift Sanctuary, complete quests and upgrade your hero. Discover a fourteen-chapter story and arena modes.']},
    'uc-diyar': {cat:'str', accent:'#dcae5e', time:['Maç 5 dk','5 min a match'], isNew:true, blurb:['72 çizimli kart, 12 element ve üç diyar: desteni kur, kartlarını sürükle, altı turda iki diyarı al. Yıldız kazan, paket aç, zor rakibe meydan oku.','72 cards, 12 elements and three realms: build a deck, drag your cards and hold two realms after six turns. Earn stars, open packs and raise the stakes.']},
    'koz-ile-ayaz': {cat:'act', accent:'#ff7a24', time:['6 kapı · 20 dk','6 gates · 20 min'], isNew:true, blurb:['Sekiz dövüşçü: Köz, Ayaz, Şimşek, Nova, Firavun, Yeniçeri, Viking, Kızılderili. Savuştur, karşı vur, altı kapıyı geç ve ocağın neden söndüğünü öğren.','Eight fighters, from Ember and Frost to a Pharaoh, a Janissary, a Viking and a Plains warrior. Parry, counter, pass six gates and learn why the hearth went out.']},
    'colde-yolcu': {cat:'act', accent:'#e0a860', time:['7 bölüm · 15 dk','7 chapters · 15 min'], isNew:true, blurb:['Mühürlü bir emaneti kara çadırlara ulaştır: deve sırtında yolculuk, asa dövüşü, kervan ve gece kampı; yedi bölümlük hikâye.','Deliver a sealed trust to the black tents: camel riding, staff combat, a caravan and a night camp in a seven-chapter story.']},
    'kokturk': {cat:'act', accent:'#d4a843', time:['MS 545–630','AD 545–630'], isNew:true, blurb:['Birinci Göktürk Kağanlığı’nda tarihî aksiyon RPG: atlı okçuluk, İpek Yolu ticareti, Sasani ve Bizans diplomasisi, kuşatmalar ve ana hikâye.','Historical action RPG in the First Göktürk Khaganate: mounted archery, Silk Road trade, Sasanian and Byzantine diplomacy, sieges and a main story.']},
    'touchline': {cat:'foot', accent:'#22c55e', time:['10 mod · 6 stadyum','10 modes · 6 stadiums'], isNew:true, blurb:['İzometrik 3D futbol: gerçekçi top fiziği, taktik yapay zekâ, 16 kulüp; turnuva, lig ve kariyer modu.','Isometric 3D football: realistic ball physics, tactical AI, 16 clubs; cup, league and career modes.']},
    'falcon': {cat:'sim', accent:'#7fd1ff', time:['13 görev · uçuş okulu','13 missions · flight school'], isNew:true, blurb:['Gerçekçi fizik, kokpit, HUD, hava durumu, gece-gündüz ve tekrar izleme ile F-16’dan esinlenen 3D jet simülatörü.','F-16-inspired 3D jet simulator with realistic physics, cockpit, HUD, weather, day/night and replays.']},
    'gezi': {cat:'sim', accent:'#e6b87a', time:['13 şehir · 73 sahne','13 cities · 73 scenes'], isNew:true, blurb:['Trabzon, Antalya, İstanbul, Rize, Ankara ve gezdiğin Avrupa şehirleriyle New York’ta el çizimi sokaklarda zen yürüyüşü.','Zen walks through hand-drawn streets of Turkish cities, European cities and New York.']},
    'mahalle': {cat:'sim', accent:'#438d68', time:['Sosyal simülasyon','Social simulation'], isNew:true, blurb:['Trabzon Sokağı’nda dolaş, komşularla tanış ve klasik sanal mahalleyi keşfet.','Explore a classic virtual neighborhood, meet residents and discover Trabzon Street.']},
    'trabzon-drive-3d': {cat:'sim', accent:'#c81e45', time:['3D sürüş · drift','3D driving · drift'], isNew:true, blurb:['Trabzon sahil yolu, Boztepe, Papara Park ve Ganita drift arenasında 10 araç, dolmuş modu, polis takibi ve Karadeniz hava koşullarıyla 3D sürüş simülasyonu.','3D driving and drift simulation across Trabzon’s coastal highway, Boztepe, Papara Park and Ganita with 10 cars, dolmuş mode, police chases and Black Sea weather.']},
    'demir-cephe': {cat:'str', accent:'#a3b18a', time:['3D taktik','3D tactics'], isNew:true, blurb:['Birliklerini yönet, kaynaklarını kullan ve stratejik noktaları kontrol et.','Command your units, manage resources and control strategic objectives.']},
    'akyazi': {cat:'sim', accent:'#80d6ff', time:['34 hafta','34 weeks'], isNew:true, blurb:['Trabzonspor başkanı ol, transferleri yönet ve maçları locadan izle.','Lead Trabzonspor and watch matches in 3D.']},
    'apex-gp': {cat:'sim', accent:'#ef4444', time:['3D yarış','3D racing'], isNew:true, blurb:['Beş pistte Grand Prix, zamana karşı, eleme ve şampiyona yarışlarına katıl; garajda aracını özelleştir.','Race on five tracks in Grand Prix, time attack, elimination and championship modes; customize your car in the garage.']},
    'impact': {cat:'sim', accent:'#ff6b35', time:['Araç fiziği · 3D','Vehicle physics · 3D'], isNew:true, blurb:['Çarpışma senaryolarını kur; araç deformasyonunu, fizik verilerini ve hasar analizini gerçek zamanlı incele.','Set up crash scenarios and inspect vehicle deformation, physics telemetry and damage analysis in real time.']},
    yorunge: {cat:'sim', accent:'#38bdf8', time:['2.5D uzay','2.5D space'], isNew:true, blurb:["Roketini tasarla, Dünya yörüngesine çık, Ay'a ve Mars'a iniş yap.","Design your rocket, reach Earth orbit and land on the Moon and Mars."]},
    pirate: {cat:'arc', accent:'#d4a847', time:['3D deniz savaşı','3D naval combat'], isNew:true, blurb:['Karayip takımadalarında kaleleri fethet, geminin zırhını ve toplarını geliştir.','Capture Caribbean forts and upgrade your ship’s armor and cannons.']},
    'iki-milyarin-golgesi':{cat:'sim',accent:'#e0a96d',time:['24 bölüm','24 chapters'],isNew:true,blurb:['Doğum ve ölüm sayıları neden birbirini tutuyor? Gerçeği ararken kime güveneceğine karar ver.','Why do births and deaths match? Decide whom to trust as you search for the truth.']},
    'sisli-yokus':{cat:'sim',accent:'#e8b365',time:['35 bölüm','35 chapters'],isNew:true,blurb:['Erdoğdu’dan Maçka’ya, Kerem’in 60 yıllık hayatına seçimlerinle yön ver.','Shape sixty years of Kerem’s life, from Erdoğdu to Maçka.']},
    'solstice-swell':{cat:'sim',accent:'#55c8cc',time:['4 kıyı · 3D','4 coasts · 3D'],isNew:true,blurb:['Gün batımında dalgalarla dans et, dört kıyıyı keşfet ve okyanusun ritmini hisset.','Ride sunset waves, explore four coastlines and find the rhythm of the ocean.']},
    kar:{cat:'sim',accent:'#9acde9',time:['3D kayak','3D skiing'],isNew:true,blurb:['Alp dağlarında fizik tabanlı dönüşler, gerçekçi kar izleri, rampa ve Zen inişi.','Physics-based turns, snow tracks, jumps and Zen runs in the Alps.']},
    'modern-age-2026': {cat:'str',accent:'#d7b579',time:['6 ülke','6 nations'],isNew:true,blurb:['İşçilerini yönet, üs kur ve 2026 dünyasında ekonomik, diplomatik ya da askerî zafer kazan.','Manage workers, build a base and pursue economic, diplomatic or military victory in 2026.']},
    ambermere: {cat:'sim',accent:'#e5a477',time:['30 tür','30 species'],isNew:true,blurb:['Gün batımında oltanı at, yakaladığın balığı üç boyutlu incele ve göle bırak.','Cast at sunset, inspect your catch in 3D and release it into the lake.']},
    element: {cat:'sim',accent:'#5eead4',time:['37 madde','37 materials'],isNew:true,blurb:['Kum, su, lav, elektrik ve rüzgârla kendi fizik dünyanı kur.','Build your own physics world with sand, water, lava, electricity and wind.']},
    subterra: {cat:'arc',accent:'#e8b476',time:['2.5D aksiyon','2.5D action'],isNew:true,blurb:['Dev kum solucanı ol: yerin altından fırla, insanları, arabaları ve helikopterleri kap, binaları alttan yık; polis ve ordu sana ateş ediyor.','Be a giant sandworm: burst from underground, grab people, cars and helicopters, topple buildings from below while police and army shoot back.']},
    surus: {cat:'sim',accent:'#60dce8',time:['6 bölüm','6 levels'],isNew:true,blurb:['Konyaaltı sahil otoparkında sakin park simülatörü.','A calm parking simulator by the Konyaaltı seaside.']},
    'kafa-travma': {cat:'sim',accent:'#3fc1c9',time:['Bilim aracı','Science tool'],isNew:true,blurb:['Darbelerin kafatası ve beyindeki etkisini ağır çekim kesitte gösteren biyomekanik eğitim modeli; baret/kask karşılaştırması.','Biomechanics teaching model of head impacts with helmet comparison.']},
    'human': {cat:'sim',accent:'#e9c2a6',time:['3D stüdyo','3D studio'],isNew:true,blurb:['Gerçek zamanlı fotogerçekçi dijital insan: cilt, ışık, DSLR kamera ve yüz ifadeleri.','Real-time photoreal digital human: skin, light, DSLR camera and expressions.']},
    'living-island': {cat:'sim',accent:'#86c77a',time:['2.5D yaşam','2.5D life'],isNew:true,blurb:['Ergün ile adada tarım yap, köyü izle, üretim ve ticaretle çiftliğini büyüt.','Farm with Ergün, watch village life, and grow through production and trade.']},
    'hayat-oyunu': { cat: 'sim', accent: '#ff8a5c', time: ['Uzun soluklu', 'Long-form'], blurb: ['Doğumdan emekliliğe kendi hayatını kur: kariyer, ilişkiler, sağlık ve seçimler.', 'Build a life from birth to retirement: career, relationships, health and choices.'] },
    futbol: { cat: 'foot', accent: '#c8ff3a', time: ['2 mod', '2 modes'], blurb: ['Draft mı kariyer mi? Tarafını seç, kadronu kur, sahaya çık.', 'Draft or career? Pick your side, build a squad, take the pitch.'] },
    career: { cat: 'foot', accent: '#3de0c8', time: ['Sezonluk', 'Season-long'], blurb: ['Kulübü devral: transfer pazarlığı, antrenman, devre arası konuşması ve canlı 2D maç.', 'Take over a club: transfer talks, training, half-time talks and live 2D matches.'] },
    draft: { cat: 'foot', accent: '#c8ff3a', time: ['10 dk', '10 min'], blurb: ['Çark döner, 18 Süper Lig kulübünün son 10 yılından 11+2 kur ve 34 maçlık sezonu izle.', 'Spin the wheel, build an 11+2 from 18 Süper Lig clubs’ last decade and watch a 34-game season.'] },
    vadi: { cat: 'str', accent: '#7fd36b', time: ['3 bölüm', '3 chapters'], blurb: ['Vadide şehrini kur, kaynakları yönet ve üç bölümlük seferi tamamla.', 'Build your city in the valley, manage resources and finish a three-chapter campaign.'] },
    'rota-conference': { cat: 'sim', accent: '#0aa99f', time: ['15–20 dk', '15–20 min'], isNew: true, blurb: ['45 kişilik uluslararası konferansı yönet: teklif, otel, ekip, dört kriz ve gerçek kâr hesabı.', 'Run a conference for 45 guests: bidding, hotels, staff, four crises and a real profit breakdown.'] },
    'dsan-shipyard': { cat: 'sim', accent: '#3db7ff', time: ['3D yönetim', '3D management'], isNew: true, blurb: ['Antalya’da 3D tersane: sekiz tekne, deniz denemesi, İK görüşmeleri ve müşteri ziyaretleri.', 'A 3D shipyard in Antalya: eight vessels, sea trials, HR interviews and client visits.'] },
    'runaway-cheese': { cat: 'arc', accent: '#ffdb4d', time: ['3D kovalamaca', '3D chase'], isNew: true, blurb: ['Peynir tekerleği ol, yokuştan yuvarlan; çitlerden, kütüklerden ve peşindeki koşuculardan kaç.', 'Roll a cheese wheel downhill and dodge logs, rocks and the hilarious crowd chasing behind.'] },
    'jack-boston': { cat: 'act', accent: '#e7c77a', time: ['Hikâye · 5 bölüm', 'Story · 5 chapters'], isNew: true, blurb: ['Chinatown Wars tarzı 2.5D açık dünya: Oakridge\'de ilk aşk, ihanet ve Simena. Araç fiziği, hasar, polis ve sinematik sahneler.', 'Chinatown Wars–style 2.5D open world: first love, betrayal and Simena in Oakridge. Car physics, damage, police and cinematic scenes.'] },
    'sis-hatti': { cat: 'arc', accent: '#d3ab79', time: ['Hikâye RPG', 'Story RPG'], isNew: true, blurb: ['02:17’de kaybolan bir yolcu, sisli liman, gizemli telsiz: keşfet, ipuçlarını birleştir ve farklı sonlara ulaş.', 'A missing passenger, foggy harbor and midnight radio. Investigate, solve clues and discover multiple endings.'] },
    koy: { cat: 'sim', accent: '#c9a96e', time: ['3D yaşam', '3D life'], isNew: true, blurb: ['Glencoe eteklerinde İskoç dağ evi ve bahçesi: aile, hayvanlar, gölet, şömine ve rüzgârda dalgalanan çayır.', 'A Scottish cottage and garden below Glencoe: family, animals, pond, fireplace and a meadow waving in the wind.'] },
    'pelagos': { cat: 'sim', accent: '#0ea5e9', time: ['Fizik lab', 'Physics lab'], isNew: true, blurb: ['Kano, tekne, yat ve yelkenliyle dalgalarda sür; balina atlayışı, yunus sürüsü, köpekbalığı avı ve cisimlerin suya girişini izle.', 'Drop bodies into the sea: crown splash, cavity, Worthington jet and waves from real fluid equations.'] },
    'yasam': { cat: 'sim', accent: '#9fe0a8', time: ['Yaşam sim', 'Life sim'], isNew: true, blurb: ['UniRig ile otomatik iskeletlenen zürafa, kuş ve diğer canlılar bir vadide yaşıyor; kendi GLB modelini de ekleyebilirsin.', 'Giraffes, birds and more, auto-rigged with UniRig, live in a valley; you can add your own GLB model too.'] },
    'akvaryum': { cat: 'sim', accent: '#5fb3a6', time: ['Huzur sim', 'Cozy sim'], isNew: true, blurb: ['14 gerçek balık, gerçek yüzme fiziği: besle, büyüt, kur gösterilerini ve yumurtlamayı izle; suluboya bir 3D tankta.', '14 real fish with real swimming physics: feed, raise and watch courtship and spawning in a watercolour 3D tank.'] },
    'serpentia': { cat: 'sim', accent: '#16a34a', time: ['Doğa sim', 'Nature sim'], isNew: true, blurb: ['10 yılan türü, gerçek sürünme biçimleri, av ve savunma davranışları; dört farklı doğada.', '10 snake species with real locomotion, hunting and defence across four habitats.'] },
    'dune': { cat: 'sim', accent: '#d97706', time: ['Off-road', 'Off-road'], isNew: true, blurb: ['Çöl kum tepelerinde 4×4 sürüş: lastik basıncı, diferansiyel kilidi, vinç ve garaj.', '4×4 driving over desert dunes: tyre pressure, diff lock, winch and garage.'] },
    'mudafi': { cat: 'sim', accent: '#b91c1c', time: ['Hukuk dramı', 'Legal drama'], isNew: true, blurb: ['Ağır ceza avukatı ol: müvekkilinle görüş, delil topla, bilirkişi raporlarını incele ve duruşmada çapraz sorguyla davayı çöz. 5 farklı son.', 'Be a criminal defense lawyer: meet your client, gather evidence, review expert reports and crack the case through cross-examination. 5 endings.'] },
    'mete-cubugu': { cat: 'sim', accent: '#b8860b', time: ['Zanaat sim', 'Craft sim'], isNew: true, blurb: ['Osmanlı ocağında Şam çeliğinden kılıç döv, su ver, bile ve Bedesten mezadında en yüksek akçeye sat.', 'Forge Damascus-steel swords in an Ottoman smithy, quench and grind them, and sell at the Bedesten auction.'] },
    'kartal': { cat: 'sim', accent: '#b45309', time: ['Doğa sim', 'Nature sim'], isNew: true, blurb: ['Altın kartalla gerçekçi uçuş: termaller, yamaç rüzgârı, dalış avı, yuva ve nesiller boyu yaşam döngüsü.', 'Realistic golden eagle flight: thermals, ridge lift, diving hunts, a nest and a generational life cycle.'] },
    'astra-orbit': { cat: 'arc', accent: '#38bdf8', time: ['Uzay savaşı', 'Space combat'], isNew: true, blurb: ['DarkOrbit tarzı 2.5D uzay savaşı: 4 sektör, 8 düşman gemisi, diroitler, P.E.T., görevler ve hangar.', 'DarkOrbit-style 2.5D space combat: 4 sectors, 8 enemy ships, drones, a P.E.T., quests and a hangar.'] },
    'operasyon-hatti': { cat: 'act', accent: '#4d7c0f', time: ['Taktik FPS', 'Tactical FPS'], isNew: true, blurb: ['Timinle dört farklı bölgede operasyon: gerçekçi balistik, rüzgâr, geri tepme, el bombası ve tim emirleri.', 'Operations across four zones with your squad: realistic ballistics, wind, recoil, grenades and squad orders.'] },
    simitci: { cat: 'sim', accent: '#a31e3a', time: ['Tycoon', 'Tycoon'], isNew: true, blurb: ['Trabzon Uzun Sokak’ta simitçi dükkânı: kel simit, demli çay, kaşarlı; masa aç, ekip kur, maç günü kortejiyle kazancı katla.', 'A simit shop on Trabzon’s Uzun Sokak: simit, tea and kaşarlı; open tables, hire staff and cash in on matchday.'] },
    yelken: { cat: 'sim', accent: '#38bdf8', time: ['3D yelken', '3D sailing'], isNew: true, blurb: ['Trabzon Körfezi’nde Optimist’ten maxi yata beş yelkenli: rüzgârı oku, yelkeni ayarla, dalgaların üstünde kay.', 'Five sailboats from an Optimist to a maxi in Trabzon Bay: read the wind, trim the sail and plane over the waves.'] },
    'geko-bahcesi': { cat: 'sim', accent: '#7c9c6b', time: ['Huzur sim', 'Cozy sim'], isNew: true, blurb: ['15 gerçek geko türü dört biyomda yaşıyor: kütüklerde yürür, avlanır, büyür, yumurtlar; yağmur, sis ve gün döngüsü.', '15 real gecko species across four biomes: they walk logs, hunt, grow and lay eggs, with rain, mist and a day cycle.'] },
    'lanternlight': { cat: 'act', accent: '#ffcf8a', time: ['Kariyer', 'Career'], isNew: true, blurb: ['Ay ışığında 3D hayatta kalma: gerçek gölgeli el feneri, 4 silah, şarjör değiştirme, geliştirilebilir üs ve gece gece ilerleyen kariyer.', 'Moonlit 3D survival: a torch with real shadows, 4 weapons, reloading, an upgradable base and a night-by-night career.'] },
    'yayla-savunmasi': { cat: 'str', accent: '#9fc36a', time: ['10 dalga', '10 waves'], isNew: true, blurb: ['Zigana dağları, Uzungöl ve ladin ormanları arasında 3D kule savunma; ışığı gerçek yayla fotoğraflarına göre ölçülüp ayarlanmış.', '3D tower defense among the Zigana peaks, a highland lake and spruce forests, lit to match real Black Sea highland photos.'] },
    'amsterdam-coffeeshop': { cat: 'sim', accent: '#10b981', time: ['3D işletme', '3D business'], isNew: true, blurb: ['Market simülasyonu: sipariş ver, rafları doldur, kasada okut, kimlik kontrol et, para üstü ver. 16 modelli müşteri; masalarda garson servisi, joint ve bong; yan binada VIP salon.', 'Store simulator: order, shelve, scan at the till, check IDs, give change. 16 model customers; table service with joints and bongs; a VIP lounge next door.'] },
    '2048': { cat: 'puz', accent: '#ffb547', time: ['5 dk', '5 min'], blurb: ['Kaydır, birleştir, 2048’e ulaş. Kısa molaların klasiği.', 'Swipe, merge, reach 2048. The short-break classic.'] },
    sudoku: { cat: 'puz', accent: '#8b9bff', time: ['3 seviye', '3 levels'], blurb: ['Kolaydan zora üç seviye; temiz bir kafa ve bir fincan kahve.', 'Three levels from easy to hard; a clear head and a cup of coffee.'] },
    mines: { cat: 'puz', accent: '#ff5c7a', time: ['Klasik', 'Classic'], blurb: ['Sayıları oku, bayrakları dik, mayına basmadan alanı temizle.', 'Read the numbers, plant the flags, clear the field without a blast.'] },
    'pitch': { cat: 'foot', accent: '#c1fc63', time: ['2 dk', '2 min'], isNew: true, blurb: ['Sekiz sahada bire bir düello, 11’e 11 takım maçı veya penaltı serisi oyna.', 'Play duels, eleven-a-side matches or penalty shootouts on eight pitches.'] },
    'kafa-topu': { cat: 'foot', accent: '#c8ff3a', time: ['Süper Lig', 'Süper Lig'], isNew: true, blurb: ['Sports Heads mekaniğiyle Süper Lig kafa futbolu: 8 takım, güçlendirmeler, kupa ve 2 kişilik mod.', 'Sports Heads style Süper Lig football: 8 teams, power-ups, championship cup and 2-player mode.'] },
    'gunblood': { cat: 'arc', accent: '#e9954f', time: ["Düello","Duel"], isNew: true, blurb: ["Reflekslerini test et: hızlı silah çekme ve fizik tabanlı western düelloları.","Test your reflexes in physics-based quick-draw western duels."] },
    'wild-ones-world': { cat: 'arc', accent: '#b9f57a', time: ["Dünya","World"], isNew: true, blurb: ["Wild Ones'un genişletilmiş dünya haritalı, çok karakterli sürümü.","A larger Wild Ones edition with world maps and more characters."] },
    'yilan-arenasi': { cat: 'arc', accent: '#3de0ff', time: ['Arena', 'Arena'], isNew: true, blurb: ['Slither.io tarzı neon yılan arenası: enerji küreleriyle büyü, hızlanıp rakiplerini kes ve zirveye çık.', 'Slither.io style neon snake arena: grow with glowing orbs, boost to cut off rivals and top the board.'] },
    'hungry-shark': { cat: 'arc', accent: '#3de0ff', time: ['Arcade', 'Arcade'], isNew: true, blurb: ['Okyanusu avla, yedikçe büyü, Altın Hücumu’nu tetikle ve derinliklerin zirve yırtıcısı ol.', 'Hunt the ocean, grow as you eat, trigger Gold Rush and become the apex predator of the deep.'] },
    blocks: { cat: 'arc', accent: '#b07cff', time: ['Arcade', 'Arcade'], blurb: ['Düşen blokları yerleştir, satırları temizle, hızlandıkça dayan.', 'Drop the blocks, clear the lines, hold on as it speeds up.'] }
  };
  const CATS = [
    { id: 'all', tr: 'Tümü', en: 'All' }, { id: 'act', tr: 'Aksiyon', en: 'Action' }, { id: 'foot', tr: 'Futbol', en: 'Football' }, { id: 'str', tr: 'Strateji', en: 'Strategy' },
    { id: 'sim', tr: 'Simülasyon', en: 'Simulation' }, { id: 'puz', tr: 'Bulmaca', en: 'Puzzle' }, { id: 'arc', tr: 'Arcade', en: 'Arcade' }
  ];
  // BABA. Seçkisi: en iyi oyunlar (oynama geçmişi azken vitrini de bunlar doldurur)
  // En son eklenenler (YENİ etiketi yalnız bunlarda; "Yeni eklenenler" şeridi bunlarla başlar)
  const FRESH = ['uc-diyar', 'kadim-yarik', 'koz-ile-ayaz', 'colde-yolcu', 'runa', 'trabzon-bisiklet', 'solaris', 'piksel-kupa-27', 'gokyuzunun-son-carklari', 'impact', 'kokturk', 'frontline', 'ay1', 'touchline', 'falcon', 'gezi', 'mahalle', 'ninja-rift'];
  const PICKS = ['uc-diyar', 'kadim-yarik', 'koz-ile-ayaz', 'colde-yolcu', 'runa', 'frontline', 'touchline', 'kokturk', 'ay1', 'falcon', 'trabzon-drive-3d', 'career', 'gezi', 'jack-boston', 'impact', 'apex-gp', 'lanternlight', 'demir-cephe', 'dsan-shipyard', 'human', 'kar', 'solstice-swell', 'mahalle', 'ninja-rift'];
  // İçeriğe göre şeritler (bir oyun birden çok şeritte yer alabilir; şeridi olmayan oyun "Arcade ve kısa molalar"a düşer)
  const ROWS = [
    { id: 'act', tr: 'Aksiyon ve savaş', en: 'Action & warfare', ic: 'M14.5 4l5.5 5.5-9 9H5.5V13zM4 20l3-3', ids: ['kadim-yarik', 'koz-ile-ayaz', 'colde-yolcu', 'runa', 'gokyuzunun-son-carklari', 'frontline', 'kokturk', 'operasyon-hatti', 'lanternlight', 'jack-boston', 'ninja-rift', 'subterra', 'pirate', 'astra-orbit', 'gunblood', 'wild-ones-world', 'demir-cephe'] },
    { id: 'foot', tr: 'Futbol', en: 'Football', ic: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.5l3.8 2.8-1.5 4.5H9.7l-1.5-4.5z', ids: ['piksel-kupa-27', 'touchline', 'career', 'futbol', 'draft', 'pitch', 'kafa-topu', 'akyazi'] },
    { id: 'drive', tr: 'Yarış ve sürüş', en: 'Racing & driving', ic: 'M5 16l1.6-5.2A2 2 0 018.5 9.4h7a2 2 0 011.9 1.4L19 16M4 16h16v3H4zM7 19v1.5M17 19v1.5', ids: ['trabzon-drive-3d', 'trabzon-bisiklet', 'apex-gp', 'impact', 'dune', 'surus', 'kar', 'solstice-swell', 'yelken', 'runaway-cheese'] },
    { id: 'space', tr: 'Uçuş ve uzay', en: 'Flight & space', ic: 'M12 2c3 2.5 4.5 6 4.5 10l-2 4h-5l-2-4c0-4 1.5-7.5 4.5-10zM9.5 16l-2 4M14.5 16l2 4M12 9.5v.01', ids: ['ay1', 'falcon', 'yorunge', 'astra-orbit', 'kartal'] },
    { id: 'str', tr: 'Strateji ve inşa', en: 'Strategy & building', ic: 'M4 21V9l4-3 4 3v12M12 21V5l4-2 4 2v16M3 21h18', ids: ['uc-diyar', 'demir-cephe', 'modern-age-2026', 'kokturk', 'vadi', 'yayla-savunmasi'] },
    { id: 'biz', tr: 'Yönetim ve işletme', en: 'Management & business', ic: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16', ids: ['dsan-shipyard', 'simitci', 'amsterdam-coffeeshop', 'rota-conference', 'akyazi', 'mete-cubugu'] },
    { id: 'story', tr: 'Hikâye ve gizem', en: 'Story & mystery', ic: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11', ids: ['koz-ile-ayaz', 'colde-yolcu', 'runa', 'sis-hatti', 'mudafi', 'iki-milyarin-golgesi', 'sisli-yokus', 'jack-boston', 'hayat-oyunu'] },
    { id: 'life', tr: 'Yaşam ve keşif', en: 'Life & exploration', ic: 'M12 21s-7-5.6-7-11a7 7 0 0114 0c0 5.4-7 11-7 11zM12 7.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z', ids: ['trabzon-bisiklet', 'gezi', 'mahalle', 'hayat-oyunu', 'koy', 'living-island', 'human', 'element', 'pelagos', 'kafa-travma'] },
    { id: 'nature', tr: 'Doğa ve huzur', en: 'Nature & calm', ic: 'M5 19c0-8 6-13 15-14-1 9-6 15-14 15M5 19l7-7', ids: ['akvaryum', 'geko-bahcesi', 'ambermere', 'serpentia', 'yasam', 'kartal', 'koy', 'living-island'] },
    { id: 'quick', tr: 'Arcade ve kısa molalar', en: 'Arcade & quick breaks', ic: 'M6 9h12a4 4 0 014 4v1a3 3 0 01-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 012 14v-1a4 4 0 014-4zM7 11v3M5.5 12.5h3M16 12h.01M18 13.5h.01', ids: ['2048', 'sudoku', 'mines', 'blocks', 'yilan-arenasi', 'hungry-shark', 'runaway-cheese', 'gunblood'] }
  ];
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const icon = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = { play: 'M7 4.5v15l12.5-7.5z', pause: 'M8 5v14M16 5v14', arrow: 'M7 17L17 7M9 7h8v8', down: 'M12 5v14M6 13l6 6 6-6', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.3-4.3', trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 6h3a3 3 0 01-3 4M7 6H4a3 3 0 003 4', spark: 'M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z', clock: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z', prev: 'M15 6l-6 6 6 6', next: 'M9 6l6 6-6 6' };

  function render(o) {
    const { root, games, isExternal, T, esc, P, isOwner, covers } = o;
    const localGames = games.filter(g => !isExternal(g.id));
    const L = id => games.find(g => g.id === id);
    const has = id => !isExternal(id) && !!L(id);
    const m = id => ({ ...(META[id] || { cat: 'arc', accent: '#c8ff3a', time: ['', ''], blurb: ['', ''] }), ...(isExternal(id) ? { cat: 'web' } : {}) });
    const name = g => P(g.name), short = g => name(g).split(' — ')[0], bl = id => T(...m(id).blurb), tags = g => g.tags.map(t => P(t));
    const catName = id => { const c = CATS.find(x => x.id === m(id).cat); return c ? T(c.tr, c.en) : ''; };
    const coverOf = id => { const c = covers && covers[id]; return c && !((SHOT.has(id) || HD.has(id)) && c.indexOf('img/library/') === 0) ? c : COVER(id, 1280); };
    const custom = id => { const c = covers && covers[id]; return c && c.indexOf('img/library/') !== 0 ? c : ''; };
    const catCount = id => id === 'all' ? localGames.length : games.filter(g => m(g.id).cat === id).length;

    // ---- Oynama istatistikleri: sayaç + son oynanma ----
    const plays = ls.get('baba_game_plays', {}), hist = ls.get('baba_game_history', {});
    const last = ls.get('baba_last_game', null), lastG = last && has(last.id) ? L(last.id) : null;
    const pc = id => +plays[id] || (hist[id] ? 1 : 0);
    const played = localGames.map(g => g.id).filter(id => pc(id) > 0);
    const mostPlayed = played.slice().sort((a, b) => pc(b) - pc(a) || (hist[b] || 0) - (hist[a] || 0));
    const recent = played.slice().sort((a, b) => (hist[b] || 0) - (hist[a] || 0));
    const picks = PICKS.filter(has);
    const bill = [...mostPlayed.slice(0, 5), ...picks.filter(id => !mostPlayed.slice(0, 5).includes(id))].slice(0, 8);
    const featured = bill;
    const rankOf = id => mostPlayed.indexOf(id);
    const rtf = (() => { try { return new Intl.RelativeTimeFormat((typeof I18N !== 'undefined' && I18N.locale) || 'tr-TR', { numeric: 'auto' }); } catch (e) { return null; } })();
    const ago = t => { if (!t || !rtf) return ''; const s = (t - Date.now()) / 1000, a = Math.abs(s); return a < 3600 ? rtf.format(Math.round(s / 60), 'minute') : a < 86400 ? rtf.format(Math.round(s / 3600), 'hour') : rtf.format(Math.round(s / 86400), 'day'); };
    const timesTxt = n => T(`${n} kez oynadın`, n === 1 ? 'Played once' : `Played ${n} times`);
    const newest = [...FRESH.filter(has), ...localGames.filter(g => m(g.id).isNew && !FRESH.includes(g.id)).map(g => g.id)].slice(0, 14);
    const inRow = new Set(ROWS.flatMap(r => r.ids));
    const rows = ROWS.map(r => ({ ...r, list: [...r.ids.filter(has), ...(r.id === 'quick' ? localGames.map(g => g.id).filter(id => !inRow.has(id)) : [])] })).filter(r => r.list.length);

    const card = (g, i) => {
      const mm = m(g.id), best = (() => { try { return g.best(); } catch (e) { return '—'; } })();
      return `<a class="lb-card${mm.cat === 'web' ? ' lb-hide' : ''}" href="#${g.id}" data-id="${g.id}" data-cat="${mm.cat}" data-name="${esc((name(g) + ' ' + tags(g).join(' ')).toLocaleLowerCase('tr-TR'))}" data-i="${i}" style="--acc:${mm.accent};--d:${(i % 8) * 60}ms">
        <div class="lb-cover">
          <div class="card-art card-art-cover" data-game-cover="${g.id}"><img src="${esc(coverOf(g.id))}" ${covers && covers[g.id] && covers[g.id].indexOf('img/library/') !== 0 ? '' : `srcset="${SRCSET(g.id)}" sizes="(max-width:1100px) 46vw, 30vw"`} alt="${esc(name(g))}" loading="lazy" decoding="async"></div>
          <span class="lb-shine" aria-hidden="true"></span>
          <span class="lb-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          ${mm.isNew ? `<span class="lb-sticker">${T('YENİ', 'NEW')}</span>` : ''}
          <span class="lb-playbtn" aria-hidden="true">${icon(I.play)}</span>
        </div>
        <div class="lb-body">
          <div class="lb-row"><span class="lb-cat">${T(...[CATS.find(c => c.id === mm.cat)].map(c => [c.tr, c.en])[0])}</span><span class="lb-time">${icon(I.clock)}${esc(T(...mm.time))}</span></div>
          <h3>${esc(name(g))}</h3>
          <p>${esc(bl(g.id))}</p>
          <div class="lb-tags">${tags(g).map(t => `<span>${esc(t)}</span>`).join('')}<b>${icon(I.trophy)}${esc(String(best))}</b></div>
        </div></a>`;
    };
    // Disney+ tarzı yatay karo (16:9)
    const tile = (id, opt = {}) => { const g = L(id); if (!g) return ''; const mm = m(id), n = pc(id), cu = custom(id);
      return `<a class="lb-tile${opt.rank ? ' rank' : ''}" href="#${id}" data-id="${id}" role="listitem" style="--acc:${mm.accent}" aria-label="${esc(name(g))}">
        ${opt.rank ? `<span class="lb-rank" aria-hidden="true">${opt.rank}</span>` : ''}
        <span class="lb-tile-art"><img src="${esc(cu || COVER(id, 640))}" alt="" loading="lazy" decoding="async">
          ${FRESH.includes(id) && !opt.rank ? `<i class="lb-tile-new">${T('YENİ', 'NEW')}</i>` : ''}
          <span class="lb-tile-cap"><b>${esc(short(g))}</b><small>${esc(opt.sub || (n ? timesTxt(n) : catName(id) + (mm.time[0] ? ' · ' + T(...mm.time) : '')))}</small></span>
          <span class="lb-tile-play" aria-hidden="true">${icon(I.play)}</span>
          ${opt.bar ? `<span class="lb-tile-bar" aria-hidden="true"><i style="width:${opt.bar}%"></i></span>` : ''}</span></a>`; };
    const rail = (key, title, list, opt = {}) => list.length ? `<section class="lb-shelf${opt.cls ? ' ' + opt.cls : ''}" id="lbRow-${key}" aria-labelledby="lbRowH-${key}">
        <header class="lb-shelf-head"><h2 id="lbRowH-${key}">${title}</h2>${opt.note ? `<span class="lb-shelf-note">${opt.note}</span>` : ''}${opt.cat ? `<button type="button" class="lb-shelf-all" data-pick="${opt.cat}">${T('Tümünü gör', 'See all')} ${icon(I.next)}</button>` : ''}</header>
        <div class="lb-rail-wrap"><button type="button" class="lb-rail-btn prev" data-rail="-1" aria-label="${T('Geri kaydır', 'Scroll back')}" hidden>${icon(I.prev)}</button>
          <div class="lb-rail" role="list">${list.map((id, i) => tile(id, typeof opt.tile === 'function' ? opt.tile(id, i) : {})).join('')}</div>
          <button type="button" class="lb-rail-btn next" data-rail="1" aria-label="${T('İleri kaydır', 'Scroll forward')}">${icon(I.next)}</button></div></section>` : '';

    const slide = (id, i) => { const g = L(id); if (!g) return ''; const mm = m(id), rk = rankOf(id), n = pc(id), cu = custom(id);
      const badge = rk >= 0 && rk < 5 ? `<span class="lb-badge top"><b>#${rk + 1}</b> ${T('En çok oynadığın', 'Your most played')}</span>` : `<span class="lb-badge">${icon(I.spark)} ${T('BABA. Seçkisi', 'BABA. Pick')}</span>`;
      return `<article class="lb-slide${i ? '' : ' on'}" data-k="${i}" data-id="${id}" style="--acc:${mm.accent}" aria-roledescription="slide" aria-label="${i + 1} / ${featured.length}" aria-hidden="${i ? 'true' : 'false'}">
        <img class="lb-slide-img" ${i ? 'data-' : ''}src="${esc(cu || COVER(id, 1280))}" ${cu ? '' : `${i ? 'data-' : ''}srcset="${SRCSET(id)}" sizes="100vw"`} alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async">
        <div class="lb-slide-shade"></div>
        <div class="lb-slide-txt">${badge}
          <h3>${esc(short(g))}</h3>
          <p class="lb-slide-meta"><span>${esc(catName(id))}</span>${mm.time[0] ? `<span>${esc(T(...mm.time))}</span>` : ''}${tags(g).filter(t => t !== catName(id)).slice(0, 2).map(t => `<span>${esc(t)}</span>`).join('')}${n ? `<span class="hot">${icon(I.play)} ${esc(timesTxt(n))}</span>` : ''}</p>
          <p class="lb-slide-desc">${esc(bl(id))}</p>
          <div class="lb-ctas"><a class="lb-btn pri" href="#${id}" tabindex="${i ? -1 : 0}">${icon(I.play)} ${n ? T('Devam et', 'Continue') : T('Şimdi oyna', 'Play now')}</a>
            <button type="button" class="lb-btn ghost" data-jump="lbBrands" tabindex="${i ? -1 : 0}">${T('Keşfet', 'Explore')} ${icon(I.down)}</button></div></div></article>`; };

    root.innerHTML = `<div class="lb">
      <section class="lb-hero" id="lbFeatured" aria-roledescription="carousel" aria-label="${T('Öne çıkan oyunlar', 'Featured games')}">
        <h1 class="lb-sr">${T('BABA. Oyun Kütüphanesi', 'BABA. Game Library')}</h1>
        <div class="lb-stage">${featured.map(slide).join('')}</div>
        <div class="lb-bill-ui">
          <div class="lb-feat-ctl"><button type="button" data-f="prev" aria-label="${T('Önceki', 'Previous')}">${icon(I.prev)}</button><button type="button" data-f="next" aria-label="${T('Sonraki', 'Next')}">${icon(I.next)}</button></div>
          <div class="lb-dots" role="tablist" aria-label="${T('Vitrin', 'Spotlight')}">${featured.map((id, i) => `<button type="button" role="tab" data-k="${i}" aria-label="${esc(short(L(id)))}" aria-selected="${i ? 'false' : 'true'}"><i></i></button>`).join('')}</div>
        </div>
      </section>

      <nav class="lb-brands" id="lbBrands" aria-label="${T('Kategoriler', 'Categories')}">${rows.map(r => `<button type="button" class="lb-brand-tile" data-row="lbRow-${r.id}" style="--img:url('${esc(new URL(custom(r.list[0]) || COVER(r.list[0], 640), location.href).href)}')"><span class="lb-brand-ic">${icon(r.ic)}</span><b>${T(r.tr, r.en)}</b><small>${r.list.length} ${T('oyun', 'games')}</small></button>`).join('')}</nav>

      <nav class="lb-subnav" aria-label="${T('Kütüphane menüsü', 'Library menu')}">
        <div class="lb-subnav-in">
          <b class="lb-brand">${T('Oyunlarım', 'My games')}<i>.</i></b>
          <a href="#lbBrands" data-jump="lbBrands">${T('Kategoriler', 'Categories')}</a>
          ${mostPlayed.length ? `<a href="#lbRow-top" data-jump="lbRow-top">${T('En çok oynananlar', 'Most played')}</a>` : ''}
          <a href="#lbRow-best" data-jump="lbRow-best">${T('En iyiler', 'Best')}</a>
          <a href="#lbLibrary" data-jump="lbLibrary">${T('Tüm oyunlar', 'All games')}</a>
          <a href="#skor">${T('Skor tablosu', 'Leaderboard')}</a>
          <label class="lb-search">${icon(I.search)}<input type="search" placeholder="${T('Oyun ara…', 'Search games…')}" aria-label="${T('Oyun ara', 'Search games')}"></label>
        </div>
      </nav>

      <div class="lb-shelves">
        ${rail('continue', T('Kaldığın yerden devam et', 'Continue playing'), recent.slice(0, 12), { cls: 'lb-continue-row', tile: id => ({ sub: ago(hist[id]) || timesTxt(pc(id)), bar: Math.min(100, 18 + pc(id) * 12) }) })}
        ${mostPlayed.length >= 2 ? rail('top', T('En çok oynadıkların', 'Your most played'), mostPlayed.slice(0, 10), { cls: 'lb-top10', note: T('Top 10', 'Top 10'), tile: (id, i) => ({ rank: i + 1 }) }) : ''}
        ${rail('best', T('BABA. Seçkisi: en iyi oyunlar', 'BABA. Picks: the best games'), picks.slice(0, 14))}
        ${rail('new', T('Yeni eklenenler', 'Recently added'), newest)}
        ${rows.map(r => rail(r.id, T(r.tr, r.en), r.list, { cat: ['act', 'foot', 'str', 'puz', 'arc', 'sim'].includes(r.id) ? r.id : '' })).join('')}
      </div>

      <section class="lb-lib" id="lbLibrary">
        <header class="lb-sec-head"><p class="lb-eyebrow">${T('Koleksiyon', 'Collection')}</p><h2>${T('Tüm <em>oyunlar</em>', 'All <em>games</em>')}</h2>
          <div class="bb-cover-toolbar lb-tools"><span class="lb-count" aria-live="polite"><b>${localGames.length}</b> ${T('oyun', 'games')}</span>
            <label class="lb-sort">${T('Sırala', 'Sort')}<select aria-label="${T('Sırala', 'Sort')}"><option value="rec">${T('Önerilen', 'Recommended')}</option><option value="az">A–Z</option><option value="last">${T('Son oynanan', 'Recently played')}</option><option value="most">${T('En çok oynanan', 'Most played')}</option></select></label>
            ${isOwner() ? `<button type="button" id="bbCoverEditToggle" class="bb-cover-edit-toggle" aria-controls="bbCoverEditor" aria-expanded="false">✎ ${T('Kapakları Düzenle', 'Edit covers')}</button>` : ''}</div></header>
        <div class="lb-filters" role="toolbar" aria-label="${T('Kategori filtresi', 'Category filter')}">${CATS.map((c, i) => `<button type="button" data-cat="${c.id}" aria-pressed="${i ? 'false' : 'true'}">${T(c.tr, c.en)}<small>${catCount(c.id)}</small></button>`).join('')}</div>
        ${isOwner() ? '<section id="bbCoverEditor" class="bb-cover-editor" hidden></section>' : ''}
        <div class="lb-grid cards">${games.map(card).join('')}</div>
        <p class="lb-empty" hidden>${T('Bu aramaya uyan oyun yok.', 'No games match this search.')}</p>
      </section>

      <a class="lb-score" href="#skor"><span class="lb-trophy">${icon(I.trophy)}</span><span><small>${T('Aile skor tablosu', 'Family leaderboard')}</small><b>${T('Haftanın şampiyonu kim?', 'Who’s champion this week?')}</b><em>${T('Rekorlar ve Draft düellosu', 'Records and the Draft duel')}</em></span><i>${icon(I.arrow)}</i></a>
    </div>`;

    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const offs = [];
    const on = (el, ev, f, opt) => { el.addEventListener(ev, f, opt); offs.push(() => el.removeEventListener(ev, f, opt)); };
    const RM = reduce();
    document.body.classList.add('lib-mode');
    offs.push(() => document.body.classList.remove('lib-mode', 'lb-solid'));
    const nav = document.querySelector('body > .nav');
    const setNavH = () => document.documentElement.style.setProperty('--lb-navh', (nav ? nav.offsetHeight : 64) + 'px');
    setNavH(); on(window, 'resize', setNavH);
    const hero = $('.lb-hero');

    // ---- Menü saydamlığı ve vitrin parallax'ı ----
    let ticking = false;
    const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; const y = scrollY, h = hero.offsetHeight;
      document.body.classList.toggle('lb-solid', y > 40);
      if (!RM && y < h * 1.2) { root.style.setProperty('--lb-par', (y * .3).toFixed(1) + 'px'); root.style.setProperty('--lb-fade', Math.max(0, 1 - y / (h * .85)).toFixed(3)); } }); };
    on(window, 'scroll', onScroll, { passive: true }); onScroll();

    // ---- Bölüm içi kaydırma (adres çubuğundaki rotayı bozmadan) ----
    const jump = id => { const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); };
    on(root, 'click', e => { const a = e.target.closest('[data-jump]'); if (a) { e.preventDefault(); jump(a.dataset.jump); return; }
      const b = e.target.closest('[data-row]'); if (b) { jump(b.dataset.row); const r = document.getElementById(b.dataset.row); if (r) { r.classList.remove('lb-flash'); void r.offsetWidth; r.classList.add('lb-flash'); } } });

    // ---- Şeritler: oklarla kaydır, uçlarda okları gizle ----
    $$('.lb-rail-wrap').forEach(w => { const r = w.querySelector('.lb-rail'), pv = w.querySelector('.prev'), nx = w.querySelector('.next');
      const upd = () => { pv.hidden = r.scrollLeft < 8; nx.hidden = r.scrollLeft + r.clientWidth >= r.scrollWidth - 8; };
      on(r, 'scroll', upd, { passive: true }); upd(); setTimeout(upd, 300);
      [pv, nx].forEach(b => on(b, 'click', () => r.scrollBy({ left: +b.dataset.rail * r.clientWidth * .85, behavior: RM ? 'auto' : 'smooth' })));
    });

    // ---- Vitrin ----
    let k = 0, timer = 0;
    const DUR = 7000, slides = $$('.lb-slide'), dots = $$('.lb-dots button');
    // Vitrin görselleri yalnız sıra gelince (etkin + sonraki) iner
    const hydrate = i => { const im = slides[(i + slides.length) % slides.length]?.querySelector('img[data-src]'); if (im) { if (im.dataset.srcset) im.srcset = im.dataset.srcset; im.src = im.dataset.src; im.removeAttribute('data-src'); im.removeAttribute('data-srcset'); } };
    const go = n => { if (!slides.length) return; k = (n + slides.length) % slides.length; hydrate(k); hydrate(k + 1); slides.forEach((s, i) => { s.classList.toggle('on', i === k); s.setAttribute('aria-hidden', String(i !== k)); s.querySelectorAll('.lb-btn').forEach(b => { b.tabIndex = i === k ? 0 : -1; }); }); dots.forEach((d, i) => { d.setAttribute('aria-selected', String(i === k)); d.classList.remove('run'); if (i === k && !RM) { void d.offsetWidth; d.classList.add('run'); } }); };
    const auto = () => { clearInterval(timer); if (!RM && slides.length > 1) timer = setInterval(() => { if (!document.hidden) go(k + 1); }, DUR); };
    offs.push(() => clearInterval(timer));
    dots.forEach((d, i) => on(d, 'click', () => { go(i); auto(); }));
    on($('[data-f=prev]'), 'click', () => { go(k - 1); auto(); });
    on($('[data-f=next]'), 'click', () => { go(k + 1); auto(); });
    const stage = $('.lb-stage');
    on(hero, 'pointerenter', e => { if (e.pointerType === 'mouse') { clearInterval(timer); hero.classList.add('hold'); } });
    on(hero, 'pointerleave', () => { hero.classList.remove('hold'); auto(); });
    let sx = null; on(stage, 'touchstart', e => { sx = e.touches[0].clientX; }, { passive: true }); on(stage, 'touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) { go(k + (dx < 0 ? 1 : -1)); auto(); } sx = null; });
    on(hero, 'keydown', e => { if (e.key === 'ArrowRight') { go(k + 1); auto(); } else if (e.key === 'ArrowLeft') { go(k - 1); auto(); } });
    go(0); auto();

    // ---- Kütüphane: filtre, arama, sıralama ----
    const grid = $('.lb-grid'), cards = $$('.lb-card'), empty = $('.lb-empty'), count = $('.lb-count b'), search = $('.lb-search input'), sortSel = $('.lb-sort select');
    let cat = 'all', q = '';
    const apply = () => {
      let n = 0;
      cards.forEach(c => { const ok = (cat === 'all' ? c.dataset.cat !== 'web' : c.dataset.cat === cat) && (!q || c.dataset.name.includes(q)); c.classList.toggle('lb-hide', !ok); if (ok) n++; });
      count.textContent = n; empty.hidden = n > 0;
      $$('.lb-filters button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
    };
    const sort = mode => {
      const lastId = (ls.get('baba_last_game', null) || {}).id;
      const arr = cards.slice().sort((a, b) => mode === 'az' ? a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent, 'tr') : mode === 'last' ? (hist[b.dataset.id] || (b.dataset.id === lastId ? 1 : 0)) - (hist[a.dataset.id] || (a.dataset.id === lastId ? 1 : 0)) : mode === 'most' ? pc(b.dataset.id) - pc(a.dataset.id) || a.dataset.i - b.dataset.i : a.dataset.i - b.dataset.i);
      arr.forEach((c, i) => { c.style.setProperty('--d', (i % 8) * 50 + 'ms'); grid.appendChild(c); });
      if (!RM) { grid.classList.remove('lb-resort'); void grid.offsetWidth; grid.classList.add('lb-resort'); }
    };
    $$('.lb-filters button').forEach(b => on(b, 'click', () => { cat = b.dataset.cat; apply(); }));
    $$('[data-pick]').forEach(b => on(b, 'click', () => { cat = b.dataset.pick; apply(); $('#lbLibrary').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); }));
    on(search, 'input', () => { q = search.value.trim().toLocaleLowerCase('tr-TR'); apply(); if (q && scrollY < $('#lbLibrary').offsetTop - 200) $('#lbLibrary').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); });
    on(sortSel, 'change', () => sort(sortSel.value));

    // ---- Kaydırınca beliren öğeler ----
    const revealEls = $$('.lb-card, .lb-sec-head, .lb-shelf, .lb-brand-tile, .lb-score');
    if (!RM && 'IntersectionObserver' in window) {
      revealEls.forEach(el => el.classList.add('lb-pre'));
      const io2 = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('lb-in'); io2.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: .06 });
      revealEls.forEach(el => io2.observe(el)); offs.push(() => io2.disconnect());
    }

    // ---- Kart eğimi (fareyle) ----
    if (!RM && matchMedia('(hover: hover)').matches) cards.forEach(c => {
      on(c, 'pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; c.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg'); c.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg'); c.style.setProperty('--gx', ((x + .5) * 100).toFixed(1) + '%'); c.style.setProperty('--gy', ((y + .5) * 100).toFixed(1) + '%'); });
      on(c, 'pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });

    return () => { offs.forEach(f => { try { f(); } catch (e) {} }); };
  }

  // Son oynanan oyunu ve oynama geçmişini kaydet (rota değişiminde çağrılır)
  // Aynı oyunun 30 sn içindeki yeniden çizimleri (dil değişimi vb.) ikinci kez sayılmaz.
  function track(id) { const now = Date.now(), h = ls.get('baba_game_history', {}), prev = ls.get('baba_last_game', null);
    if (!(prev && prev.id === id && now - (prev.at || 0) < 30000)) { const p = ls.get('baba_game_plays', {}); p[id] = (+p[id] || (h[id] ? 1 : 0)) + 1; ls.set('baba_game_plays', p); }
    h[id] = now; ls.set('baba_game_history', h); ls.set('baba_last_game', { id, at: now }); }
  return { render, track, META, COVER };
})();
