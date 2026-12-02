// APEX RUSH — HUD and screens, drawn on the same canvas as the
// world: the race readout, the minimap, the countdown, and the
// menu / pause / results overlays.

import { VIEW_W, VIEW_H, LAPS, SCORE } from './config.js';

export function fmtTime(ticks) {
  const total = Math.max(0, ticks) / 60;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function drawHud(ctx, race) {
  const p = race.player;
  // Top-left: position and lap.
  panel(ctx, 16, 14, 210, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(ordinal(race.playerRank), 30, 52);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`/ 4   LAP ${Math.min(p.lap, LAPS)} / ${LAPS}`, 108, 50);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.fillText(`SCORE ${race.score}`, 30, 78);
  ctx.fillStyle = '#facc15';
  ctx.fillText(`OVERTAKES ${race.overtakes}   NEAR MISS ${race.nearMisses}`, 30, 98);
  // Top-centre: race time and best lap.
  panel(ctx, VIEW_W / 2 - 130, 14, 260, 62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(fmtTime(race.timeTicks), VIEW_W / 2, 46);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.fillText(race.bestLapSeconds === null ? 'BEST LAP —' : `BEST LAP ${race.bestLapSeconds.toFixed(3)}`, VIEW_W / 2, 66);
  // Top-right: speed.
  panel(ctx, VIEW_W - 176, 14, 160, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(String(Math.round(Math.abs(p.speed) * 0.55)), VIEW_W - 66, 52);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.fillText('km/h', VIEW_W - 30, 52);
  ctx.fillStyle = p.boostT > 0 ? '#22d3ee' : p.oilT > 0 ? '#a78bfa' : p.offTrack ? '#fbbf24' : '#4ade80';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(p.boostT > 0 ? 'BOOST!' : p.oilT > 0 ? 'OIL — SLIDING' : p.offTrack ? 'OFF TRACK' : 'ON TRACK', VIEW_W - 30, 78);
  // Minimap, bottom-right.
  drawMinimap(ctx, race);
  // Countdown.
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdownLeft / 60);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 120px sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    ctx.strokeText(String(n), VIEW_W / 2, 400);
    ctx.fillText(String(n), VIEW_W / 2, 400);
  }
  // Wrong way.
  if (race.wrongWay && race.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 40px sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 6;
    ctx.strokeText('WRONG WAY!', VIEW_W / 2, 210);
    ctx.fillText('WRONG WAY!', VIEW_W / 2, 210);
  }
  // GO! flash at race start.
  if (race.phase === 'racing' && race.timeTicks < 55) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, (55 - race.timeTicks) / 25);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 72px sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    ctx.strokeText('GO!', VIEW_W / 2, 400);
    ctx.fillText('GO!', VIEW_W / 2, 400);
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, race) {
  const t = race.track;
  const w = 190;
  const h = 118;
  const x0 = VIEW_W - w - 16;
  const y0 = VIEW_H - h - 16;
  panel(ctx, x0, y0, w, h);
  const sx = (w - 24) / VIEW_W;
  const sy = (h - 24) / VIEW_H;
  const s = Math.min(sx, sy);
  const ox = x0 + 12 + (w - 24 - VIEW_W * s) / 2;
  const oy = y0 + 12 + (h - 24 - VIEW_H * s) / 2;
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(ox + t.xs[0] * s, oy + t.ys[0] * s);
  for (let i = 1; i < t.count; i += 4) ctx.lineTo(ox + t.xs[i] * s, oy + t.ys[i] * s);
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function drawMenu(ctx, race, best) {
  ctx.fillStyle = 'rgba(4,8,16,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('APEX RUSH', VIEW_W / 2, 190);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('TOP-DOWN ARCADE RACER  ·  3 LAPS  ·  4 CARS', VIEW_W / 2, 232);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '18px sans-serif';
  ctx.fillText('Out-drive VEX, NOVA and ORBIT. Mind the oil, dodge the tires, ride the boost pads.', VIEW_W / 2, 268);
  panel(ctx, VIEW_W / 2 - 250, 300, 500, 150);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 17px monospace';
  const rows = [
    ['↑ / W', 'Accelerate'],
    ['↓ / S', 'Brake / reverse'],
    ['← → / A D', 'Steer'],
    ['P', 'Pause · R Restart · M Sound'],
  ];
  rows.forEach((r, i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(r[0], VIEW_W / 2 - 230, 332 + i * 32);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(r[1], VIEW_W / 2 - 90, 332 + i * 32);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Press ENTER to race', VIEW_W / 2, 510);
  if (best) {
    ctx.fillStyle = '#facc15';
    ctx.font = '16px sans-serif';
    ctx.fillText(`Best so far: ${fmtTime(best.timeTicks)}  ·  ${best.score} pts`, VIEW_W / 2, 546);
  }
  ctx.fillStyle = '#64748b';
  ctx.font = '14px sans-serif';
  ctx.fillText('Overtakes +25  ·  Near misses +50  ·  Win bonus up to 1000  ·  Beat the 36 s par for a time bonus', VIEW_W / 2, 590);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,8,16,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 350);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '20px sans-serif';
  ctx.fillText('P — resume    ·    R — restart', VIEW_W / 2, 396);
}

export function drawResults(ctx, race) {
  const res = race.results;
  ctx.fillStyle = 'rgba(4,8,16,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = res.rank === 1 ? '#facc15' : '#f8fafc';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(res.rank === 1 ? 'YOU WIN!' : `FINISHED ${ordinal(res.rank)}`, VIEW_W / 2, 120);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '20px sans-serif';
  ctx.fillText(`Race time ${fmtTime(res.timeTicks)}`, VIEW_W / 2, 156);
  // Table.
  const x0 = VIEW_W / 2 - 300;
  const y0 = 190;
  panel(ctx, x0, y0, 600, 250);
  ctx.font = 'bold 19px monospace';
  ctx.textAlign = 'left';
  res.rows.forEach((row, i) => {
    const y = y0 + 44 + i * 48;
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(x0 + 34, y - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${i + 1}.  ${row.name}`, x0 + 56, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(row.finished ? fmtTime(row.finishTicks) : `LAP ${row.lap}/${LAPS}`, x0 + 566, y);
    ctx.textAlign = 'left';
  });
  // Score breakdown.
  const timeBonus = res.timeBonus;
  const finishBonus = SCORE.finishBonus[res.rank - 1];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '17px monospace';
  ctx.fillText(
    `Finish ${finishBonus}  +  Time ${timeBonus}  +  Overtakes ${race.overtakes * SCORE.overtake}  +  Near miss ${race.nearMisses * SCORE.nearMiss}`,
    VIEW_W / 2, 486,
  );
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`SCORE  ${race.finalScore}`, VIEW_W / 2, 536);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px sans-serif';
  ctx.fillText('ENTER — back to menu    ·    R — race again', VIEW_W / 2, 586);
}
