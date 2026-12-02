// APEX RUSH — the race engine. Pure simulation: no DOM, no clock,
// no Math.random. Fixed 60 Hz steps, one seeded RNG, so the same
// seed and the same inputs always produce the same race. The browser
// (main.js) only renders this state and feeds it keyboard input.

import {
  VIEW_W, VIEW_H, LAPS, SEED_DEFAULT, STEP,
  PLAYER, RIVALS, GRID, SCORE, OIL_SLICKS, TIRE_STACKS, BOOST_PADS,
  NEAR_MISS_MIN, NEAR_MISS_MAX,
} from './config.js';
import { mulberry32 } from './rng.js';
import {
  buildTrack, wrap, nearestSample, pointAtProgress, distanceAt,
  sampleDelta, angleDiff, turnAhead,
} from './track.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function makeCar(def, isPlayer, slot) {
  return {
    id: slot,
    name: def.name,
    color: def.color,
    dark: def.dark,
    isPlayer,
    x: 0, y: 0, angle: 0,
    speed: 0, vx: 0, vy: 0,
    sample: 0,
    lap: 1,
    nextCheckpoint: 0,
    lapStartTicks: 0,
    lastLapTicks: null,
    bestLapTicks: null,
    finished: false,
    finishTicks: null,
    offTrack: false,
    oilT: 0,
    boostT: 0,
    wallCooldown: 0,
    bumpCooldown: 0,
    lane: def.lane ?? 0,
    baseLane: def.lane ?? 0,
    baseSpeed: def.baseSpeed ?? PLAYER.maxSpeed,
    phase: def.phase ?? 0,
    dist: 0,
    wrongWayT: 0,
    prevDist: 0,
    nearDists: {},
    nearCooldown: {},
  };
}

export class Race {
  constructor(seed = SEED_DEFAULT) {
    this.seed = seed;
    this.track = buildTrack();
    this.reset(seed);
  }

  reset(seed = this.seed) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.phase = 'menu';
    this.tick = 0;
    this.timeTicks = 0;
    this.countdownLeft = 0;
    this.lastCount = 0;
    this.score = 0;
    this.overtakes = 0;
    this.nearMisses = 0;
    this.finalScore = null;
    this.results = null;
    this.events = [];
    this.particles = [];
    this.popups = [];
    this.playerRank = 1;
    this.prevRank = 1;
    this.wrongWay = false;

