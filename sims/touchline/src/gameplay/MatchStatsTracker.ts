import * as THREE from 'three';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { GoalRecord, MatchHalf, MatchStatsSnapshot, TeamMatchStats } from './MatchTypes';

function createEmptyTeamStats(teamId: 'home' | 'away'): TeamMatchStats {
  return {
    teamId,
    goals: 0,
    possessionSec: 0,
    possessionPct: 50,
    shots: 0,
    shotsOnTarget: 0,
    xG: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    passAccuracyPct: 0,
    tacklesAttempted: 0,
    tacklesWon: 0,
    foulsCommitted: 0,
    yellowCards: 0,
    saves: 0,
    corners: 0,
  };
}

/**
 * Computes a physically grounded expected-goals (xG) proxy from shot distance
 * and horizontal angle to the target goal mouth.
 */
export function computeShotXG(
  shooterPos: THREE.Vector3,
  targetGoalX: number,
  goalWidth: number,
  isPenalty = false
): number {
  if (isPenalty) return 0.78;
  const dx = Math.abs(targetGoalX - shooterPos.x);
  const dz = Math.abs(shooterPos.z);
  const dist = Math.hypot(dx, dz);

  // Angle subtended by the two goalposts from the shooter's position
  const halfG = goalWidth * 0.5;
  const a1 = Math.atan2(halfG - shooterPos.z, Math.max(0.25, dx));
  const a2 = Math.atan2(-halfG - shooterPos.z, Math.max(0.25, dx));
  const visibleAngle = Math.abs(a1 - a2); // radians

  const distFactor = Math.exp(-dist / 13.5);
  const angleFactor = THREE.MathUtils.clamp(visibleAngle / 0.65, 0.12, 1.0);
  return THREE.MathUtils.clamp(Number((0.03 + 0.68 * distFactor * angleFactor).toFixed(2)), 0.02, 0.85);
}

/**
 * Tracks real-time match statistics for both teams: possession %, shots, shots on target,
 * xG proxy, pass accuracy, tackles won, fouls, yellow cards, saves, corners, and goal log.
 */
export class MatchStatsTracker {
  private home: TeamMatchStats = createEmptyTeamStats('home');
  private away: TeamMatchStats = createEmptyTeamStats('away');
  private goalLog: GoalRecord[] = [];
  private readonly dims: PitchDimensions;

  constructor(dims: PitchDimensions) {
    this.dims = dims;
  }

  public reset(): void {
    this.home = createEmptyTeamStats('home');
    this.away = createEmptyTeamStats('away');
    this.goalLog = [];
  }

  private team(teamId: 'home' | 'away'): TeamMatchStats {
    return teamId === 'home' ? this.home : this.away;
  }

  public recordPossession(teamId: 'home' | 'away' | null, dt: number): void {
    if (!teamId || dt <= 0) return;
    this.team(teamId).possessionSec += dt;
    this.recomputeDerived();
  }

  public recordShot(
    teamId: 'home' | 'away',
    shooterPos: THREE.Vector3,
    targetGoalX: number,
    onTarget: boolean,
    isPenalty = false
  ): void {
    const t = this.team(teamId);
    t.shots += 1;
    if (onTarget) t.shotsOnTarget += 1;
    t.xG = Number((t.xG + computeShotXG(shooterPos, targetGoalX, this.dims.goalWidth, isPenalty)).toFixed(2));
  }

  public recordPassAttempt(teamId: 'home' | 'away'): void {
    this.team(teamId).passesAttempted += 1;
    this.recomputeDerived();
  }

  public recordPassCompletion(teamId: 'home' | 'away'): void {
    const t = this.team(teamId);
    t.passesCompleted = Math.min(t.passesAttempted, t.passesCompleted + 1);
    this.recomputeDerived();
  }

  public recordTackle(teamId: 'home' | 'away', won: boolean): void {
    const t = this.team(teamId);
    t.tacklesAttempted += 1;
    if (won) t.tacklesWon += 1;
  }

  public recordFoul(teamId: 'home' | 'away', yellowCard: boolean): void {
    const t = this.team(teamId);
    t.foulsCommitted += 1;
    if (yellowCard) t.yellowCards += 1;
  }

  public recordSave(teamId: 'home' | 'away'): void {
    this.team(teamId).saves += 1;
  }

  public recordCorner(teamId: 'home' | 'away'): void {
    this.team(teamId).corners += 1;
  }

  public recordGoal(
    scoringTeam: 'home' | 'away',
    scorerId: string | null,
    scorerName: string,
    minute: number,
    half: MatchHalf,
    isPenalty = false
  ): void {
    this.team(scoringTeam).goals += 1;
    this.goalLog.push({
      scoringTeam,
      scorerId,
      scorerName,
      minute,
      half,
      isPenalty,
    });
  }

  private recomputeDerived(): void {
    const totalPoss = this.home.possessionSec + this.away.possessionSec;
    if (totalPoss > 0.001) {
      this.home.possessionPct = Math.round((this.home.possessionSec / totalPoss) * 100);
      this.away.possessionPct = 100 - this.home.possessionPct;
    } else {
      this.home.possessionPct = 50;
      this.away.possessionPct = 50;
    }

    for (const t of [this.home, this.away]) {
      t.passAccuracyPct =
        t.passesAttempted > 0 ? Math.round((t.passesCompleted / t.passesAttempted) * 100) : 0;
    }
  }

  public getSnapshot(): MatchStatsSnapshot {
    this.recomputeDerived();
    return {
      home: { ...this.home },
      away: { ...this.away },
      goalLog: this.goalLog.map((g) => ({ ...g })),
    };
  }
}
