import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  buildTeamRosterForFormat,
  CLUB_CATALOG,
  getClubById,
} from '../src/modes/ClubCatalog';
import { GAME_MODE_CATALOG } from '../src/modes/GameModeTypes';
import { OffsideEvaluator } from '../src/modes/OffsideEvaluator';
import { ProgressionStore, StorageAdapter } from '../src/modes/ProgressionStore';
import {
  getPitchDimensionsForFormat,
  getStadiumMetadata,
  STADIUM_CATALOG,
} from '../src/stadiums/StadiumRegistry';
import { FreeKickChallengeDirector } from '../src/modes/FreeKickChallengeDirector';
import { AIMatchDirector } from '../src/ai/AIMatchDirector';
import { BallPhysicsEngine } from '../src/physics/BallPhysicsEngine';
import { EventBus, GameEventMap } from '../src/core/EventBus';
import { DEFAULT_5V5_PITCH } from '../src/rendering/PitchMaterial';
import { CHARACTER_ASSET_PROVENANCE, CharacterSpec, HumanoidBoneName, MIXAMO_HUMANOID_BONES, RiggedPlayerHandle } from '../src/characters/CharacterTypes';

class TestStorage implements StorageAdapter {
  public readonly store = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  public removeItem(key: string): void {
    this.store.delete(key);
  }
}

function makeMockHandle(spec: CharacterSpec): RiggedPlayerHandle {
  const root = new THREE.Group();
  root.position.set(spec.spawnPosition[0], spec.spawnPosition[1], spec.spawnPosition[2]);
  root.rotation.y = spec.facingYawRad;
  const bones = {} as Record<HumanoidBoneName, THREE.Bone>;
  for (const name of MIXAMO_HUMANOID_BONES) {
    bones[name] = new THREE.Bone();
  }
  return {
    spec,
    root,
    skinnedMesh: new THREE.SkinnedMesh(),
    skeleton: new THREE.Skeleton(Object.values(bones)),
    bones,
    hairMesh: null,
    lodLevel: 1,
    provenance: CHARACTER_ASSET_PROVENANCE,
  };
}

