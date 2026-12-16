import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { QualityPresetConfig } from './QualityPresets';

export interface PostFXBundle {
  enabled: boolean;
  render: () => void;
  resize: (width: number, height: number, pixelRatio: number) => void;
  dispose: () => void;
}

/**
 * Restrained post-processing pipeline (subtle bloom + ACES Filmic OutputPass)
 * that automatically bypasses to direct WebGL2 rendering on Medium/Low mobile presets.
 */
export function createPostFXPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  preset: QualityPresetConfig
): PostFXBundle {
  if (!preset.bloomEnabled) {
    return {
      enabled: false,
      render: () => renderer.render(scene, camera),
      resize: () => {},
      dispose: () => {},
    };
  }

  const size = new THREE.Vector2();
  renderer.getSize(size);
  const w = Math.max(1, size.x);
  const h = Math.max(1, size.y);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);

  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
    preset.bloomStrength,
    preset.bloomRadius,
    preset.bloomThreshold
  );
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  return {
    enabled: true,
    render: () => {
      composer.render();
    },
    resize: (width: number, height: number, pixelRatio: number) => {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(Math.max(1, width), Math.max(1, height));
      bloomPass.resolution.set(
        Math.max(1, Math.floor(width / 2)),
        Math.max(1, Math.floor(height / 2))
      );
    },
    dispose: () => {
      bloomPass.dispose();
      outputPass.dispose();
      composer.dispose();
    },
  };
}
