import * as THREE from 'three';
import { ComponentId, ReplaySpeed, ReplayState } from '../types';
import { VehicleInstance } from '../vehicles/vehicleInstance';

interface Pose7 {
  px: number;
  py: number;
  pz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}

interface VehicleReplaySnapshot {
  pose: Pose7;
  steerRad: number;
  wheelY: [number, number, number, number];
  wheelSpin: [number, number, number, number];
  wheelSteer: [number, number, number, number];
  wheelCamber: [number, number, number, number];
  wheelDetached: [boolean, boolean, boolean, boolean];
  hingeAngles: [ComponentId, number][];
  nodeOffsets: Int16Array;
  airbagsDeployed: boolean;
  airbagScale: number;
  windshieldVisible: boolean;
  sideGlassVisible: boolean;
  detachedPoses: { componentId: ComponentId; pose: Pose7 }[];
}

interface ReplayFrame {
  timeSec: number;
  primary: VehicleReplaySnapshot;
  secondaries: VehicleReplaySnapshot[];
}

const MAX_FRAMES = 2400; // Up to ~40-80s with adaptive 60 Hz collision bursts
const BASE_RECORD_INTERVAL = 1 / 30;
const HIGH_FREQ_RECORD_INTERVAL = 1 / 60;

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();

function captureVehicleSnapshot(v: VehicleInstance): VehicleReplaySnapshot {
  const pt = v.dynamics.body.translation();
  const pr = v.dynamics.body.rotation();

  const wheelY: [number, number, number, number] = [0, 0, 0, 0];
  const wheelSpin: [number, number, number, number] = [0, 0, 0, 0];
  const wheelSteer: [number, number, number, number] = [0, 0, 0, 0];
  const wheelCamber: [number, number, number, number] = [0, 0, 0, 0];
  const wheelDetached: [boolean, boolean, boolean, boolean] = [false, false, false, false];
  for (let i = 0; i < 4; i++) {
    const wVis = v.rig.wheels[i];
    wheelY[i] = wVis.root.position.y;
    wheelSpin[i] = v.dynamics.wheels[i].spinAngle;
    wheelSteer[i] = wVis.root.rotation.y;
    wheelCamber[i] = wVis.root.rotation.z;
    wheelDetached[i] = v.dynamics.wheels[i].detached;
  }

  const hingeAngles: [ComponentId, number][] = [];
  for (const [compId, part] of v.rig.detachables.entries()) {
    if (part.hingeAxis && !part.detached) {
      hingeAngles.push([compId, part.currentHingeAngle]);
    }
  }

  const detachedPoses = v.detachedDebris.map((item) => {
    const dtPos = item.body.translation();
    const dtRot = item.body.rotation();
    return {
      componentId: item.componentId,
      pose: {
        px: dtPos.x,
        py: dtPos.y,
        pz: dtPos.z,
        qx: dtRot.x,
        qy: dtRot.y,
        qz: dtRot.z,
        qw: dtRot.w,
      },
    };
  });

  return {
    pose: {
      px: pt.x,
      py: pt.y,
      pz: pt.z,
      qx: pr.x,
      qy: pr.y,
      qz: pr.z,
      qw: pr.w,
    },
    steerRad: v.dynamics.steerCurrentRad,
    wheelY,
    wheelSpin,
    wheelSteer,
    wheelCamber,
    wheelDetached,
    hingeAngles,
    nodeOffsets: v.deformer.captureNodeOffsets(),
    airbagsDeployed: v.dynamics.airbagsDeployed,
    airbagScale: v.airbagScale,
    windshieldVisible: v.rig.windshieldMesh.visible,
    sideGlassVisible: v.rig.sideGlassMeshes[0]?.visible ?? true,
    detachedPoses,
  };
}

export class ReplayManager {
  private frames: ReplayFrame[] = [];
  private recordAccum = 0;
  private elapsedSec = 0;
  private highFreqWindowSec = 0;

  public isReplaying = false;
  public isPaused = false;
  public playbackSpeed: ReplaySpeed = 1;

