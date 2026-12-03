// Cliffside Grand Prix — game entry point and race state machine.
// Owns the canvas, the race phases (title → countdown → racing → finished),
// the fixed-step loop, and the deterministic shot modes used for screenshots.

import { GAME_CONFIG, RACER_DEFS } from './config.js';
import { buildTrack } from './track.js';
import { createCar, resetCarToGrid } from './car.js';
import { stepCarPhysics, speedKmh } from './physics.js';
import { driveOpponent } from './opponents.js';
import { createInput, readDriveInput } from './input.js';
import { createAudioEngine } from './audio.js';
import { drawScene, createCamera } from './render.js';
import { drawHud } from './hud.js';
import { applyShot, stepRace } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const track = buildTrack();
const input = createInput(canvas);
const audio = createAudioEngine();
const camera = createCamera();

/** Build a fresh race state: cars on the grid, timers at zero. */
function createRaceState() {
  const cars = RACER_DEFS.map((def, i) => createCar(def, i, track));
  return {
    track,
    cars,
    camera,
    audio,
    phase: 'title',
    countdownValue: 3,
    countdownTimer: 0,
    raceTime: 0,
    finalLapAt: -10,
    finalLapAnnounced: false,
    focusCar: 0,
    resultsTitle: '',
    driveInput: { throttle: 0, brake: 0, steer: 0, drift: false },
    shotMode: null,
    autopilot: false,
  };
}

let state = createRaceState();

// Debug handle for local play-testing only: lets a test script read the
// race phase and the player's lap without touching the canvas, and lets it
// switch on the AI autopilot for a full end-to-end drive.
window.__cliffside = {
  getState: () => ({
    phase: state.phase,
    lap: state.cars[0].lap,
    raceTime: state.raceTime,
    speed: state.cars[0].speed,
  }),
  setAutopilot: (v) => { state.autopilot = !!v; },
};

/** Restart the race from the grid. */
function restartRace() {
  state.cars.forEach((car, i) => resetCarToGrid(car, i, track));
  state.phase = 'countdown';
  state.countdownValue = 3;
  state.countdownTimer = 0;
  state.raceTime = 0;
  state.finalLapAt = -10;
  state.finalLapAnnounced = false;
  state.resultsTitle = '';
  state.focusCar = 0;
}

/** Countdown tick: 3, 2, 1, GO — one second per number, then racing. */
function stepCountdown(dt) {
  state.countdownTimer += dt;
  const shown = 3 - Math.floor(state.countdownTimer);
  if (shown !== state.countdownValue) {
    state.countdownValue = shown;
    audio.blip(shown <= 0 ? 1046 : 660, 0.16, 'square');
  }
  if (state.countdownTimer >= 3) {
    state.phase = 'racing';
    state.countdownValue = 0;
    state.cars.forEach((car) => {
      car.lapStartTime = 0;
    });
  }
}

/** Focus the camera on the car under the last click, if any. */
function handleClickFocus() {
  if (!input.clicked) return;
  input.clicked = false;
  // Convert the click from screen space back into world space.
  const wx = camera.x + (input.clickX - canvas.width / 2) / camera.zoom;
  const wy = camera.y + (input.clickY - canvas.height / 2) / camera.zoom;
  let best = -1;
  let bestDist = 70 * 70;
  state.cars.forEach((car, i) => {
    const dx = car.x - wx;
    const dy = car.y - wy;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  if (best >= 0) state.focusCar = best;
}

/** One fixed step of the live game. */
function stepGame(dt) {
  audio.ensureStarted();
  if (input.mutePressed) {
    input.mutePressed = false;
    audio.setMuted(!audio.muted);
  }
  if (input.restartPressed) {
    input.restartPressed = false;
    restartRace();
    return;
  }
  handleClickFocus();

  if (state.phase === 'title') {
    if (input.anyKeyPressed) {
      input.anyKeyPressed = false;
      state.phase = 'countdown';
      state.countdownTimer = 0;
      state.countdownValue = 3;
      audio.blip(660, 0.16, 'square');
    }
    return;
  }
  if (state.phase === 'countdown') {
    stepCountdown(dt);
    // Cars hold still on the grid during the countdown.
    return;
  }
  if (state.phase === 'racing' || state.phase === 'finished') {
    state.driveInput = readDriveInput(input);
    if (state.phase === 'racing') {
      stepRace(state, dt, state.autopilot);
    } else {
      // Finished: the field keeps rolling behind the winner.
      for (let i = 1; i < state.cars.length; i++) {
        const ai = state.cars[i];
        if (ai.finished) continue;
        stepCarPhysics(ai, driveOpponent(ai, track, state.cars[0].progress, dt), track, dt);
      }
    }
    audio.update(speedKmh(state.cars[0]), state.cars[0].drifting, state.phase === 'racing');
  }
}

/** Draw the title screen over the staged grid. */
function drawTitle() {
  drawScene(ctx, canvas, state);
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('CLIFFSIDE', W / 2, H / 2 - 110);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GRAND PRIX', W / 2, H / 2 - 36);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('TEBING BIRU CIRCUIT  ·  3 LAPS  ·  6 RACERS', W / 2, H / 2 + 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Out-brake the pack on the cliff road. Drift the hairpins,', W / 2, H / 2 + 62);
  ctx.fillText('mind the gravel, and take the chequered flag first.', W / 2, H / 2 + 90);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press any key or click to start', W / 2, H / 2 + 150);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '16px sans-serif';
  ctx.fillText('ARROWS / WASD — drive    SPACE — drift    R — restart    M — mute', W / 2, H / 2 + 186);
}

/** One frame: step the simulation, then draw once. */
function frame() {
  if (state.shotMode) {
    // Frozen, deterministic frame for screenshots.
    drawScene(ctx, canvas, state);
    drawHud(ctx, canvas, state);
    return;
  }
  stepGame(1 / 60);
  if (state.phase === 'title') drawTitle();
  else {
    drawScene(ctx, canvas, state);
    drawHud(ctx, canvas, state);
  }
}

// --- Shot modes: ?shot=start|play|finish|drift&seed=N stages a frozen frame.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '1');
  state.shotMode = shot;
  applyShot(state, shot, seed);
  state.focusCar = 0;
  // Render once immediately so the first paint is the staged frame.
  drawScene(ctx, canvas, state);
  drawHud(ctx, canvas, state);
}

// Fixed-step loop with an accumulator so physics never depends on frame
// rate: step up to 5 times per animation frame, then draw once.
let last = performance.now();
let accumulator = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += dt;
  const step = 1 / 60;
  let steps = 0;
  while (accumulator >= step && steps < 5) {
    if (!state.shotMode) stepGame(step);
    accumulator -= step;
    steps++;
  }
  if (state.shotMode) {
    drawScene(ctx, canvas, state);
    drawHud(ctx, canvas, state);
  } else if (state.phase === 'title') {
    drawTitle();
  } else {
    drawScene(ctx, canvas, state);
    drawHud(ctx, canvas, state);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
