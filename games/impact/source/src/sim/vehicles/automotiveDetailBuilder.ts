import * as THREE from 'three';
import { VehicleSpec } from '../types';

export interface AutomotiveDetailHandles {
  engineVibGroup: THREE.Group;
  wiperGroups: THREE.Group[];
  speedoNeedle: THREE.Object3D;
  tachNeedle: THREE.Object3D;
  seatbeltMesh: THREE.Mesh;
  dummyTorsoGroup: THREE.Group;
  lodDetailGroup: THREE.LOD;
}

export interface WishboneRigHandles {
  upperArmMesh: THREE.Group;
  lowerArmMesh: THREE.Group;
  tieRodMesh?: THREE.Mesh;
}

/**
 * Stage 03 & Stage 06 AAA Mechanical Detail Builder.
 * Constructs realistic engine bay, underbody drivetrain, articulated wishbone suspension,
 * EPDM window weatherstripping seals, animated dashboard gauges, wipers, and 3-point seatbelt dummy rig.
 * Every created BufferGeometry and Material is appended to `disposables` for leak-free disposal.
 */
export function buildEngineBayAndUnderbody(
  spec: VehicleSpec,
  chassisGroup: THREE.Group,
  disposables: { dispose: () => void }[]
): { engineVibGroup: THREE.Group; lodDetailGroup: THREE.LOD } {
  const d = spec.dimensions;
  const halfL = d.length * 0.5;
  const halfW = d.width * 0.5;
  const chassisRefY = d.groundClearance + 0.38;
  const isFrontEngine = !d.isBusBody;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const castAlumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f969e,
      metalness: 0.78,
      roughness: 0.36,
    })
  );
  const darkIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262a30,
      metalness: 0.72,
      roughness: 0.52,
    })
  );
  const valveCoverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color:
        spec.id === 'sports' || spec.id === 'hypercar' || spec.id === 'muscle'
          ? 0x991b1b
          : 0x1e232a,
      metalness: 0.45,
      roughness: 0.32,
    })
  );
  const rubberBeltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x121417,
      metalness: 0.05,
      roughness: 0.85,
    })
  );
  const steelExhaustMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6c6e70,
      metalness: 0.84,
      roughness: 0.34,
    })
  );
  const alloyBraceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8ced6,
      metalness: 0.9,
      roughness: 0.22,
    })
  );
  const polyTankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      metalness: 0.08,
      roughness: 0.72,
    })
  );

  // Distance-culled LOD container for fine mechanical micro-details (disappears > 38m away)
  const lodDetailGroup = new THREE.LOD();
  const hiDetailRoot = new THREE.Group();
  const emptyFarLod = new THREE.Group();
  lodDetailGroup.addLevel(hiDetailRoot, 0);
  lodDetailGroup.addLevel(emptyFarLod, 38);
  chassisGroup.add(lodDetailGroup);

  // Strict under-hood vertical clearance envelope so mechanical parts NEVER poke through low hoods
  const bayFloorY = d.groundClearance + 0.08 - chassisRefY;
  const bayCeilingY =
    d.isCabOver || d.isBusBody
      ? d.beltlineHeight - chassisRefY - 0.14
      : d.hoodHeight - chassisRefY - 0.075;
  const bayAvailH = Math.max(0.24, bayCeilingY - bayFloorY);

  // --- 1. Engine Bay Assembly (mounted directly so hood-open & RPM vibration are always crisp) ---
  const engineVibGroup = new THREE.Group();
  const engZ = isFrontEngine ? halfL - Math.max(0.58, d.frontOverhang * 0.84) : -halfL + 1.05;
  const blockW = Math.min(0.56, d.width * 0.28);
  const blockH = Math.min(0.36, bayAvailH * 0.56);
  const blockL = Math.min(0.66, Math.max(0.4, d.hoodLength * 0.44));
  const engY = bayFloorY + blockH * 0.5 + 0.02;
  engineVibGroup.position.set(0, engY, engZ);
  chassisGroup.add(engineVibGroup);

  // Sculpted cylinder block + oil pan
  const blockMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(blockW, blockH, blockL)),
    castAlumMat
  );
  blockMesh.castShadow = true;
  engineVibGroup.add(blockMesh);

  // Dual V-bank or inline valve covers + intake plenum (clamped strictly under bayCeilingY)
  const topClearanceH = Math.max(0.05, bayCeilingY - (engY + blockH * 0.5));
  const coverH = Math.min(0.075, topClearanceH * 0.65);
  const isVEngine =
    spec.id === 'sports' ||
    spec.id === 'hypercar' ||
    spec.id === 'muscle' ||
    spec.id === 'pickup' ||
    spec.id === 'classic' ||
    spec.id === 'suv' ||
    spec.id === 'armored';
  if (isVEngine) {
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(blockW * 0.42, coverH, blockL * 0.92)),
        valveCoverMat
      );
      bank.position.set(side * blockW * 0.32, blockH * 0.48 + coverH * 0.35, 0);
      bank.rotation.z = -side * 0.32;
      engineVibGroup.add(bank);
    }
    const plenum = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(blockW * 0.44, coverH * 1.05, blockL * 0.8)),
      castAlumMat
    );
    plenum.position.set(0, blockH * 0.5 + coverH * 0.45, 0);
    engineVibGroup.add(plenum);
  } else {
    const cover = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(blockW * 0.6, coverH, blockL * 0.9)),
      valveCoverMat
    );
    cover.position.set(0, blockH * 0.5 + coverH * 0.42, 0);
    engineVibGroup.add(cover);
  }

  // Oil filler cap & serpentine pulley face on front of engine
  const capMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12)),
    rubberBeltMat
  );
  capMesh.position.set(0.08, blockH * 0.5 + coverH * 0.8, blockL * 0.24);
  engineVibGroup.add(capMesh);

  const pulleyGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.026, 14));
  pulleyGeo.rotateX(Math.PI / 2);
  const crankPulley = new THREE.Mesh(pulleyGeo, darkIronMat);
  crankPulley.position.set(0, -blockH * 0.18, blockL * 0.52);
  engineVibGroup.add(crankPulley);

  const altPulley = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 12)).rotateX(Math.PI / 2),
    alloyBraceMat
  );
  altPulley.position.set(blockW * 0.32, blockH * 0.16, blockL * 0.52);
  engineVibGroup.add(altPulley);

  const beltLoop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(blockW * 0.46, blockH * 0.42, 0.014)),
    rubberBeltMat
  );
  beltLoop.position.set(blockW * 0.14, 0, blockL * 0.515);
  engineVibGroup.add(beltLoop);

  // Static engine bay peripherals inside LOD group (radiator cooling fans, strut brace, battery, airbox)
  if (isFrontEngine) {
    const radZ = halfL - 0.3;
    const radH = Math.min(0.36, bayAvailH * 0.72);
    const radY = bayFloorY + radH * 0.5 + 0.02;
    const radCore = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.width * 0.48, radH, 0.05)),
      darkIronMat
    );
    radCore.position.set(0, radY, radZ);
    hiDetailRoot.add(radCore);

    const fanRadius = Math.min(0.125, radH * 0.38);
    const fanRingGeo = trackGeo(new THREE.TorusGeometry(fanRadius, 0.012, 8, 18));
    for (const sx of [-0.17, 0.17]) {
      const fanRing = new THREE.Mesh(fanRingGeo, rubberBeltMat);
      fanRing.position.set(sx, radY, radZ - 0.036);
      hiDetailRoot.add(fanRing);
    }

    // Strut tower domes & cross strut brace (strictly below bayCeilingY)
    const frontAxleZ = halfL - d.frontOverhang;
    const towerTopY = bayCeilingY - 0.025;
    const towerH = Math.max(0.14, Math.min(0.22, towerTopY - bayFloorY));
    const towerGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.105, towerH, 12));
    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(towerGeo, darkIronMat);
      tower.position.set(side * (d.trackFront * 0.35), towerTopY - towerH * 0.5, frontAxleZ);
      hiDetailRoot.add(tower);
    }
    const braceBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(d.trackFront * 0.7, 0.022, 0.038)),
      alloyBraceMat
    );
    braceBar.position.set(0, towerTopY - 0.01, frontAxleZ - 0.02);
    hiDetailRoot.add(braceBar);

    // 12V Battery & Cold-Air Intake Box
    const auxH = Math.min(0.16, bayAvailH * 0.46);
    const auxY = bayFloorY + auxH * 0.5 + 0.02;
    const battery = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, auxH, 0.16)), polyTankMat);
    battery.position.set(-halfW * 0.52, auxY, engZ - 0.16);
    hiDetailRoot.add(battery);

    const airbox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, auxH, 0.24)), polyTankMat);
    airbox.position.set(halfW * 0.5, auxY, engZ + 0.08);
    hiDetailRoot.add(airbox);
  }

  // --- 2. Underbody Drivetrain, Exhaust Routing & Fuel Tank ---
  const floorY = d.groundClearance + 0.06 - chassisRefY;
  const gearbox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.62)),
    castAlumMat
  );
  gearbox.position.set(0, floorY + 0.08, isFrontEngine ? engZ - 0.55 : engZ + 0.55);
  hiDetailRoot.add(gearbox);

  if (spec.drivetrain === 'RWD' || spec.drivetrain === 'AWD') {
    const shaftLen = Math.max(0.9, d.wheelbase * 0.62);
    const driveshaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, shaftLen, 10)).rotateX(Math.PI / 2),
      darkIronMat
    );
    driveshaft.position.set(0, floorY + 0.03, -0.05);
    hiDetailRoot.add(driveshaft);

    const rearDiff = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.14, 12, 10)),
      darkIronMat
    );
    rearDiff.position.set(0, floorY + 0.04, -d.wheelbase * 0.5);
    hiDetailRoot.add(rearDiff);
  }

  // Catalytic converter + routed exhaust pipe + rear muffler
  const pipeLen = d.length * 0.64;
  const exhaustPipe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.028, 0.028, pipeLen, 8)).rotateX(Math.PI / 2),
    steelExhaustMat
  );
  exhaustPipe.position.set(0.2, floorY - 0.015, -0.2);
  hiDetailRoot.add(exhaustPipe);

  const catConv = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.36, 10)).rotateX(Math.PI / 2),
    steelExhaustMat
  );
  catConv.position.set(0.2, floorY - 0.01, 0.35);
  hiDetailRoot.add(catConv);

  const muffler = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.14, 0.46)),
    steelExhaustMat
  );
  muffler.position.set(0.22, floorY + 0.01, -halfL + 0.48);
  hiDetailRoot.add(muffler);

  // Fuel tank nestled ahead of rear axle
  const fuelTank = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.46, 0.16, 0.48)),
    polyTankMat
  );
  fuelTank.position.set(-0.08, floorY + 0.03, -d.wheelbase * 0.5 + 0.46);
  hiDetailRoot.add(fuelTank);

  return { engineVibGroup, lodDetailGroup };
}

