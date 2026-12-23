// The whole chapter on one scale: s = screens scrolled, 0 to 4. Everything is a function of s, forwards and back.
export const END = 4, CUT = 2.86;

export function track(keys, moving = 0) { // smooth monotone interpolation: no overshoot, holds stay still
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k.slice(1)), n = xs.length, dims = ys[0].length;
  const h = xs.slice(1).map((x, i) => x - xs[i]), m = ys.map(() => new Array(dims).fill(0));
  for (let d = 0; d < dims; d++) { const g = h.map((q, i) => (ys[i + 1][d] - ys[i][d]) / q);
    for (let i = 1; i < n - 1; i++) if (g[i - 1] * g[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i][d] = (a + b) / (a / g[i - 1] + b / g[i]); } }
  if (moving) m[0] = h[0] && ys[1].map((y, d) => (y - ys[0][d]) / h[0]); // already under way at the first key
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return ys[i].map((y, d) => (2 * t3 - 3 * t2 + 1) * y + (t3 - 2 * t2 + t) * h[i] * m[i][d] + (3 * t2 - 2 * t3) * ys[i + 1][d] + (t3 - t2) * h[i] * m[i + 1][d]); };
}

// Camera: position, look-at, focus point, half-width of view at distance 1, lens radius, roll.
export const LANDSCAPE = [
  [0,    17.5, 4.2, 13.5,   .2, 6.0, 2.2,      4.6, 3, 1.2,       .40, .22, 0],
  [.7,   11, 9.5, 19,       1.0, 4.0, 4,       2, 3, 5,         .42, .20, 0],
  [1.35, -3.8, 19.5, 19.2,  -3.8, .7, 8.9,       0, 1.6, 9,       .54, .16, 0],
  [2.35, -3.8, 19.2, 18.9,  -3.8, .7, 8.8,       0, 1.6, 9,       .54, .16, 0],
  [2.62, -2.5, 8, 10.5,     -2.55, 2.1, 6.6,   -2.55, 2.1, 6.55,   .46, .10, 0],
  [2.86, -2.5, 2.86, 6.86,  -2.5, 2.42, 6.53,  -2.5, 2.42, 6.53,  .46, .004, 0],
];
export const PORTRAIT = [
  [0,    16.5, 5.2, 16.5,   1.4, 9.1, .6,     4.6, 3, 1.2,       .25, .20, 0],
  [.7,   9, 11.5, 22,       1.0, 4.0, 5,       2, 3, 5,        .26, .20, 0],
  [1.35, 0, 27, 25.6,         0, -.8, 13.7,         0, 1.6, 9,       .245, .16, 0],
  [2.35, 0, 26.8, 25.4,     0, -.8, 13.7,         0, 1.6, 9,       .245, .16, 0],
  [2.62, -2.5, 8, 10.5,     -2.55, 2.1, 6.6,   -2.55, 2.1, 6.55,   .30, .10, 0],
  [2.86, -2.5, 2.8, 6.8,    -2.5, 2.42, 6.53,  -2.5, 2.42, 6.53,  .26, .004, 0],
];
// Coming out of one red stripe: distance from the panel (log), how far we have drifted to the final framing, height above it.
export const OUT = [[2.86, Math.log(.0085)], [3.02, Math.log(.09)], [3.2, Math.log(2.4)], [3.42, Math.log(46)], [3.6, Math.log(84)], [4, Math.log(92)]];
// Words sit in shade or haze: direction x, y, reach, strength, then colour, then the corner it grows from.
export const VEIL = [
  [0,    1, -.9, .52, .5,   .80, .80, .78,   0, 1],
  [.6,   1, -.9, .5, .0,    .80, .80, .78,   0, 1],
  [.61,  1, 0, .5, 0,       .010, .010, .011,   0, 0],
  [1.2,  1, 0, .50, .95,     .010, .010, .011,   0, 0],
  [2.4,  1, 0, .50, .95,     .010, .010, .011,   0, 0],
  [2.62, 1, 0, .5, 0,       .010, .010, .011,   0, 0],
  [3.4,  0, 1, .34, 0,       .010, .010, .011,   0, 0],
  [3.6,  0, 1, .34, .88,     .010, .010, .011,   0, 0],
  [4,    0, 1, .34, .88,     .010, .010, .011,   0, 0],
];
export const VEIL_P = [
  [0,    0, -1, .34, .5,    .80, .80, .78,   0, 1],
  [.6,   0, -1, .5, 0,      .80, .80, .78,   0, 1],
  [.61,  0, 1, .6, 0,       .010, .010, .011,   0, 0],
  [1.2,  0, 1, .50, .96,     .010, .010, .011,   0, 0],
  [2.4,  0, 1, .50, .96,     .010, .010, .011,   0, 0],
  [2.62, 0, 1, .6, 0,       .010, .010, .011,   0, 0],
  [3.4,  0, 1, .45, 0,       .010, .010, .011,   0, 0],
  [3.6,  0, 1, .45, .96,     .010, .010, .011,   0, 0],
  [4,    0, 1, .45, .96,     .010, .010, .011,   0, 0],
];
