// The whole piece on one scale: s = score position. Everything is a function of s, forwards and back.
export const START = 1.4, END = 11;

// Smooth monotone interpolation (PCHIP): no overshoot, holds stay still, no stop-and-go at keys.
export function track(keys) {
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k.slice(1)), n = xs.length, dims = ys[0].length;
  const h = xs.slice(1).map((x, i) => x - xs[i]), m = ys.map(() => new Array(dims).fill(0));
  for (let d = 0; d < dims; d++) {
    const g = h.map((q, i) => (ys[i + 1][d] - ys[i][d]) / q);
    for (let i = 1; i < n - 1; i++) if (g[i - 1] * g[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i][d] = (a + b) / (a / g[i - 1] + b / g[i]); }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return ys[i].map((y, d) => (2 * t3 - 3 * t2 + 1) * y + (t3 - 2 * t2 + t) * h[i] * m[i][d] + (3 * t2 - 2 * t3) * ys[i + 1][d] + (t3 - t2) * h[i] * m[i + 1][d]);
  };
}

// The meter's value, in tenths. 99999.5 is every drum halfway between digits.
export const VALUE = [[START, 99998.90], [2.7, 99999.5], [8.75, 99999.5], [9.7, 100000.4], [10.8, 100003]];

// Two clean observations either side of it (09998 and 10000), each with its own glare.
export const BEFORE = { tenths: 99984, light: [-8.6, .8] };
export const AFTER = { tenths: 100006, light: [7.2, -.6] };

// Where the lamp is: x, y for landscape, then portrait.
export const LIGHT = [[0, -4.9, .4, -2.6, .4], [1.2, -4.5, .8, -3, .8], [2.6, -5.5, .5, -4, .5], [3.0, -5.0, .3, -3, .3], [4.3, 3.4, 0, 2.2, 0], [5.6, 4.4, .2, 3.4, .2], [6.6, 1.6, 0, 1.6, 0], [8.8, .4, 0, .4, 0], [10.2, -15, 3, -15, 3], [11, -17.3, 6.5, -17.6, 6.5]];

// Light flagged off the bottom of the frame so the words sit in shadow: strength, height, how far to the left.
export const FLAG = [[START,.992,.44,.8], [2.9, .992, .40, .75], [4.4, .992, .40, .75], [5.0, .997, .46, .5], [5.9, .997, .46, .5], [6.2, 0, .3, 0], [9.6, 0, .3, 0], [10.4, .9, .3, .7]];

// Camera: position, look-at, focus point, half-width of view, lens radius, roll.
export const LANDSCAPE = [
  [START, .8, -.85, 4.9, .55, -.20, 1.5, .52, .08, 1.68, .39, .06, 0],
  [3.1, .32, -.36, 5.8, .18, -.22, 1.6, .16, 0, 1.68, .46, .045, 0],
  [5.5,  0, 0, 8.6,         0, 0, 1.7,          0, 0, 1.68,      .485, .012, 0],
  [8.85, 0, 0, 8.6,         0, 0, 1.7,          0, 0, 1.68,      .485, .012, 0],
  [11,   17.2, 3.3, 18.2,   1.3, -1.75, 5.9,      1, 0, 4,       .485, .07, 0],
];
export const PORTRAIT = [
  [START, 1.55, -.68, 5, 1.35, -.23, 1.5, 1.35, 0, 1.68, .23, .055, 0],
  [3.1, .72, -.25, 6.2, .8, -.2, 1.6, .8, 0, 1.68, .38, .045, 0],
  [5.5,  0, 0, 8.6,         0, 0, 1.7,          0, 0, 1.68,      .455, .012, 0],
  [8.85, 0, 0, 8.6,         0, 0, 1.7,          0, 0, 1.68,      .455, .012, 0],
  [11,   20.5, 4.2, 23,       .7, -2.2, 5.2,       1, 0, 4,       .275, .07, 0],
];
