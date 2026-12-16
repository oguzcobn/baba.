# TOUCHLINE. — Complete Project Handoff & Architecture Guide

**TOUCHLINE.** is a mobile-first isometric 3D football game built with **Three.js (WebGL2)**, **TypeScript 5 (strict)**, **Vite 5**, and **Rapier3D (`@dimforge/rapier3d-compat`)**. All 12 roadmap phases are implemented and verified (`tsc --noEmit`, 12 Vitest suites / 63 tests passing, production Vite build, headless Chromium QA, and GitHub Pages PWA deployment).

---

## 1. Quick Start

```bash
npm install
npm run dev          # Local dev server (Vite, port 5173)
npm run verify:all   # TypeScript typecheck + all 12 Vitest suites + production build
npm run qa:phase12   # Headless Chromium benchmark, 6-stadium check, 3-match leak audit
```

---

## 2. Repository Structure

```text
touchline/
├── index.html                           # Mobile-first landscape entry + PWA manifest link
├── package.json                         # v1.0.0 scripts & dependencies
├── tsconfig.json                        # Strict TypeScript config
├── vite.config.ts                       # Static-host (base: './') + manualChunks (three, rapier)
├── .github/workflows/deploy-pages.yml   # GitHub Actions CI + GitHub Pages deployment
├── public/
│   ├── .nojekyll                        # Static asset serving on GitHub Pages
│   ├── manifest.webmanifest             # Fullscreen landscape PWA manifest
│   ├── sw.js                            # Offline-first / stale-while-revalidate Service Worker
│   ├── icons/                           # 192px & 512px SVG PWA icons
│   ├── decoders/                        # Local Basis (KTX2) & Draco WASM decoders
│   └── assets/characters/               # Rigged GLB meshes (footballer_lod0/1, goalkeeper_lod0, hairstyles)
├── src/
│   ├── main.ts                          # Bootstrap + safe HTTPS/localhost Service Worker registration
│   ├── core/                            # TouchlineEngine, GameLoop (60Hz logic / 120Hz physics), EventBus, StateMachine, ResourceTracker, AssetManager
│   ├── rendering/                       # WebGL2RendererConfig, IsometricCameraRig, LightingRig, PitchMaterial, GrassInstancer, PostFXPipeline, QualityPresets, AdaptivePerformanceController
│   ├── stadiums/                        # StadiumRegistry + 6 biomes (Modern European, Small Urban, Coastal, Mountain, Night Floodlit, Street Arena)
│   ├── characters/                      # RiggedPlayerFactory, KitTextureAtlas (1024px PBR), BodyTypeScaler, TeamRosterPresets, CharacterTypes
│   ├── animation/                       # AnimationController, FootballClipLibrary (26 clips), FootIKSolver, LocomotionDemoDirector
│   ├── physics/                         # BallPhysicsEngine (Magnus/Drag/Spin), SweptCollisionSolver (CCD), GoalNetClothSim, KickProfiles, PhysicsConstants, RapierBootstrap, MatchBallMesh
│   ├── gameplay/                        # MatchRulesEngine, MatchStatsTracker, PlayerMovementController, DribbleController, KickTrajectorySolver, TackleDuelResolver, RefereeController, SetPieceMarkers, GroundIndicators
│   ├── ai/                              # AIMatchDirector, TacticalCoordinator, FormationAnchorMap, PassingLaneEvaluator, GoalkeeperAI, DifficultyProfiles, TacticalDebugOverlay
│   ├── controls/                        # InputManager, MobileTouchHUD, VirtualJoystick, ContextActionPad, DesktopInputAdapter, HapticsBridge, PlayerControlBridge
│   ├── audio/                           # SpatialAudioEngine (Web Audio API), DynamicCrowdIntensity
│   ├── vfx/                             # PooledParticleSystem, ShotTrailRibbon, WeatherController, ReplayRecorder (8s ring buffer)
│   ├── modes/                           # GameModeTypes (10 modes), ClubCatalog, OffsideEvaluator, ProgressionStore (localStorage), FreeKickChallengeDirector
│   └── ui/                              # PremiumMenuUI, PlayerPreviewStage, MatchScoreboardHUD, TelemetryOverlay
├── tests/                               # 12 Vitest suites (63 tests covering Phases 01–12)
└── scripts/                             # Procedural GLB builder (generate-character-glbs.py) + qa-smoke.mjs & qa-phase02..12.mjs
```

---

## 3. Core Engineering Contracts (Preserve When Extending)

