import * as THREE from '../../vendor/three.module.min.js';
import * as S from './shaders.js';
export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    const V2 = () => new THREE.Vector2(), V4 = () => new THREE.Vector4();
    const mk = (f, u) => new THREE.ShaderMaterial({ vertexShader: S.quad, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) });
    this.mAO = mk(S.contact, { t: null, px: V2(), uTan: V2(), uSeed: 0, uRad: 1.6 }); this.mSm = mk(S.smooth_, { t: null, g: null, px: V2() });
    this.mHalf = mk(S.half, { t: null, ao: null, px: V2(), uLens: V4() }); this.mLens = mk(S.lens, { t: null, px: V2(), H: 1, maxR: 22 }); this.mBlur = mk(S.blur, { t: null, d: V2(), cut: 0 }); this.mAcc = mk(S.accumulate, { a: null, b: null, k: 1 });
    this.mPrint = mk(S.print, { sharp: null, soft: null, acc: null, bloom: null, ao: null, res: V2(), H: 1, wAcc: 0, uSeed: 0, expo: 1, shadeA: V4(), uLens: V4() });
  }
  get warm() { // one quad per material that draws into a target, so their programs can be built ahead
    const s = new THREE.Scene(); for (const m of [this.mAO, this.mSm, this.mHalf, this.mLens, this.mBlur, this.mAcc]) s.add(new THREE.Mesh(this.mesh.geometry, m)); return s;
  }
  target(w, h, o = {}) { return new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o }); }
  size(w, h, W, H) { // w,h while moving; W,H for the averaged still
    this.dispose(); Object.assign(this, { w, h, W, H, n: 0 });
    this.main = this.target(w, h, { depthBuffer: true, samples: 4 }); this.fine = this.target(W, H, { depthBuffer: true });
    const f = this.r.extensions.has('EXT_color_buffer_float') && this.r.extensions.has('OES_texture_float_linear') ? THREE.FloatType : THREE.HalfFloatType; this.accs = [0, 1].map(() => this.target(W, H, { type: f }));
    [this.h1, this.h2, this.o1, this.o2] = [0, 0, 0, 0].map(() => this.target(w / 2, h / 2)); [this.b1, this.b2] = [0, 0].map(() => this.target(w / 8, h / 8));
  }
  dispose() { [this.main, this.fine, this.h1, this.h2, this.o1, this.o2, this.b1, this.b2, ...(this.accs || [])].forEach((t) => t?.dispose()); }
  pass(m, u, to) { for (const k in u) { const x = m.uniforms[k]; if (Array.isArray(u[k])) x.value.set(...u[k]); else x.value = u[k]; } this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  live({ tan, lens, seed, rad }) {
    const { w, h } = this, t = this.main.texture;
    this.pass(this.mAO, { t, px: [1.5 / w, 1.5 / h], uTan: tan, uSeed: seed, uRad: rad }, this.o1); this.pass(this.mSm, { t: this.o1.texture, g: t, px: [2 / w, 2 / h] }, this.o2);
    this.pass(this.mHalf, { t, ao: this.o2.texture, px: [1 / w, 1 / h], uLens: lens }, this.h1); this.pass(this.mLens, { t: this.h1.texture, px: [2 / w, 2 / h], H: h / 4, maxR: Math.min(24, h / 34) }, this.h2);
    this.pass(this.mBlur, { t: this.h2.texture, d: [6 / w, 0], cut: .7 }, this.b1); this.pass(this.mBlur, { t: this.b1.texture, d: [0, 9 / h], cut: 0 }, this.b2); this.pass(this.mBlur, { t: this.b2.texture, d: [14 / w, 0], cut: 0 }, this.b1); this.pass(this.mBlur, { t: this.b1.texture, d: [0, 14 / h], cut: 0 }, this.b2);
  }
  add() { const [a, b] = this.accs; this.n++; this.pass(this.mAcc, { a: a.texture, b: this.fine.texture, k: 1 / this.n }, b); this.accs.reverse(); }
  print(u) { this.pass(this.mPrint, { sharp: this.main.texture, soft: this.h2.texture, acc: this.accs[0].texture, bloom: this.b2.texture, ao: this.o2.texture, res: [this.w, this.h], H: this.h / 2, ...u }, null); }
}
