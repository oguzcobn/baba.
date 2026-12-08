// JACK: BOSTON'A GİDEN YOL — Oyun çekirdeği
import * as THREE from 'three';
import { setAniso, setAssetTextureSize, reloadAssetTextures, softDotTex, foliageTex, snowTex, grassTex, flareTex } from './engine/textures.js?v=78';
import { FX } from './engine/fx.js?v=78';
import { WorldEnvironment } from './engine/environment.js?v=78';
import { Post } from './engine/post.js?v=78';
import { Audio } from './engine/audio.js?v=78';
import { Input } from './engine/input.js?v=78';
import { Combat, WEAPONS, WEAPON_KEYS } from './engine/combat.js?v=78';
import { buildOakridge, VX, HZ } from './world/oakridge.js?v=78';
import { buildBoston } from './world/boston.js?v=78';
import { buildAway, buildCamp } from './world/special.js?v=78';
import { buildTrabzon, buildYayla } from './world/trabzon.js?v=78';
import { nightMats, lampMats, M, updateSurfaceWeather, setReflectiveEnvironment, setDetailedWeather, setPbr } from './world/materials.js?v=78';
import { Ambience } from './world/ambience.js?v=78';
import { Population, CHATTER, ANGRY, FLEE, angDiff, pickKind } from './world/population.js?v=78';
import { Vehicle } from './entities/vehicle.js?v=78';
import { Ped } from './entities/ped.js?v=78';
import { Police } from './entities/police.js?v=78';
import { obbVsObb, circleVsObb, circleVsCircle, axes } from './physics/collide.js?v=78';

// Key, fill, fog and exposure are interpolated on the same clock.
const DAY = { sun: '#fff1d6', si: 2.2, sky: '#8ec5fc', gnd: '#5c4a3a', hi: 0.7, fog: '#c8d8e8', density: 0.004, exposure: 0.93, lamp: 0, ibl: 0 };
const DUSK = { sun: '#ff9e5e', si: 2.4, sky: '#5b4b8a', gnd: '#2e2238', hi: 0.85, fog: '#8a5c78', density: 0.009, exposure: 0.95, lamp: 0.38, ibl: 0.22 };
const NIGHT = { sun: '#5a7eb8', si: 0.65, sky: '#1b2d4f', gnd: '#0a111f', hi: 0.55, fog: '#0e182b', density: 0.011, exposure: 0.85, lamp: 1, ibl: 1 };
const SKY = [
  { ...NIGHT, h: 0, el: 40, background: '#1d2640' },
  { ...NIGHT, h: 5.5, el: 8, background: '#3d4460' },
  { ...DUSK, h: 7, el: 14, lamp: 0.2, background: '#d9c2b6' },
  { ...DAY, h: 10, el: 50, background: '#cfe0ea' },
  { ...DAY, h: 15, el: 45, background: '#d3e0e8' },
  { ...DUSK, h: 17.5, el: 18, background: '#f2c9a4' },
  { ...DUSK, h: 19, el: 7, lamp: 0.6, ibl: 0.65, background: '#c88a80' },
  { ...NIGHT, h: 20.5, el: 30, background: '#2d3150' },
  { ...NIGHT, h: 24, el: 40, background: '#1d2640' },
];
const NIGHT_KEY = new THREE.Color(NIGHT.sun), NIGHT_SKY = new THREE.Color(NIGHT.sky);
const NIGHT_GROUND = new THREE.Color(NIGHT.gnd), NIGHT_FOG = new THREE.Color(NIGHT.fog);
const C = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

