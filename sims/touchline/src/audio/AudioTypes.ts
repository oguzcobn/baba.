export type SoundCueId =
  | 'kick_soft'
  | 'kick_power'
  | 'kick_volley'
  | 'kick_header'
  | 'ball_bounce'
  | 'footstep'
  | 'grass_slide'
  | 'goalpost_hit'
  | 'net_swish'
  | 'whistle_short'
  | 'whistle_long'
  | 'whistle_fulltime'
  | 'crowd_gasp'
  | 'crowd_save'
  | 'crowd_goal'
  | 'menu_click';

export type CrowdMood = 'calm' | 'building' | 'chance' | 'save' | 'goal' | 'fulltime';

export interface SpatialPoint3 {
  x: number;
  y: number;
  z: number;
}

export interface AudioTriggerRecord {
  cue: SoundCueId;
  gain: number;
  position: SpatialPoint3;
  timestampMs: number;
  pitchRate: number;
}

export interface AudioEngineDiagnostics {
  unlocked: boolean;
  muted: boolean;
  hasWebAudio: boolean;
  masterVolume: number;
  peakGainClamped: boolean;
  totalTriggers: number;
  recentCues: SoundCueId[];
  crowdIntensity: number;
  crowdMood: CrowdMood;
}
