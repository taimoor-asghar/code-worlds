const VERT_FALLBACK = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

function compile(gl, type, source, label) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || "unknown shader error";
    gl.deleteShader(sh);
    throw new Error(`${label}: ${log}`);
  }
  return sh;
}

function program(gl, vs, fs, label) {
  const p = gl.createProgram();
  const v = compile(gl, gl.VERTEX_SHADER, vs, `${label} vert`);
  const f = compile(gl, gl.FRAGMENT_SHADER, fs, `${label} frag`);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p) || "link failed";
    gl.deleteProgram(p);
    throw new Error(`${label}: ${log}`);
  }
  return p;
}

function makeTexture(gl, w, h, floatOk) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (floatOk) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  return tex;
}

function makeFbo(gl, tex) {
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error("Framebuffer incomplete");
  }
  return fbo;
}

async function loadText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}`);
  return res.text();
}

function uniforms(gl, prog, names) {
  const out = {};
  for (const n of names) out[n] = gl.getUniformLocation(prog, n);
  return out;
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}

export class PieceEngine {
  constructor(canvas, options) {
    this.canvas = canvas;
    this.options = options;
    this.gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!this.gl) throw new Error("WebGL2 is required");
    this.progress = 0;
    this.playing = true;
    this.startMs = performance.now();
    this.elapsed = 0;
    this.raf = 0;
    this.ready = false;
    this.capture = !!options.capture;
    this.aspect = options.aspect || "full";
    this.resizing = false;
    this.onViewportChange = () => this.resize();
    this.resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(this.onViewportChange) : null;
    if (this.resizeObserver) this.resizeObserver.observe(canvas);
    window.addEventListener("resize", this.onViewportChange);
  }

  async init() {
    const gl = this.gl;
    const root = this.options.shaderRoot || ".";
    const [vert, common, bright, blur, composite, scene] = await Promise.all([
      loadText(`${root}/shaders/fullscreen.vert`).catch(() => VERT_FALLBACK),
      loadText(`${root}/shaders/common.glsl`),
      loadText(`${root}/shaders/bright.frag`),
      loadText(`${root}/shaders/blur.frag`),
      loadText(`${root}/shaders/composite.frag`),
      loadText(this.options.sceneUrl),
    ]);

    const header = `#version 300 es
