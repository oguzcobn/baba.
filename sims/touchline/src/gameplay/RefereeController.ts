import * as THREE from 'three';
import { AnimationController } from '../animation/AnimationController';
import { getSharedFootballClipLibrary } from '../animation/FootballClipLibrary';
import { CharacterSpec, RiggedPlayerHandle, TeamKitConfig } from '../characters/CharacterTypes';
import { RiggedPlayerFactory } from '../characters/RiggedPlayerFactory';
import { EventBus, GameEventMap } from '../core/EventBus';
import { ResourceTracker } from '../core/ResourceTracker';
import { PlayerKinematicState } from './GameplayTypes';
import { MatchFormat } from './MatchTypes';
import { PitchDimensions } from '../rendering/PitchMaterial';
import { pointToSegmentDistXZ } from '../ai/PassingLaneEvaluator';

export type RefereeSignal = 'none' | 'whistle' | 'advantage' | 'point_home' | 'point_away' | 'card_yellow';

export const REFEREE_KIT: TeamKitConfig = {
  teamName: 'MATCH OFFICIALS',
  shortCode: 'REF',
  pattern: 'solid',
  primaryColor: '#181C24',
  secondaryColor: '#FACC15',
  accentColor: '#FACC15',
  shortsColor: '#111419',
  socksColor: '#181C24',
  numberColor: '#FACC15',
  crestColor: '#FACC15',
};

export function createRefereeSpec(id = 'referee_main', spawn: [number, number, number] = [0, 0, -9]): CharacterSpec {
  return {
    id,
    name: 'M. Kovacs (REF)',
    number: 0,
    teamId: 'home', // Visual handle only; never registered in team movement/AI lists
    role: 'MID',
    kit: REFEREE_KIT,
    appearance: {
      heightMeters: 1.81,
      weightKg: 76,
      bodyType: 'athletic',
      faceStructure: 'sharp',
      skinTone: '#D4A17E',
      hairStyle: 'crop',
      hairColor: '#2B2520',
      bootPrimaryColor: '#111419',
      bootAccentColor: '#FACC15',
    },
    attributes: {
      pace: 82,
      agility: 84,
      strength: 72,
      balance: 85,
      stamina: 92,
      dribbling: 40,
      passing: 40,
      shooting: 30,
      defending: 40,
      goalkeeping: 10,
    },
    spawnPosition: spawn,
    facingYawRad: 0,
  };
}

/**
 * Animated on-pitch referee (and optional touchline assistant referees for 7v7/11v11):
 * - Maintains a 7–13 m diagonal standoff from the ball
 * - Actively steers away from the active ball-to-nearest-teammate passing lane
 * - Drives skeletal locomotion + whistle/signal upper-body poses cleanly
 * - Works both in headless Vitest tests (no WebGL handles) and live Three.js scenes
 */
export class RefereeController {
  public readonly position = new THREE.Vector3(0, 0, -9.5);
  public readonly velocity = new THREE.Vector3();
  public facingYawRad = 0;

  private readonly dims: PitchDimensions;
  private readonly format: MatchFormat;
  private readonly mainHandle: RiggedPlayerHandle | null;
  private readonly mainAnim: AnimationController | null;
  private readonly assistantHandles: RiggedPlayerHandle[] = [];
  private readonly assistantAnims: AnimationController[] = [];
  private readonly assistantPositions: THREE.Vector3[] = [];

  private activeSignal: RefereeSignal = 'none';
  private signalTimerSec = 0;
  private lastLaneClearanceM = 10;

  constructor(
    dims: PitchDimensions,
    format: MatchFormat = '5v5',
    factory: RiggedPlayerFactory | null = null,
    scene: THREE.Scene | null = null,
    tracker: ResourceTracker | null = null,
    bus: EventBus<GameEventMap> | null = null
  ) {
    this.dims = dims;
    this.format = format;

    const halfW = dims.playWidth * 0.5;
    this.position.set(0, 0, -Math.min(9.5, halfW * 0.65));

    if (factory && scene && tracker && bus) {
      const clipLibrary = getSharedFootballClipLibrary();
      const refSpec = createRefereeSpec('referee_main', [this.position.x, 0, this.position.z]);
      this.mainHandle = factory.createPlayer(refSpec, tracker, 1, 901);
      scene.add(this.mainHandle.root);
      this.mainAnim = new AnimationController(this.mainHandle, bus, clipLibrary);
      this.mainAnim.setUpdateIntervalFrames(2);

      // Spawn 2 assistant referees on opposite touchlines for 7v7 and 11v11 formats
      if (format === '7v7' || format === '11v11') {
        const halfL = dims.playLength * 0.5;
        const spawns: Array<[number, number, number]> = [
          [-halfL * 0.45, 0, -(halfW + 1.15)],
          [halfL * 0.45, 0, halfW + 1.15],
        ];
        for (let i = 0; i < spawns.length; i++) {
          const aSpec = createRefereeSpec(`referee_asst_${i + 1}`, spawns[i]!);
          const aHandle = factory.createPlayer(aSpec, tracker, 1, 902 + i);
          scene.add(aHandle.root);
          const aAnim = new AnimationController(aHandle, bus, clipLibrary);
          aAnim.setUpdateIntervalFrames(2);
          this.assistantHandles.push(aHandle);
          this.assistantAnims.push(aAnim);
          this.assistantPositions.push(new THREE.Vector3(...spawns[i]!));
        }
      }
    } else {
      this.mainHandle = null;
      this.mainAnim = null;
    }
  }

