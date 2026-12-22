// First thing on the page: start the blood running, then load the game behind it.
import { Flood } from './flood.js'

const load = document.getElementById('load'), count = document.getElementById('count'), sunk = document.getElementById('sunk')
const flood = new Flood(document.getElementById('flood'))
let done = 0.02, shown = 0
const began = performance.now()
flood.front(true)
flood.pour([[0.23, 0.011], [0.58, 0.02], [0.83, 0.008]])
// The bucket fills with real progress, but never faster than you can watch.
flood.each = () => {
  shown = Math.min(done, shown + 0.03, (performance.now() - began) / (flood.calm ? 300 : 1900))
  if (!flood.move) flood.level = Math.max(flood.level, shown * 0.97)
  count.textContent = Math.min(99, Math.round(shown * 100))
  // Letters are ink on paper above the surface and paper on blood below it.
  sunk.style.clipPath = `polygon(0 100%,${Array.from({ length: 33 }, (_, i) => `${i / 32 * 100}% ${100 - flood.surface(i / 32) * 100}%`).join(',')},100% 100%)`
}
flood.run()

const full = () => new Promise((ok) => { const w = () => shown >= 0.995 ? ok() : requestAnimationFrame(w); w() })
let game, down = false
try {
  game = await import('./game.js')
  await game.load(flood, (p) => { done = p })
  await full()
} catch (err) { console.error(err); down = err.message }
if (!game) count.parentNode.textContent = 'The game did not load. Reload to try again.'
else {
  await flood.to(1, 0.3)
  flood.each = null
  flood.pour([])
  load.remove(); sunk.remove()
  down ? game.fail(down) : game.begin()
  await flood.to(0, 0.95)
  flood.front(false)
}
