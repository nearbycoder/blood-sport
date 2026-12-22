// The title is a pair of tanks: ten letters cut out of the page, with the game's own engine behind them.
import { loadEngine, PHASE } from './engine.js'
import { Renderer } from './renderer.js'
import { UPGRADES } from './data.js'
import { EMBLEMS, KINDS, vial } from './emblems.js'

document.getElementById('moves').innerHTML = UPGRADES.map((u, i) => { const k = KINDS[u.kind]; return `<li style="--ground:${k.ground};--dots:${k.dots};--type:${k.type}">${vial(EMBLEMS[i], 0.36 + (i * 7 % 5) * 0.12, k)}<b>${u.name}</b></li>` }).join('')

const hero = document.getElementById('hero'), tank = document.getElementById('tank'), plate = document.getElementById('plate')
const LINES = [['BLOOD', 338], ['SPORT', 694]]
const TALL = 455, LEFT = 40, INK = '#1c1013', PAPER = '#e8dabb'
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
let engine, ring, wide = 900, pour = 0, letters = []

// Both words, set to the same width, in world units.
function letter(g, how) {
  g.font = `400 ${TALL}px "League Gothic"`
  g.textBaseline = 'alphabetic'
  for (const [word, y] of LINES) {
    const w = g.measureText(word).width
    g.save(); g.translate(LEFT, y); g.scale((wide - LEFT) / w, 1); g[how](word, 0, 0); g.restore()
  }
}

function view() {
  const w = plate.clientWidth, h = plate.clientHeight
  const small = w <= 820
  const z = small ? w / (wide + 40) : Math.min((h - 30) / 722, (w * 0.7) / wide)
  return { w, h, z, x: small ? 0 : Math.max(w * 0.04 - LEFT * z, -LEFT * z + 16), y: (h - 720 * z) / 2 + 4 * z }
}

function cut() {
  const v = view(), k = Math.min(devicePixelRatio || 1, 2), g = plate.getContext('2d')
  plate.width = v.w * k; plate.height = v.h * k
  g.fillStyle = PAPER; g.fillRect(0, 0, plate.width, plate.height)
  g.setTransform(k * v.z, 0, 0, k * v.z, k * v.x, k * v.y)
  g.lineJoin = 'round'
  // A hard shadow first, then the hole, then its rim.
  g.fillStyle = g.strokeStyle = INK; g.lineWidth = 12
  g.save(); g.translate(0, 11); letter(g, 'fillText'); letter(g, 'strokeText'); g.restore()
  g.globalCompositeOperation = 'destination-out'; letter(g, 'fillText')
  g.globalCompositeOperation = 'source-over'; letter(g, 'strokeText')
  if (ring) {
    ring.resize()
    ring.fit *= v.z / (ring.zoom / ring.w * v.w)
    ring.pan[0] = (v.w / 2 - v.x) / v.z - 640
    ring.pan[1] = (v.h / 2 - v.y) / v.z - 360
  }
}

// Tell the engine which cells are inside a letter, and find each letter's middle.
function mold() {
  const c = Object.assign(document.createElement('canvas'), { width: 320, height: 180 }), g = c.getContext('2d', { willReadFrequently: true })
  g.scale(0.25, 0.25); g.lineWidth = 6; g.lineJoin = 'round'
  letter(g, 'fillText'); letter(g, 'strokeText')
  const px = g.getImageData(0, 0, 320, 180).data
  for (let i = 0; i < 57600; i++) engine.solid[i] = px[i * 4 + 3] > 110 && i > 640 && i < 56960 && i % 320 > 1 && i % 320 < 318 ? 1 : 0
  engine.seal()
  letters = LINES.flatMap(([word, y]) => {
    const all = g.measureText(word).width
    return [...word].map((ch, i) => {
      const from = g.measureText(word.slice(0, i)).width, w = g.measureText(ch).width
      return { x: LEFT + (from + w / 2) / all * (wide - LEFT), w: w / all * (wide - LEFT), y, wait: (i + (y > 400 ? 2.5 : 0)) * 0.13, cells: [] }
    })
  })
  for (const l of letters) for (let y = Math.floor((l.y - 330) / 2); y < l.y / 2; y += 6) for (let x = Math.floor((l.x - l.w / 2) / 2); x < (l.x + l.w / 2) / 2; x += 6) if (engine.solid[(y >> 1) * 320 + (x >> 1)] > 0) l.cells.push([x, y])
}

