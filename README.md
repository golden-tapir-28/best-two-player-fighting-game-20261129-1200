# EMBER CLASH — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/golden-tapir-28/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/golden-tapir-28/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original two-player fighting game built for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200): **EMBER**, the Crimson Brawler, against **GALE**, the Storm Dancer, on a torch-lit stone platform at dusk. First to two rounds takes the crown. It runs entirely from static files in a desktop browser — no network, no build step.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). Press **Enter** to start.

| | Player 1 — EMBER | Player 2 — GALE |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (or hold away) | ↓ (or hold away) |
| Punch | F | K |
| Kick | G | L |
| Special (fireball, 50 meter) | H | M |

**Enter** starts and rematches; **P** pauses.

## The match-up

- **EMBER** hits harder (punch 7, kick 11) and walks slower (265). **GALE** is quicker on her feet (315), jumps higher, and her kicks reach 16 px further.
- Punch: 4 startup, 3 active, 8 recover, 84 range. Kick: 8 startup, 4 active, 13 recover, 112 range. Special: a fireball at 540 px/s for 14 damage, costing 50 meter.
- Blocking takes no damage. Meter builds on landing a hit (+8/+10), taking one (+5) and blocking (+3), up to 100.
- Hits freeze the action for a few frames (hitstop), shake the screen, throw sparks and floating damage numbers. A KO freezes the round, then the winner poses and the next round begins. 60-second rounds; higher HP takes a timed-out round; a drawn round is replayed. A double KO replays the round too, and a simultaneous exchange trades — neither side's attack is cancelled by the other's hit.
- Behind the title screen, two autopilots spar in attract mode.

## Screenshots

`1-start.jpg` — title over the attract spar. `2-play.jpg` — mid-fight, hit spark and damage number. `3-special.jpg` — a fireball mid-flight with its particle trail. `4-end.jpg` — EMBER WINS, GALE down. Each is a real render of this code, staged with `?shot=start|play|special|end&seed=…`.

## Layout

- `game/index.html` — the page; `game/src/main.js` — bootstrap and loop.
- `game/src/config.js` — tuning: fighters, frame data, round timing.
- `game/src/world.js` — the match state machine (rounds, timer, hitstop, projectiles).
- `game/src/fighter.js` — one fighter: movement, attacks, getting hit.
- `game/src/render.js` — the canvas arena, fighters, HUD and banners.
- `game/src/input.js` — the shared keyboard, two players on one board.
- `game/src/audio.js` — synthesized WebAudio effects and music, no files.
- `game/src/random.js` — the seeded RNG behind shots and simulations.
- `game/src/shots.js` — the four screenshot scenes.
- `main.ts` — the Node 22 entry program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.

## Verification

Headless Node simulations play full autopilot matches on several seeds (rounds, KO freezes and match-end transitions all fire; a timed-out round goes to the HP leader), and a random-input mirror puts the match-up at 6/12 for EMBER with the autopilot mirror at 8/12 — close to even. The game was play-tested live in a desktop browser with zero console exceptions, and `main.ts` was run twice against a temporary output directory with byte-identical results.

## License

MIT — see `LICENSE`.
