import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase05_qa';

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
    await page.waitForTimeout(800);

    // 1. Live engine physics verification:
    //    (a) Test player capsule collision with live GK/outfield colliders
    //    (b) Test curled shot into East goal corner -> goal event + net ripple
    const physicsReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const bp = engine.getBallPhysics();
      const goals = [];
      const collisions = [];
      const offGoal = engine.bus.on('physics:goal', (g) => goals.push(g));
      const offCol = engine.bus.on('physics:collision', (c) => collisions.push(c.kind));

      const halfL = bp.dims.playLength / 2;

      // (a) Verify ball collides with live player capsules (aim at first outfield player)
      const p0 = engine.getPlayers()[0].root.position;
      bp.resetBall(
        bp.position.clone().set(p0.x - 1.5, 0.85, p0.z),
        bp.velocity.clone().set(22, 0, 0),
        bp.angularVelocity.clone().set(0, 0, 0)
      );
      for (let i = 0; i < 30; i++) bp.step(1 / 120);
      const hitPlayer = collisions.includes('player');

      // (b) Clear player colliders for unobstructed curled free-kick into East goal net
      bp.setPlayerColliders([]);
      bp.resetBall(
        bp.position.clone().set(halfL - 5.5, 0.11, 1.0),
        bp.velocity.clone().set(0, 0, 0),
        bp.angularVelocity.clone().set(0, 0, 0)
      );
      engine.launchBallKick({
        profile: 'curled_shot',
        aimDirection: bp.position.clone().set(1, 0, -0.15),
        power: 0.78,
        curl: 0.8,
      });

      for (let i = 0; i < 120; i++) {
        bp.step(1 / 120);
      }

      offGoal();
      offCol();

      const snap = bp.getSnapshot();
      return {
        hitPlayer,
        goalCount: goals.length,
        goalSide: goals[0]?.goalSide ?? null,
        hasNetCollision: collisions.includes('net'),
        collisionKinds: Array.from(new Set(collisions)),
        finalBallX: Number(snap.position.x.toFixed(2)),
        finalBallSpeed: Number(snap.speedMps.toFixed(2)),
        surface: bp.getSurface().id,
      };
    });

    // 2. Capture overview screenshot on High preset
    await page.evaluate(() => window.__TOUCHLINE__.getCameraRig()?.setPresetView('overview', true));
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, 'phase05_stadium_physics_overview.png') });
    const overviewStats = await page.evaluate(() => window.__TOUCHLINE__.getPerformanceSnapshot());

    // 3. Verify 10 reloads leak zero GPU geometries/textures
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

    console.log('PHASE 05 PHYSICS REPORT:', JSON.stringify(physicsReport, null, 2));
    console.log('OVERVIEW STATS (High):', JSON.stringify(overviewStats));
    console.log('LEAK CHECK:', JSON.stringify(leakCheck));
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) process.exitCode = 1;
    if (
      !physicsReport.hitPlayer ||
      physicsReport.goalCount !== 1 ||
      physicsReport.goalSide !== 1 ||
      !physicsReport.hasNetCollision
    ) {
      console.error('FAIL: Phase 05 player collision, goal detection, or net interaction failed');
      process.exitCode = 1;
    }
    if (overviewStats.drawCalls >= 90 || overviewStats.triangles >= 250000) {
      console.error('FAIL: Phase 05 exceeded High preset draw-call or triangle budget');
      process.exitCode = 1;
    }
    if (
      leakCheck.after.geometries > leakCheck.before.geometries ||
      leakCheck.after.textures > leakCheck.before.textures
    ) {
      console.error('FAIL: GPU leak detected across 10 Phase 05 stadium reloads');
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
