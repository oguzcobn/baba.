import {
  BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Material,
} from 'three';
import { gridSurface, latheZ, liftingSurface, mirrorX, placed } from './geometry';
import { CANOPY, COCKPIT, F, FIN, STAB, STATIONS, WING, Z_NOSE, Z_TAIL, fuselagePoint } from './shape';
import { LIVERIES, type Livery } from './liveries';
import { paintFuselage, paintTail, paintWing } from './skins';

export interface AircraftParts {
  root: Group;
  canopy: Object3D;
  flaperonL: Object3D; flaperonR: Object3D;
  lefL: Object3D; lefR: Object3D;
  stabL: Object3D; stabR: Object3D;
  rudder: Object3D;
  airbrakes: Object3D[]; // UL, LL, UR, LR
  nozzlePetals: Object3D[];
  nozzleGlow: Mesh;
  gear: { pivot: Object3D; oleo: Object3D; wheel: Object3D; steer?: Object3D; doors: Object3D[]; name: string }[];
  pilot: { root: Object3D; head: Object3D; armR: Object3D; armL: Object3D };
  stick: Object3D; throttle: Object3D;
  stations: Map<number, Object3D>;
  lights: { navL: Mesh; navR: Mesh; tail: Mesh; strobe: Mesh; formation: Mesh[]; landing: Object3D };
  materials: { skin: MeshStandardMaterial[]; glass: MeshPhysicalMaterial; hot: MeshStandardMaterial; lights: MeshStandardMaterial[] };
  cockpit: Group;
  cockpitAnchor: Object3D; // eye point
  hudAnchor: Object3D;
  panelAnchor: Object3D;
}

export interface BuildOptions { detail?: number; livery?: Livery; pilot?: boolean; cockpit?: boolean; textureSize?: number }

const DEG = Math.PI / 180;

function std(color: string | number, rough: number, metal = 0, extra: Partial<MeshStandardMaterial> = {}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: new Color(color), roughness: rough, metalness: metal });
  Object.assign(m, extra);
  return m;
}

/** Hinge pivot: object at `a` whose local +X runs along the hinge line a→b. */
function hinge(a: Vector3, b: Vector3, name: string): Object3D {
  const o = new Object3D();
  o.name = name;
  o.position.copy(a);
  const dir = new Vector3().subVectors(b, a).normalize();
  o.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), dir));
  return o;
}
/** Re-parent a mesh under a pivot keeping its world placement (pivot not yet transformed). */
function attach(pivot: Object3D, mesh: Object3D): void {
  pivot.updateMatrixWorld(true);
  const inv = pivot.matrixWorld.clone().invert();
  mesh.applyMatrix4(inv);
  pivot.add(mesh);
}

