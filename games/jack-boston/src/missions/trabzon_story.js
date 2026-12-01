// BÖLÜM 6–10: TRABZON — "Eve Dönüş" yayı. Çeteler ve kişiler kurgusaldır.
// Görsel dosyaları gelince TZ_HAVE'e eklenir; o zamana kadar sinematikler renkli geçişle oynar.
export const TZ_HAVE = new Set(["ch10_01_marcus_visit.jpg", "ch10_02_boztepe_sunset.jpg", "ch10_03_home_finale.jpg", "ch6_01_rainy_arrival.jpg", "ch6_02_meydan_cay.jpg", "ch6_03_first_friday.jpg", "ch7_01_hamsi_dawn.jpg", "ch7_02_fish_market.jpg", "ch7_03_harbor_together.jpg", "ch8_01_papara_park.jpg", "ch8_02_dursun.jpg", "ch8_03_boztepe_night.jpg", "ch9_01_foggy_road.jpg", "ch9_02_horon_wedding.jpg", "ch9_03_yayla_house.jpg"]);
const IMG = (f) => TZ_HAVE.has(f) ? `assets/scenes/${f}?v=26` : null;

const ELENA = { skin: '#ecc8a6', hair: '#6a3a22', shirt: '#7a8a9a', pants: '#3a4258', shirtKind: 'jacket' };
const HASAN = { skin: '#dcae8a', hair: '#d8d8d8', shirt: '#5a4a3a', pants: '#3a3a3e', shirtKind: 'jacket', beard: true };
const KEMAL = { skin: '#c89070', hair: '#8a8a8a', shirt: '#2f4a6a', pants: '#2a2a2e', shirtKind: 'jacket', beard: true };
const ZEYNEP = { skin: '#e6c0a0', hair: '#2a1a10', shirt: '#b8432f', pants: '#2a3a4a', shirtKind: 'hoodie' };
const YUSUF = { skin: '#e0b898', hair: '#1a1a1a', shirt: '#6e1a2e', pants: '#2a3a4a', shirtKind: 'stripes' };
const MARCUS = { skin: '#c68e64', hair: '#1a1a1a', shirt: '#b86a3a', pants: '#3a3a3a', shirtKind: 'shirt' };
const SELIM = { skin: '#d8aa88', hair: '#1a1a1a', shirt: '#1e3a5a', pants: '#1a1a1e', shirtKind: 'jacket', beard: true };
const DURSUN = { skin: '#e6c0a0', hair: '#3a2a1a', shirt: '#5a4a1e', pants: '#2a2a2a', shirtKind: 'jacket', beard: true };

function prep(R, G, o) {
  const w = o.world || 'trabzon'; if (G.worldName !== w) G.loadWorld(w);
  G.story.chapter = o.ch; G.setSeason(o.season || 'summer'); G.setRain(o.rain ?? 0, true); G.setTime(o.time); G.timeScale = 0; G.ui.day = o.day ?? 1;
  G.lockCar = false; G.police.enabled = o.police ?? true; G.police.clear(); G.story.hasSimenaPhoto = true; G.tz.war = null; G.tz.endJob(); G.story.memories ||= []; G.story.peaceRep ??= 50; G.story.streetRep ??= 10;
  if (!G.story.tlConverted) { G.story.tlConverted = true; G.money = Math.max(15000, Math.round(G.money * 35)); }
  if (R.retry || o.forcePos) { if (G.playerCar) G.exitVehicle(); G.player.x = o.player.x; G.player.z = o.player.z; G.camT.set(G.player.x, 0, G.player.z); }
  G.player.hp = 100; G.player.dead = false; G.player.pose = null; if (G.player.weapon !== 'fists') G.player.setWeaponMesh('fists'); R.retry = false;
}
const goTo = async (R, G, x, z, text, r = 6) => { const mk = R.marker(x, z); G.ui.setObjective(text); await R.waitUntil(() => R.near(x, z, r)); G.removeMarker(mk); G.ui.setObjective(''); };
const follow = (G, p, sp = 4.2) => { const fn = (dt) => { const d = Math.hypot(G.player.x - p.x, G.player.z - p.z); if (d > 2.6) p.move(G.player.x - p.x, G.player.z - p.z, d > 8 ? 6.5 : sp, dt); else { p.move(0, 0, 0, dt); p.faceTo(Math.atan2(G.player.x - p.x, G.player.z - p.z), dt); } }; fn.follow = true; return fn; };
const stand = (p, a) => (dt) => { p.move(0, 0, 0, dt); if (a !== undefined) p.a = a; };
const npc = (R, name, look, x, z, o = {}) => { const p = R.spawn({ name, look, role: 'story', x, z, female: !!o.female }); p.noTalk = true; p.ai = stand(p, o.a); return p; };
const dropAll = (R, car) => { for (const p of [...car.passengers]) R.unboard(p, car, -1); };
const tzGang = (R, G, gid, x, z, zid, o = {}) => { const q = G.tz.spawnGang(gid, x, z, zid, true); if (o.nonLethal) { q.nonLethal = true; q.weapon = 'fists'; q.setWeaponMesh?.('fists'); } q.dmgMul = o.dmg ?? 0.6; R.spawned.push(q); return q; };
const allDown = (arr) => arr.every(q => q.dead || q.down);
const path = (G) => G.story.choices.tzPath || 'arabulucu';

