// First light: one low sun through the hangar door, the sky it comes from, and the building it falls into.
// Every surface shares this file, so the beam on the bench, on the floor and in the dust is the same beam.
import * as THREE from '../../vendor/three.module.min.js';
export const SUN = new THREE.Vector3(.70, .205, -.69).normalize();
export const DOOR = { z: -9, x0: -3.3, x1: 14, y1: 4.35 };
export const SUNCOL = [1.0, .735, .47];
// Set when the same objects leave the building: the sun is no longer masked by the door, and alpha carries lens blur for the ride's own camera.
export const outdoors = { uOpen: { value: 0 }, uCoc: { value: new THREE.Vector3() } };
const f = x => x.toFixed(5), v3 = v => `vec3(${v.map(f).join(',')})`;
export const BASE = /* glsl */`
  #define SUN ${v3(SUN.toArray())}
  #define SUNCOL ${v3(SUNCOL)}
  uniform float uOpen;
  float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }
  float fbm2(vec2 p){ return vn2(p)*.5+vn2(p*2.03+7.1)*.27+vn2(p*4.1+3.3)*.15+vn2(p*8.3+1.7)*.08; }
  float bar(float x,float a,float b,float s){ return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x)); }
  float doorway(vec2 q,float s){ float m=bar(q.x,${f(DOOR.x0)},${f(DOOR.x1)},s)*(1.-smoothstep(${f(DOOR.y1)}-s,${f(DOOR.y1)}+s,q.y));
    return m*(1.-bar(q.x,6.55,6.78,s))*(1.-bar(q.x,11.2,11.5,s)); }
  float sunMask(vec3 P){ if(uOpen>.5||P.z<${f(DOOR.z)}) return 1.; float t=(${f(DOOR.z)}-P.z)/SUN.z; vec2 q=(P+SUN*t).xy; q.y+=.9; return doorway(q,.003+t*.011); }
`;
export const LIGHT = BASE + /* glsl */`
  vec3 skyCol(vec3 d){
    float y=d.y, s=max(dot(d,SUN),0.), az=atan(d.x,-d.z);
    vec3 c=mix(vec3(1.30,1.0,.755),vec3(.66,.74,.86),smoothstep(0.,.34,y)); c=mix(c,vec3(.36,.47,.66),smoothstep(.25,1.,y));
    float st=fbm2(vec2(az*2.4+y*3.,y*26.)); c*=1.+.20*(st-.5)*smoothstep(.02,.10,y)*smoothstep(.6,.2,y);
    c+=vec3(2.1,1.15,.52)*pow(s,14.)*.55+vec3(5.,3.2,1.6)*pow(s,120.)+vec3(60.,42.,24.)*smoothstep(.99985,.99994,s);
    // two soft ridges and a hedge, each paler than the last
    float r1=.020+.016*fbm2(vec2(az*5.+3.,1.))+.0, r2=.010+.010*vn2(vec2(az*9.,4.))+.006*vn2(vec2(az*60.,2.)), r3=.0035+.010*vn2(vec2(az*22.,8.))*vn2(vec2(az*7.,3.))+.0035*vn2(vec2(az*190.,2.));
    c=mix(c,vec3(1.02,.90,.80)+.5*pow(s,10.),(1.-smoothstep(r1-.001,r1+.001,y))*.55);
    c=mix(c,vec3(.68,.62,.57)+.5*pow(s,10.),(1.-smoothstep(r2-.0008,r2+.0008,y))*.62);
    { float k=(az-.02)*62.; float roof=.0165*step(0.,k)*step(k,9.)+.0052*step(0.,k)*step(k,9.)*smoothstep(.16,.02,abs(fract(k)-.5)*-1.+.5); float tw=min(abs(k),abs(k-9.)); roof=max(roof,(.0235+.010*smoothstep(.42,0.,tw))*step(tw,.42)); c=mix(c,vec3(.80,.70,.62)+.5*pow(s,10.),(1.-smoothstep(roof-.0004,roof+.0004,y))*.62*step(0.,y)*step(-.5,k)*step(k,9.5)); } // the college chapel, a mile off
    c=mix(c,vec3(.30,.28,.255)+.4*pow(s,10.),(1.-smoothstep(r3-.0006,r3+.0006,y))*.72);
    return c; }
  float edgeInt(vec3 a,vec3 b){ float c=clamp(dot(a,b),-.9999,.9999); return acos(c)*inversesqrt(max(1.-c*c,1e-5)); }
  float doorLight(vec3 P,vec3 N){ // exact diffuse light from the open doorway
    if(P.z<${f(DOOR.z)}+.02) return N.z<0.?.9:.5*max(N.y,0.);
    vec3 a=normalize(vec3(${f(DOOR.x0)},0.,${f(DOOR.z)})-P),b=normalize(vec3(${f(DOOR.x1)},0.,${f(DOOR.z)})-P),c=normalize(vec3(${f(DOOR.x1)},${f(DOOR.y1)},${f(DOOR.z)})-P),d=normalize(vec3(${f(DOOR.x0)},${f(DOOR.y1)},${f(DOOR.z)})-P);
    vec3 F=cross(a,b)*edgeInt(a,b)+cross(b,c)*edgeInt(b,c)+cross(c,d)*edgeInt(c,d)+cross(d,a)*edgeInt(d,a);
    return abs(dot(F,N))*step(0.,dot(normalize(vec3(clamp(P.x,-1.,8.),2.,${f(DOOR.z)})-P),N)+.25)/6.28318; }
`;
// Give a standard material the beam, object coordinates and a place to add its own surface.
export function patch(m, { head = '', normal = '', color = '', rough = '', light = '', end = '', sky = false, uniforms = {}, key = '' } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, outdoors);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float wear; varying vec3 vO,vW,vAX,vAZ; varying float vWear;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vWear=wear; vAX=normalMatrix*vec3(1,0,0); vAZ=normalMatrix*vec3(0,0,1);')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw_=instanceMatrix*w_;\n#endif\nvW=(modelMatrix*w_).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uCoc; varying vec3 vO,vW,vAX,vAZ; varying float vWear;\n${sky ? LIGHT : BASE}
      vec3 bumpBy(vec3 n,float h){ vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p),r1=cross(sy,n),r2=cross(n,sx); float d=dot(sx,r1); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)); }\n${head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}\n#ifdef USE_CLEARCOAT\n#endif`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sunMask(vW);'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${light}`).replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${end}\nif(uOpen>.5) gl_FragColor.a=clamp(uCoc.x*(1./max(vViewPosition.z,.004)-uCoc.y),-1.,1.);`);
  };
  m.customProgramCacheKey = () => key + normal + color + rough + light + head + end; return m;
}
const P = (o, p) => patch(new (['clearcoat', 'sheen', 'iridescence'].some(k => k in o) ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(o), p), hex = c => new THREE.Color(c);
const wearHead = 'float smudge(vec3 p){ return fbm2(p.xz*.11+p.y*.07); }';
export const mats = () => {
  const m = {};
  // 2x2 twill carbon: each tow is a rounded strip, so neighbouring tows catch the sun at different moments
  m.carbon = P({ color: 0x0b0b0c, roughness: .34, clearcoat: .55, clearcoatRoughness: .16, specularIntensity: 1 }, {
    head: `vec3 tow; float towW, plyE; `,
    color: `{ vec3 on=abs(normalize(cross(dFdx(vO),dFdy(vO)))); vec2 q=(on.x>.7?vO.zy:vO.xz)/1.7, i=floor(q), f=fract(q)-.5; float o=mod(i.x-i.y+400.,4.); float warp=step(o,1.5); float w=max(fwidth(q.x),fwidth(q.y)); towW=(1.-smoothstep(.35,.9,w))*step(on.x,.7);
        float run=warp>.5?(o+(f.x*0.-f.y)+.5)*.5:((o-2.)+(f.x)+.5)*.5; tow=warp>.5?vec3(f.x*.75,(run-.5)*.42,1.):vec3((run-.5)*.42,f.y*.75,0.);
        float gap=warp>.5?abs(f.x):abs(f.y); diffuseColor.rgb*=mix(1.,(.8+.5*warp)*(1.-.6*smoothstep(.38,.5,gap)),towW); plyE=vWear>.4?1.:0.;
        if(plyE>.5){ float l=step(.5,fract(vO.y*3.3+.15*vn2(vO.xz*2.))); diffuseColor.rgb=mix(vec3(.012),vec3(.034),l); } }`,
    rough: `if(plyE>.5) roughnessFactor=.52; else roughnessFactor+=.10*(fbm2(vO.xz*.09)-.5);`,
    normal: `if(plyE<.5) normal=normalize(normal+(vAX*tow.x+vAZ*tow.y)*mix(.0,.62,towW)*sign(dot(normal,normal)));`,
    light: `if(plyE<.5){ vec3 T=normalize(tow.z>.5?vAZ:vAX), H=normalize(directLight.direction+geometryViewDir); float th=dot(T,H); reflectedLight.directSpecular+=directLight.color*pow(max(1.-th*th,0.),90.)*.034*saturate(dot(geometryNormal,directLight.direction)*4.)*mix(.6,1.,towW); }`, key: 'carbon' });
  const metal = (c, r, o = {}, p = {}) => P({ color: c, metalness: 1, roughness: r, ...o }, p);
  m.bell = metal(0x2b2c30, .30, {}, { head: wearHead, color: `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.61,.59),smoothstep(.45,1.,vWear)*.55);`, rough: `roughnessFactor+=.12*(vn2(vec2(length(vO.xz)*9.,vO.y*9.))-.5);` });
  m.steel = metal(0xb9b7b2, .27); m.dark = metal(0x17171a, .38); m.titan = metal(0x8f8a84, .33);
  m.alu = metal(0xc9c9c8, .34, {}, { normal: `normal=bumpBy(normal,vn2(vec2(vW.x*30.,vW.z*4200.))*3e-6);` });
  m.brass = metal(0xc39a4e, .26); m.magnet = metal(0x8d8f93, .4);
  m.copper = P({ color: 0xd26a35, metalness: 1, roughness: .27, clearcoat: .7, clearcoatRoughness: .12 });
  m.lamination = metal(0x55565a, .5, {}, { normal: `normal=bumpBy(normal,sin(vO.y*22.)*6e-6);` });
  m.black = P({ color: 0x101112, roughness: .58 }); m.rubber = P({ color: 0x141414, roughness: .82 }, { normal: `normal=bumpBy(normal,vn2(vO.xz*2.+vO.y)*5e-5);` });
  m.siliBlack = P({ color: 0x121213, roughness: .46 }); m.siliRed = P({ color: 0x9c130c, roughness: .44 }); m.yellow = P({ color: 0xd99a12, roughness: .42 }); m.white = P({ color: 0xd9d4c8, roughness: .5 });
  m.pcb = P({ color: 0x07120f, roughness: .36, clearcoat: .5, clearcoatRoughness: .25 }, { head: '', color: `{ vec2 q=vO.xz*1.4; float t=step(.5,fract(q.x+floor(q.y)*.37))*step(.72,vn2(floor(q*vec2(2.,.7)))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.06,.05),t); vec2 g=fract(vO.xz*.62)-.5; float via=1.-smoothstep(.06,.09,length(g)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.42,.18),via*step(.5,h21(floor(vO.xz*.62)))); }` });
  m.wrap = P({ color: 0x27323a, roughness: .38, clearcoat: .35, clearcoatRoughness: .3 }, { // heat-shrink over four cells: faint seams and tension
    normal: `normal=bumpBy(normal,(fbm2(vec2(vO.x*.30+vO.y*.3,vO.z*.09))*.00016+vn2(vec2(vO.z*.5,vO.y*.12+vO.x*.1))*.00004)-.00009*exp(-pow((fract(vO.y/6.2)-.5)*7.,2.))*step(.6,abs(normal.x)+.3));` });
  m.red = metal(0x6a0a0b, .36); m.hub = P({ color: 0x4d0604, roughness: .3 }); m.can = metal(0xcfcfcd, .24); m.capRed = P({ color: 0xb51a12, roughness: .3, clearcoat: .6, clearcoatRoughness: .1 }); m.solder = metal(0xc4c4c2, .22); m.boot = P({ color: 0x3b3e42, roughness: .5 }); m.shrink = P({ color: 0x0c0c0d, roughness: .36 }, { normal: `normal=bumpBy(normal,fbm2(vec2(vO.x+vO.z,vO.x-vO.z)*.35)*1.6e-4);` });
  m.sigWhite = P({ color: 0xcfcac0, roughness: .45 }); m.sigGreen = P({ color: 0x0b6a3a, roughness: .45 }); m.sigYellow = P({ color: 0xcf9a10, roughness: .45 });
  m.sleeve = P({ color: 0xb9bab8, roughness: .34, clearcoat: .3, clearcoatRoughness: .3 }, { color: `{ float z=vO.z; float b=step(16.,z)*step(z,20.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.06,.065),b); diffuseColor.rgb*=.86+.2*fbm2(vO.xz*.12); }`, normal: `normal=bumpBy(normal,fbm2(vec2(vO.x*.2+vO.y*.2,vO.z*.06))*.00013);` });
  m.strap = P({ color: 0x2b2b2c, roughness: .93, sheen: .5, sheenRoughness: .6, sheenColor: hex(0x55504a) }, { normal: `normal=bumpBy(normal,sin((vO.z+vO.x+vO.y)*4.6)*sin((vO.z-vO.x-vO.y)*4.6)*9e-5*(1.-smoothstep(.25,.9,fwidth(vO.z*4.6)+fwidth(vO.x*4.6))));` });
  m.tpu = P({ color: 0x1b1c1e, roughness: .66 }, { normal: `normal=bumpBy(normal,sin(vO.y*31.)*1.1e-5);` });
  m.lens = P({ color: 0x040308, roughness: .06, envMapIntensity: .55, clearcoat: .4, clearcoatRoughness: .02, specularColor: hex(0x9a7bff), specularIntensity: .8 });
  // propeller: light passes through (multiply), then what it scatters and reflects is added back
  const amber = 'vec3(1.,.062,.022)';
  m.bladeTint = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, uniforms: { fade: { value: 1 } },
    vertexShader: 'varying vec3 n,v; void main(){ n=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.); v=-p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform float fade; varying vec3 n,v; void main(){ float c=abs(dot(normalize(n),normalize(v))); vec3 t=pow(vec3(.88,.17,.085),vec3(.55/max(c,.22))); gl_FragColor=vec4(mix(vec3(1.),t,fade),1.); }` });
  m.blade = P({ color: 0x2a0301, roughness: .27, transparent: true, side: THREE.DoubleSide, depthWrite: true }, { uniforms: { fade: (m.fade = { value: 1 }) }, head: 'uniform float fade;', end: 'gl_FragColor.rgb*=fade;',
    normal: `normal=bumpBy(normal,vn2(vO.xz*.35)*6e-5);`,
    light: `{ vec3 L=directLight.direction; float b=dot(geometryNormal,L); reflectedLight.directDiffuse+=directLight.color*${amber}*(.034*pow(abs(b),.7)+.12*pow(saturate(dot(-L,geometryViewDir)),5.)); reflectedLight.indirectDiffuse+=${amber}*(.012+.06*vWear); reflectedLight.directDiffuse+=directLight.color*${amber}*vWear*.13; }` });
  m.blade.blending = THREE.CustomBlending; m.blade.blendSrc = THREE.OneFactor; m.blade.blendDst = THREE.OneFactor; m.blade.premultipliedAlpha = true; m.blade.blendSrcAlpha = THREE.ZeroFactor; m.blade.blendDstAlpha = THREE.OneFactor;
  const disc = /* glsl */`uniform float w; varying vec2 q; varying vec3 vW,n,v; const float PI2=6.2831853;
    float cover(){ float r=length(q); if(r>63.6||r<6.) return 0.; float x=(r-7.)/56.5, ch=mix(8.,15.4,smoothstep(0.,.34,x))*(1.-.34*smoothstep(.45,1.,x)); float hw=ch/r*.5, a=atan(q.y,q.x); float k=PI2/2.; a=mod(a+HAND*w*.5+k*.5,k)-k*.5;
      float tot=min(1.,2.*2.*hw/PI2), W=max(w,.001); float c=0.; for(int i=-1;i<=1;i++){ float b=a+float(i)*k; c+=(clamp(b+hw+W*.5,0.,min(2.*hw,W))-clamp(b-hw-W*.5+min(2.*hw,W),0.,min(2.*hw,W)))/W; }
      c=mix(clamp(c,0.,1.),tot,smoothstep(1.6,2.6,w)); return c*smoothstep(63.6,62.6,r)*mix(.12,1.,smoothstep(13.,30.,r))*smoothstep(.12,.34,w); }`;
  const dv = 'varying vec2 q; varying vec3 vW,n,v; void main(){ q=position.xz; vec4 a=modelMatrix*vec4(position,1.); vW=a.xyz; n=normalMatrix*vec3(0,1,0); vec4 p=viewMatrix*a; v=-p.xyz; gl_Position=projectionMatrix*p; }';
  m.veil = { depth: { value: null }, res: { value: new THREE.Vector2() }, pinv: { value: new THREE.Matrix4() } };
  m.disc = [1, -1].map(h => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { w: (m.discW ||= { value: 0 }), ...m.veil, ...outdoors }, vertexShader: dv, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    fragmentShader: `#define HAND ${h}.\n${BASE}\nuniform sampler2D depth; uniform vec2 res; uniform mat4 pinv;\n${disc} void main(){ vec2 u=gl_FragCoord.xy/res; vec4 p=pinv*vec4(0.,0.,texture2D(depth,u).r*2.-1.,1.); float z=-p.z/p.w; if(z<v.z-.0004) discard; float c=cover(), g=max(abs(dot(normalize(n),normalize(v))),.14); c=1.-pow(1.-c,min(.55/g+.45,3.));
      vec3 V=normalize(cameraPosition-vW); float f=pow(max(dot(-V,SUN),0.),4.), r=length(q), s=.9+.1*sin(r*1.9)*sin(r*.7+1.); gl_FragColor=vec4((SUNCOL*sunMask(vW)*vec3(1.,.10,.05)*(.15+.75*f)*(1.+1.2*uOpen)+vec3(.03,.009,.007)*(1.+12.*uOpen))*c*s,c*.44); }` }));
  // ---- scale and bench
  m.enamel = P({ color: 0x103f2f, roughness: .30, clearcoat: .8, clearcoatRoughness: .13 }, { head: wearHead + 'float chip;', color: `{ float n=fbm2(vO.xy*.16+vO.z*.13)*.6+vn2(vO.xy*.9+vO.z*.8)*.4; chip=smoothstep(.815,.85,n*.8+vWear*.25+vn2(vO.xy*1.7+vO.z*1.5)*.05)*smoothstep(.2,.6,vWear); float rubbed=smoothstep(.4,.8,n)*smoothstep(.5,1.,vWear)*.5; diffuseColor.rgb=mix(diffuseColor.rgb*(.8+.5*fbm2(vO.xz*.05+vO.y*.05)),vec3(.36,.30,.20),max(chip,rubbed*.30)); }`,
    rough: `roughnessFactor+=.18*chip+.14*(fbm2(vO.xy*.06+vO.z*.05)-.4);`, normal: `normal=bumpBy(normal,(vn2(vO.xy*.55+vO.z*.5)*.5+vn2(vO.xy*1.4+vO.z*1.3)*.2)*2.2e-5-chip*2.5e-5);` });
  m.pan = metal(0xd3d0ca, .16, {}, { rough: `roughnessFactor+=.05*vn2(vO.xz*.5)+.06*smoothstep(.55,.9,fbm2(vO.xz*.06));`, normal: `{ float r=length(vO.xz); normal=bumpBy(normal,vn2(vec2(r*5.,2.))*2.6e-6+vn2(vec2(r*19.,7.))*1.0e-6); vec2 s=vO.xz*mat2(.8,.6,-.6,.8); normal=bumpBy(normal,-smoothstep(.93,1.,vn2(vec2(s.x*.05,s.y*6.)))*3e-6); }`,
    light: `{ vec3 r=normalize(vAX*vO.x+vAZ*vO.z+1e-5), T=normalize(cross(geometryNormal,r)), H=normalize(directLight.direction+geometryViewDir); float th=dot(T,H); reflectedLight.directSpecular+=directLight.color*vec3(.8,.78,.74)*pow(max(1.-th*th,0.),260.)*.09*step(.5,abs(dot(geometryNormal,normalize(cross(vAZ,vAX))))); }` });
  m.nickel = metal(0xc8c0b2, .2); m.blued = metal(0x161c33, .24);
  m.wood = P({ color: 0xffffff, roughness: .52 }, { head: `float woodH; float woodD;`, color: `{ vec2 p=vW.xz; float id=floor(p.y/.142+.31), e=abs(fract(p.y/.142+.31)-.5)*.142; vec2 g=vec2(p.x*1.3+id*7.3,p.y*15.+id*3.7); float w=fbm2(g*vec2(1.,.6)); float ring=fract(w*5.+p.y*6.+id*.37); ring=smoothstep(0.,.75,ring)*smoothstep(1.,.86,ring);
        float pore=vn2(vec2(p.x*46.,p.y*1500.)), fine=vn2(vec2(p.x*9.,p.y*420.+w*18.)); woodD=smoothstep(.0665,.0705,e); vec3 c=mix(vec3(.135,.066,.030),vec3(.34,.185,.088),.55*ring+.45*fine); c*=.72+.42*h21(vec2(id,3.)); c*=1.-.45*smoothstep(.62,.9,pore);
        float stain=smoothstep(.50,.66,fbm2(p*3.4+2.)); c*=1.-.42*stain; float sc=smoothstep(.965,.99,vn2(vec2(p.x*7.+p.y*3.,p.y*330.-p.x*150.)))*smoothstep(.5,.7,vn2(p*9.)); c=mix(c,vec3(.40,.27,.17),sc*.5);
        diffuseColor.rgb=c*(1.-.9*woodD); woodH=ring*3.2e-5+fine*7e-5-smoothstep(.62,.9,pore)*7e-5-woodD*1.4e-3-sc*6e-5+vn2(p*24.)*1.6e-4; }`,
    rough: `roughnessFactor=mix(.36,.62,vn2(vW.xz*vec2(14.,60.)))+.12*fbm2(vW.xz*5.);`, normal: `if(normal.y>-2.) normal=bumpBy(normal,woodH);` });
  m.laptop = metal(0x9b9da1, .42, {}, { normal: `normal=bumpBy(normal,vn2(vO.xz*4.+vO.y*3.)*2.4e-6);` }); m.key = P({ color: 0x101012, roughness: .55 });
  return m;
};
