// One small renderer for the cockpit. Highlights are analytic reflections of real rectangles placed in the
// garage: two floodlight banks outside the open door, a batten overhead, the doorway itself, and the monitor,
// whose live picture is what lights and reflects in the wheel.
export const NL = 4;

export const vertex = /* glsl */`
  attribute vec4 a; varying vec4 vA;
  varying vec3 vP, vN, vL, vLN, vTx, vTy, vTz; varying vec2 vUv2;
  void main(){
    vL=position; vLN=normal; vUv2=uv; vA=a;
    mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
      m=modelMatrix*instanceMatrix;
    #endif
    vec4 w=m*vec4(position,1.); mat3 r=mat3(m); vP=w.xyz; vN=r*normal; vTx=r[0]; vTy=r[1]; vTz=r[2];
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;

export const common = /* glsl */`
  precision highp float; precision highp sampler2DShadow;
  #define PI 3.14159265
  uniform vec3 lc[${NL}], lu[${NL}], lv[${NL}], lL[${NL}]; uniform vec2 lh[${NL}];
  uniform mat4 sm[2]; uniform sampler2DShadow s0, s1; uniform float sr[2]; uniform float uSeed;
  uniform vec3 uFwd, dc, du, dv; uniform vec2 dh; uniform sampler2D uSim; uniform float uSimGain;
  varying vec4 vA; varying vec3 vP, vN, vL, vLN, vTx, vTy, vTz; varying vec2 vUv2;

  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ return vn(p)*.55+vn(p*2.03+7.1)*.28+vn(p*4.1+3.3)*.17; }
  vec3 bump(vec3 n, vec3 p, float f, float a){ vec3 g=vec3(vn(p*f),vn(p*f+19.7),vn(p*f+41.3))-.5; return normalize(n+g*a); }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }

  float edge(float p, float h, float s){ return .5*(tanh(clamp((h-p)/s,-9.,9.))+tanh(clamp((h+p)/s,-9.,9.))); }
  // Reflection of rectangle i along R, blurred by the surface's spread along T and B.
  float box(int i, vec3 P, vec3 R, vec3 T, vec3 B, vec2 a){
    vec3 n=cross(lu[i],lv[i]); float dn=dot(R,n); vec3 d=lc[i]-P;
    float t=dot(d,n)/(abs(dn)<1e-4?1e-4:dn); if(t<0.) return 0.;
    vec3 q=R*t-d; vec2 p=vec2(dot(q,lu[i]),dot(q,lv[i]));
    vec2 s=t*vec2(length(vec2(dot(T,lu[i])*a.x,dot(B,lu[i])*a.y)),length(vec2(dot(T,lv[i])*a.x,dot(B,lv[i])*a.y)))+.2;
    s/=max(abs(dn),.25);
    float e=edge(p.x,lh[i].x,s.x)*edge(p.y,lh[i].y,s.y);
    if(i<2){ // a bank is separate lamps, visible only in surfaces polished enough to resolve them
      vec2 n2=i==0?vec2(5.,2.):vec2(5.,2.); vec2 c=(p/lh[i]*.5+.5)*n2, f=abs(fract(c)-.5), pitch=lh[i]*2./n2;
      vec2 w=s/pitch+.02; float r=length(f*vec2(1.)); float lamp=smoothstep(.32+w.x,.32-w.x,r);
      e*=mix(1.,lamp*2.4,exp(-dot(w,w)*7.)); }
    return e*smoothstep(0.,.06,abs(dn)); }
  // The garage: dark ceiling, wet concrete, and blue hour through the open door behind the driver.
  vec3 room(vec3 R, float r){
    float w=.04+r*.9; float up=R.y;
    vec3 c=mix(vec3(.010,.011,.015),vec3(.016,.018,.024),smoothstep(-.4,.7,up));
    float door=smoothstep(-w,w,R.z-.12)*smoothstep(-w,w,.52-up)*smoothstep(-w,w,up+.035);
    float skyT=clamp(up/.52,0.,1.); vec3 blue=mix(vec3(.60,.47,.42),vec3(.16,.23,.40),smoothstep(0.,.30+r*.5,skyT));
    c+=blue*door*.40;
    c+=vec3(.030,.038,.055)*smoothstep(-.0,-.6,up)*smoothstep(-.6,.5,R.z);  // that light lying on the floor
    return c; }
  vec3 monitor(vec3 P, vec3 R, float r){
    vec3 n=cross(du,dv); float dn=dot(R,n); vec3 d=dc-P; float t=dot(d,n)/(abs(dn)<1e-4?1e-4:dn); if(t<0.) return vec3(0);
    vec3 q=R*t-d; vec2 p=vec2(dot(q,du),dot(q,dv)); float s=(t*r+.3)/max(abs(dn),.3);
    float m=edge(p.x,dh.x,s)*edge(p.y,dh.y,s); if(m<.002) return vec3(0);
    float lod=log2(1.+s*2048./(dh.x*2.)); return textureLod(uSim,clamp(p/dh*.5+.5,.02,.98),min(lod,8.)).rgb*m*uSimGain; }
  float area(vec3 c, vec3 u, vec3 v, vec2 h, vec3 P, vec3 N){
    vec3 n=cross(u,v), d=c-P; vec3 near=c+u*clamp(-dot(d,u),-h.x,h.x)+v*clamp(-dot(d,v),-h.y,h.y);
    vec3 e=mix(c,near,.5)-P; float r2=dot(e,e); e*=inversesqrt(r2); float A=4.*h.x*h.y;
    return A*max((dot(N,e)+.10)/1.10,0.)*abs(dot(e,n))/(r2+A*.32)/PI; }
  float shadow(sampler2DShadow s, mat4 m, float r, vec3 P, vec3 N){
    vec4 c=m*vec4(P+N*.05,1.); vec3 q=c.xyz*.5+.5;
    if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1)))) return 1.;
    float a=(ign(gl_FragCoord.xy)*.5+uSeed)*6.2831, v=0.;
    for(int i=0;i<TAPS;i++){ float k=sqrt((float(i)+.5)/float(TAPS)), t=float(i)*2.39996+a; v+=texture(s,vec3(q.xy+vec2(cos(t),sin(t))*k*r,q.z-.0011)); }
    vec2 e=smoothstep(.5,.44,abs(q.xy-.5)); return mix(1.,v/float(TAPS),e.x*e.y); }
  vec4 finish(vec3 c){ return vec4(min(c,vec3(50.)),1./max(dot(vP-cameraPosition,uFwd),.05)); } // colour, inverse depth
