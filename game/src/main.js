// main.js — game state, the mode state machine (title / map / flight /
// planet / settlement), player actions, and the browser bootstrap. All rules
// live in the system modules; this file wires them to input, audio and the
// render loop. Shot mode freezes the clock and renders staged real state.

import { PLANETS, START, nextRandom, planetById } from './config.js';
import { checkWinLose, deliverCargo, gradeForScore, scoreRun } from './cargo.js';
import { scanPlanet } from './discoveries.js';
import { arriveFlight, canAffordRoute, isBoosting, launchFlight, stepFlight } from './flight.js';
import { addLog } from './log.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import { nodeById, routesForTarget, visiblePlanets } from './star-map.js';
import { initAudio, playBoost, playClick, playDeliver, playDiscovery, playHazard, playLaunch, playScan, setMuted } from './audio.js';
import { attachInput } from './input.js';

export function createGame(seed) {
  const planetState = {};
  for (const planet of PLANETS) {
    planetState[planet.id] = { spotsLeft: START.spotsPerPlanet, visited: false };
  }
  const state = {
    seed,
    rngCounter: 0,
    mode: 'title',
    time: 0,
    heroT: 0.62,
    fuel: START.fuel,
    fuelMax: START.fuelMax,
    cargo: [],
    cargoCap: START.cargoCap,
    credits: START.credits,
    daysLeft: START.days,
    deliveries: 0,
    location: 'station',
    targetId: null,
    routes: [],
    selectedRouteIndex: 1,
    flight: null,
    planetState,
    discoveriesOwned: [],
    engineTuning: 0,
    solarSail: false,
    stormTurns: 0,
    aurumUnlocked: false,
    log: [],
    outcome: null,
    banner: null,
    scanAnim: { active: false, t: 0 },
    lastDelivery: 0,
    finalScore: 0,
    finalGrade: 'D',
    muted: false,
    boostPlayed: false,
  };
  addLog(state, '➤', 'Courier run started: 6 deliveries in 30 days.');
  addLog(state, '◆', 'The near ring pays little; the far ring pays triple.');
  return state;
}

function enterSettlement(state) {
  state.mode = 'settlement';
  state.finalScore = scoreRun(state);
  state.finalGrade = gradeForScore(state.finalScore);
}

function settleIfEnded(state) {
  if (checkWinLose(state)) {
    enterSettlement(state);
    if (state.outcome === 'win') playDeliver();
    else playHazard();
    return true;
  }
  return false;
}

