// The building and what is outside it. Metres. Drawn with one shader that knows about the door and the sun.
import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT, DOOR, patch } from './light.js';
import { V, merge, at, rbox, norm, rod, tube, lathe, loft, plate, sd } from './geo.js';
export const FLOOR = -.9; // bench top is y = 0
const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => at(norm(new THREE.BoxGeometry(w, h, d)), x, y, z, rx, ry, rz);
// World coordinates here put the floor at 0; the group is lowered so the bench top is the origin of everything else.
const surf = (kind, color, o = {}) => patch(new THREE.MeshStandardMaterial({ color, roughness: .8, envMapIntensity: 0, ...o }), { key: kind, sky: true, head: `
  float gloss, wetH; vec3 baseC; vec3 G(){ return vW+vec3(0.,${(-FLOOR).toFixed(2)},0.); }`,
  color: kind === 'ground' ? `{ vec2 p=vW.xz; float inside=smoothstep(${DOOR.z - .05},${DOOR.z + .05},p.y); float big=fbm2(p*.31), mid=fbm2(p*2.3+9.), fine=vn2(p*46.)*.5+vn2(p*140.)*.5;
      vec3 c=vec3(.235,.222,.205)*(.62+.55*big)*(.86+.28*mid)*(.9+.2*fine); vec2 s=abs(fract((p+vec2(.55,1.35))/vec2(3.6,3.0))-.5)*vec2(3.6,3.0); float joint=min(1.8-s.x,1.5-s.y); float w=max(fwidth(p.x),fwidth(p.y)); float j=1.-smoothstep(.004,.007+w,joint); c*=1.-.72*j*min(1.,.012/w);
      float oil=smoothstep(.60,.72,fbm2(p*.85+17.)); c*=1.-.40*oil*inside; float tr=(1.-smoothstep(.07,.13,abs(abs(p.x-1.6+.14*sin(p.y*.5))-.78)))*(.4+.6*vn2(p*vec2(9.,2.))); c*=1.-.30*tr;
      float line=(1.-smoothstep(.045,.05+w,abs(p.x-3.4)))*smoothstep(.34,.52,fbm2(p*6.)+.12); c=mix(c,vec3(.55,.38,.06),line*.75*inside);
      float g=fbm2(vec2(p.x*.5,p.y*1.6)), blade_=vn2(p*vec2(26.,9.)); vec3 grass=mix(vec3(.12,.115,.06),vec3(.27,.235,.13),g)*(.6+.8*blade_*smoothstep(60.,10.,-p.y)); float apron=smoothstep(-24.2,-23.8,p.y+.5*fbm2(p*.8)); c=mix(grass,mix(c*1.05,c,inside),apron);
      gloss=mix(.05,.52*(.35+.95*smoothstep(.35,.62,big))*(1.-.35*mid)+.35*oil,inside); gloss*=1.-.6*j; wetH=mid*.0011+fine*.00028-j*.004; diffuseColor.rgb=c; }`
    : kind === 'sheet' ? `{ vec3 g=G(); float n=fbm2(vec2(g.x+g.z,g.y*.35)*1.3); diffuseColor.rgb*=.6+.7*n; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.095,.045),smoothstep(.60,.80,fbm2(vec2((g.x+g.z)*1.1,g.y*.6)+4.))*.45*smoothstep(3.6,.0,g.y)); gloss=.12; }`
    : `gloss=${kind === 'glassy' ? '.0' : '.12'}; { float n=fbm2(vW.xy*3.+vW.z*2.); diffuseColor.rgb*=.75+.5*n; }`,
  normal: kind === 'ground' ? `normal=bumpBy(normal,wetH*(1.-smoothstep(2.5,9.,length(vViewPosition))));` : kind === 'sheet' ? `{ float u=abs(normalize(cross(vAX,vAZ)).x)*0.+(vWear>.5?vO.x:vO.z); float c_=cos(u*41.8)*.55; float s_=smoothstep(.0,1.,abs(c_)); vec3 along=vWear>.5?vAX:vAZ; normal=normalize(normal-along*c_); }` : '',
  light: `{ vec3 wn=inverseTransformDirection(normal,viewMatrix), wp=vW; vec3 lp=wp; lp.y+=${(-FLOOR).toFixed(2)};
      float e=doorLight(lp,wn); vec3 sky_=vec3(1.18,1.05,.95); reflectedLight.indirectDiffuse=diffuseColor.rgb*(sky_*e*1.25+vec3(.050,.047,.048)*(.65+.35*wn.y)+vec3(.12,.075,.045)*max(-wn.y,0.)*smoothstep(9.,-9.,wp.z));
      vec3 V=normalize(cameraPosition-wp), R=reflect(-V,wn); float F=.04+.96*pow(1.-max(dot(V,wn),0.),5.);
      if(gloss>.0&&R.z<-.01){ float t=(${DOOR.z}.-wp.z)/R.z; if(t>0.){ vec3 q=lp+R*t; float sp=t*(1.05-gloss)*.42+.02; reflectedLight.indirectSpecular+=skyCol(normalize(R+vec3(0.,.05,0.)))*doorway(vec2(q.x,q.y),sp)*F*gloss*1.5*smoothstep(-.6,.3,q.y+sp); } } }` });
