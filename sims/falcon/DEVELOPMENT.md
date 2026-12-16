# FALCON — Development Log & Technical Plan

F-16-*inspired* entertainment flight simulator. TypeScript · Three.js (WebGL 2) · Vite · GLSL · Web Audio.
Source lives in `sims/falcon/`; the production build is written to `games/falcon/` (the repository is
published to GitHub Pages as static files, so the built bundle is committed).

> Rule of this log: a feature is listed as **done** only when it is implemented *and* a test or a
> recorded manual check (screenshot / measured number) backs it. Everything else is **planned** or
> **partial**, with the gap stated.

---

## 1. Research summary (Stage 1)

Public references used to shape the design (no proprietary assets or data are copied):

| Topic | Reference (public) | What we take from it |
|---|---|---|
| Rigid-body flight dynamics | Stevens, Lewis & Johnson, *Aircraft Control and Simulation* (textbook); NASA TP-1538 (1979, public) | 6-DOF equations, body axes (FRD), the coefficient build-up structure, order-of-magnitude mass/inertia/geometry of a light-weight fighter |
| Generic aero | Raymer, *Aircraft Design: A Conceptual Approach*; Anderson, *Fundamentals of Aerodynamics* | Lift-curve slope, induced drag `K = 1/(π e AR)`, transonic drag rise, flat-plate post-stall model |
| Atmosphere | U.S. Standard Atmosphere 1976 / ISA | Temperature lapse, pressure, density, speed of sound to 20 km |
| Ground handling | JSBSim landing-gear model (LGPL, read for concepts only) | Spring–damper strut + tyre friction, nose-wheel steering, brake model |
| Open-source sims | JSBSim, FlightGear, YASim (concepts only) | Fixed-step integration, separation of FDM from rendering |
| Terrain | Ulrich “Chunked LOD”; Strugar “CDLOD” | Quadtree chunks, skirts against cracks, distance-based LOD selection |
| Atmosphere/sky | Preetham et al. 1999 (three.js `Sky`); Hillaire 2020 | Analytic daylight sky, aerial perspective via height fog |
| Clouds | Schneider/Vos, “Horizon Zero Dawn” clouds (SIGGRAPH 2015) | Ray-marched low-res cloud layer, Beer–Powder lighting |
| Rendering | three.js examples (`Sky`, `Water`, `EffectComposer`, `CSM`) | Reused library modules (MIT) |
| Exhaust | Shock-diamond (Mach disk) visual phenomenology | Periodic bright bands in the AB plume shader |

Licensing: three.js (MIT) is the only runtime dependency. Every model, texture and sound is generated
procedurally in code at start-up (no third-party art), which keeps the project legally clean and the
download small.

## 2. Architecture (as built)

