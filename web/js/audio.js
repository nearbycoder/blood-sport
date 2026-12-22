// Every sound is synthesised here: no samples, no downloads.
let ctx, master, music, sfx, noise, hose, hoseTone, crowd, started = false
let hype = 0.2, heat = 0, step = 0, nextAt = 0, timer = 0, playing = false
const vol = { music: 0.6, sfx: 0.8 }

export function wake() {
  if (started) { if (ctx.state === 'suspended') ctx.resume(); return }
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  started = true
  ctx = new AC()
  const squash = ctx.createDynamicsCompressor()
  squash.threshold.value = -16; squash.ratio.value = 5; squash.connect(ctx.destination)
  master = gain(0.9, squash); music = gain(vol.music * 0.5, master); sfx = gain(vol.sfx, master)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  hose = loop('bandpass', 900, 0.8, sfx); hoseTone = loop('lowpass', 260, 0.7, sfx)
  crowd = loop('bandpass', 620, 0.45, sfx)
  nextAt = ctx.currentTime + 0.1
  timer = setInterval(pump, 40)
}
export function levels(m, s) {
  vol.music = m; vol.sfx = s
  if (started) { music.gain.setTargetAtTime(m * 0.5, ctx.currentTime, 0.05); sfx.gain.setTargetAtTime(s, ctx.currentTime, 0.05) }
}
export function hush(on) { if (started) on ? ctx.suspend() : ctx.resume() }
export function band(on) { playing = on }

function gain(v, to) { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g }
function loop(type, f, q, to) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gain(0, to)
  s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q
  s.connect(b).connect(g); s.start(0, Math.random())
  return { b, g }
}
// One enveloped oscillator gliding from f0 to f1.
function tone(type, f0, f1, len, v, { to = sfx, at = 0, attack = 0.003 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = gain(0, to)
  o.type = type; o.frequency.setValueAtTime(Math.max(f0, 1), t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g); o.start(t); o.stop(t + len + 0.02)
}
// One burst of filtered noise sweeping from f0 to f1.
function hiss(type, f0, f1, len, v, { to = sfx, at = 0, q = 0.8 } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gain(0, to)
  s.buffer = noise; b.type = type; b.Q.value = q
  b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + len)
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  s.connect(b).connect(g); s.start(t, Math.random() * 1.5, len + 0.05)
}

// No sound may fire more than once every `gap` seconds, however busy the ring gets.
const last = {}
function once(name, gap) { const t = ctx.currentTime; if (t - (last[name] ?? -9) < gap) return false; last[name] = t; return true }
const pitch = (spread) => 1 + (Math.random() - 0.5) * spread

