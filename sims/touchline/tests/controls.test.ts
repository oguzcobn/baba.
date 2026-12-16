import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AIMatchDirector } from '../src/ai/AIMatchDirector';
import { DEFAULT_5V5_ROSTER } from '../src/characters/TeamRosterPresets';
import { EventBus, GameEventMap } from '../src/core/EventBus';
import { ContextActionPad } from '../src/controls/ContextActionPad';
import { DesktopInputAdapter } from '../src/controls/DesktopInputAdapter';
import { InputManager } from '../src/controls/InputManager';
import { PlayerControlBridge } from '../src/controls/PlayerControlBridge';
import { VirtualJoystick } from '../src/controls/VirtualJoystick';
import { BallPhysicsEngine } from '../src/physics/BallPhysicsEngine';
import { BALL_RADIUS_M } from '../src/physics/PhysicsConstants';
import { IsometricCameraRig } from '../src/rendering/IsometricCameraRig';
import { DEFAULT_5V5_PITCH } from '../src/rendering/PitchMaterial';

describe('Phase 08 — Mobile Controls & Dynamic Isometric Camera', () => {
  it('VirtualJoystick enforces deadzone, sprint ring, pointer isolation, and adjustable sizes', () => {
    const joy = new VirtualJoystick({ sizePreset: 'medium', deadzone: 0.12, sprintThreshold: 0.88 });
    expect(joy.getRadiusPx()).toBe(60);

    joy.setSizePreset('small');
    expect(joy.getRadiusPx()).toBe(48);
    joy.setSizePreset('large');
    expect(joy.getRadiusPx()).toBe(74);
    joy.setSizePreset('medium');

    // Start touch pointer #1
    expect(joy.handlePointerDown(1, 100, 200)).toBe(true);
    // Second pointer cannot hijack active joystick
    expect(joy.handlePointerDown(2, 140, 200)).toBe(false);

    // Inside deadzone (5px / 60px = 0.083 < 0.12)
    joy.handlePointerMove(1, 105, 200);
    expect(joy.getState().magnitude).toBe(0);
    expect(joy.getState().sprintRingEngaged).toBe(false);

    // Push past sprint threshold (full radius)
    joy.handlePointerMove(1, 170, 200);
    expect(joy.getState().magnitude).toBeCloseTo(1, 3);
    expect(joy.getState().valueX).toBeCloseTo(1, 3);
    expect(joy.getState().sprintRingEngaged).toBe(true);

    // Unrelated pointer up does not drop joystick
    expect(joy.handlePointerUp(2)).toBe(false);
    expect(joy.getState().active).toBe(true);

    expect(joy.handlePointerUp(1)).toBe(true);
    expect(joy.getState().active).toBe(false);
    expect(joy.getState().magnitude).toBe(0);
  });

  it('ContextActionPad supports simultaneous multi-touch, hold-to-charge power, and Attack/Defense switching', () => {
    const pad = new ContextActionPad();
    expect(pad.getMode()).toBe('attack');

    // Hold Sprint (pointer 10) + Hold Shoot (pointer 11) simultaneously
    pad.handleSlotDown('sprint', 10, 1000);
    pad.handleSlotDown('secondary', 11, 1000);
    expect(pad.getActivePointerCount()).toBe(2);
    expect(pad.isSprintHeld()).toBe(true);

    // Mid-charge check at +325 ms (~50% charge)
    const mid = pad.update(1325);
    expect(mid.chargeAction).toBe('shoot');
    expect(mid.chargeRatio).toBeCloseTo(0.5, 2);

    // Release Shoot at +520 ms (long hold -> high power) while Sprint stays held
    expect(pad.handlePointerUp(11, 1520)).toBe(true);
    expect(pad.isSprintHeld()).toBe(true);
    expect(pad.getActivePointerCount()).toBe(1);

    const chargedActions = pad.drainActions();
    expect(chargedActions.length).toBe(1);
    expect(chargedActions[0]!.action).toBe('shoot');
    expect(chargedActions[0]!.isCharged).toBe(true);
    expect(chargedActions[0]!.power).toBeGreaterThan(0.75);

    // Short tap Pass (80 ms -> crisp normal pass)
    pad.handleSlotDown('primary', 12, 2000);
    pad.handlePointerUp(12, 2080);
    const tapActions = pad.drainActions();
    expect(tapActions[0]!.action).toBe('pass');
    expect(tapActions[0]!.isCharged).toBe(false);
    expect(tapActions[0]!.power).toBeCloseTo(0.34, 2);

    // Switch to Defense mode: primary=switch, secondary=slide, tertiary=tackle fire immediately
    pad.setMode('defense');
    pad.handleSlotDown('primary', 13, 3000);
    pad.handleSlotDown('tertiary', 14, 3005);
    const defActions = pad.drainActions();
    expect(defActions.map((a) => a.action)).toEqual(['switch', 'tackle']);
  });

  it('DesktopInputAdapter handles keyboard movement, hold-to-charge shooting, and elevation steps', () => {
    let elevDelta = 0;
    const desk = new DesktopInputAdapter((d) => {
      elevDelta += d;
    });

    desk.handleKeyDown('ArrowUp', 100);
    desk.handleKeyDown('ArrowRight', 100);
    desk.handleKeyDown('KeyE', 100);
    desk.handleKeyDown('KeyD', 100);
    desk.handleKeyDown('BracketRight', 110);

    const mid = desk.sample(425);
    expect(Math.hypot(mid.stickX, mid.stickY)).toBeCloseTo(1, 3);
    expect(mid.sprint).toBe(true);
    expect(mid.chargeAction).toBe('shoot');
    expect(mid.chargeRatio).toBeCloseTo(0.5, 2);
    expect(elevDelta).toBe(2);

    desk.handleKeyUp('KeyD', 550);
    const released = desk.sample(550);
    expect(released.actions.length).toBe(1);
    expect(released.actions[0]!.action).toBe('shoot');
    expect(released.actions[0]!.power).toBeGreaterThan(0.75);

    // Verify S (pass), W (through), A (cross on attack / slide on defense), C (finesse)
    desk.handleKeyDown('KeyS', 600);
    desk.handleKeyUp('KeyS', 680);
    desk.handleKeyDown('KeyW', 700);
    desk.handleKeyUp('KeyW', 780);
    desk.handleKeyDown('KeyA', 800);
    desk.handleKeyUp('KeyA', 900);
    desk.handleKeyDown('KeyC', 920);
    desk.handleKeyUp('KeyC', 1150);
    const atkActions = desk.sample(1160).actions.map((a) => a.action);
    expect(atkActions).toEqual(['pass', 'through', 'cross', 'finesse']);

    desk.setMode('defense');
    desk.handleKeyDown('KeyA', 1200);
    const defActions = desk.sample(1210).actions.map((a) => a.action);
    expect(defActions).toEqual(['slide']);
  });

  it('IsometricCameraRig projects screen stick along 45° azimuth, zooms on attacks, and never snaps rotation', () => {
    const rig = new IsometricCameraRig(844 / 390, { azimuthDeg: 45, elevationDeg: 38, frustumSize: 25 });
    expect(rig.getAzimuthDeg()).toBeCloseTo(45, 3);

    // Screen-up (0, -1) and screen-right (1, 0) must be orthogonal unit vectors on XZ
    const up = rig.screenStickToWorldXZ(0, -1);
    const right = rig.screenStickToWorldXZ(1, 0);
    expect(Math.hypot(up.x, up.z)).toBeCloseTo(1, 4);
    expect(Math.hypot(right.x, right.z)).toBeCloseTo(1, 4);
    expect(up.x * right.x + up.z * right.z).toBeCloseTo(0, 4);

    // Midfield tracking vs. attacking box zoom
    for (let i = 0; i < 60; i++) {
      rig.updateDynamicTracking(
        {
          ballPosition: new THREE.Vector3(0, BALL_RADIUS_M, 0),
          ballVelocity: new THREE.Vector3(0, 0, 0),
          pitchDims: DEFAULT_5V5_PITCH,
        },
        1 / 60
      );
    }
    const midfieldFrustum = rig.getFrustumSize();

    for (let i = 0; i < 120; i++) {
      rig.updateDynamicTracking(
        {
          ballPosition: new THREE.Vector3(17.5, BALL_RADIUS_M, 1.5),
          ballVelocity: new THREE.Vector3(4.0, 0, 0),
          pitchDims: DEFAULT_5V5_PITCH,
        },
        1 / 60
      );
    }
    const attackFrustum = rig.getFrustumSize();

    expect(attackFrustum).toBeLessThan(midfieldFrustum - 2.0);
    expect(rig.getDiagnostics().maxAzimuthDeltaDeg).toBe(0);
  });

  it('PlayerControlBridge delivers <16 ms latency, simultaneous multi-touch, assisted passing, manual switching, and >=90% passing-option visibility', () => {
    const bus = new EventBus<GameEventMap>();
    const rig = new IsometricCameraRig(844 / 390, { azimuthDeg: 45, elevationDeg: 38, frustumSize: 25 });
    const ball = new BallPhysicsEngine(DEFAULT_5V5_PITCH, bus, 'dry_turf');
    const humanIds = new Set<string>();
    const aiDirector = new AIMatchDirector(
      DEFAULT_5V5_ROSTER,
      ball,
      DEFAULT_5V5_PITCH,
      bus,
      { homeDifficulty: 'Pro', awayDifficulty: 'Pro', humanControlledIds: humanIds }
    );
    aiDirector.resetKickoff();

    const input = new InputManager(rig, bus);
    const bridge = new PlayerControlBridge({
      input,
      cameraRig: rig,
      aiDirector,
      ball,
      dims: DEFAULT_5V5_PITCH,
      humanControlledIds: humanIds,
      bus,
    });

    // Place ball right at active player's feet
    const active = bridge.getActivePlayerState()!;
    active.position.set(-2, 0, 0);
    ball.resetBall(new THREE.Vector3(-1.3, BALL_RADIUS_M, 0));

    // Simulate 3-pointer simultaneous multi-touch (joystick + sprint + pass charge)
    let now = 1000;
    input.joystick.handlePointerDown(1, 90, 300);
    input.joystick.handlePointerMove(1, 145, 290);
    input.actionPad.handleSlotDown('sprint', 2, now);
    input.actionPad.handleSlotDown('primary', 3, now);

    const dt = 1 / 60;
    for (let step = 0; step < 30; step++) {
      now += 16.67;
      if (step === 12) {
        // Release pass button -> fires assisted pass with ~0 ms latency
        input.actionPad.handlePointerUp(3, now);
      }
      ball.step(dt / 2);
      ball.step(dt / 2);
      bridge.update(dt, now);
      aiDirector.update(dt, null);
    }

    // Verify ball was launched by human assisted pass
    expect(ball.velocity.length()).toBeGreaterThan(4.0);

    // Test manual switch
    const beforeSwitch = bridge.getActivePlayerId();
    const afterSwitch = bridge.switchPlayer('manual');
    expect(afterSwitch).not.toBe(beforeSwitch);

    const metrics = bridge.getMetrics();
    expect(metrics.maxSimultaneousPointers).toBe(3);
    expect(metrics.maxInputLatencyMs).toBeLessThan(16);
    expect(metrics.passingOptionsVisibleRatio).toBeGreaterThanOrEqual(0.9);
    expect(metrics.manualSwitches).toBe(1);

    bridge.dispose();
  });
});
