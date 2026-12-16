import * as THREE from 'three';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { ResourceTracker } from '../core/ResourceTracker';

interface NetSpring {
  a: number;
  b: number;
  restLen: number;
}

export interface NetCollisionResult {
  hit: boolean;
  panel: 'back' | 'top' | 'left' | 'right' | null;
  impactSpeed: number;
}

/**
 * Real-time spring-damper cloth simulation for one regulation goal net (West or East).
 * Packs all 4 net panels (back, top, left, right) into a single dynamic BufferGeometry
 * (1 draw call per goal) so shots into the net billow and absorb ball energy naturally.
 */
export class GoalNetClothSim {
  public readonly side: -1 | 1;
  public readonly mesh: THREE.Mesh;
  public readonly geometry: THREE.BufferGeometry;

  private readonly goalX: number;
  private readonly halfW: number;
  private readonly height: number;
  private readonly depth: number;

  private readonly restPos: Float32Array;
  private readonly currPos: Float32Array;
  private readonly vel: Float32Array;
  private readonly pinned: Uint8Array;
  private readonly springs: NetSpring[] = [];
  private readonly vertexCount: number;
  private maxDisplacement = 0;

  constructor(
    dims: PitchDimensions,
    side: -1 | 1,
    material: THREE.Material,
    tracker: ResourceTracker
  ) {
    this.side = side;
    this.goalX = side * (dims.playLength / 2);
    this.halfW = dims.goalWidth / 2;
    this.height = dims.goalHeight;
    this.depth = dims.goalDepth;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const pinnedList: number[] = [];
    const springs: NetSpring[] = [];

    const addPanel = (
      cols: number,
      rows: number,
      uRepeat: number,
      vRepeat: number,
      pointAt: (u: number, v: number) => [number, number, number],
      isPinned: (c: number, r: number) => boolean
    ) => {
      const base = positions.length / 3;
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const [x, y, z] = pointAt(u, v);
          positions.push(x, y, z);
          uvs.push(u * uRepeat, v * vRepeat);
          pinnedList.push(isPinned(c, r) ? 1 : 0);
        }
      }

