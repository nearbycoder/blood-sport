// The show: runs the engine at a fixed 60 ticks a second, draws it, and puts the words around it.
import { loadEngine, PHASE, EV } from './engine.js'
import { Renderer } from './renderer.js'
import { Tanks } from './tanks.js'
import { paintMat } from './mat.js'
import { Input } from './input.js'
import { Hand } from './hand.js'
import * as audio from './audio.js'
import * as views from './screens.js'
import { BOOT, DROP, EMBLEMS, RINGS, depth } from './emblems.js'
import { FLASK, Gauge, TUBE } from './gauges.js'
import { save, keep } from './store.js'
import { BOSSES, DEBUT, FIGHTERS, FOES, TINTS, TRAINING, UPGRADES, UP_MAX } from './data.js'

const $ = (id) => document.getElementById(id)
const STEP = 1 / 60
const screen = $('screen'), over = $('over'), pen = over.getContext('2d')
const WASM = new URL('../wasm/bloodsport.wasm', import.meta.url)

let engine, ring, input, hand, board, flood, tanks
let mode = 'title'          // title, bout, corner, paused, over, gym
let busy = false            // a flood is crossing the screen, so clicks wait
let acc = 0, then = 0, freeze = 0, clock = 0, shake = 0, hype = 0.2, tally = 0, lastBeat = 0, stale = 0
let notes = [], shown = {}, banked = true, slowFrames = 0, frames = 0, coach = null, chosen = save.fighter
const still = { mx: 0, my: 0, ax: 640, ay: 100, keys: 0 }
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms))
const beat = () => new Promise((ok) => requestAnimationFrame(ok))

// ---- Bout control ----------------------------------------------------------------------------------

// The autopilot fights behind the title. It gets a few moves and a few seconds' start, so there is
// something to watch; the head start is spread over frames so nothing on screen stutters.
async function exhibition(ticks = 90, progress) {
  engine.open(Math.random() * 2 ** 31, Math.floor(Math.random() * 5), PHASE.FIGHT, [5, 4, 5])
  engine.bot(true)
  for (const id of [0, 6 + Math.floor(Math.random() * 3), 2]) engine.grant(id, 2)
  for (let i = 0; i < ticks; i++) { engine.tick(still, STEP); if (i % 5 === 4) { progress?.(i / ticks); await beat() } }
  engine.events().next()
  board = engine.read()
  ring.scrub(1)
}

// Cut to another scene: the screen floods, `change` happens under the surface, and it drains away.
async function cut(change, { colour = 'blood', rest = 0 } = {}) {
  if (busy) return
  busy = true
  document.activeElement?.blur()
  audio.play('flood')
  flood.front(true)
  if (flood.level < 1 || flood.move) await flood.to(1, 0.34, { flip: 0, colour })
  await change()
  audio.play('drain')
  then = 0; busy = false
  await flood.to(rest, 0.6, { flip: 0 })
  if (!busy) flood.front(false)
}

const bare = () => { $('hud').hidden = $('boss').hidden = $('pause').hidden = $('coach').hidden = true; $('call').replaceChildren(); audio.band(false) }
async function attract() {
  bare()
  await exhibition()
  mode = 'title'
  title()
}

function fight(fighter) {
  save.fighter = chosen = fighter
  save.record.bouts++
  keep()
  mode = 'bout'; banked = false; tally = 0; notes = []; shown = {}
  engine.open((Math.random() * 2 ** 31) >>> 0, fighter, PHASE.FIGHT, save.training)
  board = engine.read()
  ring.scrub(1)
  show('')
  $('call').replaceChildren()
  $('hud').hidden = $('pause').hidden = false
  coach = save.taught ? null : lessons()
  audio.band(true)
  input.drop()
}

function openGym() {
  mode = 'gym'; notes = []; shown = {}
  engine.open(1, save.fighter, PHASE.GYM, save.training)
  board = engine.read()
  engine.brush(brush)
  ring.scrub(1)
  $('hud').hidden = $('pause').hidden = false
  $('boss').hidden = true
  audio.band(true)
  input.drop()
  gymPanel()
}

// Teeth are paid out once, whichever way a bout ends.
function bank() {
  if (banked) return
  banked = true
  const b = engine.read()
  save.teeth += b.teeth
  const past = save.best
  const best = { score: past.score && b.score > past.score, round: past.round && b.round > past.round, combo: past.combo && b.bestCombo > past.combo }
  save.best.score = Math.max(save.best.score, Math.round(b.score))
  save.best.round = Math.max(save.best.round, b.round)
  save.best.combo = Math.max(save.best.combo, b.bestCombo)
  keep()
  return best
}

