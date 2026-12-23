// The lap: one 120-degree sector repeated three times, so it closes exactly and the same corner comes round again.
// Plain arithmetic, no graphics: used by the drive, the sim picture and the tests.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const KINK = 0.42;                                       // radians, to the left
const RIGHT = 2 * Math.PI / 3 + KINK;                    // so each sector nets 120 degrees right
export const HALF_ROAD = 6;                              // metres from the centre line to the white line
const R = 36, ramp = 26;
const cornerLen = RIGHT * R + ramp, kinkR = 95, kinkLen = KINK * kinkR + ramp;
export const SECTOR = 150 + kinkLen + 85 + cornerLen + 40;
export const LAP = SECTOR * 3;
const kinkAt = 150, cornerAt = 150 + kinkLen + 85;
export const APEX = cornerAt + cornerLen * 0.5;          // metres into a sector
const trap = (s, a, len) => clamp(Math.min(s - a, a + len - s) / ramp); // linear ramps: a clothoid in and out
const wrap = (s, L) => ((s % L) + L) % L;
// curvature of the road, positive to the right
export const kappa = (s) => { const q = wrap(s, SECTOR); return trap(q, cornerAt, cornerLen) / R - trap(q, kinkAt, kinkLen) / kinkR; };

const DS = 0.5, N = Math.round(LAP / DS), step = LAP / N;
const X = new Float64Array(N + 1), Z = new Float64Array(N + 1), H = new Float64Array(N + 1);
for (let i = 0; i < N; i++) {                            // heading 0 looks down -z, right is +x
  const k = kappa((i + .5) * step), h = H[i] + k * step / 2; H[i + 1] = H[i] + k * step;
  X[i + 1] = X[i] + Math.sin(h) * step; Z[i + 1] = Z[i] - Math.cos(h) * step;
}
export const closure = [X[N], Z[N], H[N]];
export function centre(s) {
  const lap = Math.floor(s / LAP), f = (s - lap * LAP) / step, i = Math.min(N - 1, Math.floor(f)), t = f - i;
  return { x: mix(X[i], X[i + 1], t), z: mix(Z[i], Z[i + 1], t), h: mix(H[i], H[i + 1], t) + lap * 2 * Math.PI };
}
export function at(s, off, y = 0) { const c = centre(s); return [c.x + Math.cos(c.h) * off, y, c.z + Math.sin(c.h) * off]; }

// The line: out, in, out. Metres right of centre.
const LINE = [[-60, -1.5], [kinkAt - 30, 2.5], [kinkAt + kinkLen / 2, -4.1], [cornerAt - 42, -4.0], [cornerAt - 8, -4.3], [APEX, 4.9], [APEX + 58, -4.3], [APEX + 100, -3]];
export function line(s) {
  let q = wrap(s, SECTOR); if (q > LINE.at(-1)[0] ) q = Math.min(q, SECTOR);
  const keys = [...LINE.map(([a, b]) => [a, b]), [SECTOR + kinkAt - 30, 2.5]]; keys[0] = [APEX + 58 - SECTOR, -4.3];
  let i = 0; while (i < keys.length - 2 && q > keys[i + 1][0]) i++;
  const [a, x] = keys[i], [b, y] = keys[i + 1]; return mix(x, y, ease(a, b, q));
}
// Curvature the car actually drives, smoothed the way hands would.
export function driven(s) {
  let k = 0, w = 0; for (let d = -12; d <= 12; d += 4) { const g = 1 - Math.abs(d) / 16, h = 6; k += g * (kappa(s + d) * (1 / (1 - kappa(s + d) * line(s + d))) + (line(s + d + h) - 2 * line(s + d) + line(s + d - h)) / (h * h)); w += g; } return k / w;
}
// Speed that a GT3 car could carry there: a grip limit, then braking and traction limits, repeated round the lap.
const VN = Math.round(SECTOR), V = new Float64Array(VN), dv = SECTOR / VN;
for (let i = 0; i < VN; i++) V[i] = Math.min(62, Math.sqrt(17 / Math.max(1e-4, Math.abs(driven(i * dv)))));
for (let pass = 0; pass < 2; pass++) {
  for (let i = VN * 2 - 1; i >= 0; i--) V[i % VN] = Math.min(V[i % VN], Math.sqrt(V[(i + 1) % VN] ** 2 + 2 * 15 * dv));
  for (let i = 1; i <= VN * 2; i++) V[i % VN] = Math.min(V[i % VN], Math.sqrt(V[(i - 1) % VN] ** 2 + 2 * 7 * dv));
}
export function speed(s) { const f = wrap(s, SECTOR) / dv, i = Math.floor(f); return mix(V[i % VN], V[(i + 1) % VN], f - i); }
// Where the car next accelerates through a speed (m/s), at least `room` metres on.
export const reaches = (v, s, room = 15) => { for (let q = s + room; q < s + room + SECTOR + 1; q += .5) { const a = speed(q), b = speed(q + .5); if (a < v && b >= v) return q + .5 * (v - a) / (b - a); } return s; };
export const RATIO = 13, BASE = 2.7;                     // steering ratio and wheelbase, typical of a GT car
export const wheelAngle = (k) => RATIO * Math.atan(BASE * k);

// The moment the page stops at: the last downshift, just as the car turns in.
export const SHIFT = cornerAt - 3;
export const gearAt = (s) => { const q = wrap(s, SECTOR), v = speed(s) * 3.6; if (q < SHIFT && q > SHIFT - 24) return 3; if (q >= SHIFT && q < APEX + 26) return 2; return v < 128 ? 3 : v < 165 ? 4 : v < 200 ? 5 : 6; };
export const nextShift = (s, room = 35) => { let n = Math.floor(s / SECTOR); while (n * SECTOR + SHIFT < s + room) n++; return n * SECTOR + SHIFT; };