  public triggerSignal(signal: RefereeSignal, durationSec = 1.1): void {
    this.activeSignal = signal;
    this.signalTimerSec = durationSec;
  }

  public getActiveSignal(): RefereeSignal {
    return this.activeSignal;
  }

  public getLastPassingLaneClearanceM(): number {
    return this.lastLaneClearanceM;
  }

  public getAssistantCount(): number {
    return this.format === '5v5' ? 0 : 2;
  }

  public resetForKickoff(): void {
    const halfW = this.dims.playWidth * 0.5;
    this.position.set(0, 0, -Math.min(8.5, halfW * 0.58));
    this.velocity.set(0, 0, 0);
    this.facingYawRad = 0;
    this.syncVisuals(0.016, new THREE.Vector3(0, 0.11, 0));
  }

  /**
   * Updates referee diagonal positioning, passing-lane avoidance, and whistle/signal animations.
   */
  public update(
    dt: number,
    ballPos: THREE.Vector3,
    allPlayers: readonly PlayerKinematicState[],
    carrierId: string | null
  ): void {
    if (this.signalTimerSec > 0) {
      this.signalTimerSec = Math.max(0, this.signalTimerSec - dt);
      if (this.signalTimerSec === 0) {
        this.activeSignal = 'none';
      }
    }

    const halfL = this.dims.playLength * 0.5;
    const halfW = this.dims.playWidth * 0.5;

    // 1. Base diagonal target: offset 8.5 m behind/sideways of play on the open wing
    const sideSign = ballPos.z >= 0 ? -1 : 1;
    let targetX = THREE.MathUtils.clamp(ballPos.x * 0.72 - Math.sign(ballPos.x || 1) * 4.2, -halfL + 4.5, halfL - 4.5);
    let targetZ = THREE.MathUtils.clamp(ballPos.z + sideSign * 8.2, -halfW + 2.2, halfW - 2.2);

    // 2. Keep minimum 6.8 m clearance from ball so referee never collides with carrier
    const dxBall = targetX - ballPos.x;
    const dzBall = targetZ - ballPos.z;
    const distBall = Math.hypot(dxBall, dzBall);
    if (distBall < 6.8) {
      const nx = distBall > 0.01 ? dxBall / distBall : 0;
      const nz = distBall > 0.01 ? dzBall / distBall : sideSign;
      targetX = THREE.MathUtils.clamp(ballPos.x + nx * 7.8, -halfL + 3.5, halfL - 3.5);
      targetZ = THREE.MathUtils.clamp(ballPos.z + nz * 7.8, -halfW + 2.0, halfW - 2.0);
    }

    // 3. Actively steer away from the active ball-to-nearest-teammate passing lane
    let minClearance = 20;
    const carrier = carrierId ? allPlayers.find((p) => p.id === carrierId) : null;
    if (carrier) {
      for (const mate of allPlayers) {
        if (mate.spec.teamId !== carrier.spec.teamId || mate.id === carrier.id) continue;
        const seg = pointToSegmentDistXZ(
          this.position.x,
          this.position.z,
          carrier.position.x,
          carrier.position.z,
          mate.position.x,
          mate.position.z
        );
        if (seg.t > 0.05 && seg.t < 0.95) {
          minClearance = Math.min(minClearance, seg.dist);
          if (seg.dist < 3.4) {
            // Push perpendicular to the passing lane
            const lx = mate.position.x - carrier.position.x;
            const lz = mate.position.z - carrier.position.z;
            const len = Math.hypot(lx, lz) || 1;
            const px = -lz / len;
            const pz = lx / len;
            const sign = (this.position.x - carrier.position.x) * px + (this.position.z - carrier.position.z) * pz >= 0 ? 1 : -1;
            targetX = THREE.MathUtils.clamp(targetX + px * sign * 3.8, -halfL + 3.0, halfL - 3.0);
            targetZ = THREE.MathUtils.clamp(targetZ + pz * sign * 3.8, -halfW + 1.8, halfW - 1.8);
          }
        }
      }
    }
    this.lastLaneClearanceM = minClearance;

    // 4. Smooth acceleration-limited steering
    const toX = targetX - this.position.x;
    const toZ = targetZ - this.position.z;
    const dist = Math.hypot(toX, toZ);
    const maxSpeed = dist > 8 ? 5.6 : dist > 3 ? 3.8 : 2.1;
    const desiredVx = dist > 0.35 ? (toX / dist) * maxSpeed : 0;
    const desiredVz = dist > 0.35 ? (toZ / dist) * maxSpeed : 0;

    const blend = Math.min(1, dt * 4.5);
    this.velocity.x += (desiredVx - this.velocity.x) * blend;
    this.velocity.z += (desiredVz - this.velocity.z) * blend;
    this.position.x = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -halfL + 2, halfL - 2);
    this.position.z = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, -halfW + 1.4, halfW - 1.4);

    // Always face the ball when jogging/standing
    const lookX = ballPos.x - this.position.x;
    const lookZ = ballPos.z - this.position.z;
    if (Math.hypot(lookX, lookZ) > 0.2) {
      const targetYaw = Math.atan2(lookX, lookZ);
      let diff = targetYaw - this.facingYawRad;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYawRad += diff * Math.min(1, dt * 8);
    }

    // Update optional touchline assistant referees
    for (let i = 0; i < this.assistantPositions.length; i++) {
      const ap = this.assistantPositions[i]!;
      const minX = i === 0 ? -halfL + 1.5 : 0;
      const maxX = i === 0 ? 0 : halfL - 1.5;
      const goalX = THREE.MathUtils.clamp(ballPos.x, minX, maxX);
      ap.x += (goalX - ap.x) * Math.min(1, dt * 4.2);
    }

    this.syncVisuals(dt, ballPos);
  }

  private syncVisuals(dt: number, ballPos: THREE.Vector3): void {
    if (this.mainHandle && this.mainAnim) {
      this.mainHandle.root.position.copy(this.position);
      this.mainHandle.root.rotation.y = this.facingYawRad;

      const upper = this.activeSignal !== 'none' ? 'callForPass' : 'none';
      this.mainAnim.setUpperBodyLayer(upper);
      this.mainAnim.update(dt, {
        velocityX: this.velocity.x,
        velocityZ: this.velocity.z,
        facingYawRad: this.facingYawRad,
        forwardAccel: 0,
        yawRateRadPerSec: 0,
        isDribbling: false,
        isSprinting: Math.hypot(this.velocity.x, this.velocity.z) > 4.8,
        ballWorldPos: ballPos,
      });

      // Raise right arm clearly for whistle / card / advantage signals
      if (this.activeSignal !== 'none') {
        const b = this.mainHandle.bones;
        if (this.activeSignal === 'whistle') {
          b.RightArm.rotation.x = -1.15;
          b.RightForeArm.rotation.x = -1.35;
        } else if (this.activeSignal === 'card_yellow') {
          b.RightArm.rotation.x = -2.45;
          b.RightForeArm.rotation.x = -0.15;
        } else if (this.activeSignal === 'advantage') {
          b.LeftArm.rotation.x = -1.35;
          b.RightArm.rotation.x = -1.35;
        } else {
          b.RightArm.rotation.x = -1.35;
          b.RightArm.rotation.z = this.activeSignal === 'point_home' ? -0.45 : 0.45;
        }
      }
    }

    for (let i = 0; i < this.assistantHandles.length; i++) {
      const ah = this.assistantHandles[i]!;
      const aa = this.assistantAnims[i]!;
      const ap = this.assistantPositions[i]!;
      ah.root.position.copy(ap);
      ah.root.rotation.y = i === 0 ? 0 : Math.PI;
      aa.update(dt, {
        velocityX: 0,
        velocityZ: 0,
        facingYawRad: ah.root.rotation.y,
        forwardAccel: 0,
        yawRateRadPerSec: 0,
        isDribbling: false,
        isSprinting: false,
        ballWorldPos: ballPos,
      });
    }
  }

  public dispose(): void {
    this.mainAnim?.dispose();
    for (const aa of this.assistantAnims) aa.dispose();
  }
}
