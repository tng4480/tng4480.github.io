// Cambridge at half past five in midsummer. The sun has just cleared the roofs in the north east; we are
// flying south along the river. Buildings, bridges and trees are geometry. Before the first frame the whole
// town is drawn twice in plan: once from the sun (who stands in whose shadow) and once from above (what the
// river sees when it looks up, and how shut-in each patch of ground is).
import * as THREE from 'three';
import { Kit, CHUNKS, CHUNK, rng } from './kit.js';
import { TOWN, riverX, riverW } from './river.js';
import { buildTown, paintGround, plantTrees, drifting } from './cambridge.js';
import { leafTexture, growTrees } from './foliage.js';

const D = Math.PI / 180, el = 19 * D, az = -114 * D; // height; bearing right of due south
export const SUN = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
const X0 = -590, W = 1180;

export const SKY_GLSL = /* glsl */`
uniform sampler2D tNoise; uniform vec3 uSun; uniform float uTime;
const vec3 SUNC = vec3(1.0,.77,.50);
vec3 air(vec3 d){
  float y=max(d.y,0.), mu=max(dot(d,uSun),0.), toSun=clamp(.5+.5*dot(normalize(d.xz+1e-5),normalize(uSun.xz)),0.,1.);
  vec3 hor=mix(vec3(.98,.82,.66),vec3(1.40,1.02,.62),toSun*toSun), mid=mix(vec3(.52,.66,.80),vec3(.90,.82,.70),toSun*toSun);
  vec3 c=mix(mid,hor,exp(-y*8.)); c=mix(c,vec3(.20,.36,.58),1.-exp(-y*2.1));
  return c+SUNC*(.40*pow(mu,7.)+.9*pow(mu,48.)+2.4*pow(mu,420.));
}
vec3 cloudy(vec3 d, vec3 c){ // mackerel streaks, lit from below on the sunward side
  float y=max(d.y,0.); vec2 p=mat2(.82,.57,-.57,.82)*(d.xz/(y+.09)); p.x+=uTime*.0016;
  float w=texture2D(tNoise,p*vec2(.030,.05)).r, a=texture2D(tNoise,p*vec2(.055,.17)+w*.22).g, b=texture2D(tNoise,p*vec2(.16,.62)+w*.5).r;
  float k=smoothstep(.46,.86,a*.72+b*.34+(w-.5)*.5)*smoothstep(.02,.16,y), mu=.5+.5*dot(d,uSun);
  return mix(c,mix(vec3(.95,.86,.76),vec3(1.40,1.10,.80),mu*mu),k*.50);
}`;
const COMMON = /* glsl */`
precision highp float; precision highp sampler2D;
uniform vec2 uOrigin; uniform sampler2D tSunlit, tHeight; uniform float uTap;
${SKY_GLSL}
const float TOWN=${TOWN.toFixed(1)}, X0=${X0.toFixed(1)}, WID=${W.toFixed(1)};
vec2 plan(vec2 xq){ return vec2((xq.x-X0)/WID,xq.y/TOWN); }
float sunlit(vec3 T, float bias){ // is anything on the way to the sun taller than the ray is here?
  vec2 G=T.xz-vec2(uSun.x,-uSun.z)/uSun.y*T.y, uv=plan(G); if(uv.x<.002||uv.x>.998) return 1.; float s=0.; vec2 r=vec2(.42)/vec2(WID,TOWN);
  for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.); s+=1.-smoothstep(.0,.8,textureLod(tSunlit,uv+o*r*uTap,0.).r-T.y-bias); } return s/9.; }
float shut(vec3 T){ vec2 uv=plan(T.xz); float a=textureLod(tHeight,uv,3.).r, b=textureLod(tHeight,uv,5.).r; return 1.-.42*smoothstep(0.,9.,a-T.y)-.26*smoothstep(0.,12.,b-T.y); }
vec3 skylight(vec3 n){ float s=.5+.5*dot(n,normalize(vec3(uSun.x,.25,uSun.z))); vec3 c=mix(vec3(.40,.52,.70),vec3(.90,.78,.66),s*s); return c*(.55+.45*n.y)+vec3(.16,.14,.07)*max(-n.y*.5+.4,0.); }
vec3 hazed(vec3 c, vec3 P, vec3 cam){ // even haze, plus the mist that lies on the river and the meadows until about seven
  vec3 v=P-cam; float t=length(v); vec3 d=v/t; float tau=t/5200.+pow(t/610.,2.5); float H=9., a=exp(-max(P.y,0.)/H), b=exp(-cam.y/H), dy=cam.y-P.y, m=t*(abs(dy)>.5?(a-b)*H/dy:a);
  tau+=m*.00075; float T=exp(-tau); vec3 f=air(normalize(vec3(d.x,.03*length(d.xz),d.z))); return mix(f*.97,c,T); }
`;
const VPLAN = /* glsl */`
uniform int uBake; uniform float uShift; uniform vec3 uSunV; varying vec3 vT, vP;
void land(vec3 t, vec3 world){ vT=t; vP=world; if(uBake==0){ gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); return; }
  vec2 g=t.xz; if(uBake==1) g-=vec2(uSunV.x,-uSunV.z)/uSunV.y*t.y; g.y+=uShift; gl_Position=vec4((g.x+${(-X0).toFixed(1)})/${W.toFixed(1)}*2.-1.,g.y/${TOWN.toFixed(1)}*2.-1.,1.-t.y/45.,1.); }`;
