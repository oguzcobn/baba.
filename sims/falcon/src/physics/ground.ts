/** Surface information shared between physics and rendering. */
export type SurfaceType = 'runway' | 'taxiway' | 'grass' | 'dirt' | 'rock' | 'snow' | 'sand' | 'water' | 'urban' | 'forest' | 'deck';

export interface GroundSample {
  height: number;
  nx: number; ny: number; nz: number; // world normal (Y up)
  surface: SurfaceType;
}

export interface GroundProvider {
  sample(x: number, z: number, out: GroundSample): GroundSample;
}

/** Friction / rolling characteristics per surface. */
export const SURFACE_PROPS: Record<SurfaceType, { mu: number; roll: number; bump: number }> = {
  runway: { mu: 0.8, roll: 0.015, bump: 0.0 },
  taxiway: { mu: 0.75, roll: 0.018, bump: 0.002 },
  deck: { mu: 0.8, roll: 0.015, bump: 0.0 },
  urban: { mu: 0.7, roll: 0.03, bump: 0.01 },
  grass: { mu: 0.45, roll: 0.08, bump: 0.02 },
  dirt: { mu: 0.5, roll: 0.1, bump: 0.03 },
  sand: { mu: 0.4, roll: 0.25, bump: 0.02 },
  rock: { mu: 0.6, roll: 0.12, bump: 0.06 },
  snow: { mu: 0.25, roll: 0.1, bump: 0.02 },
  forest: { mu: 0.5, roll: 0.3, bump: 0.08 },
  water: { mu: 0.1, roll: 0.6, bump: 0.0 },
};

/** Flat ground (tests). */
export class FlatGround implements GroundProvider {
  constructor(public h = 0, public surface: SurfaceType = 'runway') {}
  sample(_x: number, _z: number, out: GroundSample): GroundSample {
    out.height = this.h; out.nx = 0; out.ny = 1; out.nz = 0; out.surface = this.surface;
    return out;
  }
}
