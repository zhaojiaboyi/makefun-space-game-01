// The sector generator: one seeded sky of named worlds, hazards, depots and
// one hidden signal cache, laid out so going further pays better.

import { BODY_KINDS, NAME_PREFIX, NAME_SUFFIX, SECTOR, SITE_TITLES } from './config.js';
import { makeRandom } from './random.js';

const PLANET_KINDS = ['rocky', 'ocean', 'desert', 'ice', 'lava', 'jungle', 'gasgiant'];
const MIN_SEPARATION = 620;

function chartName(random, used) {
  for (let tries = 0; tries < 40; tries += 1) {
    const name = `${random.pick(NAME_PREFIX)}${random.pick(NAME_SUFFIX)}-${random.int(2, 9)}`;
    if (!used.has(name)) { used.add(name); return name; }
  }
  return `Body ${used.size + 1}`;
}

function placeBody(random, placed, kind, radius, title) {
  for (let tries = 0; tries < 200; tries += 1) {
    const x = random.range(420, SECTOR.width - 420);
    const y = random.range(420, SECTOR.height - 420);
    if (placed.every((b) => Math.hypot(b.x - x, b.y - y) > MIN_SEPARATION)) {
      const body = { kind, x, y, radius, title: title ?? null };
      placed.push(body);
      return body;
    }
  }
  return null;
}

/**
 * Build the whole sector for `seed`: the home station, two fuel depots, a
 * spread of worlds worth the burn, hazards that tax the hull, and one signal
 * cache that stays hidden until a scan picks up its whisper.
 */
export function buildSector(seed) {
  const random = makeRandom(seed);
  const usedNames = new Set();
  const bodies = [];

  const home = { kind: 'station', name: 'Port Meridian', x: SECTOR.width / 2, y: SECTOR.height - 900, radius: 95 };
  bodies.push(home);

  const depots = [];
  for (const [dx, dy] of [[-1500, -1600], [1550, -1500]]) {
    const depot = { kind: 'depot', name: `Refuel Buoy ${depots.length + 1}`, x: home.x + dx, y: home.y + dy, radius: 46 };
    depots.push(depot);
    bodies.push(depot);
  }

  const add = (kind, radius, title) => {
    const body = placeBody(random, bodies, kind, radius, title);
    if (!body) return null;
    const spec = BODY_KINDS[kind];
    body.name = title ?? chartName(random, usedNames);
    body.data = random.int(spec.data[0], spec.data[1]);
    body.salvage = random.int(spec.salvage[0], spec.salvage[1]);
    body.fuelCrystal = random.chance(spec.fuelChance) ? random.int(14, 30) : 0;
    body.hazard = spec.hazard;
    body.scanSeconds = 1.6 + radius / 55;
    body.scanned = false;
    body.revealed = kind !== 'cache';
    body.hue = random.int(0, 359);
    body.spin = random.range(-0.05, 0.05);
    body.ringed = kind === 'gasgiant' && random.chance(0.6);
    body.bands = random.int(3, 6);
    body.spots = Array.from({ length: random.int(2, 5) }, () => ({
      angle: random.range(0, Math.PI * 2), dist: random.range(0.15, 0.7), size: random.range(0.12, 0.3),
    }));
    return body;
  };

  for (let i = 0; i < 9; i += 1) add(random.pick(PLANET_KINDS), random.range(52, 92));
  for (let i = 0; i < 3; i += 1) add('moon', random.range(26, 38));
  add('derelict', 44, SITE_TITLES[2]);
  add('derelict', 40);
  add('asteroids', 150, SITE_TITLES[3]);
  add('asteroids', 120);
  add('nebula', 190, SITE_TITLES[1]);
  add('pulsar', 60, SITE_TITLES[6]);
  const cache = add('cache', 36, SITE_TITLES[0]);

  // The cache whispers to whichever unscanned world lies nearest it: scanning
  // that world reveals the cache on the chart. A discovery that moves the route.
  let whisperer = null;
  if (cache) {
    for (const body of bodies) {
      if (body === cache || body.kind === 'station' || body.kind === 'depot') continue;
      const d = Math.hypot(body.x - cache.x, body.y - cache.y);
      if (!whisperer || d < whisperer.d) whisperer = { body, d };
    }
    if (whisperer) whisperer.body.whisper = true;
  }

  return { home, depots, bodies, cache, seed };
}

/** One-line flavour for a body, written when its scan completes. */
export function describeBody(body) {
  const lines = {
    rocky: 'iron-rich crust, quiet seismic hum',
    ocean: 'a single world-ocean under thin cloud',
    desert: 'dune seas and a buried riverbed',
    ice: 'fractured ice over a dark subsurface sea',
    lava: 'fresh basalt plains, still cooling',
    jungle: 'canopy to the horizon, heavy pollen drift',
    gasgiant: 'banded storms wider than the ship',
    moon: 'cratered regolith, nothing moving',
    derelict: 'a cold hulk, holds stripped long ago',
    asteroids: 'a slow tumble of ore and old ice',
    pulsar: 'a lighthouse beam sweeping the dark',
    nebula: 'dust lanes thick enough to brake against',
    cache: 'a sealed survey cache, beacon still warm',
  };
  return lines[body.kind] ?? 'unremarkable at this range';
}
