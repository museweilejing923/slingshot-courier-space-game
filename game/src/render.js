// render.js — all Canvas 2D drawing for Slingshot Courier: the star map with
// gravity wells and bending route arcs, the courier ship, big-number HUD,
// the always-on discovery log, planet closeups with scan pulses, the cover
// hero shot, and the settlement atlas. Layout rects are exported so input
// hit-testing reads the same geometry the player sees.

import { PLANETS, RINGS, ROUTE_KINDS, START, STATION, WORLD, planetById, seededRandom } from './config.js';
import { cargoValue } from './cargo.js';
import { isBoosting, shipPose } from './flight.js';
import { atlasStampedCount, logLines } from './log.js';
import { effectiveDiscount, nodeById, routeArcAngle, routeArcPoint, visiblePlanets } from './star-map.js';

const C = {
  bg: '#050914', panel: '#0a1428', panelEdge: '#22355f',
  text: '#eaf2ff', dim: '#8fa8d8', cyan: '#37e0ff', green: '#5ee08a',
  amber: '#ffb347', red: '#ff6b6b', gold: '#ffd94d',
};

const STARS = (() => {
  const rng = seededRandom(20261204);
  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push({ x: rng() * WORLD.width, y: rng() * WORLD.height, r: 0.6 + rng() * 1.7, tw: rng() * 6.28 });
  }
  return stars;
})();

const HERO_ROUTE = {
  from: { x: 70, y: 530 },
  controlPoint: { x: 640, y: 500 },
  to: { x: 905, y: 150 },
};

