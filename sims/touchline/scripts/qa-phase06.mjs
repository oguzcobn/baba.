import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase06_qa';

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

    // 1. Activate Phase 06 Interactive Sandbox Drill
    await page.evaluate(() => {
      window.__TOUCHLINE__.buildPhase06DrillScene('High');
      window.__TOUCHLINE__.getCameraRig()?.setPresetView('overview', true);
    });
    await page.waitForTimeout(1400);

    // Capture live dribble + ground indicator screenshot
    await page.screenshot({ path: path.join(outDir, 'phase06_drill_dribble.png') });
    const drillStats = await page.evaluate(() => window.__TOUCHLINE__.getPerformanceSnapshot());

    // 2. Programmatically exercise dribble touches, pass/shot, tackle duel, and leak check
    const gameplayReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const dir = engine.getGameplayDirector();
      const players = engine.getPlayers();
      const fwdId = players[4].spec.id;
      const defId = players[6].spec.id;

      const touches = [];
      const kicks = [];
      const duels = [];
      const offT = engine.bus.on('gameplay:touch', (t) => touches.push(t));
      const offK = engine.bus.on('gameplay:kick', (k) => kicks.push(k));
      const offD = engine.bus.on('gameplay:duel', (d) => duels.push(d));

      dir.setDrillMode(false);
      dir.setPowerCharge(0.75);
      dir.setMovementCommand(fwdId, { moveX: 1, moveZ: 0.1, sprint: true });
      for (let i = 0; i < 45; i++) {
        dir.update(1 / 60, null);
        engine.getBallPhysics().step(1 / 120);
        engine.getBallPhysics().step(1 / 120);
      }

      const fwdState = dir.getPlayerState(fwdId);
      const defState = dir.getPlayerState(defId);
      defState.position.set(fwdState.position.x + 1.1, 0, fwdState.position.z);
      defState.facingYawRad = -Math.PI / 2;

      const duel = dir.commandDuel('standing_tackle', defId, fwdId);
      const kick = dir.commandKick(fwdId, {
        profile: 'curled_shot',
        aimDirection: fwdState.position.clone().set(1, 0, -0.12),
        power: 0.82,
        curl: 0.85,
      });

      offT();
      offK();
      offD();

      return {
        touchCount: touches.length,
        kickSpeedMps: Number((kick?.launchSpeedMps ?? 0).toFixed(2)),
        duelKind: duel?.kind ?? null,
        duelWinner: duel?.winnerId ?? null,
        indicatorsEnabled: dir.indicators.isEnabled(),
      };
    });

    // 3. Leak check across 6 reloads of Phase 06 Drill scene
    const leakCheck = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      engine.buildPhase06DrillScene('High');
      const before = engine.getPerformanceSnapshot();
      for (let i = 0; i < 6; i++) {
        engine.buildPhase06DrillScene('High');
      }
      const after = engine.getPerformanceSnapshot();
      return { before, after };
    });

    console.log('PHASE 06 GAMEPLAY REPORT:', JSON.stringify(gameplayReport, null, 2));
    console.log('DRILL STATS (High):', JSON.stringify(drillStats));
    console.log('LEAK CHECK:', JSON.stringify(leakCheck));
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) process.exitCode = 1;
    if (gameplayReport.kickSpeedMps < 15 || !gameplayReport.duelKind) {
      console.error('FAIL: Phase 06 kick or duel validation failed');
      process.exitCode = 1;
    }
    if (drillStats.drawCalls >= 95 || drillStats.triangles >= 250000) {
      console.error('FAIL: Phase 06 exceeded High preset draw-call or triangle budget');
      process.exitCode = 1;
    }
    if (
      leakCheck.after.geometries > leakCheck.before.geometries ||
      leakCheck.after.textures > leakCheck.before.textures
    ) {
      console.error('FAIL: GPU leak detected across Phase 06 drill reloads');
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
