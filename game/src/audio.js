// audio.js — synthesized WebAudio sound effects, no external assets. The
// context is created on the first user gesture; every play call is guarded
// so headless renders and muted runs stay silent and safe.

let ctx = null;
let muted = false;

export function initAudio() {
  if (ctx) return ctx;
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function setMuted(value) {
  muted = Boolean(value);
}

export function isMuted() {
  return muted;
}

function tone({ freq = 440, end = null, dur = 0.18, type = 'sine', gain = 0.12, delay = 0 }) {
  if (muted) return;
  const ac = initAudio();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    /* audio is decoration; never break the game for it */
  }
}

export function playClick() {
  tone({ freq: 660, dur: 0.06, type: 'triangle', gain: 0.06 });
}

export function playLaunch() {
  tone({ freq: 180, end: 720, dur: 0.5, type: 'sawtooth', gain: 0.07 });
  tone({ freq: 90, end: 240, dur: 0.5, type: 'sine', gain: 0.1 });
}

export function playBoost() {
  tone({ freq: 520, end: 1180, dur: 0.3, type: 'triangle', gain: 0.09 });
}

export function playScan() {
  tone({ freq: 880, dur: 0.12, type: 'sine', gain: 0.08 });
  tone({ freq: 1320, dur: 0.16, type: 'sine', gain: 0.06, delay: 0.09 });
}

export function playDiscovery() {
  [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.22, type: 'triangle', gain: 0.09, delay: i * 0.07 }));
}

export function playDeliver() {
  [392, 523, 659].forEach((f, i) => tone({ freq: f, dur: 0.35, type: 'sine', gain: 0.1, delay: i * 0.05 }));
}

export function playHazard() {
  tone({ freq: 140, end: 70, dur: 0.35, type: 'square', gain: 0.06 });
}
