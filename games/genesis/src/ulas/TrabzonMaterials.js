import * as THREE from 'three';

/**
 * Color palette for Ulaş Birinci (Trabzonlu Denizci / Gemi İnşa Mühendisi)
 */
export const TRABZON_PALETTE = Object.freeze({
  skin: 0xe3b59a,
  hairBeard: 0x261c17,
  jacketNavy: 0x1b2b44,
  jacketTrim: 0x2a3f61,
  sweaterCream: 0xe4ddc8,
  bordo: 0x7a1731,
  karadenizBlue: 0x469fd9,
  trousersCharcoal: 0x252a33,
  bootLeather: 0x2a2f3a,
  bootSoleOchre: 0xc98a2e,
  brassMetal: 0xcfa44e,
  backpackOlive: 0x2f3b35,
  ropeTan: 0xcbb68c,
  reflectiveSilver: 0xd5dce8,
});

function hasCanvas() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function createKesanTexture(size = 256) {
  if (!hasCanvas()) return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#181a22';
  ctx.fillRect(0, 0, size, size);

  const bands = [
    [0.14, 0.06, '#7a1731'],
    [0.20, 0.04, '#e8e0ce'],
    [0.24, 0.06, '#3a98d4'],
    [0.30, 0.04, '#e8e0ce'],
    [0.34, 0.06, '#7a1731'],
    [0.54, 0.06, '#7a1731'],
    [0.60, 0.04, '#e8e0ce'],
    [0.64, 0.06, '#3a98d4'],
    [0.70, 0.04, '#e8e0ce'],
    [0.74, 0.06, '#7a1731'],
  ];
  for (const [y0, h, col] of bands) {
    ctx.fillStyle = col;
    ctx.fillRect(0, Math.round(y0 * size), size, Math.round(h * size));
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let x = 0; x < size; x += 6) {
    ctx.fillRect(x, 0, 1, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFabricBump(size = 256, mode = 'knit') {
  if (!hasCanvas()) return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (mode === 'knit') {
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = '#a8a8a8';
      ctx.fillRect(x, 0, 3, size);
      ctx.fillStyle = '#606060';
      ctx.fillRect(x + 4, 0, 2, size);
    }
  } else if (mode === 'ripstop') {
    ctx.strokeStyle = 'rgba(200,200,200,0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 12) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i, size);
      ctx.moveTo(0, i); ctx.lineTo(size, i);
      ctx.stroke();
    }
  } else {
    // Boot tread
    for (let y = 0; y < size; y += 16) {
      for (let x = 0; x < size; x += 16) {
        ctx.fillStyle = ((x / 16 + y / 16) % 2 === 0) ? '#c8c8c8' : '#404040';
        ctx.fillRect(x, y, 14, 14);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the PBR material library for Ulaş Birinci (Trabzonlu 3D Character).
 */
export function createTrabzonMaterials() {
  const textures = [];
  const track = (t) => {
    if (t) textures.push(t);
    return t;
  };

  const kesanMap = track(createKesanTexture(256));
  const knitBump = track(createFabricBump(256, 'knit'));
  const ripstopBump = track(createFabricBump(256, 'ripstop'));
  const treadBump = track(createFabricBump(256, 'tread'));

  const materials = {
    skin: new THREE.MeshPhysicalMaterial({
      name: 'Ulas_Skin',
      color: TRABZON_PALETTE.skin,
      roughness: 0.56,
      metalness: 0.0,
      clearcoat: 0.08,
      clearcoatRoughness: 0.65,
    }),

    hairBeard: new THREE.MeshStandardMaterial({
      name: 'Ulas_HairBeard',
      color: TRABZON_PALETTE.hairBeard,
      roughness: 0.78,
      metalness: 0.02,
      bumpMap: knitBump,
      bumpScale: 0.0012,
    }),

    jacketNavy: new THREE.MeshPhysicalMaterial({
      name: 'Ulas_RainJacket',
      color: TRABZON_PALETTE.jacketNavy,
      roughness: 0.44,
      metalness: 0.04,
      clearcoat: 0.25,
      clearcoatRoughness: 0.38,
      bumpMap: ripstopBump,
      bumpScale: 0.001,
    }),

    sweaterCream: new THREE.MeshStandardMaterial({
      name: 'Ulas_FishermanSweater',
      color: TRABZON_PALETTE.sweaterCream,
      roughness: 0.88,
      metalness: 0.0,
      bumpMap: knitBump,
      bumpScale: 0.0022,
    }),

    kesanScarf: new THREE.MeshStandardMaterial({
      name: 'Ulas_KesanScarf',
      color: 0xffffff,
      map: kesanMap,
      roughness: 0.84,
      metalness: 0.0,
      bumpMap: knitBump,
      bumpScale: 0.0016,
    }),

    bordoAccent: new THREE.MeshStandardMaterial({
      name: 'Ulas_BordoAccent',
      color: TRABZON_PALETTE.bordo,
      roughness: 0.72,
      metalness: 0.02,
      bumpMap: knitBump,
      bumpScale: 0.0014,
    }),

    maviAccent: new THREE.MeshStandardMaterial({
      name: 'Ulas_MaviAccent',
      color: TRABZON_PALETTE.karadenizBlue,
      roughness: 0.68,
      metalness: 0.04,
      bumpMap: knitBump,
      bumpScale: 0.0014,
    }),

    trousers: new THREE.MeshStandardMaterial({
      name: 'Ulas_WorkTrousers',
      color: TRABZON_PALETTE.trousersCharcoal,
      roughness: 0.82,
      metalness: 0.02,
      bumpMap: ripstopBump,
      bumpScale: 0.0012,
    }),

    boots: new THREE.MeshStandardMaterial({
      name: 'Ulas_DeckBoots',
      color: TRABZON_PALETTE.bootLeather,
      roughness: 0.46,
      metalness: 0.06,
    }),

    bootSole: new THREE.MeshStandardMaterial({
      name: 'Ulas_BootSole',
      color: TRABZON_PALETTE.bootSoleOchre,
      roughness: 0.84,
      metalness: 0.02,
      bumpMap: treadBump,
      bumpScale: 0.0025,
    }),

    brassMetal: new THREE.MeshStandardMaterial({
      name: 'Ulas_BrassHardware',
      color: TRABZON_PALETTE.brassMetal,
      roughness: 0.28,
      metalness: 0.86,
    }),

    backpack: new THREE.MeshStandardMaterial({
      name: 'Ulas_MaritimePack',
      color: TRABZON_PALETTE.backpackOlive,
      roughness: 0.76,
      metalness: 0.04,
      bumpMap: ripstopBump,
      bumpScale: 0.0015,
    }),

    // Subtle status beacon LED on rescue pack (responds to setEnergy)
    beaconLed: new THREE.MeshStandardMaterial({
      name: 'Ulas_RescueBeacon',
      color: 0x469fd9,
      emissive: new THREE.Color(0x469fd9),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),

    // Real-time procedural stylized face surface (CanvasTexture from TrabzonExpressions)
    faceDisplay: new THREE.MeshStandardMaterial({
      name: 'Ulas_FaceSurface',
      color: 0xffffff,
      roughness: 0.54,
      metalness: 0.0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  };

  const _lowCol = new THREE.Color(0xd94b5a);
  const _highCol = new THREE.Color(0x469fd9);
  const _tmpCol = new THREE.Color();

  function updateEnergyVisuals(energy01, time, isResting = false) {
    const e = Math.max(0, Math.min(1, energy01));
    _tmpCol.copy(_lowCol).lerp(_highCol, e);
    const pulse = 0.7 + 0.3 * Math.sin(time * (isResting ? 1.8 : 3.2));
    materials.beaconLed.color.copy(_tmpCol);
    materials.beaconLed.emissive.copy(_tmpCol);
    materials.beaconLed.emissiveIntensity = (0.45 + e * 0.75) * pulse;
  }

  function dispose() {
    for (const k of Object.keys(materials)) {
      materials[k]?.dispose?.();
    }
    for (const t of textures) t?.dispose?.();
    textures.length = 0;
  }

  return { materials, textures, updateEnergyVisuals, dispose };
}
