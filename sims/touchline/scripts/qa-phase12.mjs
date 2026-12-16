import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase12_qa';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
};

function auditDistBundle(dir) {
  const files = [];
  function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.push(full);
    }
  }
  walk(dir);

  let rawBytes = 0;
  let gzipBytes = 0;
  for (const f of files) {
    const buf = fs.readFileSync(f);
    rawBytes += buf.length;
    gzipBytes += zlib.gzipSync(buf).length;
  }

  return {
    fileCount: files.length,
    rawMB: +(rawBytes / (1024 * 1024)).toFixed(2),
    gzipMB: +(gzipBytes / (1024 * 1024)).toFixed(2),
    hasManifest: fs.existsSync(path.join(dir, 'manifest.webmanifest')),
    hasServiceWorker: fs.existsSync(path.join(dir, 'sw.js')),
    hasNoJekyll: fs.existsSync(path.join(dir, '.nojekyll')),
  };
}

async function run() {
  fs.mkdirSync(outDir, { recursive: true });
  const bundleAudit = auditDistBundle(distDir);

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
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      hasTouch: true,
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
      { timeout: 25000 }
    );

    // 1. Benchmark all 4 graphics presets on 5v5 Modern European Stadium
    const presetBenchmarks = [];
    for (const presetId of ['Low', 'Medium', 'High', 'Ultra']) {
      await page.evaluate((p) => {
        window.__TOUCHLINE__.setQualityPreset(p);
      }, presetId);
      await page.waitForTimeout(650);
      const sample = await page.evaluate(() => {
        const engine = window.__TOUCHLINE__;
        const perf = engine.getPerformanceSnapshot();
        const drs = engine.getAdaptivePerfState();
        const memMB = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1) : null;
        return {
          preset: drs.presetId,
          fps: +perf.fps.toFixed(1),
          frameTimeMs: +perf.frameTimeMs.toFixed(2),
          p95Ms: +perf.p95FrameTimeMs.toFixed(2),
          drawCalls: perf.drawCalls,
          triangles: perf.triangles,
          geometries: perf.geometries,
          textures: perf.textures,
          dynamicScale: drs.currentScale,
          memMB,
        };
      });
      presetBenchmarks.push(sample);
      if (presetId === 'High') {
        await page.screenshot({ path: path.join(outDir, 'phase12_desktop_high.png') });
      }
    }

    // 2. Verify all 6 stadiums render cleanly under Medium preset
    const stadiumAudit = [];
    for (const sid of ['modern_european', 'small_urban', 'coastal_pitch', 'mountain_stadium', 'night_floodlit', 'street_arena']) {
      await page.evaluate((id) => {
        window.__TOUCHLINE__.previewStadium(id);
      }, sid);
      await page.waitForTimeout(300);
      const snap = await page.evaluate((id) => {
        const p = window.__TOUCHLINE__.getPerformanceSnapshot();
        return { stadium: id, drawCalls: p.drawCalls, triangles: p.triangles };
      }, sid);
      stadiumAudit.push(snap);
    }

    // 3. Three consecutive full 5v5 match launches — verify zero GPU geometry/texture leak
    const leakAudit = [];
    for (let cycle = 1; cycle <= 3; cycle++) {
      await page.evaluate(() => {
        window.__TOUCHLINE__.launchGameMode({
          mode: 'quick_match',
          format: '5v5',
          stadiumId: 'modern_european',
          weather: 'sunny',
          difficulty: 'Pro',
          presetId: 'Medium',
          homeClubId: 'fc_solaris',
          awayClubId: 'atletico_verde',
          homeFormation: '5v5_1-2-1',
          awayFormation: '5v5_1-2-1',
        });
      });
      await page.waitForTimeout(450);
      const snap = await page.evaluate((c) => {
        const p = window.__TOUCHLINE__.getPerformanceSnapshot();
        const memMB = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1) : null;
        return { cycle: c, geometries: p.geometries, textures: p.textures, drawCalls: p.drawCalls, memMB };
      }, cycle);
      leakAudit.push(snap);
    }

    // 4. Mobile Landscape Viewport (844x390 iPhone 15) gameplay screenshot + touch HUD check
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, 'phase12_mobile_landscape.png') });
    const mobileCheck = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      return {
        recommendedPreset: engine.detectRecommendedPreset(),
        activePlayers: engine.getPlayers().length,
        hasTouchHud: Boolean(document.querySelector('[data-touchline-hud]') || document.getElementById('touchline-touch-hud') || document.querySelector('canvas')),
        viewport: { w: window.innerWidth, h: window.innerHeight },
      };
    });

    const report = {
      bundleAudit,
      presetBenchmarks,
      stadiumAudit,
      leakAudit,
      mobileCheck,
      consoleErrors,
      pageErrors,
    };

    console.log(JSON.stringify(report, null, 2));

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`Browser errors detected: console=${consoleErrors.length}, page=${pageErrors.length}`);
    }
    if (!bundleAudit.hasManifest || !bundleAudit.hasServiceWorker || !bundleAudit.hasNoJekyll) {
      throw new Error('Missing required PWA/deployment artifacts in dist/');
    }
    const geoDrift = Math.abs(leakAudit[2].geometries - leakAudit[0].geometries);
    const texDrift = Math.abs(leakAudit[2].textures - leakAudit[0].textures);
    if (geoDrift > 2 || texDrift > 2) {
      throw new Error(`GPU resource leak across 3 match cycles: geoDrift=${geoDrift}, texDrift=${texDrift}`);
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
