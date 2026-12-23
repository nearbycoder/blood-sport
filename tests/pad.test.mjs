// The gamepad without a browser: where the glove goes, and which presses count.
import test from 'node:test'
import assert from 'node:assert/strict'

const root = { classList: { set: new Set(), add(c) { this.set.add(c) }, toggle(c, on) { on ? this.set.add(c) : this.set.delete(c) } }, style: { vars: {}, setProperty(k, v) { this.vars[k] = v } } }
let pads = []
globalThis.document = { documentElement: root }
globalThis.matchMedia = () => ({ matches: false })
globalThis.addEventListener = () => {}
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } })
const { Input } = await import('../web/js/input.js')
const { nearest } = await import('../web/js/hand.js')
const { KEY } = await import('../web/js/engine.js')

const box = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h })
const pad = (o = {}) => ({ id: 'Xbox', index: 0, connected: true, mapping: 'standard', axes: o.axes ?? [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (o.down ?? []).includes(i) })), ...o.is })
const input = () => { pads = []; const i = new Input({ addEventListener() {} }, () => [0, 0]); i.poll(0); return i }

test('the glove goes to the nearest button that way', () => {
  const row = [box(0, 0, 100, 200), box(120, 0, 100, 200), box(240, 0, 100, 200)]
  assert.equal(nearest(row[0], row, 'right'), 1)
  assert.equal(nearest(row[2], row, 'left'), 1)
  assert.equal(nearest(row[0], row, 'left'), -1)
  assert.equal(nearest(row[1], row, 'down'), -1)
  // Down from the end of a long row finds a short one before the row after it.
  assert.equal(nearest(box(300, 0, 80, 40), [box(0, 50, 80, 40), box(300, 100, 80, 40)], 'down'), 0)
  // Right never slips into another row when its own has more.
  assert.equal(nearest(box(0, 0, 80, 40), [box(85, 50, 80, 40), box(200, 0, 80, 40)], 'right'), 1)
})
test('a press counts once, however long it is held', () => {
  const i = input()
  pads = [pad({ down: [0] })]
  i.poll(16); assert.deepEqual(i.hits, [0]); assert.equal(i.mode, 'gamepad')
  i.poll(32); assert.deepEqual(i.hits, [])
  pads = [pad()]; i.poll(48)
  pads = [pad({ down: [0] })]; i.poll(64); assert.deepEqual(i.hits, [0])
  i.press(0); assert.equal(i.read({ x: 0, y: 0 }).keys & KEY.DASH, KEY.DASH); assert.equal(i.read({ x: 0, y: 0 }).keys, 0)
})
test('a button held while the page opens is not a press', () => {
  pads = [pad({ down: [0] })]
  const i = new Input({ addEventListener() {} }, () => [0, 0])
  i.poll(0); assert.deepEqual(i.hits, []); i.poll(16); assert.deepEqual(i.hits, [])
})
test('a drifting stick does not take over', () => {
  const i = input()
  pads = [pad({ axes: [0.25, 0, 0, 0] })]; i.poll(16); assert.equal(i.mode, 'keys')
  pads = [pad({ axes: [0.9, 0, 0, 0] })]; i.poll(32); assert.equal(i.mode, 'gamepad'); assert.equal(i.heading(), 'right'); assert.equal(i.heading(false), null)
})
test('the pad in use is the one last touched, and labels follow it', () => {
  const i = input(), sony = { id: 'DualSense Wireless Controller (Vendor: 054c)', index: 1 }
  pads = [pad(), pad({ is: sony, down: [2] })]; i.poll(16)
  assert.deepEqual(i.hits, [2]); assert.equal(i.face[2], '□'); assert.equal(root.style.vars['--b0'], '"✕"')
  let lost = 0; i.lost = () => lost++
  pads = [pad()]; i.poll(32); assert.equal(lost, 1); assert.equal(i.mode, 'keys')
})
