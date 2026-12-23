import { ROOM as R, SCREEN, LM_MAX } from './layout.js';
const f = v => v.toFixed(5);
export const LIGHT = `
varying vec3 vP; varying vec3 vN; varying vec2 vL;
uniform sampler2D tNoise, tLight, tLeaf; uniform highp sampler2D tSun; uniform mat4 uSun; uniform vec4 uSunSize; uniform vec3 uMic, uSunD, uSky; uniform float uTime, uProbe, uScr;
#define SUND uSunD
// the lit screen's own light, once the room is dark enough to show it
vec3 screenLight(vec3 p, vec3 n){ vec3 d=vec3(${f(SCREEN.x)},${f(SCREEN.y)},${f(SCREEN.z)})-p; float r=dot(d,d); vec3 e=d*inversesqrt(r); return vec3(.93,.97,1.)*uScr*(max(dot(n,e)+.1,0.)/1.1)*max(e.x,0.)/(r+.07); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// sun visibility: blocker search, then a penumbra as wide as the real sun would make it
float sunAt(vec3 p, vec3 n){
  vec4 q=uSun*vec4(p+n*.0016,1.); vec3 s=q.xyz*.5+.5; if(s.x<.002||s.y<.002||s.x>.998||s.y>.998) return 0.;
  float a=ign(gl_FragCoord.xy)*6.2832, z=s.z-.00012, bl=0., nb=0.; vec2 k=uSunSize.xy;
  for(int i=0;i<12;i++){ float r=sqrt((float(i)+.5)/12.), t=a+float(i)*2.39996; float d=texture2D(tSun,s.xy+vec2(cos(t),sin(t))*r*.026*k).r; if(d<z){bl+=d;nb+=1.;} }
  float v=1.; if(nb>.5){ float w=clamp((s.z-bl/nb)*uSunSize.z*.0066,.0007,.03); v=0.; for(int i=0;i<24;i++){ float r=sqrt((float(i)+.5)/24.), t=a+float(i)*2.39996; v+=step(z-r*w*.006,texture2D(tSun,s.xy+vec2(cos(t),sin(t))*r*w*k).r); } v/=24.; }
  vec2 g=s.xy/k; float l=texture2D(tLeaf,g*.42+vec2(.004*sin(uTime*.7),.003*sin(uTime*.93+1.))).r*texture2D(tLeaf,g.yx*.31+.37+vec2(.005*sin(uTime*.53+2.),.003*sin(uTime*.81))).g;
  return v*l; }
vec3 boxed(vec3 d){ vec3 c=vec3(.0,1.3,-.35), a=(vec3(${f(R.x1)},${f(R.h)},${f(R.z1)})-vP)/d, b=(vec3(${f(R.x0)},0.,${f(R.z0)})-vP)/d; vec3 m=max(a,b); float t=max(.05,min(min(m.x,m.y),m.z)); return normalize(vP+d*t-c); }
float N(vec2 p){ return texture2D(tNoise,p).r; } float G(vec2 p){ return texture2D(tNoise,p).g; }
`;
export const kinds = { // each sets: vec3 col, float rough, float bump(vec2)
  plaster: `float bump(vec2 q){ return N(q*3.1)*.0011+G(q*2.3)*.00022; } void surf(vec2 q,inout vec3 c,inout float r){ c*=.965+.07*N(q*.31)+.02*N(q*2.); }`,
  ceiling: `float bump(vec2 q){ return 0.; } void surf(vec2 q,inout vec3 c,inout float r){}`,
  floor: `float bump(vec2 q){ return N(q*1.7)*.0004; } void surf(vec2 q,inout vec3 c,inout float r){ vec2 w=q+.05*vec2(N(q*.7),N(q.yx*.7+.3)); float a=N(w*vec2(3.2,.9)), b=N(w*vec2(5.7,1.3)+.4), g=G(q*3.); c*=.72+.62*a; c=mix(c,vec3(.36,.4,.34),smoothstep(.55,.8,b)*.45); c*=.92+.16*g; r+=.16*(N(q*.6)-.5)+.06*b; }`,
  oak: `float ring(vec2 q){ float w=N(q*vec2(.55,.045)+.1); return sin((q.x*1.0+w*.34)*150.)*.5+.5; }
    float pore(vec2 q){ return max(smoothstep(.62,.8,N(q*vec2(26.,.62)))*(.35+.65*ring(q)),.6*smoothstep(.6,.78,N(q*vec2(61.,2.3)+.5))*(.3+.7*ring(q))); }
    float bump(vec2 q){ return -.00013*pore(q)+.00009*N(q*vec2(17.,.5)); }
    void surf(vec2 q,inout vec3 c,inout float r){ float st=floor(q.x/.1533+.5); q.y+=st*3.71; q.x+=st*.37; float tone=fract(sin(st*41.3)*91.7); float g=ring(q), n=N(q*vec2(6.,.16)), p=pore(q); c*=.86+.2*tone; c*=mix(vec3(.80,.74,.66),vec3(1.12,1.1,1.05),g*.55+.45*n); c*=1.-.42*p; c*=.95+.1*G(q*vec2(8.,1.)); r+=.1*p+.1*(N(q*1.3)-.5); }`,
  wool: `float bump(vec2 q){ q*=1.; vec2 k=q*410.; float a=sin(k.x+1.5*sin(k.y*.5))*sin(k.y); return a*.00042+.0009*(N(q*21.)-.5)+.0004*G(q*9.); }
    void surf(vec2 q,inout vec3 c,inout float r){ vec2 k=q*410.; float a=sin(k.x+1.5*sin(k.y*.5))*sin(k.y); float f=1.-smoothstep(.0011,.0032,fwidth(q.x)+fwidth(q.y)); c*=.80+.16*a*f+.34*G(q*7.)+.16*(N(q*2.)-.5); c=mix(c,c*1.5+.012,smoothstep(.66,.85,N(q*34.))*.5); }`,
  curtain: `float bump(vec2 q){ return .0002*sin(q.x*1100.)*sin(q.y*1100.)+.0004*N(q*vec2(9.,2.)); } void surf(vec2 q,inout vec3 c,inout float r){ c*=.93+.14*G(q*vec2(9.,3.)); }`,
  vinyl: `float bump(vec2 q){ return .0004*N(q*31.); } void surf(vec2 q,inout vec3 c,inout float r){ r+=.15*(N(q*3.)-.5); }`,
  plain: `float bump(vec2 q){ return .00006*N(q*9.); } void surf(vec2 q,inout vec3 c,inout float r){ r+=.1*(N(q*4.)-.5); }`,
  cloth: `float bump(vec2 q){ return .00025*N(q*vec2(60.,9.))+.00025*N(q*vec2(9.,60.)); } void surf(vec2 q,inout vec3 c,inout float r){ c*=.75+.5*G(q*21.); }`,
  brushed: `float bump(vec2 q){ return .00003*N(q*40.); } void surf(vec2 q,inout vec3 c,inout float r){ r+=.1*(N(q*7.)-.5)+.05*(G(q*31.)-.5); }`,
  crinkle: `float bump(vec2 q){ float a=N(q*41.), b=N(q*67.+.3); return .00022*abs(a-.5)*2.+.00013*abs(b-.5)*2.; } void surf(vec2 q,inout vec3 c,inout float r){ float w=N(q*3.3); c*=.8+.5*G(q*11.); r+=.14*(w-.5); }`,
  turned: `float bump(vec2 q){ return 0.; } void surf(vec2 q,inout vec3 c,inout float r){ float s=smoothstep(.66,.74,N(q*vec2(9.,1.4)+.2)); r+=.12*s+.12*(N(q*13.)-.5); c*=1.-.12*s; }`,
};
// Wires the kinds, baked light, live sun and room reflections into a three.js physical material.
export function patch(m, kind, { swap = false, axis = '', live = false, U, grain = true }) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec3 vN; varying vec2 vL; ${live ? 'varying vec3 vO, vON;' : 'attribute vec2 uv1;'}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); ${live ? 'vO=position; vON=normal; vL=vec2(0.);' : 'vL=uv1;'}`);
    const P = live ? 'vO' : 'vP', Nn = live ? 'vON' : 'vN';
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${LIGHT}\n${live ? 'varying vec3 vO, vON;' : ''}\n${kinds[kind]}
        vec2 plane(vec3 p, vec3 n){ vec3 a=abs(n); ${axis === 'z' ? 'return a.x>a.y&&a.x>a.z? vec2(p.y+.31,p.z): a.y>a.z? vec2(p.x,p.z): p.xy*vec2(1.,.12);' : axis === 'y' ? 'return a.x>a.z? p.zy: p.xy;' : axis === 'x' ? 'return a.y>a.z? p.zx: p.yx;' : 'return a.x>a.y&&a.x>a.z? p.zy: a.y>a.z? p.xz: p.xy;'} }
        vec3 unplane(vec2 g, vec3 n){ vec3 a=abs(n); ${axis === 'z' ? 'return a.x>a.y&&a.x>a.z? vec3(0.,g.x,g.y): a.y>a.z? vec3(g.x,0.,g.y): vec3(g.xy,0.);' : axis === 'y' ? 'return a.x>a.z? vec3(0.,g.y,g.x): vec3(g.xy,0.);' : axis === 'x' ? 'return a.y>a.z? vec3(g.y,0.,g.x): vec3(g.y,g.x,0.);' : 'return a.x>a.y&&a.x>a.z? vec3(0.,g.y,g.x): a.y>a.z? vec3(g.x,0.,g.y): vec3(g.xy,0.);'} }`)
      .replace('#include <envmap_physical_pars_fragment>', T.ShaderChunk.envmap_physical_pars_fragment.replaceAll('envMapRotation * reflectVec', 'boxed(reflectVec)').replaceAll('envMapRotation * worldNormal', 'boxed(worldNormal)'))
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness; vec3 wn=normalize(${Nn}); vec2 sq=plane(${P},wn); surf(sq,diffuseColor.rgb,roughnessFactor); roughnessFactor=clamp(roughnessFactor,.05,1.);`)
      .replace('#include <normal_fragment_maps>', `{ float fw=length(fwidth(${P})), e=max(.0004,fw*.7), k=1.-smoothstep(.0012,.006,fw); if(k>.0){ float h0=bump(sq); vec2 g=vec2(bump(sq+vec2(e,0.))-h0,bump(sq+vec2(0.,e))-h0)/e; vec3 t=unplane(g*k,wn); t-=wn*dot(t,wn); normal=normalize(normal-(viewMatrix*vec4(${live ? 'mat3(uObj)*t' : 't'},0.)).xyz); } }`)
      .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); { float nl=dot(normalize(vN),-SUND); directLight.color*= nl>-.2 || ${kind === 'curtain'} ? sunAt(vP,normalize(vN)):0.; }`))
      .replace('#include <lights_fragment_maps>', live ? `float occ=mix(.42,1.,smoothstep(.0,.075,vP.y-uMic.y)); if(uScr>0.) irradiance+=screenLight(vP,normalize(vN));
${T.ShaderChunk.lights_fragment_maps}
 iblIrradiance*=occ*uSky; radiance*=mix(occ,1.,.3)*uSky;`
        : `vec3 bk=texture2D(tLight,vL).rgb; bk=bk*bk*${f(LM_MAX)}*vec3(1.36,1.32,1.38); ${axis === 'z' ? `if(vP.y>.735){ float d=max(0.,length(vP.xz-uMic.xz)-.049); bk*=1.-.72*exp(-d*d/.00012)-.22*exp(-d/.035); }` : ''} irradiance+=bk*uSky; if(uScr>0.) irradiance+=screenLight(vP,normalize(vN));
${T.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '')}
 { float o=clamp(dot(bk,vec3(.33))/.5,0.,1.); radiance*=mix(o,1.,.12)*uProbe*uSky; }`);
    if (live) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 uObj;');
  }; m.customProgramCacheKey = () => kind + axis + live; return m;
}
import * as T from '../../vendor/three.module.min.js';
