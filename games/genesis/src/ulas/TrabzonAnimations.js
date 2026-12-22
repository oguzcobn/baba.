export const ANIMATION_NAMES = Object.freeze([
  'idle',
  'walking',
  'running',
  'turning',
  'looking_around',
  'looking_at_robot',
  'waving',
  'thinking',
  'celebrating',
  'greeting',
  'crouching',
  'sitting',
  'listening',
  'charging',
  'talking',
  'observing',
  'pointing',
]);

const ANIMATION_ALIASES = Object.freeze({
  natural_idle: 'idle',
  walk: 'walking',
  run: 'running',
  turn: 'turning',
  look_around: 'looking_around',
  looking_at_another_robot: 'looking_at_robot',
  look_at_robot: 'looking_at_robot',
  wave: 'waving',
  think: 'thinking',
  celebrate: 'celebrating',
  horon: 'celebrating',
  greet: 'greeting',
  crouch: 'crouching',
  sit: 'sitting',
  listen: 'listening',
  charge: 'charging',
  rest: 'charging',
  talk: 'talking',
  speaking: 'talking',
  observing_an_object: 'observing',
  observe: 'observing',
  pointing_at_an_object: 'pointing',
  point: 'pointing',
});

const POSE_KEYS = [
  'pelvisY', 'pelvisRx', 'pelvisRy', 'pelvisRz', 'pelvisX',
  'torsoRx', 'torsoRy', 'torsoRz',
  'neckRx', 'neckRy', 'neckRz',
  'headRx', 'headRy', 'headRz',
  'shLRx', 'shLRy', 'shLRz', 'elLRx', 'wrLRx', 'wrLRz', 'fingerLCurl',
  'shRRx', 'shRRy', 'shRRz', 'elRRx', 'wrRRx', 'wrRRz', 'fingerRCurl', 'fingerRPoint',
  'hipLRx', 'hipLRz', 'kneeLRx', 'ankleLRx',
  'hipRRx', 'hipRRz', 'kneeRRx', 'ankleRRx',
];

function createPoseMap() {
  const obj = Object.create(null);
  for (let i = 0; i < POSE_KEYS.length; i++) obj[POSE_KEYS[i]] = 0;
  return obj;
}

/**
 * Procedural body & secondary spring animation controller for Ulaş Birinci.
 * Includes energetic Karadeniz horon shoulder-bounce on `celebrating`!
 */
export class TrabzonAnimations {
  constructor(rig, options = {}) {
    this.rig = rig;
    this.currentAnimation = 'idle';
    this.disableInternalLocomotion = Boolean(options.disableInternalLocomotion);
    this.time = 0;
    this.phase = 0;
    this.speed = 1.0;

    this.currentPose = createPoseMap();
    this.targetPose = createPoseMap();

    this.pomX = 0; this.pomVx = 0;
    this.pomZ = 0; this.pomVz = 0;
    this.headLagX = 0; this.headLagVx = 0;
    this.headLagY = 0; this.headLagVy = 0;
    this.prevTorsoRy = 0;
    this.prevPelvisY = 0.34;
  }

  _resolveName(name) {
    if (!name || typeof name !== 'string') return 'idle';
    const key = name.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const resolved = ANIMATION_ALIASES[key] || key;
    return ANIMATION_NAMES.includes(resolved) ? resolved : 'idle';
  }

  setAnimation(name) {
    const resolved = this._resolveName(name);
    if (resolved !== this.currentAnimation) this.currentAnimation = resolved;
  }

  setInternalLocomotionEnabled(enabled) {
    this.disableInternalLocomotion = !enabled;
  }

  _resetTargetPose() {
    const p = this.targetPose;
    for (let i = 0; i < POSE_KEYS.length; i++) p[POSE_KEYS[i]] = 0;
    p.pelvisY = 0.34;
    p.shLRz = -0.12;
    p.shRRz = 0.12;
    p.elLRx = -0.18;
    p.elRRx = -0.18;
    p.fingerLCurl = 0.25;
    p.fingerRCurl = 0.25;
  }

