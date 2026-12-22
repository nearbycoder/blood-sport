// Headless sparring: the engine's own autopilot plays whole bouts in Node, one worker a bout.
//   node scripts/spar.mjs [bouts=6] [fighter=0] [seconds=45]
// Reports how far it gets and what a tick costs. Exits 1 on any wasm trap or non-finite state.
import fs from 'node:fs'
import os from 'node:os'
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'

if (!isMainThread) {
  const { b, fighter, budget } = workerData
  const wasm = new URL('../web/wasm/bloodsport.wasm', import.meta.url)
  const { exports: e } = await WebAssembly.instantiate(await WebAssembly.compile(fs.readFileSync(wasm)))
  const alloc = (n) => { const p = e.blood_alloc(n, 16) >>> 0; if (!p) throw new Error('out of memory'); new Uint8Array(e.memory.buffer, p, n).fill(0); return p }
  const W = alloc(e.bs_world_bytes() >>> 0), F = alloc(e.bs_fluid_bytes() >>> 0), S = alloc(65536 * 4)
  const hud = () => new Float32Array(e.memory.buffer, S, 65536)
  let seed = 99 + b * 7919
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
  e.bs_open(W, F, 1234 + b * 77, fighter, 1)
  e.bs_bot(W, 1)
  const at = [], start = performance.now()
  let t = 0, last = 0, h, worst = 0, why = 'time'
  for (; performance.now() - start < budget; t++) {
    const t0 = performance.now()
    e.bs_tick(W, F, 0, 0, 0, 0, 0, 1 / 60)
    if (t > 30) worst = Math.max(worst, performance.now() - t0)
    e.bs_events(W, S, 512); e.bs_draw(W, 0, S, 65536); e.bs_drops(W, 0, S, 65536)
    e.bs_board(W, S, 64); h = hud()
    if (!Number.isFinite(h[1] + h[26] + h[27])) throw new Error(`non-finite state at tick ${t}`)
    if (h[9] !== last) { last = h[9]; at.push(`${last}@${(t / 60).toFixed(0)}s/${h[1].toFixed(0)}hp`) }
    if (h[0] === 3) e.bs_pick(W, F, Math.floor(rnd() * 3))
    if (h[0] === 4) { why = 'KO'; break }
    if (last > 16) { why = 'title'; break }
  }
  parentPort.postMessage({ b, last, why, secs: t / 60, ticks: t, worst, ms: (performance.now() - start) / t, score: h[11], kills: h[16], teeth: h[17], combo: h[15], at })
} else {
  const [bouts, fighter, secs] = [process.argv[2] ?? 6, process.argv[3] ?? 0, process.argv[4] ?? 45].map(Number)
  const width = Math.max(1, Math.min(bouts, Math.floor(os.availableParallelism() / 2)))
  const done = []
  let next = 0
  const lane = async () => {
    while (next < bouts) {
      const b = next++
      done.push(await new Promise((ok, no) => {
        const k = new Worker(new URL(import.meta.url), { workerData: { b, fighter, budget: secs * 1000 } })
        k.once('message', ok); k.once('error', no)
      }))
    }
  }
  await Promise.all(Array.from({ length: width }, lane))
  done.sort((a, b) => a.b - b.b)
  for (const r of done) console.log(`#${r.b} ${r.why} in round ${r.last}, ${r.secs.toFixed(0)}s, score ${r.score.toFixed(0)}, kills ${r.kills}, teeth ${r.teeth}, combo ${r.combo}, ${r.ms.toFixed(2)} ms/tick (worst ${r.worst.toFixed(1)})\n   ${r.at.join(' ')}`)
  const m = done.map((r) => r.last).sort((a, b) => a - b)
  console.log(`median round ${m[m.length >> 1]}`)
}
