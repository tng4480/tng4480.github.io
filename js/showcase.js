// The showcase: the small projects stand on a museum plinth, each a working model under a glass cloche. The visitor picks
// one; its cloche lifts, the camera moves in and the model does its job (a short self-running animation, k 0 → 1).
// Items are a list: add or remove one and the plinth, spacing and framing follow. cm; slot-local: the top of the
// turntable puck is y = 0, x across, z towards the viewer.
import { THREE, RoundedBoxGeometry, mergeGeometries, add, blob, std, canvasTex, V, clamp, lin, sm, mix, hash, ein, eout, eio, lathe } from './kit.js';
import { PRIZES } from './prizes.js';

const F = (w, s) => `${w} ${s}px Geist, system-ui, sans-serif`;
const FM = (w, s) => `${w} ${s}px "Geist Mono", ui-monospace, monospace`;
const INK = '#151517', SIG = '#ff4a26';
export const SHOW = { FH: 40, RISE: 38, TD: 32, PITCH: 35.5, R: 13.4, DH: 28, MS: 1.12 };   // front tier height, the back tier's rise above it, tier depth, slot pitch, cloche radius and height

// ------------------------------------------------------------------ shared materials
const lacquer = new THREE.MeshPhysicalMaterial({ color: '#f6f5f2', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.22 });
const plinthM = std('#f5f4f0', 0.62);
const anod = new THREE.MeshPhysicalMaterial({ color: '#1d1e21', roughness: 0.36, metalness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.35 });
const dark = std('#1f2023', 0.45, 0.3);
const brass = std('#c9a35d', 0.3, 1);
const blockM = new THREE.MeshPhysicalMaterial({ color: '#2a2b2f', roughness: 0.36, metalness: 0.75, clearcoat: 0.3, clearcoatRoughness: 0.4 });
const ledM = (c) => new THREE.MeshStandardMaterial({ color: '#111', emissive: c, emissiveIntensity: 0.15, roughness: 0.3 });
// glass: mostly clear face-on, brighter at grazing angles and wherever it catches a reflection
function glassMat(side, tint = '#ffffff') {
  const m = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, depthWrite: false, side, envMapIntensity: 2.4 });
  m.userData.glass = true;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.4);
      float hi = smoothstep(0.25, 0.9, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)));
      diffuseColor.a = clamp(0.02 + 0.3 * fr + 0.55 * hi, 0.0, 0.8);
      #include <opaque_fragment>`);
  };
  return m;
}
const glassBack = glassMat(THREE.BackSide), glassFront = glassMat(THREE.FrontSide);

// the cloche: a straight wall with a domed top and a knob
function domeGeo(R, H) {
  const pts = [[R, 0]], cap = H - R;
  pts.push([R, cap]);
  for (let i = 1; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; pts.push([R * Math.cos(a), cap + R * Math.sin(a)]); }
  return lathe(pts.map(([r, y]) => [Math.max(0.001, r), y]), 56);
}

