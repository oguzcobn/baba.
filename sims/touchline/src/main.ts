import { TouchlineEngine } from './core/TouchlineEngine';

declare global {
  interface Window {
    __TOUCHLINE__?: TouchlineEngine;
    /** BABA. Game SDK (games/_lib/baba-sdk.js): pause / resume / save / exit bridge to the shell. */
    BABASDK?: {
      embedded: boolean;
      on(type: 'pause' | 'resume' | 'save', fn: () => void): unknown;
      isPaused(): boolean;
      exit(): void;
    };
  }
}

/** Served from the BABA. site (games/touchline/): the site's own Service Worker already caches it. */
function insideBabaSite(): boolean {
  return /\/games\/touchline\//.test(window.location.pathname) || !!window.BABASDK;
}

function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const isSecureContext =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecureContext || insideBabaSite()) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Non-blocking: static hosts without SW headers still run cleanly.
    });
  });
}

async function bootstrap(): Promise<void> {
  const container = document.getElementById('app');
  if (!container) {
    throw new Error('Missing #app mount container');
  }

  registerServiceWorker();

  const engine = new TouchlineEngine(container);
  window.__TOUCHLINE__ = engine;
  await engine.boot();
}

bootstrap().catch((err) => {
  console.error('[TOUCHLINE.] Boot failure:', err);
});
