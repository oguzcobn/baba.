import { Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, CircleGeometry, Scene, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildAircraft } from '../aircraft/model';
import { AircraftAnimator } from '../aircraft/animator';
import { LIVERIES } from '../aircraft/liveries';
import { createRenderer, studioEnvironment } from '../render/env';
import { Aircraft } from '../physics/aircraft';
import { FlatGround } from '../physics/ground';

/** Interactive 3D aircraft preview (also used for automated visual checks via URL params). */
export function startHangarPreview(canvas: HTMLCanvasElement, params: URLSearchParams) {
  const renderer = createRenderer(canvas);
  const scene = new Scene();
  scene.background = new Color('#0c1016');
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.45; renderer.toneMappingExposure = 0.8;
  const cam = new PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 500);
  const camPos = (params.get('cam') ?? '14,6,14').split(',').map(Number);
  cam.position.set(camPos[0], camPos[1], camPos[2]);
  const target = (params.get('target') ?? '0,0,-1').split(',').map(Number);
  const controls = new OrbitControls(cam, canvas);
  controls.target.set(target[0], target[1], target[2]);
  controls.enableDamping = true;
  const sun = new DirectionalLight('#fff4e5', 2.6);
  sun.position.set(12, 20, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun, new HemisphereLight('#bcd3ee', '#2b2a28', 0.4));
  const floor = new Mesh(new CircleGeometry(30, 64), new MeshStandardMaterial({ color: '#3a3d40', roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -2.25; floor.receiveShadow = true;
  scene.add(floor);

  const livery = LIVERIES.find((l) => l.id === params.get('livery')) ?? LIVERIES[0];
  const detail = Number(params.get('detail') ?? 1);
  const parts = buildAircraft({ livery, detail });
  scene.add(parts.root);
  const anim = new AircraftAnimator(parts);
  const sim = new Aircraft(new FlatGround(-2.25));
  sim.placeOnGround(0, 0, 0);
  // URL-driven pose for visual tests
  const gear = params.get('gear'); if (gear !== null) sim.gearPos = Number(gear);
  const canopy = params.get('canopy'); if (canopy !== null) sim.canopy = Number(canopy);
  const ab = params.get('ab'); if (ab !== null) { sim.engine.ab = Number(ab); sim.engine.nozzle = 0.35 + 0.65 * Number(ab); sim.engine.rpm = 1; }
  const surf = params.get('surf'); if (surf) { const [e, a, r] = surf.split(',').map(Number); Object.assign(sim.surfaces, { elevator: e, aileron: a, rudder: r, elevL: e + a * 0.35, elevR: e - a * 0.35, flapL: a, flapR: -a, airbrake: Number(params.get('brake') ?? 0), lef: 0.2 }); }

  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  addEventListener('resize', resize);
  let last = performance.now();
  const loop = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    controls.update();
    anim.update(dt, sim, { strobeOn: false });
    renderer.render(scene, cam);
    requestAnimationFrame(loop);
  };
  loop();
  (window as unknown as { __falcon: unknown }).__falcon = { scene, parts, sim, cam, ready: true };
  return { renderer, scene, cam, parts, sim, target: new Vector3() };
}
