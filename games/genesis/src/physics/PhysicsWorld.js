import * as THREE from 'three';

const RAPIER_URL = new URL('../../vendor/rapier3d-compat@0.14.0/rapier.es.js', import.meta.url).href; // Aşama 40: yerel kopya, CDN yok

export class PhysicsWorld {
  constructor() {
    this.RAPIER = null;
    this.world = null;
    this.backend = 'initializing';
    this.fixedDt = 1 / 60;
    this._accum = 0;

    this.bodies = new Map(); // id -> entry
    this.colliderToId = new Map();
    this.activeContacts = new Map(); // id -> Set<otherId>
    this.lastCollisions = [];
    this._fallbackMode = false;
  }

  async init() {
    try {
      const mod = await import(RAPIER_URL);
      const RAPIER = mod.default || mod;
      if (typeof RAPIER.init === 'function') {
        await RAPIER.init();
      }
      this.RAPIER = RAPIER;
      this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
      this.backend = 'Rapier3D WASM';
      this._fallbackMode = false;
    } catch (err) {
      console.warn('Rapier3D WASM yüklenemedi, yerleşik 3B katı cisim motoruna geçiliyor:', err);
      this._fallbackMode = true;
      this.backend = 'Yerleşik 3B Fizik (Çevrimdışı Yedek)';
    }
    return this.backend;
  }

