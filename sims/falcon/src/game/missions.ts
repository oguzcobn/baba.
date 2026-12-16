import { Vector3 } from 'three';
import type { FlightEvent } from '../physics/aircraft';
import { AIRPORT, CARRIER, CITY, STRIP, height, pavement, stripElev } from '../world/terrain-height';
import type { WeatherId } from '../world/weather-presets';
import type { Session, SessionConfig } from './session';
import { Gates, type GateDef } from './gates';
import { AiAircraft } from './ai';
import { Autopilot } from './autopilot';
import { loadProgress, saveProgress, unlock, type Progress } from './progress';
import { Combat } from './combat';
import { Ship } from '../world/ship';

export type MissionCategory = 'free' | 'challenge' | 'school' | 'combat' | 'cinematic';
export interface MissionDef {
  id: string;
  title: string;
  category: MissionCategory;
  summary: string;
  briefing: string[];
  defaults: { time: number; weather: WeatherId; start: SessionConfig['start'] };
  fixed?: { time?: boolean; weather?: boolean };
  /** gold / silver / bronze score thresholds */
  medals?: [number, number, number];
  setup?(m: MissionRunner): void;
  update?(m: MissionRunner, dt: number): void;
  event?(m: MissionRunner, e: FlightEvent): void;
}

export interface MissionResult { def: MissionDef; status: 'success' | 'failed' | 'free'; score: number; medal: 'gold' | 'silver' | 'bronze' | null; reason: string; seconds: number; stats: Stats; newAchievements: string[]; best: number }
interface Stats { maxG: number; maxMach: number; distanceKm: number; landings: number; bestTouchdown: number | null }

const KT = 1.94384, FT = 3.28084;
const R = AIRPORT.runway;

/** Touchdown quality on the main runway (or the strip). */
function landingScore(m: MissionRunner, sink: number): { pts: number; text: string; onRunway: boolean } {
  const ac = m.s.ac;
  const p = pavement(ac.pos.x, ac.pos.z);
  if (p !== 'runway') return { pts: 0, text: 'Touchdown off the runway', onRunway: false };
  const sinkPts = Math.max(0, 1000 - Math.max(0, sink - 0.6) * 450);
  let posPts = 300, cl = 0;
  if (Math.abs(ac.pos.x - R.x) < R.width) {
    // aim point 400 m beyond the threshold of whichever end is in use
    const north = ac.vel.z < 0;
    const aim = north ? R.z1 - 400 : R.z0 + 400;
    const along = Math.abs(ac.pos.z - aim);
    cl = Math.abs(ac.pos.x - R.x);
    posPts = Math.max(0, 500 - along * 1.2) + Math.max(0, 300 - cl * 25);
  }
  const pts = Math.round(sinkPts + posPts);
  return { pts, text: `Touchdown ${sink.toFixed(1)} m/s · centreline ${cl.toFixed(1)} m · +${pts}`, onRunway: true };
}

/**
 * Runs one mission (or free flight) on top of a Session: objective text, score, time, gates, AI,
 * statistics, achievements and the logbook entry when it ends.
 */
export class MissionRunner {
  t = 0;
  score = 0;
  status: 'running' | 'success' | 'failed' | 'free' = 'running';
  reason = '';
  objective = '';
  data: Record<string, unknown> = {};
  gates: Gates | null = null;
  ai: AiAircraft[] = [];
  combat: Combat | null = null;
  ship: Ship | null = null;
  stats: Stats = { maxG: 1, maxMach: 0, distanceKm: 0, landings: 0, bestTouchdown: null };
  progress: Progress = loadProgress();
  newAchievements: string[] = [];
  onEnd: ((r: MissionResult) => void) | null = null;
  private msgT = 0;
  private endT = -1;
  private lastPos = new Vector3();
  private frameFn = (dt: number) => this.frame(dt);
  private eventFn = (e: FlightEvent) => this.onEvent(e);

  constructor(readonly s: Session, readonly def: MissionDef) {
    this.lastPos.copy(s.ac.pos);
    this.ship = new Ship(); s.world.add(this.ship.group);
    def.setup?.(this);
    s.onFrame.push(this.frameFn);
    s.onEvent.push(this.eventFn);
    if (def.category === 'free') this.status = 'free';
  }

  msg(text: string, seconds = 4): void { this.s.hudExtra.message = text; this.msgT = seconds; }
  add(points: number, why?: string): void { this.score += points; if (why) this.msg(`${why}  ${points >= 0 ? '+' : ''}${points}`, 3); }
  fail(reason: string): void { if (this.status !== 'running') return; this.status = 'failed'; this.reason = reason; this.msg(`MISSION FAILED — ${reason}`, 6); this.endT = 3.5; }
  complete(reason = 'Mission complete'): void { if (this.status !== 'running') return; this.status = 'success'; this.reason = reason; this.msg(reason.toUpperCase(), 6); this.endT = 3.5; }
  setGates(defs: GateDef[]): void { this.gates?.dispose(); this.gates = new Gates(defs); this.s.world.add(this.gates.group); }
  waypoint(x: number, y: number, z: number, label: string): void { this.s.hudExtra.waypoint = new Vector3(x, y, z); this.s.hudExtra.waypointLabel = label; this.s.displays.waypoint = { x, z, name: label }; }
  clearWaypoint(): void { this.s.hudExtra.waypoint = null; this.s.displays.waypoint = null; }
  achieve(id: string): void { const t = unlock(this.progress, id); if (t) { this.newAchievements.push(t); this.msg(`ACHIEVEMENT — ${t}`, 4); } }

