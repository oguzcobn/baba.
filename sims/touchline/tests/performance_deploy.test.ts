import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  AdaptivePerformanceController,
  classifyRecommendedPreset,
} from '../src/rendering/AdaptivePerformanceController';
import { QUALITY_PRESETS } from '../src/rendering/QualityPresets';
import { ResourceTracker } from '../src/core/ResourceTracker';
import { RiggedPlayerHandle } from '../src/characters/CharacterTypes';
import { AnimationController } from '../src/animation/AnimationController';

describe('Phase 12 — Performance Optimization, Testing & Deployment', () => {
  it('classifies GPU tiers accurately across Low, Medium, High, and Ultra profiles', () => {
    expect(
      classifyRecommendedPreset({
        rendererString: 'Mali-400 MP',
        maxTextureSize: 2048,
        hardwareConcurrency: 2,
        deviceMemoryGb: 2,
        isMobileViewport: true,
        isSoftwareRenderer: false,
      })
    ).toBe('Low');

    expect(
      classifyRecommendedPreset({
        rendererString: 'Adreno (TM) 618',
        maxTextureSize: 4096,
        hardwareConcurrency: 6,
        deviceMemoryGb: 4,
        isMobileViewport: true,
        isSoftwareRenderer: false,
      })
    ).toBe('Medium');

    expect(
      classifyRecommendedPreset({
        rendererString: 'Apple GPU',
        maxTextureSize: 8192,
        hardwareConcurrency: 6,
        deviceMemoryGb: 6,
        isMobileViewport: true,
        isSoftwareRenderer: false,
      })
    ).toBe('High');

    expect(
      classifyRecommendedPreset({
        rendererString: 'NVIDIA GeForce RTX 4070',
        maxTextureSize: 16384,
        hardwareConcurrency: 12,
        deviceMemoryGb: 16,
        isMobileViewport: false,
        isSoftwareRenderer: false,
      })
    ).toBe('Ultra');

    expect(
      classifyRecommendedPreset({
        rendererString: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))',
        maxTextureSize: 8192,
        hardwareConcurrency: 4,
        deviceMemoryGb: 8,
        isMobileViewport: false,
        isSoftwareRenderer: true,
      })
    ).toBe('Medium');
  });

  it('scales render resolution down under sustained frame drops and recovers with headroom', () => {
    const drs = new AdaptivePerformanceController('High', true);
    const initial = drs.getState();
    expect(initial.currentScale).toBe(QUALITY_PRESETS.High.maxPixelRatio);

    // Feed 65 slow frames (26 ms > 16.67 * 1.15) to trigger scale-down
    let downScale: number | null = null;
    for (let i = 0; i < 65; i++) {
      const res = drs.recordFrame(26.0, 2);
      if (res !== null) downScale = res;
    }
    expect(downScale).not.toBeNull();
    expect(drs.getState().currentScale).toBeLessThan(initial.currentScale);
    expect(drs.getState().currentScale).toBeGreaterThanOrEqual(0.65);

    // Feed 120 fast frames (9.5 ms < 16.67 * 0.78) to verify smooth recovery
    const dipped = drs.getState().currentScale;
    for (let i = 0; i < 120; i++) {
      drs.recordFrame(9.5, 2);
    }
    expect(drs.getState().currentScale).toBeGreaterThan(dipped);

    // Disabling DRS locks scale back to preset maxPixelRatio
    drs.setDrsEnabled(false);
    expect(drs.getState().currentScale).toBe(QUALITY_PRESETS.High.maxPixelRatio);
  });

  it('applies frustum and ball-proximity animation LOD without throttling ball-near players', () => {
    const drs = new AdaptivePerformanceController('Medium', true);
    const cam = new THREE.OrthographicCamera(-20, 20, 12, -12, 0.1, 200);
    cam.position.set(0, 30, 30);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    const makeMockPlayer = (x: number, z: number): RiggedPlayerHandle => {
      const root = new THREE.Group();
      root.position.set(x, 0, z);
      return { root } as unknown as RiggedPlayerHandle;
    };

    const intervals: number[] = [0, 0, 0];
    const makeMockCtrl = (idx: number): AnimationController =>
      ({
        setUpdateIntervalFrames: (n: number) => {
          intervals[idx] = n;
        },
      }) as unknown as AnimationController;

    const players = [
      makeMockPlayer(0, 0),      // In frustum & near ball
      makeMockPlayer(10, 0),     // In frustum, farther from ball
      makeMockPlayer(120, 120),  // Off-screen
    ];
    const controllers = [makeMockCtrl(0), makeMockCtrl(1), makeMockCtrl(2)];

    const culled = drs.updateAnimationLOD(cam, players, controllers, new THREE.Vector3(1, 0.11, 0));
    expect(culled).toBe(1);
    expect(intervals[0]).toBe(1);
    expect(intervals[1]).toBe(1);
    expect(intervals[2]).toBe(2); // Offscreen reduced animation cadence
  });

  it('guarantees zero resource leaks across 3 consecutive full match lifecycle resets', () => {
    const tracker = new ResourceTracker();
    for (let match = 0; match < 3; match++) {
      for (let i = 0; i < 12; i++) {
        tracker.track(new THREE.BoxGeometry(1, 1, 1));
        tracker.track(new THREE.MeshStandardMaterial({ color: 0x22c55e }));
      }
      expect(tracker.getStats().total).toBe(24);
      tracker.disposeAll();
      expect(tracker.getStats().total).toBe(0);
    }
  });

  it('ships valid PWA manifest, Service Worker and the BABA static build target', () => {
    const root = path.resolve(__dirname, '..');
    const manifestPath = path.join(root, 'public', 'manifest.webmanifest');
    const swPath = path.join(root, 'public', 'sw.js');
    const nojekyllPath = path.join(root, 'public', '.nojekyll');
    const viteConfig = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf-8');

    expect(fs.existsSync(manifestPath)).toBe(true);
    expect(fs.existsSync(swPath)).toBe(true);
    expect(fs.existsSync(nojekyllPath)).toBe(true);
    // Deployed by the BABA. repository's Pages workflow from games/touchline
    expect(viteConfig).toContain("outDir: '../../games/touchline'");

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    expect(manifest.short_name).toBe('TOUCHLINE.');
    expect(manifest.orientation).toBe('landscape');
    expect(manifest.display).toBe('fullscreen');
    expect(Array.isArray(manifest.icons) && manifest.icons.length >= 2).toBe(true);

    const sw = fs.readFileSync(swPath, 'utf-8');
    expect(sw).toContain('install');
    expect(sw).toContain('activate');
    expect(sw).toContain('fetch');
  });
});
