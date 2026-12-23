// One small studio renderer. Every highlight is an analytic reflection of one of four softboxes,
// so moving a light moves its reflection in the enamel, the nickel and the glass together.

export const NL = 4;

export const vertex = /* glsl */`
  varying vec3 vP, vN, vL, vLN; varying vec2 vUv2;
  void main(){
    vL = position; vLN = normal; vUv2 = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vP = w.xyz; vN = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

export const common = /* glsl */`
  precision highp float;
  precision highp sampler2DShadow;
  #define PI 3.14159265
  uniform vec3 lc[${NL}], lu[${NL}], lv[${NL}], lL[${NL}]; uniform vec2 lh[${NL}];
  uniform mat4 sm[2]; uniform sampler2DShadow s0, s1; uniform float sr[2];
  uniform vec3 uFocus; // x: coc scale, y: 1/focus distance, z: noise seed
  uniform vec3 uFwd; uniform float uPlant, uNum;
  varying vec3 vP, vN, vL, vLN; varying vec2 vUv2;

  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ return vn(p)*.55+vn(p*2.03+7.1)*.28+vn(p*4.1+3.3)*.17; }
  vec3 bump(vec3 n, vec3 p, float f, float a){ // smooth noise tilt
    vec3 g=vec3(vn(p*f),vn(p*f+19.7),vn(p*f+41.3))-.5; return normalize(n+g*a); }

  float edge(float p, float h, float s){ return .5*(tanh((h-p)/s)+tanh((h+p)/s)); }
  // Reflection of softbox i along R, blurred by spread (radians) along tangent T and bitangent B.
  float box(int i, vec3 P, vec3 R, vec3 T, vec3 B, vec2 a){
    vec3 n=cross(lu[i],lv[i]); float dn=dot(R,n); vec3 d=lc[i]-P;
    float t=dot(d,n)/(abs(dn)<1e-4?1e-4:dn); if(t<0.) return 0.;
    vec3 q=R*t-d; vec2 p=vec2(dot(q,lu[i]),dot(q,lv[i]));
    vec2 s=t*vec2(length(vec2(dot(T,lu[i])*a.x,dot(B,lu[i])*a.y)),length(vec2(dot(T,lv[i])*a.x,dot(B,lv[i])*a.y)))+.045;
    s/=max(abs(dn),.25);
    vec2 g=p/lh[i];
    float hot=.62+.38*exp(-1.6*g.y*g.y-.5*g.x*g.x); // a real softbox is brighter over its tube
    return edge(p.x,lh[i].x,s.x)*edge(p.y,lh[i].y,s.y)*hot*smoothstep(0.,.06,abs(dn));
  }
  vec3 studio(vec3 R){ // the dark room
    float up=R.y*.5+.5;
    vec3 c=mix(vec3(.006,.0055,.0055),vec3(.030,.027,.024),up*up);
    c+=vec3(1.9,1.78,1.6)*smoothstep(.30,.98,R.y)*smoothstep(-.75,.1,R.z);   // a big dim silk overhead: gives the drums their roundness
    c+=vec3(.10,.10,.105)*smoothstep(.25,.9,-R.y);
    return c; }
  float diffuseBox(int i, vec3 P, vec3 N){
    vec3 n=cross(lu[i],lv[i]), d=lc[i]-P;
    vec3 near=lc[i]+lu[i]*clamp(-dot(d,lu[i]),-lh[i].x,lh[i].x)+lv[i]*clamp(-dot(d,lv[i]),-lh[i].y,lh[i].y);
    vec3 e=mix(lc[i],near,.5)-P; float r2=dot(e,e); e*=inversesqrt(r2);
    float A=4.*lh[i].x*lh[i].y;
    return A*max((dot(N,e)+.08)/1.08,0.)*abs(dot(e,n))/(r2+A*.32)/PI; }

  // the plant room's batten lamp: a long tube under the ceiling, in front of the wall
  const vec3 TUBE=vec3(0.,69.,58.), GLOW=vec3(1.,.90,.74);
  vec3 tubeD(vec3 P, vec3 N){ vec3 d=TUBE-P; d.x=clamp(d.x,-62.,62.)*.6+d.x*.0; float r=length(d); d/=r; return GLOW*(max(dot(N,d)+.22,0.)/1.22*130./(r+26.)+.35); }
  vec3 tubeR(vec3 P, vec3 R, float s){ vec2 d=TUBE.yz-P.yz; float t=dot(d,R.yz)/max(dot(R.yz,R.yz),1e-4); if(t<0.) return GLOW*.02;
    float m=length(P.yz+R.yz*t-TUBE.yz)-1.6, w=.9+s*t*1.4, x=abs(P.x+R.x*t)-62.; return GLOW*(22.*min(1.,2.6/w)*exp(-max(m,0.)*max(m,0.)/(w*w))*smoothstep(4.+w,-w,x)+.10+.22*smoothstep(-.2,1.,R.y)); }

  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float shadow(sampler2DShadow s, mat4 m, float r, vec3 P, vec3 N){
    vec4 c=m*vec4(P+N*.022,1.); vec3 q=c.xyz/c.w*.5+.5;
    if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1)))) return 1.;
    float a=(ign(gl_FragCoord.xy)*.35+uFocus.z)*6.2831, v=0.;
    for(int i=0;i<TAPS;i++){ float k=sqrt((float(i)+.5)/float(TAPS)); float t=float(i)*2.39996+a;
      v+=texture(s,vec3(q.xy+vec2(cos(t),sin(t))*k*r,q.z-.0012)); }
    vec2 e=smoothstep(.5,.42,abs(q.xy-.5)); return mix(1.,v/float(TAPS),e.x*e.y); }

  vec4 finish(vec3 c){ // colour + signed blur radius for the lens pass
    float z=max(dot(vP-cameraPosition,uFwd),.05);
    return vec4(min(c,vec3(60.)), clamp(uFocus.x*(1./z-uFocus.y),-1.,1.)); }