// ------------------------------------------------------------------ 1 · robot arm (MuJoCo), picks up a bottle and flips it
const checkerTex = canvasTex(512, 384, (g, w, h) => {
  const n = 8, cs = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? '#33495e' : '#1f3042'; g.fillRect(i * cs, j * cs, cs, cs); }
  g.strokeStyle = 'rgba(190,210,230,.35)'; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * cs, 0); g.lineTo(i * cs, h); g.stroke(); }
  for (let j = 0; j <= 6; j++) { g.beginPath(); g.moveTo(0, j * cs); g.lineTo(w, j * cs); g.stroke(); }
});
const L1 = 7, L2 = 6.2, LH = 2.6, ARM_X = -5.6, T0 = 0.6, SHH = 4.9;
const BOT = { H: 5.6, X0: 3.3, X1: 8.1 };
// hand keyframes: k, grip centre x, y, hand angle (rotation.z of the hand; -π/2 points along +x), grip (0 open → 1 shut)
const HP = -Math.PI / 2;
const ARM_KEYS = [
  [0.0, -0.6, 12.2, HP + 0.55, 0], [0.12, 0.6, 4.4, HP, 0], [0.2, BOT.X0, T0 + BOT.H / 2, HP, 0], [0.26, BOT.X0, T0 + BOT.H / 2, HP, 1],
  [0.36, 1.6, 8.6, HP - 0.75, 1], [0.425, 3.0, 10.8, HP + 0.95, 1], [0.5, 2.6, 11.2, HP + 1.05, 0], [0.74, -0.6, 12.2, HP + 0.55, 0], [1, -0.6, 12.2, HP + 0.55, 0],
];
const REL = 0.405, LAND = 0.6;
function handAt(k) {
  let i = 0; while (i < ARM_KEYS.length - 2 && k > ARM_KEYS[i + 1][0]) i++;
  const a = ARM_KEYS[i], b = ARM_KEYS[i + 1], t = sm(lin(k, a[0], b[0]));
  return { x: mix(a[1], b[1], t), y: mix(a[2], b[2], t), psi: mix(a[3], b[3], t), grip: mix(a[4], b[4], t) };
}
function buildArm() {
  const g = new THREE.Group();
  add(new RoundedBoxGeometry(21, T0, 15, 2, 0.2), new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.62 }), g).position.y = T0 / 2;
  const white = new THREE.MeshPhysicalMaterial({ color: '#f4f4f1', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const base = new THREE.Group(); base.position.set(ARM_X, T0, 0); g.add(base);
  add(new THREE.CylinderGeometry(2.2, 2.4, 0.9, 36), dark, base).position.y = 0.45;
  add(new THREE.CylinderGeometry(1.45, 1.65, 3.4, 36), white, base).position.y = 2.6;
  const cap = (r, l, p) => { const m = add(new THREE.CylinderGeometry(r, r, l, 28), dark, p); m.rotation.x = Math.PI / 2; return m; };
  const j1 = new THREE.Group(); j1.position.y = SHH; base.add(j1); cap(1.3, 3.1, j1);
  add(new THREE.CapsuleGeometry(0.95, L1 - 1.2, 6, 20), white, j1).position.y = L1 / 2;
  const j2 = new THREE.Group(); j2.position.y = L1; j1.add(j2); cap(1.1, 2.7, j2);
  add(new THREE.CapsuleGeometry(0.8, L2 - 1.1, 6, 20), white, j2).position.y = L2 / 2;
  const j3 = new THREE.Group(); j3.position.y = L2; j2.add(j3); cap(0.8, 2.2, j3);
  // the Franka hand: a dark flange, a wide white body, two dark fingers
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 20), dark, j3).position.y = 0.3;
  add(new RoundedBoxGeometry(1.25, 1.15, 3.4, 3, 0.4), white, j3).position.y = 1.05;
  const fingers = [1, -1].map((s) => { const f = add(new RoundedBoxGeometry(0.55, 2.0, 0.36, 2, 0.12), std('#2a2b2f', 0.45, 0.2), j3); f.position.set(0, LH, s * 1.35); return f; });
  for (const jg of [j1, j2]) add(new THREE.CylinderGeometry(jg === j1 ? 1.36 : 1.16, jg === j1 ? 1.36 : 1.16, 0.5, 28), white, jg).rotation.x = Math.PI / 2;
  // the bottle: rigid (the flips that worked used a 350 g rigid bottle; a part-filled one never landed), an orange label
  const bottle = new THREE.Group(); g.add(bottle);
  const prof = [[0.001, 0], [0.92, 0], [1.04, 0.12], [1.08, 0.4], [1.0, 0.9], [1.08, 1.4], [1.08, 3.5], [1.0, 3.95], [0.62, 4.6], [0.46, 4.86], [0.46, 5.08]];
  const shell = add(lathe(prof.map(([r, y]) => [r, y - BOT.H / 2]), 36), new THREE.MeshPhysicalMaterial({ color: '#dfe9f1', roughness: 0.2, transmission: 0, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0 }), bottle);
  const label = add(new THREE.CylinderGeometry(1.09, 1.09, 1.1, 36, 1, true), std(SIG, 0.5), bottle); label.position.y = 2.5 - BOT.H / 2;
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.55, 24), std('#2f6fd6', 0.4), bottle).position.y = 5.08 + 0.27 - BOT.H / 2;
  blob(26, 20, g, T0 + 0.02, 0.35);
  const bShadow = blob(4, 4, g, T0 + 0.03, 0.8);
  // the throw planner's pick: the release it chose, drawn as the arc the bottle will fly
  const arcM = new THREE.MeshBasicMaterial({ color: SIG, transparent: true, opacity: 0, depthWrite: false }), arcG = new THREE.SphereGeometry(0.17, 8, 6), arc = [];
  { const hr = handAt(REL), P0 = V(hr.x, hr.y, 0), yl = T0 + BOT.H / 2, hh = 19 - (P0.y + yl) / 2;
    for (let i = 1; i < 16; i++) { const t = i / 16, m = add(arcG, arcM, g, { cast: false }); m.position.set(mix(P0.x, BOT.X1, t), (1 - t) * P0.y + t * yl + 4 * hh * t * (1 - t), 0); arc.push(m); } }
  const S = V(ARM_X, T0 + SHH, 0);
  function pose(h) {
    const dir = V(-Math.sin(h.psi), Math.cos(h.psi), 0), W = V(h.x, h.y, 0).addScaledVector(dir, -LH);
    const dx = W.x - S.x, dy = W.y - S.y, d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 0.05, L1 + L2 - 0.05);
    const aW = Math.atan2(-dx, dy), al = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const a1 = aW + al, E = V(S.x - L1 * Math.sin(a1), S.y + L1 * Math.cos(a1), 0), a2 = Math.atan2(-(W.x - E.x), W.y - E.y);
    j1.rotation.z = a1; j2.rotation.z = a2 - a1; j3.rotation.z = h.psi - a2;
    fingers.forEach((f, i) => { f.position.z = (i ? -1 : 1) * mix(1.4, 1.12, h.grip); });
  }
  function anim(k) {
    const h = handAt(k); pose(h);
    let bp, ba = 0;
    if (k < 0.26) bp = V(BOT.X0, T0 + BOT.H / 2, 0);
    else if (k < REL) { bp = V(h.x, h.y, 0); ba = h.psi - HP; }
    else {
      const hr = handAt(REL), P0 = V(hr.x, hr.y, 0), b0 = hr.psi - HP, t = lin(k, REL, LAND), yl = T0 + BOT.H / 2, apex = 19;
      const hh = apex - (P0.y + yl) / 2;
      bp = V(mix(P0.x, BOT.X1, t), (1 - t) * P0.y + t * yl + 4 * hh * t * (1 - t), 0);
      ba = mix(b0, Math.PI * 2, 1 - Math.pow(1 - t, 1.25));
      const w = lin(k, LAND, LAND + 0.1); if (w > 0) ba = Math.PI * 2 + 0.16 * Math.sin(w * Math.PI * 3) * (1 - w);
    }
    bottle.position.copy(bp); bottle.rotation.z = ba;
    const air = Math.max(0, bp.y - (T0 + BOT.H / 2)); bShadow.position.x = bp.x; bShadow.scale.setScalar(1 + air * 0.08); bShadow.material.opacity = 0.75 * Math.exp(-air / 6);
    arcM.opacity = 0.85 * sm(lin(k, 0.27, 0.33)) * (1 - sm(lin(k, 0.58, 0.68)));
    arc.forEach((m, i) => { m.visible = arcM.opacity > 0.01 && lin(k, 0.27, 0.35) * 16 > i; });
  }
  anim(0);
  return { g, anim, pts: { arm: () => V(ARM_X + 2.5, T0 + SHH + 4.5, 0), bottle: () => bottle.position.clone().add(V(1.1, 1.2, 0)), arc: () => arc[5].position.clone(), floor: () => V(-7.5, T0, 6.5) } };
}

