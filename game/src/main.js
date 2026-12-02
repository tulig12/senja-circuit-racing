// Senja Circuit — entry point: canvas setup, the game loop, menus and the
// screenshot scenes (?shot=cover|hairpin|straight|finish).

import { VIEW_W, VIEW_H, TOTAL_LAPS } from './config.js';
import { createInput } from './input.js';
import { buildTrack, createRace, startCountdown, updateRace } from './world.js';
import { render } from './render.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const input = createInput(canvas);
const audio = createAudio();
const track = buildTrack();
const race = createRace(track, 7);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let paused = false;
let prevLap = 1;
let prevBoosting = false;
let prevPhase = race.phase;

if (shot) {
  applyShot(race, shot);
  prevLap = race.cars.find((c) => c.driver.player).lap;
  prevPhase = race.phase;
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  // Menu keys.
  if (input.consume('mute')) {
    const muted = audio.toggleMute();
    announce(muted ? 'Suara dimatikan' : 'Suara dinyalakan');
  }
  if (input.consume('pause') && race.phase === 'racing') {
    paused = !paused;
    announce(paused ? 'Jeda' : 'Lanjut balapan');
  }
  if (shot) {
    // Screenshot scenes are frozen tableaus: only the shimmer moves.
    race.time += dt * 0.25;
    render(ctx, race, false);
    requestAnimationFrame(frame);
    return;
  }

  if (race.phase === 'title') {
    if (input.consume('enter') || input.consumeClick()) {
      audio.unlock();
      startCountdown(race);
      announce('Lampu merah... bersiap!');
    }
  } else if (race.phase === 'results') {
    if (input.consume('restart') || input.consume('enter') || input.consumeClick()) {
      const fresh = createRace(track, 7);
      Object.assign(race, fresh);
      race.phase = 'title';
      prevLap = 1;
      prevPhase = 'title';
      paused = false;
      announce('Senja Circuit — tekan Enter untuk balapan');
    }
  } else if (race.phase === 'racing' || race.phase === 'countdown') {
    if (input.consume('restart')) {
      const fresh = createRace(track, 7);
      Object.assign(race, fresh);
      startCountdown(race);
      prevLap = 1;
    }
    if (!paused) {
      const player = race.cars.find((c) => c.driver.player);
      const boosting = input.boostHeld && player.nitro > 0.05 && player.speed > 20;
      if (boosting && !prevBoosting) audio.whoosh();
      prevBoosting = boosting;
      updateRace(race, input, dt, audio);
      if (player.lap !== prevLap) {
        audio.chime();
        announce(`Lap ${Math.min(player.lap, TOTAL_LAPS)} dari ${TOTAL_LAPS}`);
        prevLap = player.lap;
      }
      if (race.phase === 'results' && prevPhase !== 'results') {
        audio.cheer();
        const me = race.results.find((r) => r.name === 'Rani');
        announce(`Finis! Kamu P${me.place}.`);
      }
      prevPhase = race.phase;
    }
  }

  render(ctx, race, paused);
  requestAnimationFrame(frame);
}

announce('Senja Circuit — tekan Enter atau klik untuk balapan');
requestAnimationFrame(frame);