// =====================================================================================================  BÖLÜM 6
export const chapter6 = {
  num: 6, title: 'Yağmurlu Şehir', sub: 'Boston\'dan bir yıl sonra. Elena\'nın merakı, Jack\'in bilmediği bir şehir: Trabzon.',
  missions: [
    { id: 'ch6_m01_varis', title: 'Karadeniz\'e İniş',
      setup: (R, G) => { prep(R, G, { ch: 6, time: 15.2, rain: 0.6, forcePos: true, player: { x: 540, z: -238 } }); },
      async run(R, G, S) {
        await G.ui.fade(2.8, 'Kasım — Trabzon<br><small>Elena mimarlık yüksek lisansı için Karadeniz\'in ahşap yayla evlerini araştıracak. Jack de onunla geldi.</small>');
        const car = R.car({ kind: 'hatch', color: '#8e2f3a', x: 548, z: -246, a: -Math.PI / 2 }); S.car = car;
        const el = npc(R, 'Elena', ELENA, 552, -238, { female: true }); el.ai = null;
        await G.ui.cinematic({ image: IMG('ch6_01_rainy_arrival.jpg'), title: 'Bölüm 6 · Görev 1 — Yağmurlu Şehir', mood: 'rain', lines: [
          ['Elena', 'Bak Jack! Deniz bir yanda, dağlar öbür yanda. Şehir yamaca tutunmuş gibi.'],
          ['Jack', 'Ve yağmur. Oakridge\'i özlememek için tam yer.'],
          ['Elena', 'Hasan Amca bizi Meydan\'da bekliyormuş. Ev sahibimiz. Telefonda yarısını anlamadım ama çok tatlıydı.'],
          ['Jack', '(gülümser) Ben de bir kelime anladım: "uşağum". Sanırım bize öyle diyecek.'],
        ] });
        G.ui.toast('💱 Dolarlarını bozdurdun — artık para birimi <b>₺</b>', 'good');
        await R.pickUp(car, [el], 'Kiralık arabaya bin <b>[F]</b>, Elena\'nın yanına yanaş');
        G.ui.toast('🌧 Karadeniz Sahil Yolu: Yağmurda yol kaygan, dikkatli sür.');
        await goTo(R, G, G.world.L.meydan.x, G.world.L.meydan.z - 42, '<b>Meydan</b>\'a (Atatürk Alanı) git — sahil yolundan batıya, sonra yukarı', 9);
        await R.waitUntil(() => car.speed < 2); dropAll(R, car); R.despawn(el);
      } },
    { id: 'ch6_m02_hasan_amca', title: 'Meydan\'da Çay',
      setup: (R, G) => { prep(R, G, { ch: 6, time: 16.1, rain: 0.25, player: { x: 40, z: -118 } }); },
      async run(R, G, S) {
        const L = G.world.L; const c = L.cayBahcesi;
        const el = npc(R, 'Elena', ELENA, c.x - 2, c.z - 3, { female: true }); el.ai = follow(G, el);
        const ha = npc(R, 'Hasan Amca', HASAN, c.x, c.z + 1); ha.state = 'sit'; S.hasan = ha;
        await goTo(R, G, c.x, c.z - 1.5, '<b>Meydan Çay Bahçesi</b>\'nde Hasan Amca\'yı bul', 3.5);
        await G.ui.cinematic({ image: IMG('ch6_02_meydan_cay.jpg'), title: 'Bölüm 6 · Görev 2 — Hasan Amca', mood: 'autumn', lines: [
          ['Hasan Amca', 'Ha geldunuz mi uşağum! Otur otur, çay söyledum. Bu yağmurda çaysuz durulmaz.'],
          ['Jack', 'Teşekkürler… Hasan Amca. Ev için çok teşekkür ederiz.'],
          ['Hasan Amca', 'Ula ne teşekkürü! Amerikalı gelin ile damat benum evume geleyi, mahalle üç gündür bunu konuşayi!'],
          ['Elena', '(Jack\'e fısıldar) "Damat" sensin, değil mi?'],
          ['Hasan Amca', 'Ev Boztepe\'de. Bayır biraz diktur, araba ile çıkarken gazı esirgeme. İnerken de frene asıl, yoksa denize kadar gidersun!'],
        ] });
        G.audio.pickup(); G.player.hp = 100; G.ui.toast('☕ İlk Trabzon çayı — "Bi daha?" diye soracaklar, alışacaksın.', 'good');
        ha.state = 'idle'; ha.ai = follow(G, ha, 3.4);
        const car = S.car && G.vehicles.includes(S.car) ? S.car : R.car({ kind: 'hatch', color: '#8e2f3a', x: 60, z: -134, a: Math.PI / 2 }); S.car = car;
        await R.pickUp(car, [el, ha], 'Arabaya bin, Hasan Amca ve Elena\'yı al');
        G.ui.toast('⛰ <b>BAYIR</b>: Yokuşta araç geri kayar — gaz ver. Park ederken el freni <b>[Space]</b>.', 'good');
        await goTo(R, G, L.jackHomeTz.x, L.jackHomeTz.z - 6, 'Boztepe\'deki eve çık (güneye, yokuş yukarı)', 9);
        await R.waitUntil(() => car.speed < 2); dropAll(R, car); ha.ai = stand(ha); el.ai = stand(el);
        await G.ui.lines([['Hasan Amca', 'Ha bu ev benum babamdan kaldi. Kapısı gıcırdar, damı bazen damlar. Ama manzarasi… bak!'], ['Elena', 'Jack… bütün şehir ayaklarımızın altında. Deniz, minareler, sis…'], ['Jack', '(içinden) Boston\'da her şey hızlıydı. Burada şehir bile yavaş nefes alıyor.'], ['Hasan Amca', 'Cuma günü namaza gideyruk, istersen sen de gel uşağum. Gelmezsen de çay ocağında beklersun, gönül koymam.']]);
        G.story.memories ||= []; G.remember('🏠 Boztepe\'deki ahşap ev — Hasan Amca\'nın babasından kalma');
      } },
    { id: 'ch6_m03_uzun_sokak', title: 'Uzun Sokak',
      setup: (R, G) => { prep(R, G, { ch: 6, time: 11.5, rain: 0, day: 4, forcePos: true, player: { x: -29, z: -80 } }); },
      async run(R, G, S) {
        const L = G.world.L; await G.ui.fade(2, 'Ertesi gün — Uzun Sokak<br><small>Elena şehri çizmek istiyor. Jack\'in görevi: ona rehberlik etmek (ve kuymak bulmak).</small>');
        const el = npc(R, 'Elena', ELENA, G.player.x - 2, G.player.z, { female: true }); el.ai = follow(G, el);
        const stops = [[-38.5, -77, 'Vakfıkebir ekmeği aldın — "Taze, sıcak, kokusuna bak!"'], [-55, -77, 'Kemençe atölyesinde usta bir parça çaldı. Elena ağzı açık dinledi.'], [-104.5, -77, 'Kuymakçıda kuymak yediniz. Elena: "Bu… peynirli bir mucize."'], [-121, -77, 'Trabzonspor Store: bordo-mavi bir atkı aldın (₺450).']];
        for (const [x, z, t] of stops) { await goTo(R, G, x, z, 'Uzun Sokak\'ta dükkânları gez (' + (stops.findIndex(s => s[0] === x) + 1) + '/4)', 3.5); G.audio.pickup(); G.ui.toast(t, 'good'); if (x === -70) G.audio.kemence(); }
        G.money -= 450; G.remember('🧣 Bordo-mavi atkı — Uzun Sokak');
        await G.ui.lines([['Esnaf', 'Ula Amerikalı uşak! Atkıyı taktun, artuk bizdensun. Pazar maça gel, Papara Park\'ta!'], ['Elena', 'Herkes çok sıcak. Boston\'da bir yıl oturdum, komşumun adını bilmiyordum.'], ['Jack', 'Hasan Amca dün balıkçı bir arkadaşından bahsetti. Faroz\'da. Sabah hamsi çıkarıyorlarmış.'], ['Elena', 'Git o zaman. Ben de bu sokağı çizeceğim. Akşam Boztepe\'de buluşuruz.']]);
      } },
    { id: 'ch6_m04_ilk_cuma', title: 'İlk Cuma',
      setup: (R, G) => { prep(R, G, { ch: 6, time: 12.1, rain: 0.1, day: 5, forcePos: true, player: { x: -80, z: 6 } }); },
      async run(R, G, S) {
        const m = G.world.mosques.find(q => q.name.includes('Fatih'));
        await G.ui.fade(2, 'Cuma — Öğle vakti<br><small>Ortahisar Fatih Büyük Camii. Eskiden bir Bizans kilisesiymiş; yüzyıllardır şehrin kalbinde.</small>');
        const ha = npc(R, 'Hasan Amca', HASAN, m.door.x + 2, m.door.z - 3);
        await goTo(R, G, m.door.x + 1, m.door.z - 2.5, 'Cami avlusunda <b>Hasan Amca</b> ile buluş', 3.5);
        G.audio.ezan();
        await G.ui.lines([['Hasan Amca', 'Ezan okunayi. Ben içeri gireyrum uşağum. Sen ne yapacaksun?']]);
        const c = await G.ui.choice('Hasan Amca seni namaza davet ediyor.', ['Onunla birlikte abdest al ve namaza gir', 'Avlunun çay ocağında onu bekle']);
        if (c === 0) { ha.ai = stand(ha); R.despawn(ha); await G.tz.pray(m); G.decide('tzFriday', 'pray'); }
        else { G.player.pose = null; await G.ui.fade(2.4, 'Jack avlu kenarındaki çay ocağına oturdu.<br><small>Cemaatin sessizliği, güvercin kanatları, uzaktan deniz…</small>'); G.decide('tzFriday', 'wait'); G.player.hp = 100; R.despawn(ha); }
        await G.ui.cinematic({ image: IMG('ch6_03_first_friday.jpg'), title: 'Bölüm 6 · Görev 4 — İlk Cuma', mood: 'autumn', lines: [
          ['Hasan Amca', c === 0 ? 'Allah kabul etsun uşağum. Yanumda durdun, ne güzel ettun.' : 'Seni bekletmedum değil mi? Çaycı sana iki çay vermiş, haberum var!'],
          ['Jack', 'Buranın sessizliği… Boston\'da hiçbir yerde böyle bir sessizlik bulamadım.'],
          ['Hasan Amca', 'Sessizlik iyidur. Ama Faroz\'da işler sessiz değil. Kemal Reis\'in limanına birileri dadanmış. Bir uğra, bir göz at.'],
        ] });
      } },
  ],
  async onComplete(R, G) { await G.ui.chapterCard(6, 'Tamamlandı', 'Jack, yağmurlu bir şehirde ilk kez "misafir" değil, "komşu" olduğunu hissetti.'); G.story.chapter = 7; G.save({ chapter: 7, mission: 0 }); R.cleanup([]); G.queueChapter?.(7); },
};

