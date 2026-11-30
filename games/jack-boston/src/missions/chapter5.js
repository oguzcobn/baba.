// BÖLÜM 5: DURULMA, ELENA VE FİNAL
import { PLACEHOLDER } from './chapter4.js';
import { PROPS } from '../systems/home.js';
const IMG = (f) => PLACEHOLDER.has(f) ? null : `assets/scenes/${f}`;
const ELENA = { skin: '#ecc8a6', hair: '#6a3a22', shirt: '#e8e2d0', pants: '#3a4258', shirtKind: 'shirt' };
const LEO = { skin: '#f1c9a5', hair: '#b8864a', shirt: '#5a7a4a', pants: '#3a4258', shirtKind: 'hoodie' };
const MARCUS = { skin: '#c68e64', hair: '#1a1a1a', shirt: '#b86a3a', pants: '#3a3a3a', shirtKind: 'shirt' };

function prep(R, G, o) {
  G.loadWorld('boston'); G.story.chapter = 5; G.setSeason(o.season || 'spring'); G.setRain(o.rain ?? 0, true); G.setTime(o.time); G.timeScale = 0; G.ui.day = o.day ?? 6;
  G.lockCar = false; G.police.enabled = false; G.police.clear(); G.setBonfire(); G.story.hasSimenaPhoto = true;
  if (R.retry || o.forcePos) { if (G.playerCar) G.exitVehicle(); G.player.x = o.player.x; G.player.z = o.player.z; G.camT.set(G.player.x, 0, G.player.z); }
  G.player.hp = 100; G.player.dead = false; if (G.player.weapon !== 'fists') G.player.setWeaponMesh('fists'); R.retry = false;
}
const goTo = async (R, G, x, z, text, r = 6) => { const mk = R.marker(x, z); G.ui.setObjective(text); await R.waitUntil(() => R.near(x, z, r)); G.removeMarker(mk); G.ui.setObjective(''); };
const follow = (G, p, sp = 4.2) => (dt) => { const d = Math.hypot(G.player.x - p.x, G.player.z - p.z); if (d > 2.6) p.move(G.player.x - p.x, G.player.z - p.z, d > 8 ? 6.5 : sp, dt); else { p.move(0, 0, 0, dt); p.faceTo(Math.atan2(G.player.x - p.x, G.player.z - p.z), dt); } };

