import type { AtmosphereSample } from './atmosphere';
import type { AircraftConfig } from './config';

export type EngineState = 'off' | 'starting' | 'running' | 'shutdown' | 'flameout';

/**
 * Turbofan with afterburner: core spool dynamics (asymmetric accel/decel), AB light-off delay and
 * staged AB ramp, variable exhaust nozzle, altitude/Mach thrust lapse and fuel flow.
 */
export class Engine {
  state: EngineState = 'running';
  /** Core rpm fraction (1.0 = 100 %). */
  rpm = 0.7;
  /** Afterburner 0..1 (zones). */
  ab = 0;
  /** Nozzle opening 0 (closed) .. 1 (fully open). */
  nozzle = 0.8;
  /** Fan turbine inlet temp °C (display). */
  ftit = 520;
  thrust = 0; // N
  fuelFlow = 0; // kg/s
  throttle = 0; // last commanded throttle 0..1 (0.8 = MIL detent, >0.85 = AB)
  startProgress = 0; // 0..1 during start sequence
  private abLightTimer = 0;
  readonly IDLE = 0.7;

  constructor(private cfg: AircraftConfig) {}

  /** Starts the engine (jet-fuel-starter → light-off → idle). */
  start(): void {
    if (this.state === 'off' || this.state === 'flameout' || this.state === 'shutdown') {
      this.state = 'starting';
      this.startProgress = 0;
    }
  }
  shutdown(): void { if (this.state !== 'off') this.state = 'shutdown'; }
  setOff(): void { this.state = 'off'; this.rpm = 0; this.ab = 0; this.nozzle = 1; this.ftit = 20; }

  /** @param throttle 0 idle .. 0.8 MIL .. 1.0 max AB */
  update(dt: number, throttle: number, atm: AtmosphereSample, mach: number, fuelAvailable: boolean): void {
    this.throttle = throttle;
    if (!fuelAvailable && (this.state === 'running' || this.state === 'starting')) this.state = 'flameout';

    let targetRpm = 0;
    let abCmd = 0;
    switch (this.state) {
      case 'off':
        targetRpm = 0;
        break;
      case 'starting': {
        // JFS drives core to ~25 %, light-off, then self-accelerate to idle (~12 s total)
        this.startProgress = Math.min(1, this.startProgress + dt / 12);
        const sp = this.startProgress;
        targetRpm = sp < 0.35 ? 0.25 * (sp / 0.35) : 0.25 + (this.IDLE - 0.25) * Math.min(1, (sp - 0.35) / 0.6);
        if (sp >= 1 && this.rpm > this.IDLE - 0.01) this.state = 'running';
        break;
      }
      case 'running': {
        const mil = Math.min(throttle, 0.8) / 0.8;
        targetRpm = this.IDLE + (1 - this.IDLE) * mil;
        abCmd = throttle > 0.83 ? (throttle - 0.83) / 0.17 : 0;
        break;
      }
      case 'shutdown':
      case 'flameout':
        targetRpm = 0;
        if (this.rpm < 0.02) this.state = 'off';
        break;
    }

    // Core spool: slower acceleration at low rpm (realistic lag), faster deceleration.
    const err = targetRpm - this.rpm;
    const accelRate = err > 0 ? 0.03 + 0.1 * this.rpm * this.rpm : 0.18;
    const maxStep = (this.state === 'starting' ? 0.12 : accelRate) * dt;
    this.rpm += Math.max(-maxStep * 1.0, Math.min(maxStep, err * Math.min(1, dt * 2.2)));
    if (this.rpm < 0) this.rpm = 0;

    // Afterburner light-off requires the core at MIL; then zones ramp in.
    if (abCmd > 0 && this.rpm > 0.97 && this.state === 'running') {
      this.abLightTimer += dt;
      if (this.abLightTimer > 0.35) this.ab += Math.max(-dt * 2.5, Math.min(dt * 0.9, abCmd - this.ab));
    } else {
      this.abLightTimer = 0;
      this.ab = Math.max(0, this.ab - dt * 2.5);
    }

    // Nozzle: open at idle (reduces idle thrust), closed at MIL, opens again with AB.
    const nozTarget = this.ab > 0.01 ? 0.35 + 0.65 * this.ab : this.rpm < this.IDLE + 0.02 ? 0.85 : 0.85 - 0.75 * Math.min(1, (this.rpm - this.IDLE) / (1 - this.IDLE));
    this.nozzle += (nozTarget - this.nozzle) * Math.min(1, dt * 2.5);

    // Thrust
    const sigma = atm.sigma;
    const lapse = Math.pow(sigma, 0.75);
    const milRam = 1 + 0.25 * mach - 0.35 * mach * mach; // inlet/ram effects, mil power
    const abRam = 1 + 0.75 * mach - 0.32 * mach * mach;
    const spool = Math.max(0, (this.rpm - 0.55) / 0.45);
    const milFrac = this.cfg.idleThrustFrac + (1 - this.cfg.idleThrustFrac) * Math.pow(Math.max(0, (this.rpm - this.IDLE) / (1 - this.IDLE)), 1.6);
    let T = this.rpm >= this.IDLE ? this.cfg.thrustMil * milFrac * Math.max(0.2, milRam) : this.cfg.thrustMil * this.cfg.idleThrustFrac * spool * spool;
    T *= lapse;
    const Tab = (this.cfg.thrustAB * Math.max(0.3, abRam) * lapse - this.cfg.thrustMil * Math.max(0.2, milRam) * lapse) * this.ab;
    T += Math.max(0, Tab);
    this.thrust = this.state === 'off' ? 0 : T;

    // Fuel flow
    const coreFF = this.cfg.thrustMil * milFrac * lapse * this.cfg.tsfcMil / 3600;
    const abFF = Math.max(0, Tab) * this.cfg.tsfcAB / 3600;
    this.fuelFlow = this.rpm > 0.2 && this.state !== 'off' ? coreFF * (this.rpm >= this.IDLE ? 1 : 0.3) + abFF : 0;

    // FTIT for display
    const ftitTarget = this.rpm < 0.05 ? atm.temperature - 273.15 : 480 + 330 * Math.max(0, (this.rpm - 0.6) / 0.4) + 60 * this.ab;
    this.ftit += (ftitTarget - this.ftit) * Math.min(1, dt * 0.8);
  }
}
