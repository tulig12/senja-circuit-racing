// Senja Circuit — the world: the loop around the lake, the cars on it, the
// race itself. The track is a closed Catmull-Rom spline through the control
// points; every car is measured by how far along that spline it has travelled,
// so laps, checkpoints and positions all come from one number.

import {
  TRACK_POINTS, ROAD_HALF, TOTAL_LAPS, START_T, BOOST_PADS,
  CHECKPOINTS, DRIVERS, AI_STYLE, PLAYER_TUNE, NITRO,
} from './config.js';

const SAMPLES = 720;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline into evenly spaced points with tangents, arc
// lengths and curvature, so "where am I on the track" is a table lookup.
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < SAMPLES / n; k++) {
      raw.push(catmull(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n], k / (SAMPLES / n)));
    }
  }
  // Resample by arc length so samples are evenly spaced along the road.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[raw.length];
  const points = [];
  let j = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const target = (i / SAMPLES) * length;
    while (j < raw.length - 1 && cum[j + 1] < target) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / seg;
    const a = raw[j], b = raw[(j + 1) % raw.length];
    points.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  const tangents = points.map((_, i) => {
    const a = points[(i - 1 + SAMPLES) % SAMPLES];
    const b = points[(i + 1) % SAMPLES];
    const d = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(d[0], d[1]) || 1;
    return [d[0] / len, d[1] / len];
  });
  const curvature = points.map((_, i) => {
    const a = tangents[(i - 6 + SAMPLES) % SAMPLES];
    const b = tangents[(i + 6) % SAMPLES];
    return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) / 12;
  });
  return { points, tangents, curvature, length, samples: SAMPLES };
}

