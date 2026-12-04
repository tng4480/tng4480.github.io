// The prizes on the showcase's top tier: each a small working model under a cloche, doing its job once when opened
// (k 0 → 1, a pure function of k). cm; slot-local: the top of the turntable puck is y = 0, x across, z towards the viewer.
// Textures are drawn when a model is built (lazily, after the fonts have loaded).
import { THREE, RoundedBoxGeometry, add, blob, std, canvasTex, V, clamp, lin, sm, mix, hash, eio, eout, lathe } from './kit.js';

const F = (w, s) => `${w} ${s}px Geist, system-ui, sans-serif`;
const FM = (w, s) => `${w} ${s}px "Geist Mono", ui-monospace, monospace`;
const INK = '#151517', SIG = '#ff4a26', UP = '#21b65a', DOWN = '#ff5a4f', GOLD = '#d6a74a';
const lacquer = () => new THREE.MeshPhysicalMaterial({ color: '#f6f5f2', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.22 });
const dark = std('#1f2023', 0.45, 0.3);
const anod = new THREE.MeshPhysicalMaterial({ color: '#1d1e21', roughness: 0.36, metalness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.35 });
const steel = std('#d6d8db', 0.22, 1);
const brass = std('#c9a35d', 0.3, 1);
const gold = new THREE.MeshPhysicalMaterial({ color: GOLD, roughness: 0.28, metalness: 1, clearcoat: 0.4 });
const led = (c) => new THREE.MeshStandardMaterial({ color: '#111', emissive: c, emissiveIntensity: 0.12, roughness: 0.3 });
// a card or screen face with text drawn on it; the plane faces +z
function face(w, h, px, draw, parent, { emissive = false, rough = 0.8 } = {}) {
  const t = canvasTex(Math.round(w * px), Math.round(h * px), draw);
  const m = emissive ? new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 1, roughness: 0.4 }) : new THREE.MeshStandardMaterial({ map: t, roughness: rough });
  const p = add(new THREE.PlaneGeometry(w, h), m, parent, { cast: false }); p.userData.tex = t; return p;
}
// a canvas that is redrawn only when its value changes (a till, a counter)
function liveFace(w, h, px, draw, parent, opts) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = opts && opts.emissive ? new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 1, roughness: 0.4 }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
  const p = add(new THREE.PlaneGeometry(w, h), m, parent, { cast: false });
  let last = null;
  p.userData.set = (v) => { if (v === last) return; last = v; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, v); t.needsUpdate = true; };
  return p;
}

// ------------------------------------------------------------------ 1 · Melete scholarship: a desk seal press embosses the award card
function buildSeal() {
  const g = new THREE.Group();
  const iron = new THREE.MeshPhysicalMaterial({ color: '#232428', roughness: 0.42, metalness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  // the press: base plate, column, arm, lever on a pivot, die under the arm's nose
  const P = new THREE.Group(); P.position.set(-3.2, 0, -1.2); g.add(P);
  add(new RoundedBoxGeometry(9.5, 1.1, 7, 3, 0.4), iron, P).position.y = 0.55;
  add(new RoundedBoxGeometry(2.4, 7.6, 3.4, 3, 0.5), iron, P).position.set(-3.1, 4.4, 0);
  const arm = add(new RoundedBoxGeometry(8.4, 1.8, 2.8, 3, 0.6), iron, P); arm.position.set(0.6, 7.6, 0);
  add(new THREE.CylinderGeometry(0.42, 0.42, 3.6, 20), brass, P).rotation.x = Math.PI / 2; P.children.at(-1).position.set(-2.4, 9.0, 0);
  const lever = new THREE.Group(); lever.position.set(-2.4, 9.0, 0); P.add(lever);
  const lv = add(new THREE.CylinderGeometry(0.34, 0.42, 9.5, 16), iron, lever); lv.rotation.z = Math.PI / 2; lv.position.x = 4.75;
  add(new THREE.SphereGeometry(0.95, 24, 16), std('#151517', 0.25, 0.2), lever).position.x = 9.6;
  const ram = new THREE.Group(); ram.position.set(3.4, 6.7, 0); P.add(ram);
  add(new THREE.CylinderGeometry(0.62, 0.62, 2.2, 20), steel, ram).position.y = -1.1;
  add(new THREE.CylinderGeometry(1.55, 1.55, 0.7, 36), brass, ram).position.y = -2.4;
  add(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 36), brass, P).position.set(3.4, 1.3, 0);   // the lower die
  // the card: printed, then embossed with a foil seal where the die met it
  const card = new THREE.Group(); g.add(card);
  const cb = add(new RoundedBoxGeometry(8.4, 0.12, 6, 1, 0.05), std('#fbfaf6', 0.8), card); cb.position.y = 0.06;
  const pr = face(8.2, 5.8, 60, (x, w, h) => {
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 3; x.strokeRect(14, 14, w - 28, h - 28);
    x.fillStyle = INK; x.font = FM(500, 20); x.fillText('MELETE FOUNDATION', 30, 56);
    x.font = F(600, 42); x.fillText('Scholarship', 30, 108);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 3; i++) x.fillRect(30, 150 + i * 22, 180 - i * 40, 6);
  }, card);
  pr.rotation.x = -Math.PI / 2; pr.position.y = 0.125;
  const seal = new THREE.Group(); seal.position.set(2.0, 0.14, 0.2); card.add(seal);
  const sg = [];
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; const s = add(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 8), gold, seal, { cast: false }); s.position.set(Math.cos(a) * 1.18, 0.04, Math.sin(a) * 1.18); sg.push(s); }
  add(new THREE.CylinderGeometry(1.18, 1.18, 0.08, 36), gold, seal, { cast: false }).position.y = 0.04;
  add(new THREE.TorusGeometry(0.8, 0.07, 6, 36), std('#b98c33', 0.35, 1), seal, { cast: false }).rotation.x = Math.PI / 2;
  seal.children.at(-1).position.y = 0.1;
  blob(24, 16, g, 0.02, 0.4);
  const IN = V(1.6, 0, 4.6), UNDER = V(-1.3, 1.5, -1.2), OUT = V(1.2, 0, 3.6);
  function anim(k) {
    // the card slides in under the die, is pressed, then comes out towards the viewer and tilts up to show the seal
    const kin = eio(lin(k, 0.04, 0.26)), kout = eio(lin(k, 0.66, 0.86));   // in from the front, then back out
    const p = IN.clone().lerp(UNDER, kin).lerp(OUT, kout); card.position.copy(p);
    card.rotation.x = 0.55 * kout; card.rotation.y = -0.1 * kout;
    const press = Math.sin(Math.PI * clamp(lin(k, 0.32, 0.58)));
    lever.rotation.z = -0.36 * press; ram.position.y = 6.7 - 3.5 * press;
    const on = k >= 0.45 ? 1 : 0; seal.visible = on > 0;   // the seal is made under the die, out of sight
  }
  anim(0);
  return { g, anim, pts: { press: () => V(-6.3, 9.5, -1.2), seal: () => g.worldToLocal(seal.localToWorld(V(0.8, 0.3, 0))) } };
}