precision highp float;
in vec2 vUv;
`;
    this.progScene = program(gl, vert, `${header}${common}\n${scene}`, "scene");
    this.progBright = program(gl, vert, bright, "bright");
    this.progBlur = program(gl, vert, blur, "blur");
    this.progComposite = program(gl, vert, composite, "composite");

    this.uScene = uniforms(gl, this.progScene, ["uResolution", "uProgress"]);
    this.uBright = uniforms(gl, this.progBright, ["uScene", "uThreshold"]);
    this.uBlur = uniforms(gl, this.progBlur, ["uTex", "uDirection"]);
    this.uComp = uniforms(gl, this.progComposite, [
      "uScene",
      "uBloom",
      "uResolution",
      "uBloomStrength",
      "uExposure",
      "uVignette",
      "uProgress",
    ]);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.floatOk = !!(
      gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float")
    );
    this.resize();
    this.ready = true;
  }

  targetSize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.capture ? 1 : 2);
    let cssW = this.canvas.clientWidth || this.options.width || 1280;
    let cssH = this.canvas.clientHeight || this.options.height || 720;
    if (this.options.width && this.options.height) {
      cssW = this.options.width;
      cssH = this.options.height;
    }
    if (cssW < 2 || cssH < 2) return null;
    return {
      w: Math.max(2, Math.floor(cssW * dpr)),
      h: Math.max(2, Math.floor(cssH * dpr)),
    };
  }

  resize() {
    if (this.resizing || !this.gl) return;
    const size = this.targetSize();
    if (!size) return;
    const { w, h } = size;
    if (this.ready && this.texScene && this.canvas.width === w && this.canvas.height === h && this.width === w && this.height === h) {
      return;
    }
    this.resizing = true;
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.width = w;
    this.height = h;
    this.bw = Math.max(2, Math.floor(w * 0.5));
    this.bh = Math.max(2, Math.floor(h * 0.5));
    this.destroyTargets();
    this.texScene = makeTexture(gl, w, h, this.floatOk);
    this.fboScene = makeFbo(gl, this.texScene);
    this.texA = makeTexture(gl, this.bw, this.bh, this.floatOk);
    this.texB = makeTexture(gl, this.bw, this.bh, this.floatOk);
    this.fboA = makeFbo(gl, this.texA);
    this.fboB = makeFbo(gl, this.texB);
    this.resizing = false;
    if (this.ready) this.draw();
  }

  destroyTargets() {
    const gl = this.gl;
    for (const t of [this.texScene, this.texA, this.texB]) if (t) gl.deleteTexture(t);
    for (const f of [this.fboScene, this.fboA, this.fboB]) if (f) gl.deleteFramebuffer(f);
  }

  setProgress(p) {
    this.progress = ((p % 1) + 1) % 1;
    this.elapsed = this.progress * this.options.duration;
    this.startMs = performance.now() - this.elapsed * 1000;
  }

  setPlaying(playing) {
    this.playing = playing;
    if (playing) this.startMs = performance.now() - this.elapsed * 1000;
  }

  restart() {
    this.elapsed = 0;
    this.progress = 0;
    this.startMs = performance.now();
  }

  draw() {
    const gl = this.gl;
    const { duration, bloom = 0.9, exposure = 1.05, vignette = 0.55, threshold = 0.42 } = this.options;
    const size = this.targetSize();
    if (size && (this.canvas.width !== size.w || this.canvas.height !== size.h || this.width !== size.w || this.height !== size.h)) {
      this.resize();
      return;
    }

    if (!this.capture && this.playing) {
      this.elapsed = (performance.now() - this.startMs) / 1000;
      this.progress = (this.elapsed / duration) % 1;
    }

    gl.bindVertexArray(this.vao);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboScene);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.progScene);
    gl.uniform2f(this.uScene.uResolution, this.width, this.height);
    gl.uniform1f(this.uScene.uProgress, this.progress);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboA);
    gl.viewport(0, 0, this.bw, this.bh);
    gl.useProgram(this.progBright);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texScene);
    gl.uniform1i(this.uBright.uScene, 0);
    gl.uniform1f(this.uBright.uThreshold, threshold);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(this.progBlur);
    gl.uniform1i(this.uBlur.uTex, 0);
    for (let i = 0; i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboB);
      gl.bindTexture(gl.TEXTURE_2D, this.texA);
      gl.uniform2f(this.uBlur.uDirection, 1 / this.bw, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboA);
      gl.bindTexture(gl.TEXTURE_2D, this.texB);
      gl.uniform2f(this.uBlur.uDirection, 0, 1 / this.bh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.progComposite);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texScene);
    gl.uniform1i(this.uComp.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texA);
    gl.uniform1i(this.uComp.uBloom, 1);
    gl.uniform2f(this.uComp.uResolution, this.width, this.height);
    gl.uniform1f(this.uComp.uBloomStrength, bloom);
    gl.uniform1f(this.uComp.uExposure, exposure);
    gl.uniform1f(this.uComp.uVignette, vignette);
    gl.uniform1f(this.uComp.uProgress, this.progress);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  start() {
    const loop = () => {
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    if (this.resizeObserver) this.resizeObserver.disconnect();
    window.removeEventListener("resize", this.onViewportChange);
    this.destroyTargets();
  }
}

export async function bootPiece(options) {
  const canvas = options.canvas;
  const fallback = options.fallback;
  if (!canvas.getContext) {
    if (fallback) fallback.hidden = false;
    return null;
  }
  try {
    const engine = new PieceEngine(canvas, options);
    await engine.init();
    const params = new URLSearchParams(location.search);
    if (params.has("progress")) {
      engine.capture = true;
      engine.setProgress(parseFloat(params.get("progress")) || 0);
    }
    if (params.get("paused") === "1") engine.setPlaying(false);
    engine.start();
    window.CodeWorldsPiece = {
      setProgress: (p) => {
        engine.capture = true;
        engine.setProgress(p);
        engine.draw();
      },
      play: () => engine.setPlaying(true),
      pause: () => engine.setPlaying(false),
      restart: () => engine.restart(),
      getProgress: () => engine.progress,
      engine,
    };
    window.dispatchEvent(new Event("codeworlds-ready"));
    return engine;
  } catch (err) {
    console.error(err);
    if (fallback) {
      fallback.hidden = false;
      fallback.textContent = `This piece could not start: ${err.message}`;
    }
    throw err;
  }
}
