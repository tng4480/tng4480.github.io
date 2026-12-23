// A very small WebGL2 layer: one full-screen triangle, a few targets.
export class GL {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('WebGL2 is not available');
    this.float = !!g.getExtension('EXT_color_buffer_float') || !!g.getExtension('EXT_color_buffer_half_float');
    if (!this.float) throw new Error('Float targets are not available');
    this.aniso = g.getExtension('EXT_texture_filter_anisotropic'); this.par = g.getExtension('KHR_parallel_shader_compile'); g.bindVertexArray(g.createVertexArray());
  }
  begin(vs, fs) {
    const { g } = this, p = g.createProgram(), sh = [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]].map(([t, s]) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); return x; });
    g.linkProgram(p); return { p, sh, u: {} };
  }
  async ready(P) {
    const { g } = this; if (this.par) while (!g.getProgramParameter(P.p, this.par.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 8));
    if (!g.getProgramParameter(P.p, g.LINK_STATUS)) throw new Error(P.sh.map((s) => g.getShaderInfoLog(s)).join('\n') + g.getProgramInfoLog(P.p));
    for (let i = 0, n = g.getProgramParameter(P.p, g.ACTIVE_UNIFORMS); i < n; i++) { const a = g.getActiveUniform(P.p, i); P.u[a.name] = [g.getUniformLocation(P.p, a.name), a.type]; }
    return P;
  }
  tex({ w, h, data = null, source = null, internal, format, type, mips = false, max = 1 }) {
    const { g } = this, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
    if (source) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, source); else g.texImage2D(g.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mips ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); if (mips) g.generateMipmap(g.TEXTURE_2D);
    if (max > 1 && this.aniso) g.texParameterf(g.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, max); return t;
  }
  update(t, source) { const { g } = this; g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, source); g.generateMipmap(g.TEXTURE_2D); }
  target(w, h, mips = false) { const { g } = this, t = this.tex({ w, h, internal: g.RGBA16F, format: g.RGBA, type: g.HALF_FLOAT, mips }), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  free(x) { if (x) { this.g.deleteTexture(x.t); this.g.deleteFramebuffer(x.f); } }
  draw(P, to, w, h, u) {
    const { g } = this; g.bindFramebuffer(g.FRAMEBUFFER, to ? to.f : null); g.viewport(0, 0, w, h); g.useProgram(P.p); let unit = 0;
    for (const k in u) {
      const a = P.u[k]; if (!a) continue; const [l, t] = a, v = u[k];
      if (t === g.SAMPLER_2D) { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, v); g.uniform1i(l, unit++); }
      else if (t === g.FLOAT) g.uniform1f(l, v); else if (t === g.FLOAT_VEC2) g.uniform2fv(l, v); else if (t === g.FLOAT_VEC3) g.uniform3fv(l, v); else g.uniform4fv(l, v);
    }
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