export function buildAircraft(opts: BuildOptions = {}): AircraftParts {
  const detail = opts.detail ?? 1;
  const livery = opts.livery ?? LIVERIES[0];
  const tex = opts.textureSize ?? 2048;
  const root = new Group();
  root.name = 'aircraft';

  // ---------------- materials ----------------
  const fs = paintFuselage(livery, tex, tex / 2);
  const ws = paintWing(livery, tex / 2);
  const ts = paintTail(livery, tex / 2);
  const paint = (maps: ReturnType<typeof paintWing>) => new MeshStandardMaterial({ ...maps, roughness: 1, metalness: 0.18, envMapIntensity: 1 });
  const skinFuse = paint(fs); skinFuse.name = 'skinFuselage';
  const skinWing = paint(ws); skinWing.name = 'skinWing';
  const skinTail = paint(ts); skinTail.name = 'skinTail';
  const radomeMat = std(livery.radome, 0.45, 0.05);
  const dark = std('#1b1d20', 0.85, 0.1);
  const intakeInner = std(livery.lower, 0.7, 0.1);
  const cockpitGrey = std('#2d3237', 0.75, 0.1);
  const panelBlack = std('#111315', 0.6, 0.2);
  const gearPaint = std('#d7d9d6', 0.45, 0.1);
  const chrome = std('#e8eaec', 0.12, 1.0);
  const tyre = std('#141414', 0.92, 0);
  const hubMetal = std('#9a9c9e', 0.35, 0.85);
  const ti = std('#7c766f', 0.38, 1.0);
  const hot = new MeshStandardMaterial({ color: '#2a2622', roughness: 0.6, metalness: 0.6, emissive: new Color('#ff6a1a'), emissiveIntensity: 0 });
  const glass = new MeshPhysicalMaterial({ color: new Color('#d8c48a'), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22, side: DoubleSide, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, specularIntensity: 1 });
  glass.name = 'canopyGlass';
  const lightMat = (c: string) => new MeshStandardMaterial({ color: c, emissive: new Color(c), emissiveIntensity: 2.5, roughness: 0.3 });
  const navRedM = lightMat('#ff2a2a'), navGreenM = lightMat('#2aff6a'), whiteM = lightMat('#ffffff'), strobeM = lightMat('#ffffff'), formM = lightMat('#9dff8a');
  formM.emissiveIntensity = 0.0;

  // ---------------- fuselage ----------------
  const rows = Math.round(150 * detail) + 10;
  const cols = Math.round(96 * detail) + 16;
  const zAt = (i: number) => { const t = i / (rows - 1); const tt = t < 0.12 ? (t / 0.12) ** 1.6 * 0.12 : t; return Z_NOSE + (Z_TAIL - Z_NOSE) * tt; };
  const fuseGeo = gridSurface(rows, cols, (i, j, out) => fuselagePoint(zAt(i), j / cols, out), {
    closedCols: true,
    uv: (i, j) => [(zAt(i) - Z_NOSE) / (Z_TAIL - Z_NOSE), j / cols],
  });
  // radome as separate material group (first ~2 m)
  const radomeRows = rows * ((-7.42 - Z_NOSE) / (Z_TAIL - Z_NOSE));
  let ri = 0; while (ri < rows - 1 && zAt(ri) < -7.42) ri++;
  void radomeRows;
  const triPerRow = cols * 6;
  fuseGeo.clearGroups();
  fuseGeo.addGroup(0, ri * triPerRow, 1);
  fuseGeo.addGroup(ri * triPerRow, (rows - 1 - ri) * triPerRow, 0);
  const fuselage = new Mesh(fuseGeo, [skinFuse, radomeMat]);
  fuselage.name = 'fuselage';
  root.add(fuselage);
  // cockpit tub liner: follows the tub section just inside the skin so the interior reads dark, not painted
  {
    const za = COCKPIT.z0 + 0.22, zb = COCKPIT.z1 - 0.26;
    const liner = new Mesh(gridSurface(24, 20, (i, j, out) => {
      const z = za + (zb - za) * i / 23, acr = j / 19;
      const depth = Math.pow(Math.sin(Math.PI * acr), 0.25);
      return out.set(COCKPIT.halfW * (1 - 2 * acr) * 0.985, COCKPIT.sill - (COCKPIT.sill - COCKPIT.floor) * depth + 0.012, z);
    }), std('#25292d', 0.85, 0.1));
    (liner.material as MeshStandardMaterial).side = DoubleSide;
    (liner.material as MeshStandardMaterial).envMapIntensity = 0.3;
    liner.name = 'tubLiner';
    root.add(liner);
  }

  // pitot boom
  const pitot = new Mesh(placed(latheZ([[0, 0.0], [0.02, 0.022], [0.6, 0.018], [0.62, 0.012], [0.9, 0.009], [0.92, 0.0]].map(([z, r]) => [-z, r] as [number, number]), 10), 0, 0.0, Z_NOSE + 0.04), chrome);
  pitot.name = 'pitot';
  root.add(pitot);

  // ---------------- intake ----------------
  root.add(buildIntake(detail, skinFuse, intakeInner, dark));

  // ---------------- canopy & cockpit ----------------
  const canopyHinge = new Object3D();
  canopyHinge.name = 'canopy';
  canopyHinge.position.set(0, CANOPY.base(CANOPY.z1) + 0.32, CANOPY.z1 + 0.05);
  root.add(canopyHinge);
  const canopyGeo = gridSurface(Math.round(40 * detail) + 8, Math.round(36 * detail) + 8, (i, j, out) => {
    const R = Math.round(40 * detail) + 8, C = Math.round(36 * detail) + 8;
    const z = CANOPY.z0 + (CANOPY.z1 - CANOPY.z0) * (i / (R - 1));
    const a = Math.PI * (j / (C - 1));
    const w = CANOPY.w(z), h = CANOPY.h(z) + 0.02;
    out.set(Math.cos(a) * w, CANOPY.base(z) + Math.pow(Math.sin(a), 0.85) * h, z);
  }, {});
  const canopyGlass = new Mesh(canopyGeo, glass);
  canopyGlass.name = 'canopyGlass';
  canopyGlass.renderOrder = 10;
  const frame = new Mesh(placed(new TorusGeometry(0.43, 0.028, 8, 24, Math.PI), 0, CANOPY.base(-3.25), -3.25), cockpitGrey);
  frame.scale.set(1, 1.08, 1);
  frame.position.y = 0;
  const frameMesh = new Mesh(new TorusGeometry(1, 0.03, 8, 28, Math.PI), std(livery.upper, 0.5, 0.1));
  frameMesh.scale.set(CANOPY.w(-3.25) + 0.01, CANOPY.h(-3.25) + 0.03, 1);
  frameMesh.position.set(0, CANOPY.base(-3.25), -3.25);
  void frame;
  attach(canopyHinge, canopyGlass);
  attach(canopyHinge, frameMesh);

  const cockpit = buildCockpit(detail, cockpitGrey, panelBlack, dark, opts.cockpit !== false);
  root.add(cockpit.group);

  // ---------------- wings ----------------
  const wingParts = buildWings(detail, skinWing, ti, root);

  // ---------------- tail ----------------
  const stabs = buildStabs(detail, skinTail);
  root.add(stabs.L, stabs.R);
  const fin = buildFin(detail, skinTail, livery, root);

  // ventral fins
  for (const side of [-1, 1]) {
    const vg = liftingSurface([{ span: 0, le: 0, te: 1.25, thickness: 0.06 }, { span: 0.62, le: 0.55, te: 1.3, thickness: 0.05 }], { chordSegs: 8, spanSegs: 3 });
    vg.rotateZ(-Math.PI / 2);
    vg.rotateZ(side * 28 * DEG);
    vg.translate(side * 0.5, -0.62, 2.4);
    const vm = new Mesh(vg, skinTail); vm.name = side < 0 ? 'ventralL' : 'ventralR';
    root.add(vm);
  }

  // ---------------- nozzle & airbrakes ----------------
  const noz = buildNozzle(detail, ti, hot, dark);
  root.add(noz.group);
  const airbrakes = buildAirbrakes(skinFuse, dark);
  for (const a of airbrakes) root.add(a);

  // ---------------- landing gear ----------------
  const gear = buildGear(detail, gearPaint, chrome, tyre, hubMetal, skinFuse, dark, root);

  // ---------------- stations / pylons ----------------
  const stations = new Map<number, Object3D>();
  const pylonMat = std(livery.lower, 0.55, 0.15);
  for (const st of STATIONS) {
    const o = new Object3D(); o.name = `station${st.id}`; o.position.copy(st.pos); root.add(o);
    stations.set(st.id, o);
    if (st.kind === 'wing' || st.kind === 'center') {
      // station origin = store attach point at the pylon's lower edge; pylon rises into the skin
      const h = st.kind === 'center' ? 0.32 : 0.38;
      const pg = liftingSurface([{ span: 0, le: -0.62, te: 0.72, thickness: 0.1 }, { span: h, le: -0.85, te: 0.85, thickness: 0.09 }], { chordSegs: 10, spanSegs: 2 });
      pg.rotateZ(Math.PI / 2); // span (+x) → +y (upwards)
      const pm = new Mesh(pg, pylonMat); pm.name = `pylon${st.id}`; o.add(pm);
    }
    if (st.kind === 'tip') {
      const rail = new Mesh(latheZ([[-1.25, 0.0], [-1.15, 0.05], [1.0, 0.05], [1.2, 0.0]], 10), pylonMat);
      rail.scale.set(0.9, 1.2, 1);
      rail.name = `rail${st.id}`;
      o.add(rail);
    }
  }

  // ---------------- antennas & details ----------------
  const antM = std('#2b2e31', 0.6, 0.2);
  const blade = (x: number, y: number, z: number, h: number, l: number, down = false) => {
    const g = liftingSurface([{ span: 0, le: 0, te: l, thickness: 0.1 }, { span: h, le: l * 0.45, te: l, thickness: 0.08 }], { chordSegs: 6, spanSegs: 2 });
    g.rotateZ(Math.PI / 2);
    if (down) g.scale(1, -1, 1);
    g.translate(x, y, z);
    const m = new Mesh(g, antM); return m;
  };
  if (detail >= 0.5) {
    root.add(blade(0, 1.02, -1.8, 0.2, 0.35)); // UHF blade on spine
    root.add(blade(0, -1.03, 1.4, 0.16, 0.3, true)); // belly
    // "bird-slicer" style IFF antennas in front of the canopy (stylised)
    for (let i = 0; i < 4; i++) root.add(blade(0, 0.56 + 0.012 * i, -7.0 + i * 0.12, 0.05, 0.05));
    // AoA probes
    for (const s of [-1, 1]) { const p = new Mesh(new CylinderGeometry(0.012, 0.018, 0.22, 6), chrome); p.rotation.z = s * 70 * DEG; p.position.set(s * 0.42, 0.08, -8.0); root.add(p); }
  }

  // ---------------- lights ----------------
  const lamp = (m: MeshStandardMaterial, r = 0.045) => new Mesh(new SphereGeometry(r, 10, 8), m);
  const navL = lamp(navRedM); navL.position.set(-0.6, -0.45, -3.55); navL.name = 'navLightL';
  const navR = lamp(navGreenM); navR.position.set(0.6, -0.45, -3.55); navR.name = 'navLightR';
  const tail = lamp(whiteM); tail.position.set(0, FIN.baseY + FIN.tip.span - 0.05, FIN.tip.te + 0.02); tail.name = 'tailLight';
  const strobe = lamp(strobeM, 0.05); strobe.position.set(0, FIN.baseY + FIN.tip.span + 0.04, FIN.tip.le + 0.4); strobe.name = 'strobe';
  root.add(navL, navR, tail, strobe);
  const formation: Mesh[] = [];
  const strip = (x: number, y: number, z: number, ry: number, rz: number, len = 0.6) => {
    const m = new Mesh(new CapsuleGeometry(0.018, len, 2, 6), formM);
    m.rotation.set(Math.PI / 2, ry, rz);
    m.position.set(x, y, z);
    formation.push(m); root.add(m);
  };
  strip(0.62, 0.38, -6.2, 0, 0); strip(-0.62, 0.38, -6.2, 0, 0);
  strip(0.66, 0.2, 1.8, 0, 0); strip(-0.66, 0.2, 1.8, 0, 0);
  void fin;

  // ---------------- pilot ----------------
  const pilot = buildPilot(livery);
  if (opts.pilot !== false) root.add(pilot.root);

  // shadows
  root.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.material !== glass) { m.castShadow = true; m.receiveShadow = true; } });

  return {
    root,
    canopy: canopyHinge,
    flaperonL: wingParts.flaperonL, flaperonR: wingParts.flaperonR,
    lefL: wingParts.lefL, lefR: wingParts.lefR,
    stabL: stabs.L, stabR: stabs.R,
    rudder: fin.rudder,
    airbrakes,
    nozzlePetals: noz.petals,
    nozzleGlow: noz.glow,
    gear,
    pilot,
    stick: cockpit.stick, throttle: cockpit.throttle,
    stations,
    lights: { navL, navR, tail, strobe, formation, landing: gear[0].oleo },
    materials: { skin: [skinFuse, skinWing, skinTail], glass, hot, lights: [navRedM, navGreenM, whiteM, strobeM, formM] },
    cockpit: cockpit.group,
    cockpitAnchor: cockpit.eye,
    hudAnchor: cockpit.hud,
    panelAnchor: cockpit.panel,
  };
}

