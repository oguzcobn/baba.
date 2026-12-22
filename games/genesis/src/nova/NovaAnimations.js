/**
 * Canonical list of all 17 supported GEN-02 NOVA procedural body animations.
 */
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
  greet: 'greeting',
  crouch: 'crouching',
  sit: 'sitting',
  listen: 'listening',
  charge: 'charging',
  talk: 'talking',
  speaking: 'talking',
  observing_an_object: 'observing',
  observe: 'observing',
  pointing_at_an_object: 'pointing',
  point: 'pointing',
});

// Joint keys managed by procedural pose solver (flat scalar array => zero GC allocations)
const POSE_KEYS = [
  'pelvisY', 'pelvisRx', 'pelvisRy', 'pelvisRz', 'pelvisX',
  'torsoRx', 'torsoRy', 'torsoRz',
  'neckRx', 'neckRy', 'neckRz',
  'headRx', 'headRy', 'headRz',
  'shLRx', 'shLRy', 'shLRz', 'elLRx', 'wrLRx', 'wrLRz', 'fingerLCurl',
  'shRRx', 'shRRy', 'shRRz', 'elRRx', 'wrRRx', 'wrRRz', 'fingerRCurl', 'fingerRPoint',
  'hipLRx', 'hipLRz', 'kneeLRx', 'ankleLRx',
  'hipRRx', 'hipRRz', 'kneeRRx', 'ankleRRx',
  'earZ', 'earY',
];

function createPoseMap() {
  const obj = Object.create(null);
  for (let i = 0; i < POSE_KEYS.length; i++) obj[POSE_KEYS[i]] = 0;
  return obj;
}

/**
 * Procedural body & secondary-motion animation controller for GEN-02 NOVA.
 * - Never moves root.position (external controller owns world locomotion).
 * - Supports disableInternalLocomotion mode so external locomotion can drive legs/pelvis
 *   while keeping expressions, ear fins, antenna spring, and head follow-through active.
 */
export class NovaAnimations {
  constructor(rig, options = {}) {
    this.rig = rig;
    this.currentAnimation = 'idle';
    this.disableInternalLocomotion = Boolean(options.disableInternalLocomotion);
    this.time = 0;
    this.phase = 0;
    this.speed = 1.0;

    // Pre-allocated pose buffers (zero per-frame allocations)
    this.currentPose = createPoseMap();
    this.targetPose = createPoseMap();

    // 2nd-order spring-damper states for secondary motion
    this.antX = 0; this.antVx = 0;
    this.antZ = 0; this.antVz = 0;
    this.earLZ = 0; this.earLVz = 0;
    this.earRZ = 0; this.earRVz = 0;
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
    if (resolved !== this.currentAnimation) {
      this.currentAnimation = resolved;
    }
  }

  setInternalLocomotionEnabled(enabled) {
    this.disableInternalLocomotion = !enabled;
  }

  _resetTargetPose() {
    const p = this.targetPose;
    for (let i = 0; i < POSE_KEYS.length; i++) p[POSE_KEYS[i]] = 0;
    p.pelvisY = 0.34;
    p.shLRz = -0.14;
    p.shRRz = 0.14;
    p.elLRx = -0.18;
    p.elRRx = -0.18;
    p.fingerLCurl = 0.25;
    p.fingerRCurl = 0.25;
  }

