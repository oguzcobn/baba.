import { AIDifficulty } from '../ai/AITypes';
import { TeamKitConfig } from '../characters/CharacterTypes';
import { MatchFormat } from '../gameplay/MatchTypes';
import { StadiumId } from '../stadiums/StadiumRegistry';
import { WeatherConditionId } from '../vfx/VFXTypes';
import { CLUB_CATALOG, getClubById } from './ClubCatalog';
import {
  CareerState,
  CareerUpgrades,
  GameModeId,
  LeagueFixture,
  LeagueState,
  LeagueTableRow,
  ProgressionSaveData,
  TournamentMatchNode,
  TournamentState,
} from './GameModeTypes';

const STORAGE_KEY = 'touchline_progression_v1';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryStorageAdapter implements StorageAdapter {
  private map = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  public removeItem(key: string): void {
    this.map.delete(key);
  }
}

function resolveDefaultStorage(): StorageAdapter {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = '__tl_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    }
  } catch {
    // Fallback to memory storage in restricted/headless contexts
  }
  return new MemoryStorageAdapter();
}

function createEmptySave(): ProgressionSaveData {
  return {
    version: 1,
    customKits: {},
    tournament: null,
    league: null,
    career: null,
    stats: {
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsScored: 0,
      bestFreeKickScore: 0,
      bestShootoutStreak: 0,
      trophiesWon: 0,
    },
    preferences: {
      lastMode: 'quick_match',
      lastStadium: 'modern_european',
      lastWeather: 'sunny',
      lastDifficulty: 'Pro',
      lastHomeClubId: 'fc_solaris',
      lastAwayClubId: 'atletico_verde',
    },
  };
}

function simulateAIMatchScore(homeClubId: string, awayClubId: string, seedSalt: number): [number, number] {
  const h = getClubById(homeClubId).rating.overall;
  const a = getClubById(awayClubId).rating.overall;
  const diff = (h - a) * 0.08;
  const s1 = Math.abs(Math.sin(seedSalt * 12.9898 + h * 78.233)) % 1;
  const s2 = Math.abs(Math.sin(seedSalt * 45.164 + a * 39.425)) % 1;
  const homeGoals = Math.max(0, Math.min(5, Math.round(1.3 + diff + s1 * 2.1)));
  const awayGoals = Math.max(0, Math.min(5, Math.round(1.1 - diff + s2 * 2.0)));
  return [homeGoals, awayGoals];
}

function sortLeagueTable(rows: LeagueTableRow[]): LeagueTableRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.clubId.localeCompare(b.clubId);
  });
}

