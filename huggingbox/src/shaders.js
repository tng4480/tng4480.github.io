// Daylight through one window. The window, the sun behind it and the case walls are all analytic,
// so satin metal carries a real picture of the panes. Units are centimetres, the motherboard is the ground.

export const vertex = /* glsl */`
  varying vec3 vP, vN, vL, vLN; varying vec2 vUv2; varying vec4 vI;
  #ifdef USE_INSTANCING
  attribute vec4 info;
  #endif
  void main(){
    mat4 m = modelMatrix; vI = vec4(0.);
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix; vI = info;
    #endif
    vL = position; vLN = normal; vUv2 = uv;
    vec4 w = m * vec4(position, 1.0);
    vP = w.xyz; vN = mat3(m) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

export const common = /* glsl */`
  precision highp float; precision highp sampler2DShadow;
  #define PI 3.14159265
  varying vec3 vP, vN, vL, vLN; varying vec2 vUv2; varying vec4 vI;
  uniform vec3 wc, wu, wv, wL; uniform vec2 wh;         // the window
  uniform vec3 sunD, sunL;                               // sun, direction towards it
  uniform mat4 sm[3]; uniform sampler2DShadow s0, s1, s2; uniform float sr[2], sb;
  uniform vec3 skyD; uniform float still;                // at rest: one sky direction per frame
  uniform sampler2D vol; uniform vec4 stick;             // baked sky visibility; which sticks are seated
  uniform float taken;                                   // model size in GB, for reflections of the tiles
  uniform vec3 uFocus, uFwd, flatC; uniform float flatK;

  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ return vn(p)*.55+vn(p*2.03+7.1)*.28+vn(p*4.1+3.3)*.17; }
  vec3 bump(vec3 n, vec3 p, float f, float a){ return normalize(n+(vec3(vn(p*f),vn(p*f+19.7),vn(p*f+41.3))-.5)*a); }

  float edge(float p, float a, float b, float s){ return .5*(tanh((p-a)/s)-tanh((p-b)/s)); }
  // Glazing bars: three panes across, two up. Separable, so it blurs cheaply.
  float panes(vec2 p, vec2 h, vec2 s){
    float bx=.045*h.x, by=.04*h.y, x=0., y;
    x=edge(p.x,-h.x,-h.x/3.-bx,s.x)+edge(p.x,-h.x/3.+bx,h.x/3.-bx,s.x)+edge(p.x,h.x/3.+bx,h.x,s.x);
    y=edge(p.y,-h.y,.18*h.y-by,s.y)+edge(p.y,.18*h.y+by,h.y,s.y);
    return x*y; }
  float window_(vec3 P, vec3 R, vec3 T, vec3 B, vec2 a){
    vec3 n=cross(wu,wv), d=wc-P; float dn=dot(R,n), t=dot(d,n)/(abs(dn)<1e-4?1e-4:dn); if(t<0.) return 0.;
    vec3 q=R*t-d; vec2 p=vec2(dot(q,wu),dot(q,wv));
    vec2 s=t*vec2(length(vec2(dot(T,wu)*a.x,dot(B,wu)*a.y)),length(vec2(dot(T,wv)*a.x,dot(B,wv)*a.y)))+.25;
    s/=max(abs(dn),.25);
    return panes(p,wh,s)*(.80+.28*clamp(p.y/wh.y,-1.,1.))*smoothstep(0.,.06,abs(dn)); }
  float windowDiffuse(vec3 P, vec3 N){
    vec3 n=cross(wu,wv), d=wc-P;
    vec3 near=wc+wu*clamp(-dot(d,wu),-wh.x,wh.x)+wv*clamp(-dot(d,wv),-wh.y,wh.y);
    vec3 e=mix(wc,near,.4)-P; float r2=dot(e,e); e*=inversesqrt(r2);
    return 4.*wh.x*wh.y*max((dot(N,e)+.10)/1.10,0.)*abs(dot(e,n))/(r2+wh.x*wh.y*1.2)/PI*.8; }

  vec3 room(vec3 R, float w){ // beyond the case: pale walls, darker floor, and one tall bright doorway that draws the long highlight on every pipe
    vec3 c=mix(vec3(.17,.155,.14),vec3(.62,.64,.66),smoothstep(-.25,.35,R.y));
    c=mix(c,vec3(.95,.97,1.),smoothstep(.45,1.,R.y)*.55);
    float az=atan(R.x,R.z), s=w*.9+.035; c*=.34+.5*smoothstep(2.6,.3,abs(az+.2));
    float door=edge(az,-.62,-.30,s)*1.+edge(az,-.25,-.12,s)*.9; c+=vec3(2.5,2.5,2.55)*door*edge(R.y,-.42,.74,s+.06)*.9; c*=1.-.6*edge(az,.05,.62,s+.05);
    return c; }

  // What a polished surface sees nearby: a handful of boxes stand in for the real parts.
  vec2 slab_(vec3 P, vec3 I, vec3 lo, vec3 hi){ vec3 a=(lo-P)*I,b=(hi-P)*I,mn=min(a,b),mx=max(a,b); return vec2(max(mn.x,max(mn.y,mn.z)),min(mx.x,min(mx.y,mx.z))); }
  void look(inout vec4 best, vec3 P, vec3 R, vec3 I, vec3 lo, vec3 hi, vec3 col, float w){
    vec2 t=slab_(P,I,lo,hi); if(t.y<.05||t.x<.02||t.x>best.w) return;
    float k=smoothstep(-w*t.x-.01,w*t.x+.02,t.y-t.x); vec3 q=P+R*t.x;
    float up=smoothstep(hi.y-.05,hi.y,q.y); best.rgb=mix(best.rgb,col*(.55+.9*up)*(.7+.05*q.y),k); if(k>.5) best.w=t.x; }
  vec3 around(vec3 P, vec3 R, float w){
    vec3 I=1./(R+vec3(1e-5)); vec3 c=room(R,w); vec4 b=vec4(c,1e3);
    float tx=R.x>0.?(26.-P.x)*I.x:(-12.5-P.x)*I.x, tz=R.z>0.?1e3:(-12.-P.z)*I.z, t=min(tx,tz); // white case walls
    if(t>0.){ float y=P.y+R.y*t; float k=1.-smoothstep(16.5-w*t-.3,16.5+w*t+.3,y); float lit=.40+.24*dot(normalize(R.xz+1e-4),vec2(.45,-.89));
      b.rgb=mix(b.rgb,vec3(1.,.985,.96)*lit*(.45+.55*smoothstep(0.,15.,y)),k); }
    if(R.y<0.){ float g=-P.y*I.y; if(g>0.&&g<t){ b.rgb=mix(b.rgb,vec3(.040,.041,.043),smoothstep(0.,.05+w,-R.y)); b.w=g; } }
    look(b,P,R,I,vec3(-6.,5.3,-2.6),vec3(6.,15.1,2.6),vec3(.055,.056,.06),w);
    look(b,P,R,I,vec3(-2.3,.6,-2.1),vec3(2.3,2.3,2.1),vec3(.30,.30,.29),w);
    for(int k=0;k<4;k++){ float z=6.2+float(k)*1.35, s=stick[k]; if(s<.5) continue;
      float n=clamp((taken-float(k)*8.)/8.,0.,1.);
      look(b,P,R,I,vec3(-6.65,.4,z-.12),vec3(6.65,3.0,z+.12),vec3(.03),w);
      if(n>0.&&abs(P.z-z)>.5) look(b,P,R,I,vec3(-6.,1.3,z+.14),vec3(-6.+12.*n,2.65,z+.32),vec3(.55,.045,.022),w); }
    return b.rgb; }

  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float shadow(sampler2DShadow s, mat4 m, float r, vec3 P, vec3 N){
    vec4 c=m*vec4(P+N*sb,1.); vec3 q=c.xyz*.5+.5;
    if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1)))||q.z>1.) return 1.;
    float a=(ign(gl_FragCoord.xy)*.6+uFocus.z)*6.2831, v=0.;
    for(int i=0;i<TAPS;i++){ float k=sqrt((float(i)+.5)/float(TAPS)), t=float(i)*2.39996+a;
      v+=texture(s,vec3(q.xy+vec2(cos(t),sin(t))*k*r,q.z-.0006)); }
    vec2 e=smoothstep(.5,.46,abs(q.xy-.5)); return mix(1.,v/float(TAPS),e.x*e.y); }
  float gobo(vec3 P){ // the sun comes through the same panes
    vec3 n=cross(wu,wv); float t=dot(wc-P,n)/dot(sunD,n); vec3 q=P+sunD*t-wc;
    return panes(vec2(dot(q,wu),dot(q,wv))*vec2(1.,1.)-vec2(0.,0.),wh*vec2(.92,.92),vec2(.55)); }

  // Sky visibility, L1, in a grid baked at load. 72 x 72 cells, 40 slices of height, 8 x 5 atlas.
  vec4 cell(vec2 xz, float k){ xz=clamp(xz,.5/72.,1.-.5/72.); return texture2D(vol,(vec2(mod(k,8.),floor(k/8.))+xz)/vec2(8.,5.)); }
  vec4 skyVis(vec3 P){ vec3 u=(P-vec3(-14.,-.3,-14.))/vec3(42.,18.3,34.); float y=clamp(u.y*40.-.5,0.,39.),k=floor(y);
    return u.y>1.?vec4(0.,.5,0.,1.):mix(cell(u.xz,k),cell(u.xz,min(k+1.,39.)),y-k); }
  float sticksShade(vec3 P){ float o=1.; if(abs(P.x)>7.3||P.y>3.4) return 1.;
    for(int k=0;k<4;k++){ float d=P.z-(6.2+float(k)*1.35), h=max(3.0-P.y,0.); if(abs(d)<.11) continue; o*=1.-stick[k]*.42*h/(h+abs(d)*1.1); }
    return mix(o,1.,smoothstep(6.6,7.3,abs(P.x))); }
  float sky(vec3 P, vec3 N){
    if(still>.5) return 2.*max(dot(N,skyD),0.)*shadow(s2,sm[2],.0012,P,N);
    vec4 v=skyVis(P+N*.42); return clamp(.5*v.a+dot(v.xyz,N),0.,1.1)*sticksShade(P+N*.05); }

  vec4 finish(vec3 c){ float z=max(dot(vP-cameraPosition,uFwd),.001);
    return vec4(min(c,vec3(40.)), clamp(uFocus.x*(1./z-uFocus.y),-1.,1.)); }
  float ggx(float nh, float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d+1e-6); }
