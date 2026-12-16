/** Procedural paint, panel lines, rivets, stencils and weathering for each skin UV layout. */
import { Skin, fbm, hash2 } from './textures';
import type { Livery } from './liveries';
import { Z_NOSE, Z_TAIL } from './shape';

const zu = (z: number) => (z - Z_NOSE) / (Z_TAIL - Z_NOSE);

/** Paints camouflage over the whole canvas using a (u,v)→"upper-ness" function. */
function camo(s: Skin, livery: Livery, upperness: (u: number, v: number) => number, seed: number, scaleU = 1, scaleV = 1): void {
  const { w, hgt } = s;
  const img = s.c.createImageData(w, hgt);
  const d = img.data;
  const up = hex(livery.upper), lo = hex(livery.lower);
  const patches = livery.patches.map(hex);
  const rough = s.r.getImageData(0, 0, w, hgt);
  const rd = rough.data;
  const baseR = Math.round(livery.roughness * 255);
  for (let y = 0; y < hgt; y++) {
    const v = y / hgt;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const i = (y * w + x) * 4;
      const k = upperness(u, v);
      let c = k > 0.5 ? up : lo;
      if (livery.pattern === 'two-tone') {
        // soft feathered demarcation
        const t = Math.min(1, Math.max(0, (k - 0.35) / 0.3));
        c = mix(lo, up, t);
        if (patches[0] && k > 0.5 && fbm(u * 6 * scaleU, v * 3 * scaleV, 3, seed) > 0.6) c = mix(c, patches[0], 0.85);
      } else if (livery.pattern === 'splinter') {
        // hard-edged polygonal patches: quantised noise cells
        const cell = Math.floor(fbm(u * 5 * scaleU, v * 3 * scaleV, 2, seed) * 6);
        const sel = (cell + Math.floor(hash2(Math.floor(u * 7 * scaleU), Math.floor(v * 4 * scaleV), seed) * 3)) % (patches.length + 1);
        c = sel === 0 ? (k > 0.5 ? up : lo) : patches[sel - 1];
        if (k < 0.3) c = lo;
      } else if (livery.pattern === 'soft') {
        const n = fbm(u * 4 * scaleU, v * 2.5 * scaleV, 4, seed);
        c = n > 0.55 ? mix(up, patches[0], Math.min(1, (n - 0.55) * 8)) : k > 0.5 ? up : lo;
      } else if (livery.pattern === 'display') {
        c = k > 0.5 ? up : lo;
        // sweeping stripes
        const stripe = Math.sin(u * 9 * scaleU + v * 14 * scaleV + 1.3);
        if (k > 0.5 && stripe > 0.82) c = patches[0];
        else if (k > 0.5 && stripe > 0.62) c = patches[1];
      }
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      rd[i + 1] = baseR;
    }
  }
  s.c.putImageData(img, 0, 0);
  s.r.putImageData(rough, 0, 0);
}

