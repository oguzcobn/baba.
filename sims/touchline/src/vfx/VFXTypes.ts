export type WeatherConditionId = 'sunny' | 'sunset' | 'night' | 'overcast' | 'rain';

export type ParticleKind = 'grass_divot' | 'water_splash' | 'street_dust' | 'confetti';

export type ReplayCameraAngle = 'behind_shooter' | 'low_angle' | 'isometric_zoom';

export interface ParticlePoolStats {
  capacity: number;
  activeCount: number;
  totalEmitted: number;
  heapAllocationsPerUpdate: number;
}

export interface WeatherStateSnapshot {
  condition: WeatherConditionId;
  wetPitch: boolean;
  rainActive: boolean;
  rainDropCount: number;
  fogDensity: number;
  sunIntensity: number;
}

export interface ReplayDiagnostics {
  recording: boolean;
  playing: boolean;
  bufferedFrames: number;
  maxFrames: number;
  bufferedSeconds: number;
  playbackSpeed: number;
  playbackProgress: number;
  activeAngle: ReplayCameraAngle;
  replayCount: number;
}
