// The liquid itself.
import test from 'node:test'
import assert from 'node:assert/strict'
import { PHASE } from '../web/js/engine.js'
import { fresh, module, volume } from './kit.mjs'

test('imports nothing', () => assert.deepEqual(WebAssembly.Module.imports(module), []))

test('blood only dries, never multiplies', async () => {
  const e = await fresh()
  e.open(1, 0, PHASE.GYM)
  e.pour(640, 400, 90, 1.5)
  const first = volume(e)
  let peak = first
  assert.ok(first > 100)
  for (let i = 0; i < 180; i++) {
    if (i % 30 === 0) e.push(640, 400, 80, 600, 0, 1)
    if (i === 60) e.burst(640, 400, 60, 3000)
    e.flow(1 / 60, 0, i / 60)
    peak = Math.max(peak, volume(e))
  }
  // Carrying liquid along the flow is not exact, so allow a little; a flood is what this catches.
  assert.ok(peak < first * 1.1, `peaked at ${peak / first} of what was poured`)
  assert.ok(volume(e) < first * 0.8)
})

test('posts keep the liquid out', async () => {
  const e = await fresh()
  e.open(1, 0, PHASE.GYM)
  for (let y = 80; y < 100; y++) for (let x = 200; x < 220; x++) e.solid[y * 320 + x] = 0
  e.seal()
  for (let i = 0; i < 90; i++) { e.pour(700, 360, 40, 0.6); e.push(700, 360, 60, 900, 0, 1); e.flow(1 / 60, 0, i / 60) }
  let inside = 0
  for (let y = 166; y < 194; y++) for (let x = 406; x < 434; x++) inside = Math.max(inside, e.dye[(y * 640 + x) * 4])
  assert.ok(inside < 0.02, `found ${inside} inside the post`)
  assert.ok(e.dye.every(Number.isFinite))
})
