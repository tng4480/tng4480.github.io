// The line, and the robot that follows it. Everything here is a pure function of (distance driven, how the line is bent).
import { R } from './robot.js';
import { clamp, ease } from './kit.js';
const PTS = [[40, -15], [25, 1], [9, 15], [-12, 24], [-34, 21.5], [-47, 5], [-42, -14], [-25, -25], [-2, -20], [21, -29.5], [40, -29]];
export const N = 640, WIDTH = 1.9;
export const base = new Float32Array(N * 2), normal = new Float32Array(N * 2); export let LEN = 0;
{ // resample a closed Catmull-Rom loop at equal spacing
  const P = [], n = PTS.length, c = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n; i++) for (let j = 0; j < 80; j++) { const q = [0, 1, 2, 3].map((k) => PTS[(i + k - 1 + n) % n]); P.push([c(...q.map((v) => v[0]), j / 80), c(...q.map((v) => v[1]), j / 80)]); } P.push(P[0]);
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); LEN = L.at(-1);
  let k = 0; for (let i = 0; i < N; i++) { const s = i / N * LEN; while (L[k + 1] < s) k++; const t = (s - L[k]) / (L[k + 1] - L[k]); base[i * 2] = P[k][0] + (P[k + 1][0] - P[k][0]) * t; base[i * 2 + 1] = P[k][1] + (P[k + 1][1] - P[k][1]) * t; }
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N, x = base[a * 2] - base[b * 2], z = base[a * 2 + 1] - base[b * 2 + 1], l = Math.hypot(x, z); normal[i * 2] = -z / l; normal[i * 2 + 1] = x / l; }
}
export const idx = (s) => ((s / LEN * N) % N + N) % N;
export const START = 17; // arc length at which the sensors begin
// how far a pull reaches along the line: nothing behind the axle, most of it just ahead of the sensors
export function reach(s, anchor) { let d = s - anchor; d -= Math.round(d / LEN) * LEN; return d < -8 || d > 36 ? 0 : d < 7 ? ease(-8, 7, d) : 1 - ease(7, 36, d); }
export function pull(field, anchor, amount, from = field) { for (let i = 0; i < N; i++) field[i] = clamp(from[i] + amount * reach(i / N * LEN, anchor), -8, 8); return field; }
export function pointAt(s, field, out = [0, 0]) { const f = idx(s), i = Math.floor(f), j = (i + 1) % N, t = f - i; for (let k = 0; k < 2; k++) out[k] = (base[i * 2 + k] + normal[i * 2 + k] * field[i]) * (1 - t) + (base[j * 2 + k] + normal[j * 2 + k] * field[j]) * t; return out; }

// Drive from the start to `dist`. The sensor bar tracks the line; the axle can only roll forwards or turn, never slide.
const a = [0, 0], b = [0, 0];
export function drive(dist, field, out = {}) {
  const run = 24, step = .5, n = Math.max(1, Math.ceil((dist + run) / step)), h = (dist + run) / n, L = R.reach;
  pointAt(START - run, field, a); pointAt(START - run + .5, field, b); let hx = b[0] - a[0], hz = b[1] - a[1], l = Math.hypot(hx, hz); hx /= l; hz /= l;
  let ax = a[0] - hx * L, az = a[1] - hz * L, yaw = Math.atan2(-hz, hx), wl = 0, wr = 0, turn = 0;
  for (let i = 1; i <= n; i++) {
    const s = START - run + i * h; pointAt(s, field, a);
    let dx = a[0] - ax, dz = a[1] - az, d = Math.hypot(dx, dz), y = Math.atan2(-dz, dx), dy = y - yaw; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI; yaw += dy;
    const f = d - L; hx = Math.cos(yaw); hz = -Math.sin(yaw); ax += hx * f; az += hz * f;
    wl += (f - dy * R.track / 2) / R.wheel; wr += (f + dy * R.track / 2) / R.wheel; turn += (dy / h - turn) * Math.min(1, h / 3);
  }
  // a proportional controller sits slightly to the outside of a corner; that error is what steers it
  const err = clamp(turn * 16, -1.15, 1.15), yy = yaw - err / L;
  return Object.assign(out, { x: ax, z: az, yaw: yy, wl, wr, err, sx: ax + Math.cos(yy) * L, sz: az - Math.sin(yy) * L });
}
// What each of the three sensors sees: distance from its spot to the middle of the line.
export function sense(pose, field, s) {
  const c = Math.cos(pose.yaw), n = Math.sin(pose.yaw), out = [];
  for (let k = -1; k <= 1; k++) { const x = pose.x + c * R.reach + n * k * R.pitch, z = pose.z - n * R.reach + c * k * R.pitch; let m = 99; for (let d = -9; d <= 9; d += .25) { pointAt(s + d, field, a); m = Math.min(m, Math.hypot(a[0] - x, a[1] - z)); } out.push(m); }
  return out;
}