  _evaluateTargetPose(t, walkSpeed, exprOffsets) {
    this._resetTargetPose();
    const p = this.targetPose;
    const anim = this.currentAnimation;
    const breath = Math.sin(t * 2.0);
    const sway = Math.sin(t * 0.8);

    switch (anim) {
      case 'idle':
        p.pelvisY = 0.34 + breath * 0.003;
        p.pelvisX = sway * 0.004;
        p.torsoRx = breath * 0.016;
        p.torsoRy = Math.sin(t * 0.5) * 0.035;
        p.headRy = Math.sin(t * 0.65) * 0.07;
        p.shLRz = -0.12 - breath * 0.012;
        p.shRRz = 0.12 + breath * 0.012;
        break;

      case 'walking': {
        const w = this.phase;
        const s = Math.sin(w), c = Math.cos(w);
        const stride = Math.min(1.35, Math.max(0.45, walkSpeed));
        p.pelvisY = 0.336 - Math.abs(s) * 0.014 * stride;
        p.pelvisX = c * 0.011 * stride;
        p.pelvisRy = s * 0.08 * stride;
        p.torsoRx = 0.06 * stride;
        p.torsoRy = -s * 0.11 * stride;
        p.shLRx = s * 0.40 * stride;
        p.shRRx = -s * 0.40 * stride;
        p.elLRx = -0.22 - Math.max(0, -s) * 0.24 * stride;
        p.elRRx = -0.22 - Math.max(0, s) * 0.24 * stride;
        const liftL = Math.max(0, -c), liftR = Math.max(0, c);
        p.hipLRx = -s * 0.42 * stride - liftL * 0.12 * stride;
        p.kneeLRx = liftL * 0.70 * stride + 0.08;
        p.ankleLRx = -p.hipLRx * 0.45 - p.kneeLRx * 0.55;
        p.hipRRx = s * 0.42 * stride - liftR * 0.12 * stride;
        p.kneeRRx = liftR * 0.70 * stride + 0.08;
        p.ankleRRx = -p.hipRRx * 0.45 - p.kneeRRx * 0.55;
        break;
      }

      case 'running': {
        const w = this.phase * 1.45;
        const s = Math.sin(w), c = Math.cos(w);
        p.pelvisY = 0.324 - Math.abs(s) * 0.022 + Math.max(0, Math.abs(c) - 0.5) * 0.024;
        p.torsoRx = 0.19;
        p.torsoRy = -s * 0.18;
        p.headRx = -0.12;
        p.shLRx = s * 0.82; p.shRRx = -s * 0.82;
        p.elLRx = -1.05; p.elRRx = -1.05;
        p.fingerLCurl = 0.75; p.fingerRCurl = 0.75;
        const liftL = Math.max(0, -c), liftR = Math.max(0, c);
        p.hipLRx = -s * 0.76 - liftL * 0.22;
        p.kneeLRx = liftL * 1.22 + 0.14;
        p.ankleLRx = -p.hipLRx * 0.38 - p.kneeLRx * 0.52;
        p.hipRRx = s * 0.76 - liftR * 0.22;
        p.kneeRRx = liftR * 1.22 + 0.14;
        p.ankleRRx = -p.hipRRx * 0.38 - p.kneeRRx * 0.52;
        break;
      }

      case 'turning': {
        const step = Math.sin(t * 4.2);
        p.pelvisY = 0.335 - Math.abs(step) * 0.008;
        p.pelvisRy = Math.sin(t * 1.4) * 0.42;
        p.torsoRy = Math.sin(t * 1.4 + 0.35) * 0.28;
        p.headRy = Math.sin(t * 1.4 + 0.65) * 0.32;
        p.hipLRx = Math.max(0, step) * -0.26; p.kneeLRx = Math.max(0, step) * 0.48; p.ankleLRx = -p.kneeLRx * 0.5;
        p.hipRRx = Math.max(0, -step) * -0.26; p.kneeRRx = Math.max(0, -step) * 0.48; p.ankleRRx = -p.kneeRRx * 0.5;
        break;
      }

      case 'looking_around': {
        const scan = Math.sin(t * 0.95);
        p.torsoRy = scan * 0.25;
        p.neckRy = scan * 0.20;
        p.headRy = scan * 0.42;
        p.headRx = Math.sin(t * 1.8) * 0.08 - 0.03;
        break;
      }

      case 'looking_at_robot':
        p.torsoRx = 0.05; p.torsoRy = 0.08;
        p.headRz = 0.10 + Math.sin(t * 0.9) * 0.04;
        p.elLRx = -0.40; p.elRRx = -0.40;
        break;

      case 'waving': {
        const wave = Math.sin(t * 8.2);
        p.torsoRz = -0.06;
        p.shRRx = -2.40; p.shRRz = 0.40 + wave * 0.14;
        p.elRRx = -0.42 + wave * 0.22; p.wrRRz = wave * 0.30;
        p.fingerRCurl = 0.05;
        break;
      }

      case 'thinking':
        p.torsoRx = 0.05; p.headRx = -0.08; p.headRy = 0.16; p.headRz = 0.12;
        p.shRRx = -1.10; p.shRRy = -0.30; p.elRRx = -1.30;
        p.shLRx = -0.32; p.shLRy = 0.32; p.elLRx = -0.82;
        break;

      case 'celebrating': {
        // Karadeniz Horon / Kolbastı inspired joyful rhythmic bounce & raised arms!
        const horon = Math.sin(t * 10.5);
        const bounce = Math.abs(horon);
        p.pelvisY = 0.326 + bounce * 0.028;
        p.torsoRz = Math.sin(t * 5.25) * 0.10;
        p.shLRx = -1.85; p.shLRz = -0.68 - horon * 0.12; p.elLRx = -1.10;
        p.shRRx = -1.85; p.shRRz = 0.68 + horon * 0.12; p.elRRx = -1.10;
        p.fingerLCurl = 0.10; p.fingerRCurl = 0.10;
        const kb = (1 - bounce) * 0.30;
        p.hipLRx = -kb * 0.55; p.kneeLRx = kb; p.ankleLRx = -kb * 0.45;
        p.hipRRx = -kb * 0.55; p.kneeRRx = kb; p.ankleRRx = -kb * 0.45;
        break;
      }

      case 'greeting': {
        const bow = 0.5 + 0.5 * Math.sin(t * 2.2);
        p.torsoRx = 0.12 * bow;
        p.shRRx = -0.85 - bow * 0.20; p.shRRz = 0.30; p.elRRx = -0.65;
        p.fingerRCurl = 0.08;
        break;
      }

      case 'crouching':
        p.pelvisY = 0.236 + breath * 0.004;
        p.torsoRx = 0.22; p.headRx = -0.18;
        p.hipLRx = -0.88; p.kneeLRx = 1.62; p.ankleLRx = -0.74;
        p.hipRRx = -0.88; p.kneeRRx = 1.62; p.ankleRRx = -0.74;
        p.shLRx = -0.32; p.elLRx = -0.68; p.shRRx = -0.32; p.elRRx = -0.68;
        break;

      case 'sitting':
        p.pelvisY = 0.205 + breath * 0.003; p.pelvisRx = -0.08;
        p.hipLRx = -1.32; p.kneeLRx = 1.38; p.ankleLRx = -0.06;
        p.hipRRx = -1.32; p.kneeRRx = 1.38; p.ankleRRx = -0.06;
        p.shLRx = -0.42; p.elLRx = -0.60; p.shRRx = -0.42; p.elRRx = -0.60;
        break;

      case 'listening':
        p.torsoRx = 0.07;
        p.headRx = Math.max(0, Math.sin(t * 2.5)) * 0.08;
        p.headRz = 0.12;
        p.shLRx = -0.18; p.elLRx = -0.48; p.shRRx = -0.18; p.elRRx = -0.48;
        break;

      case 'charging':
        p.pelvisY = 0.334 + Math.sin(t * 1.1) * 0.003;
        p.torsoRx = 0.08; p.headRx = 0.22;
        p.shLRx = 0.05; p.elLRx = -0.24; p.shRRx = 0.05; p.elRRx = -0.24;
        break;

      case 'talking': {
        const g1 = Math.sin(t * 4.4), g2 = Math.cos(t * 3.2);
        p.torsoRy = g2 * 0.08; p.headRx = g1 * 0.05; p.headRy = g2 * 0.09;
        p.shLRx = -0.52 + g1 * 0.18; p.shLRz = -0.22; p.elLRx = -0.92 + g2 * 0.20;
        p.shRRx = -0.56 - g2 * 0.20; p.shRRz = 0.24; p.elRRx = -0.94 - g1 * 0.22;
        p.fingerLCurl = 0.12; p.fingerRCurl = 0.12;
        break;
      }

      case 'observing':
        p.pelvisY = 0.326; p.torsoRx = 0.18;
        p.headRx = 0.12 + Math.sin(t * 1.3) * 0.04;
        p.hipLRx = -0.16; p.kneeLRx = 0.32; p.ankleLRx = -0.16;
        p.hipRRx = -0.16; p.kneeRRx = 0.32; p.ankleRRx = -0.16;
        p.shLRx = -0.40; p.elLRx = -0.75; p.shRRx = -0.40; p.elRRx = -0.75;
        break;

      case 'pointing':
        p.torsoRy = -0.16; p.headRy = 0.14;
        p.shRRx = -1.40; p.shRRy = 0.16; p.elRRx = -0.10;
        p.fingerRCurl = 0.85; p.fingerRPoint = 1.0;
        break;
    }

    if (exprOffsets) {
      p.headRz += exprOffsets.headTiltZ * 0.65;
      p.headRx += exprOffsets.headPitchX * 0.6;
    }
  }

