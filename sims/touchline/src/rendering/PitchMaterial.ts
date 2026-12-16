import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';

export interface PitchDimensions {
  playLength: number; // X axis (goal-to-goal), e.g., 44m for 5v5/7v7 arena
  playWidth: number;  // Z axis (touchline-to-touchline), e.g., 28m
  apronLength: number; // Total turf length including runoff
  apronWidth: number;  // Total turf width including runoff
  goalWidth: number;
  goalHeight: number;
  goalDepth: number;
}

export const DEFAULT_5V5_PITCH: PitchDimensions = {
  playLength: 44,
  playWidth: 28,
  apronLength: 56,
  apronWidth: 38,
  goalWidth: 4.4,
  goalHeight: 2.1,
  goalDepth: 1.75,
};

/**
 * Deterministic PRNG for organic grass blade grain and turf wear without Math.random() drift.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates high-resolution PBR pitch textures:
 * - Albedo with realistic mowing stripes, subtle micro-blade grain, goal-mouth wear, and crisp pitch markings.
 * - Roughness map encoding mowing-stripe specular anisotropy and wear zones.
 * - Tileable tangent-space normal map for fine grass-blade relief under raking sunlight.
 */
export function createPitchMaterial(
  dims: PitchDimensions,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.MeshStandardMaterial {
  const texW = 2048;
  const texH = 1390;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = texW;
  albedoCanvas.height = texH;
  const ctx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 1024;
  roughCanvas.height = 695;
  const rctx = roughCanvas.getContext('2d')!;

  // World-to-canvas mapping (X in [-apronLength/2, apronLength/2], Z in [-apronWidth/2, apronWidth/2])
  const toU = (x: number, w = texW) => ((x + dims.apronLength / 2) / dims.apronLength) * w;
  const toV = (z: number, h = texH) => ((z + dims.apronWidth / 2) / dims.apronWidth) * h;

  // 1. Base stadium turf apron
  ctx.fillStyle = '#2d5727';
  ctx.fillRect(0, 0, texW, texH);
  rctx.fillStyle = 'rgb(218, 218, 218)';
  rctx.fillRect(0, 0, roughCanvas.width, roughCanvas.height);

  // 2. Mowing stripes across the playable field (12 crisp alternating vertical bands)
  const stripes = 12;
  const stripeW = dims.playLength / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -dims.playLength / 2 + i * stripeW;
    const isLight = i % 2 === 0;
    ctx.fillStyle = isLight ? '#4b7d34' : '#3d6b2b';
    ctx.fillRect(
      toU(x0),
      toV(-dims.playWidth / 2),
      toU(x0 + stripeW) - toU(x0) + 1,
      toV(dims.playWidth / 2) - toV(-dims.playWidth / 2)
    );

    rctx.fillStyle = isLight ? 'rgb(198, 198, 198)' : 'rgb(226, 226, 226)';
    rctx.fillRect(
      toU(x0, roughCanvas.width),
      toV(-dims.playWidth / 2, roughCanvas.height),
      toU(x0 + stripeW, roughCanvas.width) - toU(x0, roughCanvas.width) + 1,
      toV(dims.playWidth / 2, roughCanvas.height) - toV(-dims.playWidth / 2, roughCanvas.height)
    );
  }

  // Subtle cross-cut mowing sheen for depth
  const crossStripes = 8;
  const crossH = dims.playWidth / crossStripes;
  for (let j = 0; j < crossStripes; j++) {
    if (j % 2 === 0) continue;
    const z0 = -dims.playWidth / 2 + j * crossH;
    ctx.fillStyle = 'rgba(255, 255, 220, 0.035)';
    ctx.fillRect(
      toU(-dims.playLength / 2),
      toV(z0),
      toU(dims.playLength / 2) - toU(-dims.playLength / 2),
      toV(z0 + crossH) - toV(z0)
    );
  }

  // 3. Organic grass micro-grain and slight hue variation
  const rand = mulberry32(20261216);
  for (let i = 0; i < 42000; i++) {
    const gx = rand() * texW;
    const gy = rand() * texH;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(176, 208, 108, 0.09)' : 'rgba(22, 48, 18, 0.11)';
    ctx.fillRect(gx, gy, 2 + rand() * 3, 1.5 + rand() * 2.5);
  }

  // 4. Realistic turf wear in goal mouths and center spot
  const drawWear = (wx: number, wz: number, rx: number, rz: number, alpha: number) => {
    const cx = toU(wx);
    const cy = toV(wz);
    const rad = (rx / dims.apronLength) * texW;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    grad.addColorStop(0, `rgba(116, 104, 62, ${alpha})`);
    grad.addColorStop(0.65, `rgba(98, 102, 56, ${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(98, 102, 56, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rz / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawWear(-dims.playLength / 2 + 1.4, 0, 2.6, 3.6, 0.34);
  drawWear(dims.playLength / 2 - 1.4, 0, 2.6, 3.6, 0.34);
  drawWear(0, 0, 1.8, 1.8, 0.14);

  // Subtle ambient occlusion darkening along outer stadium apron edges
  const edgeGradTop = ctx.createLinearGradient(0, 0, 0, texH * 0.12);
  edgeGradTop.addColorStop(0, 'rgba(10, 18, 10, 0.48)');
  edgeGradTop.addColorStop(1, 'rgba(10, 18, 10, 0)');
  ctx.fillStyle = edgeGradTop;
  ctx.fillRect(0, 0, texW, texH * 0.12);

  // 5. Crisp antialiased regulation pitch markings (baked directly into high-res albedo -> zero Z-fighting)
  const pxPerMeterX = texW / dims.apronLength;
  const pxPerMeterZ = texH / dims.apronWidth;
  const lineW = Math.max(3.4, 0.12 * pxPerMeterX);

  ctx.strokeStyle = 'rgba(244, 247, 242, 0.92)';
  ctx.fillStyle = 'rgba(244, 247, 242, 0.92)';
  ctx.lineWidth = lineW;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'square';

  const halfL = dims.playLength / 2;
  const halfW = dims.playWidth / 2;

  // Outer touchlines & goal lines
  ctx.strokeRect(
    toU(-halfL),
    toV(-halfW),
    toU(halfL) - toU(-halfL),
    toV(halfW) - toV(-halfW)
  );

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(toU(0), toV(-halfW));
  ctx.lineTo(toU(0), toV(halfW));
  ctx.stroke();

  // Center circle & spot
  const centerR = 4.6;
  ctx.beginPath();
  ctx.ellipse(toU(0), toV(0), centerR * pxPerMeterX, centerR * pxPerMeterZ, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(toU(0), toV(0), 0.22 * pxPerMeterX, 0.22 * pxPerMeterZ, 0, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas, goal areas, penalty spots, and penalty arcs (both ends)
  const penDepth = 7.5;
  const penWidth = 15.2;
  const goalAreaDepth = 3.2;
  const goalAreaWidth = 8.4;
  const penSpotDist = 5.6;
  const arcRadius = 3.8;

  for (const side of [-1, 1] as const) {
    const goalX = side * halfL;
    const penX0 = side === -1 ? goalX : goalX - penDepth;
    ctx.strokeRect(
      toU(penX0),
      toV(-penWidth / 2),
      penDepth * pxPerMeterX,
      penWidth * pxPerMeterZ
    );

    const gaX0 = side === -1 ? goalX : goalX - goalAreaDepth;
    ctx.strokeRect(
      toU(gaX0),
      toV(-goalAreaWidth / 2),
      goalAreaDepth * pxPerMeterX,
      goalAreaWidth * pxPerMeterZ
    );

    const spotX = goalX - side * penSpotDist;
    ctx.beginPath();
    ctx.ellipse(toU(spotX), toV(0), 0.18 * pxPerMeterX, 0.18 * pxPerMeterZ, 0, 0, Math.PI * 2);
    ctx.fill();

    // Penalty arc outside the box
    const dx = penDepth - penSpotDist;
    const angleSpan = Math.acos(Math.min(1, dx / arcRadius));
    ctx.beginPath();
    if (side === -1) {
      ctx.ellipse(toU(spotX), toV(0), arcRadius * pxPerMeterX, arcRadius * pxPerMeterZ, 0, -angleSpan, angleSpan);
    } else {
      ctx.ellipse(
        toU(spotX),
        toV(0),
        arcRadius * pxPerMeterX,
        arcRadius * pxPerMeterZ,
        0,
        Math.PI - angleSpan,
        Math.PI + angleSpan
      );
    }
    ctx.stroke();

    // Corner arcs
    for (const zSide of [-1, 1] as const) {
      const cx = toU(goalX);
      const cz = toV(zSide * halfW);
      const cr = 0.85;
      let aStart = 0;
      let aEnd = Math.PI / 2;
      if (side === -1 && zSide === -1) {
        aStart = 0;
        aEnd = Math.PI / 2;
      } else if (side === -1 && zSide === 1) {
        aStart = -Math.PI / 2;
        aEnd = 0;
      } else if (side === 1 && zSide === -1) {
        aStart = Math.PI / 2;
        aEnd = Math.PI;
      } else {
        aStart = Math.PI;
        aEnd = Math.PI * 1.5;
      }
      ctx.beginPath();
      ctx.ellipse(cx, cz, cr * pxPerMeterX, cr * pxPerMeterZ, 0, aStart, aEnd);
      ctx.stroke();
    }
  }

  // 6. Procedural tileable grass tangent-space normal map (256x256 repeated)
  const normSize = 256;
  const normData = new Uint8Array(normSize * normSize * 4);
  const nRand = mulberry32(99117);
  for (let i = 0; i < normSize * normSize; i++) {
    const nx = (nRand() - 0.5) * 0.42;
    const ny = (nRand() - 0.5) * 0.42;
    const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
    normData[i * 4] = Math.round((nx * 0.5 + 0.5) * 255);
    normData[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    normData[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    normData[i * 4 + 3] = 255;
  }

  const normalMap = tracker.track(
    new THREE.DataTexture(normData, normSize, normSize, THREE.RGBAFormat)
  );
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(34, 24);
  normalMap.anisotropy = maxAnisotropy;
  normalMap.needsUpdate = true;

  const albedoTex = tracker.track(new THREE.CanvasTexture(albedoCanvas));
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = maxAnisotropy;
  albedoTex.needsUpdate = true;

  const roughTex = tracker.track(new THREE.CanvasTexture(roughCanvas));
  roughTex.anisotropy = maxAnisotropy;
  roughTex.needsUpdate = true;

  const material = tracker.track(
    new THREE.MeshStandardMaterial({
      map: albedoTex,
      roughnessMap: roughTex,
      normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  return material;
}
