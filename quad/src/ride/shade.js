// Taken from the QBikes chapter and extended with a river, trees, cloth and skin. Where the two overlap they must stay the same: the last frame here is QBikes' first.
// One place, evaluated everywhere. The arcade, the court beyond it and the street are a function of position and direction,
// so the enamel, the chrome, the water and the shadows all agree about where the arches are, even as the bike rolls past them.
import * as THREE from '../../../vendor/three.module.min.js';
export const BAY = 2.566, ARC = { z: -1.9, thick: .55, w: .93, c: .47, spring: 1.72 };
export const LAP = 2 * BAY; // the paving repeats after this far
export const PH = .20; // where the first pier sits along x

const f = (x) => (x < 0 ? `(${x.toFixed(5)})` : x.toFixed(5));
export const shared = {
  uSun: { value: new THREE.Vector3(-.62, .27, -.74).normalize() }, uSunC: { value: new THREE.Vector3(9, 6, 3.4) },
  uHaze: { value: new THREE.Vector3(1.7, 1.25, .86) }, uZen: { value: new THREE.Vector3(.42, .56, .72) }, uFront: { value: new THREE.Vector3(.6, .52, .42) },
  uLamp: { value: 0 }, uDew: { value: 1 }, uTile: { value: null }, uShadow: { value: null }, uSM: { value: new THREE.Matrix4() }, uSR: { value: .002 }, uSB: { value: .002 },
  uFocus: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3(0, 0, -1) }, uMirror: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uBike: { value: 0 }, uClip: { value: 0 },
  uClipY: { value: 0 }, uFar: { value: 1 }, uDry: { value: 1 }, uMask: { value: 0 }, uTime: { value: 0 }, uOdo: { value: 0 },
};
let TAPS = 10; export const setTaps = (n) => { TAPS = n; };

const vertex = /* glsl */`
  varying vec3 vP, vN, vL; varying vec2 vUv2; uniform float uTime;
  void main(){ vec4 l=vec4(position,1.); vec3 n=normal;
    #ifdef LEAF
      l.xyz+=vec3(sin(uTime*1.1+position.x*1.7+position.z),.25*sin(uTime*1.7+position.x*5.),cos(uTime*.9+position.z*1.9+position.x))*uv.x*(1.+.3*sin(uTime*2.3+position.y*3.));
    #endif
    #ifdef USE_INSTANCING
      l=instanceMatrix*l; n=mat3(instanceMatrix)*n;
    #endif
    vL=position; vUv2=uv; vec4 w=modelMatrix*l; vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`;