export function buildHangar() {
  const root = new THREE.Group(), add = (g, m, shadow = false) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = shadow; root.add(o); return o; }, Z = DOOR.z, X0 = -10, X1 = 17, H = 6.2, ZB = 12;
  const ground = norm(new THREE.PlaneGeometry(1400, 720, 1, 1).rotateX(-Math.PI / 2)); add(at(ground, 0, 0, -340), surf('ground', 0xffffff));
  const flag = (g, v) => { g.attributes.wear.array.fill(v); return g; }, sheet = [];
  sheet.push(flag(box(DOOR.x0 - X0, H, .08, (DOOR.x0 + X0) / 2, H / 2, Z - .1), 1), flag(box(X1 - X0, H - DOOR.y1, .08, (X0 + X1) / 2, (H + DOOR.y1) / 2, Z - .02), 1), flag(box(X1 - DOOR.x1, H, .08, (X1 + DOOR.x1) / 2, H / 2, Z - .1), 1), flag(box(X1 - X0, H, .1, (X0 + X1) / 2, H / 2, ZB), 1), flag(box(.1, H, ZB - Z, X0, H / 2, (Z + ZB) / 2), 0), flag(box(.1, H, ZB - Z, X1, H / 2, (Z + ZB) / 2), 0), flag(box(X1 - X0, .1, ZB - Z, (X0 + X1) / 2, H + .05, (Z + ZB) / 2), 1));
  add(merge(sheet), surf('sheet', 0x595b59, { side: THREE.DoubleSide }));
  const st = []; // steel: sliding leaves stacked at the left, door head, columns, trusses, purlins
  for (let i = 0; i < 3; i++) { const x1 = DOOR.x0 - .0 - i * .34, z = Z + .10 + i * .13, w = 3.4; st.push(box(.09, DOOR.y1 - .1, .07, x1 - .045, DOOR.y1 / 2, z), box(w, .1, .06, x1 - w / 2, .12, z), box(w, .1, .06, x1 - w / 2, 1.45, z), box(w, .1, .06, x1 - w / 2, 2.8, z), box(w, .1, .06, x1 - w / 2, DOOR.y1 - .12, z)); for (let k = 1; k < 4; k++) st.push(box(.06, DOOR.y1 - .2, .05, x1 - k * .85, DOOR.y1 / 2, z)); }
  st.push(box(X1 - X0, .34, .3, (X0 + X1) / 2, DOOR.y1 + .17, Z + .28), box(X1 - X0, .05, .52, (X0 + X1) / 2, DOOR.y1 + .02, Z + .28), box(.23, DOOR.y1, .22, 6.665, DOOR.y1 / 2, Z), box(.3, DOOR.y1, .22, 11.35, DOOR.y1 / 2, Z), box(X1 - X0, .025, .5, (X0 + X1) / 2, .006, Z + .25));
  for (const z of [-7.2, -3.6, 0, 3.6, 7.2]) { for (const x of [X0 + .25, X1 - .25]) st.push(box(.28, H, .03, x, H / 2, z - .14), box(.28, H, .03, x, H / 2, z + .14), box(.03, H, .28, x, H / 2, z)); st.push(box(X1 - X0, .11, .11, (X0 + X1) / 2, 4.95, z), box(X1 - X0, .11, .11, (X0 + X1) / 2, 5.95, z)); const n = 18, w = (X1 - X0) / n; for (let i = 0; i < n; i++) st.push(box(.06, Math.hypot(w, 1), .06, X0 + w * (i + .5), 5.45, z, 0, 0, (i % 2 ? 1 : -1) * Math.atan2(w, 1))); }
  for (let i = 0; i < 14; i++) st.push(box(.07, .16, ZB - Z, X0 + 1 + i * 1.95, 6.1, (Z + ZB) / 2)); add(merge(st), surf('steel', 0x3b403f));
  // things that live here: three oil drums by the door
  const dr = []; for (const [x, z] of [[-8.0, -7.9], [-8.65, -7.7], [-8.3, -7.15]]) dr.push(at(lathe([[0, .88], [.27, .88], [.285, .9], [.292, .88], [.285, .6], [.297, .59], [.285, .58], [.285, .31], [.297, .3], [.285, .29], [.29, .01], [.28, 0]].reverse(), 40, .5), x, 0, z)); add(merge(dr), surf('drum', 0x2b4654), true);
  // roof lights: old polycarbonate, sky-blue and dim
  const rl = []; for (const z of [-5.4, -1.8, 1.8, 5.4]) for (const x of [-5.5, .3, 6.1, 11.9]) rl.push(box(1.0, .02, 2.6, x, H - .02, z)); add(merge(rl), new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, .74, .92) }));
  // outside: a high-wing trainer tied down on the grass, nose to the right of the sun
  const pl = [], ell = (w, h, y, z, n = 30, e = .62) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, q = v => Math.sign(v) * Math.abs(v) ** e; p.push(V(q(Math.cos(a)) * w, y + q(Math.sin(a)) * h, z)); } return p; };
  pl.push(loft([ell(.12, .12, 1.22, 2.62), ell(.36, .33, 1.22, 2.5), ell(.44, .42, 1.22, 2.1), ell(.48, .5, 1.26, 1.35), ell(.53, .72, 1.42, .75), ell(.53, .74, 1.45, -.3), ell(.46, .6, 1.42, -1.3), ell(.28, .36, 1.42, -3), ell(.12, .2, 1.48, -4.7), ell(.03, .12, 1.5, -5.2)]));
  const wing = (half, c0, c1, th, y, z, di) => { const S = []; for (let i = -10; i <= 10; i++) { const t = i / 10, u = Math.abs(t), c = (c0 + (c1 - c0) * Math.max(0, u - .4) / .6) * Math.sqrt(Math.max(.02, 1 - Math.max(0, (u - .93) / .072) ** 2)), p = []; for (let k = 0; k < 20; k++) { const a = k / 20 * 2 * Math.PI, x = (1 - Math.cos(a)) / 2; p.push(V(t * half, y + u * di + Math.sign(Math.sin(a)) * th * c * 2.6 * (Math.sqrt(x) * (1 - x) + .01) + .02 * c, z + c * (.3 - x))); } S.push(p); } return loft(S); };
  pl.push(wing(5.4, 1.5, 1.1, .062, 2.2, .3, .16), wing(1.65, .95, .62, .05, 1.52, -4.5, 0));
  { const f = plate((z, y) => sd.poly(z, y, [[-4.1, -1.55], [-4.75, -2.75], [-5.35, -2.8], [-5.42, -1.5]], .06), [-5.7, -3, -3.8, -1.3], .06, -.05, .05, .03); pl.push(f.applyMatrix4(new THREE.Matrix4().set(0, -1, 0, 0, 0, 0, -1, 0, 1, 0, 0, 0, 0, 0, 0, 1))); }
  for (const s of [-1, 1]) pl.push(tube([[s * .5, .95, .5], [s * 1.6, 1.62, .42], [s * 2.7, 2.24, .4]], .045, 8, 8), tube([[s * .45, .85, .1], [s * .85, .5, .05], [s * 1.15, .24, 0]], .05, 8, 8), at(rod(.22, .16, .06), s * 1.2 + .08, .22, 0, 0, 0, Math.PI / 2), at(rbox(.2, .3, .75, .1, 2), s * 1.2, .34, -.05)); pl.push(at(rod(.17, .12, .05), .06, .17, 1.95, 0, 0, Math.PI / 2), tube([[0, .8, 1.95], [0, .3, 1.98]], .04, 4, 8), at(rbox(.13, 1.85, .04, .018, 1), 0, 1.22, 2.62, 0, 0, .5));
  const trainer = add(merge(pl), surf('plane', 0xc9c4b8)); trainer.position.set(-3, 0, -66); trainer.rotation.y = 2.2;
  const glass = add(merge([loft([ell(.535, .3, 1.86, .9), ell(.54, .32, 1.84, .1), ell(.5, .28, 1.8, -.9)])]), surf('glassy', 0x15181b)); glass.position.copy(trainer.position); glass.rotation.copy(trainer.rotation);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }', fragmentShader: `varying vec3 d; ${LIGHT} void main(){ gl_FragColor=vec4(skyCol(normalize(d)),1.); }` })); sky.frustumCulled = false; sky.renderOrder = -1; root.add(sky);
  root.position.y = FLOOR; return root;
}