// ------------------------------------------------------------------ 2 · Krillion bot: a split-flap guess, then the game's autocorrect
const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ ', AC = 9, AR = 3, CW = 120, CHH = 206;
const flapTex = canvasTex(AC * CW, AR * CHH, (x) => {
  for (let i = 0; i < CH.length; i++) {
    const cx = (i % AC) * CW, cy = Math.floor(i / AC) * CHH;
    x.fillStyle = '#1c1c1f'; x.beginPath(); x.roundRect(cx + 3, cy + 3, CW - 6, CHH - 6, 10); x.fill();
    x.fillStyle = '#f3f2ee'; x.font = FM(500, 150); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(CH[i], cx + CW / 2, cy + CHH / 2 + 8);
    x.fillStyle = '#0b0b0c'; x.fillRect(cx, cy + CHH / 2 - 2, CW, 4);
  }
});
const GARBLE = 'HANDER', ANSWER = 'XANDER', WRONG = 0;   // a real accepted guess from the bot's live runs (HANDOFF.md): 85 points
function buildKrill() {
  const g = new THREE.Group();
  const n = GARBLE.length, mw = 2.12, gap = 0.16, mh = 3.6, tot = n * mw + (n - 1) * gap;
  const hous = new THREE.Group(); hous.position.set(0, 2.4 + 3.1, -2.6); g.add(hous);
  add(new RoundedBoxGeometry(tot + 2.2, 6.2, 4.2, 4, 0.55), lacquer, hous);
  const face = add(new RoundedBoxGeometry(tot + 0.8, mh + 0.8, 0.3, 2, 0.15), std('#0e0e10', 0.6), hous); face.position.z = 2.0;
  for (const x of [-tot / 2 + 1.6, tot / 2 - 1.6]) { const f = add(new RoundedBoxGeometry(1.6, 2.4, 3.2, 2, 0.3), dark, g); f.position.set(x, 1.2, -2.6); }
  const lamps = [['#ffb020', tot / 2 - 0.6], ['#22c55e', tot / 2 + 0.4]].map(([c, x]) => { const m = add(new THREE.SphereGeometry(0.32, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), ledM(c), hous); m.position.set(x - 0.6, 3.1, 1.0); return m; });
  const quadUV = (geo, c, half) => {   // half 1: top half of the char, 0: bottom half
    const i = CH.indexOf(c), u0 = (i % AC) / AC, u1 = u0 + 1 / AC, r = Math.floor(i / AC), vb = 1 - (r + 1) / AR, vt = 1 - r / AR, vm = (vb + vt) / 2;
    const [va, vv] = half ? [vm, vt] : [vb, vm], uv = geo.attributes.uv, o = geo.userData.uv0;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, mix(u0, u1, o[j * 2]), mix(va, vv, o[j * 2 + 1]));
    uv.needsUpdate = true;
  };
  const halfGeo = (back) => { const q = new THREE.PlaneGeometry(mw, mh / 2 - 0.04); if (back) q.rotateX(Math.PI); q.translate(0, mh / 4 + 0.02, 0); q.userData.uv0 = [...q.attributes.uv.array]; return q; };
  const mods = [];
  for (let i = 0; i < n; i++) {
    const mat = new THREE.MeshStandardMaterial({ map: flapTex, roughness: 0.5, side: THREE.FrontSide });
    const m = new THREE.Group(); m.position.set(-tot / 2 + mw / 2 + i * (mw + gap), 0, 2.25); hous.add(m);
    const top = new THREE.Mesh(halfGeo(false), mat), bot = new THREE.Mesh(halfGeo(false), mat); bot.geometry.translate(0, -mh / 2 - 0.04, 0);
    const flap = new THREE.Group(), ff = new THREE.Mesh(halfGeo(false), mat), fb = new THREE.Mesh(halfGeo(true), mat);
    flap.position.z = 0.05; ff.position.z = 0.003; fb.position.z = -0.003; flap.add(ff, fb); m.add(top, bot, flap);
    const seq = [' ']; for (let j = 0; j < 4; j++) seq.push(CH[Math.floor(hash(i * 7.3 + j * 1.9) * 26)]); seq.push(GARBLE[i]);
    if (i === WRONG) for (let c = CH.indexOf(GARBLE[i]) + 1; c <= CH.indexOf(ANSWER[i]); c++) seq.push(CH[c]);
    mods.push({ top, bot, ff, fb, flap, mat, seq, st: '' });
  }
  // three models, each smaller than the last; the smallest one plays
  const sizeTex = canvasTex(3 * 160, 96, (x) => ['360M', '135M', '1.39M'].forEach((t, i) => { x.fillStyle = '#2a2b2f'; x.fillRect(i * 160, 0, 160, 96); x.fillStyle = '#f3f2ee'; x.font = FM(600, 40); x.textAlign = 'center'; x.fillText(t, i * 160 + 80, 62); }));
  const blocks = [[-5.2, 4.4], [-0.6, 3.4], [3.2, 2.4]].map(([x, s], i) => {
    const b = new THREE.Group(); b.position.set(x, 0, 5.2); g.add(b);
    add(new RoundedBoxGeometry(s, s * 0.82, s, 2, 0.22), blockM, b).position.y = s * 0.41;
    const tg = new THREE.PlaneGeometry(s * 0.86, s * 0.86 * 0.6), uv = tg.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / 3);
    const tp = add(tg, new THREE.MeshStandardMaterial({ map: sizeTex, roughness: 0.6 }), b, { cast: false }); tp.rotation.x = -Math.PI / 2; tp.position.y = s * 0.82 + 0.01;
    const led = add(new RoundedBoxGeometry(s * 0.5, 0.16, 0.06, 1, 0.03), ledM(i === 2 ? SIG : '#ffffff'), b); led.position.set(0, s * 0.2, s / 2 + 0.02);
    return { b, led, s };
  });
  // the score, printed on the housing's top once the guess is accepted
  const scoreTex = canvasTex(256, 96, (x) => { x.fillStyle = '#151517'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#8dff9e'; x.font = FM(600, 46); x.fillText('+85', 22, 64); x.fillStyle = '#9a9a9f'; x.font = FM(500, 22); x.fillText('PTS', 150, 62); });
  const score = add(new THREE.PlaneGeometry(4.0, 1.5), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: scoreTex, emissiveIntensity: 0.06, roughness: 0.4 }), hous, { cast: false });
  score.rotation.x = -Math.PI / 2; score.position.set(-tot / 2 + 2.6, 3.11, 0.4);
  blob(28, 20, g, 0.02, 0.4);
  function anim(k) {
    score.material.emissiveIntensity = 0.06 + 0.94 * sm(lin(k, 0.8, 0.86));
    mods.forEach((m, i) => {
      const s0 = 0.08 + i * 0.034; let f = clamp((k - s0) / 0.034, 0, 5);
      if (i === WRONG) f += clamp((k - 0.62) / 0.13) * (m.seq.length - 6);
      const nIdx = Math.min(m.seq.length - 1, Math.floor(f)), frac = nIdx >= m.seq.length - 1 ? 0 : f - nIdx;
      const cur = m.seq[nIdx], nxt = m.seq[Math.min(m.seq.length - 1, nIdx + 1)], key = cur + nxt;
      if (key !== m.st) { m.st = key; quadUV(m.top.geometry, nxt, 1); quadUV(m.bot.geometry, cur, 0); quadUV(m.ff.geometry, cur, 1); quadUV(m.fb.geometry, nxt, 0); }
      m.flap.rotation.x = Math.PI * Math.pow(frac, 1.6);
      const bad = i === WRONG ? sm(lin(k, 0.48, 0.55)) * (1 - sm(lin(k, 0.64, 0.7))) : 0;
      m.mat.color.setRGB(1, mix(1, 0.62, bad), mix(1, 0.52, bad));
    });
    lamps[0].material.emissiveIntensity = 0.15 + 2.6 * sm(lin(k, 0.06, 0.1)) * (1 - sm(lin(k, 0.72, 0.76)));
    lamps[1].material.emissiveIntensity = 0.15 + 2.8 * sm(lin(k, 0.76, 0.8));
    blocks[2].led.material.emissiveIntensity = 0.15 + 2.4 * (k > 0.02 && k < 0.45 ? 0.5 + 0.5 * Math.sin(k * 90) : k >= 0.45 ? 1 : 0);
  }
  anim(0);
  return { g, anim, pts: { display: () => V(tot / 2 - 1.2, 2.4 + 3.1 + 3.1, -2.6), score: () => V(-tot / 2 + 1.2, 2.4 + 3.1 + 3.1, -2.2), wrong: () => V(-tot / 2 + mw / 2 + WRONG * (mw + gap), 2.4 + 3.1 - 1.8, 0), models: () => V(-5.2 - 2.2, 3.6, 5.2) } };
}