  /** Stop the vehicle checks used by landing objectives. */
  stoppedOnRunway(): boolean { const ac = this.s.ac; return ac.onGround && ac.groundSpeed < 3 && pavement(ac.pos.x, ac.pos.z) === 'runway' && !ac.damage.crashed; }

  private onEvent(e: FlightEvent): void {
    const ac = this.s.ac;
    if (e.type === 'liftoff') this.achieve('firstFlight');
    if (e.type === 'touchdown' && !ac.damage.crashed) {
      const sink = e.value ?? 0;
      this.stats.landings++;
      this.stats.bestTouchdown = Math.min(this.stats.bestTouchdown ?? 99, sink);
      if (sink < 1 && ac.gearPos > 0.99) this.achieve('greaser');
      if (this.s.sky.daylight < 0.3 && ac.gearPos > 0.99) this.data.nightLanding = true;
      if (pavement(ac.pos.x, ac.pos.z) === 'runway' && Math.hypot(ac.pos.x - STRIP.x, ac.pos.z - STRIP.z) < 1200) this.achieve('mountainGoat');
    }
    if (e.type === 'crash' && this.status === 'running') this.fail(ac.damage.crashReason || 'Aircraft destroyed');
    this.def.event?.(this, e);
  }

  private frame(dt: number): void {
    const s = this.s, ac = s.ac;
    if (dt <= 0) return;
    this.t += dt;
    // statistics & generic achievements
    this.stats.maxG = Math.max(this.stats.maxG, ac.nz);
    this.stats.maxMach = Math.max(this.stats.maxMach, ac.mach);
    this.stats.distanceKm += ac.pos.distanceTo(this.lastPos) / 1000;
    this.lastPos.copy(ac.pos);
    if (ac.mach > 1) this.achieve('supersonic');
    if (ac.nz >= 9) this.achieve('nineG');
    if (!ac.onGround && ac.agl < 50 && ac.tas * KT > 450) this.achieve('lowFast');
    if (this.data.nightLanding && this.stoppedOnRunway()) { this.data.nightLanding = false; this.achieve('nightOwl'); }
    if (this.status === 'running' || this.status === 'free') this.def.update?.(this, dt);
    // gates
    if (this.gates) {
      const prev = this.data._gp as Vector3 | undefined;
      if (prev) {
        const r = this.gates.check(prev, ac.pos);
        if (r === 1) this.add(250, `GATE ${this.gates.next}/${this.gates.defs.length}`);
        if (r === -1) this.add(-150, 'GATE MISSED');
      }
      this.data._gp = ac.pos.clone();
      const g = this.gates.current;
      if (g) this.waypoint(g.x, g.y, g.z, `GATE ${this.gates.next + 1}`);
    }
    // HUD
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) s.hudExtra.message = undefined; }
    s.hudExtra.objective = this.objective || undefined;
    if (this.def.category !== 'free' && this.def.category !== 'cinematic') {
      s.hudExtra.score = `SCORE ${Math.round(this.score)}`;
      const mm = Math.floor(this.t / 60), ss = Math.floor(this.t % 60);
      s.hudExtra.timer = `${mm}:${ss.toString().padStart(2, '0')}`;
    }
    if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0) this.finish(); }
  }

  /** End the mission now (also used when the player quits free flight). */
  finish(): MissionResult {
    const d = this.def;
    const status = this.status === 'running' ? (d.category === 'free' || d.category === 'cinematic' ? 'free' : 'failed') : this.status;
    const score = Math.max(0, Math.round(this.score));
    const medal = status === 'success' && d.medals ? (score >= d.medals[0] ? 'gold' : score >= d.medals[1] ? 'silver' : score >= d.medals[2] ? 'bronze' : null) : null;
    const p = this.progress;
    if (status === 'success') p.best[d.id] = Math.max(p.best[d.id] ?? 0, score);
    p.totalSeconds += this.t; p.totalLandings += this.stats.landings;
    if (p.totalSeconds > 3600) this.achieve('marathon');
    p.log.unshift({ date: new Date().toISOString(), mission: d.id, title: d.title, seconds: Math.round(this.t), score, result: status, landings: this.stats.landings, maxG: +this.stats.maxG.toFixed(1), maxMach: +this.stats.maxMach.toFixed(2), distanceKm: +this.stats.distanceKm.toFixed(1), weather: this.s.weather, time: this.s.sky.state.timeOfDay });
    p.log = p.log.slice(0, 200);
    if (d.category === 'school' && status === 'success') {
      const done = SCHOOL.every((l) => (p.best[l.id] ?? 0) > 0);
      if (done) this.achieve('graduate');
    }
    saveProgress(p);
    const reason = this.reason || (this.status === 'running' && status === 'failed' ? 'Flight ended before the objective was met' : '');
    const r: MissionResult = { def: d, status, score, medal, reason, seconds: this.t, stats: this.stats, newAchievements: this.newAchievements, best: p.best[d.id] ?? 0 };
    this.endT = -1;
    this.dispose();
    this.onEnd?.(r);
    return r;
  }

  dispose(): void {
    const s = this.s;
    s.onFrame = s.onFrame.filter((f) => f !== this.frameFn);
    s.onEvent = s.onEvent.filter((f) => f !== this.eventFn);
    this.gates?.dispose(); this.gates = null;
    this.ai.forEach((a) => a.dispose()); this.ai = [];
    this.combat?.dispose(); this.combat = null;
    if (this.ship) { s.world.remove(this.ship.group); this.ship = null; }
  }
}