`;

// Shared body. Materials set these before `shade`.
export const surface = /* glsl */`
  uniform vec3 albedo; uniform float metal, rough, coat, coatRough, grain; uniform vec4 opt;
  vec3 shade(vec3 P, vec3 N, vec3 Nc, vec3 alb, float met, float rgh, float ct, vec3 T, vec2 aniso, float ao){
    vec3 V=normalize(cameraPosition-P);
    float nv=max(dot(N,V),.02); vec3 B=normalize(cross(N,T)); T=cross(B,N);
    vec3 F0=mix(vec3(.04),alb,met), F=F0+(1.-F0)*pow(1.-nv,5.)*(1.-rgh*.75);
    vec3 R=reflect(-V,N);
    float ncv=max(dot(Nc,V),.02), Fc=(.04+.96*pow(1.-ncv,5.))*ct; vec3 Rc=reflect(-V,Nc);
    float sh[${NL}]; sh[0]=shadow(s0,sm[0],sr[0],P,N); sh[1]=shadow(s1,sm[1],sr[1],P,N); sh[2]=1.; sh[3]=1.;
    vec3 dif=vec3(0), spc=vec3(0), cc=vec3(0);
    for(int i=0;i<${NL};i++){
      float s=sh[i];
      dif+=lL[i]*diffuseBox(i,P,N)*s;
      spc+=lL[i]*box(i,P,R,T,B,aniso)*mix(1.,s,.72);
      if(ct>0.) cc+=lL[i]*box(i,P,Rc,T,B,vec2(coatRough))*mix(1.,s,.55);
    }
    if(uPlant>0.){ dif+=tubeD(P,N)*uPlant; spc+=tubeR(P,R,max(aniso.x,aniso.y)+.03)*uPlant; if(ct>0.) cc+=tubeR(P,Rc,coatRough)*uPlant; }
    float so=clamp(ao*1.1,0.,1.);
    vec3 c=alb*(1.-met)*(dif*mix(1.,ao,.6)+.045*ao*(.6+.4*N.y));
    c+=F*(spc*mix(1.,so,.8)+studio(R)*so*(met>.5?1.7:1.));
    c=c*(1.-Fc)+Fc*(cc+studio(Rc)*so);
    return c;
  }
  // Anything sitting between the drums is in their shade.
  float cavity(vec3 P){ float r=length(P.yz); float in_=step(abs(P.x),3.05);
    return mix(1.,mix(.10,1.,smoothstep(1.18,1.74,r)),in_)*mix(.25,1.,smoothstep(-2.6,1.2,P.z)); }
