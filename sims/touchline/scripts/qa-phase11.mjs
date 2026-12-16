import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase11_qa';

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

    // 1. Open Premium Menu Hub + 3D Rotating Player Preview
    await page.evaluate(() => {
      window.__TOUCHLINE__.openPremiumMenu('hub');
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, 'phase11_menu_hub.png') });

    // 2. Kit Studio + Custom Kit Persistence + Live 3D Player Preview
    await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      engine.openPremiumMenu('kit_studio');
      const store = engine.getProgressionStore();
      store.setCustomKit('fc_solaris', {
        teamName: 'FC Solaris',
        shortCode: 'SOL',
        pattern: 'hoops',
        primaryColor: '#e11d48',
        secondaryColor: '#f8fafc',
        accentColor: '#facc15',
        shortsColor: '#111827',
        socksColor: '#e11d48',
        numberColor: '#ffffff',
        crestColor: '#facc15',
      });
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, 'phase11_kit_studio.png') });

    // 3. Cycle all 6 stadiums & capture distinctive new venues
    const stadiumResults = [];
    const stadiums = [
      'modern_european',
      'small_urban',
      'coastal_pitch',
      'mountain_stadium',
      'night_floodlit',
      'street_arena',
    ];
    for (const sid of stadiums) {
      const info = await page.evaluate((id) => {
        const engine = window.__TOUCHLINE__;
        engine.closePremiumMenu();
        engine.previewStadium(id);
        return {
          stadium: engine.getCurrentStadiumId(),
          perf: engine.getPerformanceSnapshot(),
        };
      }, sid);
      stadiumResults.push(info);
      await page.waitForTimeout(300);
      if (sid === 'coastal_pitch' || sid === 'street_arena' || sid === 'night_floodlit') {
        await page.screenshot({ path: path.join(outDir, `phase11_${sid}.png`) });
      }
    }

    // 4. Launch 11v11 Football on Medium preset & verify 22 players + memory ceiling
    const match11Report = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      engine.launchGameMode({
        mode: 'match_11v11',
        format: '11v11',
        stadiumId: 'night_floodlit',
        weather: 'night',
        difficulty: 'Pro',
        presetId: 'Medium',
        homeClubId: 'fc_solaris',
        awayClubId: 'valkyrie_sc',
        homeFormation: '11v11_4-3-3',
        awayFormation: '11v11_4-4-2',
      });
      const perf = engine.getPerformanceSnapshot();
      const memMB = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1) : null;
      return {
        mode: engine.getActiveGameMode(),
        playerCount: engine.getPlayers().length,
        drawCalls: perf.drawCalls,
        memMB,
      };
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, 'phase11_match_11v11.png') });

    // 5. Exercise Street 5v5, 7v7, Penalty Shootout, Free Kick Challenge, Training Arena
    const modeMatrix = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const checked = [];
      const configs = [
        { mode: 'street_5v5', format: '5v5', stadiumId: 'street_arena', weather: 'sunset', homeFormation: '5v5_1-2-1', awayFormation: '5v5_1-2-1' },
        { mode: 'match_7v7', format: '7v7', stadiumId: 'small_urban', weather: 'overcast', homeFormation: '7v7_2-3-1', awayFormation: '7v7_2-3-1' },
        { mode: 'penalty_shootout', format: '5v5', stadiumId: 'night_floodlit', weather: 'night', homeFormation: '5v5_1-2-1', awayFormation: '5v5_1-2-1' },
        { mode: 'free_kick_challenge', format: '5v5', stadiumId: 'coastal_pitch', weather: 'sunset', homeFormation: '5v5_1-2-1', awayFormation: '5v5_1-2-1' },
        { mode: 'training_arena', format: '5v5', stadiumId: 'mountain_stadium', weather: 'sunny', homeFormation: '5v5_1-2-1', awayFormation: '5v5_1-2-1' },
      ];
      for (const c of configs) {
        engine.launchGameMode({
          ...c,
          difficulty: 'Pro',
          presetId: 'Medium',
          homeClubId: 'fc_solaris',
          awayClubId: 'atletico_verde',
        });
        checked.push({
          mode: engine.getActiveGameMode(),
          stadium: engine.getCurrentStadiumId(),
          players: engine.getPlayers().length,
          phase: engine.getMatchRulesEngine()?.getPhase() ?? (engine.getFreeKickDirector() ? 'free_kick_round_1' : 'training'),
        });
      }
      return checked;
    });

    // 6. Verify Career & Custom Kit persistence across browser reload
    await page.evaluate(() => {
      const store = window.__TOUCHLINE__.getProgressionStore();
      store.startCareer('fc_solaris', 'Manager QA', '5v5', 'Pro');
      store.purchaseCareerUpgrade('attackLevel');
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => window.__TOUCHLINE__ && window.__TOUCHLINE__.stateMachine.state === 'Match',
      { timeout: 25000 }
    );
    const persistedAfterReload = await page.evaluate(() => {
      const store = window.__TOUCHLINE__.getProgressionStore();
      return {
        customKitPrimary: store.getCustomKit('fc_solaris')?.primaryColor ?? null,
        careerClub: store.getData().career?.clubId ?? null,
        attackUpgrade: store.getData().career?.upgrades.attackLevel ?? 0,
      };
    });

    console.log(
      JSON.stringify(
        {
          stadiumCount: stadiumResults.length,
          match11Report,
          modeMatrix,
          persistedAfterReload,
          consoleErrors,
          pageErrors,
        },
        null,
        2
      )
    );

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      process.exitCode = 1;
    }
    if (match11Report.playerCount !== 22) {
      throw new Error(`Expected 22 players in 11v11, got ${match11Report.playerCount}`);
    }
    if (persistedAfterReload.customKitPrimary !== '#e11d48' || persistedAfterReload.attackUpgrade !== 1) {
      throw new Error('Persistence across browser reload failed');
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
