// Shared by the whole-engine tests: they drive the wasm that ships.
import fs from 'node:fs'
import { Engine } from '../web/js/engine.js'

export const module = await WebAssembly.compile(fs.readFileSync(new URL('../web/wasm/bloodsport.wasm', import.meta.url)))
export const fresh = async () => new Engine((await WebAssembly.instantiate(module)).exports)
export const pad = (o = {}) => ({ mx: 0, my: 0, ax: 640, ay: 100, keys: 0, ...o })
export const run = (e, ticks, p = pad()) => { const seen = []; for (let i = 0; i < ticks; i++) { e.tick(typeof p === 'function' ? p(i) : p, 1 / 60); seen.push(...e.events()) } e.read(); return seen }
export const volume = (e, c = 0) => { let s = 0; for (let i = c; i < e.dye.length; i += 4) s += e.dye[i]; return s }
