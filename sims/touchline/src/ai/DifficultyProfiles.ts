import { AIDifficulty, DifficultyProfile } from './AITypes';

/**
 * Four difficulty tiers governed strictly by tactical intelligence, scan frequency,
 * passing-lane vision, anticipation, and realistic human goalkeeper reaction delay
 * (160 ms – 240 ms). Zero artificial speed boosts or physics cheats.
 */
export const DIFFICULTY_PROFILES: Record<AIDifficulty, DifficultyProfile> = {
  Amateur: {
    id: 'Amateur',
    scanHz: 4.5,
    gkReactionDelaySec: 0.24,
    passVisionQuality: 0.62,
    shotSelectionThreshold: 0.44,
    markingTightness: 0.56,
    throughRunRecognition: 0.45,
    interceptionLeadFactor: 0.52,
    maxPressers: 1,
    decisionCooldownSec: 0.72,
  },
  SemiPro: {
    id: 'SemiPro',
    scanHz: 7.0,
    gkReactionDelaySec: 0.21,
    passVisionQuality: 0.76,
    shotSelectionThreshold: 0.54,
    markingTightness: 0.72,
    throughRunRecognition: 0.66,
    interceptionLeadFactor: 0.70,
    maxPressers: 1,
    decisionCooldownSec: 0.52,
  },
  Pro: {
    id: 'Pro',
    scanHz: 10.0,
    gkReactionDelaySec: 0.185,
    passVisionQuality: 0.89,
    shotSelectionThreshold: 0.62,
    markingTightness: 0.86,
    throughRunRecognition: 0.84,
    interceptionLeadFactor: 0.88,
    maxPressers: 2,
    decisionCooldownSec: 0.38,
  },
  WorldClass: {
    id: 'WorldClass',
    scanHz: 12.0,
    gkReactionDelaySec: 0.16,
    passVisionQuality: 0.96,
    shotSelectionThreshold: 0.70,
    markingTightness: 0.95,
    throughRunRecognition: 0.95,
    interceptionLeadFactor: 0.96,
    maxPressers: 2,
    decisionCooldownSec: 0.28,
  },
};

export function getDifficultyProfile(difficulty: AIDifficulty): DifficultyProfile {
  return DIFFICULTY_PROFILES[difficulty];
}
