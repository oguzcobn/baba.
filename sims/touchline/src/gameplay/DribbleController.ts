import * as THREE from 'three';
import { EventBus, GameEventMap } from '../core/EventBus';
import { BallPhysicsEngine } from '../physics/BallPhysicsEngine';
import { BALL_MASS_KG, BALL_RADIUS_M } from '../physics/PhysicsConstants';
import { DribbleTouchEvent, PlayerKinematicState } from './GameplayTypes';

const _fwd = new THREE.Vector3();
const _targetBallPos = new THREE.Vector3();
const _desiredBallVel = new THREE.Vector3();
const _impulse = new THREE.Vector3();
const _spin = new THREE.Vector3();

/**
 * Touch-based physical dribbling controller.
 * The ball is NEVER magnetically glued to a player's feet: instead, the controller schedules
 * discrete, cadence-spaced foot impulses scaled by player speed, turn sharpness, and dribbling
 * rating, plus first-touch trapping when receiving a fast pass.
 */
export class DribbleController {
  private readonly bus: EventBus<GameEventMap> | null;
  private carrierId: string | null = null;
  private lastTouchPlayerId: string | null = null;
  private touchCooldownByPlayer = new Map<string, number>();
  private recentTouches: DribbleTouchEvent[] = [];

  constructor(bus: EventBus<GameEventMap> | null = null) {
    this.bus = bus;
  }

  public getCarrierId(): string | null {
    return this.carrierId;
  }

  public getLastTouchPlayerId(): string | null {
    return this.lastTouchPlayerId;
  }

  public clearPossession(cooldownSec = 0.28, playerId?: string): void {
    const id = playerId ?? this.carrierId;
    if (id) {
      this.touchCooldownByPlayer.set(id, Math.max(this.touchCooldownByPlayer.get(id) ?? 0, cooldownSec));
    }
    if (!playerId || this.carrierId === playerId) {
      this.carrierId = null;
    }
  }

  public getRecentTouches(): readonly DribbleTouchEvent[] {
    return this.recentTouches;
  }

