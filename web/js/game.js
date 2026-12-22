// The show: runs the engine at a fixed 60 ticks a second, draws it, and puts the words around it.
import { loadEngine, PHASE, EV } from './engine.js'
import { Renderer } from './renderer.js'
import { paintMat } from './mat.js'
import { Input } from './input.js'
import * as audio from './audio.js'
import { save, keep } from './store.js'
import { BOSSES, DEBUT, FIGHTERS, FOES, TINTS, TRAINING, UPGRADES, UP_MAX, icon } from './data.js'

const $ = (id) => document.getElementById(id)
const STEP = 1 / 60
const screen = $('screen'), over = $('over'), pen = over.getContext('2d')
const KINDS = { Fire: '#c2540c', Frost: '#2373b8', Acid: '#5d8411', Lightning: '#a87306', Hose: '#b5121c', Body: '#7a2430', Trick: '#4b2a78' }

let engine, ring, input, board
let mode = 'title'          // title, bout, corner, paused, over, gym
let acc = 0, then = 0, freeze = 0, clock = 0, shake = 0, hype = 0.2, tally = 0, lastBeat = 0
let notes = [], shown = {}, banked = true, slowFrames = 0, frames = 0, coach = null, chosen = save.fighter
const still = { mx: 0, my: 0, ax: 640, ay: 100, keys: 0 }

// ---- Bout control ----------------------------------------------------------------------------------

// The autopilot fights behind the title.
function exhibition() {
  engine.open(Math.random() * 2 ** 31, Math.floor(Math.random() * 5), PHASE.FIGHT, [5, 4, 5])
  // A few moves already learned, and a few seconds already fought, so there is something to watch.
  engine.bot(true)
  for (const id of [0, 6 + Math.floor(Math.random() * 3), 2]) engine.grant(id, 2)
  for (let i = 0; i < 260; i++) engine.tick(still, STEP)
  engine.events()
  board = engine.read()
  ring.scrub(1)
}

function attract() {
  mode = 'title'
  exhibition()
  $('hud').hidden = $('boss').hidden = $('pause').hidden = $('coach').hidden = true
  audio.band(false)
  title()
}

function fight(fighter) {
  save.fighter = chosen = fighter
  save.record.bouts++
  keep()
  mode = 'bout'; banked = false; tally = 0; notes = []; shown = {}
  engine.open((Math.random() * 2 ** 31) >>> 0, fighter, PHASE.FIGHT, save.training)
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
  if (mode !== 'bout' && mode !== 'gym') return
  pause.from = mode
  mode = 'paused'
  audio.band(false)
  audio.ride(false, 0, hype, 0)
  input.drop()
  show(`<div class="score-card"><h2>${pause.from === 'gym' ? 'Water break' : `Round ${board.round}`}</h2>${pause.from === 'gym' ? '' : `<p>${build()}</p>`}${options()}
    <div class="acts"><button class="btn" data-do="resume">Back in the ring</button><button class="btn plain" data-do="${pause.from === 'gym' ? 'title' : 'towel'}">${pause.from === 'gym' ? 'Leave the gym' : 'Throw in the towel'}</button></div></div>`, 'veil center')
}

function resume() {
  mode = pause.from ?? 'bout'
  then = 0
  audio.band(true)
  mode === 'gym' ? gymPanel() : show('')
}

// ---- Screens ---------------------------------------------------------------------------------------

function show(html, cls = '') {
  screen.className = cls
  screen.innerHTML = html
  for (const c of screen.children) if (cls.includes('center')) c.style.placeSelf = 'center'
  screen.querySelector('[data-first], .btn')?.focus({ preventScroll: true })
}

