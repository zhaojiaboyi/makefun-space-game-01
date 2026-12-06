// The staged scenes behind ?shot=cover|chart|find|debrief. Each one flies
// the real rules forward from a fresh sector with a simple autopilot —
// steer for a target, burn while aligned, brake on approach, scan in range —
// so every screenshot is a frame a real run passes through, and the same
// seed always stages the same frame.

import { SCREEN_CHART, SCREEN_OVER, SCREEN_PLAY, stepGame } from './game.js';
import { STEP } from './config.js';

function steerToward(state, target) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const wanted = Math.atan2(dy, dx);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-1, Math.min(1, diff * 2.4));
  const speed = Math.hypot(ship.vx, ship.vy);
  const brakeDistance = (speed * speed) / (2 * 120);
  const thrust = Math.abs(diff) < 0.5 && dist > target.radius + 60 + brakeDistance;
  const reverse = dist < target.radius + 160 && speed > 55;
  return { thrust, reverse, turn };
}

function autopilot(state, target) {
  const dist = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
  const inScanRange = dist < target.radius + 100;
  return {
    controls: steerToward(state, target),
    actions: { scan: inScanRange, bank: false, refuel: false, repair: false },
  };
}

function flyTo(state, target, maxSeconds) {
  for (let i = 0; i < maxSeconds / STEP; i += 1) {
    if (target.scanned) return true;
    const { controls, actions } = autopilot(state, target);
    stepGame(state, controls, actions, STEP);
    if (state.screen === SCREEN_OVER) return false;
  }
  return target.scanned;
}

function pickTarget(state, prefer) {
  const candidates = state.sector.bodies.filter((b) => !b.scanned && b.kind !== 'station' && b.kind !== 'depot' && (b.kind !== 'cache' || b.revealed));
  candidates.sort((a, b) => prefer(a) - prefer(b));
  return candidates[0] ?? null;
}

const byDistance = (state) => (b) => Math.hypot(b.x - state.ship.x, b.y - state.ship.y);

/**
 * Stage the named scene in `state` and return the screen to show. The sim
 * is left paused on the staged frame so a screenshot catches it exactly.
 */
export function stageShot(name, state) {
  state.screen = SCREEN_PLAY;
  state.events.length = 0;

  if (name === 'chart') {
    // Two surveys in, chart open: routes, discoveries and the fuel ring.
    let target = pickTarget(state, byDistance(state));
    if (target) flyTo(state, target, 90);
    target = pickTarget(state, byDistance(state));
    if (target) flyTo(state, target, 90);
    state.screen = SCREEN_CHART;
    return state.screen;
  }

  if (name === 'find') {
    // Fly the whisper chain to the cache and stop on the discovery frame.
    const whisperer = state.sector.bodies.find((b) => b.whisper);
    if (whisperer) flyTo(state, whisperer, 150);
    if (state.sector.cache) flyTo(state, state.sector.cache, 180);
    return state.screen;
  }

  if (name === 'debrief') {
    // A full sortie: survey outward, then run home and bank before the clock.
    for (let leg = 0; leg < 3; leg += 1) {
      const target = pickTarget(state, byDistance(state));
      if (!target || !flyTo(state, target, 110)) break;
    }
    for (let i = 0; i < 200 / STEP && state.screen === SCREEN_PLAY; i += 1) {
      const home = state.sector.home;
      const dist = Math.hypot(home.x - state.ship.x, home.y - state.ship.y);
      const { controls } = autopilot(state, home);
      stepGame(state, controls, { scan: false, bank: dist < home.radius + 60, refuel: false, repair: false }, STEP);
      if (state.bankedData > 0) break;
    }
    state.timeLeft = Math.min(state.timeLeft, 0.01);
    stepGame(state, { thrust: false, reverse: false, turn: 0 }, { scan: false, bank: false, refuel: false, repair: false }, STEP);
    return state.screen;
  }

  // cover: log one quick find first, then burn toward a handsome world and
  // freeze mid-scan, flame lit — ship, planet, resources and log in one frame.
  const firstFind = pickTarget(state, byDistance(state));
  if (firstFind) flyTo(state, firstFind, 90);
  const pretty = pickTarget(state, (b) => (b.kind === 'gasgiant' || b.kind === 'ocean' ? -10000 : 0) + Math.hypot(b.x - state.ship.x, b.y - state.ship.y));
  if (pretty) {
    for (let i = 0; i < 160 / STEP; i += 1) {
      const { controls, actions } = autopilot(state, pretty);
      stepGame(state, controls, actions, STEP);
      if (state.ship.scanning === pretty && state.ship.scanProgress > 0.45) {
        state.ship.thrusting = true;
        break;
      }
      if (pretty.scanned) break;
    }
  }
  return state.screen;
}
