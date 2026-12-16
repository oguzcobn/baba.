export type QualityPresetId = 'Low' | 'Medium' | 'High' | 'Ultra';

export interface QualityPresetConfig {
  id: QualityPresetId;
  targetFps: number;
  maxPixelRatio: number;
  minDynamicScale: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  grassClumpCount: number;
  spectatorDensity: number; // 0..1
  bloomEnabled: boolean;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  anisotropy: number;
  drawCallBudget: number;
  offscreenAnimInterval: number;
}

export const QUALITY_PRESETS: Record<QualityPresetId, QualityPresetConfig> = {
  Low: {
    id: 'Low',
    targetFps: 30,
    maxPixelRatio: 1.0,
    minDynamicScale: 0.65,
    shadowsEnabled: false,
    shadowMapSize: 512,
    grassClumpCount: 0,
    spectatorDensity: 0.25,
    bloomEnabled: false,
    bloomStrength: 0,
    bloomRadius: 0,
    bloomThreshold: 1.0,
    anisotropy: 2,
    drawCallBudget: 65,
    offscreenAnimInterval: 4,
  },
  Medium: {
    id: 'Medium',
    targetFps: 60,
    maxPixelRatio: 1.25,
    minDynamicScale: 0.75,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    grassClumpCount: 10000,
    spectatorDensity: 0.55,
    bloomEnabled: false,
    bloomStrength: 0,
    bloomRadius: 0,
    bloomThreshold: 1.0,
    anisotropy: 4,
    drawCallBudget: 95,
    offscreenAnimInterval: 3,
  },
  High: {
    id: 'High',
    targetFps: 60,
    maxPixelRatio: 1.5,
    minDynamicScale: 0.85,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    grassClumpCount: 24000,
    spectatorDensity: 0.85,
    bloomEnabled: true,
    bloomStrength: 0.22,
    bloomRadius: 0.45,
    bloomThreshold: 0.88,
    anisotropy: 8,
    drawCallBudget: 130,
    offscreenAnimInterval: 2,
  },
  Ultra: {
    id: 'Ultra',
    targetFps: 60,
    maxPixelRatio: 2.0,
    minDynamicScale: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    grassClumpCount: 42000,
    spectatorDensity: 1.0,
    bloomEnabled: true,
    bloomStrength: 0.26,
    bloomRadius: 0.5,
    bloomThreshold: 0.85,
    anisotropy: 16,
    drawCallBudget: 170,
    offscreenAnimInterval: 2,
  },
};

export function getQualityPreset(id: QualityPresetId): QualityPresetConfig {
  return QUALITY_PRESETS[id];
}
