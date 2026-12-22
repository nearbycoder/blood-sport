// Rounds, the corner and the count.
import test from 'node:test'
import assert from 'node:assert/strict'
import { PHASE, EV } from '../web/js/engine.js'
import { fresh, run } from './kit.mjs'

test('same seed, same fight', async () => {
  const [a, b] = [await fresh(), await fresh()]
  for (const e of [a, b]) { e.open(77, 2, PHASE.FIGHT); e.bot(true); run(e, 900) }
  assert.deepEqual(a.board, b.board)
})

test('winning a round opens the corner, and a pick starts the next', async () => {
  const e = await fresh()
  e.open(9, 0, PHASE.FIGHT); e.bot(true)
  for (let i = 0; i < 60 * 90 && e.read().phase !== PHASE.CORNER; i++) run(e, 1)
  assert.equal(e.board.phase, PHASE.CORNER)
  const id = e.board.offer0, had = e.levels[id]
  assert.equal(new Set([e.board.offer0, e.board.offer1, e.board.offer2]).size, 3)
  e.pick(0)
  assert.equal(e.levels[id], had + 1)
  assert.equal(e.board.round, 2)
  assert.equal(e.board.phase, PHASE.FIGHT)
})

test('standing still gets you knocked out', async () => {
  const e = await fresh()
  e.open(4, 0, PHASE.FIGHT)
  const seen = []
  for (let i = 0; i < 60 && e.board.phase !== PHASE.DOWN; i++) seen.push(...run(e, 60))
  assert.equal(e.board.phase, PHASE.DOWN)
  assert.equal(seen.filter((v) => v.kind === EV.KO).length, 1)
})
