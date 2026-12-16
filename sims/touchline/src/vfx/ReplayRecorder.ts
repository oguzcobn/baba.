import { L } from '../i18n';
import * as THREE from 'three';
import { RiggedPlayerHandle } from '../characters/CharacterTypes';
import { IsometricCameraRig } from '../rendering/IsometricCameraRig';
import { ReplayCameraAngle, ReplayDiagnostics } from './VFXTypes';

const TRACKED_BONE_KEYS = [
  'Hips',
  'Spine',
  'Spine1',
  'Head',
  'LeftUpLeg',
  'LeftLeg',
  'RightUpLeg',
  'RightLeg',
  'LeftArm',
  'LeftForeArm',
  'RightArm',
  'RightForeArm',
] as const;

interface PlayerReplaySlot {
  x: number;
  y: number;
  z: number;
  rotY: number;
  boneQuats: Float32Array; // TRACKED_BONE_KEYS.length * 4
}

interface ReplayFrameSlot {
  timeSec: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballQx: number;
  ballQy: number;
  ballQz: number;
  ballQw: number;
  players: PlayerReplaySlot[];
}

/**
 * Zero-allocation ring-buffer ReplayRecorder (last 8.0 seconds at 60 Hz = 480 frames)
 * + cinematic 0.35x slow-motion goal replay playback with multi-angle broadcast framing.
 */
export class ReplayRecorder {
  public readonly maxFrames: number;
  public readonly sampleRateHz: number;
  private readonly playerCount: number;
  private readonly frames: ReplayFrameSlot[];

  private writeCursor = 0;
  private bufferedCount = 0;
  private recording = true;
  private playing = false;

  // Playback state
  private playbackSpeed = 0.35;
  private playbackStartOffset = 0; // index into chronological window [0 .. bufferedCount-1]
  private playbackCursorFloat = 0;
  private playbackEndOffset = 0;
  private activeAngle: ReplayCameraAngle = 'behind_shooter';
  private replayCount = 0;
  private goalSide: -1 | 1 = 1;
  private onCompleteCb: (() => void) | null = null;

  // Saved live state restored cleanly when replay ends
  private readonly savedBallPos = new THREE.Vector3();
  private readonly savedBallQuat = new THREE.Quaternion();
  private readonly savedPlayerPos: THREE.Vector3[] = [];
  private readonly savedPlayerRotY: number[] = [];

  // Minimal broadcast overlay DOM
  private overlayEl: HTMLDivElement | null = null;
  private progressBarEl: HTMLDivElement | null = null;
  private angleLabelEl: HTMLSpanElement | null = null;

  constructor(playerCount: number, durationSec = 8.0, sampleRateHz = 60, container?: HTMLElement) {
    this.playerCount = Math.max(0, playerCount);
    this.sampleRateHz = sampleRateHz;
    this.maxFrames = Math.max(30, Math.round(durationSec * sampleRateHz));

    this.frames = new Array<ReplayFrameSlot>(this.maxFrames);
    for (let i = 0; i < this.maxFrames; i++) {
      const players: PlayerReplaySlot[] = new Array<PlayerReplaySlot>(this.playerCount);
      for (let p = 0; p < this.playerCount; p++) {
        players[p] = {
          x: 0,
          y: 0,
          z: 0,
          rotY: 0,
          boneQuats: new Float32Array(TRACKED_BONE_KEYS.length * 4),
        };
      }
      this.frames[i] = {
        timeSec: 0,
        ballX: 0,
        ballY: 0.11,
        ballZ: 0,
        ballQx: 0,
        ballQy: 0,
        ballQz: 0,
        ballQw: 1,
        players,
      };
    }

    for (let p = 0; p < this.playerCount; p++) {
      this.savedPlayerPos.push(new THREE.Vector3());
      this.savedPlayerRotY.push(0);
    }

    if (container && typeof document !== 'undefined') {
      this.mountOverlay(container);
    }
  }

