import * as THREE from 'three';

export type MatchFormat = '5v5' | '7v7' | '11v11';

export type MatchPhase =
  | 'lineup_intro'
  | 'kickoff'
  | 'live'
  | 'goal_celebration'
  | 'set_piece_setup'
  | 'set_piece_ready'
  | 'halftime'
  | 'extra_time_break'
  | 'penalty_shootout'
  | 'fulltime';

export type MatchHalf = 1 | 2 | 3 | 4 | 5; // 1=1st Half, 2=2nd Half, 3=ET1, 4=ET2, 5=Penalties

export type SetPieceKind =
  | 'kickoff'
  | 'throw_in'
  | 'corner_kick'
  | 'goal_kick'
  | 'free_kick'
  | 'penalty_kick';

export interface SetPieceState {
  kind: SetPieceKind;
  awardedTo: 'home' | 'away';
  takerId: string | null;
  spot: THREE.Vector3;
  setupTimerSec: number;
  setupDurationSec: number;
  readyElapsedSec: number;
  minOpponentDistanceM: number;
}

export interface AdvantageState {
  active: boolean;
  beneficiaryTeam: 'home' | 'away';
  offenderId: string;
  victimId: string;
  foulSpot: THREE.Vector3;
  severity: 'free_kick' | 'yellow_card';
  remainingSec: number;
}

export interface PenaltyKickAttempt {
  round: number;
  teamId: 'home' | 'away';
  kickerId: string;
  scored: boolean;
}

export interface PenaltyShootoutState {
  active: boolean;
  round: number;
  turnTeam: 'home' | 'away';
  homeScore: number;
  awayScore: number;
  homeTaken: number;
  awayTaken: number;
  attempts: PenaltyKickAttempt[];
  shotTimerSec: number;
  inFlight: boolean;
  kickerId: string | null;
  keeperId: string | null;
  winner: 'home' | 'away' | null;
}

export interface GoalRecord {
  scoringTeam: 'home' | 'away';
  scorerId: string | null;
  scorerName: string;
  minute: number;
  half: MatchHalf;
  isPenalty: boolean;
}

export interface TeamMatchStats {
  teamId: 'home' | 'away';
  goals: number;
  possessionSec: number;
  possessionPct: number;
  shots: number;
  shotsOnTarget: number;
  xG: number;
  passesAttempted: number;
  passesCompleted: number;
  passAccuracyPct: number;
  tacklesAttempted: number;
  tacklesWon: number;
  foulsCommitted: number;
  yellowCards: number;
  saves: number;
  corners: number;
}

export interface MatchStatsSnapshot {
  home: TeamMatchStats;
  away: TeamMatchStats;
  goalLog: readonly GoalRecord[];
}

export interface MatchConfig {
  format: MatchFormat;
  /** Real-time seconds per regulation half (default 150 s = 2.5 min per half). */
  halfDurationSec: number;
  /** Real-time seconds per extra-time half when allowExtraTime is enabled. */
  extraTimeHalfSec: number;
  /** Brief lineup intro duration in seconds (default 1.4 s). */
  lineupIntroSec: number;
  /** Goal celebration duration before kickoff reset (default 2.2 s). */
  celebrationSec: number;
  /** Halftime break duration before 2nd half kickoff (default 2.0 s). */
  halftimeBreakSec: number;
  /** Set-piece positioning reset duration (strictly <= 1.5 s; default 0.85 s). */
  setPieceSetupSec: number;
  /** Allow extra time + penalty shootout if level after full-time. */
  allowExtraTime: boolean;
  /** If true and tied after regulation, jump straight to penalty shootout. */
  penaltiesOnDraw: boolean;
  /** Human team ('home') or null for AI-vs-AI match. */
  humanTeam: 'home' | null;
  homeTeamName: string;
  homeShortCode: string;
  homePrimaryColor: string;
  awayTeamName: string;
  awayShortCode: string;
  awayPrimaryColor: string;
}

export const DEFAULT_5V5_MATCH_CONFIG: MatchConfig = {
  format: '5v5',
  halfDurationSec: 150,
  extraTimeHalfSec: 45,
  lineupIntroSec: 1.4,
  celebrationSec: 2.2,
  halftimeBreakSec: 2.0,
  setPieceSetupSec: 0.85,
  allowExtraTime: false,
  penaltiesOnDraw: false,
  humanTeam: 'home',
  homeTeamName: 'SOLARIS FC',
  homeShortCode: 'SOL',
  homePrimaryColor: '#1D4ED8',
  awayTeamName: 'ATLETICO VALENCIA',
  awayShortCode: 'ATV',
  awayPrimaryColor: '#EA580C',
};

export interface MatchSnapshot {
  phase: MatchPhase;
  half: MatchHalf;
  halfLabel: string;
  elapsedHalfSec: number;
  stoppageTimeSec: number;
  stoppageMinutesDisplay: number;
  clockDisplay: string;
  homeScore: number;
  awayScore: number;
  sidesSwapped: boolean;
  activeSetPiece: {
    kind: SetPieceKind;
    awardedTo: 'home' | 'away';
    spot: { x: number; y: number; z: number };
    setupRemainingSec: number;
  } | null;
  advantageActive: boolean;
  advantageTeam: 'home' | 'away' | null;
  bannerText: string | null;
  bannerAccent: 'emerald' | 'amber' | 'neutral';
  shootout: {
    active: boolean;
    round: number;
    homeScore: number;
    awayScore: number;
    turnTeam: 'home' | 'away';
    winner: 'home' | 'away' | null;
  } | null;
  winner: 'home' | 'away' | 'draw' | null;
  stats: MatchStatsSnapshot;
}