export const place = /* glsl */`
  precision highp float; precision highp sampler2DShadow;
  #define PI 3.14159265
  uniform vec3 uSun,uSunC,uHaze,uZen,uFront,uFocus,uFwd; uniform float uLamp,uDew,uSR,uSB,uBike,uClip,uClipY,uFar,uDry,uMask,uTime,uOdo,uId; uniform sampler2D uTile,uMirror; uniform sampler2DShadow uShadow; uniform mat4 uSM; uniform vec2 uRes;
  varying vec3 vP,vN,vL; varying vec2 vUv2;
  float sat(float x){return clamp(x,0.,1.);}
  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ return vn(p)*.55+vn(p*2.03+7.1)*.28+vn(p*4.1+3.3)*.17; }
  vec3 bump(vec3 n, vec3 p, float f, float a){ return normalize(n+(vec3(vn(p*f),vn(p*f+19.7),vn(p*f+41.3))-.5)*a); }
  // Signed distance to the nearest arch opening on the arcade face (negative inside).
  float archD(vec2 p){ float x=abs(mod(p.x-${f(PH)},${f(BAY)})-${f(BAY / 2)});
    return p.y<${f(ARC.spring)}?x-${f(ARC.w)}:length(vec2(x+${f(ARC.c)},p.y-${f(ARC.spring)}))-${f(ARC.w + ARC.c)}; }
  float ridge(float a){ // the chapel across the court: long roof, pinnacles, corner turrets
    float x=a*7.5+3.4, h=0.;
    if(x>0.&&x<9.){ h=1.55; float k=abs(fract(x)-.5); h+=.42*smoothstep(.10,.0,.5-k)*(1.-.0*k); h+=.05*step(.5,fract(x*6.)); }
    float t0=abs(x-.0), t1=abs(x-9.); float t=min(t0,t1); if(t<.24) h=max(h,2.25+.55*smoothstep(.24,.0,t));
    h=max(h,.40+.22*vn(vec3(a*9.,3.,1.))+.12*vn(vec3(a*31.,1.,1.))); return h*.105; }
  vec3 court(vec3 R, float b){ // what is on the far side of the arches
    vec3 r=normalize(R); float s=max(dot(r,uSun),0.), e=r.y;
    vec3 c=mix(uHaze,uZen,pow(sat(e*1.25+.03),.62));
    c+=uSunC*(.030*pow(s,5.)+.10*pow(s,38.)+.35*pow(s,420.));
    float a=r.x/max(-r.z,.12), up=e/max(-r.z,.12), w=.004+b;
    float m=smoothstep(w,-w,up-ridge(a)); c=mix(c,mix(uHaze*.44,uZen*.42,.45)+uSunC*.012*pow(s,3.),m*.72);
    float l=smoothstep(.02+b,-.03-b,e); c=mix(c,vec3(.20,.27,.13)*(uHaze*.42+uZen*.35)+uHaze*.09,l*.8);
    vec2 wq=vec2(a*58.,up*64.); vec2 wf=abs(fract(wq)-.5); float lit=step(.80,h21(floor(wq)+7.))*step(floor(wq.y),6.)*step(.0,wq.y); c+=uLamp*lit*vec3(3.6,1.75,.55)*smoothstep(.28+b*20.,.16-b*2.,max(wf.x*1.25,wf.y*.8))*step(up,ridge(a));
    return c; }
  float arches(vec3 P, vec3 D, float blur, float soft){ // visibility through the arcade along D
    if(D.z>-.02) return P.z<${f(ARC.z)}?1.:.0; float t=max((${f(ARC.z)}-P.z)/D.z,0.), t2=(${f(ARC.z - ARC.thick)}-P.z)/D.z; vec2 a=P.xy+D.xy*t, b=P.xy+D.xy*t2;
    float s=.006+blur*t+soft, s2=.012+blur*t2+soft; float v=smoothstep(s2,-s2,archD(b)); if(P.z>${f(ARC.z + .02)}) v*=smoothstep(s,-s,archD(a)); return v; }
  float sunIn(vec3 P){ return arches(P,uSun,.014,0.); }
  vec3 ground(vec3 h, float soft){ return vec3(.17,.155,.14)*(uZen*.55+uFront*.4)+uSunC*vec3(.17,.15,.13)*max(uSun.y,0.)*arches(vec3(h.x,0.,h.z),uSun,.014,min(soft,1.2))+uHaze*.05*exp(-abs(h.z+1.6)); }
  vec3 env(vec3 P, vec3 R, float b){
    vec3 c; float t; vec3 h;
    if(R.z<0.){ t=(${f(ARC.z)}-P.z)/min(R.z,-.015); t=max(t,0.); h=P+R*t; float s=.008+b*t*.8; float d=archD(h.xy);
      vec3 stone=vec3(.50,.43,.335)*(uFront*.55+uZen*.30)*(.7+.5*sat(h.y*.22)); stone+=vec3(.5,.42,.32)*uHaze*.20*smoothstep(.16+s,.0,abs(d+.02)); // the splayed reveal catches the court
      stone*=.86+.28*vn(vec3(h.xy*vec2(3.,5.),1.));
      float slit=1.-smoothstep(5.2,6.6,h.y); vec3 o=court(R,b);
      float open=smoothstep(s,-s,d+.03); // depth of the wall narrows a slanting view
      vec3 h2=P+R*((${f(ARC.z - ARC.thick)}-P.z)/min(R.z,-.015)); open*=smoothstep(s,-s,archD(h2.xy));
      c=mix(mix(uZen*1.1,stone,slit),o,open);
    } else { t=(6.5-P.z)/max(R.z,.015); h=P+R*t; float s=.05+b*t; // the street side: a pale college front catching the first sun, and the sky over it
      vec2 q=vec2(abs(mod(h.x,1.9)-.95),abs(mod(h.y-.4,2.5)-1.25)); float win=smoothstep(s,-s,max(q.x-.36,q.y-.72));
      float id=h21(floor(vec2(h.x/1.9,(h.y-.4)/2.5))); vec3 wall=uFront*(.9+.25*smoothstep(1.,7.,h.y));
      wall=mix(wall,uZen*.10+uLamp*step(.55,id)*vec3(1.7,.92,.36),win*.85);
      vec3 sky=mix(uHaze*.55+uZen*.5,uZen,sat(R.y*1.1)); c=mix(sky,wall,smoothstep(s,-s,h.y-7.2)); }
    float s=.02+b*t; float lo=.05+b*1.6; if(R.y<lo){ vec3 g=P+R*(P.y/max(-R.y,.004+b*.25)); c=mix(c,ground(g,b*length(g-P)*1.4),(1.-smoothstep(-s,s,h.y))*(1.-smoothstep(b*-.4,lo,R.y))); }
    return c; }
  vec3 irr(vec3 P, vec3 N){ // soft light from the same place
    float back=exp(-max(P.z-${f(ARC.z)},0.)*.22);
    vec3 e=uZen*.62*sat(.5+.5*N.y)+uFront*.62*pow(sat(.5+.5*N.z),1.4);
    e+=uHaze*.42*back*pow(sat(.5-.5*N.z),1.3)*(.6+.4*smoothstep(.35,-.35,archD(P.xy+vec2(0.,.2))));
    e+=(vec3(.16,.14,.12)*(uZen*.5+uFront*.4)+uSunC*.020*mix(.35,1.,sunIn(vec3(P.x,0.02,P.z))))*sat(.5-.5*N.y); return e; }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float shade(vec3 P, vec3 N){ vec4 c=uSM*vec4(P+N*uSB,1.); vec3 q=c.xyz*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.;
    float a=(ign(gl_FragCoord.xy)*.6+uFocus.z)*6.2831, v=0.; for(int i=0;i<TAPS;i++){ float k=sqrt((float(i)+.5)/float(TAPS)), t=float(i)*2.39996+a; v+=texture(uShadow,vec3(q.xy+vec2(cos(t),sin(t))*k*uSR,q.z-.0006)); }
    vec2 e=smoothstep(.5,.44,abs(q.xy-.5)); return mix(1.,v/float(TAPS),e.x*e.y); }
  float ggx(float nh, float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
  vec4 finish(vec3 c){ float z=max(dot(vP-cameraPosition,uFwd),.01); float mist=1.-exp(-max(z-1.2,0.)*.045); c=mix(c,uHaze*.55+uZen*.15,mist*.42);
    if(uFar>0.){ vec3 d=vP-cameraPosition; float L=length(d); d/=L; c=mix(c,uHaze*.60+uZen*.20+uSunC*.055*pow(max(dot(d,uSun),0.),7.),(1.-exp(-max(L-10.,0.)*.0135))*uFar); }
    return vec4(min(c,vec3(50.)),uMask>.5?uId:clamp(uFocus.x*(1./z-uFocus.y),-1.,1.)); }
  float sunAt(vec3 P){ if(P.z<${f(ARC.z - ARC.thick)}) return 1.; float t=(${f(ARC.z)}-P.z)/uSun.z; return max(sunIn(P),smoothstep(9.6,10.6,P.y+uSun.y*t)); }
  mat3 frameUv(vec3 N, vec3 P, vec2 uv){ vec3 a=dFdx(P), b=dFdy(P); vec2 s=dFdx(uv), t=dFdy(uv); vec3 T=(a*t.y-b*s.y), B=(-a*t.x+b*s.x); float d=s.x*t.y-s.y*t.x; T*=sign(d); B*=sign(d); T-=N*dot(N,T); B-=N*dot(N,B);
    return mat3(T/max(length(T),1e-12),B/max(length(B),1e-12),N); }
`;

