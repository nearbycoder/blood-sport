// Keyboard, mouse, touch and gamepad, folded into one pad: a stick, an aim point and four keys.
import { KEY } from './engine.js'

// Standard-layout buttons: 0-3 the face, 4-5 bumpers, 6-7 triggers, 9 Start, 12-15 the d-pad.
const PADKEYS = { 0: KEY.DASH, 5: KEY.DASH, 2: KEY.BLOW, 4: KEY.BLOW, 6: KEY.BLOW, 3: KEY.RUSH }
// What is printed on the four face buttons, bottom, right, left, top.
const FACES = [
  [/054c|playstation|dualsense|dualshock|^wireless controller/i, ['✕', '○', '□', '△']],
  [/057e|nintendo|joy-con|switch/i, ['B', 'A', 'Y', 'X']],
  [/./, ['A', 'B', 'X', 'Y']],
]

export class Input {
  #mode
  // Whichever device was touched last: keys, touch or gamepad. The page shows that one's buttons.
  get mode() { return this.#mode }
  set mode(m) { if (m !== this.#mode) { this.#mode = m; document.documentElement.classList.toggle('pad', m === 'gamepad') } }

  constructor(surface, toWorld) {
    this.held = new Set()
    this.tapped = 0
    this.mouse = { x: 0, y: 0, down: false, right: false, used: false }
    this.sticks = { move: null, aim: null }
    this.touch = false
    this.mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'
    if (this.mode === 'touch') document.documentElement.classList.add('touch')
    this.toWorld = toWorld
    this.pad = { mx: 0, my: 0, ax: 640, ay: 100, keys: 0 }
    this.angle = -Math.PI / 2
    this.live = () => true
    this.lost = () => {}
    this.hits = []; this.face = FACES.at(-1)[1]; this.seen = null; this.gp = null; this.padAt = -1e9; this.nudge = 0; this.leaning = false
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      this.mode = 'keys'
      if (!this.live()) return
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
      if (!e.repeat) {
        if (e.code === 'Space' || e.code === 'ShiftLeft') this.tapped |= KEY.DASH
        if (e.code === 'KeyE') this.tapped |= KEY.BLOW
        if (e.code === 'KeyQ') this.tapped |= KEY.RUSH
      }
      this.held.add(e.code)
    })
    addEventListener('keyup', (e) => this.held.delete(e.code))
    addEventListener('blur', () => this.drop())
    surface.addEventListener('contextmenu', (e) => e.preventDefault())
    surface.addEventListener('pointerdown', (e) => {
      if (!this.live()) return
      if (e.pointerType === 'touch') return this.finger(e, 'down')
      this.mode = 'keys'
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.used = true
      if (e.button === 0) this.mouse.down = true
      if (e.button === 2) this.tapped |= KEY.BLOW
    })
    addEventListener('pointerdown', (e) => { if (this.mode === 'gamepad') this.mode = e.pointerType === 'touch' ? 'touch' : 'keys' }, { capture: true })
    addEventListener('pointermove', (e) => {
      // A bumped desk should not take the menu away from the gamepad; a hand on the mouse should.
      if (this.mode === 'gamepad' && e.pointerType === 'mouse' && performance.now() - this.padAt > 400 && (this.nudge += Math.abs(e.movementX) + Math.abs(e.movementY)) > 12) this.mode = 'keys'
      if (e.pointerType === 'touch') return this.finger(e, 'move')
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.used = true
    })
    const up = (e) => { if (e.pointerType === 'touch') this.finger(e, 'up'); else if (e.button === 0 || e.type === 'pointercancel') this.mouse.down = false }
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }

  drop() { this.held.clear(); this.mouse.down = false; this.sticks.move = this.sticks.aim = null; this.tapped = 0 }
  tap(key) { this.tapped |= key }

  // Left thumb walks, right thumb aims and fires. Each stick appears where the thumb lands.
  finger(e, what) {
    if (what === 'down') {
      if (!this.touch) { this.touch = true; document.documentElement.classList.add('touch') }
      this.mode = 'touch'
      const side = e.clientX < innerWidth / 2 ? 'move' : 'aim'
      this.sticks[side] ??= { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }
      return
    }
    for (const side of ['move', 'aim']) {
      const s = this.sticks[side]
      if (!s || s.id !== e.pointerId) continue
      if (what === 'up') { this.sticks[side] = null; continue }
      const dx = e.clientX - s.x0, dy = e.clientY - s.y0, d = Math.hypot(dx, dy), max = 56
      if (d > max) { s.x0 += dx * (1 - max / d); s.y0 += dy * (1 - max / d) }
      s.x = (e.clientX - s.x0) / max; s.y = (e.clientY - s.y0) / max
    }
  }

  // Once a frame, before anything reads it: which gamepad is in use, and what was just pressed on it.
  poll(now) {
    const pads = [...navigator.getGamepads?.() ?? []].filter((g) => g?.connected && g.mapping === 'standard')
    // Buttons already down when the page opens were meant for the page before.
    const first = !this.seen, seen = this.seen ?? new Map()
    this.seen = new Map(); this.hits = []
    const last = this.gp
    this.gp = pads.find((g) => g.index === last?.index) ?? null
    for (const g of pads) {
      const down = g.buttons.map((b) => b.pressed), was = seen.get(g.index) ?? [], hits = first ? [] : down.flatMap((d, i) => d && !was[i] ? [i] : [])
      this.seen.set(g.index, down)
      if (first || !hits.length && !(g.index === last?.index && down.includes(true)) && !g.axes.slice(0, 4).some((v) => Math.abs(v) > 0.4)) continue
      if (g.id !== last?.id) {
        this.face = FACES.find(([id]) => id.test(g.id || 'pad'))[1]
        this.face.forEach((f, i) => document.documentElement.style.setProperty(`--b${i}`, `"${f}"`))
      }
      this.gp = g; this.hits = hits; this.mode = 'gamepad'; this.padAt = now; this.nudge = 0
    }
    if (last && !this.gp) { this.lost(); if (this.mode === 'gamepad') this.mode = 'keys' }
  }
  press(button) { this.tapped |= PADKEYS[button] ?? 0 }
  // The way the d-pad or left stick is pushed: left, right, up, down or nothing.
  heading(stick = true) {
    const g = this.gp
    if (!g) return null
    const b = (i) => g.buttons[i]?.pressed
    if (b(12)) return 'up'
    if (b(13)) return 'down'
    if (b(14)) return 'left'
    if (b(15)) return 'right'
    const [x, y] = g.axes, far = Math.max(Math.abs(x), Math.abs(y))
    this.leaning = stick && far > (this.leaning ? 0.35 : 0.55)
    return !this.leaning ? null : Math.abs(x) > Math.abs(y) ? x < 0 ? 'left' : 'right' : y < 0 ? 'up' : 'down'
  }

  // Read the devices for one tick. `me` is where the fighter stands.
  read(me) {
    const p = this.pad, h = this.held
    let mx = (h.has('KeyD') || h.has('ArrowRight')) - (h.has('KeyA') || h.has('ArrowLeft'))
    let my = (h.has('KeyS') || h.has('ArrowDown')) - (h.has('KeyW') || h.has('ArrowUp'))
    let keys = this.tapped
    this.tapped = 0
    const g = this.gp
    if (g && this.mode === 'gamepad') {
      const [lx, ly, rx, ry] = g.axes.map((v) => Math.abs(v) > 0.18 ? v : 0)
      mx = lx; my = ly
      if (rx || ry) this.angle = Math.atan2(ry, rx)
      if (Math.hypot(rx, ry) > 0.55 || g.buttons[7]?.pressed) keys |= KEY.FIRE
    }
    if (this.mode === 'touch') {
      const m = this.sticks.move, a = this.sticks.aim
      if (m) { mx = m.x; my = m.y }
      if (a && Math.hypot(a.x, a.y) > 0.25) { this.angle = Math.atan2(a.y, a.x); keys |= KEY.FIRE }
    }
    if (this.mode === 'keys') {
      const [ax, ay] = this.toWorld(this.mouse.x, this.mouse.y)
      if (this.mouse.used) { p.ax = ax; p.ay = ay }
      if (this.mouse.down || h.has('KeyJ')) keys |= KEY.FIRE
    } else {
      p.ax = me.x + Math.cos(this.angle) * 260
      p.ay = me.y + Math.sin(this.angle) * 260
    }
    p.mx = mx; p.my = my; p.keys = keys
    return p
  }
}
