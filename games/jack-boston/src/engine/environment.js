import * as THREE from 'three';
import { RGBELoader } from '../../lib/addons/loaders/RGBELoader.js';

// CubeUV atlases have matching layouts. Blend their prefiltered texels, including
// every roughness mip, without running the PMREM convolution during gameplay.
export class WorldEnvironment {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.weight = 0;
    this.passes = null;
    this.maps = {};
    this.nightRequested = false;
    this.load('day');
  }

  async load(name) {
    const loader = new RGBELoader();
    try {
      const original = await loader.loadAsync(new URL('../../assets/tex/hdri_' + name + '.hdr', import.meta.url).href);
      const generator = new THREE.PMREMGenerator(this.renderer);
      const previous = this.renderer.getRenderTarget();
      try { this.maps[name] = generator.fromEquirectangular(original); }
      finally {
        original.dispose();
        generator.dispose();
        this.renderer.setRenderTarget(previous);
      }
      this.refreshMaps();
    } catch { /* Keep the environment that has already loaded. */ }
  }

  refreshMaps() {
    const { day: a, night: b } = this.maps;
    if (!a || !b) {
      this.scene.environment = (a || b)?.texture ?? null;
      return;
    }
    const target = new THREE.WebGLRenderTarget(a.width, a.height, {
      type: THREE.HalfFloatType, depthBuffer: false,
      colorSpace: THREE.LinearSRGBColorSpace,
    });
    target.texture.mapping = THREE.CubeUVReflectionMapping;
    const material = new THREE.ShaderMaterial({
      uniforms: { day: { value: a.texture }, night: { value: b.texture }, weight: { value: -1 } },
      vertexShader: 'varying vec2 vUV; void main() { vUV = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        varying vec2 vUV;
        uniform sampler2D day, night;
        uniform float weight;
        void main() {
          vec3 nightSample = texture2D(night, vUV).rgb;
          float luminance = dot(nightSample, vec3(0.2126, 0.7152, 0.0722));
          // Keep the HDR highlight structure while taking the amber cast out of ambient fill.
          vec3 cool = luminance * vec3(0.56, 0.75, 1.05);
          vec3 balancedNight = mix(cool, nightSample, 0.18);
          gl_FragColor = vec4(mix(texture2D(day, vUV).rgb, balancedNight, weight), 1.0);
        }
      `,
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const pass = new THREE.Scene();
    pass.add(quad);
    this.passes = { target, material, scene: pass, camera: new THREE.Camera() };
    this.update(this.weight);
  }

  update(weight, allowNight = false) {
    this.weight = weight;
    if (allowNight && weight > 0.05 && !this.nightRequested) {
      this.nightRequested = true;
      this.load('night');
    }
    if (!this.passes) return;
    const { target, material, scene, camera } = this.passes;
    const blend = Math.round(THREE.MathUtils.smoothstep(weight, 0, 1) * 128) / 128;
    if (material.uniforms.weight.value === blend) return;
    material.uniforms.weight.value = blend;
    const previous = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(previous);
    this.scene.environment = target.texture;
  }
}
