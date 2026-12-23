// The picture on the monitor: a floodlit circuit at blue hour, drawn as its own small scene and
// then used by the main scene both as an image and as a light source.
import * as THREE from '../../vendor/three.module.min.js';
import { LAP, SECTOR, APEX, HALF_ROAD, at, centre, kappa, clamp } from './circuit.js';

const common = /* glsl */`
  precision highp float;
  uniform vec3 uCar; uniform vec2 uFwd2; uniform vec3 uMast[8]; uniform float uTime;
  varying vec3 vP, vN; varying vec4 vA; varying vec2 vU;
  float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }
  float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+3.7)*.27+vn(p*4.1+9.1)*.15+vn(p*8.3+1.3)*.08; }
  vec3 sky(vec3 d){
    float y=max(d.y,0.), a=atan(d.x,-d.z);
    float west=.5+.5*cos(a-2.35);
    vec3 c=mix(vec3(.105,.17,.33),vec3(.018,.042,.125),smoothstep(0.,.55,y));
    c+=vec3(.75,.30,.13)*exp(-y*13.)*(.12+.88*pow(west,3.))*.75;
    c+=vec3(.16,.13,.20)*exp(-y*5.)*(.4+.6*west);
    vec2 q=d.xz/(y+.13); float cl=smoothstep(.50,.78,fbm(q*vec2(.75,.55)+4.))*smoothstep(.02,.14,y)*smoothstep(.8,.25,y);
    c=mix(c,c*.55+vec3(.13,.085,.11)*exp(-y*3.)*west,cl*.75);
    return c; }
  vec3 haze(vec3 c, vec3 P){ vec3 d=P-uCar; float r=length(d); vec3 k=sky(normalize(vec3(d.x,.02*r,d.z)))*.9; return mix(c,k,1.-exp(-pow(r/420.,1.3))); }
  const vec3 FL=vec3(1.0,.93,.80);
  // diffuse from the nearest floodlights
  vec3 flood(vec3 P, vec3 N){ vec3 s=vec3(0); for(int i=0;i<8;i++){ vec3 d=uMast[i]-P; float r2=dot(d,d); s+=FL*max(dot(N,d)*inversesqrt(r2),0.)*620./(r2+130.); } return s*.30; }
  float beam(vec3 P){ vec3 d=P-uCar; float f=dot(d.xz,uFwd2), l=dot(d.xz,vec2(-uFwd2.y,uFwd2.x)); if(f<2.) return 0.; float w=.55+f*.24; return exp(-l*l/(w*w))*exp(-f/24.)*smoothstep(3.,11.,f); }
  vec4 out_(vec3 c){ return vec4(min(c,vec3(30.)),1.); }
`;
const vert = /* glsl */`
  attribute vec4 a; varying vec3 vP, vN; varying vec4 vA; varying vec2 vU;
  void main(){ vec4 w=vec4(position,1.);
  #ifdef USE_INSTANCING
    w=instanceMatrix*w; vN=mat3(instanceMatrix)*normal;
  #else
    vN=normal;
  #endif
    w=modelMatrix*w; vN=mat3(modelMatrix)*vN; vP=w.xyz; vA=a; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;

// a = (metres along, metres right of centre, curvature*100, bank side)
const road = /* glsl */`
  void main(){
    float s=vA.x, x=vA.y, ax=abs(x), pw=fwidth(x)*.7+.004, dist=length(vP-uCar);
    vec3 N=vec3(0,1,0), V=normalize(uCar-vP);
    float g1=fbm(vP.xz*.35), fine=vn(vP.xz*21.), fade=exp(-dist/14.);
    // asphalt, darker where tyres run, with seams and a few repairs
    float ln=vA.z; float rub=exp(-pow((x-vA.w)/1.7,2.));
    vec3 tar=vec3(.060,.062,.067)*(.8+.45*g1)*(1.+.55*(fine-.5)*fade)*(1.-.45*rub);
    float seam=smoothstep(.05,.0,abs(x-.15+.05*vn(vec2(s*.4,1.))))*.35; tar*=1.-seam;
    float patch_=step(.93,h21(floor(vec2(s/19.,x/4.)+vec2(0,3.)))); tar*=1.-.22*patch_;
    vec3 grass=mix(vec3(.022,.040,.014),vec3(.048,.070,.022),fbm(vP.xz*.9))*(.65+.7*vn(vP.xz*vec2(6.,7.))*mix(.5,1.,fade)+.2*step(.5,fract(s/11.)));
    float E=${HALF_ROAD.toFixed(1)};
    float kerb=smoothstep(.35,.75,abs(ln))*step(E+.12,ax)*step(ax,E+1.35);
    bool inner=x*ln>0.; if(!inner) kerb*=step(.2,abs(ln));
    float stripe=smoothstep(-.03,.03,sin(s*3.14159/1.5)/max(1.,dist*.03));
    vec3 kc=mix(vec3(.62,.60,.56),vec3(.50,.035,.025),stripe)*(.75+.35*vn(vP.xz*3.));
    float run=smoothstep(-pw,pw,E+3.6-ax);
    vec3 c=mix(grass,vec3(.10,.10,.105)*(.75+.4*g1),run*smoothstep(.25,.7,abs(ln)));     // paved run-off through the corners
    float on=smoothstep(pw,-pw,ax-E-.06); c=mix(c,tar,on);
    float wl=smoothstep(pw,-pw,abs(ax-E+.02)-.085)*min(1.,.12/pw*1.3); c=mix(c,vec3(.62,.62,.58)*(.7+.4*fine),wl*.9);
    c=mix(c,kc,kerb);
    vec3 amb=vec3(.20,.27,.46)*.62;
    vec3 col=c*(flood(vP,N)+amb+vec3(1.,.80,.36)*beam(vP)*3.2);
    // damp sheen: each floodlight drags a long reflection across the road
    float wet=(on*.9+kerb*.8+run*.25)*(.45+.75*smoothstep(.35,.7,g1));
    vec3 n=normalize(vec3((vn(vP.xz*5.)-.5)*.07,1.,(vn(vP.xz*5.+31.)-.5)*.07)+vec3((fine-.5)*.12*fade,0,0));
    float nv=max(dot(n,V),.01), F=.04+.96*pow(1.-nv,5.);
    vec3 sp=sky(reflect(-V,n))*F*.55;
    for(int i=0;i<8;i++){ vec3 L=normalize(uMast[i]-vP), H=normalize(L+V); float nh=max(dot(n,H),0.), al=.030, d=nh*nh*(al*al-1.)+1.;
      float D=al*al/(3.14*d*d); float f=.04+.96*pow(1.-max(dot(H,V),0.),5.); sp+=FL*min(D*f,40.)*max(L.y,0.)*.30/(max(nv,.05))*.16; }
    col+=min(sp,vec3(2.6))*wet;
    gl_FragColor=out_(haze(col,vP));
  }`;
// a = (metres along, height, kind, seed)
const props = /* glsl */`
  void main(){
    vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float k=vA.z, dist=length(vP-uCar); vec3 c; float em=0.;
    vec3 amb=mix(vec3(.05,.055,.07),vec3(.20,.27,.46),N.y*.5+.5)*.7;
    vec3 fl=flood(vP,N);
    if(k<.5){ // armco: two corrugated rails on posts
      float y=vA.y, f=fract(y*2.2); float rail=step(.18,y)*step(f,.86); if(rail<.5&&fract(vA.x/2.)>.06) discard;
      N=normalize(N+vec3(0,cos(f*7.3)*.9*rail,0)); c=vec3(.34,.35,.37)*(.7+.4*vn(vec2(vA.x*.7,y*3.)))*(flood(vP,N)+amb);
      c+=vec3(.9,.86,.75)*pow(max(N.y,0.),6.)*.05;
    } else if(k<1.5){ // debris fence
      float y=vA.y; vec2 q=vec2(vA.x,y); float w=fwidth(q.x)+.001; float post=1.-smoothstep(.05,.05+w,abs(fract(q.x/4.+.5)-.5)*4.);
      float cable=1.-smoothstep(.02,.02+fwidth(y),abs(fract(y/.75+.5)-.5)*.75); float mesh=.09*exp(-dist/90.);
      float al=max(max(post*min(1.,.12/w),cable*.5*min(1.,.05/fwidth(y))),mesh); if(al<h21(gl_FragCoord.xy)) discard;
      c=vec3(.30,.31,.33)*(fl+amb);
    } else if(k<2.5){ // steel: masts and gantries
      c=vec3(.24,.25,.27)*(fl*.6+amb);
    } else if(k<3.5){ // lamps
      c=vec3(1.,.95,.84)*24.*smoothstep(-.35,.15,dot(N,normalize(uCar-vP))); gl_FragColor=out_(c); return;
    } else if(k<4.5){ // buildings: concrete, a lit ribbon of glass, dark seats
      float bay=fract(vA.x/3.1), y=vA.y; float win=step(.06,bay)*smoothstep(3.2,3.3,y)*smoothstep(5.6,5.5,y)*step(abs(N.y),.5);
      float on=step(.36,h21(vec2(floor(vA.x/3.1),vA.w))); c=vec3(.15,.155,.17)*(fl*.7+amb);
      c=mix(c,vec3(1.,.70,.36)*(.25+.55*h21(vec2(floor(vA.x/3.1),vA.w+4.)))*(.7+.6*vn(vec2(vA.x*2.,y*3.))),win*on);
    } else if(k<5.5){ // tyre wall with a painted belt
      float t=abs(fract(vA.x/.62)-.5)*2.; N=normalize(N+vec3(uFwd2.x,0,uFwd2.y)*0.); float bl=step(.5,fract(vA.x/7.5));
      vec3 p=mix(vec3(.58,.56,.52),vec3(.42,.03,.025),bl); float belt=smoothstep(.32,.36,vA.y)*smoothstep(.98,.94,vA.y);
      c=mix(vec3(.022)*(.4+t),p*(.8+.2*t),belt)*(fl+amb);
    } else { // a belt of trees, crowns cut from noise
      vec2 q=vec2(vA.x*.11+vA.w*7.3,0.); float crown=.42+.34*fbm(q*vec2(1.,1.)+vA.w)+.20*vn(vec2(vA.x*.32,vA.w)); float y=vA.y;
      float leaf=(fbm(vec2(vA.x*.55,y*9.)+vA.w)-.5)*.15+(vn(vec2(vA.x*2.6,y*22.))-.5)*.05; if(y>crown+leaf) discard;
      float n=fbm(vec2(vA.x*.5,y*8.)+3.); c=vec3(.022,.034,.020)*(.25+1.5*n)*(fl*.35*(1.-y*.7)+amb*(.4+y)); }
    gl_FragColor=out_(haze(c,vP));
  }`;
const skyF = /* glsl */`void main(){ vec3 d=normalize(vP-uCar); vec3 c=sky(d);
    float a=atan(d.x,-d.z), h=.020+.020*fbm(vec2(a*9.,1.))+.016*fbm(vec2(a*41.,5.)); // tree line against the last light
    c=mix(c,vec3(.010,.015,.022)+sky(normalize(vec3(d.x,.03,d.z)))*.16,smoothstep(h+.0015,h-.0015,d.y)); gl_FragColor=out_(c); }`;
const glowF = /* glsl */`void main(){ vec2 q=vU*2.-1.; float r=length(q); float g=exp(-r*r*34.)*1.3+.030/(r*r*9.+.10)*smoothstep(1.,.3,r); g+=.16*exp(-abs(q.y)*60.)*exp(-abs(q.x)*4.); gl_FragColor=vec4(vec3(1.,.93,.80)*g*exp(-length(vP-uCar)/650.),0.); }`;

function strip(xs, ys, { from = 0, to = LAP, ds = 1.5, kind = 0, off = () => 0, face = 1 } = {}) { // a ribbon that follows the road
  const n = Math.ceil((to - from) / ds), m = xs.length, P = [], A = [], I = [];
  for (let i = 0; i <= n; i++) { const s = from + (to - from) * i / n, o = off(s);
    for (let j = 0; j < m; j++) { P.push(...at(s, xs[j] + (kind === -1 ? 0 : o), ys[j])); A.push(...(kind === -1 ? [s, xs[j], kappa(s) * 36, o] : [s, ys[j], kind, 0])); }
    if (i < n) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; face > 0 ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function tagged(g, kind, seed = 0, along = 'x') { const p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) a.set([along === 'x' ? p.getX(i) : p.getZ(i), p.getY(i), kind, seed], i * 4); g.setAttribute('a', new THREE.BufferAttribute(a, 4)); return g; }
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export function buildSim(renderer, line, small) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 120 / 51, .3, 3000);
  const u = { uCar: { value: new THREE.Vector3() }, uFwd2: { value: new THREE.Vector2() }, uMast: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -999, 0)) }, uTime: { value: 0 } };
  const mat = (f, o = {}) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: common + f, uniforms: u, side: THREE.DoubleSide, ...o });
  const mRoad = mat(road), mProp = mat(props), add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); return o; };

  const dome = add(new THREE.SphereGeometry(1500, 48, 32), mat(skyF, { depthWrite: false })); dome.renderOrder = -1;
  add(strip([-24, -11, -7.4, -6.7, -6.05, 0, 6.05, 6.7, 7.4, 11, 24], [.1, 0, 0, .09, 0, .05, 0, .09, 0, 0, .1], { kind: -1, off: line, face: -1 }), mRoad);
  const infield = new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2); infield.translate(0, -.35, 0);
  { const n = infield.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([0, 60, 0, 0], i * 4); infield.setAttribute('a', new THREE.BufferAttribute(a, 4)); } add(infield, mRoad);

  // the outside of the corners has room to run wide; elsewhere the rail is close
  const wide = (s) => 9 * clamp(kappa(s) * 40), wideR = (s) => 6 * clamp(-kappa(s) * 90) ;
  const L = (s) => -13 - wide(s), Rr = (s) => 13 + wideR(s) + 2 * clamp(kappa(s) * 40);
  add(strip([0, 0], [0, .95], { off: L }), mProp); add(strip([0, 0], [0, .95], { off: Rr }), mProp);
  add(strip([-.5, -.5, -.1], [.95, 3.4, 4.1], { kind: 1, off: L }), mProp);
  add(strip([.5, .5, .1], [.95, 3.4, 4.1], { kind: 1, off: Rr, from: 0, to: LAP }), mProp);
  for (let k = 0; k < 3; k++) add(strip([.35, .35, -.3], [0, 1.15, 1.15], { kind: 5, off: L, from: k * SECTOR + APEX - 52, to: k * SECTOR + APEX + 70 }), mProp);

  // floodlight masts, closer together through the corner
  const heads = [], spots = [];
  for (let k = 0; k < 3; k++) for (const [q, side] of [[20, -1], [66, 1], [112, -1], [160, 1], [206, 1], [250, -1], [292, -1], [326, -1], [362, -1], [398, -1], [436, -1], [345, 1]]) spots.push([k * SECTOR + q, side]);
  const pole = new THREE.CylinderGeometry(.13, .24, 17, 10); pole.translate(0, 8.5, 0); tagged(pole, 2);
  const frame = new THREE.BoxGeometry(4.6, 2.1, .25); frame.translate(0, 17.4, -.22); tagged(frame, 2);
  const lampG = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { const g = new THREE.CircleGeometry(.29, 14); g.translate(-1.9 + c * .76, 16.7 + r * .68, .05); lampG.push(g); }
  const lamps = tagged(merge(lampG), 3), q = new THREE.Object3D(), inst = [pole, frame, lamps].map((g) => { const m = new THREE.InstancedMesh(g, mProp, spots.length); m.frustumCulled = false; scene.add(m); return m; });
  const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat(glowF, { transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), spots.length); halo.frustumCulled = false; scene.add(halo);
  spots.forEach(([s, side], i) => { const off = side < 0 ? L(s) - 3.2 : Rr(s) + 3.2, p = at(s, off), t = at(s, 0); q.position.set(...p); q.lookAt(t[0], 0, t[2]); q.rotation.x = 0; q.rotation.z = 0; q.lookAt(t[0], 0, t[2]); q.updateMatrix(); inst.forEach((m) => m.setMatrixAt(i, q.matrix)); heads.push(new THREE.Vector3(p[0], 17.3, p[2])); });

  // a grandstand and low buildings, and trees behind the fence
  for (let k = 0; k < 3; k++) {
    const place = (g, s, off) => { const o = add(g, mProp), p = at(s, off), c = centre(s); o.position.set(...p); o.rotation.y = -c.h - Math.PI / 2; o.updateMatrixWorld(); return o; };
    place(tagged(new THREE.BoxGeometry(74, 8.4, 13).translate(0, 4.2, 0), 4, k), k * SECTOR + 70, -38);
    place(tagged(new THREE.BoxGeometry(80, .5, 17).translate(0, 8.7, 0), 2), k * SECTOR + 70, -37);
    place(tagged(new THREE.BoxGeometry(46, 6.6, 12).translate(0, 3.3, 0), 4, k + 7), k * SECTOR + APEX - 4, -46);
    place(tagged(new THREE.BoxGeometry(50, .4, 15).translate(0, 6.9, 0), 2), k * SECTOR + APEX - 4, -45);
    for (const y of [5.4, 6.4]) { place(tagged(new THREE.BoxGeometry(.5, y, .5).translate(0, y / 2, 0), 2), k * SECTOR + 190, y < 6 ? -14.5 : 14.5); }
    place(tagged(new THREE.BoxGeometry(.7, 1.1, 30).translate(0, 6, 0), 2), k * SECTOR + 190, 0);
  }
  for (const [o, h, sd] of [[-44, 13, 1], [-70, 19, 5], [34, 12, 9], [58, 18, 13]]) { const g = strip([0, 0], [0, h], { kind: 6, ds: 3, off: (s) => (o < 0 ? L(s) + 13 : Rr(s) - 13) + (o < 0 ? o : o * (1 - .45 * clamp(kappa(s) * 40))) }), a = g.attributes.a; for (let i = 0; i < a.count; i++) { a.setW(i, sd); a.setY(i, a.getY(i) / h); } add(g, mProp); }
  q.scale.set(1, 1, 1);

  const W = small ? 1280 : 2048, H = Math.round(W * 51 / 120);
  const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  target.texture.anisotropy = 4;
  const order = heads.map((h) => ({ h, d: 0 })), hq = new THREE.Object3D();
  return { target, scene, cam, draw(pose) {
    const { x, y, z, h, roll, pitch } = pose; cam.position.set(x, y, z); cam.rotation.set(pitch, -h, -roll, 'YXZ'); cam.updateMatrixWorld();
    u.uCar.value.copy(cam.position); u.uFwd2.value.set(Math.sin(h), -Math.cos(h)); dome.position.copy(cam.position); dome.updateMatrixWorld();
    const fx = x + Math.sin(h) * 34, fz = z - Math.cos(h) * 34; order.forEach((o) => { o.d = Math.hypot(o.h.x - fx, o.h.z - fz); }); order.sort((a, b) => a.d - b.d); for (let i = 0; i < 8; i++) u.uMast.value[i].copy(order[i].h);
    heads.forEach((p, i) => { hq.position.copy(p); hq.position.y += .1; hq.quaternion.copy(cam.quaternion); const k = 15; hq.scale.set(k, k, 1); hq.updateMatrix(); halo.setMatrixAt(i, hq.matrix); }); halo.instanceMatrix.needsUpdate = true;
    renderer.setRenderTarget(target); renderer.render(scene, cam);
  } };
}
export function merge(list) { // concatenates non-indexed copies
  const gs = list.map((g) => (g.index ? g.toNonIndexed() : g)), n = gs.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * w); let o = 0; for (const g of gs) { if (g.attributes[k]) a.set(g.attributes[k].array, o); o += g.attributes.position.count * w; } out.setAttribute(k, new THREE.BufferAttribute(a, w)); } return out;
}