`;

export const generic = /* glsl */`
  void main(){
    vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
    vec3 T=normalize(abs(N.y)<.9?cross(vec3(0,1,0),N):vec3(1,0,0));
    vec3 a=albedo; float r=rough; vec2 an=vec2(rough*rough+.004);
    #ifdef TURNED // lathe-cut nickel: grooves run around the axle
      vec3 X=vec3(1,0,0), ln=normalize(vLN); vec3 rad=normalize(vec3(0,vP.yz-opt.yz)+1e-5);
      float face=smoothstep(.6,.8,abs(N.x)); float g=mix(vL.x,length(vP.yz-opt.yz),face);
      vec3 across=mix(X,rad,face);
      float gr=vn(vec3(g*190.,3.,opt.x))-.5+(vn(vec3(g*61.,9.,opt.x))-.5)*.8;
      N=normalize(N+across*gr*.11*grain);
      T=normalize(cross(N,across)); an=vec2(.012,.20)*mix(1.,1.6,face)*max(grain,.25);
      r+=.05*fbm(vP*9.);
    #endif
    #ifdef BRUSHED // straight-grained plate
      float gb=vn(vec3(vP.y*150.,vP.z*150.,vP.x*3.))-.5; N=normalize(N+vec3(0,gb,gb)*.10*grain);
      T=vec3(1,0,0); an=vec2(.03,.24);
    #endif
    #ifdef CAST
      N=bump(N,vP,1.1,.012); N=bump(N,vP,17.,.022*grain);
    #endif
    float tiny=min(length(fwidth(vN))*.6,.4); an=sqrt(an*an+tiny*tiny); // edges thinner than a pixel glow instead of sparkling
    float ao=cavity(vP);
    #ifdef MAPPED
      vec4 m=texture2D(map,vUv2); a=m.rgb; float mt=m.a<.5?1.:0.;
      vec3 c=shade(vP,N,N,a,mt,mt>.5?.3:rough,coat*(1.-mt),T,vec2(mt>.5?.07:.16),ao);
    #else
      vec3 c=shade(vP,N,normalize(mix(N,normalize(vN)*(gl_FrontFacing?1.:-1.),.5)),a,metal,r,coat,T,an,ao);
    #endif
    #ifdef PLANT
      if(fract(ign(gl_FragCoord.xy)+uFocus.z)>=smoothstep(0.,.03,uPlant)) discard; // while it is still black on black
      c*=smoothstep(0.,.5,uPlant);
    #endif
    gl_FragColor=finish(c);
  }`;

// Drums: enamel with numerals laid on as a thin coat of paint with a rounded edge.
export const drum = /* glsl */`
  uniform sampler2D sdf; uniform mat3 uRot; uniform float uId, uR, uCell, uTile, uHalf;
  float sd(vec2 q, float d){ // q in world units, centred on the numeral
    vec2 u=vec2(q.x/uTile+.5, q.y/uCell+.5); if(u.x<0.||u.x>1.) return -.12;
    return texture2D(sdf,vec2((d+clamp(u.x,.004,.996))/10.,clamp(u.y,.004,.996))).r; }
  void main(){
    vec3 N=normalize(vN), Nc=N; float rr=length(vL.yz);
    vec3 a=albedo; float met=0., r=rough, ct=coat, ao=1.;
    vec3 T=vec3(1,0,0);
    float phi=atan(vL.y,vL.z), k=-phi/${(Math.PI / 5).toFixed(7)}, cell=floor(k+.5), d=mod(cell,10.);
    vec2 q=vec2(vL.x,-(k-cell)*uCell);
    vec3 up=uRot*vec3(0.,cos(phi),-sin(phi));
    float side=smoothstep(.75,.9,abs(normalize(vLN).x));
    // enamel is never perfectly flat
    Nc=bump(N,vL+uId*5.,1.7,.020); Nc=bump(Nc,vL+uId*3.,6.,.008);
    float wear=fbm(vL*vec3(9.,3.,3.)+uId*11.);
    vec3 e=vec3(uId*17.); 
    float s=sd(q,d); bool lit=uId>1.5&&uId<3.5&&d>8.5; if(lit&&uNum<0.) s=-.12;
    float w=fwidth(s)*.75+.0009;
    float ink=smoothstep(-w,w,s+.0014*(vn(vec3(q*38.,d+uId))-.5))*(1.-side);
    if(ink>0.||s>-.03){
      float h=.007; vec2 g=vec2(sd(q+vec2(h,0),d)-sd(q-vec2(h,0),d),sd(q+vec2(0,h),d)-sd(q-vec2(0,h),d))/(2.*h);
      float lip=exp(-pow((s-.006)/.0105,2.));           // rounded shoulder of the paint
      vec2 tilt=-g*lip*.85;
      vec2 brush=vec2(vn(vec3(q.x*46.,q.y*5.,d+uId*3.))-.5,vn(vec3(q.x*38.+9.,q.y*6.,d))-.5)*vec2(.10,.03);
      vec3 Np=normalize(N+(vec3(1,0,0)*(tilt.x+brush.x)+up*(tilt.y+brush.y))*(1.-side));
      N=normalize(mix(N,Np,ink));
      Nc=normalize(mix(Nc,Np,ink));
      ao*=1.-.55*exp(-pow((s+.012)/.012,2.))*(1.-ink);  // contact line under the paint
    }
    vec3 paint=vec3(.80,.735,.615)*(.92+.13*wear)*(.97+.05*vn(vec3(q*70.,d)));
    a=mix(a*(.85+.3*wear),paint,ink);
    r=mix(r,.46,ink); ct=mix(ct,.42,ink);
    // dust
    vec3 dp=vL*72.+uId*9.; float du=h31(floor(dp)); vec3 df=fract(dp)-.5;
    float dust=step(.9965,du)*smoothstep(.34,.12,length(df)); a=mix(a,vec3(.42,.38,.33),dust*.55*(1.-side)); 
    float edgeN=smoothstep(uHalf-.030,uHalf-.012,abs(vL.x))*(1.-side); // enamel worn thin at the rim
    ao*=mix(1.,.35,side)*mix(.3,1.,smoothstep(-1.7,.6,vP.z));
    float cr=mix(.022,.17,ink)+dust*.3;
    vec3 c;
    { vec3 V=normalize(cameraPosition-vP); c=shadeDrum(vP,N,Nc,a,r,ct,cr,T,ao); }
    if(lit&&uNum>0.) c+=vec3(2.,1.5,1.12)*uNum*ink;
    gl_FragColor=finish(c);
  }`;

export const shadeDrum = /* glsl */`
  vec3 shadeDrum(vec3 P, vec3 N, vec3 Nc, vec3 alb, float rgh, float ct, float cr, vec3 T, float ao){
    vec3 V=normalize(cameraPosition-P); vec3 B=normalize(cross(Nc,T)); vec3 T2=cross(B,Nc);
    float ncv=max(dot(Nc,V),.02), Fc=(.045+.955*pow(1.-ncv,5.))*ct; vec3 Rc=reflect(-V,Nc);
    float s0_=shadow(s0,sm[0],sr[0],P,N), s1_=shadow(s1,sm[1],sr[1],P,N);
    vec3 dif=vec3(0), cc=vec3(0);
    for(int i=0;i<${NL};i++){ float s=i==0?s0_:i==1?s1_:1.;
      dif+=lL[i]*diffuseBox(i,P,N)*s; cc+=lL[i]*box(i,P,Rc,T2,B,vec2(cr))*mix(1.,s,.7)*(i==2?.12:1.); } // side card flagged off the drums
    return alb*(dif*mix(1.,ao,.6)+.04*ao)*(1.-Fc)+Fc*(cc+studio(Rc)*ao);
  }`;

// The glass: a flat reflection of the lights, plus the scuffs those lights pick out.
export const glass = /* glsl */`
  uniform sampler2D scuff, dirt; uniform vec2 uHalfG; uniform float uGlare, uGlassA;
  void main(){
    vec3 V=normalize(cameraPosition-vP), N=vec3(0,0,1); if(V.z<0.) discard;
    N=bump(N,vP,.42,.010); N=bump(N,vP,1.6,.0022);
    vec3 R=reflect(-V,N); float F=(.045+.955*pow(1.-max(V.z,.02),5.))*uGlare;
    vec3 c=vec3(0), halo=vec3(0); vec2 uv=vP.xy*.21+.5;
    // the glass sits in front of the focal plane, so its marks are pre-softened by the same amount
    float dg=dot(vP-cameraPosition,uFwd), lod=log2(1.+430.*uGlassA*abs(1.-dg*uFocus.y)*1.5);
    vec4 sc=texture2D(scuff,uv,lod), sc2=texture2D(scuff,uv.yx*1.7+.37,lod), dt=texture2D(dirt,uv,lod);
    for(int i=0;i<2;i++){
      vec3 L=lL[i]*(i==0?1.:.3); float b=box(i,vP,R,vec3(1,0,0),vec3(0,1,0),vec2(.030));
      c+=L*b*F*(1.-.12*dt.b);
      // point on the glass where this light's middle reflects
      vec3 M=vec3(lc[i].xy,2.*vP.z-lc[i].z), D=M-cameraPosition; vec2 g=(cameraPosition+D*((vP.z-cameraPosition.z)/D.z)).xy-vP.xy;
      vec2 along=lu[i].xy; float al=clamp(dot(g,along),-1.6,1.6); g-=along*al; // nearest point of a long light
      float gl=length(g); vec2 gd=g/max(gl,1e-3);
      float near=exp(-gl*1.15);
      float a1=pow(abs(dot(normalize(sc.rg*2.-1.+1e-4),gd)),14.)*sc.b, a2=pow(abs(dot(normalize(sc2.rg*2.-1.+1e-4),gd)),14.)*sc2.b;
      halo+=L*(a1*.034+a2*.012)/(1.+.45*lod)*near*uGlare; 
      halo+=L*(dt.r*.022+dt.g*.0016+.00022)*(near*.8+.03)*uGlare;
    }
    c+=studio(R)*F*.6;
    gl_FragColor=vec4(c+halo,F*.4+dt.r*.12);
  }`;

// ---- lens and print -------------------------------------------------------------------------

export const quad = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;

export const half = /* glsl */`
  precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 px;
  void main(){ vec4 s=vec4(0); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)-.5; vec4 c=texture2D(t,v+o*px); if(c.a>1.) c.a=0.; // above 1 is the riser, already graded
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

