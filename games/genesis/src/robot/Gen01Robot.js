import * as THREE from 'three';

/**
 * GEN-01 Digital Body
 * Sculpted ivory ceramic research robot matching the visual reference:
 * - Rounded ivory ceramic helmet with temple vents & dark graphite ear pods with orange rings
 * - Recessed glossy dark glass face visor with twin glowing cyan LED matrix eyes
 * - Rounded ceramic torso with horizontal chest LED indicator & dark mechanical inner chassis
 * - Orange upper-arm accent stripes, articulated mechanical joints, and 4-fingered articulated hands
 * - Analytical 2-bone IK for legs (foot placement & balance) and arms (ball interaction & crouch)
 */
export class Gen01Robot {
  constructor(textures) {
    this.root = new THREE.Group();
    this.root.name = 'GEN-01';

    this.textures = textures;
    this.materials = this._createMaterials(textures);

    // Kinematic state
    this.position = new THREE.Vector3(-4.5, 0, 0.5);
    this.yaw = Math.PI * 0.5;
    this.velocity = new THREE.Vector3();
    this.crouchAmount = 0; // 0 = standing, 1 = deep crouch like visual reference
    this.walkPhase = 0;
    this.idleTime = 0;

    // Expression & gaze
    this.lookTarget = new THREE.Vector3(0, 0.35, 0);
    this.blinkTimer = 2.4;
    this.blinkState = 0;
    this.mood = 'curious'; // 'curious' | 'happy' | 'focused' | 'charging'
    this.moodTimer = 0;

    // Arm interaction overrides
    this.rightHandTarget = null;
    this.leftHandTarget = null;
    this.pushAnimProgress = 0; // >0 plays push animation
    this.fingerCurlL = 0.25;
    this.fingerCurlR = 0.25;

    // Joint telemetry snapshot (for SensorSuite)
    this.jointAngles = {
      headYaw: 0, headPitch: 0, spinePitch: 0,
      shoulderL: 0, elbowL: 0, shoulderR: 0, elbowR: 0,
      hipL: 0, kneeL: 0, ankleL: 0, hipR: 0, kneeR: 0, ankleR: 0,
    };

    this._tmpV1 = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpV3 = new THREE.Vector3();

    this._buildSkeleton();
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
  }

  _createMaterials(textures) {
    const cer = textures.sets.ceramic;
    const ceramic = new THREE.MeshPhysicalMaterial({
      color: 0xf4efe4,
      map: cer.map,
      roughnessMap: cer.roughnessMap,
      normalMap: cer.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    });

    const orangeAccent = new THREE.MeshPhysicalMaterial({
      color: 0xe86b1a,
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.4,
      clearcoatRoughness: 0.25,
    });

    const orangeGlow = new THREE.MeshStandardMaterial({
      color: 0xf47a24,
      emissive: 0xd85a10,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.2,
    });

    const graphiteMetal = new THREE.MeshStandardMaterial({
      color: 0x22282d,
      roughness: 0.42,
      metalness: 0.78,
    });

    const brushedAlloy = new THREE.MeshStandardMaterial({
      color: 0x454e55,
      roughness: 0.34,
      metalness: 0.85,
    });

    const rubberPad = new THREE.MeshStandardMaterial({
      color: 0x161a1d,
      roughness: 0.88,
      metalness: 0.05,
    });

    const darkGlassVisor = new THREE.MeshPhysicalMaterial({
      color: 0x050a0e,
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 1.0,
      envMapIntensity: 1.65,
    });

    const cyanEye = new THREE.MeshStandardMaterial({
      color: 0x62ffe4,
      emissive: 0x45f5d6,
      emissiveMap: textures.sets.eyeMatrix,
      map: textures.sets.eyeMatrix,
      emissiveIntensity: 2.35,
      roughness: 0.15,
      metalness: 0.0,
      transparent: true,
    });

    const chestLed = new THREE.MeshStandardMaterial({
      color: 0xbefdf2,
      emissive: 0x6ef7df,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    });

    const contactShadow = new THREE.MeshBasicMaterial({
      map: textures.sets.contactShadow,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });

    return {
      ceramic, orangeAccent, orangeGlow, graphiteMetal, brushedAlloy,
      rubberPad, darkGlassVisor, cyanEye, chestLed, contactShadow,
    };
  }

