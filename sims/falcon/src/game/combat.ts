import {
  AdditiveBlending, BufferAttribute, DoubleSide, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, LineBasicMaterial, LineSegments, Mesh,
  MeshStandardMaterial, Points, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Session } from './session';
import type { MissionRunner } from './missions';
import { height } from '../world/terrain-height';
import { Trail } from '../fx/trails';
import type { HudTarget } from '../cockpit/hud';

/*
 * Fictional, entertainment-only weapons practice. Targets are unmanned drones; weapons use arcade
 * rules (straight-line tracers, "turn towards the target at a capped rate" homing, a fixed lock
 * cone). None of this models any real weapon system or guidance law.
 */

interface Drone { pos: Vector3; vel: Vector3; mesh: Mesh; hp: number; alive: boolean; t: number; seed: number; fireT: number; armed: boolean }
interface Shot { pos: Vector3; vel: Vector3; life: number }
interface Missile { pos: Vector3; vel: Vector3; life: number; target: Drone | null; flare: Shot | null; mesh: Mesh; trail: Trail; hostile: boolean; speed: number }

const tmp = new Vector3(), tmp2 = new Vector3();

function droneGeometry(): BufferGeometry {
  const body = new CylinderGeometry(0.35, 0.25, 5, 10); body.rotateX(Math.PI / 2);
  const nose = new ConeGeometry(0.35, 1.2, 10); nose.rotateX(-Math.PI / 2); nose.translate(0, 0, -3.1);
  // delta wing as a flat triangle prism
  const w = new BufferGeometry();
  const v = new Float32Array([0, 0, -1.2, -2.6, 0, 1.9, 2.6, 0, 1.9, 0, 0.05, -1.2, 2.6, 0.05, 1.9, -2.6, 0.05, 1.9]);
  w.setAttribute('position', new BufferAttribute(v, 3)); w.setIndex([0, 1, 2, 3, 4, 5]); w.computeVertexNormals();
  const fin = new BufferGeometry();
  fin.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1.2, 2.3, 0, 0, 2.5, 0, 0, 1, 0, 0, 2.5, 0, 1.2, 2.3]), 3)); fin.setIndex([0, 1, 2, 3, 4, 5]); fin.computeVertexNormals();
  for (const g of [body, nose]) g.deleteAttribute('uv');
  return mergeGeometries([body.toNonIndexed(), nose.toNonIndexed(), w.toNonIndexed(), fin.toNonIndexed()])!;
}

