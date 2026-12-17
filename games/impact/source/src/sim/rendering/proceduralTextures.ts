import * as THREE from 'three';

export interface ProceduralTexturePack {
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  labFloorAlbedo: THREE.CanvasTexture;
  labFloorRoughness: THREE.CanvasTexture;
  barrierChevron: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  gravelAlbedo: THREE.CanvasTexture;
  gravelNormal: THREE.CanvasTexture;
  gravelRoughness: THREE.CanvasTexture;
  tireTreadAlbedo: THREE.CanvasTexture;
  tireTreadNormal: THREE.CanvasTexture;
  brakeRotorAlbedo: THREE.CanvasTexture;
  paintMicroNormal: THREE.CanvasTexture;
  metallicFlakeRoughness: THREE.CanvasTexture;
  paintDamageMask: THREE.CanvasTexture;
  paintDamageNormal: THREE.CanvasTexture;
  grilleMeshAlbedo: THREE.CanvasTexture;
  glassCrackAlpha: THREE.CanvasTexture;
  glassCrackHeavyAlpha: THREE.CanvasTexture;
  glassCrackNormal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleSoft: THREE.CanvasTexture;
  skidMark: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random for crisp repeatable textures
function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.min(maxAnisotropy, 16);
  const created: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    created.push(t);
    return t;
  };

  // 1. High-Resolution 1024x1024 Asphalt PBR (Multi-scale Aggregate + Tar Seams + Tire Polish + Normal)
  const ASPH_RES = 1024;
  const ASPH_MASK = ASPH_RES - 1;
  const [asphC, asphCtx] = makeCanvas(ASPH_RES, ASPH_RES);
  const [asphRC, asphRCtx] = makeCanvas(ASPH_RES, ASPH_RES);
  const [asphNC, asphNCtx] = makeCanvas(ASPH_RES, ASPH_RES);
  const imgA = asphCtx.createImageData(ASPH_RES, ASPH_RES);
  const imgR = asphRCtx.createImageData(ASPH_RES, ASPH_RES);
  const imgN = asphNCtx.createImageData(ASPH_RES, ASPH_RES);
  const heights = new Float32Array(ASPH_RES * ASPH_RES);

  for (let y = 0; y < ASPH_RES; y++) {
    const laneTrackDist = Math.min(Math.abs(y / ASPH_RES - 0.28), Math.abs(y / ASPH_RES - 0.72));
    const wearFactor = Math.max(0, 1 - laneTrackDist * 7.5);
    for (let x = 0; x < ASPH_RES; x++) {
      const idx = y * ASPH_RES + x;
      const nFine = hash2d(x, y);
      const nPebble = hash2d(x >> 1, y >> 1);
      const nMed = hash2d(x >> 3, y >> 3);
      const nMacro = hash2d(x >> 5, y >> 5);
      // Subtle quartz aggregate mineral glints
      const glint = nFine > 0.94 ? 0.24 : 0;
      const h = nFine * 0.34 + nPebble * 0.28 + nMed * 0.24 + nMacro * 0.14;
      heights[idx] = h;
      const base = 34 + h * 31 + glint * 34 - wearFactor * 6;
      const p = idx * 4;
      imgA.data[p] = Math.min(255, Math.max(0, Math.floor(base)));
      imgA.data[p + 1] = Math.min(255, Math.max(0, Math.floor(base + 1)));
      imgA.data[p + 2] = Math.min(255, Math.max(0, Math.floor(base + 3)));
      imgA.data[p + 3] = 255;

      // Wheel tracks polish smoother (lower roughness), open aggregate stays matte
      const rough = Math.floor(Math.min(248, Math.max(118, 178 + (1 - h) * 62 - wearFactor * 30 - glint * 40)));
      imgR.data[p] = rough;
      imgR.data[p + 1] = rough;
      imgR.data[p + 2] = rough;
      imgR.data[p + 3] = 255;
    }
  }
  asphCtx.putImageData(imgA, 0, 0);
  asphRCtx.putImageData(imgR, 0, 0);

  // Subtle tar-sealed hairline expansion cracks
  asphCtx.strokeStyle = 'rgba(14, 15, 18, 0.58)';
  asphCtx.lineWidth = 2.2;
  asphRCtx.strokeStyle = 'rgba(90, 90, 90, 0.7)';
  asphRCtx.lineWidth = 3.0;
  for (let c = 0; c < 4; c++) {
    let cx = Math.floor(hash2d(c * 13, 7) * ASPH_RES);
    let cy = Math.floor(hash2d(c * 29, 19) * ASPH_RES);
    asphCtx.beginPath();
    asphRCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    asphRCtx.moveTo(cx, cy);
    for (let s = 0; s < 14; s++) {
      cx += (hash2d(c * 71 + s, 3) - 0.45) * 48;
      cy += (hash2d(c * 37 + s, 11) - 0.5) * 44;
      asphCtx.lineTo(cx, cy);
      asphRCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
    asphRCtx.stroke();
  }

  // Normal map from 1024x1024 heightfield
  for (let y = 0; y < ASPH_RES; y++) {
    const yuRow = ((y + ASPH_MASK) & ASPH_MASK) * ASPH_RES;
    const ydRow = ((y + 1) & ASPH_MASK) * ASPH_RES;
    const yRow = y * ASPH_RES;
    for (let x = 0; x < ASPH_RES; x++) {
      const xl = heights[yRow + ((x + ASPH_MASK) & ASPH_MASK)];
      const xr = heights[yRow + ((x + 1) & ASPH_MASK)];
      const yu = heights[yuRow + x];
      const yd = heights[ydRow + x];
      const dx = (xl - xr) * 2.45;
      const dy = (yu - yd) * 2.45;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const p = (yRow + x) * 4;
      imgN.data[p] = Math.floor((dx * inv * 0.5 + 0.5) * 255);
      imgN.data[p + 1] = Math.floor((dy * inv * 0.5 + 0.5) * 255);
      imgN.data[p + 2] = Math.floor((dz * inv * 0.5 + 0.5) * 255);
      imgN.data[p + 3] = 255;
    }
  }
  asphNCtx.putImageData(imgN, 0, 0);

  const asphaltAlbedo = track(configureTex(asphC, true, aniso, 12, 12));
  const asphaltRoughness = track(configureTex(asphRC, false, aniso, 12, 12));
  const asphaltNormal = track(configureTex(asphNC, false, aniso, 12, 12));

  // 2. Crash Test Lab Calibrated Architectural Concrete Floor (fine smooth grain, zero blocky spots)
  const [labC, labCtx] = makeCanvas(1024, 1024);
  const labImg = labCtx.createImageData(1024, 1024);
  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const fine = hash2d(x, y);
      const med = hash2d(x >> 3, y >> 3);
      const broad = Math.sin(x * 0.012) * Math.cos(y * 0.012) * 0.5 + 0.5;
      const lum = Math.floor(66 + fine * 8 + med * 6 + broad * 5);
      const p = (y * 1024 + x) * 4;
      labImg.data[p] = lum;
      labImg.data[p + 1] = lum + 2;
      labImg.data[p + 2] = lum + 5;
      labImg.data[p + 3] = 255;
    }
  }
  labCtx.putImageData(labImg, 0, 0);

  // Subtle architectural expansion joint grid (1m minor, 5m major)
  labCtx.strokeStyle = 'rgba(20, 24, 30, 0.22)';
  labCtx.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 256) {
    labCtx.beginPath();
    labCtx.moveTo(i, 0);
    labCtx.lineTo(i, 1024);
    labCtx.stroke();
    labCtx.beginPath();
    labCtx.moveTo(0, i);
    labCtx.lineTo(1024, i);
    labCtx.stroke();
  }
  labCtx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  labCtx.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 128) {
    labCtx.beginPath();
    labCtx.moveTo(i, 0);
    labCtx.lineTo(i, 1024);
    labCtx.stroke();
    labCtx.beginPath();
    labCtx.moveTo(0, i);
    labCtx.lineTo(1024, i);
    labCtx.stroke();
  }
  // Subtle amber engineering fiducial crosshairs
  labCtx.strokeStyle = 'rgba(245, 158, 11, 0.36)';
  labCtx.lineWidth = 2;
  for (let y = 256; y < 1024; y += 512) {
    for (let x = 256; x < 1024; x += 512) {
      labCtx.beginPath();
      labCtx.moveTo(x - 10, y);
      labCtx.lineTo(x + 10, y);
      labCtx.moveTo(x, y - 10);
      labCtx.lineTo(x, y + 10);
      labCtx.stroke();
    }
  }
  // Proportional repeat matching 120m x 180m slab -> exact square 5m tiles
  const labFloorAlbedo = track(configureTex(labC, true, aniso, 24, 36));

  const [labRC, labRCtx] = makeCanvas(512, 512);
  const labRImg = labRCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const fine = hash2d(x, y);
      const med = hash2d(x >> 3, y >> 3);
      // Smooth matte epoxy-concrete roughness range (0.76 - 0.90)
      const v = Math.floor(194 + fine * 20 + med * 16);
      const p = (y * 512 + x) * 4;
      labRImg.data[p] = v;
      labRImg.data[p + 1] = v;
      labRImg.data[p + 2] = v;
      labRImg.data[p + 3] = 255;
    }
  }
  labRCtx.putImageData(labRImg, 0, 0);
  const labFloorRoughness = track(configureTex(labRC, false, aniso, 24, 36));

  // 3. Crash Barrier High-Contrast Fiducial Chevron Texture
  const [chevC, chevCtx] = makeCanvas(512, 256);
  chevCtx.fillStyle = '#e5a00d';
  chevCtx.fillRect(0, 0, 512, 256);
  chevCtx.fillStyle = '#181a1f';
  for (let i = -256; i < 768; i += 64) {
    chevCtx.beginPath();
    chevCtx.moveTo(i, 0);
    chevCtx.lineTo(i + 32, 0);
    chevCtx.lineTo(i - 96, 256);
    chevCtx.lineTo(i - 128, 256);
    chevCtx.closePath();
    chevCtx.fill();
  }
  // White calibration border + crash test fiducial circle
  chevCtx.fillStyle = '#f3f4f6';
  chevCtx.fillRect(0, 0, 512, 18);
  chevCtx.fillRect(0, 238, 512, 18);
  // Circular yellow/black optical tracking targets
  for (const cx of [128, 256, 384]) {
    chevCtx.beginPath();
    chevCtx.arc(cx, 128, 28, 0, Math.PI * 2);
    chevCtx.fillStyle = '#f59e0b';
    chevCtx.fill();
    chevCtx.fillStyle = '#111318';
    chevCtx.beginPath();
    chevCtx.moveTo(cx, 128);
    chevCtx.arc(cx, 128, 28, 0, Math.PI / 2);
    chevCtx.closePath();
    chevCtx.fill();
    chevCtx.beginPath();
    chevCtx.moveTo(cx, 128);
    chevCtx.arc(cx, 128, 28, Math.PI, Math.PI * 1.5);
    chevCtx.closePath();
    chevCtx.fill();
    chevCtx.strokeStyle = '#ffffff';
    chevCtx.lineWidth = 3;
    chevCtx.beginPath();
    chevCtx.arc(cx, 128, 28, 0, Math.PI * 2);
    chevCtx.stroke();
  }
  const barrierChevron = track(configureTex(chevC, true, aniso, 1, 1));

  // 4. Concrete Albedo
  const [concC, concCtx] = makeCanvas(512, 512);
  concCtx.fillStyle = '#7e838a';
  concCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = hash2d(i, 4.1) * 512;
    const y = hash2d(i, 8.7) * 512;
    const v = 105 + Math.floor(hash2d(i, 1.9) * 42);
    concCtx.fillStyle = `rgba(${v},${v},${v},0.4)`;
    concCtx.fillRect(x, y, 3, 3);
  }
  concCtx.strokeStyle = 'rgba(0,0,0,0.12)';
  concCtx.lineWidth = 2;
  concCtx.strokeRect(2, 2, 508, 252);
  concCtx.strokeRect(2, 256, 508, 252);
  const concreteAlbedo = track(configureTex(concC, true, aniso, 2, 2));

  // 5. Tire Tread Albedo & Normal
  const [treadC, treadCtx] = makeCanvas(256, 512);
  const [treadNC, treadNCtx] = makeCanvas(256, 512);
  treadCtx.fillStyle = '#1b1d20';
  treadCtx.fillRect(0, 0, 256, 512);
  treadNCtx.fillStyle = 'rgb(128,128,255)';
  treadNCtx.fillRect(0, 0, 256, 512);
  // Circumferential rain grooves
  for (const gx of [68, 128, 188]) {
    treadCtx.fillStyle = '#0d0e10';
    treadCtx.fillRect(gx - 6, 0, 12, 512);
    treadNCtx.fillStyle = 'rgb(95,128,220)';
    treadNCtx.fillRect(gx - 6, 0, 6, 512);
    treadNCtx.fillStyle = 'rgb(160,128,220)';
    treadNCtx.fillRect(gx, 0, 6, 512);
  }
  // Angled shoulder sipes
  treadCtx.strokeStyle = '#0e0f11';
  treadCtx.lineWidth = 6;
  treadNCtx.strokeStyle = 'rgb(128,90,210)';
  treadNCtx.lineWidth = 6;
  for (let y = 0; y < 512; y += 28) {
    treadCtx.beginPath();
    treadCtx.moveTo(0, y);
    treadCtx.lineTo(62, y + 14);
    treadCtx.moveTo(256, y);
    treadCtx.lineTo(194, y + 14);
    treadCtx.stroke();

    treadNCtx.beginPath();
    treadNCtx.moveTo(0, y);
    treadNCtx.lineTo(62, y + 14);
    treadNCtx.moveTo(256, y);
    treadNCtx.lineTo(194, y + 14);
    treadNCtx.stroke();
  }
  const tireTreadAlbedo = track(configureTex(treadC, true, aniso, 1, 4));
  const tireTreadNormal = track(configureTex(treadNC, false, aniso, 1, 4));

  // 6. Ventilated Cross-Drilled Brake Rotor Texture
  const [rotC, rotCtx] = makeCanvas(256, 256);
  rotCtx.fillStyle = '#8b929b';
  rotCtx.fillRect(0, 0, 256, 256);
  // Concentric brushed steel wear rings
  for (let r = 46; r < 124; r += 2) {
    const shade = 128 + Math.floor(Math.sin(r * 0.7) * 18);
    rotCtx.strokeStyle = `rgb(${shade},${shade},${shade + 4})`;
    rotCtx.lineWidth = 1.5;
    rotCtx.beginPath();
    rotCtx.arc(128, 128, r, 0, Math.PI * 2);
    rotCtx.stroke();
  }
  // Cross-drilled ventilation holes
  rotCtx.fillStyle = '#24272c';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const rad = 64 + j * 18;
      const aa = a + j * 0.08;
      rotCtx.beginPath();
      rotCtx.arc(128 + Math.cos(aa) * rad, 128 + Math.sin(aa) * rad, 3.2, 0, Math.PI * 2);
      rotCtx.fill();
    }
  }
  const brakeRotorAlbedo = track(configureTex(rotC, true, aniso, 1, 1));

  // 7. Automotive Clearcoat Metallic Flake Micro-Normal
  const [flkC, flkCtx] = makeCanvas(256, 256);
  const flkData = flkCtx.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const rx = (hash2d(i, 11.1) - 0.5) * 14;
    const ry = (hash2d(i, 23.7) - 0.5) * 14;
    const p = i * 4;
    flkData.data[p] = Math.floor(128 + rx);
    flkData.data[p + 1] = Math.floor(128 + ry);
    flkData.data[p + 2] = 252;
    flkData.data[p + 3] = 255;
  }
  flkCtx.putImageData(flkData, 0, 0);
  const paintMicroNormal = track(configureTex(flkC, false, aniso, 8, 8));

  // 8. Procedural Spiderweb / Voronoi Laminated Glass Crack Map
  const [gcC, gcCtx] = makeCanvas(512, 512);
  const [gcnC, gcnCtx] = makeCanvas(512, 512);
  gcCtx.fillStyle = '#000000';
  gcCtx.fillRect(0, 0, 512, 512);
  gcnCtx.fillStyle = 'rgb(128,128,255)';
  gcnCtx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  // Radial fracture lines
  const rays = 26;
  for (let i = 0; i < rays; i++) {
    let angle = (i / rays) * Math.PI * 2 + (hash2d(i, 5.5) - 0.5) * 0.14;
    let px = cx;
    let py = cy;
    gcCtx.strokeStyle = 'rgba(255,255,255,0.92)';
    gcCtx.lineWidth = 1.6;
    gcnCtx.strokeStyle = i % 2 === 0 ? 'rgb(210,80,220)' : 'rgb(60,190,220)';
    gcnCtx.lineWidth = 2.4;
    gcCtx.beginPath();
    gcnCtx.beginPath();
    gcCtx.moveTo(px, py);
    gcnCtx.moveTo(px, py);
    for (let s = 1; s <= 12; s++) {
      angle += (hash2d(i * 13 + s, 9.2) - 0.5) * 0.22;
      const step = 16 + hash2d(i, s * 3.1) * 18;
      px += Math.cos(angle) * step;
      py += Math.sin(angle) * step;
      gcCtx.lineTo(px, py);
      gcnCtx.lineTo(px, py);
    }
    gcCtx.stroke();
    gcnCtx.stroke();
  }
  // Concentric spiderweb rings
  for (let ring = 1; ring <= 8; ring++) {
    const baseR = ring * 26;
    gcCtx.strokeStyle = `rgba(255,255,255,${Math.max(0.25, 0.9 - ring * 0.08)})`;
    gcCtx.lineWidth = 1.2;
    gcCtx.beginPath();
    for (let i = 0; i <= rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const r = baseR + (hash2d(ring, i) - 0.5) * 14;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) gcCtx.moveTo(x, y);
      else gcCtx.lineTo(x, y);
    }
    gcCtx.closePath();
    gcCtx.stroke();
  }
  // Impact star core
  const starGrad = gcCtx.createRadialGradient(cx, cy, 2, cx, cy, 42);
  starGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  starGrad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  starGrad.addColorStop(1, 'rgba(255,255,255,0)');
  gcCtx.fillStyle = starGrad;
  gcCtx.fillRect(0, 0, 512, 512);

  const glassCrackAlpha = track(configureTex(gcC, false, aniso, 1, 1));
  const glassCrackNormal = track(configureTex(gcnC, false, aniso, 1, 1));

  // 8B. Stage-2 Heavily Crazed / Buckled Laminated Glass Alpha Map
  const [gchC, gchCtx] = makeCanvas(512, 512);
  gchCtx.drawImage(gcC, 0, 0);
  // Secondary shatter center + dense milky micro-spiderweb crazing
  for (const [scx, scy] of [
    [256, 256],
    [164, 214],
    [352, 290],
  ]) {
    const coreGrad = gchCtx.createRadialGradient(scx, scy, 4, scx, scy, 130);
    coreGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
    coreGrad.addColorStop(0.45, 'rgba(235,245,255,0.55)');
    coreGrad.addColorStop(1, 'rgba(255,255,255,0.08)');
    gchCtx.fillStyle = coreGrad;
    gchCtx.fillRect(0, 0, 512, 512);

    gchCtx.strokeStyle = 'rgba(255,255,255,0.85)';
    gchCtx.lineWidth = 1.3;
    for (let i = 0; i < 22; i++) {
      let a = (i / 22) * Math.PI * 2 + hash2d(i, scx) * 0.25;
      let x = scx;
      let y = scy;
      gchCtx.beginPath();
      gchCtx.moveTo(x, y);
      for (let s = 1; s <= 9; s++) {
        a += (hash2d(i * 17 + s, scy) - 0.5) * 0.34;
        const step = 12 + hash2d(scx + i, s) * 20;
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        gchCtx.lineTo(x, y);
      }
      gchCtx.stroke();
    }
  }
  const glassCrackHeavyAlpha = track(configureTex(gchC, false, aniso, 1, 1));

  // 8C. Procedural Automotive Paint Scratch/Abrasion Mask & Crumpled Sheet-Metal Normal Map
  // R = abrasion / flake-off mask (scratches + chipped clusters)
  // G = crumpled metal crease ridge intensity (darkens fold valleys)
  // B = brushed bare-steel directional micro-grain
  const dmgSize = 512;
  const [dmgC, dmgCtx] = makeCanvas(dmgSize, dmgSize);
  const [dmgNC, dmgNCtx] = makeCanvas(dmgSize, dmgSize);
  const dmgImg = dmgCtx.createImageData(dmgSize, dmgSize);
  const dmgNImg = dmgNCtx.createImageData(dmgSize, dmgSize);
  const dmgHeight = new Float32Array(dmgSize * dmgSize);

  const smoothValNoise = (fx: number, fy: number, period: number): number => {
    const x0 = Math.floor(fx) % period;
    const y0 = Math.floor(fy) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const tx = fx - Math.floor(fx);
    const ty = fy - Math.floor(fy);
    const ux = tx * tx * (3 - 2 * tx);
    const uy = ty * ty * (3 - 2 * ty);
    const n00 = hash2d(x0, y0);
    const n10 = hash2d(x1, y0);
    const n01 = hash2d(x0, y1);
    const n11 = hash2d(x1, y1);
    const nx0 = n00 + (n10 - n00) * ux;
    const nx1 = n01 + (n11 - n01) * ux;
    return nx0 + (nx1 - nx0) * uy;
  };

  for (let y = 0; y < dmgSize; y++) {
    for (let x = 0; x < dmgSize; x++) {
      const u = x / dmgSize;
      const v = y / dmgSize;
      // Multi-octave cellular-like sheet metal crumple ridges
      const c1 = smoothValNoise(u * 8, v * 8, 8);
      const c2 = smoothValNoise(u * 16 + 3.1, v * 16 + 1.7, 16);
      const c3 = smoothValNoise(u * 32 + 7.4, v * 32 + 5.2, 32);
      const ridge1 = 1 - Math.abs(c1 * 2 - 1);
      const ridge2 = 1 - Math.abs(c2 * 2 - 1);
      const crumple = Math.pow(ridge1, 2.2) * 0.6 + Math.pow(ridge2, 2.4) * 0.4;

      // Chipped paint flake noise + brushed steel grain along horizontal impact streak axis
      const chipNoise = c1 * 0.45 + c2 * 0.35 + c3 * 0.2;
      const brushed = smoothValNoise(u * 6, v * 96, 96) * 0.6 + hash2d(x, y >> 1) * 0.4;

      const idx = y * dmgSize + x;
      dmgHeight[idx] = crumple * 0.85 + c3 * 0.15;

      const p = idx * 4;
      dmgImg.data[p] = Math.floor(Math.min(255, chipNoise * 255));
      dmgImg.data[p + 1] = Math.floor(Math.min(255, crumple * 255));
      dmgImg.data[p + 2] = Math.floor(Math.min(255, brushed * 255));
      dmgImg.data[p + 3] = 255;
    }
  }
  dmgCtx.putImageData(dmgImg, 0, 0);

  // Overlay crisp directional scraping/gouge scratches into the R channel & heightfield
  dmgCtx.globalCompositeOperation = 'lighter';
  for (let s = 0; s < 140; s++) {
    const sx = hash2d(s, 2.3) * dmgSize;
    const sy = hash2d(s, 7.9) * dmgSize;
    const len = 36 + hash2d(s, 14.1) * 145;
    const angle = (hash2d(s, 19.7) - 0.5) * 0.34;
    const ex = sx + Math.cos(angle) * len;
    const ey = sy + Math.sin(angle) * len;
    const alpha = 0.24 + hash2d(s, 27.3) * 0.48;
    const lw = 0.9 + hash2d(s, 33.1) * 2.2;
    dmgCtx.strokeStyle = `rgba(220, 35, 70, ${alpha.toFixed(2)})`;
    dmgCtx.lineWidth = lw;
    for (const ox of [-dmgSize, 0, dmgSize]) {
      for (const oy of [-dmgSize, 0, dmgSize]) {
        dmgCtx.beginPath();
        dmgCtx.moveTo(sx + ox, sy + oy);
        dmgCtx.lineTo(ex + ox, ey + oy);
        dmgCtx.stroke();
      }
    }
  }
  dmgCtx.globalCompositeOperation = 'source-over';

  // Blend scratch gouges back into heightfield so normal map catches crisp specular scratch glints
  const scratchedData = dmgCtx.getImageData(0, 0, dmgSize, dmgSize).data;
  for (let i = 0; i < dmgSize * dmgSize; i++) {
    const scratchVal = scratchedData[i * 4] / 255;
    dmgHeight[i] = dmgHeight[i] * 0.78 - scratchVal * 0.28;
  }

  for (let y = 0; y < dmgSize; y++) {
    for (let x = 0; x < dmgSize; x++) {
      const xl = dmgHeight[y * dmgSize + ((x + dmgSize - 1) & (dmgSize - 1))];
      const xr = dmgHeight[y * dmgSize + ((x + 1) & (dmgSize - 1))];
      const yu = dmgHeight[((y + dmgSize - 1) & (dmgSize - 1)) * dmgSize + x];
      const yd = dmgHeight[((y + 1) & (dmgSize - 1)) * dmgSize + x];
      const dx = (xl - xr) * 4.4;
      const dy = (yu - yd) * 4.4;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const p = (y * dmgSize + x) * 4;
      dmgNImg.data[p] = Math.floor((dx * inv * 0.5 + 0.5) * 255);
      dmgNImg.data[p + 1] = Math.floor((dy * inv * 0.5 + 0.5) * 255);
      dmgNImg.data[p + 2] = Math.floor((dz * inv * 0.5 + 0.5) * 255);
      dmgNImg.data[p + 3] = 255;
    }
  }
  dmgNCtx.putImageData(dmgNImg, 0, 0);

  const paintDamageMask = track(configureTex(dmgC, false, aniso, 2, 2));
  const paintDamageNormal = track(configureTex(dmgNC, false, aniso, 2, 2));

  // 8D. Procedural Hexagonal Honeycomb Automotive Radiator Grille Texture
  const [grC, grCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#07090c';
  grCtx.fillRect(0, 0, 256, 256);
  const hexR = 14;
  const hexW = hexR * Math.sqrt(3);
  const hexH = hexR * 1.5;
  grCtx.lineWidth = 3.2;
  for (let row = -1; row < 256 / hexH + 2; row++) {
    for (let col = -1; col < 256 / hexW + 2; col++) {
      const hx = col * hexW + (row % 2 === 0 ? 0 : hexW * 0.5);
      const hy = row * hexH;
      grCtx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + Math.PI / 6;
        const px = hx + Math.cos(a) * (hexR - 1.5);
        const py = hy + Math.sin(a) * (hexR - 1.5);
        if (k === 0) grCtx.moveTo(px, py);
        else grCtx.lineTo(px, py);
      }
      grCtx.closePath();
      grCtx.fillStyle = '#090b0f';
      grCtx.fill();
      grCtx.strokeStyle = '#252b34';
      grCtx.stroke();
    }
  }
  const grilleMeshAlbedo = track(configureTex(grC, true, aniso, 3, 1.5));

  // 9. Realistic Grounded Vehicle-Footprint Ambient Occlusion Contact Shadow (pure radial gradients, zero ctx.filter)
  const [csC, csCtx] = makeCanvas(256, 256);
  csCtx.clearRect(0, 0, 256, 256);

  const drawEllipticalOcclusion = (
    cxPt: number,
    cyPt: number,
    rx: number,
    ry: number,
    stops: [number, string][]
  ) => {
    csCtx.save();
    csCtx.translate(cxPt, cyPt);
    csCtx.scale(rx, ry);
    const g = csCtx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [offset, color] of stops) {
      g.addColorStop(offset, color);
    }
    csCtx.fillStyle = g;
    csCtx.beginPath();
    csCtx.arc(0, 0, 1, 0, Math.PI * 2);
    csCtx.fill();
    csCtx.restore();
  };

  // Broad soft ambient penumbra around the vehicle perimeter
  drawEllipticalOcclusion(128, 128, 122, 124, [
    [0, 'rgba(0,0,0,0.58)'],
    [0.52, 'rgba(0,0,0,0.40)'],
    [0.78, 'rgba(0,0,0,0.14)'],
    [1, 'rgba(0,0,0,0)'],
  ]);

  // Deep under-chassis ambient occlusion core (soft feathered elliptical footprint)
  drawEllipticalOcclusion(128, 128, 86, 102, [
    [0, 'rgba(0,0,0,0.78)'],
    [0.58, 'rgba(0,0,0,0.62)'],
    [0.84, 'rgba(0,0,0,0.20)'],
    [1, 'rgba(0,0,0,0)'],
  ]);

  // Subtle dark contact patches directly under the four wheel wells
  const wheelPatchCoords: [number, number][] = [
    [58, 66],
    [198, 66],
    [58, 190],
    [198, 190],
  ];
  for (const [wx, wy] of wheelPatchCoords) {
    drawEllipticalOcclusion(wx, wy, 28, 34, [
      [0, 'rgba(0,0,0,0.68)'],
      [0.45, 'rgba(0,0,0,0.34)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
  }

  const contactShadow = track(configureTex(csC, true, 1, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Soft Particle Sprite (Smoke / Steam / Dust)
  const [pC, pCtx] = makeCanvas(128, 128);
  const pGrad = pCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  pGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  pGrad.addColorStop(0.45, 'rgba(255,255,255,0.42)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 128, 128);
  const particleSoft = track(configureTex(pC, true, 1, 1, 1));
  particleSoft.wrapS = THREE.ClampToEdgeWrapping;
  particleSoft.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Tire Skid Mark Texture
  const [skC, skCtx] = makeCanvas(64, 64);
  const skGrad = skCtx.createLinearGradient(0, 0, 64, 0);
  skGrad.addColorStop(0, 'rgba(10,10,12,0)');
  skGrad.addColorStop(0.18, 'rgba(10,10,12,0.82)');
  skGrad.addColorStop(0.45, 'rgba(14,14,16,0.55)');
  skGrad.addColorStop(0.55, 'rgba(14,14,16,0.55)');
  skGrad.addColorStop(0.82, 'rgba(10,10,12,0.82)');
  skGrad.addColorStop(1, 'rgba(10,10,12,0)');
  skCtx.fillStyle = skGrad;
  skCtx.fillRect(0, 0, 64, 64);
  const skidMark = track(configureTex(skC, true, aniso, 1, 1));

  // 12. Concrete Normal & Roughness (512x512 formwork & micro-aggregate)
  const [concNC, concNCtx] = makeCanvas(512, 512);
  const [concRC, concRCtx] = makeCanvas(512, 512);
  const cH = new Float32Array(512 * 512);
  const cRImg = concRCtx.createImageData(512, 512);
  const cNImg = concNCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    const seamY = y % 256 < 3 ? -0.35 : 0;
    for (let x = 0; x < 512; x++) {
      const seamX = x % 256 < 3 ? -0.35 : 0;
      const h =
        hash2d(x, y) * 0.35 +
        hash2d(x >> 2, y >> 2) * 0.35 +
        hash2d(x >> 4, y >> 4) * 0.3 +
        Math.min(seamX, seamY);
      const idx = y * 512 + x;
      cH[idx] = h;
      const rv = Math.floor(Math.min(250, Math.max(155, 206 - h * 42)));
      const p = idx * 4;
      cRImg.data[p] = rv;
      cRImg.data[p + 1] = rv;
      cRImg.data[p + 2] = rv;
      cRImg.data[p + 3] = 255;
    }
  }
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const xl = cH[y * 512 + ((x + 511) & 511)];
      const xr = cH[y * 512 + ((x + 1) & 511)];
      const yu = cH[((y + 511) & 511) * 512 + x];
      const yd = cH[((y + 1) & 511) * 512 + x];
      const dx = (xl - xr) * 1.85;
      const dy = (yu - yd) * 1.85;
      const inv = 1 / Math.hypot(dx, dy, 1.0);
      const p = (y * 512 + x) * 4;
      cNImg.data[p] = Math.floor((dx * inv * 0.5 + 0.5) * 255);
      cNImg.data[p + 1] = Math.floor((dy * inv * 0.5 + 0.5) * 255);
      cNImg.data[p + 2] = Math.floor((inv * 0.5 + 0.5) * 255);
      cNImg.data[p + 3] = 255;
    }
  }
  concRCtx.putImageData(cRImg, 0, 0);
  concNCtx.putImageData(cNImg, 0, 0);
  const concreteNormal = track(configureTex(concNC, false, aniso, 4, 4));
  const concreteRoughness = track(configureTex(concRC, false, aniso, 4, 4));

  // 13. Off-Road Gravel & Dirt PBR (512x512 pebble & compacted soil)
  const [grvAC, grvACtx] = makeCanvas(512, 512);
  const [grvNC, grvNCtx] = makeCanvas(512, 512);
  const [grvRC, grvRCtx] = makeCanvas(512, 512);
  const gAImg = grvACtx.createImageData(512, 512);
  const gRImg = grvRCtx.createImageData(512, 512);
  const gNImg = grvNCtx.createImageData(512, 512);
  const gH = new Float32Array(512 * 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const pebble = hash2d(x >> 2, y >> 2);
      const grit = hash2d(x, y);
      const soil = hash2d(x >> 5, y >> 5);
      const h = grit * 0.35 + pebble * 0.45 + soil * 0.2;
      const idx = y * 512 + x;
      gH[idx] = h;
      const p = idx * 4;
      // Warm dusty earth + lighter limestone gravel pebbles
      const isStone = pebble > 0.62 ? 1 : 0;
      gAImg.data[p] = Math.floor(82 + h * 54 + isStone * 24);
      gAImg.data[p + 1] = Math.floor(72 + h * 46 + isStone * 22);
      gAImg.data[p + 2] = Math.floor(58 + h * 36 + isStone * 20);
      gAImg.data[p + 3] = 255;
      const rv = Math.floor(205 + (1 - h) * 44);
      gRImg.data[p] = rv;
      gRImg.data[p + 1] = rv;
      gRImg.data[p + 2] = rv;
      gRImg.data[p + 3] = 255;
    }
  }
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const xl = gH[y * 512 + ((x + 511) & 511)];
      const xr = gH[y * 512 + ((x + 1) & 511)];
      const yu = gH[((y + 511) & 511) * 512 + x];
      const yd = gH[((y + 1) & 511) * 512 + x];
      const dx = (xl - xr) * 3.1;
      const dy = (yu - yd) * 3.1;
      const inv = 1 / Math.hypot(dx, dy, 1.0);
      const p = (y * 512 + x) * 4;
      gNImg.data[p] = Math.floor((dx * inv * 0.5 + 0.5) * 255);
      gNImg.data[p + 1] = Math.floor((dy * inv * 0.5 + 0.5) * 255);
      gNImg.data[p + 2] = Math.floor((inv * 0.5 + 0.5) * 255);
      gNImg.data[p + 3] = 255;
    }
  }
  grvACtx.putImageData(gAImg, 0, 0);
  grvRCtx.putImageData(gRImg, 0, 0);
  grvNCtx.putImageData(gNImg, 0, 0);
  const gravelAlbedo = track(configureTex(grvAC, true, aniso, 16, 16));
  const gravelNormal = track(configureTex(grvNC, false, aniso, 16, 16));
  const gravelRoughness = track(configureTex(grvRC, false, aniso, 16, 16));

  // 14. Automotive Metallic Paint Flake Micro-Roughness (256x256 subtle sparkle modulation)
  const [flakeRoughC, flakeRoughCtx] = makeCanvas(256, 256);
  const flakeRoughImg = flakeRoughCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const r1 = hash2d(x * 1.7, y * 1.7);
      const r2 = hash2d((x >> 1) * 3.1, (y >> 1) * 3.1);
      // Base white (~232) so material.roughness controls average; subtle darker metallic flake micro-glints (~178..248)
      const val = r1 > 0.86 ? Math.floor(178 + r2 * 24) : Math.floor(224 + r2 * 24);
      const p = (y * 256 + x) * 4;
      flakeRoughImg.data[p] = val;
      flakeRoughImg.data[p + 1] = val;
      flakeRoughImg.data[p + 2] = val;
      flakeRoughImg.data[p + 3] = 255;
    }
  }
  flakeRoughCtx.putImageData(flakeRoughImg, 0, 0);
  const metallicFlakeRoughness = track(configureTex(flakeRoughC, false, aniso, 10, 10));

  return {
    asphaltAlbedo,
    asphaltNormal,
    asphaltRoughness,
    labFloorAlbedo,
    labFloorRoughness,
    barrierChevron,
    concreteAlbedo,
    concreteNormal,
    concreteRoughness,
    gravelAlbedo,
    gravelNormal,
    gravelRoughness,
    tireTreadAlbedo,
    tireTreadNormal,
    brakeRotorAlbedo,
    paintMicroNormal,
    metallicFlakeRoughness,
    paintDamageMask,
    paintDamageNormal,
    grilleMeshAlbedo,
    glassCrackAlpha,
    glassCrackHeavyAlpha,
    glassCrackNormal,
    contactShadow,
    particleSoft,
    skidMark,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