`;

export const surface = /* glsl */`
  uniform vec3 albedo; uniform float metal, rough, coat, coatRough, grain; uniform vec4 opt;
  vec3 shade(vec3 P, vec3 N, vec3 Nc, vec3 alb, float met, float rgh, float ct, vec3 T, vec2 aniso, float ao){
    vec3 V=normalize(cameraPosition-P); float nv=max(dot(N,V),.03); vec3 B=normalize(cross(N,T)); T=cross(B,N);
    vec3 F0=mix(vec3(.04),alb,met), F=F0+(1.-F0)*pow(1.-nv,5.)*(1.-rgh*.8);
    vec3 R=reflect(-V,N); float w=max(aniso.x,aniso.y);
    vec3 Ng=normalize(vN); if(!gl_FrontFacing) Ng=-Ng;
    float kw=shadow(s0,sm[0],sr[0],P,Ng), ks=dot(Ng,sunD)>0.?shadow(s1,sm[1],sr[1],P,Ng)*gobo(P):0., sv=sky(P,N);
    vec3 dif=wL*windowDiffuse(P,N)*kw + sunL*max(dot(N,sunD),0.)*ks;
    vec3 amb=vec3(.60,.63,.67)*sv+vec3(.085,.080,.074)*(1.15-min(sv,1.));
    vec3 H=normalize(V+sunD); float a=max(w*1.25,.05);
    float ss=ggx(max(dot(N,H),0.),a)*.25/max(nv*.7+.3,.1);
    vec3 c=alb*(1.-met)*(dif+amb*ao)
      + F*( around(P,R,w)*ao*mix(1.,min(sv+.35,1.),.55) + wL*window_(P,R,T,B,aniso)*mix(.12,1.,kw)*ao + sunL*ss*ks*max(dot(N,sunD),0.)*PI*.5 );
    if(ct>0.){ float cv=max(dot(Nc,V),.02), Fc=(.04+.96*pow(1.-cv,5.))*ct; vec3 Rc=reflect(-V,Nc);
      c=c*(1.-Fc)+Fc*(around(P,Rc,coatRough)*ao+wL*window_(P,Rc,T,B,vec2(coatRough))*mix(.1,1.,kw)+sunL*min(ggx(max(dot(Nc,H),0.),max(coatRough,.05)),60.)*.25*ks); }
    return c; }