`;

export const surface = /* glsl */`
  uniform vec3 albedo, sheen; uniform float metal, rough, coat, coatRough, grain; uniform vec4 opt;
  vec3 shade(vec3 P, vec3 N, vec3 Nc, vec3 alb, vec3 f0, float met, float rgh, float ct, vec3 T, vec2 an, float ao, float shn){
    vec3 V=normalize(cameraPosition-P); float nv=max(dot(N,V),.03); vec3 B=normalize(cross(N,T)); T=cross(B,N);
    vec3 F=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rgh*.85), R=reflect(-V,N);
    float ncv=max(dot(Nc,V),.02), Fc=(.04+.96*pow(1.-ncv,5.))*ct; vec3 Rc=reflect(-V,Nc);
    float sh[${NL}]; sh[0]=shadow(s0,sm[0],sr[0],P,N); sh[1]=1.; sh[2]=shadow(s1,sm[1],sr[1],P,N); sh[3]=1.;
    vec3 dif=vec3(0), spc=vec3(0), cc=vec3(0);
    for(int i=0;i<${NL};i++){ float s=sh[i];
      dif+=lL[i]*area(lc[i],lu[i],lv[i],lh[i],P,N)*s;
      spc+=lL[i]*box(i,P,R,T,B,an)*mix(1.,s,.8);
      if(ct>0.) cc+=lL[i]*box(i,P,Rc,T,B,vec2(coatRough))*mix(1.,s,.6); }
    // the monitor as a lamp: its picture, averaged, from where it really is
    vec3 glow=textureLod(uSim,vec2(.5+clamp(dot(P-dc,du)/dh.x,-1.,1.)*.25,.5),7.).rgb*uSimGain;
    dif+=glow*area(dc,du,dv,dh,P,N);
    float r2=max(an.x,an.y); spc+=monitor(P,R,r2)+room(R,r2); if(ct>0.) cc+=monitor(P,Rc,coatRough)+room(Rc,coatRough);
    vec3 amb=vec3(.026,.031,.044)*(.55+.45*N.y)+vec3(.030,.040,.062)*max(N.z,0.);
    vec3 c=alb*(1.-met)*(dif*mix(1.,ao,.6)+amb*ao);
    c+=F*spc*mix(1.,ao,.85);
    if(shn>0.){ float k=pow(1.-nv,2.6); c+=sheen*shn*k*(dif*1.6+amb*1.2)*ao; }     // fibre tips catching light edge-on
    return c*(1.-Fc)+Fc*cc*mix(1.,ao,.7); }
