import { HalfFloatType, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export interface PostSettings { bloom: number; smaa: boolean; grade: boolean; renderScale: number }

/** Colour grading + vignette + subtle film grain applied in linear HDR before tone mapping. */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uExposure: { value: 1 }, uVignette: { value: 0.22 }, uTime: { value: 0 }, uSat: { value: 1.1 }, uContrast: { value: 1.08 }, uRedout: { value: 0 }, uBlackout: { value: 0 }, uShake: { value: 0 }, uHazeA: { value: new Vector2() }, uHazeB: { value: new Vector2() }, uHazeW: { value: 0.02 }, uHazeS: { value: 0 }, uAspect: { value: 1.7 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uContrast, uExposure, uVignette, uTime, uSat, uRedout, uBlackout, uShake, uHazeW, uHazeS, uAspect; uniform vec2 uHazeA, uHazeB; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
  void main(){
    vec2 uv = vUv;
    // exhaust heat haze: refraction-like wobble inside a cone that follows the projected plume axis
    if (uHazeS > 0.001) {
      vec2 ab = uHazeB - uHazeA;
      float s = clamp(dot(uv - uHazeA, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
      vec2 d2 = (uv - (uHazeA + ab * s)) * vec2(uAspect, 1.0);
      float w = uHazeW * (0.5 + 1.6 * s);
      float m = (1.0 - smoothstep(0.0, w, length(d2))) * smoothstep(0.0, 0.04, s) * (1.0 - s) * uHazeS;
      uv += m * 0.0045 * vec2(sin(uv.y * 210.0 - uTime * 31.0) + 0.5 * sin(uv.x * 340.0 + uTime * 23.0), cos(uv.x * 190.0 + uTime * 27.0));
    }
    vec3 c = texture2D(tDiffuse, uv).rgb * uExposure;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, uSat);
    // gentle contrast around mid-grey in linear HDR (counteracts the milky look of aerial haze)
    c = 0.18 * pow(max(c, vec3(0.0)) / 0.18, vec3(uContrast));
    float r = length(uv - 0.5);
    c *= 1.0 - uVignette * smoothstep(0.35, 0.85, r);
    // g-induced tunnel vision (grey/black-out) and red-out
    float tunnel = smoothstep(0.75 - uBlackout * 0.6, 0.2 - uBlackout * 0.2, r);
    c = mix(c, vec3(l) * 0.6, clamp(uBlackout * 1.5, 0.0, 1.0) * 0.5);
    c *= mix(1.0, tunnel, clamp(uBlackout, 0.0, 1.0));
    c = mix(c, vec3(l * 0.9, l * 0.1, l * 0.08) + vec3(0.12,0.0,0.0), clamp(uRedout, 0.0, 1.0) * 0.8);
    c += (h(uv * 731.0) - 0.5) * 0.012 * (0.4 + l);
    gl_FragColor = vec4(c, 1.0);
  }`,
};

export class Post {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  smaa: SMAAPass;
  renderPass: RenderPass;
  constructor(private renderer: WebGLRenderer, scene: Scene, camera: Camera, s: PostSettings) {
    const size = renderer.getSize(new Vector2());
    const rt = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 0 });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new Vector2(size.x, size.y), s.bloom, 0.45, 5.0);
    // soft-knee high pass: only the energy above the threshold blooms, and it is bounded, so a
    // bright HDR sky around the sun cannot veil the whole frame (only highlights glow)
    const hp = this.bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace('gl_FragColor = mix( outputColor, texel, alpha );',
      'float e = clamp(v - luminosityThreshold, 0.0, 3.0); gl_FragColor = vec4(texel.rgb * (e / max(v, 1e-4)) * alpha, 1.0);');
    hp.needsUpdate = true;
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.smaa = new SMAAPass();
    this.composer.addPass(this.smaa);
    this.apply(s);
    this.setScale(s.renderScale);
  }
  apply(s: PostSettings): void {
    this.bloom.enabled = s.bloom > 0.001;
    this.bloom.strength = s.bloom;
    this.smaa.enabled = s.smaa;
    this.grade.enabled = s.grade;
  }
  /** Internal resolution relative to the canvas (adaptive resolution / quality presets). */
  scale = 1;
  setScale(scale: number): void {
    this.scale = scale;
    // cap the internal buffer at 3 device pixels per CSS pixel (4K-class supersampling is the ceiling)
    this.composer.setPixelRatio(Math.min(3, this.renderer.getPixelRatio() * scale));
  }
  setSize(w: number, h: number): void { this.composer.setSize(w, h); }
  render(dt: number): void { this.grade.uniforms.uTime.value += dt; this.composer.render(dt); }
  dispose(): void { this.composer.dispose(); void this.renderer; }
}
