# slingshot-courier-space-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/museweilejing923/slingshot-courier-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/museweilejing923/slingshot-courier-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Slingshot Courier** — bend around planets, spend less fuel, deliver more.
A space exploration game about route choice: nine charted planets (plus one
hidden world), three ways to fly to each, and thirty days to prove you are
the best sample courier in the system.

## How to play

You fly a courier ship out of Home Station. Pick a planet on the star map,
choose how to get there, scan the surface for samples, and bring them home.
Samples are worth more the farther out you go — the near ring is cheap and
safe, the far ring pays triple but eats fuel and days. Every delivery at
Home Station sells your cargo for credits and refuels the ship.

## Routes

Every target offers three routes, and fuel versus time is the whole game:

- **DIRECT** — full fuel price, fastest. One day to the near and middle
  rings, two to the far ring.
- **SLINGSHOT** — bend around a planet on the way and let its gravity well
  throw you onward. Fuel is discounted by geometry (a closer assist planet
  means a deeper discount, up to −50%, more with engine tuning), at the cost
  of one extra day. The arc on the map shows the bend before you commit.
- **DRIFT** — coast on a long lazy arc for 45% of the direct fuel price,
  but spend two extra days and risk a drift event: solar wind, debris, or
  an anomaly signal that can reveal the hidden world.

## Discoveries

Scanning a planet reveals one of its three survey spots: samples for the
cargo hold, a hazard that costs fuel or a day, or a discovery that changes
your next move — a star chart fragment reveals the hidden golden world
Aurum, engine tuning deepens every slingshot discount, a storm forecast
makes direct routes 30% dearer while slingshots stay cheap, a cargo pod
widens the hold, and more. Every find lands in the discovery log and the
planet atlas.

## Win / Lose

- **Win:** complete 6 deliveries within 30 days and earn the Courier Master
  settlement, scored on credits, deliveries, discoveries and days to spare
  (grades S to D).
- **Lose:** run out of days, or strand yourself at a planet without enough
  fuel for the cheapest route home — rescue tugs haul you back.

## Controls

- Mouse: click a planet to plot a course, click a route card, click LAUNCH.
- Arrow keys: cycle the target planet. `1` / `2` / `3`: pick a route.
- `Enter`: launch. `Space`: scan. `R`: restart. `M`: mute.

## Run it

Hand-in build (writes `game/`, `screenshots/` and `dossier.json` to the
output directory):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

To just play, serve the `game/` folder with any static file server and open
it in a browser, for example:

```sh
cd game && python3 -m http.server 8151
# then open http://localhost:8151/
```

Add `?seed=7` for a reproducible run, or `?shot=cover` / `map` / `scan` /
`log` to view the four staged screenshot states.

Built for the make.fun bounty: https://make.fun/bounty/best-space-exploration-game-20261204-1200
