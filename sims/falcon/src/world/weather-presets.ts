import type { CloudLayer } from './clouds';

export type WeatherId = 'clear' | 'scattered' | 'overcast' | 'rain' | 'storm' | 'fog';

export interface WeatherPreset {
  id: WeatherId;
  label: string;
  overcast: number;       // 0..1 sky dimming / greying
  visibilityKm: number;
  turbidity: number;
  windFrom: number;       // deg
  windSpeed: number;      // m/s at 10 m
  turbulence: number;     // 0..1
  rain: number;           // 0..1
  lightning: boolean;
  skyCirrus: number;      // Preetham sky built-in high cloud coverage
  clouds: CloudLayer | null;
  tempOffset: number;     // K vs ISA
}

export const WEATHER: Record<WeatherId, WeatherPreset> = {
  clear: {
    id: 'clear', label: 'Clear', overcast: 0, visibilityKm: 70, turbidity: 2.5, windFrom: 330, windSpeed: 3, turbulence: 0.04, rain: 0, lightning: false, skyCirrus: 0.15, tempOffset: 0,
    clouds: { clusters: 12, base: 1700, depth: 500, spread: 700, puff: [260, 420], flat: 0.1, dark: 0 },
  },
  scattered: {
    id: 'scattered', label: 'Scattered Cumulus', overcast: 0.1, visibilityKm: 45, turbidity: 3.5, windFrom: 300, windSpeed: 6, turbulence: 0.15, rain: 0, lightning: false, skyCirrus: 0.35, tempOffset: 0,
    clouds: { clusters: 45, base: 1300, depth: 1000, spread: 900, puff: [320, 560], flat: 0.05, dark: 0.15 },
  },
  overcast: {
    id: 'overcast', label: 'Overcast', overcast: 0.75, visibilityKm: 20, turbidity: 6, windFrom: 250, windSpeed: 9, turbulence: 0.3, rain: 0, lightning: false, skyCirrus: 0.8, tempOffset: -3,
    clouds: { clusters: 95, base: 950, depth: 600, spread: 2000, puff: [320, 650], flat: 0.85, dark: 0.45 },
  },
  rain: {
    id: 'rain', label: 'Rain', overcast: 0.88, visibilityKm: 8, turbidity: 8, windFrom: 220, windSpeed: 11, turbulence: 0.45, rain: 0.7, lightning: false, skyCirrus: 0.9, tempOffset: -5,
    clouds: { clusters: 110, base: 650, depth: 900, spread: 2100, puff: [320, 700], flat: 0.7, dark: 0.7 },
  },
  storm: {
    id: 'storm', label: 'Thunderstorm', overcast: 1, visibilityKm: 5, turbidity: 10, windFrom: 200, windSpeed: 15, turbulence: 0.8, rain: 1, lightning: true, skyCirrus: 1, tempOffset: -6,
    clouds: { clusters: 70, base: 550, depth: 3200, spread: 2400, puff: [380, 800], flat: 0.25, dark: 0.95 },
  },
  fog: {
    id: 'fog', label: 'Morning Fog', overcast: 0.35, visibilityKm: 1.2, turbidity: 9, windFrom: 90, windSpeed: 1.5, turbulence: 0.02, rain: 0, lightning: false, skyCirrus: 0.2, tempOffset: -2,
    clouds: { clusters: 20, base: 350, depth: 250, spread: 1800, puff: [300, 500], flat: 0.9, dark: 0.2 },
  },
};
