import * as THREE from 'three';
import { EffectComposer } from '../../lib/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from '../../lib/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../../lib/addons/postprocessing/UnrealBloomPass.js';
import { CopyShader } from '../../lib/addons/shaders/CopyShader.js';

const fullscreenVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export class Post {
  constructor(renderer, samples, hdr, bloom, effects) {
    this.r = renderer;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);
    this.rt = new THREE.WebGLRenderTarget(size.x, size.y, { samples, depthTexture, type });

    if (bloom) {
      const buffer = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
      this.composer = new EffectComposer(renderer, buffer);
      this.composer.renderToScreen = false;
      this.composer.setPixelRatio(1);
      // Copy the resolved scene into the bloom chain. FXAA still samples the
      // full-resolution scene and adds only the composited glow atlas.
      this.bloomInput = new ShaderPass(CopyShader, 'unused');
      this.bloomInput.uniforms.tDiffuse.value = this.rt.texture;
      this.bloom = new UnrealBloomPass(new THREE.Vector2(32, 32), 0.55, 0.6, 0.82);
      this.composer.addPass(this.bloomInput);
      this.composer.addPass(this.bloom);
    }

    this.mat = new THREE.ShaderMaterial({
      vertexShader: fullscreenVertex,
      depthTest: false,
      depthWrite: false,
      defines: bloom ? { BLOOM: 1 } : {},
      uniforms: {
        tColor: { value: this.rt.texture },
        tDepth: { value: depthTexture },
        tBloom: { value: this.bloom?.renderTargetsHorizontal[0].texture ?? null },
        res: { value: size },
        cameraNear: { value: 2 },
        cameraFar: { value: 700 },
        px: { value: 1.4 },
        warm: { value: 0 },
        night: { value: 0 },
        outline: { value: effects.outline },
        grain: { value: effects.grainEnabled ? effects.grain : 0 },
        grainFrame: { value: 0 },
      },
      fragmentShader: `
        #include <packing>
        varying vec2 vUv;
        uniform sampler2D tColor, tDepth, tBloom;
        uniform vec2 res;
        uniform float cameraNear, cameraFar, px, warm, night, grain, grainFrame;
        uniform bool outline;

        float viewDepth(vec2 uv) {
          return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar);
        }

        float luma(vec3 color) {
          float y = dot(color, vec3(0.299, 0.587, 0.114));
          return sqrt(y / (1.0 + y));
        }

        vec3 fxaa(vec3 center) {
          vec2 texel = 1.0 / res;
          float nw = luma(texture2D(tColor, vUv + vec2(-1.0, 1.0) * texel).rgb);
          float ne = luma(texture2D(tColor, vUv + vec2(1.0, 1.0) * texel).rgb);
          float sw = luma(texture2D(tColor, vUv + vec2(-1.0, -1.0) * texel).rgb);
          float se = luma(texture2D(tColor, vUv + vec2(1.0, -1.0) * texel).rgb);
          float middle = luma(center);
          float darkest = min(middle, min(min(nw, ne), min(sw, se)));
          float brightest = max(middle, max(max(nw, ne), max(sw, se)));
          if (brightest - darkest < max(0.025, brightest * 0.10)) return center;

          vec2 direction = vec2(sw + se - nw - ne, nw + sw - ne - se);
          float reduction = max((nw + ne + sw + se) * 0.03125, 0.0078125);
          direction = clamp(direction / (min(abs(direction.x), abs(direction.y)) + reduction),
                            vec2(-8.0), vec2(8.0)) * texel;
          vec3 inner = 0.5 * (texture2D(tColor, vUv - direction / 6.0).rgb
                            + texture2D(tColor, vUv + direction / 6.0).rgb);
          vec3 outer = inner * 0.5 + 0.25 * (texture2D(tColor, vUv - direction * 0.5).rgb
                                          + texture2D(tColor, vUv + direction * 0.5).rgb);
          float outerLuma = luma(outer);
          return outerLuma < darkest || outerLuma > brightest ? inner : outer;
        }

        void main() {
          vec3 color = fxaa(texture2D(tColor, vUv).rgb);
          if (outline) {
            vec2 offset = px / res;
            float depth = viewDepth(vUv);
            float edge = abs(viewDepth(vUv + vec2(offset.x, 0.0)) - depth)
                       + abs(viewDepth(vUv - vec2(offset.x, 0.0)) - depth)
                       + abs(viewDepth(vUv + vec2(0.0, offset.y)) - depth)
                       + abs(viewDepth(vUv - vec2(0.0, offset.y)) - depth);
            edge = smoothstep(0.012, 0.04, edge / max(depth, 1.0));
            color *= 1.0 - 0.92 * edge * step(depth, cameraFar * 0.6);
          }
          #ifdef BLOOM
          color += texture2D(tBloom, vUv).rgb;
          #endif

          vec2 vignette = vUv - 0.5;
          color *= 1.0 - dot(vignette, vignette) * 0.35;
          color = mix(color, color * vec3(1.06, 1.0, 0.92), warm);
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>

          color = gl_FragColor.rgb;
          float brightness = dot(color, vec3(0.2126, 0.7152, 0.0722));
          float shadows = 1.0 - smoothstep(0.05, 0.55, brightness);
          float highlights = smoothstep(0.45, 0.95, brightness);
          color = (color - 0.5) * mix(1.08, 1.035, night) + 0.5;
          vec3 shadowTint = vec3(18.0, 32.0, 58.0) / 255.0;
          vec3 highlightTint = vec3(255.0, 220.0, 168.0) / 255.0;
          vec3 shadowGrade = shadowTint * (brightness / 0.121);
          color = mix(color, shadowGrade, shadows * night * 0.45);
          color = mix(color, brightness * highlightTint, highlights * 0.15);
          if (grain > 0.0) {
            vec3 p = fract(vec3(gl_FragCoord.xy, grainFrame) * 0.1031);
            p += dot(p, p.yzx + 33.33);
            float noise = fract((p.x + p.y) * p.z) - 0.5;
            color += noise * grain * 0.08;
          }
          gl_FragColor.rgb = clamp(color, 0.0, 1.0);
        }
      `,
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene();
    this.qs.add(this.quad);
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  dispose() {
    try {
      this.rt.dispose();
      this.rt.depthTexture?.dispose();
      this.composer?.dispose();
      this.bloomInput?.dispose();
      this.bloom?.dispose();
      this.mat.dispose();
      this.quad.geometry.dispose();
    } catch { }
  }

  resize() {
    const size = this.r.getDrawingBufferSize(this.mat.uniforms.res.value);
    this.rt.setSize(size.x, size.y);
    this.mat.uniforms.px.value = Math.max(1, this.r.getPixelRatio() * 1.1);
    if (this.composer) {
      // UnrealBloomPass starts its pyramid at half of this input.
      this.composer.setSize(Math.max(32, Math.floor(size.x / 2)), Math.max(32, Math.floor(size.y / 2)));
    }
  }

  setEffects(effects) {
    this.mat.uniforms.outline.value = effects.outline;
    this.mat.uniforms.grain.value = effects.grainEnabled ? effects.grain : 0;
  }

  render(scene, camera) {
    const u = this.mat.uniforms;
    u.cameraNear.value = camera.near;
    u.cameraFar.value = camera.far;
    if (u.grain.value > 0) u.grainFrame.value = (u.grainFrame.value + 1) % 64;

    this.r.setRenderTarget(this.rt);
    this.r.render(scene, camera);

    if (this.composer) {
      // Gündüz: mat yüzeyler hale yapmasın (#120). Gece: #117 değerleri.
      this.bloom.threshold = THREE.MathUtils.lerp(1.2, 0.90, u.night.value);
      this.bloom.strength = THREE.MathUtils.lerp(0.18, 0.40, u.night.value);
      this.bloom.radius = THREE.MathUtils.lerp(0.60, 0.55, u.night.value);
      this.composer.render();
    }

    this.r.setRenderTarget(null);
    this.r.render(this.qs, this.qc);
  }
}