// Everything solid on the bike and the ground it stands on.
const body = /* glsl */`
  uniform vec3 albedo, coat3; uniform float metal, rough, coat, grain, dewK, aoK; uniform vec4 lines; uniform sampler2D map; uniform float uOn;
  void main(){
    if(uClip>.5&&vP.y<uClipY+.001) discard;
    vec3 Ng=normalize(vN), V=normalize(cameraPosition-vP); if(!gl_FrontFacing) Ng=-Ng; vec3 N=Ng, Nc; vec3 a=albedo; float r=rough, m=metal, ct=coat, ao=aoK; vec3 emit=vec3(0);
    float cr=.012; vec2 aniso=vec2(1.); vec3 extra=vec3(0); float tinyK=0.;
    vec2 uvw=vUv2;
    #ifdef PLANAR
      uvw=abs(normalize(vN).z)>.45?vL.xy:vec2(vL.x+9.,vL.z);
    #endif
    #ifdef ENAMEL
      float w=fbm(vL*21.); a*=.88+.24*w; N=bump(N,vL,55.,.012); N=bump(N,vL,340.,.004);
      float ln=0.; float fw=fwidth(uvw.x)*.7+.00003;
      ln=max(ln,smoothstep(fw,-fw,abs(abs(uvw.x-lines.x)-lines.y)-lines.z))*lines.w; ln*=.86+.14*smoothstep(.25,.4,vn(vL*900.));
      #ifdef DECAL
        ln=max(ln,texture2D(map,vL.xy*1.4+vec2(.14,.5)).r*step(.5,Ng.z));
      #endif
      float chip=smoothstep(.815,.825,vn(vL*210.)*.6+vn(vL*47.+5.)*.42)*step(.5,grain); // stone chips down to primer and steel
      a=mix(a,vec3(.60,.40,.13),ln); a=mix(a,vec3(.10,.085,.075),chip);
      m=ln*.75; r=mix(r,.36,ln); ct*=1.-chip*.8;
    #endif
    #ifdef CHROME
      N=bump(N,vL,70.,.010); float pit=smoothstep(.74,.84,vn(vL*900.))*smoothstep(.52,.72,fbm(vL*26.))*step(.5,grain); r+=pit*.35*grain; a=mix(a,vec3(.42,.27,.15),pit*.6*grain);
    #endif
    #ifdef BRUSH
      float g1=vn(vec3(length(vL.xy)*9000.,atan(vL.y,vL.x)*9.,vL.z*2500.))-.5; N=normalize(N+Ng.yzx*g1*.012*grain); N=bump(N,vL,1100.,.012*grain); float scr=smoothstep(.76,.8,vn(vL*vec3(300.,4000.,300.))); r+=.10*fbm(vL*500.)+scr*.0; a*=.93+.1*fbm(vL*700.);
    #endif
    #ifdef PAINT
      N=bump(N,vL,5200.,.05*grain); N=bump(N,vL,190.,.012); a*=.9+.2*fbm(vL*300.);
    #endif
    #ifdef PRINT
      float side_=step(abs(normalize(vN).y),.6); float ly=mix((vL.x+vL.y)*.7071,vL.z,side_); float lf=fwidth(ly)/.00028; float rid=sin(ly*6.2832/.00028+.8*vn(vL*60.)); vec3 lx=mix(normalize(vec3(-.7,0.,.7)),vec3(0.,1.,0.),side_); N=normalize(N+lx*rid*.085*smoothstep(.75,.2,lf)); r+=.10*(vn(vec3(ly*1400.,vUv2.x*30.,2.))-.5)*side_+.04; a*=.85+.3*vn(vec3(ly*900.,1.,3.));
    #endif
    #ifdef BAR
      float bg=vn(vec3(vUv2.x*7000.,vUv2.y*90.,abs(Ng.y)*9.))-.5, bh=vn(vec3(vUv2.x*2100.,vUv2.y*40.,4.))-.5; N=normalize(N+normalize(cross(Ng,abs(Ng.y)>.6?vec3(1.,0.,0.):vec3(0.,1.,0.)))*(bg*.05+bh*.02)*smoothstep(1.2,.2,fwidth(vUv2.x)*3500.)); r+=.08*bg; tinyK=.13; a*=.95+.10*fbm(vL*90.);
    #endif
    #ifdef BRAID
      float bu=vUv2.x/(6.2832*.0033)*8., bv=vUv2.y/.0052; float s1=fract(bu*.5+bv)-.5, s2=fract(bu*.5-bv)-.5; float over=step(.5,fract((floor(bu*.5+bv)+floor(bu*.5-bv))*.5)+.01); float sx=mix(s1,s2,over); vec3 bT=normalize(cross(Ng,vec3(.31,.52,.79))); mat3 BF=frameUv(Ng,vP,vUv2);
      float bfade=smoothstep(.6,.15,fwidth(bv)); float strand=sin(sx*6.2832*3.)*.35; N=normalize(N+(BF[0]*mix(1.,1.,over)+BF[1]*mix(1.,-1.,over)*.7)*(sx*1.5+strand)*bfade*.8); ao*=mix(.62,mix(.28,1.,smoothstep(.5,.30,abs(sx))),bfade); a*=mix(.8,.75+.35*vn(vec3(floor(bu*.5+bv)*7.,floor(bu*.5-bv)*3.,1.)),bfade); r+=.05;
    #endif
    #ifdef RUBBER
      float x=vUv2.x, sg=vUv2.y; // x: across the tyre from the bead, sg: around
      float tread=smoothstep(lines.x,lines.x+.0009,x)*smoothstep(lines.y,lines.y-.0009,x); float mid=.5*(lines.x+lines.y), q=abs(x-mid);
      float rib=smoothstep(.0002,.0006,abs(mod(q+.0010,.0040)-.0020)); float bl=smoothstep(.0003,.0008,abs(mod(sg+q*.8,.0075)-.00375)); float hgt=mix(1.,rib*mix(bl,1.,step(q,.004)),tread);
      a=mix(vec3(.30,.215,.125)*(.75+.4*vn(vec3(sg*900.,x*2400.,1.))),vec3(.022,.021,.020),tread); ao*=mix(1.,.32+.68*hgt,tread); r=mix(.62,.52,tread);
      N=bump(N,vL,1900.,.16); a=mix(a,vec3(.12,.105,.09),.25*fbm(vL*60.)*tread);
    #endif
    #ifdef LEATHER
      float cr1=vn(vL*760.)*.6+vn(vL*1500.)*.4; N=bump(N,vL,900.,.14); a*=.62+.6*fbm(vL*34.); a=mix(a,a*.45,smoothstep(.62,.8,cr1)*.6); ct*=.5+.5*fbm(vL*50.); cr=.16;
    #endif
    #ifdef WICKER
      a*=.55+.75*vn(vL*vec3(160.,90.,160.)); N=bump(N,vL,900.,.35);
    #endif
    #ifdef STONE
      vec3 q=vL; float row=floor(q.y/.315), j=0.; vec2 bq=vec2(q.x+q.z+mod(row,2.)*.31+.1*h21(vec2(row,3.)),q.y); vec2 bf=vec2(mod(bq.x,.62),mod(bq.y,.315)); vec2 be=min(bf,vec2(.62,.315)-bf); float jd=min(be.x,be.y);
      j=smoothstep(.0055,.002,jd)*uOn; float id=h21(vec2(floor(bq.x/.62),row)+floor(vP.x)*0.); float n1=fbm(q*4.), n2=fbm(q*26.), n3=fbm(q*160.);
      a*=(.80+.34*id*uOn+.10*(1.-uOn))*(.62+.55*n1)*(.90+.18*n2)*(.93+.12*n3); a=mix(a,a*vec3(.52,.50,.46),j); a*=mix(.55,1.,smoothstep(0.,.75,vP.y+.25*n1)); a=mix(a,a*vec3(.62,.70,.50),smoothstep(.55,.8,n1)*smoothstep(1.0,.1,vP.y)*.7);
      N=bump(N,q,24.,.20); N=bump(N,q,150.,.30*grain); N=bump(N,q,620.,.30*grain); float wet=sat(dewK)*smoothstep(.45,.85,N.y*.75+n1*.25); a*=mix(1.,.55,wet); r=mix(r,.22,wet); ct=wet*.9; cr=.10; ao*=mix(1.,.80,smoothstep(.75,.15,n3)*grain);
    #endif
    #ifdef CLOTH
      vec3 q=vL; vec2 wv=vL.xy*vec2(1.,1.)+vL.z*vec2(.7,.3);
      #ifdef LIMB
        q=vec3(cos(vUv2.x*14.)*.07,sin(vUv2.x*14.)*.07,vUv2.y)+lines.y*3.; wv=vUv2;
      #endif
      float lf=fwidth(wv.x)+fwidth(wv.y), fine=smoothstep(.0007,.0002,lf); float f1=fbm(q*vec3(13.,8.,13.)+lines.y), f2=fbm(q*vec3(34.,22.,34.)+3.);
      N=normalize(N+(vec3(vn(q*vec3(15.,9.,15.)),vn(q*vec3(15.,9.,15.)+19.7),vn(q*vec3(15.,9.,15.)+41.3))-.5)*.42*lines.z+(vec3(vn(q*41.),vn(q*41.+9.),vn(q*41.+4.))-.5)*.20*lines.z);
      float tw=sin((wv.x+wv.y)*lines.x)*.5+.5; a*=mix(1.,.72+.5*tw,fine)*(.80+.40*f1)*(.9+.2*f2); N=bump(N,q,900.,.18*fine); ao*=.72+.42*f1;
      float nvc=1.-max(dot(N,V),0.); emit+=a*(uSunC*sunIn(vP)*shade(vP,Ng)*(.045*pow(nvc,2.5)+.10*pow(nvc,3.)*pow(sat(dot(-V,uSun)),2.))+irr(vP,-V)*.22*pow(nvc,3.));
    #endif
    #ifdef SKIN
      N=bump(N,vL,120.,.05); a*=.88+.24*fbm(vL*70.); { float w=dot(N,uSun); emit+=a*vec3(1.,.42,.26)*uSunC*sunIn(vP)*shade(vP,Ng)*.11*sat(w+.35)*sat(.6-w); }
    #endif
    #ifdef WOOD
      { float g=fbm(vec3(vL.x*2.2,vL.y*34.,vL.z*34.)); float pl=smoothstep(.0,.03,abs(fract(vL.z*7.)-.5)-.47); a*=(.55+.8*g)*(1.-.75*pl); N=bump(N,vec3(vL.x*.2,vL.yz),60.,.05); }
    #endif
    #ifdef PHONE
      N=bump(N,vL,900.,.01);
    #endif
    #ifdef BOARD
      a=mix(a,vec3(.45,.36,.16),smoothstep(.6,.62,vn(vL*vec3(1400.,500.,1.)))*.5);
    #endif
    Nc=normalize(mix(Ng,N,.8)); vec3 Nr=N;
    float vis=1.; float ndl=dot(N,uSun);
    vis=sunIn(vP)*shade(vP,Ng);
    // ---- water on the surface
    float dm=0., dsh=1.;  vec3 Nd=N; vec2 dn=vec2(0);
    #if defined(ENAMEL) || defined(CHROME) || defined(PAINT) || defined(BRUSH)
    if(dewK>0.&&uDew>.001){
      float amt=uDew;
      #ifdef PRINT
        amt*=.62;
      #endif
      mat3 F=frameUv(Ng,vP,uvw); vec2 tu=uvw/.072*dewK; float lod=max(length(dFdx(tu)),length(dFdy(tu)))*1024.; vec4 d=texture2D(uTile,tu);
      float thr=.75*(1.-d.a), g=smoothstep(thr,thr+.30,amt*1.05)*step(.002,d.b), e=1.-d.b; float ew=fwidth(d.b)*.8+.02; dm=smoothstep(ew,-ew,e-g*.97)*step(.01,g); dn=(d.rg*2.-1.)/max(g,.25);
      float fade=smoothstep(15.,6.,lod); // too small to see: becomes a bloom on the paint
      vec2 L2=vec2(dot(uSun,F[0]),dot(uSun,F[1]));
      float sh=texture2D(uTile,tu+normalize(L2+1e-4)*.0075).b; dsh=1.-.55*smoothstep(.0,.35,sh)*uDew*(1.-dm)*fade;
      vec2 nn=dn*.86; Nd=normalize(F[0]*nn.x+F[1]*nn.y+Ng*sqrt(max(1.-dot(nn,nn),.04))); dm*=fade;
      cr+=.16*uDew*(1.-fade)+.03*uDew*(1.-dm); a=mix(a,a*.8+vec3(.020,.022,.022),.5*uDew*(1.-dm)*step(m,.5));
      float glow=pow(sat(.5-.62*dot(dn,normalize(L2+1e-4))),3.); extra=(mix(a,vec3(dot(a,vec3(.333))),.35)*(1.-m*.6)+.004)*uSunC*vis*glow*.42*dm*max(dot(Ng,uSun)+.35,0.)+a*irr(vP,Ng)*dm*.8*sat(.5-.6*dot(dn,vec2(0.,1.)))+(uHaze*.5+uFront)*.085*dm*pow(sat(.5-.60*dot(Nd-Ng,vec3(0.,1.2,0.))),2.5)*(1.-m); dsh*=1.-.45*dm*sat(dot(Nd-Ng,vec3(0.,1.4,0.)));
    }
    #endif
    float tiny=min(length(fwidth(vN))*.45,.35); float al=max(r*r,.0015)+tiny*.25;
    float nv=max(dot(N,V),.03); vec3 F0=mix(vec3(.04),a,m), Fr=F0+(max(vec3(1.-r),F0)-F0)*pow(1.-nv,5.);
    vec3 R=reflect(-V,Nr), H=normalize(uSun+V); vec3 I=irr(vP,N)*ao; float so=sat(ao*1.15);
    vec3 dif=a*(1.-m)*(I+uSunC*max(ndl,0.)*vis*dsh/PI*1.35);
    vec3 spc=vec3(0); if(m>.02||ct<.02||r<.5) spc=Fr*(env(vP,R,max(r*r*.9,tiny)+tinyK)*so+uSunC*min(ggx(max(dot(N,H),0.),al)*max(ndl,0.)*.22,24.)*vis);
    vec3 c=dif*mix(1.,.72,dm)+spc*(1.-dm*.6);
    if(ct>0.){ vec3 M=normalize(mix(Nc,Nd,dm)); float cv=max(dot(M,V),.02), Fc=min((.042+.958*pow(1.-cv,5.))*ct*mix(1.,2.4,dm),1.); float ca=mix(max(cr*cr*2.5,.0007),.0011,dm)+tiny*.12;
      vec3 Rc=reflect(-V,M); c=c*(1.-Fc)+Fc*(env(vP,Rc,mix(cr,.02,dm)+tiny)*so+uSunC*min(ggx(max(dot(M,H),0.),ca)*max(dot(M,uSun),0.)*.25,160.)*vis); }
    c+=extra;
    #ifdef SCREEN
      vec4 sc=texture2D(map,vUv2); c=sc.rgb*sc.rgb*uOn+c*.55;
    #endif
    gl_FragColor=finish(c+emit);
  }`;

