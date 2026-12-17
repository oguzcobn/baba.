import * as THREE from 'three';
import { ProceduralTexturePack } from '../rendering/proceduralTextures';
import { WeatherId } from '../types';

type ParticleKind = 'spark' | 'glass' | 'plastic' | 'smoke' | 'steam' | 'dust' | 'spray' | 'fire';

interface ParticleSlot {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  growRate: number;
  rot: number;
  rotVel: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

export type ImpactSurfaceMaterial = 'metal' | 'concrete' | 'glass' | 'plastic' | 'gravel';

const MAX_SHARDS = 320;
const MAX_DEBRIS_GROUND = 160;
const MAX_PUFFS = 280;
const MAX_SKIDS = 240;
const MAX_RAIN = 420;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class CrashParticleSystem {
  private scene: THREE.Scene;
  private shardSlots: ParticleSlot[] = [];
  private puffSlots: ParticleSlot[] = [];

  private shardMesh: THREE.InstancedMesh;
  private groundDebrisMesh: THREE.InstancedMesh;
  private puffMesh: THREE.InstancedMesh;
  private skidMesh: THREE.InstancedMesh;
  private rainMesh: THREE.InstancedMesh;

  private shardCursor = 0;
  private groundDebrisCursor = 0;
  private puffCursor = 0;
  private skidCursor = 0;
  private rainPositions = new Float32Array(MAX_RAIN * 3);
  private rainIntensity = 0;
  private particleScale = 1.0;

  public activeCount = 0;

  constructor(scene: THREE.Scene, textures: ProceduralTexturePack) {
    this.scene = scene;

    // 1. Rigid/Ballistic Shards Pool (Sparks, Glass Fragments, Plastic Shards)
    const shardGeo = new THREE.BoxGeometry(0.06, 0.025, 0.14);
    const shardMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.25,
      metalness: 0.65,
      emissive: '#ffffff',
      emissiveIntensity: 0.35,
    });
    this.shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, MAX_SHARDS);
    this.shardMesh.frustumCulled = false;
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // 1b. Persistent Ground Debris Pool (settled glass, plastic, paint chips remaining on road until reset)
    const groundDebrisGeo = new THREE.BoxGeometry(0.085, 0.016, 0.11);
    const groundDebrisMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.45,
      metalness: 0.35,
    });
    this.groundDebrisMesh = new THREE.InstancedMesh(groundDebrisGeo, groundDebrisMat, MAX_DEBRIS_GROUND);
    this.groundDebrisMesh.frustumCulled = false;

    // 2. Soft Volumetric Puffs Pool (Tire Smoke, Engine Steam, Dust, Water Spray)
    const puffGeo = new THREE.IcosahedronGeometry(0.35, 1);
    const puffMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.puffMesh = new THREE.InstancedMesh(puffGeo, puffMat, MAX_PUFFS);
    this.puffMesh.frustumCulled = false;
    this.puffMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // 3. Persistent Road Decals Pool (Tire Skid Marks + Coolant/Oil Puddles)
    const skidGeo = new THREE.PlaneGeometry(0.28, 0.72);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      map: textures.skidMark,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
    this.skidMesh.frustumCulled = false;

    // 4. Rain Streaks Pool
    const rainGeo = new THREE.BoxGeometry(0.015, 0.52, 0.015);
    const rainMat = new THREE.MeshBasicMaterial({
      color: '#c8daf0',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, MAX_RAIN);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_SHARDS; i++) {
      this.shardSlots.push(this.emptySlot('spark'));
      this.shardMesh.setMatrixAt(i, zeroMat);
      this.shardMesh.setColorAt(i, _color.setRGB(1, 1, 1));
    }
    for (let i = 0; i < MAX_DEBRIS_GROUND; i++) {
      this.groundDebrisMesh.setMatrixAt(i, zeroMat);
      this.groundDebrisMesh.setColorAt(i, _color.setRGB(0.25, 0.28, 0.32));
    }
    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffSlots.push(this.emptySlot('smoke'));
      this.puffMesh.setMatrixAt(i, zeroMat);
      this.puffMesh.setColorAt(i, _color.setRGB(0.8, 0.8, 0.8));
    }
    for (let i = 0; i < MAX_SKIDS; i++) {
      this.skidMesh.setMatrixAt(i, zeroMat);
      this.skidMesh.setColorAt(i, _color.setRGB(0.1, 0.1, 0.12));
    }
    for (let i = 0; i < MAX_RAIN; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.rainPositions[i * 3 + 1] = Math.random() * 18;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
      this.rainMesh.setMatrixAt(i, zeroMat);
    }

    scene.add(this.shardMesh, this.groundDebrisMesh, this.puffMesh, this.skidMesh, this.rainMesh);
  }

  private emptySlot(kind: ParticleKind): ParticleSlot {
    return {
      active: false,
      kind,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 1,
      size: 1,
      growRate: 0,
      rot: 0,
      rotVel: 0,
      gravity: -9.81,
      r: 1,
      g: 1,
      b: 1,
    };
  }

  public setParticleScale(scale: number) {
    this.particleScale = THREE.MathUtils.clamp(scale, 0.25, 1.5);
  }

  public setWeather(weather: WeatherId) {
    this.rainIntensity = weather === 'heavy_rain' ? 1.0 : weather === 'rain' ? 0.55 : 0;
    this.rainMesh.visible = this.rainIntensity > 0;
  }

  public clearAll() {
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_SHARDS; i++) {
      this.shardSlots[i].active = false;
      this.shardMesh.setMatrixAt(i, zeroMat);
    }
    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffSlots[i].active = false;
      this.puffMesh.setMatrixAt(i, zeroMat);
    }
    for (let i = 0; i < MAX_SKIDS; i++) {
      this.skidMesh.setMatrixAt(i, zeroMat);
    }
    for (let i = 0; i < MAX_DEBRIS_GROUND; i++) {
      this.groundDebrisMesh.setMatrixAt(i, zeroMat);
    }
    this.groundDebrisCursor = 0;
    this.shardMesh.instanceMatrix.needsUpdate = true;
    this.groundDebrisMesh.instanceMatrix.needsUpdate = true;
    this.puffMesh.instanceMatrix.needsUpdate = true;
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.activeCount = 0;
  }

  private spawnShard(
    kind: ParticleKind,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    life: number,
    size: number,
    r: number,
    g: number,
    b: number
  ) {
    const s = this.shardSlots[this.shardCursor];
    this.shardCursor = (this.shardCursor + 1) % MAX_SHARDS;
    s.active = true;
    s.kind = kind;
    s.x = pos.x;
    s.y = Math.max(0.05, pos.y);
    s.z = pos.z;
    s.vx = vel.x;
    s.vy = vel.y;
    s.vz = vel.z;
    s.age = 0;
    s.life = life;
    s.size = size;
    s.rot = Math.random() * Math.PI * 2;
    s.rotVel = (Math.random() - 0.5) * 18;
    s.gravity = -11.5;
    s.r = r;
    s.g = g;
    s.b = b;
  }

  private spawnPuff(
    kind: ParticleKind,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    life: number,
    size: number,
    growRate: number,
    r: number,
    g: number,
    b: number
  ) {
    const s = this.puffSlots[this.puffCursor];
    this.puffCursor = (this.puffCursor + 1) % MAX_PUFFS;
    s.active = true;
    s.kind = kind;
    s.x = pos.x;
    s.y = Math.max(0.08, pos.y);
    s.z = pos.z;
    s.vx = vel.x;
    s.vy = vel.y;
    s.vz = vel.z;
    s.age = 0;
    s.life = life;
    s.size = size;
    s.growRate = growRate;
    s.rot = Math.random() * Math.PI * 2;
    s.rotVel = (Math.random() - 0.5) * 2.5;
    s.gravity = kind === 'dust' ? -0.4 : kind === 'spray' ? -3.2 : 0.75;
    s.r = r;
    s.g = g;
    s.b = b;
  }

  public emitScrapeSparks(pos: THREE.Vector3, vel: THREE.Vector3, intensity = 1.0) {
    const count = Math.max(1, Math.round(3 * THREE.MathUtils.clamp(intensity, 0.3, 2.0) * this.particleScale));
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.set(
        -vel.x * (0.28 + Math.random() * 0.35) + (Math.random() - 0.5) * 2.4,
        0.9 + Math.random() * 2.2,
        -vel.z * (0.28 + Math.random() * 0.35) + (Math.random() - 0.5) * 2.4
      );
      this.spawnShard(
        'spark',
        pos,
        v,
        0.18 + Math.random() * 0.24,
        0.38 + Math.random() * 0.42,
        1.0,
        0.62 + Math.random() * 0.32,
        0.14
      );
    }
  }

  public emitCrashBurst(
    worldPoint: THREE.Vector3,
    worldNormal: THREE.Vector3,
    energyFactor: number,
    includeGlass: boolean,
    material: ImpactSurfaceMaterial = 'metal'
  ) {
    // Stage 07 Low-speed restraint: gentle nudges never produce theatrical spark showers or explosions
    if (energyFactor < 0.22) {
      const v = new THREE.Vector3(
        worldNormal.x * 1.1 + (Math.random() - 0.5) * 1.2,
        0.35 + Math.random() * 0.5,
        worldNormal.z * 1.1 + (Math.random() - 0.5) * 1.2
      );
      this.spawnPuff('dust', worldPoint, v, 0.65, 0.32, 0.75, 0.58, 0.56, 0.52);
      return;
    }

    const scale = THREE.MathUtils.clamp(energyFactor, 0.22, 2.2) * this.particleScale;
    const v = new THREE.Vector3();

    // Hot metal sparks ONLY for metal/concrete impacts above moderate severity (never plastic/gravel)
    const sparkEligible = (material === 'metal' || material === 'concrete') && energyFactor >= 0.34;
    const sparkCount = sparkEligible ? Math.round((material === 'metal' ? 16 : 9) * scale) : 0;
    for (let i = 0; i < sparkCount; i++) {
      v.set(
        worldNormal.x * (2.6 + Math.random() * 7.2) + (Math.random() - 0.5) * 8.2,
        1.2 + Math.random() * 5.8,
        worldNormal.z * (2.6 + Math.random() * 7.2) + (Math.random() - 0.5) * 8.2
      );
      this.spawnShard('spark', worldPoint, v, 0.3 + Math.random() * 0.42, 0.7, 1.0, 0.74, 0.24);
    }

    // Broken plastic, paint & headlight fragments
    const plasticCount = Math.round(9 * scale);
    for (let i = 0; i < plasticCount; i++) {
      v.set(
        worldNormal.x * (1.8 + Math.random() * 4.5) + (Math.random() - 0.5) * 5.5,
        1.0 + Math.random() * 4.0,
        worldNormal.z * (1.8 + Math.random() * 4.5) + (Math.random() - 0.5) * 5.5
      );
      const isHeadlight = i % 3 === 0;
      this.spawnShard(
        'plastic',
        worldPoint,
        v,
        1.4 + Math.random() * 1.3,
        1.05,
        isHeadlight ? 0.92 : 0.18,
        isHeadlight ? 0.94 : 0.2,
        isHeadlight ? 0.98 : 0.24
      );
    }

    // Tempered glass fragment burst
    if (includeGlass) {
      const glassCount = Math.round(22 * scale);
      for (let i = 0; i < glassCount; i++) {
        v.set(
          (Math.random() - 0.5) * 7.8,
          1.2 + Math.random() * 3.8,
          (Math.random() - 0.5) * 7.8
        );
        this.spawnShard('glass', worldPoint, v, 1.5 + Math.random() * 1.4, 0.8, 0.75, 0.88, 0.96);
      }
    }

    // Material-tinted impact dust cloud (lighter grey on concrete, earthy tan on gravel)
    const dustCount = Math.round(8 * scale);
    const dr = material === 'gravel' ? 0.68 : material === 'concrete' ? 0.74 : 0.58;
    const dg = material === 'gravel' ? 0.6 : material === 'concrete' ? 0.74 : 0.57;
    const db = material === 'gravel' ? 0.48 : material === 'concrete' ? 0.72 : 0.54;
    for (let i = 0; i < dustCount; i++) {
      v.set(
        worldNormal.x * (1.4 + Math.random() * 2.8) + (Math.random() - 0.5) * 3.2,
        0.45 + Math.random() * 2.0,
        worldNormal.z * (1.4 + Math.random() * 2.8) + (Math.random() - 0.5) * 3.2
      );
      this.spawnPuff('dust', worldPoint, v, 1.1 + Math.random() * 1.0, 0.68, 1.45, dr, dg, db);
    }
  }

  /**
   * Stamp a settled ground debris fragment (glass/plastic/metal chip) that persists on the road.
   */
  private stampGroundDebris(x: number, z: number, size: number, r: number, g: number, b: number) {
    _dummy.position.set(x, 0.015, z);
    _dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    _dummy.scale.set(size * (0.7 + Math.random() * 0.6), 1, size * (0.7 + Math.random() * 0.6));
    _dummy.updateMatrix();
    this.groundDebrisMesh.setMatrixAt(this.groundDebrisCursor, _dummy.matrix);
    this.groundDebrisMesh.setColorAt(this.groundDebrisCursor, _color.setRGB(r, g, b));
    this.groundDebrisCursor = (this.groundDebrisCursor + 1) % MAX_DEBRIS_GROUND;
    this.groundDebrisMesh.instanceMatrix.needsUpdate = true;
    if (this.groundDebrisMesh.instanceColor) {
      this.groundDebrisMesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Stamp distinct dark iridescent oil or emerald-green coolant puddle under damaged engine/radiator.
   */
  public emitFluidLeak(worldPos: THREE.Vector3, kind: 'oil' | 'coolant') {
    _dummy.position.set(
      worldPos.x + (Math.random() - 0.5) * 0.35,
      Math.max(0.018, worldPos.y),
      worldPos.z + (Math.random() - 0.5) * 0.35
    );
    _dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const s = 1.1 + Math.random() * 0.9;
    _dummy.scale.set(s * 1.4, 1, s * 0.65);
    _dummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidCursor, _dummy.matrix);
    if (kind === 'coolant') {
      this.skidMesh.setColorAt(this.skidCursor, _color.setRGB(0.14, 0.68, 0.34));
    } else {
      this.skidMesh.setColorAt(this.skidCursor, _color.setRGB(0.06, 0.06, 0.08));
    }
    this.skidCursor = (this.skidCursor + 1) % MAX_SKIDS;
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
  }

  public emitTireEffect(contactPoint: THREE.Vector3, headingYaw: number, intensity: number, isWet: boolean) {
    if (intensity < 0.15) return;
    if (Math.random() < intensity * 0.6 * this.particleScale) {
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 1.2,
        0.5 + Math.random() * 1.1,
        (Math.random() - 0.5) * 1.2
      );
      if (isWet) {
        this.spawnPuff('spray', contactPoint, v, 0.45, 0.35, 1.4, 0.78, 0.85, 0.92);
      } else {
        this.spawnPuff('smoke', contactPoint, v, 0.95, 0.42, 1.7, 0.82, 0.83, 0.86);
      }
    }

    // Stamp road tire skid mark decal
    if (!isWet && intensity > 0.28) {
      _dummy.position.set(contactPoint.x, contactPoint.y + 0.022, contactPoint.z);
      _dummy.rotation.set(0, headingYaw, 0);
      _dummy.scale.set(1.0, 1.0, 1.0 + intensity * 0.5);
      _dummy.updateMatrix();
      this.skidMesh.setMatrixAt(this.skidCursor, _dummy.matrix);
      this.skidMesh.setColorAt(this.skidCursor, _color.setRGB(0.08, 0.08, 0.1));
      this.skidCursor = (this.skidCursor + 1) % MAX_SKIDS;
      this.skidMesh.instanceMatrix.needsUpdate = true;
      if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
    }
  }

  public emitEngineDamagePlume(worldPoint: THREE.Vector3, steamIntensity: number, fireIntensity: number) {
    if (steamIntensity > 0.15 && Math.random() < steamIntensity * 0.35 * this.particleScale) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 0.7, 1.4 + Math.random() * 1.2, (Math.random() - 0.5) * 0.7);
      this.spawnPuff('steam', worldPoint, v, 1.35, 0.45, 1.35, 0.88, 0.91, 0.95);
    }
    // Restrained realistic fire/smoke only under extreme damage
    if (fireIntensity > 0.2 && Math.random() < fireIntensity * 0.28 * this.particleScale) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.8 + Math.random() * 0.9, (Math.random() - 0.5) * 0.5);
      this.spawnPuff('fire', worldPoint, v, 0.42, 0.28, 0.8, 0.98, 0.42, 0.08);
    }
  }

  public emitFluidLeakPuddle(worldPoint: THREE.Vector3, isCoolant: boolean) {
    _dummy.position.set(worldPoint.x, 0.024, worldPoint.z);
    _dummy.rotation.set(0, Math.random() * Math.PI, 0);
    _dummy.scale.set(2.4, 1.0, 1.3);
    _dummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidCursor, _dummy.matrix);
    this.skidMesh.setColorAt(
      this.skidCursor,
      isCoolant ? _color.setRGB(0.08, 0.65, 0.48) : _color.setRGB(0.05, 0.05, 0.07)
    );
    this.skidCursor = (this.skidCursor + 1) % MAX_SKIDS;
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number, cameraPos: THREE.Vector3) {
    let alive = 0;

    // Update rigid shards (sparks, glass, plastic)
    for (let i = 0; i < MAX_SHARDS; i++) {
      const s = this.shardSlots[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.shardMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      alive++;
      s.vy += s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.rot += s.rotVel * dt;

      // Ground bounce on y = 0.02
      if (s.y < 0.025) {
        s.y = 0.025;
        s.vy = Math.abs(s.vy) * (s.kind === 'spark' ? 0.55 : 0.28);
        s.vx *= 0.68;
        s.vz *= 0.68;
        s.rotVel *= 0.6;
        // Settle slow glass/plastic fragments onto persistent road debris pool
        if (s.kind !== 'spark' && Math.hypot(s.vx, s.vz) < 0.8 && s.age > 0.35) {
          this.stampGroundDebris(s.x, s.z, s.size, s.r, s.g, s.b);
          s.active = false;
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          this.shardMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
      }

      const fade = 1 - s.age / s.life;
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.rot, s.rot * 0.7, 0);
      if (s.kind === 'spark') {
        _dummy.scale.set(s.size * 0.45 * fade, s.size * 0.45 * fade, s.size * 2.4 * fade);
      } else {
        _dummy.scale.setScalar(s.size * (0.4 + 0.6 * fade));
      }
      _dummy.updateMatrix();
      this.shardMesh.setMatrixAt(i, _dummy.matrix);
      this.shardMesh.setColorAt(i, _color.setRGB(s.r, s.g, s.b));
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;

    // Update volumetric puffs (smoke, steam, dust, spray, restrained fire)
    for (let i = 0; i < MAX_PUFFS; i++) {
      const s = this.puffSlots[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.puffMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      alive++;
      s.vy += s.gravity * dt;
      s.vx *= Math.exp(-1.8 * dt);
      s.vz *= Math.exp(-1.8 * dt);
      s.x += s.vx * dt;
      s.y = Math.max(0.08, s.y + s.vy * dt);
      s.z += s.vz * dt;
      s.rot += s.rotVel * dt;

      const t = s.age / s.life;
      const sc = (s.size + t * s.growRate) * Math.sin(Math.min(1, t) * Math.PI);
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.rot, s.rot * 0.5, 0);
      _dummy.scale.setScalar(Math.max(0.001, sc));
      _dummy.updateMatrix();
      this.puffMesh.setMatrixAt(i, _dummy.matrix);
      this.puffMesh.setColorAt(i, _color.setRGB(s.r, s.g, s.b));
    }
    this.puffMesh.instanceMatrix.needsUpdate = true;
    if (this.puffMesh.instanceColor) this.puffMesh.instanceColor.needsUpdate = true;

    // Update dynamic rain curtain around camera
    if (this.rainIntensity > 0) {
      const activeDrops = Math.floor(MAX_RAIN * this.rainIntensity * this.particleScale);
      for (let i = 0; i < MAX_RAIN; i++) {
        if (i >= activeDrops) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          this.rainMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const o = i * 3;
        this.rainPositions[o + 1] -= (18 + this.rainIntensity * 8) * dt;
        if (this.rainPositions[o + 1] < 0) {
          this.rainPositions[o] = cameraPos.x + (Math.random() - 0.5) * 44;
          this.rainPositions[o + 1] = cameraPos.y + 12 + Math.random() * 8;
          this.rainPositions[o + 2] = cameraPos.z + (Math.random() - 0.5) * 44;
        }
        _dummy.position.set(this.rainPositions[o], this.rainPositions[o + 1], this.rainPositions[o + 2]);
        _dummy.rotation.set(0.08, 0, 0.04);
        _dummy.scale.set(1, 1 + this.rainIntensity * 0.4, 1);
        _dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    this.activeCount = alive;
  }

  public dispose() {
    this.scene.remove(this.shardMesh, this.groundDebrisMesh, this.puffMesh, this.skidMesh, this.rainMesh);
    this.shardMesh.geometry.dispose();
    (this.shardMesh.material as THREE.Material).dispose();
    this.groundDebrisMesh.geometry.dispose();
    (this.groundDebrisMesh.material as THREE.Material).dispose();
    this.puffMesh.geometry.dispose();
    (this.puffMesh.material as THREE.Material).dispose();
    this.skidMesh.geometry.dispose();
    (this.skidMesh.material as THREE.Material).dispose();
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
  }
}
