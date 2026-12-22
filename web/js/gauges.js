// The scoreboard's vessels: health, pressure and the three moves. Each holds a little liquid whose
// surface is a row of springs, so hits splash it, running drags it and cooldowns pour back in.
import { LIQUID } from './emblems.js'

const N = 22, INK = '#1c1013', PAD = 8
const layer = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })

export class Gauge {
  // `side` fills from left to right along a tube instead of from the bottom up.
  constructor(canvas, shape, { liquid = 'blood', glass = '#f3dfb8', w = 100, h = 100, side = false, icon } = {}) {
    Object.assign(this, { canvas, shape, glass, w, h, side, icon })
    this.colours = LIQUID[liquid]
    this.level = this.shown = this.trail = 1
    this.y = new Float32Array(N); this.v = new Float32Array(N)
    this.beads = []; this.time = Math.random() * 9; this.size = 0
    this.bubbles = Array.from({ length: 5 }, () => ({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 1.8, s: 0.1 + Math.random() * 0.2 }))
  }

  // Shapes are only redrawn when the page changes size.
  fit() {
    const box = this.canvas.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2)
    if (!box || this.size === box * dpr) return !!box
    this.size = box * dpr
    const W = this.canvas.width = Math.round(this.size), H = this.canvas.height = Math.round(this.size * (this.h + PAD * 2) / (this.w + PAD * 2))
    this.k = W / (this.w + PAD * 2)
    const make = (paint) => { const c = layer(W, H), g = c.getContext('2d'); g.setTransform(this.k, 0, 0, this.k, PAD * this.k, PAD * this.k); g.lineJoin = g.lineCap = 'round'; paint(g); return c }
    const trace = (g, colour, fat = 0, shape = this.shape) => { g.fillStyle = g.strokeStyle = colour; for (const [d, w] of shape.body) { const p = new Path2D(d); if (!w) g.fill(p); if (w || fat) { g.lineWidth = (w ?? 0) + fat * 2; g.stroke(p) } } }
    const whole = (g, c) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0); g.restore() }
    this.cut = make((g) => trace(g, '#fff'))
    this.back = make((g) => trace(g, this.glass))
    const shine = make((g) => { trace(g, 'rgba(255,255,255,.55)'); g.globalCompositeOperation = 'destination-out'; g.translate(2.4, 2.8); trace(g, '#000') })
    this.rim = make((g) => {
      trace(g, INK, 5); g.globalCompositeOperation = 'destination-out'; whole(g, this.cut); g.globalCompositeOperation = 'source-over'; whole(g, shine)
      g.fillStyle = g.strokeStyle = INK
      for (const [d, w] of this.shape.ink ?? []) { const p = new Path2D(d); if (w) { g.lineWidth = w; g.stroke(p) } else g.fill(p) }
      if (this.icon) {
        g.translate(23.5, 28); g.scale(0.53, 0.53)
        trace(g, INK, 8, this.icon); trace(g, '#fff6e0', 0, this.icon)
        g.fillStyle = g.strokeStyle = INK
        for (const [d, w] of this.icon.ink) { const p = new Path2D(d); if (w) { g.lineWidth = w * 1.3; g.stroke(p) } else g.fill(p) }
      }
    })
    return true
  }

  // Hit the surface at `at` (0 to 1 along it); hard knocks throw beads off it.
  splash(force, at = Math.random()) {
    const i = Math.round(1 + at * (N - 3))
    this.v[i] -= force; this.v[i - 1] -= force * 0.6; this.v[i + 1] -= force * 0.6
    for (let n = Math.min(9, Math.abs(force) / 45); n > 0 && this.beads.length < 24; n--) this.beads.push({ a: at + (Math.random() - 0.5) * 0.3, up: 1, va: (Math.random() - 0.5) * 0.9, vu: 50 + Math.random() * Math.abs(force) * 0.45, r: 1.4 + Math.random() * 2.6 })
  }

  tick(dt, level, lean = 0) {
    if (!this.fit()) return
    dt = Math.min(dt, 0.05); this.time += dt
    const drop = this.level - level
    if (drop > 0.03) this.splash(120 + drop * 420)
    this.level = level
    const was = this.shown
    this.shown += (level - this.shown) * Math.min(1, dt * 11)
    this.trail = Math.max(this.shown, this.trail - dt * (this.trail - this.shown > 0.02 ? 0.35 : 1))
    const { y, v } = this, moved = (this.shown - was) / Math.max(dt, 0.001)
    if (Math.abs(moved) > 0.08) v[1 + Math.random() * (N - 2) | 0] += (Math.random() - 0.5) * Math.min(3, Math.abs(moved)) * 90
    for (let s = 0; s < 3; s++) {
      const d = dt / 3
      for (let i = 0; i < N; i++) { const l = y[Math.max(i - 1, 0)], r = y[Math.min(i + 1, N - 1)]; v[i] += ((l + r - 2 * y[i]) * 1500 - y[i] * 60 - v[i] * 2.6 + lean * (i / (N - 1) - 0.5) * 2) * d }
      for (let i = 0; i < N; i++) y[i] = Math.max(-16, Math.min(16, y[i] + v[i] * d))
    }
    for (const b of this.beads) { b.a += b.va * dt; b.vu -= 330 * dt; b.up += b.vu * dt }
    this.beads = this.beads.filter((b) => b.up > -2)
    this.draw(dt)
  }

  draw(dt) {
    const g = this.canvas.getContext('2d'), { w, h, side, k } = this, [hi, mid, lo] = this.colours
    const long = side ? h : w, deep = side ? w : h
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, this.canvas.width, this.canvas.height)
    // In the frame below the surface runs along x and depth along y, whichever way the vessel lies.
    if (side) g.setTransform(0, k, -k, 0, (PAD + w) * k, PAD * k)
    else g.setTransform(k, 0, 0, k, PAD * k, PAD * k)
    const line = (lv) => deep * (1 - lv) + 1
    const body = (lv, sway, amp) => {
      g.beginPath(); g.moveTo(-2, deep + 2)
      for (let i = 0; i < N; i++) g.lineTo(-2 + (long + 4) * i / (N - 1), line(lv) + this.y[i] * amp + Math.sin(i * 0.62 + this.time * sway) * (side ? 2.4 : 2.2))
      g.lineTo(long + 2, deep + 2); g.closePath()
    }
    const top = line(this.shown)
    if (!this.icon && this.trail - this.shown > 0.01) { body(this.trail, 2, 0.5); g.fillStyle = '#ff9d86'; g.fill() }
    if (this.shown > 0.004) {
      body(this.shown + 0.025, -2.1, -0.7); g.fillStyle = lo; g.fill()
      body(this.shown, 2.7, 1)
      const f = side ? g.createLinearGradient(0, 0, long, 0) : g.createLinearGradient(0, top - 4, 0, deep)
      if (side) { f.addColorStop(0, hi); f.addColorStop(0.34, mid); f.addColorStop(1, lo) } else { f.addColorStop(0, hi); f.addColorStop(0.22, mid); f.addColorStop(1, lo) }
      g.fillStyle = f; g.fill()
      g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,225,205,.75)'; g.stroke()
      g.fillStyle = 'rgba(255,215,200,.5)'
      for (const b of this.bubbles) { b.y -= b.s * dt; if (b.y < 0) { b.y = 1; b.x = Math.random() } g.beginPath(); g.arc(b.x * long + Math.sin(this.time * 3 + b.r * 9), top + 5 + b.y * (deep - top), b.r, 0, 7); g.fill() }
    }
    g.fillStyle = mid
    for (const b of this.beads) { g.beginPath(); g.arc(b.a * long, top - b.up, b.r, 0, 7); g.fill() }
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalCompositeOperation = 'destination-in'; g.drawImage(this.cut, 0, 0)
    g.globalCompositeOperation = 'destination-over'; g.drawImage(this.back, 0, 0)
    g.globalCompositeOperation = 'source-over'; g.drawImage(this.rim, 0, 0)
  }
}
// A round flask for each move.
export const FLASK = { body: [['M37 1H63V18A41 41 0 1 1 37 18z']], ink: [['M37 9H63', 3.5]] }
// The pressure bottle: a glass cylinder with a nozzle, marked off in quarters.
export const TUBE = { w: 330, h: 60, body: [['M28 3H258C272 3 274 16 288 16H326V44H288C274 44 272 57 258 57H28C10 57 3 46 3 30C3 14 10 3 28 3z']], ink: [['M84 3V15M165 3V20M246 3V15', 3], ['M302 16V44', 3.5]] }
