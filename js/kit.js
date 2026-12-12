// Shared kit: maths helpers, materials, procedural textures and geometry helpers used by every model.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE, RoundedBoxGeometry, mergeGeometries };

// ------------------------------------------------------------------ maths
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lin = (s, a, b) => clamp((s - a) / (b - a));
export const sm = (t) => t * t * (3 - 2 * t);
export const smr = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const ein = (t) => t * t * t;
export const eout = (t) => 1 - Math.pow(1 - t, 3);
export const mix = (a, b, t) => a + (b - a) * t;
export const band = (s, a0, a1, b0, b1) => sm(lin(s, a0, a1)) * (1 - sm(lin(s, b0, b1)));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const $ = (id) => document.getElementById(id);
export const rot2 = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

// ------------------------------------------------------------------ textures
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const carbonTex = canvasTex(256, 256, (g, w) => {
  const n = 8, cs = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const horiz = ((i + j) >> 1) % 2 === 0;
    const gr = horiz ? g.createLinearGradient(0, j * cs, 0, (j + 1) * cs) : g.createLinearGradient(i * cs, 0, (i + 1) * cs, 0);
    const b = horiz ? 52 : 40;
    gr.addColorStop(0, `rgb(${b - 14},${b - 13},${b - 11})`); gr.addColorStop(0.5, `rgb(${b + 10},${b + 11},${b + 13})`); gr.addColorStop(1, `rgb(${b - 14},${b - 13},${b - 11})`);
    g.fillStyle = gr; g.fillRect(i * cs, j * cs, cs, cs);
  }
});
carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping; carbonTex.repeat.set(0.55, 0.55);
export const brushed = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#bbb'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) { const v = 150 + Math.floor(hash(y * 1.7) * 80); g.fillStyle = `rgba(${v},${v},${v},.6)`; g.fillRect(0, y, w, 1); }
}, false);
// fine grain for powder coat, foam and rubber (used as a bump map)
export const grain = canvasTex(256, 256, (g, w, h) => {
  const d = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const v = 110 + Math.floor(hash(i * 0.731 + 3) * 60); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
}, false);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
const grainR = (rep) => { const t = grain.clone(); t.repeat.set(rep, rep); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };

