import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DirectionalLight, FogExp2, HemisphereLight, MathUtils, Mesh,
  MeshBasicMaterial, PMREMGenerator, ShaderMaterial, BackSide, Points, PointsMaterial, Scene, SphereGeometry, Vector3, type WebGLRenderer, type Texture,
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
  /** grey cloud-deck dome blended over the clear-sky model when overcast */
  readonly deck: Mesh<SphereGeometry, ShaderMaterial>;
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
    // soft-cap the scattered sky radiance (not the sun disc) below the bloom threshold: the mie
    // glow around a high sun otherwise blooms into a veil over the whole frame
    const sm = this.sky.material;
    sm.fragmentShader = sm.fragmentShader.replace('vec3 texColor = ( Lin + L0 ) * 0.04 + sundiscColor',
      'vec3 scat = ( Lin + L0 ) * 0.04; float sl = dot( scat, vec3( 0.2126, 0.7152, 0.0722 ) ); scat *= ( 3.0 * ( 1.0 - exp( -sl / 3.0 ) ) ) / max( sl, 1e-5 );\n\t\t\tvec3 texColor = scat + sundiscColor');
    sm.needsUpdate = true;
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
    this.deck = new Mesh(new SphereGeometry(1, 32, 16), new ShaderMaterial({
      side: BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new Color() }, uHor: { value: new Color() }, uA: { value: 0 }, uFlash: { value: 0 }, uBand: { value: 0 } },
      vertexShader: `varying vec3 vD;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `uniform vec3 uTop, uHor; uniform float uA, uFlash, uBand; varying vec3 vD;
        #include <common>
        #include <logdepthbuf_pars_fragment>
        float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
        void main(){
          #include <logdepthbuf_fragment>
          float y = vD.y;
          vec2 p = vD.xz / max(y, 0.04) * 1.5;
          float n = vn(p) * 0.6 + vn(p * 2.3) * 0.3 + vn(p * 5.1) * 0.1;
          vec3 c = mix(uHor, uTop * (0.75 + 0.5 * n), smoothstep(0.0, 0.5, y)) * (1.0 + uFlash);
          float a = uA * mix(1.0, smoothstep(0.35, 0.65, n), 0.35 * (1.0 - uA)) * smoothstep(-0.25, 0.04, y);
          // low-visibility haze band: the sky near the horizon disappears into the fog colour
          float band = uBand * (1.0 - smoothstep(-0.1, mix(0.04, 3.0, uBand * uBand), y));
          c = mix(c, uHor, band * (1.0 - a));
          gl_FragColor = vec4(c, max(a, band));
        }`,
    }));
    this.deck.scale.setScalar(120000);
    this.deck.renderOrder = -7; this.deck.frustumCulled = false;
    scene.add(this.deck);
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
    u.mieCoefficient.value = 0.003 + oc * 0.02;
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
    const sunI = 3.8 * MathUtils.smoothstep(elev, -0.03, 0.1) * (1 - 0.9 * oc);
    this.sun.color.copy(sunCol);
    this.sun.intensity = sunI;
    if (elev < 0) { // moonlight
      this.sun.color.set('#8fa6d6');
      this.sun.intensity = 0.9 * (1 - oc * 0.6);
    }
    const ld = elev < 0 ? this.moon.position.clone().sub(camPos).normalize() : this.sunDir;
    this.sun.position.copy(focus).addScaledVector(ld, 4000);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();

    // horizon / zenith colours for fog and ambient
    const day = new Color('#93b0d3'), dusk = new Color('#d08c5e'), night = new Color('#142238'), grey = new Color('#7d8790');
    const h = new Color().lerpColors(dusk, day, warm);
    h.lerp(night, 1 - this.daylight);
    h.lerp(grey.clone().multiplyScalar((0.25 + 0.75 * this.daylight) * (1 - 0.4 * oc * oc)), oc * 0.85);
    this.horizon.copy(h);
    this.zenith.copy(h).lerp(new Color('#3d6fb0').multiplyScalar(this.daylight), 0.5 * (1 - oc));
    this.fog.color.copy(h);
    const vis = Math.max(0.3, s.visibilityKm) * 1000;
    this.fog.density = 2.4 / vis; // ~9 % contrast left at the visibility distance (crisper than a white wall)
    FogUniforms.uSunDir.value.copy(this.sunDir);
    FogUniforms.uSunFog.value.copy(sunCol).multiplyScalar(0.9 * this.daylight * (1 - oc * 0.7)).lerp(h, 0.3);
    FogUniforms.uFogFalloff.value = 1 / (1400 + 2600 * oc);
    this.hemi.color.copy(this.zenith).multiplyScalar(0.6 + 0.4 * this.daylight).lerp(new Color('#4a5f86'), 1 - this.daylight);
    this.hemi.groundColor.set('#4b4636').multiplyScalar(0.3 + 0.7 * this.daylight);
    // night keeps a moonlit ambient so terrain, aircraft and cockpit stay readable
    this.hemi.intensity = 0.24 + 0.04 * this.daylight + 0.12 * oc * this.daylight - 0.1 * oc + 0.55 * (1 - this.daylight);
    // sky IBL kept low: the Preetham environment is strongly blue and washed the aircraft paint out to
    // near-white; the sun and hemisphere light carry the shading instead (measured on the chase view)
    this.scene.environmentIntensity = (0.1 + 0.12 * this.daylight) * (1 - 0.6 * oc);

    // overcast deck
    const du = this.deck.material.uniforms;
    this.deck.position.copy(camPos);
    du.uA.value = MathUtils.smoothstep(oc, 0.05, 0.75) * 0.97;
    du.uHor.value.copy(h);
    du.uTop.value.set('#8e979f').multiplyScalar((0.12 + 0.6 * this.daylight) * (1 - 0.45 * oc));
    du.uBand.value = MathUtils.clamp(1 - s.visibilityKm / 35, 0, 1);
    this.deck.visible = du.uA.value > 0.01 || du.uBand.value > 0.01;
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
