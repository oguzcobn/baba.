import * as THREE from 'three';

/**
 * Canonical list of all 15 supported GEN-02 NOVA expressions.
 */
export const EXPRESSION_NAMES = Object.freeze([
  'neutral',
  'happy',
  'curious',
  'surprised',
  'confused',
  'thinking',
  'excited',
  'sad',
  'sleepy',
  'charging',
  'listening',
  'speaking',
  'focused',
  'uncertain',
  'greeting',
]);

const EXPRESSION_ALIASES = Object.freeze({
  friendly_greeting: 'greeting',
  'friendly greeting': 'greeting',
  friendly: 'greeting',
  greet: 'greeting',
});

/**
 * Parameter presets for each expression.
 * Every numeric parameter transitions smoothly via exponential damping.
 */
const PRESETS = {
  neutral: {
    scaleX: 1.0, scaleY: 1.0, asymScale: 0.0,
    upperLid: 0.04, lowerLid: 0.02, lidTilt: 0.0,
    smileCurve: 0.0, pupilScale: 1.0,
    browY: 0.0, browAngle: 0.0, browAsym: 0.0, browAlpha: 0.45,
    glow: 1.0, tint: 0.0, // 0 = cyan, 1 = violet, -1 = warm amber/pink
    sparkle: 0.0, blush: 0.0, scanOverlay: 0.0,
    earZ: 0.0, earY: 0.0, headTiltZ: 0.0, headPitchX: 0.0,
  },
  happy: {
    scaleX: 1.12, scaleY: 0.88, asymScale: 0.0,
    upperLid: 0.0, lowerLid: 0.52, lidTilt: 0.0,
    smileCurve: 1.0, pupilScale: 1.08,
    browY: 0.22, browAngle: 0.12, browAsym: 0.0, browAlpha: 0.72,
    glow: 1.18, tint: 0.05,
    sparkle: 0.55, blush: 0.65, scanOverlay: 0.0,
    earZ: 0.26, earY: 0.14, headTiltZ: 0.06, headPitchX: -0.04,
  },
  curious: {
    scaleX: 1.06, scaleY: 1.10, asymScale: 0.18,
    upperLid: 0.0, lowerLid: 0.04, lidTilt: -0.08,
    smileCurve: 0.15, pupilScale: 1.16,
    browY: 0.28, browAngle: -0.08, browAsym: 0.35, browAlpha: 0.85,
    glow: 1.12, tint: 0.18,
    sparkle: 0.3, blush: 0.0, scanOverlay: 0.15,
    earZ: 0.22, earY: 0.26, headTiltZ: 0.18, headPitchX: -0.05,
  },
  surprised: {
    scaleX: 1.18, scaleY: 1.28, asymScale: 0.0,
    upperLid: -0.10, lowerLid: -0.05, lidTilt: 0.0,
    smileCurve: 0.0, pupilScale: 0.68,
    browY: 0.48, browAngle: 0.06, browAsym: 0.0, browAlpha: 0.92,
    glow: 1.32, tint: 0.0,
    sparkle: 0.4, blush: 0.0, scanOverlay: 0.0,
    earZ: 0.42, earY: -0.10, headTiltZ: 0.0, headPitchX: -0.10,
  },
  confused: {
    scaleX: 0.96, scaleY: 0.98, asymScale: -0.22,
    upperLid: 0.16, lowerLid: 0.10, lidTilt: 0.14,
    smileCurve: -0.12, pupilScale: 0.92,
    browY: 0.05, browAngle: 0.18, browAsym: -0.45, browAlpha: 0.90,
    glow: 0.95, tint: 0.45,
    sparkle: 0.0, blush: 0.0, scanOverlay: 0.1,
    earZ: -0.12, earY: -0.18, headTiltZ: -0.20, headPitchX: 0.04,
  },
  thinking: {
    scaleX: 0.98, scaleY: 0.82, asymScale: 0.08,
    upperLid: 0.26, lowerLid: 0.18, lidTilt: 0.05,
    smileCurve: 0.0, pupilScale: 0.94,
    browY: 0.10, browAngle: -0.12, browAsym: 0.28, browAlpha: 0.82,
    glow: 1.02, tint: 0.65,
    sparkle: 0.0, blush: 0.0, scanOverlay: 0.65,
    earZ: 0.08, earY: -0.16, headTiltZ: 0.12, headPitchX: -0.08,
  },
  excited: {
    scaleX: 1.22, scaleY: 1.18, asymScale: 0.0,
    upperLid: -0.06, lowerLid: 0.34, lidTilt: 0.0,
    smileCurve: 0.85, pupilScale: 1.22,
    browY: 0.42, browAngle: 0.14, browAsym: 0.0, browAlpha: 0.95,
    glow: 1.38, tint: 0.12,
    sparkle: 1.0, blush: 0.85, scanOverlay: 0.0,
    earZ: 0.46, earY: 0.22, headTiltZ: 0.08, headPitchX: -0.09,
  },
  sad: {
    scaleX: 0.92, scaleY: 0.78, asymScale: 0.0,
    upperLid: 0.36, lowerLid: 0.06, lidTilt: -0.34,
    smileCurve: -0.35, pupilScale: 1.05,
    browY: -0.10, browAngle: -0.38, browAsym: 0.0, browAlpha: 0.86,
    glow: 0.72, tint: 0.78,
    sparkle: 0.0, blush: 0.0, scanOverlay: 0.0,
    earZ: -0.44, earY: -0.24, headTiltZ: -0.08, headPitchX: 0.16,
  },
  sleepy: {
    scaleX: 1.04, scaleY: 0.50, asymScale: 0.0,
    upperLid: 0.62, lowerLid: 0.18, lidTilt: -0.08,
    smileCurve: 0.05, pupilScale: 0.86,
    browY: -0.22, browAngle: -0.10, browAsym: 0.0, browAlpha: 0.55,
    glow: 0.58, tint: 0.62,
    sparkle: 0.0, blush: 0.2, scanOverlay: 0.0,
    earZ: -0.36, earY: -0.20, headTiltZ: 0.06, headPitchX: 0.18,
  },
  charging: {
    scaleX: 1.02, scaleY: 0.42, asymScale: 0.0,
    upperLid: 0.72, lowerLid: 0.28, lidTilt: 0.0,
    smileCurve: 0.45, pupilScale: 0.80,
    browY: -0.18, browAngle: 0.05, browAsym: 0.0, browAlpha: 0.30,
    glow: 0.82, tint: 0.25,
    sparkle: 0.0, blush: 0.0, scanOverlay: 1.0,
    earZ: -0.26, earY: -0.12, headTiltZ: 0.0, headPitchX: 0.20,
  },
  listening: {
    scaleX: 1.04, scaleY: 1.06, asymScale: 0.04,
    upperLid: 0.02, lowerLid: 0.08, lidTilt: 0.0,
    smileCurve: 0.22, pupilScale: 1.12,
    browY: 0.18, browAngle: 0.06, browAsym: 0.08, browAlpha: 0.75,
    glow: 1.10, tint: 0.08,
    sparkle: 0.2, blush: 0.15, scanOverlay: 0.25,
    earZ: 0.34, earY: 0.32, headTiltZ: 0.10, headPitchX: -0.03,
  },
  speaking: {
    scaleX: 1.05, scaleY: 1.02, asymScale: 0.0,
    upperLid: 0.03, lowerLid: 0.14, lidTilt: 0.0,
    smileCurve: 0.35, pupilScale: 1.05,
    browY: 0.16, browAngle: 0.08, browAsym: 0.05, browAlpha: 0.78,
    glow: 1.18, tint: 0.10,
    sparkle: 0.25, blush: 0.25, scanOverlay: 0.0,
    earZ: 0.16, earY: 0.12, headTiltZ: 0.04, headPitchX: -0.02,
  },
  focused: {
    scaleX: 1.06, scaleY: 0.76, asymScale: 0.0,
    upperLid: 0.28, lowerLid: 0.16, lidTilt: 0.26,
    smileCurve: 0.0, pupilScale: 0.82,
    browY: -0.14, browAngle: 0.34, browAsym: 0.0, browAlpha: 0.95,
    glow: 1.14, tint: 0.30,
    sparkle: 0.0, blush: 0.0, scanOverlay: 0.35,
    earZ: 0.12, earY: 0.28, headTiltZ: 0.0, headPitchX: 0.06,
  },
  uncertain: {
    scaleX: 0.94, scaleY: 0.92, asymScale: -0.12,
    upperLid: 0.18, lowerLid: 0.08, lidTilt: -0.16,
    smileCurve: -0.18, pupilScale: 0.90,
    browY: 0.04, browAngle: -0.22, browAsym: 0.26, browAlpha: 0.85,
    glow: 0.88, tint: 0.55,
    sparkle: 0.0, blush: 0.0, scanOverlay: 0.12,
    earZ: -0.18, earY: -0.14, headTiltZ: -0.12, headPitchX: 0.05,
  },
  greeting: {
    scaleX: 1.16, scaleY: 0.94, asymScale: 0.0,
    upperLid: 0.0, lowerLid: 0.44, lidTilt: 0.0,
    smileCurve: 0.92, pupilScale: 1.14,
    browY: 0.30, browAngle: 0.14, browAsym: 0.0, browAlpha: 0.84,
    glow: 1.24, tint: 0.06,
    sparkle: 0.75, blush: 0.72, scanOverlay: 0.0,
    earZ: 0.36, earY: 0.24, headTiltZ: 0.11, headPitchX: -0.05,
  },
};