const HIGH_QUALITY = { label: 'Yüksek', pr: 1.75, mobilePr: 1.6, shadow: 2048, soft: true, post: 4, hdr: true, pop: 1, far: 1 };
const QUALITY = {
  ultra: { ...HIGH_QUALITY, label: 'Ultra', pr: 2, mobilePr: 2 },
  high: HIGH_QUALITY,
  medium: { label: 'Orta', pr: 1.25, shadow: 1024, soft: false, post: 2, hdr: false, pop: 0.85, far: 0.9 },
  low: { label: 'Düşük', pr: 1.0, shadow: 1024, soft: false, post: 0, hdr: false, pop: 0.7, far: 0.8 },
  verylow: { label: 'Çok Düşük', pr: 0.75, shadow: 0, soft: false, post: 0, hdr: false, pop: 0.55, far: 0.7 },
};
export class Game {
  constructor(container, ui) {
    this.container = container; this.ui = ui; ui.game = this;
    this.WEAPONS = WEAPONS;
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.mobile = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    setAssetTextureSize(1024, this.mobile);
    // PBR malzemeler: masaüstünde her zaman; telefonda yalnız kullanıcı Yüksek/Ultra seçtiyse (dünya kurulmadan önce karar verilir)
    try { this.handling = localStorage.getItem('jack_handling') === 'arcade' ? 'arcade' : 'realistic'; } catch { this.handling = 'realistic'; }
    { let pref = 'auto'; try { pref = localStorage.getItem('jack_quality') || 'auto'; } catch { } this.pbr = !this.mobile || pref === 'high' || pref === 'ultra'; setPbr(this.pbr); }
    R.domElement.addEventListener('webglcontextrestored', reloadAssetTextures);
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    container.appendChild(R.domElement); setAniso(R.capabilities.getMaxAnisotropy());
    this.post = null;
    try { const gl = R.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); this.gpuName = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { this.gpuName = '?'; }
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 2, 700);
    this.camT = new THREE.Vector3(); this.camDist = 40; this.pitch = THREE.MathUtils.degToRad(57); this.shakeA = 0; this.recoil = 0;
    // ışıklar
    this.hemi = new THREE.HemisphereLight(0xbcd6ea, 0x6a6a5a, 1); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -50; sc.right = 50; sc.top = 50; sc.bottom = -50; sc.near = 10; sc.far = 300;
    this.sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 3.5;
    this.scene.add(this.sun, this.sun.target);
    this.scene.fog = new THREE.FogExp2(0xc8d8e8, 0.004);
    this.scene.background = new THREE.Color(0xcfe0ea);
    this.worldEnvironment = new WorldEnvironment(R, this.scene);
    this.streetLights = Array.from({ length: 2 }, () => new THREE.SpotLight(0xffaa44, 0, 14, Math.PI / 3, 0.85, 2));
    for (const light of this.streetLights) this.scene.add(light, light.target);
    // oyuncu farı (spot) — gece
    this.headSpot = new THREE.SpotLight(0xfff0d4, 0, 45, 0.55, 0.6, 1.2); this.scene.add(this.headSpot, this.headSpot.target);
    this.fireLight = new THREE.PointLight(0xff9a48, 0, 26, 1.4); this.scene.add(this.fireLight); this.bonfire = null;
    this.season = 'summer'; this.snow = false;
    this.fx = new FX(this.scene); this.fx.game = this; this.audio = new Audio(); this.input = new Input(R.domElement);
    this.fx.onShellTink = (x, z) => this.audio.tink(x, z);
    this.combat = new Combat(this);
    this.world = buildOakridge(this.scene); this.worldName = 'oakridge';
    this.vehicles = []; this.peds = []; this.tokens = new Set(); this.markers = []; this.staticInteracts = [];
    this.pop = new Population(this); this.police = new Police(this);
    this.time = 17.2; this.timeScale = 0; this.rain = 0; this.rainTarget = 0; this.wind = [0.8, 0.4];
    this.hitstop = 0; this.paused = true; this.mode = null; this.money = 150; this.godMode = false;
    this.owned = { fists: true }; this.ammo = { pistol9mm: 0, silenced9mm: 0, shotgun: 0, r357: 0, rifle556: 0, sniper: 0 }; this.mag = {};
    this.env = {
      fx: this.fx, audio: this.audio, heightAt: (x, z) => this.world.heightAt(x, z), wet: false, night: false, wind: this.wind,
      surfaceAt: (x, z) => this.surfaceAt(x, z), meleeHit: (a) => this.combat.meleeHit(a), shake: (s) => this.shake(s),
      onCarBroken: (v) => { if (v === this.playerCar) this.ui.toast('Motor bozuldu! Araç yanıyor — hemen in! [F]', 'bad'); if (v.isPolice) this.police.takedown(v); },
      onExplosion: (x, z, src) => this.explosionDamage(x, z, src),
    };
    this.initRain();
    const dust = new THREE.BufferGeometry();
    dust.setAttribute('position', new THREE.BufferAttribute(new Float32Array(96 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.dust = new THREE.Points(dust, new THREE.PointsMaterial({
      color: 0xffe4a0, size: 0.12, map: softDotTex(), transparent: true, opacity: 0.4, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
    // oyuncu
    this.player = new Ped(this, { x: 0, z: 0, isPlayer: true, role: 'player', name: 'Jack', look: { skin: '#f1c9a5', hair: '#2a1d14', shirt: '#3a4a78', pants: '#3a4a66', shirtKind: 'jacket', beard: false } });
    this.player.persistent = true; this.playerCar = null; this.lastCar = null;
    // parkta duran araçlar
    this.amb = new Ambience(this);
    for (const s of this.world.parkSpots) { const v = this.addVehicle({ x: s.x, z: s.z, a: s.a, kind: (() => { let k; do k = pickKind(this.worldName); while (k === 'bus' || k === 'taxi'); return k; })(), parked: true }); v.persistent = true; }
    // görev işaretleri malzemesi
    this.markerGeo = new THREE.CylinderGeometry(2.6, 2.6, 6, 28, 1, true);
    addEventListener('resize', () => this.resize());
    this.clock = new THREE.Clock(); this.raycaster = new THREE.Raycaster(); this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2);
    this.aim = new THREE.Vector3(); this._v = new THREE.Vector3();
    this.setTime(this.time); this.initQuality(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  loadWorld(name) {
    if (this.worldName === name) return; this.phone?.beforeWorld(); this.events?.cur && this.events.end(); this.worldName = name;
    if (this.playerCar) this.exitVehicle();
    for (const v of [...this.vehicles]) this.removeVehicle(v);
    for (const p of [...this.peds]) this.removePed(p);
    this.clearMarkers(); this.setBonfire(); this.police.clear(); this.police.units = []; this.police.foot = []; this.tokens.clear(); this.lastCar = null;
    this.ringDrops.length = 0; this.rainRings.count = 0;
    this.scene.remove(this.world.group);
    this.world.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.world = name === 'boston' ? buildBoston(this.scene) : name === 'away' ? buildAway(this.scene) : name === 'camp' ? buildCamp(this.scene) : name === 'trabzon' ? buildTrabzon(this.scene) : name === 'yayla' ? buildYayla(this.scene) : buildOakridge(this.scene);
    this.pop && (this.pop.enabled = name !== 'camp');
    this.pop = new Population(this); this.pop.enabled = name !== 'camp'; this.police.enabled = name !== 'camp' && name !== 'yayla'; if (name === 'yayla') this.pop.trafficTarget = 3;
    this.amb = new Ambience(this);
    for (const s of this.world.parkSpots) { const v = this.addVehicle({ x: s.x, z: s.z, a: s.a, kind: (() => { let k; do k = pickKind(this.worldName); while (k === 'bus' || k === 'taxi'); return k; })(), parked: true }); v.persistent = true; }
    this.ui.buildMap(this.world); this.setTime(this.time); this.side?.onWorld(); this.tz?.onWorld(); this.phone?.onWorld();
    this.refreshMissionReturn?.();
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight); this.post?.resize(); }
  // ------------------------------------------------ yardımcılar
  get cur() { return this.story?.tlConverted || this.worldName === 'trabzon' || this.worldName === 'yayla' ? '₺' : '$'; }
  addVehicle(o) { const v = new Vehicle(this, o); this.vehicles.push(v); return v; }
  removeVehicle(v) { v._removed = true; const i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1); v.dispose(); if (v.driver && v.driver.vehicle === v) this.removePed(v.driver); for (const p of v.passengers) if (!p.persistent) this.removePed(p); }
  removePed(p) { const i = this.peds.indexOf(p); if (i >= 0) this.peds.splice(i, 1); p.dispose(); this.tokens.delete(p); }
  playerPos() { return this.playerCar ? { x: this.playerCar.x, z: this.playerCar.z } : { x: this.player.x, z: this.player.z }; }
  shake(s) { const k = this.a11y?.shake ?? 1; if (!k) return; this.shakeA = Math.min(1.6 * k, this.shakeA + s * k); } // erişilebilirlik: sarsıntı ölçeği
  onRoad(x, z) {
    if (this.world.onRoad) return this.world.onRoad(x, z);
    for (const zr of HZ) { const x0 = zr === 240 ? -347 : -307, x1 = -x0; if (Math.abs(z - zr) < 7 && x > x0 && x < x1) return true; }
    for (const xr of VX) if (Math.abs(x - xr) < 7 && z > -307 && z < 247) return true;
    return false;
  }
  surfaceAt(x, z) {
    if (this.world.surfaceAt) return this.world.surfaceAt(x, z);
    if (this.onRoad(x, z)) return 'road';
    if (z > 251 && !(x > 335 && z < 266)) return 'sand';
    if (Math.abs(x) > 311 || z < -311) return 'grass';
    const i = Math.floor((x + 300) / 150), j = z < -150 ? 0 : z < 0 ? 1 : z < 150 ? 2 : 3;
    const grassy = { '0,0': 1, '2,0': 1, '3,0': 1, '0,1': 1, '0,2': 1, '0,3': 1 };
    for (const xr of VX) if (Math.abs(x - xr) < 11) return 'conc';
    for (const zr of HZ) if (Math.abs(z - zr) < 11) return 'conc';
    return grassy[i + ',' + j] ? 'grass' : 'conc';
  }
  // ------------------------------------------------ zaman & hava
  // sokak lambası yıldız parlamaları: tek Points nesnesi (tek draw call), dünya değişince yeniden kurulur
  lampGlare(lamp) {
    const W = this.world; if (!W) return;
    if (this._glareW !== W) { this._glareW = W; if (this._glare) { this.scene.remove(this._glare); this._glare.geometry.dispose(); }
      const ls = W.lamps || [], P = new Float32Array(ls.length * 3); ls.forEach((l, i) => { P[i * 3] = l.hx ?? l.x; P[i * 3 + 1] = (l.hy ?? 6.15) - 0.2; P[i * 3 + 2] = l.hz ?? l.z; });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      this._glare = new THREE.Points(g, this._glareMat || (this._glareMat = new THREE.PointsMaterial({ map: flareTex(), color: 0xffd9a0, size: 5.5, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
      this._glare.frustumCulled = false; this._glare.renderOrder = 3; this.scene.add(this._glare); }
    this._glare.visible = lamp > 0.35; this._glareMat.opacity = Math.min(1, (lamp - 0.35) * 2.2);
  }
  updateAtmosphere(dt) {
    const { x, z } = this.camT;
    const localEffects = this.detailedWeather;
    this.dust.visible = this.lampLevel < 0.82 && this.rain < 0.15 && localEffects;
    if (this.dust.visible) {
      const positions = this.dust.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        const px = x + ((i * 7.31) % 64) - 32 + Math.sin(i + M.windTime.value * 0.45) * 2.5;
        const pz = z + ((i * 13.83) % 64) - 32 + Math.cos(i + M.windTime.value * 0.28) * 1.8;
        positions.setXYZ(i, px, this.world.heightAt(px, pz) + 0.8 + ((i * 1.81) % 5), pz);
      }
      positions.needsUpdate = true;
    }

    this.streetLightTimer = (this.streetLightTimer ?? 0) - dt;
    if (this.streetLightTimer > 0) return;
    this.streetLightTimer = 0.2;
    const nearest = this.lampLevel > 0.25 && localEffects
      ? (this.world.lamps || []).map(lamp => [lamp, (lamp.x - x) ** 2 + (lamp.z - z) ** 2])
        .filter(([, distance]) => distance < 45 ** 2).sort((a, b) => a[1] - b[1])
      : [];
    this.streetLights.forEach((light, i) => {
      light.visible = localEffects;
      const lamp = nearest[i]?.[0];
      light.intensity = lamp ? 3.2 * this.lampLevel : 0;
      if (lamp) {
        const x = lamp.hx ?? lamp.x, z = lamp.hz ?? lamp.z;
        light.position.set(x, (lamp.hy ?? 6.15) - 0.35, z);
        light.target.position.set(x, this.world.heightAt(x, z), z);
      }
    });
  }
  startReload() {
    const p = this.player, W = WEAPONS[p.weapon]; if (!W || W.melee || p.reloadT > 0) return;
    const k = W.ammoKey; if ((this.mag[p.weapon] || 0) >= W.clip || !((this.ammo[k] || 0) > 0)) return;
    p.reloadT = W.reload || 1.5; this.audio.reload?.(p.weapon, p.reloadT);
  }
  setTime(h) {
    this.time = ((h % 24) + 24) % 24; let a = SKY[0], b = SKY[1];
    for (let i = 0; i < SKY.length - 1; i++) if (this.time >= SKY[i].h && this.time <= SKY[i + 1].h) { a = SKY[i]; b = SKY[i + 1]; break; }
    const t = (this.time - a.h) / (b.h - a.h || 1); const L = (k) => a[k] + (b[k] - a[k]) * t;
    this.atmosphereRain = this.rain;
    const storm = THREE.MathUtils.smoothstep(this.rain, 0.15, 0.75);
    const rainDim = 1 - this.rain * 0.35;
    this.sun.color.copy(C(a.sun, b.sun, t)).lerp(NIGHT_KEY, storm * 0.72);
    this.sun.intensity = L('si') * rainDim;
    this.hemi.color.copy(C(a.sky, b.sky, t)).lerp(NIGHT_SKY, storm * 0.84);
    this.hemi.groundColor.copy(C(a.gnd, b.gnd, t)).lerp(NIGHT_GROUND, storm * 0.84);
    this.hemi.intensity = L('hi') * (1 - this.rain * 0.15);
    this.scene.fog.color.copy(C(a.fog, b.fog, t)).lerp(NIGHT_FOG, storm);
    this.scene.fog.density = (L('density') + this.rain * 0.002) / (this.world?.fogScale || 1);
    this.scene.background.copy(C(a.background, b.background, t)).lerp(NIGHT_FOG, storm * 0.6);
    this.environmentIbl = Math.max(L('ibl'), storm * 0.88);
    this.worldEnvironment.update(this.environmentIbl, !this.paused);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.75, 0.54, this.environmentIbl);
    setReflectiveEnvironment(this.scene.environment);
    updateSurfaceWeather(this.rain, L('lamp'));
    this.sunEl = THREE.MathUtils.degToRad(L('el')); this.sunAz = THREE.MathUtils.degToRad(this.time < 12 ? 120 : 235);
    const lamp = Math.min(1, L('lamp') + this.rain * 0.4);
    this.lampLevel = lamp; this.env.night = lamp > 0.5; this.renderer.toneMappingExposure = L('exposure'); if (this.post) { this.post.mat.uniforms.warm.value = Math.max(0, 1 - lamp) * (this.time > 16 ? 1 : 0.4); this.post.mat.uniforms.night.value = Math.max(lamp, storm * 0.85); }
    for (const m of nightMats) m.emissiveIntensity = lamp * (m.userData.nightGain ?? 2.2);
    for (const m of lampMats) m.emissiveIntensity = lamp * 3.5;
    this.lampGlare(lamp);
    M.lightPool.opacity = lamp * 0.35;
    const lh = this.world.lighthouse?.userData; if (lh) { lh.beam.material.uniforms.opacity.value = lamp * 0.32; lh.lampRoom.material.emissiveIntensity = 0.3 + lamp * 3.5; }
  }
  setSeason(sn) {
    this.season = sn; this.snow = sn === 'winter';
    if (!this._folMaps) this._folMaps = M.foliage.map(m => m.map);
    const fol = { autumn: ['#c8742e', '#d9a040', '#b5582a', '#e0b050'], winter: ['#dbe4e8', '#e6eef2', '#cfdade', '#e2eaee'], spring: ['#e8a8c0', '#6d9a48', '#f0b8cc', '#7aa850'] }[sn];
    M.foliage.forEach((m, i) => { m.map = fol ? foliageTex(fol[i]) : this._folMaps[i]; m.needsUpdate = true; });
    M.grass.map = sn === 'winter' ? snowTex() : grassTex(); M.grass.color.set(sn === 'autumn' ? '#e6d49a' : '#ffffff'); M.grass.needsUpdate = true;
    M.hedge.color.set(sn === 'winter' ? '#d8e2e6' : sn === 'autumn' ? '#c89050' : '#ffffff');
    this.rainLines.material.color.set(this.snow ? 0xffffff : 0xb8d0ec); this.rainLines.material.opacity = this.snow ? 0.9 : 0.3;
  }
  setBonfire(x, z) {
    if (this.bonfire) { this.scene.remove(this.bonfire.mesh); this.bonfire = null; this.fireLight.intensity = 0; }
    if (x === undefined) return;
    const g = new THREE.Group(); const logM = new THREE.MeshLambertMaterial({ color: 0x5a3a22 }), stoneM = new THREE.MeshLambertMaterial({ color: 0x8a8478 });
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.3, 6), logM); l.rotation.z = Math.PI / 2 - 0.35; l.rotation.y = i * Math.PI / 4; l.position.y = 0.25; g.add(l); }
    for (let i = 0; i < 10; i++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2), stoneM); st.position.set(Math.cos(i / 10 * 6.28) * 0.75, 0.1, Math.sin(i / 10 * 6.28) * 0.75); g.add(st); }
    const blanket = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2), new THREE.MeshLambertMaterial({ color: 0xc9a27a })); blanket.rotation.x = -Math.PI / 2; blanket.position.set(2.4, 0.04, 0.6); g.add(blanket);
    g.position.set(x, 0, z); this.scene.add(g); this.bonfire = { x, z, mesh: g };
  }
  setRain(v, instant = false) { this.rainTarget = v; if (instant) this.rain = v; }
  initRain() {
    const count = 500;
    this.rainPos = new Float32Array(count * 6);
    this.drops = Array.from({ length: count }, () => ({
      x: Math.random() * 48 - 24, y: Math.random() * 28, z: Math.random() * 38 - 19,
      speed: 25 + Math.random() * 10,
    }));
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.rainLines = new THREE.LineSegments(this.rainGeo, new THREE.LineBasicMaterial({
      color: 0xb8d0ec, transparent: true, opacity: 0.3, depthWrite: false,
    }));
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    const ring = new THREE.RingGeometry(0.82, 1, 12);
    ring.rotateX(-Math.PI / 2);
    this.ringOpacity = new THREE.InstancedBufferAttribute(new Float32Array(50), 1).setUsage(THREE.DynamicDrawUsage);
    ring.setAttribute('ringOpacity', this.ringOpacity);
    const material = new THREE.MeshBasicMaterial({
      color: 0x98b4cb, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float ringOpacity; varying float vRingOpacity;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRingOpacity = ringOpacity;');
      shader.fragmentShader = 'varying float vRingOpacity;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= vRingOpacity;\n#include <opaque_fragment>');
    };
    this.rainRings = new THREE.InstancedMesh(ring, material, this.ringOpacity.count);
    this.rainRings.frustumCulled = false;
    this.rainRings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rainRings.count = 0;
    this.scene.add(this.rainRings);
    this.ringTransform = new THREE.Matrix4();
    this.ringDrops = [];
  }
  updateRain(dt) {
    this.rain += (this.rainTarget - this.rain) * Math.min(1, dt * 0.5);
    const on = this.rain > 0.05;
    this.rainLines.visible = on;
    this.env.wet = this.rain > 0.3;
    this.audio.setRain(this.rain > 0.3 && !this.snow ? this.rain : this.snow ? 0.1 : 0);
    updateSurfaceWeather(this.rain, this.lampLevel);
    const rings = on && !this.snow && this.detailedWeather;
    this.rainRings.visible = rings;
    if (!rings) this.ringDrops.length = this.rainRings.count = 0;
    if (!on) return;

    const { x: cx, z: cz } = this.camT;
    const baseY = this.camH ?? this.world.heightAt(cx, cz);
    const density = this.detailedWeather ? 500 : 210;
    const n = Math.floor(density * this.rain);
    const snow = this.snow;
    this.rainLines.material.opacity = snow ? 0.9 : THREE.MathUtils.lerp(0.22, 0.35, this.rain);
    const fall = snow ? 0.07 : 1;
    for (let i = 0; i < n; i++) {
      const d = this.drops[i];
      d.y -= d.speed * dt * fall;
      d.x += this.wind[0] * (snow ? 1.5 + Math.sin(d.speed + d.y * 0.3) * 2 : 4) * dt;
      d.z += this.wind[1] * 4 * dt * fall;
      const x = cx + THREE.MathUtils.euclideanModulo(d.x - cx + 24, 48) - 24;
      const z = cz + THREE.MathUtils.euclideanModulo(d.z - cz + 19, 38) - 19;
      if (d.y < 0) {
        if (rings && this.ringDrops.length < this.ringOpacity.count &&
            Math.abs(x - cx) < 18 && Math.abs(z - cz) < 12) {
          this.ringDrops.push({ x, z, y: this.world.heightAt(x, z) + 0.085, age: 0 });
        }
        d.y = 14 + Math.random() * 14;
        d.x = x;
        d.z = z;
      }
      const offset = i * 6;
      this.rainPos[offset] = x;
      this.rainPos[offset + 1] = baseY + d.y;
      this.rainPos[offset + 2] = z;
      this.rainPos[offset + 3] = x - this.wind[0] * 0.29;
      this.rainPos[offset + 4] = baseY + d.y + (snow ? 0.12 : 1.18);
      this.rainPos[offset + 5] = z - this.wind[1] * 0.29;
    }
    this.rainGeo.setDrawRange(0, n * 2);
    this.rainGeo.attributes.position.needsUpdate = true;
    if (!rings) return;

    let count = 0;
    for (const drop of this.ringDrops) {
      drop.age += dt;
      if (drop.age >= 0.4) continue;
      this.ringDrops[count] = drop;
      const progress = drop.age / 0.4;
      const size = 0.10 + progress * 0.5;
      this.ringTransform.makeScale(size, 1, size).setPosition(drop.x, drop.y, drop.z);
      this.rainRings.setMatrixAt(count, this.ringTransform);
      this.ringOpacity.setX(count++, Math.min(1, progress * 8) * (1 - progress) ** 2);
    }
    this.ringDrops.length = this.rainRings.count = count;
    this.rainRings.instanceMatrix.needsUpdate = true;
    this.ringOpacity.needsUpdate = true;
  }
  // ------------------------------------------------ görev işaretleri
  addMarker(x, z, color = 0xffd36a, label) {
    const mat = new THREE.MeshBasicMaterial({ map: (this._mt ||= (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 64; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 64); const t = new THREE.CanvasTexture(c); return t; })()), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(this.markerGeo, mat); m.position.set(x, this.world.heightAt(x, z) + 3, z); this.scene.add(m);
    const mk = { x, z, color, mesh: m, label }; this.markers.push(mk); return mk;
  }
  // yön oku: oyuncunun etrafında yerde, en son eklenen görev işaretini gösterir; yakına gelince kaybolur
  updateGuideArrow() {
    if (!this._garrow) { const sh = new THREE.Shape(); sh.moveTo(0, 1.1); sh.lineTo(0.75, -0.2); sh.lineTo(0.25, -0.2); sh.lineTo(0.25, -0.9); sh.lineTo(-0.25, -0.9); sh.lineTo(-0.25, -0.2); sh.lineTo(-0.75, -0.2); sh.closePath();
      const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); this._garrow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false })); this._garrow.renderOrder = 10; this.scene.add(this._garrow); }
    const A = this._garrow, mk = this.markers[this.markers.length - 1], P = this.playerCar || this.player;
    if (!mk || !P) { A.visible = false; return; }
    const dx = mk.x - P.x, dz = mk.z - P.z, d = Math.hypot(dx, dz); if (d < 9) { A.visible = false; return; }
    const R = this.playerCar ? 5.5 : 2.6, ux = dx / d, uz = dz / d, s = this.playerCar ? 1.6 : 0.9;
    A.visible = true; A.position.set(P.x + ux * R, 0.35, P.z + uz * R); A.rotation.y = Math.atan2(ux, uz); A.scale.setScalar(s * (1 + Math.sin(performance.now() / 220) * 0.08));
  }
  removeMarker(mk) { if (!mk) return; this.scene.remove(mk.mesh); this.markers = this.markers.filter(m => m !== mk); }
  clearMarkers() { for (const m of this.markers) this.scene.remove(m.mesh); this.markers = []; }
  // ------------------------------------------------ oyuncu
  enterVehicle(v, asPassengerOK = false) {
    const p = this.player;
    if (v.driver && !v.driver.isPlayer) {
      // araba çalma — sürücüyü indir
      const d = this.pop.ejectDriver(v, true); if (d) { d.knock(Math.cos(v.a) * 3, -Math.sin(v.a) * 3, 2); d.say('Arabam!', 2); }
      this.police.crime('carjack', v.x, v.z, { victim: v.driver }); if (v.isPolice) this.police.crime('hitCop', v.x, v.z, {});
    }
    v.ai = null; v.driver = p; p.vehicle = v; this.playerCar = v; this.lastCar = v; v.parked = false; this.audio.door();
    p.attackT = -1; this.tokens.clear();
  }
  exitVehicle() {
    const v = this.playerCar, p = this.player; if (!v) return;
    const { rx, rz, fx, fz } = axes(v.a); let ex = null, ez = null;
    // sırayla: sol kapı, sağ kapı, arka, ön, çaprazlar — duvar/araç/harita dışı olmayan ilk boş nokta
    const cands = [[rx, rz, v.hx + 0.8], [-rx, -rz, v.hx + 0.8], [-fx, -fz, v.hz + 0.9], [fx, fz, v.hz + 0.9], [rx - fx, rz - fz, v.hx + 1.6], [-rx - fx, -rz - fz, v.hx + 1.6], [rx + fx, rz + fz, v.hx + 1.6], [-rx + fx, -rz + fz, v.hx + 1.6], [rx, rz, v.hx + 2.4], [-rx, -rz, v.hx + 2.4]];
    for (const [dx, dz, d] of cands) { const l = Math.hypot(dx, dz) || 1, x = v.x + dx / l * d, z = v.z + dz / l * d; if (!this.blockedAt(x, z, 0.45, v)) { ex = x; ez = z; break; } }
    if (ex === null) for (let r = Math.max(v.hx, v.hz) + 1; r < 9 && ex === null; r += 0.8) for (let k = 0; k < 16; k++) { const an = k / 16 * Math.PI * 2, x = v.x + Math.sin(an) * r, z = v.z + Math.cos(an) * r; if (!this.blockedAt(x, z, 0.4, v)) { ex = x; ez = z; break; } }
    if (ex === null) { ex = v.x + rx * (v.hx + 0.8); ez = v.z + rz * (v.hx + 0.8); }
    p.vehicle = null; v.driver = null; this.playerCar = null; p.x = ex; p.z = ez; p.a = v.a; this.audio.door(); this.audio.setEngine(false, 0, 0); this.audio.setSkid(0);
    if (v.speed > 7) { p.knock(v.vx * 0.6, v.vz * 0.6, 3); p.hp -= 8; }
    v.in.throttle = 0; v.in.brake = 0; v.in.steer = 0;
  }
  // ---------------- GRAFİK KALİTESİ (otomatik / yüksek / orta / düşük / çok düşük)
  initQuality() {
    let pref = 'auto'; try { pref = localStorage.getItem('jack_quality') || 'auto'; } catch (e) { }
    this.effects = { outline: false, grainEnabled: false, grain: 0.6 };
    try {
      const saved = JSON.parse(localStorage.getItem('jack_visual_effects'));
      this.effects.outline = saved?.outline === true;
      this.effects.grainEnabled = saved?.grainEnabled === true;
      if (Number.isFinite(saved?.grain)) this.effects.grain = THREE.MathUtils.clamp(saved.grain, 0, 1);
    } catch { }
    this.qualityPref = pref === 'auto' || Object.prototype.hasOwnProperty.call(QUALITY, pref) ? pref : 'auto';
    const g = (this.gpuName || '').toLowerCase();
    this.softGPU = /swiftshader|llvmpipe|basic render|software/.test(g); this.weakGPU = /intel|uhd|iris|hd graphics|mali|adreno|powervr|radeon\(tm\) graphics|vega 8/.test(g);
    const start = this.qualityPref !== 'auto' ? this.qualityPref : this.mobile ? 'medium' : this.softGPU ? 'verylow' : this.weakGPU ? 'medium' : 'high';
    this.applyQuality(start, true);
    if (this.softGPU) setTimeout(() => this.ui.toast('⚠ Tarayıcıda <b>donanım hızlandırma kapalı</b> görünüyor — oyun ekran kartını kullanamıyor. Ayarlar → Sistem → "Grafik hızlandırmayı kullan" açın.', 'bad'), 2500);
  }
  applyQuality(level, silent) {
    const Q = QUALITY[level] || QUALITY.high, R = this.renderer; this.quality = level;
    this.simpleVehiclePaint = this.mobile && this.quality !== 'ultra';
    this.mobileLowEffects = this.mobile && Q.post === 0;
    this.detailedWeather = !this.mobile || level === 'high' || level === 'ultra';
    setDetailedWeather(this.detailedWeather);
    this.rainRings.visible = this.detailedWeather && this.rain > 0.05 && !this.snow;
    setAssetTextureSize(this.mobileLowEffects ? 512 : 1024, this.mobile);
    this.streetLightTimer = 0;
    this.updateAtmosphere(0);
    for (const vehicle of this.vehicles) vehicle.setPaintQuality(this.simpleVehiclePaint);
    const maxPixelRatio = this.mobile ? (Q.mobilePr ?? Q.pr) : Q.pr;
    R.setPixelRatio(Math.min(devicePixelRatio, maxPixelRatio)); R.setSize(innerWidth, innerHeight);
    const sh = Q.shadow; this.sun.castShadow = sh > 0;
    if (sh && this.sun.shadow.mapSize.x !== sh) { this.sun.shadow.mapSize.set(sh, sh); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    const type = Q.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; if (R.shadowMap.type !== type) { R.shadowMap.type = type; R.shadowMap.needsUpdate = true; this.scene?.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
    if (this.post) { this.post.dispose?.(); this.post = null; }
    if (Q.post !== 0) {
      try {
        const samples = this.mobile ? Math.min(2, Q.post) : Q.post;
        const bloom = Q.hdr && (!this.mobile || level === 'high' || level === 'ultra');
        this.post = new Post(R, samples, Q.hdr, bloom, this.effects);
        this.post.resize();
        const lamp = this.lampLevel ?? 0;
        this.post.mat.uniforms.night.value = Math.max(lamp, THREE.MathUtils.smoothstep(this.rain, 0.15, 0.75) * 0.85);
        this.post.mat.uniforms.warm.value = Math.max(0, 1 - lamp) * (this.time > 16 ? 1 : 0.4);
      } catch (error) {
        this.post?.dispose();
        this.post = null;
        console.warn('Grafik efektleri başlatılamadı', error);
      }
    }
    if (this.pop) { this.pop.trafficTarget = Math.round((this.mobile ? 10 : 14) * Q.pop); this.pop.pedTarget = Math.round((this.mobile ? 22 : 30) * Q.pop); }
    this.qFar = Q.far; this.camera.far = 700 * Q.far; this.camera.updateProjectionMatrix(); if (this.post) this.post.mat.uniforms.cameraFar.value = this.camera.far;
    this._fps = { t: 0, n: 0, sinceChange: 0, stableSamples: 0 };
    if (!silent) this.ui.toast(`🖥 Grafik: <b>${Q.label}</b>`);
  }
  setQualityPref(pref) {
    this.qualityPref = pref; try { localStorage.setItem('jack_quality', pref); } catch (e) { } this.applyQuality(pref === 'auto' ? this.quality : pref);
    const wantPbr = !this.mobile || pref === 'high' || pref === 'ultra';
    if (wantPbr !== this.pbr) this.ui?.toast(`🎨 Malzeme kalitesi (${wantPbr ? 'gerçekçi PBR' : 'hafif'}) oyunu yeniden açınca uygulanır.`);
  }
  setVisualEffects(effects) {
    Object.assign(this.effects, effects);
    this.post?.setEffects(this.effects);
    try { localStorage.setItem('jack_visual_effects', JSON.stringify(this.effects)); } catch { }
  }
  monitorFps(rawDt) {
    if (this.paused || document.hidden || this.qualityPref !== 'auto' || rawDt > 0.5) return;
    const F = this._fps;
    F.t += rawDt;
    F.n++;
    F.sinceChange += rawDt;
    if (F.t < 3) return;

    const fps = Math.round((F.n / F.t) * 100) / 100;
    F.t = 0;
    F.n = 0;
    this.fps = fps;
    // Bekleme sırasında da ölçerek 30 FPS kilidini ilk düşüşten önce yakala.
    F.stableSamples = fps >= 25 && fps <= 34 ? F.stableSamples + 1 : 0;
    if (F.sinceChange < 10 || F.stableSamples >= 3 || fps >= 40) return;

    const order = ['ultra', 'high', 'medium', 'low', 'verylow'];
    const index = order.indexOf(this.quality);
    if (index < 0 || index === order.length - 1) return;
    const next = order[index + 1];
    this.applyQuality(next, true);
    this.ui.toast(`🖥 Akıcılık için grafik kalitesi düşürüldü: <b>${QUALITY[next].label}</b> (Duraklat → Grafik)`);
  }
  // DRIFT PUANI: kayarak virajı al → puan birikir, kombo büyür; drift bitince paraya döner. Çarparsan puan yanar.
  updateDrift(v, dt) {
    const D = this.drift || (this.drift = { pts: 0, t: 0, off: 0, combo: 1, el: null, hp: v.hp });
    if (!D.el) { D.el = document.createElement('div'); D.el.id = 'drift'; document.body.appendChild(D.el); }
    const { fx, fz, rx, rz } = axes(v.a); const vF = v.vx * fx + v.vz * fz, vR = v.vx * rx + v.vz * rz; const ang = Math.atan2(Math.abs(vR), Math.abs(vF)); const sp = Math.hypot(vF, vR);
    const surf = this.surfaceAt ? this.surfaceAt(v.x, v.z) : 'road'; const crashed = v.hp < D.hp - 2.5; D.hp = v.hp;
    if (crashed && D.pts > 0) { D.el.innerHTML = `<b style="color:#ff6a5a">DRIFT YANDI</b>`; D.el.className = 'show'; D.pts = 0; D.t = 0; D.combo = 1; clearTimeout(D.h); D.h = setTimeout(() => D.el.className = '', 1200); return; }
    if (sp > 9 && ang > 0.26 && ang < 1.4 && surf !== 'grass' && surf !== 'sand' && !this.mission?.active) {
      D.off = 0; D.t += dt; D.combo = 1 + Math.min(4, Math.floor(D.t / 1.5)); D.pts += dt * sp * ang * 12 * D.combo; if (v.K.nitro) v.nitro = Math.min(1, (v.nitro || 0) + dt * 0.06);
      D.el.innerHTML = `DRIFT <b>${Math.round(D.pts).toLocaleString('tr-TR')}</b> <small>x${D.combo}</small>`; D.el.className = 'show'; clearTimeout(D.h);
    } else if (D.pts > 0) {
      D.off += dt; if (D.off > 0.9) { const mult = this.story?.tlConverted ? 35 : 1; const cash = Math.round(D.pts / 25) * mult; if (cash > 0) { this.money += cash; this.story.bestDrift = Math.max(this.story.bestDrift || 0, Math.round(D.pts)); D.el.innerHTML = `DRIFT <b>${Math.round(D.pts).toLocaleString('tr-TR')}</b> → <span style="color:#7bd389">+${this.cur}${cash.toLocaleString('tr-TR')}</span>`; } D.pts = 0; D.t = 0; D.combo = 1; D.h = setTimeout(() => D.el.className = '', 1600); }
    }
  }
  // Kameradan noktaya ışın: arada gerçek bir bina/çatı var mı? (yağmur, ışık lekesi, gölge gibi saydam şeyler sayılmaz)
  occluded(x, y, z) {
    if (!this._occ || this._occ.w !== this.world) { const list = []; this.world.group.traverse(o => { if (!o.isMesh) return; const m = [].concat(o.material); if (m.some(q => q.transparent || q.depthWrite === false)) return; o.geometry.computeBoundingBox?.(); const bb = o.geometry.boundingBox; if (bb && bb.max.y - bb.min.y > 2.2) list.push(o); }); this._occ = { w: this.world, list, rc: new THREE.Raycaster() }; }
    const O = this._occ, cam = this.camera.position, dir = new THREE.Vector3(x - cam.x, y - cam.y, z - cam.z); const dist = dir.length(); if (dist < 1) return false; dir.divideScalar(dist);
    O.rc.set(cam, dir); O.rc.far = dist - 0.6; O.rc.firstHitOnly = true; const hit = O.rc.intersectObjects(O.list, false); return hit.length > 0;
  }
  blockedAt(x, z, r = 0.45, ignore = null) {
    const b = this.world.bounds; if (!isFinite(x) || !isFinite(z) || (b && (x < b.x0 + 2 || x > b.x1 - 2 || z < b.z0 + 2 || z > b.z1 - 2))) return true;
    const tmp = []; this.world.statics.query(x, z, r + 1, tmp);
    for (const s of tmp) { if (s.tag === 'pole') continue; const c = s.type === 'obb' ? circleVsObb(x, z, r, s) : circleVsCircle(s.x, s.z, s.r, x, z, r); if (c) return true; }
    for (const v of this.vehicles) { if (v === ignore || Math.abs(v.x - x) > 6 || Math.abs(v.z - z) > 6) continue; if (circleVsObb(x, z, r, v.obb())) return true; }
    return false;
  }
  // güvenlik ağı: oyuncu/araç NaN olur ya da haritanın dışına fırlarsa son güvenli noktaya geri al
  safetyNet(dt) {
    for (const v of this.vehicles) if (!isFinite(v.x) || !isFinite(v.z) || !isFinite(v.vx) || !isFinite(v.vz) || !isFinite(v.a) || !isFinite(v.w)) { if (v === this.playerCar) { const s = this._safe || this.world.L.jackHome || { x: 0, z: 0 }; v.x = s.x; v.z = s.z; } else if (!isFinite(v.x) || !isFinite(v.z)) { v._bad = true; } v.vx = v.vz = 0; v.w = 0; if (!isFinite(v.a)) v.a = 0; }
    { const bad = this.vehicles.filter(v => v._bad && v !== this.playerCar); for (const v of bad) { try { if (v.driver && v.driver !== this.player) { v.driver.vehicle = null; this.removePed?.(v.driver); } this.removeVehicle(v); } catch (e) { } } }
    for (const p of [...this.peds]) if (p !== this.player && !p.vehicle && (!isFinite(p.x) || !isFinite(p.z) || !isFinite(p.y))) { if (!p.persistent && !p.mission) { try { this.removePed(p); } catch (e) { } } else { p.x = p._gx ?? this.player.x + 20; p.z = p._gz ?? this.player.z; p.y = 0; p.vx = p.vz = 0; p.fly = null; } }
    const pp = this.playerPos(), b = this.world.bounds; const obj = this.playerCar || this.player;
    const bad = !isFinite(pp.x) || !isFinite(pp.z) || (b && (pp.x < b.x0 - 5 || pp.x > b.x1 + 5 || pp.z < b.z0 - 5 || pp.z > b.z1 + 5));
    if (bad) {
      const s = this._safe && this._safe.world === this.worldName ? this._safe : (this.world.L.hospital || this.world.L.jackHome || { x: 0, z: 0 });
      // aynı anda tekrar tekrar düzeltme gerekiyorsa (kilitlenme döngüsü): oyuncuyu tamamen sıfırla ve güvenli bir kaldırım noktasına koy
      const now = performance.now(); this._fixT = (this._fixT || []).filter(t => now - t < 2500); this._fixT.push(now);
      if (this._fixT.length >= 3) { const P = this.player; console.warn('safetyNet döngüsü', { x: P.x, z: P.z, vx: P.vx, vz: P.vz, veh: !!P.vehicle, car: !!this.playerCar, fly: !!P.fly, safe: this._safe });
        if (this.playerCar) { try { this.exitVehicle(); } catch (e) { } } this.playerCar = null; P.vehicle = null; P.fly = null; P.down = false; P.dead = false; P.vx = P.vz = 0; P.y = 0; P.attackT = -1; P.stagger = 0; P.root.rotation.set(0, 0, 0); P.root.position.y = 0; P.mesh.visible = true;
        const segs = this.world.sidewalkSegs || []; let best = null, bd = 1e9; const ref = isFinite(P.x) ? P : (this.world.L.jackHome || { x: 0, z: 0 });
        for (const sg of segs) { const x = (sg.ax ?? sg.x0 ?? sg.x), z = (sg.az ?? sg.z0 ?? sg.z); if (!isFinite(x) || !isFinite(z)) continue; const d = Math.hypot(x - ref.x, z - ref.z); if (d < bd && !this.blockedAt(x, z, 0.4)) { bd = d; best = { x, z }; } }
        const t = best || this.world.L.jackHome || { x: 0, z: 0 }; P.x = t.x; P.z = t.z; this._safe = { x: t.x, z: t.z, world: this.worldName }; this._fixT = []; this.camT.set(t.x, 0, t.z); this.ui.toast('↺ Konum sıfırlandı'); return; }
      obj.x = s.x; obj.z = s.z; if (this.playerCar) { const v = this.playerCar; v.vx = v.vz = 0; v.w = 0; if (s.a !== undefined) v.a = s.a; } else { this.player.fly = false; this.player.down = false; this.player.vx = this.player.vz = 0; }
      this.camT.set(s.x, 0, s.z); this.ui.toast('↺ Konum düzeltildi'); return;
    }
    this._safeT = (this._safeT || 0) - dt;
    if (this._safeT <= 0) { this._safeT = 0.5; if (!this.player.fly && !this.player.down && !this.blockedAt(pp.x, pp.z, 0.45, this.playerCar)) this._safe = { x: pp.x, z: pp.z, a: this.playerCar?.a, world: this.worldName }; }
  }
  nearestVehicle(r = 3.6) {
    let best = null, bd = r; const p = this.player;
    for (const v of this.vehicles) { if (v.exploded) continue; const d = Math.hypot(v.x - p.x, v.z - p.z) - v.hx; if (d < bd) { bd = d; best = v; } }
    return best;
  }
  nearestPed(r = 3) {
    let best = null, bd = r; const p = this.player;
    for (const q of this.peds) { if (q.vehicle || q.dead || q.down || q.noTalk) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  updatePlayer(dt) {
    const I = this.input, p = this.player;
    if (this.cutscene) { if (this.playerCar) { const v = this.playerCar; v.in.throttle = 0; v.in.brake = 1; v.in.steer = 0; v.in.hand = false; } else p.move(0, 0, 0, dt); return; }
    if (p.dead) return;
    // silah seçimi
    for (let i = 0; i < WEAPON_KEYS.length; i++) if (I.hit(String((i + 1) % 10))) { const w = WEAPON_KEYS[i]; if (this.owned[w]) { p.setWeaponMesh(w); this.ui.toast(WEAPONS[w].icon + ' ' + WEAPONS[w].name); } }
    if (I.hit('tab') || I.mouse.wheelHit) { const ow = WEAPON_KEYS.filter(k => this.owned[k]); const i = ow.indexOf(p.weapon); p.setWeaponMesh(ow[(i + 1) % ow.length]); }
    if (this.playerCar) {
      const v = this.playerCar;
      v.in.throttle = I.down('w', 'arrowup') ? 1 : 0; v.in.brake = I.down('s', 'arrowdown') ? 1 : 0;
      v.in.steer = (I.down('d', 'arrowright') ? 1 : 0) - (I.down('a', 'arrowleft') ? 1 : 0); v.in.hand = I.down(' '); v.in.nitro = I.down('shift', 'n'); this.updateDrift(v, dt);
      if (I.touch.active && Math.hypot(I.touch.mx, I.touch.mz) > 0.15) { const t = I.touch; v.in.steer = Math.max(-1, Math.min(1, t.mx * 1.4)); v.in.throttle = t.mz < -0.25 ? 1 : v.in.throttle; v.in.brake = t.mz > 0.35 ? 1 : v.in.brake; }
      if (I.hit('h')) { this.audio.horn(); for (const q of this.peds) if (!q.vehicle && q.role === 'civ' && Math.hypot(q.x - v.x, q.z - v.z) < 12 && q.state === 'walk') { q.say('Hey!', 1); } }
      if (I.hit('f')) this.exitVehicle();
      const fwd = v.fwdSpeed; this.audio.engineUpdate({ rpmN: v.K.spec && !v.K.spec.ev ? v.rpm / v.K.spec.red : null, gear: v.gear, on: !v.broken, hp: v.hp, speed: fwd, maxV: v.K.maxV, throttle: v.in.throttle || (v.in.brake && fwd < 0.5 ? 1 : 0), reverse: fwd < -0.5, slip: v.skidding && v.in.throttle, kind: v.K.eng, surface: this.surfaceAt ? this.surfaceAt(v.x, v.z) : 'road', dt }); this.audio.setSkid(v.skidding ? 1 : 0);
      this.ui.setPrompt(v.broken ? '[F] Hemen in!' : '');
      return;
    }
    // yaya hareketi
    let mx = (I.down('d', 'arrowright') ? 1 : 0) - (I.down('a', 'arrowleft') ? 1 : 0), mz = (I.down('s', 'arrowdown') ? 1 : 0) - (I.down('w', 'arrowup') ? 1 : 0);
    if (this.input.touch.active && Math.hypot(this.input.touch.mx, this.input.touch.mz) > 0.05) { mx = this.input.touch.mx; mz = this.input.touch.mz; }
    { const yw = this.world.camYaw || 0; if (yw) { const c = Math.cos(yw), sn = Math.sin(yw); const nx = mx * c + mz * sn, nz = -mx * sn + mz * c; mx = nx; mz = nz; } }
    const sprint = I.down('shift') || (I.touch.active && Math.hypot(mx, mz) > 0.95); const sp = p.stagger > 0 ? 1.5 : sprint ? 7.6 : 5.0;
    const W = WEAPONS[p.weapon]; const gun = !W.melee;
    // nişan
    this.groundPlane.constant = -((p.y || 0) + 1.2); this.raycaster.setFromCamera(new THREE.Vector2(I.mouse.nx, I.mouse.ny), this.camera); this.raycaster.ray.intersectPlane(this.groundPlane, this.aim);
    const aimA = Math.atan2(this.aim.x - p.x, this.aim.z - p.z);
    const tFire = I.touch.active && I.touch.fire;
    if (tFire && gun && this.touch) { const t = this.touch.autoAim(); this.aim.set(t.x, 1.2, t.z); }
    const aimA2 = Math.atan2(this.aim.x - p.x, this.aim.z - p.z);
    p.aiming = gun && (I.mouse.down || I.mouse.right || tFire);
    if (p.canAct) {
      p.move(mx, mz, sp, dt, !p.aiming);
      if (p.aiming) p.faceTo(tFire ? aimA2 : aimA, dt, 20);
    }
    const mClick = I.mouse.clicked && !I.touch.active;
    if (p.canAct && (mClick || I.hit('q') || (gun && (I.mouse.down && !I.touch.active || tFire)))) {
      if (W.melee) {
        // hedef kilidi
        let tgt = null, bd = 2.6; for (const q of this.peds) { if (q.vehicle || q.dead || q.down) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; tgt = q; } }
        if (tgt) p.a = Math.atan2(tgt.x - p.x, tgt.z - p.z); else if (mClick) p.a = aimA;
        if (p.startAttack()) this.audio.whoosh();
      } else if (this.combat.cool <= 0) {
        // şarjör sistemi: yarı otomatikte her tık bir atış (basılı tutunca da ritimle), tam otomatikte basılı tut
        const k = W.ammoKey, w = p.weapon; if (this.mag[w] == null) { const got = Math.min(W.clip, this.ammo[k] || 0); this.mag[w] = got; this.ammo[k] = (this.ammo[k] || 0) - got; }
        if (p.reloadT > 0) { }
        else if (this.mag[w] > 0) { this.mag[w]--; this.combat.cool = W.rate; this.combat.fire(p, this.aim.x - p.x, this.aim.z - p.z); if (this.mag[w] === 0 && this.ammo[k] > 0) this.startReload(); }
        else if (this.ammo[k] > 0) this.startReload();
        else if (I.mouse.clicked || I.hit('q')) { this.ui.toast('Mermi yok!'); this.audio.dryFire?.(); }
      }
    }
    if (I.hit('r') && gun) this.startReload();
    if (I.hit('h') && this.police.stars > 0 && !this.police.surrender()) this.ui.toast(this.police.stars > 3 ? 'Bu kadar aranırken teslim olamazsın — kaç!' : 'Teslim olmak için araçtan in.', 'warn');
    if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) { p.reloadT = 0; const W2 = WEAPONS[p.weapon], k = W2?.ammoKey; if (k) { const need = W2.clip - (this.mag[p.weapon] || 0), got = Math.min(need, this.ammo[k]); this.ammo[k] -= got; this.mag[p.weapon] = (this.mag[p.weapon] || 0) + got; } } }
    // etkileşim
    const car = this.nearestVehicle(); const ped = this.nearestPed(2.8);
    let prompt = '';
    if (car && !this.lockCar) prompt = car.driver ? '[F] Arabayı çal' : car.exploded ? '' : '[F] Bin';
    if (ped && ped.role !== 'police' && ped.state !== 'fight') prompt += (prompt ? '   ' : '') + '[E] Konuş';
    if (!this.interact && !this.mission?.busy) for (const si of this.staticInteracts || []) { if ((si.world !== this.worldName && si.world !== 'any') || (si.cond && !si.cond())) continue; const q = si.pos(); if (q && Math.hypot(q.x - p.x, q.z - p.z) < (si.r || 3)) { this.interact = { x: q.x, z: q.z, r: si.r || 3, label: si.label(), fn: si.fn, auto: true }; break; } }
    if (this.interact?.auto && Math.hypot(this.interact.x - p.x, this.interact.z - p.z) > 4) this.interact = null;
    if (this.interact && Math.hypot(this.interact.x - p.x, this.interact.z - p.z) < (this.interact.r || 2.5)) prompt = this.interact.label;
    // siper (C)
    if (I.hit('c')) { if (p.cover) p.cover = false; else { const near = this.world.statics.query(p.x, p.z, 2, []).some(s2 => s2.type === 'obb' ? Math.abs(p.x - s2.x) < s2.hx + 1.4 && Math.abs(p.z - s2.z) < s2.hz + 1.4 : Math.hypot(p.x - s2.x, p.z - s2.z) < s2.r + 1.4) || this.vehicles.some(v => Math.hypot(v.x - p.x, v.z - p.z) < 3.4); if (near) { p.cover = true; this.ui.toast('Siperdesin — mermilerin çoğu ıskalar (C: çık)'); } else this.ui.toast('Siper için bir duvar/araç yanına geç'); } }
    if (p.cover && (Math.hypot(mx, mz) > 0 && sprint)) p.cover = false;
    p.root.scale.y = (p.cover ? 0.68 : 1) * p.scale;
    this.ui.setPrompt(prompt);
    if (I.hit('e')) {
      if (this.interact && Math.hypot(this.interact.x - p.x, this.interact.z - p.z) < (this.interact.r || 2.5)) { const f = this.interact.fn; this.interact = null; f(); }
      else if (ped && ped.state !== 'fight') this.talkTo(ped);
    }
    if (I.hit(' ') && !this.playerCar) p.jump();
    if (I.hit('f') && car && !this.lockCar && !car.exploded) { if (!this.carFilter || this.carFilter(car)) this.enterVehicle(car); }
  }
  talkTo(q) {
    const p = this.player; q.state = 'talk'; q.stateT = 0; p.a = Math.atan2(q.x - p.x, q.z - p.z);
    const greet = ['Selam!', 'Merhaba, n\'aber?', 'İyi akşamlar!', 'Hey, nasıl gidiyor?'][(Math.random() * 4) | 0];
    p.say(greet, 2.2);
    if (q.onTalk) { q.onTalk(); return; }
    if (this.world.talk && !q.lines) { this.world.talk(q, this); return; }
    setTimeout(() => q.say(q.lines ? q.lines[(Math.random() * q.lines.length) | 0] : CHATTER[(Math.random() * CHATTER.length) | 0], 3.2), 700);
  }
  onPlayerDeath() {
    if (this.dying) return; this.dying = true; this.ui.toast('YARALANDIN', 'bad');
    const mission = this.mission;
    setTimeout(() => { if (this.mission !== mission) return; this.dying = false; if (mission?.active) mission.fail('Jack ağır yaralandı.'); else this.respawn('hospital'); }, 2200);
  }
  busted() {
    if (this.dying) return; this.dying = true; this.ui.banner('TUTUKLANDIN', '#4a7fd4');
    const mission = this.mission;
    setTimeout(() => { if (this.mission !== mission) return; this.dying = false; if (mission?.active) mission.fail('Polis Jack\'i yakaladı.'); else { this.money = Math.max(0, this.money - 50); this.respawn('police'); } }, 2200);
  }
  respawn(where) {
    const p = this.player; const L = this.world.L; let s = where === 'police' ? (L.police || L.hospital) : (L.hospital || L.square || L.dorm || L.campSpot || { x: 0, z: 0 });
    if (this.playerCar) this.exitVehicle();
    p.dead = false; p.down = false; p.fly = null; p.hp = 100; p.root.rotation.set(0, 0, 0); p.root.position.y = 0; p.x = s.x; p.z = s.z + 1.5; this.camT.set(p.x, 0, p.z);
    this.police.clear(); this.ui.fade(1.6, where === 'police' ? 'Karakolda serbest bırakıldın' : (L.hospital ? 'Hastanede uyandın' : 'Kendine geldin'));
    if (where !== 'police' && L.hospital) { const fee = Math.min(this.money, this.worldName === 'trabzon' ? 1500 : 100); this.money -= fee; for (const k in this.ammo) this.ammo[k] = Math.floor(this.ammo[k] * 0.7); setTimeout(() => this.ui.toast(`🏥 Tedavi ücreti: ${this.worldName === 'trabzon' ? '₺' : '$'}${fee} · mermilerin bir kısmı kayboldu`, 'warn'), 1500); }
    this.side?.cancel?.('Yaralandın');
  }
  explosionDamage(x, z, src) {
    for (const q of [...this.peds, this.player]) { if (q.vehicle) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < 7) { const k = 1 - d / 7; this.combat.damagePed(q, null, 120 * k, (q.x - x) / (d || 1), (q.z - z) / (d || 1), 'blast'); if (!q.dead) q.knock((q.x - x) / (d || 1) * 10 * k, (q.z - z) / (d || 1) * 10 * k, 6 * k); } }
    for (const v of this.vehicles) { if (v === src) continue; const d = Math.hypot(v.x - x, v.z - z); if (d < 9) { const k = 1 - d / 9; v.vx += (v.x - x) / (d || 1) * 8 * k; v.vz += (v.z - z) / (d || 1) * 8 * k; v.applyDamage(40 * k, 'left', 0, 0, 10 * k, this.env); } }
    if (this.playerCar === src) { this.exitVehicle(); }
    if (src?.driver?.isPlayer === false && src.driver) { /* sürücü */ }
  }
  polaroidThought() {
    const L = this.world.L, p = this.playerPos(); const near = (k, r = 40) => L[k] && Math.hypot(p.x - L[k].x, p.z - L[k].z) < r;
    const ch = this.story?.chapter || 2; const night = this.env.night, rain = this.rain > 0.3;
    if (ch <= 2) {
      if (near('hilltop')) return 'Burada ona söyledim. Güneş batarken… sesim titriyordu ama o gülümsedi.';
      if (near('books')) return 'Kitapçının ışığı yanıyor. Belki şu an pencerede çiziyor.';
      if (near('lighthouse')) return 'Feneri ona da göstermeliyim. Bu sefer dilek tutmaya gerek yok.';
      if (p.z > 250) return 'Ateşin çıtırtısı hâlâ kulağımda. Bu fotoğraf o gecenin kokusunu taşıyor.';
      if (near('library')) return 'O pencerenin önünde bir yıl boyunca tek kelime edemedim.';
      if (rain) return 'Yağmur yağınca onun çizim defteri aklıma geliyor.';
      if (night) return 'Yarın Boston. Ama bu fotoğraf cebimde olduğu sürece burası hep yanımda.';
      return 'Simena ve ben. Oakridge, ağustos. Hiç bitmesin istediğim iki ay.';
    }
    if (!this.story.lastCall) return near('dorm') ? 'Bu akşam ona kampüsü anlatacağım. Kırmızı tuğlaları sever.' : 'Kış tatiline üç ay var. Fotoğraftaki ateş hâlâ sıcak.';
    if (near('vinceBar') || near('gunShop') || near('fightClub')) return 'Burada bu fotoğrafı çıkarmak bile yanlış geliyor. O bu Jack\'i tanımazdı.';
    if (near('bars')) return 'Neonlar, kahkahalar, kalabalık… ve ben yine cebimdeki kareye bakıyorum.';
    if (near('stadium', 90)) return 'Herkes bir şeye bağırıyor. Ben bir sahildeki sessizliği özlüyorum.';
    if (this.playerPos().x > 480) return 'Liman suyu karanlık. Oakridge\'in denizi daha maviydi. Ya da ben öyle hatırlıyorum.';
    if (rain) return 'Yağmur her şeyi ona benzetiyor. Neden hâlâ cebimde taşıyorum bunu?';
    if (night) return 'Şehrin ışıkları çok parlak. O sahildeki ateş kadar sıcak değil hiçbiri.';
    return 'Bir daha hiç konuşmadık. Ama gülüşü hâlâ burada, bu küçük karenin içinde.';
  }
  // ------------------------------------------------ fizik
  // Sabit zaman adımı (1/120 sn): sonuç kare hızından bağımsız (30/60/144 FPS aynı yol). Araç gövdeleri iki fizik
  // adımı arasında enterpolasyonla çizilir; yüksek yenileme hızlı ekranlarda takılma olmaz.
  advancePhysics(dt) {
    const STEP = 1 / 120;
    this._pacc = Math.min((this._pacc || 0) + dt, STEP * 8); this.fdt = STEP;
    while (this._pacc >= STEP - 1e-9) {
      for (const v of this.vehicles) { v._px = v.x; v._pz = v.z; v._py = v.y; v._pa = v.a; }
      this.physics(STEP); this._pacc -= STEP;
    }
    const al = Math.max(0, Math.min(1, this._pacc / STEP));
    for (const v of this.vehicles) if (v.mesh && v._px !== undefined) {
      let da = v.a - v._pa; da = Math.atan2(Math.sin(da), Math.cos(da));
      v.mesh.position.set(v._px + (v.x - v._px) * al, v._py + (v.y - v._py) * al, v._pz + (v.z - v._pz) * al); v.mesh.rotation.y = v._pa + da * al;
    }
  }
  physics(dt) {
    const vs = this.vehicles, tmp = [];
    for (const v of vs) v.update(dt, this.env);
    // araç-araç
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) {
      const A = vs[i], B = vs[j]; const dx = B.x - A.x, dz = B.z - A.z; if (dx * dx + dz * dz > 49) continue;
      const c = obbVsObb(A.obb(), B.obb()); if (!c) continue; this.resolve(A, B, c);
    }
    // araç-statik
    for (const v of vs) {
      const o = v.obb(); this.world.statics.query(v.x, v.z, 4, tmp);
      for (const s of tmp) {
        let c;
        if (s.type === 'obb') c = obbVsObb(o, s); else c = circleVsObb(s.x, s.z, s.r, o);
        if (!c) continue;
        // normal A(araç)'tan B(statik)'e
        this.resolve(v, null, c); o.x = v.x; o.z = v.z; o.a = v.a;
      }
    }
    // yaya-araç, yaya-statik, yaya-yaya
    const all = this.peds.filter(p => !p.vehicle); if (!this.player.vehicle) all.push(this.player);
    for (const p of all) {
      if (p.fly) continue;
      for (const v of vs) {
        if (Math.abs(v.x - p.x) > 4 || Math.abs(v.z - p.z) > 4) continue;
        if (p.air && p.air.h > 0.75 && (v.K?.mass || 1200) < 3000) continue; // kaputun/bagajın üstünden atlar (otobüs/kamyon hariç)
        const c = circleVsObb(p.x, p.z, p.radius, v.obb()); if (!c) continue;
        // temas noktasındaki araç hızı
        const rxp = c.cx - v.x, rzp = c.cz - v.z; const pvx = v.vx + v.w * rzp, pvz = v.vz - v.w * rxp;
        const rel = pvx * c.nx + pvz * c.nz; const sp = Math.hypot(pvx, pvz);
        if (rel > 3.2 && !p.down && !p.dead) this.runOver(p, v, sp, c);
        else if (p.down && sp > 2) { p.x += c.nx * c.depth; p.z += c.nz * c.depth; if (sp > 4 && !p.dead) { this.combat.damagePed(p, v.driver?.isPlayer ? this.player : null, sp * 2 * this.fdt, c.nx, c.nz, 'car'); } }
        else { p.x += c.nx * c.depth; p.z += c.nz * c.depth; }
      }
      this.world.statics.query(p.x, p.z, 1.5, tmp);
      for (const s of tmp) {
        if (p.air && p.air.h > 0.5 && (s.tag === 'fence' || s.tag === 'low')) continue; // alçak çit/bariyer
        const c = s.type === 'obb' ? circleVsObb(p.x, p.z, p.radius, s) : circleVsCircle(s.x, s.z, s.r, p.x, p.z, p.radius);
        if (c) { p.x += c.nx * c.depth; p.z += c.nz * c.depth; }
      }
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if (a.down || b.down || a.dead || b.dead) continue; const dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > 0.8 || Math.abs(dz) > 0.8) continue;
      const c = circleVsCircle(a.x, a.z, a.radius, b.x, b.z, b.radius); if (c) { a.x -= c.nx * c.depth / 2; a.z -= c.nz * c.depth / 2; b.x += c.nx * c.depth / 2; b.z += c.nz * c.depth / 2; }
    }
  }
  runOver(p, v, sp, c) {
    const byPlayer = v.driver?.isPlayer;
    if (sp > 6.5) {
      const dmg = sp * 7; this.combat.damagePed(p, byPlayer ? this.player : v.driver, dmg, c.nx, c.nz, 'car');
      if (!p.fly) p.knock(v.vx * 1.05 + c.nx * 2, v.vz * 1.05 + c.nz * 2, 3 + sp * 0.35);
      this.fx.bloodBurst(p.x, 1, p.z, c.nx, c.nz); this.audio.punch(p.x, p.z, true); this.audio.crash(p.x, p.z, 3);
      v.vx *= 0.9; v.vz *= 0.9; v.applyDamage(1.5, 'front', 0, v.hz, 4, this.env);
      if (byPlayer) { this.shake(0.4); if (p.role === 'civ' || p.role === 'story') this.police.crime(p.dead ? 'murder' : 'runover', p.x, p.z, { victim: p }); if (p.role === 'police') this.police.crime('killCop', p.x, p.z, { victim: p }); }
    } else {
      // düşük hız: sendelet / it
      p.x += c.nx * (c.depth + 0.25); p.z += c.nz * (c.depth + 0.25); p.stagger = 0.5;
      if (sp > 4.2) { p.knock(c.nx * sp * 0.7, c.nz * sp * 0.7, 2.5); this.combat.damagePed(p, byPlayer ? this.player : null, sp * 2.5, c.nx, c.nz, 'car'); if (byPlayer && p.role === 'civ') this.police.crime('runover', p.x, p.z, { victim: p }); }
      else if (p.role === 'civ' && p.state === 'walk' && Math.random() < 0.05) p.say('Dikkat etsene!', 1.5);
    }
  }
  resolve(A, B, c) {
    const e = 0.22, mA = A.mass, mB = B ? B.mass : Infinity, iA = 1 / mA, iB = B ? 1 / mB : 0;
    const IA = 1 / A.inertia, IB = B ? 1 / B.inertia : 0;
    const rAx = c.cx - A.x, rAz = c.cz - A.z, rBx = B ? c.cx - B.x : 0, rBz = B ? c.cz - B.z : 0;
    const vAx = A.vx + A.w * rAz, vAz = A.vz - A.w * rAx; const vBx = B ? B.vx + B.w * rBz : 0, vBz = B ? B.vz - B.w * rBx : 0;
    const rvx = vBx - vAx, rvz = vBz - vAz; const vn = rvx * c.nx + rvz * c.nz;
    // konum düzeltme
    const tot = iA + iB; const corr = Math.max(0, c.depth - 0.01) / tot * 0.9;
    A.x -= c.nx * corr * iA; A.z -= c.nz * corr * iA; if (B) { B.x += c.nx * corr * iB; B.z += c.nz * corr * iB; }
    if (vn > 0) return;
    const rnA = rAz * c.nx - rAx * c.nz, rnB = rBz * c.nx - rBx * c.nz;
    const j = -(1 + e) * vn / (iA + iB + rnA * rnA * IA + rnB * rnB * IB);
    A.vx -= j * c.nx * iA; A.vz -= j * c.nz * iA; A.w -= j * rnA * IA * 0.6;
    if (B) { B.vx += j * c.nx * iB; B.vz += j * c.nz * iB; B.w += j * rnB * IB * 0.6; }
    // sürtünme
    const tx = -c.nz, tz = c.nx; const vt = rvx * tx + rvz * tz; const rtA = rAz * tx - rAx * tz, rtB = rBz * tx - rBx * tz;
    let jt = -vt / (iA + iB + rtA * rtA * IA + rtB * rtB * IB); jt = Math.max(-0.35 * j, Math.min(0.35 * j, jt));
    A.vx -= jt * tx * iA; A.vz -= jt * tz * iA; A.w -= jt * rtA * IA * 0.5; if (B) { B.vx += jt * tx * iB; B.vz += jt * tz * iB; B.w += jt * rtB * IB * 0.5; }
    // hasar + efekt
    const dvA = j * iA, dvB = B ? j * iB : 0; const sev = Math.max(dvA, dvB, -vn * (B ? 0.5 : 1));
    if (-vn > 2.2) {
      const now = performance.now();
      if (now - (A._lastFx || 0) > 90) { A._lastFx = now; this.fx.sparks(c.cx, 0.7, c.cz, Math.min(24, 4 + (-vn) * 1.5), -c.nx, -c.nz); this.audio.crash(c.cx, c.cz, -vn); if (-vn > 7) this.fx.dust(c.cx, c.cz, 4); }
      A.impact(c.cx, c.cz, -c.nx, -c.nz, B ? dvA * 1.15 : -vn * 0.72, this.env);
      if (B) B.impact(c.cx, c.cz, c.nx, c.nz, dvB * 1.15, this.env);
      const pc = this.playerCar; if ((A === pc || B === pc) && -vn > 3) { this.shake(Math.min(0.9, -vn * 0.06)); const other = A === pc ? B : A; if (pc && other?.isPolice && other.driver && !other.driver.isPlayer) this.police.crime('ramCop', pc.x, pc.z, {}); if (other?.ai?.type === 'traffic') { other.ai.panic = 4; other.driver?.say(['Hey!!', 'Kör müsün?!', 'Arabam!'][(Math.random() * 3) | 0], 2);
        // yol öfkesi: hafif-orta çarpışmada sürücü bazen inip kavga eder; ağırında kaçar
        const dr = other.driver; if (dr && !other.isPolice && !dr.isPlayer && !other._rage && pc.speed < 14) { other._rage = true; const sp2 = -vn;
          if (sp2 < 9 && Math.random() < 0.4) { const d2 = this.pop.ejectDriver(other, false); if (d2) { d2.state = 'fight'; d2.target = this.player; d2.aggro = 1; d2.say(ANGRY[(Math.random() * ANGRY.length) | 0], 2.5); } }
          else if (sp2 >= 9 && Math.random() < 0.5) { const d2 = this.pop.ejectDriver(other, true); if (d2) d2.say(FLEE[(Math.random() * FLEE.length) | 0], 2); } } } }
    }
  }
  // ------------------------------------------------ nüfus yönetimi
  managePopulation(dt) {
    for (const v of this.vehicles.filter(v => v._despawn && v !== this.playerCar)) { if (v.driver && v.driver !== this.player) { v.driver.vehicle = null; this.removePed?.(v.driver); } for (const q of v.passengers || []) { q.vehicle = null; this.removePed?.(q); } this.removeVehicle(v); }
    this._popT = (this._popT || 0) - dt; if (this._popT > 0) return; this._popT = 0.5;
    const pp = this.playerPos();
    if (this.pop.enabled) {
      const traffic = this.vehicles.filter(v => v.ai?.type === 'traffic').length;
      const hh = this.time, trh = (hh < 5 || hh >= 23 ? 0.35 : hh < 6.5 || hh >= 21.5 ? 0.65 : (hh >= 8 && hh < 9.5) || (hh >= 17 && hh < 19.5) ? 1.3 : 1) * (this.rain > 0.3 ? 0.8 : 1); // trafik de gün ritmini izler
      if (traffic < this.pop.trafficTarget * trh) this.pop.spawnTraffic(pp.x, pp.z);
      const civs = this.peds.filter(p => p.role === 'civ' && !p.vehicle).length;
      // günlük ritim: gece sokaklar boşalır, sabah/akşam iş saatlerinde kalabalık; yağmurda daha az insan
      const h = this.time, rhythm = (h < 6 || h >= 23 ? 0.3 : h < 7.5 || h >= 21 ? 0.6 : (h >= 8 && h < 9.5) || (h >= 17 && h < 19.5) ? 1.25 : 1) * (this.rain > 0.3 ? 0.6 : 1);
      if (civs < this.pop.pedTarget * rhythm && this.world.sidewalkSegs.length) { this.pop.spawnPed(pp.x, pp.z); this.pop.spawnPed(pp.x, pp.z); }
    }
    for (const v of [...this.vehicles]) { if (v.persistent || v === this.playerCar || v === this.lastCar || this.police.units.includes(v)) continue; if (Math.hypot(v.x - pp.x, v.z - pp.z) > 210) this.removeVehicle(v); }
    for (const p of [...this.peds]) { if (p.persistent || p.vehicle) continue; const d = Math.hypot(p.x - pp.x, p.z - pp.z); if (d > 150 || (p.dead && d > 70)) this.removePed(p); }
  }
  // ------------------------------------------------ kamera
  updateCamera(dt) {
    if (this.world.fade) { const pp = this.playerPos(); for (const f of this.world.fade) { const near = Math.hypot(pp.x - f.cx, (pp.z - f.cz) / 0.78) < f.r || (this.camOverride && Math.hypot(this.camOverride.x - f.cx, this.camOverride.z - f.cz) < f.r); const t = near ? 0.18 : 1; for (const m of f.mats) { m.opacity += (t - m.opacity) * Math.min(1, dt * 4); m.depthWrite = m.opacity > 0.9; } } }
    const p = this.player, v = this.playerCar; let tx, tz, dist;
    if (v) { tx = v.x + v.vx * 0.5; tz = v.z + v.vz * 0.5; dist = 50 + Math.min(34, v.speed * 1.1); }
    else { tx = p.x; tz = p.z; dist = 38; if (p.aiming) { tx += (this.aim.x - p.x) * 0.25; tz += (this.aim.z - p.z) * 0.25; } }
    if (this.camOverride) { tx = this.camOverride.x; tz = this.camOverride.z; dist = this.camOverride.dist || dist; }
    const k = 1 - Math.exp(-dt * (v ? 3.2 : 5)); this.camT.x += (tx - this.camT.x) * k; this.camT.z += (tz - this.camT.z) * k; this.camDist += (dist - this.camDist) * (1 - Math.exp(-dt * 1.5));
    this.shakeA = Math.max(0, this.shakeA - dt * 2.5); const s = this.shakeA * this.shakeA * 0.8;
    const sx = (Math.random() - .5) * s, sz = (Math.random() - .5) * s;
    const cy = Math.sin(this.pitch) * this.camDist, czr = Math.cos(this.pitch) * this.camDist, yaw = this.world.camYaw || 0, cx2 = Math.sin(yaw) * czr, cz = Math.cos(yaw) * czr;
    const gh = this.world.heightAt(this.camT.x, this.camT.z); this.camH = (this.camH ?? gh) + (gh - (this.camH ?? gh)) * Math.min(1, dt * 3);
    this.camera.position.set(this.camT.x + sx + cx2, cy + sx + this.camH, this.camT.z + cz + sz); this.camera.lookAt(this.camT.x + sx, this.camH, this.camT.z + sz);
    // gölge kamerası kamerayı izler
    const se = this.sunEl, sa = this.sunAz; const L = 120;
    // Gölge kamerası ışık uzayında gölge dokusunun texel ızgarasına oturtulur: kamera kaydıkça gölge kenarları "yüzmez/titremez"
    const lx = Math.cos(sa) * Math.cos(se), ly = Math.sin(se) + 20 / L, lz = Math.sin(sa) * Math.cos(se);
    const ll = Math.hypot(lx, ly, lz), dX = lx / ll, dY = ly / ll, dZ = lz / ll;
    let rX = dZ, rZ = -dX; const rl = Math.hypot(rX, rZ) || 1; rX /= rl; rZ /= rl;           // sağ = up × dir (y=0)
    const uX = dY * rZ, uY = dZ * rX - dX * rZ, uZ = -dY * rX;                                  // yukarı = dir × sağ
    const sc = this.sun.shadow.camera, texel = (sc.right - sc.left) / (this.sun.shadow.mapSize.x || 1024);
    const sTx = this.camT.x, sTy = this.camH || 0, sTz = this.camT.z - 10;
    const pr = sTx * rX + sTz * rZ, pu = sTx * uX + sTy * uY + sTz * uZ;
    const er = Math.round(pr / texel) * texel - pr, eu = Math.round(pu / texel) * texel - pu;
    const ox = rX * er + uX * eu, oy = uY * eu, oz = rZ * er + uZ * eu;
    this.sun.target.position.set(sTx + ox, sTy + oy, sTz + oz);
    this.sun.position.set(sTx + ox + Math.cos(sa) * Math.cos(se) * L, oy + Math.sin(se) * L + 20, sTz + oz + Math.sin(sa) * Math.cos(se) * L);
    this.audio.listener.x = this.camT.x; this.audio.listener.z = this.camT.z;
    this.fx.setScale(this.renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
  }
  // ------------------------------------------------ ana döngü
  loop() {
    requestAnimationFrame(this.loop);
    const raw = this.clock.getDelta(); let dt = Math.min(raw, 1 / 25); this.monitorFps(raw);
    if (!this.paused && !this.interiorMode) { try { this.step(dt); } catch (e) { this._errN = (this._errN || 0) + 1; if (this._errN < 5 || this._errN % 300 === 0) console.error('step hatası', e, e.stack); try { this.safetyNet(dt); } catch (e2) { } } }
    const scn = this.interiorMode ? this.interiorMode.scene : this.scene, cam = this.interiorMode ? this.interiorMode.camera : this.camera;
    if (this.interiorMode && !this.paused) this.interiorMode.update(dt);
    // mesafe ayıklama: kamera hedefinden uzak (sis ötesi) araç/yaya hiç çizilmez — top-down kamerada görünmezler, gölge+frustum maliyeti düşer
    if (scn === this.scene) { const cx = this.camT.x, cz = this.camT.z, R2 = (this.cullR || 115) ** 2;
      for (const v of this.vehicles) if (v.mesh && v !== this.playerCar) { const d2 = (v.x - cx) ** 2 + (v.z - cz) ** 2, vis = d2 < R2; if (!vis) v.mesh.visible = false; else { if (!v.mesh.visible && !v._hidden) v.mesh.visible = true; v.setLod?.(d2 > 3000 && !v.siren); } }
      for (const p of this.peds) if (p.mesh && p.mesh.visible && (p.x - cx) ** 2 + (p.z - cz) ** 2 > R2) p.mesh.visible = false; }
    if (!this.paused) this.worldEnvironment.update(this.environmentIbl, true);
    setReflectiveEnvironment(this.scene.environment);
    if (this.post) this.post.render(scn, cam); else this.renderer.render(scn, cam);
    this.ui.frame(dt);
    this.input.endFrame();
  }
  step(dt) {
    if (this.input.hit('escape')) { this.ui.pause(); return; }
    if (this.input.hit('p') && this.photoOverride && !this.cutscene) { const o = this.photoOverride; this.ui.polaroid(o.thought, o); this.onPolaroid?.(); } else if (this.input.hit('p') && this.story?.hasSimenaPhoto && !this.cutscene) { if (this.story.simenaPhotoInBox) this.ui.toast('📦 Polaroid ahşap anı kutusunda, evdeki rafta. Yerinde ve güvende.'); else { this.ui.polaroid(this.polaroidThought()); this.onPolaroid?.(); } }
    if (this.input.hit('m')) { this.audio.musicOn = !this.audio.musicOn; this.ui.toast(this.audio.musicOn ? '♪ Radyo açık' : '♪ Radyo kapalı'); }
    M.windTime.value += dt;
    if (this.hitstop > 0) { this.hitstop -= dt; this.updateCamera(dt); return; }
    if (this.timeScale) this.setTime(this.time + dt * this.timeScale);
    else if (Math.abs(this.rain - this.atmosphereRain) > 0.01) this.setTime(this.time);
    this.updateRain(dt);
    this.updatePlayer(dt);
    // YZ
    const PPc = this.playerPos();
    for (const p of this.peds) {
      if (p.vehicle || p.dead || p.down || p.fly) continue;
      if (p.tokenT > 0) { p.tokenT -= dt; if (p.tokenT <= 0) this.tokens.delete(p); }
      if (p.ai) p.ai(dt); else if (p.role === 'civ') { const fd = Math.abs(p.x - PPc.x) + Math.abs(p.z - PPc.z); if (fd > 90 && (p.state === 'walk' || p.state === 'idle')) { p._tk = ((p._tk || 0) + 1) % 4; if (p._tk) { p.x += (p.vx || 0) * dt; p.z += (p.vz || 0) * dt; continue; } this.pop.updateCivilian(p, dt * 4); } else this.pop.updateCivilian(p, dt); } else if (p.role === 'gang') { if (WEAPONS[p.weapon] && !WEAPONS[p.weapon].melee) this.pop.updateShooter(p, dt, p.target || this.player); else this.pop.updateFighter(p, dt, p.target || this.player); }
    }
    this.pop.updateSignals(dt);
    this.amb?.update(dt);
    for (const v of this.vehicles) { if (v.ai?.type === 'traffic') this.pop.updateTrafficCar(v, dt); else if (v.ai?.fn) v.ai.fn(dt); }
    this.police.update(dt);
    // fizik (2 alt adım)
    this.advancePhysics(dt); this.safetyNet(dt);
    // motor/scooter kazası: sert çarpmada sürücü fırlar
    for (const v of this.vehicles) if (v.ejectT) { const dv = v.ejectT; v.ejectT = 0; const d = v.driver; if (!d) continue;
      if (d === this.player) { this.exitVehicle(); this.player.knock(v.vx * 0.9 + 0.01, v.vz * 0.9, 4.5); this.player.hp -= Math.min(45, dv * 2.2); this.ui.toast('🏍 Motordan düştün!', 'bad'); if (this.player.hp <= 0) this.onPlayerDeath(); }
      else { v.driver = null; d.vehicle = null; d.x = v.x; d.z = v.z; d.knock?.(v.vx * 0.9 + 0.01, v.vz * 0.9, 4); d.hp -= dv * 2; v.ai = null; } }
    // X-ray: oyuncu her zaman, görev/olay karakterleri (blip) ve oyuncunun aracı binaların arkasından görünür
    this._trT = (this._trT || 0) - dt; if (this._trT <= 0) { this._trT = 0.06; const pp = this.playerPos(); let best = null, bd = 38; for (const v of this.vehicles) { if (v === this.playerCar || !v.ai || v.exploded || (v.speed || 0) < 1) continue; const d = Math.hypot(v.x - pp.x, v.z - pp.z); if (d < bd) { bd = d; best = v; } } let vr = 0; if (best) { const dx = (pp.x - best.x) / (bd || 1), dz = (pp.z - best.z) / (bd || 1), pv = this.playerCar || {}; vr = (best.vx - (pv.vx || 0)) * dx + (best.vz - (pv.vz || 0)) * dz; } this.audio.trafficUpdate(this.cutscene ? null : best, bd, vr); }
    for (const p of this.peds) p.update(dt, this.env);
    this.player.update(dt, this.env);
    if (this.player.hp <= 0 && !this.player.dead) { this.player.die(); this.onPlayerDeath(); }
    if (this.player.hp < 100 && !this.player.dead && this.player.hp > 0) this.player.hp = Math.min(100, this.player.hp + dt * 0.8);
    this.combat.update(dt); this.fx.update(dt);
    this.managePopulation(dt);
    // işaretler
    for (const m of this.markers) { m.mesh.rotation.y += dt; m.mesh.material.opacity = 0.65 + Math.sin(performance.now() / 300) * 0.2; }
    this.updateGuideArrow();
    // sonbahar yaprakları
    if (this.season === 'autumn' && Math.random() < dt * 14) { const cx = this.camT.x + (Math.random() - .5) * 70, cz = this.camT.z + (Math.random() - .5) * 45; const col = [[0.85, 0.45, 0.15], [0.9, 0.65, 0.2], [0.7, 0.3, 0.12]][(Math.random() * 3) | 0]; this.fx.smoke.emit({ x: cx, y: 9 + Math.random() * 4, z: cz, vx: this.wind[0] * 2 + (Math.random() - .5), vy: -1.2, vz: this.wind[1] * 2, life: 7, s0: 0.35, s1: 0.35, c0: col, a0: 0.95, a1: 0.8, drag: 0.1 }); }
    if (this.bonfire) { const b = this.bonfire; if (Math.random() < dt * 45) this.fx.fire(b.x, 0.3, b.z, 0.9); if (Math.random() < dt * 6) this.fx.glow.emit({ x: b.x, y: 1, z: b.z, vx: (Math.random() - .5), vy: 2.5 + Math.random() * 2, vz: (Math.random() - .5), life: 1.6, s0: 0.18, s1: 0.05, c0: [1, 0.7, 0.3], a0: 1, a1: 0, floor: false }); this.fireLight.position.set(b.x, 1.6, b.z); this.fireLight.intensity = 9 + Math.sin(performance.now() / 70) * 1.5 + Math.random() * 1.5; }
    // fener ışını
    if (this.world.lighthouse) this.world.lighthouse.userData.pivot.rotation.y += dt * 0.7;
    const normal = M.water.normalMap;
    normal.offset.x += dt * 0.07;
    normal.offset.y += dt * 0.037;
    this.updateAtmosphere(dt);
    // oyuncu farı
    const pc = this.playerCar;
    if (pc && this.env.night && pc.headlightsOk) { const { fx, fz } = axes(pc.a); this.headSpot.intensity = 60; this.headSpot.position.set(pc.x + fx * 2.4, this.world.heightAt(pc.x, pc.z) + 1.4, pc.z + fz * 2.4); this.headSpot.target.position.set(pc.x + fx * 20, this.world.heightAt(pc.x + fx * 20, pc.z + fz * 20), pc.z + fz * 20); }
    else this.headSpot.intensity = 0;
    if (this.mission) this.mission.update(dt);
    this.side?.update(dt); this.tz?.update(dt); this.phone?.update(dt); this.events?.update(dt); this.trade?.update(dt); this.progress?.update(dt);
    this.updateCamera(dt);
  }
}