  private playbackTimeSec = 0;
  private currentFrameIdx = 0;
  private liveBackup: {
    primary: VehicleReplaySnapshot;
    secondaries: VehicleReplaySnapshot[];
  } | null = null;
  private interpOffsetsScratch: Int16Array | null = null;

  public clear() {
    this.frames.length = 0;
    this.recordAccum = 0;
    this.elapsedSec = 0;
    this.highFreqWindowSec = 0;
    this.isReplaying = false;
    this.isPaused = false;
    this.playbackTimeSec = 0;
    this.currentFrameIdx = 0;
    this.liveBackup = null;
  }

  /**
   * Elevate recording cadence to 60 Hz for 2.2 seconds around real collision events
   * so slow-motion playback (10% / 5% / 1%) captures crisp structural folding.
   */
  public markCollisionEvent() {
    this.highFreqWindowSec = Math.max(this.highFreqWindowSec, 2.2);
  }

  public recordStep(
    dt: number,
    primary: VehicleInstance,
    secondaries: VehicleInstance[]
  ) {
    if (this.isReplaying) return;
    this.elapsedSec += dt;
    if (this.highFreqWindowSec > 0) {
      this.highFreqWindowSec = Math.max(0, this.highFreqWindowSec - dt);
    }

    const interval =
      this.highFreqWindowSec > 0 ? HIGH_FREQ_RECORD_INTERVAL : BASE_RECORD_INTERVAL;
    this.recordAccum += dt;
    if (this.recordAccum < interval) return;
    this.recordAccum = Math.min(this.recordAccum - interval, interval);

    const frame: ReplayFrame = {
      timeSec: this.elapsedSec,
      primary: captureVehicleSnapshot(primary),
      secondaries: secondaries.map((sec) => captureVehicleSnapshot(sec)),
    };

    if (this.frames.length >= MAX_FRAMES) {
      this.frames.shift();
    }
    this.frames.push(frame);
    this.currentFrameIdx = this.frames.length - 1;
    this.playbackTimeSec = frame.timeSec;
  }

  public startReplay(fromFrame?: number) {
    if (this.frames.length < 2) return;
    this.isReplaying = true;
    this.isPaused = false;
    const targetIdx =
      fromFrame !== undefined
        ? THREE.MathUtils.clamp(Math.round(fromFrame), 0, this.frames.length - 1)
        : Math.max(0, this.frames.length - 220); // ~5-7s lookback
    this.currentFrameIdx = targetIdx;
    this.playbackTimeSec = this.frames[targetIdx].timeSec;
  }

  public stopReplay(primary?: VehicleInstance | null, secondaries: VehicleInstance[] = []) {
    if (this.liveBackup && primary) {
      this.applySnapshotDirect(primary, this.liveBackup.primary);
      for (
        let i = 0;
        i < secondaries.length && i < this.liveBackup.secondaries.length;
        i++
      ) {
        this.applySnapshotDirect(secondaries[i], this.liveBackup.secondaries[i]);
      }
    }
    this.liveBackup = null;
    this.isReplaying = false;
    this.isPaused = false;
    if (this.frames.length > 0) {
      this.currentFrameIdx = this.frames.length - 1;
      this.playbackTimeSec = this.frames[this.currentFrameIdx].timeSec;
    }
  }

  public setPaused(paused: boolean) {
    this.isPaused = paused;
  }

  public setPlaybackSpeed(speed: ReplaySpeed) {
    this.playbackSpeed = speed;
  }

  public scrubToFrame(frameIdx: number) {
    if (this.frames.length === 0) return;
    this.isReplaying = true;
    this.currentFrameIdx = THREE.MathUtils.clamp(Math.round(frameIdx), 0, this.frames.length - 1);
    this.playbackTimeSec = this.frames[this.currentFrameIdx].timeSec;
  }

  public stepFrame(deltaFrames: number) {
    if (this.frames.length === 0) return;
    this.isReplaying = true;
    this.isPaused = true;
    this.currentFrameIdx = THREE.MathUtils.clamp(
      this.currentFrameIdx + deltaFrames,
      0,
      this.frames.length - 1
    );
    this.playbackTimeSec = this.frames[this.currentFrameIdx].timeSec;
  }