const mouse = { x: 0, y: 0, t: 0, down: false }
function stir(e) {
  if (!engine) return
  const v = view(), box = plate.getBoundingClientRect()
  const x = (e.clientX - box.left - v.x) / v.z, y = (e.clientY - box.top - v.y) / v.z
  const dt = Math.max((e.timeStamp - mouse.t) / 1000, 0.006)
  if (dt < 0.15) {
    const vx = Math.max(-1500, Math.min(1500, (x - mouse.x) / dt)), vy = Math.max(-1500, Math.min(1500, (y - mouse.y) / dt))
    engine.push(x, y, 62, vx, vy, 0.6)
    tip(x, y, 30, 0.35)
  }
  Object.assign(mouse, { x, y, t: e.timeStamp })
}
const tip = (x, y, r, n) => engine.pour(x, y, r, pour === 0 ? n : n * 0.25, pour === 1 ? n : 0, pour === 2 ? n : 0, pour === 3 ? n : 0)
// What feeds the letters: mostly blood, plus whatever has been chosen.
const glug = (x, y) => engine.pour(x, y, 40, pour === 0 ? 0.19 : 0.1, pour === 1 ? 0.17 : 0, pour === 2 ? 0.17 : 0, pour === 3 ? 0.3 : 0)
plate.addEventListener('pointermove', stir)
plate.addEventListener('pointerdown', (e) => { stir(e); if (engine) { tip(mouse.x, mouse.y, 80, 1.1); engine.burst(mouse.x, mouse.y, 60, 2600) } })
document.querySelector('.taps').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pour]')
  if (!b) return
  pour = Number(b.dataset.pour)
  for (const o of b.parentNode.querySelectorAll('button')) o.setAttribute('aria-pressed', o === b)
  // Show what it does right away: a splash in every letter.
  if (engine) for (const l of letters) { const [x, y] = l.cells[Math.floor(Math.random() * l.cells.length)] ?? [0, 0]; tip(x * 2, y * 2, 70, 1.2); engine.burst(x * 2, y * 2, 50, 1500) }
})

let t = 0, then = 0, seen = true, n = 0
function step() {
  t += 1 / 60; n++
  for (const [i, l] of letters.entries()) {
    if (t < l.wait || !l.cells.length) continue
    let wet = 0
    for (let k = n % 3; k < l.cells.length; k += 3) { const [x, y] = l.cells[k], o = (y * 640 + x) * 4; wet += Math.min(engine.dye[o] + engine.dye[o + 1] + engine.dye[o + 2], 1.6) }
    wet /= l.cells.length / 3
    // Top each letter up from above, in glugs, whenever it runs low.
    const sway = Math.sin(t * 2.1 + i * 1.7)
    if (wet < (pour === 3 ? 1.1 : 0.88) + 0.12 * Math.sin(t * 0.7 + i)) {
      const x = l.x + sway * l.w * 0.2, y = l.y - 300
      glug(x, y); engine.push(x, y + 30, 46, sway * 90, 620, 0.3)
    }
    if ((n + i * 41) % 400 === 0) { const [x, y] = l.cells[Math.floor(Math.random() * l.cells.length)]; engine.push(x * 2, y * 2, 90, sway * 700, -500, 0.8) }
  }
  engine.flow(1 / 60, 260, t)
}
function frame(now) {
  if (seen) requestAnimationFrame(frame)
  const late = Math.min((now - (then || now)) / 1000, 0.05)
  then = now
  for (let left = frame.debt = (frame.debt ?? 0) + late; left >= 1 / 60; left -= 1 / 60) { step(); frame.debt -= 1 / 60 }
  ring.draw(engine, t, 0, { liquidOnly: true })
}

await document.fonts.load(`400 100px "League Gothic"`)
cut()
addEventListener('resize', cut)
try {
  engine = await loadEngine(new URL('../wasm/bloodsport.wasm', import.meta.url))
  engine.open(1, 0, PHASE.IDLE)
  ring = new Renderer(tank)
  const inside = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), g = inside.getContext('2d')
  g.fillStyle = '#e9d3ae'; g.fillRect(0, 0, 8, 8)
  ring.setMat(inside)
  ring.bare = 1
  mold(); cut()
  // Start part full, so the title reads from the first frame.
  for (const l of letters) for (const [x, y] of l.cells) if (y * 2 > l.y - 190) engine.pour(x * 2, y * 2, 16, 0.5)
  if (still) { for (let i = 0; i < 90; i++) step(); ring.draw(engine, t, 0, { liquidOnly: true }) } else {
    requestAnimationFrame(frame)
    new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { then = 0; requestAnimationFrame(frame) } }).observe(hero)
  }
  window.READY = true
} catch (err) {
  // The letters stay plain red, which is a fine title too.
  console.warn('Hero simulation unavailable:', err)
  tank.style.visibility = 'hidden'; hero.style.background = '#b5121c'
}
