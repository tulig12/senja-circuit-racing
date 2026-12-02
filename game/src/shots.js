// Senja Circuit — deterministic screenshot scenes. Each shot pins the race to
// one readable moment (grid, hairpin drift, lakeside straight at full boost,
// finish) so the four screenshots are real renders of the game's own code.

import { pointAt, formatTime } from './world.js';

function placeOnTrack(race, car, frac, lateral, speed, angleDrift) {
  const p = pointAt(race.track, frac);
  const nx = -p.tangent[1], ny = p.tangent[0];
  car.x = p.point[0] + nx * lateral;
  car.y = p.point[1] + ny * lateral;
  const base = Math.atan2(p.tangent[1], p.tangent[0]);
  car.angle = base + (angleDrift || 0);
  car.speed = speed;
  car.vx = Math.cos(car.angle) * speed;
  car.vy = Math.sin(car.angle) * speed;
  car.aiS = frac * race.track.length;
  car.aiSpeed = speed;
  car.aiOffset = lateral;
  car.sample = p.index;
  car.progress = frac;
  car._progFrac = frac;
  car._frac = frac;
}

function byName(race, name) {
  return race.cars.find((c) => c.driver.name === name);
}

function seedSkids(race, car, frac, count) {
  // A trail of dark marks curving into the corner behind the car.
  for (let i = count; i >= 1; i--) {
    const f = frac - i * 0.004;
    const p = pointAt(race.track, f);
    const nx = -p.tangent[1], ny = p.tangent[0];
    const wob = Math.sin(i * 0.9) * 8;
    race.skids.push({
      x: p.point[0] + nx * wob, y: p.point[1] + ny * wob,
      angle: Math.atan2(p.tangent[1], p.tangent[0]) + 0.15, life: 1 - i / (count + 4),
    });
  }
}

export function applyShot(race, name) {
  const player = byName(race, 'Rani');
  race.shotZoom = 0.62;
  if (name === 'cover') {
    // The grid at dusk: four cars under the gantry, string lights on, the
    // lake glowing orange behind them. First red light just lit.
    race.phase = 'countdown';
    race.countdown = 3.2;
    race.shotZoom = 0.55;
    race.time = 1.0;
  } else if (name === 'hairpin') {
    // Lap 2, sideways through the mosque hairpin, Sari right on the bumper.
    race.phase = 'racing';
    race.raceTime = 96.4;
    race.time = 96.4;
    race.shotZoom = 0.8;
    player.lap = 2;
    player.lastLap = 81.2;
    player.lapStart = 15.2;
    player.checkpoints = 5;
    placeOnTrack(race, player, 0.72, -8, 118, 0.55);
    player.drifting = true;
    player.nitro = 0.55;
    seedSkids(race, player, 0.72, 14);
    const sari = byName(race, 'Sari');
    sari.lap = 2;
    placeOnTrack(race, sari, 0.712, 14, 126, 0.1);
    const bimo = byName(race, 'Bimo');
    bimo.lap = 2;
    placeOnTrack(race, bimo, 0.70, -20, 112, 0);
    const darto = byName(race, 'Pak Darto');
    darto.lap = 2;
    placeOnTrack(race, darto, 0.685, 10, 108, 0);
  } else if (name === 'straight') {
    // Lap 2, full speed down the lakeside straight, nitro lit, lake at left.
    race.phase = 'racing';
    race.raceTime = 142.8;
    race.time = 142.8;
    race.shotZoom = 0.7;
    player.lap = 2;
    player.lastLap = 79.6;
    player.lapStart = 63.2;
    player.checkpoints = 2;
    placeOnTrack(race, player, 0.55, -6, 232, 0);
    player.boost = 1;
    player.nitro = 0.38;
    const sari = byName(race, 'Sari');
    sari.lap = 2;
    placeOnTrack(race, sari, 0.545, 18, 218, 0);
    const bimo = byName(race, 'Bimo');
    bimo.lap = 2;
    placeOnTrack(race, bimo, 0.535, -22, 205, 0);
    const darto = byName(race, 'Pak Darto');
    darto.lap = 2;
    placeOnTrack(race, darto, 0.56, 20, 210, 0);
  } else if (name === 'finish') {
    // The last lap, crossing the checkered gantry — Rani takes the win.
    race.phase = 'results';
    race.raceTime = 248.6;
    race.time = 248.6;
    race.shotZoom = 0.6;
    player.lap = 3;
    player.finished = true;
    player.finishTime = 248.6;
    player.lapTimes = [82.4, 81.2, 85.0];
    player.lastLap = 85.0;
    placeOnTrack(race, player, 0.062, -4, 150, 0);
    const bimo = byName(race, 'Bimo');
    bimo.finished = true; bimo.finishTime = 251.9;
    placeOnTrack(race, bimo, 0.055, 20, 140, 0);
    const sari = byName(race, 'Sari');
    sari.finished = true; sari.finishTime = 253.4;
    placeOnTrack(race, sari, 0.05, -24, 138, 0);
    const darto = byName(race, 'Pak Darto');
    darto.finished = true; darto.finishTime = 256.1;
    placeOnTrack(race, darto, 0.042, 8, 132, 0);
    race.results = [
      { place: 1, name: 'Rani', color: '#ffc233', total: 248.6, best: 81.2, finished: true },
      { place: 2, name: 'Bimo', color: '#3f8cff', total: 251.9, best: 82.1, finished: true },
      { place: 3, name: 'Sari', color: '#ff4d4d', total: 253.4, best: 80.4, finished: true },
      { place: 4, name: 'Pak Darto', color: '#37c978', total: 256.1, best: 82.8, finished: true },
    ];
    race.winner = 'Rani';
    race.message = '';
  }
  return race;
}

export { formatTime };
