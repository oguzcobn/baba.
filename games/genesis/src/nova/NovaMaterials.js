import * as THREE from 'three';

/**
 * GEN-02 NOVA Color Palette (PROJECT GENESIS)
 */
export const NOVA_PALETTE = Object.freeze({
  primaryGraphite: 0x252735,
  secondaryLavender: 0xb8a4ff,
  accentViolet: 0x865cff,
  pearlSilver: 0xdde2ee,
  darkGlass: 0x090d19,
  emissiveViolet: 0xac79ff,
  emissiveCyan: 0x68f5e5,
  softRubber: 0x1a1c26,
  darkFrame: 0x171924,
  contactGold: 0xd9b86c,
});

function hasCanvas() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function createProceduralRoughnessTexture(size = 256, base = 95, variance = 28, directional = false) {
  if (!hasCanvas()) return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  let seed = directional ? 1337 : 4242;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    const rowBias = directional ? (rand() - 0.5) * variance * 1.4 : 0;
    for (let x = 0; x < size; x++) {
      const n = directional
        ? rowBias + (rand() - 0.5) * variance * 0.45
        : (rand() - 0.5) * variance;
      const v = Math.max(0, Math.min(255, Math.round(base + n)));
      const idx = (y * size + x) * 4;
      d[idx] = v;
      d[idx + 1] = v;
      d[idx + 2] = v;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (!directional) {
    // Subtle micro panel seam lines
    ctx.strokeStyle = 'rgba(200,200,200,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.lineTo(size, size * 0.5);
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createProceduralBumpTexture(size = 256, mode = 'micro') {
  if (!hasCanvas()) return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (mode === 'rubber') {
    ctx.fillStyle = '#505050';
    ctx.fillRect(0, 0, size, size);
    const step = 16;
    ctx.fillStyle = '#d0d0d0';
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        ctx.beginPath();
        ctx.moveTo(x + step * 0.5, y + 2);
        ctx.lineTo(x + step - 2, y + step * 0.5);
        ctx.lineTo(x + step * 0.5, y + step - 2);
        ctx.lineTo(x + 2, y + step * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    let seed = mode === 'brushed' ? 9191 : 7331;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    if (mode === 'brushed') {
      for (let y = 0; y < size; y++) {
        const g = Math.round(114 + rand() * 28);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(0, y, size, 1);
      }
    } else {
      for (let i = 0; i < 1800; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const g = Math.round(120 + rand() * 16);
        ctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(mode === 'rubber' ? 4 : 2, mode === 'rubber' ? 4 : 2);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDecalTexture(type = 'chest') {
  if (!hasCanvas()) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  if (type === 'chest') {
    ctx.strokeStyle = 'rgba(184, 164, 255, 0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(24, 28, 464, 200, 22);
    ctx.stroke();

    ctx.fillStyle = 'rgba(104, 245, 229, 0.92)';
    ctx.fillRect(48, 56, 20, 144);

    ctx.fillStyle = 'rgba(221, 226, 238, 0.96)';
    ctx.font = '700 68px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('GEN-02', 88, 122);

    ctx.fillStyle = 'rgba(184, 164, 255, 0.88)';
    ctx.font = '600 28px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('NOVA // SOCIAL UNIT', 92, 174);
  } else {
    ctx.fillStyle = 'rgba(134, 92, 255, 0.88)';
    ctx.fillRect(36, 42, 440, 4);
    ctx.fillRect(36, 210, 440, 4);

    ctx.fillStyle = 'rgba(221, 226, 238, 0.96)';
    ctx.font = '700 78px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NOVA', 256, 134);

    ctx.fillStyle = 'rgba(104, 245, 229, 0.88)';
    ctx.font = '600 24px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PROJECT GENESIS  •  GEN-02', 256, 182);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the complete PBR material library for GEN-02 NOVA.
 * Materials are self-contained and remain functional in any Three.js r170 scene.
 */
export function createNovaMaterials(options = {}) {
  const textures = [];
  const track = (t) => {
    if (t) textures.push(t);
    return t;
  };

  const armorRoughMap = track(createProceduralRoughnessTexture(256, 98, 22, false));
  const armorMicroBump = track(createProceduralBumpTexture(256, 'micro'));
  const brushedRoughMap = track(createProceduralRoughnessTexture(256, 72, 28, true));
  const brushedBumpMap = track(createProceduralBumpTexture(256, 'brushed'));
  const rubberBumpMap = track(createProceduralBumpTexture(256, 'rubber'));
  const chestDecalMap = track(createDecalTexture('chest'));
  const backDecalMap = track(createDecalTexture('back'));

  // Optional external PNG texture override when textureBasePath is explicitly provided
  if (options.textureBasePath && typeof THREE.TextureLoader !== 'undefined' && hasCanvas()) {
    const loader = new THREE.TextureLoader();
    const base = options.textureBasePath.replace(/\/$/, '');
    const loadMap = (file, srgb = false, repeat = 2) => {
      const tex = loader.load(`${base}/${file}`);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return track(tex);
    };
    // Keep procedural textures as instant zero-flicker defaults; swap cleanly when loaded
    loader.load(`${base}/armor_roughness.png`, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 2);
      materials.graphiteCeramic.roughnessMap = t;
      materials.lavenderCeramic.roughnessMap = t;
      materials.graphiteCeramic.needsUpdate = true;
      materials.lavenderCeramic.needsUpdate = true;
      track(t);
    });
    loader.load(`${base}/brushed_aluminum_roughness.png`, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 2);
      materials.pearlAluminum.roughnessMap = t;
      materials.pearlAluminum.needsUpdate = true;
      track(t);
    });
    loader.load(`${base}/rubber_tread_bump.png`, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(4, 4);
      materials.softRubber.bumpMap = t;
      materials.softRubber.needsUpdate = true;
      track(t);
    });
    void loadMap;
  }

  const materials = {
    // 1. Primary Satin Graphite Ceramic Armor (#252735)
    graphiteCeramic: new THREE.MeshPhysicalMaterial({
      name: 'Nova_GraphiteCeramic',
      color: NOVA_PALETTE.primaryGraphite,
      metalness: 0.14,
      roughness: 0.36,
      roughnessMap: armorRoughMap,
      bumpMap: armorMicroBump,
      bumpScale: 0.0007,
      clearcoat: 0.38,
      clearcoatRoughness: 0.28,
      reflectivity: 0.55,
    }),

    // 2. Secondary Lavender Satin Ceramic (#B8A4FF)
    lavenderCeramic: new THREE.MeshPhysicalMaterial({
      name: 'Nova_LavenderCeramic',
      color: NOVA_PALETTE.secondaryLavender,
      metalness: 0.10,
      roughness: 0.34,
      roughnessMap: armorRoughMap,
      bumpMap: armorMicroBump,
      bumpScale: 0.0005,
      clearcoat: 0.42,
      clearcoatRoughness: 0.24,
      reflectivity: 0.58,
    }),

    // 3. Accent Anodized Violet Metal (#865CFF)
    anodizedViolet: new THREE.MeshStandardMaterial({
      name: 'Nova_AnodizedViolet',
      color: NOVA_PALETTE.accentViolet,
      metalness: 0.72,
      roughness: 0.28,
      roughnessMap: brushedRoughMap,
      bumpMap: brushedBumpMap,
      bumpScale: 0.0009,
    }),

    // 4. Brushed Pearl Silver Aluminum (#DDE2EE)
    pearlAluminum: new THREE.MeshStandardMaterial({
      name: 'Nova_PearlAluminum',
      color: NOVA_PALETTE.pearlSilver,
      metalness: 0.78,
      roughness: 0.26,
      roughnessMap: brushedRoughMap,
      bumpMap: brushedBumpMap,
      bumpScale: 0.0011,
    }),

    // 5. Dark Machined Internal Frame / Joints
    darkMachinedMetal: new THREE.MeshStandardMaterial({
      name: 'Nova_DarkMachinedMetal',
      color: NOVA_PALETTE.darkFrame,
      metalness: 0.68,
      roughness: 0.38,
      roughnessMap: brushedRoughMap,
      bumpMap: brushedBumpMap,
      bumpScale: 0.001,
    }),

    // 6. Soft-Touch Rubber (Fingertips, Soles, Joint Bellows)
    softRubber: new THREE.MeshStandardMaterial({
      name: 'Nova_SoftRubber',
      color: NOVA_PALETTE.softRubber,
      metalness: 0.02,
      roughness: 0.86,
      bumpMap: rubberBumpMap,
      bumpScale: 0.0022,
    }),

    // 7. Glossy Curved Smoked-Glass Visor (#090D19)
    smokedGlass: new THREE.MeshPhysicalMaterial({
      name: 'Nova_SmokedGlass',
      color: NOVA_PALETTE.darkGlass,
      metalness: 0.04,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      ior: 1.52,
      reflectivity: 0.85,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),

    // 8. Optical Camera Lens Glass
    cameraLens: new THREE.MeshPhysicalMaterial({
      name: 'Nova_CameraLens',
      color: 0x050814,
      metalness: 0.15,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 0.95,
    }),

    // 9. Magnetic Charging Contact Pads
    chargingContacts: new THREE.MeshStandardMaterial({
      name: 'Nova_ChargingContacts',
      color: NOVA_PALETTE.contactGold,
      metalness: 0.88,
      roughness: 0.22,
    }),

    // 10. Emissive Violet LED Accent Strips (#AC79FF)
    emissiveViolet: new THREE.MeshStandardMaterial({
      name: 'Nova_EmissiveViolet',
      color: NOVA_PALETTE.emissiveViolet,
      emissive: new THREE.Color(NOVA_PALETTE.emissiveViolet),
      emissiveIntensity: 1.15,
      roughness: 0.22,
      metalness: 0.05,
    }),

    // 11. Emissive Cyan Telemetry & Antenna Tip (#68F5E5)
    emissiveCyan: new THREE.MeshStandardMaterial({
      name: 'Nova_EmissiveCyan',
      color: NOVA_PALETTE.emissiveCyan,
      emissive: new THREE.Color(NOVA_PALETTE.emissiveCyan),
      emissiveIntensity: 1.35,
      roughness: 0.20,
      metalness: 0.05,
    }),

    // 12. Central Energy Core (dynamically modulated by setEnergy / pulse)
    energyCore: new THREE.MeshStandardMaterial({
      name: 'Nova_EnergyCore',
      color: NOVA_PALETTE.emissiveCyan,
      emissive: new THREE.Color(NOVA_PALETTE.emissiveCyan),
      emissiveIntensity: 1.55,
      roughness: 0.14,
      metalness: 0.08,
    }),

    // 13. Backpack Battery Segments (4 independent level bars)
    batterySeg0: new THREE.MeshStandardMaterial({
      name: 'Nova_BatterySeg0',
      color: NOVA_PALETTE.emissiveCyan,
      emissive: new THREE.Color(NOVA_PALETTE.emissiveCyan),
      emissiveIntensity: 1.1,
      roughness: 0.25,
    }),
    batterySeg1: new THREE.MeshStandardMaterial({
      name: 'Nova_BatterySeg1',
      color: NOVA_PALETTE.emissiveCyan,
      emissive: new THREE.Color(NOVA_PALETTE.emissiveCyan),
      emissiveIntensity: 1.1,
      roughness: 0.25,
    }),
    batterySeg2: new THREE.MeshStandardMaterial({
      name: 'Nova_BatterySeg2',
      color: NOVA_PALETTE.emissiveCyan,
      emissive: new THREE.Color(NOVA_PALETTE.emissiveCyan),
      emissiveIntensity: 1.1,
      roughness: 0.25,
    }),
    batterySeg3: new THREE.MeshStandardMaterial({
      name: 'Nova_BatterySeg3',
      color: NOVA_PALETTE.emissiveCyan,
      emissive: new THREE.Color(NOVA_PALETTE.emissiveCyan),
      emissiveIntensity: 1.1,
      roughness: 0.25,
    }),

    // 14. Identification Decals (GEN-02 chest / NOVA rear)
    decalChest: new THREE.MeshStandardMaterial({
      name: 'Nova_DecalChest',
      map: chestDecalMap,
      transparent: true,
      roughness: 0.35,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      depthWrite: false,
    }),

    decalBack: new THREE.MeshStandardMaterial({
      name: 'Nova_DecalBack',
      map: backDecalMap,
      transparent: true,
      roughness: 0.35,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      depthWrite: false,
    }),

    // 15. Face Display Backing (receives CanvasTexture from NovaExpressions)
    faceDisplay: new THREE.MeshStandardMaterial({
      name: 'Nova_FaceDisplay',
      color: 0xffffff,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.02,
    }),
  };

  // Pre-allocated color scratch for zero-allocation energy updates
  const _lowColor = new THREE.Color(0xff5e7e);
  const _midColor = new THREE.Color(NOVA_PALETTE.emissiveViolet);
  const _highColor = new THREE.Color(NOVA_PALETTE.emissiveCyan);
  const _tmpColor = new THREE.Color();
  const _offColor = new THREE.Color(0x161822);

  const batteryMats = [
    materials.batterySeg0,
    materials.batterySeg1,
    materials.batterySeg2,
    materials.batterySeg3,
  ];

  /**
   * Updates energy core & 4-bar backpack LED indicator with zero allocations.
   */
  function updateEnergyVisuals(energy01, time, isCharging = false) {
    const e = Math.max(0, Math.min(1, energy01));
    if (e < 0.35) {
      _tmpColor.copy(_lowColor).lerp(_midColor, e / 0.35);
    } else {
      _tmpColor.copy(_midColor).lerp(_highColor, (e - 0.35) / 0.65);
    }
    const pulseRate = isCharging ? 4.2 : 1.6 + (1 - e) * 2.0;
    const pulse = 0.85 + 0.25 * Math.sin(time * pulseRate);
    materials.energyCore.color.copy(_tmpColor);
    materials.energyCore.emissive.copy(_tmpColor);
    materials.energyCore.emissiveIntensity = (0.75 + e * 0.9) * pulse;

    for (let i = 0; i < 4; i++) {
      const threshold = (i + 0.25) / 4;
      const m = batteryMats[i];
      if (e >= threshold) {
        m.color.copy(_tmpColor);
        m.emissive.copy(_tmpColor);
        m.emissiveIntensity = isCharging
          ? 0.75 + 0.55 * Math.max(0, Math.sin(time * 4.5 - i * 0.8))
          : 1.05;
      } else {
        m.color.copy(_offColor);
        m.emissive.copy(_offColor);
        m.emissiveIntensity = 0.05;
      }
    }
  }

  function dispose() {
    for (const key of Object.keys(materials)) {
      if (materials[key] && typeof materials[key].dispose === 'function') {
        materials[key].dispose();
      }
    }
    for (const tex of textures) {
      if (tex && typeof tex.dispose === 'function') {
        tex.dispose();
      }
    }
    textures.length = 0;
  }

  return {
    materials,
    textures,
    updateEnergyVisuals,
    dispose,
  };
}