function pause() {
  if (busy || mode !== 'bout' && mode !== 'gym') return
  pause.from = mode
  mode = 'paused'
  audio.band(false)
  audio.ride(false, 0, hype, 0)
  input.drop()
  flood.to(0.3, 0.7, { flip: 0, colour: 'blood' })
  show(views.pause(pause.from === 'gym', board.round, engine.levels), 'dim')
}

function resume() {
  mode = pause.from ?? 'bout'
  then = 0
  audio.band(true)
  flood.to(0, 0.4)
  mode === 'gym' ? gymPanel() : show('')
}

// ---- Screens ---------------------------------------------------------------------------------------

// `sheet` screens hide the ring completely, so it need not run behind them.
function show(html, cls = '', vessels = []) {
  screen.className = cls
  screen.innerHTML = html
  screen.scrollTop = 0
  const spots = [...screen.querySelectorAll('canvas.glass')]
  if (vessels.length) tanks.show(vessels.map((v, i) => ({ ...v, canvas: spots[i] })))
  else tanks.hide()
  // In the gym the pad belongs to the fighter until the d-pad reaches for the panel.
  if (input?.mode === 'gamepad') { if (html && mode !== 'gym') hand.home() }
  else if (input?.mode !== 'touch') screen.querySelector('[data-first]')?.focus({ preventScroll: true })
}

const title = () => show(views.title(), 'front', [{ shape: views.WORDMARK, liquid: 'blood', glass: '#f6e8c9', level: 0.74, from: 0.2, fat: 4.5 }])
function fighters(from) {
  const s = views.STABLE[chosen], full = save.owned[chosen] ? 0.78 : 0.1
  show(views.fighters(chosen), 'sheet', [{ shape: views.HEARTY, liquid: s.liquid, glass: s.glass, level: full, from: from ?? 0.05 }])
}
const train = () => show(views.train(), 'sheet')

function corner() {
  mode = 'corner'
  const b = engine.read()
  flood.front(false)
  flood.to(0.2, 0.9, { flip: 0, colour: 'blood' })
  settle()
  $('coach').hidden = true
  show(views.corner(b, engine.levels), 'dim', [b.offer0, b.offer1, b.offer2].map((id) => {
    const u = UPGRADES[id]
    if (!u) return { shape: DROP, liquid: 'blood', glass: '#fff1d6', level: 0.8, from: 0 }
    const k = views.look(id), l = engine.levels[id]
    return { shape: EMBLEMS[id], liquid: k.liquid, glass: k.glass, from: depth(l, UP_MAX[id]), level: depth(l + 1, UP_MAX[id]) }
  }))
}

async function verdict(retired) {
  mode = 'over'
  const best = bank() ?? {}, b = { ...board }, won = b.round > 15 || retired && b.round === 15
  busy = true
  bare()
  show('')
  audio.play('flood')
  // A knockout comes down from the top. A towel comes up from the canvas.
  const down = flood.to(1, retired ? 0.5 : 1.1, { flip: retired ? 0 : 1, colour: won ? 'gold' : 'blood' })
  await down
  busy = false
  settle()
  show(views.verdict({ won, retired, b, who: FIGHTERS[chosen].name, best, levels: engine.levels }), won ? 'bled gold' : 'bled')
}

let brush = 0, folded = innerWidth < 1000
function gymPanel() {
  // Folding and mopping redraw the panel; the glove stays on the button it just pressed.
  const { do: act } = input.mode === 'gamepad' && hand.at?.closest('.gym') ? hand.at.dataset : {}
  show(views.gym(engine.levels, brush, folded), 'open')
  if (act) hand.grab(screen.querySelector(`[data-do="${act}"]`))
}

