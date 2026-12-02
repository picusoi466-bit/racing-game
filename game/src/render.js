// Cliffside Grand Prix — world rendering.
// Draws the coastal scenery (sea, cliff, grass), the asphalt circuit with
// curbs and the checkered start/finish line, skid marks, the cars, and the
// speed lines that sell velocity. The camera follows the focused car.

import { GAME_CONFIG } from './config.js';
import { drawCar } from './car.js';
import { trackPointAt } from './track.js';

/** Camera: world position it centres on, plus the fixed zoom. */
export function createCamera() {
  return { x: 0, y: 0, zoom: GAME_CONFIG.cameraZoom };
}

function drawCheckeredLine(ctx, x, y, angle, width, squares) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = width / squares;
  for (let i = 0; i < squares; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#111111' : '#ffffff';
    ctx.fillRect(-width / 2 + i * s, -7, s, 14);
  }
  ctx.restore();
}

/** Draw the whole scene for one frame. */
export function drawScene(ctx, canvas, state) {
  const { track, cars, camera, focusCar } = state;
  const focus = cars[focusCar] || cars[0];
  camera.x = focus.x;
  camera.y = focus.y;

  const W = canvas.width;
  const H = canvas.height;
  const zoom = camera.zoom;

  // Sky-tinted backdrop beyond the world edge.
  ctx.fillStyle = '#274b63';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);

  // --- Ground: grass field, then the sea along the top (north) edge. ---
  // The sea sits just above the track's northernmost point, with a sandy
  // cliff strip between the water and the grass.
  let trackTop = Infinity;
  for (const p of track.centre) trackTop = Math.min(trackTop, p.y);
  const seaBottom = trackTop - 130;
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(-400, -400, GAME_CONFIG.worldWidth + 800, GAME_CONFIG.worldHeight + 800);
  // Mown grass bands for texture.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = -200; y < GAME_CONFIG.worldHeight + 200; y += 180) {
    ctx.fillRect(-400, y, GAME_CONFIG.worldWidth + 800, 90);
  }
  // Sea: deep blue band above the track's top edge, with wave lines.
  ctx.fillStyle = '#1d6fa8';
  ctx.fillRect(-400, -400, GAME_CONFIG.worldWidth + 800, seaBottom + 400);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  for (let y = -360; y < seaBottom - 20; y += 70) {
    ctx.beginPath();
    for (let x = -400; x <= GAME_CONFIG.worldWidth + 400; x += 60) {
      const wy = y + Math.sin((x + y * 3) * 0.012) * 8;
      if (x === -400) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  // Cliff edge: sandy strip between sea and grass.
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(-400, seaBottom, GAME_CONFIG.worldWidth + 800, 26);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-400, seaBottom + 24, GAME_CONFIG.worldWidth + 800, 6);

  // --- Track: gravel shoulder, asphalt, edge lines, centre dashes. ---
  const c = track.centre;
  const count = track.count;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Gravel shoulder.
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = track.roadHalfWidth * 2 + 26;
  ctx.beginPath();
  ctx.moveTo(c[0].x, c[0].y);
  for (let i = 1; i <= count; i++) ctx.lineTo(c[i % count].x, c[i % count].y);
  ctx.closePath();
  ctx.stroke();
  // Asphalt.
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = track.roadHalfWidth * 2;
  ctx.stroke();
  // Asphalt shading: darker inner band.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = track.roadHalfWidth * 2 - 34;
  ctx.stroke();
  // White edge lines.
  ctx.strokeStyle = '#f2f2f2';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i <= count; i++) {
    const p = c[i % count];
    const h = track.headings[i % count];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const x = p.x + nx * (track.roadHalfWidth - 6);
    const y = p.y + ny * (track.roadHalfWidth - 6);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= count; i++) {
    const p = c[i % count];
    const h = track.headings[i % count];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const x = p.x - nx * (track.roadHalfWidth - 6);
    const y = p.y - ny * (track.roadHalfWidth - 6);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  ctx.moveTo(c[0].x, c[0].y);
  for (let i = 1; i <= count; i++) ctx.lineTo(c[i % count].x, c[i % count].y);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Red/white curbs on the two hairpins (top-right and left).
  drawCurb(ctx, track, Math.floor(count * 0.42), 90, 1);
  drawCurb(ctx, track, Math.floor(count * 0.88), 80, -1);

  // Start/finish: checkered line across the road at the start line.
  const start = trackPointAt(track, track.startIndex);
  const startHeading = track.headings[track.startIndex];
  drawCheckeredLine(ctx, start.x, start.y, startHeading + Math.PI / 2, track.roadHalfWidth * 2 - 8, 12);
  // "START" painted on the road just past the line.
  ctx.save();
  ctx.translate(start.x + Math.cos(startHeading) * 150, start.y + Math.sin(startHeading) * 150);
  ctx.rotate(startHeading);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START', 0, 0);
  ctx.restore();

  // Trackside trees (deterministic scatter, kept off the asphalt).
  drawTrees(ctx, track);

  // Skid marks under the cars.
  ctx.lineCap = 'round';
  for (const car of cars) {
    ctx.strokeStyle = 'rgba(20,20,20,0.5)';
    ctx.lineWidth = 5;
    for (const s of car.skidTrail) {
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.moveTo(s.x3, s.y3);
      ctx.lineTo(s.x4, s.y4);
      ctx.stroke();
    }
  }

  // Cars, furthest first so nearer ones overlap.
  const ordered = [...cars].sort((a, b) => (b.y - a.y));
  for (const car of ordered) drawCar(ctx, car);

  // Player marker: a small chevron above the player's car.
  const player = cars[0];
  ctx.fillStyle = '#ffd23d';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y - 42);
  ctx.lineTo(player.x - 10, player.y - 56);
  ctx.lineTo(player.x + 10, player.y - 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Speed lines at the screen edges when the player is flat out.
  const playerSpeed = Math.abs(player.speed);
  if (playerSpeed > 420 && state.phase === 'racing') {
    const intensity = Math.min(1, (playerSpeed - 420) / 200);
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * intensity})`;
    ctx.lineWidth = 3;
    const lines = 10;
    for (let i = 0; i < lines; i++) {
      const y = (i * 97 + 31) % H;
      const len = 40 + (i % 4) * 30;
      const x = i % 2 === 0 ? 14 : W - 14 - len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }
}

/** Red/white curb blocks hugging one side of a corner. */
function drawCurb(ctx, track, centreIndex, span, side) {
  for (let k = -span; k < span; k += 8) {
    const i = (centreIndex + k + track.count) % track.count;
    const p = track.centre[i];
    const h = track.headings[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    ctx.fillStyle = (Math.floor(k / 8) % 2 === 0) ? '#d33' : '#f5f5f5';
    ctx.save();
    ctx.translate(p.x + nx * (track.roadHalfWidth + 4) * side, p.y + ny * (track.roadHalfWidth + 4) * side);
    ctx.rotate(h);
    ctx.fillRect(-5, -9, 10, 18);
    ctx.restore();
  }
}

/** Deterministic trees scattered outside the road and below the cliff. */
function drawTrees(ctx, track) {
  // Fixed pseudo-random scatter from a small seeded generator.
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  let trackTop = Infinity;
  for (const p of track.centre) trackTop = Math.min(trackTop, p.y);
  for (let i = 0; i < 90; i++) {
    const x = rand() * GAME_CONFIG.worldWidth;
    const y = trackTop + 120 + rand() * (GAME_CONFIG.worldHeight - trackTop - 180);
    // Keep trees off the asphalt and out of the sea.
    let minD = Infinity;
    for (let j = 0; j < track.count; j += 12) {
      const dx = track.centre[j].x - x;
      const dy = track.centre[j].y - y;
      const d = dx * dx + dy * dy;
      if (d < minD) minD = d;
    }
    if (minD < (track.roadHalfWidth + 70) * (track.roadHalfWidth + 70)) continue;
    const r = 14 + rand() * 12;
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#388e3c';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(x - 3, y + r * 0.6, 6, 10);
  }
}