// ------------------------------------------------------------------ 2 · IMC Prosperity 4: prices as candles, an order book, our order fills
function buildTrade() {
  const g = new THREE.Group();
  add(new RoundedBoxGeometry(22, 1, 11, 3, 0.4), anod, g).position.y = 0.5;
  // the chart: a white board standing at the back left, candles proud of it
  const board = new THREE.Group(); board.position.set(-4.6, 1, -2.8); g.add(board);
  add(new RoundedBoxGeometry(11.4, 9.4, 0.6, 3, 0.25), lacquer(), board).position.y = 4.7;
  const gridM = new THREE.MeshBasicMaterial({ color: '#e4e2dc' });
  for (let i = 1; i < 5; i++) add(new THREE.PlaneGeometry(10.4, 0.04), gridM, board, { cast: false }).position.set(0, i * 1.85, 0.31);
  const N = 10, O = [3.1, 3.5, 3.2, 3.9, 4.6, 4.2, 4.9, 5.6, 5.3, 6.2];   // illustrative prices, in board cm
  const candles = [];
  for (let i = 0; i < N; i++) {
    const o = O[i], c = O[i + 1] ?? 6.9, up = c >= o, hi = Math.max(o, c) + 0.3 + hash(i * 3.1) * 0.6, lo = Math.min(o, c) - 0.3 - hash(i * 5.3) * 0.5;
    const grp = new THREE.Group(); grp.position.set(-4.6 + i * 1.02, 0, 0.55); board.add(grp);
    const m = std(up ? UP : DOWN, 0.5);
    const body = add(new THREE.BoxGeometry(0.62, 1, 0.5), m, grp); const wick = add(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), m, grp, { cast: false });
    candles.push({ grp, body, wick, o, c, hi, lo });
  }
  // the order book: price levels as bars either side of the spread; asks above, bids below
  const book = new THREE.Group(); book.position.set(5.6, 1, -0.6); g.add(book);
  add(new RoundedBoxGeometry(0.5, 9.8, 0.5, 2, 0.15), steel, book).position.set(0, 4.9, -1.6);
  const LV = [[4, 2.6], [3, 3.6], [2, 1.8], [1, 2.8], [-1, 3.2], [-2, 2.2], [-3, 3.8], [-4, 2.0]];   // [level, size] illustrative
  const bars = LV.map(([lv, sz]) => { const ask = lv > 0, b = add(new RoundedBoxGeometry(1, 0.62, 1.2, 2, 0.12), std(ask ? DOWN : UP, 0.45), book); b.position.set(0, 4.9 + lv * 0.95, 0); b.userData = { ask, sz, lv }; return b; });
  const mine = add(new RoundedBoxGeometry(1, 0.62, 1.2, 2, 0.12), std('#f7f6f2', 0.35), book);   // our order
  const spread = add(new THREE.BoxGeometry(5.6, 0.04, 1.4), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }), book, { cast: false }); spread.position.y = 4.9;
  // the result: a leaderboard card flips up at the front
  const res = new THREE.Group(); res.position.set(-2.4, 1, 3.6); g.add(res);
  add(new RoundedBoxGeometry(8.4, 0.2, 3.4, 1, 0.08), std('#151517', 0.5), res).position.set(0, 0.1, -1.7);
  const rf = face(8.2, 3.2, 70, (x, w, h) => {
    x.fillStyle = '#151517'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#f3f2ee'; x.font = F(600, 104); x.fillText('62nd', 22, 128);
    x.fillStyle = '#b9b8b3'; x.font = FM(500, 26); x.fillText('OF 22,000', 330, 82); x.fillText('13TH NATIONALLY', 330, 126);
    x.fillStyle = SIG; x.fillRect(22, 160, 44, 8);
  }, res, { emissive: true });
  rf.rotation.x = -Math.PI / 2; rf.position.set(0, 0.21, -1.7); rf.material.emissiveIntensity = 0.85;
  blob(30, 18, g, 0.02, 0.45);
  function anim(k) {
    candles.forEach((c, i) => {   // each candle grows from its open to its close, wick last
      const s0 = i < 6 ? -1 : 0.04 + (i - 6) * 0.07, t = eout(lin(k, s0, s0 + 0.08)), cl = mix(c.o, c.c, t), h = Math.max(0.05, Math.abs(cl - c.o));
      c.body.scale.y = h; c.body.position.y = (c.o + cl) / 2; c.grp.visible = t > 0;
      const w = i < 6 ? 1 : sm(lin(k, s0 + 0.05, s0 + 0.1)), hi = mix(Math.max(c.o, cl), c.hi, w), lo = mix(Math.min(c.o, cl), c.lo, w);
      c.wick.scale.y = Math.max(0.01, hi - lo); c.wick.position.y = (hi + lo) / 2;
    });
    // the book fills in, our order joins the best bid, then a seller hits it: both flash and are taken out
    const fill = 1, hit = lin(k, 0.6, 0.72);
    bars.forEach((b, i) => {
      let w = b.userData.sz * sm(clamp(fill * 1.6 - i * 0.08));
      if (b.userData.lv === 1) w *= 1 - 0.55 * eio(hit);   // the best ask is lifted
      b.scale.x = Math.max(0.02, w); b.position.x = (b.userData.ask ? 1 : -1) * (w / 2 + 0.2); b.visible = w > 0.03;
      const fl = b.userData.lv === 1 ? Math.sin(Math.PI * hit) : 0; b.material.emissive?.set('#ffffff'); b.material.emissiveIntensity = 0.6 * fl;
    });
    // our buy order comes in from the bid side at the best ask's price and meets it
    const join = eio(lin(k, 0.44, 0.6)), mw = 1.4 * (1 - eio(hit));
    mine.visible = join > 0 && mw > 0.03; mine.scale.x = Math.max(0.02, mw);
    mine.position.set(mix(-7.5, -(mw / 2 + 0.2), join), 4.9 + 0.95, 0.05);
    mine.material.emissive.set('#ffffff'); mine.material.emissiveIntensity = 0.5 * Math.sin(Math.PI * hit);
    res.rotation.x = (Math.PI / 2 - 0.3) * eio(lin(k, 0.78, 0.94));   // flips up to face the viewer
  }
  anim(0);
  return { g, anim, pts: { chart: () => V(-9.6, 8.2, -2.4), book: () => V(7.6, 8.6, -0.6), order: () => V(4.2, 5.4, 0.2), res: () => V(-5.8, 3.6, 2.6) } };
}

