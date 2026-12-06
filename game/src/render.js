// The world renderer: parallax starfield, nebula dust, every body in the
// sector drawn as a place, the ship's trail, scan rings, and the full
// sector chart the player opens to plan a route.

import { COLORS, SECTOR } from './config.js';
import { cellHash } from './random.js';
import { drawShip } from './ship.js';

const STAR_LAYERS = [
  { cell: 90, parallax: 0.25, size: 1, alpha: 0.5 },
  { cell: 150, parallax: 0.5, size: 1.4, alpha: 0.75 },
  { cell: 260, parallax: 0.8, size: 2, alpha: 1 },
];

export function makeCamera() {
  return { x: 0, y: 0 };
}

export function followCamera(camera, ship, view) {
  const lookX = ship.x + ship.vx * 0.55;
  const lookY = ship.y + ship.vy * 0.55;
  camera.x += (lookX - view.width / 2 - camera.x) * 0.08;
  camera.y += (lookY - view.height / 2 - camera.y) * 0.08;
}

function drawStars(ctx, camera, view) {
  for (const [layerIndex, layer] of STAR_LAYERS.entries()) {
    const offsetX = camera.x * layer.parallax;
    const offsetY = camera.y * layer.parallax;
    const startX = Math.floor(offsetX / layer.cell) - 1;
    const startY = Math.floor(offsetY / layer.cell) - 1;
    const cols = Math.ceil(view.width / layer.cell) + 2;
    const rows = Math.ceil(view.height / layer.cell) + 2;
    for (let cx = startX; cx < startX + cols; cx += 1) {
      for (let cy = startY; cy < startY + rows; cy += 1) {
        const hx = cellHash(cx, cy, layerIndex * 7 + 1);
        const hy = cellHash(cx, cy, layerIndex * 7 + 2);
        const tw = 0.6 + 0.4 * cellHash(cx, cy, layerIndex * 7 + 3);
        const sx = cx * layer.cell + hx * layer.cell - offsetX;
        const sy = cy * layer.cell + hy * layer.cell - offsetY;
        ctx.globalAlpha = layer.alpha * tw;
        ctx.fillStyle = hx > 0.85 ? '#cfe8ff' : hx > 0.6 ? '#ffffff' : '#9db8d6';
        ctx.beginPath();
        ctx.arc(sx, sy, layer.size * (0.7 + hy * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawNebulaDust(ctx, camera, view, bodies) {
  for (const body of bodies) {
    if (body.kind !== 'nebula') continue;
    const sx = body.x - camera.x;
    const sy = body.y - camera.y;
    if (sx < -body.radius * 2.4 || sy < -body.radius * 2.4 || sx > view.width + body.radius * 2.4 || sy > view.height + body.radius * 2.4) continue;
    for (let i = 0; i < 7; i += 1) {
      const angle = i * 2.4 + body.hue;
      const dist = body.radius * (0.25 + 0.12 * i);
      const gx = sx + Math.cos(angle) * dist;
      const gy = sy + Math.sin(angle) * dist * 0.7;
      const r = body.radius * (0.75 - i * 0.06);
      const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      grad.addColorStop(0, `hsla(${body.hue + i * 14}, 70%, 55%, 0.16)`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function planetPalette(body) {
  const palettes = {
    rocky: ['#b08a6a', '#7d5f49', '#4c382a'],
    ocean: ['#5fb7e8', '#2f7fc4', '#173f6e'],
    desert: ['#e8c07a', '#c99a4e', '#7d5a28'],
    ice: ['#dff4ff', '#a8d4ec', '#5f8fb5'],
    lava: ['#ff9a4d', '#d64f22', '#571f10'],
    jungle: ['#7ed492', '#3f9e5f', '#1d5c38'],
    gasgiant: ['#e8d3a8', '#c4a06a', '#7d5f3d'],
    moon: ['#cfd6dd', '#98a2ab', '#5d666e'],
  };
  return palettes[body.kind] ?? ['#b9c7d4', '#7d93a8', '#46586a'];
}

function drawPlanet(ctx, body, sx, sy, time) {
  const [light, mid, dark] = planetPalette(body);
  const r = body.radius;
  ctx.save();
  if (body.ringed) {
    ctx.strokeStyle = 'rgba(230, 210, 170, 0.55)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.65, r * 0.42, -0.35, Math.PI * 0.05, Math.PI * 0.95);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(sx - r * 0.45, sy - r * 0.45, r * 0.1, sx, sy, r * 1.15);
  grad.addColorStop(0, light);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  if (body.kind === 'gasgiant') {
    for (let i = 0; i < body.bands; i += 1) {
      const y = sy - r + (2 * r * (i + 0.5)) / body.bands;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
      ctx.fillRect(sx - r, y - r / body.bands / 2, r * 2, r / body.bands);
    }
  }
  for (const spot of body.spots) {
    const angle = spot.angle + time * body.spin;
    const px = sx + Math.cos(angle) * spot.dist * r;
    const py = sy + Math.sin(angle) * spot.dist * r * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.arc(px, py, spot.size * r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Terminator: the night side, so every world reads as a sphere.
  const night = ctx.createLinearGradient(sx - r, sy, sx + r, sy);
  night.addColorStop(0.55, 'rgba(0,0,0,0)');
  night.addColorStop(1, 'rgba(2,4,10,0.55)');
  ctx.fillStyle = night;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();
  if (body.ringed) {
    ctx.strokeStyle = 'rgba(240, 220, 180, 0.75)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.65, r * 0.42, -0.35, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(180, 220, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStation(ctx, body, sx, sy, time) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(159, 216, 255, 0.35)';
  ctx.setLineDash([8, 10]);
  ctx.lineDashOffset = -time * 12;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius + 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(time * 0.05);
  ctx.fillStyle = '#cfdde8';
  ctx.fillRect(-46, -7, 92, 14);
  ctx.fillRect(-7, -46, 14, 92);
  ctx.fillStyle = '#7fa6c4';
  ctx.fillRect(-60, -4, 14, 8);
  ctx.fillRect(46, -4, 14, 8);
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDepot(ctx, body, sx, sy, time) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = '#6fe3a5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#bff5d6';
  ctx.fillRect(-16, -5, 32, 10);
  ctx.fillRect(-5, -16, 10, 32);
  const blink = 0.5 + 0.5 * Math.sin(time * 2.4);
  ctx.fillStyle = `rgba(111, 227, 165, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDerelict(ctx, body, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(body.hue);
  ctx.fillStyle = '#8d99a4';
  ctx.fillRect(-34, -6, 68, 12);
  ctx.fillRect(10, -16, 12, 20);
  ctx.fillStyle = '#5d666e';
  ctx.fillRect(-44, -3, 12, 6);
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.7)';
  ctx.strokeRect(-34, -6, 68, 12);
  ctx.restore();
}

function drawAsteroids(ctx, body, sx, sy) {
  for (let i = 0; i < 26; i += 1) {
    const a = cellHash(i, body.hue, 11) * Math.PI * 2;
    const d = Math.sqrt(cellHash(i, body.hue, 12)) * body.radius;
    const px = sx + Math.cos(a) * d;
    const py = sy + Math.sin(a) * d;
    const s = 3 + cellHash(i, body.hue, 13) * 8;
    ctx.fillStyle = i % 3 ? '#7d8894' : '#a8b2bc';
    ctx.beginPath();
    ctx.arc(px, py, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.25)';
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(sx, sy, body.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPulsar(ctx, body, sx, sy, time) {
  const beam = time * 0.9;
  ctx.save();
  ctx.translate(sx, sy);
  for (const dir of [beam, beam + Math.PI]) {
    const grad = ctx.createLinearGradient(0, 0, Math.cos(dir) * body.radius * 4, Math.sin(dir) * body.radius * 4);
    grad.addColorStop(0, 'rgba(180, 230, 255, 0.5)');
    grad.addColorStop(1, 'rgba(180, 230, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(dir - 0.12) * body.radius * 4, Math.sin(dir - 0.12) * body.radius * 4);
    ctx.lineTo(Math.cos(dir + 0.12) * body.radius * 4, Math.sin(dir + 0.12) * body.radius * 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#eaf7ff';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 107, 107, 0.4)';
  ctx.beginPath();
  ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCache(ctx, body, sx, sy, time) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.4);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBody(ctx, body, camera, view, time, ship) {
  const sx = body.x - camera.x;
  const sy = body.y - camera.y;
  const margin = body.radius * 3 + 80;
  if (sx < -margin || sy < -margin || sx > view.width + margin || sy > view.height + margin) return;
  if (body.kind === 'station') drawStation(ctx, body, sx, sy, time);
  else if (body.kind === 'depot') drawDepot(ctx, body, sx, sy, time);
  else if (body.kind === 'derelict') drawDerelict(ctx, body, sx, sy);
  else if (body.kind === 'asteroids') drawAsteroids(ctx, body, sx, sy);
  else if (body.kind === 'pulsar') drawPulsar(ctx, body, sx, sy, time);
  else if (body.kind === 'cache') drawCache(ctx, body, sx, sy, time);
  else if (body.kind !== 'nebula') drawPlanet(ctx, body, sx, sy, time);
  const near = Math.hypot(ship.x - body.x, ship.y - body.y) < 900;
  if (body.scanned || body.kind === 'station' || body.kind === 'depot' || near) {
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = body.scanned ? COLORS.dim : COLORS.ink;
    ctx.fillText(body.revealed ? body.name : 'Unknown signal', sx, sy - body.radius - 14);
  }
}

function drawScanRing(ctx, ship, camera, time) {
  if (!ship.scanning) return;
  const body = ship.scanning;
  const sx = body.x - camera.x;
  const sy = body.y - camera.y;
  const sweep = (time * 1.6) % (Math.PI * 2);
  ctx.strokeStyle = 'rgba(121, 216, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, body.radius + 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#79d8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, body.radius + 26, -Math.PI / 2, -Math.PI / 2 + ship.scanProgress * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(121, 216, 255, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(sweep) * (body.radius + 26), sy + Math.sin(sweep) * (body.radius + 26));
  ctx.stroke();
}

function drawOffscreenArrows(ctx, state, camera, view) {
  const targets = [];
  for (const body of state.sector.bodies) {
    if (body.kind === 'station') targets.push({ body, color: '#ffb454', label: 'PORT' });
    else if (!body.scanned && body.revealed) targets.push({ body, color: '#79d8ff', label: '' });
  }
  targets.sort((a, b) => Math.hypot(a.body.x - state.ship.x, a.body.y - state.ship.y) - Math.hypot(b.body.x - state.ship.x, b.body.y - state.ship.y));
  for (const { body, color, label } of targets.slice(0, 3)) {
    const sx = body.x - camera.x;
    const sy = body.y - camera.y;
    if (sx > 30 && sx < view.width - 30 && sy > 30 && sy < view.height - 30) continue;
    const cx = view.width / 2;
    const cy = view.height / 2;
    const angle = Math.atan2(sy - cy, sx - cx);
    const ex = Math.min(view.width - 34, Math.max(34, cx + Math.cos(angle) * view.width));
    const ey = Math.min(view.height - 34, Math.max(34, cy + Math.sin(angle) * view.height));
    const dist = Math.round(Math.hypot(body.x - state.ship.x, body.y - state.ship.y));
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -6);
    ctx.lineTo(-7, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(label || `${dist}m`, ex, ey + 20);
  }
}

/** Draw one frame of the sector: sky, bodies, trail, ship, scan, arrows. */
export function drawWorld(ctx, state, camera, view, time) {
  ctx.fillStyle = COLORS.deepSpace;
  ctx.fillRect(0, 0, view.width, view.height);
  drawStars(ctx, camera, view);
  drawNebulaDust(ctx, camera, view, state.sector.bodies);
  for (const body of state.sector.bodies) {
    if (body.kind === 'cache' && !body.revealed) continue;
    drawBody(ctx, body, camera, view, time, state.ship);
  }
  for (const puff of state.ship.trail) {
    ctx.globalAlpha = Math.max(0, puff.life) * 0.5;
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(puff.x - camera.x, puff.y - camera.y, 3 + (0.55 - puff.life) * 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawScanRing(ctx, state.ship, camera, time);
  const sx = state.ship.x - camera.x;
  const sy = state.ship.y - camera.y;
  // Velocity vector: where the drift is taking you.
  ctx.strokeStyle = 'rgba(232, 244, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + state.ship.vx * 0.7, sy + state.ship.vy * 0.7);
  ctx.stroke();
  drawShip(ctx, state.ship, sx, sy);
  drawOffscreenArrows(ctx, state, camera, view);
}

/** The full sector chart: every charted body, the ship, and the fuel ring. */
export function drawSectorChart(ctx, state, view) {
  const pad = 46;
  const scale = Math.min((view.width - pad * 2) / SECTOR.width, (view.height - pad * 2) / SECTOR.height);
  const ox = (view.width - SECTOR.width * scale) / 2;
  const oy = (view.height - SECTOR.height * scale) / 2;
  ctx.fillStyle = 'rgba(3, 8, 18, 0.92)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.strokeRect(ox, oy, SECTOR.width * scale, SECTOR.height * scale);
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText('SECTOR CHART — MERIDIAN REACH', ox + 14, oy + 28);
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('M / Tab to close · ring shows remaining fuel reach', ox, oy + SECTOR.height * scale + 22);
  for (const body of state.sector.bodies) {
    if (body.kind === 'cache' && !body.revealed) continue;
    const x = ox + body.x * scale;
    const y = oy + body.y * scale;
    const r = Math.max(3, body.radius * scale);
    if (body.kind === 'station') ctx.fillStyle = '#ffb454';
    else if (body.kind === 'depot') ctx.fillStyle = '#6fe3a5';
    else if (body.kind === 'cache') ctx.fillStyle = '#ffd76a';
    else if (body.scanned) ctx.fillStyle = '#5d7d99';
    else ctx.fillStyle = '#79d8ff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (body.scanned || body.kind === 'station' || body.kind === 'depot' || body.kind === 'cache') {
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.dim;
      ctx.fillText(body.name, x, y - r - 5);
    }
  }
  const shipX = ox + state.ship.x * scale;
  const shipY = oy + state.ship.y * scale;
  const reach = (state.ship.fuel / 100) * 2600 * scale;
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.45)';
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(shipX, shipY, reach, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.rotate(state.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -4.5);
  ctx.lineTo(-6, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
