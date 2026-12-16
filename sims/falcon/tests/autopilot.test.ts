import { describe, expect, it } from 'vitest';
import { Aircraft } from '../src/physics/aircraft';
import { FlatGround } from '../src/physics/ground';
import { Autopilot } from '../src/game/autopilot';

const run = (ac: Aircraft, ap: Autopilot, seconds: number, cb?: (t: number) => void) => {
  const h = 1 / 240;
  for (let i = 0; i < seconds * 240; i++) { ap.update(h, ac); ac.step(h); if (cb && i % 24 === 0) cb(i * h); }
};

describe('autopilot (flies through stick/throttle, never sets position)', () => {
  it('captures heading, altitude and speed', () => {
    const ac = new Aircraft(new FlatGround(0));
    ac.placeInAir(0, 3000, 0, 0, 200);
    ac.fbw.pathHold = false;
    const ap = new Autopilot();
    ap.target = { heading: Math.PI / 2, altitude: 3600, speed: 220 };
    let maxG = 1;
    run(ac, ap, 90, () => { maxG = Math.max(maxG, ac.nz); });
    const hdgErr = Math.abs(((ac.heading - Math.PI / 2 + Math.PI) % (2 * Math.PI)) - Math.PI);
    expect(ac.damage.crashed).toBe(false);
    expect(hdgErr * 57.3).toBeLessThan(5);
    expect(Math.abs(ac.pos.y - 3600)).toBeLessThan(120);
    expect(Math.abs(ac.tas - 220)).toBeLessThan(20);
    expect(maxG).toBeLessThan(7);
  });
  it('steers to a point', () => {
    const ac = new Aircraft(new FlatGround(0));
    ac.placeInAir(0, 2000, 0, 0, 180);
    ac.fbw.pathHold = false;
    const ap = new Autopilot();
    const p = { x: -8000, y: 1500, z: 6000 };
    ap.target = { point: p, speed: 180 };
    let best = 1e9;
    run(ac, ap, 120, () => { best = Math.min(best, Math.hypot(ac.pos.x - p.x, ac.pos.z - p.z)); });
    expect(best).toBeLessThan(400);
  });
});
