import { describe, expect, test } from 'vitest';
import { AIRPORT, CITY, STRIP, WorldGround, height, pavement, stripElev } from '../src/world/terrain-height';

describe('world terrain', () => {
  test('runway is flat within ±0.05 m and paved', () => {
    for (let z = AIRPORT.runway.z0; z <= AIRPORT.runway.z1; z += 50) for (const x of [-20, 0, 20]) {
      expect(Math.abs(height(x, z) - AIRPORT.elevation)).toBeLessThan(0.05);
      expect(pavement(x, z)).toBe('runway');
    }
  });
  test('deterministic', () => { expect(height(12345.6, -7777.7)).toBe(height(12345.6, -7777.7)); });
  test('world has sea, lowland and high mountains', () => {
    let minH = Infinity, maxH = -Infinity;
    for (let x = -60000; x <= 60000; x += 1500) for (let z = -60000; z <= 60000; z += 1500) { const h = height(x, z); minH = Math.min(minH, h); maxH = Math.max(maxH, h); }
    expect(minH).toBeLessThan(-50);
    expect(maxH).toBeGreaterThan(1800);
  });
  test('city and mountain strip are on land', () => {
    expect(height(CITY.x, CITY.z)).toBeGreaterThan(2);
    expect(stripElev()).toBeGreaterThan(150);
    expect(pavement(STRIP.x, STRIP.z)).toBe('runway');
  });
  test('ground sample is fast enough for 240 Hz contact checks', () => {
    const g = new WorldGround();
    const o = { height: 0, nx: 0, ny: 1, nz: 0, surface: 'grass' as never };
    const t0 = performance.now();
    for (let i = 0; i < 20000; i++) g.sample(i * 3.1, -i * 2.7, o);
    const us = ((performance.now() - t0) / 20000) * 1000;
    console.log('sample µs', us.toFixed(2));
    expect(us).toBeLessThan(40);
  });
});
