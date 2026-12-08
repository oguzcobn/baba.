/* BABA. 2.0 — Aşama 01 tarayıcı test yapılandırması.
   Mevcut tests/*.spec.cjs dosyalarını etkilemez; yalnızca tests/baba2 altını çalıştırır.
   Çalıştırma: npx playwright test --config=tests/baba2/playwright.config.cjs
   Yerelde sistem Chrome'u kullanmak için: PW_CHANNEL=chrome */
const path = require('node:path');
const { devices } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..', '..');
const PORT = Number(process.env.BABA2_PORT || 4180);
const channel = process.env.PW_CHANNEL || undefined;

module.exports = {
  testDir: __dirname,
  testMatch: /.*\.spec\.cjs$/,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  workers: Number(process.env.BABA2_WORKERS || (process.env.CI ? 2 : 4)),
  reporter: [['line'], ['json', { outputFile: path.join(ROOT, 'test-results/baba2/results.json') }]],
  outputDir: path.join(ROOT, 'test-results/baba2/artifacts'),
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    channel,
    serviceWorkers: 'block',          // SW yalnızca kendi testinde açılır (deterministik ölçüm)
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `node tools/baba2/serve.cjs ${PORT}`,
    cwd: ROOT,
    url: `http://127.0.0.1:${PORT}/manifest.webmanifest`,
    reuseExistingServer: true,
    timeout: 30_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
  ],
};
