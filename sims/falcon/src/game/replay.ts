import type { Aircraft } from '../physics/aircraft';

const K = 48; // numbers per sample
const RATE = 30; // samples per second

/**
 * Flight recorder: samples the visible aircraft state at 30 Hz into a ring buffer (last 90 s)
 * and plays it back with interpolation at any speed (slow motion, scrubbing). Physics is frozen
 * while replaying; the live state is restored exactly when the replay ends.
 */
export class Replay {
  readonly capacity: number;
  private buf: Float64Array;
  private count = 0; // samples stored
  private head = 0; // index of next write
  private acc = 0;
  private saved = new Float64Array(K);
  private tmpA = new Float64Array(K);
  active = false;
  playing = true;
  speed = 1;
  /** playback position in seconds from the oldest sample */
  t = 0;

  constructor(seconds = 90) {
    this.capacity = seconds * RATE;
    this.buf = new Float64Array(this.capacity * K);
  }

  get duration(): number { return Math.max(0, (this.count - 1) / RATE); }

  record(ac: Aircraft, h: number): void {
    if (this.active) return;
    this.acc += h;
    if (this.acc < 1 / RATE) return;
    this.acc -= 1 / RATE;
    write(ac, this.buf, this.head * K);
    this.head = (this.head + 1) % this.capacity;
    this.count = Math.min(this.capacity, this.count + 1);
  }

  clear(): void { this.count = 0; this.head = 0; this.acc = 0; }

  begin(ac: Aircraft): boolean {
    if (this.count < RATE * 2) return false;
    write(ac, this.saved, 0);
    this.active = true; this.playing = true;
    this.t = Math.max(0, this.duration - 30); // start 30 s back by default
    return true;
  }

  end(ac: Aircraft): void {
    if (!this.active) return;
    read(ac, this.saved, 0);
    this.active = false;
  }

  /** Advance the playhead by real time and apply the interpolated state to the aircraft. */
  step(ac: Aircraft, realDt: number): number {
    const before = this.t;
    if (this.playing) this.t += realDt * this.speed;
    if (this.t >= this.duration) { this.t = this.duration; this.playing = false; }
    if (this.t < 0) this.t = 0;
    const f = this.t * RATE;
    const i0 = Math.floor(f), i1 = Math.min(this.count - 1, i0 + 1), a = f - i0;
    const oldest = this.count < this.capacity ? 0 : this.head;
    const o0 = ((oldest + i0) % this.capacity) * K, o1 = ((oldest + i1) % this.capacity) * K;
    const b = this.buf, o = this.tmpA;
    for (let k = 0; k < K; k++) o[k] = b[o0 + k] + (b[o1 + k] - b[o0 + k]) * a;
    // quaternion: shortest path nlerp
    const dot = b[o0 + 6] * b[o1 + 6] + b[o0 + 7] * b[o1 + 7] + b[o0 + 8] * b[o1 + 8] + b[o0 + 9] * b[o1 + 9];
    if (dot < 0) for (let k = 6; k < 10; k++) o[k] = b[o0 + k] - (b[o1 + k] + b[o0 + k]) * a;
    // booleans / wrapped angles: nearest sample
    const near = a < 0.5 ? o0 : o1;
    o[37] = b[near + 37]; o[38] = b[near + 38];
    read(ac, o, 0);
    return this.t - before; // simulated seconds advanced this frame
  }
}

function write(ac: Aircraft, b: Float64Array, o: number): void {
  b[o] = ac.pos.x; b[o + 1] = ac.pos.y; b[o + 2] = ac.pos.z;
  b[o + 3] = ac.vel.x; b[o + 4] = ac.vel.y; b[o + 5] = ac.vel.z;
  b[o + 6] = ac.quat.x; b[o + 7] = ac.quat.y; b[o + 8] = ac.quat.z; b[o + 9] = ac.quat.w;
  b[o + 10] = ac.p; b[o + 11] = ac.q; b[o + 12] = ac.r;
  b[o + 13] = ac.gearPos; b[o + 14] = ac.canopy;
  const s = ac.surfaces;
  b[o + 15] = s.elevator; b[o + 16] = s.elevL; b[o + 17] = s.elevR; b[o + 18] = s.aileron; b[o + 19] = s.rudder;
  b[o + 20] = s.flap; b[o + 21] = s.flapL; b[o + 22] = s.flapR; b[o + 23] = s.lef; b[o + 24] = s.airbrake;
  b[o + 25] = ac.engine.rpm; b[o + 26] = ac.engine.ab; b[o + 27] = ac.engine.nozzle; b[o + 28] = ac.controls.throttle;
  b[o + 29] = ac.tas; b[o + 30] = ac.ias; b[o + 31] = ac.mach; b[o + 32] = ac.alpha; b[o + 33] = ac.beta; b[o + 34] = ac.nz; b[o + 35] = ac.agl;
  b[o + 36] = ac.fuel;
  b[o + 37] = ac.onGround ? 1 : 0; b[o + 38] = ac.weightOnWheels ? 1 : 0;
  for (let i = 0; i < 3; i++) {
    const g = ac.gear[i];
    b[o + 39 + i] = g ? g.compression : 0; b[o + 42 + i] = g ? g.wheelSpin : 0; b[o + 45 + i] = g ? g.steer : 0;
  }
}

function read(ac: Aircraft, b: Float64Array, o: number): void {
  ac.pos.set(b[o], b[o + 1], b[o + 2]); ac.prevPos.copy(ac.pos);
  ac.vel.set(b[o + 3], b[o + 4], b[o + 5]);
  ac.quat.set(b[o + 6], b[o + 7], b[o + 8], b[o + 9]).normalize(); ac.prevQuat.copy(ac.quat);
  ac.p = b[o + 10]; ac.q = b[o + 11]; ac.r = b[o + 12];
  ac.gearPos = b[o + 13]; ac.canopy = b[o + 14];
  const s = ac.surfaces;
  s.elevator = b[o + 15]; s.elevL = b[o + 16]; s.elevR = b[o + 17]; s.aileron = b[o + 18]; s.rudder = b[o + 19];
  s.flap = b[o + 20]; s.flapL = b[o + 21]; s.flapR = b[o + 22]; s.lef = b[o + 23]; s.airbrake = b[o + 24];
  ac.engine.rpm = b[o + 25]; ac.engine.ab = b[o + 26]; ac.engine.nozzle = b[o + 27]; ac.controls.throttle = b[o + 28];
  ac.tas = b[o + 29]; ac.ias = b[o + 30]; ac.mach = b[o + 31]; ac.alpha = b[o + 32]; ac.beta = b[o + 33]; ac.nz = b[o + 34]; ac.agl = b[o + 35];
  ac.fuel = b[o + 36];
  ac.onGround = b[o + 37] > 0.5; ac.weightOnWheels = b[o + 38] > 0.5;
  for (let i = 0; i < 3; i++) {
    const g = ac.gear[i]; if (!g) continue;
    g.compression = b[o + 39 + i]; g.wheelSpin = b[o + 42 + i]; g.steer = b[o + 45 + i];
  }
}
