import { describe, expect, it } from 'vitest';
import { Aircraft } from '../src/physics/aircraft';
import { FlatGround } from '../src/physics/ground';
import { Replay } from '../src/game/replay';

describe('replay recorder', () => {
  it('plays back recorded flight and restores the live state exactly', () => {
    const ac = new Aircraft(new FlatGround(0));
    ac.placeInAir(0, 1500, 0, 0, 180);
    ac.controls.throttle = 0.8;
    const r = new Replay(30);
    const h = 1 / 240;
    const track: number[] = [];
    for (let i = 0; i < 240 * 10; i++) { ac.step(h); r.record(ac, h); if (i % 240 === 239) track.push(ac.pos.z); }
    expect(r.duration).toBeGreaterThan(9.5);
    const live = { x: ac.pos.x, y: ac.pos.y, z: ac.pos.z, w: ac.quat.w, rpm: ac.engine.rpm, gear: ac.gearPos };
    expect(r.begin(ac)).toBe(true);
    // scrub to the start: aircraft is back near the first samples (≈ 180 m/s north)
    r.t = 0; r.playing = false; r.step(ac, 0);
    expect(ac.pos.z).toBeGreaterThan(track[0]);
    expect(Math.abs(ac.pos.z - (track[0] + 180))).toBeLessThan(60);
    // interpolation between samples is continuous at slow motion
    r.playing = true; r.speed = 0.1;
    let prev = ac.pos.z, maxJump = 0;
    for (let i = 0; i < 100; i++) { r.step(ac, 1 / 60); maxJump = Math.max(maxJump, Math.abs(ac.pos.z - prev)); prev = ac.pos.z; }
    expect(maxJump).toBeLessThan(180 * 0.1 / 60 * 1.5);
    r.end(ac);
    expect(ac.pos.x).toBe(live.x); expect(ac.pos.y).toBe(live.y); expect(ac.pos.z).toBe(live.z);
    expect(ac.quat.w).toBeCloseTo(live.w, 12); expect(ac.engine.rpm).toBe(live.rpm); expect(ac.gearPos).toBe(live.gear);
  });
});
