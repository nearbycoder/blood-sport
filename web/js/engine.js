// Loads the Blood engine and wraps its flat wasm exports.
// The page owns the memory: one World, one Fluid and some float scratch, lent to every call.

export const PHASE = { IDLE: 0, FIGHT: 1, BELL: 2, CORNER: 3, DOWN: 4, CHAMP: 5, GYM: 6 }
export const KEY = { FIRE: 1, DASH: 2, BLOW: 4, RUSH: 8 }
export const EV = {
  KILL: 1, HURT: 2, DASH: 3, BLOW: 4, RUSH: 5, ROUND: 6, BELL: 7, BOSS: 8, BOSS_DOWN: 9, TOOTH: 10,
  SPIT: 11, SHATTER: 12, SLAM: 13, BLAST: 14, ZAP: 15, KO: 16, CHAMP: 17, ROPE: 18, PARRY: 19,
  NUMBER: 20, HEAL: 21, SPOUT: 22, DRY: 23, COMBO: 24, CORNER: 26, BLOCK: 27, FREEZE: 28, ROAR: 29,
}
// Slot names for the 64 floats World.board writes (engine/view.blood).
const BOARD = [
  'phase', 'hp', 'maxHp', 'tank', 'maxTank', 'rush', 'rushT', 'dashCd',
  'blowCd', 'round', 'title', 'score', 'combo', 'comboT', 'cheer', 'bestCombo',
  'kills', 'teeth', 'boss', 'bossHp', 'left', 'picks', 'rerolls', 'offer0',
  'offer1', 'offer2', 'x', 'y', 'clock', 'time', 'dry', 'shield',
]
const SCRATCH = 16384 * 4

export const GRID = { gw: 320, gh: 180, dw: 640, dh: 360 }

export async function loadEngine(url) {
  let module
  try {
    module = await WebAssembly.instantiateStreaming(fetch(url))
  } catch {
    // Some static servers send the wrong MIME type; compile from bytes instead.
    const res = await fetch(url)
    if (!res.ok) throw new Error(`The engine did not download (${res.status}).`)
    module = await WebAssembly.instantiate(await res.arrayBuffer())
  }
  return new Engine(module.instance.exports)
}

export class Engine {
  constructor(e) {
    this.e = e
    this.F = this.alloc(e.bs_fluid_bytes() >>> 0)
    this.W = this.alloc(e.bs_world_bytes() >>> 0)
    this.S = this.alloc(SCRATCH * 4)
    this.board = {}
    this.levels = new Uint8Array(23)
    this.views()
  }

  alloc(bytes) {
    const p = this.e.blood_alloc(bytes, 16) >>> 0
    if (!p) throw new Error('Not enough memory for the ring.')
    new Uint8Array(this.e.memory.buffer, p, bytes).fill(0)
    return p
  }

  // The engine never allocates after this, but rebuild the views if memory ever moves.
  views() {
    const b = this.e.memory.buffer
    if (this.buffer === b) return
    this.buffer = b
    const at = (k) => this.F + (this.e.bs_fluid_at(k) >>> 0)
    const { gw, gh, dw, dh } = GRID
    this.u = new Float32Array(b, at(0), gw * gh)
    this.v = new Float32Array(b, at(1), gw * gh)
    this.solid = new Float32Array(b, at(2), gw * gh)
    this.dye = new Float32Array(b, at(3), dw * dh * 4)
    this.scratch = new Float32Array(b, this.S, SCRATCH)
  }

  open(seed, fighter, phase, training = []) {
    for (let i = 0; i < 8; i++) this.e.bs_train(this.W, i, training[i] ?? 0)
    this.e.bs_open(this.W, this.F, seed >>> 0, fighter, phase)
    this.read()
  }

  tick(pad, dt) {
    this.e.bs_tick(this.W, this.F, pad.mx, pad.my, pad.ax, pad.ay, pad.keys, dt)
    this.views()
  }

  read() {
    this.views()
    this.e.bs_board(this.W, this.S, 64)
    for (let i = 0; i < BOARD.length; i++) this.board[BOARD[i]] = this.scratch[i]
    for (let i = 0; i < 23; i++) this.levels[i] = this.scratch[32 + i]
    this.board.dealt = this.scratch[60]
    this.board.slow = this.scratch[62]
    return this.board
  }

  *events() {
    const n = this.e.bs_events(this.W, this.S, SCRATCH) >>> 0
    const rows = this.scratch.slice(0, n * 5)
    for (let i = 0; i < n; i++) yield { kind: rows[i * 5], x: rows[i * 5 + 1], y: rows[i * 5 + 2], a: rows[i * 5 + 3], b: rows[i * 5 + 4] }
  }

  // Each returns a view that is only good until the next call.
  sprites(lag) { const n = this.e.bs_draw(this.W, lag, this.S, SCRATCH) >>> 0; return { n, data: this.scratch.subarray(0, n * 16) } }
  drops(lag) { const n = this.e.bs_drops(this.W, lag, this.S, SCRATCH) >>> 0; return { n, data: this.scratch.subarray(0, n * 8) } }
  bolts() { const n = this.e.bs_bolts(this.W, this.S, 240) >>> 0; return { n, data: this.scratch.subarray(0, n * 5) } }

  pick(slot) { this.e.bs_pick(this.W, this.F, slot); this.read() }
  bot(on) { this.e.bs_bot(this.W, on ? 1 : 0) }
  brush(k) { this.e.bs_brush(this.W, k) }
  grant(up, level) { this.e.bs_grant(this.W, up, level) }
  invite(kind, x, y) { this.e.bs_invite(this.W, kind, x, y) }
  whirl(x, y) { this.e.bs_whirl(this.W, x, y) }

  // Liquid only, for the front page.
  flow(dt, gravity, time) { this.e.bs_flow(this.F, dt, gravity, time); this.views() }
  push(x, y, r, vx, vy, grip) { this.e.bs_push(this.F, x, y, r, vx, vy, grip) }
  pour(x, y, r, blood, acid = 0, frost = 0, fire = 0) { this.e.bs_pour(this.F, x, y, r, blood, acid, frost, fire) }
  burst(x, y, r, amount) { this.e.bs_burst(this.F, x, y, r, amount) }
  seal() { this.e.bs_seal(this.F) }
  clear() { this.e.bs_clear(this.F) }
}