const floorF = /* glsl */`
  void main(){
    vec3 V=normalize(cameraPosition-vP); vec2 p=vP.xz; p.x=mod(p.x+${f(LAP / 2)},${f(LAP)})-${f(LAP / 2)}; float row=floor(p.y/.58+.2), ww=.62+.34*h21(vec2(row,8.)); vec2 q=vec2(p.x+h21(vec2(row,2.))*2.,p.y+.116); vec2 cell=vec2(floor(q.x/ww),row), l=vec2(mod(q.x,ww),mod(q.y,.58));
    vec2 e=min(l,vec2(ww,.58)-l); float wob=(vn(vec3(p*22.,1.))-.5)*.010; float jd=min(e.x,e.y)+wob; float id=h21(cell+3.);
    float n1=fbm(vec3(p*1.7,2.)), n2=fbm(vec3(p*13.,5.)), n3=fbm(vec3(p*85.,9.)); float jw=(fwidth(p.x)+fwidth(p.y))*.8*uFar; if(jw>.4) jw=0.; float j=smoothstep(.011+jw,.004-jw*.6,jd)*min(1.,.012/(.012+jw)), sl=smoothstep(.05,.006,jd);
    vec3 a=mix(vec3(.24,.205,.165),vec3(.17,.165,.158),id)*(.6+.55*n2)*(.8+.3*n3); a=mix(a,vec3(.035,.032,.028),j);
    float puddle=smoothstep(.47,.60,n1+sl*.13-.05*id), wet=mix(.55,1.,puddle);
    vec2 tl=(vec2(h21(cell+11.),h21(cell+17.))-.5)*.010; vec2 gr=vec2(vn(vec3(p*60.,1.)),vn(vec3(p*60.,7.)))-.5, g2=vec2(vn(vec3(p*9.,1.)),vn(vec3(p*9.,7.)))-.5;
    vec2 nx=(tl+gr*.10+g2*.03)*(1.-puddle*.96)+g2*.004*puddle; vec3 N=normalize(vec3(nx.x,1.,nx.y));
    a*=mix(1.,.42,wet); float bx=vP.x-uBike;
    // contact: tyres, and the soft shade under the frame
    float sh=1.-.80*exp(-pow(length(vec2(bx*.55,vP.z)*vec2(1.,1.))/.045,2.))-.80*exp(-pow(length(vec2((bx-1.085)*.55,vP.z))/.045,2.)); float und=1.-.42*exp(-vP.z*vP.z/.05)*smoothstep(-.55,.1,bx)*smoothstep(1.65,1.0,bx); float ao=max(sh,.06)*und*mix(1.,.5,j);
    float vis=sunIn(vP)*shade(vP,vec3(0,1,0)); vec3 c=a*(irr(vP,N)*ao+uSunC*max(dot(N,uSun),0.)*vis*.43);
    vec2 s=gl_FragCoord.xy/uRes; s.y=1.-s.y; float dist=length(cameraPosition-vP); vec2 off=nx*vec2(.55,1.4)*min(1.,.9/dist+.25); float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);
    vec3 rf=vec3(0.); if(uDry>.0){ rf=env(vP,reflect(-V,N),mix(.14,.03,puddle)); const vec3 Y=vec3(.2126,.7152,.0722); rf=mix(rf,uHaze*dot(rf,Y)/dot(uHaze,Y),.9*smoothstep(2.5,9.,dist)); } if(uDry<1.){ vec3 rm=vec3(0.); float rad=mix(.020,.0012,puddle), ro=ign(gl_FragCoord.xy)*6.28+uFocus.z*6.28; for(int i=0;i<8;i++){ float k=sqrt((float(i)+.5)/8.), t=float(i)*2.39996+ro; rm+=min(textureLod(uMirror,s+off+vec2(cos(t),sin(t)*2.2)*k*rad,mix(2.,.0,puddle)).rgb,vec3(8.)); } rf=mix(rm/8.,rf,uDry); } c=c*(1.-F)+rf*F*mix(.75,1.,puddle)*mix(1.,.3,j)*mix(.5,1.,ao);
    vec3 H=normalize(uSun+V); c+=uSunC*F*min(ggx(max(dot(N,H),0.),mix(.16,.035,puddle))*max(uSun.y,0.)*.30,14.)*vis*(1.-j);
    gl_FragColor=finish(c);
  }`;

