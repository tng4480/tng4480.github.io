// HDR target > small bloom pyramid > filmic grade: the opening chapter's, without its focus blur.
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export function createPost(renderer, small, samples = 4) {
  const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: true, samples, resolveDepthBuffer: false }), L = small ? 5 : 6, pyr = Array.from({ length: L }, () => new THREE.WebGLRenderTarget(4, 4, opt)), up = Array.from({ length: L - 1 }, () => new THREE.WebGLRenderTarget(4, 4, opt));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const down = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
    vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.6,l)*.9+.02; c/=1.+l*.06; } return c; }
    void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const upm = mk(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) c+=texture2D(t,vUv+vec2(i,j)*px).rgb*(i==0?2.:1.)*(j==0?2.:1.)/16.; gl_FragColor=vec4(texture2D(b,vUv).rgb+c*.86,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
  const out = mk(`varying vec2 vUv; uniform sampler2D t,b; uniform float time,asp,expo,fade; uniform vec2 px;
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 film(vec3 x){ x=max(x,0.); return (x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); }
    void main(){ vec3 c=texture2D(t,vUv).rgb; c+=texture2D(b,vUv).rgb*.085; vec2 q=(vUv-.5)*vec2(asp,1.)/max(asp,1.); c*=1.-.42*smoothstep(.12,.62,dot(q,q)*2.);
      c*=expo; float l=dot(c,vec3(.25,.65,.10)); c=mix(vec3(l),c,.93); c=film(c*.80);
      c=mix(c,c*c*(3.-2.*c),.16); c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.93,1.,1.08),.14*(1.-smoothstep(0.,.45,l)));
      c=pow(c,vec3(1./2.2)); c=mix(c,vec3(.86,.80,.71),fade); c+=(h(gl_FragCoord.xy+fract(time)*113.)-.5)*.018; gl_FragColor=vec4(c,1.); }`, { t: { value: main.texture }, b: { value: up[0].texture }, time: { value: 0 }, asp: { value: 1 }, expo: { value: 1 }, fade: { value: 0 } });
  const quad = new THREE.Mesh(g, out), sc = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; sc.add(quad);
  const warm = new THREE.Group(); for (const m of [down, upm, out]) warm.add(new THREE.Mesh(g, m)); // only for compiling ahead
  const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(sc, cam); };
  return {
    main, warm, uniforms: out.uniforms,
    size(w, h) { main.setSize(w, h); for (let i = 0; i < L; i++) { const a = max(w >> i + 1), b = max(h >> i + 1); pyr[i].setSize(a, b); if (i < L - 1) up[i].setSize(a, b); } out.uniforms.asp.value = w / h; },
    /** Draws into main without averaging its samples down yet: more is about to be drawn on top. */
    unresolved(draw) { main.samples = 0; draw(); main.samples = samples; },
    render(time) {
      let s = main; for (let i = 0; i < L; i++) { down.uniforms.t.value = s.texture; down.uniforms.px.value.set(1 / s.width, 1 / s.height); down.uniforms.first.value = i ? 0 : 1; pass(down, pyr[i]); s = pyr[i]; }
      for (let i = L - 2; i >= 0; i--) { upm.uniforms.t.value = s.texture; upm.uniforms.b.value = pyr[i].texture; upm.uniforms.px.value.set(1 / s.width, 1 / s.height); pass(upm, up[i]); s = up[i]; }
      out.uniforms.time.value = time; pass(out, null);
    },
  };
}
const max = x => Math.max(1, x);
