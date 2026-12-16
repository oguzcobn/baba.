import { forestDensity, height, surfaceAt } from './terrain-height';

export interface ChunkRequest { id: number; cx: number; cz: number; size: number; res: number; }
export interface ChunkData {
  id: number;
  positions: Float32Array; // local to chunk centre (x, y, z) — y is absolute height
  normals: Float32Array;
  splat: Float32Array; // rock, snow, sand, forest
  extra: Float32Array; // urban, shore/wetness
  minH: number; maxH: number;
}

/** Number of vertices for a chunk incl. a one-vertex skirt ring. */
export const chunkVertexCount = (res: number) => (res + 1) * (res + 1) + 4 * (res + 1);

/** Shared index buffer for all chunks of a given resolution (grid + skirts). */
export function chunkIndices(res: number): Uint32Array {
  const R = res + 1;
  const idx: number[] = [];
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const a = j * R + i, b = a + 1, c = a + R, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // skirts: perimeter ring vertices start at R*R, ordered N(top row), S, W, E
  const base = R * R;
  const edges: [number[], boolean][] = [
    [Array.from({ length: R }, (_, i) => i), false], // z min row
    [Array.from({ length: R }, (_, i) => res * R + i), true], // z max row
    [Array.from({ length: R }, (_, j) => j * R), true], // x min col
    [Array.from({ length: R }, (_, j) => j * R + res), false], // x max col
  ];
  edges.forEach(([verts, flip], e) => {
    for (let k = 0; k < res; k++) {
      const a = verts[k], b = verts[k + 1];
      const sa = base + e * R + k, sb = sa + 1;
      if (flip) idx.push(a, sa, b, b, sa, sb); else idx.push(a, b, sa, b, sb, sa);
    }
  });
  return new Uint32Array(idx);
}

export function buildChunk(req: ChunkRequest): ChunkData {
  const { cx, cz, size, res } = req;
  const R = res + 1;
  const step = size / res;
  const x0 = cx - size / 2, z0 = cz - size / 2;
  const nV = chunkVertexCount(res);
  const positions = new Float32Array(nV * 3);
  const normals = new Float32Array(nV * 3);
  const splat = new Float32Array(nV * 4);
  const extra = new Float32Array(nV * 2);
  // heights with a 1-vertex border for normals
  const H = new Float32Array((R + 2) * (R + 2));
  for (let j = -1; j <= R; j++) for (let i = -1; i <= R; i++) H[(j + 1) * (R + 2) + (i + 1)] = height(x0 + i * step, z0 + j * step);
  let minH = Infinity, maxH = -Infinity;
  const hAt = (i: number, j: number) => H[(j + 1) * (R + 2) + (i + 1)];
  for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) {
    const k = j * R + i;
    const x = x0 + i * step, z = z0 + j * step;
    const h = hAt(i, j);
    minH = Math.min(minH, h); maxH = Math.max(maxH, h);
    positions[k * 3] = x - cx; positions[k * 3 + 1] = h; positions[k * 3 + 2] = z - cz;
    let nx = (hAt(i - 1, j) - hAt(i + 1, j)) / (2 * step), nz = (hAt(i, j - 1) - hAt(i, j + 1)) / (2 * step), ny = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    normals[k * 3] = nx; normals[k * 3 + 1] = ny; normals[k * 3 + 2] = nz;
    const slope = 1 - ny;
    const s = surfaceAt(x, z, h, slope);
    // soft weights for blending (the shader adds noise to break up edges)
    const rock = s === 'rock' ? 1 : Math.min(1, Math.max(0, (slope - 0.3) * 3));
    const snow = s === 'snow' ? 1 : 0;
    const sand = s === 'sand' || h < 0.3 ? 1 : 0;
    const forest = s === 'forest' ? 1 : forestDensity(x, z, h, slope) * 0.6;
    splat[k * 4] = rock; splat[k * 4 + 1] = snow; splat[k * 4 + 2] = sand; splat[k * 4 + 3] = forest;
    extra[k * 2] = s === 'urban' ? 1 : 0;
    extra[k * 2 + 1] = h < 2 ? 1 : 0;
  }
  // skirts: copy perimeter vertices dropped down
  const drop = step * 1.5 + 4;
  const perim = [
    Array.from({ length: R }, (_, i) => i),
    Array.from({ length: R }, (_, i) => res * R + i),
    Array.from({ length: R }, (_, j) => j * R),
    Array.from({ length: R }, (_, j) => j * R + res),
  ];
  let sk = R * R;
  for (const ring of perim) for (const v of ring) {
    positions[sk * 3] = positions[v * 3]; positions[sk * 3 + 1] = positions[v * 3 + 1] - drop; positions[sk * 3 + 2] = positions[v * 3 + 2];
    normals.copyWithin(sk * 3, v * 3, v * 3 + 3);
    splat.copyWithin(sk * 4, v * 4, v * 4 + 4);
    extra.copyWithin(sk * 2, v * 2, v * 2 + 2);
    sk++;
  }
  return { id: req.id, positions, normals, splat, extra, minH, maxH };
}