```
src/
  main.ts            boot: main menu ⇄ flight (Session + MissionRunner + FlightUi); ?mission= / ?start= direct links
  core/      loop.ts (fixed 240 Hz step, render interpolation), input.ts (keyboard, mouse-stick, Gamepad API,
             rebindable actions, sensitivity / dead-zone / expo), settings.ts (quality presets, user settings)
  physics/   atmosphere.ts (ISA 1976 to 20 km), aero.ts (coefficient build-up, transonic drag rise, ground effect,
             post-stall), engine.ts (spool, AB zones, FTIT, fuel flow, start / flame-out), fbw.ts (g / roll-rate
             command, AoA limiter, path hold), ground.ts (strut/tyre model, steering, brakes), weather.ts (wind, gusts,
             turbulence), aircraft.ts (6-DOF rigid body, mass/fuel/stores, damage, flight events), config.ts
  aircraft/  shape.ts + geometry.ts (lofted cross-sections → fuselage, LERX, wings, tails, intake, nozzle),
             textures.ts / skins.ts (procedural PBR maps, panel lines, stencils), liveries.ts (5), model.ts
             (hierarchy, cockpit tub, pilot), animator.ts (surfaces, gear + doors, oleos, wheels, canopy, nozzle, lights)
  cockpit/   hud.ts (conformal HUD on a 2-D canvas, external data block), instruments.ts (MFD/ADI canvas atlas)
  world/     terrain-height.ts (deterministic height/surface shared by physics and renderer), terrain.ts +
             terrain-worker.ts + terrain-mesher.ts (quadtree chunk LOD meshed in Web Workers, skirts),
             terrain-textures.ts, atmosphere-fx.ts (height fog + sun in-scatter via ShaderChunk), sky.ts (Preetham
             sky, sun/moon, stars, overcast deck, IBL), ocean.ts (Gerstner waves), airport.ts, city.ts, vegetation.ts
             (instanced, streamed), clouds.ts (instanced billboard cumulus), precip.ts (rain, lightning), ship.ts
  fx/        engine-fx.ts (layered plume, shock diamonds, heat-haze source), vapor.ts, trails.ts (contrails, vortices)
  audio/     audio.ts (Web Audio synthesis: turbine, AB roar/crackle, wind, buffet, tyres, gear motors, warnings, thunder,
             weapons; HRTF panner, Doppler, cockpit muffling)
  camera/    cameras.ts (cockpit, chase, orbit, fly-by, tower, free, wing, gear)
  render/    env.ts (renderer, log depth, ACES), post.ts (bloom, grade + g-effects + heat haze, SMAA, adaptive scale)
  game/      session.ts (one flight), missions.ts (13 modes + 4 lessons, scoring, medals), progress.ts (logbook,
             bests, 14 achievements), autopilot.ts, ai.ts (AI aircraft on the same physics), gates.ts, combat.ts
             (fictional drones), replay.ts (flight recorder)
  ui/        menu.ts (main menu, showroom, settings, controls, logbook), flight-ui.ts (pause, help, replay bar,
             photo mode, debrief), hangar.ts (?view=hangar model viewer), style.css
tests/       physics, autopilot, replay, world, model-structure (vitest)
```

### Key conventions
* **World frame**: X east, Y up, Z south (north = −Z), metres, float64 in physics. Rendering uses a
  **floating origin**: the `world` group is shifted when the aircraft is more than 8 km from the current
  origin (snapped to 1 km), so the GPU never sees large coordinates.
* **Body frame** for aerodynamics is FRD; the rendered model's local frame has the nose on −Z.
* **Inputs never set position.** Keys/axes → pilot controls → FBW → rate-limited surfaces → forces →
  integration. The autopilot (cinematic mode, AI wingmen) drives the same stick/throttle path.
* **Fixed timestep** 1/240 s; rendering interpolates. Bit-identical state at 30/60/144 FPS (test).
* The replay system freezes physics and writes recorded state into the aircraft for display, then
  restores the exact live state (test).

## 3. Roadmap & acceptance status

| # | Stage | Status | Evidence |
|---|---|---|---|
| 1 | Research & architecture | ✅ | this document; `npm run build`, `npm test` |
| 2 | Aircraft model & materials | ✅ (procedural) | 5 airframe tests; showroom / hangar screenshots; 5 liveries; detail levels via `aircraftDetail` (0.5–1.25) |
| 3 | Core flight dynamics | ✅ | trim ±30 m / 60 s; ≥ 8 g, ≤ 9.3 g; AoA ≤ 26°; stall > 30° FBW off; roll 150–260 °/s; stall speed 55–80 m/s; M > 1.3; determinism |
| 4 | Engine, atmosphere, controls | ✅ | ISA at 0/11/20 km; spool 3–5 s, AB ≥ +50 %; fuel→mass; start sequence |
| 5 | Cockpit & instruments | ✅ | HUD + 3 MFD/ADI pages drawn from live state; cockpit screenshots |
| 6 | Terrain & airports | ✅ | runway flat ±0.05 m; deterministic heights; worker-streamed chunk LOD; city 4 481 buildings and ~2 200 trees at the test point |
| 7 | Weather, lighting, VFX | ✅ | 6 weather presets, day/night, clouds, rain, lightning, vapour, contrails, AB diamonds, heat haze (screenshots) |
| 8 | Combat effects (fictional) | ✅ | browser check: gun kill, missile lock → homing kill, flares, explosions (see §4) |
| 9 | Missions, audio, replay | ✅ | all 13 modes + 4 lessons started in the browser with live objectives and no page errors; spawn-point tests; logbook persisted; audio RMS follows rpm; replay test + browser check |
| 10 | Optimisation & deploy | ✅ | presets Low…Cinematic; adaptive internal resolution; build in `games/falcon/`; registered in the BABA library; static integrity 24/24 |

