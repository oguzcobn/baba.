import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase03_qa';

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

    // Inspect spawned 5v5 players
    const playerReport = await page.evaluate(() => {
      const players = window.__TOUCHLINE__.getPlayers();
      const skeletons = new Set(players.map((p) => p.skeleton));
      return {
        count: players.length,
        uniqueSkeletons: skeletons.size,
        allHave22Bones: players.every((p) => p.skeleton.bones.length === 22),
        allHaveHair: players.every((p) => p.hairMesh !== null),
        noneInTPose: players.every((p) => Math.abs(p.bones.LeftArm.rotation.z) > 0.5),
        lodLevelsHigh: players.map((p) => p.lodLevel),
      };
    });

    // Capture 5v5 overview, midfield lineup, and west goalkeeper views
    await page.evaluate(() => window.__TOUCHLINE__.getCameraRig()?.setPresetView('overview', true));
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, 'phase03_overview_5v5.png') });
    const overviewStats = await page.evaluate(() => window.__TOUCHLINE__.getPerformanceSnapshot());

    await page.evaluate(() => window.__TOUCHLINE__.getCameraRig()?.setPresetView('lineup', true));
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, 'phase03_lineup_midfield.png') });

    await page.evaluate(() => window.__TOUCHLINE__.getCameraRig()?.setPresetView('westGoal', true));
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, 'phase03_west_gk.png') });

    // Verify Low preset switches outfielders to LOD1 cleanly
    const lowLodReport = await page.evaluate(() => {
      window.__TOUCHLINE__.setQualityPreset('Low');
      const players = window.__TOUCHLINE__.getPlayers();
      return {
        count: players.length,
        lodLevelsLow: players.map((p) => p.lodLevel),
      };
    });

    // Restore High and test 10 stadium reloads for zero GPU resource leaks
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

    // Switch to 6-player Character Showcase close-up for visual anatomy & jersey number inspection
    await page.evaluate(() => window.__TOUCHLINE__.buildCharacterShowcaseScene());
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, 'phase03_character_showcase.png') });

    console.log('PLAYER REPORT:', JSON.stringify(playerReport, null, 2));
    console.log('OVERVIEW STATS (5v5 + Stadium, High):', JSON.stringify(overviewStats));
    console.log('LOW LOD REPORT:', JSON.stringify(lowLodReport));
    console.log('LEAK CHECK:', JSON.stringify(leakCheck));
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) process.exitCode = 1;
    if (playerReport.count !== 10 || playerReport.uniqueSkeletons !== 10 || !playerReport.allHave22Bones || !playerReport.allHaveHair || !playerReport.noneInTPose) {
      console.error('FAIL: Player rig/anatomy integrity check failed');
      process.exitCode = 1;
    }
    if (overviewStats.drawCalls >= 90) {
      console.error(`FAIL: Draw calls (${overviewStats.drawCalls}) exceeded < 90 budget`);
      process.exitCode = 1;
    }
    if (overviewStats.triangles >= 250000) {
      console.error(`FAIL: Triangles (${overviewStats.triangles}) exceeded < 250k budget`);
      process.exitCode = 1;
    }
    if (leakCheck.after.geometries > leakCheck.before.geometries || leakCheck.after.textures > leakCheck.before.textures) {
      console.error('FAIL: GPU leak across 10 stadium+character reloads');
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
