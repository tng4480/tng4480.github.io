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

// ------------------------------------------------------------------ 1 · Melete scholarship: an envelope opens, the award certificate rises onto a brass easel, a gold seal settles on it
function buildSeal() {
  const g = new THREE.Group();
  const paper = std('#fbfaf6', 0.82), env = std('#efe7d6', 0.85);
  // the easel: a brass frame leaning back, with a ledge the certificate stands on
  const easel = new THREE.Group(); easel.position.set(0, 0, -2.2); g.add(easel);
  for (const x of [-4.6, 4.6]) { const leg = add(new THREE.CylinderGeometry(0.16, 0.2, 8.6, 10), brass, easel); leg.position.set(x, 4.2, -0.6); leg.rotation.x = -0.24; }
  const back = add(new THREE.CylinderGeometry(0.14, 0.14, 8.0, 8), brass, easel); back.position.set(0, 3.6, -3.0); back.rotation.x = 0.5;
  add(new RoundedBoxGeometry(10.4, 0.5, 1.1, 2, 0.2), brass, easel).position.set(0, 1.6, 0.35);
  // the envelope, lying flat in front; its flap opens backwards
  const E = new THREE.Group(); E.position.set(0, 0, 4.2); g.add(E);
  add(new RoundedBoxGeometry(12.6, 0.5, 6.6, 2, 0.15), env, E).position.y = 0.25;
  const flap = new THREE.Group(); flap.position.set(0, 0.52, -3.3); E.add(flap);
  const fs = new THREE.Shape(); fs.moveTo(-6.3, 0); fs.lineTo(6.3, 0); fs.lineTo(0, 4.0); fs.closePath();
  const fm = add(new THREE.ShapeGeometry(fs), std('#e6dcc6', 0.85, 0, { side: THREE.DoubleSide }), flap); fm.rotation.x = Math.PI / 2;
  // the certificate (faces +z when standing); its origin is its bottom edge
  const cert = new THREE.Group(); g.add(cert);
  add(new RoundedBoxGeometry(11.2, 8.0, 0.12, 1, 0.05), paper, cert).position.y = 4.0;
  const face_ = face(11.0, 7.8, 90, (x, w, h) => {
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
    x.strokeStyle = GOLD; x.lineWidth = 6; x.strokeRect(22, 22, w - 44, h - 44); x.lineWidth = 2; x.strokeRect(34, 34, w - 68, h - 68);
    x.textAlign = 'center'; x.fillStyle = INK;
    x.font = FM(500, 30); x.fillText('MELETE FOUNDATION', w / 2, 120);
    x.font = F(600, 104); x.fillText('Scholarship', w / 2, 260);
    x.font = F(400, 32); x.fillStyle = '#6d6a64'; x.fillText('awarded to', w / 2, 340);
    x.font = F(500, 54); x.fillStyle = INK; x.fillText('Tejas Gharat', w / 2, 410);
    x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(120, 560, 230, 3); x.font = FM(500, 20); x.fillStyle = '#8c8984'; x.fillText('SIGNED', 235, 594);
  }, cert);
  face_.position.set(0, 4.0, 0.07);
  // the seal: a gold medallion with two ribbon tails, settling on the certificate's lower right corner
  const seal = new THREE.Group(); cert.add(seal);
  const SEAL = V(3.3, 1.9, 0.2);
  for (const sx of [-1, 1]) { const t = add(new THREE.BoxGeometry(0.75, 2.6, 0.06), std(SIG, 0.5), seal); t.position.set(sx * 0.45, -1.4, -0.05); t.rotation.z = sx * 0.28; }
  const med = add(new THREE.CylinderGeometry(1.15, 1.15, 0.22, 40), gold, seal); med.rotation.x = Math.PI / 2;
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, b = add(new THREE.SphereGeometry(0.2, 8, 6), gold, seal, { cast: false }); b.position.set(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0); }
  const mf = face(1.6, 1.6, 120, (x, w, h) => { x.fillStyle = '#d6a74a'; x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.fill(); x.strokeStyle = '#a97f2c'; x.lineWidth = 6; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 12, 0, 7); x.stroke(); x.fillStyle = '#8a6420'; x.textAlign = 'center'; x.font = F(700, 96); x.fillText('M', w / 2, h / 2 + 34); }, seal);
  mf.position.z = 0.12;
  blob(24, 16, g, 0.02, 0.4);
  const LIE = V(0, 0.62, 4.2), STAND = V(0, 1.85, -1.85);
  function anim(k) {
    flap.rotation.x = -2.6 * eio(lin(k, 0.04, 0.22));                       // 1 · the flap opens
    const up = eio(lin(k, 0.22, 0.6));                                     // 2 · the certificate slides out and stands on the easel
    cert.position.copy(LIE).lerp(STAND, up); cert.position.y += 3.5 * Math.sin(Math.PI * up);
    cert.rotation.x = mix(-Math.PI / 2, -0.24, eio(lin(k, 0.3, 0.6)));
    const d = eout(lin(k, 0.66, 0.84)), sw = lin(k, 0.84, 1);              // 3 · the seal comes down onto its corner and settles
    seal.visible = k > 0.64;
    seal.position.copy(SEAL).add(V(0, 5 * (1 - d), 3 * (1 - d)));
    seal.rotation.z = 0.25 * (1 - d) + 0.08 * Math.sin(sw * Math.PI * 3) * (1 - sw);
  }
  anim(0);
  return { g, anim, pts: { press: () => g.worldToLocal(cert.localToWorld(V(-4.6, 7.4, 0.1))), seal: () => g.worldToLocal(seal.localToWorld(V(1.1, 0.6, 0.1))) } };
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
    x.fillStyle = '#b9b8b3'; x.font = FM(500, 26); x.fillText('OF 22,000', 330, 82); x.fillText('13TH IN THE UK', 330, 126);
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