  _evaluateTargetPose(t, walkSpeed, exprOffsets) {
    this._resetTargetPose();
    const p = this.targetPose;
    const anim = this.currentAnimation;
    const breath = Math.sin(t * 2.1);
    const slowSway = Math.sin(t * 0.85);

    switch (anim) {
      case 'idle': {
        p.pelvisY = 0.34 + breath * 0.003;
        p.pelvisX = slowSway * 0.004;
        p.pelvisRz = -slowSway * 0.018;
        p.torsoRx = breath * 0.018;
        p.torsoRy = Math.sin(t * 0.55) * 0.04;
        p.headRy = Math.sin(t * 0.7) * 0.08;
        p.headRx = breath * 0.025;
        p.shLRx = Math.sin(t * 1.05) * 0.04;
        p.shRRx = -Math.sin(t * 1.05) * 0.04;
        p.shLRz = -0.14 - breath * 0.015;
        p.shRRz = 0.14 + breath * 0.015;
        p.elLRx = -0.20;
        p.elRRx = -0.20;
        break;
      }

      case 'walking': {
        const w = this.phase;
        const s = Math.sin(w);
        const c = Math.cos(w);
        const stride = Math.min(1.35, Math.max(0.45, walkSpeed));
        // Double-frequency vertical bob + lateral weight shift
        p.pelvisY = 0.336 - Math.abs(s) * 0.014 * stride;
        p.pelvisX = c * 0.012 * stride;
        p.pelvisRy = s * 0.09 * stride;
        p.pelvisRz = -c * 0.045 * stride;

        // Counter-rotating torso & arm swing
        p.torsoRx = 0.07 * stride;
        p.torsoRy = -s * 0.12 * stride;
        p.headRy = s * 0.05 * stride;
        p.headRx = -0.04 * stride;

        p.shLRx = s * 0.42 * stride;
        p.shRRx = -s * 0.42 * stride;
        p.elLRx = -0.24 - Math.max(0, -s) * 0.25 * stride;
        p.elRRx = -0.24 - Math.max(0, s) * 0.25 * stride;

        // Articulated leg stride with proper foot clearance & planted stance phase
        const liftL = Math.max(0, -c);
        const liftR = Math.max(0, c);
        p.hipLRx = -s * 0.44 * stride - liftL * 0.12 * stride;
        p.kneeLRx = liftL * 0.72 * stride + 0.08;
        p.ankleLRx = -p.hipLRx * 0.45 - p.kneeLRx * 0.55;

        p.hipRRx = s * 0.44 * stride - liftR * 0.12 * stride;
        p.kneeRRx = liftR * 0.72 * stride + 0.08;
        p.ankleRRx = -p.hipRRx * 0.45 - p.kneeRRx * 0.55;
        break;
      }

      case 'running': {
        const w = this.phase * 1.45;
        const s = Math.sin(w);
        const c = Math.cos(w);
        p.pelvisY = 0.324 - Math.abs(s) * 0.022 + Math.max(0, Math.abs(c) - 0.5) * 0.026;
        p.pelvisX = c * 0.010;
        p.pelvisRy = s * 0.14;
        p.torsoRx = 0.20;
        p.torsoRy = -s * 0.20;
        p.headRx = -0.14;

        p.shLRx = s * 0.85;
        p.shRRx = -s * 0.85;
        p.elLRx = -1.05 - Math.max(0, -s) * 0.28;
        p.elRRx = -1.05 - Math.max(0, s) * 0.28;
        p.fingerLCurl = 0.72;
        p.fingerRCurl = 0.72;

        const liftL = Math.max(0, -c);
        const liftR = Math.max(0, c);
        p.hipLRx = -s * 0.78 - liftL * 0.24;
        p.kneeLRx = liftL * 1.25 + 0.14;
        p.ankleLRx = -p.hipLRx * 0.38 - p.kneeLRx * 0.52;

        p.hipRRx = s * 0.78 - liftR * 0.24;
        p.kneeRRx = liftR * 1.25 + 0.14;
        p.ankleRRx = -p.hipRRx * 0.38 - p.kneeRRx * 0.52;
        p.earZ = -0.18;
        break;
      }

      case 'turning': {
        const w = t * 4.2;
        const step = Math.sin(w);
        p.pelvisY = 0.335 - Math.abs(step) * 0.008;
        p.pelvisRy = Math.sin(t * 1.4) * 0.42;
        p.torsoRy = Math.sin(t * 1.4 + 0.35) * 0.28;
        p.headRy = Math.sin(t * 1.4 + 0.65) * 0.32;
        p.hipLRx = Math.max(0, step) * -0.28;
        p.kneeLRx = Math.max(0, step) * 0.52;
        p.ankleLRx = -p.kneeLRx * 0.5;
        p.hipRRx = Math.max(0, -step) * -0.28;
        p.kneeRRx = Math.max(0, -step) * 0.52;
        p.ankleRRx = -p.kneeRRx * 0.5;
        p.shLRz = -0.22;
        p.shRRz = 0.22;
        break;
      }

      case 'looking_around': {
        const scan = Math.sin(t * 0.95);
        const nod = Math.sin(t * 1.9);
        p.pelvisY = 0.34 + breath * 0.003;
        p.torsoRy = scan * 0.26;
        p.neckRy = scan * 0.22;
        p.headRy = scan * 0.44;
        p.headRx = nod * 0.10 - 0.04;
        p.headRz = -scan * 0.12;
        p.earY = scan * 0.24;
        p.earZ = 0.20;
        p.elLRx = -0.32;
        p.elRRx = -0.32;
        break;
      }

      case 'looking_at_robot': {
        p.pelvisY = 0.34 + breath * 0.003;
        p.torsoRx = 0.05;
        p.torsoRy = 0.08;
        p.headRy = -0.06 + Math.sin(t * 1.2) * 0.05;
        p.headRz = 0.12 + Math.sin(t * 0.9) * 0.04;
        p.headRx = -0.04 + Math.sin(t * 2.4) * 0.04;
        p.shLRx = -0.14;
        p.shRRx = -0.14;
        p.elLRx = -0.45;
        p.elRRx = -0.45;
        p.earZ = 0.22;
        break;
      }

      case 'waving': {
        const wave = Math.sin(t * 8.5);
        p.pelvisY = 0.342 + Math.sin(t * 4.25) * 0.005;
        p.torsoRz = -0.08;
        p.torsoRy = 0.10;
        p.headRz = 0.12;
        p.headRx = -0.05;
        // Right arm raised high waving
        p.shRRx = -2.45;
        p.shRRz = 0.42 + wave * 0.14;
        p.elRRx = -0.45 + wave * 0.24;
        p.wrRRz = wave * 0.32;
        p.fingerRCurl = 0.04;
        // Left arm relaxed counterbalance
        p.shLRz = -0.24;
        p.elLRx = -0.34;
        p.earZ = 0.32;
        break;
      }

      case 'thinking': {
        p.pelvisY = 0.338 + breath * 0.002;
        p.torsoRx = 0.06;
        p.torsoRz = -0.05;
        p.headRx = -0.10;
        p.headRy = 0.18;
        p.headRz = 0.14;
        // Right hand brought near chin
        p.shRRx = -1.12;
        p.shRRy = -0.32;
        p.shRRz = 0.18;
        p.elRRx = -1.32;
        p.wrRRx = 0.25 + Math.sin(t * 3.0) * 0.08;
        p.fingerRCurl = 0.55;
        // Left arm folded lightly across waist
        p.shLRx = -0.35;
        p.shLRy = 0.35;
        p.elLRx = -0.85;
        p.earZ = 0.10;
        break;
      }

      case 'celebrating': {
        const bounce = Math.abs(Math.sin(t * 6.5));
        const sway = Math.sin(t * 3.25);
        p.pelvisY = 0.326 + bounce * 0.036;
        p.torsoRx = -0.06;
        p.torsoRz = sway * 0.12;
        p.headRx = -0.14;
        p.headRz = -sway * 0.10;
        p.shLRx = -2.62;
        p.shLRz = -0.46 - bounce * 0.12;
        p.elLRx = -0.25 - bounce * 0.22;
        p.shRRx = -2.62;
        p.shRRz = 0.46 + bounce * 0.12;
        p.elRRx = -0.25 - bounce * 0.22;
        p.fingerLCurl = 0.05;
        p.fingerRCurl = 0.05;
        // Springy knees on landing
        const kneeBend = (1 - bounce) * 0.28;
        p.hipLRx = -kneeBend * 0.55;
        p.kneeLRx = kneeBend;
        p.ankleLRx = -kneeBend * 0.45;
        p.hipRRx = -kneeBend * 0.55;
        p.kneeRRx = kneeBend;
        p.ankleRRx = -kneeBend * 0.45;
        p.earZ = 0.44 + bounce * 0.14;
        break;
      }

      case 'greeting': {
        const bow = 0.5 + 0.5 * Math.sin(t * 2.2);
        p.pelvisY = 0.338 - bow * 0.008;
        p.torsoRx = 0.14 * bow;
        p.headRx = -0.08 * bow;
        p.headRz = 0.10;
        p.shRRx = -0.88 - bow * 0.22;
        p.shRRz = 0.34;
        p.elRRx = -0.68;
        p.wrRRz = -0.20;
        p.fingerRCurl = 0.06;
        p.shLRx = -0.26;
        p.elLRx = -0.48;
        p.earZ = 0.32;
        break;
      }

      case 'crouching': {
        // Deep balanced crouch keeping feet flat at y = 0
        p.pelvisY = 0.235 + breath * 0.004;
        p.torsoRx = 0.24;
        p.headRx = -0.20;
        p.hipLRx = -0.88;
        p.kneeLRx = 1.62;
        p.ankleLRx = -0.74;
        p.hipRRx = -0.88;
        p.kneeRRx = 1.62;
        p.ankleRRx = -0.74;
        p.shLRx = -0.35;
        p.shLRz = -0.28;
        p.elLRx = -0.72;
        p.shRRx = -0.35;
        p.shRRz = 0.28;
        p.elRRx = -0.72;
        p.earZ = -0.14;
        break;
      }

      case 'sitting': {
        p.pelvisY = 0.205 + breath * 0.003;
        p.pelvisRx = -0.08;
        p.torsoRx = 0.06;
        p.headRx = 0.02 + Math.sin(t * 0.9) * 0.03;
        p.hipLRx = -1.32;
        p.hipLRz = -0.10;
        p.kneeLRx = 1.38;
        p.ankleLRx = -0.06;
        p.hipRRx = -1.32;
        p.hipRRz = 0.10;
        p.kneeRRx = 1.38;
        p.ankleRRx = -0.06;
        p.shLRx = -0.45;
        p.elLRx = -0.62;
        p.shRRx = -0.45;
        p.elRRx = -0.62;
        p.fingerLCurl = 0.38;
        p.fingerRCurl = 0.38;
        break;
      }

      case 'listening': {
        const nod = Math.max(0, Math.sin(t * 2.6)) * 0.08;
        p.pelvisY = 0.34 + breath * 0.002;
        p.torsoRx = 0.08;
        p.headRx = nod - 0.02;
        p.headRz = 0.14;
        p.shLRx = -0.18;
        p.elLRx = -0.52;
        p.shRRx = -0.18;
        p.elRRx = -0.52;
        p.earZ = 0.34;
        p.earY = 0.26;
        break;
      }

      case 'charging': {
        const slowBreath = Math.sin(t * 1.1);
        p.pelvisY = 0.332 + slowBreath * 0.003;
        p.torsoRx = 0.10;
        p.headRx = 0.26 + slowBreath * 0.03;
        p.shLRx = 0.06;
        p.shLRz = -0.08;
        p.elLRx = -0.26;
        p.shRRx = 0.06;
        p.shRRz = 0.08;
        p.elRRx = -0.26;
        p.hipLRx = -0.12;
        p.kneeLRx = 0.24;
        p.ankleLRx = -0.12;
        p.hipRRx = -0.12;
        p.kneeRRx = 0.24;
        p.ankleRRx = -0.12;
        p.earZ = -0.30;
        break;
      }

      case 'talking': {
        const g1 = Math.sin(t * 4.2);
        const g2 = Math.cos(t * 3.1);
        p.pelvisY = 0.34 + breath * 0.003;
        p.torsoRy = g2 * 0.08;
        p.torsoRx = 0.04;
        p.headRx = g1 * 0.06;
        p.headRy = g2 * 0.10;
        p.shLRx = -0.52 + g1 * 0.18;
        p.shLRz = -0.24 - Math.abs(g2) * 0.10;
        p.elLRx = -0.92 + g2 * 0.22;
        p.wrLRz = g1 * 0.20;
        p.shRRx = -0.58 - g2 * 0.20;
        p.shRRz = 0.26 + Math.abs(g1) * 0.10;
        p.elRRx = -0.96 - g1 * 0.24;
        p.wrRRz = -g2 * 0.22;
        p.fingerLCurl = 0.12;
        p.fingerRCurl = 0.12;
        p.earZ = 0.16;
        break;
      }

      case 'observing': {
        p.pelvisY = 0.326 + breath * 0.002;
        p.torsoRx = 0.20;
        p.headRx = 0.12 + Math.sin(t * 1.4) * 0.04;
        p.headRy = Math.sin(t * 0.8) * 0.16;
        p.headRz = 0.09;
        p.hipLRx = -0.18;
        p.kneeLRx = 0.36;
        p.ankleLRx = -0.18;
        p.hipRRx = -0.18;
        p.kneeRRx = 0.36;
        p.ankleRRx = -0.18;
        p.shLRx = -0.42;
        p.elLRx = -0.78;
        p.shRRx = -0.42;
        p.elRRx = -0.78;
        p.earZ = 0.26;
        p.earY = 0.28;
        break;
      }

      case 'pointing': {
        p.pelvisY = 0.34 + breath * 0.002;
        p.torsoRy = -0.18;
        p.torsoRx = 0.04;
        p.headRy = 0.16;
        p.headRx = -0.04;
        // Right arm extended cleanly forward with index finger extended
        p.shRRx = -1.42 + Math.sin(t * 2.2) * 0.03;
        p.shRRy = 0.16;
        p.shRRz = 0.10;
        p.elRRx = -0.10;
        p.wrRRx = 0.08;
        p.fingerRCurl = 0.85;
        p.fingerRPoint = 1.0; // index finger extended straight!
        // Left arm counterbalanced
        p.shLRx = 0.12;
        p.shLRz = -0.20;
        p.elLRx = -0.35;
        p.earZ = 0.22;
        break;
      }

      default:
        break;
    }

    // Blend expressive facial engine physical offsets softly on top
    if (exprOffsets) {
      p.earZ += exprOffsets.earZ * 0.65;
      p.earY += exprOffsets.earY * 0.65;
      p.headRz += exprOffsets.headTiltZ * 0.7;
      p.headRx += exprOffsets.headPitchX * 0.6;
    }
  }

