// Light: one warm desk lamp with a soft shadow, three screens as true area lights, a night window. No light probes, no bakes.
import * as T from '../../vendor/three.module.min.js';
export const EXPOSURE = 1.0;
export const U = {
  tNoise: { value: null }, tScreen: { value: null }, tShadow: { value: null }, tLegend: { value: null }, tWell: { value: null }, uShadow: { value: new T.Matrix4() },
  uLamp: { value: new T.Vector3() }, uAim: { value: new T.Vector3() },
  uRc: { value: [0, 1, 2].map(() => new T.Vector3()) }, uRx: { value: [0, 1, 2].map(() => new T.Vector3()) }, uRy: { value: [0, 1, 2].map(() => new T.Vector3()) }, uRl: { value: [new T.Vector3(1, 1, 1), new T.Vector3(.5, .78, 1.15), new T.Vector3(.55, .8, 1)] },
  uCup: { value: [] }, uGlow: { value: 1 }, uFlat: { value: 0 }, uWake: { value: 1 }, uMouth: { value: new T.Vector4() },
};
// red plates. uFlatK takes the light away, leaving the exact colour the next chapter starts from
export const TILE = { uFlatK: { value: 0 }, uFlatC: { value: new T.Color('#8e1a12') } };
const LIGHT = `
varying vec3 vP, vN, vO, vON;
uniform sampler2D tNoise, tScreen, tShadow; uniform mat4 uShadow; uniform vec3 uLamp, uAim, uRc[3], uRx[3], uRy[3], uRl[3]; uniform vec3 uCup[8]; uniform float uGlow, uWake;
vec4 X(vec2 p){ return texture2D(tNoise,p); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 emit(vec3 c){ return -log(1.-pow(min(c,vec3(.985)),vec3(1./1.28))); } // the display curve backwards, so the modelled screen shows its true colours
const vec3 ASLEEP=vec3(.002732,.003035,.003946); // #090a0d, the glass before the screen wakes
vec3 screenAt(vec2 uv,float l){ return mix(emit(ASLEEP),emit(textureLod(tScreen,uv,l).rgb),uWake); }
float lampShadow(vec3 p,vec3 n){ vec4 q=uShadow*vec4(p+n*.03,1.); vec3 s=q.xyz/q.w*.5+.5; if(q.w<0.||s.x<.01||s.y<.01||s.x>.99||s.y>.99) return 1.;
  float a=ign(gl_FragCoord.xy)*6.2832, z=s.z-.00022, bl=0., nb=0.; for(int i=0;i<8;i++){ float r=sqrt((float(i)+.5)/8.), t=a+float(i)*2.39996; float d=texture2D(tShadow,s.xy+vec2(cos(t),sin(t))*r*.02).r; if(d<z){ bl+=d; nb+=1.; } } if(nb<.5) return 1.;
  float zr=1./(1.-s.z), zb=1./(1.-bl/nb), w=clamp((zr-zb)/zb*.06,.0009,.022), v=0.; for(int i=0;i<16;i++){ float r=sqrt((float(i)+.5)/16.), t=a+float(i)*2.39996; v+=step(z,texture2D(tShadow,s.xy+vec2(cos(t),sin(t))*r*w).r); } return v/16.; }
vec3 edge(vec3 a,vec3 b){ float c=clamp(dot(a,b),-.9999,.9999); return cross(a,b)*(acos(c)/sqrt(1.-c*c)); }
float rectFacing(int i,vec3 p){ return dot(normalize(cross(uRx[i],uRy[i])),p-uRc[i]); }
float rectDiffuse(vec3 c,vec3 x,vec3 y,vec3 p,vec3 n){ vec3 a=normalize(c-x-y-p), b=normalize(c+x-y-p), d=normalize(c+x+y-p), e=normalize(c-x+y-p); vec3 F=-(edge(a,b)+edge(b,d)+edge(d,e)+edge(e,a))*.15915; float l=length(F); return max(0.,(l*l+dot(F,n))/(l+1.)); }
float span(float u,float s){ return clamp((min(u+s,1.)-max(u-s,-1.))/(2.*s),0.,1.); }
// a rectangle seen in a rough mirror: widen the hit point into a footprint and measure the overlap
vec4 rectSpec(vec3 c,vec3 x,vec3 y,vec3 p,vec3 r,float ro){ vec3 n=normalize(cross(x,y)); float dn=dot(r,n); if(dn>-.001) return vec4(0.); float t=dot(c-p,n)/dn; if(t<0.) return vec4(0.); vec3 h=p+r*t-c; float lx=length(x), ly=length(y), s=t*(.012+ro*ro*1.15)/sqrt(max(.12,-dn)); vec2 q=vec2(dot(h,x)/(lx*lx),dot(h,y)/(ly*ly)); float sx=s/lx, sy=s/ly; float f=smoothstep(0.,1.,span(q.x,sx))*smoothstep(0.,1.,span(q.y,sy)); return vec4(q*.5+.5,log2(max(1.,s/lx*1024.)),f); }
// the unlit room: window behind the desk, warm walls, darkness overhead
vec3 room(vec3 d,float ro){ vec3 c=mix(vec3(.030,.021,.015),vec3(.012,.014,.02),smoothstep(-.2,.7,d.y)); c+=vec3(.10,.055,.026)*pow(max(0.,dot(d,normalize(vec3(.95,.25,-.2)))),3.); float w=smoothstep(.0,.35+ro,-d.z)*smoothstep(-.05-ro*.4,.12+ro*.4,d.y)*(1.-smoothstep(.55,.8+ro*.3,d.y)); return c+vec3(.018,.026,.042)*w; }
`;
// each kind sets colour, roughness, reflectance and relief at a surface point
const KINDS = {
  key: `uniform sampler2D tLegend; varying vec2 vK; varying vec4 vI; varying vec2 vC; // vK cm from key centre; vI wear, seed, half size; vC atlas cell
    float bump(vec2 q){ float up=smoothstep(.55,.9,vON.y), w=vI.x*exp(-dot(vK/vec2(min(vI.z,.8),vI.w),vK/vec2(min(vI.z,.8),vI.w))*1.5)*up; return X(q*1.05).g*.0019*(1.-.86*w)+X(q*.33+.2).b*.0008+X(q*.21).a*.004*up; }
    void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){ float up=smoothstep(.55,.9,vON.y); vec2 k=vK/vec2(min(vI.z,.8),vI.w); float w=vI.x*exp(-dot(k,k)*1.5)*up, cl=X(q*.09+vI.y).r;
      float shine=smoothstep(.12,.75,w+(cl-.5)*.5*vI.x); r=mix(r,.27,shine*.95); r+=.08*(X(q*.19+.4).r-.5)+.05*(1.-up); c*=1.+.35*shine; c*=.86+.3*X(q*.11).r;
      float rim=smoothstep(.2,.75,length(fwidth(vON)))*.0; c+=vec3(.05)*rim; float dust=X(q*.17+vI.y).a*up*(1.-shine*.8); c=mix(c,vec3(.34,.31,.27),dust*.42); r=mix(r,.9,dust);
      if(vC.x>=0.&&up>.3){ vec2 a=vK/1.62+.5; if(vI.z>1.) a.x=(vK.x)/3.24+.5; if(a.x>0.&&a.x<1.&&a.y>0.&&a.y<1.){ vec2 cell=(vC+a*vec2(vI.z>1.?2.:1.,1.))/vec2(12.,10.); float g=texture2D(tLegend,cell).r, fw=max(.09,fwidth(g)*.8), m=smoothstep(.5-fw,.5+fw,g); float rub=smoothstep(.62,.3,X(q*.23+vI.y*3.).r+vI.x*.12-.12*(1.-vI.x)); m*=mix(.4,1.,rub); c=mix(c,vec3(.55),m*.6); e+=vec3(.80,.92,1.)*m*.42*uGlow; r=mix(r,.4,m); } } }`,
  deck: `uniform vec4 uPad; float rr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    float bump(vec2 q){ float d=vON.y>.5?rr(vP.xz-uPad.xy,uPad.zw,.7):9.; return X(q*.9).g*.0016-X(q*.045).b*.0022+X(q*.13).a*.003-.03*exp(-d*d/.0009); }
    void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){ float d=vON.y>.5?rr(vP.xz-uPad.xy,uPad.zw,.7):9.; float palm=vON.y>.5?exp(-dot((vec2(abs(vP.x),vP.z)-vec2(9.5,7.))/vec2(3.6,2.6),(vec2(abs(vP.x),vP.z)-vec2(9.5,7.))/vec2(3.6,2.6))):0.; float cl=X(q*.037).r; r+=.16*(cl-.5)-.13*smoothstep(.2,.9,palm+(cl-.5)*.7); f*=.92+.2*X(q*.021).r; float s=X(q*.045).b; f+=vec3(.12)*s; float du=X(q*.06).a; f*=1.-du*.6; c=mix(c,vec3(.2,.18,.16),du*.5); if(d<0.){ r=.34+.1*(cl-.5); f*=.8; } float gr=exp(-d*d/.0012); f*=1.-.85*gr; }`,
  well: `uniform sampler2D tWell; float bump(vec2 q){ return X(q*.9).g*.002; } void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){ float g=texture2D(tWell,vec2(vP.x/29.4+.5,(vP.z+3.8)/11.2+.5)).r; c*=.2+.8*g; f*=.12+.5*g*g; e+=vec3(.75,.88,1.)*.05*smoothstep(.15,.75,1.-g)*uGlow; }`,
  oak: `float rg(vec2 q){ float w=X(q*vec2(.0012,.009)+.1).r; return sin((q.y*1.1+w*26.)*1.7)*.5+.5; } float pore(vec2 q){ return smoothstep(.60,.78,X(q*vec2(.012,.31)).r)*(.4+.6*rg(q)); }
    float bump(vec2 q){ return -.016*pore(q)+.006*X(q*vec2(.01,.2)).r; }
    void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){ float st=floor(q.y/11.+.5); q.x+=st*37.; q.y+=st*3.3; float g=rg(q), n=X(q*vec2(.003,.07)).r, p=pore(q); c*=.8+.28*fract(sin(st*41.3)*91.7); c*=mix(vec3(.7,.62,.54),vec3(1.2,1.16,1.1),g*.5+.5*n); c*=1.-.5*p; r+=.14*p+.2*(X(q*.013).r-.5); c=mix(c,vec3(.25,.2,.15),X(q*.03).a*.4);
      float k=9.; vec2 w=vP.xz-vec2(20.2,4.6); float rd=length(w)+.10*(X(w*.03).r-.5); float a=smoothstep(.17,.03,abs(rd-3.25))*smoothstep(.3,.62,X(w*.021+.3).r)+.25*smoothstep(.1,.02,abs(rd-3.38)); c*=1.-.55*clamp(a,0.,1.)*vec3(.7,.95,1.); r-=.12*a; }`,
  plain: `float bump(vec2 q){ return X(q*.5).g*.0016; } void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){ r+=.12*(X(q*.04).r-.5); c*=.92+.16*X(q*.03).r; }`,
  glaze: `float bump(vec2 q){ return X(q*.05).r*.018; } void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){ float s=X(q*.4).g; c*=.95+.1*X(q*.06).r; c=mix(c,c*.35,smoothstep(.72,.78,s)*.6); float y=vO.y; vec2 a=vec2(atan(vO.x,vO.z)*.6,y*.05); float drip=smoothstep(.62,.68,X(a*vec2(.35,.5)+.15).r)*smoothstep(3.,8.5,y)*(1.-step(8.95,y)); c*=1.-drip*vec3(.25,.45,.6); if(length(vO.xz)<3.75&&y>.7&&y<9.){ float l=smoothstep(3.9,4.1,y)*smoothstep(6.1,4.2,y); c*=1.-vec3(.3,.5,.65)*l*(.5+.8*X(a*2.).r); } }`,
  paper: `float bump(vec2 q){ return X(q*.3).g*.004; } void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){ c*=.94+.12*X(q*.07).g; if(uSleeve>0.&&vO.y>2.6&&vO.y<7.4){ float fl=sin(atan(vO.x,vO.z)*70.); c=vec3(.33,.19,.095)*(.85+.15*fl)*(.85+.3*X(q*.2).g); r=.9; } }`,
  tile: `float bump(vec2 q){ return X(q*1.7).g*.0012; } void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){ r+=.1*(X(q*.3).r-.5); c*=.92+.16*X(q*.2).r; }`,
  coffee: `float bump(vec2 q){ return 0.; } void surf(vec2 q,inout vec3 c,inout float r,inout vec3 f,inout vec3 e){}`,
};
const FRAG = kind => `
uniform vec3 uCol, uF0; uniform float uRough, uEmit, uSleeve; uniform vec3 uEmitC;
${LIGHT}
${KINDS[kind]}
vec2 plane(vec3 p,vec3 n){ vec3 a=abs(n); return a.y>max(a.x,a.z)?p.xz:a.x>a.z?p.zy:p.xy; }
vec3 unplane(vec2 g,vec3 n){ vec3 a=abs(n); return a.y>max(a.x,a.z)?vec3(g.x,0.,g.y):a.x>a.z?vec3(0.,g.y,g.x):vec3(g,0.); }
uniform mat3 uRot;
${kind === 'well' || kind === 'oak' ? 'uniform vec4 uMouth;' : ''}
void main(){
  ${kind === 'well' || kind === 'oak' ? 'if(abs(vP.x-uMouth.x)<uMouth.z&&abs(vP.z-uMouth.y)<uMouth.w) discard;' : ''}
  vec3 V=normalize(cameraPosition-vP), on=normalize(vON), N=normalize(vN); if(!gl_FrontFacing){ N=-N; }
  vec3 c=uCol, f0=uF0, e=uEmitC*uEmit; float ro=uRough; ${kind === 'key' ? 'vec3 po=vec3(vK.x+vI.y*61.,vO.y,vK.y+vI.y*37.);' : 'vec3 po=vO;'} vec2 q=plane(po,on);
  surf(q,c,ro,f0,e);
  { float fw=length(fwidth(po)), h=max(.004,fw*.75), k=1.-smoothstep(.02,.09,fw); if(k>0.){ float b=bump(q); vec2 g=vec2(bump(q+vec2(h,0.))-b,bump(q+vec2(0.,h))-b)/h; vec3 t=unplane(g*k,on); t-=on*dot(t,on); N=normalize(N-uRot*t); } }
  float nv=max(dot(N,V),.02); vec3 R=reflect(-V,N); ro=clamp(ro+.0,.06,1.); { vec3 dn=fwidth(N); ro=sqrt(sqrt(min(1.,ro*ro*ro*ro+min(.12,dot(dn,dn)*.35)))); }
  vec3 F=f0+(max(vec3(.95-ro*.8),f0)-f0)*pow(1.-nv,5.);
  // how open the surface is to the room
  float ao=1.; ${kind === 'key' ? 'ao=mix(.10,1.,smoothstep(.02,.40,vO.y-uBase)); ao=mix(ao,1.,smoothstep(.6,1.,N.y)*.6);' : ''}
  ${kind === 'oak' ? 'for(int i=0;i<8;i++){ float d=length(vP.xz-uCup[i].xy)-uCup[i].z; if(uCup[i].z>0.) ao*=1.-.82*exp(-max(d,0.)*.9)*step(-90.,d); } { vec2 b=abs(vP.xz-vec2(0.,.0))-vec2(15.2,10.8); float d=length(max(b,0.))+min(max(b.x,b.y),0.); ao*=1.-.86*exp(-max(d,0.)*.8); }' : ''}
  vec3 D=vec3(0.), S=vec3(0.);
  { vec3 L=uLamp-vP; float d2=dot(L,L); L/=sqrt(d2); float nl=dot(N,L), cone=smoothstep(.30,.80,dot(-L,uAim)); if(nl>0.&&cone>0.){ float sh=lampShadow(vP,normalize(vN)); vec3 I=vec3(1.,.53,.205)*1750./d2*cone*sh; D+=I*nl; float al=min(1.,ro*ro+.045), a2=al*al; vec3 H=normalize(L+V); float nh=max(dot(N,H),0.), dd=nh*nh*(a2-1.)+1.; float k=al*.5; float vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); S+=I*nl*min(40.,a2/(3.1416*dd*dd))*vis*3.1416*(f0+(1.-f0)*pow(1.-max(dot(L,H),0.),5.)); } }
  for(int i=0;i<3;i++){ if(rectFacing(i,vP)<0.) continue; vec3 L=uRl[i]; vec3 A=i==0?screenAt(vec2(.5),12.)*L:L; D+=A*rectDiffuse(uRc[i],uRx[i],uRy[i],vP,N)*mix(ao,1.,.35)*1.25; vec4 s=rectSpec(uRc[i],uRx[i],uRy[i],vP,R,ro); if(s.w>0.) S+=(i==0?screenAt(s.xy,s.z)*L:L)*s.w*F*mix(ao,1.,.3); }
  { float up=N.y*.5+.5; D+=ao*(mix(vec3(.050,.030,.016),vec3(.022,.024,.032),up)); S+=room(R,ro)*F*ao*1.3; }
  ${kind === 'tile' ? 'float low=exp(min(vP.y-1.3,0.)*.3), fl=max(normalize(vON).y,0.); gl_FragColor=vec4(mix((c*(D+.16)+S)*low,emit(uFlatC*(.35+.65*fl*fl)),uFlatK),1.);' : 'gl_FragColor=vec4(c*D+S+e,1.);'}
}`;
const VERT = kind => `varying vec3 vP, vN, vO, vON; ${kind === 'key' ? 'attribute vec2 aK; attribute vec4 aI; attribute vec2 aC; varying vec2 vK; varying vec4 vI; varying vec2 vC;' : ''}
void main(){ vO=position; vON=normal; vP=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*normal; ${kind === 'key' ? 'vK=aK; vI=aI; vC=aC;' : ''} gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export function material(kind, { col = [.05, .05, .05], rough = .5, f0 = [.04, .04, .04], emit = 0, emitC = [1, 1, 1], side = T.FrontSide, more = {}, sleeve = 0 } = {}) {
  let frag = FRAG(kind); if (kind === 'tile') { frag = 'uniform float uFlatK; uniform vec3 uFlatC;\n' + frag; more = { ...more, ...TILE }; } if (kind === 'key') frag = 'uniform float uBase;\n' + frag;
  const m = new T.ShaderMaterial({ vertexShader: VERT(kind), fragmentShader: frag, side, uniforms: { ...U, uCol: { value: new T.Vector3(...col) }, uF0: { value: new T.Vector3(...f0) }, uRough: { value: rough }, uEmit: { value: emit }, uEmitC: { value: new T.Vector3(...emitC) }, uSleeve: { value: sleeve }, uRot: { value: new T.Matrix3() }, ...more } });
  return m;
}
// the laptop's own glass: picture plus a faint reflection of the room
export const glass = () => new T.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 u; varying vec3 vP,vN,vO,vON; void main(){ u=uv; vO=position; vON=normal; vP=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
  fragmentShader: `varying vec2 u; ${LIGHT} void main(){ vec3 c=mix(emit(ASLEEP),emit(texture2D(tScreen,u).rgb),uWake), V=normalize(cameraPosition-vP), N=normalize(vN); gl_FragColor=vec4(c+room(reflect(-V,N),.1)*.04*uWake,1.); }` });
// other people's machines: a dim editor, never in focus
export const editor = (tone) => new T.ShaderMaterial({ uniforms: { ...U, uTone: { value: new T.Vector3(...tone) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 u; uniform vec3 uTone; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } void main(){ vec2 g=vec2(u.x*64.,(1.-u.y)*30.); float r=floor(g.y), ind=floor(h(vec2(r,3.))*4.)*2.+7., len=ind+6.+h(vec2(r,9.))*34.; float w=step(.24,h(vec2(floor(g.x*.45+r*7.),r))); float on=step(ind,g.x)*step(g.x,len)*w*step(.3,fract(g.y))*step(fract(g.y),.72)*step(.16,h(vec2(r,1.))); vec3 c=uTone*(.16+.05*step(g.x,4.)); c=mix(c,mix(vec3(.75,.85,.95),mix(vec3(.4,.75,1.),vec3(1.,.72,.42),step(.6,h(vec2(floor(g.x*.45),r)))),.6),on*.8); gl_FragColor=vec4(c*.8,1.); }` });
// the window: a city a long way off, and the room faintly mirrored in the glass
export const night = (side = 0) => new T.ShaderMaterial({ uniforms: { ...U, uSide: { value: side } }, vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
  fragmentShader: `varying vec3 vP; uniform vec3 uLamp,uRc[3]; uniform float uSide; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  void main(){ vec3 d=normalize(vP-cameraPosition); vec3 far=cameraPosition+d*(uSide>.5?(900.-cameraPosition.x)/d.x:(-900.-cameraPosition.z)/d.z); vec2 p=uSide>.5?vec2(far.z+1700.,far.y):far.xy; float y=p.y+60.; vec3 c=mix(vec3(.040,.027,.022),vec3(.006,.009,.018),smoothstep(-40.,260.,y));
    for(int k=0;k<2;k++){ float s=k==0?34.:21.; vec2 g=p/s+float(k)*7.7, i=floor(g); for(int a=-1;a<2;a++) for(int b=-1;b<2;b++){ vec2 j=i+vec2(float(a),float(b)); float r=h(j+3.1), top=40.+190.*pow(h(vec2(floor(j.x/3.),float(k)+2.)),1.6); vec2 o=(j+.25+.5*vec2(h(j+1.7),h(j+9.2)))*s; if(o.y+60.>top||r<.5) continue; float q=length(p-o), R=s*(.26+.10*h(j+4.4)); float disc=smoothstep(R,R*.86,q)*(.72+.28*smoothstep(R*.55,R*.95,q)); float w=h(j+6.6); vec3 col=w<.62?vec3(1.,.58,.25):w<.84?vec3(1.,.82,.6):w<.95?vec3(.55,.75,1.):vec3(1.,.2,.12); c+=col*disc*(.04+.55*pow(h(j+5.5),3.)); } }
    vec3 r=(uSide>.5?vec3(-d.x,d.yz):vec3(d.xy,-d.z)), o=vP; // mirrored ray, back into the room
    { vec3 l=uLamp-o; float m=dot(l,r); float q=length(l-r*m); c+=vec3(1.,.62,.32)*(.20*smoothstep(7.,3.,q)+.05*exp(-q*q/300.)); }
    for(int i=0;i<4;i++){ vec3 l=vec3(-95.+58.*float(i),92.,95.)-o; float m=dot(l,r), q=length(l-r*m); c+=vec3(1.,.70,.42)*(.15*smoothstep(8.,6.,q)+.03*exp(-q*q/500.)); }
    gl_FragColor=vec4(c,1.); }` });