// ------------------------------------------------------------------ 3 · notes MCP + RAG: a card index, searched by meaning, feeding an agent
function buildNotes() {
  const g = new THREE.Group();
  const cab = new THREE.Group(); cab.position.set(-4.2, 0, -1.4); g.add(cab);
  const CWd = 13, CHt = 11.4, CD = 10.5, dw = 5.9, dh = 4.9;
  // carcass with two open bays per row; the drawers sit in them
  const shellG = [];
  shellG.push(new RoundedBoxGeometry(CWd, 0.7, CD, 2, 0.25).translate(0, CHt - 0.35, 0), new RoundedBoxGeometry(CWd, 0.7, CD, 2, 0.25).translate(0, 0.35 + 0.8, 0));
  for (const x of [-CWd / 2 + 0.35, CWd / 2 - 0.35, 0]) shellG.push(new RoundedBoxGeometry(x ? 0.7 : 0.5, CHt - 0.8, CD, 1, 0.2).translate(x, 0.8 + (CHt - 0.8) / 2, 0));
  shellG.push(new THREE.BoxGeometry(CWd - 0.6, 0.45, CD - 0.4).translate(0, 0.8 + 0.5 + dh + 0.22, 0).toNonIndexed(), new THREE.BoxGeometry(CWd - 0.6, CHt - 0.8, 0.4).translate(0, 0.8 + (CHt - 0.8) / 2, -CD / 2 + 0.2).toNonIndexed());
  add(mergeGeometries(shellG), lacquer, cab);
  for (const x of [-CWd / 2 + 1.2, CWd / 2 - 1.2]) for (const z of [-CD / 2 + 1.2, CD / 2 - 1.2]) add(new THREE.CylinderGeometry(0.45, 0.35, 0.8, 12), dark, cab).position.set(x, 0.4, z);
  const drawer = (x, y, open) => {
    const d = new THREE.Group(); d.position.set(x, y, 0); cab.add(d);
    add(new RoundedBoxGeometry(dw, dh, 0.5, 2, 0.18), lacquer, d).position.set(0, dh / 2, CD / 2 - 0.25);
    const fr = add(new THREE.BoxGeometry(2.2, 0.9, 0.12), brass, d); fr.position.set(0, dh * 0.7, CD / 2 + 0.05);
    add(new THREE.PlaneGeometry(1.9, 0.62), std('#f4eedc', 0.9), d, { cast: false }).position.set(0, dh * 0.7, CD / 2 + 0.12);
    const pull = add(new THREE.TorusGeometry(0.62, 0.13, 8, 20, Math.PI), brass, d); pull.rotation.x = Math.PI / 2; pull.rotation.z = Math.PI; pull.position.set(0, dh * 0.38, CD / 2 + 0.05);
    if (open) {
      const dl = CD - 1.4; const sides = [];
      sides.push(new THREE.BoxGeometry(dw - 0.4, 0.25, dl).translate(0, 0.25, CD / 2 - 0.5 - dl / 2));
      for (const sx of [-1, 1]) sides.push(new THREE.BoxGeometry(0.22, dh * 0.62, dl).translate(sx * (dw / 2 - 0.31), dh * 0.31 + 0.1, CD / 2 - 0.5 - dl / 2));
      sides.push(new THREE.BoxGeometry(dw - 0.4, dh * 0.62, 0.22).translate(0, dh * 0.31 + 0.1, CD / 2 - 0.5 - dl + 0.11));
      add(mergeGeometries(sides), std('#efe6d2', 0.75), d);
    }
    return d;
  };
  const by0 = 0.8 + 0.25, by1 = by0 + dh + 0.45;
  drawer(-dw / 2 - 0.2, by0, false); drawer(dw / 2 + 0.2, by0, false); drawer(-dw / 2 - 0.2, by1, false);
  const D = drawer(dw / 2 + 0.2, by1, true);
  // index cards in the open drawer, with coloured tabs; two of them are the ones it finds
  const cardM = std('#fbfaf5', 0.85), tabCols = ['#5cc8ff', '#c4e85a', '#b8a0ff', '#ffc53d'];
  const cards = [], NC = 20, HIT = [6, 13];
  for (let i = 0; i < NC; i++) {
    const c = new THREE.Group(); D.add(c);
    const base = V(0, 0.4, CD / 2 - 1.3 - i * 0.42); c.position.copy(base);
    add(new THREE.BoxGeometry(dw - 1.0, dh * 0.74, 0.05), cardM, c, { cast: false }).position.y = dh * 0.37;
    const hit = HIT.includes(i), tab = add(new THREE.BoxGeometry(1.1, 0.5, 0.055), std(hit ? SIG : tabCols[i % 4], 0.6), c, { cast: false });
    tab.position.set(((i % 3) - 1) * 1.5, dh * 0.74 + 0.25, 0);
    // a few ruled lines on the face
    cards.push({ c, base, hit, tab });
  }
  // the agent it serves, over MCP: a small block with a slot, wired to the index
  const ag = new THREE.Group(); ag.position.set(7.6, 0, 1.2); g.add(ag);
  add(new RoundedBoxGeometry(6.6, 4.4, 4.6, 3, 0.4), blockM, ag).position.y = 2.2;
  add(new THREE.BoxGeometry(5.3, 0.1, 0.55), std('#050506', 0.9), ag, { cast: false }).position.set(0, 4.41, 0);
  const led = add(new RoundedBoxGeometry(2.4, 0.2, 0.06, 1, 0.04), ledM('#22c55e'), ag); led.position.set(0, 1.4, 2.32);
  const curve = new THREE.CatmullRomCurve3([V(2.6, 1.6, -5.6), V(4.5, 0.25, -4.8), V(7.2, 0.25, -2.6), V(7.6, 1.2, -1.15)]);
  add(new THREE.TubeGeometry(curve, 40, 0.16, 8), std('#26272b', 0.5), g);
  const plug = add(new RoundedBoxGeometry(1.0, 0.7, 1.4, 2, 0.15), std('#e9e9e6', 0.4), g); plug.position.copy(curve.getPoint(0.99));
  const pulse = add(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd9a8' }), g, { cast: false });
  blob(30, 20, g, 0.02, 0.4);
  const slot = V(7.6, 4.4, 1.2);
  function anim(k) {
    const pk = lin(k, 0.0, 0.16); pulse.visible = pk > 0 && pk < 1; pulse.position.copy(curve.getPoint(1 - pk));
    D.position.z = 8.2 * eio(lin(k, 0.12, 0.3));
    led.material.emissiveIntensity = 0.12 + 2.4 * (k < 0.16 ? 0.5 + 0.5 * Math.sin(k * 120) : 0) + 2.6 * sm(lin(k, 0.84, 0.9));
    cards.forEach((c, i) => {
      // a riffle runs from the front of the drawer to the back
      const w = lin(k, 0.3 + i * 0.008, 0.36 + i * 0.008) - lin(k, 0.36 + i * 0.008, 0.44 + i * 0.008);
      c.c.rotation.x = -0.32 * sm(clamp(w)) + 0.06;
      c.c.position.copy(c.base);
      if (c.hit) {
        const j = HIT.indexOf(i), up = eout(lin(k, 0.5 + j * 0.04, 0.6 + j * 0.04)), fly = eio(lin(k, 0.62 + j * 0.05, 0.84 + j * 0.05));
        c.c.position.y += 6.2 * up;
        if (fly > 0) {   // out of the drawer, across to the slot, and down into it
          const from = cab.position.clone().add(D.position).add(c.base).add(V(0, 6.2, 0)), to = slot.clone().add(V(0, 2.2 - 6.4 * sm(lin(fly, 0.75, 1)), 0));
          const p = from.lerp(to, sm(lin(fly, 0, 0.8))); p.y += 3 * Math.sin(Math.PI * lin(fly, 0, 0.8));
          if (fly >= 0.8) p.copy(to);
          c.c.position.copy(p.sub(cab.position).sub(D.position));
          c.c.rotation.x = mix(0.06, 0, fly); c.c.rotation.y = -0.4 * Math.sin(Math.PI * lin(fly, 0, 0.8));
        }
      }
    });
  }
  anim(0);
  return { g, anim, pts: { index: () => V(-4.2 - CWd / 2, CHt, -1.4), hit: () => g.worldToLocal(cards[HIT[0]].tab.getWorldPosition(V())), agent: () => V(7.6 + 2.6, 3.8, 1.2) } };
}

// ------------------------------------------------------------------ 4 · J-space: a stack of a model's layers; a Jacobian lens reads the middle step
// The investigation used a Jacobian lens (J-lens) on Gemma to read what a layer is "thinking" in words. Here a prompt
// rises through the layers as a bead; the lens rides up beside the stack and, at a middle layer, reads out the hidden
// step (the country) before the answer (the city) comes out of the top. The words are an illustrative two-step example.
const NL = 7, LGAP = 2.15, LY0 = 3.4;
function buildJspace() {
  const g = new THREE.Group();
  add(new RoundedBoxGeometry(17, 1.4, 11, 3, 0.4), anod, g).position.y = 0.7;
  const stack = new THREE.Group(); stack.position.set(-2.2, 0, -0.6); g.add(stack);
  for (const x of [-5.4, 5.4]) add(new THREE.CylinderGeometry(0.22, 0.22, LY0 + (NL - 1) * LGAP + 0.6, 12), brass, stack).position.set(x, (LY0 + (NL - 1) * LGAP + 0.6) / 2 + 1.4 - 0.7, -3.2);
  const plateM = new THREE.MeshPhysicalMaterial({ color: '#eaf3ff', roughness: 0.12, transparent: true, opacity: 0.3, depthWrite: false, clearcoat: 1, envMapIntensity: 1.6 });
  const edgeM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
  const dotG = new THREE.SphereGeometry(0.2, 10, 8), cols = 6, rows = 3;
  const dots = new THREE.InstancedMesh(dotG, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.25, roughness: 0.4 }), NL * cols * rows);
  dots.castShadow = false; dots.renderOrder = 5; stack.add(dots);
  const M4 = new THREE.Matrix4(), cW = new THREE.Color('#d9dde3'), cOn = new THREE.Color('#ffffff'), cHot = new THREE.Color(SIG), tc = new THREE.Color();
  for (let L = 0; L < NL; L++) {
    const y = LY0 + L * LGAP;
    const pl = add(new RoundedBoxGeometry(11.6, 0.22, 7.4, 2, 0.1), plateM, stack, { cast: false }); pl.position.y = y; pl.renderOrder = 4;
    const ed = add(new THREE.BoxGeometry(11.6, 0.24, 0.06), edgeM, stack, { cast: false }); ed.position.set(0, y, 3.7); ed.renderOrder = 5;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = (L * rows + r) * cols + c; M4.makeTranslation(-4.2 + c * 1.68, y + 0.24, -1.8 + r * 1.8); dots.setMatrixAt(i, M4); dots.setColorAt(i, cW); }
  }
  // cards: the prompt on the base, the lens's readout, the answer above the stack
  const card = (w, h, draw, parent) => { const t = canvasTex(Math.round(w * 64), Math.round(h * 64), draw); const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, transparent: true }), parent, { cast: false }); return m; };
  const wordCard = (txt, sub, hot) => (x, w, h) => { x.fillStyle = hot ? SIG : '#fbfaf6'; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, 18); x.fill(); x.fillStyle = hot ? '#fff' : INK; x.font = FM(500, 20); x.fillText(sub, 22, 38); x.font = F(600, 52); x.fillText(txt, 22, 100); };
  const prompt = card(9.6, 1.9, (x, w, h) => { x.fillStyle = '#fbfaf6'; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, 16); x.fill(); x.fillStyle = INK; x.font = F(500, 34); x.fillText('The Eiffel Tower is in the capital of…', 20, 76); }, g);
  prompt.rotation.x = -1.0; prompt.position.set(-2.2, 1.9, 4.6);
  const lensG = new THREE.Group(); g.add(lensG);
  const rail = add(new THREE.BoxGeometry(0.4, LY0 + NL * LGAP, 0.4), std('#d6d8db', 0.25, 1), g); rail.position.set(5.6, (LY0 + NL * LGAP) / 2 + 1.4, -0.6);
  add(new THREE.TorusGeometry(1.6, 0.26, 12, 40), std('#151517', 0.35, 0.5), lensG);
  const glass = add(new THREE.CircleGeometry(1.5, 40), new THREE.MeshPhysicalMaterial({ color: '#dff0ff', roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false, clearcoat: 1 }), lensG, { cast: false }); glass.renderOrder = 6;
  add(new THREE.BoxGeometry(2.0, 0.3, 0.3), std('#151517', 0.35, 0.5), lensG).position.set(1.6 + 0.9, 0, 0);
  const read = card(6.2, 2.2, wordCard('France', 'J-LENS · LAYER 4', true), g); read.renderOrder = 7;
  const out = card(6.2, 2.2, wordCard('Paris', 'OUTPUT', false), g); out.renderOrder = 7;
  const bead = add(new THREE.SphereGeometry(0.45, 18, 12), new THREE.MeshStandardMaterial({ color: '#fff', emissive: SIG, emissiveIntensity: 1.6 }), stack, { cast: false });
  blob(24, 16, g, 0.02, 0.4);
  const MID = 3, yOf = (L) => LY0 + L * LGAP;
  function anim(k) {
    // the bead climbs the stack, pausing at the middle layer while the lens reads it
    const up1 = eio(lin(k, 0.04, 0.3)), up2 = eio(lin(k, 0.58, 0.76)), by = mix(mix(1.2, yOf(MID) + 0.5, up1), yOf(NL - 1) + 1.6, up2);
    bead.position.set(-0.8, by, 0.2); bead.visible = k > 0.02;
    for (let L = 0; L < NL; L++) {
      const pass = sm(clamp((by - yOf(L)) / 0.8 + 0.5));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = (L * rows + r) * cols + c, hot = L === MID && hash(i * 2.7) > 0.55;
        tc.copy(cW).lerp(cOn, pass * 0.6); if (hot) tc.lerp(cHot, pass * sm(lin(k, 0.3, 0.38)));
        dots.setColorAt(i, tc);
      }
    }
    dots.instanceColor.needsUpdate = true;
    // the lens rides up the rail with the bead, stops at the middle layer, then the readout slides out of it
    const ly = mix(yOf(0), yOf(MID), eio(lin(k, 0.08, 0.32)));
    lensG.position.set(5.6 - 2.0 - 0.9, ly + 0.6, -0.6 + 4.2); lensG.rotation.x = -0.25;
    const ro = eout(lin(k, 0.34, 0.46));
    read.visible = ro > 0; read.position.set(mix(3.0, 8.6, ro), ly + 3.4 * ro, 3.4); read.scale.setScalar(Math.max(0.01, ro)); read.material.opacity = sm(ro);
    const oo = eout(lin(k, 0.74, 0.88));
    out.visible = oo > 0; out.position.set(-2.2, yOf(NL - 1) + 2.4 + 1.6 * oo, 1.0); out.scale.setScalar(Math.max(0.01, oo)); out.material.opacity = sm(oo);
  }
  anim(0);
  return { g, anim, pts: { layers: () => V(-2.2 - 5.8, yOf(5), 3.1), lens: () => read.position.clone().add(V(3.1, 0.8, 0)), out: () => V(-2.2 - 3.1, yOf(NL - 1) + 4.8, 1.0), prompt: () => V(-6.8, 2.4, 4.6) } };
}

