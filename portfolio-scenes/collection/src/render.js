import * as THREE from '../../vendor/three.module.min.js';
import { shared } from './materials.js';
// Moving: one pass with contact shading, a lens blur and three sun samples. Still: many jittered passes averaged, then nothing.
const quad = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const P = 'precision highp float; varying vec2 v; float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } ';
const AO = P + /* glsl */`uniform sampler2D tD; uniform mat4 iP; uniform mat4 uP; uniform vec2 res; uniform float seed;
  vec3 pos(vec2 u){ vec4 p=iP*vec4(u*2.-1.,texture2D(tD,u).r*2.-1.,1.); return p.xyz/p.w; }
  void main(){ float d=texture2D(tD,v).r; if(d>=1.){ gl_FragColor=vec4(1.,99.,0.,1.); return; } vec3 p=pos(v); vec2 e=1./res;
    vec3 a=pos(v+vec2(e.x,0.))-p, b=p-pos(v-vec2(e.x,0.)), c=pos(v+vec2(0.,e.y))-p, f=p-pos(v-vec2(0.,e.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(f.z)?c:f));
    float o=0., r0=hash(gl_FragCoord.xy+seed*61.)*6.283, r1=hash(gl_FragCoord.yx+seed*37.+5.); 
    for(int i=0;i<14;i++){ float k=(float(i)+r1)/14., an=r0+float(i)*2.4, R=mix(.012,.16,k*k); vec2 q=vec2(cos(an),sin(an))*R*vec2(uP[0][0],uP[1][1])*.5/-p.z; vec3 s=pos(v+q)-p; float l=length(s); o+=max(0.,dot(n,s)/l-.06)*smoothstep(R*2.4,R*.7,l); }
    gl_FragColor=vec4(pow(clamp(1.-o/14.*1.9,0.,1.),1.35),-p.z,0.,1.); }`;
const AOB = P + `uniform sampler2D t; uniform vec2 px; void main(){ vec2 c=texture2D(t,v).rg; float s=0.,w=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 q=texture2D(t,v+vec2(float(x),float(y))*px).rg; float k=exp(-abs(q.y-c.y)*60.)*exp(-float(x*x+y*y)*.18); s+=q.x*k; w+=k; } gl_FragColor=vec4(s/w,c.y,0.,1.); }`;
const LENS = P + /* glsl */`uniform sampler2D t, tD; uniform mat4 iP; uniform vec2 res; uniform float focus, ap;
  float z(vec2 u){ vec4 p=iP*vec4(0.,0.,texture2D(tD,u).r*2.-1.,1.); return -p.z/p.w; } float coc(float d){ return clamp(abs(1./focus-1./d)*ap*res.y,0.,res.y*.012); }
  void main(){ float d=z(v), c=coc(d); vec3 s=texture2D(t,v).rgb; float w=1., r0=hash(gl_FragCoord.xy)*6.283; float R=max(c,res.y*.003);
    for(int i=0;i<18;i++){ float r=sqrt((float(i)+.5)/18.)*R, a=r0+float(i)*2.4; vec2 u=v+vec2(cos(a),sin(a))*r/res; float dd=z(u), cc=coc(dd); if(dd>d) cc=min(cc,c); float k=smoothstep(r-1.,r+1.,cc); s+=min(texture2D(t,u).rgb,vec3(6.))*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`;
const BLUR = P + `uniform sampler2D t; uniform vec2 d; uniform float cut; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); vec3 c=texture2D(t,v+d*float(i)).rgb; s+=k*(cut>0.?max(vec3(0.),min(c,vec3(8.))-cut):c); w+=k; } gl_FragColor=vec4(s/w,1.); }`;
const ACC = P + `uniform sampler2D a,b; uniform float k; void main(){ gl_FragColor=mix(texture2D(a,v),min(texture2D(b,v),vec4(24.)),k); }`;
const PRINT = P + /* glsl */`uniform sampler2D live,acc,bloom; uniform float wAcc,expo,seed; uniform vec2 res;
  vec3 film(vec3 x){ x*=.78; return clamp((x*(2.43*x+.03))/(x*(2.36*x+.59)+.14),0.,1.); }
  void main(){ vec3 c=mix(texture2D(live,v).rgb,texture2D(acc,v).rgb,wAcc); c+=texture2D(bloom,v).rgb*.11; vec2 q=(v-.5)*vec2(min(1.,res.x/res.y),1.); c*=1.-.42*smoothstep(.18,.95,dot(q,q)*2.1); c*=expo;
    c=film(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.06); c=mix(c*vec3(.965,.992,1.035),c*vec3(1.018,1.,.972),smoothstep(.0,.55,l)); c=pow(max(c,0.),vec3(1./2.2)); c+=(hash(gl_FragCoord.xy+seed)-.5)*.016; gl_FragColor=vec4(c,1.); }`;
