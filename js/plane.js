// Fixed wing: white EPP foam airframe, my aerofoil, an ESP32 controller between the receiver and the servos.
// cm. Nose at +x, right wing at +z, origin at the centre of gravity (about 25% chord at the wing root).
import { THREE, RoundedBoxGeometry, M, std, add, flatGeo, rrectPts, circlePts, tube, bar, blob, naca, loft, canvasTex, V, mix, clamp, sm } from './kit.js';

export const SPAN = 112, CUT_Z = 30;          // the section is cut 30 cm out along the right wing
const ROOT_C = 21, TIP_C = 13.5, DIH = 0.05, WING_Y = 4.2;
const sec = naca(0.03, 0.38, 0.115, 26);
const chordAt = (z) => mix(ROOT_C, TIP_C, Math.abs(z) / (SPAN / 2));
const leAt = (z) => 4.8 - Math.abs(z) * 0.05;        // slight sweep of the leading edge (x of 25% chord)
const yAt = (z) => WING_Y + Math.abs(z) * DIH;

function wingPart(z0, z1, n, capA, capB, mat) {
  const st = [];
  for (let i = 0; i <= n; i++) {
    const z = mix(z0, z1, i / n), c = chordAt(z);
    // the outer 15% rounds off into the tip
    st.push({ o: V(leAt(z), yAt(z), z), chord: c, twist: -0.035 * Math.abs(z) / (SPAN / 2) });
  }
  // loft builds sections in the x/y plane with chord running +x from LE; our nose is +x, so flip x afterwards
  const g = loft(st, sec, { capA, capB });
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const sx = p.getX(i), o = st[0].o.x; p.setX(i, 2 * leAt(p.getZ(i)) - sx); }
  { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

export function buildPlane() {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const FOAM = M.foam;
  // ---------------------------------------------------------------- fuselage: lofted pod tapering into a boom
  {
    const N = 34, S = 20, pos = [], idx = [];
    const prof = (t) => {   // t 0 nose → 1 tail. returns [x, half-width, top, bottom]
      const x = mix(30, -58, t);
      const w = t < 0.12 ? mix(2.6, 4.2, Math.sin(t / 0.12 * Math.PI / 2)) : t < 0.45 ? mix(4.2, 3.5, (t - 0.12) / 0.33) : mix(3.5, 1.1, Math.pow((t - 0.45) / 0.55, 0.9));
      const top = t < 0.1 ? mix(2.6, 5.2, Math.sin(t / 0.1 * Math.PI / 2)) : t < 0.4 ? 5.2 + 1.3 * Math.sin((t - 0.1) / 0.3 * Math.PI) : mix(5.2, 2.0, Math.pow((t - 0.4) / 0.6, 0.8));
      const bot = t < 0.1 ? mix(-2.4, -4.6, Math.sin(t / 0.1 * Math.PI / 2)) : t < 0.42 ? -4.6 : mix(-4.6, -0.6, Math.pow((t - 0.42) / 0.58, 0.7));
      return [x, w, top, bot];
    };
    for (let i = 0; i < N; i++) {
      const [x, w, top, bot] = prof(i / (N - 1));
      for (let j = 0; j < S; j++) { const a = j / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(x, s > 0 ? top * Math.pow(s, 0.8) : bot * Math.pow(-s, 0.9), w * Math.sign(c) * Math.pow(Math.abs(c), 0.75)); }
    }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S, c = (i + 1) * S + j, d = (i + 1) * S + (j + 1) % S; idx.push(a, b, c, b, d, c); }
    // nose and tail caps
    for (const [i, f] of [[0, 1], [N - 1, 0]]) { const base = pos.length / 3; const [x] = prof(i / (N - 1)); pos.push(x + (f ? 1.4 : -0.6), 0.6, 0); for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; f ? idx.push(a, base, b) : idx.push(a, b, base); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    add(geo, FOAM, body);
  }
  // orange nose band and wingtip accents
  const band = add(new THREE.CylinderGeometry(3.0, 3.25, 2.2, 32), M.accent, body); band.rotation.z = Math.PI / 2; band.position.set(29.3, 0.4, 0); band.scale.set(1, 1, 0.92);
  // motor, spinner and a folding two-blade prop
  const mot = add(new THREE.CylinderGeometry(1.9, 1.9, 2.6, 24), M.anod, body); mot.rotation.z = Math.PI / 2; mot.position.set(31.6, 0.4, 0);
  const prop = new THREE.Group(); prop.position.set(33.2, 0.4, 0); body.add(prop);
  const spinner = add(new THREE.ConeGeometry(1.9, 3.8, 28), M.alu, prop); spinner.rotation.z = -Math.PI / 2; spinner.position.x = 1.9;
  const blades = [];
  for (const sd of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.set(0.6, sd * 1.7, 0); prop.add(hinge);
    const bl = flatGeo([[0, -0.9], [11.5, -0.6], [12.4, 0], [11.5, 0.7], [0, 1.1]], [], 0.35, 0.1); bl.rotateX(Math.PI / 2); bl.rotateZ(Math.PI / 2);
    const b = add(bl, std('#1d1d1f', 0.45, 0.2), hinge); b.rotation.x = sd > 0 ? 0 : Math.PI; b.position.y = 0;
    blades.push({ hinge, sd });
  }
  // canopy hatch (lifts off to show the electronics)
  const hatch = new THREE.Group(); body.add(hatch);
  { const h = add(new RoundedBoxGeometry(21, 2.2, 6.8, 4, 1.1), FOAM, hatch); h.position.set(11, 6.2, 0); h.scale.set(1, 1, 1);
    add(new RoundedBoxGeometry(9, 0.5, 4.6, 2, 0.24), std('#1f2a35', 0.08, 0.1, { transparent: true, opacity: 0.85 }), hatch).position.set(16, 7.25, 0); }
  // electronics in the bay: battery, receiver (CRSF), my ESP32 controller, ESC
  const bay = new THREE.Group(); body.add(bay);
  const batt = add(new RoundedBoxGeometry(8.5, 2.6, 3.4, 2, 0.3), std('#3a3c40', 0.5, 0.2), bay); batt.position.set(18.5, 2.6, 0);
  const rx = add(new RoundedBoxGeometry(2.6, 0.7, 1.9, 2, 0.12), M.pcbBlue, bay); rx.position.set(2.0, 3.9, -1.4);
  tube([[1.0, 4.2, -2.0], [-4, 5.4, -3.2], [-10, 5.2, -3.4]], 0.06, M.wire, bay, 16, 6);
  tube([[1.0, 4.2, -1.0], [-3, 6.2, 1.4], [-9, 6.0, 2.8]], 0.06, M.wire, bay, 16, 6);
  const esp = new THREE.Group(); esp.position.set(8.8, 3.6, 0.4); bay.add(esp);
  add(new RoundedBoxGeometry(5.2, 0.24, 2.8, 1, 0.06), M.pcb, esp);
  add(new THREE.BoxGeometry(1.8, 0.4, 1.6), M.steel, esp).position.set(0.6, 0.3, 0);
  add(new THREE.BoxGeometry(1.0, 0.3, 0.9), M.chip, esp).position.set(-1.6, 0.25, -0.5);
  add(new THREE.BoxGeometry(0.8, 0.35, 0.8), M.steel, esp).position.set(-2.4, 0.3, 0.6);
  for (let k = 0; k < 8; k++) for (const z of [-1.2, 1.2]) add(new THREE.BoxGeometry(0.12, 0.5, 0.12), M.gold, esp).position.set(-2.0 + k * 0.5, -0.3, z);
  const escB = add(new RoundedBoxGeometry(4.2, 0.9, 2.2, 2, 0.2), std('#2b6fd0', 0.5), bay); escB.position.set(25.0, 3.2, 0);
  // servo leads from the ESP32 out to the servos
  const sw = std('#d8a412', 0.5);
  tube([[7, 3.9, 1.6], [4.5, 4.6, 3.5], [0.5, WING_Y + 1.6, 12], [0.2, WING_Y + 2.0, 22]], 0.07, sw, bay, 24, 6);
  tube([[7, 3.9, -0.8], [4.5, 4.6, -3.5], [0.5, WING_Y + 1.6, -12], [0.2, WING_Y + 2.0, -22]], 0.07, sw, bay, 24, 6);
  tube([[6.5, 3.7, 0], [-10, 3.2, 0.5], [-40, 2.2, 0.4], [-50, 1.6, 0]], 0.07, sw, bay, 30, 6);
  // ---------------------------------------------------------------- wing: left, right-inboard, right-outboard (slides out to show the section)
  const wing = new THREE.Group(); g.add(wing);
  const capMat = new THREE.MeshStandardMaterial({ color: '#ffb08a', roughness: 0.9, side: THREE.DoubleSide, map: canvasTex(64, 64, (x) => { x.fillStyle = '#ffb08a'; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(160,60,20,.35)'; x.lineWidth = 2; for (let i = -64; i < 128; i += 8) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 64, 0); x.stroke(); } }) });
  capMat.map.wrapS = capMat.map.wrapT = THREE.RepeatWrapping; capMat.map.repeat.set(0.25, 0.25);
  const lw = wingPart(-SPAN / 2 + 3, 0, 12, true, false, FOAM); wing.add(lw);
  const rwIn = wingPart(0, CUT_Z, 8, false, false, FOAM); wing.add(rwIn);
  const outer = new THREE.Group(); wing.add(outer);
  const rwOut = wingPart(CUT_Z, SPAN / 2 - 3, 8, false, true, FOAM); outer.add(rwOut);
  // Wrap the identification stripes around the same aerofoil as the outer panels.
  for(const side of [-1,1]){
    const panel=side>0?outer:wing;
    for(const [a,b,material] of [[44,45.6,M.anodDark],[47,51,M.accent]]){
      const stripe=wingPart(side>0?a:-b,side>0?b:-a,4,false,false,material);
      const pos=stripe.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const y=yAt(pos.getZ(i));
        pos.setY(i,y+(pos.getY(i)-y)*1.08);
      }
      stripe.geometry.computeVertexNormals();
      panel.add(stripe);
    }
  }
  // section faces at the cut: the foam core with the carbon spar
  const sectionFace = (z, flip) => {
    const c = chordAt(z), le = leAt(z), y0 = yAt(z), tw = -0.035 * Math.abs(z) / (SPAN / 2);
    const pts = sec.map(([x, y]) => { const lx = (x - 0.25) * c, ly = y * c; const rx = lx * Math.cos(tw) + ly * Math.sin(tw), ry = -lx * Math.sin(tw) + ly * Math.cos(tw); return new THREE.Vector2(le - rx, y0 + ry); });
    const shp = new THREE.Shape(pts);
    const sparX = le - (0.27 - 0.25) * c, sparY = y0 + 0.035 * c;
    shp.holes.push(new THREE.Path(circlePts(sparX, sparY, 0.62, 18).map(([a, b]) => new THREE.Vector2(a, b))));
    const geo = new THREE.ShapeGeometry(shp, 12);
    const m = new THREE.Mesh(geo, capMat); m.position.z = z; if (flip) m.rotation.y = Math.PI, m.position.x = 0; m.receiveShadow = true;
    // ShapeGeometry is in x/y; rotation flips x, so mirror the shape instead for the far side
    if (flip) { m.rotation.y = 0; m.scale.z = -1; }
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.2, 18), M.carbon); spar.rotation.x = Math.PI / 2; spar.position.set(sparX, sparY, z + (flip ? -0.08 : 0.08));
    const sparTube = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 24), std('#111', 0.4)); sparTube.position.copy(spar.position);
    return [m, spar, sparTube];
  };
  for (const o of sectionFace(CUT_Z + 0.001, false)) rwIn.parent.add(o);
  for (const o of sectionFace(CUT_Z - 0.001, true)) outer.add(o);
  // the carbon spar runs the span; a short stub shows where it bridges the cut
  const sparX = leAt(CUT_Z) - 0.02 * chordAt(CUT_Z);
  // ailerons (part of each outer panel): a hinged strip at the trailing edge
  const ail = [];
  for (const sd of [-1, 1]) {
    const z0 = sd * 34, z1 = sd * (SPAN / 2 - 6);
    const hingeX = leAt(z0) - 0.75 * chordAt(z0);
    const piv = new THREE.Group(); piv.position.set(hingeX, yAt(z0) + 0.4, 0); (sd > 0 ? outer : wing).add(piv);
    const len = Math.abs(z1 - z0), c = 0.22 * chordAt(z0);
    const s = add(new RoundedBoxGeometry(c, 0.55, len, 2, 0.2), std('#f3f2ee', 0.7), piv); s.position.set(-c / 2, 0, (z0 + z1) / 2);
    add(new THREE.BoxGeometry(c * 0.9, 0.1, len * 0.98), M.accent, piv).position.set(-c / 2 - 0.05, 0.3, (z0 + z1) / 2);
    ail.push({ piv, sd });
  }
  // aileron servos: in pockets on the top of each wing, horn + pushrod to the aileron
  const servos = [];
  for (const sd of [-1, 1]) {
    const z = sd * 39, p = new THREE.Group(); p.position.set(leAt(z) - 0.46 * chordAt(z), yAt(z) + 1.05, z); (sd > 0 ? outer : wing).add(p);
    add(new RoundedBoxGeometry(2.4, 1.0, 1.2, 2, 0.15), std('#1f1f22', 0.5), p);
    const horn = add(new RoundedBoxGeometry(0.3, 1.6, 0.4, 1, 0.1), std('#f0f0f0', 0.5), p); horn.position.set(0, 0.9, 0.4 * sd);
    bar(V(-0.2, 1.4, 0.4 * sd), V(-(0.29 * chordAt(z)) + 0.4, 0.8, 0.4 * sd + sd * 0.0), 0.07, M.steel, p, 6);
    servos.push({ p, horn });
  }
  // tail: stabiliser with elevator, fin with rudder
  const tail = new THREE.Group(); tail.position.set(-50, 1.8, 0); body.add(tail);
  { const hs = flatGeo([[3, -17], [6.5, -17], [9.5, 0], [6.5, 17], [3, 17], [0, 0]].map(([a, b]) => [a - 8, b]), [], 0.6, 0.2); add(hs, FOAM, tail).position.y = 0;
    const el = new THREE.Group(); el.position.set(-5.0, 0.3, 0); tail.add(el);
    add(new RoundedBoxGeometry(3.6, 0.5, 33, 2, 0.2), std('#f3f2ee', 0.7), el).position.x = -1.8;
    const vs = flatGeo([[0, 0], [9, 0], [5.0, 13], [0, 13]].map(([a, b]) => [a - 8, b]), [], 0.6, 0.2); vs.rotateX(Math.PI / 2); vs.translate(0, 0, -0.3);
    const fin = add(vs, FOAM, tail); fin.position.y = 0.4;
    const rud = new THREE.Group(); rud.position.set(-8.2, 0.6, 0); tail.add(rud);
    add(new RoundedBoxGeometry(3.2, 12.4, 0.5, 2, 0.2), M.accent, rud).position.set(-1.6, 6.4, 0);
    tail.userData = { el, rud }; }
  blob(70, 110, g, 0.05, 0);
  g.traverse((o) => { if (o.isMesh && !o.userData.blob) { o.castShadow = true; o.receiveShadow = true; } });   // soft-shadow decals never cast
  g.userData = { body, wing, outer, hatch, prop, blades, ail, servos, tail, spinA: 0,
    pts: { section: V(leAt(CUT_Z) - 0.45 * chordAt(CUT_Z), yAt(CUT_Z) + 0.8, CUT_Z + 0.5), rx: V(2.0, 4.4, -1.4), esp: V(8.8, 4.0, 0.4), servo: V(leAt(22) - 0.46 * chordAt(22), yAt(22) + 1.9, 22), servoL: V(leAt(-22) - 0.46 * chordAt(-22), yAt(-22) + 1.9, -22), elev: V(-55, 2.4, 6), nose: V(32, 0.5, 0) } };
  return g;
}

// slice 0..1 opens the cut; hatch 0..1 lifts the canopy; ail/elev/rud deflections in rad; prop: rpm 0..1 (unfolds)
export function setPlane(g, { slice = 0, hatch = 0, ail = 0, elev = 0, rud = 0, prop = 0, dt = 0 }) {
  const d = g.userData;
  const k = sm(clamp(slice)); d.outer.position.set(-3 * k, 22 * k, 14 * k); d.outer.rotation.x = -0.22 * k;
  d.hatch.position.set(0, 13 * hatch, 0);
  for (const a of d.ail) a.piv.rotation.z = a.sd * ail;
  d.tail.userData.el.rotation.z = elev; d.tail.userData.rud.rotation.y = rud;
  for (const s of d.servos) s.horn.rotation.z = ail * 1.2;
  const fold = 1 - clamp(prop * 3);
  for (const b of d.blades) b.hinge.rotation.z = b.sd * 1.42 * fold;
  d.spinA += prop * dt * 60; d.prop.rotation.x = d.spinA;
}
