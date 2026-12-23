// The laptop, the desk and the room at about two in the morning. Centimetres; the desk top is y = 0.
import * as T from '../../vendor/three.module.min.js';
import { skin, slab, keycap, lathe, tube, join, noiseTexture } from './geo.js';
import { U, material, glass, editor, night } from './shade.js';
export const DECK = 1.5, PANEL = { w: 29.2, h: 18.25, y: 10.35, tilt: 20 * Math.PI / 180, pivot: [0, 1.3, -10.75] }, WELL = 1.36, PITCH = 1.9;
const ROWS = [ // legend:width in key units
  { z: -8.55, d: .82, keys: 'esc:1.5 f1 f2 f3 f4 f5 f6 f7 f8 f9 f10 f11 f12 del:1.5' },
  { z: -7.05, keys: '`~ 1! 2@ 3# 4$ 5% 6^ 7& 8* 9( 0) -_ =+ delete:2' },
  { z: -5.15, keys: 'tab:1.5 Q W E R T Y U I O P [{ ]} \\|:1.5' },
  { z: -3.25, keys: 'caps:1.75 A S D F G H J K L ;: \'" enter:2.25' },
  { z: -1.35, keys: 'shift:2.25 Z X C V B N M ,< .> /? shift:2.75' },
  { z: .55, keys: 'fn ctrl alt cmd:1.25 space:5.5 cmd:1.25 alt ← ↕ →' },
];
const WORN = 'E A S D O I N T R L H'.split(' ');
export async function makeDesk(small, breathe) {
  const scene = new T.Scene(), cast = [], add = (g, m, { shadow = true, at, rot, parent = scene } = {}) => { const o = new T.Mesh(g, m); if (at) o.position.set(...at); if (rot) o.rotation.set(...rot); parent.add(o); if (shadow) { o.layers.enable(1); } if (m.uniforms?.uRot) o.onBeforeRender = () => m.uniforms.uRot.value.setFromMatrix4(o.matrixWorld); return o; };
  U.tNoise.value = noiseTexture(); await breathe();
  // ---- keys
  const atlas = document.createElement('canvas'), C = 256; atlas.width = 12 * C; atlas.height = 10 * C; const x = atlas.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, atlas.width, atlas.height); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const wellC = document.createElement('canvas'); wellC.width = 1024; wellC.height = 390; const wx = wellC.getContext('2d'); wx.fillStyle = '#fff'; wx.fillRect(0, 0, 1024, 390); wx.shadowColor = '#000'; wx.shadowBlur = 9; wx.fillStyle = '#000';
  let cell = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, caps = []; let enter;
  const type = (s, wide, c) => { const cx = (c % 12 + (wide ? 1 : .5)) * C, cy = (Math.floor(c / 12) + .5) * C, f = (px, w = 500) => { x.font = `${w} ${px}px "Instrument Sans"`; }; const word = s.length > 2; if (s === '↕') { x.beginPath(); for (const [d, y] of [[-1, cy - 52], [1, cy + 52]]) { x.moveTo(cx - 17, y - d * 10); x.lineTo(cx + 17, y - d * 10); x.lineTo(cx, y + d * 14); } x.fill(); } else if (s === '←' || s === '→') { const d = s === '→' ? 1 : -1; x.beginPath(); x.moveTo(cx - d * 11, cy - 19); x.lineTo(cx - d * 11, cy + 19); x.lineTo(cx + d * 17, cy); x.fill(); } else if (word) { f(s[0] === 'f' && s.length < 4 ? 44 : 50); x.fillText(s, cx, cy + 2); } else if (s.length === 2 && !/^f\d|fn/.test(s)) { f(66); x.fillText(s[0], cx, cy + 40); x.fillText(s[1], cx, cy - 36); } else { f(s.length === 2 ? 48 : 88); x.fillText(s, cx, cy + 4); } };
  for (const row of ROWS) { await breathe(); let u = 0; for (const t of row.keys.split(' ')) { const k = /^(.+):([\d.]+)$/.exec(t), name = k ? k[1] : t, w = k ? +k[2] : 1, cw = w * PITCH - .28, cd = row.d || 1.62, px = (u + w / 2) * PITCH - 14.25; u += w;
    const g = keycap(cw, cd, { dome: name === 'space' }), n = g.attributes.position.count, wide = cw / 2 > 1; let c = -1, r = 0; if (name !== 'space') { if (wide && cell % 12 === 11) cell++; type(name, wide, cell); c = cell % 12; r = Math.floor(cell / 12); cell += wide ? 2 : 1; }
    const wear = name === 'space' ? .95 : name === 'enter' ? .85 : WORN.includes(name) ? .8 + rnd() * .2 : name.length > 2 ? .3 + rnd() * .2 : .25 + rnd() * .35, sd = rnd(), K = new Float32Array(n * 2), I = new Float32Array(n * 4), A = new Float32Array(n * 2), P = g.attributes.position.array;
    for (let i = 0; i < n; i++) { K[i * 2] = P[i * 3]; K[i * 2 + 1] = P[i * 3 + 2]; I.set([wear, sd, cw / 2, cd / 2], i * 4); A.set([c, r], i * 2); } g.setAttribute('aK', new T.BufferAttribute(K, 2)); g.setAttribute('aI', new T.BufferAttribute(I, 4)); g.setAttribute('aC', new T.BufferAttribute(A, 2));
    g.rotateZ((rnd() - .5) * .012); g.rotateX((rnd() - .5) * .012); const at = [px, WELL + (rnd() - .5) * .016, row.z];
    wx.fillRect((px - cw / 2 + 14.7) / 29.4 * 1024, (row.z - cd / 2 + 9.4) / 11.2 * 390, cw / 29.4 * 1024, cd / 11.2 * 390);
    if (name === 'enter') enter = { g, at, w: cw, d: cd }; else { g.translate(...at); caps.push(g); } } }
  { const d = x.getImageData(0, 0, atlas.width, atlas.height).data, a = new Uint8Array(atlas.width * atlas.height); for (let i = 0; i < a.length; i++) a[i] = d[i * 4]; const t = new T.DataTexture(a, atlas.width, atlas.height, T.RedFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.tLegend.value = t; }
  await breathe();
  { const t = new T.CanvasTexture(wellC); t.flipY = false; U.tWell.value = t; }
  const keyM = () => material('key', { col: [.022, .023, .026], rough: .41, f0: [.045, .045, .045], more: { uBase: { value: WELL } } });
  add(join(caps, ['aK', 'aI', 'aC']), keyM()); const em = keyM(), enterO = add(enter.g, em, { at: enter.at });
  // under Enter: the back of the cap, and a dark shaft with no floor. The well and the desk leave out its mouth while the key is up.
  const { w: EW, d: ED } = enter; add(new T.PlaneGeometry(EW - .1, ED - .1).rotateX(Math.PI / 2), material('plain', { col: [.02, .02, .022], rough: .6 }), { at: [0, .03, 0], parent: enterO }); add(slab(.62, .3, .62, .12, .04), material('plain', { col: [.09, .09, .095], rough: .5 }), { at: [0, -.12, 0], parent: enterO });
  const vsP = 'varying vec3 p; void main(){ p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }';
  U.uMouth.value.set(enter.at[0], enter.at[2], 0, 0); const mouthOpen = k => U.uMouth.value.set(enter.at[0], enter.at[2], k > 0 ? (EW - .12) / 2 : 0, (ED - .1) / 2);
  const shaft = add(new T.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 60, 4, 1, true).rotateY(Math.PI / 4).scale(EW - .12, 1, ED - .1), new T.ShaderMaterial({ side: T.BackSide, vertexShader: vsP, fragmentShader: `varying vec3 p; void main(){ float d=${WELL.toFixed(3)}-p.y, rib=.55+.45*smoothstep(.0,.12,abs(fract(d*1.1)-.5)); gl_FragColor=vec4((vec3(.15,.075,.032)*exp(-d*1.5)+vec3(.012,.014,.018)*exp(-d*.55))*rib,1.); }` }), { at: [enter.at[0], WELL - 30, enter.at[2]], shadow: false });
  shaft.visible = false;
  await breathe();
  // ---- the laptop's body: one continuous skin over the edge, across the deck and down into the key well
  const f = .16, B = [{ hw: 15, hd: 10.55, r: 1.1, y: .12 }], cz = 0; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; B.push({ hw: 15.2 - .3 * (1 - Math.sin(a)), hd: 10.75 - .3 * (1 - Math.sin(a)), r: 1.3 - .3 * (1 - Math.sin(a)), y: .5 - .35 * Math.cos(a) }); }
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2, s = f * (1 - Math.cos(a)); B.push({ hw: 15.2 - s, hd: 10.75 - s, r: 1.3 - s, y: DECK - f + f * Math.sin(a) }); }
  B.push({ hw: 15.2 - f - .01, hd: 10.75 - f - .01, r: 1.12, y: DECK });
  const H = (e, y) => ({ hw: 14.52 + e, hd: 5.42 + e, r: .42 + e, y, cz: -3.8 }); B.push(H(.065, DECK), H(.06, DECK)); for (let i = 1; i <= 4; i++) { const a = i / 4 * Math.PI / 2; B.push(H(.06 * (1 - Math.sin(a)), DECK - .06 * (1 - Math.cos(a)))); } B.push(H(-.001, WELL + .01), H(-.002, WELL));
  const metal = { col: [.012, .012, .013], rough: .43, f0: [.115, .115, .125] }, pad = { uPad: { value: new T.Vector4(0, 6.15, 5.7, 3.75) } };
  add(skin(B, { cap: false }), material('deck', { ...metal, more: pad }));
  add(new T.PlaneGeometry(29.1, 10.9).rotateX(-Math.PI / 2), material('well', { col: [.014, .014, .015], rough: .6 }), { at: [0, WELL + .002, -3.8], shadow: false });
  const feet = lathe([[0, 0], [.7, 0], [.7, .14], [0, .14]], 20); for (const i of [-13, 13]) for (const j of [-8.5, 8.5]) add(feet, material('plain', { rough: .8 }), { at: [i, 0, j] });
  await breathe();
  // ---- lid
  const lid = new T.Group(); lid.position.set(...PANEL.pivot); lid.rotation.x = -PANEL.tilt; scene.add(lid);
  add(slab(30.4, .5, 20.75, 1.3, .14).rotateX(Math.PI / 2), material('deck', { ...metal, more: { uPad: { value: new T.Vector4(0, 900, 1, 1) } } }), { at: [0, 10.35, -.5], parent: lid });
  add(slab(30.0, .06, 20.35, 1.1, .03).rotateX(Math.PI / 2), material('coffee', { col: [.002, .002, .002], rough: .12, f0: [.04, .04, .04] }), { at: [0, 10.35, -.03], parent: lid });
  const panel = add(new T.PlaneGeometry(PANEL.w, PANEL.h), glass(), { at: [0, PANEL.y, .034], parent: lid, shadow: false });
  add(new T.CylinderGeometry(.42, .42, 23, 28).rotateZ(Math.PI / 2), material('plain', { col: [.01, .01, .01], rough: .4 }), { at: [0, 1.28, -10.72] });
  await breathe();
  // ---- desk, cups, small things
  add(slab(230, 4, 84, 1.2, .5), material('oak', { col: [.30, .165, .078], rough: .46 }), { at: [0, -4, -8] });
  const mug = lathe([[0, .5], [2.6, .5], [2.75, 0], [3.2, 0], [3.7, .25], [3.98, .9], [4.05, 2], [4.05, 8.6], [4.02, 9.1], [3.93, 9.27], [3.8, 9.27], [3.7, 9.1], [3.68, 8.6], [3.68, 1.6], [3.3, .95], [0, .85]], 88), hand = tube([[3.9, 7.6, 0], [5.4, 7.9, 0], [6.7, 6.9, 0], [6.8, 4.9, 0], [5.8, 3.1, 0], [3.9, 2.4, 0]], .52, 50, 14); hand.scale(1, 1, 1.25); hand.computeVertexNormals();
  const cups = [], put = (a, r) => cups.push(new T.Vector3(a[0], a[2], r)), glaze = material('glaze', { col: [.045, .085, .095], rough: .2, f0: [.05, .05, .05] });
  const cup = (at, turn) => { const g = new T.Group(); g.position.set(...at); g.rotation.y = turn; scene.add(g); add(mug, glaze.clone(), { parent: g }).material.uniforms = { ...glaze.uniforms, uRot: { value: new T.Matrix3() } }; const m = g.children[0].material; g.children[0].onBeforeRender = () => m.uniforms.uRot.value.setFromMatrix4(g.children[0].matrixWorld); add(hand, material('plain', { col: [.045, .085, .095], rough: .2, f0: [.05, .05, .05] }), { parent: g }); add(new T.CircleGeometry(3.68, 60).rotateX(-Math.PI / 2), material('coffee', { col: [.018, .007, .003], rough: .06, f0: [.03, .03, .03] }), { at: [0, 3.9, 0], parent: g, shadow: false }); put(at, 3.4); };
  cup([26, 0, -7], .9);
  const paper = lathe([[0, .3], [2.85, .3], [2.9, 0], [3.0, 0], [3.02, .3], [3.95, 10.2], [4.05, 10.35], [4.15, 10.25], [4.12, 10.05]], 72), lidG = lathe([[4.18, 9.9], [4.3, 10.0], [4.3, 10.5], [4.15, 10.65], [3.95, 10.7], [3.85, 11.3], [3.7, 11.4], [3.55, 11.3], [3.5, 10.95], [0, 10.95]], 72);
  const takeaway = (at, rot = [0, 0, 0], lidded = true) => { const o = { at, rot }; add(paper, material('paper', { col: [.62, .59, .54], rough: .6, side: T.DoubleSide, sleeve: 1 }), o); if (lidded) add(lidG, material('plain', { col: [.02, .018, .017], rough: .32 }), o); put(at, 2.9); };
  takeaway([33.5, 0, -19]); takeaway([26.5, 0, -24], [0, 1.4, 0]); takeaway([-23, 0, -15], [0, .4, 0]);
  add(slab(7.4, .8, 15.2, 1, .2), material('coffee', { col: [.006, .006, .007], rough: .13, f0: [.045, .045, .045] }), { at: [23.6, 0, 13.5], rot: [0, -.35, 0] });
  add(tube([[15.0, .72, -7.5], [16.6, .7, -7.5], [18.4, .35, -8.6], [19.4, .22, -12], [17.5, .22, -17], [20, .22, -24], [34, .22, -31], [46, .22, -33]], .2, 160, 10), material('plain', { col: [.5, .49, .46], rough: .5 })); add(slab(1.7, .7, 1.1, .3, .12), material('plain', { col: [.5, .49, .46], rough: .4 }), { at: [15.9, .37, -7.5] });
  add(slab(15, 1.1, 21, .6, .15), material('plain', { col: [.035, .05, .06], rough: .7 }), { at: [-27, 0, 6], rot: [0, .16, 0] }); { const p = lathe([[0, 0], [.12, .1], [.35, 1.2], [.4, 1.5], [.4, 13], [.3, 13.4], [0, 13.5]], 24); p.rotateZ(Math.PI / 2 - .01); add(p, material('plain', { col: [.55, .26, .04], rough: .35 }), { at: [-20, 1.55, 3], rot: [0, .7, 0] }); }
  await breathe();
  // ---- the lamp
  const LP = new T.Vector3(29, 26, -6), aim = new T.Vector3(7, 0, -.5).sub(LP).normalize(), back = aim.clone().negate(), enamel = material('plain', { col: [.16, .035, .018], rough: .27, f0: [.05, .05, .05], side: T.FrontSide });
  U.uLamp.value.copy(LP); U.uAim.value.copy(aim); const head = new T.Group(); head.position.copy(LP); head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), back); scene.add(head);
  add(lathe([[7.0, -1.2], [7.1, -1.1], [7.0, -.6], [6.2, 2.2], [4.6, 4.9], [2.6, 6.5], [2.1, 7.2], [2.0, 9.6], [1.7, 10], [0, 10]], 80), enamel, { parent: head, shadow: false });
  add(lathe([[6.9, -1.1], [6.05, 2.1], [4.4, 4.7], [0, 6]], 80), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(vec3(1.,.62,.30)*mix(1.3,9.,pow(smoothstep(-1.5,5.,y),1.6)),1.); }' }), { parent: head, shadow: false });
  add(new T.SphereGeometry(2.3, 32, 20), new T.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(14.,9.4,5.4,1.); }' }), { at: [0, 1.6, 0], parent: head, shadow: false });
  const joint = LP.clone().addScaledVector(back, 9.5), brass = material('plain', { col: [.03, .02, .01], rough: .28, f0: [.62, .42, .2] }); add(tube([[42, 1, -20], [42.2, 18, -20], [41.6, 34, -18.5], [joint.x + 5, joint.y + 4.5, joint.z - 3], joint.toArray()], .42, 120, 14), brass, { shadow: false }); add(lathe([[0, 0], [8, 0], [8.1, .3], [7.9, .9], [7.2, 1.2], [1.4, 1.5], [.9, 2.4], [0, 2.4]], 80), enamel, { at: [42, 0, -20] }); cups.push(new T.Vector3(42, -20, 7.6));
  while (cups.length < 8) cups.push(new T.Vector3(999, 999, 0)); U.uCup.value = cups.slice(0, 8);
  await breathe();
  // ---- two other machines
  const other = (at, yaw, tilt, w, h, tone, body) => { const g = new T.Group(); g.position.set(...at); g.rotation.y = yaw; scene.add(g); const s = new T.Group(); s.position.y = body ? 1 : 12; s.position.z = body ? -10 : 0; s.rotation.x = -tilt; g.add(s); const dark = { col: [.03, .03, .032], rough: .4, f0: [.10, .10, .10] };
    add(slab(w + 1, .6, h + 1.2, body ? 1 : .5, .15).rotateX(Math.PI / 2), material('plain', dark), { at: [0, h / 2 + .6, -.62], parent: s }); const p = add(new T.PlaneGeometry(w, h), editor(tone), { at: [0, h / 2 + .6, 0], parent: s, shadow: false });
    if (body) { add(slab(w + 1, 1.4, 20.5, 1, .15), material('plain', { col: [.02, .02, .02], rough: .4, f0: [.3, .3, .31] }), { parent: g }); add(new T.PlaneGeometry(w - 2, 9.6).rotateX(-Math.PI / 2), material('plain', { col: [.006, .006, .006], rough: .5 }), { at: [0, 1.41, -4], parent: g, shadow: false }); } else { add(slab(6, 14, 1.6, .6, .1), material('plain', { ...dark, f0: [.3, .3, .31] }), { at: [0, 0, -2], parent: g }); add(slab(24, .9, 18, 2, .1), material('plain', { ...dark, f0: [.3, .3, .31] }), { at: [0, 0, -1], parent: g }); }
    return p; };
  const mon = other([84, 0, -30], -1.12, .03, 58, 33, [.10, .17, .26], false), lap = other([-41, 0, -34], .5, .32, 28, 17.6, [.12, .17, .22], true);
  scene.updateMatrixWorld(true); [panel, mon, lap].forEach((p, i) => { const g = p.geometry.parameters, e = p.matrixWorld; U.uRc.value[i].setFromMatrixPosition(e); U.uRx.value[i].set(g.width / 2, 0, 0).transformDirection(e).multiplyScalar(g.width / 2); U.uRy.value[i].set(0, g.height / 2, 0).transformDirection(e).multiplyScalar(g.height / 2); }); // a big monitor on the next desk, never in frame: the cool light on the near faces of the keys
  U.uRc.value[1].set(-52, 25, 20); U.uRx.value[1].set(-9, 0, -30); U.uRy.value[1].set(0, 17, 0); U.uRl.value[1].set(.55, .95, 1.5); U.uRl.value[2].set(.2, .3, .4);
  await breathe();
  // ---- window and walls
  const flat = (w, h, at, ry, col) => add(new T.PlaneGeometry(w, h), material('plain', { col, rough: .9, f0: [.02, .02, .02] }), { at, rot: [0, ry, 0], shadow: false });
  add(new T.PlaneGeometry(210, 130), night(), { at: [-25, 75, -80], shadow: false }); flat(400, 40, [0, -10, -79], 0, [.30, .26, .22]); flat(48, 200, [104, 80, -79], 0, [.34, .28, .23]); add(new T.PlaneGeometry(190, 130), night(1), { at: [128, 66, 15], rot: [0, -Math.PI / 2, 0], shadow: false }); 
  const bar = material('plain', { col: [.02, .02, .022], rough: .45, f0: [.06, .06, .06] }); for (const px of [-130, -60, 10, 80]) add(new T.BoxGeometry(4, 130, 5), bar, { at: [px, 75, -78], shadow: false }); for (const pz of [-78, -8, 62]) add(new T.BoxGeometry(5, 130, 4), bar, { at: [126, 75, pz], shadow: false }); add(new T.BoxGeometry(6, 4, 200), bar, { at: [126, 2, 15], shadow: false }); for (const py of [11, 82]) add(new T.BoxGeometry(212, 4, 6), bar, { at: [-25, py, -78], shadow: false });
  // ---- shadow map from the lamp, redrawn only when the key moves
  const S = small ? 2048 : 4096, rt = new T.WebGLRenderTarget(S, S, { depthTexture: new T.DepthTexture(S, S, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter }), sc = new T.PerspectiveCamera(76, 1, 6, 130); sc.position.copy(LP); sc.up.set(0, 0, -1); sc.lookAt(4, 0, -2); sc.updateMatrixWorld(); sc.layers.set(1); U.uShadow.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse.copy(sc.matrixWorld).invert()); U.tShadow.value = rt.depthTexture;
  const flatM = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });
  const castShadow = r => { U.tShadow.value = null; scene.overrideMaterial = flatM; r.setRenderTarget(rt); r.clear(); r.render(scene, sc); scene.overrideMaterial = null; r.setRenderTarget(null); U.tShadow.value = rt.depthTexture; };
  return { scene, panel, cover: new T.Mesh(panel.geometry, flatM), castShadow, press(d) { enterO.position.y = enter.at[1] - d * .15; }, enter: enter.at,
    open(k) { const a = -1.45 * k, h = ED / 2; enterO.rotation.x = a; enterO.position.set(enter.at[0], enter.at[1] - h * Math.sin(a) + .12 * k, enter.at[2] - h + h * Math.cos(a)); shaft.visible = k > 0; mouthOpen(k); } }; // hinged along its back edge
}