// =====================================================================================
function buildIntake(detail: number, skin: Material, inner: Material, dark: Material): Object3D {
  const g = new Group(); g.name = 'intake';
  const lipZ = -4.45;
  // section of the mouth (D-shape: flat top, round bottom)
  const topY = -0.52, botY = -1.12, halfW = 0.52;
  const prof: { z: number; s: number; dy: number }[] = [];
  const nIn = 8, nLip = 8, nOut = Math.round(22 * detail) + 6;
  for (let i = 0; i < nIn; i++) prof.push({ z: lipZ + 1.8 * (1 - i / nIn), s: 0.88, dy: 0 });
  for (let i = 0; i <= nLip; i++) { const a = (i / nLip) * Math.PI; prof.push({ z: lipZ - 0.06 * Math.sin(a), s: 0.94 - 0.06 * Math.cos(a), dy: 0 }); }
  for (let i = 1; i <= nOut; i++) { const t = i / nOut; prof.push({ z: lipZ + t * 4.2, s: 1, dy: t }); }
  const C = Math.round(48 * detail) + 12;
  const geo = gridSurface(prof.length, C, (i, j, out) => {
    const p = prof[i];
    const a = Math.PI / 2 - (j / C) * Math.PI * 2;
    const c = Math.cos(a), sn = Math.sin(a);
    const n = sn > 0 ? 7 : 3.2;
    // outer part merges into the belly further aft
    const t = p.dy;
    const hw = halfW * (1 - 0.15 * t) * p.s;
    const cyc = (topY + botY) / 2 + t * 0.12;
    const hh = ((topY - botY) / 2) * p.s * (1 - 0.2 * t);
    const x = hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    let y = cyc + hh * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n);
    // raked lip: lower lip ahead of upper lip
    const rake = (1 - (sn + 1) / 2) * 0.25 * (t === 0 ? 1 : Math.max(0, 1 - t * 6));
    if (sn > 0) y += 0;
    out.set(x, y, p.z - rake);
  }, { closedCols: true, uv: (i, j) => [0.2 + (prof[i].z - lipZ) / 14, j / C] });
  const rowsTris = C * 6;
  geo.clearGroups();
  geo.addGroup(0, nIn * rowsTris, 1);
  geo.addGroup(nIn * rowsTris, (prof.length - 1 - nIn) * rowsTris, 0);
  const m = new Mesh(geo, [skin, inner]);
  m.name = 'intakeDuct';
  (m.material as Material[]).forEach((mm) => (mm.side = DoubleSide));
  g.add(m);
  // dark fan face deep inside
  const fan = new Mesh(new CylinderGeometry(0.42, 0.42, 0.02, 24), dark);
  fan.rotation.x = Math.PI / 2; fan.position.set(0, (topY + botY) / 2, lipZ + 1.75); fan.scale.set(1.15, 0.8, 1);
  g.add(fan);
  // boundary-layer diverter plate
  const div = new Mesh(liftingSurface([{ span: 0, le: 0, te: 1.6, thickness: 0.05 }, { span: 0.08, le: 0.05, te: 1.6, thickness: 0.05 }], { chordSegs: 6, spanSegs: 1 }), dark);
  div.geometry.rotateZ(Math.PI / 2); div.position.set(0, topY - 0.005, lipZ + 0.1);
  g.add(div);
  return g;
}

