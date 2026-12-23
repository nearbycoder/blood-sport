// The front page has one thing to do with a gamepad: A or Start goes to the game.
const down = () => [...navigator.getGamepads?.() ?? []].some((g) => g?.connected && g.mapping === 'standard' && (g.buttons[0]?.pressed || g.buttons[9]?.pressed))
const opened = performance.now()
// A button still held from the game that led here does not count.
let was = true
function watch(now) {
  const is = down()
  if (is && !was && now - opened > 500) location.href = 'play/'
  else requestAnimationFrame(watch)
  was = is
}
requestAnimationFrame(watch)
addEventListener('pageshow', (e) => { if (e.persisted) { was = true; requestAnimationFrame(watch) } })
