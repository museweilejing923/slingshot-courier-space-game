// config.js — world constants for Slingshot Courier: the star map layout, the
// nine charted planets plus the hidden world Aurum, route kinds, discovery
// definitions, starting resources, and the seeded random source every system
// shares so a run is reproducible from its seed.

export const WORLD = {
  width: 1280,
  height: 720,
  hud: { x: 0, y: 0, w: 1280, h: 76 },
  map: { x: 16, y: 88, w: 928, h: 460 },
  cards: { x: 24, y: 560, w: 912, h: 140 },
  logPanel: { x: 960, y: 88, w: 304, h: 616 },
};

export const STATION = {
  id: 'station',
  name: 'Home Station',
  x: 480,
  y: 335,
  radius: 22,
};

// Ring radii around the station, drawn as faint orbit guides on the map.
export const RINGS = [
  { tier: 1, radius: 122, label: 'NEAR RING' },
  { tier: 2, radius: 214, label: 'MIDDLE RING' },
  { tier: 3, radius: 298, label: 'FAR RING' },
];

// sampleValue is credits per sample; yieldMin..yieldMax is samples per find.
// Farther planets pay more and hide more discoveries, but cost more fuel.
export const PLANETS = [
  {
    id: 'verdant', name: 'Verdant', tier: 1, x: 557, y: 243, radius: 30,
    colors: { base: '#2fae5f', accent: '#8fe388', band: '#1c7a44' },
    sampleValue: 12, yieldMin: 1, yieldMax: 2, hazard: 'pollen squall',
    blurb: 'A green oasis world of shallow seas and reed continents.',
  },
  {
    id: 'rustfall', name: 'Rustfall', tier: 1, x: 385, y: 455, radius: 28,
    colors: { base: '#c96a2e', accent: '#f0a35e', band: '#8f4420' },
    sampleValue: 10, yieldMin: 1, yieldMax: 2, hazard: 'dust devil',
    blurb: 'Oxide deserts and the rusted ribs of old landing craft.',
  },
  {
    id: 'pale-moon', name: 'Pale Moon', tier: 1, x: 390, y: 318, radius: 24,
    colors: { base: '#aebfd4', accent: '#e8f1fb', band: '#7e93ad' },
    sampleValue: 14, yieldMin: 1, yieldMax: 2, hazard: 'regolith slide',
    blurb: 'A quiet cratered moon that keeps perfect survey records.',
  },
  {
    id: 'ember', name: 'Ember', tier: 2, x: 295, y: 180, radius: 34,
    colors: { base: '#d94f30', accent: '#ffb347', band: '#8f2a1c' },
    sampleValue: 22, yieldMin: 1, yieldMax: 3, hazard: 'ash eruption',
    blurb: 'Volcanic plains where obsidian samples cool in the wind.',
  },
  {
    id: 'tideglass', name: 'Tideglass', tier: 2, x: 705, y: 330, radius: 36,
    colors: { base: '#1f9db8', accent: '#7fe7f2', band: '#14657e' },
    sampleValue: 26, yieldMin: 2, yieldMax: 3, hazard: 'glass tide',
    blurb: 'A world ocean under a crust of tidal glass, singing at dawn.',
  },
  {
    id: 'graveyard', name: 'Graveyard', tier: 2, x: 545, y: 465, radius: 30,
    colors: { base: '#7d7396', accent: '#c3b8e8', band: '#4c4364' },
    sampleValue: 20, yieldMin: 1, yieldMax: 3, hazard: 'tumbling debris',
    blurb: 'A slow reef of dead stations; salvage crews mark safe lanes.',
  },
  {
    id: 'cryo', name: 'Cryo', tier: 3, x: 180, y: 360, radius: 36,
    colors: { base: '#9fd4ef', accent: '#ffffff', band: '#5d97c4' },
    sampleValue: 42, yieldMin: 2, yieldMax: 3, hazard: 'ice quake',
    blurb: 'A frozen ocean world; core samples ring like bells.',
  },
  {
    id: 'stormking', name: 'Stormking', tier: 3, x: 735, y: 158, radius: 46,
    colors: { base: '#d9a441', accent: '#ffe9a8', band: '#a06a24' },
    sampleValue: 48, yieldMin: 2, yieldMax: 3, hazard: 'cyclone wall',
    blurb: 'A ringed giant whose storms throw charged crystals skyward.',
  },
  {
    id: 'relic', name: 'Relic', tier: 3, x: 250, y: 450, radius: 34,
    colors: { base: '#b04fc9', accent: '#f0a8ff', band: '#6d2a86' },
    sampleValue: 55, yieldMin: 1, yieldMax: 3, hazard: 'signal static',
    blurb: 'Ruined arcologies hum with a signal nobody can translate.',
  },
  {
    id: 'aurum', name: 'Aurum', tier: 3, x: 805, y: 425, radius: 32, hidden: true,
    colors: { base: '#e8b91f', accent: '#fff3b0', band: '#a67c0a' },
    sampleValue: 180, yieldMin: 2, yieldMax: 3, hazard: 'solar flare',
    blurb: 'The golden core world, hidden until a star chart reveals it.',
  },
];

export const ROUTE_KINDS = {
  direct: { kind: 'direct', label: 'DIRECT', tagline: 'FASTEST · FULL PRICE' },
  slingshot: { kind: 'slingshot', label: 'SLINGSHOT', tagline: 'BEND FOR A DISCOUNT' },
  drift: { kind: 'drift', label: 'DRIFT', tagline: 'CHEAPEST · SLOW · RISKY' },
};

export const DISCOVERIES = [
  { id: 'crystal-reef', name: 'Crystal Reef', icon: '◆', desc: '+3 samples straight into the hold' },
  { id: 'star-chart', name: 'Star Chart Fragment', icon: '✦', desc: 'The hidden world Aurum is revealed' },
  { id: 'engine-tuning', name: 'Engine Tuning', icon: '⚙', desc: 'Every slingshot discount deepens by 8%' },
  { id: 'storm-forecast', name: 'Storm Forecast', icon: '☁', desc: 'Direct routes +30% for 2 trips; slingshots stay cheap' },
  { id: 'cargo-pod', name: 'Cargo Pod', icon: '▣', desc: 'Cargo capacity +2' },
  { id: 'fuel-scoop', name: 'Fuel Scoop', icon: '⛽', desc: '+25 fuel scooped from the upper air' },
  { id: 'ancient-beacon', name: 'Ancient Beacon', icon: '♜', desc: '+40 credits from a grateful archive' },
  { id: 'ice-vein', name: 'Ice Vein', icon: '❄', desc: '+2 samples of bell-clear ice' },
  { id: 'solar-sail', name: 'Solar Sail', icon: '☀', desc: 'Drift routes take 1 fewer day and meet half as many events' },
];

export const START = {
  fuel: 100,
  fuelMax: 120,
  cargoCap: 6,
  credits: 40,
  days: 30,
  deliveriesGoal: 6,
  spotsPerPlanet: 3,
};

export function planetById(id) {
  return PLANETS.find((p) => p.id === id) ?? null;
}

export function discoveryDefById(id) {
  return DISCOVERIES.find((d) => d.id === id) ?? null;
}

/** mulberry32: a tiny deterministic PRNG factory. seededRandom(7)() is stable. */
export function seededRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The run's next random value: seeded by (seed, counter) so replays match. */
export function nextRandom(state) {
  state.rngCounter += 1;
  return seededRandom((state.seed * 1000003 + state.rngCounter * 97) >>> 0)();
}

export function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