const BAKE = 'if(uBake==1||uBake==2){ gl_FragColor=vec4(vT.y,0.,0.,1.); return; }';

const STONE = { vertexShader: `${VPLAN} uniform vec2 uOrigin; attribute vec3 tint, uvm; varying vec3 vN,vC,vU; void main(){ vN=mat3(modelMatrix)*normal; vC=tint; vU=uvm; vec3 t=vec3(position.x,position.y,-position.z); if(modelMatrix[3].y>.0005){ vec3 w=(modelMatrix*vec4(position,1.)).xyz; t=vec3(w.x+uOrigin.x,w.y,uOrigin.y-w.z); } land(t,(modelMatrix*vec4(position,1.)).xyz); }`,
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
  float nl=max(dot(N,uSun),0.), s=nl>0.?sunlit(vT+N*.35,.10):0., ao=shut(vT+N*3.); ao*=mix(.72,1.,smoothstep(0.,3.,vT.y));
  vec3 L=c*.88*(SUNC*6.1*nl*s+skylight(N)*.62*ao+vec3(.20,.17,.08)*max(0.,.6-abs(N.y))*ao*.55);
  vec3 R=reflect(-V,N), H=normalize(V+uSun); float fr=pow(1.-max(dot(N,V),0.),5.);
  if(glass>0.){ vec3 r=R.y>0.?air(R):vec3(.07,.085,.045); L+=glass*(r*(.09+.85*fr)+SUNC*30.*s*pow(max(dot(R,uSun),0.),90.)); }
  if(rough<.9){ L+=air(vec3(R.x,abs(R.y)+.05,R.z))*(.03+.4*fr)*ao*(1.-rough)+SUNC*(1.-rough)*1.1*s*pow(max(dot(N,H),0.),36.); }
  if(uBake==3){ gl_FragColor=vec4(L,1.); return; }
  gl_FragColor=vec4(max(hazed(L,vP,cameraPosition),0.),0.); }` };

const LEAVES = { vertexShader: /* glsl */`${VPLAN} attribute vec3 corner; attribute vec4 leaf, inst; attribute vec2 kind; uniform float uTime; varying vec3 vN,vC; varying vec2 vUv; varying float vA,vTone;
  void main(){ float a=inst.w*6.283, c=cos(a), s=sin(a), h=inst.z; mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 p=r*(position*h*vec3(.92+.2*kind.y,1.,1.08-.2*kind.y)); vN=r*normal; vA=leaf.w; vTone=kind.y;
    vec3 w=(modelMatrix*vec4(p+vec3(inst.x,0.,inst.y),1.)).xyz;
    vec3 f=uBake==0?normalize(cameraPosition-w):uBake==1?uSunV:vec3(0.,1.,.001), R=normalize(cross(vec3(0.,1.,0.),f)), U=cross(f,R); if(kind.x>.5&&kind.x<1.5&&uBake<2){ U=vec3(0.,1.,0.); }
    float sway=sin(uTime*1.1+w.x*.21+position.y*9.)*.05, q=leaf.z+sway, cq=cos(q), sq=sin(q); vec2 k=corner.xy*leaf.xy*h; k=mat2(cq,sq,-sq,cq)*k; vec3 o=(R*k.x+U*k.y); w+=o; p+=o; if(vA>0.) vN=normalize(vN+(o/max(max(leaf.x,leaf.y)*h,.01))*.62-f*.10);
    vUv=(corner.xy*.47+.5)*.5+.5*vec2(mod(corner.z,2.),floor(corner.z*.5));
    float K=kind.x; vec3 g=K<.5?vec3(.085,.122,.030):K<1.5?vec3(.135,.160,.058):K<2.5?vec3(.066,.098,.030):K<3.5?vec3(.080,.125,.036):K<4.5?vec3(.052,.026,.022):vec3(.080,.120,.034);
    vC=mix(g,g*(K>3.5&&K<4.5?vec3(1.3):vec3(1.28,1.10,1.0)),kind.y*kind.y)*(.82+.36*fract(kind.y*5.7)); land(vec3(p.x+inst.x,p.y,-(p.z+inst.y)),w); }`,
  fragmentShader: /* glsl */`${COMMON} uniform int uBake; uniform sampler2D tLeaf; varying vec3 vT,vP,vN,vC; varying vec2 vUv; varying float vA,vTone;
  void main(){ float a=1., tone=.5; vec3 c=vC; bool wood=vA<0.; if(wood) c=vec3(.10,.078,.055); else { vec4 t=texture2D(tLeaf,vUv); vec2 px=fwidth(vUv)*512.; float lod=max(0.,log2(max(px.x,px.y))); a=t.a*(1.+lod*.30); a=clamp((a-.42)/max(fwidth(a),.08)+.5,0.,1.); if(a<.04) discard; tone=t.r; }
    ${BAKE} vec3 N=normalize(vN), V=normalize(cameraPosition-vP); float ao=wood?.5:vA*(.62+.38*smoothstep(0.,7.,vT.y));
    float s=sunlit(vT+N*.5,1.3), nl=dot(N,uSun), wrap=pow(max(nl*.72+.28,0.),1.25), back=pow(max(dot(-V,uSun),0.),3.);
    c*=.22+1.5*tone*tone+.35*tone; vec3 L=c*(SUNC*5.6*wrap*s*mix(.30,1.,ao)+skylight(N)*.72*ao*(.5+.5*shut(vT+vec3(0.,4.,0.)))); L+=wood?vec3(0.):c*vec3(1.12,1.18,.42)*SUNC*(1.3*back+.32*max(-nl,0.))*s*(.4+.6*tone);
    L+=wood?vec3(0.):air(reflect(-V,N)*vec3(1.,sign(reflect(-V,N).y),1.))*.022*ao*tone;
    if(uBake==3){ gl_FragColor=vec4(L,1.); return; } gl_FragColor=vec4(max(hazed(L,vP,cameraPosition),0.),a); }` };

const GROUND = { vertexShader: `uniform vec2 uOrigin; varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: /* glsl */`${COMMON} uniform sampler2D tMap, tWaves, tTop; varying vec3 vP;
  void main(){ vec3 T=vec3(vP.x+uOrigin.x,0.,uOrigin.y-vP.z), V=normalize(cameraPosition-vP); vec2 q=T.xz; float dist=length(cameraPosition-vP), px=max(fwidth(q.x),fwidth(q.y));
    vec4 n1=texture2D(tNoise,q*(9./TOWN)), n2=texture2D(tNoise,q*(55./TOWN)+n1.r*.2), n3=texture2D(tNoise,q*(366./TOWN)), n4=texture2D(tNoise,q*(2242./TOWN)); vec2 uv=plan(q+(n3.rg-.5)*.5); bool off=uv.x<.002||uv.x>.998; vec4 m=texture2D(tMap,uv); if(off) m=vec4(0.,0.,1.,1.);
    float sd=(m.a-.5)*32.+(n3.r-.5)*.5, wet=1.-smoothstep(-.08-px*.4,.08+px*.4,sd); vec3 c;
    float sun=sunlit(T,.05), ao=off?1.:shut(T); vec3 N=normalize(vec3((n4.r-.5)*.5+(n3.r-.5)*.35,1.,(n4.g-.5)*.5+(n3.g-.5)*.35)); vec3 light=SUNC*6.4*max(dot(N,uSun),0.)*sun+skylight(vec3(0.,1.,0.))*.66*ao;
    { float lawn=smoothstep(.45,.55,m.r)*(1.-smoothstep(.3,.6,m.g)), path=smoothstep(.4,.6,m.g)*(1.-smoothstep(.3,.6,m.r)), road=smoothstep(.4,.6,m.g)*smoothstep(.4,.6,m.r), mead=smoothstep(.4,.6,m.b);
      vec3 yard=mix(vec3(.20,.18,.145),vec3(.12,.135,.055),smoothstep(.42,.58,n1.g+n2.r*.3-.15))*(.7+.6*n3.r); c=yard;
      float grass=(.72+.40*n2.r+.26*(n3.g-.5)+.30*(n4.b-.5)*(1.-smoothstep(.1,.6,px)));
      vec3 tall=mix(vec3(.105,.140,.036),vec3(.205,.195,.070),smoothstep(.36,.66,n1.r*.55+n2.g*.5))*grass; tall=mix(tall,vec3(.33,.29,.10),smoothstep(.62,.72,n3.b*n2.g*1.6)*.35); c=mix(c,tall,mead);
      float str=sin(q.x*3.14159/2.6); str=str/(abs(str)+.18+px*2.); vec3 mown=vec3(.105,.175,.038)*(.90+.13*str*(1.-smoothstep(.8,2.6,px)))*(.84+.32*n2.r+.10*(n4.g-.5)); mown=mix(mown,vec3(.165,.180,.060),smoothstep(.5,.75,n1.b)*.5); c=mix(c,mown,lawn);
      vec3 gravel=vec3(.42,.355,.255)*(.82+.24*n3.r+.2*n4.r); c=mix(c,gravel,path); c=mix(c,vec3(.125,.12,.118)*(.85+.3*n3.r),road); c=mix(c,vec3(.10,.085,.05),smoothstep(1.4,.2,sd)*(1.-wet)*.65);
      float dew=(lawn+mead)*pow(1.-max(V.y,0.),4.)*.55; c=c*light; c+=air(vec3(-V.x,.25,-V.z))*dew*.16*ao+SUNC*dew*sun*pow(max(dot(normalize(V+uSun),vec3(0.,1.,0.)),0.),5.)*.5; }
    if(wet>0.){ // the river: green-brown, slow, and mostly made of what stands beside it
      float t=uTime*.012; vec2 f=vec2(.10,-1.); vec4 w1=texture2D(tWaves,q*(24./TOWN)+f*t*.6+n1.rg*.6), w2=texture2D(tWaves,mat2(.8,.6,-.6,.8)*q*.071+f*t*1.4), w3=texture2D(tWaves,q*(366./TOWN)+f*t*3.);
      float breeze=smoothstep(.38,.70,n1.g*.6+n2.g*.45), amp=mix(.011,.036,breeze); vec2 s=((w1.xy-.5)*1.1+(w2.xy-.5)*1.5+(w3.xy-.5)*1.5*(1.-smoothstep(.2,1.2,px)))*6.*amp; vec3 Nw=normalize(vec3(-s.x,1.,s.y)); float nv=max(dot(Nw,V),.02), fr=.03+.97*pow(1.-nv,4.4);
      vec3 R=reflect(-V,Nw); R.y=max(R.y,.05); R=normalize(R); vec3 r=air(R)*1.04; float hit=0.; float st=1.2; for(int i=0;i<13;i++){ vec3 Q=T+vec3(R.x,R.y,-R.z)*st; float h=textureLod(tHeight,plan(Q.xz),0.).r; float k=smoothstep(.0,.9,h-Q.y)*(1.-hit); if(k>0.){ r=mix(r,textureLod(tTop,plan(Q.xz),1.).rgb*vec3(.78,.80,.72),k*(1.-hit)); hit=max(hit,k); } st*=1.34; }
      vec3 bed=mix(vec3(.030,.040,.018),vec3(.075,.072,.032),smoothstep(-3.5,0.,sd)*.7+.3*n2.r)*(light*.55+.06); vec3 w=mix(bed,r*vec3(.90,.95,.86),clamp(fr*1.35+.08,0.,1.));
      vec3 H=normalize(V+uSun); float g=pow(max(dot(normalize(vec3(-s.x*3.2,1.,s.y*3.2)),H),0.),260.)*sun; vec2 sq=mat2(.83,.56,-.56,.83)*q*2.2+(n3.rg-.5)*3.; vec2 cell=floor(sq), jf=fract(sq)-.5; jf+=(texture2D(tNoise,cell*.083).rg-.5)*.9; float hs=texture2D(tNoise,cell*.0371+.013).r*.5+texture2D(tNoise,cell*.0613+.4).g*.5, tw=sin(uTime*(2.+hs*5.)+hs*170.); float spark=smoothstep(.60,.72,hs+.10*tw*tw*tw)*smoothstep(.36,.05,length(jf))*(.25+.75*breeze)*mix(.25,1.,sun); // ripples steep enough to find the sun
      w+=SUNC*(g*7.+spark*3.4*(1.-smoothstep(.35,1.6,px))+breeze*sun*.05); w*=mix(1.,.62,smoothstep(-1.1,0.,sd)); c=mix(c,w,wet); }
    c=hazed(c,vP,cameraPosition); float a=smoothstep(480.,1000.,dist)*(1.-smoothstep(2400.,5200.,dist)); // woods and fields, just made out, on the way to the horizon
    if(a>0.){ float w=texture2D(tNoise,q*.0011).r*.6+texture2D(tNoise,q*.0053).g*.45; c*=1.-a*(.17*smoothstep(.47,.60,w)+.05*smoothstep(.45,.6,n1.r)); }
    gl_FragColor=vec4(max(c,0.),0.); }` };

