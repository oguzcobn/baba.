import { describe, expect, it } from 'vitest';
import { Aircraft } from '../src/physics/aircraft';
import { AIRPORT, CARRIER, WorldGround } from '../src/world/terrain-height';

const z1 = AIRPORT.runway.z1;
// fixed air-start points used by missions.ts (x, y, z, heading, speed)
const SPAWNS: [string, number, number, number, number, number][] = [
  ['formation', 40, 3180, -1600, 0, 195],
  ['lowlevel', -4300, 140, 7800, Math.atan2(-2500, -2000), 210],
  ['aerobatics', 0, 3500, 0, 0, 230],
  ['storm', -3000, 1500, z1 + 22000, 0, 170],
  ['emergency', 2500, 3800, z1 + 16000, 0, 200],
  ['carrier', CARRIER.x + 14000, 600, CARRIER.z - 6000, Math.atan2(-14000, -6000), 230],
  ['combat', 0, 3000, 4000, 0, 220],
  ['cinematic', -2000, 900, 9000, -0.6, 200],
  ['school2', 0, 2800, 6000, 0, 190],
  ['school3', -2200, 650, -2500, Math.PI, 150],
  ['school4', 0, 3000, 0, 0, 220],
  ['approach', 0, AIRPORT.elevation + 420, z1 + 8000, 0, 92],
];

describe('mission spawn points', () => {
  for (const [name, x, y, z, hdg, v] of SPAWNS) {
    it(`${name}: 5 s hands-off without terrain contact`, () => {
      const ac = new Aircraft(new WorldGround());
      ac.placeInAir(x, y, z, hdg, v);
      ac.controls.throttle = 0.8;
      for (let i = 0; i < 240 * 5; i++) ac.step(1 / 240);
      expect(ac.damage.crashed, ac.damage.crashReason).toBe(false);
      expect(ac.agl).toBeGreaterThan(30);
    });
  }
  it('placing the aircraft inside a hill never produces non-finite or exploding state', () => {
    const ac = new Aircraft(new WorldGround());
    ac.placeOnGround(0, z1 - 60, 0);
    // bypass placeInAir's clearance guard: teleport into the 812 m hill east of the field
    ac.pos.set(1800, 480, -2500); ac.prevPos.copy(ac.pos); ac.vel.set(0, 0, 150);
    for (let i = 0; i < 240; i++) ac.step(1 / 240);
    expect(Number.isFinite(ac.pos.y)).toBe(true);
    expect(Math.abs(ac.pos.y)).toBeLessThan(2000);
    expect(ac.damage.crashed).toBe(true);
  });
  it('placeInAir never places the aircraft inside terrain', () => {
    const ac = new Aircraft(new WorldGround());
    ac.placeInAir(1800, 480, -2500, Math.PI, 150);
    expect(ac.pos.y).toBeGreaterThan(812 + 2);
  });
});
