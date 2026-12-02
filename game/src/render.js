// APEX RUSH — canvas rendering of the world: grass, asphalt,
// kerbs, start line, hazards, cars, particles and popups. Every
// pixel is drawn in code; there are no image assets. The HUD and
// the screens live in hud.js; this file only draws the race itself.

import { VIEW_W, VIEW_H } from './config.js';

function traceCentreline(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.xs[0], track.ys[0]);
  for (let i = 1; i < track.count; i++) ctx.lineTo(track.xs[i], track.ys[i]);
  ctx.closePath();
}

function drawGrass(ctx, race) {
  ctx.fillStyle = '#2f7a33';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mowed stripes, cheap and static.
  ctx.fillStyle = '#2b6e2f';
  for (let y = 0; y < VIEW_H; y += 96) ctx.fillRect(0, y, VIEW_W, 48);
  // A few trees outside the track, placed once per race from the seed.
  for (const tree of race.trees) {
    ctx.fillStyle = '#1d5c22';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c8a34';
    ctx.beginPath();
    ctx.arc(tree.x - 4, tree.y - 4, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrack(ctx, track) {
  // White edge, then asphalt, then a dashed centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = track.halfWidth * 2 + 12;
  traceCentreline(ctx, track);
  ctx.stroke();
  ctx.strokeStyle = '#3d434f';
  ctx.lineWidth = track.halfWidth * 2;
  traceCentreline(ctx, track);
  ctx.stroke();
  // Red/white kerb dashes on the outer edge.
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 7;
  ctx.setLineDash([26, 26]);
  traceCentreline(ctx, track);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 30]);
  traceCentreline(ctx, track);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartLine(ctx, track) {
  const i = 0;
  const a = track.angles[i];
  ctx.save();
  ctx.translate(track.xs[i], track.ys[i]);
  ctx.rotate(a);
  const rows = 8;
  const cols = 2;
  const cell = (track.halfWidth * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(-5 + c * 10, -track.halfWidth + r * cell, 10, cell);
    }
  }
  ctx.restore();
}

function drawHazards(ctx, race) {
  for (const pad of race.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = pad.cool > 0 ? 'rgba(34,211,238,0.25)' : 'rgba(34,211,238,0.85)';
    ctx.fillRect(-34, -30, 68, 60);
    ctx.fillStyle = '#083344';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(-14 + k * 20, -18);
      ctx.lineTo(2 + k * 20, 0);
      ctx.lineTo(-14 + k * 20, 18);
      ctx.lineTo(-2 + k * 20, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  for (const oil of race.oils) {
    ctx.fillStyle = '#1e1b2e';
    ctx.beginPath();
    ctx.ellipse(oil.x, oil.y, 26, 15, oil.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(167,139,250,0.5)';
    ctx.beginPath();
    ctx.ellipse(oil.x - 6, oil.y - 4, 10, 5, oil.angle, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tire of race.tires) {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(tire.x, tire.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tire.x, tire.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#374151';
    ctx.beginPath();
    ctx.arc(tire.x, tire.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCar(ctx, car, race) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-19, -11, 40, 26);
  // Wheels.
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-14, -16, 12, 5);
  ctx.fillRect(8, -16, 12, 5);
  ctx.fillRect(-14, 11, 12, 5);
  ctx.fillRect(8, 11, 12, 5);
  // Body.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-20, -12, 40, 24, 7);
  ctx.fill();
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose stripe.
  ctx.fillStyle = car.dark;
  ctx.fillRect(12, -8, 6, 16);
  // Cockpit + helmet.
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-4, -7, 12, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(2, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-20, -14, 4, 28);
  // Oil slick: the car slides sideways, drawn as a wobble.
  if (car.oilT > 0) {
    ctx.fillStyle = 'rgba(167,139,250,0.85)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('~ ~', 0, -20);
  }
  // Boost flame.
  if (car.boostT > 0) {
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-20, -7);
    ctx.lineTo(-32, 0);
    ctx.lineTo(-20, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(-20, -4);
    ctx.lineTo(-29, 0);
    ctx.lineTo(-20, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Name tag above the car.
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(car.name, car.x, car.y - 24);
}

function drawParticles(ctx, race) {
  for (const pt of race.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, race) {
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  for (const pp of race.popups) {
    ctx.globalAlpha = Math.min(1, pp.life / 30);
    ctx.fillStyle = pp.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    ctx.strokeText(pp.text, pp.x, pp.y);
    ctx.fillText(pp.text, pp.x, pp.y);
  }
  ctx.globalAlpha = 1;
}

/** Draw the whole world for one frame. */
export function drawWorld(ctx, race) {
  drawGrass(ctx, race);
  drawTrack(ctx, race.track);
  drawStartLine(ctx, race.track);
  drawHazards(ctx, race);
  // Rivals first, player on top.
  const ordered = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) drawCar(ctx, car, race);
  drawParticles(ctx, race);
  drawPopups(ctx, race);
  // Vignette.
  const g = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
