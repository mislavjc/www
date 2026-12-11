import type * as THREE from 'three';
// frame timing for the spike's measurements: wall time between consecutive frames while something moves, the CPU
// time of the render call itself (with software GL this includes rasterisation, so it's an upper bound), the whole
// frame's renderer.info (every pass: DoF, outline, shadow maps; autoReset off, reset per frame) and, where the GPU
// exposes EXT_disjoint_timer_query_webgl2, the GPU time of the frame
type Q = WebGLQuery;
export const perf = {
  frames: [] as number[],
  cpu: [] as number[],
  gpu: [] as number[],
  last: 0,
  renders: 0,
  tti: 0,
  was: false,
  info: { calls: 0, tris: 0, tex: 0, geo: 0, programs: 0, dpr: 1, gpuMs: -1 },
  timer: undefined as { ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; open: Q[] } | undefined,
  reset() {
    this.frames = [];
    this.cpu = [];
    this.gpu = [];
  },
  frame(moving: boolean, render: () => void, gl: THREE.WebGLRenderer) {
    const now = performance.now();
    if (this.was) this.frames.push(now - this.last);
    this.last = now;
    this.was = moving;
    const ctx = gl.getContext() as WebGL2RenderingContext;
    if (!this.timer) this.timer = { ext: ctx.getExtension('EXT_disjoint_timer_query_webgl2'), open: [] };
    const t = this.timer;
    // finished GPU timings from earlier frames
    while (t.ext && t.open.length && ctx.getQueryParameter(t.open[0], ctx.QUERY_RESULT_AVAILABLE)) {
      const q = t.open.shift()!;
      if (!ctx.getParameter(t.ext.GPU_DISJOINT_EXT)) {
        const ms = ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6;
        this.gpu.push(ms);
        this.info.gpuMs = ms;
      }
      ctx.deleteQuery(q);
    }
    let q: Q | null = null;
    if (t.ext && t.open.length < 4) {
      q = ctx.createQuery();
      if (q) ctx.beginQuery(t.ext.TIME_ELAPSED_EXT, q);
    }
    gl.info.autoReset = false;
    gl.info.reset();
    const c0 = performance.now();
    render();
    this.cpu.push(performance.now() - c0);
    this.renders++;
    if (q && t.ext) {
      ctx.endQuery(t.ext.TIME_ELAPSED_EXT);
      t.open.push(q);
    }
    this.info = {
      ...this.info,
      calls: gl.info.render.calls,
      tris: gl.info.render.triangles,
      tex: gl.info.memory.textures,
      geo: gl.info.memory.geometries,
      programs: gl.info.programs?.length ?? 0,
      dpr: gl.getPixelRatio(),
    };
  },
  stats() {
    const s = [...this.frames].sort((a, b) => a - b),
      c = [...this.cpu].sort((a, b) => a - b),
      g = [...this.gpu].sort((a, b) => a - b);
    const p = (a: number[], k: number) => a[Math.min(a.length - 1, Math.floor(a.length * k))] ?? 0;
    return {
      n: s.length,
      p50: p(s, 0.5),
      p95: p(s, 0.95),
      max: s[s.length - 1] ?? 0,
      cpuP50: p(c, 0.5),
      cpuP95: p(c, 0.95),
      gpuP50: g.length ? p(g, 0.5) : -1,
      gpuP95: g.length ? p(g, 0.95) : -1,
      ...this.info,
    };
  },
};
