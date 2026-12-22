import * as THREE from 'three';

export class ResearchGarden {
  constructor(scene, physics, textures) {
    this.scene = scene;
    this.physics = physics;
    this.textures = textures;

    this.group = new THREE.Group();
    this.group.name = 'ResearchGarden';
    this.scene.add(this.group);

    // Key world coordinates
    this.laneOrigin = new THREE.Vector3(-4.5, 0, 0.0); // 0 m mark of the 0–9 m experiment lane
    this.chargerPos = new THREE.Vector3(-7.2, 0, 5.4);
    this.doorCenter = new THREE.Vector3(-8.4, 0, -4.6);

    // Interactive states
    this.doorOpen = false;
    this.doorProgress = 0; // 0 = closed, 1 = open
    this.experimentBallId = 'exp_ball';
    this.extraBallIds = [];
    this.cubeIds = [];
    this.walkableObstacles = []; // 2D AABB/circle footprints for procedural navigation

    // Animated references
    this.waterMesh = null;
    this.grassMesh = null;
    this.fernMesh = null;
    this.treeCanopies = [];
    this.chargerRingMat = null;
    this.goalMarkerGroup = null;
    this.predMarkerGroup = null;
    this.doorPanelMesh = null;

    this._materials = [];
    this._geometries = [];
    this._dummy = new THREE.Object3D();

    this._buildMaterials();
    this._buildTerrainAndWalls();
    this._buildResearchFacilityAndDoor();
    this._buildExperimentLaneAndRamps();
    this._buildInteractiveObjects();
    this._buildStairsAndArchitecturalBenches();
    this._buildChargingStation();
    this._buildWaterFeature();
    this._buildVegetationAndTrees();
  }

  _trackGeo(g) { this._geometries.push(g); return g; }
  _trackMat(m) { this._materials.push(m); return m; }

