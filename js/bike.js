import { lockLayers } from './cutaways.js';
// QBikes: an urban bike with my smart lock clamped over the rear wheel, and a rider (white studio figure).
// Bike-local cm: +x forward, +y up, +z to the rider's right (drive side). Origin on the ground between the axles.
import { THREE, RoundedBoxGeometry, M, std, add, flatGeo, rrectPts, circlePts, tube, bar, blob, place, ik, canvasTex, mergeGeometries, V, mix, clamp, sm, lin } from './kit.js';

export const RW = 34.1;                       // wheel radius to the tyre's outer edge
const AX_R = V(-51, RW, 0), AX_F = V(51, RW, 0);
const BB = V(-9.5, 27.5, 0);
const ST_TOP = V(-24.6, 79, 0);              // seat tube top (seat cluster)
const HT_BOT = V(34.6, 69.7, 0), HT_TOP = V(30.0, 84.0, 0);
const SADDLE = V(-30.5, 96.5, 0);            // top of the saddle
const GRIP = V(33.5, 96, 27);                // right grip (z mirrored for the left)
export const BIKE = { AX_R, AX_F, BB, SADDLE, GRIP, CRANK: 17 };

function wheel(parent, at) {
  const w = new THREE.Group(); w.position.copy(at); parent.add(w);
  const spin = new THREE.Group(); w.add(spin);
  // rim: deep box section, black
  const rimP = [[28.0, -1.0], [28.6, -1.05], [31.0, -1.05], [31.3, -0.85], [31.3, 0.85], [31.0, 1.05], [28.6, 1.05], [28.0, 1.0]];
  const rim = add(new THREE.LatheGeometry(rimP.map(([r, z]) => new THREE.Vector2(r, z)), 96), M.rimBlack, spin); rim.rotation.x = Math.PI / 2;
  // tyre: tan sidewalls, black tread (profile textured by its v coordinate)
  const prof = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI * 0.62 + (Math.PI * 2 * 0.81) * i / 24; prof.push(new THREE.Vector2(32.3 + Math.cos(a - Math.PI / 2 + Math.PI) * -1.8, Math.sin(a - Math.PI / 2 + Math.PI) * -1.8)); }
  const tyreProf = []; for (let i = 0; i <= 28; i++) { const a = -Math.PI * 0.8 + (Math.PI * 1.6) * i / 28; tyreProf.push(new THREE.Vector2(32.3 + 1.8 * Math.cos(a), 1.8 * Math.sin(a))); }
  const tyreTex = canvasTex(4, 64, (g) => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#9b7148'); gr.addColorStop(0.26, '#a27a50'); gr.addColorStop(0.3, '#1b1b1b'); gr.addColorStop(0.7, '#1b1b1b'); gr.addColorStop(0.74, '#a27a50'); gr.addColorStop(1, '#9b7148'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); });
  const tyre = add(new THREE.LatheGeometry(tyreProf, 120), new THREE.MeshStandardMaterial({ map: tyreTex, roughness: 0.85, bumpMap: M.tyre.bumpMap, bumpScale: 0.3 }), spin); tyre.rotation.x = Math.PI / 2;
  // hub, flanges
  const hub = add(new THREE.CylinderGeometry(1.4, 1.4, 7.4, 24), M.rimBlack, spin); hub.rotation.x = Math.PI / 2;
  for (const z of [-3.4, 3.4]) { const f = add(new THREE.CylinderGeometry(2.9, 2.9, 0.35, 32), M.rimBlack, spin); f.rotation.x = Math.PI / 2; f.position.z = z; }
  const axle = add(new THREE.CylinderGeometry(0.5, 0.5, 13.5, 12), M.steel, w); axle.rotation.x = Math.PI / 2;
  for (const z of [-6.9, 6.9]) { const n = add(new THREE.CylinderGeometry(1.6, 1.6, 0.8, 24), M.rimBlack, w); n.rotation.x = Math.PI / 2; n.position.z = z; }
  // 32 spokes, alternate flanges, crossed lacing
  const geos = [];
  for (let k = 0; k < 32; k++) {
    const a = k / 32 * Math.PI * 2, side = k % 2 ? 1 : -1, lead = ((k >> 1) % 2 ? 1 : -1) * 0.62;
    const hA = a + lead, p0 = V(Math.cos(hA) * 2.7, Math.sin(hA) * 2.7, side * 3.4), p1 = V(Math.cos(a) * 28.3, Math.sin(a) * 28.3, side * 0.3);
    const gg = new THREE.CylinderGeometry(0.09, 0.09, p0.distanceTo(p1), 5, 1);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), p1.clone().sub(p0).normalize());
    gg.applyMatrix4(new THREE.Matrix4().compose(p0.clone().add(p1).multiplyScalar(0.5), q, V(1, 1, 1))); geos.push(gg);
  }
  add(mergeGeometries(geos), M.spoke, spin, { cast: true });
  return { w, spin };
}