// A hanging drop is a small thick lens: bend the ray in, cross, bend it out, then look at the same street upside down.
const dropF = /* glsl */`
  uniform vec3 uC; uniform float uRad;
  void main(){ if(uClip>.5) discard; vec3 N=normalize(vN), V=normalize(cameraPosition-vP); vec3 T=refract(-V,N,1./1.333); vec3 q=vP-uC; float b=dot(q,T), d=max(-2.*b,0.); vec3 P2=vP+T*d; vec3 N2=normalize(P2-uC); vec3 O=refract(T,-N2,1.333); if(dot(O,O)<.1) O=reflect(T,-N2);
    float F=.02+.98*pow(1.-max(dot(N,V),0.),5.); float vis=sunIn(vP); vec3 c=env(P2,O,.0015)*.97; c+=uSunC*vis*(6.*pow(max(dot(O,uSun),0.),900.)+.25*pow(max(dot(O,uSun),0.),40.));
    float rim=max(dot(N,V),0.); c*=mix(.28,1.,smoothstep(.05,.55,rim)); vec3 R=reflect(-V,N), H=normalize(uSun+V); c=c*(1.-F)+F*env(vP,R,.002)+uSunC*vis*min(.02*ggx(max(dot(N,H),0.),.0012),30.);
    gl_FragColor=finish(c); }`;