## 4. Progress log

### Stage 1 — Research & architecture — ✅
* Project scaffold (TypeScript strict, Vite, Vitest), this plan.

### Stages 2–4 — Airframe, flight model, engine — ✅
* Lofted airframe with LERX, blended wing, intake, nozzle petals, gear legs/doors, canopy, pilot.
* 6-DOF model, FBW, engine and ground model covered by 18 physics tests (list in `tests/physics.test.ts`).

### Stage 5 — Cockpit — ✅
* Cockpit tub with liner, consoles, glare shield, HUD combiner; HUD clipped to the combiner field of view.
* MFD atlas (768×256 canvas, 15 Hz): ENG/FUEL page, standby ADI with air-data boxes and cautions, HSD map.

### Stage 6 — World — ✅
* 130 km procedural world: mountains, coast, sea, islands, main airbase, mountain strip, city, carrier.
* Terrain chunks meshed in 3 Web Workers; streamed instanced forests and city blocks with lit windows.

### Stage 7 — Weather, lighting, VFX — ✅
* Presets: clear, scattered, overcast, rain, storm, fog. Overcast deck, low-visibility band, in-cloud whiteout.
* Fix: the bright Preetham mie glow around a high sun bloomed into a veil over the whole frame when looking
  sunward. Sky scatter radiance is now soft-capped below the bloom threshold (sun disc untouched) and the
  bloom high-pass is soft-knee and bounded. Verified with before/after screenshots looking south at noon.

### Stage 8 — Fictional combat — ✅
* Training drones, gun (510 rds, 50 rds/s), 4 missiles (30° cone, 1.5 s lock), flares, hostile training rockets.
* Browser check (Playwright, combat mission): drone placed 450 m ahead → destroyed by gun (+1000);
  missile lock acquired (`MSL 4 LOCKED`), launched, drone destroyed ~6 s later.
* Fix: holding the gun trigger left a queued key press that fired a missile when switching weapons.

### Stage 9 — Missions, audio, replay — ✅
* Modes: Free Flight, Take-off, Landing, Formation, Mountain, Low-level, Aerobatics, Night, Storm,
  Emergency Landing, Carrier Fly-by, Air Combat, Cinematic; Flight School: 4 lessons.
* Main menu with live 3-D showroom; mission briefings, medals, bests; time/weather/start; settings
  (quality, adaptive resolution, FOV, volume, units, sensitivity/dead-zone/expo, invert, mouse stick);
  key rebinding and joystick axis mapping; logbook, totals, achievements.
* In flight: pause menu (resume, replay, photo, keys, restart, end & debrief, quit), debrief with score,
  medal, statistics and new achievements; free-flight crash leads to the debrief.
* Replay: 90 s at 30 Hz, interpolated, scrubbing, 0.1×–2×, camera cycling. Photo mode: physics frozen,
  HUD hidden, FOV / exposure / saturation / vignette / time-of-day, letterbox, PNG capture.
* Browser flow check: menu → Landing Challenge → pause → replay at 0.25× → exit (live state restored,
  clock resumed) → photo mode → end flight → debrief → menu → logbook shows the sortie.
* Every mode and lesson was started in the browser (Playwright) and ran with its objective and no page
  errors. This found a bug: Lesson 3 spawned inside an 812 m hill and the contact springs blew the state up
  to 10¹⁰ m. Fixes: a left-hand circuit west of the field, `placeInAir` never places the jet inside terrain,
  and penetration deeper than 2.5 m is a terrain-collision crash instead of a spring force.
  `tests/spawn.test.ts` flies every fixed spawn point hands-off for 5 s and checks the teleport case.

### Stage 10 — Optimisation & deploy — ✅
* Adaptive resolution (optional, off by default since the post-release fixes) lowers the composer pixel ratio when FPS < 45, raises it again > 57.
* Fix: the ocean disc lived in the floating-origin group but was positioned in render space, so after a
  rebase its detailed centre was ~10 km away from the camera.