function saddleGeo() {
  // lofted along x (nose at +x): width and crown vary, a gently domed top and a rolled edge
  const N = 22, S = 18, pos = [], idx = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), x = mix(-14, 13, t);
    const wv = t < 0.45 ? mix(8.2, 7.6, t / 0.45) : mix(7.6, 2.0, Math.pow((t - 0.45) / 0.55, 0.8));
    const h = mix(1.2, 0.6, t) + (t > 0.9 ? -0.8 * (t - 0.9) * 10 : 0), dip = -0.7 * Math.sin(Math.PI * clamp(t * 1.4)) + 0.5 * t;
    for (let j = 0; j < S; j++) {
      const a = j / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const y = s > 0 ? dip + h * Math.pow(s, 0.5) : dip + 0.9 * s * h * 0.7 - 0.2;
      pos.push(x, y, wv * Math.sign(c) * Math.pow(Math.abs(c), 0.8));
    }
  }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S, c = (i + 1) * S + j, d = (i + 1) * S + (j + 1) % S; idx.push(a, c, b, b, c, d); }
  const cap = (i, f) => { const base = pos.length / 3; pos.push(pos[i * S * 3], pos[i * S * 3 + 1] + 0.2, 0); for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; f ? idx.push(a, b, base) : idx.push(a, base, b); } };
  cap(0, true); cap(N - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ------------------------------------------------------------------ the lock: clamp-on housing over the rear tyre, hardened shackle through the wheel
function buildLock(parent) {
  const u = V(0.567, 0.825, 0).normalize();          // along the seat stays, outwards from the rear axle
  const t = V(-u.y, u.x, 0);                           // tangential, forwards
  const L = new THREE.Group(); parent.add(L);
  L.position.copy(AX_R).addScaledVector(u, 40.2).addScaledVector(t, 0.6);
  L.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t.clone().negate(), u, V(0, 0, 1)));   // local x = rearward, y = outward, z = right
  const LS = 1.3; L.scale.setScalar(LS);                // a chunky clamp-on lock, big enough to read in the wide shots
  // housing: two-tone shell, dark side faces with an LED window
  add(new RoundedBoxGeometry(6.2, 6.8, 9.6, 4, 1.2), M.lockShell, L).position.set(-0.6, 0, 0);
  let outerCover;
  for (const sd of [-1, 1]) {
    const face = add(new RoundedBoxGeometry(5.0, 5.4, 0.5, 3, 0.22), std('#232427', 0.4, 0.2), L); face.position.set(-0.6, 0, sd * 4.72);
    if(sd>0) outerCover=face;
  }
  const ledMat = new THREE.MeshStandardMaterial({ color: '#1a1a1a', emissive: '#ff4a26', emissiveIntensity: 1.2, roughness: 0.3 });
  const leds = [];
  for (const sd of [-1, 1]) { const l = add(new THREE.TorusGeometry(0.7, 0.13, 8, 32), ledMat, L, { cast: false }); l.position.set(-0.6, 1.3, sd * 5.0); leds.push(l); }
  const wordmark=canvasTex(384,96,c=>{
    c.fillStyle='#f8faf6'; c.font='600 88px Geist, sans-serif';c.textAlign='center';c.fillText('QBikes',192,77);
  });
  const paint=new THREE.MeshBasicMaterial({map:wordmark,transparent:true,depthWrite:false});
  for (const side of [-1,1]){
    const logo=add(new THREE.PlaneGeometry(3.85,.96),paint,L,{cast:false});
    logo.position.set(-.6,-.76,side*5.01);logo.rotation.y=side<0?Math.PI:0;
    for(const dx of [-1.93,1.93])for(const y of [-2.1,2.1]){
      const bolt=add(new THREE.CircleGeometry(.125,6),M.alu,L,{cast:false});
      bolt.position.set(dx-.6,y,side*5.01);bolt.rotation.y=logo.rotation.y;
    }
  }
  // clamp bands around the two stays
  for (const sd of [-1, 1]) for (const y of [-2.2, 2.2]) {
    const zc = sd * (6.5 - 4.5 * (40.2 + y * LS) / 48.5) / LS;
    const b = add(new THREE.TorusGeometry(1.15, 0.32, 8, 20), std('#26272a', 0.5, 0.5), L); b.position.set(0.6, y, zc); b.rotation.x = Math.PI / 2;
  }
  // shackle: two legs + a rounded bottom, 14 mm hardened steel
  const sh = new THREE.Group(); L.add(sh);
  const xs = -1.9, zs = 3.25, yTop = 3.0, yBot = -13.6, rr = 1.6;
  const pts = [V(xs, yTop, -zs), V(xs, yBot + rr, -zs)];
  for (let i = 0; i <= 8; i++) { const a = Math.PI + Math.PI / 2 * i / 8; pts.push(V(xs, yBot + rr + Math.sin(a) * rr, -zs + rr + Math.cos(a) * rr)); }
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / 8; pts.push(V(xs, yBot + rr + Math.sin(a) * rr, zs - rr + Math.cos(a) * rr)); }
  pts.push(V(xs, yBot + rr, zs), V(xs, yTop, zs));
  const path = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  add(new THREE.TubeGeometry(path, 120, 0.8, 14), M.hardened, sh);
  for (const z of [-zs, zs]) add(new THREE.SphereGeometry(0.8, 14, 10), M.hardened, sh).position.set(xs, yTop, z);
  const layers=lockLayers(L,outerCover);
  layers(0);
  return { L, sh, leds, ledMat, u, open: 0, layers };
}