// =====================================================================================================  BÖLÜM 7
export const chapter7 = {
  num: 7, title: 'Faroz\'un Balıkçıları', sub: 'Sabahın beşinde hamsi, öğlen haraç, akşam bir bölgenin hesabı.',
  missions: [
    { id: 'ch7_m01_hamsi', title: 'Hamsi Sabahı',
      setup: (R, G) => { prep(R, G, { ch: 7, time: 5.6, rain: 0.2, day: 6, forcePos: true, player: { x: -150, z: -236 } }); G.tz.owner.faroz = 'yali'; },
      async run(R, G, S) {
        const L = G.world.L; const f = L.faroz;
        await G.ui.fade(2.4, 'Cumartesi, 05:30 — Faroz (Yalı) Balıkçı Limanı');
        const ke = npc(R, 'Kemal Reis', KEMAL, f.x - 4, f.z - 3), ze = npc(R, 'Zeynep', ZEYNEP, f.x - 1, f.z + 2, { female: true }), yu = npc(R, 'Yusuf', YUSUF, f.x + 3, f.z); S.fam = [ke, ze, yu];
        await goTo(R, G, f.x - 4, f.z, 'Limanda <b>Kemal Reis</b>\'i bul', 3.5);
        await G.ui.cinematic({ image: IMG('ch7_01_hamsi_dawn.jpg'), title: 'Bölüm 7 · Görev 1 — Hamsi Sabahı', mood: 'rain', lines: [
          ['Kemal Reis', 'Hasan\'un Amerikalısi sen misun? Gel bakayum. Ellerun yumuşak, ama gözlerun sağlam.'],
          ['Zeynep', 'Babam herkese böyle der. Ben Zeynep, tezgâhı ben çeviriyorum. Bu da kardeşim Yusuf — işten kaçmakta usta.'],
          ['Yusuf', 'Kaçmıyorum abla! Antrenman yapıyorum. Bordo-mavi forma bir gün benim olacak!'],
          ['Kemal Reis', 'Bugün hamsi bol. Lokantalara üç kasa gidecek. Kamyonet orada. Hadi uşağum, bakalım Boston\'da araba sürmeyi öğrenmiş misun.'],
        ] });
        const pk = R.car({ kind: 'pickup', color: '#d9d4c7', x: f.x + 8, z: -231, a: Math.PI / 2 }); S.pk = pk;
        await R.waitUntil(() => G.playerCar === pk || G.ui.skipAll); if (G.ui.skipAll && G.playerCar !== pk) G.enterVehicle(pk);
        const dests = [[-130, -131], [10, -131], [90, -9]];
        for (let i = 0; i < dests.length; i++) { const [x, z] = dests[i]; await goTo(R, G, x, z, `🐟 Hamsi kasasını lokantaya götür (${i + 1}/3)`, 8); await R.waitUntil(() => pk.speed < 3); G.audio.pickup(); G.ui.toast(['"Hamsi tava yapacağuk, sağolasun!"', '"Ula bu Amerikalı hamsici mi oldi?"', '"Kemal Reis\'e selam söyle, parası akşama."'][i], 'good'); }
        await goTo(R, G, f.x + 8, -231, 'Limana dön', 8); await R.waitUntil(() => pk.speed < 2); G.exitVehicle(); G.money += 600;
        G.ui.toast('+₺600 — Kemal Reis: "Fena değul. Yarın da gel."', 'good');
      } },
    { id: 'ch7_m02_harac', title: 'Haraç',
      setup: (R, G) => { prep(R, G, { ch: 7, time: 12.6, rain: 0, day: 6, player: { x: -95, z: -232 } }); G.tz.owner.faroz = 'yali'; },
      async run(R, G, S) {
        const L = G.world.L, b = L.balikPazari;
        const ze = npc(R, 'Zeynep', ZEYNEP, b.x, b.z - 0.5, { female: true }); const thugs = [0, 1, 2].map(k => { const q = R.spawn({ role: 'story', look: { skin: '#e0b898', hair: '#1a1a1a', shirt: '#1e3a5a', pants: '#1a1a1e', shirtKind: 'jacket', beard: k === 0 }, x: b.x - 2 + k * 2, z: b.z + 3 }); q.noTalk = true; q.ai = stand(q, 0); return q; });
        await goTo(R, G, b.x, b.z + 8, 'Balık pazarında bir gürültü var — <b>Zeynep\'in tezgâhına</b> git', 4);
        await G.ui.lines([['Yalı Kurtları', 'Bu tezgâh da bizum sokakta, kızum. Her hafta "gönüllü" katkı. Bilirsun.'], ['Zeynep', 'Babam bu limanda kırk yıldır balık tutuyor. Siz daha doğmamıştınız!'], ['Yalı Kurtları', 'Kara Selim abi tarihi sevmez. Parayı sever.'], ['Jack', '(araya girer) Sorun ne beyler?']]);
        const c = await G.ui.choice('Yalı Kurtları Zeynep\'ten haraç istiyor.', ['Sakin konuş: "Bugün gidin, Kemal Reis\'le ben konuşurum." (Arabulucu)', 'Yumruğunu sık: "Tezgâhtan uzak durun." (Kavga)']);
        if (c === 0) {
          G.story.peaceRep += 4; G.decide('tzHarac', 'talk');
          await G.ui.lines([['Yalı Kurtları', 'Amerikalı konuşkanmış. Peki. Ama Kara Selim abi seni duyacak.'], ['Zeynep', '(şaşkın) Gittiler… Sen ne söyledin onlara öyle?'], ['Jack', 'Boston\'da bir şey öğrendim: Bazen birinin yüzüne bakıp "yeter" demek yeter. Bazen yetmez.']]);
          for (const q of thugs) { q.ai = (dt) => q.move(-1, -0.2, 3, dt); } await R.wait(2.5); for (const q of thugs) R.despawn(q);
        } else {
          G.story.streetRep += 4; G.decide('tzHarac', 'fight');
          const foes = thugs.map(q => { const p = { x: q.x, z: q.z }; R.despawn(q); return tzGang(R, G, 'yali', p.x, p.z, 'faroz', { nonLethal: true }); });
          G.ui.setObjective('Yalı Kurtları\'nı tezgâhtan uzaklaştır'); R.failIf(() => G.player.dead, 'Jack yere serildi.');
          await R.waitUntil(() => allDown(foes)); G.ui.setObjective('');
          await G.ui.lines([['Yalı Kurtları', '(yerden kalkar) Bunu Selim abiye anlatacağuk… Bu iş burada bitmez!'], ['Zeynep', 'Jack… Teşekkürler. Ama şimdi her şey daha zor olacak.']]);
          for (const q of foes) R.despawn(q);
        }
        await G.ui.cinematic({ image: IMG('ch7_02_fish_market.jpg'), title: 'Bölüm 7 · Görev 2 — Haraç', mood: 'autumn', lines: [
          ['Kemal Reis', 'Duydum. Uşaklar senden bahsediyor. Selim\'in adamları kolay vazgeçmez.'],
          ['Jack', 'Polise gittiniz mi?'],
          ['Kemal Reis', 'Gittuk. Gelurler, giderler. Selim\'in adamları gene gelur. Bu limanun derdi denizden değil, karadan.'],
        ] });
      } },
    { id: 'ch7_m03_yusuf', title: 'Erdoğdu\'da Yusuf',
      setup: (R, G) => { prep(R, G, { ch: 7, time: 18.3, rain: 0.3, day: 0, forcePos: true, player: { x: -120, z: -236 } }); G.tz.owner.faroz = 'yali'; },
      async run(R, G, S) {
        await G.ui.lines([['Zeynep', '(telefonda, endişeli) Jack! Yusuf eve gelmedi. Erdoğdu\'daki çocuklarla — Tepe Uşakları\'yla — takılıyormuş. Ne olur bul onu!']]);
        const yx = -230, yz = 70; const yu = R.spawn({ name: 'Yusuf', look: YUSUF, role: 'story', x: yx, z: yz }); yu.noTalk = true; yu.ai = stand(yu); yu.blip = '#ffd36a';
        const pals = [0, 1].map(k => { const q = R.spawn({ role: 'story', look: { skin: '#e6c0a0', hair: '#3a2a1a', shirt: '#5a4a1e', pants: '#2a2a2a', shirtKind: 'hoodie' }, x: yx + 2 + k * 2, z: yz + 1 }); q.noTalk = true; q.ai = stand(q); return q; });
        await goTo(R, G, yx, yz - 8, '<b>Erdoğdu</b>\'ya git, Yusuf\'u bul (KTÜ yakınları, batı yamaç)', 12);
        await G.ui.lines([['Tepe Uşakları', 'Ula bu kimdur? Faroz\'un Amerikalısi!'], ['Yusuf', 'Abi… Ne işin var burada? Bunlar benim arkadaşlarım!'], ['Jack', 'Ablan seni arıyor, Yusuf. Hadi eve.']]);
        const wps = [[-260, 140], [-200, 210], [-270, 20], [-200, -30]]; let wi = 0;
        yu.ai = (dt) => { const [x, z] = wps[wi]; if (Math.hypot(yu.x - x, yu.z - z) < 3) wi = (wi + 1) % wps.length; yu.move(x - yu.x, z - yu.z, 6.0, dt); };
        for (const q of pals) { q.ai = (dt) => q.move(1, 0.4, 5, dt); }
        G.ui.setObjective('Yusuf kaçıyor! <b>Yakala</b> (yaya, yanına kadar koş)'); R.failIf(() => Math.hypot(G.player.x - yu.x, G.player.z - yu.z) > 140, 'Yusuf\'u kaybettin.');
        await R.waitUntil(() => Math.hypot(G.player.x - yu.x, G.player.z - yu.z) < 2.2 && !G.playerCar || G.ui.skipAll); R.failIfs = [];
        for (const q of pals) R.despawn(q); yu.ai = stand(yu);
        await G.ui.lines([['Yusuf', '(nefes nefese) Tamam! Tamam… Abi, onlar bana iş verecekti. Para. Babam her sabah denize çıkıyor, yetmiyor.'], ['Jack', 'Ben de senin yaşında "kolay para" dedim. Bedelini ödedim. Bana güven.'], ['Yusuf', '…Ablama söyleme. Lütfen.']]);
        yu.ai = follow(G, yu);
        await goTo(R, G, -120, -236, 'Yusuf\'u Faroz\'a, evine götür', 8);
        R.despawn(yu); G.story.peaceRep += 2;
      } },
    { id: 'ch7_m04_ilk_bolge', title: 'Limanın Hesabı',
      setup: (R, G) => { prep(R, G, { ch: 7, time: 21.2, rain: 0.5, day: 1, forcePos: true, player: { x: -120, z: -236 } }); G.tz.owner.faroz = 'yali'; },
      async run(R, G, S) {
        await G.ui.fade(2.2, 'Pazartesi gecesi<br><small>Kemal Reis\'in ağları kesilmiş, teknesinin halatları çözülmüş. Selim\'in mesajı açık.</small>');
        const ke = npc(R, 'Kemal Reis', KEMAL, -118, -238);
        await G.ui.lines([['Kemal Reis', 'Kırk yıl… Kırk yılda ilk defa korktum uşağum. Kendum için değil, çocuklar için.'], ['Yusuf', '(ağabey gibi gelir) Abi, ben de varum. Faroz\'un çocukları da var. Selim\'in adamlarını bu limandan atalum!'], ['Jack', '(içinden) Boston\'da Vince\'e karşı tek başımaydım. Burada bir mahalle var.']]);
        R.despawn(ke);
        G.owned.bat = true; G.ui.toast('🏏 Beyzbol sopası: <b>[2]</b> — kimseyi öldürmeden, sadece kovmak için.', 'good');
        const crew = [YUSUF, { ...YUSUF, shirt: '#4aa3d9' }].map((lk, k) => { const c = R.spawn({ name: k ? 'Balıkçı Ahmet' : 'Yusuf', look: lk, role: 'crew', x: G.player.x + 2 + k, z: G.player.z + 1, hp: 120, weapon: k ? 'bat' : 'fists' }); c.noTalk = true; c.ai = (dt) => G.tz.crewAI(c, dt); c.blip = '#7bd389'; return c; });
        G.tz.crew = crew; G.ui.toast('👥 Ekip: Yusuf ve Balıkçı Ahmet seninle. <b>[G]</b> ile ekip kurup dağıtabilirsin.', 'good');
        const zc = G.tz.zoneCenter('faroz'); await goTo(R, G, zc.x, zc.z, 'Yalı Kurtları\'nın toplandığı <b>Faroz meydanına</b> git', 6);
        G.tz.startWar('faroz'); R.failIf(() => G.player.dead, 'Jack yere serildi.');
        await R.waitUntil(() => !G.tz.war || (G.ui.skipAll && (G.tz.owner.faroz = 'jack'))); R.failIfs = [];
        if (G.tz.owner.faroz !== 'jack') { R.failIf(() => true, 'Bölge savaşı kaybedildi — Faroz\'a geri dön.'); await R.wait(0.1); }
        G.tz.crew = []; for (const c of crew) R.despawn(c);
        await G.ui.cinematic({ image: IMG('ch7_03_harbor_together.jpg'), title: 'Bölüm 7 · Görev 4 — Limanın Hesabı', mood: 'rain', lines: [
          ['Kemal Reis', '(sabah, tekneler denize açılırken) Ha bu sabah deniz başka kokayi. Korkusuz.'],
          ['Zeynep', 'Faroz bizim. Ama Selim tek değil. Erdoğdu\'da Tepe Uşakları var, Dursun\'un çocukları. Onlar da Yusuf\'u istiyor.'],
          ['Jack', 'O zaman bir sonraki hamleyi akıllıca yapacağız.'],
        ] });
        G.remember('⚓ Faroz limanı — Kemal Reis\'in tekneleri yeniden denizde');
      } },
  ],
  async onComplete(R, G) { await G.ui.chapterCard(7, 'Tamamlandı', 'Faroz artık Jack\'in koruduğu bölge. Haritada yeşil. Ama kimin bölgesi olduğu, kimin evi olduğundan önemli değil.'); G.story.chapter = 8; G.save({ chapter: 8, mission: 0 }); R.cleanup([]); G.queueChapter?.(8); },
};

