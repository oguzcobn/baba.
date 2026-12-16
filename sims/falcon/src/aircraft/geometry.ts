import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

/** Monotone-ish cubic (Catmull–Rom) interpolation over keyed stations. */
export function keyed(keys: [number, number][]): (t: number) => number {
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1];
    const n = keys.length;
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (i < n - 2 && t > keys[i + 1][0]) i++;
    const [x1, y1] = keys[i];
    const [x2, y2] = keys[i + 1];
    const y0 = i > 0 ? keys[i - 1][1] : y1 - (y2 - y1);
    const x0 = i > 0 ? keys[i - 1][0] : x1 - (x2 - x1);
    const y3 = i < n - 2 ? keys[i + 2][1] : y2 + (y2 - y1);
    const x3 = i < n - 2 ? keys[i + 2][0] : x2 + (x2 - x1);
    const u = (t - x1) / (x2 - x1);
    // tangents scaled to segment length (non-uniform Catmull–Rom), clamped to avoid overshoot
    let m1 = ((y2 - y0) / (x2 - x0)) * (x2 - x1);
    let m2 = ((y3 - y1) / (x3 - x1)) * (x2 - x1);
    const d = y2 - y1;
    if (d === 0) { m1 = 0; m2 = 0; } else {
      if (Math.sign(m1) !== Math.sign(d)) m1 = 0;
      if (Math.sign(m2) !== Math.sign(d)) m2 = 0;
      m1 = Math.max(-3 * Math.abs(d), Math.min(3 * Math.abs(d), m1));
      m2 = Math.max(-3 * Math.abs(d), Math.min(3 * Math.abs(d), m2));
    }
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * y2 + (u3 - u2) * m2;
  };
}

/**
 * Builds a smooth surface from a parametric grid P(i, j) with i along the length (rows) and j
 * around/along the section (cols). Normals are computed analytically from neighbouring grid
 * points (wrapping around closed sections) so seams stay invisible.
 */
