# VOIDBLOOM

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/contact-nathanealphi/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/contact-nathanealphi/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

A neon twin-stick arena arcade game. You are a mechanical flower-drone
guarding a cosmic garden; geometric void pests pour in wave after wave, and
every fifth wave brings **THE HOLLOW MOTHER**, a spiked boss that weaves
spiral bullet curtains. Chain kills to raise the combo multiplier, grab
powerups (spread shot, shield, void bomb, extra life), and dash through
danger — three lives, escalating waves, one score to beat.

Built for the make.fun [best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No build step, no network requests, no assets — every sprite
is canvas geometry and every sound is synthesized with WebAudio.

| Input | Action |
| --- | --- |
| WASD / arrow keys | move |
| Mouse | aim |
| Click / Space | fire |
| Shift | dash (briefly untouchable) |
| P | pause |
| R | restart after game over |
| M | mute |

## The pests

- **Chaser** — a magenta triangle that hunts you down.
- **Splitter** — an orange hexagon that bursts into three minis.
- **Weaver** — a violet diamond that zigzags in.
- **Shooter** — a red square that keeps its distance and fires aimed shots.
- **THE HOLLOW MOTHER** — the wave-5 boss: spiral curtains, aimed volleys,
  and a steady trickle of minions.

Scoring pays for risk: kills inside a 3-second window grow a combo
multiplier up to x8, and every wave cleared pays a bonus.

## Source layout

```
game/index.html        page shell (canvas + module entry)
game/src/config.js     tuning constants and palette
game/src/random.js     seeded RNG (mulberry32) and math helpers
game/src/input.js      keyboard/mouse folded into one control object
game/src/audio.js      WebAudio synth sound bank (no audio files)
game/src/entities.js   factories for player, pests, bullets, powerups
game/src/particles.js  particle pool, shockwave rings, floating score text
game/src/waves.js      wave compositions and the spawn director
game/src/world.js      game state, fixed-step update, collisions, scoring
game/src/render.js     starfield garden, sprites, screen shake
game/src/hud.js        score/lives/wave HUD, banners, title & game-over
game/src/shots.js      staged deterministic screenshot scenes (?shot=)
game/src/main.js       boot, state keys, the 60 Hz loop
main.ts                hand-in program: copies game/ + screenshots/, writes dossier.json
tools/shots.mjs        headless-Chromium screenshot capture + play smoke test
```

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

writes `out/game/`, `out/screenshots/` and `out/dossier.json`.

Screenshots are real renders of the game's own staged scenes:

```sh
node tools/shots.mjs
```

## License

MIT — see [LICENSE](LICENSE).
