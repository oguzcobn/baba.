import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class CameraRig {
  constructor(camera, domElement, robot, garden) {
    this.camera = camera;
    this.domElement = domElement;
    this.robot = robot;
    this.garden = garden;

    this.mode = 'cinematic'; // 'cinematic' | 'orbit' | 'fpv' | 'topdown'
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 0.9;
    this.controls.maxDistance = 26;
    this.controls.target.set(-3.2, 0.45, -0.2);
    this.controls.enabled = false;

    this._desiredPos = new THREE.Vector3(-5.9, 1.05, 2.25);
    this._desiredLook = new THREE.Vector3(-3.2, 0.45, -0.2);
    this._currentLook = this._desiredLook.clone();
    this._visorPos = new THREE.Vector3();
    this._visorQuat = new THREE.Quaternion();
    this._forward = new THREE.Vector3();

    this.camera.position.copy(this._desiredPos);
    this.camera.lookAt(this._currentLook);
  }

  setMode(mode) {
    if (!['cinematic', 'orbit', 'fpv', 'topdown', 'drone'].includes(mode)) return;
    this.mode = mode;
    this.controls.enabled = mode === 'orbit';
    if (mode === 'orbit') {
      this.controls.target.set(this.robot.position.x, this.robot.position.y + 0.45, this.robot.position.z);
    }
  }

  update(dt) {
    if (this.mode === 'drone') return; // KAM-03 kamerayı kendisi sürer (KameraUI.js)
    const smooth = Math.min(1, dt * 4.5);
    const r = this.mode==='cinematic' && this.subject21 || this.robot;

    if (this.mode === 'orbit') {
      this.controls.update();
      return;
    }

    if (this.mode === 'cinematic') {
      const midX = r.position.x;
      const midZ = r.position.z;
      // Warm cinematic low-angle third-person composition inspired by visual reference
      this._desiredPos.set(
        r.position.x - 1.55,
        r.position.y + 1.08 + (1 - r.crouchAmount) * 0.12,
        r.position.z + 2.35
      );
      this._desiredLook.set(midX, 0.68, midZ);

      this.camera.position.lerp(this._desiredPos, smooth);
      this._currentLook.lerp(this._desiredLook, smooth);
      this.camera.lookAt(this._currentLook);
      return;
    }

    if (this.mode === 'fpv') {
      r.getVisorWorldTransform(this._visorPos, this._visorQuat);
      this._forward.set(0, 0, 1).applyQuaternion(this._visorQuat);
      this._desiredPos.copy(this._visorPos).addScaledVector(this._forward, 0.04);
      this._desiredLook.copy(this._desiredPos).addScaledVector(this._forward, 3.0);

      this.camera.position.lerp(this._desiredPos, Math.min(1, dt * 14));
      this._currentLook.lerp(this._desiredLook, Math.min(1, dt * 14));
      this.camera.lookAt(this._currentLook);
      return;
    }

    if (this.mode === 'topdown') {
      this._desiredPos.set(0.0, 21.5, 4.5);
      this._desiredLook.set(0.0, 0.0, -0.5);
      this.camera.position.lerp(this._desiredPos, smooth);
      this._currentLook.lerp(this._desiredLook, smooth);
      this.camera.lookAt(this._currentLook);
    }
  }

  dispose() {
    this.controls.dispose();
  }
}
