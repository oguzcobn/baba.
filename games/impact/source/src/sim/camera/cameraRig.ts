import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CameraMode, FixedLabCameraAngle } from '../types';
import { VehicleInstance } from '../vehicles/vehicleInstance';

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;
  public mode: CameraMode = 'chase';
  public fixedLabAngle: FixedLabCameraAngle = 'side_profile';
  public baseFovDeg = 52;

  private domElement: HTMLElement;
  private currentLook = new THREE.Vector3(0, 1, 0);
  private chaseHeadingDir = new THREE.Vector3(0, 0, 1);
  private chaseSmoothY = 1.0;
  private shakeIntensity = 0;
  private vibPhase = 0;
  private cinematicAngle = 0.55;
  private fixedTestPos = new THREE.Vector3(9.5, 2.5, 21.5);
  private fixedTestTarget = new THREE.Vector3(0, 1.0, 26.0);
  private isSoftwareGl: boolean;

  // Interactive 360° Chase Camera Orbit & Spring-Damper Inertia State
  private touchPoints = new Map<number, {x:number;y:number}>();
  private chaseOrbitYaw = 0;
  private chaseOrbitPitch = 0;
  private chaseOrbitYawVel = 0;
  private chaseOrbitPitchVel = 0;
  private chaseOrbitTargetYaw = 0;
  private chaseOrbitTargetPitch = 0;
  private chaseZoomScale = 1.0;
  private chaseZoomVel = 0;
  private chaseZoomTarget = 1.0;
  private isChaseDragging = false;
  private isChaseRecentering = false;
  private activeChasePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastDragMoveTimeMs = 0;
  private chaseDragVelYaw = 0;
  private chaseDragVelPitch = 0;
  private chaseOrbitIdleSec = 0;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    isSoftwareGl: boolean
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.isSoftwareGl = isSoftwareGl;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 85;
    this.controls.enabled = false;

    this.domElement.addEventListener('pointerdown', this.onChasePointerDown);
    this.domElement.addEventListener('wheel', this.onChaseWheel, { passive: false });
    this.domElement.addEventListener('dblclick', this.onChaseDoubleClick);
    this.domElement.addEventListener('contextmenu', this.onChaseContextMenu);
    window.addEventListener('pointermove', this.onChasePointerMove);
    window.addEventListener('pointerup', this.onChasePointerUp);
    window.addEventListener('pointercancel', this.onChasePointerUp);
    this.domElement.addEventListener('lostpointercapture', this.onChasePointerUp);
  }

  /**
   * 2nd-order spring-damper integrator (2-substep semi-implicit Euler):
   * x'' + 2 * zeta * omega * x' + omega^2 * (x - target) = 0
   */
  private stepSpringDamper(
    pos: number,
    vel: number,
    target: number,
    omega: number,
    zeta: number,
    dt: number
  ): [number, number] {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    if (clampedDt <= 0) return [pos, vel];
    const h = clampedDt * 0.5;
    const k = omega * omega;
    const c = 2 * zeta * omega;
    let p = pos;
    let v = vel;
    for (let i = 0; i < 2; i++) {
      const acc = k * (target - p) - c * v;
      v += acc * h;
      p += v * h;
    }
    return [p, v];
  }

  private onChasePointerDown = (e: PointerEvent) => {
    if (this.mode !== 'chase') return;
    // Allow left-click, right-click, or touch drag to orbit 360° around the vehicle
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    if (e.pointerType === 'touch') {
      this.domElement.setPointerCapture(e.pointerId);
      this.touchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(this.touchPoints.size>1){this.chaseDragVelYaw=0;this.chaseDragVelPitch=0;return;}
    }
    this.isChaseDragging = true;
    this.isChaseRecentering = false;
    this.activeChasePointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.lastDragMoveTimeMs = performance.now();
    this.chaseDragVelYaw = 0;
    this.chaseDragVelPitch = 0;
    // Catch current visual angle smoothly when grabbing mid-coast or mid-recenter
    this.chaseOrbitTargetYaw = this.chaseOrbitYaw;
    this.chaseOrbitTargetPitch = this.chaseOrbitPitch;
    this.chaseOrbitIdleSec = 0;
    this.domElement.style.cursor = 'grabbing';
  };

  private onChasePointerMove = (e: PointerEvent) => {
    if(this.mode==='chase' && this.touchPoints.has(e.pointerId)){
      const old=this.touchPoints.get(e.pointerId)!;
      const other=[...this.touchPoints.entries()].find(([id])=>id!==e.pointerId)?.[1];
      this.touchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(other){
        const before=Math.hypot(old.x-other.x,old.y-other.y);
        const after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
        if(before>8 && after>8)this.chaseZoomTarget=THREE.MathUtils.clamp(this.chaseZoomTarget*before/after,0.55,2.25);
        return;
      }
    }
    if (!this.isChaseDragging || this.mode !== 'chase') return;
    if (this.activeChasePointerId !== null && e.pointerId !== this.activeChasePointerId) return;
    const now = performance.now();
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const moveDt = THREE.MathUtils.clamp((now - this.lastDragMoveTimeMs) / 1000, 0.004, 0.08);
    this.lastDragMoveTimeMs = now;

    // Unlimited 360° horizontal azimuth rotation + clamped vertical elevation
    const dYaw = -dx * 0.0068;
    const dPitch = dy * 0.0052;
    this.chaseOrbitTargetYaw += dYaw;
    this.chaseOrbitTargetPitch = THREE.MathUtils.clamp(
      this.chaseOrbitTargetPitch + dPitch,
      -0.28,
      0.92
    );

    // Track filtered pointer angular velocity for cinematic release inertia
    const instYawVel = THREE.MathUtils.clamp(dYaw / moveDt, -12, 12);
    const instPitchVel = THREE.MathUtils.clamp(dPitch / moveDt, -6, 6);
    this.chaseDragVelYaw = THREE.MathUtils.lerp(this.chaseDragVelYaw, instYawVel, 0.45);
    this.chaseDragVelPitch = THREE.MathUtils.lerp(this.chaseDragVelPitch, instPitchVel, 0.45);
    this.chaseOrbitIdleSec = 0;
  };

  private onChasePointerUp = (e: PointerEvent) => {
    if(this.touchPoints.delete(e.pointerId) && this.touchPoints.size){
      const [id,p]=[...this.touchPoints.entries()][0];
      this.activeChasePointerId=id;this.lastPointerX=p.x;this.lastPointerY=p.y;
      this.lastDragMoveTimeMs=performance.now();this.chaseDragVelYaw=0;this.chaseDragVelPitch=0;return;
    }
    if (!this.isChaseDragging) return;
    if (this.activeChasePointerId !== null && e.pointerId !== this.activeChasePointerId) return;
    this.isChaseDragging = false;
    this.activeChasePointerId = null;
    this.chaseOrbitIdleSec = 0;
    this.domElement.style.cursor = '';

    // Carry release momentum forward if the pointer was actively moving (flick/sweep)
    const sinceMoveMs = performance.now() - this.lastDragMoveTimeMs;
    if (sinceMoveMs < 95) {
      const flickCarry = THREE.MathUtils.clamp(1 - sinceMoveMs / 95, 0.15, 1);
      this.chaseOrbitTargetYaw += this.chaseDragVelYaw * 0.22 * flickCarry;
      this.chaseOrbitTargetPitch = THREE.MathUtils.clamp(
        this.chaseOrbitTargetPitch + this.chaseDragVelPitch * 0.14 * flickCarry,
        -0.28,
        0.92
      );
      this.chaseOrbitYawVel = THREE.MathUtils.lerp(
        this.chaseOrbitYawVel,
        this.chaseDragVelYaw * 0.85 * flickCarry,
        0.65
      );
      this.chaseOrbitPitchVel = THREE.MathUtils.lerp(
        this.chaseOrbitPitchVel,
        this.chaseDragVelPitch * 0.7 * flickCarry,
        0.65
      );
    }
    this.chaseDragVelYaw = 0;
    this.chaseDragVelPitch = 0;
  };

  private onChaseWheel = (e: WheelEvent) => {
    if (this.mode !== 'chase') return;
    e.preventDefault();
    const zoomStep = 1 + Math.sign(e.deltaY) * 0.08;
    this.chaseZoomTarget = THREE.MathUtils.clamp(this.chaseZoomTarget * zoomStep, 0.55, 2.25);
  };

  private onChaseDoubleClick = () => {
    if (this.mode !== 'chase') return;
    this.resetChaseOrbit();
  };

  private onChaseContextMenu = (e: MouseEvent) => {
    if (this.mode === 'chase') {
      e.preventDefault();
    }
  };

  public resetChaseOrbit() {
    // Wrap current yaw to [-PI, PI] so spring-damper recentering takes the shortest arc
    this.chaseOrbitYaw = Math.atan2(Math.sin(this.chaseOrbitYaw), Math.cos(this.chaseOrbitYaw));
    this.chaseOrbitTargetYaw = 0;
    this.chaseOrbitTargetPitch = 0;
    this.chaseZoomTarget = 1.0;
    this.isChaseRecentering = true;
    this.chaseOrbitIdleSec = 0;
  }

  public setBaseFov(fovDeg: number) {
    this.baseFovDeg = THREE.MathUtils.clamp(Math.round(fovDeg), 35, 85);
    this.camera.fov = this.baseFovDeg;
    this.camera.updateProjectionMatrix();
  }

  public setFixedLabAngle(angle: FixedLabCameraAngle) {
    this.fixedLabAngle = angle;
  }

  public cycleFixedLabAngle(): FixedLabCameraAngle {
    const order: FixedLabCameraAngle[] = [
      'side_profile',
      'overhead_gantry',
      'front_three_quarter',
    ];
    const nextIdx = (order.indexOf(this.fixedLabAngle) + 1) % order.length;
    this.fixedLabAngle = order[nextIdx];
    return this.fixedLabAngle;
  }

  public setMode(mode: CameraMode, vehicle?: VehicleInstance) {
    this.touchPoints.clear();
    this.mode = mode;
    this.controls.enabled = mode === 'free' || mode === 'drone';
    this.isChaseDragging = false;
    this.activeChasePointerId = null;
    this.domElement.style.cursor = '';

    if (mode === 'chase') {
      this.chaseOrbitYaw = 0;
      this.chaseOrbitPitch = 0;
      this.chaseOrbitYawVel = 0;
      this.chaseOrbitPitchVel = 0;
      this.chaseOrbitTargetYaw = 0;
      this.chaseOrbitTargetPitch = 0;
      this.chaseZoomScale = 1.0;
      this.chaseZoomVel = 0;
      this.chaseZoomTarget = 1.0;
      this.chaseDragVelYaw = 0;
      this.chaseDragVelPitch = 0;
      this.isChaseRecentering = false;
      this.chaseOrbitIdleSec = 0;
    }

    if (vehicle) {
      vehicle.getChassisWorldPos(_pos);
      vehicle.getForwardDir(_fwd);
      const flatLen = Math.hypot(_fwd.x, _fwd.z);
      if (flatLen > 0.01) {
        this.chaseHeadingDir.set(_fwd.x / flatLen, 0, _fwd.z / flatLen);
      }
      this.chaseSmoothY = _pos.y;

      if (mode === 'chase') {
        const d = vehicle.spec.dimensions;
        const backDist = Math.max(5.8, d.length * 1.32);
        const height = Math.max(2.0, d.height * 1.48);
        this.camera.position.set(
          _pos.x - this.chaseHeadingDir.x * backDist,
          Math.max(0.8, _pos.y + height),
          _pos.z - this.chaseHeadingDir.z * backDist
        );
        this.currentLook.set(
          _pos.x + this.chaseHeadingDir.x * 2.4,
          _pos.y + d.height * 0.45,
          _pos.z + this.chaseHeadingDir.z * 2.4
        );
        this.camera.lookAt(this.currentLook);
      } else if (mode === 'free') {
        this.controls.target.copy(_pos).add(new THREE.Vector3(0, 0.85, 0));
        this.camera.position.copy(_pos).add(new THREE.Vector3(5.2, 2.1, 5.8));
        this.controls.update();
      } else if (mode === 'drone') {
        this.controls.target.copy(_pos);
        this.camera.position.copy(_pos).add(new THREE.Vector3(14, 15, -14));
        this.controls.update();
      } else if (mode === 'fixed_test') {
        _right.crossVectors(new THREE.Vector3(0, 1, 0), _fwd).normalize();
        this.fixedTestTarget.copy(_pos).addScaledVector(_fwd, 14);
        this.fixedTestTarget.y = Math.max(0.8, _pos.y + 0.4);
        this.fixedTestPos
          .copy(this.fixedTestTarget)
          .addScaledVector(_right, 10.5)
          .addScaledVector(_fwd, -5.0);
        this.fixedTestPos.y = Math.max(2.2, _pos.y + 1.8);
      }
    }
  }

  public setFixedTestAnchor(camPos: THREE.Vector3, lookTarget: THREE.Vector3) {
    this.fixedTestPos.copy(camPos);
    this.fixedTestTarget.copy(lookTarget);
  }

  public triggerImpactShake(intensity01: number) {
    this.shakeIntensity = Math.min(0.65, Math.max(this.shakeIntensity, intensity01 * 0.48));
  }

  public update(
    dt: number,
    vehicle: VehicleInstance,
    speedKmh: number,
    roadRoughnessAmp = 0.003,
    chassisAccelG = 0
  ) {
    // Track smoothly interpolated visual chassis rig
    _pos.copy(vehicle.rig.root.position);
    _quat.copy(vehicle.rig.root.quaternion);
    _fwd.set(0, 0, 1).applyQuaternion(_quat);
    _right.set(1, 0, 0).applyQuaternion(_quat);
    _up.set(0, 1, 0).applyQuaternion(_quat);

    // User-configurable base FOV with subtle speed-driven dynamic widening in driving views
    const speedFovBoost =
      this.mode === 'chase' || this.mode === 'interior' || this.mode === 'wheel'
        ? THREE.MathUtils.clamp(speedKmh / 180, 0, 1) * 9
        : this.mode === 'fixed_test'
        ? -4
        : 0;
    const targetFov = THREE.MathUtils.clamp(this.baseFovDeg + speedFovBoost, 30, 95);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    const d = vehicle.spec.dimensions;

    if (this.mode === 'free' || this.mode === 'drone') {
      if (this.mode === 'drone') {
        this.controls.target.lerp(_pos, 1 - Math.exp(-6 * dt));
      }
      if (!this.isSoftwareGl || this.controls.enabled) {
        this.controls.update();
      }
    } else if (this.mode === 'chase') {
      const flatLen = Math.hypot(_fwd.x, _fwd.z);
      if (flatLen > 0.05) {
        const headingAlpha = 1 - Math.exp(-6.5 * dt);
        this.chaseHeadingDir.x = THREE.MathUtils.lerp(
          this.chaseHeadingDir.x,
          _fwd.x / flatLen,
          headingAlpha
        );
        this.chaseHeadingDir.z = THREE.MathUtils.lerp(
          this.chaseHeadingDir.z,
          _fwd.z / flatLen,
          headingAlpha
        );
        const hLen = Math.hypot(this.chaseHeadingDir.x, this.chaseHeadingDir.z);
        if (hLen > 0.001) {
          this.chaseHeadingDir.x /= hLen;
          this.chaseHeadingDir.z /= hLen;
        }
      }
      this.chaseSmoothY = THREE.MathUtils.lerp(this.chaseSmoothY, _pos.y, 1 - Math.exp(-8.0 * dt));

      // Smoothly recenter behind vehicle only when actively driving at speed after mouse release;
      // while stationary or slow (e.g. post-crash inspection / replay), keep the user's 360° angle
      if (!this.isChaseDragging) {
        this.chaseOrbitIdleSec += dt;
        if (speedKmh > 16 && this.chaseOrbitIdleSec > 2.2 && !this.isChaseRecentering) {
          const wrappedYaw = Math.atan2(
            Math.sin(this.chaseOrbitYaw),
            Math.cos(this.chaseOrbitYaw)
          );
          if (Math.abs(wrappedYaw) > 0.002 || Math.abs(this.chaseOrbitPitch) > 0.002) {
            this.chaseOrbitYaw = wrappedYaw;
            this.chaseOrbitTargetYaw = 0;
            this.chaseOrbitTargetPitch = 0;
            this.isChaseRecentering = true;
          }
        }
      }

      // 2nd-order spring-damper integration for cinematic weighted orbit & inertia
      if (this.isSoftwareGl) {
        this.chaseOrbitYaw = this.chaseOrbitTargetYaw;
        this.chaseOrbitPitch = this.chaseOrbitTargetPitch;
        this.chaseZoomScale = this.chaseZoomTarget;
        this.chaseOrbitYawVel = 0;
        this.chaseOrbitPitchVel = 0;
        this.chaseZoomVel = 0;
        this.isChaseRecentering = false;
      } else {
        const yawOmega = this.isChaseDragging ? 14.5 : this.isChaseRecentering ? 4.4 : 7.8;
        const yawZeta = this.isChaseDragging ? 0.88 : this.isChaseRecentering ? 0.96 : 0.86;
        const pitchOmega = this.isChaseDragging ? 15.0 : this.isChaseRecentering ? 4.8 : 9.2;
        const pitchZeta = this.isChaseDragging ? 0.92 : this.isChaseRecentering ? 0.98 : 0.92;

        [this.chaseOrbitYaw, this.chaseOrbitYawVel] = this.stepSpringDamper(
          this.chaseOrbitYaw,
          this.chaseOrbitYawVel,
          this.chaseOrbitTargetYaw,
          yawOmega,
          yawZeta,
          dt
        );
        [this.chaseOrbitPitch, this.chaseOrbitPitchVel] = this.stepSpringDamper(
          this.chaseOrbitPitch,
          this.chaseOrbitPitchVel,
          this.chaseOrbitTargetPitch,
          pitchOmega,
          pitchZeta,
          dt
        );
        if (this.chaseOrbitPitch < -0.28) {
          this.chaseOrbitPitch = -0.28;
          if (this.chaseOrbitPitchVel < 0) this.chaseOrbitPitchVel = 0;
        } else if (this.chaseOrbitPitch > 0.92) {
          this.chaseOrbitPitch = 0.92;
          if (this.chaseOrbitPitchVel > 0) this.chaseOrbitPitchVel = 0;
        }

        [this.chaseZoomScale, this.chaseZoomVel] = this.stepSpringDamper(
          this.chaseZoomScale,
          this.chaseZoomVel,
          this.chaseZoomTarget,
          11.0,
          0.94,
          dt
        );
        if (this.chaseZoomScale < 0.55) {
          this.chaseZoomScale = 0.55;
          if (this.chaseZoomVel < 0) this.chaseZoomVel = 0;
        } else if (this.chaseZoomScale > 2.25) {
          this.chaseZoomScale = 2.25;
          if (this.chaseZoomVel > 0) this.chaseZoomVel = 0;
        }

        if (
          this.isChaseRecentering &&
          Math.abs(this.chaseOrbitYaw) < 0.002 &&
          Math.abs(this.chaseOrbitYawVel) < 0.005 &&
          Math.abs(this.chaseOrbitPitch) < 0.002 &&
          Math.abs(this.chaseOrbitPitchVel) < 0.005
        ) {
          this.chaseOrbitYaw = 0;
          this.chaseOrbitPitch = 0;
          this.chaseOrbitYawVel = 0;
          this.chaseOrbitPitchVel = 0;
          this.isChaseRecentering = false;
        }
      }

      const baseBackDist =
        Math.max(5.8, d.length * 1.32) + THREE.MathUtils.clamp(speedKmh / 160, 0, 1) * 0.65;
      const baseHeight = Math.max(2.0, d.height * 1.48);
      const orbitRadius = Math.hypot(baseBackDist, baseHeight) * this.chaseZoomScale;
      const basePitch = Math.atan2(baseHeight, baseBackDist);
      const totalPitch = THREE.MathUtils.clamp(basePitch + this.chaseOrbitPitch, 0.05, 1.32);

      // Base azimuth points directly behind the vehicle; chaseOrbitYaw rotates freely 360° around it
      const baseAzimuth = Math.atan2(-this.chaseHeadingDir.x, -this.chaseHeadingDir.z);
      const azimuth = baseAzimuth + this.chaseOrbitYaw;
      const horizDist = orbitRadius * Math.cos(totalPitch);
      const vertOffset = orbitRadius * Math.sin(totalPitch);

      this.camera.position.set(
        _pos.x + Math.sin(azimuth) * horizDist,
        Math.max(0.45, this.chaseSmoothY + vertOffset),
        _pos.z + Math.cos(azimuth) * horizDist
      );

      // Smoothly pivot look target to vehicle center when orbiting around the car
      const wrappedOrbitAbs = Math.abs(
        Math.atan2(Math.sin(this.chaseOrbitYaw), Math.cos(this.chaseOrbitYaw))
      );
      const orbitBlend = THREE.MathUtils.clamp(
        Math.hypot(wrappedOrbitAbs, this.chaseOrbitPitch * 1.5) / 0.45,
        0,
        1
      );
      const lookAhead = THREE.MathUtils.lerp(2.4, 0, orbitBlend);
      this.currentLook.set(
        _pos.x + this.chaseHeadingDir.x * lookAhead,
        this.chaseSmoothY + d.height * 0.45,
        _pos.z + this.chaseHeadingDir.z * lookAhead
      );
      this.camera.lookAt(this.currentLook);
    } else if (this.mode === 'interior') {
      const eyeLocal = new THREE.Vector3(
        d.width * 0.22,
        d.roofHeight - (d.groundClearance + 0.38) - 0.24,
        d.isBusBody ? d.length * 0.5 - 1.65 : d.isCargoBox ? d.length * 0.5 - 1.2 : -0.08
      );
      _desiredPos.copy(eyeLocal).applyQuaternion(_quat).add(_pos);
      _desiredLook.copy(_desiredPos).addScaledVector(_fwd, 12).addScaledVector(_up, -0.4);
      this.camera.position.copy(_desiredPos);
      this.camera.lookAt(_desiredLook);
    } else if (this.mode === 'wheel') {
      const mountLocal = new THREE.Vector3(d.width * 0.5 + 0.52, -0.05, d.length * 0.08);
      const lookLocal = new THREE.Vector3(d.width * 0.46, -0.18, d.length * 0.48);
      _desiredPos.copy(mountLocal).applyQuaternion(_quat).add(_pos);
      _desiredLook.copy(lookLocal).applyQuaternion(_quat).add(_pos);
      this.camera.position.lerp(_desiredPos, 1 - Math.exp(-14 * dt));
      this.currentLook.lerp(_desiredLook, 1 - Math.exp(-14 * dt));
      this.camera.lookAt(this.currentLook);
    } else if (this.mode === 'cinematic') {
      this.cinematicAngle += dt * 0.26;
      const rad = Math.max(6.2, d.length * 1.45);
      _desiredPos.set(
        _pos.x + Math.cos(this.cinematicAngle) * rad,
        Math.max(1.1, _pos.y + 1.55 + Math.sin(this.cinematicAngle * 1.3) * 0.5),
        _pos.z + Math.sin(this.cinematicAngle) * rad
      );
      _desiredLook.copy(_pos).add(new THREE.Vector3(0, 0.55, 0));
      this.camera.position.lerp(_desiredPos, 1 - Math.exp(-5 * dt));
      this.currentLook.lerp(_desiredLook, 1 - Math.exp(-8 * dt));
      this.camera.lookAt(this.currentLook);
    } else if (this.mode === 'fixed_test') {
      // Three calibrated high-speed crash laboratory fixed optical camera rigs
      if (this.fixedLabAngle === 'overhead_gantry') {
        _desiredPos.set(this.fixedTestTarget.x + 0.4, this.fixedTestTarget.y + 11.5, this.fixedTestTarget.z - 1.2);
      } else if (this.fixedLabAngle === 'front_three_quarter') {
        _desiredPos.set(
          this.fixedTestTarget.x - (this.fixedTestPos.x - this.fixedTestTarget.x) * 0.58,
          Math.max(1.45, this.fixedTestTarget.y + 0.9),
          this.fixedTestTarget.z + 5.8
        );
      } else {
        _desiredPos.copy(this.fixedTestPos);
      }
      this.camera.position.lerp(_desiredPos, 1 - Math.exp(-7 * dt));
      this.currentLook.lerp(_pos, 1 - Math.exp(-12 * dt));
      this.camera.lookAt(this.currentLook);
    }

    // Physically motivated camera vibration: chassis G-force + road roughness + impact shock
    this.vibPhase += dt * (28 + Math.min(55, speedKmh * 0.35));
    const speedFactor = THREE.MathUtils.clamp(speedKmh / 90, 0, 1.3);
    const roadVibAmp =
      this.mode === 'interior' || this.mode === 'wheel'
        ? roadRoughnessAmp * speedFactor * 0.85
        : this.mode === 'chase'
        ? roadRoughnessAmp * speedFactor * 0.32
        : 0;
    const gForceVibAmp =
      this.mode === 'interior' || this.mode === 'wheel' || this.mode === 'chase'
        ? THREE.MathUtils.clamp((chassisAccelG - 1.6) * 0.008, 0, 0.09)
        : 0;
    const totalVib = this.shakeIntensity + roadVibAmp + gForceVibAmp;

    if (totalVib > 0.0006) {
      const vx = Math.sin(this.vibPhase * 1.13) * totalVib * 0.42;
      const vy = Math.cos(this.vibPhase * 1.71) * totalVib * 0.58;
      this.camera.position.x += vx;
      this.camera.position.y += vy;
    }

    if (this.shakeIntensity > 0.001) {
      this.shakeIntensity *= Math.exp(-8.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }
  }

  public getFocusDistance(targetPos: THREE.Vector3): number {
    return this.camera.position.distanceTo(targetPos);
  }

  public dispose() {
    this.domElement.removeEventListener('pointerdown', this.onChasePointerDown);
    this.domElement.removeEventListener('wheel', this.onChaseWheel);
    this.domElement.removeEventListener('dblclick', this.onChaseDoubleClick);
    this.domElement.removeEventListener('contextmenu', this.onChaseContextMenu);
    window.removeEventListener('pointermove', this.onChasePointerMove);
    window.removeEventListener('pointerup', this.onChasePointerUp);
    window.removeEventListener('pointercancel', this.onChasePointerUp);
    this.domElement.removeEventListener('lostpointercapture', this.onChasePointerUp);
    this.touchPoints.clear();
    this.domElement.style.cursor = '';
    this.controls.dispose();
  }
}
