import { CanvasTexture, Color, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Object3D } from 'three';
import type { Aircraft } from '../physics/aircraft';
import { AIRPORT, CARRIER, CITY, STRIP } from '../world/terrain-height';

const W = 768, H = 256;
/** Supersampling of the display atlas: drawn in 768×256 units into a 2× (1536×512) canvas for sharp text. */
const SS = 2;
const GREEN = '#7dff9a', AMBER = '#ffc04a', RED = '#ff4d3d', CYAN = '#6fe0ff', WHITE = '#e8f0f2', DIM = '#2e4a36';
const R2D = 180 / Math.PI;

export interface DisplayWaypoint { x: number; z: number; name: string }

/**
 * Glass-cockpit displays drawn into one canvas atlas and mapped onto the instrument panel:
 *  [ left MFD: engine/fuel/gear page ][ centre: standby ADI, speed, altitude, caution lights ][ right MFD: moving map ]
 * Everything is read from the live physics state; the atlas is redrawn at ~15 Hz.
 */
export class CockpitDisplays {
  readonly mesh: Mesh;
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private tex: CanvasTexture;
  private acc = 0;
  mapRange = 20000; // m, half-width of the moving map
  waypoint: DisplayWaypoint | null = null;
  contacts: { x: number; z: number; hostile: boolean }[] = [];

  constructor(parent: Object3D, night = 0) {
    this.canvas.width = W * SS; this.canvas.height = H * SS;
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new CanvasTexture(this.canvas);
    this.tex.colorSpace = SRGBColorSpace;
    this.tex.anisotropy = 8;
    const mat = new MeshStandardMaterial({ color: new Color('#050607'), emissive: new Color('#ffffff'), emissiveMap: this.tex, emissiveIntensity: 1.1 - night * 0.5, roughness: 0.25, metalness: 0 });
    this.mesh = new Mesh(new PlaneGeometry(0.66, 0.22), mat);
    this.mesh.name = 'cockpitDisplays';
    this.mesh.position.set(0, 0.305, -5.148);
    this.mesh.rotation.x = -12 * Math.PI / 180;
    parent.add(this.mesh);
  }

  setNight(n: number): void { (this.mesh.material as MeshStandardMaterial).emissiveIntensity = 1.1 - n * 0.55; }

  update(dt: number, ac: Aircraft, worldX: number, worldZ: number): void {
    this.acc += dt;
    if (this.acc < 1 / 15) return;
    this.acc = 0;
    const g = this.ctx;
    g.setTransform(SS, 0, 0, SS, 0, 0);
    g.fillStyle = '#0b0d0e'; g.fillRect(0, 0, W, H);
    this.engine(g, 0, ac);
    this.centre(g, 256, ac);
    this.map(g, 512, ac, worldX, worldZ);
    this.tex.needsUpdate = true;
  }

  private bezel(g: CanvasRenderingContext2D, x: number, label: string, buttons: string[]): void {
    g.fillStyle = '#16191b'; g.fillRect(x + 2, 2, 252, 252);
    g.fillStyle = '#020403'; g.fillRect(x + 22, 22, 212, 212);
    g.fillStyle = '#5c6366'; g.font = 'bold 9px monospace'; g.textAlign = 'center';
    buttons.forEach((b, i) => { const bx = x + 46 + i * 41; g.fillRect(bx - 12, 6, 24, 10); g.fillStyle = '#0b0d0e'; g.fillText(b, bx, 14); g.fillStyle = '#5c6366'; });
    for (let i = 0; i < 5; i++) { g.fillRect(x + 6, 46 + i * 41, 10, 22); g.fillRect(x + 240, 46 + i * 41, 10, 22); g.fillRect(x + 34 + i * 41, 240, 22, 10); }
    g.fillStyle = CYAN; g.font = '10px monospace'; g.fillText(label, x + 128, 34);
  }

