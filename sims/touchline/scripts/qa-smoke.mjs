import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const screenshotPath =
  process.argv[2] ||
  '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase01_smoke.png';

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

    // Serve dist/ via in-memory route interception so sandboxed Chromium needs no network socket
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
      { timeout: 15000 }
    );

    // Let simulation run ~1.2 seconds so telemetry overlay updates & physics steps accumulate
    await page.waitForTimeout(1200);

    const beforeReload = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const snap = engine.getPerformanceSnapshot();
      const metrics = engine.loop.getMetrics();
      const telemetryText = document.getElementById('touchline-telemetry')?.innerText ?? '';
      return {
        state: engine.stateMachine.state,
        snap,
        totalLogicSteps: metrics.totalLogicSteps,
        totalPhysicsSteps: metrics.totalPhysicsSteps,
        telemetryText,
      };
    });

    fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
    await page.screenshot({ path: screenshotPath });

    // Exercise 10 scene reload cycles to verify zero GPU geometry/texture leaks
    const afterReloads = await page.evaluate(async () => {
      const engine = window.__TOUCHLINE__;
      for (let i = 0; i < 10; i++) {
        await engine.buildPhase01DiagnosticScene();
      }
      return engine.getPerformanceSnapshot();
    });

    console.log('STATE:', beforeReload.state);
    console.log('STEPS:', beforeReload.totalLogicSteps, 'logic /', beforeReload.totalPhysicsSteps, 'physics');
    console.log('BEFORE RELOADS:', JSON.stringify(beforeReload.snap));
    console.log('AFTER 10 RELOADS:', JSON.stringify(afterReloads));
    console.log('TELEMETRY:\n' + beforeReload.telemetryText);
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      process.exitCode = 1;
    }
    if (beforeReload.totalPhysicsSteps <= 0) {
      console.error('FAIL: Physics did not step');
      process.exitCode = 1;
    }
    if (
      afterReloads.geometries > beforeReload.snap.geometries ||
      afterReloads.textures > beforeReload.snap.textures
    ) {
      console.error('FAIL: GPU memory leaked across 10 scene reload cycles');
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