// =====================================================================================================  BÖLÜM 8
export const chapter8 = {
  num: 8, title: 'Bordo-Mavi', sub: 'Pazar günü bütün şehir tek bir renge boyanır. Bir maç, bir kavga ve bir karar.',
  missions: [
    { id: 'ch8_m01_mac', title: 'Papara Park',
      setup: (R, G) => { prep(R, G, { ch: 8, time: 15.4, rain: 0.1, day: 0, forcePos: true, player: { x: -125, z: -236 } }); G.tz.owner.faroz = 'jack'; },
      async run(R, G, S) {
        const L = G.world.L; await G.ui.fade(2, 'Pazar — Maç Günü<br><small>Yusuf iki bilet bulmuş. "Abi, Papara Park\'a gitmeden Trabzonlu olamazsun!"</small>');
        const yu = npc(R, 'Yusuf', YUSUF, G.player.x + 2, G.player.z); const car = R.car({ kind: 'hatch', color: '#8e2f3a', x: -108, z: -230, a: Math.PI / 2 });
        await R.pickUp(car, [yu], 'Arabaya bin, Yusuf\'u al');
        G.ui.toast('🚗 Sahil yolu taraftar trafiği: korna, atkılar, bayraklar…');
        await goTo(R, G, L.papara.x + 20, L.papara.z + 8, '<b>Papara Park</b>\'a git (Akyazı, batı — sahil yolu)', 12);
        await R.waitUntil(() => car.speed < 2); dropAll(R, car); R.despawn(yu);
        await G.ui.cinematic({ image: IMG('ch8_01_papara_park.jpg'), title: 'Bölüm 8 · Görev 1 — Bordo-Mavi', mood: 'autumn', lines: [
          ['Yusuf', 'Bak abi, bak! Kırk bin kişi tek ses! Bu tribünde ağlamayan Trabzonlu değildur!'],
          ['Jack', '(içinden) Boston\'da deplasman otobüslerinde öğrendim: Kalabalığın içinde yalnızlık kaybolur.'],
        ] });
        const res = await G.tz.watchMatch({ opp: 'Marmara Kartalları', script: [2, 1] });
        G.remember(`⚽ Papara Park — Trabzonspor ${res.hs}–${res.as} Marmara Kartalları (Yusuf ile)`);
      } },
    { id: 'ch8_m02_erdogdu_gerilim', title: 'Maç Sonrası',
      setup: (R, G) => { prep(R, G, { ch: 8, time: 19.4, rain: 0.2, day: 0, forcePos: true, player: { x: -265, z: -12 } }); },
      async run(R, G, S) {
        await G.ui.lines([['Zeynep', '(telefon) Jack! Yusuf maçtan sonra Erdoğdu\'ya gitmiş, Dursun\'un çocukları onu sıkıştırmış! KTÜ yokuşunun orada!']]);
        const yx = -215, yz = 95; const yu = npc(R, 'Yusuf', YUSUF, yx, yz); yu.blip = '#ffd36a';
        const foes = [0, 1, 2, 3, 4].map(k => { const q = tzGang(R, G, 'tepe', yx - 6 + k * 3, yz + 6, 'erdogdu', { nonLethal: true }); q.ai = stand(q, Math.PI); return q; });
        await goTo(R, G, yx, yz - 5, 'Erdoğdu\'ya git — <b>Yusuf</b>\'u kurtar', 9);
        for (const q of foes) { q.ai = null; q.target = G.player; }
        G.ui.setObjective('Tepe Uşakları\'nı dağıt'); R.failIf(() => G.player.dead, 'Jack yere serildi.');
        await R.waitUntil(() => allDown(foes) || G.ui.skipAll); R.failIfs = [];
        const du = npc(R, 'Dursun', DURSUN, yx + 8, yz + 10, { a: Math.PI });
        await G.ui.cinematic({ image: IMG('ch8_02_dursun.jpg'), title: 'Bölüm 8 · Görev 2 — Dursun', mood: 'rain', lines: [
          ['Dursun', 'Faroz\'u Selim\'den aldun diye Erdoğdu\'yu da alırsun mi sandun Amerikalı?'],
          ['Jack', 'Ben kimsenin mahallesini almaya gelmedim. Yusuf on yedi yaşında. Ona dokunmayın.'],
          ['Dursun', 'Bu şehirde herkes bir yere aittur. Sen nereye aitsun? Bir gün Boston\'a dönersun, biz burada kalurik.'],
          ['Jack', '(içinden) …Haklı mı?'],
        ] });
        R.despawn(du); for (const q of foes) R.despawn(q); yu.ai = follow(G, yu);
        await goTo(R, G, -120, -236, 'Yusuf\'u eve, Faroz\'a götür', 8); R.despawn(yu);
      } },
    { id: 'ch8_m03_karar', title: 'Boston İkilemi',
      setup: (R, G) => { prep(R, G, { ch: 8, time: 20.6, rain: 0, day: 1, forcePos: true, player: { x: 132, z: 310 } }); },
      async run(R, G, S) {
        const L = G.world.L, B = L.boztepe; const el = npc(R, 'Elena', ELENA, B.x + 2, B.z, { female: true }); el.state = 'sit';
        await goTo(R, G, B.x, B.z - 1, '<b>Boztepe Seyir Terası</b>\'nda Elena ile buluş', 4);
        await G.ui.cinematic({ image: IMG('ch8_03_boztepe_night.jpg'), title: 'Bölüm 8 · Görev 3 — Boston İkilemi', mood: 'sunset_romantic', lines: [
          ['Elena', 'Boston\'daki büro aradı. Projeyi çok beğenmişler. Bahar\'da dönmemi istiyorlar.'],
          ['Jack', 'Ve sen… ne istiyorsun?'],
          ['Elena', 'Yayla evlerini görmeden gitmek istemiyorum. Ama sen? Her akşam Faroz\'dan yorgun dönüyorsun. Gözlerinde Boston\'daki o eski bakış var.'],
          ['Jack', 'Kemal Reis "Mahalleyi sen topla" diyor. Dursun "Sen buraya ait değilsin" diyor. İkisi de beni bir yere çekiyor.'],
          ['Elena', 'Bir yere ait olmak için oranın sahibi olman gerekmiyor, Jack.'],
        ] });
        const c = await G.ui.choice('Trabzon\'daki çete gerilimi için yolunu seç (Final buna göre şekillenecek):', ['ARABULUCU — Selim ile Dursun\'u Boztepe\'de aynı çay masasına oturt', 'LİDER — Erdoğdu\'yu da al, iki mahalleyi de ekibinle koru']);
        G.decide('tzPath', c === 0 ? 'arabulucu' : 'lider'); if (c === 0) G.story.peaceRep += 6; else G.story.streetRep += 6;
        await G.ui.lines([['Elena', c === 0 ? 'Bu, tanıdığım Jack. Kavga etmeden kazanmayı deneyen.' : 'Peki. Ama söz ver: Kimse ölmeyecek. Ve ben yaylaya gitmeden bitecek.'], ['Jack', c === 0 ? 'Hasan Amca\'nın çayı, Boston\'daki bütün silahlardan daha güçlü olabilir.' : 'Söz.']]);
        R.despawn(el);
      } },
    { id: 'ch8_m04_yol', title: 'Seçilen Yol',
      setup: (R, G) => { prep(R, G, { ch: 8, time: 13, rain: 0.2, day: 3, forcePos: true, player: { x: -120, z: -130 } }); G.tz.owner.faroz = 'jack'; if (path(G) === 'lider') G.tz.owner.erdogdu = 'tepe'; },
      async run(R, G, S) {
        const L = G.world.L;
        if (path(G) === 'lider') {
          const crew = [YUSUF, { ...YUSUF, shirt: '#4aa3d9' }, { ...KEMAL, shirt: '#3a5a3a' }].map((lk, k) => { const c = R.spawn({ name: ['Yusuf', 'Balıkçı Ahmet', 'Reis\'in yeğeni'][k], look: lk, role: 'crew', x: G.player.x + 2 + k, z: G.player.z + 1, hp: 130, weapon: k ? 'bat' : 'fists' }); c.noTalk = true; c.ai = (dt) => G.tz.crewAI(c, dt); c.blip = '#7bd389'; return c; });
          G.tz.crew = crew; const zc = G.tz.zoneCenter('erdogdu');
          await goTo(R, G, zc.x, zc.z, 'Ekibinle <b>Erdoğdu</b>\'ya çık — Tepe Uşakları\'na meydan oku', 7);
          G.tz.startWar('erdogdu'); R.failIf(() => G.player.dead, 'Jack yere serildi.');
          await R.waitUntil(() => !G.tz.war || (G.ui.skipAll && (G.tz.owner.erdogdu = 'jack'))); R.failIfs = [];
          G.tz.crew = []; for (const c of crew) R.despawn(c);
          await G.ui.lines([['Yusuf', 'Erdoğdu da bizum abi! Haritaya bak, her yer yeşil!'], ['Jack', '(içinden) Yeşil… Ama Dursun\'un gözlerindeki o bakış. Boston\'da Vince\'in gözlerinde de görmüştüm.']]);
        } else {
          const ha = npc(R, 'Hasan Amca', HASAN, -112, -128); const car = R.car({ kind: 'hatch', color: '#8e2f3a', x: -100, z: -134, a: Math.PI / 2 });
          await goTo(R, G, -112, -126, 'Hasan Amca ile konuş', 3);
          await G.ui.lines([['Hasan Amca', 'Selim\'un babası ile Dursun\'un babası benum askerlik arkadaşumdur. Çocuklar unutmuş, ben unutmadum. Götür beni, ikisini de ben çağırırum.']]);
          await R.pickUp(car, [ha], 'Hasan Amca\'yı arabaya al');
          await goTo(R, G, -215, 40, 'Önce <b>Erdoğdu</b> — Dursun\'u davet et', 10); await R.waitUntil(() => car.speed < 2);
          await G.ui.lines([['Hasan Amca', '(camdan) Dursun! Babanun selamı var. Yarın Boztepe\'de çay. Gelmezsen babana söylerum!'], ['Dursun', '…Hasan Emmi. Peki. Gelurum.']]);
          await goTo(R, G, -80, -140, 'Sonra <b>Faroz</b>\'un üst sokakları — Kara Selim', 10); await R.waitUntil(() => car.speed < 2);
          await G.ui.lines([['Kara Selim', 'Hasan Emmi… Amerikalı ile mi geldun?'], ['Hasan Amca', 'Amerikalı benum misafirumdur. Sen de benum çocuğumsun. Yarın Boztepe, çay. Kavga yok.'], ['Kara Selim', '(uzun bir sessizlik) …Senun hatırun için.']]);
          await goTo(R, G, L.boztepe.x, L.boztepe.z - 6, 'Hasan Amca\'yı <b>Boztepe</b>\'ye götür', 10); await R.waitUntil(() => car.speed < 2); dropAll(R, car);
          const se = npc(R, 'Kara Selim', SELIM, L.boztepe.x - 4, L.boztepe.z + 2), du = npc(R, 'Dursun', DURSUN, L.boztepe.x + 4, L.boztepe.z + 2); se.state = du.state = 'sit'; ha.ai = stand(ha);
          await G.ui.lines([['Hasan Amca', 'İkunuz da oturun. Çay soğumasun.'], ['Dursun', 'Yusuf\'a dokunmayacağuk. Ama Erdoğdu\'nun gençleri iş istiyor, Emmi.'], ['Jack', 'Limanda iş var. Kemal Reis el ister. Hamsi bekler mi?'], ['Kara Selim', '…Haraç biter. Ama bu ateşkes, barış değil Amerikalı.'], ['Hasan Amca', 'Ateşkes de bir başlangıçtur. Hadi, bir çay daha!']]);
          G.tz.owner.erdogdu = null; G.tz.owner.faroz = null; G.story.peaceRep += 8; R.despawn(se); R.despawn(du); R.despawn(ha);
          G.ui.banner('ATEŞKES', '#9fd4f5', 'Faroz ve Erdoğdu\'da haraç bitti');
        }
      } },
  ],
  async onComplete(R, G) { await G.ui.chapterCard(8, 'Tamamlandı', path(G) === 'lider' ? 'İki mahalle Jack\'in ekibinin. Ama Elena\'nın sözü kulağında: "Yaylaya gitmeden bitecek."' : 'Bir çay masası, iki eski düşman. Şehir biraz daha sessiz uyudu.'); G.story.chapter = 9; G.save({ chapter: 9, mission: 0 }); R.cleanup([]); G.queueChapter?.(9); },
};