// ------------------------------------------------------------------ 5 · design demo (UI Atlas): a fan deck of its 15 design directions; an agent picks one
const STYLES = [['Quiet product', '#e9e7f5'], ['Dark technical', '#1c1d22'], ['Editorial catalogue', '#efe3cf'], ['Newsprint', '#d9d6cc'], ['Swiss grid', '#ff4a26'],
  ['Operational enterprise', '#3d6fd6'], ['Casework and service', '#3fa48a'], ['Warm consumer', '#ffb36b'], ['Organic botanical', '#7fae5a'], ['Bold maximal', '#ff3fb4'],
  ['Neo brutal', '#ffe14d'], ['Luxury deco', '#c9a35d'], ['Retro playful', '#5cc8ff'], ['Immersive showcase', '#6b4bd6'], ['Data report', '#2a9d8f']];
const BW = 2.6, BL = 15.2, BCW = 128, BCH = 750;
const bladeTex = canvasTex(BCW * STYLES.length, BCH, (x) => {
  STYLES.forEach(([name, c], i) => {
    const X = i * BCW;
    x.fillStyle = '#fbfaf7'; x.fillRect(X, 0, BCW, BCH);
    x.fillStyle = c; x.fillRect(X + 10, 10, BCW - 20, 300);
    x.strokeStyle = 'rgba(0,0,0,.08)'; x.lineWidth = 2; x.strokeRect(X + 10, 10, BCW - 20, 300);
    x.save(); x.translate(X + BCW / 2 + 10, 336); x.rotate(Math.PI / 2); x.fillStyle = INK; x.font = F(600, name.length > 16 ? 29 : 34); x.fillText(name, 0, 0); x.restore();
    // a small element in that style
    const ui = i % 4; x.fillStyle = INK; x.strokeStyle = INK; x.lineWidth = 4;
    if (ui === 0) { x.beginPath(); x.roundRect(X + 26, 620, 76, 30, 15); x.fill(); }
    if (ui === 1) { x.beginPath(); x.roundRect(X + 34, 620, 60, 30, 15); x.stroke(); x.beginPath(); x.arc(X + 79, 635, 10, 0, 7); x.fill(); }
    if (ui === 2) { x.beginPath(); x.moveTo(X + 24, 636); x.lineTo(X + 104, 636); x.stroke(); x.beginPath(); x.arc(X + 70, 636, 11, 0, 7); x.fill(); }
    if (ui === 3) { x.font = F(500, 52); x.fillText('Aa', X + 34, 656); }
    x.fillStyle = '#8a8a90'; x.font = FM(500, 22); x.fillText(`${String(i + 1).padStart(2, '0')} / 15`, X + 22, 712);
  });
});
function buildDesign() {
  const g = new THREE.Group();
  const stand = add(new RoundedBoxGeometry(7.5, 2.2, 4.4, 3, 0.4), anod, g); stand.position.y = 1.1;
  const PIV = V(0, 3.4, 0);
  const pivot = add(new THREE.CylinderGeometry(0.7, 0.7, STYLES.length * 0.1 + 0.9, 24), brass, g); pivot.rotation.x = Math.PI / 2; pivot.position.copy(PIV);
  const bodyG = new RoundedBoxGeometry(BW, BL, 0.06, 1, 0.03); bodyG.translate(0, BL / 2 - 1.1, 0);
  const bodyM = std('#fbfaf7', 0.7);
  const blades = STYLES.map((s, i) => {
    const b = new THREE.Group(); b.position.copy(PIV).add(V(0, 0, (i - STYLES.length / 2) * 0.1)); g.add(b);
    const inner = new THREE.Group(); b.add(inner);
    add(bodyG, bodyM, inner);
    const fg = new THREE.PlaneGeometry(BW - 0.12, BL - 0.12); fg.translate(0, BL / 2 - 1.1, 0.035);
    const uv = fg.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / STYLES.length);
    add(fg, new THREE.MeshStandardMaterial({ map: bladeTex, roughness: 0.75 }), inner, { cast: false });
    return { b, inner, open: mix(-1.0, 1.0, i / (STYLES.length - 1)) };
  });
  blob(24, 16, g, 0.02, 0.4);
  const PICK = 4;   // Swiss grid
  function anim(k) {
    blades.forEach((bl, i) => {
      const o = eio(lin(k, 0.04 + i * 0.013, 0.34 + i * 0.013));
      bl.b.rotation.z = -bl.open * o;
      const p = i === PICK ? eio(lin(k, 0.5, 0.72)) : 0;
      bl.inner.position.y = 5.2 * p; bl.inner.position.z = 0.6 * p; bl.inner.rotation.y = -0.25 * p;
    });
  }
  anim(0);
  return { g, anim, pts: { fan: () => { const b = blades[2]; b.b.updateMatrixWorld(true); return g.worldToLocal(b.inner.localToWorld(V(0, BL - 2, 0))); }, pick: () => { const b = blades[PICK]; b.b.updateMatrixWorld(true); return g.worldToLocal(b.inner.localToWorld(V(BW / 2, BL - 1.5, 0))); } } };
}

