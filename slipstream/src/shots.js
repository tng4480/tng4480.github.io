// One camera move, written as a handful of positions along the scroll. Angles in degrees:
// az 0 is directly behind, + is over the right wing. sx, sy slide the picture off centre
// (fractions of half the frame) to leave room for type. The second set is for portrait.
import { SERVO_AT } from './aircraft.js';
const D = Math.PI / 180, [SX, SY, SZ] = SERVO_AT;
const base = { att: 0, follow: .7, lean: .22, busy: 0, expo: 1, roll: 0, dim: 0, reg: 0, blur: 0 };
const servo = { tx: SX - .006, ty: SY, tz: SZ + .012, att: .93, busy: 1, auth: 1 }, bay = { tx: .0, ty: .088, tz: .052, att: .92, auth: 1 };
const wide = [
  { p: .00, az: 42.6, el: 12, d: 2.6, fov: 34, tx: .06, ty: 0, tz: .22, sx: .17, sy: -.19, alt: 54, auth: 1, follow: .5 },
  { p: .07, az: 42.6, el: 12, d: 2.6, fov: 34, tx: .06, ty: 0, tz: .22, sx: .17, sy: -.19, alt: 54, auth: 1, follow: .5 },
  { p: .23, az: 62, el: 27, d: .52, fov: 30, ...servo, sx: .24, sy: -.06, alt: 52, dim: .84, blur: .45 },
  { p: .34, az: 54, el: 36, d: .34, fov: 30, ...servo, sx: .28, sy: -.04, alt: 51, dim: .84, blur: .55 },
  { p: .47, az: 60, el: 46, d: .46, fov: 30, ...bay, sx: .26, sy: 0, alt: 51, busy: .6, dim: .9, blur: .55 },
  { p: .56, az: 46, el: 43, d: .38, fov: 30, ...bay, sx: .26, sy: 0, alt: 52, busy: .4, dim: .9, blur: .55 },
  { p: .68, az: 42, el: 17, d: 3.0, fov: 36, tx: 0, ty: 0, tz: .2, sx: .04, sy: -.24, alt: 55, auth: 0, follow: .8, lean: .25 },
  { p: .76, az: 36, el: 18, d: 4.8, fov: 40, tx: 0, ty: 0, tz: .2, sx: .04, sy: -.26, alt: 57, auth: 0, follow: .75, lean: .15 },
  { p: 1.0, az: 36, el: 18, d: 4.8, fov: 40, tx: 0, ty: 0, tz: .2, sx: .04, sy: -.26, alt: 57, auth: 0, follow: .75, lean: .15 },
];
const tallOver = [
  { d: 3.95, fov: 46, sx: .03, sy: -.20, az: 59.6, el: 13, dim: .5 }, { d: 3.95, fov: 46, sx: .03, sy: -.20, az: 59.6, el: 13 },
  { d: .66, fov: 38, sx: 0, sy: .16 }, { d: .46, fov: 38, sx: 0, sy: .16 },
  { d: .66, fov: 38, sx: 0, sy: .16, az: 34 }, { d: .58, fov: 38, sx: 0, sy: .16, az: 26 },
  { d: 4.5, fov: 44, sx: 0, sy: -.12 }, { d: 6.6, fov: 48, sx: 0, sy: -.12 }, { d: 6.6, fov: 48, sx: 0, sy: -.12 },
];
const tall = wide.map((k, i) => ({ ...k, ...tallOver[i] }));
const prep = a => a.map(k => { const o = { ...base, ...k, ld: Math.log(k.d) }; for (const n of ['az', 'el', 'roll']) o[n] *= D; return o; });
const sets = [prep(wide), prep(tall)], names = Object.keys(sets[0][0]).filter(n => n !== 'p' && n !== 'd');
// monotone cubic: eases through every key, never overshoots one
function slope(a, i, n) { if (i === 0 || i === a.length - 1) return 0; const h0 = a[i].p - a[i - 1].p, h1 = a[i + 1].p - a[i].p, d0 = (a[i][n] - a[i - 1][n]) / h0, d1 = (a[i + 1][n] - a[i][n]) / h1; if (d0 * d1 <= 0) return 0; const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d0 + w2 / d1); }
export const SHOTS = {
  start: 35,
  sample(p, aspect, out) {
    const mix = Math.min(1, Math.max(0, (1.15 - aspect) / .4)); let i;
    for (const n of names) { let v = [0, 0]; for (let s = 0; s < 2; s++) { const a = sets[s]; for (i = 0; i < a.length - 2 && p > a[i + 1].p; i++); const A = a[i], B = a[i + 1], h = B.p - A.p, t = (p - A.p) / h, t2 = t * t, t3 = t2 * t; v[s] = (2 * t3 - 3 * t2 + 1) * A[n] + (t3 - 2 * t2 + t) * h * slope(a, i, n) + (3 * t2 - 2 * t3) * B[n] + (t3 - t2) * h * slope(a, i + 1, n); } out[n] = v[0] + (v[1] - v[0]) * mix; }
    return out;
  },
};
