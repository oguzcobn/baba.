import * as THREE from 'three';

export interface Disposable {
  dispose(): void;
}

export interface TrackerStats {
  geometries: number;
  materials: number;
  textures: number;
  renderTargets: number;
  other: number;
  total: number;
}

const TEXTURE_MATERIAL_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'specularColorMap',
  'specularIntensityMap',
] as const;

export class ResourceTracker {
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly textures = new Set<THREE.Texture>();
  private readonly renderTargets = new Set<THREE.WebGLRenderTarget>();
  private readonly others = new Set<Disposable>();

  public track<T>(resource: T): T {
    if (!resource || typeof resource !== 'object') {
      return resource;
    }

    if (resource instanceof THREE.BufferGeometry) {
      this.geometries.add(resource);
    } else if (resource instanceof THREE.Material) {
      this.materials.add(resource);
      this.trackMaterialTextures(resource);
    } else if (resource instanceof THREE.Texture) {
      this.textures.add(resource);
    } else if (resource instanceof THREE.WebGLRenderTarget) {
      this.renderTargets.add(resource);
    } else if (resource instanceof THREE.Object3D) {
      this.trackObject(resource);
    } else if ('dispose' in resource && typeof (resource as Disposable).dispose === 'function') {
      this.others.add(resource as Disposable);
    }

    return resource;
  }

  public trackObject<T extends THREE.Object3D>(root: T): T {
    root.traverse((node) => {
      const meshLike = node as THREE.Object3D & {
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };

      if (meshLike.geometry instanceof THREE.BufferGeometry) {
        this.geometries.add(meshLike.geometry);
      }

      if (Array.isArray(meshLike.material)) {
        for (const mat of meshLike.material) {
          this.materials.add(mat);
          this.trackMaterialTextures(mat);
        }
      } else if (meshLike.material instanceof THREE.Material) {
        this.materials.add(meshLike.material);
        this.trackMaterialTextures(meshLike.material);
      }
    });
    return root;
  }

  private trackMaterialTextures(material: THREE.Material): void {
    const record = material as unknown as Record<string, unknown>;
    for (const key of TEXTURE_MATERIAL_KEYS) {
      const value = record[key];
      if (value instanceof THREE.Texture) {
        this.textures.add(value);
      }
    }
  }

  public getStats(): TrackerStats {
    const geometries = this.geometries.size;
    const materials = this.materials.size;
    const textures = this.textures.size;
    const renderTargets = this.renderTargets.size;
    const other = this.others.size;
    return {
      geometries,
      materials,
      textures,
      renderTargets,
      other,
      total: geometries + materials + textures + renderTargets + other,
    };
  }

  public disposeAll(): void {
    for (const geometry of this.geometries) {
      geometry.dispose();
    }
    this.geometries.clear();

    for (const texture of this.textures) {
      texture.dispose();
    }
    this.textures.clear();

    for (const material of this.materials) {
      material.dispose();
    }
    this.materials.clear();

    for (const rt of this.renderTargets) {
      rt.dispose();
    }
    this.renderTargets.clear();

    for (const item of this.others) {
      item.dispose();
    }
    this.others.clear();
  }
}