/**
 * Builds articulated double-wishbone A-arms and steering tie rod between chassis mount and wheel upright.
 */
export function buildWishboneSuspension(
  chassisGroup: THREE.Group,
  hubAnchor: THREE.Vector3,
  isLeft: boolean,
  isFront: boolean,
  disposables: { dispose: () => void }[]
): WishboneRigHandles {
  const side = isLeft ? 1 : -1;
  const armLen = 0.34;
  const innerX = hubAnchor.x - side * armLen;

  const armMat = new THREE.MeshStandardMaterial({
    color: 0x3b414a,
    metalness: 0.72,
    roughness: 0.42,
  });
  const rodMat = new THREE.MeshStandardMaterial({
    color: 0x9aa2ac,
    metalness: 0.85,
    roughness: 0.28,
  });
  disposables.push(armMat, rodMat);

  const makeArmGroup = (yOffset: number, spreadZ: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(innerX, hubAnchor.y + yOffset, hubAnchor.z);
    const tubeGeo = new THREE.CylinderGeometry(0.014, 0.014, Math.hypot(armLen, spreadZ), 7);
    tubeGeo.rotateZ(Math.PI / 2);
    disposables.push(tubeGeo);

    for (const sgn of [-1, 1]) {
      const leg = new THREE.Mesh(tubeGeo, armMat);
      leg.position.set(side * armLen * 0.5, 0, sgn * spreadZ * 0.5);
      leg.rotation.y = side * sgn * Math.atan2(spreadZ, armLen);
      grp.add(leg);
    }
    chassisGroup.add(grp);
    return grp;
  };

  const upperArmMesh = makeArmGroup(0.11, 0.11);
  const lowerArmMesh = makeArmGroup(-0.07, 0.15);

  let tieRodMesh: THREE.Mesh | undefined;
  if (isFront) {
    const rodGeo = new THREE.CylinderGeometry(0.01, 0.01, armLen * 1.02, 7);
    rodGeo.rotateZ(Math.PI / 2);
    disposables.push(rodGeo);
    tieRodMesh = new THREE.Mesh(rodGeo, rodMat);
    tieRodMesh.position.set(innerX + side * armLen * 0.5, hubAnchor.y - 0.02, hubAnchor.z - 0.08);
    chassisGroup.add(tieRodMesh);
  }

  return { upperArmMesh, lowerArmMesh, tieRodMesh };
}