function title() {
  show(`<section class="poster"><h1 aria-label="Blood Sport"><span>Blood</span><span>Sport</span></h1>
    <div class="bill"><span>15 rounds</span><span>3 main events</span><span>0 towels</span></div>
    <div class="menu"><button class="btn go" data-do="fighters" data-first>Fight</button>
    <div class="two"><button class="btn plain" data-do="train">Train</button><button class="btn plain" data-do="gym">Open gym</button></div>
    <div class="two"><button class="btn plain" data-do="how">How to fight</button><button class="btn plain" data-do="settings">Settings</button></div></div>
    <div class="foot"><span>${save.best.round ? `Best: round ${save.best.round}, ${save.best.score.toLocaleString()} points` : 'No bouts on record yet.'}</span><a href="../">About</a></div></section>`)
}

const heart = (c, eye = 1) => `<svg viewBox="0 0 100 92"><path fill="${c}" d="M50 86S8 58 8 31A21 21 0 0 1 50 23a21 21 0 0 1 42 8c0 27-42 55-42 55z"/><path fill="${c}" d="M52 21V7M40 20l-8-9"/>${eye ? '<path fill="#efe4cb" d="M31 34l14 7a8 8 0 0 1-14-7zM69 34l-14 7a8 8 0 0 0 14-7z"/>' : ''}<circle cx="16" cy="66" r="12" fill="#b5121c"/><circle cx="84" cy="66" r="12" fill="#b5121c"/></svg>`

function fighters() {
  show(`<section class="sheet"><header><h2>Pick your fighter</h2><span class="purse">${save.teeth} teeth</span></header><div class="fighters">${FIGHTERS.map((f, i) => {
    const own = save.owned[i]
    return `<button class="fighter ${own ? '' : 'locked'}" data-do="choose" data-n="${i}" aria-pressed="${i === chosen}">${heart(f.color)}<h3>${f.name}</h3><p>${f.nick}</p><dl><dt>Liquid</dt><dd>${f.liquid}</dd><dt>Health</dt><dd>${f.hp}</dd><dt>Speed</dt><dd>${'●'.repeat(f.speed)}${'○'.repeat(5 - f.speed)}</dd></dl><span class="tag">${own ? (i === chosen ? 'In your corner' : 'Choose') : `Sign for ${f.cost} teeth`}</span></button>`
  }).join('')}</div><div class="acts"><button class="btn" data-do="fight" data-first>Ring the bell</button><button class="btn plain" data-do="title">Back</button><span>${FIGHTERS[chosen].perk}.</span></div></section>`, 'veil')
}

function train() {
  show(`<section class="sheet"><header><div><h2>Train</h2><p>Knock teeth out, trade them in. Training lasts for every bout after.</p></div><span class="purse">${save.teeth} teeth</span></header><div class="train">${TRAINING.map((t, i) => {
    const l = save.training[i], done = l >= t.max, cost = t.cost(l)
    return `<div class="drill"><h3>${t.name}</h3><p>${t.line}</p>${pips(l, t.max)}<button class="btn" data-do="drill" data-n="${i}" ${done || cost > save.teeth ? 'disabled' : ''}>${done ? 'Done' : `${cost} teeth`}</button></div>`
  }).join('')}</div><div class="acts"><button class="btn plain" data-do="title" data-first>Back</button></div></section>`, 'veil')
}

function how() {
  show(`<div class="score-card" style="width:min(880px,94vw)"><h2>How to fight</h2><div class="how" style="margin-top:14px">
    <div><h3>Move and spray</h3><kbd>W A S D</kbd> to move. Hold the mouse button to spray where you point. The stream shoves, hurts and carries whatever is in your blood.</div>
    <div><h3>Refill off the floor</h3>Stop spraying and stand in blood. You soak it up, and your pressure comes back several times faster.</div>
    <div><h3>Dash</h3><kbd>Space</kbd> Nothing can hit you mid-dash.</div>
    <div><h3>Body blow</h3><kbd>E</kbd> or right-click. A shock wave that throws foes and turns their shots around.</div>
    <div><h3>Use the ring</h3>Foes thrown into ropes, posts or each other get hurt. Wash a spitter’s shots back and they count as yours.</div>
    <div><h3>Blood rush</h3><kbd>Q</kbd> when the meter fills. A few seconds of bottomless, heavier spray.</div>
    <div><h3>On a phone</h3>Left thumb moves. Right thumb aims and sprays.</div>
    <div><h3>On a gamepad</h3>Left stick moves, right stick aims and sprays. A dash, X blow, Y rush.</div></div>
    <div class="acts"><button class="btn" data-do="title">Got it</button></div></div>`, 'veil center')
}

