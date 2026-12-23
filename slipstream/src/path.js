// The one curve everything obeys. A sine-generated meander: heading is a sum of
// sines of arc length, which is how real rivers bend. The autopilot flies it
// (src/flight.js) down the valley of the Cam (src/river.js), at the pace set in src/main.js.
export const TILE = 2400;            // metres of forward progress before the curve repeats
const H = [[4, 0.98], [3, 0.2], [5, 0.16], [1, 0.1]]; // [bends per tile, heading amplitude, rad]

const N = 8192;
const heading = u => { let a = 0; for (const [k, w] of H) a += w * Math.sin(2 * Math.PI * k * u); return a; };
let c = 0; for (let i = 0; i < N; i++) c += Math.cos(heading((i + .5) / N));
export const LENGTH = TILE / (c / N);  // arc length of one tile

const X = new Float64Array(N + 1), Q = new Float64Array(N + 1);
for (let i = 0; i < N; i++) {
  const a = heading((i + .5) / N), d = LENGTH / N;
  X[i + 1] = X[i] + Math.sin(a) * d; Q[i + 1] = Q[i] + Math.cos(a) * d;
}
let mean = 0; for (let i = 0; i < N; i++) mean += X[i] / N;
for (let i = 0; i <= N; i++) X[i] -= mean;

/** Position at arc length s: x is lateral, q is forward progress, psi is heading (right positive), k is curvature. */
export function at(s, out = {}) {
  const laps = Math.floor(s / LENGTH), u = s / LENGTH - laps, f = u * N, i = Math.min(N - 1, Math.floor(f)), t = f - i;
  out.x = X[i] + (X[i + 1] - X[i]) * t;
  out.q = laps * TILE + Q[i] + (Q[i + 1] - Q[i]) * t;
  out.psi = heading(u);
  let k = 0; for (const [n, w] of H) k += w * 2 * Math.PI * n / LENGTH * Math.cos(2 * Math.PI * n * u);
  out.k = k; return out;
}
