// Ortak malzemeler + gece ışıklı pencere maskeleri
import * as THREE from 'three';
import * as T from '../engine/textures.js?v=78';

export const nightMats = [];   // gece emissive yoğunluğu değişen malzemeler
export const lampMats = [];    // lamba başları
const mcache = new Map();

function maskFrom(dayTex, nightTex) {
  const a = dayTex.image, b = nightTex.image, w = a.width, h = a.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d');
  const da = a.getContext('2d').getImageData(0, 0, w, h).data, nb = b.getContext('2d').getImageData(0, 0, w, h);
  const d = nb.data;
  // Aynı maskeden pürüzlülük haritası: gece yanan pencere pikselleri camdır → parlak (ortamı yansıtır), duvar mat.
  const rc = document.createElement('canvas'); rc.width = w; rc.height = h; const rctx = rc.getContext('2d'); const rough = rctx.createImageData(w, h), r = rough.data;
  for (let i = 0; i < d.length; i += 4) {
    const diff = Math.abs(d[i] - da[i]) + Math.abs(d[i + 1] - da[i + 1]) + Math.abs(d[i + 2] - da[i + 2]);
    const glass = diff >= 40;
    if (!glass) { d[i] = d[i + 1] = d[i + 2] = 0; }
    const g = glass ? 40 : 255; r[i] = r[i + 1] = r[i + 2] = g; r[i + 3] = 255; // G kanalı × roughness(0.88) → cam ≈0.14
  }
  ctx.putImageData(nb, 0, 0); rctx.putImageData(rough, 0, 0);
  const mask = T.toTex(c); mask.userData = { roughness: T.toTex(rc, { srgb: false }) };
  return mask;
}

// PBR anahtarı: yüksek/ultra kalitede (ve masaüstünde) dünya yüzeyleri MeshStandardMaterial (pürüzlülük/metallik,
// ortam yansıması) olur; zayıf cihazlarda eski Lambert korunur. Dünya kurulmadan önce Game.constructor ayarlar.
let PBR = true;
export function setPbr(v) { PBR = !!v; }
export function pbrEnabled() { return PBR; }
// Anahtar adından fiziksel yüzey tahmini (metal sac, cam/neon, boya) — gerisi mat sıva/taş/ahşap
const METAL = /^(cont|ctop|bwh|rolldoor|tzcrane|crane|dump|darkMetal|stallroof|tsroof|wh)/, GLOSSY = /^(neon|bsign|sign|ppsign|tzsign|saloonSign)/;
function surfaceProps(key = '') {
  if (METAL.test(key)) return { roughness: 0.55, metalness: 0.45 };
  if (GLOSSY.test(key)) return { roughness: 0.35, metalness: 0 };
  return { roughness: 0.86, metalness: 0 };
}
export function worldMat(opts, key = '') {
  return PBR ? new THREE.MeshStandardMaterial({ ...surfaceProps(key), ...opts }) : new THREE.MeshLambertMaterial(opts);
}
export function lambert(key, tex, opts = {}) {
  if (mcache.has(key)) return mcache.get(key);
  const m = worldMat({ map: tex, ...opts }, key);
  mcache.set(key, m); return m;
}

const wetness = { value: 0 };
const environmentStrength = 0.75;
const detailedWeather = { value: true };

export function setDetailedWeather(enabled) { detailedWeather.value = enabled; }

