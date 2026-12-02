// APEX RUSH — tuning, track layout, rivals and hazards.
// One job: every number the race uses lives here, so the engine,
// the renderer and the tests all read the same truth.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const LAPS = 3;
export const SEED_DEFAULT = 7;
export const STEP = 1 / 60;

// The circuit: a closed loop through these control points, driven
// clockwise (y grows downwards). A simple convex loop on purpose:
// the progress math and the AI racing line stay honest when the
// centreline never crosses itself. Sample 0 is the start line, on
// the top straight — the list is rotated so the start tangent is
// nearly level, and a car holding just the throttle stays on the
// asphalt through the first corner.
export const TRACK_POINTS = [
  [470, 105],
  [760, 115],
  [1020, 160],
  [1120, 330],
  [1030, 540],
  [790, 610],
  [520, 600],
  [300, 560],
  [170, 380],
  [210, 160],
];

export const TRACK = {
  halfWidth: 62,
  samples: 720,
  // Lap checkpoints at quarters of the lap; a lap only counts after
  // all three are passed in order, so cutting the infield gains nothing.
  checkpoints: [0.25, 0.5, 0.75],
};

// Player car tuning (pixels, seconds).
export const PLAYER = {
  name: 'YOU',
  color: '#22d3ee',
  dark: '#0e7490',
  accel: 430,
  brake: 640,
  reverseMax: 130,
  maxSpeed: 348,
  offTrackMax: 150,
  steerRate: 2.75,
  radius: 17,
};

// The three rivals. Base top speed, then +6 per lap, then a gentle
// rubber band against the player so the race stays close.
export const RIVALS = [
  { name: 'VEX', color: '#ef4444', dark: '#991b1b', baseSpeed: 308, lane: 24, phase: 0.0 },
  { name: 'NOVA', color: '#facc15', dark: '#a16207', baseSpeed: 292, lane: -24, phase: 2.1 },
  { name: 'ORBIT', color: '#a78bfa', dark: '#5b21b6', baseSpeed: 276, lane: 10, phase: 4.2 },
];

// Hazards and helpers, placed by lap progress (0..1) and lateral
// offset in pixels from the centreline (negative = inside of the turn).
export const OIL_SLICKS = [
  { p: 0.18, lat: -26 },
  { p: 0.42, lat: 26 },
  { p: 0.63, lat: -26 },
  { p: 0.85, lat: 24 },
];

export const TIRE_STACKS = [
  { p: 0.3, lat: -44 },
  { p: 0.55, lat: 44 },
  { p: 0.78, lat: -44 },
];

export const BOOST_PADS = [
  { p: 0.12, lat: 0 },
  { p: 0.5, lat: 0 },
  { p: 0.9, lat: 0 },
];

// Starting grid: two rows of two, just behind the start line.
// The player starts front-left.
export const GRID = [
  { sampleBack: 10, lat: -28 },
  { sampleBack: 10, lat: 28 },
  { sampleBack: 28, lat: -28 },
  { sampleBack: 28, lat: 28 },
];

export const SCORE = {
  overtake: 25,
  nearMiss: 50,
  finishBonus: [1000, 700, 400, 200],
  // Time bonus: 20 points per second under the 36 s par time.
  parSeconds: 36,
  timePerSecond: 20,
};

export const NEAR_MISS_MIN = 34;
export const NEAR_MISS_MAX = 58;
