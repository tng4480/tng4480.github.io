// A foam aeroplane that wants to fly. You ask for a bank and a climb; it rolls and pitches to them quickly, turns by
// banking, and goes back to level when you let go. It also looks a second ahead and lifts itself over what it can.
// Map axes: x east, z south, y up. Heading 0 is north, positive to the right. Positive bank is right wing down.
const { sin, cos, tan, exp, min, max, abs, PI, atan2, sign, pow } = Math, clamp = (x, a, b) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = a => a - 2 * PI * Math.round(a / (2 * PI)), G = 9.81;
export const START = { x: 40, y: 66, z: -640, psi: PI - .13 }, SLOW = 17, FAST = 60, CENTRE = { x0: -1800, x1: 1800, z0: -1800, z1: 1800 };
export function createFlight(world) {
  const f = { x: 0, y: 0, z: 0, V: 32, psi: 0, bank: 0, pitch: 0, p: 0, r: 0, turn: 0, ail: 0, elev: 0, sx: 0, sy: 0, sw: 0, roll: 0, rolling: 0, rollDir: 1, lift: 0, bump: 0, t: 0, crashed: false, clear: 99 }, trail = []; let mark = 0;
  const land = (x, z) => max(0, world.land.at(x, z)), solid = (x, z) => max(land(x, z), world.top.at(x, z));
  f.reset = (s = START) => { Object.assign(f, { V: 33, bank: 0, pitch: 0, p: 0, r: 0, turn: 0, ail: 0, elev: 0, sx: 0, sy: 0, sw: 0, roll: 0, rolling: 0, lift: 0, bump: 0, crashed: false }, s); mark = 0; trail.length = 0; };
  f.spin = d => { if (!f.rolling) { f.rolling = 1e-4; f.rollDir = d; } }; // a full aileron roll
  f.recover = () => { const b = trail[max(0, trail.length - 26)] || START; let h = 0; for (let i = 0; i < 24; i++) h = max(h, solid(b.x + sin(b.psi) * i * 5, b.z - cos(b.psi) * i * 5)); f.reset({ x: b.x, y: max(b.y, h + 14), z: b.z, psi: b.psi, V: 30 }); };
  /** input: x and y -1..1 (right, up), yaw -1..1, power 0..1 */
  f.step = (dt, i) => {
    if (f.crashed) return; f.t += dt; const e = k => 1 - exp(-dt * k); f.sx += (i.x - f.sx) * e(13); f.sy += (i.y - f.sy) * e(12); f.sw += (i.yaw - f.sw) * e(8);
    let bank = sign(f.sx) * pow(abs(f.sx), 1.2) * 1.08, climb = f.sy * (f.sy > 0 ? .66 : .74);
    const { x0, x1, z0, z1 } = world.bounds || CENTRE, edge = smooth(110 + f.V * 4, f.V * 3 - 80, min(f.x - x0, x1 - f.x, f.z - z0, z1 - f.z)); // the map runs out: come about, and head back in from this edge
    if (edge > 0) { const home = wrap(atan2(clamp(f.x, x0 + 1200, x1 - 1200) - f.x, f.z - clamp(f.z, z0 + 1200, z1 - 1200)) - f.psi); bank = bank * (1 - edge) + clamp(home * 1.6, -.95, .95) * edge; }
    climb = min(climb, .7 * (1 - smooth(300, 400, f.y)) - .12 * smooth(380, 440, f.y));
    // look ahead along the way it is going
    let want = 0; { let h = f.psi, X = f.x, Z = f.z; const n = 9, s = .13; for (let k = 1; k <= n; k++) { h += f.turn * s; X += sin(h) * f.V * s; Z -= cos(h) * f.V * s; const over = solid(X, Z) + 2.2 - (f.y + sin(f.pitch) * f.V * s * k); if (over > 0) want = max(want, over / (f.V * s * k)); } } f.lift += (clamp(want * 1.5, 0, .85) - f.lift) * e(want > f.lift ? 16 : 5); climb = max(climb, f.lift > .02 ? f.lift : -9);
    f.p += (62 * (bank - f.bank) - 14 * f.p) * dt; f.bank += f.p * dt; f.r += (46 * (climb - f.pitch) - 12.5 * f.r) * dt; f.pitch += f.r * dt;
    const goal = SLOW + (FAST - SLOW) * i.power; f.V += ((goal - f.V) * (goal > f.V ? .85 : .6) - G * .8 * sin(f.pitch)) * dt; f.V = clamp(f.V, 14, 76);
    f.turn = 1.8 * G * tan(clamp(f.bank, -1.2, 1.2)) / (f.V * .75 + 8) + f.sw * .62; f.psi += f.turn * dt;
    f.x += sin(f.psi) * cos(f.pitch) * f.V * dt; f.z -= cos(f.psi) * cos(f.pitch) * f.V * dt; f.y += sin(f.pitch) * f.V * dt;
    if (f.rolling) { f.rolling += dt / .82; if (f.rolling >= 1) f.rolling = f.roll = 0; else { const u = f.rolling; f.roll = f.rollDir * 2 * PI * (u * u * (3 - 2 * u)); } }
    const g = land(f.x, f.z), t = world.top.at(f.x, f.z), T = max(g, t); f.clear = f.y - T; f.bump *= exp(-dt * 6);
    if (t > g && f.y < t - .2) { if (t - f.y > 3.2) { f.crashed = true; return; } f.y = t; f.pitch = max(f.pitch, .16); f.r = max(0, f.r); f.V *= 1 - .8 * dt; f.bump = 1; }
    if (f.y < g + .45) { f.y = g + .45; f.pitch = max(f.pitch, .05); f.r = max(0, f.r); f.V *= 1 - .5 * dt; f.bump = max(f.bump, .5); }
    const gust = .05 * sin(f.t * 1.9) * sin(f.t * .63 + 1) + .03 * sin(f.t * 4.3); f.ail += (clamp((bank - f.bank) * .55 + gust + (f.rolling ? f.rollDir * .4 : 0), -.42, .42) - f.ail) * e(24); f.elev += (clamp((climb - f.pitch) * .5 + .05 + abs(f.bank) * .1, -.3, .34) - f.elev) * e(18);
    // Preserve the fractional step so a rewind covers the same time on different displays.
    mark += dt; if (mark >= .1 - 1e-9) { mark -= .1; trail.push({ x: f.x, y: f.y, z: f.z, psi: f.psi }); if (trail.length > 60) trail.shift(); }
  };
  f.reset(); return f;
}