  private mountOverlay(container: HTMLElement): void {
    const el = document.createElement('div');
    el.setAttribute('data-testid', 'touchline-replay-overlay');
    el.style.cssText =
      'position:absolute;top:62px;right:18px;z-index:26;display:none;flex-direction:column;gap:6px;' +
      'padding:10px 14px;background:rgba(14,16,19,0.82);backdrop-filter:blur(8px);' +
      'border:1px solid rgba(110,231,183,0.45);border-radius:10px;color:#F4F6F8;' +
      'font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;min-width:190px;';

    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;';

    const badge = document.createElement('span');
    badge.style.cssText = 'font-size:12px;font-weight:700;letter-spacing:0.08em;color:#6EE7B7;';
    badge.textContent = `${L('REPLAY', 'TEKRAR')} · 0.35×`;

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.textContent = L('SKIP', 'GEÇ');
    skipBtn.style.cssText =
      'background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.22);color:#F4F6F8;' +
      'border-radius:6px;padding:2px 8px;font-size:11px;font-weight:600;cursor:pointer;';
    skipBtn.addEventListener('click', () => {
      this.stopPlayback();
    });

    topRow.appendChild(badge);
    topRow.appendChild(skipBtn);

    const angleLabel = document.createElement('span');
    angleLabel.style.cssText = 'font-size:11px;color:#9AA4B2;';
    angleLabel.textContent = L('BEHIND SHOOTER', 'ŞUTÇUNUN ARKASINDAN');

    const barTrack = document.createElement('div');
    barTrack.style.cssText =
      'width:100%;height:3px;background:rgba(255,255,255,0.15);border-radius:2px;overflow:hidden;';
    const barFill = document.createElement('div');
    barFill.style.cssText = 'width:0%;height:100%;background:#22C55E;transition:width 0.05s linear;';
    barTrack.appendChild(barFill);

    el.appendChild(topRow);
    el.appendChild(angleLabel);
    el.appendChild(barTrack);
    container.appendChild(el);

    this.overlayEl = el;
    this.progressBarEl = barFill;
    this.angleLabelEl = angleLabel;
  }

  /**
   * Captures one 60 Hz snapshot into the pre-allocated ring buffer (zero heap allocations).
   */
  public recordFrame(
    timeSec: number,
    ballPos: THREE.Vector3,
    ballQuat: THREE.Quaternion,
    players: readonly RiggedPlayerHandle[]
  ): void {
    if (!this.recording || this.playing) return;

    const slot = this.frames[this.writeCursor]!;
    slot.timeSec = timeSec;
    slot.ballX = ballPos.x;
    slot.ballY = ballPos.y;
    slot.ballZ = ballPos.z;
    slot.ballQx = ballQuat.x;
    slot.ballQy = ballQuat.y;
    slot.ballQz = ballQuat.z;
    slot.ballQw = ballQuat.w;

    const count = Math.min(this.playerCount, players.length);
    for (let i = 0; i < count; i++) {
      const p = players[i]!;
      const ps = slot.players[i]!;
      ps.x = p.root.position.x;
      ps.y = p.root.position.y;
      ps.z = p.root.position.z;
      ps.rotY = p.root.rotation.y;

      const bq = ps.boneQuats;
      for (let b = 0; b < TRACKED_BONE_KEYS.length; b++) {
        const key = TRACKED_BONE_KEYS[b]!;
        const bone = p.bones[key];
        const off = b * 4;
        if (bone) {
          bq[off] = bone.quaternion.x;
          bq[off + 1] = bone.quaternion.y;
          bq[off + 2] = bone.quaternion.z;
          bq[off + 3] = bone.quaternion.w;
        } else {
          bq[off] = 0;
          bq[off + 1] = 0;
          bq[off + 2] = 0;
          bq[off + 3] = 1;
        }
      }
    }

    this.writeCursor = (this.writeCursor + 1) % this.maxFrames;
    if (this.bufferedCount < this.maxFrames) {
      this.bufferedCount++;
    }
  }

