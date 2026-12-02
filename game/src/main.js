// APEX RUSH — bootstrap. Wires the engine to the canvas: keyboard
// input, the fixed-step 60 Hz loop, sound, and the deterministic
// `?shot=` demo frames (menu / action / overtake / results) plus a
// `?bench=1` throughput probe. No network, no build step.

import { VIEW_W, VIEW_H, SEED_DEFAULT } from './config.js';
import { Race } from './game.js';
import { drawWorld } from './render.js';
import { drawHud, drawMenu, drawPaused, drawResults } from './hud.js';
import { SoundBank } from './audio.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? SEED_DEFAULT) || SEED_DEFAULT;
const shot = params.get('shot');
const bench = params.get('bench') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const race = new Race(seed);
const sound = new SoundBank();
window.__race = race;

function loadBest() {
  try {
    const raw = window.localStorage.getItem('apex-rush-best');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveBest() {
  if (!race.results || race.results.rank !== 1) return;
  try {
    const prev = loadBest();
    const next = { timeTicks: race.results.timeTicks, score: race.finalScore };
    if (!prev || next.timeTicks < prev.timeTicks) {
      window.localStorage.setItem('apex-rush-best', JSON.stringify(next));
    }
  } catch { /* private mode: no best time kept */ }
}

let best = loadBest();

function render() {
  drawWorld(ctx, race);
  if (race.phase === 'menu') drawMenu(ctx, race, best);
  else if (race.phase === 'paused') {
    drawHud(ctx, race);
    drawPaused(ctx);
  } else if (race.phase === 'finished') drawResults(ctx, race);
  else drawHud(ctx, race);
}

/** One fixed step with the player's current input. */
function stepOnce(keys) {
  const before = race.phase;
  race.step(Race.keysToInput(keys));
  for (const ev of race.drainEvents()) sound.play(ev);
  if (race.phase === 'finished' && before !== 'finished') {
    saveBest();
    best = loadBest();
  }
}

/** One autopilot step: the player drives itself (demo frames). */
function autopilotRaceStep() {
  const before = race.phase;
  race.step(null);
  race.drainEvents();
  if (race.phase === 'finished' && before !== 'finished') {
    saveBest();
    best = loadBest();
  }
}

// ------------------------------------------------------------ shot frames

function placeCarAt(car, progress, lat, speed) {
  const t = race.track;
  const idx = Math.round(progress * t.count) % t.count;
  const p = { x: t.xs[idx], y: t.ys[idx], angle: t.angles[idx] };
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * lat;
  car.y = p.y + ny * lat;
  car.angle = p.angle;
  car.speed = speed;
  car.sample = idx;
  car.nextCheckpoint = progress < 0.25 ? 0 : progress < 0.5 ? 1 : progress < 0.75 ? 2 : 3;
}

function buildShot(name) {
  if (name === 'menu') {
    race.toMenu();
  } else if (name === 'action') {
    race.startRace();
    for (let i = 0; i < 16 * 60; i++) autopilotRaceStep();
  } else if (name === 'overtake') {
    race.startRace();
    for (let i = 0; i < 180 + 60; i++) autopilotRaceStep();
    // Re-stage the pair onto the back straight, player closing fast.
    race.phase = 'racing';
    race.timeTicks = 22 * 60;
    const vex = race.cars[1];
    const nova = race.cars[2];
    const orbit = race.cars[3];
    placeCarAt(race.player, 0.44, -24, 340);
    race.player.boostT = 25;
    placeCarAt(vex, 0.45, 20, 255);
    // The other two rivals trail the pair, so the frame reads as a race.
    placeCarAt(nova, 0.41, 24, 280);
    placeCarAt(orbit, 0.38, -20, 270);
    race.player.nearDists = {};
    race.player.nearCooldown = {};
    race.popups = [];
    for (let i = 0; i < 6; i++) autopilotRaceStep();
  } else if (name === 'results') {
    race.startRace();
    race.phase = 'racing';
    race.countdownLeft = 0;
    race.timeTicks = 34 * 60;
    race.overtakes = 5;
    race.nearMisses = 2;
    race.score = 5 * 25 + 2 * 50;
    const p = race.player;
    p.lap = 3;
    p.nextCheckpoint = 3;
    p.lapStartTicks = race.timeTicks - 11 * 60;
    p.bestLapTicks = Math.round(10.8 * 60);
    placeCarAt(p, 0.995, -10, 300);
    p.sample = race.track.count - 4;
    const vex = race.cars[1];
    vex.lap = 2;
    placeCarAt(vex, 0.6, 18, 290);
    for (let i = 0; i < 300 && race.phase !== 'finished'; i++) autopilotRaceStep();
  }
  render();
  document.title = `APEX RUSH — shot=${name}`;
  window.__shotReady = true;
}

// ------------------------------------------------------------ live game

const keys = { up: false, down: false, left: false, right: false };

function keyName(e) {
  const k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'w') return 'up';
  if (k === 'arrowdown' || k === 's') return 'down';
  if (k === 'arrowleft' || k === 'a') return 'left';
  if (k === 'arrowright' || k === 'd') return 'right';
  return null;
}

window.addEventListener('keydown', (e) => {
  const name = keyName(e);
  if (name || e.key === ' ') e.preventDefault();
  sound.unlock();
  if (name) {
    keys[name] = true;
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'enter') {
    if (race.phase === 'menu') race.startRace();
    else if (race.phase === 'finished') race.toMenu();
  } else if (k === 'p') {
    race.togglePause();
  } else if (k === 'r') {
    race.restart();
  } else if (k === 'm') {
    sound.toggle();
  }
});

window.addEventListener('keyup', (e) => {
  const name = keyName(e);
  if (name) keys[name] = false;
});

if (shot) {
  buildShot(shot);
} else if (bench) {
  race.startRace();
  const t0 = performance.now();
  for (let i = 0; i < 600; i++) autopilotRaceStep();
  const ms = performance.now() - t0;
  render();
  console.log(`bench: 600 sim+render steps in ${ms.toFixed(1)} ms`);
  document.title = `bench ${ms.toFixed(1)} ms`;
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    const dt = Math.min(100, now - last);
    last = now;
    acc += dt;
    while (acc >= 1000 / 60) {
      acc -= 1000 / 60;
      stepOnce(keys);
    }
    sound.update(race);
    render();
    requestAnimationFrame(frame);
  };
  render();
  requestAnimationFrame(frame);
}
