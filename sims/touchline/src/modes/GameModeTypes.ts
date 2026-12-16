import { AIDifficulty, FormationId } from '../ai/AITypes';
import { TeamKitConfig } from '../characters/CharacterTypes';
import { MatchFormat } from '../gameplay/MatchTypes';
import { QualityPresetId } from '../rendering/QualityPresets';
import { StadiumId } from '../stadiums/StadiumRegistry';
import { WeatherConditionId } from '../vfx/VFXTypes';

export type GameModeId =
  | 'quick_match'
  | 'street_5v5'
  | 'match_7v7'
  | 'match_11v11'
  | 'penalty_shootout'
  | 'free_kick_challenge'
  | 'training_arena'
  | 'tournament'
  | 'league'
  | 'career';

export interface GameModeMeta {
  id: GameModeId;
  title: string;
  subtitle: string;
  defaultFormat: MatchFormat;
  defaultStadium: StadiumId;
  category: 'play' | 'challenge' | 'competition';
  accent: string;
}

export const GAME_MODE_CATALOG: readonly GameModeMeta[] = [
  {
    id: 'quick_match',
    title: 'Quick Match',
    subtitle: 'Instant 5v5, 7v7, or 11v11 exhibition in any stadium.',
    defaultFormat: '5v5',
    defaultStadium: 'modern_european',
    category: 'play',
    accent: '#22C55E',
  },
  {
    id: 'street_5v5',
    title: '5v5 Street Football',
    subtitle: 'Fast-bounce concrete cage football at Court 09.',
    defaultFormat: '5v5',
    defaultStadium: 'street_arena',
    category: 'play',
    accent: '#F97316',
  },
  {
    id: 'match_7v7',
    title: '7v7 Football',
    subtitle: 'Expanded 60m pitch, 2-3-1 tactics, and touchline officials.',
    defaultFormat: '7v7',
    defaultStadium: 'small_urban',
    category: 'play',
    accent: '#06B6D4',
  },
  {
    id: 'match_11v11',
    title: '11v11 Football',
    subtitle: 'Full regulation pitch, 4-3-3/4-4-2/3-5-2 tactics, and offside rule.',
    defaultFormat: '11v11',
    defaultStadium: 'night_floodlit',
    category: 'play',
    accent: '#818CF8',
  },
  {
    id: 'penalty_shootout',
    title: 'Penalty Shootout',
    subtitle: '5-round + sudden-death spot kicks under stadium pressure.',
    defaultFormat: '5v5',
    defaultStadium: 'night_floodlit',
    category: 'challenge',
    accent: '#F59E0B',
  },
  {
    id: 'free_kick_challenge',
    title: 'Free Kick Challenge',
    subtitle: '5 progressive dead-ball spots with Magnus bend and target scoring.',
    defaultFormat: '5v5',
    defaultStadium: 'coastal_pitch',
    category: 'challenge',
    accent: '#38BDF8',
  },
  {
    id: 'training_arena',
    title: 'Training Arena',
    subtitle: 'Open pitch dribbling, shooting, and passing sandbox with instant reset.',
    defaultFormat: '5v5',
    defaultStadium: 'mountain_stadium',
    category: 'challenge',
    accent: '#34D399',
  },
  {
    id: 'tournament',
    title: 'Tournament Mode',
    subtitle: '8-club knockout cup from Quarterfinals to trophy lift.',
    defaultFormat: '5v5',
    defaultStadium: 'modern_european',
    category: 'competition',
    accent: '#FACC15',
  },
  {
    id: 'league',
    title: 'League Mode',
    subtitle: '8-club round-robin table with points, goal difference, and fixtures.',
    defaultFormat: '5v5',
    defaultStadium: 'modern_european',
    category: 'competition',
    accent: '#6EE7B7',
  },
  {
    id: 'career',
    title: 'Career Mode',
    subtitle: 'Lead your club across seasons with kit customization and squad upgrades.',
    defaultFormat: '5v5',
    defaultStadium: 'modern_european',
    category: 'competition',
    accent: '#A78BFA',
  },
];

export interface MatchLaunchConfig {
  mode: GameModeId;
  format: MatchFormat;
  stadiumId: StadiumId;
  weather: WeatherConditionId;
  difficulty: AIDifficulty;
  presetId?: QualityPresetId;
  homeClubId: string;
  awayClubId: string;
  homeFormation: FormationId;
  awayFormation: FormationId;
  halfDurationSec?: number;
  allowExtraTime?: boolean;
  penaltiesOnDraw?: boolean;
  humanTeam?: 'home' | null;
  customHomeKit?: TeamKitConfig | null;
  homeAttributeBoost?: number;
  competitionContext?: {
    kind: 'tournament' | 'league' | 'career';
    fixtureId: string;
  };
}

export interface TournamentMatchNode {
  id: string;
  round: 'QF' | 'SF' | 'FINAL';
  slotIndex: number;
  homeClubId: string | null;
  awayClubId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerClubId: string | null;
  played: boolean;
}

export interface TournamentState {
  id: string;
  name: string;
  userClubId: string;
  format: MatchFormat;
  difficulty: AIDifficulty;
  currentRound: 'QF' | 'SF' | 'FINAL' | 'COMPLETE';
  matches: TournamentMatchNode[];
  championClubId: string | null;
}

export interface LeagueTableRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export interface LeagueFixture {
  id: string;
  matchday: number;
  homeClubId: string;
  awayClubId: string;
  homeScore: number | null;
  awayScore: number | null;
  played: boolean;
}

export interface LeagueState {
  id: string;
  name: string;
  season: number;
  userClubId: string;
  format: MatchFormat;
  difficulty: AIDifficulty;
  currentMatchday: number;
  totalMatchdays: number;
  clubIds: string[];
  table: LeagueTableRow[];
  fixtures: LeagueFixture[];
  completed: boolean;
  championClubId: string | null;
}

export interface CareerUpgrades {
  attackLevel: number;
  midfieldLevel: number;
  defenseLevel: number;
  fitnessLevel: number;
}

export interface CareerState {
  clubId: string;
  managerName: string;
  season: number;
  xp: number;
  budget: number;
  trophies: string[];
  upgrades: CareerUpgrades;
  league: LeagueState;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
}

export interface GlobalStats {
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  bestFreeKickScore: number;
  bestShootoutStreak: number;
  trophiesWon: number;
}

export interface ProgressionSaveData {
  version: number;
  customKits: Record<string, TeamKitConfig>;
  tournament: TournamentState | null;
  league: LeagueState | null;
  career: CareerState | null;
  stats: GlobalStats;
  preferences: {
    lastMode: GameModeId;
    lastStadium: StadiumId;
    lastWeather: WeatherConditionId;
    lastDifficulty: AIDifficulty;
    lastHomeClubId: string;
    lastAwayClubId: string;
  };
}

export interface FreeKickRoundSpec {
  round: number;
  spot: [number, number, number];
  wallCenter: [number, number, number];
  wallCount: number;
  distanceM: number;
  label: string;
}

export interface FreeKickChallengeState {
  active: boolean;
  round: number;
  totalRounds: number;
  score: number;
  goalsScored: number;
  streak: number;
  awaitingKick: boolean;
  inFlight: boolean;
  flightTimerSec: number;
  completed: boolean;
  lastResultLabel: string | null;
  currentSpot: FreeKickRoundSpec;
}
