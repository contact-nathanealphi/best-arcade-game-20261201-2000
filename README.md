# VOIDBLOOM

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/contact-nathanealphi/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/contact-nathanealphi/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

A neon twin-stick arena game about a flower-drone defending a cosmic
garden. Geometric pests swarm in waves; every fifth wave **THE HOLLOW
MOTHER** blooms - a spiked boss with radial petal bursts, summoned
children and, once hurt past half, a rotating spiral curtain.

The scoring pays for nerve: kills at close range count double, and
grazing an enemy bullet feeds the combo meter, so the safest line is
never the richest one. Chain kills to raise the multiplier, snatch the
powerup chips a kill drops, and dash through the gaps.

Built for the make.fun [best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

## How to play

Open `game/index.html` in a desktop browser, or serve the `game/`
folder with any static file server. There is no build step and the
game makes no network requests: every sprite is canvas geometry and
every sound is synthesized with WebAudio.

- **WASD / arrow keys** - fly
- **Mouse** - aim
- **Hold mouse button or Space** - fire
- **Shift, E or right mouse button** - dash (briefly untouchable)
- **P / Esc** - pause, **M** - mute, **R** - instant restart after game over

## The waves

- **Drifter** (100) - chases you down.
- **Weaver** (150) - sways on a sine path; lead your shots.
- **Splitter** (250) - bursts into two fast mites when killed.
- **Lancer** (300) - flashes, then dashes in a straight line.
- **THE HOLLOW MOTHER** (5000) - the wave-5, 10, 15... boss.

Powerup chips: **S** spread shot, **R** rapid fire, **A** aegis shield
(blocks one hit), **+** extra life. You start with three hulls; a hit
costs one and resets the combo, and the game ends at zero - the final
score, wave reached and best combo are shown on the game-over screen.

## Layout

- `game/` - the static game: `index.html`, `style.css`, and one-job
  modules under `game/src/` (input, audio, enemies, boss, waves, HUD,
  renderer, session rules, staged screenshot scenes).
- `main.ts` - hands the entry in: copies `game/` and `screenshots/`
  to the output and writes `dossier.json` with `buildDossier` from
  `vendor/makefun-game.ts`.
- `tools/shots.mjs` - renders the four entry screenshots from the
  game's own staged scenes (`?scene=cover|boss|start|gameover`).

Run the hand-in locally with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