// ------------------------------------------------------------------ the items: copy, labels, camera and duration. Copy is placeholder; facts are from the repos (brief/small-projects.md).
// TO ADD a project: copy an entry below (id, name, build, dur, title, facts, labels, optional gh) and give it a build function.
// TO HIDE one: add `hide: true`. It drops off the display and the rest re-space themselves. Same for PRIZES in prizes.js.
const GH = 'https://github.com/tng4480/';
const PROJECTS = [
  { id: 'arm', name: 'Robot arm', build: buildArm, dur: 4.6,
    title: 'A robot arm that learnt to flip a bottle.',
    facts: [['Sim', 'A Franka Panda arm, trained in MuJoCo with VLAs (vision-language-action models) to pick things up.'], ['Flip', 'A learnt planner picks the throw. It landed the flip from 16 of 30 new starts, in simulation.']],
    labels: [{ p: 'arm', t: 'Franka Panda', s: 'trained in MuJoCo with VLAs', dx: -80, dy: -70, side: 'l' }, { p: 'arc', t: 'Planned throw', s: 'the release it picked', dx: 70, dy: -70, side: 'r', at: 0.3 }, { p: 'bottle', t: 'Bottle flip', s: 'lands upright', dx: 80, dy: 40, side: 'r', at: 0.62 }] },
  { id: 'krill', name: 'Krillion bot', build: buildKrill, dur: 4.2, gh: GH + 'krillion-bot',
    title: 'Krillion bot. How small can the model be?',
    facts: [['Game', 'Krillion autocorrects near-misses, and rarer answers score more. I rebuilt its autocorrect offline.'], ['Models', 'Smaller and smaller models, down to 1.39M parameters. It became a linguistics problem: words that look rare but plausible.']],
    labels: [{ p: 'display', t: 'Guess', s: 'word-shaped, not a word', dx: 70, dy: -70, side: 'r' }, { p: 'wrong', t: 'Autocorrect', s: 'HANDER → Xander', dx: -80, dy: -80, side: 'l', at: 0.5 }, { p: 'score', t: 'Score', s: 'a rare answer, 85', dx: -70, dy: -60, side: 'l', at: 0.84 }, { p: 'models', t: 'Models', s: '360M → 135M → 1.39M', dx: -70, dy: 60, side: 'l' }] },
  { id: 'notes', name: 'Notes MCP', build: buildNotes, dur: 4.2, gh: GH + 'obsidian-knowledge',
    title: 'My notes, searchable by meaning.',
    facts: [['Server', 'A local MCP server over my lecture notes and PDFs. Search by meaning and by keyword; nothing leaves the laptop.'], ['Agent', 'Codex asks it, reads the passages it finds, and can write notes back.']],
    labels: [{ p: 'index', t: 'Notes and PDFs', s: '96 PDFs, 2,840 passages', dx: -60, dy: -70, side: 'l' }, { p: 'hit', t: 'Found', s: 'meaning + keywords', dx: 60, dy: -90, side: 'r', at: 0.5 }, { p: 'agent', t: 'MCP', s: 'the agent asks it', dx: 70, dy: 50, side: 'r' }] },
  { id: 'jspace', name: 'J-space', build: buildJspace, dur: 4.2, hide: true,   // hidden for now (Tejas, 2026-12-05)
    title: 'Reading a model\'s J-space.',
    facts: [['Question', 'Can a Jacobian lens read the middle step of a model\'s thinking, and could you tune it there?'], ['Found', 'On Gemma it found the hidden step 6 times in 14, the usual logit lens 2. Steering didn\'t generalise.']],
    labels: [{ p: 'layers', t: 'Layers', s: 'an open-weight model', dx: -70, dy: -50, side: 'l' }, { p: 'lens', t: 'J-lens', s: 'reads the middle step · illustrative', dx: 60, dy: -60, side: 'r', at: 0.42 }] },
  { id: 'design', name: 'Design demo', build: buildDesign, dur: 3.6, gh: GH + 'design-demo',
    title: 'UI Atlas: design I like, for agents.',
    facts: [['Library', '129 small studies of UI effects, components and scrolling, in 15 design directions.'], ['Agents', 'An agent reads its llms.txt, picks a direction, and builds from the studies.']],
    labels: [{ p: 'fan', t: 'Directions', s: '15, one per blade', dx: -70, dy: -50, side: 'l' }, { p: 'pick', t: 'Picked', s: 'by an agent', dx: 70, dy: -60, side: 'r', at: 0.62 }] },
];
// the showcase holds two groups: things I built (front, lower tier) and prizes (back, upper tier)
const SHOWN = PROJECTS.filter((it) => !it.hide), SHOWN_PRIZES = PRIZES.filter((it) => !it.hide);
export const ITEMS = [...SHOWN.map((it) => ({ ...it, tier: 0 })), ...SHOWN_PRIZES.map((it) => ({ ...it, tier: 1 }))];
export const TIERS = [{ name: 'Small projects', n: SHOWN.length }, { name: 'Prizes', n: SHOWN_PRIZES.length }];

