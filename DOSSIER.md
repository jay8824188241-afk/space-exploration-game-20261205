# Starfall Cartographer — dossier

## Overview

You are the cartographer aboard the survey ship *Meridian*, dropped into a
sector no chart has ever covered. Fifteen planets and a handful of anomalies
wait across a 5600×5600 star map. Chart **10 sites** — fly close, hold a
scan, log what you find — before your fuel runs dry or your hull gives out.
Every seed generates a different sector; `?seed=N` charts a reproducible one.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Aim the ship's nose |
| Hold mouse / Space | Main engine (thrust toward the nose) |
| WASD / arrow keys | Strafe thrusters |
| Shift (with thrust) | Boost — faster, much thirstier |
| E (hold, in range) | Scan the nearest uncharted site |
| M | Sector chart overlay (route planning) |
| H | Help / title screen |
| P / Esc | Pause |
| R (on end / pause screens) | Survey a new sector |
| Enter / click | Launch from the title screen |

## Systems

- **Flight**: Newtonian drift with visible thrust, engine trail and boost
  flame. The nose follows the mouse; strafing lets you brake and sidestep.
- **Fuel**: burns under thrust (boost burns ~2.6× cruise), trickles at idle,
  and powers the scanner. At zero fuel away from a depot, the survey ends.
- **Hull**: drained by asteroid fields (which also drag your ship) and
  radiation zones. At zero hull, the ship is lost.
- **Scanning**: inside 260 units of an uncharted site, hold E for 2.4 s
  while staying in range; drift past 330 and the scan resets. The beam,
  progress ring and ping pitch all answer as the scan closes.
- **Discoveries**: each site pays data scaled by distance from home, writes
  a journal line into the discovery log, and may hide a fuel cache or hull
  patch. Anomalies pay the most.
- **Depots**: three anchorages (green +) refill fuel and hull slowly enough
  that you plan around them rather than camp them.
- **Hazards as decisions**: radiation zones tax hull but pay 1.6× scan data;
  asteroid fields are shortcuts that bite. The far edge of the sector pays
  best — if your route home still closes.
- **Navigation**: a dashed course line and edge arrows point at the nearest
  uncharted site (and at a depot when fuel or hull runs low); the sector
  minimap and the full M-chart show every planet, anomaly, depot and hazard.
- **Win / lose**: chart 10 sites to win; final score is data + remaining
  hull + remaining fuel + a time bonus. Lose by hull breach or dry tanks.

## Screenshot guide

1. **1-cover.jpg** — mid-survey: the Meridian on a dashed course line toward
   the ringed giant Yaraath, an ice world astern, fuel/hull gauges at
   62/84, five finds in the discovery log, sector minimap bottom-right.
2. **2-scan.jpg** — the scan moment: beam locked on the crystal world Nixek
   inside an asteroid field under a radiation warning, scan ring at 68%.
3. **3-chart.jpg** — the sector chart (M): all 20 sites, charted ones ticked
   green, depots and hazard washes marked — the route-planning view.
4. **4-end.jpg** — victory: "SECTOR CHARTED", the survey report (10/10
   sites, 834 data, final score 948) over the living map and full log.

## Structure

- `game/src/config.js` — every tuning number (fuel, scan, hazards, score)
- `game/src/world.js` — seeded sector generation: planets, anomalies, depots, hazards, starfield
- `game/src/ship.js` — flight model (pure, node-testable)
- `game/src/systems.js` — scanning, depots, hazards, log, win/lose (pure, node-testable)
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — canvas rendering: world, ship, HUD, log, minimap, overlays
- `game/src/audio.js` — WebAudio synth (engine, scan pings, discovery chord)
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=…&seed=7`)
- `game/src/main.js` — game loop and mode machine
- `test.mjs` — headless rules test, including an autopilot that wins a survey

Run `node test.mjs` for the rules test, `node serve.ts` to play locally.
