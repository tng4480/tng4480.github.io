// The whole chapter on one scale: s = screens scrolled, 0 to END.
export const END = 3;
export function track(keys) { // smooth monotone interpolation: no overshoot, no stop-and-go
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k.slice(1)), n = xs.length, dims = ys[0].length, h = xs.slice(1).map((x, i) => x - xs[i]), m = ys.map(() => new Array(dims).fill(0));
  for (let d = 0; d < dims; d++) { const g = h.map((q, i) => (ys[i + 1][d] - ys[i][d]) / q); for (let i = 1; i < n - 1; i++) if (g[i - 1] * g[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i][d] = (a + b) / (a / g[i - 1] + b / g[i]); } }
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t; return ys[i].map((y, d) => (2 * t3 - 3 * t2 + 1) * y + (t3 - 2 * t2 + t) * h[i] * m[i][d] + (3 * t2 - 2 * t3) * ys[i + 1][d] + (t3 - t2) * h[i] * m[i + 1][d]); };
}
// centimetres driven, and how far the line is pulled aside
export const DIST = [[0, 0], [.18, 1.5], [.8, 6], [1.5, 34], [3, 88]];
export const BEND = [[0, 0], [.12, 0], [.75, 6.8], [3, 6.8]];
export const EXPO = [[0, 1.12], [.8, 1], [3, 1]];
// Camera: position, look-at, how much it travels with the robot (1..0), half-width of view, lens radius, shadow radius, focus point.
export const LAND = [
  [0,    -11, 2.7, 20.5,    -2.6, 5.3, 0,    1, .50, .24, 34,   .4, 1.2, 0],
  [.75,  -19, 16, 26,       -2.5, 1, 1,      1, .50, .32, 38,   1, 1, 0],
  [1.5,  -24, 27, 42,       -4, 1, 0,        1, .50, .32, 60,   0, 1, 0],
  [2.1,  -74, 66, 104,      14, 4, -8,       .3, .50, .3, 150,  4, 2, 0],
  [3,    -176, 112, 176,    74, -8, 30,      0, .48, .3, 290,   60, 0, 20],
];
export const PORT = [
  [0,    -13, 3.2, 27,      1.9, 9.6, -2,     1, .30, .26, 34,   .4, 1.2, 0],
  [.75,  -20, 23, 33,       0, 3.5, 1,       1, .29, .32, 40,   1, 1, 0],
  [1.5,  -24, 40, 52,       -1, 4, 0,        1, .29, .32, 64,   0, 1, 0],
  [2.1,  -74, 84, 120,      4, 12, -8,       .4, .29, .3, 160,  4, 2, 0],
  [3,    -196, 150, 190,    60, -2, 18,       0, .29, .3, 290,   60, 0, 20],
];
