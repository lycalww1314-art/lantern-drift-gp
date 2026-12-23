# lantern-drift-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lycalww1314-art/lantern-drift-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lycalww1314-art/lantern-drift-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Lantern Drift GP** — eight karts, three laps, one night-market crown. Race seven AI rivals around a lantern-lit market circuit: hold a drift to charge a boost, grab `?` boxes whose odds favour racers who are behind, and cut the dirt shortcut at the hairpin to cross the finish first.

## How to race

- **WASD / arrow keys** drive, **SHIFT + steer** drifts (release for a charged boost — hold longer for the pink max tier), **SPACE** fires your item, **T** resets a stranded kart to the track, **P** pauses, **M** mutes, **R** restarts. Mouse and touch work too: hold a side to steer, tap to use an item.
- **The start is a skill shot:** press the throttle just before lights-out for a rocket-start boost; hold it from the first light and the engine bogs down. Some rivals nail their start too.
- **Items** read before they hit: flame boost and triple flame for speed, a bubble shield that eats one hit, an ink slick dropped behind you, and a seeker lantern that homes on the kart ahead and spins it exactly once. The further back you run, the better the box treats you.
- **The track** rewards learning: a grandstand home straight, a lantern hairpin with a dirt **SHORTCUT** chord, a market chicane, a lakeside sweeper, and blue boost pads on the brave lines. Grass is slow; dirt is nearly as fast as asphalt but narrow.
- Live standings with gaps, a minimap with every kart, lap and best-lap timers, wrong-way warning, procedural engine/item/music audio, and a podium results screen with everyone's times.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step and no network requests: `game/` is plain static files (canvas + ES modules, no library). `node main.ts` with `MAKEFUN_OUTPUT_DIR=out` writes the entry dossier the way the grader reads it.

## Structure

- `game/src/config.js` — the eight racers, item odds by position, race rules
- `game/src/track.js` — the spline circuit, shortcut, pickups, scenery scatter
- `game/src/race.js` — kart physics, drift charging, AI rivals, items, laps, finish
- `game/src/render.js` — the night-market world, karts, lanterns, particles
- `game/src/hud.js` — position/lap badges, item slot, standings, minimap, menu, podium
- `game/src/audio.js` — synthesised engine, effects and festival loop
- `game/src/input.js` — keyboard, mouse and touch controls
- `game/src/shots.js` — deterministic screenshot staging (`?shot=grid|drift|final|finish`)
- `game/src/main.js` — fixed-step loop, camera, screen flow

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
