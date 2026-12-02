# APEX RUSH — Top-Down Arcade Racer

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/dracximer-sys/racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/dracximer-sys/racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![license MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![offline](https://img.shields.io/badge/offline-static%20files-blue)](game/index.html)

A complete, original top-down arcade racer in a desktop browser —
no network, no build step, every pixel drawn in code, every sound
synthesized with WebAudio. Race 3 laps against VEX, NOVA and ORBIT
on a twisty club circuit: mind the oil slicks, dodge the tire
stacks, ride the boost pads, and thread the gap for near-miss
points. Win the race, beat the 36-second par, and take the points.

## How to play

Serve it locally and open it in a desktop browser:

```sh
node serve.ts   # then open http://localhost:8080
```

| Key | Action |
| --- | --- |
| **↑ / W** | Accelerate |
| **↓ / S** | Brake / reverse |
| **← → / A D** | Steer |
| **Enter** | Start · **P** — pause · **R** — restart · **M** — sound on/off |

- **Race**: 3 laps, 4 cars. Your lap only counts after all three
  checkpoints in order — cutting the infield gains nothing.
- **Rivals**: three AI drivers chase the racing line, lift for
  slower cars, and get faster every lap, with a gentle rubber
  band so the race stays close.
- **Hazards**: oil slicks make you slide, tire stacks bounce you
  off at half speed, boost pads fire you to 430 px/s.
- **Score**: overtakes +25, near misses +50, win bonus up to
  1000, plus 20 points per second under the 36 s par time.
- **HUD**: position, lap, race time, best lap, speed, live score,
  and a minimap with every car on it. Wrong-way warning included.

## How it works

`game/src/` is one job per file: `config.js` (tuning, circuit
layout, rivals, hazards), `rng.js` (seeded mulberry32), `track.js`
(Catmull-Rom loop sampled into a lookup table: nearest sample,
progress, racing line), `game.js` (the engine: physics, AI,
collisions, laps, checkpoints, scoring — pure logic, no DOM),
`render.js` (canvas art: grass, asphalt, kerbs, cars, particles),
`audio.js` (WebAudio synth: engine hum, beeps, crashes, chimes),
`hud.js` (HUD, minimap, menu / pause / results screens),
`main.js` (fixed-step 60 Hz loop, input, `?shot=` demo modes,
`?bench=1` throughput probe).

Determinism: the loop is fixed-step, the RNG is seeded (default
seed 7), and nothing in the simulation reads the clock,
`Math.random`, or the network — so the same seed always plays the
same race. Verified with the headless smoke test (see
BUILD-LOG.md): a scripted autopilot playthrough finishes 3 laps,
and two identical runs produce identical output bytes.

## Screenshots

See [SHOTS.md](SHOTS.md). Four real renders of the game running in
headless Chrome at 1280×720, each from a seeded `?shot=` URL.