// =====================================================================================================  BÖLÜM 9
async function horon(R, G, dancers) {
  G.audio.kemence(0.07); setTimeout(() => G.audio.kemence(0.07), 11600);
  let beat = 0, hit = false, score = 0, t = 0; const N = 16, P = 0.72; G.player.pose = 'horon'; for (const d of dancers) d.pose = 'horon';
  G.ui.toast('🎻 HORON: Çubuk sağa dolunca <b>[E]</b> — ritmi tuttur!', 'good');
  await R.waitUntil(() => {
    if (G.ui.skipAll) { score = N; return true; }
    t += R.dt || 1 / 60; const v = (t % P) / P; const b = Math.floor(t / P);
    if (b !== beat) { if (!hit) G.ui.toast('…ritim kaçtı', 'bad'); beat = b; hit = false; }
    G.ui.meter(v, `HORON ${score}/${N} — [E]`);
    if (G.input.hit('e') && !hit) { hit = true; if (v > 0.68) { score++; G.audio.hit(); for (const d of dancers) d.say?.(['Hey!', 'Ha gayret!', 'Ula ula!'][(Math.random() * 3) | 0], 0.8); } }
    return beat >= N;
  });
  G.ui.meter(null); G.player.pose = null; for (const d of dancers) d.pose = null; return score / N;
}
export const chapter9 = {
  num: 9, title: 'Yayla Yolu', sub: 'Sisli virajlar, kemençe sesi, fındık kokusu. Ve bir düğün.',
  missions: [
    { id: 'ch9_m01_sisli_yol', title: 'Sisli Virajlar',
      setup: (R, G) => { prep(R, G, { ch: 9, time: 9.5, rain: 0.15, day: 5, forcePos: true, player: { x: -140, z: 290 } }); },
      async run(R, G, S) {
        await G.ui.fade(2.6, 'Ağustos — Yayla zamanı<br><small>Hasan Amca\'nın torunu evleniyor. Bütün mahalle yaylaya çıkıyor.</small>');
        const L = G.world.L; const car = R.car({ kind: 'suv', color: '#3f5a3a', x: -132, z: 296, a: Math.PI });
        const el = npc(R, 'Elena', ELENA, -136, 286, { female: true }), ha = npc(R, 'Hasan Amca', HASAN, -144, 286);
        await R.pickUp(car, [el, ha], 'Arazi aracına bin, Elena ve Hasan Amca\'yı al');
        await goTo(R, G, L.yaylaExit.x, L.yaylaExit.z - 4, '<b>Maçka / Yayla Yolu</b>\'na çık (güney)', 10);
        await G.ui.fade(1.6, 'Maçka üzerinden… yukarı, daha yukarı.');
        G.loadWorld('yayla'); G.setTime(10.5); G.setRain(0.2, true); const Y = G.world.L;
        const car2 = R.car({ kind: 'suv', color: '#3f5a3a', x: 0, z: -318, a: Math.PI }); dropAll(R, car); R.despawn(el); R.despawn(ha); S.el = R.spawn({ name: 'Elena', look: ELENA, role: 'story', female: true, x: 0, z: -318 }); S.ha = R.spawn({ name: 'Hasan Amca', look: HASAN, role: 'story', x: 0, z: -318 }); S.el.noTalk = S.ha.noTalk = true; R.board(S.el, car2); R.board(S.ha, car2); G.player.x = 0; G.player.z = -315; G.enterVehicle(car2);
        await G.ui.cinematic({ image: IMG('ch9_01_foggy_road.jpg'), title: 'Bölüm 9 · Görev 1 — Sisli Virajlar', mood: 'rain', lines: [
          ['Hasan Amca', 'Sis bastı. Yavaş git uşağum, bu virajlarda acele eden yaylaya değil, dereye varır.'],
          ['Elena', '(camdan dışarı, büyülenmiş) Ağaçlar bulutun içinde kaybolup çıkıyor… Bunu çizmem lazım.'],
        ] });
        R.failIf(() => car2.exploded, 'Araç hurdaya döndü.');
        await goTo(R, G, Y.koy.x, Y.koy.z, 'Sisli serpantinden <b>Yayla Köyü</b>\'ne çık — yavaş ve dikkatli', 10); R.failIfs = [];
        await R.waitUntil(() => car2.speed < 2); dropAll(R, car2);
        await G.ui.lines([['Hasan Amca', 'Ha bu benum köyüm. Babamun, dedemun köyü. Hava başka, su başka. Nefes al uşağum, ciğerun bayram etsun!']]);
      } },
    { id: 'ch9_m02_dugun', title: 'Yayla Düğünü',
      setup: (R, G) => { prep(R, G, { ch: 9, world: 'yayla', time: 17.6, rain: 0, day: 6, police: false, forcePos: true, player: { x: -30, z: 280 } }); },
      async run(R, G, S) {
        const D = G.world.L.dugun; G.setTime(17.6);
        const el = npc(R, 'Elena', ELENA, D.x + 3, D.z - 6, { female: true }), ha = npc(R, 'Hasan Amca', HASAN, D.x - 3, D.z - 6);
        const dancers = []; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; const q = R.spawn({ role: 'story', look: { skin: ['#e0b898', '#dcae8a', '#ecc8a6'][k % 3], hair: ['#1a1a1a', '#3a2a1a', '#6a3a22'][k % 3], shirt: k % 2 ? '#1a1a1a' : '#8e2f3a', pants: '#1a1a1e', shirtKind: k % 2 ? 'jacket' : 'shirt' }, female: k % 3 === 0, x: D.x + Math.cos(a) * 6, z: D.z + Math.sin(a) * 6 }); q.noTalk = true; q.ai = stand(q, a + Math.PI); dancers.push(q); }
        await goTo(R, G, D.x, D.z - 7, '<b>Düğün alanına</b> git — kemençe çalıyor', 4);
        await G.ui.cinematic({ image: IMG('ch9_02_horon_wedding.jpg'), title: 'Bölüm 9 · Görev 2 — Yayla Düğünü', mood: 'bonfire', lines: [
          ['Hasan Amca', 'Horon başlayi! Amerikalı damat, gir halkaya! Kol kola, omuz omuza!'],
          ['Jack', 'Hasan Amca, ben dans edemem ki!'],
          ['Elena', '(gülerek iter) Boston\'da edemezdin. Burada kimse "edemem" diyeni dinlemez!'],
        ] });
        G.player.x = D.x; G.player.z = D.z - 6; const sc = await horon(R, G, dancers);
        G.story.choices.horon = Math.round(sc * 100);
        await G.ui.lines([[ 'Hasan Amca', sc > 0.7 ? 'Ula! Bu uşak Trabzonlu doğmuş da haberi yok! Maşallah!' : sc > 0.4 ? 'Fena değul! Bir iki düğün daha, tam olursun!' : 'Hehe… Ayakların Boston\'da kalmış ama gönlün burada, o yeter!' ], ['Kemal Reis', '(düğünden) Jack, gel bir dakka. Limanda kuzenum var, liman işletmesinde. Senin gibi araç bilen, insan bilen birini arayorlar. Kalıcı iş.'], ['Jack', 'Trabzon Limanı\'nda… iş mi?'], ['Elena', '(yanına gelir) Ben de haber vereyim: KTÜ\'de yüksek lisans danışmanım kabul etti. Tez: "Karadeniz Yayla Evlerinde Ahşap Gelenek." Burada kalabilirim, Jack.']]);
        G.story.choices.portJob = true; G.remember('🎻 Yayla düğünü — ilk horon');
        for (const q of dancers) R.despawn(q); R.despawn(el); R.despawn(ha);
      } },
    { id: 'ch9_m03_findik', title: 'Fındık Hasadı',
      setup: (R, G) => { prep(R, G, { ch: 9, world: 'yayla', time: 9.2, rain: 0, day: 0, police: false, forcePos: true, player: { x: 75, z: 185 } }); },
      async run(R, G, S) {
        const ha = npc(R, 'Hasan Amca', HASAN, 72, 190);
        await G.ui.lines([['Hasan Amca', 'Düğün bitti, iş başladı! Fındık beklemez uşağum. Serender\'in oradan başla, yere düşenleri topla.']]);
        R.despawn(ha); G.tz.startHarvest('findik'); const lv0 = G.tz.lvl.findik;
        R.failIf(() => !G.tz.job && G.tz.lvl.findik === lv0, 'Hasat yarım kaldı — tekrar dene.');
        await R.waitUntil(() => G.tz.lvl.findik > lv0 || G.ui.skipAll); R.failIfs = []; G.tz.endJob();
        await G.ui.lines([['Hasan Amca', 'Eline sağlık. Ha bu kese senun. Kışın kavurursun, Elena\'ya da yedurursun.']]);
        G.remember('🌰 Bir kese fındık — Hasan Amca\'nın bahçesinden');
      } },
    { id: 'ch9_m04_koy_evi', title: 'Köy Evini Onarmak',
      setup: (R, G) => { prep(R, G, { ch: 9, world: 'yayla', time: 15.5, rain: 0, day: 1, police: false, forcePos: true, player: { x: -15, z: 205 } }); },
      async run(R, G, S) {
        const Y = G.world.L, H = Y.koyEvi; const el = npc(R, 'Elena', ELENA, H.x + 3, H.z - 6, { female: true });
        await goTo(R, G, H.x, H.z - 7, 'Elena ile <b>eski köy evine</b> git', 4);
        await G.ui.lines([['Elena', 'Hasan Amca bu evi bize verdi Jack. "Restore edin, yaşatın" dedi. Tezim için mükemmel: kestane ahşap, taş temel, serender…'], ['Jack', 'Söyle, ne lazım?']]);
        const tasks = [[Y.serender.x, Y.serender.z, '🪵 Serender\'in yanından kestane tahtalarını al'], [Y.lake.x - 30, Y.lake.z - 10, '🪨 Dere kenarından temel taşlarını topla'], [Y.koy.x + 40, Y.koy.z + 40, '🧱 Köy camisinin yanındaki ustadan kiremitleri al']];
        for (const [x, z, t] of tasks) { await goTo(R, G, x, z, t, 4); G.audio.pickup(); G.ui.toast('Alındı ✔', 'good'); }
        await goTo(R, G, H.x, H.z - 7, 'Malzemeleri köy evine getir', 4);
        await G.ui.fade(2.6, 'Üç hafta sonra…<br><small>Çatı yeni, temel sağlam, pencerelerde ilk defa ışık.</small>');
        await G.ui.cinematic({ image: IMG('ch9_03_yayla_house.jpg'), title: 'Bölüm 9 · Görev 4 — Köy Evi', mood: 'sunset_warm', lines: [
          ['Elena', '(planlarını gösterir) Hiçbir çivi kullanmamışlar, Jack. Ahşap ahşaba geçmiş. Yüz elli yıl ayakta kalmış.'],
          ['Jack', 'Biz de öyle mi olacağız? Çivisiz, geçme geçme?'],
          ['Elena', '(güler) Sen bazen bir mimardan daha iyi konuşuyorsun.'],
        ] });
        G.remember('🏡 Restore edilen yayla evi — Elena\'nın tezi'); G.story.ownsYaylaHouse = true; R.despawn(el);
      } },
  ],
  async onComplete(R, G) { await G.ui.chapterCard(9, 'Tamamlandı', 'Liman işi, bir tez, bir köy evi. Boston uzakta kaldı; Trabzon "misafirlik" değil, "ev" olmaya başladı.'); G.story.chapter = 10; G.save({ chapter: 10, mission: 0 }); R.cleanup([]); G.queueChapter?.(10); },
};