function useSurface(material, name, metres, overlay = null) {
  const asphalt = name === 'asphalt';
  const brick = name === 'red_brick';
  const mode = overlay ? (brick ? 'facade' : 'markings') : 'plain';
  T.pbrMaps(name).then(([map, normalMap, roughnessMap]) => {
    Object.assign(material, { map, normalMap, roughnessMap });
    material.onBeforeCompile = shader => {
      shader.uniforms.surfaceTile = { value: metres };
      shader.uniforms.surfaceWet = asphalt ? wetness : { value: 0 };
      if (asphalt) shader.uniforms.surfacePuddles = detailedWeather;
      if (overlay) shader.uniforms.surfaceOverlay = { value: overlay };
      shader.vertexShader = 'uniform float surfaceTile; varying vec3 vSurfaceWorld; varying vec2 vSurfaceUV;\n' +
        shader.vertexShader.replace('#include <uv_vertex>', `
          #include <uv_vertex>
          vSurfaceWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          vSurfaceUV = uv;
          vec3 axis = normalize(mat3(modelMatrix) * normal);
          vec2 surfaceUV = abs(axis.y) > 0.5
            ? vec2(vSurfaceWorld.x, -vSurfaceWorld.z)
            : vec2(dot(vSurfaceWorld.xz, normalize(vec2(axis.z, -axis.x))), vSurfaceWorld.y);
          vMapUv = vNormalMapUv = vRoughnessMapUv = surfaceUV / surfaceTile;
        `);
      shader.fragmentShader = 'uniform bool surfacePuddles; uniform float surfaceWet; uniform sampler2D surfaceOverlay; varying vec3 vSurfaceWorld; varying vec2 vSurfaceUV;\n' +
        shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec2 macro = vSurfaceWorld.xz * 0.13 + vSurfaceWorld.y * 0.11;
          float variation = sin(macro.x + sin(macro.y * 1.31)) * sin(macro.y * 0.71);
          diffuseColor.rgb *= (1.0 + 0.14 * variation) * mix(1.0, 0.65, surfaceWet);
          ${mode === 'facade' ? `
            vec2 panel = fract(vSurfaceUV);
            float windowColumn = mod(panel.x, 0.5);
            if (windowColumn > 0.108 && windowColumn < 0.364 && panel.y > 0.255 && panel.y < 0.79) {
              diffuseColor.rgb = texture2D(surfaceOverlay, vSurfaceUV).rgb;
            }
          ` : mode === 'markings' ? `
            vec4 paint = texture2D(surfaceOverlay, vSurfaceUV);
            diffuseColor.rgb = mix(diffuseColor.rgb * 0.84, paint.rgb, paint.a * 0.92);
          ` : ''}
        `).replace('#include <roughnessmap_fragment>', `
          float surfaceRoughness = texture2D(roughnessMap, vRoughnessMapUv).g;
          float roughnessFactor = roughness * mix(mix(0.87, 1.0, surfaceRoughness), 1.0, surfaceWet);
          ${mode === 'markings' ? 'roughnessFactor = mix(roughnessFactor, 0.82, paint.a);' : ''}
          ${asphalt ? `
            if (surfacePuddles && surfaceWet > 0.0) {
              vec2 puddleUV = vSurfaceWorld.xz * 0.48;
              float basin = sin(puddleUV.x + cos(puddleUV.y * 0.73)) * sin(puddleUV.y * 1.3);
              float puddle = smoothstep(0.2, 0.7, basin + (0.5 - surfaceRoughness) * 0.38);
              float wetRoughness = mix(0.28, 0.06, puddle);
              roughnessFactor = mix(roughnessFactor, wetRoughness, surfaceWet);
            }
          ` : ''}
        `);
    };
    material.customProgramCacheKey = () => 'surface-' + mode;
    material.needsUpdate = true;
  }).catch(() => { /* The original canvas material remains in use. */ });
  return material;
}

function surface(name, fallback, metres, overlay) {
  return useSurface(new THREE.MeshStandardMaterial({
    map: fallback, roughness: 0.92, normalScale: new THREE.Vector2(0.8, 0.8),
  }), name, metres, overlay);
}

export function updateSurfaceWeather(rain, lamp) {
  wetness.value = THREE.MathUtils.smoothstep(rain, 0.3, 0.75);
  for (const road of [M.road, M.inter]) {
    road.roughness = THREE.MathUtils.lerp(0.92, 0.19, wetness.value);
    road.normalScale.setScalar(THREE.MathUtils.lerp(0.8, 0.4, wetness.value));
    road.metalness = 0.08 * wetness.value;
    road.envMapIntensity = THREE.MathUtils.lerp(environmentStrength, 1.4, wetness.value);
  }
  M.fountain.color.set(0x2b6d8c).lerp(waterNightColor, lamp * 0.72);
  M.water.color.set('#70a6ac').lerp(waterNightColor, lamp);
}

const waterNightColor = new THREE.Color('#0f1f38');

export function addFacadeImage(batcher, id, side, cx, y, cz, w, d, size = 2.8) {
  const key = 'photo-facade-' + id;
  if (!mcache.has(key)) {
    const mat = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.75, toneMapped: false });
    mat.visible = false;
    mat.userData.noShadow = true;
    mat.userData.nightGain = [4, 7].includes(id) ? 0.35 : 1.5;
    nightMats.push(mat);
    mcache.set(key, mat);
    T.imageAsset('signs/sign_' + String(id).padStart(2, '0') + '.jpg', { repeat: false }).then(texture => {
      mat.map = mat.emissiveMap = texture;
      mat.visible = true;
      mat.needsUpdate = true;
    }).catch(() => { /* Leave the original shopfront visible. */ });
  }
  const normal = { px: [1, 0, 0], nx: [-1, 0, 0], pz: [0, 0, 1], nz: [0, 0, -1] }[side];
  const [nx, , nz] = normal;
  batcher.quad(mcache.get(key), [cx + nx * (w / 2 + 0.035), y, cz + nz * (d / 2 + 0.035)],
    normal, [nz, 0, -nx], [0, 1, 0], size / 2, size / 2);
}

export function litMat(key, dayTex, nightTex, brick = false) {
  if (mcache.has(key)) return mcache.get(key);
  const mask = maskFrom(dayTex, nightTex);
  const options = { map: dayTex, emissive: 0xffffff, emissiveMap: mask, emissiveIntensity: 0, toneMapped: false };
  const m = brick ? new THREE.MeshStandardMaterial({ ...options, roughness: 0.9, normalScale: new THREE.Vector2(0.8, 0.8) })
    : worldMat(PBR ? { ...options, roughness: 0.88, roughnessMap: mask.userData.roughness, envMapIntensity: 1.2 } : options, 'facade');
  if (brick) useSurface(m, 'red_brick', 3.2, dayTex);
  nightMats.push(m); mcache.set(key, m); return m;
}

export const M = {};
export function initMaterials() {
  if (M.road) return;
  M.road = surface('asphalt', T.roadTex(), 5.3, T.roadTex(true));
  M.inter = surface('asphalt', T.intersectionTex(), 5.3, T.intersectionTex(true));
  M.side = surface('sidewalk', T.sidewalkTex(), 3.6);
  M.curb = lambert('curb', T.curbTex());
  M.grass = new THREE.MeshStandardMaterial({ map: T.grassTex(), roughness: 0.92 });
  M.sand = new THREE.MeshStandardMaterial({ map: T.sandTex(), roughness: 0.92 });
  M.dirt = new THREE.MeshStandardMaterial({ map: T.dirtTex(), roughness: 0.92 });
  M.conc = surface('concrete_wall', T.concreteTex(), 6.4);
  M.parking = surface('concrete_wall', T.concreteTex(true), 6.4);
  M.plaza = surface('cobblestone', T.plazaTex(), 4.3);
  M.plaza.color.setRGB(0.83, 0.83, 0.83, THREE.SRGBColorSpace);
  M.plaza.normalScale.set(0.9, 0.9);
  M.plaza.roughness = 0.85;
  M.roofFlat = lambert('rf1', T.roofTex('flat', '#6d6a66', 0));
  M.roofFlat2 = lambert('rf2', T.roofTex('flat', '#55585c', 1));
  M.roofMetal = lambert('rm', T.roofTex('metal', '#8a9096', 0));
  M.roofMetal2 = lambert('rm2', T.roofTex('metal', '#7e6a5a', 1));
  M.shingles = ['#5b4a45', '#3f4a5a', '#6b3b32', '#4a4f45', '#7a5a46'].map((c, i) => lambert('sh' + i, T.roofTex('shingle', c, i)));
  M.metalBox = lambert('mbox', T.upperFacadeTex('metal', '#9aa3a8', 0));
  M.bark = lambert('bark', T.barkTex());
  M.foliage = ['#4f7d3a', '#5d8a3f', '#3f6e3a', '#6b8f45'].map((c, i) => {
    const m = lambert('fol' + i, T.foliageTex(c));
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = M.windTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wp = modelMatrix * vec4(position,1.0);
         float sway = sin(uTime*1.3 + wp.x*0.15 + wp.z*0.11) * 0.25 * max(0.0, position.y - 2.0) * 0.25;
         transformed.x += sway; transformed.z += sway*0.6;`);
    };
    return m;
  });
  M.windTime = { value: 0 };
  M.pole = worldMat({ color: 0x3b4046 }, 'darkMetal');
  M.lampHead = worldMat({ color: 0x2c2f33, emissive: 0xffd28a, emissiveIntensity: 0, toneMapped: false }, 'darkMetal');
  lampMats.push(M.lampHead);
  M.wood = worldMat({ color: 0x7a5a3e }, 'wood');
  M.red = worldMat({ color: 0xb8312f }, 'red');
  M.darkMetal = worldMat({ color: 0x3a3f44 }, 'darkMetal');
  M.white = worldMat({ color: 0xf0ede6 }, 'white');
  M.fence = worldMat({ color: 0xe9e4d8 }, 'fence');
  M.rock = surface('concrete_wall', T.concreteTex(), 5.7);
  M.rock.color = new THREE.Color(0x8d8576);
  M.hedge = lambert('hedge', T.foliageTex('#3d6a32'));
  const normal = T.waterNormalTex();
  M.water = new THREE.MeshPhysicalMaterial({
    map: T.waterTex(), normalMap: normal, normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0x70a6ac, transparent: true, opacity: 0.91, roughness: 0.10, metalness: 0.1, envMapIntensity: 1.5,
  });
  M.water.map.repeat.set(60, 12);
  const waveShader = shader => {
    shader.uniforms.detailedWater = detailedWeather;
    shader.fragmentShader = 'uniform bool detailedWater;\n' + shader.fragmentShader.replace('#include <normal_fragment_maps>',
      THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;',
        `if (detailedWater) {
           vec2 crossWave = texture2D(normalMap, vNormalMapUv.yx * vec2(-0.79, 0.83)).xy * 2.0 - 1.0;
           mapN.xy += crossWave.yx * 0.65;
         }
         mapN.xy *= normalScale;`));
  };
  M.water.onBeforeCompile = waveShader;
  M.fountain = new THREE.MeshPhysicalMaterial({
    color: 0x2b6d8c, normalMap: normal, normalScale: new THREE.Vector2(0.68, 0.68),
    roughness: 0.08, metalness: 0.1, envMapIntensity: 1.5, transparent: true, opacity: 0.87,
  });
  M.fountain.onBeforeCompile = waveShader;
  M.lightPool = new THREE.MeshBasicMaterial({ map: T.lightPoolTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  M.lightPool.userData.noShadow = true;
}

export function setReflectiveEnvironment(texture) {
  for (const material of [M.water, M.fountain, M.road, M.inter]) {
    if (material.envMap === texture) continue;
    material.envMap = texture;
    material.needsUpdate = true;
  }
}
