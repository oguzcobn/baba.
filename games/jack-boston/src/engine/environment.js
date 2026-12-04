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
    const loader = new RGBELoader();
    const generator = new THREE.PMREMGenerator(renderer);
    const load = async name => {
      const original = await loader.loadAsync(new URL('../../assets/tex/hdri_' + name + '.hdr', import.meta.url).href);
      try { return generator.fromEquirectangular(original); }
      finally { original.dispose(); }
    };
    Promise.allSettled([load('day'), load('night')]).then(([day, night]) => {
      generator.dispose();
      const a = day.value, b = night.value;
      if (!a || !b) {
        scene.environment = (a || b)?.texture ?? null;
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
          void main() { gl_FragColor = mix(texture2D(day, vUV), texture2D(night, vUV), weight); }
        `,
        depthTest: false, depthWrite: false, toneMapped: false,
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
      quad.frustumCulled = false;
      const pass = new THREE.Scene();
      pass.add(quad);
      this.passes = { target, material, scene: pass, camera: new THREE.Camera() };
      this.update(this.weight);
    });
  }

  update(weight) {
    this.weight = weight;
    if (!this.passes) return;
    const { target, material, scene, camera } = this.passes;
    const blend = Math.round(weight * 128) / 128;
    if (material.uniforms.weight.value === blend) return;
    material.uniforms.weight.value = blend;
    const previous = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(previous);
    this.scene.environment = target.texture;
  }
}
