// How the town is painted: the opening chapter's stone, leaf, grass, water and sky, extended to a whole measured city.
// Heights are metres above the river, x is east, z is south. Shadows, shelter and reflections come from plans that follow the aircraft (plans.js).
export const SKY_GLSL = /* glsl */`
uniform sampler2D tNoise; uniform vec3 uSun; uniform float uTime;
const vec3 SUNC = vec3(1.0,.77,.50);
vec3 air(vec3 d){
  float y=max(d.y,0.), mu=max(dot(d,uSun),0.), toSun=clamp(.5+.5*dot(normalize(d.xz+1e-5),normalize(uSun.xz)),0.,1.);
  vec3 hor=mix(vec3(.80,.78,.75),vec3(1.38,1.02,.64),toSun*toSun), mid=mix(vec3(.36,.54,.78),vec3(.78,.78,.74),toSun*toSun);
  vec3 c=mix(mid,hor,exp(-y*8.)); c=mix(c,vec3(.12,.27,.54),1.-exp(-y*2.6));
  mu=min(mu,1.); // callers bend directions without renormalising
  return c+SUNC*(.40*pow(mu,7.)+.9*pow(mu,48.)+2.4*pow(mu,420.));
}
vec3 cloudy(vec3 d, vec3 c){ // mackerel streaks, lit from below on the sunward side
  float y=max(d.y,0.); vec2 p=mat2(.82,.57,-.57,.82)*(d.xz/(y+.09)); p.x+=uTime*.0016;
  float w=texture2D(tNoise,p*vec2(.030,.05)).r, a=texture2D(tNoise,p*vec2(.055,.17)+w*.22).g, b=texture2D(tNoise,p*vec2(.16,.62)+w*.5).r;
  float k=smoothstep(.46,.86,a*.72+b*.34+(w-.5)*.5)*smoothstep(.02,.16,y), mu=.5+.5*dot(d,uSun);
  return mix(c,mix(vec3(.95,.86,.76),vec3(1.40,1.10,.80),mu*mu),k*.78);
}`;
const COMMON = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D tSunlit, tHeight, tGround; uniform float uTap, uLight, uClear; uniform vec3 uPlane; uniform vec2 uWing, uMid; uniform vec4 uLand;
${SKY_GLSL}
const float SIZE=3600.;
vec2 plan(vec2 p){ return p/SIZE+.5; } // the plans repeat; they are true within 1.8 km of uMid
float known(vec2 p){ p=abs(p-uMid); return 1.-smoothstep(1500.,1680.,max(p.x,p.y)); }
float ground(vec3 T){ return textureLod(tGround,((T.xz-uLand.xy)/uLand.z+.5)/uLand.w,0.).r; }
float sunlit(vec3 T, float bias){ // is anything on the way to the sun taller than the ray is here?
  vec2 q=T.xz-uSun.xz/uSun.y*T.y, uv=plan(q); float kn=known(q); if(kn<=0.) return 1.; float s=0.; float r=.62/SIZE;
  vec3 e=T-cameraPosition; float near=1.-smoothstep(60.,240.,length(e)); // softer edges close to, where the plan's own grid would show; fewer looks far off
  if(uLight>.5||near<=0.){ for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)*1.3-.65; s+=1.-smoothstep(.0,.8,textureLod(tSunlit,uv+o*r*uTap,0.).r-T.y-bias); } return mix(1.,s*.25,kn); }
  for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.); s+=1.-smoothstep(near*.4,.8+near*1.4,textureLod(tSunlit,uv+o*r*uTap*(1.+near*.7),0.).r-T.y-bias); } return mix(1.,s/9.,kn); }
float under(vec3 T){ // the shadow of the aircraft
  vec3 d=uPlane-T; float t=dot(d,uSun); if(t<0.||t>160.) return 1.; vec3 p=d-t*uSun; float k=dot(p,p); if(k>9.) return 1.; vec2 w=uWing; vec2 q=vec2(p.x*w.x+p.z*w.y,p.x*-w.y+p.z*w.x); float soft=.06+t*.012; q=abs(q); float a=smoothstep(soft,-soft,max(q.x-.83,q.y-.16)), b=smoothstep(soft,-soft,max(q.x-.06,q.y-.62)); return 1.-.8*max(a,b)*smoothstep(160.,40.,t); }
float shut(vec3 T){ vec2 uv=plan(T.xz); float kn=known(T.xz); if(kn<=0.) return 1.; float a=textureLod(tHeight,uv,2.).r, b=textureLod(tHeight,uv,4.).r; return 1.-kn*(.42*smoothstep(0.,9.,a-T.y)+.26*smoothstep(0.,12.,b-T.y)); }
vec3 skylight(vec3 n){ float s=.5+.5*dot(n,normalize(vec3(uSun.x,.25,uSun.z))); vec3 c=mix(vec3(.40,.52,.70),vec3(.90,.78,.66),s*s); return c*(.55+.45*n.y)+vec3(.16,.14,.07)*max(-n.y*.5+.4,0.); }
vec4 haze(vec3 P, vec3 cam){ // even haze, thickening with distance, and the mist that lies on the river and the meadows until about seven
  vec3 v=P-cam; float t=length(v); vec3 d=v/t; float tau=t/(8200.*uClear)+pow(t/(1480.*uClear),2.5); float H=9., a=exp(-max(P.y,0.)/H), b=exp(-max(cam.y,0.)/H), dy=cam.y-P.y, m=t*(abs(dy)>.5?(a-b)*H/dy:a);
  tau+=m*.00038; float T=exp(-tau); vec3 f=air(normalize(vec3(d.x,.03*length(d.xz),d.z))); return vec4(f*.93*(1.-T),T); }