function buildWings(detail: number, skin: Material, ti: Material, root: Object3D) {
  const cs = Math.round(26 * detail) + 6;
  const ss = Math.round(10 * detail) + 2;
  const { root: r, kink: k, tip: t } = WING;
  const uvScale: [number, number, number, number] = [r.span, t.span, r.le, r.te];
  const lc = WING.lefChord;
  const inboard = liftingSurface([r, k], { chordSegs: cs, spanSegs: ss, chordRange: [lc, WING.flaperon.chord0], uvScale, splitSides: true });
  const outboard = liftingSurface([k, t], { chordSegs: cs, spanSegs: ss, chordRange: [lc, 1], uvScale, splitSides: true });
  const lef = liftingSurface([{ ...r, span: 0.95, le: r.le + (0.95 - r.span) * Math.tan(40 * DEG) }, k, t], { chordSegs: Math.round(cs / 2), spanSegs: ss, chordRange: [0, lc + 0.004], uvScale, splitSides: true });
  const flap = liftingSurface([
    { span: WING.flaperon.span0, le: r.le + (WING.flaperon.span0 - r.span) * ((k.le - r.le) / (k.span - r.span)), te: 2.44, thickness: 0.042, offset: -0.055 },
    k,
  ], { chordSegs: Math.round(cs / 2), spanSegs: ss, chordRange: [WING.flaperon.chord0 - 0.004, 1], uvScale, splitSides: true });

  const mk = (g: BufferGeometry, name: string) => { const m = new Mesh(g, skin); m.name = name; return m; };
  const out: Record<string, Object3D> = {};
  for (const side of [1, -1] as const) {
    const S = side > 0 ? 'R' : 'L';
    const tf = (g: BufferGeometry) => (side > 0 ? g : mirrorX(g));
    root.add(mk(tf(inboard), `wingInboard${S}`));
    root.add(mk(tf(outboard), `wingOutboard${S}`));
    // flaperon hinge along the forward edge of the flaperon
    const chordAt = (span: number) => {
      const f = (span - r.span) / (k.span - r.span);
      return { le: r.le + (k.le - r.le) * f, te: r.te + (k.te - r.te) * f, off: r.offset + (k.offset - r.offset) * f };
    };
    const a0 = chordAt(WING.flaperon.span0), a1 = chordAt(WING.flaperon.span1);
    const ha = new Vector3(side * WING.flaperon.span0, a0.off, a0.le + (a0.te - a0.le) * WING.flaperon.chord0);
    const hb = new Vector3(side * WING.flaperon.span1, a1.off, a1.le + (a1.te - a1.le) * WING.flaperon.chord0);
    const fp = hinge(side > 0 ? ha : hb, side > 0 ? hb : ha, `flaperon${S}`);
    root.add(fp);
    attach(fp, mk(tf(flap), `flaperonSkin${S}`));
    out[`flaperon${S}`] = fp;
    // LEF hinge along the rear edge of the LE flap (droops down)
    const b0 = new Vector3(side * 0.95, r.offset, r.le + (0.95 - r.span) * Math.tan(40 * DEG) + (r.te - r.le) * lc);
    const b1 = new Vector3(side * t.span, t.offset, t.le + (t.te - t.le) * lc);
    const lp = hinge(side > 0 ? b0 : b1, side > 0 ? b1 : b0, `lef${S}`);
    root.add(lp);
    attach(lp, mk(tf(lef), `lefSkin${S}`));
    out[`lef${S}`] = lp;
  }
  void ti;
  return { flaperonL: out.flaperonL, flaperonR: out.flaperonR, lefL: out.lefL, lefR: out.lefR };
}

