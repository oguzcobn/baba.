import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase08_qa';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
};

async function run() {
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--allow-file-access-from-files',
    ],
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    // 1. Mobile Landscape Viewport (iPhone 15 Landscape: 844x390)
    const page = await browser.newPage({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.route('http://touchline.local/**', async (route) => {
      const url = new URL(route.request().url());
      const rel = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
      const fullPath = path.join(distDir, rel);
      if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath)) {
        await route.fulfill({ status: 404, body: 'Not found' });
        return;
      }
      const ext = path.extname(fullPath);
      await route.fulfill({
        status: 200,
        contentType: MIME[ext] || 'application/octet-stream',
        body: fs.readFileSync(fullPath),
      });
    });

    await page.goto('http://touchline.local/index.html?debug&lang=en', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => window.__TOUCHLINE__ && window.__TOUCHLINE__.stateMachine.state === 'Match',
      { timeout: 20000 }
    );

    // Launch Phase 08 playable 5v5 scene
    await page.evaluate(() => {
      window.__TOUCHLINE__.buildPhase08PlayableScene('High', 'Pro');
    });
    await page.waitForTimeout(800);

    // Verify HUD elements exist and simulate multi-touch (left joystick + sprint + shoot charge)
    const hudCheck = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const input = engine.getInputManager();
      const bridge = engine.getPlayerControlBridge();
      const hud = engine.getTouchHUD();
      const now = performance.now();

      // Simultaneous 3-pointer touch: joystick + sprint + shoot charge
      input.joystick.handlePointerDown(101, 110, 290);
      input.joystick.handlePointerMove(101, 165, 270);
      input.actionPad.handleSlotDown('sprint', 102, now);
      input.actionPad.handleSlotDown('secondary', 103, now - 350);
      hud.syncVisuals();

      return {
        hudVisible: hud.isVisible(),
        mode: input.getMode(),
        activePointers: (input.joystick.getState().active ? 1 : 0) + input.actionPad.getActivePointerCount(),
        activePlayerId: bridge.getActivePlayerId(),
      };
    });

    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, 'phase08_mobile_landscape_attack.png') });

    // Release shoot, toggle joystick size & camera elevation, then switch to defense visual check
    const controlsReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const input = engine.getInputManager();
      const bridge = engine.getPlayerControlBridge();
      const rig = engine.getCameraRig();
      const ball = engine.getBallPhysics();
      const ai = engine.getAIMatchDirector();
      const hud = engine.getTouchHUD();

      const now = performance.now();
      input.actionPad.handlePointerUp(103, now);
      input.actionPad.handlePointerUp(102, now);
      input.joystick.handlePointerUp(101);

      // Step 240 frames (4s) of live gameplay with dynamic camera tracking
      const dt = 1 / 60;
      for (let i = 0; i < 240; i++) {
        ball.step(dt / 2);
        ball.step(dt / 2);
        bridge.update(dt, now + i * 16.67);
        ai.update(dt, null);
      }

      // Exercise manual switch + joystick size + elevation
      const prevPlayer = bridge.getActivePlayerId();
      const nextPlayer = bridge.switchPlayer('manual');
      engine.setJoystickSize('large');
      engine.setCameraElevationDeg(44, true);
      input.setMode('defense');
      hud.syncVisuals();

      const m = bridge.getMetrics();
      const cam = rig.getDiagnostics();
      const perf = engine.getPerformanceSnapshot();

      return {
        prevPlayer,
        nextPlayer,
        joystickRadiusPx: input.joystick.getRadiusPx(),
        camera: cam,
        metrics: {
          maxInputLatencyMs: Number(m.maxInputLatencyMs.toFixed(2)),
          maxSimultaneousPointers: m.maxSimultaneousPointers,
          manualSwitches: m.manualSwitches,
          passingOptionsVisibleRatio: Number(m.passingOptionsVisibleRatio.toFixed(3)),
        },
        perf,
      };
    });

    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, 'phase08_mobile_defense_mode.png') });

    // 2. Desktop / Tablet Wide Viewport (1280x720)
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(() => {
      window.__TOUCHLINE__.buildPhase08PlayableScene('High', 'Pro');
    });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(outDir, 'phase08_desktop_wide.png') });

    // 3. Leak check across 6 reloads of Phase 08 scene (ensures HUD DOM + GPU resources clean up)
    const leakCheck = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      engine.buildPhase08PlayableScene('High');
      const before = engine.getPerformanceSnapshot();
      for (let i = 0; i < 6; i++) {
        engine.buildPhase08PlayableScene('High');
      }
      const after = engine.getPerformanceSnapshot();
      const hudNodes = document.querySelectorAll('[data-testid="touchline-mobile-hud"]').length;
      return { before, after, hudNodes };
    });

    console.log('PHASE 08 HUD CHECK:', JSON.stringify(hudCheck));
    console.log('PHASE 08 REPORT:', JSON.stringify(controlsReport, null, 2));
    console.log('PHASE 08 LEAK CHECK:', JSON.stringify(leakCheck));
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) process.exitCode = 1;
    if (hudCheck.activePointers !== 3) {
      console.error('FAIL: Multi-touch pointer tracking did not register 3 simultaneous pointers');
      process.exitCode = 1;
    }
    if (controlsReport.metrics.maxInputLatencyMs >= 16) {
      console.error('FAIL: Input latency exceeded 16 ms');
      process.exitCode = 1;
    }
    if (controlsReport.camera.maxAzimuthDeltaDeg > 0.01) {
      console.error('FAIL: Camera executed unexpected azimuth rotation snap');
      process.exitCode = 1;
    }
    if (controlsReport.metrics.passingOptionsVisibleRatio < 0.9) {
      console.error('FAIL: Passing-option visibility dropped below 90%');
      process.exitCode = 1;
    }
    if (leakCheck.hudNodes !== 1) {
      console.error('FAIL: Duplicate MobileTouchHUD DOM nodes leaked across reloads:', leakCheck.hudNodes);
      process.exitCode = 1;
    }
    if (
      leakCheck.after.geometries > leakCheck.before.geometries ||
      leakCheck.after.textures > leakCheck.before.textures
    ) {
      console.error('FAIL: GPU leak detected across Phase 08 reloads');
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
