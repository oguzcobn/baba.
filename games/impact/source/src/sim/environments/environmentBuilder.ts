import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { EnvironmentId, SurfaceProperties, WeatherId } from '../types';
import { ProceduralTexturePack } from '../rendering/proceduralTextures';

export interface BuiltEnvironment {
  id: EnvironmentId;
  group: THREE.Group;
  bodies: RAPIER.RigidBody[];
  roadMaterials: THREE.MeshStandardMaterial[];
  streetLightMaterials: THREE.MeshStandardMaterial[];
  streetPointLights: THREE.PointLight[];
  baseFriction: number;
  isIndoor: boolean;
  setWeatherSurface: (weather: WeatherId) => void;
  getSurfacePropertiesAt: (x: number, z: number, weather: WeatherId) => SurfaceProperties;
  dispose: () => void;
}

export function buildEnvironment(
  envId: EnvironmentId,
  world: RAPIER.World,
  scene: THREE.Scene,
  textures: ProceduralTexturePack
): BuiltEnvironment {
  const group = new THREE.Group();
  const bodies: RAPIER.RigidBody[] = [];
  const disposables: { dispose: () => void }[] = [];
  const roadMaterials: THREE.MeshStandardMaterial[] = [];
  const streetLightMaterials: THREE.MeshStandardMaterial[] = [];
  const streetPointLights: THREE.PointLight[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const addStaticBox = (
    w: number,
    h: number,
    l: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotX = 0,
    rotY = 0,
    rotZ = 0,
    castShadow = true,
    receiveShadow = true,
    friction = 0.85
  ): THREE.Mesh => {
    const geo = trackGeo(new THREE.BoxGeometry(w, h, l));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rotX, rotY, rotZ);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);

    const q = new THREE.Quaternion().setFromEuler(mesh.rotation);
    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, y, z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(w * 0.5, h * 0.5, l * 0.5)
        .setFriction(friction)
        .setRestitution(0.05),
      rb
    );
    bodies.push(rb);
    return mesh;
  };

  const addStaticCylinder = (
    radius: number,
    height: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const geo = trackGeo(new THREE.CylinderGeometry(radius, radius, height, 20));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    world.createCollider(
      RAPIER.ColliderDesc.cylinder(height * 0.5, radius).setFriction(0.75).setRestitution(0.06),
      rb
    );
    bodies.push(rb);
    return mesh;
  };

  // Shared materials
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltAlbedo,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.82,
      metalness: 0.08,
    })
  );
  roadMaterials.push(asphaltMat);

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteAlbedo,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: textures.concreteRoughness,
      roughness: 0.86,
      metalness: 0.05,
    })
  );

  const gravelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.gravelAlbedo,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: textures.gravelRoughness,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  roadMaterials.push(gravelMat);

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5a4332',
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const reflectorRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#ef4444',
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })
  );

  const warningSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.42,
      metalness: 0.14,
    })
  );

  const addRoadSign = (x: number, y: number, z: number, rotY = 0) => {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 2.5, 8)), steelGuardrailMat);
    post.position.set(x, y + 1.25, z);
    post.castShadow = true;
    group.add(post);

    const plate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.75, 0.04)), warningSignMat);
    plate.position.set(x, y + 2.3, z);
    plate.rotation.set(0, rotY, Math.PI * 0.25);
    plate.castShadow = true;
    group.add(plate);
  };

  const addDelineatorPost = (x: number, y: number, z: number) => {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.88, 0.08)), laneWhiteMat);
    post.position.set(x, y + 0.44, z);
    post.castShadow = true;
    group.add(post);
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.14, 0.09)), reflectorRedMat);
    band.position.set(x, y + 0.74, z);
    group.add(band);
  };

  const barrierChevronMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barrierChevron,
      roughness: 0.52,
      metalness: 0.14,
    })
  );

  const steelGuardrailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9aa4b2',
      metalness: 0.82,
      roughness: 0.34,
    })
  );

  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#252b34',
      metalness: 0.72,
      roughness: 0.42,
    })
  );

  const laneWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#c8cfd8',
      roughness: 0.78,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const laneAmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cf911a',
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fde68a',
      emissiveIntensity: 0.2,
      roughness: 0.25,
    })
  );
  streetLightMaterials.push(lampBulbMat);

  const addStreetLamp = (x: number, z: number, armDirX: number, addLight = false) => {
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 7.6, 10)), darkSteelMat);
    pole.position.set(x, 3.8, z);
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.09, 0.1)), darkSteelMat);
    arm.position.set(x + armDirX * 1.0, 7.45, z);
    arm.castShadow = true;
    group.add(arm);

    const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.1, 0.26)), lampBulbMat);
    lamp.position.set(x + armDirX * 1.85, 7.36, z);
    group.add(lamp);

    if (addLight) {
      const pl = new THREE.PointLight(0xffe6b3, 0, 32, 1.8);
      pl.position.set(x + armDirX * 1.85, 7.0, z);
      group.add(pl);
      streetPointLights.push(pl);
    }
  };

  let baseFriction = 0.96;
  let isIndoor = false;

  // ============================================================================
  // 1. CRASH TEST LABORATORY
  // ============================================================================
  if (envId === 'lab') {
    isIndoor = true;
    baseFriction = 0.96;

    const labFloorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#8d96a3',
        map: textures.labFloorAlbedo,
        roughnessMap: textures.labFloorRoughness,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    roadMaterials.push(labFloorMat);

    // Main lab floor slab (180m x 120m)
    addStaticBox(120, 1.0, 180, 0, -0.5, 0, labFloorMat, 0, 0, 0, false, true, 0.96);

    // Primary Rigid Concrete Crash Barrier at Z = +28m (Frontal / Offset target)
    addStaticBox(9.2, 2.2, 2.6, 0, 1.1, 28, concreteMat, 0, 0, 0, true, true, 0.9);
    // High-contrast fiducial impact face mounted cleanly on front of barrier
    const facePlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 1.65, 0.08)), barrierChevronMat);
    facePlate.position.set(0, 0.92, 26.68);
    facePlate.castShadow = true;
    facePlate.receiveShadow = true;
    group.add(facePlate);

    // Offset Rigid Steel Pole (IIHS / Euro NCAP 254mm rigid pole test at X = -9m, Z = +26m)
    addStaticCylinder(0.22, 3.2, -9.5, 1.6, 26, barrierChevronMat);

    // Angled 30-degree deflection barrier on right lane (X = +11m, Z = +26m)
    addStaticBox(5.2, 1.6, 1.4, 11.5, 0.8, 26, barrierChevronMat, 0, -0.45, 0, true, true, 0.88);

    // Center crash-sled optical guide strip along Z = -40m to +26m
    const sledStrip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.42, 66)), laneAmberMat);
    sledStrip.rotation.x = -Math.PI / 2;
    sledStrip.position.set(0, 0.012, -7);
    sledStrip.receiveShadow = true;
    group.add(sledStrip);

    // Distance tick bars every 5 meters
    for (let z = -25; z <= 25; z += 5) {
      const tick = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.5, 0.12)), laneWhiteMat);
      tick.rotation.x = -Math.PI / 2;
      tick.position.set(0, 0.013, z);
      tick.receiveShadow = true;
      group.add(tick);
    }

    // Architectural Proving Hall Structural Walls, Concrete Wainscoting, Trusses & Light Banks
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#2b323d', roughness: 0.85, metalness: 0.1 })
    );
    const dadoMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#3b4350', roughness: 0.82, metalness: 0.08 })
    );
    addStaticBox(1.5, 14, 180, -34, 7, 0, wallMat, 0, 0, 0, false, true);
    addStaticBox(1.5, 14, 180, 34, 7, 0, wallMat, 0, 0, 0, false, true);
    addStaticBox(70, 14, 1.5, 0, 7, 58, wallMat, 0, 0, 0, false, true);
    addStaticBox(70, 14, 1.5, 0, 7, -64, wallMat, 0, 0, 0, false, true);

    // Lower concrete safety dado & subtle amber acoustic stripe on back wall
    const backDado = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(68, 3.2, 0.25)), dadoMat);
    backDado.position.set(0, 1.6, 57.1);
    backDado.receiveShadow = true;
    group.add(backDado);
    const backStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(68, 0.16, 0.28)), laneAmberMat);
    backStripe.position.set(0, 3.25, 57.08);
    group.add(backStripe);

    const lightFixtureMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#cfd8e4',
        emissive: '#b8cce6',
        emissiveIntensity: 0.45,
        roughness: 0.55,
      })
    );
    for (let z = -42; z <= 42; z += 14) {
      const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(68, 0.55, 0.45)), darkSteelMat);
      beam.position.set(0, 11.4, z);
      group.add(beam);

      const fixture = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 0.16, 1.0)), lightFixtureMat);
      fixture.position.set(0, 10.95, z);
      group.add(fixture);

      // Vertical architectural wall columns
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 12, 0.9)), darkSteelMat);
        col.position.set(side * 33, 6, z);
        group.add(col);
      }
    }

    // High-speed Crash Camera Tripod Towers flanking the impact zone (casting real shadows)
    for (const side of [-1, 1]) {
      const stand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.25, 2.2, 8)), darkSteelMat);
      stand.position.set(side * 8.5, 1.1, 21);
      stand.castShadow = true;
      stand.receiveShadow = true;
      group.add(stand);
      const camBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.32, 0.55)), darkSteelMat);
      camBody.position.set(side * 8.5, 2.32, 21);
      camBody.lookAt(0, 1.0, 26);
      camBody.castShadow = true;
      group.add(camBody);
    }
  }

  // ============================================================================
  // 2. INTERSTATE HIGHWAY
  // ============================================================================
  else if (envId === 'highway') {
    baseFriction = 1.0;

    // Wide surrounding terrain grass/earth apron so world never floats in void
    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#394637', roughness: 0.95, metalness: 0.0 })
    );
    addStaticBox(480, 1.0, 620, 0, -0.58, 80, terrainMat, 0, 0, 0, false, true, 0.72);

    // 4-Lane Asphalt Highway Deck (22m wide x 540m long)
    addStaticBox(22, 1.0, 540, 0, -0.5, 80, asphaltMat, 0, 0, 0, false, true, 1.0);

    // Highway center double-amber median & white dashed lane dividers
    for (const dx of [-0.18, 0.18]) {
      const line = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 520)), laneAmberMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(dx, 0.02, 80);
      line.receiveShadow = true;
      group.add(line);
    }
    for (const lx of [-5.2, 5.2]) {
      for (let z = -150; z <= 320; z += 14) {
        const dash = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.16, 5.2)), laneWhiteMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(lx, 0.02, z);
        dash.receiveShadow = true;
        group.add(dash);
      }
    }
    // Outer solid shoulder lines
    for (const sx of [-10.2, 10.2]) {
      const edge = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.2, 520)), laneWhiteMat);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(sx, 0.02, 80);
      edge.receiveShadow = true;
      group.add(edge);
    }

    // Steel W-Beam Guardrails (physically collidable!)
    for (const side of [-1, 1]) {
      addStaticBox(0.35, 0.85, 520, side * 11.4, 0.45, 80, steelGuardrailMat, 0, 0, 0, true, true, 0.55);
    }

    // Concrete Overpass Bridge at Z = 95m
    addStaticBox(44, 1.6, 12, 0, 7.6, 95, concreteMat, 0, 0, 0, true, true);
    for (const px of [-13.5, 13.5]) {
      addStaticBox(1.8, 7.2, 2.2, px, 3.6, 95, concreteMat, 0, 0, 0, true, true);
    }

    // Highway Concrete Tunnel at Z = 185m..245m
    addStaticBox(24, 1.2, 60, 0, 7.4, 215, concreteMat, 0, 0, 0, true, true);
    addStaticBox(1.5, 7.2, 60, -12.2, 3.6, 215, concreteMat, 0, 0, 0, true, true);
    addStaticBox(1.5, 7.2, 60, 12.2, 3.6, 215, concreteMat, 0, 0, 0, true, true);

    // Overhead Highway Gantry Sign at Z = 42m
    const signBoardMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.48, metalness: 0.15 })
    );
    const truss = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(25, 0.45, 0.45)), steelGuardrailMat);
    truss.position.set(0, 7.4, 42);
    truss.castShadow = true;
    group.add(truss);
    const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.4, 2.2, 0.16)), signBoardMat);
    signBoard.position.set(0, 7.4, 41.7);
    signBoard.castShadow = true;
    group.add(signBoard);
    for (const side of [-1, 1]) {
      addStaticBox(0.45, 7.8, 0.45, side * 12.4, 3.9, 42, steelGuardrailMat);
    }

    // Streetlights along highway shoulders
    for (let z = -80; z <= 170; z += 36) {
      addStreetLamp(-11.8, z, 1, z >= -10 && z <= 110);
      addStreetLamp(11.8, z + 18, -1, false);
    }

    // Subtle highway shoulder rumble strips & delineator posts (visual + gentle curb lip outside travel lanes)
    for (let z = -60; z <= 170; z += 18) {
      addDelineatorPost(-10.85, 0, z);
      addDelineatorPost(10.85, 0, z);
    }
    // Expansion joint plates before overpass bridge
    for (const jz of [86, 104]) {
      const joint = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(21.4, 0.22)), darkSteelMat);
      joint.rotation.x = -Math.PI / 2;
      joint.position.set(0, 0.022, jz);
      group.add(joint);
    }
    addRoadSign(-12.6, 0, 22, 0.15);
    addRoadSign(12.6, 0, 68, -0.15);

    // Instanced roadside pine trees & distant hills for atmospheric perspective
    addInstancedTrees(group, disposables, 110, (i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (18 + ((i * 37) % 85));
      const z = -120 + ((i * 53) % 420);
      return [x, 0, z];
    });
  }

  // ============================================================================
  // 3. OPEN TESTING GROUND (Ramps, Rollover Rig, Washboard, Skidpad, Barriers)
  // ============================================================================
  else if (envId === 'proving') {
    baseFriction = 0.98;

    // Vast 420m x 420m asphalt proving ground
    addStaticBox(420, 1.0, 420, 0, -0.5, 40, asphaltMat, 0, 0, 0, false, true, 0.98);

    // Runway distance lane markings
    for (let z = -40; z <= 180; z += 12) {
      const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.24, 5.0)), laneWhiteMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.02, z);
      m.receiveShadow = true;
      group.add(m);
    }

    // 1. Symmetric High-Speed Launch Ramp (X = 0, Z = +55m)
    addStaticBox(7.2, 0.45, 11.5, 0, 1.05, 55, concreteMat, -0.21, 0, 0, true, true, 0.92);
    // Landing safety apron markers
    const rampEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.3, 0.14, 0.25)), barrierChevronMat);
    rampEdge.position.set(0, 2.38, 60.5);
    group.add(rampEdge);

    // 2. Asymmetric Corkscrew Rollover Ramp (X = -14m, Z = +48m)
    addStaticBox(2.2, 0.35, 9.0, -14.8, 0.62, 48, barrierChevronMat, -0.18, 0, -0.26, true, true, 0.9);
    // Low concrete trip curb adjacent to corkscrew
    addStaticBox(0.6, 0.28, 12.0, -11.5, 0.14, 48, concreteMat, 0, 0, 0, true, true, 0.9);

    // 3. Suspension Durability Washboard / Alternating Speed Bumps (X = +16m, Z = +12m..+84m)
    for (let i = 0; i < 16; i++) {
      const bz = 14 + i * 4.2;
      const bx = i % 2 === 0 ? 14.8 : 17.2;
      addStaticBox(3.4, 0.16, 0.85, bx, 0.08, bz, concreteMat, 0, 0, 0, true, true, 0.9);
    }

    // 4. Rigid Concrete Crash Barriers Array (X = -32m, Z = +38m)
    addStaticBox(8.5, 2.0, 2.2, -32, 1.0, 38, barrierChevronMat, 0, 0, 0, true, true, 0.9);
    addStaticCylinder(0.28, 3.2, -24, 1.6, 38, barrierChevronMat);

    // 5. Wet Handling Slalom Pylons (X = +36m, Z = +15m..+120m)
    const coneMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.45, metalness: 0.05 })
    );
    for (let i = 0; i < 8; i++) {
      const cz = 18 + i * 14;
      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.82, 12)), coneMat);
      cone.position.set(36, 0.41, cz);
      cone.castShadow = true;
      group.add(cone);
    }

    // 6. Low-Mu Ice/Basalt Skidpad Zone (X = +62m, Z = +45m, 34m x 60m) for ABS/ESC calibration
    const icePadMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#a8c8df',
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
      })
    );
    const icePad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(34, 60)), icePadMat);
    icePad.rotation.x = -Math.PI / 2;
    icePad.position.set(62, 0.02, 45);
    icePad.receiveShadow = true;
    group.add(icePad);
    addRoadSign(43, 0, 18, 0.25);

    // Perimeter earthen berms + distant trees
    const bermMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#465242', roughness: 0.95 })
    );
    addStaticBox(440, 6, 12, 0, 2.5, 252, bermMat, 0, 0, 0, false, true);
    addStaticBox(440, 6, 12, 0, 2.5, -172, bermMat, 0, 0, 0, false, true);
    addStaticBox(12, 6, 440, -212, 2.5, 40, bermMat, 0, 0, 0, false, true);
    addStaticBox(12, 6, 440, 212, 2.5, 40, bermMat, 0, 0, 0, false, true);

    addInstancedTrees(group, disposables, 85, (i) => {
      const a = (i / 85) * Math.PI * 2;
      const rad = 165 + (i % 5) * 8;
      return [Math.cos(a) * rad, 0, 40 + Math.sin(a) * rad];
    });
  }

  // ============================================================================
  // 4. MODERN CITY DISTRICT
  // ============================================================================
  else if (envId === 'city') {
    baseFriction = 0.95;

    // Urban road surface base
    addStaticBox(340, 1.0, 340, 0, -0.5, 40, asphaltMat, 0, 0, 0, false, true, 0.95);

    const sidewalkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#6e757f', roughness: 0.88, metalness: 0.04 })
    );

    const buildingPalettes = ['#3b4554', '#505b6b', '#6b7280', '#313945', '#58534c'];
    const buildingGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#203247',
        metalness: 0.72,
        roughness: 0.16,
        clearcoat: 0.8,
      })
    );

    // 4 Urban City Blocks forming a crisp central intersection at (0, 36)
    const blockCoords: [number, number][] = [
      [-28, 6],
      [28, 6],
      [-28, 68],
      [28, 68],
      [-28, 128],
      [28, 128],
      [-86, 6],
      [86, 6],
      [-86, 68],
      [86, 68],
    ];

    blockCoords.forEach(([bx, bz], idx) => {
      // Raised concrete sidewalk curb (physically collidable!)
      addStaticBox(36, 0.22, 36, bx, 0.11, bz, sidewalkMat, 0, 0, 0, false, true, 0.9);

      // Architectural skyscraper / mid-rise tower inside block
      const h = 14 + ((idx * 11) % 24);
      const bMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: buildingPalettes[idx % buildingPalettes.length],
          roughness: 0.62,
          metalness: 0.18,
        })
      );
      addStaticBox(28, h, 28, bx, h * 0.5 + 0.2, bz, bMat, 0, 0, 0, true, true, 0.85);

      // Recessed reflective facade curtain wall bands
      for (let fy = 4; fy < h - 2; fy += 3.6) {
        const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28.25, 1.8, 28.25)), buildingGlassMat);
        band.position.set(bx, fy, bz);
        group.add(band);
      }

      // Corner streetlamps
      const nearCenterX = bx < 0 ? bx + 17.5 : bx - 17.5;
      const dirX = bx < 0 ? 1 : -1;
      addStreetLamp(nearCenterX, bz - 16, dirX, idx < 4);
      addStreetLamp(nearCenterX, bz + 16, dirX, false);
    });

    // Crosswalk zebra stripes at central intersection (0, 36)
    for (let i = -3; i <= 3; i++) {
      const stripe1 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.65, 3.4)), laneWhiteMat);
      stripe1.rotation.x = -Math.PI / 2;
      stripe1.position.set(i * 1.4, 0.02, 24.5);
      stripe1.receiveShadow = true;
      group.add(stripe1);

      const stripe2 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.65, 3.4)), laneWhiteMat);
      stripe2.rotation.x = -Math.PI / 2;
      stripe2.position.set(i * 1.4, 0.02, 47.5);
      stripe2.receiveShadow = true;
      group.add(stripe2);
    }

    // Center road lane lines along N-S boulevard
    for (const dx of [-0.16, 0.16]) {
      const ln = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 240)), laneAmberMat);
      ln.rotation.x = -Math.PI / 2;
      ln.position.set(dx, 0.018, 52);
      ln.receiveShadow = true;
      group.add(ln);
    }
  }

  // ============================================================================
  // 5. ALPINE MOUNTAIN PASS
  // ============================================================================
  else if (envId === 'mountain') {
    baseFriction = 0.92;

    const rockMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#535861', roughness: 0.92, metalness: 0.05 })
    );
    const alpineGrassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#3b4f3a', roughness: 0.95 })
    );

    // Valley floor far below cliff
    addStaticBox(520, 1.0, 560, 0, -14.5, 110, alpineGrassMat, 0, 0, 0, false, true, 0.72);

    // Elevated winding mountain road segments with real grade changes
    const segs: { x: number; y: number; z: number; l: number; pitch: number; yaw: number }[] = [
      { x: 0, y: 0, z: 10, l: 70, pitch: 0, yaw: 0 },
      { x: 0, y: 2.1, z: 62, l: 42, pitch: -0.1, yaw: 0 },
      { x: 4.5, y: 4.2, z: 100, l: 44, pitch: 0, yaw: 0.22 },
      { x: 14, y: 4.2, z: 138, l: 46, pitch: 0, yaw: 0.22 },
      { x: 18, y: 2.0, z: 178, l: 44, pitch: 0.1, yaw: -0.08 },
      { x: 14, y: 0, z: 222, l: 55, pitch: 0, yaw: -0.08 },
    ];

    for (const s of segs) {
      addStaticBox(13.5, 1.0, s.l, s.x, s.y - 0.5, s.z, asphaltMat, s.pitch, s.yaw, 0, false, true, 0.92);
      // Cliff rock wall on left (-X) and steel guardrail overlooking drop-off on right (+X)
      const cosY = Math.cos(s.yaw);
      const sinY = Math.sin(s.yaw);
      const leftX = s.x - cosY * 9.5;
      const leftZ = s.z + sinY * 9.5;
      addStaticBox(6.5, 18, s.l + 4, leftX, s.y + 7.5, leftZ, rockMat, 0, s.yaw, 0, true, true, 0.85);

      const rightX = s.x + cosY * 6.9;
      const rightZ = s.z - sinY * 6.9;
      addStaticBox(0.32, 0.85, s.l, rightX, s.y + 0.42, rightZ, steelGuardrailMat, s.pitch, s.yaw, 0, true, true, 0.55);

      // Center yellow alpine road divider
      const mark = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.18, s.l * 0.92)), laneAmberMat);
      mark.rotation.set(-Math.PI / 2 + s.pitch, s.yaw, 0);
      mark.position.set(s.x, s.y + 0.03, s.z);
      mark.receiveShadow = true;
      group.add(mark);
    }

    // Surrounding mountain peaks & rocky slopes
    for (let i = 0; i < 14; i++) {
      const peakH = 28 + (i % 4) * 16;
      const peakR = 22 + (i % 3) * 10;
      const peak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(peakR, peakH, 7)), rockMat);
      const side = i % 2 === 0 ? -1 : 1;
      peak.position.set(
        side * (48 + (i % 3) * 26),
        peakH * 0.5 - 15,
        -20 + i * 26
      );
      group.add(peak);
    }

    // Alpine curve warning signs & roadside reflectors
    addRoadSign(6.3, 0, 40, -0.2);
    addRoadSign(11.0, 4.2, 112, -0.3);
    for (let i = 0; i < 6; i++) {
      addDelineatorPost(6.3, 0, -10 + i * 10);
    }

    // Instanced conifer forest on alpine slopes
    addInstancedTrees(group, disposables, 130, (i) => {
      const x = i % 3 === 0 ? -24 - (i % 25) * 2.2 : 26 + (i % 30) * 3.1;
      const y = i % 3 === 0 ? 4 : -14;
      const z = -40 + ((i * 41) % 300);
      return [x, y, z];
    });
  }

  // ============================================================================
  // 6. OFF-ROAD GRAVEL TRAIL & ROUGH TERRAIN PROVING COURSE
  // ============================================================================
  else if (envId === 'offroad') {
    baseFriction = 0.74;

    const grassTerrainMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#3b4a33', roughness: 0.96, metalness: 0.0 })
    );
    const mudRockMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteAlbedo,
        normalMap: textures.concreteNormal,
        color: '#6b6359',
        roughness: 0.94,
        metalness: 0.04,
      })
    );

    // Wide surrounding earth & grass basin (480m x 560m)
    addStaticBox(480, 1.0, 560, 0, -0.56, 80, grassTerrainMat, 0, 0, 0, false, true, 0.58);

    // Compacted gravel main trail corridor (15m wide x 480m long)
    addStaticBox(15, 1.0, 480, 0, -0.5, 80, gravelMat, 0, 0, 0, false, true, 0.74);

    // Subtle wheel-track gravel ruts & undulating cross-axle moguls off center
    for (let i = 0; i < 10; i++) {
      const mz = 22 + i * 11;
      const side = i % 2 === 0 ? -1 : 1;
      // Alternating off-center articulation humps (clear of dead-center spawn lane)
      addStaticBox(3.4, 0.28, 3.2, side * 4.4, 0.04, mz, gravelMat, side * 0.06, 0, side * -0.07, true, true, 0.7);
    }

    // Timber plank bridge / low crest crossing at Z = 72m (gentle 6-degree approach/departure)
    addStaticBox(6.8, 0.3, 8.5, 0, 0.34, 65.5, woodMat, -0.1, 0, 0, true, true, 0.68);
    addStaticBox(6.8, 0.35, 10.0, 0, 0.72, 74.5, woodMat, 0, 0, 0, true, true, 0.68);
    addStaticBox(6.8, 0.3, 8.5, 0, 0.34, 83.5, woodMat, 0.1, 0, 0, true, true, 0.68);
    for (const side of [-1, 1]) {
      addStaticBox(0.24, 0.65, 10.2, side * 3.35, 1.15, 74.5, woodMat, 0, 0, 0, true, true, 0.65);
    }

    // Gravel washboard potholes / transverse ruts along Z = 108m..148m
    for (let i = 0; i < 9; i++) {
      const pz = 108 + i * 4.6;
      const px = i % 2 === 0 ? -2.2 : 2.2;
      addStaticBox(3.6, 0.14, 1.1, px, 0.05, pz, gravelMat, 0, 0, 0, true, true, 0.68);
    }

    // Roadside earthen embankments & boulders (physically collidable!)
    for (let z = -30; z <= 200; z += 22) {
      for (const side of [-1, 1]) {
        const bx = side * (10.5 + ((Math.abs(z) * 13) % 7));
        const r = 0.7 + ((Math.abs(z) * 7) % 5) * 0.16;
        addStaticCylinder(r, r * 1.4, bx, r * 0.65, z, mudRockMat);
      }
    }

    // Wooden trail boundary posts & trail warning signs
    for (let z = -20; z <= 180; z += 16) {
      addDelineatorPost(-8.2, 0, z);
      addDelineatorPost(8.2, 0, z);
    }
    addRoadSign(-8.8, 0, 16, 0.22);
    addRoadSign(8.8, 0, 56, -0.22);
    addRoadSign(-8.8, 0, 102, 0.22);

    // Distant rolling hills flanking the trail
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const hillW = 36 + (i % 3) * 14;
      const hillH = 8 + (i % 4) * 4.5;
      const hill = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(hillW, hillH, 8)), grassTerrainMat);
      hill.position.set(side * (46 + (i % 3) * 20), hillH * 0.42 - 1, -40 + i * 32);
      hill.receiveShadow = true;
      group.add(hill);
    }

    // Dense instanced pine & woodland perimeter
    addInstancedTrees(group, disposables, 165, (i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (14 + ((i * 29) % 90));
      const z = -90 + ((i * 47) % 390);
      return [x, 0, z];
    });
  }

  scene.add(group);

  const setWeatherSurface = (weather: WeatherId) => {
    const isWet = !isIndoor && (weather === 'rain' || weather === 'heavy_rain');
    const isNight = weather === 'night' || weather === 'heavy_rain';
    const surfaceRoughness = isIndoor
      ? 0.88
      : weather === 'heavy_rain'
      ? 0.2
      : weather === 'rain'
      ? 0.32
      : 0.86;
    const surfaceMetalness = isIndoor ? 0.02 : isWet ? 0.28 : 0.06;

    for (const mat of roadMaterials) {
      mat.roughness = surfaceRoughness;
      mat.metalness = surfaceMetalness;
      mat.needsUpdate = true;
    }

    for (const mat of streetLightMaterials) {
      mat.emissiveIntensity = isNight ? 2.6 : 0.15;
    }
    for (const pl of streetPointLights) {
      pl.intensity = isNight ? 28 : 0;
    }
  };

  const getSurfacePropertiesAt = (
    x: number,
    z: number,
    weather: WeatherId
  ): SurfaceProperties => {
    const isWet = !isIndoor && (weather === 'rain' || weather === 'heavy_rain');
    const wetScale = weather === 'heavy_rain' ? 0.72 : weather === 'rain' ? 0.84 : 1.0;

    if (envId === 'lab') {
      return {
        surfaceType: 'asphalt',
        friction: 0.96,
        rollingResistanceMult: 0.95,
        roughnessBumpAmp: 0.0005,
      };
    }

    if (envId === 'offroad') {
      const onTrail = Math.abs(x) <= 7.6;
      if (onTrail) {
        return {
          surfaceType: 'gravel',
          friction: isWet ? 0.62 : 0.74,
          rollingResistanceMult: 1.85,
          roughnessBumpAmp: 0.018,
        };
      }
      return {
        surfaceType: 'grass',
        friction: isWet ? 0.44 : 0.58,
        rollingResistanceMult: 2.35,
        roughnessBumpAmp: 0.026,
      };
    }

    if (envId === 'proving') {
      // Low-mu ice/basalt pad at X ∈ [45, 79], Z ∈ [15, 75]
      if (x >= 45 && x <= 79 && z >= 15 && z <= 75) {
        return {
          surfaceType: 'ice',
          friction: isWet ? 0.24 : 0.3,
          rollingResistanceMult: 0.85,
          roughnessBumpAmp: 0.002,
        };
      }
      return {
        surfaceType: isWet ? 'wet_asphalt' : 'asphalt',
        friction: 0.98 * wetScale,
        rollingResistanceMult: isWet ? 1.12 : 1.0,
        roughnessBumpAmp: 0.003,
      };
    }

    if (envId === 'highway') {
      if (Math.abs(x) > 11.2) {
        return {
          surfaceType: 'grass',
          friction: isWet ? 0.48 : 0.62,
          rollingResistanceMult: 2.2,
          roughnessBumpAmp: 0.02,
        };
      }
      return {
        surfaceType: isWet ? 'wet_asphalt' : 'asphalt',
        friction: 1.0 * wetScale,
        rollingResistanceMult: isWet ? 1.14 : 1.0,
        roughnessBumpAmp: 0.0035,
      };
    }

    if (envId === 'mountain') {
      return {
        surfaceType: isWet ? 'wet_asphalt' : 'asphalt',
        friction: 0.92 * wetScale,
        rollingResistanceMult: isWet ? 1.15 : 1.04,
        roughnessBumpAmp: 0.007,
      };
    }

    // City asphalt
    return {
      surfaceType: isWet ? 'wet_asphalt' : 'asphalt',
      friction: 0.95 * wetScale,
      rollingResistanceMult: isWet ? 1.12 : 1.02,
      roughnessBumpAmp: 0.005,
    };
  };

  return {
    id: envId,
    group,
    bodies,
    roadMaterials,
    streetLightMaterials,
    streetPointLights,
    baseFriction,
    isIndoor,
    setWeatherSurface,
    getSurfacePropertiesAt,
    dispose: () => {
      for (const b of bodies) {
        world.removeRigidBody(b);
      }
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}

function addInstancedTrees(
  parent: THREE.Group,
  disposables: { dispose: () => void }[],
  count: number,
  posFn: (index: number) => [number, number, number]
) {
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 2.2, 7);
  trunkGeo.translate(0, 1.1, 0);
  const crownGeo = new THREE.ConeGeometry(1.75, 5.4, 7);
  crownGeo.translate(0, 4.6, 0);

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4a3a2d', roughness: 0.92 });
  const crownMat = new THREE.MeshStandardMaterial({ color: '#2b4733', roughness: 0.86 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
  trunks.castShadow = true;
  crowns.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const [x, y, z] = posFn(i);
    const scale = 0.85 + ((i * 19) % 32) * 0.014;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
    dummy.scale.set(scale, scale * (0.92 + (i % 4) * 0.08), scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);

    // Subtle organic foliage tint variation
    color.setHSL(0.35 + ((i % 7) - 3) * 0.012, 0.32, 0.2 + (i % 5) * 0.02);
    crowns.setColorAt(i, color);
  }

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();

  parent.add(trunks, crowns);
  disposables.push(trunkGeo, crownGeo, trunkMat, crownMat);
}
