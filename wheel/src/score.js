// Everything the scroll position sets, on one scale: p runs 0 to 1, forwards and back.
import { ease } from './circuit.js';
export function track(keys) { // monotone cubic: no overshoot, holds stay still
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k.slice(1)), n = xs.length, D = ys[0].length, h = xs.slice(1).map((x, i) => x - xs[i]), m = ys.map(() => new Array(D).fill(0));
  for (let d = 0; d < D; d++) { const g = h.map((q, i) => (ys[i + 1][d] - ys[i][d]) / q); for (let i = 1; i < n - 1; i++) if (g[i - 1] * g[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i][d] = (a + b) / (a / g[i - 1] + b / g[i]); } }
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const t = (x - xs[i]) / h[i], a = t * t, b = a * t;
    return ys[i].map((y, d) => (2 * b - 3 * a + 1) * y + (b - 2 * a + t) * h[i] * m[i][d] + (3 * a - 2 * b) * ys[i + 1][d] + (b - a) * h[i] * m[i + 1][d]); };
}
// Camera: position, look-at, focus point (cm), half-width of view (tangent), lens radius (cm)
export const LANDSCAPE = [
  [0,   -12, 13, 49,       -8.5, 4.4, -8,     1, 2, 1,      .50, .20],
  [.12, -15, 16.5, 40,     -6, 3.6, -8,       0, 1, 0,      .46, .24],
  [.31, -34, 24, 27,       -4, 0, -1,         -9, 1, -2,    .40, .24],
  [.45, -26, 22, 17.5,     -1.4, -.8, -2,     -4, 0, -3,    .46, .20],
  [.52, -21.5, 13.5, 12.5, -5.4, -.4, -3,     -8.5, 0, -3,  .40, .16],
  [.61, -16, 16, 11.5,     -3.0, -1.6, -3,    -1, .4, -3,   .42, .13],
  [.67, -10, 17.5, 11.5,   -1.2, .4, -4,      3, 3, -3,     .47, .11],
  [.725, -7, 18, 15,       -1.5, 3.4, -18,    1, 8, -40,    .74, .045],
  [.86, -3, 17, 46,        -.5, 5.4, -14,     0, 3, -1,     .50, .18],
  [1,    0, 16.5, 50,       0, 5.4, -16,      0, 3, -1,     .52, .16]];
export const PORTRAIT = [
  [0,   -7, 17, 58,        -1.2, 11.2, -10,   1, 2, 1,      .275, .20],
  [.12, -13, 18, 54,       -1.5, 7, -8,       0, 1, 0,      .27, .24],
  [.31, -38, 28, 32,       -6, 1, -1,         -9, 1, -2,    .24, .24],
  [.45, -27, 28, 21,       -2.6, -3.0, -2,    -4, 0, -3,    .245, .20],
  [.52, -22.5, 15.5, 13.5, -7.2, -2.2, -3,    -8.5, 0, -3,  .27, .16],
  [.61, -17, 21, 13,       -2.4, -2.8, -3,    -1, .4, -3,   .28, .13],
  [.67, -10, 21, 13,       1.0, -1.4, -4,     3, 3, -3,     .31, .11],
  [.725, -5, 21, 18,       1.2, 2.0, -18,     1, 8, -40,    .40, .045],
  [.86, -2, 19, 58,         0, 10.6, -14,     0, 3, -1,     .285, .18],
  [1,    0, 18.5, 61,       0, 10.6, -16,     0, 3, -1,     .285, .16]];
export const lift = (p) => 17 * ease(.29, .43, p) * (1 - ease(.755, .835, p));
export const press = (p) => ease(.495, .54, p) * (1 - ease(.755, .80, p));
export const closed = (p) => p > .523;                       // the switch makes contact here
export const paddleRun = (p) => ease(.523, .585, p);
export const usbRun = (p) => ease(.615, .675, p);
export const level = (p) => 1 - ease(.75, .79, p);
export const ARRIVE = .715;                                   // the PC has it
export const clock = (p) => Math.min(1, Math.max(0, (p - .523) / (ARRIVE - .523)));
export const approach = (p) => ease(.05, .33, p), leave = (p) => ease(.78, .955, p), go = (p) => ease(.90, .97, p), hero = (p) => 1 - ease(.03, .10, p);
// Cutting in from the bicycle: from the virtual mirror to the cockpit, then out to the first camera while the corner opens.
export const TURN_IN = 17, OPENS = 132;                       // metres after SHIFT: at the cut, and once settled
export const settle = (e) => ease(.43,1,e), roll = (e) => 1 - (1 - e) ** 2, free = (e) => ease(.55, 1, e);
// Cutting out through the speed: down the road to 99 km/h, and into its digits.
export const LAST = 13;                                       // metres of acceleration, from the slowest point to 99
export const reach = (e) => ease(0, .55, e), pull = (e) => ease(.42, .92, e), dive = (e) => ease(0, .94, e), square = (e) => ease(0, .6, e), alone = (e) => ease(.30, .66, e), take = (e) => ease(.80, .94, e);
export const EXIT = 64;                                      // metres driven through the corner on the way out
