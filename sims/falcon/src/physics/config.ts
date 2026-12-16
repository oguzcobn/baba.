/**
 * Generic light-weight single-engine fighter parameters. Values are public, order-of-magnitude
 * figures for this class of aircraft, calibrated for convincing simulator gameplay. They are NOT
 * validated data of any real aircraft or flight-control system.
 */
export interface GearLegConfig {
  name: 'nose' | 'left' | 'right';
  /** Attachment point (wheel centre at full extension) in body FRD, metres from CG. */
  pos: [number, number, number];
  stroke: number; // m of suspension travel
  springK: number; // N/m
  damperC: number; // N·s/m (compression)
  damperRebound: number; // N·s/m
  wheelRadius: number; // m
  steerable: boolean;
  brakes: boolean;
}

export interface AircraftConfig {
  wingArea: number; // m²
  span: number; // m
  chord: number; // mean aerodynamic chord, m
  emptyMass: number; // kg (incl. pilot, gun, pylons)
  internalFuel: number; // kg
  inertia: { Ixx: number; Iyy: number; Izz: number; Ixz: number }; // kg·m² at empty+half fuel
  thrustMil: number; // N sea level static
  thrustAB: number; // N sea level static, full AB
  idleThrustFrac: number;
  tsfcMil: number; // kg/(N·h)
  tsfcAB: number;
  surfaceLimits: { elevator: number; aileron: number; rudder: number; flap: number; airbrake: number; lef: number }; // rad
  surfaceRates: { elevator: number; aileron: number; rudder: number; flap: number; airbrake: number; lef: number }; // rad/s
  gear: GearLegConfig[];
  /** Structural contact points (FRD) used for crash/scrape detection. */
  hardPoints: [number, number, number][];
  gearRetractTime: number; // s
  canopyTime: number; // s
}

const deg = Math.PI / 180;

export const FALCON: AircraftConfig = {
  wingArea: 27.87,
  span: 9.96,
  chord: 3.45,
  emptyMass: 9300,
  internalFuel: 3200,
  inertia: { Ixx: 12875, Iyy: 75674, Izz: 85552, Ixz: 1331 },
  thrustMil: 76300,
  thrustAB: 127000,
  idleThrustFrac: 0.055,
  tsfcMil: 0.076,
  tsfcAB: 0.197,
  surfaceLimits: { elevator: 25 * deg, aileron: 21.5 * deg, rudder: 30 * deg, flap: 20 * deg, airbrake: 60 * deg, lef: 25 * deg },
  surfaceRates: { elevator: 60 * deg, aileron: 80 * deg, rudder: 120 * deg, flap: 25 * deg, airbrake: 45 * deg, lef: 30 * deg },
  // Geometry matches the procedural model (CG 9.4 m aft of the nose tip, wheelbase 4.0 m).
  gear: [
    { name: 'nose', pos: [3.4, 0, 2.1], stroke: 0.3, springK: 160000, damperC: 22000, damperRebound: 30000, wheelRadius: 0.27, steerable: true, brakes: false },
    { name: 'left', pos: [-0.6, -1.2, 2.0], stroke: 0.28, springK: 380000, damperC: 48000, damperRebound: 65000, wheelRadius: 0.39, steerable: false, brakes: true },
    { name: 'right', pos: [-0.6, 1.2, 2.0], stroke: 0.28, springK: 380000, damperC: 48000, damperRebound: 65000, wheelRadius: 0.39, steerable: false, brakes: true },
  ],
  hardPoints: [
    [9.4, 0, 0.0], // nose cone
    [-5.6, 0, 0.45], // nozzle lower lip
    [-1.9, -4.98, 0.15], // left wing-tip rail
    [-1.9, 4.98, 0.15],
    [-4.9, -2.75, 0.45], // stabilator tips (anhedral)
    [-4.9, 2.75, 0.45],
    [-4.6, 0, -2.75], // fin tip
    [3.0, 0, 1.2], // intake bottom
    [-1.0, 0, 1.05], // belly
    [-3.2, -0.55, 1.4], // ventral fins
    [-3.2, 0.55, 1.4],
  ],
  gearRetractTime: 6,
  canopyTime: 7,
};

export type { AircraftConfig as Config };
