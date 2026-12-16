import {
  BufferGeometry, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh,
  Matrix4, MeshStandardMaterial, Quaternion, Vector3, type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { forestDensity, height } from './terrain-height';

const CELL = 256;

function hash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function colored(g: BufferGeometry, c: Color, jitter = 0.08): BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  const n = g2.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const k = 1 - jitter + Math.random() * jitter * 2;
    for (let j = 0; j < 3 && i + j < n; j++) { col[(i + j) * 3] = c.r * k; col[(i + j) * 3 + 1] = c.g * k; col[(i + j) * 3 + 2] = c.b * k; }
  }
  g2.setAttribute('color', new Float32BufferAttribute(col, 3));
  g2.deleteAttribute('uv');
  return g2;
}

/** Unit-height (≈1 m) tree meshes, scaled per instance. */
function conifer(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const trunk = new CylinderGeometry(0.025, 0.04, 0.25, 5); trunk.translate(0, 0.125, 0);
  parts.push(colored(trunk, new Color('#4a3727')));
  const tiers: [number, number, number][] = [[0.26, 0.45, 0.42], [0.21, 0.38, 0.62], [0.14, 0.3, 0.82]];
  for (const [r, h, y] of tiers) { const c = new ConeGeometry(r, h, 7); c.translate(0, y, 0); parts.push(colored(c, new Color('#2a4a2c'))); }
  return mergeGeometries(parts)!;
}
function broadleaf(): BufferGeometry {
  const trunk = new CylinderGeometry(0.03, 0.05, 0.4, 5); trunk.translate(0, 0.2, 0);
  const crown = new IcosahedronGeometry(0.34, 1);
  const p = crown.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const k = 0.85 + 0.3 * hash(Math.round(p.getX(i) * 50), Math.round(p.getZ(i) * 50), Math.round(p.getY(i) * 50)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k); }
  crown.translate(0, 0.66, 0);
  crown.computeVertexNormals();
  return mergeGeometries([colored(trunk, new Color('#4f3b29')), colored(crown, new Color('#3d5a2a'), 0.15)])!;
}

interface Cell { key: string; con: number[]; leaf: number[] } // packed x,y,z,scale,rot

/**
 * Streams instanced trees around the camera. Placement is deterministic per cell (hash of the cell
 * coordinates), so a forest looks the same every time it is revisited.
 */
export class Vegetation {
  readonly con: InstancedMesh;
  readonly leaf: InstancedMesh;
  private cells = new Map<string, Cell>();
  private queue: [number, number][] = [];
  private lastCx = 1e9; private lastCz = 1e9;
  private dirty = false;
  radius: number;
  private m = new Matrix4(); private q = new Quaternion(); private v = new Vector3(); private s = new Vector3(); private up = new Vector3(0, 1, 0);

  constructor(parent: Group, readonly budget: number, radius = 2600) {
    this.radius = radius;
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: false });
    this.con = new InstancedMesh(conifer(), mat, budget);
    this.leaf = new InstancedMesh(broadleaf(), mat, budget);
    for (const im of [this.con, this.leaf]) {
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
      im.name = 'trees';
      parent.add(im);
    }
  }

  private build(cx: number, cz: number): Cell {
    const c: Cell = { key: `${cx},${cz}`, con: [], leaf: [] };
    // cheap cell-level test first: no forest anywhere near → only a handful of lone trees
    const cxm = (cx + 0.5) * CELL, czm = (cz + 0.5) * CELL;
    const hm = height(cxm, czm);
    const dm = forestDensity(cxm, czm, hm, 0);
    const n = dm > 0.05 ? 70 : 8;
    for (let i = 0; i < n; i++) {
      const x = (cx + hash(cx, cz, i * 3)) * CELL, z = (cz + hash(cx, cz, i * 3 + 1)) * CELL;
      const r = hash(cx, cz, i * 3 + 2);
      if (r > 0.98 * Math.max(dm, 0.05) + 0.12) continue; // early reject before sampling heights
      const h = height(x, z);
      if (h < 6) continue;
      const hx = height(x + 4, z), hz = height(x, z + 4);
      const slope = 1 - 1 / Math.sqrt(1 + ((hx - h) / 4) ** 2 + ((hz - h) / 4) ** 2);
      const d = forestDensity(x, z, h, slope);
      // dense forests plus sparse lone trees in open country
      if (r > d * 0.95 + 0.04) continue;
      const sc = 9 + hash(cx, cz, i + 101) * 14;
      const coniferous = h > 600 || hash(cx, cz, i + 211) < 0.45;
      (coniferous ? c.con : c.leaf).push(x, h - 0.4, z, coniferous ? sc * 1.15 : sc * 0.9, r * 6.283);
    }
    return c;
  }

  update(camWorld: Vector3): void {
    const cx = Math.floor(camWorld.x / CELL), cz = Math.floor(camWorld.z / CELL);
    // trees are pointless from high above: shrink the radius with altitude
    const R = Math.max(800, this.radius - Math.max(0, camWorld.y - 1500) * 0.5);
    const rc = Math.ceil(R / CELL);
    if (cx !== this.lastCx || cz !== this.lastCz) {
      this.lastCx = cx; this.lastCz = cz;
      const want = new Set<string>();
      this.queue = [];
      for (let dz = -rc; dz <= rc; dz++) for (let dx = -rc; dx <= rc; dx++) {
        if (dx * dx + dz * dz > rc * rc) continue;
        const k = `${cx + dx},${cz + dz}`;
        want.add(k);
        if (!this.cells.has(k)) this.queue.push([cx + dx, cz + dz]);
      }
      for (const k of [...this.cells.keys()]) if (!want.has(k)) { this.cells.delete(k); this.dirty = true; }
      this.queue.sort((a, b) => (a[0] - cx) ** 2 + (a[1] - cz) ** 2 - ((b[0] - cx) ** 2 + (b[1] - cz) ** 2));
    }
    // a few new cells per frame keeps the cost bounded
    for (let i = 0; i < 6 && this.queue.length; i++) { const [x, z] = this.queue.shift()!; const c = this.build(x, z); this.cells.set(c.key, c); this.dirty = true; }
    if (this.dirty) { this.dirty = false; this.write(camWorld); }
  }

  private write(cam: Vector3): void {
    for (const [im, pick] of [[this.con, (c: Cell) => c.con], [this.leaf, (c: Cell) => c.leaf]] as const) {
      let k = 0;
      // nearest cells first, so the budget is spent close to the camera
      const cells = [...this.cells.values()].sort((a, b) => cellDist(a, cam) - cellDist(b, cam));
      outer: for (const c of cells) {
        const a = pick(c);
        for (let i = 0; i < a.length; i += 5) {
          if (k >= this.budget) break outer;
          this.q.setFromAxisAngle(this.up, a[i + 4]);
          this.m.compose(this.v.set(a[i], a[i + 1], a[i + 2]), this.q, this.s.setScalar(a[i + 3]));
          im.setMatrixAt(k++, this.m);
        }
      }
      im.count = k;
      im.instanceMatrix.needsUpdate = true;
    }
  }

  get instances(): number { return this.con.count + this.leaf.count; }
}

function cellDist(c: Cell, cam: Vector3): number {
  const [x, z] = c.key.split(',').map(Number);
  return ((x + 0.5) * CELL - cam.x) ** 2 + ((z + 0.5) * CELL - cam.z) ** 2;
}
