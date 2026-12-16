import { describe, expect, test } from 'vitest';
import { Vector3 } from 'three';
import { fuselagePoint, F, STATIONS, WING } from '../src/aircraft/shape';
import { liftingSurface, gridSurface, mirrorX } from '../src/aircraft/geometry';
import { FALCON } from '../src/physics/config';

describe('airframe geometry', () => {
  test('LERX widens the fuselage at the chine', () => {
    const v = new Vector3();
    for (const z of [-2, 0]) {
      let mx = 0;
      for (let j = 0; j < 112; j++) { fuselagePoint(z, j / 112, v); mx = Math.max(mx, v.x); }
      expect(mx).toBeGreaterThan(F.w(z) + F.strake(z) * 0.8);
    }
  });
  test('fuselage is closed at the nose and symmetric', () => {
    const a = new Vector3(), b = new Vector3();
    fuselagePoint(-9.4, 0.1, a); expect(Math.hypot(a.x, a.y)).toBeLessThan(0.02);
    for (let j = 1; j < 50; j++) { fuselagePoint(1, j / 100, a); fuselagePoint(1, 1 - j / 100, b); expect(a.x).toBeCloseTo(-b.x, 6); expect(a.y).toBeCloseTo(b.y, 6); }
  });
  test('lifting surface normals point outward (upper surface up)', () => {
    const g = liftingSurface([WING.root, WING.tip], { chordSegs: 10, spanSegs: 4 });
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
    // vertex in the middle of the upper surface (row 2, col 5)
    const cols = 20 + 1;
    const k = 2 * cols + 5;
    expect(pos.getY(k)).toBeGreaterThan(WING.root.offset - 0.01);
    expect(nor.getY(k)).toBeGreaterThan(0.8);
    const m = mirrorX(g);
    expect(m.getAttribute('position').getX(k)).toBeCloseTo(-pos.getX(k), 6);
    expect(m.getAttribute('normal').getY(k)).toBeGreaterThan(0.8);
  });
  test('grid surface produces indexed triangles with UVs', () => {
    const g = gridSurface(3, 4, (i, j, o) => o.set(j, 0, i), { closedCols: false });
    expect(g.getIndex()!.count).toBe(2 * 3 * 6);
    expect(g.getAttribute('uv').count).toBe(12);
  });
  test('store stations are symmetric and gear geometry matches physics config', () => {
    for (const s of STATIONS) { const m = STATIONS.find((o) => o.id === 10 - s.id)!; expect(m.pos.x).toBeCloseTo(-s.pos.x, 6); expect(m.pos.y).toBeCloseTo(s.pos.y, 6); }
    // wheelbase 4.0 m and track 2.4 m (three local z = -FRD x)
    const nose = FALCON.gear[0].pos, main = FALCON.gear[1].pos;
    expect(nose[0] - main[0]).toBeCloseTo(4.0, 3);
    expect(FALCON.gear[2].pos[1] - FALCON.gear[1].pos[1]).toBeCloseTo(2.4, 3);
  });
});
