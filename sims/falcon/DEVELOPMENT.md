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

## 2. Architecture

```
src/
  main.ts                 boot, quality detection, menu → session
  core/      loop.ts (fixed-step 240 Hz physics, interpolated rendering), input.ts (kbd/mouse/gamepad,
             mappings, dead-zones), settings.ts, events.ts, math.ts
  physics/   atmosphere.ts (ISA), aero.ts (coefficient build-up), engine.ts (spool, AB, fuel),
             fbw.ts (g/rate command, AoA limiter), gear.ts (strut/tyre), aircraft.ts (6-DOF rigid
             body, integrator, damage), weather.ts (wind, gusts, turbulence)
  world/     terrain-height.ts (deterministic height + surface type, shared by physics & renderer),
             terrain.ts (chunked quadtree LOD), ocean.ts, airport.ts, vegetation.ts, city.ts, sky.ts,
             clouds.ts, origin.ts (floating origin)
  aircraft/  model.ts (procedural lofted airframe), parts/*.ts, materials.ts (procedural PBR maps),
             liveries.ts, animator.ts (surfaces, gear, canopy, nozzle, pilot), lod.ts
  fx/        afterburner.ts, particles.ts (pooled GPU particles), vapor.ts, contrail.ts,
             explosions.ts, missiles.ts
  cockpit/   cockpit.ts (3D pit), hud.ts (canvas → emissive glass), mfd.ts
  audio/     audio.ts (Web Audio synthesis: engine, AB, wind, gear, warnings, radio)
  camera/    cameras.ts (cockpit, chase, orbit, wing, gear, fly-by, tower, free, photo)
  game/      missions.ts, scoring.ts, ai.ts, replay.ts, logbook.ts
  ui/        menu.ts, hud-overlay.ts, settings-ui.ts
tests/       vitest unit/integration tests (physics, atmosphere, FBW, gear, determinism)
```

### Key conventions
* **World frame**: three.js — X east, Y up, Z south, metres. Positions are float64 in physics; the
  scene is rendered relative to a floating origin re-based every 2 km so GPU float32 never sees
  large coordinates.
* **Body frame for aerodynamics**: FRD (x forward, y right, z down). The rendered model's local frame
  is three.js style (nose −Z, up +Y, right +X); `bodyToLocal(x,y,z) = (y, −z, −x)`.
* **Angular rates**: p (roll right +), q (pitch up +), r (yaw right +), in FRD.
* **Physics never reads keyboard state directly** — inputs become pilot commands (stick, pedals,
  throttle), FBW converts them into surface commands, actuators rate-limit surfaces, aero produces
  forces/moments, the rigid body integrates. No position is ever set from input.
* **Fixed timestep** 1/240 s with an accumulator; rendering interpolates between the last two
  physics states, so behaviour is identical at 30, 60 or 144 FPS (tested).

## 3. Roadmap & acceptance criteria

| # | Stage | Measurable acceptance criteria | Status |
|---|---|---|---|
| 1 | Research & architecture | This document; project builds (`npm run build`) and tests run (`npm test`) | ✅ |
| 2 | Aircraft model & materials | Airframe built from lofted cross-sections (no primitive boxes for the airframe); named hierarchy for every animated part; ≥ 3 liveries; 3 LODs; procedural normal/roughness/metal maps; hierarchy test passes | see §4 |
| 3 | Core flight dynamics | Level trim at 250 m/s/3 km holds altitude ±30 m over 60 s; stall near 25–30° AoA; 1-g stall speed 60–80 m/s at landing weight; max sustained g ≥ 8 at corner speed; determinism across frame rates (bit-identical state) | see §4 |
| 4 | Engine, atmosphere, controls | Spool idle→MIL in 3–5 s; AB light adds ≥ 50 % thrust; fuel decreases and mass follows; density at 11 km within 1 % of ISA; FBW limits AoA ≤ 26° and g ≤ 9 | see §4 |
| 5 | Cockpit & instruments | HUD/MFD values equal simulation values (test reads both); cockpit camera adjustable | see §4 |
| 6 | Terrain & airports | Deterministic height shared with physics; no cracks (skirts); runway flat ±0.05 m; chunk LOD streaming; floating origin | see §4 |
| 7 | Weather, lighting, VFX | Day/night cycle, 4 weather presets, clouds, rain, lightning, vapour, contrails, AB shader with shock diamonds | see §4 |
| 8 | Combat effects | Fictional missiles visibly separate from pylons (separation test), smoke trails, layered explosions; no real guidance laws | see §4 |
| 9 | Missions, audio, replay | ≥ 10 modes playable, scoring/logbook persisted; synthesized audio reacts to rpm/speed; replay with slow motion | see §4 |
| 10 | Optimisation & deploy | Quality presets Low…Cinematic; adaptive resolution; production build in `games/falcon/`, registered in BABA. game library | see §4 |

## 4. Progress log

(Updated at each checkpoint commit.)

### Stage 1 — Research & architecture — ✅ done
* Project scaffold (TypeScript strict, Vite, Vitest), this plan.
