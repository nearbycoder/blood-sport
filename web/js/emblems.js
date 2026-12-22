// Every move and every piece of gym kit is a vessel: a silhouette that can be filled.
// Shapes sit in a 100x100 box. [d] is a filled path, [d, w] a tube w wide.
// `ink` is drawn on top: [d, w] for lines, [d] for solid ink.

const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`
const spin = (pts, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return 'M' + pts.map(([x, y]) => `${(50 + (x - 50) * c - (y - 50) * s).toFixed(1)} ${(50 + (x - 50) * s + (y - 50) * c).toFixed(1)}`).join('L') }
const splat = (n, big, small) => {
  let d = ''
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 - 1.5, w = 6.283 / n, r = big * (i % 2 ? 0.8 : 1), at = (t, k) => `${(50 + Math.cos(t) * k).toFixed(1)} ${(50 + Math.sin(t) * k).toFixed(1)}`
    d += `${i ? 'L' : 'M'}${at(a - w * 0.5, small)}C${at(a - w * 0.12, small * 1.1)} ${at(a - w * 0.24, r * 1.04)} ${at(a, r)}C${at(a + w * 0.24, r * 1.04)} ${at(a + w * 0.12, small * 1.1)} ${at(a + w * 0.5, small)}`
  }
  return d + 'z'
}
export const HEART = 'M50 92C20 70 5 52 7 32C9 15 24 7 37 11C44 13 48 19 50 25C52 19 56 13 63 11C76 7 91 15 93 32C95 52 80 70 50 92z'
const BOOT = { body: [['M34 5H66V44C66 52 74 55 83 58C93 62 95 70 95 81H28C25 78 24 74 26 68L34 44z'], ['M24 86H95V95H24z']], ink: [['M50 17H66M50 28H66M50 39H67', 3.5], ['M34 12H66', 3]] }
const RINGS = { body: [[circle(50, 50, 13)], [circle(50, 50, 28), 9], [circle(50, 50, 44), 8]], ink: [] }

export const EMBLEMS = [
  /* Haymaker */ { body: [['M30 63C15 60 8 47 12 33C16 16 33 7 52 9C75 10 91 22 91 41C91 55 81 64 67 65V69H33z'], ['M31 74H69L71 95H29z']], ink: [['M29 45C36 33 51 33 60 42C65 48 60 56 51 55C43 54 37 51 30 54', 3.5], ['M33 84H68', 3.5]] },
  /* Wide Stance */ { body: [['M4 37H24L34 45V55L24 63H4z'], ['M39 45L84 8C98 34 98 66 84 92L39 55z']], ink: [['M46 50H92M46 45L90 27M46 55L90 73', 3], ['M14 37V63', 3.5]] },
  /* Deep Reserves */ { body: [['M39 5H61V17H67V26C79 30 82 37 82 47V85Q82 95 72 95H28Q18 95 18 85V47C18 37 21 30 33 26V17H39z']], ink: [['M33 26H67', 3.5], ['M66 52H82M72 62H82M66 72H82M72 82H82', 3.5]] },
  /* Footwork */ BOOT,
  /* Iron Chin */ { body: [['M4 24C20 25 27 24 31 18H96V38C80 40 69 46 67 56C67 66 73 71 83 76V92H24V76C34 71 39 65 37 55C32 47 13 45 4 24z']], ink: [['M37 29H88', 3.5], ['M32 84H75', 3]] },
  /* Second Wind */ { body: [[HEART]], ink: [['M12 47H33L42 29L55 64L63 47H88', 5]] },
  /* Boiling Point */ { body: [['M54 3C56 22 82 34 83 61C84 82 69 97 50 97C31 97 16 82 17 62C18 48 28 41 31 25C39 30 44 37 44 46C53 36 58 20 54 3z']], ink: [['M50 89C39 87 35 76 42 66C46 60 50 57 50 49C60 58 66 67 63 77C61 85 57 89 50 89z', 3.5]] },
  /* Cold Blood */ { body: [0, 60, 120, 180, 240, 300].flatMap((a) => [[spin([[50, 50], [50, 6]], a), 12], [spin([[35, 12], [50, 28], [65, 12]], a), 9]]), ink: [] },
  /* Bad Blood */ { body: [['M50 4C77 4 93 22 93 43C93 58 86 66 78 70V85Q78 95 68 95H32Q22 95 22 85V70C14 66 7 58 7 43C7 22 23 4 50 4z']], ink: [['M20 45C21 35 40 34 43 44C45 55 36 62 28 60C22 58 19 52 20 45z'], ['M80 45C79 35 60 34 57 44C55 55 64 62 72 60C78 58 81 52 80 45z'], ['M50 57L56 69H44z'], ['M39 79V95M50 79V95M61 79V95', 4]] },
  /* Live Wire */ { body: [['M60 2L13 57H41L32 98L88 38H57L76 2z']], ink: [] },
  /* Undertow */ { body: [['M52 51C51 43 62 42 64 52C66 65 49 71 38 63C25 53 30 32 49 28C72 23 87 44 83 65C77 88 47 97 24 83', 14]], ink: [] },
  /* One-Two */ { body: [['M96 27C96 41 86 47 73 47C50 47 28 34 3 27C28 20 50 7 73 7C86 7 96 13 96 27z'], ['M96 73C96 87 86 93 73 93C50 93 28 80 3 73C28 66 50 53 73 53C86 53 96 59 96 73z']], ink: [['M58 20C68 15 78 16 82 20M58 66C68 61 78 62 82 66', 3.5]] },
  /* Sparring Partners */ { body: [['M50 14C60 34 74 46 74 61A24 24 0 0 1 26 61C26 46 40 34 50 14z'], [circle(15, 24, 11)], [circle(85, 24, 11)], [circle(14, 84, 11)], [circle(86, 84, 11)]], ink: [['M37 62A13 13 0 0 0 50 75', 3.5]] },
  /* Hemorrhage */ { body: [[splat(9, 48, 24)], [circle(90, 12, 6)], [circle(9, 90, 6)]], ink: [] },
  /* Blood Trail */ { body: [['M3 90C2 42 34 10 66 13C89 16 98 34 90 48C83 59 68 57 67 45C60 58 72 75 97 77V90z']], ink: [['M16 80C20 52 38 30 60 27M34 82C35 66 42 52 52 44', 3.5]] },
  /* Body Blow */ RINGS,
  /* Uppercut */ { body: [['M50 2L79 36H63V69C75 64 87 70 93 82L97 96H3L7 82C13 70 25 64 37 69V36H21z']], ink: [['M50 46V84M27 80L22 90M73 80L78 90', 3.5]] },
  /* Glass Jaw */ { body: [['M19 11C32 2 42 11 50 11C58 11 68 2 81 11C96 22 90 44 83 57C78 67 79 97 68 97C57 97 60 68 50 68C40 68 43 97 32 97C21 97 22 67 17 57C10 44 4 22 19 11z']], ink: [['M58 10L45 27L59 36L47 54', 4.5]] },
  /* Counterpunch */ { body: [['M22 86H56C87 86 87 40 56 40H40', 17], ['M44 12L5 40L44 68z']], ink: [] },
  /* Long Reach */ { body: [['M26 10V50C26 92 74 92 74 50V10', 25]], ink: [['M13 26H39M61 26H87', 4.5]] },
  /* Into the Ropes */ { body: [['M4 5H20V95H4z'], ['M80 5H96V95H80z'], ['M20 24C38 35 62 35 80 24', 9], ['M20 49C38 63 62 63 80 49', 9], ['M20 74C38 85 62 85 80 74', 9]], ink: [['M4 16H20M80 16H96', 3.5]] },
  /* Cutman */ { body: [['M20 20L80 80', 27], ['M80 20L20 80', 27]], ink: [['M50 31L69 50L50 69L31 50z', 3.5], ['M50 43V57M43 50H57', 4]] },
  /* Crowd Favourite */ { body: [['M1 34L23 29V71L1 66z'], ['M99 34L77 29V71L99 66z'], [circle(50, 50, 32)]], ink: [['M50 27L56.500 42L73 43L60 54L64 70L50 61L36 70L40 54L27 43L43.500 42z', 3.5]] },
]
export const KIT = [
  /* Roadwork */ { body: [['M5 33C13 39 25 36 30 24L48 34C56 49 74 53 90 58C98 61 98 72 96 78H5z'], ['M5 82H96V92H5z']], ink: [['M40 42L49 36M48 50L57 44M58 55L65 48', 4]] },
  /* Speed bag */ { body: [['M18 4H82V15H18z'], ['M44 15H56V21C64 25 67 34 72 45C81 67 70 96 50 96C30 96 19 67 28 45C33 34 36 25 44 21z']], ink: [['M33 42C43 48 57 48 67 42', 3.5], ['M50 46V94', 3]] },
  /* Breathing */ { body: [['M43 32C30 22 12 42 7 66C4 84 11 95 23 92C36 89 44 82 44 69z'], ['M57 32C70 22 88 42 93 66C96 84 89 95 77 92C64 89 56 82 56 69z'], ['M50 4V34', 11]], ink: [['M33 48L22 62M36 62L25 77M67 48L78 62M64 62L75 77', 3.5]] },
  /* Jump rope */ { body: [['M21 38C6 108 94 108 79 38', 9], ['M12 4H30V42H12z'], ['M70 4H88V42H70z']], ink: [['M12 14H30M12 23H30M70 14H88M70 23H88', 3.5]] },
  /* Mouthguard */ { body: [['M4 22C3 68 26 92 50 92C74 92 97 68 96 22H71C72 46 63 58 50 58C37 58 28 46 29 22z']], ink: [['M31 48L15 62M41 57L33 81M59 57L67 81M69 48L85 62', 3.5]] },
  /* Bucket */ { body: [['M8 28H92L81 95H19z'], ['M12 28C20 -6 80 -6 88 28', 7]], ink: [['M11 40H89', 3.5], ['M18 78H82', 3]] },
]
export const DROP = { body: [['M50 3C62 28 87 46 87 65A37 32 0 0 1 13 65C13 46 38 28 50 3z']], ink: [['M30 66A19 17 0 0 0 48 83', 4]] }
export const TOOTH = { body: EMBLEMS[17].body, ink: [] }
export { BOOT, RINGS }

// What each kind of move looks like in print, and what it is full of.
export const KINDS = {
  Hose: { ground: '#24519c', dots: '#15326c', type: '#f6e8c9', glass: '#f3dfb8', liquid: 'blood' },
  Body: { ground: '#f0c9a0', dots: '#dc8f6b', type: '#b20f1a', glass: '#fff1d6', liquid: 'blood' },
  Fire: { ground: '#f58a07', dots: '#d1480a', type: '#2a0b05', glass: '#ffe2a6', liquid: 'fire' },
  Frost: { ground: '#9fd3ee', dots: '#4f9fd0', type: '#0e2a56', glass: '#eef9ff', liquid: 'frost' },
  Acid: { ground: '#b9d121', dots: '#7d9c0c', type: '#1c2706', glass: '#f4f8c6', liquid: 'acid' },
  Lightning: { ground: '#f8d02c', dots: '#e39a0c', type: '#2a1405', glass: '#fff6cf', liquid: 'volt' },
  Trick: { ground: '#51308f', dots: '#32196a', type: '#f6e8c9', glass: '#eadcf5', liquid: 'blood' },
}
export const LIQUID = {
  blood: ['#ee3a3f', '#c30f1b', '#7d0610'], fire: ['#ffe071', '#ff7a12', '#c51f0a'], frost: ['#f2fcff', '#8fd0ef', '#3f8ec6'],
  acid: ['#eaff5a', '#a6cc12', '#5d8208'], volt: ['#ff5a52', '#c30f1b', '#7d0610'], sweat: ['#ffffff', '#e8d6a8', '#b0945f'],
}

const draw = (shapes, extra = 0, color = 'currentColor') => shapes.map(([d, w]) => w
  ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w + extra}"/>`
  : `<path d="${d}" fill="${color}"${extra ? ` stroke="${color}" stroke-width="${extra}"` : ''}/>`).join('')