`;

export const generic = /* glsl */`
  #ifdef MAPPED
  uniform sampler2D map;
  #endif
  void main(){
    vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 Nc=N, a=albedo; float r=rough, ao=1., met=metal, ct=coat;
    vec3 T=normalize(abs(N.y)<.9?cross(vec3(0,1,0),N):vec3(1,0,0)); vec2 an=vec2(rough*rough+.004);
    #ifdef PIPE // drawn nickel: faint lines along the pipe, a little orange peel
      N=bump(N,vP,1.3,.03); N=bump(N,vP,7.,.010); float ln=vn(vec3(vUv2.y*150.,vUv2.x*9.,opt.x))-.5; vec3 X=normalize(cross(N,vec3(.01,1.,.02)));
      N=normalize(N+X*ln*.030); r+=.05*fbm(vP*3.); a*=.94+.09*fbm(vP*2.2+3.);
      float he=smoothstep(3.6,1.6,vP.y)*.35; a=mix(a,a*vec3(1.0,.93,.82),he); an=vec2(r*r+.006);
    #endif
    #ifdef BRUSHED // straight grain; opt.xyz is the grain direction
      vec3 G=normalize(opt.xyz), S=normalize(cross(N,G)); float g1=vn(vec3(dot(vP,S)*62.,dot(vP,G)*1.7,opt.w))-.5, g2=vn(vec3(dot(vP,S)*170.,dot(vP,G)*4.,opt.w+3.))-.5;
      N=normalize(N+S*(g1*.9+g2)*.075*grain); T=G; an=vec2(.05,.26)*(.6+.4*grain); a*=.95+.1*fbm(vP*vec3(1.,3.,1.));
    #endif
    #ifdef SATIN // bead-blasted
      N=bump(N,vP,46.,.075*grain); N=bump(N,vP,1.6,.012); a*=.96+.08*vn(vP*31.);
    #endif
    #ifdef FIN // black-anodised sheet, 2.4 mm apart: light dies quickly between the sheets
      vec3 q=vL; float in_=min(opt.x-abs(q.x),opt.y-abs(q.z)); float edgeOn=smoothstep(.75,.4,abs(normalize(vLN).y));
      ao=mix(exp(-max(in_-.12,0.)*3.4)*.75+.02,1.,edgeOn); r+=.1*vn(vec3(q.xz*9.,vI.x)); a*=.75+.5*h31(vec3(vI.x,3.,7.));
      N=normalize(N+vec3(vn(vec3(q.x*1.3,vI.x*7.,0.))-.5,0.,vn(vec3(q.x*1.7,vI.x*5.,4.))-.5)*.10); an=vec2(r*r+.01);
      ct*=edgeOn;
    #endif
    #ifdef EPOXY
      N=bump(N,vP,70.,.10*grain); N=bump(N,vP,24.,.03); a*=.85+.3*vn(vP*60.);
    #endif
    #ifdef PAINT // powder coat
      N=bump(N,vP,11.,.045*grain); a*=.97+.05*fbm(vP*.35);
      #ifdef VENT
        vec2 vq=vL.xy*vec2(1.,1.)*1.45; vq.x+=mod(floor(vq.y*1.1547),2.)*.5; vec2 vc=vec2(fract(vq.x)-.5,(fract(vq.y*1.1547)-.5)/1.1547);
        float hole=smoothstep(.36,.32,length(vc))*step(abs(vL.x-opt.x),opt.z)*step(abs(vL.y-opt.y),opt.w); a=mix(a,vec3(.012),hole); 
      #endif
    #endif
    float tiny=min(length(fwidth(vN))*.6,.4); an=sqrt(an*an+tiny*tiny);
    #ifdef MAPPED
      vec4 m=texture2D(map,vUv2);
      #ifdef BOARD // alpha: 0 bare metal, 1 mask; copper stands slightly proud
        met=m.a<.5?1.:0.; a=m.rgb; ct=met>.5?0.:.55; r=met>.5?.34:.5; an=vec2(met>.5?.12:.3); 
        float lx=texture2D(map,vUv2+vec2(1./3600.,0.)).g-m.g, ly=texture2D(map,vUv2+vec2(0.,1./3600.)).g-m.g; vec3 bn=vec3(-lx,0.,ly)*3.2*(1.-met);
        N=normalize(N+clamp(bn,-.5,.5)); N=bump(N,vP,30.,.03); Nc=normalize(mix(Nc,N,.7)); Nc=bump(Nc,vP,2.,.02);
      #else
        a=m.rgb; if(m.a<.02) discard;
      #endif
    #endif
    #ifdef TILE
      a*=.93+.12*fbm(vP*vec3(3.,3.,3.));
    #endif
    vec3 lit=shade(vP,N,Nc,a,met,r,ct,T,an,ao);
    #ifdef TILE
      float fl=max(normalize(vLN).z,0.); lit=mix(lit,flatC*(.35+.65*fl*fl),flatK);
    #endif
    gl_FragColor=finish(lit);
  }`;

// The monitor panel: every pixel is three stripes of light once you are close enough.
export const panel = /* glsl */`
  uniform sampler2D map; uniform vec2 px; uniform float glow;
  void main(){
    vec2 q=vUv2*px, c=fract(q), fw=fwidth(q); float f=max(fw.x,fw.y);
    vec3 far=texture2D(map,vUv2).rgb, near=texelFetch(map,ivec2(clamp(floor(q),vec2(0),px-1.)),0).rgb;
    float k=c.x*3., i=floor(k), x=fract(k), aa=clamp(fw.x*3.,.004,.6), ay=clamp(fw.y,.002,.4);
    float bl=clamp(.05-f*.1,.0,.05); // cells have soft shoulders, and a little light leaks into the black between them
    float bar=smoothstep(.12-aa,.12+aa+bl,x)*smoothstep(.88+aa,.88-aa-bl,x)*smoothstep(.05-ay,.05+ay+bl*.4,c.y)*smoothstep(.95+ay,.95-ay-bl*.4,c.y);
    float shape=mix(.62+.38*sin(PI*x)*(.75+.25*sin(PI*c.y)),.86,smoothstep(.01,.12,f)); bar*=1.-.5*smoothstep(.012+ay,.0,abs(c.y-.5))*smoothstep(.12,.02,fw.y);
    vec3 rgb=vec3(i<.5,abs(i-1.)<.5,i>1.5)*vec3(1.05,.72,1.2)+vec3(.012,.008,.014), sub=near*rgb*(bar*shape*mix(1.05,3.9,smoothstep(.02,.2,f))+.012); sub*=.93+.10*vn(vec3(q*vec2(30.,11.),2.));
    float m=smoothstep(.16,.42,f); vec3 col=mix(sub,far,m);
    vec3 V=normalize(cameraPosition-vP), N=normalize(vN), R=reflect(-V,N); float F=.03+.5*pow(1.-max(dot(N,V),0.),5.);
    vec3 T=vec3(1,0,0),B=vec3(0,1,0); col=col*glow+F*(room(R,.2)*.25+wL*window_(vP,R,T,B,vec2(.16))*.35)*smoothstep(.02,.3,f);
    gl_FragColor=finish(col);
  }`;

export const bake = /* glsl */`
  precision highp float; precision highp sampler2DShadow; varying vec2 v; uniform sampler2DShadow s; uniform mat4 m; uniform vec3 d; uniform float k;
  void main(){ vec2 p=v*vec2(8.,5.), i=floor(p), f=p-i; float y=i.y*8.+i.x;
    vec3 P=vec3(-14.,-.3,-14.)+vec3(f.x,(y+.5)/40.,f.y)*vec3(42.,18.3,34.); vec3 q=(m*vec4(P,1.)).xyz*.5+.5; float o=0.;
    for(int a=0;a<4;a++) o+=texture(s,vec3(q.xy+(vec2(a&1,a>>1)-.5)*.004,q.z-.0015)); o*=.25;
    gl_FragColor=vec4(d*o,o)*k; }`;

export const quad = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const half = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 px;
  void main(){ vec4 s=vec4(0); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)-.5; vec4 c=texture2D(t,v+o*px);
    float k=1./(1.+max(c.r,max(c.g,c.b))*.25); s+=c*k; w+=k; } gl_FragColor=s/w; }`;
