import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EventBus, GameEventMap } from './EventBus';
import { ResourceTracker } from './ResourceTracker';

export type AssetStage = 'critical' | 'pitch' | 'characters' | 'stadium' | 'ambient';
export type AssetKind = 'gltf' | 'texture' | 'ktx2';

export interface AssetDescriptor {
  id: string;
  url: string;
  kind: AssetKind;
  stage: AssetStage;
}

const STAGE_ORDER: readonly AssetStage[] = [
  'critical',
  'pitch',
  'characters',
  'stadium',
  'ambient',
];

export class AssetManager {
  private readonly gltfLoader = new GLTFLoader();
  private readonly textureLoader = new THREE.TextureLoader();
  private readonly dracoLoader = new DRACOLoader();
  private readonly ktx2Loader = new KTX2Loader();
  private readonly cache = new Map<string, unknown>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly bus: EventBus<GameEventMap>;
  private readonly tracker: ResourceTracker;

  constructor(
    renderer: THREE.WebGLRenderer,
    bus: EventBus<GameEventMap>,
    tracker: ResourceTracker
  ) {
    this.bus = bus;
    this.tracker = tracker;

    // three r18x resolves its bundled Draco / Basis decoders via import.meta.url and only
    // fetches them when a compressed asset is actually decoded, so no copy lives in public/.
    this.ktx2Loader.detectSupport(renderer);

    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }

  public get<T>(id: string): T | undefined {
    return this.cache.get(id) as T | undefined;
  }

  public has(id: string): boolean {
    return this.cache.has(id);
  }

  public async loadOne<T>(desc: AssetDescriptor): Promise<T> {
    if (this.cache.has(desc.id)) {
      return this.cache.get(desc.id) as T;
    }
    const pending = this.inFlight.get(desc.id);
    if (pending) {
      return pending as Promise<T>;
    }

    const promise = this.fetchDescriptor(desc)
      .then((asset) => {
        this.cache.set(desc.id, asset);
        this.inFlight.delete(desc.id);
        return asset;
      })
      .catch((err) => {
        this.inFlight.delete(desc.id);
        throw err;
      });

    this.inFlight.set(desc.id, promise);
    return promise as Promise<T>;
  }

  /**
   * Loads assets progressively in stage priority order so critical pitch & players
   * become interactive before distant stadium props or ambient textures finish.
   */
  public async loadManifest(manifest: readonly AssetDescriptor[]): Promise<void> {
    const grouped = new Map<AssetStage, AssetDescriptor[]>();
    for (const stage of STAGE_ORDER) {
      grouped.set(stage, []);
    }
    for (const item of manifest) {
      grouped.get(item.stage)?.push(item);
    }

    for (const stage of STAGE_ORDER) {
      const items = grouped.get(stage) ?? [];
      if (items.length === 0) continue;

      let loaded = 0;
      const total = items.length;
      this.bus.emit('assets:progress', { stage, loaded: 0, total, ratio: 0 });

      await Promise.all(
        items.map(async (item) => {
          await this.loadOne(item);
          loaded++;
          this.bus.emit('assets:progress', {
            stage,
            loaded,
            total,
            ratio: loaded / total,
          });
        })
      );

      this.bus.emit('assets:stageComplete', { stage });
    }
  }

  private async fetchDescriptor(desc: AssetDescriptor): Promise<unknown> {
    if (desc.kind === 'gltf') {
      const gltf: GLTF = await this.gltfLoader.loadAsync(desc.url);
      this.tracker.trackObject(gltf.scene);
      return gltf;
    }
    if (desc.kind === 'ktx2') {
      const tex = await this.ktx2Loader.loadAsync(desc.url);
      this.tracker.track(tex);
      return tex;
    }
    const tex = await this.textureLoader.loadAsync(desc.url);
    this.tracker.track(tex);
    return tex;
  }

  public dispose(): void {
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
    this.cache.clear();
    this.inFlight.clear();
  }
}