// Nearest spline sample to a point, searching a window around a hint index
// (the car's last known sample) so it stays O(window) per frame.
export function nearestSample(track, x, y, hint) {
  const W = 40;
  let best = hint, bestD = Infinity;
  for (let k = -W; k <= W; k++) {
    const i = (hint + k + track.samples) % track.samples;
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function pointAt(track, frac) {
  const f = ((frac % 1) + 1) % 1;
  const i = Math.floor(f * track.samples) % track.samples;
  return { point: track.points[i], tangent: track.tangents[i], index: i };
}

function makeCar(driver, track, gridSlot) {
  const start = pointAt(track, START_T);
  const nx = -start.tangent[1], ny = start.tangent[0];
  const back = gridSlot * 46;
  const side = (gridSlot % 2 === 0 ? -1 : 1) * 24;
  const x = start.point[0] - start.tangent[0] * back + nx * side;
  const y = start.point[1] - start.tangent[1] * back + ny * side;
  return {
    driver, x, y, angle: Math.atan2(start.tangent[1], start.tangent[0]),
    speed: 0, vx: 0, vy: 0, lap: 1, progress: 0, sample: start.index,
    offroad: false, drifting: false, boost: 0, nitro: 1, padCooldown: 0,
    checkpoints: 0, finished: false, finishTime: 0, lapTimes: [],
    lapStart: 0, lastLap: 0, aiS: START_T * track.length, aiOffset: 0,
    aiSpeed: 0, mistake: 0, flash: 0,
  };
}

export function createRace(track, seed = 1) {
  let s = seed * 2654435761 >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const cars = DRIVERS.map((d, i) => makeCar(d, track, i));
  // Grid order: Rani at the back of the four, so the race is a chase.
  cars.sort((a, b) => (a.driver.player ? 1 : 0) - (b.driver.player ? 1 : 0));
  cars.forEach((c, i) => {
    const start = pointAt(track, START_T);
    const nx = -start.tangent[1], ny = start.tangent[0];
    const back = 30 + i * 46;
    const side = (i % 2 === 0 ? -1 : 1) * 24;
    c.x = start.point[0] - start.tangent[0] * back + nx * side;
    c.y = start.point[1] - start.tangent[1] * back + ny * side;
    c.sample = start.index;
  });
  return {
    track, cars, rand,
    phase: 'title', // title | countdown | racing | results
    countdown: 0, raceTime: 0, message: '', messageUntil: 0,
    skids: [], particles: [], boosts: [],
    winner: null, results: null, shake: 0, time: 0,
  };
}

export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdown = 3.6;
  race.raceTime = 0;
  for (const c of race.cars) {
    c.lap = 1; c.progress = 0; c.checkpoints = 0; c.finished = false;
    c.finishTime = 0; c.lapTimes = []; c.lapStart = 0; c.lastLap = 0;
    c.speed = 0; c.vx = 0; c.vy = 0; c.nitro = 1;
  }
}

function carProgress(track, car) {
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.offroad = near.dist > ROAD_HALF;
  const frac = near.index / track.samples;
  return frac;
}

// A lap counts only after every checkpoint, in order, has been passed.
function checkLap(race, car, frac) {
  if (car.finished) return;
  const prev = car._frac ?? frac;
  const next = CHECKPOINTS[car.checkpoints];
  if (next !== undefined && prev < next && frac >= next) car.checkpoints++;
  // The start/finish gantry stands at spline fraction START_T: crossing it
  // with a full set of checkpoints completes the lap in progress.
  const crossedLine = prev < START_T && frac >= START_T;
  if (crossedLine && car.checkpoints >= CHECKPOINTS.length) {
    const lapTime = race.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    car.lastLap = lapTime;
    car.lapStart = race.raceTime;
    car.checkpoints = 0;
    if (car.lap >= TOTAL_LAPS) {
      car.finished = true;
      car.finishTime = race.raceTime;
    } else {
      car.lap++;
      if (car.driver.player) {
        race.message = `LAP ${car.lap}/${TOTAL_LAPS}`;
        race.messageUntil = race.raceTime + 2;
      }
    }
  }
  car._frac = frac;
}

function stepPlayer(race, car, input, dt) {
  const t = PLAYER_TUNE;
  const forward = [Math.cos(car.angle), Math.sin(car.angle)];
  const speedAlong = car.vx * forward[0] + car.vy * forward[1];
  let target = speedAlong;
  if (input.up) target += t.accel * dt;
  if (input.down) target -= (speedAlong > 5 ? t.brake : t.reverse) * dt;
  if (!input.up && !input.down) target -= Math.sign(target) * Math.min(Math.abs(target), 40 * dt);
  const boosting = input.boostHeld && car.nitro > 0.05 && speedAlong > 20;
  let max = t.maxSpeed;
  if (car.offroad) max = t.offroadMax;
  if (boosting) max *= NITRO.boost;
  target = Math.max(-t.maxReverse, Math.min(max, target));
  target -= target * t.drag * dt * 0.2;
  if (boosting) {
    car.nitro = Math.max(0, car.nitro - NITRO.drain * dt);
    car.boost = 1;
    if (race.rand() < 0.6) {
      race.particles.push({ x: car.x - forward[0] * 22, y: car.y - forward[1] * 22, vx: -forward[0] * 60, vy: -forward[1] * 60, life: 0.35, max: 0.35, kind: 'flame', size: 5 });
    }
  } else {
    car.nitro = Math.min(1, car.nitro + NITRO.recharge * dt);
    car.boost *= 0.9;
  }
  // Steering bites harder the faster the car goes, then washes out at the top.
  const steerAuthority = Math.min(1, Math.abs(speedAlong) / 60) * (1 - Math.min(0.45, Math.abs(speedAlong) / 600));
  if (input.left) car.angle -= t.steer * steerAuthority * dt * Math.sign(speedAlong || 1);
  if (input.right) car.angle += t.steer * steerAuthority * dt * Math.sign(speedAlong || 1);
  // Velocity follows the nose with grip; the leftover sideways slide is drift.
  const grip = car.offroad ? t.offroadGrip : t.grip;
  const nf = [Math.cos(car.angle), Math.sin(car.angle)];
  const along = car.vx * nf[0] + car.vy * nf[1];
  const side = [-nf[1], nf[0]];
  const lat = car.vx * side[0] + car.vy * side[1];
  const newLat = lat * Math.exp(-grip * dt);
  const newAlong = along + (target - along) * Math.min(1, 8 * dt);
  car.vx = nf[0] * newAlong + side[0] * newLat;
  car.vy = nf[1] * newAlong + side[1] * newLat;
  car.speed = Math.hypot(car.vx, car.vy);
  car.drifting = Math.abs(newLat) > 55 && car.speed > 70;
  if (car.drifting) {
    race.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 1 });
    if (race.skids.length > 420) race.skids.splice(0, race.skids.length - 420);
    if (race.rand() < 0.4) {
      race.particles.push({ x: car.x, y: car.y, vx: (race.rand() - 0.5) * 30, vy: (race.rand() - 0.5) * 30, life: 0.6, max: 0.6, kind: 'smoke', size: 7 });
    }
  }
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  if (car.padCooldown > 0) car.padCooldown -= dt;
  for (const pad of BOOST_PADS) {
    const p = pointAt(race.track, pad);
    const d = Math.hypot(car.x - p.point[0], car.y - p.point[1]);
    if (d < ROAD_HALF && car.padCooldown <= 0) {
      car.padCooldown = 2;
      car.vx += nf[0] * 90; car.vy += nf[1] * 90;
      race.boosts.push({ t: pad, until: race.time + 0.5 });
      race.particles.push({ x: car.x, y: car.y, vx: 0, vy: 0, life: 0.4, max: 0.4, kind: 'ring', size: 30 });
    }
  }
}

