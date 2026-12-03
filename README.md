# Cliffside Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/picusoi466-bit/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/picusoi466-bit/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down 2D circuit racer on the **Tebing Biru Circuit**, a coastal cliff
road with a long start straight, two hairpins and a cliff-top straight above
the sea. Six cars race 3 laps; out-brake the pack, drift the hairpins, mind
the gravel, and take the chequered flag first.

**v2:** denser trackside dressing — start gantry, grandstands, flag poles,
floodlights and tyre stacks at the hairpins, sun and clouds, bushes and
rocks — plus headlight beams, brake lights, off-track dust, a last-lap
readout, countdown lights and finish-line confetti.

## How to play

Serve the game and open it in a desktop browser:

```
node serve.ts
# open http://localhost:8080
```

- **Arrows / WASD** — steer, accelerate, brake / reverse
- **Space** — handbrake drift (leaves skid marks)
- **Click a car** — focus the camera on it
- **R** — restart the race · **M** — mute

The race starts with a 3-2-1-GO countdown. The HUD shows the lap counter
(LAP 1/3), speed in km/h, race position (e.g. 3/6), race timer, best lap and
a live minimap of the track. Crossing the checkered line after 3 laps ends
the race with a results screen and full standings.

## What is in the game

- A memorable circuit shape: start straight, sweeping right-hander,
  top-right hairpin, cliff-top straight, left hairpin — recognisable from a
  single screenshot.
- 5 AI opponents, each with its own colour, silhouette (dart / wing / box)
  and pace, with gentle rubber-banding so the field stays close all race.
- Arcade physics: acceleration, braking, speed-sensitive steering, drift
  with lateral slide and skid marks, off-track slowdown on grass and gravel.
- Feel: countdown start, speed lines at full throttle, camera that follows
  the focused car, synthesized WebAudio engine hum, skid hiss and lap blips
  (no audio files).
- Deterministic screenshot modes: `?shot=start`, `?shot=play`,
  `?shot=drift` and `?shot=finish` (plus `&seed=N`) stage fixed race states
  for reproducible screenshots.

## Layout

```
main.ts                  hands game/ + screenshots/ in (builds dossier.json)
serve.ts                 static server for local play-testing
vendor/makefun-game.ts   kit library, unchanged
game/
  index.html             the page; loads src/main.js as a module
  src/
    config.js            tunables: track, cars, physics, controls
    track.js             circuit spline, laps, progress, off-track checks
    car.js               car state and the three car silhouettes
    physics.js           driving physics: accel, steering, drift, skid marks
    opponents.js         AI drivers, rubber-banding, standings
    input.js             keyboard + mouse input
    audio.js             synthesized WebAudio engine / skid / blips
    render.js            scenery, track, cars, speed lines, camera
    hud.js               lap, speed, position, timer, minimap, results
    shots.js             deterministic ?shot= staging for screenshots
    main.js              race state machine, fixed-step loop, entry point
screenshots/            4 real renders of the game's own code
```

No libraries, no network requests, no build step: pure canvas 2D and the
standard library. License: MIT.
