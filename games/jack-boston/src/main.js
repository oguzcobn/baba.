// Giriş noktası: menü, kayıt, mod seçimi
import { chapter6, chapter7, chapter8, chapter9, chapter10 } from './missions/trabzon_story.js?v=75';
import { Game } from './game.js?v=75';
import { t, LANG, LANGS, setLang } from './i18n.js?v=75';
import { installMemory } from './systems/memories.js?v=75';
import { Activities } from './systems/activities.js?v=75';
import { UI } from './ui/ui.js?v=75';
import { MissionRunner } from './missions/runner.js?v=75';
import { chapter1 } from './missions/chapter1.js?v=75';
import { chapter2 } from './missions/chapter2.js?v=75';
import { chapter3 } from './missions/chapter3.js?v=75';
import { chapter4 } from './missions/chapter4.js?v=75';
import { chapter5 } from './missions/chapter5.js?v=75';
import { HomeSystem } from './systems/home.js?v=75';
import { Jobs } from './systems/jobs.js?v=75';
import { TouchControls } from './ui/touch.js?v=75';
import { SideQuests } from './systems/sidequests.js?v=75';
import { TrabzonSys } from './systems/trabzon.js?v=75';
import { Phone } from './systems/phone.js?v=75';
import { Events } from './systems/events.js?v=75';
import { Trade } from './systems/trade.js?v=75';
import { Progress } from './systems/progress.js?v=75';
import { KINDS } from './entities/vehicle.js?v=75';
import { SAVE_VER, AGE, validSave, migrate, checkSave, freshStory } from './systems/savefmt.js?v=75';
const CHAPTERS = { 1: chapter1, 2: chapter2, 3: chapter3, 4: chapter4, 5: chapter5, 6: chapter6, 7: chapter7, 8: chapter8, 9: chapter9, 10: chapter10 };

const $ = (s) => document.querySelector(s);
// 3 kayıt yuvası; yuva 1 eski anahtarı kullanır (mevcut kayıtlar korunur)
let SLOT = 1; try { SLOT = Math.min(3, Math.max(1, +localStorage.getItem('jack_slot') || 1)); } catch { }
const slotKey = (n) => 'jack_boston_save_v1' + (n > 1 ? '_s' + n : '');
const SAVE_KEY = slotKey(SLOT);

const ui = new UI();
let game;
try { game = new Game($('#game'), ui); }
catch (e) { $('#loading').textContent = 'WebGL başlatılamadı: ' + e.message; throw e; }
ui.buildMap(game.world);
// Geliştirici araçları yalnız yerel sunucuda ?dev ile ya da cihazda bilinçli açılan bayrakla (jack_dev=1) görünür
const DEV = /[?&]dev(=|&|$)/.test(location.search) && (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || (() => { try { return localStorage.getItem('jack_dev') === '1'; } catch { return false; } })());
if (DEV) window.game = game; // hata ayıklama (üretimde global yok)
game.activities = new Activities(game); game.home = new HomeSystem(game); game.jobs = new Jobs(game); game.home.register(); game.jobs.register(); new SideQuests(game); game.side.register(); game.side.onWorld(); new TrabzonSys(game); game.tz.register(); new Phone(game, KINDS); new Events(game); new Trade(game); new Progress(game);

