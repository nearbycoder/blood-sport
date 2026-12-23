<img src="web/icon.svg" width="72" height="72" alt="">

# Blood Sport

A boxing match fought with liquid. You are a heart with a hose, and everything wet is a real fluid simulation.

**[Play it](https://nearbycoder.github.io/blood-sport/play/)** or [read about it](https://nearbycoder.github.io/blood-sport/). Free, in the browser, with keyboard and mouse, touch or a gamepad.

![A round in progress](web/img/fight.jpg)

- Fifteen rounds, three main events, then a title defence that goes on until you don't.
- 23 upgrades that change the liquid: fire, frost, acid, lightning, whirlpools, geysers, extra streams.
- Five fighters and permanent training, paid for in teeth.
- An open gym with every liquid and every move, and nobody hitting back.

## Controls

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Move | `W A S D` | Left stick | Left thumb |
| Aim and spray | Hold the mouse button | Right stick | Right thumb |
| Dash | `Space` | A | Button |
| Body blow | `E` or right-click | X | Button |
| Blood rush | `Q` | Y | Button |
| Pause | `Esc` | Start | Button |
| Menus | Mouse | Left stick or d-pad, A to choose, B to go back | Tap |

Stop spraying and stand in blood to refill. In the open gym the d-pad reaches into the panel, and walking away lets go of it.

## How it works

The engine is written in [Blood](https://github.com/anomalyco/blood) and compiles to one 99 KB WebAssembly file with no imports. It has no allocator traffic while running: the page allocates one `World` and one `Fluid` and lends them to every call.

Each tick, 60 times a second:

1. `foes`, `bosses`, `fighter` and `flight` push, pour and burst into the grid, and feel it push back.
2. `fluid.blood` solves a 320 × 180 incompressible flow: vorticity, divergence with sources, 26 Jacobi sweeps, projection, advection. The kernels use `f32x4` SIMD.
3. Four liquids (blood, acid, frost, fire) are carried across a 640 × 360 grid.
4. WebGL 2 draws the liquid field with Beer-Lambert absorption, soaks it into the canvas for good, and adds signed-distance sprites, bloom and film grade.

A tick takes about 2 ms on an Apple silicon laptop.

| Path | What is in it |
|---|---|
| `engine/` | The solver and the whole game, in Blood |
| `web/js/engine.js` | Thin wrapper over the wasm exports |
| `web/js/renderer.js`, `shaders.js` | WebGL 2 |
| `web/js/game.js`, `screens.js` | The loop and the menus around it |
| `web/js/input.js`, `hand.js` | Keyboard, mouse, touch and gamepad, and the glove that works the menus |
| `web/js/tanks.js`, `emblems.js` | Vessels on the menus, filled with the game's own liquid |
| `web/js/gauges.js` | The scoreboard: heart, pressure bottle, flasks |
| `web/js/flood.js`, `boot.js` | Blood that covers the screen, and the loader that fills with it |
| `web/js/audio.js` | Every sound and the music, synthesised |
| `web/js/hero.js` | The liquid title on the front page |
| `tests/` | Whole-engine tests against the shipped wasm |
| `scripts/spar.mjs` | Bots that play full bouts, for balance and speed |

## Build

There is no bundler and nothing to install from npm. To play locally, serve `web/` with any static server. The wasm is checked in.

To rebuild the engine you need [Blood 0.0.19](https://github.com/anomalyco/blood#install) and `wasm-ld` (`brew install lld`). On Linux, install Clang 19 or newer with it: `apt install clang-20 lld-20`.

```sh
scripts/build.sh            # check, test and build web/wasm/bloodsport.wasm
node --test tests/*.test.mjs # test the built engine
node scripts/spar.mjs 6     # six bot bouts
```

Pushing to `main` does all of that and deploys `web/` to GitHub Pages.

## Licence

Code is [MIT](LICENSE). League Gothic and Zilla Slab are under the SIL Open Font License; see `web/fonts/`.

Created in [T3 Code](https://t3.codes).