// ------------------------------------------------------------------ rider: a dressed studio figure (tonal clothes, helmet) with posable limbs
const L_TH = 44, L_SH = 43, L_UA = 29, L_FA = 28;
const RM = {
  skin: M.figure,
  legs: std('#22252b', 0.86, 0, { envMapIntensity: 0.7 }),
  top: std('#f4f3ef', 0.9, 0, { envMapIntensity: 0.7 }),
  shoe: std('#1c1c1e', 0.6, 0.1),
  helmet: new THREE.MeshPhysicalMaterial({ color: '#2b2c2f', roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.3 }),
};
function buildRider(parent) {
  const r = new THREE.Group(); parent.add(r);
  const limb = (r0, r1, mat) => { const g = new THREE.CylinderGeometry(r1, r0, 1, 16, 1); return add(g, mat, r); };
  const jt = (rad, mat) => add(new THREE.SphereGeometry(rad, 18, 14), mat, r);
  const parts = {
    pelvis: add(new THREE.SphereGeometry(1, 24, 18), RM.legs, r),
    chest: add(new THREE.SphereGeometry(1, 24, 18), RM.top, r),
    waist: limb(11.5, 13.5, RM.top),
    neck: limb(4.6, 4.2, RM.skin),
    head: add(new THREE.SphereGeometry(10, 28, 20), RM.skin, r),
    limbs: {},
  };
  // helmet: a shell over the top of the head, tipped a little forward
  const hel = add(new THREE.SphereGeometry(11.2, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), RM.helmet, parts.head); hel.rotation.z = -0.22; hel.position.set(0.6, 0.6, 0);
  for (const sd of [-1, 1]) {
    parts.limbs[sd] = {
      hip: jt(7.2, RM.legs), th: limb(7.4, 5.6, RM.legs), knee: jt(5.4, RM.legs), sh: limb(5.2, 3.6, RM.legs), ank: jt(3.6, RM.legs), foot: add(new RoundedBoxGeometry(1, 1, 1, 3, 0.3), RM.shoe, r),
      shd: jt(5.4, RM.top), ua: limb(5.0, 3.9, RM.top), elb: jt(3.9, RM.top), fa: limb(3.8, 2.8, RM.top), hand: add(new THREE.SphereGeometry(3.2, 14, 10), RM.skin, r),
    };
  }
  r.traverse((o) => { if (o.isMesh && !o.userData.blob) { o.castShadow = true; o.receiveShadow = true; } });   // soft-shadow decals never cast
  return { r, parts };
}
// pose: hip, chest, head positions + hands and feet targets (bike-local); knee/elbow solved by IK
function poseRider(R, P) {
  const { parts } = R;
  const pel = P.pelvis, chest = P.chest;
  parts.pelvis.position.copy(pel); parts.pelvis.scale.set(11, 9, 14.5);
  parts.chest.position.copy(chest); parts.chest.scale.set(11.5, 13, 18);
  const up = chest.clone().sub(pel).normalize();
  parts.chest.quaternion.setFromUnitVectors(V(0, 1, 0), up); parts.pelvis.quaternion.copy(parts.chest.quaternion);
  place(parts.waist, pel.clone().addScaledVector(up, 4), chest.clone().addScaledVector(up, -4));
  const neckA = chest.clone().addScaledVector(up, 12), headC = P.head;
  place(parts.neck, neckA, headC.clone().addScaledVector(headC.clone().sub(neckA).normalize(), -7));
  parts.head.position.copy(headC); parts.head.scale.set(0.95, 1.12, 0.9);
  parts.head.quaternion.setFromUnitVectors(V(0, 1, 0), headC.clone().sub(neckA).normalize());
  for (const sd of [-1, 1]) {
    const L = parts.limbs[sd];
    const hip = pel.clone().add(V(0, -2, sd * 9.5));
    const ank = P.feet[sd];
    const { joint: kn, end: an } = ik(hip, ank, L_TH, L_SH, V(1, 0.15, sd * 0.12));
    L.hip.position.copy(hip); place(L.th, hip, kn); L.knee.position.copy(kn); place(L.sh, kn, an); L.ank.position.copy(an);
    const toe = P.toes ? P.toes[sd] : an.clone().add(V(9, -4, 0));
    L.foot.position.copy(an.clone().lerp(toe, 0.5)).add(V(0, -1.6, 0)); L.foot.scale.set(an.distanceTo(toe) + 5, 5.4, 7.4);
    L.foot.quaternion.setFromUnitVectors(V(1, 0, 0), toe.clone().sub(an).normalize());
    const shd = chest.clone().addScaledVector(up, 7).add(V(0, 0, sd * 18.5));
    const { joint: el, end: wr } = ik(shd, P.hands[sd], L_UA, L_FA, V(-0.4, -0.7, sd * 0.6));
    L.shd.position.copy(shd); place(L.ua, shd, el); L.elb.position.copy(el); place(L.fa, el, wr); L.hand.position.copy(wr);
  }
}