  /**
   * Starts cinematic 0.35x slow-motion goal replay over the last `windowSec` seconds of buffered footage.
   */
  public startGoalReplay(
    ballMesh: THREE.Object3D | null,
    players: readonly RiggedPlayerHandle[],
    options: {
      windowSec?: number;
      speed?: number;
      goalSide?: -1 | 1;
      onComplete?: () => void;
    } = {}
  ): boolean {
    if (this.bufferedCount < 10) return false;

    if (ballMesh) {
      this.savedBallPos.copy(ballMesh.position);
      this.savedBallQuat.copy(ballMesh.quaternion);
    }
    const count = Math.min(this.playerCount, players.length);
    for (let i = 0; i < count; i++) {
      this.savedPlayerPos[i]!.copy(players[i]!.root.position);
      this.savedPlayerRotY[i] = players[i]!.root.rotation.y;
    }

    const windowFrames = Math.min(
      this.bufferedCount - 1,
      Math.max(12, Math.round((options.windowSec ?? 3.8) * this.sampleRateHz))
    );
    this.playbackEndOffset = this.bufferedCount - 1;
    this.playbackStartOffset = Math.max(0, this.playbackEndOffset - windowFrames);
    this.playbackCursorFloat = this.playbackStartOffset;
    this.playbackSpeed = options.speed ?? 0.35;
    this.goalSide = options.goalSide ?? 1;
    this.activeAngle = 'behind_shooter';
    this.onCompleteCb = options.onComplete ?? null;
    this.playing = true;
    this.replayCount++;

    if (this.overlayEl) {
      this.overlayEl.style.display = 'flex';
    }
    return true;
  }

  private getChronologicalSlot(offset: number): ReplayFrameSlot {
    const oldest =
      this.bufferedCount < this.maxFrames ? 0 : this.writeCursor;
    const idx = (oldest + Math.max(0, Math.min(this.bufferedCount - 1, offset))) % this.maxFrames;
    return this.frames[idx]!;
  }

  /**
   * Advances slow-motion replay playback, applying interpolated ball, player, skeleton, and camera poses.
   */
  public updatePlayback(
    dt: number,
    ballMesh: THREE.Object3D | null,
    players: readonly RiggedPlayerHandle[],
    cameraRig: IsometricCameraRig | null
  ): boolean {
    if (!this.playing) return false;

    const safeDt = Math.max(0, Math.min(0.05, dt));
    this.playbackCursorFloat += safeDt * this.sampleRateHz * this.playbackSpeed;

    if (this.playbackCursorFloat >= this.playbackEndOffset) {
      this.finishPlayback(ballMesh, players, cameraRig);
      return false;
    }

    const i0 = Math.floor(this.playbackCursorFloat);
    const i1 = Math.min(this.playbackEndOffset, i0 + 1);
    const frac = this.playbackCursorFloat - i0;

    const f0 = this.getChronologicalSlot(i0);
    const f1 = this.getChronologicalSlot(i1);

    const bx = THREE.MathUtils.lerp(f0.ballX, f1.ballX, frac);
    const by = THREE.MathUtils.lerp(f0.ballY, f1.ballY, frac);
    const bz = THREE.MathUtils.lerp(f0.ballZ, f1.ballZ, frac);

    if (ballMesh) {
      ballMesh.position.set(bx, by, bz);
      ballMesh.quaternion.set(f0.ballQx, f0.ballQy, f0.ballQz, f0.ballQw);
    }

    const count = Math.min(this.playerCount, players.length);
    for (let i = 0; i < count; i++) {
      const p = players[i]!;
      const p0 = f0.players[i]!;
      const p1 = f1.players[i]!;
      p.root.position.set(
        THREE.MathUtils.lerp(p0.x, p1.x, frac),
        THREE.MathUtils.lerp(p0.y, p1.y, frac),
        THREE.MathUtils.lerp(p0.z, p1.z, frac)
      );
      p.root.rotation.y = p0.rotY;

      const bq = p0.boneQuats;
      for (let b = 0; b < TRACKED_BONE_KEYS.length; b++) {
        const key = TRACKED_BONE_KEYS[b]!;
        const bone = p.bones[key];
        if (!bone) continue;
        const off = b * 4;
        bone.quaternion.set(bq[off]!, bq[off + 1]!, bq[off + 2]!, bq[off + 3]!);
      }
    }

    const span = Math.max(1, this.playbackEndOffset - this.playbackStartOffset);
    const progress = THREE.MathUtils.clamp((this.playbackCursorFloat - this.playbackStartOffset) / span, 0, 1);

    // Switch camera angle mid-replay: behind-shooter strike -> dramatic low-angle net impact
    this.activeAngle = progress < 0.55 ? 'behind_shooter' : 'low_angle';

    if (cameraRig) {
      const targetElevation = this.activeAngle === 'behind_shooter' ? 22 : 16;
      const targetFrustum = this.activeAngle === 'behind_shooter' ? 11.5 : 9.2;
      const targetAzimuth = this.activeAngle === 'behind_shooter' ? (this.goalSide > 0 ? 155 : 25) : (this.goalSide > 0 ? 35 : 145);
      cameraRig.setReplayShot(
        bx,
        Math.max(0.45, by * 0.65),
        bz,
        targetAzimuth,
        targetElevation,
        targetFrustum,
        safeDt
      );
    }

    if (this.progressBarEl) {
      this.progressBarEl.style.width = `${Math.round(progress * 100)}%`;
    }
    if (this.angleLabelEl) {
      this.angleLabelEl.textContent =
        this.activeAngle === 'behind_shooter' ? L('BEHIND SHOOTER', 'ŞUTÇUNUN ARKASINDAN') : L('LOW GOAL-LINE ANGLE', 'KALE ÇİZGİSİNDEN ALÇAK AÇI');
    }

    return true;
  }