function hex(h: string): [number, number, number] { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a: number[], b: number[], t: number): [number, number, number] { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

function stencil(s: Skin, text: string, u: number, v: number, size: number, color: string, rot = 0, flipX = false, flipY = false, font = 'bold'): void {
  for (const ctx of [s.c]) {
    ctx.save();
    ctx.translate(u * s.w, v * s.hgt);
    ctx.rotate(rot);
    ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    ctx.fillStyle = color;
    ctx.font = `${font} ${size}px "Arial Narrow", Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}

/** Fictional insignia: chevron in a ring (no real national markings). */
function insignia(s: Skin, u: number, v: number, r: number, color: string, flipY = false): void {
  const c = s.c;
  c.save();
  c.translate(u * s.w, v * s.hgt);
  if (flipY) c.scale(1, -1);
  c.strokeStyle = color; c.fillStyle = color; c.lineWidth = r * 0.16;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.moveTo(-r * 0.6, -r * 0.25); c.lineTo(0, r * 0.45); c.lineTo(r * 0.6, -r * 0.25); c.lineTo(r * 0.6, -r * 0.02); c.lineTo(0, r * 0.68); c.lineTo(-r * 0.6, -r * 0.02); c.closePath(); c.fill();
  c.restore();
}

export function paintFuselage(livery: Livery, W = 2048, H = 1024) {
  const s = new Skin(W, H);
  // v: 0 top, .25 right side, .5 bottom, .75 left side
  camo(s, livery, (u, v) => {
    const side = Math.cos(v * Math.PI * 2); // 1 top, -1 bottom
    const wav = (fbm(u * 8, v * 2, 3, 3) - 0.5) * 0.35;
    return side + wav > -0.05 ? 1 : 0;
  }, 11, 2.2, 1.4);
  // radome is painted separately; cockpit area dark anti-glare not needed (tub)
  // ---- panel lines: frames (circumferential) ----
  const frames = [-8.6, -7.42, -6.6, -5.9, -3.0, -2.2, -1.3, -0.4, 0.5, 1.4, 2.3, 3.1, 3.8];
  for (const z of frames) {
    const u = zu(z);
    s.line(u, 0, u, 1, 1.5, 55);
    s.rivetRow(u + 0.0035, 0, u + 0.0035, 1, 8);
  }
  // longerons
  for (const v of [0.12, 0.2, 0.3, 0.38, 0.62, 0.7, 0.8, 0.88]) { s.line(zu(-6.6), v, zu(4.3), v, 1.3, 45); }
  // access panels
  const panels: [number, number, number, number][] = [
    [-6.5, 0.27, 0.7, 0.06], [-2.9, 0.15, 1.1, 0.05], [-1.2, 0.33, 0.6, 0.04], [0.6, 0.14, 0.8, 0.05], [2.0, 0.31, 0.7, 0.045], [-5.6, 0.36, 0.5, 0.05], [1.3, 0.42, 1.1, 0.05],
  ];
  for (const [z, v, dz, dv] of panels) {
    s.rect(zu(z), v, zu(z + dz) - zu(z), dv);
    s.rect(zu(z), 1 - v - dv, zu(z + dz) - zu(z), dv);
  }
  // gun port region (left side) and vents
  s.rect(zu(-3.4), 0.71, zu(-2.9) - zu(-3.4), 0.03, false, 75);
  for (let i = 0; i < 6; i++) s.line(zu(-3.35 + i * 0.07), 0.715, zu(-3.33 + i * 0.07), 0.735, 2, 80);
  // walkway lines on the spine
  s.line(zu(-2.5), 0.02, zu(1.0), 0.02, 1.2, 20);
  s.line(zu(-2.5), 0.98, zu(1.0), 0.98, 1.2, 20);
  // stencils & markings (right side text is mirrored in u because +u points aft)
  const mk = livery.markings;
  stencil(s, 'RESCUE', zu(-4.6), 0.29, 18, livery.id === 'display' ? '#d8432a' : mk, 0, true);
  stencil(s, 'RESCUE', zu(-4.6), 0.71, 18, livery.id === 'display' ? '#d8432a' : mk, 0, false, true);
  stencil(s, 'NO STEP', zu(1.8), 0.08, 11, mk, 0, true);
  stencil(s, 'NO STEP', zu(1.8), 0.92, 11, mk, 0, false, true);
  stencil(s, '⚠ DANGER  INTAKE', zu(-3.6), 0.4, 10, '#b3261e', 0, true);
  stencil(s, '⚠ DANGER  INTAKE', zu(-3.6), 0.6, 10, '#b3261e', 0, false, true);
  insignia(s, zu(-1.6), 0.34, 26, mk);
  insignia(s, zu(-1.6), 0.66, 26, mk, true);
  stencil(s, livery.tailCode, zu(-6.0), 0.36, 22, mk, 0, true);
  stencil(s, livery.tailCode, zu(-6.0), 0.64, 22, mk, 0, false, true);
  // exhaust staining near the tail
  const g = s.c.createLinearGradient(zu(3.0) * W, 0, W, 0);
  g.addColorStop(0, 'rgba(30,28,25,0)'); g.addColorStop(1, 'rgba(30,28,25,0.45)');
  s.c.fillStyle = g; s.c.fillRect(zu(3.0) * W, 0, W, H);
  s.weather(21, 1);
  return s.textures();
}

export function paintWing(livery: Livery, S = 1024) {
  const s = new Skin(S, S);
  // uv: u span (root→tip), v: [0,.5] upper surface chord (LE→TE), [.5,1] lower surface
  camo(s, livery, (_u, v) => (v < 0.5 ? 1 : 0), 31, 1.2, 2);
  for (const half of [0, 0.5]) {
    // spars & ribs
    for (const c of [0.18, 0.42, 0.62, 0.76]) s.line(0, half + c * 0.5, 1, half + c * 0.5 - 0.02, 1.4, 50);
    for (let r = 0.08; r < 1; r += 0.12) s.line(r, half + 0.04, r + 0.02, half + 0.48, 1.2, 40);
    s.rect(0.2, half + 0.2, 0.15, 0.06); s.rect(0.5, half + 0.27, 0.12, 0.05);
    for (const c of [0.18, 0.42, 0.62]) s.rivetRow(0, half + c * 0.5 + 0.006, 1, half + c * 0.5 - 0.014, 7);
  }
  if (livery.id !== 'display') {
    stencil(s, 'NO STEP', 0.6, 0.18, 14, livery.markings, Math.PI / 2);
    s.c.strokeStyle = livery.markings; s.c.lineWidth = 2; s.c.strokeRect(0.05 * S, 0.12 * S, 0.22 * S, 0.12 * S);
  } else insignia(s, 0.7, 0.2, 26, livery.markings);
  s.weather(41, 0.8);
  return s.textures();
}

export function paintTail(livery: Livery, S = 1024) {
  const s = new Skin(S, S);
  // fin/stab: u span (root→tip), v chord; upper (right side of fin) [0,.5], lower (left) [.5,1]
  camo(s, livery, () => 1, 51, 1.5, 2);
  for (const half of [0, 0.5]) {
    for (const c of [0.2, 0.45, 0.68]) s.line(0, half + c * 0.5, 1, half + c * 0.5, 1.3, 45);
    for (let r = 0.1; r < 1; r += 0.14) s.line(r, half + 0.03, r, half + 0.47, 1.2, 40);
    // fin-top band
    s.c.fillStyle = livery.finBand;
    s.c.fillRect(0.84 * S, (half + 0.0) * S, 0.12 * S, 0.5 * S);
  }
  // tail code along the fin (right side: up = +u, aft = +v → rotate text)
  const tc = livery.tailCode;
  stencil(s, tc, 0.55, 0.22, 44, livery.markings, -Math.PI / 2, false);
  stencil(s, tc, 0.55, 0.72, 44, livery.markings, -Math.PI / 2, true);
  insignia(s, 0.32, 0.2, 30, livery.markings);
  insignia(s, 0.32, 0.7, 30, livery.markings);
  s.weather(61, 0.8);
  return s.textures();
}