const backF = /* glsl */`void main(){ vec3 r=normalize(vP-cameraPosition); gl_FragColor=finish(court(r,.0)); }`;

// Everything the ride adds. Same light, same haze.
const skyF = /* glsl */`void main(){ vec3 r=normalize(vP-cameraPosition); float s=max(dot(r,uSun),0.), az=atan(r.x,-r.z), e=r.y; vec3 c=court(r,.0);
  vec3 o=mix(uHaze,uZen,pow(sat(e*1.25+.03),.62))+uSunC*(.030*pow(s,5.)+.10*pow(s,38.)); float h=.050+.075*vn(vec3(az*7.,3.,1.))+.030*vn(vec3(az*29.,1.,5.))+.010*vn(vec3(az*120.,e*60.,2.)); vec3 g=mix(uHaze*.50,uZen*.40,.35)+vec3(.02,.035,.0); o=mix(o,g,smoothstep(h+.012,h-.012,e)*.62); o=mix(o,uHaze*.55+uZen*.12,smoothstep(.03,-.02,e)*.6);
  c=mix(c,o,smoothstep(-.42,-.20,r.z)); float st=fbm(vec3(az*2.2+e*3.,e*22.,1.)); c*=1.+.16*(st-.5)*smoothstep(.10,.22,e)*uFar;
  float z=r.z<-.2?min((16.+cameraPosition.z)/max(-r.z,.2)*max(dot(r,uFwd),.05),60.):40.; float mist=1.-exp(-max(z-1.2,0.)*.045); c=mix(c,uHaze*.55+uZen*.15,mist*.42);
  c+=uSunC*7.*smoothstep(.99985,.99994,s);
  vec3 high=mix(vec3(1.00,.83,.72),vec3(.235,.375,.56),smoothstep(.0,1.,e));
  c=mix(c,high,smoothstep(.10,.26,e));
  gl_FragColor=vec4(min(c,vec3(50.)),uMask>.5?0.:clamp(uFocus.x*(1./60.-uFocus.y),-1.,1.)); }`;