  _buildMaterials() {
    const T = this.textures.sets;
    this.mat = {
      concreteFloor: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0xc8c2b6,
        map: T.concrete.map,
        roughnessMap: T.concrete.roughnessMap,
        normalMap: T.concrete.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.84,
        metalness: 0.04,
      })),
      concreteWall: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0xb7b1a6,
        map: T.concrete.map,
        roughnessMap: T.concrete.roughnessMap,
        normalMap: T.concrete.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.88,
        metalness: 0.03,
      })),
      grassGround: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0x718956,
        map: T.grass.map,
        normalMap: T.grass.normalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.94,
        metalness: 0.0,
      })),
      wood: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0xd9b384,
        map: T.wood.map,
        roughnessMap: T.wood.roughnessMap,
        normalMap: T.wood.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.72,
        metalness: 0.02,
      })),
      darkWood: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0x8f6c47,
        map: T.wood.map,
        normalMap: T.wood.normalMap,
        roughness: 0.78,
        metalness: 0.02,
      })),
      orangeRubber: this._trackMat(new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: T.rubber.map,
        normalMap: T.rubber.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.44,
        metalness: 0.02,
        clearcoat: 0.18,
        clearcoatRoughness: 0.45,
      })),
      glass: this._trackMat(new THREE.MeshPhysicalMaterial({
        color: 0x1a2c34,
        roughness: 0.06,
        metalness: 0.1,
        transmission: 0.62,
        transparent: true,
        opacity: 0.72,
        reflectivity: 0.95,
        ior: 1.5,
      })),
      darkMetal: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0x22292f,
        roughness: 0.38,
        metalness: 0.82,
      })),
      rock: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0x7a7c76,
        normalMap: T.concrete.normalMap,
        roughness: 0.92,
        metalness: 0.04,
      })),
      moss: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0x4b6e32,
        roughness: 0.95,
        metalness: 0.0,
      })),
      bark: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0x625444,
        map: T.bark.map,
        normalMap: T.bark.normalMap,
        roughness: 0.92,
      })),
      foliage: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0x4b7438,
        roughness: 0.78,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })),
      cyanGlow: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0x67f0d4,
        emissive: 0x46e8c8,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      })),
      orangeGlow: this._trackMat(new THREE.MeshStandardMaterial({
        color: 0xff8b42,
        emissive: 0xf06d22,
        emissiveIntensity: 1.6,
        roughness: 0.25,
      })),
    };
  }

  _buildTerrainAndWalls() {
    // Base 30x30 m ground physics slab
    this.physics.addStaticBox(
      'ground_main',
      new THREE.Vector3(0, -0.25, 0),
      new THREE.Vector3(15.5, 0.25, 15.5),
      { tag: 'ground', surface: 'concrete', friction: 0.75, restitution: 0.25 }
    );

    // Lush 30x30 m garden grass base
    const grassPlane = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(30, 30)),
      this.mat.grassGround
    );
    grassPlane.rotation.x = -Math.PI / 2;
    grassPlane.receiveShadow = true;
    grassPlane.userData.kind23='grass'; this.group.add(grassPlane);

    // Sunlit brushed concrete central research patio & 0-9m test courtyard
    const patio = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(17.5, 0.03, 9.2)),
      this.mat.concreteFloor
    );
    patio.position.set(-0.5, 0.005, 0.4);
    patio.receiveShadow = true;
    patio.userData.kind23='patio'; this.group.add(patio);

    // Architectural perimeter enclosure walls (30x30m)
    const wallSpecs = [
      { id: 'wall_n', pos: [0, 1.8, -14.8], size: [30.0, 3.6, 0.45] },
      { id: 'wall_s', pos: [0, 1.4, 14.8], size: [30.0, 2.8, 0.45] },
      // Aşama 37: doğu duvarında sahile açılan 2,4 m'lik geçit
      { id: 'wall_e', pos: [14.8, 1.6, -8.1], size: [0.45, 3.2, 13.8] },
      { id: 'wall_e2', pos: [14.8, 1.6, 8.1], size: [0.45, 3.2, 13.8] },
      { id: 'wall_w', pos: [-14.8, 2.2, 0], size: [0.45, 4.4, 30.0] },
    ];
    for (const w of wallSpecs) {
      const m = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(w.size[0], w.size[1], w.size[2])),
        this.mat.concreteWall
      );
      m.position.set(w.pos[0], w.pos[1], w.pos[2]);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.kind23='wall'; this.group.add(m);

      this.physics.addStaticBox(
        w.id,
        new THREE.Vector3(w.pos[0], w.pos[1], w.pos[2]),
        new THREE.Vector3(w.size[0] / 2, w.size[1] / 2, w.size[2] / 2),
        { tag: 'wall', surface: 'concrete' }
      );
    }

    // Garden pathway stepping stones
    const stoneGeo = this._trackGeo(new THREE.BoxGeometry(1.1, 0.04, 0.72));
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(stoneGeo, this.mat.concreteWall);
      s.position.set(-5.8 + i * 1.35, 0.015, 6.2 + Math.sin(i * 0.7) * 0.45);
      s.rotation.y = Math.sin(i) * 0.08;
      s.receiveShadow = true;
      s.userData.kind23='stone'; this.group.add(s);
    }
  }

  _buildResearchFacilityAndDoor() {
    // Modern concrete research facility pavilion on NW quadrant (inspired by visual reference)
    const facGroup = new THREE.Group();
    facGroup.userData.kind23='lab'; this.group.add(facGroup);

    // Roof cantilevered slab
    const roof = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(6.8, 0.36, 11.8)),
      this.mat.concreteWall
    );
    roof.position.set(-11.4, 3.85, -6.2);
    roof.castShadow = true;
    roof.receiveShadow = true;
    roof.userData.kind23='roof'; facGroup.add(roof);

    // Solid north & west back walls of pavilion
    const northLabWall = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(6.4, 3.7, 0.4)),
      this.mat.concreteWall
    );
    northLabWall.position.set(-11.4, 1.85, -11.9);
    northLabWall.castShadow = true;
    northLabWall.receiveShadow = true;
    northLabWall.userData.kind23='wall'; facGroup.add(northLabWall);

    // Signature curved board-formed concrete wing wall (matching the curved wall in reference image!)
    const curveWallGeo = this._trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 3.75, 28, 1, true, -Math.PI * 0.12, Math.PI * 0.56));
    const curveWall = new THREE.Mesh(curveWallGeo, this.mat.concreteWall);
    curveWall.position.set(-11.2, 1.88, -1.8);
    curveWall.castShadow = true;
    curveWall.receiveShadow = true;
    curveWall.userData.kind23='wall'; facGroup.add(curveWall);

    // Interior lab workbench silhouette visible through glass curtain wall
    const bench = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(1.1, 0.9, 5.2)),
      this.mat.darkWood
    );
    bench.position.set(-12.6, 0.45, -7.2);
    bench.userData.kind23='desk'; facGroup.add(bench);

    // Glass curtain wall with black steel mullions (south-east facade facing garden)
    const glassWindow = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.08, 3.4, 4.6)),
      this.mat.glass
    );
    glassWindow.position.set(-8.4, 1.8, -8.5);
    glassWindow.userData.kind23='glass'; facGroup.add(glassWindow);

    for (let m = 0; m < 4; m++) {
      const mullion = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(0.14, 3.55, 0.1)),
        this.mat.darkMetal
      );
      mullion.position.set(-8.4, 1.8, -10.8 + m * 1.52);
      mullion.castShadow = true;
      mullion.userData.kind23='frame'; facGroup.add(mullion);
    }

    // Physics collider for main facility body
    this.physics.addStaticBox(
      'facility_main',
      new THREE.Vector3(-11.4, 1.85, -8.5),
      new THREE.Vector3(3.0, 1.85, 3.4),
      { tag: 'facility', surface: 'concrete' }
    );
    this.physics.addStaticBox(
      'facility_curve',
      new THREE.Vector3(-10.0, 1.85, -1.5),
      new THREE.Vector3(2.2, 1.85, 1.8),
      { tag: 'facility', surface: 'concrete' }
    );
    this.walkableObstacles.push({ type: 'box', minX: -14.8, maxX: -7.9, minZ: -12.2, maxZ: 0.4, door: true });

    // Interactive Sliding Laboratory Door (z: -5.6 to -3.6, at x = -8.4)
    const doorFrameTop = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.22, 0.24, 2.3)),
      this.mat.darkMetal
    );
    doorFrameTop.position.set(-8.4, 2.55, -4.6);
    facGroup.add(doorFrameTop);

    this.doorPanelMesh = new THREE.Group();
    const doorGlass = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.09, 2.4, 1.85)),
      this.mat.glass
    );
    this.doorPanelMesh.add(doorGlass);
    const doorBorder = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.13, 2.44, 0.1)),
      this.mat.darkMetal
    );
    doorBorder.position.z = 0.9;
    this.doorPanelMesh.add(doorBorder);
    const doorStatusLed = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.15, 0.32, 0.05)),
      this.mat.cyanGlow
    );
    doorStatusLed.position.set(0.02, 1.15, 0.85);
    this.doorPanelMesh.add(doorStatusLed);

    this.doorPanelMesh.position.set(-8.4, 1.22, -4.6);
    this.doorPanelMesh.userData.kind23='door'; facGroup.add(this.doorPanelMesh);

    this.physics.addKinematicBox(
      'lab_door',
      new THREE.Vector3(-8.4, 1.22, -4.6),
      new THREE.Vector3(0.08, 1.22, 0.92),
      { tag: 'door', mesh: this.doorPanelMesh }
    );

    // Hanging ivy vines draping down the curved concrete wall (signature visual detail!)
    const vineLeafGeo = this._trackGeo(new THREE.PlaneGeometry(0.16, 0.16));
    const vineCount = 260;
    const vineInst = new THREE.InstancedMesh(vineLeafGeo, this.mat.foliage, vineCount);
    vineInst.castShadow = true;
    for (let i = 0; i < vineCount; i++) {
      const strand = i % 10;
      const t = Math.floor(i / 10) / 26;
      const ang = -0.1 + strand * 0.15;
      const r = 3.45 + Math.sin(t * 9 + strand) * 0.06;
      const x = -11.2 + Math.sin(ang) * r;
      const z = -1.8 + Math.cos(ang) * r;
      const y = 3.7 - t * (1.8 + (strand % 3) * 0.55);
      this._dummy.position.set(x, y, z);
      this._dummy.rotation.set(t * 2, ang + (i % 5) * 0.4, (i % 3) * 0.3);
      const sc = 0.7 + (i % 4) * 0.18;
      this._dummy.scale.set(sc, sc, sc);
      this._dummy.updateMatrix();
      vineInst.setMatrixAt(i, this._dummy.matrix);
    }
    vineInst.instanceMatrix.needsUpdate = true;
    vineInst.userData.kind23='ivy'; facGroup.add(vineInst);
  }

  _buildExperimentLaneAndRamps() {
    // 0–9 m graduated experiment test lane along X (-4.5 to +4.5, z = 0)
    const tickMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x3b484e,
      roughness: 0.5,
      metalness: 0.4,
    }));
    for (let m = 0; m <= 9; m++) {
      const x = this.laneOrigin.x + m;
      const isMajor = m === 0 || m === 9 || m === 5;
      const tick = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(isMajor ? 0.05 : 0.028, 0.008, isMajor ? 1.55 : 1.05)),
        tickMat
      );
      tick.position.set(x, 0.022, 0);
      tick.receiveShadow = true;
      tick.userData.kind23='lane'; this.group.add(tick);
    }

    // Subtle side lane rails painted on concrete
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(9.4, 0.006, 0.03)),
        tickMat
      );
      rail.position.set(this.laneOrigin.x + 4.5, 0.021, side * 0.8);
      this.group.add(rail);
    }

    // Glowing Cyan Target Zone Marker (moves to current goal distance g in 1..9 m)
    this.goalMarkerGroup = new THREE.Group();
    const goalBar = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.68, 0.012, 1.45)),
      this._trackMat(new THREE.MeshBasicMaterial({
        color: 0x67f0d4,
        transparent: true,
        opacity: 0.22,
      }))
    );
    goalBar.position.y = 0.024;
    this.goalMarkerGroup.add(goalBar);

    const goalLine = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.045, 0.018, 1.55)),
      this.mat.cyanGlow
    );
    goalLine.position.y = 0.026;
    this.goalMarkerGroup.add(goalLine);

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(
        this._trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 12)),
        this.mat.cyanGlow
      );
      post.position.set(0, 0.17, side * 0.78);
      this.goalMarkerGroup.add(post);
    }
    this.goalMarkerGroup.position.set(this.laneOrigin.x + 6.0, 0, 0);
    this.goalMarkerGroup.userData.kind23='target'; this.group.add(this.goalMarkerGroup);

    // Glowing Orange World-Model Prediction Marker
    this.predMarkerGroup = new THREE.Group();
    const predLine = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.035, 0.02, 1.2)),
      this.mat.orangeGlow
    );
    predLine.position.y = 0.027;
    this.predMarkerGroup.add(predLine);
    this.predMarkerGroup.visible = false;
    this.predMarkerGroup.userData.kind23='prediction'; this.group.add(this.predMarkerGroup);

    // Birch Plywood Wedge Ramp #1 (Hero prop matching the reference image, beside launch lane!)
    this._createWoodenRamp('ramp_hero', new THREE.Vector3(-4.5, 0, -1.65), 1.45, 0.34, 0.56, 0.08);
    // Secondary Wooden Ramp #2 in southern testing yard
    this._createWoodenRamp('ramp_south', new THREE.Vector3(2.8, 0, 4.2), 1.85, 0.42, 0.85, -0.45);
  }

  _createWoodenRamp(id, pos, length, height, width, rotY) {
    const shape = new THREE.Shape();
    shape.moveTo(-length / 2, 0);
    shape.lineTo(length / 2, 0);
    shape.lineTo(-length / 2, height);
    shape.closePath();

    const geo = this._trackGeo(new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    }));
    geo.translate(0, 0, -width / 2);

    const rampMesh = new THREE.Mesh(geo, this.mat.wood);
    rampMesh.position.copy(pos);
    rampMesh.rotation.y = rotY;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    rampMesh.userData.kind23='ramp'; this.group.add(rampMesh);

    // Metallic bolts on the vertical face (matching reference image detail!)
    const boltGeo = this._trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 10));
    boltGeo.rotateZ(Math.PI / 2);
    for (const yOff of [0.09, height - 0.09]) {
      const bolt = new THREE.Mesh(boltGeo, this.mat.darkMetal);
      bolt.position.set(-length / 2 - 0.01, yOff, width * 0.35);
      rampMesh.add(bolt);
    }

    // Sloped physics collider approximating the ramp surface
    const slopeAngle = Math.atan2(height, length);
    const slopeLen = Math.hypot(length, height);
    const qY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const qZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -slopeAngle);
    const rot = qY.multiply(qZ);

    this.physics.addStaticBox(
      id,
      new THREE.Vector3(pos.x, pos.y + height * 0.42, pos.z),
      new THREE.Vector3(slopeLen * 0.48, 0.06, width * 0.5),
      { rot, tag: 'ramp', surface: 'wood', friction: 0.52, restitution: 0.25 }
    );
  }

  _buildInteractiveObjects() {
    // 1. Primary 1 kg Orange Rubber Experiment Ball (on 0 m mark of the concrete lane)
    const ballRadius = 0.145;
    const ballGeo = this._trackGeo(new THREE.SphereGeometry(ballRadius, 32, 24));
    this.experimentBallMesh = new THREE.Mesh(ballGeo, this.mat.orangeRubber);
    this.experimentBallMesh.castShadow = true;
    this.experimentBallMesh.receiveShadow = true;
    this.experimentBallMesh.position.set(this.laneOrigin.x, ballRadius + 0.02, this.laneOrigin.z);
    this.experimentBallMesh.userData.kind23='ball'; this.group.add(this.experimentBallMesh);

    this.physics.addDynamicSphere(
      this.experimentBallId,
      this.experimentBallMesh.position.clone(),
      ballRadius,
      {
        mass: 1.0,
        friction: 0.45,
        restitution: 0.58,
        linearDamping: 0.0,
        angularDamping: 0.1,
        rollingDecel: 1.0, // Calibrated 1.0 m/s^2 rolling deceleration matching GENESIS-04 physics scale
        tag: 'experiment_ball',
        mesh: this.experimentBallMesh,
      }
    );

    // 2. Additional Orange Rubber Balls in the garden (including one resting atop the hero wooden ramp!)
    const extraCoords = [
      [-4.68, 0.48, -1.65], // Resting near top of hero wooden ramp like visual reference!
      [1.2, 0.18, 3.6],
      [-1.8, 0.18, 5.2],
    ];
    extraCoords.forEach(([x, y, z], idx) => {
      const mesh = new THREE.Mesh(ballGeo, this.mat.orangeRubber);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(x, y, z);
      mesh.userData.kind23='ball'; this.group.add( mesh );
      const id = `orange_ball_${idx + 1}`;
      this.extraBallIds.push(id);
      this.physics.addDynamicSphere(id, new THREE.Vector3(x, y, z), ballRadius, {
        mass: 0.85,
        friction: 0.52,
        restitution: 0.68,
        linearDamping: 0.12,
        rollingDecel: 0.45,
        tag: 'ball',
        mesh,
      });
    });

    // 3. Movable Wooden Cubes (rigid bodies with mass, friction, torque)
    const cubeSize = 0.42;
    const cubeGeo = this._trackGeo(new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize));
    const cubeCoords = [
      [-1.2, 0.22, -3.4],
      [-0.72, 0.22, -3.45],
      [-0.96, 0.65, -3.42],
      [3.8, 0.22, 2.3],
      [4.32, 0.22, 2.45],
      [0.8, 0.22, -4.2],
    ];
    cubeCoords.forEach(([x, y, z], idx) => {
      const mesh = new THREE.Mesh(cubeGeo, idx % 2 === 0 ? this.mat.wood : this.mat.darkWood);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(x, y, z);
      mesh.userData.kind23='cube'; this.group.add( mesh );
      if(idx===3||idx===5)mesh.material=this._trackMat(new THREE.MeshStandardMaterial({color:idx===3?0x165bff:0xab26ee,roughness:.53}));
      const id = `wooden_cube_${idx + 1}`;
      this.cubeIds.push(id);
      this.physics.addDynamicBox(
        id,
        new THREE.Vector3(x, y, z),
        new THREE.Vector3(cubeSize / 2, cubeSize / 2, cubeSize / 2),
        { mass: 1.8, friction: 0.66, restitution: 0.16, tag: 'wooden_cube', mesh }
      );
    });
  }

  _buildStairsAndArchitecturalBenches() {
    // 3-step architectural concrete stairs leading to a small observation terrace
    for (let s = 0; s < 3; s++) {
      const h = (s + 1) * 0.16;
      const depth = 0.52;
      const x = 6.8 + s * depth;
      const z = 4.5;
      const mesh = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(depth, h, 2.2)),
        this.mat.concreteWall
      );
      mesh.position.set(x, h / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.kind23='step'; this.group.add( mesh );
      this.physics.addStaticBox(
        `stair_${s}`,
        new THREE.Vector3(x, h / 2, z),
        new THREE.Vector3(depth / 2, h / 2, 1.1),
        { tag: 'stairs', surface: 'concrete' }
      );
    }

    // Circular concrete planter ring & low stone benches (seen in background of visual reference!)
    const planter = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(1.75, 1.75, 0.82, 28)),
      this.mat.concreteWall
    );
    planter.position.set(2.5, 0.41, -7.8);
    planter.castShadow = true;
    planter.receiveShadow = true;
    planter.userData.kind23='planter'; this.group.add(planter);
    this.physics.addStaticBox(
      'planter_ring',
      new THREE.Vector3(2.5, 0.41, -7.8),
      new THREE.Vector3(1.65, 0.41, 1.65),
      { tag: 'obstacle', surface: 'concrete' }
    );
    this.walkableObstacles.push({ type: 'circle', x: 2.5, z: -7.8, r: 2.05 });

    // Low concrete garden bench next to planter
    const benchTop = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.4, 0.14, 0.62)),
      this.mat.concreteWall
    );
    benchTop.position.set(5.6, 0.48, -4.6);
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    benchTop.userData.kind23='bench'; this.group.add(benchTop);
    for (const dx of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(0.18, 0.44, 0.52)),
        this.mat.concreteWall
      );
      leg.position.set(5.6 + dx, 0.22, -4.6);
      leg.castShadow = true;
      this.group.add(leg);
    }
    this.physics.addStaticBox(
      'garden_bench',
      new THREE.Vector3(5.6, 0.28, -4.6),
      new THREE.Vector3(1.2, 0.28, 0.32),
      { tag: 'obstacle', surface: 'concrete' }
    );
    this.walkableObstacles.push({ type: 'box', minX: 4.1, maxX: 7.1, minZ: -5.2, maxZ: -4.0 });
  }

  _buildChargingStation() {
    const g = new THREE.Group();
    g.position.copy(this.chargerPos);
    g.userData.kind23='charger'; this.group.add(g);

    // Base induction pad
    const pad = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(0.95, 1.05, 0.07, 28)),
      this.mat.darkMetal
    );
    pad.position.y = 0.035;
    pad.receiveShadow = true;
    g.add(pad);

    this.chargerRingMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x67f0d4,
      emissive: 0x45e8c8,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    }));
    const ring = new THREE.Mesh(
      this._trackGeo(new THREE.TorusGeometry(0.74, 0.028, 12, 32)),
      this.chargerRingMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.075;
    g.add(ring);

    // Sleek charging totem pylon
    const pylon = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.32, 1.35, 0.22)),
      this.mat.concreteWall
    );
    pylon.position.set(-0.85, 0.68, 0);
    pylon.castShadow = true;
    g.add(pylon);

    const statusBar = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.06, 0.65, 0.05)),
      this.mat.orangeGlow
    );
    statusBar.position.set(-0.68, 0.82, 0);
    g.add(statusBar);

    this.physics.addStaticBox(
      'charging_station',
      new THREE.Vector3(this.chargerPos.x - 0.85, 0.68, this.chargerPos.z),
      new THREE.Vector3(0.22, 0.68, 0.18),
      { tag: 'charger', surface: 'metal' }
    );
  }

  _buildWaterFeature() {
    // Shallow stone reflecting pond at (8.5, 0, -8.2)
    const wx = 8.5, wz = -8.2;
    const basinRim = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(2.65, 2.75, 0.24, 32, 1, true)),
      this.mat.concreteWall
    );
    basinRim.position.set(wx, 0.12, wz);
    basinRim.receiveShadow = true;
    this.group.add(basinRim);

    const bed = new THREE.Mesh(
      this._trackGeo(new THREE.CircleGeometry(2.6, 32)),
      this.mat.rock
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(wx, 0.02, wz);
    this.group.add(bed);

    const waterMat = this._trackMat(new THREE.MeshPhysicalMaterial({
      color: 0x2c6870,
      normalMap: this.textures.sets.waterNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.07,
      metalness: 0.12,
      transmission: 0.55,
      transparent: true,
      opacity: 0.84,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.6,
    }));
    this.waterMesh = new THREE.Mesh(
      this._trackGeo(new THREE.CircleGeometry(2.58, 32)),
      waterMat
    );
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(wx, 0.16, wz);
    this.waterMesh.receiveShadow = true;
    this.waterMesh.userData.kind23='pond'; this.group.add(this.waterMesh);

    this.walkableObstacles.push({ type: 'circle', x: wx, z: wz, r: 2.85 });
  }

  _buildVegetationAndTrees() {
    // 1. Detailed Multi-Branch Trees with LOD along garden perimeter
    const treePositions = [
      [11.2, -11.5, 1.15],
      [12.4, -5.2, 1.05],
      [11.8, 2.8, 1.2],
      [10.5, 10.6, 1.1],
      [3.5, 11.8, 0.95],
      [-5.2, 11.4, 1.1],
      [-11.8, 9.5, 1.05],
      [4.2, -12.0, 1.15],
      [-2.5, -11.8, 1.0],
    ];

    for (const [tx, tz, sc] of treePositions) {
      const lod = new THREE.LOD();
      const high = this._createTreeGroup(sc, true);
      const low = this._createTreeGroup(sc, false);
      lod.addLevel(high, 0);
      lod.addLevel(low, 18);
      lod.position.set(tx, 0, tz);
      lod.userData.kind23='tree'; this.group.add(lod);
      this.walkableObstacles.push({ type: 'circle', x: tx, z: tz, r: 0.7 * sc });
    }

    // 2. Sculpted mossy rocks/boulders (like the foreground/midground rocks in reference image)
    const rockGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.55, 1));
    const rockCoords = [
      [8.2, 0.25, -2.5, 1.4],
      [9.4, 0.18, -1.6, 0.95],
      [6.5, 0.22, -6.0, 1.1],
      [-6.8, 0.18, 8.2, 1.2],
      [2.2, 0.15, 8.8, 1.0],
      [-7.2, 0.16, 2.2, 0.72],
    ];
    for (const [rx, ry, rz, sc] of rockCoords) {
      const rock = new THREE.Mesh(rockGeo, this.mat.rock);
      rock.position.set(rx, ry, rz);
      rock.scale.set(sc * 1.2, sc * 0.7, sc);
      rock.rotation.set(rx, rz, ry);
      rock.castShadow = true;
      rock.receiveShadow = true;
      rock.userData.kind23='rock'; this.group.add(rock);

      const mossCap = new THREE.Mesh(
        this._trackGeo(new THREE.SphereGeometry(0.35 * sc, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        this.mat.moss
      );
      mossCap.position.set(rx, ry + 0.24 * sc, rz);
      mossCap.scale.set(1.1, 0.45, 0.95);
      mossCap.userData.kind23='moss'; this.group.add(mossCap);
    }

    // 3. Instanced Grass Blades (2,200 blades outside the concrete patio)
    const bladeGeo = this._trackGeo(new THREE.ConeGeometry(0.022, 0.24, 3));
    bladeGeo.translate(0, 0.12, 0);
    const grassCount = 2200;
    this.grassMesh = new THREE.InstancedMesh(bladeGeo, this.mat.foliage, grassCount);
    this.grassBaseData = [];
    const color = new THREE.Color();
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    while (placed < grassCount) {
      const x = (rand() - 0.5) * 28.0;
      const z = (rand() - 0.5) * 28.0;
      // Keep central concrete patio clear
      if (x > -9.2 && x < 8.4 && z > -4.2 && z < 5.0) continue;
      if (x < -8.2 && z < 0.2) continue;
      if (Math.hypot(x - 8.5, z + 8.2) < 2.8) continue;
      const scaleY = 0.65 + rand() * 1.15;
      const rotY = rand() * Math.PI * 2;
      this._dummy.position.set(x, 0, z);
      this._dummy.rotation.set((rand() - 0.5) * 0.25, rotY, (rand() - 0.5) * 0.25);
      this._dummy.scale.set(0.8 + rand() * 0.6, scaleY, 0.8 + rand() * 0.6);
      this._dummy.updateMatrix();
      this.grassMesh.setMatrixAt(placed, this._dummy.matrix);
      color.setHSL(0.26 + rand() * 0.06, 0.38 + rand() * 0.14, 0.26 + rand() * 0.14);
      this.grassMesh.setColorAt(placed, color);
      if (placed < 300) {
        this.grassBaseData.push({ idx: placed, x, z, rotY, scaleY });
      }
      placed++;
    }
    this.grassMesh.instanceMatrix.needsUpdate = true;
    if (this.grassMesh.instanceColor) this.grassMesh.instanceColor.needsUpdate = true;
    this.grassMesh.userData.kind23='grass'; this.group.add(this.grassMesh);

    // 4. Instanced Lush Ferns (matching the ferns in the visual reference!)
    const frondGeo = this._trackGeo(new THREE.PlaneGeometry(0.18, 0.72));
    frondGeo.translate(0, 0.36, 0);
    const fernClusters = [
      [8.6, -2.0], [9.8, -1.2], [7.6, -4.8], [6.2, 7.6], [-6.2, 7.4], [1.8, -8.8], [-3.2, -9.2],
    ];
    const frondsPerCluster = 9;
    this.fernMesh = new THREE.InstancedMesh(frondGeo, this.mat.foliage, fernClusters.length * frondsPerCluster);
    let fi = 0;
    for (const [fx, fz] of fernClusters) {
      for (let k = 0; k < frondsPerCluster; k++) {
        const ang = (k / frondsPerCluster) * Math.PI * 2;
        this._dummy.position.set(fx, 0.02, fz);
        this._dummy.rotation.set(0.68 + (k % 3) * 0.12, ang, 0);
        const s = 0.85 + (k % 3) * 0.22;
        this._dummy.scale.set(s, s, s);
        this._dummy.updateMatrix();
        this.fernMesh.setMatrixAt(fi++, this._dummy.matrix);
      }
    }
    this.fernMesh.instanceMatrix.needsUpdate = true;
    this.fernMesh.castShadow = true;
    this.fernMesh.userData.kind23='fern'; this.group.add(this.fernMesh);

    // 5. Instanced Fallen Autumn/Garden Leaves on the concrete & grass
    const leafGeo = this._trackGeo(new THREE.CircleGeometry(0.065, 5));
    leafGeo.rotateX(-Math.PI / 2);
    const leafMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xb6743c,
      roughness: 0.86,
      side: THREE.DoubleSide,
    }));
    const leafCount = 160;
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    for (let i = 0; i < leafCount; i++) {
      const lx = (rand() - 0.5) * 24;
      const lz = (rand() - 0.5) * 24;
      this._dummy.position.set(lx, 0.025, lz);
      this._dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const s = 0.65 + rand() * 0.85;
      this._dummy.scale.set(s, 1, s * 0.62);
      this._dummy.updateMatrix();
      leafInst.setMatrixAt(i, this._dummy.matrix);
      color.setHSL(0.07 + rand() * 0.05, 0.52, 0.34 + rand() * 0.16);
      leafInst.setColorAt(i, color);
    }
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    leafInst.userData.kind23='leaf'; this.group.add(leafInst);
  }

  _createTreeGroup(scale, detailed) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(0.18 * scale, 0.32 * scale, 3.8 * scale, detailed ? 10 : 6)),
      this.mat.bark
    );
    trunk.position.y = 1.9 * scale;
    trunk.castShadow = detailed;
    trunk.receiveShadow = true;
    g.add(trunk);

    const canopy = new THREE.Group();
    canopy.position.y = 3.8 * scale;
    g.add(canopy);
    if (detailed) this.treeCanopies.push(canopy);

    const clusters = detailed
      ? [[0, 0.8, 0, 1.85], [1.1, 0.3, 0.6, 1.35], [-1.0, 0.4, -0.7, 1.4], [0.4, 1.3, -0.8, 1.25], [-0.7, 0.9, 0.9, 1.3]]
      : [[0, 0.7, 0, 2.15]];

    for (const [cx, cy, cz, r] of clusters) {
      const puff = new THREE.Mesh(
        this._trackGeo(new THREE.IcosahedronGeometry(r * scale, detailed ? 1 : 0)),
        this.mat.foliage
      );
      puff.position.set(cx * scale, cy * scale, cz * scale);
      puff.castShadow = detailed;
      puff.receiveShadow = true;
      canopy.add(puff);
    }
    return g;
  }

  setGoalMarker(meters) {
    if (this.goalMarkerGroup) {
      this.goalMarkerGroup.position.x = this.laneOrigin.x + meters;
    }
  }

  setPredMarker(meters, visible = true) {
    if (this.predMarkerGroup) {
      this.predMarkerGroup.visible = visible;
      if (visible) {
        this.predMarkerGroup.position.x = this.laneOrigin.x + THREE.MathUtils.clamp(meters, 0, 11);
      }
    }
  }

  toggleDoor(forceState = null) {
    this.doorOpen = forceState !== null ? Boolean(forceState) : !this.doorOpen;
    return this.doorOpen;
  }

  getExperimentBallPosition() {
    const st = this.physics.getBodyState(this.experimentBallId);
    return st ? st.pos : this.laneOrigin.clone();
  }

  isNearCharger(pos) {
    return Math.hypot(pos.x - this.chargerPos.x, pos.z - this.chargerPos.z) < 1.15;
  }

  resolveWalkablePosition(nx, nz, ox, oz) {
    let x = nx;
    let z = nz;
    let y = 0;

    for (const ob of this.walkableObstacles) {
      if (ob.type === 'box') {
        // Aşama 30: kapı tam açıkken yalnız kapı eşiği (x>-9.4, z -5.4..-3.8) geçilebilir; kapalıyken bina katı kalır
        if (ob.door && this.doorProgress > 0.9 && x > -9.4 && z > -5.4 && z < -3.8) continue;
        if (x > ob.minX && x < ob.maxX && z > ob.minZ && z < ob.maxZ) {
          // Push back along axis that wasn't inside previously
          if (ox <= ob.minX || ox >= ob.maxX) x = ox;
          else z = oz;
        }
      } else if (ob.type === 'circle') {
        const dx = x - ob.x;
        const dz = z - ob.z;
        const d = Math.hypot(dx, dz);
        if (d < ob.r && d > 0.0001) {
          x = ob.x + (dx / d) * ob.r;
          z = ob.z + (dz / d) * ob.r;
        }
      }
    }

    // Step height on the 3-step garden stairs (x: 6.54..8.1, z: 3.4..5.6)
    if (z > 3.4 && z < 5.6 && x > 6.54 && x < 8.1) {
      const stepIdx = Math.min(2, Math.max(0, Math.floor((x - 6.54) / 0.52)));
      y = (stepIdx + 1) * 0.16;
    }

    return { x, y, z };
  }

  getSurfaceAt(x, z) {
    if (Math.hypot(x - 8.5, z + 8.2) < 2.65) return 'su';
    if (Math.hypot(x - this.chargerPos.x, z - this.chargerPos.z) < 1.1) return 'şarj_pedi';
    if (x > -9.2 && x < 8.4 && z > -4.2 && z < 5.0) return 'beton';
    return 'çim';
  }

  update(dt, windTime, windStrength = 0.65) {
    // Animate sliding laboratory door + physics collider
    const targetDoor = this.doorOpen ? 1 : 0;
    if (Math.abs(this.doorProgress - targetDoor) > 0.001) {
      this.doorProgress = THREE.MathUtils.lerp(this.doorProgress, targetDoor, Math.min(1, dt * 4.5));
      const zPos = -4.6 + this.doorProgress * 1.75;
      this.doorPanelMesh.position.z = zPos;
      this.physics.setKinematicTransform('lab_door', new THREE.Vector3(-8.4, 1.22, zPos));
    }

    // Animate shallow water surface ripples
    if (this.waterMesh && this.waterMesh.material.normalMap) {
      this.waterMesh.material.normalMap.offset.x = (windTime * 0.035) % 1;
      this.waterMesh.material.normalMap.offset.y = (windTime * 0.022) % 1;
    }

    // Subtle wind-driven tree canopy sway
    for (let i = 0; i < this.treeCanopies.length; i++) {
      const c = this.treeCanopies[i];
      c.rotation.z = Math.sin(windTime * 1.1 + i * 1.7) * 0.035 * windStrength;
      c.rotation.x = Math.cos(windTime * 0.85 + i * 1.3) * 0.025 * windStrength;
    }

    // Subtle wind animation on foreground grass sample
    if (this.grassMesh && this.grassBaseData.length) {
      for (let i = 0; i < this.grassBaseData.length; i++) {
        const b = this.grassBaseData[i];
        const sway = Math.sin(windTime * 2.4 + b.x * 0.5 + b.z * 0.4) * 0.14 * windStrength;
        this._dummy.position.set(b.x, 0, b.z);
        this._dummy.rotation.set(sway, b.rotY, sway * 0.5);
        this._dummy.scale.set(1, b.scaleY, 1);
        this._dummy.updateMatrix();
        this.grassMesh.setMatrixAt(b.idx, this._dummy.matrix);
      }
      this.grassMesh.instanceMatrix.needsUpdate = true;
    }

    // Charger ring gentle breathing glow
    if (this.chargerRingMat) {
      this.chargerRingMat.emissiveIntensity = 1.5 + Math.sin(windTime * 2.8) * 0.45;
    }
  }

  dispose() {
    for (const g of this._geometries) g.dispose();
    for (const m of this._materials) m.dispose();
    this._geometries.length = 0;
    this._materials.length = 0;
  }
}
