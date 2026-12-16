import {
  BoxGeometry, CanvasTexture, Color, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3, type Group,
} from 'three';
import { CITY, height } from './terrain-height';
import { addFogUniforms } from './atmosphere-fx';

function hash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 974711) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Facade atlas: one 4 m × 3.5 m bay per texture tile; alpha channel of the emissive map = lit window. */
function facadeTextures(): { map: CanvasTexture; glow: CanvasTexture } {
  const S = 256;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const a = mk(), b = mk();
  const g = a.getContext('2d')!, e = b.getContext('2d')!;
  g.fillStyle = '#9a9690'; g.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  const bays = 4;
  const bw = S / bays;
  for (let y = 0; y < bays; y++) for (let x = 0; x < bays; x++) {
    const px = x * bw, py = y * bw;
    // spandrel & mullions
    g.fillStyle = '#8a857e'; g.fillRect(px, py + bw * 0.78, bw, bw * 0.22);
    const lit = hash(x, y, 3) < 0.45;
    g.fillStyle = hash(x, y, 5) < 0.5 ? '#2c3640' : '#34404a';
    g.fillRect(px + bw * 0.12, py + bw * 0.12, bw * 0.76, bw * 0.6);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(px + bw * 0.12, py + bw * 0.12, bw * 0.76, bw * 0.12);
    if (lit) { e.fillStyle = hash(x, y, 7) < 0.6 ? '#ffd9a0' : '#cfe3ff'; e.fillRect(px + bw * 0.14, py + bw * 0.14, bw * 0.72, bw * 0.56); }
  }
  const t1 = new CanvasTexture(a), t2 = new CanvasTexture(b);
  for (const t of [t1, t2]) { t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; }
  return { map: t1, glow: t2 };
}

/**
 * The city: a street grid of blocks inside CITY.radius, each block holding a few buildings whose
 * height grows towards downtown. One instanced box mesh; the facade shader derives window tiling from
 * each instance's scale so windows keep a constant real-world size.
 */
export class City {
  readonly mesh: InstancedMesh;
  readonly material: MeshStandardMaterial;
  count = 0;

  constructor(parent: Group, density = 1) {
    const { map, glow } = facadeTextures();
    const mat = this.material = new MeshStandardMaterial({ map, emissiveMap: glow, emissive: new Color(1, 1, 1), emissiveIntensity: 0, roughness: 0.75, metalness: 0.1 });
    mat.onBeforeCompile = (sh) => {
      addFogUniforms(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_INSTANCING
  vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  // box faces: x/z faces use (depth|width, height); top uses (width, depth); one texture tile = 4 bays of 4 m
  vec3 an = abs(normal);
  vec2 sc = an.y > 0.5 ? vec2(0.0) : vec2(an.x > 0.5 ? isc.z : isc.x, isc.y) / 16.0;
  vMapUv = uv * sc;
  vEmissiveMapUv = uv * sc;
#endif`);
    };
    const geo = new BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const blocks: number[] = [];
    // block pitch matches the urban ground texture (900 m tile / 8 blocks); roads occupy the first 8 % of a block
    const B = 112.5;
    const r = CITY.radius;
    const k0x = Math.floor((CITY.x - r) / B), k1x = Math.ceil((CITY.x + r) / B);
    const k0z = Math.floor((CITY.z - r) / B), k1z = Math.ceil((CITY.z + r) / B);
    for (let kz = k0z; kz <= k1z; kz++) for (let kx = k0x; kx <= k1x; kx++) {
      const bx = (kx + 0.54) * B - CITY.x, bz = (kz + 0.54) * B - CITY.z;
      const d = Math.hypot(bx, bz);
      if (d > r * (0.8 + 0.25 * hash(bx, bz, 1))) continue;
      const ix = kx, iz = kz;
      if (hash(ix, iz, 2) < 0.08) continue; // parks
      const downtown = Math.max(0, 1 - d / (r * 0.45));
      const per = 2 + Math.floor(hash(ix, iz, 3) * 3 * density);
      for (let k = 0; k < per; k++) {
        const w = 16 + hash(ix, iz, 10 + k) * 30, dpt = 16 + hash(ix, iz, 20 + k) * 28;
        const ox = (hash(ix, iz, 30 + k) - 0.5) * Math.max(0, B * 0.9 - 8 - w), oz = (hash(ix, iz, 40 + k) - 0.5) * Math.max(0, B * 0.9 - 8 - dpt);
        const tall = hash(ix, iz, 50 + k);
        const h = 9 + tall * 22 + downtown * downtown * (40 + tall * tall * 170);
        const x = CITY.x + bx + ox, z = CITY.z + bz + oz;
        const gy = Math.min(height(x - w / 2, z - dpt / 2), height(x + w / 2, z + dpt / 2), height(x, z));
        blocks.push(x, gy - 6, z, w, h + 6, dpt);
      }
    }
    this.count = blocks.length / 6;
    this.mesh = new InstancedMesh(geo, mat, this.count);
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3();
    const tint = new Color();
    for (let i = 0; i < this.count; i++) {
      m.compose(p.set(blocks[i * 6], blocks[i * 6 + 1], blocks[i * 6 + 2]), q, s.set(blocks[i * 6 + 3], blocks[i * 6 + 4], blocks[i * 6 + 5]));
      this.mesh.setMatrixAt(i, m);
      // concrete, sandstone, brick and dark-glass towers
      const t = hash(i, 7, 9), kind = hash(i, 3, 1);
      const tall = blocks[i * 6 + 4] > 60;
      if (tall && kind < 0.5) tint.setRGB(0.42 + t * 0.15, 0.5 + t * 0.15, 0.58 + t * 0.15);
      else if (kind < 0.3) tint.setRGB(0.75 + t * 0.15, 0.68 + t * 0.12, 0.55 + t * 0.1);
      else if (kind < 0.5) tint.setRGB(0.62 + t * 0.12, 0.42 + t * 0.08, 0.34 + t * 0.06);
      else tint.setRGB(0.68 + t * 0.2, 0.68 + t * 0.2, 0.66 + t * 0.2);
      this.mesh.setColorAt(i, tint);
    }
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.name = 'city';
    parent.add(this.mesh);
  }

  setNight(n: number): void { this.material.emissiveIntensity = n * 1.6; }
}