const waterF = /* glsl */`void main(){ if(uClip>.5) discard; vec3 V=cameraPosition-vP; float L=length(V); V/=L; vec2 p=vec2(vP.x+uOdo,vP.z); float t=uTime;
  vec2 g=(vec2(vn(vec3(p*vec2(.7,1.5),t*.30)),vn(vec3(p*vec2(.7,1.5)+17.,t*.30)))-.5)*.055+(vec2(vn(vec3(p*vec2(2.6,5.2)+5.,t*.62)),vn(vec3(p*vec2(2.6,5.2)+31.,t*.62)))-.5)*.050+(vec2(vn(vec3(p*vec2(9.,17.),t*1.1)),vn(vec3(p*vec2(9.,17.)+8.,t*1.1)))-.5)*.030*smoothstep(14.,3.,L);
  float calm_=smoothstep(.35,.7,vn(vec3(p*vec2(.10,.35),3.))); g*=mix(.45,1.15,calm_); vec3 N=normalize(vec3(g.x,1.,g.y)); float F=.02+.98*pow(1.-max(dot(N,V),0.),5.); F=clamp(F*1.45+.14,0.,1.);
  vec2 s=gl_FragCoord.xy/uRes; s.y=1.-s.y; vec2 o=vec2(g.x*.55,g.y*2.4)*min(1.,2.2/L+.28); vec3 rf=vec3(0.); for(int i=0;i<4;i++) rf+=min(textureLod(uMirror,clamp(s+o*(1.+float(i)*.22),.002,.998),.6+float(i)*.35).rgb,vec3(9.)); rf*=.25;
  vec3 b=vec3(.050,.058,.026)*(uZen*.55+uFront*.5+uHaze*.12); b=mix(b,b*vec3(1.25,1.1,.7),vn(vec3(p*.6,1.))); vec3 c=mix(b,rf*vec3(.96,.96,.92),F);
  float lf=smoothstep(.86,.89,vn(vec3(p*vec2(15.,24.),1.)))*step(.66,vn(vec3(p*.5,7.))); c=mix(c,vec3(.30,.20,.06)*(uFront+uZen*.4),lf*.7); gl_FragColor=finish(c); }`;
