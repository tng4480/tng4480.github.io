import * as THREE from '../../vendor/three.module.min.js';
import { PANE } from './joins.js';
import { finish } from './workshop/material.js';
// Physical materials with procedural surface detail, and screen-space contact shading that only dims bounced light.
export const shared = { tAO: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uAO: { value: 0 }, tMirror: { value: null }, uMirror: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }, uWin: { value: new THREE.Vector3() }, uWinOn: { value: 0 } };
// Daylight from the window: six patches of sky and trees, each seen only through the opening. uWin is its centre and strength.
const PW = PANE.w / 2 + PANE.reveal, PH = PANE.h / 2 + PANE.reveal, day = /* glsl */`
  uniform vec3 uWin; uniform float uWinOn;
  vec3 daylight(vec3 p, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<6;i++){ float a=float(i-(i/3)*3)-1., b=float(i/3); vec3 q=vec3(uWin.x+a*.75,uWin.y+(b-.5)*.8,-1.75)-p; float r2=dot(q,q); q/=sqrt(r2);
      vec2 h=abs(p.xy+q.xy*(-1.02-p.z)/min(q.z,-.001)-uWin.xy); float open=p.z<-1.0205?1.:smoothstep(-.14,.14,${PW.toFixed(3)}-h.x)*smoothstep(-.14,.14,${PH.toFixed(3)}-h.y);
      s+=mix(vec3(.60,.64,.44),vec3(1.5,1.33,1.06),b)*max(dot(n,q),0.)*max(-q.z,0.)/r2*open; } return s*uWin.z*uWinOn; }`;
const noise = /* glsl */`
  varying vec3 vOP; varying vec3 vWP; uniform sampler2D tAO, tMirror; uniform vec2 uRes; uniform float uAO, uMirrorOn; uniform mat4 uMirror;
  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ return vn(p)*.52+vn(p*2.03+7.1)*.28+vn(p*4.1+3.3)*.20; }
  vec3 g3(vec3 p){ return vec3(vn(p),vn(p+19.7),vn(p+41.3))-.5; }`;