export const lens = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float H, maxR;
  void main(){
    vec4 c0=texture2D(t,v); float cs=abs(c0.a)*H; vec3 col=c0.rgb; float tot=1., rad=.9, a=0.;
    for(int i=0;i<140;i++){ if(rad>=maxR) break; a+=2.39996323;
      vec4 s=texture2D(t,v+vec2(cos(a),sin(a))*px*rad); float ss=min(abs(s.a)*H,maxR);
      if(s.a<c0.a) ss=clamp(ss,0.,cs*2.);
      float m=smoothstep(rad-.7,rad+.7,ss); col+=mix(col/tot,s.rgb,m); tot+=1.; rad+=1.1/rad; }
    gl_FragColor=vec4(col/tot,c0.a); }`;
export const blur = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 d; uniform float cut;
  void main(){ vec3 s=vec3(0); float w=0.; for(int i=-8;i<=8;i++){ float g=exp(-float(i*i)/26.); vec3 c=texture2D(t,v+d*float(i)).rgb;
    s+=max(c-cut,0.)*g; w+=g; } gl_FragColor=vec4(s/w,1.); }`;
export const accumulate = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D a,b; uniform float k;
  void main(){ gl_FragColor=mix(texture2D(a,v),texture2D(b,v),k); }`;
export const print = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D sharp, soft, acc, bloom; uniform vec2 res;
  uniform float H, wAcc, uSeed, expo, red, veilS, raw; uniform vec4 veil; uniform vec3 veilC; uniform vec2 veilD;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  vec3 tone(vec3 x){ x*=expo; float l=max(x.r,max(x.g,x.b)); vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    float p=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); vec3 b=x/max(l,1e-4)*p; b=mix(b,vec3(p),smoothstep(.85,1.05,p)*.9); return clamp(mix(a,b,.5),0.,1.); }
  void main(){
    vec4 s=texture2D(sharp,v), d=texture2D(soft,v); vec3 c=mix(s.rgb,d.rgb,smoothstep(.5,1.6,abs(s.a)*H)); c=mix(c,texture2D(acc,v).rgb,wAcc);
    c+=texture2D(bloom,v).rgb*.06*(1.-raw); vec2 g=v-.5; c*=1.-dot(g,g)*.38*(1.-raw);
    // words sit where the light falls off: a soft gradient from one side, multiplied like a flag on set
    float e=dot(v-veilD,veil.xy), f=1.-smoothstep(veil.z*veilS,veil.z,e); c=mix(c,veilC,f*veil.w);
    c=mix(c,vec3(.56,.020,.013),red);
    c=pow(tone(c),vec3(1./2.2)); c+=(h(gl_FragCoord.xy+uSeed)-.5)*.016*(1.-raw); gl_FragColor=vec4(c,1.); }`;
