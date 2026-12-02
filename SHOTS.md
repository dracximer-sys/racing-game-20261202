# SHOTS — APEX RUSH

Four real renders of the game running in headless Chromium at
1280×720, each from a seeded `?shot=` URL (seed 7). No mock-ups:
every screenshot is the game itself, frozen on one frame.

| File | URL | Isi |
| --- | --- | --- |
| 1-menu.jpg | `?shot=menu&seed=7` | Title screen: APEX RUSH, how to play, controls, cars on the grid behind |
| 2-action.jpg | `?shot=action&seed=7` | Lap 2 mid-race after 16 s of autopilot: 2nd, score 250 (4 overtakes, 3 near misses), 158 km/h, all four cars on track |
| 3-overtake.jpg | `?shot=overtake&seed=7` | Staged closing pass, then simulated: player on boost at 201 km/h right behind VEX, "NEAR MISS +50" popup live, NOVA and ORBIT just ahead, score 175 |
| 4-results.jpg | `?shot=results&seed=7` | Results through the real finish path: YOU WIN, race time 0:34.050, score 1265 (finish 1000 + time 40 + overtakes 125 + near miss 100) |

All four are 1280×720 JPEGs, each ≤ 256 KiB (74 / 74 / 76 / 60 KiB).
Live keyboard play was verified separately in the same run
(Enter → countdown → drive, pause/resume, no JS errors); see
BUILD-LOG.md.