  public stopPlayback(
    ballMesh: THREE.Object3D | null = null,
    players: readonly RiggedPlayerHandle[] = [],
    cameraRig: IsometricCameraRig | null = null
  ): void {
    if (!this.playing) return;
    this.finishPlayback(ballMesh, players, cameraRig);
  }

  private finishPlayback(
    ballMesh: THREE.Object3D | null,
    players: readonly RiggedPlayerHandle[],
    cameraRig: IsometricCameraRig | null
  ): void {
    this.playing = false;
    if (this.overlayEl) {
      this.overlayEl.style.display = 'none';
    }

    if (ballMesh) {
      ballMesh.position.copy(this.savedBallPos);
      ballMesh.quaternion.copy(this.savedBallQuat);
    }
    const count = Math.min(this.playerCount, players.length);
    for (let i = 0; i < count; i++) {
      players[i]!.root.position.copy(this.savedPlayerPos[i]!);
      players[i]!.root.rotation.y = this.savedPlayerRotY[i]!;
    }

    if (cameraRig) {
      cameraRig.exitReplayMode();
    }

    const cb = this.onCompleteCb;
    this.onCompleteCb = null;
    if (cb) cb();
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getDiagnostics(): ReplayDiagnostics {
    const span = Math.max(1, this.playbackEndOffset - this.playbackStartOffset);
    const progress = this.playing
      ? THREE.MathUtils.clamp((this.playbackCursorFloat - this.playbackStartOffset) / span, 0, 1)
      : 0;
    return {
      recording: this.recording,
      playing: this.playing,
      bufferedFrames: this.bufferedCount,
      maxFrames: this.maxFrames,
      bufferedSeconds: Number((this.bufferedCount / this.sampleRateHz).toFixed(2)),
      playbackSpeed: this.playbackSpeed,
      playbackProgress: Number(progress.toFixed(3)),
      activeAngle: this.activeAngle,
      replayCount: this.replayCount,
    };
  }

  public dispose(): void {
    this.playing = false;
    this.overlayEl?.remove();
    this.overlayEl = null;
    this.progressBarEl = null;
    this.angleLabelEl = null;
  }
}