// kayıt (config/save_schema.json yapısına uygun)
// Kayıt v2: sürümlü şema + göç, son geçerli kaydın yedeği, bozuk kayıttan kurtarma, dışa/içe aktarma
const BAK_KEY = SAVE_KEY + '_bak'; // SAVE_VER/AGE/validSave/migrate: systems/savefmt.js
function readKey(k) { try { return migrate(JSON.parse(localStorage.getItem(k))); } catch { return null; } }
function loadSave() {
  const main = readKey(SAVE_KEY); if (main) return main;
  const bak = readKey(BAK_KEY); // ana kayıt bozuk/eksikse son geçerli yedekten dön (asla sessizce silme)
  if (bak && localStorage.getItem(SAVE_KEY)) { try { localStorage.setItem(SAVE_KEY + '_corrupt', localStorage.getItem(SAVE_KEY)); } catch { } setTimeout(() => ui.toast(t('saveRecovered'), 'warn'), 1500); }
  return bak;
}
game.story = { chapter: 1, choices: { oakridgeNightRace: null, tommyRevenge: null, vinceFate: null }, peaceRep: 50, streetRep: 10 };
installMemory(game); try { game.a11y = JSON.parse(localStorage.getItem('jack_a11y')) || {}; } catch { game.a11y = {}; } document.documentElement.style.setProperty('--ui-scale', game.a11y.text || 1); try { game.units = localStorage.getItem('jack_units') || 'kmh'; } catch { game.units = 'kmh'; }
game.save = (o = {}) => {
  let data; try {
  const suspended = game.suspendedMission;
  const act = suspended?.chapter ?? o.chapter ?? (game.story.queuedChapter || game.story.chapter);
  const missionIndex = suspended?.idx ?? o.mission ?? 0;
  const roam = suspended && {
    start: suspended.start,
    position: { ...game.playerPos(), a: game.playerCar?.a ?? game.player.a },
    time: game.time, rain: game.rain, season: game.season, day: ui.day,
  };
  data = {
    version: SAVE_VER, savedAt: Date.now(),
    story: { queued: !suspended && (!!o.queued || (!!game.story.queuedChapter && o.chapter === undefined)), act, missionIndex, ...(roam ? { suspendedMission: roam } : {}), extra: Object.fromEntries(['tlConverted', 'garage', 'simenaPhotoInBox', 'ownsYaylaHouse', 'prayed', 'stats', 'ach', 'msgs', 'cargo', 'tradeLog', 'tradeProfit', 'dayCount', 'raceMsg', 'bestDrift', 'takedowns', 'escapes', 'eventsDone', 'tuned', 'everOwned', 'doneMissions', 'chaptersDone', 'tutorialDone', 'memMeta', 'decisions', 'fish', 'fishStats', 'firstHazel', 'bballBest', 'bballMem', 'cafeShift'].filter(k => game.story[k] !== undefined).map(k => [k, game.story[k]])), missionId: CHAPTERS[act]?.missions[missionIndex]?.id, choices: game.story.choices },
    player: { name: 'Jack', age: AGE[o.chapter ?? (game.story.queuedChapter || game.story.chapter)] || 16, mag: game.mag, money: game.money, hp: 100, peaceRep: game.story.peaceRep, streetRep: game.story.streetRep, wantedStars: 0, hasSimenaPhoto: !!game.story.hasSimenaPhoto, simenaPhotoInBox: false, weapons: Object.keys(game.owned), ammo: game.ammo, owned: game.owned }, world: game.worldName, properties: game.home.dump(), side: game.side.dump(), tz: game.tz.dump(), memories: game.story.memories || [],
  };
    const raw = JSON.stringify(data);
    const prev = localStorage.getItem(SAVE_KEY);
    if (prev && readKey(SAVE_KEY)) { try { localStorage.setItem(BAK_KEY, prev); } catch (e) { console.warn('yedek yazılamadı', e); } } // yedek hatası ana kaydı engellemez
    localStorage.setItem(SAVE_KEY, raw);
    if (localStorage.getItem(SAVE_KEY) !== raw) throw new Error('kayıt doğrulanamadı');
    if (DEV) { const errs = checkSave(data); if (errs.length) console.warn('kayıt şeması uyumsuz:', errs); }
    if (game._saveErr) ui.toast('✔ Kayıt tekrar çalışıyor.', 'good');
    game._saveErr = 0; game.lastSave = { ok: true, at: data.savedAt }; return true;
  } catch (e) {
    // sessiz kalma: her başarısızlıkta işaretle, uyarıyı en fazla 20 sn'de bir göster
    const now = Date.now(); game._saveErr = (game._saveErr || 0) + 1; game.lastSave = { ok: false, at: now, error: String(e?.message || e) };
    if (!game._saveWarnAt || now - game._saveWarnAt > 20000) { game._saveWarnAt = now; ui.toast(t('saveFail'), 'bad'); }
    console.error('save failed', e); return false;
  }
};
game.exportSave = () => { const raw = localStorage.getItem(SAVE_KEY); if (!raw) { ui.toast(t('noExport')); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' })); a.download = `jack_kayit_${new Date().toISOString().slice(0, 10)}.json`; a.click(); };
game.importSave = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const d = migrate(JSON.parse(await i.files[0].text())); if (!d) throw 0; const prev = localStorage.getItem(SAVE_KEY); if (prev) localStorage.setItem(BAK_KEY, prev); localStorage.setItem(SAVE_KEY, JSON.stringify(d)); location.reload(); } catch { ui.toast(t('badImport'), 'bad'); } }; i.click(); };

// dokunmatik (yatay, CTW düzeni)
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (IS_TOUCH) { game.touch = new TouchControls(game); game.pop.trafficTarget = 10; game.pop.pedTarget = 22; }

