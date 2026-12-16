import { CharacterSpec, TeamKitConfig } from './CharacterTypes';

export const FC_SOLARIS_OUTFIELD_KIT: TeamKitConfig = {
  teamName: 'FC Solaris',
  shortCode: 'SOL',
  pattern: 'sash',
  primaryColor: '#16284c',
  secondaryColor: '#223d73',
  accentColor: '#f5b82e',
  shortsColor: '#111e38',
  socksColor: '#16284c',
  numberColor: '#ffffff',
  crestColor: '#f5b82e',
};

export const FC_SOLARIS_GK_KIT: TeamKitConfig = {
  teamName: 'FC Solaris',
  shortCode: 'SOL',
  pattern: 'solid',
  primaryColor: '#00a8c6',
  secondaryColor: '#007d94',
  accentColor: '#111827',
  shortsColor: '#111827',
  socksColor: '#00a8c6',
  numberColor: '#ffffff',
  crestColor: '#f5b82e',
};

export const ATLETICO_VERDE_OUTFIELD_KIT: TeamKitConfig = {
  teamName: 'Atletico Verde',
  shortCode: 'ATV',
  pattern: 'stripes',
  primaryColor: '#f3f5f2',
  secondaryColor: '#16794b',
  accentColor: '#0f291e',
  shortsColor: '#144d33',
  socksColor: '#f3f5f2',
  numberColor: '#11161b',
  crestColor: '#16794b',
};

export const ATLETICO_VERDE_GK_KIT: TeamKitConfig = {
  teamName: 'Atletico Verde',
  shortCode: 'ATV',
  pattern: 'hoops',
  primaryColor: '#f59e0b',
  secondaryColor: '#d97706',
  accentColor: '#18181b',
  shortsColor: '#18181b',
  socksColor: '#f59e0b',
  numberColor: '#11161b',
  crestColor: '#18181b',
};

/**
 * Full 5v5 tactical lineup (10 unique anatomical players) placed on the Modern European pitch.
 * Home team (FC Solaris) defends West (-X), attacks East (+X).
 * Away team (Atletico Verde) defends East (+X), attacks West (-X).
 */
