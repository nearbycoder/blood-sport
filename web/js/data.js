// Names, words and prices. Indexes match the constants in engine/world.blood.

export const FIGHTERS = [
  { name: 'The Heart', nick: 'Straight blood. No tricks.', liquid: 'Blood', perk: 'Balanced', hp: 100, speed: 3, cost: 0, color: '#c8141f' },
  { name: 'Hot Head', nick: 'Runs a permanent fever.', liquid: 'Fire', perk: 'Starts with Boiling Point', hp: 85, speed: 4, cost: 60, color: '#e0701a' },
  { name: 'Cold Cut', nick: 'Never once broke a sweat.', liquid: 'Frost', perk: 'Starts with Cold Blood', hp: 90, speed: 2, cost: 60, color: '#3c8fd0' },
  { name: 'Sour Puss', nick: 'Digests the competition.', liquid: 'Acid', perk: 'Starts with Bad Blood', hp: 95, speed: 3, cost: 120, color: '#7fae1b' },
  { name: 'Live Wire', nick: 'Do not touch while wet.', liquid: 'Lightning', perk: 'Starts with Live Wire', hp: 80, speed: 5, cost: 200, color: '#e2a417' },
]

// `line` says what the next level does. n is the level you would be taking.
export const UPGRADES = [
  { name: 'Haymaker', kind: 'Hose', line: (n) => `Your stream hits ${n * 26}% harder and flies farther.` },
  { name: 'Wide Stance', kind: 'Hose', line: (n) => `Your stream is ${n * 20}% wider.` },
  { name: 'Deep Reserves', kind: 'Hose', line: (n) => `Hold ${100 + n * 30} pressure and refill faster.` },
  { name: 'Footwork', kind: 'Body', line: (n) => `Move ${n * 9}% faster. Dash recovers ${n * 12}% sooner.` },
  { name: 'Iron Chin', kind: 'Body', line: () => 'Gain 25 health, and heal 25 right now.' },
  { name: 'Second Wind', kind: 'Body', line: (n) => n > 1 ? 'Heal faster from the blood you stand in.' : 'Standing in blood heals you as it refills you.' },
  { name: 'Boiling Point', kind: 'Fire', line: (n) => n > 1 ? 'Burns hotter and longer.' : 'Your stream carries fire. Foes that catch it keep burning.' },
  { name: 'Cold Blood', kind: 'Frost', line: (n) => n > 1 ? 'Freezes sooner and for longer.' : 'Your stream carries frost. It slows, then freezes solid.' },
  { name: 'Bad Blood', kind: 'Acid', line: (n) => n > 1 ? 'Pools of acid bite harder.' : 'Your stream carries acid. Pools keep hurting, and crusts melt.' },
  { name: 'Live Wire', kind: 'Lightning', line: (n) => `Lightning jumps between ${2 + n * 2} foes standing in blood.` },
  { name: 'Undertow', kind: 'Trick', line: (n) => n > 1 ? 'The whirlpool is bigger, stronger and lasts longer.' : 'Your body blow opens a whirlpool where you aim.' },
  { name: 'One-Two', kind: 'Hose', line: (n) => ['', 'Add a second stream at half strength.', 'Add a third stream on the other side.', 'Add a stream out of your back.'][n] },
  { name: 'Sparring Partners', kind: 'Trick', line: (n) => `${n === 1 ? 'A droplet circles' : `${n} droplets circle`} you and spray${n === 1 ? 's' : ''} whoever is close.` },
  { name: 'Hemorrhage', kind: 'Trick', line: (n) => n > 1 ? 'Bigger bursts, more damage.' : 'Foes burst when they drop, and hurt whoever is next to them.' },
  { name: 'Blood Trail', kind: 'Body', line: (n) => n > 1 ? 'The wake is wider and hits harder.' : 'Dashing throws a wave out to both sides.' },
  { name: 'Body Blow', kind: 'Trick', line: (n) => `Your blow reaches ${165 + n * 28} units, hits harder and is ready ${n * 13}% sooner.` },
  { name: 'Uppercut', kind: 'Trick', line: (n) => n > 1 ? 'Geysers come more often and hit harder.' : 'Every few seconds a geyser goes up under a foe.' },
  { name: 'Glass Jaw', kind: 'Hose', line: (n) => `${(n * 5.5).toFixed(1).replace('.0', '')}% of hits do triple damage.` },
  { name: 'Counterpunch', kind: 'Body', line: (n) => n > 1 ? 'The answer is wider and hits harder.' : 'Getting hit sets off a shock wave.' },
  { name: 'Long Reach', kind: 'Body', line: () => 'Draw blood and teeth from farther away.' },
  { name: 'Into the Ropes', kind: 'Trick', line: (n) => `Foes thrown into ropes, posts or each other take ${n * 70}% more.` },
  { name: 'Cutman', kind: 'Body', line: (n) => `Shrug off the first ${n === 1 ? 'hit' : `${n} hits`} of every round.` },
  { name: 'Crowd Favourite', kind: 'Trick', line: (n) => `Blood rush fills ${n * 30}% faster and lasts ${(6 + n * 1.5).toFixed(1).replace('.0', '')} seconds.` },
]
export const UP_MAX = [5, 4, 5, 4, 5, 4, 4, 4, 4, 4, 4, 3, 4, 4, 3, 4, 4, 4, 3, 3, 3, 2, 3]