// menü
const menu = $('#menu'); menu.style.backgroundImage = 'url(assets/scenes/ch1_03_lighthouse_sunset.jpg)';
$('#loading').style.display = 'none'; menu.style.display = 'flex';
let save = loadSave();
{ // menüde yuva seçici: her yuvanın özeti görünür, tıklayınca o yuvaya geçer
  const sum = (n) => { try { const d = JSON.parse(localStorage.getItem(slotKey(n))); return d?.story ? `${t('chapter', { n: d.story.act })}${d.savedAt ? ' · ' + new Date(d.savedAt).toLocaleDateString('tr-TR') : ''}` : t('empty'); } catch { return t('corrupt'); } };
  const row = document.createElement('div'); row.className = 'slotrow';
  row.innerHTML = [1, 2, 3].map(n => `<button class="slot${n === SLOT ? ' on' : ''}" data-n="${n}">${t('slot', { n })}<small>${sum(n)}</small></button>`).join('');
  row.querySelectorAll('button').forEach(b => b.onclick = () => { if (+b.dataset.n === SLOT) return; try { localStorage.setItem('jack_slot', b.dataset.n); } catch { } location.reload(); });
  $('#btnStory').before(row);
}
if (save?.story && (save.story.act > 1 || save.story.missionIndex > 0 || save.story.queued || save.story.suspendedMission || save.memories?.length)) { const b = $('#btnContinue'); b.style.display = 'block'; b.textContent = save.story.suspendedMission ? 'Devam Et — serbest dolaşım' : save.story.queued ? t('contFree', { n: save.story.act }) : CHAPTERS[save.story.act] ? t('contCh', { n: save.story.act, m: save.story.missionIndex + 1 }) : t('contRoam'); }
if (!DEV) { $('#btnFree').style.display = 'none'; }
const bc2 = document.createElement('button'); bc2.className = 'ghost'; bc2.textContent = 'BÖLÜM 2 — SİMENA'; $('#btnStory').after(bc2); bc2.onclick = () => startStory(2, 0);
const bc4 = document.createElement('button'); bc4.className = 'ghost'; bc4.textContent = 'BÖLÜM 4 — AMERİKA TURU';
const bc3 = document.createElement('button'); bc3.className = 'ghost'; bc3.textContent = 'BÖLÜM 3 — BOSTON'; bc2.after(bc3); bc3.onclick = () => { game.money = Math.max(game.money, 400); startStory(3, 0); };
const bc5 = document.createElement('button'); bc5.className = 'ghost'; bc5.textContent = 'BÖLÜM 5 — FİNAL'; bc5.onclick = () => { game.story.choices.vinceFate ||= 'police'; startStory(5, 0); };
bc3.after(bc4); bc4.after(bc5); bc4.onclick = () => { game.money = Math.max(game.money, 1500); game.owned.pistol = true; game.ammo.pistol9mm = Math.max(game.ammo.pistol9mm, 48); game.story.choices.bostonPath ||= 'clean'; startStory(4, 0); };
{ const row = document.createElement('div'); row.className = 'tzrow'; row.innerHTML = '<div class="tzlab">TRABZON</div>'; const names = { 6: 'Yağmurlu Şehir', 7: 'Faroz\'un Balıkçıları', 8: 'Bordo-Mavi', 9: 'Yayla Yolu', 10: 'Eve Dönüş' };
  for (let n = 6; n <= 10; n++) { const b = document.createElement('button'); b.className = 'ghost'; b.textContent = `BÖLÜM ${n} — ${names[n]}`; b.onclick = () => { game.story.choices.vinceFate ||= 'police'; if (n >= 9) game.story.choices.tzPath ||= 'arabulucu'; startStory(n, 0); }; row.appendChild(b); }
  const fb = document.createElement('button'); fb.className = 'ghost'; fb.textContent = 'SERBEST MOD — TRABZON'; fb.onclick = () => { startFree(); game.money = 50000; game.story.tlConverted = true; game.story.chapter = 11; game.loadWorld('trabzon'); const L = game.world.L; game.player.x = L.meydan.x; game.player.z = L.meydan.z - 30; game.camT.set(game.player.x, 0, game.player.z); game.setTime(11); ui.toast('Serbest mod — Trabzon. Camiler, Papara Park, Faroz, yayla yolu (güney) seni bekliyor.', 'good'); }; row.appendChild(fb);
  bc5.after(row); if (!DEV) row.style.display = 'none'; }
if (!DEV) for (const b of [bc2, bc3, bc4, bc5]) b.style.display = 'none';