describe('Phase 11 — Game Modes, Clubs, Stadiums, 11v11 Offside & Progression', () => {
  it('provides 16 original clubs, 6 stadiums, 10 game modes, and scales rosters cleanly to 5v5, 7v7, and 11v11', () => {
    expect(CLUB_CATALOG.length).toBeGreaterThanOrEqual(16);
    expect(STADIUM_CATALOG.length).toBe(6);
    expect(GAME_MODE_CATALOG.length).toBe(10);

    const uniqueClubIds = new Set(CLUB_CATALOG.map((c) => c.id));
    expect(uniqueClubIds.size).toBe(CLUB_CATALOG.length);

    const streetMeta = getStadiumMetadata('street_arena');
    expect(streetMeta.surface).toBe('street_concrete');
    expect(streetMeta.supportsGrassBlades).toBe(false);

    const solaris = getClubById('fc_solaris');
    const r5 = buildTeamRosterForFormat(solaris, 'home', '5v5', '5v5_1-2-1', getPitchDimensionsForFormat('5v5'));
    const r7 = buildTeamRosterForFormat(solaris, 'home', '7v7', '7v7_2-3-1', getPitchDimensionsForFormat('7v7'));
    const r11 = buildTeamRosterForFormat(solaris, 'home', '11v11', '11v11_4-3-3', getPitchDimensionsForFormat('11v11'));

    expect(r5.length).toBe(5);
    expect(r7.length).toBe(7);
    expect(r11.length).toBe(11);
    expect(new Set(r11.map((p) => p.number)).size).toBe(11);
    expect(r11.filter((p) => p.role === 'GK').length).toBe(1);
  });

  it('enforces FIFA Law 11 offside strictly in 11v11 and exempts 5v5/7v7 and restart kicks', () => {
    const players = [
      { id: 'h_passer', teamId: 'home' as const, x: 5, z: 0 },
      { id: 'h_offside_st', teamId: 'home' as const, x: 26, z: 2 },
      { id: 'h_onside_w', teamId: 'home' as const, x: 18, z: -8 },
      { id: 'a_gk', teamId: 'away' as const, x: 42, z: 0 },
      { id: 'a_cb', teamId: 'away' as const, x: 22, z: 1 },
      { id: 'a_mid', teamId: 'away' as const, x: 10, z: -2 },
    ];

    const res11 = OffsideEvaluator.evaluateAtKick({
      format: '11v11',
      passingTeam: 'home',
      passerId: 'h_passer',
      attackDir: 1,
      ballX: 5,
      players,
    });
    expect(res11.offsideLineX).toBe(22);
    expect(res11.offsidePlayerIds.has('h_offside_st')).toBe(true);
    expect(res11.offsidePlayerIds.has('h_onside_w')).toBe(false);

    // Exempt on 5v5 & corner kicks
    const res5 = OffsideEvaluator.evaluateAtKick({
      format: '5v5',
      passingTeam: 'home',
      passerId: 'h_passer',
      attackDir: 1,
      ballX: 5,
      players,
    });
    expect(res5.offsidePlayerIds.size).toBe(0);

    const resCorner = OffsideEvaluator.evaluateAtKick({
      format: '11v11',
      passingTeam: 'home',
      passerId: 'h_passer',
      attackDir: 1,
      ballX: 45,
      players,
      setPieceKind: 'corner_kick',
    });
    expect(resCorner.offsidePlayerIds.size).toBe(0);
  });

  it('runs a full 8-club Tournament bracket from Quarterfinals to Champion and persists state', () => {
    const storage = new TestStorage();
    const store = new ProgressionStore(storage);
    const t = store.startTournament('fc_solaris', '5v5', 'Pro');
    expect(t.matches.length).toBe(7);
    expect(t.currentRound).toBe('QF');

    // Play QF -> SF -> FINAL winning each tie
    const qf = store.getNextTournamentUserMatch()!;
    expect(qf.round).toBe('QF');
    store.recordTournamentMatchResult(qf.id, 3, 1);

    const sf = store.getNextTournamentUserMatch()!;
    expect(sf.round).toBe('SF');
    store.recordTournamentMatchResult(sf.id, 2, 0);

    const fin = store.getNextTournamentUserMatch()!;
    expect(fin.round).toBe('FINAL');
    const done = store.recordTournamentMatchResult(fin.id, 2, 1)!;

    expect(done.currentRound).toBe('COMPLETE');
    expect(done.championClubId).toBe('fc_solaris');
    expect(store.getData().stats.trophiesWon).toBe(1);

    // Reload into a brand-new ProgressionStore instance from the same storage
    const reloaded = new ProgressionStore(storage);
    expect(reloaded.getData().tournament?.championClubId).toBe('fc_solaris');
    expect(reloaded.getData().stats.trophiesWon).toBe(1);
  });

  it('tracks an 8-club League table, Career upgrades, and Custom Kits across simulated browser reload', () => {
    const storage = new TestStorage();
    const store = new ProgressionStore(storage);

    // Save custom kit
    const club = getClubById('fc_solaris');
    store.setCustomKit(club.id, { ...club.kit, primaryColor: '#e11d48', pattern: 'hoops' });

    // Start career & purchase an upgrade
    const career = store.startCareer('fc_solaris', 'Coach Alex', '5v5', 'Pro');
    expect(career.league.fixtures.length).toBe(28); // 7 matchdays * 4 fixtures
    const upg = store.purchaseCareerUpgrade('attackLevel');
    expect(upg.success).toBe(true);
    expect(store.getData().career!.upgrades.attackLevel).toBe(1);

    // Play all 7 matchdays of Season 1
    for (let md = 1; md <= 7; md++) {
      const fix = store.getNextLeagueUserFixture(store.getData().career!.league);
      expect(fix).not.toBeNull();
      const homeWins = fix!.homeClubId === 'fc_solaris';
      store.recordLeagueFixtureResult(fix!.id, homeWins ? 3 : 0, homeWins ? 0 : 3, 'career');
    }

    const finished = store.getData().career!;
    expect(finished.league.completed).toBe(true);
    expect(finished.league.championClubId).toBe('fc_solaris');
    expect(finished.wins).toBe(7);
    expect(finished.trophies.length).toBe(1);

    // Simulate page reload
    const reloaded = new ProgressionStore(storage);
    expect(reloaded.getCustomKit('fc_solaris')?.primaryColor).toBe('#e11d48');
    expect(reloaded.getData().career?.trophies.length).toBe(1);
    expect(reloaded.getData().career?.wins).toBe(7);

    // Advance to Season 2
    const s2 = reloaded.advanceCareerSeason()!;
    expect(s2.season).toBe(2);
    expect(s2.league.currentMatchday).toBe(1);
    expect(s2.league.completed).toBe(false);
  });

  it('scores and completes a 5-round Free Kick Challenge cleanly', () => {
    const bus = new EventBus<GameEventMap>();
    const dims = DEFAULT_5V5_PITCH;
    const ball = new BallPhysicsEngine(dims, bus, 'dry_turf');
    const home = buildTeamRosterForFormat(getClubById('fc_solaris'), 'home', '5v5', '5v5_1-2-1', dims);
    const away = buildTeamRosterForFormat(getClubById('atletico_verde'), 'away', '5v5', '5v5_1-2-1', dims);
    const handles = [...home, ...away].map(makeMockHandle);

    const ai = new AIMatchDirector(handles, ball, dims, bus, {
      homeDifficulty: 'Pro',
      awayDifficulty: 'Pro',
      homeFormation: '5v5_1-2-1',
      awayFormation: '5v5_1-2-1',
      externalRulesActive: true,
    });

    let completedScore = -1;
    const fk = new FreeKickChallengeDirector({
      aiDirector: ai,
      ball,
      dims,
      bus,
      onComplete: (score) => {
        completedScore = score;
      },
    });

    expect(fk.getState().round).toBe(1);

    // Simulate all 5 rounds (scoring rounds 1-3, missing rounds 4-5)
    for (let r = 1; r <= 5; r++) {
      fk.takeShot(0, 0.8, 0.7);
      if (r <= 3) {
        bus.emit('physics:goal', {
          goalSide: 1,
          position: { x: dims.playLength * 0.5 + 0.5, y: 1.2, z: 1.5 },
          ballSpeedMps: 24,
        });
      } else {
        // Let flight time out as a miss
        fk.update(4.0);
      }
    }

    const finalState = fk.getState();
    expect(finalState.completed).toBe(true);
    expect(finalState.goalsScored).toBe(3);
    expect(finalState.score).toBeGreaterThan(1000);
    expect(completedScore).toBe(finalState.score);
    fk.dispose();
  });
});