// ------------------------------------------------------------------ 3 · QES Steve Jobs prize: Amphora, version control for documents
// A document splits into two drafts, each draft edits it, and they merge back with the conflict shown and resolved; the
// History board behind draws the version graph as it happens (changes flow downwards, one column per draft).
// The document, its words and the draft names are illustrative; the terms (drafts, merge request, conflict, History) are Amphora's.
function buildAmphora() {
  const g = new THREE.Group();
  add(new RoundedBoxGeometry(21, 1.6, 12, 3, 0.4), lacquer(), g).position.y = 0.8;
  add(new RoundedBoxGeometry(21.2, 0.5, 0.4, 1, 0.15), std('#151517', 0.5), g).position.set(0, 1.2, 6.0);
  const BRONZE = '#b8864a', GREEN = '#21b65a', BLUE = '#3b82f6', AMBER = '#f2b51c';
  // ---- the History board at the back: Amphora's dark theme, a bronze version graph standing out from it in relief
  const BD = new THREE.Group(); BD.position.set(0, 14.3, -3.8); g.add(BD);
  for (const x of [-4.2, 4.2]) add(new THREE.CylinderGeometry(0.22, 0.22, 9.4, 10), steel, g).position.set(x, 6.2, -4.1);
  add(new RoundedBoxGeometry(12, 10.4, 0.5, 2, 0.2), std('#151517', 0.5), BD);
  const bf = face(11.4, 9.8, 60, (x, w, h) => {
    x.fillStyle = '#1d1e21'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#26272b'; x.fillRect(0, 0, w, 66);
    x.fillStyle = '#ecebe6'; x.font = F(600, 30); x.fillText('History', 24, 44);
    x.fillStyle = '#8a8a90'; x.font = FM(500, 20); x.textAlign = 'right'; x.fillText('PROPOSAL.DOCX', w - 24, 42); x.textAlign = 'left';
    x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 2; x.setLineDash([6, 10]);   // the three columns
    for (const c of [-3.0, 0, 3.0]) { const px = (c / 11.4 + 0.5) * w; x.beginPath(); x.moveTo(px, 86); x.lineTo(px, h - 18); x.stroke(); }
    x.setLineDash([]); x.fillStyle = '#c9a35d'; x.font = FM(500, 24); x.fillText('MAIN', (0.85 / 11.4 + 0.5) * w, (0.5 - 2.6 / 9.8) * h + 8);
  }, BD, { emissive: true }); bf.position.z = 0.26; bf.material.emissiveIntensity = 0.9;
  const Z = 0.42, N = { o: V(0, 2.6, Z), a: V(-3.0, 0.1, Z), b: V(3.0, 0.1, Z), m: V(0, -2.9, Z) };
  const bronzeM = new THREE.MeshPhysicalMaterial({ color: BRONZE, roughness: 0.3, metalness: 1, clearcoat: 0.4 });
  const draftM = std('#a9a9ae', 0.4, 0.6);
  // edges grow along their length (draw range); drafts are grey (proposed), main and the merge are bronze (accepted)
  const edge = (a, b, mat) => {   // leaves a node straight down, bends into the next column, arrives from above
    const d = Math.min(1.3, (a.y - b.y) / 2.2), c = new THREE.CubicBezierCurve3(a, V(a.x, a.y - d, Z), V(b.x, b.y + d, Z), b);
    const m = add(new THREE.TubeGeometry(c, 48, 0.1, 8), mat, BD, { cast: false }); m.geometry.setDrawRange(0, 0); return m;
  };
  const grow = (m, t) => m.geometry.setDrawRange(0, Math.floor(t * 48) * 8 * 6);
  const top = (p) => p.clone().add(V(0, 0.5, 0)), bot = (p) => p.clone().add(V(0, -0.5, 0));   // the rings' rims: edges stop at a draft's ring, not through it
  const eA = edge(N.o, top(N.a), draftM), eB = edge(N.o, top(N.b), draftM);
  const eAm = edge(bot(N.a), N.m, draftM), eBm = edge(bot(N.b), N.m, draftM);
  const eMain = edge(N.o, N.m, bronzeM);
  const disc = new THREE.CylinderGeometry(0.58, 0.58, 0.32, 28).rotateX(Math.PI / 2), ring = new THREE.TorusGeometry(0.5, 0.13, 10, 32);
  add(disc, bronzeM, BD).position.copy(N.o);
  const rA = add(ring, draftM, BD), rB = add(ring, draftM, BD); rA.position.copy(N.a); rB.position.copy(N.b);   // drafts: open rings, not versions yet
  const mRingM = new THREE.MeshStandardMaterial({ color: AMBER, emissive: AMBER, emissiveIntensity: 0.25, roughness: 0.4 });
  const mRing = add(ring, mRingM, BD); mRing.position.copy(N.m);   // the merge, pending: an amber ring
  const mDisc = add(disc, bronzeM, BD); mDisc.position.copy(N.m);   // then it lands: a solid bronze version
  const pulse = add(new THREE.TorusGeometry(0.62, 0.06, 6, 40), new THREE.MeshBasicMaterial({ color: '#ffe2b0', transparent: true, opacity: 0, depthWrite: false }), BD, { cast: false }); pulse.position.copy(N.m);
  const tag = (txt, p, dx) => { const t = face(1.6, 0.6, 100, (x, w, h) => { x.fillStyle = '#1d1e21'; x.fillRect(0, 0, w, h); x.fillStyle = '#b4b4b9'; x.font = FM(500, 30); x.textAlign = dx < 0 ? 'right' : 'left'; x.fillText(txt, dx < 0 ? w - 2 : 2, h / 2 + 9); }, BD, { emissive: true });
    t.material.emissiveIntensity = 0.9; t.material.transparent = true; t.material.opacity = 0; t.material.depthWrite = false; t.position.set(p.x + dx, p.y, 0.28); return t; };
  const tA = tag('DRAFT A', N.a, -1.6), tB = tag('DRAFT B', N.b, 1.6);   // beside each draft's node
  // ---- the documents: paper cards on small black stands. The page is redrawn only when its state changes.
  const CW = 6, CH = 7.6, PX = 80, cw = CW * PX, ch = CH * PX;
  const tint = { A: 'rgba(33,182,90,.22)', B: 'rgba(59,130,246,.22)', C: 'rgba(242,181,28,.55)', R: 'rgba(184,134,74,.28)', G: 'rgba(33,182,90,.22)' };
  const edgeC = { A: GREEN, B: BLUE, C: AMBER, R: BRONZE, G: GREEN };
  function page(x, w, h, s) {
    const [name, budget, bHi, bSw, due, dHi, dSw, badge] = JSON.parse(s);
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#8a8a90'; x.font = FM(500, 20); x.fillText('PROPOSAL.DOCX', 26, 44);
    const main = name === 'Main'; x.font = FM(600, 20); const tw = x.measureText(name.toUpperCase()).width + 28;
    x.fillStyle = main ? BRONZE : '#efeee9'; x.beginPath(); x.roundRect(w - 24 - tw, 20, tw, 34, 17); x.fill();
    x.fillStyle = main ? '#fbfaf6' : INK; x.fillText(name.toUpperCase(), w - 24 - tw + 14, 44);
    x.fillStyle = INK; x.font = F(600, 54); x.fillText('Proposal', 26, 122);
    const bars = (y, ws) => { x.fillStyle = '#dddcd6'; ws.forEach((bw, i) => x.fillRect(26, y + i * 24, bw, 10)); };
    bars(150, [420, 380]);
    const row = (y, k, v, hi, sweep) => {
      if (hi) { x.fillStyle = tint[hi]; x.fillRect(16, y - 30, (w - 32) * sweep, 56); x.fillStyle = edgeC[hi]; x.fillRect(16, y - 30, 6, 56); }
      x.fillStyle = '#55555b'; x.font = F(500, 32); x.fillText(k, 34, y + 11);
      x.fillStyle = INK; x.font = F(600, 32); x.textAlign = 'right'; x.fillText(v, w - 30, y + 11); x.textAlign = 'left';
    };
    row(236, 'Budget', budget, bHi, bSw);
    bars(290, [400, 300]);
    row(374, 'Due', due, dHi, dSw);
    bars(430, [420, 390, 260]);
    if (badge) {
      const col = { '1 conflict': AMBER, '1/1 resolved': BRONZE, 'Merged': GREEN }[badge];
      x.font = FM(600, 20); const bw = x.measureText(badge.toUpperCase()).width + 44;
      x.fillStyle = col; x.beginPath(); x.roundRect(26, h - 70, bw, 40, 20); x.fill();
      x.fillStyle = badge === '1 conflict' ? INK : '#fbfaf6'; x.beginPath(); x.arc(46, h - 50, 5, 0, 7); x.fill(); x.fillText(badge.toUpperCase(), 60, h - 43);
    }
  }
  const stand = new RoundedBoxGeometry(4.2, 0.7, 1.8, 2, 0.25), paper = new RoundedBoxGeometry(CW, CH, 0.14, 1, 0.05), standM = std('#151517', 0.4, 0.3), paperM = std('#fbfaf6', 0.8);
  function card() {
    const c = new THREE.Group(); g.add(c);
    add(stand, standM, c).position.y = 0.35;
    const tilt = new THREE.Group(); tilt.position.y = 0.45; tilt.rotation.x = -0.12; c.add(tilt);
    add(paper, paperM, tilt).position.y = CH / 2;
    const f = liveFace(CW - 0.1, CH - 0.1, PX, page, tilt); f.position.set(0, CH / 2, 0.075);
    return { c, tilt, f };
  }
  // a point on a card's page, from canvas pixels, in the model's frame
  const onPage = (k, px, py) => { k.c.updateMatrix(); k.tilt.updateMatrix(); return V(CW * (px / cw - 0.5), CH * (1 - py / ch), 0.2).applyMatrix4(k.tilt.matrix).applyMatrix4(k.c.matrix); };
  const A = card(), B = card(), M = card();   // M (main) last, in front
  const HOME = V(0, 1.6, 2.6), BEHIND = V(0, 1.6, 2.15);
  M.c.position.copy(HOME);
  // the chosen side of the conflict: a slip with Draft A's line, carried from Draft A into the merge
  const slip = new THREE.Group(); g.add(slip);
  add(new RoundedBoxGeometry(2.7, 0.75, 0.1, 1, 0.04), std('#fbfaf6', 0.6), slip);
  const sf = face(2.6, 0.66, 100, (x, w, h) => { x.fillStyle = tint.A; x.fillRect(0, 0, w, h); x.fillStyle = GREEN; x.fillRect(0, 0, 8, h); x.fillStyle = INK; x.font = F(600, 40); x.textAlign = 'right'; x.fillText('£4,500', w - 14, h / 2 + 14); }, slip);
  sf.position.z = 0.06; slip.rotation.x = -0.12;
  blob(28, 18, g, 0.02, 0.45);
  const type = (from, to, t) => (t <= 0 ? from : t >= 1 ? to : to.slice(0, Math.max(1, Math.round(to.length * t))));
  const place = (k, p, ry, y = 0) => { k.c.position.copy(p); k.c.position.y += y; k.c.rotation.y = ry; };
  const OUT = { A: V(-6.9, 1.6, 1.7), B: V(6.9, 1.6, 1.7) }, MR = { A: V(-6.4, 1.6, 0.9), B: V(6.4, 1.6, 0.9) };
  function anim(k) {
    // 1 · branch (0.05–0.24): two drafts slide out from behind the document; their columns grow on the graph
    const out = eio(lin(k, 0.05, 0.22)), inn = eio(lin(k, 0.46, 0.58)), home = eio(lin(k, 0.8, 0.92));
    for (const [D, s] of [[A, -1], [B, 1]]) {
      const key = s < 0 ? 'A' : 'B', p = BEHIND.clone().lerp(OUT[key], out).lerp(MR[key], inn).lerp(BEHIND, home);
      place(D, p, -s * (0.14 * out + 0.22 * inn) * (1 - home), 0.9 * Math.sin(Math.PI * out) * (1 - inn) - 0.5 * home);
      D.c.visible = k > 0.05 && k < 0.93;
    }
    grow(eA, eio(lin(k, 0.08, 0.2))); grow(eB, eio(lin(k, 0.08, 0.2)));
    for (const [r, t] of [[rA, tA], [rB, tB]]) { const a = eout(lin(k, 0.18, 0.24)); r.scale.setScalar(Math.max(0.001, a)); r.visible = a > 0; t.material.opacity = sm(lin(k, 0.2, 0.28)); }
    // 2 · edits (0.26–0.44): Draft A changes the budget; Draft B changes the budget too, and the date
    const eAt = lin(k, 0.27, 0.35), eBt = lin(k, 0.33, 0.41), eBd = lin(k, 0.37, 0.44);
    const pick = band(k, 0.62, 0.65, 0.74, 0.78);   // Draft A's line is the one picked
    const sw = (t) => +sm(lin(t, 0, 0.35)).toFixed(2);   // the highlight sweeps across the line, then the new words are typed
    A.f.userData.set(JSON.stringify(['Draft A', type('£4,000', '£4,500', lin(eAt, 0.35, 1)), eAt > 0 ? 'A' : '', sw(eAt), 'May', '', 1, '']));
    B.f.userData.set(JSON.stringify(['Draft B', type('£4,000', '£5,000', lin(eBt, 0.35, 1)), eBt > 0 ? 'B' : '', sw(eBt), type('May', 'June', lin(eBd, 0.35, 1)), eBd > 0 ? 'B' : '', sw(eBd), '']));
    A.tilt.position.z = 0.25 * pick;
    // 3 · merge (0.46–0.62): both drafts come back to the document; the date merges by itself, the budget is a conflict, shown
    const clean = k >= 0.54, conflict = k >= 0.58, resolved = k >= 0.76, merged = k >= 0.9;
    const budget = resolved ? '£4,500' : conflict ? '£4,500 · £5,000' : '£4,000', bHi = resolved ? (merged ? '' : 'R') : conflict ? 'C' : '';
    M.f.userData.set(JSON.stringify(['Main', budget, bHi, 1, clean ? 'June' : 'May', clean && !merged ? 'G' : '', 1, merged ? 'Merged' : resolved ? '1/1 resolved' : conflict ? '1 conflict' : '']));
    grow(eAm, eio(lin(k, 0.48, 0.6))); grow(eBm, eio(lin(k, 0.48, 0.6))); grow(eMain, eio(lin(k, 0.48, 0.6)));
    const mIn = eout(lin(k, 0.57, 0.62)); mRing.scale.setScalar(Math.max(0.001, mIn)); mRing.visible = mIn > 0 && k < 0.9;
    mRingM.emissiveIntensity = 0.25 + 0.6 * Math.max(0, Math.sin(Math.PI * clamp((k - 0.6) / 0.06))) + 0.6 * Math.max(0, Math.sin(Math.PI * clamp((k - 0.68) / 0.06)));
    // 4 · resolve (0.64–0.78): the picked line travels from Draft A into the document
    const fly = eio(lin(k, 0.66, 0.76)), a0 = onPage(A, 330, 236), b0 = onPage(M, 330, 236);
    slip.visible = fly > 0 && fly < 1; slip.position.copy(a0).lerp(b0, fly); slip.position.y += 2.2 * Math.sin(Math.PI * fly); slip.position.z += 0.5 * Math.sin(Math.PI * fly);
    slip.rotation.y = A.c.rotation.y * (1 - fly);
    // 5 · land (0.86–0.96): the drafts fold back in; the merge becomes a version on the graph
    const land = eout(lin(k, 0.88, 0.94)); mDisc.visible = land > 0; mDisc.scale.setScalar(Math.max(0.001, land));
    const pu = lin(k, 0.89, 0.99); pulse.scale.setScalar(1 + 1.6 * pu); pulse.material.opacity = 0.8 * Math.sin(Math.PI * pu);
  }
  anim(0);
  return { g, anim, pts: { graph: () => V(-5.4, 17.6, -3.4), drafts: () => V(3.4, 14.8, -3.4), merge: () => V(2.6, 6.8, 2.9), version: () => V(-2.4, 2.9, 2.9) } };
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
  const dash = new THREE.Group(); dash.position.set(0.4, 6.7, -2.6); g.add(dash);   // left of the till's display, so every bar (ours, orange, last) is in view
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
  return { g, anim, pts: { shop: () => V(-9.4, 16.4, 0.6), till: () => V(7.6, 9.2, 0.6), dash: () => V(2.6, 12.2, -2.6), cup: () => cup.position.clone().add(V(0, 1.8, 0)) } };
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
    labels: [{ p: 'press', t: 'Scholarship', s: 'Melete Foundation', dx: -70, dy: -60, side: 'l', at: 0.55 }, { p: 'seal', t: 'Then an internship', s: 'with them', dx: 80, dy: 40, side: 'r', at: 0.86 }] },
  { id: 'imc', name: 'IMC Prosperity 4', tag: ['IMC Prosperity 4', '62nd of 22,000'], build: buildTrade, dur: 4.4,
    title: 'IMC Prosperity 4. 62nd of 22,000.',
    facts: [['Contest', 'IMC\'s trading challenge: write algorithms that trade on a simulated market.'], ['Result', 'My team came 62nd of 22,000 in the qualifiers, and 13th in the UK.']],
    labels: [{ p: 'chart', t: 'Prices', s: 'illustrative', dx: -60, dy: -60, side: 'l' }, { p: 'book', t: 'Order book', s: 'bids and asks', dx: 70, dy: -60, side: 'r' }, { p: 'order', t: 'Our order', s: 'fills', dx: 80, dy: 50, side: 'r', at: 0.62 }, { p: 'res', t: 'Result', s: '13th in the UK', dx: -110, dy: 20, side: 'l', at: 0.9 }] },
  { id: 'qes', name: 'QES Steve Jobs prize', tag: ['QES', 'Steve Jobs prize'], build: buildAmphora, dur: 4.8,
    title: 'The QES Steve Jobs prize, for Amphora.',
    facts: [['Prize', 'For pitching and demoing a product. We pitched Amphora, then showed it working.'], ['Amphora', 'Version control for documents like .docx, for people with no technical background. Drafts, merge requests, a version graph: Git underneath, plain words on top.']],
    labels: [{ p: 'graph', t: 'Version graph', s: 'History · illustrative', dx: -60, dy: -50, side: 'l' }, { p: 'drafts', t: 'Two drafts', s: 'of one .docx', dx: 70, dy: -60, side: 'r', at: 0.22 }, { p: 'merge', t: 'Merge, conflict shown', s: 'pick a side, then apply', dx: 110, dy: -130, side: 'r', at: 0.6 }, { p: 'version', t: 'Merged', s: 'a new version on the graph', dx: -90, dy: -50, side: 'l', at: 0.93 }] },
  { id: 'palantir', name: 'Palantir Brew and Build', tag: ['Palantir', 'Brew and Build'], build: buildCafe, dur: 4.2,
    title: 'Palantir Brew and Build. We won.',
    facts: [['Hackathon', 'An invitational hackathon: build a coffee shop on Palantir\'s Foundry.'], ['Result', 'Ours was the most profitable shop.']],
    labels: [{ p: 'shop', t: 'Coffee shop', s: 'one cup at a time', dx: -70, dy: -60, side: 'l' }, { p: 'till', t: 'Till', s: 'every sale counts', dx: 80, dy: -40, side: 'r', at: 0.52 }, { p: 'dash', t: 'Profit by shop', s: 'ours in orange · illustrative', dx: 70, dy: -80, side: 'r', at: 0.82 }] },
  { id: 'cue', name: 'CUE demo day', tag: ['CUE demo day', '5th'], build: buildDemo, dur: 4.0,
    title: 'CUE demo day. 5th, with Ergoflow.',
    facts: [['Six days', 'From the idea to the stage at CUE demo day.'], ['Ergoflow', 'The model router in the Software section. We came 5th.']],
    labels: [{ p: 'cal', t: 'Six days', s: 'idea to demo day', dx: -70, dy: -60, side: 'l' }, { p: 'router', t: 'Ergoflow', s: 'the router', dx: 80, dy: 40, side: 'r' }, { p: 'ros', t: '5th', s: 'CUE demo day', dx: 70, dy: -60, side: 'r', at: 0.8 }] },
];