// Tone, halation, grain, the little camera's character, and the three stacked observations.
export const print = /* glsl */`
  precision highp float; varying vec2 v;
  uniform sampler2D sharp, soft, acc, bloom, before, after; uniform vec2 res; 
  uniform float H, wAcc, cam, dim, uSeed, expo, base, halo, grit; uniform vec4 rows; // rows: middle top, middle bottom, neighbour height, gap (0..1 from top)
  uniform vec3 flag;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
  vec3 tone(vec3 x){ x*=expo; // filmic shoulder that keeps hue in the red
    float l=max(x.r,max(x.g,x.b)); vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    float p=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); vec3 b=x/max(l,1e-4)*p; b=mix(b,vec3(p),smoothstep(.85,1.05,p)*.9);
    return clamp(mix(a,b,.5),0.,1.); }
  float raw=0.; // how much of this pixel is the riser
  vec3 live(vec2 u){
    vec4 s=texture2D(sharp,u), d=texture2D(soft,u), n=texture2D(acc,u); raw=clamp((mix(s.a,n.a,wAcc)-1.)/7.,0.,1.); float c=s.a>1.?0.:abs(s.a)*H;
    vec3 m=mix(s.rgb,d.rgb,smoothstep(.5,1.6,c)); return mix(m,n.rgb,wAcc); }
  vec3 look(int k, vec2 u){ return k==0?live(u):k==1?texture2D(before,u).rgb:texture2D(after,u).rgb; }
  void main(){
    float y=1.-v.y; int k=0; vec2 u=v; float in_=1.;
    float mid=.5*(rows.x+rows.y);
    if(rows.z>0.){
      if(y<rows.x){ k=1; mid=rows.x-rows.w-rows.z*.5; in_=step(y,rows.x-rows.w)*step(rows.x-rows.w-rows.z,y); }
      else if(y>rows.y){ k=2; mid=rows.y+rows.w+rows.z*.5; in_=step(rows.y+rows.w,y)*step(y,rows.y+rows.w+rows.z); }
    }
    u.y=v.y+mid-.5;
    vec3 c;
    if(cam>.001){ // small sensor, plastic lens
      vec2 q=(u-.5); float asp=res.x/res.y; float r2=dot(q*vec2(1.,1./asp),q*vec2(1.,1./asp)); u=.5+q*(1.+cam*.055*(r2-.12));
      vec2 px=vec2(1.)/res*1.35*cam; vec2 ca=q*.0016*cam;
      vec3 m=look(k,u), b=vec3(0);
      vec3 n1=look(k,u+vec2(px.x,0)),n2=look(k,u-vec2(px.x,0)),n3=look(k,u+vec2(0,px.y)),n4=look(k,u-vec2(0,px.y)); b=(m+n1+n2+n3+n4)*.2;
      vec3 wide=(look(k,u+px*2.6)+look(k,u-px*2.6)+look(k,u+px*vec2(2.6,-2.6))+look(k,u-px*vec2(2.6,-2.6)))*.25;
      b=max(b+(b-wide)*.55*cam,0.); b.r=mix(b.r,look(k,u+ca).r,.5); b.b=mix(b.b,look(k,u-ca).b,.5);
      c=mix(m,b,cam);
    } else c=look(k,u);
    vec3 riser=c; c+=texture2D(bloom,u).rgb*(k==0?.075*halo:0.);
    vec2 vg=v-.5; c*=1.-dot(vg,vg)*mix(.62,.30,cam);
    float fl=smoothstep(flag.y,flag.y*.36,v.y)*mix(1.,smoothstep(1.05,.15,v.x),flag.z); c*=1.-flag.x*fl;
    c=tone(c);
    float l=dot(c,vec3(.3,.59,.11));
    if(cam>.001){ vec3 g=mix(vec3(l),c,.80)*vec3(.985,1.005,.975); g=g*.965+.006; 
      c=mix(c,g,cam); }
    c=pow(c,vec3(1./2.2));
    if(cam>.001) c+=cam*(vn(gl_FragCoord.xy*.6+float(k)*71.+uSeed)-.5)*vec3(.034,.030,.038)*(1.-.6*l);
    if(k==0){ c=max(c*dim,base); c=mix(c,riser,raw); }
    c+=(h(gl_FragCoord.xy+uSeed)-.5)*.018*grit;
    gl_FragColor=vec4(c*in_,1.);
  }`;
