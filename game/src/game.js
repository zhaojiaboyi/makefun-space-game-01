// The mission rules: scanning worlds, weathering hazards, banking survey
// data at Port Meridian, and the clock that turns every route into a choice.

import { ECONOMY, MISSION_SECONDS, SHIP } from './config.js';
import { buildSector, describeBody } from './universe.js';
import { makeShip, shipSpeed, stepShip } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CHART = 'chart';
export const SCREEN_OVER = 'over';

export function makeGame(seed) {
  const sector = buildSector(seed);
  const ship = makeShip(sector.home.x, sector.home.y - sector.home.radius - 60);
  return {
    seed,
    sector,
    ship,
    screen: SCREEN_TITLE,
    time: 0,
    timeLeft: MISSION_SECONDS,
    data: 0,
    credits: 40,
    bankedData: 0,
    bankedCredits: 0,
    discoveries: 0,
    overReason: '',
    events: [],
  };
}

function clockText(state) {
  const t = Math.floor(state.time);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

function emit(state, type, text, kind = '') {
  state.events.push({ type, text, kind, at: clockText(state) });
}

function nearestScannable(state) {
  let best = null;
  for (const body of state.sector.bodies) {
    if (body.scanned || body.kind === 'station' || body.kind === 'depot') continue;
    if (body.kind === 'cache' && !body.revealed) continue;
    const d = Math.hypot(state.ship.x - body.x, state.ship.y - body.y);
    if (d < body.radius + SHIP.scanRangePad && (!best || d < best.d)) best = { body, d };
  }
  return best ? best.body : null;
}

function finishScan(state, body) {
  body.scanned = true;
  state.discoveries += 1;
  state.data += body.data;
  let extra = '';
  if (body.fuelCrystal > 0) {
    state.ship.fuel = Math.min(SHIP.fuelMax, state.ship.fuel + body.fuelCrystal);
    extra += ` Fuel crystals +${body.fuelCrystal}.`;
  }
  if (body.salvage > 0) {
    state.credits += body.salvage;
    extra += ` Salvage +${body.salvage} cr.`;
  }
  emit(state, 'discovery', `Scanned ${body.name} — ${describeBody(body)}. +${body.data} data.${extra}`, 'find');
  if (body.whisper && state.sector.cache && !state.sector.cache.revealed) {
    state.sector.cache.revealed = true;
    emit(state, 'signal', `A whisper in the static: something is broadcasting from ${state.sector.cache.name}. Marked on your chart.`, 'signal');
  }
  if (body.kind === 'cache') {
    state.data += ECONOMY.artifactBonus;
    emit(state, 'artifact', `The cache holds a pre-collapse survey core. +${ECONOMY.artifactBonus} data.`, 'find');
  }
}

function dockAt(state, body, actions) {
  if (body.kind === 'station') {
    if (actions.bank && (state.data > 0 || state.credits > 0)) {
      state.bankedData += state.data;
      state.bankedCredits += state.credits;
      emit(state, 'bank', `Docked at Port Meridian. Banked ${state.data} data and ${state.credits} cr.`, 'bank');
      state.data = 0;
      state.credits = 0;
    }
    if (actions.refuel && state.ship.fuel < SHIP.fuelMax) {
      state.ship.fuel = SHIP.fuelMax;
      emit(state, 'refuel', 'Tanks topped off at Port Meridian. No charge for the home fleet.', 'bank');
    }
    if (actions.repair && state.ship.hull < SHIP.hullMax) {
      const need = Math.ceil(SHIP.hullMax - state.ship.hull);
      const cost = Math.min(state.credits, Math.ceil(need * ECONOMY.repairPricePerPoint));
      const points = Math.floor(cost / ECONOMY.repairPricePerPoint);
      if (points > 0) {
        state.credits -= cost;
        state.ship.hull = Math.min(SHIP.hullMax, state.ship.hull + points);
        emit(state, 'repair', `Hull patched +${points} for ${cost} cr.`, 'bank');
      }
    }
  } else if (body.kind === 'depot' && actions.refuel && state.ship.fuel < SHIP.fuelMax) {
    const need = Math.ceil(SHIP.fuelMax - state.ship.fuel);
    const cost = Math.min(state.credits, Math.ceil(need * ECONOMY.refuelPricePerUnit));
    const units = Math.floor(cost / ECONOMY.refuelPricePerUnit);
    if (units > 0) {
      state.credits -= cost;
      state.ship.fuel = Math.min(SHIP.fuelMax, state.ship.fuel + units);
      emit(state, 'refuel', `Bought ${units} fuel at ${body.name} for ${cost} cr.`, 'bank');
    } else {
      emit(state, 'warn', 'No credits for fuel. Survey something and sell the salvage.', 'warn');
    }
  }
}

/**
 * Advance the mission one step. `controls` steers the ship; `actions` holds
 * the momentary verbs: { scan, bank, refuel, repair }. Events for the log
 * and banner collect in state.events for the caller to drain.
 */
export function stepGame(state, controls, actions, dt) {
  if (state.screen !== SCREEN_PLAY && state.screen !== SCREEN_CHART) return;
  state.time += dt;
  state.timeLeft -= dt;

  // Nebula dust brakes the ship; everywhere else the drift is nearly free.
  let dragFactor = 1;
  for (const body of state.sector.bodies) {
    if (body.kind !== 'nebula') continue;
    if (Math.hypot(state.ship.x - body.x, state.ship.y - body.y) < body.radius) dragFactor = 6;
  }
  const burned = stepShip(state.ship, controls, dt, dragFactor);
  state.ship.fuel = Math.max(0, state.ship.fuel - burned);

  // Hazards tax the hull while you linger inside them.
  for (const body of state.sector.bodies) {
    if (!body.hazard) continue;
    if (Math.hypot(state.ship.x - body.x, state.ship.y - body.y) < body.radius) {
      state.ship.hull -= body.hazard * dt;
      if (!body.warnedAt || state.time - body.warnedAt > 4) {
        body.warnedAt = state.time;
        emit(state, 'hurt', body.kind === 'pulsar' ? 'Radiation spiking off the pulsar — hull taking it.' : 'Debris strikes on the hull. Keep moving.', 'warn');
      }
    }
  }

  // Scanning: hold position near a body and let the sweep finish.
  const target = nearestScannable(state);
  if (actions.scan && target && state.ship.fuel > 0) {
    if (state.ship.scanning !== target) { state.ship.scanning = target; state.ship.scanProgress = 0; }
    state.ship.scanProgress += dt / target.scanSeconds;
    state.ship.fuel = Math.max(0, state.ship.fuel - SHIP.fuelPerSecondScan * dt);
    if (state.ship.scanProgress >= 1) {
      finishScan(state, target);
      state.ship.scanning = null;
      state.ship.scanProgress = 0;
    }
  } else {
    state.ship.scanning = null;
    state.ship.scanProgress = 0;
  }

  // Docking verbs fire at the station and the buoys.
  for (const body of state.sector.bodies) {
    if (body.kind !== 'station' && body.kind !== 'depot') continue;
    if (Math.hypot(state.ship.x - body.x, state.ship.y - body.y) < body.radius + SHIP.dockRangePad) {
      dockAt(state, body, actions);
    }
  }

  // Endings.
  if (state.ship.hull <= 0) endMission(state, 'The hull gave out among the hazards. The beacon still blinks where the ship went quiet.');
  else if (state.timeLeft <= 0) endMission(state, 'The survey window closed. Whatever was not banked at Port Meridian is lost with the tide.');
  else if (state.ship.fuel <= 0 && shipSpeed(state.ship) < 4) endMission(state, 'Out of fuel and drifting. A tug will find the ship eventually; the data aboard will not wait.');
}

function endMission(state, reason) {
  state.screen = SCREEN_OVER;
  state.overReason = reason;
  emit(state, 'end', reason, 'warn');
}

/** The one-line hint under the ship: what this moment asks of the player. */
export function contextPrompt(state) {
  if (state.screen !== SCREEN_PLAY) return '';
  for (const body of state.sector.bodies) {
    if ((body.kind === 'station' || body.kind === 'depot') && Math.hypot(state.ship.x - body.x, state.ship.y - body.y) < body.radius + SHIP.dockRangePad) {
      return body.kind === 'station'
        ? 'E — bank data & credits · R — refuel (free) · T — repair hull'
        : 'R — buy fuel';
    }
  }
  const target = nearestScannable(state);
  if (target) return state.ship.scanning ? `Scanning ${target.name}… hold F` : `Hold F to scan ${target.name}`;
  if (state.ship.fuel < 22) return 'Fuel low — the orange arrow points home';
  return '';
}

export function missionScore(state) {
  return state.bankedData * ECONOMY.dataValue + state.bankedCredits;
}