const acts = {
  title: () => cut(() => { bank(); return attract() }),
  fighters: () => cut(() => fighters(), { colour: views.STABLE[chosen].liquid }), train: () => cut(train),
  how: () => cut(() => show(views.how(), 'sheet')), settings: () => cut(() => show(views.settings(), 'sheet', [{ shape: DROP, liquid: 'blood', glass: '#f6e8c9', level: 0.8, from: 0 }])),
  gym: () => cut(openGym), resume,
  again: () => cut(() => fight(chosen)),
  fight: () => save.owned[chosen] && cut(() => fight(chosen), { colour: views.STABLE[chosen].liquid }),
  towel: () => verdict(true),
  choose(n) {
    if (n === chosen) return
    chosen = n
    if (save.owned[n]) { save.fighter = n; keep() }
    audio.play('glug'); fighters()
    screen.querySelector(`[data-do="choose"][data-n="${n}"]`).focus({ preventScroll: true })
  },
  sign() {
    const f = FIGHTERS[chosen]
    if (save.owned[chosen] || save.teeth < f.cost) return audio.play('deny')
    save.teeth -= f.cost; save.owned[chosen] = true; save.fighter = chosen; keep()
    audio.play('take'); fighters(0.1); tanks.stir(0, 0.5, 0.6, 0, -900, true)
  },
  drill(n, el) {
    const t = TRAINING[n], l = save.training[n], cost = t.cost(l)
    if (l >= t.max || cost > save.teeth) { audio.play('deny'); el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); return }
    save.teeth -= cost; save.training[n]++; keep(); audio.play('take'); audio.play('glug')
    train()
    // Redrawn at the new price; pour from the old level to the new one.
    const now = screen.querySelector(`[data-do="drill"][data-n="${n}"]`), v = now.querySelector('.vial')
    v.style.setProperty('--level', depth(l, t.max)); void v.getBoundingClientRect(); v.style.setProperty('--level', depth(l + 1, t.max))
    now.classList.add('got'); now.focus({ preventScroll: true })
  },
  async pick(n, el) {
    if (mode !== 'corner' || busy) return
    busy = true
    const at = [...screen.querySelectorAll('.pick')].indexOf(el), id = [board.offer0, board.offer1, board.offer2][at]
    audio.play('take'); audio.play('glug')
    el.classList.add('took'); el.closest('.trio').classList.add('done')
    tanks.level(at, 1.04); tanks.stir(at, 0.5, 0.6, 0, -900, true)
    await nap(560)
    if (board.picks > 1) { engine.pick(n); board = engine.read(); busy = false; if (board.phase === PHASE.CORNER) return corner() }
    busy = false
    await cut(() => {
      if (board.phase === PHASE.CORNER) engine.pick(n)
      ring.scrub(0.35)
      board = engine.read()
      mode = 'bout'; show(''); input.drop()
    }, { colour: UPGRADES[id] ? views.look(id).liquid : 'blood' })
  },
  reroll() { if (mode === 'corner' && !busy && engine.read().rerolls) { audio.play('glug'); engine.pick(3); corner() } },
  set(_, el) {
    const k = el.dataset.k, v = el.dataset.v
    save.set[k] = k === 'liquid' ? v : JSON.parse(v)
    apply(); keep()
    for (const b of el.parentNode.children) b.setAttribute('aria-pressed', b === el)
  },
  brush(n, el) { brush = n; engine.brush(n); for (const b of el.parentNode.children) b.setAttribute('aria-pressed', b === el) },
  invite(n) { if (n > 9) $('boss-name').textContent = BOSSES[n].name; engine.invite(n, 420 + Math.random() * 700, 120 + Math.random() * 480) },
  lv(n, el) {
    const l = (engine.levels[n] + 1) % (UP_MAX[n] + 1), u = UPGRADES[n]
    engine.grant(n, l); engine.read(); audio.play('glug')
    el.querySelector('.vial').style.setProperty('--level', depth(l, UP_MAX[n]))
    el.setAttribute('aria-label', `${u.name}, level ${l} of ${UP_MAX[n]}`)
    $('told').innerHTML = l ? `<b>${u.name} ${l}</b> ${u.line(l)}` : `<b>${u.name}</b> Off.`
  },
  fold() { folded = !folded; gymPanel() },
  mop: openGym,
}
screen.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]')
  if (!el || el.disabled || busy) return
  audio.wake()
  if (!['pick', 'drill', 'choose', 'sign', 'lv'].includes(el.dataset.do)) audio.play('click')
  acts[el.dataset.do](Number(el.dataset.n), el)
  // In the gym the keys belong to the fighter, not to the button just clicked.
  if (mode === 'gym' && input.mode !== 'gamepad') document.activeElement?.blur()
})
screen.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { save.set[k] = Number(e.target.value); e.target.style.setProperty('--v', e.target.value); apply(); keep() } })

