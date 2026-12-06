// The survey ship: Newtonian thrust and drift, fuel burn, hull wear, and the
// little hull the player learns to recognise at a glance.

import { SECTOR, SHIP } from './config.js';

export function makeShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax,
    thrusting: false, braking: false, scanProgress: 0, scanning: null,
    trail: [], flamePhase: 0,
  };
}

/**
 * Advance the ship one step. `controls` is { thrust, reverse, turn } with
 * turn in [-1, 1]. Returns the fuel burned this step.
 */
export function stepShip(ship, controls, dt, dragFactor = 1) {
  ship.angle += controls.turn * SHIP.turnRate * dt;
  const noseX = Math.cos(ship.angle);
  const noseY = Math.sin(ship.angle);
  let burned = 0;
  ship.thrusting = false;
  ship.braking = false;
  if (controls.thrust && ship.fuel > 0) {
    ship.vx += noseX * SHIP.thrustAccel * dt;
    ship.vy += noseY * SHIP.thrustAccel * dt;
    burned += SHIP.fuelPerSecondThrust * dt;
    ship.thrusting = true;
  }
  if (controls.reverse && ship.fuel > 0) {
    ship.vx -= noseX * SHIP.reverseAccel * dt;
    ship.vy -= noseY * SHIP.reverseAccel * dt;
    burned += SHIP.fuelPerSecondThrust * 0.6 * dt;
    ship.braking = true;
  }
  const drag = Math.exp(-SHIP.drag * dragFactor * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.min(SECTOR.width - 30, Math.max(30, ship.x));
  ship.y = Math.min(SECTOR.height - 30, Math.max(30, ship.y));
  ship.flamePhase += dt * 18;
  if (ship.thrusting) {
    ship.trail.push({ x: ship.x - noseX * 16, y: ship.y - noseY * 16, life: 0.55 });
    if (ship.trail.length > 90) ship.trail.shift();
  }
  for (const puff of ship.trail) puff.life -= dt;
  ship.trail = ship.trail.filter((puff) => puff.life > 0);
  return burned;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Draw the ship at screen position (sx, sy): hull, canopy, engine flame. */
export function drawShip(ctx, ship, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 0.75 + 0.25 * Math.sin(ship.flamePhase * 3.1);
    const flame = ctx.createLinearGradient(-14, 0, -14 - 30 * flicker, 0);
    flame.addColorStop(0, 'rgba(255, 220, 150, 0.95)');
    flame.addColorStop(0.4, 'rgba(255, 140, 60, 0.75)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -4.5);
    ctx.lineTo(-14 - 30 * flicker, 0);
    ctx.lineTo(-13, 4.5);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.braking) {
    ctx.fillStyle = 'rgba(150, 220, 255, 0.8)';
    ctx.beginPath();
    ctx.moveTo(15, -3);
    ctx.lineTo(24, 0);
    ctx.lineTo(15, 3);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long survey needle with swept fins.
  ctx.fillStyle = '#dfe9f2';
  ctx.strokeStyle = '#5d7d99';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(6, -5);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-15, -13);
  ctx.lineTo(-12, -3);
  ctx.lineTo(-12, 3);
  ctx.lineTo(-15, 13);
  ctx.lineTo(-6, 5);
  ctx.lineTo(6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(-4, -5, 3, 10);
  ctx.fillStyle = '#79d8ff';
  ctx.beginPath();
  ctx.ellipse(9, 0, 5, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5d5d';
  ctx.beginPath();
  ctx.arc(-14, -11, 1.8, 0, Math.PI * 2);
  ctx.arc(-14, 11, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
