import { MathUtils, Vector3, type PerspectiveCamera, type Quaternion } from 'three';
import type { Aircraft } from '../physics/aircraft';

const KT = 1.943844, FT = 3.28084;

export interface HudTarget { pos: Vector3; label: string; locked: boolean; friendly?: boolean; dist: number }
export interface HudExtra {
  weapon?: string; ammo?: string; targets?: HudTarget[]; message?: string; messageTime?: number; waypoint?: Vector3 | null; waypointLabel?: string;
  score?: string; timer?: string; objective?: string; metric?: boolean; night?: boolean; paused?: boolean; timeScale?: number; replay?: boolean;
}

/**
 * Head-up display drawn on a transparent 2-D canvas. Every symbol is computed from the live
 * simulation state and projected through the active camera, so in the cockpit the symbology
 * stays conformal with the outside world (pitch ladder on the horizon, flight-path marker on the
 * velocity vector). External views get a compact data block instead.
 */
export class Hud {
  readonly canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  visible = true;
  color = '#8dff9a';
  private tmp = new Vector3();
  private w = 0; private h = 0; private dpr = 1;

  constructor(parent: HTMLElement) {
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '5' });
    parent.appendChild(this.canvas);
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize(): void {
    this.dpr = Math.min(3, Math.max(1.5, devicePixelRatio));
    this.w = innerWidth; this.h = innerHeight;
    this.canvas.width = this.w * this.dpr; this.canvas.height = this.h * this.dpr;
  }

  private project(cam: PerspectiveCamera, worldPoint: Vector3): { x: number; y: number; ok: boolean } {
    const v = this.tmp.copy(worldPoint).project(cam);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h, ok: v.z < 1 && v.z > -1 };
  }
  private dirPoint(cam: PerspectiveCamera, dir: Vector3): { x: number; y: number; ok: boolean } {
    const p = cam.position.clone().addScaledVector(dir, 5000);
    const r = this.project(cam, p);
    const toP = dir.dot(new Vector3(0, 0, -1).applyQuaternion(cam.quaternion));
    r.ok = r.ok && toP > 0.05;
    return r;
  }

  draw(cam: PerspectiveCamera, ac: Aircraft, quat: Quaternion, cockpit: boolean, x: HudExtra = {}): void {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    if (!this.visible) return;
    const col = this.color;
    g.lineWidth = 1.6;
    g.strokeStyle = col; g.fillStyle = col;
    g.shadowColor = 'rgba(80,255,120,0.55)'; g.shadowBlur = 6;
    g.font = '600 15px "Consolas", "SFMono-Regular", monospace';
    g.textBaseline = 'middle';

    const fwd = new Vector3(0, 0, -1).applyQuaternion(quat);
    const vel = ac.vel.clone();
    const spd = vel.length();
    const ias = ac.ias * KT;
    const altFt = ac.altitude * FT;
    const metric = !!x.metric;

    if (cockpit) {
      const bore = this.dirPoint(cam, fwd);
      // HUD field of view (combiner): clip to a circle around the boresight
      const pxPerRad = this.h / (2 * Math.tan(MathUtils.degToRad(cam.fov) / 2));
      const R = Math.min(this.h * 0.42, pxPerRad * 0.26);
      g.save();
      // combiner field of view: ~±11° horizontally, +10°/−12° about the boresight (stays above the glare shield)
      g.beginPath(); g.roundRect(bore.x - pxPerRad * 0.19, bore.y - pxPerRad * 0.17, pxPerRad * 0.38, pxPerRad * 0.38, pxPerRad * 0.03); g.clip();
      // boresight cross
      if (bore.ok) { g.beginPath(); g.moveTo(bore.x - 10, bore.y); g.lineTo(bore.x - 3, bore.y); g.moveTo(bore.x + 3, bore.y); g.lineTo(bore.x + 10, bore.y); g.moveTo(bore.x, bore.y - 10); g.lineTo(bore.x, bore.y - 3); g.stroke(); }
      // flight path marker
      const fpm = spd > 15 ? this.dirPoint(cam, vel.clone().normalize()) : bore;
      // pitch ladder (conformal), rotated with bank about the FPM
      const roll = ac.roll;
      const heading = ac.heading;
      for (let p = -90; p <= 90; p += 5) {
        if (p === 0) continue;
        const dir = new Vector3(Math.sin(heading) * Math.cos(MathUtils.degToRad(p)), Math.sin(MathUtils.degToRad(p)), -Math.cos(heading) * Math.cos(MathUtils.degToRad(p)));
        const pt = this.dirPoint(cam, dir);
        if (!pt.ok || Math.hypot(pt.x - bore.x, pt.y - bore.y) > R * 1.4) continue;
        g.save();
        g.translate(pt.x, pt.y); g.rotate(-roll);
        const half = 60, gap = 22;
        g.setLineDash(p < 0 ? [8, 6] : []);
        g.beginPath();
        g.moveTo(-half, p < 0 ? -8 : 8); g.lineTo(-half, 0); g.lineTo(-gap, 0);
        g.moveTo(gap, 0); g.lineTo(half, 0); g.lineTo(half, p < 0 ? -8 : 8);
        g.stroke(); g.setLineDash([]);
        g.textAlign = 'right'; g.fillText(String(Math.abs(p)), -half - 6, 0);
        g.textAlign = 'left'; g.fillText(String(Math.abs(p)), half + 6, 0);
        g.restore();
      }
      // horizon line
      const hz = this.dirPoint(cam, new Vector3(Math.sin(heading), 0, -Math.cos(heading)));
      if (hz.ok) { g.save(); g.translate(hz.x, hz.y); g.rotate(-roll); g.beginPath(); g.moveTo(-R * 1.3, 0); g.lineTo(-30, 0); g.moveTo(30, 0); g.lineTo(R * 1.3, 0); g.stroke(); g.restore(); }
      if (fpm.ok) {
        g.beginPath(); g.arc(fpm.x, fpm.y, 7, 0, Math.PI * 2);
        g.moveTo(fpm.x - 7, fpm.y); g.lineTo(fpm.x - 18, fpm.y); g.moveTo(fpm.x + 7, fpm.y); g.lineTo(fpm.x + 18, fpm.y); g.moveTo(fpm.x, fpm.y - 7); g.lineTo(fpm.x, fpm.y - 14);
        g.stroke();
      }
      // heading tape (top)
      const hx = bore.x, hy = bore.y - R * 0.95;
      g.textAlign = 'center';
      const hdgDeg = MathUtils.radToDeg(heading);
      for (let d = -30; d <= 30; d += 5) {
        const v = Math.round(hdgDeg / 5) * 5 + d;
        const off = (v - hdgDeg) * 5;
        if (Math.abs(off) > 150) continue;
        g.beginPath(); g.moveTo(hx + off, hy); g.lineTo(hx + off, hy - (v % 10 === 0 ? 9 : 5)); g.stroke();
        if (v % 10 === 0) g.fillText(String(((v % 360) + 360) % 360 / 10 | 0).padStart(2, '0'), hx + off, hy - 20);
      }
      g.beginPath(); g.moveTo(hx, hy + 2); g.lineTo(hx - 5, hy + 9); g.lineTo(hx + 5, hy + 9); g.closePath(); g.stroke();
      // waypoint caret on the tape
      if (x.waypoint) {
        const d = x.waypoint.clone().sub(ac.pos);
        let brg = MathUtils.radToDeg(Math.atan2(d.x, -d.z)); if (brg < 0) brg += 360;
        let rel = brg - hdgDeg; rel = ((rel + 540) % 360) - 180;
        const off = MathUtils.clamp(rel * 5, -150, 150);
        g.beginPath(); g.moveTo(hx + off, hy + 12); g.lineTo(hx + off - 5, hy + 20); g.lineTo(hx + off + 5, hy + 20); g.closePath(); g.fill();
      }
      // speed / altitude boxes
      const sx = bore.x - R * 0.95, ay = bore.y, axr = bore.x + R * 0.95;
      g.textAlign = 'center';
      const spdTxt = metric ? Math.round(ac.ias * 3.6).toString() : Math.round(ias).toString();
      g.strokeRect(sx - 34, ay - 13, 68, 26); g.fillText(spdTxt, sx, ay);
      g.font = '600 13px Consolas, monospace';
      g.fillText(metric ? 'KM/H' : 'KCAS', sx, ay + 26);
      g.fillText(`M ${ac.mach.toFixed(2)}`, sx, ay + 44);
      g.fillText(`G ${ac.nz.toFixed(1)}`, sx, ay + 62);
      g.fillText(ac.tas > 25 ? `α ${MathUtils.radToDeg(ac.alpha).toFixed(1)}` : 'α --', sx, ay - 30);
      g.font = '600 15px Consolas, monospace';
      const altTxt = metric ? Math.round(ac.altitude).toString() : (Math.round(altFt / 10) * 10).toLocaleString('en-US');
      g.strokeRect(axr - 44, ay - 13, 88, 26); g.fillText(altTxt, axr, ay);
      g.font = '600 13px Consolas, monospace';
      const vs = metric ? `${ac.verticalSpeed.toFixed(0)} m/s` : `${Math.round(ac.verticalSpeed * FT * 60 / 100) * 100}`;
      g.fillText(vs, axr, ay + 26);
      if (ac.agl < 1500 / FT) g.fillText(`R ${metric ? Math.round(ac.agl - 2.3) : Math.round((ac.agl - 2.3) * FT)}`, axr, ay + 44);
      // bottom: throttle, AB, gear/brake
      const by = bore.y + R * 0.95;
      const thr = Math.round(ac.engine.rpm * 100);
      g.fillText(`${thr}%${ac.engine.ab > 0.02 ? ' AB' : ''}`, bore.x - R * 0.55, by);
      g.fillText(`FUEL ${Math.round(ac.fuel * 2.2046)}`, bore.x + R * 0.55, by);
      if (ac.gearPos > 0.02) g.fillText(ac.gearPos > 0.98 ? 'GEAR DN' : 'GEAR TRANS', bore.x, by + 18);
      if (ac.surfaces.airbrake > 0.05) g.fillText('SPD BRK', bore.x, by - 18);
      if (x.weapon) { g.textAlign = 'left'; g.fillText(x.weapon, bore.x - R * 0.95 - 34, by + 18); g.textAlign = 'center'; }
      g.restore();
      // target boxes (not clipped)
      this.drawTargets(cam, x.targets);
    } else {
      this.drawTargets(cam, x.targets);
      // external view data block
      g.shadowBlur = 4;
      g.textAlign = 'left';
      g.font = '600 14px Consolas, monospace';
      const lines = [
        `${metric ? 'IAS ' + Math.round(ac.ias * 3.6) + ' km/h' : 'IAS ' + Math.round(ias) + ' kt'}   M ${ac.mach.toFixed(2)}`,
        `${metric ? 'ALT ' + Math.round(ac.altitude) + ' m' : 'ALT ' + Math.round(altFt) + ' ft'}   VS ${metric ? ac.verticalSpeed.toFixed(0) + ' m/s' : Math.round(ac.verticalSpeed * FT * 60) + ' fpm'}`,
        `HDG ${Math.round(MathUtils.radToDeg(ac.heading)).toString().padStart(3, '0')}   G ${ac.nz.toFixed(1)}   α ${ac.tas > 25 ? MathUtils.radToDeg(ac.alpha).toFixed(0) + '°' : '--'}`,
        `THR ${Math.round(ac.controls.throttle * 100)}%  RPM ${Math.round(ac.engine.rpm * 100)}%${ac.engine.ab > 0.02 ? '  AB' : ''}   FUEL ${Math.round(ac.fuel)} kg`,
        `${ac.gearPos > 0.98 ? 'GEAR DOWN' : ac.gearPos > 0.02 ? 'GEAR TRANSIT' : 'GEAR UP'}${ac.surfaces.airbrake > 0.05 ? '   SPEEDBRAKE' : ''}${ac.controls.parkingBrake ? '   PARK BRAKE' : ''}`,
      ];
      g.fillStyle = 'rgba(8,12,16,0.45)'; g.shadowBlur = 0;
      g.fillRect(14, this.h - 22 - lines.length * 19, 420, lines.length * 19 + 12);
      g.fillStyle = col; g.shadowBlur = 4;
      lines.forEach((l, i) => g.fillText(l, 24, this.h - 12 - (lines.length - i) * 19 + 2));
      if (x.weapon) g.fillText(x.weapon, 24, this.h - 30 - lines.length * 19);
    }

    // warnings (all views)
    const warns: string[] = [];
    if (ac.damage.crashed) warns.push(ac.damage.crashReason.toUpperCase());
    else {
      if (ac.coeffs.stallFactor > 0.3 && !ac.onGround) warns.push('STALL');
      const sink = -ac.verticalSpeed;
      if (!ac.onGround && sink > 5 && (ac.agl - 2) / sink < 6) warns.push('PULL UP');
      if (!ac.onGround && ac.gearPos < 0.5 && ac.agl < 300 && ac.tas < 110 && sink > 1) warns.push('GEAR');
      if (ac.fuel < 500) warns.push('FUEL LOW');
      if (ac.nz > 9.2) warns.push('OVER G');
      if (ac.engine.state === 'flameout') warns.push('ENGINE');
      if (ac.damage.airframe > 0.3) warns.push('DAMAGE');
    }
    if (warns.length) {
      g.textAlign = 'center'; g.font = '700 22px Consolas, monospace';
      g.fillStyle = Math.floor(performance.now() / 350) % 2 ? '#ff5d4d' : '#ffb23e';
      g.shadowColor = 'rgba(255,80,60,0.6)';
      warns.forEach((w, i) => g.fillText(w, this.w / 2, this.h * 0.24 + i * 28));
    }
    // mission message / timer / score
    g.shadowBlur = 0; g.fillStyle = '#e8edf2'; g.textAlign = 'center'; g.font = '500 16px Inter, system-ui, sans-serif';
    if (x.message && (x.messageTime ?? 1) > 0) {
      const tw = g.measureText(x.message).width + 32;
      g.fillStyle = 'rgba(8,12,18,0.6)'; g.fillRect(this.w / 2 - tw / 2, 18, tw, 34);
      g.fillStyle = '#e8edf2'; g.fillText(x.message, this.w / 2, 36);
    }
    g.textAlign = 'right'; g.font = '600 14px Consolas, monospace';
    const tr: string[] = [];
    if (x.objective) {
      g.font = '500 14px Inter, system-ui, sans-serif'; g.textAlign = 'center';
      const ow = g.measureText(x.objective).width + 28;
      g.fillStyle = 'rgba(8,12,18,0.5)'; g.fillRect(this.w / 2 - ow / 2, 58, ow, 26);
      g.fillStyle = '#ffd27a'; g.fillText(x.objective, this.w / 2, 76);
      g.font = '500 16px Inter, system-ui, sans-serif';
    }
    if (x.timer) tr.push(x.timer);
    if (x.score) tr.push(x.score);
    if (x.paused) tr.push('PAUSED');
    if (x.timeScale && x.timeScale !== 1) tr.push(`TIME ×${x.timeScale}`);
    if (x.replay) tr.push('● REPLAY');
    g.textAlign = 'right';
    tr.forEach((s, i) => { g.fillStyle = 'rgba(8,12,18,0.5)'; g.fillRect(this.w - 200, 14 + i * 24, 186, 22); g.fillStyle = '#e8edf2'; g.fillText(s, this.w - 22, 25 + i * 24); });
  }

  private drawTargets(cam: PerspectiveCamera, targets?: HudTarget[]): void {
    if (!targets) return;
    const g = this.g;
    g.font = '600 12px Consolas, monospace'; g.textAlign = 'center';
    for (const t of targets) {
      const p = this.project(cam, t.pos);
      const fwd = new Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      if (!p.ok || t.pos.clone().sub(cam.position).dot(fwd) < 0) continue;
      const s = t.locked ? 16 : 11;
      g.strokeStyle = t.friendly ? '#7fd1ff' : t.locked ? '#ff6a4d' : this.color;
      g.fillStyle = g.strokeStyle;
      if (t.locked) { g.beginPath(); g.moveTo(p.x, p.y - s); g.lineTo(p.x + s, p.y); g.lineTo(p.x, p.y + s); g.lineTo(p.x - s, p.y); g.closePath(); g.stroke(); }
      g.strokeRect(p.x - s, p.y - s, s * 2, s * 2);
      g.fillText(`${t.label} ${(t.dist / 1852).toFixed(1)}`, p.x, p.y + s + 10);
    }
    g.strokeStyle = this.color; g.fillStyle = this.color;
  }
}
