import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';

/**
 * Restrained translucent motion ribbon for powerful strikes (> 20 m/s, full subtle highlight > 26 m/s).
 * Uses a pre-allocated vertex ring buffer so update() performs zero heap allocations.
 */
export class ShotTrailRibbon {
  public readonly mesh: THREE.Mesh;

  private readonly maxPoints: number;
  private readonly speedThresholdMps: number;
  private readonly pointsX: Float32Array;
  private readonly pointsY: Float32Array;
  private readonly pointsZ: Float32Array;
  private readonly positions: Float32Array;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;

  private count = 0;
  private activeOpacity = 0;
  private visibleActive = false;

  constructor(tracker: ResourceTracker, maxPoints = 18, speedThresholdMps = 20) {
    this.maxPoints = Math.max(6, maxPoints);
    this.speedThresholdMps = speedThresholdMps;

    this.pointsX = new Float32Array(this.maxPoints);
    this.pointsY = new Float32Array(this.maxPoints);
    this.pointsZ = new Float32Array(this.maxPoints);

    // 2 vertices per sample point -> triangle strip indexed
    this.positions = new Float32Array(this.maxPoints * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < this.maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geo = tracker.track(new THREE.BufferGeometry());
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setIndex(indices);

    this.mat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0xe6f9ef,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }

  public clear(): void {
    this.count = 0;
    this.activeOpacity = 0;
    this.visibleActive = false;
    this.mat.opacity = 0;
    this.mesh.visible = false;
  }

  public update(dt: number, ballPos: THREE.Vector3, ballSpeedMps: number): void {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    const isPowerShot = ballSpeedMps >= this.speedThresholdMps;

    if (isPowerShot) {
      // Shift ring right by 1 without allocations
      const limit = Math.min(this.count, this.maxPoints - 1);
      for (let i = limit; i > 0; i--) {
        this.pointsX[i] = this.pointsX[i - 1]!;
        this.pointsY[i] = this.pointsY[i - 1]!;
        this.pointsZ[i] = this.pointsZ[i - 1]!;
      }
      this.pointsX[0] = ballPos.x;
      this.pointsY[0] = ballPos.y;
      this.pointsZ[0] = ballPos.z;
      if (this.count < this.maxPoints) this.count++;

      const intensity = Math.min(1, (ballSpeedMps - this.speedThresholdMps) / 10);
      const targetOpacity = 0.14 + intensity * 0.24; // restrained max 0.38
      this.activeOpacity += (targetOpacity - this.activeOpacity) * Math.min(1, safeDt * 18);
    } else {
      this.activeOpacity = Math.max(0, this.activeOpacity - safeDt * 1.4);
      if (this.activeOpacity <= 0.01) {
        this.clear();
        return;
      }
    }

    if (this.count < 2) {
      this.mesh.visible = false;
      this.visibleActive = false;
      return;
    }

    // Build tapered vertical/lateral ribbon around the ball path
    for (let i = 0; i < this.maxPoints; i++) {
      const idx = Math.min(i, this.count - 1);
      const taper = (1 - i / Math.max(1, this.count - 1)) * 0.09;
      const px = this.pointsX[idx]!;
      const py = this.pointsY[idx]!;
      const pz = this.pointsZ[idx]!;

      const vOffset = i * 6;
      this.positions[vOffset] = px;
      this.positions[vOffset + 1] = py + taper;
      this.positions[vOffset + 2] = pz;

      this.positions[vOffset + 3] = px;
      this.positions[vOffset + 4] = Math.max(0.03, py - taper);
      this.positions[vOffset + 5] = pz;
    }

    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.mat.opacity = this.activeOpacity;
    this.mesh.visible = true;
    this.visibleActive = true;
  }

  public isActive(): boolean {
    return this.visibleActive;
  }

  public getOpacity(): number {
    return this.activeOpacity;
  }
}
