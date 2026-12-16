import * as THREE from 'three';
import { CharacterSpec, RiggedPlayerHandle, TeamKitConfig } from '../characters/CharacterTypes';
import { RiggedPlayerFactory } from '../characters/RiggedPlayerFactory';
import { ResourceTracker } from '../core/ResourceTracker';
import { ClubDefinition } from '../modes/ClubCatalog';

/**
 * Live rotating 3D player preview stage embedded into the stadium scene during Menu/Team Select/
 * Kit Customizer views. Displays the selected club's star player on a minimalist illuminated
 * pedestal with smooth rotation and instant kit updates.
 */
export class PlayerPreviewStage {
  public readonly root = new THREE.Group();
  private readonly stageTracker = new ResourceTracker();
  private readonly factory: RiggedPlayerFactory;
  private activeHandle: RiggedPlayerHandle | null = null;
  private pedestal: THREE.Mesh;
  private rimRing: THREE.Mesh;
  private rotationRad = 0.45;
  private elapsed = 0;

  constructor(factory: RiggedPlayerFactory, parentTracker: ResourceTracker) {
    this.factory = factory;
    this.root.name = 'touchline_player_preview_stage';

    // Subtle dark editorial plinth
    const plinthGeo = parentTracker.track(new THREE.CylinderGeometry(1.05, 1.18, 0.14, 32));
    const plinthMat = parentTracker.track(
      new THREE.MeshStandardMaterial({
        color: 0x11161d,
        roughness: 0.35,
        metalness: 0.45,
      })
    );
    this.pedestal = new THREE.Mesh(plinthGeo, plinthMat);
    this.pedestal.position.y = 0.07;
    this.pedestal.receiveShadow = true;
    this.root.add(this.pedestal);

    // Emerald accent rim ring
    const ringGeo = parentTracker.track(new THREE.RingGeometry(1.02, 1.09, 40));
    const ringMat = parentTracker.track(
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        side: THREE.DoubleSide,
      })
    );
    this.rimRing = new THREE.Mesh(ringGeo, ringMat);
    this.rimRing.rotation.x = -Math.PI / 2;
    this.rimRing.position.y = 0.145;
    this.root.add(this.rimRing);

    this.root.visible = false;
  }

  public showClubStar(club: ClubDefinition, customKit?: TeamKitConfig | null): void {
    this.clearPlayer();
    const kit = customKit ?? club.kit;
    const spec: CharacterSpec = {
      id: `preview_${club.id}`,
      name: club.starPlayerName,
      number: 9,
      teamId: 'home',
      role: 'FWD',
      kit,
      appearance: {
        heightMeters: 1.84,
        weightKg: 79,
        bodyType: 'athletic',
        faceStructure: 'sharp',
        skinTone: '#d7a57c',
        hairStyle: 'crop',
        hairColor: '#1e1916',
        bootPrimaryColor: kit.accentColor,
        bootAccentColor: '#ffffff',
      },
      attributes: {
        pace: club.rating.attack,
        agility: club.rating.midfield,
        strength: club.rating.defense,
        balance: 86,
        stamina: 88,
        dribbling: club.rating.attack,
        passing: club.rating.midfield,
        shooting: club.rating.attack,
        defending: club.rating.defense,
        goalkeeping: 18,
      },
      spawnPosition: [0, 0.14, 0],
      facingYawRad: this.rotationRad,
    };

    const handle = this.factory.createPlayer(spec, this.stageTracker, 0, 777);
    handle.root.position.set(0, 0.14, 0);
    handle.root.rotation.y = this.rotationRad;
    this.root.add(handle.root);
    this.activeHandle = handle;

    // Tint rim ring to club accent
    const ringMat = this.rimRing.material as THREE.MeshBasicMaterial;
    ringMat.color.set(kit.accentColor || '#22c55e');
    this.root.visible = true;
  }

  public hide(): void {
    this.root.visible = false;
  }

  public isVisible(): boolean {
    return this.root.visible;
  }

  public update(dt: number): void {
    if (!this.root.visible || !this.activeHandle) return;
    this.elapsed += dt;
    this.rotationRad += dt * 0.56; // Smooth 32 deg/s turntable showcase
    this.activeHandle.root.rotation.y = this.rotationRad;

    // Subtle heroic breathing pose
    const b = Math.sin(this.elapsed * 2.2);
    this.activeHandle.bones.Spine1.rotation.x = THREE.MathUtils.degToRad(3 + b * 1.4);
    this.activeHandle.bones.Head.rotation.y = THREE.MathUtils.degToRad(Math.sin(this.elapsed * 0.9) * 8);
  }

  private clearPlayer(): void {
    if (this.activeHandle) {
      this.root.remove(this.activeHandle.root);
      this.activeHandle = null;
    }
    this.stageTracker.disposeAll();
  }

  public dispose(): void {
    this.clearPlayer();
    this.root.visible = false;
  }
}
