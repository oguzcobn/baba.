import * as THREE from 'three';
import { PlayerKinematicState } from '../gameplay/GameplayTypes';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { FormationId, FormationSlot, PossessionPhase } from './AITypes';

/**
 * Dynamic formation blueprints for 5v5, 7v7, and 11v11 formats.
 * Coordinates are normalized in [-1, 1] where nx = -1 is own goal line,
 * nx = +1 is opponent goal line, and nz = -1..+1 spans touchline to touchline.
 */
export const FORMATIONS: Record<FormationId, readonly FormationSlot[]> = {
  '5v5_1-2-1': [
    { role: 'GK', nx: -0.88, nz: 0.0, attackPush: 0.04, defenseDrop: 0.05 },
    { role: 'DEF', nx: -0.44, nz: 0.0, attackPush: 0.24, defenseDrop: 0.22 },
    { role: 'MID', nx: -0.05, nz: -0.58, attackPush: 0.34, defenseDrop: 0.24 },
    { role: 'MID', nx: -0.05, nz: 0.58, attackPush: 0.34, defenseDrop: 0.24 },
    { role: 'FWD', nx: 0.42, nz: 0.0, attackPush: 0.32, defenseDrop: 0.20 },
  ],
  '5v5_2-2': [
    { role: 'GK', nx: -0.88, nz: 0.0, attackPush: 0.04, defenseDrop: 0.05 },
    { role: 'DEF', nx: -0.42, nz: -0.42, attackPush: 0.24, defenseDrop: 0.22 },
    { role: 'DEF', nx: -0.42, nz: 0.42, attackPush: 0.24, defenseDrop: 0.22 },
    { role: 'FWD', nx: 0.30, nz: -0.46, attackPush: 0.32, defenseDrop: 0.24 },
    { role: 'FWD', nx: 0.30, nz: 0.46, attackPush: 0.32, defenseDrop: 0.24 },
  ],
  '7v7_2-3-1': [
    { role: 'GK', nx: -0.90, nz: 0.0, attackPush: 0.04, defenseDrop: 0.04 },
    { role: 'DEF', nx: -0.50, nz: -0.42, attackPush: 0.22, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.50, nz: 0.42, attackPush: 0.22, defenseDrop: 0.20 },
    { role: 'MID', nx: -0.06, nz: -0.64, attackPush: 0.34, defenseDrop: 0.24 },
    { role: 'MID', nx: -0.10, nz: 0.0, attackPush: 0.28, defenseDrop: 0.24 },
    { role: 'MID', nx: -0.06, nz: 0.64, attackPush: 0.34, defenseDrop: 0.24 },
    { role: 'FWD', nx: 0.44, nz: 0.0, attackPush: 0.32, defenseDrop: 0.20 },
  ],
  '11v11_4-3-3': [
    { role: 'GK', nx: -0.92, nz: 0.0, attackPush: 0.03, defenseDrop: 0.03 },
    { role: 'DEF', nx: -0.56, nz: -0.68, attackPush: 0.32, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.60, nz: -0.24, attackPush: 0.18, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.60, nz: 0.24, attackPush: 0.18, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.56, nz: 0.68, attackPush: 0.32, defenseDrop: 0.20 },
    { role: 'MID', nx: -0.18, nz: 0.0, attackPush: 0.24, defenseDrop: 0.22 },
    { role: 'MID', nx: 0.02, nz: -0.42, attackPush: 0.30, defenseDrop: 0.22 },
    { role: 'MID', nx: 0.02, nz: 0.42, attackPush: 0.30, defenseDrop: 0.22 },
    { role: 'FWD', nx: 0.44, nz: -0.64, attackPush: 0.32, defenseDrop: 0.24 },
    { role: 'FWD', nx: 0.50, nz: 0.0, attackPush: 0.30, defenseDrop: 0.18 },
    { role: 'FWD', nx: 0.44, nz: 0.64, attackPush: 0.32, defenseDrop: 0.24 },
  ],
  '11v11_4-4-2': [
    { role: 'GK', nx: -0.92, nz: 0.0, attackPush: 0.03, defenseDrop: 0.03 },
    { role: 'DEF', nx: -0.56, nz: -0.68, attackPush: 0.28, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.60, nz: -0.24, attackPush: 0.16, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.60, nz: 0.24, attackPush: 0.16, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.56, nz: 0.68, attackPush: 0.28, defenseDrop: 0.20 },
    { role: 'MID', nx: -0.06, nz: -0.68, attackPush: 0.32, defenseDrop: 0.24 },
    { role: 'MID', nx: -0.10, nz: -0.22, attackPush: 0.26, defenseDrop: 0.24 },
    { role: 'MID', nx: -0.10, nz: 0.22, attackPush: 0.26, defenseDrop: 0.24 },
    { role: 'MID', nx: -0.06, nz: 0.68, attackPush: 0.32, defenseDrop: 0.24 },
    { role: 'FWD', nx: 0.46, nz: -0.26, attackPush: 0.30, defenseDrop: 0.20 },
    { role: 'FWD', nx: 0.46, nz: 0.26, attackPush: 0.30, defenseDrop: 0.20 },
  ],
  '11v11_3-5-2': [
    { role: 'GK', nx: -0.92, nz: 0.0, attackPush: 0.03, defenseDrop: 0.03 },
    { role: 'DEF', nx: -0.58, nz: -0.44, attackPush: 0.18, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.62, nz: 0.0, attackPush: 0.14, defenseDrop: 0.20 },
    { role: 'DEF', nx: -0.58, nz: 0.44, attackPush: 0.18, defenseDrop: 0.20 },
    { role: 'MID', nx: -0.05, nz: -0.76, attackPush: 0.36, defenseDrop: 0.30 },
    { role: 'MID', nx: -0.14, nz: -0.26, attackPush: 0.26, defenseDrop: 0.22 },
    { role: 'MID', nx: -0.20, nz: 0.0, attackPush: 0.22, defenseDrop: 0.22 },
    { role: 'MID', nx: -0.14, nz: 0.26, attackPush: 0.26, defenseDrop: 0.22 },
    { role: 'MID', nx: -0.05, nz: 0.76, attackPush: 0.36, defenseDrop: 0.30 },
    { role: 'FWD', nx: 0.46, nz: -0.26, attackPush: 0.30, defenseDrop: 0.20 },
    { role: 'FWD', nx: 0.46, nz: 0.26, attackPush: 0.30, defenseDrop: 0.20 },
  ],
};