// Permanent training. Slots match World.gym.
export const TRAINING = [
  { name: 'Roadwork', line: '+10 health', max: 5, cost: (l) => 20 + l * 25 },
  { name: 'Speed bag', line: '+8% damage', max: 5, cost: (l) => 25 + l * 30 },
  { name: 'Breathing', line: '+8 pressure, faster refill', max: 5, cost: (l) => 20 + l * 25 },
  { name: 'Jump rope', line: '+3% speed', max: 5, cost: (l) => 15 + l * 20 },
  { name: 'Magnet mouthguard', line: 'Teeth come from farther away', max: 3, cost: (l) => 20 + l * 20 },
  { name: 'Better cornerman', line: '+1 redraw each bout', max: 3, cost: (l) => 50 + l * 50 },
]

export const FOES = {
  1: { name: 'Clot', note: 'Walks you down.' },
  2: { name: 'Leech', note: 'Drinks the canvas and swells. Pop it early.' },
  3: { name: 'Spitter', note: 'Wash its shots back at it.' },
  4: { name: 'Blister', note: 'Bursts into acid. Burst it near its friends.' },
  5: { name: 'Scab', note: 'Crusted over. Slam it into something, or melt it.' },
  6: { name: 'Splitter', note: 'One goes down, three get up.' },
  7: { name: 'Razor', note: 'Never aims, never stops. Steer it into the crowd.' },
  8: { name: 'Mite', note: '' },
  9: { name: 'Heavy bag', note: '' },
}
export const BOSSES = {
  10: { name: 'The Coagulant', note: 'Dodge the charge. The ropes will stun it.', record: '41–0' },
  11: { name: 'The Leech Queen', note: 'When she inhales, swim. She heals on what she drinks.', record: '67–0' },
  12: { name: 'The Champ', note: 'Your own moves, in black. Meet its stream with yours.', record: '99–0' },
}
export const DEBUT = { 1: 1, 2: 2, 3: 3, 4: 4, 6: 5, 7: 6, 8: 7 }

// Liquid colours: how strongly each absorbs red, green and blue light.
export const TINTS = {
  Blood: [0.32, 3.5, 3.1],
  Ink: [3.3, 2.7, 1.5],
  Grape: [1.3, 3.6, 0.7],
  Honey: [0.12, 0.95, 4.2],
}

// Icons, 48x48, stroked in ink. Kept as path data so the page ships no images.
export const ICONS = [
  'M6 30h14l6-10 6 20 4-10h6M30 8l4 6 7-1-4 6 4 6-7-1-4 6-2-7-7-2 6-4z',
  'M8 24h8M16 24C24 24 26 10 40 8M16 24c8 0 10 14 24 16M16 24h24',
  'M14 14h20v26a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4zM18 14V6h12v8M14 28c5-4 7 4 12 0s6 2 8 0',
  'M12 8v22l-4 6v4h24a8 8 0 0 0-6-8l-4-3V8zM36 12h8M36 20h6M36 28h4',
  'M12 12c4-6 20-6 24 0v14c0 8-6 16-12 16S12 34 12 26zM16 32h16M18 20h2M28 20h2',
  'M24 42S6 30 6 18a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 12-18 24-18 24zM24 20v12M18 26h12',
  'M24 4c2 10 12 12 12 24a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 5 4 7 3-4 4-10 3-18z',
  'M24 4v40M7 14l34 20M41 14L7 34M24 12l-5-5M24 12l5-5M24 36l-5 5M24 36l5 5',
  'M18 6h12M20 6v12L9 38a4 4 0 0 0 4 5h22a4 4 0 0 0 4-5L28 18V6M14 32h20M20 37h1M28 36h1',
  'M27 4L10 27h11l-3 17 19-25H26z',
  'M24 24c0-4 6-4 6 1s-8 8-12 3-1-14 8-14 15 8 13 16-12 13-21 10S6 26 9 18',
  'M4 16h26M4 32h26M30 10l8 6-8 6zM30 26l8 6-8 6z',
  'M24 24m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M8 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M40 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M24 42m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  'M24 4l4 11 11-5-5 11 10 5-11 4 4 11-11-5-4 9-4-10-11 4 5-10-9-5 11-4-4-11 10 5z',
  'M30 12h10v10M40 12L26 26M22 22L8 14M26 30l8 12M18 30c-4 2-8 6-10 10',
  'M24 24m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M24 24m-12 0a12 12 0 1 0 24 0a12 12 0 1 0-24 0M24 24m-19 0a19 19 0 1 0 38 0a19 19 0 1 0-38 0',
  'M24 44V14M24 14c-3-8-12-8-14 0M24 14c3-8 12-8 14 0M16 44V28M32 44V28M10 44h28',
  'M24 8l16 10v14L24 42 8 32V18zM24 8v14L8 32M24 22l16 10M28 14l-4 8 6 4',
  'M8 24l10-8v5h12v-5l10 8-10 8v-5H18v5z',
  'M10 42V22a4 4 0 0 1 8 0V10a4 4 0 0 1 8 0v10a4 4 0 0 1 8 0v4a4 4 0 0 1 6 0v8c0 6-4 10-8 10z',
  'M6 6v36M42 6v36M6 14c12 6 24 6 36 0M6 24c12 10 24 10 36 0M6 34c12 6 24 6 36 0',
  'M10 18l8-8 20 20-8 8zM20 20l1 1M26 26l1 1M26 20l1 1M20 26l1 1',
  'M10 44V30l6-8 4 6 4-14 4 14 4-6 6 8v14M24 8V4M36 12l3-3M12 12L9 9',
]
export const icon = (i) => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${ICONS[i]}"/></svg>`
