// flight.js — launching, thrust and drift along a plotted route. The ship
// rides the route's arc, accelerates through the slingshot bend, sheds thrust
// particles, and may meet a drift event mid-flight: solar wind, debris, or an
// anomaly signal that points at the hidden world.

import { nextRandom, planetById } from './config.js';
import { applyDiscoveryEffect, discoveryById } from './discoveries.js';
import { addLog } from './log.js';
import { priceRoute, routeArcAngle, routeArcPoint } from './star-map.js';

/** Final fuel price of a route, tuning and storm included (see star-map). */
export function routeFuelCost(route, state) {
  return priceRoute(route, state);
}

export function canAffordRoute(state, route) {
  return state.fuel >= routeFuelCost(route, state) && state.daysLeft >= route.days;
}

const EVENT_CHANCE = { direct: 0.12, slingshot: 0.18, drift: 0.25 };

/**
 * Chance a route meets a mid-flight event. Drifts are the risky coast at
 * 25%, but a rigged solar sail rides steady wind and halves that to 12%.
 */
export function eventChanceFor(route, state) {
  if (route.kind === 'drift') return state && state.solarSail ? 0.12 : EVENT_CHANCE.drift;
  return EVENT_CHANCE[route.kind] ?? 0.15;
}

/**
 * Launch along a route: pay fuel and days up front, start the flight clock,
 * and log the departure. A storm forecast burns down one trip per launch.
 */
export function launchFlight(state, route) {
  const cost = routeFuelCost(route, state);
  state.fuel -= cost;
  state.daysLeft -= route.days;
  if (state.stormTurns > 0) state.stormTurns -= 1;
  state.flight = {
    route,
    t: 0,
    duration: 2.4,
    particles: [],
    eventAt: 0.4 + nextRandom(state) * 0.25,
    eventDone: false,
    boosted: false,
    fromId: route.fromId,
    toId: route.toId,
  };
  state.mode = 'flight';
  const dest = route.toId === 'station' ? 'Home Station' : planetById(route.toId)?.name ?? route.toId;
  const via = route.viaId ? ` via ${planetById(route.viaId)?.name}` : '';
  addLog(state, '➤', `Launched ${route.kind} to ${dest}${via} (−${cost} fuel, ${route.days}d).`);
  return state.flight;
}

/** Ship position and heading for the renderer, mid-flight or parked. */
export function shipPose(state) {
  if (state.flight) {
    const { route, t } = state.flight;
    const pos = routeArcPoint(route, t);
    return { x: pos.x, y: pos.y, angle: routeArcAngle(route, t), flying: true };
  }
  return null;
}

/** True while the ship is inside the slingshot boost window around the bend. */
export function isBoosting(flight) {
  if (!flight || flight.route.kind !== 'slingshot' || !flight.route.viaId) return false;
  return Math.abs(flight.t - flight.route.viaT) < 0.13;
}

/**
 * A mid-flight drift event. Solar wind tops up the tank, debris costs fuel,
 * and an anomaly signal becomes a discovery clue — a star chart while Aurum
 * is still hidden, salvage credits afterwards.
 */
export function flightEvent(state) {
  const roll = nextRandom(state);
  if (roll < 0.4) {
    state.fuel = Math.min(state.fuelMax, state.fuel + 6);
    addLog(state, '☀', 'Solar wind caught the sails: +6 fuel.');
    state.banner = { text: 'SOLAR WIND', sub: '+6 FUEL', until: state.time + 2.5 };
    return { type: 'solar-wind' };
  }
  if (roll < 0.7) {
    state.fuel = Math.max(0, state.fuel - 5);
    addLog(state, '⚠', 'Debris strike on the drift: −5 fuel.');
    state.banner = { text: 'DEBRIS STRIKE', sub: '−5 FUEL', until: state.time + 2.5 };
    return { type: 'debris' };
  }
  if (!state.aurumUnlocked) {
    const chart = discoveryById('star-chart');
    const summary = applyDiscoveryEffect(state, chart, null);
    addLog(state, '✦', `Anomaly signal decoded: ${summary}.`);
    state.banner = { text: 'ANOMALY SIGNAL', sub: 'STAR CHART FRAGMENT — AURUM REVEALED', until: state.time + 3 };
    return { type: 'anomaly', discovery: chart };
  }
  state.credits += 15;
  addLog(state, '✦', 'Anomaly signal traced to salvage: +15 credits.');
  state.banner = { text: 'ANOMALY SIGNAL', sub: '+15 CREDITS SALVAGE', until: state.time + 2.5 };
  return { type: 'anomaly' };
}

/**
 * Advance the flight by dt seconds: move along the arc (faster through the
 * slingshot bend), shed thrust particles, fire the drift event at its mark,
 * and report arrival when the arc completes.
 */
export function stepFlight(state, dt) {
  const flight = state.flight;
  if (!flight) return false;
  const boost = isBoosting(flight);
  flight.boosted = boost;
  flight.t += (dt / flight.duration) * (boost ? 1.7 : 1);

  const pose = shipPose(state);
  if (pose) {
    const back = pose.angle + Math.PI;
    flight.particles.push({
      x: pose.x + Math.cos(back) * 14,
      y: pose.y + Math.sin(back) * 14,
      vx: Math.cos(back) * (boost ? 90 : 55),
      vy: Math.sin(back) * (boost ? 90 : 55),
      life: 0.55,
      maxLife: 0.55,
    });
  }
  for (const p of flight.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  flight.particles = flight.particles.filter((p) => p.life > 0);

  if (!flight.eventDone && flight.t >= flight.eventAt) {
    flight.eventDone = true;
    if (nextRandom(state) < eventChanceFor(flight.route, state)) {
      flightEvent(state);
    }
  }

  if (flight.t >= 1) {
    flight.t = 1;
    return true;
  }
  return false;
}

/** Finish a flight: park the ship at the destination node. */
export function arriveFlight(state) {
  const flight = state.flight;
  if (!flight) return null;
  state.location = flight.toId;
  state.flight = null;
  state.targetId = null;
  state.routes = [];
  state.selectedRouteIndex = 1;
  return flight.toId;
}
