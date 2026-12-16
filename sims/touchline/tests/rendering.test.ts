import { describe, expect, it } from 'vitest';
import { getQualityPreset, QUALITY_PRESETS } from '../src/rendering/QualityPresets';
import { IsometricCameraRig } from '../src/rendering/IsometricCameraRig';
import { DEFAULT_5V5_PITCH } from '../src/rendering/PitchMaterial';
import { createGrassInstancer } from '../src/rendering/GrassInstancer';
import { ResourceTracker } from '../src/core/ResourceTracker';

describe('Phase 02 Rendering Pipeline & Stadium Systems', () => {
  it('defines four progressively scaled quality presets with restrained bloom', () => {
    const low = getQualityPreset('Low');
    const med = getQualityPreset('Medium');
    const high = getQualityPreset('High');
    const ultra = getQualityPreset('Ultra');

    expect(Object.keys(QUALITY_PRESETS)).toEqual(['Low', 'Medium', 'High', 'Ultra']);
    expect(low.grassClumpCount).toBe(0);
    expect(med.grassClumpCount).toBeGreaterThan(0);
    expect(high.grassClumpCount).toBeGreaterThan(med.grassClumpCount);
    expect(ultra.grassClumpCount).toBeGreaterThan(high.grassClumpCount);
    expect(high.bloomStrength).toBeLessThan(0.35);
    expect(ultra.bloomStrength).toBeLessThan(0.35);
  });

  it('maintains 45-degree isometric azimuth and clamps elevation safely', () => {
    const rig = new IsometricCameraRig(16 / 9);
    expect(rig.getAzimuthDeg()).toBeCloseTo(45, 3);
    expect(rig.getElevationDeg()).toBeCloseTo(38, 3);

    rig.setElevationDeg(10);
    expect(rig.getElevationDeg()).toBeCloseTo(30, 3);
    rig.setElevationDeg(85);
    expect(rig.getElevationDeg()).toBeCloseTo(52, 3);

    rig.setPresetView('westGoal', true);
    expect(rig.camera.position.x).toBeGreaterThan(-17);
    expect(rig.camera.position.y).toBeGreaterThan(20);
  });

  it('builds single-draw-call GPU-instanced grass and disposes cleanly via ResourceTracker', () => {
    const tracker = new ResourceTracker();
    const zeroGrass = createGrassInstancer(DEFAULT_5V5_PITCH, 0, tracker);
    expect(zeroGrass.mesh).toBeNull();
    expect(zeroGrass.clumpCount).toBe(0);

    const grass = createGrassInstancer(DEFAULT_5V5_PITCH, 500, tracker);
    expect(grass.mesh).not.toBeNull();
    expect(grass.mesh!.count).toBe(500);
    expect(tracker.getStats().geometries).toBeGreaterThan(0);
    expect(tracker.getStats().materials).toBeGreaterThan(0);

    tracker.disposeAll();
    expect(tracker.getStats().total).toBe(0);
  });
});
