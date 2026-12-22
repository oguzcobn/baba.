import * as THREE from 'three';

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
  dinlenme: 'charging',
});

const PRESETS = {
  neutral:    { eyeH: 1.0, upperLid: 0.06, lowerLid: 0.02, browY: 0.0,  browTilt: 0.0,   browAsym: 0.0,  mouthCurve: 0.12, mouthOpen: 0.0,  blush: 0.0,  headTiltZ: 0.0,   headPitchX: 0.0 },
  happy:      { eyeH: 0.85, upperLid: 0.0, lowerLid: 0.42, browY: 0.20, browTilt: 0.08,  browAsym: 0.0,  mouthCurve: 0.95, mouthOpen: 0.25, blush: 0.45, headTiltZ: 0.05,  headPitchX: -0.03 },
  curious:    { eyeH: 1.12, upperLid: 0.0, lowerLid: 0.0,  browY: 0.28, browTilt: -0.06, browAsym: 0.38, mouthCurve: 0.18, mouthOpen: 0.05, blush: 0.0,  headTiltZ: 0.16,  headPitchX: -0.04 },
  surprised:  { eyeH: 1.28, upperLid: 0.0, lowerLid: 0.0,  browY: 0.46, browTilt: 0.05,  browAsym: 0.0,  mouthCurve: -0.1, mouthOpen: 0.85, blush: 0.0,  headTiltZ: 0.0,   headPitchX: -0.09 },
  confused:   { eyeH: 0.94, upperLid: 0.18, lowerLid: 0.1, browY: 0.06, browTilt: 0.18,  browAsym: -0.45,mouthCurve: -0.25,mouthOpen: 0.05, blush: 0.0,  headTiltZ: -0.18, headPitchX: 0.04 },
  thinking:   { eyeH: 0.84, upperLid: 0.26, lowerLid: 0.16,browY: 0.08, browTilt: -0.12, browAsym: 0.28, mouthCurve: -0.05,mouthOpen: 0.0,  blush: 0.0,  headTiltZ: 0.11,  headPitchX: -0.07 },
  excited:    { eyeH: 1.18, upperLid: 0.0, lowerLid: 0.28, browY: 0.38, browTilt: 0.12,  browAsym: 0.0,  mouthCurve: 1.0,  mouthOpen: 0.65, blush: 0.65, headTiltZ: 0.07,  headPitchX: -0.08 },
  sad:        { eyeH: 0.78, upperLid: 0.34, lowerLid: 0.04,browY: -0.12,browTilt: -0.36, browAsym: 0.0,  mouthCurve: -0.75,mouthOpen: 0.0,  blush: 0.0,  headTiltZ: -0.08, headPitchX: 0.15 },
  sleepy:     { eyeH: 0.44, upperLid: 0.66, lowerLid: 0.16,browY: -0.20,browTilt: -0.10, browAsym: 0.0,  mouthCurve: 0.05, mouthOpen: 0.12, blush: 0.15, headTiltZ: 0.06,  headPitchX: 0.18 },
  charging:   { eyeH: 0.20, upperLid: 0.84, lowerLid: 0.16,browY: -0.18,browTilt: 0.0,   browAsym: 0.0,  mouthCurve: 0.28, mouthOpen: 0.0,  blush: 0.0,  headTiltZ: 0.0,   headPitchX: 0.18 },
  listening:  { eyeH: 1.04, upperLid: 0.04, lowerLid: 0.06,browY: 0.16, browTilt: 0.05,  browAsym: 0.08, mouthCurve: 0.26, mouthOpen: 0.0,  blush: 0.1,  headTiltZ: 0.10,  headPitchX: -0.03 },
  speaking:   { eyeH: 1.02, upperLid: 0.04, lowerLid: 0.12,browY: 0.16, browTilt: 0.06,  browAsym: 0.06, mouthCurve: 0.38, mouthOpen: 0.45, blush: 0.15, headTiltZ: 0.04,  headPitchX: -0.02 },
  focused:    { eyeH: 0.76, upperLid: 0.28, lowerLid: 0.16,browY: -0.16,browTilt: 0.36,  browAsym: 0.0,  mouthCurve: -0.08,mouthOpen: 0.0,  blush: 0.0,  headTiltZ: 0.0,   headPitchX: 0.06 },
  uncertain:  { eyeH: 0.90, upperLid: 0.18, lowerLid: 0.08,browY: 0.04, browTilt: -0.22, browAsym: 0.26, mouthCurve: -0.30,mouthOpen: 0.04, blush: 0.0,  headTiltZ: -0.12, headPitchX: 0.05 },
  greeting:   { eyeH: 0.94, upperLid: 0.0, lowerLid: 0.36, browY: 0.28, browTilt: 0.12,  browAsym: 0.0,  mouthCurve: 0.92, mouthOpen: 0.32, blush: 0.50, headTiltZ: 0.10,  headPitchX: -0.04 },
};

