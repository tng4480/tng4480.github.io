// Lens and print. In motion: one gathered blur from signed circle-of-confusion. At rest: true samples across the lens, averaged.
import * as THREE from '../../../vendor/three.module.min.js';
const quad = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`, H = `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 px;`;
const half = H + `void main(){ vec4 s=vec4(0); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)-.5; vec4 c=texture2D(t,v+o*px); float k=1./(1.+max(c.r,max(c.g,c.b))*.12); s+=c*k; w+=k; } gl_FragColor=s/w; }`;
const lens = H + `uniform float R,maxR; void main(){ vec4 c0=texture2D(t,v); float cs=abs(c0.a)*R; vec3 col=c0.rgb; float tot=1., rad=.9, a=0.;
  for(int i=0;i<96;i++){ if(rad>=maxR) break; a+=2.39996323; vec4 s=texture2D(t,v+vec2(cos(a),sin(a))*px*rad); float ss=min(abs(s.a)*R,maxR); if(s.a<c0.a) ss=clamp(ss,0.,cs*2.); float m=smoothstep(rad-.7,rad+.7,ss); col+=mix(col/tot,s.rgb,m); tot+=1.; rad+=1.9/rad; }
  gl_FragColor=vec4(col/tot,c0.a); }`;
const blur = H + `uniform vec2 d; uniform float cut; void main(){ vec3 s=vec3(0); float w=0.; for(int i=-8;i<=8;i++){ float g=exp(-float(i*i)/26.); vec3 c=min(texture2D(t,v+d*float(i)).rgb,vec3(14.)); s+=max(c-cut,0.)*g; w+=g; } gl_FragColor=vec4(s/w,1.); }`;
const acc = `precision highp float; varying vec2 v; uniform sampler2D a,b; uniform float k; void main(){ gl_FragColor=mix(texture2D(a,v),texture2D(b,v),k); }`;
const print = `precision highp float; varying vec2 v; uniform sampler2D sharp,soft,still,bloom; uniform float R,wS,expo,seed,pick,dark; uniform vec4 flag; uniform vec2 aspect;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  vec3 tone(vec3 x){ x*=expo; float l=max(x.r,max(x.g,x.b)); vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); float p=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); vec3 b=x/max(l,1e-4)*p; b=mix(b,vec3(p),smoothstep(.85,1.05,p)*.9); return clamp(mix(a,b,.45),0.,1.); }
  vec3 picked(vec3 c, float k){ vec3 g=vec3(.86,.93,1.)*dot(c,vec3(.3,.59,.11))*.50; return mix(c,mix(g,c*1.18,k),pick); }
  void main(){ vec4 s=texture2D(sharp,v), d=texture2D(soft,v); if(pick>0.) s.a=0.; vec3 c=mix(s.rgb,d.rgb,smoothstep(.45,1.5,abs(s.a)*R)); c=mix(c,texture2D(still,v).rgb,wS); c+=texture2D(bloom,v).rgb*.10; if(pick>0.) c=picked(texture2D(sharp,v).rgb,texture2D(sharp,v).a);
    vec2 g=v-.5; c*=1.-dot(g,g)*.42; vec2 q=(v-flag.xy)*aspect; c*=1.-flag.z*exp(-dot(q,q)/(flag.w*flag.w)); c*=1.-dark*smoothstep(.62,.0,v.y)*smoothstep(1.15,.05,v.x*aspect.x*.55); c=tone(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(c,c*c*(3.-2.*c),.22); c=mix(vec3(l),c,1.04);
    c=pow(c,vec3(1./2.2)); c+=(h(gl_FragCoord.xy+seed)-.5)*.016; gl_FragColor=vec4(c,1.); }`;

export class Post {
  constructor(r) { this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    const mk = (f, u) => new THREE.ShaderMaterial({ vertexShader: quad, fragmentShader: f, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) }), V2 = () => new THREE.Vector2();
    this.mHalf = mk(half, { t: null, px: V2() }); this.mLens = mk(lens, { t: null, px: V2(), R: 1, maxR: 20 }); this.mBlur = mk(blur, { t: null, px: V2(), d: V2(), cut: 0 }); this.mAcc = mk(acc, { a: null, b: null, k: 1 });
    this.mPrint = mk(print, { sharp: null, soft: null, still: null, bloom: null, R: 1, wS: 0, expo: 1, seed: 0, pick: 0, dark: 0, flag: new THREE.Vector4(), aspect: V2() }); }
  target(w, h, o = {}) { return new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o }); }
  full(w, h) { this.accs?.forEach((t) => t.dispose()); this.one?.dispose(); this.W = w; this.H = h; this.n = 0; const f = this.r.extensions.has('EXT_color_buffer_float') && this.r.extensions.has('OES_texture_float_linear') ? THREE.FloatType : THREE.HalfFloatType; this.accs = [0, 1].map(() => this.target(w, h, { type: f })); this.one = this.target(w, h, { depthBuffer: true }); }
  live(w, h) { ['main', 'm1', 'm2', 'h1', 'h2', 'b1', 'b2'].forEach((k) => this[k]?.dispose()); this.w = w = Math.round(w); this.h = h = Math.round(h); this.main = this.target(w, h, { depthBuffer: true, samples: 4 }); this.m1 = this.target(w, h); this.m2 = this.target(w, h); this.h1 = this.target(w / 2, h / 2); this.h2 = this.target(w / 2, h / 2); this.b1 = this.target(w / 8, h / 8); this.b2 = this.target(w / 8, h / 8); }
  pass(m, u, to) { for (const k in u) { const x = m.uniforms[k]; if (Array.isArray(u[k])) x.value.set(...u[k]); else x.value = u[k]; } this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  mix(n) { this.pass(this.mAcc, { a: this.m1.texture, b: this.main.texture, k: 1 / n }, this.m2); [this.m1, this.m2] = [this.m2, this.m1]; }
  lens(src) { const { w, h } = this; this.src = src; this.pass(this.mHalf, { t: src.texture, px: [1 / w, 1 / h] }, this.h1); this.pass(this.mLens, { t: this.h1.texture, px: [2 / w, 2 / h], R: h / 4, maxR: Math.min(26, h / 30) }, this.h2); this.halo(this.h2); }
  halo(s) { const { w, h } = this; this.pass(this.mBlur, { t: s.texture, d: [6 / w, 0], cut: 1.1 }, this.b1); this.pass(this.mBlur, { t: this.b1.texture, d: [0, 9 / h], cut: 0 }, this.b2); this.pass(this.mBlur, { t: this.b2.texture, d: [14 / w, 0] }, this.b1); this.pass(this.mBlur, { t: this.b1.texture, d: [0, 14 / h] }, this.b2); }
  add() { const [a, b] = this.accs; this.n++; this.pass(this.mAcc, { a: a.texture, b: this.one.texture, k: 1 / this.n }, b); this.accs.reverse(); }
  print(u) { this.pass(this.mPrint, { sharp: this.src.texture, soft: this.h2.texture, bloom: this.b2.texture, still: this.accs[0].texture, R: this.h / 2, ...u }, null); }
}
