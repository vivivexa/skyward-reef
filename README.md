# SKYWARD REEF: a racing game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/vivivexa/skyward-reef/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/vivivexa/skyward-reef/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An isometric racing game on floating islands above a dawn cloud sea. Race 7 rivals over
3 laps on ribbon circuits carved into sky islands — drift through corners to charge your
boost, tuck into a rival's slipstream for a tow, and thread the rainbow checkpoint gates
to make each lap count. Drift off the ribbon and the cloud shoulder drags you down.

## Features

- **3 sky circuits** — Kite Reef (figure-eight knot with a bridge at the crossing),
  Storm Atoll (rain-slick ring with a chicane), Gilt Sky (golden mesa loop with a hairpin)
- **3 car classes** — Dart wedge, Kite wing, Barge twin-fan hover hull, each with its own
  speed / grip / boost balance and silhouette
- **8 racers** with curvature-aware AI that brakes for corners, hunts the racing line and
  keeps the pack close
- **Drift → boost, slipstream, off-road cloud drag, checkpoint gates, sector deltas**,
  start lights, pause, restart, results podium and a 3-track championship with points
- **Synthesised WebAudio** — engine, drift, boost, chimes; no audio files, no libraries,
  no network requests. Pure canvas, one file per job under `game/src/`

## Play

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server and open `game/index.html`.

**Controls:** Arrows / WASD drive · SPACE drift · SHIFT boost · P pause · R restart ·
mouse / touch buttons on screen.

## Build the entry dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

<sub>Entered on make.fun for the best-racing-game-20261202-2000 bounty.</sub>
