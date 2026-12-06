// shots.js — staged screenshot states. Each shot arranges real game state
// (resources, cargo, routes, log entries, atlas stamps) and freezes the
// animation clock, so the four marketing frames are honest renders of the
// same systems a player uses, reproducible from seed 7.

import { STATION, planetById } from './config.js';
import { gradeForScore, scoreRun } from './cargo.js';
import { addLog } from './log.js';
import { routesForTarget } from './star-map.js';

export const SHOT_NAMES = ['cover', 'map', 'scan', 'log'];

function setLog(state, entries) {
  state.log = [];
  for (const [day, icon, text] of entries) {
    const entry = addLog(state, icon, text);
    entry.day = day;
  }
}

function setCargo(state, planetId, n) {
  const planet = planetById(planetId);
  for (let i = 0; i < n; i++) state.cargo.push({ planetId, value: planet.sampleValue });
}

function markVisited(state, planetId, spotsLeft) {
  state.planetState[planetId].visited = true;
  state.planetState[planetId].spotsLeft = spotsLeft;
}

export function applyShot(state, shotName) {
  state.banner = null;
  state.scanAnim = { active: false, t: 0 };
  if (shotName === 'cover') {
    state.mode = 'title';
    state.time = 8;
    // heroT 0.65 parks the big courier on the giant's bright limb, clear
    // of the fuel badge below, the title block beside it, and the
    // controls line its exhaust flame would otherwise cross.
    state.heroT = 0.65;
    state.fuel = 74;
    state.credits = 160;
    state.daysLeft = 19;
    state.deliveries = 2;
    state.engineTuning = 1;
    state.discoveriesOwned = ['engine-tuning'];
    setCargo(state, 'tideglass', 2);
    setCargo(state, 'ember', 1);
    markVisited(state, 'verdant', 2);
    markVisited(state, 'rustfall', 3);
    markVisited(state, 'tideglass', 1);
    markVisited(state, 'ember', 2);
    setLog(state, [
      [4, '➤', 'Launched slingshot to Tideglass via Verdant (−26 fuel, 2d).'],
      [6, '◆', 'Scanned Tideglass: +3 samples (26 cr each).'],
      [11, '⚙', 'Engine Tuning on Ember: Slingshot discounts deepen (tuning 1/3).'],
    ]);
  } else if (shotName === 'map') {
    state.mode = 'map';
    state.time = 5;
    state.location = 'station';
    state.fuel = 88;
    state.credits = 96;
    state.daysLeft = 24;
    state.deliveries = 1;
    state.solarSail = true;
    state.discoveriesOwned = ['solar-sail'];
    markVisited(state, 'verdant', 1);
    markVisited(state, 'rustfall', 2);
    state.targetId = 'tideglass';
    state.routes = routesForTarget(STATION, planetById('tideglass'), state);
    state.selectedRouteIndex = 1;
    setLog(state, [
      [2, '◆', 'Scanned Verdant: +2 samples (12 cr each).'],
      [3, '▣', 'Delivered samples for +72 credits (delivery 1/6).'],
      [5, '☀', 'Solar Sail on Rustfall: drifts take 1 fewer day, events half as likely.'],
      [6, '➤', 'Plotting a course to Tideglass — samples pay 26 cr each.'],
    ]);
  } else if (shotName === 'scan') {
    state.mode = 'planet';
    // Time 3.4 swings the orbiting courier low over the disc's bright
    // limb: the enlarged ship stays clear of the banner above, the info
    // panel beside it, and the buttons below.
    state.time = 3.4;
    state.location = 'tideglass';
    state.fuel = 41;
    state.credits = 96;
    state.daysLeft = 16;
    state.deliveries = 2;
    state.discoveriesOwned = ['crystal-reef'];
    setCargo(state, 'ember', 1);
    setCargo(state, 'tideglass', 3);
    markVisited(state, 'verdant', 1);
    markVisited(state, 'rustfall', 1);
    markVisited(state, 'ember', 2);
    markVisited(state, 'tideglass', 1);
    state.scanAnim = { active: true, t: 0.45 };
    state.banner = { text: 'DISCOVERY: CRYSTAL REEF', sub: '+3 SAMPLES INTO THE HOLD', until: state.time + 999 };
    setLog(state, [
      [2, '◆', 'Scanned Verdant: +2 samples (12 cr each).'],
      [3, '▣', 'Delivered samples for +24 credits (delivery 1/6).'],
      [5, '◆', 'Scanned Rustfall: +2 samples (10 cr each).'],
      [6, '▣', 'Delivered samples for +20 credits (delivery 2/6).'],
      [8, '◆', 'Scanned Ember: +1 samples (22 cr each).'],
      [11, '➤', 'Launched slingshot to Tideglass via Verdant (−40 fuel, 2d).'],
      [13, '⚠', 'glass tide on Tideglass: −8 fuel.'],
      [14, '◆', 'Crystal Reef on Tideglass: +3 samples from a crystal reef.'],
    ]);
  } else if (shotName === 'log') {
    state.mode = 'settlement';
    state.time = 12;
    state.location = 'station';
    state.outcome = 'win';
    state.fuel = 58;
    state.credits = 640;
    state.daysLeft = 5;
    state.deliveries = 6;
    state.lastDelivery = 120;
    state.aurumUnlocked = true;
    state.engineTuning = 1;
    state.cargoCap = 8;
    state.discoveriesOwned = ['crystal-reef', 'star-chart', 'engine-tuning', 'cargo-pod', 'fuel-scoop'];
    markVisited(state, 'verdant', 0);
    markVisited(state, 'rustfall', 1);
    markVisited(state, 'pale-moon', 2);
    markVisited(state, 'ember', 1);
    markVisited(state, 'tideglass', 0);
    markVisited(state, 'graveyard', 2);
    markVisited(state, 'cryo', 1);
    markVisited(state, 'stormking', 0);
    state.finalScore = scoreRun(state);
    state.finalGrade = gradeForScore(state.finalScore);
    setLog(state, [
      [19, '✦', 'Star Chart Fragment on Cryo: Aurum, the golden world, is on the map.'],
      [20, '➤', 'Launched slingshot to Stormking via Tideglass (−38 fuel, 3d).'],
      [22, '◆', 'Scanned Stormking: +3 samples (48 cr each).'],
      [23, '⚙', 'Engine Tuning on Stormking: Slingshot discounts deepen (tuning 1/3).'],
      [23, '➤', 'Launched slingshot to Home Station via Tideglass (−30 fuel, 3d).'],
      [26, '▣', 'Delivered samples for +120 credits (delivery 6/6).'],
      [26, '★', 'Six deliveries complete — Courier Master!'],
    ]);
  }
  return state;
}