`;

export const generic = /* glsl */`
  #ifdef MAPPED
    uniform sampler2D map;
  #endif
  #ifdef CARBON
    uniform float uShade;
  #endif
  #ifdef SIGNAL
    uniform float uFront, uOn;
  #endif
  void main(){
    vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 G=N, Nc=N;
    vec3 T=normalize(abs(N.y)<.9?cross(vec3(0,1,0),N):vec3(1,0,0));
    vec3 al=albedo; float r=rough, ct=coat, met=metal, ao=1., shn=0.; vec2 an=vec2(rough*rough+.004);
    vec3 f0=mix(vec3(.04),albedo,metal); vec3 ex=vec3(0);
    float px=length(fwidth(vL));                                   // centimetres per pixel
    #ifdef TAPE
    { // vinyl tape with a woven emboss, wound by hand: overlapping turns, stretched smooth in places, creased in others
      float d=vA.x, v=vA.y, bare=vA.z; vec3 q=vL; float w=d/2.05+v+.16*sin(d*1.9)+.07*sin(v*6.2832+d*1.1)+.05*sin(v*12.566+d*.7), turn=floor(w), f=fract(w);
      vec3 ax=normalize(cross(N,normalize(vTz)*.999+1e-3)), rd=normalize(cross(ax,N)); float fw=fwidth(w)+1e-4;
      float e=smoothstep(.0,.03+fw,f)*(1.-smoothstep(1.-.012-fw,1.,f));                               // the cut edge of each turn
      float tension=smoothstep(.36,.62,vn(vec3(d*.9,v*5.,turn)));
      vec2 k=vec2(d*1.02+v*2.1,v*10.8-d*.18+turn*.37)/.36; vec2 id=floor(k), c=fract(k)-.5; bool up_=mod(id.x+id.y,2.)<1.; float keep=smoothstep(.12,.03,px)*tension;
      // At macro distance the embossed vinyl has fine, irregular grain.
      float closeUp=1.-smoothstep(.015,.05,px);
      keep*=1.-.90*closeUp;
      if(closeUp>0.){
      vec3 grain=vec3(vn(q*94.),vn(q*102.+12.),vn(q*89.+34.))-.5;
      N=normalize(N+grain*.064*closeUp*(1.-bare));
      }
      float cr=up_?c.x:c.y; N=normalize(N+((up_?ax:rd)*cr*.42+(up_?rd:ax)*(up_?c.y:c.x)*.12)*keep*(1.-bare));
      float cre=vn(vec3(d*1.3+turn*3.,v*26.,turn))-.5, cr2=vn(vec3(d*4.5,v*9.+d*2.,turn+4.))-.5; float slack=smoothstep(.5,.75,vn(vec3(d*.6,v*3.,9.)));
      N=normalize(N+(rd*cre*.34+ax*cr2*.22)*slack*(1.-bare)); Nc=normalize(mix(G,N,.72));
      al=albedo*(.75+.5*vn(vec3(turn,2.,5.)))*mix(.45,1.,e); ao=mix(1.,mix(.35,1.,e),1.-bare); an=vec2(mix(.13,.22,keep)); ct=coat*mix(1.,.35,bare);
      float ly=sin(vL.z*6.2832/.024)*smoothstep(.018,.007,px); if(bare>.0) N=normalize(mix(N,normalize(G+normalize(vTz)*ly*.34+(vn(vL*20.)-.5)*.05),bare)); }
    #endif
    #ifdef CARBON
    { // 2x2 twill, 2 mm tows. Each tow is a bundle of cylinders, so it glints across its own direction.
      bool flat_=abs(vLN.z)>.8; vec2 q=vL.xy/.21; vec2 id=floor(q), f=fract(q)-.5; bool warp=mod(id.x-id.y+opt.x,4.)<2.;
      float along=warp?q.y+id.x:q.x-id.y; float u=fract((along)/2.)-.5; vec2 c=warp?vec2(f.x,0):vec2(0,f.y);
      float far=smoothstep(.10,.30,px);
      vec3 X=normalize(vTx), Y=normalize(vTy); if(!flat_){ X=T; Y=cross(N,T); }
      vec3 td=warp?Y:X, tc=warp?X:Y; float cr=warp?f.x:f.y;
      float fibre=(vn(vec3((warp?q.x:q.y)*26.,along*.7,id.x+id.y*7.))-.5);
      float jit=(h31(vec3(id,3.))-.5);
      N=normalize(N+(tc*(cr*.26+fibre*.13)+td*(u*.12+jit*.05))*(flat_?1.-far*.8:.3)); T=td;
      an=vec2(.05,.26); float gap=smoothstep(.5,.40,abs(cr)); al=vec3(.0055)*(.6+.8*gap); f0=vec3(.021,.021,.022)*mix(.30,1.,gap)*(1.+.9*fibre)*(.75+.5*h31(vec3(id,8.))); r=.4;
      if(!flat_){ float ply=vn(vec3(vL.z*60.,vL.x*3.,vL.y*3.)); f0=vec3(.05)*(.4+ply); al=vec3(.012)*(.5+ply); ct*=.35; an=vec2(.3); }
      Nc=bump(G,vL,.55,.010); Nc=bump(Nc,vL,2.2,.006); 
      float hair=smoothstep(.80,.9,vn(vec3(vL.x*2.+vL.y*31.,vL.y*2.-vL.x*9.,2.)))*smoothstep(.62,.8,vn(vL*.8)); Nc=bump(Nc,vL,40.,hair*.045);
      ao=opt.w*uShade; ct*=uShade; }
    #endif
    #ifdef PRINTED
    { // printed nylon: 0.2 mm layers up the walls, a fine tooth on the flats
      float fl=smoothstep(.75,.95,abs(vLN.z)), y=vL.z/.02, keep=smoothstep(.016,.006,px);
      N=normalize(N+normalize(vTz)*sin(y*6.2832)*.34*keep*(1.-fl)+normalize(vTz)*(vn(vec3(floor(y),1.,2.))-.5)*.16*(1.-fl));
      float ras=sin((vL.x+vL.y)*6.2832/.045); N=normalize(N+(normalize(vTx)+normalize(vTy))*ras*.10*fl*smoothstep(.03,.012,px));
      al*=.85+.3*fbm(vL*3.); N=bump(N,vL,24.,.07); }
    #endif
    #ifdef TURNED
    { // lathe marks round local z
      vec2 q=vL.xy-opt.yz; float rr=length(q); vec3 rad=normalize(normalize(vTx)*q.x+normalize(vTy)*q.y+1e-5), ax=normalize(vTz);
      float face=smoothstep(.6,.8,abs(vLN.z)); vec3 across=mix(ax,rad,face); float g=mix(vL.z,rr,face), keep=smoothstep(.03,.008,px);
      float gr=(vn(vec3(g*85.,3.,opt.x))-.5)+(vn(vec3(g*30.,9.,opt.x))-.5)*.7; N=normalize(N+across*gr*.10*grain*mix(.35,1.,keep));
      T=normalize(cross(N,across)); an=vec2(.03,.20)*max(grain,.3)+rough*rough*.5; }
    #endif
    #ifdef BRUSHED
      { float gb=vn(vec3(vL.y*70.,vL.z*70.,vL.x*1.5))-.5; N=normalize(N+(normalize(vTy)+normalize(vTz))*gb*.10*grain); T=normalize(vTx); an=vec2(.04,.26); }
    #endif
    #ifdef BEAD
      N=bump(N,vL,38.,.10*grain*smoothstep(.05,.012,px)); r=rough;     // bead-blasted, then anodised
    #endif
    #ifdef FLOOR
      { float d=fbm(vP*.035), e=fbm(vP*.22); al*=.55+.9*d*e*1.6; float wet=smoothstep(.42,.62,d); an=vec2(mix(.22,.045,wet)); f0=vec3(mix(.03,.045,wet)); N=bump(N,vP,.35,mix(.05,.012,wet)); 
        vec2 j=abs(fract(vP.xz/150.+.23)-.5)*150.; al*=1.-.6*smoothstep(.6,.2,min(j.x,j.y)); }
    #endif
    #ifdef COILED
      { float k=vn(vL*30.); N=normalize(N+(vec3(k)-.5)*.05); }
    #endif
    #ifdef MAPPED
      { vec4 m=texture2D(map,vUv2); m.rgb=pow(m.rgb,vec3(2.2)); al=m.rgb; float mt=1.-smoothstep(.45,.6,m.a); met=mt; ct=coat*(1.-mt); f0=mix(vec3(.04),m.rgb,mt); an=vec2(mix(.16,.09,mt)); r=mix(rough,.3,mt); }
    #endif
    #ifdef SIGNAL
      { // one copper run. It warms as the level on it changes; nothing else on the board does.
        float w=.18; float lit=smoothstep(uFront+w*.15,uFront-w*.15,vA.x)*uOn; float head=exp(-pow((vA.x-uFront)/w,2.))*uOn*step(.0,uFront);
        ex=vec3(1.0,.50,.13)*(lit*.75+head*2.2); al=mix(al,vec3(.9,.6,.3),lit*.4); }
    #endif
    #ifdef GLOW
      ex=albedo*opt.w;
    #endif
    float tiny=min(length(fwidth(vN))*.55,.4); an=sqrt(an*an+tiny*tiny);
    vec3 c=shade(vP,N,Nc,al,f0,met,r,ct,T,an,ao,shn)+ex;
    #ifdef FLOOR
      c*=smoothstep(420.,120.,length(vP.xz));
    #endif
    gl_FragColor=finish(c);
  }`;

// The monitor face: an emissive picture behind a matte film.
export const screen = /* glsl */`
  uniform sampler2D hud, num; uniform float uLod, uAlone; uniform vec4 uNum, uDash; // rectangles on the face: centre, half size
  void main(){ vec2 u=vUv2; vec3 V=normalize(cameraPosition-vP), N=normalize(vN);
    vec3 c=textureLod(uSim,u,uLod).rgb; 
    vec4 h=texture2D(hud,u); c=mix(c*(1.-.0*h.a),h.rgb*1.7,h.a);
    vec2 pd=abs(u-uDash.xy)-uDash.zw; float dash=uAlone*step(max(pd.x,pd.y),0.)*mix(h.a,1.,smoothstep(.7,1.,uAlone)); c=mix(c,vec3(.003),dash);       // everything but the speed goes dark
    vec2 q=(u-uNum.xy)/uNum.zw; float n=texture2D(num,q*.5+.5).r*step(max(abs(q.x),abs(q.y)),1.); c=mix(c,vec3(1.7,1.66,1.5),n);
    c*=uSimGain*mix(.72,1.,pow(max(dot(N,V),0.),.8));
    vec2 e=smoothstep(vec2(0),vec2(.0012,.003),u)*smoothstep(vec2(0),vec2(.0012,.003),1.-u); c*=e.x*e.y;
    vec3 R=reflect(-V,N); c+=(1.-dash)*(1.-n*uAlone)*(.05*room(R,.35)+.012*lL[0]*box(0,vP,R,vec3(1,0,0),vec3(0,1,0),vec2(.30)));
    gl_FragColor=finish(c); }`;

// ---- lens and print ----
export const quad = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const coc = /* glsl */`uniform vec4 uLens; float coc(float iz){ return clamp(uLens.x*(iz-uLens.y),-1.,1.); }`; // signed blur radius, + is nearer

// Contact shade from depth: how much nearby surface rises above each point.
export const contact = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform vec2 uTan; uniform float uSeed, uRad;
  vec3 pos(vec2 u){ float z=1./max(texture2D(t,u).a,1e-4); return vec3((u*2.-1.)*uTan*z,-z); }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  void main(){ vec3 P=pos(v); if(P.z<-190.){ gl_FragColor=vec4(1.); return; }
    vec3 a=pos(v+vec2(px.x,0))-P,b=P-pos(v-vec2(px.x,0)),c=pos(v+vec2(0,px.y))-P,d=P-pos(v-vec2(0,px.y));
    vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
    float R=uRad, sr=min(R/(-P.z*uTan.y)*.5,.12), o=0., an=(ign(gl_FragCoord.xy)+uSeed)*6.2831;
    for(int i=0;i<14;i++){ float k=(float(i)+.6)/14., th=float(i)*2.39996+an; vec2 u=v+vec2(cos(th)*uTan.y/uTan.x,sin(th))*k*sr;
      vec3 D=pos(u)-P; float l2=dot(D,D); float h=dot(N,D)/sqrt(l2+1e-4); o+=max(h-.12,0.)*smoothstep(R*R*2.2,R*R*.2,l2); }
    gl_FragColor=vec4(clamp(1.-o/14.*2.3,0.,1.)); }`;