function buildStabs(detail: number, skin: Material) {
  const cs = Math.round(18 * detail) + 6;
  const g = liftingSurface([STAB.root, STAB.tip], { chordSegs: cs, spanSegs: Math.round(6 * detail) + 2, splitSides: true });
  const make = (side: 1 | -1) => {
    const p = new Object3D(); p.name = side > 0 ? 'stabR' : 'stabL';
    p.position.set(side * STAB.pivot.x, STAB.pivot.y, STAB.pivot.z);
    const inner = new Object3D(); inner.rotation.z = side * STAB.anhedral; p.add(inner);
    const m = new Mesh(side > 0 ? g : mirrorX(g), skin); m.name = `stabSkin${side > 0 ? 'R' : 'L'}`;
    m.position.x = side * -0.08;
    inner.add(m);
    return p;
  };
  return { R: make(1), L: make(-1) };
}

function buildFin(detail: number, skin: Material, livery: Livery, root: Object3D) {
  const cs = Math.round(22 * detail) + 6;
  const main = liftingSurface([FIN.root, FIN.tip], { chordSegs: cs, spanSegs: Math.round(8 * detail) + 2, chordRange: [0, FIN.rudderChord0], splitSides: true, uvScale: [FIN.root.span, FIN.tip.span, FIN.root.le, FIN.tip.te] });
  const toFin = (g: BufferGeometry) => { g.rotateZ(Math.PI / 2); g.translate(0, FIN.baseY, 0); return g; };
  const finMesh = new Mesh(toFin(main), skin); finMesh.name = 'fin';
  root.add(finMesh);
  // rudder
  const at = (span: number) => { const f = (span - FIN.root.span) / (FIN.tip.span - FIN.root.span); return { le: FIN.root.le + (FIN.tip.le - FIN.root.le) * f, te: FIN.root.te + (FIN.tip.te - FIN.root.te) * f }; };
  const [s0, s1] = FIN.rudderSpan;
  const a0 = at(s0), a1 = at(s1);
  const rud = liftingSurface([{ span: s0, le: a0.le, te: a0.te, thickness: 0.044 }, { span: s1, le: a1.le, te: a1.te, thickness: 0.037 }], { chordSegs: Math.round(cs / 2), spanSegs: 4, chordRange: [FIN.rudderChord0 - 0.004, 1], splitSides: true, uvScale: [FIN.root.span, FIN.tip.span, FIN.root.le, FIN.tip.te] });
  toFin(rud);
  const h0 = new Vector3(0, FIN.baseY + s0, a0.le + (a0.te - a0.le) * FIN.rudderChord0);
  const h1 = new Vector3(0, FIN.baseY + s1, a1.le + (a1.te - a1.le) * FIN.rudderChord0);
  const rp = hinge(h0, h1, 'rudder');
  root.add(rp);
  attach(rp, new Mesh(rud, skin));
  // trailing-edge fillers above/below the rudder
  for (const [sa, sb] of [[FIN.root.span, s0], [s1, FIN.tip.span]] as [number, number][]) {
    const x0 = at(sa), x1 = at(sb);
    const fill = liftingSurface([{ span: sa, le: x0.le, te: x0.te, thickness: 0.044 }, { span: sb, le: x1.le, te: x1.te, thickness: 0.037 }], { chordSegs: 6, spanSegs: 2, chordRange: [FIN.rudderChord0 - 0.004, 1], splitSides: true, uvScale: [FIN.root.span, FIN.tip.span, FIN.root.le, FIN.tip.te] });
    root.add(new Mesh(toFin(fill), skin));
  }
  // fin-base fairing (drag-chute housing style)
  const fair = new Mesh(latheZ([[3.6, 0.0], [3.75, 0.11], [4.6, 0.13], [5.05, 0.1], [5.12, 0.0]], 16), std(livery.upper, 0.55, 0.15));
  fair.scale.set(1, 1.1, 1);
  fair.position.set(0, FIN.baseY + 0.12, 0);
  root.add(fair);
  void detail;
  return { rudder: rp };
}

function buildNozzle(detail: number, ti: Material, hot: MeshStandardMaterial, dark: Material) {
  const g = new Group(); g.name = 'nozzle';
  const z0 = Z_TAIL - 0.05;
  const cy = F.cy(Z_TAIL);
  g.position.set(0, cy, 0);
  // fixed shroud ring (engine aft section)
  const shroud = new Mesh(latheZ([[z0 - 0.4, 0.58], [z0, 0.56], [z0 + 0.12, 0.555]], Math.round(32 * detail) + 12), ti);
  g.add(shroud);
  const petals: Object3D[] = [];
  const N = 15;
  const R0 = 0.55, L = 0.78;
  // petal hinged at its root: local origin on the rim, extends along +z
  const petalGeo = gridSurface(6, 5, (i, j, out) => {
    const t = i / 5;
    const a = ((j / 4) - 0.5) * (Math.PI * 2 / N) * 1.14;
    const taper = 1 - 0.12 * t;
    out.set(Math.sin(a) * R0 * taper, (Math.cos(a) - 1) * R0 * taper, t * L);
  }, { flip: true });
  // petals are scaled per frame by the animator: base radius 0.55 → exit radius variable
  for (let i = 0; i < N; i++) {
    const p = new Object3D();
    p.rotation.z = (i / N) * Math.PI * 2;
    p.position.z = z0 + 0.08;
    const m = new Mesh(petalGeo, ti);
    m.name = 'petal';
    m.position.y = R0;
    (m.material as MeshStandardMaterial).side = DoubleSide;
    p.add(m);
    g.add(p);
    petals.push(p);
  }
  // inner liner + turbine face / flame holder (glows in afterburner)
  const liner = new Mesh(latheZ([[z0 + 0.1, 0.5], [z0 - 0.9, 0.48]], 24), hot);
  liner.material = hot; (liner.material as MeshStandardMaterial).side = DoubleSide;
  g.add(liner);
  const face = new Mesh(new CylinderGeometry(0.47, 0.47, 0.02, 28), hot);
  face.rotation.x = Math.PI / 2; face.position.z = z0 - 0.85; g.add(face);
  const holder = new Mesh(new TorusGeometry(0.3, 0.025, 6, 28), dark); holder.position.z = z0 - 0.8; g.add(holder);
  const cone = new Mesh(latheZ([[z0 - 0.86, 0.18], [z0 - 0.55, 0.0]], 16), dark); g.add(cone);
  return { group: g, petals, glow: face };
}