function generateRoundRobinFixtures(clubIds: string[]): LeagueFixture[] {
  const n = clubIds.length;
  const list = [...clubIds];
  const fixtures: LeagueFixture[] = [];
  let fid = 1;
  for (let round = 0; round < n - 1; round++) {
    for (let i = 0; i < n / 2; i++) {
      const home = list[i]!;
      const away = list[n - 1 - i]!;
      fixtures.push({
        id: `md${round + 1}_f${fid++}`,
        matchday: round + 1,
        homeClubId: round % 2 === 0 ? home : away,
        awayClubId: round % 2 === 0 ? away : home,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    const fixed = list[0]!;
    const rest = list.slice(1);
    const last = rest.pop()!;
    rest.unshift(last);
    list.splice(0, list.length, fixed, ...rest);
  }
  return fixtures;
}

/**
 * Local-first progression & competition store (zero backend required).
 * Persists custom kits, Tournament brackets, League tables, Career Mode state, and global stats.
 */
export class ProgressionStore {
  private readonly storage: StorageAdapter;
  private data: ProgressionSaveData;

  constructor(storage?: StorageAdapter) {
    this.storage = storage ?? resolveDefaultStorage();
    this.data = this.load();
  }

  private load(): ProgressionSaveData {
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return createEmptySave();
      const parsed = JSON.parse(raw) as Partial<ProgressionSaveData>;
      const base = createEmptySave();
      return {
        ...base,
        ...parsed,
        stats: { ...base.stats, ...(parsed.stats ?? {}) },
        preferences: { ...base.preferences, ...(parsed.preferences ?? {}) },
        customKits: parsed.customKits ?? {},
      };
    } catch {
      return createEmptySave();
    }
  }

  public save(): void {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota errors in private browsing
    }
  }

  public getData(): ProgressionSaveData {
    return this.data;
  }

  public resetAll(): void {
    this.data = createEmptySave();
    this.storage.removeItem(STORAGE_KEY);
    this.save();
  }

  public setPreferences(patch: Partial<ProgressionSaveData['preferences']>): void {
    this.data.preferences = { ...this.data.preferences, ...patch };
    this.save();
  }

  // === Custom Kits ===
  public setCustomKit(clubId: string, kit: TeamKitConfig): void {
    this.data.customKits[clubId] = { ...kit };
    this.save();
  }

  public getCustomKit(clubId: string): TeamKitConfig | null {
    return this.data.customKits[clubId] ?? null;
  }

  public clearCustomKit(clubId: string): void {
    delete this.data.customKits[clubId];
    this.save();
  }

  // === Global Match & Challenge Stats ===
  public recordMatchOutcome(userGoals: number, oppGoals: number): void {
    this.data.stats.matchesPlayed += 1;
    this.data.stats.goalsScored += userGoals;
    if (userGoals > oppGoals) this.data.stats.wins += 1;
    else if (userGoals < oppGoals) this.data.stats.losses += 1;
    else this.data.stats.draws += 1;
    this.save();
  }

  public recordFreeKickScore(score: number): void {
    if (score > this.data.stats.bestFreeKickScore) {
      this.data.stats.bestFreeKickScore = score;
      this.save();
    }
  }

  public recordShootoutWin(streak: number): void {
    if (streak > this.data.stats.bestShootoutStreak) {
      this.data.stats.bestShootoutStreak = streak;
      this.save();
    }
  }

  // === 8-Club Knockout Tournament ===
  public startTournament(
    userClubId: string,
    format: MatchFormat = '5v5',
    difficulty: AIDifficulty = 'Pro'
  ): TournamentState {
    const others = CLUB_CATALOG.filter((c) => c.id !== userClubId).slice(0, 7).map((c) => c.id);
    const participants = [userClubId, ...others];

    const matches: TournamentMatchNode[] = [
      { id: 'qf_0', round: 'QF', slotIndex: 0, homeClubId: participants[0]!, awayClubId: participants[1]!, homeScore: null, awayScore: null, winnerClubId: null, played: false },
      { id: 'qf_1', round: 'QF', slotIndex: 1, homeClubId: participants[2]!, awayClubId: participants[3]!, homeScore: null, awayScore: null, winnerClubId: null, played: false },
      { id: 'qf_2', round: 'QF', slotIndex: 2, homeClubId: participants[4]!, awayClubId: participants[5]!, homeScore: null, awayScore: null, winnerClubId: null, played: false },
      { id: 'qf_3', round: 'QF', slotIndex: 3, homeClubId: participants[6]!, awayClubId: participants[7]!, homeScore: null, awayScore: null, winnerClubId: null, played: false },
      { id: 'sf_0', round: 'SF', slotIndex: 0, homeClubId: null, awayClubId: null, homeScore: null, awayScore: null, winnerClubId: null, played: false },
      { id: 'sf_1', round: 'SF', slotIndex: 1, homeClubId: null, awayClubId: null, homeScore: null, awayScore: null, winnerClubId: null, played: false },
      { id: 'final_0', round: 'FINAL', slotIndex: 0, homeClubId: null, awayClubId: null, homeScore: null, awayScore: null, winnerClubId: null, played: false },
    ];

    const state: TournamentState = {
      id: `cup_${Date.now()}`,
      name: 'TOUCHLINE Invitational Cup',
      userClubId,
      format,
      difficulty,
      currentRound: 'QF',
      matches,
      championClubId: null,
    };
    this.data.tournament = state;
    this.save();
    return state;
  }

  public getNextTournamentUserMatch(): TournamentMatchNode | null {
    const t = this.data.tournament;
    if (!t || t.currentRound === 'COMPLETE') return null;
    return (
      t.matches.find(
        (m) =>
          m.round === t.currentRound &&
          !m.played &&
          (m.homeClubId === t.userClubId || m.awayClubId === t.userClubId)
      ) ?? null
    );
  }

  public recordTournamentMatchResult(
    matchId: string,
    homeScore: number,
    awayScore: number,
    penaltyWinner?: 'home' | 'away'
  ): TournamentState | null {
    const t = this.data.tournament;
    if (!t) return null;
    const node = t.matches.find((m) => m.id === matchId);
    if (!node || !node.homeClubId || !node.awayClubId) return t;

    node.homeScore = homeScore;
    node.awayScore = awayScore;
    node.played = true;
    if (homeScore > awayScore) node.winnerClubId = node.homeClubId;
    else if (awayScore > homeScore) node.winnerClubId = node.awayClubId;
    else node.winnerClubId = penaltyWinner === 'away' ? node.awayClubId : node.homeClubId;

    // Simulate remaining unplayed ties in the same round
    for (const other of t.matches) {
      if (other.round === node.round && !other.played && other.homeClubId && other.awayClubId) {
        let [hs, as] = simulateAIMatchScore(other.homeClubId, other.awayClubId, other.slotIndex + 11);
        if (hs === as) hs += 1;
        other.homeScore = hs;
        other.awayScore = as;
        other.played = true;
        other.winnerClubId = hs > as ? other.homeClubId : other.awayClubId;
      }
    }

    // Advance bracket
    if (node.round === 'QF') {
      const qfs = t.matches.filter((m) => m.round === 'QF');
      const sf0 = t.matches.find((m) => m.id === 'sf_0')!;
      const sf1 = t.matches.find((m) => m.id === 'sf_1')!;
      sf0.homeClubId = qfs[0]!.winnerClubId;
      sf0.awayClubId = qfs[1]!.winnerClubId;
      sf1.homeClubId = qfs[2]!.winnerClubId;
      sf1.awayClubId = qfs[3]!.winnerClubId;
      t.currentRound = 'SF';
    } else if (node.round === 'SF') {
      const sfs = t.matches.filter((m) => m.round === 'SF');
      const fin = t.matches.find((m) => m.id === 'final_0')!;
      fin.homeClubId = sfs[0]!.winnerClubId;
      fin.awayClubId = sfs[1]!.winnerClubId;
      t.currentRound = 'FINAL';
    } else if (node.round === 'FINAL') {
      t.championClubId = node.winnerClubId;
      t.currentRound = 'COMPLETE';
      if (t.championClubId === t.userClubId) {
        this.data.stats.trophiesWon += 1;
      }
    }

    this.save();
    return t;
  }

  // === 8-Club Round-Robin League ===
  public createLeagueState(
    userClubId: string,
    format: MatchFormat = '5v5',
    difficulty: AIDifficulty = 'Pro',
    season = 1
  ): LeagueState {
    const others = CLUB_CATALOG.filter((c) => c.id !== userClubId).slice(0, 7).map((c) => c.id);
    const clubIds = [userClubId, ...others];
    const table: LeagueTableRow[] = clubIds.map((clubId) => ({
      clubId,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
    }));
    const fixtures = generateRoundRobinFixtures(clubIds);
    return {
      id: `league_s${season}_${Date.now()}`,
      name: 'TOUCHLINE Premier Division',
      season,
      userClubId,
      format,
      difficulty,
      currentMatchday: 1,
      totalMatchdays: clubIds.length - 1,
      clubIds,
      table,
      fixtures,
      completed: false,
      championClubId: null,
    };
  }

  public startLeague(
    userClubId: string,
    format: MatchFormat = '5v5',
    difficulty: AIDifficulty = 'Pro'
  ): LeagueState {
    const state = this.createLeagueState(userClubId, format, difficulty, 1);
    this.data.league = state;
    this.save();
    return state;
  }

  public getNextLeagueUserFixture(league: LeagueState | null = this.data.league): LeagueFixture | null {
    if (!league || league.completed) return null;
    return (
      league.fixtures.find(
        (f) =>
          f.matchday === league.currentMatchday &&
          !f.played &&
          (f.homeClubId === league.userClubId || f.awayClubId === league.userClubId)
      ) ?? null
    );
  }

  private applyFixtureToTable(league: LeagueState, fixture: LeagueFixture): void {
    if (fixture.homeScore === null || fixture.awayScore === null) return;
    const hRow = league.table.find((r) => r.clubId === fixture.homeClubId);
    const aRow = league.table.find((r) => r.clubId === fixture.awayClubId);
    if (!hRow || !aRow) return;

    hRow.played += 1;
    aRow.played += 1;
    hRow.goalsFor += fixture.homeScore;
    hRow.goalsAgainst += fixture.awayScore;
    aRow.goalsFor += fixture.awayScore;
    aRow.goalsAgainst += fixture.homeScore;

    if (fixture.homeScore > fixture.awayScore) {
      hRow.won += 1;
      hRow.points += 3;
      aRow.lost += 1;
    } else if (fixture.homeScore < fixture.awayScore) {
      aRow.won += 1;
      aRow.points += 3;
      hRow.lost += 1;
    } else {
      hRow.drawn += 1;
      aRow.drawn += 1;
      hRow.points += 1;
      aRow.points += 1;
    }
  }

  public recordLeagueFixtureResult(
    fixtureId: string,
    homeScore: number,
    awayScore: number,
    target: 'league' | 'career' = 'league'
  ): LeagueState | null {
    const league = target === 'career' ? this.data.career?.league ?? null : this.data.league;
    if (!league) return null;

    const fixture = league.fixtures.find((f) => f.id === fixtureId);
    if (!fixture || fixture.played) return league;

    fixture.homeScore = homeScore;
    fixture.awayScore = awayScore;
    fixture.played = true;
    this.applyFixtureToTable(league, fixture);

    // Simulate all other fixtures on the same matchday
    for (const other of league.fixtures) {
      if (other.matchday === fixture.matchday && !other.played) {
        const [hs, as] = simulateAIMatchScore(
          other.homeClubId,
          other.awayClubId,
          other.matchday * 17 + other.homeClubId.length
        );
        other.homeScore = hs;
        other.awayScore = as;
        other.played = true;
        this.applyFixtureToTable(league, other);
      }
    }

    league.table = sortLeagueTable(league.table);

    if (league.currentMatchday >= league.totalMatchdays) {
      league.completed = true;
      league.championClubId = league.table[0]?.clubId ?? null;
      if (league.championClubId === league.userClubId) {
        this.data.stats.trophiesWon += 1;
        if (target === 'career' && this.data.career) {
          this.data.career.trophies.push(`Season ${this.data.career.season} League Champions`);
          this.data.career.budget += 2500;
        }
      }
    } else {
      league.currentMatchday += 1;
    }

    // Update career stats & XP/budget rewards
    if (target === 'career' && this.data.career) {
      const isUserHome = fixture.homeClubId === this.data.career.clubId;
      const ug = isUserHome ? homeScore : awayScore;
      const og = isUserHome ? awayScore : homeScore;
      this.data.career.matchesPlayed += 1;
      this.data.career.goalsScored += ug;
      if (ug > og) {
        this.data.career.wins += 1;
        this.data.career.xp += 150;
        this.data.career.budget += 600;
      } else if (ug === og) {
        this.data.career.draws += 1;
        this.data.career.xp += 75;
        this.data.career.budget += 300;
      } else {
        this.data.career.losses += 1;
        this.data.career.xp += 35;
        this.data.career.budget += 150;
      }
    }

    this.save();
    return league;
  }

  // === Career Mode ===
  public startCareer(
    clubId: string,
    managerName = 'Head Coach',
    format: MatchFormat = '5v5',
    difficulty: AIDifficulty = 'Pro'
  ): CareerState {
    const career: CareerState = {
      clubId,
      managerName,
      season: 1,
      xp: 0,
      budget: 1200,
      trophies: [],
      upgrades: {
        attackLevel: 0,
        midfieldLevel: 0,
        defenseLevel: 0,
        fitnessLevel: 0,
      },
      league: this.createLeagueState(clubId, format, difficulty, 1),
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsScored: 0,
    };
    this.data.career = career;
    this.save();
    return career;
  }

  public advanceCareerSeason(): CareerState | null {
    const c = this.data.career;
    if (!c) return null;
    c.season += 1;
    c.league = this.createLeagueState(c.clubId, c.league.format, c.league.difficulty, c.season);
    this.save();
    return c;
  }

  public purchaseCareerUpgrade(key: keyof CareerUpgrades): { success: boolean; cost: number } {
    const c = this.data.career;
    if (!c) return { success: false, cost: 0 };
    const current = c.upgrades[key];
    if (current >= 5) return { success: false, cost: 0 };
    const cost = 400 + current * 300;
    if (c.budget < cost) return { success: false, cost };
    c.budget -= cost;
    c.upgrades[key] = current + 1;
    this.save();
    return { success: true, cost };
  }

  public getCareerAttributeBoost(): number {
    const c = this.data.career;
    if (!c) return 0;
    const sum =
      c.upgrades.attackLevel +
      c.upgrades.midfieldLevel +
      c.upgrades.defenseLevel +
      c.upgrades.fitnessLevel;
    return Math.min(10, Math.floor(sum * 0.6));
  }

  public exportJSON(): string {
    return JSON.stringify(this.data);
  }

  public importJSON(json: string): boolean {
    try {
      const parsed = JSON.parse(json) as ProgressionSaveData;
      if (!parsed || typeof parsed.version !== 'number') return false;
      this.data = parsed;
      this.save();
      return true;
    } catch {
      return false;
    }
  }
}

export function getDefaultFormationForFormat(format: MatchFormat, clubId: string): {
  formation: '5v5_1-2-1' | '5v5_2-2' | '7v7_2-3-1' | '11v11_4-3-3' | '11v11_4-4-2' | '11v11_3-5-2';
} {
  const club = getClubById(clubId);
  return { formation: club.defaultFormations[format] };
}

export function isValidStadiumId(id: string): id is StadiumId {
  return (
    id === 'modern_european' ||
    id === 'small_urban' ||
    id === 'coastal_pitch' ||
    id === 'mountain_stadium' ||
    id === 'night_floodlit' ||
    id === 'street_arena'
  );
}

export function isValidWeatherId(id: string): id is WeatherConditionId {
  return id === 'sunny' || id === 'sunset' || id === 'night' || id === 'overcast' || id === 'rain';
}

export function isValidModeId(id: string): id is GameModeId {
  return (
    id === 'quick_match' ||
    id === 'street_5v5' ||
    id === 'match_7v7' ||
    id === 'match_11v11' ||
    id === 'penalty_shootout' ||
    id === 'free_kick_challenge' ||
    id === 'training_arena' ||
    id === 'tournament' ||
    id === 'league' ||
    id === 'career'
  );
}