      const stride = cols + 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i00 = base + r * stride + c;
          const i10 = i00 + 1;
          const i01 = i00 + stride;
          const i11 = i01 + 1;
          indices.push(i00, i10, i11, i00, i11, i01);
        }
      }

      const addSpring = (a: number, b: number) => {
        const ax = positions[a * 3]!;
        const ay = positions[a * 3 + 1]!;
        const az = positions[a * 3 + 2]!;
        const bx = positions[b * 3]!;
        const by = positions[b * 3 + 1]!;
        const bz = positions[b * 3 + 2]!;
        springs.push({ a, b, restLen: Math.hypot(bx - ax, by - ay, bz - az) });
      };

      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c <= cols; c++) {
          const idx = base + r * stride + c;
          if (c < cols) addSpring(idx, idx + 1);
          if (r < rows) addSpring(idx, idx + stride);
        }
      }
    };

    const dir = side;
    const backTopX = this.goalX + dir * (this.depth * 0.72);
    const backBotX = this.goalX + dir * (this.depth * 0.96);

    // 1. Back panel (slopes slightly from top stanchion down to back ground bar)
    addPanel(
      10,
      6,
      1.6,
      1.0,
      (u, v) => {
        const z = -this.halfW + u * this.halfW * 2;
        const y = v * this.height;
        const x = THREE.MathUtils.lerp(backBotX, backTopX, v);
        return [x, y, z];
      },
      (c, r) => r === 0 || r === 6 || c === 0 || c === 10
    );

    // 2. Top roof panel
    addPanel(
      10,
      4,
      1.6,
      0.6,
      (u, v) => {
        const z = -this.halfW + u * this.halfW * 2;
        const x = THREE.MathUtils.lerp(this.goalX, backTopX, v);
        return [x, this.height - 0.01, z];
      },
      (c, r) => r === 0 || r === 4 || c === 0 || c === 10
    );

    // 3. Left side panel (z = -halfW)
    addPanel(
      5,
      6,
      0.8,
      1.0,
      (u, v) => {
        const backX = THREE.MathUtils.lerp(backBotX, backTopX, v);
        const x = THREE.MathUtils.lerp(this.goalX, backX, u);
        const y = v * this.height;
        return [x, y, -this.halfW];
      },
      (c, r) => c === 0 || c === 5 || r === 0 || r === 6
    );

    // 4. Right side panel (z = +halfW)
    addPanel(
      5,
      6,
      0.8,
      1.0,
      (u, v) => {
        const backX = THREE.MathUtils.lerp(backBotX, backTopX, v);
        const x = THREE.MathUtils.lerp(this.goalX, backX, u);
        const y = v * this.height;
        return [x, y, this.halfW];
      },
      (c, r) => c === 0 || c === 5 || r === 0 || r === 6
    );

    this.vertexCount = positions.length / 3;
    this.restPos = new Float32Array(positions);
    this.currPos = new Float32Array(positions);
    this.vel = new Float32Array(positions.length);
    this.pinned = new Uint8Array(pinnedList);
    this.springs = springs;

    this.geometry = tracker.track(new THREE.BufferGeometry());
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.currPos, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
    this.geometry.setIndex(indices);
    this.geometry.computeVertexNormals();

    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.name = side === -1 ? 'WestGoalNetDynamic' : 'EastGoalNetDynamic';
    this.mesh.frustumCulled = false;
  }

  /**
   * Checks ball interaction with the goal pocket net panels, absorbs ball kinetic energy,
   * and injects a localized impulse into the cloth vertices to produce a realistic net ripple.
   */
  public collideBall(
    ballPos: THREE.Vector3,
    ballVel: THREE.Vector3,
    ballRadius: number
  ): NetCollisionResult {
    const dir = this.side;
    const relX = (ballPos.x - this.goalX) * dir; // > 0 means inside goal depth
    if (relX < -ballRadius || relX > this.depth + 0.6) {
      return { hit: false, panel: null, impactSpeed: 0 };
    }
    if (Math.abs(ballPos.z) > this.halfW + 0.5 || ballPos.y > this.height + 0.5) {
      return { hit: false, panel: null, impactSpeed: 0 };
    }

    let hit = false;
    let panel: 'back' | 'top' | 'left' | 'right' | null = null;
    let impactSpeed = 0;

    // Back net plane x_limit slopes from depth*0.96 at ground to depth*0.72 at crossbar
    const yFrac = THREE.MathUtils.clamp(ballPos.y / this.height, 0, 1);
    const backLimit = THREE.MathUtils.lerp(this.depth * 0.94, this.depth * 0.72, yFrac);

    if (relX > 0 && Math.abs(ballPos.z) <= this.halfW + ballRadius && ballPos.y <= this.height + ballRadius) {
      // Back net containment
      if (relX + ballRadius > backLimit) {
        const inwardSpeed = ballVel.x * dir;
        if (inwardSpeed > 0) {
          impactSpeed = Math.max(impactSpeed, inwardSpeed);
          this.injectNetImpulse(ballPos, ballVel.x * 0.65, ballVel.y * 0.35, ballVel.z * 0.35);
          // Damped elastic catch inside net
          ballVel.x = -dir * Math.min(2.2, inwardSpeed * 0.18);
          ballVel.y *= 0.45;
          ballVel.z *= 0.55;
        }
        ballPos.x = this.goalX + dir * (backLimit - ballRadius);
        hit = true;
        panel = 'back';
      }

      // Top net containment
      if (relX > 0.08 && ballPos.y + ballRadius > this.height - 0.02) {
        if (ballVel.y > 0) {
          impactSpeed = Math.max(impactSpeed, ballVel.y);
          this.injectNetImpulse(ballPos, ballVel.x * 0.25, ballVel.y * 0.6, ballVel.z * 0.25);
          ballVel.y = -ballVel.y * 0.22;
          ballVel.x *= 0.65;
          ballVel.z *= 0.65;
        }
        ballPos.y = this.height - 0.02 - ballRadius;
        hit = true;
        panel = panel ?? 'top';
      }

      // Left / Right side net containment
      if (relX > 0.08 && Math.abs(ballPos.z) + ballRadius > this.halfW) {
        const zSign = Math.sign(ballPos.z) || 1;
        const outSpeed = ballVel.z * zSign;
        if (outSpeed > 0) {
          impactSpeed = Math.max(impactSpeed, outSpeed);
          this.injectNetImpulse(ballPos, ballVel.x * 0.25, ballVel.y * 0.25, ballVel.z * 0.6);
          ballVel.z = -zSign * Math.min(1.8, outSpeed * 0.2);
          ballVel.x *= 0.65;
        }
        ballPos.z = zSign * (this.halfW - ballRadius);
        hit = true;
        panel = panel ?? (zSign < 0 ? 'left' : 'right');
      }
    }

    return { hit, panel, impactSpeed };
  }

  /**
   * Injects a localized Gaussian velocity impulse into cloth vertices near the ball impact point.
   */
  public injectNetImpulse(worldPos: THREE.Vector3, vx: number, vy: number, vz: number): void {
    const influenceRadius = 1.15;
    const r2 = influenceRadius * influenceRadius;
    for (let i = 0; i < this.vertexCount; i++) {
      if (this.pinned[i]) continue;
      const ix = i * 3;
      const dx = this.currPos[ix]! - worldPos.x;
      const dy = this.currPos[ix + 1]! - worldPos.y;
      const dz = this.currPos[ix + 2]! - worldPos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < r2) {
        const w = Math.exp(-d2 / (0.45 * 0.45));
        this.vel[ix] = this.vel[ix]! + vx * w;
        this.vel[ix + 1] = this.vel[ix + 1]! + vy * w;
        this.vel[ix + 2] = this.vel[ix + 2]! + vz * w;
      }
    }
  }

  /**
   * Steps spring-damper cloth dynamics and updates vertex positions for rendering.
   */
  public step(dt: number): void {
    const clampedDt = Math.min(dt, 1 / 60);
    const stiffness = 95.0;
    const restTether = 28.0;
    const damping = Math.exp(-6.2 * clampedDt);
    const maxStretch = 0.55;

    // 1. Structural spring forces
    for (let s = 0; s < this.springs.length; s++) {
      const sp = this.springs[s]!;
      const ia = sp.a * 3;
      const ib = sp.b * 3;
      const dx = this.currPos[ib]! - this.currPos[ia]!;
      const dy = this.currPos[ib + 1]! - this.currPos[ia + 1]!;
      const dz = this.currPos[ib + 2]! - this.currPos[ia + 2]!;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1e-6) continue;
      const diff = (dist - sp.restLen) / dist;
      const fx = dx * diff * stiffness * clampedDt;
      const fy = dy * diff * stiffness * clampedDt;
      const fz = dz * diff * stiffness * clampedDt;

      if (!this.pinned[sp.a]) {
        this.vel[ia] = this.vel[ia]! + fx;
        this.vel[ia + 1] = this.vel[ia + 1]! + fy;
        this.vel[ia + 2] = this.vel[ia + 2]! + fz;
      }
      if (!this.pinned[sp.b]) {
        this.vel[ib] = this.vel[ib]! - fx;
        this.vel[ib + 1] = this.vel[ib + 1]! - fy;
        this.vel[ib + 2] = this.vel[ib + 2]! - fz;
      }
    }

    // 2. Rest-shape tether, damping, integration & stretch clamp
    let peakDisp = 0;
    for (let i = 0; i < this.vertexCount; i++) {
      if (this.pinned[i]) continue;
      const ix = i * 3;
      const rx = this.restPos[ix]! - this.currPos[ix]!;
      const ry = this.restPos[ix + 1]! - this.currPos[ix + 1]!;
      const rz = this.restPos[ix + 2]! - this.currPos[ix + 2]!;

      let vx = (this.vel[ix]! + rx * restTether * clampedDt) * damping;
      let vy = (this.vel[ix + 1]! + ry * restTether * clampedDt) * damping;
      let vz = (this.vel[ix + 2]! + rz * restTether * clampedDt) * damping;

      let nx = this.currPos[ix]! + vx * clampedDt;
      let ny = this.currPos[ix + 1]! + vy * clampedDt;
      let nz = this.currPos[ix + 2]! + vz * clampedDt;

      // Clamp displacement from rest so net never explodes
      const ox = nx - this.restPos[ix]!;
      const oy = ny - this.restPos[ix + 1]!;
      const oz = nz - this.restPos[ix + 2]!;
      const disp = Math.hypot(ox, oy, oz);
      if (disp > maxStretch) {
        const scale = maxStretch / disp;
        nx = this.restPos[ix]! + ox * scale;
        ny = this.restPos[ix + 1]! + oy * scale;
        nz = this.restPos[ix + 2]! + oz * scale;
        vx *= 0.5;
        vy *= 0.5;
        vz *= 0.5;
      }
      if (disp > peakDisp) peakDisp = disp;

      this.vel[ix] = vx;
      this.vel[ix + 1] = vy;
      this.vel[ix + 2] = vz;
      this.currPos[ix] = nx;
      this.currPos[ix + 1] = ny;
      this.currPos[ix + 2] = nz;
    }

    this.maxDisplacement = peakDisp;
    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
  }

  public getMaxDisplacement(): number {
    return this.maxDisplacement;
  }

  public reset(): void {
    this.currPos.set(this.restPos);
    this.vel.fill(0);
    this.maxDisplacement = 0;
    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
  }
}
