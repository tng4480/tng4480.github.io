// Four slots, four 8 GB sticks, eight 1 GB chips on each. A model is a set of red plates, one per gigabyte.
import { THREE, V3, mat, many, mesh, slab, block, rounded, canvas, tex, rng, clamp01, mix, ease } from './kit.js';

export const slotZ = (k) => 6.2 + k * 1.35, chipX = (i) => -5.95 + i * 1.7;
const CY = 1.98, CW = 1.12, CH = 1.32, MAX = 24;
export const RED = [.361, .0118, .0078];

function stickMap() {
  const w = 2660, h = 520, k = 200, [cv, g] = canvas(w, h), r = rng(14); g.fillStyle = 'rgb(3,3,3)'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgb(7,7,7)'; g.lineWidth = 3;
  for (let i = 0; i < 240; i++) { let x = r() * w, y = 60 + r() * 400; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) { r() < .5 ? x += (r() - .5) * 160 : y += (r() - .5) * 90; g.lineTo(x, y); } g.stroke(); g.fillStyle = 'rgb(15,15,15)'; g.fillRect(x - 3, y - 3, 6, 6); }
  for (let i = 0; i < 144; i++) { const x = 40 + i * 17.7 + (i > 76 ? 24 : 0); g.clearRect(x, h - 62, 12, 62); g.fillStyle = 'rgba(212,158,74,.4)'; g.fillRect(x, h - 62, 12, 62); }
  g.fillStyle = 'rgb(96,97,94)'; g.font = '500 26px "Instrument Sans", Arial'; g.fillText('8 GB', 40, 40); return tex(cv, 12);
}
function face(bg, ink, text, w = 224, h = 264, size = 50) { const [cv, g] = canvas(w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 ${size}px "Instrument Sans", Arial`; g.fillText(text, w / 2, h / 2); return cv; }

export function buildMemory() {
  const root = new THREE.Group(), sticks = [], tiles = [];
  const black = mat({ albedo: [.011, .011, .012], rough: .48, coat: .5, coatRough: .2, is: 'SATIN', grain: .5 }), latch = mat({ albedo: [.16, .162, .165], rough: .5, coat: .4, coatRough: .2, is: 'SATIN', grain: .5 }), gold = mat({ albedo: [.86, .62, .28], metal: 1, rough: .25 });
  const epoxy = mat({ albedo: [.012, .012, .012], rough: .46, coat: .55, coatRough: .26, is: 'EPOXY' }), cer = mat({ albedo: [.17, .125, .08], rough: .5 }), tin = mat({ albedo: [.72, .70, .66], metal: 1, rough: .3 }), core = mat({ albedo: [.05, .055, .045], rough: .6 });
  // sockets
  const S = []; for (let k = 0; k < 4; k++) { const z = slotZ(k); for (const s of [-1, 1]) root.add(mesh(block(14.3, .86, .24, { r: .05, bevel: .035 }), black, 0, 0, z + s * .215)), root.add(mesh(block(.62, 1.75, .56, { r: .12, bevel: .07, seg: 3 }), latch, s * 7.28, 0, z)); root.add(mesh(new THREE.BoxGeometry(14, .5, .2), black, 0, .2, z)); for (let i = 0; i < 72; i++) S.push([-6.5 + i * .18, .66, z - .07, 0], [-6.5 + i * .18, .66, z + .07, 0]); }
  root.add(many(new THREE.BoxGeometry(.06, .34, .05), gold, S));
  // sticks
  const outline = new THREE.Shape(); const L = 6.65, y0 = .42, y1 = 3.02; [[-L, y0], [-.45, y0], [-.45, y0 + .28], [-.22, y0 + .28], [-.22, y0], [L, y0], [L, 1.35], [L - .16, 1.45], [L - .16, 1.68], [L, 1.78], [L, y1 - .1], [L - .1, y1], [-L + .1, y1], [-L, y1 - .1], [-L, 1.78], [-L + .16, 1.68], [-L + .16, 1.45], [-L, 1.35]].forEach((p, i) => (i ? outline.lineTo(...p) : outline.moveTo(...p))); outline.closePath();
  const pcbG = slab(outline, -.065, .065, .008, 1, 1), sg = new THREE.ShapeGeometry(outline), uv = sg.attributes.uv, sp = sg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (sp.getX(i) + L) / (2 * L), (sp.getY(i) - y0) / (y1 - y0));
  const front = mat({ map: stickMap(), is: 'BOARD', rough: .5, coat: .6, coatRough: .15 }), chipG = slab(rounded(CW, CH, .02), 0, .115, .012, 1, 2);
  const chipF = mat({ map: tex(face('rgb(3,3,3)', 'rgb(46,46,45)', '1 GB')), rough: .46, coat: .55, coatRough: .26, is: 'EPOXY' });
  const r = rng(2), caps = [], ends = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const x = -6.75 + i * 1.7 + (i === 0 ? .32 : i === 8 ? -.32 : 0), y = 1.45 + j * .42; if (Math.abs(x) > 6.5 && y < 1.9) continue; caps.push([x, y, .10, 0]); ends.push([x, y + .075, .1, 0], [x, y - .075, .1, 0]); }
  for (let i = 0; i < 40; i++) { const x = -6.2 + i * .318; caps.push([x, 1.08, .09, 0]); ends.push([x, 1.155, .09, 0], [x, 1.005, .09, 0]); }
  for (let k = 0; k < 4; k++) { const g = new THREE.Group(); g.position.z = slotZ(k);
    g.add(mesh(pcbG, core), mesh(sg, front, 0, 0, .0665), many(chipG.clone(), epoxy, Array.from({ length: 8 }, (_, i) => [chipX(i), CY, .075, 0])), many(new THREE.PlaneGeometry(CW - .05, CH - .05), chipF, Array.from({ length: 8 }, (_, i) => [chipX(i), CY, .1915, 0])));
    g.add(many(new THREE.BoxGeometry(.1, .17, .08), cer, caps), many(new THREE.BoxGeometry(.105, .05, .088), tin, ends)); root.add(g); sticks.push(g); }
  // plates
  const red = mat({ albedo: RED, rough: .36, coat: .75, coatRough: .20, is: 'SATIN TILE', grain: .35 }), plate = slab(rounded(CW + .10, CH + .08, .07), 0, .14, .022, 3, 5);
  const redF = (t) => mat({ map: tex(face('rgb(92,3,2)', 'rgb(236,226,204)', t)), rough: .36, coat: .75, coatRough: .20, is: 'SATIN TILE', grain: .35 }), one = redF('1 GB');
  const part = redF('0.8 GB'), setPart = (n) => { part.uniforms.map.value.dispose(); part.uniforms.map.value = tex(face('rgb(92,3,2)', 'rgb(236,226,204)', n.toFixed(1) + (n > .5 ? ' GB' : ''), Math.max(60, Math.round(224 * n)), 264, 50)); };
  for (let i = 0; i < MAX; i++) { const g = new THREE.Group(), b = mesh(plate, red), f = mesh(new THREE.PlaneGeometry(CW - .06, CH - .08), one, 0, 0, .1412); g.add(b, f); g.b = b; g.f = f; root.add(g); tiles.push(g); }
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // where an unseated plate lands: the bare board in front of the slots
  const rr = rng(33), floor = Array.from({ length: 16 }, (_, j) => { const row = j >> 3, i = j % 8; return { x: -5.7 + i * 1.62 + (rr() - .5) * .34, z: 12.35 + row * 1.62 + (rr() - .5) * .22, a: (rr() - .5) * .62 }; });
  const qs = new THREE.Quaternion(), qf = new THREE.Quaternion(), e = new THREE.Euler(), A = new V3(), B = new V3(); let last = -1;
  // seats: sticks present (0..4, fractional while one slides). drop: how far each plate has come down, 0 to 1. need: size of the model in GB.
  function set(seats, drop, need) {
    sticks.forEach((g, k) => { const p = clamp01(seats - k), y = 13 * (1 - ease(0, .86, p)) + .22 * (1 - ease(.86, 1, p)); g.visible = p > .001; g.position.y = y; g.rotation.z = .02 * Math.sin(Math.PI * Math.min(1, p / .86)); });
    const frac = +(need - Math.floor(need)).toFixed(1), whole = Math.floor(need + .001);
    if (frac !== last && frac > .05) setPart(last = frac);
    tiles.forEach((g, i) => {
      const d = drop[i]; g.visible = d > .001; if (!g.visible) return;
      const size = i === whole && frac > .05 ? frac : 1, k = i >> 3, c = i & 7, seat = i < 8 ? 1 : ease(0, 1, clamp01((seats - k - .80) / .20 * 1.9 - c * .11)), F = floor[Math.max(0, i - 8)];
      g.f.material = size < 1 ? part : one; g.b.scale.x = g.f.scale.x = size;
      A.set(chipX(c) - (1 - size) * CW / 2, CY, slotZ(k) + .194); B.set(F.x, .012, F.z); e.set(-Math.PI / 2, 0, F.a, 'YXZ'); e.set(-Math.PI / 2, F.a, 0, 'YXZ'); qf.setFromEuler(e); qs.identity();
      const arc = Math.sin(Math.PI * seat); g.position.lerpVectors(B, A, seat); g.position.y += arc * 1.9; g.position.z += arc * .5;
      g.quaternion.slerpQuaternions(qf, qs, ease(.1, .8, seat));
      const f = 1 - d; g.position.y += 13 * f * f + (seat > .5 ? 0 : 0); g.position.z += (seat > .5 ? .9 * Math.min(1, f * 3) : 0); if (f > 0) g.rotateX(f * .5);
    });
  }
  return { root, set, sticks, tiles };
}