export const chapter5 = {
  num: 5, title: 'Durulma, Elena ve Final', sub: 'Son sınıf. Gürültü dindi. Belki de ilk kez gerçekten burada olmak istiyorsun.',
  missions: [
    // ---------------------------------------------------------- G1 Elena
    { id: 'ch5_m01_elena', title: 'Kampüs Kafesinde Elena',
      setup: (R, G) => { prep(R, G, { time: 10.2, season: 'spring', forcePos: true, player: { x: -240, z: 172 } }); },
      async run(R, G, S) {
        const L = G.world.L; const dark = G.story.choices.vinceFate === 'executed';
        await G.ui.fade(2.6, 'Son sınıf — Bahar<br><small>' + (dark ? 'Jack bir yıldır kimseyle gerçekten konuşmuyor.' : 'Jack yeraltıyla bütün bağlarını kopardı. Sabahları artık erken kalkıyor.') + '</small>');
        const el = R.spawn({ name: 'Elena', look: ELENA, female: true, role: 'story', x: L.elenaCafe.x + 1, z: L.elenaCafe.z - 1.2 }); el.noTalk = true; el.state = 'idle'; S.elena = el;
        await goTo(R, G, L.elenaCafe.x, L.elenaCafe.z + 1, '<b>Elena\'s Corner Café</b>\'ye git (kampüs, batı)', 4);
        await G.ui.cinematic({ image: IMG('ch5_01_elena_cafe.jpg'), title: 'Bölüm 5 · Görev 1 — Kampüs Kafesi', mood: 'spring', lines: [
          ['Elena', 'Her sabah aynı saatte, aynı masa, sade bir kahve. Sen ya çok disiplinlisin ya da çok yalnız.'],
          ['Jack', '(gülümser) Galiba ikisi birden.'],
          ['Elena', 'Ben Elena. Mimarlık son sınıf. Bu kafede çalışıyorum çünkü buradan bütün kampüs görünüyor… ve insanlar.'],
          ['Jack', 'Jack. Oakridge\'den. Küçük bir sahil kasabası, haritada zor bulursun.'],
          ['Elena', 'Bir gün göster o zaman. Ama önce — vardiyam bitiyor. Kiraz ağaçları açtı, yürüyelim mi?'],
        ] });
        el.ai = follow(G, el);
        await goTo(R, G, -240, 95, 'Elena ile <b>kampüs yolunda</b> yürü', 5);
        await G.ui.lines([['Elena', 'Seninle konuşmak kolay. Çoğu insan hep bir şey anlatmaya çalışıyor, sen dinliyorsun.'], ['Jack', 'Çok konuşan biri vardı hayatımda… Leo. Onun yerine de dinliyorum.'], ['Elena', '(güler) Pazar günü limanda gün batımı? Ben kahve getiririm.']]);
        R.despawn(el); S.elena = null; G.story.peaceRep += 5;
      } },
    // ---------------------------------------------------------- G2 Anı kutusu
    { id: 'ch5_m02_ani_kutusu', title: 'Geçmişle Vedalaşma',
      setup: (R, G) => { prep(R, G, { time: 18.9, season: 'spring', forcePos: true, player: { x: 490, z: 160 } }); },
      async run(R, G, S) {
        await G.ui.fade(2.2, 'Birkaç ay sonra — Liman, gün batımı<br><small>Elena ile her şey yolunda. Ama cüzdanında hâlâ o fotoğraf var.</small>');
        await goTo(R, G, 512, 205, 'Liman iskelesinin ucuna yürü (doğu)', 5);
        let looked = false; G.onPolaroid = () => { looked = true; };
        G.ui.setObjective('Son bir kez fotoğrafa bak <b>[P]</b>');
        await R.waitUntil(() => looked || G.ui.skipAll); G.onPolaroid = null; await R.waitUntil(() => !G.cutscene);
        await G.ui.cinematic({ image: IMG('ch5_02_memory_box.jpg'), title: 'Bölüm 5 · Görev 2 — Anı Kutusu', mood: 'sunset_romantic', lines: [
          ['Jack', '(içinden) Altı yıl Simena. Seni hiç unutmadım. Ama artık seni cebimde taşıyıp her gün yeniden kaybetmek istemiyorum.'],
          ['Jack', '(içinden) Kitapçının ışığı, otobüsteki defter, tepedeki gün batımı… Hepsi benim. Hepsi iyiydi.'],
          ['Anlatıcı', 'O akşam Jack fotoğrafı ahşap bir anı kutusuna koydu. Kutuyu evinin rafına, güneş alan bir yere yerleştirdi.'],
          ['Jack', '(içinden) Atmıyorum. Sadece… yerine koyuyorum.'],
        ] });
        G.story.simenaPhotoInBox = true; (G.story.memories ||= []).push('📦 Ahşap anı kutusu — Simena\'nın Polaroid\'i'); G.audio.pickup();
        G.ui.toast('Polaroid anı kutusuna kondu. Evindeki <b>Anı Rafı</b>\'nda duruyor.', 'good');
      } },
    // ---------------------------------------------------------- G3 Mezuniyet ve düğün
    { id: 'ch5_m03_final', title: 'Mezuniyet ve Düğün',
      setup: (R, G) => { prep(R, G, { time: 11, season: 'summer', forcePos: true, player: { x: -240, z: 172 } }); },
      async run(R, G, S) {
        const L = G.world.L; const dark = G.story.choices.vinceFate === 'executed';
        await G.ui.fade(2.4, 'Haziran — Mezuniyet Günü');
        const quad = { x: -240, z: 100 };
        const leo = R.spawn({ name: 'Leo', look: LEO, role: 'story', x: quad.x + 3, z: quad.z + 1 }); const mar = R.spawn({ name: 'Marcus', look: MARCUS, role: 'story', x: quad.x - 3, z: quad.z + 1 });
        const el = R.spawn({ name: 'Elena', look: ELENA, female: true, role: 'story', x: quad.x, z: quad.z - 2 }); for (const p of [leo, mar, el]) { p.noTalk = true; p.state = 'cheer'; }
        await goTo(R, G, quad.x, quad.z + 3, 'Kampüs meydanında <b>mezuniyet töreni</b>ne git', 5);
        await G.ui.lines([['Marcus', 'JACK! Oakridge\'den buraya kadar o hurda sedanla geldim, sırf bu cübbeyi görmek için!'], ['Leo', 'Hepimizin içinden en az mezun olma ihtimali olan bendim. Ve buradayım!'], ['Jack', '(Marcus\'a sarılır) Sedan hâlâ çalışıyor mu?'], ['Marcus', 'Bunlar ölmez dostum, sadece uyur.'], ['Elena', 'Kepler havaya — üç, iki, bir!']]);
        G.fx.sparks(quad.x, 2, quad.z, 30, 0, 0, [1, 0.9, 0.5]); G.audio.pickup();
        const ownBig = ['boston_harbor_loft', 'boston_campus_house', 'boston_studio'].find(k => G.home?.owned[k]);
        const place = ownBig ? PROPS[ownBig].name : 'Liman iskelesi, gün batımı';
        await G.ui.fade(2.8, 'Bir yıl sonra — Düğün Günü<br><small>' + place + '</small>');
        await G.ui.cinematic({ image: IMG('ch5_03_wedding_finale.jpg'), title: 'Bölüm 5 · Final — Düğün', mood: 'sunset_romantic', lines: [
          ['Leo', '(sağdıç, kadeh kaldırır) Bu adamı ilk gün kampüs girişinde, elinde iki valizle gördüm. Şimdi bakın ona!'],
          ['Marcus', 'Ben de onu paslı bir motorun başında gördüm. İkisi de aynı inat.'],
          ['Elena', 'Jack, sana bir şey sormak istiyorum. O rafta, güneş alan yerde duran kutu… Hiç açmıyorsun.'],
          ['Jack', 'Açmama gerek yok. İçindekini biliyorum. O beni buraya getiren yolun bir parçası.'],
          ['Elena', '(elini tutar) O zaman ben de o yolun sonundayım.'],
          ['Anlatıcı', dark ? 'Jack geçmişinin gölgelerini hiç tam silemedi. Ama o gece, ilk kez onların yanında da gülümseyebildi.' : 'Oakridge\'den Boston\'a uzanan yol bitti. Jack o gece hiçbir şeyden kaçmadan, sadece dans etti.'],
        ] });
        R.despawn(leo); R.despawn(mar); R.despawn(el);
        const S0 = (f) => `assets/scenes/${f}`;
        await G.ui.credits([
          [S0('ch1_01_garage_marcus.jpg'), '16 yaş — Paslı bir motor ve en iyi arkadaş'], [S0('ch1_03_lighthouse_sunset.jpg'), 'İlk aşk, fenerde bir dilek'], [S0('ch1_04_betrayal_rain.jpg'), 'İlk ihanet, yağmurda'],
          [S0('ch2_01_library_simena.jpg'), '17 yaş — Kütüphane penceresinde bir yıl'], [S0('ch2_02_hilltop_confession.jpg'), 'Seyir Tepesi\'nde bir itiraf'], [S0('ch2_03_beach_polaroid.jpg'), 'Bir Polaroid, bir kamp ateşi'],
          [S0('ch3_01_boston_arrival.jpg'), '18 yaş — Boston ve Leo'], [S0('ch3_02_last_call.jpg'), 'Son telefon'], [S0('ch3_03_vince_meeting.jpg'), 'Yeraltının kapısı'],
          [S0('ch4_01_away_match.jpg'), '20 yaş — Deplasmanlar ve özgürlük'], [S0('ch4_02_campfire_photo.jpg'), 'Yıldızların altında bir fotoğraf'], [S0('ch4_03_harbor_showdown.jpg'), 'Limanda son hesaplaşma'],
          [S0('ch5_01_elena_cafe.jpg'), '22 yaş — Elena'], [S0('ch5_02_memory_box.jpg'), 'Yerine konan bir anı'], [S0('ch5_03_wedding_finale.jpg'), 'Ve yolun sonu: bir başlangıç'],
        ], '<b>JACK: BOSTON\'A GİDEN YOL</b><br><br><small>Bazı anlar insanın cebinde ömür boyu taşınır. Bazıları ise bir kutuda, güneş alan bir rafta.</small>');
      } },
  ],
  async onComplete(R, G) {
    await G.ui.chapterCard(5, 'Boston Tamamlandı', 'Ama yol bitmedi. Bir yıl sonra Elena\'nın araştırması onları Karadeniz\'e götürecek…');
    G.story.chapter = 6; G.save({ chapter: 6, mission: 0 }); R.cleanup([]);
    const c = await G.ui.choice('Hikâye devam ediyor: <b>Trabzon</b>', ['Bölüm 6\'ya geç — Yağmurlu Şehir', 'Şimdilik Boston\'da serbest dolaş (menüden "Devam Et" ile dönebilirsin)']);
    if (c === 0) { G.startChapter?.(6, 0); return; }
    G.mission = null; G.timeScale = 0.02; G.police.enabled = true;
  },
};
