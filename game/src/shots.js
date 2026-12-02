// Cliffside Grand Prix — deterministic screenshot shots.
// ?shot=start | play | finish | drift (with &seed=) stages the race into a
// fixed, reproducible state so screenshots are real renders of the game code
// and identical every time they are taken.

import { GAME_CONFIG } from './config.js';
import { createCar, resetCarToGrid } from './car.js';
import { stepCarPhysics } from './physics.js';
import { driveOpponent } from './opponents.js';
import { trackPointAt } from './track.js';

/** Tiny seeded RNG (mulberry32) so shot staging never varies. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simulate the race forward with the player on autopilot (the same steering
 * the AI uses) for `steps` fixed steps. Deterministic: same seed, same frame.
 */
export function simulateRace(state, steps, dt) {
  for (let i = 0; i < steps; i++) {
    stepRace(state, dt, true);
  }
}

/** One fixed race step shared by the live loop and the shot simulator. */
export function stepRace(state, dt, autopilot) {
  const player = state.cars[0];
  if (state.phase === 'racing' || state.phase === 'countdown') {
    // Player input: autopilot in shot mode, keyboard in live play.
    let input;
    if (autopilot) {
      input = driveOpponent(player, state.track, player.progress, dt);
      input.throttle = 1;
    } else {
      input = state.driveInput;
    }
    stepCarPhysics(player, input, state.track, dt);
    for (let i = 1; i < state.cars.length; i++) {
      const ai = state.cars[i];
      if (ai.finished) continue;
      const aiInput = driveOpponent(ai, state.track, player.progress, dt);
      stepCarPhysics(ai, aiInput, state.track, dt);
    }
    state.raceTime += dt;
    recordLapTimes(state);
    checkFinishers(state);
  }
}

function recordLapTimes(state) {
  for (const car of state.cars) {
    if (car.lap === 0) continue; // Has not crossed the start line yet.
    if (car.timingLap === 0) {
      // First crossing: lap 1 starts now.
      car.timingLap = 1;
      car.lapStartTime = state.raceTime;
      continue;
    }
    if (car.lap > car.timingLap) {
      // Crossed again: the lap just run is complete.
      const lapTime = state.raceTime - car.lapStartTime;
      car.lapTimes.push(lapTime);
      car.lastLapTime = lapTime;
      if (car.bestLapTime == null || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
      car.lapStartTime = state.raceTime;
      car.timingLap = car.lap;
      if (car === state.cars[0]) {
        state.audio.blip(880, 0.18, 'sine');
        if (car.lap === GAME_CONFIG.lapsToWin && state.finalLapAt < 0) state.finalLapAt = state.raceTime;
      }
    }
  }
}

function checkFinishers(state) {
  for (const car of state.cars) {
    // lap counts start-line crossings: the first starts lap 1, so finishing
    // 3 laps takes a fourth crossing.
    if (!car.finished && car.lap > GAME_CONFIG.lapsToWin) {
      car.finished = true;
      car.finishTime = state.raceTime;
    }
  }
  const player = state.cars[0];
  if (player.finished && state.phase !== 'finished') {
    state.phase = 'finished';
    const ordered = [...state.cars].sort((a, b) => b.progress - a.progress);
    const pos = ordered.indexOf(player) + 1;
    state.resultsTitle = pos === 1 ? 'YOU WIN!' : 'RACE OVER';
    state.audio.blip(523, 0.25, 'triangle');
    setTimeout(() => state.audio.blip(784, 0.3, 'triangle'), 180);
  }
}

/**
 * Stage a shot. Returns the phase the game should render in.
 * `state` is the fresh race state; this mutates cars and timers only.
 */
export function applyShot(state, shotName, seed) {
  const rng = seededRandom(seed || 1);
  const track = state.track;
  // Give each AI a slightly different lane offset for a natural grid.
  state.cars.forEach((car, i) => {
    car.laneOffset = (rng() - 0.5) * 90;
  });

  if (shotName === 'start') {
    state.phase = 'countdown';
    state.countdownValue = 3;
    state.countdownTimer = 0.6;
    state.raceTime = 0;
    return;
  }

  if (shotName === 'play') {
    // Race into lap 2: simulate until the player is a third of the way
    // through lap 2 (or 120 s, whichever comes first), then freeze mid-race.
    state.phase = 'racing';
    state.countdownValue = 0;
    let steps = 0;
    while (steps < 120 * 60) {
      stepRace(state, 1 / 60, true);
      steps++;
      const p = state.cars[0];
      if (p.lap === 2 && p.progress - 2 * track.count > track.count * 0.3) break;
    }
    // Show the player mid-drift on the next corner.
    const player = state.cars[0];
    player.drifting = true;
    return;
  }

  if (shotName === 'drift') {
    // Place the field on the top-right hairpin with fresh skid marks.
    state.phase = 'racing';
    const hairpinIndex = Math.floor(track.count * 0.42);
    state.cars.forEach((car, i) => {
      const idx = hairpinIndex - 40 - i * 26;
      const p = trackPointAt(track, idx);
      const h = track.headings[(idx + track.count) % track.count];
      const nx = -Math.sin(h);
      const ny = Math.cos(h);
      car.x = p.x + nx * ((i % 3) - 1) * 30;
      car.y = p.y + ny * ((i % 3) - 1) * 30;
      car.heading = h + 0.25;
      car.speed = 430 + i * 12;
      car.slide = 150;
      car.drifting = i === 0;
      car.nearestIndex = (idx + track.count) % track.count;
      car.lap = 2;
      car.progress = 2 * track.count + car.nearestIndex;
      // A trail of skid marks behind each car.
      for (let s = 0; s < 26; s++) {
        const bx = car.x - Math.cos(car.heading) * (20 + s * 7);
        const by = car.y - Math.sin(car.heading) * (20 + s * 7);
        car.skidTrail.push({
          x1: bx, y1: by - 9, x2: bx + 6, y2: by - 9,
          x3: bx, y3: by + 9, x4: bx + 6, y4: by + 9,
        });
      }
    });
    state.cars[0].lapStartTime = 0;
    state.raceTime = 74.3;
    state.cars[0].bestLapTime = 36.8;
    return;
  }

  // 'finish' (default): player crosses the line first, results on screen.
  state.phase = 'racing';
  simulateRace(state, 55 * 60, 1 / 60);
  const player = state.cars[0];
  // Stage the finish: player just past the line having completed 3 laps.
  player.lap = GAME_CONFIG.lapsToWin + 1;
  player.finished = true;
  player.finishTime = 128.4;
  player.bestLapTime = 38.2;
  player.lapTimes = [41.1, 39.6, 38.2];
  state.raceTime = 128.4;
  const start = track.centre[track.startIndex];
  const h = track.headings[track.startIndex];
  player.x = start.x + Math.cos(h) * 60;
  player.y = start.y + Math.sin(h) * 60;
  player.heading = h;
  player.speed = 380;
  player.nearestIndex = 12;
  player.progress = (GAME_CONFIG.lapsToWin + 1) * track.count + 12;
  state.cars.forEach((car, i) => {
    if (i === 0) return;
    car.finished = true;
  });
  // Standings order is by progress: give finish times in that order so the
  // results screen never shows a faster time below a slower one.
  const ordered = [...state.cars].sort((a, b) => b.progress - a.progress);
  ordered.forEach((car, rank) => {
    if (car === player) return;
    car.finishTime = 128.4 + (rank + 1) * 1.6;
  });
  state.phase = 'finished';
  state.resultsTitle = 'YOU WIN!';
}
