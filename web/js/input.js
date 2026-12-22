// Keyboard, mouse, touch and gamepad, folded into one pad: a stick, an aim point and four keys.
import { KEY } from './engine.js'

export class Input {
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
    addEventListener('keydown', (e) => {
      if (!this.live() || e.ctrlKey || e.metaKey || e.altKey) return
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
      if (!e.repeat) {
        if (e.code === 'Space' || e.code === 'ShiftLeft') this.tapped |= KEY.DASH
        if (e.code === 'KeyE') this.tapped |= KEY.BLOW
        if (e.code === 'KeyQ') this.tapped |= KEY.RUSH
      }
      this.held.add(e.code)
      this.mode = 'keys'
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
    addEventListener('pointermove', (e) => {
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

  // Read the devices for one tick. `me` is where the fighter stands.
  read(me) {
    const p = this.pad, h = this.held
    let mx = (h.has('KeyD') || h.has('ArrowRight')) - (h.has('KeyA') || h.has('ArrowLeft'))
    let my = (h.has('KeyS') || h.has('ArrowDown')) - (h.has('KeyW') || h.has('ArrowUp'))
    let keys = this.tapped
    this.tapped = 0
    const g = navigator.getGamepads?.().find?.((x) => x && x.mapping === 'standard')
    if (g) {
      const dead = (v) => Math.abs(v) > 0.18 ? v : 0
      const [lx, ly, rx, ry] = g.axes.map(dead), was = this.was ?? []
      const hit = (i) => g.buttons[i]?.pressed && !was[i]
      if (lx || ly || rx || ry || g.buttons.some((b) => b.pressed)) this.mode = 'gamepad'
      if (this.mode === 'gamepad') {
        mx = lx; my = ly
        if (rx || ry) this.angle = Math.atan2(ry, rx)
        if (Math.hypot(rx, ry) > 0.55 || g.buttons[7]?.pressed) keys |= KEY.FIRE
        if (hit(0) || hit(5)) keys |= KEY.DASH
        if (hit(2) || hit(4) || hit(6)) keys |= KEY.BLOW
        if (hit(3)) keys |= KEY.RUSH
      }
      this.start = hit(9)
      this.was = g.buttons.map((b) => b.pressed)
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