vec3 hazed(vec3 c, vec3 P, vec3 cam){ vec4 h=haze(P,cam); return c*h.a+h.rgb; }
`;
const VPLAN = /* glsl */`
uniform int uBake; uniform vec3 uSunV, uWin; varying vec3 vT, vP;
void land(vec3 t, vec3 world){ vT=t; vP=world; if(uBake==0){ gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); return; }
  vec2 g=t.xz; if(uBake==1) g-=uSunV.xz/uSunV.y*t.y; gl_Position=vec4((g-uWin.xy)*uWin.z,.9-(t.y+6.)/60.,1.); }`;
const BAKE = 'if(uBake==1||uBake==2){ gl_FragColor=vec4(vT.y,0.,0.,1.); return; }';

export const STONE = { vertexShader: `${VPLAN} attribute vec3 tint, uvm; varying vec3 vN,vC,vU; void main(){ vN=mat3(modelMatrix)*normal; vC=tint; vU=uvm; vec3 w=(modelMatrix*vec4(position,1.)).xyz; land(w,w); }`,
  fragmentShader: /* glsl */`${COMMON} uniform int uBake; varying vec3 vT,vP,vN,vC,vU;
float line(float x,float w,float f){ float d=abs(fract(x)-.5); return smoothstep(.5-w-f,.5-w+f,d)*(1.-smoothstep(.25,.7,f)); }
float bar(float x,float n,float w,float f){ float d=.5-abs(fract(x*n)-.5); f*=n; return mix(1.-smoothstep(w-f,w+f,d),2.*w,smoothstep(.2,.7,f)); }
void main(){ ${BAKE} int id=int(vU.z+.5); vec3 N=normalize(vN), V=normalize(cameraPosition-vP), c=vC; vec2 u=vU.xy; vec2 fw=fwidth(u)+1e-5; float glass=0., rough=1.;
  vec3 st=vec3(.70,.61,.47); vec4 n1=texture2D(tNoise,vec2(vT.x+vT.z,vT.y*.6+vT.z*.3)*.021), n2=texture2D(tNoise,vec2(vT.x+vT.z*.9,vT.y)*.16), n3=texture2D(tNoise,vec2((vT.x+vT.z)*.5,vT.y*.05));
  if(id==4){ // pointed window: lights, tracery, leaded glass
    float L=vC.r*16., asp=vC.b*8., rnd=vC.g>.02?1.:0., y=u.y*asp, r=mix(.46,.5,rnd), s=asp-r, h=y>s?.5*sqrt(max(0.,1.-pow((y-s)/r,mix(1.5,2.,rnd)))):.5, x=abs(u.x-.5), f=fw.x; float inside=1.-smoothstep(h-.02-f,h-.02+f,x);
    float m=bar(u.x,L,.075,f); if(y>s-.1){ m=max(m,bar(u.x+.5/L,L,.06,f)*smoothstep(s-.1,s,y)); m=max(m,bar(y*1.0+abs(fract(u.x*L)-.5)*.35,L*.75,.09,fw.y*asp)); } m=max(m,bar(u.y,asp>3.?4.:2.,.035*(asp>3.?4.:2.)*.5,fw.y)*.9);
    float g=inside*(1.-m); vec2 pane=floor(u*vec2(L*2.,asp*L)); float h1=texture2D(tNoise,pane*.137+.03).r; c=mix(st*(1.-.25*(1.-inside)*step(x,h+.1)),vec3(.020,.026,.032)*(.6+1.2*h1),g); glass=g; N=normalize(N+g*(vec3(h1,texture2D(tNoise,pane*.091+.4).g,h1*.7)-.5)*.10); }
  else if(id==5){ float cx=vC.r*16., cy=vC.g*32., f=fw.x; float m=max(max(bar(u.x,cx,.05,f),bar(u.y,cy,.045,fw.y)),max(1.-smoothstep(.05-f,.05+f,min(u.x,1.-u.x)),1.-smoothstep(.02,.04,abs(u.y-.5)))); vec2 q=floor(vec2(vT.x+vT.z,vT.y)*.7); float h1=texture2D(tNoise,q*.173).r; vec3 room=mix(vec3(.018,.022,.027),vec3(.30,.25,.18),smoothstep(.60,.72,h1)*step(u.y,.42+h1*.6)); c=mix(room,vec3(.72,.69,.62),m); glass=1.-m; N=normalize(N+(vec3(h1,texture2D(tNoise,q*.31).g,.5)-.5)*.05*glass); }
  else if(id==6){ c=vec3(.016,.015,.014)*(1.+u.y); }
  else if(id==8){ // a street front: sashes at an even beat
    vec2 b=vec2(u.x/2.7,(u.y-.6)/3.1), k=floor(b), q=fract(b)-.5; float f=max(fw.x/2.7,fw.y/3.1), w=(1.-smoothstep(.17-f,.17+f,abs(q.x)))*(1.-smoothstep(.27-f,.27+f,abs(q.y+.02))), h1=texture2D(tNoise,(k+floor(vT.z*.05))*.171).r, m=max(bar(q.x+.5,8.,.06,f),1.-smoothstep(.02,.02+f,abs(q.y+.02))); float tr=(1.-smoothstep(.21-f,.21+f,abs(q.x)))*(1.-smoothstep(.32-f,.32+f,abs(q.y)));
    c*=.86+.3*n2.r; c=mix(c,st*.95,(tr-w)*.7); c=mix(c,mix(vec3(.022,.026,.03),vec3(.7,.67,.6),m),w); glass=w*(1.-m); }
  else if(id==1){ float r=line(u.y*13.,.10,fw.y*13.); c*=(.80+.42*n2.g)*(1.-.18*r); c=mix(c,c*vec3(.72,.70,.75),smoothstep(.55,.75,n1.g)*.5); }
  else if(id==2){ float r=line(u.y*3.6,.16,fw.y*3.6); vec2 k=floor(u*vec2(4.,3.6)); float h1=texture2D(tNoise,k*.121).g; float near=1.-smoothstep(.2,.8,fw.x*4.); c*=mix(1.,.62+.76*h1,near*.8)*(.78+.45*n1.r)*(1.-.35*r); c=mix(c,vec3(.23,.21,.10),smoothstep(.60,.78,n1.b*.5+n2.r*.5)*.55); }
  else if(id==3){ float r=line(u.y*4.2,.10,fw.y*4.2); vec2 k=floor(u*vec2(3.,4.2)); float near=1.-smoothstep(.2,.8,fw.x*3.); c*=mix(1.,.72+.56*texture2D(tNoise,k*.131).g,near)*(.8+.4*n1.g)*(1.-.28*r); c=mix(c,vec3(.24,.23,.15),smoothstep(.58,.8,n2.b*n1.r*2.)*.4); rough=.55; }
  else if(id==9){ float r=line(u.x*1.4,.05,fw.x*1.4); c*=(.82+.36*n1.r)*(1.+.25*r); rough=.45; }
  else if(id==7){ c*=.75+.5*texture2D(tNoise,vec2(vT.x*.4,vT.z*.05)).r; rough=.6; }
  else { // ashlar: courses close to, then weather: pale where rain runs, dark under ledges
    float cr=line(u.y*2.6,.045,fw.y*2.6), pr=line(u.x*1.15+.5*floor(u.y*2.6),.022,fw.x*1.15), near=1.-smoothstep(.1,.5,fw.y*2.6); vec2 k=vec2(floor(u.x*1.15+.5*floor(u.y*2.6)),floor(u.y*2.6)); c*=mix(1.,.90+.22*texture2D(tNoise,k*.137).r,near); c*=1.-.16*max(cr,pr); c*=.80+.40*n1.r; c=mix(c,c*vec3(.60,.60,.62),smoothstep(.50,.74,n3.g*.6+n1.g*.45)*.62); }
  float nl=max(dot(N,uSun),0.), s=nl>0.?sunlit(vT+N*.35,.10):0., ao=shut(vT+N*3.); ao*=mix(.72,1.,smoothstep(0.,3.,vT.y-ground(vT)));
  vec3 L=c*.88*(SUNC*6.1*nl*s*under(vT)+skylight(N)*.62*ao+vec3(.20,.17,.08)*max(0.,.6-abs(N.y))*ao*.55);
  vec3 R=reflect(-V,N), H=normalize(V+uSun); float fr=pow(1.-max(dot(N,V),0.),5.);
  if(glass>0.){ vec3 r=R.y>0.?air(R):vec3(.07,.085,.045); L+=glass*(r*(.09+.85*fr)+SUNC*7.*s*pow(max(dot(R,uSun),0.),220.)); }
  if(rough<.9){ L+=air(vec3(R.x,abs(R.y)+.05,R.z))*(.03+.4*fr)*ao*(1.-rough)+SUNC*(1.-rough)*1.1*s*pow(max(dot(N,H),0.),36.); }
  { float l=max(L.r,max(L.g,L.b)); if(l>2.2) L*=(2.2+(l-2.2)/(1.+(l-2.2)*.55))/l; } // glare rolls off
  if(uBake==3){ gl_FragColor=vec4(L,1.); return; }
  gl_FragColor=vec4(max(hazed(L,vP,cameraPosition),0.),0.); }` };


export const TOWN = { vertexShader: `${VPLAN} attribute vec4 face, tint, win; varying vec3 vN,vC; varying vec2 vUv; flat varying vec4 vW; flat varying vec2 vM; void main(){ vN=(face.xyz-128.)/127.; vM=vec2(face.w,tint.w); vC=tint.rgb; vUv=uv; vW=win; land(position,position); }`,
  fragmentShader: /* glsl */`${COMMON} uniform int uBake; uniform float uFade; varying vec3 vT,vP,vN,vC; varying vec2 vUv; flat varying vec4 vW; flat varying vec2 vM;
