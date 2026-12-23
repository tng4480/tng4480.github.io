var Wt=class{constructor(t){let o=this.g=t.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});if(!o)throw new Error("WebGL2 is not available");if(this.float=!!o.getExtension("EXT_color_buffer_float")||!!o.getExtension("EXT_color_buffer_half_float"),!this.float)throw new Error("Float targets are not available");this.aniso=o.getExtension("EXT_texture_filter_anisotropic"),this.par=o.getExtension("KHR_parallel_shader_compile"),o.bindVertexArray(o.createVertexArray())}begin(t,o){let{g:r}=this,n=r.createProgram(),s=[[r.VERTEX_SHADER,t],[r.FRAGMENT_SHADER,o]].map(([l,w])=>{let p=r.createShader(l);return r.shaderSource(p,w),r.compileShader(p),r.attachShader(n,p),p});return r.linkProgram(n),{p:n,sh:s,u:{}}}async ready(t){let{g:o}=this;if(this.par)for(;!o.getProgramParameter(t.p,this.par.COMPLETION_STATUS_KHR);)await new Promise(r=>setTimeout(r,8));if(!o.getProgramParameter(t.p,o.LINK_STATUS))throw new Error(t.sh.map(r=>o.getShaderInfoLog(r)).join(`
`)+o.getProgramInfoLog(t.p));for(let r=0,n=o.getProgramParameter(t.p,o.ACTIVE_UNIFORMS);r<n;r++){let s=o.getActiveUniform(t.p,r);t.u[s.name]=[o.getUniformLocation(t.p,s.name),s.type]}return t}tex({w:t,h:o,data:r=null,source:n=null,internal:s,format:l,type:w,mips:p=!1,max:y=1}){let{g:i}=this,d=i.createTexture();return i.bindTexture(i.TEXTURE_2D,d),n?i.texImage2D(i.TEXTURE_2D,0,i.RGBA8,i.RGBA,i.UNSIGNED_BYTE,n):i.texImage2D(i.TEXTURE_2D,0,s,t,o,0,l,w,r),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MAG_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,p?i.LINEAR_MIPMAP_LINEAR:i.LINEAR),p&&i.generateMipmap(i.TEXTURE_2D),y>1&&this.aniso&&i.texParameterf(i.TEXTURE_2D,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,y),d}update(t,o){let{g:r}=this;r.bindTexture(r.TEXTURE_2D,t),r.texImage2D(r.TEXTURE_2D,0,r.RGBA8,r.RGBA,r.UNSIGNED_BYTE,o),r.generateMipmap(r.TEXTURE_2D)}target(t,o,r=!1){let{g:n}=this,s=this.tex({w:t,h:o,internal:n.RGBA16F,format:n.RGBA,type:n.HALF_FLOAT,mips:r}),l=n.createFramebuffer();return n.bindFramebuffer(n.FRAMEBUFFER,l),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,s,0),{t:s,f:l,w:t,h:o}}free(t){t&&(this.g.deleteTexture(t.t),this.g.deleteFramebuffer(t.f))}draw(t,o,r,n,s){let{g:l}=this;l.bindFramebuffer(l.FRAMEBUFFER,o?o.f:null),l.viewport(0,0,r,n),l.useProgram(t.p);let w=0;for(let p in s){let y=t.u[p];if(!y)continue;let[i,d]=y,m=s[p];d===l.SAMPLER_2D?(l.activeTexture(l.TEXTURE0+w),l.bindTexture(l.TEXTURE_2D,m),l.uniform1i(i,w++)):d===l.FLOAT?l.uniform1f(i,m):d===l.FLOAT_VEC2?l.uniform2fv(i,m):d===l.FLOAT_VEC3?l.uniform3fv(i,m):l.uniform4fv(i,m)}l.drawArrays(l.TRIANGLES,0,3)}};var ze=a=>1.438+.0108/(a*a),ue=(()=>{let a=[.3,-1,-.7],t=Math.hypot(...a);return a.map(o=>o/t)})(),wt=(a,t,o,r)=>Math.exp(-.5*((a-t)/(a<t?o:r))**2);function je(a){let t=1.056*wt(a,599.8,37.9,31)+.362*wt(a,442,16,26.7)-.065*wt(a,501.1,20.4,26.2),o=.821*wt(a,568.8,46.9,40.5)+.286*wt(a,530.9,16.3,31.1),r=1.217*wt(a,437,11.8,36)+.681*wt(a,459,26,13.8);return[3.2406*t-1.5372*o-.4986*r,-.9689*t+1.8758*o+.0415*r,.0557*t-.204*o+1.057*r]}function Yt(a,t,o,r,n){let s=-(a*o+t*r),l=1-n*n*(1-s*s);if(l<0)return null;let w=n*s-Math.sqrt(l);return[n*a+w*o,n*t+w*r]}function Ze(a,t){let o=Math.sqrt(1-a*a)/t,r=Math.sqrt(1-o*o),n=(a-t*r)/(a+t*r),s=(r-t*a)/(r+t*a);return(n*n+s*s)/2}var ft={n:2048,a:-7,b:1.5};function _e(){let{n:a,a:t,b:o}=ft,r=(o-t)/a,n=new Float32Array(a*4),s=[0,1,2].map(()=>new Float64Array(a)),[l,w,p]=ue,y=Math.hypot(w,p),i=w/y,d=p/y,m=l*l,E=40,F=Array.from({length:E},(g,A)=>410+270*(A+.5)/E),R=F.map(je),h=[0,1,2].map(g=>R.reduce((A,q)=>A+q[g],0)),P=24e3,B=2/P,S=B/(r*-d);F.forEach((g,A)=>{let q=ze(g/1e3),K=Math.sqrt((q*q-m)/(1-m));for(let J=0;J<P;J++){let c=-1+(J+.5)*B,v=-d*c,T=i*c,k=Math.sqrt(1-c*c),ut=v-i*k,Q=T-d*k,tt=Yt(i,d,ut,Q,1/K);if(!tt)continue;let z=k,I=-2*(ut*tt[0]+Q*tt[1]),it=ut+tt[0]*I,L=Q+tt[1]*I,H=Yt(tt[0],tt[1],-it,-L,K);if(!H||H[1]>=-.001)continue;let O=it+H[0]*(-1-L)/H[1],$=Math.floor((O-t)/r);if($<0||$>=a)continue;let Rt=(1-Ze(z,K))**2*S;for(let dt=0;dt<3;dt++)s[dt][$]+=Rt*R[A][dt]/h[dt]}});let N=i/-d,at=1/-d,U=[N-at,N+at];for(let g=0;g<a;g++){let A=t+(g+.5)*r;if(A<U[0]||A>U[1])for(let q=0;q<3;q++)s[q][g]+=1}for(let g=0;g<a;g++){let A=t+(g+.5)*r,q=(.012+.012*Math.abs(A))/r,K=Math.ceil(q*3),J=0;for(let c=-K;c<=K;c++){let v=Math.exp(-.5*(c/q)**2),T=Math.min(a-1,Math.max(0,g+c));J+=v;for(let k=0;k<3;k++)n[g*4+k]+=v*s[k][T]}for(let c=0;c<3;c++)n[g*4+c]=Math.max(0,n[g*4+c]/J);n[g*4+3]=1}return n}function qe(a){let t=ze(.55),o=[];for(let y=1;y<=24;y++){let i=1.0508*y/24,d=i,m=-(a-1.42),E=Math.hypot(d,m);d/=E,m/=E;let F=a-1.42,R=F*m,h=-R-Math.sqrt(R*R-F*F+1.42*1.42),P=d*h,B=F+m*h,S=Yt(d,m,P/1.42,B/1.42,1/t),N=-2*(P*S[0]+B*S[1]),at=P+S[0]*N,U=B+S[1]*N,g=Yt(S[0],S[1],-at/1.42,-U/1.42,t);o.push([at+g[0]*(-1.42-U)/g[1],i])}let r=0,n=0,s=0,l=0,w=0;for(let[y,i]of o)r+=y*y,n+=y**4,s+=y**6,l+=y*i,w+=y**3*i;let p=r*s-n*n;return[(l*s-w*n)/p,(w*r-l*n)/p]}var Mt={paper:"#e6e9ec",line:"#0b0b0d",half:.075};var Pe=a=>[1,3,5].map(t=>(parseInt(a.slice(t,t+2),16)/255).toFixed(6)).join(","),Je=Pe(Mt.paper),Qe=Pe(Mt.line),vt=a=>{let t=String(+a.toFixed(6));return/[.e]/.test(t)?t:t+"."},Ft=`#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`,de=a=>`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define SPP ${a}
out vec4 outColor;
uniform sampler2D tPage, tWord, tCaustic, tOrder;
uniform vec4 uPage;            // left, top, width, height of the typeset area
uniform float uDensity;        // its texels per line
uniform vec2 uRes, uShift, uJit;
uniform vec3 uEye, uX, uY, uZ; // camera
uniform float uTan, uAperture, uFocus, uSeed, uRod, uHalf, uFade, uStill;
uniform vec4 uWord;            // amount, lens fit a, lens fit b, height
uniform float uWordX, uInk;
uniform float uPrint, uTitle, uTitleY;  // words written so far; whether the title is ours to draw yet
uniform vec4 uBar, uLast; uniform float uBarOn, uHold, uGrid; // the last highlight as it turns into a line: x0, x1, middle, half height; where it was
const float R = ${vt(1.42)}, CH = .11, PI = 3.14159265;
const vec3 SUN = vec3(${ue.map(vt).join(",")});

float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), u = fract(p); u = u*u*(3.-2.*u); return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }

// ---- the room ----
vec3 room(vec3 d){
  float up = clamp(d.z, 0., 1.);
  vec3 c = mix(vec3(.085,.10,.125), vec3(.30,.35,.42), smoothstep(-.1, .95, up));
  // a wide, soft window up the page and a dimmer opening behind the reader
  vec2 w = vec2(d.x / max(d.y, .02), d.z / max(d.y, .02));
  float win = step(.02, d.y) * smoothstep(2.2, 1.5, abs(w.x + .35)) * smoothstep(.40, .62, w.y) * smoothstep(2.7, 1.3, w.y);
  c += win * vec3(3.6, 3.75, 3.9);
  vec2 v = vec2(d.x / max(-d.y, .02), d.z / max(-d.y, .02));
  c += step(.02, -d.y) * smoothstep(2.6, 1.6, abs(v.x - .4)) * smoothstep(1.0, 2.2, v.y) * smoothstep(5.5, 2.6, v.y) * vec3(.75, .80, .88);
  float s = max(dot(d, -SUN), 0.);
  c += vec3(1., .95, .88) * (90. * smoothstep(.99965, .9999, s) + 1.6 * pow(s, 600.));
  return c;
}

bool rim = false; // set while tracing near the rod's edge, where a real rod shows a second, upside-down image
// ---- the page ----
vec3 page(vec2 p, vec2 gx, vec2 gy){
  float dy = p.y - uRod;
  vec3 ca = textureLod(tCaustic, vec2((dy / R - ${vt(ft.a)}) / ${vt(ft.b-ft.a)}, .5), max(0., log2(length(gy) / R * ${vt(ft.n/(ft.b-ft.a))}))).rgb;
  // follow the light back up to the rod to see whether it met glass here or passed an end
  float at = p.x - SUN.x / SUN.z * R * .9, spread = .08 + .10 * abs(dy), ends = smoothstep(uHalf + spread, uHalf - spread - .04, abs(at));
  float lip = smoothstep(.16, .0, abs(abs(at) - uHalf + .06)) * step(dy, .4 * R) * step(-3.2 * R, dy);
  vec3 lit = mix(vec3(1.), ca, ends) * (1. - .35 * lip);
  float fall = .62 + .55 * smoothstep(-30., 16., p.y * .8 - p.x * .55);
  float near = abs(p.x) < uHalf ? exp(-dy * dy / (R * R * .20)) : 0.;
  vec3 light = vec3(.555,.576,.598) * (1. - .06 * near + .30 * uWord.x * near) + vec3(.262,.246,.218) * fall * lit;

  vec2 uv = vec2(p.x - uPage.x, uPage.y - p.y) / uPage.zw;
  vec3 t = vec3(0.);
  vec2 sc = 1. / uPage.zw;
  if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) t = textureGrad(tPage, uv, gx * sc, gy * sc).rgb * uInk;
  if (uPrint < 256. && t.r + t.g + t.b > 0.) { float n = texelFetch(tOrder, ivec2(uv * vec2(textureSize(tOrder, 0))), 0).r * 255.; t *= n < .5 ? 1. : smoothstep(n, n + 2.5, uPrint); if (p.y > uTitleY) t *= uTitle; }
  if (uBarOn > 0. && all(greaterThan(p, uLast.xz - .06)) && all(lessThan(p, uLast.yw + .06))) t *= uHold;
  float tpp = max(length(gx), length(gy)) * uDensity, k = clamp(1.1 / tpp, 1., 5.);
  t.rg = clamp((t.rg - .5) * k + .5 + .06 * (k - 1.) / 4., 0., 1.);
  float done = smoothstep(-.05, .05, dy), fresh = done * exp(-max(dy, 0.) * .55);
  float key = t.b * done;
  float ink = mix(t.r, max(t.r, t.g), done) * mix(1., mix(uFade, 1., t.b), done);
  // the phrases tldr keeps are laid down as light: the page there gives off yellow
  vec3 mark = mix(vec3(1.), vec3(1.20, 1.0, .035), key * .96) * (1. + .10 * key * fresh);
  vec3 c = light * mark;
  if (uWord.x > 0. && abs(dy) < R && !rim) {
    float q = uWord.y * dy + uWord.z * dy * dy * dy, h = uWord.w;     // squeezed on the page so the rod restores it
    vec2 s = vec2((p.x - uWordX) / (4. * h) + .36, .5 - q / h);
    float dq = uWord.y + 3. * uWord.z * dy * dy;
    if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1.) {
      vec2 g = textureGrad(tWord, s, vec2(gx.x / (4. * h), 0.), vec2(0., gy.y * dq / h)).rg * uWord.x;
      c = mix(c, vec3(.80, .20, .015) * .9, g.g); ink = max(ink, g.r);
    }
  }
  if (uBarOn > 0.) { // black ink over the yellow, with the same soft corners
    vec2 b = vec2(uBar.y - uBar.x, 2. * uBar.w) * .5, e = abs(p - vec2(uBar.x + b.x, uBar.z)) - b + .07; float s = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .07, a = max(length(gy), .002);
    c = mix(mix(c, vec3(.010,.014,.026) + light * .012, ink), vec3(.0033,.0033,.004), smoothstep(a, -a, s)); ink = 0.;
  }
  // screen structure, only once the camera is close enough to resolve it
  float pit = 64.; vec2 cell = p * pit; float ax = 1. - smoothstep(.12, .30, length(gx) * pit), ay = 1. - smoothstep(.10, .24, length(gy) * pit);
  vec2 q = abs(fract(cell) - .5); vec3 sub = smoothstep(.36, .12, abs(fract(cell.x + vec3(.3333, 0., -.3333)) - .5));
  c *= mix(vec3(1.), .62 + .76 * sub, .34 * ax * uGrid) * (1. - .22 * ay * uGrid * smoothstep(.36, .5, q.y));
  return mix(c, vec3(.010,.014,.026) + light * .012, ink);
}

// ---- the rod: a cylinder along x with a small polished bevel before each ground end ----
// Interval of the ray inside the solid; the normal at the far or near side.
bool solid(vec3 o, vec3 d, out float t0, out float t1, out vec3 n0, out vec3 n1, out int k0, out int k1){
  t0 = -1e9; t1 = 1e9; k0 = k1 = 0; n0 = n1 = vec3(0);
  float a = dot(d.yz, d.yz), b = dot(o.yz, d.yz), c = dot(o.yz, o.yz) - R * R, D = b * b - a * c;
  if (D < 0.) return false;
  D = sqrt(D); t0 = (-b - D) / a; t1 = (-b + D) / a;
  float ix = 1. / (abs(d.x) < 1e-6 ? 1e-6 : d.x), s = sign(ix), ta = (-s * uHalf - o.x) * ix, tb = (s * uHalf - o.x) * ix;
  if (ta > t0) { t0 = ta; k0 = 1; } if (tb < t1) { t1 = tb; k1 = 1; }
  float A = uHalf + R - CH;
  for (int i = 0; i < 2; i++) {
    float e = i == 0 ? 1. : -1., ox = A - e * o.x, dx = -e * d.x;
    float qa = a - dx * dx, qb = b - ox * dx, qc = dot(o.yz, o.yz) - ox * ox, q = qb * qb - qa * qc;
    if (abs(qa) < 1e-5) continue;
    if (q < 0.) { if (qa > 0.) return false; continue; }
    q = sqrt(q); float r0 = (-qb - q) / qa, r1 = (-qb + q) / qa;
    if (qa > 0.) { if (r0 > t0) { t0 = r0; k0 = 2 + i; } if (r1 < t1) { t1 = r1; k1 = 2 + i; } }
    else { float lo = min(r0, r1), hi = max(r0, r1); if (dx < 0.) { if (lo < t1) { t1 = lo; k1 = 2 + i; } } else if (hi > t0) { t0 = hi; k0 = 2 + i; } }
  }
  if (t1 <= t0) return false;
  vec3 p = o + d * t0; n0 = k0 == 0 ? vec3(0, p.yz / R) : k0 == 1 ? vec3(-s, 0, 0) : normalize(vec3(k0 == 2 ? 1. : -1., normalize(p.yz)));
  p = o + d * t1; n1 = k1 == 0 ? vec3(0, p.yz / R) : k1 == 1 ? vec3(s, 0, 0) : normalize(vec3(k1 == 2 ? 1. : -1., normalize(p.yz)));
  return true;
}
// Enamel-filled graduations round each end. They turn with the rod.
float etched(vec3 p, float px){
  float x = uHalf - abs(p.x); if (x > 1. || x < .2) return 0.;
  float th = (atan(p.z, p.y) - uRod / R) / (2. * PI) * 60., i = floor(th + .5), m = mod(i, 5.);
  float len = m < .5 ? .44 : .24, y = abs(th - i) * 2. * PI * R / 60.;
  float w = .017, aa = max(px, .004);
  float l = smoothstep(w + aa, w - aa * .5, y) * smoothstep(-aa, aa, x - .30) * smoothstep(aa, -aa, x - .30 - len) ;
  float ring = smoothstep(w + aa, w - aa * .5, abs(x - .30));
  return max(l, ring) * clamp(w * 2.4 / aa, 0., 1.);
}
float speck(vec3 p, float px){ // a little dust and a few hairline scratches
  vec2 q = vec2(p.x * 2.6, (atan(p.z, p.y) - uRod / R) * R * 2.6), i = floor(q); float h = hash(i + 7.);
  if (h < .90) return 0.; vec2 c = vec2(hash(i + 3.), hash(i + 11.)) * .7 + .15; float r = .010 + .022 * hash(i + 5.);
  vec2 e = fract(q) - c; if (h > .985) { float a = hash(i + 19.) * 6.28; e = mat2(cos(a), sin(a), -sin(a), cos(a)) * e; e.x *= .05; r *= .35; }
  return .42 * smoothstep(r + px * 2.6, r * .4, length(e)) * clamp(r / px, 0., 1.);
}
vec3 ground(vec3 p, vec3 n){ // a fine-ground face: scattered light, brightest where the page feeds it
  float r = length(p.yz), a = atan(p.z, p.y);
  float g = noise(p.yz * 46.) * .5 + noise(p.yz * 120.) * .5, sw = noise(vec2(r * 60., a * 3. + r * 4.));
  float h = clamp((p.z + R) / (2. * R), 0., 1.);
  vec3 c = mix(vec3(.60,.625,.64), vec3(.34,.375,.41), pow(h, .7)) + .16 * smoothstep(.55, 1., r / R);
  c += .26 * max(dot(n, -SUN), 0.) * vec3(1.,.96,.9);
  return c * (.86 + .20 * g + .10 * sw);
}
float fres(float c, float n){ float s2 = (1. - c * c) / (n * n), t = sqrt(max(0., 1. - s2)), a = (c - n * t) / (c + n * t), b = (t - n * c) / (t + n * c); return .5 * (a * a + b * b); }

vec3 outside(vec3 p, vec3 d, float px, float soft){
  if (d.z < -1e-3) { float t = -p.z / d.z; vec2 h = p.xy + d.xy * t; float g = px * soft * (1. + .25 * t);
    vec3 c = page(h, vec2(g, 0), vec2(0, g * .45)); return mix(c, room(vec3(d.xy, .06)), smoothstep(20., 70., t)); }
  return room(d);
}
vec3 rod(vec3 o, vec3 d, vec3 un, float px){ // o is relative to the rod's axis; un picks the wavelength inside each band
  float t0, t1; vec3 n0, n1; int k0, k1; solid(o, d, t0, t1, n0, n1, k0, k1);
  vec3 C = vec3(0, uRod, R), p = o + d * t0;
  if (k0 == 1) return ground(p, n0) + .03 * room(reflect(d, n0));
  float cv = max(-dot(n0, d), .001), gz = 1. / max(cv, .16), F = fres(cv, ${vt(1.438+.025)});
  vec3 rr = reflect(d, n0), sum = F * outside(p + C, rr, px, 3. * gz);
  float e0 = k0 == 0 ? etched(p, px * gz) : 0., du = k0 == 0 ? speck(p, px * gz) : 0.;
  rim = abs(p.y) > .77 * R;
  vec3 etch = vec3(.030,.036,.050) + .05 * max(n0.z, 0.);
  vec3 lam = mix(vec3(.585,.505,.420), vec3(.670,.585,.500), un), col = vec3(0);
  for (int k = 0; k < 3; k++) {
    float n = ${vt(1.438)} + ${vt(.0108)} / (lam[k] * lam[k]), T = 1.; vec3 q = p, v = refract(d, n0, 1. / n); float acc = 0.;
    for (int b = 0; b < 5; b++) {
      float a0, a1; vec3 m0, m1; int j0, j1; if (!solid(q, v, a0, a1, m0, m1, j0, j1)) break;
      q += v * a1; T *= exp(-a1 * (k == 0 ? .014 : k == 1 ? .005 : .006));
      if (j1 == 1) { acc += T * (ground(q, m1)[k] * 1.12); T = 0.; break; }
      if (j1 == 0) { float e = etched(q, px * 1.5); acc += T * e * .03; T *= 1. - e; }
      float cs = dot(v, m1), s2 = n * n * (1. - cs * cs);
      if (s2 < 1.) {
        vec3 w = refract(v, -m1, n); float Fi = fres(cs > 0. ? sqrt(1. - s2) : 0., n);
        acc += T * (1. - Fi) * outside(q + C, w, px, b == 0 ? .8 * gz : 4. * gz)[k]; T *= Fi;
      }
      if (T < .02) break; v = reflect(v, m1);
    }
    col[k] = acc + T * .30;
  }
  rim = false;
  return sum + (1. - F) * mix(mix(col, vec3(.86,.89,.92), du), etch, e0);
}

void main(){
  vec2 ndc = (gl_FragCoord.xy + uJit) / uRes * 2. - 1.; ndc.x *= uRes.x / uRes.y; ndc += uShift;
  float pxAng = 2. * uTan / uRes.y;
  vec3 d0 = normalize(uX * ndc.x * uTan + uY * ndc.y * uTan - uZ);
  vec2 h0 = uEye.xy - d0.xy / min(d0.z, -.02) * uEye.z, gx = dFdx(h0), gy = dFdy(h0);
  vec3 col = vec3(0);
  float r0 = hash(gl_FragCoord.xy + .5), r1 = hash(gl_FragCoord.yx + 91.7);
  for (int i = 0; i < SPP; i++) {
    vec2 off = SPP == 1 ? vec2(0) : (vec2(float(i & 1), float(i >> 1)) - .5) * .5 + (float(i & 1) == float(i >> 1) ? .125 : -.125) * vec2(1, -1);
    float u = SPP == 1 ? fract(r0 + uSeed * .61803399) : (float(i) + .5) / float(SPP);
    vec2 lens = vec2(0);
    if (SPP == 1) { float a = 6.2831853 * fract(r1 + uSeed * .75487767), r = sqrt(fract(r0 * 7.13 + uSeed * .56984029)); lens = r * vec2(cos(a), sin(a)) * uAperture; }
    vec3 d = uX * (ndc.x + off.x * 2. / uRes.y) * uTan + uY * (ndc.y + off.y * 2. / uRes.y) * uTan - uZ, e = uEye;
    e += uX * lens.x + uY * lens.y; d = normalize(d * uFocus - uX * lens.x - uY * lens.y);
    vec3 o = e - vec3(0, uRod, R); float t0, t1; vec3 n0, n1; int k0, k1;
    if (solid(o, d, t0, t1, n0, n1, k0, k1) && t0 > 0.) col += rod(o, d, vec3(u, fract(u + .33), fract(u + .67)), t0 * pxAng);
    else {
      float t = -e.z / min(d.z, -.02); vec2 h = e.xy + d.xy * t; float z = dot(e + d * t - uEye, -uZ);
      float coc = SPP == 1 ? 0. : 1.5 * uAperture * abs(z - uFocus) / uFocus, g = SPP == 1 ? .62 : .42;
      vec2 a = gx * g, b = gy * g; float la = max(length(a), 1e-6), lb = max(length(b), 1e-6); a *= max(1., coc / la); b *= max(1., coc / lb);
      col += page(h, a, b);
    }
  }
  outColor = vec4(min(col / float(SPP), vec3(24.)), 1.);
}`,Le=`#version 300 es
precision highp float; uniform sampler2D a, b; uniform float k; out vec4 o;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = mix(texelFetch(a, p, 0), texelFetch(b, p, 0), k); }`,Ce=`#version 300 es
precision highp float; uniform sampler2D live, still; uniform vec2 uRes; uniform float w, uFlat, uBand; out vec4 o;
vec3 tone(vec3 x){ return mix(x, 1. - .24 * exp(-(x - .76) / .42), step(.76, x)); }
float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 c = texture(live, uv).rgb; if (w > 0.) c = mix(c, texelFetch(still, ivec2(gl_FragCoord.xy), 0).rgb, w);
  vec3 b = vec3(0); for (int i = 3; i < 7; i++) b += max(textureLod(live, uv, float(i)).rgb - .92, 0.) * .25;
  c += b * .22;
  c = tone(c); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  o = vec4(c + (h(gl_FragCoord.xy) - .5) / 255., 1.);
  if (uFlat > 0.) o.rgb = mix(o.rgb, mix(vec3(${Je}), vec3(${Qe}), clamp(uBand * uRes.y - abs(gl_FragCoord.y - .5 * uRes.y) + .5, 0., 1.) * step(1e-4, uBand)), uFlat); // the shared frame at a cut: no light, no grain
}`;var he="The passenger",Ie="A fictional flight",ta=["I carried my [small plane] out over the [wet grass], and I looked up at the [grey sky] for longer than I needed to.","[Full throttle]. It pulled away from me and climbed. At once we were doing this together: I moved, and it followed.","Then a [sudden gust] came through. The [left wing] dropped, and before I had decided what to do about it, it was already getting away from my [slow thumbs].","But I had hidden a [tiny computer] in there, between the [receiver] and the [servos]. It had listened to everything I ever asked for, and passed it along without complaining.","Now it spoke up. A [quick correction], a [small shiver], [steady wings]. It was over so fast that I was still leaning, as if that would help.","So I let go. [No] [hands]. It flew on by itself, and I stood there and watched, a [happy passenger] who had never left the [ground]."],ea=0,At=ta.map(a=>{let t=[],o=0;for(let r of a.replace(/\] \[/g," ").split(" ")){r.startsWith("[")&&(o=++ea);let n=r.indexOf("]"),s=r.replace(/[[\]]/g,"");t.push({text:s,key:o,len:o?n<0?s.length:n-(r[0]==="["?1:0):0}),n>=0&&(o=0)}return t}),De={all:At.flat().length,key:At.flat().filter(a=>a.key).length};var Gt="Literata",aa=.665,Ht=(a,t=400)=>`${t} ${a}px "${Gt}", Georgia, serif`;function oa(a,t,o,r){let n=a.length,s=Array(n+1).fill(1/0),l=Array(n+1).fill(n);s[n]=0;for(let p=n-1;p>=0;p--){let y=-t;for(let i=p;i<n&&(y+=a[i]+t,!(y>o));i++){let d=i===n-1,m=(o-y)/o,E=i-p+1,F=(d?E<3?.12:0:m*m)+(!d&&r[i].key&&r[i].key===r[i+1].key?.08:0)+s[i+1];F<s[p]&&(s[p]=F,l[p]=i+1)}}let w=[];for(let p=0;p<n;p=l[p])w.push([p,l[p]]);return w}function pe({measure:a,titleSize:t,density:o}){let r=document.createElement("canvas"),n=r.getContext("2d",{alpha:!1}),s=o,l=aa*s;n.font=Ht(l),n.fontKerning="normal";let w=n.measureText(" ").width/s,p=[],y=0;for(let c of At){let v=c.map(T=>n.measureText(T.text).width/s);for(let[T,k]of oa(v,w,a,c))p.push({words:c.slice(T,k),ws:v.slice(T,k),y}),y-=1;y-=.5}let i=p.at(-1).y,d=1,m=1.95,E=m+t+.2,F=i-1,R=a+d*2,h=E-F;r.width=Math.round(R*s),r.height=Math.round(h*s);let P=c=>(c+d)*s,B=c=>(E-c)*s;n.fillStyle="#000",n.fillRect(0,0,r.width,r.height),n.globalCompositeOperation="lighter",n.fontKerning="normal",n.textBaseline="alphabetic",n.lineJoin="round",n.fillStyle="#f00",n.font=Ht(t*s,400),n.fillText(he,P(-.05*t),B(m+.55));let S=n.measureText(he),N=t*s,at={size:t,x:-a/2-.05*t+S.width/s/2,y:m+.55+(S.fontBoundingBoxAscent-S.fontBoundingBoxDescent)/N/2*t,foot:m},U=document.createElement("canvas"),g=U.getContext("2d",{alpha:!1}),A=12;U.width=Math.round(R*A),U.height=Math.round(h*A),g.fillStyle="#000",g.fillRect(0,0,U.width,U.height);let q=1,K=(c,v,T,k)=>{g.fillStyle=`rgb(${q},0,0)`,q++,g.fillRect(Math.round((c+d)*A),Math.round((E-k)*A),Math.round((v-c)*A),Math.round((k-T)*A))};K(-.5,a,m-.75,m);let J=null;n.font=`400 ${.5*s}px "Instrument Sans", sans-serif`,n.fillText(Ie,P(0),B(m-.42)),n.font=Ht(l);for(let c of p){let v=0,T=null,k=B(c.y),ut=()=>{T&&(J={a:T.a-.09-a/2,b:T.b+.09-a/2,y0:c.y-.22,y1:c.y+.56},n.fillStyle="#00f",n.beginPath(),n.roundRect(P(T.a-.09),k-.56*s,(T.b-T.a+.18)*s,.78*s,.07*s),n.fill(),T=null)};c.words.forEach((Q,tt)=>{if(n.fillStyle="#f00",n.fillText(Q.text,P(v),k),K(v-w/2,v+c.ws[tt]+w/2,c.y-.34,c.y+.66),Q.key){let z=Q.text.slice(0,Q.len),I=v+n.measureText(z).width/s;n.fillStyle=n.strokeStyle="#0f0",n.lineWidth=.034*l,n.globalCompositeOperation="lighten",n.strokeText(z,P(v),k),n.fillText(z,P(v),k),n.globalCompositeOperation="lighter",T&&T.key===Q.key?T.b=I:(ut(),T={key:Q.key,a:v,b:I})}v+=c.ws[tt]+w}),ut()}return{canvas:r,density:s,w:R,h,left:-a/2-d,top:E,last:i,measure:a,title:at,order:U,words:q,end:J,rows:p.length,gust:p.find(c=>c.words.some(v=>v.text==="gust")).y}}var $t=document.createElement("canvas");$t.width=2048;$t.height=512;var na=a=>a<=1?0:a<=5?1:a<=9?2:3;function me({text:a,key:t}){let o=$t.getContext("2d",{alpha:!1});o.globalCompositeOperation="source-over",o.fillStyle="#000",o.fillRect(0,0,2048,512),o.globalCompositeOperation="lighter",o.textBaseline="alphabetic",o.fontKerning="normal",o.font=Ht(290,t?700:400);let r=Math.min(na(a.length),a.length-1);for(;r>0&&!/[a-z0-9]/i.test(a[r]);)r--;let n=o.measureText(a.slice(0,r)).width,s=o.measureText(a[r]).width,l=2048*.36-n-s/2;return o.fillStyle="#f00",o.fillText(a.slice(0,r),l,335),o.fillText(a.slice(r+1),l+n+s,335),o.fillStyle="#0f0",o.fillText(a[r],l+n,335),$t}var j=a=>document.querySelector(a),yt=document.documentElement;yt.classList.add("js");var Z=(a,t=0,o=1)=>Math.min(o,Math.max(t,a)),Y=(a,t,o)=>a+(t-a)*o,M=(a,t,o)=>{let r=Z((o-a)/(t-a));return r*r*r*(r*(6*r-15)+10)},Pt=matchMedia("(prefers-reduced-motion: reduce)"),St=matchMedia("(pointer: coarse)").matches,jt=!1;try{jt=window.parent!==window}catch{jt=!0}var Lt=.8,xe=St?48:96;async function ra(){let a=j("#view"),t=new Wt(a),{g:o}=t;addEventListener("pagehide",e=>{e.persisted||o.getExtension("WEBGL_lose_context")?.loseContext()});let r=[t.begin(Ft,de(St?2:4)),t.begin(Ft,de(1)),t.begin(Ft,Le),t.begin(Ft,Ce)];await Promise.all([document.fonts.load(`400 40px "${Gt}"`),document.fonts.load(`700 40px "${Gt}"`),document.fonts.load('400 20px "Instrument Sans"')]);let n=t.tex({w:ft.n,h:1,data:_e(),internal:o.RGBA16F,format:o.RGBA,type:o.FLOAT,mips:!0}),s=t.tex({source:me({text:" a",key:0}),mips:!0,max:4}),[l,w,p,y]=await Promise.all(r.map(e=>t.ready(e))),i=0,d=0,m=0,E=0,F=1,R=!1,h=null,P=null,B=null,S=null,N=null,at=1,U=0,g=0,A=null,q=null,K=null,J=[2,0],c=1,v=null,T=null,k=null,ut=Math.min(o.getParameter(o.MAX_TEXTURE_SIZE),4096);function Q(e){let f=a.getBoundingClientRect();if(!f.width||!f.height||!e&&Math.abs(f.width-m)<1&&Math.abs(f.height-E)<1)return;m=f.width,E=f.height,F=m/E;let b=F<.95;if(!h||b!==R){R=b,yt.classList.toggle("narrow",R);let rt=R?{measure:15.2,titleSize:1.6}:{measure:19.4,titleSize:2};h=pe({...rt,density:St?112:150}),Math.max(h.canvas.width,h.canvas.height)>ut&&(h=pe({...rt,density:Math.floor(.98*h.density*ut/Math.max(h.canvas.width,h.canvas.height))})),P&&o.deleteTexture(P),P=t.tex({source:h.canvas,mips:!0,max:8}),h.canvas.width=h.canvas.height=1,B&&o.deleteTexture(B),B=t.tex({source:h.order}),h.order.width=1,at=h.measure/2+(R?.92:1.5),U=h.gust-.69,g=h.last-1-1.42-.55}let u=Math.min(devicePixelRatio||1,St?2.5:2),x=St?22e5:46e5,_=Math.min(1,Math.sqrt(x/(m*E*u*u)));i=Math.round(m*u*_),d=Math.round(E*u*_),a.width=i,a.height=d,[T,...k||[]].forEach(rt=>t.free(rt)),T=t.target(i,d),k=[t.target(i,d),t.target(i,d)],c=Math.min(1,Math.sqrt((St?1e6:26e5)/(i*d))),tt();let V=j(".safe").getBoundingClientRect(),st=h.top-.1,et=g-1.42-.5,lt=st-et,mt=j('[data-at="end"]'),xt=R?0:j(".intro").getBoundingClientRect().right+m*.03,gt=R?m:m-m*.035,Tt=V.top+(R?6:E*.035),W=R?mt.getBoundingClientRect().top-12:V.bottom-E*.03,X=Math.max(lt/(W-Tt),(2*at+(R?.5:.2))/(gt-xt)),kt=X*E,Bt=((xt+gt)/2-m/2)*X,Ot=((Tt+W)/2-E/2)*X,se=.3,le=-Bt/(kt/2),ce=Ot/(kt/2);A={x:0,y:(st+et)/2,tilt:0,az:0,roll:0,V:kt,fov:se,sx:le,sy:ce,ap:0},q=R?{x:-5,y:0,tilt:.62,az:-.24,roll:-.05,V:18.6,fov:.36,sx:0,sy:.33,ap:.1}:{x:-5.6,y:0,tilt:.62,az:-.34,roll:-.03,V:12.2,fov:.42,sx:-.18,sy:.14,ap:.09},R&&(q.sy+=Math.max(0,j(".intro").getBoundingClientRect().bottom/E-.19)*2.4);let fe=Math.max(10.5,14.2/F);K={x:-1.3,y:g,tilt:0,az:0,roll:0,V:fe,fov:.3,sx:0,sy:R?.12:0,ap:0};let C=Math.min(m*.07,E*.09),ct=h.end,Vt={tilt:0,az:0,roll:0,fov:.3,sx:0,sy:0,ap:0};S={...Vt,x:h.title.x,y:h.title.y,V:h.title.size*E/C,px:C},S.rod=S.y+S.V/2+7.5,N={...Vt,x:(ct.a+ct.b)/2,y:(ct.y0+ct.y1)/2,V:.15/Mt.half},J=qe(fe/2/Math.tan(.15)),pt()}function tt(){t.free(v),v=t.target(Math.round(i*c),Math.round(d*c),!0)}let z=0,I=0,it=null,L=0,H=0,O=0,$=3,Rt=!1,dt=0,Zt=0,zt=0,ge=!1,Kt=!0,Ct=()=>Math.max(1,yt.scrollHeight-innerHeight),_t=()=>{I=Z(it??scrollY/Ct()),pt()};function pt(){$=3,O=0,!Rt&&!ge&&(Rt=!0,dt=performance.now(),requestAnimationFrame(Re))}let ve=e=>Y(U,g,Z(e/Lt)),G=1,D=0,ye=(e,f,b)=>{for(let u in e)e[u]=u==="V"?Math.exp(Y(Math.log(e.V),Math.log(f.V),b)):Y(e[u],f[u],b)},be=()=>L*(1-M(0,.4,D))*M(.6,1,G),Ue=()=>Y(S.rod,ve(z),M(.1,.97,G))-3*M(0,.7,D);function Jt(){let e=Pt.matches?1:M(.03,.5,z),f=ve(z),b=be(),u={...q,y:f+(R?.2:.5)},x={};for(let C in A)x[C]=C==="V"?Math.exp(Y(Math.log(u.V),Math.log(A.V),e)):Y(u[C],A[C],e);if(b>0)for(let C in x)x[C]=Y(x[C],K[C],b);let _=1-M(.12,1,G),V=M(0,.74,D),st=(1-_)*(1-V);if(_&&ye(x,S,_),V){let C=x.V,ct=(x.x-N.x)/C,Vt=(x.y-N.y)/C;ye(x,N,V),x.x=N.x+ct*(1-V)*x.V,x.y=N.y+Vt*(1-V)*x.V;let rt=Math.sin(Math.PI*V);x.tilt+=.5*rt*rt,x.az+=.22*rt*rt,x.ap+=.03*rt*rt}let et=Math.tan(x.fov/2),lt=x.V/2/et,mt=Math.sin(x.tilt),xt=Math.cos(x.tilt),gt=Math.sin(x.az),Tt=Math.cos(x.az),W=[gt*mt,-Tt*mt,xt],X=[Tt,gt,0],kt=[W[1]*X[2]-W[2]*X[1],W[2]*X[0]-W[0]*X[2],W[0]*X[1]-W[1]*X[0]],Bt=Math.cos(x.roll),Ot=Math.sin(x.roll),se=X.map((C,ct)=>C*Bt+kt[ct]*Ot),le=kt.map((C,ct)=>C*Bt-X[ct]*Ot),ce=1.42*(1-e)*.9*st;return{E:[x.x+W[0]*lt,x.y+W[1]*lt,ce+W[2]*lt],X:se,Y:le,Z:W,t:et,d:lt,c:x,y:Ue(),k:e}}function Te(){let e=Jt(),f=be(),b=M(.55,1,f),u=h.end,x=M(.3,.8,D)**2,_=N.V*Math.max(F,1)*2.4,V={tPage:P,tWord:s,tCaustic:n,uPage:[h.left,h.top,h.w,h.h],uDensity:h.density,uShift:[e.c.sx,e.c.sy],uEye:e.E,uX:e.X,uY:e.Y,uZ:e.Z,uTan:e.t,uAperture:e.c.ap,uFocus:e.d,uRod:e.y,uHalf:at,uFade:Y(.6,.45,M(.78,.93,z))*(1-M(.08,.5,D)),uInk:1-M(.1,.6,f),uWord:[b,J[0],J[1],2.75],uWordX:K.x,tOrder:B,uPrint:G<1?Y(0,h.words+3,Z((G-.12)/.5)):999,uTitle:+(G>=It),uTitleY:h.title.foot,uGrid:1-M(.2,.4,D),uBarOn:+(D>.3),uBar:[Y(u.a,u.a-_,M(.52,.82,D)),Y(u.a+.001,u.b+_,x),N.y,Y((u.y1-u.y0)/2,.15,M(.55,.85,D))],uLast:[u.a,u.b,u.y0,u.y1],uHold:+(u.a+(u.b-u.a+_)*x<u.b+.05)},st=$===0;if((!st||O===0)&&(t.draw(l,v,v.w,v.h,{...V,uRes:[v.w,v.h],uJit:[0,0],uSeed:0}),o.bindTexture(o.TEXTURE_2D,v.t),o.generateMipmap(o.TEXTURE_2D)),st)for(let et=0;et<2&&O<xe;et++){O++;let lt=O*.7548776662%1-.5,mt=O*.569840291%1-.5;t.draw(w,T,i,d,{...V,uRes:[i,d],uJit:[lt,mt],uSeed:O}),t.draw(p,k[1],i,d,{a:k[0].t,b:T.t,k:1/O}),k.reverse()}return t.draw(y,null,i,d,{live:v.t,still:k[0].t,uRes:[i,d],w:st?M(4,26,O):0,uFlat:Math.max(1-M(0,It,G),M(.86,.98,D)),uBand:D>0?Mt.half:0}),e}let Xe=[...document.querySelectorAll("[data-in]")].map(e=>({e,a:+e.dataset.in,b:+e.dataset.out})),It=.12,Dt=j(".cue"),Be=[12,17,27],Oe=[39,43,53],we=!1;function Ve(){let e=G<It;if(!e&&!we||(we=e,Dt.style.visibility=e?"visible":"hidden",!e))return;let f=M(.01,It*.92,G);Dt.style.fontSize=`${S.px}px`,Dt.style.color=`rgb(${Be.map((b,u)=>Y(b,Oe[u],f)).join(" ")})`,Dt.style.fontVariationSettings=f?`"opsz" ${Y(Z(S.px,7,72),72,f)}`:"normal"}function Qt(){Ve();let e=M(.8,1,G)*(1-M(0,.12,D));for(let{e:f,a:b,b:u}of Xe){let x=f.classList.contains("intro"),_=(b<0?1:M(b,b+.05,z))*(u>1?1:1-M(u-.05,u,z));x&&(_=R?1-M(.015,.075,z):1),f.dataset.at==="end"&&(_*=L>0||H?1-M(0,.3,L):1),f.dataset.at==="read"&&(_=M(.4,.9,L)),_*=e,f.style.opacity=_,f.inert=_<.5,f.style.visibility=_>.004?"visible":"hidden"}}function Ee(e){let f=z,b=L,u=I-z,x=1-Math.exp(-e/.07);z=Pt.matches||Math.abs(u)<2e-4?I:z+u*x,L!==H&&(L=Pt.matches?H:Z(L+Math.sign(H-L)*e/.95),H&&L===1&&He(),!L&&re&&(re=!1,Qt(),j("#try").focus({preventScroll:!0}))),z===f&&L===b?$=Math.max(0,$-1):($=3,O=0),$e(e)}function Re(e){if(ge){Rt=!1;return}let f=e-dt,b=Z(f/1e3,.001,.05);dt=e,Ee(b),(Kt||$<2)&&(Te(),Qt()),Kt&&$>0&&++Zt>12&&(zt=Y(zt||f,f,.08),Zt>40&&zt>24&&c>.45&&(c*=.82,Zt=0,zt=0,tt())),$>0||O<xe||ot?requestAnimationFrame(Re):Rt=!1}let qt=At.flat(),te=j("#play"),ee=j("#rate"),We=j("#rate-out"),ht=0,ot=!1,ae=0,oe=0,ne=()=>{t.update(s,me(qt[ht])),ae=Ye(qt[ht]),O=0,$=Math.max($,1)},Ye=({text:e})=>60/ee.value*(/[.]$/.test(e)?2.1:/[,:]$/.test(e)?1.5:1)*(e.length>8?1.2:1),ke=!1,Nt=()=>{jt&&ke!==ot&&parent.postMessage({type:"portfolio:cue",name:"reader",value:+ot},location.origin),ke=ot,te.textContent=ot?"Pause":ht>=qt.length-1?"Read it again":"Play"};function He(){oe=.45,ot=!0,Nt()}function $e(e){if(!(!ot||L<1)){if(oe>0){oe-=e;return}ae-=e,!(ae>0)&&(ht<qt.length-1?(ht++,ne()):(ot=!1,Nt()))}}let Me=0,re=!1;function Ge(){ht=0,ne(),H=1,Me=I,Nt(),pt(),te.focus({preventScroll:!0})}function Ut(e){H&&(H=0,ot=!1,pt(),re=e)}j("#try").addEventListener("click",Ge),j("#back").addEventListener("click",()=>Ut(!0)),te.addEventListener("click",()=>{!ot&&ht>=qt.length-1&&(ht=0,ne()),ot=!ot,Nt(),pt()}),ee.addEventListener("input",()=>{We.textContent=`${ee.value} words a minute`}),addEventListener("keydown",e=>{e.key==="Escape"&&Ut(!0)});let Ae=()=>{H&&Math.abs(I-Me)>.012&&Ut(!1)},nt=null,bt=j(".stage"),ie=e=>{e=Z(e),it!==null?(it=e,_t(),parent.postMessage({type:"portfolio:seek",progress:e},location.origin)):scrollTo({top:e*Ct(),behavior:"instant"})};function Se(e){let{E:f,X:b,Y:u,Z:x,t:_,c:V,y:st}=Jt(),et=a.getBoundingClientRect(),lt=((e.clientX-et.left)/et.width*2-1)*F+V.sx,mt=1-(e.clientY-et.top)/et.height*2+V.sy,xt=[0,1,2].map(X=>b[X]*lt*_+u[X]*mt*_-x[X]),gt=(1.42-f[2])/xt[2],Tt=f[1]+xt[1]*gt,W=f[0]+xt[0]*gt;return Math.abs(W)<at+.3&&Math.abs(Tt-st)<1.42*1.25&&L===0&&G===1&&D===0}bt.addEventListener("pointerdown",e=>{e.button||G<1||D>0||e.pointerType==="mouse"&&!Se(e)||(nt={x:e.clientX,y:e.clientY,s:I,live:e.pointerType==="mouse",k:Lt/(U-g)*Jt().c.V/E},nt.live&&(bt.setPointerCapture(e.pointerId),bt.classList.add("held")))}),bt.addEventListener("pointermove",e=>{if(!nt){e.pointerType==="mouse"&&bt.classList.toggle("over",Se(e));return}let f=e.clientX-nt.x,b=e.clientY-nt.y;e.pointerType==="mouse"?ie(nt.s+b*nt.k):(!nt.live&&Math.abs(f)>8&&Math.abs(f)>Math.abs(b)&&(nt.live=!0),nt.live&&ie(nt.s+f/m*.9))});for(let e of["pointerup","pointercancel","lostpointercapture"])bt.addEventListener(e,()=>{nt=null,bt.classList.remove("held")});let Xt=j("#roll");Xt.addEventListener("input",()=>ie(Xt.value/100*Lt)),addEventListener("scroll",()=>{it===null&&(_t(),Ae(),Xt.value=Math.round(Z(I/Lt)*100))},{passive:!0}),addEventListener("message",e=>{if(e.origin!==location.origin||e.source!==parent)return;if(e.data?.type==="portfolio:visibility"){Kt=e.data.visible!==!1;return}if(e.data?.type==="portfolio:transition"){let b=Pt.matches?1:Z(e.data.enter),u=Pt.matches?0:Z(e.data.exit);if(!Number.isFinite(b)||!Number.isFinite(u)||b===G&&u===D)return;G=b,D=u,D>.02&&Ut(!1),pt();return}if(e.data?.type!=="portfolio:progress"||!Number.isFinite(e.data.progress))return;yt.classList.add("framed");let f=Z(e.data.progress);f!==it&&(it=f,_t()),Ae(),Xt.value=Math.round(Z(I/Lt)*100)}),addEventListener("resize",()=>{Q(),_t()}),a.addEventListener("webglcontextlost",e=>{e.preventDefault(),Ne()}),jt&&yt.classList.add("framed"),document.querySelectorAll("[data-count]").forEach(e=>{e.textContent=De[e.dataset.count]}),Q(!0),I=Z(it??scrollY/Ct()),z=I,Ee(.016),Te(),Qt(),yt.classList.add("ready"),pt(),window.tldr={get n(){return O},get s(){return z},get at(){return ht},get near(){return L},get slow(){return zt},get size(){return[i,d,c]},SAMPLES:xe,page:()=>h,jump(e){scrollTo({top:e*Ct(),behavior:"instant"}),_t(),z=I,pt()}}}function Ne(){yt.classList.remove("js","ready"),yt.classList.add("flat"),document.querySelectorAll("[data-in]").forEach(a=>{a.removeAttribute("style"),a.inert=!1})}ra().catch(a=>{console.error(a),Ne()});