/** Pooled fireball/smoke particle bursts. */
class Explosions {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private n = 600; private i = 0;
  private pos: Float32Array; private vel: Float32Array; private age: Float32Array; private life: Float32Array; private size: Float32Array; private kind: Float32Array;
  constructor() {
    const n = this.n;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.age = new Float32Array(n).fill(99); this.life = new Float32Array(n).fill(1); this.size = new Float32Array(n); this.kind = new Float32Array(n);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.pos, 3));
    g.setAttribute('aAge', new BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('aSize', new BufferAttribute(this.size, 1));
    g.setAttribute('aKind', new BufferAttribute(this.kind, 1));
    this.points = new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `attribute float aAge, aSize, aKind; uniform float uScale; varying float vA; varying float vK;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){ vA = aAge; vK = aKind; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (0.6 + aAge * 1.8) * uScale / max(1.0, -mv.z); gl_Position = projectionMatrix * mv;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `varying float vA; varying float vK;
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vA >= 1.0) discard;
          float soft = (1.0 - d * d);
          vec3 fire = mix(vec3(9.0, 6.0, 2.5), vec3(2.0, 0.5, 0.1), clamp(vA * 2.5, 0.0, 1.0));
          vec3 smoke = vec3(0.18) * (1.0 - vA);
          vec3 c = vK < 0.5 ? fire * (1.0 - vA) : smoke;
          gl_FragColor = vec4(c * soft, soft * (1.0 - vA));
        }`,
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 8;
  }
  burst(at: Vector3, scale = 1): void {
    for (let k = 0; k < 40; k++) {
      const i = this.i = (this.i + 1) % this.n;
      const d = tmp.randomDirection().multiplyScalar((k < 25 ? 25 : 8) * scale * (0.4 + Math.random()));
      this.pos.set([at.x, at.y, at.z], i * 3); this.vel.set([d.x, d.y, d.z], i * 3);
      this.age[i] = 0; this.life[i] = k < 25 ? 0.9 + Math.random() * 0.6 : 2.5 + Math.random() * 2;
      this.size[i] = (k < 25 ? 9 : 14) * scale; this.kind[i] = k < 25 ? 0 : 1;
    }
  }
  update(dt: number, shift: Vector3): void {
    const ag = this.points.geometry.getAttribute('aAge') as BufferAttribute;
    for (let i = 0; i < this.n; i++) {
      if (this.age[i] >= 1) { ag.setX(i, 1); continue; }
      this.age[i] = Math.min(1, this.age[i] + dt / this.life[i]);
      const damp = Math.exp(-dt * 2.2);
      this.vel[i * 3] *= damp; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * damp + dt * (this.kind[i] > 0.5 ? 3 : 1); this.vel[i * 3 + 2] *= damp;
      this.pos[i * 3] += this.vel[i * 3] * dt - shift.x; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt - shift.z;
      ag.setX(i, this.age[i]);
    }
    ag.needsUpdate = true;
    (this.points.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
    (this.points.geometry.getAttribute('aSize') as BufferAttribute).needsUpdate = true;
    (this.points.geometry.getAttribute('aKind') as BufferAttribute).needsUpdate = true;
  }
}

export class Combat {
  readonly group = new Group();
  drones: Drone[] = [];
  shots: Shot[] = [];
  missiles: Missile[] = [];
  flares: Shot[] = [];
  weapon: 'gun' | 'missile' = 'missile';
  ammo = 510; missilesLeft = 6; flaresLeft = 30;
  lockIdx = 0; lockT = 0;
  kills = 0;
  private gunT = 0;
  private tracers: LineSegments<BufferGeometry, LineBasicMaterial>;
  private flarePts: Points;
  private fx = new Explosions();
  private lastOrigin = new Vector3();
  private droneMat = new MeshStandardMaterial({ color: new Color('#e0542e'), roughness: 0.5, metalness: 0.2, side: DoubleSide });
  private droneGeo = droneGeometry();

  /** Free-flight practice: unarmed drones that respawn, and missiles re-armed on the ground. */
  readonly practice: boolean;
  private readonly centre: Vector3;
  private respawnT: number[] = [];

  constructor(readonly s: Session, readonly m: MissionRunner, count: number, opts: { practice?: boolean; centre?: [number, number] } = {}) {
    this.practice = !!opts.practice;
    this.centre = new Vector3(opts.centre?.[0] ?? 0, 0, opts.centre?.[1] ?? -8000);
    if (this.practice) this.missilesLeft = 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const mesh = new Mesh(this.droneGeo, this.droneMat); mesh.scale.setScalar(1.6); mesh.castShadow = true;
      this.group.add(mesh);
      this.drones.push({ pos: new Vector3(this.centre.x + Math.cos(a) * 9000, 2500 + (i % 3) * 600, this.centre.z + Math.sin(a) * 9000), vel: new Vector3(Math.sin(a) * 160, 0, -Math.cos(a) * 160), mesh, hp: 3, alive: true, t: 0, seed: i * 17.3, fireT: 20 + i * 9, armed: !this.practice && i % 2 === 1 });
      this.respawnT.push(0);
    }
    this.tracers = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: new Color(8, 6, 2.5), transparent: true, blending: AdditiveBlending, depthWrite: false }));
    this.tracers.geometry.setAttribute('position', new BufferAttribute(new Float32Array(400 * 6), 3));
    this.tracers.frustumCulled = false;
    this.flarePts = new Points(new BufferGeometry(), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 900.0 / max(1.0, -mv.z); gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main(){
        #include <logdepthbuf_fragment>
        float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vec3(12.0, 9.0, 6.0) * (1.0 - d), 1.0 - d); }`,
    }));
    this.flarePts.geometry.setAttribute('position', new BufferAttribute(new Float32Array(64 * 3), 3));
    this.flarePts.frustumCulled = false;
    s.world.add(this.group);
    s.scene.add(this.tracers, this.flarePts, this.fx.points);
    this.lastOrigin.copy(s.origin);
  }

  get remaining(): number { return this.drones.filter((d) => d.alive).length; }

  update(dt: number): void {
    const s = this.s, ac = s.ac, inp = s.input;
    if (dt <= 0) return;
    const shift = s.origin.clone().sub(this.lastOrigin); this.lastOrigin.copy(s.origin);
    // ---- inputs
    const firePress = inp.take('fire'); // edge-triggered (missiles); consumed every frame so a held gun trigger never queues a launch
    if (inp.take('nextWeapon')) { this.weapon = this.weapon === 'gun' ? 'missile' : 'gun'; this.lockT = 0; }
    if (inp.take('lock')) { this.lockIdx++; this.lockT = 0; }
    if (inp.take('flare') && this.flaresLeft > 0) {
      for (let k = 0; k < 2; k++) {
        const v = ac.vel.clone().multiplyScalar(0.6).add(ac.bodyToWorld(-10, (k ? 1 : -1) * 15, 12, new Vector3()));
        this.flares.push({ pos: ac.pos.clone(), vel: v, life: 4 });
      }
      this.flaresLeft -= 2; s.audio.flare();
    }
    const fwd = ac.bodyToWorld(1, 0, 0, new Vector3()).normalize();
    // ---- practice mode: respawn drones 25 s after a kill, re-arm when stopped on the ground
    if (this.practice) {
      this.drones.forEach((d, i) => {
        if (d.alive) return;
        this.respawnT[i] += dt;
        if (this.respawnT[i] > 25) {
          const a = Math.random() * Math.PI * 2;
          d.pos.set(ac.pos.x + Math.cos(a) * 10000, Math.max(height(ac.pos.x, ac.pos.z) + 900, 2200 + Math.random() * 1200), ac.pos.z + Math.sin(a) * 10000);
          d.vel.set(-Math.sin(a) * 160, 0, Math.cos(a) * 160); d.hp = 3; d.alive = true; d.mesh.visible = true; this.respawnT[i] = 0;
        }
      });
      if (ac.onGround && ac.groundSpeed < 3 && (this.missilesLeft < 8 || this.ammo < 510 || this.flaresLeft < 30)) {
        this.missilesLeft = 8; this.ammo = 510; this.flaresLeft = 30; this.m.msg('RE-ARMED — 8 MSL · 510 GUN · 30 FLR', 3);
      }
    }
    // ---- target selection & lock (missiles): target inside a 40° cone and < 15 km for 1 s
    const alive = this.drones.filter((d) => d.alive);
    const cands = alive.filter((d) => tmp.copy(d.pos).sub(ac.pos).normalize().dot(fwd) > Math.cos(0.7) && d.pos.distanceTo(ac.pos) < 15000);
    const tgt = cands.length ? cands[this.lockIdx % cands.length] : null;
    if (this.weapon === 'missile' && tgt) this.lockT += dt; else this.lockT = 0;
    const locked = this.lockT > 1 ? tgt : null;
    // ---- fire
    this.gunT -= dt;
    if (this.weapon === 'gun' && inp.held('fire') && this.ammo > 0) {
      while (this.gunT <= 0 && this.ammo > 0) {
        this.gunT += 1 / 50; this.ammo--;
        const spread = tmp2.set((Math.random() - 0.5) * 0.004, (Math.random() - 0.5) * 0.004, (Math.random() - 0.5) * 0.004);
        const v = fwd.clone().add(spread).normalize().multiplyScalar(1000).add(ac.vel);
        this.shots.push({ pos: ac.bodyToWorld(4, 0.9, -0.6, new Vector3()).add(ac.pos), vel: v, life: 2.2 });
        if (this.ammo % 3 === 0) s.audio.gun();
      }
    } else if (this.gunT < 0) this.gunT = 0;
    if (this.weapon === 'missile' && firePress && this.missilesLeft <= 0) this.m.msg(this.practice ? 'NO MISSILES — land and stop to re-arm, or R for the gun' : 'NO MISSILES — R switches to the gun', 3);
    if (this.weapon === 'missile' && firePress && this.missilesLeft > 0) {
      this.missilesLeft--;
      this.m.msg(locked ? 'FOX — missile away (guided)' : 'Missile away — unguided (no lock)', 2);
      this.launch(ac.pos.clone().add(ac.bodyToWorld(0, (this.missilesLeft % 2 ? 4.9 : -4.9), 0.2, new Vector3())), ac.vel.clone().addScaledVector(fwd, 20), locked, false);
      s.audio.launch();
    }
    // ---- drones: smooth weaving patterns; armed drones lob training rockets at the player
    for (const d of this.drones) {
      if (!d.alive) { d.mesh.visible = false; continue; }
      d.t += dt;
      const ground = Math.max(0, height(d.pos.x, d.pos.z));
      const desiredY = Math.max(ground + 500, 2200 + Math.sin(d.t * 0.11 + d.seed) * 700);
      const turn = Math.sin(d.t * 0.13 + d.seed) * 0.22 + Math.sin(d.t * 0.37 + d.seed * 2) * 0.12;
      // stay within ~16 km of the arena centre
      const toC = this.practice ? tmp.set(ac.pos.x - d.pos.x, 0, ac.pos.z - d.pos.z) : tmp.set(this.centre.x - d.pos.x, 0, this.centre.z - d.pos.z);
      const hd = Math.atan2(d.vel.x, -d.vel.z);
      let steer = turn;
      if (toC.length() > 16000) { const hc = Math.atan2(toC.x, -toC.z); steer = Math.sign(((hc - hd + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * 0.35; }
      const nh = hd + steer * dt;
      const sp = 170 + Math.sin(d.t * 0.2 + d.seed) * 30;
      d.vel.set(Math.sin(nh) * sp, (desiredY - d.pos.y) * 0.15, -Math.cos(nh) * sp);
      d.pos.addScaledVector(d.vel, dt);
      d.mesh.position.copy(d.pos);
      d.mesh.lookAt(tmp.copy(d.pos).sub(d.vel));
      d.mesh.rotateZ(-steer * 2.5);
      if (d.armed) {
        d.fireT -= dt;
        if (d.fireT <= 0 && d.pos.distanceTo(ac.pos) < 7000) {
          d.fireT = 28 + Math.random() * 15;
          this.launch(d.pos.clone(), d.vel.clone(), null, true);
          this.m.msg('ROCKET LAUNCH — BREAK & FLARES (Z)', 3);
        }
      }
    }
    // ---- bullets
    for (const b of this.shots) {
      const a = b.pos.clone();
      b.vel.y -= 9.81 * dt; b.pos.addScaledVector(b.vel, dt); b.life -= dt;
      for (const d of alive) {
        if (!d.alive) continue;
        // closest approach of the segment to the drone
        const seg = tmp.copy(b.pos).sub(a), w = tmp2.copy(d.pos).sub(a);
        const t = Math.max(0, Math.min(1, w.dot(seg) / Math.max(1e-6, seg.lengthSq())));
        if (a.clone().addScaledVector(seg, t).distanceTo(d.pos) < 6) { d.hp--; b.life = 0; this.fx.burst(s.toRender(d.pos, new Vector3()), 0.25); if (d.hp <= 0) this.kill(d); break; }
      }
      if (b.pos.y < height(b.pos.x, b.pos.z)) b.life = 0;
    }
    this.shots = this.shots.filter((b) => b.life > 0);
    // ---- flares
    for (const f of this.flares) { f.vel.y -= 9.81 * dt; f.vel.multiplyScalar(Math.exp(-dt * 0.8)); f.pos.addScaledVector(f.vel, dt); f.life -= dt; }
    this.flares = this.flares.filter((f) => f.life > 0);
    // ---- missiles & rockets: capped-rate turn towards the target (arcade homing)
    for (const mi of this.missiles) {
      mi.life -= dt;
      mi.speed = Math.min(mi.hostile ? 420 : 650, mi.speed + dt * (mi.hostile ? 150 : 260));
      let aim: Vector3 | null = null;
      if (mi.hostile) {
        if (!mi.flare) { for (const f of this.flares) if (f.life > 3 && tmp.copy(f.pos).sub(mi.pos).normalize().dot(mi.vel.clone().normalize()) > 0.85 && Math.random() < 0.6) { mi.flare = f; break; } }
        aim = mi.flare && mi.flare.life > 0 ? mi.flare.pos : ac.pos;
      } else if (mi.target?.alive) aim = mi.target.pos;
      const dir = mi.vel.clone().normalize();
      if (aim) {
        const want = tmp.copy(aim).sub(mi.pos).normalize();
        const ang = Math.acos(Math.max(-1, Math.min(1, dir.dot(want))));
        const maxTurn = (mi.hostile ? 0.2 : 0.45) * dt;
        if (ang > 1e-4) dir.lerp(want, Math.min(1, maxTurn / ang)).normalize();
      }
      mi.vel.copy(dir).multiplyScalar(mi.speed);
      mi.pos.addScaledVector(mi.vel, dt);
      mi.mesh.position.copy(mi.pos); mi.mesh.lookAt(tmp.copy(mi.pos).add(mi.vel));
      mi.trail.step(dt, mi.pos, mi.life > 0 ? 0.6 : 0, tmp2.set(0, 0, 0));
      if (mi.hostile) {
        if (mi.pos.distanceTo(ac.pos) < 14) { mi.life = 0; this.fx.burst(s.toRender(mi.pos, new Vector3()), 0.6); s.audio.explosion(20); ac.damage.airframe = Math.min(1, ac.damage.airframe + 0.4); this.m.add(-400, 'HIT BY TRAINING ROCKET'); if (ac.damage.airframe >= 1) this.m.fail('Aircraft disabled'); }
      } else if (mi.target?.alive && mi.pos.distanceTo(mi.target.pos) < 16) { mi.life = 0; this.kill(mi.target); }
      if (mi.pos.y < height(mi.pos.x, mi.pos.z) || mi.life <= 0) { if (mi.life > -1) this.fx.burst(s.toRender(mi.pos, new Vector3()), 0.4); mi.life = -2; }
    }
    for (const mi of this.missiles) if (mi.life <= -2 && mi.mesh.parent) { mi.mesh.removeFromParent(); }
    this.missiles = this.missiles.filter((mi) => mi.life > -2 || mi.trail.mesh.visible);
    for (const mi of this.missiles) mi.trail.update(s.origin, s.rig.cam.position);
    this.fx.update(dt, shift);
    this.drawTracers();
    // ---- HUD
    const targets: HudTarget[] = alive.map((d) => ({ pos: s.toRender(d.pos, new Vector3()), label: d === locked ? 'LOCK' : d === tgt && this.weapon === 'missile' ? 'TGT' : 'DRN', locked: d === locked, dist: d.pos.distanceTo(ac.pos) }));
    s.hudExtra.targets = targets;
    s.hudExtra.weapon = this.weapon === 'gun' ? `GUN ${this.ammo}` : `MSL ${this.missilesLeft}${tgt ? (locked ? '  LOCKED' : '  LOCKING') : ''}`;
    s.hudExtra.ammo = `FLR ${this.flaresLeft}`;
    s.displays.contacts = alive.map((d) => ({ x: d.pos.x, z: d.pos.z, hostile: true }));
  }

  private launch(pos: Vector3, vel: Vector3, target: Drone | null, hostile: boolean): void {
    const mesh = new Mesh(new CylinderGeometry(0.09, 0.09, 3, 8).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: hostile ? '#c33' : '#ddd', emissive: new Color(hostile ? '#ff5533' : '#ffcc88'), emissiveIntensity: 0.3 }));
    const glow = new Mesh(new SphereGeometry(0.35, 8, 6), new MeshStandardMaterial({ color: '#fff', emissive: new Color(8, 5, 2) }));
    glow.position.z = -1.6; mesh.add(glow);
    this.group.add(mesh);
    const trail = new Trail(160, 6, 1.2, 2.5, 0.04, new Color(0.85, 0.85, 0.85), 0.05);
    this.s.scene.add(trail.mesh);
    this.missiles.push({ pos, vel, life: hostile ? 14 : 22, target, flare: null, mesh, trail, hostile, speed: vel.length() });
  }

  private kill(d: Drone): void {
    d.alive = false; d.mesh.visible = false; this.kills++;
    this.fx.burst(this.s.toRender(d.pos, new Vector3()), 1.4);
    this.s.audio.explosion(d.pos.distanceTo(this.s.ac.pos));
    this.m.add(1000, 'DRONE DESTROYED');
    this.respawnT[this.drones.indexOf(d)] = 0;
    this.m.progress.kills++;
    if (this.m.progress.kills >= 5) this.m.achieve('ace');
  }

  private drawTracers(): void {
    const pos = this.tracers.geometry.getAttribute('position') as BufferAttribute;
    const o = this.s.origin;
    let k = 0;
    for (const b of this.shots) {
      if (k >= 400) break;
      if (b.life > 2.1) continue; // muzzle: skip the first few metres
      const t = b.vel.clone().normalize().multiplyScalar(25);
      pos.setXYZ(k * 2, b.pos.x - o.x, b.pos.y, b.pos.z - o.z);
      pos.setXYZ(k * 2 + 1, b.pos.x - t.x - o.x, b.pos.y - t.y, b.pos.z - t.z - o.z);
      k++;
    }
    this.tracers.geometry.setDrawRange(0, k * 2);
    pos.needsUpdate = true;
    const fp = this.flarePts.geometry.getAttribute('position') as BufferAttribute;
    let n = 0;
    for (const f of this.flares) { if (n >= 64) break; fp.setXYZ(n++, f.pos.x - o.x, f.pos.y, f.pos.z - o.z); }
    this.flarePts.geometry.setDrawRange(0, n);
    fp.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.tracers.removeFromParent(); this.flarePts.removeFromParent(); this.fx.points.removeFromParent();
    for (const mi of this.missiles) mi.trail.mesh.removeFromParent();
    this.s.hudExtra.targets = undefined; this.s.hudExtra.weapon = undefined; this.s.hudExtra.ammo = undefined;
    this.s.displays.contacts = [];
  }
}