  /**
   * Evaluates possession and executes discrete physical dribble touches for all players.
   */
  public step(
    players: readonly PlayerKinematicState[],
    ball: BallPhysicsEngine,
    dt: number
  ): DribbleTouchEvent | null {
    // Decrement per-player touch cooldowns
    for (const [id, cd] of this.touchCooldownByPlayer.entries()) {
      const next = cd - dt;
      if (next <= 0) this.touchCooldownByPlayer.delete(id);
      else this.touchCooldownByPlayer.set(id, next);
    }

    // Reset possession flags before updating
    for (const p of players) {
      p.hasPossession = false;
    }

    // Ball must be within playable foot height (< 0.85 m) to dribble/trap with feet
    if (ball.position.y > 0.85) {
      this.carrierId = null;
      return null;
    }

    // Find closest eligible player within foot reach
    let closest: PlayerKinematicState | null = null;
    let closestDist = Infinity;
    for (const p of players) {
      if (p.actionLock === 'fall' || p.actionLock === 'recover' || p.actionLock === 'tacklingSlide') {
        continue;
      }
      const dx = ball.position.x - p.position.x;
      const dz = ball.position.z - p.position.z;
      const dist = Math.hypot(dx, dz);
      const reach = p.id === this.carrierId ? 1.35 : 0.92;
      if (dist < reach && dist < closestDist) {
        closestDist = dist;
        closest = p;
      }
    }

    if (!closest) {
      this.carrierId = null;
      return null;
    }

    const cooldown = this.touchCooldownByPlayer.get(closest.id) ?? 0;
    const isNewCarrier = this.carrierId !== closest.id;
    this.carrierId = closest.id;
    closest.hasPossession = true;

    if (cooldown > 0) {
      return null;
    }

    const playerSpeed = Math.hypot(closest.velocity.x, closest.velocity.z);
    const dribblingNorm = THREE.MathUtils.clamp(closest.spec.attributes.dribbling / 99, 0.3, 1.0);

    _fwd.set(Math.sin(closest.facingYawRad), 0, Math.cos(closest.facingYawRad));

    // Decide touch type: first-touch trap vs close-control dribble vs sprint knock-on
    const relVx = ball.velocity.x - closest.velocity.x;
    const relVz = ball.velocity.z - closest.velocity.z;
    const relSpeed = Math.hypot(relVx, relVz);

    let touchType: DribbleTouchEvent['touchType'];
    let touchDistanceM: number;
    let nextTouchIntervalSec: number;

    if (isNewCarrier && relSpeed > 6.5) {
      // Cushioning first touch: higher dribbling absorbs more incoming speed
      touchType = 'first_touch_trap';
      touchDistanceM = THREE.MathUtils.lerp(1.15, 0.58, dribblingNorm);
      nextTouchIntervalSec = 0.24;
    } else if (closest.isSprinting && Math.abs(closest.yawRateRadPerSec) < 1.8) {
      // Sprint knock-on pushes ball further into space ahead
      touchType = 'sprint_knock_on';
      touchDistanceM = THREE.MathUtils.lerp(1.85, 1.35, dribblingNorm);
      nextTouchIntervalSec = THREE.MathUtils.lerp(0.36, 0.28, dribblingNorm);
    } else {
      // Close-control rhythmic touch (tighter on turns and when shielding)
      touchType = 'close_control';
      const baseClose = closest.isShielding ? 0.50 : 0.62;
      touchDistanceM = THREE.MathUtils.lerp(baseClose + 0.16, baseClose, dribblingNorm);
      nextTouchIntervalSec = THREE.MathUtils.lerp(0.28, 0.20, dribblingNorm);
    }

    // Target spot slightly ahead of player's feet along facing direction
    _targetBallPos.set(
      closest.position.x + _fwd.x * touchDistanceM,
      BALL_RADIUS_M,
      closest.position.z + _fwd.z * touchDistanceM
    );

    // Compute physical ball velocity needed to glide naturally into that touch window
    const leadTime = nextTouchIntervalSec * 0.92;
    const dx = _targetBallPos.x - ball.position.x;
    const dz = _targetBallPos.z - ball.position.z;

    if (touchType === 'first_touch_trap') {
      // Cushion incoming velocity toward player's stride + slight forward touch
      const cushion = THREE.MathUtils.lerp(0.32, 0.14, dribblingNorm);
      _desiredBallVel.set(
        closest.velocity.x + _fwd.x * (1.2 + playerSpeed * 0.18) + ball.velocity.x * cushion,
        Math.min(0.45, Math.abs(ball.velocity.y) * 0.12),
        closest.velocity.z + _fwd.z * (1.2 + playerSpeed * 0.18) + ball.velocity.z * cushion
      );
    } else {
      const carrySpeed = Math.max(playerSpeed * (touchType === 'sprint_knock_on' ? 1.26 : 1.08), 1.4);
      _desiredBallVel.set(
        _fwd.x * carrySpeed + (dx / Math.max(0.18, leadTime)) * 0.45,
        0,
        _fwd.z * carrySpeed + (dz / Math.max(0.18, leadTime)) * 0.45
      );
      // Cap touch impulse speed so dribbling never looks like a cannon shot
      const desiredMag = Math.hypot(_desiredBallVel.x, _desiredBallVel.z);
      const maxTouchSpeed = touchType === 'sprint_knock_on' ? 11.2 : 7.8;
      if (desiredMag > maxTouchSpeed) {
        const s = maxTouchSpeed / desiredMag;
        _desiredBallVel.x *= s;
        _desiredBallVel.z *= s;
      }
    }

    // Apply physical impulse J = m * (v_desired - v_current)
    _impulse.set(
      (_desiredBallVel.x - ball.velocity.x) * BALL_MASS_KG,
      (_desiredBallVel.y - ball.velocity.y) * BALL_MASS_KG,
      (_desiredBallVel.z - ball.velocity.z) * BALL_MASS_KG
    );

    // Natural topspin from boot push
    _spin.set(
      _desiredBallVel.z / BALL_RADIUS_M * 0.35,
      closest.yawRateRadPerSec * 0.8,
      -_desiredBallVel.x / BALL_RADIUS_M * 0.35
    );

    ball.applyImpulse(_impulse, _spin);
    this.touchCooldownByPlayer.set(closest.id, nextTouchIntervalSec);
    this.lastTouchPlayerId = closest.id;

    const event: DribbleTouchEvent = {
      playerId: closest.id,
      touchType,
      ballSpeedMps: Math.hypot(ball.velocity.x, ball.velocity.z),
      touchDistanceM,
    };
    this.recentTouches.push(event);
    if (this.recentTouches.length > 32) this.recentTouches.shift();

    this.bus?.emit('gameplay:touch', event);
    return event;
  }
}
