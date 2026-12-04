// discoveries.js — planet scanning and the discoveries that change the next
// decision. Each planet hides three survey spots; a scan reveals one: samples
// for the hold, a hazard that costs fuel or a day, or a discovery such as a
// star chart (reveals Aurum), engine tuning (deeper slingshot discounts) or
// a storm forecast (direct routes get dearer, slingshots stay cheap).

import { DISCOVERIES, discoveryDefById, planetById } from './config.js';
import { collectSamples } from './cargo.js';
import { addLog } from './log.js';

export function discoveryById(id) {
  return discoveryDefById(id);
}

/** Discoveries that can still be rolled under the current state. */
export function availableDiscoveries(state) {
  return DISCOVERIES.filter((d) => {
    if (d.id === 'star-chart') return !state.aurumUnlocked;
    if (d.id === 'engine-tuning') return state.engineTuning < 3;
    if (d.id === 'cargo-pod') return state.cargoCap < 12;
    if (d.id === 'storm-forecast') return state.stormTurns === 0;
    if (d.id === 'solar-sail') return !state.solarSail;
    return true;
  });
}

export function rollDiscovery(state, planet, rng) {
  const pool = availableDiscoveries(state);
  if (pool.length === 0) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/**
 * Apply a discovery's effect and return the log-ready summary. Sample finds
 * draw their value from the planet being scanned.
 */
export function applyDiscoveryEffect(state, discovery, planet) {
  const here = planet ?? planetById(state.location) ?? { id: 'station', sampleValue: 15 };
  let summary = discovery.desc;
  if (discovery.id === 'crystal-reef') {
    const added = collectSamples(state, 3, here);
    summary = `+${added} samples from a crystal reef`;
  } else if (discovery.id === 'ice-vein') {
    const added = collectSamples(state, 2, here);
    summary = `+${added} samples of bell-clear ice`;
  } else if (discovery.id === 'star-chart') {
    state.aurumUnlocked = true;
    summary = 'Aurum, the golden world, is on the map';
  } else if (discovery.id === 'engine-tuning') {
    state.engineTuning += 1;
    summary = `Slingshot discounts deepen (tuning ${state.engineTuning}/3)`;
  } else if (discovery.id === 'storm-forecast') {
    state.stormTurns = 2;
    summary = 'Storm coming: direct +30% for 2 trips, slingshots cheap';
  } else if (discovery.id === 'cargo-pod') {
    state.cargoCap += 2;
    summary = `Cargo capacity grows to ${state.cargoCap}`;
  } else if (discovery.id === 'fuel-scoop') {
    state.fuel = Math.min(state.fuelMax, state.fuel + 25);
    summary = `Fuel scooped: tank at ${state.fuel}`;
  } else if (discovery.id === 'ancient-beacon') {
    state.credits += 40;
    summary = 'An archive pays +40 credits for the beacon data';
  } else if (discovery.id === 'solar-sail') {
    state.solarSail = true;
    summary = 'Solar sail rigged: drifts take 1 fewer day, events half as likely';
  }
  state.discoveriesOwned.push(discovery.id);
  return summary;
}

/**
 * Scan one survey spot on a planet. rng is a () => [0,1) source so probes
 * and replays are deterministic. Returns a result object describing the find.
 */
export function scanPlanet(state, planet, rng) {
  const ps = state.planetState[planet.id];
  if (!ps || ps.spotsLeft <= 0) {
    return { type: 'empty', planetId: planet.id };
  }
  ps.spotsLeft -= 1;
  ps.visited = true;
  const discoveryChance = planet.tier >= 3 ? 0.35 : 0.25;
  const hazardChance = 0.15;
  const roll = rng();

  if (roll < discoveryChance) {
    const discovery = rollDiscovery(state, planet, rng);
    if (discovery) {
      const summary = applyDiscoveryEffect(state, discovery, planet);
      addLog(state, discovery.icon, `${discovery.name} on ${planet.name}: ${summary}.`);
      state.banner = { text: `DISCOVERY: ${discovery.name.toUpperCase()}`, sub: summary, until: state.time + 3 };
      return { type: 'discovery', planetId: planet.id, discovery, summary };
    }
  }

  if (roll < discoveryChance + hazardChance) {
    const loseFuel = rng() < 0.5;
    if (loseFuel) {
      state.fuel = Math.max(0, state.fuel - 8);
      addLog(state, '⚠', `${planet.hazard} on ${planet.name}: −8 fuel.`);
      state.banner = { text: `HAZARD: ${planet.hazard.toUpperCase()}`, sub: '−8 FUEL', until: state.time + 2.5 };
      return { type: 'hazard', planetId: planet.id, cost: 'fuel', amount: 8 };
    }
    state.daysLeft -= 1;
    addLog(state, '⚠', `${planet.hazard} on ${planet.name}: −1 day.`);
    state.banner = { text: `HAZARD: ${planet.hazard.toUpperCase()}`, sub: '−1 DAY', until: state.time + 2.5 };
    return { type: 'hazard', planetId: planet.id, cost: 'days', amount: 1 };
  }

  const span = planet.yieldMax - planet.yieldMin + 1;
  const found = planet.yieldMin + Math.floor(rng() * span);
  const added = collectSamples(state, found, planet);
  if (added < found) {
    addLog(state, '◆', `Found ${found} samples on ${planet.name} — hold full, ${added} loaded.`);
    state.banner = { text: `+${added} SAMPLES`, sub: 'CARGO FULL — DELIVER AT HOME STATION', until: state.time + 2.5 };
  } else {
    addLog(state, '◆', `Scanned ${planet.name}: +${added} samples (${planet.sampleValue} cr each).`);
    state.banner = { text: `+${added} SAMPLES`, sub: `${planet.name.toUpperCase()} · ${planet.sampleValue} CREDITS EACH`, until: state.time + 2.5 };
  }
  return { type: 'sample', planetId: planet.id, found, added };
}