let serial = 0
const WAVE = 'M-100 0q12.500 -5 25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0V130H-100z'
// A drawn vessel, filled to `level` (0 to 1). Cheap enough to use by the dozen.
export function vial(shape, level, { liquid = 'blood', glass = '#f3dfb8', cls = '' } = {}) {
  const id = `v${serial++}`, [hi, mid, lo] = LIQUID[liquid]
  return `<svg class="vial ${cls}" viewBox="-7 -7 114 114" aria-hidden="true" style="--level:${level}" stroke-linejoin="round" stroke-linecap="round">
    <defs><mask id="${id}m">${draw(shape.body, 0, '#fff')}</mask><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".14" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>
    ${draw(shape.body, 10, '#1c1013')}${draw(shape.body, 0, glass)}
    <g mask="url(#${id}m)"><g class="liq"><g class="wave"><path d="${WAVE}" fill="url(#${id}g)"/></g></g></g>
    ${shape.ink.map(([d, w]) => `<path d="${d}" ${w ? `fill="none" stroke="#1c1013" stroke-width="${w}"` : 'fill="#1c1013"'}/>`).join('')}</svg>`
}
// Fill heights read well from about a third up, so level 1 of 5 is not a puddle.
export const depth = (level, max) => level <= 0 ? 0 : 0.26 + 0.7 * level / max
