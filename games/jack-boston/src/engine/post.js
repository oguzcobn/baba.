import * as THREE from 'three';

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
      this.bloomX = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
      this.bloomY = this.bloomX.clone();
      this.blur = new THREE.ShaderMaterial({
        vertexShader: fullscreenVertex,
        uniforms: {
          source: { value: null },
          stride: { value: new THREE.Vector2() },
          threshold: { value: 1.15 },
          extract: { value: true },
        },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        fragmentShader: `
          varying vec2 vUv;
          uniform sampler2D source;
          uniform vec2 stride;
          uniform float threshold;
          uniform bool extract;

          vec3 tap(vec2 uv) {
            vec3 color = texture2D(source, uv).rgb;
            if (!extract) return color;
            float brightness = max(color.r, max(color.g, color.b));
            float knee = 0.3;
            float soft = clamp(brightness - threshold + knee, 0.0, 2.0 * knee);
            soft = soft * soft / (4.0 * knee);
            return color * max(soft, brightness - threshold) / max(brightness, 0.0001);
          }

          void main() {
            vec3 color = tap(vUv) * 0.227027;
            color += (tap(vUv + stride * 1.384615) + tap(vUv - stride * 1.384615)) * 0.316216;
            color += (tap(vUv + stride * 3.230769) + tap(vUv - stride * 3.230769)) * 0.070270;
            gl_FragColor = vec4(color, 1.0);
          }
        `,
      });
    }

    this.mat = new THREE.ShaderMaterial({
      vertexShader: fullscreenVertex,
      depthTest: false,
      depthWrite: false,
      defines: bloom ? { BLOOM: 1 } : {},
      uniforms: {
        tColor: { value: this.rt.texture },
        tDepth: { value: depthTexture },
        tBloom: { value: this.bloomY?.texture ?? null },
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
          color += texture2D(tBloom, vUv).rgb * mix(0.22, 0.44, night);
          #endif

          vec2 vignette = vUv - 0.5;
          color *= 1.0 - dot(vignette, vignette) * 0.55;
          color = mix(color, color * vec3(1.06, 1.0, 0.92), warm);
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>

          color = gl_FragColor.rgb;
          float brightness = dot(color, vec3(0.2126, 0.7152, 0.0722));
          float shadows = 1.0 - smoothstep(0.05, 0.55, brightness);
          float highlights = smoothstep(0.45, 0.95, brightness);
          color = (color - 0.5) * 1.08 + 0.5;
          color *= 1.0 + shadows * vec3(-0.035, 0.0, 0.08)
                       + highlights * vec3(0.045, 0.012, -0.04);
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
      this.bloomX?.dispose();
      this.bloomY?.dispose();
      this.blur?.dispose();
      this.mat.dispose();
      this.quad.geometry.dispose();
    } catch { }
  }

  resize() {
    const size = this.r.getDrawingBufferSize(this.mat.uniforms.res.value);
    this.rt.setSize(size.x, size.y);
    this.mat.uniforms.px.value = Math.max(1, this.r.getPixelRatio() * 1.1);
    if (this.bloomX) {
      const w = Math.max(1, Math.floor(size.x / 2));
      const h = Math.max(1, Math.floor(size.y / 2));
      this.bloomX.setSize(w, h);
      this.bloomY.setSize(w, h);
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

    if (this.blur) {
      const blur = this.blur.uniforms;
      this.quad.material = this.blur;
      blur.source.value = this.rt.texture;
      blur.extract.value = true;
      blur.threshold.value = THREE.MathUtils.lerp(1.15, 0.8, u.night.value);
      blur.stride.value.set(1.5 / this.bloomX.width, 0);
      this.r.setRenderTarget(this.bloomX);
      this.r.render(this.qs, this.qc);

      blur.source.value = this.bloomX.texture;
      blur.extract.value = false;
      blur.stride.value.set(0, 1.5 / this.bloomY.height);
      this.r.setRenderTarget(this.bloomY);
      this.r.render(this.qs, this.qc);
      this.quad.material = this.mat;
    }

    this.r.setRenderTarget(null);
    this.r.render(this.qs, this.qc);
  }
}