// surface: snippets that may change `diffuseColor`, `roughnessFactor` and `normal`; vOP is the point on the part, vWP in the room
const SURF = {
  paint: { rough: 'roughnessFactor*=.86+.34*fbm(vOP*38.); roughnessFactor+=.10*smoothstep(.62,.80,fbm(vOP*vec3(16.,22.,16.)+4.));', color: 'diffuseColor.rgb*=.975+.045*fbm(vOP*24.);', normal: 'normal=normalize(normal+normalMatrix*(g3(vOP*950.)*.030+g3(vOP*310.)*.018));' },
  metal: { rough: 'roughnessFactor*=.72+.6*fbm(vOP*vec3(90.,900.,90.));', normal: 'normal=normalize(normal+normalMatrix*(g3(vOP*vec3(120.,1500.,120.))*.05));' },
  spun: { rough: 'float rr=length(vOP.xz); roughnessFactor*=.7+.6*vn(vec3(rr*2600.,0.,0.));', normal: 'normal=normalize(normal+normalMatrix*vec3(vOP.x,0.,vOP.z)/max(length(vOP.xz),.001)*(vn(vec3(length(vOP.xz)*2600.,1.,0.))-.5)*.10);' },
  dark: { rough: 'roughnessFactor*=.8+.4*fbm(vOP*60.);', normal: 'normal=normalize(normal+normalMatrix*g3(vOP*1400.)*.06);' },
  paper: { color: 'diffuseColor.rgb*=.95+.08*vn(vOP*vec3(900.,900.,900.));' },
  plaster: { color: 'float pl=fbm(vWP*vec3(1.3,1.7,1.)+2.); float tr=fbm(vec3(vWP.x*3.+vWP.y*2.,vWP.y*11.-vWP.x*2.,1.)); diffuseColor.rgb*=.80+.28*pl+.12*tr; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,1.,.93),pl);',
    normal: 'vec3 pq=vec3(vWP.x*5.+vWP.y*3.,vWP.y*20.-vWP.x*4.,1.); normal=normalize(normal+normalMatrix*(g3(pq)*.10+g3(vWP*70.)*.055+g3(vWP*260.)*.05));' },
  bench: { color: 'float ve=fbm(vWP*vec3(2.2,1.,5.)+fbm(vWP*7.)*1.4); float ln=smoothstep(.035,.0,abs(fbm(vWP*vec3(1.6,1.,2.6)+9.)-.5)); diffuseColor.rgb*=.78+.4*ve; diffuseColor.rgb+=vec3(.022,.024,.022)*ln*fbm(vWP*30.);',
    rough: 'float wr=fbm(vWP*vec3(9.,1.,14.)); roughnessFactor*=.72+.55*wr;', normal: 'normal=normalize(normal+normalMatrix*(g3(vWP*520.)*.022));',
    end: `if(uMirrorOn>.0){ vec4 mp=uMirror*vec4(vWP,1.); vec2 mu=mp.xy/mp.w; float fr=.035+.62*pow(1.-saturate(dot(normalize(vViewPosition),normal)),4.); vec3 mc=vec3(0.); float wt=0.; float sp=.0022+.009*wr;
      for(int i=0;i<12;i++){ float a=float(i)*2.4+h31(vWP*4000.)*6.28, r=sqrt((float(i)+.5)/12.); vec2 o=vec2(cos(a)*.7,sin(a)*1.7)*r*sp; mc+=min(texture2D(tMirror,mu+o).rgb,vec3(3.)); wt+=1.; }
      outgoingLight+=mc/wt*fr*(1.25-.6*wr)*uMirrorOn; }` },
};
export function mat({ color = 0xffffff, rough = .5, metal = 0, surf, coat = 0, map, env = 1, side, emissive, sheen, alphaTest } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: .22, map: map || null, envMapIntensity: env, side: side ?? THREE.FrontSide, alphaTest: alphaTest || 0 });
  if (emissive) { m.emissive = new THREE.Color(emissive); }
  const S = SURF[surf] || {};
  m.customProgramCacheKey = () => 'c' + (surf || '');
  m.onBeforeCompile = (p) => {
    Object.assign(p.uniforms, shared);
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>
      vOP=position; vec4 wq=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wq=instanceMatrix*wq; vOP+=instanceMatrix[3].xyz*7.;
      #endif
      vWP=(modelMatrix*wq).xyz;`);
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\n' + noise + day + '\nuniform mat3 normalMatrix;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (S.color || '')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (S.rough || '') + '\nroughnessFactor=clamp(roughnessFactor,.04,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (S.normal || ''))
      .replace('#include <aomap_fragment>', `if(uWinOn>0.) reflectedLight.indirectDiffuse+=daylight(vWP,inverseTransformDirection(normal,viewMatrix))*diffuseColor.rgb*(1.-metalnessFactor);
        float ao=mix(1.,texture2D(tAO,gl_FragCoord.xy/uRes).r,uAO); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.25);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect*=ao;
        #endif`).replace('#include <opaque_fragment>', (S.end || '') + '\n#include <opaque_fragment>');
  };
  return m;
}
// The robotics workshop's own parts keep their own finish, with this room's contact shading and daylight added.
export function workshop(map, clear) {
  const m = finish(new THREE.MeshStandardMaterial({ vertexColors: true, map, ...(clear ? { transparent: true, depthWrite: false, side: THREE.DoubleSide } : {}) }), clear ? 'clear' : 'solid'), base = m.onBeforeCompile;
  m.onBeforeCompile = (p) => { base(p); Object.assign(p.uniforms, shared); p.uniforms.uIbl = { value: 1 };
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tAO; uniform vec2 uRes; uniform float uAO;' + day)
      .replace('#include <aomap_fragment>', `if(uWinOn>0.) reflectedLight.indirectDiffuse+=daylight(vW,inverseTransformDirection(normal,viewMatrix))*diffuseColor.rgb*(1.-metalnessFactor);
        float ao=mix(1.,texture2D(tAO,gl_FragCoord.xy/uRes).r,uAO); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.25);`); };
  m.customProgramCacheKey = () => 'workshop' + (clear ? 1 : 0); return m;
}
export const M = {
  shell: mat({ color: 0xdcdad4, rough: .40, coat: .35, surf: 'paint' }),
  shellMetal: mat({ color: 0xc4c4c1, rough: .34, env: 1.5, metal: 1, surf: 'metal' }),
  graphite: mat({ color: 0x24262a, rough: .48, surf: 'dark' }),
  rubber: mat({ color: 0x111214, rough: .82, surf: 'dark' }),
  steel: mat({ color: 0xd2d1cc, rough: .33, env: 1.9, metal: 1, surf: 'metal' }),
  spun: mat({ color: 0xc9c6bf, rough: .30, env: 1.3, metal: 1, surf: 'spun' }),
  anod: mat({ color: 0x30353a, rough: .44, metal: .75, surf: 'dark' }),
  brass: mat({ color: 0xb98d4c, rough: .30, metal: 1, surf: 'metal' }),
};
