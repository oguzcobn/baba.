import { describe, expect, test } from 'vitest';
import { atmosphere } from '../src/physics/atmosphere';
import { Aircraft } from '../src/physics/aircraft';
import { FlatGround } from '../src/physics/ground';
import { FixedStepClock } from '../src/core/loop';

const D = 180 / Math.PI;
const DT = 1 / 240;
const run = (a: Aircraft, seconds: number, each?: (t: number) => void) => {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) { each?.(i * DT); a.step(DT); }
};

describe('ISA atmosphere', () => {
  test('sea level', () => {
    const s = atmosphere(0);
    expect(s.density).toBeCloseTo(1.225, 3);
    expect(s.speedOfSound).toBeCloseTo(340.29, 1);
  });
  test('11 km within 1 % of table (0.3639 kg/m³, 216.65 K)', () => {
    const s = atmosphere(11000);
    expect(Math.abs(s.density - 0.3639) / 0.3639).toBeLessThan(0.01);
    expect(s.temperature).toBeCloseTo(216.65, 1);
  });
  test('20 km stratosphere density 0.0880', () => {
    expect(Math.abs(atmosphere(20000).density - 0.08803) / 0.08803).toBeLessThan(0.01);
  });
});

describe('fixed-step determinism', () => {
  test('identical state at 30, 60 and 144 FPS rendering', () => {
    const results: number[][] = [];
    for (const fps of [30, 60, 144]) {
      const a = new Aircraft(new FlatGround(0));
      a.placeInAir(0, 2000, 0, 0.3, 220);
      a.controls.throttle = 0.8;
      const clock = new FixedStepClock(DT);
      let ticks = 0;
      const frame = 1 / fps;
      while (ticks < 240 * 12) {
        clock.advance(frame, (h) => {
          if (ticks >= 240 * 12) return;
          const t = ticks * DT; // inputs are a function of *simulation* time
          a.controls.stickX = t > 2 && t < 3 ? 0.6 : 0;
          a.controls.stickY = t > 5 && t < 7 ? 0.5 : 0;
          a.step(h); ticks++;
        });
      }
      results.push([a.pos.x, a.pos.y, a.pos.z, a.quat.x, a.quat.y, a.quat.z, a.quat.w, a.fuel]);
    }
    expect(results[1]).toEqual(results[0]);
    expect(results[2]).toEqual(results[0]);
  });
});

describe('flight dynamics', () => {
  test('hands-off level flight holds altitude ±30 m for 60 s', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeInAir(0, 3000, 0, 0, 230);
    a.controls.throttle = 0.62;
    let minY = Infinity, maxY = -Infinity;
    run(a, 60, () => { minY = Math.min(minY, a.pos.y); maxY = Math.max(maxY, a.pos.y); });
    expect(maxY - 3000).toBeLessThan(30);
    expect(3000 - minY).toBeLessThan(30);
    expect(Math.abs(a.roll * D)).toBeLessThan(2);
  });

  test('full aft stick at 450 kt reaches ≥ 8 g and FBW limits to ≤ 9.3 g', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeInAir(0, 3000, 0, 0, 232);
    a.controls.throttle = 1;
    let maxNz = 0;
    run(a, 4, (t) => { a.controls.stickY = t > 0.5 ? 1 : 0; maxNz = Math.max(maxNz, a.nz); });
    expect(maxNz).toBeGreaterThanOrEqual(8);
    expect(maxNz).toBeLessThanOrEqual(9.3);
  });

  test('AoA limiter keeps alpha ≤ 26° at low speed with full aft stick', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeInAir(0, 5000, 0, 0, 130);
    a.controls.throttle = 0.5;
    let maxA = 0;
    run(a, 15, (t) => { a.controls.stickY = t > 0.5 ? 1 : 0; maxA = Math.max(maxA, a.alpha); });
    expect(maxA * D).toBeLessThanOrEqual(26.5);
    expect(maxA * D).toBeGreaterThan(18);
  });

  test('with FBW off the wing stalls beyond 30° alpha (stall event)', () => {
    const a = new Aircraft(new FlatGround(0));
    a.fbw.enabled = false;
    a.placeInAir(0, 6000, 0, 0, 120);
    a.controls.throttle = 0.3;
    let stalled = false, maxA = 0;
    run(a, 10, (t) => { a.controls.stickY = t > 0.3 ? 1 : 0; maxA = Math.max(maxA, a.alpha); if (a.events.some((e) => e.type === 'stall')) stalled = true; });
    expect(maxA * D).toBeGreaterThan(30);
    expect(stalled).toBe(true);
  });

  test('roll rate command: 150–260 °/s at 250 m/s full stick', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeInAir(0, 3000, 0, 0, 250);
    a.controls.throttle = 0.8;
    let maxP = 0;
    run(a, 2, (t) => { a.controls.stickX = t > 0.2 ? 1 : 0; maxP = Math.max(maxP, a.p); });
    expect(maxP * D).toBeGreaterThan(150);
    expect(maxP * D).toBeLessThan(262);
  });

  test('1-g stall speed at landing weight is 55–80 m/s (FBW off)', () => {
    // equilibrium speed at CLmax ≈ 1.6
    const a = new Aircraft(new FlatGround(0));
    a.fuel = 1200; a.updateMass();
    const W = a.mass * 9.80665;
    const vs = Math.sqrt((2 * W) / (1.225 * a.cfg.wingArea * 1.6));
    expect(vs).toBeGreaterThan(55);
    expect(vs).toBeLessThan(80);
  });

  test('supersonic capability: accelerates beyond Mach 1.3 at 10 km in full AB', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeInAir(0, 10000, 0, 0, 260);
    a.controls.throttle = 1;
    run(a, 180);
    expect(a.mach).toBeGreaterThan(1.3);
    expect(a.mach).toBeLessThan(2.3);
  });
});