function buildAirbrakes(skin: Material, dark: Material): Object3D[] {
  // split "clamshell" petals either side of the nozzle, hinged at their front edge
  const res: Object3D[] = [];
  const geo = gridSurface(6, 6, (i, j, out) => {
    const t = i / 5, s = j / 5;
    const a = (s - 0.5) * 0.9;
    out.set(Math.sin(a) * 0.32 + 0.0, Math.cos(a) * 0.08 * (1 - t * 0.3), t * 1.05);
  }, { flip: false });
  for (const [side, up, name] of [[-1, 1, 'airbrakeUL'], [-1, -1, 'airbrakeLL'], [1, 1, 'airbrakeUR'], [1, -1, 'airbrakeLR']] as const) {
    const p = new Object3D(); p.name = name;
    p.position.set(side * 0.78, F.cy(3.9) + up * 0.04, 3.85);
    const m = new Mesh(geo, skin);
    m.scale.y = up;
    p.add(m);
    const inner = new Mesh(geo, dark); inner.scale.set(0.96, up * 0.6, 0.96); p.add(inner);
    res.push(p);
  }
  return res;
}

function buildGear(detail: number, paint: Material, chrome: Material, tyreM: Material, hub: Material, skin: Material, dark: Material, root: Object3D) {
  const legs: AircraftParts['gear'] = [];
  const seg = Math.round(20 * detail) + 8;
  const wheel = (r: number, w: number) => {
    const g = new Group();
    // tyre: rounded profile with tread ribs
    const prof: [number, number][] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / n) * Math.PI;
      const rib = i > 2 && i < n - 2 && i % 3 === 0 ? -0.006 : 0;
      prof.push([Math.sin(a) * w * 0.5, r * 0.72 + Math.cos(a) * r * 0.28 + rib]);
    }
    const tyre = new Mesh(latheZ(prof, seg * 2), tyreM);
    tyre.rotation.y = Math.PI / 2;
    g.add(tyre);
    const hubM = new Mesh(latheZ([[-w * 0.45, 0], [-w * 0.45, r * 0.55], [-w * 0.3, r * 0.6], [w * 0.3, r * 0.6], [w * 0.45, r * 0.55], [w * 0.45, 0]], seg), hub);
    hubM.rotation.y = Math.PI / 2;
    g.add(hubM);
    // spokes / brake rotor detail
    for (let i = 0; i < 6; i++) {
      const s = new Mesh(new CylinderGeometry(0.012, 0.012, r * 0.9, 5), dark);
      s.rotation.x = (i / 6) * Math.PI; s.position.x = w * 0.46; g.add(s);
    }
    return g;
  };
  const strut = (len: number, rad: number, m: Material) => { const c = new Mesh(new CylinderGeometry(rad, rad, len, 14), m); c.position.y = -len / 2; return c; };

  // nose gear (retracts aft) – attach under the intake
  {
    const pivot = new Object3D(); pivot.name = 'gearNose';
    pivot.position.set(0, -1.12, -3.3);
    root.add(pivot);
    const steer = new Object3D(); steer.name = 'noseSteer'; pivot.add(steer);
    steer.add(strut(0.6, 0.07, paint));
    const oleo = new Object3D(); oleo.name = 'noseOleo'; oleo.position.y = -0.55; steer.add(oleo);
    oleo.add(strut(0.45, 0.05, chrome));
    const fork = new Mesh(new CylinderGeometry(0.03, 0.03, 0.34, 8), paint); fork.rotation.z = Math.PI / 2; fork.position.y = -0.43; oleo.add(fork);
    const w = wheel(0.27, 0.17); w.name = 'noseWheel'; w.position.set(0, -0.43, -0.1); oleo.add(w);
    // landing / taxi lights
    const lightM = new MeshStandardMaterial({ color: '#fffbe6', emissive: new Color('#fff3c8'), emissiveIntensity: 0.0 });
    const ll = new Mesh(new CylinderGeometry(0.05, 0.05, 0.05, 12), lightM); ll.rotation.x = Math.PI / 2; ll.position.set(0.09, -0.15, -0.06); oleo.add(ll);
    ll.name = 'landingLightLens';
    // torque links
    const tl = new Mesh(new CylinderGeometry(0.015, 0.015, 0.22, 6), paint); tl.rotation.x = 0.6; tl.position.set(0, -0.08, -0.07); oleo.add(tl);
    // doors (left/right, hinged at their outer edge)
    const doors: Object3D[] = [];
    for (const s of [-1, 1]) {
      const dp = new Object3D(); dp.position.set(s * 0.2, -1.2, -3.3); root.add(dp);
      const dm = new Mesh(gridSurface(2, 2, (i, j, out) => out.set(-s * 0.19 * j, 0, -0.45 + 0.9 * i), { flip: s > 0 }), skin);
      (dm.material as Material).side = DoubleSide;
      dp.add(dm); doors.push(dp);
    }
    const well = new Mesh(new CylinderGeometry(0.2, 0.2, 0.9, 12, 1, true), dark); well.rotation.x = Math.PI / 2; well.scale.set(1, 1, 0.4); well.position.set(0, -1.05, -3.3); root.add(well);
    legs.push({ pivot, oleo, wheel: w, steer, doors, name: 'nose' });
  }
  // main gear (retract forward into the fuselage sides)
  for (const side of [-1, 1]) {
    const pivot = new Object3D(); pivot.name = side < 0 ? 'gearMainL' : 'gearMainR';
    pivot.position.set(side * 1.0, -0.72, 0.55);
    root.add(pivot);
    const body = new Object3D(); pivot.add(body);
    body.rotation.z = -side * 8 * DEG; // slight splay
    body.add(strut(0.7, 0.085, paint));
    const brace = new Mesh(new CylinderGeometry(0.035, 0.035, 0.95, 8), paint); brace.position.set(0, -0.35, -0.42); brace.rotation.x = 0.75; body.add(brace);
    const oleo = new Object3D(); oleo.name = 'mainOleo'; oleo.position.y = -0.65; body.add(oleo);
    oleo.add(strut(0.6, 0.062, chrome));
    const axle = new Mesh(new CylinderGeometry(0.04, 0.04, 0.3, 8), paint); axle.rotation.z = Math.PI / 2; axle.position.set(side * 0.12, -0.62, 0); oleo.add(axle);
    const w = wheel(0.39, 0.21); w.name = 'mainWheel'; w.position.set(side * 0.2, -0.62, 0.05); oleo.add(w);
    const tl = new Mesh(new CylinderGeometry(0.016, 0.016, 0.3, 6), paint); tl.rotation.x = -0.5; tl.position.set(0, -0.1, 0.08); oleo.add(tl);
    const doors: Object3D[] = [];
    const dp = new Object3D(); dp.position.set(side * 1.25, -0.62, 0.0); root.add(dp);
    const dm = new Mesh(gridSurface(2, 2, (i, j, out) => out.set(-side * 0.5 * j, -0.05 * j, -0.75 + 1.5 * i), { flip: side > 0 }), skin);
    (dm.material as Material).side = DoubleSide;
    dp.add(dm); doors.push(dp);
    const well = new Mesh(new CylinderGeometry(0.4, 0.4, 1.4, 14, 1, true, 0, Math.PI), dark); well.rotation.set(Math.PI / 2, 0, Math.PI); well.scale.set(1, 1, 0.35); well.position.set(side * 0.95, -0.62, 0.1); root.add(well);
    legs.push({ pivot, oleo, wheel: w, doors, name: side < 0 ? 'left' : 'right' });
  }
  return legs;
}

