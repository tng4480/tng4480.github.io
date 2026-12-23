// The loop itself. The controller sees only where the cyclist sits in the picture, never where they are on the path.
// Everything is measured in a frame that rides along at the cyclist's cruising speed; `ride` is that speed and how it is changing.
const { sin, cos, abs, min, max, atan2, hypot } = Math, clamp = (x, a, b) => min(b, max(a, x)), wrap = a => atan2(sin(a), cos(a));
export const HEIGHT = 1.74, CHEST = .95, FIELD = { x0: -1.15, x1: 1.15, z0: -.95, z1: .85 };
const AWAY = 3.05, YAW = 1.12, EYE_UP = HEIGHT - CHEST, WANT = EYE_UP / AWAY; // YAW: ahead of the rider and over the water, looking back
export class Flight {
  constructor() { this.rover = { x: 0, z: 0, vx: 0, vz: 0, lean: 0 }; this.quad = { x: .45 + sin(YAW) * AWAY, z: cos(YAW) * AWAY, vx: 0, vz: 0, yaw: YAW, yr: 0, pitch: .1, roll: 0 }; this.goal = { x: 0, z: 0 }; this.queue = []; this.seen = { u: 0, v: WANT }; this.wind = 0; this.ease = 0; }
  settle(t = 5) { for (let i = 0; i < t * 60; i++) this.step(1 / 60); }
  observe() { const { rover: r, quad: q } = this, dx = r.x + .45 - q.x, dz = r.z - q.z, f = -dx * sin(q.yaw) - dz * cos(q.yaw), s = dx * cos(q.yaw) - dz * sin(q.yaw), d = max(f, .3); return { u: s / d, v: EYE_UP / d }; } // image coordinates, levelled
  step(dt, wind = this.wind, brake = 0) { this.wind = wind;
    const { rover: r, quad: q, goal: g } = this;
    { const k = 7, c = 5.0, ax = clamp((g.x - r.x) * k - r.vx * c, -2.2, 2.2), az = clamp((g.z - r.z) * k - r.vz * c, -1.8, 1.8); r.vx += ax * dt; r.vz += az * dt; r.x += r.vx * dt; r.z += r.vz * dt; r.lean += (atan2(az, 9.81) - r.lean) * min(1, dt * 7); } // legs can only push so hard, and a bicycle leans to turn
    this.queue.push(this.observe()); this.seen = this.queue.length > 6 ? this.queue.shift() : this.queue[0]; const s = this.seen; // about a tenth of a second there and back
    q.yr += (clamp(-s.u * 2.6, -1.9, 1.9) - q.yr) * min(1, dt * 9); q.yaw = wrap(q.yaw + q.yr * dt);
    const fwd = clamp((EYE_UP / max(s.v, .06) - AWAY) * 1.5, -1.8, 1.8), slip = clamp(s.u * 1.1 - sin(q.yaw - YAW) * .9, -1.3, 1.3), S = sin(q.yaw), C = cos(q.yaw); let tx = -S * fwd + C * slip, tz = -C * fwd - S * slip; if (q.z < .7) tz = max(tz, (.7 - q.z) * 2);
    const ax = clamp((tx - q.vx) * 3.4, -3.4, 3.4), az = clamp((tz - q.vz) * 3.4, -3.4, 3.4); q.vx += ax * dt; q.vz += az * dt; q.x += q.vx * dt; q.z += q.vz * dt;
    const X = ax + brake + (q.vx + wind) * .35, Z = az + q.vz * .35, k = min(1, dt * 10); q.pitch += (-atan2(-S * X - C * Z, 9.81) - q.pitch) * k; q.roll += (-atan2(C * (ax + brake + q.vx * .35 + wind * .10) - S * Z, 9.81) - q.roll) * k;
  }
}
