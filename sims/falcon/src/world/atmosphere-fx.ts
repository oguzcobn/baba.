import { Color, Material, ShaderChunk, Vector3, type WebGLProgramParametersWithUniforms } from 'three';

/**
 * Global height-based exponential fog with sun in-scattering, patched into every built-in
 * material through ShaderChunk overrides and a shared uniform block. Gives aerial perspective:
 * distant terrain fades into the horizon colour, valleys hold denser haze than mountain tops.
 */
export const FogUniforms = {
  uSunDir: { value: new Vector3(0, 1, 0) },
  uSunFog: { value: new Color(1, 0.9, 0.7) },
  uFogFalloff: { value: 1 / 1400 },
  uFogBase: { value: 0 },
};

let installed = false;
export function installAtmosphere(): void {
  if (installed) return;
  installed = true;
  ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogWorld;
#endif`;
  ShaderChunk.fog_vertex = `#ifdef USE_FOG
  #ifdef USE_INSTANCING
    vFogWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vFogWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif
#endif`;
  ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;
varying vec3 vFogWorld;
uniform float fogDensity;
uniform vec3 uSunDir;
uniform vec3 uSunFog;
uniform float uFogFalloff;
uniform float uFogBase;
vec4 heightFog(vec3 wp) {
  vec3 rd = wp - cameraPosition;
  float dist = max(length(rd), 1e-3);
  vec3 dir = rd / dist;
  float b = uFogFalloff;
  float h0 = max(cameraPosition.y - uFogBase, 0.0);
  float ry = dir.y;
  float k = abs(ry) < 1e-4 ? dist : (1.0 - exp(-dist * ry * b)) / (ry * b);
  float od = fogDensity * exp(-h0 * b) * k;
  float f = 1.0 - exp(-od);
  float s = pow(max(dot(dir, uSunDir), 0.0), 6.0);
  vec3 c = mix(fogColor, uSunFog, s * 0.6);
  return vec4(c, clamp(f, 0.0, 1.0));
}
#endif`;
  ShaderChunk.fog_fragment = `#ifdef USE_FOG
  vec4 hf = heightFog(vFogWorld);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hf.rgb, hf.a);
#endif`;

  const hook = (shader: WebGLProgramParametersWithUniforms) => { Object.assign(shader.uniforms, FogUniforms); };
  Material.prototype.onBeforeCompile = hook as never;
}

/** Call from materials that define their own onBeforeCompile. */
export function addFogUniforms(shader: WebGLProgramParametersWithUniforms): void { Object.assign(shader.uniforms, FogUniforms); }
