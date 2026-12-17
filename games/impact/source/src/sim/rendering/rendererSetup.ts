import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GraphicsPreset, GraphicsSettings, WeatherId } from '../types';
import { CANONICAL_PHYSICS_SUBSTEPS } from '../physics/physicsArchitecture';

const SubtleMotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
      if (uStrength <= 0.0005) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - vec2(0.5, 0.48);
      float edgeMask = smoothstep(0.18, 0.72, length(dir));
      vec2 stepUv = dir * uStrength * edgeMask * 0.018;
      vec4 col = texture2D(tDiffuse, vUv) * 0.40;
      col += texture2D(tDiffuse, vUv - stepUv) * 0.22;
      col += texture2D(tDiffuse, vUv + stepUv) * 0.22;
      col += texture2D(tDiffuse, vUv - stepUv * 2.0) * 0.08;
      col += texture2D(tDiffuse, vUv + stepUv * 2.0) * 0.08;
      gl_FragColor = col;
    }
  `,
};

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function getPresetSettings(preset: GraphicsPreset, isSoftwareGl: boolean): GraphicsSettings {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  switch (preset) {
    case 'low':
      return {
        preset,
        shadows: false,
        shadowMapSize: 512,
        bloom: false,
        dof: false,
        motionBlur: false,
        pixelRatio: 1,
        particleScale: 0.4,
        physicsSubsteps: CANONICAL_PHYSICS_SUBSTEPS,
        showNodes: false,
        showStressHeatmap: false,
        showPhysicsDebug: false,
      };
    case 'medium':
      return {
        preset,
        shadows: !isSoftwareGl,
        shadowMapSize: 1024,
        bloom: false,
        dof: false,
        motionBlur: false,
        pixelRatio: isSoftwareGl ? 1 : Math.min(dpr, 1.25),
        particleScale: 0.7,
        physicsSubsteps: CANONICAL_PHYSICS_SUBSTEPS,
        showNodes: false,
        showStressHeatmap: false,
        showPhysicsDebug: false,
      };
    case 'high':
      return {
        preset,
        shadows: !isSoftwareGl,
        shadowMapSize: 2048,
        bloom: !isSoftwareGl,
        dof: false,
        motionBlur: false,
        pixelRatio: isSoftwareGl ? 1 : Math.min(dpr, 1.75),
        particleScale: 1.0,
        physicsSubsteps: CANONICAL_PHYSICS_SUBSTEPS,
        showNodes: false,
        showStressHeatmap: false,
        showPhysicsDebug: false,
      };
    case 'ultra':
      return {
        preset,
        shadows: !isSoftwareGl,
        shadowMapSize: 2048,
        bloom: !isSoftwareGl,
        dof: false,
        motionBlur: true,
        pixelRatio: isSoftwareGl ? 1 : Math.min(dpr, 2.0),
        particleScale: 1.35,
        physicsSubsteps: CANONICAL_PHYSICS_SUBSTEPS,
        showNodes: false,
        showStressHeatmap: false,
        showPhysicsDebug: false,
      };
    case 'cinematic':
      return {
        preset,
        shadows: !isSoftwareGl,
        shadowMapSize: 4096,
        bloom: !isSoftwareGl,
        dof: !isSoftwareGl,
        motionBlur: true,
        pixelRatio: isSoftwareGl ? 1 : Math.min(dpr, 2.0),
        particleScale: 1.5,
        physicsSubsteps: CANONICAL_PHYSICS_SUBSTEPS,
        showNodes: false,
        showStressHeatmap: false,
        showPhysicsDebug: false,
      };
  }
}

/**
 * Dispose temporary meshes/materials used while baking a PMREM environment map.
 */
function disposeTempEnvScene(env: THREE.Scene) {
  env.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material?.dispose();
      }
    }
  });
}

/**
 * Build a natural automotive photography studio environment scene for PMREM IBL.
 * Uses diffused overhead light banks separated by pitch-black negative-fill trusses
 * and side horizon contour strips so curved fenders and doors catch crisp S-curve
 * reflections with zero white clearcoat washout.
 */
function createAutomotiveStudioEnvScene(): THREE.Scene {
  const env = new THREE.Scene();
  env.background = new THREE.Color('#090c11');

  // Deep matte slate-charcoal studio cyclorama enclosure
  const roomMat = new THREE.MeshBasicMaterial({ color: '#0e131b', side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(38, 16, 38), roomMat);
  room.position.y = 6;
  env.add(room);

  // Pitch-dark studio floor bounce (keeps lower doors & rocker panels deeply grounded)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(37.6, 37.6),
    new THREE.MeshBasicMaterial({ color: '#05070a' })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.92;
  env.add(floor);

  // Dark negative-fill ceiling trusses between overhead light banks (creates sharp S-curve reflection splits)
  const negFillMat = new THREE.MeshBasicMaterial({ color: '#030406' });
  for (const bx of [-11.5, -3.4, 3.4, 11.5]) {
    const baffle = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 28), negFillMat);
    baffle.rotation.x = Math.PI / 2;
    baffle.position.set(bx, 13.45, 0);
    env.add(baffle);
  }

  // Primary twin overhead automotive softbox bays (controlled peak < 1.55 stays cleanly under 2.55 bloom threshold)
  const overheadMainMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.48, 1.5, 1.56) });
  for (const x of [-7.4, 7.4]) {
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 24), overheadMainMat);
    bay.rotation.x = Math.PI / 2;
    bay.position.set(x, 13.1, 0);
    env.add(bay);
  }

  // Narrow central spine softbox for clean hood center-ridge & roof crown highlight
  const spineStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 22),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.26, 1.3, 1.38) })
  );
  spineStrip.rotation.x = Math.PI / 2;
  spineStrip.position.set(0, 13.15, 0);
  env.add(spineStrip);

  // Front & rear gentle studio kicker cards (sculpts front bumper wrap & rear quarter haunches)
  const kickerFront = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 2.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.98, 1.08) })
  );
  kickerFront.position.set(0, 6.2, 18.2);
  kickerFront.rotation.y = Math.PI;
  env.add(kickerFront);

  const kickerRear = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 2.0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.86, 0.9, 1.0) })
  );
  kickerRear.position.set(0, 5.4, -18.2);
  env.add(kickerRear);

  // Side cyclorama horizon contour ribbons flanked by black negative-fill cards (signature automotive shoulder reflection)
  const sideNegFillGeo = new THREE.PlaneGeometry(28, 2.6);
  const warmBand = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 1.15),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.18, 1.08, 0.96) })
  );
  warmBand.position.set(-17.8, 3.2, 0);
  warmBand.rotation.y = Math.PI / 2;
  env.add(warmBand);

  const leftNegBelow = new THREE.Mesh(sideNegFillGeo, negFillMat);
  leftNegBelow.position.set(-17.6, 1.1, 0);
  leftNegBelow.rotation.y = Math.PI / 2;
  env.add(leftNegBelow);

  const coolBand = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 1.15),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.88, 1.0, 1.18) })
  );
  coolBand.position.set(17.8, 3.2, 0);
  coolBand.rotation.y = -Math.PI / 2;
  env.add(coolBand);

  const rightNegBelow = new THREE.Mesh(sideNegFillGeo, negFillMat);
  rightNegBelow.position.set(17.6, 1.1, 0);
  rightNegBelow.rotation.y = -Math.PI / 2;
  env.add(rightNegBelow);

  return env;
}

/**
 * Build a natural sky-horizon-ground PMREM environment for outdoor driving & crash arenas.
 */
function createOutdoorSkyEnvScene(): THREE.Scene {
  const env = new THREE.Scene();
  env.background = new THREE.Color('#3b5d88');

  // Deep azure sky hemisphere dome
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(28, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshBasicMaterial({ color: '#4e74a4', side: THREE.BackSide })
  );
  env.add(sky);

  // Crisp horizon atmospheric band for sharp body-side horizon reflection line
  const horizon = new THREE.Mesh(
    new THREE.CylinderGeometry(27, 27, 4.0, 28, 1, true),
    new THREE.MeshBasicMaterial({ color: '#95afc9', side: THREE.BackSide })
  );
  horizon.position.y = 1.4;
  env.add(horizon);

  // Dark asphalt/earth lower hemisphere for grounded reflections on lower car bodywork
  const ground = new THREE.Mesh(
    new THREE.SphereGeometry(27.5, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: '#1a1e24', side: THREE.BackSide })
  );
  env.add(ground);

  // Crisp solar specular highlight disc (balanced below bloom threshold so clearcoat stays razor-sharp)
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 20),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 2.15, 1.85) })
  );
  sun.position.set(14, 17, 10);
  sun.lookAt(0, 0, 0);
  env.add(sun);

  return env;
}

/**
 * Weather-tinted procedural HDRI sky domes so automotive clearcoat reflections match
 * overcast/rain clouds, golden-hour horizons, and night city streetlights.
 */
function createWeatherSkyEnvScene(variant: 'overcast' | 'golden' | 'night'): THREE.Scene {
  const env = new THREE.Scene();
  const zenithHex = variant === 'overcast' ? '#525f6e' : variant === 'golden' ? '#3d4c73' : '#090e1c';
  const horizonHex = variant === 'overcast' ? '#7b8794' : variant === 'golden' ? '#d98452' : '#18243c';
  const groundHex = variant === 'overcast' ? '#1c2026' : variant === 'golden' ? '#1f1916' : '#0b0e14';
  env.background = new THREE.Color(zenithHex);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(28, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshBasicMaterial({ color: zenithHex, side: THREE.BackSide })
  );
  env.add(dome);

  const horizonBand = new THREE.Mesh(
    new THREE.CylinderGeometry(27, 27, 10, 28, 1, true),
    new THREE.MeshBasicMaterial({ color: horizonHex, side: THREE.BackSide })
  );
  horizonBand.position.y = 2.5;
  env.add(horizonBand);

  const ground = new THREE.Mesh(
    new THREE.SphereGeometry(28, 24, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: groundHex, side: THREE.BackSide })
  );
  env.add(ground);

  if (variant === 'golden') {
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 20),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.45, 0.85) })
    );
    sunDisc.position.set(18, 6, 12);
    sunDisc.lookAt(0, 0, 0);
    env.add(sunDisc);
  } else if (variant === 'night') {
    // Subtle overhead sodium/LED streetlight reflections for night clearcoat highlights
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.55, 1.85) });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), lampMat);
      lamp.position.set(Math.cos(a) * 18, 9, Math.sin(a) * 18);
      lamp.lookAt(0, 0, 0);
      env.add(lamp);
    }
  } else {
    // Soft bright overcast cloud strip along upper sky
    const cloudMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.32, 1.4) });
    const cloudStrip = new THREE.Mesh(new THREE.PlaneGeometry(24, 5), cloudMat);
    cloudStrip.position.set(0, 18, 0);
    cloudStrip.rotation.x = Math.PI / 2;
    env.add(cloudStrip);
  }
  return env;
}

export class RenderPipeline {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly isSoftwareGl: boolean;
  public readonly webgpuAvailable: boolean;

  public keyLight: THREE.DirectionalLight;
  public fillLight: THREE.HemisphereLight;
  public rimLight: THREE.DirectionalLight;

  private composer: EffectComposer | null = null;
  private gtaoPass: GTAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private bokehPass: BokehPass | null = null;
  private motionBlurPass: ShaderPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private labEnvTex: THREE.Texture | null = null;
  private outdoorEnvTex: THREE.Texture | null = null;
  private overcastEnvTex: THREE.Texture | null = null;
  private goldenEnvTex: THREE.Texture | null = null;
  private nightEnvTex: THREE.Texture | null = null;
  private sunOffsetDir = new THREE.Vector3(-18, 25, 14).normalize();
  private targetExposure = 0.86;
  private settings: GraphicsSettings;
  private container: HTMLElement;

  constructor(container: HTMLElement, initialPreset: GraphicsPreset = 'high') {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.webgpuAvailable = typeof navigator !== 'undefined' && 'gpu' in navigator;
    this.settings = getPresetSettings(initialPreset, this.isSoftwareGl);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#141820');
    this.scene.fog = new THREE.FogExp2('#141820', 0.0022);

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.15, 900);
    this.camera.position.set(5.6, 2.2, 6.4);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.settings.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.shadowMap.enabled = this.settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Generate calibrated dark-studio & weather-matched outdoor PMREM reflection environments
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const labEnvScene = createAutomotiveStudioEnvScene();
    const outdoorEnvScene = createOutdoorSkyEnvScene();
    const overcastEnvScene = createWeatherSkyEnvScene('overcast');
    const goldenEnvScene = createWeatherSkyEnvScene('golden');
    const nightEnvScene = createWeatherSkyEnvScene('night');
    this.labEnvTex = pmrem.fromScene(labEnvScene, 0.025).texture;
    this.outdoorEnvTex = pmrem.fromScene(outdoorEnvScene, 0.025).texture;
    this.overcastEnvTex = pmrem.fromScene(overcastEnvScene, 0.035).texture;
    this.goldenEnvTex = pmrem.fromScene(goldenEnvScene, 0.025).texture;
    this.nightEnvTex = pmrem.fromScene(nightEnvScene, 0.03).texture;
    disposeTempEnvScene(labEnvScene);
    disposeTempEnvScene(outdoorEnvScene);
    disposeTempEnvScene(overcastEnvScene);
    disposeTempEnvScene(goldenEnvScene);
    disposeTempEnvScene(nightEnvScene);
    this.scene.environment = this.labEnvTex;
    this.scene.environmentIntensity = 0.56;
    pmrem.dispose();

    // Dominant shadow-casting 3/4 Key Light (provides bold, crisp real shadows on floor & bodywork)
    this.keyLight = new THREE.DirectionalLight(0xfff5e6, 2.3);
    this.keyLight.position.set(-18, 25, 14);
    this.keyLight.castShadow = this.settings.shadows;
    this.keyLight.shadow.mapSize.set(this.settings.shadowMapSize, this.settings.shadowMapSize);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 96;
    const d = 20; // tight 40m frustum for razor-sharp shadows around vehicle & nearby barriers
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.updateProjectionMatrix();
    this.keyLight.shadow.bias = -0.00022;
    this.keyLight.shadow.normalBias = 0.012;
    this.keyLight.shadow.radius = 2.0;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Restrained ambient hemisphere fill (sky/ground bounce GI approximation)
    this.fillLight = new THREE.HemisphereLight(0x7a96ba, 0x12161e, 0.18);
    this.scene.add(this.fillLight);

    // Subtle cool separation rim light from opposite rear angle
    this.rimLight = new THREE.DirectionalLight(0x78a2d6, 0.26);
    this.rimLight.position.set(18, 12, -20);
    this.scene.add(this.rimLight);

    this.initComposer(w, h);
  }

  private initComposer(w: number, h: number) {
    if (this.isSoftwareGl) {
      this.composer = null;
      return;
    }

    // True HDR HalfFloat render target with MSAA so Bloom threshold works accurately in linear HDR
    const renderTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: this.renderer.capabilities.isWebGL2 ? 4 : 0,
    });
    const composer = new EffectComposer(this.renderer, renderTarget);
    composer.setSize(w, h);
    composer.setPixelRatio(this.settings.pixelRatio);

    const renderPass = new RenderPass(this.scene, this.camera);
    composer.addPass(renderPass);

    // Ground-Truth Ambient Occlusion (GTAO) calibrated softly for wheel wells & underbody creases
    let gtaoPass: GTAOPass | null = null;
    try {
      gtaoPass = new GTAOPass(this.scene, this.camera, w, h);
      gtaoPass.output = GTAOPass.OUTPUT.Default;
      gtaoPass.updateGtaoMaterial({
        radius: 0.42,
        distanceExponent: 1.8,
        thickness: 0.9,
        scale: 1.0,
        samples: 12,
        distanceFallOff: 0.9,
      });
      gtaoPass.updatePdMaterial({
        lumaPhi: 8,
        depthPhi: 2,
        normalPhi: 3,
        radius: 3,
        radiusExponent: 1,
        rings: 2,
        samples: 8,
      });
      gtaoPass.blendIntensity = 0.46;
      gtaoPass.enabled =
        this.settings.preset === 'ultra' || this.settings.preset === 'cinematic';
      composer.addPass(gtaoPass);
    } catch {
      gtaoPass = null;
    }

    // Ultra-selective HDR Bloom: threshold = 2.55 ensures ZERO white bloom on clearcoat paint, glass, or floor;
    // only lit headlights, brake lights, sparks & night lamps exceed threshold.
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.08, 0.16, 2.55);
    bloomPass.enabled = this.settings.bloom;
    composer.addPass(bloomPass);

    const bokehPass = new BokehPass(this.scene, this.camera, {
      focus: 9.0,
      aperture: 0.00014,
      maxblur: 0.0038,
    });
    bokehPass.enabled = this.settings.dof;
    composer.addPass(bokehPass);

    // Subtle speed-scaled cinematic radial motion blur (never smears center vehicle focus)
    const motionBlurPass = new ShaderPass(SubtleMotionBlurShader);
    motionBlurPass.enabled = this.settings.motionBlur;
    composer.addPass(motionBlurPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // Post-tonemap SMAA spatial anti-aliasing for razor-sharp automotive panel seams
    const smaaPass = new SMAAPass();
    smaaPass.enabled = this.settings.preset !== 'low' && this.settings.preset !== 'medium';
    composer.addPass(smaaPass);

    this.composer = composer;
    this.gtaoPass = gtaoPass;
    this.bloomPass = bloomPass;
    this.bokehPass = bokehPass;
    this.motionBlurPass = motionBlurPass;
    this.smaaPass = smaaPass;
  }

  public applySettings(next: GraphicsSettings) {
    this.settings = { ...next };
    const effectiveRatio = this.isSoftwareGl ? 1 : next.pixelRatio;
    this.renderer.setPixelRatio(effectiveRatio);

    const enableShadows = !this.isSoftwareGl && next.shadows;
    this.renderer.shadowMap.enabled = enableShadows;
    this.keyLight.castShadow = enableShadows;
    if (
      enableShadows &&
      this.keyLight.shadow.mapSize.width !== next.shadowMapSize
    ) {
      this.keyLight.shadow.mapSize.set(next.shadowMapSize, next.shadowMapSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }

    if (this.composer) {
      this.composer.setPixelRatio(effectiveRatio);
    }
    if (this.gtaoPass) {
      this.gtaoPass.enabled =
        !this.isSoftwareGl && (next.preset === 'ultra' || next.preset === 'cinematic');
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = !this.isSoftwareGl && next.bloom;
    }
    if (this.bokehPass) {
      this.bokehPass.enabled = !this.isSoftwareGl && next.dof;
    }
    if (this.motionBlurPass) {
      this.motionBlurPass.enabled = !this.isSoftwareGl && next.motionBlur;
    }
    if (this.smaaPass) {
      this.smaaPass.enabled =
        !this.isSoftwareGl && next.preset !== 'low' && next.preset !== 'medium';
    }
  }

  public configurePbrAndBloom(options: {
    toneMapping?: THREE.ToneMapping;
    exposure?: number;
    environmentIntensity?: number;
    bloomStrength?: number;
    bloomRadius?: number;
    bloomThreshold?: number;
  }) {
    if (options.toneMapping !== undefined) {
      this.renderer.toneMapping = options.toneMapping;
    }
    if (options.exposure !== undefined) {
      this.renderer.toneMappingExposure = options.exposure;
    }
    if (options.environmentIntensity !== undefined) {
      this.scene.environmentIntensity = options.environmentIntensity;
    }
    if (this.bloomPass) {
      if (options.bloomStrength !== undefined) this.bloomPass.strength = options.bloomStrength;
      if (options.bloomRadius !== undefined) this.bloomPass.radius = options.bloomRadius;
      if (options.bloomThreshold !== undefined) this.bloomPass.threshold = options.bloomThreshold;
    }
  }

  public applyWeatherLighting(weather: WeatherId, isIndoorLab: boolean) {
    if (isIndoorLab) {
      // Controlled architectural crash-test hall: dominant shadowed key + deep contrast reflections
      const dim = weather === 'night' ? 0.55 : 1.0;
      this.scene.environment = this.labEnvTex;
      this.scene.background = new THREE.Color('#141820');
      this.scene.fog = new THREE.FogExp2('#141820', 0.0022);
      this.keyLight.color.set('#fff5e6');
      this.keyLight.intensity = 2.3 * dim;
      this.sunOffsetDir.set(-18, 25, 14).normalize();
      this.fillLight.color.set('#7a96ba');
      this.fillLight.groundColor.set('#12161e');
      this.fillLight.intensity = 0.18 * dim;
      this.rimLight.color.set('#78a2d6');
      this.rimLight.intensity = 0.26 * dim;
      this.scene.environmentIntensity = 0.56 * dim;
      this.targetExposure = 0.86;
      this.renderer.toneMappingExposure = 0.86;
      return;
    }

    this.scene.environment = this.outdoorEnvTex;

    switch (weather) {
      case 'clear':
        this.scene.background = new THREE.Color('#5f89bc');
        this.scene.fog = new THREE.FogExp2('#7297c2', 0.002);
        this.keyLight.color.set('#fff0d4');
        this.keyLight.intensity = 2.45;
        this.sunOffsetDir.set(-34, 46, 24).normalize();
        this.fillLight.color.set('#7da8dc');
        this.fillLight.groundColor.set('#1f242b');
        this.fillLight.intensity = 0.28;
        this.rimLight.color.set('#a4c6ee');
        this.rimLight.intensity = 0.2;
        this.scene.environmentIntensity = 0.56;
        this.targetExposure = 0.88;
        break;
      case 'overcast':
        this.scene.environment = this.overcastEnvTex;
        this.scene.background = new THREE.Color('#5a6675');
        this.scene.fog = new THREE.FogExp2('#606c7b', 0.0038);
        this.keyLight.color.set('#cfdbe8');
        this.keyLight.intensity = 1.4;
        this.sunOffsetDir.set(-18, 42, 16).normalize();
        this.fillLight.color.set('#8d9dae');
        this.fillLight.groundColor.set('#20242a');
        this.fillLight.intensity = 0.42;
        this.rimLight.intensity = 0.18;
        this.scene.environmentIntensity = 0.48;
        this.targetExposure = 0.92;
        break;
      case 'rain':
        this.scene.environment = this.overcastEnvTex;
        this.scene.background = new THREE.Color('#404b59');
        this.scene.fog = new THREE.FogExp2('#444f5e', 0.0068);
        this.keyLight.color.set('#c2cfe0');
        this.keyLight.intensity = 1.2;
        this.sunOffsetDir.set(-16, 38, 14).normalize();
        this.fillLight.color.set('#718196');
        this.fillLight.groundColor.set('#1a1e24');
        this.fillLight.intensity = 0.38;
        this.rimLight.intensity = 0.26;
        this.scene.environmentIntensity = 0.52;
        this.targetExposure = 0.92;
        break;
      case 'heavy_rain':
        this.scene.background = new THREE.Color('#272f3b');
        this.scene.fog = new THREE.FogExp2('#2a323f', 0.011);
        this.keyLight.color.set('#9eafc4');
        this.keyLight.intensity = 0.88;
        this.sunOffsetDir.set(-12, 34, 12).normalize();
        this.fillLight.color.set('#546378');
        this.fillLight.groundColor.set('#14171d');
        this.fillLight.intensity = 0.36;
        this.rimLight.intensity = 0.22;
        this.scene.environment = this.overcastEnvTex;
        this.scene.environmentIntensity = 0.44;
        this.targetExposure = 0.92;
        break;
      case 'fog':
        this.scene.environment = this.overcastEnvTex;
        this.scene.background = new THREE.Color('#8692a0');
        this.scene.fog = new THREE.FogExp2('#8692a0', 0.019);
        this.keyLight.color.set('#dde4ec');
        this.keyLight.intensity = 1.3;
        this.sunOffsetDir.set(-22, 32, 16).normalize();
        this.fillLight.color.set('#b0bcc8');
        this.fillLight.groundColor.set('#30363e');
        this.fillLight.intensity = 0.48;
        this.rimLight.intensity = 0.16;
        this.scene.environmentIntensity = 0.45;
        this.targetExposure = 0.9;
        break;
      case 'sunrise':
        this.scene.environment = this.goldenEnvTex;
        this.scene.background = new THREE.Color('#ba7f5c');
        this.scene.fog = new THREE.FogExp2('#bd8766', 0.0042);
        this.keyLight.color.set('#ffae6e');
        this.keyLight.intensity = 2.45;
        this.sunOffsetDir.set(58, 18, 26).normalize();
        this.fillLight.color.set('#8598b8');
        this.fillLight.groundColor.set('#281e1b');
        this.fillLight.intensity = 0.32;
        this.rimLight.color.set('#ffc996');
        this.rimLight.intensity = 0.42;
        this.scene.environmentIntensity = 0.58;
        this.targetExposure = 0.94;
        break;
      case 'sunset':
        this.scene.environment = this.goldenEnvTex;
        this.scene.background = new THREE.Color('#7d473c');
        this.scene.fog = new THREE.FogExp2('#7a483e', 0.0048);
        this.keyLight.color.set('#ff8248');
        this.keyLight.intensity = 2.35;
        this.sunOffsetDir.set(-60, 16, -20).normalize();
        this.fillLight.color.set('#56688c');
        this.fillLight.groundColor.set('#1e1618');
        this.fillLight.intensity = 0.3;
        this.rimLight.color.set('#ffa066');
        this.rimLight.intensity = 0.44;
        this.scene.environmentIntensity = 0.55;
        this.targetExposure = 0.94;
        break;
      case 'night':
        this.scene.environment = this.nightEnvTex;
        this.scene.background = new THREE.Color('#080b13');
        this.scene.fog = new THREE.FogExp2('#0a0e18', 0.0078);
        this.keyLight.color.set('#7395cc');
        this.keyLight.intensity = 0.44;
        this.sunOffsetDir.set(-28, 38, -20).normalize();
        this.fillLight.color.set('#22304c');
        this.fillLight.groundColor.set('#0a0d14');
        this.fillLight.intensity = 0.24;
        this.rimLight.color.set('#4c6c9e');
        this.rimLight.intensity = 0.22;
        this.scene.environmentIntensity = 0.28;
        this.targetExposure = 1.04;
        break;
    }
    this.renderer.toneMappingExposure = this.targetExposure;
  }

  public updateShadowTarget(targetPos: THREE.Vector3) {
    // Keep tight 40m shadow frustum centered directly on active vehicle for crisp ground shadows
    this.keyLight.target.position.copy(targetPos);
    this.keyLight.position.copy(targetPos).addScaledVector(this.sunOffsetDir, 42);
    this.keyLight.target.updateMatrixWorld();
  }

  public updateFocusDistance(dist: number) {
    if (this.bokehPass && this.bokehPass.enabled) {
      const uniforms = this.bokehPass.uniforms as Record<string, THREE.IUniform>;
      if (uniforms.focus) {
        uniforms.focus.value = THREE.MathUtils.clamp(dist, 2.5, 60);
      }
    }
  }

  /**
   * Controlled smooth auto-exposure adaptation & subtle speed-scaled motion blur.
   */
  public updatePostEffects(dt: number, speedKmh: number) {
    const adapt = 1 - Math.exp(-dt * 2.5);
    this.renderer.toneMappingExposure +=
      (this.targetExposure - this.renderer.toneMappingExposure) * adapt;

    if (this.motionBlurPass) {
      const strength =
        this.settings.motionBlur && speedKmh > 35
          ? THREE.MathUtils.clamp((speedKmh - 35) / 145, 0, 0.72)
          : 0;
      (this.motionBlurPass.uniforms.uStrength as THREE.IUniform<number>).value = strength;
    }
  }

  public render() {
    const useComposer =
      this.composer &&
      !this.isSoftwareGl &&
      (this.settings.bloom ||
        this.settings.dof ||
        this.settings.motionBlur ||
        (this.gtaoPass?.enabled ?? false) ||
        (this.smaaPass?.enabled ?? false));
    if (useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public captureScreenshot(): string {
    this.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  public resize() {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w / 2, h / 2);
    }
  }

  public afterDraw(cb: () => void): number {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      return window.setTimeout(cb, 80);
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        window.setTimeout(cb, 75);
      }
    };
    return window.setTimeout(poll, 5);
  }

  public dispose() {
    this.labEnvTex?.dispose();
    this.outdoorEnvTex?.dispose();
    this.overcastEnvTex?.dispose();
    this.goldenEnvTex?.dispose();
    this.nightEnvTex?.dispose();
    this.gtaoPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