export const smooth_ = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t, g; uniform vec2 px;
  void main(){ float z=texture2D(g,v).a, s=0., w=0.; for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){ vec2 u=v+vec2(i,j)*px; float k=exp(-abs(texture2D(g,u).a/z-1.)*60.)+1e-4; s+=texture2D(t,u).r*k; w+=k; } gl_FragColor=vec4(s/w); }`;
export const half = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t, ao; uniform vec2 px; ${coc}
  void main(){ vec3 s=vec3(0); float w=0., r=-2.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)-.5; vec4 c=texture2D(t,v+o*px); float k=1./(1.+max(c.r,max(c.g,c.b))*.25); s+=c.rgb*k; w+=k; r=max(r,coc(c.a)); }
    gl_FragColor=vec4(s/w*texture2D(ao,v).r,r); }`;
export const lens = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float H, maxR;
  void main(){ vec4 c0=texture2D(t,v); float cs=abs(c0.a)*H; vec3 col=c0.rgb; float tot=1., rad=.9, a=0.;
    for(int i=0;i<120;i++){ if(rad>=maxR) break; a+=2.39996323; vec4 s=texture2D(t,v+vec2(cos(a),sin(a))*px*rad); float ss=min(abs(s.a)*H,maxR);
      if(s.a<c0.a) ss=clamp(ss,0.,cs*2.); float m=smoothstep(rad-.7,rad+.7,ss); col+=mix(col/tot,s.rgb,m); tot+=1.; rad+=1.1/rad; }
    gl_FragColor=vec4(col/tot,c0.a); }`;
export const blur = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 d; uniform float cut;
  void main(){ vec3 s=vec3(0); float w=0.; for(int i=-8;i<=8;i++){ float g=exp(-float(i*i)/26.); s+=min(max(texture2D(t,v+d*float(i)).rgb-cut,0.),vec3(9.))*g; w+=g; } gl_FragColor=vec4(s/w,1.); }`;