function buildCockpit(detail: number, grey: Material, black: Material, dark: Material, full: boolean) {
  const g = new Group(); g.name = 'cockpit';
  const zSeat = -4.25;
  // ejection seat: pan, back, head-box
  const seatM = std('#3a3f3a', 0.8, 0.1);
  const pan = new Mesh(gridBox(0.46, 0.12, 0.5), seatM); pan.position.set(0, -0.2, zSeat - 0.15); g.add(pan);
  const back = new Mesh(gridBox(0.48, 0.9, 0.14), seatM); back.position.set(0, 0.25, zSeat + 0.22); back.rotation.x = -30 * DEG; g.add(back);
  const head = new Mesh(gridBox(0.36, 0.3, 0.16), seatM); head.position.set(0, 0.78, zSeat + 0.5); head.rotation.x = -30 * DEG; g.add(head);
  const handle = new Mesh(new TorusGeometry(0.07, 0.012, 6, 14), std('#d9c22e', 0.5)); handle.position.set(0, -0.09, zSeat - 0.42); handle.rotation.x = Math.PI / 2; g.add(handle);
  // tub: side walls, sill coaming, floor and aft bulkhead (the fuselage shell is single-sided)
  for (const sx of [-1, 1]) {
    // side-console detail: switch rows
    for (let k = 0; k < 6; k++) { const sw = new Mesh(gridBox(0.1, 0.012, 0.06), black); sw.position.set(sx * 0.32, 0.067, zSeat - 0.05 - k * 0.16); g.add(sw); }
  }
  const floor = new Mesh(gridBox(0.75, 0.03, 2.7), grey); floor.position.set(0, -0.39, -4.65); g.add(floor);
  const aft = new Mesh(gridBox(0.75, 0.9, 0.04), grey); aft.position.set(0, 0.04, -3.3); g.add(aft);
  const fwdWall = new Mesh(gridBox(0.75, 0.8, 0.04), black); fwdWall.position.set(0, 0.04, -5.75); g.add(fwdWall);
  // instrument panel & glare shield
  const panel = new Object3D(); panel.name = 'panelAnchor'; panel.position.set(0, 0.3, -5.15); g.add(panel);
  const panelM = new Mesh(gridBox(0.72, 0.42, 0.05), black); panelM.position.set(0, 0.3, -5.18); panelM.rotation.x = -12 * DEG; g.add(panelM);
  const glare = new Mesh(gridBox(0.74, 0.05, 0.5), dark); glare.position.set(0, 0.52, -5.4); g.add(glare);
  // consoles
  for (const s of [-1, 1]) { const c = new Mesh(gridBox(0.16, 0.08, 1.3), grey); c.position.set(s * 0.32, 0.02, zSeat - 0.45); g.add(c); }
  // side stick (right) and throttle (left)
  const stick = new Object3D(); stick.name = 'stick'; stick.position.set(0.32, 0.07, zSeat - 0.62); g.add(stick);
  const sg = new Mesh(new CapsuleGeometry(0.025, 0.13, 3, 8), black); sg.position.y = 0.08; stick.add(sg);
  const throttle = new Object3D(); throttle.name = 'throttle'; throttle.position.set(-0.32, 0.07, zSeat - 0.55); g.add(throttle);
  const tg = new Mesh(new CapsuleGeometry(0.03, 0.08, 3, 8), black); tg.position.y = 0.08; tg.rotation.z = 0.4; throttle.add(tg);
  // HUD combiner (anchor for the HUD renderer) — two glass plates on a frame
  const hud = new Object3D(); hud.name = 'hudAnchor'; hud.position.set(0, 0.72, -5.32); g.add(hud);
  const hudFrame = new Mesh(gridBox(0.2, 0.04, 0.1), black); hudFrame.position.set(0, 0.56, -5.34); g.add(hudFrame);
  // eye point
  const eye = new Object3D(); eye.name = 'eye'; eye.position.set(0, 0.78, zSeat - 0.05); g.add(eye);
  void detail; void full;
  // interiors are mostly shadowed by the canopy rails: keep sky reflections subdued
  g.traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if (m && 'envMapIntensity' in m) m.envMapIntensity = 0.3; });
  return { group: g, stick, throttle, hud, panel, eye };
}

