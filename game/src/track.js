// Cliffside Grand Prix — the Tebing Biru coastal circuit.
// The track is a closed loop built from control points with a Catmull-Rom
// spline, sampled into a dense centreline. Everything about laps, progress
// and off-track checks is answered from that centreline.

import { GAME_CONFIG } from './config.js';

// Control points of the circuit, clockwise. Bottom straight is the
// start/finish straight; the top straight runs along the cliff above the sea;
// a hairpin caps each end so the shape reads from a single screenshot.
// The loop is about 10,400 units around, so a lap takes ~30 seconds.
const CONTROL_POINTS = [
  { x: 672, y: 3168 },
  { x: 1600, y: 3280 },
  { x: 2720, y: 3152 },
  { x: 3712, y: 2944 },
  { x: 4416, y: 2528 },
  { x: 4736, y: 1792 },
  { x: 4512, y: 1120 },
  { x: 3776, y: 752 },
  { x: 2800, y: 688 },
  { x: 1840, y: 768 },
  { x: 1120, y: 1056 },
  { x: 800, y: 1696 },
  { x: 688, y: 2400 },
];

const SAMPLES_PER_SEGMENT = 72;

/** Sample one Catmull-Rom segment between p1 and p2. */
function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/**
 * Build the track: dense centreline points, per-point heading, cumulative
 * length and a few landmarks (start line, hairpins) the renderer uses.
 */
export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const centre = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      centre.push(catmullRomPoint(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = centre.length;
  const headings = new Array(count);
  const lengths = new Array(count);
  let total = 0;
  for (let i = 0; i < count; i++) {
    const a = centre[i];
    const b = centre[(i + 1) % count];
    headings[i] = Math.atan2(b.y - a.y, b.x - a.x);
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    lengths[i] = total;
    total += seg;
  }
  return {
    centre,
    headings,
    lengths,
    count,
    totalLength: total,
    roadHalfWidth: GAME_CONFIG.roadHalfWidth,
    // Start/finish line sits mid-way along the long bottom straight
    // (control point 2), so the grid launches onto open road and the first
    // corner is a long way ahead instead of right on the start line.
    startIndex: 2 * SAMPLES_PER_SEGMENT,
  };
}

/** Wrap an index onto the closed centreline. */
export function wrapIndex(track, i) {
  return ((i % track.count) + track.count) % track.count;
}

/** Centreline point at a (possibly wrapped) index. */
export function trackPointAt(track, i) {
  return track.centre[wrapIndex(track, i)];
}

/** Heading of the centreline at a (possibly wrapped) index. */
export function trackHeadingAt(track, i) {
  return track.headings[wrapIndex(track, i)];
}

/**
 * Nearest centreline sample to (x, y). Scans the whole line; the line is
 * short enough that a brute-force scan is cheaper than a spatial index.
 * Returns { index, distance }.
 */
export function nearestTrackPoint(track, x, y) {
  let best = 0;
  let bestDist = Infinity;
  const c = track.centre;
  for (let i = 0; i < track.count; i++) {
    const dx = c[i].x - x;
    const dy = c[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

/** True when (x, y) is on the asphalt (inside the road half-width). */
export function isOnTrack(track, x, y) {
  return nearestTrackPoint(track, x, y).distance <= track.roadHalfWidth;
}

/**
 * Advance a racer's lap/progress from its previous nearest sample index.
 * Returns the new lap count (0-based laps completed) and progress in samples.
 */
export function advanceLapProgress(track, prevIndex, newIndex, lap) {
  let delta = newIndex - prevIndex;
  const half = track.count / 2;
  if (delta < -half) delta += track.count;
  if (delta > half) delta -= track.count;
  let newLap = lap;
  // Crossing the start line forward completes a lap.
  if (prevIndex > track.count * 0.75 && newIndex < track.count * 0.25) newLap += 1;
  if (prevIndex < track.count * 0.25 && newIndex > track.count * 0.75) newLap -= 1;
  return { lap: newLap, progress: newLap * track.count + newIndex };
}

/** Curvature ahead: how sharply the track turns `ahead` samples from index. */
export function cornerAhead(track, index, ahead) {
  const a = trackHeadingAt(track, index);
  const b = trackHeadingAt(track, index + ahead);
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