  _stepSpring(val, vel, target, stiffness, damping, dt) {
    const force = (target - val) * stiffness - vel * damping;
    const nextVel = vel + force * dt;
    const nextVal = val + nextVel * dt;
    return [nextVal, nextVel];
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

    // Smooth cross-fade damping between poses
    const blend = 1 - Math.exp(-10.0 * clampedDt);
    const cur = this.currentPose;
    const tgt = this.targetPose;
    for (let i = 0; i < POSE_KEYS.length; i++) {
      const k = POSE_KEYS[i];
      cur[k] += (tgt[k] - cur[k]) * blend;
    }

    const r = this.rig;

    // 1. Locomotion joints (pelvis + legs) — skipped when external locomotion owns them!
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

    // 2. Torso & Arms (kept active unless explicitly overridden by external state.lockUpperBody)
    if (!(state && state.lockUpperBody)) {
      r.torso.rotation.set(cur.torsoRx, cur.torsoRy, cur.torsoRz);

      r.armL.shoulder.rotation.set(cur.shLRx, cur.shLRy, cur.shLRz);
      r.armL.elbow.rotation.set(cur.elLRx, 0, 0);
      r.armL.wrist.rotation.set(cur.wrLRx, 0, cur.wrLRz);

      r.armR.shoulder.rotation.set(cur.shRRx, cur.shRRy, cur.shRRz);
      r.armR.elbow.rotation.set(cur.elRRx, 0, 0);
      r.armR.wrist.rotation.set(cur.wrRRx, 0, cur.wrRRz);

      // Articulated 3 fingers + 1 thumb curling & pointing
      this._applyFingers(r.armL.fingers, -1, cur.fingerLCurl, 0);
      this._applyFingers(r.armR.fingers, 1, cur.fingerRCurl, cur.fingerRPoint);
    }

    // 3. Head & Neck (supports external headDirection override + spring follow-through)
    let targetHeadRx = cur.headRx;
    let targetHeadRy = cur.headRy;
    let targetHeadRz = cur.headRz;
    if (state && state.headDirection) {
      targetHeadRy = Math.max(-0.9, Math.min(0.9, state.headDirection.yaw || 0));
      targetHeadRx = Math.max(-0.55, Math.min(0.55, state.headDirection.pitch || 0));
      if (typeof state.headDirection.roll === 'number') {
        targetHeadRz = Math.max(-0.45, Math.min(0.45, state.headDirection.roll));
      }
    }

    [this.headLagX, this.headLagVx] = this._stepSpring(this.headLagX, this.headLagVx, targetHeadRx, 75, 13, clampedDt);
    [this.headLagY, this.headLagVy] = this._stepSpring(this.headLagY, this.headLagVy, targetHeadRy, 75, 13, clampedDt);

    r.neck.rotation.set(cur.neckRx + this.headLagX * 0.35, cur.neckRy + this.headLagY * 0.35, cur.neckRz);
    r.head.rotation.set(this.headLagX * 0.65, this.headLagY * 0.65, targetHeadRz);

    // 4. Secondary Spring Motion — Ear Fins & Communication Antenna
    const torsoVelY = (cur.torsoRy - this.prevTorsoRy) / clampedDt;
    const pelvisVelY = (cur.pelvisY - this.prevPelvisY) / clampedDt;
    this.prevTorsoRy = cur.torsoRy;
    this.prevPelvisY = cur.pelvisY;

    // Ear fins respond to expression + micro-flutter + inertial drag
    const earFlutter = Math.sin(this.time * 3.4) * 0.025;
    const targetEarL = cur.earZ + earFlutter;
    const targetEarR = cur.earZ - earFlutter;
    [this.earLZ, this.earLVz] = this._stepSpring(this.earLZ, this.earLVz, targetEarL, 68, 9.5, clampedDt);
    [this.earRZ, this.earRVz] = this._stepSpring(this.earRZ, this.earRVz, targetEarR, 68, 9.5, clampedDt);

    r.earLeft.rotation.set(0, cur.earY, -this.earLZ);
    r.earRight.rotation.set(0, -cur.earY, this.earRZ);

    // Antenna spring lags behind body bounce, head motion & turning inertia
    const antTargetX = Math.max(-0.45, Math.min(0.45, -pelvisVelY * 1.4 - this.headLagVx * 0.14 + Math.sin(this.time * 2.8) * 0.04));
    const antTargetZ = Math.max(-0.45, Math.min(0.45, torsoVelY * 0.14 + this.headLagVy * 0.12 + Math.cos(this.time * 2.1) * 0.03));
    [this.antX, this.antVx] = this._stepSpring(this.antX, this.antVx, antTargetX, 95, 7.2, clampedDt);
    [this.antZ, this.antVz] = this._stepSpring(this.antZ, this.antVz, antTargetZ, 95, 7.2, clampedDt);
    r.antenna.rotation.set(this.antX, 0, this.antZ);
  }

  _applyFingers(fingers, side, curl, pointAmount) {
    if (!fingers || fingers.length < 4) return;
    // fingers[0]=index, [1]=middle, [2]=ring, [3]=thumb
    const indexCurl = curl * (1 - pointAmount);
    fingers[0].rotation.z = side * -indexCurl * 0.95;
    fingers[1].rotation.z = side * -curl * 1.05;
    fingers[2].rotation.z = side * -curl * 1.12;
    fingers[3].rotation.set(0.45, 0, side * (-0.35 - curl * 0.45));
  }
}