// ------------------------------------------------------------------ materials (one shared palette, so every set is lit and finished the same way)
export const std = (c, r, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
export const M = {
  carbon: new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: carbonTex, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.22 }),
  cEdge: std('#4b4c4f', 0.88),
  anod: std('#4a4d55', 0.32, 0.85),
  anodDark: std('#26272b', 0.4, 0.7),
  alu: std('#c9cbce', 0.3, 1, { roughnessMap: brushed }),
  steel: std('#d4d6d9', 0.22, 1),
  chrome: std('#e8eaec', 0.08, 1),
  copper: std('#c47a45', 0.38, 1),
  copperPipe: std('#c98055', 0.3, 1),
  brass: std('#c7a15c', 0.34, 1),
  prop: new THREE.MeshPhysicalMaterial({ color: '#ff5a24', roughness: 0.28, transparent: true, opacity: 0.9, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
  pcb: std('#17191a', 0.55),
  pcbBlue: std('#1d2f4a', 0.5),
  chip: std('#0f0f10', 0.38),
  gold: std('#d7b25e', 0.25, 1),
  rubber: std('#1d1d1e', 0.9),
  tyre: std('#1a1a1a', 0.86, 0, { bumpMap: grainR(10), bumpScale: 0.4 }),
  tan: std('#a5774c', 0.8),
  leather: new THREE.MeshPhysicalMaterial({ color: '#6b4126', roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.5 }),
  silRed: std('#b3221a', 0.55),
  silBlk: std('#151516', 0.55),
  wire: std('#1b1b1c', 0.45),
  xt: std('#e8b81a', 0.42),
  xt2: std('#d9a812', 0.5),
  lens: new THREE.MeshPhysicalMaterial({ color: '#08090c', roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.7, iridescenceIOR: 1.6, envMapIntensity: 1.6 }),
  camBody: std('#1b1b1d', 0.55),
  tpu: std('#2a2a2c', 0.78),
  scaleBody: new THREE.MeshPhysicalMaterial({ color: '#fbfbf9', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
  scaleTop: std('#e9eaeb', 0.24, 1, { roughnessMap: brushed }),
  dispGlass: new THREE.MeshPhysicalMaterial({ color: '#0a0b0c', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }),
  plinth: std('#f7f6f3', 0.6),
  pla: std('#5f6268', 0.66),
  plaDark: std('#2b2c2f', 0.6),
  plaBlack: std('#202124', 0.62, 0, { bumpMap: grainR(6), bumpScale: 0.15 }),
  usb: std('#efeeea', 0.55),
  window: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.14, clearcoat: 1, envMapIntensity: 2.2 }),
  clear: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false }),
  figure: new THREE.MeshPhysicalMaterial({ color: '#f7f6f3', roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.6, sheen: 0.3, sheenColor: new THREE.Color('#ffffff') }),
  frame: new THREE.MeshPhysicalMaterial({ color: '#1f3b33', roughness: 0.48, metalness: 0.35, clearcoat: 0.55, clearcoatRoughness: 0.35 }),
  rimBlack: std('#1c1c1e', 0.45, 0.6),
  spoke: std('#c9ccd0', 0.25, 1),
  foam: new THREE.MeshPhysicalMaterial({ color: '#fbfbf9', roughness: 0.78, sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), bumpMap: grainR(4), bumpScale: 0.25 }),
  foamCut: std('#efe9dc', 0.95, 0, { bumpMap: grainR(3), bumpScale: 0.6 }),
  foamGrey: std('#8e9094', 0.92, 0, { bumpMap: grainR(3), bumpScale: 0.6 }),
  accent: new THREE.MeshPhysicalMaterial({ color: '#ff5a24', roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  phoneFrame: std('#3a3b3e', 0.3, 0.9),
  glassBlack: new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4 }),
  lockShell: new THREE.MeshPhysicalMaterial({ color: '#f8f8f6', roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
  hardened: std('#c3c7cb', 0.24, 1),
  road: std('#c6c2ba', 0.96, 0, { bumpMap: grainR(40), bumpScale: 0.6 }),
  paint: std('#ffffff', 0.7),
  meterCase: new THREE.MeshPhysicalMaterial({ color: '#e9e8e3', roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.6, bumpMap: grainR(5), bumpScale: 0.08 }),
  meterDark: std('#1a1a1b', 0.5),
  ecv: std('#f2c218', 0.45),
};
export const add = (geo, mat, parent, { cast = true, recv = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; parent.add(m); return m; };

// ------------------------------------------------------------------ geometry helpers
// flat plate from a list of 2D points (x, y_shape) → world (x, height, -y_shape), bottom at y=0
export function flatGeo(outline, holes, depth, bevel = 0.05, curve = 16) {
  const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curve });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0); return g;
}
export const circlePts = (cx, cy, r, n = 20, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - (a1 - a0 >= Math.PI * 2 - 1e-6 ? 0 : 1)); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
export const rrectPts = (w, h, r, cx = 0, cy = 0, n = 6) => {
  const p = []; const q = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI], [w / 2 - r, -h / 2 + r, Math.PI * 1.5]];
  for (const [x, y, a] of q) for (let i = 0; i <= n; i++) { const t = a + (Math.PI / 2) * i / n; p.push([cx + x + Math.cos(t) * r, cy + y + Math.sin(t) * r]); }
  return p;
};
export const tube = (pts, r, mat, parent, seg = 40, rs = 8) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p)))), seg, r, rs), mat, parent);
// a straight round bar between two points
const UPY = V(0, 1, 0);
export function bar(a, b, r, mat, parent, seg = 16, r2 = r) {
  const d = b.clone().sub(a), len = d.length();
  const m = add(new THREE.CylinderGeometry(r2, r, len, seg), mat, parent);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UPY, d.normalize()); return m;
}
// orient an existing Y-up mesh (length 1) between two points; used for posable limbs
export function place(m, a, b, len0 = 1) {
  const d = b.clone().sub(a), len = d.length();
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UPY, d.multiplyScalar(1 / Math.max(1e-6, len))); m.scale.set(1, len / len0, 1);
}
// soft contact shadow sprite
const blobTex = canvasTex(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  gr.addColorStop(0, 'rgba(30,24,16,.75)'); gr.addColorStop(0.45, 'rgba(30,24,16,.32)'); gr.addColorStop(1, 'rgba(30,24,16,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});
export function blob(w, d, parent, y = 0.04, op = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: op }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 1; m.castShadow = false; m.receiveShadow = false; m.userData.blob = true; parent.add(m); return m;
}
// two-bone IK: joint position for a limb from a to target t, bending towards hint
export function ik(a, t, l1, l2, hint) {
  const d = t.clone().sub(a); let dist = d.length(); const dir = d.clone().normalize();
  dist = Math.min(dist, l1 + l2 - 0.01); dist = Math.max(dist, Math.abs(l1 - l2) + 0.01);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const perp = hint.clone().addScaledVector(dir, -hint.dot(dir)).normalize();
  return { joint: a.clone().addScaledVector(dir, x).addScaledVector(perp, h), end: a.clone().addScaledVector(dir, dist) };
}
// cambered section (NACA 4-digit), cosine spaced, closed loop from the trailing edge over the top and back underneath
export function naca(m = 0.024, p = 0.4, t = 0.11, N = 28) {
  const up = [], lo = [];
  for (let i = 0; i <= N; i++) {
    const x = 0.5 * (1 - Math.cos(Math.PI * i / N));
    const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = x < p ? m / (p * p) * (2 * p * x - x * x) : m / ((1 - p) ** 2) * ((1 - 2 * p) + 2 * p * x - x * x);
    up.push([x, yc + yt]); lo.push([x, yc - yt]);
  }
  return [...up.reverse(), ...lo.slice(1)];   // TE → LE (top) → TE (bottom)
}
// loft closed 2D sections (x along chord, y up) along span stations; returns BufferGeometry. sec(i) → {pts:[[x,y]...], o:V, chord, twist}
export function loft(stations, sectionPts, { capA = false, capB = false } = {}) {
  const n = sectionPts.length, pos = [], idx = [];
  for (const st of stations) for (const [x, y] of sectionPts) {
    const c = st.chord, a = st.twist || 0;
    const lx = (x - 0.25) * c, ly = y * c;
    const rx = lx * Math.cos(a) + ly * Math.sin(a), ry = -lx * Math.sin(a) + ly * Math.cos(a);
    pos.push(st.o.x + rx, st.o.y + ry, st.o.z);
  }
  for (let i = 0; i < stations.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c2 = (i + 1) * n + j, d = (i + 1) * n + (j + 1) % n;
    idx.push(a, b, c2, b, d, c2);
  }
  const addCap = (si, flip) => {
    const base = pos.length / 3, st = stations[si];
    let cx = 0, cy = 0; for (let j = 0; j < n; j++) { cx += pos[(si * n + j) * 3]; cy += pos[(si * n + j) * 3 + 1]; }
    pos.push(cx / n, cy / n, st.o.z);
    for (let j = 0; j < n; j++) { const a = si * n + j, b = si * n + (j + 1) % n; if (flip) idx.push(a, base, b); else idx.push(a, b, base); }
  };
  if (capA) addCap(0, false);
  if (capB) addCap(stations.length - 1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// lathe-like solid from a closed profile swept around Y; convenience wrapper
export const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);

// Both instruments use the same pilot light. The front face is the
// registration point for the cut, independent of the housing's scale.
export function pilotLight(parent, position, radius, rear=false) {
  const light=new THREE.Group();
  parent.add(light);
  light.position.copy(position);
  light.scale.setScalar(radius);
  if(rear) light.rotation.y=Math.PI;
  for(const [r,depth,z,material] of [[1.36,.42,-.32,M.anod],[1.23,.14,-.11,M.alu],[1.12,.11,-.06,M.rubber]]) {
    const bezel=add(new THREE.CylinderGeometry(r,r,depth,80),material,light);
    bezel.rotation.x=Math.PI/2;
    bezel.position.z=z;
  }
  const lens=canvasTex(256,256,g=>{
    const glow=g.createRadialGradient(110,98,8,128,128,128);
    for(const [stop,color] of [[0,'#ffb578'],[.48,'#ff5526'],[.89,'#ff3213'],[1,'#bd250b']]) glow.addColorStop(stop,color);
    g.fillStyle=glow;g.fillRect(0,0,256,256);
    g.strokeStyle='#ffffff87';g.lineWidth=6;g.lineCap='round';
    g.beginPath();g.arc(128,128,105,3.7,4.45);g.stroke();
  });
  add(new THREE.CircleGeometry(1,96),new THREE.MeshBasicMaterial({map:lens,toneMapped:false}),light);
  return light;
}

// Bake rigid display copies only. Moving joints, translucent layers and
// meshes with different shadow settings must keep their own draw order.
export function batchDisplay(root) {
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert(), groups=new Map();
  root.traverseVisible(o=>{
    if(!o.isMesh || o.children.length || o.isInstancedMesh || Array.isArray(o.material) ||
       o.material.transparent || o.renderOrder || o.matrixWorld.determinant()<0) return;
    const g=o.geometry;
    const key=[o.material.id,o.castShadow,o.receiveShadow,!!g.index,Object.keys(g.attributes).sort()].join('/');
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(o);
  });
  for(const parts of groups.values()){
    if(parts.length<3) continue;
    const geometry=mergeGeometries(parts.map(o=>o.geometry.clone().applyMatrix4(
      new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld))));
    if(!geometry) continue;
    const first=parts[0];
    add(geometry,first.material,root,{cast:first.castShadow,recv:first.receiveShadow});
    for(const part of parts) part.removeFromParent();
  }
  return root;
}
