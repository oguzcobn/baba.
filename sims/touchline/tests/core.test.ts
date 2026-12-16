import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { EventBus } from '../src/core/EventBus';
import { GameStateMachine } from '../src/core/GameStateMachine';
import { ResourceTracker } from '../src/core/ResourceTracker';
import { GameLoop, LOGIC_DT, PHYSICS_DT } from '../src/core/GameLoop';

describe('Phase 01 — Core Architecture', () => {
  describe('GameLoop fixed-timestep determinism', () => {
    it.each([30, 60, 120])(
      'maintains <= 0.2 ms simulated drift over 5 seconds at %i Hz cadence',
      (hz) => {
        let physicsCount = 0;
        let logicCount = 0;
        let lastAlpha = 0;

        const loop = new GameLoop({
          onPhysicsStep: (dt) => {
            expect(dt).toBeCloseTo(PHYSICS_DT, 10);
            physicsCount++;
          },
          onLogicStep: (dt) => {
            expect(dt).toBeCloseTo(LOGIC_DT, 10);
            logicCount++;
          },
          onRender: (alpha) => {
            expect(alpha).toBeGreaterThanOrEqual(0);
            expect(alpha).toBeLessThanOrEqual(1);
            lastAlpha = alpha;
          },
        });

        const durationSec = 5;
        const frames = hz * durationSec;
        const dt = 1 / hz;

        for (let i = 0; i < frames; i++) {
          loop.advance(dt);
        }

        const metrics = loop.getMetrics();
        const driftMs = Math.abs(metrics.simulatedTime - durationSec) * 1000;

        expect(logicCount).toBe(300);
        expect(physicsCount).toBe(600);
        expect(driftMs).toBeLessThanOrEqual(0.2);
        expect(lastAlpha).toBeGreaterThanOrEqual(0);
      }
    );

    it('clamps extreme frame hitches and halts stepping while paused', () => {
      let logicCount = 0;
      const loop = new GameLoop({
        onPhysicsStep: () => {},
        onLogicStep: () => {
          logicCount++;
        },
        onRender: () => {},
      });

      // 1-second hitch must be clamped to 50 ms (<= 3 logic steps)
      loop.advance(1.0);
      expect(logicCount).toBe(3);

      loop.setPaused(true);
      loop.advance(1 / 60);
      expect(logicCount).toBe(3);
    });
  });

  describe('EventBus lifecycle', () => {
    it('supports on, once, off, and clear without leaking listeners', () => {
      const bus = new EventBus();
      const onSpy = vi.fn();
      const onceSpy = vi.fn();

      const unsub = bus.on('loop:visibility', onSpy);
      bus.once('loop:visibility', onceSpy);
      expect(bus.listenerCount('loop:visibility')).toBe(2);

      bus.emit('loop:visibility', { hidden: true });
      bus.emit('loop:visibility', { hidden: false });

      expect(onSpy).toHaveBeenCalledTimes(2);
      expect(onceSpy).toHaveBeenCalledTimes(1);

      unsub();
      expect(bus.listenerCount('loop:visibility')).toBe(0);
    });
  });

  describe('GameStateMachine transitions', () => {
    it('enforces valid transitions and invokes onExit / onEnter hooks in order', () => {
      const bus = new EventBus();
      const fsm = new GameStateMachine(bus, 'Boot');
      const order: string[] = [];

      fsm.register('Boot', { onExit: (to) => order.push(`exit:Boot->${to}`) });
      fsm.register('Loading', { onEnter: (from) => order.push(`enter:Loading<-${from}`) });

      // Invalid transition Boot -> Match must be rejected
      expect(fsm.transition('Match')).toBe(false);
      expect(fsm.state).toBe('Boot');

      expect(fsm.transition('Loading')).toBe(true);
      expect(fsm.state).toBe('Loading');
      expect(order).toEqual(['exit:Boot->Loading', 'enter:Loading<-Boot']);

      expect(fsm.transition('Match')).toBe(true);
      expect(fsm.transition('Pause')).toBe(true);
      expect(fsm.transition('Replay')).toBe(true);
      expect(fsm.state).toBe('Replay');
    });
  });

  describe('ResourceTracker zero-leak disposal', () => {
    it('disposes all geometries, materials, and textures across 10 scene reload cycles', () => {
      const tracker = new ResourceTracker();

      for (let cycle = 0; cycle < 10; cycle++) {
        const group = new THREE.Group();
        const geo = new THREE.BoxGeometry(1, 1, 1);
        const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
        const mat = new THREE.MeshStandardMaterial({ map: tex });
        const mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);

        const geoDispose = vi.spyOn(geo, 'dispose');
        const matDispose = vi.spyOn(mat, 'dispose');
        const texDispose = vi.spyOn(tex, 'dispose');

        tracker.trackObject(group);
        expect(tracker.getStats()).toEqual({
          geometries: 1,
          materials: 1,
          textures: 1,
          renderTargets: 0,
          other: 0,
          total: 3,
        });

        tracker.disposeAll();
        expect(geoDispose).toHaveBeenCalledTimes(1);
        expect(matDispose).toHaveBeenCalledTimes(1);
        expect(texDispose).toHaveBeenCalledTimes(1);
        expect(tracker.getStats().total).toBe(0);
      }
    });
  });
});
