import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DirectionalLight, FogExp2, HemisphereLight, MathUtils, Mesh,
  MeshBasicMaterial, PMREMGenerator, Points, PointsMaterial, Scene, SphereGeometry, Vector3, type WebGLRenderer, type Texture,
} from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { FogUniforms } from './atmosphere-fx';

export interface SkyState { timeOfDay: number; turbidity: number; overcast: number; visibilityKm: number }

/**
 * Physically-inspired daylight sky (Preetham), sun & moon, stars, image-based lighting regenerated
 * from the sky when the sun moves, and fog/aerial-perspective colours matched to the horizon.
 */
export class SkySystem {
  readonly sky = new Sky();
  readonly sun = new DirectionalLight('#ffffff', 3);
  readonly hemi = new HemisphereLight('#9ec3ff', '#4a4636', 0.35);
  readonly sunDir = new Vector3();
  readonly fog = new FogExp2('#a9bcd0', 0.00004);
  readonly stars: Points;
  readonly moon: Mesh;
  env: Texture | null = null;
  private pmrem: PMREMGenerator;
  private envScene = new Scene();
  private envSky = new Sky();
  private lastEnvDir = new Vector3(0, -1, 0);
  private lastOvercast = -1;
  state: SkyState = { timeOfDay: 10.5, turbidity: 3, overcast: 0, visibilityKm: 60 };
  /** 0 = full night … 1 = full day */
  daylight = 1;
  horizon = new Color();
  zenith = new Color();

  constructor(renderer: WebGLRenderer, private scene: Scene) {
    this.sky.scale.setScalar(140000);
    this.sky.material.depthWrite = false;
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    scene.add(this.sky);
    this.envSky.scale.setScalar(1000);
    // the HDR sun disc would turn the IBL into a giant light source; the DirectionalLight carries the sun
    this.envSky.material.uniforms.showSunDisc.value = 0;
    this.envSky.material.uniforms.cloudCoverage.value = 0;
    this.envScene.add(this.envSky);
    this.pmrem = new PMREMGenerator(renderer);
    this.sun.castShadow = true;
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = this.fog;
    // stars
    const n = 2500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = new Vector3().randomDirection(); if (v.y < -0.1) v.y = -v.y; v.multiplyScalar(120000); pos.set([v.x, v.y, v.z], i * 3); }
    const sg = new BufferGeometry(); sg.setAttribute('position', new BufferAttribute(pos, 3));
    this.stars = new Points(sg, new PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -9;
    scene.add(this.stars);
    this.moon = new Mesh(new SphereGeometry(1400, 24, 16), new MeshBasicMaterial({ color: '#dfe6f0', fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    this.moon.renderOrder = -8;
    scene.add(this.moon);
  }

  /** Sun direction from local solar time (hours) at a fixed mid-latitude in summer. */
  static sunDirection(hours: number, out: Vector3): Vector3 {
    const lat = 41 * MathUtils.DEG2RAD, decl = 15 * MathUtils.DEG2RAD;
    const H = (hours - 12) * 15 * MathUtils.DEG2RAD;
    const el = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H));
    // azimuth measured from south, positive towards west
    const As = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
    // world: south = +Z, west = −X
    return out.set(-Math.sin(As) * Math.cos(el), Math.sin(el), Math.cos(As) * Math.cos(el));
  }

  update(camPos: Vector3, focus: Vector3): void {
    const s = this.state;
    SkySystem.sunDirection(s.timeOfDay, this.sunDir);
    const elev = this.sunDir.y;
    this.daylight = MathUtils.smoothstep(elev, -0.12, 0.12);
    const oc = s.overcast;
    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDir);
    u.turbidity.value = s.turbidity + oc * 8;
    u.rayleigh.value = MathUtils.lerp(1.6, 0.6, oc) * (elev < 0.1 ? 1.6 : 1);
    u.mieCoefficient.value = 0.004 + oc * 0.02;
    u.mieDirectionalG.value = 0.82;
    this.sky.position.copy(camPos);
    this.stars.position.copy(camPos);
    (this.stars.material as PointsMaterial).opacity = (1 - this.daylight) * (1 - oc) * 0.9;
    const moonDir = this.sunDir.clone().negate().add(new Vector3(0.2, 0.15, 0.1)).normalize();
    this.moon.position.copy(camPos).addScaledVector(moonDir, 110000);
    this.moon.visible = moonDir.y > -0.05 && this.daylight < 0.6;

    // sun light colour: warm at low elevation; dimmed by overcast
    const warm = MathUtils.smoothstep(elev, 0.0, 0.35);
    const sunCol = new Color().setRGB(1, 0.55 + 0.4 * warm, 0.3 + 0.62 * warm);
    const sunI = 3.8 * MathUtils.smoothstep(elev, -0.03, 0.1) * (1 - 0.82 * oc);
    this.sun.color.copy(sunCol);
    this.sun.intensity = sunI;
    if (elev < 0) { // moonlight
      this.sun.color.set('#8fa6d6');
      this.sun.intensity = 0.18 * (1 - oc * 0.7);
    }
    const ld = elev < 0 ? this.moon.position.clone().sub(camPos).normalize() : this.sunDir;
    this.sun.position.copy(focus).addScaledVector(ld, 4000);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();

    // horizon / zenith colours for fog and ambient
    const day = new Color('#a7bed6'), dusk = new Color('#d79a6a'), night = new Color('#0b1220'), grey = new Color('#8e979f');
    const h = new Color().lerpColors(dusk, day, warm);
    h.lerp(night, 1 - this.daylight);
    h.lerp(grey.clone().multiplyScalar(0.25 + 0.75 * this.daylight), oc * 0.85);
    this.horizon.copy(h);
    this.zenith.copy(h).lerp(new Color('#3d6fb0').multiplyScalar(this.daylight), 0.5 * (1 - oc));
    this.fog.color.copy(h);
    const vis = Math.max(0.3, s.visibilityKm) * 1000;
    this.fog.density = 3.2 / vis; // ~4 % contrast at visibility at sea level
    FogUniforms.uSunDir.value.copy(this.sunDir);
    FogUniforms.uSunFog.value.copy(sunCol).multiplyScalar(0.9 * this.daylight * (1 - oc * 0.7)).lerp(h, 0.3);
    FogUniforms.uFogFalloff.value = 1 / (1400 + 2600 * oc);
    this.hemi.color.copy(this.zenith).multiplyScalar(0.6 + 0.4 * this.daylight);
    this.hemi.groundColor.set('#4b4636').multiplyScalar(0.3 + 0.7 * this.daylight);
    this.hemi.intensity = 0.12 + 0.16 * this.daylight + 0.55 * oc * this.daylight;
    this.scene.environmentIntensity = (0.15 + 0.45 * this.daylight) * (1 - 0.3 * oc);

    // regenerate IBL when the sun moved noticeably
    if (!this.env || this.lastEnvDir.angleTo(this.sunDir) > 0.03 || Math.abs(this.lastOvercast - oc) > 0.05) this.rebuildEnv();
  }

  private rebuildEnv(): void {
    this.lastEnvDir.copy(this.sunDir);
    this.lastOvercast = this.state.overcast;
    const u = this.envSky.material.uniforms, su = this.sky.material.uniforms;
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) u[k].value = su[k].value;
    u.sunPosition.value.copy(this.sunDir);
    const old = this.env;
    this.env = this.pmrem.fromScene(this.envScene, 0, 0.1, 2000).texture;
    this.scene.environment = this.env;
    old?.dispose();
  }
}
