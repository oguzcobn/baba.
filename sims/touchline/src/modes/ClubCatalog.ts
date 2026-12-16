import { FormationId } from '../ai/AITypes';
import { FORMATIONS } from '../ai/FormationAnchorMap';
import {
  BodyType,
  CharacterSpec,
  FaceStructure,
  HairStyleId,
  PlayerAttributes,
  PlayerRole,
  TeamKitConfig,
} from '../characters/CharacterTypes';
import {
  ATLETICO_VERDE_GK_KIT,
  ATLETICO_VERDE_OUTFIELD_KIT,
  FC_SOLARIS_GK_KIT,
  FC_SOLARIS_OUTFIELD_KIT,
} from '../characters/TeamRosterPresets';
import { MatchFormat } from '../gameplay/MatchTypes';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { StadiumId } from '../stadiums/StadiumRegistry';

export interface ClubDefinition {
  id: string;
  name: string;
  shortCode: string;
  city: string;
  homeStadium: StadiumId;
  rating: {
    overall: number;
    attack: number;
    midfield: number;
    defense: number;
  };
  defaultFormations: Record<MatchFormat, FormationId>;
  kit: TeamKitConfig;
  gkKit: TeamKitConfig;
  crestShape: 'shield' | 'diamond' | 'circle' | 'chevron';
  starPlayerName: string;
}

function makeKit(
  teamName: string,
  shortCode: string,
  pattern: TeamKitConfig['pattern'],
  primaryColor: string,
  secondaryColor: string,
  accentColor: string,
  shortsColor: string,
  socksColor: string,
  numberColor: string
): TeamKitConfig {
  return {
    teamName,
    shortCode,
    pattern,
    primaryColor,
    secondaryColor,
    accentColor,
    shortsColor,
    socksColor,
    numberColor,
    crestColor: accentColor,
  };
}