function begin() { game.audio.init(); if (IS_TOUCH) { try { const el = document.documentElement; (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => { })).catch(() => { }); } catch (e) { } } menu.style.display = 'none'; game.paused = false; game.clock.getDelta(); }

async function startStory(ch = 1, idx = 0) {
  begin(); const L = game.world.L;
  game.player.x = L.jackHome.x; game.player.z = L.jackHome.z + 1; game.camT.set(game.player.x, 0, game.player.z);
  if (save?.story?.choices) Object.assign(game.story.choices, save.story.choices);
  if (save?.player?.owned && ch >= 3 && save.story.act >= 3) { Object.assign(game.owned, save.player.owned); Object.assign(game.ammo, save.player.ammo || {}); game.money = save.player.money ?? game.money; }
  if (save?.player) { game.story.peaceRep = save.player.peaceRep ?? 50; game.story.streetRep = save.player.streetRep ?? 10; game.story.hasSimenaPhoto = !!save.player.hasSimenaPhoto; }
  await runChapter(ch, idx);
}
async function runChapter(ch, idx = 0) {
  const C = CHAPTERS[ch]; if (!C) { startFreeRoam(); return; }
  game.story.chapter = ch;
  if (ch === 2 && idx > 0) game.story.hasSimenaPhoto = game.story.hasSimenaPhoto || idx > 4;
  if (idx === 0) await ui.chapterCard(ch, C.title, C.sub);
  if (game.mission?.active) game.mission.cancel(); /* eski görev temizce kapanır */
  const R = new MissionRunner(game, C); game.mission = R; R.retry = idx > 0;
  if (idx > 0) await ui.fade(1);
  R.run(idx);
}
game.startChapter = (ch, idx) => runChapter(ch, idx);
// GTA tarzı akış: bölüm bitince serbest dolaşım; sıradaki bölüm işaretten [E] ya da telefondan [T → Görev] başlar
const QSTART = { 2: ['oakridge', 'jackHome', 'Evine git'], 3: ['oakridge', 'jackHome', 'Boston yolculuğu — evine git'], 4: ['boston', 'stadium', 'Deplasman otobüsü — stadyum'], 5: ['boston', 'dorm', 'Son sınıf — yurda git'], 6: ['boston', 'dorm', 'Trabzon\'a uçuş — yurda git'], 7: ['trabzon', 'jackHomeTz', 'Boztepe\'deki eve git'], 8: ['trabzon', 'jackHomeTz', 'Boztepe\'deki eve git'], 9: ['trabzon', 'jackHomeTz', 'Boztepe\'deki eve git'], 10: ['trabzon', 'jackHomeTz', 'Boztepe\'deki eve git'] };
let qMarker = null;
game.queueChapter = (n) => {
  game.mission = null; game.timeScale = 0.02; game.police.enabled = true; game.lockCar = false;
  game.story.chapter = Math.max(game.story.chapter || 1, n); game.story.queuedChapter = n; game.save({ chapter: n, mission: 0, queued: true });
  const q = QSTART[n]; if (qMarker) { game.removeMarker(qMarker); qMarker = null; }
  if (q && game.worldName === q[0] && game.world.L[q[1]]) { const p = game.world.L[q[1]]; qMarker = game.addMarker(p.x, p.z, 0xffd36a); }
  ui.setObjective(`Serbest zaman 🕹 — hazır olunca <b>${q ? q[2] : 'devam et'}</b> (Bölüm ${n}) · 📱 [T] telefon`);
  setTimeout(() => ui.setObjective(''), 12000);
  const who = { 2: ['Marcus', '🔧', 'Jack, iyi misin? Tommy\'nin adamları kasabada dolaşıyor. Toparlanınca evine geç, konuşmamız lazım.'], 3: ['Annem', '❤', 'Valizlerini hazırladım oğlum. Boston\'a gitmeden önce eve uğra, seni görmek istiyorum.'], 4: ['Leo', '🎉', 'Kanka! Deplasman otobüsü stadyumdan kalkıyor. Hazır olunca gel!'], 5: ['Leo', '🎉', 'Son sınıf başlıyor dostum. Yurda uğra, sana anlatacaklarım var.'], 6: ['Elena', '🏛', 'Trabzon\'daki araştırma onaylandı! Uçak biletlerini aldım. Hazır olunca yurda gel, birlikte çıkalım.'], 7: ['Hasan Amca', '☕', 'Uşağum, Kemal Reis seni sorayi. Eve uğra, beraber gideruk.'], 8: ['Yusuf', '⚽', 'Abi! Pazar maçı için iki bilet buldum! Eve gel, beraber çıkalım.'], 9: ['Hasan Amca', '☕', 'Torunumun düğünü yaylada! Hazırlan, evden alayum seni.'], 10: ['Marcus', '🔧', 'Sürpriz! Trabzon\'a geliyorum kardeşim. Evde buluşalım mı?'] }[n];
  if (who && game.phone) setTimeout(() => game.phone.msg(who[0], who[2], { icon: who[1], act: { type: 'chapter', loc: q?.[1], world: q?.[0] } }), 2500);
  ui.toast(n >= 3 ? '🏁 Sokak yarışları, 🚗 garaj ve 📱 telefon açık! <b>[T]</b> ile telefonu aç.' : '📱 <b>[T]</b> ile telefonu aç: arkadaşlarını ara, taksi çağır, GPS kullan.', 'good');
};
game.startQueued = (n) => { if (!n || game.mission) return; if (qMarker) { game.removeMarker(qMarker); qMarker = null; } game.story.queuedChapter = null; ui.setObjective(''); runChapter(n, 0); };
game.staticInteracts.push({ world: 'any', r: 4, cond: () => !!game.story.queuedChapter && !game.mission && !!QSTART[game.story.queuedChapter] && game.worldName === QSTART[game.story.queuedChapter][0], pos: () => game.world.L[QSTART[game.story.queuedChapter][1]], label: () => `[E] ▶ Bölüm ${game.story.queuedChapter}'e başla`, fn: () => game.startQueued(game.story.queuedChapter) });
// A suspended mission keeps its own start point even if the player travels elsewhere.
const worlds = new Set(['oakridge', 'boston', 'away', 'camp', 'trabzon', 'yayla']);
const validPosition = p => Number.isFinite(p?.x) && Number.isFinite(p?.z);
const moveTo = ({ x, z, a }) => {
  Object.assign(game.player, { x, z, vx: 0, vz: 0, y: 0 });
  if (Number.isFinite(a)) game.player.a = a;
  game.camT.set(x, 0, z);
  game.camH = game.world.heightAt(x, z);
};
let returnMarker;
game.refreshMissionReturn = () => {
  const pending = game.suspendedMission;
  if (returnMarker) { game.removeMarker(returnMarker); returnMarker = null; }
  if (!pending) return;
  if (game.worldName === pending.start.world) {
    returnMarker = game.addMarker(pending.start.x, pending.start.z, 0xffd36a);
  }
  game.missionReturnObjective = `Hazır olunca göreve dön: <b>${pending.title}</b>`;
  ui.setObjective('');
};
game.canLeaveMission = (runner = game.mission) =>
  Boolean(runner && runner === game.mission && !runner.cancelled && !game.cutscene &&
    !game.interiorMode && !game.tz?.match && (runner.state === 'running' || runner.state === 'failed'));

