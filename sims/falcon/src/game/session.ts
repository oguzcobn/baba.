import { Color, Group, MathUtils, Quaternion, SpotLight, Scene, Vector3, type WebGLRenderer } from 'three';
import { Aircraft } from '../physics/aircraft';
import { FixedStepClock } from '../core/loop';
import { Input } from '../core/input';
import { buildAircraft, type AircraftParts } from '../aircraft/model';
import { AircraftAnimator } from '../aircraft/animator';
import { LIVERIES } from '../aircraft/liveries';
import { CameraRig, type CamMode, type CamTarget } from '../camera/cameras';
import { Hud, type HudExtra } from '../cockpit/hud';
import { CockpitDisplays } from '../cockpit/instruments';
import { Terrain } from '../world/terrain';
import { SkySystem } from '../world/sky';
import { Ocean } from '../world/ocean';
import { Airport } from '../world/airport';
import { AIRPORT, WorldGround, height } from '../world/terrain-height';
import { installAtmosphere } from '../world/atmosphere-fx';
import { Post } from '../render/post';
import { EngineFx } from '../fx/engine-fx';
import { FlightAudio } from '../audio/audio';
import type { FlightEvent } from '../physics/aircraft';
import { VaporFx } from '../fx/vapor';
import { Trail } from '../fx/trails';
import { Clouds } from '../world/clouds';
import { Vegetation } from '../world/vegetation';
import { City } from '../world/city';
import { Lightning, Rain } from '../world/precip';
import { WEATHER, type WeatherId } from '../world/weather-presets';
import type { QualityPreset } from '../core/settings';
import { Replay } from './replay';

export interface SessionConfig {
  livery: string;
  timeOfDay: number;
  weather: WeatherId;
  start: 'runway' | 'air' | 'approach' | 'parked';
  quality: QualityPreset;
  missionId?: string;
  /** lower the internal resolution when the frame rate drops */
  adaptive?: boolean;
}

/**
 * One flight: owns the world, the aircraft (physics + visuals), cameras, HUD and the main loop.
 * Physics runs at a fixed 240 Hz; everything visual interpolates between physics states.
 */
export class Session {
  readonly scene = new Scene();
  readonly world = new Group(); // floating-origin root for all world-space content
  readonly origin = new Vector3();
  readonly ac: Aircraft;
  readonly parts: AircraftParts;
  readonly anim: AircraftAnimator;
  readonly rig: CameraRig;
  readonly hud: Hud;
  readonly input: Input;
  readonly clock = new FixedStepClock(1 / 240);
  readonly terrain: Terrain;
  readonly sky: SkySystem;
  readonly ocean: Ocean;
  readonly airport: Airport;
  readonly post: Post;
  readonly displays: CockpitDisplays;
  readonly engineFx: EngineFx;
  readonly vapor: VaporFx;
  readonly contrail = new Trail(500, 45, 1.2, 1.1, 0.12, new Color(1, 1, 1), 0.6);
  readonly vortexL = new Trail(70, 1.4, 0.12, 0.5, 0.025, new Color(1, 1, 1), 0.05);
  readonly vortexR = new Trail(70, 1.4, 0.12, 0.5, 0.025, new Color(1, 1, 1), 0.05);
  readonly clouds: Clouds;
  readonly vegetation: Vegetation;
  readonly city: City;
  readonly rain = new Rain();
  readonly lightning = new Lightning();
  weather: WeatherId = 'clear';
  readonly audio = new FlightAudio();
  private readonly flood = new SpotLight('#ffe6c4', 0, 2.2, 0.55, 0.6, 2);
  private exposure = 0.88;
  /** physics events gathered over the sub-steps of the current frame */
  frameEvents: FlightEvent[] = [];
  onEvent: ((e: FlightEvent) => void)[] = [];
  private scrapeT = 0;
  /** Called with the distance of each lightning strike (audio schedules thunder). */
  onThunder: ((distance: number) => void) | null = null;
  private prevCam = new Vector3();
  private camVel = new Vector3();
  readonly ground = new WorldGround();
  hudExtra: HudExtra = {};
  /** Hooks for missions / fx / audio. */
  onStep: ((dt: number) => void)[] = [];
  onFrame: ((dt: number, alpha: number) => void)[] = [];
  paused = false;
  /** when true an autopilot owns stick/throttle (cinematic mode) */
  controlOverride = false;
  timeScale = 1;
  readonly replay = new Replay(90);
  /** photo mode: physics frozen, HUD hidden, free cameras */
  photo = false;
  private adaptT = 0;
  private renderPos = new Vector3();
  private renderQuat = new Quaternion();
  private raf = 0;
  private last = performance.now();
  private running = false;
  fps = 60;
  private fpsAcc = 0; private fpsN = 0;
  frameMs = 16;