  private bar(g: CanvasRenderingContext2D, x: number, y: number, w: number, frac: number, col: string, label: string, val: string): void {
    g.fillStyle = DIM; g.fillRect(x, y, w, 9);
    g.fillStyle = col; g.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), 9);
    g.font = '10px monospace'; g.textAlign = 'left'; g.fillStyle = WHITE; g.fillText(label, x, y - 3);
    g.textAlign = 'right'; g.fillText(val, x + w, y - 3);
  }

  private engine(g: CanvasRenderingContext2D, x: number, ac: Aircraft): void {
    this.bezel(g, x, 'ENG / FUEL', ['FCR', 'TGP', 'ENG', 'SMS']);
    const e = ac.engine;
    const ox = x + 32;
    // rpm dial
    const cx = ox + 44, cy = 84, r = 30;
    g.strokeStyle = DIM; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
    const rf = Math.min(1.05, e.rpm);
    g.strokeStyle = e.rpm > 1.0 ? AMBER : GREEN; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * rf / 1.05)); g.stroke();
    g.fillStyle = WHITE; g.font = 'bold 14px monospace'; g.textAlign = 'center'; g.fillText(`${Math.round(e.rpm * 100)}`, cx, cy + 5);
    g.font = '9px monospace'; g.fillText('RPM %', cx, cy + 20);
    // nozzle dial
    const nx = ox + 146;
    g.strokeStyle = DIM; g.beginPath(); g.arc(nx, cy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
    g.strokeStyle = CYAN; g.beginPath(); g.arc(nx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * e.nozzle)); g.stroke();
    g.fillStyle = WHITE; g.font = 'bold 14px monospace'; g.fillText(`${Math.round(e.nozzle * 100)}`, nx, cy + 5);
    g.font = '9px monospace'; g.fillText('NOZ POS', nx, cy + 20);
    const ftitCol = e.ftit > 980 ? RED : e.ftit > 900 ? AMBER : GREEN;
    this.bar(g, ox, 132, 192, e.ftit / 1100, ftitCol, 'FTIT °C', `${Math.round(e.ftit)}`);
    this.bar(g, ox, 156, 192, e.fuelFlow / 6, CYAN, 'FF kg/min', `${Math.round(e.fuelFlow * 60)}`);
    const fuelFrac = ac.fuel / ac.cfg.internalFuel;
    this.bar(g, ox, 180, 192, fuelFrac, fuelFrac < 0.15 ? RED : fuelFrac < 0.3 ? AMBER : GREEN, 'FUEL kg', `${Math.round(ac.fuel)}`);
    g.textAlign = 'left'; g.font = 'bold 11px monospace';
    g.fillStyle = e.ab > 0.05 ? AMBER : DIM; g.fillText(e.ab > 0.05 ? `AB ZONE ${Math.max(1, Math.ceil(e.ab * 5))}` : 'AB OFF', ox, 208);
    g.fillStyle = e.state === 'running' ? GREEN : e.state === 'starting' ? AMBER : RED; g.textAlign = 'right';
    g.fillText(e.state.toUpperCase(), ox + 192, 208);
    // gear indicators
    for (let i = 0; i < 3; i++) {
      const gx = ox + 66 + i * 30, gy = 224;
      const locked = ac.gearPos > 0.999, moving = ac.gearPos > 0.001 && !locked, dmg = ac.gear[i].damage > 0.5;
      g.fillStyle = dmg ? RED : locked ? GREEN : moving ? RED : '#0b0d0e';
      g.fillRect(gx - 9, gy - 7, 18, 12);
    }
    g.fillStyle = WHITE; g.font = '9px monospace'; g.textAlign = 'left'; g.fillText('GEAR', ox, 228);
  }

  private centre(g: CanvasRenderingContext2D, x: number, ac: Aircraft): void {
    g.fillStyle = '#16191b'; g.fillRect(x + 2, 2, 252, 252);
    // standby attitude indicator
    const cx = x + 128, cy = 96, r = 62;
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    g.translate(cx, cy); g.rotate(-ac.roll);
    const pp = ac.pitch * R2D * 2.2;
    g.fillStyle = '#3f86c9'; g.fillRect(-120, -240 + pp, 240, 240);
    g.fillStyle = '#7a5532'; g.fillRect(-120, pp, 240, 240);
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-120, pp); g.lineTo(120, pp); g.stroke();
    g.lineWidth = 1; g.fillStyle = '#fff'; g.font = '8px monospace'; g.textAlign = 'center';
    for (let d = -60; d <= 60; d += 10) {
      if (d === 0) continue;
      const y = pp - d * 2.2, w = d % 20 === 0 ? 22 : 12;
      g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke();
      if (d % 20 === 0) g.fillText(`${Math.abs(d)}`, w + 9, y + 3);
    }
    g.restore();
    g.strokeStyle = '#30363a'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, r + 3, 0, Math.PI * 2); g.stroke();
    // bank scale & fixed aircraft symbol
    g.strokeStyle = '#fff'; g.lineWidth = 1.5;
    for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const t = (a - 90) * Math.PI / 180, l = a % 30 === 0 ? 8 : 4;
      g.beginPath(); g.moveTo(cx + Math.cos(t) * (r - 1), cy + Math.sin(t) * (r - 1)); g.lineTo(cx + Math.cos(t) * (r - 1 - l), cy + Math.sin(t) * (r - 1 - l)); g.stroke();
    }
    g.strokeStyle = AMBER; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - 34, cy); g.lineTo(cx - 12, cy); g.lineTo(cx - 6, cy + 6); g.moveTo(cx + 34, cy); g.lineTo(cx + 12, cy); g.lineTo(cx + 6, cy + 6); g.stroke();
    g.fillStyle = AMBER; g.fillRect(cx - 2, cy - 2, 4, 4);
    // speed / altitude / vvi digital windows
    const box = (bx: number, by: number, label: string, val: string) => {
      g.fillStyle = '#020403'; g.fillRect(bx, by, 74, 30);
      g.fillStyle = '#7c8589'; g.font = '8px monospace'; g.textAlign = 'left'; g.fillText(label, bx + 3, by + 9);
      g.fillStyle = WHITE; g.font = 'bold 14px monospace'; g.textAlign = 'right'; g.fillText(val, bx + 71, by + 25);
    };
    box(x + 6, 174, 'KCAS', `${Math.round(ac.ias * 1.94384)}`);
    box(x + 91, 174, 'ALT FT', `${Math.round(ac.pos.y * 3.28084 / 10) * 10}`);
    box(x + 176, 174, 'VVI FPM', `${Math.round(ac.vel.y * 196.85 / 10) * 10}`);
    // caution / warning light row
    const lights: [string, boolean, string][] = [
      ['ENGINE', ac.engine.state !== 'running' || ac.damage.engine > 0.3, RED],
      ['FUEL LOW', ac.fuel < ac.cfg.internalFuel * 0.15, AMBER],
      ['OVER G', ac.nz > 9.0, AMBER],
      ['STALL', ac.coeffs.stallFactor > 0.3, RED],
      ['BRAKE', ac.controls.parkingBrake, AMBER],
      ['SPD BRK', ac.surfaces.airbrake > 0.05, GREEN],
      ['CANOPY', ac.canopy > 0.02, AMBER],
      ['AB', ac.engine.ab > 0.05, GREEN],
    ];
    g.font = 'bold 8px monospace'; g.textAlign = 'center';
    lights.forEach(([l, on, col], i) => {
      const lx = x + 8 + (i % 4) * 61, ly = 212 + Math.floor(i / 4) * 20;
      g.fillStyle = on ? col : '#1e2224'; g.fillRect(lx, ly, 57, 16);
      g.fillStyle = on ? '#101010' : '#3b4245'; g.fillText(l, lx + 28, ly + 11);
    });
    // heading / mach / g at the top
    g.fillStyle = WHITE; g.font = 'bold 11px monospace'; g.textAlign = 'center';
    g.fillText(`HDG ${String(Math.round(ac.heading * R2D) % 360).padStart(3, '0')}   M ${ac.mach.toFixed(2)}   G ${ac.nz.toFixed(1)}`, cx, 22);
  }

  private map(g: CanvasRenderingContext2D, x: number, ac: Aircraft, wx: number, wz: number): void {
    this.bezel(g, x, `HSD  ${Math.round(this.mapRange * 2 / 1852)} NM`, ['HSD', 'MAP', 'DCL', 'RNG']);
    const cx = x + 128, cy = 150, scale = 100 / this.mapRange;
    const hdg = ac.heading;
    g.save();
    g.beginPath(); g.rect(x + 22, 40, 212, 194); g.clip();
    g.translate(cx, cy); g.rotate(-hdg);
    const P = (px: number, pz: number): [number, number] => [(px - wx) * scale, (pz - wz) * scale];
    // range rings
    g.strokeStyle = '#1f3a2a'; g.lineWidth = 1;
    for (const rr of [0.5, 1]) { g.beginPath(); g.arc(0, 0, 100 * rr, 0, Math.PI * 2); g.stroke(); }
    // coast/terrain hint: sample a coarse grid via simple markers of known places
    const place = (px: number, pz: number, col: string, label: string, rad = 3) => {
      const [sx, sy] = P(px, pz);
      g.fillStyle = col; g.beginPath(); g.arc(sx, sy, rad, 0, Math.PI * 2); g.fill();
      g.save(); g.translate(sx, sy); g.rotate(hdg); g.font = '9px monospace'; g.textAlign = 'left'; g.fillText(label, 6, 3); g.restore();
    };
    // runways
    const R = AIRPORT.runway;
    const [ax, ay] = P(R.x, R.z0), [bx, by] = P(R.x, R.z1);
    g.strokeStyle = WHITE; g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    const sh = STRIP.heading, sl = STRIP.length / 2;
    const [s1x, s1y] = P(STRIP.x - Math.sin(sh) * sl, STRIP.z + Math.cos(sh) * sl), [s2x, s2y] = P(STRIP.x + Math.sin(sh) * sl, STRIP.z - Math.cos(sh) * sl);
    g.lineWidth = 2; g.beginPath(); g.moveTo(s1x, s1y); g.lineTo(s2x, s2y); g.stroke();
    place(R.x + 300, 0, WHITE, 'HOME');
    place(STRIP.x, STRIP.z, WHITE, 'STRIP', 2);
    place(CITY.x, CITY.z, '#9aa4a8', 'CITY', 4);
    place(CARRIER.x, CARRIER.z, CYAN, 'SHIP', 3);
    for (const c of this.contacts) place(c.x, c.z, c.hostile ? RED : GREEN, '', 3);
    if (this.waypoint) {
      const [px, py] = P(this.waypoint.x, this.waypoint.z);
      g.strokeStyle = AMBER; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, 0); g.lineTo(px, py); g.stroke(); g.setLineDash([]);
      place(this.waypoint.x, this.waypoint.z, AMBER, this.waypoint.name, 4);
    }
    g.restore();
    // ownship
    g.strokeStyle = CYAN; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx, cy + 7); g.moveTo(cx - 7, cy); g.lineTo(cx + 7, cy); g.moveTo(cx - 3, cy + 6); g.lineTo(cx + 3, cy + 6); g.stroke();
    // heading arc label
    g.fillStyle = WHITE; g.font = 'bold 11px monospace'; g.textAlign = 'center';
    g.fillText(String(Math.round(hdg * R2D) % 360).padStart(3, '0'), cx, 52);
    if (this.waypoint) {
      const d = Math.hypot(this.waypoint.x - wx, this.waypoint.z - wz) / 1852;
      g.fillStyle = AMBER; g.font = '10px monospace'; g.textAlign = 'left';
      g.fillText(`${this.waypoint.name} ${d.toFixed(1)}NM`, x + 26, 228);
    }
  }
}