const SKY = { vertexShader: 'varying vec3 vD; uniform mat4 uInv; uniform mat3 uRot; void main(){ vec4 p=uInv*vec4(position.xy,1.,1.); vD=uRot*(p.xyz/p.w); gl_Position=vec4(position.xy,1.,1.); }',
  fragmentShader: /* glsl */`precision highp float; ${SKY_GLSL} varying vec3 vD;
  void main(){ vec3 d=normalize(vD), c=cloudy(d,air(d)); float a=atan(d.x,-d.z), e=d.y/length(d.xz); vec3 f=air(normalize(vec3(d.x,.03*length(d.xz),d.z)));
    for(int i=0;i<3;i++){ float k=float(i), u=a*(.42+.2*k)+k*.37, r=texture2D(tNoise,vec2(u,.13+.31*k)).r, s=texture2D(tNoise,vec2(u*7.,.6+.2*k)).g, g=texture2D(tNoise,vec2(u*31.,.2)).r; float top=.0155-.0052*k+.017*(r-.42)+.0055*(s-.4)+.0022*(g-.5);
      float cell=floor(a*(24.+9.*k)), x=fract(a*(24.+9.*k))-.5, h=fract(sin(cell*12.98+k*4.1)*4375.5); if(h>.86){ float w=mix(.03,.085,fract(h*37.)), up=.004+.014*fract(h*91.); if(fract(h*53.)>.5) top=max(top,.012-.004*k+up*step(abs(x),w)+.003*step(abs(abs(x)-w*.85),w*.16)); else top=max(top,.012-.004*k+up*1.5*max(0.,1.-abs(x)/w)); }
      float m=smoothstep(top+.0007,top-.0007,e); c=mix(c,mix(vec3(.30,.33,.33),f*.97,max(mix(.90,.74,k*.5),1.-smoothstep(.0,.012,e))),m); } // the rest of the town, and the Gogs beyond, in the haze
    // Both cameras see this high sky when we pass under the quad.
    vec3 high=mix(vec3(1.00,.83,.72),vec3(.235,.375,.56),smoothstep(.0,1.,d.y));
    c=mix(c,high*1.25,smoothstep(.10,.26,d.y));
    gl_FragColor=vec4(max(e<.0?f*.97:c,0.),0.); }` };