// Any vessel on the page can be stirred with the pointer, and cards lean toward it.
screen.addEventListener('pointermove', (e) => {
  const spots = [...screen.querySelectorAll('canvas.glass')]
  spots.forEach((c, i) => {
    const r = c.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height
    if (u > 0 && u < 1 && v > 0 && v < 1) tanks.stir(i, u, v, e.movementX * 60, e.movementY * 60)
  })
  const card = e.target.closest?.('.pick')
  if (card) { const r = card.getBoundingClientRect(); card.style.setProperty('--rx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); card.style.setProperty('--ry', ((e.clientY - r.top) / r.height - 0.5).toFixed(3)) }
})
const hum = (e) => { const el = e.target.closest?.('.wet, .pick, .btn, .kit button'); if (el && el !== hum.last) audio.play('glug'); hum.last = el }
screen.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') hum(e) })

// ---- Gamepad ---------------------------------------------------------------------------------------

const START = 9, A = 0, B = 1, Y = 3
let turn = null, deaf = 0, polled = 0
// A screen that arrives mid-fight ignores the buttons for a moment, so a dash never picks a card.
const settle = () => { deaf = performance.now() + 450 }

function hands(now) {
  requestAnimationFrame(hands)
  const dt = Math.min((now - (polled || now)) / 1000, 0.1)
  polled = now
  input.poll(now)
  if (input.hits.length) audio.wake()
  if (input.mode === 'gamepad') input.live() ? padPlay(now) : padMenu(now)
  else turn = null
  hand.tick(dt, input.mode === 'gamepad')
}

// One step when a direction is pushed, then a steady run while it is held.
function steer(now, way, step) {
  if (!way) turn = null
  else if (turn?.way !== way) { turn = { way, at: now + 380 }; step(way) }
  else if (now > turn.at) { turn.at = now + 130; step(way) }
}

function padPlay(now) {
  let hits = input.hits
  if (hits.includes(START)) return pause()
  // The gym panel takes the d-pad, and A while the glove is on it. Walking off lets go.
  if (mode === 'gym') {
    if (hand.at && (hits.includes(B) || Math.hypot(...input.gp.axes.slice(0, 2)) > 0.5)) hand.drop()
    if (hand.at && hits.includes(A)) { hits = hits.filter((b) => b !== A); hand.press() }
    if (mode !== 'gym' || busy) return
    steer(now, input.heading(false), (way) => { if (hand.move(way)) audio.play('glug') })
  }
  for (const b of hits) input.press(b)
}

function padMenu(now) {
  const way = input.heading(), hit = (b) => input.hits.includes(b)
  // Whatever is held while the screen changes has to be let go before it counts.
  if (busy || now < deaf) { turn = way && { way, at: Infinity }; return }
  if (hit(A) || hit(START) && mode === 'title' && screen.className === 'front') {
    if (hand.at?.closest('.bench')) audio.play('deny')
    else hand.press()
  } else if (hit(B) || hit(START) && mode === 'paused') screen.querySelector('[data-do="resume"], .back, .count [data-do="title"]')?.click()
  else if (hit(Y) && mode === 'corner') acts.reroll()
  else steer(now, way, (way) => {
    const side = way === 'left' ? 4 : way === 'right' ? 1 : 0
    if (side && screen.querySelector('.stable')) { acts.choose((chosen + side) % 5); return void hand.home() }
    if (!hand.move(way)) return
    audio.play('glug')
    // The liquid in a card sloshes when the glove lands on it.
    const card = [...screen.querySelectorAll('.pick')].indexOf(hand.at)
    if (card >= 0) tanks.stir(card, 0.5, 0.6, side === 4 ? -700 : 700, -300, true)
  })
}

function apply() {
  audio.levels(save.set.music, save.set.sfx)
  ring.tint = tanks.ring.tint = TINTS[save.set.liquid] ?? TINTS.Blood
}

// ---- What just happened ----------------------------------------------------------------------------

function call(head, sub = '', cls = '', len = 1.9) {
  const d = document.createElement('div')
  d.className = cls
  d.style.setProperty('--len', `${len}s`)
  d.innerHTML = `<h2 data-t="${head}">${head}</h2>${sub ? `<p>${sub}</p>` : ''}`
  $('call').replaceChildren(d)
  setTimeout(() => d.remove(), len * 1000)
}
const jolt = (v) => { shake = Math.min(shake + v, 26) }
const note = (x, y, text, size, color) => { if (notes.length < 70) notes.push({ x: x + (Math.random() - 0.5) * 16, y, text, size, color, age: 0, vx: (Math.random() - 0.5) * 50 }) }
const buzz = (ms) => { if (input.mode === 'touch') navigator.vibrate?.(ms) }

// Set the nearest rope wobbling where a body hit it.
function twang(e) {
  const gaps = [e.x - 40, 1240 - e.x, e.y - 40, 680 - e.y], s = gaps.indexOf(Math.min(...gaps))
  ring.twang[s * 4] = s < 2 ? e.y : e.x
  ring.twang[s * 4 + 1] = Math.min(e.a / 28, 17)
}

const on = {
  [EV.KILL](e) { audio.play('kill', 0.8 + e.b / 40); jolt(e.b / 14); hype += 0.05 },
  [EV.HURT](e) { audio.play('hurt'); jolt(13); gauges.life.splash(420); freeze = 0.07; ring.fx.hurt = 1; hype = Math.max(hype - 0.12, 0); note(e.x, e.y - 30, `−${Math.round(e.a)}`, 40, '#ff4a40'); buzz(40) },
  [EV.DASH]() { audio.play('dash') },
  [EV.BLOW](e) { audio.play('blow'); jolt(e.b ? 8 : 11); ring.fx.punch = 1; freeze = 0.03; buzz(20) },
  [EV.RUSH]() { audio.play('rush'); jolt(18); ring.fx.punch = 1; hype = 1; call('Blood rush', '', 'gold small', 1.1); freeze = 0.1 },
  [EV.ROUND](e) {
    const r = e.a, face = FOES[DEBUT[r]]
    audio.play('bell', 1)
    if (r % 5) call(`Round ${r}`, face && r > 1 ? `New face: ${face.name}. ${face.note}` : r > 15 ? 'Title defence' : '', '', face ? 2.9 : 1.8)
    if (r === 6 || r === 11) ring.scrub(0.9)
  },
  [EV.BOSS](e) { const b = BOSSES[e.a]; audio.play('roar', e.a - 10); audio.play('cheer', 1); hype = 0.9; call(b.name, `${b.record}. ${b.note}`, 'red', 3.6); jolt(12); $('boss-name').textContent = b.name },
  [EV.BOSS_DOWN]() { audio.play('blast', 1.2); audio.play('fanfare'); jolt(26); freeze = 0.22; ring.fx.punch = 1; hype = 1; call('Knockout', '', 'red', 2.4) },
  [EV.BELL](e) { audio.play('bell', 3); audio.play('cheer', 0.8); if (e.a % 5) call(e.a === 1 ? 'First blood' : `Round ${e.a} is yours`, '', 'small', 1.9) },
  [EV.CHAMP]() { save.record.titles++; keep(); audio.play('fanfare'); setTimeout(() => call('New champion', 'The belt is yours. Now keep it.', 'gold', 3), 1400) },
  [EV.TOOTH]() { tally = clock - (on.toothAt ?? -9) < 0.6 ? tally + 1 : 0; on.toothAt = clock; audio.play('tooth', tally) },
  [EV.SPIT]() { audio.play('spit') },
  [EV.SHATTER](e) { audio.play('shatter'); jolt(4); hype += 0.05; if (e.a === 0) note(e.x, e.y - 20, 'Cracked!', 26, '#efe4cb') },
  [EV.SLAM](e) { audio.play('slam', e.a); jolt(Math.min(e.a / 7, 6)); if (e.a > 16) note(e.x, e.y - 24, 'Slam!', 24 + Math.min(e.a / 3, 16), '#f6c945') },
  [EV.BLAST](e) { audio.play('blast', e.a); jolt(3 + e.a * 6) },
  [EV.ZAP]() { audio.play('zap') },
  [EV.KO]() { audio.play('ko'); jolt(26); freeze = 0.25; ring.fx.hurt = 1; audio.band(false); call('Down goes the heart', '', 'red small', 2.6); buzz(200) },
  [EV.ROPE](e) { audio.play('rope', e.a); twang(e) },
  [EV.PARRY](e) { audio.play('parry'); note(e.x, e.y - 14, 'Returned!', 24, '#f6c945'); hype += 0.04 },
  [EV.NUMBER](e) { note(e.x, e.y, Math.round(e.a), e.b ? 42 : 19 + Math.min(e.a / 5, 14), e.b ? '#f6c945' : '#fff6e0') },
  [EV.SPOUT]() { audio.play('spout'); jolt(5) },
  [EV.DRY]() { audio.play('dry'); const t = $('tank'); t.classList.remove('dry'); void t.offsetWidth; t.classList.add('dry'); setTimeout(() => t.classList.remove('dry'), 700) },
  [EV.COMBO](e) { audio.play('cheer', 0.5); hype += 0.15; if (e.a % 20 === 0) call(`${e.a} straight`, '', 'gold small', 1.2) },
  [EV.BLOCK](e) { audio.play('block'); note(e.x, e.y - 34, 'Shrugged off', 28, '#efe4cb'); jolt(4) },
  [EV.FREEZE]() { audio.play('freeze') },
  [EV.ROAR](e) { audio.play('roar', e.a); jolt(7) },
  [EV.CORNER]() { if (mode === 'bout' && board.phase === PHASE.CORNER) corner() },
}

// ---- First-bout coaching: one line at a time, each cleared by doing it. ---------------------------

function lessons() {
  const t = () => input.mode === 'touch', g = () => input.mode === 'gamepad'
  return {
    i: 0, held: 0,
    steps: [
      [() => t() ? 'Left thumb to move' : g() ? 'Left stick to move' : 'W A S D to move', (p) => Math.hypot(p.mx, p.my) > 0.3, 0.5],
      [() => t() ? 'Right thumb to aim and spray' : g() ? 'Right stick to aim and spray' : 'Hold the mouse button to spray', (p) => p.keys & 1, 0.9],
      [() => 'Low on pressure? Stop spraying and stand in blood', (p, b) => !(p.keys & 1) && b.tank < b.maxTank * 0.98, 1.6],
      [() => t() ? 'Tap Dash to slip through trouble' : g() ? `${input.face[0]} to dash through trouble` : 'Space to dash through trouble', (p) => p.keys & 2, 0],
      [() => t() ? 'Tap Body blow when they crowd you' : g() ? `${input.face[2]} for a body blow when they crowd you` : 'E for a body blow when they crowd you', (p) => p.keys & 4, 0],
    ],
  }
}
function teach(pad) {
  const el = $('coach')
  if (!coach || mode !== 'bout') { el.hidden = true; return }
  const [text, done, need] = coach.steps[coach.i]
  if (board.clock < 1.6 && coach.i === 0) return
  el.hidden = false
  const s = text()
  if (el.textContent !== s) el.textContent = s
  if (done(pad, board)) coach.held += STEP
  if (coach.held > need) { coach.i++; coach.held = 0; if (coach.i >= coach.steps.length) { coach = null; save.taught = true; keep() } }
}

// ---- Scoreboard ------------------------------------------------------------------------------------

function put(id, v) { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v } }
function flag(el, id, cls, v) { const k = id + cls; if (shown[k] !== v) { shown[k] = v; el.classList.toggle(cls, v) } }

let gauges
function vessels() {
  const at = (id) => $(id).querySelector('canvas')
  gauges = {
    life: new Gauge(at('life'), views.HEARTY), tank: new Gauge(at('tank'), TUBE, { ...TUBE, side: true }),
    dash: new Gauge(at('m-dash'), FLASK, { icon: BOOT }), blow: new Gauge(at('m-blow'), FLASK, { icon: RINGS }), rush: new Gauge(at('m-rush'), FLASK, { icon: EMBLEMS[22], liquid: 'fire', glass: '#ffe9b8' }),
  }
}
const drift = { x: 0, y: 0, vx: 0, vy: 0 }
function scoreboard(b, dt) {
  // Everything on the scoreboard leans against whichever way you are thrown.
  const vx = dt > 0 ? Math.max(-700, Math.min(700, (b.x - drift.x) / dt)) : 0, vy = dt > 0 ? Math.max(-700, Math.min(700, (b.y - drift.y) / dt)) : 0
  const ax = vx - drift.vx, ay = vy - drift.vy
  drift.x = b.x; drift.y = b.y; drift.vx += ax * Math.min(1, dt * 10); drift.vy += ay * Math.min(1, dt * 10)
  const hp = Math.max(0, b.hp / b.maxHp), foot = engine.levels[3], blow = engine.levels[15]
  put('hp-n', Math.max(0, Math.ceil(b.hp))); put('tank-n', Math.round(b.tank))
  flag($('life'), 'life', 'low', hp < 0.3)
  gauges.life.tick(dt, hp, ax * 1.3)
  const p = b.tank / b.maxTank, firing = input.pad.keys & 1 && b.tank > 0
  // The artery only runs while the bottle is filling, and the hose shakes the bottle.
  flag($('hud'), 'hud', 'feeding', p > gauges.tank.level + 0.0004)
  if (firing && Math.random() < 0.3) gauges.tank.splash(34)
  gauges.tank.tick(dt, p, ay * 1.3)
  const move = (k, p, ready) => { gauges[k].tick(dt, ready ? 1 : p * 0.86, ax); const el = $(`m-${k}`); if (ready && shown[k] === false) gauges[k].splash(190, 0.5); shown[k] = ready; flag(el, `m-${k}`, 'ready', ready) }
  move('dash', 1 - b.dashCd / (1.15 * (1 - foot * 0.12)), b.dashCd <= 0)
  move('blow', 1 - b.blowCd / (5.2 * (1 - blow * 0.13)), b.blowCd <= 0)
  move('rush', b.rushT > 0 ? Math.min(1, b.rushT / 6) : b.rush / 100, b.rush >= 100 && b.rushT <= 0); flag($('m-rush'), 'm-rush', 'on', b.rushT > 0)
  put('score', mode === 'gym' ? 'Open gym' : Math.round(b.score).toLocaleString())
  put('round', mode === 'gym' ? 'Nothing hurts you here' : b.boss ? `Round ${b.round}: main event` : `Round ${b.round}: ${Math.max(0, Math.ceil(b.left))} to go`)
  put('teeth', b.teeth)
  const c = b.combo > 2 ? `${b.combo}<small>×${b.cheer.toFixed(2).replace(/\.?0+$/, '')} points</small>` : ''
  if (shown.combo !== c) { const el = $('combo'); shown.combo = c; el.innerHTML = c; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump') }
  const boss = b.boss > 0
  if (shown.boss !== boss) { shown.boss = boss; $('boss').hidden = !boss }
  if (boss) { const v = b.bossHp.toFixed(3); if (shown.bossHp !== v) { shown.bossHp = v; $('boss').style.setProperty('--p', v) } }
}

function thumbs() {
  for (const side of ['move', 'aim']) {
    const el = $(`t-${side}`), s = input.sticks[side]
    el.classList.toggle('on', !!s && input.live())
    if (s) { el.style.left = `${s.x0}px`; el.style.top = `${s.y0}px`; el.style.setProperty('--x', `${s.x * 38}px`); el.style.setProperty('--y', `${s.y * 38}px`) }
  }
}

function scribble(dt) {
  const k = over.width / innerWidth, z = ring.zoom / ring.w * innerWidth
  pen.setTransform(k, 0, 0, k, 0, 0)
  pen.clearRect(0, 0, innerWidth, innerHeight)
  pen.textAlign = 'center'; pen.lineJoin = 'round'
  notes = notes.filter((n) => (n.age += dt) < 0.8)
  for (const n of notes) {
    const u = n.age / 0.8, pop = u < 0.12 ? 0.6 + u * 5 : 1.2 - Math.min((u - 0.12) * 2, 0.2)
    const [x, y] = ring.toScreen(n.x + n.vx * u, n.y - 46 * (1 - (1 - u) ** 2))
    pen.globalAlpha = Math.min(1, (1 - u) * 3)
    pen.font = `400 ${Math.max(11, n.size * z * pop * 1.15)}px "League Gothic"`
    pen.lineWidth = Math.max(3, n.size * z * 0.2); pen.strokeStyle = '#1c1013'; pen.strokeText(n.text, x, y)
    pen.fillStyle = n.color; pen.fillText(n.text, x, y)
  }
  pen.globalAlpha = 1
}

// ---- The loop --------------------------------------------------------------------------------------

function tick() {
  const playing = mode === 'bout' || mode === 'gym'
  const pad = playing ? input.read(board) : still
  if (playing && board.clock < 0.35) pad.keys &= ~1
  engine.tick(pad, STEP)
  board = engine.read()
  for (const e of engine.events()) {
    // The title screen fights in silence.
    if (mode === 'title') { if (e.kind === EV.ROPE) twang(e); continue }
    on[e.kind]?.(e)
  }
  if (mode === 'title' && !busy) {
    if (board.phase === PHASE.CORNER) { engine.pick(Math.floor(Math.random() * 3)); ring.scrub(0.4); board = engine.read() }
    if (board.phase === PHASE.DOWN && board.clock > 1.5 || board.round > 9) exhibition(5)
  }
  if (playing) teach(pad)
  if (mode === 'bout' && board.phase === PHASE.DOWN && board.clock > 1.7) verdict(false)
}

function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min((now - (then || now)) / 1000, 0.1)
  then = now
  clock += dt
  if (mode === 'bout' || mode === 'gym') adapt(dt)
  tanks.tick(dt)
  // Nothing moves in the ring while a menu or a flood hides it.
  if (screen.classList.contains('sheet') || flood.level >= 1 || mode === 'corner' || mode === 'over') {
    if (mode === 'corner' && stale) { stale = 0; ring.draw(engine, board.time, 0) }
    acc = 0; audio.ride(false, 0, hype, 0); scribble(9)
    return
  }
  const moving = mode !== 'paused'
  if (freeze > 0) freeze -= dt
  else if (moving) {
    acc = Math.min(acc + dt, STEP * 4)
    while (acc >= STEP) { acc -= STEP; tick(); if (freeze > 0) { acc = 0; break } }
  }
  const b = board, fx = ring.fx, ease = (k, rate) => { fx[k] = Math.max(0, fx[k] - dt * rate) }
  ease('hurt', 1.8); ease('punch', 3.6)
  hype += ((b.boss ? 0.55 : 0.18) - hype) * dt * 0.22
  hype = Math.min(hype, 1)
  fx.hype = hype; fx.flashes = save.set.flash ? hype * hype * 1.4 : 0
  if (!save.set.flash) fx.punch = 0
  const live = mode === 'bout' || mode === 'corner' || mode === 'over'
  fx.grey += ((live && b.phase === PHASE.DOWN ? 1 : 0) - fx.grey) * Math.min(dt * 2.5, 1)
  fx.rush += ((live && b.rushT > 0 ? 1 : 0) - fx.rush) * Math.min(dt * 7, 1)
  fx.low = mode === 'bout' && b.hp > 0 && b.hp < b.maxHp * 0.3 ? 1 : 0
  if (fx.low && clock - lastBeat > 0.75) { lastBeat = clock; audio.play('beat') }
  shake *= Math.exp(-dt * 9)
  const s = shake * save.set.shake
  ring.pan[0] = (Math.random() - 0.5) * s; ring.pan[1] = (Math.random() - 0.5) * s
  for (let i = 1; i < 16; i += 4) ring.twang[i] *= Math.exp(-dt * 6)
  const L = engine.levels, brushed = mode === 'gym' ? brush : 0
  ring.mix = [brushed === 1 || L[8] ? 1 : 0, brushed === 2 || L[7] ? 1 : 0, brushed === 3 || L[6] ? 1 : 0]
  const act = b.round ? Math.floor((b.round - 1) / 5) % 3 : 0
  ring.drained = act === 2 && b.round % 5 !== 0
  const playing = mode === 'bout' || mode === 'gym'
  const firing = playing && (input.pad.keys & 1) && (b.tank > 0 || b.rushT > 0 || mode === 'gym') && b.dry <= 0 && b.phase !== PHASE.DOWN
  audio.ride(firing, L[0] / 5, hype, Math.min(1, b.round / 12 + (b.boss ? 0.5 : 0) + (b.rushT > 0 ? 0.6 : 0) + hype * 0.25))
  ring.draw(engine, b.time, moving && freeze <= 0 ? STEP - acc : 0)
  if (!$('hud').hidden) scoreboard(b, moving ? dt : 0)
  thumbs()
  scribble(moving ? dt : 0)
}

// Drop the resolution if this machine cannot keep up. It never climbs back mid-visit.
function adapt(dt) {
  frames++
  if (document.hidden || frames < 90 || dt <= 0 || dt >= 0.1) return
  slowFrames = dt > 0.0215 ? slowFrames + 1 : Math.max(0, slowFrames - 2)
  if (slowFrames > 75 && ring.quality > 0.5) { ring.quality *= 0.8; slowFrames = 0; frames = 0; ring.resize() }
}

function fit() {
  ring.strip = innerHeight > 540 ? 1 : 0
  ring.resize()
  const k = Math.min(devicePixelRatio || 1, 2)
  stale = 1
  over.width = innerWidth * k; over.height = innerHeight * k
}

addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'paused') resume()
    else if (mode === 'bout' || mode === 'gym') pause()
    else if (mode === 'title' && screen.className === 'sheet') acts.title()
    return
  }
  if (screen.querySelector('.stable') && /^Arrow(Left|Right)$/.test(e.code) && !busy) acts.choose((chosen + (e.code === 'ArrowLeft' ? 4 : 1)) % 5)
  if (mode === 'corner') {
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code)
    if (n >= 0) screen.querySelectorAll('.pick')[n]?.click()
    if (e.code === 'KeyR') acts.reroll()
  }
  if (mode === 'over' && e.code === 'KeyR') acts.again()
})
$('pause').addEventListener('click', pause)
addEventListener('pointerdown', () => audio.wake(), { capture: true })
addEventListener('keydown', () => audio.wake(), { capture: true })
document.addEventListener('visibilitychange', () => { audio.hush(document.hidden); if (document.hidden) pause(); then = 0 })
$('ring').addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('The graphics card dropped the picture.') })