  constructor(readonly renderer: WebGLRenderer, readonly canvas: HTMLCanvasElement, readonly ui: HTMLElement, readonly cfg: SessionConfig) {
    installAtmosphere();
    const q = cfg.quality;
    this.scene.add(this.world);
    this.sky = new SkySystem(renderer, this.scene);
    this.sky.state.timeOfDay = cfg.timeOfDay;
    this.terrain = new Terrain({ res: q.terrainRes, workers: 3, textureSize: q.textureSize >= 2048 ? 512 : 256 });
    this.terrain.splitFactor = q.terrainSplit;
    this.world.add(this.terrain.group);
    this.ocean = new Ocean();
    this.world.add(this.ocean.mesh);
    this.airport = new Airport();
    this.world.add(this.airport.group);
    this.vegetation = new Vegetation(this.world, q.vegetation * 6);
    this.city = new City(this.world, q.id === 'low' ? 0.6 : 1);

    this.ac = new Aircraft(this.ground);
    const livery = LIVERIES.find((l) => l.id === cfg.livery) ?? LIVERIES[0];
    this.parts = buildAircraft({ livery, detail: q.aircraftDetail, textureSize: q.textureSize });
    this.scene.add(this.parts.root);
    this.anim = new AircraftAnimator(this.parts);
    this.displays = new CockpitDisplays(this.parts.cockpit);
    // cockpit flood light (instrument-panel / console flood), only lit at dusk & night
    // a narrow spot from behind the pilot's head onto the panel, so it never lights the canopy glass
    const eye = this.parts.cockpitAnchor.position;
    this.flood.position.set(eye.x, eye.y + 0.05, eye.z + 0.25);
    this.flood.target.position.set(0, 0.25, -5.2);
    this.parts.cockpit.add(this.flood, this.flood.target);
    const noz = this.parts.root.getObjectByName('nozzle');
    this.engineFx = new EngineFx(this.parts.root, new Vector3(0, noz ? noz.position.y : 0, 5.18));
    this.vapor = new VaporFx(this.parts.root);
    this.scene.add(this.contrail.mesh, this.vortexL.mesh, this.vortexR.mesh);
    this.clouds = new Clouds(Math.min(3600, q.clouds * 30));
    this.scene.add(this.clouds.mesh, this.rain.mesh, this.lightning.bolt);
    this.lightning.onStrike = (d) => { this.onThunder?.(d); this.audio.thunder(d); };
    addEventListener('pointerdown', this.unlockAudio); addEventListener('keydown', this.unlockAudio);
    this.rig = new CameraRig(innerWidth / innerHeight);
    this.scene.add(this.rig.cam);
    this.hud = new Hud(ui);
    this.input = new Input(canvas);
    this.post = new Post(renderer, this.scene, this.rig.cam, { bloom: q.bloom, smaa: q.smaa, grade: true, renderScale: q.renderScale });
    this.renderer.shadowMap.enabled = q.shadows > 0;
    const sh = this.sky.sun.shadow;
    sh.mapSize.set(q.shadows, q.shadows);
    Object.assign(sh.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 9000 });
    sh.bias = -0.0003; sh.normalBias = 0.03;
    this.applyWeather(cfg.weather);
    this.placeStart(cfg.start);
    addEventListener('resize', this.onResize);
  }

  placeStart(start: SessionConfig['start']): void {
    const R = AIRPORT.runway;
    const ac = this.ac;
    if (start === 'runway') { ac.placeOnGround(0, R.z1 - 60, 0); ac.engine.state = 'running'; ac.engine.rpm = 0.7; this.rig.setMode('chase'); }
    else if (start === 'parked') { ac.placeOnGround(AIRPORT.apron.x0 + 60, 0, -Math.PI / 2); ac.engine.setOff(); ac.controls.canopyOpen = true; ac.canopy = 1; ac.controls.parkingBrake = true; this.rig.setMode('orbit'); }
    else if (start === 'approach') { ac.placeInAir(0, AIRPORT.elevation + 420, R.z1 + 8000, 0, 92); ac.gearPos = 1; ac.controls.gearDown = true; ac.controls.throttle = 0.55; ac.engine.rpm = 0.86; this.rig.setMode('chase'); }
    else { ac.placeInAir(0, 2500, 6000, 0, 210); ac.controls.throttle = 0.7; this.rig.setMode('chase'); }
    if (start === 'runway' || start === 'parked') ac.controls.throttle = 0;
    this.rebase(true);
  }

  applyWeather(id: WeatherId): void {
    const w = WEATHER[id] ?? WEATHER.clear;
    this.weather = w.id;
    const st = this.sky.state;
    st.overcast = w.overcast; st.visibilityKm = w.visibilityKm; st.turbidity = w.turbidity;
    this.sky.sky.material.uniforms.cloudCoverage.value = w.skyCirrus;
    const wf = this.ac.wind;
    wf.fromHeading = w.windFrom * Math.PI / 180; wf.speed = w.windSpeed; wf.turbulence = w.turbulence; wf.tempOffset = w.tempOffset;
    this.clouds.setLayer(w.clouds);
    this.rain.intensity = w.rain;
    this.lightning.enabled = w.lightning;
    this.terrain.uniforms.uWet.value = w.rain > 0 ? 0.6 + 0.4 * w.rain : 0;
  }

  private unlockAudio = () => { this.audio.start(); };

  private onResize = () => {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.post.setSize(w, h);
    this.rig.cam.aspect = w / h;
    this.rig.cam.updateProjectionMatrix();
  };

  /** Floating origin: keep render coordinates near zero by shifting the world root. */
  private rebase(force = false): void {
    const p = this.ac.pos;
    if (!force && Math.abs(p.x - this.origin.x) < 8000 && Math.abs(p.z - this.origin.z) < 8000) return;
    const nx = Math.round(p.x / 1000) * 1000, nz = Math.round(p.z / 1000) * 1000;
    const dx = nx - this.origin.x, dz = nz - this.origin.z;
    this.origin.set(nx, 0, nz);
    this.world.position.set(-nx, 0, -nz);
    this.terrain.uniforms.uOrigin.value.set(nx, nz);
    // keep render-space cameras continuous
    this.rig.cam.position.x -= dx; this.rig.cam.position.z -= dz;
    this.rig.freePos.x -= dx; this.rig.freePos.z -= dz;
    this.rig.towerPos.set(AIRPORT.apron.x0 + 10 - nx, AIRPORT.elevation + 34, AIRPORT.apron.z0 - 128 - nz);
  }

  camTarget(): CamTarget { return { pos: this.renderPos, quat: this.renderQuat, vel: this.ac.vel, ac: this.ac, eyeLocal: this.parts.cockpitAnchor.position }; }

  toRender(p: Vector3, out: Vector3): Vector3 { return out.set(p.x - this.origin.x, p.y, p.z - this.origin.z); }
  groundRender = (x: number, z: number): number => Math.max(0, height(x + this.origin.x, z + this.origin.z));

  start(): void {
    this.running = true;
    this.last = performance.now();
    const loop = () => { if (!this.running) return; this.raf = requestAnimationFrame(loop); this.frame(); };
    loop();
  }
  stop(): void { this.running = false; cancelAnimationFrame(this.raf); removeEventListener('resize', this.onResize); this.terrain.dispose(); this.hud.canvas.remove(); this.post.dispose(); this.audio.dispose(); removeEventListener('pointerdown', this.unlockAudio); removeEventListener('keydown', this.unlockAudio); this.input.dispose();
    // free GPU memory: geometries, materials and textures owned by this flight
    const seen = new Set<unknown>();
    this.scene.traverse((o) => {
      const m = o as unknown as { geometry?: { dispose(): void }; material?: unknown };
      if (m.geometry && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); }
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats as Record<string, unknown>[]) {
        if (seen.has(mat)) continue; seen.add(mat);
        for (const v of Object.values(mat)) if (v && typeof v === 'object' && (v as { isTexture?: boolean }).isTexture && !seen.has(v)) { seen.add(v); (v as { dispose(): void }).dispose(); }
        (mat as unknown as { dispose(): void }).dispose();
      }
    });
    this.scene.environment?.dispose();
  }

  /** Adaptive resolution: trade internal resolution for frame rate (75 % of the preset scale … preset scale). */
  private adaptResolution(realDt: number): void {
    if (!this.cfg.adaptive) return;
    this.adaptT += realDt;
    if (this.adaptT < 1.5) return;
    this.adaptT = 0;
    const max = this.cfg.quality.renderScale, cur = this.post.scale;
    let next = cur;
    if (this.fps < 45) next = Math.max(Math.max(0.7, max * 0.75), cur - 0.1);
    else if (this.fps > 57 && cur < max) next = Math.min(max, cur + 0.05);
    if (Math.abs(next - cur) > 1e-3) this.post.setScale(next);
  }

  frame(): void {
    const now = performance.now();
    const realDt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.fpsAcc += realDt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    const t0 = performance.now();
    this.handleInput(realDt);
    const replaying = this.replay.active;
    this.clock.paused = this.paused || replaying || this.photo;
    this.clock.timeScale = this.timeScale;
    const alpha = this.clock.advance(realDt, (h) => { this.ac.step(h); this.replay.record(this.ac, h); if (this.ac.events.length) this.frameEvents.push(...this.ac.events); for (const f of this.onStep) f(h); });
    let dt = this.paused || this.photo ? 0 : realDt * this.timeScale;
    let gameDt = dt;
    if (replaying) { dt = Math.max(0, this.replay.step(this.ac, realDt)); gameDt = 0; }
    this.hudExtra.replay = replaying;
    this.adaptResolution(realDt);
    this.rebase();
    // interpolated render transform
    const ac = this.ac;
    const ip = new Vector3().lerpVectors(ac.prevPos, ac.pos, alpha);
    this.toRender(ip, this.renderPos);
    this.renderQuat.slerpQuaternions(ac.prevQuat, ac.quat, alpha);
    this.parts.root.position.copy(this.renderPos);
    this.parts.root.quaternion.copy(this.renderQuat);
    this.anim.update(dt, ac, { strobeOn: true });
    this.parts.pilot.root.visible = this.rig.mode !== 'cockpit';
    // camera
    const m = this.input.consumeMouse();
    const tgt: CamTarget = { pos: this.renderPos, quat: this.renderQuat, vel: ac.vel, ac, eyeLocal: this.parts.cockpitAnchor.position.clone().add(new Vector3(0, 0, 0)) };
    const rpmShake = ac.engine.rpm > 0.5 ? (ac.engine.rpm - 0.5) * 0.15 + ac.engine.ab * 0.25 : 0;
    this.rig.shake = Math.min(1, rpmShake * (ac.onGround ? 1 : 0.4) + ac.coeffs.buffet * 0.8 + (ac.onGround ? Math.min(1, ac.groundSpeed / 80) * 0.4 : 0) + ac.scrape);
    this.rig.update(replaying ? realDt * (this.replay.playing ? this.replay.speed : 1) : this.paused || this.photo ? realDt : Math.min(0.25, realDt * this.timeScale), tgt, { ...m, lookX: this.input.state.lookX, lookY: this.input.state.lookY, lookBack: this.input.held('lookBack') }, this.groundRender);
    const camWorld = this.rig.cam.position.clone().add(this.origin);
    // world systems
    this.terrain.update(camWorld);
    this.vegetation.update(camWorld);
    this.city.setNight(1 - this.sky.daylight);
    this.sky.update(this.rig.cam.position, this.renderPos);
    this.ocean.update(realDt, this.rig.cam.position, this.origin.x, this.origin.z);
    const ou = this.ocean.uniforms;
    ou.uOSunDir.value.copy(this.sky.sunDir); ou.uSunColor.value.copy(this.sky.sun.color).multiplyScalar(this.sky.daylight);
    ou.uHorizon.value.copy(this.sky.horizon); ou.uZenith.value.copy(this.sky.zenith); ou.uDaylight.value = this.sky.daylight;
    this.airport.update(1 - this.sky.daylight, ac.pos, ac.wind.fromHeading, ac.wind.speed, ac.time);
    this.anim.lightsOn = true;
    this.anim.formationLights = 0.4 * (1 - this.sky.daylight);
    // the forward formation strips sit right in front of the pilot's eyes: hide them in the cockpit
    for (const f of this.parts.lights.formation) if (f.position.z < -3) f.visible = this.rig.mode !== 'cockpit';
    // eye adaptation: brighter exposure at night / under a dark storm deck so the scene stays readable
    const night = 1 - this.sky.daylight, oc = this.sky.state.overcast;
    const targetExp = 0.84 * (1 + 1.4 * night);
    this.exposure += (targetExp - this.exposure) * Math.min(1, realDt * 1.5);
    this.renderer.toneMappingExposure = this.exposure;
    this.flood.intensity = this.rig.mode === 'cockpit' ? 6 * Math.max(night, oc * 0.5) : 0;
    this.updateFx(realDt, dt);
    // events → audio / game hooks
    this.scrapeT -= realDt;
    const cockpit = this.rig.mode === 'cockpit';
    for (const ev of this.frameEvents) {
      if (ev.type === 'scrape') { if (this.scrapeT > 0) continue; this.scrapeT = 0.3; }
      this.audio.event(ev, cockpit);
      for (const f of this.onEvent) f(ev);
    }
    this.frameEvents.length = 0;
    this.audio.update(dt, ac, this.rig.cam, this.parts.root.localToWorld(this.tmpV.copy(this.engineFx.exitLocal)), cockpit, this.rain.intensity, replaying ? this.replay.speed : this.timeScale, this.paused || this.photo || (replaying && !this.replay.playing));
    if (this.rig.mode === 'cockpit') { this.displays.setNight(1 - this.sky.daylight); this.displays.update(realDt, ac, ac.pos.x, ac.pos.z); }
    for (const f of this.onFrame) f(gameDt, alpha);
    // g-effects on vision (subtle, entertainment)
    const gu = this.post.grade.uniforms;
    const gb = this.rig.mode === 'cockpit' ? MathUtils.clamp((ac.nz - 7.2) / 2.5, 0, 1) : 0;
    gu.uBlackout.value += (gb - gu.uBlackout.value) * Math.min(1, realDt * (gb > gu.uBlackout.value ? 0.8 : 2));
    gu.uRedout.value = this.rig.mode === 'cockpit' ? MathUtils.clamp((-ac.nz - 2.2) / 1.5, 0, 1) : 0;
    if (!this.photo) this.hud.draw(this.rig.cam, ac, this.renderQuat, this.rig.mode === 'cockpit', { ...this.hudExtra, paused: this.paused, timeScale: replaying ? this.replay.speed : this.timeScale });
    this.hud.canvas.style.display = this.photo ? 'none' : '';
    this.post.render(realDt);
    this.frameMs = performance.now() - t0;
  }

  private tmpV = new Vector3(); private tmpW = new Vector3(); private tmpU = new Vector3();
  private updateFx(realDt: number, dt: number): void {
    const ac = this.ac, cam = this.rig.cam, night = 1 - this.sky.daylight;
    // camera velocity (for rain streaks) in world units
    if (realDt > 0) { this.camVel.copy(cam.position).sub(this.prevCam).divideScalar(realDt); if (this.camVel.lengthSq() > 4e6) this.camVel.set(0, 0, 0); }
    this.prevCam.copy(cam.position);
    this.engineFx.update(dt, ac, night, cam);
    // heat haze in screen space along the projected exhaust axis
    const gu = this.post.grade.uniforms;
    this.parts.root.updateMatrixWorld();
    const a = this.parts.root.localToWorld(this.tmpV.copy(this.engineFx.exitLocal));
    const b = this.parts.root.localToWorld(this.tmpW.copy(this.engineFx.exitLocal).add(new Vector3(0, 0, 9)));
    const up = this.tmpU.set(0, 1, 0).applyQuaternion(cam.quaternion).multiplyScalar(0.7).add(a);
    const pa = a.clone().project(cam), pb = b.clone().project(cam), pu = up.project(cam);
    const visible = pa.z < 1 && pb.z < 1 && this.rig.mode !== 'cockpit';
    gu.uHazeS.value = visible ? this.engineFx.haze : 0;
    gu.uHazeA.value.set(pa.x * 0.5 + 0.5, pa.y * 0.5 + 0.5);
    gu.uHazeB.value.set(pb.x * 0.5 + 0.5, pb.y * 0.5 + 0.5);
    gu.uHazeW.value = Math.min(0.2, Math.hypot((pu.x - pa.x) * 0.5 * cam.aspect, (pu.y - pa.y) * 0.5));
    gu.uAspect.value = cam.aspect;
    // condensation
    const sunL = new Vector3(this.sky.sun.color.r, this.sky.sun.color.g, this.sky.sun.color.b).multiplyScalar(0.55 * this.sky.daylight).addScalar(0.35 * (0.3 + 0.7 * this.sky.daylight));
    this.vapor.update(dt, ac, sunL);
    // trails: emitted in absolute world space
    const wind = new Vector3(Math.sin(ac.wind.fromHeading + Math.PI), 0, -Math.cos(ac.wind.fromHeading + Math.PI)).multiplyScalar(ac.wind.speed * 1.8);
    const T = ac.atm.temperature;
    const run = ac.engine.state === 'running' ? 0.35 + 0.65 * ac.engine.rpm : 0;
    const conS = MathUtils.clamp((236 - T) / 7, 0, 1) * run * 0.75;
    const exitW = this.parts.root.localToWorld(new Vector3(0, this.engineFx.exitLocal.y, 7)).add(this.origin);
    if (dt > 0 && !this.replay.active) this.contrail.step(dt, exitW, conS, wind);
    const humid = Math.max(0, 1 - ac.pos.y / 5000);
    const vxS = MathUtils.clamp((ac.nz - 3.8) / 3, 0, 1) * humid * MathUtils.clamp((ac.tas - 90) / 60, 0, 1) * 0.55;
    if (dt > 0 && !this.replay.active) {
      this.vortexL.step(dt, this.parts.root.localToWorld(new Vector3(-4.95, -0.05, 2.2)).add(this.origin), vxS, wind);
      this.vortexR.step(dt, this.parts.root.localToWorld(new Vector3(4.95, -0.05, 2.2)).add(this.origin), vxS, wind);
    }
    const lightK = 0.25 + 0.75 * this.sky.daylight;
    for (const t of [this.contrail, this.vortexL, this.vortexR]) { t.update(this.origin, cam.position); (t.mesh.material as unknown as { color: Color }).color.setScalar(lightK); }
    // clouds, in-cloud whiteout, precipitation, lightning
    const camWorld = cam.position.clone().add(this.origin);
    this.clouds.update(realDt, cam.position, camWorld, this.origin.x, this.origin.z, { sunDir: this.sky.sunDir, sunCol: this.sky.sun.color, zenith: this.sky.zenith, horizon: this.sky.horizon, daylight: this.sky.daylight, fogDensity: this.sky.fog.density });
    if (this.clouds.inside > 0.001) {
      this.sky.fog.density = MathUtils.lerp(this.sky.fog.density, 0.012, this.clouds.inside);
      this.sky.fog.color.lerp(new Color(0.75, 0.77, 0.8).multiplyScalar((0.3 + 0.7 * this.sky.daylight) * (1 - 0.55 * this.sky.state.overcast)), this.clouds.inside);
    }
    const below = ac.pos.y < (this.clouds.layer?.base ?? 1e9) + 200 ? 1 : 0.2;
    this.rain.intensity = (WEATHER[this.weather]?.rain ?? 0) * below;
    this.rain.update(realDt, cam.position, this.camVel, wind, new Color().copy(this.sky.horizon).multiplyScalar(1.4));
    this.lightning.update(realDt, cam.position, (this.clouds.layer?.base ?? 1500) + 1500);
    if (this.lightning.flash > 0.01) { this.sky.hemi.intensity += this.lightning.flash * 2.5; this.sky.fog.color.lerp(new Color(0.8, 0.82, 1), this.lightning.flash * 0.5); }
  }

  private handleInput(dt: number): void {
    const inp = this.input;
    const s = inp.update(dt);
    const c = this.ac.controls;
    const fly = !this.replay.active && !this.photo;
    if (fly && !this.controlOverride) { c.stickX = s.stickX; c.stickY = s.stickY; c.pedals = s.pedals; }
    if (this.controlOverride || !fly) { /* autopilot owns the throttle / not flying */ }
    else if (s.throttleAbs !== null) c.throttle = s.throttleAbs;
    else if (s.throttleRate !== 0) {
      const prev = c.throttle;
      c.throttle = MathUtils.clamp(c.throttle + s.throttleRate * dt * 0.45, 0, 1);
      // MIL detent: stop at 0.8 unless the key is released and pressed again
      if (prev <= 0.8 && c.throttle > 0.8 && prev > 0.79) c.throttle = 0.8;
    }
    if (inp.take('throttleIdle') && fly) c.throttle = 0;
    if (inp.take('throttleMil') && fly) c.throttle = 0.8;
    if (inp.take('throttleAB') && fly) c.throttle = 1;
    if (fly) c.brakes = s.brake;
    if (inp.take('gear') && fly) { c.gearDown = !c.gearDown; if (!this.ac.weightOnWheels) this.audio.motor(this.ac.cfg.gearRetractTime * 0.8); }
    if (inp.take('airbrake') && fly) c.airbrake = !c.airbrake;
    if (inp.take('canopy') && fly) { c.canopyOpen = !c.canopyOpen; this.audio.motor(this.ac.cfg.canopyTime * 0.8); }
    if (inp.take('parkingBrake') && fly) c.parkingBrake = !c.parkingBrake;
    if (inp.take('engine') && fly) { if (this.ac.engine.state === 'running') this.ac.engine.shutdown(); else this.ac.engine.start(); }
    if (inp.take('fbw') && fly) this.ac.fbw.pathHold = !this.ac.fbw.pathHold;
    if (inp.take('pause')) this.paused = !this.paused;
    if (inp.take('timeScale')) this.timeScale = this.timeScale === 1 ? 0.25 : this.timeScale === 0.25 ? 2 : this.timeScale === 2 ? 4 : 1;
    if (inp.take('hud')) this.hud.visible = !this.hud.visible;
    const tgt = { pos: this.renderPos, quat: this.renderQuat, vel: this.ac.vel, ac: this.ac, eyeLocal: this.parts.cockpitAnchor.position };
    if (inp.take('camNext')) this.rig.next(tgt);
    const camKeys: [Parameters<Input['take']>[0], CamMode][] = [['camCockpit', 'cockpit'], ['camChase', 'chase'], ['camOrbit', 'orbit'], ['camFlyby', 'flyby'], ['camTower', 'tower'], ['camFree', 'free'], ['camWing', 'wing'], ['camGear', 'gear']];
    for (const [a, m] of camKeys) if (inp.take(a)) this.rig.setMode(m, tgt);
    if (inp.take('zoomIn')) this.rig.fov = Math.max(20, this.rig.fov - 5), this.rig.cockpitFov = Math.max(40, this.rig.cockpitFov - 5);
    if (inp.take('zoomOut')) this.rig.fov = Math.min(90, this.rig.fov + 5), this.rig.cockpitFov = Math.min(100, this.rig.cockpitFov + 5);
    if (this.rig.mode === 'free') {
      const sp = 60 * dt * (inp.held('throttleUp') ? 5 : 1);
      this.rig.moveFree((inp.held('rollRight') ? 1 : 0) - (inp.held('rollLeft') ? 1 : 0), (inp.held('yawRight') ? 1 : 0) - (inp.held('yawLeft') ? 1 : 0), ((inp.held('pitchUp') ? 1 : 0) - (inp.held('pitchDown') ? 1 : 0)) * sp);
    }
  }
}