  _cast(mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  _buildSkeleton() {
    const M = this.materials;

    // Soft contact shadows under GEN-01
    const shadowGeo = new THREE.PlaneGeometry(0.68, 0.68);
    this.bodyShadow = new THREE.Mesh(shadowGeo, M.contactShadow);
    this.bodyShadow.rotation.x = -Math.PI / 2;
    this.bodyShadow.position.y = 0.006;
    this.root.add(this.bodyShadow);

    // Pelvis / Root Rig (height ~0.34m standing)
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 0.34, 0);
    this.root.add(this.pelvis);

    // Sculpted ceramic pelvis cup + mechanical core
    const pelvisCore = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.072, 0.085, 20),
      M.graphiteMetal
    ));
    this.pelvis.add(pelvisCore);

    const pelvisShell = this._cast(new THREE.Mesh(
      new THREE.SphereGeometry(0.098, 22, 16, 0, Math.PI * 2, 0.35, 2.2),
      M.ceramic
    ));
    pelvisShell.scale.set(1.08, 0.68, 0.92);
    pelvisShell.position.y = -0.01;
    this.pelvis.add(pelvisShell);

    // Spine + Chest
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.055, 0);
    this.pelvis.add(this.torso);

    // Spine hydraulic core
    const spineCore = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.068, 0.09, 16),
      M.graphiteMetal
    ));
    spineCore.position.y = 0.03;
    this.torso.add(spineCore);

    // Sculpted ivory ceramic chest shell (lathe profile matching rounded organic torso)
    const chestPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.082, 0.015),
      new THREE.Vector2(0.118, 0.065),
      new THREE.Vector2(0.128, 0.135),
      new THREE.Vector2(0.116, 0.195),
      new THREE.Vector2(0.078, 0.232),
      new THREE.Vector2(0.048, 0.242),
    ];
    const chestMesh = this._cast(new THREE.Mesh(
      new THREE.LatheGeometry(chestPts, 28),
      M.ceramic
    ));
    chestMesh.scale.set(1.08, 1.0, 0.94);
    chestMesh.position.y = 0.025;
    this.torso.add(chestMesh);

    // Horizontal cyan status LED strip on front chest (matches reference image)
    const chestLedMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.012, 0.012),
      M.chestLed
    );
    chestLedMesh.position.set(0, 0.145, 0.117);
    this.torso.add(chestLedMesh);

    // Back power-cell backpack housing with orange stripe
    const backPack = this._cast(new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.14, 0.065),
      M.ceramic
    ));
    backPack.position.set(0, 0.145, -0.105);
    this.torso.add(backPack);

    const backRing = this._cast(new THREE.Mesh(
      new THREE.TorusGeometry(0.034, 0.006, 10, 22),
      M.orangeGlow
    ));
    backRing.position.set(0, 0.145, -0.14);
    this.torso.add(backRing);

    // Collar ring
    const collar = this._cast(new THREE.Mesh(
      new THREE.TorusGeometry(0.066, 0.014, 12, 24),
      M.graphiteMetal
    ));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.265;
    this.torso.add(collar);

    // Neck + Head
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.275, 0.01);
    this.torso.add(this.neck);

    const neckPost = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.044, 0.06, 16),
      M.graphiteMetal
    ));
    neckPost.position.y = 0.02;
    this.neck.add(neckPost);

    // Twin hydraulic neck pistons
    for (const side of [-1, 1]) {
      const piston = this._cast(new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.065, 10),
        M.brushedAlloy
      ));
      piston.position.set(side * 0.042, 0.02, -0.012);
      piston.rotation.z = side * 0.18;
      this.neck.add(piston);
    }

    this.head = new THREE.Group();
    this.head.position.set(0, 0.145, 0.015);
    this.neck.add(this.head);

    // Oversized rounded ivory ceramic helmet (signature proportion from visual reference)
    const helmet = this._cast(new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 34, 26),
      M.ceramic
    ));
    helmet.scale.set(1.06, 0.94, 1.04);
    this.head.add(helmet);

    // Subtle dark bezel rim framing the visor
    const bezel = this._cast(new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.012, 14, 32),
      M.graphiteMetal
    ));
    bezel.scale.set(1.04, 0.84, 1.0);
    bezel.position.set(0, -0.008, 0.105);
    this.head.add(bezel);

    // Glossy dark reflective glass dome visor
    const visor = this._cast(new THREE.Mesh(
      new THREE.SphereGeometry(0.142, 32, 24, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.24, Math.PI * 0.54),
      M.darkGlassVisor
    ));
    visor.scale.set(1.04, 0.91, 1.02);
    visor.position.set(0, -0.004, 0.022);
    visor.rotation.y = Math.PI * 0.5;
    // Align dome opening forward (+Z)
    visor.rotation.y = -Math.PI * 0.5;
    // Replace with clean forward-oriented dome
    visor.geometry.dispose();
    visor.geometry = new THREE.SphereGeometry(0.136, 32, 24);
    visor.scale.set(0.95, 0.78, 0.58);
    visor.position.set(0, -0.008, 0.095);
    visor.rotation.set(0, 0, 0);
    this.head.add(visor);

    // Expressive glowing cyan LED matrix eyes nested right inside the glass face
    this.eyeGroup = new THREE.Group();
    this.eyeGroup.position.set(0, -0.012, 0.168);
    this.head.add(this.eyeGroup);

    const eyeGeo = new THREE.PlaneGeometry(0.044, 0.036);
    this.eyeLeft = new THREE.Mesh(eyeGeo, M.cyanEye);
    this.eyeLeft.position.set(-0.044, 0, 0.003);
    this.eyeLeft.rotation.y = -0.18;
    this.eyeGroup.add(this.eyeLeft);

    this.eyeRight = new THREE.Mesh(eyeGeo, M.cyanEye);
    this.eyeRight.position.set(0.044, 0, 0.003);
    this.eyeRight.rotation.y = 0.18;
    this.eyeGroup.add(this.eyeRight);

    // Subtle local cyan eye glow light (illuminates close objects like the ball!)
    this.eyeLight = new THREE.PointLight(0x4bf5d8, 0.42, 1.6, 2.0);
    this.eyeLight.position.set(0, -0.01, 0.20);
    this.head.add(this.eyeLight);

    // Dark graphite ear pods with glowing orange rim accents (signature detail from reference image)
    for (const side of [-1, 1]) {
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.158, -0.004, -0.008);
      earGroup.rotation.z = side * Math.PI * 0.5;

      const cup = this._cast(new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.052, 0.026, 24),
        M.graphiteMetal
      ));
      earGroup.add(cup);

      const orangeRing = this._cast(new THREE.Mesh(
        new THREE.TorusGeometry(0.039, 0.0045, 10, 26),
        M.orangeGlow
      ));
      orangeRing.rotation.x = Math.PI / 2;
      orangeRing.position.y = 0.012;
      earGroup.add(orangeRing);

      // 3 small temple vent slots above each ear
      for (let v = 0; v < 3; v++) {
        const vent = new THREE.Mesh(
          new THREE.BoxGeometry(0.004, 0.014, 0.005),
          M.graphiteMetal
        );
        vent.position.set(side * 0.132, 0.068 - v * 0.006, 0.052 - v * 0.011);
        vent.rotation.y = side * 0.5;
        this.head.add(vent);
      }

      this.head.add(earGroup);
    }

    // First-person camera anchor inside visor
    this.fpvAnchor = new THREE.Object3D();
    this.fpvAnchor.position.set(0, -0.005, 0.175);
    this.head.add(this.fpvAnchor);

    // Build Left & Right Arms
    this.armL = this._buildArm(-1);
    this.armR = this._buildArm(1);

    // Build Left & Right Legs
    this.legL = this._buildLeg(-1);
    this.legR = this._buildLeg(1);
  }

  _buildArm(side) {
    const M = this.materials;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.145, 0.205, 0.0);
    this.torso.add(shoulder);

    // Dark graphite shoulder ball joint
    const sJoint = this._cast(new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 16, 14),
      M.graphiteMetal
    ));
    shoulder.add(sJoint);

    // Ivory ceramic upper arm pauldron
    const upperArm = this._cast(new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.088, 10, 18),
      M.ceramic
    ));
    upperArm.position.y = -0.075;
    shoulder.add(upperArm);

    // Bold horizontal orange painted stripe on upper arm (exact detail from reference image)
    const orangeBand = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.0435, 0.0435, 0.026, 20),
      M.orangeAccent
    ));
    orangeBand.position.y = -0.048;
    shoulder.add(orangeBand);

    // Elbow mechanical hinge
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.155, 0);
    shoulder.add(elbow);

    const elbowHub = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.052, 16),
      M.graphiteMetal
    ));
    elbowHub.rotation.z = Math.PI / 2;
    elbow.add(elbowHub);

    const elbowPin = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.06, 12),
      M.brushedAlloy
    ));
    elbowPin.rotation.z = Math.PI / 2;
    elbow.add(elbowPin);

    // Tapered ivory ceramic forearm
    const forearm = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.037, 0.029, 0.125, 18),
      M.ceramic
    ));
    forearm.position.y = -0.075;
    elbow.add(forearm);

    // Wrist & Articulated 4-Finger Hand (3 fingers + opposable thumb)
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.15, 0);
    elbow.add(wrist);

    const wristRing = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.026, 0.022, 14),
      M.graphiteMetal
    ));
    wrist.add(wristRing);

    const palm = this._cast(new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.046, 0.032),
      M.ceramic
    ));
    palm.position.set(0, -0.032, 0.004);
    wrist.add(palm);

    const fingers = [];
    // 3 main articulated fingers (each has proximal + distal phalanx + dark rubber tip)
    for (let f = 0; f < 3; f++) {
      const fBase = new THREE.Group();
      fBase.position.set((f - 1) * 0.018, -0.054, 0.008);

      const seg1 = this._cast(new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0068, 0.016, 6, 8),
        M.ceramic
      ));
      seg1.position.y = -0.012;
      fBase.add(seg1);

      const knuckle = new THREE.Mesh(
        new THREE.SphereGeometry(0.0072, 8, 8),
        M.graphiteMetal
      );
      knuckle.position.y = -0.024;
      fBase.add(knuckle);

      const fDistal = new THREE.Group();
      fDistal.position.y = -0.024;
      const seg2 = this._cast(new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0058, 0.014, 6, 8),
        M.rubberPad
      ));
      seg2.position.y = -0.011;
      fDistal.add(seg2);

      fBase.add(fDistal);
      wrist.add(fBase);
      fingers.push({ base: fBase, distal: fDistal, isThumb: false });
    }

    // Opposable thumb
    const thumbBase = new THREE.Group();
    thumbBase.position.set(-side * 0.031, -0.034, 0.012);
    thumbBase.rotation.z = side * 0.55;
    const tSeg1 = this._cast(new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0072, 0.014, 6, 8),
      M.ceramic
    ));
    tSeg1.position.y = -0.011;
    thumbBase.add(tSeg1);
    const tDistal = new THREE.Group();
    tDistal.position.y = -0.022;
    const tSeg2 = this._cast(new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0062, 0.012, 6, 8),
      M.rubberPad
    ));
    tSeg2.position.y = -0.01;
    tDistal.add(tSeg2);
    thumbBase.add(tDistal);
    wrist.add(thumbBase);
    fingers.push({ base: thumbBase, distal: tDistal, isThumb: true });

    return {
      side, shoulder, elbow, wrist, fingers,
      upperLen: 0.155, lowerLen: 0.15,
    };
  }

  _buildLeg(side) {
    const M = this.materials;
    const hip = new THREE.Group();
    hip.position.set(side * 0.088, -0.02, 0);
    this.pelvis.add(hip);

    const hipBall = this._cast(new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 14, 12),
      M.graphiteMetal
    ));
    hip.add(hipBall);

    // Sculpted ceramic thigh
    const thigh = this._cast(new THREE.Mesh(
      new THREE.CapsuleGeometry(0.044, 0.085, 10, 18),
      M.ceramic
    ));
    thigh.position.y = -0.075;
    hip.add(thigh);

    // Knee mechanical joint
    const knee = new THREE.Group();
    knee.position.set(0, -0.155, 0);
    hip.add(knee);

    const kneeHub = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.06, 16),
      M.graphiteMetal
    ));
    kneeHub.rotation.z = Math.PI / 2;
    knee.add(kneeHub);

    const kneeOrangePin = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.066, 12),
      M.orangeAccent
    ));
    kneeOrangePin.rotation.z = Math.PI / 2;
    knee.add(kneeOrangePin);

    // Ceramic shin
    const shin = this._cast(new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.033, 0.115, 18),
      M.ceramic
    ));
    shin.position.y = -0.072;
    knee.add(shin);

    // Ankle + Contoured Stable Foot
    const ankle = new THREE.Group();
    ankle.position.set(0, -0.145, 0);
    knee.add(ankle);

    const ankleJoint = this._cast(new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 12, 10),
      M.graphiteMetal
    ));
    ankle.add(ankleJoint);

    const footShell = this._cast(new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.034, 0.125),
      M.ceramic
    ));
    footShell.position.set(0, -0.018, 0.024);
    ankle.add(footShell);

    const footSole = this._cast(new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.012, 0.132),
      M.rubberPad
    ));
    footSole.position.set(0, -0.036, 0.024);
    ankle.add(footSole);

    return {
      side, hip, knee, ankle,
      upperLen: 0.155, lowerLen: 0.145,
      footGrounded: true,
    };
  }

  /**
   * 2-bone analytical IK for legs/arms in local sagittal plane
   */
  _solve2BoneIK(upperLen, lowerLen, dx, dy, dz, bendSign = 1) {
    const dist = Math.min(upperLen + lowerLen - 0.004, Math.max(0.05, Math.hypot(dx, dy, dz)));
    const cosKnee = THREE.MathUtils.clamp(
      (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen),
      -1, 1
    );
    const kneeAngle = Math.PI - Math.acos(cosKnee);
    const cosAlpha = THREE.MathUtils.clamp(
      (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist),
      -1, 1
    );
    const alpha = Math.acos(cosAlpha);
    const basePitch = Math.atan2(dz, -dy);
    const hipPitch = basePitch - bendSign * alpha;
    const roll = Math.atan2(dx, -dy);
    return { hipPitch, kneeAngle: bendSign * kneeAngle, roll };
  }

  setMood(mood, duration = 2.0) {
    this.mood = mood;
    this.moodTimer = duration;
  }

  triggerPushAnimation() {
    this.pushAnimProgress = 0.001;
    this.setMood('focused', 1.2);
  }

  update(dt, physicsWorld = null) {
    this.idleTime += dt;
    if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) this.mood = 'curious';
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const isMoving = horizSpeed > 0.04;

    if (isMoving) {
      this.walkPhase += dt * (4.8 + horizSpeed * 2.4);
    }

    // Smooth root transform
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;

    // Breathing + Crouch pelvis height
    const breath = Math.sin(this.idleTime * 2.1) * 0.006;
    const walkBob = isMoving ? Math.abs(Math.sin(this.walkPhase)) * 0.018 : 0;
    const crouchDrop = this.crouchAmount * 0.145;
    const pelvisY = 0.34 - crouchDrop + breath + walkBob;
    this.pelvis.position.y = pelvisY;
    this.pelvis.position.x = isMoving ? Math.sin(this.walkPhase) * 0.012 : Math.sin(this.idleTime * 0.9) * 0.005;

    // Torso lean forward when crouching or accelerating
    const targetSpinePitch = this.crouchAmount * 0.42 + (isMoving ? Math.min(0.18, horizSpeed * 0.08) : 0) + Math.sin(this.idleTime * 1.4) * 0.018;
    this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, targetSpinePitch, Math.min(1, dt * 8));
    this.jointAngles.spinePitch = this.torso.rotation.x;

    // Legs 2-bone IK (foot placement + stride arc)
    const stride = isMoving ? Math.min(0.14, horizSpeed * 0.075) : 0;
    const lift = isMoving ? 0.055 : 0;

    for (const [leg, phaseOffset, key] of [[this.legL, 0, 'L'], [this.legR, Math.PI, 'R']]) {
      const ph = this.walkPhase + phaseOffset;
      const footZ = isMoving ? Math.sin(ph) * stride : (this.crouchAmount * 0.04 * leg.side);
      const footY = isMoving ? Math.max(0, Math.cos(ph)) * lift : 0;
      const footX = leg.side * (0.088 + this.crouchAmount * 0.025);

      // Ground contact check via raycast when available
      leg.footGrounded = footY < 0.012;
      if (physicsWorld && leg.footGrounded) {
        this._tmpV1.set(footX, 0.25, footZ).applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.yaw).add(this.position);
        const ray = physicsWorld.castRay(this._tmpV1, new THREE.Vector3(0, -1, 0), 0.5, this.bodyId||'gen01_body');
        leg.footGrounded = ray.hit && ray.distance < 0.34;
      }

      const relX = footX - leg.hip.position.x;
      const relY = (footY + 0.042) - (pelvisY + leg.hip.position.y);
      const relZ = footZ;

      const ik = this._solve2BoneIK(leg.upperLen, leg.lowerLen, relX, relY, relZ, 1);
      leg.hip.rotation.x = -ik.hipPitch;
      leg.knee.rotation.x = ik.kneeAngle;
      leg.ankle.rotation.x = -(leg.hip.rotation.x + leg.knee.rotation.x);

      this.jointAngles['hip' + key] = leg.hip.rotation.x;
      this.jointAngles['knee' + key] = leg.knee.rotation.x;
      this.jointAngles['ankle' + key] = leg.ankle.rotation.x;
    }

    // Arms: either push/crouch interaction IK or natural walk swing + idle
    if (this.pushAnimProgress > 0) {
      this.pushAnimProgress += dt * 2.1;
      if (this.pushAnimProgress >= 1) this.pushAnimProgress = 0;
    }

    const pushWave = this.pushAnimProgress > 0 ? Math.sin(this.pushAnimProgress * Math.PI) : 0;

    // Right arm (reaches out to touch/push ball when crouching or pushing)
    const carry = this.carry32 || 0; // Aşama 32: iki kol öne, nesneyi taşıma duruşu
    if (carry > 0.01) {
      this.armR.shoulder.rotation.x = THREE.MathUtils.lerp(this.armR.shoulder.rotation.x, -1.05 * carry, Math.min(1, dt * 8));
      this.armR.shoulder.rotation.z = THREE.MathUtils.lerp(this.armR.shoulder.rotation.z, 0.2, Math.min(1, dt * 8));
      this.armR.elbow.rotation.x = THREE.MathUtils.lerp(this.armR.elbow.rotation.x, -0.55 * carry, Math.min(1, dt * 8));
      this.fingerCurlR = THREE.MathUtils.lerp(this.fingerCurlR, 0.55, Math.min(1, dt * 8));
    } else if (this.crouchAmount > 0.25 || pushWave > 0.01) {
      const reach = Math.max(this.crouchAmount, pushWave);
      this.armR.shoulder.rotation.x = THREE.MathUtils.lerp(this.armR.shoulder.rotation.x, -0.95 * reach - pushWave * 0.45, Math.min(1, dt * 10));
      this.armR.shoulder.rotation.z = THREE.MathUtils.lerp(this.armR.shoulder.rotation.z, 0.14, Math.min(1, dt * 8));
      this.armR.elbow.rotation.x = THREE.MathUtils.lerp(this.armR.elbow.rotation.x, -0.42 * reach + pushWave * 0.3, Math.min(1, dt * 10));
      this.fingerCurlR = THREE.MathUtils.lerp(this.fingerCurlR, 0.12 + pushWave * 0.2, Math.min(1, dt * 10));
    } else {
      const swingR = isMoving ? Math.sin(this.walkPhase) * 0.45 : Math.sin(this.idleTime * 1.3) * 0.05;
      this.armR.shoulder.rotation.x = THREE.MathUtils.lerp(this.armR.shoulder.rotation.x, swingR, Math.min(1, dt * 8));
      this.armR.shoulder.rotation.z = THREE.MathUtils.lerp(this.armR.shoulder.rotation.z, 0.08, Math.min(1, dt * 8));
      this.armR.elbow.rotation.x = THREE.MathUtils.lerp(this.armR.elbow.rotation.x, -0.28 - Math.max(0, -swingR) * 0.35, Math.min(1, dt * 8));
      this.fingerCurlR = THREE.MathUtils.lerp(this.fingerCurlR, 0.32, Math.min(1, dt * 6));
    }

    // Left arm (braces toward ground when crouching like the reference image, otherwise swings)
    if (carry > 0.01) {
      this.armL.shoulder.rotation.x = THREE.MathUtils.lerp(this.armL.shoulder.rotation.x, -1.05 * carry, Math.min(1, dt * 8));
      this.armL.shoulder.rotation.z = THREE.MathUtils.lerp(this.armL.shoulder.rotation.z, -0.2, Math.min(1, dt * 8));
      this.armL.elbow.rotation.x = THREE.MathUtils.lerp(this.armL.elbow.rotation.x, -0.55 * carry, Math.min(1, dt * 8));
      this.fingerCurlL = THREE.MathUtils.lerp(this.fingerCurlL, 0.55, Math.min(1, dt * 8));
    } else if (this.crouchAmount > 0.3) {
      this.armL.shoulder.rotation.x = THREE.MathUtils.lerp(this.armL.shoulder.rotation.x, -0.35 * this.crouchAmount, Math.min(1, dt * 8));
      this.armL.shoulder.rotation.z = THREE.MathUtils.lerp(this.armL.shoulder.rotation.z, -0.22 * this.crouchAmount, Math.min(1, dt * 8));
      this.armL.elbow.rotation.x = THREE.MathUtils.lerp(this.armL.elbow.rotation.x, -0.18 * this.crouchAmount, Math.min(1, dt * 8));
      this.fingerCurlL = THREE.MathUtils.lerp(this.fingerCurlL, 0.08, Math.min(1, dt * 8));
    } else {
      const swingL = isMoving ? -Math.sin(this.walkPhase) * 0.45 : -Math.sin(this.idleTime * 1.3 + 0.5) * 0.05;
      this.armL.shoulder.rotation.x = THREE.MathUtils.lerp(this.armL.shoulder.rotation.x, swingL, Math.min(1, dt * 8));
      this.armL.shoulder.rotation.z = THREE.MathUtils.lerp(this.armL.shoulder.rotation.z, -0.08, Math.min(1, dt * 8));
      this.armL.elbow.rotation.x = THREE.MathUtils.lerp(this.armL.elbow.rotation.x, -0.28 - Math.max(0, -swingL) * 0.35, Math.min(1, dt * 8));
      this.fingerCurlL = THREE.MathUtils.lerp(this.fingerCurlL, 0.32, Math.min(1, dt * 6));
    }

    this.jointAngles.shoulderL = this.armL.shoulder.rotation.x;
    this.jointAngles.elbowL = this.armL.elbow.rotation.x;
    this.jointAngles.shoulderR = this.armR.shoulder.rotation.x;
    this.jointAngles.elbowR = this.armR.elbow.rotation.x;

    // Articulated finger curl
    this._applyFingerCurl(this.armL, this.fingerCurlL);
    this._applyFingerCurl(this.armR, this.fingerCurlR);

    // Procedural Head Tracking toward lookTarget
    this.head.getWorldPosition(this._tmpV1);
    this._tmpV2.copy(this.lookTarget).sub(this._tmpV1);
    const localDir = this._tmpV2.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -this.yaw);
    const desiredYaw = THREE.MathUtils.clamp(Math.atan2(localDir.x, localDir.z), -0.85, 0.85);
    const horizDist = Math.max(0.15, Math.hypot(localDir.x, localDir.z));
    const desiredPitch = THREE.MathUtils.clamp(-Math.atan2(localDir.y, horizDist) - this.torso.rotation.x * 0.7, -0.45, 0.55);

    this.neck.rotation.y = THREE.MathUtils.lerp(this.neck.rotation.y, desiredYaw, Math.min(1, dt * 6.5));
    this.neck.rotation.x = THREE.MathUtils.lerp(this.neck.rotation.x, desiredPitch, Math.min(1, dt * 6.5));
    // Subtle curious head tilt
    const emotion=this.expression?.pose();
    this.head.rotation.x=emotion?.nod||0;
    const curiousRoll = emotion&&emotion.kind!=='calm'?emotion.roll:this.mood === 'curious' ? Math.sin(this.idleTime * 0.8) * 0.08 : 0;
    this.head.rotation.z = THREE.MathUtils.lerp(this.head.rotation.z, curiousRoll, Math.min(1, dt * 4));

    this.jointAngles.headYaw = this.neck.rotation.y;
    this.jointAngles.headPitch = this.neck.rotation.x;

    // Eye blinking & gaze offset inside visor
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkState = 1.0;
      this.blinkTimer = 2.4 + Math.random() * 3.8;
    }
    if (this.blinkState > 0) {
      this.blinkState = Math.max(0, this.blinkState - dt * 7.5);
    }
    const blinkScaleY = 1.0 - Math.sin(this.blinkState * Math.PI) * 0.88;
    const moodScaleY = this.mood === 'happy' ? 0.72 : this.mood === 'focused' ? 0.82 : 1.0;
    const eyeSY = Math.max(0.1, blinkScaleY * moodScaleY);
    this.eyeLeft.scale.set(1,eyeSY*((emotion?.eye??1)+(emotion?.asym??0)),1);
    this.eyeRight.scale.set(1,eyeSY*((emotion?.eye??1)-(emotion?.asym??0)),1);

    // Subtle gaze shift within visor
    const gazeX = THREE.MathUtils.clamp(desiredYaw * 0.015, -0.014, 0.014);
    const gazeY = THREE.MathUtils.clamp(-desiredPitch * 0.012, -0.01, 0.01);
    this.eyeGroup.position.x = THREE.MathUtils.lerp(this.eyeGroup.position.x, gazeX, Math.min(1, dt * 10));
    this.eyeGroup.position.y = THREE.MathUtils.lerp(this.eyeGroup.position.y, -0.012 + gazeY, Math.min(1, dt * 10));

    // Charging pulse on LEDs
    if (this.mood === 'charging') {
      const pulse = 1.6 + Math.sin(this.idleTime * 5.0) * 0.9;
      this.materials.cyanEye.emissiveIntensity = pulse;
      this.materials.chestLed.emissiveIntensity = pulse;
    } else {
      // Aşama 38: seslendirme sırasında göğüs ışığı ve gözler sözcüklerle titreşir (robotun "dudak senkronu")
      const v = this.voiceLevel || 0;
      this.materials.cyanEye.emissiveIntensity = 2.35 + v * 1.1;
      this.materials.chestLed.emissiveIntensity = 1.7 + v * 2.6;
    }
  }

  _applyFingerCurl(arm, curl) {
    for (const f of arm.fingers) {
      if (f.isThumb) {
        f.base.rotation.x = -curl * 0.55;
        f.distal.rotation.x = -curl * 0.6;
      } else {
        f.base.rotation.x = -curl * 0.75;
        f.distal.rotation.x = -curl * 0.85;
      }
    }
  }

  getVisorWorldTransform(outPos, outQuat) {
    this.fpvAnchor.getWorldPosition(outPos);
    this.fpvAnchor.getWorldQuaternion(outQuat);
  }

  getJointSnapshot() {
    return { ...this.jointAngles };
  }

  dispose() {
    this.root.traverse((obj) => {
      if (obj.isMesh && obj.geometry) obj.geometry.dispose();
    });
    for (const mat of Object.values(this.materials)) {
      mat.dispose();
    }
  }
}
