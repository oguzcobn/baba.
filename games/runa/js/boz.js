// Boz, the father's wolf: runs ahead along the trail and looks back, stands over what Runa dropped, warns of men, and fights beside him.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Wolf } from './wolf.js';
import { wool } from './looks.js';
const V = THREE.Vector3, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Boz extends Wolf {
  constructor(scene, g, tx, mobile) { super(scene, { scene: clone(g.scene) }, tx, mobile, [1.12, 1.13, 1.17]); this.label = 'Boz'; this.state = 'lead'; this.cool = 2; this.idle = 0; this.call = 0; this.d = 5; this.prey = null; this.root.visible = true;
    // a band of Runa's blue cloth round his neck
    const n = this.b.neck, h = this.b.head.position.clone(), m = new THREE.Mesh(new THREE.TorusGeometry(.136, .019, 8, 30), wool([.022, .070, .135], [.045, .125, .215], 3.6, .05)); m.position.copy(h).multiplyScalar(.42); m.quaternion.setFromUnitVectors(new V(0, 0, 1), h.clone().normalize()); m.scale.set(.86, 1.05, 1.5); m.castShadow = true; m.frustumCulled = false; n.add(m); }
  get here() { return true; } get engaged() { return false; }
  place(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw; this.v = 0; this.y = 0; this.air = 0; this.gh = undefined; this.prey = null; this.kb.set(0, 0, 0); this.set('lead'); }
  whistle() { this.call = 6; this.cool = 0; this.on.howl?.(); }
  // foes: who may be attacked; goal: {x, z, find} where the way leads
  update(dt, man, foes, goal, calm) {
    this.t += dt; this.st += dt; this.call -= dt; this.cool -= dt; let want = 0, head = this.yaw, turn = 6, cr = 0, jaw = .12, hack = .15, look = 1, at = man; const mx = man.pos.x - this.pos.x, mz = man.pos.z - this.pos.z, md = this.d = Math.hypot(mx, mz), toMan = Math.atan2(mx, mz);
    // choose prey: whoever threatens him; guards only on command
    let best = null, bd = 17; if (!calm) for (const f of foes) if (f.here && f.state !== 'flee' && f.state !== 'dead' && (f.state !== 'guard' || this.call > 0)) { const q = Math.hypot(f.pos.x - man.pos.x, f.pos.z - man.pos.z); if (q < bd) { bd = q; best = f; } } if (this.state !== 'leap' && this.state !== 'tell') this.prey = best; if (this.prey && (!this.prey.here || this.prey.state === 'dead')) this.prey = null;
    const e = this.prey, hunt = ['chase', 'circle', 'tell', 'leap', 'back'];
    if (e) { at = e; const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz) + 1e-4, to = Math.atan2(dx, dz); hack = 1; jaw = .35; if (!hunt.includes(this.state)) { this.set('chase'); this.on.growl?.(); }
      switch (this.state) {
        case 'chase': want = 7.4; head = to; if (d < 3.6) { this.set('circle'); this.dir = Math.random() < .5 ? 1 : -1; } break;
        case 'circle': { // stay on the far side from the father
          const side = wrap(Math.atan2(-dx, -dz) - Math.atan2(man.pos.x - e.pos.x, man.pos.z - e.pos.z)); if (Math.abs(side) < 1.5) this.dir = side > 0 ? -1 : 1; const R = 2.9; head = to + this.dir * (Math.PI / 2 + clamp((R - d) * .9, -1.1, 1)); want = Math.abs(R - d) > 1 ? 3 : 1.9; turn = 6; cr = .05; if (d > 6.5) this.set('chase'); else if (this.cool < 0) this.set('tell'); break; }
        case 'tell': head = to; turn = 10; cr = .14; jaw = .5; want = d > 3.2 ? 2.4 : .01; if (this.st > .42) { this.set('leap'); this.bit = false; this.yaw = to; const D = clamp(d - .45, .8, 4); this.T = .28 + D * .07; this.hv.set(dx / d * D / this.T, 0, dz / d * D / this.T); this.on.snarl?.(); } break;
        case 'leap': { const u = this.st / this.T; jaw = u < .75 ? 1 : .3; want = this.v; this.y = u < 1 ? .55 * 4 * u * (1 - u) : 0; this.air = u < 1 ? 1 : 0; if (u < 1) this.pos.addScaledVector(this.hv, dt); if (!this.bit && u > .4 && d < 1.05) { this.bit = true; const k = new V(dx / d, 0, dz / d), r = e.struck(k, .9); if (r) { this.on.bite?.(e); if (r !== 'block' && !e.low && e.state !== 'dead' && e.cfg?.poise < 3) e.set('hurt'); } } if (u >= 1) { this.v = 2.5; this.y = 0; this.air = 0; this.set('back'); this.on.land?.(this.pos.x, this.pos.z); } break; }
        case 'back': head = to + Math.PI + this.dir * .8; want = 4.8; turn = 8; look = .5; if (d > 3.3 || this.st > 1.1) { this.set('circle'); this.cool = 1.5 + Math.random() * 1.5; } break; } }
    else { if (hunt.includes(this.state)) { this.set('lead'); this.y = 0; this.air = 0; } this.air = 0; this.y = 0;
      const gx = goal.x - this.pos.x, gz = goal.z - this.pos.z, gd = Math.hypot(gx, gz); this.idle = man.speed < .2 ? this.idle + dt : 0; const far = md > (this.call > 0 ? 19 : goal.find ? 17 : 12.5);
      if (this.state === 'lead') { if (far || this.idle > 7 && md > 4.2 && !goal.find && this.call < 0) this.set(far ? 'wait' : 'fetch'); else if (gd > .9) { want = Math.min(gd * 1.5 + .5, Math.max(2.4, man.speed + 2.4)); head = Math.atan2(gx, gz); if (gd < 3) turn = 8; look = .15; } else { want = 0; head = goal.find ? this.yaw : toMan; if (goal.find) { cr = .11; at = { pos: new V(goal.fx, 0, goal.fz) }; } } }
      else if (this.state === 'wait') { head = toMan; if (md < 8.5) this.set('lead'); else if (this.st > 3.2 || md > 24) this.set('fetch'); }
      else { this.state = 'fetch'; head = toMan; want = clamp((md - 2.4) * 1.6, 0, 7.2); if (md < 3.1) { if (this.st > 1) this.on.whine?.(); this.set('lead'); this.idle = -6; } }
      if (goal.danger) { hack = 1; jaw = .3; cr = Math.max(cr, .07); want = Math.min(want, 2.2); } if (md < .95 && md > .01) { this.pos.x -= mx / md * (.95 - md); this.pos.z -= mz / md * (.95 - md); } }
    const k = 1 - Math.exp(-dt * 6), dy = wrap(head - this.yaw), leap = this.state === 'leap'; if (!leap) this.yaw += clamp(dy * 4, -turn, turn) * dt; this.v += (want - this.v) * (1 - Math.exp(-dt * (this.state === 'tell' ? 9 : 4.5))); const f = this.f = new V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), sd = new V(f.z, 0, -f.x); if (!leap) this.pos.addScaledVector(f, this.v * dt * clamp(1.15 - Math.abs(dy) * .35, .3, 1)); this.avoid?.(this.pos);
    this.crouch = lerp(this.crouch, cr, k); this.jaw = lerp(this.jaw, jaw, 1 - Math.exp(-dt * 14)); this.hackle = lerp(this.hackle, hack, 1 - Math.exp(-dt * 3)); this.flinch *= Math.exp(-dt * 4.5); this.look = lerp(this.look, look, k); this.airs = lerp(this.airs || 0, this.air, 1 - Math.exp(-dt * 20)); this.pose(dt, f, sd, at); this.u.uHack.value = this.hackle; const rn = Math.min(1, Math.max(0, this.v - 1) / 7), g = Math.sin(this.ph * 6.283) * .22 * Math.min(1, this.v / 3); this.fl = lerp(this.fl || 0, this.y * 1.2 + g, 1 - Math.exp(-dt * 12)); this.u.uRun.value.set(0, -this.fl, -.75 * rn);
  }
}
