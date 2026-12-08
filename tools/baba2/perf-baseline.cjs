#!/usr/bin/env node
/* BABA. 2.0 — Aşama 01 performans başlangıç ölçümü.
   Gerçek Chrome'da soğuk (ilk ziyaret) yüklemeleri ölçer; isteğe bağlı olarak Lighthouse çalıştırır.
   Kullanım:
     node tools/baba2/perf-baseline.cjs [--runs 3] [--lighthouse | --lighthouse-only] [--out docs/BABA-2.0/PERFORMANCE-BASELINE.json]
   Ortam: BABA_TEST_URL (varsayılan: yerel test sunucusu), PW_CHANNEL=chrome, CHROME_PATH (Lighthouse için) */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { chromium, devices } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const RUNS = Number(arg('--runs', 3));
const OUT = arg('--out', null);
const LH = !!arg('--lighthouse', false) || !!arg('--lighthouse-only', false);
const LH_ONLY = !!arg('--lighthouse-only', false);
const PORT = 4181;
let BASE = process.env.BABA_TEST_URL || `http://127.0.0.1:${PORT}/`;
if (!BASE.endsWith('/')) BASE += '/';

const SCENARIOS = [
  { id: 'kilit-ekrani', path: '', owner: false, note: 'İlk ziyaret, oturumsuz (herkese açık giriş)' },
  { id: 'bugun', path: '#today', owner: true },
  { id: 'oyunlar', path: '#oyunlar', owner: true },
  { id: 'cbn', path: '#cbn', owner: true },
  { id: 'oyun-2048', path: '#2048', owner: true },
  { id: 'zen', path: 'zen/', owner: false },
  { id: 'oyun-koy', path: '#koy', owner: true, frame: true, runs: 1, note: 'Ağır 3D oyun (iframe)' },
  { id: 'oyun-dsan-shipyard', path: '#dsan-shipyard', owner: true, frame: true, runs: 1 },
];
const PROFILES = {
  desktop: { context: { viewport: { width: 1440, height: 900 } }, cpu: 1, net: null },
  // Lighthouse mobil ön ayarına yakın: 150 ms RTT, ~1.6 Mbps, CPU 4x yavaş
  mobile: { context: { ...devices['Pixel 7'] }, cpu: 4, net: { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 } },
};

const OBSERVER = () => {
  window.__perf = { lcp: 0, cls: 0, longTasks: [], fcp: 0 };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__perf.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (_) {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (_) {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__perf.longTasks.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (_) {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__perf.fcp = e.startTime; }).observe({ type: 'paint', buffered: true }); } catch (_) {}
};

async function measure(browser, profile, sc) {
  const p = PROFILES[profile];
  const ctx = await browser.newContext({ ...p.context, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const blocked = new Set();
  if (BASE.startsWith('http://127.0.0.1')) await ctx.route(/^(https?|wss?):\/\/(?!127\.0\.0\.1[:/])/, r => { blocked.add(new URL(r.request().url()).host); return r.abort('blockedbyclient'); });
  if (sc.owner) await page.addInitScript(() => { try { sessionStorage.setItem('baba_ok', '1'); } catch (_) {} });
  await page.addInitScript(OBSERVER);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (p.net) await cdp.send('Network.emulateNetworkConditions', p.net);
  if (p.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu });
  let bytes = 0, reqs = 0;
  cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; reqs++; });
  const t0 = Date.now();
  await page.goto(BASE + sc.path, { waitUntil: 'load', timeout: 180_000 });
  let frameLoad = null;
  if (sc.frame) { const h = await page.waitForSelector('#view iframe', { timeout: 30_000 }); const f = await h.contentFrame(); await f.waitForLoadState('load', { timeout: 300_000 }); frameLoad = Date.now() - t0; }
  await page.waitForTimeout(3000);   // LCP / uzun görevler / geç yüklemeler
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const res = performance.getEntriesByType('resource');
    const by = t => res.filter(r => r.initiatorType === t || (t === 'script' && /\.m?js(\?|$)/.test(r.name))).reduce((s, r) => s + (r.encodedBodySize || 0), 0);
    const P = window.__perf;
    const tbt = P.longTasks.filter(([s]) => s >= P.fcp).reduce((s, [, d]) => s + Math.max(0, d - 50), 0);
    return {
      ttfb: Math.round(nav.responseStart || 0), domContentLoaded: Math.round(nav.domContentLoadedEventEnd || 0), load: Math.round(nav.loadEventEnd || 0),
      fcp: Math.round(P.fcp), lcp: Math.round(P.lcp), cls: Number(P.cls.toFixed(4)), tbtApprox: Math.round(tbt), longTasks: P.longTasks.length,
      jsBodyBytes: by('script'), cssBodyBytes: res.filter(r => /\.css(\?|$)/.test(r.name)).reduce((s, r) => s + (r.encodedBodySize || 0), 0),
      domNodes: document.getElementsByTagName('*').length, jsHeapUsed: performance.memory ? performance.memory.usedJSHeapSize : null,
    };
  });
  await ctx.close();
  return { ...m, frameLoad, transferBytes: bytes, requests: reqs, blockedHosts: [...blocked].sort() };
}

