import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Aircraft } from '../physics/aircraft';

export type CamMode = 'cockpit' | 'chase' | 'orbit' | 'wing' | 'gear' | 'flyby' | 'tower' | 'free' | 'weapon' | 'photo';
export const CAM_ORDER: CamMode[] = ['cockpit', 'chase', 'orbit', 'wing', 'gear', 'flyby', 'tower', 'free'];

/** Everything the camera needs, in render space. */
export interface CamTarget { pos: Vector3; quat: Quaternion; vel: Vector3; ac: Aircraft; eyeLocal: Vector3 }

/**
 * Inertial, cinematic camera rig. All modes are smoothed with critically-damped springs so
 * transitions never snap; shake is layered on top and kept subtle.
 */
export class CameraRig {
  mode: CamMode = 'chase';
  readonly cam: PerspectiveCamera;
  fov = 62;
  cockpitFov = 72;
  // orbit / look state
  yaw = 0; pitch = 0.12; dist = 24;
  lookYaw = 0; lookPitch = 0;
  private smoothPos = new Vector3();
  private smoothQuat = new Quaternion();
  private chaseVel = new Vector3();
  private flybyPoint = new Vector3();
  private flybyTimer = 0;
  freePos = new Vector3();
  freeYaw = 0; freePitch = 0;
  towerPos = new Vector3(260, 75, -160);
  shake = 0; // 0..1
  private t = 0;
  private initialised = false;
  eyeOffset = new Vector3(); // adjustable pilot viewpoint
  private tmp = new Vector3(); private tmp2 = new Vector3(); private q = new Quaternion();

  constructor(aspect: number) {
    this.cam = new PerspectiveCamera(this.fov, aspect, 0.05, 160000);
  }

  setMode(m: CamMode, tgt?: CamTarget): void {
    this.mode = m;
    if (m === 'flyby' && tgt) this.placeFlyby(tgt);
    if (m === 'free' && tgt) { this.freePos.copy(this.cam.position); this.freeYaw = Math.atan2(-tgt.vel.x, -tgt.vel.z); this.freePitch = 0; }
    this.lookYaw = this.lookPitch = 0;
  }

  next(tgt: CamTarget): void { const i = CAM_ORDER.indexOf(this.mode as CamMode); this.setMode(CAM_ORDER[(i + 1) % CAM_ORDER.length], tgt); }

  private placeFlyby(t: CamTarget): void {
    const v = this.tmp.copy(t.vel);
    if (v.lengthSq() < 1) v.set(0, 0, -1); else v.normalize();
    const side = this.tmp2.set(-v.z, 0, v.x).normalize();
    this.flybyPoint.copy(t.pos).addScaledVector(v, Math.max(250, t.vel.length() * 3.2)).addScaledVector(side, 35).add(new Vector3(0, -6, 0));
    this.flybyTimer = 0;
  }