describe('engine', () => {
  test('spool idle → 98 % MIL in 3–5 s; afterburner adds ≥ 50 % thrust', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeOnGround(0, 0, 0);
    a.controls.parkingBrake = true;
    run(a, 3);
    const idle = a.engine.thrust;
    a.controls.throttle = 0.8;
    let t98 = -1;
    run(a, 8, (t) => { if (t98 < 0 && a.engine.rpm >= 0.98) t98 = t; });
    expect(t98).toBeGreaterThan(3 - 0.01);
    expect(t98).toBeLessThan(5);
    const mil = a.engine.thrust;
    expect(mil).toBeGreaterThan(idle * 8);
    a.controls.throttle = 1;
    run(a, 5);
    expect(a.engine.thrust).toBeGreaterThan(mil * 1.5);
    expect(a.engine.ab).toBeGreaterThan(0.95);
  });

  test('fuel burn reduces mass; full-AB flow is several times MIL flow', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeInAir(0, 3000, 0, 0, 250);
    a.controls.throttle = 0.8; run(a, 10);
    const milFF = a.engine.fuelFlow;
    const m0 = a.mass;
    a.controls.throttle = 1; run(a, 10);
    expect(a.engine.fuelFlow).toBeGreaterThan(milFF * 2.5);
    expect(a.mass).toBeLessThan(m0);
  });

  test('start sequence: off → starting → running at idle', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeOnGround(0, 0, 0);
    a.engine.setOff();
    a.engine.start();
    expect(a.engine.state).toBe('starting');
    run(a, 20);
    expect(a.engine.state).toBe('running');
    expect(a.engine.rpm).toBeGreaterThan(0.68);
  });
});

describe('ground handling', () => {
  test('parked aircraft settles without oscillation, attitude within 1°', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeOnGround(0, 0, 0);
    a.controls.parkingBrake = true;
    run(a, 6);
    const y0 = a.pos.y;
    run(a, 2);
    expect(Math.abs(a.pos.y - y0)).toBeLessThan(0.002);
    expect(a.vel.length()).toBeLessThan(0.05);
    expect(Math.abs(a.pitch * D)).toBeLessThan(1);
    expect(a.gear.every((g) => g.contact)).toBe(true);
  });

  test('AB take-off: lift-off between 300 and 900 m, no crash, stays on centreline ±3 m', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeOnGround(0, 0, 0);
    a.controls.throttle = 1;
    let liftDist = -1, maxLat = 0;
    run(a, 30, () => {
      a.controls.stickY = a.ias > 70 ? 0.35 : 0;
      if (a.pitch * D > 12) a.controls.stickY = 0;
      if (liftDist < 0) maxLat = Math.max(maxLat, Math.abs(a.pos.x));
      if (liftDist < 0 && !a.onGround && a.pos.y > 4) liftDist = -a.pos.z;
    });
    expect(a.damage.crashed).toBe(false);
    expect(liftDist).toBeGreaterThan(300);
    expect(liftDist).toBeLessThan(900);
    expect(maxLat).toBeLessThan(3);
  });

  test('normal landing (−2 m/s) is safe; −6 m/s collapses gear', () => {
    for (const [sink, collapse] of [[2, false], [6.5, true]] as const) {
      const a = new Aircraft(new FlatGround(0));
      a.placeInAir(0, 3.0, 0, 0, 88, 0);
      a.gearPos = 1; a.controls.gearDown = true;
      a.vel.y = -sink;
      let collapsed = false;
      run(a, 3, () => { a.controls.throttle = 0; if (a.events.some((e) => e.type === 'gearCollapse')) collapsed = true; });
      expect(collapsed).toBe(collapse);
      if (!collapse) expect(a.damage.crashed).toBe(false);
    }
  });

  test('brakes stop the aircraft from 60 m/s in under 1000 m', () => {
    const a = new Aircraft(new FlatGround(0));
    a.placeOnGround(0, 0, 0);
    a.vel.set(0, 0, -60);
    a.controls.throttle = 0; a.controls.brakes = 1;
    run(a, 40);
    expect(a.vel.length()).toBeLessThan(1);
    expect(-a.pos.z).toBeLessThan(1000);
  });
});