export function buildBike({ rider = true } = {}) {
  const g = new THREE.Group();
  const F = M.frame;
  const rear = wheel(g, AX_R), front = new THREE.Group(); g.add(front);
  // steering assembly pivots about the head tube axis
  const steerAxis = HT_TOP.clone().sub(HT_BOT).normalize();
  const fw = wheel(front, AX_F);
  // frame tubes
  bar(BB, HT_BOT.clone().add(V(-0.6, 1.2, 0)), 1.75, F, g, 24);
  bar(ST_TOP.clone().add(V(-0.1, 0, 0)), BB, 1.5, F, g, 24);
  bar(ST_TOP.clone().add(V(0.4, -3.2, 0)), HT_TOP.clone().add(V(0.4, -2.2, 0)), 1.45, F, g, 24);
  bar(HT_BOT, HT_TOP, 1.9, F, g, 24);
  add(new THREE.SphereGeometry(1.9, 20, 14), F, g).position.copy(HT_TOP);
  add(new THREE.SphereGeometry(1.9, 20, 14), F, g).position.copy(HT_BOT);
  add(new THREE.SphereGeometry(1.75, 20, 14), F, g).position.copy(BB);
  const bbShell = add(new THREE.CylinderGeometry(2.1, 2.1, 7.2, 24), F, g); bbShell.rotation.x = Math.PI / 2; bbShell.position.copy(BB);
  for (const sd of [-1, 1]) {
    tube([BB.clone().add(V(-2, -0.4, sd * 3)), BB.clone().add(V(-16, 1.0, sd * 5.6)), AX_R.clone().add(V(1.6, 0.3, sd * 6.3))], 0.95, F, g, 24, 12);
    tube([ST_TOP.clone().add(V(-0.8, -2.5, sd * 1.4)), ST_TOP.clone().add(V(-14, -22, sd * 4.4)), AX_R.clone().add(V(1.2, 1.4, sd * 6.3))], 0.82, F, g, 24, 12);
    const dp = add(new RoundedBoxGeometry(4.6, 3.4, 0.5, 2, 0.2), F, g); dp.position.copy(AX_R).add(V(1.0, 0.6, sd * 6.5));
  }
  // A pair of painted bands wrapped around the down tube.
  const axis=HT_BOT.clone().add(V(-.6,1.2,0)).sub(BB).normalize();
  for(const [at,width,mat] of [[42,3,M.accent],[46,1.1,M.plinth]]){
    bar(BB.clone().addScaledVector(axis,at),BB.clone().addScaledVector(axis,at+width),1.79,mat,g,28);
  }
  // seat post + saddle
  const stDir = ST_TOP.clone().sub(BB).normalize();
  bar(ST_TOP.clone().addScaledVector(stDir, -3), SADDLE.clone().add(V(3.2, -2.5, 0)), 1.35, M.alu, g, 20);
  const clampR = add(new THREE.TorusGeometry(1.75, 0.5, 8, 24), std('#202022', 0.4, 0.6), g); clampR.position.copy(ST_TOP); clampR.quaternion.setFromUnitVectors(V(0, 0, 1), stDir);
  const sad = add(saddleGeo(), M.leather, g); sad.position.copy(SADDLE).add(V(1, -1.2, 0)); sad.rotation.z = -0.03;
  for (const sd of [-1, 1]) tube([SADDLE.clone().add(V(-9, -2.2, sd * 2.6)), SADDLE.clone().add(V(0, -3.6, sd * 1.4)), SADDLE.clone().add(V(8, -2.2, sd * 0.8))], 0.3, M.steel, g, 16, 8);
  // fork, steerer, stem, bar (on the steering group)
  const crown = HT_BOT.clone().addScaledVector(steerAxis, -1.5);
  for (const sd of [-1, 1]) tube([crown.clone().add(V(0, 0, sd * 4.0)), crown.clone().add(V(4.0, -14, sd * 4.8)), AX_F.clone().add(V(-0.4, 3, sd * 5.4)), AX_F.clone().add(V(0, 0, sd * 5.4))], 1.05, F, front, 30, 12);
  add(new RoundedBoxGeometry(4.2, 2.2, 10.6, 2, 0.6), F, front).position.copy(crown).add(V(0, 0.2, 0));
  const steerTop = HT_TOP.clone().addScaledVector(steerAxis, 4.2);
  bar(HT_TOP, steerTop, 1.45, std('#1c1c1e', 0.4, 0.5), front, 20);
  const stemEnd = steerTop.clone().add(V(8.6, 1.8, 0));
  bar(steerTop.clone().add(V(-0.8, -1.2, 0)), stemEnd, 1.35, std('#1c1c1e', 0.4, 0.5), front, 20);
  const bc = add(new THREE.CylinderGeometry(1.7, 1.7, 4.4, 20), std('#1c1c1e', 0.4, 0.5), front); bc.rotation.x = Math.PI / 2; bc.position.copy(stemEnd);
  const barPts = []; for (const sd of [-1, 1]) {}
  tube([V(GRIP.x - 3, GRIP.y, -GRIP.z - 3), V(GRIP.x - 1, GRIP.y, -GRIP.z + 4), V(stemEnd.x - 0.2, stemEnd.y + 1.6, -9), V(stemEnd.x, stemEnd.y, 0), V(stemEnd.x - 0.2, stemEnd.y + 1.6, 9), V(GRIP.x - 1, GRIP.y, GRIP.z - 4), V(GRIP.x - 3, GRIP.y, GRIP.z + 3)], 1.1, std('#1c1c1e', 0.35, 0.6), front, 60, 12);
  for (const sd of [-1, 1]) {
    const gp = add(new THREE.CylinderGeometry(1.6, 1.6, 11.5, 20), M.leather, front); gp.rotation.x = Math.PI / 2; gp.rotation.y = -sd * 0.22; gp.position.set(GRIP.x - 2.2, GRIP.y, sd * (GRIP.z - 1.3));
    const lv = tube([V(GRIP.x + 0.6, GRIP.y + 0.6, sd * (GRIP.z - 7.4)), V(GRIP.x + 5.4, GRIP.y - 0.4, sd * (GRIP.z - 4.2)), V(GRIP.x + 4.0, GRIP.y - 0.6, sd * (GRIP.z + 1.8))], 0.42, M.alu, front, 16, 8);
  }
  // bell-free, cable-light; a small front light
  const lamp = add(new THREE.CylinderGeometry(1.6, 1.3, 3.4, 20), std('#1c1c1e', 0.4, 0.5), front); lamp.rotation.z = Math.PI / 2; lamp.position.copy(crown).add(V(5.2, 1.0, 0));
  add(new THREE.CircleGeometry(1.35, 20), std('#ffffff', 0.1, 0, { emissive: '#fff6e0', emissiveIntensity: 0.6 }), front).position.copy(crown).add(V(6.95, 1.0, 0)), front.children[front.children.length - 1].rotation.y = Math.PI / 2;
  // drivetrain: chainring + crank arms + pedals (rotate together), rear cog, chain
  const crank = new THREE.Group(); crank.position.copy(BB); g.add(crank);
  {
    const teeth = []; const NT = 44, R0 = 9.6;
    for (let i = 0; i < NT; i++) { const a0 = i / NT * Math.PI * 2, a1 = (i + 0.5) / NT * Math.PI * 2; teeth.push([Math.cos(a0) * (R0 - 0.35), Math.sin(a0) * (R0 - 0.35)], [Math.cos(a0 + 0.03) * (R0 + 0.35), Math.sin(a0 + 0.03) * (R0 + 0.35)], [Math.cos(a1 - 0.03) * (R0 + 0.35), Math.sin(a1 - 0.03) * (R0 + 0.35)], [Math.cos(a1) * (R0 - 0.35), Math.sin(a1) * (R0 - 0.35)]); }
    const holes = []; for (let k = 0; k < 5; k++) { const a0 = k / 5 * Math.PI * 2 + 0.3, pts = []; for (let i = 0; i <= 8; i++) { const a = a0 + 0.9 * i / 8; pts.push([Math.cos(a) * 7.6, Math.sin(a) * 7.6]); } for (let i = 8; i >= 0; i--) { const a = a0 + 0.9 * i / 8; pts.push([Math.cos(a) * 3.6, Math.sin(a) * 3.6]); } holes.push(pts); }
    const ring = flatGeo(teeth, holes, 0.4, 0.05, 4); ring.rotateX(Math.PI / 2);
    add(ring, M.steel, crank).position.z = 4.6;
  }
  const pedals = [];
  for (const sd of [-1, 1]) {
    const arm = new THREE.Group(); arm.rotation.z = sd > 0 ? 0 : Math.PI; crank.add(arm);
    const ag = flatGeo([...circlePts(0, 0, 1.6, 16, Math.PI / 2, Math.PI * 1.5), ...circlePts(17, 0, 1.1, 16, -Math.PI / 2, Math.PI / 2)], [], 1.2, 0.3);
    ag.rotateX(Math.PI / 2); add(ag, M.alu, arm).position.z = sd * 5.9 - 0.6;
    const ped = new THREE.Group(); ped.position.set(17, 0, sd * 9.6); arm.add(ped);
    add(new RoundedBoxGeometry(7.6, 1.6, 8.4, 2, 0.4), std('#222225', 0.6, 0.3), ped);
    add(new THREE.CylinderGeometry(0.55, 0.55, 3.0, 10), M.steel, ped).rotation.x = Math.PI / 2, ped.children[ped.children.length - 1].position.z = -sd * 4.8;
    pedals.push({ arm, ped, sd });
  }
  const cog = add(new THREE.CylinderGeometry(4.0, 4.0, 0.3, 28), M.steel, rear.spin); cog.rotation.x = Math.PI / 2; cog.position.z = 4.6;
  {
    const c = [], rR = 4.1, rF = 9.8, a = BB.clone().setZ(4.6), b = AX_R.clone().setZ(4.6);
    const d = b.clone().sub(a), ang = Math.atan2(d.y, d.x), off = Math.asin((rF - rR) / d.length());
    for (let i = 0; i <= 24; i++) { const t = ang + Math.PI / 2 + off + (Math.PI - 2 * off) * i / 24; c.push(V(a.x + Math.cos(t) * rF, a.y + Math.sin(t) * rF, 4.6)); }
    for (let i = 0; i <= 18; i++) { const t = ang - Math.PI / 2 - off + (Math.PI + 2 * off) * i / 18 + Math.PI; c.push(V(b.x + Math.cos(t) * rR, b.y + Math.sin(t) * rR, 4.6)); }
    tube(c.concat([c[0]]), 0.32, std('#3a3a3c', 0.45, 0.8), g, 160, 6);
  }
  // mudguards
  for (const [w, at, a0, a1] of [[rear, AX_R, 0.95 + Math.PI / 2, 3.55 + Math.PI / 2], [fw, AX_F, -0.25 + Math.PI / 2, 2.35 + Math.PI / 2]]) {
    const gd = new THREE.CylinderGeometry(36.4, 36.4, 4.8, 64, 1, true, a0, a1 - a0); gd.rotateX(Math.PI / 2);
    const m = add(gd, std('#1f2021', 0.42, 0.3, { side: THREE.DoubleSide }), at === AX_R ? g : front); m.position.copy(at);
  }
  // kickstand (folded along the left chainstay by default)
  const kick = new THREE.Group(); kick.position.copy(BB).add(V(-6, -2.5, -4.2)); g.add(kick);
  bar(V(0, 0, 0), V(0, -24.5, 0), 0.75, std('#2a2a2c', 0.4, 0.6), kick, 12);
  add(new RoundedBoxGeometry(3.2, 0.6, 2.2, 2, 0.2), M.rubber, kick).position.y = -24.8;
  kick.rotation.z = -1.42; kick.rotation.x = 0.0;
  const lock = buildLock(g);
  const shadow = blob(150, 46, g, 0.05, 0.75);
  const data = { rear, front, fw, steerAxis, crank, pedals, kick, lock, shadow, rider: null, wheelA: 0, crankA: 0,
    pts: { lock: lock.L.position.clone().add(V(-2, 3, 0)), led: lock.L.position.clone(), saddle: SADDLE.clone(), rearHub: AX_R.clone(), frontHub: AX_F.clone() } };
  if (rider) data.rider = buildRider(g);
  g.userData = data;
  return g;
}

