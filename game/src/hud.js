// Cliffside Grand Prix — the heads-up display.
// Lap counter, speed readout, race position, timer, best lap and the
// minimap are all drawn on the canvas so they appear in screenshots exactly
// as the player sees them. The interface stays off the road: panels hug the
// screen edges.

import { GAME_CONFIG } from './config.js';
import { speedKmh } from './physics.js';
import { playerPosition } from './opponents.js';
import { roundRect } from './car.js';

/** Format seconds as M:SS.t */
export function formatTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(10,14,20,${alpha ?? 0.72})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Draw the minimap: the whole circuit with a dot per car. */
export function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const { track, cars } = state;
  const scale = Math.min((w - 24) / GAME_CONFIG.worldWidth, (h - 24) / GAME_CONFIG.worldHeight);
  const ox = x + (w - GAME_CONFIG.worldWidth * scale) / 2;
  const oy = y + (h - GAME_CONFIG.worldHeight * scale) / 2;
  const px = (wx) => ox + wx * scale;
  const py = (wy) => oy + wy * scale;
  // Track outline.
  ctx.strokeStyle = '#9aa3ad';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.centre.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(p.x), py(p.y));
    else ctx.lineTo(px(p.x), py(p.y));
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Start line tick.
  const s = track.centre[track.startIndex];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(s.x) - 3, py(s.y) - 3, 6, 6);
  // Cars.
  for (let i = cars.length - 1; i >= 0; i--) {
    const car = cars[i];
    ctx.fillStyle = car.color;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), i === 0 ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('TRACK MAP', x + 10, y + 16);
}

/** Draw the full HUD for the current race state. */
export function drawHud(ctx, canvas, state) {
  const W = canvas.width;
  const H = canvas.height;
  const player = state.cars[0];
  const position = playerPosition(state.cars, player);
  const total = state.cars.length;
  // lap counts start-line crossings: the first starts lap 1, so the lap
  // being raced is the crossing count itself, clamped to the race length.
  const lapShown = Math.max(1, Math.min(player.lap, GAME_CONFIG.lapsToWin));

  ctx.textBaseline = 'alphabetic';

  // Top-left: lap counter + race timer + best lap + last lap.
  panel(ctx, 16, 14, 250, 132);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${lapShown}/${GAME_CONFIG.lapsToWin}`, 32, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`TIME ${formatTime(state.raceTime)}`, 32, 84);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '16px sans-serif';
  ctx.fillText(`BEST LAP ${formatTime(player.bestLapTime)}`, 32, 106);
  ctx.fillStyle = '#c8ccd2';
  ctx.font = '16px sans-serif';
  ctx.fillText(`LAST LAP ${formatTime(player.lastLapTime)}`, 32, 128);

  // Top-centre: race position, big.
  panel(ctx, W / 2 - 95, 14, 190, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${position}/${total}`, W / 2, 56);
  ctx.fillStyle = '#c8ccd2';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('POSITION', W / 2, 76);

  // Top-right: speed readout.
  panel(ctx, W - 216, 14, 200, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${speedKmh(player)}`, W - 66, 62);
  ctx.fillStyle = '#c8ccd2';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('km/h', W - 30, 62);
  // Speed bar.
  const barW = 168;
  const frac = Math.min(1, Math.abs(player.speed) / player.topSpeed);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, W - 200, 78, barW, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.drifting ? '#ff8c2e' : '#37d67a';
  roundRect(ctx, W - 200, 78, barW * frac, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.drifting ? '#ff8c2e' : '#c8ccd2';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.drifting ? 'DRIFT!' : (player.offTrack ? 'OFF TRACK' : 'TEBING BIRU'), W - 200, 108);

  // Bottom-right: minimap.
  drawMinimap(ctx, state, W - 236, H - 176, 220, 160);

  // Bottom-left: controls hint.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Arrows / WASD drive · SPACE drift · R restart · M mute', 18, H - 18);

  // Countdown overlay.
  if (state.phase === 'countdown') {
    const n = state.countdownValue;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, W, H);
    // Starting lights: red while waiting, green on GO.
    for (let i = 0; i < 3; i++) {
      const lx = W / 2 - 70 + i * 70;
      const ly = H / 2 - 190;
      ctx.beginPath();
      ctx.arc(lx, ly, 22, 0, Math.PI * 2);
      ctx.fillStyle = n === 0 ? '#37d67a' : (i < n ? '#ff3b30' : '#3a3f46');
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = n === 0 ? '#37d67a' : '#ffd23d';
    ctx.font = 'bold 150px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(n === 0 ? 'GO!' : String(n), W / 2, H / 2 - 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('TEBING BIRU CIRCUIT — 3 LAPS', W / 2, H / 2 + 90);
    ctx.textBaseline = 'alphabetic';
  }

  // Final-lap banner.
  if (state.phase === 'racing' && player.lap === GAME_CONFIG.lapsToWin && state.raceTime - state.finalLapAt < 2.5) {
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINAL LAP!', W / 2, 150);
  }

  // Results overlay.
  if (state.phase === 'finished') {
    ctx.fillStyle = 'rgba(8,10,16,0.78)';
    ctx.fillRect(0, 0, W, H);
    // Confetti over the results.
    const confettiColors = ['#ffd23d', '#ff4d6d', '#3da5ff', '#37d67a', '#ff8c2e', '#b26bff'];
    for (let i = 0; i < 90; i++) {
      const cxp = (i * 137.5) % W;
      const cyp = (i * 89.3 + state.raceTime * 24) % H;
      ctx.fillStyle = confettiColors[i % confettiColors.length];
      ctx.fillRect(cxp, cyp, 9, 5);
    }
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.resultsTitle, W / 2, H / 2 - 110);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`You finished ${position}${ordinalSuffix(position)} of ${total}`, W / 2, H / 2 - 55);
    ctx.font = '22px sans-serif';
    ctx.fillText(`Total time ${formatTime(state.raceTime)}   Best lap ${formatTime(player.bestLapTime)}`, W / 2, H / 2 - 8);
    // Standings.
    ctx.font = '20px sans-serif';
    const ordered = [...state.cars].sort((a, b) => b.progress - a.progress);
    ordered.forEach((car, i) => {
      const y = H / 2 + 40 + i * 30;
      ctx.fillStyle = car.color;
      ctx.fillText(`${i + 1}. ${car.name}`, W / 2 - 130, y);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(car.finishTime != null ? formatTime(car.finishTime) : '—', W / 2 + 30, y);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = '#9fd8ff';
    ctx.font = '16px sans-serif';
    ctx.fillText('Press R to race again', W / 2, H / 2 + 40 + total * 30 + 12);
  }
}

function ordinalSuffix(n) {
  if (n === 1) return 'st';
  if (n === 2) return 'nd';
  if (n === 3) return 'rd';
  return 'th';
}