const bank = {
  bell(n = 3) { for (let k = 0; k < n; k++) [[523, 1], [1187, 0.6], [1571, 0.45], [2214, 0.3], [2960, 0.16]].forEach(([f, v]) => tone('sine', f, f * 0.998, 1.5, v * 0.24, { at: k * 0.26 })) },
  kill(big = 1) { if (!once('kill', 0.035)) return; hiss('lowpass', 1900 * pitch(0.4), 160, 0.17 * big, 0.5); tone('sine', 230 * pitch(0.3) / big, 48, 0.2 * big, 0.5) },
  hurt() { tone('sine', 150, 38, 0.35, 0.95); hiss('lowpass', 900, 90, 0.26, 0.7); tone('sawtooth', 90, 40, 0.2, 0.25) },
  dash() { hiss('bandpass', 500, 2600, 0.18, 0.5, { q: 1.4 }) },
  blow() { tone('sine', 120, 26, 0.6, 1); hiss('lowpass', 2400, 70, 0.5, 0.8) },
  rush() { tone('sawtooth', 70, 420, 0.7, 0.28); tone('sine', 55, 210, 0.7, 0.6); hiss('bandpass', 300, 4200, 0.8, 0.5); this.cheer(1) },
  tooth(n) { if (!once('tooth', 0.03)) return; const f = 880 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(n, 7)] / 12); tone('triangle', f, f, 0.12, 0.2); tone('sine', f * 2, f * 2, 0.08, 0.1) },
  spit() { if (!once('spit', 0.06)) return; hiss('bandpass', 1300, 380, 0.12, 0.35, { q: 2 }); tone('square', 300, 110, 0.1, 0.09) },
  shatter() { if (!once('shatter', 0.05)) return; for (let i = 0; i < 6; i++) tone('sine', 1900 + Math.random() * 3600, 1500 + Math.random() * 1500, 0.1 + Math.random() * 0.25, 0.09, { at: i * 0.012 }); hiss('highpass', 3500, 6500, 0.2, 0.35) },
  slam(v) { if (!once('slam', 0.05)) return; const k = Math.min(v / 40, 1); tone('sine', 170, 42, 0.22, 0.4 + 0.5 * k); hiss('lowpass', 1300, 120, 0.13, 0.4 + 0.3 * k) },
  rope(v) { if (!once('rope', 0.07)) return; const f = 88 * pitch(0.2); tone('triangle', f * 1.3, f, 0.45, Math.min(v / 1600, 0.3)) },
  blast(v) { if (!once('blast', 0.05)) return; tone('sine', 140, 28, 0.42, 0.75 * v + 0.15); hiss('lowpass', 1900, 80, 0.4, 0.6 * v + 0.1) },
  zap() { if (!once('zap', 0.05)) return; for (let i = 0; i < 4; i++) tone('sawtooth', 1500 * Math.random() + 700, 160, 0.06, 0.14, { at: i * 0.028 }); hiss('highpass', 2500, 7500, 0.15, 0.3) },
  ko() { tone('sine', 190, 22, 1.6, 1); hiss('lowpass', 1400, 50, 1.3, 0.8); [392, 370, 349, 262].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.42, 0.12, { at: 0.5 + i * 0.34, attack: 0.03 })) },
  parry() { if (!once('parry', 0.05)) return; tone('triangle', 1050 * pitch(0.1), 2100, 0.1, 0.3) },
  spout() { hiss('lowpass', 500, 3200, 0.3, 0.6); tone('sine', 65, 200, 0.26, 0.6) },
  dry() { hiss('bandpass', 700, 260, 0.3, 0.4, { q: 3 }); tone('square', 110, 70, 0.16, 0.12) },
  freeze() { if (!once('freeze', 0.09)) return; [2093, 2637, 3136].forEach((f, i) => tone('sine', f, f, 0.2, 0.09, { at: i * 0.035 })) },
  roar(k) { const f = [70, 105, 58][k] ?? 70; for (const m of [1, 1.51, 2.03]) tone('sawtooth', f * m * 1.35, f * m * 0.72, 0.95, 0.2, { attack: 0.08 }); hiss('bandpass', 520, 230, 0.9, 0.5, { q: 1.5 }) },
  block() { [660, 990, 1485].forEach((f) => tone('square', f, f * 0.98, 0.2, 0.09)) },
  cheer(v) { if (!started) return; const t = ctx.currentTime; crowd.g.gain.cancelScheduledValues(t); crowd.g.gain.setTargetAtTime(0.12 + 0.35 * v, t, 0.07); crowd.g.gain.setTargetAtTime(0.03 + hype * 0.06, t + 0.5 + v * 0.8, 0.8) },
  click() { tone('square', 420, 260, 0.045, 0.1) },
  take() { [294, 440, 587].forEach((f, i) => tone('triangle', f, f, 0.22, 0.22, { at: i * 0.055 })); hiss('lowpass', 1300, 240, 0.2, 0.3) },
  flood() { hiss('lowpass', 260, 1700, 0.55, 0.75); hiss('bandpass', 300, 900, 0.6, 0.4, { q: 2 }); tone('sine', 50, 130, 0.5, 0.6); for (let i = 0; i < 7; i++) tone('sine', 180 + Math.random() * 260, 420 + Math.random() * 500, 0.07, 0.12, { at: 0.1 + i * 0.07 }) },
  drain() { hiss('lowpass', 1300, 160, 0.8, 0.45); for (let i = 0; i < 6; i++) tone('sine', 520 - i * 50, 240 - i * 20, 0.09, 0.09, { at: 0.15 + i * 0.1 }) },
  glug() { if (!once('glug', 0.09)) return; const f = 150 * pitch(0.5); tone('sine', f, f * 2.1, 0.09, 0.22); tone('sine', f * 1.4, f * 2.6, 0.07, 0.12, { at: 0.07 }) },
  deny() { tone('square', 150, 110, 0.13, 0.13) },
  beat() { tone('sine', 72, 40, 0.13, 0.5); tone('sine', 62, 36, 0.13, 0.35, { at: 0.17 }) },
  fanfare() { [[392, 0], [392, 0.14], [392, 0.28], [523, 0.42], [659, 0.7], [784, 0.98]].forEach(([f, at]) => { for (const m of [1, 1.5, 2]) tone('sawtooth', f * m, f * m, 0.42, 0.085, { at, attack: 0.02 }) }); this.cheer(1.3) },
}
export function play(name, arg) { if (started && ctx.state === 'running') bank[name](arg) }

