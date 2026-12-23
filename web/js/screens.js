// The words and shapes of every menu. Pure markup: game.js decides when to show it.
import { FIGHTERS, FOES, BOSSES, TINTS, TRAINING, UPGRADES, UP_MAX } from './data.js'
import { BOOT, DROP, EMBLEMS, HEART, KINDS, KIT, RINGS, TOOTH, depth, vial } from './emblems.js'
import { save } from './store.js'

export const look = (id) => KINDS[UPGRADES[id].kind]
const paint = (k) => `--ground:${k.ground};--dots:${k.dots};--type:${k.type}`
const glass = (label = '') => `<canvas class="glass" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}></canvas>`
const tooth = vial(TOOTH, 0, { glass: '#fff6e2', cls: 'tooth' })
export const purse = (n) => `<span class="purse">${tooth}${n}</span>`
const drops = (n, max, fresh = 0) => `<span class="drops" role="img" aria-label="Level ${n + fresh} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : i < n + fresh ? 'new' : ''}"></i>`).join('')}</span>`

// Words and buttons that differ between the keyboard and a gamepad. The page shows whichever is in use.
const swap = (keys, pad) => `<i class="forkeys">${keys}</i><i class="forpad">${pad}</i>`
const face = (b) => `<i data-b="${b}"></i>`
const key = (name, b) => `<kbd>${swap(name, face(b))}</kbd>`
const padkey = (b) => `<kbd class="forpad">${face(b)}</kbd>`

// The title, as a pair of words that can be filled.
export const WORDMARK = {
  w: 200, h: 158,
  paint(g, how) {
    g.font = '400 106px "League Gothic"'; g.textBaseline = 'alphabetic'
    for (const [word, y] of [['BLOOD', 75], ['SPORT', 157]]) { g.save(); g.translate(0, y); g.scale(200 / g.measureText(word).width, 1); g[how](word, 0, 0); g.restore() }
  },
}

export const title = () => `<section class="title"><h1>${glass('Blood Sport')}</h1>
  <nav><button class="wet go" data-do="fighters" data-first>Fight</button><button class="wet" data-do="train">Train</button><button class="wet" data-do="gym">Open gym</button><button class="wet" data-do="how">How to fight</button><button class="wet" data-do="settings">Settings</button></nav>
  <p>${save.best.round ? `Best: round ${save.best.round}, ${save.best.score.toLocaleString()} points` : 'Fifteen rounds. Three main events. No towels.'} <a href="../">About the game</a></p></section>`

const FACE = `<svg class="face" viewBox="-7 -7 114 114" aria-hidden="true" stroke="#1c1013" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
  <path d="M24 37L46 48A12 12 0 0 1 24 37zM76 37L54 48A12 12 0 0 0 76 37z" fill="#fff6e2"/><circle cx="37" cy="47" r="2.4" fill="#1c1013"/><circle cx="63" cy="47" r="2.4" fill="#1c1013"/>
  <path d="M41 68Q50 62 59 68" fill="none"/>
  <g class="l"><circle cx="11" cy="76" r="15" fill="var(--glove)"/><path d="M4 72Q10 66 17 72" fill="none"/></g><g class="r"><circle cx="89" cy="76" r="15" fill="var(--glove)"/><path d="M83 72Q90 66 96 72" fill="none"/></g></svg>`
export const HEARTY = { body: [[HEART]], ink: [] }
export const STABLE = [
  { ...KINDS.Body, ground: '#efd9ae', dots: '#d9ae78', type: '#b20f1a', liquid: 'blood', glove: '#24519c' },
  { ...KINDS.Fire, glove: '#1c1013' }, { ...KINDS.Frost, glove: '#c4131e' }, { ...KINDS.Acid, glove: '#51308f' }, { ...KINDS.Lightning, glove: '#c4131e' },
]
const START = [null, 6, 7, 8, 9]
const gauge = (label, v, max, text) => `<div class="stat"><span>${label}</span><i><b style="--p:${v / max}"></b></i><strong>${text}</strong></div>`

export function fighters(n) {
  const f = FIGHTERS[n], own = save.owned[n], short = f.cost - save.teeth
  return `<section class="stable print" style="${paint(STABLE[n])};--glove:${STABLE[n].glove}">
    <div class="star">${glass(f.name)}${FACE}</div>
    <div class="tale"><h2>${f.name}</h2><p class="nick">${f.nick}</p>
      ${gauge('Health', f.hp, 100, f.hp)}${gauge('Speed', f.speed, 5, `${f.speed} of 5`)}
      <div class="perk">${START[n] === null ? vial(DROP, 0.7) : vial(EMBLEMS[START[n]], 0.7, look(START[n]))}<p><b>${f.liquid}</b>${START[n] === null ? 'Balanced. Learns everything in the ring.' : `${f.perk}.`}</p></div>
      ${own ? '<button class="btn big" data-do="fight" data-first>Ring the bell</button>' : `<button class="btn big gold" data-do="sign" data-first ${short > 0 ? 'disabled' : ''}>${short > 0 ? `${short} teeth short` : 'Sign'} ${tooth}${f.cost}</button>`}</div>
    <div class="bench" role="group" aria-label="Fighters">${FIGHTERS.map((o, i) => `<button data-do="choose" data-n="${i}" aria-pressed="${i === n}" style="${paint(STABLE[i])}">${vial(HEARTY, save.owned[i] ? 0.72 : 0, STABLE[i])}<span>${o.name}</span>${save.owned[i] ? '' : `<em>${tooth}${o.cost}</em>`}</button>`).join('')}</div>
    <header><button class="back" data-do="title">Back ${padkey(1)}</button>${purse(save.teeth)}</header></section>`
}

export const train = () => `<section class="lockers print" style="--ground:#1d3f7d;--dots:#12295a;--type:#f6e8c9"><header><button class="back" data-do="title" data-first>Back ${padkey(1)}</button>${purse(save.teeth)}</header>
  <div class="head"><h2>Train</h2><p>Knock teeth out, trade them in. What you build here stays for every bout after.</p></div>
  <div class="kit">${TRAINING.map((t, i) => {
    const l = save.training[i], done = l >= t.max, cost = t.cost(l)
    return `<button data-do="drill" data-n="${i}" class="${done ? 'done' : cost > save.teeth ? 'poor' : ''}" aria-label="${t.name}, ${t.line}, ${done ? 'finished' : `${cost} teeth`}">${vial(KIT[i], depth(l, t.max))}<b>${t.name}</b><span>${t.line}</span><em>${done ? 'Full' : `${tooth}${cost}`}</em></button>`
  }).join('')}</div></section>`

const TIPS = [
  [EMBLEMS[1], 'Spray', `${swap('<kbd>W A S D</kbd> to move. Hold the mouse button to spray.', 'Left stick moves. Right stick aims and sprays.')} The stream shoves, hurts and carries whatever is in your blood.`],
  [EMBLEMS[2], 'Refill', 'Stop spraying and stand in blood. You soak it up and your pressure comes back fast.'],
  [BOOT, 'Dash', `${key('Space', 0)} Nothing can hit you mid-dash.`],
  [RINGS, 'Body blow', `${key('E', 2)} ${swap('or right-click. Throws', 'Throws')} foes back and turns their shots around.`],
  [EMBLEMS[20], 'Use the ring', 'Foes thrown into ropes, posts or each other get hurt. Washed-back shots count as yours.'],
  [EMBLEMS[22], 'Blood rush', `${key('Q', 3)} when it fills. A few seconds of bottomless, heavier spray.`],
]
export const how = () => `<section class="lockers print" style="--ground:#b9131d;--dots:#8a0b14;--type:#f6e8c9"><header><button class="back" data-do="title" data-first>Back ${padkey(1)}</button></header><div class="head"><h2>How to fight</h2><p>${swap('On a phone, the left thumb moves and the right thumb sprays. A gamepad runs everything, menus too.', 'Start calls time. The left stick or the d-pad gets you around every menu.')}</p></div>
  <div class="tips">${TIPS.map(([e, name, text]) => `<div>${vial(e, 0.66)}<h3>${name}</h3><p>${text}</p></div>`).join('')}</div></section>`

const seg = (name, all, now) => `<div class="seg" role="group">${all.map(([v, l]) => `<button data-do="set" data-k="${name}" data-v="${v}" aria-pressed="${String(v) === String(now)}">${l}</button>`).join('')}</div>`
export const options = () => `<div class="opts"><label for="o-m">Music</label><input id="o-m" type="range" min="0" max="1" step="0.05" value="${save.set.music}" style="--v:${save.set.music}" data-k="music"><label for="o-s">Sound</label><input id="o-s" type="range" min="0" max="1" step="0.05" value="${save.set.sfx}" style="--v:${save.set.sfx}" data-k="sfx">
  <span>Shake</span>${seg('shake', [[0, 'Off'], [0.5, 'Some'], [1, 'Full']], save.set.shake)}<span>Flashes</span>${seg('flash', [[true, 'On'], [false, 'Off']], save.set.flash)}<span>Liquid</span>${seg('liquid', Object.keys(TINTS).map((k) => [k, k]), save.set.liquid)}</div>`
export const settings = () => `<section class="lockers print" style="--ground:#1d3f7d;--dots:#12295a;--type:#f6e8c9"><header><button class="back" data-do="title" data-first>Back ${padkey(1)}</button></header><div class="setup"><div><div class="head"><h2>Settings</h2></div>${options()}</div>${glass()}</div></section>`

// Everything learned so far, each as full as it is trained.
export const build = (levels, named = false) => {
  const own = [...levels].map((l, i) => [l, i]).filter(([l]) => l)
  return own.length ? `<div class="build ${named ? 'named' : ''}">${own.map(([l, i]) => `<span title="${UPGRADES[i].name}, level ${l} of ${UP_MAX[i]}" style="${paint(look(i))}">${vial(EMBLEMS[i], depth(l, UP_MAX[i]), look(i))}${named ? `<b>${UPGRADES[i].name}</b><small>${l} of ${UP_MAX[i]}</small>` : ''}</span>`).join('')}</div>` : named ? '<p class="none">Nothing learned yet. Win a round.</p>' : ''
}

export const pause = (gym, round, levels) => `<section class="time"><div><h2>${gym ? 'Water break' : `Round ${round}`}</h2>${gym ? '' : build(levels, true)}</div>
  <div>${options()}<div class="acts"><button class="btn big" data-do="resume" data-first>Fight on</button><button class="btn plain" data-do="${gym ? 'title' : 'towel'}">${gym ? 'Leave the gym' : 'Throw in the towel'}</button></div></div></section>`

export function corner(b, levels) {
  const champ = b.round % 15 === 0
  const cards = [b.offer0, b.offer1, b.offer2].map((id, i) => {
    const u = UPGRADES[id]
    if (!u) return `<button class="pick print" style="${paint(KINDS.Body)};--len:5" data-do="pick" data-n="4"><header><span>Rest</span></header>${glass()}<h3>Water</h3><p>Nothing left to learn. Heal a third of your health.</p><kbd>${i + 1}</kbd></button>`
    const l = levels[id]
    return `<button class="pick print ${u.kind}" style="${paint(look(id))};--len:${Math.max(...u.name.split(' ').map((w) => w.length))}" data-do="pick" data-n="${i}"><header><span>${u.kind}</span>${drops(l, UP_MAX[id], 1)}</header>${glass()}<h3>${u.name}</h3><p>${u.line(l + 1)}</p><kbd>${i + 1}</kbd></button>`
  }).join('')
  return `<section class="corner"><header><h2>${champ ? 'And still standing' : `Round ${b.round} is yours`}</h2><p>${champ ? 'You took the belt. Every round from here is a title defence.' : b.picks > 1 ? `Main event bonus. Pick ${b.picks}.` : 'Pick one.'}</p></header>
    <div class="trio">${cards}</div><footer>${build(levels)}<span>${champ ? '<button class="btn plain" data-do="towel">Retire as champion</button>' : ''}<button class="btn plain" data-do="reroll" ${b.rerolls ? '' : 'disabled'}>Redraw (${b.rerolls}) ${padkey(3)}</button>${purse(b.teeth)}</span></footer></section>`
}

export function verdict({ won, retired, b, who, best, levels }) {
  const star = (k) => best[k] ? '<em>New best</em>' : ''
  return `<section class="count"><h2>${won ? 'Undisputed' : retired ? 'Towel’s in' : 'Knocked out'}</h2><p>${won ? `Champion of the world, ${Math.max(0, b.round - 15)} rounds into the defence.` : `${who}, stopped in round ${b.round}.`}</p>
    <div class="points"><strong>${Math.round(b.score).toLocaleString()}</strong><span>points ${star('score')}</span></div>
    <dl><div><dt>Round</dt><dd>${b.round}${star('round')}</dd></div><div><dt>Knockouts</dt><dd>${b.kills}</dd></div><div><dt>Longest combination</dt><dd>${b.bestCombo}${star('combo')}</dd></div><div><dt>Teeth</dt><dd>${b.teeth}</dd></div></dl>
    ${build(levels)}<div class="acts"><button class="btn big" data-do="again" data-first>Fight again</button><button class="btn plain" data-do="train">Train ${tooth}${save.teeth}</button><button class="btn plain" data-do="title">Leave</button></div></section>`
}

export const gym = (levels, brush, folded) => `<section class="gym ${folded ? 'folded' : ''}"><header><h2>Open gym</h2><button data-do="fold">${folded ? 'Open' : 'Fold'}</button></header>
  <div class="taps" role="group" aria-label="Liquid">${[['Blood', 'blood'], ['Acid', 'acid'], ['Frost', 'frost'], ['Fire', 'fire']].map(([l, q], i) => `<button data-do="brush" data-n="${i}" aria-pressed="${i === brush}">${vial(DROP, 0.7, { liquid: q })}${l}</button>`).join('')}</div>
  <h3>Moves</h3><p>${swap('Click', `D-pad to reach in, then press ${face(0)}`)} to add a level. A full one empties.</p><div class="rack">${UPGRADES.map((u, i) => `<button data-do="lv" data-n="${i}" title="${u.name}" aria-label="${u.name}, level ${levels[i]} of ${UP_MAX[i]}" style="${paint(look(i))}">${vial(EMBLEMS[i], depth(levels[i], UP_MAX[i]), look(i))}</button>`).join('')}</div><output id="told">&nbsp;</output>
  <h3>Send one in</h3><div class="sends">${[1, 2, 3, 4, 5, 6, 7, 9].map((k) => `<button data-do="invite" data-n="${k}">${FOES[k].name}</button>`).join('')}${Object.keys(BOSSES).map((k) => `<button class="main" data-do="invite" data-n="${k}">${BOSSES[k].name.replace('The ', '')}</button>`).join('')}</div>
  <div class="acts"><button class="btn plain" data-do="mop">Mop up</button><button class="btn" data-do="title">Leave</button></div></section>`

export const fail = (why) => `<section class="time"><div><h2>No contest</h2><p>${why}</p><div class="acts"><button class="btn big" onclick="location.reload()">Reload</button><a class="btn plain" href="../">Front page</a></div></div></section>`

// The scoreboard under the ring. gauges.js fills the canvases.
export const hud = () => `<div class="life" id="life"><i class="pipe"></i><canvas></canvas><b id="hp-n">100</b></div>
  <div class="tube" id="tank"><i class="pipe"></i><canvas></canvas><b id="tank-n">100</b></div>
  <div class="caps">${[['dash', 'Space', 'Dash', 0], ['blow', 'E', 'Body blow', 2], ['rush', 'Q', 'Blood rush', 3]].map(([k, on, name, b]) => `<button class="cap ${k}" id="m-${k}" tabindex="-1" aria-label="${name}"><i class="pipe"></i><canvas></canvas><span>${key(on, b)}</span></button>`).join('')}</div>
  <div class="combo" id="combo"></div>
  <div class="tally"><strong id="score">0</strong><p><span id="round"></span><span class="purse">${tooth}<span id="teeth">0</span></span></p></div>`