const PARAM_KEYS = Object.keys(PRESETS.neutral);

/**
 * Real-time procedural stylized human facial expression engine for Ulaş Birinci.
 * Transparent overlay CanvasTexture drawn cleanly onto the sculpted face surface.
 */
export class TrabzonExpressions {
  constructor(faceMaterial, eyeLeftGroup, eyeRightGroup) {
    this.material = faceMaterial;
    this.eyeLeft = eyeLeftGroup;
    this.eyeRight = eyeRightGroup;

    this.width = 512;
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
      this.material.needsUpdate = true;
    } else {
      this.canvas = null;
      this.ctx = null;
      this.texture = null;
    }

    this.currentName = 'neutral';
    this.baseExpression = 'neutral';
    this.intensity = 1.0;
    this.moodTimer = 0;

    this.current = { ...PRESETS.neutral };
    this.target = { ...PRESETS.neutral };

    this.gazeTargetX = 0;
    this.gazeTargetY = 0;
    this.gazeX = 0;
    this.gazeY = 0;
    this.hasExplicitEyeTarget = false;
    this.worldEyeTarget = new THREE.Vector3();
    this._localTarget = new THREE.Vector3();
    this._invHeadMat = new THREE.Matrix4();

    this.blinkTimer = 2.6;
    this.blinkPhaseL = 0;
    this.blinkPhaseR = 0;
    this.blinkActive = false;
    this.blinkTime = 0;
    this.blinkDuration = 0.15;
    this.blinkAsymDelay = 0.018;

    this.isSpeaking = false;
    this.speakEnvelope = 0;
    this.energy = 1.0;
    this.time = 0;
    this.renderAccum = 0;

    this.physicalOffsets = {
      earZ: 0,
      earY: 0,
      headTiltZ: 0,
      headPitchX: 0,
    };

    if (this.hasCanvas) this._renderFace();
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
    this.intensity = Math.max(0, Math.min(1.4, Number.isFinite(intensity) ? intensity : 1.0));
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

    if (this.moodTimer > 0) {
      this.moodTimer -= clampedDt;
      if (this.moodTimer <= 0) {
        this.currentName = this.baseExpression;
        this._recomputeTarget();
      }
    }

    const alpha = 1 - Math.exp(-9.0 * clampedDt);
    for (let i = 0; i < PARAM_KEYS.length; i++) {
      const k = PARAM_KEYS[i];
      this.current[k] += (this.target[k] - this.current[k]) * alpha;
    }

    if (this.hasExplicitEyeTarget && headObject) {
      headObject.updateMatrixWorld(false);
      this._invHeadMat.copy(headObject.matrixWorld).invert();
      this._localTarget.copy(this.worldEyeTarget).applyMatrix4(this._invHeadMat);
      const distZ = Math.max(0.25, Math.abs(this._localTarget.z));
      this.gazeTargetX = Math.max(-1, Math.min(1, this._localTarget.x / (distZ * 0.65)));
      this.gazeTargetY = Math.max(-1, Math.min(1, this._localTarget.y / (distZ * 0.55)));
    }

    const gazeAlpha = 1 - Math.exp(-12.0 * clampedDt);
    this.gazeX += (this.gazeTargetX - this.gazeX) * gazeAlpha;
    this.gazeY += (this.gazeTargetY - this.gazeY) * gazeAlpha;

    if (this.eyeLeft && this.eyeRight) {
      const yaw = this.gazeX * 0.24;
      const pitch = -this.gazeY * 0.18;
      this.eyeLeft.rotation.set(pitch, yaw, 0);
      this.eyeRight.rotation.set(pitch, yaw, 0);
    }

    // Asymmetric natural blink
    if (!this.blinkActive) {
      this.blinkTimer -= clampedDt;
      if (this.blinkTimer <= 0) {
        this.blinkActive = true;
        this.blinkTime = 0;
        this.blinkAsymDelay = (Math.random() - 0.5) * 0.025;
        this.blinkTimer = 2.6 + Math.random() * 3.4;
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
      }
    }

    const speakActive = this.isSpeaking || this.currentName === 'speaking';
    const speakTarget = speakActive
      ? 0.35 + 0.65 * Math.abs(Math.sin(this.time * 12.5) * Math.cos(this.time * 5.2))
      : 0;
    this.speakEnvelope += (speakTarget - this.speakEnvelope) * (1 - Math.exp(-16 * clampedDt));