const PARAM_KEYS = Object.keys(PRESETS.neutral);

/**
 * Real-time procedural digital facial expression engine for GEN-02 NOVA.
 * Renders a 1024x512 CanvasTexture at interactive frame rates with zero per-frame allocations.
 */
export class NovaExpressions {
  constructor(faceDisplayMaterial, eyeLeftGroup, eyeRightGroup) {
    this.material = faceDisplayMaterial;
    this.eyeLeft = eyeLeftGroup;
    this.eyeRight = eyeRightGroup;

    this.width = 1024;
    this.height = 512;
    this.hasCanvas = typeof document !== 'undefined' && typeof document.createElement === 'function';

    if (this.hasCanvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      this.ctx = this.canvas.getContext('2d');
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.anisotropy = 4;
      this.material.map = this.texture;
      this.material.emissiveMap = this.texture;
      this.material.needsUpdate = true;
    } else {
      this.canvas = null;
      this.ctx = null;
      this.texture = null;
    }

    this.currentName = 'neutral';
    this.intensity = 1.0;
    this.moodTimer = 0;
    this.baseExpression = 'neutral';

    // Current & target interpolated parameters
    this.current = { ...PRESETS.neutral };
    this.target = { ...PRESETS.neutral };

    // Gaze & pupil tracking (normalized [-1, 1])
    this.gazeTargetX = 0;
    this.gazeTargetY = 0;
    this.gazeX = 0;
    this.gazeY = 0;
    this.hasExplicitEyeTarget = false;
    this.worldEyeTarget = new THREE.Vector3();
    this._localTarget = new THREE.Vector3();
    this._invHeadMat = new THREE.Matrix4();

    // Natural asymmetric blinking state
    this.blinkTimer = 2.4;
    this.blinkPhaseL = 0;
    this.blinkPhaseR = 0;
    this.blinkActive = false;
    this.blinkTime = 0;
    this.blinkDuration = 0.16;
    this.blinkAsymDelay = 0.022;
    this.doubleBlinkQueued = false;

    // Micro-saccade & speaking/energy state
    this.saccadeTimer = 1.2;
    this.saccadeX = 0;
    this.saccadeY = 0;
    this.isSpeaking = false;
    this.speakEnvelope = 0;
    this.energy = 1.0;
    this.time = 0;
    this.renderAccum = 0;

    // Expressive physical coupling outputs (read by NovaAnimations)
    this.physicalOffsets = {
      earZ: 0,
      earY: 0,
      headTiltZ: 0,
      headPitchX: 0,
      ledBrightness: 1.0,
    };

    if (this.hasCanvas) {
      this._renderFace();
    }
  }

