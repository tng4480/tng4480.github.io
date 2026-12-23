// The white arm of the next chapter, parked on its stone bench by the window. It never moves here, so it is one mesh.
import { THREE, M, F, turn, box } from './kit.js';
import { SHELLS } from './arm-shells.js';
const Q = Math.PI / 2, { cos, sin } = Math;
const DH = [[0, 0, 0, .333], [-1, 0, 0, 0], [1, 0, -.316, 0], [1, .0825, 0, 0], [-1, -.0825, .384, 0], [1, 0, 0, 0], [1, .088, 0, 0]]; // joint offsets of a Franka Panda, in metres
const PARKED = [-1.2564, -.6513, .1392, -2.9344, .3016, 2.7744, -.2216]; // how ../collection leaves it

function shells() {
  const s = atob(SHELLS), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const b = u.buffer, l = new DataView(b).getUint32(0, true), o = 4 + l;
  return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))).map((h) => { const g = new THREE.BufferGeometry(), q = new Int16Array(b, o + h.p, h.nv * 3), p = new Float32Array(h.nv * 3); for (let i = 0; i < p.length; i++) p[i] = q[i] / 32767 * .4;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o + h.n, h.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o + h.i, h.ni), 1)); return g; });
}
export function buildArm(k) { // origin under the base, centimetres, the joints' z up
  const shell = M('#dcdad4', .42), metal = M('#c4c4c1', .32, 1, 3), dark = M('#24262a', .5), rub = M('#111214', .8), S = shells(), up = new THREE.Matrix4().makeRotationX(-Q).scale(new THREE.Vector3(100, 100, 100)), m = new THREE.Matrix4(), r = new THREE.Matrix4();
  const within = (f, fn) => { k.m.push(k.m.at(-1).clone().multiply(up).multiply(f)); fn(); k.m.pop(); };
  const seam = (rad, z0, z1, y = false, x = 0) => { const h = z1 - z0, p = y ? [x, (z0 + z1) / 2, 0] : [x, 0, (z0 + z1) / 2], t = y ? null : [Q, 0, 0]; k.add(turn([[rad - .0032, -h / 2], [rad - .0032, h / 2]], 48), rub, p, t); k.add(turn([[rad - .004, -h * .17], [rad - .0012, -h * .17], [rad - .0012, h * .17], [rad - .004, h * .17]], 48), metal, p, t); };
  const cover = (rad, p, t) => k.at(p, t, () => { k.add(turn([[rad, -.004], [rad, .0006], [rad - .0012, .0012], [rad - .0042, .0012], [rad - .0046, -.0022], [rad - .0058, -.0022]], 48), dark); k.add(turn([[rad - .0058, -.0022], [rad - .0062, .0014], [rad - .0075, .0024], [rad * .55, .0034], [rad * .5, .0026], [rad * .43, .0036], [0, .004]], 48), shell); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .3; k.add(turn([[.0034, 0], [.0034, .004], [.0028, .0046], [0, .0046]], 10), F.steel, [cos(a) * rad * .74, .0002, sin(a) * rad * .74]); } });
  within(m, () => { k.add(S[0], shell); k.add(box(.246, .184, .008, .0035), dark, [-.042, 0, .0035]);
    for (const x of [-.132, .048]) for (const y of [-.068, .068]) { k.add(turn([[.013, -.001], [.013, .004], [.0115, .005], [0, .005]], 24), dark, [x, y, .034], [Q, 0, 0]); k.add(turn([[.0082, 0], [.0082, .007], [.0074, .008], [.0044, .008], [.004, .004], [0, .004]], 16), F.steel, [x, y, .038], [Q, 0, 0]); } });
  DH.forEach(([a, x, y, z], i) => { m.multiply(r.makeTranslation(x, y, z)); if (a) m.multiply(r.makeRotationX(a * Q)); m.multiply(r.makeRotationZ(PARKED[i]));
    within(m, () => { if (i < 6) k.add(S[i + 1], shell);
      if (i === 0) { seam(.0635, -.196, -.186); seam(.0675, -.005, .005, true); cover(.0535, [0, -.083, 0], [Math.PI, 0, 0]); }
      if (i === 1) cover(.0535, [0, 0, .083], [Q, 0, 0]);
      if (i === 2) { seam(.0615, -.127, -.115); seam(.060, -.005, .005, true, .0825); cover(.047, [.0825, .078, 0]); }
      if (i === 3) cover(.047, [0, 0, .078], [Q, 0, 0]);
      if (i === 4) { seam(.0575, -.265, -.255); seam(.0445, -.005, .005, true); cover(.034, [0, .064, 0]); }
      if (i === 5) { cover(.034, [0, 0, .064], [Q, 0, 0]); cover(.035, [.088, .058, 0]); }
      if (i === 6) { k.add(turn([[0, .052], [.044, .052], [.0452, .0532], [.0452, .064], [.044, .0652], [.039, .0652], [.039, .0668], [.044, .0668], [.0452, .068], [.0452, .079], [.04, .09], [.04, .096], [0, .096]], 48), metal, [0, 0, 0], [Q, 0, 0]);
        k.at([0, 0, .107], null, () => { k.add(S[7], shell); k.add(box(.03, .186, .006, .002), dark, [0, 0, .066]); for (const s of [-1, 1]) { k.add(box(.026, .024, .012, .002), metal, [0, s * .0525, .0735]); k.add(box(.019, .0085, .03, .002), dark, [0, s * .0472, .093]); } }); }
    }); });
}
