import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { BALL_RADIUS_M } from './PhysicsConstants';

/**
 * Creates a high-detail thermally-bonded FIFA Size 5 match ball mesh with
 * crisp panel albedo, tangent-space seam groove normal map, and micro-pebbled roughness
 * so spin rotation and Magnus curvature are immediately readable from isometric view.
 */
export function createMatchBallMesh(tracker: ResourceTracker): THREE.Mesh {
  const w = 512;
  const h = 256;

  // 1. Albedo Canvas (clean modern tournament ball: pearl white, obsidian pentagons, emerald accent chevrons)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(0, 0, w, h);

  // Subtle panel seam grid
  ctx.strokeStyle = '#cfd6df';
  ctx.lineWidth = 2.5;
  for (let row = 0; row <= 4; row++) {
    const y = row * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let col = 0; col <= 8; col++) {
    const x = col * 64;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Geometric dark panels + TOUCHLINE emerald flight-readability accents
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const cx = col * 64 + 32;
      const cy = row * 64 + 32;
      if ((row + col) % 2 === 0) {
        ctx.fillStyle = '#181e26';
        drawPentagon(ctx, cx, cy, 17);
        ctx.fill();

        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 2;
        drawPentagon(ctx, cx, cy, 21);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#d5dce4';
        ctx.lineWidth = 1.5;
        drawPentagon(ctx, cx, cy, 19);
        ctx.stroke();
      }
    }
  }

  const albedoTex = tracker.track(new THREE.CanvasTexture(albedoCanvas));
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.wrapS = THREE.RepeatWrapping;
  albedoTex.wrapT = THREE.ClampToEdgeWrapping;
  albedoTex.needsUpdate = true;

  // 2. Tangent-space normal map encoding recessed thermally-bonded seam grooves
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = 256;
  normalCanvas.height = 128;
  const nctx = normalCanvas.getContext('2d')!;
  nctx.fillStyle = 'rgb(128, 128, 255)'; // flat +Z normal
  nctx.fillRect(0, 0, 256, 128);

  // Groove bevels along seams
  for (let row = 0; row < 4; row++) {
    const y = row * 32;
    nctx.fillStyle = 'rgb(128, 92, 240)';
    nctx.fillRect(0, y, 256, 2);
    nctx.fillStyle = 'rgb(128, 164, 240)';
    nctx.fillRect(0, y + 2, 256, 2);
  }
  for (let col = 0; col < 8; col++) {
    const x = col * 32;
    nctx.fillStyle = 'rgb(92, 128, 240)';
    nctx.fillRect(x, 0, 2, 128);
    nctx.fillStyle = 'rgb(164, 128, 240)';
    nctx.fillRect(x + 2, 0, 2, 128);
  }

  const normalTex = tracker.track(new THREE.CanvasTexture(normalCanvas));
  normalTex.wrapS = THREE.RepeatWrapping;
  normalTex.wrapT = THREE.ClampToEdgeWrapping;
  normalTex.needsUpdate = true;

  const ballGeo = tracker.track(new THREE.SphereGeometry(BALL_RADIUS_M, 28, 20));
  const ballMat = tracker.track(
    new THREE.MeshStandardMaterial({
      map: albedoTex,
      normalMap: normalTex,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.32,
      metalness: 0.05,
    })
  );

  const mesh = new THREE.Mesh(ballGeo, ballMat);
  mesh.name = 'FIFAMatchBall';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function drawPentagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}
