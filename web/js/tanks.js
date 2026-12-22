// Live vessels: up to three shapes at once, holding the game's own liquid. A second copy of the
// engine and renderer runs off the page, and each shape is cut out of it into its own canvas.
import { loadEngine, PHASE } from './engine.js'
import { Renderer } from './renderer.js'

const MIX = { blood: [1.15, 0, 0, 0], volt: [1.15, 0, 0, 0], fire: [0.7, 0, 0, 1], frost: [0.12, 0, 1.15, 0], acid: [0.1, 1.2, 0, 0] }
const SHADE = { blood: ['#fff', '#c08a94'], volt: ['#fff', '#c08a94'], fire: ['#fff', '#ff9a5c'], frost: ['#d5ecff', '#5fa6e6'], acid: ['#fff', '#8fb04a'] }
const INK = '#1c1013'

export class Tanks {
  static async open(url) {
    const t = new Tanks()
    t.engine = await loadEngine(url)
    t.engine.open(5, 0, PHASE.IDLE)
    t.canvas = document.createElement('canvas')
    t.ring = new Renderer(t.canvas)
    t.ring.bare = 1
    t.mat = Object.assign(document.createElement('canvas'), { width: 640, height: 360 })
    t.slots = []
    t.time = 0; t.odd = 0; t.acc = 0
    return t
  }

  // Each item: { canvas, shape, liquid, glass, level, from }. `level` is 0 to 1; `from` is where it starts.
  // A shape may be { body, ink } on a 100 box, or { paint(g, how), w, h } for lettering.
  show(items) {
    const n = items.length, e = this.engine, wide = 1280 / n
    this.slots = items.map((it, i) => {
      const w = it.shape.w ?? 100, h = it.shape.h ?? 100, k = Math.min((wide - 24) / (w + 14), 700 / (h + 14))
      return { ...it, w, h, k, cx: wide * (i + 0.5), cy: 360, now: it.from ?? 0, kick: 0, cells: null, wob: Math.random() * 9 }
    })
    // Render just enough pixels for the largest vessel on the page.
    const dpr = Math.min(devicePixelRatio || 1, 2)
    let need = 0.4
    for (const s of this.slots) {
      const box = s.canvas.clientWidth || 300
      s.canvas.width = Math.round(box * dpr); s.canvas.height = Math.round(box * dpr * (s.h + 14) / (s.w + 14))
      need = Math.max(need, s.canvas.width / ((s.w + 14) * s.k))
    }
    need = Math.min(need, 1.6)
    this.ring.resize(1280 * need, 720 * need)

    const g = this.mat.getContext('2d')
    g.setTransform(0.5, 0, 0, 0.5, 0, 0)
    this.slots.forEach((s, i) => { g.fillStyle = s.glass ?? '#f3dfb8'; g.fillRect(i * wide, 0, wide, 720) })
    this.ring.setMat(this.mat)

    // Which cells of the flow, and of the dye, are inside each shape.
    const c = Object.assign(document.createElement('canvas'), { width: 640, height: 360 }), m = c.getContext('2d', { willReadFrequently: true })
    this.slots.forEach((s) => { m.setTransform(0.5, 0, 0, 0.5, 0, 0); this.place(m, s); m.fillStyle = m.strokeStyle = '#fff'; this.trace(m, s, 1.5) })
    const px = m.getImageData(0, 0, 640, 360).data, inside = (x, y) => px[(y * 640 + x) * 4 + 3] > 90
    e.clear()
    e.solid.fill(0)
    for (let y = 3; y < 177; y++) for (let x = 3; x < 317; x++) if (inside(x * 2, y * 2)) e.solid[y * 320 + x] = 1
    e.seal()
    this.slots.forEach((s, i) => {
      const cells = [], from = Math.round(i * wide / 2), to = Math.round((i + 1) * wide / 2)
      for (let y = 4; y < 356; y++) for (let x = from; x < to; x++) if (x > 4 && x < 635 && inside(x, y)) cells.push(y * 640 + x)
      s.cells = Int32Array.from(cells)
      s.top = s.cy - s.h / 2 * s.k; s.bottom = s.cy + s.h / 2 * s.k
      this.fill(s, 1)
    })
    this.frames()
    this.draw()
  }

  hide() { this.slots = [] }

  place(g, s) { g.translate(s.cx, s.cy); g.scale(s.k, s.k); g.translate(-s.w / 2, -s.h / 2) }

