// The plans the shading reads: height as the sun sees it, height from above, what stands there in colour, and (outside the
// detailed centre) the ground itself. Each covers a 3.6 km square that follows the aircraft. It is a torus: a place keeps
// its spot in the texture for as long as it is within reach, so flying on only means redrawing the squares that come into
// range, one at a time. Every square is drawn on a small board with its own depth and then copied across.
import * as THREE from 'three';
const { min, max, abs, round, floor } = Math, mod = a => ((a % W) + W) % W;
export const SPAN = 3600, CELL = 225, W = SPAN / CELL;
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';

/** gather(rect, mode) lists what stands on, or throws its shadow into, a square; ready(rect) says whether all of it is there yet.
 */
export function createPlans(renderer, U, small, { gather, ready }) {
  const big = min(renderer.capabilities.maxTextureSize, small ? 3072 : 6144), mid = small ? 1024 : 2048, far = 2048, HF = THREE.HalfFloatType, wrap = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, depthBuffer: false };
  const sheet = (n, format, type, mips) => new THREE.WebGLRenderTarget(n, n, { ...wrap, format, type, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter });
  const lit = sheet(big, THREE.RedFormat, HF, false), high = sheet(mid, THREE.RedFormat, HF, true), top = sheet(mid, THREE.RGBAFormat, HF, true); let ground = null, slate = null;
  const board = new THREE.WebGLRenderTarget(big / 4, big / 4, { type: HF, minFilter: THREE.NearestFilter, magFilter: THREE.LinearFilter });
  const cam = new THREE.Camera(), bench = new THREE.Scene(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); bench.matrixWorldAutoUpdate = false;
  const copy = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: VS, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform float k; void main(){ gl_FragColor=texture2D(t,vUv*k); }' })); copy.frustumCulled = false; copy.matrixAutoUpdate = false;
  const aimAt = (rt, x, y, n) => { rt.viewport.set(x, y, n, n); rt.scissor.set(x, y, n, n); rt.scissorTest = true; renderer.setRenderTarget(rt); };
  const show = list => { bench.children = list; renderer.render(bench, cam); };
  const held = new Int32Array(W * W * 2).fill(1e6), at = (i, j) => (mod(i) + W * mod(j)) * 2, mark = (i, j, ok) => { const k = at(i, j); held[k] = ok ? i : 1e6; held[k + 1] = j; }, has = (i, j) => { const k = at(i, j); return held[k] === i && held[k + 1] === j; };
  const press = (from, k, to, i, j, n, mips) => { const c = to.width / W; copy.material.uniforms.t.value = from.texture; copy.material.uniforms.k.value = k; if (to.texture.minFilter !== THREE.LinearFilter) to.texture.generateMipmaps = mips; aimAt(to, mod(i + W / 2) * c, mod(j + W / 2) * c, n * c); show([copy]); };
  const rectOf = (i, j, n) => ({ x0: i * CELL, z0: j * CELL, x1: (i + n) * CELL, z1: (j + n) * CELL });
  /** n squares by n; mips: also bring the smaller copies of the textures up to date */
  function draw(i, j, n, mips) {
    const auto = renderer.autoClear, r = rectOf(i, j, n); renderer.autoClear = false; U.uWin.value.set((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 2 / (n * CELL)); cam.position.set(U.uWin.value.x, 150, U.uWin.value.y); cam.updateMatrixWorld();
    for (const [mode, to] of [[1, lit], [2, high], [3, top]]) { const c = to.width / W * n; U.uBake.value = mode; aimAt(board, 0, 0, c); renderer.setClearColor(0, 1); renderer.clear(); show(gather(r, mode)); U.uBake.value = 0; press(board, c / board.width, to, i, j, n, mips); if (mode === 1) U.tSunlit.value = lit.texture; if (mode === 2) U.tHeight.value = high.texture; }
    U.tTop.value = top.texture;
    if (ground) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const m = ground.paint(rectOf(i + a, j + b, 1)); if (!m) continue; U.uWin.value.set((i + a + .5) * CELL, (j + b + .5) * CELL, 2 / CELL); aimAt(slate, 0, 0, slate.width); renderer.setClearColor(0x0000ff, 1); renderer.clear(); show(m); press(slate, 1, ground.sheet, i + a, j + b, 1, mips && a === n - 1 && b === n - 1); }
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) mark(i + a, j + b, true); renderer.setRenderTarget(null); renderer.autoClear = auto; bench.children = [];
  }
  let ci = 0, cj = 0, free = false, idle = false, since = 0, wait = 0; const setMid = () => U.uMid.value.set(ci * CELL, cj * CELL);
  return {
    get settled() { return idle || wait > 0; }, get memory() { return [lit, high, top, board, slate, ground?.sheet]; },
    /** The whole square about the middle of town, at the start, or wherever the aircraft is once lost memory is back. Textures not yet drawn are taken out first: they may not be read while being written. */
    async whole(x, z, pause) { ci = round(x / CELL / 4) * 4; cj = round(z / CELL / 4) * 4; setMid(); U.tSunlit.value = U.tHeight.value = U.tTop.value = null; held.fill(1e6);
      for (const rt of [lit, high, top]) { rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height); if (rt.texture.minFilter !== THREE.LinearFilter) rt.texture.generateMipmaps = true; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.setRenderTarget(null); } // allocated with room for the smaller copies
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = ci - W / 2 + i * 4, b = cj - W / 2 + j * 4; if (ready(rectOf(a, b, 4))) draw(a, b, 4, i + j === 6); await pause(); } idle = false; },
    /** From here on the square may leave the centre. paint(rect) -> meshes, or null where the ground has a drawing of its own */
    release(paint) { const s = sheet(far, THREE.RGBAFormat, THREE.UnsignedByteType, true); s.texture.anisotropy = 8; slate = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false, samples: 4, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); ground = { paint, sheet: s }; renderer.setRenderTarget(s); renderer.setClearColor(0x0000ff, 1); renderer.clear(); renderer.setRenderTarget(null); U.tFar.value = s.texture; free = true; idle = false;
      for (let i = ci - W / 2; i < ci + W / 2; i++) for (let j = cj - W / 2; j < cj + W / 2; j++) if (i <= -W / 2 + 1 || i >= W / 2 - 2 || j <= -W / 2 + 1 || j >= W / 2 - 2) mark(i, j, false); }, // the rim was drawn before its neighbours were there
    /** Once a frame. Draws the nearest square that is missing, more than one if it is close by. */
    follow(x, z) {
      if (!free) return; if (abs(x - ci * CELL) > 160 || abs(z - cj * CELL) > 160) { const a = round(x / CELL), b = round(z / CELL); if (max(abs(a - ci), abs(b - cj)) > 6) held.fill(1e6); ci = a; cj = b; setMid(); idle = false; }
      if (idle || wait-- > 0) return; let left = 1; for (let turn = 0; turn < 10 && left > 0; turn++, left--) {
        let best = null, bd = 1e9, more = 0; for (let j = cj - W / 2; j < cj + W / 2; j++) for (let i = ci - W / 2; i < ci + W / 2; i++) { if (has(i, j)) continue; const d = max(abs((i + .5) * CELL - x), abs((j + .5) * CELL - z)); more++; if (d < bd && ready(rectOf(i, j, 1))) { bd = d; best = [i, j]; } }
        if (!best) { if (more) wait = 12; else idle = true; if (since) { since = 0; this.tidy(); } return; }
        if (!turn && bd < 700) left = 6; const last = ++since >= 8; if (last) since = 0; draw(best[0], best[1], 1, last); }
    },
    /** brings the smaller copies up to date without drawing anything new */
    tidy() { for (const rt of [high, top, ground?.sheet]) if (rt) { rt.texture.generateMipmaps = true; rt.scissorTest = true; rt.scissor.set(0, 0, 0, 0); renderer.setRenderTarget(rt); const a = renderer.autoClear; renderer.autoClear = false; bench.children = []; renderer.render(bench, cam); renderer.autoClear = a; renderer.setRenderTarget(null); } },
  };
}
