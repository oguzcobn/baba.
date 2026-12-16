import { ResourceTracker } from '../core/ResourceTracker';
import { QualityPresetConfig } from '../rendering/QualityPresets';
import { DEFAULT_5V5_PITCH, PitchDimensions } from '../rendering/PitchMaterial';
import { PitchSurfaceId } from '../physics/PhysicsConstants';
import { WeatherConditionId } from '../vfx/VFXTypes';
import { MatchFormat } from '../gameplay/MatchTypes';
import { buildModernEuropeanStadium, StadiumBundle } from './ModernEuropeanStadium';
import {
  buildCoastalPitchStadium,
  buildMountainStadium,
  buildNightFloodlitStadium,
  buildSmallUrbanStadium,
  buildStreetArenaStadium,
} from './StadiumEnvironments';

export type StadiumId =
  | 'modern_european'
  | 'small_urban'
  | 'coastal_pitch'
  | 'mountain_stadium'
  | 'night_floodlit'
  | 'street_arena';

export interface StadiumMetadata {
  id: StadiumId;
  name: string;
  location: string;
  tagline: string;
  surface: PitchSurfaceId;
  defaultWeather: WeatherConditionId;
  accentColor: string;
  skyTopColor: string;
  skyBottomColor: string;
  supportsGrassBlades: boolean;
  recommendedFormats: readonly MatchFormat[];
}

export const DEFAULT_7V7_PITCH: PitchDimensions = {
  playLength: 60,
  playWidth: 38,
  apronLength: 72,
  apronWidth: 48,
  goalWidth: 5.5,
  goalHeight: 2.25,
  goalDepth: 1.95,
};

export const DEFAULT_11V11_PITCH: PitchDimensions = {
  playLength: 92,
  playWidth: 58,
  apronLength: 106,
  apronWidth: 70,
  goalWidth: 7.32,
  goalHeight: 2.44,
  goalDepth: 2.2,
};

export const STREET_5V5_PITCH: PitchDimensions = {
  playLength: 36,
  playWidth: 22,
  apronLength: 42,
  apronWidth: 28,
  goalWidth: 3.6,
  goalHeight: 1.85,
  goalDepth: 1.4,
};

export function getPitchDimensionsForFormat(
  format: MatchFormat,
  stadiumId: StadiumId = 'modern_european'
): PitchDimensions {
  if (stadiumId === 'street_arena' && format === '5v5') {
    return STREET_5V5_PITCH;
  }
  if (format === '11v11') return DEFAULT_11V11_PITCH;
  if (format === '7v7') return DEFAULT_7V7_PITCH;
  return DEFAULT_5V5_PITCH;
}

export const STADIUM_CATALOG: readonly StadiumMetadata[] = [
  {
    id: 'modern_european',
    name: 'Estadio Solaris',
    location: 'Modern European Stadium',
    tagline: 'Sculptural limestone arches, golden-hour light, and championship turf.',
    surface: 'dry_turf',
    defaultWeather: 'sunny',
    accentColor: '#22C55E',
    skyTopColor: '#4A7AB5',
    skyBottomColor: '#E8C9A1',
    supportsGrassBlades: true,
    recommendedFormats: ['5v5', '7v7', '11v11'],
  },
  {
    id: 'small_urban',
    name: 'Foundry Park',
    location: 'Small Urban Stadium',
    tagline: 'Intimate red-brick terraces, steel cantilever roofs, and tight touchlines.',
    surface: 'dry_turf',
    defaultWeather: 'overcast',
    accentColor: '#F59E0B',
    skyTopColor: '#5B6B7C',
    skyBottomColor: '#B8C4CF',
    supportsGrassBlades: true,
    recommendedFormats: ['5v5', '7v7', '11v11'],
  },
  {
    id: 'coastal_pitch',
    name: 'Mirador del Mar',
    location: 'Coastal Football Pitch',
    tagline: 'Sun-bleached Mediterranean cliffside terrace overlooking turquoise surf.',
    surface: 'dry_turf',
    defaultWeather: 'sunset',
    accentColor: '#06B6D4',
    skyTopColor: '#2B6CB0',
    skyBottomColor: '#F6AD7B',
    supportsGrassBlades: true,
    recommendedFormats: ['5v5', '7v7', '11v11'],
  },
  {
    id: 'mountain_stadium',
    name: 'Aiguille Arena',
    location: 'Mountain Stadium',
    tagline: 'Crisp alpine timber stands framed by snow-dusted granite peaks and pines.',
    surface: 'dry_turf',
    defaultWeather: 'sunny',
    accentColor: '#38BDF8',
    skyTopColor: '#36659B',
    skyBottomColor: '#D6E4F0',
    supportsGrassBlades: true,
    recommendedFormats: ['5v5', '7v7', '11v11'],
  },
  {
    id: 'night_floodlit',
    name: 'Parc Lumiere',
    location: 'Night Floodlit Stadium',
    tagline: 'Electric midnight atmosphere under towering four-corner floodlight pylons.',
    surface: 'dry_turf',
    defaultWeather: 'night',
    accentColor: '#818CF8',
    skyTopColor: '#070B14',
    skyBottomColor: '#16233A',
    supportsGrassBlades: true,
    recommendedFormats: ['5v5', '7v7', '11v11'],
  },
  {
    id: 'street_arena',
    name: 'Court 09',
    location: 'Neighborhood Street Arena',
    tagline: 'Fast-bounce urban concrete cage with chain-link walls and geometric murals.',
    surface: 'street_concrete',
    defaultWeather: 'sunset',
    accentColor: '#F97316',
    skyTopColor: '#2E2A4A',
    skyBottomColor: '#E07A5F',
    supportsGrassBlades: false,
    recommendedFormats: ['5v5'],
  },
];

export function getStadiumMetadata(id: StadiumId): StadiumMetadata {
  return STADIUM_CATALOG.find((s) => s.id === id) ?? STADIUM_CATALOG[0]!;
}

export function buildStadiumById(
  id: StadiumId,
  preset: QualityPresetConfig,
  tracker: ResourceTracker,
  dims: PitchDimensions = DEFAULT_5V5_PITCH
): StadiumBundle {
  switch (id) {
    case 'small_urban':
      return buildSmallUrbanStadium(preset, tracker, dims);
    case 'coastal_pitch':
      return buildCoastalPitchStadium(preset, tracker, dims);
    case 'mountain_stadium':
      return buildMountainStadium(preset, tracker, dims);
    case 'night_floodlit':
      return buildNightFloodlitStadium(preset, tracker, dims);
    case 'street_arena':
      return buildStreetArenaStadium(preset, tracker, dims);
    case 'modern_european':
    default:
      return buildModernEuropeanStadium(preset, tracker, dims);
  }
}
