// Fighters, foes and bosses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { PHASE, KEY, EV } from '../web/js/engine.js'
import { BOSSES, UPGRADES, UP_MAX } from '../web/js/data.js'
import { fresh, pad, run } from './kit.mjs'

test('spraying spends pressure, standing in blood refills it faster', async () => {
  const e = await fresh()
  e.open(5, 0, PHASE.FIGHT)
  run(e, 60, pad({ keys: KEY.FIRE }))
  const low = e.board.tank
  assert.ok(low < 95)
  e.clear(); run(e, 45)
  const dry = e.board.tank - low
  e.open(5, 0, PHASE.FIGHT)
  run(e, 60, pad({ keys: KEY.FIRE }))
  const from = e.board.tank
  for (let i = 0; i < 45; i++) { e.pour(e.board.x, e.board.y, 60, 0.5); run(e, 1) }
  assert.ok(e.board.tank - from > dry * 1.5, `dry ${dry}, wet ${e.board.tank - from}`)
})

test('the stream knocks a clot out', async () => {
  const e = await fresh()
  e.open(3, 0, PHASE.GYM)
  e.invite(1, 640, 220)
  const seen = run(e, 240, pad({ ax: 640, ay: 220, keys: KEY.FIRE }))
  assert.ok(seen.some((v) => v.kind === EV.KILL && v.a === 1))
})

test('every upgrade at full strength, all at once, stays finite', async () => {
  const e = await fresh()
  e.open(8, 0, PHASE.GYM)
  UPGRADES.forEach((_, i) => { e.grant(i, UP_MAX[i]) })
  e.read()
  UPGRADES.forEach((u, i) => assert.equal(e.levels[i], UP_MAX[i], u.name))
  for (let i = 0; i < 24; i++) e.invite(1 + i % 8, 200 + (i % 8) * 120, 150 + (i >> 3) * 180)
  run(e, 600, (i) => pad({ mx: Math.cos(i / 40), my: Math.sin(i / 40), ax: 640 + 500 * Math.cos(i / 23), ay: 360 + 280 * Math.sin(i / 17), keys: KEY.FIRE | (i % 60 ? 0 : KEY.DASH | KEY.BLOW | KEY.RUSH) }))
  assert.ok(e.dye.every(Number.isFinite) && e.u.every(Number.isFinite) && e.v.every(Number.isFinite))
})

for (const kind of [10, 11, 12]) test(`${BOSSES[kind].name} fights for 20 seconds and can be hurt`, async () => {
  const e = await fresh()
  e.open(6, 0, PHASE.GYM)
  e.grant(0, 5)
  e.invite(kind, 640, 170)
  run(e, 1)
  assert.equal(e.board.boss, kind)
  assert.equal(e.board.bossHp, 1)
  const boss = () => { const { n, data } = e.sprites(0); for (let i = 0; i < n; i++) if (data[i * 16 + 4] === kind) return data.slice(i * 16, i * 16 + 2) }
  let low = 1
  const seen = []
  for (let i = 0; i < 1200 && e.board.boss; i++) {
    const at = boss() ?? [640, 170]
    seen.push(...run(e, 1, pad({ mx: Math.cos(i / 50), my: Math.sin(i / 50), ax: at[0], ay: at[1], keys: KEY.FIRE })))
    low = Math.min(low, e.board.bossHp)
  }
  assert.ok(low < 0.97, `still at ${low}`)
  assert.ok(seen.some((v) => v.kind === EV.ROAR), 'never used its big move')
  assert.ok(seen.some((v) => v.kind === EV.SPIT || v.kind === EV.BLOW || v.kind === EV.SPOUT), 'never attacked')
  assert.ok(e.u.every(Number.isFinite) && e.dye.every(Number.isFinite))
})