* Production build (`npm run build`): three.js 552 kB (138 kB gzip), app 362 kB (142 kB gzip), worker 5 kB.
* BABA registration: `js/games.js` (list, cover, embedded route `#falcon`), `js/oyunlar.js` (blurb),
  cover `img/library/falcon-shot.jpg` (in-engine frame), `sw.js` cache bump, `index.html` script version.
  Checked embedded in the portal (iframe loads, menu renders).

### Post-release fixes (player feedback: too dark, missiles unusable, low resolution, washed-out light) — ✅
* **Lighting.** The blue sky IBL (`scene.environmentIntensity`) dominated every surface and washed the
  paint near-white; it is now `(0.1 + 0.12·daylight)·(1 − 0.6·overcast)`. Measured on the aircraft in a
  light-toggle probe: daytime fuselage pixel went from ~[174,202,227] to ~[144,170,197] (grey, not white).
  Clearer daytime air (visibility 80 / 55 km, lower turbidity), a mild contrast curve in the grade pass.
* **Night / storm.** Exposure eases up at night (×2.4 at full dark), moonlight and night ambient raised,
  a narrow warm spotlight floods the instrument panel in the cockpit view at night and in overcast,
  forward formation-light strips are hidden in the cockpit view (they glared on the glare shield).
  Storm horizon and in-cloud whiteout are darker grey instead of white.
* **Weapons.** Free Flight now carries weapons and 4 unarmed practice drones that respawn 25 s after a kill
  near the player; 8 missiles, re-armed when stopped on the ground. Missile is the default weapon in every
  mode; lock cone 40°, range 15 km, lock time 1 s; a missile fired without a lock flies unguided. Messages
  confirm launches and an empty rack; the start toast lists the weapon keys.
  Verified in-browser: lock acquired, guided missile destroyed a drone 4 km away in 7.3 s of sim time,
  the drone respawned.
* **Resolution.** Renderer pixel ratio now uses the display's full devicePixelRatio (cap 3, was 2), a new
  *Render resolution* setting (50–200 %, also `?res=`) multiplies the preset scale, presets raised
  (low 0.8, medium 1, high 1, ultra 1.25, cinematic 1.5), adaptive resolution is off by default and never
  drops below 75 % of the preset. The cockpit display atlas is drawn 2× (1536×512) and the HUD canvas at
  ≥ 1.5× device pixels. Verified: at DPR 2 on a 960×540 viewport the composer renders 1920×1080.

## 5. QA

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | 45 / 45 passing (physics 18, spawn 14, model 5, world 5, autopilot 2, replay 1) |
| `node tests/baba2/static-integrity.cjs` (repo root) | 24 / 24 |
| Browser (headless Chromium, SwiftShader software GL) | no page errors in the menu, all 13 modes and 4 lessons, replay, photo mode, debrief, portal embed |
| CPU frame time (SwiftShader) | 5–9 ms simulation + scene update; frame rate itself is GPU-bound (~10 FPS in software GL) |

## 6. Known limitations (honest list)

* **No real-GPU frame-rate measurement yet.** All browser checks ran in software rendering; the 60 FPS
  target on mid-range hardware is unverified. Adaptive resolution exists to protect it.
* Aircraft, textures and sounds are **procedural** (generated in code), not authored glTF/PBR assets
  or recordings. There is no separate glTF pipeline; LOD is a build-time detail factor, not runtime
  LOD switching.
* Shadows use a single directional shadow map around the aircraft (no cascaded shadow maps for terrain).
* Clouds are instanced billboards, not ray-marched volumes; flying through them uses a fog whiteout.
* The replay records the player's aircraft only; AI aircraft, drones and effects stay frozen while it plays.
* Menus are mouse/keyboard driven; gamepads fly the aircraft but do not navigate menus.
* At night the outside of the aircraft is lit only by moonlight, formation/nav lights and AB glow; only the
  cockpit panel has a flood light.
* Supersampling above 100 % costs GPU time roughly with the square of the setting; it is a user choice.
* Flight model numbers are plausible for a light-weight fighter from public sources; it is an
  entertainment simulator, not a training device or a reproduction of any real aircraft's data.
