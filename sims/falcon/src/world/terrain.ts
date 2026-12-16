import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Sphere, Vector2, Vector3, type Camera, type Texture } from 'three';
import { buildChunk, chunkIndices, type ChunkData, type ChunkRequest } from './terrain-mesher';
import { WORLD_HALF } from './terrain-height';
import { makeTerrainTextures } from './terrain-textures';
import { addFogUniforms } from './atmosphere-fx';

interface Node {
  key: string; level: number; cx: number; cz: number; size: number;
  state: 'none' | 'pending' | 'ready';
  mesh?: Mesh; minH: number; maxH: number; lastUsed: number;
}

/**
 * Chunked quadtree terrain with asynchronous worker meshing, skirts against cracks and
 * distance-based LOD. Heights come from the shared deterministic height function.
 */
export class Terrain {
  readonly group = new Group();
  readonly material: MeshStandardMaterial;
  private nodes = new Map<string, Node>();
  private index: BufferAttribute;
  private workers: Worker[] = [];
  private busy: boolean[] = [];
  private queue: Node[] = [];
  private byId = new Map<number, Node>();
  private nextId = 1;
  private frame = 0;
  readonly res: number;
  minSize = 256;
  splitFactor = 2.2;
  maxCached = 700;
  visibleCount = 0;
  pendingCount = 0;
  textures: ReturnType<typeof makeTerrainTextures>;
  readonly uniforms = { uOrigin: { value: new Vector2() }, uDetailFade: { value: 1 }, uWet: { value: 0 }, uSnowCover: { value: 0 } };

  constructor(opts: { res?: number; workers?: number; textureSize?: number } = {}) {
    this.res = opts.res ?? 64;
    this.group.name = 'terrain';
    this.index = new BufferAttribute(chunkIndices(this.res), 1);
    this.textures = makeTerrainTextures(opts.textureSize ?? 256);
    this.material = makeTerrainMaterial(this.textures, this.uniforms);
    const n = Math.max(1, Math.min(opts.workers ?? 3, (navigator.hardwareConcurrency || 4) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./terrain-worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<ChunkData>) => { this.busy[i] = false; this.onChunk(e.data); this.pump(); };
      this.workers.push(w); this.busy.push(false);
    }
    // root synchronously so there is always something to draw
    const root = this.node(0, 0, 0, WORLD_HALF * 2);
    this.onChunk(buildChunk({ id: this.register(root), cx: 0, cz: 0, size: root.size, res: this.res }));
  }

  private register(n: Node): number { const id = this.nextId++; this.byId.set(id, n); n.state = 'pending'; return id; }

  private node(level: number, cx: number, cz: number, size: number): Node {
    const key = `${level}:${cx}:${cz}`;
    let n = this.nodes.get(key);
    if (!n) { n = { key, level, cx, cz, size, state: 'none', minH: 0, maxH: 0, lastUsed: 0 }; this.nodes.set(key, n); }
    return n;
  }

  private onChunk(d: ChunkData): void {
    const n = this.byId.get(d.id);
    this.byId.delete(d.id);
    if (!n) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(d.positions, 3));
    g.setAttribute('normal', new BufferAttribute(d.normals, 3));
    g.setAttribute('splat', new BufferAttribute(d.splat, 4));
    g.setAttribute('extra', new BufferAttribute(d.extra, 2));
    g.setIndex(this.index);
    const half = n.size / 2;
    g.boundingSphere = new Sphere(new Vector3(0, (d.minH + d.maxH) / 2, 0), Math.hypot(half, half, (d.maxH - d.minH) / 2 + 10));
    const m = new Mesh(g, this.material);
    m.position.set(n.cx, 0, n.cz);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.visible = false;
    m.name = 'chunk';
    n.mesh = m; n.minH = d.minH; n.maxH = d.maxH; n.state = 'ready';
    this.group.add(m);
  }

  private request(n: Node): void {
    if (n.state !== 'none') return;
    n.state = 'pending';
    this.queue.push(n);
  }

  private pump(): void {
    for (let i = 0; i < this.workers.length && this.queue.length; i++) {
      if (this.busy[i]) continue;
      const n = this.queue.shift()!;
      if (n.state !== 'pending') continue;
      const id = this.nextId++;
      this.byId.set(id, n);
      this.busy[i] = true;
      const req: ChunkRequest = { id, cx: n.cx, cz: n.cz, size: n.size, res: this.res };
      this.workers[i].postMessage(req);
    }
  }

  /** Selects visible LOD nodes around the camera (physics/world coordinates). */
  update(camPos: Vector3, _camera?: Camera): void {
    this.frame++;
    for (const n of this.nodes.values()) if (n.mesh) n.mesh.visible = false;
    const wanted: Node[] = [];
    const visit = (n: Node) => {
      n.lastUsed = this.frame;
      const dy = Math.max(0, camPos.y - n.maxH, n.minH - camPos.y);
      const dx = Math.max(0, Math.abs(camPos.x - n.cx) - n.size / 2);
      const dz = Math.max(0, Math.abs(camPos.z - n.cz) - n.size / 2);
      const d = Math.hypot(dx, dy, dz);
      const split = n.size > this.minSize && d < n.size * this.splitFactor;
      if (split) {
        const q = n.size / 4, s = n.size / 2;
        const kids = [this.node(n.level + 1, n.cx - q, n.cz - q, s), this.node(n.level + 1, n.cx + q, n.cz - q, s), this.node(n.level + 1, n.cx - q, n.cz + q, s), this.node(n.level + 1, n.cx + q, n.cz + q, s)];
        let ready = true;
        for (const k of kids) { k.lastUsed = this.frame; if (k.state !== 'ready') { ready = false; if (k.state === 'none') wanted.push(k); } }
        if (ready) { for (const k of kids) visit(k); return; }
      }
      if (n.mesh) n.mesh.visible = true;
    };
    visit(this.node(0, 0, 0, WORLD_HALF * 2));
    // closest first
    wanted.sort((a, b) => (Math.hypot(a.cx - camPos.x, a.cz - camPos.z) - a.size) - (Math.hypot(b.cx - camPos.x, b.cz - camPos.z) - b.size));
    for (const w of wanted) this.request(w);
    // re-prioritise queue
    this.queue.sort((a, b) => Math.hypot(a.cx - camPos.x, a.cz - camPos.z) / a.size - Math.hypot(b.cx - camPos.x, b.cz - camPos.z) / b.size);
    this.pump();
    this.visibleCount = 0;
    for (const n of this.nodes.values()) if (n.mesh?.visible) this.visibleCount++;
    this.pendingCount = this.queue.length + this.busy.filter(Boolean).length;
    // eviction of stale chunks
    if (this.nodes.size > this.maxCached) {
      const stale = [...this.nodes.values()].filter((n) => n.level > 0 && this.frame - n.lastUsed > 120 && n.state === 'ready').sort((a, b) => a.lastUsed - b.lastUsed);
      for (const n of stale.slice(0, this.nodes.size - this.maxCached)) {
        if (n.mesh) { this.group.remove(n.mesh); n.mesh.geometry.dispose(); }
        this.nodes.delete(n.key);
      }
    }
  }

  /** True when every chunk the current view asks for has arrived (used for loading screens/tests). */
  get settled(): boolean { return this.pendingCount === 0; }

  dispose(): void { for (const w of this.workers) w.terminate(); }
}