  addStaticBox(id, pos, halfExtents, options = {}) {
    const {
      rot = new THREE.Quaternion(),
      friction = 0.7,
      restitution = 0.2,
      tag = 'static',
      surface = 'concrete',
    } = options;

    if (!this._fallbackMode) {
      const rbDesc = this.RAPIER.RigidBodyDesc.fixed()
        .setTranslation(pos.x, pos.y, pos.z)
        .setRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w });
      const rb = this.world.createRigidBody(rbDesc);
      const colDesc = this.RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z)
        .setFriction(friction)
        .setRestitution(restitution);
      const col = this.world.createCollider(colDesc, rb);
      this.colliderToId.set(col.handle, id);
      const entry = {
        id, type: 'static', shape: 'box', rb, col, tag, surface,
        pos: pos.clone(), rot: rot.clone(), halfExtents: halfExtents.clone(),
        friction, restitution, mesh: options.mesh || null,
      };
      this.bodies.set(id, entry);
      return entry;
    }

    const entry = {
      id, type: 'static', shape: 'box', tag, surface,
      pos: pos.clone(), rot: rot.clone(), halfExtents: halfExtents.clone(),
      friction, restitution, mesh: options.mesh || null,
    };
    this.bodies.set(id, entry);
    return entry;
  }

  addDynamicSphere(id, pos, radius, options = {}) {
    const {
      mass = 1.0,
      friction = 0.55,
      restitution = 0.62,
      linearDamping = 0.05,
      angularDamping = 0.15,
      tag = 'ball',
      mesh = null,
      rollingDecel = 0.0,
    } = options;

    if (!this._fallbackMode) {
      const rbDesc = this.RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setLinearDamping(linearDamping)
        .setAngularDamping(angularDamping)
        .setCcdEnabled(true);
      const rb = this.world.createRigidBody(rbDesc);
      const colDesc = this.RAPIER.ColliderDesc.ball(radius)
        .setMass(mass)
        .setFriction(friction)
        .setRestitution(restitution)
        .setActiveEvents(this.RAPIER.ActiveEvents.COLLISION_EVENTS);
      const col = this.world.createCollider(colDesc, rb);
      this.colliderToId.set(col.handle, id);
      const entry = {
        id, type: 'dynamic', shape: 'sphere', rb, col, tag, radius, mass,
        friction, restitution, rollingDecel, mesh,
        pos: pos.clone(), vel: new THREE.Vector3(), angVel: new THREE.Vector3(),
        rot: new THREE.Quaternion(),
      };
      this.bodies.set(id, entry);
      return entry;
    }

    const entry = {
      id, type: 'dynamic', shape: 'sphere', tag, radius, mass,
      friction, restitution, linearDamping, rollingDecel, mesh,
      pos: pos.clone(), vel: new THREE.Vector3(), angVel: new THREE.Vector3(),
      rot: new THREE.Quaternion(),
    };
    this.bodies.set(id, entry);
    return entry;
  }

  addDynamicBox(id, pos, halfExtents, options = {}) {
    const {
      mass = 2.0,
      friction = 0.68,
      restitution = 0.18,
      linearDamping = 0.25,
      angularDamping = 0.35,
      tag = 'cube',
      mesh = null,
    } = options;

    if (!this._fallbackMode) {
      const rbDesc = this.RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setLinearDamping(linearDamping)
        .setAngularDamping(angularDamping);
      const rb = this.world.createRigidBody(rbDesc);
      const colDesc = this.RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z)
        .setMass(mass)
        .setFriction(friction)
        .setRestitution(restitution)
        .setActiveEvents(this.RAPIER.ActiveEvents.COLLISION_EVENTS);
      const col = this.world.createCollider(colDesc, rb);
      this.colliderToId.set(col.handle, id);
      const entry = {
        id, type: 'dynamic', shape: 'box', rb, col, tag, halfExtents: halfExtents.clone(), mass,
        friction, restitution, mesh,
        pos: pos.clone(), vel: new THREE.Vector3(), rot: new THREE.Quaternion(),
      };
      this.bodies.set(id, entry);
      return entry;
    }

    const entry = {
      id, type: 'dynamic', shape: 'box', tag, halfExtents: halfExtents.clone(), mass,
      friction, restitution, linearDamping, mesh,
      pos: pos.clone(), vel: new THREE.Vector3(), rot: new THREE.Quaternion(),
    };
    this.bodies.set(id, entry);
    return entry;
  }

  addKinematicBox(id, pos, halfExtents, options = {}) {
    const { tag = 'kinematic', mesh = null, friction = 0.5, restitution = 0.1 } = options;
    if (!this._fallbackMode) {
      const rbDesc = this.RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(pos.x, pos.y, pos.z);
      const rb = this.world.createRigidBody(rbDesc);
      const colDesc = this.RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z)
        .setFriction(friction)
        .setRestitution(restitution);
      const col = this.world.createCollider(colDesc, rb);
      this.colliderToId.set(col.handle, id);
      const entry = {
        id, type: 'kinematic', shape: 'box', rb, col, tag,
        halfExtents: halfExtents.clone(), pos: pos.clone(), rot: new THREE.Quaternion(), vel: new THREE.Vector3(), mesh,
      };
      this.bodies.set(id, entry);
      return entry;
    }
    const entry = {
      id, type: 'kinematic', shape: 'box', tag,
      halfExtents: halfExtents.clone(), pos: pos.clone(), rot: new THREE.Quaternion(), vel: new THREE.Vector3(), mesh,
    };
    this.bodies.set(id, entry);
    return entry;
  }

  setKinematicTransform(id, pos, rot = null) {
    const entry = this.bodies.get(id);
    if (!entry) return;
    entry.pos.copy(pos);
    if (rot) entry.rot.copy(rot);
    if (!this._fallbackMode && entry.rb) {
      entry.rb.setNextKinematicTranslation({ x: pos.x, y: pos.y, z: pos.z });
      if (rot) {
        entry.rb.setNextKinematicRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w });
      }
    }
  }

  resetDynamicBody(id, pos, vel = { x: 0, y: 0, z: 0 }) {
    const entry = this.bodies.get(id);
    if (!entry) return;
    entry.pos.set(pos.x, pos.y, pos.z);
    entry.vel.set(vel.x, vel.y, vel.z);
    entry.rot.identity();
    if (!this._fallbackMode && entry.rb) {
      entry.rb.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
      entry.rb.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true);
      entry.rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      entry.rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      entry.rb.wakeUp();
    }
    if (entry.mesh) {
      entry.mesh.position.copy(entry.pos);
      entry.mesh.quaternion.copy(entry.rot);
    }
  }

  applyImpulse(id, impulse) {
    const entry = this.bodies.get(id);
    if (!entry || entry.type !== 'dynamic') return;
    if (!this._fallbackMode && entry.rb) {
      entry.rb.wakeUp();
      entry.rb.applyImpulse({ x: impulse.x, y: impulse.y, z: impulse.z }, true);
    } else {
      entry.vel.x += impulse.x / entry.mass;
      entry.vel.y += impulse.y / entry.mass;
      entry.vel.z += impulse.z / entry.mass;
    }
  }

  /** Aşama 33: elde taşınan gövde çarpışmaz ve yerçekimi almaz (el kısıtı); bırakılınca normale döner. */
  setCarried(id, on) {
    const entry = this.bodies.get(id);
    if (!entry || entry.type !== 'dynamic') return;
    entry.carried = !!on;
    if (!this._fallbackMode && entry.rb) {
      try { entry.col?.setSensor(!!on); } catch { /* eski sürüm */ }
      try { entry.rb.setGravityScale(on ? 0 : 1, true); } catch { /* eski sürüm */ }
      entry.rb.wakeUp();
    }
  }

  setLinearVelocity(id, vel) {
    const entry = this.bodies.get(id);
    if (!entry || entry.type !== 'dynamic') return;
    entry.vel.set(vel.x, vel.y, vel.z);
    if (!this._fallbackMode && entry.rb) {
      entry.rb.wakeUp();
      entry.rb.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true);
    }
  }

  getBodyState(id) {
    const entry = this.bodies.get(id);
    if (!entry) return null;
    // GENESIS-07 düzeltmesi: statik/kinematik girdilerde hız vektörü yoktu (Rapier modunda açılışta çöküyordu)
    if (!entry.vel) entry.vel = new THREE.Vector3();
    if (!entry.rot) entry.rot = new THREE.Quaternion();
    if (!this._fallbackMode && entry.rb) {
      const t = entry.rb.translation();
      const r = entry.rb.rotation();
      const v = entry.rb.linvel();
      entry.pos.set(t.x, t.y, t.z);
      entry.rot.set(r.x, r.y, r.z, r.w);
      entry.vel.set(v.x, v.y, v.z);
    }
    return {
      id: entry.id,
      tag: entry.tag,
      pos: entry.pos.clone(),
      vel: entry.vel.clone(),
      rot: entry.rot.clone(),
      speed: entry.vel.length(),
    };
  }

  step(dt) {
    this._accum = Math.min(this._accum + dt, this.fixedDt * 4);
    let substeps = 0;
    while (this._accum >= this.fixedDt && substeps < 4) {
      this._stepFixed(this.fixedDt);
      this._accum -= this.fixedDt;
      substeps++;
    }
    this._syncMeshes();
  }

  _stepFixed(dt) {
    this.lastCollisions.length = 0;

    if (!this._fallbackMode && this.world) {
      // Apply calibrated constant rolling deceleration on dynamic spheres that specify rollingDecel
      for (const entry of this.bodies.values()) {
        if (entry.type === 'dynamic' && entry.rollingDecel > 0 && entry.rb) {
          const t = entry.rb.translation();
          const v = entry.rb.linvel();
          const horizSpeed = Math.hypot(v.x, v.z);
          if (t.y <= entry.radius + 0.06 && horizSpeed > 0.001) {
            const drop = entry.rollingDecel * dt;
            if (horizSpeed <= drop) {
              entry.rb.setLinvel({ x: 0, y: v.y, z: 0 }, true);
              entry.rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
            } else {
              const scale = (horizSpeed - drop) / horizSpeed;
              entry.rb.setLinvel({ x: v.x * scale, y: v.y, z: v.z * scale }, true);
              // Realistic no-slip angular rolling spin matching linear velocity
              entry.rb.setAngvel({ x: (v.z * scale) / entry.radius, y: 0, z: -(v.x * scale) / entry.radius }, true);
            }
          }
        }
      }

      this.world.timestep = dt;
      this.world.step();

      // Detect active contacts involving robot or dynamic bodies
      const robotEntry = this.bodies.get('gen01_body');
      if (robotEntry && robotEntry.col) {
        for (const other of this.bodies.values()) {
          if (other.id === 'gen01_body' || !other.col) continue;
          if (this.held?.has(other.id)) continue; // Aşama 32: elde taşınan nesne itilmez
          if (other.type === 'static' && other.tag === 'ground') continue;
          let touching = false;
          try {
            touching = this.world.intersectionPair(robotEntry.col, other.col);
          } catch {
            // fallback distance check
          }
          if (!touching && other.type === 'dynamic') {
            const ot = other.rb.translation();
            const d = Math.hypot(robotEntry.pos.x - ot.x, robotEntry.pos.z - ot.z);
            const minR = (other.radius || other.halfExtents?.x || 0.25) + 0.34;
            if (d < minR && Math.abs(robotEntry.pos.y - ot.y) < 0.65) {
              touching = true;
              // Gently push movable dynamic objects when GEN-01 walks into them
              const nx = (ot.x - robotEntry.pos.x) / (d || 1);
              const nz = (ot.z - robotEntry.pos.z) / (d || 1);
              other.rb.wakeUp();
              other.rb.applyImpulse({ x: nx * 0.45, y: 0.04, z: nz * 0.45 }, true);
            }
          }
          if (touching) {
            this.lastCollisions.push({ a: 'gen01_body', b: other.id, tag: other.tag });
          }
        }
      }
      return;
    }

    // Pure-JS 3D fallback rigid body step (used only if Rapier WASM CDN is unreachable offline)
    const g = -9.81;
    const robot = this.bodies.get('gen01_body');
    for (const entry of this.bodies.values()) {
      if (entry.type !== 'dynamic') continue;
      if (!entry.carried) entry.vel.y += g * dt;
      entry.pos.addScaledVector(entry.vel, dt);

      const minY = entry.shape === 'sphere' ? entry.radius : entry.halfExtents.y;
      if (entry.pos.y < minY) {
        entry.pos.y = minY;
        if (entry.vel.y < -0.25) entry.vel.y = -entry.vel.y * entry.restitution;
        else entry.vel.y = 0;

        const hs = Math.hypot(entry.vel.x, entry.vel.z);
        const dec = entry.rollingDecel > 0 ? entry.rollingDecel : entry.friction * 5.2;
        if (hs > 0.001) {
          const drop = dec * dt;
          if (hs <= drop) {
            entry.vel.x = 0; entry.vel.z = 0;
          } else {
            const s = (hs - drop) / hs;
            entry.vel.x *= s; entry.vel.z *= s;
          }
        }
      }

      // Arena bounds (-14.2 to +14.2 m)
      const lim = 14.2 - minY;
      if (entry.pos.x < -lim) { entry.pos.x = -lim; entry.vel.x = Math.abs(entry.vel.x) * entry.restitution; }
      if (entry.pos.x > lim) { entry.pos.x = lim; entry.vel.x = -Math.abs(entry.vel.x) * entry.restitution; }
      if (entry.pos.z < -lim) { entry.pos.z = -lim; entry.vel.z = Math.abs(entry.vel.z) * entry.restitution; }
      if (entry.pos.z > lim) { entry.pos.z = lim; entry.vel.z = -Math.abs(entry.vel.z) * entry.restitution; }

      // Rolling rotation for spheres
      if (entry.shape === 'sphere') {
        const hs = Math.hypot(entry.vel.x, entry.vel.z);
        if (hs > 0.002) {
          const axis = new THREE.Vector3(entry.vel.z, 0, -entry.vel.x).normalize();
          const q = new THREE.Quaternion().setFromAxisAngle(axis, (hs * dt) / entry.radius);
          entry.rot.premultiply(q);
        }
      }

      // Robot push collision
      if (robot && !this.held?.has(entry.id)) { // Aşama 33: elde taşınan nesne itilmez (yedek fizik)
        const d = Math.hypot(robot.pos.x - entry.pos.x, robot.pos.z - entry.pos.z);
        const minR = minY + 0.34;
        if (d < minR && Math.abs(robot.pos.y - entry.pos.y) < 0.65) {
          const nx = (entry.pos.x - robot.pos.x) / (d || 1);
          const nz = (entry.pos.z - robot.pos.z) / (d || 1);
          entry.vel.x += nx * 1.4 * dt * 10;
          entry.vel.z += nz * 1.4 * dt * 10;
          this.lastCollisions.push({ a: 'gen01_body', b: entry.id, tag: entry.tag });
        }
      }
    }
  }

  _syncMeshes() {
    for (const entry of this.bodies.values()) {
      if (entry.type !== 'dynamic' || !entry.mesh) continue;
      if (!this._fallbackMode && entry.rb) {
        const t = entry.rb.translation();
        const r = entry.rb.rotation();
        const v = entry.rb.linvel();
        entry.pos.set(t.x, t.y, t.z);
        entry.rot.set(r.x, r.y, r.z, r.w);
        entry.vel.set(v.x, v.y, v.z);
      }
      entry.mesh.position.copy(entry.pos);
      entry.mesh.quaternion.copy(entry.rot);
    }
  }

  castRay(origin, direction, maxToi = 12, excludeId = 'gen01_body') {
    const dir = direction.clone().normalize();
    if (!this._fallbackMode && this.world && this.RAPIER) {
      const ray = new this.RAPIER.Ray(
        { x: origin.x, y: origin.y, z: origin.z },
        { x: dir.x, y: dir.y, z: dir.z }
      );
      const excludeEntry = excludeId ? this.bodies.get(excludeId) : null;
      const hit = this.world.castRayAndGetNormal(
        ray,
        maxToi,
        true,
        undefined,
        undefined,
        excludeEntry?.col,
        excludeEntry?.rb
      );
      if (hit) {
        const id = this.colliderToId.get(hit.collider.handle) || 'unknown';
        const entry = this.bodies.get(id);
        const dist = hit.timeOfImpact ?? hit.toi ?? maxToi;
        return {
          hit: true,
          distance: dist,
          point: origin.clone().addScaledVector(dir, dist),
          normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
          id,
          tag: entry?.tag || 'world',
          surface: entry?.surface || entry?.tag || 'concrete',
        };
      }
      return { hit: false, distance: maxToi, point: origin.clone().addScaledVector(dir, maxToi), normal: new THREE.Vector3(0, 1, 0), id: null, tag: null, surface: null };
    }

    // Fallback analytic raycast against ground plane + bounding spheres/boxes
    let bestT = maxToi;
    let bestHit = null;
    if (dir.y < -0.001 && origin.y > 0) {
      const t = -origin.y / dir.y;
      if (t > 0 && t < bestT) {
        bestT = t;
        bestHit = { hit: true, distance: t, point: origin.clone().addScaledVector(dir, t), normal: new THREE.Vector3(0, 1, 0), id: 'ground', tag: 'ground', surface: 'concrete' };
      }
    }
    for (const entry of this.bodies.values()) {
      if (entry.id === excludeId || entry.tag === 'ground') continue;
      const r = entry.shape === 'sphere' ? entry.radius : (entry.halfExtents?.length() * 0.65 || 0.4);
      const oc = origin.clone().sub(entry.pos);
      const b = oc.dot(dir);
      const c = oc.dot(oc) - r * r;
      const disc = b * b - c;
      if (disc >= 0) {
        const t = -b - Math.sqrt(disc);
        if (t > 0.02 && t < bestT) {
          bestT = t;
          const pt = origin.clone().addScaledVector(dir, t);
          bestHit = {
            hit: true,
            distance: t,
            point: pt,
            normal: pt.clone().sub(entry.pos).normalize(),
            id: entry.id,
            tag: entry.tag,
            surface: entry.surface || entry.tag,
          };
        }
      }
    }
    return bestHit || { hit: false, distance: maxToi, point: origin.clone().addScaledVector(dir, maxToi), normal: new THREE.Vector3(0, 1, 0), id: null, tag: null, surface: null };
  }

  getDynamicObjects() {
    const out = [];
    for (const entry of this.bodies.values()) {
      if (entry.type === 'dynamic' || entry.tag === 'door' || entry.tag === 'charger') {
        out.push(this.getBodyState(entry.id));
      }
    }
    return out;
  }

  dispose() {
    if (this.world && typeof this.world.free === 'function') {
      try { this.world.free(); } catch { /* ignore */ }
    }
    this.bodies.clear();
    this.colliderToId.clear();
  }
}