function font(weight, size) {
  return `${weight} ${size}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function pill(ctx, x, y, text, fill, fg, size = 15) {
  ctx.save();
  ctx.font = font(700, size);
  const w = ctx.measureText(text).width + 22;
  roundRect(ctx, x, y, w, size + 13, (size + 13) / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + (size + 13) / 2 + 1);
  ctx.restore();
  return w;
}

export function getRouteCardRects(state) {
  if (state.mode !== 'map' || !state.routes || state.routes.length === 0) return [];
  return state.routes.map((route, i) => ({ x: 24 + i * 308, y: 562, w: 292, h: 92, route, index: i }));
}

export function getButtons(state) {
  if (state.mode === 'title') {
    return [{ id: 'start', x: 24, y: 598, w: 912, h: 62, label: 'LAUNCH THE COURIER RUN ▸' }];
  }
  if (state.mode === 'map' && state.routes && state.routes.length > 0) {
    const buttons = [{ id: 'launch', x: 24, y: 660, w: state.location === 'station' ? 912 : 560, h: 44, label: 'LAUNCH ▸  (ENTER)' }];
    if (state.location !== 'station') {
      buttons.push({ id: 'planet', x: 600, y: 660, w: 336, h: 44, label: 'SCAN THIS PLANET' });
    }
    return buttons;
  }
  if (state.mode === 'planet') {
    return [
      { id: 'scan', x: 24, y: 596, w: 400, h: 64, label: 'SCAN ▸  (SPACE)' },
      { id: 'return-home', x: 440, y: 596, w: 260, h: 64, label: 'RETURN HOME' },
      { id: 'view-map', x: 716, y: 596, w: 220, h: 64, label: 'STAR MAP' },
    ];
  }
  if (state.mode === 'settlement') {
    return [{ id: 'restart', x: 24, y: 648, w: 420, h: 52, label: 'NEW RUN ▸  (R)' }];
  }
  return [];
}

export function render(ctx, state) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  drawStarfield(ctx, state);
  drawHud(ctx, state);
  if (state.mode === 'settlement') {
    drawSettlement(ctx, state);
    return;
  }
  if (state.mode === 'title') drawCover(ctx, state);
  else if (state.mode === 'planet') drawPlanetCloseup(ctx, state);
  else drawStarMap(ctx, state);
  drawLogPanel(ctx, state);
  drawBanner(ctx, state);
}

export function drawStarfield(ctx, state) {
  for (const s of STARS) {
    const a = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(state.time * 1.6 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe2ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawHud(ctx, state) {
  ctx.fillStyle = '#081126';
  ctx.fillRect(0, 0, WORLD.width, WORLD.hud.h);
  ctx.fillStyle = C.panelEdge;
  ctx.fillRect(0, WORLD.hud.h - 2, WORLD.width, 2);
  ctx.textBaseline = 'alphabetic';

  const block = (x, label, value, color, sub) => {
    ctx.textAlign = 'left';
    ctx.font = font(700, 14);
    ctx.fillStyle = C.dim;
    ctx.fillText(label, x, 24);
    ctx.font = font(800, 34);
    ctx.fillStyle = color;
    ctx.fillText(value, x, 59);
    if (sub) {
      const valueWidth = ctx.measureText(value).width;
      ctx.font = font(600, 15);
      ctx.fillStyle = C.dim;
      ctx.fillText(sub, x + valueWidth + 8, 59);
    }
  };

  block(24, 'FUEL', String(state.fuel), state.fuel <= 20 ? C.red : C.text, `/ ${state.fuelMax}`);
  ctx.fillStyle = '#16264a';
  ctx.fillRect(24, 64, 170, 7);
  ctx.fillStyle = state.fuel <= 20 ? C.red : C.cyan;
  ctx.fillRect(24, 64, 170 * Math.max(0, Math.min(1, state.fuel / state.fuelMax)), 7);

  block(270, 'CARGO', `${state.cargo.length}/${state.cargoCap}`, C.text, state.cargo.length ? `${cargoValue(state)} CR` : '');
  for (let i = 0; i < state.cargoCap; i++) {
    ctx.fillStyle = i < state.cargo.length ? C.amber : '#16264a';
    ctx.fillRect(270 + i * 15, 64, 11, 7);
  }

  block(520, 'CREDITS', String(state.credits), C.gold);
  block(730, 'DAYS LEFT', String(Math.max(0, state.daysLeft)), state.daysLeft <= 5 ? C.red : C.text);
  block(930, 'DELIVERIES', `${state.deliveries}/${START.deliveriesGoal}`, C.green);
  for (let i = 0; i < START.deliveriesGoal; i++) {
    ctx.beginPath();
    ctx.arc(1085 + i * 24, 48, 8, 0, 6.283);
    ctx.fillStyle = i < state.deliveries ? C.green : '#16264a';
    ctx.fill();
  }
  if (state.stormTurns > 0) pill(ctx, 930, 56, 'STORM: DIRECT +30%', '#4a2b12', C.amber, 12);
  if (state.muted) {
    ctx.font = font(700, 13);
    ctx.fillStyle = C.dim;
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', 1256, 24);
  }
}

export function drawLogPanel(ctx, state) {
  const p = WORLD.logPanel;
  roundRect(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fillStyle = 'rgba(9,18,40,0.95)';
  ctx.fill();
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = font(800, 17);
  ctx.fillStyle = C.text;
  ctx.fillText('DISCOVERY LOG', p.x + 16, p.y + 28);
  ctx.font = font(700, 13);
  ctx.fillStyle = C.cyan;
  ctx.textAlign = 'right';
  ctx.fillText(`ATLAS ${atlasStampedCount(state)}/10`, p.x + p.w - 16, p.y + 28);
  ctx.fillStyle = C.panelEdge;
  ctx.fillRect(p.x + 16, p.y + 38, p.w - 32, 1.5);

  const entries = logLines(state, 9);
  let y = p.y + 52;
  for (const entry of entries) {
    ctx.font = font(entry.fresh ? 700 : 600, 15);
    const lines = wrapText(ctx, entry.text, p.w - 118).slice(0, 3);
    const entryH = Math.max(50, 16 + lines.length * 17 + 8);
    if (y + entryH > p.y + p.h - 8) break;
    if (entry.fresh) {
      roundRect(ctx, p.x + 8, y - 4, p.w - 16, entryH, 8);
      ctx.fillStyle = 'rgba(55,224,255,0.13)';
      ctx.fill();
      ctx.fillStyle = C.cyan;
      ctx.fillRect(p.x + 8, y - 4, 4, entryH);
    }
    roundRect(ctx, p.x + 16, y + 2, 28, 28, 7);
    ctx.fillStyle = entry.fresh ? C.cyan : '#16264a';
    ctx.fill();
    ctx.font = font(800, 16);
    ctx.fillStyle = entry.fresh ? '#04222e' : C.dim;
    ctx.textAlign = 'center';
    ctx.fillText(entry.icon, p.x + 30, y + 22);
    ctx.font = font(600, 11);
    ctx.fillStyle = C.dim;
    ctx.textAlign = 'right';
    ctx.fillText(`DAY ${entry.day}`, p.x + p.w - 16, y + 12);
    ctx.font = font(entry.fresh ? 700 : 600, 15);
    ctx.fillStyle = entry.fresh ? C.text : '#b9c9e8';
    ctx.textAlign = 'left';
    lines.forEach((line, i) => ctx.fillText(line, p.x + 54, y + 16 + i * 17));
    y += entryH + 8;
  }
}

function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.banner.until) return;
  ctx.font = font(800, 25);
  const w = Math.max(ctx.measureText(state.banner.text).width, 260) + 48;
  const centerX = state.mode === 'planet' ? 350 : WORLD.map.x + WORLD.map.w / 2;
  const x = centerX - w / 2;
  roundRect(ctx, x, 98, w, 62, 12);
  ctx.fillStyle = 'rgba(6,30,24,0.92)';
  ctx.fill();
  ctx.strokeStyle = C.green;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = C.green;
  ctx.fillText(state.banner.text, x + w / 2, 128);
  ctx.font = font(700, 14);
  ctx.fillStyle = C.text;
  ctx.fillText(state.banner.sub, x + w / 2, 150);
}

export function drawPlanetDisc(ctx, planet, x, y, r, time = 0) {
  const { base, accent, band } = planet.colors;
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.7);
  glow.addColorStop(0, accent + '33');
  glow.addColorStop(1, accent + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.7, 0, 6.283);
  ctx.fill();

  if (planet.id === 'stormking') drawRingBand(ctx, x, y, r, band, false);

  const body = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.15, x, y, r * 1.25);
  body.addColorStop(0, accent);
  body.addColorStop(0.45, base);
  body.addColorStop(1, band);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.283);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.283);
  ctx.clip();
  const rng = seededRandom([...planet.id].reduce((s, ch) => s + ch.charCodeAt(0) * 31, 7));
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = band;
  for (let i = 0; i < 3; i++) {
    const by = y + (rng() - 0.5) * r * 1.3;
    ctx.beginPath();
    ctx.ellipse(x, by, r * 1.05, r * (0.1 + rng() * 0.12), 0, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = rng() < 0.5 ? accent : band;
    ctx.beginPath();
    ctx.arc(x + (rng() - 0.5) * r * 1.7, y + (rng() - 0.5) * r * 1.7, Math.min(10, r * (0.04 + rng() * 0.07)), 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const shade = ctx.createLinearGradient(x, y, x + r, y);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,6,18,0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.283);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (planet.id === 'stormking') drawRingBand(ctx, x, y, r, band, true);
  if (planet.id === 'pale-moon') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x + r * 1.5, y - r * 0.9, Math.max(3, r * 0.16), 0, 6.283);
    ctx.fill();
  }
  if (planet.id === 'graveyard') {
    ctx.fillStyle = accent;
    const drng = seededRandom(99);
    for (let i = 0; i < 8; i++) {
      const a = drng() * 6.28;
      const d = r * (1.25 + drng() * 0.5);
      ctx.fillRect(x + Math.cos(a) * d - 2, y + Math.sin(a) * d - 1, 4, 2);
    }
  }
  if (planet.id === 'aurum') {
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 2;
    const tw = 0.6 + 0.4 * Math.sin(time * 3);
    ctx.globalAlpha = tw;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.4, y - r * 0.5);
    ctx.lineTo(x - r * 0.4, y - r * 0.1);
    ctx.moveTo(x - r * 0.6, y - r * 0.3);
    ctx.lineTo(x - r * 0.2, y - r * 0.3);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawRingBand(ctx, x, y, r, color, front) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.32);
  ctx.strokeStyle = color;
  ctx.globalAlpha = front ? 0.95 : 0.55;
  ctx.lineWidth = r * 0.14;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, front ? 0.15 : Math.PI + 0.15, front ? Math.PI - 0.15 : 6.13);
  ctx.stroke();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = r * 0.045;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.78, r * 0.5, 0, front ? 0.15 : Math.PI + 0.15, front ? Math.PI - 0.15 : 6.13);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawGravityWell(ctx, planet, active, time) {
  ctx.save();
  ctx.strokeStyle = planet.colors.accent;
  ctx.globalAlpha = active ? 0.85 : 0.4;
  ctx.lineWidth = active ? 2.5 : 1.5;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = active ? -time * 14 : 0;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.radius + 16, 0, 6.283);
  ctx.stroke();
  ctx.globalAlpha = 0.16;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.radius + 27, 0, 6.283);
  ctx.stroke();
  ctx.restore();
}

export function drawStation(ctx, state) {
  const { x, y } = STATION;
  ctx.save();
  ctx.strokeStyle = '#9db8e8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y, 30, 13, 0, 0, 6.283);
  ctx.stroke();
  ctx.fillStyle = '#dbe7ff';
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = C.cyan;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#2b4a8f';
  ctx.fillRect(x - 46, y - 5, 16, 10);
  ctx.fillRect(x + 30, y - 5, 16, 10);
  const blink = Math.sin(state.time * 4) > 0;
  ctx.fillStyle = blink ? C.amber : '#6b4d1f';
  ctx.beginPath();
  ctx.arc(x, y - 16, 3.5, 0, 6.283);
  ctx.fill();
  ctx.restore();
}

/**
 * A map label on a dark pill, drawn in the final label pass so gravity-well
 * rings, route arcs and the ship can never strike through the text.
 */
export function drawMapLabel(ctx, cx, cy, text, accent, size = 16) {
  ctx.save();
  ctx.font = font(800, size);
  const w = ctx.measureText(text).width + 20;
  const h = size + 9;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fillStyle = 'rgba(5,10,24,0.9)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
  return w;
}

/** Speed streaks trailing a fast ship: short lines opposite the heading. */
export function drawSpeedLines(ctx, x, y, angle, scale = 1, count = 6) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * 11 * scale;
    const len = (44 + (i % 3) * 16) * scale;
    const bx = x - Math.cos(angle) * 22 * scale + Math.cos(angle + 1.57) * off;
    const by = y - Math.sin(angle) * 22 * scale + Math.sin(angle + 1.57) * off;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,217,77,0.75)' : 'rgba(55,224,255,0.65)';
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - Math.cos(angle) * len, by - Math.sin(angle) * len);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawShip(ctx, x, y, angle, scale = 1, boost = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (boost) {
    // Engine flame: a bright teardrop behind the hull so thrust reads at a glance.
    const flame = ctx.createRadialGradient(-18, 0, 1, -18, 0, 30);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.4, '#ffb347');
    flame.addColorStop(1, 'rgba(255,107,107,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.quadraticCurveTo(-34, 0, -14, 5);
    ctx.closePath();
    ctx.fill();
  }
  const glowR = boost ? 26 : 14;
  const glow = ctx.createRadialGradient(-16, 0, 1, -16, 0, glowR);
  glow.addColorStop(0, boost ? '#ffd94d' : '#7fe7f2');
  glow.addColorStop(1, 'rgba(55,224,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(-16, 0, glowR, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-16, -13);
  ctx.lineTo(-13, -3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, 4);
  ctx.lineTo(-16, 13);
  ctx.lineTo(-13, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eaf2ff';
  ctx.strokeStyle = '#5d7896';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.quadraticCurveTo(8, -8, -8, -7);
  ctx.lineTo(-15, -4);
  ctx.lineTo(-15, 4);
  ctx.lineTo(-8, 7);
  ctx.quadraticCurveTo(8, 8, 20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#37e0ff';
  ctx.beginPath();
  ctx.ellipse(6, 0, 5.5, 3.4, 0, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  roundRect(ctx, -12, 5, 12, 5, 2);
  ctx.fill();
  ctx.restore();
}

export function drawSlingshotArc(ctx, route, style, progress = 1) {
  const steps = 44;
  ctx.save();
  if (style === 'selected') {
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 5;
    ctx.shadowColor = C.cyan;
    ctx.shadowBlur = 14;
  } else if (style === 'flown') {
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 4;
  } else {
    ctx.strokeStyle = '#5f7fb8';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([6, 6]);
  }
  ctx.beginPath();
  const upto = Math.max(1, Math.floor(steps * progress));
  for (let i = 0; i <= upto; i++) {
    const p = routeArcPoint(route, i / steps);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.setLineDash([]);
  if (progress >= 1) {
    const end = routeArcPoint(route, 1);
    const ang = routeArcAngle(route, 1);
    ctx.fillStyle = style === 'selected' ? C.cyan : '#5f7fb8';
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(end.x - Math.cos(ang - 0.42) * 13, end.y - Math.sin(ang - 0.42) * 13);
    ctx.lineTo(end.x - Math.cos(ang + 0.42) * 13, end.y - Math.sin(ang + 0.42) * 13);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawRouteCards(ctx, state) {
  const rects = getRouteCardRects(state);
  for (const rect of rects) {
    const route = rect.route;
    const selected = rect.index === state.selectedRouteIndex;
    const affordable = state.fuel >= route.fuel && state.daysLeft >= route.days;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fillStyle = selected ? '#10244a' : '#0a1428';
    ctx.fill();
    ctx.strokeStyle = selected ? C.cyan : C.panelEdge;
    ctx.lineWidth = selected ? 3 : 1.5;
    if (selected) {
      ctx.shadowColor = C.cyan;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'left';
    ctx.font = font(800, 21);
    ctx.fillStyle = selected ? C.cyan : C.text;
    ctx.fillText(ROUTE_KINDS[route.kind].label, rect.x + 16, rect.y + 30);
    ctx.font = font(600, 12);
    ctx.fillStyle = C.dim;
    ctx.fillText(ROUTE_KINDS[route.kind].tagline, rect.x + 16, rect.y + 48);

    ctx.font = font(800, 40);
    ctx.fillStyle = affordable ? C.text : C.red;
    ctx.fillText(String(route.fuel), rect.x + 16, rect.y + 82);
    const fuelWidth = ctx.measureText(String(route.fuel)).width;
    ctx.font = font(700, 14);
    ctx.fillStyle = C.dim;
    ctx.fillText('FUEL', rect.x + 16 + fuelWidth + 6, rect.y + 82);

    ctx.font = font(800, 19);
    ctx.fillStyle = C.amber;
    ctx.textAlign = 'right';
    ctx.fillText(`${route.days} DAY${route.days > 1 ? 'S' : ''}`, rect.x + rect.w - 16, rect.y + 84);

    if (route.kind === 'slingshot') {
      const pct = Math.round(effectiveDiscount(route, state) * 100);
      const label = `−${pct}% FUEL`;
      ctx.font = font(800, 16);
      const w = ctx.measureText(label).width + 20;
      pill(ctx, rect.x + rect.w - w - 12, rect.y + 12, label, '#123d24', C.green, 16);
      if (route.viaId) {
        ctx.font = font(600, 12);
        ctx.fillStyle = C.green;
        ctx.textAlign = 'right';
        ctx.fillText(`VIA ${planetById(route.viaId).name.toUpperCase()}`, rect.x + rect.w - 16, rect.y + 52);
      }
    } else if (route.kind === 'drift') {
      if (state.solarSail) pill(ctx, rect.x + rect.w - 176, rect.y + 12, 'SOLAR SAIL −1 DAY', '#123d24', C.green, 13);
      else pill(ctx, rect.x + rect.w - 132, rect.y + 12, 'EVENTS LIKELY', '#4a2b12', C.amber, 13);
    } else {
      pill(ctx, rect.x + rect.w - 104, rect.y + 12, 'FASTEST', '#16264a', C.dim, 13);
    }

    if (!affordable) {
      ctx.font = font(800, 14);
      ctx.fillStyle = C.red;
      ctx.textAlign = 'center';
      ctx.fillText(state.fuel < route.fuel ? 'NOT ENOUGH FUEL' : 'NOT ENOUGH DAYS', rect.x + rect.w / 2, rect.y + 52);
    }
  }

  for (const btn of getButtons(state)) drawButton(ctx, btn, btn.id === 'launch');
}

function drawButton(ctx, btn, primary) {
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10);
  ctx.fillStyle = primary ? '#0e4d63' : '#10244a';
  ctx.fill();
  ctx.strokeStyle = primary ? C.cyan : C.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = font(800, 20);
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawStarMap(ctx, state) {
  ctx.save();
  ctx.strokeStyle = '#16264a';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 7]);
  for (const ring of RINGS) {
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, ring.radius, 0, 6.283);
    ctx.stroke();
  }
  ctx.restore();

  const flying = state.mode === 'flight' && state.flight;
  if (flying) {
    drawSlingshotArc(ctx, state.flight.route, 'flown', 1);
    drawSlingshotArc(ctx, state.flight.route, 'selected', state.flight.t);
  } else if (state.routes && state.routes.length > 0) {
    state.routes.forEach((route, i) => {
      if (i !== state.selectedRouteIndex) drawSlingshotArc(ctx, route, 'preview');
    });
    drawSlingshotArc(ctx, state.routes[state.selectedRouteIndex], 'selected');
  }

  drawStation(ctx, state);
  // Pass 1: wells, discs and target rings only — no text yet, so nothing
  // drawn here can cover a label.
  for (const planet of visiblePlanets(state)) {
    const isTarget = state.targetId === planet.id;
    const isVia = state.routes?.[state.selectedRouteIndex]?.viaId === planet.id;
    drawGravityWell(ctx, planet, isTarget || isVia, state.time);
    drawPlanetDisc(ctx, planet, planet.x, planet.y, planet.radius, state.time);
    if (isTarget) {
      ctx.strokeStyle = C.cyan;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.radius + 34, 0, 6.283);
      ctx.stroke();
    }
  }

  if (flying) {
    const pose = shipPose(state);
    for (const p of state.flight.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.8;
      ctx.fillStyle = isBoosting(state.flight) ? C.gold : C.cyan;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (isBoosting(state.flight)) {
      ctx.strokeStyle = 'rgba(255,217,77,0.7)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const off = (i - 2) * 12;
        const bx = pose.x - Math.cos(pose.angle) * 40 + Math.cos(pose.angle + 1.57) * off;
        const by = pose.y - Math.sin(pose.angle) * 40 + Math.sin(pose.angle + 1.57) * off;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - Math.cos(pose.angle) * 34, by - Math.sin(pose.angle) * 34);
        ctx.stroke();
      }
    }
    drawShip(ctx, pose.x, pose.y, pose.angle, 1.5, isBoosting(state.flight));
    drawFlightBar(ctx, state);
  } else {
    const here = nodeById(state.location);
    if (here) {
      const angle = state.location === 'station' ? -0.6 : Math.atan2(STATION.y - here.y, STATION.x - here.x);
      drawShip(ctx, here.x + Math.cos(angle - 1.57) * (here.radius + 24), here.y + Math.sin(angle - 1.57) * (here.radius + 24), angle, 1.35, false);
    }
  }

  // Pass 2: every label last, on dark pills that sit clear of the rings —
  // name pill below the well, price pill above it, spot dots under the name.
  drawMapLabel(ctx, STATION.x, STATION.y + 60, 'HOME STATION', '#3d5a8f', 15);
  if (state.cargo.length > 0) drawMapLabel(ctx, STATION.x - 15, STATION.y + 86, 'DELIVER HERE', C.green, 12);
  for (const planet of visiblePlanets(state)) {
    const isTarget = state.targetId === planet.id;
    const ps = state.planetState[planet.id];
    drawMapLabel(ctx, planet.x, planet.y - planet.radius - 22, `${planet.sampleValue} CR`, '#6b5a1f', 12);
    drawMapLabel(
      ctx, planet.x, planet.y + planet.radius + 28,
      planet.name.toUpperCase(), isTarget ? C.cyan : planet.colors.accent, 16,
    );
    for (let i = 0; i < START.spotsPerPlanet; i++) {
      ctx.beginPath();
      ctx.arc(planet.x - 14 + i * 14, planet.y + planet.radius + 48, 4, 0, 6.283);
      ctx.fillStyle = ps && i < ps.spotsLeft ? C.green : '#2a3d66';
      ctx.fill();
    }
    if (ps && ps.visited) {
      ctx.beginPath();
      ctx.arc(planet.x + planet.radius + 10, planet.y - planet.radius - 2, 9, 0, 6.283);
      ctx.fillStyle = 'rgba(5,10,24,0.9)';
      ctx.fill();
      ctx.font = font(800, 13);
      ctx.fillStyle = C.green;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', planet.x + planet.radius + 10, planet.y - planet.radius - 1);
      ctx.textBaseline = 'alphabetic';
    }
  }

  if (state.mode === 'map') {
    if (state.routes && state.routes.length > 0) {
      const target = nodeById(state.targetId);
      ctx.font = font(800, 19);
      ctx.fillStyle = C.text;
      ctx.textAlign = 'left';
      const label = state.targetId === 'station'
        ? 'TARGET: HOME STATION — deliver cargo, refuel'
        : `TARGET: ${target.name.toUpperCase()} — samples ${target.sampleValue} CR · ${state.planetState[target.id]?.spotsLeft ?? 0} spots left`;
      ctx.fillText(label, 24, 552);
      drawRouteCards(ctx, state);
    } else {
      ctx.font = font(800, 26);
      ctx.fillStyle = C.text;
      ctx.textAlign = 'center';
      ctx.fillText('CLICK A PLANET TO PLOT A COURSE', WORLD.map.x + WORLD.map.w / 2, 612);
      ctx.font = font(600, 16);
      ctx.fillStyle = C.dim;
      ctx.fillText('Farther planets pay more. Slingshots bend around gravity wells to save fuel.', WORLD.map.x + WORLD.map.w / 2, 640);
      ctx.fillText('Deliver 6 hauls in 30 days. Arrow keys + Enter work too.', WORLD.map.x + WORLD.map.w / 2, 664);
    }
  }
}

function drawFlightBar(ctx, state) {
  const dest = state.flight.toId === 'station' ? 'HOME STATION' : planetById(state.flight.toId).name.toUpperCase();
  roundRect(ctx, 24, 584, 912, 96, 12);
  ctx.fillStyle = '#0a1428';
  ctx.fill();
  ctx.strokeStyle = C.panelEdge;
  ctx.stroke();
  ctx.font = font(800, 24);
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.fillText(`EN ROUTE TO ${dest}`, 44, 622);
  if (isBoosting(state.flight)) {
    ctx.font = font(800, 20);
    ctx.fillStyle = C.gold;
    ctx.fillText('GRAVITY BOOST!', 44, 650);
  }
  ctx.fillStyle = '#16264a';
  ctx.fillRect(44, 658, 872, 10);
  ctx.fillStyle = C.cyan;
  ctx.fillRect(44, 658, 872 * state.flight.t, 10);
}

export function drawCover(ctx, state) {
  const stormking = planetById('stormking');
  const hero = { ...stormking, x: 660, y: 330, radius: 175 };
  ctx.save();
  ctx.strokeStyle = stormking.colors.accent;
  ctx.globalAlpha = 0.5;
  ctx.setLineDash([9, 8]);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(hero.x, hero.y, hero.radius + 34, 0, 6.283);
  ctx.stroke();
  ctx.globalAlpha = 0.16;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(hero.x, hero.y, hero.radius + 62, 0, 6.283);
  ctx.stroke();
  ctx.restore();

  drawPlanetDisc(ctx, hero, hero.x, hero.y, hero.radius, state.time);

  const t = state.heroT ?? 0.58;
  drawSlingshotArc(ctx, HERO_ROUTE, 'selected');
  // Thrust particles shed along the bend, largest and brightest at the ship.
  for (let i = 1; i <= 22; i++) {
    const p = routeArcPoint(HERO_ROUTE, Math.max(0, t - i * 0.011));
    ctx.globalAlpha = 0.85 * (1 - i / 23);
    ctx.fillStyle = i < 7 ? C.gold : C.cyan;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6 - i * 0.2, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const shipPos = routeArcPoint(HERO_ROUTE, t);
  const shipAngle = routeArcAngle(HERO_ROUTE, t);
  drawSpeedLines(ctx, shipPos.x, shipPos.y, shipAngle, 1.6, 7);
  drawShip(ctx, shipPos.x, shipPos.y, shipAngle, 3.0, true);
  drawMapLabel(ctx, hero.x, hero.y + hero.radius + 50, 'STORMKING · GRAVITY WELL', stormking.colors.accent, 16);
  pill(ctx, 356, 448, 'SLINGSHOT −38% FUEL', '#123d24', C.green, 22);
  ctx.font = font(700, 14);
  ctx.fillStyle = C.dim;
  ctx.textAlign = 'left';
  ctx.fillText('HOME STATION', 56, 556);
  ctx.fillText('→ FAR RING', 830, 132);

  ctx.textAlign = 'left';
  ctx.font = font(800, 66);
  ctx.fillStyle = C.text;
  ctx.fillText('SLINGSHOT', 28, 152);
  ctx.fillStyle = C.cyan;
  ctx.fillText('COURIER', 28, 220);
  ctx.font = font(700, 23);
  ctx.fillStyle = C.text;
  ctx.fillText('Bend around planets. Spend less fuel.', 28, 262);
  ctx.fillText('Deliver more.', 28, 292);
  pill(ctx, 28, 312, '9 PLANETS + 1 HIDDEN · 3 ROUTES EACH · 30 DAYS', '#10244a', C.cyan, 18);
  ctx.font = font(600, 17);
  ctx.fillStyle = C.dim;
  ctx.fillText('Deliver 6 sample hauls before the days run out.', 28, 392);
  ctx.fillText('Scan planets, find discoveries, outsmart the storm.', 28, 418);

  ctx.font = font(600, 15);
  ctx.fillStyle = C.dim;
  ctx.textAlign = 'center';
  ctx.fillText('Mouse: click planet + route card · Arrows: target · 1/2/3: route · Enter: launch · Space: scan · R: restart · M: mute', WORLD.map.x + WORLD.map.w / 2, 580);
  for (const btn of getButtons(state)) drawButton(ctx, btn, true);
}

export function drawPlanetCloseup(ctx, state) {
  const planet = planetById(state.location);
  if (!planet) return;
  const cx = 340;
  const cy = 318;
  const r = 182;
  drawPlanetDisc(ctx, planet, cx, cy, r, state.time);

  const ps = state.planetState[planet.id];
  const revealed = START.spotsPerPlanet - (ps ? ps.spotsLeft : START.spotsPerPlanet);
  const markers = [[-0.42, -0.18], [0.28, 0.32], [0.06, -0.46]];
  markers.forEach(([mx, my], i) => {
    const x = cx + mx * r;
    const y = cy + my * r;
    if (i < revealed) {
      // Sample marker with a halo so the find glows against the planet disc.
      const halo = ctx.createRadialGradient(x, y, 2, x, y, 30);
      halo.addColorStop(0, 'rgba(255,217,77,0.55)');
      halo.addColorStop(1, 'rgba(255,217,77,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, 30, 0, 6.283);
      ctx.fill();
      ctx.save();
      ctx.shadowColor = C.gold;
      ctx.shadowBlur = 14;
      ctx.fillStyle = C.gold;
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x - 11, y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(x, y, 21, 0, 6.283);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.font = font(800, 22);
      ctx.fillStyle = 'rgba(234,242,255,0.75)';
      ctx.textAlign = 'center';
      ctx.fillText('?', x, y + 8);
      ctx.strokeStyle = 'rgba(234,242,255,0.4)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, 6.283);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });

  // Orbit guide so the courier reads as circling the planet, not floating.
  ctx.save();
  ctx.strokeStyle = 'rgba(55,224,255,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r + 58, (r + 58) * 0.62, 0, 0, 6.283);
  ctx.stroke();
  ctx.restore();

  const orbitA = state.time * 0.35;
  const sx = cx + Math.cos(orbitA) * (r + 58);
  const sy = cy + Math.sin(orbitA) * (r + 58) * 0.62;
  const scanning = Boolean(state.scanAnim && state.scanAnim.active);
  drawSpeedLines(ctx, sx, sy, orbitA + 1.57, 1.1, 5);
  drawShip(ctx, sx, sy, orbitA + 1.57, 2.3, scanning);

  if (scanning) {
    const st = state.scanAnim.t;
    ctx.save();
    ctx.strokeStyle = C.cyan;
    ctx.shadowColor = C.cyan;
    ctx.shadowBlur = 18;
    ctx.globalAlpha = Math.max(0, 1 - st * 0.55);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 30 + st * 380, 0, 6.283);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, 0.85 - st * 0.4);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 30 + st * 230, 0, 6.283);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, 0.6 - st * 0.3);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 30 + st * 110, 0, 6.283);
    ctx.stroke();
    // Scan beam from the ship's nose down to the survey spot.
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  const px = 584;
  roundRect(ctx, px, 108, 352, 330, 12);
  ctx.fillStyle = 'rgba(9,18,40,0.95)';
  ctx.fill();
  ctx.strokeStyle = C.panelEdge;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = font(800, 34);
  ctx.fillStyle = C.text;
  ctx.fillText(planet.name.toUpperCase(), px + 20, 152);
  ctx.font = font(700, 14);
  ctx.fillStyle = planet.colors.accent;
  ctx.fillText(planet.tier === 1 ? 'NEAR RING' : planet.tier === 2 ? 'MIDDLE RING' : 'FAR RING', px + 20, 176);
  ctx.font = font(600, 15);
  ctx.fillStyle = '#b9c9e8';
  wrapText(ctx, planet.blurb, 312).slice(0, 3).forEach((line, i) => ctx.fillText(line, px + 20, 202 + i * 20));

  const row = (y, label, value, color = C.text) => {
    ctx.font = font(700, 13);
    ctx.fillStyle = C.dim;
    ctx.fillText(label, px + 20, y);
    ctx.font = font(800, 21);
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.fillText(value, px + 332, y + 2);
    ctx.textAlign = 'left';
  };
  row(286, 'SAMPLE VALUE', `${planet.sampleValue} CR`, C.gold);
  row(322, 'SURVEY SPOTS LEFT', `${ps ? ps.spotsLeft : 0}/${START.spotsPerPlanet}`);
  row(358, 'HAZARD', planet.hazard.toUpperCase(), C.red);
  row(394, 'CARGO', `${state.cargo.length}/${state.cargoCap} · ${cargoValue(state)} CR`, C.amber);
  ctx.font = font(600, 14);
  ctx.fillStyle = C.dim;
  ctx.fillText(ps && ps.spotsLeft > 0 ? 'Scan to reveal a survey spot.' : 'Survey complete — fly on or head home.', px + 20, 424);

  for (const btn of getButtons(state)) drawButton(ctx, btn, btn.id === 'scan');
}

export function drawSettlement(ctx, state) {
  const win = state.outcome === 'win';
  ctx.textAlign = 'left';
  ctx.font = font(800, 46);
  ctx.fillStyle = win ? C.green : C.amber;
  ctx.fillText(win ? 'COURIER MASTER' : 'RESCUE ENDING', 24, 132);
  ctx.font = font(600, 17);
  ctx.fillStyle = C.dim;
  ctx.fillText(win ? 'Six deliveries inside the deadline. The system runs on your routes.' : 'The tugs bring you home. The routes will wait for a braver run.', 24, 160);
  if (state.lastDelivery > 0) pill(ctx, 24, 176, `DELIVERED +${state.lastDelivery} CREDITS`, '#123d24', C.green, 17);

  ctx.font = font(800, 18);
  ctx.fillStyle = C.text;
  ctx.fillText('PLANET ATLAS', 24, 248);
  const entries = [];
  for (const planet of PLANETS) {
    const ps = state.planetState[planet.id];
    entries.push({ planet, visited: Boolean(ps && ps.visited), locked: Boolean(planet.hidden && !state.aurumUnlocked) });
  }
  entries.forEach((entry, i) => {
    const col = i % 5;
    const rowI = Math.floor(i / 5);
    const x = 24 + col * 118;
    const y = 262 + rowI * 138;
    roundRect(ctx, x, y, 108, 126, 10);
    ctx.fillStyle = '#0a1428';
    ctx.fill();
    ctx.strokeStyle = entry.visited ? C.green : C.panelEdge;
    ctx.stroke();
    if (entry.locked) {
      ctx.font = font(800, 30);
      ctx.fillStyle = C.dim;
      ctx.textAlign = 'center';
      ctx.fillText('?', x + 54, y + 58);
    } else {
      drawPlanetDisc(ctx, entry.planet, x + 54, y + 42, 26, state.time);
    }
    ctx.font = font(700, 13);
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    ctx.fillText(entry.locked ? 'HIDDEN' : entry.planet.name.toUpperCase(), x + 54, y + 92);
    ctx.font = font(800, 12);
    ctx.fillStyle = entry.visited ? C.green : C.dim;
    ctx.fillText(entry.visited ? '✓ STAMPED' : entry.locked ? 'LOCKED' : 'UNVISITED', x + 54, y + 112);
  });

  ctx.font = font(800, 18);
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', 640, 248);
  roundRect(ctx, 640, 262, 616, 276, 12);
  ctx.fillStyle = 'rgba(9,18,40,0.95)';
  ctx.fill();
  ctx.strokeStyle = C.panelEdge;
  ctx.stroke();
  let ly = 292;
  for (const entry of logLines(state, 7)) {
    ctx.font = font(700, 14);
    ctx.fillStyle = C.cyan;
    ctx.fillText(`D${entry.day}`, 656, ly);
    ctx.font = font(600, 15);
    ctx.fillStyle = entry.fresh ? C.text : '#b9c9e8';
    const lines = wrapText(ctx, `${entry.icon} ${entry.text}`, 540).slice(0, 2);
    lines.forEach((line, i) => ctx.fillText(line, 700, ly + i * 18));
    ly += lines.length > 1 ? 44 : 30;
    if (ly > 520) break;
  }

  const score = state.finalScore ?? 0;
  ctx.font = font(700, 14);
  ctx.fillStyle = C.dim;
  ctx.fillText('SCORE', 24, 592);
  ctx.font = font(800, 44);
  ctx.fillStyle = C.text;
  ctx.fillText(String(score), 24, 634);
  ctx.font = font(700, 14);
  ctx.fillStyle = C.dim;
  ctx.fillText('GRADE', 210, 592);
  ctx.font = font(800, 58);
  ctx.fillStyle = C.gold;
  ctx.fillText(state.finalGrade ?? 'D', 210, 636);
  ctx.font = font(600, 16);
  ctx.fillStyle = '#b9c9e8';
  ctx.fillText(`${state.credits} credits · ${state.deliveries} deliveries · ${state.discoveriesOwned.length} discoveries · ${Math.max(0, state.daysLeft)} days left`, 320, 630);
  for (const btn of getButtons(state)) drawButton(ctx, btn, true);
}
