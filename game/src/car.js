// Cliffside Grand Prix — car state and car drawing.
// A car is a small state object; this module creates it and draws it in one
// of three silhouettes so the six racers are told apart at a glance.

import { GAME_CONFIG } from './config.js';
import { wrapIndex } from './track.js';

/** Create a fresh car for a racer definition, placed on the grid. */
export function createCar(def, gridSlot, track) {
  // Grid: two columns, staggered rows BEHIND the start line along the
  // centreline itself, so every car starts on the asphalt even where the
  // road curves away from the start straight.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const gridIndex = wrapIndex(track, track.startIndex - (10 + row * 12));
  const p = track.centre[gridIndex];
  const heading = track.headings[gridIndex];
  const side = col === 0 ? -42 : 42;
  const nx = -Math.sin(heading);
  const ny = Math.cos(heading);
  return {
    def,
    name: def.name,
    color: def.color,
    dark: def.dark,
    style: def.style,
    topSpeed: def.topSpeed,
    skill: def.skill,
    x: p.x + nx * side,
    y: p.y + ny * side,
    heading,
    speed: 0,
    // Lateral slide velocity, for drift feel.
    slide: 0,
    drifting: false,
    braking: false,
    offTrack: false,
    dust: [],
    lap: 0,
    nearestIndex: gridIndex,
    progress: gridIndex - track.count,
    finished: false,
    finishTime: null,
    lapStartTime: 0,
    timingLap: 0,
    lastLapTime: null,
    bestLapTime: null,
    lapTimes: [],
    skidTrail: [],
    // AI only: lateral offset from the centreline it aims for.
    laneOffset: (gridSlot % 3 - 1) * 34,
    targetSpeed: 0,
  };
}

/** Reset a car to the grid for a restart. */
export function resetCarToGrid(car, gridSlot, track) {
  const fresh = createCar(car.def, gridSlot, track);
  Object.assign(car, fresh, { skidTrail: [] });
}

/** Draw one car on the canvas, nose pointing along its heading. */
export function drawCar(ctx, car) {
  const L = GAME_CONFIG.carLength;
  const W = GAME_CONFIG.carWidth;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 4, L, W, 9);
  ctx.fill();
  // Headlight beams ahead of the nose.
  ctx.fillStyle = 'rgba(255,240,170,0.13)';
  ctx.beginPath();
  ctx.moveTo(L / 2 - 6, -W * 0.28);
  ctx.lineTo(L / 2 + 95, -W * 0.85);
  ctx.lineTo(L / 2 + 95, W * 0.85);
  ctx.lineTo(L / 2 - 6, W * 0.28);
  ctx.closePath();
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#141414';
  const wheelW = 12;
  const wheelH = 7;
  for (const [wx, wy] of [[-L * 0.28, -W / 2 - 2], [L * 0.28, -W / 2 - 2], [-L * 0.28, W / 2 - 5], [L * 0.28, W / 2 - 5]]) {
    ctx.fillRect(wx, wy, wheelW, wheelH);
  }
  // Body, by silhouette style.
  ctx.fillStyle = car.color;
  if (car.style === 'wing') {
    roundRect(ctx, -L / 2, -W / 2, L, W, 8);
    ctx.fill();
    // Big rear wing.
    ctx.fillStyle = car.dark;
    ctx.fillRect(-L / 2 - 4, -W / 2 - 3, 7, W + 6);
    ctx.fillStyle = car.color;
  } else if (car.style === 'box') {
    roundRect(ctx, -L / 2, -W / 2 + 2, L, W - 4, 5);
    ctx.fill();
    ctx.fillStyle = car.dark;
    ctx.fillRect(-L * 0.1, -W / 2 + 2, L * 0.32, W - 4);
    ctx.fillStyle = car.color;
  } else {
    // 'dart': pointed nose.
    ctx.beginPath();
    ctx.moveTo(L / 2 + 4, 0);
    ctx.lineTo(L * 0.18, -W / 2);
    ctx.lineTo(-L / 2, -W / 2 + 3);
    ctx.lineTo(-L / 2, W / 2 - 3);
    ctx.lineTo(L * 0.18, W / 2);
    ctx.closePath();
    ctx.fill();
  }
  // Cockpit canopy.
  ctx.fillStyle = 'rgba(20,30,44,0.92)';
  roundRect(ctx, -L * 0.05, -W * 0.28, L * 0.34, W * 0.56, 6);
  ctx.fill();
  // Nose stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(L * 0.22, -2.5, L * 0.22, 5);
  // Number plate on the roof for the player.
  if (car.def.name === 'YOU') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', -L * 0.32, 0);
  }
  // Brake lights glow red at the rear when braking.
  if (car.braking) {
    ctx.fillStyle = 'rgba(255,40,40,0.95)';
    ctx.fillRect(-L / 2 - 2, -W / 2 + 2, 5, 7);
    ctx.fillRect(-L / 2 - 2, W / 2 - 9, 5, 7);
  }
  ctx.restore();
}

/** Small helper: a rounded-rectangle path (no Path2D dependency). */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
