import RAPIER from '@dimforge/rapier3d-compat';

let initialized = false;
let initPromise: Promise<typeof RAPIER> | null = null;

export async function initRapier(): Promise<typeof RAPIER> {
  if (initialized) return RAPIER;
  if (!initPromise) {
    initPromise = RAPIER.init().then(() => {
      initialized = true;
      return RAPIER;
    });
  }
  return initPromise;
}

export function createPhysicsWorld(
  rapier: typeof RAPIER,
  gravity: { x: number; y: number; z: number } = { x: 0, y: -9.81, z: 0 }
): RAPIER.World {
  return new rapier.World(gravity);
}
