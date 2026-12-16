import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { SetPieceKind } from './MatchTypes';

/**
 * Minimalist ground-projected markers for kickoffs and set pieces:
 * - Pulsing regulation ball-spot ring (emerald for home, amber for away)
 * - Dashed minimum-distance arc (e.g. kickoff center circle or free-kick wall radius)
 */
export class SetPieceMarkers {
  public readonly root = new THREE.Group();
  private readonly spotRing: THREE.Mesh;
  private readonly spotMat: THREE.MeshBasicMaterial;
  private readonly wallArc: THREE.LineLoop;
  private readonly wallMat: THREE.LineBasicMaterial;
  private visible = false;

  constructor(tracker: ResourceTracker) {
    this.root.name = 'SetPieceMarkers';
    this.root.visible = false;

    const spotGeo = tracker.track(new THREE.RingGeometry(0.24, 0.36, 36));
    spotGeo.rotateX(-Math.PI / 2);
    this.spotMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.spotRing = new THREE.Mesh(spotGeo, this.spotMat);
    this.spotRing.position.y = 0.022;
    this.root.add(this.spotRing);

    const segs = 48;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0.024, Math.sin(a)));
    }
    const arcGeo = tracker.track(new THREE.BufferGeometry().setFromPoints(pts));
    this.wallMat = tracker.track(
      new THREE.LineBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    this.wallArc = new THREE.LineLoop(arcGeo, this.wallMat);
    this.root.add(this.wallArc);
  }

  public show(
    spot: THREE.Vector3,
    kind: SetPieceKind,
    awardedTo: 'home' | 'away',
    minDistanceM: number,
    elapsedSec: number
  ): void {
    this.visible = true;
    this.root.visible = true;
    this.root.position.set(spot.x, 0, spot.z);

    const pulse = 1 + Math.sin(elapsedSec * 5.2) * 0.1;
    this.spotRing.scale.set(pulse, 1, pulse);

    const color = awardedTo === 'home' ? 0x22c55e : 0xf59e0b;
    this.spotMat.color.setHex(color);
    this.wallMat.color.setHex(awardedTo === 'home' ? 0x6ee7b7 : 0xfcd34d);

    const showArc = (kind === 'free_kick' || kind === 'kickoff' || kind === 'penalty_kick') && minDistanceM > 1;
    this.wallArc.visible = showArc;
    if (showArc) {
      this.wallArc.scale.set(minDistanceM, 1, minDistanceM);
    }
  }

  public hide(): void {
    if (!this.visible) return;
    this.visible = false;
    this.root.visible = false;
  }

  public isVisible(): boolean {
    return this.visible;
  }
}