const load = url => new THREE.TextureLoader().loadAsync(url).then(t => { t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false; return t; });
export const breathe = () => document.hidden ? null : new Promise(r => setTimeout(r)); // a hidden tab's timers crawl, and nobody is watching it
let since = 0; const pause = async () => { if (performance.now() - since < 7) return; await breathe(); since = performance.now(); }; // only when this slice is used up

export async function createWorld(renderer, small) {
  const [noise, waves] = await Promise.all([load('assets/noise.png'), load('assets/waves.png')]); await breathe();
  since = performance.now(); const town = await buildTown(pause), blocks = []; for (const b of town.bins) { blocks.push(town.geometry(b)); await pause(); }
  await breathe(); const stand = plantTrees(town.solid, small); await breathe(); const trees = growTrees(stand, small); await breathe();
  const N = small ? 1024 : 2048, cv = document.createElement('canvas'); cv.width = cv.height = N; const px = paintGround(cv, X0, W, town.solid); await breathe();
  for (let j = 0; j < N; j++) { const q = (j + .5) / N * TOWN, x = riverX(q), w = riverW(q) / 2, sl = 1 / Math.hypot(1, (riverX(q + 1) - riverX(q - 1)) / 2); for (let i = 0; i < N; i++) px[(j * N + i) * 4 + 3] = Math.max(0, Math.min(255, 127.5 + (Math.abs((i + .5) / N * W + X0 - x) - w) * sl * 255 / 32)); } cv.width = cv.height = 0;
  const map = new THREE.DataTexture(new Uint8Array(px.buffer), N, N); map.wrapT = THREE.RepeatWrapping; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
  const rt = (n, format, mips) => new THREE.WebGLRenderTarget(n, n, { format, type: THREE.HalfFloatType, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: mips, wrapT: THREE.RepeatWrapping });
  const lit = rt(small ? 2048 : 4096, THREE.RedFormat, false), high = rt(small ? 1024 : 2048, THREE.RedFormat, true), top = rt(small ? 512 : 1024, THREE.RGBAFormat, true);
  const uniforms = { uOrigin: { value: new THREE.Vector2() }, uTime: { value: 0 }, uSun: { value: SUN }, uSunV: { value: SUN }, uTap: { value: small ? 1.3 : 1 }, uBake: { value: 0 }, uShift: { value: 0 }, tNoise: { value: noise }, tWaves: { value: waves }, tMap: { value: map }, tLeaf: { value: leafTexture() }, tSunlit: { value: null }, tHeight: { value: null }, tTop: { value: null }, uInv: { value: new THREE.Matrix4() }, uRot: { value: new THREE.Matrix3() } };
  const mk = (s, o) => new THREE.ShaderMaterial({ ...s, uniforms, ...o }), stone = mk(STONE, { side: THREE.DoubleSide }), leaves = mk(LEAVES, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const scene = new THREE.Scene(), built = [], tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const sky = new THREE.Mesh(tri, mk(SKY, { depthTest: false, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -10;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6400, 6400).rotateX(-Math.PI / 2), mk(GROUND)); ground.renderOrder = 5; scene.add(sky, ground); // drawn last: most of it is behind something
  blocks.forEach((g, i) => { if (!g.index.count) return; const m = new THREE.Mesh(g, stone); m.chunk = i; scene.add(m); built.push(m); }); trees.forEach(({ g, chunk }) => { const m = new THREE.Mesh(g, leaves); m.chunk = chunk; m.renderOrder = 2; scene.add(m); built.push(m); });
  { // both kinds of leaf, everything else once: compiled in parallel before anything asks for them
    const cam = new THREE.Camera(); renderer.compile(scene, cam); leaves.blending = THREE.NoBlending; leaves.alphaToCoverage = false; await renderer.compileAsync(scene, cam); }
  { // plan drawings
    sky.visible = ground.visible = false; for (const m of built) m.frustumCulled = false; const cam = new THREE.Camera(), auto = renderer.autoClear; renderer.autoClear = false; leaves.blending = THREE.NoBlending; leaves.alphaToCoverage = false;
    for (const [mode, target] of [[1, lit], [2, high], [3, top]]) { uniforms.uBake.value = mode; renderer.setRenderTarget(target); renderer.setClearColor(0, 1); renderer.clear(); for (const s of mode === 1 ? [-TOWN, 0, TOWN] : [0]) { uniforms.uShift.value = s; renderer.render(scene, cam); } if (mode === 1) uniforms.tSunlit.value = lit.texture; if (mode === 2) uniforms.tHeight.value = high.texture; await breathe(); }
    uniforms.tTop.value = top.texture; uniforms.uBake.value = 0; renderer.setRenderTarget(null); renderer.autoClear = auto; sky.visible = ground.visible = true; for (const m of built) m.frustumCulled = true; leaves.blending = THREE.CustomBlending; leaves.alphaToCoverage = true; leaves.needsUpdate = true; }
  // a few punts already out, poled gently upstream
  const pk = new Kit(); drifting(pk); const pg = pk.geometries()[0], R = rng(3), punts = [[402, -2.5], [482, 2.2], [556, -1.6], [606, 2.6], [640, -2.8], [735, .8], [288, 1.6], [236, -2], [812, 1.5], [1010, 0]].map(([q, o]) => { const m = new THREE.Mesh(pg, stone); m.q = q; m.o = o; m.v = .45 + R() * .3; scene.add(m); return m; });
  return { scene, uniforms, built,
    update(camera, x, q, time) {
      const near = ((q % TOWN) + TOWN) % TOWN; uniforms.uOrigin.value.set(x, near); uniforms.uTime.value = time; uniforms.uInv.value.copy(camera.projectionMatrixInverse); uniforms.uRot.value.setFromMatrix4(camera.matrixWorld);
      const lap = c => c + TOWN * Math.round((near + 270 - c) / TOWN); // always the copy of each stretch that lies ahead; the change happens in thick haze
      for (const m of built) { const c = (m.chunk + .5) * CHUNK; m.position.set(-x, 0, near - (lap(c) - c)); }
      for (const m of punts) { const at = lap(m.q + 34 * Math.sin(time * m.v / 34 + m.q)), dir = Math.cos(time * m.v / 34 + m.q) > 0 ? 0 : Math.PI, px = riverX(at) + m.o; m.position.set(px - x, .001, near - at); m.rotation.y = -Math.atan((riverX(at + 1) - riverX(at - 1)) / 2) + dir; }
    },
    environment() { // the aircraft is lit by the same sky, and by a sunlit town under it
      const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { tNoise: uniforms.tNoise, uSun: uniforms.uSun, uTime: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vP; ${SKY_GLSL} void main(){ vec3 d=normalize(vP), a=cloudy(d,air(d)-SUNC*2.4*pow(max(dot(d,uSun),0.),420.)); vec3 g=mix(vec3(.17,.17,.085),vec3(.70,.62,.50),pow(clamp(1.-abs(d.y),0.,1.),4.))*(.7+.6*texture2D(tNoise,d.xz*.4).r); gl_FragColor=vec4(mix(g,a,smoothstep(-.03,.03,d.y))*vec3(1.05,1.,.94),1.); }` });
      s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m)); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0, .1, 50).texture; p.dispose(); return t; } };
}
