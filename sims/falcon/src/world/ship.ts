import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { gridSurface } from '../aircraft/geometry';
import { CARRIER } from './terrain-height';

/** Flight-deck texture: dark non-skid with painted lines (fictional markings). */
function deckTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3d4044'; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.05)`; g.fillRect(Math.random() * 256, Math.random() * 1024, 2, 2); }
  g.strokeStyle = '#e9e6dc'; g.lineWidth = 3;
  // angled landing area
  g.save(); g.translate(150, 640); g.rotate(-0.16);
  g.setLineDash([22, 18]); g.beginPath(); g.moveTo(0, -460); g.lineTo(0, 360); g.stroke();
  g.setLineDash([]); g.strokeRect(-48, -460, 96, 820);
  g.restore();
  g.strokeStyle = '#f2c33a'; g.lineWidth = 2;
  for (const x of [70, 120]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 300); g.stroke(); }
  g.fillStyle = '#e9e6dc'; g.font = 'bold 90px Arial'; g.textAlign = 'center';
  g.save(); g.translate(128, 900); g.fillText('77', 0, 0); g.restore();
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** A fictional large deck ship holding station at CARRIER, with a foam wake. */
export class Ship {
  readonly group = new Group();
  readonly length = 270;
  constructor() {
    const hullM = new MeshStandardMaterial({ color: new Color('#5d646b'), roughness: 0.7, metalness: 0.2 });
    const dark = new MeshStandardMaterial({ color: new Color('#2b2f33'), roughness: 0.6 });
    const L = this.length, W = 34;
    // hull: tapered bow, flat stern, flaring sides
    const hull = new Mesh(gridSurface(24, 12, (i, j, out) => {
      const u = i / 23, v = j / 11; // u: stern→bow, v: around (port deck edge → keel → starboard deck edge)
      const z = (0.5 - u) * L;
      const bow = Math.max(0, (u - 0.72) / 0.28);
      const half = (W / 2) * (1 - bow * bow * 0.92);
      const a = Math.PI * v;
      const x = -Math.cos(a) * half * (0.82 + 0.18 * Math.sin(a));
      const y = -Math.sin(a) * (11 - bow * 3) + 17;
      return out.set(x, y, z);
    }), hullM);
    this.group.add(hull);
    // flight deck with overhanging angled section
    const deck = new Mesh(new BoxGeometry(W + 14, 1.2, L * 0.96), new MeshStandardMaterial({ map: deckTexture(), roughness: 0.85 }));
    deck.position.set(-3, 17.6, -2); this.group.add(deck);
    // island superstructure
    const island = new Mesh(new BoxGeometry(9, 18, 34), hullM); island.position.set(W / 2 + 1, 27, 30); this.group.add(island);
    const bridge = new Mesh(new BoxGeometry(10, 3, 20), dark); bridge.position.set(W / 2 + 1, 35, 24); this.group.add(bridge);
    const mast = new Mesh(new CylinderGeometry(0.6, 0.9, 16, 8), hullM); mast.position.set(W / 2 + 1, 44, 28); this.group.add(mast);
    for (const [y, w] of [[48, 7], [42, 9]] as [number, number][]) { const yard = new Mesh(new BoxGeometry(w, 0.4, 0.4), hullM); yard.position.set(W / 2 + 1, y, 28); this.group.add(yard); }
    const radar = new Mesh(new BoxGeometry(5, 2.5, 0.4), dark); radar.position.set(W / 2 + 1, 38, 34); this.group.add(radar);
    // parked aircraft silhouettes on deck (simple low boxes)
    for (let i = 0; i < 6; i++) { const p = new Mesh(new BoxGeometry(9, 2, 14), dark); p.position.set(W / 2 - 6, 19, -60 + i * 16); p.rotation.y = 0.5; this.group.add(p); }
    // wake
    const wakeM = new MeshStandardMaterial({ color: '#f2f5f7', transparent: true, opacity: 0.55, roughness: 1, depthWrite: false });
    const wake = new Mesh(new PlaneGeometry(40, 700), wakeM); wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.25, L / 2 + 350); this.group.add(wake);
    this.group.traverse((o) => { (o as Mesh).castShadow = true; (o as Mesh).receiveShadow = true; });
    this.group.position.set(CARRIER.x, 0, CARRIER.z);
    this.group.rotation.y = -CARRIER.heading;
    this.group.name = 'ship';
  }
}
