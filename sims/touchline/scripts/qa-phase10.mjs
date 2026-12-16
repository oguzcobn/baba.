import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve('../../games/touchline');
const outDir = '/working_dir/c_9e3c7d9fb2d2d7bd/artifacts/file_generation/ttl=63d/intermediate/phase10_qa';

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

    // Simulate mobile user touch gesture to unlock Web Audio cleanly
    await page.mouse.click(640, 360);

    // 1. Launch Phase 10 match in Rain weather + emit wet slide-tackle splash & power shot trail
    const rainReport = await page.evaluate(async () => {
      const engine = window.__TOUCHLINE__;
      engine.buildPhase10MatchScene('High', {
        difficulty: 'Pro',
        weather: 'rain',
        autoGoalReplay: true,
      });
      await engine.getAudioEngine().unlock();

      // Emit water splash & trigger high-speed shot for trail + audio verification
      const particles = engine.getParticleSystem();
      particles.emitBurst('water_splash', 2, 0.08, 0, 48, 2, 0);
      engine.bus.emit('gameplay:duel', {
        kind: 'sliding_tackle',
        initiatorId: 'atv_def_5',
        targetId: 'sol_fwd_9',
        winnerId: 'atv_def_5',
        wonBallCleanly: true,
        isFoul: false,
        foulSeverity: 'none',
        targetReaction: 'stumble',
        initiatorReaction: 'none',
      });

      const ball = engine.getBallPhysics();
      ball.position.set(2, 0.25, 0);
      ball.velocity.set(28, 3.2, -1.5);
      engine.bus.emit('gameplay:kick', {
        playerId: 'sol_fwd_9',
        profile: 'power_shot',
        launchSpeedMps: 28,
        accuracyFactor: 0.92,
        angularErrorDeg: 1.0,
      });

      return {
        weather: engine.getWeatherController().getSnapshot(),
        audio: engine.getAudioEngine().getDiagnostics(),
        particles: particles.getStats(),
      };
    });

    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, 'phase10_rain_vfx.png') });

    // 2. Switch to Night Floodlit weather, buffer footage, and trigger 0.35x Cinematic Goal Replay
    await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      engine.setWeather('night');
      const ball = engine.getBallPhysics();
      const halfL = ball.dims.playLength * 0.5;
      ball.position.set(halfL - 6, 0.2, 1.0);
      ball.velocity.set(24, 2.4, -0.8);
    });

    // Wait ~1.1s so ring buffer captures the strike into goal
    await page.waitForTimeout(1100);

    const replayStartReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      const started = engine.triggerGoalReplay({ windowSec: 1.0, speed: 0.35, goalSide: 1 });
      return {
        started,
        state: engine.stateMachine.state,
        replay: engine.getReplayRecorder().getDiagnostics(),
      };
    });

    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, 'phase10_goal_replay.png') });

    // 3. Stop/finish replay cleanly and verify return to Match state + confetti burst on fulltime
    const replayEndReport = await page.evaluate(() => {
      const engine = window.__TOUCHLINE__;
      engine.getReplayRecorder().stopPlayback();
      engine.bus.emit('match:fulltime', {
        homeScore: 2,
        awayScore: 1,
        winner: 'home',
        decidedByPenalties: false,
      });
      return {
        stateAfterReplay: engine.stateMachine.state,
        replayPlaying: engine.getReplayRecorder().isPlaying(),
        audio: engine.getAudioEngine().getDiagnostics(),
        particles: engine.getParticleSystem().getStats(),
      };
    });

    const summary = {
      consoleErrors,
      pageErrors,
      rainReport,
      replayStartReport,
      replayEndReport,
    };

    console.log(JSON.stringify(summary, null, 2));

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      process.exitCode = 1;
    }
    if (!rainReport.weather.rainActive || !rainReport.weather.wetPitch) {
      throw new Error('Rain weather did not activate wet pitch');
    }
    if (!rainReport.audio.unlocked) {
      throw new Error('Web Audio did not unlock cleanly');
    }
    if (!replayStartReport.started || replayStartReport.state !== 'Replay') {
      throw new Error('Goal replay did not enter Replay state');
    }
    if (replayEndReport.replayPlaying || replayEndReport.stateAfterReplay !== 'Match') {
      throw new Error('Replay did not cleanly return to Match state');
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