// ------------------------------------------------------------------ helpers for mission scripts

function gateRoute(points: [number, number][], agl: number, radius: number, sea = false): GateDef[] {
  const g: GateDef[] = [];
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const [nx, nz] = points[Math.min(points.length - 1, i + 1)];
    const [px, pz] = points[Math.max(0, i - 1)];
    const hdg = Math.atan2(nx - px, -(nz - pz));
    let hmax = -1e9;
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; hmax = Math.max(hmax, height(x + Math.cos(a) * radius * 1.5, z + Math.sin(a) * radius * 1.5)); }
    hmax = Math.max(hmax, height(x, z), sea ? 0 : -1e9);
    g.push({ x, y: Math.max(0, hmax) + agl, z, heading: hdg, radius });
  }
  return g;
}
function lerpRoute(a: [number, number], b: [number, number], n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => [a[0] + (b[0] - a[0]) * (i / (n - 1)), a[1] + (b[1] - a[1]) * (i / (n - 1))]);
}
function landAndStop(m: MissionRunner, bonusText = 'Landed'): void {
  if (m.data.touched && m.stoppedOnRunway()) { m.add(500, bonusText); m.complete('Landing complete'); }
}
function scoreTouchdown(m: MissionRunner, e: FlightEvent): void {
  if (e.type !== 'touchdown' || m.data.touched || m.s.ac.damage.crashed) return;
  const r = landingScore(m, e.value ?? 0);
  m.data.touched = true;
  if (!r.onRunway) { m.fail('Landed off the runway'); return; }
  if (m.s.ac.gearPos < 0.99) { m.fail('Gear up landing'); return; }
  m.add(r.pts); m.msg(r.text, 5);
}

// ------------------------------------------------------------------ missions