  _stepSpring(val, vel, target, stiffness, damping, dt) {
    const f = (target - val) * stiffness - vel * damping;
    const nv = vel + f * dt;
    return [val + nv * dt, nv];
  }

  update(dt, state = null, exprOffsets = null) {
    const clampedDt = Math.min(0.06, Math.max(0.0001, dt));
    this.time += clampedDt;

    const extDisable =
      state && typeof state.disableInternalLocomotion === 'boolean'
        ? state.disableInternalLocomotion
        : this.disableInternalLocomotion;

    const walkSpeed = state && typeof state.speed === 'number' ? state.speed : 1.0;
    this.speed = walkSpeed;
    this.phase += clampedDt * (5.2 * Math.max(0.25, walkSpeed));

    this._evaluateTargetPose(this.time, walkSpeed, exprOffsets);

    const blend = 1 - Math.exp(-10.0 * clampedDt);
    const cur = this.currentPose;
    const tgt = this.targetPose;
    for (let i = 0; i < POSE_KEYS.length; i++) {
      const k = POSE_KEYS[i];
      cur[k] += (tgt[k] - cur[k]) * blend;
    }

    const r = this.rig;

    if (!extDisable) {
      r.pelvis.position.set(cur.pelvisX, cur.pelvisY, 0);
      r.pelvis.rotation.set(cur.pelvisRx, cur.pelvisRy, cur.pelvisRz);
      r.legL.hip.rotation.set(cur.hipLRx, 0, cur.hipLRz);
      r.legL.knee.rotation.set(cur.kneeLRx, 0, 0);
      r.legL.ankle.rotation.set(cur.ankleLRx, 0, 0);
      r.legR.hip.rotation.set(cur.hipRRx, 0, cur.hipRRz);
      r.legR.knee.rotation.set(cur.kneeRRx, 0, 0);
      r.legR.ankle.rotation.set(cur.ankleRRx, 0, 0);
    }

    if (!(state && state.lockUpperBody)) {
      r.torso.rotation.set(cur.torsoRx, cur.torsoRy, cur.torsoRz);
      r.armL.shoulder.rotation.set(cur.shLRx, cur.shLRy, cur.shLRz);
      r.armL.elbow.rotation.set(cur.elLRx, 0, 0);
      r.armL.wrist.rotation.set(cur.wrLRx, 0, cur.wrLRz);
      r.armR.shoulder.rotation.set(cur.shRRx, cur.shRRy, cur.shRRz);
      r.armR.elbow.rotation.set(cur.elRRx, 0, 0);
      r.armR.wrist.rotation.set(cur.wrRRx, 0, cur.wrRRz);
      this._applyFingers(r.armL.fingers, -1, cur.fingerLCurl, 0);
      this._applyFingers(r.armR.fingers, 1, cur.fingerRCurl, cur.fingerRPoint);
    }

    let targetHeadRx = cur.headRx;
    let targetHeadRy = cur.headRy;
    let targetHeadRz = cur.headRz;
    if (state && state.headDirection) {
      targetHeadRy = Math.max(-0.9, Math.min(0.9, state.headDirection.yaw || 0));
      targetHeadRx = Math.max(-0.55, Math.min(0.55, state.headDirection.pitch || 0));
      if (typeof state.headDirection.roll === 'number') targetHeadRz = state.headDirection.roll;
    }

    [this.headLagX, this.headLagVx] = this._stepSpring(this.headLagX, this.headLagVx, targetHeadRx, 75, 13, clampedDt);
    [this.headLagY, this.headLagVy] = this._stepSpring(this.headLagY, this.headLagVy, targetHeadRy, 75, 13, clampedDt);
    r.neck.rotation.set(cur.neckRx + this.headLagX * 0.35, cur.neckRy + this.headLagY * 0.35, cur.neckRz);
    r.head.rotation.set(this.headLagX * 0.65, this.headLagY * 0.65, targetHeadRz);

    // Secondary spring bounce on beanie pom-pom (`antenna` node)
    const torsoVelY = (cur.torsoRy - this.prevTorsoRy) / clampedDt;
    const pelvisVelY = (cur.pelvisY - this.prevPelvisY) / clampedDt;
    this.prevTorsoRy = cur.torsoRy;
    this.prevPelvisY = cur.pelvisY;
    [this.pomX, this.pomVx] = this._stepSpring(this.pomX, this.pomVx, Math.max(-0.35, Math.min(0.35, -pelvisVelY * 1.1)), 90, 7.5, clampedDt);
    [this.pomZ, this.pomVz] = this._stepSpring(this.pomZ, this.pomVz, Math.max(-0.35, Math.min(0.35, torsoVelY * 0.12)), 90, 7.5, clampedDt);
    r.antenna.rotation.set(this.pomX, 0, this.pomZ);
  }

  _applyFingers(fingers, side, curl, pointAmount) {
    if (!fingers || fingers.length < 4) return;
    const indexCurl = curl * (1 - pointAmount);
    fingers[0].rotation.z = side * -indexCurl * 0.95;
    fingers[1].rotation.z = side * -curl * 1.05;
    fingers[2].rotation.z = side * -curl * 1.12;
    fingers[3].rotation.set(0.45, 0, side * (-0.35 - curl * 0.45));
  }
}