export const CLUB_CATALOG: readonly ClubDefinition[] = [
  {
    id: 'fc_solaris',
    name: 'FC Solaris',
    shortCode: 'SOL',
    city: 'Madrid',
    homeStadium: 'modern_european',
    rating: { overall: 86, attack: 88, midfield: 86, defense: 84 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: FC_SOLARIS_OUTFIELD_KIT,
    gkKit: FC_SOLARIS_GK_KIT,
    crestShape: 'shield',
    starPlayerName: 'E. Demir',
  },
  {
    id: 'atletico_verde',
    name: 'Atletico Verde',
    shortCode: 'ATV',
    city: 'Valencia',
    homeStadium: 'coastal_pitch',
    rating: { overall: 85, attack: 84, midfield: 86, defense: 85 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-4-2' },
    kit: ATLETICO_VERDE_OUTFIELD_KIT,
    gkKit: ATLETICO_VERDE_GK_KIT,
    crestShape: 'diamond',
    starPlayerName: 'H. Sato',
  },
  {
    id: 'olympique_azure',
    name: 'Olympique Azure',
    shortCode: 'OAZ',
    city: 'Marseille',
    homeStadium: 'coastal_pitch',
    rating: { overall: 84, attack: 85, midfield: 84, defense: 83 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: makeKit('Olympique Azure', 'OAZ', 'sash', '#f8fafc', '#0284c7', '#38bdf8', '#0284c7', '#f8fafc', '#0f172a'),
    gkKit: makeKit('Olympique Azure', 'OAZ', 'solid', '#f43f5e', '#be123c', '#111827', '#111827', '#f43f5e', '#ffffff'),
    crestShape: 'circle',
    starPlayerName: 'N. Laurent',
  },
  {
    id: 'nordic_varde',
    name: 'Nordic Varde',
    shortCode: 'NVA',
    city: 'Oslo',
    homeStadium: 'mountain_stadium',
    rating: { overall: 83, attack: 82, midfield: 83, defense: 85 },
    defaultFormations: { '5v5': '5v5_2-2', '7v7': '7v7_2-3-1', '11v11': '11v11_3-5-2' },
    kit: makeKit('Nordic Varde', 'NVA', 'hoops', '#0f172a', '#38bdf8', '#e2e8f0', '#0f172a', '#38bdf8', '#ffffff'),
    gkKit: makeKit('Nordic Varde', 'NVA', 'solid', '#facc15', '#ca8a04', '#0f172a', '#0f172a', '#facc15', '#0f172a'),
    crestShape: 'chevron',
    starPlayerName: 'O. Solberg',
  },
  {
    id: 'porto_brava',
    name: 'Porto Brava',
    shortCode: 'PBR',
    city: 'Porto',
    homeStadium: 'coastal_pitch',
    rating: { overall: 84, attack: 86, midfield: 84, defense: 82 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: makeKit('Porto Brava', 'PBR', 'stripes', '#1d4ed8', '#f8fafc', '#f59e0b', '#1e3a8a', '#1d4ed8', '#ffffff'),
    gkKit: makeKit('Porto Brava', 'PBR', 'solid', '#10b981', '#047857', '#0f172a', '#0f172a', '#10b981', '#ffffff'),
    crestShape: 'shield',
    starPlayerName: 'D. Ferreira',
  },
  {
    id: 'valkyrie_sc',
    name: 'Valkyrie SC',
    shortCode: 'VLK',
    city: 'Munich',
    homeStadium: 'night_floodlit',
    rating: { overall: 87, attack: 88, midfield: 87, defense: 86 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: makeKit('Valkyrie SC', 'VLK', 'solid', '#b91c1c', '#7f1d1d', '#f8fafc', '#7f1d1d', '#b91c1c', '#ffffff'),
    gkKit: makeKit('Valkyrie SC', 'VLK', 'solid', '#1e293b', '#0f172a', '#38bdf8', '#0f172a', '#1e293b', '#ffffff'),
    crestShape: 'diamond',
    starPlayerName: 'K. Weber',
  },
  {
    id: 'kobe_horizon',
    name: 'Kobe Horizon',
    shortCode: 'KBH',
    city: 'Kobe',
    homeStadium: 'night_floodlit',
    rating: { overall: 83, attack: 85, midfield: 85, defense: 80 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: makeKit('Kobe Horizon', 'KBH', 'sash', '#9f1239', '#111827', '#fbbf24', '#111827', '#9f1239', '#ffffff'),
    gkKit: makeKit('Kobe Horizon', 'KBH', 'solid', '#06b6d4', '#0e7490', '#0f172a', '#0f172a', '#06b6d4', '#ffffff'),
    crestShape: 'circle',
    starPlayerName: 'R. Takahashi',
  },
  {
    id: 'real_alboran',
    name: 'Real Alboran',
    shortCode: 'ALB',
    city: 'Malaga',
    homeStadium: 'modern_european',
    rating: { overall: 82, attack: 83, midfield: 82, defense: 81 },
    defaultFormations: { '5v5': '5v5_2-2', '7v7': '7v7_2-3-1', '11v11': '11v11_4-4-2' },
    kit: makeKit('Real Alboran', 'ALB', 'solid', '#f8fafc', '#e2e8f0', '#d97706', '#f8fafc', '#e2e8f0', '#1e293b'),
    gkKit: makeKit('Real Alboran', 'ALB', 'solid', '#7c3aed', '#5b21b6', '#f8fafc', '#1e1b4b', '#7c3aed', '#ffffff'),
    crestShape: 'shield',
    starPlayerName: 'I. Morales',
  },
  {
    id: 'union_bastion',
    name: 'Union Bastion',
    shortCode: 'UBN',
    city: 'Sheffield',
    homeStadium: 'small_urban',
    rating: { overall: 81, attack: 80, midfield: 81, defense: 83 },
    defaultFormations: { '5v5': '5v5_2-2', '7v7': '7v7_2-3-1', '11v11': '11v11_4-4-2' },
    kit: makeKit('Union Bastion', 'UBN', 'stripes', '#dc2626', '#111827', '#f59e0b', '#111827', '#dc2626', '#ffffff'),
    gkKit: makeKit('Union Bastion', 'UBN', 'solid', '#84cc16', '#4d7c0f', '#111827', '#111827', '#84cc16', '#111827'),
    crestShape: 'chevron',
    starPlayerName: 'J. Vance',
  },
  {
    id: 'lagos_crown',
    name: 'Lagos Crown',
    shortCode: 'LGC',
    city: 'Lagos',
    homeStadium: 'street_arena',
    rating: { overall: 83, attack: 87, midfield: 82, defense: 80 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: makeKit('Lagos Crown', 'LGC', 'sash', '#15803d', '#facc15', '#ffffff', '#14532d', '#15803d', '#ffffff'),
    gkKit: makeKit('Lagos Crown', 'LGC', 'solid', '#f97316', '#c2410c', '#111827', '#111827', '#f97316', '#ffffff'),
    crestShape: 'diamond',
    starPlayerName: 'T. Okafor',
  },
  {
    id: 'bergen_fjord',
    name: 'Bergen Fjord',
    shortCode: 'BFJ',
    city: 'Bergen',
    homeStadium: 'mountain_stadium',
    rating: { overall: 80, attack: 79, midfield: 81, defense: 82 },
    defaultFormations: { '5v5': '5v5_2-2', '7v7': '7v7_2-3-1', '11v11': '11v11_3-5-2' },
    kit: makeKit('Bergen Fjord', 'BFJ', 'solid', '#0f766e', '#115e59', '#5eead4', '#134e4a', '#0f766e', '#ffffff'),
    gkKit: makeKit('Bergen Fjord', 'BFJ', 'solid', '#fb923c', '#c2410c', '#111827', '#111827', '#fb923c', '#111827'),
    crestShape: 'shield',
    starPlayerName: 'S. Halvorsen',
  },
  {
    id: 'nova_torina',
    name: 'Nova Torina',
    shortCode: 'NTO',
    city: 'Turin',
    homeStadium: 'modern_european',
    rating: { overall: 85, attack: 84, midfield: 85, defense: 87 },
    defaultFormations: { '5v5': '5v5_2-2', '7v7': '7v7_2-3-1', '11v11': '11v11_3-5-2' },
    kit: makeKit('Nova Torina', 'NTO', 'stripes', '#111827', '#f8fafc', '#f59e0b', '#111827', '#111827', '#f59e0b'),
    gkKit: makeKit('Nova Torina', 'NTO', 'solid', '#2563eb', '#1d4ed8', '#f8fafc', '#1e3a8a', '#2563eb', '#ffffff'),
    crestShape: 'shield',
    starPlayerName: 'M. Conti',
  },
  {
    id: 'rivera_boca',
    name: 'Rivera Boca',
    shortCode: 'RVB',
    city: 'Buenos Aires',
    homeStadium: 'small_urban',
    rating: { overall: 84, attack: 86, midfield: 84, defense: 82 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-4-2' },
    kit: makeKit('Rivera Boca', 'RVB', 'hoops', '#1e3a8a', '#facc15', '#facc15', '#1e3a8a', '#1e3a8a', '#ffffff'),
    gkKit: makeKit('Rivera Boca', 'RVB', 'solid', '#e11d48', '#9f1239', '#ffffff', '#111827', '#e11d48', '#ffffff'),
    crestShape: 'chevron',
    starPlayerName: 'L. Mendez',
  },
  {
    id: 'bosphorus_sk',
    name: 'Bosphorus SK',
    shortCode: 'BSK',
    city: 'Istanbul',
    homeStadium: 'night_floodlit',
    rating: { overall: 84, attack: 85, midfield: 84, defense: 83 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: makeKit('Bosphorus SK', 'BSK', 'stripes', '#991b1b', '#f59e0b', '#fef3c7', '#111827', '#991b1b', '#ffffff'),
    gkKit: makeKit('Bosphorus SK', 'BSK', 'solid', '#0284c7', '#0369a1', '#f8fafc', '#0f172a', '#0284c7', '#ffffff'),
    crestShape: 'circle',
    starPlayerName: 'A. Yilmaz',
  },
  {
    id: 'celtic_spire',
    name: 'Celtic Spire',
    shortCode: 'CSP',
    city: 'Glasgow',
    homeStadium: 'small_urban',
    rating: { overall: 82, attack: 82, midfield: 83, defense: 81 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: makeKit('Celtic Spire', 'CSP', 'hoops', '#15803d', '#f8fafc', '#facc15', '#f8fafc', '#15803d', '#111827'),
    gkKit: makeKit('Celtic Spire', 'CSP', 'solid', '#18181b', '#3f3f46', '#22c55e', '#18181b', '#18181b', '#ffffff'),
    crestShape: 'circle',
    starPlayerName: 'C. Reid',
  },
  {
    id: 'metro_street',
    name: 'Metro Street FC',
    shortCode: 'MST',
    city: 'Brooklyn',
    homeStadium: 'street_arena',
    rating: { overall: 83, attack: 86, midfield: 84, defense: 79 },
    defaultFormations: { '5v5': '5v5_1-2-1', '7v7': '7v7_2-3-1', '11v11': '11v11_4-3-3' },
    kit: makeKit('Metro Street FC', 'MST', 'sash', '#18181b', '#f97316', '#14b8a6', '#18181b', '#f97316', '#ffffff'),
    gkKit: makeKit('Metro Street FC', 'MST', 'solid', '#14b8a6', '#0f766e', '#18181b', '#18181b', '#14b8a6', '#ffffff'),
    crestShape: 'diamond',
    starPlayerName: 'Z. Brooks',
  },
];

export function getClubById(id: string): ClubDefinition {
  return CLUB_CATALOG.find((c) => c.id === id) ?? CLUB_CATALOG[0]!;
}

const FIRST_INITIALS = ['A', 'B', 'C', 'D', 'E', 'F', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'R', 'S', 'T', 'V', 'Z'];
const SURNAMES = [
  'Kaya', 'Silva', 'Moretti', 'Diallo', 'Alvarez', 'Sato', 'Novak', 'Mensah', 'Lindqvist', 'Ferreira',
  'Weber', 'Laurent', 'Conti', 'Okafor', 'Mendez', 'Vance', 'Solberg', 'Reid', 'Yilmaz', 'Brooks',
  'Morales', 'Takahashi', 'Halvorsen', 'Demir', 'Costa', 'Bauer', 'Kone', 'Vidal',
];
const SKIN_TONES = ['#f0cdb0', '#e2b895', '#d4a17e', '#b9835b', '#8d5b3c', '#633d28'];
const HAIR_STYLES: HairStyleId[] = ['crop', 'fade', 'undercut', 'curls', 'flow', 'ponytail'];
const HAIR_COLORS = ['#141210', '#231b16', '#4a3525', '#785a38', '#9c7848', '#1b1d22'];
const FACE_STRUCTURES: FaceStructure[] = ['oval', 'sharp', 'broad'];
const BOOT_COLORS = ['#111827', '#f8fafc', '#22c55e', '#f59e0b', '#e11d48', '#38bdf8'];

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function clampAttr(v: number): number {
  return Math.max(30, Math.min(99, Math.round(v)));
}

function buildRoleAttributes(
  role: PlayerRole,
  club: ClubDefinition,
  seed: number,
  boost: number
): PlayerAttributes {
  const jitter = (offset: number) => (((seed >>> offset) & 7) - 3) * 1.4;
  const atk = club.rating.attack + boost;
  const mid = club.rating.midfield + boost;
  const def = club.rating.defense + boost;

  if (role === 'GK') {
    return {
      pace: clampAttr(62 + jitter(1)),
      agility: clampAttr(def - 2 + jitter(3)),
      strength: clampAttr(def + jitter(5)),
      balance: clampAttr(80 + jitter(2)),
      stamina: clampAttr(78 + jitter(4)),
      dribbling: clampAttr(54 + jitter(6)),
      passing: clampAttr(mid - 8 + jitter(7)),
      shooting: clampAttr(42 + jitter(8)),
      defending: clampAttr(def - 10 + jitter(9)),
      goalkeeping: clampAttr(def + 3 + jitter(10)),
    };
  }
  if (role === 'DEF') {
    return {
      pace: clampAttr(def - 4 + jitter(1)),
      agility: clampAttr(def - 6 + jitter(3)),
      strength: clampAttr(def + 4 + jitter(5)),
      balance: clampAttr(def + jitter(2)),
      stamina: clampAttr(mid + 1 + jitter(4)),
      dribbling: clampAttr(mid - 10 + jitter(6)),
      passing: clampAttr(mid - 4 + jitter(7)),
      shooting: clampAttr(atk - 20 + jitter(8)),
      defending: clampAttr(def + 3 + jitter(9)),
      goalkeeping: 18,
    };
  }
  if (role === 'MID') {
    return {
      pace: clampAttr(mid - 1 + jitter(1)),
      agility: clampAttr(mid + 3 + jitter(3)),
      strength: clampAttr(mid - 6 + jitter(5)),
      balance: clampAttr(mid + 2 + jitter(2)),
      stamina: clampAttr(mid + 5 + jitter(4)),
      dribbling: clampAttr(mid + 3 + jitter(6)),
      passing: clampAttr(mid + 4 + jitter(7)),
      shooting: clampAttr(atk - 5 + jitter(8)),
      defending: clampAttr(def - 8 + jitter(9)),
      goalkeeping: 16,
    };
  }
  return {
    pace: clampAttr(atk + 2 + jitter(1)),
    agility: clampAttr(atk + 1 + jitter(3)),
    strength: clampAttr(atk - 4 + jitter(5)),
    balance: clampAttr(atk + jitter(2)),
    stamina: clampAttr(mid - 1 + jitter(4)),
    dribbling: clampAttr(atk + 2 + jitter(6)),
    passing: clampAttr(mid - 3 + jitter(7)),
    shooting: clampAttr(atk + 4 + jitter(8)),
    defending: clampAttr(def - 32 + jitter(9)),
    goalkeeping: 15,
  };
}

/**
 * Generates a full 5v5, 7v7, or 11v11 squad of CharacterSpecs for any club in CLUB_CATALOG,
 * aligned to the requested formation and pitch dimensions, with optional kit override & career boost.
 */
export function buildTeamRosterForFormat(
  club: ClubDefinition,
  teamId: 'home' | 'away',
  format: MatchFormat,
  formation: FormationId,
  dims: PitchDimensions,
  kitOverride?: TeamKitConfig | null,
  attributeBoost = 0
): CharacterSpec[] {
  const slots = FORMATIONS[formation] ?? FORMATIONS[club.defaultFormations[format]];
  const attackDir = teamId === 'home' ? 1 : -1;
  const halfL = dims.playLength * 0.5;
  const halfW = dims.playWidth * 0.5;
  const outfieldKit = kitOverride ?? club.kit;
  const numbersByRole: Record<PlayerRole, number[]> = {
    GK: [1, 13],
    DEF: [4, 5, 2, 3, 6],
    MID: [8, 10, 6, 7, 14, 16],
    FWD: [9, 11, 7, 17, 19],
  };
  const usedNumbers = new Set<number>();
  const roleCounter: Record<PlayerRole, number> = { GK: 0, DEF: 0, MID: 0, FWD: 0 };

  const specs: CharacterSpec[] = [];
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i]!;
    const roleIdx = roleCounter[slot.role]++;
    const seed = hashString(`${club.id}_${teamId}_${format}_${i}`);

    const candidates = numbersByRole[slot.role];
    let jerseyNum = candidates[roleIdx % candidates.length] ?? i + 1;
    while (usedNumbers.has(jerseyNum)) jerseyNum++;
    usedNumbers.add(jerseyNum);

    const isStar = slot.role === 'FWD' && roleIdx === 0;
    const playerName = isStar
      ? club.starPlayerName
      : `${FIRST_INITIALS[seed % FIRST_INITIALS.length]!}. ${SURNAMES[(seed >>> 4) % SURNAMES.length]!}`;

    const bodyType: BodyType =
      slot.role === 'GK'
        ? 'goalkeeper'
        : slot.role === 'DEF'
          ? roleIdx % 2 === 0
            ? 'powerful'
            : 'athletic'
          : slot.role === 'MID'
            ? roleIdx % 2 === 0
              ? 'agile'
              : 'balanced'
            : 'athletic';

    const heightMeters =
      slot.role === 'GK'
        ? 1.91 + ((seed % 6) * 0.01)
        : slot.role === 'DEF'
          ? 1.84 + ((seed % 7) * 0.01)
          : slot.role === 'MID'
            ? 1.72 + ((seed % 9) * 0.01)
            : 1.78 + ((seed % 9) * 0.01);

    const weightKg =
      slot.role === 'GK'
        ? 85 + (seed % 6)
        : slot.role === 'DEF'
          ? 81 + (seed % 8)
          : slot.role === 'MID'
            ? 67 + (seed % 8)
            : 74 + (seed % 8);

    // Spawn behind own half for kickoff
    const kickoffNx = Math.min(-0.08, slot.nx * 0.72 - 0.14);
    const worldX = kickoffNx * halfL * attackDir;
    const worldZ = slot.nz * halfW * 0.8;

    specs.push({
      id: `${club.shortCode.toLowerCase()}_${teamId}_${slot.role.toLowerCase()}_${jerseyNum}`,
      name: playerName,
      number: jerseyNum,
      teamId,
      role: slot.role,
      kit: slot.role === 'GK' ? club.gkKit : outfieldKit,
      appearance: {
        heightMeters: Number(heightMeters.toFixed(2)),
        weightKg,
        bodyType,
        faceStructure: FACE_STRUCTURES[(seed >>> 2) % FACE_STRUCTURES.length]!,
        skinTone: SKIN_TONES[(seed >>> 5) % SKIN_TONES.length]!,
        hairStyle: HAIR_STYLES[(seed >>> 8) % HAIR_STYLES.length]!,
        hairColor: HAIR_COLORS[(seed >>> 11) % HAIR_COLORS.length]!,
        bootPrimaryColor: BOOT_COLORS[(seed >>> 14) % BOOT_COLORS.length]!,
        bootAccentColor: outfieldKit.accentColor,
        gloveColor: slot.role === 'GK' ? '#f8fafc' : undefined,
      },
      attributes: buildRoleAttributes(slot.role, club, seed, attributeBoost),
      spawnPosition: [worldX, 0, worldZ],
      facingYawRad: attackDir === 1 ? Math.PI / 2 : -Math.PI / 2,
    });
  }

  return specs;
}
