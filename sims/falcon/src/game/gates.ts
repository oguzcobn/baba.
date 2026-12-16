import { Color, Group, Mesh, MeshStandardMaterial, TorusGeometry, Vector3 } from 'three';

export interface GateDef { x: number; y: number; z: number; heading: number; radius?: number }

/**
 * Ring checkpoints. A gate is passed when the aircraft's path segment of this frame crosses the
 * gate plane inside the ring radius (robust at any speed / frame rate).
 */
export class Gates {
  readonly group = new Group();
  private meshes: Mesh[] = [];
  private mats = { next: mk('#ffb21e', 2.2), later: mk('#3fd0ff', 0.9), done: mk('#4dff7a', 0.6) };
  next = 0;
  constructor(readonly defs: GateDef[]) {
    for (const d of defs) {
      const r = d.radius ?? 45;
      const m = new Mesh(new TorusGeometry(r, Math.max(1.2, r * 0.035), 8, 48), this.mats.later);
      m.position.set(d.x, d.y, d.z);
      m.rotation.y = -d.heading; // torus faces ±Z by default: the gate normal follows the heading
      this.group.add(m); this.meshes.push(m);
    }
    this.refresh();
  }
  get done(): boolean { return this.next >= this.defs.length; }
  get current(): GateDef | null { return this.defs[this.next] ?? null; }
  private refresh(): void { this.meshes.forEach((m, i) => { m.material = i < this.next ? this.mats.done : i === this.next ? this.mats.next : this.mats.later; m.visible = i >= this.next - 1; }); }

  /** Test the segment a→b (world). Returns 1 when the next gate was flown through, -1 when it was missed (passed its plane outside the ring), 0 otherwise. */
  check(a: Vector3, b: Vector3): number {
    const d = this.current; if (!d) return 0;
    const n = new Vector3(Math.sin(d.heading), 0, -Math.cos(d.heading));
    const c = new Vector3(d.x, d.y, d.z);
    const da = a.clone().sub(c).dot(n), db = b.clone().sub(c).dot(n);
    if (da < 0 && db >= 0) {
      const t = da / (da - db);
      const p = a.clone().lerp(b, t);
      const off = p.distanceTo(c);
      if (off <= (d.radius ?? 45)) { this.next++; this.refresh(); return 1; }
      if (off < 400) { this.next++; this.refresh(); return -1; }
    }
    return 0;
  }
  dispose(): void { this.group.removeFromParent(); this.meshes.forEach((m) => m.geometry.dispose()); }
}

function mk(c: string, e: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: new Color(c), emissive: new Color(c), emissiveIntensity: e, roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.85 });
}
