// Choreography as a function of progress, 0..1. Lengths in metres. At the riverside the bench top is y = 0; on the ride everything is measured from the bike's back wheel.
const cl = x => Math.min(1, Math.max(0, x)); export const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }; export const mix = (a, b, t) => a + (b - a) * t;
export function track(keys) { const n = keys.length, m = keys[0].length - 1; return p => { let i = 0; while (i < n - 2 && p > keys[i + 1][0]) i++; const A = keys[i], B = keys[i + 1], h = B[0] - A[0], t = cl((p - A[0]) / h), out = []; for (let k = 1; k <= m; k++) { const s = j => j <= 0 || j >= n - 1 ? 0 : (() => { const a = (keys[j][k] - keys[j - 1][k]) / (keys[j][0] - keys[j - 1][0]), b = (keys[j + 1][k] - keys[j][k]) / (keys[j + 1][0] - keys[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); })(); const t2 = t * t, t3 = t2 * t; out.push((2 * t3 - 3 * t2 + 1) * A[k] + (t3 - 2 * t2 + t) * h * s(i) + (3 * t2 - 2 * t3) * B[k] + (t3 - t2) * h * s(i + 1)); } return out; }; }
export const BEAT = {
  up0: .355,                     // the ride's clock starts
  off: .25,        // props turn, then it leaves the pan
  eye0: .33, eye1: .394,        // into its camera
  pick0: .485, pick1: .53,       // the laptop picks the cyclist
  cut: .56, back: .64,           // the picture is the laptop's screen
  in0: .665, in1: .715,          // and back through it
  out: .79,                      // out of the quad to ride alongside
  hold0: .765, hold1: .875,      // the cyclist can be dragged
  stop: .865, parked: .945,      // brakes, then stands over the frame
  match: .955,                   // from here to 1: QBikes' opening frame, still
};
//            p     eye x,y,z            look x,y,z            half-height  focus  aperture
export const WIDE = track([
  [0,     .12, .285, .56,    -.055, .134, 0,   .270, .60, .0022],
  [.05,   .12, .285, .56,    -.055, .134, 0,   .270, .60, .0022],
  [.19,   .06, .235, .50,   -.050, .100, 0,   .235, .51, .002],
  [.25,  .06, .235, .50,   -.050, .108, 0,   .235, .51, .002],
  [.305,   .10, .33, .72,     -.04, .30, -.2,   .26, .80, .0045],
  [.37,   .12, .62, .42,     -.45, .50, -1.0,   .30, 1.2, .0035]]);
export const TALL = track([
  [0,     .13, .40, .84,    .014, .148, 0,   .405, .84, .003],
  [.05,   .13, .40, .84,    .014, .148, 0,   .405, .84, .003],
  [.19,   .06, .27, .70,    .0, .085, 0,   .36, .68, .0028],
  [.25,  .06, .27, .70,    .0, .093, 0,   .36, .68, .0028],
  [.305,   .10, .37, .92,     .0, .30, -.2,   .37, 1.0, .0055],
  [.37,   -.22, .62, .52,     -.62, .50, -1.0,   .40, 1.3, .004]]);
// Quad over the bench: x, y above pan, z, yaw, pitch, roll. It ends on its way over the path.
export const LIFT = track([[0, 0, 0, -.019, 2.56, 0, 0], [BEAT.off, 0, 0, -.019, 2.56, 0, 0], [.272, .004, .055, -.03, 2.50, -.02, .02], [.30, .0, .20, -.12, 1.9, .05, .05], [.33, -.24, .36, -.55, .55, -.13, .06], [.375, -.62, .395, -.52, -.15, -.02, 0], [.45, -.60, .43, -.95, -.18, -.10, .01]]);
export const LAPTOP = { x: -.60, z: .06, ry: .20 };
export const END_WIDE = { p: [-.46, .335, .70], l: [-.655, .150, -.02], h: .262, f: .70, a: .0022 }, END_TALL = { p: [-.44, .44, .86], l: [-.60, .135, -.02], h: .46, f: .88, a: .002 };

// Alongside, then down to the back wheel. Eye, look at, focus on, tan(half height), aperture. The last two rows are QBikes' first camera, to the digit.
const HW = [-.12, .64, .92, -.09, .600, 0, .03, .60, .03, .225, .0065], HT = [-.10, .70, 1.15, .03, .73, 0, .03, .60, .03, .38, .007];
export const SIDE_WIDE = track([
  [.79,   4.75, 1.60, 4.0,    1.75, 1.12, .2,   .5, 1.0, 0,   .30, .012],
  [.838,  3.5, .84, 7.9,    1.35, .98, 0,   .5, 1.0, 0,   .245, .016],
  [.870,  1.2, .84, 6.9,    .75, .90, 0,   .4, 1.0, 0,   .275, .014],
  [.905,  -.45, .84, 3.9,   .30, .80, 0,   .2, .8, 0,   .265, .012],
  [BEAT.match, ...HW], [1, ...HW]]);
export const SIDE_TALL = track([
  [.79,   5.4, 1.60, 4.1,    1.55, 1.18, .3,   .5, 1.0, 0,   .42, .012],
  [.838,  4.8, 1.05, 6.6,    1.33, 1.04, 0,   .5, 1.0, 0,   .47, .014],
  [.870,  1.4, .88, 7.0,    .65, 1.00, 0,   .4, 1.0, 0,   .35, .014],
  [.905,  -.35, .90, 4.2,   .30, .90, 0,   .2, .8, 0,   .40, .012],
  [BEAT.match, ...HT], [1, ...HT]]);