// ------------------------------------------------------------------ 3 · QES Steve Jobs prize: a pitch on a small stage, then the demo, Amphora
function buildPitch() {
  const g = new THREE.Group();
  add(new RoundedBoxGeometry(21, 1.6, 12, 3, 0.4), lacquer(), g).position.y = 0.8;
  add(new RoundedBoxGeometry(21.2, 0.5, 0.4, 1, 0.15), std('#151517', 0.5), g).position.set(0, 1.2, 6.0);
  // the screen at the back, on two legs; three slides in one texture
  const scr = new THREE.Group(); scr.position.set(-2.2, 1.6, -3.8); g.add(scr);
  for (const x of [-6, 6]) add(new THREE.CylinderGeometry(0.22, 0.22, 4.4, 10), steel, scr).position.set(x, 2.2, 0);
  add(new RoundedBoxGeometry(14.6, 8.6, 0.5, 2, 0.2), std('#151517', 0.5), scr).position.y = 8.6;
  const SL = ['Amphora', 'Demo', 'Thank you'];
  const tex = canvasTex(3 * 560, 320, (x) => {
    SL.forEach((t, i) => {
      const X = i * 560; x.fillStyle = '#fbfaf6'; x.fillRect(X, 0, 560, 320);
      x.fillStyle = '#8a8a90'; x.font = FM(500, 20); x.fillText(`0${i + 1} / 03`, X + 30, 44);
      if (i === 1) { x.fillStyle = '#efeee9'; x.fillRect(X + 30, 76, 500, 200); x.fillStyle = INK; x.fillRect(X + 50, 96, 160, 14); x.fillStyle = SIG; x.beginPath(); x.roundRect(X + 50, 220, 120, 36, 18); x.fill(); x.fillStyle = '#d9d8d2'; for (let j = 0; j < 3; j++) x.fillRect(X + 260, 110 + j * 40, 240 - j * 50, 16); }
      else { x.fillStyle = INK; x.font = F(600, i === 0 ? 84 : 62); x.fillText(t, X + 30, 200); if (i === 0) { x.fillStyle = SIG; x.fillRect(X + 34, 236, 64, 8); } }
    });
  });
  const slideM = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.95, roughness: 0.5 });
  const sg = new THREE.PlaneGeometry(13.8, 7.8); const uv0 = [...sg.attributes.uv.array];
  const slide = add(sg, slideM, scr, { cast: false }); slide.position.set(0, 8.6, 0.27);
  let cur = -1; const show = (i) => { if (i === cur) return; cur = i; const uv = sg.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv0[j * 2]) / 3); uv.needsUpdate = true; };
  // Amphora: on a turntable at the front right of the stage
  const tt = new THREE.Group(); tt.position.set(5.6, 1.6, 1.6); g.add(tt);
  add(new THREE.CylinderGeometry(3.0, 3.2, 0.7, 40), std('#151517', 0.4, 0.3), tt).position.y = 0.35;
  const amp = new THREE.Group(); amp.position.y = 0.7; tt.add(amp);
  const prof = [[0.001, 0], [0.9, 0], [0.7, 0.4], [1.3, 1.6], [2.35, 3.8], [2.45, 4.8], [2.1, 6.3], [1.15, 7.4], [0.75, 8.0], [0.72, 9.0], [1.05, 9.35], [0.95, 9.5], [0.6, 9.4]];
  const bandTex = canvasTex(512, 256, (x) => {
    x.fillStyle = '#c8673a'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#1a1412'; x.fillRect(0, 96, 512, 70); x.fillRect(0, 70, 512, 6); x.fillRect(0, 186, 512, 6);
    x.fillStyle = '#c8673a'; for (let i = 0; i < 8; i++) { const cx = 32 + i * 64; x.beginPath(); x.moveTo(cx - 14, 160); x.quadraticCurveTo(cx, 96, cx + 14, 160); x.fill(); }
  });
  const ampM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: bandTex, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  const body = add(lathe(prof, 48), ampM, amp);
  for (const s of [-1, 1]) { const h = add(new THREE.TorusGeometry(1.0, 0.2, 8, 20, Math.PI * 1.1), std('#c8673a', 0.45), amp); h.position.set(s * 1.55, 7.4, 0); h.rotation.z = s > 0 ? -0.35 : Math.PI + 0.35; }
  // a spotlight on a stand, stage left, and its beam
  const spot = new THREE.Group(); spot.position.set(9.4, 1.6, -2.6); g.add(spot);
  add(new THREE.CylinderGeometry(0.2, 0.2, 13, 10), steel, spot).position.y = 6.5;
  const tgt = V(5.6, 1.6 + 5, 1.6), from = V(9.4, 14.6, -2.6), d = tgt.clone().sub(from);
  const can = new THREE.Group(); can.position.y = 13; spot.add(can); can.quaternion.setFromUnitVectors(V(0, -1, 0), d.clone().normalize());
  add(new THREE.CylinderGeometry(1.3, 1.0, 2.6, 24), std('#151517', 0.4, 0.4), can);
  const lens = add(new THREE.CircleGeometry(1.15, 24), led('#fff2d8'), can, { cast: false }); lens.position.y = -1.32; lens.rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, d.length(), 32, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.position.copy(from.clone().addScaledVector(d, 0.5)); cone.quaternion.setFromUnitVectors(V(0, -1, 0), d.clone().normalize()); cone.renderOrder = 6; g.add(cone);
  const poolTex = canvasTex(128, 128, (x) => { const r = x.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.6, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); });
  const pool = add(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: '#fff3d6', map: poolTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), g, { cast: false, recv: false });
  pool.rotation.x = -Math.PI / 2; pool.position.set(5.6, 2.33, 1.6); pool.renderOrder = 2;
  blob(28, 18, g, 0.02, 0.45);
  function anim(k) {
    show(k < 0.3 ? 0 : k < 0.72 ? 1 : 2);
    slideM.emissiveIntensity = 0.95 * (1 - 0.9 * (Math.sin(Math.PI * clamp((k - 0.27) / 0.06)) + Math.sin(Math.PI * clamp((k - 0.69) / 0.06))));   // a blink as the slide changes
    const on = sm(lin(k, 0.32, 0.4)) * (1 - 0.6 * sm(lin(k, 0.8, 0.9)));
    cone.material.opacity = 0.16 * on; pool.material.opacity = 0.55 * on; lens.material.emissiveIntensity = 0.12 + 3 * on;
    tt.rotation.y = -0.5 + Math.PI * 2 * eio(lin(k, 0.36, 0.86));
  }
  anim(0);
  return { g, anim, pts: { screen: () => V(-8.6, 13.6, -3.6), amphora: () => V(7.4, 10.4, 1.6), stage: () => V(-8, 1.6, 6) } };
}