/**
 * Adds EPDM matte-black weatherstripping trim, animated windshield wipers, dashboard gauge needles,
 * and an articulated crash-test dummy torso + 3-point seatbelt webbing.
 */
export function buildExteriorSealsAndAnimatedCabin(
  spec: VehicleSpec,
  chassisGroup: THREE.Group,
  disposables: { dispose: () => void }[]
): {
  wiperGroups: THREE.Group[];
  speedoNeedle: THREE.Object3D;
  tachNeedle: THREE.Object3D;
  seatbeltMesh: THREE.Mesh;
  dummyTorsoGroup: THREE.Group;
} {
  const d = spec.dimensions;
  const halfL = d.length * 0.5;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const epdmMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f1115,
      metalness: 0.04,
      roughness: 0.88,
    })
  );
  const dialFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      emissive: 0x1e293b,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    })
  );
  const needleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    })
  );
  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c1f24,
      metalness: 0.05,
      roughness: 0.86,
    })
  );
  const dummyChestMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a024,
      metalness: 0.08,
      roughness: 0.58,
    })
  );
  const dummyMarkerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.5,
    })
  );

  // 1. Windshield EPDM rubber weatherstripping gasket & twin animated wipers
  // Exact greenhouse vertex sync with vehicleBuilder.ts so trapezoid gasket sits 100% flush inside A-pillars & headers
  const halfW = d.width * 0.5;
  const chassisRefY = d.groundClearance + 0.38;
  const yBelt = d.beltlineHeight - chassisRefY;
  const yRoof = d.roofHeight - chassisRefY;
  const yGreenhouseRoof = d.isCargoBox ? Math.min(yRoof - 0.45, yBelt + 0.92) : yRoof;
  const pillarH = Math.max(0.36, yGreenhouseRoof - yBelt);
  const frontRake = d.isBusBody || d.isCargoBox ? 0.14 : Math.min(0.76, pillarH * 1.15);

  const wsBottomZ = d.isBusBody
    ? halfL - 0.14
    : d.isCargoBox
    ? halfL - 0.2
    : halfL - d.hoodLength - 0.08;
  const wsTopZ = wsBottomZ - frontRake;
  const wsBottomY = yBelt;
  const wsTopY = yGreenhouseRoof;
  const wsSlopeAngle = Math.atan2(wsBottomZ - wsTopZ, wsTopY - wsBottomY);

  const beltInsetHalfW = Math.max(0.3, halfW - 0.095);
  const roofInsetHalfW = Math.max(0.28, halfW * d.cabinWidthRatio - 0.025);
  const sBL = new THREE.Vector3(beltInsetHalfW, wsBottomY + 0.012, wsBottomZ + 0.004);
  const sBR = new THREE.Vector3(-beltInsetHalfW, wsBottomY + 0.012, wsBottomZ + 0.004);
  const sTL = new THREE.Vector3(roofInsetHalfW, wsTopY - 0.018, wsTopZ + 0.004);
  const sTR = new THREE.Vector3(-roofInsetHalfW, wsTopY - 0.018, wsTopZ + 0.004);

  const addSealEdge = (pA: THREE.Vector3, pB: THREE.Vector3, thickness: number) => {
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = Math.max(0.05, dir.length());
    const edgeGeo = trackGeo(new THREE.BoxGeometry(thickness, len, thickness));
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    edgeGeo.applyQuaternion(q);
    const edgeMesh = new THREE.Mesh(edgeGeo, epdmMat);
    edgeMesh.position.copy(pA).addScaledVector(dir, 0.5);
    chassisGroup.add(edgeMesh);
  };

  addSealEdge(sBL, sBR, 0.024);
  addSealEdge(sTL, sTR, 0.022);
  addSealEdge(sBL, sTL, 0.022);
  addSealEdge(sBR, sTR, 0.022);

  // Twin animated windshield wipers (resting cleanly along windshield base)
  const wiperGroups: THREE.Group[] = [];
  const wiperOffsets = [beltInsetHalfW * 0.34, -beltInsetHalfW * 0.16];
  const wiperLen = Math.min(0.5, beltInsetHalfW * 0.64);
  for (const wx of wiperOffsets) {
    const mount = new THREE.Group();
    mount.position.set(wx, wsBottomY + 0.016, wsBottomZ + 0.02);
    mount.rotation.x = -wsSlopeAngle;

    const pivot = new THREE.Group();
    const arm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wiperLen, 0.012, 0.01)),
      epdmMat
    );
    arm.position.set(-wiperLen * 0.48, 0.014, 0.008);
    pivot.add(arm);

    const blade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wiperLen * 0.84, 0.014, 0.012)),
      epdmMat
    );
    blade.position.set(-wiperLen * 0.52, 0.018, 0.004);
    pivot.add(blade);

    mount.add(pivot);
    chassisGroup.add(mount);
    wiperGroups.push(pivot);
  }

  // 2. Dashboard Instrument Cluster with Live Speedometer & Tachometer Needles
  const driverX = d.width * 0.22;
  const dashZ = wsBottomZ - 0.18;
  const dashY = d.beltlineHeight - 0.07 - chassisRefY;

  const clusterGroup = new THREE.Group();
  clusterGroup.position.set(driverX, dashY, dashZ);
  clusterGroup.rotation.x = -0.22;
  chassisGroup.add(clusterGroup);

  const dialGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.01, 18));
  dialGeo.rotateX(Math.PI / 2);
  const needleGeo = trackGeo(new THREE.BoxGeometry(0.006, 0.038, 0.004));
  needleGeo.translate(0, 0.016, 0);

  const createGauge = (xOff: number): THREE.Object3D => {
    const dial = new THREE.Mesh(dialGeo, dialFaceMat);
    dial.position.set(xOff, 0, 0);
    clusterGroup.add(dial);

    const needlePivot = new THREE.Group();
    needlePivot.position.set(xOff, 0, -0.008);
    const needle = new THREE.Mesh(needleGeo, needleMat);
    needlePivot.add(needle);
    clusterGroup.add(needlePivot);
    return needlePivot;
  };

  const tachNeedle = createGauge(0.058);
  const speedoNeedle = createGauge(-0.058);

  // 3. Articulated Non-Graphic Crash-Test Dummy Upper Torso + 3-Point Seatbelt Webbing
  const seatZ = dashZ - 0.56;
  const hipY = d.groundClearance + 0.36 - chassisRefY;
  const dummyTorsoGroup = new THREE.Group();
  dummyTorsoGroup.position.set(driverX, hipY, seatZ);
  chassisGroup.add(dummyTorsoGroup);

  // Subtle fiducial sternum target & headrest collar that pitch forward under braking/impact
  const sternumPatch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.04)),
    dummyChestMat
  );
  sternumPatch.position.set(0, 0.26, 0.09);
  dummyTorsoGroup.add(sternumPatch);

  const targetDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 12)).rotateX(Math.PI / 2),
    dummyMarkerMat
  );
  targetDisc.position.set(0, 0.28, 0.114);
  dummyTorsoGroup.add(targetDisc);

  // Diagonal 3-point shoulder seatbelt webbing anchored at B-pillar down across driver chest
  const seatbeltMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.046, 0.54, 0.012)),
    beltMat
  );
  seatbeltMesh.position.set(0.02, 0.27, 0.125);
  seatbeltMesh.rotation.z = -0.52;
  dummyTorsoGroup.add(seatbeltMesh);

  return {
    wiperGroups,
    speedoNeedle,
    tachNeedle,
    seatbeltMesh,
    dummyTorsoGroup,
  };
}