const seg = (name, all, now) => `<div class="seg" role="group">${all.map(([v, l]) => `<button data-do="set" data-k="${name}" data-v="${v}" aria-pressed="${String(v) === String(now)}">${l}</button>`).join('')}</div>`
const options = () => `<div class="opts"><label for="o-m">Music</label><input id="o-m" type="range" min="0" max="1" step="0.05" value="${save.set.music}" data-k="music"><label for="o-s">Sound</label><input id="o-s" type="range" min="0" max="1" step="0.05" value="${save.set.sfx}" data-k="sfx">
  <span>Shake</span>${seg('shake', [[0, 'Off'], [0.5, 'Some'], [1, 'Full']], save.set.shake)}<span>Flashes</span>${seg('flash', [[true, 'On'], [false, 'Off']], save.set.flash)}<span>Liquid</span>${seg('liquid', Object.keys(TINTS).map((k) => [k, k]), save.set.liquid)}</div>`
function settings() { show(`<div class="score-card"><h2>Settings</h2>${options()}<div class="acts"><button class="btn" data-do="title">Done</button></div></div>`, 'veil center') }

const pips = (n, max, fresh = 0) => `<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : i < n + fresh ? 'new' : ''}"></i>`).join('')}</span>`
const build = () => {
  const own = [...engine.levels].map((l, i) => [l, i]).filter(([l]) => l)
  return own.length ? `<span class="build">${own.map(([l, i]) => `<span>${icon(i)}${UPGRADES[i].name}${l > 1 ? ` ×${l}` : ''}</span>`).join('')}</span>` : 'Nothing learned yet.'
}

function corner() {
  mode = 'corner'
  const b = engine.read(), offers = [b.offer0, b.offer1, b.offer2]
  const champ = b.round % 15 === 0
  const cards = offers.map((id, i) => {
    const u = UPGRADES[id]
    if (!u) return `<button class="pick" data-do="pick" data-n="4" ${i ? '' : 'data-first'}>${icon(5)}<h3>Water</h3><p>Nothing left to learn. Heal a third of your health.</p><span class="key">${i + 1}</span></button>`
    const l = engine.levels[id]
    return `<button class="pick" style="--c:${KINDS[u.kind]}" data-do="pick" data-n="${i}" ${i ? '' : 'data-first'}>${icon(id)}<h3>${u.name}</h3><p>${u.line(l + 1)}</p><span class="meta"><span>${u.kind}</span>${pips(l, UP_MAX[id], 1)}</span><span class="key">${i + 1}</span></button>`
  }).join('')
  show(`<section class="sheet"><header><div><h2>${champ ? 'And still standing' : 'Your corner'}</h2><p>${champ ? 'You took the belt. Every round from here is a title defence.' : b.picks > 1 ? `Main event bonus: pick ${b.picks}.` : `Round ${b.round} is yours. Take one thing back out there.`}</p></div><span class="purse">${b.teeth} teeth</span></header>
    <div class="trio">${cards}</div><div class="acts"><button class="btn plain" data-do="reroll" ${b.rerolls ? '' : 'disabled'}>Redraw (${b.rerolls})</button>${champ ? '<button class="btn plain" data-do="towel">Retire as champion</button>' : ''}</div></section>`, 'veil')
}

function verdict(retired) {
  mode = 'over'
  const best = bank() ?? {}, b = board
  audio.band(false)
  $('pause').hidden = $('boss').hidden = $('hud').hidden = $('coach').hidden = true
  const flag = (k) => best[k] ? ' <span class="best">new best</span>' : ''
  const won = b.round > 15 || retired && b.round === 15
  show(`<div class="score-card"><h2>${won ? 'Undisputed' : retired ? 'Towel’s in' : 'Knocked out'}</h2><p>${won ? `Champion of the world, ${Math.max(0, b.round - 15)} rounds into the defence.` : `${FIGHTERS[chosen].name}, stopped in round ${b.round}.`}</p>
    <table><tr><td>Score${flag('score')}</td><td>${Math.round(b.score).toLocaleString()}</td></tr><tr><td>Round${flag('round')}</td><td>${b.round}</td></tr><tr><td>Knockouts</td><td>${b.kills}</td></tr><tr><td>Longest combination${flag('combo')}</td><td>${b.bestCombo}</td></tr><tr><td>Teeth collected</td><td>${b.teeth}</td></tr></table>${build()}
    <div class="acts"><button class="btn" data-do="again" data-first>Fight again</button><button class="btn plain" data-do="train">Train (${save.teeth} teeth)</button><button class="btn plain" data-do="title">Leave</button></div></div>`, 'veil center')
}

let brush = 0, folded = innerWidth < 1000
function gymPanel() {
  const lv = engine.levels
  show(`<section class="gym ${folded ? 'folded' : ''}"><header><h2>Open gym</h2><button data-do="fold">${folded ? 'Open' : 'Fold'}</button></header><p>Nothing hurts you here.</p><h3>Liquid</h3><div class="seg">${['Blood', 'Acid', 'Frost', 'Fire'].map((l, i) => `<button data-do="brush" data-n="${i}" aria-pressed="${i === brush}">${l}</button>`).join('')}</div>
    <h3>Send one in</h3><div class="grid">${[1, 2, 3, 4, 5, 6, 7, 9].map((k) => `<button data-do="invite" data-n="${k}">${FOES[k].name}</button>`).join('')}${Object.keys(BOSSES).map((k) => `<button data-do="invite" data-n="${k}">${BOSSES[k].name.replace('The ', '')}</button>`).join('')}</div>
    <h3>Try a move</h3>${UPGRADES.map((u, i) => `<div class="step"><span>${u.name}</span><button data-do="lv" data-n="${i}" data-v="-1" aria-label="Less ${u.name}">−</button><b>${lv[i]}</b><button data-do="lv" data-n="${i}" data-v="1" aria-label="More ${u.name}">+</button></div>`).join('')}
    <button class="btn plain" data-do="mop">Mop the canvas</button><button class="btn" data-do="title">Leave</button></section>`, 'open')
  document.activeElement?.blur()
}

const acts = {
  title: () => { bank(); attract() },
  fighters, train, how, settings, gym: openGym, resume,
  again: () => fight(chosen),
  fight: () => save.owned[chosen] && fight(chosen),
  towel: () => verdict(true),
  choose(n) {
    if (!save.owned[n]) {
      if (save.teeth < FIGHTERS[n].cost) { audio.play('deny'); return }
      save.teeth -= FIGHTERS[n].cost; save.owned[n] = true; audio.play('take')
    }
    chosen = save.fighter = n; keep(); fighters()
  },
  drill(n) {
    const t = TRAINING[n], cost = t.cost(save.training[n])
    if (save.training[n] >= t.max || cost > save.teeth) return
    save.teeth -= cost; save.training[n]++; keep(); audio.play('take'); train()
  },
  pick(n) {
    if (mode !== 'corner') return
    audio.play('take')
    engine.pick(n)
    ring.scrub(0.35)
    board = engine.read()
    if (board.phase === PHASE.CORNER) corner()
    else { mode = 'bout'; then = 0; show(''); input.drop() }
  },
  reroll() { if (mode === 'corner' && engine.read().rerolls) { engine.pick(3); corner() } },
  set(_, el) {
    const k = el.dataset.k, v = el.dataset.v
    save.set[k] = k === 'liquid' ? v : JSON.parse(v)
    apply(); keep()
    for (const b of el.parentNode.children) b.setAttribute('aria-pressed', b === el)
  },
  brush(n) { brush = n; engine.brush(n); gymPanel() },
  invite(n) { if (n > 9) $('boss-name').textContent = BOSSES[n].name; engine.invite(n, 420 + Math.random() * 700, 120 + Math.random() * 480) },
  lv(n, el) { const l = Math.max(0, Math.min(UP_MAX[n], engine.levels[n] + Number(el.dataset.v))); engine.grant(n, l); engine.read(); el.parentNode.querySelector('b').textContent = l },
  fold() { folded = !folded; gymPanel() },
  mop() { openGym(); engine.brush(brush) },
}
screen.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]')
  if (!el || el.disabled) return
  audio.wake()
  if (el.dataset.do !== 'pick') audio.play('click')
  acts[el.dataset.do](Number(el.dataset.n), el)
})
screen.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { save.set[k] = Number(e.target.value); apply(); keep() } })

function apply() {
  audio.levels(save.set.music, save.set.sfx)
  ring.tint = TINTS[save.set.liquid] ?? TINTS.Blood
}

// ---- What just happened ----------------------------------------------------------------------------

function call(head, sub = '', cls = '', len = 1.9) {
  const d = document.createElement('div')
  d.className = cls
  d.style.setProperty('--len', `${len}s`)
  d.innerHTML = `<h2>${head}</h2>${sub ? `<p>${sub}</p>` : ''}`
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
  [EV.HURT](e) { audio.play('hurt'); jolt(13); freeze = 0.07; ring.fx.hurt = 1; hype = Math.max(hype - 0.12, 0); note(e.x, e.y - 30, `−${Math.round(e.a)}`, 40, '#ff4a40'); buzz(40) },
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
  [EV.DRY]() { audio.play('dry'); const t = $('tank-n').closest('.bar'); t.classList.remove('dry'); void t.offsetWidth; t.classList.add('dry'); setTimeout(() => t.classList.remove('dry'), 700) },
  [EV.COMBO](e) { audio.play('cheer', 0.5); hype += 0.15; if (e.a % 20 === 0) call(`${e.a} straight`, '', 'gold small', 1.2) },
  [EV.BLOCK](e) { audio.play('block'); note(e.x, e.y - 34, 'Shrugged off', 28, '#efe4cb'); jolt(4) },
  [EV.FREEZE]() { audio.play('freeze') },
  [EV.ROAR](e) { audio.play('roar', e.a); jolt(7) },
  [EV.CORNER]() { if (mode === 'bout') corner() },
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
      [() => t() ? 'Tap Dash to slip through trouble' : g() ? 'A to dash through trouble' : 'Space to dash through trouble', (p) => p.keys & 2, 0],
      [() => t() ? 'Tap Body blow when they crowd you' : g() ? 'X for a body blow when they crowd you' : 'E for a body blow when they crowd you', (p) => p.keys & 4, 0],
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
function fill(id, v) { const s = `scaleX(${Math.max(0, Math.min(v, 1)).toFixed(3)})`; if (shown[id] !== s) { shown[id] = s; $(id).style.transform = s } }
function flag(el, id, cls, v) { const k = id + cls; if (shown[k] !== v) { shown[k] = v; el.classList.toggle(cls, v) } }

function scoreboard(b) {
  put('hp-n', Math.max(0, Math.ceil(b.hp))); fill('hp-f', b.hp / b.maxHp); fill('hp-lag', b.hp / b.maxHp)
  flag($('hp-n').closest('.bar'), 'hp', 'low', b.hp < b.maxHp * 0.3)
  put('tank-n', Math.round(b.tank)); fill('tank-f', b.tank / b.maxTank)
  const move = (id, p, ready) => { const el = $(id), v = p.toFixed(2); if (shown[id] !== v) { shown[id] = v; el.style.setProperty('--p', v) } flag(el, id, 'ready', ready) }
  const foot = engine.levels[3], blow = engine.levels[15]
  move('m-dash', 1 - b.dashCd / (1.15 * (1 - foot * 0.12)), b.dashCd <= 0)
  move('m-blow', 1 - b.blowCd / (5.2 * (1 - blow * 0.13)), b.blowCd <= 0)
  move('m-rush', b.rush / 100, b.rush >= 100 && b.rushT <= 0); flag($('m-rush'), 'm-rush', 'on', b.rushT > 0)
  put('score', mode === 'gym' ? 'Open gym' : Math.round(b.score).toLocaleString())
  put('round', mode === 'gym' ? '' : b.boss ? `Round ${b.round}: main event` : `Round ${b.round}: ${Math.max(0, Math.ceil(b.left))} to go`)
  put('teeth', mode === 'gym' ? '' : `${b.teeth} ${b.teeth === 1 ? 'tooth' : 'teeth'}`)
  const c = b.combo > 2 ? `${b.combo}<small>×${b.cheer.toFixed(2).replace(/\.?0+$/, '')} points</small>` : ''
  if (shown.combo !== c) { const el = $('combo'); shown.combo = c; el.innerHTML = c; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump') }
  const boss = b.boss > 0
  if (shown.boss !== boss) { shown.boss = boss; $('boss').hidden = !boss }
  if (boss) fill('boss-f', b.bossHp)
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
  if (mode === 'title') {
    if (board.phase === PHASE.CORNER) { engine.pick(Math.floor(Math.random() * 3)); ring.scrub(0.4); board = engine.read() }
    if (board.phase === PHASE.DOWN && board.clock > 1.5 || board.round > 9) exhibition()
  }
  if (playing) teach(pad)
  if (mode === 'bout' && board.phase === PHASE.DOWN && board.clock > 1.7) verdict(false)
  if (playing && input.start) pause()
}

function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min((now - (then || now)) / 1000, 0.1)
  then = now
  clock += dt
  adapt(dt)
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
  if (!$('hud').hidden) scoreboard(b)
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
  over.width = innerWidth * k; over.height = innerHeight * k
}

addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'paused') resume()
    else if (mode === 'bout' || mode === 'gym') pause()
    else if (mode === 'title' && !screen.querySelector('.poster')) title()
    return
  }
  if (mode === 'corner') {
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code)
    if (n >= 0) screen.querySelectorAll('.pick')[n]?.click()
    if (e.code === 'KeyR') acts.reroll()
  }
  if (mode === 'over' && e.code === 'KeyR') acts.again()
})
for (const [id, key] of [['m-dash', 2], ['m-blow', 4], ['m-rush', 8]]) $(id).addEventListener('pointerdown', (e) => { e.stopPropagation(); input.tap(key) })
$('pause').addEventListener('click', pause)
addEventListener('pointerdown', () => audio.wake(), { capture: true })
addEventListener('keydown', () => audio.wake(), { capture: true })
document.addEventListener('visibilitychange', () => { audio.hush(document.hidden); if (document.hidden) pause(); then = 0 })
$('ring').addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('The graphics card dropped the picture.') })

function fail(why) {
  mode = 'paused'
  show(`<div class="score-card"><h2>No contest</h2><p>${why}</p><div class="acts"><button class="btn" onclick="location.reload()">Reload</button><a class="btn plain" href="../">Back to the front page</a></div></div>`, 'veil center')
}

try {
  engine = await loadEngine(new URL('../wasm/bloodsport.wasm', import.meta.url))
  ring = new Renderer($('ring'))
  ring.setMat(await paintMat())
  input = new Input($('ring'), (x, y) => ring.toWorld(x, y))
  input.live = () => mode === 'bout' || mode === 'gym'
  board = engine.read()
  fit()
  addEventListener('resize', fit)
  apply()
  attract()
  if (location.hash === '#gym') openGym()
  requestAnimationFrame(frame)
  window.__sport = { engine, ring, acts, get mode() { return mode }, get board() { return board }, input }
} catch (err) {
  console.error(err)
  fail(err.message)
}
addEventListener('error', (e) => { if (e.error instanceof WebAssembly.RuntimeError) fail('The engine took a dive. Reload to try again.') })