function stepAI(race, car, dt) {
  const style = AI_STYLE[car.driver.name];
  const track = race.track;
  // Corner ahead: slow down in proportion to the sharpest bend coming up.
  let bend = 0;
  for (let k = 1; k <= 26; k++) {
    const idx = (Math.floor((car.aiS / track.length) * track.samples) + k) % track.samples;
    bend = Math.max(bend, track.curvature[idx]);
  }
  let target = style.cruise * (1 - Math.min(0.62, bend * 9 * style.brake));
  if (car.mistake > 0) { target *= 0.55; car.mistake -= dt; }
  else if (race.rand() < style.mistake * dt * 60) car.mistake = 0.7 + race.rand() * 0.8;
  // Rubber band: the field stays close for the whole race.
  const player = race.cars.find((c) => c.driver.player);
  const gap = player.progress - car.progress;
  if (gap > 0.12) target *= 1.08;
  if (gap < -0.12) target *= 0.94;
  car.aiSpeed += (target - car.aiSpeed) * Math.min(1, 1.6 * dt);
  car.aiS += car.aiSpeed * dt;
  const total = car.aiS;
  const frac = ((total / track.length) % 1 + 1) % 1;
  car.aiOffset += (Math.sin(race.time * 0.4 + car.driver.number) * style.wobble - car.aiOffset) * Math.min(1, 0.5 * dt);
  const p = pointAt(track, frac);
  const nx = -p.tangent[1], ny = p.tangent[0];
  const px = p.point[0] + nx * car.aiOffset;
  const py = p.point[1] + ny * car.aiOffset;
  const newAngle = Math.atan2(py - car.y, px - car.x);
  let da = newAngle - car.angle;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  car.angle += da * Math.min(1, 10 * dt);
  car.x = px; car.y = py;
  car.speed = car.aiSpeed;
  car.progress = (Math.floor(total / track.length)) * 1 + frac;
  const lap = Math.floor(total / track.length) + 1;
  if (lap !== car.lap && !car.finished) {
    // AI laps are honest: they can only lap by driving the whole loop. The
    // car finishes only when it STARTS lap TOTAL_LAPS + 1, i.e. after it has
    // completed all three laps — not when lap 3 begins. Recording the lap
    // also moves car.lap to the new lap, so the same crossing can never be
    // recorded twice (before this fix, a finished car's lapTimes filled up
    // with a zero every frame for a whole extra lap).
    if (lap > car.lap && lap <= TOTAL_LAPS + 1) {
      const lapTime = race.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      car.lastLap = lapTime;
      car.lapStart = race.raceTime;
      car.lap = lap;
      if (lap > TOTAL_LAPS) {
        car.finished = true;
        car.finishTime = race.raceTime;
      }
    }
  }
}

export function racePosition(race, car) {
  const ordered = [...race.cars].sort((a, b) => b.progress - a.progress);
  return ordered.indexOf(car) + 1;
}

function collide(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 36) {
        const push = (36 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const damp = 0.82;
        a.vx *= damp; a.vy *= damp;
        if (!b.driver.player) { b.aiSpeed *= 0.9; }
        else { b.vx *= damp; b.vy *= damp; }
        race.shake = Math.max(race.shake, 0.25);
      }
    }
  }
}

export function updateRace(race, input, dt, audio) {
  race.time += dt;
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.message = 'GO!';
      race.messageUntil = race.raceTime + 1.2;
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.raceTime += dt;
  const player = race.cars.find((c) => c.driver.player);
  stepPlayer(race, player, input, dt);
  for (const c of race.cars) if (!c.driver.player) stepAI(race, c, dt);
  collide(race);
  for (const c of race.cars) {
    if (c.driver.player) {
      const frac = carProgress(race.track, c);
      // Keep progress continuous across the spline's 1 -> 0 wrap, so the
      // position badge never flickers near the start line.
      if (c._progFrac === undefined) { c.progress = frac; c._progFrac = frac; }
      else {
        let d = frac - c._progFrac;
        if (d < -0.5) d += 1;
        else if (d > 0.5) d -= 1;
        c.progress += d;
        c._progFrac = frac;
      }
      checkLap(race, c, frac);
    }
  }
  // Fade old skid marks and particles.
  for (const s of race.skids) s.life -= dt * 0.12;
  race.skids = race.skids.filter((s) => s.life > 0);
  for (const p of race.particles) p.life -= dt;
  race.particles = race.particles.filter((p) => p.life > 0);
  race.shake *= Math.exp(-6 * dt);
  if (audio) audio.setSpeed(player.speed, player.boost > 0.4);
  // Race ends when the player finishes, or when every car has finished.
  if (player.finished || race.cars.every((c) => c.finished)) {
    finishRace(race);
  }
}

export function finishRace(race) {
  race.phase = 'results';
  const ordered = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  race.results = ordered.map((c, i) => ({
    place: i + 1, name: c.driver.name, color: c.driver.color,
    total: c.finished ? c.finishTime : race.raceTime,
    best: c.lapTimes.length ? Math.min(...c.lapTimes) : 0,
    finished: c.finished,
  }));
  race.winner = ordered[0].driver.name;
}

export function formatTime(t) {
  if (!t || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