export const MISSIONS: MissionDef[] = [
  {
    id: 'free', title: 'Free Flight', category: 'free',
    summary: 'No objectives. Fly anywhere in the 130 km world: mountains, coast, islands, the city and two airfields.',
    briefing: ['Explore at your own pace. Unarmed practice drones fly nearby: X / Enter fires a missile, T picks a target, R switches to the gun.', 'Esc opens the pause menu, C cycles cameras, P pauses, U changes time scale.'],
    defaults: { time: 10.5, weather: 'scattered', start: 'runway' },
    setup(m) { m.combat = new Combat(m.s, m, 4, { practice: true, centre: [m.s.ac.pos.x, m.s.ac.pos.z] }); },
    update(m, dt) { m.combat?.update(dt); },
  },
  {
    id: 'takeoff', title: 'Takeoff Challenge', category: 'challenge', medals: [2600, 2100, 1500],
    summary: 'Max-performance takeoff: short ground roll, clean-up and climb to 5,000 ft as fast as possible.',
    briefing: ['Afterburner (3), rotate around 150 kt, raise the gear (G) before 300 kt.', 'Score: ground roll, centreline, time to 5,000 ft. Exceeding 300 kt with the gear down costs points.'],
    defaults: { time: 8.5, weather: 'clear', start: 'runway' },
    setup(m) { m.objective = 'Full power, take off and climb to 5,000 ft'; m.data.z0 = m.s.ac.pos.z; },
    update(m) {
      const ac = m.s.ac;
      if (!m.data.lift && !ac.onGround && ac.agl > 3) { m.data.lift = true; const roll = Math.abs(ac.pos.z - (m.data.z0 as number)); m.add(Math.round(Math.max(0, 1000 - (roll - 400) * 1.2)), `Ground roll ${Math.round(roll)} m`); }
      if (ac.onGround && ac.groundSpeed > 20) m.data.cl = Math.max((m.data.cl as number) ?? 0, Math.abs(ac.pos.x - R.x));
      if (ac.gearPos > 0.5 && ac.tas * KT > 300 && !m.data.gearPen) { m.data.gearPen = true; m.add(-400, 'GEAR OVERSPEED'); }
      if (ac.pos.y * FT > 5000 + AIRPORT.elevation * FT && !m.data.done) {
        m.data.done = true;
        m.add(Math.round(Math.max(0, 1200 - (m.t - 20) * 20)), `5,000 ft in ${m.t.toFixed(1)} s`);
        m.add(Math.round(Math.max(0, 400 - ((m.data.cl as number) ?? 0) * 40)), 'Centreline');
        m.complete('Climb complete');
      }
      if (m.t > 240) m.fail('Out of time');
    },
  },
  {
    id: 'landing', title: 'Landing Challenge', category: 'challenge', medals: [1900, 1500, 1000],
    summary: 'Straight-in approach to runway 36. Fly the PAPI, touch down gently on the aim point and stop.',
    briefing: ['Gear is down. Hold about 150–160 kt on final, PAPI two white / two red.', 'Score: sink rate, distance from the aim point, centreline. Stop on the runway.'],
    defaults: { time: 17.5, weather: 'clear', start: 'approach' },
    setup(m) { m.objective = 'Land on runway 36 and come to a stop'; m.waypoint(R.x, AIRPORT.elevation, R.z1 - 400, 'AIM'); },
    update(m) { landAndStop(m, 'Stopped on runway'); if (m.t > 400) m.fail('Out of time'); },
    event(m, e) { scoreTouchdown(m, e); },
  },
  {
    id: 'formation', title: 'Formation Flight', category: 'challenge', medals: [5200, 3800, 2400],
    summary: 'Join on the lead aircraft and hold right-wing position through its turns for two and a half minutes.',
    briefing: ['Your slot: 15 m right, 12 m aft, slightly low.', 'Points every second you are within 40 m of the slot — closer is better.'],
    defaults: { time: 16, weather: 'scattered', start: 'air' },
    setup(m) {
      const s = m.s;
      const lead = new AiAircraft(s, 'midnight');
      lead.ac.placeInAir(0, 3200, -2000, 0, 190);
      lead.ac.controls.throttle = 0.7;
      const pts = [[0, -14000], [9000, -14000], [9000, -2000], [0, -2000]];
      let k = 0;
      lead.brain = (_dt, self) => {
        const p = pts[k];
        if (Math.hypot(self.ac.pos.x - p[0], self.ac.pos.z - p[1]) < 900) k = (k + 1) % pts.length;
        self.ap.target = { point: { x: p[0], y: 3200, z: p[1] }, speed: 190, maxBank: 0.6, maxG: 3 };
      };
      m.ai.push(lead);
      s.ac.placeInAir(40, 3180, -1600, 0, 195);
      s.ac.controls.throttle = 0.72;
      m.objective = 'Hold right-wing position on the lead';
    },
    update(m, dt) {
      const lead = m.ai[0]; if (!lead) return;
      const slot = lead.ac.bodyToWorld(-12, 15, 1.5, new Vector3()).add(lead.ac.pos);
      const d = slot.distanceTo(m.s.ac.pos);
      if (d < 40) m.score += (40 - d) * 1.2 * dt;
      m.objective = `Right-wing slot: ${Math.round(d)} m ${d < 12 ? '· TIGHT' : d < 40 ? '· IN POSITION' : ''}  ·  ${Math.max(0, Math.ceil(150 - m.t))} s`;
      m.waypoint(slot.x, slot.y, slot.z, 'SLOT');
      if (lead.ac.pos.distanceTo(m.s.ac.pos) < 6) m.fail('Mid-air collision');
      if (m.t > 150) { if (m.score > 5200) m.achieve('formation'); m.complete('Formation complete'); }
    },
  },
  {
    id: 'mountain', title: 'Mountain Run', category: 'challenge', medals: [3300, 2600, 1800],
    summary: 'Thread ten gates through the high ridges to the north-east, then put it down on the mountain strip.',
    briefing: ['Gates sit about 120 m above the highest ground nearby — watch the terrain.', 'Each gate +250, missed gate −150. Landing on the strip earns a big bonus.'],
    defaults: { time: 9, weather: 'clear', start: 'air' },
    setup(m) {
      const end: [number, number] = [STRIP.x - Math.sin(STRIP.heading) * 5000, STRIP.z + Math.cos(STRIP.heading) * 5000];
      const route = [...lerpRoute([8000, -9000], [15000, -16000], 5), ...lerpRoute([16500, -17500], end, 5)];
      m.setGates(gateRoute(route, 120, 60));
      const g0 = m.gates!.defs[0];
      m.s.ac.placeInAir(6200, g0.y + 50, -7200, Math.atan2(1, 1), 200);
      m.s.ac.controls.throttle = 0.75;
      m.objective = 'Fly through all gates, then land on the mountain strip';
    },
    update(m) {
      if (m.gates?.done && !m.data.toStrip) { m.data.toStrip = true; m.objective = 'Land on the mountain strip'; m.waypoint(STRIP.x, stripElev(), STRIP.z, 'STRIP'); }
      if (m.data.touched && m.s.ac.onGround && m.s.ac.groundSpeed < 3 && !m.s.ac.damage.crashed) m.complete('Mountain strip landing');
      if (m.t > 900) m.fail('Out of time');
    },
    event(m, e) {
      if (e.type === 'touchdown' && m.data.toStrip && !m.data.touched && !m.s.ac.damage.crashed) {
        const ok = pavement(m.s.ac.pos.x, m.s.ac.pos.z) === 'runway' && m.s.ac.gearPos > 0.99;
        m.data.touched = true;
        if (!ok) m.fail('Missed the strip'); else m.add(Math.round(Math.max(200, 1200 - (e.value ?? 0) * 250)), 'STRIP LANDING');
      }
    },
  },
  {
    id: 'lowlevel', title: 'Low-Level Coast Run', category: 'challenge', medals: [2800, 2200, 1500],
    summary: 'Race along the coast and between the islands through low gates. Time spent below 100 m earns points.',
    briefing: ['Gates are 35 m above the surface. Stay low but do not touch the water.', 'Points: gates and every second below 100 m AGL.'],
    defaults: { time: 15, weather: 'clear', start: 'air' },
    setup(m) {
      const route: [number, number][] = [[-6000, 9000], [-8500, 11000], [-11000, 12000], [-13500, 11500], [-16000, 12500], [-18500, 14500], [-21000, 15500], [-23500, 14000], [-25000, 11500], [-24000, 9000]];
      m.setGates(gateRoute(route, 35, 45, true));
      m.s.ac.placeInAir(-4300, 140, 7800, Math.atan2(-2500, -2000), 210);
      m.s.ac.controls.throttle = 0.78;
      m.objective = 'Fly the low gates — stay below 100 m';
    },
    update(m, dt) {
      const ac = m.s.ac;
      if (!ac.onGround && ac.agl < 100) m.score += 6 * dt;
      if (m.gates?.done) m.complete('Course complete');
      if (m.t > 600) m.fail('Out of time');
    },
  },
  {
    id: 'aerobatics', title: 'Aerobatics Routine', category: 'challenge', medals: [3600, 2800, 2000],
    summary: 'Fly an aileron roll, a loop, an Immelmann and a split-S. Each figure is graded on precision.',
    briefing: ['Start each figure wings-level. Keep the loop round and the roll on heading.', 'The Immelmann ends upright on the reverse heading; the split-S needs at least 2,000 m.'],
    defaults: { time: 11, weather: 'clear', start: 'air' },
    setup(m) { m.s.ac.placeInAir(0, 3500, 0, 0, 230); m.s.ac.controls.throttle = 0.85; m.data.fig = 0; m.data.track = null; },
    update(m, dt) {
      const figs = ['Aileron roll', 'Loop', 'Immelmann', 'Split-S'];
      const ac = m.s.ac;
      const i = m.data.fig as number;
      if (i >= figs.length) { m.achieve('aerobat'); m.complete('Routine complete'); return; }
      m.objective = `Figure ${i + 1}/4: ${figs[i]}`;
      type Tr = { p: number; q: number; t: number; h0: number; y0: number; pitchDev: number; altDev: number; rolledHalf: boolean };
      let tr = m.data.track as Tr | null;
      const level = Math.abs(ac.roll) < 0.26 && Math.abs(ac.pitch) < 0.26;
      if (!tr) { if (level) m.data.track = tr = { p: 0, q: 0, t: 0, h0: ac.heading, y0: ac.pos.y, pitchDev: 0, altDev: 0, rolledHalf: false }; else { m.objective += ' — level the wings to begin'; return; } }
      tr.p += ac.p * dt; tr.q += ac.q * dt; tr.t += dt;
      tr.pitchDev = Math.max(tr.pitchDev, Math.abs(ac.pitch));
      tr.altDev = Math.max(tr.altDev, Math.abs(ac.pos.y - tr.y0));
      const dh = Math.abs(((ac.heading - tr.h0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      const done = (pts: number) => { m.add(Math.round(pts), `${figs[i]}`); m.data.fig = i + 1; m.data.track = null; };
      const reset = () => { m.data.track = null; };
      if (i === 0) { if (Math.abs(tr.p) > 2 * Math.PI - 0.25 && level) done(1000 - tr.altDev * 2 - dh * 57.3 * 15); else if (tr.t > 12 || Math.abs(tr.q) > 1.2) reset(); }
      if (i === 1) { if (tr.q > 2 * Math.PI - 0.3 && level) done(1000 - Math.abs(tr.p) * 150 - dh * 57.3 * 10); else if (tr.t > 60 || Math.abs(tr.p) > 2.5) reset(); }
      if (i === 2) { if (tr.q > Math.PI - 0.35 && Math.abs(tr.p) > Math.PI - 0.5 && Math.abs(ac.roll) < 0.35 && Math.abs(ac.pitch) < 0.35) { done(dh > 2.7 && ac.pos.y - tr.y0 > 300 ? 1000 - Math.abs(dh - Math.PI) * 57.3 * 15 : 400); } else if (tr.t > 50) reset(); }
      if (i === 3) {
        if (ac.pos.y < 2000 && tr.t < 1) { m.objective += ' — climb above 2,000 m first'; reset(); return; }
        if (Math.abs(tr.p) > Math.PI - 0.5 && tr.q > Math.PI - 0.35 && Math.abs(ac.roll) < 0.35 && Math.abs(ac.pitch) < 0.35) done(dh > 2.7 ? 1000 - Math.abs(dh - Math.PI) * 57.3 * 15 : 400);
        else if (tr.t > 50) reset();
      }
      if (ac.pos.y < 300 && !ac.onGround) m.fail('Below the 300 m floor');
    },
  },
  {
    id: 'night', title: 'Night Navigation', category: 'challenge', medals: [2200, 1700, 1100],
    summary: 'Take off after dark, overfly the city and the coast, then return and land on the lit runway.',
    briefing: ['Runway, approach and PAPI lights are on. Use the moving map (cockpit, right MFD).', 'Waypoints: CITY → COAST → HOME, then land.'],
    defaults: { time: 22, weather: 'clear', start: 'runway' }, fixed: { time: true },
    setup(m) { m.data.wp = 0; m.objective = 'Take off and fly to the city'; },
    update(m) {
      const wps: [number, number, number, string][] = [[CITY.x, 900, CITY.z, 'CITY'], [-16000, 600, 12000, 'COAST'], [0, 700, R.z1 + 9000, 'HOME']];
      const k = m.data.wp as number;
      if (k < wps.length) {
        const [x, y, z, n] = wps[k];
        m.waypoint(x, y, z, n);
        m.objective = `Fly to ${n}`;
        if (Math.hypot(m.s.ac.pos.x - x, m.s.ac.pos.z - z) < 1500) { m.data.wp = k + 1; m.add(300, `${n} reached`); }
      } else { m.objective = 'Land on runway 36'; m.waypoint(R.x, AIRPORT.elevation, R.z1 - 400, 'AIM'); landAndStop(m); }
    },
    event(m, e) { if ((m.data.wp as number) >= 3) scoreTouchdown(m, e); },
  },
  {
    id: 'storm', title: 'Storm Recovery', category: 'challenge', medals: [1800, 1400, 900],
    summary: 'Fly home through a thunderstorm — turbulence, rain and lightning — and land.',
    briefing: ['Expect strong gusts and low visibility. Use the HUD waypoint and the moving map.', 'Land on runway 36.'],
    defaults: { time: 15, weather: 'storm', start: 'air' }, fixed: { weather: true },
    setup(m) { m.s.ac.placeInAir(-3000, 1500, R.z1 + 22000, 0, 170); m.s.ac.controls.throttle = 0.65; m.objective = 'Return to base and land'; },
    update(m) { m.waypoint(R.x, AIRPORT.elevation, R.z1 - 400, 'AIM'); landAndStop(m); if (m.status === 'success') m.achieve('stormRider'); },
    event(m, e) { scoreTouchdown(m, e); },
  },
  {
    id: 'emergency', title: 'Engine Failure', category: 'challenge', medals: [1800, 1400, 900],
    summary: 'Your engine flames out at altitude. Glide back and land — no second chances.',
    briefing: ['Best glide is roughly 200 kt clean. Lower the gear late: it costs a lot of energy.', 'You may try an air-start (I) — it is not guaranteed in time.'],
    defaults: { time: 13, weather: 'clear', start: 'air' },
    setup(m) { m.s.ac.placeInAir(2500, 3800, R.z1 + 16000, 0, 200); m.s.ac.controls.throttle = 0.7; m.objective = 'Stand by…'; },
    update(m) {
      const ac = m.s.ac;
      if (!m.data.failed && m.t > 4) { m.data.failed = true; ac.engine.state = 'flameout'; m.msg('ENGINE FLAMEOUT', 5); m.objective = 'Glide to runway 36 and land'; }
      m.waypoint(R.x, AIRPORT.elevation, R.z1 - 400, 'AIM');
      landAndStop(m, 'Dead-stick landing');
      if (m.status === 'success') m.achieve('deadStick');
    },
    event(m, e) { scoreTouchdown(m, e); },
  },
  {
    id: 'carrier', title: 'Carrier Fly-By', category: 'challenge', medals: [2000, 1500, 1000],
    summary: 'Show the fleet: a high-speed pass down the ship’s side below 150 ft, then a slow gear-down pass.',
    briefing: ['Pass 1: within 300 m of the ship, below 150 ft, faster than 450 kt.', 'Pass 2: gear down, below 300 ft, slower than 200 kt.'],
    defaults: { time: 17.8, weather: 'scattered', start: 'air' },
    setup(m) {
      m.s.ac.placeInAir(CARRIER.x + 14000, 600, CARRIER.z - 6000, Math.atan2(-14000, -6000), 230);
      m.s.ac.controls.throttle = 0.8; m.data.pass = 0;
      m.objective = 'Pass 1: fast and low (<150 ft, >450 kt)';
    },
    update(m) {
      const ac = m.s.ac;
      m.waypoint(CARRIER.x, 40, CARRIER.z, 'SHIP');
      const d = Math.hypot(ac.pos.x - CARRIER.x, ac.pos.z - CARRIER.z);
      const near = d < 300;
      if (near && !m.data.inside) {
        m.data.inside = true;
        const agl = ac.pos.y * FT, kt = ac.tas * KT;
        if (m.data.pass === 0) { if (agl < 150 && kt > 450) { m.add(Math.round(800 + (kt - 450) * 2 + (150 - agl) * 3), 'FAST PASS'); m.data.pass = 1; m.objective = 'Pass 2: gear down, slow (<200 kt, <300 ft)'; } else m.msg(`Too ${agl >= 150 ? 'high' : 'slow'} — go around`, 3); }
        else if (m.data.pass === 1) { if (agl < 300 && kt < 200 && ac.gearPos > 0.99) { m.add(Math.round(800 + (200 - kt) * 4), 'SLOW PASS'); m.complete('Fly-by complete'); } else m.msg('Gear down, below 300 ft, under 200 kt', 3); }
      }
      if (!near && d > 600) m.data.inside = false;
      if (m.t > 600) m.fail('Out of time');
    },
  },
  {
    id: 'combat', title: 'Target Drones', category: 'combat', medals: [5000, 3500, 2000],
    summary: 'Fictional gunnery and missile practice against manoeuvring target drones. Entertainment only.',
    briefing: ['X / Enter fires the selected weapon (missile by default), R switches missile / gun, T cycles targets, Z drops flares. Keep a drone within 40° of the nose for 1 s to lock.', 'Destroy all drones. Some drones launch training rockets at you — break hard and use flares.'],
    defaults: { time: 12, weather: 'scattered', start: 'air' },
    setup(m) {
      m.s.ac.placeInAir(0, 3000, 4000, 0, 220); m.s.ac.controls.throttle = 0.75;
      m.combat = new Combat(m.s, m, 6);
      m.objective = 'Destroy the target drones';
    },
    update(m, dt) {
      const c = m.combat!; c.update(dt);
      m.objective = `Drones remaining: ${c.remaining}`;
      if (c.remaining === 0) { m.add(Math.round(Math.max(0, 1500 - m.t * 5)), 'TIME BONUS'); m.complete('All drones destroyed'); }
      if (m.t > 900) m.fail('Out of time');
    },
  },
  {
    id: 'cinematic', title: 'Cinematic Tour', category: 'cinematic',
    summary: 'Sit back: the autopilot flies a scenic route while the director cuts between cameras. Grab the stick to take over.',
    briefing: ['Any flight control input hands control back to you.'],
    defaults: { time: 18.2, weather: 'scattered', start: 'air' },
    setup(m) {
      const s = m.s;
      s.ac.placeInAir(-2000, 900, 9000, -0.6, 200); s.ac.controls.throttle = 0.75;
      const ap = new Autopilot();
      m.data.ap = ap; m.data.k = 0; m.data.cut = 0;
      s.ac.fbw.pathHold = false;
      const route: [number, number, number][] = [[CITY.x, 650, CITY.z + 2500], [CITY.x - 4000, 300, CITY.z - 3000], [-16000, 120, 11000], [CARRIER.x + 2000, 80, CARRIER.z], [-12000, 900, 20000], [0, 1200, 12000], [9000, 2600, -9000], [15000, 3200, -16000], [3000, 1500, -6000]];
      m.data.route = route;
      s.onStep.push((m.data.step = (h: number) => {
        if (!m.data.ap) return;
        const r = m.data.route as [number, number, number][];
        const p = r[m.data.k as number];
        const ag = Math.max(height(p[0], p[2]), 0) + 80;
        ap.target = { point: { x: p[0], y: Math.max(p[1], ag), z: p[2] }, speed: 210, maxBank: 1.1, maxG: 4 };
        if (Math.hypot(s.ac.pos.x - p[0], s.ac.pos.z - p[2]) < 1200) m.data.k = ((m.data.k as number) + 1) % r.length;
        ap.update(h, s.ac);
      }) as (h: number) => void);
      m.objective = 'Cinematic autopilot — move the stick to take control';
    },
    update(m, dt) {
      const s = m.s;
      if (m.data.ap) {
        const st = s.input.state;
        if (Math.abs(st.stickX) > 0.2 || Math.abs(st.stickY) > 0.2) {
          m.data.ap = null; s.ac.fbw.pathHold = true; m.objective = ''; m.msg('You have control', 3);
          s.onStep = s.onStep.filter((f) => f !== m.data.step);
          s.controlOverride = false;
          return;
        }
        s.controlOverride = true;
        m.data.cut = (m.data.cut as number) - dt;
        if ((m.data.cut as number) <= 0) {
          const cams = ['flyby', 'chase', 'orbit', 'wing', 'cockpit', 'flyby', 'gear'] as const;
          s.rig.setMode(cams[Math.floor(Math.random() * cams.length)], s.camTarget());
          m.data.cut = 6 + Math.random() * 5;
        }
      }
    },
  },
];

/** Flight school: guided lessons, each a list of steps with completion checks. */
interface Step { text: string; check(m: MissionRunner): boolean }
function lesson(id: string, title: string, summary: string, start: SessionConfig['start'], steps: Step[], setup?: (m: MissionRunner) => void): MissionDef {
  return {
    id, title, category: 'school', summary, briefing: steps.map((s, i) => `${i + 1}. ${s.text}`), medals: [steps.length * 100, steps.length * 80, steps.length * 50],
    defaults: { time: 10, weather: 'clear', start },
    setup(m) { m.data.step = 0; m.data.stepT = 0; setup?.(m); },
    update(m, dt) {
      const k = m.data.step as number;
      if (k >= steps.length) { m.complete('Lesson complete'); return; }
      m.objective = `Step ${k + 1}/${steps.length}: ${steps[k].text}`;
      m.data.stepT = (m.data.stepT as number) + dt; m.data.dt = dt;
      if (steps[k].check(m)) { m.add(Math.round(Math.max(50, 100 - (m.data.stepT as number) * 0.5)), `✓ ${steps[k].text}`); m.data.step = k + 1; m.data.stepT = 0; }
    },
    event(m, e) { if (e.type === 'touchdown' && m.def.id === 'school3') scoreTouchdown(m, e); },
  };
}
const hdgErr = (a: number, b: number) => Math.abs(((a - b + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);

export const SCHOOL: MissionDef[] = [
  lesson('school1', 'Lesson 1 — Start-up & Takeoff', 'Bring the jet to life on the ramp, taxi out and take off.', 'parked', [
    { text: 'Start the engine (I) and wait for idle', check: (m) => m.s.ac.engine.state === 'running' },
    { text: 'Close the canopy (K)', check: (m) => m.s.ac.canopy < 0.01 },
    { text: 'Release the parking brake (J)', check: (m) => !m.s.ac.controls.parkingBrake },
    { text: 'Taxi onto the runway (steer with A/D, brake with Space)', check: (m) => pavement(m.s.ac.pos.x, m.s.ac.pos.z) === 'runway' && Math.abs(m.s.ac.pos.x) < 15 },
    { text: 'Line up and apply military power (2)', check: (m) => m.s.ac.controls.throttle >= 0.79 && Math.abs(m.s.ac.pos.x) < 15 },
    { text: 'Rotate at ~150 kt (pull back, S) and lift off', check: (m) => !m.s.ac.onGround && m.s.ac.agl > 10 },
    { text: 'Raise the gear (G)', check: (m) => m.s.ac.gearPos < 0.02 },
    { text: 'Climb to 3,000 ft', check: (m) => m.s.ac.pos.y * FT > 3000 },
  ]),
  lesson('school2', 'Lesson 2 — Basic Handling', 'Turns, climbs, speed control and the speed brake.', 'air', [
    { text: 'Roll into a 45° bank to the left', check: (m) => m.s.ac.roll < -0.7 },
    { text: 'Turn left onto heading 270', check: (m) => hdgErr(m.s.ac.heading, 1.5 * Math.PI) < 0.09 && Math.abs(m.s.ac.roll) < 0.2 },
    { text: 'Climb to 12,000 ft', check: (m) => m.s.ac.pos.y * FT > 12000 },
    { text: 'Level off (vertical speed within ±500 fpm)', check: (m) => Math.abs(m.s.ac.vel.y * 196.85) < 500 && m.s.ac.pos.y * FT > 11000 },
    { text: 'Accelerate to 450 kt', check: (m) => m.s.ac.ias * KT > 450 },
    { text: 'Extend the speed brake (B) and slow below 300 kt', check: (m) => m.s.ac.ias * KT < 300 && m.s.ac.surfaces.airbrake > 0.5 },
    { text: 'Retract the speed brake (B)', check: (m) => m.s.ac.surfaces.airbrake < 0.05 },
  ], (m) => { m.s.ac.placeInAir(0, 2800, 6000, 0, 190); m.s.ac.controls.throttle = 0.7; }),
  lesson('school3', 'Lesson 3 — Circuit & Landing', 'Fly a left-hand visual circuit from the downwind leg (west of the field) and land on runway 36.', 'air', [
    { text: 'Slow below 250 kt on the downwind leg', check: (m) => m.s.ac.ias * KT < 250 },
    { text: 'Lower the gear (G)', check: (m) => m.s.ac.gearPos > 0.99 },
    { text: 'Turn left onto base: heading 090, about 200 kt', check: (m) => hdgErr(m.s.ac.heading, 0.5 * Math.PI) < 0.25 },
    { text: 'Turn final: line up with runway 36', check: (m) => hdgErr(m.s.ac.heading, 0) < 0.15 && Math.abs(m.s.ac.pos.x) < 300 && m.s.ac.pos.z > R.z1 },
    { text: 'Fly the PAPI and touch down', check: (m) => !!m.data.touched },
    { text: 'Brake to a stop on the runway (Space)', check: (m) => m.stoppedOnRunway() },
  ], (m) => { m.s.ac.placeInAir(-2200, 650, -2500, Math.PI, 150); m.s.ac.gearPos = 0; m.s.ac.controls.gearDown = false; m.s.ac.controls.throttle = 0.6; }),
  lesson('school4', 'Lesson 4 — Energy & Aerobatics', 'Afterburner climb, a loop, an aileron roll and a high-g turn.', 'air', [
    { text: 'Select afterburner (3)', check: (m) => m.s.ac.engine.ab > 0.5 },
    { text: 'Climb to 15,000 ft', check: (m) => m.s.ac.pos.y * FT > 15000 },
    { text: 'Pull through a full loop', check: (m) => { m.data.lq = ((m.data.lq as number) ?? 0) + m.s.ac.q * (m.data.dt as number); return (m.data.lq as number) > 2 * Math.PI - 0.3; } },
    { text: 'Aileron roll: 360° of roll', check: (m) => { m.data.lp = ((m.data.lp as number) ?? 0) + m.s.ac.p * (m.data.dt as number); return Math.abs(m.data.lp as number) > 2 * Math.PI - 0.3; } },
    { text: 'Sustain 7 g for 3 seconds', check: (m) => { m.data.g7 = m.s.ac.nz > 7 ? ((m.data.g7 as number) ?? 0) + (m.data.dt as number) : 0; return (m.data.g7 as number) > 3; } },
  ], (m) => { m.s.ac.placeInAir(0, 3000, 0, 0, 220); m.s.ac.controls.throttle = 0.8; }),
];

export function findMission(id: string): MissionDef { return [...MISSIONS, ...SCHOOL].find((x) => x.id === id) ?? MISSIONS[0]; }