export function createActions(getState, setState, shotName) {
  const actions = {
    start() {
      const state = getState();
      if (state.mode !== 'title') return;
      initAudio();
      state.mode = 'map';
      playClick();
    },
    selectTarget(id) {
      const state = getState();
      if (state.mode !== 'map' || id === state.location) return;
      state.targetId = id;
      state.routes = routesForTarget(nodeById(state.location), nodeById(id), state);
      const affordable = state.routes.findIndex((r) => canAffordRoute(state, r));
      state.selectedRouteIndex = canAffordRoute(state, state.routes[1]) ? 1 : Math.max(0, affordable);
      playClick();
    },
    cycleTarget(dir) {
      const state = getState();
      if (state.mode !== 'map') return;
      const ids = visiblePlanets(state).map((p) => p.id).filter((id) => id !== state.location);
      if (state.location !== 'station') ids.push('station');
      if (ids.length === 0) return;
      const at = ids.indexOf(state.targetId);
      const next = ids[(at + dir + ids.length) % ids.length];
      actions.selectTarget(next);
    },
    chooseRoute(index) {
      const state = getState();
      if (state.mode === 'map' && state.routes[index]) {
        state.selectedRouteIndex = index;
        playClick();
      }
    },
    launch() {
      const state = getState();
      if (state.mode !== 'map') return;
      const route = state.routes[state.selectedRouteIndex];
      if (!route) return;
      if (!canAffordRoute(state, route)) {
        state.banner = {
          text: 'CANNOT LAUNCH',
          sub: state.fuel < route.fuel ? 'NOT ENOUGH FUEL FOR THIS ROUTE' : 'NOT ENOUGH DAYS FOR THIS ROUTE',
          until: state.time + 2.5,
        };
        playHazard();
        return;
      }
      initAudio();
      launchFlight(state, route);
      state.boostPlayed = false;
      playLaunch();
    },
    scan() {
      const state = getState();
      if (state.mode !== 'planet') return;
      const planet = planetById(state.location);
      if (!planet || state.planetState[planet.id].spotsLeft <= 0) return;
      const result = scanPlanet(state, planet, () => nextRandom(state));
      state.scanAnim = { active: true, t: 0 };
      if (result.type === 'discovery') playDiscovery();
      else if (result.type === 'hazard') playHazard();
      else playScan();
      settleIfEnded(state);
    },
    returnHome() {
      const state = getState();
      if (state.mode !== 'planet') return;
      state.mode = 'map';
      actions.selectTarget('station');
    },
    viewMap() {
      const state = getState();
      if (state.mode === 'planet') state.mode = 'map';
    },
    viewPlanet() {
      const state = getState();
      if (state.mode === 'map' && state.location !== 'station') state.mode = 'planet';
    },
    restart() {
      const old = getState();
      const fresh = createGame(old.seed);
      fresh.muted = old.muted;
      if (shotName) applyShot(fresh, shotName);
      setState(fresh);
      playClick();
    },
    toggleMute() {
      const state = getState();
      state.muted = !state.muted;
      setMuted(state.muted);
    },
    button(id) {
      if (id === 'start') actions.start();
      else if (id === 'launch') actions.launch();
      else if (id === 'scan') actions.scan();
      else if (id === 'return-home') actions.returnHome();
      else if (id === 'view-map') actions.viewMap();
      else if (id === 'planet') actions.viewPlanet();
      else if (id === 'restart') actions.restart();
    },
  };
  return actions;
}

export function updateGame(state, dt) {
  state.time += dt;
  if (state.scanAnim.active) {
    state.scanAnim.t += dt / 0.9;
    if (state.scanAnim.t >= 1.15) state.scanAnim.active = false;
  }
  if (state.mode === 'flight' && state.flight) {
    const arrived = stepFlight(state, dt);
    if (isBoosting(state.flight) && !state.boostPlayed) {
      state.boostPlayed = true;
      playBoost();
    }
    if (arrived) {
      const dest = arriveFlight(state);
      if (dest === 'station') {
        deliverCargo(state);
        playDeliver();
        if (!settleIfEnded(state)) state.mode = 'map';
      } else {
        const planet = planetById(dest);
        state.planetState[dest].visited = true;
        addLog(state, '➤', `Arrived at ${planet.name}. ${state.planetState[dest].spotsLeft} survey spots await.`);
        state.mode = 'planet';
        settleIfEnded(state);
      }
    }
  }
}

function statusText(state) {
  return `Slingshot Courier — ${state.mode} · fuel ${state.fuel}/${state.fuelMax} · cargo ${state.cargo.length}/${state.cargoCap} · credits ${state.credits} · days left ${Math.max(0, state.daysLeft)} · deliveries ${state.deliveries}/${START.deliveriesGoal}`;
}

if (typeof document !== 'undefined') {
  const params = new URLSearchParams(location.search);
  const shotName = params.get('shot');
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const dailySeed = Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
  const seed = Number.isFinite(seedParam) ? seedParam : shotName ? 7 : dailySeed;

  let state = createGame(seed);
  if (shotName) applyShot(state, shotName);

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  if (shotName) {
    // Screenshot staging: the canvas fills the frame exactly, no page chrome.
    document.getElementById('stage').style.padding = '0';
    document.getElementById('stage').style.minHeight = '0';
    status.style.display = 'none';
    canvas.style.width = '1280px';
    canvas.style.height = '720px';
    canvas.style.border = 'none';
    canvas.style.borderRadius = '0';
  }
  const actions = createActions(() => state, (next) => { state = next; }, shotName);
  attachInput(canvas, () => state, actions);

  render(ctx, state);
  status.textContent = statusText(state);

  let last = performance.now();
  const frame = (now) => {
    const dt = shotName ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    updateGame(state, dt);
    render(ctx, state);
    status.textContent = statusText(state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