const grassF = /* glsl */`void main(){ if(uClip>.5&&vP.y<uClipY+.001) discard; vec3 p=vec3(vP.x+uOdo,vP.yz); float n=fbm(p*vec3(.5,1.,.5)), m=vn(p*vec3(38.,20.,14.)); vec3 a=mix(vec3(.085,.115,.030),vec3(.20,.20,.07),n)*(.6+.8*m); gl_FragColor=finish(a*(irr(vec3(vP.xy,1.),vec3(0.,1.,0.))*1.5+uSunC*uSun.y*sunAt(vP)*.5)); }`;
const lawnF = /* glsl */`void main(){ if(uClip>.5) discard; vec3 r=normalize(vP-cameraPosition); vec3 c=court(r,.0); if(uFar>0.){ vec3 p=vec3(vP.x+uOdo,vP.yz); float n=fbm(p*vec3(.35,1.,.6)), m=vn(p*vec3(26.,1.,12.)), mow=smoothstep(-.12,.12,sin(p.x*2.45+p.z*.0)); vec3 a=mix(vec3(.050,.074,.024),vec3(.092,.108,.044),n)*(.72+.5*m)*(.88+.2*mow); float sh=smoothstep(.40,.62,vn(vec3((p.x-p.z*.84)*.42,p.z*.10,3.))); vec3 g=a*(uZen*.9+uHaze*.35+uSunC*mix(.05,.34,sh)); c=mix(c,g,uFar*.9); } gl_FragColor=finish(c); }`;
const leafF = /* glsl */`uniform vec3 albedo; void main(){ if(uClip>.5&&vP.y<uClipY+.001) discard; if(uFar<1.&&ign(gl_FragCoord.xy)>uFar*1.02-.01) discard; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(cameraPosition-vP); float ao=vUv2.y, vis=sunAt(vP)*mix(.12,1.,ao*ao); float k=h21(floor(vL.xz*7.)+floor(vL.y*5.)); vec3 a=albedo*mix(vec3(.75,.9,.8),vec3(1.5,1.18,.75),k);
  float nl=dot(N,uSun); vec3 c=a*(irr(vec3(vP.xy,max(vP.z,1.)),N)*mix(.35,1.1,ao)+uSunC*vis*(max(nl,0.)*.30+vec3(1.1,1.,.35)*max(-nl,0.)*.42+.05+.22*pow(max(dot(-V,uSun),0.),4.))); c+=uSunC*vis*.05*pow(max(dot(reflect(-V,N),uSun),0.),12.); gl_FragColor=finish(c); }`;

const all = [];
export function material(kind, { albedo = [.5, .5, .5], metal = 0, rough = .5, coat = 0, grain = 1, dew = 0, ao = 1, lines = [0, 0, 0, 0], map = null, defines = {}, side = THREE.FrontSide, on = 1, id = 0 } = {}) {
  const src = kind === 'FLOOR' ? floorF : kind === 'DROP' ? dropF : kind === 'BACK' ? backF : ({ SKY: skyF, WATER: waterF, GRASS: grassF, LEAF: leafF, LAWN: lawnF })[kind] || body;
  const m = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: place + src, side, blending: THREE.NoBlending, defines: { TAPS, [kind]: 1, ...defines }, uniforms: { ...shared, uId: { value: id },
    albedo: { value: new THREE.Vector3(...albedo) }, metal: { value: metal }, rough: { value: rough }, coat: { value: coat }, grain: { value: grain }, dewK: { value: dew }, aoK: { value: ao }, lines: { value: new THREE.Vector4(...lines) }, map: { value: map }, uOn: { value: on }, uC: { value: new THREE.Vector3() }, uRad: { value: 1 } } });
  all.push(m); return m;
}

// Condensation: packed beads of many sizes, each stored as (slope x, slope y, 1 - distance to rim, size). Tiles at 56 mm.
export async function dewTile(rand, yieldTask, S = 1024) {
  let start = performance.now();
  const d = new Uint8Array(S * S * 4), G = 64, cell = S / G, grid = Array.from({ length: G * G }, () => []), px = S / 56; for (let i = 0; i < S * S; i++) { d[i * 4] = d[i * 4 + 1] = 128; }
  const tiers = [[1.75, 2.3, 26], [1.1, 1.7, 90], [.6, 1.05, 420], [.3, .58, 1700], [.14, .29, 6500]];
  for (const [r0, r1, n] of tiers) for (let k = 0; k < n; k++) {
    if ((k & 31) === 0 && performance.now() - start > 7) {
      await yieldTask();
      start = performance.now();
    }
    let ok = false, x, y, r; for (let t = 0; t < 14 && !ok; t++) { x = rand() * S; y = rand() * S; r = (r0 + (r1 - r0) * rand() * rand()) * px; ok = true; const R = Math.ceil((r + 2.4 * px) / cell); const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
      for (let j = -R; j <= R && ok; j++) for (let i = -R; i <= R && ok; i++) for (const [a, b, c] of grid[((gy + j + G) % G) * G + (gx + i + G) % G]) { let dx = Math.abs(a - x), dy = Math.abs(b - y); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); if (Math.hypot(dx, dy) < (c + r) * 1.04 + .5) { ok = false; break; } } }
    if (!ok) continue; grid[Math.floor(y / cell) * G + Math.floor(x / cell)].push([x, y, r]);
    const a1 = rand() * 6.28, a2 = rand() * 6.28, k1 = .10 * rand(), k2 = .06 * rand(), big = Math.min(1, r / px / 2.1), E = Math.ceil(r * 1.18);
    for (let j = -E; j <= E; j++) for (let i = -E; i <= E; i++) { const X = Math.floor(x) + i, Y = Math.floor(y) + j, ux = X + .5 - x, uy = Y + .5 - y, th = Math.atan2(uy, ux), q = Math.hypot(ux, uy) / (r * (1 + k1 * Math.sin(2 * th + a1) + k2 * Math.sin(3 * th + a2))); if (q >= 1) continue; const o = (((Y + S) % S) * S + (X + S) % S) * 4;
      d[o] = 128 + 127 * Math.cos(th) * q; d[o + 1] = 128 + 127 * Math.sin(th) * q; d[o + 2] = 255 * Math.max(.02, 1 - q); d[o + 3] = 255 * (1 - Math.pow(big, .6) * .85) * (.8 + .2 * rand()); }
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