const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
function summarize(runs) {
  const keys = Object.keys(runs[0]).filter(k => runs.some(r => typeof r[k] === 'number'));
  const o = {}; for (const k of keys) o[k] = median(runs.map(r => r[k]).filter(v => v !== null));
  o.blockedHosts = runs[0].blockedHosts; return o;
}

function lighthouse(url, preset) {
  const bin = require.resolve('lighthouse/cli/index.js');
  const flags = [bin, url, '--output=json', '--quiet', '--only-categories=performance,accessibility,best-practices,seo', '--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage --disable-gpu'];
  if (preset === 'desktop') flags.push('--preset=desktop');
  const json = JSON.parse(execFileSync(process.execPath, flags, { maxBuffer: 256 * 1024 * 1024, env: process.env, timeout: 300_000 }).toString());
  const a = json.audits, n = k => a[k] && a[k].numericValue != null ? Math.round(a[k].numericValue * (k === 'cumulative-layout-shift' ? 1000 : 1)) / (k === 'cumulative-layout-shift' ? 1000 : 1) : null;
  return {
    lighthouseVersion: json.lighthouseVersion, url, preset,
    scores: Object.fromEntries(Object.entries(json.categories).map(([k, v]) => [k, v.score == null ? null : Math.round(v.score * 100)])),
    metrics: { fcp: n('first-contentful-paint'), lcp: n('largest-contentful-paint'), tbt: n('total-blocking-time'), cls: n('cumulative-layout-shift'), speedIndex: n('speed-index'), tti: n('interactive'), totalByteWeight: n('total-byte-weight'), requests: a['network-requests'] && a['network-requests'].details ? a['network-requests'].details.items.length : null },
    opportunities: Object.values(a).filter(x => x.details && x.details.type === 'opportunity' && x.numericValue > 100).sort((x, y) => y.numericValue - x.numericValue).slice(0, 6).map(x => ({ id: x.id, savingsMs: Math.round(x.numericValue) })),
    renderBlocking: a['render-blocking-resources'] && a['render-blocking-resources'].details ? a['render-blocking-resources'].details.items.length : null,
  };
}

(async () => {
  let server = null;
  if (!process.env.BABA_TEST_URL) {
    server = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), String(PORT)], { stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { try { await fetch(BASE + 'manifest.webmanifest'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
  }
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
  const result = { generatedAt: new Date().toISOString(), target: BASE, runsPerScenario: RUNS, environment: { node: process.version, browser: browser.version(), platform: process.platform, server: process.env.BABA_TEST_URL ? 'canlı/uzak' : 'tools/baba2/serve.cjs (yerel, gzip)', externalRequests: BASE.startsWith('http://127.0.0.1') ? 'engellendi' : 'serbest' }, profiles: { desktop: 'CPU 1x, ağ kısıtı yok', mobile: 'Pixel 7, CPU 4x, 150 ms RTT, 1.6 Mbps' }, scenarios: {}, lighthouse: [] };
  const only = process.env.BABA_PERF_ONLY ? process.env.BABA_PERF_ONLY.split(',') : null;
  for (const sc of LH_ONLY ? [] : SCENARIOS.filter(x => !only || only.includes(x.id))) {
    result.scenarios[sc.id] = { path: sc.path, owner: sc.owner };
    for (const prof of Object.keys(PROFILES)) {
      const runs = [];
      for (let i = 0; i < (sc.runs || RUNS); i++) runs.push(await measure(browser, prof, sc));
      result.scenarios[sc.id][prof] = summarize(runs);
      process.stdout.write(`${sc.id}/${prof}: LCP ${result.scenarios[sc.id][prof].lcp} ms, ${(result.scenarios[sc.id][prof].transferBytes / 1024).toFixed(0)} KB, ${result.scenarios[sc.id][prof].requests} istek\n`);
    }
  }
  await browser.close();
  if (LH) {
    if (!process.env.CHROME_PATH) try { process.env.CHROME_PATH = chromium.executablePath(); } catch (_) {}
    for (const p of ['', '#oyunlar', 'zen/']) for (const preset of ['mobile', 'desktop']) {
      try { const r = lighthouse(BASE + p, preset); result.lighthouse.push(r); console.log(`Lighthouse ${preset} /${p}: perf ${r.scores.performance}, a11y ${r.scores.accessibility}, bp ${r.scores['best-practices']}`); }
      catch (e) { result.lighthouse.push({ url: BASE + p, preset, error: String(e.message).slice(0, 300) }); console.log(`Lighthouse ${preset} /${p}: HATA`); }
    }
  }
  if (server) server.kill();
  const json = JSON.stringify(result, null, 2) + '\n';
  if (OUT) { fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true }); fs.writeFileSync(OUT, json); console.log('yazıldı:', OUT); }
  else process.stdout.write(json);
})().catch(e => { console.error(e); process.exit(1); });