export class Renderer {
  constructor(canvas, touch) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); this.touch = touch;
    r.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug'); addEventListener('pagehide', (e) => { if (!e.persisted) r.forceContextLoss(); }); // hand the memory back at once
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setPixelRatio(1);
    this.sc = new THREE.Scene(); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q);
    const mk = (f, ...u) => new THREE.ShaderMaterial({ vertexShader: quad, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(u.map((k) => [k, { value: null }])) });
    this.m = { ao: mk(AO, 'tD', 'iP', 'uP', 'res', 'seed'), aob: mk(AOB, 't', 'px'), lens: mk(LENS, 't', 'tD', 'iP', 'res', 'focus', 'ap'), blur: mk(BLUR, 't', 'd', 'cut'), acc: mk(ACC, 'a', 'b', 'k'), print: mk(PRINT, 'live', 'acc', 'bloom', 'wAcc', 'expo', 'seed', 'res') };
    this.dm = new THREE.MeshBasicMaterial({ colorWrite: false }); this.mc = new THREE.PerspectiveCamera(); this.n = 0; this.cam = new THREE.PerspectiveCamera(30, 1, .08, 12);
  }
  prepare(scene) { // every program, built in parallel before anything needs it
    const r = this.r, to = this.rt(2, 2), warm = new THREE.Scene(); for (const k in this.m) if (k !== 'print') warm.add(new THREE.Mesh(this.q.geometry, this.m[k]));
    r.setRenderTarget(to); const jobs = [r.compileAsync(scene, this.cam), r.compileAsync(new THREE.Mesh(this.q.geometry, this.dm), this.cam, scene), r.compileAsync(warm, this.oc)];
    r.setRenderTarget(null); this.q.material = this.m.print; jobs.push(r.compileAsync(this.sc, this.oc)); return Promise.all(jobs).then(() => to.dispose()); }
  rt(w, h, o = {}) { return new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o }); }
  size(w, h, scale) { // full size at rest, `scale` of it in motion
    this.W = w; this.H = h; this.r.setSize(w, h, false); this.free(this.S); this.S = this.set(w, h, 0); this.S.acc = [0, 1].map(() => this.rt(w, h, { type: this.r.extensions.has('EXT_color_buffer_float') && this.r.extensions.has('OES_texture_float_linear') ? THREE.FloatType : THREE.HalfFloatType })); this.live(scale); }
  live(scale) { this.free(this.L); this.L = this.set(this.W * scale, this.H * scale, this.touch ? 2 : 4); const { w, h } = this.L; this.L.lens = this.rt(w, h); this.L.b = [0, 1].map(() => this.rt(w / 6, h / 6)); this.L.mir = this.rt(w / 2, h / 2, { depthBuffer: true }); this.n = 0; }
  set(w, h, samples) { w = Math.round(w); h = Math.round(h); const pre = this.rt(w / 2, h / 2, { depthBuffer: true }); pre.depthTexture = new THREE.DepthTexture(pre.width, pre.height, THREE.UnsignedIntType); return { w, h, pre, main: this.rt(w, h, { depthBuffer: true, samples }), ao: [0, 1].map(() => this.rt(w / 2, h / 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })) }; }
  free(s) { if (s) { s.pre.depthTexture.dispose(); for (const v of Object.values(s)) [v].flat().forEach((t) => t?.dispose?.()); } }
  pass(m, u, to) { for (const k in u) m.uniforms[k].value = u[k]; this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.oc); }
  mirror(scene, bench) { const c = this.cam, m = this.mc; c.updateMatrixWorld(); const p = c.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion); m.position.set(p.x, -p.y, p.z); m.up.set(0, 1, 0); m.lookAt(p.x + f.x, -(p.y + f.y), p.z + f.z); m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrix.elements[9] *= -1; m.projectionMatrixInverse.copy(m.projectionMatrix).invert(); m.updateMatrixWorld();
    shared.uMirror.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse); shared.uAO.value = 0; shared.uMirrorOn.value = 0; bench.visible = false; this.r.setRenderTarget(this.L.mir); this.r.render(scene, m); bench.visible = true; shared.tMirror.value = this.L.mir.texture; shared.uMirrorOn.value = 1; }
  shade(s, scene, seed) { // depth, contact shading, then the picture
    const c = this.cam; c.layers.set(0); scene.overrideMaterial = this.dm; const bg = scene.background; scene.background = null; this.decals.forEach((d) => { d.visible = false; }); this.r.setRenderTarget(s.pre); this.r.clear(); this.r.render(scene, c); scene.overrideMaterial = null; scene.background = bg; this.decals.forEach((d) => { d.visible = true; });
    this.pass(this.m.ao, { tD: s.pre.depthTexture, iP: c.projectionMatrixInverse, uP: c.projectionMatrix, res: new THREE.Vector2(s.pre.width, s.pre.height), seed }, s.ao[0]); this.pass(this.m.aob, { t: s.ao[0].texture, px: new THREE.Vector2(1 / s.pre.width, 1 / s.pre.height) }, s.ao[1]);
    shared.tAO.value = s.ao[1].texture; shared.uRes.value.set(s.w, s.h); shared.uAO.value = 1; c.layers.enable(1); this.r.shadowMap.needsUpdate = true; this.r.setRenderTarget(s.main); this.r.render(scene, c); }
  moving(scene, bench, focus, ap) { const s = this.L; this.cam.layers.enable(1); this.mirror(scene, bench); this.shade(s, scene, 0); this.n = 0;
    this.pass(this.m.lens, { t: s.main.texture, tD: s.pre.depthTexture, iP: this.cam.projectionMatrixInverse, res: new THREE.Vector2(s.w, s.h), focus, ap: ap * this.cam.projectionMatrix.elements[5] * .5 }, s.lens);
    this.pass(this.m.blur, { t: s.lens.texture, d: new THREE.Vector2(2 / s.w * 3, 0), cut: .9 }, s.b[0]); this.pass(this.m.blur, { t: s.b[0].texture, d: new THREE.Vector2(0, 2 / s.h * 3), cut: 0 }, s.b[1]); }
  still(scene) { const s = this.S; this.shade(s, scene, ++this.n % 64); this.pass(this.m.acc, { a: s.acc[0].texture, b: s.main.texture, k: 1 / this.n }, s.acc[1]); s.acc.reverse(); }
  print(wAcc, expo) { this.pass(this.m.print, { live: this.L.lens.texture, acc: this.S.acc[0].texture, bloom: this.L.b[1].texture, wAcc, expo, seed: this.n % 7, res: new THREE.Vector2(this.W, this.H) }, null); }
}