  // Lay a shape down in the current colour, `fat` units larger all round.
  trace(g, s, fat = 0) {
    g.lineJoin = g.lineCap = 'round'
    if (s.shape.paint) { g.lineWidth = fat * 2; s.shape.paint(g, 'fillText'); if (fat) s.shape.paint(g, 'strokeText'); return }
    for (const [d, w] of s.shape.body) {
      const p = new Path2D(d)
      if (!w) g.fill(p)
      if (w || fat) { g.lineWidth = (w ?? 0) + fat * 2; g.stroke(p) }
    }
  }

  // The parts that never move: the cut-out and the ink around it.
  frames() {
    for (const s of this.slots) {
      const mk = () => Object.assign(document.createElement('canvas'), { width: s.canvas.width, height: s.canvas.height })
      const to = (g) => { const k = s.canvas.width / (s.w + 14); g.scale(k, k); g.translate(7, 7) }
      s.cut = mk(); s.rim = mk()
      let g = s.cut.getContext('2d'); to(g); g.fillStyle = g.strokeStyle = '#fff'; this.trace(g, s)
      g = s.rim.getContext('2d'); to(g); g.fillStyle = g.strokeStyle = s.ink ?? INK
      const fat = s.fat ?? 5
      g.save(); g.translate(0, fat * 0.5); this.trace(g, s, fat); g.restore(); this.trace(g, s, fat)
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(s.cut, 0, 0)
      g.globalCompositeOperation = 'source-over'; to(g); g.lineJoin = g.lineCap = 'round'
      // Light along the glass, then the drawing on it.
      if (!s.shape.paint) {
        const shine = mk(), q = shine.getContext('2d')
        to(q); q.fillStyle = q.strokeStyle = 'rgba(255,255,255,.34)'; this.trace(q, s)
        q.globalCompositeOperation = 'destination-out'; q.fillStyle = q.strokeStyle = '#000'; q.translate(2.2, 2.4); this.trace(q, s)
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(shine, 0, 0); g.restore()
      }
      for (const [d, w] of s.shape.ink ?? []) { const p = new Path2D(d); if (w) { g.lineWidth = w; g.stroke(p) } else g.fill(p) }
    }
  }

  // Hold the liquid at its level: top it up below the line, let it thin out above.
  fill(s, hard = 0) {
    const dye = this.engine.dye, mix = MIX[s.liquid], line = s.bottom - s.now * (s.bottom - s.top), t = this.time
    const fire = s.liquid === 'fire', off = hard || (fire ? 0.035 : 0.06)
    for (const c of s.cells) {
      const x = c % 640, y = (c / 640 | 0) * 2, o = c * 4
      const edge = line + Math.sin(x * 0.045 + t * 2.3 + s.wob) * 5 + Math.sin(x * 0.11 - t * 3.7) * 2.5 + s.kick * Math.sin(x * 0.07 + t * 13) * 26
      const deep = (y - edge) / 9
      if (deep > 0 && s.now > 0.01) {
        // Only the thin places are topped up, so thick ropes keep their shape and catch the light.
        const wet = dye[o] + dye[o + 1] + dye[o + 2]
        if (hard || wet < 0.62) { const k = (hard || 0.16) * Math.min(deep, 1); for (let i = 0; i < 3; i++) dye[o + i] += (mix[i] * 0.62 - dye[o + i]) * k }
        if (fire) dye[o + 3] += (0.92 - dye[o + 3]) * (hard || 0.2) * Math.min(deep, 1)
      }
      else { const k = 1 - off * Math.min(-deep * 0.4 + 0.1, 1); for (let i = 0; i < 4; i++) dye[o + i] *= k }
    }
  }

  // Splash vessel `i`; `u`, `v` say where (0 to 1) and `dx`, `dy` which way.
  stir(i, u, v, dx = 0, dy = 0, hard = false) {
    const s = this.slots[i]
    if (!s) return
    const x = s.cx + (u - 0.5) * (s.w + 14) * s.k, y = s.cy + (v - 0.5) * (s.h + 14) * s.k
    this.engine.push(x, y, 60, Math.max(-1200, Math.min(1200, dx)), Math.max(-1200, Math.min(1200, dy)), 0.6)
    if (hard) { this.engine.burst(x, y, 70, 2600); s.kick = 1 }
    s.kick = Math.min(1, s.kick + 0.05)
  }
  level(i, v) { const s = this.slots[i]; if (s) s.level = v }

