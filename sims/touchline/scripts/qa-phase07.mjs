import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase07_qa';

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

    // 1. Activate Phase 07 Tactical AI & GK Intelligence scene with debug overlay
    await page.evaluate(() => {
      window.__TOUCHLINE__.buildPhase07TacticalScene('High', 'Pro', 'Pro', '5v5_1-2-1', '5v5_1-2-1');
      window.__TOUCHLINE__.setTacticalDebugVisible(true);
      window.__TOUCHLINE__.getCameraRig()?.setPresetView('overview', true);
    });
    await page.waitForTimeout(1800);

    await page.screenshot({ path: path.join(outDir, 'phase07_tactical_debug.png') });
    const tacticalStats = await page.evaluate(() => window.__TOUCHLINE__.getPerformanceSnapshot());

    // 2. Turn off debug overlay and capture clean broadcast-style AI-vs-AI match screenshot
    await page.evaluate(() => {
      window.__TOUCHLINE__.setTacticalDebugVisible(false);
    });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(outDir, 'phase07_ai_match_clean.png') });

    // 3. Run deterministic 30-second accelerated simulation inside browser and gather metrics
    const aiReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const ai = engine.getAIMatchDirector();
      const ball = engine.getBallPhysics();
      const dt = 1 / 60;
      for (let i = 0; i < 1800; i++) {
        ball.step(dt / 2);
        ball.step(dt / 2);
        ai.update(dt, null);
      }
      const m = ai.getMetrics();
      return {
        avgTeammateSpacingM: Number(m.avgTeammateSpacingM.toFixed(2)),
        maxSimultaneousPressers: m.maxSimultaneousPressers,
        passAttempts: m.passAttempts,
        passCompletions: m.passCompletions,
        shotsAttempted: m.shotsAttempted,
        gkSaves: m.gkSaves,
        avgAIUpdateMs: Number(m.avgAIUpdateMs.toFixed(3)),
      };
    });

    // 4. Leak check across 6 reloads of Phase 07 Tactical scene
    const leakCheck = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      engine.buildPhase07TacticalScene('High');
      const before = engine.getPerformanceSnapshot();
      for (let i = 0; i < 6; i++) {
        engine.buildPhase07TacticalScene('High');
      }
      const after = engine.getPerformanceSnapshot();
      return { before, after };
    });

    console.log('PHASE 07 AI REPORT:', JSON.stringify(aiReport, null, 2));
    console.log('TACTICAL STATS (High):', JSON.stringify(tacticalStats));
    console.log('LEAK CHECK:', JSON.stringify(leakCheck));
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) process.exitCode = 1;
    if (aiReport.avgTeammateSpacingM < 6.0 || aiReport.maxSimultaneousPressers > 2) {
      console.error('FAIL: Phase 07 spacing or anti-swarm constraint violated');
      process.exitCode = 1;
    }
    if (aiReport.avgAIUpdateMs >= 0.8) {
      console.error('FAIL: Phase 07 AI update budget exceeded 0.8 ms/frame');
      process.exitCode = 1;
    }
    if (tacticalStats.drawCalls >= 105 || tacticalStats.triangles >= 250000) {
      console.error('FAIL: Phase 07 exceeded High preset draw-call or triangle budget');
      process.exitCode = 1;
    }
    if (
      leakCheck.after.geometries > leakCheck.before.geometries ||
      leakCheck.after.textures > leakCheck.before.textures
    ) {
      console.error('FAIL: GPU leak detected across Phase 07 tactical reloads');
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
