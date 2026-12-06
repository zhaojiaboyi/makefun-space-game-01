// Driftward — tuning constants, the sector's palette, and the tables that name
// and price every kind of body a survey ship can find out there.

export const SECTOR = { width: 6400, height: 6400 };
export const STEP = 1 / 60;
export const MISSION_SECONDS = 360;

export const SHIP = {
  thrustAccel: 165,
  reverseAccel: 60,
  turnRate: 2.7,
  drag: 0.10,
  radius: 14,
  fuelMax: 100,
  hullMax: 100,
  fuelPerSecondThrust: 1.55,
  fuelPerSecondScan: 0.35,
  scanRangePad: 110,
  dockRangePad: 70,
};

export const ECONOMY = {
  refuelPricePerUnit: 0.6,
  repairPricePerPoint: 1.2,
  dataValue: 1,
  artifactBonus: 250,
};

export const COLORS = {
  ink: '#e8f4ff',
  dim: '#8fb3cc',
  accent: '#ffb454',
  good: '#6fe3a5',
  bad: '#ff6b6b',
  panel: 'rgba(8, 18, 32, 0.82)',
  panelEdge: 'rgba(120, 190, 240, 0.35)',
  deepSpace: '#04070f',
};

/** Every kind of body in the sector: how it is drawn, what a scan pays, what it costs. */
export const BODY_KINDS = {
  rocky:    { label: 'Rocky world',    data: [8, 16],   fuelChance: 0.35, salvage: [0, 20],  hazard: 0 },
  ocean:    { label: 'Ocean world',    data: [12, 22],  fuelChance: 0.25, salvage: [0, 15],  hazard: 0 },
  desert:   { label: 'Desert world',   data: [8, 14],   fuelChance: 0.45, salvage: [0, 25],  hazard: 0 },
  ice:      { label: 'Ice world',      data: [10, 18],  fuelChance: 0.55, salvage: [0, 10],  hazard: 0 },
  lava:     { label: 'Lava world',     data: [16, 28],  fuelChance: 0.15, salvage: [5, 30],  hazard: 1.2 },
  jungle:   { label: 'Jungle world',   data: [14, 24],  fuelChance: 0.30, salvage: [0, 20],  hazard: 0 },
  gasgiant: { label: 'Gas giant',      data: [18, 32],  fuelChance: 0.70, salvage: [0, 10],  hazard: 0 },
  moon:     { label: 'Moon',           data: [4, 8],    fuelChance: 0.20, salvage: [0, 12],  hazard: 0 },
  derelict: { label: 'Derelict hulk',  data: [6, 12],   fuelChance: 0.10, salvage: [30, 80], hazard: 0 },
  asteroids:{ label: 'Asteroid field', data: [10, 20],  fuelChance: 0.85, salvage: [5, 35],  hazard: 2.0 },
  pulsar:   { label: 'Pulsar',         data: [30, 50],  fuelChance: 0.00, salvage: [0, 0],   hazard: 3.5 },
  nebula:   { label: 'Nebula',         data: [12, 20],  fuelChance: 0.40, salvage: [0, 15],  hazard: 0 },
  cache:    { label: 'Signal cache',   data: [40, 60],  fuelChance: 0.50, salvage: [60, 140], hazard: 0 },
};

/** Name parts the sector generator stitches into chart names. */
export const NAME_PREFIX = ['Vey', 'Tor', 'Kel', 'Ash', 'Mir', 'Sol', 'Bran', 'Ond', 'Hes', 'Ul', 'Gar', 'Nim', 'Cor', 'Tal', 'Rho', 'Esk'];
export const NAME_SUFFIX = ['ara', 'is', 'on', 'ek', 'ume', 'ath', 'or', 'ia', 'une', 'esh', 'ax', 'il'];
export const SITE_TITLES = ['Glass Reef', 'The Anvil', 'Widow’s Veil', 'Ember Shoal', 'Hollow Crown', 'Salt Garden', 'The Long Dark', 'Pale Forge', 'Drift Chapel', 'Iron Orchard'];