// Called every frame: the hose, and how worked up the house is.
export function ride(firing, speed, h, t) {
  if (!started) return
  hype = h; heat = t
  const now = ctx.currentTime
  hose.g.gain.setTargetAtTime(firing ? 0.17 : 0, now, firing ? 0.02 : 0.07)
  hose.b.frequency.setTargetAtTime(900 + speed * 900 + Math.sin(now * 23) * 160, now, 0.05)
  hoseTone.g.gain.setTargetAtTime(firing ? 0.35 : 0, now, 0.04)
  if (!('c' in last) || now - last.c > 2) { last.c = now; crowd.g.gain.setTargetAtTime(0.02 + h * 0.07, now, 0.9) }
}

// ---- The house band: a two-bar vamp in E minor that fills out as the bout heats up. ----
const BPM = 112
const BASS = [40, 0, 40, 43, 0, 40, 0, 45, 47, 0, 45, 43, 0, 38, 0, 39, 40, 0, 40, 43, 0, 40, 0, 50, 52, 0, 50, 47, 45, 0, 43, 38]
const KICK = 'x..x..x...x..x..x..x..x...xx.x..', SNARE = '....x.......x.......x..x....x.xx', HAT = 'x.xxx.x.x.xxx.xxx.xxx.x.x.xxxxxx', COW = '..x...x...x.x.....x...x...x.x.x.'
const STAB = { 0: [64, 67, 71], 14: [62, 66, 69], 16: [64, 67, 71], 27: [59, 62, 66], 30: [62, 66, 69] }
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
function pump() {
  if (ctx.state !== 'running') return
  if (!playing) { nextAt = Math.max(nextAt, ctx.currentTime + 0.05); step = 0; return }
  if (nextAt < ctx.currentTime - 0.3) nextAt = ctx.currentTime + 0.05
  while (nextAt < ctx.currentTime + 0.14) {
    const at = nextAt - ctx.currentTime + (step % 2 ? 0.018 : 0), i = step % 32, bar = Math.floor(step / 32), o = { to: music, at }
    if (KICK[i] === 'x') tone('sine', 135, 42, 0.2, 0.95, o)
    if (SNARE[i] === 'x') { hiss('highpass', 1500, 2600, 0.13, 0.42, o); tone('triangle', 215, 130, 0.09, 0.4, o) }
    if (heat > 0.15 && HAT[i] === 'x') hiss('highpass', 7500, 9000, i % 4 === 2 ? 0.08 : 0.03, 0.17, o)
    if (heat > 0.5 && COW[i] === 'x') { tone('square', 562, 556, 0.07, 0.055, o); tone('square', 845, 838, 0.07, 0.045, o) }
    if (BASS[i]) { const f = hz(BASS[i] - 12); tone('sawtooth', f, f, 0.19, 0.24, o); tone('sine', f, f, 0.24, 0.6, o) }
    if (heat > 0.3 && STAB[i] && bar % 2 === (heat > 0.7 ? bar % 2 : 1)) for (const n of STAB[i]) tone('sawtooth', hz(n), hz(n) * 0.995, 0.2, 0.07, { ...o, attack: 0.012 })
    step++
    nextAt += 60 / BPM / 4
  }
}