  public applyReplayFrame(
    dt: number,
    primary: VehicleInstance,
    secondaries: VehicleInstance[]
  ) {
    if (!this.isReplaying || this.frames.length === 0) return;

    // Capture pristine live visual state before mutating meshes for replay playback
    if (!this.liveBackup) {
      this.liveBackup = {
        primary: captureVehicleSnapshot(primary),
        secondaries: secondaries.map((s) => captureVehicleSnapshot(s)),
      };
    }

    const firstTime = this.frames[0].timeSec;
    const lastTime = this.frames[this.frames.length - 1].timeSec;

    if (!this.isPaused) {
      this.playbackTimeSec += dt * this.playbackSpeed;
      if (this.playbackTimeSec >= lastTime) {
        this.playbackTimeSec = lastTime;
        this.isPaused = true;
      }
    }
    this.playbackTimeSec = THREE.MathUtils.clamp(this.playbackTimeSec, firstTime, lastTime);

    // Binary search for bracketing frames [idxA, idxB]
    let lo = 0;
    let hi = this.frames.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.frames[mid].timeSec <= this.playbackTimeSec) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    const idxA = lo;
    const idxB = Math.min(this.frames.length - 1, idxA + 1);
    this.currentFrameIdx = idxA;

    const fA = this.frames[idxA];
    const fB = this.frames[idxB];
    const span = fB.timeSec - fA.timeSec;
    const alpha =
      span > 1e-5 ? THREE.MathUtils.clamp((this.playbackTimeSec - fA.timeSec) / span, 0, 1) : 0;

