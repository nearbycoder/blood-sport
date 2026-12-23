// The gamepad's way around a menu: a boxing glove that jumps from button to button and punches them.
import { EMBLEMS } from './emblems.js'

const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }

// Which box a push in one direction lands on, or -1. Boxes are DOMRects.
// Sideways never leaves its row; up and down take the next row even when it is off to one side.
export function nearest(from, boxes, way) {
  const [dx, dy] = WAYS[way]
  const span = (r) => dx ? [r.left, r.right, r.top, r.bottom] : [r.top, r.bottom, r.left, r.right]
  const s = dx + dy, [a0, a1, c0, c1] = span(from)
  let best = -1, low = Infinity
  boxes.forEach((r, i) => {
    const [b0, b1, d0, d1] = span(r)
    // It has to lie ahead, not just be a bigger box around the same spot.
    if (((b0 + b1) - (a0 + a1)) * s < 4 || (s > 0 ? b1 <= a1 + 1 : b0 >= a0 - 1)) return
    const gap = Math.max(0, s > 0 ? b0 - a1 : a0 - b1), aside = Math.max(0, d0 - c1, c0 - d1), off = Math.abs((d0 + d1) - (c0 + c1)) / 2
    if (dx && aside) return
    const cost = gap + aside * 0.1 + off * 0.03
    if (cost < low) { low = cost; best = i }
  })
  return best
}

export class Hand {
  constructor(screen, el) {
    this.screen = screen; this.el = el
    this.x = this.y = this.vx = this.vy = 0
    this.hit = 0; this.out = false
    this.calm = matchMedia('(prefers-reduced-motion: reduce)')
    const { body, ink } = EMBLEMS[0]
    el.innerHTML = `<svg viewBox="-6 -6 112 112"><g stroke="#1c1013" stroke-linejoin="round" stroke-linecap="round">${body.map(([d], i) => `<path d="${d}" fill="${i ? '#fff1d6' : '#2f63b8'}" stroke-width="7"/>`).join('')}${ink.map(([d, w]) => w ? `<path d="${d}" fill="none" stroke-width="${w}"/>` : `<path d="${d}"/>`).join('')}</g></svg><b data-b="0"></b>`
  }

  // What the glove is on. Real focus, so screen readers and the keyboard agree with it.
  get at() { const el = document.activeElement; return el !== this.screen && this.screen.contains(el) ? el : null }
  spots() {
    const main = this.screen.querySelector('.stable [data-first]:not(:disabled)')
    return [...this.screen.querySelectorAll('button:not(:disabled), a[href], input')].filter((el) => {
      // Fighters are changed with left and right, so the bench only matters when there is nothing else to be on.
      if (el.closest('.bench') && (main || el.getAttribute('aria-pressed') !== 'true')) return false
      return el.getClientRects().length > 0
    })
  }
  grab(el) {
    if (!el) return false
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return true
  }
  // Where a screen starts: its main button, or its first real choice. B already goes back.
  home() { return this.grab(this.screen.querySelector('[data-first]:not(:disabled, .back)') ?? this.screen.querySelector('.bench [aria-pressed="true"], .pick, .kit button, .opts input') ?? this.spots()[0]) }

  // True when it got somewhere.
  move(way) {
    const now = this.at
    if (!now) return this.home()
    if (now.type === 'range' && WAYS[way][0]) {
      const old = now.value
      now.value = Number(old) + WAYS[way][0] * now.step
      if (now.value !== old) now.dispatchEvent(new Event('input', { bubbles: true }))
      return now.value !== old
    }
    const all = this.spots().filter((el) => el !== now), i = nearest(now.getBoundingClientRect(), all.map((el) => el.getBoundingClientRect()), way)
    if (i >= 0) return this.grab(all[i])
    // Nothing further that way: a page taller than the screen scrolls instead.
    if (WAYS[way][1]) this.screen.scrollBy({ top: WAYS[way][1] * innerHeight * 0.4, behavior: this.calm.matches ? 'auto' : 'smooth' })
    return false
  }
  press() {
    const el = this.at
    if (!el) return void this.home()
    this.hit = 1
    el.click()
  }
  drop() { this.at?.blur() }

  // Follow the button, which may itself be moving. `shown` is false whenever the pad is not in charge.
  tick(dt, shown) {
    const el = shown ? this.at : null
    if (!el) { if (this.out) { this.out = false; this.el.hidden = true } return }
    const r = el.getBoundingClientRect(), nook = Math.min(r.height * 0.3, 18)
    if (!this.out) this.el.hidden = false
    const size = this.el.offsetWidth
    let x = r.right - nook, y = r.bottom - nook
    const slides = el.type === 'range'
    this.el.classList.toggle('slides', slides)
    // Beside bare words, so it never sits on the line below; on the corner of anything with an edge.
    if (el.matches('.wet, .back, a')) { x = r.right + size * 0.12; y = r.top + r.height / 2 - size * 0.24 }
    if (slides) { x = r.left + 13 + (r.width - 26) * (el.value - el.min) / (el.max - el.min); y = r.bottom - 6 }
    x = Math.min(x + size * 0.27, innerWidth - size * 0.52); y = Math.min(y + size * 0.32, innerHeight - size * 0.52)
    if (!this.out || this.calm.matches) { this.x = x; this.y = y; this.vx = this.vy = 0 }
    this.out = true
    for (let left = Math.min(dt, 0.05); left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008)
      this.vx += ((x - this.x) * 620 - this.vx * 34) * h; this.vy += ((y - this.y) * 620 - this.vy * 34) * h
      this.x += this.vx * h; this.y += this.vy * h
    }
    this.hit = Math.max(0, this.hit - dt * 6)
    const jab = Math.sin(this.hit * Math.PI) * size * 0.3, lean = Math.max(-28, Math.min(28, this.vx * 0.012))
    this.el.style.transform = `translate(${this.x - size / 2 - jab * 0.6}px,${this.y - size / 2 - jab * 0.7}px) scale(${1 + jab / size * 0.7})`
    this.el.style.setProperty('--lean', `${lean - 40}deg`)
  }
}