// ------------------------------------------------------------------ the display: a stepped plinth, two tiers
// Front, lower tier: white lacquer, black turntable pucks with a warm LED ring: the small projects. Back, upper tier,
// one step up: satin black with a brass nosing and brass pucks: the prizes. Each tier stands on a recessed black plinth
// (a shadow gap), so the blocks float a little. Phones: the same two groups, each in two rows (3 + 2), four steps.
export function buildShowcase(items = ITEMS) {
  const root = new THREE.Group();
  const plinths = new THREE.Group(); root.add(plinths);
  const whiteT = new THREE.MeshPhysicalMaterial({ color: '#f5f4f0', roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const blackT = new THREE.MeshPhysicalMaterial({ color: '#1b1b1e', roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  const kickM = std('#0e0e10', 0.8), brassP = new THREE.MeshPhysicalMaterial({ color: '#b48a44', roughness: 0.32, metalness: 1, clearcoat: 0.3 });
  const ringGeo = new THREE.TorusGeometry(SHOW.R + 0.35, 0.16, 8, 80); ringGeo.rotateX(Math.PI / 2);
  const puckG = new THREE.CylinderGeometry(SHOW.R + 1.0, SHOW.R + 1.3, 2.4, 64).translate(0, -1.2, 0);
  const dGeo = domeGeo(SHOW.R, SHOW.DH), knob = new THREE.SphereGeometry(1.25, 20, 14);
  const slots = items.map((item, i) => {
    const s = new THREE.Group(); root.add(s);
    add(puckG, item.tier ? brassP : anod, s);
    const ringM = new THREE.MeshStandardMaterial({ color: '#2a2a2a', emissive: item.tier ? '#ffe2a8' : '#fff3df', emissiveIntensity: 0, roughness: 0.4 });
    add(ringGeo, ringM, s, { cast: false }).position.y = 0.02;
    const m = item.build(); m.g.scale.setScalar(SHOW.MS); s.add(m.g);   // each model a little larger than built, to fill its cloche
    const dome = new THREE.Group(); s.add(dome);
    const db = new THREE.Mesh(dGeo, glassBack), df = new THREE.Mesh(dGeo, glassFront); db.renderOrder = 7; df.renderOrder = 8;
    const kb = new THREE.Mesh(knob, glassFront); kb.position.y = SHOW.DH + 0.9; kb.renderOrder = 8;
    dome.add(db, df, kb);
    return { item, i, g: s, m, dome, ringM, k: -1, tag: V() };
  });
  const sc = { root, plinths, slots, narrow: null };
  sc.layout = (narrow) => {
    if (narrow === sc.narrow) return; sc.narrow = narrow;
    plinths.children.slice().forEach((c) => { plinths.remove(c); c.geometry && c.geometry.dispose(); });
    // a block on a recessed kick (the shadow gap), with its top at h
    const block = (w, h, d, x, z, mat, nosing) => {
      add(new RoundedBoxGeometry(w - 3, 4, d - 3, 2, 0.6), kickM, plinths).position.set(x, 2, z - 0.5);
      add(new RoundedBoxGeometry(w, h - 3, d, 3, 1.0), mat, plinths).position.set(x, 3 + (h - 3) / 2, z);
      if (nosing) add(new RoundedBoxGeometry(w + 0.2, 0.9, 1.2, 2, 0.3), brassP, plinths).position.set(x, h - 0.45, z + d / 2 - 0.5);
    };
    const P = SHOW.PITCH, FH = SHOW.FH, BH = FH + SHOW.RISE, D = SHOW.TD;
    const byTier = [0, 1].map((t) => slots.filter((s) => s.item.tier === t));
    if (!narrow) {
      const L = Math.max(...byTier.map((b) => b.length)) * P + 14;
      block(L, FH, D, 0, D / 2, whiteT); block(L, BH, D, 0, -D / 2, blackT, true);
      blob(L * 1.3, D * 4.2, plinths, 0.25, 0.6);
      byTier.forEach((b, t) => b.forEach((s, j) => {
        s.g.position.set((j - (b.length - 1) / 2) * P, (t ? BH : FH) + 2.4, t ? -D / 2 + 1 : D / 2 + 1);
        s.tag.set(0, t ? -7.2 : -9.5, D / 2 - 0.4);   // a plaque on its tier's face, under the brass nosing for the prizes
      }));
    } else {   // phones: four steps, front to back: projects (3, then 2), prizes (3, then 2); each two-row is offset by half a slot
      const P2 = P * 1.04, RS = 34, D2 = 30, rows = [];
      byTier.forEach((b) => { const nb = Math.ceil(b.length / 2); rows.push(b.slice(0, nb), b.slice(nb)); });
      const L = Math.max(...rows.map((r) => r.length)) * P2 + 12;
      rows.forEach((r, q) => {
        const h = FH - 22 + q * RS, z = (1.5 - q) * D2;
        block(L, h, D2, 0, z, q < 2 ? whiteT : blackT, q === 2);
        r.forEach((s, j) => { s.g.position.set((j - (r.length - 1) / 2) * P2, h + 2.4, z + 1); s.tag.set(0, -1.6, SHOW.R + 1.6); });
      });
      blob(L * 1.3, D2 * 5.5, plinths, 0.25, 0.6);
    }
  };
  sc.layout(false);
  return sc;
}
