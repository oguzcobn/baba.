import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase04_qa';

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
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
    await page.waitForTimeout(1200);

    // 1. Inspect live 5v5 skeletal animation controllers
    const animReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const controllers = engine.getAnimationControllers();
      const libs = new Set(controllers.map((c) => c.library));
      const states = controllers.map((c) => c.getState());
      const footIKs = controllers.map((c) => c.getLastFootIK());
      const allCrossfadesValid = controllers.every((c) => {
        const f = c.getLastCrossfadeSec();
        return f >= 0.12 && f <= 0.25;
      });
      const noFootPenetration = footIKs.every(
        (ik) => ik.leftFootWorldY > 0.04 && ik.rightFootWorldY > 0.04
      );
      return {
        controllerCount: controllers.length,
        sharedLibraryCount: libs.size,
        clipCount: controllers[0]?.library.listStates().length ?? 0,
        states,
        allCrossfadesValid,
        noFootPenetration,
      };
    });

    // Capture live 5v5 animated stadium overview & midfield action
    await page.evaluate(() => window.__TOUCHLINE__.getCameraRig()?.setPresetView('overview', true));
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, 'phase04_animated_5v5_overview.png') });
    const overviewStats = await page.evaluate(() => window.__TOUCHLINE__.getPerformanceSnapshot());

    await page.evaluate(() => window.__TOUCHLINE__.getCameraRig()?.setPresetView('lineup', true));
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, 'phase04_animated_midfield.png') });

    // 2. Test explicit one-shot action trigger + sync event emission
    const actionSyncReport = await page.evaluate(async () => {
      const engine = window.__TOUCHLINE__;
      const events = [];
      const off = engine.bus.on('anim:sync', (ev) => events.push(ev));
      engine.triggerPlayerAction(2, 'shootCurled');
      // Advance deterministic 1/60s frames so SwiftShader frame-rate throttling does not stall the clip
      const ctrl = engine.getAnimationControllers()[2];
      for (let i = 0; i < 45; i++) {
        ctrl.update(1 / 60, { velocityX: 0, velocityZ: 0, facingYawRad: 0 });
      }
      // Also verify cyclic locomotion emits onFootstep deterministically
      const runner = engine.getAnimationControllers()[3];
      for (let i = 0; i < 45; i++) {
        runner.update(1 / 60, { velocityX: 0, velocityZ: 5.4, facingYawRad: 0 });
      }
      off();
      return {
        totalSyncEvents: events.length,
        hasFootsteps: events.some((e) => e.eventType === 'onFootstep'),
        hasKickImpact: events.some((e) => e.eventType === 'onKickImpact' && e.state === 'shootCurled'),
      };
    });

    // 3. Switch to Phase 04 Animation Lab showcase and capture close-up poses
    await page.evaluate(() => window.__TOUCHLINE__.buildAnimationShowcaseScene());
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(outDir, 'phase04_animation_lab.png') });

    // 4. Verify 10 stadium reloads leak zero GPU resources or mixers
    const leakCheck = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      engine.setQualityPreset('High');
      const before = engine.getPerformanceSnapshot();
      for (let i = 0; i < 10; i++) {
        engine.buildModernEuropeanStadium('High');
      }
      const after = engine.getPerformanceSnapshot();
      return { before, after };
    });

    console.log('ANIMATION REPORT:', JSON.stringify(animReport, null, 2));
    console.log('ACTION SYNC REPORT:', JSON.stringify(actionSyncReport));
    console.log('OVERVIEW STATS (Animated 5v5, High):', JSON.stringify(overviewStats));
    console.log('LEAK CHECK:', JSON.stringify(leakCheck));
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) process.exitCode = 1;
    if (
      animReport.controllerCount !== 10 ||
      animReport.sharedLibraryCount !== 1 ||
      animReport.clipCount < 26 ||
      !animReport.allCrossfadesValid ||
      !animReport.noFootPenetration
    ) {
      console.error('FAIL: Phase 04 animation controller invariants failed');
      process.exitCode = 1;
    }
    if (!actionSyncReport.hasFootsteps || !actionSyncReport.hasKickImpact) {
      console.error('FAIL: Phase 04 animation sync events (onFootstep / onKickImpact) did not fire');
      process.exitCode = 1;
    }
    if (overviewStats.drawCalls >= 90 || overviewStats.triangles >= 250000) {
      console.error('FAIL: Phase 04 exceeded High preset draw-call or triangle budget');
      process.exitCode = 1;
    }
    if (
      leakCheck.after.geometries > leakCheck.before.geometries ||
      leakCheck.after.textures > leakCheck.before.textures
    ) {
      console.error('FAIL: GPU leak detected across 10 animated stadium reloads');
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
