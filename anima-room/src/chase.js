// The pipe chase between the plant room and the consulting room: a masonry riser that turns into a low duct.
// The page hard-cuts from one chapter to the next halfway up it, so this file is IDENTICAL in carry/src and
// chapters/anima-room/src, and it draws final display colours: alpha says "already graded" and each print pass leaves it alone.
// Metres, in the consulting room's frame.
import * as THREE from '../../vendor/three.module.min.js';

export const CHASE = { x0: -1.75, x1: -1.2, zi: 3.7095, zo: 4.17, zr: 3.75, bottom: -1.55, floor: .105, top: .6, mouth: 2.7 };
export const PIPES = { flow: -1.68, back: -1.572, r: .0111, y: .2, low: .147 };
const C = CHASE, P = PIPES;
// Where the camera is either side of the cut (t = 0), at a steady climb. Both chapters build their tracks through these.
export const CUT = { x: -1.49, z: 3.95, y: -.75, rate: 3 };
export const cutTan = (aspect) => (aspect > 1 ? .42 : .6);   // tangent of half the vertical view

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// A copper run: straight lengths joined by bends of one radius.
export function run(points, r, bend = .045, n = 20) {
  const p = points.map((q) => V(...q)), path = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1].clone().sub(p[i]), b = p[i + 1].clone().sub(p[i]), d = Math.min(bend, a.length() * .49, b.length() * .49); a.setLength(d); b.setLength(d);
    for (let k = 0; k <= 10; k++) { const t = k / 10; path.push(p[i].clone().addScaledVector(a, (1 - t) ** 2).addScaledVector(b, t * t)); }
  }
  path.push(p[p.length - 1]);
  const pos = [], nor = [], idx = [], N = V(0, 0, 0), T = V(0, 0, 0), B = V(0, 0, 0);
  path.forEach((q, i) => {
    T.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize();
    if (!i) N.set(Math.abs(T.x) > .9 ? 0 : 1, Math.abs(T.x) > .9 ? 1 : 0, 0); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
    for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), nx = N.x * x + B.x * y, ny = N.y * x + B.y * y, nz = N.z * x + B.z * y; pos.push(q.x + nx * r, q.y + ny * r, q.z + nz * r); nor.push(nx, ny, nz); }
    if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}
export function merge(list) { // one draw call per material
  const pos = [], nor = [], uv = [];
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v); for (let i = 0; i < g.attributes.position.count * 2; i++) uv.push(0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
export const cyl = (a, b, r, n = 28) => { const p = V(...a), q = V(...b), d = q.clone().sub(p), l = d.length(); return new THREE.CylinderGeometry(r, r, l, n).applyMatrix4(new THREE.Matrix4().compose(p.add(q).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); };
const rect = (o, u, v) => { // corner and two edges; faces u x v
  const n = V(...u).cross(V(...v)).normalize(), a = V(...o), b = a.clone().add(V(...u)), c = b.clone().add(V(...v)), d = a.clone().add(V(...v)), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((q) => q.toArray()), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill(n.toArray()).flat(), 3)); return g; };

const vertex = `centroid varying vec3 p, n; void main(){ p=position; n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const f = (v) => v.toFixed(4);
const fragment = `
precision highp float; centroid varying vec3 p, n; uniform vec3 uEye; uniform float uRaw;
const vec3 A=vec3(${f(C.x0)},${f(C.bottom)},${f(C.mouth)}), B=vec3(${f(C.x1)},${f(C.top)},${f(C.zo)}); const float ZI=${f(C.zi)}, YF=${f(C.floor)}, XM=${f((C.x0 + C.x1) / 2)};
float h3(vec3 q){ q=fract(q*.1031); q+=dot(q,q.zyx+31.32); return fract((q.x+q.y)*q.z); }
float vn(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }
const vec3 DAY=vec3(1.,.83,.62), LAMP=vec3(1.,.72,.44);
vec3 light(vec3 q, vec3 m){ // daylight through the mouth, its bounce at the turn, and the plant room's lamp from below
  vec3 E=vec3(.006,.0055,.006), O=vec3(XM,.36,${f(C.mouth)}), d=O-q; float r=length(d), see=q.z>ZI? smoothstep(YF-.06,YF+.2,mix(q.y,O.y,clamp((q.z-ZI)/max(q.z-O.z,.01),0.,1.))):1.; d/=r;
  E+=DAY*see*1.15*max(dot(m,d)+.12,0.)*max(-d.z,.45)/(r*r+.09)*.42;
  d=vec3(XM,.40,ZI+.2)-q; r=length(d); d/=r; E+=DAY*vec3(1.,.93,.86)*.175*(max(dot(m,d)+.35,0.)/1.35)/(r*r+.10);
  d=vec3(XM,A.y-.1,ZI+.23)-q; r=length(d); d/=r; E+=LAMP*.075*(max(dot(m,d)+.3,0.)/1.3)/(r*r+.12);
  return E/(1.+.35*E); }
