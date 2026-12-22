/**
 * Motor öğrenme yürütücüsü — Web Worker içinde (tercih edilen) ya da Worker
 * kullanılamıyorsa ana iş parçacığında aynı mesaj protokolüyle çalışır.
 */
import { MotorTrainer, ActorCritic, NavSim, RNG, LEVELS, DEFAULT_GARDEN, evaluate } from './MotorCore.js';

export function createMotorRunner(post) {
  let T = null, garden = DEFAULT_GARDEN, running = false, mode = 'normal', timer = null;

  const summary = (withPolicy = true) => ({
    seed: T.seed, iter: T.iter, episodes: T.episodes, steps: T.steps, level: T.level, passed: T.passed, lrScale: T.lrScale,
    curves: T.curves.slice(-300), events: T.events.slice(-12), lastEval: T.evalHist[T.evalHist.length - 1] || null,
    best: T.best ? { iter: T.best.iter, level: T.best.level, score: T.best.score, success: T.best.success } : null,
    checkpoints: T.checkpoints.map((c) => ({ iter: c.iter, level: c.level, success: c.success })),
    recent: T.recent.slice(-60), initialEval: T.initialEval, running, mode, regressStreak: T.regressStreak,
    policy: withPolicy ? T.policy.toJSON(false) : null, sampleObs: Array.from(sampleObs()),
  });
  function sampleObs() { const sim = new NavSim(garden); return sim.reset(T.level, new RNG(T.iter * 31 + 5)); }
  const snapshot = () => post({ type: 'snapshot', state: T.toJSON() });

  function ensureInitialEval() { if (!T.initialEval) T.initialEval = T.evaluateAll(T.policy, 20).map(slim); }
  const slim = (e) => ({ level: e.level, success: e.success, ret: e.ret, coll: e.coll, dist: e.dist, energyPerM: e.energyPerM, pathEff: e.pathEff, cells: e.cells });

  function loop() {
    timer = null;
    if (!running) return;
    const t0 = Date.now();
    try {
      // hızlandırılmış modda tek turda birkaç iterasyon (UI'ye yine de mesaj gönderilir)
      const n = mode === 'fast' ? 3 : 1;
      let evalHappened = false;
      for (let k = 0; k < n; k++) { const { point } = T.iterate(); if (point.evalSuccess !== null) evalHappened = true; }
      post({ type: 'progress', summary: summary(), ms: Date.now() - t0 });
      if (evalHappened) snapshot();
    } catch (err) { running = false; post({ type: 'error', message: err.message }); return; }
    timer = setTimeout(loop, mode === 'fast' ? 0 : 150);
  }

  return function onMessage(msg) {
    try {
      switch (msg.cmd) {
        case 'init': {
          garden = msg.garden || DEFAULT_GARDEN;
          if (msg.state) { try { T = MotorTrainer.from(msg.state, garden); } catch (e) { post({ type: 'warn', message: 'Kayıt yüklenemedi, sıfırdan başlanıyor: ' + e.message }); T = null; } }
          if (!T) T = new MotorTrainer(msg.seed || 7, garden);
          ensureInitialEval();
          post({ type: 'ready', summary: summary() });
          break;
        }
        case 'run': mode = msg.mode === 'fast' ? 'fast' : 'normal'; if (!running) { running = true; loop(); } post({ type: 'progress', summary: summary() }); break;
        case 'pause': running = false; if (timer) clearTimeout(timer); timer = null; snapshot(); post({ type: 'progress', summary: summary() }); break;
        case 'restoreBest': {
          const ok = T.restoreBest(false);
          T.events.push({ iter: T.iter, text: ok ? `En iyi politika elle geri yüklendi (iter ${T.best.iter})` : 'Geri yüklenecek en iyi politika yok' });
          snapshot(); post({ type: 'progress', summary: summary() }); break;
        }
        case 'reset': running = false; if (timer) clearTimeout(timer); T = new MotorTrainer(msg.seed || 7, garden); ensureInitialEval(); snapshot(); post({ type: 'ready', summary: summary() }); break;
        case 'import': running = false; if (timer) clearTimeout(timer); T = MotorTrainer.from(msg.state, garden); ensureInitialEval(); snapshot(); post({ type: 'ready', summary: summary() }); break;
        case 'snapshot': snapshot(); break;
        case 'benchmark': {
          // Aynı tohumun eğitilmemiş başlangıç politikası vs güncel politika, aynı bağımsız değerlendirme tohumları
          const eps = msg.episodes || 30, before = new MotorTrainer(T.seed, garden).policy, rows = [];
          for (let l = 1; l <= 7; l++) {
            rows.push({ level: l, name: LEVELS[l].name, before: slim(evaluate(before, l, eps, garden)), after: slim(evaluate(T.policy, l, eps, garden)) });
            post({ type: 'benchProgress', level: l });
          }
          // belirlenimlilik: aynı tohumdan 2 iterasyon iki kez → aynı ağırlık özeti
          const sig = () => { const t = new MotorTrainer(T.seed, garden); t.rollout = 512; t.evalEvery = 1000; t.iterate(); t.iterate(); return hash(JSON.stringify(t.policy.toJSON(false))); };
          const h1 = sig(), h2 = sig();
          post({ type: 'benchmark', rows, episodes: eps, iter: T.iter, deterministic: h1 === h2, hashes: [h1, h2] });
          break;
        }
        default: break;
      }
    } catch (err) { post({ type: 'error', message: err.message }); }
  };
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16); }
export { ActorCritic };
