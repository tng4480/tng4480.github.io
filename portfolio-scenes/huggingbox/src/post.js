import * as THREE from '../../vendor/three.module.min.js';
import * as S from './shaders.js';

export class Post {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    const mk = (fragmentShader, u) => new THREE.ShaderMaterial({ vertexShader: S.quad, fragmentShader, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) });
    const V2 = () => new THREE.Vector2(), V3 = () => new THREE.Vector3();
    this.mHalf = mk(S.half, { t: null, px: V2() }); this.mLens = mk(S.lens, { t: null, px: V2(), H: 1, maxR: 22 });
    this.mBlur = mk(S.blur, { t: null, d: V2(), cut: 0 }); this.mAcc = mk(S.accumulate, { a: null, b: null, k: 1 });
    this.mPrint = mk(S.print, { sharp: null, soft: null, acc: null, bloom: null, res: V2(), H: 1, wAcc: 0, uSeed: 0, expo: 1, red: 0, raw: 0, veilS: .5, veil: new THREE.Vector4(), veilC: V3(), veilD: V2() });
    this.mBake = mk(S.bake, { s: null, m: new THREE.Matrix4(), d: V3(), k: 1 }); this.mBake.blending = THREE.CustomBlending; this.mBake.blendSrc = this.mBake.blendDst = this.mBake.blendSrcAlpha = this.mBake.blendDstAlpha = THREE.OneFactor;
  }
  get warm() { // one quad per material that draws into a target, so their programs can be built ahead
    const s = new THREE.Scene(); for (const m of [this.mHalf, this.mLens, this.mBlur, this.mAcc, this.mBake]) s.add(new THREE.Mesh(this.mesh.geometry, m)); return s;
  }
  target(w, h, o = {}) { return new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o }); }
  size(w, h, moving) { // `moving` targets carry the lens blur; the still ones only accumulate, at full resolution
    this.dispose(); this.w = w; this.h = h; this.n = 0;
    this.main = this.target(w, h, { depthBuffer: true, samples: moving ? 4 : 0 });
    if (!moving) {
      const f = this.r.extensions.has('EXT_color_buffer_float') && this.r.extensions.has('OES_texture_float_linear') ? THREE.FloatType : THREE.HalfFloatType;
      this.accs = [0, 1].map(() => this.target(w, h, { type: f })); return;
    }
    this.h1 = this.target(w / 2, h / 2); this.h2 = this.target(w / 2, h / 2); this.b1 = this.target(w / 8, h / 8); this.b2 = this.target(w / 8, h / 8);
  }
  dispose() { [this.main, this.h1, this.h2, this.b1, this.b2, ...(this.accs || [])].forEach((t) => t?.dispose()); }
  pass(m, u, to) { for (const k in u) { const x = m.uniforms[k]; if (x.value?.set && Array.isArray(u[k])) x.value.set(...u[k]); else x.value = u[k]; } this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  lens() {
    const { w, h } = this;
    this.pass(this.mHalf, { t: this.main.texture, px: [1 / w, 1 / h] }, this.h1);
    this.pass(this.mLens, { t: this.h1.texture, px: [2 / w, 2 / h], H: h / 4, maxR: Math.min(26, h / 34) }, this.h2);
    this.pass(this.mBlur, { t: this.h2.texture, d: [6 / w, 0], cut: .9 }, this.b1); this.pass(this.mBlur, { t: this.b1.texture, d: [0, 9 / h], cut: 0 }, this.b2);
    this.pass(this.mBlur, { t: this.b2.texture, d: [14 / w, 0], cut: 0 }, this.b1); this.pass(this.mBlur, { t: this.b1.texture, d: [0, 14 / h], cut: 0 }, this.b2);
  }
  add() { const [a, b] = this.accs; this.n++; this.pass(this.mAcc, { a: a.texture, b: this.main.texture, k: 1 / this.n }, b); this.accs.reverse(); }
  print(u) { this.pass(this.mPrint, { sharp: this.main.texture, soft: this.h2.texture, bloom: this.b2.texture, res: [this.w, this.h], H: this.h / 2, ...u }, null); }
}
