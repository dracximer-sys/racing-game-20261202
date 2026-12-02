// APEX RUSH — the circuit. A closed Catmull-Rom loop sampled into
// a fixed table, so every question the race asks ("where am I on
// the track?", "am I off the asphalt?", "where is the racing line
// ahead?") is a lookup, not a curve solve.

import { TRACK_POINTS, TRACK } from './config.js';

const TAU = Math.PI * 2;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(points = TRACK_POINTS, count = TRACK.samples) {
  const n = points.length;
  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const seg = (i / count) * n;
    const k = Math.floor(seg) % n;
    const t = seg - Math.floor(seg);
    const [x, y] = catmullRom(points[(k - 1 + n) % n], points[k], points[(k + 1) % n], points[(k + 2) % n], t);
    xs[i] = x;
    ys[i] = y;
  }
  const angles = new Float64Array(count);
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) {
    const a = i;
    const b = (i + 1) % count;
    angles[i] = Math.atan2(ys[b] - ys[a], xs[b] - xs[a]);
    cum[i + 1] = cum[i] + Math.hypot(xs[b] - xs[a], ys[b] - ys[a]);
  }
  const totalLength = cum[count];
  return {
    xs, ys, angles, cum,
    count,
    totalLength,
    halfWidth: TRACK.halfWidth,
    checkpointSamples: TRACK.checkpoints.map((p) => Math.round(p * count) % count),
  };
}

/** Wrap an index into [0, count). */
export function wrap(track, i) {
  return ((i % track.count) + track.count) % track.count;
}

/** Wrap a signed index delta into [-count/2, count/2). */
function wrapDelta(track, d) {
  let out = ((d % track.count) + track.count) % track.count;
  if (out >= track.count / 2) out -= track.count;
  return out;
}

/**
 * The closest centreline sample to (x, y), searching a window
 * around `hint` (the car's last sample) and the whole loop when
 * there is no hint or the car is far from it. Returns the sample
 * index, the distance, and the vector from the sample to the car.
 */
export function nearestSample(track, x, y, hint) {
  let best = -1;
  let bestD2 = Infinity;
  const scan = (from, to) => {
    for (let k = from; k <= to; k++) {
      const i = wrap(track, k);
      const dx = x - track.xs[i];
      const dy = y - track.ys[i];
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  };
  if (hint === undefined || hint === null) {
    scan(0, track.count - 1);
  } else {
    scan(hint - 48, hint + 48);
    // The car was knocked far off its hint: fall back to a full scan.
    if (bestD2 > (track.halfWidth + 160) * (track.halfWidth + 160)) {
      scan(0, track.count - 1);
    }
  }
  return {
    index: best,
    dist: Math.sqrt(bestD2),
    dx: x - track.xs[best],
    dy: y - track.ys[best],
  };
}

/** The centreline point at lap progress p (0..1), pushed `lat` px sideways. */
export function pointAtProgress(track, p, lat = 0) {
  const i = wrap(track, Math.round(p * track.count));
  const a = track.angles[i];
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  return { x: track.xs[i] + nx * lat, y: track.ys[i] + ny * lat, angle: a, index: i };
}

/** Distance along the lap at sample i, in pixels. */
export function distanceAt(track, i) {
  return track.cum[wrap(track, i)];
}

/** How many samples the car moved since lastIndex, signed and wrapped. */
export function sampleDelta(track, lastIndex, index) {
  return wrapDelta(track, index - lastIndex);
}

/** Signed smallest angle from `from` to `to`, in (-PI, PI]. */
export function angleDiff(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

/** Curvature ahead: the heading change between two samples ahead. */
export function turnAhead(track, index, near, far) {
  return Math.abs(angleDiff(track.angles[wrap(track, index + near)], track.angles[wrap(track, index + far)]));
}
