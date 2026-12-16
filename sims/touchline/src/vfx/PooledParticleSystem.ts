import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { ParticleKind, ParticlePoolStats } from './VFXTypes';

const KIND_GRASS = 0;
const KIND_WATER = 1;
const KIND_DUST = 2;
const KIND_CONFETTI = 3;

const KIND_TO_INT: Record<ParticleKind, number> = {
  grass_divot: KIND_GRASS,
  water_splash: KIND_WATER,
  street_dust: KIND_DUST,
  confetti: KIND_CONFETTI,
};

/**
 * Zero-allocation-per-frame GPU-instanced particle pool for TOUCHLINE.:
 * - Pre-allocates Float32Array physics state + InstancedMesh buffers at construction time
 * - Supports restrained grass divots, wet-pitch water splashes, street dust, and trophy confetti
 * - Never allocates heap objects inside emitBurst() or update()
 */
export class PooledParticleSystem {
  public readonly mesh: THREE.InstancedMesh;
  public readonly capacity: number;

  private readonly posX: Float32Array;
  private readonly posY: Float32Array;
  private readonly posZ: Float32Array;
  private readonly velX: Float32Array;
  private readonly velY: Float32Array;
  private readonly velZ: Float32Array;
  private readonly rotX: Float32Array;
  private readonly rotY: Float32Array;
  private readonly rotZ: Float32Array;
  private readonly rotSpd: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly baseScale: Float32Array;
  private readonly kindArr: Uint8Array;

  private activeCount = 0;
  private totalEmitted = 0;
  private cursor = 0;
  private rngState = 0x2f6e2b1;

  // Reusable scratch objects (zero per-frame heap allocation)
  private readonly dummy = new THREE.Object3D();
  private readonly scratchColor = new THREE.Color();

