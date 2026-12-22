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
