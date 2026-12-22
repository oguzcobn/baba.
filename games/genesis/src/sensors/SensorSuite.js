import * as THREE from 'three';

/**
 * Modular Sensory System for GEN-01
 * Exposes structured observations for current and future learning agents:
 * - Raycast vision (9-ray visor fan)
 * - Distance sensing (front/left/right/ground + ball/goal/charger/door)
 * - Object detection (nearby interactive rigid bodies)
 * - Collision sensing (active physics contacts)
 * - Ground contact (left/right feet + surface material)
 * - Joint positions (full skeleton snapshot)
 * - Body orientation (position, yaw/pitch/roll, linear velocity)
 * - Energy level (0..100%, charging state)
 */
export class SensorSuite {
  constructor(robot, physics, garden) {
    this.robot = robot;
    this.physics = physics;
    this.garden = garden;

    this.energy = 100.0;
    this.isCharging = false;
    this.drainPerSec = 0.24;
    this.chargePerSec = 9.5;

    this._origin = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._lastObservation = null;
  }

  updateEnergy(dt) {
    const speed = Math.hypot(this.robot.velocity.x, this.robot.velocity.z);
    this.isCharging = this.garden.isNearCharger(this.robot.position);
    if (this.isCharging) {
      this.energy = Math.min(100, this.energy + this.chargePerSec * dt);
    } else {
      const moveCost = speed * 0.42;
      this.energy = Math.max(2, this.energy - (this.drainPerSec + moveCost) * dt);
    }
  }

  consumeActionEnergy(amount = 0.45) {
    if (!this.isCharging) {
      this.energy = Math.max(2, this.energy - amount);
    }
  }

  read(currentGoal = 6.0) {
    const r = this.robot;
    r.getVisorWorldTransform(this._origin, this._quat);

    // 1. Raycast Vision (9 horizontal rays spanning -60° to +60° from visor)
    const raycastVision = [];
    const rayAngles = [-1.05, -0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78, 1.05];
    for (const ang of rayAngles) {
      this._dir.set(Math.sin(ang), -0.06, Math.cos(ang)).applyQuaternion(this._quat).normalize();
      const hit = this.physics.castRay(this._origin, this._dir, 14.0, 'gen01_body');
      raycastVision.push({
        angleRad: Number(ang.toFixed(2)),
        hit: hit.hit,
        distance: Number(hit.distance.toFixed(2)),
        tag: hit.tag || 'yok',
      });
    }

    // 2. Cardinal & Key Landmark Distance Sensing
    const ballPos = this.garden.getExperimentBallPosition();
    const goalX = this.garden.laneOrigin.x + currentGoal;
    const distToBall = Math.hypot(ballPos.x - r.position.x, ballPos.z - r.position.z);
    const distToGoal = Math.hypot(goalX - r.position.x, this.garden.laneOrigin.z - r.position.z);
    const distToCharger = Math.hypot(this.garden.chargerPos.x - r.position.x, this.garden.chargerPos.z - r.position.z);
    const distToDoor = Math.hypot(this.garden.doorCenter.x - r.position.x, this.garden.doorCenter.z - r.position.z);

    const distanceSensing = {
      front: raycastVision[4].distance,
      left: raycastVision[1].distance,
      right: raycastVision[7].distance,
      toExperimentBall: Number(distToBall.toFixed(2)),
      toTargetZone: Number(distToGoal.toFixed(2)),
      toCharger: Number(distToCharger.toFixed(2)),
      toDoor: Number(distToDoor.toFixed(2)),
    };

    // 3. Object Detection (nearby dynamic/interactive objects within 8m)
    const detectedObjects = [];
    for (const obj of this.physics.getDynamicObjects()) {
      const dx = obj.pos.x - r.position.x;
      const dy = obj.pos.y - r.position.y;
      const dz = obj.pos.z - r.position.z;
      const d = Math.hypot(dx, dy, dz);
      if (d <= 8.5) {
        detectedObjects.push({
          id: obj.id,
          tag: obj.tag,
          distance: Number(d.toFixed(2)),
          relativePos: [Number(dx.toFixed(2)), Number(dy.toFixed(2)), Number(dz.toFixed(2))],
          speed: Number(obj.speed.toFixed(2)),
        });
      }
    }
    detectedObjects.sort((a, b) => a.distance - b.distance);

    // 4. Collision Sensing
    const collisions = this.physics.lastCollisions.map((c) => ({
      otherId: c.b,
      tag: c.tag,
    }));

    // 5. Ground Contact
    const groundContact = {
      leftFoot: Boolean(r.legL.footGrounded),
      rightFoot: Boolean(r.legR.footGrounded),
      grounded: Boolean(r.legL.footGrounded || r.legR.footGrounded),
      surface: this.garden.getSurfaceAt(r.position.x, r.position.z),
    };

    // 6. Joint Positions
    const jointPositions = r.getJointSnapshot();

    // 7. Body Orientation & Kinematics
    const bodyOrientation = {
      position: [Number(r.position.x.toFixed(2)), Number(r.position.y.toFixed(2)), Number(r.position.z.toFixed(2))],
      yawRad: Number(r.yaw.toFixed(3)),
      pitchRad: Number(r.torso.rotation.x.toFixed(3)),
      rollRad: Number(r.head.rotation.z.toFixed(3)),
      velocity: [Number(r.velocity.x.toFixed(2)), Number(r.velocity.y.toFixed(2)), Number(r.velocity.z.toFixed(2))],
      crouch: Number(r.crouchAmount.toFixed(2)),
    };

    // 8. Energy Level
    const energy = {
      level: Number(this.energy.toFixed(1)),
      charging: this.isCharging,
    };

    this._lastObservation = {
      timestamp: Date.now(),
      vision: this.vision || null,
      raycastVision,
      distanceSensing,
      detectedObjects: detectedObjects.slice(0, 6),
      collisions,
      groundContact,
      jointPositions,
      bodyOrientation,
      energy,
    };
    return this._lastObservation;
  }

  getLastObservation() {
    return this._lastObservation;
  }

  /**
   * GENESIS-07: Gövdeye sabit 9 ışınlı yatay lidar (0,55 m yükseklik).
   * Başın baktığı yönden bağımsızdır; böylece navigasyon politikası gövde çerçevesinde algılar.
   * Her ışın için Rapier sahne ışını ile yürünemez ayak izleri (havuz kenarı, ağaç gövdeleri vb.)
   * birleştirilir ve en yakın mesafe alınır. Açılar visör fanıyla aynıdır.
   */
  readBodyLidar(angles, maxRange, castFootprint) {
    const r = this.robot, out = [];
    this._origin.set(r.position.x, r.position.y + 0.55, r.position.z);
    for (const ang of angles) {
      const a = r.yaw + ang;
      this._dir.set(Math.sin(a), 0, Math.cos(a));
      const hit = this.physics.castRay(this._origin, this._dir, maxRange, 'gen01_body');
      let d = hit.hit ? hit.distance : maxRange;
      if (castFootprint) d = Math.min(d, castFootprint(r.position.x, r.position.z, this._dir.x, this._dir.z));
      out.push(d);
    }
    return out;
  }
}