function makeTerrainMaterial(t: ReturnType<typeof makeTerrainTextures>, u: Terrain['uniforms']): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, side: DoubleSide });
  m.name = 'terrain';
  const texU: Record<string, { value: Texture }> = {
    tGrass: { value: t.grass }, tRock: { value: t.rock }, tSnow: { value: t.snow }, tSand: { value: t.sand }, tForest: { value: t.forest }, tUrban: { value: t.urban }, tMacro: { value: t.macro },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, texU, u);
    addFogUniforms(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 splat; attribute vec2 extra;
varying vec4 vSplat; varying vec2 vExtra; varying vec3 vTW; varying vec3 vTN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSplat = splat; vExtra = extra; vTW = (modelMatrix * vec4(position, 1.0)).xyz; vTN = normal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tGrass, tRock, tSnow, tSand, tForest, tUrban, tMacro;
uniform float uDetailFade, uWet, uSnowCover;
uniform vec2 uOrigin;
varying vec4 vSplat; varying vec2 vExtra; varying vec3 vTW; varying vec3 vTN;
vec3 tri(sampler2D s, vec2 p, float sc) {
  // two rotated scales reduce visible tiling
  vec3 a = texture2D(s, p / sc).rgb;
  vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p / (sc * 3.7) + 0.37;
  vec3 b = texture2D(s, q).rgb;
  return mix(a, b, 0.45);
}
float tRough;`)
      .replace('#include <map_fragment>', `
vec2 wp = vTW.xz + uOrigin; // absolute world coords: texturing stays put across origin rebases
float camD = length(vTW - cameraPosition);
vec3 mac = texture2D(tMacro, wp / 9000.0).rgb;
vec3 mac2 = texture2D(tMacro, wp / 1400.0 + 0.5).rgb;
float bn = (mac2.r - 0.5) * 0.6 + (mac.g - 0.5) * 0.4;
vec3 grass = tri(tGrass, wp, 38.0);
grass *= mix(vec3(0.92, 1.0, 0.82), vec3(1.12, 1.03, 0.86), mac.r); // dry vs lush patches
vec3 rock = tri(tRock, wp, 55.0);
vec3 snow = tri(tSnow, wp, 40.0);
vec3 sand = tri(tSand, wp, 30.0);
vec3 forest = tri(tForest, wp, 70.0) * mix(0.85, 1.1, mac2.g);
vec3 urban = texture2D(tUrban, wp / 900.0).rgb;
float slope = 1.0 - normalize(vTN).y;
float wRock = clamp(vSplat.x + bn * 0.35 + (slope - 0.45) * 1.5, 0.0, 1.0);
float wSnow = clamp(max(vSplat.y, uSnowCover * (1.0 - slope * 1.5)) + bn * 0.4, 0.0, 1.0);
float wSand = clamp(vSplat.z + bn * 0.25, 0.0, 1.0);
float wForest = clamp(vSplat.w * 1.4 + bn * 0.6 - 0.2, 0.0, 1.0);
float wUrban = clamp(vExtra.x * 1.5 - 0.25 + bn * 0.4, 0.0, 1.0);
vec3 col = grass;
float rgh = 0.95;
col = mix(col, forest, wForest);
col = mix(col, urban, wUrban); rgh = mix(rgh, 0.8, wUrban);
col = mix(col, sand, wSand);
col = mix(col, rock, wRock);
col = mix(col, snow, wSnow); rgh = mix(rgh, 0.55, wSnow);
// distance: fade to macro tint to hide residual tiling, and keep far terrain from turning grey
col *= mix(1.0, 0.9 + 0.2 * mac.b, smoothstep(2000.0, 15000.0, camD));
col = mix(col, col * 0.55, uWet * (1.0 - wSnow) * 0.5); rgh = mix(rgh, 0.35, uWet * 0.7);
diffuseColor.rgb *= col;
tRough = rgh;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = tRough;`);
  };
  return m;
}