// ------------------------------------------------------------------ 4 · Palantir Brew and Build: a coffee shop serves a cup and rings it up; ours ends up the most profitable
function buildCafe() {
  const g = new THREE.Group();
  const counterM = new THREE.MeshPhysicalMaterial({ color: '#2b2c30', roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  add(new RoundedBoxGeometry(20, 6.2, 6.4, 3, 0.4), lacquer(), g).position.set(0, 3.1, 0.6);
  add(new RoundedBoxGeometry(20.6, 0.5, 7.0, 2, 0.2), counterM, g).position.set(0, 6.45, 0.6);
  // an awning over the back, striped
  const awTex = canvasTex(512, 128, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fbfaf6' : SIG; x.fillRect(i * 64, 0, 64, 128); } });
  const aw = add(new THREE.PlaneGeometry(20.6, 4.6), new THREE.MeshStandardMaterial({ map: awTex, roughness: 0.8, side: THREE.DoubleSide }), g); aw.position.set(0, 18.6, -1.2); aw.rotation.x = -0.9;
  const val = canvasTex(512, 64, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fbfaf6' : SIG; x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 + 64, 0); x.lineTo(i * 64 + 64, 20); x.arc(i * 64 + 32, 20, 32, 0, Math.PI); x.fill(); } }, true);
  const vl = add(new THREE.PlaneGeometry(20.6, 1.6), new THREE.MeshStandardMaterial({ map: val, transparent: true, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide }), g, { cast: false }); vl.position.set(0, 16.2, 0.6);
  for (const x of [-9.9, 9.9]) add(new THREE.CylinderGeometry(0.2, 0.2, 13, 10), steel, g).position.set(x, 12.5, -2.6);
  // the espresso machine
  const em = new THREE.Group(); em.position.set(-5.6, 6.7, -0.4); g.add(em);
  add(new RoundedBoxGeometry(6.2, 5.6, 4.4, 3, 0.4), steel, em).position.y = 2.8;
  add(new RoundedBoxGeometry(6.0, 0.5, 4.2, 2, 0.2), std('#151517', 0.4), em).position.y = 5.85;
  add(new THREE.CylinderGeometry(0.9, 0.7, 0.9, 20), std('#151517', 0.4, 0.4), em).position.set(0, 2.6, 2.4);
  const handle = add(new THREE.CylinderGeometry(0.2, 0.2, 2.6, 10), std('#151517', 0.4), em); handle.rotation.x = Math.PI / 2; handle.position.set(0, 2.25, 3.9);
  add(new RoundedBoxGeometry(4.6, 0.3, 2.6, 1, 0.1), std('#151517', 0.4, 0.4), em).position.set(0, 0.15, 3.0);
  const stream = add(new THREE.CylinderGeometry(0.09, 0.09, 1, 8), std('#4a2a17', 0.3), em, { cast: false }); stream.position.set(0, 1.5, 2.4);
  // the cup
  const cup = new THREE.Group(); g.add(cup);
  add(lathe([[0.001, 0], [0.75, 0], [0.82, 0.1], [1.05, 1.7], [1.0, 1.78]], 28), std('#fbfaf6', 0.35), cup);
  const coffee = add(new THREE.CircleGeometry(0.95, 24), std('#4a2a17', 0.25), cup, { cast: false }); coffee.rotation.x = -Math.PI / 2;
  const hnd = add(new THREE.TorusGeometry(0.42, 0.11, 6, 14, Math.PI * 1.3), std('#fbfaf6', 0.35), cup); hnd.position.set(1.08, 0.95, 0); hnd.rotation.z = -Math.PI * 0.65;
  // the till
  const till = new THREE.Group(); till.position.set(5.4, 6.7, 0.4); g.add(till);
  add(new RoundedBoxGeometry(5.4, 1.8, 4.6, 3, 0.3), std('#151517', 0.4, 0.3), till).position.y = 0.9;
  const drawer = add(new RoundedBoxGeometry(4.8, 1.1, 4.2, 2, 0.2), std('#2b2c30', 0.4, 0.3), till); drawer.position.set(0, 0.75, 0.3);
  const top = add(new RoundedBoxGeometry(5.0, 1.2, 3.6, 3, 0.3), lacquer(), till); top.position.set(0, 2.3, -0.2); top.rotation.x = -0.25;
  const disp = new THREE.Group(); disp.position.set(0, 4.3, -1.4); till.add(disp);
  add(new THREE.CylinderGeometry(0.25, 0.25, 2.4, 10), std('#151517', 0.4), disp).position.y = -1.2;
  add(new RoundedBoxGeometry(4.4, 1.9, 0.5, 2, 0.15), std('#151517', 0.4), disp);
  const screen = liveFace(4.0, 1.5, 64, (x, w, h, v) => { x.fillStyle = '#0d120e'; x.fillRect(0, 0, w, h); x.fillStyle = '#8dff9e'; x.font = FM(600, 48); x.textAlign = 'right'; x.fillText(v, w - 14, h / 2 + 17); }, disp, { emissive: true });
  screen.position.z = 0.26; screen.userData.set('£0.00');
  // the shop's numbers: bars of profit by shop, on a small screen at the back right (ours in orange)
  const dash = new THREE.Group(); dash.position.set(2.2, 6.7, -2.4); g.add(dash);
  add(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 10), steel, dash).position.y = 0.8;
  add(new RoundedBoxGeometry(6.8, 4.4, 0.4, 2, 0.15), std('#151517', 0.4), dash).position.y = 3.6;
  add(new THREE.PlaneGeometry(6.4, 4.0), std('#f7f6f2', 0.6), dash, { cast: false }).position.set(0, 3.6, 0.21);
  const SH = [0.55, 0.72, 0.4, 0.62, 1.0], dbars = SH.map((h, i) => { const b = add(new THREE.BoxGeometry(0.8, 1, 0.12), std(i === 4 ? SIG : '#b9b8b3', 0.5), dash, { cast: false }); b.position.set(-2.4 + i * 1.2, 1.9, 0.28); return { b, h }; });
  blob(28, 16, g, 0.02, 0.45);
  const POUR = V(-5.6, 6.95, 2.0), TILL = V(2.2, 6.95, 2.6);
  function anim(k) {
    const pour = lin(k, 0.06, 0.3), slide = eio(lin(k, 0.34, 0.5));
    stream.visible = pour > 0.02 && pour < 0.97; stream.scale.y = 1.1; stream.position.y = 1.6;
    coffee.position.y = 0.2 + 1.35 * sm(pour); coffee.scale.setScalar(0.8 + 0.2 * sm(pour)); coffee.visible = pour > 0.01;
    cup.position.copy(POUR).lerp(TILL, slide);
    drawer.position.z = 0.3 + 2.4 * sm(lin(k, 0.5, 0.56)) * (1 - sm(lin(k, 0.66, 0.74)));   // the drawer springs out as it rings, then shuts
    screen.userData.set(k < 0.52 ? '£0.00' : '£3.20');
    dbars.forEach((d, i) => { const t = eout(lin(k, 0.6 + (i === 4 ? 0.06 : i * 0.02), 0.86 + (i === 4 ? 0.06 : 0))), h = 3.2 * d.h * Math.max(0.04, t); d.b.scale.y = h; d.b.position.y = 1.7 + h / 2; });
  }
  anim(0);
  return { g, anim, pts: { shop: () => V(-9.4, 16.4, 0.6), till: () => V(7.6, 9.2, 0.6), dash: () => V(4.8, 12.2, -2.4), cup: () => cup.position.clone().add(V(0, 1.8, 0)) } };
}

// ------------------------------------------------------------------ 5 · CUE demo day: six days on a flip calendar, the router (Ergoflow) routing, then a 5th-place rosette
function buildDemo() {
  const g = new THREE.Group();
  add(new RoundedBoxGeometry(20, 1, 11, 3, 0.4), anod, g).position.y = 0.5;
  // the calendar: a stand with a pad; the page in front flips over the top
  const cal = new THREE.Group(); cal.position.set(-5.2, 1, -0.8); g.add(cal);
  add(new RoundedBoxGeometry(7.4, 1.0, 4.6, 2, 0.3), lacquer(), cal).position.y = 0.5;
  for (const x of [-2.4, 2.4]) { const r = add(new THREE.TorusGeometry(0.45, 0.1, 6, 16), brass, cal); r.position.set(x, 10.2, -0.3); r.rotation.y = Math.PI / 2; }
  add(new RoundedBoxGeometry(7.0, 9.4, 0.5, 2, 0.15), std('#151517', 0.5), cal).position.set(0, 5.6, -0.6);
  const PAGES = ['DAY 1', 'DAY 2', 'DAY 3', 'DAY 4', 'DAY 5', 'DAY 6', 'DEMO DAY'];
  const atlas = canvasTex(7 * 300, 380, (x) => PAGES.forEach((p, i) => {
    const X = i * 300; x.fillStyle = '#fbfaf6'; x.fillRect(X, 0, 300, 380); x.fillStyle = i === 6 ? SIG : INK; x.fillRect(X, 0, 300, 70);
    x.fillStyle = '#fbfaf6'; x.font = FM(600, 26); x.fillText(i === 6 ? 'CUE' : 'ERGOFLOW', X + 22, 46);
    x.fillStyle = INK; x.textAlign = 'center';
    if (i < 6) { x.font = F(600, 190); x.fillText(String(i + 1), X + 150, 285); x.font = FM(500, 24); x.fillText('DAY', X + 150, 340); }
    else { x.font = F(600, 70); x.fillText('Demo', X + 150, 200); x.fillText('day', X + 150, 270); }
    x.textAlign = 'left';
  }));
  const pg = (i) => { const q = new THREE.PlaneGeometry(6.6, 8.4); q.translate(0, -4.2, 0); const uv = q.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / 7); return q; };
  const pageM = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.85, side: THREE.DoubleSide });
  const under = add(pg(1), pageM, cal, { cast: false }); under.position.set(0, 10.0, -0.3);
  const flip = add(pg(0), pageM, cal, { cast: false }); flip.position.set(0, 10.0, -0.25);
  let shown = -1; const setPage = (i) => { if (i === shown) return; shown = i; flip.geometry.dispose(); under.geometry.dispose(); flip.geometry = pg(i); under.geometry = pg(Math.min(6, i + 1)); };
  // the router: a white block with a channel, three model outlets lit in turn
  const rt = new THREE.Group(); rt.position.set(3.0, 1, 1.6); g.add(rt);
  add(new RoundedBoxGeometry(6.4, 3.2, 3.6, 3, 0.4), lacquer(), rt).position.y = 1.6;
  const yTex = canvasTex(256, 144, (x) => { x.fillStyle = '#f6f5f2'; x.fillRect(0, 0, 256, 144); x.strokeStyle = '#c9c8c2'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(128, 10); x.lineTo(128, 60); x.moveTo(128, 60); x.quadraticCurveTo(60, 80, 40, 134); x.moveTo(128, 60); x.lineTo(128, 134); x.moveTo(128, 60); x.quadraticCurveTo(196, 80, 216, 134); x.stroke(); });
  const yt = add(new THREE.PlaneGeometry(5.8, 3.2), new THREE.MeshStandardMaterial({ map: yTex, roughness: 0.6 }), rt, { cast: false }); yt.rotation.x = -Math.PI / 2; yt.position.y = 3.21;
  const gate = add(new THREE.BoxGeometry(0.3, 0.35, 1.3), std(SIG, 0.4), rt); gate.position.set(0, 3.38, 0.1);
  const leds = [-1.8, 0, 1.8].map((x) => { const l = add(new RoundedBoxGeometry(1.0, 0.24, 0.08, 1, 0.04), led('#22c55e'), rt); l.position.set(x, 0.9, 1.82); return l; });
  // the rosette: pleated ring, a centre disc with "5th", two tails; it comes down onto a peg on the router
  const ros = new THREE.Group(); g.add(ros);
  const rM = std('#3f6fd6', 0.55), rC = face(2.6, 2.6, 80, (x, w, h) => { x.fillStyle = '#fbfaf6'; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 2, 0, 7); x.fill(); x.strokeStyle = GOLD; x.lineWidth = 8; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 14, 0, 7); x.stroke(); x.fillStyle = INK; x.textAlign = 'center'; x.font = F(700, 78); x.fillText('5th', w / 2, h / 2 + 26); }, ros);
  rC.position.z = 0.32;
  add(new THREE.CylinderGeometry(1.35, 1.35, 0.5, 32), std('#fbfaf6', 0.5), ros).rotation.x = Math.PI / 2;
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, p = add(new THREE.BoxGeometry(1.1, 0.9, 0.3), rM, ros); p.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.9, -0.05 - (i % 2) * 0.12); p.rotation.z = a; }
  for (const s of [-1, 1]) { const t = add(new THREE.BoxGeometry(1.0, 4.2, 0.12), rM, ros); t.position.set(s * 0.7, -3.4, -0.2); t.rotation.z = s * 0.22; }
  const PEG = V(3.0, 8.6, 2.6);
  add(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), steel, g).position.set(3.0, 6.4, 2.2);
  blob(26, 16, g, 0.02, 0.45);
  function anim(k) {
    const f = clamp((k - 0.04) / 0.5) * 6, i = Math.min(6, Math.floor(f)), fr = i >= 6 ? 0 : f - i;
    setPage(i); flip.rotation.x = -Math.PI * 0.94 * eio(fr); flip.visible = i < 6 || fr > 0;
    if (i >= 6) { flip.rotation.x = 0; }
    leds.forEach((l, j) => { const on = band(k, 0.06 + j * 0.15, 0.08 + j * 0.15, 0.16 + j * 0.15, 0.2 + j * 0.15); l.material.emissiveIntensity = 0.12 + 2.8 * on; });
    gate.rotation.y = 0.5 * Math.sin(k * 26) * (k < 0.55 ? 1 : 0);
    const drop = eout(lin(k, 0.62, 0.8)), sw = lin(k, 0.8, 1);
    ros.position.copy(PEG).add(V(0, 16 * (1 - drop), 0));
    ros.rotation.z = 0.18 * Math.sin(sw * Math.PI * 3) * (1 - sw); ros.visible = drop > 0;
  }
  anim(0);
  return { g, anim, pts: { cal: () => V(-8.9, 10.6, -0.8), router: () => V(6.2, 3.6, 1.6), ros: () => V(5.0, 10.6, 2.6) } };
}
function band(s, a0, a1, b0, b1) { return sm(lin(s, a0, a1)) * (1 - sm(lin(s, b0, b1))); }

