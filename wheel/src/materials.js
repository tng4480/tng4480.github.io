import * as THREE from '../../vendor/three.module.min.js';
import * as S from './shaders.js';
const V3 = THREE.Vector3, arr = (f) => ({ value: Array.from({ length: S.NL }, f) });
export const shared = { lc: arr(() => new V3()), lu: arr(() => new V3()), lv: arr(() => new V3()), lL: arr(() => new V3()), lh: arr(() => new THREE.Vector2()),
  sm: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, s0: { value: null }, s1: { value: null }, sr: { value: [.006, .006] }, uSeed: { value: 0 }, uFwd: { value: new V3() },
  dc: { value: new V3() }, du: { value: new V3() }, dv: { value: new V3() }, dh: { value: new THREE.Vector2() }, uSim: { value: null }, uSimGain: { value: 1 } };
let taps = 12; export const setTaps = (n) => { taps = n; };
const head = () => S.common.replace('precision highp float;', `precision highp float;\n#define TAPS ${taps}\n`);
export function material({ albedo = [.5, .5, .5], metal = 0, rough = .4, coat = 0, coatRough = .03, grain = 1, opt = [0, 0, 0, 0], sheen = [0, 0, 0], defines = {}, map, side, uniforms = {} } = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: S.vertex, fragmentShader: head() + S.surface + S.generic, defines: { ...defines, ...(map ? { MAPPED: 1 } : {}) },
    uniforms: { ...shared, albedo: { value: new V3(...albedo) }, sheen: { value: new V3(...sheen) }, metal: { value: metal }, rough: { value: rough }, coat: { value: coat }, coatRough: { value: coatRough }, grain: { value: grain }, opt: { value: new THREE.Vector4(...opt) }, ...(map ? { map: { value: map } } : {}), ...uniforms } });
  if (side) m.side = side; return m;
}
export const screenMaterial = (hud, face) => new THREE.ShaderMaterial({ vertexShader: S.vertex, fragmentShader: head() + S.screen, uniforms: { ...shared, hud: { value: hud }, uLod: { value: 0 }, ...face } });
export const canvasTexture = (cv, aniso = 8) => { const t = new THREE.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; t.premultiplyAlpha = false; return t; };
export function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const anod = (albedo, o = {}) => material({ albedo, metal: 1, rough: .26, ...o });
// Made once, shared by every part.
export const M = {};
export function makeMaterials() {
  M.tape = material({ albedo: [.0135, .0135, .0145], rough: .5, coat: .42, coatRough: .21, defines: { TAPE: 1 } });
  M.red = material({ albedo: [.50, .010, .008], rough: .34, coat: 1, coatRough: .055 });
  M.knob = material({ albedo: [.52, .525, .535], metal: 1, rough: .22, defines: { TURNED: 1 }, grain: .75 });
  M.black = anod([.030, .031, .034], { rough: .34, defines: { BEAD: 1 }, coat: .5, coatRough: .22 });
  M.blackTurned = anod([.050, .051, .056], { defines: { TURNED: 1 }, coat: .45, coatRough: .12, grain: .8 });
  M.steel = material({ albedo: [.52, .52, .53], metal: 1, rough: .25, defines: { TURNED: 1 }, grain: .6 });
  M.alu = material({ albedo: [.62, .625, .635], metal: 1, rough: .34, defines: { BEAD: 1 } });
  M.brushed = material({ albedo: [.60, .605, .62], metal: 1, rough: .25, defines: { BRUSHED: 1 }, grain: .8 });
  M.print = material({ albedo: [.021, .021, .023], rough: .55, defines: { PRINTED: 1 } });
  M.plastic = material({ albedo: [.016, .016, .017], rough: .42 });
  M.nickel = material({ albedo: [.66, .63, .58], metal: 1, rough: .2 });
  M.gold = material({ albedo: [.80, .56, .24], metal: 1, rough: .26 });
  M.rubber = material({ albedo: [.017, .017, .018], rough: .5, coat: .35, coatRough: .25, defines: { COILED: 1 } });
  M.floor = material({ albedo: [.060, .060, .064], rough: .5, defines: { FLOOR: 1 } });
  M.wall = material({ albedo: [.030, .031, .036], rough: .8 });
  M.carbon = (o = {}) => material({ coat: 1, coatRough: .0035, rough: .4, ...o, uniforms: { uShade: { value: 1 }, ...(o.uniforms || {}) }, defines: { CARBON: 1, ...(o.defines || {}) } });
  M.anod = anod;
  return M;
}
