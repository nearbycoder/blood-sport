// WebGL2 renderer. Reads the engine's dye, velocity and sprite rows straight out of wasm memory.
import * as SH from './shaders.js'
import { GRID } from './engine.js'

const FIELD = [1280, 720], STAIN = [1280, 720]

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('This game needs WebGL 2. Update your browser or turn on hardware acceleration.')
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot draw to float textures, which the liquid needs.')
    gl.getExtension('OES_texture_float_linear')
    this.gl = gl
    this.canvas = canvas
    this.quality = 1
    this.twang = new Float32Array(16)
    this.fx = { hurt: 0, grey: 0, rush: 0, punch: 0, low: 0, hype: 0.2, flashes: 0 }
    this.tint = [0.32, 3.5, 3.1]
    this.mix = [0, 0, 0]
    this.bare = 0
    this.pan = [0, 0]
    this.fit = 1
    this.strip = 0
    const P = (vs, fs) => program(gl, vs, fs)
    this.p = {
      field: P(SH.QUAD_VS, SH.FIELD_FS), drop: P(SH.DROP_VS, SH.DROP_FS), stain: P(SH.QUAD_VS, SH.STAIN_FS),
      ring: P(SH.QUAD_VS, SH.RING_FS), sprite: P(SH.SPRITE_VS, SH.SPRITE_FS), spark: P(SH.SPARK_VS, SH.SPARK_FS),
      bolt: P(SH.BOLT_VS, SH.BOLT_FS), rope: P(SH.QUAD_VS, SH.ROPE_FS), down: P(SH.QUAD_VS, SH.DOWN_FS),
      up: P(SH.QUAD_VS, SH.UP_FS), print: P(SH.QUAD_VS, SH.PRINT_FS), fade: P(SH.QUAD_VS, SH.FADE_FS),
    }
    const { gw, gh, dw, dh } = GRID
    this.dye = texture(gl, gl.RGBA32F, dw, dh, gl.RGBA, gl.FLOAT, gl.NEAREST)
    // Velocity only tints fast liquid, so nearest is fine where float filtering is missing.
    const lin = gl.getExtension('OES_texture_float_linear') ? gl.LINEAR : gl.NEAREST
    this.vu = texture(gl, gl.R32F, gw, gh, gl.RED, gl.FLOAT, lin)
    this.vv = texture(gl, gl.R32F, gw, gh, gl.RED, gl.FLOAT, lin)
    this.field = target(gl, gl.RGBA16F, ...FIELD)
    this.stain = target(gl, gl.RGBA8, ...STAIN)
    this.mat = null
    this.empty = gl.createVertexArray()
    this.sprites = rows(gl, [4, 4, 4, 4])
    this.specks = rows(gl, [4, 4])
    this.bolts = rows(gl, [4, 1])
    this.resize()
  }

  // Take a 2D canvas as the ring's mat.
  setMat(source) {
    const gl = this.gl
    this.mat ??= gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.mat)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  // Match the canvas on the page, or take a size in pixels when it is not on one.
  resize(pw, ph) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.quality
    const box = pw ? { width: pw / dpr, height: ph / dpr } : this.canvas.getBoundingClientRect()
    let w = Math.max(2, Math.round(box.width * dpr)), h = Math.max(2, Math.round(box.height * dpr))
    const over = Math.max(w / 2560, h / 1600, 1)
    w = Math.round(w / over); h = Math.round(h / over)
    if (this.w === w && this.h === h) return
    const gl = this.gl
    this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h
    this.scene && [this.scene, ...this.blooms].forEach((t) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo) })
    this.scene = target(gl, gl.RGBA16F, w, h)
    this.blooms = []
    for (let i = 1; i <= 5; i++) this.blooms.push(target(gl, gl.RGBA16F, Math.max(2, w >> i), Math.max(2, h >> i)))
  }

  // World units to device pixels. `fit` 1 shows the whole ring; larger fills the window.
  get zoom() {
    const all = Math.min(this.w / 1300, this.h / (this.strip ? 822 : 730)), fill = Math.max(this.w / 1280, this.h / 720)
    return all + (fill - all) * (this.fit > 1 ? 1 : 0)
  }

  // World y at the middle of the screen: lower when the scoreboard has a strip of its own.
  get midY() { return this.strip ? 397 : 360 }

  toWorld(cx, cy) {
    const box = this.canvas.getBoundingClientRect(), z = this.zoom
    return [((cx - box.left) / box.width - 0.5) * this.w / z + 640, ((cy - box.top) / box.height - 0.5) * this.h / z + this.midY]
  }

  toScreen(x, y) {
    const box = this.canvas.getBoundingClientRect(), z = this.zoom
    return [((x - 640 - this.pan[0]) * z / this.w + 0.5) * box.width + box.left, ((y - this.midY - this.pan[1]) * z / this.h + 0.5) * box.height + box.top]
  }

  // Let the old rounds' stains fade by `amount` (1 wipes the mat clean).
  scrub(amount) {
    const gl = this.gl
    this.into(this.stain)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA)
    this.pass(this.p.fade, { amount })
    gl.disable(gl.BLEND)
  }

  into(t) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null)
    gl.viewport(0, 0, t ? t.w : this.w, t ? t.h : this.h)
  }

  use(p, uniforms) {
    const gl = this.gl
    gl.useProgram(p.id)
    let unit = 0
    for (const k in uniforms) {
      const u = p.at[k], v = uniforms[k]
      if (!u) continue
      if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u, unit++) }
      else if (typeof v === 'number') gl.uniform1f(u, v)
      else if (v.length === 2) gl.uniform2fv(u, v)
      else if (v.length === 3) gl.uniform3fv(u, v)
      else gl.uniform4fv(u, v)
    }
  }

  pass(p, uniforms) {
    this.use(p, uniforms)
    this.gl.bindVertexArray(this.empty)
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3)
  }

  strips(set, { n, data }) {
    if (!n) return
    const gl = this.gl
    gl.bindVertexArray(set.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, set.buf)
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)
  }

  draw(engine, time, lag, { liquidOnly = false } = {}) {
    const gl = this.gl, p = this.p, fx = this.fx
    const { gw, gh, dw, dh } = GRID
    gl.disable(gl.BLEND)
    gl.activeTexture(gl.TEXTURE0)
    const put = (t, w, h, f, d) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, f, gl.FLOAT, d) }
    put(this.dye, dw, dh, gl.RGBA, engine.dye)
    put(this.vu, gw, gh, gl.RED, engine.u)
    put(this.vv, gw, gh, gl.RED, engine.v)

    // 1. The liquid field: smoothed dye plus airborne drops.
    this.into(this.field)
    this.pass(p.field, { dye: this.dye })
    let drops = { n: 0 }
    if (!liquidOnly) {
      drops = engine.drops(lag)
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE)
      this.use(p.drop, { mixIn: this.mix })
      this.strips(this.specks, drops)
    }

    // 2. Let it soak in.
    this.into(this.stain)
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX)
    this.pass(p.stain, { field: this.field.tex })
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND)

    // 3. The ring and everyone in it.
    const res = [this.w, this.h], zoom = this.zoom, cam = [640 + this.pan[0], this.midY + this.pan[1]]
    const view = { res, cam, zoom, time }
    this.into(this.scene)
    this.pass(p.ring, { ...view, field: this.field.tex, stain: this.stain.tex, canvasTex: this.mat, vu: this.vu, vv: this.vv, hype: fx.hype, flashes: fx.flashes, drained: this.drained ? 1 : 0, tint: this.tint, bare: this.bare })
    if (!liquidOnly) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      this.use(p.sprite, view); this.strips(this.sprites, engine.sprites(lag))
      this.use(p.spark, view); this.strips(this.specks, { n: drops.n, data: engine.drops(lag).data })
      this.use(p.bolt, view); this.strips(this.bolts, engine.bolts())
      this.pass(p.rope, { ...view, twang: this.twang })
      gl.disable(gl.BLEND)
    }

    // 4. Bloom, then print to the screen.
    let from = this.scene
    this.blooms.forEach((b, i) => { this.into(b); this.pass(p.down, { src: from.tex, texel: [1 / from.w, 1 / from.h], first: i ? 0 : 1 }); from = b })
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
    for (let i = this.blooms.length - 1; i > 0; i--) { const s = this.blooms[i]; this.into(this.blooms[i - 1]); this.pass(p.up, { src: s.tex, texel: [1 / s.w, 1 / s.h] }) }
    gl.disable(gl.BLEND)
    this.into(null)
    this.pass(p.print, { scene: this.scene.tex, bloom: this.blooms[0].tex, res, time, hurt: fx.hurt, grey: fx.grey, rush: fx.rush, punch: fx.punch, low: fx.low })
  }
}

function program(gl, vs, fs) {
  const id = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Shader: ${gl.getShaderInfoLog(s)}`)
    gl.attachShader(id, s)
  }
  gl.linkProgram(id)
  if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Link: ${gl.getProgramInfoLog(id)}`)
  const at = {}
  for (let i = 0, n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const name = gl.getActiveUniform(id, i).name
    at[name.replace('[0]', '')] = gl.getUniformLocation(id, name)
  }
  return { id, at }
}

function texture(gl, internal, w, h, format, type, filter) {
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texStorage2D(gl.TEXTURE_2D, 1, internal, w, h)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return t
}

function target(gl, internal, w, h) {
  const tex = texture(gl, internal, w, h, 0, 0, gl.LINEAR)
  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
  return { tex, fbo, w, h }
}

function rows(gl, sizes) {
  const vao = gl.createVertexArray(), buf = gl.createBuffer(), stride = sizes.reduce((a, b) => a + b) * 4
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  let off = 0
  sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i, 1); off += s * 4 })
  gl.bindVertexArray(null)
  return { vao, buf }
}