  update(dt: number, t: CamTarget, input: { dx: number; dy: number; wheel: number; lookX: number; lookY: number; lookBack: boolean }, groundAt: (x: number, z: number) => number): void {
    this.t += dt;
    const cam = this.cam;
    const desiredPos = this.tmp;
    const desiredQuat = this.q;
    let fov = this.fov;
    let smoothing = 7;

    // shared mouse look / orbit
    this.yaw -= input.dx * 0.004 + input.lookX * dt * 2;
    this.pitch = MathUtils.clamp(this.pitch + input.dy * 0.003 + input.lookY * dt * 1.5, -1.3, 1.4);
    this.dist = MathUtils.clamp(this.dist * (1 + input.wheel * 0.08), 8, 400);

    const fwd = new Vector3(0, 0, -1).applyQuaternion(t.quat);
    const up = new Vector3(0, 1, 0).applyQuaternion(t.quat);
    switch (this.mode) {
      case 'cockpit': {
        // head look with mouse drag / right stick; returns to centre smoothly
        this.lookYaw = MathUtils.clamp(this.lookYaw - input.dx * 0.004 - input.lookX * dt * 2.2, -2.6, 2.6);
        this.lookPitch = MathUtils.clamp(this.lookPitch - input.dy * 0.003 - input.lookY * dt * 1.6, -0.9, 1.3);
        if (input.dx === 0 && input.dy === 0 && input.lookX === 0 && input.lookY === 0) { this.lookYaw *= 1 - Math.min(1, dt * 0.25); this.lookPitch *= 1 - Math.min(1, dt * 0.25); }
        const ly = input.lookBack ? Math.PI * 0.92 : this.lookYaw;
        // g-force head movement: pushed down/forward under load, sideways in sideslip
        const ac = t.ac;
        const gOff = new Vector3(-ac.ny * 0.012, -MathUtils.clamp((ac.nz - 1) * 0.006, -0.03, 0.05), MathUtils.clamp(-ac.nx * 0.01, -0.03, 0.03));
        desiredPos.copy(t.eyeLocal).add(this.eyeOffset).add(gOff).applyQuaternion(t.quat).add(t.pos);
        desiredQuat.copy(t.quat).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ly)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), this.lookPitch - 0.05));
        fov = this.cockpitFov;
        smoothing = 0;
        break;
      }
      case 'chase': {
        // behind and above, following the flight path with lag; mouse can orbit temporarily
        const vdir = t.vel.lengthSq() > 25 ? t.vel.clone().normalize() : fwd.clone();
        const blend = vdir.lerp(fwd, 0.5).normalize();
        const back = blend.clone().multiplyScalar(-this.dist * 0.75);
        const offset = back.add(up.clone().multiplyScalar(this.dist * 0.16));
        offset.applyAxisAngle(up, this.yaw * 0.6).applyAxisAngle(new Vector3().crossVectors(up, blend).normalize(), -this.pitch * 0.3 + 0.12 * 0);
        desiredPos.copy(t.pos).add(offset);
        const look = t.pos.clone().addScaledVector(fwd, 6);
        lookAtQuat(desiredPos, look, up.clone().lerp(new Vector3(0, 1, 0), 0.4).normalize(), desiredQuat);
        smoothing = 10;
        if (!input.dx) this.yaw *= 1 - Math.min(1, dt * 0.6);
        break;
      }
      case 'orbit': {
        const off = new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(this.dist);
        desiredPos.copy(t.pos).add(off);
        lookAtQuat(desiredPos, t.pos, new Vector3(0, 1, 0), desiredQuat);
        smoothing = 12;
        break;
      }
      case 'wing': {
        desiredPos.set(-4.6, 0.5, 2.6).applyQuaternion(t.quat).add(t.pos);
        lookAtQuat(desiredPos, t.pos.clone().addScaledVector(fwd, 12).addScaledVector(up, -0.3), up, desiredQuat);
        smoothing = 0; fov = 70;
        break;
      }
      case 'gear': {
        desiredPos.set(0.9, -1.4, -1.8).applyQuaternion(t.quat).add(t.pos);
        lookAtQuat(desiredPos, new Vector3(0.6, -2.0, 1.2).applyQuaternion(t.quat).add(t.pos), up, desiredQuat);
        smoothing = 0; fov = 75;
        break;
      }
      case 'flyby': {
        this.flybyTimer += dt;
        const d = this.flybyPoint.distanceTo(t.pos);
        if (this.flybyTimer > 2 && (d > 900 || this.flybyPoint.clone().sub(t.pos).dot(t.vel) < -200 * Math.max(1, t.vel.length() / 100))) this.placeFlyby(t);
        const gh = groundAt(this.flybyPoint.x, this.flybyPoint.z);
        if (this.flybyPoint.y < gh + 2) this.flybyPoint.y = gh + 2;
        desiredPos.copy(this.flybyPoint);
        lookAtQuat(desiredPos, t.pos, new Vector3(0, 1, 0), desiredQuat);
        fov = MathUtils.clamp(2200 / Math.max(d, 30), 8, 55);
        smoothing = 0;
        break;
      }
      case 'tower': {
        desiredPos.copy(this.towerPos);
        lookAtQuat(desiredPos, t.pos, new Vector3(0, 1, 0), desiredQuat);
        const d = this.towerPos.distanceTo(t.pos);
        fov = MathUtils.clamp(1800 / Math.max(d, 30), 3, 60);
        smoothing = 0;
        break;
      }
      case 'free':
      case 'photo': {
        this.freeYaw -= input.dx * 0.004 + input.lookX * dt * 1.5;
        this.freePitch = MathUtils.clamp(this.freePitch - input.dy * 0.004 - input.lookY * dt, -1.5, 1.5);
        desiredQuat.setFromAxisAngle(new Vector3(0, 1, 0), this.freeYaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), this.freePitch));
        desiredPos.copy(this.freePos);
        smoothing = 0;
        break;
      }
      case 'weapon': break;
    }

    if (!this.initialised || smoothing === 0) { this.smoothPos.copy(desiredPos); this.smoothQuat.copy(desiredQuat); this.initialised = true; }
    else {
      // critically damped follow, plus velocity feed-forward so fast jets do not drag the camera
      const k = 1 - Math.exp(-smoothing * dt);
      this.smoothPos.addScaledVector(t.vel, dt);
      this.smoothPos.lerp(desiredPos, k);
      this.smoothQuat.slerp(desiredQuat, 1 - Math.exp(-smoothing * 1.4 * dt));
    }
    void this.chaseVel;
    cam.position.copy(this.smoothPos);
    cam.quaternion.copy(this.smoothQuat);
    // keep external cameras above the ground
    if (this.mode !== 'cockpit') {
      const gh = groundAt(cam.position.x, cam.position.z) + 0.8;
      if (cam.position.y < gh) cam.position.y = gh;
    }
    // shake: engine rumble + buffet + touchdown, subtle and frequency-layered
    if (this.shake > 0.001) {
      const s = this.shake * (this.mode === 'cockpit' ? 0.006 : 0.03);
      const tt = this.t;
      cam.position.x += s * (Math.sin(tt * 61.3) + 0.5 * Math.sin(tt * 23.7));
      cam.position.y += s * (Math.sin(tt * 57.1 + 1) + 0.5 * Math.sin(tt * 19.3));
      cam.rotateZ(s * 0.4 * Math.sin(tt * 41.7));
    }
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 4);
    cam.near = this.mode === 'cockpit' || this.mode === 'wing' || this.mode === 'gear' ? 0.05 : 0.5;
    cam.updateProjectionMatrix();
  }

  /** Free/photo camera movement (WASD-like) handled by the session. */
  moveFree(dx: number, dy: number, dz: number): void {
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), this.freeYaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), this.freePitch));
    this.freePos.add(new Vector3(dx, dy, dz).applyQuaternion(q));
  }
}

function lookAtQuat(from: Vector3, to: Vector3, up: Vector3, out: Quaternion): Quaternion {
  const z = from.clone().sub(to).normalize();
  if (z.lengthSq() < 1e-8) return out;
  const x = new Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0);
  x.normalize();
  const y = new Vector3().crossVectors(z, x);
  const m = [x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z];
  // rotation matrix → quaternion
  const tr = m[0] + m[4] + m[8];
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); out.set((m[7] - m[5]) * s, (m[2] - m[6]) * s, (m[3] - m[1]) * s, 0.25 / s); }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); out.set(0.25 * s, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s); }
  else if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); out.set((m[1] + m[3]) / s, 0.25 * s, (m[5] + m[7]) / s, (m[2] - m[6]) / s); }
  else { const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); out.set((m[2] + m[6]) / s, (m[5] + m[7]) / s, 0.25 * s, (m[3] - m[1]) / s); }
  return out.normalize();
}
export { lookAtQuat };