    this.applyInterpolatedSnapshot(primary, fA.primary, fB.primary, alpha);
    for (
      let i = 0;
      i < secondaries.length && i < fA.secondaries.length;
      i++
    ) {
      const snapA = fA.secondaries[i];
      const snapB = fB.secondaries[i] ?? snapA;
      this.applyInterpolatedSnapshot(secondaries[i], snapA, snapB, alpha);
    }
  }

  private applySnapshotDirect(v: VehicleInstance, s: VehicleReplaySnapshot) {
    this.applyInterpolatedSnapshot(v, s, s, 0);
  }

  private applyInterpolatedSnapshot(
    v: VehicleInstance,
    a: VehicleReplaySnapshot,
    b: VehicleReplaySnapshot,
    alpha: number
  ) {
    // 1. Interpolated chassis rigid pose
    v.rig.root.position.set(
      THREE.MathUtils.lerp(a.pose.px, b.pose.px, alpha),
      THREE.MathUtils.lerp(a.pose.py, b.pose.py, alpha),
      THREE.MathUtils.lerp(a.pose.pz, b.pose.pz, alpha)
    );
    _qA.set(a.pose.qx, a.pose.qy, a.pose.qz, a.pose.qw);
    _qB.set(b.pose.qx, b.pose.qy, b.pose.qz, b.pose.qw);
    _qOut.slerpQuaternions(_qA, _qB, alpha);
    v.rig.root.quaternion.copy(_qOut);

    // 2. Wheels, suspension travel, Ackermann steering & camber
    const steer = THREE.MathUtils.lerp(a.steerRad, b.steerRad, alpha);
    v.rig.steeringWheelGroup.rotation.z = steer * 3.8;
    for (let i = 0; i < 4; i++) {
      const wVis = v.rig.wheels[i];
      if (!a.wheelDetached[i]) {
        wVis.root.visible = true;
        wVis.root.position.y = THREE.MathUtils.lerp(a.wheelY[i], b.wheelY[i], alpha);
        wVis.spinGroup.rotation.x = THREE.MathUtils.lerp(a.wheelSpin[i], b.wheelSpin[i], alpha);
        wVis.root.rotation.y = THREE.MathUtils.lerp(a.wheelSteer[i], b.wheelSteer[i], alpha);
        wVis.root.rotation.z = THREE.MathUtils.lerp(
          a.wheelCamber[i],
          b.wheelCamber[i],
          alpha
        );
      } else {
        wVis.root.visible = false;
      }
    }

    // 3. Hinged doors / hood / trunk articulation
    for (let i = 0; i < a.hingeAngles.length; i++) {
      const [compId, angA] = a.hingeAngles[i];
      const part = v.rig.detachables.get(compId);
      if (!part || !part.hingeAxis || part.detached) continue;
      const bEntry = b.hingeAngles.find(([id]) => id === compId);
      const angB = bEntry ? bEntry[1] : angA;
      const ang = THREE.MathUtils.lerp(angA, angB, alpha);
      part.currentHingeAngle = ang;
      if (part.hingeAxis === 'x') part.group.rotation.x = part.restRot.x + ang;
      else part.group.rotation.y = part.restRot.y + ang;
    }

    // 4. Interpolated XPBD soft-body vertex deformation (silky-smooth even at 1% slow-mo)
    const len = a.nodeOffsets.length;
    if (alpha <= 0.001 || b.nodeOffsets.length !== len) {
      v.deformer.applyNodeOffsets(a.nodeOffsets);
    } else if (alpha >= 0.999) {
      v.deformer.applyNodeOffsets(b.nodeOffsets);
    } else {
      if (!this.interpOffsetsScratch || this.interpOffsetsScratch.length !== len) {
        this.interpOffsetsScratch = new Int16Array(len);
      }
      const scratch = this.interpOffsetsScratch;
      const srcA = a.nodeOffsets;
      const srcB = b.nodeOffsets;
      for (let i = 0; i < len; i++) {
        scratch[i] = Math.round(srcA[i] + (srcB[i] - srcA[i]) * alpha);
      }
      v.deformer.applyNodeOffsets(scratch);
    }

    // 5. Glass & progressive airbags
    v.rig.windshieldMesh.visible = a.windshieldVisible;
    for (const sw of v.rig.sideGlassMeshes) {
      sw.visible = a.sideGlassVisible;
    }
    const deployed = a.airbagsDeployed || (alpha > 0.5 && b.airbagsDeployed);
    v.rig.airbagDriverMesh.visible = deployed;
    v.rig.airbagPassengerMesh.visible = deployed;
    if (deployed) {
      const s = Math.max(0.05, THREE.MathUtils.lerp(a.airbagScale, b.airbagScale, alpha));
      v.rig.airbagDriverMesh.scale.set(s, s * 0.92, s * 0.72);
      v.rig.airbagPassengerMesh.scale.set(s, s * 0.95, s * 0.78);
    }

    // 6. Interpolated detached debris poses
    for (const dItem of v.detachedDebris) {
      const recA = a.detachedPoses.find((p) => p.componentId === dItem.componentId);
      if (recA) {
        const recB = b.detachedPoses.find((p) => p.componentId === dItem.componentId) ?? recA;
        dItem.mesh.visible = true;
        dItem.mesh.position.set(
          THREE.MathUtils.lerp(recA.pose.px, recB.pose.px, alpha),
          THREE.MathUtils.lerp(recA.pose.py, recB.pose.py, alpha),
          THREE.MathUtils.lerp(recA.pose.pz, recB.pose.pz, alpha)
        );
        _qA.set(recA.pose.qx, recA.pose.qy, recA.pose.qz, recA.pose.qw);
        _qB.set(recB.pose.qx, recB.pose.qy, recB.pose.qz, recB.pose.qw);
        _qOut.slerpQuaternions(_qA, _qB, alpha);
        dItem.mesh.quaternion.copy(_qOut);
      } else {
        dItem.mesh.visible = false;
      }
    }
  }

  public getState(): ReplayState {
    const total = this.frames.length;
    const durationSec =
      total >= 2
        ? Number((this.frames[total - 1].timeSec - this.frames[0].timeSec).toFixed(1))
        : 0;
    return {
      isReplaying: this.isReplaying,
      isPaused: this.isPaused,
      playbackSpeed: this.playbackSpeed,
      currentFrame: Math.min(this.currentFrameIdx, Math.max(0, total - 1)),
      totalFrames: total,
      durationSec,
    };
  }
}
