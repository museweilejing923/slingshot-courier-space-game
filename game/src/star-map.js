// star-map.js — star map geometry and route plotting. A direct route is a
// straight burn, a slingshot route bends around an assist planet's gravity
// well for a fuel discount set by geometry, and a drift route coasts a long
// lazy arc. Pricing lives here so the map, the flight system and the probes
// all read the same numbers.

import { PLANETS, STATION, clamp, planetById } from './config.js';

export function nodeById(id) {
  if (id === STATION.id) return STATION;
  return planetById(id);
}

export function distanceBetween(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.hypot(dx, dy);
}

/** Planets the player may target: Aurum stays hidden until a star chart. */
export function visiblePlanets(state) {
  return PLANETS.filter((p) => !p.hidden || state.aurumUnlocked);
}

export function directDaysFor(dist) {
  return dist > 240 ? 2 : 1;
}

/** Undiscounted direct fuel price for a leg, before storm surcharges. */
export function directBaseFuel(dist) {
  return Math.round(dist * 0.16) + 6;
}

/**
 * The best gravity-assist planet for a leg: a visible planet (not an endpoint)
 * whose projection falls along the leg, minimizing the perpendicular distance
 * to the straight line. A closer assist means a deeper slingshot discount.
 */
export function nearestAssistPlanet(from, to, state) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return null;
  let best = null;
  for (const planet of visiblePlanets(state)) {
    if (planet.id === from.id || planet.id === to.id) continue;
    const px = planet.x - from.x;
    const py = planet.y - from.y;
    const t = (px * dx + py * dy) / len2;
    if (t < 0.12 || t > 0.88) continue;
    const perp = Math.abs(px * dy - py * dx) / Math.sqrt(len2);
    if (best === null || perp < best.perpDist) {
      best = { planet, perpDist: perp, t };
    }
  }
  return best;
}

/**
 * Slingshot discount from geometry alone: 28% base plus up to 22% more when
 * the assist planet sits close to the straight line, capped at 50%.
 */
export function geometryDiscount(assist) {
  if (!assist) return 0.28;
  const closeness = clamp(1 - assist.perpDist / 160, 0, 1);
  return Math.min(0.5, 0.28 + 0.22 * closeness);
}

/** Control point so the quadratic arc skims the assist planet's gravity well. */
function slingshotControlPoint(from, to, assist) {
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  if (!assist) return { x: mid.x, y: mid.y - 60 };
  const { planet, t } = assist;
  // Skim point: the well's edge on the chord side of the assist planet.
  const nx = planet.x - mid.x;
  const ny = planet.y - mid.y;
  const nLen = Math.hypot(nx, ny) || 1;
  const skim = {
    x: planet.x - (nx / nLen) * (planet.radius + 10),
    y: planet.y - (ny / nLen) * (planet.radius + 10),
  };
  // Solve the quadratic Bezier control point that passes through skim at t.
  const u = 1 - t;
  const denom = 2 * t * u;
  return {
    x: (skim.x - u * u * from.x - t * t * to.x) / denom,
    y: (skim.y - u * u * from.y - t * t * to.y) / denom,
  };
}

/** A point on a route's quadratic arc at t in [0,1]. */
export function routeArcPoint(route, t) {
  const u = 1 - t;
  return {
    x: u * u * route.from.x + 2 * u * t * route.controlPoint.x + t * t * route.to.x,
    y: u * u * route.from.y + 2 * u * t * route.controlPoint.y + t * t * route.to.y,
  };
}

/** Heading angle of travel along a route's arc at t. */
export function routeArcAngle(route, t) {
  const a = routeArcPoint(route, Math.max(0, t - 0.01));
  const b = routeArcPoint(route, Math.min(1, t + 0.01));
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function baseRoute(kind, from, to) {
  const dist = distanceBetween(from, to);
  return {
    kind,
    fromId: from.id,
    toId: to.id,
    from: { x: from.x, y: from.y },
    to: { x: to.x, y: to.y },
    viaId: null,
    viaT: 0,
    controlPoint: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
    dist,
    baseFuel: directBaseFuel(dist),
    discount: 0,
    fuel: 0,
    days: directDaysFor(dist),
  };
}

export function directRoute(from, to) {
  return baseRoute('direct', from, to);
}

export function slingshotRoute(from, to, state) {
  const route = baseRoute('slingshot', from, to);
  const assist = nearestAssistPlanet(from, to, state);
  route.discount = geometryDiscount(assist);
  route.days += 1;
  if (assist) {
    route.viaId = assist.planet.id;
    route.viaT = assist.t;
  }
  route.controlPoint = slingshotControlPoint(from, to, assist);
  return route;
}

/**
 * Days a drift leg takes: the lazy arc costs 2 extra days, but a rigged
 * solar sail catches the wind and shaves 1 day off (never below 1). The
 * route card and the launch deduction both read route.days, so the number
 * the player sees is the number the flight charges.
 */
export function driftDaysFor(dist, state) {
  const base = directDaysFor(dist) + 2;
  return state && state.solarSail ? Math.max(1, base - 1) : base;
}

export function driftRoute(from, to, state) {
  const route = baseRoute('drift', from, to);
  route.days = driftDaysFor(route.dist, state);
  // A lazy arc bowing away from the station side of the chord.
  const mid = route.controlPoint;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  route.controlPoint = { x: mid.x - (dy / len) * 46, y: mid.y + (dx / len) * 46 };
  return route;
}

/**
 * Final fuel price of a route under the run's current conditions: engine
 * tuning deepens slingshot discounts (total cap 60%), and a storm forecast
 * surcharges direct routes by 30% while slingshots gain a further 10%.
 */
export function priceRoute(route, state) {
  if (route.kind === 'direct') {
    return Math.max(4, Math.round(route.baseFuel * (state.stormTurns > 0 ? 1.3 : 1)));
  }
  if (route.kind === 'drift') {
    return Math.max(3, Math.round(route.baseFuel * 0.45));
  }
  const totalDiscount = Math.min(
    0.6,
    route.discount + state.engineTuning * 0.08 + (state.stormTurns > 0 ? 0.1 : 0),
  );
  return Math.max(4, Math.round(route.baseFuel * (1 - totalDiscount)));
}

/** Effective discount a route card should advertise, 0..1. */
export function effectiveDiscount(route, state) {
  if (route.kind !== 'slingshot') return 0;
  return 1 - priceRoute(route, state) / route.baseFuel;
}

/** The three routes from one node to another, priced for the current state. */
export function routesForTarget(from, to, state) {
  const routes = [directRoute(from, to), slingshotRoute(from, to, state), driftRoute(from, to, state)];
  for (const route of routes) route.fuel = priceRoute(route, state);
  return routes;
}

/** Cheapest fuel price from a node back to Home Station (stranding check). */
export function cheapestRouteHome(from, state) {
  if (from.id === STATION.id) return 0;
  return Math.min(...routesForTarget(from, STATION, state).map((r) => r.fuel));
}
