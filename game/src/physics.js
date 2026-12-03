// Cliffside Grand Prix — arcade driving physics.
// One step moves a car: throttle/brake, steering that bites harder at low
// speed, a handbrake drift that trades grip for slide and skid marks, and
// off-track slowdown on grass and gravel.

import { GAME_CONFIG } from './config.js';
import { nearestTrackPoint, advanceLapProgress, trackHeadingAt } from './track.js';

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Step one car by dt seconds. `input` is { throttle, brake, steer, drift }
 * with steer in [-1, 1]. Updates position, heading, speed, lap progress and
 * the skid trail; returns nothing.
 */
export function stepCarPhysics(car, input, track, dt) {
  const cfg = GAME_CONFIG;
  // Where are we on the track, and are we on the asphalt?
  const near = nearestTrackPoint(track, car.x, car.y);
  car.offTrack = near.distance > track.roadHalfWidth + 6;
  car.braking = input.brake > 0;
  // Dust puffs when sliding around off the asphalt.
  if (car.offTrack && Math.abs(car.speed) > 120) {
    const bx = car.x - Math.cos(car.heading) * 16;
    const by = car.y - Math.sin(car.heading) * 16;
    car.dust.push({ x: bx, y: by, life: 1 });
    if (car.dust.length > 40) car.dust.shift();
  }
  for (const d of car.dust) d.life -= dt * 1.3;
  car.dust = car.dust.filter((d) => d.life > 0);
  const maxSpeed = car.offTrack ? cfg.offTrackMaxSpeed : car.topSpeed;

  // Longitudinal: accelerate, brake, reverse, drag.
  if (input.throttle > 0) {
    const power = car.offTrack ? cfg.acceleration * 0.45 : cfg.acceleration;
    car.speed += power * input.throttle * dt;
  }
  if (input.brake > 0) {
    if (car.speed > 20) car.speed -= cfg.braking * input.brake * dt;
    else car.speed -= cfg.acceleration * 0.6 * input.brake * dt; // reverse
  }
  // Drag and rolling resistance.
  car.speed -= car.speed * 0.22 * dt;
  if (car.speed < -cfg.reverseMaxSpeed) car.speed = -cfg.reverseMaxSpeed;
  if (car.speed > maxSpeed) car.speed = Math.max(maxSpeed, car.speed - cfg.braking * dt);

  // Steering: full lock only bites at low speed; at speed it is gentler.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const steerAuthority = 1 - 0.62 * speedFactor;
  const drifting = input.drift && Math.abs(car.speed) > 180 && Math.abs(input.steer) > 0.25;
  car.drifting = drifting;
  const grip = drifting ? cfg.driftGrip : cfg.grip;
  const turnRate = input.steer * cfg.steerRate * steerAuthority * (car.speed >= 0 ? 1 : -1);
  car.heading += turnRate * dt * Math.min(1, Math.abs(car.speed) / 60 + 0.15);

  // Lateral slide: heading turns, velocity lags behind while drifting.
  const targetSlide = drifting ? input.steer * Math.abs(car.speed) * 0.42 : 0;
  car.slide += (targetSlide - car.slide) * Math.min(1, grip * dt);
  if (!drifting) car.slide *= Math.max(0, 1 - 6 * dt);

  // Move: forward along heading plus lateral slide.
  const vx = Math.cos(car.heading) * car.speed - Math.sin(car.heading) * car.slide;
  const vy = Math.sin(car.heading) * car.speed + Math.cos(car.heading) * car.slide;
  const prevX = car.x;
  const prevY = car.y;
  car.x += vx * dt;
  car.y += vy * dt;

  // Skid marks while drifting or braking hard at speed.
  const skidding = drifting || (input.brake > 0 && Math.abs(car.speed) > 260);
  if (skidding) {
    const back = 14;
    const bx = car.x - Math.cos(car.heading) * back;
    const by = car.y - Math.sin(car.heading) * back;
    const perpX = -Math.sin(car.heading);
    const perpY = Math.cos(car.heading);
    car.skidTrail.push({
      x1: prevX - Math.cos(car.heading) * back + perpX * 9,
      y1: prevY - Math.sin(car.heading) * back + perpY * 9,
      x2: bx + perpX * 9,
      y2: by + perpY * 9,
      x3: prevX - Math.cos(car.heading) * back - perpX * 9,
      y3: prevY - Math.sin(car.heading) * back - perpY * 9,
      x4: bx - perpX * 9,
      y4: by - perpY * 9,
    });
    if (car.skidTrail.length > cfg.maxSkidSegments) car.skidTrail.shift();
  }

  // Lap progress from the centreline. While the car is off the asphalt its
  // nearest sample freezes: cutting across the infield earns no progress,
  // and the position shown stays honest until the car rejoins the road.
  const trustedIndex = car.offTrack ? car.nearestIndex : near.index;
  const prog = advanceLapProgress(track, car.nearestIndex, trustedIndex, car.lap);
  car.nearestIndex = trustedIndex;
  car.lap = prog.lap;
  car.progress = prog.progress;
}

/** Speed in km/h for the HUD (1 track unit ~ 0.45 m at this scale). */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.42);
}

/** Heading the car should aim for to stay on the racing line. */
export function racingLineHeading(track, car, lookAhead) {
  return trackHeadingAt(track, car.nearestIndex + lookAhead);
}