    const defs = [PLAYER, ...RIVALS];
    this.cars = defs.map((def, i) => makeCar(def, i === 0, i));
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const slot = GRID[i];
      const idx = wrap(this.track, this.track.count - slot.sampleBack);
      const p = pointAtProgress(this.track, idx / this.track.count, slot.lat);
      car.x = p.x;
      car.y = p.y;
      car.angle = p.angle;
      car.sample = idx;
      car.dist = distanceAt(this.track, idx) - this.track.totalLength;
      car.prevDist = car.dist;
    }
    this.player = this.cars[0];

    const place = (list) => list.map((o) => {
      const p = pointAtProgress(this.track, o.p, o.lat);
      return { ...o, x: p.x, y: p.y, angle: p.angle, cool: 0 };
    });
    this.oils = place(OIL_SLICKS).map((o) => ({ ...o, r: 26 }));
    this.tires = place(TIRE_STACKS).map((o) => ({ ...o, r: 30 }));
    this.pads = place(BOOST_PADS).map((o) => ({ ...o, r: 40 }));

    // Trees on the grass, clear of the asphalt: rejection-sampled
    // from the same seeded RNG, so every seed has its own grove.
    this.trees = [];
    let tries = 0;
    while (this.trees.length < 14 && tries < 400) {
      tries++;
      const x = 30 + this.rng() * (VIEW_W - 60);
      const y = 30 + this.rng() * (VIEW_H - 60);
      const near = nearestSample(this.track, x, y, undefined);
      if (near.dist > this.track.halfWidth + 48) this.trees.push({ x, y });
    }

    this.updateRanks();
    return this;
  }

  startRace() {
    this.reset(this.seed);
    this.phase = 'countdown';
    this.countdownLeft = 180;
    this.lastCount = 4;
    this.events.push({ type: 'countdown' });
  }

  togglePause() {
    if (this.phase === 'racing') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'racing';
  }

  restart() {
    if (this.phase !== 'menu') this.startRace();
  }

  toMenu() {
    this.reset(this.seed);
  }

  // ---------------------------------------------------------- one tick

  step(input) {
    this.tick++;
    if (this.phase === 'countdown') return this.stepCountdown();
    if (this.phase !== 'racing') return;
    this.timeTicks++;

    for (const car of this.cars) {
      // A null input means autopilot: the player drives itself with
      // the same steering the rivals use (demo frames and tests).
      const drive = car.isPlayer ? (input ?? this.aiInputFor(car)) : this.aiInputFor(car);
      this.driveCar(car, drive);
    }
    this.collideCars();
    for (const car of this.cars) this.afterMove(car);
    this.updateRanks();
    this.checkOvertake();
    this.checkNearMiss();
    this.updateParticles();
    this.updatePopups();
    for (const car of this.cars) {
      if (car.wallCooldown > 0) car.wallCooldown--;
      if (car.bumpCooldown > 0) car.bumpCooldown--;
      if (car.oilT > 0) car.oilT--;
      if (car.boostT > 0) car.boostT--;
      for (const k of Object.keys(car.nearCooldown)) {
        if (car.nearCooldown[k] > 0) car.nearCooldown[k]--;
      }
    }
    for (const pad of this.pads) if (pad.cool > 0) pad.cool--;
    for (const tire of this.tires) if (tire.cool > 0) tire.cool--;
  }

  stepCountdown() {
    this.countdownLeft--;
    const n = Math.ceil(this.countdownLeft / 60);
    if (n !== this.lastCount && n >= 1 && n <= 3) {
      this.lastCount = n;
      this.events.push({ type: 'beep', n });
    }
    if (this.countdownLeft <= 0) {
      this.phase = 'racing';
      this.timeTicks = 0;
      for (const car of this.cars) car.lapStartTicks = 0;
      this.events.push({ type: 'go' });
    }
  }

  // ---------------------------------------------------------- driving

  /** Steering/throttle for a rival: chase the racing line ahead. */
  aiInputFor(car) {
    const t = this.track;
    const look = Math.round(12 + Math.abs(car.speed) * 0.05);
    const ahead = wrap(t, car.sample + look);
    const wobble = Math.sin(this.tick * 0.008 + car.phase) * 8;
    const target = pointAtProgress(t, ahead / t.count, car.lane + wobble);
    const desired = Math.atan2(target.y - car.y, target.x - car.x);
    const steer = clamp(angleDiff(car.angle, desired) * 2.4, -1, 1);

    let targetSpeed = car.baseSpeed + (car.lap - 1) * 6;
    const gap = this.player.dist - car.dist;
    if (gap > 350) targetSpeed *= 1.09;
    else if (gap < -350) targetSpeed *= 0.94;
    const turn = turnAhead(t, car.sample, 8, 42);
    if (turn > 0.55) targetSpeed *= 0.55;
    else if (turn > 0.35) targetSpeed *= 0.8;

    // Lift and sidestep for a slower car directly ahead.
    let lane = car.baseLane;
    for (const other of this.cars) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const d = Math.hypot(dx, dy);
      if (d > 100 || d < 1) continue;
      const aheadAng = Math.abs(angleDiff(car.angle, Math.atan2(dy, dx)));
      if (aheadAng > 0.6) continue;
      const a = t.angles[car.sample];
      const otherLat = dx * -Math.sin(a) + dy * Math.cos(a);
      const myLat = (car.x - t.xs[car.sample]) * -Math.sin(a) + (car.y - t.ys[car.sample]) * Math.cos(a);
      if (Math.abs(otherLat - myLat) < 46) {
        targetSpeed *= 0.62;
        lane = otherLat > myLat ? car.baseLane - 34 : car.baseLane + 34;
      }
    }
    car.lane = lane;
    targetSpeed = clamp(targetSpeed, 190, 365);
    return {
      throttle: car.speed < targetSpeed ? 1 : 0,
      brake: car.speed > targetSpeed + 28,
      steer,
    };
  }

  /** Keyboard input converted to the same shape the AI returns. */
  static keysToInput(keys) {
    return {
      throttle: keys.up ? 1 : 0,
      brake: !!keys.down,
      steer: (keys.left ? -1 : 0) + (keys.right ? 1 : 0),
    };
  }

  driveCar(car, drive) {
    const t = this.track;
    const accel = car.isPlayer ? PLAYER.accel : 400;
    const top = car.isPlayer ? PLAYER.maxSpeed : car.baseSpeed + 30;
    const maxSpeed = car.boostT > 0 ? 432 : car.offTrack ? PLAYER.offTrackMax : top;
    const grip = car.oilT > 0 ? 0.55 : 1;

    if (drive.throttle) {
      car.speed += accel * drive.throttle * STEP * (car.offTrack ? 0.45 : 1);
    }
    if (car.boostT > 0) car.speed += 520 * STEP;
    if (drive.brake) {
      if (car.speed > 5) car.speed -= PLAYER.brake * STEP;
      else car.speed -= accel * 0.55 * STEP;
    }
    // Rolling drag, plus stronger coast-down with no pedal at all.
    car.speed *= 1 - 0.22 * STEP;
    if (!drive.throttle && !drive.brake) car.speed *= 1 - 0.85 * STEP;
    car.speed = clamp(car.speed, -PLAYER.reverseMax, maxSpeed);

    const speedFactor = clamp(Math.abs(car.speed) / 170, 0, 1) * (car.speed < 0 ? -1 : 1);
    car.angle += drive.steer * PLAYER.steerRate * speedFactor * STEP * grip;
    if (car.oilT > 0) car.angle += Math.sin((this.tick + car.id * 13) * 0.35) * 0.02;

    car.x += Math.cos(car.angle) * car.speed * STEP;
    car.y += Math.sin(car.angle) * car.speed * STEP;
    car.vx = Math.cos(car.angle) * car.speed;
    car.vy = Math.sin(car.angle) * car.speed;
  }

  // ---------------------------------------------------------- after a move

  afterMove(car) {
    const t = this.track;
    const near = nearestSample(t, car.x, car.y, car.sample);
    const moved = sampleDelta(t, car.sample, near.index);
    car.sample = near.index;
    car.offTrack = near.dist > t.halfWidth;

    // Wall: the grass ends in a barrier — clamp and bleed speed.
    // The cut happens once per contact (wallCooldown): cutting
    // every tick would pin a car against the wall at 5 px/s, with
    // too little speed left to steer away.
    if (near.dist > t.halfWidth + 12) {
      const a = t.angles[near.index];
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      const lat = near.dx * nx + near.dy * ny;
      const side = lat >= 0 ? 1 : -1;
      car.x = t.xs[near.index] + nx * (t.halfWidth + 12) * side;
      car.y = t.ys[near.index] + ny * (t.halfWidth + 12) * side;
      if (car.wallCooldown <= 0) {
        if (Math.abs(car.speed) > 150) {
          this.events.push({ type: 'wall', x: car.x, y: car.y, player: car.isPlayer });
          this.burst(car.x, car.y, 14, '#fbbf24');
          if (car.isPlayer) this.popup(car.x, car.y - 30, 'WALL!', '#fbbf24');
        }
        car.speed *= 0.6;
        car.wallCooldown = 40;
      }
    }

    // Lap / checkpoint logic. A lap counts only after all three
    // checkpoints in order; crossing early resets the chain.
    const prevSample = wrap(t, car.sample - moved);
    if (prevSample > t.count * 0.75 && car.sample < t.count * 0.25) {
      if (car.nextCheckpoint === 3) this.completeLap(car);
      else car.nextCheckpoint = 0;
    }
    if (car.nextCheckpoint < 3) {
      const cp = t.checkpointSamples[car.nextCheckpoint];
      if (Math.abs(sampleDelta(t, cp, car.sample)) < 14) {
        car.nextCheckpoint++;
        if (car.isPlayer && car.nextCheckpoint === 3) {
          this.events.push({ type: 'checkpoint' });
        }
      }
    }

    // Hazards.
    for (const oil of this.oils) {
      const d = Math.hypot(car.x - oil.x, car.y - oil.y);
      if (d < oil.r + 10 && Math.abs(car.speed) > 60 && car.oilT <= 0) {
        car.oilT = 100;
        if (car.isPlayer) {
          this.popup(car.x, car.y - 30, 'OIL!', '#a78bfa');
          this.events.push({ type: 'oil' });
        }
      }
    }
    for (const tire of this.tires) {
      if (tire.cool > 0) continue;
      const dx = car.x - tire.x;
      const dy = car.y - tire.y;
      const d = Math.hypot(dx, dy);
      if (d < tire.r + 14 && d > 0.01) {
        car.x = tire.x + (dx / d) * (tire.r + 14);
        car.y = tire.y + (dy / d) * (tire.r + 14);
        if (Math.abs(car.speed) > 110) {
          this.events.push({ type: 'crash', x: car.x, y: car.y, player: car.isPlayer });
          this.burst(car.x, car.y, 16, '#f87171');
          if (car.isPlayer) this.popup(car.x, car.y - 30, 'CRASH!', '#f87171');
        }
        car.speed *= 0.45;
        tire.cool = 45;
      }
    }
    for (const pad of this.pads) {
      if (pad.cool > 0) continue;
      const d = Math.hypot(car.x - pad.x, car.y - pad.y);
      if (d < pad.r) {
        car.boostT = 50;
        pad.cool = 150;
        this.events.push({ type: 'boost', x: car.x, y: car.y, player: car.isPlayer });
        this.burst(car.x, car.y, 12, '#22d3ee');
        if (car.isPlayer) this.popup(car.x, car.y - 30, 'BOOST!', '#22d3ee');
      }
    }

    // Off-track dust.
    if (car.offTrack && Math.abs(car.speed) > 80 && this.tick % 6 === 0) {
      this.burst(car.x, car.y, 2, '#a16207');
    }

    // Race distance: the start line is 0, the grid sits negative,
    // and each counted lap adds one lap length. Crossing the line
    // without the checkpoints drops a full lap — the anti-cut rule.
    // The along-track projection keeps the distance continuous in
    // pixels instead of jumping sample to sample.
    const along =
      (car.x - t.xs[car.sample]) * Math.cos(t.angles[car.sample]) +
      (car.y - t.ys[car.sample]) * Math.sin(t.angles[car.sample]);
    car.dist = (car.lap - 2) * t.totalLength + distanceAt(t, car.sample) + along;

    // Wrong-way watch for the player, on continuous race distance
    // (pixels per tick), not on sample steps: reversing at 130 px/s
    // moves less than one sample per tick, so a sample counter
    // would decay faster than it grows.
    if (car.isPlayer) {
      const delta = car.dist - (car.prevDist ?? car.dist);
      car.prevDist = car.dist;
      if (delta < -0.5) car.wrongWayT++;
      else car.wrongWayT = Math.max(0, car.wrongWayT - 2);
      this.wrongWay = car.wrongWayT > 90;
    }
  }

  completeLap(car) {
    const lapTicks = this.timeTicks - car.lapStartTicks;
    car.lastLapTicks = lapTicks;
    if (car.bestLapTicks === null || lapTicks < car.bestLapTicks) car.bestLapTicks = lapTicks;
    car.lap++;
    car.nextCheckpoint = 0;
    car.lapStartTicks = this.timeTicks;
    if (car.isPlayer) {
      this.events.push({ type: 'lap', lap: car.lap, ticks: lapTicks });
      this.popup(car.x, car.y - 34, car.lap > LAPS ? 'FINISH!' : `LAP ${car.lap}`, '#4ade80');
    }
    if (car.lap > LAPS) this.finishCar(car);
  }

  finishCar(car) {
    car.finished = true;
    car.finishTicks = this.timeTicks;
    if (!car.isPlayer) return;
    this.phase = 'finished';
    this.popups = [];
    this.events.push({ type: 'finish' });
    const order = [...this.cars].sort((a, b) => this.rankKey(a) - this.rankKey(b));
    const rank = order.indexOf(car) + 1;
    const seconds = this.timeTicks / 60;
    const timeBonus = Math.max(0, Math.round(SCORE.parSeconds - seconds)) * SCORE.timePerSecond;
    this.finalScore = SCORE.finishBonus[rank - 1] + timeBonus + this.score;
    this.results = {
      rank,
      timeTicks: this.timeTicks,
      timeBonus,
      rows: order.map((c) => ({
        name: c.name,
        color: c.color,
        isPlayer: c.isPlayer,
        finished: c.finished,
        finishTicks: c.finishTicks,
        lap: Math.min(c.lap, LAPS),
        dist: c.dist,
      })),
    };
  }

  // ---------------------------------------------------------- collisions

  collideCars() {
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i];
        const b = this.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= 34 || d < 0.01) continue;
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (34 - d) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
        const closing = Math.abs((a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
        a.speed *= 0.9;
        b.speed *= 0.9;
        if (closing > 120 && a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
          this.events.push({ type: 'bump', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, player: a.isPlayer || b.isPlayer });
          this.burst((a.x + b.x) / 2, (a.y + b.y) / 2, 10, '#fbbf24');
          a.bumpCooldown = 30;
          b.bumpCooldown = 30;
        }
      }
    }
  }

  // ---------------------------------------------------------- ranks & score

  rankKey(car) {
    // Lower sorts first: finishers by time, the rest by distance.
    return car.finished ? car.finishTicks : 1e12 - car.dist;
  }

  updateRanks() {
    const order = [...this.cars].sort((a, b) => this.rankKey(a) - this.rankKey(b));
    this.playerRank = order.indexOf(this.player) + 1;
  }

  checkOvertake() {
    if (this.playerRank < this.prevRank) {
      this.overtakes++;
      this.score += SCORE.overtake;
      this.popup(this.player.x, this.player.y - 34, `OVERTAKE +${SCORE.overtake}`, '#4ade80');
      this.events.push({ type: 'overtake' });
    }
    this.prevRank = this.playerRank;
  }

  checkNearMiss() {
    const p = this.player;
    for (const other of this.cars) {
      if (other.isPlayer) continue;
      const d = Math.hypot(other.x - p.x, other.y - p.y);
      // A near miss is a real closing pass, not side-by-side
      // cruising — but the gap is mostly lateral when two cars run
      // the same direction, so the Euclidean closing rate of a
      // genuine pass is only ~0.7 px/tick: 0.5 px/tick is the bar.
      const prev = p.nearDists[other.id] ?? d;
      p.nearDists[other.id] = d;
      if (
        d > NEAR_MISS_MIN && d < NEAR_MISS_MAX &&
        prev - d > 0.5 &&
        Math.abs(p.speed) > 140 &&
        (p.nearCooldown[other.id] ?? 0) <= 0
      ) {
        this.nearMisses++;
        this.score += SCORE.nearMiss;
        p.nearCooldown[other.id] = 150;
        this.popup(p.x, p.y - 34, `NEAR MISS +${SCORE.nearMiss}`, '#facc15');
        this.events.push({ type: 'nearmiss' });
      }
    }
  }

  // ---------------------------------------------------------- fx

  burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * TAU;
      const sp = 40 + this.rng() * 160;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 22 + Math.floor(this.rng() * 18),
        maxLife: 40,
        color,
        size: 2 + this.rng() * 3,
      });
    }
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  popup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 75 });
    if (this.popups.length > 8) this.popups.shift();
  }

  updateParticles() {
    for (const pt of this.particles) {
      pt.x += pt.vx * STEP;
      pt.y += pt.vy * STEP;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life--;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  updatePopups() {
    for (const pp of this.popups) {
      pp.y -= 0.45;
      pp.life--;
    }
    this.popups = this.popups.filter((pp) => pp.life > 0);
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // ---------------------------------------------------------- inspection

  get timeSeconds() {
    return this.timeTicks / 60;
  }

  get bestLapSeconds() {
    const b = this.player.bestLapTicks;
    return b === null ? null : b / 60;
  }

  snapshot() {
    return {
      phase: this.phase,
      tick: this.tick,
      timeTicks: this.timeTicks,
      lap: this.player.lap,
      rank: this.playerRank,
      score: this.score,
      finalScore: this.finalScore,
      overtakes: this.overtakes,
      nearMisses: this.nearMisses,
      wrongWay: this.wrongWay,
      cars: this.cars.map((c) => ({
        name: c.name,
        x: Math.round(c.x * 100) / 100,
        y: Math.round(c.y * 100) / 100,
        angle: Math.round(c.angle * 1000) / 1000,
        speed: Math.round(c.speed * 100) / 100,
        lap: c.lap,
        sample: c.sample,
        finished: c.finished,
        finishTicks: c.finishTicks,
        dist: Math.round(c.dist * 100) / 100,
      })),
    };
  }
}

export { VIEW_W, VIEW_H, LAPS };
