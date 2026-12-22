// GENESIS-07 · Başsız motor öğrenme Web Worker'ı (ES modülü)
import { createMotorRunner } from './motor-runner.js';

const handle = createMotorRunner((msg) => self.postMessage(msg));
self.onmessage = (e) => handle(e.data);
