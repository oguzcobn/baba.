/* BABA Game SDK v1 (BABA 2.0 · Aşama 08) — oyun ↔ BABA. kabuğu sözleşmesi.
   Oyunun <head>'inde, oyun betiklerinden ÖNCE yüklenir: <script src="../_lib/baba-sdk.js"></script>

   Kabuk → oyun  (postMessage veya aynı kökenden doğrudan BABASDK._cmd):
     { baba: 1, type: 'pause' | 'resume' | 'save' }
   Oyun → kabuk:
     { baba: 1, type: 'ready',  id, version, caps }   SDK yüklendi
     { baba: 1, type: 'state',  paused }              duraklatma durumu değişti
     { baba: 1, type: 'saved',  ok }                  kaydetme bitti
     { baba: 1, type: 'exit' }                        oyun kütüphaneye dönmek istiyor

   Varsayılan davranış (oyunun ek kodu olmadan):
     pause  → requestAnimationFrame geri çağrıları bekletilir, performance.now ve rAF zamanı duraklatma
              süresi kadar geri alınır (dönüşte "dt sıçraması" olmaz), AudioContext'ler ve çalan
              <audio>/<video> öğeleri durdurulur.
     resume → hepsi kaldığı yerden sürer.
     save   → oyunun kaydettiği işleyiciler çağrılır (BABASDK.on('save', fn)).
   Oyun kendi işleyicilerini ekleyebilir: BABASDK.on('pause'|'resume'|'save', fn).
   Kabuk dışında (tek başına açılan oyun) SDK sessizdir; hiçbir şeyi değiştirmez. */
(function () {
  'use strict';
  if (window.BABASDK) return;
  var VERSION = 1;
  var parentWin = window.parent !== window ? window.parent : null;
  var id = (location.pathname.match(/\/games\/([^/]+)\//) || [])[1] || '';
  var handlers = { pause: [], resume: [], save: [] };
  var paused = false, pausedAt = 0, offset = 0;
  var queued = [];
  var contexts = [], stoppedMedia = [], suspendedCtx = [];

  // Zaman: duraklatma süresi performance.now ve rAF zaman damgasından düşülür
  var perf = window.performance, rawNow = perf && perf.now ? perf.now.bind(perf) : function () { return Date.now(); };
  function now() { return (paused ? pausedAt : rawNow()) - offset; }
  try { if (perf) perf.now = now; } catch (_) {}

  var rawRAF = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : null;
  var rawCAF = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : null;
  var nextId = 1, live = {};
  if (rawRAF) {
    window.requestAnimationFrame = function (cb) {
      var my = nextId++;
      var run = function (ts) { if (!(my in live)) return; delete live[my]; if (paused) { queued.push([my, cb]); live[my] = null; return; } cb(ts - offset); };
      live[my] = rawRAF(run);
      return my;
    };
    window.cancelAnimationFrame = function (my) {
      if (live[my] != null && rawCAF) rawCAF(live[my]);
      delete live[my];
      queued = queued.filter(function (q) { return q[0] !== my; });
    };
  }

  // Ses: oluşturulan AudioContext'ler izlenir
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var C = window[name]; if (!C) return;
    var W = function () { var c = new (Function.prototype.bind.apply(C, [null].concat([].slice.call(arguments))))(); contexts.push(c); return c; };
    W.prototype = C.prototype;
    try { window[name] = W; } catch (_) {}
  });

  function post(msg) { if (!parentWin) return; msg.baba = 1; try { parentWin.postMessage(msg, location.origin); } catch (_) {} }
  function call(list, arg) { var ok = true; list.slice().forEach(function (f) { try { f(arg); } catch (e) { ok = false; } }); return ok; }

  function pause() {
    if (paused) return false;
    paused = true; pausedAt = rawNow();
    suspendedCtx = contexts.filter(function (c) { return c.state === 'running'; });
    suspendedCtx.forEach(function (c) { try { c.suspend(); } catch (_) {} });
    stoppedMedia = [].slice.call(document.querySelectorAll('audio,video')).filter(function (m) { return !m.paused; });
    stoppedMedia.forEach(function (m) { try { m.pause(); } catch (_) {} });
    call(handlers.pause);
    post({ type: 'state', paused: true });
    return true;
  }
  function resume() {
    if (!paused) return false;
    offset += rawNow() - pausedAt; paused = false;
    suspendedCtx.forEach(function (c) { try { c.resume(); } catch (_) {} }); suspendedCtx = [];
    stoppedMedia.forEach(function (m) { try { var p = m.play(); if (p && p.catch) p.catch(function () {}); } catch (_) {} }); stoppedMedia = [];
    var q = queued; queued = [];
    if (rawRAF) q.forEach(function (x) { var my = x[0], cb = x[1]; delete live[my]; live[my] = rawRAF(function (ts) { if (!(my in live)) return; delete live[my]; cb(ts - offset); }); });
    call(handlers.resume);
    post({ type: 'state', paused: false });
    return true;
  }
  function save() { var ok = call(handlers.save); post({ type: 'saved', ok: ok }); return ok; }

  function cmd(type) {
    if (type === 'pause') return pause();
    if (type === 'resume') return resume();
    if (type === 'save') return save();
    return false;
  }
  window.addEventListener('message', function (e) {
    var d = e && e.data;
    if (!parentWin || e.source !== parentWin || e.origin !== location.origin || !d || d.baba !== 1) return;
    cmd(d.type);
  });

  window.BABASDK = {
    version: VERSION,
    id: id,
    embedded: !!parentWin,
    on: function (type, fn) { if (handlers[type] && typeof fn === 'function') handlers[type].push(fn); return this; },
    isPaused: function () { return paused; },
    exit: function () { post({ type: 'exit' }); },
    _cmd: cmd
  };
  var announce = function () { post({ type: 'ready', id: id, version: VERSION, caps: ['pause', 'resume', 'save', 'exit'] }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', announce); else announce();
})();
