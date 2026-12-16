import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { CharacterSpec } from './CharacterTypes';

export interface PlayerAtlasTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates a paired 1024x1024 PBR albedo + roughness atlas for a single footballer
 * so jersey patterns, back/shorts numbers, club crest, skin shading, facial features,
 * knee-high socks with shin-guard contours, boots, and GK gloves render in ONE draw call.
 *
 * UV Layout (matches scripts/generate-character-glbs.py):
 *   Quad 1 [u: 0.00..0.50, v: 0.00..0.50] -> Jersey torso, collar, sleeves
 *     Note: Canvas Y=0 is UV v=1 (top); Canvas Y=1024 is UV v=0 (bottom).
 *     In Three.js default flipY=true: canvasY = (1 - v) * H.
 *     Torso UV u=0.02..0.48 wraps around theta starting at pi (-Z back):
 *       u ~ 0.02..0.13 and 0.37..0.48 -> Back of jersey (centered at seam; we draw back number cleanly at u~0.25? Let's verify!)
 *       Wait: angle_offset=pi => i=0 is theta=pi (-Z back), i=N/4 is -X, i=N/2 is +Z (front!), i=3N/4 is +X.
 *       So u = 0.25 is +Z FRONT CHEST, and u = 0.02 / 0.48 is -Z BACK!
 *       Let's verify: in torso_rings, angle_offset = pi.
 *       At u_frac = 0.0 (u=0.02): theta=pi => sin=0, cos=-1 (BACK center).
 *       At u_frac = 0.5 (u=0.25): theta=2*pi => sin=0, cos=+1 (FRONT center).
 *       At u_frac = 1.0 (u=0.48): theta=3*pi => sin=0, cos=-1 (BACK center).
 *   Quad 2 [u: 0.50..1.00, v: 0.00..0.50] -> Shorts (v: 0.04..0.28) & Socks (v: 0.30..0.48)
 *   Quad 3 [u: 0.00..0.50, v: 0.50..1.00] -> Head/Face (u: 0.04..0.34, v: 0.64..0.96) & Bare Skin (u: 0.34..0.48, v: 0.54..0.72)
 *   Quad 4 [u: 0.50..1.00, v: 0.50..1.00] -> Football Boots (u: 0.52..0.74, v: 0.54..0.96) & GK Gloves (u: 0.76..0.98, v: 0.54..0.76)
 */
export function createPlayerKitAtlas(
  spec: CharacterSpec,
  tracker: ResourceTracker,
  size = 1024
): PlayerAtlasTextures {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const half = size / 2;
  const { kit, appearance, number } = spec;

  // Base roughness fill (matte fabric ~0.78 -> rgb(199,199,199))
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);

  // =========================================================================
  // QUAD 1 (Bottom-Left in Canvas: x=0..half, y=half..size) -> JERSEY
  // =========================================================================
  ctx.fillStyle = kit.primaryColor;
  ctx.fillRect(0, half, half, half);

  // Jersey pattern
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, half, half, half);
  ctx.clip();

  if (kit.pattern === 'stripes') {
    ctx.fillStyle = kit.secondaryColor;
    const stripeW = half / 10;
    for (let i = 0; i < 10; i += 2) {
      ctx.fillRect(i * stripeW, half, stripeW, half);
    }
  } else if (kit.pattern === 'hoops') {
    ctx.fillStyle = kit.secondaryColor;
    const hoopH = half / 8;
    for (let i = 0; i < 8; i += 2) {
      ctx.fillRect(0, half + i * hoopH, half, hoopH);
    }
  } else if (kit.pattern === 'sash') {
    ctx.fillStyle = kit.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(half * 0.12, half);
    ctx.lineTo(half * 0.30, half);
    ctx.lineTo(half * 0.88, size);
    ctx.lineTo(half * 0.70, size);
    ctx.closePath();
    ctx.fill();
  } else if (kit.pattern === 'halves') {
    ctx.fillStyle = kit.secondaryColor;
    ctx.fillRect(half * 0.5, half, half * 0.5, half);
  }

  // Subtle vertical knit fabric micro-texture
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let x = 0; x < half; x += 4) {
    ctx.fillRect(x, half, 1, half);
  }

  // Collar & sleeve cuff trim (v: 0.00..0.05 -> canvas y: size*0.95..size)
  ctx.fillStyle = kit.accentColor;
  ctx.fillRect(0, size - size * 0.045, half, size * 0.045);

  // Subtle side-seam accent piping
  ctx.fillStyle = kit.accentColor;
  ctx.fillRect(half * 0.24, half, 4, half);
  ctx.fillRect(half * 0.74, half, 4, half);

  // FRONT CHEST (u=0.25 -> x = half * 0.50, v ~ 0.30 -> y = size * 0.70)
  // Club Crest badge on left chest (viewer's right on front)
  const crestX = half * 0.57;
  const crestY = size * 0.68;
  ctx.fillStyle = kit.crestColor;
  ctx.beginPath();
  ctx.moveTo(crestX, crestY - 16);
  ctx.lineTo(crestX + 13, crestY - 12);
  ctx.lineTo(crestX + 11, crestY + 6);
  ctx.lineTo(crestX, crestY + 16);
  ctx.lineTo(crestX - 11, crestY + 6);
  ctx.lineTo(crestX - 13, crestY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = kit.accentColor;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Front subtle geometric sponsor/chest band & small front number
  ctx.fillStyle = kit.numberColor;
  ctx.globalAlpha = 0.92;
  ctx.font = `700 ${Math.round(size * 0.032)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(half * 0.5, size * 0.75);
  ctx.scale(-1, 1);
  ctx.fillText(kit.shortCode, 0, 0);
  ctx.restore();
  ctx.globalAlpha = 1.0;

  // BACK JERSEY NUMBER — wrapped across the u=0.02 / u=0.48 back seam cleanly
  // Draw full bold number centered on BOTH seam edges (x = 0.02*size and x = 0.48*size)
  // so the back of the jersey displays one crisp, unbroken athletic numeral!
  const numStr = String(number);
  const backY = size * 0.72;
  const drawBackNumber = (cx: number) => {
    // High-contrast backing panel for striped/hooped kits so numbers stay readable from isometric cam
    if (kit.pattern !== 'solid') {
      ctx.fillStyle = kit.primaryColor;
      ctx.fillRect(cx - size * 0.07, backY - size * 0.095, size * 0.14, size * 0.175);
    }
    ctx.font = `800 ${Math.round(size * 0.125)}px "Barlow Condensed", "Impact", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.55)';
    ctx.save();
    ctx.translate(cx, backY);
    ctx.scale(-1, 1);
    ctx.strokeText(numStr, 0, 0);
    ctx.fillStyle = kit.numberColor;
    ctx.fillText(numStr, 0, 0);
    ctx.restore();

    // Subtle nameplate bar above number
    ctx.fillStyle = kit.numberColor;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(cx - size * 0.048, backY - size * 0.088, size * 0.096, 6);
    ctx.globalAlpha = 1.0;
  };
  drawBackNumber(size * 0.02);
  drawBackNumber(size * 0.48);
  ctx.restore();

  // =========================================================================
  // QUAD 2 (Bottom-Right in Canvas: x=half..size, y=half..size) -> SHORTS & SOCKS
  //   Shorts: v = 0.04..0.28 -> canvas y = 0.72*size .. 0.96*size
  //   Socks:  v = 0.30..0.48 -> canvas y = 0.52*size .. 0.70*size
  // =========================================================================
  ctx.fillStyle = kit.shortsColor;
  ctx.fillRect(half, size * 0.71, half, size * 0.29);

  // Shorts hem & side accent stripes
  ctx.fillStyle = kit.accentColor;
  ctx.fillRect(half, size * 0.72, half, 8);
  ctx.fillRect(half + half * 0.24, size * 0.72, 6, size * 0.25);
  ctx.fillRect(half + half * 0.74, size * 0.72, 6, size * 0.25);

  // Shorts number on front thigh
  ctx.fillStyle = kit.numberColor;
  ctx.font = `700 ${Math.round(size * 0.036)}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, half + half * 0.5, size * 0.78);

  // Knee-high Football Socks
  ctx.fillStyle = kit.socksColor;
  ctx.fillRect(half, half, half, size * 0.215);

  // Classic double top sock stripes
  ctx.fillStyle = kit.accentColor;
  ctx.fillRect(half, size * 0.675, half, 8);
  ctx.fillRect(half, size * 0.655, half, 5);

  // Subtle shin-guard shading highlight on front of sock
  const sgGrad = ctx.createLinearGradient(half, size * 0.55, half + half, size * 0.55);
  sgGrad.addColorStop(0.0, 'rgba(255,255,255,0.08)');
  sgGrad.addColorStop(0.25, 'rgba(0,0,0,0.05)');
  sgGrad.addColorStop(0.5, 'rgba(0,0,0,0.08)');
  sgGrad.addColorStop(0.75, 'rgba(0,0,0,0.05)');
  sgGrad.addColorStop(1.0, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = sgGrad;
  ctx.fillRect(half, half, half, size * 0.215);

  // =========================================================================
  // QUAD 3 (Top-Left in Canvas: x=0..half, y=0..half) -> SKIN & SCULPTED FACE
  //   Head UV: u = 0.04..0.34, v = 0.64..0.96 -> canvas x = 0.04..0.34, y = 0.04..0.36
  //   Note: head_rings uses angle_offset=0 => u=0.04 and u=0.34 are +Z FRONT FACE center!
  //   Bare skin (neck/arms/knees): u = 0.34..0.48, v = 0.54..0.72
  // =========================================================================
  ctx.fillStyle = appearance.skinTone;
  ctx.fillRect(0, 0, half, half);

  // Soft natural skin roughness (~0.56 -> rgb(144,144,144))
  rctx.fillStyle = '#909090';
  rctx.fillRect(0, 0, half, half);

  // Subtle warm subsurface cheek/brow shading + crisp stylized eyes & brows on face front
  // Face front is centered at u = 0.04 (left side of face) and u = 0.34 (right side of face)
  const faceEyeY = size * 0.165;
  const faceBrowY = size * 0.145;
  const faceMouthY = size * 0.255;

  const drawHalfFace = (seamX: number, dir: 1 | -1) => {
    // Subtle cheek warmth
    ctx.fillStyle = 'rgba(180, 72, 58, 0.11)';
    ctx.beginPath();
    ctx.arc(seamX + dir * size * 0.026, faceEyeY + size * 0.036, size * 0.02, 0, Math.PI * 2);
    ctx.fill();

    // Subtle athletic eyebrow
    ctx.strokeStyle = appearance.hairColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = Math.max(2, size * 0.0032);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(seamX + dir * size * 0.010, faceBrowY);
    ctx.lineTo(seamX + dir * size * 0.028, faceBrowY - size * 0.002);
    ctx.stroke();
    ctx.globalAlpha = 1.0;

    // Clean stylized eye sclera + iris
    ctx.fillStyle = '#f5f6f8';
    ctx.beginPath();
    ctx.ellipse(seamX + dir * size * 0.018, faceEyeY, size * 0.0085, size * 0.005, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b1d22';
    ctx.beginPath();
    ctx.arc(seamX + dir * size * 0.018, faceEyeY, size * 0.0038, 0, Math.PI * 2);
    ctx.fill();

    // Mouth line
    ctx.strokeStyle = 'rgba(90, 42, 38, 0.55)';
    ctx.lineWidth = Math.max(2, size * 0.003);
    ctx.beginPath();
    ctx.moveTo(seamX, faceMouthY);
    ctx.lineTo(seamX + dir * size * 0.015, faceMouthY - size * 0.002);
    ctx.stroke();
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(size * 0.04, size * 0.04, size * 0.30, size * 0.32);
  ctx.clip();
  drawHalfFace(size * 0.04, 1);
  drawHalfFace(size * 0.34, -1);
  ctx.restore();

  // =========================================================================
  // QUAD 4 (Top-Right in Canvas: x=half..size, y=0..half) -> BOOTS & GK GLOVES
  //   Boots: u = 0.52..0.74, v = 0.54..0.96 -> canvas x = 0.52..0.74, y = 0.04..0.46
  //   Gloves: u = 0.76..0.98, v = 0.54..0.76 -> canvas x = 0.76..0.98, y = 0.24..0.46
  // =========================================================================
  // Football boots (sleek synthetic leather roughness ~0.34 -> rgb(86,86,86))
  ctx.fillStyle = appearance.bootPrimaryColor;
  ctx.fillRect(half, 0, half * 0.5, half);
  rctx.fillStyle = '#565656';
  rctx.fillRect(half, 0, half * 0.5, half);

  // Boot dynamic accent stripe + lacing tongue + dark soleplate/studs
  ctx.fillStyle = appearance.bootAccentColor;
  ctx.fillRect(size * 0.52, size * 0.16, size * 0.22, size * 0.045);
  ctx.fillStyle = '#15181d';
  ctx.fillRect(size * 0.52, size * 0.04, size * 0.22, size * 0.075); // soleplate & studs region
  // Lacing eyelets
  ctx.fillStyle = '#e5e9f0';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(size * 0.61, size * 0.22 + i * 12, size * 0.04, 3);
  }

  // Goalkeeper Gloves (foam latex roughness ~0.62 -> rgb(158,158,158))
  const gloveBase = appearance.gloveColor ?? '#f4f6f8';
  ctx.fillStyle = gloveBase;
  ctx.fillRect(size * 0.75, 0, size * 0.25, half);
  rctx.fillStyle = '#9e9e9e';
  rctx.fillRect(size * 0.75, 0, size * 0.25, half);

  // Glove wrist strap + punch-zone accent
  ctx.fillStyle = kit.accentColor;
  ctx.fillRect(size * 0.75, size * 0.40, size * 0.25, size * 0.05);
  ctx.fillStyle = '#1a1e24';
  ctx.fillRect(size * 0.78, size * 0.28, size * 0.19, size * 0.035);

  const map = tracker.track(new THREE.CanvasTexture(albedoCanvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const roughnessMap = tracker.track(new THREE.CanvasTexture(roughCanvas));
  roughnessMap.anisotropy = 2;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}