  tick(dt) {
    if (!this.slots.length) return
    this.acc = Math.min(this.acc + dt, 0.05)
    if (this.acc < 1 / 62) return
    const e = this.engine
    for (; this.acc >= 1 / 62; this.acc -= 1 / 60) {
      this.time += 1 / 60; this.odd++
      for (const s of this.slots) {
        const rising = s.level - s.now
        s.now += Math.sign(rising) * Math.min(Math.abs(rising), 0.011 + Math.abs(rising) * 0.03)
        s.kick *= 0.965
        if (Math.abs(rising) > 0.02) {
          const line = s.bottom - s.now * (s.bottom - s.top)
          s.kick = Math.max(s.kick, 0.25)
          e.push(s.cx + Math.sin(this.time * 5) * 30, line, 70, Math.sin(this.time * 9) * 260, rising > 0 ? 420 : 160, 0.3)
        }
        if ((this.odd + (s.wob * 7 | 0)) % (s.liquid === 'fire' ? 9 : 26) === 0) {
          const o = s.cells[Math.random() * s.cells.length | 0], x = o % 640 * 2, y = (o / 640 | 0) * 2
          e.push(x, y, 80, (Math.random() - 0.5) * 620, s.liquid === 'fire' ? -520 : (Math.random() - 0.5) * 520, 0.6)
          if (s.liquid === 'acid' && Math.random() < 0.5) e.burst(x, y, 34, 900)
        }
        // Thick and thin threads, for the flow to fold together.
        if (this.odd % 3 === 0 && s.now > 0.05) {
          const line = s.bottom - s.now * (s.bottom - s.top), o = s.cells[Math.random() * s.cells.length | 0], x = o % 640 * 2, y = (o / 640 | 0) * 2, m = MIX[s.liquid], k = 0.9 + Math.random() * 1.1
          if (y > line + 20) { e.pour(x, y, 13 + Math.random() * 17, m[0] * k, m[1] * k, m[2] * k, m[3] * k * 0.3); e.push(x, y, 56, (Math.random() - 0.5) * 1500, (Math.random() - 0.5) * 1200, 0.7) }
        }
        this.fill(s)
      }
      e.flow(1 / 60, 90, this.time)
    }
    this.draw()
  }

  draw() {
    this.ring.draw(this.engine, this.time, 0, { liquidOnly: true })
    const z = this.ring.zoom, W = this.ring.w, H = this.ring.h
    for (const s of this.slots) {
      const g = s.canvas.getContext('2d'), w = s.canvas.width, h = s.canvas.height
      const sw = (s.w + 14) * s.k * z, sh = (s.h + 14) * s.k * z
      g.globalCompositeOperation = 'copy'
      g.drawImage(this.canvas, (s.cx - 640) * z + W / 2 - sw / 2, (s.cy - 360) * z + H / 2 - sh / 2, sw, sh, 0, 0, w, h)
      if (s.liquid === 'volt') this.sparks(g, s, w, h)
      // Darker toward the bottom, like anything deep.
      const shade = s.shade ??= g.createLinearGradient(0, h * 0.2, 0, h)
      if (!s.shaded) { const [a, b] = SHADE[s.liquid]; shade.addColorStop(0, a); shade.addColorStop(1, b); s.shaded = true }
      g.globalCompositeOperation = 'multiply'; g.fillStyle = shade; g.fillRect(0, 0, w, h)
      g.globalCompositeOperation = 'destination-in'; g.drawImage(s.cut, 0, 0)
      g.globalCompositeOperation = 'source-over'; g.drawImage(s.rim, 0, 0)
    }
  }

  sparks(g, s, w, h) {
    g.globalCompositeOperation = 'lighter'
    const beat = this.time * 7 | 0, rnd = (i) => { const v = Math.sin(i * 127.1 + beat * 311.7) * 43758.5; return v - Math.floor(v) }
    for (let b = 0; b < 3; b++) {
      if (rnd(b) < 0.35) continue
      g.beginPath()
      let x = w * (0.2 + 0.6 * rnd(b + 9))
      for (let y = h * (1 - s.now) - 10, i = 0; y < h; y += h / 22, i++) { g[i ? 'lineTo' : 'moveTo'](x, y); x += (rnd(b * 40 + i + Math.floor(this.time * 24)) - 0.5) * w * 0.16 }
      g.lineJoin = 'round'
      for (const [lw, c] of [[0.06, 'rgba(120,90,255,.35)'], [0.026, 'rgba(190,170,255,.8)'], [0.01, '#fff']]) { g.lineWidth = w * lw; g.strokeStyle = c; g.stroke() }
    }
  }
}