float line(float x,float w,float f){ float d=abs(fract(x)-.5); return smoothstep(.5-w-f,.5-w+f,d)*(1.-smoothstep(.25,.7,f)); }
float slab(float x,float h,float f){ return clamp((min(x+f*.5,h)-max(x-f*.5,-h))/f,0.,1.); } // how much of a pixel lies within h of 0
float bars(float x,float w,float f){ return mix(slab(fract(x)-.5,w,f)+0.,2.*w,smoothstep(.4,1.,f)); }
float h11(float a,float b){ return fract(sin(a*12.9898+b*78.233)*43758.5453); }
void main(){ ${BAKE} float show=1.;
#ifdef FINE
  show=1.-clamp((length(vP-cameraPosition)-uFade)/110.,0.,1.); if(show<.02) discard;
#endif
  int id=int(vM.x+.5), wt=int(vW.x+.5); float seed=vM.y; vec3 N=normalize(vN), V=normalize(cameraPosition-vP), c=vC; if(dot(N,V)<0.) N=-N; vec2 size=max(vW.yz/20.,.05), u=vUv*size, fw=fwidth(u)+1e-4; float glass=0., rough=1., eave=1.;
  vec4 n1=texture2D(tNoise,vec2(vT.x+vT.z,vT.y*.6+vT.z*.3)*.021), n2=texture2D(tNoise,vec2(vT.x+vT.z*.9,vT.y)*.16), n3=texture2D(tNoise,vec2((vT.x+vT.z)*.5,vT.y*.05)); vec3 st=vec3(.66,.60,.48);
  if(id==1){ float r=line(u.y*13.,.10,fw.y*13.); c*=(.80+.42*n2.g)*(1.-.18*r); c=mix(c,c*vec3(.72,.70,.75),smoothstep(.55,.75,n1.g)*.5); }
  else if(id==2){ float r=line(u.y*3.6,.16,fw.y*3.6); vec2 k=floor(u*vec2(4.,3.6)); float h1=texture2D(tNoise,k*.121).g, near=1.-smoothstep(.2,.8,fw.x*4.); c*=mix(1.,.62+.76*h1,near*.8)*(.78+.45*n1.r)*(1.-.35*r); c=mix(c,vec3(.23,.21,.10),smoothstep(.60,.78,n1.b*.5+n2.r*.5)*.45); }
  else if(id==3){ float r=line(u.y*4.2,.10,fw.y*4.2); vec2 k=floor(u*vec2(3.,4.2)); float near=1.-smoothstep(.2,.8,fw.x*3.); c*=mix(1.,.72+.56*texture2D(tNoise,k*.131).g,near)*(.8+.4*n1.g)*(1.-.28*r); c=mix(c,vec3(.24,.23,.15),smoothstep(.58,.8,n2.b*n1.r*2.)*.4); rough=.55; }
  else if(id==9){ float r=line(u.x*.8,.03,fw.x*.8); c*=(.74+.5*n1.r)*(1.-.14*r)*(.9+.2*n2.g); rough=.82; }
  else if(id==6){ float r=line(u.x*1.1,.05,fw.x*1.1); c*=(.86+.24*n1.r)*(1.-.2*r); rough=.7; }
  else if(id==5){ float r=max(line(u.y*.55,.018,fw.y*.55),line(u.x*.42,.014,fw.x*.42)); c*=(.82+.36*n1.r)*(1.-.22*r)*(.93+.14*n2.g); c=mix(c,c*.66,smoothstep(.50,.74,n3.g*.6+n1.g*.45)*.4); }
  else if(id==4){ c*=.88+.22*n1.r; c=mix(c,c*vec3(.72,.71,.68),smoothstep(.54,.74,n3.g*.6+n1.g*.45)*.45); }
  else { float cr=line(u.y*2.6,.045,fw.y*2.6), pr=line(u.x*1.15+.5*floor(u.y*2.6),.022,fw.x*1.15), near=1.-smoothstep(.1,.5,fw.y*2.6); vec2 k=vec2(floor(u.x*1.15+.5*floor(u.y*2.6)),floor(u.y*2.6)); c*=mix(1.,.90+.22*texture2D(tNoise,k*.137).r,near); c*=1.-.16*max(cr,pr); c*=.80+.40*n1.r; c=mix(c,c*vec3(.60,.60,.62),smoothstep(.50,.74,n3.g*.6+n1.g*.45)*.62); }
  float floors=vW.w; if(wt>0&&vUv.y>0.&&vUv.y<floors){ // openings, set back in the wall
    vec2 cell=floor(vUv); vec2 p=(fract(vUv)-vec2(.5,.52))*size, hs=vec2(.50,.265*size.y); float trim=.13, deep=.13, h1=h11(cell.x+seed,cell.y*3.1), lights=2., rows=4., arch=0.; vec3 frame=vec3(.72,.69,.62), sur=st, body=vec3(-1.); bool ground=cell.y<.5;
    if(wt==1){ if(ground&&h1>.70){ hs=vec2(.47,1.03); p.y=vUv.y*size.y-1.03; lights=1.; rows=1.; float q=fract(h1*37.); body=q<.25?vec3(.03,.05,.09):q<.45?vec3(.20,.03,.025):q<.65?vec3(.03,.09,.055):q<.8?vec3(.42,.40,.34):vec3(.025); } }
    else if(wt==3){ hs=vec2(.40*size.x,.27*size.y); trim=0.; deep=.22; lights=3.; rows=1.; frame=vec3(.10,.10,.105); if(fract(seed*.37)>.55) frame=vec3(.60,.60,.58); }
    else if(wt==4){ hs=vec2(.72,.235*size.y); lights=3.; rows=2.; frame=st*.9; trim=.17; deep=.16; }
    else if(wt==5){ if(ground){ hs=vec2(.44*size.x,.36*size.y); p.y+=.07*size.y; lights=2.; rows=1.; trim=.10; float q=h11(seed,floor(vUv.x*.34)); sur=q<.3?vec3(.05,.07,.10):q<.5?vec3(.05,.10,.07):q<.7?vec3(.20,.05,.04):q<.85?vec3(.55,.52,.45):vec3(.04); frame=sur; c=mix(c,sur,step(vUv.y,.98)*.92); } }
    else if(wt==6){ hs=vec2(.5*size.x-.045,.37*size.y); p.y-=.05*size.y; trim=0.; deep=.10; lights=1.; rows=1.; frame=vec3(.30,.31,.32); }
    else if(wt==7){ hs=vec2(.60,.44*size.y); lights=2.; rows=7.; trim=.10; deep=.3; frame=vec3(.16,.13,.10); }
    else if(wt==2){ hs=vec2(min(1.6,.33*size.x),.33*size.y); lights=3.; rows=3.; trim=.22; deep=.3; arch=1.; frame=st; }
    vec3 Tn=vec3(-N.z,0.,N.x); vec2 vt=vec2(dot(V,Tn),V.y)/max(dot(V,N),.18), g=p-vt*deep; float far=smoothstep(.10,.45,max(fw.x,fw.y));
    vec2 o=hs, og=hs; if(arch>.5){ float s=hs.y-hs.x*1.25, a=(p.y-s)/(hs.x*1.25), b=(g.y-s)/(hs.x*1.25); o.x*=a>0.?sqrt(max(0.,1.-pow(a,1.6))):1.; og.x*=b>0.?sqrt(max(0.,1.-pow(b,1.6))):1.; }
    float open=slab(p.x,o.x,fw.x)*slab(p.y,o.y,fw.y), in2=slab(g.x,og.x,fw.x)*slab(g.y,og.y,fw.y), around=trim>0.?slab(p.x,o.x+trim,fw.x)*slab(p.y,o.y+trim,fw.y):0.; c=mix(c,sur*(.86+.2*n2.r),max(0.,around-open)*.85);
    vec2 w=g/(hs*2.)+.5; vec2 wf=fw/(hs*2.); float bar=max(bars(w.x*lights+.5,.055*lights*.5,wf.x*lights),bars(w.y*rows+.5,.05*rows*.35,wf.y*rows)); if(body.x>=0.) bar=0.; float pane=h11(floor(w.x*lights)+cell.x*7.+seed,floor(w.y*rows)+cell.y*5.);
    vec3 room=mix(vec3(.018,.022,.027),vec3(.30,.26,.19),step(.72,h1)*step(w.y,.35+h1*.7)*.8); room=mix(room,vec3(.42,.40,.36),step(h1,.13)*step(.5+.35*pane*0.,w.y)); vec3 inner=mix(room,frame,bar); if(body.x>=0.) inner=body*(.85+.3*n2.g);
    vec3 jamb=c*.62; inner=mix(jamb,inner,mix(in2,1.,far)); c=mix(c,inner,open); glass=body.x>=0.?0.:open*(1.-bar)*mix(in2,1.,far); N=normalize(N+(vec3(pane,h1,fract(pane*7.))-.5)*.05*glass*(1.-far)); }
  if(wt>0) eave=mix(.70,1.,smoothstep(0.,.9,(floors-vUv.y)*size.y));
  float gy=ground(vT), nl=max(dot(N,uSun),0.), s=nl>0.?sunlit(vT+N*.35,.10)*under(vT):0., ao=shut(vT+N*3.)*mix(.70,1.,smoothstep(0.,3.,vT.y-gy))*eave;
  vec3 L=c*.88*(SUNC*6.1*nl*s+skylight(N)*.62*ao+vec3(.20,.17,.08)*max(0.,.6-abs(N.y))*ao*.55);
  vec3 R=reflect(-V,N), H=normalize(V+uSun); float fr=pow(1.-max(dot(N,V),0.),5.);
  if(glass>0.){ vec3 r=R.y>0.?air(R):vec3(.07,.085,.045); L+=glass*(r*(.09+.85*fr)+SUNC*7.*s*pow(max(dot(R,uSun),0.),220.)); }
  if(rough<.9){ L+=air(vec3(R.x,abs(R.y)+.05,R.z))*(.03+.4*fr)*ao*(1.-rough)+SUNC*(1.-rough)*1.1*s*pow(max(dot(N,H),0.),36.); }
  { float l=max(L.r,max(L.g,L.b)); if(l>2.2) L*=(2.2+(l-2.2)/(1.+(l-2.2)*.55))/l; } // glare rolls off
  if(uBake==3){ gl_FragColor=vec4(L,1.); return; }
  gl_FragColor=vec4(max(hazed(L,vP,cameraPosition),0.),show); }` };
// Parked and moving cars, punts apart: paint, glass, rubber
export const CARS = { vertexShader: `${VPLAN} attribute vec4 inst; attribute vec4 paint; attribute vec4 part; varying vec3 vN,vC; varying float vG; void main(){ float c=cos(inst.w), s=sin(inst.w); vec3 p=position; vec3 w=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c)+inst.xyz; vN=vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c); vG=part.x; vC=part.x>.5?vec3(.02,.025,.03):part.y>.5?vec3(.02):part.z>.5?vec3(.7,.66,.55):paint.rgb; land(w,w); }`,
  fragmentShader: /* glsl */`${COMMON} uniform int uBake; varying vec3 vT,vP,vN,vC; varying float vG; void main(){ ${BAKE} vec3 N=normalize(vN), V=normalize(cameraPosition-vP), R=reflect(-V,N); float s=sunlit(vT+N*.2,.15)*under(vT), fr=pow(1.-max(dot(N,V),0.),5.), ao=shut(vT+vec3(0.,1.,0.)); vec3 L=vC*(SUNC*6.*max(dot(N,uSun),0.)*s+skylight(N)*.7*ao); L+=air(vec3(R.x,abs(R.y)+.02,R.z))*(.05+.6*fr)*ao*(.6+.4*vG)+SUNC*2.6*s*pow(max(dot(R,uSun),0.),160.); if(uBake==3){ gl_FragColor=vec4(L,1.); return; } gl_FragColor=vec4(max(hazed(L,vP,cameraPosition),0.),0.); }` };

export const LEAVES = { vertexShader: /* glsl */`${COMMON} ${VPLAN} attribute vec3 corner; attribute vec4 leaf, inst; attribute vec2 kind; attribute float rank; uniform float uNear, uBakeKeep; varying vec3 vC,vSunny,vSky,vFog; varying vec2 vUv; varying float vA,vClear;
  // light and haze are worked out at the corners of each card, not in every leaf: crowns are many layers deep
  void main(){ float h=inst.z, a=fract(kind.y*97.)*6.283, c=cos(a), s=sin(a); vec3 root=vec3(inst.x,inst.w,inst.y);
    float keep=uBake==0?min(1.,uNear*(.45+h*.045)/sqrt(dot(cameraPosition-root,cameraPosition-root)+1.)):uBakeKeep; if(rank>keep){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float grow=min(4.2,(1.+.10*(1.-keep))/sqrt(keep))*mix(1.,smoothstep(keep,keep*.72,rank),step(keep,.999));
    mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 p=r*(position*h*vec3(.92+.2*kind.y,1.,1.08-.2*kind.y)); vec3 vN=r*normal; vA=leaf.w; vec3 w=p+root;
    vec3 f=uBake==0?normalize(cameraPosition-w):uBake==1?uSunV:vec3(0.,1.,.001), R=normalize(cross(vec3(0.,1.,0.),f)), U=cross(f,R); if(kind.x>.5&&kind.x<1.5&&uBake<2){ U=vec3(0.,1.,0.); }
    float sway=sin(uTime*1.1+w.x*.21+position.y*9.)*.05, q=leaf.z+sway, cq=cos(q), sq=sin(q); vec2 k=corner.xy*leaf.xy*h*grow; k=mat2(cq,sq,-sq,cq)*k; vec3 o=(R*k.x+U*k.y); w+=o; if(vA>0.) vN=normalize(vN+(o/max(max(leaf.x,leaf.y)*h*grow,.01))*.62-f*.10); float up=w.y-inst.w;
    vUv=(corner.xy*.47+.5)*.5+.5*vec2(mod(corner.z,2.),floor(corner.z*.5));
    float K=kind.x; vec3 g=K<.5?vec3(.085,.122,.030):K<1.5?vec3(.135,.160,.058):K<2.5?vec3(.066,.098,.030):K<3.5?vec3(.080,.125,.036):K<4.5?vec3(.052,.026,.022):vec3(.080,.120,.034);
    vC=mix(g,g*(K>3.5&&K<4.5?vec3(1.3):vec3(1.28,1.10,1.0)),kind.y*kind.y)*(.82+.36*fract(kind.y*5.7)); land(w,w); vSunny=vSky=vFog=vec3(0.); vClear=1.; if(uBake==1||uBake==2) return;
    if(uBake==0){ float m=length(k)*3.+.5; if(any(greaterThan(abs(gl_Position.xy),gl_Position.ww+m*2.5))) return; } // a card wholly off the picture needs no light
    bool wood=vA<0.; vec3 N=normalize(vN), V=normalize(cameraPosition-w), Rf=reflect(-V,N); float ao=wood?.5:vA*(.62+.38*smoothstep(0.,7.,up)), sun=sunlit(w+N*.5,1.3), nl=dot(N,uSun), wrap=pow(max(nl*.72+.28,0.),1.25), back=pow(max(dot(-V,uSun),0.),3.);
    vSunny=SUNC*5.6*wrap*sun*mix(.30,1.,ao)+skylight(N)*.72*ao*(.5+.5*shut(w+vec3(0.,4.,0.))); vSky=wood?vec3(0.):vec3(1.12,1.18,.42)*SUNC*(1.3*back+.32*max(-nl,0.))*sun;
    if(uBake==0){ vec4 fog=haze(w,cameraPosition); vFog=fog.rgb; vClear=fog.a; vFog+=wood?vec3(0.):air(vec3(Rf.x,abs(Rf.y),Rf.z))*.011*ao*vClear; } }`,
  fragmentShader: /* glsl */`precision highp float; uniform int uBake; uniform sampler2D tLeaf; varying vec3 vT,vP,vC,vSunny,vSky,vFog; varying vec2 vUv; varying float vA,vClear;
  void main(){ float a=1., tone=.5; vec3 c=vC; if(vA<0.) c=vec3(.10,.078,.055); else { vec4 t=texture2D(tLeaf,vUv); vec2 px=fwidth(vUv)*512.; float lod=max(0.,log2(max(px.x,px.y))); a=t.a*(1.+lod*.30); a=clamp((a-.42)/max(fwidth(a),.08)+.5,0.,1.); if(a<.04) discard; tone=t.r; }
    ${BAKE} c*=.22+1.5*tone*tone+.35*tone; vec3 L=c*(vSunny+vSky*(.4+.6*tone)); if(uBake==3){ gl_FragColor=vec4(L,1.); return; } gl_FragColor=vec4(max(L*vClear+vFog,0.),a); }` };


export const GROUND = { vertexShader: `${VPLAN} varying vec3 vN; void main(){ vN=normal; land(position,position); }`,
  fragmentShader: /* glsl */`${COMMON} uniform int uBake; uniform sampler2D tMap, tWater, tWaves, tTop, tFar, tWide; uniform vec4 uWide, uRun; uniform vec2 uRunL; varying vec3 vP,vT,vN;
  float seg(vec2 p,vec2 c,vec2 h){ p=abs(p-c)-h; return max(p.x,p.y); }
  float digit(vec2 p,int n){ // painted figures, 3 m wide and 9 m long, as seven strokes
    float d=1e3; bool a=n!=4&&n!=1, b=n!=5&&n!=6, c=n!=2, e=n==2||n==6||n==8||n==0, f=n!=1&&n!=2&&n!=3&&n!=7, g=n!=0&&n!=1&&n!=7, h=n!=1&&n!=4&&n!=7;
    if(a) d=min(d,seg(p,vec2(0.,4.1),vec2(1.5,.4))); if(g) d=min(d,seg(p,vec2(0.),vec2(1.5,.4))); if(h) d=min(d,seg(p,vec2(0.,-4.1),vec2(1.5,.4)));
    if(b) d=min(d,seg(p,vec2(1.1,2.),vec2(.4,2.5))); if(c) d=min(d,seg(p,vec2(1.1,-2.),vec2(.4,2.5))); if(f) d=min(d,seg(p,vec2(-1.1,2.),vec2(.4,2.5))); if(e) d=min(d,seg(p,vec2(-1.1,-2.),vec2(.4,2.5))); return d; }
  float paint(vec2 r){ // the marks on the runway: r.x along it from the middle, r.y across. -> metres outside the nearest one
    float d=1e3, L=uRunL.x-abs(r.x), s=sign(r.x), y=r.y*-s, w=abs(r.y); // L metres in from the end; y to the right of someone landing there
    d=min(d,abs(w-21.6)-.45); d=min(d,max(max(abs(mod(r.x,50.)-25.)-15.,w-.45),75.-L)); d=min(d,abs(L-1.2)-.9);
    float k=clamp(floor((w-1.8)/3.6),0.,4.); d=min(d,max(abs(L-21.)-15.,abs(w-1.8-k*3.6-1.8)-.9)); // piano keys
    d=min(d,max(abs(L-400.)-25.,abs(w-9.)-4.)); d=min(d,max(abs(L-150.)-11.,abs(w-10.)-1.5)); d=min(d,max(abs(L-600.)-11.,abs(w-10.)-1.5));
    vec2 q=vec2(y,L-56.); bool east=s>0.; d=min(d,digit(q+vec2(2.6,0.),east?2:0)); d=min(d,digit(q-vec2(2.6,0.),east?3:5)); return d; }
  void main(){ if(uBake==1||uBake==2){ gl_FragColor=vec4(vT.y,0.,0.,1.); return; } vec3 T=vP, V=normalize(cameraPosition-vP); vec2 q=T.xz; float dist=length(cameraPosition-vP), px=max(fwidth(q.x),fwidth(q.y));
    vec4 n1=texture2D(tNoise,q*(9./1180.)), n2=texture2D(tNoise,q*(55./1180.)+n1.r*.2), n3=texture2D(tNoise,q*(366./1180.)), n4=texture2D(tNoise,q*(2242./1180.)); vec2 qj=q+(n3.rg-.5)*.5, uv=plan(qj), wv=(qj-uWide.xy)/uWide.z; bool home=uv.x>.001&&uv.x<.999&&uv.y>.001&&uv.y<.999, off=!home&&(uWide.w<.5||wv.x<.001||wv.x>.999||wv.y<.001||wv.y>.999); vec4 m; // the centre has its own drawing, the rest of the survey is drawn as it comes near, and past that are fields
    vec2 gx=dFdx(q)/SIZE, gy=dFdy(q)/SIZE; if(home){ m=textureGrad(tMap,uv,gx,gy); m.a=textureGrad(tWater,uv,gx,gy).r; } else if(!off){ m=mix(vec4(.35,.2,.75,1.),textureGrad(tFar,uv,gx,gy),known(q)); m.a=textureLod(tWide,wv,0.).r; } else m=vec4(1.,0.,1.,1.);
    float sd=(m.a-.5)*32.+(n3.r-.5)*.5, wet=1.-smoothstep(-.08-px*.4,.08+px*.4,sd); vec3 c;
    float sun=sunlit(T,.3), ao=shut(T); vec3 N=normalize(vN*1.2+vec3((n4.r-.5)*.5+(n3.r-.5)*.35,1.,(n4.g-.5)*.5+(n3.g-.5)*.35)); vec3 light=SUNC*6.4*max(dot(N,uSun),0.)*sun*under(T)+skylight(vec3(0.,1.,0.))*.66*ao;
    { float r=smoothstep(.38,.62,m.r), g=smoothstep(.38,.62,m.g), b=smoothstep(.38,.62,m.b), lawn=r*(1.-g)*(1.-b), path=g*(1.-r)*(1.-b), road=r*g*(1.-b), mead=b*(1.-r)*(1.-g), farm=r*b*(1.-g), pave=g*b*(1.-r), rail=r*g*b;
      vec3 yard=mix(vec3(.085,.125,.036),mix(vec3(.17,.15,.105),vec3(.24,.21,.165),n4.g),smoothstep(.50,.60,n2.g*.62+n3.r*.42))*(.72+.5*n3.g); c=yard; // back gardens: grass, beds, a bit of patio
      float grass=(.72+.40*n2.r+.26*(n3.g-.5)+.30*(n4.b-.5)*(1.-smoothstep(.1,.6,px)));
      vec3 tall=mix(vec3(.105,.140,.036),vec3(.205,.195,.070),smoothstep(.36,.66,n1.r*.55+n2.g*.5))*grass; tall=mix(tall,vec3(.33,.29,.10),smoothstep(.62,.72,n3.b*n2.g*1.6)*.35); c=mix(c,tall,mead);
      float str=sin(q.x*3.14159/2.6); str=str/(abs(str)+.18+px*2.); vec3 mown=vec3(.105,.175,.038)*(.90+.13*str*(1.-smoothstep(.8,2.6,px)))*(.84+.32*n2.r+.10*(n4.g-.5)); mown=mix(mown,vec3(.165,.180,.060),smoothstep(.5,.75,n1.b)*.5); c=mix(c,mown,lawn);
      vec3 gravel=vec3(.42,.355,.255)*(.82+.24*n3.r+.2*n4.r); c=mix(c,gravel,path); c=mix(c,vec3(.125,.12,.118)*(.90+.10*n3.r+.18*(n2.r-.35)),road); { vec2 cell=floor(q/vec2(210.,170.)+n1.rg*.25+vec2(0.,floor(q.x/210.)*.37)); float k=fract(sin(dot(cell,vec2(12.98,78.23)))*43758.5), a=k*3.14; float rows=sin(dot(q,vec2(cos(a),sin(a)))*3.14159/1.6); rows*=1.-smoothstep(.3,1.3,px); vec3 crop=k<.3?vec3(.235,.205,.085):k<.65?vec3(.115,.150,.040):k<.85?vec3(.185,.185,.066):vec3(.175,.140,.095); crop*=(.80+.36*n2.r)*(1.+.10*rows); c=mix(c,crop,farm); }
      { vec2 s=q*vec2(1.25,1.6); float j=1.-smoothstep(.04,.09+px,min(abs(fract(s.x)-.5),abs(fract(s.y+.5*floor(s.x))-.5))*.7); c=mix(c,vec3(.33,.295,.235)*(.80+.3*n3.r+.10*n4.r)*(1.-.16*j*(1.-smoothstep(.1,.5,px))),pave); c=mix(c,vec3(.27,.235,.20)*(.7+.6*n4.r),rail); }
      if(uRunL.x>0.&&!home){ vec2 e=q-uRun.xy, r=vec2(dot(e,uRun.zw),dot(e,vec2(-uRun.w,uRun.z))); float edge=max(abs(r.x)-uRunL.x,abs(r.y)-uRunL.y); if(edge<8.){ float on=1.-smoothstep(-px*.5,px*.5+.1,edge); vec2 sl=abs(fract(r/vec2(7.5,7.5))-.5); float jt=(1.-smoothstep(.0,.012+px*.1,.5-max(sl.x,sl.y)))*(1.-smoothstep(.2,1.,px)), rub=exp(-pow((uRunL.x-abs(r.x)-380.)/190.,2.))*exp(-r.y*r.y/46.);
        vec3 slab=vec3(.255,.25,.235)*(.80+.24*n2.r+.18*n3.r)*(1.-.22*jt)*(1.-.55*rub*(.6+.6*n4.r)); float pw=max(px,.12); slab=mix(slab,vec3(.80,.79,.75)*(.86+.2*n4.g),clamp(.5-paint(r)/pw,0.,1.)*(1.-.4*rub)); c=mix(c,slab,on); lawn*=1.-on; mead*=1.-on; farm*=1.-on; } }
      c=mix(c,vec3(.10,.085,.05),smoothstep(1.4,.2,sd)*(1.-wet)*.65);
      float dew=(lawn+mead+farm*.6)*pow(1.-max(V.y,0.),4.)*.55; c=c*light; c+=air(vec3(-V.x,.25,-V.z))*dew*.16*ao+SUNC*dew*sun*pow(max(dot(normalize(V+uSun),vec3(0.,1.,0.)),0.),5.)*.5; }
    if(wet>0.){ // the river: green-brown, slow, and mostly made of what stands beside it
      float t=uTime*.012; vec2 f=vec2(.10,-1.); vec4 w1=texture2D(tWaves,q*(24./1180.)+f*t*.6+n1.rg*.6), w2=texture2D(tWaves,mat2(.8,.6,-.6,.8)*q*.071+f*t*1.4), w3=texture2D(tWaves,q*(366./1180.)+f*t*3.);
      float breeze=smoothstep(.38,.70,n1.g*.6+n2.g*.45), amp=mix(.011,.036,breeze); vec2 s=((w1.xy-.5)*1.1+(w2.xy-.5)*1.5+(w3.xy-.5)*1.5*(1.-smoothstep(.2,1.2,px)))*6.*amp; vec3 Nw=normalize(vec3(-s.x,1.,-s.y)); float nv=max(dot(Nw,V),.02), fr=.03+.97*pow(1.-nv,4.4);
      vec3 R=reflect(-V,Nw); R.y=max(R.y,.05); R=normalize(R); vec3 r=air(R)*1.04; float hit=0.; float st=1.2, far=mix(1.34,1.65,uLight); int steps=uLight>.5?8:13; for(int i=0;i<steps;i++){ vec3 Q=T+R*st; float h=textureLod(tHeight,plan(Q.xz),0.).r; float k=smoothstep(.0,.9,h-Q.y)*(1.-hit); if(k>0.){ r=mix(r,textureLod(tTop,plan(Q.xz),1.).rgb*vec3(.78,.80,.72),k*(1.-hit)); hit=max(hit,k); } st*=far; }
      vec3 bed=mix(vec3(.030,.040,.018),vec3(.075,.072,.032),smoothstep(-3.5,0.,sd)*.7+.3*n2.r)*(light*.55+.06); vec3 w=mix(bed,r*vec3(.90,.95,.86),clamp(fr*1.35+.08,0.,1.));
      vec3 H=normalize(V+uSun); float g=pow(max(dot(normalize(vec3(-s.x*3.2,1.,-s.y*3.2)),H),0.),260.)*sun; vec2 sq=mat2(.83,.56,-.56,.83)*q*2.2+(n3.rg-.5)*3.; vec2 cell=floor(sq), jf=fract(sq)-.5; jf+=(texture2D(tNoise,cell*.083).rg-.5)*.9; float hs=texture2D(tNoise,cell*.0371+.013).r*.5+texture2D(tNoise,cell*.0613+.4).g*.5, tw=sin(uTime*(2.+hs*5.)+hs*170.); float spark=smoothstep(.60,.72,hs+.10*tw*tw*tw)*smoothstep(.36,.05,length(jf))*(.25+.75*breeze)*mix(.25,1.,sun); // ripples steep enough to find the sun
      w+=SUNC*(g*7.+spark*3.4*(1.-smoothstep(.35,1.6,px))+breeze*sun*.05); w*=mix(1.,.62,smoothstep(-1.1,0.,sd)); c=mix(c,w,wet); }
    c=hazed(c,vP,cameraPosition); float a=smoothstep(1300.,2400.,dist)*(1.-smoothstep(3400.,6200.,dist)); // woods and fields, just made out, on the way to the horizon
    if(a>0.){ float w=texture2D(tNoise,q*.0011).r*.6+texture2D(tNoise,q*.0053).g*.45; c*=1.-a*(.17*smoothstep(.47,.60,w)+.05*smoothstep(.45,.6,n1.r)); }
    gl_FragColor=vec4(max(c,0.),0.); }` };


export const SKY = { vertexShader: 'varying vec3 vD; uniform mat4 uInv; uniform mat3 uRot; void main(){ vec4 p=uInv*vec4(position.xy,1.,1.); vD=uRot*(p.xyz/p.w); gl_Position=vec4(position.xy,1.,1.); }',
  fragmentShader: /* glsl */`precision highp float; ${SKY_GLSL} varying vec3 vD;
  void main(){ vec3 d=normalize(vD), c=cloudy(d,air(d)); float a=atan(d.x,-d.z), e=d.y/length(d.xz); vec3 f=air(normalize(vec3(d.x,.03*length(d.xz),d.z)));
    for(int i=0;i<3;i++){ float k=float(i), u=a*(.42+.2*k)+k*.37, r=texture2D(tNoise,vec2(u,.13+.31*k)).r, s=texture2D(tNoise,vec2(u*7.,.6+.2*k)).g, g=texture2D(tNoise,vec2(u*31.,.2)).r; float top=.0155-.0052*k+.017*(r-.42)+.0055*(s-.4)+.0022*(g-.5);
      float cell=floor(a*(24.+9.*k)), x=fract(a*(24.+9.*k))-.5, h=fract(sin(cell*12.98+k*4.1)*4375.5); if(h>.86){ float w=mix(.03,.085,fract(h*37.)), up=.004+.014*fract(h*91.); if(fract(h*53.)>.5) top=max(top,.012-.004*k+up*step(abs(x),w)+.003*step(abs(abs(x)-w*.85),w*.16)); else top=max(top,.012-.004*k+up*1.5*max(0.,1.-abs(x)/w)); }
      float m=smoothstep(top+.0007,top-.0007,e); c=mix(c,mix(vec3(.30,.33,.33),f*.97,max(mix(.90,.74,k*.5),1.-smoothstep(.0,.012,e))),m); } // the rest of the town, and the Gogs beyond, in the haze
    vec3 high=mix(vec3(1.00,.83,.72),vec3(.235,.375,.56),smoothstep(.0,1.,d.y));
    c=mix(c,high*1.25,smoothstep(.10,.26,d.y)*0.);
    gl_FragColor=vec4(max(e<.0?f*.97:c,0.),0.); }` };