// =====================================================================================================  BÖLÜM 10
export const chapter10 = {
  num: 10, title: 'Eve Dönüş', sub: 'Marcus geliyor. Şehir son bir kez sınıyor. Ve Boztepe\'de bir gün batımı.',
  missions: [
    { id: 'ch10_m01_marcus', title: 'Marcus Trabzon\'da',
      setup: (R, G) => { prep(R, G, { ch: 10, time: 13.2, rain: 0.2, day: 3, forcePos: true, player: { x: 540, z: -238 } }); },
      async run(R, G, S) {
        await G.ui.fade(2.4, 'Ekim — Havalimanı<br><small>Jack Trabzon Limanı\'nda çalışmaya başladı. Ve Oakridge\'den bir misafir geliyor.</small>');
        const L = G.world.L; const car = R.car({ kind: 'hatch', color: '#8e2f3a', x: 548, z: -246, a: -Math.PI / 2 });
        const ma = npc(R, 'Marcus', MARCUS, 556, -236);
        await R.pickUp(car, [ma], 'Havalimanında <b>Marcus</b>\'u al');
        await G.ui.lines([['Marcus', 'Jack! Oğlum! Uçaktan inerken pilot "sağdaki deniz, soldaki dağ" dedi, ikisi de bulut içindeydi!'], ['Jack', 'Hoş geldin Marcus. Sana bir şey yedirmem lazım: Akçaabat köfte.'], ['Marcus', 'Oakridge\'de garajda paslı bir motorla başladık, şimdi Karadeniz\'de köfte. Hayat garip, kardeşim.']]);
        await goTo(R, G, L.liman.x, L.liman.z + 14, 'Marcus\'a çalıştığın yeri göster: <b>Trabzon Limanı</b>', 10); await R.waitUntil(() => car.speed < 2);
        await G.ui.lines([['Marcus', '(vinçlere bakar) Bunları sen mi yönetiyorsun?'], ['Jack', 'Lojistik. Hangi gemi nereye, hangi kamyon ne zaman. Boston\'da öğrendiğim tek iyi şey: Sokakları bilmek.']]);
        await goTo(R, G, G.world.L.meydan.x, G.world.L.meydan.z - 42, 'Marcus\'u <b>Meydan</b>\'a götür — Hasan Amca bekliyor', 10); await R.waitUntil(() => car.speed < 2); dropAll(R, car); R.despawn(ma);
        await G.ui.cinematic({ image: IMG('ch10_01_marcus_visit.jpg'), title: 'Bölüm 10 · Görev 1 — Marcus', mood: 'autumn', lines: [
          ['Hasan Amca', 'Jack\'in kardeşi benum de evladumdur! Otur! Çay! Bir daha çay!'],
          ['Marcus', '(Jack\'e) Ne dediğini anlamadım ama bu adamı sevdim.'],
          ['Jack', 'Herkes öyle başlar.'],
          G.story.choices.oakridgeNightRace === 'accepted' ? ['Marcus', 'Sanayideki o gece yarışını hatırlıyor musun? Polis basmıştı, sedan arka sokakta öksürüyordu… On dört yıl oldu be.'] : ['Marcus', 'O yaz seni yarışa çağırmıştım, sen Jeanine\'le fenerde kalmıştın. Kızmıştım sana. Şimdi bakıyorum da… haklıymışsın.'],
          ...(G.story.choices.vinceFate === 'executed' ? [['Jack', '(içinden) Liman. Yağmur. Vince. Bazı geceler hâlâ o sesi duyuyorum.']] : []),
        ] });
      } },
    { id: 'ch10_m02_son_gerilim', title: 'Son Gerilim',
      setup: (R, G) => { prep(R, G, { ch: 10, time: 21.4, rain: 0.6, day: 4, forcePos: true, player: { x: -120, z: -236 } }); if (path(G) === 'lider') { G.tz.owner.faroz = 'jack'; G.tz.owner.erdogdu = 'jack'; } },
      async run(R, G, S) {
        if (path(G) === 'lider') {
          await G.ui.lines([['Zeynep', '(telefon) Jack! Selim ve Dursun güçlerini birleştirmiş! Limana geliyorlar — "Amerikalının ekibini denize dökeceğuk" diyorlar!'], ['Marcus', 'Ben de varım. Oakridge\'de yüzüme yumruk yemeyi öğrendim, merak etme.']]);
          const crew = [YUSUF, MARCUS, { ...YUSUF, shirt: '#4aa3d9' }].map((lk, k) => { const c = R.spawn({ name: ['Yusuf', 'Marcus', 'Balıkçı Ahmet'][k], look: lk, role: 'crew', x: G.player.x + 2 + k, z: G.player.z + 1, hp: 140, weapon: k === 2 ? 'bat' : 'fists' }); c.noTalk = true; c.ai = (dt) => G.tz.crewAI(c, dt); c.blip = '#7bd389'; return c; });
          G.tz.crew = crew; R.failIf(() => G.player.dead, 'Jack yere serildi.');
          for (let w = 1; w <= 3; w++) {
            const foes = []; for (let k = 0; k < 3 + w; k++) foes.push(tzGang(R, G, k % 2 ? 'tepe' : 'yali', -140 + k * 8, -137 - (w % 2) * 6, 'faroz', { dmg: 0.55 }));
            G.ui.banner(`DALGA ${w}/3`, '#e2574c', 'Limanı savun'); await R.waitUntil(() => { G.ui.setObjective(`⚓ Limanı savun — Dalga ${w}/3 · Kalan: ${foes.filter(q => !q.dead && !q.down).length}`); return allDown(foes) || G.ui.skipAll; });
          }
          R.failIfs = []; G.ui.setObjective(''); G.tz.crew = []; for (const c of crew) R.despawn(c);
          const se = npc(R, 'Kara Selim', SELIM, -116, -236), du = npc(R, 'Dursun', DURSUN, -104, -236);
          await G.ui.lines([['Kara Selim', '(yaralı, yere çöker) Bitti Amerikalı. Kazandun.'], ['Dursun', 'Ne yapacaksun şimdi? Polise mi vereceksun?']]);
          const c = await G.ui.choice('Selim ve Dursun yerde. Polis sirenleri yaklaşıyor.', ['Polise teslim et — "Bu şehir sizden kurtulsun."', 'Gitmelerine izin ver — "Bir daha bu limana gelmeyin."']);
          G.decide('tzFinal', c === 0 ? 'police' : 'mercy'); if (c === 1) G.story.peaceRep += 4;
          await G.ui.lines([[ 'Jack', c === 0 ? 'Polis sizinle ilgilensin. Ben sadece limanımı istiyorum.' : 'Gidin. Ama Yusuf\'a, Zeynep\'e, bu limana bir daha yaklaşmayın.' ], ['Marcus', '(Jack\'in omzuna dokunur) Oakridge\'deki çocuk bu kadar sakin değildi.']]);
          R.despawn(se); R.despawn(du);
        } else {
          await G.ui.lines([['Zeynep', '(telefon) Jack! Selim\'in yeğeni ateşkesi bozmuş — Erdoğdu\'dan birkaç gençle limana geliyorlar, tekneleri yakacaklarmış!'], ['Marcus', 'Ateşkes demiştin?'], ['Jack', 'Ateşkes de bir başlangıçtır, demişti Hasan Amca. Bakalım.']]);
          const foes = []; for (let k = 0; k < 4; k++) foes.push(tzGang(R, G, k % 2 ? 'tepe' : 'yali', -140 + k * 8, -137, 'faroz', { nonLethal: true }));
          G.ui.setObjective('Gençleri durdur — <b>kimseyi ciddi yaralamadan</b> (yumruk)'); R.failIf(() => G.player.dead, 'Jack yere serildi.');
          await R.waitUntil(() => allDown(foes) || G.ui.skipAll); R.failIfs = []; G.ui.setObjective('');
          const se = npc(R, 'Kara Selim', SELIM, -118, -236), du = npc(R, 'Dursun', DURSUN, -102, -236);
          await G.ui.lines([['Kara Selim', '(koşarak gelir) Durun! Bunu ben istemedum Amerikalı. Yemin ederum.'], ['Dursun', 'Benum çocuklarum da… Kusura bakma. Bu iş bizum ayıbımız.'], ['Jack', 'O zaman ayıbı birlikte temizleyelim. Yarın sabah, bu gençler hamsi kasası taşıyacak. Kemal Reis\'in yanında.'], ['Kara Selim', '(uzun bir sessizlik, sonra elini uzatır) …Tamam.']]);
          G.ui.banner('BARIŞ', '#7bd389', 'Faroz ve Erdoğdu el sıkıştı'); G.decide('tzFinal', 'peace'); G.story.peaceRep += 10; R.despawn(se); R.despawn(du);
        }
      } },
    { id: 'ch10_m03_boztepe', title: 'Boztepe\'de Gün Batımı',
      setup: (R, G) => { prep(R, G, { ch: 10, time: 16.4, rain: 0, day: 6, forcePos: true, player: { x: 125, z: 166 } }); },
      async run(R, G, S) {
        const L = G.world.L, B = L.boztepe; await G.ui.fade(2.2, 'Cumartesi — Akşamüstü<br><small>Yağmur durdu. Bulutlar denizin üzerinde açılıyor.</small>');
        const el = npc(R, 'Elena', ELENA, G.player.x + 2, G.player.z, { female: true }); el.ai = follow(G, el);
        const ma = npc(R, 'Marcus', MARCUS, B.x - 6, B.z + 3), ha = npc(R, 'Hasan Amca', HASAN, B.x + 5, B.z + 3), ze = npc(R, 'Zeynep', ZEYNEP, B.x + 8, B.z + 1, { female: true }), yu = npc(R, 'Yusuf', YUSUF, B.x - 9, B.z + 1); ha.state = 'sit';
        await goTo(R, G, B.x, B.z - 2, 'Elena ile <b>Boztepe Seyir Terası</b>\'na yürü — herkes orada', 4);
        G.setTime(17.1); el.ai = stand(el); for (const p of [ma, yu, ze]) p.state = 'cheer';
        await G.ui.cinematic({ image: IMG('ch10_02_boztepe_sunset.jpg'), title: 'Bölüm 10 · Görev 3 — Boztepe', mood: 'sunset_romantic', lines: [
          ['Hasan Amca', 'Ha bu manzarayı babam da seyrederdi. Şimdi siz seyredeyisunuz. Ev dediğun budur uşağum.'],
          ['Yusuf', 'Abi! Kulüp altyapı seçmelerine çağırdı beni! Bordo-mavi forma… belki bir gün!'],
          ['Zeynep', 'Babam bugün denize çıkmadı. "Jack\'in gün batımını kaçırmam" dedi.'],
          ['Marcus', '(Jack\'e) Oakridge\'den buraya… Fenerdeki o gün batımını hatırlıyor musun?'],
          ['Jack', 'Hatırlıyorum. O zaman bir şeylerden kaçıyordum. Şimdi ilk defa bir yere geliyorum.'],
        ] });
        G.ui.setObjective('Bu anı ölümsüzleştir — fotoğraf çek <b>[P]</b>'); let snapped = false; G.onPolaroid = () => { snapped = true; };
        G.photoOverride = { img: IMG('ch10_02_boztepe_sunset.jpg'), cap: 'Boztepe — Elena, Marcus, Hasan Amca, Zeynep, Yusuf &amp; Jack', thought: 'Bu sefer fotoğrafı ben çekmedim. Hasan Amca çekti. Ve ben ilk defa fotoğrafın içindeyim.' }; G.audio.pickup?.(); G.fx.sparks(G.player.x, 2, G.player.z, 10, 0, 0, [1, 1, 1]);
        await R.waitUntil(() => snapped || G.ui.skipAll); G.onPolaroid = null; G.photoOverride = null; await R.waitUntil(() => !G.cutscene); G.ui.setObjective('');
        G.audio.pickup(); G.remember('📷 Boztepe, gün batımı — Elena, Marcus, Hasan Amca, Zeynep ve Yusuf'); G.ui.toast('📦 Yeni fotoğraf anı kutusuna kondu — Simena\'nın Polaroid\'inin yanına.', 'good');
        const peace = (G.story.choices.tzFinal || 'peace') !== 'police' || G.story.peaceRep > 70;
        await G.ui.cinematic({ image: IMG('ch10_03_home_finale.jpg'), title: 'Bölüm 10 · Final — Eve Dönüş', mood: 'sunset_warm', lines: [
          ['Elena', 'Kutuyu açtın mı?'],
          ['Jack', 'Açtım. Simena\'nın fotoğrafı orada. Şimdi yanında bir tane daha var. Biri yolun başı, biri yolun sonu.'],
          ['Elena', 'Yolun sonu değil, Jack. Ev.'],
          ['Anlatıcı', path(G) === 'lider' ? 'Jack Faroz\'un ve Erdoğdu\'nun koruyucusu oldu. Ama her akşam eve, bir kutu fotoğrafa ve bir fincan çaya döndü.' : 'Jack bir şehri kavgayla değil, bir çay masasıyla kazandı. Hasan Amca bunu herkese anlattı — her seferinde biraz daha abartarak.'],
          ['Anlatıcı', peace ? 'Oakridge\'den Boston\'a, Boston\'dan Trabzon\'a uzanan yol bitti. Jack o gece, Boztepe\'de, hiçbir şeyden kaçmadan uyudu.' : 'Jack geçmişin gölgelerini taşımayı öğrendi. Ama artık onları tek başına taşımıyordu.'],
        ] });
        R.despawn(el); for (const p of [ma, ha, ze, yu]) R.despawn(p);
        const S0 = (f) => `assets/scenes/${f}?v=26`; const S1 = (f) => IMG(f);
        await G.ui.credits([
          [S0('ch1_01_garage_marcus.jpg'), '16 yaş — Paslı bir motor ve en iyi arkadaş'], [S0('ch1_03_lighthouse_sunset.jpg'), 'İlk aşk, fenerde bir dilek'], [S0('ch1_04_betrayal_rain.jpg'), 'İlk ihanet, yağmurda'],
          [S0('ch2_01_library_simena.jpg'), '17 yaş — Kütüphane penceresinde bir yıl'], [S0('ch2_02_hilltop_confession.jpg'), 'Seyir Tepesi\'nde bir itiraf'], [S0('ch2_03_beach_polaroid.jpg'), 'Bir Polaroid, bir kamp ateşi'],
          [S0('ch3_01_boston_arrival.jpg'), '18 yaş — Boston ve Leo'], [S0('ch3_02_last_call.jpg'), 'Son telefon'], [S0('ch3_03_vince_meeting.jpg'), 'Yeraltının kapısı'],
          [S0('ch4_01_away_match.jpg'), '20 yaş — Deplasmanlar ve özgürlük'], [S0('ch4_02_campfire_photo.jpg'), 'Yıldızların altında bir fotoğraf'], [S0('ch4_03_harbor_showdown.jpg'), 'Limanda son hesaplaşma'],
          [S0('ch5_01_elena_cafe.jpg'), '22 yaş — Elena'], [S0('ch5_02_memory_box.jpg'), 'Yerine konan bir anı'], [S0('ch5_03_wedding_finale.jpg'), 'Bir düğün, bir başlangıç'],
          [S1('ch6_01_rainy_arrival.jpg'), '24 yaş — Yağmurlu bir şehir'], [S1('ch6_02_meydan_cay.jpg'), 'Meydan\'da ilk çay, Hasan Amca'], [S1('ch6_03_first_friday.jpg'), 'İlk Cuma'],
          [S1('ch7_01_hamsi_dawn.jpg'), 'Hamsi sabahları'], [S1('ch7_02_fish_market.jpg'), 'Zeynep\'in tezgâhı'], [S1('ch7_03_harbor_together.jpg'), 'Faroz\'un tekneleri yeniden denizde'],
          [S1('ch8_01_papara_park.jpg'), '25 yaş — Kırk bin kişi tek ses'], [S1('ch8_02_dursun.jpg'), 'Erdoğdu yokuşu'], [S1('ch8_03_boztepe_night.jpg'), 'Boztepe\'de bir karar'],
          [S1('ch9_01_foggy_road.jpg'), 'Sisli virajlar'], [S1('ch9_02_horon_wedding.jpg'), 'İlk horon'], [S1('ch9_03_yayla_house.jpg'), 'Çivisiz bir ev'],
          [S1('ch10_01_marcus_visit.jpg'), 'Marcus Karadeniz\'de'], [S1('ch10_02_boztepe_sunset.jpg'), 'Boztepe, gün batımı'], [S1('ch10_03_home_finale.jpg'), '30 yaş — Ev'],
        ], '<b>JACK: BOSTON\'A GİDEN YOL</b><br><small>Oakridge · Boston · Trabzon</small><br><br><small>Bazı fotoğraflar yolun başını, bazıları yolun sonunu gösterir. Ve bazen yolun sonu bir ev olur — bir yamaçta, denize bakan.</small>');
      } },
  ],
  async onComplete(R, G) {
    await G.ui.chapterCard('★', 'SON', 'Hikâye tamamlandı. Trabzon\'da serbest dolaşım açık — maçlara git, camide namaz kıl, hamsi taşı, yaylaya çık, bölgeleri koru.');
    G.story.chapter = 11; G.save({ chapter: 11, mission: 0 }); R.cleanup([]); G.mission = null; G.timeScale = 0.02; G.police.enabled = true;
  },
};