game.leaveMission = (runner = game.mission) => {
  if (!game.canLeaveMission(runner) || !confirm('Görevden çıkılsın mı? Görev başından tekrar başlar.')) return false;
  const position = { ...game.playerPos(), a: game.playerCar?.a ?? game.player.a };
  const chapter = runner.chapter.num, idx = runner.idx;
  const start = runner.start ?? { world: game.worldName, ...position };
  game.suspendedMission = { chapter, idx, start, title: runner.chapter.missions[idx].title };
  runner.cancel();
  game.mission = null;
  game.story.queuedChapter = null;
  game.story.chapter = chapter;
  game.police.clear();
  game.police.enabled = game.worldName !== 'camp' && game.worldName !== 'yayla';
  game.tz.endJob();
  if (game.tz.war?.runner === runner) game.tz.war = null;
  game.tz.gangPeds = game.tz.gangPeds.filter(ped => game.peds.includes(ped));
  game.tz.crew = game.tz.crew.filter(ped => game.peds.includes(ped));
  game.lockCar = false;
  game.carFilter = null;
  game.photoOverride = null;
  game.onPolaroid = null;
  game.dying = false;
  game.hitstop = 0;
  game.setBonfire();
  const p = game.player;
  if (p.dead || p.down || p.hp <= 0) p.hp = Math.max(50, p.hp);
  Object.assign(p, { dead: false, down: false, fly: null, pose: null, cover: false, attackT: -1, stagger: 0 });
  p.root.rotation.set(0, 0, 0);
  p.root.position.y = 0;
  if (!game.playerCar) moveTo(position);
  ui.missionInfo(null);
  ui.meter(null);
  ui.setPrompt('');
  game.phone.toggle(false);
  game.timeScale = 0.02;
  game.refreshMissionReturn();
  game.save();
  game.paused = false;
  game.clock.getDelta();
  return true;
};
game.resumeSuspendedMission = () => {
  const pending = game.suspendedMission;
  if (!pending || game.mission || game.cutscene || game.interiorMode || game.paused || game.dying) return false;
  if (game.jobs.busy || game.side.active || game.tz.job || game.tz.war) {
    ui.toast('Göreve dönmeden önce mevcut etkinliği bitir.', 'warn');
    return false;
  }
  game.phone.toggle(false);
  game.events.end();
  game.loadWorld(pending.start.world);
  if (game.playerCar) game.exitVehicle();
  moveTo(pending.start);
  game.suspendedMission = null;
  game.missionReturnObjective = null;
  game.interact = null;
  game.refreshMissionReturn();
  ui.setObjective('');
  const runner = new MissionRunner(game, CHAPTERS[pending.chapter]);
  runner.retry = true;
  game.mission = runner;
  runner.run(pending.idx);
  return true;
};
game.staticInteracts.unshift({
  world: 'any', r: 2.6,
  cond: () => Boolean(returnMarker) && !game.mission,
  pos: () => game.suspendedMission.start,
  label: () => '[E] Göreve Dön',
  fn: () => game.resumeSuspendedMission(),
});
addEventListener('pagehide', () => { if (game.suspendedMission) game.save(); });

