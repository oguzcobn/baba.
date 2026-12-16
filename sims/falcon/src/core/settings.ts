/** Graphics quality presets (Low … Cinematic) and persisted user settings. */
export interface QualityPreset {
  id: 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';
  label: string;
  renderScale: number;
  shadows: number; // shadow map size, 0 = off
  terrainRes: number;
  terrainSplit: number;
  aircraftDetail: number;
  textureSize: number;
  bloom: number;
  smaa: boolean;
  clouds: number; // cloud ray-march steps
  vegetation: number; // vegetation radius (m)
  particles: number; // particle budget multiplier
  motionBlur: boolean;
  dof: boolean;
  adaptive: boolean;
}

export const PRESETS: QualityPreset[] = [
  { id: 'low', label: 'Low', renderScale: 0.8, shadows: 1024, terrainRes: 32, terrainSplit: 1.6, aircraftDetail: 0.5, textureSize: 1024, bloom: 0.0, smaa: false, clouds: 24, vegetation: 1200, particles: 0.4, motionBlur: false, dof: false, adaptive: true },
  { id: 'medium', label: 'Medium', renderScale: 1, shadows: 2048, terrainRes: 48, terrainSplit: 2.0, aircraftDetail: 0.75, textureSize: 2048, bloom: 0.18, smaa: true, clouds: 40, vegetation: 2000, particles: 0.7, motionBlur: false, dof: false, adaptive: true },
  { id: 'high', label: 'High', renderScale: 1, shadows: 2048, terrainRes: 64, terrainSplit: 2.2, aircraftDetail: 1, textureSize: 2048, bloom: 0.22, smaa: true, clouds: 56, vegetation: 2800, particles: 1, motionBlur: true, dof: false, adaptive: true },
  { id: 'ultra', label: 'Ultra', renderScale: 1.25, shadows: 4096, terrainRes: 64, terrainSplit: 2.8, aircraftDetail: 1, textureSize: 4096, bloom: 0.25, smaa: true, clouds: 72, vegetation: 3600, particles: 1.3, motionBlur: true, dof: true, adaptive: false },
  { id: 'cinematic', label: 'Cinematic', renderScale: 1.5, shadows: 4096, terrainRes: 96, terrainSplit: 3.2, aircraftDetail: 1.25, textureSize: 4096, bloom: 0.28, smaa: true, clouds: 96, vegetation: 4500, particles: 1.6, motionBlur: true, dof: true, adaptive: false },
];

export function preset(id: string): QualityPreset { return PRESETS.find((p) => p.id === id) ?? PRESETS[2]; }

export interface UserSettings { quality: QualityPreset['id']; metric: boolean; volume: number; fov: number; livery: string; adaptiveResolution: boolean; /** Render resolution multiplier (0.5 … 2) on top of the preset. */ resolution: number }
const KEY = 'falcon.settings.v1';
export function loadSettings(): UserSettings {
  const def: UserSettings = { quality: 'high', metric: false, volume: 0.8, fov: 72, livery: 'ghost', adaptiveResolution: false, resolution: 1 };
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<UserSettings>;
    // settings saved before the resolution option existed had adaptive resolution on by default: turn it off once
    if (stored.resolution === undefined) stored.adaptiveResolution = false;
    const r = { ...def, ...stored };
    r.resolution = Math.min(2, Math.max(0.5, +r.resolution || 1));
    return r;
  } catch { return def; }
}
export function saveSettings(s: UserSettings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }
