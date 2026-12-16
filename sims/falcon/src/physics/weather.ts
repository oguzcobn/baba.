/**
 * Wind field: mean wind with altitude profile, deterministic multi-octave gusts (functions of time
 * and position, so they are independent of the frame rate) and convective turbulence under storms.
 */
export interface WindSample { x: number; y: number; z: number; }

export class WindField {
  /** Mean wind direction the wind blows FROM, radians clockwise from north. */
  fromHeading = 0;
  /** Mean wind speed at 10 m AGL, m/s. */
  speed = 0;
  /** Turbulence intensity 0..1 */
  turbulence = 0;
  /** ISA temperature deviation, K */
  tempOffset = 0;

  sample(x: number, y: number, z: number, agl: number, t: number, out: WindSample): WindSample {
    // log profile near the ground, then increase with altitude up to the jet stream level
    const h = Math.max(agl, 0.5);
    const profile = h < 300 ? Math.log(h / 0.05) / Math.log(10 / 0.05) : 1.65 + Math.min(2.2, (y - 300) / 5000);
    const s = this.speed * profile;
    // blowing TO = from + 180°; north = -Z, east = +X
    const to = this.fromHeading + Math.PI;
    let wx = Math.sin(to) * s;
    let wz = -Math.cos(to) * s;
    let wy = 0;
    const T = this.turbulence;
    if (T > 0) {
      const lowAlt = 1 / (1 + Math.max(0, agl - 600) / 1500); // mechanical turbulence fades with height
      const amp = (1.2 + this.speed * 0.25) * T * (0.4 + 0.6 * lowAlt) + T * 3.5 * (this.turbulence > 0.6 ? 1 : 0);
      wx += amp * octave(x * 0.0021 + t * 0.31, z * 0.0017, t * 0.23);
      wz += amp * octave(z * 0.0019 - t * 0.27, x * 0.0023, t * 0.19 + 7.1);
      wy += amp * 0.7 * octave(x * 0.0031 + 3.3, z * 0.0029 + t * 0.35, t * 0.41 + 2.7);
    }
    out.x = wx; out.y = wy; out.z = wz;
    return out;
  }
}

function octave(a: number, b: number, c: number): number {
  return (
    Math.sin(a * 1.0 + Math.sin(b * 1.3 + c)) * 0.5 +
    Math.sin(a * 2.7 + b * 1.9 + c * 2.3) * 0.3 +
    Math.sin(a * 6.1 - b * 5.3 + c * 5.9) * 0.15 +
    Math.sin(a * 13.7 + b * 11.1 - c * 9.7) * 0.08
  );
}