1. **Fixed-Timestep Simulation**: `GameLoop` runs logic at `60 Hz` and physics sub-steps at `120 Hz` (`1/120 s`), interpolating render transforms by `alpha`. Never couple ball physics or AI steering to variable `requestAnimationFrame` deltas.
2. **Zero-Leak GPU Disposal (`ResourceTracker`)**: Every scene geometry, material, texture, render target, and cloned `THREE.Skeleton` (which owns an internal `boneTexture`) must be registered via `tracker.track(...)` so `clearSceneAndPhysics()` leaves zero GPU drift across match reloads.
3. **Aerodynamic Ball & Swept CCD**: The ball is never welded to a player's feet. `BallPhysicsEngine` simulates FIFA Size 5 mass (`0.43 kg`), radius (`0.11 m`), drag crisis, 3D Magnus lift, and surface-dependent bounce/rolling friction, with swept sphere-cast CCD against goalposts, crossbar, and player capsules.
4. **Adaptive Mobile Performance**: `AdaptivePerformanceController` handles GPU-tier auto-detection, closed-loop Dynamic Resolution Scaling (`0.65×` to `maxPixelRatio`), and 10 Hz camera-frustum Animation LOD without slowing physics, AI, or touch input.
5. **No Backend Required**: Career Mode, League/Tournament standings, and Kit Studio custom kits persist locally via `ProgressionStore` (`localStorage`). Static hosting works out-of-the-box via `vite.config.ts` (`base: './'`).

---

## 4. Suggested Next Steps for Continued Development

- **Replace / Upgrade Character Art**: Swap `public/assets/characters/*.glb` with bespoke sculpted Mixamo-compatible humanoid GLBs (preserving the 52-bone Mixamo hierarchy and 4-quadrant UV atlas layout documented in `src/characters/KitTextureAtlas.ts`).
- **Audio Assets**: Add real recorded Ogg/AAC crowd chants and stadium foley stems into `SpatialAudioEngine` to layer over the procedural Web Audio synthesizer.
- **Physical Mobile GPU Profiling**: Deploy via GitHub Pages (`.github/workflows/deploy-pages.yml`) and profile live 60 FPS / 30 FPS performance and touch ergonomics on physical iOS Safari and Android Chrome devices.

---

## 5. BABA. Integration (2026-12-16)

TOUCHLINE. lives inside the BABA. site. The source is `sims/touchline`; `npm run build` writes the static bundle straight into `games/touchline/` (committed, because GitHub Pages serves the repository as-is). The library opens it at `#touchline` through `openEmbeddedGame` in `js/games.js`.

```bash
cd sims/touchline
npm ci
npm run verify:all   # typecheck + 13 Vitest suites + build into ../../games/touchline
```

What changed relative to the original handoff:

| Area | Change |
| --- | --- |
| Language | `src/i18n.ts`: Turkish/English UI following the shell's `localStorage.baba_lang` (default Turkish, `?lang=en` forces English). Match-engine strings stay English and are translated where they are displayed (`matchText`), so engine tests are unchanged. |
| BABA SDK | `index.html` loads `../_lib/baba-sdk.js` first: the shell's Pause button freezes rAF/time/audio, and the menu gets a **KÜTÜPHANE** (library) button that calls `BABASDK.exit()`. The game's own Service Worker is not registered inside the BABA site (the root SW caches it). |
| Start screen | The mode picker opens on launch over the live stadium. `?debug` keeps the old attract-mode start for the QA scripts. |
| Telemetry | The developer overlay is hidden for players; show it with `?debug`, `localStorage.touchline.debug = '1'`, or `` ` `` / F3. |
| Download size | Rapier3D (4.3 MB, 1.6 MB gzip) only mirrored the ball as a kinematic body in matches and is no longer created there; ball flight is `BallPhysicsEngine`. Rapier is now a lazy chunk loaded only by `buildPhase01DiagnosticScene()` (now async). The duplicate `public/decoders` were removed, because three r18x ships its Draco/Basis decoders and fetches them only for compressed assets (the current GLBs use none). |
| Mobile | On screens up to 1000 px wide the top-right HUD pills stack vertically so they clear the centred scoreboard. |
| QA scripts | `scripts/qa-*.mjs` read `../../games/touchline`, open `index.html?debug&lang=en`, and take `CHROMIUM_PATH` for the browser. |

The BABA browser test `tests/baba2/game-sdk.spec.cjs` includes `touchline` in `SDK_GAMES`.
