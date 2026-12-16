import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';

/**
 * Minimalist Apple Arcade-inspired ground-projected tactical indicators:
 * - Active player foot ring
 * - Directional aim & shot-power arc
 * - Assisted pass-target teammate reticle
 * Fully toggleable and tracked by ResourceTracker for leak-free disposal.
 */
export class GroundIndicators {
  public readonly root = new THREE.Group();
  private readonly carrierRing: THREE.Mesh;
  private readonly aimChevron: THREE.Mesh;
  private readonly powerArcMesh: THREE.Mesh;
  private readonly passReticle: THREE.Mesh;
  private enabled = true;

  constructor(tracker: ResourceTracker) {
    this.root.name = 'GroundIndicators';

    // 1. Subtle active carrier ring
    const ringGeo = tracker.track(new THREE.RingGeometry(0.46, 0.56, 36));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    this.carrierRing = new THREE.Mesh(ringGeo, ringMat);
    this.carrierRing.position.y = 0.014;
    this.root.add(this.carrierRing);

    // 2. Directional aim chevron projected ahead of carrier
    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(0, 0.34);
    chevronShape.lineTo(0.22, -0.06);
    chevronShape.lineTo(0.11, -0.06);
    chevronShape.lineTo(0, 0.14);
    chevronShape.lineTo(-0.11, -0.06);
    chevronShape.lineTo(-0.22, -0.06);
    chevronShape.closePath();

    const chevronGeo = tracker.track(new THREE.ShapeGeometry(chevronShape));
    chevronGeo.rotateX(-Math.PI / 2);
    const chevronMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0xf4f6f8,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.aimChevron = new THREE.Mesh(chevronGeo, chevronMat);
    this.aimChevron.position.y = 0.016;
    this.root.add(this.aimChevron);

    // 3. Shot/pass power fill arc around carrier feet
    const powerGeo = tracker.track(new THREE.RingGeometry(0.60, 0.72, 24, 1, -Math.PI * 0.35, Math.PI * 0.7));
    powerGeo.rotateX(-Math.PI / 2);
    const powerMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.powerArcMesh = new THREE.Mesh(powerGeo, powerMat);
    this.powerArcMesh.position.y = 0.015;
    this.root.add(this.powerArcMesh);

    // 4. Assisted teammate pass-target reticle
    const reticleGeo = tracker.track(new THREE.RingGeometry(0.42, 0.50, 28));
    reticleGeo.rotateX(-Math.PI / 2);
    const reticleMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0xfcd34d,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    this.passReticle = new THREE.Mesh(reticleGeo, reticleMat);
    this.passReticle.position.y = 0.014;
    this.passReticle.visible = false;
    this.root.add(this.passReticle);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.root.visible = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public update(params: {
    carrierPos: THREE.Vector3 | null;
    aimYawRad: number;
    powerCharge: number;
    passTargetPos: THREE.Vector3 | null;
    elapsedSec: number;
  }): void {
    if (!this.enabled || !params.carrierPos) {
      this.carrierRing.visible = false;
      this.aimChevron.visible = false;
      this.powerArcMesh.visible = false;
      this.passReticle.visible = false;
      return;
    }

    this.carrierRing.visible = true;
    this.carrierRing.position.set(params.carrierPos.x, 0.014, params.carrierPos.z);

    this.aimChevron.visible = true;
    const dist = 0.85 + params.powerCharge * 0.45;
    this.aimChevron.position.set(
      params.carrierPos.x + Math.sin(params.aimYawRad) * dist,
      0.016,
      params.carrierPos.z + Math.cos(params.aimYawRad) * dist
    );
    this.aimChevron.rotation.y = params.aimYawRad;

    const pMat = this.powerArcMesh.material as THREE.MeshBasicMaterial;
    if (params.powerCharge > 0.02) {
      this.powerArcMesh.visible = true;
      this.powerArcMesh.position.set(params.carrierPos.x, 0.015, params.carrierPos.z);
      this.powerArcMesh.rotation.y = params.aimYawRad - Math.PI / 2;
      const scale = 0.92 + params.powerCharge * 0.25;
      this.powerArcMesh.scale.set(scale, 1, scale);
      pMat.opacity = 0.35 + params.powerCharge * 0.55;
      pMat.color.setHex(params.powerCharge > 0.82 ? 0xef4444 : 0xf59e0b);
    } else {
      this.powerArcMesh.visible = false;
    }

    if (params.passTargetPos) {
      this.passReticle.visible = true;
      this.passReticle.position.set(params.passTargetPos.x, 0.014, params.passTargetPos.z);
      const pulse = 1 + Math.sin(params.elapsedSec * 5.0) * 0.08;
      this.passReticle.scale.set(pulse, 1, pulse);
    } else {
      this.passReticle.visible = false;
    }
  }
}
