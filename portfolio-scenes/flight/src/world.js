// Puts the town together: loads the survey, builds it, draws the plans the shading needs, and decides each frame
// what is worth drawing.
import * as THREE from 'three';
import { SKY_GLSL, STONE, TOWN, LEAVES, GROUND, SKY, CARS } from './shade.js';
import { loadTown, terrain, buildTown, HALF } from './town.js';
import { buildLandmarks, puntKit } from './landmarks.js';
import { leafTexture } from './foliage.js';
import { createTrees } from './trees.js';
import { createTraffic } from './traffic.js';
const { PI, sin, cos, min, max, abs, floor, hypot } = Math, RAD = PI / 180, el = 21 * RAD, az = 66 * RAD; // the sun: height, and bearing east of north
export const SUN = new THREE.Vector3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
const asset = f => new URL('../assets/' + f, import.meta.url).href;
const image = async (url, size) => { const b = await (await fetch(url)).blob(); return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(size ? { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' } : {}) }); };
const texture = (img, repeat, aniso = 8) => { const t = new THREE.Texture(img); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
export const breathe = () => document.hidden ? null : new Promise(r => setTimeout(r)); let since = 0; const pause = async () => { if (performance.now() - since < 9) return; await breathe(); since = performance.now(); };

export async function createWorld(renderer, small, tell = () => {}) {
  const [D, noise, waves, map, wat] = await Promise.all([loadTown(asset('town.dat')), image(asset('noise.png')), image(asset('waves.png')), image(asset('ground.png'), small ? 2048 : 0), image(asset('water.png'), small ? 1024 : 0)]); tell(.25); since = performance.now();
  const land = terrain(D), town = await buildTown(D, pause); tell(.55); const marks = await buildLandmarks(D, land.at, pause); tell(.65);
  const hg = new THREE.DataTexture(Uint16Array.from(land.h, THREE.DataUtils.toHalfFloat), land.N, land.N, THREE.RedFormat, THREE.HalfFloatType); hg.minFilter = hg.magFilter = THREE.LinearFilter; hg.needsUpdate = true;
  const U = { uTime: { value: 0 }, uSun: { value: SUN }, uSunV: { value: SUN }, uTap: { value: small ? 1.4 : 1 }, uLight: { value: small ? 1 : 0 }, uClear: { value: small ? .8 : 1 }, uBake: { value: 0 }, uBakeKeep: { value: small ? .125 : .25 }, uNear: { value: small ? 60 : 130 }, uFade: { value: small ? 330 : 620 }, uPlane: { value: new THREE.Vector3(0, 1e4, 0) }, uWing: { value: new THREE.Vector2(1, 0) }, tNoise: { value: texture(noise, true) }, tWaves: { value: texture(waves, true) }, tMap: { value: texture(map) }, tWater: { value: texture(wat) }, tGround: { value: hg }, tLeaf: { value: leafTexture() }, tSunlit: { value: null }, tHeight: { value: null }, tTop: { value: null }, uInv: { value: new THREE.Matrix4() }, uRot: { value: new THREE.Matrix3() } };
  const mk = (s, o) => new THREE.ShaderMaterial({ ...s, uniforms: U, ...o }), town3 = mk(TOWN, { side: THREE.DoubleSide }), fine3 = mk(TOWN, { side: THREE.DoubleSide, defines: { FINE: 1 }, alphaToCoverage: true }), stone = mk(STONE, { side: THREE.DoubleSide }), cars = mk(CARS), leaves = mk(LEAVES, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const scene = new THREE.Scene(), blocks = [], heavy = [];
  for (const { g, f } of town.blocks) { const a = new THREE.Mesh(g, town3), b = f && new THREE.Mesh(f, fine3); if (b) { b.renderOrder = 1; scene.add(b); } scene.add(a); blocks.push({ a, b, s: g.boundingSphere, box: g.boundingBox }); }
  for (const { name, K } of marks) { for (const s of K.solid) if (!name.startsWith('bridge')) town.top.raise(s[0], s[1], s[2], s[3], 0); const m = new THREE.Mesh(K.geometry(), stone); m.name = name; m.renderOrder = 1; scene.add(m); heavy.push(m); } await pause();
  for (const m of heavy) if (!m.name.startsWith('bridge')) { const p = m.geometry.attributes.position.array, T = town.top; for (let i = 0; i < p.length; i += 12) { const x = p[i], z = p[i + 2]; T.raise(x, x, z, z, p[i + 1]); } } await pause(); // landmarks are solid too, corner by corner
  const trees = createTrees(D, small, leaves); scene.add(trees.group); await pause(); const traffic = createTraffic(D, cars, land.at, small, puntKit, stone); scene.add(traffic.group); await pause();
  // ---- ground: the survey inside, running out to the haze outside
  { const ax = [-9000, -5600, -3800, -2800, -2200]; for (let i = 0; i <= 150; i++) ax.push(-HALF + i * 24); ax.push(2200, 2800, 3800, 5600, 9000); const N = ax.length, step = 32; for (let bj = 0; bj < N - 1; bj += step) for (let bi = 0; bi < N - 1; bi += step) { const w = min(step, N - 1 - bi) + 1, d = min(step, N - 1 - bj) + 1, p = new Float32Array(w * d * 3), n = new Int8Array(w * d * 3), ix = []; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const x = ax[bi + i], z = ax[bj + j], k = (j * w + i) * 3; p[k] = x; p[k + 1] = land.at(x, z); p[k + 2] = z; const gx = (land.at(x + 12, z) - land.at(x - 12, z)) / 24, gz = (land.at(x, z + 12) - land.at(x, z - 12)) / 24, l = hypot(gx, 1, gz); n[k] = -gx / l * 127; n[k + 1] = 127 / l; n[k + 2] = -gz / l * 127; if (i < w - 1 && j < d - 1) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setIndex(ix); if (!scene.userData.ground) scene.userData.ground = mk(GROUND); const m = new THREE.Mesh(g, scene.userData.ground); m.renderOrder = 5; m.ground = true; scene.add(m); } }
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const sky = new THREE.Mesh(tri, mk(SKY, { depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = 10; scene.add(sky);
  tell(.75); await breathe();
  // ---- plans: height as the sun sees it, height from above, and what the river has to reflect
  const rt = (n, format, mips) => new THREE.WebGLRenderTarget(n, n, { format, type: THREE.HalfFloatType, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: mips }), big = min(renderer.capabilities.maxTextureSize, small ? 3072 : 6144), lit = rt(big, THREE.RedFormat, false), high = rt(small ? 1024 : 2048, THREE.RedFormat, true), top = rt(small ? 1024 : 2048, THREE.RGBAFormat, true);
  const drawPlans = async () => { U.tSunlit.value = U.tHeight.value = U.tTop.value = null; trees.all(small ? 3 : 2); traffic.all(); const cam = new THREE.Camera(); renderer.compile(scene, cam); leaves.blending = THREE.NoBlending; leaves.alphaToCoverage = false; await renderer.compileAsync(scene, cam); tell(.9);
    const fade = U.uFade.value; sky.visible = false; const all = []; scene.traverse(m => { if (m.isMesh) { all.push([m, m.frustumCulled]); m.frustumCulled = false; } }); const auto = renderer.autoClear; renderer.autoClear = false; U.uFade.value = 1e5;
    for (const [mode, target] of [[1, lit], [2, high], [3, top]]) { for (const [m] of all) if (m.ground) m.visible = mode !== 3; traffic.group.visible = mode === 1; U.uBake.value = mode; renderer.setRenderTarget(target); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, cam); if (mode === 1) U.tSunlit.value = lit.texture; if (mode === 2) U.tHeight.value = high.texture; await breathe(); }
    U.tTop.value = top.texture; U.uBake.value = 0; U.uFade.value = fade; renderer.setRenderTarget(null); renderer.autoClear = auto; for (const [m, f] of all) { m.frustumCulled = f; m.visible = true; } traffic.group.visible = sky.visible = true; leaves.blending = THREE.CustomBlending; leaves.alphaToCoverage = true; leaves.needsUpdate = true; }; await drawPlans();
  const fr = new THREE.Frustum(), M = new THREE.Matrix4(), NEAR = small ? 60 : 130, FADE = small ? 330 : 620; let q = 1, at = 1;
  return { scene, U, land, top: town.top, trees, D, small, stats: { blocks: 0, fine: 0 },
    /** 1 is everything; lower brings the fine layer and the full crowns closer in, over a second or so. */
    set detail(v) { q = v; }, get detail() { return q; },
    /** Fewer looks at the shadows and reflections. Phones always have this. */
    set plain(v) { U.uLight.value = v || small ? 1 : 0; },
    /** The graphics memory was lost and is back: everything uploads itself again except what was drawn there. */
    restore: drawPlans,
    update(camera, time, dt) {
      if (at !== q) { at += (q - at) * (1 - Math.exp(-dt * 3)); if (abs(at - q) < .004) at = q; U.uNear.value = NEAR * at; U.uFade.value = FADE * (.4 + .6 * at); }
      U.uTime.value = time; U.uInv.value.copy(camera.projectionMatrixInverse); U.uRot.value.setFromMatrix4(camera.matrixWorld); fr.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const p = camera.position, reach = (small ? 1500 : 2300), fade = U.uFade.value + 110; let nb = 0, nf = 0;
      for (const b of blocks) { const d = b.box.distanceToPoint(p); b.a.visible = d < reach && fr.intersectsBox(b.box); if (b.a.visible) nb++; if (b.b) { b.b.visible = b.a.visible && d < fade; if (b.b.visible) nf++; } b.a.renderOrder = d < 300 ? 0 : 1; } for (const m of heavy) m.visible = m.geometry.boundingSphere.distanceToPoint(p) < reach;
      trees.cull(camera, fr, U.uNear.value, small ? 1100 : 1900); traffic.update(camera, fr, time, dt); this.stats.blocks = nb; this.stats.fine = nf; },
    environment() { const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { tNoise: U.tNoise, uSun: U.uSun, uTime: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vP; ${SKY_GLSL} void main(){ vec3 d=normalize(vP), a=cloudy(d,air(d)-SUNC*2.4*pow(max(dot(d,uSun),0.),420.)); vec3 g=mix(vec3(.17,.17,.085),vec3(.70,.62,.50),pow(clamp(1.-abs(d.y),0.,1.),4.))*(.7+.6*texture2D(tNoise,d.xz*.4).r); gl_FragColor=vec4(mix(g,a,smoothstep(-.03,.03,d.y))*vec3(1.05,1.,.94),1.); }` });
      s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m)); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0, .1, 50).texture; p.dispose(); return t; } };
}
