import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase09_qa';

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
      { timeout: 20000 }
    );

    // 1. Launch Phase 09 Playable 5v5 Match (snappy 8s halves for E2E verification)
    await page.evaluate(() => {
      window.__TOUCHLINE__.buildPhase09MatchScene('High', {
        difficulty: 'Pro',
        matchConfig: {
          halfDurationSec: 8,
          lineupIntroSec: 0.3,
          celebrationSec: 1.0,
          halftimeBreakSec: 0.6,
          setPieceSetupSec: 0.6,
        },
      });
    });

    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(outDir, 'phase09_live_kickoff.png') });

    // 2. Exercise Goal Scored -> Celebration Banner -> Scoreboard 1-0
    const goalReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const rules = engine.getMatchRulesEngine();
      const ball = engine.getBallPhysics();
      const hud = engine.getMatchScoreboardHUD();

      // Advance to live if still in kickoff
      for (let i = 0; i < 160 && rules.getPhase() !== 'live'; i++) {
        ball.step(1 / 120);
        ball.step(1 / 120);
        rules.update(1 / 60, null);
      }

      const halfL = ball.dims.playLength * 0.5;
      rules.setLastTouchTeam('home', 'sol_fwd_9');
      ball.position.set(halfL - 0.5, 0.7, 0);
      ball.prevPosition.set(halfL - 0.5, 0.7, 0);
      ball.velocity.set(16, 0, 0);

      for (let i = 0; i < 12; i++) {
        ball.step(1 / 120);
        ball.step(1 / 120);
        rules.update(1 / 60, null);
      }
      hud.sync();
      return rules.getSnapshot();
    });

    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, 'phase09_goal_celebration.png') });

    // 3. Exercise Corner Kick, Goal Kick, Free Kick, Halftime Side-Swap, and Full-Time + Rematch
    const flowReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const rules = engine.getMatchRulesEngine();
      const ball = engine.getBallPhysics();
      const hud = engine.getMatchScoreboardHUD();

      const step = (n) => {
        for (let i = 0; i < n; i++) {
          ball.step(1 / 120);
          ball.step(1 / 120);
          rules.update(1 / 60, null);
        }
      };

      const stepUntilLive = () => {
        for (let i = 0; i < 360; i++) {
          step(1);
          if (rules.getPhase() === 'live') {
            step(35); // clear setPieceKickGraceSec (0.45 s)
            return;
          }
        }
      };

      // Resume live after goal celebration
      stepUntilLive();

      const halfL = ball.dims.playLength * 0.5;
      // Trigger Corner Kick
      rules.setLastTouchTeam('away', 'atv_def_5');
      ball.position.set(halfL + 0.5, 0.11, 5.5);
      ball.velocity.set(3, 0, 0);
      step(3);
      const cornerKind = rules.getActiveSetPiece()?.kind ?? null;
      const cornerValid = rules.getActiveSetPiece()
        ? rules.validateRegulationSpot('corner_kick', rules.getActiveSetPiece().spot, rules.getActiveSetPiece().awardedTo)
        : false;
      stepUntilLive();

      // Trigger Goal Kick
      rules.setLastTouchTeam('home', 'sol_fwd_9');
      ball.position.set(halfL + 0.5, 0.11, -6.0);
      ball.velocity.set(3, 0, 0);
      step(3);
      const goalKickKind = rules.getActiveSetPiece()?.kind ?? null;
      const goalKickValid = rules.getActiveSetPiece()
        ? rules.validateRegulationSpot('goal_kick', rules.getActiveSetPiece().spot, rules.getActiveSetPiece().awardedTo)
        : false;
      stepUntilLive();

      // Trigger Foul / Free Kick
      rules.triggerFoul({
        offenderId: 'atv_def_5',
        victimId: 'sol_mid_8',
        severity: 'yellow_card',
        position: { x: 3.5, y: 0, z: 2.0 },
      });
      const freeKickKind = rules.getActiveSetPiece()?.kind ?? null;
      const freeKickValid = rules.getActiveSetPiece()
        ? rules.validateRegulationSpot('free_kick', rules.getActiveSetPiece().spot, rules.getActiveSetPiece().awardedTo)
        : false;
      stepUntilLive();

      // Run through Halftime Side-Swap and Full-Time
      let sawHalftime = false;
      let sawSideSwap = false;
      for (let i = 0; i < 3600; i++) {
        step(1);
        if (rules.getPhase() === 'halftime') sawHalftime = true;
        if (rules.getSnapshot().sidesSwapped) sawSideSwap = true;
        if (rules.getPhase() === 'fulltime') break;
      }

      hud.sync();
      const ftSnap = rules.getSnapshot();
      const summaryVisible =
        document.querySelector('[data-testid="touchline-match-summary"]')?.style.display === 'flex';

      return {
        cornerKind,
        cornerValid,
        goalKickKind,
        goalKickValid,
        freeKickKind,
        freeKickValid,
        sawHalftime,
        sawSideSwap,
        fullTimePhase: ftSnap.phase,
        homeScore: ftSnap.homeScore,
        awayScore: ftSnap.awayScore,
        summaryVisible,
      };
    });

    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, 'phase09_fulltime_summary.png') });

    // 4. Click Rematch button & verify clean reset + 5-reload GPU/DOM leak check
    await page.click('[data-testid="touchline-rematch-btn"]');
    await page.waitForTimeout(200);

    const leakAndRematch = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const afterRematch = engine.getMatchRulesEngine().getSnapshot();

      engine.buildPhase09MatchScene('High');
      const before = engine.getPerformanceSnapshot();
      for (let i = 0; i < 5; i++) {
        engine.buildPhase09MatchScene('High');
      }
      const after = engine.getPerformanceSnapshot();
      const matchHudNodes = document.querySelectorAll('[data-testid="touchline-match-hud"]').length;
      const touchHudNodes = document.querySelectorAll('[data-testid="touchline-mobile-hud"]').length;
      return {
        rematchHomeScore: afterRematch.homeScore,
        rematchAwayScore: afterRematch.awayScore,
        rematchSidesSwapped: afterRematch.sidesSwapped,
        matchHudNodes,
        touchHudNodes,
        before,
        after,
      };
    });

    console.log('PHASE 09 GOAL REPORT:', JSON.stringify({ phase: goalReport.phase, homeScore: goalReport.homeScore, banner: goalReport.bannerText }));
    console.log('PHASE 09 FLOW REPORT:', JSON.stringify(flowReport, null, 2));
    console.log('PHASE 09 REMATCH & LEAK CHECK:', JSON.stringify(leakAndRematch));
    console.log('CONSOLE ERRORS:', consoleErrors.length, consoleErrors);
    console.log('PAGE ERRORS:', pageErrors.length, pageErrors);

    if (consoleErrors.length > 0 || pageErrors.length > 0) process.exitCode = 1;
    if (goalReport.homeScore !== 1 || goalReport.phase !== 'goal_celebration') {
      console.error('FAIL: Goal celebration did not trigger properly');
      process.exitCode = 1;
    }
    if (!flowReport.cornerValid || !flowReport.goalKickValid || !flowReport.freeKickValid) {
      console.error('FAIL: Regulation set-piece spot validation failed');
      process.exitCode = 1;
    }
    if (!flowReport.sawHalftime || !flowReport.sawSideSwap || flowReport.fullTimePhase !== 'fulltime' || !flowReport.summaryVisible) {
      console.error('FAIL: Full match flow (halftime/side-swap/fulltime summary) incomplete');
      process.exitCode = 1;
    }
    if (leakAndRematch.rematchHomeScore !== 0 || leakAndRematch.rematchSidesSwapped !== false) {
      console.error('FAIL: Rematch button did not reset match cleanly');
      process.exitCode = 1;
    }
    if (leakAndRematch.matchHudNodes !== 1 || leakAndRematch.touchHudNodes !== 1) {
      console.error('FAIL: Duplicate HUD DOM nodes leaked across reloads');
      process.exitCode = 1;
    }
    if (
      leakAndRematch.after.geometries > leakAndRematch.before.geometries ||
      leakAndRematch.after.textures > leakAndRematch.before.textures
    ) {
      console.error('FAIL: GPU leak detected across Phase 09 reloads');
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