  constructor(capacity: number, tracker: ResourceTracker) {
    this.capacity = Math.max(64, capacity);

    this.posX = new Float32Array(this.capacity);
    this.posY = new Float32Array(this.capacity);
    this.posZ = new Float32Array(this.capacity);
    this.velX = new Float32Array(this.capacity);
    this.velY = new Float32Array(this.capacity);
    this.velZ = new Float32Array(this.capacity);
    this.rotX = new Float32Array(this.capacity);
    this.rotY = new Float32Array(this.capacity);
    this.rotZ = new Float32Array(this.capacity);
    this.rotSpd = new Float32Array(this.capacity);
    this.life = new Float32Array(this.capacity);
    this.maxLife = new Float32Array(this.capacity);
    this.baseScale = new Float32Array(this.capacity);
    this.kindArr = new Uint8Array(this.capacity);

    // Compact faceted chip/quad geometry suitable for turf divots, droplets, dust & confetti
    const geo = tracker.track(new THREE.BoxGeometry(0.1, 0.035, 0.14));
    const mat = tracker.track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.05,
      })
    );

    this.mesh = new THREE.InstancedMesh(geo, mat, this.capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;

    // Initialize all instances hidden at zero scale
    this.dummy.position.set(0, -50, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.scratchColor.setHex(0xffffff);
    for (let i = 0; i < this.capacity; i++) {
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.scratchColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  private nextRand(): number {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x;
    return (x >>> 0) / 0xffffffff;
  }

  /**
   * Emits a pooled particle burst with zero heap allocations.
   */
  public emitBurst(
    kind: ParticleKind,
    x: number,
    y: number,
    z: number,
    count: number,
    dirX = 0,
    dirZ = 0
  ): void {
    const kInt = KIND_TO_INT[kind];
    const n = Math.min(count, this.capacity);

    for (let j = 0; j < n; j++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = this.nextRand() * Math.PI * 2;
      const spread = 0.4 + this.nextRand() * 1.8;

      this.posX[idx] = x + (this.nextRand() - 0.5) * 0.35;
      this.posY[idx] = Math.max(0.03, y + this.nextRand() * 0.14);
      this.posZ[idx] = z + (this.nextRand() - 0.5) * 0.35;

      if (kInt === KIND_GRASS) {
        this.velX[idx] = dirX * 1.4 + Math.cos(angle) * spread;
        this.velY[idx] = 1.6 + this.nextRand() * 2.4;
        this.velZ[idx] = dirZ * 1.4 + Math.sin(angle) * spread;
        this.maxLife[idx] = 0.48 + this.nextRand() * 0.32;
        this.baseScale[idx] = 0.75 + this.nextRand() * 0.65;
        this.scratchColor.setHex(this.nextRand() > 0.35 ? 0x3b7a38 : 0x564631);
      } else if (kInt === KIND_WATER) {
        this.velX[idx] = dirX * 1.6 + Math.cos(angle) * (spread * 1.25);
        this.velY[idx] = 1.8 + this.nextRand() * 2.6;
        this.velZ[idx] = dirZ * 1.6 + Math.sin(angle) * (spread * 1.25);
        this.maxLife[idx] = 0.36 + this.nextRand() * 0.24;
        this.baseScale[idx] = 0.55 + this.nextRand() * 0.45;
        this.scratchColor.setHex(this.nextRand() > 0.4 ? 0xbbe6ff : 0xe8f6ff);
      } else if (kInt === KIND_DUST) {
        this.velX[idx] = dirX * 0.8 + Math.cos(angle) * (spread * 0.85);
        this.velY[idx] = 0.65 + this.nextRand() * 1.1;
        this.velZ[idx] = dirZ * 0.8 + Math.sin(angle) * (spread * 0.85);
        this.maxLife[idx] = 0.55 + this.nextRand() * 0.35;
        this.baseScale[idx] = 1.0 + this.nextRand() * 0.85;
        this.scratchColor.setHex(this.nextRand() > 0.5 ? 0xb7afa3 : 0xd0c8bc);
      } else {
        // Confetti for trophy/match celebrations
        this.velX[idx] = Math.cos(angle) * (1.2 + this.nextRand() * 3.4);
        this.velY[idx] = 4.5 + this.nextRand() * 4.5;
        this.velZ[idx] = Math.sin(angle) * (1.2 + this.nextRand() * 3.4);
        this.maxLife[idx] = 1.9 + this.nextRand() * 1.3;
        this.baseScale[idx] = 1.15 + this.nextRand() * 0.6;
        const r = this.nextRand();
        const hex = r < 0.25 ? 0x22c55e : r < 0.5 ? 0xf59e0b : r < 0.75 ? 0xf4f6f8 : 0x38bdf8;
        this.scratchColor.setHex(hex);
      }

      this.life[idx] = this.maxLife[idx]!;
      this.rotX[idx] = this.nextRand() * Math.PI;
      this.rotY[idx] = this.nextRand() * Math.PI;
      this.rotZ[idx] = this.nextRand() * Math.PI;
      this.rotSpd[idx] = (this.nextRand() - 0.5) * 11;
      this.kindArr[idx] = kInt;
      this.mesh.setColorAt(idx, this.scratchColor);
      this.totalEmitted++;
    }

    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public update(dt: number): void {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    let active = 0;

    for (let i = 0; i < this.capacity; i++) {
      const rem = this.life[i]!;
      if (rem <= 0) {
        continue;
      }

      const nextLife = rem - safeDt;
      this.life[i] = nextLife;
      if (nextLife <= 0) {
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      const kInt = this.kindArr[i]!;
      const grav = kInt === KIND_CONFETTI ? -2.2 : kInt === KIND_DUST ? -1.4 : -9.81;
      const drag = kInt === KIND_CONFETTI ? 0.94 : kInt === KIND_DUST ? 0.92 : 0.985;

      this.velX[i] = this.velX[i]! * drag;
      this.velY[i] = this.velY[i]! + grav * safeDt;
      this.velZ[i] = this.velZ[i]! * drag;

      let ny = this.posY[i]! + this.velY[i]! * safeDt;
      if (ny < 0.02) {
        ny = 0.02;
        this.velY[i] = Math.abs(this.velY[i]!) * 0.25;
        this.velX[i] = this.velX[i]! * 0.6;
        this.velZ[i] = this.velZ[i]! * 0.6;
      }

      this.posX[i] = this.posX[i]! + this.velX[i]! * safeDt;
      this.posY[i] = ny;
      this.posZ[i] = this.posZ[i]! + this.velZ[i]! * safeDt;

      const spin = this.rotSpd[i]! * safeDt;
      this.rotX[i] = this.rotX[i]! + spin;
      this.rotY[i] = this.rotY[i]! + spin * 0.7;

      const t = nextLife / Math.max(0.01, this.maxLife[i]!);
      const s = this.baseScale[i]! * Math.min(1, t * 2.2);

      this.dummy.position.set(this.posX[i]!, this.posY[i]!, this.posZ[i]!);
      this.dummy.rotation.set(this.rotX[i]!, this.rotY[i]!, this.rotZ[i]!);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      active++;
    }

    this.activeCount = active;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public getStats(): ParticlePoolStats {
    return {
      capacity: this.capacity,
      activeCount: this.activeCount,
      totalEmitted: this.totalEmitted,
      heapAllocationsPerUpdate: 0,
    };
  }
}
