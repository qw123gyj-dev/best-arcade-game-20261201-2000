# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/qw123gyj-dev/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/qw123gyj-dev/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

## NEON VOIDRUNNER

An original neon arena arcade game. You are the last Voidrunner, flying a
lone ship through five collapsing zones of the Neon Core. Dodge, shoot,
graze bullets for bonus score, chain kills into a x8 combo, spend shards in
the Void Market between waves, and take down three bosses — each with its
own attack pattern and phases.

### How to play

- **WASD / Arrow keys** — fly
- **Mouse** — aim
- **Click / Space** — fire
- **Shift** — dash (brief invulnerability with the Phase Dash upgrade)
- **E** — nova bomb (clears the screen, limited stock)
- **1–8** — buy upgrades in the Void Market between waves
- **Enter** — start / restart, **P** — pause, **M** — mute music

### What is in the game

- **5 zones** — Ember Drift, Static Reef, Glass Storm, Hollow Choir, Neon Core, each with 3 waves and its own colour, enemy mix and scaling
- **3 bosses with phases** — VOID MAW (ring barrages), TWIN SERPENT (twin streams), NEON OVERLORD (spiral storms); each changes speed and pattern as its hull falls
- **5 enemy kinds** — Drifters that chase, Weavers that sine-dive, Spinners that shoot, Splitters that break in two, Mines that drift
- **16 upgrades** — fire rate, multishot, piercing, crit, hull, regen, magnet, thrust, dash, bombs, overdrive, aegis and more, sold in the between-wave shop for shards
- **12 relics** — rare drops from elite enemies and bosses (Void Heart, Mirror Shard, Thorn Ring, Hourglass, …), one of each per run
- **Scoring that pays for risk** — combo multiplier up to x8, graze bonus for brushing bullets, elite and boss bounties, wave and zone clear bonuses
- **A dense HUD, like a finished cabinet game** — score on top, ships and credits in the corner, zone and wave, kill and graze counts, boss health bar, combo meter, hull, dash, bombs, shards, and owned upgrade and relic strips
- **Game over with a cause of death** — the panel names what killed you and shows final score, best, zone, wave, kills, bosses down, grazes and accuracy
- **Synthesised sound** — every effect and the bass loop are made with the Web Audio API; no audio files, no network, no assets at all. Every sprite is drawn in code.

### Run it

Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

Or with Python:

```sh
python3 -m http.server --directory game 8080
```

No build step, no network requests. The screenshots in `screenshots/`
were taken from the game's own code in headless Chrome
(`?shot=title|play|boss|over` stages each scene deterministically).

### Layout

- `game/index.html` — the page
- `game/src/config.js` — zones, enemies, bosses, upgrades, relics
- `game/src/world.js` — simulation: waves, combat, shop, scoring
- `game/src/render.js` — all drawing and the HUD
- `game/src/entities.js` — entity factories
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound effects and music
- `game/src/random.js` — seeded RNG and helpers
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot and game loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

<sub>Entered on [make.fun](https://make.fun/?ref=z3g1zh14&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