export const DEFAULT_5V5_ROSTER: readonly CharacterSpec[] = [
  // === HOME: FC SOLARIS (5 players) ===
  {
    id: 'sol_gk_1',
    name: 'M. Lindqvist',
    number: 1,
    teamId: 'home',
    role: 'GK',
    kit: FC_SOLARIS_GK_KIT,
    appearance: {
      heightMeters: 1.94,
      weightKg: 88,
      bodyType: 'goalkeeper',
      faceStructure: 'broad',
      skinTone: '#e8c3a4',
      hairStyle: 'undercut',
      hairColor: '#9c7848',
      bootPrimaryColor: '#141820',
      bootAccentColor: '#22d3ee',
      gloveColor: '#f4f6f8',
    },
    attributes: { pace: 62, agility: 81, strength: 84, balance: 80, stamina: 76, dribbling: 54, passing: 74, shooting: 40, defending: 70, goalkeeping: 88 },
    spawnPosition: [-17.2, 0, 0.0],
    facingYawRad: Math.PI / 2,
  },
  {
    id: 'sol_def_4',
    name: 'K. Diallo',
    number: 4,
    teamId: 'home',
    role: 'DEF',
    kit: FC_SOLARIS_OUTFIELD_KIT,
    appearance: {
      heightMeters: 1.88,
      weightKg: 85,
      bodyType: 'powerful',
      faceStructure: 'broad',
      skinTone: '#6d452c',
      hairStyle: 'fade',
      hairColor: '#141210',
      bootPrimaryColor: '#f5f6f8',
      bootAccentColor: '#f5b82e',
    },
    attributes: { pace: 78, agility: 72, strength: 89, balance: 82, stamina: 86, dribbling: 70, passing: 79, shooting: 64, defending: 87, goalkeeping: 20 },
    spawnPosition: [-10.5, 0, -1.8],
    facingYawRad: Math.PI / 2,
  },
  {
    id: 'sol_mid_8',
    name: 'L. Moretti',
    number: 8,
    teamId: 'home',
    role: 'MID',
    kit: FC_SOLARIS_OUTFIELD_KIT,
    appearance: {
      heightMeters: 1.77,
      weightKg: 72,
      bodyType: 'balanced',
      faceStructure: 'oval',
      skinTone: '#d9ab86',
      hairStyle: 'flow',
      hairColor: '#2d2018',
      bootPrimaryColor: '#e11d48',
      bootAccentColor: '#ffffff',
    },
    attributes: { pace: 82, agility: 86, strength: 71, balance: 85, stamina: 90, dribbling: 86, passing: 89, shooting: 78, defending: 74, goalkeeping: 18 },
    spawnPosition: [-5.8, 0, 5.4],
    facingYawRad: Math.PI / 2 - 0.18,
  },
  {
    id: 'sol_mid_10',
    name: 'R. Silva',
    number: 10,
    teamId: 'home',
    role: 'MID',
    kit: FC_SOLARIS_OUTFIELD_KIT,
    appearance: {
      heightMeters: 1.72,
      weightKg: 67,
      bodyType: 'agile',
      faceStructure: 'sharp',
      skinTone: '#c38c61',
      hairStyle: 'curls',
      hairColor: '#1b1410',
      bootPrimaryColor: '#f59e0b',
      bootAccentColor: '#111827',
    },
    attributes: { pace: 89, agility: 93, strength: 64, balance: 91, stamina: 84, dribbling: 92, passing: 87, shooting: 84, defending: 56, goalkeeping: 15 },
    spawnPosition: [-5.2, 0, -5.2],
    facingYawRad: Math.PI / 2 + 0.18,
  },
  {
    id: 'sol_fwd_9',
    name: 'E. Demir',
    number: 9,
    teamId: 'home',
    role: 'FWD',
    kit: FC_SOLARIS_OUTFIELD_KIT,
    appearance: {
      heightMeters: 1.84,
      weightKg: 80,
      bodyType: 'athletic',
      faceStructure: 'sharp',
      skinTone: '#d7a57c',
      hairStyle: 'crop',
      hairColor: '#1e1916',
      bootPrimaryColor: '#22c55e',
      bootAccentColor: '#0f172a',
    },
    attributes: { pace: 87, agility: 83, strength: 82, balance: 81, stamina: 82, dribbling: 84, passing: 77, shooting: 89, defending: 45, goalkeeping: 16 },
    spawnPosition: [-2.2, 0, 0.8],
    facingYawRad: Math.PI / 2,
  },

  // === AWAY: ATLETICO VERDE (5 players) ===
  {
    id: 'atv_gk_1',
    name: 'T. Alvarez',
    number: 1,
    teamId: 'away',
    role: 'GK',
    kit: ATLETICO_VERDE_GK_KIT,
    appearance: {
      heightMeters: 1.92,
      weightKg: 86,
      bodyType: 'goalkeeper',
      faceStructure: 'oval',
      skinTone: '#ce9770',
      hairStyle: 'crop',
      hairColor: '#1c1714',
      bootPrimaryColor: '#18181b',
      bootAccentColor: '#f59e0b',
      gloveColor: '#fef3c7',
    },
    attributes: { pace: 64, agility: 83, strength: 82, balance: 79, stamina: 75, dribbling: 56, passing: 76, shooting: 42, defending: 68, goalkeeping: 87 },
    spawnPosition: [17.2, 0, 0.0],
    facingYawRad: -Math.PI / 2,
  },
  {
    id: 'atv_def_5',
    name: 'B. Novak',
    number: 5,
    teamId: 'away',
    role: 'DEF',
    kit: ATLETICO_VERDE_OUTFIELD_KIT,
    appearance: {
      heightMeters: 1.90,
      weightKg: 87,
      bodyType: 'powerful',
      faceStructure: 'broad',
      skinTone: '#ecc5a7',
      hairStyle: 'undercut',
      hairColor: '#664a30',
      bootPrimaryColor: '#111827',
      bootAccentColor: '#22c55e',
    },
    attributes: { pace: 76, agility: 70, strength: 90, balance: 83, stamina: 85, dribbling: 68, passing: 78, shooting: 60, defending: 88, goalkeeping: 19 },
    spawnPosition: [10.4, 0, 1.9],
    facingYawRad: -Math.PI / 2,
  },
  {
    id: 'atv_mid_6',
    name: 'H. Sato',
    number: 6,
    teamId: 'away',
    role: 'MID',
    kit: ATLETICO_VERDE_OUTFIELD_KIT,
    appearance: {
      heightMeters: 1.74,
      weightKg: 68,
      bodyType: 'agile',
      faceStructure: 'sharp',
      skinTone: '#e2b994',
      hairStyle: 'ponytail',
      hairColor: '#151418',
      bootPrimaryColor: '#3b82f6',
      bootAccentColor: '#f8fafc',
    },
    attributes: { pace: 86, agility: 91, strength: 66, balance: 89, stamina: 92, dribbling: 88, passing: 86, shooting: 76, defending: 75, goalkeeping: 15 },
    spawnPosition: [5.6, 0, -5.2],
    facingYawRad: -Math.PI / 2 - 0.16,
  },
  {
    id: 'atv_mid_7',
    name: 'S. Mensah',
    number: 7,
    teamId: 'away',
    role: 'MID',
    kit: ATLETICO_VERDE_OUTFIELD_KIT,
    appearance: {
      heightMeters: 1.81,
      weightKg: 76,
      bodyType: 'athletic',
      faceStructure: 'oval',
      skinTone: '#593520',
      hairStyle: 'curls',
      hairColor: '#121010',
      bootPrimaryColor: '#f43f5e',
      bootAccentColor: '#fde047',
    },
    attributes: { pace: 90, agility: 87, strength: 77, balance: 84, stamina: 88, dribbling: 87, passing: 82, shooting: 81, defending: 67, goalkeeping: 17 },
    spawnPosition: [5.4, 0, 5.4],
    facingYawRad: -Math.PI / 2 + 0.16,
  },
  {
    id: 'atv_fwd_11',
    name: 'A. Costa',
    number: 11,
    teamId: 'away',
    role: 'FWD',
    kit: ATLETICO_VERDE_OUTFIELD_KIT,
    appearance: {
      heightMeters: 1.82,
      weightKg: 77,
      bodyType: 'balanced',
      faceStructure: 'sharp',
      skinTone: '#d49d74',
      hairStyle: 'fade',
      hairColor: '#231914',
      bootPrimaryColor: '#ffffff',
      bootAccentColor: '#10b981',
    },
    attributes: { pace: 88, agility: 86, strength: 76, balance: 83, stamina: 83, dribbling: 86, passing: 79, shooting: 88, defending: 48, goalkeeping: 15 },
    spawnPosition: [2.4, 0, -0.9],
    facingYawRad: -Math.PI / 2,
  },
];

