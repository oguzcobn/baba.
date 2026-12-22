import * as THREE from 'three';
import { createTrabzonMaterials } from './TrabzonMaterials.js';
import { buildTrabzonRig, LOD_PRESETS } from './TrabzonGeometry.js';
import { TrabzonExpressions, EXPRESSION_NAMES } from './TrabzonExpressions.js';
import { TrabzonAnimations, ANIMATION_NAMES } from './TrabzonAnimations.js';

export { EXPRESSION_NAMES, ANIMATION_NAMES, LOD_PRESETS };

/**
 * Ulaş Birinci — Trabzonlu 3D Karakter (PROJECT GENESIS drop-in replacement for Gen02Nova).
 * Exports both `TrabzonCharacter` and `Gen02Nova` alias so existing PROJECT GENESIS imports work unchanged.
 */
export class TrabzonCharacter {
  constructor(options = {}) {
    this.options = {
      lod: 'high',
      disableInternalLocomotion: false,
      initialExpression: 'neutral',
      initialAnimation: 'idle',
      energy: 1.0,
      ...options,
    };

    this._lodLevel = LOD_PRESETS[this.options.lod] ? this.options.lod : 'high';
    this._materialPack = createTrabzonMaterials();
    this.materials = this._materialPack.materials;

    this._rig = null;
    this._geometries = [];
    this._inspectMaterials = null;
    this._originalMeshMaterials = new Map();
    this._inspectionMode = 'pbr';
    this._wireframe = false;
    this._energy = Math.max(0, Math.min(1, this.options.energy));
    this._elapsed = 0;

    this.root = new THREE.Group();
    this.root.name = 'TRABZON_ULAS_Container';

    this._buildRigIntoRoot(this._lodLevel);

    this.expressions = new TrabzonExpressions(this.materials.faceDisplay, this.eyeLeft, this.eyeRight);
    this.animations = new TrabzonAnimations(this._rig, {
      disableInternalLocomotion: this.options.disableInternalLocomotion,
    });

    this.setExpression(this.options.initialExpression, 1.0);
    this.setAnimation(this.options.initialAnimation);
    this.setEnergy(this._energy);
  }

  _buildRigIntoRoot(lodName) {
    if (this._rig && this._rig.root.parent === this.root) {
      this.root.remove(this._rig.root);
    }
    this._disposeGeometries();
    this._originalMeshMaterials.clear();

    const rig = buildTrabzonRig(this.materials, lodName);
    this._rig = rig;
    this._geometries = rig.geometries;
    this.root.add(rig.root);

    this.pelvis = rig.pelvis;
    this.torso = rig.torso;
    this.neck = rig.neck;
    this.head = rig.head;
    this.face = rig.face;
    this.eyeLeft = rig.eyeLeft;
    this.eyeRight = rig.eyeRight;
    this.earLeft = rig.earLeft;
    this.earRight = rig.earRight;
    this.antenna = rig.antenna;
    this.fpvAnchor = rig.fpvAnchor;
    this.armL = rig.armL;
    this.armR = rig.armR;
    this.legL = rig.legL;
    this.legR = rig.legR;
    this.joints = rig.joints;

    rig.root.traverse((obj) => {
      if (obj.isMesh) this._originalMeshMaterials.set(obj, obj.material);
    });

    if (this.expressions) {
      this.expressions.eyeLeft = this.eyeLeft;
      this.expressions.eyeRight = this.eyeRight;
    }
    if (this.animations) this.animations.rig = rig;
    if (this._inspectionMode !== 'pbr') this.setMaterialInspectionMode(this._inspectionMode);
    if (this._wireframe) this.setWireframe(true);
  }

  update(deltaTime, state = null) {
    const dt = Math.min(0.1, Math.max(0.0001, Number.isFinite(deltaTime) ? deltaTime : 1 / 60));
    this._elapsed += dt;

    if (state) {
      if (state.position) {
        this.root.position.set(
          state.position.x ?? this.root.position.x,
          state.position.y ?? this.root.position.y,
          state.position.z ?? this.root.position.z
        );
      }
      if (typeof state.rotation === 'number') {
        this.root.rotation.y = state.rotation;
      } else if (state.rotation && typeof state.rotation === 'object') {
        this.root.rotation.set(
          state.rotation.x ?? this.root.rotation.x,
          state.rotation.y ?? this.root.rotation.y,
          state.rotation.z ?? this.root.rotation.z
        );
      }
      if (typeof state.animation === 'string') this.setAnimation(state.animation);
      if (typeof state.expression === 'string') this.setExpression(state.expression, state.expressionIntensity ?? 1.0);
      if (typeof state.speaking === 'boolean') this.setSpeaking(state.speaking);
      if (typeof state.energy === 'number') this.setEnergy(state.energy);
    }

    this.expressions.update(dt, this.head);
    this.animations.update(dt, state, this.expressions.physicalOffsets);
    this._materialPack.updateEnergyVisuals(
      this._energy,
      this._elapsed,
      this.animations.currentAnimation === 'charging'
    );
  }

