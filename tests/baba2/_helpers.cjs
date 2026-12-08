/* BABA. 2.0 test yardımcıları (Aşama 01). */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const KNOWN = JSON.parse(fs.readFileSync(path.join(__dirname, 'known-issues.json'), 'utf8'));
const RESULTS_DIR = path.resolve(__dirname, '..', '..', 'test-results', 'baba2');

/* Sahip oturumu: mevcut testlerle aynı yöntem (sessionStorage baba_ok).
   Not: Bu, istemci tarafı kilidin tek satırla aşılabildiğini de gösterir (KNOWN-ISSUES SEC-03). */
async function ownerSession(page) {
  await page.addInitScript(() => { try { sessionStorage.setItem('baba_ok', '1'); } catch (_) {} });
}

/* Testleri deterministik ve çevrimdışı-güvenli yapar: 127.0.0.1 dışındaki tüm istekler engellenir. */
async function isolateNetwork(page, blocked = new Set()) {
  await page.context().route(/^(https?|wss?):\/\/(?!127\.0\.0\.1[:/])/, route => { try { blocked.add(new URL(route.request().url()).host); } catch (_) {} return route.abort('blockedbyclient'); });
  return blocked;
}

/* Sayfa hatalarını, konsol hatalarını ve başarısız yerel istekleri toplar. */
function collect(page) {
  const out = { pageErrors: [], consoleErrors: [], badResponses: [], failedRequests: [] };
  page.on('pageerror', e => out.pageErrors.push(String(e.message).split('\n')[0].slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') { const t = m.text(); if (!/ERR_BLOCKED_BY_CLIENT|net::ERR_FAILED|Failed to load resource/.test(t)) out.consoleErrors.push(t.slice(0, 300)); } });
  page.on('response', r => { const u = r.url(); if (u.startsWith('http://127.0.0.1') && r.status() >= 400) out.badResponses.push(`${r.status()} ${new URL(u).pathname}`); });
  page.on('requestfailed', r => { const u = r.url(); const f = r.failure() && r.failure().errorText; if (u.startsWith('http://127.0.0.1') && f && !/ERR_ABORTED/.test(f)) out.failedRequests.push(`${f} ${new URL(u).pathname}`); });
  return out;
}

/* Bilinen sorun listesinde olmayan hataları döndürür (yeni regresyonlar). */
function unexpected(kind, id, list) {
  const allowed = (KNOWN[kind] && KNOWN[kind][id]) || [];
  return list.filter(x => !allowed.some(a => x.includes(a)));
}

/* Ölçümleri test-results/baba2/<ad>.jsonl dosyasına ekler (rapor üretimi için). */
function record(name, row) {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.appendFileSync(path.join(RESULTS_DIR, name + '.jsonl'), JSON.stringify(row) + '\n');
}

module.exports = { KNOWN, ownerSession, isolateNetwork, collect, unexpected, record };