export function fail(why) {
  mode = 'paused'
  busy = false
  show(views.fail(why), 'dim')
}

// Everything needed before the bell. `progress` drives the blood on the loading screen.
export async function load(theFlood, progress) {
  flood = theFlood
  progress(0.12)
  input = new Input($('ring'), (x, y) => ring.toWorld(x, y))
  input.live = () => (mode === 'bout' || mode === 'gym') && !(busy && flood.level >= 1)
  input.lost = () => { if (input.mode === 'gamepad') pause() }
  hand = new Hand(screen, $('glove'))
  requestAnimationFrame(hands)
  const [e, t] = await Promise.all([loadEngine(WASM), Tanks.open(WASM), document.fonts.load('400 100px "League Gothic"'), document.fonts.load('700 20px "Zilla Slab"')])
  engine = e; tanks = t
  progress(0.45); await beat()
  ring = new Renderer($('ring'))
  ring.setMat(await paintMat())
  progress(0.6); await beat()
  $('hud').innerHTML = views.hud()
  vessels()
  document.documentElement.style.setProperty('--tone', `url(${halftone()})`)
  for (const [id, key] of [['m-dash', 2], ['m-blow', 4], ['m-rush', 8]]) $(id).addEventListener('pointerdown', (e) => { e.stopPropagation(); input.tap(key) })
  board = engine.read()
  fit()
  addEventListener('resize', fit)
  apply()
  await exhibition(260, (p) => progress(0.6 + p * 0.4))
  progress(1)
}

export function begin() {
  if (location.hash === '#gym') openGym()
  else title()
  requestAnimationFrame(frame)
  window.__sport = { engine, ring, acts, flood, get tanks() { return tanks }, get mode() { return mode }, get busy() { return busy }, get board() { return board }, input, hand }
}

// Printer's dots that swell toward the bottom. Used as a mask over every printed surface.
function halftone() {
  const c = Object.assign(document.createElement('canvas'), { width: 240, height: 1200 }), g = c.getContext('2d')
  for (let row = 0; row <= 60; row++) for (let i = -1; i < 7; i++) { g.beginPath(); g.arc((i + (row % 2) / 2) * 40, row * 20, 17 * Math.max(0, row / 60 - 0.12) ** 0.8, 0, 7); g.fill() }
  return c.toDataURL()
}

addEventListener('error', (e) => { if (e.error instanceof WebAssembly.RuntimeError) fail('The engine took a dive. Reload to try again.') })
