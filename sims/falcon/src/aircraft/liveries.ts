/** Fictional liveries. No real national insignia, unit markings or serials are reproduced. */
export interface Livery {
  id: string;
  name: string;
  /** Upper and lower base colours. */
  upper: string; lower: string;
  /** Optional camouflage patch colours (splinter / soft-edged). */
  patches: string[];
  pattern: 'two-tone' | 'splinter' | 'soft' | 'display';
  markings: string; // low-vis marking colour
  finBand: string;
  tailCode: string;
  radome: string;
  roughness: number; // base paint roughness 0..1
  accent?: string;
}

export const LIVERIES: Livery[] = [
  { id: 'ghost', name: 'Ghost Gray', upper: '#7d858c', lower: '#a6adb3', patches: ['#6c747b'], pattern: 'two-tone', markings: '#5a6168', finBand: '#3c4a5c', tailCode: 'FX 0417', radome: '#8b9298', roughness: 0.58 },
  { id: 'desert', name: 'Desert Viper (aggressor)', upper: '#c4a77d', lower: '#c9bca3', patches: ['#8a6a46', '#a98a5d'], pattern: 'splinter', markings: '#4b3a26', finBand: '#7a2d1d', tailCode: 'AG 2211', radome: '#b9a27e', roughness: 0.66 },
  { id: 'arctic', name: 'Arctic Splinter', upper: '#e6e9ec', lower: '#d9dee3', patches: ['#9aa7b4', '#5b6f84'], pattern: 'splinter', markings: '#2f3e4f', finBand: '#2f5f8f', tailCode: 'NX 3090', radome: '#cfd5da', roughness: 0.55 },
  { id: 'midnight', name: 'Midnight Low-Vis', upper: '#3b4046', lower: '#4b5157', patches: ['#30353a'], pattern: 'soft', markings: '#24282c', finBand: '#1b1e21', tailCode: 'MN 7700', radome: '#43484e', roughness: 0.62 },
  { id: 'display', name: 'Solar Flare Display Team', upper: '#f2f2ef', lower: '#1d2a44', patches: ['#d8432a', '#f4a51c'], pattern: 'display', markings: '#1d2a44', finBand: '#d8432a', tailCode: 'SF 01', radome: '#f2f2ef', roughness: 0.32, accent: '#f4a51c' },
];