/**
 * 6-character showcase lineup exercising all 5 body types, all 6 hairstyles,
 * goalkeeper gloves, front & back jersey numbers, and both team kits.
 */
export function buildCharacterShowcaseSpecs(): CharacterSpec[] {
  const picks = [
    DEFAULT_5V5_ROSTER[0]!, // GK (1.94m, undercut, cyan GK kit + gloves)
    DEFAULT_5V5_ROSTER[1]!, // DEF (1.88m, powerful, fade, Solaris #4)
    DEFAULT_5V5_ROSTER[3]!, // MID (1.72m, agile, curls, Solaris #10)
    DEFAULT_5V5_ROSTER[2]!, // MID (1.77m, balanced, flow, Solaris #8 - turned to show back number)
    DEFAULT_5V5_ROSTER[7]!, // MID (1.74m, agile, ponytail, Verde #6)
    DEFAULT_5V5_ROSTER[8]!, // MID (1.81m, athletic, curls, Verde #7 - turned to show back number)
  ];

  return picks.map((p, idx) => ({
    ...p,
    id: `showcase_${idx}`,
    spawnPosition: [(idx - 2.5) * 1.45, 0, 0],
    // Alternate facing camera vs showing back jersey numbers clearly
    facingYawRad: idx === 3 || idx === 5 ? -Math.PI * 0.72 : Math.PI * 0.25,
  }));
}