    this.physicalOffsets.headTiltZ = this.current.headTiltZ;
    this.physicalOffsets.headPitchX = this.current.headPitchX;

    if (this.hasCanvas) {
      this.renderAccum += clampedDt;
      if (this.renderAccum >= 1 / 60) {
        this.renderAccum = 0;
        this._renderFace();
      }
    }
  }

  _renderFace() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const p = this.current;

    ctx.clearRect(0, 0, w, h);

    // 1. Eyes (warm stylized dark-hazel Karadeniz eyes)
    const eyeSpan = 104;
    const eyeY = h * 0.42;

    for (let idx = 0; idx < 2; idx++) {
      const side = idx === 0 ? -1 : 1;
      const cx = w * 0.5 + side * eyeSpan;
      const blink = idx === 0 ? this.blinkPhaseL : this.blinkPhaseR;
      const rx = 34;
      const ry = Math.max(4, 32 * p.eyeH * (1 - blink * 0.92));

      ctx.save();
      ctx.translate(cx, eyeY);

      if (blink > 0.72 || p.upperLid > 0.78) {
        // Closed relaxed eyelid arc
        ctx.strokeStyle = '#261c17';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-rx * 0.85, 2);
        ctx.quadraticCurveTo(0, 12, rx * 0.85, 2);
        ctx.stroke();
      } else {
        // Sclera
        ctx.fillStyle = '#fbfaf7';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.clip();

        // Warm hazel-brown iris + pupil tracking
        const px = this.gazeX * 14;
        const py = -this.gazeY * 10;
        ctx.fillStyle = '#4c3222';
        ctx.beginPath();
        ctx.arc(px, py, 19, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#18110e';
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();

        // Catchlight
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px - 6, py - 6, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Skin-toned upper & lower eyelids
        if (p.upperLid > 0.02) {
          ctx.fillStyle = '#e3b59a';
          ctx.fillRect(-rx - 4, -ry - 4, rx * 2 + 8, ry * 2 * p.upperLid);
        }
        if (p.lowerLid > 0.02) {
          ctx.fillStyle = '#e3b59a';
          ctx.fillRect(-rx - 4, ry - ry * 1.4 * p.lowerLid, rx * 2 + 8, ry * 1.6);
        }
        ctx.restore();

        // Upper lash line
        ctx.strokeStyle = '#241a15';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      }

      // Expressive thick dark eyebrows
      const browY = -44 - p.browY * 22 - (side > 0 ? p.browAsym * 14 : -p.browAsym * 6);
      const browRot = side * (p.browTilt * 0.42);
      ctx.save();
      ctx.translate(0, browY);
      ctx.rotate(browRot);
      ctx.strokeStyle = '#231a15';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-36, 4);
      ctx.quadraticCurveTo(0, -8, 36, 4);
      ctx.stroke();
      ctx.restore();

      // Warm cheek flush
      if (p.blush > 0.05) {
        ctx.fillStyle = `rgba(218, 104, 96, ${p.blush * 0.32})`;
        ctx.beginPath();
        ctx.ellipse(side * 16, 44, 28, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // 2. Stylized Mustache + Expressive Mouth
    const mouthY = h * 0.72;
    const open = Math.min(1, Math.max(p.mouthOpen, this.speakEnvelope * 0.85));

    // Expressive mouth shape
    ctx.save();
    ctx.translate(w * 0.5, mouthY);
    if (open > 0.12) {
      const mw = 38 + p.mouthCurve * 14;
      const mh = 10 + open * 30;
      ctx.fillStyle = '#5c1f24';
      ctx.beginPath();
      ctx.ellipse(0, 6, mw, mh, 0, 0, Math.PI * 2);
      ctx.fill();
      // Subtle upper teeth hint on happy/speaking
      if (p.mouthCurve > 0.2) {
        ctx.fillStyle = '#f6f3ee';
        ctx.fillRect(-mw * 0.65, 6 - mh * 0.75, mw * 1.3, mh * 0.42);
      }
    } else {
      ctx.strokeStyle = '#b26a58';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-40, 6 - p.mouthCurve * 8);
      ctx.quadraticCurveTo(0, 6 + p.mouthCurve * 26, 40, 6 - p.mouthCurve * 8);
      ctx.stroke();
    }

    // Trimmed Karadeniz mustache framing upper lip
    ctx.fillStyle = '#231a15';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(-30, -18, -52, 2);
    ctx.quadraticCurveTo(-24, -2, 0, -4);
    ctx.quadraticCurveTo(24, -2, 52, 2);
    ctx.quadraticCurveTo(30, -18, 0, -14);
    ctx.fill();
    ctx.restore();

    if (this.texture) this.texture.needsUpdate = true;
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
