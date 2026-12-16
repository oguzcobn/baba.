import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase02_qa';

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

    const views = ['overview', 'center', 'westGoal', 'corner'];
    const viewStats = {};

    for (const view of views) {
      await page.evaluate((v) => {
        window.__TOUCHLINE__.getCameraRig()?.setPresetView(v, true);
      }, view);
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(outDir, `phase02_${view}.png`) });
      viewStats[view] = await page.evaluate(() => window.__TOUCHLINE__.getPerformanceSnapshot());
    }

    // Return to overview and verify 10 stadium reload cycles leak zero geometries/textures
    const beforeReload = await page.evaluate(() => {
      window.__TOUCHLINE__.getCameraRig()?.setPresetView('overview', true);
      return window.__TOUCHLINE__.getPerformanceSnapshot();
    });

    const afterReloads = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      for (let i = 0; i < 10; i++) {
        engine.buildModernEuropeanStadium('High');
      }
      return engine.getPerformanceSnapshot();
    });

    // Verify Low/Medium/High presets switch cleanly
    const presetChecks = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const res = {};
      for (const p of ['Low', 'Medium', 'High']) {
        engine.setQualityPreset(p);
        res[p] = engine.getCurrentPreset().id;
      }
      return res;
    });

    console.log('PHASE 02 VIEW STATS:', JSON.stringify(viewStats, null, 2));
    console.log('BEFORE 10 STADIUM RELOADS:', JSON.stringify(beforeReload));
    console.log('AFTER 10 STADIUM RELOADS:', JSON.stringify(afterReloads));
    console.log('PRESET CHECKS:', JSON.stringify(presetChecks));
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) process.exitCode = 1;
    if (viewStats.overview.drawCalls >= 90) {
      console.error(`FAIL: Draw calls (${viewStats.overview.drawCalls}) exceeded < 90 budget`);
      process.exitCode = 1;
    }
    if (viewStats.overview.triangles >= 250000) {
      console.error(`FAIL: Triangles (${viewStats.overview.triangles}) exceeded < 250k budget`);
      process.exitCode = 1;
    }
    if (
      afterReloads.geometries > beforeReload.geometries ||
      afterReloads.textures > beforeReload.textures
    ) {
      console.error('FAIL: GPU resource leak detected across 10 stadium reloads');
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