function restoreSuspendedMission(story) {
  const roam = story.suspendedMission;
  const missions = CHAPTERS[story.act]?.missions;
  const byId = story.missionId && missions?.findIndex(mission => mission.id === story.missionId);
  const idx = typeof byId === 'number' && byId >= 0 ? byId : story.missionIndex;
  const mission = missions?.[idx];
  if (!mission || !worlds.has(roam?.start?.world) || !validPosition(roam.start)) return false;
  const world = worlds.has(save.world) ? save.world : roam.start.world;
  game.story.chapter = Number(story.act);
  game.suspendedMission = { chapter: Number(story.act), idx, start: roam.start, title: mission.title };
  begin();
  game.loadWorld(world);
  const L = game.world.L;
  const fallback = world === roam.start.world ? roam.start : L.jackHomeTz || L.dorm || L.jackHome || L.campSpot || { x: 0, z: 0 };
  moveTo(validPosition(roam.position) ? roam.position : fallback);
  if (['summer', 'spring', 'autumn', 'winter'].includes(roam.season)) game.setSeason(roam.season);
  if (Number.isFinite(roam.rain)) game.setRain(Math.max(0, Math.min(1, roam.rain)), true);
  if (Number.isFinite(roam.time)) game.setTime(roam.time);
  if (Number.isInteger(roam.day)) ui.day = roam.day;
  game.timeScale = 0.02;
  game.police.clear();
  game.refreshMissionReturn();
  return true;
}
function startFreeRoam() { game.mission = null; game.timeScale = 0.02; ui.toast('Serbest dolaşım — Oakridge senin.', 'good'); }
function startFree() {
  begin(); const L = game.world.L;
  game.player.x = L.square.x + 6; game.player.z = L.square.z + 30; game.camT.set(game.player.x, 0, game.player.z);
  for (const w of ['fists', 'bat', 'pistol', 'silenced', 'shotgun']) game.owned[w] = true;
  game.ammo = { pistol9mm: 120, silenced9mm: 60, shotgun: 40, r357: 30, rifle556: 120, sniper: 20 }; game.money = 2500; game.timeScale = 0.03; game.setTime(16.5);
  ui.toast('Serbest Mod: 1-0 silah seç, R şarjör, F ile araca bin, E ile konuş. Polis arabalarına çarptırarak yıldız düşür!', 'good');
  ui.toast('Saat akıyor — gece yağmur için bekle ya da Y tuşuna bas. (R: şarjör değiştir)', '');
  addEventListener('keydown', (e) => { if (game.interiorMode) return; if (e.key.toLowerCase() === 'y') { game.setRain(game.rainTarget > 0 ? 0 : 0.8); ui.toast(game.rainTarget ? '🌧 Yağmur başladı' : '☀ Yağmur dindi'); } if (e.key.toLowerCase() === 't') { game.setTime(game.time + 3); } });
}
$('#btnStory').textContent = t('newGame'); $('#btnCtl').textContent = t('settings'); $('#menu h1 span').textContent = t('subtitle'); $('#menu .tag').textContent = t('tag'); $('#menu .foot').textContent = 'Sürüm 0.59 · Three.js'; document.documentElement.lang = LANG;
$('#btnStory').onclick = () => { if (save?.story && (save.story.act > 1 || save.story.missionIndex > 0 || save.story.suspendedMission) && !confirm(t('confirmNew'))) return; try { const prev = localStorage.getItem(SAVE_KEY); if (prev) localStorage.setItem(BAK_KEY, prev); localStorage.removeItem(SAVE_KEY); } catch (e) { } save = null; game.suspendedMission = null; Object.assign(game.story, freshStory()); startStory(1, 0); };
function restoreSave() { if (!save) return; if (save.properties) game.home.load(save.properties); if (save.side) { game.side.load(save.side); game.side.onWorld(); } if (save.memories) game.story.memories = save.memories; if (save.tz) game.tz.load(save.tz); if (save.player?.mag) Object.assign(game.mag, save.player.mag); if (save.story?.choices) Object.assign(game.story.choices, save.story.choices); if (save.player) { game.money = save.player.money ?? game.money; Object.assign(game.owned, save.player.owned || {}); Object.assign(game.ammo, save.player.ammo || {}); game.story.peaceRep = save.player.peaceRep ?? 50; game.story.streetRep = save.player.streetRep ?? 10; game.story.hasSimenaPhoto = !!save.player.hasSimenaPhoto; } if (save.story?.extra) Object.assign(game.story, save.story.extra); }
function continueGame() {
  const s = save.story; restoreSave();
  if (s.suspendedMission && restoreSuspendedMission(s)) return;
  if (s.queued && QSTART[s.act]) { begin(); const [w, key] = QSTART[s.act]; game.loadWorld(w); const p = game.world.L[key] || game.world.L.jackHome; game.player.x = p.x + 2; game.player.z = p.z + 2; game.camT.set(game.player.x, 0, game.player.z); game.setTime(12); game.queueChapter(s.act); return; }
  if (CHAPTERS[s.act]) { startStory(s.act, s.missionIndex); return; }
  begin(); game.story.chapter = s.act; const w = save.world === 'yayla' ? 'trabzon' : save.world || 'oakridge'; game.loadWorld(w); const L = game.world.L; const sp = L.jackHomeTz || L.dorm || L.jackHome; game.player.x = sp.x; game.player.z = sp.z; game.camT.set(sp.x, 0, sp.z); startFreeRoam();
}
$('#btnFree').onclick = startFree;
$('#btnContinue').onclick = continueGame;
$('#btnCtl').onclick = () => { const m = $('#pausebox'); m.classList.add('show'); const draw = () => { const opts = [['auto', t('qAuto')], ['ultra', 'Ultra'], ['high', t('qHigh')], ['medium', t('qMed')], ['low', t('qLow')], ['verylow', t('qVLow')]];
  m.innerHTML = `<h2>${t('settings')}</h2><div class="qrow"><div class="qlab">${t('gfx')}</div>${opts.map(([k, n]) => `<button class="q ${game.qualityPref === k ? 'on' : ''}" data-q="${k}">${n}</button>`).join('')}<div class="qgpu">${t('gpu')}: ${(game.gpuName || '?').replace(/</g, '')}</div></div>
  ${ui.visualEffectsHTML()}
  <div class="qrow"><div class="qlab">${t('sound')}</div><button class="q ${game.audio.musicOn ? 'on' : ''}" id="sMusic">${t('music')}: ${game.audio.musicOn ? t('on') : t('off')}</button><button class="q" id="sVolD">${t('volDown')}</button><button class="q" id="sVolU">${t('volUp')}</button><div class="qgpu">${t('volume')}: ${Math.round((game.audio.userVol ?? 1) * 100)}%</div></div>
  <div class="qrow"><div class="qlab">ERİŞİLEBİLİRLİK</div><button class="q" data-a11y="shake">Sarsıntı: ${({ 1: 'Normal', 0.4: 'Az', 0: 'Kapalı' })[game.a11y.shake ?? 1]}</button><button class="q ${game.a11y.lowFlash ? 'on' : ''}" data-a11y="lowFlash">Az yanıp sönme: ${game.a11y.lowFlash ? 'Açık' : 'Kapalı'}</button><button class="q" data-a11y="text">Yazı boyutu: ${({ 1: 'Normal', 1.2: 'Büyük', 1.4: 'Çok büyük' })[game.a11y.text || 1]}</button></div>
  <div class="qrow"><div class="qlab">SÜRÜŞ</div><button class="q ${game.handling !== 'arcade' ? 'on' : ''}" data-h="realistic">Gerçekçi</button><button class="q ${game.handling === 'arcade' ? 'on' : ''}" data-h="arcade">Arcade</button></div>
  <div class="qrow"><div class="qlab">HIZ BİRİMİ</div><button class="q ${game.units !== 'mph' ? 'on' : ''}" data-u="kmh">km/sa</button><button class="q ${game.units === 'mph' ? 'on' : ''}" data-u="mph">mph</button></div>
  <div class="qrow"><div class="qlab">${t('save')}</div><button class="q" id="sExp">${t('exportSave')}</button><button class="q" id="sImp">${t('importSave')}</button></div>
  <button id="ctrls2">${t('controls')}</button><button id="back2">${t('back')}</button>`;
  ui.bindVisualEffects(m);
  m.querySelectorAll('button.q[data-q]').forEach(b => b.onclick = () => { game.setQualityPref(b.dataset.q); draw(); });
  m.querySelectorAll('button[data-a11y]').forEach(b => b.onclick = () => { const A = game.a11y, k = b.dataset.a11y;
    if (k === 'shake') A.shake = ({ 1: 0.4, 0.4: 0, 0: 1 })[A.shake ?? 1]; else if (k === 'lowFlash') A.lowFlash = !A.lowFlash; else A.text = ({ 1: 1.2, 1.2: 1.4, 1.4: 1 })[A.text || 1];
    try { localStorage.setItem('jack_a11y', JSON.stringify(A)); } catch { } document.documentElement.style.setProperty('--ui-scale', A.text || 1);
    b.textContent = k === 'shake' ? `Sarsıntı: ${({ 1: 'Normal', 0.4: 'Az', 0: 'Kapalı' })[A.shake]}` : k === 'lowFlash' ? `Az yanıp sönme: ${A.lowFlash ? 'Açık' : 'Kapalı'}` : `Yazı boyutu: ${({ 1: 'Normal', 1.2: 'Büyük', 1.4: 'Çok büyük' })[A.text]}`; b.classList.toggle('on', k === 'lowFlash' && A.lowFlash); });
  m.querySelectorAll('button[data-h]').forEach(b => b.onclick = () => { game.handling = b.dataset.h; try { localStorage.setItem('jack_handling', game.handling); } catch { } m.querySelectorAll('button[data-h]').forEach(x => x.classList.toggle('on', x === b)); });
  m.querySelectorAll('button[data-u]').forEach(b => b.onclick = () => { game.units = b.dataset.u; try { localStorage.setItem('jack_units', game.units); } catch { } m.querySelectorAll('button[data-u]').forEach(x => x.classList.toggle('on', x === b)); });
  m.querySelector('#sExp').onclick = () => game.exportSave(); m.querySelector('#sImp').onclick = () => game.importSave();
  m.querySelector('#sMusic').onclick = () => { game.audio.musicOn = !game.audio.musicOn; draw(); };
  const vol = (d) => { game.audio.userVol = Math.max(0, Math.min(1.5, (game.audio.userVol ?? 1) + d)); try { localStorage.setItem('jack_vol', game.audio.userVol); } catch (e) { } if (game.audio.master) game.audio.master.gain.value = 0.7 * game.audio.userVol; draw(); };
  m.querySelector('#sVolD').onclick = () => vol(-0.1); m.querySelector('#sVolU').onclick = () => vol(0.1);
  m.querySelector('#ctrls2').onclick = () => { ui.controls(m); m.querySelector('#back').onclick = draw; };
  m.querySelector('#back2').onclick = () => m.classList.remove('show'); }; draw(); };
try { game.audio.userVol = +(localStorage.getItem('jack_vol') ?? 1); } catch (e) { }

// boyahane: serbest dolaşımda aranmayı sıfırla
setInterval(() => {
  if (!game.playerCar || game.paused || !game.world.L.spray) return; const L = game.world.L; const v = game.playerCar;
  if (Math.hypot(v.x - L.spray.x, v.z - L.spray.z) < 7 && v.speed < 3 && (game.police.stars > 0 || v.hp < 100) && !game._spraying) {
    if (game.money < 100) { ui.toast('Boyahane: $100 gerekli'); return; }
    game._spraying = true; game.money -= 100;
    ui.fade(1.4, 'Boyanıyor…').then(() => { const cols = ['#8e2f2f', '#2f5a4a', '#c9a646', '#5b6770', '#3d6a8a', '#27355B']; v.repair(v.isSedan ? '#27355B' : cols[(Math.random() * cols.length) | 0]); game.police.clear('Araç boyandı — aranma sıfırlandı'); game._spraying = false; });
  }
}, 300);
