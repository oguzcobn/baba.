import * as THREE from 'three';

export interface RendererOptions {
  container: HTMLElement;
  maxPixelRatio?: number;
  antialias?: boolean;
}

export interface RendererBundle {
  renderer: THREE.WebGLRenderer;
  isWebGL2: boolean;
  resize: () => void;
  dispose: () => void;
}

export function createWebGL2Renderer(options: RendererOptions): RendererBundle {
  const { container, maxPixelRatio = 2, antialias = true } = options;

  const renderer = new THREE.WebGLRenderer({
    antialias,
    powerPreference: 'high-performance',
    stencil: false,
    depth: true,
  });

  const isWebGL2 = renderer.capabilities.isWebGL2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.appendChild(renderer.domElement);

  const resize = () => {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    renderer.setSize(width, height, false);
  };

  window.addEventListener('resize', resize);

  const dispose = () => {
    window.removeEventListener('resize', resize);
    renderer.dispose();
    if (renderer.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return { renderer, isWebGL2, resize, dispose };
}