export const accumulate = /* glsl */`precision highp float; varying vec2 v; uniform sampler2D a,b; uniform float k; void main(){ gl_FragColor=mix(texture2D(a,v),texture2D(b,v),k); }`;
export const print = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D sharp, soft, acc, bloom, ao; uniform vec2 res; uniform float H, wAcc, uSeed, expo; uniform vec4 shadeA; ${coc}
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  vec3 tone(vec3 x){ x*=expo; float l=max(x.r,max(x.g,x.b)); vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    float p=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); vec3 b=x/max(l,1e-4)*p; b=mix(b,vec3(p),smoothstep(.85,1.05,p)*.9); return clamp(mix(a,b,.55),0.,1.); }
  void main(){ vec4 s=texture2D(sharp,v), d=texture2D(soft,v); float c=abs(coc(s.a))*H, o=texture2D(ao,v).r;
    vec3 m=mix(s.rgb*o,d.rgb,max(smoothstep(.5,1.6,c),smoothstep(.8,2.4,d.a*H))); m=mix(m,texture2D(acc,v).rgb*mix(o,1.,smoothstep(.8,4.,c)),wAcc);
    m+=texture2D(bloom,v).rgb*.085; vec2 g=v-.5; m*=1.-dot(g,g)*.55;
    // the room falls off behind the words: strength, reach, corner
    float f=smoothstep(shadeA.y,shadeA.y*.25,length((v-shadeA.zw)*vec2(1.,.9))); m*=1.-shadeA.x*f;
    m=pow(tone(m),vec3(1./2.2)); m=mix(m,m*m*(3.-2.*m),.16); m+=(h(gl_FragCoord.xy+uSeed)-.5)*.014; gl_FragColor=vec4(m,1.); }`;