/** Rounded box (bevelled) built from a superellipsoid to avoid hard primitive edges. */
function gridBox(w: number, h: number, d: number, n = 6): BufferGeometry {
  return gridSurface(14, 20, (i, j, out) => {
    const v = -Math.PI / 2 + (i / 13) * Math.PI;
    const u = (j / 20) * Math.PI * 2;
    const cv = Math.cos(v), sv = Math.sin(v), cu = Math.cos(u), su = Math.sin(u);
    const e = 2 / n;
    const f = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), e);
    out.set(f(cv) * f(cu) * w / 2, f(sv) * h / 2, f(cv) * f(su) * d / 2);
  }, { closedCols: true, flip: true });
}

function buildPilot(livery: Livery) {
  const root = new Group(); root.name = 'pilot';
  const suit = std('#5c6150', 0.85, 0);
  const vest = std('#3b3f35', 0.8, 0.05);
  const helmetM = std(livery.id === 'display' ? '#e9e9e4' : '#6d7268', 0.45, 0.1);
  const visor = new MeshPhysicalMaterial({ color: '#1a1206', metalness: 0.9, roughness: 0.08, clearcoat: 1 });
  const glove = std('#2a2622', 0.8);
  const zSeat = -4.25;
  root.position.set(0, 0, zSeat);
  const torso = new Mesh(new CapsuleGeometry(0.17, 0.42, 4, 12), suit); torso.position.set(0, 0.2, 0.08); torso.rotation.x = -28 * DEG; root.add(torso);
  const harness = new Mesh(new CapsuleGeometry(0.18, 0.22, 4, 12), vest); harness.position.set(0, 0.32, 0.04); harness.rotation.x = -28 * DEG; root.add(harness);
  const thighs = [-1, 1].map((s) => { const t = new Mesh(new CapsuleGeometry(0.075, 0.38, 3, 8), suit); t.position.set(s * 0.1, -0.08, -0.25); t.rotation.x = Math.PI / 2 - 0.15; root.add(t); return t; });
  [-1, 1].forEach((s) => { const sh = new Mesh(new CapsuleGeometry(0.06, 0.4, 3, 8), suit); sh.position.set(s * 0.11, -0.25, -0.66); sh.rotation.x = 0.55; root.add(sh); });
  void thighs;
  const head = new Object3D(); head.name = 'pilotHead'; head.position.set(0, 0.62, 0.15); root.add(head);
  const helmet = new Mesh(new SphereGeometry(0.15, 20, 16), helmetM); helmet.scale.set(1, 1.08, 1.12); head.add(helmet);
  const vis = new Mesh(new SphereGeometry(0.152, 20, 12, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.32, Math.PI * 0.3), visor); vis.rotation.y = Math.PI; vis.scale.set(1.02, 1.1, 1.15); head.add(vis);
  const mask = new Mesh(new CapsuleGeometry(0.045, 0.05, 3, 8), std('#3a3d38', 0.6)); mask.rotation.x = Math.PI / 2; mask.position.set(0, -0.07, -0.13); head.add(mask);
  const hose = new Mesh(new TorusGeometry(0.12, 0.014, 6, 12, Math.PI * 0.6), std('#2c2e2a', 0.7)); hose.position.set(0.04, -0.16, -0.04); hose.rotation.set(0, Math.PI / 2, 2.2); head.add(hose);
  const arm = (s: number, name: string) => {
    const shoulder = new Object3D(); shoulder.name = name; shoulder.position.set(s * 0.2, 0.42, 0.12); root.add(shoulder);
    const upper = new Mesh(new CapsuleGeometry(0.055, 0.26, 3, 8), suit); upper.position.set(0, -0.16, -0.02); upper.rotation.x = 0.25; shoulder.add(upper);
    const elbow = new Object3D(); elbow.position.set(0, -0.3, -0.06); shoulder.add(elbow);
    const fore = new Mesh(new CapsuleGeometry(0.048, 0.24, 3, 8), suit); fore.rotation.x = Math.PI / 2 - 0.2; fore.position.set(0, -0.02, -0.15); elbow.add(fore);
    const hand = new Mesh(new SphereGeometry(0.05, 10, 8), glove); hand.position.set(0, -0.05, -0.3); elbow.add(hand);
    shoulder.rotation.set(-0.15, 0, s * 0.18);
    return shoulder;
  };
  const armR = arm(1, 'pilotArmR');
  const armL = arm(-1, 'pilotArmL');
  return { root, head, armR, armL };
}

export { COCKPIT };
