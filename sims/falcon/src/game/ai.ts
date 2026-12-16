import { Quaternion, Vector3 } from 'three';
import { Aircraft } from '../physics/aircraft';
import { buildAircraft, type AircraftParts } from '../aircraft/model';
import { AircraftAnimator } from '../aircraft/animator';
import { LIVERIES } from '../aircraft/liveries';
import { EngineFx } from '../fx/engine-fx';
import { Autopilot } from './autopilot';
import type { Session } from './session';

/**
 * A computer-flown aircraft: full 6-DOF physics + FBW driven by an autopilot, rendered with the same
 * procedural airframe (lower detail), animated surfaces, lights and afterburner.
 */
export class AiAircraft {
  readonly ac: Aircraft;
  readonly parts: AircraftParts;
  readonly anim: AircraftAnimator;
  readonly fx: EngineFx;
  readonly ap = new Autopilot();
  /** optional per-step behaviour (sets ap.target) */
  brain: ((dt: number, self: AiAircraft) => void) | null = null;
  private rp = new Vector3(); private rq = new Quaternion();
  private stepFn = (h: number) => { this.brain?.(h, this); this.ap.update(h, this.ac); this.ac.step(h); };
  private frameFn = (dt: number, alpha: number) => this.render(dt, alpha);

  constructor(readonly s: Session, liveryId = 'ghost', detail = 0.55) {
    this.ac = new Aircraft(s.ground);
    this.ac.fbw.pathHold = false;
    this.ac.controls.gearDown = false; this.ac.gearPos = 0;
    const livery = LIVERIES.find((l) => l.id === liveryId) ?? LIVERIES[0];
    this.parts = buildAircraft({ livery, detail, textureSize: 512, cockpit: false });
    this.parts.pilot.root.visible = true;
    s.scene.add(this.parts.root);
    this.anim = new AircraftAnimator(this.parts);
    const noz = this.parts.root.getObjectByName('nozzle');
    this.fx = new EngineFx(this.parts.root, new Vector3(0, noz ? noz.position.y : 0, 5.18));
    s.onStep.push(this.stepFn);
    s.onFrame.push(this.frameFn);
  }

  private render(dt: number, alpha: number): void {
    const a = this.ac;
    this.rp.lerpVectors(a.prevPos, a.pos, alpha);
    this.s.toRender(this.rp, this.parts.root.position);
    this.rq.slerpQuaternions(a.prevQuat, a.quat, alpha);
    this.parts.root.quaternion.copy(this.rq);
    this.anim.formationLights = 1 - this.s.sky.daylight;
    this.anim.update(dt, a, { strobeOn: true });
    this.fx.update(dt, a, 1 - this.s.sky.daylight, this.s.rig.cam);
  }

  dispose(): void {
    this.s.scene.remove(this.parts.root);
    this.s.onStep = this.s.onStep.filter((f) => f !== this.stepFn);
    this.s.onFrame = this.s.onFrame.filter((f) => f !== this.frameFn);
    this.parts.root.traverse((o) => { const m = o as unknown as { geometry?: { dispose(): void } }; m.geometry?.dispose(); });
  }
}
