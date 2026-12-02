// Cliffside Grand Prix — AI opponents.
// Each opponent steers toward a point ahead on the centreline (its own lane
// offset), brakes for sharp corners, and rubber-bands gently toward the
// player so the field stays close for the whole race.

import { GAME_CONFIG } from './config.js';
import { trackPointAt, cornerAhead, wrapIndex } from './track.js';
import { wrapAngle } from './physics.js';

/**
 * Drive one AI car for dt seconds. Returns the input object the physics
 * step consumes. `playerProgress` is the player's total progress, used for
 * the gentle rubber-band that keeps the pack together.
 */
export function driveOpponent(car, track, playerProgress, dt) {
  // Aim point: ahead on the centreline, shifted into this car's lane.
  const lookAhead = 26 + Math.abs(car.speed) * 0.055;
  const aimIndex = wrapIndex(track, car.nearestIndex + Math.round(lookAhead));
  const aim = trackPointAt(track, aimIndex);
  const heading = track.headings[car.nearestIndex];
  const nx = -Math.sin(heading);
  const ny = Math.cos(heading);
  const tx = aim.x + nx * car.laneOffset;
  const ty = aim.y + ny * car.laneOffset;

  const desired = Math.atan2(ty - car.y, tx - car.x);
  const steerError = wrapAngle(desired - car.heading);
  let steer = Math.max(-1, Math.min(1, steerError * 2.4));

  // Brake for a sharp corner ahead; the sharper the corner, the earlier.
  const corner = cornerAhead(track, car.nearestIndex, 55);
  const cornerSharpness = Math.abs(corner);
  let targetSpeed = car.topSpeed * car.skill;
  if (cornerSharpness > 0.35) targetSpeed = Math.min(targetSpeed, 330);
  if (cornerSharpness > 0.7) targetSpeed = Math.min(targetSpeed, 230);
  if (cornerSharpness > 1.1) targetSpeed = Math.min(targetSpeed, 170);

  // Rubber-band: a car far behind the player gets a little more pace,
  // a car far ahead a little less, so the field never strings out.
  const gap = playerProgress - car.progress;
  if (gap > 400) targetSpeed *= 1.07;
  else if (gap < -600) targetSpeed *= 0.96;

  car.targetSpeed = targetSpeed;
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 40 ? 1 : 0;
  // Opponents drift a touch on the hairpins for show.
  const drift = cornerSharpness > 0.9 && Math.abs(steer) > 0.6 && car.speed > 220;
  return { throttle, brake, steer, drift };
}

/** Rank the cars by total progress: returns a new array, best first. */
export function rankCars(cars) {
  return [...cars].sort((a, b) => b.progress - a.progress);
}

/** The player's current race position (1-based) from the standings. */
export function playerPosition(cars, player) {
  return rankCars(cars).indexOf(player) + 1;
}
