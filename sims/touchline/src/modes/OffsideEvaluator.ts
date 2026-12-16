import { PlayerKinematicState } from '../gameplay/GameplayTypes';
import { MatchFormat, SetPieceKind } from '../gameplay/MatchTypes';

export interface OffsideSnapshotPlayer {
  id: string;
  teamId: 'home' | 'away';
  x: number;
  z: number;
}

export interface OffsideCheckResult {
  isOffside: boolean;
  offendingPlayerId: string | null;
  offsideLineX: number;
  spot: { x: number; y: number; z: number } | null;
}

/**
 * FIFA Law 11 Offside Evaluator (active strictly in 11v11 matches).
 * Captures the exact offside line (second-to-last defender & ball position) at the moment a
 * teammate strikes a pass, then checks whether the receiving teammate was in an offside position.
 */
export class OffsideEvaluator {
  private pendingPass: {
    passingTeam: 'home' | 'away';
    passerId: string;
    attackDir: 1 | -1;
    offsideLineX: number;
    offsidePlayerIds: Set<string>;
    offsidePlayerSpots: Map<string, { x: number; z: number }>;
    expiresSec: number;
  } | null = null;

  /**
   * Pure deterministic check for unit testing & live evaluation:
   * A player is in an offside position if:
   * 1. Format is '11v11' and kick is not a throw-in, corner kick, or goal kick.
   * 2. Player is in the opponent's half (player.x * attackDir > 0).
   * 3. Player is nearer to the opponent's goal line than both the ball AND the second-to-last opponent.
   */
  public static evaluateAtKick(params: {
    format: MatchFormat;
    passingTeam: 'home' | 'away';
    passerId: string;
    attackDir: 1 | -1;
    ballX: number;
    players: readonly OffsideSnapshotPlayer[];
    setPieceKind?: SetPieceKind | null;
  }): { offsideLineX: number; offsidePlayerIds: Set<string> } {
    const offsidePlayerIds = new Set<string>();
    if (params.format !== '11v11') {
      return { offsideLineX: 0, offsidePlayerIds };
    }
    if (
      params.setPieceKind === 'goal_kick' ||
      params.setPieceKind === 'corner_kick' ||
      params.setPieceKind === 'throw_in'
    ) {
      return { offsideLineX: 0, offsidePlayerIds };
    }

    const dir = params.attackDir;
    const defenders = params.players
      .filter((p) => p.teamId !== params.passingTeam)
      .map((p) => p.x * dir)
      .sort((a, b) => b - a); // Descending along attacking direction: [0]=GK/last, [1]=2nd-to-last

    const secondLastDefCoord = defenders.length >= 2 ? defenders[1]! : defenders[0] ?? 0;
    const ballCoord = params.ballX * dir;
    // Offside threshold along attackDir: must be past halfway (0), past ball, and past 2nd-to-last defender
    const thresholdCoord = Math.max(0, ballCoord, secondLastDefCoord);
    const tolerance = 0.08; // 8 cm margin to avoid floating-point noise

    for (const p of params.players) {
      if (p.teamId !== params.passingTeam || p.id === params.passerId) continue;
      const coord = p.x * dir;
      if (coord > thresholdCoord + tolerance) {
        offsidePlayerIds.add(p.id);
      }
    }

    return {
      offsideLineX: thresholdCoord * dir,
      offsidePlayerIds,
    };
  }

  public recordPassSnapshot(params: {
    format: MatchFormat;
    passingTeam: 'home' | 'away';
    passerId: string;
    attackDir: 1 | -1;
    ballX: number;
    players: readonly PlayerKinematicState[];
    setPieceKind?: SetPieceKind | null;
  }): void {
    if (params.format !== '11v11') {
      this.pendingPass = null;
      return;
    }

    const snapshotPlayers: OffsideSnapshotPlayer[] = params.players.map((p) => ({
      id: p.id,
      teamId: p.spec.teamId,
      x: p.position.x,
      z: p.position.z,
    }));

    const evalResult = OffsideEvaluator.evaluateAtKick({
      format: params.format,
      passingTeam: params.passingTeam,
      passerId: params.passerId,
      attackDir: params.attackDir,
      ballX: params.ballX,
      players: snapshotPlayers,
      setPieceKind: params.setPieceKind,
    });

    if (evalResult.offsidePlayerIds.size === 0) {
      this.pendingPass = null;
      return;
    }

    const spots = new Map<string, { x: number; z: number }>();
    for (const p of params.players) {
      if (evalResult.offsidePlayerIds.has(p.id)) {
        spots.set(p.id, { x: p.position.x, z: p.position.z });
      }
    }

    this.pendingPass = {
      passingTeam: params.passingTeam,
      passerId: params.passerId,
      attackDir: params.attackDir,
      offsideLineX: evalResult.offsideLineX,
      offsidePlayerIds: evalResult.offsidePlayerIds,
      offsidePlayerSpots: spots,
      expiresSec: 4.5,
    };
  }

  public onPlayerTouch(playerId: string, teamId: 'home' | 'away'): OffsideCheckResult {
    if (!this.pendingPass) {
      return { isOffside: false, offendingPlayerId: null, offsideLineX: 0, spot: null };
    }

    // Opponent touch resets offside phase
    if (teamId !== this.pendingPass.passingTeam) {
      this.pendingPass = null;
      return { isOffside: false, offendingPlayerId: null, offsideLineX: 0, spot: null };
    }

    if (this.pendingPass.offsidePlayerIds.has(playerId)) {
      const spot = this.pendingPass.offsidePlayerSpots.get(playerId) ?? { x: this.pendingPass.offsideLineX, z: 0 };
      const lineX = this.pendingPass.offsideLineX;
      this.pendingPass = null;
      return {
        isOffside: true,
        offendingPlayerId: playerId,
        offsideLineX: lineX,
        spot: { x: spot.x, y: 0, z: spot.z },
      };
    }

    // Onside teammate received the pass -> clear pending offside
    if (playerId !== this.pendingPass.passerId) {
      this.pendingPass = null;
    }

    return { isOffside: false, offendingPlayerId: null, offsideLineX: 0, spot: null };
  }

  public update(dt: number): void {
    if (!this.pendingPass) return;
    this.pendingPass.expiresSec -= dt;
    if (this.pendingPass.expiresSec <= 0) {
      this.pendingPass = null;
    }
  }

  public reset(): void {
    this.pendingPass = null;
  }
}