// ------------------------------------------------------------------ per-frame state
// wheelA: wheel angle (rad, + = rolling forwards); crankA; open: shackle 0..1; ledOk: 0 red → 1 green; mount: 0 straddling/feet down → 1 seated pedalling; steer (rad)
export function setBike(g, { wheelA = 0, crankA = 0, open = 0, ledOk = 0, mount = 1, steer = 0, kick = 0, lean = 0 }) {
  const d = g.userData;
  d.rear.spin.rotation.z = -wheelA; d.fw.spin.rotation.z = -wheelA;
  d.front.position.set(0, 0, 0); d.front.quaternion.setFromAxisAngle(d.steerAxis, steer);
  // rotate the steering group about the head tube axis through HT_BOT
  const p = HT_BOT.clone(); d.front.position.copy(p).sub(p.clone().applyQuaternion(d.front.quaternion));
  d.crank.rotation.z = -crankA;
  for (const pd of d.pedals) pd.ped.rotation.z = crankA - pd.arm.rotation.z;   // pedals stay level
  // shackle springs open along the lock's axis with a small overshoot
  const o = open <= 0 ? 0 : open >= 1 ? 1 : 1 - Math.cos(open * Math.PI * 2.4) * Math.exp(-5.2 * open);
  d.lock.sh.position.y = 9.6 * o;   // lock-local; the lock group is scaled
  d.lock.ledMat.emissive.set(ledOk > 0.5 ? '#2fd36a' : '#ff4a26'); d.lock.ledMat.emissiveIntensity = ledOk > 0.5 ? 1.6 : 1.0;
  d.kick.rotation.z = mix(-1.42, -0.32, kick); d.kick.rotation.x = mix(0, 0.42, kick);
  g.rotation.x = lean;
  if (d.rider) {
    // pedal positions in bike space
    const ped = (sd) => { const a = (sd > 0 ? 0 : Math.PI) + crankA; return BB.clone().add(V(Math.cos(-a) * 17, Math.sin(-a) * 17, sd * 10.5)); };
    const seated = {
      pelvis: SADDLE.clone().add(V(1.5, 9.5, 0)), chest: SADDLE.clone().add(V(29, 41, 0)), head: SADDLE.clone().add(V(43, 62, 0)),
      feet: { [-1]: ped(-1).add(V(-5.5, 6.5, 0)), 1: ped(1).add(V(-5.5, 6.5, 0)) }, toes: { [-1]: ped(-1).add(V(4.5, 2.4, 0)), 1: ped(1).add(V(4.5, 2.4, 0)) },
      hands: { [-1]: GRIP.clone().add(V(-2, 1.5, -2 * GRIP.z + 2)), 1: GRIP.clone().add(V(-2, 1.5, -2)) },
    };
    const stand = {
      pelvis: SADDLE.clone().add(V(13, 1.5, 0)), chest: SADDLE.clone().add(V(33, 41, 0)), head: SADDLE.clone().add(V(43, 64, 0)),
      feet: { [-1]: V(-3, 7.5, -21), 1: ped(1).add(V(-5.5, 6.5, 0)) }, toes: { [-1]: V(9, 1.6, -22), 1: ped(1).add(V(4.5, 2.4, 0)) },
      hands: seated.hands,
    };
    const k = sm(clamp(mount));
    const L = (a, b) => a.clone().lerp(b, k);
    const P = { pelvis: L(stand.pelvis, seated.pelvis), chest: L(stand.chest, seated.chest), head: L(stand.head, seated.head), feet: {}, toes: {}, hands: seated.hands };
    for (const sd of [-1, 1]) {
      const lift = sd < 0 ? Math.sin(Math.PI * k) * 9 : 0;
      P.feet[sd] = L(stand.feet[sd], seated.feet[sd]).add(V(0, lift, 0)); P.toes[sd] = L(stand.toes[sd], seated.toes[sd]).add(V(0, lift, 0));
    }
    // hands follow the steering
    for (const sd of [-1, 1]) P.hands[sd] = P.hands[sd].clone().sub(HT_BOT).applyQuaternion(d.front.quaternion).add(HT_BOT);
    poseRider(d.rider, P);
  }
}
