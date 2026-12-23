// Forward and inverse kinematics for the seven-axis arm. Plain arrays, no Three.js, so it can be tested in Node.
// Joint offsets are those of a Franka Panda, the arm used in the simulation. Base frame: z up, x forward.
const { cos, sin, PI } = Math;
export const TCP = .107 + .1034; // flange, then gripper
// [rotate about x, then translate x, y, z] before each joint's own rotation about z
const DH = [[0, 0, 0, .333], [-1, 0, 0, 0], [1, 0, -.316, 0], [1, .0825, 0, 0], [-1, -.0825, .384, 0], [1, 0, 0, 0], [1, .088, 0, 0]];
export const LIMITS = [[-2.85, 2.85], [-1.72, 1.72], [-2.85, 2.85], [-3.02, -.12], [-2.85, 2.85], [.02, 3.70], [-2.85, 2.85]];

// Frames are 12 numbers: columns x, y, z, then position.
export function fk(q, out = Array.from({ length: 7 }, () => new Float64Array(12))) {
  let X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], P = [0, 0, 0];
  for (let i = 0; i < 7; i++) {
    const [s, tx, ty, tz] = DH[i];
    P = P.map((p, k) => p + X[k] * tx + Y[k] * ty + Z[k] * tz);
    if (s) { const y = Y, z = Z; Y = z.map((v) => v * s); Z = y.map((v) => -v * s); }
    const c = cos(q[i]), n = sin(q[i]), x = X, y = Y; X = x.map((v, k) => v * c + y[k] * n); Y = y.map((v, k) => v * c - x[k] * n);
    const f = out[i]; for (let k = 0; k < 3; k++) { f[k] = X[k]; f[k + 3] = Y[k]; f[k + 6] = Z[k]; f[k + 9] = P[k]; }
  }
  return out;
}
export const tip = (f, l = TCP) => [0, 1, 2].map((k) => f[6][9 + k] + f[6][6 + k] * l);

// Tool pointing down with its x axis at `yaw`, then leaned by `tilt` about the horizontal axis at angle `lean`.
export function toolFrame(yaw, tilt = 0, lean = 0) {
  const ax = [cos(lean), sin(lean), 0], c = cos(tilt), s = sin(tilt);
  const rot = (v) => { const d = v[0] * ax[0] + v[1] * ax[1], x = [ax[1] * v[2], -ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]]; return v.map((a, i) => a * c + x[i] * s + ax[i] * d * (1 - c)); };
  return [rot([cos(yaw), sin(yaw), 0]), rot([sin(yaw), -cos(yaw), 0]), rot([0, 0, -1])];
}

function solve(A, b) { // symmetric positive definite, 6x6
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { const p = M[i][i]; for (let r = i + 1; r < n; r++) { const f = M[r][i] / p; if (f) for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } }
  const x = new Array(n); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let c = i + 1; c < n; c++) s -= M[i][c] * x[c]; x[i] = s / M[i][i]; } return x;
}
const F = Array.from({ length: 7 }, () => new Float64Array(12));
// Damped least squares. The spare seventh degree of freedom is spent drifting towards a relaxed posture `home`.
export function ik(pos, R, q0, home, { iterations = 40, damp = .004, relax = .12 } = {}) {
  let q = q0.slice();
  for (let n = 0; n < iterations; n++) {
    fk(q, F); const p = tip(F), e = [pos[0] - p[0], pos[1] - p[1], pos[2] - p[2], 0, 0, 0];
    for (let a = 0; a < 3; a++) { const r = [F[6][a * 3], F[6][a * 3 + 1], F[6][a * 3 + 2]], d = R[a]; e[3] += .5 * (r[1] * d[2] - r[2] * d[1]); e[4] += .5 * (r[2] * d[0] - r[0] * d[2]); e[5] += .5 * (r[0] * d[1] - r[1] * d[0]); }
    const J = F.map((f) => { const z = [f[6], f[7], f[8]], r = [p[0] - f[9], p[1] - f[10], p[2] - f[11]]; return [z[1] * r[2] - z[2] * r[1], z[2] * r[0] - z[0] * r[2], z[0] * r[1] - z[1] * r[0], ...z]; });
    const g = home.map((h, i) => (h - q[i]) * relax), A = [];
    for (let i = 0; i < 6; i++) { A.push([]); for (let k = 0; k < 6; k++) A[i][k] = J.reduce((s, c) => s + c[i] * c[k], i === k ? damp * damp : 0); }
    const y = solve(A, e.map((v, i) => v - J.reduce((s, c, k) => s + c[i] * g[k], 0)));
    q = q.map((v, i) => { const d = g[i] + J[i].reduce((s, c, k) => s + c * y[k], 0); return Math.max(LIMITS[i][0], Math.min(LIMITS[i][1], v + Math.max(-.3, Math.min(.3, d)))); });
  }
  return q;
}
export const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
