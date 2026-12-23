// A small, honest flight model. Whoever is in charge asks for a bank angle; a roll loop
// turns that into aileron; aileron makes roll rate; bank makes the turn. The ailerons you
// see are the ones doing the work.
import { at } from './path.js';
const G = 9.81, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), atan = Math.atan, tan = Math.tan;
export const V = 25;
export function createFlight(s0) {
  const f = { s: s0, off: 0, vo: 0, bank: 0, p: 0, ail: 0, elev: 0, pitch: 0, x: 0, q: 0, psi: 0, stick: 0, climb: 0, t: 0 }, P = {}, A = {};
  const pathBank = k => atan(V * V * k / G);
  at(s0, P); f.bank = pathBank(P.k); f.psi = P.psi; f.x = P.x; f.q = P.q; f.pitch = .06; f.elev = .08;
  /** stick: -1..1 from the visitor. auth: how much of the aircraft is theirs, 1..0. busy: extra gust work for the close-up. */
  f.step = (dt, stick, pull, auth, busy, calm) => {
    f.t += dt; f.stick += (stick - f.stick) * (1 - Math.exp(-dt * 9));
    at(f.s, P); at(f.s + V * .30, A);
    const auto = clamp((-.55 * f.off - 1.25 * f.vo) / G, -.45, .45);           // autopilot: close the cross-track error
    let cmd = atan(tan(pathBank(A.k)) * (1 - .30 * auth * Math.abs(f.stick)) + auto * (1 - auth)) + f.stick * auth * .60;
    cmd = clamp(cmd, -.86, .86);
    const g = calm ? 0 : 1, T = f.t, gust = g * (.55 * Math.sin(T * 1.9) * Math.sin(T * .63 + 1) + .35 * Math.sin(T * 4.3 + 2 * Math.sin(T * .8)));
    cmd += busy * g * .17 * Math.sin(T * 2.1) * (.6 + .4 * Math.sin(T * .77));
    const want = clamp(3.4 * (cmd - f.bank) - .62 * f.p, -1, 1) * .42, slew = 5.2 * dt;
    f.ail += clamp(want - f.ail, -slew, slew);                                  // servo speed limit
    f.p += ((f.ail * 7.4 + gust * .16) - f.p) * (1 - Math.exp(-dt / .11)); f.bank += f.p * dt;
    const el = .05 + .16 * (1 / Math.max(.5, Math.cos(f.bank)) - 1) * 2 + pull * auth * .16 + gust * .012; f.elev += (el - f.elev) * (1 - Math.exp(-dt * 8));
    const pt = .035 + pull * auth * .11 + .10 * (1 / Math.max(.5, Math.cos(f.bank)) - 1) + f.climb + gust * .006; f.pitch += (pt - f.pitch) * (1 - Math.exp(-dt * 3));
    const ax = G * (tan(f.bank) - V * V * P.k / G) - auth * (.13 * f.off + .52 * f.vo);
    f.vo += ax * dt; f.off += f.vo * dt; f.s += V * dt;
    at(f.s, P); f.psi = P.psi + atan(f.vo / V); f.x = P.x + f.off * Math.cos(P.psi); f.q = P.q - f.off * Math.sin(P.psi);
  };
  return f;
}
