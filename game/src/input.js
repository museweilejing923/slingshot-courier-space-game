// input.js — mouse and keyboard controls. Clicks are hit-tested against the
// same layout rects the renderer exports (route cards, buttons, planet
// discs), and every gesture is forwarded to the action functions in main.js.

import { STATION } from './config.js';
import { getButtons, getRouteCardRects } from './render.js';
import { visiblePlanets } from './star-map.js';

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

/** Attach all listeners. actions: start/selectTarget/chooseRoute/launch/scan/returnHome/viewMap/viewPlanet/restart/toggleMute. */
export function attachInput(canvas, getState, actions) {
  canvas.addEventListener('pointerdown', (event) => {
    const state = getState();
    const point = canvasPoint(canvas, event);
    for (const btn of getButtons(state)) {
      if (inside(point, btn)) {
        actions.button(btn.id);
        return;
      }
    }
    for (const card of getRouteCardRects(state)) {
      if (inside(point, card)) {
        actions.chooseRoute(card.index);
        return;
      }
    }
    if (state.mode === 'map') {
      for (const planet of visiblePlanets(state)) {
        if (Math.hypot(point.x - planet.x, point.y - planet.y) <= planet.radius + 14) {
          actions.selectTarget(planet.id);
          return;
        }
      }
      if (state.location !== 'station' && Math.hypot(point.x - STATION.x, point.y - STATION.y) <= STATION.radius + 16) {
        actions.selectTarget('station');
        return;
      }
    }
    if (state.mode === 'title') actions.start();
  });

  window.addEventListener('keydown', (event) => {
    const state = getState();
    const key = event.key;
    if (key === 'm' || key === 'M') {
      actions.toggleMute();
      return;
    }
    if (key === 'r' || key === 'R') {
      actions.restart();
      return;
    }
    if (state.mode === 'title') {
      if (key === 'Enter' || key === ' ') actions.start();
      return;
    }
    if (key === '1' || key === '2' || key === '3') {
      actions.chooseRoute(Number(key) - 1);
      return;
    }
    if (key === 'Enter') {
      if (state.mode === 'map') actions.launch();
      else if (state.mode === 'settlement') actions.restart();
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      if (state.mode === 'planet') actions.scan();
      return;
    }
    if (key.startsWith('Arrow')) {
      event.preventDefault();
      const dir = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
      actions.cycleTarget(dir);
    }
  });
}
