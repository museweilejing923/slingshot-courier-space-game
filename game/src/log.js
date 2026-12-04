// log.js — the discovery log and planet atlas. Every launch, scan, find and
// delivery writes a dated entry; the newest entry is flagged fresh so the
// panel can highlight where the latest discovery landed.

import { PLANETS, START } from './config.js';

export function currentDay(state) {
  return START.days - state.daysLeft + 1;
}

/** Append a log entry stamped with the current day; only the newest is fresh. */
export function addLog(state, icon, text) {
  for (const entry of state.log) entry.fresh = false;
  state.log.push({ day: currentDay(state), icon, text, fresh: true });
  return state.log[state.log.length - 1];
}

/** The newest n entries, newest first, for the side panel. */
export function logLines(state, n) {
  return state.log.slice(-n).reverse();
}

/**
 * Atlas rows for the settlement grid: every planet with its visited stamp,
 * and Aurum shown locked until a star chart reveals it.
 */
export function atlasEntries(state) {
  return PLANETS.map((planet) => {
    const ps = state.planetState[planet.id];
    return {
      planet,
      visited: Boolean(ps && ps.visited),
      stamped: Boolean(ps && ps.visited),
      locked: Boolean(planet.hidden && !state.aurumUnlocked),
      spotsLeft: ps ? ps.spotsLeft : START.spotsPerPlanet,
    };
  });
}

export function atlasStampedCount(state) {
  return atlasEntries(state).filter((e) => e.stamped).length;
}
