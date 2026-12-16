import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { PlayerKinematicState } from '../gameplay/GameplayTypes';
import { TeamTacticalSnapshot } from './AITypes';

/**
 * Debug-only 3D tactical overlay visualizing:
 * - Formation anchor rings on the turf (blue = home, amber = away)
 * - Pressing assignment lines (amber)
 * - Passing-lane occlusion rays (emerald = clear, red = occluded)
 * - Goalkeeper predicted intercept markers (cyan)
 *
 * All GPU resources register with ResourceTracker for zero-leak disposal.
 */
export class TacticalDebugOverlay {
  public readonly root = new THREE.Group();
  private enabled = false;

  private readonly anchorRings: THREE.Mesh[] = [];
  private readonly homeRingMat: THREE.MeshBasicMaterial;
  private readonly awayRingMat: THREE.MeshBasicMaterial;
  private readonly pressLines: THREE.LineSegments;
  private readonly passLinesOpen: THREE.LineSegments;
  private readonly passLinesBlocked: THREE.LineSegments;
  private readonly gkMarkers: THREE.Mesh[] = [];

  constructor(maxPlayers: number, tracker: ResourceTracker) {
    this.root.name = 'TacticalDebugOverlay';
    this.root.visible = false;

    const ringGeo = tracker.track(new THREE.RingGeometry(0.42, 0.56, 20));
    ringGeo.rotateX(-Math.PI / 2);

    this.homeRingMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    this.awayRingMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );

    for (let i = 0; i < maxPlayers; i++) {
      const ring = new THREE.Mesh(ringGeo, this.homeRingMat);
      ring.position.y = 0.025;
      ring.visible = false;
      this.anchorRings.push(ring);
      this.root.add(ring);
    }

    this.pressLines = this.createDynamicLineSegments(16, 0xf59e0b, tracker);
    this.passLinesOpen = this.createDynamicLineSegments(16, 0x22c55e, tracker);
    this.passLinesBlocked = this.createDynamicLineSegments(16, 0xef4444, tracker);
    this.root.add(this.pressLines, this.passLinesOpen, this.passLinesBlocked);

    const gkGeo = tracker.track(new THREE.RingGeometry(0.28, 0.44, 18));
    gkGeo.rotateX(-Math.PI / 2);
    const gkMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(gkGeo, gkMat);
      m.position.y = 0.035;
      m.visible = false;
      this.gkMarkers.push(m);
      this.root.add(m);
    }
  }

  private createDynamicLineSegments(
    maxSegments: number,
    color: number,
    tracker: ResourceTracker
  ): THREE.LineSegments {
    const geo = tracker.track(new THREE.BufferGeometry());
    const arr = new Float32Array(maxSegments * 2 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    geo.setDrawRange(0, 0);
    const mat = tracker.track(
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    return lines;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.root.visible = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public update(
    snapshots: readonly TeamTacticalSnapshot[],
    playersById: Map<string, PlayerKinematicState>,
    ballPos: THREE.Vector3,
    gkIntercepts: readonly (THREE.Vector3 | null)[]
  ): void {
    if (!this.enabled) return;

    let ringIdx = 0;
    const pressVerts: number[] = [];
    const openPassVerts: number[] = [];
    const blockedPassVerts: number[] = [];

    for (const snap of snapshots) {
      for (const assign of snap.assignments.values()) {
        if (ringIdx < this.anchorRings.length) {
          const ring = this.anchorRings[ringIdx++]!;
          ring.material = assign.teamId === 'home' ? this.homeRingMat : this.awayRingMat;
          ring.position.set(assign.anchorPos.x, 0.025, assign.anchorPos.z);
          ring.visible = true;
        }

        const p = playersById.get(assign.playerId);
        if (!p) continue;

        if (assign.task === 'press') {
          pressVerts.push(p.position.x, 0.06, p.position.z, ballPos.x, 0.06, ballPos.z);
        }

        if (assign.task === 'carry' && assign.passOption) {
          const opt = assign.passOption;
          const target = opt.clearance >= 0.45 ? openPassVerts : blockedPassVerts;
          target.push(p.position.x, 0.07, p.position.z, opt.aimPoint.x, 0.07, opt.aimPoint.z);
        }
      }
    }

    for (let i = ringIdx; i < this.anchorRings.length; i++) {
      this.anchorRings[i]!.visible = false;
    }

    this.writeSegments(this.pressLines, pressVerts);
    this.writeSegments(this.passLinesOpen, openPassVerts);
    this.writeSegments(this.passLinesBlocked, blockedPassVerts);

    for (let i = 0; i < this.gkMarkers.length; i++) {
      const m = this.gkMarkers[i]!;
      const pt = gkIntercepts[i] ?? null;
      if (pt) {
        m.position.set(pt.x, 0.035, pt.z);
        m.visible = true;
      } else {
        m.visible = false;
      }
    }
  }

  private writeSegments(lines: THREE.LineSegments, verts: number[]): void {
    const attr = lines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const count = Math.min(verts.length, arr.length);
    for (let i = 0; i < count; i++) {
      arr[i] = verts[i]!;
    }
    lines.geometry.setDrawRange(0, Math.floor(count / 3));
    attr.needsUpdate = true;
  }
}