  setExpression(name, intensity = 1.0) { this.expressions.setExpression(name, intensity); }
  setMood(name, duration = 4.0) { this.expressions.setMood(name, duration); }
  setAnimation(name) { this.animations.setAnimation(name); }
  setEyeTarget(target) { this.expressions.setEyeTarget(target); }
  setSpeaking(speaking) { this.expressions.setSpeaking(Boolean(speaking)); }
  setEnergy(value) {
    this._energy = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1.0));
    this.expressions.setEnergy(this._energy);
    this._materialPack.updateEnergyVisuals(this._energy, this._elapsed, this.animations?.currentAnimation === 'charging');
  }
  setInternalLocomotionEnabled(enabled) { this.animations.setInternalLocomotionEnabled(Boolean(enabled)); }

  setLOD(level) {
    if (!LOD_PRESETS[level] || level === this._lodLevel) return;
    this._lodLevel = level;
    this._buildRigIntoRoot(level);
  }
  getLOD() { return this._lodLevel; }

  setMaterialInspectionMode(mode = 'pbr') {
    this._inspectionMode = mode;
    if (mode === 'pbr') {
      for (const [mesh, mat] of this._originalMeshMaterials.entries()) mesh.material = mat;
      this.setWireframe(this._wireframe);
      return;
    }
    if (!this._inspectMaterials) {
      this._inspectMaterials = {
        clay: new THREE.MeshStandardMaterial({ color: 0xcfd4df, roughness: 0.65, metalness: 0.04 }),
        normal: new THREE.MeshNormalMaterial(),
      };
    }
    for (const [mesh, origMat] of this._originalMeshMaterials.entries()) {
      if (origMat === this.materials.faceDisplay) { mesh.material = origMat; continue; }
      if (mode === 'clay') mesh.material = this._inspectMaterials.clay;
      else if (mode === 'normal') mesh.material = this._inspectMaterials.normal;
      else if (mode === 'roughness') {
        const c = Math.round((typeof origMat.roughness === 'number' ? origMat.roughness : 0.5) * 255);
        mesh.material = new THREE.MeshBasicMaterial({ color: (c << 16) | (c << 8) | c, wireframe: this._wireframe });
      } else if (mode === 'metallic') {
        const c = Math.round((typeof origMat.metalness === 'number' ? origMat.metalness : 0.0) * 255);
        mesh.material = new THREE.MeshBasicMaterial({ color: (c << 16) | (c << 8) | c, wireframe: this._wireframe });
      }
    }
    this.setWireframe(this._wireframe);
  }

  setWireframe(enabled) {
    this._wireframe = Boolean(enabled);
    this._rig.root.traverse((obj) => {
      if (obj.isMesh && obj.material && 'wireframe' in obj.material) obj.material.wireframe = this._wireframe;
    });
  }

  getStats() {
    let triangles = 0;
    let drawCalls = 0;
    this._rig.root.updateMatrixWorld(true);
    this._rig.root.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        drawCalls++;
        const g = obj.geometry;
        triangles += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
      }
    });
    const box = new THREE.Box3().setFromObject(this._rig.root);
    return {
      lod: this._lodLevel,
      triangles: Math.round(triangles),
      drawCalls,
      heightMeters: Number((box.max.y - box.min.y).toFixed(4)),
      minY: Number(box.min.y.toFixed(4)),
      maxY: Number(box.max.y.toFixed(4)),
    };
  }

  _disposeGeometries() {
    for (let i = 0; i < this._geometries.length; i++) this._geometries[i].dispose();
    this._geometries.length = 0;
  }

  dispose() {
    this._disposeGeometries();
    this.expressions?.dispose();
    this._materialPack?.dispose();
    if (this._inspectMaterials) {
      this._inspectMaterials.clay.dispose();
      this._inspectMaterials.normal.dispose();
      this._inspectMaterials = null;
    }
    this._originalMeshMaterials.clear();
  }
}

// Drop-in alias so PROJECT GENESIS code importing Gen02Nova works with zero refactoring
export { TrabzonCharacter as Gen02Nova };