/**
 * Computes live world-space tactical anchor positions for a team's players,
 * shifting smoothly with ball location and possession phase while preserving
 * pitch width and defensive-line compactness.
 */
export function computeFormationAnchors(
  teamPlayers: readonly PlayerKinematicState[],
  teamId: 'home' | 'away',
  formation: FormationId,
  phase: PossessionPhase,
  ballPos: THREE.Vector3,
  dims: PitchDimensions,
  attackDirOverride?: 1 | -1
): Map<string, THREE.Vector3> {
  const slots = FORMATIONS[formation];
  const attackDir = attackDirOverride ?? (teamId === 'home' ? 1 : -1);
  const halfL = dims.playLength * 0.5;
  const halfW = dims.playWidth * 0.5;

  // Normalized ball position in this team's attacking coordinate frame [-1..1]
  const ballNx = THREE.MathUtils.clamp((ballPos.x * attackDir) / halfL, -1, 1);
  const ballNz = THREE.MathUtils.clamp(ballPos.z / halfW, -1, 1);

  // Match each player to the best-fitting unused slot of matching role
  const usedSlots = new Set<number>();
  const anchors = new Map<string, THREE.Vector3>();

  for (const player of teamPlayers) {
    let bestIdx = -1;
    let bestScore = -Infinity;

    for (let i = 0; i < slots.length; i++) {
      if (usedSlots.has(i)) continue;
      const slot = slots[i]!;
      const roleMatch = slot.role === player.spec.role ? 10 : 0;
      const slotWorldZ = slot.nz * halfW * 0.85;
      const zDist = Math.abs(player.spec.spawnPosition[2] - slotWorldZ);
      const score = roleMatch - zDist * 0.1;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const slot =
      bestIdx >= 0
        ? slots[bestIdx]!
        : {
            role: player.spec.role,
            nx: player.spec.role === 'DEF' ? -0.4 : player.spec.role === 'FWD' ? 0.38 : 0.0,
            nz: THREE.MathUtils.clamp(player.spec.spawnPosition[2] / halfW, -0.7, 0.7),
            attackPush: 0.28,
            defenseDrop: 0.22,
          };

    if (bestIdx >= 0) usedSlots.add(bestIdx);

    // Phase-driven longitudinal shift & compactness
    let nx = slot.nx;
    let widthScale = 1.0;

    if (phase === 'attack') {
      nx += slot.attackPush * (0.45 + 0.55 * Math.max(0, ballNx + 0.35));
      widthScale = 1.06; // Stretch pitch width in possession
    } else if (phase === 'transition_attack') {
      // Counterattack surge: forwards and wide mids sprint into vertical space
      nx += slot.attackPush * 1.15;
      widthScale = 1.08;
    } else if (phase === 'defend' || phase === 'transition_defend') {
      nx -= slot.defenseDrop * (0.45 + 0.55 * Math.max(0, -ballNx + 0.35));
      widthScale = 0.84; // Compact central defensive block
    } else {
      // Loose ball: balanced shift toward ball zone
      nx += ballNx * 0.22;
      widthScale = 0.96;
    }

    // Gentle ball-following slide along X and Z without collapsing structure
    if (slot.role !== 'GK') {
      nx += ballNx * 0.24;
    }
    const clampedNx = THREE.MathUtils.clamp(nx, -0.86, 0.82);

    const zShift = slot.role === 'GK' ? ballNz * 0.12 : ballNz * 0.26;
    const clampedNz = THREE.MathUtils.clamp(slot.nz * widthScale + zShift, -0.84, 0.84);

    const worldX = clampedNx * halfL * attackDir;
    const worldZ = clampedNz * halfW;

    anchors.set(player.id, new THREE.Vector3(worldX, 0, worldZ));
  }

  return anchors;
}
