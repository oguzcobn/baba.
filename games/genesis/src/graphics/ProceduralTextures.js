import * as THREE from 'three';

function hash2D(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function heightToNormalCanvas(heightData, size, strength = 2.0) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heightData[y * size + xp] - heightData[y * size + xm]) * strength;
      const dy = (heightData[yp * size + x] - heightData[ym * size + x]) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= inv; ny *= inv; nz *= inv;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function makeTexture(canvas, srgb = false, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export class ProceduralTextures {
  constructor() {
    this.textures = [];
    this.sets = {};
    this._buildAll();
  }

  _track(tex) {
    this.textures.push(tex);
    return tex;
  }

  _buildAll() {
    this.sets.ceramic = this._createCeramicSet();
    this.sets.concrete = this._createConcreteSet();
    this.sets.wood = this._createWoodSet();
    this.sets.rubber = this._createRubberSet();
    this.sets.grass = this._createGrassSet();
    this.sets.bark = this._createBarkSet();
    this.sets.waterNormal = this._createWaterNormal();
    this.sets.contactShadow = this._createContactShadow();
    this.sets.eyeMatrix = this._createLedEyeTexture();
  }

  _createCeramicSet() {
    const size = 256;
    const cCol = document.createElement('canvas');
    cCol.width = size; cCol.height = size;
    const ctx = cCol.getContext('2d');
    const img = ctx.createImageData(size, size);

    const cRough = document.createElement('canvas');
    cRough.width = size; cRough.height = size;
    const rCtx = cRough.getContext('2d');
    const rImg = rCtx.createImageData(size, size);
    const height = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = fbm(x * 0.06, y * 0.06, 4);
        const speck = hash2D(x * 1.3, y * 1.7) > 0.992 ? -18 : 0;
        const seam = (y === 127 || y === 128) ? -28 : 0;
        const idx = (y * size + x) * 4;
        const baseR = 239 + (n - 0.5) * 14 + speck + seam;
        const baseG = 232 + (n - 0.5) * 14 + speck + seam;
        const baseB = 218 + (n - 0.5) * 13 + speck + seam;
        img.data[idx] = Math.max(0, Math.min(255, baseR));
        img.data[idx + 1] = Math.max(0, Math.min(255, baseG));
        img.data[idx + 2] = Math.max(0, Math.min(255, baseB));
        img.data[idx + 3] = 255;

        const rv = Math.max(40, Math.min(210, 76 + (n - 0.5) * 34 + (seam ? 80 : 0)));
        rImg.data[idx] = rv; rImg.data[idx + 1] = rv; rImg.data[idx + 2] = rv; rImg.data[idx + 3] = 255;
        height[y * size + x] = n * 0.35 + (seam ? -0.45 : 0);
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    const nCanvas = heightToNormalCanvas(height, size, 1.4);

    return {
      map: this._track(makeTexture(cCol, true, 1, 1)),
      roughnessMap: this._track(makeTexture(cRough, false, 1, 1)),
      normalMap: this._track(makeTexture(nCanvas, false, 1, 1)),
    };
  }

  _createConcreteSet() {
    const size = 256;
    const cCol = document.createElement('canvas');
    cCol.width = size; cCol.height = size;
    const ctx = cCol.getContext('2d');
    const img = ctx.createImageData(size, size);

    const cRough = document.createElement('canvas');
    cRough.width = size; cRough.height = size;
    const rCtx = cRough.getContext('2d');
    const rImg = rCtx.createImageData(size, size);
    const height = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const coarse = fbm(x * 0.035, y * 0.035, 4);
        const fine = valueNoise(x * 0.25, y * 0.25);
        const formLine = (y % 64 === 0 || y % 64 === 1) ? -20 : 0;
        const tieHole = (Math.hypot((x % 128) - 64, (y % 64) - 32) < 3.2) ? -34 : 0;
        const idx = (y * size + x) * 4;
        const lum = 166 + (coarse - 0.5) * 44 + (fine - 0.5) * 18 + formLine + tieHole;
        img.data[idx] = Math.max(0, Math.min(255, lum + 5));
        img.data[idx + 1] = Math.max(0, Math.min(255, lum + 2));
        img.data[idx + 2] = Math.max(0, Math.min(255, lum - 6));
        img.data[idx + 3] = 255;

        const rv = Math.max(115, Math.min(248, 195 + (coarse - 0.5) * 52 - (fine - 0.5) * 20));
        rImg.data[idx] = rv; rImg.data[idx + 1] = rv; rImg.data[idx + 2] = rv; rImg.data[idx + 3] = 255;
        height[y * size + x] = coarse * 0.65 + fine * 0.35 + (formLine ? -0.3 : 0) + (tieHole ? -0.5 : 0);
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    const nCanvas = heightToNormalCanvas(height, size, 2.4);

    return {
      map: this._track(makeTexture(cCol, true, 4, 4)),
      roughnessMap: this._track(makeTexture(cRough, false, 4, 4)),
      normalMap: this._track(makeTexture(nCanvas, false, 4, 4)),
    };
  }

  _createWoodSet() {
    const size = 256;
    const cCol = document.createElement('canvas');
    cCol.width = size; cCol.height = size;
    const ctx = cCol.getContext('2d');
    const img = ctx.createImageData(size, size);

    const cRough = document.createElement('canvas');
    cRough.width = size; cRough.height = size;
    const rCtx = cRough.getContext('2d');
    const rImg = rCtx.createImageData(size, size);
    const height = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const warp = fbm(x * 0.02, y * 0.08, 3) * 14;
        const ring = Math.sin((y * 0.22 + warp) * 1.1) * 0.5 + 0.5;
        const fiber = valueNoise(x * 0.35, y * 0.05);
        const grain = ring * 0.7 + fiber * 0.3;
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.round(186 + grain * 42);
        img.data[idx + 1] = Math.round(145 + grain * 36);
        img.data[idx + 2] = Math.round(98 + grain * 26);
        img.data[idx + 3] = 255;

        const rv = Math.round(145 + (1 - grain) * 65);
        rImg.data[idx] = rv; rImg.data[idx + 1] = rv; rImg.data[idx + 2] = rv; rImg.data[idx + 3] = 255;
        height[y * size + x] = grain * 0.8;
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    const nCanvas = heightToNormalCanvas(height, size, 1.8);

    return {
      map: this._track(makeTexture(cCol, true, 1, 1)),
      roughnessMap: this._track(makeTexture(cRough, false, 1, 1)),
      normalMap: this._track(makeTexture(nCanvas, false, 1, 1)),
    };
  }

  _createRubberSet() {
    const size = 128;
    const cCol = document.createElement('canvas');
    cCol.width = size; cCol.height = size;
    const ctx = cCol.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dimple = Math.sin(x * 0.78) * Math.sin(y * 0.78);
        const micro = valueNoise(x * 0.4, y * 0.4);
        const h = dimple * 0.4 + micro * 0.6;
        height[y * size + x] = h;
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.min(255, Math.round(244 + h * 11));
        img.data[idx + 1] = Math.min(255, Math.round(104 + h * 22));
        img.data[idx + 2] = Math.min(255, Math.round(18 + h * 14));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const nCanvas = heightToNormalCanvas(height, size, 2.5);
    return {
      map: this._track(makeTexture(cCol, true, 2, 2)),
      normalMap: this._track(makeTexture(nCanvas, false, 2, 2)),
    };
  }

  _createGrassSet() {
    const size = 256;
    const cCol = document.createElement('canvas');
    cCol.width = size; cCol.height = size;
    const ctx = cCol.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = fbm(x * 0.05, y * 0.05, 4);
        const fine = valueNoise(x * 0.3, y * 0.3);
        const idx = (y * size + x) * 4;
        const moss = n > 0.56 ? 1 : 0;
        img.data[idx] = Math.round(52 + n * 48 + fine * 14);
        img.data[idx + 1] = Math.round(78 + n * 62 + fine * 18 + moss * 14);
        img.data[idx + 2] = Math.round(34 + n * 24 + fine * 10);
        img.data[idx + 3] = 255;
        height[y * size + x] = n * 0.6 + fine * 0.4;
      }
    }
    ctx.putImageData(img, 0, 0);
    const nCanvas = heightToNormalCanvas(height, size, 2.2);
    return {
      map: this._track(makeTexture(cCol, true, 8, 8)),
      normalMap: this._track(makeTexture(nCanvas, false, 8, 8)),
    };
  }

  _createBarkSet() {
    const size = 128;
    const cCol = document.createElement('canvas');
    cCol.width = size; cCol.height = size;
    const ctx = cCol.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const ridge = fbm(x * 0.16, y * 0.03, 4);
        const moss = fbm(x * 0.06 + 5, y * 0.06 + 9, 3) > 0.64 ? 1 : 0;
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.round(62 + ridge * 46 - moss * 10);
        img.data[idx + 1] = Math.round(54 + ridge * 40 + moss * 22);
        img.data[idx + 2] = Math.round(44 + ridge * 28 - moss * 8);
        img.data[idx + 3] = 255;
        height[y * size + x] = ridge;
      }
    }
    ctx.putImageData(img, 0, 0);
    const nCanvas = heightToNormalCanvas(height, size, 3.0);
    return {
      map: this._track(makeTexture(cCol, true, 2, 4)),
      normalMap: this._track(makeTexture(nCanvas, false, 2, 4)),
    };
  }

  _createWaterNormal() {
    const size = 128;
    const height = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const w1 = Math.sin(x * 0.14 + y * 0.09) * 0.35;
        const w2 = Math.cos(x * 0.08 - y * 0.19) * 0.35;
        const w3 = fbm(x * 0.08, y * 0.08, 3) * 0.4;
        height[y * size + x] = w1 + w2 + w3;
      }
    }
    const nCanvas = heightToNormalCanvas(height, size, 1.6);
    return this._track(makeTexture(nCanvas, false, 3, 3));
  }

  _createContactShadow() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(8, 12, 14, 0.56)');
    g.addColorStop(0.55, 'rgba(8, 12, 14, 0.24)');
    g.addColorStop(1, 'rgba(8, 12, 14, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return this._track(tex);
  }

  _createLedEyeTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#02070a';
    ctx.fillRect(0, 0, size, size);
    const cols = 10;
    const rows = 10;
    const cx = size / 2;
    const cy = size / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c + 0.5) * (size / cols);
        const y = (r + 0.5) * (size / rows);
        const nx = (x - cx) / (size * 0.42);
        const ny = (y - cy) / (size * 0.44);
        if (nx * nx + ny * ny <= 1.0) {
          const glow = 1.0 - 0.3 * Math.sqrt(nx * nx + ny * ny);
          ctx.fillStyle = `rgba(92, 255, 224, ${glow.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(x, y, size / (cols * 2.7), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this._track(tex);
  }

  dispose() {
    for (const t of this.textures) t.dispose();
    this.textures.length = 0;
  }
}
