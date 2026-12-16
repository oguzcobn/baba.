import * as THREE from 'three';
import { ResourceTracker } from '../core/ResourceTracker';
import { QualityPresetConfig } from './QualityPresets';

export interface LightingRigBundle {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  fillLight: THREE.DirectionalLight;
  envTexture: THREE.Texture;
  dispose: () => void;
}

/**
 * Generates a procedural golden-hour equirectangular sky environment texture
 * and bakes it through PMREMGenerator for physically based IBL without external HDR fetches.
 */
function createGoldenHourEnvMap(
  renderer: THREE.WebGLRenderer,
  tracker: ResourceTracker
): { envTexture: THREE.Texture; dispose: () => void } {
  const width = 256;
  const height = 128;
  const data = new Float32Array(width * height * 4);

  const sunDir = new THREE.Vector3(0.58, 0.46, 0.67).normalize();
  const dir = new THREE.Vector3();

  const zenith = new THREE.Color(0x3a5f8a);
  const horizon = new THREE.Color(0xf6cfa2);
  const ground = new THREE.Color(0x28412b);
  const sunGlow = new THREE.Color(0xfff1d0);
  const c = new THREE.Color();

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const phi = v * Math.PI; // 0 = top (+Y), PI = bottom (-Y)
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const theta = u * Math.PI * 2;

      dir.set(sinPhi * Math.cos(theta), cosPhi, sinPhi * Math.sin(theta));

      if (dir.y >= 0) {
        const t = Math.pow(dir.y, 0.55);
        c.copy(horizon).lerp(zenith, t);
      } else {
        const t = Math.min(1, Math.pow(-dir.y, 0.5));
        c.copy(horizon).lerp(ground, t);
      }

      const sunDot = Math.max(0, dir.dot(sunDir));
      const halo = Math.pow(sunDot, 12) * 0.9;
      const disk = Math.pow(sunDot, 140) * 4.2;
      c.r += sunGlow.r * (halo + disk);
      c.g += sunGlow.g * (halo + disk);
      c.b += sunGlow.b * (halo + disk);

      const idx = (y * width + x) * 4;
      data[idx] = c.r;
      data[idx + 1] = c.g;
      data[idx + 2] = c.b;
      data[idx + 3] = 1.0;
    }
  }

  const equirect = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.LinearSRGBColorSpace;
  equirect.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const renderTarget = pmrem.fromEquirectangular(equirect);

  equirect.dispose();
  pmrem.dispose();

  tracker.track(renderTarget);
  tracker.track(renderTarget.texture);

  return {
    envTexture: renderTarget.texture,
    dispose: () => {
      renderTarget.dispose();
    },
  };
}

export function createStadiumLightingRig(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  preset: QualityPresetConfig,
  tracker: ResourceTracker
): LightingRigBundle {
  // Warm golden-hour atmospheric background & subtle distance haze
  scene.background = new THREE.Color(0x1b2530);
  scene.fog = new THREE.FogExp2(0x2c343d, 0.0042);

  const { envTexture, dispose: disposeEnv } = createGoldenHourEnvMap(renderer, tracker);
  scene.environment = envTexture;
  scene.environmentIntensity = 0.72;

  const hemiLight = new THREE.HemisphereLight(0xfde8c8, 0x29482e, 0.78);
  hemiLight.position.set(0, 40, 0);

  // Golden-hour key sunlight casting clean isometric shadows across the pitch
  const sunLight = new THREE.DirectionalLight(0xffe6bd, 2.55);
  sunLight.position.set(34, 38, 24);
  sunLight.castShadow = preset.shadowsEnabled;
  if (preset.shadowsEnabled) {
    sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 125;
    sunLight.shadow.camera.left = -36;
    sunLight.shadow.camera.right = 36;
    sunLight.shadow.camera.top = 30;
    sunLight.shadow.camera.bottom = -30;
    sunLight.shadow.bias = -0.00035;
    sunLight.shadow.normalBias = 0.025;
  }

  // Cool sky rim/fill opposite the sun for crisp character & architectural readability
  const fillLight = new THREE.DirectionalLight(0x9ec5f0, 0.52);
  fillLight.position.set(-28, 20, -24);

  scene.add(hemiLight, sunLight, fillLight);

  const dispose = () => {
    scene.environment = null;
    scene.fog = null;
    scene.remove(hemiLight, sunLight, fillLight);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
    }
    disposeEnv();
  };

  tracker.track({ dispose });

  return { sunLight, hemiLight, fillLight, envTexture, dispose };
}

/**
 * Soft radial contact shadow decal placed underneath the ball or players.
 */
export function createContactShadowDecal(
  radius: number,
  tracker: ResourceTracker
): THREE.Mesh {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(6, 14, 8, 0.62)');
  grad.addColorStop(0.55, 'rgba(6, 14, 8, 0.28)');
  grad.addColorStop(1, 'rgba(6, 14, 8, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = tracker.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const geo = tracker.track(new THREE.PlaneGeometry(radius * 2, radius * 2));
  const mat = tracker.track(
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  mesh.renderOrder = 2;
  return mesh;
}
