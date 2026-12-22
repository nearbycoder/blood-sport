// The canvas mat, painted once in 2D and handed to the renderer as a texture.
export async function paintMat() {
  await Promise.all([document.fonts.load('400 200px "League Gothic"'), document.fonts.load('700 30px "Zilla Slab"')])
  const W = 2560, H = 1440, S = 2
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const g = c.getContext('2d')
  g.fillStyle = '#e6d7b8'; g.fillRect(0, 0, W, H)
  // Woven canvas.
  const tile = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), t = tile.getContext('2d')
  t.fillStyle = 'rgba(88,58,30,.10)'; t.fillRect(0, 0, 4, 4); t.fillRect(4, 4, 4, 4)
  t.fillStyle = 'rgba(255,255,255,.16)'; t.fillRect(4, 0, 4, 1); t.fillRect(0, 4, 1, 4)
  g.fillStyle = g.createPattern(tile, 'repeat'); g.fillRect(0, 0, W, H)
  // Scuffs from other people's fights.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 240; i++) {
    g.strokeStyle = `rgba(70,45,30,${0.02 + rnd() * 0.05})`; g.lineWidth = 2 + rnd() * 9
    const x = rnd() * W, y = rnd() * H, a = rnd() * 6.3, r = 20 + rnd() * 120
    g.beginPath(); g.arc(x, y, r, a, a + 0.3 + rnd() * 0.9); g.stroke()
  }
  g.scale(S, S)
  const red = '#a8161f', ink = '#2a1a16', blue = '#1f3f78'
  // Corners: red, blue, and two neutral.
  const corner = (x, y, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 118, 0, 7); g.fill() }
  g.globalAlpha = 0.86
  corner(40, 40, red); corner(1240, 680, blue)
  g.globalAlpha = 0.22; corner(1240, 40, ink); corner(40, 680, ink)
  g.globalAlpha = 0.9
  g.strokeStyle = red; g.lineWidth = 5; g.strokeRect(74, 74, 1132, 572)
  g.lineWidth = 1.5; g.strokeRect(82, 82, 1116, 556)
  // Centre mark.
  g.translate(640, 360)
  g.fillStyle = red; g.beginPath(); g.arc(0, 0, 176, 0, 7); g.fill()
  g.strokeStyle = '#e6d7b8'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 166, 0, 7); g.stroke()
  g.fillStyle = '#e6d7b8'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  g.font = '400 150px "League Gothic"'; g.fillText('BLOOD', 0, 0); g.fillText('SPORT', 0, 122)
  // Lettering around the circle.
  const ring = (text, r, from, flip) => {
    g.font = '700 17px "Zilla Slab"'
    const step = 17.5 / r
    ;[...text].forEach((ch, i) => { g.save(); const a = from + (i - (text.length - 1) / 2) * step * (flip ? -1 : 1); g.rotate(a); g.translate(0, flip ? r : -r); g.fillText(ch, 0, 5); g.restore() })
  }
  g.fillStyle = ink
  ring('FIFTEEN ROUNDS ★ NO TOWELS', 196, 0, false); ring('ALL FLUIDS LEGAL', 196, 0, true)
  // House name down both sides.
  g.fillStyle = ink; g.globalAlpha = 0.5; g.font = '400 58px "League Gothic"'
  g.save(); g.translate(-470, 0); g.rotate(-Math.PI / 2); g.fillText('HEMO GARDEN', 0, 20); g.restore()
  g.save(); g.translate(470, 0); g.rotate(Math.PI / 2); g.fillText('HEMO GARDEN', 0, 20); g.restore()
  return c
}