// ------------------------------------------------------------------ the prizes: copy, labels and duration. Copy is placeholder.
export const PRIZES = [
  { id: 'melete', name: 'Melete scholarship', tag: ['Melete', 'scholarship'], build: buildSeal, dur: 3.6,
    title: 'The Melete scholarship.',
    facts: [['Award', 'A scholarship from the Melete Foundation.'], ['Then', 'An internship with them: the boiler and meter work in Software.']],
    labels: [{ p: 'press', t: 'Scholarship', s: 'Melete Foundation', dx: -70, dy: -60, side: 'l' }, { p: 'seal', t: 'Internship', s: 'came with it', dx: 70, dy: -70, side: 'r', at: 0.8 }] },
  { id: 'imc', name: 'IMC Prosperity 4', tag: ['IMC Prosperity 4', '62nd of 22,000'], build: buildTrade, dur: 4.4,
    title: 'IMC Prosperity 4. 62nd of 22,000.',
    facts: [['Contest', 'IMC\'s trading challenge: write algorithms that trade on a simulated market.'], ['Result', 'My team came 62nd of 22,000 in the qualifiers, and 13th nationally.']],
    labels: [{ p: 'chart', t: 'Prices', s: 'illustrative', dx: -60, dy: -60, side: 'l' }, { p: 'book', t: 'Order book', s: 'bids and asks', dx: 70, dy: -60, side: 'r' }, { p: 'order', t: 'Our order', s: 'fills', dx: 80, dy: 50, side: 'r', at: 0.62 }, { p: 'res', t: 'Result', s: '13th nationally', dx: -70, dy: 50, side: 'l', at: 0.9 }] },
  { id: 'qes', name: 'QES Steve Jobs prize', tag: ['QES', 'Steve Jobs prize'], build: buildPitch, dur: 4.2,
    title: 'The QES Steve Jobs prize.',
    facts: [['Prize', 'For pitching and demoing a product.'], ['Ours', 'Amphora. We pitched it, then showed it working.']],
    labels: [{ p: 'screen', t: 'Pitch', s: 'three slides · illustrative', dx: -60, dy: -60, side: 'l' }, { p: 'amphora', t: 'Demo', s: 'Amphora', dx: 70, dy: -60, side: 'r', at: 0.4 }] },
  { id: 'palantir', name: 'Palantir Brew and Build', tag: ['Palantir', 'Brew and Build'], build: buildCafe, dur: 4.2,
    title: 'Palantir Brew and Build. We won.',
    facts: [['Hackathon', 'An invitational hackathon: build a coffee shop on Palantir\'s Foundry.'], ['Result', 'Ours was the most profitable shop.']],
    labels: [{ p: 'shop', t: 'Coffee shop', s: 'one cup at a time', dx: -70, dy: -60, side: 'l' }, { p: 'till', t: 'Till', s: 'every sale counts', dx: 80, dy: -40, side: 'r', at: 0.52 }, { p: 'dash', t: 'Profit by shop', s: 'ours in orange · illustrative', dx: 70, dy: -80, side: 'r', at: 0.82 }] },
  { id: 'cue', name: 'CUE demo day', tag: ['CUE demo day', '5th'], build: buildDemo, dur: 4.0,
    title: 'CUE demo day. 5th, with Ergoflow.',
    facts: [['Six days', 'From the idea to the stage at CUE demo day.'], ['Ergoflow', 'The model router in the Software section. We came 5th.']],
    labels: [{ p: 'cal', t: 'Six days', s: 'idea to demo day', dx: -70, dy: -60, side: 'l' }, { p: 'router', t: 'Ergoflow', s: 'the router', dx: 80, dy: 40, side: 'r' }, { p: 'ros', t: '5th', s: 'CUE demo day', dx: 70, dy: -60, side: 'r', at: 0.8 }] },
];
