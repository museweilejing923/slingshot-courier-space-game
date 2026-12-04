// cargo.js — samples, deliveries and the win/lose judgement. Samples carry
// the value of the planet they came from, so a far-ring haul is worth more
// than a near-ring one; delivering at Home Station sells the hold, refuels
// the ship, and counts toward the six deliveries that win the run.

import { START } from './config.js';
import { addLog } from './log.js';
import { cheapestRouteHome, nodeById } from './star-map.js';

export function cargoFree(state) {
  return state.cargoCap - state.cargo.length;
}

export function cargoValue(state) {
  return state.cargo.reduce((sum, s) => sum + s.value, 0);
}

/** Load up to n samples from a planet; returns how many actually fit. */
export function collectSamples(state, n, planet) {
  const added = Math.min(n, Math.max(0, cargoFree(state)));
  for (let i = 0; i < added; i++) {
    state.cargo.push({ planetId: planet.id, value: planet.sampleValue });
  }
  return added;
}

/**
 * Station refuel: a 20-credit service fee fills the tank to 100; a courier
 * who cannot pay is topped up to 60 on the house so the run can continue.
 */
export function refuelAtStation(state) {
  if (state.credits >= 20) {
    state.credits -= 20;
    state.fuel = 100;
    return { paid: 20, fuel: state.fuel };
  }
  state.fuel = Math.max(state.fuel, 60);
  return { paid: 0, fuel: state.fuel };
}

/**
 * Deliver the hold at Home Station: sell every sample, count the delivery
 * (only when the hold was non-empty), refuel, and log the sale.
 */
export function deliverCargo(state) {
  const value = cargoValue(state);
  const delivered = state.cargo.length > 0;
  state.credits += value;
  state.cargo = [];
  if (delivered) state.deliveries += 1;
  state.lastDelivery = value;
  const refuel = refuelAtStation(state);
  if (delivered) {
    addLog(state, '▣', `Delivered samples for +${value} credits (delivery ${state.deliveries}/${START.deliveriesGoal}).`);
  } else {
    addLog(state, '⛽', `Docked at Home Station. Refueled to ${refuel.fuel}.`);
  }
  return { value, delivered, refuel };
}

/**
 * Win at six deliveries. Lose when the days run out, or when stranded at a
 * planet without fuel for even the cheapest route home.
 */
export function checkWinLose(state) {
  if (state.outcome) return state.outcome;
  if (state.deliveries >= START.deliveriesGoal) {
    state.outcome = 'win';
  } else if (state.daysLeft <= 0) {
    state.outcome = 'rescue';
  } else if (state.location !== 'station') {
    const here = nodeById(state.location);
    const spotsLeft = state.planetState[state.location]?.spotsLeft ?? 0;
    // Stranded only once nothing is left to scan: a fuel scoop find can
    // still save a courier who is short of the cheapest route home.
    if (here && spotsLeft <= 0 && state.fuel < cheapestRouteHome(here, state)) {
      state.outcome = 'rescue';
    }
  }
  if (state.outcome === 'win') {
    addLog(state, '★', 'Six deliveries complete — Courier Master!');
  } else if (state.outcome === 'rescue') {
    addLog(state, '⚠', 'Rescue tugs haul the courier home.');
  }
  return state.outcome;
}

export function scoreRun(state) {
  const base = state.credits + state.deliveries * 50 + state.discoveriesOwned.length * 25;
  return base + (state.outcome === 'win' ? state.daysLeft * 5 : 0);
}

export function gradeForScore(score) {
  if (score >= 900) return 'S';
  if (score >= 700) return 'A';
  if (score >= 500) return 'B';
  if (score >= 320) return 'C';
  return 'D';
}