vec3 seen(vec3 q, vec3 R){ // what a polished surface at q sees along R
  bool leg=q.z<ZI; vec3 lo=leg?vec3(A.x,YF,A.z-.03):vec3(A.x,A.y,ZI), hi=leg?vec3(B.xy,ZI):B;
  vec3 t=max((lo-q)/R,(hi-q)/R); float k=max(min(t.x,min(t.y,t.z)),.004); vec3 h=q+R*k, m=k==t.x?vec3(-sign(R.x),0,0):k==t.y?vec3(0,-sign(R.y),0):vec3(0,0,-sign(R.z));
  if(leg&&R.z<0.&&k==t.z) return DAY*.8;
  if(!leg&&R.y<0.&&k==t.y) return LAMP*.35;
  if(!leg&&R.z<0.&&k==t.z&&h.y>YF) return DAY*.62;
  return light(h,m)*.42; }
void main(){
  vec3 N=normalize(n), W=normalize(uEye-p), c;
#ifdef METAL
  N=normalize(N+(vec3(vn(p*61.),vn(p*61.+9.),vn(p*61.+31.))-.5)*.035+(vec3(vn(p*420.),vn(p*420.+5.),vn(p*420.+17.))-.5)*.05);
  vec3 F0=METAL; float age=vn(p*vec3(23.,17.,23.))*.6+vn(p*vec3(90.,40.,90.))*.4; F0*=mix(1.,.55,smoothstep(.42,.8,age));
  float fr=pow(1.-max(dot(N,W),0.),5.); vec3 R=reflect(-W,N), T=normalize(cross(N,vec3(.31,.2,.9)));
  c=(seen(p,R)*.5+seen(p,normalize(R+T*.13))*.25+seen(p,normalize(R-T*.13))*.25)*mix(F0,vec3(1.),fr*.6)*1.5+light(p,N)*F0*.16;
  c+=F0*LAMP*.6*pow(max(dot(N,vec3(.1,-.49,.866)),0.),2.)*exp(-(p.y-A.y)/.22); // the plant room's lamp, just inside the shaft
  c*=mix(vec3(.50,.36,.27),vec3(1.),smoothstep(A.z,A.z+.75,p.z)); // turning from the light as it leaves
#else
  vec3 a=abs(N); vec2 q=a.x>.5?vec2(p.z+.09,p.y):a.z>.5?vec2(p.x+.31,p.y):p.xz; bool block=a.y<.5; float mortar=0.; vec2 id=vec2(0);
  if(block){ vec2 s=vec2(.45,.225); float row=floor(q.y/s.y+.12); vec2 u=vec2(q.x+mod(row,2.)*.225,q.y+.12*s.y); id=vec2(floor(u.x/s.x),row); vec2 e=abs(fract(u/s)-.5)*s; e=s*.5-e; float j=min(e.x,e.y)+.002*(vn(p*90.)-.5); mortar=1.-smoothstep(.0035,.0075,j); }
  float g=vn(p*38.)*.5+vn(p*140.)*.3+vn(p*420.)*.2, tone=h3(vec3(id,a.x*3.+a.z));
  float e=.0016; vec3 grad=vec3(vn((p+vec3(e,0,0))*140.),vn((p+vec3(0,e,0))*140.),vn((p+vec3(0,0,e))*140.))-vn(p*140.); N=normalize(N-(grad-N*dot(grad,N))*.8*(1.-.5*mortar));
  vec3 alb=mix(vec3(.43,.405,.375)*(.78+.3*tone),vec3(.27,.25,.225),mortar*.75)*(.62+.62*g);
  alb=mix(alb,alb*vec3(.55,.53,.52),smoothstep(.52,.78,vn(p*vec3(3.1,1.2,3.1)))*.7); // old damp and dust
  float ao=1.-.5*mortar*.6; // edges of the shaft, and the shade each pipe leaves on the wall behind it
  if(a.x<.5) ao*=(1.-.5*exp(-(p.x-A.x)/.05))*(1.-.5*exp(-(B.x-p.x)/.05));
  if(a.z<.5&&p.y<YF) ao*=(1.-.5*exp(-max(p.z-ZI,0.)/.05))*(1.-.5*exp(-(B.z-p.z)/.05));
  if(a.y<.5) ao*=1.-.45*exp(-(B.y-p.y)/.05); if(a.y<.5&&p.z<ZI) ao*=1.-.5*exp(-max(p.y-YF,0.)/.05);
  if(N.z>.5||(N.y>.5&&p.z<ZI)){ vec2 x=(p.x-vec2(${f(P.flow)},${f(P.back)}))/.021; ao*=1.-.5*exp(-x.x*x.x); if(p.z>3.2) ao*=1.-.5*exp(-x.y*x.y); }
  c=light(p,N)*alb*ao*1.5;
#endif
  float D=length(uEye-p); c+=DAY*.012*smoothstep(.2,2.2,D)*smoothstep(-1.4,.5,p.y); // dust hanging in the light
  c=1.-exp(-c*1.7); c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  gl_FragColor=vec4(c,uRaw);
}`;

// raw: the alpha value the host's print pass reads as "already graded".
export function buildChase(raw) {
  const root = new THREE.Group(), eye = { value: V(0, 0, 0) }, mat = (metal) => new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, side: THREE.DoubleSide, uniforms: { uEye: eye, uRaw: { value: raw } }, defines: metal ? { METAL: `vec3(${metal})` } : {}, blending: THREE.NoBlending });
  const w = C.x1 - C.x0, H = C.top - C.bottom, d = C.zo - C.zi, L = C.zi - C.mouth;
  const walls = [
    rect([C.x0, C.bottom, C.zo], [0, 0, -d], [0, H, 0]), rect([C.x1, C.bottom, C.zi], [0, 0, d], [0, H, 0]),
    rect([C.x0, C.floor, C.zi], [0, 0, -L], [0, C.top - C.floor, 0]), rect([C.x1, C.floor, C.mouth], [0, 0, L], [0, C.top - C.floor, 0]),
    rect([C.x1, C.bottom, C.zo], [-w, 0, 0], [0, H, 0]), rect([C.x0, C.bottom, C.zi], [w, 0, 0], [0, C.floor - C.bottom, 0]),
    rect([C.x0, C.floor, C.zi], [w, 0, 0], [0, 0, -L]), rect([C.x0, C.top, C.mouth], [w, 0, 0], [0, 0, L + d]) ];
  root.add(new THREE.Mesh(merge(walls), mat()));
  const F = P.flow, R = P.back, r = P.r, y = P.y, zr = C.zr;
  const tube = [run([[F, C.bottom - .02, zr], [F, y, zr], [F, y, C.mouth]], r), run([[R, C.bottom - .02, zr], [R, y, zr], [R, y, 3.34], [F, P.low, 3.16], [F, P.low, C.mouth]], r)];
  for (const x of [F, R]) { tube.push(cyl([x, y - .062, zr], [x, y - .044, zr], r * 1.13), cyl([x, y, zr - .062], [x, y, zr - .044], r * 1.13)); for (const h of [-1.02, -.18]) tube.push(cyl([x, h, zr], [x, h + .032, zr], r * 1.13)); } // end-feed fittings
  root.add(new THREE.Mesh(merge(tube), mat('.93,.47,.29')));
  const brass = []; // ring clips, and the steel angle that carries the wall over the mouth
  for (const x of [F, R]) { for (const h of [-1.3, -.55, .02]) brass.push(cyl([x, h, zr], [x, h + .013, zr], r * 1.34), cyl([x, h + .0065, zr - r], [x, h + .0065, C.zi], .0035, 10), cyl([x, h + .0065, C.zi + .003], [x, h + .0065, C.zi], .012)); }
  for (const z of [3.5, 2.86]) brass.push(cyl([F, y, z], [F, y, z + .013], r * 1.34), cyl([F, y, z + .0065], [C.x0, y, z + .0065], .0035, 10), cyl([C.x0 + .003, y, z + .0065], [C.x0, y, z + .0065], .012));
  root.add(new THREE.Mesh(merge(brass), mat('.74,.62,.42')));
  const steel = [new THREE.BoxGeometry(w, .012, .09).translate((C.x0 + C.x1) / 2, C.top - .006, C.mouth + .045), new THREE.BoxGeometry(.008, C.top - C.floor, .05).translate(C.x1 - .004, (C.top + C.floor) / 2, C.mouth + .025), new THREE.BoxGeometry(w, .008, .05).translate((C.x0 + C.x1) / 2, C.floor + .004, C.mouth + .025)];
  root.add(new THREE.Mesh(merge(steel), mat('.16,.155,.15')));
  root.traverse((o) => { o.frustumCulled = false; });
  return { root, eye };
}

// Smooth monotone track (PCHIP) that carries its speed through the first and last keys it is given.
export function glide(keys) {
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k.slice(1)), n = xs.length, h = xs.slice(1).map((x, i) => x - xs[i]);
  const m = ys.map((_, i) => ys[0].map((_, d) => { if (!i || i === n - 1) return 0; const a = (ys[i][d] - ys[i - 1][d]) / h[i - 1], b = (ys[i + 1][d] - ys[i][d]) / h[i]; if (a * b <= 0) return 0; const u = 2 * h[i] + h[i - 1], v = h[i] + 2 * h[i - 1]; return (u + v) / (u / a + v / b); }));
  return (x) => { x = Math.min(xs[n - 1], Math.max(xs[0], x)); let i = 0; while (i < n - 2 && x > xs[i + 1]) i++; const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t; return ys[i].map((y, d) => (2 * t3 - 3 * t2 + 1) * y + (t3 - 2 * t2 + t) * h[i] * m[i][d] + (3 * t2 - 2 * t3) * ys[i + 1][d] + (t3 - t2) * h[i] * m[i + 1][d]); };
}