export function gridSurface(rows: number, cols: number, P: (i: number, j: number, out: Vector3) => void, opts: { closedCols?: boolean; uv?: (i: number, j: number) => [number, number]; flip?: boolean } = {}): BufferGeometry {
  const pts: Vector3[][] = [];
  for (let i = 0; i < rows; i++) {
    const row: Vector3[] = [];
    for (let j = 0; j < cols; j++) { const v = new Vector3(); P(i, j, v); row.push(v); }
    pts.push(row);
  }
  const closed = !!opts.closedCols;
  const C = closed ? cols + 1 : cols; // duplicate seam column for UVs
  const pos = new Float32Array(rows * C * 3);
  const nor = new Float32Array(rows * C * 3);
  const uv = new Float32Array(rows * C * 2);
  const du = new Vector3(), dv = new Vector3(), n = new Vector3();
  for (let i = 0; i < rows; i++) {
    for (let jj = 0; jj < C; jj++) {
      const j = jj % cols;
      const p = pts[i][j];
      const k = i * C + jj;
      pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
      const ia = Math.max(0, i - 1), ib = Math.min(rows - 1, i + 1);
      du.subVectors(pts[ib][j], pts[ia][j]);
      let ja: number, jb: number;
      if (closed) { ja = (j - 1 + cols) % cols; jb = (j + 1) % cols; } else { ja = Math.max(0, j - 1); jb = Math.min(cols - 1, j + 1); }
      dv.subVectors(pts[i][jb], pts[i][ja]);
      // degenerate rows (tips) – look one row further
      if (du.lengthSq() < 1e-12) du.subVectors(pts[Math.min(rows - 1, i + 2)][j], pts[Math.max(0, i - 2)][j]);
      if (dv.lengthSq() < 1e-12) {
        const ii = i === 0 ? 1 : i === rows - 1 ? rows - 2 : i;
        dv.subVectors(pts[ii][jb], pts[ii][ja]);
      }
      n.crossVectors(du, dv);
      if (opts.flip) n.negate();
      n.normalize();
      nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z;
      const t = opts.uv ? opts.uv(i, jj) : [i / (rows - 1), jj / (C - 1)];
      uv[k * 2] = t[0]; uv[k * 2 + 1] = t[1];
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < C - 1; j++) {
      const a = i * C + j, b = (i + 1) * C + j, c = (i + 1) * C + j + 1, d = i * C + j + 1;
      if (opts.flip) { idx.push(a, d, b, b, d, c); } else { idx.push(a, b, d, b, c, d); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** NACA 4-digit symmetric half-thickness at chord fraction x (closed trailing edge). */
export function nacaThickness(x: number, t: number): number {
  return 5 * t * (0.2969 * Math.sqrt(Math.max(0, x)) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
}

export interface PlanformSection {
  /** Spanwise coordinate (local, along the surface's span axis). */
  span: number;
  le: number; // chordwise LE position (along +chord axis)
  te: number; // chordwise TE position
  thickness: number; // t/c
  /** Offset normal to the surface plane (dihedral/camber line height). */
  offset?: number;
  camber?: number; // max camber fraction
}

/**
 * Lifting surface from planform sections. Local axes: span → +X, chord → +Z (LE smaller z,
 * flow towards +Z), thickness → ±Y. Returns a closed, smooth airfoil-section mesh with rounded
 * tip cap. UVs are a planform (top-view) projection, so panel-line textures line up.
 */
export function liftingSurface(sections: PlanformSection[], opts: { chordSegs?: number; spanSegs?: number; uvScale?: [number, number, number, number]; chordRange?: [number, number]; splitSides?: boolean } = {}): BufferGeometry {
  const cs = opts.chordSegs ?? 28;
  const ss = opts.spanSegs ?? 10;
  // interpolate sections along span linearly
  const spanAt = (u: number) => {
    const t = u * (sections.length - 1);
    const i = Math.min(sections.length - 2, Math.floor(t));
    const f = t - i;
    const a = sections[i], b = sections[i + 1];
    return {
      span: a.span + (b.span - a.span) * f,
      le: a.le + (b.le - a.le) * f,
      te: a.te + (b.te - a.te) * f,
      thickness: a.thickness + (b.thickness - a.thickness) * f,
      offset: (a.offset ?? 0) + ((b.offset ?? 0) - (a.offset ?? 0)) * f,
      camber: (a.camber ?? 0) + ((b.camber ?? 0) - (a.camber ?? 0)) * f,
    };
  };
  const rows = ss * (sections.length - 1) + 1 + 3; // + tip cap rows
  const cols = cs * 2;
  const bodyRows = rows - 3;
  const [ux0, ux1, uz0, uz1] = opts.uvScale ?? [sections[0].span, sections[sections.length - 1].span, Math.min(...sections.map((s) => s.le)), Math.max(...sections.map((s) => s.te))];
  // chordwise cosine spacing (dense at LE & TE)
  const [cr0, cr1] = opts.chordRange ?? [0, 1];
  const xc = (j: number) => { const k = j <= cs ? j / cs : (cols - j) / cs; return cr0 + (cr1 - cr0) * (0.5 - 0.5 * Math.cos(Math.PI * k)); };
  const P = (i: number, j: number, out: Vector3) => {
    let u: number; let capShrink = 0;
    if (i < bodyRows) u = i / (bodyRows - 1); else { u = 1; capShrink = (i - bodyRows + 1) / 3; }
    const s = spanAt(u);
    const x = xc(j);
    const upper = j <= cs;
    let th = nacaThickness(x, s.thickness) * (s.te - s.le);
    const camber = s.camber * (s.te - s.le) * 4 * x * (1 - x);
    // tip cap: rounded closing of the thickness
    th *= Math.sqrt(Math.max(0, 1 - capShrink * capShrink));
    const spanPos = s.span + (capShrink > 0 ? Math.sin(capShrink * Math.PI / 2) * Math.min(0.06, th * 1.5 + 0.01) : 0);
    out.set(spanPos, s.offset + camber + (upper ? th : -th), s.le + (s.te - s.le) * x);
  };
  return gridSurface(rows, cols, P, {
    closedCols: true,
    flip: true,
    uv: (i, jj) => {
      const v = new Vector3();
      P(Math.min(i, rows - 1), jj % cols, v);
      const uu = (v.x - ux0) / (ux1 - ux0 || 1);
      const vv = (v.z - uz0) / (uz1 - uz0 || 1);
      if (!opts.splitSides) return [uu, vv];
      const upper = jj <= cs;
      return [uu, upper ? vv * 0.5 : 0.5 + vv * 0.5];
    },
  });
}

/** Lathe around +Z from a radius profile [z, r][] (used for nozzle, wheels, missiles…). */
export function latheZ(profile: [number, number][], segs = 32, uvLen?: number): BufferGeometry {
  const rows = profile.length;
  const len = uvLen ?? (Math.abs(profile[rows - 1][0] - profile[0][0]) || 1);
  return gridSurface(rows, segs, (i, j, out) => {
    const a = (j / segs) * Math.PI * 2;
    const [z, r] = profile[i];
    out.set(Math.cos(a) * r, Math.sin(a) * r, z);
  }, { closedCols: true, flip: true, uv: (i, j) => [Math.abs(profile[i][0] - profile[0][0]) / len, j / segs] });
}

/** Translate/rotate helper for geometries. */
export function placed(g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): BufferGeometry {
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

/** Mirror a geometry across X (left/right) keeping correct winding and normals. */
export function mirrorX(g: BufferGeometry): BufferGeometry {
  const m = g.clone();
  m.scale(-1, 1, 1);
  const idx = m.getIndex();
  if (idx) {
    const a = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
    idx.needsUpdate = true;
  }
  return m;
}