  _resolveName(name) {
    if (!name || typeof name !== 'string') return 'neutral';
    const key = name.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const resolved = EXPRESSION_ALIASES[key] || key;
    return PRESETS[resolved] ? resolved : 'neutral';
  }

  setExpression(name, intensity = 1.0) {
    const resolved = this._resolveName(name);
    this.currentName = resolved;
    this.baseExpression = resolved;
    this.intensity = Math.max(0, Math.min(1.5, Number.isFinite(intensity) ? intensity : 1.0));
    this.moodTimer = 0;
    this._recomputeTarget();
  }

  setMood(name, duration = 4.0) {
    const resolved = this._resolveName(name);
    this.currentName = resolved;
    this.intensity = 1.0;
    this.moodTimer = Math.max(0, duration);
    this._recomputeTarget();
  }

  setSpeaking(speaking) {
    this.isSpeaking = Boolean(speaking);
  }

  setEnergy(value) {
    this.energy = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1.0));
  }

  /**
   * Accepts a THREE.Vector3 / {x,y,z} world target, {x,y} normalized gaze, or null to clear.
   */
  setEyeTarget(target) {
    if (!target) {
      this.hasExplicitEyeTarget = false;
      this.gazeTargetX = 0;
      this.gazeTargetY = 0;
      return;
    }
    if (typeof target.z === 'number') {
      this.hasExplicitEyeTarget = true;
      this.worldEyeTarget.set(target.x || 0, target.y || 0, target.z || 0);
    } else if (typeof target.x === 'number' || typeof target.y === 'number') {
      this.hasExplicitEyeTarget = false;
      this.gazeTargetX = Math.max(-1, Math.min(1, target.x || 0));
      this.gazeTargetY = Math.max(-1, Math.min(1, target.y || 0));
    }
  }

  _recomputeTarget() {
    const neutral = PRESETS.neutral;
    const preset = PRESETS[this.currentName] || neutral;
    const w = this.intensity;
    for (let i = 0; i < PARAM_KEYS.length; i++) {
      const k = PARAM_KEYS[i];
      this.target[k] = neutral[k] + (preset[k] - neutral[k]) * w;
    }
  }

  update(dt, headObject = null) {
    const clampedDt = Math.min(0.1, Math.max(0.0001, dt));
    this.time += clampedDt;

    // Timed mood decay back to base expression
    if (this.moodTimer > 0) {
      this.moodTimer -= clampedDt;
      if (this.moodTimer <= 0) {
        this.currentName = this.baseExpression;
        this._recomputeTarget();
      }
    }

    // Smooth exponential interpolation of expression parameters
    const alpha = 1 - Math.exp(-8.5 * clampedDt);
    for (let i = 0; i < PARAM_KEYS.length; i++) {
      const k = PARAM_KEYS[i];
      this.current[k] += (this.target[k] - this.current[k]) * alpha;
    }

    // World-space eye target projection into head-local normalized gaze
    if (this.hasExplicitEyeTarget && headObject) {
      headObject.updateMatrixWorld(false);
      this._invHeadMat.copy(headObject.matrixWorld).invert();
      this._localTarget.copy(this.worldEyeTarget).applyMatrix4(this._invHeadMat);
      const distZ = Math.max(0.25, Math.abs(this._localTarget.z));
      this.gazeTargetX = Math.max(-1, Math.min(1, this._localTarget.x / (distZ * 0.65)));
      this.gazeTargetY = Math.max(-1, Math.min(1, this._localTarget.y / (distZ * 0.55)));
    }

    // Subtle organic micro-saccades when not locked
    this.saccadeTimer -= clampedDt;
    if (this.saccadeTimer <= 0) {
      this.saccadeTimer = 1.4 + Math.random() * 2.4;
      if (this.currentName === 'thinking') {
        this.saccadeX = 0.45 + (Math.random() - 0.5) * 0.2;
        this.saccadeY = 0.35 + (Math.random() - 0.5) * 0.15;
      } else if (this.currentName === 'curious') {
        this.saccadeX = (Math.random() - 0.5) * 0.5;
        this.saccadeY = (Math.random() - 0.5) * 0.25;
      } else {
        this.saccadeX = (Math.random() - 0.5) * 0.16;
        this.saccadeY = (Math.random() - 0.5) * 0.10;
      }
    }

    const gxTarget = Math.max(-1, Math.min(1, this.gazeTargetX + (this.hasExplicitEyeTarget ? this.saccadeX * 0.18 : this.saccadeX)));
    const gyTarget = Math.max(-1, Math.min(1, this.gazeTargetY + (this.hasExplicitEyeTarget ? this.saccadeY * 0.18 : this.saccadeY)));
    const gazeAlpha = 1 - Math.exp(-12.0 * clampedDt);
    this.gazeX += (gxTarget - this.gazeX) * gazeAlpha;
    this.gazeY += (gyTarget - this.gazeY) * gazeAlpha;

    // Synchronize physical eyeLeft / eyeRight THREE.Group transforms
    if (this.eyeLeft && this.eyeRight) {
      const yaw = this.gazeX * 0.24;
      const pitch = -this.gazeY * 0.18;
      this.eyeLeft.rotation.set(pitch, yaw, 0);
      this.eyeRight.rotation.set(pitch, yaw, 0);
    }

    // Natural asymmetric blinking
    if (!this.blinkActive) {
      this.blinkTimer -= clampedDt;
      if (this.blinkTimer <= 0) {
        this.blinkActive = true;
        this.blinkTime = 0;
        this.blinkAsymDelay = (Math.random() - 0.5) * 0.032; // subtle L/R asymmetry
        this.doubleBlinkQueued = Math.random() < 0.18;
        this.blinkTimer = this.currentName === 'sleepy' ? 1.8 + Math.random() * 1.5 : 2.6 + Math.random() * 3.4;
      }
      this.blinkPhaseL = 0;
      this.blinkPhaseR = 0;
    } else {
      this.blinkTime += clampedDt;
      const tL = Math.max(0, Math.min(1, this.blinkTime / this.blinkDuration));
      const tR = Math.max(0, Math.min(1, (this.blinkTime - Math.abs(this.blinkAsymDelay)) / this.blinkDuration));
      const bell = (t) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI));
      this.blinkPhaseL = this.blinkAsymDelay >= 0 ? bell(tL) : bell(tR);
      this.blinkPhaseR = this.blinkAsymDelay >= 0 ? bell(tR) : bell(tL);

      if (this.blinkTime >= this.blinkDuration + Math.abs(this.blinkAsymDelay) + 0.02) {
        this.blinkActive = false;
        this.blinkPhaseL = 0;
        this.blinkPhaseR = 0;
        if (this.doubleBlinkQueued) {
          this.doubleBlinkQueued = false;
          this.blinkTimer = 0.12;
        }
      }
    }

    // Speaking vocal envelope
    const speakActive = this.isSpeaking || this.currentName === 'speaking';
    const speakTarget = speakActive
      ? 0.45 + 0.55 * Math.abs(Math.sin(this.time * 13.5) * Math.cos(this.time * 5.7))
      : 0;
    this.speakEnvelope += (speakTarget - this.speakEnvelope) * (1 - Math.exp(-18 * clampedDt));

    // Update physical coupling offsets
    this.physicalOffsets.earZ = this.current.earZ;
    this.physicalOffsets.earY = this.current.earY;
    this.physicalOffsets.headTiltZ = this.current.headTiltZ;
    this.physicalOffsets.headPitchX = this.current.headPitchX;
    this.physicalOffsets.ledBrightness = this.current.glow + this.speakEnvelope * 0.18;

    if (this.material) {
      this.material.emissiveIntensity = 0.92 * this.physicalOffsets.ledBrightness;
    }

    // Re-render procedural face canvas (capped at ~60Hz for mobile efficiency)
    if (this.hasCanvas) {
      this.renderAccum += clampedDt;
      if (this.renderAccum >= 1 / 60) {
        this.renderAccum = 0;
        this._renderFace();
      }
    }
  }

  _lerpColorHex(tint) {
    // Blends emissiveCyan (#68F5E5) -> emissiveViolet (#AC79FF)
    const t = Math.max(0, Math.min(1, tint));
    const r = Math.round(104 + (172 - 104) * t);
    const g = Math.round(245 + (121 - 245) * t);
    const b = Math.round(229 + (255 - 229) * t);
    return `rgb(${r},${g},${b})`;
  }

  _renderFace() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const p = this.current;

    // 1. Deep OLED smoked-glass backing
    ctx.fillStyle = '#070a14';
    ctx.fillRect(0, 0, w, h);

    // Subtle OLED pixel micro-grid vignette
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 40, w * 0.5, h * 0.5, w * 0.55);
    bgGrad.addColorStop(0, 'rgba(38, 42, 74, 0.28)');
    bgGrad.addColorStop(1, 'rgba(5, 7, 14, 0.92)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const primaryColor = this._lerpColorHex(p.tint);
    const accentColor = this._lerpColorHex(Math.min(1, p.tint + 0.55));

    // 2. Render Left & Right Digital Eyes
    const eyeSpan = 212;
    const baseY = h * 0.48;
    const gazePxX = this.gazeX * 56;
    const gazePxY = -this.gazeY * 36;

    for (let idx = 0; idx < 2; idx++) {
      const side = idx === 0 ? -1 : 1; // -1 left, +1 right
      const cx = w * 0.5 + side * eyeSpan + gazePxX;
      const cy = baseY + gazePxY;
      const blink = idx === 0 ? this.blinkPhaseL : this.blinkPhaseR;

      const asym = 1 + side * p.asymScale;
      const rx = 74 * p.scaleX * asym;
      const openFactor = Math.max(0.06, 1 - blink * 0.94);
      const ry = 88 * p.scaleY * asym * openFactor;

      ctx.save();
      ctx.translate(cx, cy);

      // Soft outer optical bloom halo
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 32 * p.glow;

      if (p.smileCurve > 0.65 && blink < 0.4) {
        // Expressive happy crescent arc eye
        const arcH = Math.max(18, ry * 0.72);
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-rx * 0.85, arcH * 0.28);
        ctx.quadraticCurveTo(0, -arcH * 0.95, rx * 0.85, arcH * 0.28);
        ctx.stroke();

        // Inner bright core highlight
        ctx.shadowBlur = 8;
        ctx.strokeStyle = '#e8ffff';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.72, arcH * 0.16);
        ctx.quadraticCurveTo(0, -arcH * 0.78, rx * 0.72, arcH * 0.16);
        ctx.stroke();
      } else {
        // Organic super-rounded digital eye with upper/lower eyelid clipping
        ctx.beginPath();
        ctx.roundRect(-rx, -ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.72);
        ctx.save();
        ctx.clip();

        // Main luminescent iris fill
        const irisGrad = ctx.createRadialGradient(
          this.gazeX * 16,
          -this.gazeY * 14 - ry * 0.15,
          10,
          0,
          0,
          Math.max(rx, ry) * 1.2
        );
        irisGrad.addColorStop(0, '#ecfffd');
        irisGrad.addColorStop(0.42, primaryColor);
        irisGrad.addColorStop(1, accentColor);
        ctx.fillStyle = irisGrad;
        ctx.fillRect(-rx - 10, -ry - 10, rx * 2 + 20, ry * 2 + 20);

        // Subtle inner pupil ring for depth & focus tracking
        const pupilR = Math.min(rx, ry) * 0.36 * p.pupilScale;
        ctx.fillStyle = 'rgba(9, 13, 25, 0.26)';
        ctx.beginPath();
        ctx.arc(this.gazeX * 14, -this.gazeY * 10, pupilR, 0, Math.PI * 2);
        ctx.fill();

        // Crisp specular catchlight
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.beginPath();
        ctx.arc(-rx * 0.28 + this.gazeX * 10, -ry * 0.30 - this.gazeY * 8, Math.max(6, Math.min(rx, ry) * 0.17), 0, Math.PI * 2);
        ctx.fill();

        if (p.sparkle > 0.15) {
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, p.sparkle * 0.9)})`;
          ctx.beginPath();
          ctx.arc(rx * 0.26, ry * 0.18, Math.max(4, Math.min(rx, ry) * 0.10 * p.sparkle), 0, Math.PI * 2);
          ctx.fill();
        }

        // Upper eyelid occlusion (supports sad/focused/sleepy tilt)
        const upCover = Math.max(0, p.upperLid) * (ry * 2.1);
        if (upCover > 2) {
          ctx.fillStyle = '#070a14';
          ctx.beginPath();
          const tiltPx = side * p.lidTilt * 44;
          ctx.moveTo(-rx - 12, -ry - 16);
          ctx.lineTo(rx + 12, -ry - 16);
          ctx.lineTo(rx + 12, -ry + upCover + tiltPx);
          ctx.lineTo(-rx - 12, -ry + upCover - tiltPx);
          ctx.closePath();
          ctx.fill();
        }

        // Lower eyelid curvature (happy warmth / squint)
        const lowCover = Math.max(0, p.lowerLid) * (ry * 1.5);
        if (lowCover > 2) {
          ctx.fillStyle = '#070a14';
          ctx.beginPath();
          ctx.moveTo(-rx - 12, ry + 16);
          ctx.lineTo(rx + 12, ry + 16);
          ctx.lineTo(rx + 12, ry - lowCover + 12);
          ctx.quadraticCurveTo(0, ry - lowCover - p.smileCurve * 26, -rx - 12, ry - lowCover + 12);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      }

      // 3. Animated Digital Eyebrows
      if (p.browAlpha > 0.05) {
        const browOffsetY = -ry - 26 - p.browY * 34 - (side > 0 ? p.browAsym * 22 : -p.browAsym * 10);
        const browRot = side * (p.browAngle * 0.45 + (side > 0 ? p.browAsym * 0.15 : 0));
        ctx.save();
        ctx.translate(0, browOffsetY);
        ctx.rotate(browRot);
        ctx.strokeStyle = primaryColor;
        ctx.globalAlpha = Math.min(0.95, p.browAlpha);
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.shadowColor = primaryColor;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.62, 6);
        ctx.quadraticCurveTo(0, -10, rx * 0.62, 6);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Subtle Cheek Blush Glow (happy / excited / greeting)
      if (p.blush > 0.08) {
        ctx.save();
        ctx.globalAlpha = p.blush * 0.42;
        const blushGrad = ctx.createRadialGradient(side * 46, ry + 26, 4, side * 46, ry + 26, 44);
        blushGrad.addColorStop(0, '#c88cff');
        blushGrad.addColorStop(1, 'rgba(172, 121, 255, 0)');
        ctx.fillStyle = blushGrad;
        ctx.beginPath();
        ctx.ellipse(side * 46, ry + 26, 44, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    // 5. Speaking Vocal Waveform / Micro-Mouth Indicator
    if (this.speakEnvelope > 0.03) {
      const bars = 9;
      const spacing = 18;
      const startX = w * 0.5 - ((bars - 1) * spacing) * 0.5;
      const mouthY = h * 0.80;
      ctx.save();
      ctx.fillStyle = primaryColor;
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 14;
      for (let i = 0; i < bars; i++) {
        const dist = 1 - Math.abs(i - (bars - 1) * 0.5) / ((bars - 1) * 0.5 + 0.5);
        const amp = (8 + 38 * this.speakEnvelope * dist * (0.55 + 0.45 * Math.sin(this.time * 18 + i * 1.1)));
        ctx.beginPath();
        ctx.roundRect(startX + i * spacing - 4, mouthY - amp * 0.5, 8, amp, 4);
        ctx.fill();
      }
      ctx.restore();
    } else if (this.currentName === 'charging') {
      // Subtle charging telemetry bar at bottom of visor
      const barW = 240;
      const barH = 14;
      const bx = (w - barW) * 0.5;
      const by = h * 0.79;
      ctx.save();
      ctx.strokeStyle = 'rgba(104, 245, 229, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, barH, 7);
      ctx.stroke();

      const fillW = Math.max(10, (barW - 8) * this.energy);
      ctx.fillStyle = '#68f5e5';
      ctx.shadowColor = '#68f5e5';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(bx + 4, by + 4, fillW, barH - 8, 4);
      ctx.fill();
      ctx.restore();
    } else if (this.currentName === 'thinking') {
      // 3 subtle animated thinking dots
      const dotY = h * 0.80;
      ctx.save();
      ctx.fillStyle = accentColor;
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 12;
      for (let i = -1; i <= 1; i++) {
        const pulse = 0.4 + 0.6 * Math.max(0, Math.sin(this.time * 4.5 - i * 0.9));
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(w * 0.5 + i * 28, dotY, 6 + pulse * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Very subtle horizontal OLED scanlines (premium realism, never noisy)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }

    if (this.texture) {
      this.texture.needsUpdate = true;
    }
  }

  dispose() {
    if (this.texture) {
      this.texture.dispose();
      this.texture = null;
    }
    this.canvas = null;
    this.ctx = null;
  }
}
